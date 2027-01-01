"""Where a paste would land: foreground-window and focused-control checks
through Win32 and UI Automation."""

import ctypes
import ctypes.wintypes as wt
import logging
import threading

log = logging.getLogger("wisprclone")


class _GUITHREADINFO(ctypes.Structure):
    _fields_ = [("cbSize", wt.DWORD), ("flags", wt.DWORD),
                ("hwndActive", wt.HWND), ("hwndFocus", wt.HWND),
                ("hwndCapture", wt.HWND), ("hwndMenuOwner", wt.HWND),
                ("hwndMoveSize", wt.HWND), ("hwndCaret", wt.HWND),
                ("rcCaret", wt.RECT)]


def _gui_thread_info():
    """GetGUIThreadInfo for the foreground thread, or None if the call failed."""
    gti = _GUITHREADINFO()
    gti.cbSize = ctypes.sizeof(gti)
    if ctypes.windll.user32.GetGUIThreadInfo(0, ctypes.byref(gti)):
        return gti
    return None


# an HWND is pointer-sized; ctypes defaults to a 32-bit signed int. ui.py
# happens to set this on the same globally cached function object, but this
# module owns the call, so it declares its own return type.
ctypes.windll.user32.GetForegroundWindow.restype = ctypes.c_void_p


def foreground_window():
    return ctypes.windll.user32.GetForegroundWindow()


def caret_visible():
    """True when the foreground window shows a system text caret - i.e. the
    paste almost certainly landed in a real text field. Apps that draw their
    own caret read as False, which errs toward showing the repaste offer."""
    gti = _gui_thread_info()
    return gti is not None and bool(gti.hwndCaret)


_TERMINAL_CLASSES = {"CASCADIA_HOSTING_WINDOW_CLASS",  # Windows Terminal
                     "ConsoleWindowClass"}             # conhost/cmd


def is_terminal():
    """Windows Terminal and conhost draw their own cursor and expose the
    buffer as a Document/Pane to UI Automation, so caret_visible() and
    focused_editable() both read False here even though a Ctrl+V into a
    console always lands at the input line - no read-only case to miss,
    unlike a webpage."""
    buf = ctypes.create_unicode_buffer(256)
    ctypes.windll.user32.GetClassNameW(foreground_window(), buf, 256)
    return buf.value in _TERMINAL_CLASSES


# per thread: a UIA client belongs to the apartment that created it, and
# CoInitialize is per-thread too. The transcriber thread built the only
# client until the pill's repaste started reading the field from the tk
# main thread (2026-09-07).
_uia = threading.local()


def _get_uia():
    if getattr(_uia, "client", None) is None:
        import comtypes
        import comtypes.client
        comtypes.CoInitialize()
        comtypes.client.GetModule("UIAutomationCore.dll")
        from comtypes.gen import UIAutomationClient as UIA
        _uia.client = comtypes.client.CreateObject(UIA.CUIAutomation,
                                                   interface=UIA.IUIAutomation)
    return _uia.client


def focused_editable():
    """UI Automation check for apps that draw their own caret (Electron,
    Chromium): is the focused control an Edit field? Only Edit counts -
    Document would also match read-only web pages, and a wrong True here
    hides the repaste offer exactly when it's needed."""
    try:
        el = _get_uia().GetFocusedElement()
        ct = el.CurrentControlType
        log.debug("focused control type: %d", ct)
        return ct == 50004  # UIA_EditControlTypeId
    except Exception:
        log.debug("UIA focus check failed", exc_info=True)
        return False


def focused_text():
    """Full text of the focused control (TextPattern first, ValuePattern as
    the fallback), or None when it exposes neither - the caller's signal to
    fall back to the blind same-window heuristic. Probed 2026-08-25: every
    field Uriah dictates into (Claude desktop, Firefox chrome + web content,
    Gmail compose, Notepad) answers via TextPattern."""
    try:
        from comtypes.gen import UIAutomationClient as UIA
        el = _get_uia().GetFocusedElement()
        pat = el.GetCurrentPattern(10014)  # UIA_TextPatternId
        if pat:
            return pat.QueryInterface(
                UIA.IUIAutomationTextPattern).DocumentRange.GetText(-1)
        pat = el.GetCurrentPattern(10002)  # UIA_ValuePatternId
        if pat:
            return pat.QueryInterface(
                UIA.IUIAutomationValuePattern).CurrentValue
    except Exception:
        log.debug("UIA text read failed", exc_info=True)
    return None


# UIA framework ids of Chromium (Electron included) and Firefox, the engines
# where an empty value was checked to mean an empty box
_BROWSER_FRAMEWORKS = {"Chrome", "Gecko"}


def _browser_field_empty():
    """True when the focused control is a browser field with nothing typed
    in it. Its text pattern can't say so: an empty box reads as a lone
    U+FFFC (YouTube) or as its grey hint text (Gmail's "Search mail"). Its
    value pattern holds only what was typed."""
    try:
        from comtypes.gen import UIAutomationClient as UIA
        el = _get_uia().GetFocusedElement()
        if el.CurrentFrameworkId not in _BROWSER_FRAMEWORKS:
            return False
        pat = el.GetCurrentPattern(10002)  # UIA_ValuePatternId
        return bool(pat) and not pat.QueryInterface(
            UIA.IUIAutomationValuePattern).CurrentValue
    except Exception:
        log.debug("UIA value read failed", exc_info=True)
        return False


def _line_before_cursor():
    """What the focused control holds in front of its cursor, on the cursor's
    own line. None when the control won't say where its cursor is."""
    try:
        from comtypes.gen import UIAutomationClient as UIA
        start, end = UIA.TextPatternRangeEndpoint_Start, UIA.TextPatternRangeEndpoint_End
        pat = _get_uia().GetFocusedElement().GetCurrentPattern(10014)  # UIA_TextPatternId
        pat = pat.QueryInterface(UIA.IUIAutomationTextPattern)
        cursor = pat.GetSelection().GetElement(0)
        line = cursor.Clone()
        line.MoveEndpointByRange(end, cursor, start)  # a paste replaces a selection
        line.ExpandToEnclosingUnit(UIA.TextUnit_Line)
        line.MoveEndpointByRange(end, cursor, start)
        if line.CompareEndpoints(start, pat.DocumentRange, start) < 0:
            line.MoveEndpointByRange(start, pat.DocumentRange, start)  # not a label beside the box
        return line.GetText(-1)
    except Exception:
        log.debug("UIA cursor read failed", exc_info=True)
        return None


def needs_leading_space(field):
    """True when a paste into the focused control, whose text focused_text()
    read as `field`, needs a space in front of it so the words don't run
    together with what's already there. That's up to the text in front of
    the cursor, not the end of the field: blank lines below the cursor made
    Notepad pastes run together (reported 2026-12-30). The end stands in
    when the control won't say where its cursor is. Callers pass None for a
    terminal, whose text is the whole screen, but its cursor still answers.
    With neither to go by, the space stays: a stray space is invisible and
    send boxes trim it, glued words corrupt the dictation."""
    if field is not None and (not field or field.isspace()):
        return False
    before = _line_before_cursor()
    if before is None:
        before = field
    if before is None:
        return True
    if not before or before[-1].isspace():
        return False
    return not _browser_field_empty()


# GUI_INMENUMODE | GUI_SYSTEMMENUMODE | GUI_POPUPMENUMODE (winuser.h)
_GUI_MENU_FLAGS = 0x0004 | 0x0008 | 0x0010
_MENU_CONTROL_TYPES = {50009, 50010, 50011}  # UIA Menu, MenuBar, MenuItem


def paste_blocked():
    """True while a popup menu owns input on the foreground thread - an
    injected Ctrl+V would go to the menu, not the text field, and a stray
    'v' can even activate a menu item. Native Win32 menus (Notepad,
    Explorer, Electron apps) run a modal loop that sets the menu-mode
    flags; Chromium and Firefox draw their own menu popups, which hold
    mouse capture (that's how they dismiss on an outside click) and report
    a menu-ish focused element via UI Automation."""
    gti = _gui_thread_info()
    if gti is not None and (gti.flags & _GUI_MENU_FLAGS or gti.hwndCapture):
        return True
    try:
        return _get_uia().GetFocusedElement().CurrentControlType in _MENU_CONTROL_TYPES
    except Exception:
        return False

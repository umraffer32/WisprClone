"""When a paste needs a space in front of it. Seven bugs came from this one
decision (docs/BUGS.md: 2026-08-27, 2026-09-07, three on 2026-12-29,
2026-12-30 and 2027-01-01)."""

import queue
import threading
import unittest
from unittest import mock

import win32api
import win32con
import win32gui

import focus

# what the box reads as, what its line holds in front of the cursor (None when it won't say),
# whether the browser says nothing was typed, and whether a space is needed
BOXES = {
    "empty": ("", "", False, False),
    "words already there": ("Hello", "Hello", False, True),
    "ends in a space": ("Hello ", "Hello ", False, False),
    "ends in a new line": ("Hello\n", "", False, False),
    "blank lines below the cursor": ("Hello.\r\r", "Hello.", False, True),
    "a blank line above other words": ("One\r\rTwo", "", False, False),
    "won't say where the cursor is": ("Hello", None, False, True),
    "won't say, and ends in a new line": ("Hello\n", None, False, False),
    "unreadable": (None, None, False, True),
    "a terminal's empty prompt": (None, "\u276f\xa0", False, False),
    "a terminal prompt with words in it": (None, "\u276f\xa0Brother what?", False, True),
    "YouTube's empty search box": ("\ufffc", None, True, False),
    "Gmail's empty search box, showing its hint": ("Search mail", None, True, False),
    "ends in an emoji": ("Hello \ufffc", None, False, True),
}

# what a real box holds, where its cursor is, and whether a space is needed
REAL_BOXES = {
    "blank lines below the cursor": ("Hello.\r\r", 6, True),
    "on the last blank line": ("Hello.\r\r", 8, False),
    "in front of a line of words": ("One\rTwo", 4, False),
    "between two words": ("One two", 3, True),
    "after a space": ("One two", 4, False),
}


class LeadingSpace(unittest.TestCase):
    def test_boxes(self):
        for name, (text, before_cursor, browser_empty, needed) in BOXES.items():
            with self.subTest(name), mock.patch.object(focus, "_line_before_cursor", return_value=before_cursor), \
                 mock.patch.object(focus, "_browser_field_empty", return_value=browser_empty):
                self.assertEqual(focus.needs_leading_space(text), needed)


class RealTextBox(unittest.TestCase):
    """The same decision with a real text box of Notepad's kind, kept hidden."""

    def test_boxes(self):
        box = hidden_text_box()
        control = focus._get_uia().ElementFromHandle(box)
        client = mock.Mock(**{"GetFocusedElement.return_value": control})
        for name, (text, cursor, needed) in REAL_BOXES.items():
            win32gui.SendMessage(box, win32con.WM_SETTEXT, 0, text)
            win32gui.SendMessage(box, win32con.EM_SETSEL, cursor, cursor)
            with self.subTest(name), mock.patch.object(focus, "_get_uia", return_value=client):
                self.assertEqual(focus.focused_text(), text)
                self.assertEqual(focus.needs_leading_space(text), needed)


def hidden_text_box():
    """Its own thread makes it, because that thread has to keep answering for it."""
    made = queue.Queue()

    def own_the_box():
        win32api.LoadLibrary("Msftedit.dll")
        made.put(win32gui.CreateWindowEx(0, "RICHEDIT50W", "", win32con.WS_POPUP | win32con.ES_MULTILINE,
                                         0, 0, 400, 200, 0, 0, 0, None))
        win32gui.PumpMessages()

    threading.Thread(target=own_the_box, daemon=True).start()
    return made.get(timeout=10)


if __name__ == "__main__":
    unittest.main()

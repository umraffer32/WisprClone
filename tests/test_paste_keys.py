"""The keys sent around a Ctrl+V. A stray Alt release opened Notepad's menu
shortcuts, and the paste went to those (docs/BUGS.md 2026-12-30)."""

import unittest
from unittest import mock

from pynput.keyboard import Key

import clipboard

CONFIG = {"paste": {"clipboard_retries": 1, "clipboard_retry_ms": 0,
                    "restore_delay_ms": 0, "clipboard_read_timeout_ms": 1000}}


def released_by_a_paste(held):
    """The modifiers a paste lets go of while the ones in `held` are down."""
    down = {key.value.vk for key in held}
    empty_clipboard = mock.Mock(**{"EnumClipboardFormats.return_value": 0})
    with mock.patch.object(clipboard, "Controller"), \
         mock.patch.object(clipboard, "win32clipboard", empty_clipboard), \
         mock.patch.object(clipboard.win32api, "GetAsyncKeyState", lambda vk: -32768 if vk in down else 0):
        board = clipboard.Clipboard(CONFIG)
        board.paste("Hello")
    return [call.args[0] for call in board.kb.release.call_args_list]


class PasteKeys(unittest.TestCase):
    def test_nothing_held_sends_no_release(self):
        self.assertEqual(released_by_a_paste([]), [])

    def test_a_held_key_is_let_go(self):
        self.assertEqual(released_by_a_paste([Key.shift]), [Key.shift])


if __name__ == "__main__":
    unittest.main()

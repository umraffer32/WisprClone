"""When a paste needs a space in front of it. Six bugs came from this one
decision (docs/BUGS.md: 2026-08-27, 2026-09-07, three on 2026-12-29 and
2026-12-30)."""

import unittest
from unittest import mock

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
    "YouTube's empty search box": ("\ufffc", None, True, False),
    "Gmail's empty search box, showing its hint": ("Search mail", None, True, False),
    "ends in an emoji": ("Hello \ufffc", None, False, True),
}


class LeadingSpace(unittest.TestCase):
    def test_boxes(self):
        for name, (text, before_cursor, browser_empty, needed) in BOXES.items():
            with self.subTest(name), mock.patch.object(focus, "_line_before_cursor", return_value=before_cursor), \
                 mock.patch.object(focus, "_browser_field_empty", return_value=browser_empty):
                self.assertEqual(focus.needs_leading_space(text), needed)


if __name__ == "__main__":
    unittest.main()

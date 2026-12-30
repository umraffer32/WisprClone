"""When a paste needs a space in front of it. Five bugs came from this one
decision (docs/BUGS.md: 2026-08-27, 2026-09-07 and three on 2026-12-29)."""

import unittest
from unittest import mock

import focus

# what the box reads as, whether the browser says nothing was typed, and whether a space is needed
BOXES = {
    "empty": ("", False, False),
    "words already there": ("Hello", False, True),
    "ends in a space": ("Hello ", False, False),
    "ends in a new line": ("Hello\n", False, False),
    "unreadable": (None, False, True),
    "YouTube's empty search box": ("\ufffc", True, False),
    "Gmail's empty search box, showing its hint": ("Search mail", True, False),
    "ends in an emoji": ("Hello \ufffc", False, True),
}


class LeadingSpace(unittest.TestCase):
    def test_boxes(self):
        for name, (text, browser_empty, needed) in BOXES.items():
            with self.subTest(name), mock.patch.object(focus, "_browser_field_empty", return_value=browser_empty):
                self.assertEqual(focus.needs_leading_space(text), needed)


if __name__ == "__main__":
    unittest.main()

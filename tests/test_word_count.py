"""The tray's word counts."""

import datetime
import unittest
from unittest import mock

import transcribe


class WordCount(unittest.TestCase):
    def test_today_resets_at_midnight_without_a_dictation(self):
        """2026-09-09: an idle morning still showed yesterday's count."""
        status = transcribe.Status()
        status.add_words("one two three")
        tomorrow = datetime.datetime.now() + datetime.timedelta(days=1)
        with mock.patch.object(transcribe, "datetime", mock.Mock(now=lambda: tomorrow)):
            self.assertEqual(status.words_today, 0)
            self.assertEqual(status.words_total, 3)


if __name__ == "__main__":
    unittest.main()

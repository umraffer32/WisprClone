"""Text that once pasted wrong, and text the cleanup has to keep fixing.
The dates point to the entries in docs/BUGS.md."""

import tempfile
import unittest
from pathlib import Path

from cleanup import clean_text, join_segments

ROOT = Path(__file__).parent.parent
CORRECTIONS = ROOT / "corrections.txt.example"
EMPHASIS = ROOT / "emphasis_words.txt.example"

LEFT_ALONE = {
    "2026-12-20 initials": "She is going to a U.S. doctor for the visit.",
    "2026-12-20 doubled verb": "I think it as is is fine for the demo.",
    "2026-12-20 doubled noun": "Clear the temporary files files that get deleted.",
    "2026-12-20 said three times": "It went ding ding ding when the job finished.",
    "2026-09-01 you know what": "Okay, you know what? Let's undo that one.",
    "2026-09-01 abbreviation": "It was 1050 a.m. this morning when it broke.",
    "2026-09-01 ellipsis": "It probably... doesn't matter that much now.",
    "2026-09-01 dotfile": "Look inside the .venv file for the settings.",
    "2026-09-01 had had": "I had had Claude write the first version.",
    "2026-08-27 that that": "Now that that's out of the way we can start.",
    "2026-08-25 emphasis": "This is a very, very important thing to check.",
    "you know as a question": "Do you know where the settings file went?",
    "uh-huh": "He said uh-huh and went back to work.",
}

FIXED = {
    "um": ("Um, I can be there around six tonight.", "I can be there around six tonight."),
    "you know as a pause": ("Get the milk, you know, and the bread too.", "Get the milk and the bread too."),
    "stutter": ("I put it on the the kitchen table today.", "I put it on the kitchen table today."),
    "stuttered contraction": ("Okay let's let's work on the next part.", "Okay let's work on the next part."),
    "2026-08-29 runaway repeat": ("Order the " + "Xeon, " * 72 + "Xeon", "Order the Xeon"),
    "leading and": ("And I went home after the meeting ended.", "I went home after the meeting ended."),
    "period on a fragment": ("Outdoor camping.", "Outdoor camping"),
    "corrections file": ("I pushed it to github about an hour ago.", "I pushed it to GitHub about an hour ago."),
}

JOINED = {
    "2026-09-02 cut mid-sentence": (["It stopped feeling...", "Like it was built for the gamers."],
                                    "It stopped feeling like it was built for the gamers."),
    "a name keeps its capital": (["So I asked", "Claude about it."], "So I asked Claude about it."),
    "so does I'm": (["He asked, but", "I'm not going."], "He asked, but I'm not going."),
    "a finished sentence": (["It works.", "Next is the pill."], "It works. Next is the pill."),
}


class CleanText(unittest.TestCase):
    def test_leaves_these_alone(self):
        for name, text in LEFT_ALONE.items():
            with self.subTest(name):
                self.assertEqual(clean_text(text, CORRECTIONS, EMPHASIS), text)

    def test_fixes_these(self):
        for name, (said, pasted) in FIXED.items():
            with self.subTest(name):
                self.assertEqual(clean_text(said, CORRECTIONS, EMPHASIS), pasted)

    def test_corrections_apply_top_to_bottom(self):
        """2026-12-20: "Claude" pasted as "CLAUDE", and the fix needs this order."""
        with tempfile.TemporaryDirectory() as folder:
            corrections = Path(folder) / "corrections.txt"
            corrections.write_text("CLAUDE=Claude\nClaude.md=CLAUDE.md\n", encoding="utf-8")
            pasted = clean_text("Ask CLAUDE to open the claude.md file now.", corrections, EMPHASIS)
        self.assertEqual(pasted, "Ask Claude to open the CLAUDE.md file now.")


class JoinSegments(unittest.TestCase):
    def test_joins(self):
        for name, (segments, joined) in JOINED.items():
            with self.subTest(name):
                self.assertEqual(join_segments(segments, {"Claude"}), joined)


if __name__ == "__main__":
    unittest.main()

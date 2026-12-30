"""This repo is public, so git has to ignore every private file the app writes."""

import subprocess
import tomllib
import unittest
from pathlib import Path

ROOT = Path(__file__).parent.parent
CONFIG = tomllib.loads((ROOT / "config.toml").read_text(encoding="utf-8"))

PRIVATE = [
    *CONFIG["files"].values(),  # history, corrections and emphasis words
    f"{CONFIG['retain']['dir']}/20260101_000000.wav",
    "wisprclone.log",
    "wisprclone.log.1",  # 2026-12-20: unignored for three months, full of dictated text
    "pill_pos.txt",
    "sounds/dictation-start.wav",
    "analysis_tools/results/2026-12-20/notes.json",
]


class PrivateFiles(unittest.TestCase):
    def test_git_ignores_each_one(self):
        for name in PRIVATE:
            with self.subTest(name):
                ignored = subprocess.run(["git", "check-ignore", "--no-index", "-q", name], cwd=ROOT)
                self.assertEqual(ignored.returncode, 0, "git would let this be committed")


if __name__ == "__main__":
    unittest.main()

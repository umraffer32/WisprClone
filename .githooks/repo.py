"""What the hooks share: git, and the past dictations kept on this machine."""

import subprocess
import tomllib
from pathlib import Path


def git(*args, **options):
    return subprocess.run(["git", *args], capture_output=True, text=True, encoding="utf-8", **options).stdout


# the main checkout, where the private files are, even when a hook runs in a linked worktree
HOME = Path(git("rev-parse", "--path-format=absolute", "--git-common-dir").strip()).parent
FILES = {name: HOME / path for name, path in tomllib.loads(
    (HOME / "config.toml").read_text(encoding="utf-8"))["files"].items()}


def lines_of(path):
    return path.read_text(encoding="utf-8", errors="replace").splitlines() if path.exists() else []


def pasted():
    """Every dictation in the history, without its timestamp."""
    return [line.split("] ", 1)[1] for line in lines_of(FILES["history"]) if "] " in line]


def raw():
    """Whisper's own text, which the log keeps for each dictation the cleanup changed."""
    marker = "  raw: "
    return [line.removeprefix(marker) for name in ("wisprclone.log.1", "wisprclone.log")
            for line in lines_of(HOME / name) if line.startswith(marker)]

"""Checks that every file, function and setting the docs name still exists.
It can't tell whether what they say about it is true."""

import re
import subprocess
import sys
from pathlib import Path

from repo import git

DOCS = ("CLAUDE.md", "README.md", "docs/SETUP.md")
NOT_OURS = {"abort()", "KeyError", "ListAgents", "ModuleNotFoundError", "Ready", "schtasks"}

TRACKED = git("ls-files").splitlines()
CODE = "\n".join(Path(path).read_text(encoding="utf-8") for path in TRACKED
                 if path.endswith((".py", ".js", "config.toml", "requirements.txt")))


def ignored(path):
    return subprocess.run(["git", "check-ignore", "--no-index", "-q", path]).returncode == 0


def exists(name):
    """Anything that isn't a plain file, function or identifier gets the benefit of the doubt."""
    if name.endswith("/") or re.fullmatch(r"[\w./-]+\.(py|js|toml|txt|md|yml|log|wav|mp4)(\.\d)?", name):
        return any(f"/{name}" in f"/{path}" for path in TRACKED) or ignored(name) or name in CODE
    if function := re.fullmatch(r"(\w+)\(\)", name):
        return re.search(rf"\b(def|class) {function[1]}\b", CODE)
    if re.fullmatch(r"\[\w+\]", name):
        return name in CODE
    if re.fullmatch(r"[\w.]+", name):
        return re.search(rf"\b{name.split('.')[-1]}\b", CODE)
    return True


def missing(doc):
    prose = re.sub(r"```.*?```", "", Path(doc).read_text(encoding="utf-8"), flags=re.DOTALL)
    names = dict.fromkeys(re.findall(r"`([^`\n]+)`", prose))
    return [name for name in names if name not in NOT_OURS and not exists(name)]


if gone := [f"{doc}: {name}" for doc in DOCS for name in missing(doc)]:
    sys.exit("The docs name things that no longer exist:\n  " + "\n  ".join(gone)
             + "\nFix the docs, or add the name to NOT_OURS in .githooks/check_docs.py if it isn't ours.")

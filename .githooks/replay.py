"""Runs the past dictations through cleanup.py as it was and as it's being pushed.

When any come out differently the push stops, and the lines go to replay.log.
Pushing the same version again goes through, since you've had a chance to look."""

import logging
import sys
import types

from repo import FILES, HOME, git, pasted, raw

REPORT = HOME / "replay.log"


def versions(refs):
    """cleanup.py before and after, for each branch being pushed."""
    for ref in refs:
        _, pushed, _, remote = ref.split()
        if not pushed.strip("0"):
            continue  # the push deletes this branch
        known = git("cat-file", "-t", remote)  # all zeros for a new branch
        before = remote if known else git("merge-base", pushed, "origin/main").strip()
        yield [git("rev-parse", f"{commit}:cleanup.py").strip() for commit in (before, pushed)]


def pastes_with(blob, lines):
    module = types.ModuleType("cleanup")
    exec(git("cat-file", "blob", blob), module.__dict__)
    return [module.clean_text(line, FILES["corrections"], FILES["emphasis_words"]) for line in lines]


def replay(before, after):
    title = f"cleanup.py {before[:10]} -> {after[:10]}"
    if REPORT.exists() and REPORT.read_text(encoding="utf-8").startswith(title):
        return  # these lines were shown on the last try
    lines = list(dict.fromkeys([*raw(), *pasted()]))
    changed = [(old, new) for old, new in zip(pastes_with(before, lines), pastes_with(after, lines)) if old != new]
    if not changed:
        print(f"cleanup.py changed, and all {len(lines):,} past dictations still come out the same.")
        return
    REPORT.write_text("\n\n".join([title, *(f"- {old}\n+ {new}" for old, new in changed)]) + "\n", encoding="utf-8")
    sys.exit(f"Push stopped. cleanup.py now changes {len(changed):,} of {len(lines):,} past dictations.\n"
             f"They're in {REPORT}, old above new. If they look right, push again.")


logging.disable()  # cleanup.py warns about each repeat run it collapses
for before, after in versions(sys.stdin):
    if before != after:
        replay(before, after)

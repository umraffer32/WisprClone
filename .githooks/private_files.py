"""Stops a commit that would publish private files or dictated text."""

import sys

from repo import git, pasted

QUOTES_ALLOWED = 10  # the docs quote a dictation here and there, a leaked log holds hundreds


def ignored_but_staged():
    """Files .gitignore keeps out that were added by force."""
    staged = git("diff", "--cached", "--name-only", "--diff-filter=ACMR")
    return git("check-ignore", "--no-index", "--stdin", input=staged).splitlines()


def dictations_staged():
    """How many past dictations the staged changes repeat word for word."""
    added = "\n".join(line[1:] for line in git("diff", "--cached", "--unified=0").splitlines()
                      if line.startswith("+"))
    return sum(line in added for line in set(pasted()) if len(line.split()) >= 5)


if files := ignored_but_staged():
    sys.exit("Commit stopped. These files are private and this repo is public:\n  " + "\n  ".join(files))
if (quotes := dictations_staged()) > QUOTES_ALLOWED:
    sys.exit(f"Commit stopped. It holds {quotes} of your past dictations word for word.\n"
             "Look for a log or an export among the staged files.")

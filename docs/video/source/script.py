"""What gets said, and the text the scenes show."""

import tempfile
from pathlib import Path

ASSETS = Path(tempfile.gettempdir()) / "wisprclone-tour"  # everything generated on the way

# narration.flac in the order it was read. A bar marks where a caption breaks.
LINES = {
    "name": "This is WisprClone.",
    "limit": "It was built by someone who hit the free limit on Wispr Flow, | "
             "and didn't want to pay every month | just to turn speech into text.",
    "hold": "You hold the side button on your mouse, and you talk.",
    "release": "Let go, and the text is there.",
    "quarter": "That takes about a quarter of a second, so let's slow it down.",
    "normally": "Normally, that side button flips pages in your browser.",
    "hook": "WisprClone hooks into Windows and grabs the press first, | so the browser never sees it.",
    "pill": "While you're talking, this little pill shows your voice level, | "
            "and every other app drops to one percent volume.",
    "waking": "It's also waking up the graphics card.",
    "idle": "An idle card slows itself down, | and that was adding about a quarter second | "
            "to nearly every dictation.",
    "warm": "Now it warms up while you're still talking.",
    "whisper": "When you let go, the clip goes to Whisper, | a speech model running on that same card.",
    "picture": "This picture is what Whisper actually sees.",
    "drawn": "It's your voice, drawn as an image.",
    "style": "Whisper also copies the style | of whatever text you give it first.",
    "list": "It used to get a plain list of words, | and it kept leaving off periods.",
    "rewritten": "So that list was rewritten as normal sentences | and tested on 981 real clips.",
    "fewer": "The ones that ended with no punctuation | went from 291 down to 17.",
    "ums": "Whisper leaves out most of your ums on its own.",
    "rules": "If one slips through, or a little word like “the” gets doubled, | "
             "a few simple text rules take it out.",
    "names": "And a small file fixes the names it keeps getting wrong.",
    "second": "There used to be a second AI polishing the text after that.",
    "checked": "Then 548 real dictations got checked, | and in 69 percent of them it hadn't changed a thing.",
    "gone": "So now it's gone.",
    "paste": "Next, it pastes through your clipboard, | and puts back the photo you had copied so you don't lose it.",
    "read": "Last, it reads the text box to check | that your words actually landed.",
    "missing": "If they didn't, maybe because you'd clicked somewhere else, | the pill offers to paste them again.",
    "vanished": "Twice, the whole app just vanished, with nothing in the log.",
    "driver": "Both times, a new NVIDIA driver had been installed | while it was running, | "
              "and that's a crash Python can't catch.",
    "watch": "Now it checks the driver version every two seconds, | and restarts itself when it changes.",
    "times": "So far, that's happened four times.",
    "toggle": "For longer thoughts, tap Right Control to start, | and tap it again to stop.",
    "keys": "Of course, as with the mouse button, all keys are customizable.",
    "local": "All of it runs on your own PC.",
    "private": "There's no account and no subscription, | and WisprClone never sends your voice anywhere.",
    "github": "The code's on GitHub if you want to take a look.",
}

# dictation.flac, with when each word starts. Placed by hand, because Whisper's
# times drift around the words it leaves out.
SPOKEN = [("Um,", 0.66), ("can", 1.92), ("you", 2.12), ("send", 2.38), ("me", 2.66), ("the", 2.78),
          ("the", 3.31), ("photos", 3.74), ("from", 4.38), ("Saturday?", 4.89)]

# The word list Whisper used to read before each clip, from config.toml until 2026-09-02.
OLD_PROMPT = "WisprClone, Wispr Flow, Claude, ClaudeMD, Fable, Ollama, SOQ"

# Typed, then run through the real cleanup rules. Keyed by what fixes each one.
EXAMPLES = {
    "_FILLER": "Um, I can be there at six.",
    "_STUTTER": "I'll send it to the the whole team.",
    "corrections.txt": "I just pushed it to github.",
}

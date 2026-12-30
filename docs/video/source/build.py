"""Builds docs/video/wisprclone-tour.mp4 in a few minutes. narration.flac is
Aoede, a Gemini 3.8 Flash TTS voice, reading script.py in one take from Google
AI Studio. dictation.flac is a real recording WisprClone saved. The rest is made
here: the transcript and the pill come from WisprClone's own code, and Chrome
draws the frames.

    .venv\\Scripts\\python.exe docs\\video\\source\\build.py
"""

import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
PARTS = 4  # stretches of the video drawn at the same time


def start(*command):
    return subprocess.Popen([sys.executable, "-B", *command], cwd=HERE,
                            creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS)


def finish(*jobs):
    if any([job.wait() for job in jobs]):
        sys.exit("build failed")


finish(start("prepare.py"))
finish(start("mix.py"), *(start("render.py", "picture", str(k), str(PARTS)) for k in range(PARTS)))
finish(start("render.py", "mux", str(HERE.parent / "wisprclone-tour.mp4")))

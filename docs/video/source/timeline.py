"""When everything happens, in seconds. The narrator's rhythm is her own: her
take plays through, with room added only where the picture needs it. Events hang
off the words she says, so a new take moves the picture with it."""

import json
import math

from script import ASSETS

FACTS = json.loads((ASSETS / "facts.json").read_text(encoding="utf-8"))
LINES = FACTS["lines"]
BEAT = 60 / 96
BAR = 4 * BEAT
POLL = 2.0  # seconds between driver checks, as in wisprclone.py

pasted = 7 * BAR
release = pasted - 0.25  # the measured median to transcribe, clean and paste
press = release - FACTS["clipSeconds"]
rewound = 9 * BAR

# Extra seconds of silence before a line, on top of the pause she left there.
ROOM = {"name": 0.45, "limit": 0.35, "hold": 0.25, "normally": 0.7, "pill": 0.15, "style": 0.15, "ums": 0.15,
        "paste": 0.55, "read": 0.1, "vanished": 1.0, "driver": 0.35, "toggle": 0.75, "keys": 0.35, "local": 0.55}


def place_lines():
    """How far each line sits from its place in the take."""
    shift, shifts = 0.0, {}
    for name, line in LINES.items():
        shift = release + 0.12 - line["words"][0] if name == "release" else shift + ROOM.get(name, 0)
        shifts[name] = shift
    return shifts


SHIFT = place_lines()


def said(line, text, nth=0):
    """The moment she says a word."""
    words = LINES[line]["caption"].replace("|", "").lower().split()
    hits = [i for i, w in enumerate(words) if w.strip(".,“”") == text.lower()]
    return SHIFT[line] + LINES[line]["words"][hits[nth]]


def after(line, wait=0.05):
    """The half beat nearest to when she finishes a line, for camera moves."""
    return round((SHIFT[line] + LINES[line]["end"] + wait) / BEAT * 2) * BEAT / 2


EVENTS = {
    # why it exists
    "limitIn": said("limit", "built"), "limitHit": said("limit", "limit"), "months": said("limit", "pay"),
    "speech": said("limit", "speech"), "text": said("limit", "text"),
    # the dictation, then again in slow motion
    "deskIn": said("hold", "you") - 0.2, "buttonHint": said("hold", "side"),
    "press": press, "release": release, "pasted": pasted,
    "quarter": said("quarter", "quarter"), "rewindFrom": rewound - 1.35, "rewindTo": rewound,
    # the hook
    "browserIn": rewound, "firstPress": said("normally", "button"), "flip": said("normally", "flips"),
    "hookDrop": said("hook", "hooks"), "secondPress": said("hook", "grabs"), "caught": said("hook", "grabs") + 0.38,
    "unmoved": said("hook", "browser"), "leaveHook": after("hook"),
    # the recorder
    "recording": said("pill", "talking") - 0.1, "metersIn": said("pill", "every") - 0.35, "duck": said("pill", "drops"),
    "leaveRecorder": after("pill"),
    # the graphics card
    "wake": said("waking", "waking"), "idle": said("idle", "slows"), "strip": said("idle", "adding") - 0.45,
    "delay": said("idle", "quarter"), "warmUp": said("warm", "warms"),
    "letGo": said("whisper", "go"), "panel": said("whisper", "whisper"), "sameCard": said("whisper", "same"),
    "scanFrom": said("picture", "picture"), "scanTo": said("drawn", "image") + 0.1, "leaveCard": after("drawn"),
    # what Whisper reads first
    "listIn": said("style", "style"), "list": said("list", "plain"), "bare": said("list", "periods"),
    "rewrite": said("rewritten", "rewritten"), "test": said("rewritten", "tested"), "clips": said("rewritten", "981"),
    "unended": said("fewer", "ended"), "fewer": said("fewer", "down"), "leavePrompt": after("fewer"),
    # cleanup
    "skipped": said("ums", "leaves"), "slip": said("rules", "one"), "slipMark": said("rules", "slips"),
    "double": said("rules", "little"), "doubleMark": said("rules", "the"), "cut": said("rules", "take"),
    "names": said("names", "small"), "wrong": said("names", "fixes"), "right": said("names", "names") + 0.15,
    "leaveCleanup": after("names"),
    # the second AI
    "check548": said("checked", "548"), "share": said("checked", "69"), "nothing": said("checked", "changed"),
    "removed": said("gone", "gone"), "leavePolish": said("paste", "next") - 0.45,
    # the clipboard
    "photoOff": said("paste", "it"), "textOn": said("paste", "through"), "ctrlV": said("paste", "clipboard") + 0.2,
    "photoBack": said("paste", "back"), "leaveClipboard": after("paste"),
    # the text box
    "landed": after("paste") + 0.8, "read": said("read", "reads"), "confirmed": said("read", "landed"),
    "missed": said("missing", "didn't"), "clickedAway": said("missing", "clicked"), "offer": said("missing", "pill"),
    "refocus": said("missing", "paste"), "hover": said("missing", "again") - 0.02,
    "click": said("missing", "again") + 0.3, "repasted": said("missing", "again") + 0.55,
    # the crash
    "leaveBox": said("vanished", "twice") - 0.55, "vanish": said("vanished", "vanished"),
    "log": said("vanished", "nothing") - 0.15, "toCard": after("vanished", 0.15),
    "newDriver": said("driver", "new"), "installed": said("driver", "installed"),
    "crash": said("driver", "crash"), "uncaught": said("driver", "can't"),
    "watching": said("watch", "now"), "poll": said("watch", "checks"), "driverChanges": said("watch", "changes") - 0.1,
    "four": said("times", "happened"),
    # the toggle key
    "hop": after("times", 0.15), "keyIn": said("toggle", "longer"), "toggleOn": said("toggle", "start"),
    "toggleOff": said("toggle", "stop"), "toKeys": said("keys", "of") - 0.35,
    "buttonKnob": said("keys", "mouse"), "keyKnob": said("keys", "keys"), "newKeys": said("keys", "customizable"),
    # all of it
    "zoomOut": said("local", "all") - 0.9, "boundary": said("local", "all"),
    "account": said("private", "account"), "subscription": said("private", "subscription"),
    "nowhere": said("private", "never"), "endCard": after("private"), "address": said("github", "github"),
}
EVENTS["noticed"] = EVENTS["poll"] + POLL * -((EVENTS["poll"] - EVENTS["driverChanges"]) // POLL)
EVENTS["finale"] = round(EVENTS["nowhere"] / BAR) * BAR  # the last chord, on the bar nearest that promise
LENGTH = math.ceil(SHIFT["github"] + LINES["github"]["end"] + 2)  # her last word, then a two second fade


def save():
    """For the page, which can't import this."""
    (ASSETS / "timeline.json").write_text(json.dumps(
        {"length": LENGTH, "poll": POLL, "shift": SHIFT, "events": EVENTS, "facts": FACTS}), encoding="utf-8")


if __name__ == "__main__":
    print(f"{LENGTH:.1f} s")
    for name, t in sorted([(n, t) for n, t in EVENTS.items()] +
                          [(f"  > {n}", SHIFT[n] + line["words"][0]) for n, line in LINES.items()], key=lambda e: e[1]):
        print(f"{t:7.2f}  {name}")

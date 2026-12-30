"""Builds everything the scenes draw from: where each line sits in the narrator's
take, the dictation run through WisprClone's real pipeline, and real pill frames."""

import collections
import difflib
import json
import math
import re
import sys
import time
import tomllib
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageFont

from script import ASSETS, EXAMPLES, LINES, OLD_PROMPT, SPOKEN

HERE = Path(__file__).parent
REPO = HERE.parents[2]
sys.path.insert(0, str(REPO))  # for WisprClone's own modules, imported where used

RATE = 16000
TICK = 0.033  # the app's UI tick


def letters(text):
    return re.sub(r"[^a-z0-9]", "", text.lower())


def matches(a, b):
    """Index pairs of the items two sequences share, in order."""
    blocks = difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()
    return [(i + k, j + k) for i, j, size in blocks for k in range(size)]


# --- narration --------------------------------------------------------------

def heard_letters(model, take):
    """Every letter Whisper hears in the take, with the moment it is spoken."""
    segments, _ = model.transcribe(take, language="en", word_timestamps=True, condition_on_previous_text=False)
    spelled, times = "", []
    for word in (w for s in segments for w in s.words):
        heard = letters(word.word)
        spelled += heard
        times.extend(np.linspace(word.start, word.end, len(heard), endpoint=False))
    return spelled, times


def pauses(take, shortest=0.1):
    """Start and end of every stretch of silence."""
    level = np.sqrt(np.convolve(take ** 2, np.ones(480) / 480, "same"))
    quiet = np.r_[0, level < 0.04 * np.percentile(level, 95), 0]
    edges = np.flatnonzero(np.diff(quiet)).reshape(-1, 2) / RATE
    return edges[edges[:, 1] - edges[:, 0] > shortest]


def word_starts(model, take, words):
    """When each word of the script is spoken. Matched letter by letter, so
    'WisprClone' heard as two words or '69 percent' as '69%' still lines up."""
    script = "".join(map(letters, words))
    spelled, times = heard_letters(model, take)
    known = {i: times[j] for i, j in matches(script, spelled)}
    print(f"narration: {len(known) / len(script):.1%} of the script's letters heard")
    firsts = np.cumsum([0] + [len(letters(w)) for w in words[:-1]])
    starts = np.interp(firsts, sorted(known), [known[i] for i in sorted(known)])
    for falls_silent, voice_returns in pauses(take):  # Whisper starts some words inside the pause before them
        starts[(starts >= falls_silent) & (starts < voice_returns)] = voice_returns
    return starts


def cut_lines(model, take):
    """Each line's stretch of the take, cut mid-pause, when its voice ends, and its word times."""
    captions = {name: text.replace("|", "").split() for name, text in LINES.items()}
    starts = word_starts(model, take, [w for words in captions.values() for w in words])
    firsts = np.cumsum([0] + [len(words) for words in captions.values()])
    silences = pauses(take)
    cuts, ends = [0.0], []
    for first in firsts[1:-1]:
        falls_silent, voice_returns = silences[np.argmin(np.abs(silences[:, 1] - starts[first]))]
        assert abs(voice_returns - starts[first]) < 0.6, f"no pause before word {first}"
        starts[first] = voice_returns
        ends.append(falls_silent)
        cuts.append((falls_silent + voice_returns) / 2)
    cuts.append(len(take) / RATE)
    ends.append(silences[-1][0] if silences[-1][1] > cuts[-1] - 0.05 else cuts[-1])
    return {name: {"from": round(cuts[i], 3), "to": round(cuts[i + 1], 3), "end": round(ends[i], 3),
                   "words": [round(t, 3) for t in starts[firsts[i]:firsts[i + 1]]]}
            for i, name in enumerate(captions)}


# --- the dictation ------------------------------------------------------------

def run_real_pipeline(app, audio):
    from cleanup import _proper_nouns, clean_text, join_segments
    from transcribe import normalize, trim_trailing_silence

    clip = normalize(trim_trailing_silence(audio), app.normalize_peak)
    app._transcribe(clip)
    seconds = []
    for _ in range(7):
        start = time.perf_counter()
        segments = app._transcribe(clip)
        seconds.append(time.perf_counter() - start)
    rules = REPO / "corrections.txt.example", REPO / "emphasis_words.txt.example"
    raw = join_segments([s.text for s in segments], _proper_nouns(app.cfg["prompt"], rules[0]))
    mel = app.model.feature_extractor(clip)[:, :math.ceil(len(clip) / 160)]
    return raw, clean_text(raw, *rules), {tag: clean_text(text, *rules) for tag, text in EXAMPLES.items()}, \
        sorted(seconds)[3], mel


def changes(before, after):
    """Each word paired with what it became, or None if it was dropped."""
    before, after = before.split(), after.split()
    became = {i: after[j] for i, j in matches([letters(w) for w in before], [letters(w) for w in after])}
    return [[word, became.get(i)] for i, word in enumerate(before)]


def save_mel(mel):
    """The log-mel picture Whisper reads, in the app's blues."""
    level = np.clip((mel - np.percentile(mel, 20)) / np.ptp(np.percentile(mel, [20, 99.7])), 0, 1)
    stops = np.array([(24, 26, 40), (36, 62, 140), (58, 118, 240), (90, 200, 250), (225, 247, 255)], float)
    at = np.linspace(0, 1, len(stops))
    rgb = np.stack([np.interp(level, at, stops[:, c]) for c in range(3)], -1)
    Image.fromarray(rgb[::-1].astype(np.uint8)).save(ASSETS / "mel.png")


def block_levels(audio):
    """Microphone level per UI tick, scaled to sit mid-meter like the app's own gain."""
    rms = np.array([np.sqrt(np.mean(audio[i:i + 512] ** 2)) for i in
                    (int(t * RATE) for t in np.arange(0, len(audio) / RATE - TICK, TICK))])
    return np.minimum(1, rms / np.percentile(rms[rms > 0.005], 92) * 0.9)


def save_pill_frames(levels):
    """Frames from the app's own Pill._render, kept at its supersampled size.
    The recording runs once from silence, then again so that it can loop."""
    import ui
    ui._S = 12
    pill = ui.Pill.__new__(ui.Pill)
    pill.levels = collections.deque([0.0] * ui._NBARS, maxlen=ui._NBARS)
    pill._font = ImageFont.truetype("segoeui.ttf", 9 * ui._S)
    pill._font_count = ImageFont.truetype("segoeui.ttf", 10 * ui._S)
    pill._x_hover = pill._x_dismissing = pill._check_hover = pill._check_flashing = False

    def render(name, state, level=0.0):
        with patch.object(Image.Image, "resize", lambda self, *a, **k: self):
            frame = np.array(pill._render(state, level))
        # the blur leaves the halo dark at its rim, invisible at 1x but muddy at 10x
        frame[frame[..., 3] < 255, :3] = (195, 238, 255)
        Image.fromarray(frame).save(ASSETS / f"pill_{name}.png", compress_level=1)

    pill._w = ui._W
    breaths = round(len(levels) * TICK / 1.8)  # whole breaths of the halo, so the loop has no seam
    for i in range(len(levels) + ui._NBARS):
        level = float(levels[i % len(levels)])
        pill.levels.append(level)
        pill._glow = 0.5 - 0.5 * math.cos(2 * math.pi * breaths * i / len(levels))
        render(f"rec_{i:03}", "recording", level)
    pill._w = ui._W_RESULT
    for seconds in (10, 9):
        render(f"offer_{seconds}", "result", seconds)
    pill._check_hover = True
    render("hover", "result", 9)
    pill._check_flashing = True
    render("click", "result", 9)
    return ui._NBARS


def main():
    from faster_whisper.audio import decode_audio
    from transcribe import Status, Transcriber
    ASSETS.mkdir(exist_ok=True)
    cfg = tomllib.loads((REPO / "config.toml").read_text(encoding="utf-8"))
    app = Transcriber(cfg, REPO, None, Status())
    app._load_models()

    lines = cut_lines(app.model, decode_audio(str(HERE / "narration.flac"), RATE))
    clip = decode_audio(str(HERE / "dictation.flac"), RATE)
    raw, clean, examples, seconds, mel = run_real_pipeline(app, clip)
    print(f"dictation: {len(clip) / RATE:.2f}s whisper={seconds:.2f}s\n  raw: {raw}\n  out: {clean}")
    save_mel(mel)
    levels = block_levels(clip)
    wrap = save_pill_frames(levels)
    peaks = np.abs(clip[:len(clip) // 160 * 160]).reshape(-1, 160).max(1)
    said = " ".join(word for word, _ in SPOKEN)
    (ASSETS / "facts.json").write_text(json.dumps({
        "lines": {name: {"caption": LINES[name], **line} for name, line in lines.items()},
        "spoken": SPOKEN, "clean": clean, "clipSeconds": round(len(clip) / RATE, 3),
        "written": [[became, SPOKEN[i][1]] for i, (_, became) in enumerate(changes(said, raw)) if became],
        "fixes": {"Whisper": changes(said, raw),
                  **{tag: changes(text, examples[tag]) for tag, text in EXAMPLES.items()}},
        "prompt": app.cfg["prompt"], "oldPrompt": OLD_PROMPT, "ticks": len(levels), "wrap": wrap,
        "wave": [round(float(p), 3) for p in peaks / peaks.max()]}, indent=1), encoding="utf-8")
    import timeline  # reads the facts just written
    timeline.save()


if __name__ == "__main__":
    main()

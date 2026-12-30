"""The soundtrack: the narrator, the dictation, synthesized music and effects.
The music really drops to 1% while the video shows WisprClone turning it down."""

import wave
from pathlib import Path

import numpy as np
from faster_whisper.audio import decode_audio

from script import ASSETS
from timeline import BAR, BEAT, EVENTS as E, FACTS, LENGTH, LINES, POLL, SHIFT

SR = 48000
N = int(LENGTH * SR)
rng = np.random.default_rng(7)
D9 = (50, 57, 61, 64, 66)
B9 = (47, 54, 57, 61, 62)
G9 = (43, 50, 59, 66, 69)
A6 = (45, 52, 62, 64, 66)
E9 = (40, 47, 55, 59, 66)
MAIN, SIDE, LOW = [D9, B9, G9, A6], [G9, A6, B9, E9], [B9, B9, G9, G9]


def seconds(n):
    return np.arange(n) / SR


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def add(bus, at, sound, gain=1.0, pan=0.0):
    """Mix a mono or stereo sound into a stereo bus; pan runs -1 to 1."""
    if sound.ndim == 1:
        angle = (pan + 1) * np.pi / 4
        sound = np.stack([sound * np.cos(angle), sound * np.sin(angle)]) * np.sqrt(2)
    i = int(at * SR)
    n = min(sound.shape[1], bus.shape[1] - i)
    bus[:, i:i + n] += sound[:, :n] * gain


def shape(audio, response):
    """Filter by multiplying the spectrum with response(frequencies)."""
    n = audio.shape[-1]
    size = 1 << (n + SR // 4).bit_length()
    freqs = np.fft.rfftfreq(size, 1 / SR)
    return np.fft.irfft(np.fft.rfft(audio, size) * response(freqs), size)[..., :n]


def band(low, high, steep=4):
    def response(f):
        f = np.maximum(f, 1e-3)
        return 1 / np.sqrt(1 + (low / f) ** (2 * steep)) / np.sqrt(1 + (f / high) ** (2 * steep))
    return response


def fades(n, attack, decay):
    t = seconds(n)
    return np.minimum(1, t / attack) * np.exp(-t / decay)


# --- voices ---------------------------------------------------------------

def recording(name, response, loudness=0.1):
    """One of the two voice files at 48 kHz, set to a level and otherwise left alone."""
    audio = shape(decode_audio(str(Path(__file__).parent / f"{name}.flac"), SR), response)
    return audio * loudness / np.sqrt(np.mean(audio[np.abs(audio) > 0.02] ** 2))


def narration():
    """Her take, each line moved to its place. The cuts fall in her pauses."""
    take, placed = recording("narration", band(70, 11800)), np.zeros((2, N))
    for name, line in LINES.items():
        piece = take[int(line["from"] * SR):int(line["to"] * SR)].copy()
        edge = np.linspace(0, 1, int(0.01 * SR))
        piece[:len(edge)] *= edge
        piece[-len(edge):] *= edge[::-1]
        add(placed, line["from"] + SHIFT[name], piece)
    return placed


def smooth(x, attack_s, release_s, step=48):
    """Envelope follower on 1 ms steps, stretched back to samples."""
    peaks = np.abs(x[:len(x) // step * step]).reshape(-1, step).max(1)
    up, down = (np.exp(-step / SR / s) for s in (attack_s, release_s))
    level, out = 0.0, np.empty(len(peaks))
    for i, p in enumerate(peaks):
        k = up if p > level else down
        level = k * level + (1 - k) * p
        out[i] = level
    return np.interp(np.arange(len(x)), np.arange(len(peaks)) * step, out)


# --- music ----------------------------------------------------------------

def pad(chord, length):
    n = int(length * SR)
    t = seconds(n)
    out = np.zeros((2, n))
    for note in chord:
        for side, cents in ((0, -5), (1, 5), (None, 0)):
            f = hz(note) * 2 ** (cents / 1200)
            tone = sum(np.exp(-k * f / 650) / k * np.sin(2 * np.pi * k * f * t + rng.uniform(0, 6.28))
                       for k in range(1, 9) if k * f < 4000)
            if side is None:
                out += tone * 0.6
            else:
                out[side] += tone
    env = np.minimum(1, t / 0.7) * np.minimum(1, (length - t) / 1.1)
    return out * np.sin(np.clip(env, 0, 1) * np.pi / 2) ** 2 * 0.05


def pluck(note, length=1.1):
    t = seconds(int(length * SR))
    f = hz(note)
    bell = np.sin(2 * np.pi * f * t + 1.3 * np.exp(-t / 0.08) * np.sin(2 * np.pi * 2 * f * t))
    return bell * np.minimum(1, t / 0.004) * np.exp(-t / 0.28) * np.minimum(1, (length - t) / 0.1)


def bass(note, length):
    t = seconds(int(length * SR))
    f = hz(note)
    tone = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.2)
    return tone * np.minimum(1, t / 0.012) * np.minimum(1, (length - t) / 0.09) * np.exp(-t / 1.2)


def kick():
    t = seconds(int(0.26 * SR))
    phase = 2 * np.pi * (48 * t + 60 * 0.035 * (1 - np.exp(-t / 0.035)))
    return np.sin(phase) * np.exp(-t / 0.085) * np.minimum(1, t / 0.002)


def hat(length=0.06):
    n = int(length * SR)
    return shape(rng.standard_normal(n), band(6500, 13000)) * np.exp(-seconds(n) / 0.016)


def echo(x, delay_s, feedback=0.42, taps=4):
    """Ping-pong delay."""
    out, step = x.copy(), int(delay_s * SR)
    for k in range(1, taps + 1):
        late = np.roll(x if k % 2 == 0 else x[::-1], k * step, axis=1)
        late[:, :k * step] = 0
        out += late * feedback ** k
    return out


def reverb(x, seconds_long=1.9, low=250, high=5200):
    n = int(seconds_long * SR)
    tail = rng.standard_normal((2, n)) * np.exp(-seconds(n) * 6.9 / seconds_long)
    tail[:, :int(0.012 * SR)] = 0
    size = 1 << (x.shape[1] + n).bit_length()
    f = np.fft.rfftfreq(size, 1 / SR)
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(tail, size) * band(low, high, 2)(f), size)
    return wet[:, :x.shape[1]] / np.sqrt(n / 6.9)


def snap():
    n = int(0.16 * SR)
    return shape(rng.standard_normal(n), band(1300, 6500)) * fades(n, 0.002, 0.035)


def chords():
    """One chord a bar. It darkens for the crash, and the last chord rings until the end."""
    crash, last = int(E["vanish"] / BAR), round(E["finale"] / BAR)
    verse = (MAIN * 5 + SIDE * 2 + MAIN * 2 + SIDE + MAIN * 3)[:crash]
    story = LOW * 2
    ending = (MAIN * 4)[:last - 4 - crash - len(story)] + [B9, G9, A6, A6]
    return verse + story + ending + [D9]


def compose():
    pads, plucks, low, drums = (np.zeros((2, N)) for _ in range(4))
    bars = chords()
    final = (len(bars) - 1) * BAR
    textures = {chord: pad(chord, BAR + 1.0) for chord in set(bars)}
    within = lambda t, *spans: any(E.get(a, a) <= t < E.get(b, b) for a, b in spans)
    pattern = (0, 2, 4, 3, 1, 3, 2, 4)
    for bar, chord in enumerate(bars):
        t0 = bar * BAR
        ending = t0 == final
        add(pads, t0, pad(chord, LENGTH - t0 + 1.2) * 1.3 if ending else textures[chord])  # held into the fade
        top = [n + 12 if n < 62 else n for n in chord]
        for i in range(8):
            t = t0 + i * BEAT / 2
            told = within(t, ("vanish", "watching"))  # the crash story has only the pads under it
            if not (told or ending and i > 4 or bar < 2 and i % 2):
                bright = 12 if i % 4 == 2 and within(t, ("leaveCard", "leavePrompt"), ("noticed", LENGTH)) else 0
                accent = 0.62 if i % 4 else 1
                add(plucks, t, pluck(top[pattern[i]] + bright), 0.085 * accent, 0.5 * np.sin(i * 2.1 + bar))
            if within(t, ("rewindTo", "vanish"), ("hop", final)):
                add(drums, t, hat(), 0.05 if i % 2 else 0.022, 0.25)
                if i in (0, 4):
                    add(drums, t, kick(), 0.2)
                if i in (2, 6) and within(t, ("leavePrompt", "vanish"), ("hop", final)):
                    add(drums, t, snap(), 0.07, -0.1)
        for beat, length in ((0, 1.35), (1.5, 0.5), (2.5, 1.3)):
            t = t0 + beat * BEAT
            if within(t, ("pasted", "vanish"), ("poll", final)):
                add(low, t, bass(chord[0] - 12 if chord[0] > 42 else chord[0], length * BEAT), 0.13)
    add(low, final, bass(38, 2.4), 0.15)
    plucks = echo(plucks, 0.75 * BEAT)
    music = pads + plucks + low + drums
    return music + reverb(pads * 0.5 + plucks * 0.8 + drums * 0.15) * 0.35


# --- effects --------------------------------------------------------------

def click(pitch=2100, body=0.4):
    n = int(0.05 * SR)
    t = seconds(n)
    snap = rng.standard_normal(n) * np.exp(-t / 0.0012)
    ring = np.sin(2 * np.pi * pitch * t) * np.exp(-t / 0.004)
    thump = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.012)
    return shape(snap * 0.6 + ring * 0.5 + thump * body, band(120, 9000))


def tone(freq, length=0.35, decay=0.1, attack=0.006):
    t = seconds(int(length * SR))
    return (np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t)) * fades(len(t), attack, decay)


def glide(start, stop, length, decay):
    t = seconds(int(length * SR))
    freq = start * (stop / start) ** (t / length)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * fades(len(t), 0.004, decay)


def bell(note, length=1.4):
    t = seconds(int(length * SR))
    f = hz(note)
    return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d)
               for r, a, d in ((1, 1, 0.4), (2.0, 0.35, 0.2), (3.01, 0.15, 0.1))) * np.minimum(1, t / 0.003)


def whoosh(length, low=350, high=1900):
    """Noise through a band that rises to the middle and falls again."""
    n = int(length * SR)
    x = np.linspace(0, 1, n)
    noise = rng.standard_normal(n)
    layers = [shape(noise, band(c / 1.5, c * 1.5, 3)) for c in np.geomspace(low, high, 4)]
    height = np.sin(np.pi * x) * 3
    mixed = sum(layer * np.clip(1 - np.abs(height - i), 0, 1) for i, layer in enumerate(layers))
    return mixed * np.sin(np.pi * x) ** 1.5


def fans(length=1.5):
    """A breath of fan noise as the graphics card wakes, gone again before it gets in the way."""
    t = seconds(int(length * SR))
    air = shape(rng.standard_normal((2, len(t))), band(160, 900, 2))
    return air * np.minimum(1, t / 0.4) * (1 - t / length) ** 1.5


def effects():
    fx = np.zeros((2, N))

    def cue(t, notes, gain=0.1):
        for i, freq in enumerate(notes):
            add(fx, t + 0.075 * i, tone(freq), gain)

    def pop(t, gain=0.16, pan=0.0):
        add(fx, t, glide(330, 560, 0.11, 0.045), gain, pan)

    def ding(t, gain=0.05, notes=(81, 86)):
        for i, note in enumerate(notes):
            add(fx, t + 0.09 * i, bell(note), gain)

    def thud(t, gain=0.4):
        add(fx, t, glide(150, 62, 0.22, 0.07), gain)
        add(fx, t, click(900, 0.8), gain / 2)

    up, down = (659.3, 987.8), (987.8, 659.3)

    # why it exists
    pop(E["limitIn"])
    thud(E["limitHit"])
    for i in range(12):
        add(fx, E["months"] + i * 0.07, click(1500 + 90 * i, 0.3), 0.22, i / 6 - 0.9)
    add(fx, E["speech"] - 0.85, whoosh(0.4, 400, 1500), 0.1)
    add(fx, E["speech"] - 0.35, whoosh(0.5, 700, 2600), 0.07, -0.3)
    pop(E["text"] - 0.1, 0.2, 0.3)
    add(fx, E["deskIn"] - 0.1, whoosh(0.8), 0.13)

    # the dictation
    add(fx, E["press"], click(), 0.5, -0.4)
    cue(E["press"] + 0.03, up)
    add(fx, E["release"], click(1700), 0.4, -0.4)
    cue(E["release"] + 0.03, down, 0.08)
    add(fx, E["pasted"], glide(330, 660, 0.14, 0.05), 0.28, 0.2)

    # the hook
    add(fx, E["firstPress"], click(), 0.4, -0.4)
    add(fx, E["firstPress"] + 0.05, whoosh(0.45, 500, 2600), 0.09, 0.1)
    add(fx, E["flip"], whoosh(0.42, 1400, 5200), 0.16, 0.5)
    thud(E["hookDrop"] + 0.24, 0.5)
    add(fx, E["secondPress"], click(), 0.4, -0.4)
    add(fx, E["caught"], glide(900, 380, 0.22, 0.07), 0.2)
    for move, length in (("leaveHook", 0.95), ("leaveRecorder", 0.95), ("leaveCard", 0.95), ("leavePrompt", 0.9),
                         ("leaveCleanup", 0.95), ("leavePolish", 0.95), ("leaveClipboard", 0.95), ("leaveBox", 1.4),
                         ("toCard", 1.1), ("hop", 1.7), ("toKeys", 1.0), ("zoomOut", 1.4), ("endCard", 1.2)):
        add(fx, E[move], whoosh(length), 0.13)

    # the recorder and the graphics card
    cue(E["recording"] + 0.03, up, 0.07)
    add(fx, E["duck"], glide(620, 150, 0.5, 0.22), 0.1)
    for wakes in ("wake", "warmUp"):
        add(fx, E[wakes], fans(), 0.02)
    add(fx, E["wake"] - 0.7, whoosh(0.7, 500, 2200), 0.08, -0.4)
    pop(E["strip"])
    thud(E["delay"] - 0.25, 0.25)
    add(fx, E["warmUp"], whoosh(0.6, 600, 2600), 0.1)
    ding(E["warmUp"] + 0.6)
    add(fx, E["letGo"], click(1700), 0.3, -0.2)
    cue(E["letGo"] + 0.03, down, 0.07)
    pop(E["panel"] - 0.1, 0.2)
    scanned = (E["scanTo"] - E["scanFrom"]) / FACTS["clipSeconds"]
    for i, (_, moment) in enumerate(FACTS["written"]):
        add(fx, E["scanFrom"] + scanned * moment, bell((74, 76, 78, 81, 83)[i % 5], 0.5), 0.03, i / 7 - 0.5)

    # what Whisper reads first
    pop(E["listIn"] + 0.05, 0.14, 0.3)
    add(fx, E["bare"] - 0.35, tone(247, 0.3, 0.08), 0.09, 0.3)
    for i in range(9):
        add(fx, E["rewrite"] + 0.1 + i * 0.075, click(1900 + 60 * (i % 3), 0.2), 0.13, -0.4)
    ding(E["rewrite"] + 0.75, 0.06)
    for i in range(36):
        add(fx, E["clips"] - 0.42 + i * 0.022, click(2400 + 22 * i, 0.05), 0.07, i / 18 - 1)
    add(fx, E["unended"], glide(520, 260, 0.5, 0.2), 0.12)
    for i in range(10):
        add(fx, E["fewer"] + i * 0.075, bell((74, 76, 78, 81, 83)[i % 5] + 12 * (i // 5), 0.4), 0.028, i / 5 - 1)
    ding(E["fewer"] + 0.85)

    # cleanup
    for row in ("slip", "double", "names"):
        pop(E[row], 0.1, -0.3)
    for mark in ("skipped", "slipMark", "doubleMark", "wrong"):
        add(fx, E[mark], tone(330, 0.2, 0.05), 0.08)
    for i, cut in enumerate((E["skipped"] + 0.7, E["cut"], E["cut"] + 0.3)):
        add(fx, cut, whoosh(0.2, 1800, 5000), 0.2, 0.2 * i - 0.2)
        add(fx, cut + 0.2, glide(420 + 90 * i, 700 + 110 * i, 0.12, 0.045), 0.18, 0.2 * i - 0.2)
    ding(E["right"] + 0.25)

    # the second AI
    for i in range(14):
        add(fx, E["check548"] + i * 0.16, click(1300 + 40 * (i % 4), 0.4), 0.13, 0.4 * (-1) ** i)
    add(fx, E["share"], glide(260, 520, 0.6, 0.3), 0.08)
    add(fx, E["removed"] + 0.05, glide(520, 90, 0.7, 0.35), 0.16)
    thud(E["removed"] + 0.7, 0.35)

    # the clipboard and the text box
    add(fx, E["photoOff"], whoosh(0.4, 700, 2800), 0.1, -0.3)
    add(fx, E["textOn"], glide(260, 180, 0.12, 0.05), 0.25)
    add(fx, E["ctrlV"], click(1300, 0.9), 0.4, 0.4)
    add(fx, E["ctrlV"] + 0.11, click(1500, 0.8), 0.4, 0.45)
    add(fx, E["ctrlV"] + 0.18, whoosh(0.5, 600, 3000), 0.14, -0.3)
    add(fx, E["photoBack"], whoosh(0.35, 700, 2400), 0.09, -0.2)
    add(fx, E["photoBack"] + 0.36, glide(240, 170, 0.12, 0.05), 0.25)
    add(fx, E["landed"], glide(330, 660, 0.14, 0.05), 0.25, 0.2)
    add(fx, E["read"], whoosh(0.8, 1500, 4200), 0.05, 0.2)
    ding(E["confirmed"], 0.06)
    add(fx, E["clickedAway"] + 0.12, glide(260, 150, 0.3, 0.12), 0.2, 0.2)
    pop(E["offer"], 0.16, 0.2)
    for t in (E["clickedAway"], E["refocus"], E["click"]):
        add(fx, t, click(), 0.42, 0.2)
    add(fx, E["repasted"], glide(330, 660, 0.14, 0.05), 0.28, 0.2)
    ding(E["repasted"] + 0.1)

    # the crash, and the check that came out of it
    add(fx, E["vanish"], glide(130, 38, 0.6, 0.2), 0.5)
    add(fx, E["vanish"], click(700, 1.0), 0.35)
    pop(E["log"], 0.12)
    add(fx, E["newDriver"], whoosh(0.45, 900, 3600), 0.12, -0.2)
    thud(E["installed"], 0.45)
    add(fx, E["crash"], tone(196, 0.45, 0.14), 0.14, 0.3)
    add(fx, E["uncaught"] - 0.1, glide(880, 110, 0.85, 0.4), 0.17, 0.3)
    for k in range(int((E["noticed"] - E["poll"]) / POLL)):
        add(fx, E["poll"] + k * POLL, click(2600, 0.2), 0.2)
        add(fx, E["poll"] + k * POLL + 0.28, bell(86, 0.6), 0.04)
    add(fx, E["driverChanges"], whoosh(0.4, 900, 3600), 0.1, -0.2)
    thud(E["driverChanges"] + 0.4, 0.35)
    cue(E["noticed"] + 0.02, (440, 440), 0.12)
    add(fx, E["noticed"] + 0.35, glide(420, 120, 0.3, 0.12), 0.18)
    add(fx, E["noticed"] + 0.8, glide(220, 660, 0.35, 0.16), 0.2)
    for i in range(4):
        add(fx, E["four"] - 0.45 + i * 0.22, bell((74, 78, 81, 86)[i], 0.7), 0.055, i / 3 - 0.5)

    # the toggle key, and the end
    pop(E["keyIn"], 0.12, -0.5)
    for tap, notes in (("toggleOn", up), ("toggleOff", down)):
        add(fx, E[tap], click(1300, 0.9), 0.4, -0.5)
        cue(E[tap] + 0.03, notes, 0.07)
    add(fx, E["toggleOff"] + 0.75, glide(330, 660, 0.14, 0.05), 0.2, -0.3)
    for knob, pan in (("buttonKnob", -0.4), ("keyKnob", -0.4), ("newKeys", 0.3)):
        add(fx, E[knob], click(1700, 0.5), 0.25, pan)
    for i, note in enumerate((74, 78, 81, 85, 88)):
        add(fx, E["boundary"] + 0.16 * i, bell(note), 0.045, i / 2 - 1)
    for i, promise in enumerate(("account", "subscription", "nowhere")):
        pop(E[promise], 0.12, 0.5 * i - 0.5)
        add(fx, E[promise] + 0.12, bell((81, 83, 86)[i], 0.8), 0.045, 0.5 * i - 0.5)
    ding(E["address"], 0.05, (78, 81, 86))
    return fx + reverb(fx) * 0.22


# --- mixing ---------------------------------------------------------------

def ramp(points):
    """Piecewise-linear gain over the whole timeline from (time, gain) pairs."""
    times, gains = zip(*points)
    return np.interp(seconds(N), times, gains)


def app_volume():
    """What WisprClone does to other apps: 1% while the mic is hot. In the slow
    walk-through it comes back early, once the camera has left the meters."""
    points = [(0, 1)]
    for down, fall, back in ((E["press"], 0.12, E["release"]), (E["duck"], 0.45, E["leaveRecorder"]),
                             (E["toggleOn"] + 0.3, 0.45, E["toggleOff"])):
        points += [(down, 1), (down + fall, 0.01), (back, 0.01), (back + 0.3, 1)]
    return ramp(points)


def wind_down(music, at, length=0.45):
    """The music slowing to a stop, the way a tape does when the power goes."""
    k = np.linspace(0, 1, int(length * SR))
    position = (at + length * (k - k ** 2 / 2)) * SR
    return np.stack([np.interp(position, np.arange(N), side) for side in music]) * (1 - k) ** 0.5


def rewind_sound(bus):
    """The demo's own sound, backwards and sped up."""
    a, b = int(E["press"] * SR), int(E["rewindFrom"] * SR)
    out = int((E["rewindTo"] - E["rewindFrom"]) * SR)
    position = np.linspace(b - 1, a, out)
    sound = np.stack([np.interp(position, np.arange(a, b), side[a:b]) for side in bus])
    edge = np.minimum(1, np.minimum(np.arange(out), np.arange(out)[::-1]) / (0.12 * SR))
    return shape(sound, band(200, 5000, 2)) * edge


def k_weight(f):
    """How loud the ear finds each frequency, per ITU-R BS.1770."""
    w = 1j * np.maximum(f, 1e-6)
    shelf = 10 ** (4 / 20 * (1 / (1 + (1500 / np.maximum(f, 1e-6)) ** 4)))
    return shelf * (w / (w + 38)) ** 2


def loudness(x):
    """Integrated loudness in LUFS, gated."""
    y = shape(x, k_weight)
    block, hop = int(0.4 * SR), int(0.1 * SR)
    power = np.array([np.mean(y[:, i:i + block] ** 2, axis=1).sum()
                      for i in range(0, y.shape[1] - block, hop)])
    level = -0.691 + 10 * np.log10(power + 1e-12)
    kept = power[level > -70]
    gate = -0.691 + 10 * np.log10(kept.mean()) - 10
    return -0.691 + 10 * np.log10(power[level > gate].mean())


def limit(x, ceiling=0.84):
    """Look-ahead peak limiter, ceiling about -1.5 dBFS."""
    step = 48
    peaks = np.abs(x).max(0)[:N // step * step].reshape(-1, step).max(1)
    need = np.minimum(1, ceiling / np.maximum(peaks, 1e-6))
    held = np.array([need[max(0, i - 4):i + 6].min() for i in range(len(need))])
    kernel = np.hanning(11)[1:-1]
    gain = np.convolve(np.pad(held, 4, mode="edge"), kernel / kernel.sum(), "valid")
    return x * np.minimum(np.interp(np.arange(N), np.arange(len(gain)) * step + step / 2, gain), 1)


def main():
    voice, dictated = narration(), np.zeros((2, N))
    add(dictated, E["press"], recording("dictation", band(100, 7600), 0.095), 1.0, 0.15)
    voice += reverb(voice, 0.35, 400, 6000) * 0.05

    fx = effects() * 0.8
    music = compose()
    talking = np.clip(smooth(voice[0], 0.12, 0.5) / 0.08, 0, 1)
    room_for_voice = lambda f: 1 - 0.35 * np.exp(-(np.log2(np.maximum(f, 1) / 1900) / 0.9) ** 2)
    music = shape(music, room_for_voice) * (1 - 0.72 * talking) * 0.5
    stop = wind_down(music, E["vanish"])
    a, b = E["rewindFrom"], E["rewindTo"]
    music *= app_volume() * ramp([(0, 1), (a - 0.1, 1), (a + 0.05, 0), (b - 0.05, 0), (b, 1),
                                  (E["vanish"], 1), (E["vanish"] + 0.01, 0), (E["toCard"], 0), (E["toCard"] + 1.2, 0.8),
                                  (E["watching"], 0.8), (E["noticed"], 1), (E["noticed"] + 0.35, 1),
                                  (E["noticed"] + 0.45, 0.15), (E["noticed"] + 0.8, 0.15), (E["noticed"] + 1, 1)])
    add(music, E["vanish"], stop)

    mix = voice + dictated + fx + music
    add(mix, a, rewind_sound(dictated + fx + music), 0.5)
    under = talking > 0.5
    voice_power, music_power = (np.mean(shape(x, k_weight)[:, under] ** 2) for x in (voice, music))
    gap = 10 * np.log10(voice_power / music_power)
    print(f"voice {loudness(voice):.1f}  music {loudness(music):.1f}  fx {loudness(fx):.1f} LUFS, "
          f"voice {gap:.1f} dB over music")
    mix *= np.sin(ramp([(LENGTH - 2, 1), (LENGTH, 0)]) * np.pi / 2) ** 2
    mix = limit(mix * 10 ** ((-16 - loudness(mix)) / 20))
    print(f"mix {loudness(mix):.1f} LUFS, peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS")
    level = lambda start, end: music[:, int(start * SR):int(end * SR)].std()
    print(f"music while recording: {level(E['duck'] + 0.6, E['leaveRecorder'] - 0.05) / level(24, 27) * 100:.1f}% "
          "of its level before")
    with wave.open(str(ASSETS / "mix.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix.T * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    main()

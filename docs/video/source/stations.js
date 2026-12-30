// The stops on one sentence's trip through WisprClone, in the order it makes them.

import {
  c, COLOR, FONT, MONITOR, clamp01, lerp, linear, inOut, out, back, during, at, measure, text, box, line, glow, bead,
  capsule, check, cross, pill, mouse, monitor, browser, photo, clipboard, keycap, pointer, sheet, graphicsCard,
} from './props.js';
import { E, FACTS, held, between, distance, alive } from './clock.js';
import { ROW, DROP, MOVE } from './world.js';

const image = async name => createImageBitmap(await (await fetch(`assets/${name}.png`)).blob());
const recFrames = await Promise.all(Array.from({ length: FACTS.ticks + FACTS.wrap },
  (_, i) => image(`pill_rec_${String(i).padStart(3, '0')}`)));
const offerFrames = Object.fromEntries(await Promise.all(
  ['offer_10', 'offer_9', 'hover', 'click'].map(async n => [n, await image(`pill_${n}`)])));
const mel = await image('mel');

const TICK = 0.033;
const running = (t, draw) => at(0, 0, draw, { alpha: alive(t) });
const rebound = t => during(t, E.newKeys, 0.3) * (1 - during(t, E.zoomOut, 0.4));  // other hotkeys, for a moment

// --- the opening demo ----------------------------------------------------------

// The demo's own clock, which runs backwards during the rewind.
const deskTime = t => t < E.rewindFrom ? t
  : lerp(E.rewindFrom, E.press - 0.3, inOut(clamp01((t - E.rewindFrom) / (E.rewindTo - E.rewindFrom))));

// Plays the recorded frames, then loops them without a seam.
function recordingPill(t, from, x, y, scale, skip = 0) {
  const i = Math.floor((t - from) / TICK) + skip, j = i % FACTS.ticks;
  if (t < from) return;
  const pop = during(t, from, 0.16, out);
  glow(x, y, 52 * scale, 30 * scale, '110,205,255', 0.4 * pop);
  pill(recFrames[i >= FACTS.ticks && j < FACTS.wrap ? FACTS.ticks + j : j], x, y, scale * lerp(0.75, 1, pop), pop);
}

export function desk(t) {
  const now = deskTime(t);
  const leaving = during(t, E.browserIn, 0.65, k => k ** 3);
  if (t < E.deskIn || leaving === 1) return;
  const x = MONITOR.x + 1300 * (1 - during(t, E.deskIn, 0.9, out)) + 1300 * leaving;
  const pasted = now >= E.pasted;
  monitor(x, MONITOR.y, {
    message: pasted ? FACTS.clean : '',
    flash: pasted ? 1 - during(now, E.pasted, 0.6) : 0,
    caret: pasted || Math.floor(t / 0.53) % 2 === 0,
    tray: +(t > E.deskIn + 1),
  }, () => {
    if (now >= E.press && now < E.release) recordingPill(now, E.press, ...MONITOR.pill, 4.4);
  });
  at(x + MONITOR.w / 2, MONITOR.y + 330, () => {
    box(-95, -95, 190, 190, 95, 'rgba(10,18,38,0.78)');
    c.fillStyle = COLOR.text;
    c.fill(new Path2D('M-4 -40 L-4 40 L-62 0 Z M54 -40 L54 40 L-4 0 Z'));
  }, { alpha: between(t, E.rewindFrom, E.rewindTo - 0.15, 0.15) });
}

// --- the hook --------------------------------------------------------------------

export function hookCell(t) {
  const now = deskTime(t);
  const slide = 760 * (1 - during(t, E.deskIn, 0.9, out));
  const down = t < E.rewindTo ? held(now, E.press, E.release)
    : Math.max(held(t, E.firstPress, E.firstPress + 0.4), held(t, E.secondPress, E.leaveHook));
  const breath = 0.5 - 0.5 * Math.cos((t - E.buttonHint) * 7);
  const hint = between(t, E.buttonHint - 0.1, E.press + 0.1, 0.25);
  const knob = between(t, E.buttonKnob - 0.1, E.keyKnob + 0.2, 0.2);

  const flip = during(t, E.flip, 0.45), away = during(t, E.leaveHook - 0.25, 0.55);
  const arrive = during(t, E.browserIn + 0.2, 0.75, out);
  if (arrive && away < 1) {
    const dimmed = during(t, E.hookDrop, 0.4) * (1 - during(t, E.unmoved - 0.15, 0.3));  // back when it matters again
    at(0, -260 * away, () => browser(1246 + 900 * (1 - arrive), 250, flip, held(t, E.flip - 0.06, E.flip + 0.4)),
      { alpha: (1 - away) * lerp(1, 0.5, dimmed) });
  }
  const pulse = (from, to, end) => {
    if (t > from && t < to) bead(lerp(690, end, during(t, from, to - from, linear)), ROW);
  };
  pulse(E.firstPress, E.flip, 1250);
  pulse(E.secondPress, E.caught, 830);

  mouse(110, 365 + slide, down, Math.max(hint * breath, knob));
  if (hint) {
    line([[403, 394], [403, 318]], COLOR.ice, 4, { alpha: hint });
    line([[403, 470], [403, 398]], '#43536f', 4, { alpha: hint });  // ice blue vanishes on the white shell
    text('side button', 403, 294, { size: 36, weight: 600, align: 'center', alpha: hint });
  }
  stopwatch(t, now);
  if (t > E.hookDrop) running(t, () => hook(t));
  toggleKey(t);
  hotkeys(t);
}

function stopwatch(t, now) {
  const alpha = between(now, E.quarter - 0.1, E.rewindFrom + 0.6, 0.2) * (t < E.rewindTo ? 1 : 0);
  const value = 0.25 * clamp01((now - E.quarter) / 0.25), style = { align: 'center', alpha };
  text(`${value.toFixed(2)} s`, 415, 226, { ...style, size: 128, weight: 600, font: FONT.number });
  text('to transcribe, clean and paste', 415, 276, { ...style, size: 32, weight: 600 });
  text('median of 282 dictations on an RTX 4060 Ti', 415, 314, { ...style, size: 24, color: COLOR.muted });
}

function hook(t) {
  const caught = t < E.caught ? 0 : 1 - during(t, E.caught, 0.7, out);
  glow(985, ROW, 260, 190, '90,200,250', 0.7 * caught);
  at(985, lerp(-200, ROW, during(t, E.hookDrop, 0.34, back)), () => {
    capsule(0, 0, 330, 104, { lift: 0.35 + 0.6 * caught });
    text('Windows hook', 0, 14, { size: 40, weight: 600, align: 'center' });
  });
  text('suppress_event()', 985, ROW + 104, {
    size: 29, font: FONT.mono, color: COLOR.ice, align: 'center', alpha: between(t, E.caught, E.leaveHook, 0.25) });
}

function toggleKey(t) {
  if (t < E.keyIn) return;
  const shown = during(t, E.keyIn, 0.35, back);
  const route = [[660, 795], [985, 795], [985, ROW + 60]];
  line(route, 'rgba(195,226,255,0.3)', 10, { alpha: clamp01(shown) });
  const tap = Math.max(held(t, E.toggleOn, E.toggleOn + 0.2), held(t, E.toggleOff, E.toggleOff + 0.2));
  if (tap) line(route, COLOR.sky, 12, { alpha: tap });
  const lit = Math.max(tap, 0.6 * between(t, E.keyKnob - 0.1, E.zoomOut, 0.2));
  const swapped = rebound(t);
  at(415, 795, () => keycap(0, 0, 490, 190, [['Right Ctrl', 1 - swapped], ['Pause', swapped]], lit, 84),
    { scale: shown });
}

// config.toml's hotkeys, and other values they accept.
function hotkeys(t) {
  const arrive = during(t, E.toKeys + 0.55, 0.6, out);
  if (!arrive) return;
  sheet(1534 + 700 * (1 - arrive), 500, 576, 330, 'config.toml', () => {
    const swapped = rebound(t), style = { size: 38, font: FONT.mono, color: COLOR.ink };
    text('[hotkeys]', -244, -20, { ...style, color: COLOR.inkSoft });
    [['ptt', '"x2"', '"f9"', E.buttonKnob], ['toggle_key', '"ctrl_r"', '"pause"', E.keyKnob]]
      .forEach(([name, value, other, from], i) => {
        const y = 42 + i * 62, x = -244 + measure(`${name} = `, style);
        const lit = between(t, from - 0.1, i ? E.zoomOut : E.keyKnob + 0.2, 0.2);
        const width = measure(swapped > 0.5 ? other : value, style);
        box(x - 8, y - 38, width + 16, 52, 8, `rgba(90,200,250,${0.45 * Math.max(lit, swapped)})`);
        text(`${name} = `, -244, y, style);
        text(value, x, y - 14 * swapped, { ...style, alpha: 1 - swapped });
        text(other, x, y + 14 * (1 - swapped), { ...style, color: COLOR.deep, alpha: swapped });
      });
  }, { alpha: arrive });
}

// --- the recorder ------------------------------------------------------------------

function volumeMeters(level, shown) {
  ['Music', 'Video', 'Game'].forEach((name, i) => at(330 + i * 440, 780 + 40 * (1 - shown), () => {
    const w = 380, h = 88, fill = Math.max(10, w * level);
    const labels = color => {
      text(name, 34, 56, { size: 34, weight: 600, color });
      text(`${Math.round(level * 100)}%`, w - 32, 57, {
        size: 36, weight: 600, font: FONT.number, color, align: 'right' });
    };
    c.save();
    c.beginPath();
    c.roundRect(0, 0, w, h, h / 2);
    c.clip();
    c.fillStyle = 'rgba(226,238,252,0.17)';
    c.fillRect(0, 0, w, h);
    labels(COLOR.text);
    c.beginPath();
    c.rect(0, 0, fill, h);
    c.clip();
    c.fillStyle = COLOR.paper;
    c.fillRect(0, 0, w, h);
    labels(COLOR.ink);
    c.restore();
  }, { alpha: shown }));
}

export function recorderCell(t) {
  const onMap = t > E.vanish;
  const from = onMap ? E.toggleOn + 0.3 : E.recording, to = onMap ? E.toggleOff : E.letGo;
  const quiet = during(t, onMap ? from : E.duck, 0.45) * (1 - during(t, to, 0.3));
  volumeMeters(lerp(1, 0.01, quiet), during(t, E.metersIn, 0.45, out));
  running(t, () => {
    if (t >= from && t < to) recordingPill(t, from, 960, ROW, 10, onMap ? 75 : 0);
    else if (t >= E.letGo) pill(recFrames[45], 960, ROW, 10);
  });
}

// --- the graphics card ---------------------------------------------------------------

const [IDLE_MHZ, AWAKE_MHZ] = [210, 2790];  // clock traces in docs/LOG.md, 2026-08-27
const WAKES = [[E.wake, 0.6, 1], [E.idle, 0.8, -1], [E.warmUp, 0.5, 1], [E.vanish, 0.8, -1]];

export function cardCell(t) {
  const power = WAKES.reduce((p, [from, length, change]) => p + change * during(t, from, length), 0);
  const angle = 0.7 * t + 8.5 * WAKES.reduce((a, [from, length, change]) => a + change * distance(t, from, length), 0);
  const nudge = 0.6 * between(t, E.sameCard, E.sameCard + 0.5, 0.25);  // "that same card"
  graphicsCard(960, 395, angle, clamp01(power + nudge));
  const readout = 1 - during(t, E.panel - 0.2, 0.3);
  const style = { align: 'center', color: COLOR.ink };
  text('RTX 4060 Ti', 960, 300, { ...style, size: 46, weight: 600, color: COLOR.inkSoft });
  text(Math.round(lerp(IDLE_MHZ, AWAKE_MHZ, power)), 960, 440, {
    ...style, size: 128, weight: 600, font: FONT.number, alpha: readout, color: power > 0.5 ? COLOR.deep : COLOR.ink });
  text('MHz', 960, 500, { ...style, size: 42, weight: 600, color: COLOR.inkSoft, alpha: readout });
  if (t > E.leaveRecorder && t < E.wake) {
    bead(lerp(-1040, 960, during(t, E.wake - 0.75, 0.75, linear)), ROW);  // in from the recorder
  }
  delayStrip(t);
}

// The wait an idle card used to add, then the same wake-up hidden under the talking.
function delayStrip(t) {
  const shown = between(t, E.strip, E.letGo - 0.1, 0.35);
  if (!shown) return;
  const y = 756, h = 92, talk = 330, end = 1102, gap = 12, wait = 235, work = 250;
  const added = during(t, E.delay - 0.3, 0.35, out), hidden = during(t, E.warmUp, 0.7);
  const label = { size: 30, weight: 600 }, inside = { size: 38, weight: 600, align: 'center', color: COLOR.ink };
  at(0, 26 * (1 - shown), () => {
    box(talk, y, end - talk - gap, h, 20, COLOR.paper, { shadow: 24 });
    waveform(talk + 26, y + h / 2, end - talk - gap - 52, 70, COLOR.deep);
    text('you talk', talk + 6, y - 22, label);
    const x = lerp(end, talk, hidden), top = y + (h + gap) * hidden, tall = lerp(h, 58, hidden);
    at(x, top, () => {
      box(0, 0, wait, tall, 20, hidden > 0.5 ? COLOR.ice : COLOR.coral, { shadow: 24 });
      text(hidden > 0.5 ? 'card wakes up' : '+0.26 s', wait / 2, tall / 2 + lerp(14, 10, hidden),
        { ...inside, size: lerp(42, 29, hidden) });
      text('card wakes up', 6, -22, { ...label, alpha: 1 - during(t, E.warmUp, 0.2) });
    }, { alpha: added });
    const next = end + (wait + gap) * added * (1 - hidden);
    box(next, y, work, h, 20, COLOR.sky, { shadow: 24 });
    text('0.23 s', next + work / 2, y + h / 2 + 14, { ...inside, size: 42 });
    text('Whisper', next + 6, y - 22, label);
  }, { alpha: shown });
}

function waveform(x, y, w, h, color, from = 0) {
  const bars = Math.round(w / 9), step = w / bars;
  for (let i = Math.floor(bars * from); i < bars; i++) {
    const a = Math.floor(i / bars * FACTS.wave.length), b = Math.ceil((i + 1) / bars * FACTS.wave.length);
    const half = Math.max(2.5, Math.max(...FACTS.wave.slice(a, b)) * h / 2);
    box(x + i * step + step * 0.2, y - half, step * 0.6, half * 2, step * 0.3, color);
  }
}

// The recorded clip rides the path to the card, then opens into Whisper's panel on it.
export function clip(t) {
  if (t < E.letGo) return;
  const ride = during(t, E.letGo + 0.1, E.panel - E.letGo - 0.2), open = during(t, E.panel - 0.15, 0.6);
  const w = lerp(620, 1290, open), h = lerp(190, 420, open);
  const scan = clamp01((t - E.scanFrom) / (E.scanTo - E.scanFrom));
  at(lerp(2960, 4950, ride), lerp(ROW, 407, open), () => {
    capsule(0, 0, w, h, { r: lerp(95, 48, open) });
    const inner = { x: -w / 2 + lerp(64, 44, open), w: w - lerp(128, 88, open), h: lerp(120, 262, open) };
    const middle = 14 * open;
    waveform(inner.x, middle, inner.w, inner.h * lerp(1, 0.86, open), COLOR.sky, scan);
    if (scan) {
      c.save();
      c.beginPath();
      c.roundRect(inner.x, middle - inner.h / 2, inner.w, inner.h, 12);
      c.clip();
      c.beginPath();
      c.rect(inner.x, middle - inner.h / 2, inner.w * scan, inner.h);
      c.clip();
      c.imageSmoothingQuality = 'high';
      c.drawImage(mel, inner.x, middle - inner.h / 2, inner.w, inner.h);
      c.restore();
      if (scan < 1) {
        const head = inner.x + inner.w * scan;
        glow(head, middle, 60, inner.h * 0.75, '195,238,255', 0.8);
        line([[head, middle - inner.h / 2 - 8], [head, middle + inner.h / 2 + 8]], '#ffffff', 4);
      }
    }
    text('Whisper large-v3-turbo', inner.x, 50 - h / 2, { size: 30, font: FONT.mono, color: COLOR.ice, alpha: open });
    text(`${(0.23 * scan).toFixed(2)} s`, -inner.x, 52 - h / 2, {
      size: 38, weight: 600, font: FONT.number, align: 'right', alpha: open });
    text('your voice, the way Whisper sees it', 0, h / 2 - 20, {
      size: 25, color: COLOR.muted, align: 'center', alpha: during(t, E.scanFrom + 0.4, 0.5) });
  }, { alpha: during(t, E.letGo, 0.14, out) });
}

// What Whisper writes, each word as the scan reaches it.
export function written(t) {
  if (t < E.scanFrom || t > E.vanish + 1) return;
  const style = { size: 56, weight: 600 }, space = 15;
  const words = FACTS.written.map(([word, spoken]) => ({
    word, w: measure(word, style), from: E.scanFrom + (E.scanTo - E.scanFrom) * spoken / FACTS.clipSeconds }));
  const width = words.reduce((sum, { w }) => sum + w + space, -space), left = 4960 - width / 2, y = 810;
  let x = 0, reach = 0;
  for (const word of words) {
    word.x = x;
    reach = lerp(reach, x + word.w, during(t, word.from - 0.06, 0.18, out));
    x += word.w + space;
  }
  if (!reach) return;
  capsule(left + reach / 2, y, reach + 108, 122, { lift: 0.3 });
  words.forEach(({ word, x, from }) => text(word, left + x, y + 19, { ...style, alpha: during(t, from, 0.14, out) }));
}

// --- cleanup ----------------------------------------------------------------------------

const ROWS = [
  { by: 'Whisper', note: 'the one you just heard', from: E.leavePrompt + 0.55, mark: E.skipped, cut: E.skipped + 0.7 },
  { by: '_FILLER', note: 'example', from: E.slip, mark: E.slipMark, cut: E.cut },
  { by: '_STUTTER', note: 'example', from: E.double, mark: E.doubleMark, cut: E.cut + 0.3 },
  { by: 'corrections.txt', note: 'example', from: E.names, mark: E.wrong, cut: E.right },
];

export function cleanupCell(t) {
  if (t < E.leavePrompt) return;
  const rows = ROWS.reduce((sum, { from }, i) => sum + (i ? during(t, from - 0.1, 0.4) : 1), 0);
  running(t, () => {
    const h = 38 + 148 * rows;
    capsule(960, 175 + h / 2, 1680, h, { r: 60, lift: 0.25 });
    ROWS.forEach((row, i) => {
      const shown = during(t, row.from, 0.35, out), y = 268 + i * 148;
      at(24 * (1 - shown), 0, () => {
        if (i) line([[180, y - 74], [1740, y - 74]], 'rgba(195,238,255,0.13)', 2, { cap: 'butt' });
        const fixing = between(t, row.cut - 0.1, row.cut + 1.2, 0.2);
        text(row.by, 180, y + 2, { size: 38, font: FONT.mono, color: fixing > 0.5 ? COLOR.sky : COLOR.ice });
        text(row.note, 180, y + 38, { size: 24, color: COLOR.muted });
        fixedText(FACTS.fixes[row.by], 590, y + 14, t, row);
      }, { alpha: shown });
    });
  });
}

// A line of text losing its dropped words and changing its misspelled ones.
function fixedText(changes, x, y, t, { mark, cut }) {
  const style = { size: 46, weight: 600 }, marked = during(t, mark, 0.2), struck = during(t, cut, 0.16, linear);
  const gone = during(t, cut + 0.16, 0.38), drops = changes.some(([, after]) => !after);
  for (const [before, after] of changes) {
    const dropped = !after, changed = after && after !== before;
    const word = gone > 0.5 && changed ? after : before, fresh = changed && gone > 0.5;
    const wrong = marked > 0.5 && (dropped || changed && !drops && !fresh);
    const color = wrong ? COLOR.coral : fresh && t < cut + 1.6 ? COLOR.sky : COLOR.text;
    const w = measure(word, style), keep = dropped ? 1 - gone : 1;
    at(x, y, () => {
      c.scale(keep, 1);
      text(word, 0, 0, { ...style, color });
      if (dropped && struck) line([[-5, -14], [lerp(-5, w + 5, struck), -14]], COLOR.coral, 4.5);
    }, { alpha: keep });
    x += (w + 13) * keep;
  }
}

// --- the clipboard ------------------------------------------------------------------------

const CLEAN = FACTS.clean.split(' ');

// The finished text on a slip of paper, its form outside WisprClone's capsules.
function slip(x, y, transform) {
  const style = { size: 48, weight: 600, color: COLOR.ink, align: 'center' };
  at(x, y, () => {
    box(-270, -95, 540, 190, 16, COLOR.paper, { shadow: 34 });
    text(CLEAN.slice(0, 5).join(' '), 0, -14, style);
    text(CLEAN.slice(5).join(' '), 0, 48, style);
  }, transform);
}

export function clipboardCell(t) {
  const y = 510;
  clipboard(960, y);
  const off = during(t, E.photoOff, 0.5), home = during(t, E.photoBack, 0.45);
  const lift = off * (1 - home);
  const on = during(t, E.textOn, 0.32), gone = during(t, E.photoBack - 0.05, 0.3);
  if (t > E.leavePolish && gone < 1) {
    const arrived = during(t, E.leavePolish + MOVE - 0.25, 0.2);
    slip(lerp(1570, 960, on), lerp(330, y + 10, on), { alpha: (1 - gone) * arrived, rotate: lerp(0.07, 0, on) });
  }
  photo(lerp(960, 330, lift), lerp(y + 10, 420, lift), lerp(-0.045, -0.13, lift), lift);
  at(0, 0, () => {
    keycap(1440, 730, 210, 130, [['Ctrl', 1]], held(t, E.ctrlV, E.ctrlV + 0.42), 50);
    keycap(1640, 730, 130, 130, [['V', 1]], held(t, E.ctrlV + 0.11, E.ctrlV + 0.4), 54);
  }, { alpha: during(t, E.leavePolish + 0.7, 0.4) });
}

// The slip in flight: from the path to the clipboard, then from the clipboard to the box.
export function flyingSlip(t) {
  if (t >= E.leavePolish && t < E.leavePolish + MOVE) {
    const k = during(t, E.leavePolish, MOVE), lift = during(t, E.leavePolish, 0.22, out);
    slip(lerp(4960, 3570, k), DROP + lerp(ROW, 330, k), { rotate: 0.07 * k, scale: lerp(0.6, 1, lift), alpha: lift });
  }
  if (t >= E.ctrlV + 0.15 && t < E.landed) {
    const away = during(t, E.ctrlV + 0.15, 0.55, k => k ** 2);
    const land = during(t, E.leaveClipboard, E.landed - E.leaveClipboard);
    const x = land ? lerp(1700, 1300, land) : lerp(2960, 1700, away);
    slip(x, DROP + lerp(ROW, 340, land), {
      scale: lerp(0.95, 0.72, away), alpha: 1 - during(t, E.landed - 0.12, 0.12) });
  }
}

// --- the text box -----------------------------------------------------------------------------

// What the landed check sees. It leaves at the repaste click, because the app
// doesn't check a repaste, and is back in its usual state on the map.
function readout(t) {
  const onMap = t > E.vanish, missing = t >= E.missed && !onMap;
  const shown = onMap ? 1 : between(t, E.read - 0.35, E.click, 0.3);
  const scan = clamp01((t - E.read) / 0.8);
  at(415, 470 + 30 * (1 - shown), () => {
    capsule(0, 0, 610, 380, { r: 48 });
    text('focused_text()', -255, -120, { size: 32, font: FONT.mono, color: COLOR.ice });
    const style = { size: 42, weight: 600 };
    if (missing) {  // an empty box would still count as landed, so nothing is wrong until the click away
      at(0, 0, () => {
        text('(no text box)', -255, -32, { ...style, color: COLOR.muted });
        cross(-232, 122, 40, COLOR.coral);
        text('not there', -196, 135, { size: 36, weight: 600, color: COLOR.coral });
      }, { alpha: during(t, E.clickedAway + 0.12, 0.2) });
    } else {
      const seen = onMap ? CLEAN.length : Math.floor(scan * CLEAN.length + 0.001);
      text(CLEAN.slice(0, Math.min(5, seen)).join(' '), -255, -32, style);
      text(CLEAN.slice(5, seen).join(' '), -255, 28, style);
      const done = during(t, E.confirmed, 0.3, linear);
      check(-230, 122, 42, COLOR.sky, done);
      text('landed', -190, 135, { size: 36, weight: 600, color: COLOR.sky, alpha: done });
    }
  }, { alpha: shown });
}

function offerFrame(t) {
  if (t >= E.click) return offerFrames.click;
  if (t >= E.hover) return offerFrames.hover;
  return offerFrames[`offer_${Math.ceil(10 - (t - E.offer))}`];
}

export function boxCell(t) {
  const present = t >= E.landed && (t < E.missed || t >= E.repasted);
  const since = t >= E.repasted ? E.repasted : E.landed;
  const again = t > E.toggleOff + 0.75 ? 1 - during(t, E.toggleOff + 0.75, 0.8) : 0;
  monitor(MONITOR.x, MONITOR.y, {
    message: present ? FACTS.clean : '',
    flash: present ? Math.max(again, 1 - during(t, since, 0.6)) : 0,
    scan: t < E.missed ? clamp01((t - E.read) / 0.8) : 0,
    focused: t < E.clickedAway || t >= E.refocus,
    caret: present || Math.floor(t / 0.53) % 2 === 0,
    tray: alive(t),
  }, () => {
    if (t < E.offer || t >= E.click + 0.14) return;
    const pop = during(t, E.offer, 0.18, back), [x, y] = MONITOR.pill;
    glow(x, y, 330, 130, '110,205,255', 0.35 * clamp01(pop));
    pill(offerFrame(t), x, y, 4.4 * pop);
  });
  running(t, () => readout(t));
  cursor(t);
}

// Clicks away from the message, back into it, then on the pill's checkmark.
function cursor(t) {
  const alpha = between(t, E.missed + 0.15, E.repasted + 0.35, 0.2);
  if (!alpha) return;
  // the checkmark sits 29 app pixels into the 103-wide pill
  const checkmark = [MONITOR.x + MONITOR.pill[0] + (29 - 51.5) * 4.4, MONITOR.y + MONITOR.pill[1] + 6];
  const stops = [[E.missed + 0.15, 1500, 380], [E.clickedAway - 0.1, 1668, 672], [E.offer + 0.05, 1668, 672],
    [E.refocus - 0.06, 1420, 400], [E.refocus + 0.06, 1420, 400], [E.hover, ...checkmark], [1e9, ...checkmark]];
  const i = stops.findIndex(([time]) => time > t), [t0, x0, y0] = stops[i - 1], [t1, x1, y1] = stops[i];
  const k = during(t, t0, t1 - t0);
  const down = Math.max(...[E.clickedAway, E.refocus, E.click].map(click => held(t, click, click + 0.1)));
  at(0, 0, () => pointer(lerp(x0, x1, k), lerp(y0, y1, k), down), { alpha });
}

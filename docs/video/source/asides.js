// The parts of the story that aren't stops on the sentence's trip: why
// WisprClone exists, what was tested and thrown out, and the crash.

import {
  c, COLOR, FONT, clamp01, lerp, linear, out, back, during, at, measure, wrap, text, box, line, glow, bead, capsule,
  check, sheet,
} from './props.js';
import { E, FACTS, POLL, between, distance, alive } from './clock.js';
import { ROW } from './world.js';

// The same scatter every time, for things that only need to look random.
let seed = 5;
const scatter = Array.from({ length: 981 }, () => (seed = seed * 48271 % 2147483647) / 2147483647);
const running = (t, draw) => at(0, 0, draw, { alpha: alive(t) });

// --- why it exists -------------------------------------------------------------

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

export function freeLimit(t) {
  if (t < E.limitIn || t > E.deskIn + 0.4) return;
  const drop = during(t, E.deskIn - 0.1, 0.4, k => k ** 2);
  const used = lerp(0.62, 1, during(t, E.limitHit - 0.8, 0.8)), full = during(t, E.limitHit, 0.15);
  at(960, 330 + 420 * drop, () => {
    box(-450, -190, 900, 380, 30, COLOR.paper, { shadow: 60 });
    text('Wispr Flow', -390, -122, { size: 34, weight: 600, color: COLOR.inkSoft });
    const title = { size: 66, weight: 600, font: FONT.display };
    text('Free words used', -392, -34, { ...title, color: COLOR.ink, alpha: 1 - full });
    text('Free limit reached', -392, -34, { ...title, color: '#d5512f', alpha: full });
    box(-390, 6, 780, 46, 23, '#d9e3f1');
    box(-390, 6, 780 * used, 46, 23, full > 0.5 ? COLOR.coral : COLOR.deep);
    box(-390, 92, 260, 62, 14, '#2f6be0');
    text('Subscribe', -260, 134, { size: 32, weight: 600, align: 'center' });
  }, { scale: lerp(0.8, 1, during(t, E.limitIn, 0.35, back)), rotate: 0.12 * drop,
    alpha: during(t, E.limitIn, 0.15) * (1 - drop) });
  payments(t);
  speechToText(t);
}

function payments(t) {
  const swept = during(t, E.speech - 0.85, 0.35, k => k ** 2);
  MONTHS.forEach((month, i) => {
    const pop = during(t, E.months + i * 0.07, 0.25, back);
    at(168 + i * 144, 720 + 130 * swept, () => {
      box(-62, -70, 124, 140, 14, COLOR.paper, { shadow: 22 });
      box(-62, -70, 124, 42, [14, 14, 0, 0], COLOR.coral);
      text(month, 0, -39, { size: 27, weight: 600, align: 'center', color: COLOR.ink });
      text('$', 0, 46, { size: 68, weight: 600, font: FONT.number, align: 'center', color: COLOR.ink });
    }, { scale: pop, alpha: t > E.months + i * 0.07 ? 1 - swept : 0, rotate: (scatter[i] - 0.5) * 0.7 * swept });
  });
}

function speechToText(t) {
  const alpha = during(t, E.speech - 0.4, 0.3) * (1 - during(t, E.deskIn - 0.1, 0.3));
  if (!alpha) return;
  at(960, 720, () => {
    for (let i = 0; i < 24; i++) {
      const loud = during(t, E.speech - 0.35 + i * 0.016, 0.2, out);
      const half = 5 + 62 * loud * Math.abs(Math.sin(i * 1.9) * Math.sin(i * 0.31 + 0.5));
      box(-420 + i * 13, -half, 7, half * 2, 3.5, COLOR.sky);
    }
    line([[-60, 0], [40, 0]], COLOR.ice, 8);
    line([[12, -28], [40, 0], [12, 28]], COLOR.ice, 8);
    at(260, 0, () => {
      box(-160, -62, 320, 124, 16, COLOR.paper, { shadow: 26 });
      text('On my way.', 0, 17, { size: 50, weight: 600, align: 'center', color: COLOR.ink });
    }, { alpha: during(t, E.text - 0.15, 0.2), scale: lerp(0.85, 1, during(t, E.text - 0.15, 0.3, back)) });
  }, { alpha });
}

// --- what Whisper reads first ------------------------------------------------------

const CLIPS = 981, BEFORE = 291, AFTER = 17;  // docs/LOG.md, 2026-09-02
const COLUMNS = 50;
const DOTS = (() => {
  const order = scatter.map((r, i) => [r, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const before = new Set(order.slice(0, BEFORE));
  const after = new Set([...order.slice(0, AFTER - 1), order[BEFORE]]);  // 16 of the same clips and one new one
  return scatter.map((r, i) => ({ x: i % COLUMNS, y: Math.floor(i / COLUMNS), r: scatter[(i * 7 + 3) % CLIPS],
    before: before.has(i), after: after.has(i) }));
})();

export function promptCell(t) {
  if (t < E.leaveCard) return;
  const swap = during(t, E.test - 0.45, 0.5);
  if (swap < 1) at(0, -60 * swap, () => styleCopied(t), { alpha: 1 - swap });
  if (swap > 0) running(t, () => at(960, 440, () => clipTest(t), { alpha: swap, scale: lerp(0.92, 1, swap) }));
}

function styleCopied(t) {
  const rewritten = during(t, E.rewrite, 0.5);
  sheet(560, 440, 880, 480, 'what Whisper reads first', () => {
    const list = { size: 56, font: FONT.mono, color: COLOR.ink }, prose = { size: 36, color: COLOR.ink };
    wrap(FACTS.oldPrompt, 780, list).forEach((words, i) => {
      const lit = 0.35 + 0.65 * during(t, E.list - 0.2 + i * 0.25, 0.3);
      text(words, -396, -66 + i * 92, { ...list, alpha: (1 - rewritten) * lerp(1, lit, during(t, E.list - 0.6, 0.3)) });
    });
    wrap(FACTS.prompt, 790, prose).forEach((words, i) => {
      const alpha = during(t, E.rewrite + 0.15 + i * 0.12, 0.3), y = -92 + i * 58;
      text(words, -396, y, { ...prose, alpha });
      for (const { index } of words.matchAll(/[.?](?= |$)/g)) {
        const x = -396 + measure(words.slice(0, index), prose) + 5;
        glow(x, y - 4, 22, 22, '58,118,240', 0.8 * alpha);
        text(words[index], x - 5, y, { ...prose, weight: 700, color: COLOR.deep, alpha });
      }
    });
  }, { alpha: during(t, E.leaveCard + 0.6, 0.35) });
  at(1440, 440, () => {
    capsule(0, 0, 640, 330, { r: 48 });
    text('what it writes, for example', -262, -92, { size: 28, color: COLOR.muted });
    const style = { size: 58, weight: 600 };
    text("I’ll be there", -262, 0, style);
    text('around six', -262, 78, style);
    const x = -262 + measure('around six', style) + 6, blink = 0.55 + 0.45 * Math.cos((t - E.bare) * 9);
    const missing = during(t, E.bare - 0.4, 0.2) * (1 - rewritten);
    box(x, 32, 30, 54, 8, null, { stroke: `rgba(255,138,112,${missing * blink})`, lineWidth: 5 });
    text('.', x, 78, { ...style, color: COLOR.sky, alpha: during(t, E.rewrite + 0.75, 0.15) });
    glow(x + 8, 74, 46, 46, '90,200,250', 0.9 * between(t, E.rewrite + 0.75, E.rewrite + 1.3, 0.2));
  }, { alpha: during(t, E.listIn, 0.35), scale: lerp(0.92, 1, during(t, E.listIn, 0.4, out)) });
}

function clipTest(t) {
  capsule(0, 0, 1660, 560, { r: 54, lift: 0.22 });
  const groups = { rest: new Path2D(), coral: new Path2D(), sky: new Path2D() };
  for (const { x, y, r, before, after } of DOTS) {
    const shown = during(t, E.clips - 0.45 + x * 0.012 + r * 0.3, 0.2, out);
    if (!shown) continue;
    const unended = t > E.unended + x * 0.009, fixed = t > E.fewer + r * 0.75;
    const color = fixed ? (after ? 'coral' : before ? 'sky' : 'rest') : before && unended ? 'coral' : 'rest';
    const size = (color === 'coral' ? 8.6 : 7) * shown, cx = -764 + x * 23, cy = -218 + y * 23;
    groups[color].moveTo(cx + size, cy);
    groups[color].arc(cx, cy, size, 0, 7);
  }
  for (const [name, color] of [['rest', '#4d6da6'], ['sky', COLOR.sky], ['coral', COLOR.coral]]) {
    c.fillStyle = color;
    c.fill(groups[name]);
  }
  const counted = during(t, E.clips - 0.45, 0.75), rolled = during(t, E.fewer, 0.9);
  const marked = during(t, E.unended, 0.25);
  const total = Math.round(CLIPS * counted), bare = Math.round(lerp(BEFORE, AFTER, rolled));
  const number = { size: 176, weight: 600, font: FONT.number, align: 'center' }, note = { size: 34, align: 'center' };
  text(total, 604, 30, { ...number, alpha: 1 - marked });
  text('real clips', 604, 96, { ...note, alpha: 1 - marked });
  at(604, 30, () => text(bare, 0, 0, { ...number, color: COLOR.coral }), {
    alpha: marked, scale: 1 + 0.12 * between(t, E.unended, E.unended + 0.2, 0.15) });
  text('clips left without', 604, 96, { ...note, alpha: marked });
  text('end punctuation', 604, 138, { ...note, alpha: marked });
}

// --- the second AI ---------------------------------------------------------------------

export function polishCell(t) {
  if (t < E.leaveCleanup || t > E.removed + 1.2) return;
  conveyor(t);
  const fall = during(t, E.removed + 0.05, 0.75, k => k ** 2);
  at(960 - 90 * fall, 440 + 1000 * fall, () => {
    capsule(0, 0, 620, 330, { r: 64, lift: 0.5 });
    c.fillStyle = COLOR.sky;
    for (const [x, y, size] of [[-212, -10, 62], [-150, -62, 26]]) {
      at(x, y, () => c.fill(new Path2D('M0 -1 C0.12 -0.2 0.2 -0.12 1 0 C0.2 0.12 0.12 0.2 0 1 '
        + 'C-0.12 0.2 -0.2 0.12 -1 0 C-0.2 -0.12 -0.12 -0.2 0 -1 Z')), { scale: size });
    }
    text('second AI', -112, 6, { size: 70, weight: 600 });
    text('qwen3.5:9b', -110, 62, { size: 32, font: FONT.mono, color: COLOR.ice });
  }, { rotate: -0.5 * fall });
  verdict(t);
}

// Slips run through the machine. Most come out just as they went in.
function conveyor(t) {
  const travel = 420 * distance(t, E.leaveCleanup + 0.2, 0.5) + 1500 * (distance(t, E.check548 - 0.2, 0.4)
    - distance(t, E.share - 0.5, 0.8)) - 420 * distance(t, E.removed - 0.4, 0.4);
  for (let i = 0; i < 60; i++) {
    const x = 1500 + i * 250 - travel;
    if (x < -90 || x > 2010) continue;
    const changed = x < 960 && scatter[i] > 0.69;
    at(x, ROW - 60, () => {
      box(-68, -52, 136, 104, 12, COLOR.paper, { shadow: 18 });
      [96, 82, 58].forEach((w, k) => box(-48, -30 + k * 24, w, 12, 6, changed && k === 1 ? COLOR.sky : '#b9c6da'));
    }, { alpha: 1 - during(t, E.removed, 0.25) });
  }
}

function verdict(t) {
  const shown = between(t, E.check548 - 0.15, E.removed, 0.25);
  if (!shown) return;
  const count = Math.round(548 * during(t, E.check548 - 0.1, 1.3));
  const number = { size: 100, weight: 600, font: FONT.number };
  const width = measure('548', number), caption = 'real dictations checked', note = { size: 42, weight: 600 };
  const left = 960 - (width + 24 + measure(caption, note)) / 2;
  text(count, left + width, 748, { ...number, align: 'right', alpha: shown });
  text(caption, left + width + 24, 744, { ...note, alpha: shown });
  const split = during(t, E.share - 0.1, 0.7), w = 1240, share = w * 0.69 * split;
  at(960 - w / 2, 800, () => {
    box(0, 0, w, 88, 24, 'rgba(226,238,252,0.17)');
    box(0, 0, share, 88, 24, COLOR.paper);
    const inside = { size: 38, weight: 600, color: COLOR.ink };
    text('69%', 34, 58, { ...inside, size: 48, font: FONT.number, alpha: during(t, E.share + 0.3, 0.25) });
    text('came out exactly the same', 152, 57, { ...inside, alpha: during(t, E.nothing - 0.35, 0.3) });
  }, { alpha: shown * during(t, E.share - 0.4, 0.3) });
}

// --- the crash ------------------------------------------------------------------------------

const LOG = [  // wisprclone.log that evening, up to where it stops
  ['2026-09-09 19:34:49', 'INFO started (ptt=x2, pid=10064)'],
  ['2026-09-09 19:34:59', 'INFO mic released after 10s idle'],
  ['2026-09-09 19:35:41', 'INFO model ready on cuda'],
];

export function crashLog(t) {
  const shown = between(t, E.log, E.toCard, 0.3);
  sheet(960, 768 + 40 * (1 - shown), 1240, 290, 'wisprclone.log', () => {
    const style = { size: 32, font: FONT.mono };
    LOG.forEach(([when, message], i) => {
      text(when, -576, -24 + i * 45, { ...style, color: COLOR.inkSoft });
      text(message, -192, -24 + i * 45, { ...style, color: COLOR.ink });
    });
    if (Math.floor((t - E.log) / 0.45) % 2 === 0) box(-576, 86, 17, 34, 2, COLOR.ink);
    text('nothing after this', -540, 111, { ...style, color: '#d5512f', alpha: during(t, E.log + 0.55, 0.3) });
  }, { alpha: shown });
}

export function driverWatch(t) {
  sticker(t);
  uncaught(t);
  watchdog(t);
}

// The driver, as a sticker on the card. A new one lands on top of the old.
function sticker(t) {
  const shown = between(t, E.toCard + 0.3, E.hop, 0.4);
  if (!shown) return;
  const label = (string, dx, dy, alpha, rotate = 0) => at(960 + dx, 430 + dy, () => {
    box(-215, -92, 430, 184, 24, '#2f6be0', { shadow: 30 });
    text('NVIDIA driver', 0, -26, { size: 34, weight: 600, align: 'center', color: '#cfe0ff' });
    text(string, 0, 50, { size: 66, weight: 600, font: FONT.number, align: 'center' });
  }, { alpha, rotate });
  const swap = (from, land, before, after) => {
    const peel = during(t, from, 0.5, k => k ** 2), drop = during(t, land - 0.3, 0.3, k => k ** 2);
    label(before, -260 * peel, 420 * peel, 1 - peel, -0.5 * peel);
    if (drop) label(after, 0, -520 * (1 - drop), Math.min(1, drop * 4));
  };
  at(0, 0, () => {
    if (t < E.watching - 0.1) swap(E.newDriver, E.installed, 'old version', 'new version');
    else swap(E.driverChanges, E.driverChanges + 0.4, '621.40', '621.47');
  }, { alpha: shown });
}

// abort() isn't an exception, so it drops straight past the except.
function uncaught(t) {
  const shown = between(t, E.crash - 0.6, E.watching - 0.2, 0.3);
  if (!shown) return;
  at(960, 880, () => {
    capsule(0, 0, 940, 300, { r: 40, lift: 0.2 });
    const missed = between(t, E.uncaught + 0.1, E.uncaught + 0.9, 0.12);
    box(-430, 6, 860, 58, 12, `rgba(255,138,112,${0.3 * missed})`);
    ['try:', '    _warm_model(self.model)', 'except Exception:', '    log.exception("gpu warm failed")']
      .forEach((code, i) => text(code, -410, -80 + i * 62, { size: 38, font: FONT.mono }));
  }, { alpha: shown });
  const fall = during(t, E.uncaught - 0.12, 0.85, k => k ** 2), pop = during(t, E.crash, 0.25, back);
  at(1240, 640 + 760 * fall, () => {
    box(-135, -44, 270, 88, 44, COLOR.coral, { shadow: 34 });
    text('abort()', 0, 15, { size: 44, weight: 700, font: FONT.mono, color: COLOR.ink, align: 'center' });
  }, { scale: pop, alpha: t > E.crash ? 1 - during(t, E.watching - 0.5, 0.2) : 0, rotate: 0.5 * fall });
}

const RESTARTS = ['Nov 4', 'Nov 16', 'Nov 28', 'Dec 5'];  // "nvidia driver changed" in wisprclone.log

function watchdog(t) {
  if (t < E.watching - 0.1) return;
  running(t, () => at(960, 850, () => {
    capsule(0, 0, 900, 210, { r: 48 });
    text('driver_version()', -400, -46, { size: 34, font: FONT.mono, color: COLOR.ice });
    text('every 2 seconds', 400, -46, { size: 30, color: COLOR.muted, align: 'right' });
    const noticed = t >= E.noticed && t < E.noticed + 0.8, now = t < E.noticed ? '621.40' : '621.47';
    const style = { size: 76, weight: 600, font: FONT.number };
    text(noticed ? '621.40 → 621.47' : now, -400, 56, { ...style, color: noticed ? COLOR.coral : COLOR.text });
    const beat = (Math.min(t, E.noticed) - E.poll) % POLL, polled = t > E.poll + 0.25;
    if (noticed) text('restarting', 400, 50, { size: 42, weight: 600, color: COLOR.coral, align: 'right' });
    else if (polled) {
      const state = t > E.noticed ? 'running' : 'same';
      const style = { size: 42, weight: 600, color: COLOR.sky, align: 'right' };
      check(360 - measure(state, style), 36, 44, COLOR.sky, t > E.noticed ? 1 : clamp01((beat - 0.25) / 0.25));
      text(state, 400, 50, style);
    }
  }));
  const last = E.poll + POLL * Math.floor((Math.min(t, E.noticed + 0.4) - E.poll) / POLL);
  const k = clamp01((t - last) / 0.5);
  if (t > E.poll && k < 1) bead(960, lerp(745, 560, 1 - Math.abs(2 * k - 1)), Math.sin(Math.PI * k));
  RESTARTS.forEach((date, i) => {
    const pop = during(t, E.four - 0.45 + i * 0.22, 0.25, back);
    if (t > E.four - 0.45 + i * 0.22) at(960 + (i - 1.5) * 236, 1025, () => {
      capsule(0, 0, 216, 76);
      check(-70, 0, 30, COLOR.sky);
      text(date, -42, 12, { size: 34, weight: 600 });
    }, { scale: pop });
  });
}

// --- what it doesn't do ------------------------------------------------------------------------

export function promises(t) {
  const leave = during(t, E.endCard, 0.35);
  [['No account', E.account], ['No subscription', E.subscription], ['Your voice stays here', E.nowhere]]
    .forEach(([promise, from], i) => {
      const pop = during(t, from, 0.3, back);
      if (t > from) at(960 + (i - 1) * 600, 800, () => {
        capsule(0, 0, 560, 100);
        check(-222, 0, 40, COLOR.sky, during(t, from + 0.1, 0.3, linear));
        text(promise, -182, 14, { size: 40, weight: 600 });
      }, { scale: pop, alpha: 1 - leave });
    });
}

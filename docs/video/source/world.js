// Where things are: eight cells in two rows, the path through them, and the camera.

import { W, clamp01, lerp, inOut, during } from './props.js';
import { E, LENGTH } from './clock.js';

export const ROW = 500;    // the signal path's height inside every cell
export const DROP = 1040;  // how far the second row of cells sits below the first
export const MOVE = 0.9;   // seconds the camera takes between cells

export const CELLS = {
  hook: { x: 0, y: 0, file: 'wisprclone.py', job: 'catches the button', from: E.hookDrop + 0.1 },
  recorder: { x: 2000, y: 0, file: 'audio.py', job: 'records, turns other apps down', from: E.leaveHook + 0.6 },
  card: { x: 4000, y: 0, file: 'transcribe.py', job: 'wakes the card, runs Whisper', from: E.leaveRecorder + 0.6 },
  prompt: { x: 6000, y: 0, file: 'config.toml', job: 'sets the style Whisper copies', from: E.leaveCard + 0.6 },
  cleanup: { x: 6000, y: DROP, file: 'cleanup.py', job: 'fixes the text', from: E.leavePrompt + 0.6 },
  polish: { x: 4000, y: DROP, file: 'polish.py', job: 'a second AI', from: E.leaveCleanup + 0.6 },
  clipboard: { x: 2000, y: DROP, file: 'clipboard.py', job: 'pastes, then restores', from: E.leavePolish + 0.6 },
  box: { x: 0, y: DROP, file: 'focus.py', job: 'reads the box back', from: E.leaveClipboard + 0.6 },
};

// --- the path ---------------------------------------------------------------

const PATH = [[690, ROW], [6960, ROW], [6960, DROP + ROW], [1700, DROP + ROW]];
export const STOP = { hook: 460, recorder: 2270, card: 4270, prompt: 6270, cleanup: 7310, polish: 9310,
  clipboard: 11310, box: 12570 };
export const ARROWS = [1100, 3060, 5240, 6720, 8870, 10270, 12040];  // on the map, between stations

export function pathPoint(s) {
  for (let i = 1; i < PATH.length; i++) {
    const [[x0, y0], [x1, y1]] = [PATH[i - 1], PATH[i]];
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (s <= length || i === PATH.length - 1) return [lerp(x0, x1, s / length), lerp(y0, y1, s / length)];
    s -= length;
  }
}

export function pathTo(s) {
  const points = [PATH[0]];
  let length = 0;
  for (let i = 1; i < PATH.length; i++) {
    length += Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]);
    if (length < s) points.push(PATH[i]);
  }
  return [...points, pathPoint(s)];
}

// How far along the path the sentence is.
export function progress(t) {
  const legs = [
    [E.leaveHook, MOVE, STOP.hook, STOP.recorder],
    [E.letGo + 0.1, E.panel - E.letGo - 0.2, STOP.recorder, STOP.card],
    [E.leaveCard, MOVE, STOP.card, STOP.prompt],
    [E.leavePrompt, MOVE, STOP.prompt, STOP.cleanup],
    [E.leaveCleanup, MOVE, STOP.cleanup, STOP.polish],
    [E.leavePolish, MOVE, STOP.polish, STOP.clipboard],
    [E.leaveClipboard, E.landed - E.leaveClipboard, STOP.clipboard, STOP.box],
  ];
  return legs.reduce((s, [from, length, a, b]) => t >= from ? lerp(a, b, during(t, from, length)) : s, 0);
}

// --- the camera ---------------------------------------------------------------

const shot = (name, z = 1, dx = 0, dy = 0) => ({ x: CELLS[name].x + 960 + dx, y: CELLS[name].y + 540 + dy, z });
const MAP = { x: 3960, y: 1567, z: 0.225 };   // all eight cells, with room underneath
const HALF = { x: 1960, y: 1011, z: 0.42 };   // the four cells on the left
const POSTER = { x: 3960, y: 2050, z: 0.2 };
const DRIVER = shot('card', 0.82, 0, 80);

const VISITS = [['recorder', E.leaveHook], ['card', E.leaveRecorder], ['prompt', E.leaveCard],
  ['cleanup', E.leavePrompt], ['polish', E.leaveCleanup], ['clipboard', E.leavePolish], ['box', E.leaveClipboard],
  [null, E.missed]];

const SHOTS = [
  [0, shot('hook')], [E.press - 0.6, shot('hook')],
  [E.press + 0.9, shot('hook', 1.035, 26, -12)], [E.rewindFrom, shot('hook', 1.045, 32, -14)],
  [E.rewindTo, shot('hook')], [E.leaveHook, shot('hook', 1.02)],
  ...VISITS.slice(0, -1).flatMap(([name, from], i) =>
    [[from + MOVE, shot(name)], [VISITS[i + 1][1], shot(name, 1.02)]]),  // each visit pushes in slightly
  [E.offer + 0.4, shot('box', 1.055, 6, -8)], [E.leaveBox, shot('box', 1.065, 6, -8)],
  [E.leaveBox + 1.4, MAP], [E.toCard, { ...MAP, z: 0.228 }],
  [E.toCard + 1.1, DRIVER], [E.hop, { ...DRIVER, z: 0.835 }],
  [E.hop + 1.7, HALF, 0.55], [E.toKeys, { ...HALF, z: 0.425 }],
  [E.toKeys + 1, shot('hook')], [E.zoomOut, shot('hook', 1.02)],
  [E.zoomOut + 1.4, MAP], [E.endCard, { ...MAP, z: 0.228 }], [E.endCard + 1.2, POSTER], [LENGTH, POSTER],
];

// `lift` below 1 pulls the camera back halfway through a move.
export function camera(t) {
  const i = t >= LENGTH ? SHOTS.length - 1 : Math.max(1, SHOTS.findIndex(([time]) => time > t));
  const [t0, a] = SHOTS[i - 1], [t1, b, lift = 1] = SHOTS[i];
  const k = inOut(clamp01((t - t0) / (t1 - t0)));
  const z = a.z * (b.z / a.z) ** k * lift ** Math.sin(Math.PI * k);
  // zoom about a fixed point instead of swinging past it
  const travel = lift < 1 || Math.abs(a.z - b.z) < 0.05 ? k : (1 / z - 1 / a.z) / (1 / b.z - 1 / a.z);
  return { x: lerp(a.x, b.x, travel), y: lerp(a.y, b.y, travel), z };
}

// Sub-frames worth blending so a fast camera blurs instead of strobing.
export function blurSamples(t, shutter) {
  const a = camera(t - shutter / 2), b = camera(t + shutter / 2), z = Math.sqrt(a.z * b.z);
  const travel = Math.hypot(b.x - a.x, b.y - a.y) * z + Math.abs(Math.log(b.z / a.z)) * W / 2;
  return Math.min(14, Math.max(1, Math.round(travel / 4)));
}

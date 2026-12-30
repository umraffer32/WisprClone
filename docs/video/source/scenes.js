// Puts the video together. draw(t) is a pure function of time, so any frame can
// be rendered on its own and in any order.

import {
  W, H, c, COLOR, FONT, MONITOR, clamp01, lerp, out, back, during, setZoom, at, measure, text, box, line, bead,
  trayIcon,
} from './props.js';
import { E, SHIFT, FACTS, alive } from './clock.js';
import { CELLS, STOP, ARROWS, camera, pathPoint, pathTo, progress } from './world.js';
import {
  desk, hookCell, recorderCell, cardCell, cleanupCell, clipboardCell, boxCell, clip, written, flyingSlip,
} from './stations.js';
import { freeLimit, promptCell, polishCell, crashLog, driverWatch, promises } from './asides.js';

export { blurSamples } from './world.js';

const DRAW = { hook: hookCell, recorder: recorderCell, card: cardCell, prompt: promptCell, cleanup: cleanupCell,
  polish: polishCell, clipboard: clipboardCell, box: boxCell };

// --- in the world ----------------------------------------------------------------

function signalPath(t, zoom) {
  const shown = during(t, E.browserIn + 0.3, 0.5) * alive(t);
  if (!shown) return;
  c.save();
  c.globalAlpha *= shown;
  // The unlit track runs ahead of the signal, but waits at the first corner so
  // it never crosses the captions.
  const lit = progress(t), far = clamp01((0.6 - zoom) / 0.2);
  const reach = t < E.leavePrompt ? Math.min(lit + 2000, STOP.prompt) : lit + 2000 * during(t, E.leavePrompt, 0.5);
  const track = pathTo(Math.min(STOP.box, reach));
  line(track, 'rgba(9,20,48,0.5)', lerp(16, 38, far));
  line(track, 'rgba(195,226,255,0.2)', 5);
  if (lit) line(pathTo(lit), COLOR.sky, lerp(6, 18, far), { alpha: 0.95 });
  for (const s of ARROWS) {
    const [x, y] = pathPoint(s), [nextX, nextY] = pathPoint(s + 1);
    at(x, y, () => {
      c.fillStyle = COLOR.ice;
      c.fill(new Path2D('M-44 -60 L60 0 L-44 60 Z'));
    }, { rotate: Math.atan2(nextY - y, nextX - x), alpha: far });
  }
  c.restore();
}

function togglePulse(t) {
  if (t >= E.toggleOn && t < E.toggleOn + 0.4) {
    bead(...pathPoint(lerp(STOP.hook, STOP.recorder, during(t, E.toggleOn, 0.4))), 1, 2);
  }
  if (t >= E.toggleOff && t < E.toggleOff + 0.85) {
    bead(...pathPoint(lerp(STOP.recorder, STOP.box, during(t, E.toggleOff, 0.85))), 1, 2);
  }
}

function boundary(t) {
  const k = during(t, E.boundary, 1.25);
  if (!k) return;
  const x = -130, y = -120, w = 8180, h = 2130, r = 200;
  box(x, y, w, h, r, `rgba(160,205,255,${0.09 * k})`);
  const perimeter = 2 * (w + h) - (8 - 2 * Math.PI) * r;
  c.save();
  c.setLineDash([perimeter * k, perimeter]);
  c.lineCap = 'round';
  box(x, y, w, h, r, null, { stroke: COLOR.ice, lineWidth: 20 });
  c.restore();
  if (t > E.boundary + 0.75) at(3960, y - 70, () => {  // clear of the label below it
    box(-500, -118, 1000, 236, 118, COLOR.ice);
    text('your own PC', 0, 46, { size: 136, weight: 600, color: COLOR.ink, align: 'center' });
  }, { scale: during(t, E.boundary + 0.75, 0.4, back) });
}

// --- on the screen -------------------------------------------------------------------

function labels(t, cam) {
  for (const { x, y, file, job, from } of Object.values(CELLS)) {
    const removed = file === 'polish.py' ? during(t, E.removed + 0.1, 0.3) : 0;
    const alpha = during(t, from, 0.4) * (1 - during(t, E.endCard, 0.4)) * alive(t);
    if (alpha < 0.01 || removed && t > E.leaveBox) continue;
    const detail = clamp01((cam.z - 0.3) / 0.1);  // the full map only has room for names
    const sx = (x + 110 - cam.x) * cam.z + W / 2, sy = (y + lerp(48, 86, detail) - cam.y) * cam.z + H / 2;
    if (sx > W - 60 || sx < -700 || sy > H || sy < -40) continue;
    const size = Math.max(36 * cam.z, 25), style = { size, font: FONT.mono }, w = measure(file, style);
    text(file, sx, sy, { ...style, color: COLOR.sky, alpha });
    text(removed ? 'deleted' : job, sx + w + size * 0.7, sy, {
      size: size * 0.86, color: removed ? COLOR.coral : COLOR.muted, alpha: alpha * detail });
    if (removed) line([[sx - 5, sy - size * 0.27], [sx - 5 + (w + 10) * removed, sy - size * 0.27]], COLOR.coral, 4);
  }
}

const curly = string => string.replaceAll("'", '’');

const CAPTIONS = [
  ...Object.entries(FACTS.lines).slice(1).flatMap(([name, { caption, words, end }]) => {
    let i = 0;
    return caption.split(' | ').map((part, k, parts) => {
      const shown = curly(part).split(' '), times = shown.map(() => SHIFT[name] + words[i++]);
      return { words: shown, times, end: SHIFT[name] + (k < parts.length - 1 ? words[i] - 0.06 : end + 0.3) };
    });
  }),
  { spoken: true, words: FACTS.spoken.map(([word]) => word), times: FACTS.spoken.map(([, time]) => E.press + time),
    end: E.release },
].sort((a, b) => a.times[0] - b.times[0]);

function captions(t) {
  CAPTIONS.forEach((caption, i) => {
    const from = caption.times[0] - 0.1, to = Math.min(caption.end, (CAPTIONS[i + 1]?.times[0] ?? 1e9) - 0.22);
    if (t < from || t > to + 0.12) return;
    const alpha = during(t, from, 0.12) * (1 - during(t, to, 0.12));
    const style = { size: 44, weight: 600, color: caption.spoken ? COLOR.sky : COLOR.text }, space = 12;
    const words = caption.spoken
      ? caption.words.map((w, j, all) => (j ? '' : '“') + w + (j === all.length - 1 ? '”' : '')) : caption.words;
    const widths = words.map(w => measure(w, style));
    let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + space * (words.length - 1)) / 2;
    words.forEach((word, j) => {
      text(word, x, 1000, { ...style, alpha: alpha * lerp(0.36, 1, during(t, caption.times[j] - 0.05, 0.12)) });
      x += widths[j] + space;
    });
  });
}

function wordmark(x, y, size, alpha) {
  const style = { size, weight: 600, font: FONT.display, spacing: -size * 0.02 };
  const icon = size * 0.98, gap = size * 0.3, left = x - (icon + gap + measure('WisprClone', style)) / 2;
  at(0, 0, () => trayIcon(left + icon / 2, y, icon), { alpha });
  text('WisprClone', left + icon + gap, y + size * 0.35, { ...style, alpha });
}

function title(t) {
  const leave = during(t, E.limitIn - 0.35, 0.35);
  if (leave < 1) {
    wordmark(W / 2, 440 - 40 * leave, 168, 1 - leave);
    text('Push-to-talk dictation that stays on your PC', W / 2, 620 - 30 * leave, {
      size: 46, color: COLOR.muted, align: 'center', alpha: 1 - leave });
  }
  // the icon drops into the tray, where the app lives
  const pop = during(t, E.deskIn + 0.12, 0.25, back), fly = during(t, E.deskIn + 0.28, 0.75);
  if (t < E.deskIn + 0.12 || fly === 1) return;
  const tray = { x: MONITOR.x + MONITOR.w - 172, y: MONITOR.y + MONITOR.h - 36, size: 28 }, start = 150;
  trayIcon(lerp(W / 2, tray.x, fly), lerp(330, tray.y, fly) - 130 * Math.sin(Math.PI * fly),
    pop * start * (tray.size / start) ** fly);
}

function endCard(t) {
  const k = during(t, E.endCard + 0.45, 0.7, out), address = during(t, E.address - 0.15, 0.5, out);
  if (!k) return;
  wordmark(W / 2, 690 + 30 * (1 - k), 118, k);
  text('github.com/umraffer32/WisprClone', W / 2, 838 + 24 * (1 - address), {
    size: 46, weight: 600, color: COLOR.ice, align: 'center', alpha: address });
}

// A soft pool of light, with one level of fixed noise so it never bands.
const backdrop = (() => {
  const layer = new OffscreenCanvas(W, H), g = layer.getContext('2d', { alpha: false });
  const light = g.createRadialGradient(W * 0.5, H * 0.4, 80, W * 0.5, H * 0.45, 1200);
  light.addColorStop(0, '#2b5799');
  light.addColorStop(0.55, '#1f4079');
  light.addColorStop(1, '#132a55');
  g.fillStyle = light;
  g.fillRect(0, 0, W, H);
  const pixels = g.getImageData(0, 0, W, H);
  let seed = 1;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (seed * 48271) % 2147483647;
    const nudge = seed % 3 - 1;
    for (let k = 0; k < 3; k++) pixels.data[i + k] += nudge;
  }
  g.putImageData(pixels, 0, 0);
  return layer;
})();

export function draw(t) {
  const cam = camera(t);
  setZoom(cam.z);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.drawImage(backdrop, 0, 0);
  c.save();
  c.translate(W / 2, H / 2);
  c.scale(cam.z, cam.z);
  c.translate(-cam.x, -cam.y);
  boundary(t);
  signalPath(t, cam.z);
  const wide = W / 2 / cam.z + 1000, tall = H / 2 / cam.z + 580;
  for (const [name, drawCell] of Object.entries(DRAW)) {
    const { x, y } = CELLS[name];
    if (Math.abs(x + 960 - cam.x) > wide || Math.abs(y + 540 - cam.y) > tall) continue;
    if (name !== 'hook' && t < E.leaveHook || name === 'hook' && t < E.deskIn) continue;
    at(x, y, () => drawCell(t));
  }
  if (t < E.leaveHook) desk(t);
  if (t >= E.leaveHook && t < E.recording) bead(...pathPoint(progress(t)));
  const whisper = alive(t) * (t < E.vanish + 1 ? 1 : during(t, E.hop, 0.4));  // closed while the driver is checked
  at(0, 0, () => {
    clip(t);
    written(t);
  }, { alpha: whisper });
  if (t > E.toCard) at(CELLS.card.x, 0, () => driverWatch(t));
  flyingSlip(t);
  togglePulse(t);
  c.restore();
  setZoom(1);
  freeLimit(t);
  crashLog(t);
  promises(t);
  labels(t, cam);
  title(t);
  captions(t);
  endCard(t);
}

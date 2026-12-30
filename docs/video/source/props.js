// The things that appear on stage. Dark capsules are WisprClone, light cards
// are everything that was already on your PC.

export const W = 1920, H = 1080;
export const canvas = document.getElementById('stage');
export const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true });

export const COLOR = {
  text: '#f3f8fe', muted: '#a9c0e2', ink: '#1a2233', inkSoft: '#6b7a94', paper: '#f6f9fd',
  pill: '#1e1e28', sky: '#5ac8fa', deep: '#3a76f0', ice: '#c3eeff', coral: '#ff8a70',
};
export const FONT = {
  display: '"Segoe UI Variable Display"', text: '"Segoe UI Variable Text"',
  mono: 'Consolas', number: 'Bahnschrift',
};

export const clamp01 = x => Math.min(1, Math.max(0, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const linear = k => k;
export const inOut = k => k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
export const out = k => 1 - (1 - k) ** 3;
export const back = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
export const during = (t, from, length, ease = inOut) => ease(clamp01((t - from) / length));

let zoom = 1;  // canvas shadows ignore the transform, so they scale by hand
export const setZoom = z => { zoom = z; };

export function at(x, y, draw, { scale = 1, rotate = 0, alpha = 1 } = {}) {
  if (alpha <= 0.002) return;
  c.save();
  c.translate(x, y);
  if (rotate) c.rotate(rotate);
  if (scale !== 1) c.scale(scale, scale);
  c.globalAlpha *= Math.min(1, alpha);
  draw();
  c.restore();
}

function setFont({ size, weight = 400, font = FONT.text, spacing = 0 }) {
  c.font = `${weight} ${size}px ${font}`;
  c.letterSpacing = `${spacing}px`;
}

export function measure(string, style) {
  c.save();
  setFont(style);
  const width = c.measureText(string).width;
  c.restore();
  return width;
}

// The words of a string packed into lines no wider than `width`.
export function wrap(string, width, style) {
  return string.split(' ').reduce((lines, word) => {
    const longer = `${lines.at(-1)} ${word}`.trim();
    return measure(longer, style) <= width ? [...lines.slice(0, -1), longer] : [...lines, word];
  }, ['']);
}

export function text(string, x, y, style) {
  const { color = COLOR.text, align = 'left', alpha = 1 } = style;
  if (alpha <= 0.002) return;
  c.save();
  setFont(style);
  c.globalAlpha *= alpha;
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(string, x, y);
  c.restore();
}

export function box(x, y, w, h, r, fill, { shadow = 0, stroke, lineWidth = 2 } = {}) {
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (shadow) {
    c.shadowColor = 'rgba(6,14,34,0.5)';
    c.shadowBlur = shadow * zoom;
    c.shadowOffsetY = shadow * 0.35 * zoom;
  }
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.shadowColor = 'transparent';
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineWidth; c.stroke(); }
  c.restore();
}

export function line(points, color, width, { alpha = 1, cap = 'round' } = {}) {
  c.save();
  c.globalAlpha *= alpha;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = cap;
  c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.stroke();
  c.restore();
}

export function glow(x, y, rx, ry, rgb, alpha) {
  if (alpha <= 0.002) return;
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.4, `rgba(${rgb},${alpha * 0.42})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

export function bead(x, y, alpha = 1, size = 1) {
  glow(x, y, 90 * size, 90 * size, '90,200,250', 0.75 * alpha);
  at(x, y, () => {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(0, 0, 11 * size, 0, 7);
    c.fill();
  }, { alpha });
}

// A dark capsule with the pill's own colors and its cold-blue lift inside.
export function capsule(x, y, w, h, { r = h / 2, lift = 0.35 } = {}) {
  const left = x - w / 2, top = y - h / 2;
  box(left, top, w, h, r, COLOR.pill, { shadow: 46 });
  c.save();
  c.beginPath();
  c.roundRect(left, top, w, h, r);
  c.clip();
  glow(x, y, w * 0.55, h * 0.85, '70,130,180', lift);
  c.restore();
  box(left, top, w, h, r, null, { stroke: 'rgba(195,238,255,0.22)', lineWidth: 2 });
}

export function check(x, y, size, color, k = 1) {
  const p = [[-0.5, 0.02], [-0.14, 0.38], [0.52, -0.4]].map(([a, b]) => [x + a * size, y + b * size]);
  const first = clamp01(k / 0.35), second = clamp01((k - 0.35) / 0.65);
  if (k <= 0) return;
  const mid = [lerp(p[0][0], p[1][0], first), lerp(p[0][1], p[1][1], first)];
  const end = [lerp(p[1][0], p[2][0], second), lerp(p[1][1], p[2][1], second)];
  line(second ? [p[0], p[1], end] : [p[0], mid], color, size * 0.2);
}

export function cross(x, y, size, color) {
  const d = size * 0.38;
  line([[x - d, y - d], [x + d, y + d]], color, size * 0.17);
  line([[x - d, y + d], [x + d, y - d]], color, size * 0.17);
}

// The tray icon, from ui.py's _icon_image.
export function trayIcon(x, y, size) {
  at(x, y, () => {
    box(-30, -30, 60, 60, 14, '#181a20');
    line([[-18, -14], [-8, 16], [0, -6], [8, 16], [18, -14]], COLOR.sky, 7, { cap: 'butt' });
  }, { scale: size / 60 });
}

// A frame rendered by the app's own Pill._render at 12x; scale is in app pixels.
export function pill(image, x, y, scale, alpha = 1) {
  const w = image.width / 12 * scale, h = image.height / 12 * scale;
  at(x, y, () => c.drawImage(image, -w / 2, -h / 2, w, h), { alpha });
}

// A sheet of paper with a file name on it, centered.
export function sheet(x, y, w, h, name, draw, transform) {
  at(x, y, () => {
    box(-w / 2, -h / 2, w, h, 18, COLOR.paper, { shadow: 40 });
    text(name, 44 - w / 2, 56 - h / 2, { size: 28, font: FONT.mono, color: COLOR.inkSoft });
    line([[44 - w / 2, 80 - h / 2], [w / 2 - 44, 80 - h / 2]], '#dde5f0', 2, { cap: 'butt' });
    draw();
  }, transform);
}

const circle = (x, y, r, color) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
};

const BLADE = new Path2D('M47 -12 Q128 -34 186 66 Q172 116 138 143 Q112 34 44 20 Z');
const EDGE = new Path2D('M47 -12 Q128 -34 186 66');

function fan(x, y, angle) {
  at(x, y, () => {
    circle(0, 0, 218, '#8fa1bd');
    circle(0, 0, 206, '#18223a');
    for (let i = 0; i < 9; i++) {
      at(0, 0, () => {
        c.fillStyle = '#465980';
        c.fill(BLADE);
        c.strokeStyle = '#7f94ba';
        c.lineWidth = 3;
        c.stroke(EDGE);
      }, { rotate: angle + i * Math.PI * 2 / 9 });
    }
    circle(0, 0, 56, '#e9f0f9');
    circle(0, 0, 44, '#c5d2e6');
  });
}

// The graphics card, 1530 x 520 and centered. `power` runs from 0, idle, to 1, awake.
export function graphicsCard(x, y, angle, power) {
  at(x, y, () => {
    glow(0, 0, 1120, 500, '90,200,250', 0.5 * power);
    box(-470, 230, 600, 54, 5, '#e2b65a');  // the contacts that go into the motherboard
    for (let i = 1; i < 21; i++) line([[-470 + i * 28.6, 262], [-470 + i * 28.6, 284]], '#a97d2c', 4, { cap: 'butt' });
    box(-815, -252, 44, 580, 6, '#8fa1bd', { shadow: 20 });  // the bracket that screws into the case
    const shell = c.createLinearGradient(0, -260, 0, 260);
    shell.addColorStop(0, '#fbfdff');
    shell.addColorStop(1, '#c3d1e6');
    box(-785, -260, 1550, 520, 40, shell, { shadow: 60 });
    line([[-700, -232], [680, -232]], '#a9b9d2', 9);
    line([[-700, -232], [680, -232]], COLOR.sky, 9, { alpha: power });
    fan(-470, 12, angle);
    fan(470, 12, angle + 0.3);
  });
}

const MOUSE = {
  body: new Path2D('M30 262 C6 257 0 232 18 207 C66 142 190 38 368 25 C506 16 596 92 610 206 C614 242 606 261 582 262 Z'),
  grip: new Path2D('M40 262 C110 216 214 186 336 178 C452 171 560 178 612 218 L612 270 L40 270 Z'),
  lip: new Path2D('M12 232 C78 158 168 104 236 88'),
  seam: new Path2D('M236 88 C300 60 420 40 520 66'),
  x2: new Path2D('M236 132 C264 115 300 102 337 95 C346 93 351 98 350 106 L346 125 C345 131 341 134 334 136 C305 142 278 151 255 163 C247 167 240 165 237 157 L232 144 C231 139 232 135 236 132 Z'),
  x1: new Path2D('M366 91 C400 85 437 85 471 91 C479 93 483 98 482 105 L478 125 C477 131 472 134 465 133 C434 129 403 129 374 132 C366 133 362 129 361 122 L358 100 C358 95 361 92 366 91 Z'),
};

// The mouse from its thumb side, 620 x 270. `held` presses the front side button.
export function mouse(x, y, held, hint = 0) {
  at(x, y, () => {
    glow(312, 268, 350, 40, '5,12,30', 0.75);
    c.fillStyle = '#101a30';
    c.strokeStyle = '#93a8ca';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(152, 102, 30, 0, 7);  // the scroll wheel, mostly behind the shell
    c.fill();
    c.stroke();
    const shell = c.createLinearGradient(200, 20, 330, 270);
    shell.addColorStop(0, '#ffffff');
    shell.addColorStop(0.55, '#e4ecf6');
    shell.addColorStop(1, '#aebfd8');
    c.fillStyle = shell;
    c.fill(MOUSE.body);
    c.save();
    c.clip(MOUSE.body);
    const grip = c.createLinearGradient(0, 165, 0, 262);
    grip.addColorStop(0, '#8a9cb9');
    grip.addColorStop(1, '#6f82a3');
    c.fillStyle = grip;
    c.fill(MOUSE.grip);
    c.strokeStyle = 'rgba(40,58,92,0.34)';
    c.lineWidth = 3;
    c.stroke(MOUSE.lip);
    c.stroke(MOUSE.seam);
    c.fillStyle = 'rgba(28,40,66,0.55)';
    c.fillRect(0, 253, 620, 20);
    c.restore();
    c.fillStyle = '#4c5d7c';
    c.fill(MOUSE.x1);
    if (held || hint) glow(293, 128, 150 + 40 * held, 120 + 30 * held, '90,200,250', 0.85 * held + 0.35 * hint);
    at(2 * held, 4 * held, () => {
      c.fillStyle = '#4c5d7c';
      c.fill(MOUSE.x2);
      c.globalAlpha *= Math.min(1, held + hint * 0.6);
      c.fillStyle = COLOR.sky;
      c.fill(MOUSE.x2);
    });
  });
}

export const MONITOR = { x: 800, y: 125, w: 1010, h: 650, pill: [505, 522], body: [128, 214] };

function messageWindow({ message = '', focused = true, flash = 0, scan = 0, caret = true }) {
  box(95, 44, 820, 408, 14, COLOR.paper, { shadow: 34 });
  c.save();
  c.beginPath();
  c.roundRect(95, 44, 820, 408, 14);
  c.clip();
  c.fillStyle = focused ? '#dbe5f3' : '#f0f4f9';
  c.fillRect(95, 44, 820, 50);
  c.restore();
  text('New message', 124, 77, { size: 23, weight: 600, color: focused ? COLOR.ink : '#a3afc2' });
  line([[806, 69], [820, 69]], COLOR.inkSoft, 2);
  box(841, 62, 14, 14, 2, null, { stroke: COLOR.inkSoft });
  line([[878, 62], [892, 76]], COLOR.inkSoft, 2);
  line([[878, 76], [892, 62]], COLOR.inkSoft, 2);
  text('To', 128, 133, { size: 25, color: COLOR.inkSoft });
  box(168, 108, 82, 36, 18, '#dce6f4');
  text('Sam', 186, 134, { size: 24, weight: 600, color: COLOR.ink });
  line([[128, 160], [882, 160]], '#dde5f0', 2, { cap: 'butt' });

  const [x, y] = MONITOR.body, style = { size: 35, color: COLOR.ink };
  const width = message ? measure(message, style) : 0;
  if (flash) box(x - 8, y - 38, width + 16, 54, 8, `rgba(90,200,250,${0.5 * flash})`);
  if (scan > 0 && scan < 1) {
    const head = x - 8 + (width + 16) * scan;
    box(x - 8, y - 38, head - x + 8, 54, 8, 'rgba(90,200,250,0.22)');
    line([[head, y - 46], [head, y + 24]], COLOR.deep, 4);
  }
  text(message, x, y, style);
  if (focused && caret) line([[x + width + 4, y - 33], [x + width + 4, y + 9]], COLOR.ink, 3, { cap: 'butt' });
  box(128, 384, 116, 46, 10, '#2f6be0');
  text('Send', 186, 415, { size: 24, weight: 600, align: 'center' });
}

// A screen with a message being written. `overlay` draws on top, in screen space.
export function monitor(x, y, state, overlay) {
  at(x, y, () => {
    const { w, h } = MONITOR;
    c.fillStyle = '#0b1222';
    c.beginPath();
    c.moveTo(w / 2 - 74, h - 6);
    c.lineTo(w / 2 + 74, h - 6);
    c.lineTo(w / 2 + 92, h + 50);
    c.lineTo(w / 2 - 92, h + 50);
    c.fill();
    box(w / 2 - 170, h + 44, 340, 16, 8, '#0b1222');
    box(0, 0, w, h, 28, '#0d1528', { shadow: 60, stroke: 'rgba(195,220,255,0.18)' });
    c.save();
    c.beginPath();
    c.roundRect(14, 14, w - 28, h - 28, 16);
    c.clip();
    const wall = c.createLinearGradient(0, 0, w, h);
    wall.addColorStop(0, '#4f86d9');
    wall.addColorStop(1, '#16316a');
    c.fillStyle = wall;
    c.fillRect(0, 0, w, h);
    for (const angle of [-1.1, -0.55, 0, 0.55, 1.1]) {
      at(w / 2, h * 1.12, () => box(-105, -640, 210, 640, 105, '#a9d4ff'), { rotate: angle, alpha: 0.1 });
    }
    messageWindow(state);
    c.fillStyle = 'rgba(10,18,38,0.72)';
    c.fillRect(0, h - 58, w, 58);
    ['#7fb2f5', '#f3c98b', '#9adfc4', '#d7dff0'].forEach((color, i) =>
      box(w / 2 - 82 + i * 44, h - 50, 28, 28, 7, color));
    at(0, 0, () => trayIcon(w - 172, h - 36, 28), { alpha: state.tray });
    text('3:42 PM', w - 34, h - 28, { size: 19, align: 'right' });
    overlay?.();
    c.restore();
  });
}

function page(second) {
  const bar = (x, y, w, h, color) => box(x, y, w, h, Math.min(8, h / 2), color);
  bar(34, 34, second ? 210 : 330, 34, second ? '#e0795f' : '#33507f');
  if (second) {
    ['#f2c9a0', '#cfe0f5', '#d5ead9', '#e8d6ee'].forEach((color, i) =>
      bar(34 + (i % 2) * 262, 96 + (i >> 1) * 150, 246, 134, color));
  } else {
    bar(34, 92, 508, 170, '#cfe0f5');
    [508, 470, 500, 300].forEach((w, i) => bar(34, 286 + i * 30, w, 14, '#c9d4e4'));
  }
}

// A browser that can flip from one page to the next.
export function browser(x, y, flip, pressed) {
  const w = 576, h = 500;
  at(x, y, () => {
    box(0, 0, w, h, 18, COLOR.paper, { shadow: 50 });
    c.save();
    c.beginPath();
    c.roundRect(0, 0, w, h, 18);
    c.clip();
    c.fillStyle = '#dbe5f2';
    c.fillRect(0, 0, w, 72);
    box(146, 17, 396, 38, 19, COLOR.paper);
    if (pressed) box(76, 13, 48, 46, 12, `rgba(58,118,240,${0.9 * pressed})`);
    line([[56, 36], [32, 36]], COLOR.inkSoft, 4);
    line([[42, 26], [32, 36], [42, 46]], COLOR.inkSoft, 4);
    const forward = pressed > 0.5 ? '#ffffff' : COLOR.inkSoft;
    line([[88, 36], [112, 36]], forward, 4);
    line([[102, 26], [112, 36], [102, 46]], forward, 4);
    c.beginPath();
    c.rect(0, 72, w, h - 72);
    c.clip();
    at(-w * flip, 72, () => page(false));
    at(w - w * flip, 72, () => {
      c.fillStyle = COLOR.paper;
      c.fillRect(0, 0, w, h);
      page(true);
    });
    c.restore();
  });
}

// A photo print of a lake at sunset, 440 x 330, centered.
export function photo(x, y, rotate, lifted = 0) {
  at(x, y, () => {
    box(-220, -165, 440, 330, 8, '#ffffff', { shadow: 26 + 40 * lifted });
    c.save();
    c.beginPath();
    c.rect(-202, -147, 404, 294);
    c.clip();
    const sky = c.createLinearGradient(0, -147, 0, 60);
    sky.addColorStop(0, '#51457f');
    sky.addColorStop(0.5, '#e8765f');
    sky.addColorStop(1, '#ffd08a');
    c.fillStyle = sky;
    c.fillRect(-202, -147, 404, 210);
    glow(56, 18, 150, 150, '255,232,180', 0.9);
    c.fillStyle = '#fff3d4';
    c.beginPath();
    c.arc(56, 18, 34, 0, 7);
    c.fill();
    c.fillStyle = '#6b4568';
    c.fill(new Path2D('M-202 52 L-202 -8 C-160 -40 -130 -36 -92 -2 C-60 24 -30 8 4 30 C40 50 110 34 142 6 C168 -14 188 -12 202 0 L202 52 Z'));
    c.fillStyle = '#3a2c4f';
    c.fill(new Path2D('M-202 60 L-202 26 C-150 18 -110 40 -50 44 C20 48 60 60 110 48 C150 40 180 34 202 36 L202 60 Z'));
    const water = c.createLinearGradient(0, 56, 0, 147);
    water.addColorStop(0, '#f2a271');
    water.addColorStop(1, '#4b3c72');
    c.fillStyle = water;
    c.fillRect(-202, 56, 404, 91);
    [[66, 74, 0.85], [78, 52, 0.7], [92, 64, 0.5], [108, 36, 0.4]].forEach(([dy, w, a]) =>
      line([[56 - w / 2, dy], [56 + w / 2, dy]], '#fff0cf', 5, { alpha: a }));
    c.restore();
  }, { rotate });
}

export function clipboard(x, y) {
  at(x, y, () => {
    box(-320, -330, 640, 660, 34, '#d3dfef', { shadow: 60 });
    box(-290, -300, 580, 600, 18, '#e9f0f9');
    box(-120, -372, 240, 76, 22, '#8297b8', { shadow: 16 });
    box(-46, -396, 92, 60, 28, '#8297b8');
    c.fillStyle = '#e9f0f9';
    c.beginPath();
    c.arc(0, -368, 13, 0, 7);
    c.fill();
  });
}

// A key; `labels` pairs each label with how visible it is.
export function keycap(x, y, w, h, labels, down, size) {
  box(x - w / 2, y - h / 2 + 14, w, h, 20, '#8ea2c2', { shadow: 30 });
  at(x, y + 11 * down, () => {
    box(-w / 2, -h / 2, w, h, 20, COLOR.paper);
    if (down) box(-w / 2, -h / 2, w, h, 20, `rgba(90,200,250,${0.55 * down})`);
    for (const [label, alpha] of labels) {
      text(label, 0, size * 0.35, { size, weight: 600, color: COLOR.ink, align: 'center', alpha });
    }
  });
}

export function pointer(x, y, down) {
  at(x, y, () => {
    c.shadowColor = 'rgba(6,14,34,0.5)';
    c.shadowBlur = 12 * zoom;
    c.shadowOffsetY = 4 * zoom;
    c.fillStyle = '#ffffff';
    c.strokeStyle = COLOR.ink;
    c.lineWidth = 2.4;
    c.lineJoin = 'round';
    const arrow = new Path2D('M0 0 L0 40 L9.5 31.5 L16 46 L23 43 L16.8 29 L29 28 Z');
    c.fill(arrow);
    c.shadowColor = 'transparent';
    c.stroke(arrow);
  }, { scale: 1.25 - 0.12 * down });
}

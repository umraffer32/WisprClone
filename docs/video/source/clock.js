// The timeline from timeline.py, and ways to read it.

import { clamp01, during, out } from './props.js';

export const { events: E, shift: SHIFT, facts: FACTS, length: LENGTH, poll: POLL } =
  await (await fetch('assets/timeline.json')).json();

export const held = (t, from, to) => during(t, from, 0.07, out) * (1 - during(t, to, 0.14, out));
export const between = (t, from, to, fade = 0.3) => during(t, from, fade) * (1 - during(t, to, fade));

// How far something has moved since `from`, speeding up to 1 a second over `length`.
export const distance = (t, from, length) =>
  t < from ? 0 : t < from + length ? (t - from) ** 2 / (2 * length) : t - from - length / 2;

// 1 while WisprClone is running. The crash takes everything it draws with it,
// and a new driver makes it restart.
export function alive(t) {
  if (t < E.vanish) return 1;
  if (t < E.vanish + 0.17) return [0.1, 1, 0.25, 0.8][Math.floor((t - E.vanish) / 0.0425)];
  if (t < E.noticed) return during(t, E.watching - 0.1, 0.3);
  return clamp01(1 - during(t, E.noticed + 0.35, 0.08) + during(t, E.noticed + 0.8, 0.2, out));
}

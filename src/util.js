export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** `v` on its way to `to`, `rate` a second. */
export const toward = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
export const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
export const hash = (x, y = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y) => 0.55 * noise(x, y) + 0.28 * noise(x * 2.1 + 7, y * 2.1 + 3) + 0.17 * noise(x * 4.3 + 1, y * 4.3 + 9);
/** A stream of the same random numbers every time. */
export function random(seed = 1) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (list, r = Math.random()) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
/** One of `{ name: weight }`, by weight. */
export function weighted(table, r = Math.random()) {
  const all = Object.entries(table).filter(([, w]) => w > 0), sum = all.reduce((s, [, w]) => s + w, 0);
  let at = r * sum;
  for (const [k, w] of all) if ((at -= w) <= 0) return k;
  return all.at(-1)?.[0];
}

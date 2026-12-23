/**
 * What is solid on the lake: things the boat bumps into and the camera stays out of. Nothing here draws anything.
 * Each is a post, { x, z, r, y0, y1 }, or a block, { x, z, w, d, turn, y0, y1 } (half its width and depth), from y0 up to y1.
 */
import { clamp, smooth } from './util.js';

/** What a boat can hit is this near the water. */
const LOW = -0.35, HIGH = 0.8;
/** How far the camera is kept from things. */
const ROOM = 0.35;

/** How far (x, z) is outside `o` (less than nothing inside it), and the way out: [distance, nx, nz]. */
function outOf(o, x, z) {
  const dx = x - o.x, dz = z - o.z;
  if (o.r !== undefined) { const l = Math.hypot(dx, dz); return l > 1e-6 ? [l - o.r, dx / l, dz / l] : [-o.r, 1, 0]; }
  const C = Math.cos(o.turn), S = Math.sin(o.turn), u = dx * C - dz * S, v = dx * S + dz * C, a = Math.abs(u) - o.w, b = Math.abs(v) - o.d;
  let nu, nv, l;
  if (a > 0 || b > 0) { nu = Math.max(a, 0) * Math.sign(u); nv = Math.max(b, 0) * Math.sign(v); l = Math.hypot(nu, nv); nu /= l; nv /= l; } else if (a > b) { l = a; nu = Math.sign(u) || 1; nv = 0; } else { l = b; nu = 0; nv = Math.sign(v) || 1; }
  return [l, nu * C + nv * S, -nu * S + nv * C];
}
const wide = (o) => (o.r !== undefined ? o.r : Math.hypot(o.w, o.d));

/** Places along a boat's keel, stern to bow, and half how wide it is at each. */
function ribs({ x, z, heading }, { length, beam }) {
  const S = Math.sin(heading), C = Math.cos(heading), n = 12;
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = beam * 0.5 * (1 - 0.75 * smooth(0.55, 1, t)), f = (t - 0.5) * length * 0.98 + (t < 0.5 ? r : -r) * Math.abs(t - 0.5) * 2; return [x + S * f, z + C * f, r]; });
}
/** How far (x, z) is from the side of a boat; less than nothing in it. */
export const fromHull = (state, info, x, z) => Math.min(...ribs(state, info).map(([a, b, r]) => Math.hypot(x - a, z - b) - r));

export function createSolids(all) {
  const low = all.filter((o) => o.y0 < HIGH && o.y1 > LOW), tall = all.filter((o) => o.y1 > 0.4);
  return {
    all,
    /** Whether anything a boat can hit is within `r` of (x, z). */
    near: (x, z, r) => low.some((o) => outOf(o, x, z)[0] < r),
    /** Moves a boat's `state` out of whatever it has run into, and takes off the speed it had that way: how hard it hit (0 for not at all). */
    shove(state, info) {
      const near = low.filter((o) => Math.hypot(o.x - state.x, o.z - state.z) < wide(o) + info.length * 0.5 + 1);
      let hit = 0;
      if (near.length) for (let pass = 0; pass < 5; pass++) {
        let worst = null;
        for (const [x, z, r] of ribs(state, info)) for (const o of near) { const [d, nx, nz] = outOf(o, x, z), into = r - d; if (into > 1e-4 && into > (worst?.into ?? 0)) worst = { into, nx, nz }; }
        if (!worst) break;
        const { into, nx, nz } = worst, along = Math.sin(state.heading) * nx + Math.cos(state.heading) * nz, way = state.speed * along;
        state.x += nx * into; state.z += nz * into;
        if (way < 0) { hit = Math.max(hit, -way); state.speed -= way * along * 1.2; state.slide *= 0.5; }
      }
      return hit;
    },
    /** How much of the way from `from` to `to` ([x, y, z] each) a camera can go, up to `most`, before something is in it. */
    reach(from, to, most = 1) {
      const long = Math.hypot(to[0] - from[0], to[2] - from[2]), n = Math.max(8, Math.ceil(Math.hypot(long, to[1] - from[1]) / 0.2)), LEAST = 0.2;
      const inside = (o, t) => { const y = from[1] + (to[1] - from[1]) * t; return y > o.y0 - ROOM && y < o.y1 + ROOM && outOf(o, from[0] + (to[0] - from[0]) * t, from[2] + (to[2] - from[2]) * t)[0] < ROOM; };
      // (What he stands by already does not count.)
      const by = tall.filter((o) => Math.hypot(o.x - from[0], o.z - from[2]) < wide(o) + ROOM + long && !inside(o, 0)), thin = by.filter((o) => wide(o) < 0.6);
      let best = most;
      for (const o of by) if (!thin.includes(o)) for (let i = 1; i / n <= best; i++) if (inside(o, i / n)) { best = (i - 1) / n; break; }
      // A thin thing may come between them: the camera only must not be in it.
      while (best > LEAST && thin.some((o) => inside(o, best))) best -= 0.5 / n;
      return clamp(best, Math.min(LEAST, most), 1);
    },
  };
}

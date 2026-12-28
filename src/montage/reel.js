/**
 * The order of it: 64 bars, a scene or so to each. A scene says who is in it and where the camera stands; places near a boat are in its own
 * meters ([to its left, up, ahead]). `cuts` are the beats a cutup cuts on. Neighbors differ in size, side and angle; one in four is strange.
 */
import { SPECIES, pounds } from '../catalog.js';
import { lightAt } from '../sky.js';
import { accents, POP } from './score.js';
import { ease, hash, mix } from './lens.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), into = (b, a, z) => ease(clamp((b - a) / (z - a)));
/** Good water, with something behind it. */
const DEEP = [40, -84, -PI / 2], OPEN = [70, 60, -PI / 2], NORTH = [-30, -60, 0.7], DOCK = [15, 112, PI], COVE = [-150, 70, 2.2], BASIN = [-24, -78, 0.4];
const WEAR = ['Terracotta', 'Bubblegum', 'Hunter Orange', 'Swamp', 'Witness Protection', 'Bass Navy'];

/** He fights whatever is at `end`: hauls on the snare, is hauled on by the kick. */
function fight(c, i, end, { pitch = 0.85, yaw = null } = {}) {
  const w = c.w[i], { haul, yank } = c.m;
  Object.assign(w.state, { pitch: pitch + 0.42 * haul - 0.16 * yank, lean: 0.35 + 0.65 * haul, bend: 0.28 + 0.4 * yank, reach: 0.18 + 0.3 * yank });
  w.end = end; w.tension = 0.62 + 0.36 * Math.max(haul, yank); w.winding = 0.9; if (yaw !== null) w.yaw = yaw;
}
/** Where a line goes into the water, ahead of him and dragged about. */
const wet = (c, i, [x, z] = [1.5, 9]) => { const p = c.on(i, [x + 0.7 * Math.sin(c.beat * 0.8), 0.01, z + 0.5 * c.m.yank - 0.8 * c.m.haul]); return p; };
/** The same view again and again while something about him changes. */
const cutup = (bar) => accents(bar);
/** From low over the water in front of him, looking up. */
const hero = (c, i, side = 1, more = {}) => ({ who: i, at: c.on(i, [side * 1.9, 0.75, 5.4]), look: add(c.head(i), [0, -0.25, 0]), fov: 58, roll: side * 0.10, ...more });
const add = (a, b) => a.map((v, k) => v + b[k]);
const face = (c, i, side = 1, off = 0.8, more = {}) => { const h = c.head(i), y = c.w[i].b.state.heading + (c.w[i].mode === 'fish' ? c.w[i].state.face : 0) + side * 0.5; return { who: i, at: add(h, [Math.sin(y) * off, -0.03, Math.cos(y) * off]), look: add(h, [0, 0.0, 0]), fov: 40, roll: side * 0.06, ...more }; };
const hands = (c, i, side = 1, more = {}) => { const h = c.hands(i), y = c.w[i].b.state.heading + c.w[i].state.face + side * 1.25; return { who: i, at: add(h, [Math.sin(y) * 0.46, 0.17, Math.cos(y) * 0.46]), look: add(h, [0, 0.0, 0]), fov: 42, roll: side * -0.1, ...more }; };
/** Riding along beside, or behind. */
const ride = (c, i, at, look = [0, 0.8, 0.5], more = {}) => ({ who: i, at: c.on(i, at), look: c.on(i, look), fov: 55, ...more });
const tag = (kind, size) => ({ name: SPECIES[kind].name, sub: `${pounds(size)}` });

export const REEL = [
  // ———— First light: small, far off, hardly there.
  { name: 'dawn', bars: 2, hour: 6.25, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: NORTH, mode: 'fish' }],
    play: (c) => { fight(c, 0, wet(c, 0, [2, 7]), { pitch: 0.7 }); return { views: [ride(c, 0, [-30 + 3 * c.u, 5.5, 34], c.tall ? [-2, 6, 0] : [-13, 4.5, 0], { fov: c.tall ? 26 : 34 })] }; } },
  { name: 'string', bars: 2, hour: 6.5, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: NORTH, mode: 'fish' }],
    play: (c) => { const end = wet(c, 0, [-1.5, 7]); fight(c, 0, end, { pitch: 0.55 }); return { views: [ride(c, 0, [mix(3.4, 2.6, c.u), 0.55, mix(5.4, 4.6, c.u)], c.tall ? [0.5, 1.3, 1.4] : [-0.8, 1.0, 2.9], { fov: c.tall ? 62 : 50, roll: -0.12 })] }; } },
  // Something goes by under him, from above. It takes a while.
  { name: 'under', bars: 2, hour: 7, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: NORTH, mode: 'fish' }],
    play: (c) => { fight(c, 0, wet(c, 0, [2, 6]), { pitch: 0.6 }); const p = c.on(0, [mix(-20, 17, c.u), 0, mix(-9, 7, c.u)]); c.shadows([[p[0], p[2], c.w[0].b.state.heading + 1.16, 17]]); return { views: [{ who: 0, at: c.on(0, [0, 24, 0]), look: c.on(0, [0, 0, 0.01]), fov: 42, roll: 0.5 + 0.25 * c.u }] }; } },
  { name: 'bite', bars: 1, hour: 7.2, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: NORTH, mode: 'fish' }], say: [{ at: 3, long: 1, alert: '!', x: 0.72, y: 0.28, big: 2 }],
    play: (c) => { fight(c, 0, wet(c, 0), { pitch: 0.6 }); return { views: [face(c, 0, -1, 0.74, { fov: mix(42, 34, c.u) })] }; } },
  { name: 'bobber', bars: 1, hour: 7.3, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: NORTH, mode: 'fish' }], splash: [{ at: 3, by: 0, to: [0, 7], size: 0.75 }], ripple: { every: 1, by: 0, to: [0, 7], size: 0.7 },
    play: (c) => { const dip = c.b > 3 ? 0.6 : 0.10 * c.m.yank, p = c.on(0, [0, 0.10 - dip, 7]); fight(c, 0, p, { pitch: 0.6 + (c.b > 3 ? 0.5 : 0) }); c.lure(0, p); return { views: [ride(c, 0, [0.55, 0.42, 8.5], [-0.1, 0.42, 4], { fov: 44, roll: 0.08 })] }; } },

  // ———— Morning, and the big motor.
  { name: 'blast', bars: 1, hour: 8.2, cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: [DEEP[0], DEEP[1], DEEP[2]], mode: 'helm', speed: 16, throttle: 1 }],
    play: (c) => { const at = [DEEP[0] - 15, 0.5, DEEP[1] - 2.7], b = c.on(0, [0, 0.9, 0.6]); return { views: [{ who: 0, at, look: b, fov: 62, roll: -0.16 }] }; } },
  { name: 'at the wheel', bars: 1, hour: 8.3, cuts: cutup(9), cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: DEEP, mode: 'helm', speed: 16, throttle: 1, steer: (b) => 0.5 * Math.sin(b * 1.3) }],
    play: (c) => ({ views: [[ride(c, 0, [-1.6, 1.25, 1.6], [-0.6, 1.1, -0.3], { fov: 48, roll: 0.12 }), ride(c, 0, [1.6, 0.9, -6.3], [0, 0.5, -2.6], { fov: 62, roll: -0.2 }), face(c, 0, 1, 0.8), ride(c, 0, [3.3, 0.35, 4.6], [0, 0.6, 0.5], { fov: 70, roll: 0.22 }), ride(c, 0, [0, 13, -2], [0, 0, 1], { fov: 46, roll: 0.6 })][c.k % 5]] }) },
  { name: 'chase', bars: 2, hour: 8.6, cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: DEEP, mode: 'helm', speed: 16, throttle: 1, steer: (b) => 0.9 * Math.sin(b * 0.8) }],
    play: (c) => ({ views: [ride(c, 0, [mix(-5, 4, ease(c.u)), mix(1.7, 3.2, c.u), -8.2], [0, 1.0, 3], { fov: 58, roll: 0.14 * Math.sin(c.b * 0.8) })] }) },
  // One pull of the rod, three boats.
  { name: 'three', bars: 2, hour: 9.5, cast: [{ id: 'A', boat: 'kayak', wear: 'Bubblegum', at: BASIN, mode: 'fish' }, { id: 'B', boat: 'bass', wear: 'Hunter Orange', at: BASIN, mode: 'fish' }, { id: 'T', wear: 'Swamp', at: BASIN, mode: 'fish' }],
    play: (c) => { for (const i of [0, 1, 2]) fight(c, i, wet(c, i, [2 - 2 * i, 9])); return c.panels([0, 1, 2].map((i) => ({ ...hero(c, i, i % 2 ? -1 : 1, { fov: [44, 40, 40][i], hour: [9, 12.5, 16.5][i] }), late: i }))); } },
  { name: 'dink', bars: 1, hour: 10, cast: [{ id: 'T', wear: 'Swamp', at: BASIN, mode: 'fish' }], leaps: [{ kind: 'goldfish', size: 1, at: 0.8, long: 2, from: [-1.5, 6.8], to: [0.9, 6.4], high: 1.0 }],
    play: (c) => { const f = c.fish[0]; fight(c, 0, f.lip ?? c.on(0, [-1.5, 0, 6.8]), { pitch: 1.0 }); return { views: [ride(c, 0, [-2.1, 0.55, 8.4], [0.3, 1.15, 4.2], { fov: 50, roll: -0.07 })], tag: c.b > 1 ? { ...tag('goldfish', 0.3), x: 0.24, y: 0.78 } : null }; } },
  { name: 'pulling', bars: 1, hour: 10.2, cuts: cutup(15), cast: [{ id: 'B', boat: 'bass', wear: 'Hunter Orange', at: BASIN, mode: 'fish' }], leaps: [{ kind: 'largemouth', size: 0.9, at: 1.5, long: 1.4, from: [-1, 7.5], to: [1, 7], high: 1.3 }],
    play: (c) => { fight(c, 0, c.fish[0].lip ?? wet(c, 0, [-1, 7.5])); return { views: [[hands(c, 0, 1), hero(c, 0, -1), ride(c, 0, [2.5, 0.4, 9], [0, 1.1, 6.6], { fov: 50, roll: -0.15 }), face(c, 0, 1, 0.72), ride(c, 0, [0.2, 9, 3], [0, 0, 4], { fov: 56, roll: 0.4 })][c.k % 5]] }; } },
  { name: 'over', bars: 1, hour: 10.4, crash: 1, cast: [{ id: 'B', boat: 'bass', wear: 'Hunter Orange', at: BASIN, mode: 'fish' }], leaps: [{ kind: 'largemouth', size: 2.7, at: 0, long: 3.4, from: [-3.4, 5.6], to: [2.6, 6.2], high: 2.5, now: 0.15 }],
    play: (c) => { fight(c, 0, c.fish[0].lip ?? c.on(0, [2.6, 0, 6.8]), { pitch: 1.05 }); return { views: [ride(c, 0, [-0.5, 0.35, 9.4], [-0.3 + 0.8 * c.u, 1.9, 5.2], { fov: 66, roll: 0.10 })] }; } },
  { name: 'wardrobe', bars: 1, hour: 11, cuts: cutup(17), cast: [{ id: 'B', boat: 'bass', wear: 'Hunter Orange', at: BASIN, mode: 'fish' }],
    play: (c) => { c.wear(0, WEAR[c.k % 6]); fight(c, 0, wet(c, 0, [2.6, 8])); return { views: [hero(c, 0, 1, { at: c.on(0, [2.3, 0.9, 5.0]), fov: 46 })] }; } },
  { name: 'hall', bars: 2, hour: 12, cast: [{ id: 'T', wear: 'Terracotta', at: DOCK, hold: 'largemouth' }],
    play: (c) => ({ views: [c.tall ? ride(c, 0, [mix(0.9, -0.5, c.u), 1.5, 6.4], [0, 0.95, 1.5], { fov: 38 }) : ride(c, 0, [mix(-1.1, -0.4, c.u), 1.45, 5.7], [1.2, 1.3, 1.5], { fov: 40 })], effect: 'hall', side: 1, turn: 0.05, speed: c.b / 2, tag: { ...tag('largemouth', 14), x: 0.5, y: 0.93, foot: true } }) },
  // ———— Afternoon: nobody is in a hurry.
  { name: 'by paddle', bars: 2, hour: 13.5, cast: [{ id: 'A', boat: 'kayak', wear: 'Bubblegum', at: [COVE[0] - 9, COVE[1], PI / 2], mode: 'helm', speed: 2, throttle: 1, glide: () => 2.9 }], leaps: [0, 1, 2, 3].map((n) => ({ kind: 'trout', n, size: 1.3, at: 0.5 + n * 2, long: 1.6, from: [-0.5, 2.9], to: [-0.5, 5.6], high: 1.1 })),
    play: (c) => ({ views: [{ who: 0, at: [COVE[0] - 1, 1.2, COVE[1] + 8], look: [COVE[0] - 1, 1.0, COVE[1]], fov: c.tall ? 74 : 44 }] }) },
  { name: 'winding', bars: 1, hour: 14, cast: [{ id: 'B', boat: 'center', paint: 'seafoam', wear: 'Witness Protection', at: DOCK, mode: 'fish' }],
    play: (c) => { fight(c, 0, wet(c, 0)); return { views: [hands(c, 0, -1, { fov: mix(46, 36, c.u) })] }; } },

  // ———— Trolling.
  { name: 'barge', bars: 2, hour: 16.4, cast: [{ id: 'U', wear: 'Terracotta', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }], say: [{ at: 1.5, long: 6.2, bubble: 'I am not avoiding anyone.\nI am trolling.', by: 0 }],
    play: (c) => ({ views: [ride(c, 0, [mix(7, 5.5, c.u), 3.4, mix(8.5, 7.5, c.u)], [-1.2, 0.8, -4.5], { fov: 50 })] }) },
  { name: 'planer', bars: 1, hour: 16.6, cast: [{ id: 'T', paint: 'cherry', wear: 'Bass Navy', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }],
    play: (c) => { const p = c.board(0, 0); return { views: [{ who: 0, at: add(p, c.turn(0, [0.9, 0.28, -1.5])), look: add(p, c.turn(0, [-0.6, 0.25, 0.6])), fov: 50, roll: 0.09 }] }; } },
  { name: 'followed', bars: 2, hour: 16.8, cast: [{ id: 'T', paint: 'cherry', wear: 'Bass Navy', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }],
    play: (c) => { const near = mix(8, 1, ease(c.u)), h = c.w[0].b.state.heading; c.shadows([0, 1, 2].map((n) => { const l = c.lure4(0, n), p = add(l, c.turn(0, [0.8 * Math.sin(c.b * 0.9 + n * 2), 0, -near - 3 - n])); return [p[0], p[2], h + 0.25 * Math.cos(c.b * 0.9 + n * 2), 7 + 1.5 * n]; })); [5, 6, 7].forEach((q, n) => c.pull(0, n, c.b >= q)); return { views: [{ who: 0, at: c.on(0, [0.5, 30, -10]), look: c.on(0, [0.5, 0, -10.01]), fov: 46, roll: mix(-0.5, -0.8, c.u) }] }; } },
  { name: 'rods down', bars: 1, hour: 17, crash: 1, cast: [{ id: 'T', paint: 'cherry', wear: 'Bass Navy', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }], say: [{ at: 0.05, long: 1.6, alert: 'Rod down!', x: 0.5, y: 0.17 }],
    leaps: [[-5.0, 0.1, 1.9, 'largemouth'], [-1.7, 0.0, 2.5, 'pike'], [1.8, 0.25, 1.9, 'smallmouth'], [4.9, 0.12, 2.2, 'walleye']].map(([x, now, size, kind], n) => ({ kind, n: 7, size, at: 0, long: 3.2 + 0.2 * n, from: [x - 0.9, -10.5], to: [x + 0.9, -9.5], high: 2.3 + 0.35 * (n % 2), now, tow: n })),
    play: (c) => { for (const n of [0, 1, 2, 3]) c.pull(0, n, true); return { views: [ride(c, 0, [mix(1.2, 0.2, c.u), 0.8, -16], [0, 2.0, -5], { fov: 56, roll: 0.05 })] }; } },
  { name: 'low and slow', bars: 1, hour: 17.1, cuts: cutup(29), cast: [{ id: 'U', wear: 'Hunter Orange', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }],
    play: (c) => { const p = c.board(0, 1); c.wear(0, WEAR[(c.k + 2) % 6]); return { views: [[ride(c, 0, [2.6, 2.0, -5.6], [0, 1.2, 0], { fov: 50 }), { who: 0, at: add(p, c.turn(0, [-1.1, 0.3, 1.2])), look: add(p, [0, 0.12, 0]), fov: 44, roll: -0.14 }, face(c, 0, -1, 0.85), ride(c, 0, [-4.5, 0.6, 5.2], [0, 1.0, 0], { fov: 56, roll: 0.12 }), ride(c, 0, [0, 15, -4], [0, 0, -4.01], { fov: 60, roll: 0.9 })][c.k % 5]] }; } },
  { name: 'salty', bars: 1, hour: 17.5, cast: [{ id: 'B', boat: 'center', paint: 'seafoam', wear: 'Bubblegum', at: DEEP, mode: 'helm', speed: 15, throttle: 1, steer: () => 0.7 }],
    play: (c) => ({ views: [ride(c, 0, [mix(4.6, 3.2, c.u), 0.7, mix(8.5, 5.5, c.u)], [0, 1.2, 0], { fov: 62, roll: 0.18 })] }) },
  { name: 'mirror', bars: 2, hour: 18.2, cast: [{ id: 'B', boat: 'center', paint: 'seafoam', wear: 'Bubblegum', at: [70, -80, -PI / 2], mode: 'helm', speed: 15, throttle: 1, steer: (b) => 0.5 * Math.sin(b * 0.8) }],
    play: (c) => ({ views: [ride(c, 0, [mix(-5.8, -2.4, c.u), 1.6, 6.5], [mix(-3.0, -0.4, c.u), 1.1, 0], { fov: 56 })], effect: 'mirror' }) },
  // The evidence.
  { name: 'evidence', bars: 2, hour: 12, cuts: [1, 2, 3, 4, 5, 6, 7], piled: true, cast: [{ id: 'A', boat: 'drift', wear: 'Swamp', at: DOCK, hold: 'pike' }, { id: 'B', boat: 'center', paint: 'seafoam', wear: 'Hunter Orange', at: DOCK, hold: 'largemouth' }, { id: 'T', wear: 'Witness Protection', at: DOCK, hold: 'catfish' }, { id: 'U', wear: 'Bubblegum', at: DOCK, hold: 'carp' }],
    play: (c) => { const i = c.k % 4, k = c.k, kinds = ['pike', 'largemouth', 'catfish', 'carp'], x = [0.2, 0.74, 0.46, 0.84, 0.28, 0.6, 0.14, 0.5][k], y = [0.32, 0.36, 0.62, 0.72, 0.74, 0.28, 0.5, 0.5][k]; c.wear(i, WEAR[(k * 2 + (k > 3 ? 1 : 0)) % 6]); return { prints: [{ ...face(c, i, k % 2 ? 0.7 : -0.7, 2.3, { roll: 0, look: add(c.head(i), [0, -0.42, 0]), fov: 42, hour: [7, 9, 12, 15, 17, 18.6, 19.6, 21.2][k] }), x: c.tall ? 0.5 + 0.5 * (x - 0.5) : x, y, turn: 0.32 * (hash(k * 3.7) - 0.5), size: k === 7 ? 0.74 : 0.56, tag: tag(kinds[i], [9, 14, 22, 31, 48, 77, 120, 260][k]) }] }; } },
  { name: 'mugs', bars: 1, hour: 18.8, cuts: cutup(35), cast: [{ id: 'A', boat: 'drift', wear: 'Swamp', at: BASIN, mode: 'fish' }, { id: 'B', boat: 'center', paint: 'seafoam', wear: 'Hunter Orange', at: BASIN, mode: 'fish' }, { id: 'T', wear: 'Terracotta', at: BASIN, mode: 'fish' }],
    play: (c) => { const i = c.k % 3; for (const n of [0, 1, 2]) fight(c, n, wet(c, n)); return { views: [[face(c, i, 1, 0.7), hero(c, i, -1), face(c, i, -1, 0.6, { roll: 0.2 }), hands(c, i, 1), hero(c, i, 1, { fov: 38 })][c.k % 5]] }; } },

  // ———— Sundown. The music stops, but for a heart. Whose, is not said.
  { name: 'gullet', bars: 2, hour: 19.5, cast: [{ id: 'T', wear: 'Terracotta', at: BASIN, mode: 'fish' }],
    play: (c) => { const f = c.put('largemouth', 'big', { at: c.on(0, [0, 0.55, mix(16, 11.5, ease(c.u))]), way: c.w[0].b.state.heading + PI, pitch: -0.5, size: 9, gape: 1 - 0.45 * c.m.yank, bare: true }); fight(c, 0, f.lip); return { views: [{ who: 0, at: f.from([0, -0.02, 0.36]), look: add(c.head(0), [0, -0.5, 0]), fov: 92, roll: 0.05 * Math.sin(c.b) }] }; } },
  { name: 'visitor', bars: 2, hour: 20.1, cast: [{ id: 'A', boat: 'jon', wear: 'Swamp', at: OPEN, mode: 'fish' }], ripple: { every: 2, by: 0, to: [-9, 6], size: 3 },
    play: (c) => { const up = ease(clamp(c.b / 5)); c.put('largemouth', 'big', { at: c.on(0, [-11, mix(-7, 0.6, up), 1]), way: c.w[0].b.state.heading + 0.5, pitch: -0.18, size: 26, gape: 0.12 }); Object.assign(c.w[0].state, { pitch: 0.55, lean: 0, bend: 0 }); c.w[0].end = c.on(0, [4, 0, 6]); return { views: [ride(c, 0, [mix(9, 5.5, ease(c.u)), 1.9, mix(14, 11, ease(c.u))], [-5, mix(2.6, 3.4, c.u), 2], { fov: 56, roll: -0.05 })] }; } },

  // ———— And off.
  { name: 'sleigh ride', bars: 2, hour: 19.2, crash: 1, cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: DEEP, mode: 'fish', speed: 12, glide: () => 12 }], leaps: [0, 1, 2, 3].map((n) => ({ kind: 'largemouth', n: 'big', size: 7, at: n * 2, long: 1.9, from: [-1.5, 13], to: [1.5, 19], high: 3.4, now: n ? 0 : 0.12 })), foam: true,
    play: (c) => { fight(c, 0, c.fish.find((f) => f.lip)?.lip ?? c.on(0, [0, 0, 16]), { pitch: 0.75 }); return { views: [c.b < 4 ? ride(c, 0, [mix(7, 5.5, c.u), 1.3, -5.5], [0.4, 2.5, 9], { fov: 66, roll: 0.10 }) : c.tall ? ride(c, 0, [-8, 2.6, 27], [0, 2.4, 11.6], { fov: 66, roll: -0.09 }) : ride(c, 0, [-15, 2.2, 13], [0, 2.0, 9.5], { fov: 56, roll: -0.09 })] }; }, shots: [4] },
  { name: 'wardrobe', bars: 1, hour: 18.4, cuts: cutup(42), cast: [{ id: 'A', boat: 'jon', wear: 'Swamp', at: BASIN, mode: 'fish' }, { id: 'B', boat: 'bass', wear: 'Bass Navy', at: BASIN, mode: 'fish' }, { id: 'T', wear: 'Terracotta', at: BASIN, mode: 'fish' }],
    play: (c) => { const i = c.k % 3; for (const n of [0, 1, 2]) { c.wear(n, WEAR[(c.k * 2 + n) % 6]); fight(c, n, wet(c, n, [2.5, 8])); } return { views: [hero(c, i, -1, { at: c.on(i, [-2.1, 0.9 + c.deck(i) * 0.5, c.stand(i) + 2.9]), fov: 48 })] }; } },
  { name: 'cranking', bars: 1, hour: 18.5, cast: [{ id: 'B', boat: 'bass', wear: 'Terracotta', at: BASIN, mode: 'fish' }],
    play: (c) => { fight(c, 0, wet(c, 0)); return { views: [hands(c, 0, 1, { fov: mix(34, 50, c.u), roll: mix(0.3, -0.1, c.u) })] }; } },
  { name: 'wheel', bars: 2, hour: 18.6, crash: 1, cast: [{ id: 'T', wear: 'Hunter Orange', at: DOCK, hold: 'largemouth' }],
    play: (c) => { const f = c.put('largemouth', 'big', { at: [0, 60, 0], way: PI / 2, size: 1, gape: c.m.gape, curl: 0.5 * c.m.tail }); return { views: [ride(c, 0, [0, 1.1, 6.6], [0, 1.45, 1.5], { fov: 46 })], effect: 'wheel', turn: c.b * 0.2 + 0.12 * c.m.haul, part: { who: 0, empty: true, cut: true, at: [0, 60.02, 1.75], look: [0, 60, 0], fov: 38 }, over: { ...ride(c, 0, [0, 1.1, 6.6], [0, 1.45, 1.5], { fov: 46 }), cut: true }, fish: f }; } },
  { name: 'all day', bars: 2, hour: 12, cast: [{ id: 'U', wear: 'Bubblegum', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }],
    play: (c) => c.panels([[7.2, [8.5, 1.5, 3], [0, 0.9, -2.5], 74], [12.5, [-6, 3.2, -13], [0, 0.6, -2], 70], [19.7, [9, 0.9, -1], [0, 1.3, -2], 72]].map(([hour, at, look, fov], i) => ({ ...ride(c, 0, at, look, { fov, hour }), late: i })), true) },

  // ———— Night.
  { name: 'moon', bars: 2, hour: 21.2, cast: [{ id: 'T', paint: 'midnight', wear: 'Witness Protection', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }],
    play: (c) => { const [x, y, z] = lightAt(21.2).way, l = Math.hypot(x, z), o = c.on(0, [0, 0, -2]), d = mix(20, 17, c.u), side = c.tall ? 0 : -5; return { views: [{ who: 0, at: [o[0] - (x / l) * d, 1.3, o[2] - (z / l) * d], look: [o[0] + (x / l) * 20 + (z / l) * side, 1.3 + (d + 20) * Math.min(0.3, 0.55 * (y / l)), o[2] + (z / l) * 20 - (x / l) * side], fov: 50 }] }; } },
  { name: 'whistle', bars: 1, hour: 21.6, cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: BASIN, mode: 'fish' }], say: [{ at: 0, long: 0.42, alert: 'Tweet!', x: 0.5, y: 0.87 }, { at: 0.6, long: 2.9, alert: 'TWEEEEEET!', x: 0.5, y: 0.87, big: 1.35, shiver: true }],
    play: (c) => { fight(c, 0, wet(c, 0), { pitch: 0.5 }); return { views: [face(c, 0, -1, mix(0.8, 0.62, c.u), { fov: 44, roll: -0.12 })] }; } },
  { name: 'heard', bars: 1, hour: 21.4, cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: BASIN, mode: 'fish' }], ripple: { every: 0.5, by: 0, to: [0, 0], size: 4.5 },
    play: (c) => { fight(c, 0, wet(c, 0), { pitch: 0.5 }); const r = mix(15, 4.5, ease(c.u)), h = c.w[0].b.state.heading; c.shadows([0, 1, 2].map((n) => { const a = n * 2.09 + 0.6 + c.u * 0.8, p = c.on(0, [Math.sin(a) * r, 0, Math.cos(a) * r]); return [p[0], p[2], h + a + PI, 6 + 2 * n]; })); return { views: [{ who: 0, at: c.on(0, [0, 30, 0]), look: c.on(0, [0, 0, 0.01]), fov: 46, roll: 0.7 * c.u }] }; } },
  // ———— Everybody.
  { name: 'everybody', bars: 1, hour: 19, crash: 1, cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: BASIN, mode: 'fish' }],
    leaps: ['largemouth', 'pike', 'walleye', 'smallmouth', 'trout', 'catfish', 'carp', 'spotted', 'goldfish', 'bluegill'].map((kind, n) => { const a = -1.25 + n * 0.28, r = 5.6 + 1.6 * (n % 3); return { kind, n: 7, size: kind === 'goldfish' ? 3 : [1.6, 1.9, 1.3, 1.2][n % 4], at: 0, long: 3.1 + 0.3 * (n % 4), from: [Math.sin(a) * r - 0.9, 1.5 + Math.cos(a) * r], to: [Math.sin(a) * r + 0.9, 1.5 + Math.cos(a) * r + 0.6], high: 2.0 + 1.0 * hash(n), now: 0.1 + 0.2 * hash(n + 9) }; }),
    play: (c) => { fight(c, 0, c.fish[4].lip ?? c.on(0, [0, 0, 7]), { pitch: 1.0 }); return { views: [ride(c, 0, [mix(-1.5, 0.5, c.u), 0.9, 11.6], [0, 1.9, 3], { fov: 60, roll: -0.06 })] }; } },
  { name: 'more of it', bars: 1, hour: 18.9, cuts: cutup(53), cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: BASIN, mode: 'fish' }, { id: 'U', wear: 'Terracotta', at: BASIN, mode: 'fish' }, { id: 'T', paint: 'midnight', wear: 'Bubblegum', at: BASIN, mode: 'fish' }], leaps: [{ kind: 'largemouth', n: 'big', size: 2.6, at: 1, long: 2.6, from: [-3, 7], to: [3, 7.4], high: 2.2 }],
    play: (c) => { const i = c.k % 3; for (const n of [0, 1, 2]) fight(c, n, c.fish[0].lip ?? wet(c, n)); return { views: [[hands(c, i, -1), ride(c, i, [0.4, 0.4, 11.5], [0, 1.6, 6], { fov: 58, roll: 0.14 }), hero(c, i, 1), ride(c, i, [-7, 2.5, 7], [0, 1.2, 6], { fov: 50, roll: -0.12 }), face(c, i, 1, 0.64)][c.k % 5]] }; } },
  { name: 'tunnel', bars: 2, hour: 18.7, cast: [{ id: 'U', wear: 'Hunter Orange', at: OPEN, mode: 'troll', speed: 2.2, throttle: 0.2, glide: () => 2.4 }],
    play: (c) => ({ views: [ride(c, 0, [Math.sin(c.b * 0.35 + 0.4) * 11, 3.2, Math.cos(c.b * 0.35 + 0.4) * 11], [0, 0.8, 0], { fov: 44 })], effect: 'tunnel', count: c.b }) },
  { name: 'regatta', bars: 2, hour: 18.3, together: true, cast: [{ id: 'B', boat: 'bass', wear: 'Bass Navy', at: [60, -84, -PI / 2], mode: 'helm', speed: 15, throttle: 1, glide: () => 15 }, { id: 'U', wear: 'Bubblegum', at: [59, -78.5, -PI / 2], mode: 'helm', speed: 15, throttle: 1, glide: (b) => 15 + 0.6 * Math.sin(b) }, { id: 'T', paint: 'midnight', wear: 'Hunter Orange', at: [62, -89.5, -PI / 2], mode: 'helm', speed: 15, throttle: 1, glide: (b) => 15 - 0.5 * Math.sin(b * 1.2) }],
    play: (c) => ({ views: [c.b < 4 ? ride(c, 0, [mix(3, -2, c.u * 2), 1.1, 12.5], [0, 1.0, 0], { fov: 56, all: true, roll: 0.05 }) : ride(c, 0, [11, 3.4, mix(-7, 2, c.u * 2 - 1)], [-1, 0.6, 0.5], { fov: 52, all: true, roll: -0.08 })] }), shots: [4] },

  // ———— Then it goes quiet, and something has been going round.
  { name: 'circled', bars: 2, hour: 20.4, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: BASIN, mode: 'fish' }], ripple: { every: 2, by: 0, to: [0, 0], size: 2 },
    play: (c) => {
      Object.assign(c.w[0].state, { pitch: 0.4, lean: 0, bend: 0 }); c.w[0].end = c.on(0, [1, 0, 5]);
      const a = c.b * 0.95, r = mix(13, 5, ease(clamp(c.b / 6))), h = c.w[0].b.state.heading, p = c.on(0, [Math.sin(a) * r, 0, Math.cos(a) * r]), rise = clamp((c.b - 6.2) / 1.8);
      c.shadows([c.b < 6.6 ? [p[0], p[2], h + a + PI / 2, 20 * (1 - 0.6 * clamp((c.b - 6) / 0.6))] : null]);
      if (rise > 0) c.put('largemouth', 'big', { at: c.on(0, [0, mix(-24, -17.0, rise * rise), 0]), way: h, pitch: -PI / 2, size: 46, gape: 1 - 0.55 * clamp((c.b - 7.75) / 0.25) });
      return { views: [{ who: 0, at: c.on(0, [0, mix(34, 17, ease(c.u)), 0]), look: c.on(0, [0, 0, 0.01]), fov: 48, roll: 0.25 * c.u }] }; } },
  { name: 'nothing', bars: 2, hour: 20.9, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: BASIN, mode: 'fish' }], splash: [{ at: 0, by: 0, to: [0, 0], size: 5 }, { at: POP - 240, by: 0, to: [0, 0], size: 0.7 }],
    play: (c) => { const up = c.b < 5 ? -1 : 0.10 + 0.16 * Math.exp(-(c.b - 5) * 2.4) * Math.cos((c.b - 5) * 9); c.lure(0, c.on(0, [0, up, 0])); return { views: [{ ...ride(c, 0, [0.5, mix(1.5, 0.42, ease(clamp(c.u * 1.6))), mix(5, 1.7, ease(clamp(c.u * 1.6)))], [0, mix(0.35, 0.12, c.u), 0], { fov: 46 }), empty: true }] }; } },
  { name: 'allegedly', bars: 2, hour: 6.1, cast: [{ id: 'A', boat: 'canoe', wear: 'Bass Navy', at: NORTH, hold: 'goldfish' }], say: [{ at: 1.6, long: 5.4, bubble: 'He was THIS big.\nAllegedly.', by: 0 }],
    play: (c) => { const k = ease(clamp((c.b - 4) / 4)); return { views: [ride(c, 0, [mix(0.7, 5, k), mix(1.15, 2.6, k), mix(3.6, 19, k)], [mix(0, -2.5, k), mix(0.95, 2.4, k), 0.4], { fov: 42 })], fade: clamp((c.b - 7) / 0.95) }; } },
];
let bar = 0;
for (const s of REEL) { s.bar = bar; s.from = bar * 4; bar += s.bars; s.to = bar * 4; }
export const LONG = bar;
export const sceneAt = (beat) => { let i = REEL.length - 1; while (i > 0 && REEL[i].from > beat + 1e-6) i--; return i; };

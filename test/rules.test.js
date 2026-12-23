import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appetite, createWork, lookRate, takes, whoLooks } from '../src/bites.js';
import { RIVALS, SPECIES, WORK, clock, pounds, rivalWeight } from '../src/catalog.js';
import { createFight } from '../src/fight.js';
import { BRIDGE, OPEN_WATER, PLACES, START, aground, ground, inside, placeAt } from '../src/lake.js';
import { PAD_ACTS, nextBox, padAxes } from '../src/pad.js';
import { SNAG, TOW, paceFit, runDepth, strikeRate } from '../src/trolling.js';
import { createSolids, fromHull } from '../src/solids.js';
import { random } from '../src/util.js';

test('every place is in the water, deep enough to fish, and has fish that exist', () => {
  for (const p of [...PLACES, OPEN_WATER]) for (const kind of Object.keys(p.fish)) assert.ok(SPECIES[kind], `${p.id}: ${kind}`);
  for (const p of PLACES) {
    let wet = 0, all = 0;
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [0.2, 0.5, 0.8]) { all++; if (!aground(p.x + Math.cos(a) * r * p.r, p.z + Math.sin(a) * r * p.r)) wet++; }
    assert.ok(wet / all > 0.35, `${p.name}: ${wet} of ${all}`);
    assert.equal(placeAt(p.x, p.z).id, p.id);
  }
  assert.ok(!aground(START.x, START.z));
});

test('a boat can get from the dock to every place, under the bridge too', () => {
  const STEP = 3, key = (i, j) => i * 1000 + j, seen = new Set([key(5, Math.round(START.z / STEP))]), todo = [[5, Math.round(START.z / STEP)]];
  while (todo.length) { const [i, j] = todo.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (seen.has(k) || aground((i + a) * STEP, (j + b) * STEP, 0.6)) continue; seen.add(k); todo.push([i + a, j + b]); } }
  const reached = (x, z, r) => { for (const k of seen) { const j = ((k % 1000) + 1500) % 1000 - 500, i = (k - j) / 1000; if (Math.hypot(i * STEP - x, j * STEP - z) < r) return true; } return false; };
  for (const p of PLACES) assert.ok(reached(p.x, p.z, p.r * 0.6), p.name);
  assert.ok(reached(BRIDGE.x, BRIDGE.z, 10) && reached(BRIDGE.x, BRIDGE.z - 16, 12), 'both sides of the bridge');
});

test('the land rises from the shore and the lake deepens from it', () => {
  assert.ok(inside(0, 0) > 0 && inside(320, 250) < 0);
  assert.ok(ground(-20, -70) < -6 && ground(-72, 22) > -3, 'a basin, and a reef');
  for (let i = 0; i < 400; i++) assert.ok(Number.isFinite(ground(Math.sin(i) * 320, Math.cos(i * 1.7) * 250)));
});

test('worked right, a lure is looked at; worked wrong, less', () => {
  const go = (lure, f) => { const w = createWork(lure); for (let t = 0; t < 8; t += 0.05) w.step(0.05, f(t)); return w.score(); };
  const every = (s) => (t) => ({ twitch: Math.floor(t / s) !== Math.floor((t - 0.05) / s) }), wind = () => ({ reel: 1 }), wait = () => ({});
  assert.ok(go('crankbait', wind) > 0.9 && go('crankbait', wait) < 0.2);
  assert.ok(go('popper', every(1)) > 0.7 && go('popper', wind) < 0.3 && go('popper', wait) < 0.2);
  assert.ok(go('worm', every(1.5)) > 0.6 && go('worm', wind) < 0.3);
  assert.ok(go('bobber', wait) > 0.9 && go('bobber', wind) < 0.4);
  assert.deepEqual(Object.keys(WORK).sort(), ['bobber', 'crankbait', 'fly', 'frog', 'jerkbait', 'jig', 'popper', 'spinnerbait', 'worm']);
});

test('they feed at dawn and dusk, and catfish live under the bridge', () => {
  assert.ok(appetite(6.5) > appetite(12) && appetite(19) > appetite(12));
  const bridge = PLACES.find((p) => p.id === 'bridge'), chance = random(4), seen = {};
  for (let i = 0; i < 600; i++) { const f = whoLooks({ place: bridge, lure: 'bobber', depth: 2, hour: 9, chance }); seen[f.kind] = (seen[f.kind] ?? 0) + 1; const [lo, , hi] = SPECIES[f.kind].size; assert.ok(f.length >= lo && f.length <= hi); }
  assert.ok(seen.catfish > 200);
  assert.ok(lookRate({ place: bridge, score: 1, hour: 9 }) > lookRate({ place: bridge, score: 0, hour: 9 }) * 3);
  assert.ok(takes({ kind: 'trout', lure: 'fly', score: 1 }) > takes({ kind: 'trout', lure: 'frog', score: 0.2 }));
});

/** Fights `n` fish with `hands` and says what share of them end how. */
function record(kind, lb, hands, n = 120) {
  const out = { landed: 0, snapped: 0, threw: 0, null: 0, time: 0 };
  for (let i = 0; i < n; i++) { const f = createFight({ kind, pounds: lb, out: 16, chance: random(i + 1) }); let end = null; while (!end && f.time < 150) end = f.step(1 / 30, hands(f)); out[end] += 1 / n; out.time += f.time / n; }
  return out;
}
const good = (f) => ({ reel: f.act === 'jump' || f.tension > 0.86 ? 0 : 1, lean: -f.way }), brute = () => ({ reel: 1 }), idle = () => ({});
test('a good angler lands them, a brute breaks big ones off, and nobody lands one by doing nothing', () => {
  for (const [kind, lb] of [['bluegill', 0.4], ['largemouth', 3], ['largemouth', 9], ['pike', 14], ['catfish', 20]]) {
    const r = record(kind, lb, good);
    assert.ok(r.landed > 0.85, `${kind} ${lb}: ${JSON.stringify(r)}`);
    assert.ok(r.time > 3 && r.time < 75, `${kind} ${lb} takes ${r.time.toFixed(1)} s`);
    assert.equal(record(kind, lb, idle).landed, 0);
  }
  assert.ok(record('bluegill', 0.4, brute).landed > 0.95, 'little ones can be hauled in');
  assert.ok(record('pike', 14, brute).snapped > 0.7);
});

test('rivals only ever gain, and finish with what they finish with', () => {
  for (let i = 0; i < RIVALS.length; i++) { let was = 0; for (let t = 0; t <= 1.0001; t += 0.05) { const w = rivalWeight(i, t); assert.ok(w >= was); was = w; } assert.ok(was > 0 && was <= RIVALS[i].most); }
  assert.equal(pounds(0.5), '8 oz'); assert.equal(pounds(3.25), '3 lb 4 oz'); assert.equal(pounds(1.999), '2 lb 0 oz');
  assert.equal(clock(0), '12:00 AM'); assert.equal(clock(13.5), '1:30 PM');
});

const CRANK = { kind: 'crank', depth: 1.8 };
test('a towed lure runs deeper with more line out, and deeper the slower it goes', () => {
  for (let out = TOW.out[0]; out < TOW.out[1]; out += 4) assert.ok(runDepth(CRANK, out + 4, 2) > runDepth(CRANK, out, 2));
  assert.ok(runDepth(CRANK, 30, 1.5) > runDepth(CRANK, 30, 3) + 1);
  assert.ok(runDepth(CRANK, TOW.out[1], 1.5) > 8 && runDepth(CRANK, TOW.out[0], 3) < 3, 'from the top of the lake to the bottom of the basin');
  assert.equal(runDepth({ kind: 'top', depth: 0 }, 40, 2), 0);
  assert.ok(SNAG > 1);
});
test('strikes come at the right depth and speed, and in a turn', () => {
  const place = PLACES.find((p) => p.id === 'deep'), at = (o) => strikeRate({ place, lure: 'crankbait', depth: 5, mph: 2, hour: 9, ...o });
  assert.ok(at({}) > at({ depth: 0 }) * 2.5 && at({}) > at({ mph: 5 }) * 2.5);
  assert.ok(at({ change: 1 }) > at({}) * 1.8);
  assert.equal(at({ mph: 0 }), 0);
  assert.ok(1 / (at({}) * 4) > 4 && 1 / (at({}) * 4) < 25, `four lines wait ${(1 / (at({}) * 4)).toFixed(0)} s`);
  for (const [kind, { pace }] of Object.entries(SPECIES)) { assert.ok(pace[0] >= TOW.mph[0] && pace[1] <= TOW.mph[1], kind); assert.equal(paceFit(kind, (pace[0] + pace[1]) / 2), 1); }
});

const pad = ({ left = [0, 0], right = [0, 0], ...values } = {}) => ({ left, right, value: (n) => values[n] ?? 0 });
test('a controller steers, throttles and winds by how far it is pushed', () => {
  assert.equal(padAxes(pad({ left: [1, 0] }), 'drive').x, -1, 'right on the stick is to starboard');
  assert.equal(padAxes(pad({ rt: 0.6, left: [0.5, 0.4] }), 'drive').y, 0.6); assert.equal(padAxes(pad({ lt: 1 }), 'drive').y, -1);
  assert.equal(padAxes(pad({ left: [0, 1] }), 'drive').y, 1, 'or by the stick alone');
  const half = padAxes(pad({ rt: 0.5 }), 'fight').reel; assert.ok(half > 0.3 && half < 0.7); assert.equal(padAxes(pad({ rt: 1 }), 'fight').reel, 1); assert.equal(padAxes(pad({ rt: 1 }), 'drive').reel, 0);
  assert.deepEqual(padAxes(pad({ right: [1, 0] }), 'fish'), { x: -1, y: 0, look: [0, 0], reel: 0 }, 'the right stick aims too, with a rod in hand');
  for (const mode of ['drive', 'troll', 'fish', 'fight', 'land', 'menu']) assert.equal(PAD_ACTS[mode].start, 'menu', mode);
});
test('a controller goes from button to button the way it is pushed', () => {
  // Two rows of three, a wide one under them.
  const at = (x, y, w = 80) => ({ x, y, w, h: 30 }), all = [at(0, 0), at(100, 0), at(200, 0), at(0, 40), at(100, 40), at(200, 40), at(0, 80, 280)];
  assert.equal(nextBox(all, 0, [1, 0]), 1); assert.equal(nextBox(all, 2, [1, 0]), -1); assert.equal(nextBox(all, 1, [0, 1]), 4); assert.equal(nextBox(all, 4, [0, 1]), 6); assert.equal(nextBox(all, 4, [-1, 0]), 3); assert.equal(nextBox(all, 0, [0, -1]), -1);
  const seen = new Set([0]), todo = [0]; while (todo.length) { const i = todo.pop(); for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = nextBox(all, i, d); if (n >= 0 && !seen.has(n)) { seen.add(n); todo.push(n); } } }
  assert.equal(seen.size, all.length);
});

test('a boat is stopped by what is solid, slides off it, and the camera stays out of it', () => {
  const info = { length: 6, beam: 2.4 }, post = { x: 0, z: 10, r: 0.4, y0: -3, y1: 6 }, block = { x: 30, z: 10, w: 1.2, d: 2.8, turn: 0.3, y0: -3, y1: 6 }, S = createSolids([post, block]);
  for (const x of [0, 0.7, 30, 31.5]) for (const heading of [0, 0.3]) {
    const b = { x, z: 0, heading, speed: 9, slide: 0 };
    let hit = 0;
    for (let i = 0; i < 200; i++) { b.speed += (9 - b.speed) * 0.02; b.x += Math.sin(b.heading) * b.speed / 60; b.z += Math.cos(b.heading) * b.speed / 60; hit = Math.max(hit, S.shove(b, info)); const o = x < 10 ? post : block; if (o.r) assert.ok(fromHull(b, info, o.x, o.z) > o.r - 0.03); }
    if (x === 0 && !heading) assert.ok(hit > 5 && b.z < 8);
    assert.equal(S.shove({ ...b }, info), 0, 'it has come to rest outside');
  }
  assert.ok(S.near(0, 12, 2) && !S.near(0, 20, 2));
  assert.equal(S.reach([10, 2, 0], [10, 3, 9]), 1);
  const t = S.reach([30, 2, 0], [30, 3, 12]); assert.ok(t * 12 < 7.5 && t * 12 > 5, `stops before the block, ${t}`);
  assert.equal(S.reach([30, 8, 0], [30, 9, 12]), 1, 'over the top of it is clear');
});

/** The land round the lake and everything standing on it or in it, built once, in the colors of an early fall. */
import { TYPEFACES } from 'madness-engine/models/typefaces';
import { BOX, BRIDGE, PLACES, REACH, ground, inside } from './lake.js';
import { Mass } from './mass.js';
import { createSolids, fromHull } from './solids.js';
import { clamp, fbm, hash, lerp, noise, random, smooth } from './util.js';

const place = (id) => PLACES.find((p) => p.id === id);
/** The map the water reads: a texel every METERS_X by METERS_Z of the lake. */
export const MAP = Object.freeze({ w: 512, h: 404 });

export function buildScenery(GFX) {
  const group = new GFX.Group(), rnd = random(20);
  group.name = 'lake';
  const paint = new GFX.MeshStandardMaterial({ name: 'scenery', color: new GFX.Color('#ffffff'), roughness: 1, vertexColors: true });
  const both = new GFX.MeshStandardMaterial({ name: 'leaves', color: new GFX.Color('#ffffff'), roughness: 1, vertexColors: true, side: GFX.DoubleSide });
  const plain = [], lined = [];
  // What is solid, for the boat and the camera; and what gives way to a boat, each a run of points in a mass.
  const solid = [], soft = [];
  const post = (x, z, r, y0, y1) => solid.push({ x, z, r, y0, y1 }), block = (x, z, w, d, y0, y1, turn = 0) => solid.push({ x, z, w: w / 2, d: d / 2, y0, y1, turn });

  // ———— the ground, in tiles
  const STEP = 3.4, TILE = 24, nx = Math.ceil((2 * REACH.x) / STEP), nz = Math.ceil((2 * REACH.z) / STEP), col = new Mass(GFX);
  const sand = col.rgb('#d9bd84'), mud = col.rgb('#8b7a55'), weed = col.rgb('#5d6b3c'), deep = col.rgb('#2f4a4a'), grass = col.rgb('#9aa648'), meadow = col.rgb('#c4ab4e'), forest = col.rgb('#7a7a3a'), leaf = col.rgb('#b9773a');
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t)));
  for (let tz = 0; tz < nz; tz += TILE) for (let tx = 0; tx < nx; tx += TILE) {
    const m = new Mass(GFX), w = Math.min(TILE, nx - tx), h = Math.min(TILE, nz - tz);
    let top = -9;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const x = -REACH.x + (tx + i) * STEP, z = -REACH.z + (tz + j) * STEP, y = ground(x, z), e = 1.2;
      const n = [ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)], l = Math.hypot(...n), f = fbm(x * 0.04, z * 0.04);
      let c = y < 0 ? mix(mix(sand, mud, -y / 0.8), mix(weed, deep, smooth(1.5, 6, -y)), smooth(0.5, 2, -y)) : mix(sand, mix(mix(grass, meadow, smooth(0.42, 0.62, f)), mix(forest, leaf, smooth(0.5, 0.7, noise(x * 0.11, z * 0.11))), smooth(1.6, 4.5, y)), smooth(0.25, 0.75, y + (f - 0.5) * 0.5));
      m.point([x, y, z], n.map((v) => v / l), c);
      top = Math.max(top, y);
      if (i < w && j < h) { const o = j * (w + 1) + i; m.i.push(o, o + w + 1, o + 1, o + 1, o + w + 1, o + w + 2); }
    }
    if (top > -4) plain.push(m.mesh(paint, 'ground'));
  }

  // ———— trees: pines, broadleaves turning, birches; in tiles of their own
  const tiles = new Map(), tile = (x, z) => { const k = `${Math.floor(x / 90)},${Math.floor(z / 90)}`; if (!tiles.has(k)) tiles.set(k, new Mass(GFX)); return tiles.get(k); };
  const PINE = ['#2f5a3e', '#3a6a44', '#28503f', '#47754a'], FALL = [['#8a9a35', '#c2c04a'], ['#c27a24', '#efb23c'], ['#b0461f', '#e8743a'], ['#6f8a3a', '#a3b552'], ['#d29a26', '#f6d256'], ['#8f2f28', '#d2503c']];
  function pine(x, z, k = 1) {
    const y = ground(x, z) - 0.2, m = tile(x, z), tall = (8 + 7 * rnd()) * k, c = PINE[Math.floor(rnd() * PINE.length)], dark = '#1f4034', tw = rnd() * 6, tiers = 4;
    m.turn([x, y, z], [[0.24 * k, 0, '#6b4a2e'], [0.16 * k, tall * 0.35, '#6b4a2e']], { sides: 5, cap: false });
    for (let i = 0; i < tiers; i++) { const t = i / tiers, y0 = tall * lerp(0.16, 0.74, t), r = lerp(2.5, 0.9, t) * k * (0.85 + 0.3 * rnd()), jag = rnd() * 9; m.turn([x, y, z], [[r * 0.2, y0 + 0.4 * k, dark], [r, y0, c], [r * 0.45, y0 + tall * 0.15, c], [0.04, y0 + tall * 0.29, c]], { sides: 9, twist: tw + i, cap: false, out: (j, q) => (q === 1 ? 0.78 + 0.32 * ((j % 2) + 0.4 * Math.sin(j * 3 + jag)) : 1) }); }
    post(x, z, 0.3 * k, y, y + tall); post(x, z, 1.8 * k, y + tall * 0.16, y + tall * 0.6); post(x, z, 1.0 * k, y + tall * 0.6, y + tall);
  }
  function broad(x, z, k = 1, tone = null) {
    const y = ground(x, z) - 0.2, m = tile(x, z), tall = (6 + 4.5 * rnd()) * k, [lo, hi] = FALL[tone ?? Math.floor(rnd() * FALL.length)], lean = [(rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12];
    m.turn([x, y, z], [[0.32 * k, 0, '#6e5238'], [0.2 * k, tall * 0.3, '#6e5238'], [0.13 * k, tall * 0.62, '#6e5238']], { sides: 5, lean, cap: false });
    const n = 3 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rnd(), r = i ? 1.15 * k : 0, s = (i ? 1.45 : 1.95) * k * (0.85 + 0.35 * rnd()), q = rnd() * 40; m.lump([x + lean[0] * tall + Math.cos(a) * r, y + tall * (i ? 0.60 + 0.14 * rnd() : 0.80), z + lean[1] * tall + Math.sin(a) * r], [s, s * 0.82, s], lo, hi, { sides: 13, rows: 8, rough: (dx, dy, dz) => 0.80 + 0.22 * noise(dx * 2.2 + q, dz * 2.2 + dy * 2.6) + 0.20 * noise(dx * 6 + q, dz * 6 + dy * 7) }); }
    post(x, z, 0.35 * k, y, y + tall * 0.6); post(x + lean[0] * tall * 0.7, z + lean[1] * tall * 0.7, 2.4 * k, y + tall * 0.66 - 1.2 * k, y + tall * 0.8 + 1.6 * k);
  }
  function birch(x, z) {
    const y = ground(x, z) - 0.2, m = tile(x, z), tall = 7 + 4 * rnd(), lean = [(rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.2], rings = [];
    for (let i = 0; i <= 8; i++) rings.push([0.13 - i * 0.009, (tall * i) / 8, i % 3 === 1 ? '#4a4540' : '#efe8d8']);
    m.turn([x, y, z], rings, { sides: 5, lean });
    for (let i = 0; i < 4; i++) { const h = tall * (0.55 + i * 0.13), a = rnd() * 6; m.lump([x + lean[0] * h + Math.cos(a) * 0.5, y + h, z + lean[1] * h + Math.sin(a) * 0.5], [1.1, 0.85, 1.1], '#d6a42c', '#f8dc62', { sides: 11, rows: 7, rough: (dx, dy, dz) => 0.78 + 0.42 * noise(dx * 4 + i * 7 + 20, dz * 4 + dy * 5 + 20) }); }
    post(x, z, 0.2, y, y + tall); post(x + lean[0] * tall * 0.75, z + lean[1] * tall * 0.75, 1.5, y + tall * 0.5, y + tall);
  }
  const clear = (x, z) => Math.hypot(x - 8, z - 168) < 24 || Math.hypot(x - 262, z - 78) < 40 || Math.hypot(x - 128, z + 112) < 13 || (Math.abs((x - BRIDGE.x) * Math.sin(-BRIDGE.turn) + (z - BRIDGE.z) * Math.cos(BRIDGE.turn)) < 7);
  let planted = 0;
  for (let i = 0; i < 9000 && planted < 1500; i++) {
    const x = (rnd() * 2 - 1) * (REACH.x - 6), z = (rnd() * 2 - 1) * (REACH.z - 6), s = inside(x, z);
    if (s > -3.2 || s < -105 || clear(x, z)) continue;
    // Thick by the water where it is seen, thin further back.
    const f = noise(x * 0.03 + 40, z * 0.03);
    if (rnd() > lerp(0.95, 0.35, smooth(10, 70, -s)) * smooth(0.18, 0.42, f + 0.12)) continue;
    planted++;
    const kind = noise(x * 0.022 + 9, z * 0.022 + 80) + (rnd() - 0.5) * 0.35;
    if (kind < 0.46) pine(x, z, 0.85 + 0.4 * rnd()); else if (kind > 0.80 || rnd() < 0.07) birch(x, z); else broad(x, z, 0.8 + 0.5 * rnd());
  }

  // ———— the shore: reeds and cattails, rocks, fallen logs
  const reeds = new Map(), clump = (x, z) => { const k = `${Math.floor(x / 90)},${Math.floor(z / 90)}`; if (!reeds.has(k)) reeds.set(k, new Mass(GFX)); return reeds.get(k); };
  for (let i = 0, n = 0; i < 9000 && n < 620; i++) {
    const x = (rnd() * 2 - 1) * 290, z = (rnd() * 2 - 1) * 235, s = inside(x, z);
    if (s < -0.5 || s > 6 || noise(x * 0.06 + 3, z * 0.06) < 0.52 || Math.hypot(x - 8, z - 146) < 16) continue;
    n++;
    const m = clump(x, z), y = Math.max(-0.7, ground(x, z)) - 0.05, first = m.count;
    for (let b = 0; b < 9; b++) { const a = rnd() * 6.28, r = rnd() * 0.6, tall = 1.0 + 0.9 * rnd() - y; m.blade([x + Math.cos(a) * r, y, z + Math.sin(a) * r], tall, 0.05, [Math.cos(a) * 0.35 * rnd(), Math.sin(a) * 0.35 * rnd()], '#6f7f35', rnd() < 0.5 ? '#c9b354' : '#93a144'); }
    if (rnd() < 0.55) for (let b = 0; b < 2; b++) { const px = x + (rnd() - 0.5) * 0.8, pz = z + (rnd() - 0.5) * 0.8, h = 1.5 + 0.5 * rnd(); m.stick([px, y, pz], [px, h, pz], 0.012, '#8a7a3e', 0.010, 4); m.turn([px, h - 0.05, pz], [[0.012, 0, '#6a3b1c'], [0.034, 0.03, '#6a3b1c'], [0.034, 0.21, '#7a4522'], [0.008, 0.25, '#7a4522']], { sides: 6 }); }
    soft.push({ x, z, r: 0.8, room: 0.7, sink: 2.7, mass: m, first, count: m.count - first });
  }
  const rock = (x, z, r, y = ground(x, z), c = ['#6f6a68', '#a59f96']) => { const q = rnd() * 50, size = [r * (0.9 + 0.4 * rnd()), r * (0.55 + 0.25 * rnd()), r * (0.9 + 0.4 * rnd())], mid = y + r * 0.15, cut = clamp((-0.15 - mid) / size[1], 0, 1); if (cut < 1) post(x, z, (size[0] + size[2]) * 0.48 * Math.sqrt(1 - cut * cut), mid - size[1], mid + size[1]); tile(x, z).lump([x, mid, z], size, ...c, { sides: 8, rows: 5, rough: (dx, dy, dz) => 0.72 + 0.5 * noise(dx * 1.7 + q, dz * 1.7 + dy * 2 + q) }); };
  for (let i = 0, n = 0; i < 5000 && n < 150; i++) { const x = (rnd() * 2 - 1) * 290, z = (rnd() * 2 - 1) * 235, s = inside(x, z); if (Math.abs(s) > 3 || noise(x * 0.05 + 70, z * 0.05) < 0.55 || Math.hypot(x - 8, z - 146) < 14) continue; n++; rock(x, z, 0.4 + 0.9 * rnd()); }
  const point = place('point');
  for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, r = 7 + 12 * Math.sqrt(rnd()), x = point.x + 2 + Math.cos(a) * r, z = point.z - 12 + Math.sin(a) * r; if (Math.abs(inside(x, z)) < 6) rock(x, z, 0.6 + 1.3 * rnd()); }
  const reef = place('reef');
  for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = 12 * Math.sqrt(rnd()); rock(reef.x + Math.cos(a) * r, reef.z + Math.sin(a) * r, 0.7 + 0.8 * rnd(), -1.35 + 0.75 * rnd()); }
  rock(reef.x + 1, reef.z - 2, 2.2, -0.75);

  // ———— Open Weights Bay: lily pads and their flowers
  const pads = place('pads'), lily = new Mass(GFX);
  for (let i = 0, n = 0; i < 3000 && n < 430; i++) {
    const a = rnd() * 6.28, r = 50 * Math.sqrt(rnd()), x = pads.x - 8 + Math.cos(a) * r, z = pads.z + Math.sin(a) * r;
    if (inside(x, z) < 1.5 || noise(x * 0.1 + 4, z * 0.1) < 0.46) continue;
    n++;
    const k = 0.24 + 0.24 * rnd(), t = rnd() * 6.28, edge = [], first = lily.count;
    for (let q = 0; q < 12; q++) edge.push([x + Math.cos(t + 0.28 + q * 0.52) * k, z + Math.sin(t + 0.28 + q * 0.52) * k]);
    edge.push([x + Math.cos(t) * k * 0.15, z + Math.sin(t) * k * 0.15]);
    lily.flat(0.028 + 0.012 * rnd(), edge, rnd() < 0.2 ? '#b9a03e' : '#6d9a45', rnd() < 0.3 ? '#a5642e' : '#4c7d3c');
    if (rnd() < 0.10) { for (let q = 0; q < 8; q++) { const b = (q / 8) * 6.28; lily.blade([x + Math.cos(b) * 0.02, 0.05, z + Math.sin(b) * 0.02], 0.15, 0.09, [Math.cos(b) * 0.13, Math.sin(b) * 0.13], '#e98aa8', '#fdf1ee'); } lily.lump([x, 0.09, z], [0.03, 0.03, 0.03], '#f0b429', '#f7d158', { sides: 6, rows: 3 }); }
    soft.push({ x, z, r: k, room: 0.25, sink: 1.4, mass: lily, first, count: lily.count - first });
  }

  // ———— Deprecated Timber: what is left standing of a drowned wood
  const st = place('stumps');
  for (let i = 0, n = 0; i < 900 && n < 62; i++) {
    const a = rnd() * 6.28, r = 42 * Math.sqrt(rnd()), x = st.x + Math.cos(a) * r, z = st.z + Math.sin(a) * r;
    if (inside(x, z) < 3) continue;
    n++;
    const m = tile(x, z), y = ground(x, z), tall = rnd() < 0.35 ? 0.5 + rnd() : 2.5 + 5 * rnd(), lean = [(rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22], w = 0.16 + 0.22 * rnd();
    m.turn([x, y, z], [[w * 1.7, 0, '#6b6257'], [w, 0.8, '#7d7468'], [w * 0.75, (tall - y) * 0.7, '#8d8578'], [w * 0.35, tall - y, '#a39b8c']], { sides: 6, lean });
    if (tall > 2.4) for (let b = 0; b < 3; b++) { const h = (tall - y) * (0.5 + 0.16 * b), t = rnd() * 6.28, l = 0.6 + 1.1 * rnd(), p = [x + lean[0] * h, y + h, z + lean[1] * h]; m.stick(p, [p[0] + Math.cos(t) * l, p[1] + l * 0.6, p[2] + Math.sin(t) * l], w * 0.3, '#8d8578', 0.02, 4); }
    post(x - lean[0] * y, z - lean[1] * y, w * 1.05, y, tall);
  }

  // ———— the dock, the cabin, the shop's sign
  const built = new Mass(GFX);
  const planks = (x, z, w, l, y = 0.62) => { for (let i = 0; i < l / 0.32; i++) built.box([x, y + 0.012 * Math.sin(i * 7), z + i * 0.32], [w + 0.08 * Math.sin(i * 5), 0.07, 0.29], i % 3 ? '#c49a63' : '#b08550'); for (let i = 0; i <= l / 3; i++) for (const s of [-1, 1]) built.turn([x + s * w * 0.48, -3, z + i * 3], [[0.13, 0, '#7b5c3c'], [0.12, y + 3.35, '#8f6d48']], { sides: 7 }); };
  planks(8, 137, 2.4, 22); planks(3, 137, 7.6, 2.2, 0.62);
  block(8, 147.9, 2.7, 22.3, -3, 1.0); block(3, 138, 7.7, 2.4, -3, 1.0); post(9.3, 138.4, 0.36, 0.2, 0.5); post(9.3, 143, 0.36, 0.2, 0.5); post(6.9, 138, 0.06, 0.6, 3.3);
  // (Tires, a lamp, a bucket, a crate of minnows.)
  for (const [x, z] of [[9.3, 138.4], [9.3, 143]]) built.turn([x, 0.2, z], [[0.30, 0, '#26262a'], [0.36, 0.08, '#2e2e33'], [0.36, 0.2, '#2e2e33'], [0.30, 0.28, '#26262a']], { sides: 10, cap: false });
  built.stick([6.9, 0.6, 138], [6.9, 3.2, 138], 0.06, '#40505c'); built.stick([6.9, 3.2, 138], [7.6, 3.3, 138], 0.045, '#40505c'); built.turn([7.6, 2.98, 138], [[0.2, 0, '#f7dc7a'], [0.16, 0.2, '#f7dc7a'], [0.22, 0.22, '#40505c'], [0.05, 0.36, '#40505c']], { sides: 8 });
  built.box([7.2, 0.86, 143.5], [0.7, 0.45, 0.5], '#d2503c', 0.2); built.turn([7.1, 0.65, 146], [[0.14, 0, '#5b8fb0'], [0.19, 0.34, '#6ea2c2']], { sides: 9 });
  const gy = ground(6, 172) + 0.4, C = [2, gy, 172];
  built.box([C[0], gy - 0.4, C[2]], [11, 1.1, 8], '#8b8378');
  for (let i = 0; i < 11; i++) built.box([C[0], gy + 0.3 + i * 0.29, C[2]], [9.6 + (i % 2) * 0.1, 0.27, 6.6], i % 2 ? '#a8683a' : '#94572e');
  for (const s of [-1, 1]) { const slope = 0.62; built.box([C[0], gy + 4.35, C[2] + s * 2.05], [10.8, 0.18, 5.3], '#4f6d5c', 0, s * slope); }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) built.box([C[0] + s * 4.72, gy + 3.55 + i * 0.3, C[2]], [0.16, 0.3, 5.9 - i * 1.02], '#94572e');
  built.box([C[0] + 2.6, gy + 5.0, C[2] + 1.5], [0.9, 3.0, 0.9], '#9c6a56'); built.box([C[0] + 2.6, gy + 6.55, C[2] + 1.5], [1.1, 0.18, 1.1], '#7d5142');
  built.box([C[0] + 1, gy + 1.15, C[2] - 3.34], [1.15, 2.1, 0.1], '#2f5a66'); built.box([C[0] - 2.4, gy + 1.65, C[2] - 3.34], [1.7, 1.1, 0.08], '#f5dc86'); built.box([C[0] + 3.4, gy + 1.65, C[2] - 3.34], [1.3, 1.1, 0.08], '#f5dc86');
  for (const x of [-2.4, 3.4]) { built.box([C[0] + x, gy + 1.65, C[2] - 3.4], [0.07, 1.15, 0.06], '#efe6cf'); built.box([C[0] + x, gy + 1.65, C[2] - 3.4], [1.5, 0.07, 0.06], '#efe6cf'); }
  for (let i = 0; i < 7; i++) built.box([C[0], gy - 0.02, C[2] - 3.7 - i * 0.3], [9.6, 0.09, 0.27], '#c49a63');
  for (const x of [-4.6, -1.4, 1.9, 4.6]) built.stick([C[0] + x, gy, C[2] - 5.4], [C[0] + x, gy + 2.7, C[2] - 5.4], 0.09, '#8a5a34');
  built.box([C[0], gy + 2.85, C[2] - 4.5], [10.4, 0.12, 2.6], '#4f6d5c', 0, 0.16);
  block(C[0], C[2] - 1, 11, 11, gy - 1, gy + 6);
  // (Its sign, over the porch: BAIT · TACKLE · DISCLOSURES.)
  built.box([C[0], gy + 3.75, C[2] - 5.65], [7.4, 1.0, 0.12], '#efe2bd'); built.box([C[0], gy + 3.75, C[2] - 5.6], [7.7, 1.25, 0.1], '#8f2f28');
  const letter = (text, at, tall, color, yaw = 0, face = 'marker') => { const font = TYPEFACES[face], glyphs = [...text].map((ch) => font[ch]).filter(Boolean), wide = glyphs.reduce((s, g) => s + g[0], 0) * tall / 1000, c = built.rgb(color), cs = Math.cos(yaw), sn = Math.sin(yaw); let x = -wide / 2; for (const [on, pts, tris] of glyphs) { const o = built.count; for (let i = 0; i < pts.length; i += 2) { const u = x + (pts[i] * tall) / 1000; built.point([at[0] + u * cs, at[1] + (pts[i + 1] * tall) / 1000, at[2] - u * sn], [sn, 0, cs], c); } for (let i = 0; i < tris.length; i += 3) { const [p, q, r] = [tris[i], tris[i + 1], tris[i + 2]], a = (pts[q * 2] - pts[p * 2]) * (pts[r * 2 + 1] - pts[p * 2 + 1]) - (pts[q * 2 + 1] - pts[p * 2 + 1]) * (pts[r * 2] - pts[p * 2]); built.i.push(o + p, ...(a > 0 ? [o + q, o + r] : [o + r, o + q])); } x += (on * tall) / 1000; } };
  letter('BAIT & TACKLE', [C[0], gy + 3.56, C[2] - 5.73], 0.46, '#1d2f66', Math.PI);

  built.stick([13.5, ground(13.5, 158) - 0.3, 158], [13.5, ground(13.5, 158) + 3.2, 158], 0.07, '#8a5a34');
  const sy = ground(13.5, 158) + 2.6;
  built.box([13.5, sy, 157.9], [3.3, 1.5, 0.1], '#f4c93a'); letter("Jake's", [13.5, sy + 0.12, 157.83], 0.5, '#b8252a', Math.PI, 'brush'); letter("Pro Fishin'", [13.5, sy - 0.52, 157.83], 0.44, '#b8252a', Math.PI, 'brush');

  // ———— The Black Box: a boathouse with no windows, on piles
  for (const x of [-5, 0, 5]) for (const z of [-5, 0, 5]) built.turn([BOX.x + x, -12, BOX.z + z], [[0.3, 0, '#3a3a40'], [0.28, 13, '#3a3a40']], { sides: 7 });
  block(BOX.x, BOX.z, 14, 14, -12, 1.2); block(BOX.x, BOX.z, 11, 11, 1.1, 8.4);
  built.box([BOX.x, 1.0, BOX.z], [14, 0.3, 14], '#6e6a66'); built.box([BOX.x, 4.6, BOX.z], [10.4, 7, 10.4], '#17171c'); built.box([BOX.x, 8.2, BOX.z], [11, 0.35, 11], '#24242b');
  built.box([BOX.x, 2.5, BOX.z + 5.26], [1.7, 2.7, 0.1], '#24242b'); built.lump([BOX.x + 0.6, 2.5, BOX.z + 5.38], [0.08, 0.08, 0.08], '#f4c93a', '#f4c93a', { sides: 6, rows: 4 });
  letter('KEEP OUT', [BOX.x, 5.6, BOX.z + 5.24], 0.9, '#efe6cf'); letter('(it is fine)', [BOX.x, 4.85, BOX.z + 5.24], 0.42, '#efe6cf'); letter('NOTHING TO SEE', [BOX.x, 5.4, BOX.z - 5.24], 0.62, '#efe6cf', Math.PI);


  // ———— Compute Cove: the data center, its stacks and its warm outfall
  for (let i = 0; i < 4; i++) {
    const x = 262 + (i % 2) * 24, z = 56 + Math.floor(i / 2) * 26 + (i % 2) * 6, y = ground(x, z) - 1, h = 9 + (i % 3) * 2.5;
    block(x, z, 19.6, 14.6, y - 1, y + h + 2);
    built.box([x, y + h / 2, z], [19, h + 1, 14], '#c9c6bd'); built.box([x, y + h + 0.6, z], [19.6, 0.4, 14.6], '#8f9aa3');
    for (let r = 0; r < 4; r++) { built.box([x - 9.55, y + 2.4 + r * 1.9, z], [0.12, 1.1, 12.4], '#2b3340'); for (let q = 0; q < 9; q++) built.box([x - 9.64, y + 2.4 + r * 1.9 + 0.25 * ((q * 7 + r) % 3 - 1), z - 5.6 + q * 1.4], [0.06, 0.16, 0.5], (q * 5 + r * 3) % 4 ? '#7fd08a' : '#f3a33c'); }
    for (let q = 0; q < 3; q++) built.turn([x - 5 + q * 5, y + h + 0.8, z], [[1.5, 0, '#a9b0b5'], [1.4, 1.0, '#bcc3c7'], [1.1, 1.3, '#59626b']], { sides: 10 });

  }
  for (const z of [92, 100]) { const y = ground(268, z + 14) - 1; built.turn([276, y, z + 16], [[4.6, 0, '#dcd5c5'], [3.6, 5, '#dcd5c5'], [3.0, 10, '#d3cbb9'], [3.2, 14, '#cfc6b2'], [3.5, 16, '#d2503c'], [3.5, 16.6, '#d2503c'], [2.9, 16.4, '#544f4a']], { sides: 16, cap: false }); }
  for (let i = 0; i < 6; i++) built.turn([236 - i * 0.2, ground(236, 74) + 0.4, 66 + i * 3.4], [[0.5, 0, '#8f9aa3'], [0.5, 1.0, '#8f9aa3']], { sides: 9 });
  letter('TOTALLY NORMAL WAREHOUSE', [252.3, ground(262, 56) + 9.4, 56], 0.75, '#1d2f66', -Math.PI / 2);

  // ———— the light on Alignment Point
  const L = [126, ground(126, -112), -112];
  post(L[0], L[2], 2.4, L[1] - 0.6, L[1] + 15);
  built.turn([L[0], L[1] - 0.6, L[2]], [[2.5, 0, '#8b8378'], [2.4, 1, '#8b8378'], [2.0, 1.05, '#f3ecdc'], [1.8, 4, '#f3ecdc'], [1.79, 4.02, '#d2503c'], [1.62, 7, '#d2503c'], [1.61, 7.02, '#f3ecdc'], [1.42, 10, '#f3ecdc'], [1.41, 10.02, '#d2503c'], [1.28, 12.4, '#d2503c'], [2.0, 12.6, '#40505c'], [2.0, 12.8, '#40505c'], [1.0, 12.85, '#f7dc7a'], [1.0, 14.2, '#f7dc7a'], [1.5, 14.25, '#8f2f28'], [0.1, 15.6, '#8f2f28']], { sides: 14 });


  // ———— The Back Channel: an old stone bridge
  const { long, high } = BRIDGE, bc = Math.cos(BRIDGE.turn), bs = Math.sin(BRIDGE.turn), on = (u, y, v) => [BRIDGE.x + u * bc + v * bs, y, BRIDGE.z - u * bs + v * bc];
  for (let i = 0; i < 40; i++) { const u = -long / 2 + (i + 0.5) * (long / 40), y = high + 1.7 * (1 - (u / (long / 2)) ** 2); built.box(on(u, y, 0), [long / 40 + 0.03, 0.7, 6], '#a39a8c', BRIDGE.turn); const [ax, , az] = on(u, y, 0); block(ax, az, long / 40 + 0.03, 6.1, y - 0.35, y + 1.1, BRIDGE.turn); for (const s of [-1, 1]) built.box(on(u, y + 0.7, s * 2.8), [long / 40 + 0.02, 0.85, 0.45], i % 2 ? '#b3aa9b' : '#968d80', BRIDGE.turn); }
  for (const u of [-22, -7.5, 7.5, 22]) { const [px, , pz] = on(u, 0, 0); block(px, pz, 2.4, 5.6, -3.4, 5.6, BRIDGE.turn); built.box(on(u, 1.1, 0), [2.4, 9.0, 5.6], '#8f8679', BRIDGE.turn); for (const s of [-1, 1]) for (let q = 0; q < 6; q++) { const t = (q + 0.5) / 6; const at = on(u + s * (1.1 + t * 5.2), 2.4 + 2.9 * Math.sqrt(1 - (1 - t) ** 2) + 0.5, 0), tall = 1.2 + (1 - t); block(at[0], at[2], 1.0, 5.5, at[1] - tall / 2, at[1] + tall / 2, BRIDGE.turn); built.box(at, [1.0, tall, 5.5], '#9c9386', BRIDGE.turn); } }
  letter('NO WAKE. NO COMMENT.', on(0, high + 1.95, 3.04), 0.62, '#efe6cf', BRIDGE.turn, 'marker');
  lined.push(built.mesh(paint, 'buildings'));

  // ———— buoys by the names of places, and what is over the horizon
  const signs = new Mass(GFX);
  for (const p of PLACES) if (!['dock', 'box', 'bridge'].includes(p.id)) { const x = p.x + p.r * 0.5, z = p.z + (p.z > 0 ? -1 : 1) * p.r * 0.35; if (inside(x, z) > 4) post(x, z, 0.42, -0.35, 1.6), signs.turn([x, -0.35, z], [[0.35, 0, '#d2503c'], [0.42, 0.3, '#d2503c'], [0.40, 0.55, '#f3ecdc'], [0.15, 1.25, '#f3ecdc'], [0.07, 1.7, '#d2503c'], [0.16, 1.72, '#f4c93a'], [0.05, 1.95, '#f4c93a']], { sides: 10 }); }
  lined.push(signs.mesh(paint, 'buoys'));
  const far = new Mass(GFX);
  // (The near ridge is all woods: treetops along it, and its color changing with the trees.)
  for (const [r, tall, lo, hi, seed, tops] of [[345, 44, '#74803f', '#a08a3e', 2, 7], [470, 92, '#3f6d62', '#5b8474', 11, 5], [620, 165, '#3f6684', '#7596ac', 23, 0]]) {
    const first = far.count, n = tops ? 900 : 240, a = far.rgb(lo), b = far.rgb(hi), rust = far.rgb('#a65a2a'), pine_ = far.rgb('#3f5f3c'), rows = [0, 0.22, 0.5, 0.78, 1];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2, x = Math.cos(t), z = Math.sin(t), h = tall * (0.25 + 1.0 * fbm(x * 2.6 + seed, z * 2.6 + seed) + 0.10 * noise(x * 14, z * 14 + seed));
      for (const [q, f] of rows.entries()) {
        const fold = 7 * (noise(x * 26 + q * 3 + seed, z * 26) - 0.5) * (q && q < 4 ? 1 : 0), spike = tops && q ? tops * (0.35 + 0.65 * f) * ((i + q) % 2 ? 0.05 : 0.35 + 0.65 * hash(i, q + seed)) : 0, R = r + tall * 0.9 * f + fold, u = noise(x * 40 + q * 5, z * 40 + seed);
        const c = tops ? a.map((v, w) => lerp(lerp(v, b[w], f), (u > 0.5 ? rust : pine_)[w], (seed === 2 ? 0.75 : 0.25) * Math.abs(u - 0.5) * 2)) : a.map((v, w) => lerp(v, b[w], f));
        far.point([x * R * 1.12, h * f ** 0.8 - 4 * (1 - f) + spike, z * R], [-x * 0.75 + 0.5 * (noise(x * 30 + q, z * 30) - 0.5), 0.35 + 0.5 * f, -z * 0.75 + 0.5 * (noise(z * 30, x * 30 + q) - 0.5)], c);
      }
      if (i < n) for (let q = 0; q < 4; q++) { const o = first + i * 5 + q; far.i.push(o, o + 5, o + 1, o + 1, o + 5, o + 6); }
    }
  }
  const hills = far.mesh(both, 'hills');
  hills.frustumCulled = false;
  plain.push(hills);
  for (const m of tiles.values()) lined.push(m.mesh(both, 'trees'));
  const giving = new Map([[lily, lily.mesh(both, 'lily pads')], ...[...reeds.values()].map((m) => [m, m.mesh(both, 'reeds')])]);
  lined.push(...giving.values());
  /** Reeds and lily pads go down under a boat, and come up again behind it. */
  function part(state, info) {
    for (const s of soft) {
      const far = Math.hypot(s.x - state.x, s.z - state.z) > info.length * 0.5 + 2.5;
      if (far && !s.down) continue;
      const down = far ? 0 : s.sink * smooth(s.room, 0, fromHull(state, info, s.x, s.z) - s.r);
      const by = down - (s.down ?? 0);
      if (!by || (down && down < s.sink && Math.abs(by) < 0.005)) continue;
      // (And the line drawn round them, which has points of its own, in the same order.)
      const mesh = giving.get(s.mass);
      for (const { geometry } of [mesh, ...mesh.children]) {
        const { position } = geometry.attributes;
        for (let i = s.first; i < s.first + s.count; i++) position.array[i * 3 + 1] -= by;
        position.needsUpdate = true;
      }
      s.down = down;
    }
  }

  const a = new GFX.Group(), b = new GFX.Group();
  for (const m of plain) a.add(m);
  for (const m of lined) b.add(m);
  group.add(a, b);

  // The map for the water: how deep it is, finely by the shore, and all the way down.
  const data = new Uint8Array(MAP.w * MAP.h * 4);
  for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) { const y = ground((i / (MAP.w - 1)) * 2 * REACH.x - REACH.x, (j / (MAP.h - 1)) * 2 * REACH.z - REACH.z); data.set([clamp(128 - y * 40, 0, 255), 0, clamp(-y * 18, 0, 255), 255], (j * MAP.w + i) * 4); }
  const map = new GFX.DataTexture(data, MAP.w, MAP.h);
  map.magFilter = map.minFilter = GFX.LinearFilter;
  map.needsUpdate = true;
  return { group, plain: a, lined: b, map, solids: createSolids(solid), part, smoke: [[276, ground(276, 108) + 16, 108], [276, ground(276, 116) + 16, 116]], lamp: L };
}

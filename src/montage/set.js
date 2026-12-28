/**
 * The set: the game's own lake, drawn by the game's own pencil, with four of Jake on it. Two change boats while another has the picture,
 * and two are always rigged for trolling. A scene (reel.js) says who is in it; this puts them where they are at a moment, and takes the picture.
 */
import { hang, createStrand } from 'madness-engine/fishing';
import { createRing } from '../ring.js';
import { createSave } from '../save.js';
import { createSkipper } from '../skipper.js';
import { clamp, lerp, smooth, wrap } from '../util.js';
import { createWorld } from '../world.js';
import { BEAT, all, near } from './score.js';
import { hash } from './lens.js';

const TAU = 2 * Math.PI, NOTHING = { getItem: () => null, setItem() {}, removeItem() {} };
export const CAST = Object.freeze({ A: { boat: 'canoe' }, B: { boat: 'bass' }, T: { boat: 'deepv', tow: true }, U: { boat: 'pontoon', tow: true } });
/** Names for the sterns: the game's own suggestions. */
const NAMES = { bass: 'Material Nonpublic', deepv: 'Hush Money', pontoon: 'Sea Suite', center: 'Knot Guilty', drift: 'Off the Record', jon: 'Plausible Bass', canoe: 'Reel Talk', kayak: 'Bass Case' };

export async function createSet(host, { need = Object.keys(CAST), told = () => {} } = {}) {
  const world = await createWorld(host, { pixelRatio: 1 }), { GFX, scene, camera, renderer, stage, sketch, water, sky, scenery } = world, U = water.uniforms, v = new GFX.Vector3();
  const blank = () => new GFX.DataTexture(new Uint8Array(4), 1, 1), cast = {}, pool = new Map(), ring = createRing(GFX, scene);
  const four = (q) => [q.x, q.y, q.z, q.w];
  let random = 1; const dice = () => { random = (Math.imul(random, 1664525) + 1013904223) >>> 0; return random / 4294967296; };
  /** Runs `fn` with a Math.random that always throws the same, for this scene. */
  const fated = (fn) => { const real = Math.random; Math.random = dice; try { return fn(); } finally { Math.random = real; } };

  /** Has `do` board something, and keeps the shape of its hull (the water has one at a time) to put back whenever that boat is looked at. */
  async function boarding(a, act) {
    const was = U.uKeel.value, box = four(U.uKeelBox.value);
    U.uKeel.value = blank();
    await act();
    a.keel?.dispose(); a.keel = U.uKeel.value; a.box = four(U.uKeelBox.value); U.uKeel.value = was; U.uKeelBox.value.set(...box);
  }
  let i = 0;
  for (const id of need) {
    told(i++, need.length);
    await new Promise((k) => setTimeout(k, 0));
    const a = cast[id] = { id, save: createSave(NOTHING), boat: CAST[id].boat, paint: null, wear: 'Bass Navy', lines: [] }, { rig } = a.save.data;
    rig.boat = a.boat; rig.boats[a.boat] = { name: NAMES[a.boat] }; if (a.boat === 'pontoon') rig.boats.pontoon.gear = { shade: false };
    if (id === 'A') rig.lure = 'bobber';
    await boarding(a, async () => { a.skipper = await createSkipper(world, a.save); });
    if (CAST[id].tow) { rig.lure = 'crankbait'; a.skipper.state.tow = { out: 13, mph: 4 }; a.skipper.towing(true); a.lines = a.skipper.lines.splice(0); }
    show(a, false); stow(a);
  }
  const hand = Object.values(cast)[0].skipper;
  // The string again, a little to each side of itself: what is seen of one that is shaking.
  const string = new GFX.MeshBasicMaterial({ name: 'line', color: new GFX.Color('#fbf6dc') }), ghosts = [0, 1, 2].map(() => { const s = createStrand(GFX, string, { points: 34, radius: 0.0011, fine: 0.0006 }); s.mesh.visible = false; scene.add(s.mesh); return s; });

  function show(a, on) { a.skipper.boat.group.visible = on; a.skipper.lure.group.visible = false; if (!on) a.skipper.line.mesh.visible = false; }
  function stow(a, on = false) { for (const t of a.lines) for (const o of [t.group, t.lure.group, t.cord.mesh, t.lead?.mesh, t.board?.group]) if (o) o.visible = on; }
  /** A fish out of the box: the same one for the same words. `size` is how long it is; big ones are a one-meter fish made larger, ink and all. */
  function fish(kind, n = 0) {
    const key = `${kind} ${n}`;
    if (!pool.has(key)) { const f = hand.makeFish(kind, kind === 'goldfish' ? 0.24 : 1); f.group.rotation.order = 'YXZ'; f.group.visible = false; scene.add(f.group); pool.set(key, f); }
    return pool.get(key);
  }
  /** Puts `who` in what a scene wants them in. Only a new boat takes any time. */
  async function ready(who) {
    for (const w of who) {
      const a = cast[w.id], boat = CAST[w.id].tow ? a.boat : w.boat ?? a.boat, paint = w.paint ?? null;
      if (boat === a.boat && paint === a.paint) continue;
      a.boat = boat; a.paint = paint;
      const design = { name: NAMES[boat], ...(paint ? { palette: paint } : {}), ...(boat === 'pontoon' || boat === 'center' ? { gear: { shade: false } } : {}) };
      if (CAST[w.id].tow) { await a.skipper.boat.set(design); a.skipper.redraw(); } else { const seen = a.skipper.boat.group.visible; await boarding(a, () => a.skipper.board(boat, design)); show(a, seen); }
    }
  }
  function wear(a, outfit) { if (a.wear === outfit) return; a.wear = outfit; a.save.data.rig.outfit = outfit; a.skipper.outfit(); }

  // ———— one scene
  let on = [], flat = null;
  /** Everything put back as it is at the start of a scene. */
  function begin(sc, seed) {
    random = (seed * 7919 + 17) >>> 0;
    for (const a of Object.values(cast)) { if (a.skipper.holding) { const f = a.skipper.holding; a.skipper.show(null); scene.add(f.group); f.group.visible = false; } show(a, false); if (a.skipper.lines.length) { a.skipper.lines.splice(0); } stow(a); }
    for (const f of pool.values()) f.group.visible = false;
    on = sc.cast.map((w) => {
      const a = cast[w.id], s = a.skipper.state, b = a.skipper.boat, [x, z, h] = w.at ?? sc.at;
      wear(a, w.wear ?? 'Bass Navy');
      b.place(x, z, h); b.state.speed = w.speed ?? 0; b.state.plane = clamp(((w.speed ?? 0) - 4.2) / 4.5); b.state.throttle = w.throttle ?? 0; b.state.steer = 0;
      Object.assign(s, { mode: w.mode === 'fish' || w.hold ? 'fish' : 'helm', spot: Math.min(w.spot ?? 0, b.spots.length - 1), face: 0, yaw: 0, pitch: 0.95, bend: 0.3, lean: 0, reach: 0.25, work: 'reel', stroke: 0, lift: 0 });
      if (w.hold) { const f = fish(w.hold, 'held'); scene.remove(f.group); f.group.visible = true; a.skipper.show(f); }
      if (w.mode === 'troll') { stow(a, true); a.skipper.lines.push(...a.lines); for (const t of a.lines) Object.assign(t, { x: 0, z: 0, bx: 0, bz: 0, out: 13 * (t.wide ? 0.62 : 1), pull: 0, depth: 0, speed: 0, usual: 0, change: 0, snag: 0 }); }
      return { ...w, a, b, skipper: a.skipper, state: s, end: null, aim: null, tension: 0.7, winding: 0 };
    });
    const [x, z] = sc.focus ?? sc.cast[0].at ?? sc.at;
    water.update(0, 0, camera, { x: x + 900, z }); water.update(0, 0, camera, { x, z });
    return on;
  }
  /** `dt` more of it: boats go on, and the water with them. */
  function step(sc, dt, time, b, tools) {
    fated(() => {
      for (const w of on) {
        const val = (q) => (typeof q === 'function' ? q(b) : q ?? 0);
        w.b.update(dt, { throttle: val(w.throttle), steer: val(w.steer), level: (x, z) => water.level(x, z, time) });
        if (w.glide) w.b.state.speed = val(w.glide);
        if (w === on[0] || sc.together) w.skipper.churn(dt);
        if (w.mode === 'troll') w.skipper.update(dt, { time });
      }
      tools(b);
      const [f] = on, p = sc.focus ? { x: sc.focus[0], z: sc.focus[1] } : f.b.state;
      water.update(dt, time, camera, p);
    });
  }

  // ———— a picture
  const local = (w, [x, y, z]) => { const { x: X, z: Z, heading } = w.b.state, C = Math.cos(heading), S = Math.sin(heading); return [X + C * x + S * z, y, Z - S * x + C * z]; };
  /** Poses everybody at `time`. */
  function pose(time, dt) {
    for (const w of on) {
      const p = w.skipper.at();
      if (w.end) w.aim = Math.atan2(w.end[0] - p.x, w.end[2] - p.z);
      if (w.mode === 'fish' && w.aim !== null && !w.posed) { w.state.face = clampTurn(w); w.posed = true; }
      if (w.mode !== 'troll' || !dt) w.skipper.update(w.mode === 'troll' ? 0 : dt, { aim: w.aim ?? w.b.state.heading + (w.yaw ?? 0), line: w.end && w.mode === 'fish' ? { x: w.end[0], y: w.end[1], z: w.end[2], floor: -9 } : null, slack: 0, tension: w.tension, winding: w.winding, time });
    }
  }
  const clampTurn = (w) => (w.b.spots[w.state.spot]?.sit ? 0 : wrap(w.aim - w.b.state.heading));
  /** How far the string is thrown at `t`: [loops, how far] for the last few notes. */
  const shaking = (t) => near('bass', t, 1.4).slice(-3).map((e) => ({ loops: e.loops, far: e.force * Math.exp((e.time - t) / 0.42), age: t - e.time }));
  function lay(w, t, wide) {
    const { line } = w.skipper;
    for (const g of ghosts) g.mesh.visible = false;
    if (!line.mesh.visible || !w.end) return;
    const tip = w.skipper.tip(v).toArray(), end = w.end, eye = camera.position.toArray(), long = Math.hypot(...end.map((q, i) => q - tip[i])), d = end.map((q, i) => (q - tip[i]) / long), to = eye.map((q, i) => q - tip[i]);
    // (It shakes across whatever way it is looked at, or it could not be seen to.)
    let s = [d[1] * to[2] - d[2] * to[1], d[2] * to[0] - d[0] * to[2], d[0] * to[1] - d[1] * to[0]]; const l = Math.hypot(...s) || 1; s = s.map((q) => q / l);
    const notes = shaking(t), base = hang(tip, end, w.slack ?? 0, 33), at = (phase) => base.map((p, i) => { const u = i / 33, off = Math.min(0.30, long * 0.034) * wide * notes.reduce((q, n) => q + n.far * Math.sin(n.loops * Math.PI * u) * Math.cos(n.age * 58 + phase), 0); return p.map((q, k) => q + s[k] * off); });
    line.lay(at(0), eye);
    if (notes.some((n) => n.far > 0.12)) ghosts.forEach((g, i) => { g.mesh.visible = true; g.lay(at([1.1, 2.1, 3.14][i]), eye); });
  }
  const only = { land: [scenery.group, sky.mesh, water.mesh] };
  /**
   * One picture, on the renderer's own canvas: `view` is { at, look, fov, roll, who (their number in the scene; all if there is none), hour, cut (just them, and nothing behind) }.
   */
  function shoot(view, W, H, t, time, { zoom = 1, shake = 1 } = {}) {
    const who = view.all ? null : view.who ?? 0, w = on[who ?? 0], tall = W < H;
    on.forEach((o, i) => { const seen = !view.empty && (who === null || i === who); o.b.group.visible = seen; o.skipper.line.mesh.visible = seen && o.mode === 'fish' && !!o.end && !o.hold; if (o.mode === 'troll') stow(o.a, seen); });
    const { x, z, heading } = w.b.state;
    U.uBoat.value.set(view.empty ? 9999 : x, z, Math.sin(heading), Math.cos(heading)); U.uHull.value.set(w.b.info.beam * 0.52, w.b.info.length * 0.5); U.uAboard.value.copy(w.b.group.matrixWorld).invert(); if (view.empty) U.uAboard.value.elements[14] = 9999; U.uKeel.value = w.a.keel; U.uKeelBox.value.set(...w.a.box);
    const wide = tall ? Math.min(1.6, 0.8 * (H / W)) : 1, fov = Math.min(112, (view.fov ?? 45) * wide);
    camera.fov = (2 * Math.atan(Math.tan((fov * TAU) / 720) / zoom) * 360) / TAU; camera.aspect = W / H; camera.updateProjectionMatrix();
    camera.position.set(...view.at); camera.up.set(0, 1, 0); if (Math.abs(view.at[0] - view.look[0]) + Math.abs(view.at[2] - view.look[2]) < 0.02) camera.up.set(Math.sin(view.up ?? heading), 0, Math.cos(view.up ?? heading));
    camera.lookAt(...view.look); camera.rotateZ(view.roll ?? 0); camera.updateMatrixWorld(true); stage.target.set(...view.look);
    U.uEye.value.copy(camera.position); world.setHour(view.hour, time);
    lay(w, t, shake);
    // (A towed line is as thick as it has to be to be seen from here.)
    if (w.mode === 'troll') w.skipper.update(0, { time });
    w.skipper.uncover(view.roof ? null : camera.position);
    sketch.update(time);
    for (const o of only.land) o.visible = !view.cut;
    if (!view.cut) water.reflect(renderer, scene, camera, 0.5);
    stage.render();
    for (const o of only.land) o.visible = true;
    return renderer.domElement;
  }
  /** Where a point of the world is on the last picture, in its pixels, or null when it is behind. */
  const seen = (p, W, H) => { v.set(...p).applyMatrix4(camera.matrixWorldInverse); if (v.z > -0.01) return null; v.applyMatrix4(camera.projectionMatrix); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H]; };
  const lipOf = (f) => { f.group.updateMatrixWorld(true); return v.set(...f.lip).applyMatrix4(f.group.matrixWorld).toArray(); };
  const shadows = (list) => [U.uFishA, U.uFishB, U.uFishC].forEach((u, i) => { const s = list[i]; if (s) u.value.set(s[0], s[1], s[2], s[3]); else u.value.w = 0; });
  return { world, water, cast, ring, hash, renderer, fish, ready, wear, begin, step, pose, shoot, seen, lipOf, local, shadows, fated, pool, get on() { return on; }, idle: (id) => !on.some((w) => w.id === id) };
}

const mix = lerp, ease = (t) => t * t * (3 - 2 * t);
/** What everybody is doing at `t`, each thing there exactly on its beat. */
export function motion(t) {
  const push = (kind, before, after) => near(kind, t, after * 7, before * 7).reduce((q, e) => { const d = t - e.time; return Math.max(q, e.force * (d < 0 ? Math.exp(d / before) : Math.exp(-d / after))); }, 0);
  let gape = 0.5, since = 9, tail = 0, m = 1;
  for (const e of all('kick')) { const d = t - e.time; if (d >= 0) since = d; else { gape = d > -0.07 ? -d / 0.07 : 1; break; } }
  gape = Math.min(gape || 1, 1) * mix(0.1, 0.95, ease(clamp((since - 0.09) / 0.3)));
  for (const e of all('snare')) { const d = t - e.time + 0.09; if (d <= 0) break; tail = mix(-m, m, 1 - Math.exp(-d / 0.05) * Math.cos(d * 16)); m = -m; }
  return { haul: push('snare', 0.10, 0.34), yank: push('kick', 0.05, 0.26), gape: clamp(gape, 0.05, 0.95), tail };
}
export { BEAT, TAU, clamp, ease, mix, smooth };

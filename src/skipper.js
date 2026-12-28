/** Jake, his boat, and what is in his hands: where he stands or sits, how the rod is held, and where the line goes. */
import { createFish, createLure, createRod, createStrand, hang } from 'madness-engine/fishing';
import { atHelm, lowSeat, createAngling } from 'madness-engine/people/angling';
import { createShonen } from 'madness-engine/people/shonen';
import { createBoat } from 'madness-engine/vehicles';
import { ground } from './lake.js';
import { JAKE, OUTFITS } from './jake.js';
import { MPH, runDepth } from './trolling.js';
import { clamp, lerp, smooth, toward, wrap } from './util.js';

/** Lures and floats are drawn bigger than life, or nobody could see one. */
const LURE_SCALE = 2.4;

export async function createSkipper(world, save) {
  const { GFX, scene, sketch, water } = world, v = new GFX.Vector3(), q = new GFX.Matrix4();
  const jake = createShonen(GFX, { drawing: 'pencil' });
  jake.setDrawing('pencil', { pixelRatio: world.ratio });
  let roofs = { meshes: [], box: null }, boat = null, rod = null, angling = null, lure = null, holding = null, wake = 0, knob = null;
  const lineMaterial = new GFX.MeshBasicMaterial({ name: 'line', color: new GFX.Color('#fbf6dc') }), line = createStrand(GFX, lineMaterial, { points: 34, radius: 0.0011, fine: 0.00065 });
  scene.add(line.mesh);
  line.mesh.visible = false;
  const lines = [], s = { mode: 'helm', spot: 0, face: 0, pitch: 0.55, yaw: 0, cast: 0, work: 'reel', lean: 0, bend: 0, swing: null, time: 0, clip: null, stroke: 0, paddleSide: 1, lift: 0 };

  function outfit() {
    const r = save.data.rig, d = structuredClone(JAKE);
    Object.assign(d.look, OUTFITS[r.outfit] ?? {}, r.look); Object.assign(d.gear, r.gear);
    if (r.patch) d.gear.patch = r.patch;
    jake.customize(d);
  }
  async function board(kind, design = save.data.rig.boats[kind] ?? {}) {
    const next = await createBoat(GFX, kind, { name: kind === 'bass' ? 'Material Nonpublic' : 'Plausible Bass', ...design }), was = boat?.state;
    if (boat) { boat.group.remove(jake.group); for (const t of lines) t.gone(); lines.length = 0; sketch.remove(boat.group); scene.remove(boat.group); boat.dispose(); }
    boat = next;
    scene.add(boat.group);
    boat.group.add(jake.group);
    if (was) boat.place(was.x, was.z, was.heading);
    s.spot = 0;
    roofs = roofsOf(boat);
    knob = knobOf(boat);
    water.hull(shapeOf(boat));
    tuck(boat);
    // (Jake is drawn by his own pencil: the boat's is put on it without him.)
    boat.group.remove(jake.group); sketch.add(boat.group, { ink: 1.7 }); boat.group.add(jake.group);
    return boat;
  }
  /** The knob on a boat's throttle (its middle, from where the lever turns, and how thick it is), or null. */
  function knobOf(b) {
    const o = b.joints.throttle?.children.find((m) => m.material.name === 'boat black');
    if (!o) return null;
    o.geometry.computeBoundingBox();
    const { min, max } = o.geometry.boundingBox;
    return { at: [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2], radius: (max.y - min.y) / 2 };
  }
  /** Where the throttle's knob is now, in the boat, however far the lever is pushed. */
  const knobAt = () => { const { throttle } = boat.info.helm; return v.set(...knob.at).applyEuler(boat.joints.throttle.rotation).toArray().map((w, i) => w + throttle[i]); };
  /** Sits him at the wheel (atHelm), his throttle hand closed round a knob `radius` thick, square to the lever. */
  function steerBy(helm, radius) {
    atHelm({ skeleton: jake.skeleton, pose(p) {
      const S = helm.throttle && (helm.throttle[0] > 0 ? 'L' : 'R');
      if (S) {
        Object.assign(p.grips[S], { along: [S === 'R' ? 1 : -1, 0, 0], radius });
        // (He leans after the lever as it goes from him, or his arm is not long enough; his head stays up.)
        const { spine, chest, head } = p.turns, after = 0.35 * Math.max(0, boat.state.throttle);
        spine[0] += after * 0.6; chest[0] += after * 0.4; head[0] -= after * 0.8;
      }
      jake.pose(p);
    } }, helm);
  }
  /** What is over a boat's deck (a T-top, a bimini, and what is on them), and the box it is all in. */
  function roofsOf(b) {
    const meshes = [], box = new GFX.Box3();
    b.group.updateMatrixWorld(true); q.copy(b.group.matrixWorld).invert();
    b.group.traverse((o) => { if (!o.isMesh || !/^(t-top|bimini|rod holders|hardware|nav white)$/.test(o.name)) return; o.geometry.computeBoundingBox(); const own = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(q); if (own.max.y > 1.8) { meshes.push(o); box.union(own); } });
    return { meshes, box };
  }
  /** Half how wide a boat's hull is, at so many places from its stern to its bow (`along`) and heights from `low` to `high` (`up`): where there is no water. */
  function shapeOf(b) {
    const along = 48, up = 40, half = b.info.length / 2, low = -0.5, high = 1.1, wide = new Float32Array(along * up), P = [new GFX.Vector3(), new GFX.Vector3(), new GFX.Vector3()];
    b.group.updateMatrixWorld(true); q.copy(b.group.matrixWorld).invert();
    b.group.traverse((o) => {
      if (!o.isMesh || !/^hull/.test(o.name)) return;
      const { position } = o.geometry.attributes, index = o.geometry.index?.array, n = index?.length ?? position.count;
      for (let i = 0; i < n; i += 3) {
        P.forEach((p, k) => { const j = index ? index[i + k] : i + k; p.set(position.getX(j), position.getY(j), position.getZ(j)).applyMatrix4(o.matrixWorld).applyMatrix4(q); });
        for (let r = 0; r < up; r++) {
          // Where this triangle is cut at this height: a line from one of its edges to another.
          const y = lerp(low, high, r / (up - 1)), cut = [];
          for (let k = 0; k < 3; k++) { const a = P[k], c = P[(k + 1) % 3]; if ((a.y > y) !== (c.y > y)) { const t = (y - a.y) / (c.y - a.y); cut.push([(lerp(a.z, c.z, t) + half) / (2 * half) * (along - 1), Math.abs(lerp(a.x, c.x, t))]); } }
          if (cut.length < 2) continue;
          const [[z0, x0], [z1, x1]] = cut[0][0] < cut[1][0] ? cut : [cut[1], cut[0]];
          for (let i = Math.max(0, Math.ceil(z0 - 0.01)); i <= Math.min(along - 1, z1 + 0.01); i++) wide[r * along + i] = Math.max(wide[r * along + i], z1 - z0 < 1e-6 ? Math.max(x0, x1) : lerp(x0, x1, clamp((i - z0) / (z1 - z0))));
        }
      }
    });
    // (Over its sides it is as wide as they are at the top: a wave that high does not come in either.)
    for (let r = 1; r < up; r++) for (let i = 0; i < along; i++) wide[r * along + i] ||= wide[(r - 1) * along + i];
    return { along, up, half, low, high, wide };
  }
  /**
   * Keeps the center console's liner inside its hull. Its sides are modeled three points high, and toward the bow, where the hull has a crease (its
   * chine) that they have not, they went straight across it and out: a black patch on each side. The middle points are put just inside the crease.
   */
  function tuck(b) {
    if (b.kind !== 'center') return;
    const part = (name) => { let found = null; b.group.traverse((o) => { if (o.isMesh && o.name === name) found ??= o; }); return found?.geometry; }, side = part('hull side'), liner = part('liner');
    if (!side || !liner) return;
    // The crease: the lowest point of the hull's side, by how far along it is.
    const S = side.attributes.position, L = liner.attributes.position, low = new Map(), index = liner.index.array, middle = new Map();
    for (let i = 0; i < S.count; i++) { const z = S.getZ(i).toFixed(2), was = low.get(z); if (!was || S.getY(i) < was[2]) low.set(z, [S.getZ(i), Math.abs(S.getX(i)), S.getY(i)]); }
    const crease = [...low.values()].sort((p, q) => p[0] - q[0]);
    const creaseAt = (z) => { const n = crease.findIndex((p) => p[0] >= z), p = crease[Math.max(0, n - 1)], q = crease[n < 0 ? crease.length - 1 : n], t = q[0] > p[0] ? clamp((z - p[0]) / (q[0] - p[0])) : 0; return [lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; };
    // The middle points: what is right under a point of the liner's top edge.
    for (let i = 0; i < index.length; i += 3) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) for (const [top, under] of [[index[i + p], index[i + q]], [index[i + q], index[i + p]]]) if (L.getY(top) > 0.75 && L.getY(under) < 0.75 && Math.abs(L.getZ(top) - L.getZ(under)) < 0.004) middle.set(under, Math.sign(L.getX(top)));
    for (const [i, way] of middle) { const [x, y] = creaseAt(L.getZ(i)); if (y > L.getY(i)) L.setXYZ(i, way * Math.max(0, x - 0.05), y, L.getZ(i)); }
    // It stopped short of the stem, too, and the lake could be seen through the hole.
    for (let i = 0; i < L.count; i++) if (L.getZ(i) > 3.42) { if (L.getY(i) > 0.95) L.setXYZ(i, Math.sign(L.getX(i)) * 0.02, 1.0, 3.6); else L.setXYZ(i, 0, 0.86, 3.54); }
    L.needsUpdate = true;
  }
  const redraw = () => { boat.group.remove(jake.group); const out = lines.map((t) => t.group); for (const g of out) boat.group.remove(g); sketch.refresh(boat.group); for (const g of out) boat.group.add(g); boat.group.add(jake.group); };
  function string(design = save.data.rig.rod) {
    angling?.dispose(); rod?.dispose();
    rod = createRod(GFX, { ...design, hand: 'left' });
    angling = createAngling(jake, rod);
    lineMaterial.color.set(rod.design.colors.line ?? '#fbf6dc');
  }
  function tie(kind = save.data.rig.lure) {
    if (lure) { sketch.remove(lure.group); lure.dispose(); }
    lure = createLure(GFX, kind, { pattern: save.data.rig.patterns[kind], scale: LURE_SCALE });
    sketch.add(lure.group, { ink: 0.9 });
    scene.add(lure.group);
    lure.group.visible = false;
    return lure;
  }
  outfit();
  await board(save.data.rig.boat);
  string(); tie();

  /** A planer board: a little float cut so that the water pushes it out to `side`, carrying a line there. A flag on it goes down with a fish. */
  function planer(side) {
    const g = new GFX.Group(), part = (shape, color, x, y, z) => { const m = new GFX.Mesh(shape, new GFX.MeshStandardMaterial({ color: new GFX.Color(color), roughness: 0.6 })); m.position.set(x, y, z); g.add(m); return m; };
    part(new GFX.BoxGeometry(0.07, 0.17, 0.44), '#f2b632', 0, 0.02, 0); part(new GFX.BoxGeometry(0.075, 0.05, 0.445), '#d8412f', 0, 0.085, 0);
    part(new GFX.BoxGeometry(0.07, 0.13, 0.16), '#f2b632', 0, 0.01, 0.27).rotation.y = side * 0.55;
    const flag = new GFX.Group(); flag.position.set(0, 0.1, -0.1); g.add(flag);
    const pole = new GFX.Mesh(new GFX.CylinderGeometry(0.008, 0.008, 0.34, 8), new GFX.MeshStandardMaterial({ color: new GFX.Color('#3a3034') })), cloth = new GFX.Mesh(new GFX.BoxGeometry(0.012, 0.11, 0.17), new GFX.MeshStandardMaterial({ color: new GFX.Color('#ff5a2c') }));
    pole.position.y = 0.17; cloth.position.set(0, 0.28, -0.09); flag.add(pole, cloth);
    return { group: g, flag };
  }
  /** Rods in holders along the stern, their lines towed behind: two straight back, and from a boat with a motor two more, carried out wide by planer boards. */
  function towing(on) {
    for (const t of lines) t.gone();
    lines.length = 0;
    if (!on) return;
    const { beam, length, maxHp } = boat.info, rail = boat.kind === 'pontoon' ? 0.95 : maxHp ? 0.52 : 0.30;
    for (const wide of maxHp ? [false, true] : [false]) for (const side of [1, -1]) {
      const pattern = save.data.rig.patterns[save.data.rig.lure], r = createRod(GFX, { ...save.data.rig.rod, name: '', hand: 'left' }), l = createLure(GFX, save.data.rig.lure, { pattern, scale: LURE_SCALE }), strand = () => createStrand(GFX, lineMaterial, { points: 24, radius: 0.0011, fine: 0.00065 }), cord = strand(), lead = wide ? strand() : null, board = wide ? planer(side) : null;
      const holder = new GFX.Mesh(new GFX.CylinderGeometry(0.030, 0.026, 0.26, 14), new GFX.MeshStandardMaterial({ color: new GFX.Color('#2c2d33'), roughness: 0.5 }));
      holder.position.y = 0.10; r.group.add(holder);
      r.group.rotation.order = 'YXZ';
      sketch.add(r.group, { ink: 0.9 }); sketch.add(l.group, { ink: 0.9 });
      boat.group.add(r.group); scene.add(l.group, cord.mesh);
      if (wide) { sketch.add(board.group, { ink: 1.1 }); scene.add(board.group, lead.mesh); }
      lines.push({
        side, wide, rod: r, lure: l, cord, lead, board, at: [side * beam * 0.40, rail, -length * (maxHp ? (wide ? 0.17 : 0.32) : 0.18)], group: r.group, x: 0, z: 0, bx: 0, bz: 0, out: 3, pull: 0, depth: 0, speed: 0, usual: 0, change: 0, snag: 0,
        gone() { boat.group.remove(r.group); for (const o of [l.group, cord.mesh, lead?.mesh, board?.group]) if (o) scene.remove(o); for (const o of [r.group, l.group, board?.group]) if (o) sketch.remove(o); r.dispose(); l.dispose(); cord.mesh.geometry.dispose(); lead?.mesh.geometry.dispose(); for (const o of [holder, board?.group]) o?.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); },
      });
    }
  }
  /** One towed line, `dt` on: its board out to the side, its lure dragged wherever that goes, and as deep as its speed and the line out make it. */
  function tow(t, dt, time) {
    const b = boat.state, C = Math.cos(b.heading), S = Math.sin(b.heading), on = (x, z) => [b.x + C * x + S * z, b.z - S * x + C * z], eye = world.camera.position.toArray(), fast = Math.abs(b.speed) * MPH;
    const want = (s.tow?.out ?? 20) * (t.wide ? 0.62 : 1);
    t.out += clamp(want - t.out, -8 * dt, 5 * dt);
    t.rod.group.position.set(...t.at); t.rod.group.rotation.set(-0.85, t.side * (t.wide ? -1.15 : -0.55), 0);
    let from = on(t.at[0] * 2.4, t.at[2] - 0.8);
    if (t.wide) {
      // (Out wide while there is way on; dropping back when one is on, or the boat stops.)
      const k = smooth(0.3, 1.4, fast) * (t.pull > 0 ? 0.35 : 1) * smooth(2, 9, t.out); let far = lerp(1.6, 5.6, k), to;
      do { to = on(t.side * far, t.at[2] - lerp(2, -0.4, k) - (t.pull > 0 ? 3.5 : 0)); far -= 1; } while (far > 1.5 && ground(...to) > -0.3);
      if (!t.bx) [t.bx, t.bz] = to;
      const near = 1 - Math.exp(-1.6 * dt); t.bx += (to[0] - t.bx) * near; t.bz += (to[1] - t.bz) * near;
      from = [t.bx, t.bz];
      const y = water.level(t.bx, t.bz, time) + 0.02 - (t.pull > 0 ? 0.05 + 0.04 * Math.sin(time * 21) : 0);
      t.board.group.position.set(t.bx, y, t.bz); t.board.group.rotation.set(0.05 * Math.sin(time * 2.7 + t.side), b.heading + t.side * 0.16, t.side * -0.12); t.board.flag.rotation.x = toward(t.board.flag.rotation.x, t.pull > 0 ? -1.35 : 0, 6, dt);
      if (fast > 0.8 && Math.random() < dt * 9) { water.poke(t.bx, t.bz, 0.35, 0.05); water.froth(t.bx, t.bz, 0.28, 0.4); }
    }
    if (!t.x) [t.x, t.z] = [from[0] - S * t.out, from[1] - C * t.out];
    const x0 = t.x, z0 = t.z, d = Math.hypot(t.x - from[0], t.z - from[1]);
    if (d > t.out) { t.x = from[0] + ((t.x - from[0]) / d) * t.out; t.z = from[1] + ((t.z - from[1]) / d) * t.out; }
    // (Line let out goes back faster than the boat goes on: the lure falls back with it, which is no speed of its own.)
    else if (d > 0.1 && fast > 0.3) { const back = Math.min(t.out - d, 5 * dt); t.x += ((t.x - from[0]) / d) * back; t.z += ((t.z - from[1]) / d) * back; }
    if (dt > 0) {
      if (d >= t.out - 0.02) t.speed = toward(t.speed, Math.min(4, Math.hypot(t.x - x0, t.z - z0) / dt), 3, dt); else if (fast <= 0.3) t.speed = toward(t.speed, 0, 1, dt); t.usual = toward(t.usual, t.speed, 0.35, dt);
      t.change = clamp(Math.abs(t.speed - t.usual) * 2.2);
      const deep = runDepth(t.lure.spec, t.out, t.speed * MPH), bed = Math.max(0.1, -ground(t.x, t.z)), top = t.lure.spec.kind === 'top' || t.lure.spec.kind === 'bait';
      t.snag = !top && deep > bed - 0.05 && t.pull <= 0 ? t.snag + dt : Math.max(0, t.snag - dt * 2);
      t.depth = toward(t.depth, t.pull > 0 ? 0.3 : Math.min(deep, bed - 0.05), 1.1, dt);
    }
    const y = -t.depth, tip = () => { boat.group.updateMatrixWorld(true); t.rod.tipAt(v); return [v.x, v.y, v.z]; }, end = t.wide ? [t.bx, t.board.group.position.y + 0.1, t.bz] : [t.x, y, t.z], tug = t.snag > 0 ? 0.3 + 0.2 * Math.sin(time * 13) : 0;
    t.lure.group.position.set(t.x, y, t.z); t.lure.group.rotation.set(0, Math.atan2(from[0] - t.x, from[1] - t.z), 0); t.lure.update(dt, t.speed);
    boat.group.updateMatrixWorld(true);
    pull(t.rod, ...end, clamp(0.16 + fast * 0.03 + 0.03 * Math.sin(time * 5 + t.side * 2 + (t.wide ? 1 : 0)) + tug + t.pull * (0.7 + 0.2 * Math.sin(time * 23))));
    t.cord.lay(hang(tip(), end, t.pull > 0 ? 0.02 : t.wide ? 0.25 : 0.5, 22, t.wide ? 0.03 : -20), eye);
    t.lead?.lay(hang([t.bx, end[1] - 0.05, t.bz], [t.x, y, t.z], 0.1, 22, -20), eye);
  }

  const spotOf = () => boat.spots[Math.min(s.spot, boat.spots.length - 1)];
  const toBoat = (x, y, z) => v.set(x, y, z).applyMatrix4(q.copy(boat.group.matrixWorld).invert());
  /** Pulls rod `r`'s tip toward (x, y, z) in the world, `hard`. */
  function pull(r, x, y, z, hard) {
    r.tipAt(v); const d = new GFX.Vector3(x - v.x, y - v.y, z - v.z), e = r.group.matrixWorld.elements;
    const own = [0, 1, 2].map((i) => d.x * e[i * 4] + d.y * e[i * 4 + 1] + d.z * e[i * 4 + 2]);
    r.load(own, hard);
  }

  const api = {
    jake, state: s, line, towing, lines, board, string, tie, outfit, redraw, spotOf, toBoat, pull,
    get boat() { return boat; }, get rod() { return rod; }, get lure() { return lure; }, get holding() { return holding; },
    /** Where his feet are, in the world. */
    at() { return jake.group.getWorldPosition(new GFX.Vector3()); },
    head() { const p = api.at(); p.y += 1.62; return p; },
    tip(out = new GFX.Vector3()) { return rod.tipAt(out); },
    /** Gives him `fish` to hold up (or takes it from him: null). */
    show(fish) { if (holding) boat.group.remove(holding.group); holding = fish; if (fish) boat.group.add(fish.group); },
    /** Takes the roof off while it is between Jake and an `eye` in the world (null: puts it back). */
    uncover(eye) {
      if (!roofs.meshes.length) return;
      let hidden = false;
      if (eye) {
        const { min, max } = roofs.box, a = toBoat(eye.x, eye.y, eye.z).toArray(), p = api.at(), c = toBoat(p.x, p.y + 1.2, p.z).toArray();
        for (let i = 0; i <= 24 && !hidden; i++) { const [x, y, z] = a.map((w, j) => lerp(w, c[j], i / 24)); hidden = x > min.x - 0.3 && x < max.x + 0.3 && y < max.y + 0.3 && y > min.y && z > min.z - 0.3 && z < max.z + 0.3; }
      }
      for (const m of roofs.meshes) m.visible = !hidden;
    },
    /** Every frame, after the boat has moved. */
    update(dt, { aim = null, line: end = null, slack = 0, tension = 0, winding = 0, time = 0 } = {}) {
      s.time = time;
      const info = boat.info, spot = spotOf(), g = jake.group;
      rod.group.visible = s.mode === 'fish';
      if (s.mode === 'helm') {
        const { seat, floor, wheel, throttle, stand, tiller } = info.helm, { steer, throttle: push, speed } = boat.state;
        g.position.set(seat[0], floor, seat[2]); g.rotation.y = 0;
        const own = ([x, y, z]) => [x - seat[0], y - floor, z - seat[2]], bounce = Math.min(1, Math.abs(speed) / 14) * 0.012 * Math.sin(time * 17);
        const common = { time, steer, lean: clamp(speed / 16), seat: stand ? null : seat[1] - floor + bounce, look: null };
        // (A hand on a shaft `o`, `x` along it, its thumb toward `side` of it.)
        const held = (o, x, side) => { const at = v.set(x, 0, 0).applyEuler(o.rotation).add(o.position).toArray(), along = v.set(side, 0, 0).applyEuler(o.rotation).toArray(); return { at: own(at), along, out: [0, -0.2, 1], radius: 0.0145, ease: true }; };
        if (wheel) steerBy( { ...common, wheel: { ...wheel, at: own(wheel.at) }, throttle: throttle ? own(knobAt()) : null }, throttle ? knob.radius : 0);
        else if (tiller) atHelm(jake, { ...common, tiller: own(boat.tiller), turns: { chest: [0, -0.35, 0], spine: [0, -0.2, 0], head: [0, 0.5, 0] } });
        else {
          // Paddling (or rowing): the paddle goes in on one side and then the other, his hands on it.
          const p = boat.joints.paddles ?? [], rate = Math.abs(push) > 0.04 || Math.abs(steer) > 0.15 ? 4.4 : 0;
          s.stroke += dt * rate; s.lift = toward(s.lift, rate ? 1 : 0, 3, dt);
          const a = s.stroke, k = s.lift, tilt = Math.sin(a * 0.5) * 0.62 * k, sweep = Math.cos(a * 0.5) * 0.5 * k, grips = {}, up = info.paddle === 'paddle';
          if (up && p[0]) {
            const y = seat[1] + 0.45, z = seat[2] + 0.38;
            p[0].position.set(0, y, z); p[0].rotation.set(0, sweep * Math.sign(Math.sin(a * 0.5) || 1) * 0.45, tilt);
            for (const [H, m] of [['L', 1], ['R', -1]]) grips[H] = held(p[0], m * 0.30, -m);
          } else p.forEach((o, i) => {
            // (He faces the way he goes, so he pushes: the blades in the water as his hands go out, up out of it as they come back.)
            const m = i ? -1 : 1, r = 0.06 + 0.17 * Math.sin(a) * k, d = -0.04 + (-0.13 - 0.17 * Math.cos(a)) * k, [, oy, oz] = info.oarlocks[0], ox = m * Math.abs(info.oarlocks[0][0]);
            o.rotation.set(0, (m > 0 ? Math.PI : 0) + m * r, -d);
            // (Slid out through its lock till the two handles' ends just miss each other.)
            v.set(-0.22, 0, 0).applyEuler(o.rotation); o.position.set(ox + v.x, oy + v.y, oz + v.z);
            grips[m > 0 ? 'L' : 'R'] = held(o, 0.92, 1);
          });
          jake.pose({ clip: 'sit', t: 1, time, shift: [0, common.seat - 0.475 * 1, 0], grips, turns: { ...lowSeat(common.seat), spine: [0.08 + 0.12 * Math.sin(a) * k * (up ? 0.2 : 1), sweep * 0.25, 0], chest: [0, sweep * 0.3, tilt * 0.1] } });
        }
      } else {
        const sit = spot.sit ? spot.at[1] - (spot.floor ?? 0) : null;
        g.position.set(spot.at[0], spot.sit ? spot.floor ?? 0 : spot.at[1], spot.at[2]);
        // (The paddle laid by, along the side.)
        if (info.paddle === 'paddle' && boat.joints.paddles?.[0]) { const p = boat.joints.paddles[0]; p.position.set(-info.beam * 0.47, info.rest ?? 0.34, info.helm.seat[2] + 0.75); p.rotation.set(0, Math.PI / 2, 0); }
        if (aim !== null) s.yaw = wrap(aim - boat.state.heading);
        // He turns his feet to it, a little after the rod.
        s.face = sit === null ? s.face + wrap(s.yaw - s.face) * (1 - Math.exp(-6 * dt)) : 0;
        g.rotation.y = s.face;
        const yaw = clamp(wrap(s.yaw - s.face) + s.swing_ * 1, -1.5, 1.5);
        if (holding) {
          const big = holding.length;
          // Held out across him: a thumb in its lip and a hand under its tail; a small one, up by the lip in one.
          const small = big < 0.30, wag = Math.sin(time * 9) * smooth(0.55, 0.95, Math.sin(time * 1.3)) * 0.35, o = sit === null ? 1.22 : 0.98 + sit - 0.42, C = Math.cos(s.face), S = Math.sin(s.face), put = (x, y, z) => holding.group.position.set(g.position.x + x * C + z * S, g.position.y + y, g.position.z - x * S + z * C);
          holding.curl(wag * 0.6); holding.gape(0.55);
          const h = small ? 0.16 : big * 0.42;
          if (small) { put(-0.20, o + 0.18 - big * 0.49, 0.42); holding.group.rotation.set(-Math.PI / 2, s.face, 0, 'YXZ'); holding.group.rotation.order = 'YXZ'; } else { put(0, o, 0.44); holding.group.rotation.order = 'YXZ'; holding.group.rotation.set(-0.16, s.face - Math.PI / 2 - 0.12, 0); }
          jake.pose({ clip: 'idle', t: 1, time, ...(sit === null ? {} : { clip: 'sit', shift: [0, sit - 0.475, 0] }), turns: { ...(sit === null ? {} : lowSeat(sit)), head: [0.10, 0, 0], chest: [-0.06, 0, 0] }, grips: small ? { R: { at: [-0.20, o + 0.17, 0.42], along: [0, 1, 0], out: [0.3, 0, 1], radius: 0.014, ease: true } } : { R: { at: [-Math.min(0.26, h * 0.5), o - big * 0.115 + 0.040, 0.43], along: [-1, 0, 0.1], out: [0.1, 0.1, 1], radius: 0.042, ease: true }, L: { at: [Math.min(0.30, h * 0.62), o - big * 0.100 + 0.030, 0.43], along: [1, 0, 0.1], out: [-0.1, 0.1, 1], radius: 0.042, ease: true } } });
          rod.group.visible = false;
        } else angling.pose({ time, pitch: s.pitch, yaw, work: s.work, lean: s.lean, bend: s.bend, reach: s.reach ?? 0.2, seat: sit, expression: tension > 0.75 ? 'focused' : 'auto' });
      }
      boat.group.updateMatrixWorld(true);
      if (s.mode === 'fish' && !holding) {
        if (winding) rod.crank(dt * winding * 11);
        if (end) { pull(rod, end.x, end.y, end.z, clamp(tension)); boat.group.updateMatrixWorld(true); rod.tipAt(v); line.lay(hang([v.x, v.y, v.z], [end.x, end.y, end.z], slack, 32, end.floor ?? 0.01), world.camera.position.toArray()); } else rod.load([0, 0, -1], 0);
      }
      line.mesh.visible = s.mode === 'fish' && !!end && !holding;
      for (const t of lines) tow(t, dt, time);
    },
    /** What the boat does to the water it goes through. */
    churn(dt) {
      const b = boat.state, { length, beam } = boat.info, S = Math.sin(b.heading), C = Math.cos(b.heading), sp = Math.abs(b.speed);
      wake += dt;
      if (wake < 1 / 30) return;
      wake = 0;
      const on = (f, p) => [b.x + S * f + C * p, b.z + C * f - S * p], k = clamp(sp / 9);
      if (sp > 0.25) {
        const f = lerp(length * 0.34, -length * 0.02, b.plane);
        for (const m of [1, -1]) { water.poke(...on(f, m * beam * 0.42), 0.55, -0.055 * k - 0.012); if (sp > 2) water.froth(...on(f - 0.3, m * beam * (0.47 + 0.1 * k)), 0.35 + 0.2 * k, 0.35 + 0.6 * k * (0.7 + 0.3 * Math.random())); }
        water.poke(...on(-length * 0.5, 0), 0.7, 0.05 + 0.13 * k);
        if (boat.info.maxHp && sp > 1.5) for (let i = 0; i < 3; i++) water.froth(...on(-length * 0.5 - 0.4 - i * 0.6, (Math.random() - 0.5) * (0.5 + k * 0.7)), 0.45 + 0.25 * k, 0.5 + 0.5 * k);
      } else if (Math.random() < 0.04) water.poke(...on((Math.random() - 0.5) * length, (Math.random() < 0.5 ? 1 : -1) * beam * 0.5), 0.5, 0.03);
      if (!boat.info.maxHp && s.mode === 'helm' && s.lift > 0.3 && Math.abs(Math.sin(s.stroke * 0.5)) > 0.8) { const m = info_side(s.stroke); water.froth(...on(boat.info.helm.seat[2] + 0.4, m * (beam * 0.5 + 0.55)), 0.3, 0.6); water.poke(...on(boat.info.helm.seat[2] + 0.4, m * (beam * 0.5 + 0.55)), 0.35, 0.05); }
    },
    makeFish: (kind, length) => { const f = createFish(GFX, kind, { length }); sketch.add(f.group, { ink: 1.1 }); return f; },
    dropFish(f) { sketch.remove(f.group); f.dispose(); },
  };
  s.swing_ = 0;
  const info_side = (a) => (Math.sin(a * 0.5) > 0 ? -1 : 1);
  return api;
}

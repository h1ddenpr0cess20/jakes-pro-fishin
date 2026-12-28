/**
 * Repairs to boats whose models have parts that do not meet, or are torn: made on them as they are boarded. (The models are the engine's: when they
 * are put right there, this can go.) They are measured in meters, from the middle of the boat: x to the side, y up, z ahead.
 */
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v) => Math.min(1, Math.max(0, v));

export function mend(GFX, b) {
  const repairs = { center, drift, deepv, bass, kayak, canoe }[b.kind];
  if (repairs) repairs(GFX, tools(GFX, b));
}

/** What the repairs are made with. */
function tools(GFX, b) {
  const parts = []; b.group.traverse((o) => { if (o.isMesh) parts.push(o); });
  const all = (name) => parts.filter((o) => o.name === name), one = (name) => all(name)[0], at = (mesh) => mesh.geometry.attributes.position;
  /** What is found at each place along a part, from the stern to the bow: `pick` says what to keep of a place's points. */
  function along(mesh, pick) {
    const P = at(mesh), by = new Map();
    for (let i = 0; i < P.count; i++) { const z = P.getZ(i).toFixed(2); if (!by.has(z)) by.set(z, []); by.get(z).push([Math.abs(P.getX(i)), P.getY(i), P.getZ(i)]); }
    return [...by.values()].map(pick).sort((p, q) => p[2] - q[2]);
  }
  const lowest = (points) => points.reduce((a, c) => (c[1] < a[1] ? c : a));
  /** A point (how far out, how high) of such a line, anywhere along it. */
  function on(line, z) {
    const n = line.findIndex((p) => p[2] >= z), p = line[n < 0 ? line.length - 1 : Math.max(0, n - 1)], q = line[n < 0 ? line.length - 1 : n], t = q[2] > p[2] ? clamp((z - p[2]) / (q[2] - p[2])) : 0;
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  }

  /** A piece made of flat faces (each a fan of points), in the color of the part `like`, facing `out`. */
  function piece(name, like, faces, smooth = false) {
    const P = [], a = new GFX.Vector3(), c = new GFX.Vector3();
    for (const [points, out] of faces) for (let i = 1; i < points.length - 1; i++) {
      const [p, q, r] = [points[0], points[i], points[i + 1]]; a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); c.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]); a.cross(c);
      P.push(...p, ...(a.x * out[0] + a.y * out[1] + a.z * out[2] < 0 ? [...r, ...q] : [...q, ...r]));
    }
    const g = new GFX.BufferGeometry(); g.setAttribute('position', new GFX.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals();
    if (smooth) {
      // (Where faces on one side of the boat meet, they are shaded as one.)
      const N = g.attributes.normal, sum = new Map(), key = (i) => `${Math.sign(P[i - (i % 9)] + P[i - (i % 9) + 3] + P[i - (i % 9) + 6])} ${P[i].toFixed(3)} ${P[i + 1].toFixed(3)} ${P[i + 2].toFixed(3)}`;
      for (let i = 0; i < N.count; i++) { const k = key(i * 3), was = sum.get(k) ?? [0, 0, 0]; sum.set(k, [was[0] + N.getX(i), was[1] + N.getY(i), was[2] + N.getZ(i)]); }
      for (let i = 0; i < N.count; i++) { a.set(...sum.get(key(i * 3))).normalize(); N.setXYZ(i, a.x, a.y, a.z); }
    }
    const m = new GFX.Mesh(g, like.material); m.name = name; m.castShadow = like.castShadow; m.receiveShadow = like.receiveShadow; like.parent.add(m);
  }
  const mirrored = (points) => points.map(([x, y, z]) => [-x, y, z]);
  /** Lays a new surface over a floor that is torn, from edge to edge of it, as far as `to`. */
  function lay(old, to = Infinity) {
    const edge = along(old, (points) => [Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1])), points[0][2]]).filter((p, i, list) => p[2] < to && (!i || p[2] - list[i - 1][2] > 0.03));
    piece('deck floor', old, edge.slice(1).map((q, i) => { const p = edge[i]; return [[[-p[0], p[1], p[2]], [p[0], p[1], p[2]], [q[0], q[1], q[2]], [-q[0], q[1], q[2]]], [0, 1, 0]]; }));
    old.visible = false;
  }
  /** Takes the two inner sides of a boat on from where they stop, short of the stem, to where they meet: `z`, and no lower than `foot`. */
  function close(inside, z, foot) {
    const last = Math.max(...along(inside, (points) => points[0]).map((p) => p[2])), rows = along(inside, (points) => Object.assign([0, 0, points[0][2]], { points })).find((p) => p[2] === last).points.sort((p, q) => p[1] - q[1]);
    const [low, high] = [rows[0][1], rows[rows.length - 1][1]], up = (p) => lerp(foot, high, (p[1] - low) / (high - low)) + (p[1] === high ? 0.03 : 0), out = (p) => (p[1] === high ? [p[0] + 0.012, p[1] + 0.03, p[2]] : p), tip = (p) => (p[1] === high ? 0.014 : 0);
    piece('bow', inside, [...rows.slice(1).flatMap((q, i) => { const p = rows[i], face = [out(p), out(q), [tip(q), up(q), z], [tip(p), up(p), z]]; return [[face, [-1, 0, -0.5]], [mirrored(face), [1, 0, -0.5]]]; }), [[[-rows[0][0], rows[0][1], last], [rows[0][0], rows[0][1], last], [0, foot, z]], [0, 1, 0]]], true);
  }
  /** Points of an end, in the order they are joined round it. */
  const round = (points) => { const mx = points.reduce((s, p) => s + p[0], 0) / points.length, my = points.reduce((s, p) => s + p[1], 0) / points.length; return [...points].sort((p, q) => Math.atan2(p[1] - my, p[0] - mx) - Math.atan2(q[1] - my, q[0] - mx)); };
  /** A band from the edge of an end back over the part, `far` along the boat (a hair wider than it, so as not to flicker in it). */
  function skirt(like, ring, far) {
    const mx = ring.reduce((s, p) => s + p[0], 0) / ring.length, my = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    piece('stem', like, ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return [[p, q, [q[0], q[1], q[2] - far], [p[0], p[1], p[2] - far]], [(p[0] + q[0]) / 2 - mx, (p[1] + q[1]) / 2 - my, 0]]; }));
  }
  /** A strip down the stem, over the edges of the bottom, from `z` up to the height `top`, thinner toward it. */
  function cutwater(bottom, z, top) {
    const line = along(bottom, lowest).filter((p) => p[2] > z).map(([, y, z]) => [y, z, 0.018, 0.012]), [, end] = line[line.length - 1]; line.push([top - 0.025, end, 0.018, 0.009], [top, end, 0.004, 0.003]);
    piece('stem', bottom, line.slice(1).flatMap((q, i) => { const p = line[i], face = [[0, p[0] - 0.006, p[1] + p[3]], [0, q[0] - 0.006, q[1] + q[3]], [q[2], q[0], q[1] - 0.016], [p[2], p[0], p[1] - 0.016]]; return [[face, [1, 0, 0.4]], [mirrored(face), [-1, 0, 0.4]]]; }));
  }
  /** Closes a part at its very end (`way`: 1 the bow, -1 the stern), where its two sides stop just short of each other: from one height to another. With a `lip`, it goes that
   * far back over the part. (`facing`: from which side it is seen.) */
  function seal(mesh, { way = 1, from = -Infinity, to = Infinity, lip = 0, facing = way } = {}) {
    const P = at(mesh), rows = new Map(); let far = -Infinity;
    for (let i = 0; i < P.count; i++) far = Math.max(far, way * P.getZ(i));
    for (let i = 0; i < P.count; i++) if (way * P.getZ(i) > far - 0.002) { const y = P.getY(i).toFixed(3); rows.set(y, Math.max(rows.get(y) ?? 0, Math.abs(P.getX(i)))); }
    const z = way * (far + 0.002), edge = [...rows].map(([y, x]) => [x, Math.min(to, Math.max(from, +y)), z]).sort((p, q) => p[1] - q[1]);
    piece('stem', mesh, edge.slice(1).map((q, i) => { const p = edge[i]; return [[p, q, ...mirrored([q, p])], [0, 0, facing]]; }));
    if (lip) skirt(mesh, round([...edge, ...mirrored(edge)]), lip * way);
  }
  /** A block across the boat, in the color of the part `like`. */
  function block(like, [w, h, d], [y, z]) {
    const m = new GFX.Mesh(new GFX.BoxGeometry(w, h, d), like.material); m.name = 'stem'; m.position.set(0, y, z); m.castShadow = like.castShadow; m.receiveShadow = like.receiveShadow; like.parent.add(m);
  }
  return { all, one, at, along, lowest, on, piece, mirrored, lay, close, round, skirt, seal, block, cutwater };
}

/** The wooden drift boat: its floor was torn, and its sides stopped short of the stem, inside and out. It gets a stem post, as such boats have. */
function drift(GFX, { all, one, lay, close, block }) {
  const gunwale = one('gunwale'), floor = all('floor').find((o) => !/dark/.test(o.material.name)), inside = one('inside');
  if (floor) lay(floor);
  if (inside) close(inside, 2.43, 0.45);
  if (gunwale) { block(gunwale, [0.05, 0.63, 0.04], [0.73, 2.448]); block(gunwale, [0.1, 0.06, 0.07], [1.045, 2.44]); }
}

/** The deep-V: its sides stopped short of the stem, inside and out, and so did its gunwales and the rail on them. */
function deepv(GFX, { one, close, seal, block, cutwater }) {
  const bottom = one('hull bottom'), inside = one('liner'), side = one('hull side'), gunwale = one('gunwale'), rail = one('rub rail');
  if (inside) close(inside, 2.73, 0.6);
  if (bottom) cutwater(bottom, 2.4, 0.625);
  if (side) seal(side, { to: 0.79 });
  if (gunwale) seal(gunwale, { from: 0.78, lip: 0.02 });
  if (rail) block(rail, [0.135, 0.04, 0.04], [0.785, 2.8]);
}

/** The bass boat: its gunwales and the rail on them stopped short of each other at the stem. */
function bass(GFX, { one, piece, seal, block }) {
  const gunwale = one('gunwale'), deck = one('deck'), rail = one('rub rail');
  if (gunwale) seal(gunwale, { lip: 0.02 });
  // (And the deck did not reach the tip: the lake was seen there.)
  if (deck) piece('stem', deck, [[[[-0.085, 0.412, 3.03], [0.085, 0.412, 3.03], [0.05, 0.412, 3.12], [0.004, 0.412, 3.19], [-0.004, 0.412, 3.19], [-0.05, 0.412, 3.12]], [0, 1, 0]]]);
  if (rail) block(rail, [0.064, 0.04, 0.03], [0.435, 3.197]);
}

/** The kayak and the canoe: open in a slit at both ends. */
function kayak(GFX, { one, seal }) {
  for (const mesh of [one('hull'), one('deck')]) if (mesh) for (const way of [1, -1]) seal(mesh, { way });
}
function canoe(GFX, { one, seal }) {
  const hull = one('hull'), inside = one('inside');
  for (const way of [1, -1]) { if (hull) seal(hull, { way, to: 0.415 }); if (inside) seal(inside, { way, facing: -way }); }
}

/** The center console. */
function center(GFX, { all, one, at, along, lowest, on, piece, mirrored, lay, round, skirt, cutwater }) {
  const side = one('hull side'), bottom = one('hull bottom'), liner = one('liner'), gunwale = one('gunwale'), rail = one('rub rail'), deck = one('stern deck'), seat = all('bow seat box');
  if (!side || !bottom || !liner || !gunwale || !rail || !deck) return;
  const crease = along(side, lowest), keel = along(bottom, lowest), lip = along(gunwale, lowest);

  // ———— The liner. Its sides are three points high (foot, middle, top). Toward the bow, where the hull has a crease (its chine) that they have not,
  // they went straight across it and out: the middle is put just inside the crease. The foot goes in under the edge of the floor and the top up
  // behind the gunwale, or the lake is seen between them.
  const L = at(liner), index = [...liner.geometry.index.array], middle = new Map(), tops = new Set(), NEW = 2.95;
  for (let i = 0; i < index.length; i += 3) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) for (const [top, under] of [[index[i + p], index[i + q]], [index[i + q], index[i + p]]]) if (L.getZ(top) > 1.2 && L.getY(top) > 0.7 && L.getY(under) < 0.7 && Math.abs(L.getZ(top) - L.getZ(under)) < 0.02) middle.set(under, Math.sign(L.getX(top)));
  for (let i = 0; i < L.count; i++) if (L.getY(i) > 0.62) tops.add(i);
  for (let i = 0; i < L.count; i++) {
    const x = L.getX(i), y = L.getY(i), z = L.getZ(i), way = middle.get(i);
    if (z > NEW) continue;
    if (tops.has(i)) L.setXYZ(i, x + Math.sign(x) * 0.01, y + 0.05, z);
    else if (way) { const [cx, cy] = on(crease, z); if (cy > y) L.setXYZ(i, way * Math.max(0, cx - 0.05), cy, z); }
    else if (Math.abs(y - 0.06) < 0.005) L.setXYZ(i, Math.sign(x) * Math.max(0, Math.abs(x) - 0.02), 0.03, z);
  }
  // Its last half meter stopped short of the stem and was folded through itself: that much of it is new.
  const kept = []; for (let i = 0; i < index.length; i += 3) if ([0, 1, 2].every((k) => L.getZ(index[i + k]) < NEW)) kept.push(index[i], index[i + 1], index[i + 2]);
  liner.geometry.setIndex(kept);
  const walls = [], rows = new Map(); for (const i of new Set(kept)) if (L.getZ(i) > 1.5) { const z = L.getZ(i).toFixed(2); if (!rows.has(z)) rows.set(z, new Map()); rows.get(z).set(L.getY(i).toFixed(2), [Math.abs(L.getX(i)), L.getY(i)]); }
  for (const [z, points] of rows) walls.push({ z: +z, points: [...points.values()].sort((p, q) => p[1] - q[1]) });
  walls.sort((p, q) => p.z - q.z);
  const last = walls[walls.length - 1]; last.points[0][0] = 0; for (const i of new Set(kept)) if (Math.abs(L.getZ(i) - last.z) < 0.01 && L.getY(i) < 0.1) L.setX(i, 0);
  const across = ({ points }, y) => { const n = points.findIndex((p) => p[1] >= y); if (n < 1) return points[n < 0 ? points.length - 1 : 0][0]; const p = points[n - 1], q = points[n]; return lerp(p[0], q[0], clamp((y - p[1]) / (q[1] - p[1] || 1))); };
  const room = (y, z) => { const n = Math.max(1, walls.findIndex((w) => w.z >= z)), p = walls[n - 1], q = walls[n]; return lerp(across(p, y), across(q, y), clamp((z - p.z) / (q.z - p.z || 1))); };
  // (It begins a little way back, behind what is there: edge to edge, the join would show.)
  const fresh = [{ z: last.z - 0.06, points: last.points.map(([x, y], i) => [i ? room(y, last.z - 0.06) + 0.008 : 0, i === 0 ? 0.0 : y]) }, last];
  for (const z of [3.02, 3.1, 3.18, 3.26, 3.34, 3.42, 3.5, 3.58]) { const [cx, cy] = on(crease, z), [lx, ly] = on(lip, z); fresh.push({ z, points: [[0, lerp(Math.min(cy - 0.02, on(keel, z)[1] + 0.05), cy - 0.02, clamp((z - 3.1) / 0.2))], [Math.max(0, cx - 0.05), cy], [lx + (lx > 0.03 ? 0.008 : 0), ly + 0.05]] }); }
  walls.push(...fresh.slice(2));
  piece('liner bow', liner, fresh.slice(1).flatMap((q, i) => [0, 1].flatMap((r) => { const p = fresh[i], face = [[...p.points[r], p.z], [...q.points[r], q.z], [...q.points[r + 1], q.z], [...p.points[r + 1], p.z]]; return [[face, [-1, 0.6, -0.5]], [mirrored(face), [1, 0.6, -0.5]]]; })), true);

  // ———— The seat in the bow was wider than the boat is there and torn along its top. A new one, cut to fit: a step, and a cushion on it.
  const step = seat.find((o) => /cap/.test(o.material.name)), cushion = seat.find((o) => /seat/.test(o.material.name));
  if (step && cushion) {
    // (Its sides go a little way into the liner, so that it is the liner that ends it.)
    const line = (y, z, off = 0.01) => { const x = Math.max(0, room(y, z) + off); return [[-x, y, z], [x, y, z]]; };
    const sheet = (name, like, lines, out) => piece(name, like, lines.slice(1).map((q, i) => [[lines[i][0], lines[i][1], q[1], q[0]], Array.isArray(out[0]) ? out[i] : out]));
    sheet('bow seat', step, [line(0.03, 2.13), line(0.12, 2.13), line(0.2, 2.13), line(0.3, 2.13), line(0.42, 2.13), line(0.42, 2.2)], [[0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 1, 0]]);
    sheet('bow seat', cushion, [line(0.42, 2.16), line(0.475, 2.155), line(0.49, 2.175), ...[2.3, 2.45, 2.6, 2.75, 2.9, 3.0, 3.1, 3.18, 3.26].map((z) => line(0.49, z))], [[0, 0, -1], [0, 1, -1], ...Array(9).fill([0, 1, 0])]);
    // (And a line round the cushion, as the hatches have.)
    const ink = all('hatches').find((o) => /seam/.test(o.material.name));
    if (ink) {
      const edge = [2.175, 2.3, 2.45, 2.6, 2.75, 2.9, 3.0, 3.1, 3.18], out = (z) => Math.max(0, room(0.492, z) - 0.001), into = (z) => Math.max(0, out(z) - 0.011);
      const strips = edge.slice(1).flatMap((q, i) => { const p = edge[i], face = [[into(p), 0.492, p], [into(q), 0.492, q], [out(q), 0.492, q], [out(p), 0.492, p]]; return [[face, [0, 1, 0]], [mirrored(face), [0, 1, 0]]]; }), front = (y, z, h) => { const x = room(y, z); return [[[-x, y, z], [x, y, z], [x, y + h, z], [-x, y + h, z]], [0, 0.2, -1]]; };
      piece('bow seat', ink, [...strips, front(0.418, 2.1265, 0.009), front(0.474, 2.152, 0.009)]);
    }
    for (const mesh of seat) mesh.visible = false;
  }

  // ———— The floor was torn along its edges, like the seat.
  const old = all('floor').find((o) => /deck/.test(o.material.name));
  if (old) lay(old, 2.95);

  // ———— What was left open.
  /** The points of a part at one end of it (`way`: 1 the bow, -1 the stern) on the +x side, in the order they are joined round it. */
  const end = (mesh, way) => { const P = at(mesh), far = way * 3.65, out = new Map(); for (let i = 0; i < P.count; i++) if (P.getX(i) >= 0 && Math.abs(P.getZ(i) - far) < 0.004) out.set(`${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)}`, [P.getX(i), P.getY(i), P.getZ(i) + way * 0.002]); return [...out.values()]; };
  // The stem: the two sides of the hull stop short of each other, and so does what is on them.
  const nose = end(side, 1).sort((p, q) => p[1] - q[1]), brow = end(gunwale, 1).filter((p) => p[1] > 1.03).map(([x, y, z]) => [x, y, z + 0.006]);
  piece('stem', side, nose.slice(1).map((q, i) => { const p = nose[i]; return [[p, q, [-q[0], q[1], q[2]], [-p[0], p[1], p[2]]], [0, 0, 1]]; }));
  piece('stem', gunwale, [[round([...brow, ...mirrored(brow)]), [0, 0, 1]]]); skirt(gunwale, round([...brow, ...mirrored(brow)]), 0.014);
  // (And down it, a cutwater: over the edges of the bottom, which did not quite meet.)
  cutwater(bottom, 3.1, 0.93);
  const bar = new GFX.Mesh(new GFX.BoxGeometry(0.15, 0.036, 0.05), rail.material); bar.name = 'stem'; bar.position.set(0, 1.04, 3.645); bar.castShadow = rail.castShadow; bar.receiveShadow = rail.receiveShadow; rail.parent.add(bar);
  // The stern: the ends of the gunwales, and the gap between them and the deck there.
  const tail = round(end(gunwale, -1));
  piece('stern', gunwale, [[tail, [0, 0, -1]], [mirrored(tail), [0, 0, -1]]]);
  const run = lip.filter((p) => p[2] < -2.75), panels = run.slice(1).flatMap((q, i) => { const p = run[i], face = [[p[0] + 0.004, 0.49, p[2]], [q[0] + 0.004, 0.49, q[2]], [q[0] + 0.004, 0.65, q[2]], [p[0] + 0.004, 0.65, p[2]]]; return [[face, [-1, 0, 0]], [mirrored(face), [1, 0, 0]]]; });
  piece('stern', liner, panels);
  // (The deck there came out flush with the transom, and showed on it as a white line.)
  const D = at(deck); for (let i = 0; i < D.count; i++) if (D.getZ(i) < -3.6) D.setZ(i, -3.625);
  // (And toward the bow the hull came through the paint on it, in one spot on each side.)
  const paint = [...all('paint band'), ...all('paint sweep')];
  for (const mesh of paint) { const P = at(mesh), N = mesh.geometry.attributes.normal; for (let i = 0; i < P.count; i++) { const off = 0.004 * clamp((P.getZ(i) - 2.6) / 0.4); P.setXYZ(i, P.getX(i) + N.getX(i) * off, P.getY(i) + N.getY(i) * off, P.getZ(i) + N.getZ(i) * off); } }
  for (const mesh of [liner, deck, ...paint]) at(mesh).needsUpdate = true;
}

/** Simple solids gathered into a few big meshes, colored by the vertex: how all the scenery is built. */
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };

export class Mass {
  constructor(GFX) { this.GFX = GFX; this.p = []; this.n = []; this.c = []; this.i = []; this.colors = new Map(); }
  get count() { return this.p.length / 3; }
  rgb(hex) { if (Array.isArray(hex)) return hex; if (!this.colors.has(hex)) { const q = new this.GFX.Color(hex); this.colors.set(hex, [q.r, q.g, q.b]); } return this.colors.get(hex); }
  point(p, n, c) { this.p.push(...p); this.n.push(...n); this.c.push(...c); return this.count - 1; }
  /** Rings of points, `[radius, height, color]` each, about an upright at `at`; `out(j, i)` stretches each point's radius. */
  turn(at, rings, { sides = 7, twist = 0, lean = [0, 0], out = null, cap = true } = {}) {
    const first = this.count, n = rings.length;
    rings.forEach(([r, y, color], i) => {
      const a = rings[Math.max(0, i - 1)], b = rings[Math.min(n - 1, i + 1)], rise = b[1] - a[1], run = b[0] - a[0], c = this.rgb(color);
      for (let j = 0; j < sides; j++) { const t = (j / sides) * Math.PI * 2 + twist, k = r * (out ? out(j, i) : 1), N = unit([Math.cos(t) * rise, -run, Math.sin(t) * rise]); this.point([at[0] + Math.cos(t) * k + lean[0] * y, at[1] + y, at[2] + Math.sin(t) * k + lean[1] * y], N, c); }
    });
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = first + i * sides + j, b = first + i * sides + ((j + 1) % sides); this.i.push(a, a + sides, b, b, a + sides, b + sides); }
    if (cap) { const [, y, color] = rings[n - 1], m = this.point([at[0] + lean[0] * y, at[1] + y, at[2] + lean[1] * y], [0, 1, 0], this.rgb(color)); for (let j = 0; j < sides; j++) this.i.push(first + (n - 1) * sides + j, m, first + (n - 1) * sides + ((j + 1) % sides)); }
  }
  /** A box, its middle at `at`, turned `yaw`. */
  box(at, [w, h, d], color, yaw = 0, pitch = 0) {
    const c = this.rgb(color), C = Math.cos(yaw), S = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const to = ([x, y, z]) => { const y1 = y * cp - z * sp, z1 = y * sp + z * cp; return [x * C + z1 * S, y1, -x * S + z1 * C]; };
    for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const n = [0, 0, 0]; n[a] = s;
      const u = (a + 1) % 3, v = (a + 2) % 3, half = [w / 2, h / 2, d / 2], ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const o = [0, 0, 0]; o[a] = s * half[a]; o[u] = p * half[u]; o[v] = q * half[v]; const t = to(o); return this.point([at[0] + t[0], at[1] + t[1], at[2] + t[2]], to(n), c); });
      this.i.push(...(s > 0 ? [ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]] : [ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]]));
    }
  }
  /** A lump at `at`, `r` its half sizes, knocked about by `rough(dx, dy, dz)`; colored by how high up it is. */
  lump(at, r, low, high = low, { rough = null, sides = 9, rows = 6 } = {}) {
    const a = this.rgb(low), b = this.rgb(high), first = this.count;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) {
      const t = (i / rows) * Math.PI, f = ((j % sides) / sides) * Math.PI * 2, d = [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)], k = rough ? rough(...d) : 1, u = 0.5 + 0.5 * d[1];
      this.point([at[0] + d[0] * r[0] * k, at[1] + d[1] * r[1] * k, at[2] + d[2] * r[2] * k], unit(d.map((v, q) => v / r[q])), a.map((v, q) => v + (b[q] - v) * u));
      if (i < rows && j < sides) { const o = first + i * (sides + 1) + j, m = o + sides + 1; this.i.push(o, o + 1, m, o + 1, m + 1, m); }
    }
  }
  /** A flat blade from `at`, `tall`, bent over by `bend` [x, z]. */
  blade(at, tall, wide, bend, color, tip = color) {
    const a = this.rgb(color), b = this.rgb(tip), l = Math.hypot(...bend) || 1, s = [bend[1] / l, -bend[0] / l], n = unit([bend[0] / l, 0.4, bend[1] / l]), first = this.count, N = 3;
    for (let i = 0; i <= N; i++) { const t = i / N, w = wide * (1 - t) * 0.5 + 0.004, x = at[0] + bend[0] * t * t, z = at[2] + bend[1] * t * t, y = at[1] + tall * t, c = a.map((v, q) => v + (b[q] - v) * t); this.point([x + s[0] * w, y, z + s[1] * w], n, c); this.point([x - s[0] * w, y, z - s[1] * w], n, c); if (i) { const o = first + i * 2; this.i.push(o - 2, o - 1, o, o - 1, o + 1, o); } }
  }
  /** A stick from `a` to `b`. */
  stick(a, b, r, color, r2 = r, sides = 5) {
    const c = this.rgb(color), d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), u = unit(Math.abs(d[1]) > 0.9 ? [d[1], -d[0], 0] : [d[2], 0, -d[0]]), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], first = this.count;
    for (const [p, k] of [[a, r], [b, r2]]) for (let j = 0; j < sides; j++) { const t = (j / sides) * Math.PI * 2, n = [0, 1, 2].map((q) => u[q] * Math.cos(t) + v[q] * Math.sin(t)); this.point(p.map((w, q) => w + n[q] * k), n, c); }
    for (let j = 0; j < sides; j++) { const m = (j + 1) % sides; this.i.push(first + j, first + m, first + sides + j, first + m, first + sides + m, first + sides + j); }
    const m = this.point(b, d, c); for (let j = 0; j < sides; j++) this.i.push(first + sides + j, first + sides + ((j + 1) % sides), m);
  }
  /** A flat shape on the level at `y`, `edge` a list of [x, z] seen counterclockwise from above. */
  flat(y, edge, color, rim = color) {
    const a = this.rgb(color), b = this.rgb(rim), m = edge.reduce(([x, z], p) => [x + p[0] / edge.length, z + p[1] / edge.length], [0, 0]), first = this.point([m[0], y, m[1]], [0, 1, 0], a);
    for (const [x, z] of edge) this.point([x, y, z], [0, 1, 0], b);
    const area = edge.reduce((s, p, i) => { const q = edge[(i + 1) % edge.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    for (let i = 0; i < edge.length; i++) { const p = first + 1 + i, q = first + 1 + ((i + 1) % edge.length); this.i.push(first, ...(area > 0 ? [q, p] : [p, q])); }
  }
  mesh(material, name = 'scenery') {
    const { GFX } = this, g = new GFX.BufferGeometry();
    g.setAttribute('position', new GFX.BufferAttribute(Float32Array.from(this.p), 3));
    g.setAttribute('normal', new GFX.BufferAttribute(Float32Array.from(this.n), 3));
    g.setAttribute('uv', new GFX.BufferAttribute(new Float32Array(this.count * 2), 2));
    g.setAttribute('color', new GFX.BufferAttribute(Float32Array.from(this.c), 3));
    g.setIndex(new GFX.BufferAttribute(this.count > 65535 ? Uint32Array.from(this.i) : Uint16Array.from(this.i), 1));
    g.computeBoundingSphere();
    const m = new GFX.Mesh(g, material);
    m.name = name;
    return m;
  }
}

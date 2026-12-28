/** The page the pictures are laid on: the game's cream paper, its wobbly ink, its lettering, and the tricks done with prints. */
import { clamp01, ease, hash, mix } from './lens.js';

const PAPER = '#f3e8cd', CARD = '#f6eedb', INK = '#2b2a3a', RED = '#c4392e', TAU = 2 * Math.PI;

export function createPage(canvas) {
  const g = canvas.getContext('2d', { alpha: false }), sheet = () => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d') }; };
  const pile = sheet(), cel = sheet(), grain = sheet(), trail = Array.from({ length: 6 }, sheet);
  let W = 0, H = 0, u = 1, piled = -1, laid = -1;
  // The paper: flecks and a little hatching, always the same.
  grain.c.width = grain.c.height = 512; grain.g.fillStyle = PAPER; grain.g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const x = hash(i) * 512, y = hash(i + 0.3) * 512, l = 3 + 9 * hash(i + 0.6); grain.g.strokeStyle = i % 2 ? 'rgb(120 96 60 / 7%)' : 'rgb(255 252 240 / 34%)'; grain.g.lineWidth = 0.6 + hash(i + 0.8); grain.g.beginPath(); grain.g.moveTo(x, y); grain.g.lineTo(x + l, y - l * 0.7); grain.g.stroke(); }
  let weave = null;
  const paper = (k) => { k.fillStyle = weave ??= g.createPattern(grain.c, 'repeat'); k.fillRect(-W, -H, W * 3, H * 3); };

  /** A box as a hand draws it: its sides bowed and its corners missed, drawn again (`n`) now and then. */
  function box(k, x, y, w, h, n, rough = 1) {
    const r = Math.min(w, h) * 0.02 * rough + 1.2 * u, j = (i) => (hash(n * 9.1 + i) - 0.5) * r;
    k.beginPath(); k.moveTo(x + j(1), y + j(2));
    k.quadraticCurveTo(x + w / 2, y + j(3) * 1.6, x + w + j(4), y + j(5)); k.quadraticCurveTo(x + w + j(6) * 1.6, y + h / 2, x + w + j(7), y + h + j(8));
    k.quadraticCurveTo(x + w / 2, y + h + j(9) * 1.6, x + j(10), y + h + j(11)); k.quadraticCurveTo(x + j(12) * 1.6, y + h / 2, x + j(1), y + j(2)); k.closePath();
  }
  /** `c`, as much of its middle as fits, in the box. */
  const crop = (k, c, x, y, w, h) => { const s = Math.max(w / c.width, h / c.height), sw = w / s, sh = h / s; k.drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, x, y, w, h); };
  const ink = (k, wide) => { k.strokeStyle = INK; k.lineWidth = wide * u; k.lineJoin = k.lineCap = 'round'; k.stroke(); };
  const letter = (k, face, size) => { k.font = `${size}px ${face}, 'Comic Sans MS', cursive`; k.textAlign = 'center'; k.textBaseline = 'middle'; };

  /** A photograph, as the game prints them: `c` on a card with what it is written under it. `x`, `y` its middle and `w` how wide, in pixels. */
  function photo(k, c, { x, y, w, turn = 0, tag = null, tall = false }) {
    const h = w * (tall ? 1.05 : 0.68), m = w * 0.035, foot = tag ? w * 0.15 : m;
    k.save(); k.translate(x, y); k.rotate(turn);
    k.fillStyle = 'rgb(43 42 58 / 26%)'; k.fillRect(-w / 2 + 5 * u, -h / 2 + 7 * u, w, h + foot - m); k.fillStyle = CARD; k.fillRect(-w / 2, -h / 2, w, h + foot - m);
    crop(k, c, -w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m); box(k, -w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m, x + y, 0.3); ink(k, 1.6);
    if (tag) { k.fillStyle = INK; letter(k, 'Marker', w * 0.052); k.fillText(tag.name, 0, h / 2 + foot * 0.20 - m * 0.4, w * 0.9); k.fillStyle = '#b3322a'; letter(k, 'Marker', w * 0.044); k.fillText(tag.sub, 0, h / 2 + foot * 0.62 - m * 0.4, w * 0.9); }
    k.restore();
  }

  const api = {
    get size() { return [W, H]; },
    reset() { for (const s of [pile, ...trail]) { s.g.setTransform(1, 0, 0, 1, 0, 0); s.g.clearRect(0, 0, W, H); } piled = laid = -1; },
    fit() { if (canvas.width === W && canvas.height === H) return; W = canvas.width; H = canvas.height; u = Math.min(W, H) / 720; for (const s of [pile, cel, ...trail]) { s.c.width = W; s.c.height = H; } api.reset(); },
    /** Lays `plan`. `take(view)` takes one of its pictures and gives the canvas it is on, good until the next. */
    print(plan, take, { jolt = {}, boil = 0, k: key = 0 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      paper(g);
      g.translate(W / 2 + (jolt.x ?? 0) * u * 720, H / 2 + (jolt.y ?? 0) * u * 720); g.rotate(jolt.turn ?? 0); g.translate(-W / 2, -H / 2);
      const { effect } = plan, edge = 11 * u;
      const whole = (c) => { g.save(); box(g, edge, edge, W - 2 * edge, H - 2 * edge, boil, 0.35); g.clip(); g.drawImage(c, 0, 0); g.restore(); };
      const frame = () => { box(g, edge, edge, W - 2 * edge, H - 2 * edge, boil, 0.35); ink(g, 2.4); };
      if (plan.prints) {
        // One a beat, and each stays where it fell.
        const p = plan.prints[0], fell = clamp01(plan.age / 0.13), k = key;
        if (k !== piled) { if (piled >= 0) { pile.g.setTransform(1, 0, 0, 1, 0, 0); pile.g.drawImage(cel.c, 0, 0); } piled = k; }
        g.drawImage(pile.c, 0, 0);
        const c = take(p), w = p.size * (W < H ? W * 1.05 : H * 1.12), big = mix(1.35, 1, ease(fell)), put = (q, s) => photo(q, c, { x: p.x * W, y: p.y * H, w: w * s, turn: p.turn * s, tag: p.tag });
        cel.g.clearRect(0, 0, W, H); put(cel.g, 1); put(g, big);
        return;
      }
      if (plan.panels) {
        const n = plan.panels.length, rows = plan.rows || W < H, gap = 12 * u;
        plan.panels.forEach((v, i) => {
          const into = clamp01((plan.b - v.late) / 0.28); if (into <= 0) return;
          const w = rows ? W - 2 * gap : (W - (n + 1) * gap) / n, h = rows ? (H - (n + 1) * gap) / n : H - 2 * gap, k = 1 - (1 - into) ** 3, slide = (1 - k) * (i % 2 ? -1 : 1) * 1.1;
          const x = (rows ? gap : gap + i * (w + gap)) + (rows ? slide * W : 0), y = (rows ? gap + i * (h + gap) : gap) + (rows ? 0 : slide * H), c = take(v);
          g.save(); box(g, x, y, w, h, boil + i * 5, 0.5); g.clip(); crop(g, c, x, y, w, h); g.restore(); box(g, x, y, w, h, boil + i * 5, 0.5); ink(g, 3.2);
        });
        return;
      }
      const c = take(plan.views[0]);
      if (effect === 'mirror') {
        const s = cel; s.g.clearRect(0, 0, W, H); s.g.drawImage(c, 0, 0); g.save(); box(g, edge, edge, W - 2 * edge, H - 2 * edge, boil, 0.35); g.clip();
        g.drawImage(s.c, W / 2, 0, W / 2, H, W / 2, 0, W / 2, H); g.translate(W, 0); g.scale(-1, 1); g.drawImage(s.c, W / 2 - 1, 0, W / 2 + 1, H, W / 2 - 1, 0, W / 2 + 1, H);
        g.restore(); frame();
      } else if (effect === 'hall') {
        // He holds a fish in a picture of him holding a fish, and so on in: it goes one further in each two beats.
        const s = cel; s.g.clearRect(0, 0, W, H); s.g.drawImage(c, 0, 0); const tall = W < H, f = plan.speed - Math.floor(plan.speed), to = tall ? [0.5, 0.86] : [0.9, 0.52], base = tall ? W * 1.12 : Math.max(W * 1.08, H * 1.5);
        for (let i = 0; i < 9; i++) { const n = i - f, k = 0.5 ** n; photo(g, s.c, { x: W * (to[0] + (0.5 - to[0]) * k), y: H * (to[1] + (0.47 - to[1]) * k), w: base * k, turn: plan.turn * n * plan.side, tag: plan.tag, tall }); }
        frame(); return;
      } else if (effect === 'tunnel') {
        const now = Math.floor(plan.count + 1e-6), into = plan.count - now, s = cel; s.g.clearRect(0, 0, W, H); s.g.drawImage(c, 0, 0);
        if (now !== laid) { laid = now; const t = trail.pop(); t.g.clearRect(0, 0, W, H); t.g.drawImage(s.c, 0, 0); t.on = true; trail.unshift(t); }
        whole(s.c);
        // Each beat a print is let go, and falls at whoever is looking.
        for (let i = trail.length - 1; i >= 0; i--) if (trail[i].on) { const n = i + into; const k = 0.2 * 1.62 ** n; if (k < 2.2) { g.globalAlpha = clamp01((2.2 - k) / 0.5); photo(g, trail[i].c, { x: W / 2, y: H / 2, w: Math.min(W, H * 1.3) * k, turn: 0.16 * n, tall: W < H }); g.globalAlpha = 1; } }
      } else if (effect === 'wheel') {
        const bg = cel; bg.g.clearRect(0, 0, W, H); bg.g.drawImage(c, 0, 0); whole(bg.c);
        const f = take(plan.part), n = 9, r = Math.min(W, H) * 0.36; g.save(); box(g, edge, edge, W - 2 * edge, H - 2 * edge, boil, 0.35); g.clip();
        for (const [ring, out, k, way] of [[0, 1.55, 0.62, -1], [1, 0.98, 0.46, 1]]) for (let i = 0; i < n + (ring ? 0 : 4); i++) { const a = plan.turn * way + (i / (n + (ring ? 0 : 4))) * TAU; g.save(); g.translate(W / 2, H / 2); g.rotate(a); g.translate(0, -r * out); g.scale(way * k, k); g.drawImage(f, -W / 2, -H / 2); g.restore(); }
        g.drawImage(take(plan.over), 0, 0); g.restore(); frame();
      } else { whole(c); frame(); }
      if (plan.tag && !effect) { const { x, y, name, sub } = plan.tag, w = 330 * u; g.save(); g.translate(mix(0.5, x, W < H ? 0.3 : 1) * W, y * H); g.rotate(-0.03); box(g, -w / 2, -38 * u, w, 76 * u, boil, 1.6); g.fillStyle = PAPER; g.fill(); ink(g, 2.4); g.fillStyle = INK; letter(g, 'Marker', 21 * u); g.fillText(name, 0, -12 * u, w * 0.92); g.fillStyle = RED; letter(g, 'Marker', 22 * u); g.fillText(sub, 0, 17 * u); g.restore(); }
    },
    /** What is said, in the game's hand. `mouth` is where a bubble comes from. */
    say(s, age, t, mouth) {
      const { long } = s; if (age < 0 || age > long) return;
      g.save();
      if (s.alert) {
        const pop = age < 0.09 ? mix(0.2, 1.25, age / 0.09) : age < 0.2 ? mix(1.25, 1, (age - 0.09) / 0.11) : 1, size = Math.min(104 * u * (s.big ?? 1), (W * 1.5) / s.alert.length), f = Math.floor(t * 24), shake = s.shiver ? 5 * u : 0;
        g.globalAlpha = clamp01((long - age) / 0.12); g.translate((W < H ? 0.5 : s.x) * W + shake * (hash(f) - 0.5) * 2, s.y * H + shake * (hash(f + 0.5) - 0.5) * 2); g.rotate(-0.05); g.scale(pop, pop); letter(g, 'Brush', size); g.lineJoin = 'round'; g.lineWidth = size * 0.13; g.strokeStyle = PAPER; g.strokeText(s.alert, 0, 0); g.fillStyle = RED; g.fillText(s.alert, 0, 0);
      } else if (mouth) {
        const lines = s.bubble.split('\n'), size = 25 * u; letter(g, 'Marker', size);
        const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 44 * u, h = lines.length * size * 1.3 + 26 * u, k = ease(clamp01(age / 0.12)), x = Math.min(W - w / 2 - 24 * u, Math.max(w / 2 + 24 * u, mouth[0] + w * 0.32)), y = Math.max(h / 2 + 24 * u, mouth[1] - h / 2 - 92 * u), foot = y + h / 2, tx = Math.min(x + w * 0.3, Math.max(x - w * 0.3, mouth[0]));
        g.globalAlpha = k * clamp01((long - age) / 0.2); g.fillStyle = '#fffaf0';
        g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, [22 * u, 18 * u, 24 * u, 16 * u]); g.fill(); ink(g, 2.6);
        g.beginPath(); g.moveTo(tx - 11 * u, foot - 2 * u); g.lineTo(mix(tx, mouth[0], 0.7), Math.min(mouth[1] - 40 * u, foot + 34 * u)); g.lineTo(tx + 13 * u, foot - 2 * u); g.fill(); ink(g, 2.6); g.fillRect(tx - 10 * u, foot - 5 * u, 22 * u, 4 * u);
        g.fillStyle = INK; lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.3));
      }
      g.restore();
    },
    /** Strokes in from the edges, a few of ink among more of paper, `hard` 0 to 1. For the biggest things only. */
    burst(hard, boil) {
      if (hard < 0.03) return;
      const R = Math.hypot(W, H) / 2, n = 64; g.save(); g.setTransform(1, 0, 0, 1, W / 2, H / 2);
      for (let i = 0; i < n; i++) { const a = ((i + hash(i + boil)) / n) * TAU, reach = R * (1 - hard * (0.18 + 0.34 * hash(i * 3 + boil))), w = (3 + 11 * hash(i * 7 + boil)) * u * (0.5 + hard), c = Math.cos(a), s = Math.sin(a); g.fillStyle = i % 4 ? CARD : INK; g.beginPath(); g.moveTo(c * reach, s * reach); g.lineTo(c * R * 1.1 - s * w, s * R * 1.1 + c * w); g.lineTo(c * R * 1.1 + s * w, s * R * 1.1 - c * w); g.fill(); }
      g.restore();
    },
    /** Pencil strokes flying off something that has just been hit, at (x, y). */
    ticks(x, y, r, hard, boil) {
      if (hard < 0.08) return;
      g.save(); g.translate(x, y); g.lineCap = 'round';
      for (const [color, wide] of [[PAPER, 7], [INK, 2.8]]) for (let i = 0; i < 11; i++) { const a = ((i + 0.6 * hash(i + boil)) / 11) * TAU, near = r * (1.05 + 0.3 * (1 - hard)), far = near + r * (0.35 + 0.5 * hash(i * 5 + boil)) * hard; g.strokeStyle = color; g.lineWidth = wide * u; g.beginPath(); g.moveTo(Math.cos(a) * near, Math.sin(a) * near); g.lineTo(Math.cos(a) * far, Math.sin(a) * far); g.stroke(); }
      g.restore();
    },
    /** Fried: the page over itself, nearer. */
    echo(hard) { if (hard < 0.02) return; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); cel.g.clearRect(0, 0, W, H); cel.g.drawImage(canvas, 0, 0); for (const [k, a] of [[1.16, 0.2], [1.08, 0.3]]) { const q = 1 + (k - 1) * (0.4 + hard); g.globalAlpha = a; g.drawImage(cel.c, (W / 2) * (1 - q), (H / 2) * (1 - q), W * q, H * q); } g.restore(); },
    fade(k) { if (k <= 0) return; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = k; paper(g); g.restore(); },
  };
  return api;
}

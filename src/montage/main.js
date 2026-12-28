/** Low and Slow: the clock, the director, and the one strip of controls. `seek` draws any moment of it from the score and the reel alone. */
import { clamp01, mix } from './lens.js';
import { createPage } from './page.js';
import { REEL, sceneAt } from './reel.js';
import { BEAT, DURATION, feel, play, record } from './score.js';
import { createSet, motion } from './set.js';

const canvas = document.getElementById('page'), host = document.getElementById('lake'), strip = document.getElementById('strip'), asked = new URLSearchParams(location.search);
const still = asked.has('still'), stream = asked.has('stream'), AMOUNTS = ['Clean', 'Lines', 'Fried'], STEP = 1 / 30;
const WARDROBE = ['Bass Navy', 'Terracotta', 'Bubblegum', 'Hunter Orange', 'Swamp', 'Witness Protection'], PAINTS = [null, 'sunrise', 'cherry', 'largemouth', 'seafoam', 'midnight', 'terracotta'];
if (stream) document.body.classList.add('stream');

async function start() {
  const note = document.createElement('p'); strip.append(note); note.textContent = 'Launching the boats';
  function size() {
    const k = Math.min(still ? 4 : 1.5, devicePixelRatio || 1), most = still ? 1 : Math.min(1, Math.sqrt(2.4e6 / (innerWidth * innerHeight * k * k)));
    canvas.width = Math.round(innerWidth * k * most); canvas.height = Math.round(innerHeight * k * most); host.style.width = `${canvas.width}px`; host.style.height = `${canvas.height}px`;
  }
  size();
  await Promise.all(['20px Brush', '20px Marker'].map((f) => document.fonts.load(f).catch(() => null)));
  // (For a still, only who is wanted: `?only=A,B`.)
  const set = await createSet(host, { need: asked.get('only')?.split(',') ?? undefined, told: (n, of) => { note.textContent = `Launching the boats: ${n + 1} of ${of}`; } }), page = createPage(canvas), { renderer, world } = set, V = new world.GFX.Vector3();
  const fit = () => { renderer.setPixelRatio(1); renderer.setSize(canvas.width, canvas.height); page.fit(); };
  fit(); addEventListener('resize', () => { size(); fit(); at = -1; });
  // (All the fish there are, before anybody is watching.)
  const kinds = new Set(); for (const s of REEL) for (const l of s.leaps ?? []) kinds.add(`${l.kind} ${l.n ?? 0}`); for (const s of REEL) for (const w of s.cast) if (w.hold) kinds.add(`${w.hold} held`); kinds.add('largemouth big');
  if (!still) for (const k of kinds) { const [kind, n] = k.split(' '); set.fish(kind, n); }

  let amount = still ? 1 : matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, lap = 0, at = -1, simmed = 0, cur = null;
  if (asked.has('amount')) amount = Math.min(2, Math.max(0, +asked.get('amount') || 0));
  /** The next time round, everybody has something else on, and the boats have been painted. */
  const other = (outfit) => WARDROBE[(WARDROBE.indexOf(outfit) + lap) % 6];
  const castOf = (s) => (lap ? s.cast.map((w) => ({ ...w, wear: other(w.wear), paint: PAINTS[(lap + s.cast.indexOf(w) * 2 + (w.id === 'T' ? 3 : w.id === 'U' ? 1 : 0)) % 7] ?? w.paint })) : s.cast);

  // ———— what a scene is given to work with
  const holdAt = (w) => w.b.spots[w.state.spot];
  function context(s, t) {
    const beat = t / BEAT, b = beat - s.from, on = set.on, [W, H] = page.size, cuts = s.cuts ?? s.shots ?? [], k = cuts.filter((q) => q <= b + 1e-6).length;
    const c = {
      t, beat, b, u: clamp01(b / (s.to - s.from)), k, m: motion(t), w: on, fish: [], tall: W < H, shadows: set.shadows,
      on: (i, p) => set.local(on[i], p), turn: (i, p) => { const o = set.local(on[i], [0, 0, 0]); return set.local(on[i], p).map((v, n) => v - o[n]); },
      head: (i) => { const { jake } = on[i].skipper; return V.set(...jake.skeleton.point('head', [0, 1.60, 0.03])).applyMatrix4(jake.group.matrixWorld).toArray(); },
      hands: (i) => (on[i].handle ??= find(on[i].skipper.rod.group, 'reel handle') ?? on[i].skipper.rod.group).getWorldPosition(V).toArray(),
      deck: (i) => holdAt(on[i])?.at[1] ?? 0, stand: (i) => holdAt(on[i])?.at[2] ?? 0,
      wear: (i, outfit) => set.wear(on[i].a, lap ? other(outfit) : outfit),
      board: (i, n) => on[i].skipper.lines.filter((l) => l.board)[n].board.group.position.toArray(), lure4: (i, n) => { const l = on[i].skipper.lines[n]; return [l.x, 0, l.z]; },
      pull: (i, n, yes) => { on[i].skipper.lines[n].pull = yes ? 1 : 0; },
      lure: (i, p) => { const { group } = on[i].skipper.lure; group.visible = true; group.position.set(...p); },
      panels: (list, rows = false) => ({ panels: list, rows, b }),
      put(kind, n, { at: p, way = 0, pitch = 0, roll = 0, size: long = 1, gape = 0.5, curl = 0, bare = false }) {
        const f = set.fish(kind, n); if (Boolean(f.bare) !== bare) { f.bare = bare; f.group.traverse((o) => { if (o.isMesh && / ink$|line/.test(`${o.name} ${o.material.name}`)) o.visible = !bare; }); } f.group.visible = true; f.group.position.set(...p); f.group.rotation.set(pitch, way, roll); f.group.scale.setScalar(long); f.gape(gape); f.curl(curl); f.group.updateMatrixWorld(true);
        return { fish: f, at: p, lip: set.lipOf(f), from: (q) => V.set(...q).applyMatrix4(f.group.matrixWorld).toArray() };
      },
    };
    return c;
  }
  const find = (group, name) => { let found = null; group.traverse((o) => { if (o.name === name) found ??= o; }); return found; };
  const leapAt = (l, b) => { const u = (l.now ?? 0) + ((b - l.at) / l.long) * (1 - (l.now ?? 0)); return b < l.at - 1e-6 || u > 1 ? null : u; };
  /** The fish that are out of the water. */
  function leaping(s, c) {
    c.fish = (s.leaps ?? []).map(() => ({ lip: null }));
    (s.leaps ?? []).forEach((l, i) => {
      const u = leapAt(l, c.b); if (u === null) return;
      const p = c.on(l.by ?? 0, [mix(l.from[0], l.to[0], u), 4 * l.high * u * (1 - u) - 0.12 * l.size, mix(l.from[1], l.to[1], u)]), d = c.turn(l.by ?? 0, [l.to[0] - l.from[0], 0, l.to[1] - l.from[1]]), far = Math.hypot(d[0], d[2]);
      c.fish[i] = c.put(l.kind, l.n ?? 0, { at: p, way: Math.atan2(d[0], d[2]), pitch: -Math.atan2(4 * l.high * (1 - 2 * u), Math.max(far, l.high * 1.4)), roll: 0.35 * Math.sin(c.t * 9 + i * 2) + (l.kind === 'goldfish' ? 0 : 0.35 * (i % 2 ? 1 : -1)), size: l.size, gape: l.kind === 'trout' ? 0.2 : 0.75, curl: 0.75 * Math.sin(c.t * 15 + i * 1.7) });
      if (l.tow !== undefined) { const line = set.on[0].skipper.lines[l.tow], q = c.fish[i].lip; if (line) { line.x = q[0]; line.z = q[2]; line.depth = -q[1]; } }
    });
  }
  /** What falls in the water between beats `a` and `b` of a scene. */
  function wetting(s, a, b) {
    const { water } = set, hit = (q) => q > a - 1e-6 && q <= b - 1e-6 + (b === a ? 1 : 0), drop = (by, x, z, r) => { const p = set.local(set.on[by ?? 0], [x, 0, z]); water.splash(p[0], p[2], r); };
    for (const l of s.leaps ?? []) { if (hit(l.at)) drop(l.by, mix(l.from[0], l.to[0], l.now ?? 0), mix(l.from[1], l.to[1], l.now ?? 0), l.tow !== undefined || s.leaps.length > 6 ? 0.9 : 0.5 + Math.min(3, l.size * (l.kind === 'goldfish' ? 0.3 : 1.1))); if (hit(l.at + l.long)) drop(l.by, ...l.to, l.tow !== undefined || s.leaps.length > 6 ? 1.1 : 0.6 + Math.min(4, l.size * (l.kind === 'goldfish' ? 0.3 : 1.3))); }
    for (const q of s.splash ?? []) if (hit(q.at)) drop(q.by, ...q.to, q.size);
    const r = s.ripple; if (r && Math.floor(b / r.every) !== Math.floor(a / r.every)) { const p = set.local(set.on[r.by], [r.to[0], 0, r.to[1]]); water.poke(p[0], p[2], 0.5 * (r.size ?? 1), 0.16); if (r.size > 2) water.poke(p[0], p[2], 0.8 * r.size, 0.2); }
  }

  // ———— the director
  const suits = (s) => castOf(s).every((w) => { const a = set.cast[w.id]; return (w.id === 'T' || w.id === 'U' || !w.boat || a.boat === w.boat) && (w.paint ?? null) === a.paint; });
  let getting = null;
  /** Has whoever is wanted at `t` change boats. */
  async function ready(t) { const s = REEL[sceneAt(t / BEAT)]; if (!suits(s)) await set.ready(castOf(s)); }
  /** While this scene is on, whoever is in the next and not in this gets into what they need. */
  function prepare(i) { if (getting) return; const next = REEL[(i + 1) % REEL.length], who = castOf(next).filter((w) => set.idle(w.id)); getting = set.ready(who).catch((e) => console.error(e)).finally(() => { getting = null; }); }

  function seek(t) {
    const beat = t / BEAT, i = sceneAt(beat), s = REEL[i], began = s.from * BEAT, fresh = cur !== i || t < simmed - 1e-6 || t - simmed > 1.2;
    if (fresh) {
      if (!suits(s)) { ready(t); return; }
      page.reset(); cur = i; simmed = began; at = began;
      const cast = castOf(s); set.begin({ ...s, cast }, s.from + 1 + lap * 997);
      // A little run up, so that wakes and lines are where they would be. (Nobody goes anywhere by it.)
      const lead = cast.some((w) => w.speed) ? 14 : 4, from = set.on.map((w) => [w.b.state.x, w.b.state.z]);
      set.on.forEach((w) => { const v = (w.speed ?? 0) * lead * STEP; w.b.state.x -= Math.sin(w.b.state.heading) * v; w.b.state.z -= Math.cos(w.b.state.heading) * v; });
      for (let n = lead; n > 0; n--) set.step(s, STEP, 40 + began - n * STEP, 0, () => {});
      void from; set.fated(() => wetting(s, 0, 0));
      if (!still) setTimeout(() => cur === i && prepare(i), 60);
      // What has fallen on the page before now has to fall again.
      if (s.piled || s.effect === 'tunnel' || s.name === 'tunnel') for (let q = 0; s.from + q < beat - 0.02; q++) if (s.from + q + 0.9 < beat) seekOn(s, (s.from + q + 0.9) * BEAT);
    }
    seekOn(s, t);
  }
  function seekOn(s, t) {
    const began = s.from * BEAT, dt = Math.max(0, t - simmed), n = Math.ceil(dt / STEP - 1e-6);
    for (let q = 0; q < n; q++) { const b0 = (simmed - began) / BEAT; simmed += dt / n; const b1 = (simmed - began) / BEAT; set.step(s, dt / n, 40 + simmed, b1, () => wetting(s, b0, b1)); }
    const c = context(s, t), time = 40 + t, [W, H] = page.size, dark = s.hour > 19 || c.b < 0;
    for (const f of set.pool.values()) if (!set.on.some((w) => w.skipper.holding === f)) f.group.visible = false;
    set.shadows([]); leaping(s, c); s.play(c); set.pose(time, dt || (c.b < 0.01 ? STEP : 0)); const plan = s.play(c);
    const loud = amount, low = feel('kick', t, 0.07), sharp = feel('snare', t, 0.07), crash = Math.max(feel('crash', t, 0.2), feel('chomp', t, 0.25)), boil = Math.floor(t * 8), f = Math.floor(t * 30 + 1e-6), sway = s.cuts || s.crash ? 1 : 0.55;
    let marks = null;
    const take = (view) => { const shot = set.shoot({ hour: s.hour, ...view }, W, H, t, time, { zoom: loud ? 1 + sway * (0.035 * low + 0.02 * sharp) + 0.07 * crash : 1, shake: 1 }); marks ??= spots(s, c, view, W, H); return shot; };
    const loudest = loud ? 1 : 0;
    page.print({ ...plan, age: c.b - (s.cuts?.[c.k - 1] ?? 0) }, take, { boil, k: c.k, jolt: { x: 0.006 * loudest * sway * sharp * (f % 2 ? 1 : -1), y: 0.007 * loudest * sway * low + 0.016 * loudest * crash, turn: 0.003 * loudest * sway * sharp * (f % 2 ? -1 : 1) } });
    if (loud && marks && !plan.effect && !plan.panels && !plan.prints) for (const [x, y, r] of marks.hits) page.ticks(x, y, r, Math.max(sharp, crash), Math.floor(t * 12));
    if (loud) page.burst(crash * (dark && s.name === 'nothing' ? 0.6 : 1), Math.floor(t * 12));
    if (loud > 1) page.echo(low + 0.6 * sharp + crash);
    for (const q of s.say ?? []) page.say({ ...q, long: q.long * BEAT }, (c.b - q.at) * BEAT, t, q.bubble ? marks?.mouth : null);
    page.fade(plan.fade ?? 0); if (s.from === 0) page.fade(1 - clamp01(c.b / 1.2));
    set.shadows([]);
  }
  /** Where, on the picture just taken, the fish on his line is hit, and his mouth. */
  function spots(s, c, view, W, H) {
    const hits = []; for (const f of c.fish) if (f.lip && !s.quiet) { const p = set.seen(f.lip, W, H), q = set.seen(f.at, W, H); if (p && q && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) hits.push([p[0], p[1], Math.min(H * 0.12, Math.max(H * 0.02, Math.hypot(p[0] - q[0], p[1] - q[1]) * 0.35))]); }
    return { hits: hits.length > 2 ? [] : hits, mouth: set.seen(c.head(view.who ?? 0), W, H) };
  }
  window.film = { canvas, duration: DURATION, cuts: REEL.map((s) => s.from * BEAT), reset() { cur = null; at = -1; page.reset(); }, seek, ready, sound: record, set, context: () => context(REEL[cur], at), lap: (n) => { lap = n; }, reel: REEL };
  if (still) { note.textContent = ''; strip.remove(); return; }

  // ———— live: the clock is the sound's when there is sound (what is heard, not what is set going), and the page's own when there is not.
  let ctx = null, out = null, song = null, start0 = 0, held = 0, running = true, heard = false;
  const clock = () => (ctx && heard ? ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) : performance.now() / 1000);
  function go(from) { song?.stop(); song = null; start0 = clock() - from; if (heard) { const when = ctx.currentTime + 0.06; start0 = when - from; song = play(ctx, out, when, from); song.more(from + 2); } running = true; paint(); }
  function stop() { held = clock() - start0; song?.stop(); song = null; running = false; paint(); }
  async function sound(on) {
    const now = running ? clock() - start0 : held;
    if (on && !ctx) { ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 5; const g = ctx.createGain(); g.gain.value = 0.8; out.connect(g).connect(ctx.destination); ctx.onstatechange = () => { if (stream && ctx.state !== 'running') ctx.resume().catch(() => null); }; }
    if (on) await ctx.resume();
    const first = on && !heard && lap === 0 && now < 30; heard = on;
    if (running) go(first ? 0 : Math.max(0, Math.min(DURATION - 0.1, now))); else { song?.stop(); song = null; held = now; }
    paint();
  }
  note.remove();
  const button = (label, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  const toggle = () => (running ? stop() : go(held)), playing = button('', toggle), noisy = button('', () => sound(!heard)), amounts = AMOUNTS.map((n, i) => button(n, () => { amount = i; paint(); })), group = document.createElement('span'), lake = document.createElement('a');
  group.setAttribute('role', 'group'); group.setAttribute('aria-label', 'How much is thrown about'); group.append(...amounts); lake.href = './'; lake.textContent = 'Go fishing';
  strip.append(playing, noisy, group, lake);
  function paint() { playing.textContent = running ? 'Pause' : 'Play'; noisy.textContent = heard ? 'Sound off' : 'Sound on'; noisy.classList.toggle('call', !heard); amounts.forEach((b, i) => b.setAttribute('aria-pressed', String(i === amount))); }
  let quiet = 0;
  const wake = () => { strip.classList.remove('away'); clearTimeout(quiet); quiet = setTimeout(() => running && !strip.matches(':focus-within') && strip.classList.add('away'), heard ? 2600 : 20000); };
  for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake);
  addEventListener('keydown', (e) => { if (e.target.closest?.('button, a') && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === ' ') { e.preventDefault(); toggle(); } else if (e.key === 'm' || e.key === 'M') sound(!heard); else if ('123'.includes(e.key)) { amount = +e.key - 1; paint(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const now = running ? clock() - start0 : held, b = Math.max(0, Math.min(252, (Math.floor(now / BEAT / 4) + (e.key === 'ArrowRight' ? 4 : -4)) * 4)); if (running) go(b * BEAT); else held = b * BEAT; } });
  // (Out of sight it stops, and goes on from there. On a stream nobody ever looks away. If the graphics die there, it starts over.)
  let hid = false; if (!stream) document.addEventListener('visibilitychange', () => { if (document.hidden && running) { hid = true; stop(); } else if (!document.hidden && hid) { hid = false; go(held); } });
  if (stream) { renderer.domElement.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 1500)); sound(true).catch(() => null); addEventListener('pointerdown', () => sound(true), { once: true }); }
  paint(); wake(); go(0);
  requestAnimationFrame(function loop() {
    requestAnimationFrame(loop);
    if (!running) return;
    const t = clock() - start0;
    if (t >= DURATION) { lap++; go(0); return; }
    song?.more(t + 2);
    try { seek(Math.max(0, t)); } catch (e) { console.error(e); if (stream) setTimeout(() => location.reload(), 1500); else { stop(); throw e; } }
  });
}

start().catch((e) => { console.error(e); strip.textContent = `The lake would not draw itself: ${e.message}`; });

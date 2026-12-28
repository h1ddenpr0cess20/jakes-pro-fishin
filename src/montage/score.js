/**
 * The one clock and the one list. Every sound, move, cut, splash and mark is read from `EVENTS`: nothing listens to anything. The tune is
 * the game's own (sound.js), slowed down, its roots given to the fishing line: it is a bass line. The snare is a wet tail on a deck, the
 * hats are the reel, and there is one whistle in it.
 */
export const BPM = 96, BEAT = 60 / BPM, BARS = 64, BEATS = BARS * 4, DURATION = BEATS * BEAT;
const ROOTS = [43, 48, 43, 50, 40, 48, 50, 43];
const CHORDS = [[55, 59, 62], [55, 60, 64], [55, 59, 62], [54, 57, 62], [55, 59, 64], [55, 60, 64], [57, 60, 66], [55, 59, 62]], ROLL = [0, 2, 1, 2, 0, 2, 1, 2];
const TOP = [[74, 71, null, 67], [72, null, 76, 74], [71, null, 74, null], [69, 66, null, 69], [71, null, 67, null], [72, 76, null, 79], [78, null, 74, 72], [71, null, null, null]];
/** The mouth shuts on everything, the music too; and what comes back up. */
export const WHISTLE = 200, CHOMP = 240, POP = 245;

/** The song: from which bar, and what plays. `beat` 0 none, 1 half, 2 all of it; `pick` the game's finger picking; `heart` in place of drums. */
export const SONG = [
  { from: 0, bass: 1, pick: 1 }, { from: 4, bass: 1, pick: 1, reel: 1 }, { from: 6, bass: 1, pick: 1, reel: 1, beat: 1 },
  { from: 8, bass: 1, reel: 2, beat: 2 }, { from: 12, bass: 1, reel: 2, beat: 2, top: 1 }, { from: 16, bass: 2, reel: 2, beat: 2, top: 1 },
  { from: 23, bass: 1, pick: 1 }, { from: 28, bass: 1, reel: 2, beat: 2, top: 1 }, { from: 31, bass: 2, reel: 2, beat: 2, top: 1 },
  { from: 36, bass: 1, heart: 1 }, { from: 40, bass: 1, reel: 2, beat: 2, pick: 1 }, { from: 44, bass: 2, reel: 2, beat: 2, top: 1, pick: 1 },
  { from: 48, bass: 1, heart: 1, reel: 1 }, { from: 50, heart: 1 }, { from: 52, bass: 2, reel: 2, beat: 2, top: 1, pick: 1 }, { from: 58, bass: 1, heart: 1 }, { from: 59, heart: 1 }, { from: 60 },
];
const CRASHES = [8, 16, 28, 40, 44, 52], FILLS = [15, 27, 35, 43, 51, 57];
/** [beat, steps over the root, how hard, how many loops the string stands in]. */
const LINE = [[0, 0, 1, 1], [0.76, 0, 0.6, 1], [1.5, 12, 0.7, 3], [2.5, 7, 0.85, 2], [3.5, 10, 0.55, 2]];
const BUSY = [[0, 0, 1, 1], [0.5, 12, 0.6, 3], [0.76, 0, 0.6, 1], [1.5, 12, 0.7, 3], [2, 7, 0.6, 2], [2.5, 0, 0.9, 1], [3, 7, 0.6, 2], [3.5, 10, 0.7, 2], [3.76, 11, 0.5, 2]];

function write() {
  const out = [], put = (kind, beat, force, more = {}) => out.push({ kind, beat, time: beat * BEAT, force, ...more });
  for (let bar = 0; bar < 60; bar++) {
    const s = SONG.filter((q) => q.from <= bar).pop(), b = bar * 4, n = bar % 8, root = ROOTS[n] - 12, fill = FILLS.includes(bar);
    if (s.bass) for (const [at, up, force, loops] of bar < 2 ? [LINE[0], LINE[3]] : s.bass > 1 ? BUSY : LINE) put('bass', b + at, force, { note: root + up, loops });
    if (s.pick) ROLL.forEach((c, i) => put('pick', b + i / 2, i % 4 ? 0.55 : 0.8, { note: CHORDS[n][c] }));
    if (s.beat) { put('kick', b, 1); put('kick', b + 2.5, 0.9); if (bar % 2) put('kick', b + 1.76, 0.55); if (s.beat > 1) { put('snare', b + 1, 0.85); put('snare', b + 3, 1); } }
    if (s.heart) for (const [at, f] of [[0, 1], [0.4, 0.6], [2, 1], [2.4, 0.6]]) put('kick', b + at, f, { deep: true });
    if (s.reel) for (let i = 0; i < 16; i++) if (s.reel > 1 || i % 4 === 2) put('click', b + i / 4 + (i % 2 ? 0.02 : 0), i % 4 === 0 ? 0.7 : i % 4 === 2 ? 1 : 0.4);
    if (s.top) TOP[n].forEach((q, i) => { if (q) put('top', b + i, 0.7, { note: q }); });
    if (CRASHES.includes(bar)) put('crash', b, 1);
    if (fill) for (let i = 0; i < 4; i++) put('roll', b + 3 + i / 4, 0.35 + 0.15 * i);
  }
  put('whistle', WHISTLE, 1, { long: 0.35 }); put('whistle', WHISTLE + 0.6, 1, { long: 2.6 });
  for (let i = 0; i < 16; i++) put('roll', CHOMP - 4 + i / 4, 0.12 + 0.055 * i);
  put('chomp', CHOMP, 1);
  put('plop', POP, 1); put('bass', 248, 0.6, { note: 31, loops: 1 }); put('pick', 250, 0.6, { note: 62 }); put('pick', 250.5, 0.5, { note: 59 }); put('pick', 251, 0.7, { note: 55 }); put('bass', 252, 0.5, { note: 31, loops: 1 });
  return out.sort((p, q) => p.beat - q.beat);
}
export const EVENTS = Object.freeze(write());
const of = {}; for (const e of EVENTS) (of[e.kind] ??= []).push(e);
export const all = (kind) => of[kind] ?? [];
/** The ones of `kind` from `before` seconds ago to `after` seconds on. */
export const near = (kind, t, before, after = 0) => all(kind).filter((e) => e.time > t - before && e.time <= t + after + 1e-6);

/** How much of the last `kind` is left at `t` seconds, dying away over `tau`. */
export const feel = (kind, t, tau) => near(kind, t, tau * 7).reduce((v, e) => Math.max(v, e.force * Math.exp((e.time - t) / tau)), 0);
/** The same for a body: it gathers for `before` seconds, is there on the beat, and gives over `after`. */
export const swing = (kind, t, before, after) => near(kind, t, after * 7, before * 7).reduce((v, e) => { const d = t - e.time; return Math.max(v, e.force * (d < 0 ? Math.exp(d / before) : Math.exp(-d / after))); }, 0);
/** The beats in `bar` a cut may fall on: the drums that are hit there. */
export const accents = (bar) => [...new Set([...all('kick'), ...all('snare')].map((e) => e.beat - bar * 4).filter((b) => b > 0.2 && b < 4))].sort((a, b) => a - b);

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
/**
 * Plays it on `ctx` into `out`, from `from` seconds in, that being `at` on its clock. `more(until)` sets going what comes before `until` seconds
 * in: all of it for the film, a little at a time live. `stop()` stops what is going.
 */
export function play(ctx, out, at = 0, from = 0) {
  const rate = ctx.sampleRate, noise = ctx.createBuffer(1, rate, rate), d = noise.getChannelData(0);
  let s = 7; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = (s / 2147483648) - 1; }
  const live = new Set(), keep = (n) => { live.add(n); n.onended = () => live.delete(n); }, pan = (v) => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
  // A little room, for the plucks and the snare: two echoes off a far shore.
  const room = ctx.createGain(), wet = ctx.createGain(); wet.gain.value = 0.32; wet.connect(out);
  for (const [time, side] of [[BEAT * 0.75, -0.7], [BEAT * 1.5, 0.7]]) { const e = ctx.createDelay(2), f = ctx.createBiquadFilter(), back = ctx.createGain(); e.delayTime.value = time; f.frequency.value = 1700; back.gain.value = 0.34; room.connect(e); e.connect(f); f.connect(back).connect(e); f.connect(pan(side)).connect(wet); }
  const env = (t, peak, attack, long) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0002, t + long); return g; };
  const tone = (t, f0, f1, type, peak, long, { attack = 0.002, slide = 0.08, to = [out] } = {}) => { const o = ctx.createOscillator(), g = env(t, peak, attack, long); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + slide); o.connect(g); to.forEach((n) => g.connect(n)); o.start(t); o.stop(t + long + 0.02); keep(o); return o; };
  const hiss = (t, type, f, q, peak, long, { to = [out], sweep = f } = {}) => { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = env(t, peak, 0.001, long); n.buffer = noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (sweep !== f) b.frequency.exponentialRampToValueAtTime(sweep, t + long); n.connect(b).connect(g); to.forEach((x) => g.connect(x)); n.start(t, (t * 0.37) % 0.8); n.stop(t + long + 0.02); keep(n); };
  let next = EVENTS.findIndex((e) => e.time >= from - 1e-6); if (next < 0) next = EVENTS.length;
  function more(until) { for (; next < EVENTS.length && EVENTS[next].time < until; next++) {
    const e = EVENTS[next], t = at + e.time - from, F = e.force;
    if (e.kind === 'bass') {
      // Wound string: a saw that closes as it dies, its weight an octave of sine under it, and the finger coming off.
      const f = hz(e.note), o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = env(t, 0.30 * F, 0.004, 1.15);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); b.type = 'lowpass'; b.Q.value = 5; b.frequency.setValueAtTime(260 + 1500 * F, t); b.frequency.exponentialRampToValueAtTime(110, t + 0.7);
      o.connect(b).connect(g); g.connect(out); g.connect(room); o.start(t); o.stop(t + 1.2); keep(o);
      tone(t, f, f, 'sine', 0.42 * F, 0.95, { attack: 0.006 });
      hiss(t, 'bandpass', 1900, 3, 0.10 * F, 0.03);
    } else if (e.kind === 'kick') { tone(t, e.deep ? 74 : 150, e.deep ? 38 : 44, 'sine', 0.85 * F, e.deep ? 0.5 : 0.34, { slide: 0.09 }); if (!e.deep) hiss(t, 'lowpass', 1100, 0.7, 0.22 * F, 0.03); }
    // The snare is a wet tail on a deck.
    else if (e.kind === 'snare') { hiss(t, 'bandpass', 1500, 0.8, 0.62 * F, 0.17, { to: [out, room], sweep: 700 }); hiss(t, 'highpass', 4200, 0.6, 0.16 * F, 0.10); tone(t, 260, 130, 'triangle', 0.34 * F, 0.12); }
    // The hats are the reel.
    else if (e.kind === 'click') hiss(t, 'bandpass', 3300 + 500 * ((e.beat * 4) % 3), 5, 0.24 * F, 0.028);
    else if (e.kind === 'pick') { tone(t, hz(e.note), hz(e.note), 'triangle', 0.10 * F, 1.4, { attack: 0.003, to: [out, room] }); tone(t, hz(e.note + 12), hz(e.note + 12), 'sine', 0.035 * F, 0.35); }
    else if (e.kind === 'top') { tone(t, hz(e.note), hz(e.note), 'triangle', 0.13 * F, 1.1, { to: [out, room] }); tone(t, hz(e.note + 12), hz(e.note + 12), 'sine', 0.05 * F, 0.35, { to: [room] }); }
    else if (e.kind === 'crash') { hiss(t, 'highpass', 3800, 0.4, 0.26 * F, 1.5); hiss(t, 'lowpass', 1700, 0.4, 0.4 * F, 0.5, { sweep: 300 }); }
    else if (e.kind === 'roll') hiss(t, 'bandpass', 1100 + 200 * F * 5, 0.9, 0.5 * F, 0.10);
    else if (e.kind === 'whistle') {
      // The pea in it: a fast wobble in pitch and loudness.
      for (const [f, type, v] of [[2850, 'sine', 0.17], [3060, 'triangle', 0.06]]) { const o = tone(t, f, f, type, v, e.long * BEAT + 0.12, { attack: 0.012, to: [out, room] }), w = ctx.createOscillator(), k = ctx.createGain(); w.frequency.value = 31; k.gain.value = 190; w.connect(k).connect(o.frequency); w.start(t); w.stop(t + e.long * BEAT + 0.2); keep(w); }
      hiss(t, 'highpass', 4200, 0.5, 0.05, e.long * BEAT);
    } else if (e.kind === 'chomp') { tone(t, 120, 28, 'sine', 1.0, 1.1, { slide: 0.3 }); hiss(t, 'lowpass', 2400, 0.7, 0.8, 0.22, { sweep: 200 }); tone(t, 420, 60, 'square', 0.12, 0.07, { slide: 0.05 }); }
    else if (e.kind === 'plop') { tone(t, 300, 760, 'sine', 0.22, 0.09, { slide: 0.07, to: [out, room] }); hiss(t, 'lowpass', 1500, 0.7, 0.12, 0.10); }
  } }
  return { more, stop() { for (const n of live) try { n.stop(); } catch { /* it has already stopped */ } room.disconnect(); wet.disconnect(); } };
}
/** The whole of it as [left, right], for the film. */
export async function record(rate) {
  const ctx = new OfflineAudioContext(2, Math.ceil(DURATION * rate), rate), g = ctx.createGain(); g.gain.value = 0.6; g.connect(ctx.destination);
  // (Ten seconds of it at a time: all of it at once is more than a browser can hold.)
  const song = play(ctx, g); song.more(12);
  for (let t = 10; t < DURATION; t += 10) ctx.suspend(t).then(() => { song.more(t + 12); ctx.resume(); });
  const b = await ctx.startRendering();
  return [b.getChannelData(0), b.getChannelData(1)];
}

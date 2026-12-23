/** Every sound on the lake, made up on the spot. */
import { NOTE, createAudio } from 'madness-engine/audio';
import { clamp, pick } from './util.js';

export function createSound(settings) {
  const audio = createAudio({ storageKey: 'jakes-pro-fishin.muted', volume: { music: settings.music, sfx: settings.sfx }, glue: true });
  let motor = null, hum = null, wash = null, lap = null, drag = null, clicks = 0, bird = 3, beat = 0, bar = 0, next = 0, night = 0;
  audio.onWake(() => {
    motor = audio.loop({ source: 'sawtooth', freq: 40, filters: [{ type: 'lowpass', freq: 300, q: 1.2 }] });
    hum = audio.loop({ source: 'square', freq: 80, filters: [{ type: 'lowpass', freq: 420, q: 0.8 }] });
    wash = audio.loop({ filters: [{ type: 'bandpass', freq: 700, q: 0.4 }] });
    lap = audio.loop({ filters: [{ type: 'lowpass', freq: 420, q: 0.6 }] });
    drag = audio.loop({ source: 'square', freq: 95, filters: [{ type: 'bandpass', freq: 2600, q: 2 }] });
  });
  // A slow finger-picked tune, a bar at a time: the roots, the chords over them, and a few notes on top.
  const BARS = [[43, [55, 59, 62]], [48, [55, 60, 64]], [43, [55, 59, 62]], [50, [54, 57, 62]], [40, [55, 59, 64]], [48, [55, 60, 64]], [50, [57, 60, 66]], [43, [55, 59, 62]]], ROLL = [0, 2, 1, 2, 0, 2, 1, 2], TOP = [[74, 71, null, 67], [72, null, 76, 74], [71, null, 74, null], [69, 66, null, 69], [71, null, 67, null], [72, 76, null, 79], [78, null, 74, 72], [71, null, null, null]];
  const pluck = (n, at, gain) => { audio.tone({ at, freq: NOTE(n), length: 1.5, type: 'triangle', gain, attack: 0.003, out: audio.music }); audio.tone({ at, freq: NOTE(n + 12), length: 0.35, type: 'sine', gain: gain * 0.35, attack: 0.002, out: audio.music }); };
  function band() {
    const now = audio.now();
    if (!audio.ctx) return;
    if (next < now) next = now + 0.1;
    while (next < now + 0.25) {
      const [root, chord] = BARS[bar % 8], i = beat % 8, at = next - now, sw = i % 2 ? 0.035 : 0;
      if (i === 0) pluck(root, at, 0.20); if (i === 4) pluck(root + (bar % 2 ? 7 : -5) + 0, at, 0.13);
      pluck(chord[ROLL[i]], at + sw, 0.075);
      if (i % 2 === 0 && Math.floor(bar / 8) % 3 !== 2) { const n = TOP[bar % 8][i / 2]; if (n) pluck(n, at + 0.01, 0.12); }
      beat++; if (beat % 8 === 0) bar++;
      next += 0.29;
    }
  }
  return {
    audio,
    motor(power, speed, hp) { const on = hp > 0, k = clamp(power); motor?.set({ gain: on ? 0.05 + 0.16 * k : 0, freq: 34 + 92 * k + speed * 1.6, filter: 220 + 1500 * k, smooth: 0.12 }); hum?.set({ gain: on ? 0.012 + 0.03 * k : 0, freq: 68 + 184 * k + speed * 3.2, smooth: 0.12 }); wash?.set({ gain: clamp(speed / 16) * 0.32, filter: 500 + speed * 55, smooth: 0.2 }); },
    quiet() { motor?.set({ gain: 0 }); hum?.set({ gain: 0 }); wash?.set({ gain: 0 }); drag?.set({ gain: 0 }); },
    reel(dt, rate) { clicks += dt * rate * 17; while (clicks > 1) { clicks--; audio.burst({ length: 0.018, type: 'bandpass', freq: 3300 + 500 * Math.random(), q: 4, gain: 0.10 }); } },
    drag(k) { drag?.set({ gain: k * 0.12, freq: 70 + 70 * k, smooth: 0.03 }); },
    cast() { audio.burst({ length: 0.42, type: 'bandpass', freq: 500, sweep: 2600, q: 1.4, gain: 0.35 }); audio.burst({ at: 0.18, length: 0.9, type: 'highpass', freq: 5200, sweep: 3000, gain: 0.05 }); },
    splash(size = 1) { audio.burst({ length: 0.20 + 0.35 * size, freq: 1700, sweep: 350, gain: 0.30 + 0.3 * size }); audio.tone({ freq: 420 - 160 * size, to: 130, length: 0.13, gain: 0.16 }); audio.burst({ at: 0.09, length: 0.4 * size + 0.1, type: 'highpass', freq: 2600, gain: 0.10 * size }); },
    plop() { audio.tone({ freq: 300, to: 760, length: 0.07, gain: 0.18 }); audio.burst({ length: 0.10, freq: 1500, gain: 0.12 }); },
    twitch() { audio.burst({ length: 0.07, type: 'bandpass', freq: 1500, q: 1.2, gain: 0.12 }); },
    bite() { audio.jingle([79, 86], { step: 0.07, length: 0.25, type: 'triangle', gain: 0.30 }); audio.tone({ freq: 110, to: 70, length: 0.2, gain: 0.4 }); },
    hooked() { audio.burst({ length: 0.16, type: 'bandpass', freq: 900, sweep: 300, q: 1, gain: 0.5 }); audio.jingle([67, 74, 79], { step: 0.05, length: 0.3, type: 'triangle', gain: 0.22 }); },
    snap() { audio.burst({ length: 0.05, type: 'highpass', freq: 3000, gain: 0.7 }); audio.tone({ freq: 900, to: 90, length: 0.35, type: 'triangle', gain: 0.3, vibrato: 60 }); },
    caught(big) { audio.jingle(big ? [67, 71, 74, 79, 83, 86, 91] : [67, 71, 74, 79], { step: 0.09, length: 0.5, type: 'triangle', gain: 0.28 }); },
    whistle() { for (const [at, l] of [[0, 0.16], [0.24, 0.62]]) { audio.tone({ at, freq: 2850, length: l + 0.12, gain: 0.26, attack: 0.012, vibrato: 190 }); audio.tone({ at, freq: 3060, length: l + 0.12, type: 'triangle', gain: 0.10, attack: 0.012, vibrato: 230 }); audio.burst({ at, length: l, type: 'highpass', freq: 4200, gain: 0.09 }); } },
    bump() { audio.burst({ length: 0.16, freq: 260, gain: 0.6 }); audio.tone({ freq: 90, to: 50, length: 0.2, gain: 0.4 }); },
    tick() { audio.burst({ length: 0.02, type: 'bandpass', freq: 2300, q: 2, gain: 0.14 }); },
    pencil() { audio.burst({ length: 0.10, type: 'bandpass', freq: 3800, sweep: 5200, q: 0.9, gain: 0.09 }); },
    horn() { for (const f of [233, 294]) audio.tone({ freq: f, length: 1.3, type: 'sawtooth', gain: 0.10, attack: 0.03 }); },
    update(dt, dark) {
      band(); lap?.set({ gain: 0.045 + 0.025 * Math.sin(audio.now() * 0.7), smooth: 0.4 });
      night += (dark - night) * Math.min(1, dt);
      bird -= dt;
      if (bird > 0) return;
      if (night > 0.6) { bird = 0.5 + Math.random() * 0.9; const f = 4100 + 500 * Math.random(); for (let i = 0; i < 3; i++) audio.tone({ at: i * 0.055, freq: f, length: 0.04, gain: 0.016 }); if (Math.random() < 0.03) for (const [at, a, b] of [[0, 640, 860], [0.6, 860, 620]]) audio.tone({ at, freq: a, to: b, length: 0.8, gain: 0.05, attack: 0.1 }); } else {
        bird = 2.5 + Math.random() * 7; const f = 2300 + 1700 * Math.random(), song = pick([[1, 1.3, 1], [1.4, 1.1, 0.9, 1.1], [1, 1, 1, 1, 1.2]]);
        song.forEach((k, i) => audio.tone({ at: i * 0.12, freq: f * k, to: f * k * 1.12, length: 0.10, gain: 0.022, attack: 0.012 }));
      }
    },
  };
}

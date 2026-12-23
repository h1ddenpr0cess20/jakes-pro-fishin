/**
 * A fish on a line. It runs, it rests, it jumps. Winding brings it in and loads the line; leaning the rod away from where it
 * runs tires it; winding while it runs or jumps breaks it off. Rules only: the game and its tests both use it.
 */
import { SPECIES } from './catalog.js';
import { clamp, lerp } from './util.js';

/** What a rod's power is worth against a fish. */
const POWER = { ultralight: 0.72, light: 0.84, medium: 1, 'medium heavy': 1.14, heavy: 1.28 };

/** `out` is how far off it is hooked (meters). `chance` is the random numbers it lives by. */
export function createFight({ kind, pounds, out, power = 'medium', chance = Math.random }) {
  const spec = SPECIES[kind], strength = spec.fight * (0.50 + 0.17 * Math.log2(1 + pounds)) / POWER[power], tough = 0.7 + 0.42 * Math.log2(1 + pounds);
  const s = { kind, pounds, distance: out, tension: 0.35, stamina: 1, act: 'run', left: 1.4, way: chance() < 0.5 ? -1 : 1, side: 0, high: 0, over: null, strain: 0, slack: 0, time: 0, jumped: false, best: out };
  function next() {
    const r = chance();
    if (s.act === 'rest') {
      if (r < spec.jumps * 0.45 * (0.4 + s.stamina) && s.distance > 3.5) { s.act = 'jump'; s.left = 1.05; s.jumped = true; } else { s.act = 'run'; s.left = lerp(0.9, 2.6, chance()) * (0.5 + 0.5 * s.stamina); if (chance() < 0.7) s.way = -s.way; }
    } else { s.act = 'rest'; s.left = lerp(0.9, 2.2, chance()) * (1.5 - 0.5 * s.stamina); }
  }
  return Object.assign(s, {
    strength,
    /** `reel` 0 to 1; `lean`, where the rod is held over, -1 to 1 (to his left). Returns 'landed', 'snapped', 'threw' or null. */
    step(dt, { reel = 0, lean = 0 } = {}) {
      if (s.over) return s.over;
      s.time += dt; s.left -= dt; s.jumped = false;
      if (s.left <= 0) next();
      const running = s.act === 'run', jumping = s.act === 'jump', effort = (running ? 1 : jumping ? 0.75 : 0.22);
      // Held over the other way from its run, the rod turns it.
      const against = clamp(-lean * s.way, -1, 1) * (running ? 1 : 0.35), pull = strength * effort * (0.40 + 0.60 * s.stamina);
      s.high = jumping ? Math.sin(Math.PI * clamp(1 - s.left / 1.05)) : 0;
      const want = 0.10 + pull * (0.50 - 0.14 * against) + reel * (0.20 + 0.42 * pull + (jumping ? 0.45 : 0));
      s.tension += (want - s.tension) * (1 - Math.exp(-dt * 3.4));
      s.distance = Math.max(0, s.distance + (pull * (running ? 1.5 : 0) * (1 - 0.55 * reel - 0.25 * Math.max(0, against)) - reel * 2.0 * (1 - 0.72 * Math.min(1, pull))) * dt);
      s.side = clamp(s.side + s.way * (running ? 0.42 : 0.05) * (1 - 0.6 * Math.max(0, against)) * dt, -0.95, 0.95);
      if (Math.abs(s.side) > 0.92) s.way = -Math.sign(s.side);
      s.stamina = clamp(s.stamina - dt * (0.018 + 0.085 * s.tension + 0.075 * Math.max(0, against) * effort) / tough + (s.tension < 0.15 ? 0.03 * dt : 0));
      s.strain = s.tension > 1 ? s.strain + dt * (0.6 + 2.4 * (s.tension - 1)) : Math.max(0, s.strain - dt * 1.2);
      s.slack = s.tension < 0.17 ? s.slack + dt : Math.max(0, s.slack - dt * 2);
      if (s.strain > 1.7) s.over = 'snapped';
      else if (s.slack > 5.5 || s.distance > 70) s.over = 'threw';
      else if (s.distance < 2.3) { if (s.stamina < 0.45 || pounds < 1.5) s.over = 'landed'; else { s.act = 'run'; s.left = 1.3; s.distance = 2.35; s.stamina -= 0.10; } }
      return s.over;
    },
  });
}

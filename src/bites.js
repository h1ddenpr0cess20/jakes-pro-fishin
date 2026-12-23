/** What makes a fish come and look, and what makes it bite. All rules, no drawing: `chance` comes from outside. */
import { SPECIES, WORK } from './catalog.js';
import { clamp, lerp, smooth, weighted } from './util.js';

/** How a lure is being worked, watched over the last few seconds: `step` it every frame, and `score()` is how right it is (0 to 1). */
export function createWork(lure) {
  const way = WORK[lure];
  let wound = 0, pulse = 0, rest = 0, still = 0, rhythm = 0;
  return {
    way,
    /** `reel` 0 to 1; `twitch`, whether one was just given; `bottom`, whether it is down. */
    step(dt, { reel = 0, twitch = false, bottom = false } = {}) {
      wound += (reel - wound) * Math.min(1, dt * 1.4);
      if (twitch) { rhythm = clamp(rhythm + (rest > 0.35 && rest < 3.2 ? 0.42 : 0.12)); pulse = 1; rest = 0; } else rest += dt;
      pulse = Math.max(0, pulse - dt * 0.5); rhythm = Math.max(0, rhythm - dt * (way === 'crawl' && bottom ? 0.10 : 0.16));
      still = reel > 0.05 || twitch ? 0 : still + dt;
    },
    get pulse() { return pulse; },
    score() {
      if (way === 'steady') return clamp(0.10 + smooth(0.35, 0.8, wound));
      if (way === 'wait') return clamp(0.25 + 0.75 * smooth(1, 5, still));
      return clamp(0.12 + 0.95 * rhythm + 0.15 * smooth(0.05, 0.3, wound) - 0.45 * smooth(0.55, 0.9, wound));
    },
  };
}

/** How ready they are to feed at `hour`: best at dawn and dusk, slow at noon. */
export const appetite = (hour) => { const h = ((hour % 24) + 24) % 24, near = (at, w) => Math.exp(-(((h - at) / w) ** 2)); return 0.62 + 0.75 * near(6.6, 1.9) + 0.75 * near(19, 1.9) + 0.10 * near(23, 3) - 0.16 * near(12.5, 2.2); };

/** Looks a second at the lure, on the average: at `place` (lake.js), worked `score` well, at `hour`. */
export const lookRate = ({ place, score, hour }) => 0.20 * place.good * appetite(hour) * lerp(0.16, 1.25, score);

/** Who at `place` would care for `lure`, run `depth` deep at `hour`, and how much (towed by at `mph`, if it is). */
export function crowd({ place, lure, depth, hour, mph = null }) {
  const table = {};
  for (const [kind, w] of Object.entries(place.fish)) {
    const { likes, deep, pace } = SPECIES[kind], off = Math.max(0, deep[0] - depth - (mph === null ? 1.2 : 0.4), depth - deep[1]), late = mph === null ? 0 : Math.max(0, pace[0] - mph, mph - pace[1]);
    table[kind] = w * (likes[lure] ?? 0.45) * Math.exp(-off * 0.8 - (late / 0.7) ** 2);
  }
  if (hour < 5.5 || hour > 20.5) { if (table.catfish) table.catfish *= 1.8; if (table.walleye) table.walleye *= 1.6; }
  return table;
}
/** Which fish that is: by who lives there, what the lure is, and how deep it is run. `size` over 1 makes for bigger ones. */
export function whoLooks({ place, lure, depth, hour, mph = null, chance = Math.random, size = 1 }) {
  const table = crowd({ place, lure, depth, hour, mph });
  const kind = weighted(table, chance()), [small, usual, most] = SPECIES[kind].size;
  // Most of them are about the usual size; now and then one is not.
  const r = chance() ** (1 / (0.85 + 0.15 * size)), t = clamp(0.5 + 0.30 * Math.log(Math.max(1e-3, r) / Math.max(1e-3, 1 - r)) / 1.6 + (place.good - 1) * 0.10), length = t < 0.5 ? lerp(small, usual, t * 2) : lerp(usual, most, ((t - 0.5) * 2) ** 1.35);
  return { kind, length };
}

/** Whether one that has come to look takes it. */
export const takes = ({ kind, lure, score }) => clamp(0.22 + 0.62 * score * Math.min(1.25, SPECIES[kind].likes[lure] ?? 0.5), 0.05, 0.95);
/** How long there is to set the hook (seconds). */
export const hookWindow = (kind) => (kind === 'bobber' ? 1.5 : 1.15);

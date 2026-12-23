/**
 * Trolling: lines towed behind a slow boat. How deep a lure runs behind it, how fast each kind of fish likes one to go by, and how
 * often one of them takes it. Rules only, nothing drawn.
 *
 * What there is to know about it: the more line is out and the slower the boat goes, the deeper the lures run. In a turn the lines on
 * the inside slow down and sink, and those on the outside speed up and rise, and either may be just what a fish was waiting for.
 */
import { appetite, crowd } from './bites.js';
import { SPECIES } from './catalog.js';
import { clamp } from './util.js';

export const FEET = 3.281, MPH = 2.237;
/** How slow and fast the lines can be towed (miles an hour), and how little and much line there is to let out (meters). */
export const TOW = Object.freeze({ mph: [0.6, 5], out: [8, 46], start: { mph: 2, out: 20 } });
/** How long a lure can drag on the bottom before it is fast in it (seconds). */
export const SNAG = 3.5;

/** How deep `lure` ({ kind, depth }, as an engine lure's `spec`) runs, `out` meters behind, at `mph`. */
export function runDepth({ kind, depth }, out, mph) {
  if (kind === 'top' || kind === 'bait') return 0;
  return depth * (1 - Math.exp(-out / 10)) * clamp(mph / 1.2, 0.3, 1) + out * 0.13 * clamp(2 / Math.max(mph, 0.1), 0.45, 1.7);
}
/** How well `mph` suits `kind`, 0 to 1. */
export function paceFit(kind, mph) {
  const [slow, fast] = SPECIES[kind].pace, off = Math.max(0, slow - mph, mph - fast);
  return Math.exp(-((off / 0.7) ** 2));
}
/** Strikes a second on one line, on the average. `change` (0 to 1) is how much its lure has just sped up or slowed down. */
export function strikeRate({ place, lure, depth, mph, hour, change = 0 }) {
  if (mph < 0.4) return 0;
  const near = Object.values(crowd({ place, lure, depth, hour, mph })).reduce((s, w) => s + w, 0), all = Object.values(place.fish).reduce((s, w) => s + w, 0);
  return 0.032 * place.good * appetite(hour) * (0.04 + Math.min(1.5, near / all)) * (1 + 1.2 * clamp(change));
}

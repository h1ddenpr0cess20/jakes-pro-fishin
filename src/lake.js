/**
 * Lake Disclosure: its bed and its shores, as one height function (meters over the water), and the places on it that have names.
 * Nothing here draws anything.
 */
import { clamp, fbm, lerp, noise, smooth } from './util.js';

/** Half its extent, water and land, that is built: x and z. */
export const REACH = Object.freeze({ x: 330, z: 260 });

/** The places with names: where, how wide, what is said of each, how good the fishing is, and what lives there (weights by kind). */
export const PLACES = Object.freeze([
  { id: 'dock', name: "Jake's Dock", x: 8, z: 143, r: 30, good: 0.8, about: 'Home. The bait is fresh and so is the paperwork.', fish: { bluegill: 5, crappie: 3, largemouth: 2, goldfish: 1 } },
  { id: 'pads', name: 'Open Weights Bay', x: -168, z: 78, r: 48, good: 1.35, about: 'Lily pads anybody can fish. Frogs love it.', fish: { largemouth: 9, bluegill: 3, pike: 2, goldfish: 0.6 } },
  { id: 'compute', name: 'Compute Cove', x: 196, z: 72, r: 46, good: 1.3, about: 'The data center lets its warm water out here. The bass have never been happier.', fish: { largemouth: 6, catfish: 4, carp: 4, spotted: 2, goldfish: 1 } },
  { id: 'point', name: 'Alignment Point', x: 118, z: -92, r: 40, good: 1.2, about: 'Every fish here points the same way. Nobody is sure why.', fish: { smallmouth: 8, walleye: 4, spotted: 4, trout: 2 } },
  { id: 'reef', name: 'Red Team Reef', x: -72, z: 22, r: 34, good: 1.25, about: 'A rock pile that gets everybody sooner or later.', fish: { smallmouth: 6, spotted: 5, pike: 4, walleye: 3 } },
  { id: 'box', name: 'The Black Box', x: 38, z: -16, r: 32, good: 1.4, about: 'Nobody knows what goes on in there. Big ones, mostly.', fish: { walleye: 5, catfish: 5, largemouth: 4, trout: 3, pike: 3 } },
  { id: 'bridge', name: 'The Back Channel', x: -112, z: -168, r: 42, good: 1.3, about: 'An old bridge over the creek. What is said under it stays under it.', fish: { catfish: 7, carp: 4, largemouth: 4, crappie: 2 } },
  { id: 'stumps', name: 'Deprecated Timber', x: 172, z: 158, r: 44, good: 1.3, about: 'A drowned forest. Still supported by crappie.', fish: { crappie: 7, largemouth: 6, catfish: 2, bluegill: 2 } },
  { id: 'deep', name: 'The Loss Basin', x: -20, z: -70, r: 60, good: 1.0, about: 'It goes down, and down, and then it levels off.', fish: { walleye: 6, trout: 6, pike: 3, catfish: 2 } },
]);
export const OPEN_WATER = Object.freeze({ id: 'open', name: 'Lake Disclosure', about: '', r: 0, good: 0.75, fish: { largemouth: 4, smallmouth: 3, spotted: 3, walleye: 2, crappie: 2, trout: 1, pike: 1, carp: 1, bluegill: 1 } });
export const START = Object.freeze({ x: 15, z: 122, heading: Math.PI });
export const BRIDGE = Object.freeze({ x: -120, z: -188, turn: -0.22, long: 62, high: 4.6 });
export const BOX = Object.freeze({ x: 38, z: -16 });

export function placeAt(x, z) {
  let best = OPEN_WATER, near = 1;
  for (const p of PLACES) { const d = Math.hypot(x - p.x, z - p.z) / p.r; if (d < near) { near = d; best = p; } }
  return best;
}

const blob = (x, z, cx, cz, r) => Math.max(0, 1 - ((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
/** How far inside the shore (x, z) is, roughly in meters; less than nothing on land. */
export function inside(x, z) {
  const a = Math.atan2(z / 175, x / 250), r = Math.hypot(x / 250, z / 175);
  const edge = 0.92 + 0.085 * Math.sin(3 * a + 0.6) + 0.075 * Math.sin(5 * a + 2.1) + 0.045 * Math.sin(8 * a + 0.4) + 0.02 * Math.sin(17 * a);
  let s = (edge - r) * 195 + (noise(x * 0.055, z * 0.055) - 0.5) * 9;
  // The creek the bridge goes over, up out of its north-west corner.
  const t = clamp((-z - 110) / 150), cx = lerp(-92, -134, t), creek = 19 - Math.abs(x - cx) - 4 * Math.sin(z * 0.07);
  if (z < -100) s = Math.max(s, Math.min(creek, (-(z + 275)) * -1));
  // Two bays let into the shore, and a point put out from it.
  s = Math.max(s, 44 * Math.sqrt(blob(x, z, -178, 84, 62)) - 6, 40 * Math.sqrt(blob(x, z, 205, 78, 56)) - 6, 40 * Math.sqrt(blob(x, z, 178, 160, 60)) - 6);
  const px = lerp(150, 118, clamp((z + 170) / 74)), point = 13 - Math.abs(x - px) * 1.1 - Math.max(0, z + 100) * 1.6;
  if (z < -70) s = Math.min(s, -point);
  // An island, wooded.
  s = Math.min(s, Math.hypot((x + 8) / 1.25, z - 52) - 21 + 5 * noise(x * 0.12, z * 0.12));
  return s;
}
/** The ground's height at (x, z), the water's being 0. */
export function ground(x, z) {
  const s = inside(x, z);
  if (s > 0) {
    let d = 1.9 * (1 - Math.exp(-s / 7)) + 7.2 * smooth(14, 88, s) + 5 * blob(x, z, -20, -70, 74) + 1.1 * (fbm(x * 0.03, z * 0.03) - 0.5);
    d *= lerp(1, 0.42, Math.sqrt(Math.max(blob(x, z, -168, 78, 68), blob(x, z, 172, 158, 62))));
    // The reef comes up to a boat's length under.
    d = lerp(d, 1.5 + 0.8 * noise(x * 0.3, z * 0.3), smooth(0, 0.6, blob(x, z, -72, 22, 30)));
    return -Math.max(0.05 + Math.min(0.5, s * 0.12), d);
  }
  const b = -s, hill = fbm(x * 0.012 + 5, z * 0.012 + 9);
  return Math.min(0.9, b * 0.16) + 13 * hill * smooth(6, 90, b) + 1.2 * (noise(x * 0.09, z * 0.09) - 0.3) * smooth(3, 16, b);
}
/** Whether a boat drawing `draft` meters can't be at (x, z). */
export const aground = (x, z, draft = 0.42) => ground(x, z) > -draft || (Math.abs(x - BOX.x) < 7.5 && Math.abs(z - BOX.z) < 7.5) || (Math.hypot(x - 8, (z - 147) / 2.4) < 3.2);

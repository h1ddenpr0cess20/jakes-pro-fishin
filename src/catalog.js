/** Who lives in the lake, what is said of them, and what they fall for. Lengths and depths are in meters; `pace` is how fast each likes a towed lure to go by (miles an hour). */
export const SPECIES = Object.freeze({
  largemouth: { name: 'Largemouth Language Model', size: [0.28, 0.44, 0.70], fight: 1.0, jumps: 0.5, deep: [0, 4], pace: [1.5, 3], likes: { frog: 1.5, worm: 1.5, jig: 1.3, spinnerbait: 1.2, crankbait: 1.1, popper: 1.2 }, note: 'Opens wide and swallows anything. Will confidently tell you it is a trout.' },
  smallmouth: { name: 'Small Language Model', size: [0.24, 0.37, 0.56], fight: 1.25, jumps: 0.65, deep: [0.5, 6], pace: [1.8, 3.2], likes: { jerkbait: 1.5, crankbait: 1.4, jig: 1.1, fly: 1.2 }, note: 'A third the size and pulls twice as hard. Runs great on a laptop.' },
  spotted: { name: 'Spotted Benchmark', size: [0.22, 0.35, 0.52], fight: 1.05, jumps: 0.4, deep: [1, 6], pace: [1.6, 3], likes: { crankbait: 1.4, jerkbait: 1.3, spinnerbait: 1.1 }, note: 'Has seen this exact lure before, in training.' },
  bluegill: { name: 'Blue-Gill Screen of Death', size: [0.11, 0.17, 0.27], fight: 0.5, jumps: 0, deep: [0, 3], pace: [0.6, 1.3], likes: { bobber: 2.2, fly: 1.6, worm: 0.6 }, note: 'Your fishing has encountered a problem and needs to restart.' },
  crappie: { name: 'Crappie Output', size: [0.16, 0.25, 0.40], fight: 0.45, jumps: 0, deep: [0.5, 5], pace: [0.7, 1.5], likes: { bobber: 1.9, jig: 1.1, fly: 1.1 }, note: 'Looked right at a glance. Regenerate?' },
  pike: { name: 'Compute Pike', size: [0.50, 0.75, 1.18], fight: 1.45, jumps: 0.25, deep: [0, 5], pace: [2.6, 4.5], likes: { spinnerbait: 1.7, jerkbait: 1.5, frog: 1.1, crankbait: 1.0 }, note: 'Nobody saw the bill coming.' },
  walleye: { name: 'Wall-Eyed Evaluator', size: [0.32, 0.48, 0.78], fight: 0.95, jumps: 0, deep: [2, 12], pace: [1.1, 2.2], likes: { jig: 1.7, crankbait: 1.3, bobber: 1.1, worm: 1.0 }, note: 'Stares at you for a long time and gives you a four out of ten.' },
  catfish: { name: 'Catfish (Not Who It Says)', size: [0.38, 0.62, 1.10], fight: 1.35, jumps: 0, deep: [1.5, 12], pace: [0.6, 1.4], likes: { bobber: 2.0, worm: 1.4, jig: 0.9 }, note: 'In its photos it was a marlin.' },
  trout: { name: 'Chain-of-Trout', size: [0.24, 0.40, 0.72], fight: 1.1, jumps: 0.6, deep: [2, 12], pace: [1.6, 2.8], likes: { fly: 2.4, jerkbait: 1.2, spinnerbait: 0.9 }, note: 'Let us swim step by step.' },
  carp: { name: 'Stochastic Carp', size: [0.40, 0.62, 0.98], fight: 1.4, jumps: 0.1, deep: [0.5, 5], pace: [0.6, 1.2], likes: { bobber: 2.0, worm: 1.0, fly: 0.7 }, note: 'Repeats what the other carp say. Convincingly.' },
  goldfish: { name: 'Goldfish (Three-Token Context)', size: [0.10, 0.18, 0.38], fight: 0.35, jumps: 0.1, deep: [0, 3], pace: [0.6, 1.2], likes: { bobber: 1.5, fly: 1.2 }, note: 'You have caught this one eleven times. It is always the first.' },
});

/** The best way to work each lure: `steady` (wound), `twitch` (twitched and paused), `crawl` (hopped along the bottom, slowly) or `wait`. */
export const WORK = Object.freeze({ crankbait: 'steady', spinnerbait: 'steady', jerkbait: 'twitch', jig: 'crawl', worm: 'crawl', frog: 'twitch', popper: 'twitch', fly: 'twitch', bobber: 'wait' });
export const WORK_TIPS = Object.freeze({ steady: 'Hold to wind it in, nice and steady.', twitch: 'Twitch it. Pause. Twitch it.', crawl: 'Let it sink. Then little twitches.', wait: 'Leave it alone. Watch the bobber.' });

/** The other boats in the Whistleblower Classic, and about what each comes in with (five fish, in pounds). */
export const RIVALS = Object.freeze([
  { name: 'Gil Gradient', most: 17.5 }, { name: 'Reg U. Larizer', most: 14.8 }, { name: 'Tess Data', most: 12.6 }, { name: 'Paige Rank', most: 10.4 }, { name: 'Lou Function', most: 8.1 }, { name: 'Al Gorithm', most: 5.2 }, { name: 'Bob (Just Bob)', most: 2.4 },
]);
/** What rival `i` has in the livewell, `t` (0 to 1) of the way through. */
export const rivalWeight = (i, t) => { const { most } = RIVALS[i], steps = 5, at = Math.min(1, t * (0.92 + 0.05 * (i % 3))) * steps, n = Math.floor(at + 0.35 * Math.abs(Math.sin(i * 7.3))); return most * [0, 0.3, 0.52, 0.72, 0.88, 1][Math.min(5, n)]; };

export const pounds = (lb) => { const oz = Math.round(lb * 16); return oz < 16 ? `${oz} oz` : `${Math.floor(oz / 16)} lb ${oz % 16} oz`; };
export const inches = (m) => `${(m * 39.37).toFixed(1)}"`;
export const clock = (h) => { const m = Math.floor((((h % 24) + 24) % 24) * 60), a = Math.floor(m / 60); return `${a % 12 || 12}:${String(m % 60).padStart(2, '0')} ${a < 12 ? 'AM' : 'PM'}`; };

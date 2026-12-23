/**
 * What a controller does, by what is going on: driving, trolling, fishing, fighting, holding one up, or in a menu. Rules only.
 * Buttons go by where they are on the pad (see madness-engine/gamepad), so they are the same on any make of it.
 */
import { clamp } from './util.js';

const ALWAYS = { back: 'map', start: 'menu', up: 'tackle', down: 'journal', left: 'whistle', right: 'photo' };
/** Which button does what, in each mode. (The triggers in a boat, and one of them on a reel, are read by how far in they are too.) */
export const PAD_ACTS = Object.freeze({
  drive: { ...ALWAYS, north: 'fish', west: 'troll' },
  troll: { ...ALWAYS, south: 'reel', north: 'fish', west: 'troll', lb: 'recast', rb: 'twitch' },
  fish: { ...ALWAYS, south: 'reel', rt: 'reel', west: 'twitch', lt: 'twitch', north: 'fish', east: 'recast' },
  fight: { ...ALWAYS, south: 'reel', rt: 'reel' },
  land: { ...ALWAYS, south: 'reel', west: 'photo' },
  menu: { south: 'pick', east: 'cancel', west: 'unpick', lb: 'before', rb: 'after', start: 'menu', back: 'map' },
});
/** What it says about them in the settings: the buttons, and what they do. */
export const PAD_KEYS = Object.freeze([
  [['Left stick'], 'Steer, aim, and lean the rod'], [['Right stick'], 'Look around'], [['rt', 'lt'], 'In the boat: ahead and astern'], [['north'], 'Pick up the rod, or go back to the wheel'],
  [['south', 'rt'], 'Hold to wind up and to reel; pull the trigger less to reel slower'], [['west', 'lt'], 'Twitch the lure'], [['east'], 'Reel in'], [['west'], 'From the wheel: troll'],
  [['rt', 'lt', 'rb', 'lb'], 'Trolling: faster, slower, let line out, bring it in'], [['D-pad'], 'Up tackle, down journal, left whistle, right photo'], [['back'], 'Map'],
]);

/** Where `pad` (as `readPad` gives it) is pushed in `mode`: `x` to port and `y` ahead, -1 to 1; `look`, the view's turn and tilt; `reel`, how fast to wind, 0 to 1. */
export function padAxes(pad, mode) {
  const [lx, ly] = pad.left, [rx, ry] = pad.right, rod = mode === 'fish' || mode === 'fight', pedal = pad.value('rt') - pad.value('lt');
  const x = rod && Math.abs(rx) > Math.abs(lx) ? rx : lx, boat = mode === 'drive' || mode === 'troll', y = boat && Math.abs(pedal) > 0.05 ? pedal : ly;
  return { x: x === 0 ? 0 : -x, y: clamp(y, -1, 1), look: rod ? [0, 0] : [rx, ry], reel: rod ? clamp((pad.value('rt') - 0.1) / 0.8) : 0 };
}

/**
 * Which of `boxes` ({ x, y, w, h }) is next from number `from` toward [dx, dy] (y down): the nearest that way, one in line with it
 * before one off to the side (along a row, only in the row, unless `loose`). -1 where there is none.
 */
export function nextBox(boxes, from, [dx, dy], loose = false) {
  const a = boxes[from]; if (!a) return -1;
  let best = -1, least = Infinity;
  boxes.forEach((b, i) => {
    if (i === from) return;
    const cx = b.x + b.w / 2 - a.x - a.w / 2, cy = b.y + b.h / 2 - a.y - a.h / 2, on = cx * dx + cy * dy;
    if (on < 4 || (dy && Math.abs(cy) < Math.min(a.h, b.h) * 0.5)) return;
    // How far off to the side its nearest part is; along a row, only what is in the row.
    const off = dx ? Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h) : Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w);
    if (dx && off > 0 && !loose) return;
    const cost = on + off * 2.5 + Math.abs(dx ? cy : cx) * 0.15;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

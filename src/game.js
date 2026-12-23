/** The game: driving about, casting, getting bit, fighting it out; and trolling. */
import { poundsOf } from 'madness-engine/fishing';
import { createWork, hookWindow, lookRate, takes, whoLooks } from './bites.js';
import { RIVALS, SPECIES, WORK_TIPS, pounds, rivalWeight } from './catalog.js';
import { createFight } from './fight.js';
import { SAYS } from './jake.js';
import { START, aground, ground, inside, placeAt } from './lake.js';
import { FEET, MPH, SNAG, TOW, strikeRate } from './trolling.js';
import { clamp, lerp, pick, smooth, toward, weighted, wrap } from './util.js';

/** Real seconds in the Whistleblower Classic, and how much of the day goes by in it. */
export const CLASSIC = Object.freeze({ seconds: 420, from: 6.2, to: 15 });
/** Hours of the lake's day in a real minute, fishing for fun. */
const PACE = 1.1;
const THREE = 5;

export async function createGame({ world, skipper, camera, input, hud, sound, save }) {
  const { GFX, water, sketch, scene, scenery } = world, v = new GFX.Vector3();
  const g = { mode: 'title', hour: 8.3, time: 0, classic: null, aim: Math.PI, trolling: false, tow: { ...TOW.start }, state: 'ready', power: 0, lure: { x: 0, y: 0, z: 0, vy: 0 }, fight: null, fish: null, out: 0, breath: 0, caught: 0, paused: false };
  let work = createWork(save.data.rig.lure), swing = 0, look = null, lean = 0, shadows = [], bite = null, resume = false, echoes = [], slackness = 0.3, place = placeAt(START.x, START.z), was = '', told = save.data.told, wind = 0, card = null, mile = 0;
  skipper.boat.place(START.x, START.z, START.heading);

  /** Where (x, y, z) is on the screen. */
  const onScreen = (x, y, z) => { v.set(x, y, z).project(world.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight, v.z < 1]; };
  const jakeSays = (list) => hud.say('jake', pick(list), () => { const p = skipper.head(); return onScreen(p.x, p.y + 0.42, p.z); });
  /** Says something the first time it matters, for what he is playing with: keys, thumbs, or a controller (whose buttons are written {south}, say). */
  const once = (key, text, thumbs = text, pad = text) => { if (told[key]) return; told[key] = true; save.keep(); hud.toast(input.pad ? pad.replace(/\{(\w+)\}/g, (_, b) => input.label(b)) : input.touch ? thumbs : text, 6); };
  const boat = () => skipper.boat, bs = () => skipper.boat.state;

  // ———— going from one thing to another
  function drive() { g.mode = 'drive'; g.state = 'ready'; skipper.state.mode = 'helm'; skipper.lure.group.visible = false; look = null; g.fight = null; camera.center(); }
  function stand(spot = 0) {
    g.mode = 'fish'; g.state = 'ready'; skipper.state.mode = 'fish'; skipper.state.spot = Math.min(spot, boat().spots.length - 1); skipper.state.face = 0;
    g.aim = bs().heading; if (spot && !boat().spots[skipper.state.spot].sit) g.aim += Math.PI; swing = 0; g.trolling = false; skipper.towing(false);
    work = createWork(save.data.rig.lure);
    once('cast', 'Aim with the mouse. Hold to wind up, let go to cast.', 'Drag to aim. Hold Cast to wind up, let go to cast.', 'Aim with the stick. Hold {rt} or {south} to wind up, let go to cast.');
  }
  function trollOn(on) {
    if (on && Math.abs(bs().speed) * MPH > 9) { hud.toast('Slow down first.', 1.6); return; }
    g.trolling = on; skipper.state.tow = g.tow; skipper.towing(on); bite = null; echoes = []; sound.drag(0);
    if (!on) { sound.reel(0.4, 1); return; }
    sound.cast(); if (Math.random() < 0.5) jakeSays(SAYS.troll);
    once('tow', 'Lines out. W and S set the speed, E lets line out, R brings it in. Run your lures where the sonar shows fish, and keep them off the bottom.', 'Lines out. Push the stick up or down for speed. Let line out to run deeper. Run your lures where the sonar shows fish, and keep them off the bottom.', 'Lines out. {rt} and {lt} set the speed, {rb} lets line out, {lb} brings it in. Run your lures where the sonar shows fish, and keep them off the bottom.');
  }

  /** Something big goes into the water. */
  const splash = (x, z, size) => { water.splash(x, z, size); sound.splash(size); };

  // ———— casting
  function reach() { return 6 + 27 * g.power * Math.min(1.1, skipper.lure.spec.weight); }
  function landing(d = reach()) { const p = skipper.at(); for (let k = d; k > 2; k -= 0.5) { const x = p.x + Math.sin(g.aim) * k, z = p.z + Math.cos(g.aim) * k; if (ground(x, z) < -0.12 && !(Math.abs(x - 38) < 7.4 && Math.abs(z + 16) < 7.4)) return [x, z, k]; } return [p.x + Math.sin(g.aim) * 2, p.z + Math.cos(g.aim) * 2, 2]; }
  function cast() {
    const [x, z, d] = landing(), tip = skipper.tip();
    g.state = 'fly'; g.flight = { t: 0, long: 0.45 + d / 24, from: [tip.x, tip.y, tip.z], to: [x, z], high: 1.2 + d * 0.13 };
    skipper.lure.group.visible = true; sound.cast(); swing = 1; work = createWork(skipper.lure.kind);
  }
  function wet() {
    g.state = 'work'; Object.assign(g.lure, { x: g.flight.to[0], z: g.flight.to[1], y: 0 }); g.out = 0; look = null;
    water.splash(g.lure.x, g.lure.z, 0.55); sound.plop();
    once(`way-${work.way}`, WORK_TIPS[work.way]);
  }
  function pullIn() { g.state = 'ready'; skipper.lure.group.visible = false; look = null; g.power = 0; }

  // ———— the lure in the water, and who comes to see it
  function workLure(dt) {
    const { spec, kind } = skipper.lure, L = g.lure, tip = skipper.tip(), dx = tip.x - L.x, dz = tip.z - L.z, d = Math.hypot(dx, dz), reel = input.winding(), twitch = input.took('twitch'), bed = ground(L.x, L.z) + 0.06;
    g.out += dt;
    if (twitch) { mile = 0.42; sound.twitch(); if (spec.kind === 'top') { water.poke(L.x, L.z, 0.4, 0.14); water.froth(L.x, L.z, 0.35, 0.8); sound.plop(); } else if (work.way === 'crawl') L.vy = 0.9; skipper.state.jerk = 1; }
    mile = Math.max(0, mile - dt);
    const speed = (reel * (work.way === 'steady' ? 2.6 : 1.7) + (mile > 0 ? 2.4 * mile : 0)) * (look?.state === 'take' ? 0 : 1);
    wind = toward(wind, reel, 8, dt);
    if (d > 0.1) { L.x += (dx / d) * Math.min(d, speed * dt); L.z += (dz / d) * Math.min(d, speed * dt); }
    let goal = 0;
    if (spec.kind === 'crank' || spec.kind === 'spin' || spec.kind === 'fly') { goal = -spec.depth; const rate = speed > 0.4 ? 0.9 : spec.kind === 'crank' ? -0.22 : 0.35; L.y = Math.max(goal, Math.min(-0.05, L.y - rate * dt)); } else if (spec.kind === 'worm') { L.vy = Math.max(-0.95, L.vy - 2.6 * dt); L.y = Math.min(-0.05, L.y + L.vy * dt + speed * 0.12 * dt); } else L.y = 0;
    const bottom = L.y <= bed; L.y = Math.max(L.y, Math.min(bed, 0));
    work.step(dt, { reel, twitch, bottom: bottom || work.way !== 'crawl' });
    sound.reel(dt, wind * reel);
    if (spec.kind === 'top' && reel && Math.random() < dt * 6) water.poke(L.x, L.z, 0.35, 0.05);
    if (d < 2.6 && g.out > 0.8 && look?.state !== 'take') { pullIn(); return; }
    const now = placeAt(L.x, L.z), depth = -L.y + (kind === 'bobber' ? 1.4 : 0);
    if (!look) {
      if (g.out > 1 && Math.random() < dt * lookRate({ place: now, score: work.score(), hour: g.hour }) * (kind === 'frog' && now.id === 'pads' ? 1.35 : 1)) {
        const a = Math.random() * 6.28, r = 5 + Math.random() * 3; look = { ...whoLooks({ place: now, lure: kind, depth, hour: g.hour }), x: L.x + Math.sin(a) * r, z: L.z + Math.cos(a) * r, state: 'come', time: 0 };
        if (ground(look.x, look.z) > -0.3) { look.x = L.x + dx / d * 4; look.z = L.z + dz / d * 4; }
      }
      return;
    }
    look.time += dt;
    const ox = L.x - look.x, oz = L.z - look.z, od = Math.hypot(ox, oz) || 1e-3;
    look.heading = Math.atan2(ox, oz);
    if (look.state === 'come') { const s = Math.min(od, (1.6 + od * 0.5) * dt); look.x += (ox / od) * s; look.z += (oz / od) * s; if (od < 0.7 + look.length * 0.5) { look.state = 'eye'; look.left = 0.5 + Math.random() * 1.6; look.nibbles = kind === 'bobber' ? 1 + Math.floor(Math.random() * 2) : 0; } } else if (look.state === 'eye') {
      const s = Math.max(0, od - 0.55 - look.length * 0.5) * Math.min(1, dt * 6); look.x += (ox / od) * s; look.z += (oz / od) * s;
      look.left -= dt;
      if (look.left <= 0) {
        if (look.nibbles > 0) { look.nibbles--; look.left = 0.6 + Math.random() * 0.8; water.poke(L.x, L.z, 0.3, 0.12); sound.plop(); g.dip = 0.35; } else if (Math.random() < takes({ kind: look.kind, lure: kind, score: work.score() })) {
          look.state = 'take'; look.left = hookWindow(kind === 'bobber' ? 'bobber' : look.kind); hud.alert('!'); sound.bite(); input.shake(0.7, 0.9, 260); if (spec.kind === 'top' || spec.kind === 'bait') splash(L.x, L.z, 0.5 + look.length); else water.poke(L.x, L.z, 0.5, 0.12); input.took('reel'); input.took('twitch');
          once('hook', 'Fish on! Click (or Space) the moment you see the ! to set the hook.', 'Fish on! Tap Reel the moment you see the ! to set the hook.', 'Fish on! Press {south} or {rt} the moment you see the ! to set the hook.');
        } else { look.state = 'go'; look.way = Math.random() * 6.28; look.left = 1.2; }
      }
    } else if (look.state === 'take') {
      look.left -= dt; look.x = L.x; look.z = L.z; L.y = Math.max(-0.5, L.y - dt * 2);
      if (input.took('reel') || twitch) { hook(look); return; }
      if (look.left <= 0) { if (Math.random() < 0.5) jakeSays(SAYS.missed); hud.toast('He spit it out.', 1.6); look.state = 'go'; look.way = Math.random() * 6.28; look.left = 1.2; }
    } else { look.left -= dt; look.heading = look.way; look.x += Math.sin(look.way) * 3 * dt; look.z += Math.cos(look.way) * 3 * dt; if (look.left <= 0) look = null; }
  }

  // ———— the fight
  function hook(f) {
    const p = skipper.at(), lb = poundsOf(f.kind, f.length);
    g.mode = 'fight'; g.state = 'fight';
    g.aim = Math.atan2(f.x - p.x, f.z - p.z); g.bearing = g.aim;
    g.fight = createFight({ kind: f.kind, pounds: lb, out: Math.max(4, Math.hypot(f.x - p.x, f.z - p.z)), power: skipper.rod.design.power });
    g.fish = skipper.makeFish(f.kind, f.length); scene.add(g.fish.group); g.fish.gape(0.7);
    look = null; swing = 0.6; skipper.lure.group.visible = false;
    sound.hooked(); input.shake(1, 0.6, 320); camera.kick(0.7); splash(f.x, f.z, 0.7 + f.length);
    once('fight', 'Hold to reel. When he runs, lean the rod the OTHER way with the mouse, and ease off before the needle hits red.', 'Hold Reel. When he runs, push the stick the OTHER way, and ease off before the needle hits red.', 'Hold {rt} to reel. When he runs, push the stick the OTHER way, and ease off the trigger before the needle hits red.');
  }
  function fighting(dt) {
    const F = g.fight, reel = input.winding(), p = skipper.at();
    const steer = input.x || (input.touch && !input.drag ? 0 : -input.px * 1.5);
    lean = toward(lean, clamp(steer, -1, 1), 9, dt);
    const end = F.step(dt, { reel, lean });
    // (The line's strain, in his hands.)
    if (F.tension > 1) input.shake(0.45, 0.9, 90); else if (F.act === 'run' && F.tension > 0.45) input.shake(0, 0.35 * F.tension, 70);
    wind = toward(wind, reel * (F.tension > 1 ? 0.25 : 1), 8, dt); sound.reel(dt, wind); sound.drag(F.act === 'run' && F.tension > 0.45 ? clamp(F.tension) : 0);
    const a = g.bearing + F.side * 0.75, x = p.x + Math.sin(a) * F.distance, z = p.z + Math.cos(a) * F.distance;
    // It stays in the water: where there is none, it is turned back.
    if (ground(x, z) > -0.25 && F.distance > 3) { F.way = -F.way; g.bearing += wrap(bs().heading - g.bearing) * dt * 0.4; F.distance = Math.max(2.5, F.distance - dt * 3); }
    g.aim = g.aim + wrap(a - g.aim) * (1 - Math.exp(-3 * dt));
    const near = smooth(9, 3, F.distance), deep = F.act === 'jump' ? 0 : lerp(0.75, 0.16, Math.max(near, F.tension * 0.5)), y = F.high * (0.75 + 0.25 * F.strength) - deep * (1 - F.high), f = g.fish, L = g.lure;
    if (F.act === 'jump' && !g.up) { splash(x, z, 0.8 + f.length); hud.alert('Jump!', 0.7); input.shake(0.5, 0.8, 200); } if (F.act !== 'jump' && g.up) splash(x, z, 1 + f.length); g.up = F.act === 'jump';
    if ((F.act === 'run' || near > 0.3) && Math.random() < dt * (3 + 5 * near)) { water.poke(x, z, 0.4 + f.length * 0.4, 0.10); water.froth(x, z, 0.3 + f.length * 0.4, 0.75); }
    const away = F.act === 'run' ? a + F.way * 1.15 : a + Math.PI;
    g.turn = (g.turn ?? away) + wrap(away - (g.turn ?? away)) * (1 - Math.exp(-6 * dt));
    f.group.position.set(x, y, z); f.group.rotation.order = 'YXZ'; f.group.rotation.set(F.act === 'jump' ? -Math.cos(Math.PI * clamp(1 - F.left / 1.05)) * 0.95 : 0.06, g.turn, F.act === 'jump' ? Math.sin(g.time * 24) * 0.5 : Math.sin(g.time * 9) * 0.18);
    f.swim(dt, F.act === 'jump' ? 3 : F.act === 'run' ? 2 : 0.8); if (F.act === 'jump') f.curl(Math.sin(g.time * 20) * 0.9); else f.curl(0);
    f.group.updateMatrixWorld(true); v.set(...f.lip).applyMatrix4(f.group.matrixWorld); L.x = v.x; L.y = v.y; L.z = v.z;
    if (end) finish(end);
  }
  function finish(end) {
    const f = g.fish, F = g.fight;
    sound.drag(0); g.fight = null; g.up = false; g.turn = null; scene.remove(f.group);
    if (end !== 'landed') { g.fish = null; skipper.dropFish(f); if (end === 'snapped') { sound.snap(); input.shake(1, 1, 380); camera.kick(1); hud.alert('Snapped!', 1.2); jakeSays(SAYS.snap); } else { hud.alert('Threw it!', 1.2); jakeSays(SAYS.lost); } g.mode = 'fish'; pullIn(); linesBack(); return; }
    g.mode = 'land'; g.state = 'land'; g.since = 0; camera.center(); splash(g.lure.x, g.lure.z, 0.8);
    f.gape(0.4); f.group.position.set(0, 0, 0); skipper.show(f);
    const c = { kind: f.kind, pounds: F.pounds, length: f.length }, note = save.log(c), big = f.length > SPECIES[f.kind].size[1] * 1.22; g.caught++;
    let kept = null; const T = g.classic;
    if (T) { T.well.push(F.pounds); T.well.sort((a, b) => b - a); const i = T.well.indexOf(F.pounds); T.well.length = Math.min(THREE, T.well.length); kept = i < THREE ? `Livewell #${i + 1}` : null; if (!kept) hud.toast('Smaller than all five in the livewell.', 3); }
    sound.caught(big || note.first); input.shake(0.4, 0.8, 300); card = { ...c, ...note, kept };
    hud.card({ ...card, done: () => letGo(), photo: () => input.press('photo') });
    if (big || note.first || Math.random() < 0.5) jakeSays(big ? SAYS.bigfish : SAYS.fish);
  }
  function letGo() {
    const f = g.fish; if (!f) return;
    hud.card(null); card = null; skipper.show(null); g.fish = null; skipper.dropFish(f);
    const p = skipper.at(), x = p.x + Math.sin(g.aim) * 2.2, z = p.z + Math.cos(g.aim) * 2.2; splash(x, z, 0.8 + f.length * 0.6); shadows.push({ x, z, heading: g.aim, length: f.length, left: 3, speed: 2 });
    g.mode = 'fish'; pullIn(); input.clear(); linesBack();
  }
  /** He was trolling when it bit: back to it, as it was set. */
  function linesBack() { if (!resume) return; resume = false; drive(); trollOn(true); }

  // ———— the whistle
  function whistle() {
    if (g.breath > 0) { if (g.breath < 10) jakeSays(SAYS.cooldown); return; }
    g.breath = 12; sound.whistle(); camera.kick(0.25); jakeSays(SAYS.whistle);
    const p = skipper.at(); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; water.poke(p.x + Math.sin(a) * 4, p.z + Math.cos(a) * 4, 0.6, 0.06); }
  }

  // ———— trolling
  /** How hard the motor must push to go as fast as he has set. */
  const towing = () => { const top = boat().topSpeed, want = Math.min(g.tow.mph / MPH, top * 0.9); return clamp(want / top + (want - bs().speed) * 0.25, 0, 1); };
  function trollLines(dt) {
    const b = bs(), T = g.tow, lines = skipper.lines, bed = Math.max(0, -ground(b.x, b.z)), here = placeAt(b.x, b.z);
    if (!bite) {
      T.mph = clamp(T.mph + input.y * 1.3 * dt, ...TOW.mph);
      const more = (input.held('twitch') ? 1 : 0) - (input.held('recast') ? 1 : 0);
      if (more) { T.out = clamp(T.out + more * 8 * dt, ...TOW.out); if (T.out > TOW.out[0] && T.out < TOW.out[1]) sound.reel(dt, 0.7); }
      for (const t of lines) {
        // On the bottom: a warning, and then it is fast in something.
        if (t.snag > 0.8) once('bottom', 'Your lures are ticking the bottom. Bring some line in with R, or speed up, before one snags.', 'Your lures are ticking the bottom. Bring some line in, or speed up, before one snags.', 'Your lures are ticking the bottom. Bring some line in with {lb}, or speed up, before one snags.');
        if (t.snag > SNAG) { t.snag = 0; t.out = 3; hud.alert('Snagged!', 1); hud.toast('That one was the lake. Run them shallower.', 2.6); sound.snap(); input.shake(0.6, 0.3, 200); camera.kick(0.3); continue; }
        const now = placeAt(t.x, t.z), run = { place: now, lure: skipper.lure.kind, depth: t.depth, mph: t.speed * MPH, hour: g.hour };
        if (t.out < TOW.out[0] * 0.8 || t.snag > 0 || Math.random() > dt * strikeRate({ ...run, change: t.change })) continue;
        bite = { line: t, ...whoLooks({ ...run, size: 1.7 }), left: 3.6 }; t.pull = 1; hud.alert('Rod down!', 1.6); sound.bite(); input.shake(0.8, 0.8, 420); splash(t.x, t.z, 0.8); input.took('reel'); input.took('fish'); break;
      }
      // What the sonar sees go by under him.
      if (bed > 1 && Math.random() < dt * 0.55 * here.good) {
        const kind = weighted(here.fish), { deep, size } = SPECIES[kind], low = Math.min(deep[1], bed - 0.3), high = Math.min(deep[0] + 0.4, low);
        echoes.push({ depth: Math.max(0.4, lerp(high, low, Math.random())), length: size[1] * (0.75 + Math.random() * 0.6) });
      }
      return;
    }
    bite.left -= dt; sound.drag(0.5); if (Math.random() < dt * 8) water.poke(bite.line.x, bite.line.z, 0.5, 0.12);
    if (input.took('reel') || input.took('fish')) { const f = { ...bite, x: bite.line.x, z: bite.line.z }; bite = null; b.throttle = 0; b.speed *= 0.3; stand(1); resume = true; hook(f); return; }
    if (bite.left <= 0) { bite.line.pull = 0; bite = null; sound.drag(0); hud.toast('Gone. Grab the rod sooner!', 2.5); }
  }
  /** What the fish finder has to show. */
  function sonar() {
    const b = bs(), lines = skipper.lines.map((t) => ({ depth: t.depth, snag: t.snag, bite: t.pull > 0 })), ft = (m) => Math.round(m * FEET), deep = lines.map((l) => l.depth), a = ft(Math.min(...deep)), z = ft(Math.max(...deep)), bed = Math.max(0, -ground(b.x, b.z));
    return { bed, lines, marks: echoes, speed: Math.abs(b.speed), lures: a === z ? `${a} ft` : `${a}–${z} ft`, line: ft(g.tow.out), bottom: ft(bed) };
  }

  // ———— the Classic
  function startClassic() { g.classic = { left: CLASSIC.seconds, well: [], done: false }; g.hour = CLASSIC.from; bs().speed = 0; boat().place(START.x, START.z, START.heading); camera.cut(); drive(); hud.alert('Lines in!', 2); sound.horn(); hud.toast('The Whistleblower Classic: your five biggest fish. Be back never, it ends by itself.', 7); }
  const standings = (t) => [...RIVALS.map((r, i) => ({ name: r.name, pounds: rivalWeight(i, t) })), { name: 'Jake', pounds: g.classic.well.reduce((s, w) => s + w, 0), me: true }].sort((a, b) => b.pounds - a.pounds);
  function classic(dt) {
    const T = g.classic; if (!T || T.done) return;
    T.left -= dt; g.hour = lerp(CLASSIC.to, CLASSIC.from, clamp(T.left / CLASSIC.seconds));
    if (T.left < 30 && !T.warned) { T.warned = true; hud.toast('Thirty seconds!', 3); }
    if (T.left <= 0 && g.mode !== 'fight' && g.mode !== 'land') { T.done = true; sound.horn(); const table = standings(1), rank = table.findIndex((r) => r.me) + 1, mine = table[rank - 1].pounds; if (rank === 1) save.data.wins++; const best = mine > save.data.best; save.data.best = Math.max(save.data.best, mine); save.keep(); g.onClassic?.({ table, rank, best }); }
  }

  /** Bumped off whatever is standing in the water. Where that would put it ashore, it stays as it was. */
  let clear = null;
  function bump() {
    const b = bs(), hit = scenery.solids.shove(b, boat().info);
    if (hit > 0.4) b.hit = hit;
    if (clear && blocked(b.x, b.z) && !blocked(clear.x, clear.z) && Math.hypot(b.x - clear.x, b.z - clear.z) < 2) { Object.assign(b, clear); b.speed = 0; }
    clear = { x: b.x, z: b.z, heading: b.heading };
    const { position, rotation } = boat().group; position.x = b.x; position.z = b.z; rotation.y = b.heading;
    scenery.part(b, boat().info);
  }
  const blocked = (x, z) => aground(x, z, boat().info.maxHp ? 0.42 : 0.2);
  function trollingMotor(dt) {
    // From the front deck: the little motor takes him the way he is looking.
    const b = bs(), push = input.y; g.push = toward(g.push ?? 0, push * 0.95, 1.6, dt);
    const nx = b.x + Math.sin(g.aim) * g.push * dt, nz = b.z + Math.cos(g.aim) * g.push * dt;
    if (!blocked(nx, nz) && !blocked(nx + Math.sin(b.heading) * 2.6, nz + Math.cos(b.heading) * 2.6)) { b.x = nx; b.z = nz; }
    boat().troll(wrap(g.aim - b.heading), Math.abs(g.push), dt);
  }

  /** Water deep enough for the boat, a cast away from the middle of place `p` and nearest the open lake. */
  function berth(p) {
    let best = [START.x, START.z], least = Infinity;
    for (let r = 13; r < 40; r += 3) for (let a = 0; a < 6.28; a += 0.26) { const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (ground(x, z) > -1.1 || scenery.solids.near(x, z, 4.5) || blocked(x + 3, z) || blocked(x - 3, z) || blocked(x, z + 3) || blocked(x, z - 3)) continue; const c = r + Math.hypot(x, z) * 0.02; if (c < least) { least = c; best = [x, z]; } }
    return best;
  }

  function shade(dt) {
    const p = bs();
    for (const s of shadows) { s.left -= dt; s.x += Math.sin(s.heading) * s.speed * dt; s.z += Math.cos(s.heading) * s.speed * dt; s.heading += Math.sin(g.time * 1.3 + s.length * 40) * dt * 0.7; }
    shadows = shadows.filter((s) => s.left > 0 && ground(s.x, s.z) < -0.4);
    if (shadows.length < 2 && Math.random() < dt * 0.35) { const a = Math.random() * 6.28, r = 5 + Math.random() * 12, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (ground(x, z) < -0.7) shadows.push({ x, z, heading: Math.random() * 6.28, length: 0.25 + Math.random() * 0.45, speed: 0.35 + Math.random() * 0.4, left: 9 + Math.random() * 9 }); }
    const list = [g.fight && g.fight.high < 0.05 ? { x: g.fish.group.position.x, z: g.fish.group.position.z, heading: g.turn, length: g.fish.length } : look && look.state !== 'take' ? look : null, ...shadows];
    for (const [i, u] of [water.uniforms.uFishA, water.uniforms.uFishB, water.uniforms.uFishC].entries()) { const s = list[i]; if (s) u.value.set(s.x, s.z, s.heading ?? 0, s.length * 1.25 * smooth(0, 1, s.left ?? 1)); else u.value.w = 0; }
  }

  const K = (...pairs) => JSON.stringify(pairs), touch = () => input.touch;
  function hint() {
    const L = input.label;
    if (input.pad) {
      if (g.mode === 'drive') return !g.trolling ? K([L('rt'), 'Go'], [L('north'), 'Fish'], [L('west'), 'Troll'], [L('back'), 'Map'], [L('start'), 'Pause']) : bite ? K([L('south'), 'Grab the rod!']) : K([`${L('lt')} ${L('rt')}`, 'Speed'], [L('rb'), 'Let line out'], [L('lb'), 'Bring it in'], [L('west'), 'Stop trolling']);
      if (g.mode === 'fight') return K([L('rt'), 'Reel'], ['Stick', 'Lean the rod away']);
      if (g.mode === 'land') return K([L('south'), 'Let go'], [L('west'), 'Photo']);
      if (g.state === 'work') return look?.state === 'take' ? K([L('south'), 'SET THE HOOK!']) : K([L('rt'), 'Reel'], [L('west'), 'Twitch'], [L('east'), 'Reel in']);
      return K([L('rt'), 'Wind up & cast'], [L('north'), 'Back to the wheel'], ['D-pad up', 'Tackle']);
    }
    if (touch()) return g.mode === 'fish' && look?.state === 'take' ? K(['', 'Tap Reel!']) : '';
    if (g.mode === 'drive') return g.trolling ? (bite ? K(['Space', 'Grab the rod!']) : K(['W S', 'Speed'], ['A D', 'Turn'], ['E', 'Let line out'], ['R', 'Bring it in'], ['T', 'Stop trolling'])) : K(['WASD', 'Drive'], ['F', 'Fish'], ['T', 'Troll'], ['Q', 'Whistle'], ['Tab', 'Tackle'], ['Esc', 'Menu']);
    if (g.mode === 'fight') return K(['Hold', 'Reel'], ['Mouse', 'Lean the rod away']);
    if (g.mode === 'land') return K(['Space', 'Let go'], ['P', 'Photo']);
    if (g.state === 'work') return look?.state === 'take' ? K(['Click', 'SET THE HOOK!']) : K(['Hold', 'Reel'], ['E', 'Twitch'], ['R', 'Reel in']);
    return K(['Hold', 'Wind up & cast'], ['W S', 'Trolling motor'], ['F', 'Back to the wheel'], ['Tab', 'Tackle']);
  }

  // (Not Object.assign, which would take what its getters say now, for good.)
  Object.defineProperties(g, Object.getOwnPropertyDescriptors({
    drive, stand, startClassic, standings, letGo, whistle, trollOn, hook, onScreen,
    freeFish() { g.classic = null; g.hour = Math.max(6, g.hour); drive(); once('drive', 'W to go, A and D to steer. Find a spot and press F to fish.', 'The stick drives the boat. Find a spot and tap Fish.', '{rt} to go, {lt} to back up, left stick to steer. Find a spot and press {north} to fish.'); },
    /** Back to where nothing is going on (the title's picture). */
    home() { resume = false; if (g.fish) { if (g.mode === 'land') letGo(); else finish('threw'); } g.classic = null; hud.card(null); drive(); if (g.trolling) trollOn(false); boat().place(START.x, START.z, START.heading); bs().speed = 0; },
    /** Straight to a place, nose to the middle of the lake. */
    goTo(p) { if (g.mode === 'fight' || g.mode === 'land') return; if (g.trolling) trollOn(false); const [x, z] = berth(p); drive(); boat().place(x, z, Math.atan2(p.x - x, p.z - z)); bs().speed = 0; bs().throttle = 0; camera.cut(); },
    /** He has just been put in another boat. */
    afloat() { if (g.mode !== 'title') drive(); g.trolling = false; bite = null; },
    /** A new lure or rod in his hands: whatever was in the water comes in. */
    retie() { if (g.mode === 'fish') pullIn(); work = createWork(save.data.rig.lure); if (g.trolling) trollOn(true); },
    get look() { return look; }, set look(l) { look = l; }, get bite() { return bite; }, get card() { return card; },
    update(dt, { playing = true } = {}) {
      g.time += dt; g.breath = Math.max(0, g.breath - dt);
      const b = bs(), sk = skipper.state;
      if (playing) {
        if (g.classic) classic(dt); else g.hour = (g.hour + (dt / 60) * PACE) % 24;
        if (input.took('whistle')) whistle();
      }
      let throttle = 0, steer = 0;
      if (playing && g.mode === 'drive') {
        if (input.took('troll')) trollOn(!g.trolling);
        else if (input.took('fish') && !bite) { if (Math.abs(b.speed) > 5) hud.toast('Slow down first.', 1.6); else { b.throttle = 0; if (g.trolling) trollOn(false); stand(0); sound.tick(); } }
        if (g.mode === 'drive') { throttle = input.y; steer = input.x; if (g.trolling) { throttle = towing(); trollLines(dt); } }
      }
      const hit = b.hit;
      boat().update(dt, { throttle, steer, level: (x, z) => water.level(x, z, g.time), blocked });
      bump();
      if (b.hit && b.hit !== hit && b.hit > 0.4) { sound.bump(); input.shake(0.9, 0.4, 220); camera.kick(Math.min(1, b.hit * 0.4)); } b.hit = 0;
      if (playing && g.mode === 'fish') {
        trollingMotor(dt);
        // The view goes round as he looks to the side; the rod goes the rest of the way.
        const edge = input.touch ? 0 : Math.sign(input.px) * smooth(0.45, 1, Math.abs(input.px));
        if (g.state !== 'work') g.aim += (input.x * 1.5 - edge * 1.1) * dt; else { const p = skipper.at(), a = Math.atan2(g.lure.x - p.x, g.lure.z - p.z); g.aim += wrap(a - g.aim) * (1 - Math.exp(-4 * dt)); }
        if (input.touch && input.drag && g.state === 'ready') g.aim -= input.dragX * 0.006;
        if (g.state === 'ready') { if (input.took('reel')) { g.state = 'charge'; g.power = 0; g.rise = 1; } else if (input.took('fish')) { drive(); sound.tick(); } } else if (g.state === 'charge') { g.power += dt * 0.85 * g.rise; if (g.power > 1) { g.power = 1; g.rise = -1; } if (g.power < 0.05) { g.power = 0.05; g.rise = 1; } if (!input.held('reel')) cast(); } else if (g.state === 'fly') {
          const f = g.flight; f.t += dt / f.long; const t = Math.min(1, f.t); g.lure.x = lerp(f.from[0], f.to[0], t); g.lure.z = lerp(f.from[2], f.to[1], t); g.lure.y = lerp(f.from[1], 0, t) + f.high * 4 * t * (1 - t) * 0.8; if (t >= 1) wet();
        } else if (g.state === 'work') { workLure(dt); if (input.took('recast') && g.state === 'work') pullIn(); if (input.took('fish') && g.state === 'work') pullIn(); }
      } else if (playing && g.mode === 'fight') fighting(dt);
      else if (playing && g.mode === 'land') { g.since += dt; if (g.since > 0.9 && (input.took('reel') || input.took('ok') || input.took('fish'))) letGo(); }
      if (playing && g.mode === 'drive' && !g.trolling && Math.abs(b.speed) < 2 && Math.random() < dt / 70) jakeSays(SAYS.quiet);
      shade(dt);

      // How he holds the rod for all that.
      const F = g.fight, state = g.mode === 'fight' ? 'fight' : g.state;
      sk.jerk = Math.max(0, (sk.jerk ?? 0) - dt * 4); swing = Math.max(0, swing - dt * 2.2);
      let pitch = 0.62, yaw = 0, bodyLean = 0, bend = 0, reachOut = 0.2;
      if (state === 'charge') { pitch = lerp(0.8, 2.25, smooth(0, 0.35, g.power)); yaw = 0; sk.work = 'butt'; bodyLean = 0.25; } else if (state === 'fly') { pitch = lerp(0.55, 0.30, swing); reachOut = 0.2 + swing * 0.6; bodyLean = -0.3 * swing; sk.work = 'off'; } else if (state === 'work') { pitch = 0.42 + sk.jerk * 0.45; sk.work = 'reel'; } else if (state === 'fight') { pitch = clamp(0.80 + 0.22 * F.tension - 0.45 * F.high, 0.3, 1.25); yaw = lean * 0.72; bodyLean = clamp(0.25 + F.tension * 0.7); bend = 0.22 + 0.2 * F.tension; sk.work = F.pounds > 5 && !input.held('reel') ? 'fore' : 'reel'; } else sk.work = 'reel';
      const quick = state === 'fly' ? 22 : 9; sk.pitch = toward(sk.pitch, pitch, quick, dt); sk.lean = toward(sk.lean, bodyLean, 6, dt); sk.bend = toward(sk.bend, bend, 6, dt); sk.reach = toward(sk.reach ?? 0.2, reachOut, 9, dt); sk.swing_ = toward(sk.swing_, yaw, 9, dt);
      // The lure, and the line to it.
      const lure = skipper.lure, L = g.lure, out = ['fly', 'work', 'fight'].includes(state) && (g.mode === 'fish' || g.mode === 'fight'), tip = skipper.tip(), far = Math.hypot(L.x - tip.x, L.z - tip.z);
      slackness = toward(slackness, state === 'fight' ? clamp(0.5 - F.tension) * 0.8 : state === 'fly' ? 0.6 : wind > 0.4 ? 0.10 : clamp(far * 0.05, 0.1, 1.1), 5, dt);
      // (Seen only while it is out: the tackle shop holds it up to look at, after this, and it must not be left hanging there.)
      lure.group.visible = out && state !== 'fight';
      if (out && state !== 'fight') {
        g.dip = Math.max(0, (g.dip ?? 0) - dt);
        const bob = lure.spec.kind === 'top' || lure.spec.kind === 'bait' ? water.level(L.x, L.z, g.time) + 0.02 : 0, sink = lure.kind === 'bobber' ? (look?.state === 'take' ? -0.35 : -g.dip * 0.4) : 0;
        lure.group.position.set(L.x, L.y + bob + sink, L.z); lure.group.rotation.set(0, Math.atan2(tip.x - L.x, tip.z - L.z), 0);
        if (lure.bobber) { lure.bobber.position.y = 0.05; lure.bobber.rotation.x = 0.12 * Math.sin(g.time * 2.3) + (look?.state === 'eye' ? 0.2 * Math.sin(g.time * 14) : 0); }
        lure.update(dt, wind * 1.4 + mile * 3);
      }
      skipper.update(dt, { aim: g.mode === 'fish' || g.mode === 'fight' || g.mode === 'land' ? g.aim : null, line: out ? { x: L.x, y: state === 'work' ? lure.group.position.y + (lure.bobber ? 0.14 : 0) : L.y, z: L.z, floor: state === 'fight' ? -0.4 : state === 'work' && L.y < -0.05 ? L.y : 0.012 } : null, slack: slackness, tension: state === 'fight' ? 0.25 + 0.75 * F.tension : state === 'work' ? (look?.state === 'take' ? 0.6 : 0.06 + wind * 0.13 + sk.jerk * 0.25) : 0, winding: wind * (out ? 1 : 0), time: g.time });
      skipper.churn(dt);
      const u = water.uniforms; u.uBoat.value.set(b.x, b.z, Math.sin(b.heading), Math.cos(b.heading)); u.uHull.value.set(boat().info.beam * 0.52, boat().info.length * 0.5); u.uAboard.value.copy(boat().group.matrixWorld).invert();
      const D = boat().design.motor; sound.motor(g.mode === 'drive' ? Math.max(Math.abs(b.throttle), 0.05) : 0, Math.abs(b.speed), g.mode === 'drive' ? (boat().info.maxHp ? D.hp : 0) : 0);

      const here = placeAt(b.x, b.z);
      if (playing && here !== place) { place = here; if (here.about && was !== here.id) { was = here.id; hud.toast(`${here.name}: ${here.about}`, 5); sound.pencil(); } }
      const T = g.classic, table = T ? standings(1 - clamp(T.left / CLASSIC.seconds)) : null, mine = table?.findIndex((r) => r.me) ?? 0;
      hud.update(dt, {
        playing, place: here, hour: g.hour, light: world.light.name, x: b.x, z: b.z, heading: b.heading, driving: g.mode === 'drive', mph: boat().mph, trolling: g.trolling, bite: !!bite, sonar: g.trolling && g.mode === 'drive' ? sonar() : null, hint: playing ? hint() : '', fight: g.mode === 'fight' ? F : null, lean, power: g.state === 'charge' && g.mode === 'fish' ? g.power : null,
        score: T ? JSON.stringify([['Time', `${Math.floor(Math.max(0, T.left) / 60)}:${String(Math.floor(Math.max(0, T.left) % 60)).padStart(2, '0')}`, T.left < 30 ? 'hot' : ''], [`Livewell (${T.well.length} of 5)`, pounds(T.well.reduce((s, w) => s + w, 0))], ['Place', `${mine + 1} of ${table.length}`], [mine ? 'Ahead' : 'Behind', `${table[mine ? mine - 1 : 1].name}, ${pounds(table[mine ? mine - 1 : 1].pounds)}`, 'small']]) : JSON.stringify([['Caught today', String(g.caught)]]),
      });
    },
    /** Where a cast would come down, for the ring on the water. */
    ring: () => (g.mode === 'fish' && g.state === 'charge' ? landing() : null),
    insideLake: inside,
  }));
  void sketch;
  return g;
}

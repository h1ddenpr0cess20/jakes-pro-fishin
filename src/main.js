import { createCamera } from './camera.js';
import { createGame } from './game.js';
import { createHud, h } from './hud.js';
import { createInput } from './input.js';
import { createMenus } from './menus.js';
import { takePhoto } from './photo.js';
import { createRing } from './ring.js';
import { createSave } from './save.js';
import { createSkipper } from './skipper.js';
import { createSound } from './sound.js';
import { createWorld } from './world.js';

const host = document.getElementById('game'), ui = document.getElementById('ui'), loading = document.getElementById('loading');

async function start() {
  const save = createSave(), { settings } = save.data;
  await Promise.all(['20px Brush', '20px Marker'].map((f) => document.fonts.load(f).catch(() => null)));
  const world = await createWorld(host, { pixelRatio: settings.fine ? 1.5 : 1 }), input = createInput(host, settings), hud = createHud(ui, input), sound = createSound(settings);
  const skipper = await createSkipper(world, save), camera = createCamera(world), game = await createGame({ world, skipper, camera, input, hud, sound, save });
  const menus = createMenus({ world, game, skipper, camera, hud, input, sound, save }), ring = createRing(world.GFX, world.scene), { stage, water, sketch, renderer } = world;
  let hour = -1, wantPhoto = false;
  menus.title();
  camera.cut();

  function frame(dt) {
    input.read(menus.open ? 'menu' : game.mode === 'drive' && game.trolling ? 'troll' : game.mode === 'title' ? 'menu' : game.mode);
    if (input.lost) { input.lost = false; if (!menus.open) menus.pause(); hud.toast('The controller went away.', 3); }
    const paused = !!menus.open;
    menus.keys(!paused);
    if (input.took('photo') && !menus.open) wantPhoto = true;
    menus.pad(dt);
    const playing = !menus.open;
    hud.show(playing);
    game.update(dt, { playing });
    const mode = playing ? game.mode : 'orbit', F = game.fight, L = game.lure;
    const target = !playing ? null : game.mode === 'fight' && F ? { x: L.x, y: Math.max(0, L.y), z: L.z } : game.mode === 'fish' && (game.state === 'work' || game.state === 'fly') ? { x: L.x, y: 0, z: L.z } : null;
    camera.update(dt, { mode, skipper, input, towing: game.trolling, aim: game.aim, target, time: game.time, orbit: playing ? null : menus.orbit(game.time) });
    if (Math.abs(game.hour - hour) > 0.004 || true) { hour = game.hour; world.setHour(hour, game.time); }
    const b = skipper.boat.state, focus = target && game.mode !== 'drive' ? { x: (b.x + target.x) / 2, z: (b.z + target.z) / 2 } : b;
    ring.update(playing ? game.ring() : null, game.time, world.camera);
    water.update(dt, game.time, world.camera, focus);
    sketch.update(game.time);
    sound.update(dt, world.light.dark ?? 0);
    water.reflect(renderer, world.scene, world.camera, settings.fine ? 0.5 : 0.4);
    stage.render();
    if (wantPhoto) { wantPhoto = false; takePhoto(renderer.domElement, game.card, hud); sound.tick(); }
    input.done();
  }
  let last = performance.now();
  renderer.setAnimationLoop((now) => { const t = now ?? performance.now(), dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t; if (!window.jake?.hold) frame(dt); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.quiet(); input.clear(); if (!menus.open && game.classic && !game.classic.done) menus.pause(); } });
  // (For trying things out from the console, and for the tests that play it.)
  window.jake = { game, skipper, camera, menus, world, input, save, hud, frame, hold: false };
  loading?.remove();
}

start().catch((e) => { console.error(e); if (loading) { loading.innerHTML = ''; loading.append(h('h1', {}, 'Got a snag'), h('p', {}, `The lake would not draw itself: ${e.message}`), h('p', {}, 'It needs a browser with WebGL 2 switched on.')); } });

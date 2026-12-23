/** Keys, mouse, touch and a gamepad, as one: which way, what is held, and what has just been pressed. */
import { activePad, padLabel, readPad, rumble } from 'madness-engine/gamepad';
import { PAD_ACTS, padAxes } from './pad.js';
import { clamp } from './util.js';

const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const ACTS = { Space: 'reel', KeyF: 'fish', KeyE: 'twitch', ShiftLeft: 'twitch', ShiftRight: 'twitch', KeyT: 'troll', KeyQ: 'whistle', KeyR: 'recast', KeyM: 'map', KeyJ: 'journal', Tab: 'tackle', Escape: 'menu', Enter: 'ok', KeyP: 'photo' };

const PAD_BUTTONS = ['south', 'east', 'west', 'north', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'up', 'down', 'left', 'right'];

export function createInput(surface, settings = {}) {
  const held = new Set(), pressed = new Set(), sources = new Map(), listeners = [];
  const state = { x: 0, y: 0, px: 0, py: 0, dragX: 0, dragY: 0, touch: matchMedia('(pointer: coarse)').matches, stick: null, pad: false, family: 'generic', look: [0, 0], nav: [0, 0], lost: false, typing: () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) };
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); listeners.push(() => t.removeEventListener(e, f, o)); };
  const press = (name, from) => { if (!held.has(name)) pressed.add(name); held.add(name); sources.set(from, name); }, lift = (from) => { const n = sources.get(from); sources.delete(from); if (n && ![...sources.values()].includes(n)) held.delete(n); };
  on(window, 'keydown', (e) => { const n = KEYS[e.code] ?? ACTS[e.code]; if (!n || state.typing() || e.ctrlKey || e.metaKey) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) press(n, e.code); state.touch = state.pad = false; });
  on(window, 'keyup', (e) => lift(e.code));
  on(window, 'blur', () => { held.clear(); sources.clear(); });
  const aim = (e) => { state.px = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1); state.py = clamp((e.clientY / innerHeight) * 2 - 1, -1, 1); };
  on(surface, 'pointerdown', (e) => { state.touch = e.pointerType === 'touch'; state.pad = false; aim(e); if (e.button === 2) press('twitch', 'm2'); else if (!state.touch) press('reel', 'm0'); surface.setPointerCapture?.(e.pointerId); state.drag = [e.clientX, e.clientY]; });
  on(surface, 'pointermove', (e) => { if (state.pad && Math.hypot(e.movementX, e.movementY) < 3) return; state.pad = false; if (e.pointerType !== 'touch' || state.drag) aim(e); if (state.drag) { state.dragX += e.clientX - state.drag[0]; state.dragY += e.clientY - state.drag[1]; state.drag = [e.clientX, e.clientY]; } });
  const up = (e) => { lift(e.button === 2 ? 'm2' : 'm0'); state.drag = null; };
  on(surface, 'pointerup', up); on(surface, 'pointercancel', up);
  on(surface, 'contextmenu', (e) => e.preventDefault());
  on(window, 'gamepaddisconnected', () => { if (state.pad) { state.pad = false; state.lost = true; lost(); } });
  let device = null, wind = 0, buzz = 0;
  const down = new Set(), lost = () => { for (const b of down) lift(`pad ${b}`); down.clear(); wind = 0; state.look = state.nav = [0, 0]; };
  return Object.assign(state, {
    held: (n) => held.has(n),
    /** Whether `n` has been pressed since it was last asked (or since the frame ended). */
    took: (n) => pressed.delete(n),
    press(n) { pressed.add(n); },
    /** A button on the screen: `el` does `name` while it is down. */
    button(el, name) { el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); state.touch = e.pointerType === 'touch'; state.pad = false; press(name, el); el.setPointerCapture?.(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => lift(el)); },
    /** How fast he winds, 0 to 1: a trigger pulled part way, slower. */
    winding() { for (const [from, n] of sources) if (n === 'reel' && from !== 'pad rt') return 1; return wind; },
    /** What the button by that name is called on the controller in hand. */
    label: (name) => padLabel(name, state.family),
    /** Shakes the controller, if that is what he is playing with. */
    shake(strong, weak = strong, ms = 160) { if (!state.pad || settings.rumble === false) return; const now = performance.now(); if (now < buzz && strong < 0.5) return; buzz = now + ms; rumble(device, { strong, weak, duration: ms }); },
    /** Once a frame, before anything is asked. `mode` is what is going on, one of PAD_ACTS. */
    read(mode = 'drive') {
      let x = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0), y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
      if (state.stick) { x -= state.stick[0]; y -= state.stick[1]; }
      device = activePad();
      if (device) {
        const pad = readPad(device), acts = PAD_ACTS[mode], at = padAxes(pad, mode);
        state.family = pad.family;
        for (const b of PAD_BUTTONS) {
          if (!pad.held(b)) { if (down.delete(b)) lift(`pad ${b}`); continue; }
          if (down.has(b)) continue;
          down.add(b); state.pad = true; state.touch = false;
          if (acts[b]) press(acts[b], `pad ${b}`);
        }
        if (Math.hypot(...pad.left) > 0.2 || Math.hypot(...pad.right) > 0.2) { state.pad = true; state.touch = false; }
        if (state.pad) { x += at.x; y += at.y; wind = at.reel; state.look = at.look; state.px = state.py = 0; const cross = (a, b) => (pad.held(a) ? 1 : 0) - (pad.held(b) ? 1 : 0); state.nav = [pad.left[0] + cross('right', 'left'), pad.left[1] + cross('up', 'down')]; } else { wind = 0; state.look = state.nav = [0, 0]; }
      } else if (down.size) lost();
      document.body.classList.toggle('pad', state.pad);
      state.x = clamp(x, -1, 1); state.y = clamp(y, -1, 1);
    },
    done() { pressed.clear(); state.dragX = state.dragY = 0; },
    clear() { held.clear(); pressed.clear(); sources.clear(); wind = 0; },
    dispose() { for (const f of listeners) f(); },
  });
}

/** Keys, mouse, touch and a gamepad, as one: which way, what is held, and what has just been pressed. */
import { readPad } from 'madness-engine/gamepad';
import { clamp } from './util.js';

const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const ACTS = { Space: 'reel', KeyF: 'fish', KeyE: 'twitch', ShiftLeft: 'twitch', ShiftRight: 'twitch', KeyT: 'troll', KeyQ: 'whistle', KeyR: 'recast', KeyM: 'map', KeyJ: 'journal', Tab: 'tackle', Escape: 'menu', Enter: 'ok', KeyP: 'photo' };

export function createInput(surface) {
  const held = new Set(), pressed = new Set(), sources = new Map(), listeners = [];
  const state = { x: 0, y: 0, px: 0, py: 0, dragX: 0, dragY: 0, touch: matchMedia('(pointer: coarse)').matches, stick: null, typing: () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) };
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); listeners.push(() => t.removeEventListener(e, f, o)); };
  const press = (name, from) => { if (!held.has(name)) pressed.add(name); held.add(name); sources.set(from, name); }, lift = (from) => { const n = sources.get(from); sources.delete(from); if (n && ![...sources.values()].includes(n)) held.delete(n); };
  on(window, 'keydown', (e) => { const n = KEYS[e.code] ?? ACTS[e.code]; if (!n || state.typing() || e.ctrlKey || e.metaKey) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) press(n, e.code); state.touch = false; });
  on(window, 'keyup', (e) => lift(e.code));
  on(window, 'blur', () => { held.clear(); sources.clear(); });
  const aim = (e) => { state.px = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1); state.py = clamp((e.clientY / innerHeight) * 2 - 1, -1, 1); };
  on(surface, 'pointerdown', (e) => { state.touch = e.pointerType === 'touch'; aim(e); if (e.button === 2) press('twitch', 'm2'); else if (!state.touch) press('reel', 'm0'); surface.setPointerCapture?.(e.pointerId); state.drag = [e.clientX, e.clientY]; });
  on(surface, 'pointermove', (e) => { if (e.pointerType !== 'touch' || state.drag) aim(e); if (state.drag) { state.dragX += e.clientX - state.drag[0]; state.dragY += e.clientY - state.drag[1]; state.drag = [e.clientX, e.clientY]; } });
  const up = (e) => { lift(e.button === 2 ? 'm2' : 'm0'); state.drag = null; };
  on(surface, 'pointerup', up); on(surface, 'pointercancel', up);
  on(surface, 'contextmenu', (e) => e.preventDefault());
  let padWas = new Set();
  return Object.assign(state, {
    held: (n) => held.has(n),
    /** Whether `n` has been pressed since it was last asked (or since the frame ended). */
    took: (n) => pressed.delete(n),
    press(n) { pressed.add(n); },
    /** A button on the screen: `el` does `name` while it is down. */
    button(el, name) { el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); state.touch = e.pointerType === 'touch'; press(name, el); el.setPointerCapture?.(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => lift(el)); },
    read() {
      let x = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0), y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
      if (state.stick) { x -= state.stick[0]; y -= state.stick[1]; }
      const device = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
      if (device) {
        const pad = readPad(device), now = new Set(), xy = (v) => (Array.isArray(v) ? v : [v.x, v.y]), [lx, ly] = xy(pad.left), [rx] = xy(pad.right);
        x -= lx; y += ly; if (rx) state.px = clamp(rx, -1, 1);
        for (const [b, n] of [['south', 'reel'], ['rt', 'reel'], ['west', 'twitch'], ['lt', 'twitch'], ['north', 'fish'], ['east', 'recast'], ['lb', 'troll'], ['rb', 'whistle'], ['back', 'map'], ['start', 'menu']]) if (pad.held(b)) now.add(n);
        for (const n of now) if (!padWas.has(n)) press(n, `pad ${n}`);
        for (const n of padWas) if (!now.has(n)) lift(`pad ${n}`);
        padWas = now;
      }
      state.x = clamp(x, -1, 1); state.y = clamp(y, -1, 1);
    },
    done() { pressed.clear(); state.dragX = state.dragY = 0; },
    clear() { held.clear(); pressed.clear(); sources.clear(); },
    dispose() { for (const f of listeners) f(); },
  });
}

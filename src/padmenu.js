/** Going about the menus with a controller: from button to button, tabs, sliders, colors and names. */
import { h } from './hud.js';
import { nextBox } from './pad.js';
import { clamp } from './util.js';

/** Colors to go through where there is no hand free for a color picker. */
const SWATCHES = ['#f3ecdc', '#c9c4b8', '#8d8f94', '#4a4f58', '#1d1f25', '#d8352c', '#e8722a', '#f2b632', '#f5e06a', '#8fbf4d', '#3f6b3a', '#2f9c95', '#5fb8e0', '#2b5fc0', '#27355f', '#7a4fb0', '#ec86b2', '#8a4b2a'];

export function createPadMenu({ screen, input, sound }) {
  const help = h('div.padhelp.hidden'); screen.after(help);
  let at = 0, page = null, wait = 0, was = '', wrote = '';
  const all = () => [...screen.querySelectorAll('button, input')].filter((e) => !e.disabled && e.offsetParent !== null);
  const send = (el, value, type) => { el.value = value; el.dispatchEvent(new Event(type, { bubbles: true })); };
  const step = (list, value, way) => { const i = list.indexOf(value); return i < 0 ? list[way > 0 ? 0 : list.length - 1] : list[(i + way + list.length) % list.length]; };
  function choose(i, list, quiet = false) { at = i; const el = list[i]; if (!el) return; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); if (!quiet) sound.tick(); }
  /** The one to start from: what is chosen now in the shop, or a page's main button. */
  const first = (list) => (list[0].type === 'range' ? 0 : Math.max(0, list.findIndex((e) => (screen.classList.contains('shop') ? e.matches('.chip.on') : e.matches('.btn.main') || e.matches('.pin')))));
  return {
    /** `name` is the page that is open, or null. Every frame. */
    update(dt, name, { back, tabs = null, busy = false } = {}) {
      const on = input.pad && !!name;
      help.classList.toggle('hidden', !on);
      if (!name) { page = null; return; }
      if (!on || busy) return;
      const L = input.label, words = JSON.stringify([[L('south'), 'Pick'], ...(back ? [[L('east'), 'Back']] : []), ...(tabs ? [[`${L('lb')} ${L('rb')}`, 'Page']] : [])]);
      if (words !== wrote) { wrote = words; help.replaceChildren(...JSON.parse(words).map(([k, w]) => h('span', {}, h('kbd.key', {}, k), w))); }
      const list = all(); if (!list.length) return;
      // (A page drawn again after a choice keeps its place.)
      if (page !== name) { page = name; choose(first(list), list, true); wait = 0.25; } else if (!screen.contains(document.activeElement)) choose(Math.min(at, list.length - 1), list, true); else at = Math.max(0, list.indexOf(document.activeElement));
      const el = list[at], [sx, sy] = input.nav, way = Math.max(Math.abs(sx), Math.abs(sy)) < 0.5 ? '' : Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : sy > 0 ? 'up' : 'down';
      wait -= dt;
      if (way !== was) { wait = 0; was = way; } else if (!way) wait = 0;
      if (way && wait <= 0) {
        const fresh = wait === 0; wait = fresh ? 0.36 : 0.11;
        const side = way === 'right' ? 1 : way === 'left' ? -1 : 0;
        if (side && el.type === 'range') send(el, clamp(+el.value + side * 0.05, +el.min, +el.max), 'input');
        else { const n = nextBox(list.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }), at, [side, way === 'down' ? 1 : way === 'up' ? -1 : 0], !!screen.querySelector('.pin')); if (n >= 0) choose(n, list); }
      }
      const pick = input.took('pick') ? 1 : input.took('unpick') ? -1 : 0;
      if (pick) {
        if (el.type === 'color') { send(el, step(SWATCHES, el.value, pick), 'input'); sound.tick(); } else if (el.type === 'text') { const ideas = el.dataset.ideas?.split('|') ?? []; if (ideas.length) { send(el, step(ideas, el.value, pick), 'change'); sound.tick(); } } else if (pick > 0 && el.type !== 'range') { el.click(); return; }
      }
      if (tabs) { const turn = (input.took('after') ? 1 : 0) - (input.took('before') ? 1 : 0); if (turn) { tabs(turn); return; } }
      if (back && input.took('cancel')) { sound.tick(); back(); return; }
      // The right stick scrolls what is too long for the page.
      const long = [screen.querySelector('.counter'), screen.querySelector('.panel')].find((e) => e && e.scrollHeight > e.clientHeight + 4);
      if (long && Math.abs(input.look[1]) > 0.1) long.scrollTop -= input.look[1] * 900 * dt;
    },
  };
}

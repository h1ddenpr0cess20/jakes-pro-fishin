/** Everything on paper: the title, the tackle shop, the journal, the map, the settings, and how the Classic came out. */
import { LURES, LURE_PATTERNS, ROD_ACTIONS, ROD_GRIPS, ROD_PALETTES, ROD_POWERS, ROD_TYPES } from 'madness-engine/fishing';
import { SHONEN_HAIRSTYLES } from 'madness-engine/people/shonen';
import { BOATS, BOAT_FINISHES, BOAT_GEAR, BOAT_PALETTES, BOAT_SCHEMES, LETTER_FACES, MOTOR_MAKES, MOTOR_POWERS, PROP_BLADES, PROP_METALS } from 'madness-engine/vehicles';
import { SPECIES, WORK, WORK_TIPS, inches, pounds } from './catalog.js';
import { drawMap, h } from './hud.js';
import { JAKE, OUTFITS } from './jake.js';
import { PLACES } from './lake.js';
import { PAD_KEYS } from './pad.js';
import { createPadMenu } from './padmenu.js';

const words = (s) => s.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).toLowerCase().replace(/^./, (c) => c.toUpperCase());
const TABS = ['Lure', 'Rod', 'Boat', 'Motor', 'Jake'];

export function createMenus({ world, game, skipper, camera, hud, input, sound, save }) {
  const { GFX } = world, { screen } = hud.$, data = save.data, from = new GFX.Vector3();
  let open = 'title', tab = 'Lure', view = null, busy = false, before = null, shown = [];

  const padMenu = createPadMenu({ screen, input, sound });
  let drawnFor = false;

  const tap = (f) => (...a) => { sound.tick(); return f(...a); };
  const btn = (label, onclick, cls = '') => h(`button.btn${cls}`, { type: 'button', onclick: tap(onclick) }, label);
  const page = (cls, ...kids) => { screen.innerHTML = ''; screen.className = `screen ${cls}`; screen.append(...kids); };
  const close = () => { screen.innerHTML = ''; screen.className = 'screen hidden'; open = null; view = null; input.clear(); if (before) { skipper.state.mode = before; before = null; } save.keep(); };

  // ———— the shop's fittings
  const chips = (label, list, now, set, { name = words, tint = null } = {}) => {
    const row = h('div.chips', { role: 'group', ariaLabel: label });
    for (const v of list) row.append(h(`button.chip${tint ? '.swatch' : ''}${v === now ? '.on' : ''}`, { type: 'button', ariaPressed: String(v === now), title: name(String(v)), onclick: tap(async () => { if (busy || v === now) return; await set(v); shop(); }) }, tint ? h('i', { style: `background:linear-gradient(115deg, ${tint(v).map((c, i, all) => `${c} ${(i / all.length) * 100}% ${((i + 1) / all.length) * 100}%`).join(', ')})` }) : null, name(String(v))));
    return h('div.field', {}, h('label', {}, label), row);
  };
  const colors = (list) => h('div.field', {}, h('label', {}, 'Colors'), h('div.colors', {}, list.map(([name, value, set]) => h('label.color', {}, h('input', { type: 'color', value, oninput: (e) => set(e.target.value) }), name))));
  const text = (label, value, max, set, hint = '', ideas = []) => h('div.field', {}, h('label', {}, label), h('input.text', { type: 'text', value, maxLength: max, placeholder: hint, ariaLabel: label, 'data-ideas': ideas.join('|') || null, onchange: (e) => set(e.target.value.trim()), onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); } }));
  const slide = (label, value, [lo, hi], set, step = 0.01) => h('div.field.slide', {}, h('label', {}, label), h('input', { type: 'range', min: lo, max: hi, step, value, ariaLabel: label, oninput: (e) => set(+e.target.value) }));

  // ———— what is on the counter
  const rig = data.rig, boatSet = (patch) => { skipper.boat.set(patch); skipper.redraw(); rig.boats[rig.boat] = skipper.boat.design; save.keep(); };
  const rodSet = (patch) => { rig.rod = { ...rig.rod, ...patch }; skipper.string(); save.keep(); };
  const counter = {
    Lure: () => {
      const spec = LURES[rig.lure], pattern = rig.patterns[rig.lure] ?? spec.pattern;
      return [
        chips('On the line', Object.keys(LURES), rig.lure, (k) => { rig.lure = k; skipper.tie(); game.retie(); }, { name: (k) => LURES[k].label }),
        h('p.about', {}, h('b', {}, spec.about), ' ', WORK_TIPS[WORK[rig.lure]]),
        chips('Color', Object.keys(LURE_PATTERNS), pattern, (p) => { rig.patterns[rig.lure] = p; skipper.tie(); game.retie(); }, { tint: (p) => LURE_PATTERNS[p] }),
        h('p.about.small', {}, 'Who likes it: ', Object.values(SPECIES).filter((s) => (s.likes[rig.lure] ?? 0) >= 1.3).map((s) => s.name).join(', ') || 'nobody in particular', '.'),
      ];
    },
    Rod: () => {
      const d = skipper.rod.design;
      return [
        chips('Kind', Object.keys(ROD_TYPES), d.type, (type) => rodSet({ type, length: null }), { name: (k) => ROD_TYPES[k].label }),
        chips('Colors', Object.keys(ROD_PALETTES), d.palette, (palette) => rodSet({ palette, colors: {} }), { tint: (p) => [ROD_PALETTES[p].blank, ROD_PALETTES[p].wrap, ROD_PALETTES[p].trim] }),
        chips('Power', Object.keys(ROD_POWERS), d.power, (power) => rodSet({ power })), chips('Bend', Object.keys(ROD_ACTIONS), d.action, (action) => rodSet({ action })), chips('Handle', ROD_GRIPS, d.grip, (grip) => rodSet({ grip })),
        colors([['Blank', 'blank'], ['Wraps', 'wrap'], ['Trim', 'trim'], ['Reel', 'reel'], ['Accent', 'reel accent'], ['Line', 'line']].map(([n, k]) => [n, (d.colors[k] ?? ROD_PALETTES[d.palette][k]), (c) => rodSet({ colors: { ...rig.rod.colors, [k]: c } })])),
        text('Written on it', d.name ?? '', 22, (name) => rodSet({ name }), 'Setsuko', ['Setsuko', 'Exhibit A', 'Due Process', 'The Informant', 'Old Reliable', 'Plan B']),
      ];
    },
    Boat: () => {
      const d = skipper.boat.design, has = Object.keys(BOAT_GEAR).filter((g) => skipper.boat.gear?.includes(g) ?? true), p = { ...BOAT_PALETTES[d.palette], ...d.colors };
      return [
        chips('Boat', Object.keys(BOATS), rig.boat, async (k) => { busy = true; screen.classList.add('busy'); try { rig.boat = k; await skipper.board(k); game.afloat(); } finally { busy = false; } }, { name: (k) => BOATS[k].label }),
        h('p.about', {}, h('b', {}, BOATS[rig.boat].about), ` Top speed ${Math.round(skipper.boat.topSpeed * 2.237)} mph.`),
        chips('Colors', Object.keys(BOAT_PALETTES), d.palette, (palette) => boatSet({ palette, colors: {} }), { tint: (q) => [BOAT_PALETTES[q].hull, BOAT_PALETTES[q].accent, BOAT_PALETTES[q].accent2] }),
        chips('Stripes', BOAT_SCHEMES, d.scheme, (scheme) => boatSet({ scheme })), chips('Finish', BOAT_FINISHES, d.finish, (finish) => boatSet({ finish })),
        colors([['Hull', 'hull'], ['Stripe', 'accent'], ['Pinstripe', 'accent2'], ['Deck', 'cap'], ['Seats', 'seat'], ['Carpet', 'carpet']].map(([n, k]) => [n, p[k], (c) => boatSet({ colors: { ...skipper.boat.design.colors, [k]: c } })])),
        text('Her name', d.name, 22, (name) => boatSet({ name }), 'Material Nonpublic', ['Material Nonpublic', 'Plausible Bass', 'Reel Talk', 'Off the Record', 'Hush Money', 'Sea Suite', 'Knot Guilty', 'Bass Case']), chips('Lettering', LETTER_FACES, d.face, (face) => boatSet({ face })),
        h('div.field', {}, h('label', {}, 'On board'), h('div.chips', {}, has.map((g) => h(`button.chip${d.gear[g] === false ? '' : '.on'}`, { type: 'button', ariaPressed: String(d.gear[g] !== false), onclick: tap(() => { boatSet({ gear: { [g]: d.gear[g] === false } }); shop(); }) }, words(g))))),
      ];
    },
    Motor: () => {
      const { info } = skipper.boat, d = skipper.boat.design.motor, put = (m) => boatSet({ motor: m });
      if (!info.maxHp) return [h('p.about', {}, h('b', {}, 'One jackpower.'), ` The ${BOATS[rig.boat].label} goes on ${info.paddle === 'paddle' ? 'a paddle' : 'oars'} and Jake. Pick another boat for something louder.`)];
      const mk = MOTOR_MAKES[d.make];
      return [
        chips('Make', Object.keys(MOTOR_MAKES), d.make, (make) => put({ make, cowl: null, accent: null, accent2: null }), { name: (k) => k, tint: (k) => [MOTOR_MAKES[k].cowl, MOTOR_MAKES[k].accent, MOTOR_MAKES[k].accent2] }),
        chips('Horsepower', MOTOR_POWERS.filter((hp) => hp <= info.maxHp), d.hp, (hp) => put({ hp })), h('p.about', {}, `Top speed ${Math.round(skipper.boat.topSpeed * 2.237)} mph. This is a lake.`),
        ...(info.motors > 1 ? [chips('How many', Array.from({ length: info.motors }, (_, i) => i + 1), d.count, (count) => put({ count }))] : []),
        chips('Prop blades', PROP_BLADES, d.blades, (blades) => put({ blades })), chips('Prop', Object.keys(PROP_METALS), d.prop, (prop) => put({ prop })),
        colors([['Cowl', 'cowl'], ['Stripe', 'accent'], ['Trim', 'accent2']].map(([n, k]) => [n, d[k] ?? mk[k], (c) => put({ [k]: c })])),
        text('Badge', d.name ?? '', 12, (name) => put({ name: name || null }), d.make, [d.make, 'Loud', 'Quiet', 'Evidence', 'Jackpower']),
      ];
    },
    Jake: () => {
      const look = { ...JAKE.look, ...OUTFITS[rig.outfit], ...rig.look }, gear = { ...JAKE.gear, ...rig.gear }, wear = () => { skipper.outfit(); save.keep(); };
      return [
        chips('Outfit', Object.keys(OUTFITS), rig.outfit, (o) => { rig.outfit = o; rig.look = Object.fromEntries(Object.entries(rig.look).filter(([k]) => ['hair', 'skin', 'iris', 'hairstyle'].includes(k))); wear(); }, { name: (k) => k, tint: (o) => [OUTFITS[o].cap, OUTFITS[o].gi, OUTFITS[o].pants] }),
        h('div.field', {}, h('label', {}, 'Wearing'), h('div.chips', {}, ['cap', 'glasses', 'whistle', 'vest'].map((g) => h(`button.chip${gear[g] ? '.on' : ''}`, { type: 'button', ariaPressed: String(!!gear[g]), onclick: tap(() => { rig.gear[g] = !gear[g]; wear(); shop(); }) }, words(g))))),
        text('Cap patch', (rig.patch ?? ["Jake's", 'Pro', "Fishin'"]).join(' / '), 34, (v) => { const lines = v.split('/').map((s) => s.trim()).filter(Boolean).slice(0, 3); rig.patch = lines.length ? lines : null; wear(); }, "Jake's / Pro / Fishin'", ["Jake's / Pro / Fishin'", 'Reel / Talk', 'No / Comment', 'Gone / Fishin\'', 'Ask My / Lawyer']),
        chips('Hair', SHONEN_HAIRSTYLES, look.hairstyle, (hairstyle) => { rig.look.hairstyle = hairstyle; wear(); }),
        colors([['Sweatshirt', 'gi'], ['Cuffs', 'belt'], ['Pants', 'pants'], ['Cap', 'cap'], ['Stripes', 'capStripes'], ['Hair', 'hair'], ['Eyes', 'iris'], ['Skin', 'skin']].map(([n, k]) => [n, look[k] ?? '#2b3c78', (c) => { rig.look[k] = c; wear(); }])),
        btn('Put him back how he was', () => { Object.assign(rig, { outfit: 'Bass Navy', look: {}, gear: {}, patch: null }); wear(); shop(); }, '.plain'),
      ];
    },
  };

  function shop(which = tab) {
    const top = screen.querySelector('.counter')?.scrollTop ?? 0, same = open === 'shop' && which === tab;
    if (open !== 'shop') before = skipper.state.mode;
    tab = which; open = 'shop';
    skipper.state.mode = tab === 'Rod' || tab === 'Lure' || tab === 'Jake' ? 'fish' : 'helm';
    skipper.state.pitch = tab === 'Rod' ? 0.9 : 0.6; if (game.mode === 'drive') skipper.state.spot = 0;
    const list = h('div.counter', {}, counter[tab]());
    page('shop', h('div.panel', {}, h('header', {}, h('h2', {}, 'Tackle & Marine'), btn('Done', back, '.main')), h('nav.tabs', { role: 'tablist' }, TABS.map((t) => h(`button.tab${t === tab ? '.on' : ''}`, { type: 'button', role: 'tab', ariaSelected: String(t === tab), onclick: tap(() => shop(t)) }, t))), list));
    if (same) list.scrollTop = top;
    view = tab;
    camera.center();
  }
  const back = () => { if (shown.at(-1) === 'title') title(); else close(); };

  // ———— the other pages
  function title() {
    open = 'title'; shown = ['title']; view = 'title'; if (before) { skipper.state.mode = before; before = null; }
    page('title', h('div.logo', {}, h('small', {}, 'Material Nonpublic Games presents'), h('h1', {}, h('span', {}, "Jake's"), h('span.pro', {}, 'Pro'), h('span', {}, "Fishin'")), h('p', {}, 'He saw something. It was a largemouth.')),
      h('div.menu', {}, btn('Go fishing', () => { shown = []; close(); game.freeFish(); camera.cut(); }, '.main.big'), btn('The Whistleblower Classic', () => { shown = []; close(); game.startClassic(); }, '.big'), btn('Tackle & Marine', () => shop('Boat')), h('div.row', {}, btn('Journal', journal), btn('Settings', settings))),
      h('p.fine', {}, 'A parody. Any resemblance to real whistleblowers, retailers or bass is a joke.'));
  }
  function pause() {
    open = 'pause'; view = null;
    page('sheet', h('div.panel.note', {}, h('h2', {}, 'Lines out'), btn('Back to it', close, '.main'), btn('Tackle & Marine', () => shop()), btn('Map', map), btn('Journal', journal), btn('Settings', settings), btn(game.classic ? 'Quit the Classic' : 'Head for the title', () => { game.home(); title(); camera.cut(); }, '.plain')));
  }
  function journal() {
    open = 'journal';
    const rows = Object.entries(SPECIES).map(([k, s]) => { const j = data.journal[k]; return h(`article.entry${j ? '' : '.blank'}`, {}, h('h3', {}, j ? s.name : '???'), j ? h('p', {}, s.note) : h('p', {}, 'Not caught yet. Allegedly in here somewhere.'), j ? h('div.nums', {}, h('b', {}, pounds(j.pounds)), h('span', {}, inches(j.length)), h('span', {}, `caught ${j.count}`)) : null); });
    page('sheet', h('div.panel.book', {}, h('header', {}, h('h2', {}, 'Field Journal'), btn('Close', back, '.main')), h('p.about', {}, `${Object.keys(data.journal).length} of ${Object.keys(SPECIES).length} on the record. Classics won: ${data.wins}. Best five: ${pounds(data.best)}.`), h('div.entries', {}, rows)));
  }
  function map() {
    open = 'map';
    const c = h('canvas', { width: 1100, height: 870 }), wrap = h('div.chart', {}, c), go = (p) => { if (game.classic) { hud.toast('No shortcuts in the Classic. Drive!', 2.5); return; } shown = []; close(); game.goTo(p); };
    page('sheet', h('div.panel.book', {}, h('header', {}, h('h2', {}, 'The Lake'), btn('Close', back, '.main')), h('p.about', {}, game.classic ? 'In the Classic you drive there yourself.' : input.pad ? 'Pick a spot to go straight there.' : 'Tap a spot to go straight there.'), wrap));
    const at = drawMap(c, { names: true }), b = skipper.boat.state;
    for (const p of PLACES) wrap.append(h('button.pin', { type: 'button', ariaLabel: `Go to ${p.name}`, title: p.about, style: `left:${(at.X(p.x) / c.width) * 100}%;top:${(at.Y(p.z) / c.height) * 100}%`, onclick: tap(() => go(p)) }));
    wrap.append(h('i.here', { style: `left:${(at.X(b.x) / c.width) * 100}%;top:${(at.Y(b.z) / c.height) * 100}%` }));
  }
  function settings() {
    open = 'settings'; drawnFor = input.pad; const s = data.settings, vol = () => { sound.audio.setVolume('music', s.music); sound.audio.setVolume('sfx', s.sfx); save.keep(); };
    page('sheet', h('div.panel.note', {}, h('h2', {}, 'Settings'), slide('Music', s.music, [0, 1], (v) => { s.music = v; vol(); }), slide('Everything else', s.sfx, [0, 1], (v) => { s.sfx = v; vol(); }),
      h('div.field', {}, h('label', {}, 'Drawing'), h('div.chips', {}, [['Fine pencil', true], ['Quicker pencil', false]].map(([n, v]) => h(`button.chip${s.fine === v ? '.on' : ''}`, { type: 'button', onclick: tap(() => { s.fine = v; save.keep(); hud.toast('That takes hold the next time the page is opened.', 3); settings(); }) }, n)))),
      input.pad ? h('div.field', {}, h('label', {}, 'Rumble'), h('div.chips', {}, [['On', true], ['Off', false]].map(([n, v]) => h(`button.chip${(s.rumble !== false) === v ? '.on' : ''}`, { type: 'button', onclick: tap(() => { s.rumble = v; save.keep(); input.shake(0.7, 0.7, 220); settings(); }) }, n)))) : null,
      h('table.keys', {}, h('tbody', {}, (input.pad ? PAD_KEYS.map(([keys, what]) => [keys.map(input.label).join('  '), what]) : [['W A S D', 'Drive, or the trolling motor'], ['F', 'Pick up the rod, or go back to the wheel'], ['Mouse', 'Aim; hold to wind up and to reel'], ['E or right click', 'Twitch the lure'], ['T', 'Troll: tow lines out behind (W S speed, E let line out, R bring it in)'], ['Q', 'Blow the whistle'], ['R', 'Reel in'], ['M  J  Tab', 'Map, journal, tackle'], ['P', 'Photo']]).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))), btn('Done', back, '.main')));
  }
  function results({ table, rank, best }) {
    open = 'results'; view = 'title';
    page('sheet', h('div.panel.note', {}, h('h2', {}, rank === 1 ? 'You won the Classic!' : rank <= 3 ? 'On the podium' : 'The Whistleblower Classic'), h('p.about', {}, rank === 1 ? 'He would like it noted that he said nothing.' : rank <= 3 ? 'A finding of substantial compliance.' : 'His complaint has been received and will be reviewed.', best ? ' Your best five yet!' : ''),
      h('table.board', {}, h('tbody', {}, table.map((r, i) => h(`tr${r.me ? '.mine' : ''}`, {}, h('th', {}, String(i + 1)), h('td', {}, r.name), h('td', {}, pounds(r.pounds)))))), btn('Again', () => { shown = []; close(); game.startClassic(); }, '.main'), btn('Just fish', () => { shown = []; close(); game.freeFish(); }), btn('Title', () => { game.home(); title(); })));
  }
  game.onClassic = results;

  return {
    title, pause, shop, journal, map, settings, results, close,
    get open() { return open; },
    /** Menu keys. True when one of them was used up. */
    keys(playing) {
      if (busy) return;
      if (input.took('menu')) { if (!open) pause(); else if (open !== 'title' && open !== 'results') back(); return; }
      if (!open && !playing) return;
      for (const [key, f, name] of [['map', map, 'map'], ['journal', journal, 'journal'], ['tackle', shop, 'shop']]) if (input.took(key)) { if (open === name) back(); else if (!open && (name !== 'shop' || (game.mode === 'drive' || game.state === 'ready'))) { shown = []; f(); } return; }
    },
    /** The controller's part of it, every frame. */
    pad(dt) {
      if (open === 'settings' && drawnFor !== input.pad) settings();
      padMenu.update(dt, open && (open === 'shop' ? `shop ${tab}` : open), { busy, back: open === 'title' || open === 'results' ? null : back, tabs: open === 'shop' ? (way) => { sound.tick(); shop(TABS[(TABS.indexOf(tab) + way + TABS.length) % TABS.length]); } : null });
    },
    /** What the camera goes round while a page is up, or null. */
    orbit(time) {
      if (!view) return null;
      const b = skipper.boat, { length } = b.info, H = b.state.heading, p = skipper.at();
      if (view === 'title') { from.set(b.state.x, 0.95, b.state.z); return { from, d: length * 0.78 + 3.6, h: H + 0.75 + 0.22 * Math.sin(time * 0.12), y: 0.13, aside: -0.24 }; }
      if (view === 'Boat') { from.set(b.state.x, 0.5, b.state.z); return { from, d: length * 1.02 + 3.6, h: H + 0.9, y: 0.28, aside: -0.26, spin: 0.12 }; }
      if (view === 'Motor') { from.set(b.state.x - Math.sin(H) * length * 0.48, 0.35, b.state.z - Math.cos(H) * length * 0.48); return { from, d: 4.2, h: H + 2.5, y: 0.2, aside: -0.26 }; }
      if (view === 'Lure') { skipper.lure.group.visible = true; from.copy(p); from.y += 1.15; from.x += Math.sin(H + 0.5) * 0.9; from.z += Math.cos(H + 0.5) * 0.9; skipper.lure.group.position.copy(from); skipper.lure.group.rotation.set(0, time * 0.7, 0); return { from, d: 1.25, h: H + 0.5, y: 0.12, aside: -0.24 }; }
      const face = H + skipper.state.face;
      // (The rod from its side, its reel and most of its length in sight.)
      if (view === 'Rod') { const t = skipper.tip(); from.set(p.x + (t.x - p.x) * 0.42, p.y + 1.2 + (t.y - p.y - 1.2) * 0.42, p.z + (t.z - p.z) * 0.42); return { from, d: 2.5, h: face + 1.15, y: 0.10, aside: -0.24 }; }
      from.copy(p); from.y += 1.12;
      return { from, d: 3.4, h: face + 0.45, y: 0.08, aside: -0.26 };
    },
  };
}

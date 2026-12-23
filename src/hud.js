/** What is written over the picture: where you are, what to press, the line's strain, what people say, and cards for what is caught. */
import { SPECIES, clock, inches, pounds } from './catalog.js';
import { BOX, BRIDGE, PLACES, REACH, inside } from './lake.js';
import { createSonar } from './sonar.js';
import { clamp } from './util.js';

/** An element: `h('p.big', { onclick }, 'words', other)`. */
export function h(tag, props = {}, ...kids) {
  const [name, ...classes] = tag.split('.'), el = document.createElement(name || 'div');
  el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== false) { if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k in el && k !== 'list' && k !== 'style') el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat(3).filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}

/** The lake as somebody drew it on the back of a bait receipt. */
export function drawMap(canvas, { names = false } = {}) {
  const w = canvas.width, hh = canvas.height, c = canvas.getContext('2d'), img = c.createImageData(w, hh), X = (x) => ((REACH.x - x) / (2 * REACH.x)) * w, Y = (z) => ((REACH.z - z) / (2 * REACH.z)) * hh;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const s = inside(REACH.x - (i / w) * 2 * REACH.x, REACH.z - (j / hh) * 2 * REACH.z), o = (j * w + i) * 4, hatch = (i + j * 2) % 7 < 2 ? 1 : 0, px = (2 * REACH.x) / w;
    const [r, g, b] = Math.abs(s) < px * 1.1 ? [58, 48, 52] : s > 0 ? (s < px * 5 ? [138, 184, 190] : [104 - hatch * 8, 158 - hatch * 12, 172 - hatch * 8]) : [232 - hatch * 14, 216 - hatch * 14, 172 - hatch * 26];
    img.data.set([r, g, b, 255], o);
  }
  c.putImageData(img, 0, 0);
  const k = w / 640;
  c.lineWidth = Math.max(2, 5 * k); c.strokeStyle = '#6d6358'; c.beginPath(); c.moveTo(X(BRIDGE.x - 30), Y(BRIDGE.z)); c.lineTo(X(BRIDGE.x + 30), Y(BRIDGE.z)); c.stroke();
  c.fillStyle = '#1b1b20'; c.fillRect(X(BOX.x) - 6 * k, Y(BOX.z) - 6 * k, 12 * k, 12 * k);
  if (names) { c.textAlign = 'center'; c.lineJoin = 'round'; for (const p of PLACES) { c.font = `${Math.round(17 * k)}px Marker`; c.lineWidth = 5 * k; c.strokeStyle = '#efe4c8'; const y = Y(p.z) - 14 * k; c.strokeText(p.name, X(p.x), y); c.fillStyle = p.id === 'bridge' ? '#b3322a' : '#2b2a3a'; c.fillText(p.name, X(p.x), y); c.beginPath(); c.arc(X(p.x), Y(p.z), 4 * k, 0, 7); c.fillStyle = '#c4392e'; c.fill(); } }
  return { X, Y };
}

export function createHud(root, input) {
  const $ = {}, keep = (k, el) => ($[k] = el);
  root.append(
    h('div.vignette'),
    keep('hud', h('div.hud', {},
      h('div.corner.tl', {}, keep('place', h('div.place')), keep('hour', h('div.hour'))),
      h('div.corner.tr', {}, keep('score', h('div.score'))),
      keep('mini', h('div.mini', { title: 'Map (M)', onclick: () => input.press('map') }, keep('map', h('canvas', { width: 220, height: 174 })), keep('me', h('i.me')))),
      keep('speed', h('div.speed', {}, keep('mph', h('b')), h('span', {}, 'mph'), keep('mode', h('em')))),
      keep('sonar', h('div.sonar.hidden', {}, keep('sonarView', h('canvas', { width: 300, height: 150 })), h('div', {}, keep('sonarLure', h('span')), keep('sonarLine', h('span')), keep('sonarBed', h('span'))))),
      keep('hint', h('div.hint.hidden')),
      keep('meter', h('div.meter', {}, h('div.label', {}, keep('meterName', h('span')), keep('meterFar', h('span'))), h('div.bar', {}, h('i.good'), h('i.bad'), keep('needle', h('i.needle'))), keep('lean', h('div.lean')))),
      keep('power', h('div.power', {}, keep('powerBar', h('i')))),
      keep('alert', h('div.alert')),
      keep('toast', h('div.toast')),
    )),
    keep('bubbles', h('div.bubbles')), keep('card', h('div.card.hidden')), keep('screen', h('div.screen.hidden')), keep('touch', h('div.touch.hidden')),
  );
  const sonar = createSonar($.sonarView);
  let small = null, toastLeft = 0, alertLeft = 0, said = new Map(), sign = '';
  const fonts = document.fonts?.ready ?? Promise.resolve();
  fonts.then(() => { small = drawMap($.map); });
  small = drawMap($.map);
  // The touch controls: a stick to steer by, and a few big buttons.
  const knob = h('i'), stick = h('div.stick', {}, knob), button = (name, label, cls = '') => { const b = h(`button.tb${cls}`, { type: 'button' }, label); input.button(b, name); return b; };
  const grab = (e) => { const r = stick.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), y = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1); input.stick = [x, y]; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  stick.addEventListener('pointerdown', (e) => { e.preventDefault(); stick.setPointerCapture(e.pointerId); input.touch = true; grab(e); }); stick.addEventListener('pointermove', (e) => { if (input.stick) grab(e); });
  for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, () => { input.stick = null; knob.style.transform = ''; });
  $.touch.append(stick, h('div.tbs', {}, button('reel', 'Cast / Reel', '.big.only-fish'), button('twitch', 'Twitch', '.only-fish'), button('fish', 'Fish', '.go.only-drive'), button('fish', 'Drive', '.go.only-fish'), button('troll', 'Troll', '.only-drive'), button('reel', 'Grab the rod!', '.big.only-bite'), button('twitch', 'Let out', '.only-troll'), button('recast', 'Bring in', '.only-troll'), button('troll', 'Lines in', '.only-troll'), button('whistle', 'Whistle', '.go')), h('div.tbs.top', {}, button('menu', 'Menu'), button('tackle', 'Tackle')));

  return {
    $, h,
    show(on) { $.hud.classList.toggle('hidden', !on); },
    update(dt, st) {
      const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
      put($.place, st.place.name); put($.hour, `${clock(st.hour)} · ${st.light}`);
      if (small) { $.me.style.transform = `translate(${small.X(st.x)}px, ${small.Y(st.z)}px) rotate(${-st.heading}rad)`; }
      $.speed.classList.toggle('hidden', !st.driving); put($.mph, st.trolling ? st.mph.toFixed(1) : String(Math.round(st.mph))); put($.mode, st.trolling ? 'Trolling' : ''); $.speed.classList.toggle('trolling', !!st.trolling);
      if (st.hint !== sign) { sign = st.hint; $.hint.innerHTML = ''; for (const [key, what] of sign ? JSON.parse(sign) : []) $.hint.append(h('span', {}, key ? h(`kbd${input.pad ? '.key' : ''}`, {}, key) : '', what)); $.hint.classList.toggle('hidden', !sign); }
      $.sonar.classList.toggle('hidden', !st.sonar); if (st.sonar) { sonar.step(dt, st.sonar); put($.sonarLure, `Lures ${st.sonar.lures}`); put($.sonarLine, `Line ${st.sonar.line} ft`); put($.sonarBed, `Bottom ${st.sonar.bottom} ft`); }
      const f = st.fight; $.meter.classList.toggle('hidden', !f);
      if (f) { const t = clamp(f.tension / 1.35); $.needle.style.left = `${t * 100}%`; $.meter.classList.toggle('danger', f.tension > 1); put($.meterName, f.tension > 1 ? 'EASE OFF!' : f.act === 'jump' ? "He's up! Don't reel!" : f.tension < 0.17 ? 'Slack! Reel!' : f.act === 'run' ? "He's running" : 'Reel!'); put($.meterFar, `${Math.max(0, Math.round(f.distance * 3.28))} ft`); $.lean.dataset.way = f.act === 'run' ? (f.way > 0 ? 'right' : 'left') : ''; $.lean.classList.toggle('right-on', f.act === 'run' && st.lean * f.way < -0.35); }
      $.power.classList.toggle('hidden', st.power === null); if (st.power !== null) $.powerBar.style.width = `${st.power * 100}%`;
      toastLeft -= dt; $.toast.classList.toggle('on', toastLeft > 0); alertLeft -= dt; $.alert.classList.toggle('on', alertLeft > 0);
      $.touch.classList.toggle('hidden', !input.touch || !st.playing || !$.card.classList.contains('hidden')); $.touch.dataset.mode = st.bite ? 'bite' : st.trolling ? 'troll' : st.driving ? 'drive' : 'fish';
      if ($.score.dataset.text !== st.score) { $.score.dataset.text = st.score; $.score.innerHTML = ''; for (const [a, b, cls] of JSON.parse(st.score)) $.score.append(h(`div${cls ? `.${cls}` : ''}`, {}, h('span', {}, a), h('b', {}, b))); }
      for (const [who, b] of said) { b.left -= dt; const p = b.at(); if (b.left <= 0 || !p) { b.el.remove(); said.delete(who); continue; } b.el.style.visibility = p[2] ? 'visible' : 'hidden'; b.el.style.transform = `translate(${clamp(p[0], 90, innerWidth - 90)}px, ${clamp(p[1], 70, innerHeight - 40)}px) translate(-50%, -100%)`; b.el.classList.toggle('fading', b.left < 0.3); }
    },
    /** `who` says `text`; `at()` is where on the screen that is, [x, y, whether it shows]. */
    say(who, text, at, { left = 2.2 + text.length * 0.045 } = {}) { for (const w of said.keys()) this.hush(w); const el = h('div.bubble', {}, h('p', {}, text)); $.bubbles.append(el); said.set(who, { el, left, at }); },
    hush(who) { said.get(who)?.el.remove(); said.delete(who); },
    toast(text, left = 3) { $.toast.textContent = text; toastLeft = left; },
    alert(text, left = 0.9) { $.alert.textContent = text; alertLeft = left; $.alert.classList.remove('pop'); void $.alert.offsetWidth; $.alert.classList.add('pop'); },
    card(c) {
      $.card.classList.toggle('hidden', !c); $.card.innerHTML = '';
      if (!c) return;
      const sp = SPECIES[c.kind];
      toastLeft = Math.min(toastLeft, 0.2);
      $.card.append(...[h('div.tape'), h('h2', {}, sp.name), h('div.big', {}, h('b', {}, pounds(c.pounds)), h('span', {}, inches(c.length))), h('p', {}, sp.note),
        h('div.stamps', {}, c.first ? h('i.stamp', {}, 'New!') : null, c.record && !c.first ? h('i.stamp.gold', {}, 'Personal Best') : null, c.kept ? h('i.stamp.blue', {}, c.kept) : null),
        h('div.row', {}, h('button.btn.main', { type: 'button', onclick: c.done }, c.kept ? 'In the livewell' : 'Let him go'), h('button.btn', { type: 'button', onclick: c.photo }, 'Photo'))].filter(Boolean));
    },
  };
}

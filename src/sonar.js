/** The fish finder, drawn while he trolls: the bottom going by, the fish between, and how deep his own lures run. */
import { FEET } from './trolling.js';
import { clamp, hash } from './util.js';

export function createSonar(canvas) {
  const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, EDGE = W - 46, beds = [], STEP = 3;
  let marks = [], run = 0, since = 1, scale = 6;
  return {
    /** `bed` and each lure's `depth` are in meters; `marks` holds fish just seen ({ depth, length }), and is emptied. */
    step(dt, { bed, lines, marks: seen, speed }) {
      const on = dt * (10 + speed * 14);
      run += on;
      while (run > STEP) { run -= STEP; beds.push(bed); if (beds.length > EDGE / STEP + 2) beds.shift(); }
      for (const m of marks) m.x -= on;
      marks = marks.filter((m) => m.x > -20);
      for (const m of seen.splice(0)) marks.push({ x: EDGE + 6, ...m });
      since += dt;
      if (since < 1 / 15) return;
      since = 0;
      const deepest = Math.max(bed, ...beds, 2.4) * 1.16;
      scale += (deepest - scale) * 0.12;
      const Y = (d) => 8 + (d / scale) * (H - 8);
      c.fillStyle = '#17323c'; c.fillRect(0, 0, W, H);
      // Every ten feet, a line across.
      c.font = '11px Marker'; c.textAlign = 'left';
      for (let f = 10; f / FEET < scale; f += scale > 9 ? 20 : 10) { const y = Y(f / FEET); c.strokeStyle = 'rgb(160 205 205 / 22%)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.fillStyle = 'rgb(190 225 220 / 70%)'; c.fillText(String(f), 5, y - 3); }
      // The bottom, hard and then soft.
      const x0 = EDGE - (beds.length - 1) * STEP - run, top = (dy) => { c.beginPath(); c.moveTo(x0, H); beds.forEach((d, i) => c.lineTo(x0 + i * STEP, Y(d) + dy + 2 * hash(i + Math.floor(run)))); c.lineTo(W, Y(bed) + dy); c.lineTo(W, H); c.closePath(); };
      if (beds.length) { top(0); c.fillStyle = '#e8b04a'; c.fill(); top(5); c.fillStyle = '#b9583a'; c.fill(); top(16); c.fillStyle = '#5c3a38'; c.fill(); }
      // Fish show as arches.
      c.lineCap = 'round';
      for (const m of marks) { const r = 5 + m.length * 13, y = Y(m.depth); c.lineWidth = 2 + m.length * 4; c.strokeStyle = m.length > 0.6 ? '#f0663e' : m.length > 0.35 ? '#f2b84b' : '#8fd6b0'; c.beginPath(); c.moveTo(m.x - r, y + r * 0.42); c.quadraticCurveTo(m.x, y - r * 0.5, m.x + r, y + r * 0.42); c.stroke(); }
      // His lures, on the end of their lines.
      c.fillStyle = 'rgb(243 232 205 / 10%)'; c.fillRect(EDGE, 0, W - EDGE, H);
      lines.forEach((l, i) => {
        const x = EDGE + 8 + i * 10, y = Math.min(H - 5, Y(l.depth));
        c.strokeStyle = 'rgb(251 246 220 / 55%)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y); c.stroke();
        c.fillStyle = l.bite ? '#ff5a3c' : l.snag > 0.4 ? '#ffb13c' : '#fbf6dc'; c.beginPath(); c.ellipse(x, y, l.bite ? 5 : 3.4, clamp(l.bite ? 7 : 5, 1, 9), 0, 0, 7); c.fill();
      });
    },
  };
}

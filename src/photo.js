/** A photo of what is on the screen now, as a print with what it is written under it, to keep. */
import { SPECIES, inches, pounds } from './catalog.js';

/** Must be called in the frame the picture was drawn in. */
export function takePhoto(canvas, card, hud) {
  const W = 1200, H = 900, m = 44, foot = 170, out = document.createElement('canvas'), c = out.getContext('2d');
  out.width = W + m * 2; out.height = H + m + foot;
  c.fillStyle = '#f6eedb'; c.fillRect(0, 0, out.width, out.height);
  const k = Math.max(W / canvas.width, H / canvas.height), w = W / k, hh = H / k;
  c.drawImage(canvas, (canvas.width - w) / 2, (canvas.height - hh) / 2, w, hh, m, m, W, H);
  c.strokeStyle = '#3a3034'; c.lineWidth = 3; c.strokeRect(m, m, W, H);
  c.fillStyle = '#2b2a3a'; c.textAlign = 'center'; c.font = '46px Marker';
  c.fillText(card ? SPECIES[card.kind].name : "Jake's Pro Fishin'", out.width / 2, H + m + 74, W);
  c.font = '30px Marker'; c.fillStyle = '#b3322a';
  c.fillText(card ? `${pounds(card.pounds)}, ${inches(card.length)}` : 'Nothing to report.', out.width / 2, H + m + 126, W);
  out.toBlob((blob) => { if (!blob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'jakes-pro-fishin.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); hud.toast('Photo saved.', 2); }, 'image/png');
}

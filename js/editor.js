// Bildbearbeitung: Looks, Anpassen, Effekte, Rahmen.
// Alles per Pixel-Rechnung auf dem Canvas (läuft auch in Safari ohne Canvas-Filter).

export const LOOKS = [
  { id: 'original', name: 'Original', p: {} },
  { id: 'clean', name: 'Clean', p: { con: 0.08, sat: 0.08, exp: 0.03 } },
  { id: 'archiv', name: 'Archiv', p: { fade: 0.55, sat: -0.25, warm: 0.35, con: -0.05, sepia: 0.18 } },
  { id: 'hafen', name: 'Hafen', p: { con: 0.12, sat: -0.1, warm: -0.35, split: 0.5 } },
  { id: 'golden', name: 'Golden', p: { warm: 0.6, sat: 0.12, exp: 0.05, fade: 0.15 } },
  { id: 'duene', name: 'Düne', p: { warm: 0.3, sat: -0.3, fade: 0.35, con: -0.08, sepia: 0.12 } },
  { id: 'noir', name: 'Noir', p: { bw: 1, con: 0.3, exp: -0.03 } },
  { id: 'film', name: 'Film', p: { fade: 0.4, con: 0.05, warm: 0.12, sat: -0.08, split: 0.25, grain: 0.35 } },
  { id: 'pastell', name: 'Pastell', p: { fade: 0.45, exp: 0.12, sat: -0.15, con: -0.15 } },
  { id: 'vivid', name: 'Vivid', p: { sat: 0.35, con: 0.15 } },
];
export const ADJUST = [
  ['exp', 'Belichtung'], ['con', 'Kontrast'], ['sat', 'Sättigung'], ['warm', 'Wärme'], ['hl', 'Lichter'], ['sh', 'Schatten'],
];
export const EFFECTS = [['vig', 'Vignette'], ['grain', 'Körnung'], ['glow', 'Glühen'], ['leak', 'Lichtleck']];
export const FRAMES = [['none', 'Kein'], ['thin', 'Weiß'], ['wide', 'Breit'], ['polaroid', 'Polaroid'], ['black', 'Schwarz']];

export const defaultEdit = () => ({ look: 'clean', adj: { exp: 0, con: 0, sat: 0, warm: 0, hl: 0, sh: 0 }, fx: { vig: 0, grain: 0, glow: 0, leak: 0 }, frame: 'none' });
export const isChanged = (e, part) => part === 'look' ? e.look !== 'original'
  : part === 'frame' ? e.frame !== 'none' : Object.values(e[part]).some((v) => v);

/** src (Bild/Canvas) → out (Canvas) mit allen Einstellungen. maxSide begrenzt die Größe (Vorschau). */
export function render(src, e, out, maxSide = 0) {
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const k = maxSide ? Math.min(1, maxSide / Math.max(sw, sh)) : 1;
  const w = Math.round(sw * k), h = Math.round(sh * k);
  const work = document.createElement('canvas'); work.width = w; work.height = h;
  const x = work.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, w, h);
  const L = LOOKS.find((l) => l.id === e.look)?.p || {};
  const P = {
    exp: (L.exp || 0) + e.adj.exp * 0.6, con: (L.con || 0) + e.adj.con * 0.5, sat: (L.sat || 0) + e.adj.sat * 0.8,
    warm: (L.warm || 0) + e.adj.warm, fade: L.fade || 0, sepia: L.sepia || 0, bw: L.bw || 0, split: L.split || 0,
    hl: e.adj.hl, sh: e.adj.sh, vig: e.fx.vig, grain: Math.min(1, (L.grain || 0) + e.fx.grain),
  };
  const img = x.getImageData(0, 0, w, h), d = img.data;
  // Tonkurve als Tabelle (schnell)
  const lut = new Uint8ClampedArray(256), ex = Math.pow(2, P.exp);
  for (let i = 0; i < 256; i++) {
    let v = i / 255 * ex;
    v = (v - 0.5) * (1 + P.con) + 0.5;
    if (P.hl) v += P.hl * 0.25 * Math.max(0, v - 0.5) * 2 * (v > 0.5 ? 1 : 0);
    if (P.sh) v += P.sh * 0.25 * Math.max(0, 0.5 - v) * 2;
    v = P.fade * 0.16 + v * (1 - P.fade * 0.22);
    lut[i] = v * 255;
  }
  const cx = w / 2, cy = h / 2, rmax = Math.hypot(cx, cy);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = lut[d[i]], g = lut[d[i + 1]], b = lut[d[i + 2]];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (P.sat) { r = l + (r - l) * (1 + P.sat); g = l + (g - l) * (1 + P.sat); b = l + (b - l) * (1 + P.sat); }
    if (P.warm) { r += P.warm * 22; g += P.warm * 6; b -= P.warm * 22; }
    if (P.split) { const t = l / 255; r += P.split * (t - 0.5) * 30; b -= P.split * (t - 0.5) * 30; g += P.split * (0.5 - t) * 6; }
    if (P.sepia) { const sr = l * 1.07 + 18, sg = l * 0.95 + 8, sb = l * 0.78; r += (sr - r) * P.sepia; g += (sg - g) * P.sepia; b += (sb - b) * P.sepia; }
    if (P.bw) { const m = 0.3 * r + 0.59 * g + 0.11 * b; r += (m - r) * P.bw; g += (m - g) * P.bw; b += (m - b) * P.bw; }
    if (P.vig) {
      const px = p % w, py = (p / w) | 0, rr = Math.hypot(px - cx, py - cy) / rmax;
      const f = 1 - P.vig * 0.75 * Math.max(0, rr - 0.35) / 0.65 * Math.max(0, rr - 0.35) / 0.65 * 1.6;
      r *= f; g *= f; b *= f;
    }
    if (P.grain) { const n = (Math.random() - 0.5) * P.grain * 42; r += n; g += n; b += n; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  x.putImageData(img, 0, 0);
  // Glühen: verkleinertes Bild weich darüberlegen
  if (e.fx.glow) {
    const s = document.createElement('canvas'); s.width = Math.max(8, w >> 4); s.height = Math.max(8, h >> 4);
    s.getContext('2d').drawImage(work, 0, 0, s.width, s.height);
    x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = e.fx.glow * 0.55; x.imageSmoothingQuality = 'high';
    x.drawImage(s, 0, 0, w, h); x.restore();
  }
  // Lichtleck: warmer Schein von der Ecke
  if (e.fx.leak) {
    x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = e.fx.leak * 0.8;
    const gr = x.createRadialGradient(w * 0.95, h * 0.08, 0, w * 0.95, h * 0.08, Math.max(w, h) * 0.7);
    gr.addColorStop(0, 'rgba(255,140,40,.95)'); gr.addColorStop(0.4, 'rgba(255,60,80,.35)'); gr.addColorStop(1, 'rgba(255,60,80,0)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h); x.restore();
  }
  // Rahmen
  const fr = { none: [0, 0, 0, 0], thin: [0.03, 0.03, 0.03, 0.03], wide: [0.08, 0.08, 0.08, 0.08], polaroid: [0.06, 0.06, 0.06, 0.22], black: [0.05, 0.05, 0.05, 0.05] }[e.frame] || [0, 0, 0, 0];
  const base = Math.min(w, h), [ft, fl, frr, fb] = fr.map((v) => Math.round(v * base));
  out.width = w + fl + frr; out.height = h + ft + fb;
  const o = out.getContext('2d');
  o.fillStyle = e.frame === 'black' ? '#000' : e.frame === 'polaroid' ? '#f6f3ec' : '#fff';
  o.fillRect(0, 0, out.width, out.height);
  o.drawImage(work, fl, ft);
  return out;
}

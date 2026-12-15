// Bildbearbeitung: Looks, Retro, Anpassen, Effekte, Rahmen.
// Alles per Pixel-Rechnung auf dem Canvas (läuft auch in Safari ohne Canvas-Filter).
//
// Look-Parameter (alle optional):
//  exp, con, sat, warm, fade, sepia, bw, split  – Farbe & Ton
//  cast: [r,g,b]  Farbstich      soft: 0–1  Auflösung (Anteil der Bildgröße, wie alter Sensor)
//  noise: 0–1  Farbrauschen in den Schatten     grain: 0–1  Filmkorn
//  vig, leak  Vignette / Lichtleck              rgb: Farbkanäle verschieben (VHS)
//  lines: Bildzeilen (VHS)    date: Datum-Stempel    bloom: helle Stellen strahlen
//  clip: Lichter brennen aus (kleiner Dynamikumfang)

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
  // ---------- Retro ----------
  { id: 'iphone3g', name: 'iPhone 3G', retro: true, p: { soft: 0.3, noise: 0.55, con: 0.18, clip: 0.5, sat: -0.05, cast: [8, 6, -10], vig: 0.35, exp: 0.04 } },
  { id: 'digicam', name: 'Digicam 05', retro: true, p: { soft: 0.45, noise: 0.35, con: 0.22, clip: 0.35, sat: 0.18, cast: [-4, 0, 10], exp: 0.1, date: 1, bloom: 0.25 } },
  { id: 'einweg', name: 'Einweg 98', retro: true, p: { fade: 0.35, warm: 0.4, sat: 0.1, con: 0.1, grain: 0.55, vig: 0.6, leak: 0.35, date: 1, cast: [6, 2, -6] } },
  { id: 'vhs', name: 'VHS', retro: true, p: { soft: 0.22, rgb: 1, lines: 0.5, fade: 0.25, sat: 0.12, con: -0.05, noise: 0.4, cast: [0, 4, 6], bloom: 0.3 } },
  { id: 'polaroid70', name: 'Polaroid 70', retro: true, p: { fade: 0.6, warm: 0.3, sat: -0.2, con: -0.12, split: -0.5, cast: [4, 8, -2], vig: 0.45, exp: 0.06, bloom: 0.2 } },
  { id: 'kodak', name: 'Kodak Gold', retro: true, p: { warm: 0.55, sat: 0.22, con: 0.12, fade: 0.12, grain: 0.35, cast: [8, 5, -8] } },
  { id: 'lomo', name: 'Lomo', retro: true, p: { sat: 0.45, con: 0.35, vig: 1, split: 0.6, grain: 0.2, cast: [-6, 6, 8] } },
  { id: 'sw1960', name: 'S/W 1960', retro: true, p: { bw: 1, con: 0.18, fade: 0.3, grain: 0.7, vig: 0.5, sepia: 0.12 } },
  { id: 'gameboy', name: 'Pixel 98', retro: true, p: { pixel: 1, con: 0.2 } },
];
export const ADJUST = [
  ['exp', 'Belichtung'], ['con', 'Kontrast'], ['sat', 'Sättigung'], ['warm', 'Wärme'], ['hl', 'Lichter'], ['sh', 'Schatten'],
];
export const EFFECTS = [['vig', 'Vignette'], ['grain', 'Körnung'], ['glow', 'Glühen'], ['leak', 'Lichtleck'], ['date', 'Datum-Stempel']];
export const FRAMES = [['none', 'Kein'], ['thin', 'Weiß'], ['wide', 'Breit'], ['polaroid', 'Polaroid'], ['black', 'Schwarz']];

export const defaultEdit = () => ({ look: 'clean', adj: { exp: 0, con: 0, sat: 0, warm: 0, hl: 0, sh: 0 }, fx: { vig: 0, grain: 0, glow: 0, leak: 0, date: 0 }, frame: 'none' });
export const isChanged = (e, part) => part === 'look' ? e.look !== 'original'
  : part === 'retro' ? !!LOOKS.find((l) => l.id === e.look)?.retro
  : part === 'frame' ? e.frame !== 'none' : Object.values(e[part]).some((v) => v);

// Zufall mit festem Startwert: Korn/Rauschen sieht in Vorschau und fertigem Bild gleich aus
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Datum wie auf alten Kameras: 12 15 '26 */
function stamp(x, w, h, when, alpha) {
  const d = new Date(when || Date.now());
  const txt = `${String(d.getMonth() + 1).padStart(2, ' ')} ${String(d.getDate()).padStart(2, '0')} '${String(d.getFullYear()).slice(2)}`;
  const fs = Math.round(Math.min(w, h) * 0.045);
  x.save();
  x.globalAlpha = alpha;
  x.font = `600 ${fs}px "Courier New", ui-monospace, monospace`;
  x.textAlign = 'right'; x.textBaseline = 'bottom';
  x.shadowColor = 'rgba(255,120,20,.9)'; x.shadowBlur = fs * 0.5;
  x.fillStyle = '#ff9a2e';
  x.fillText(txt, w - fs * 1.1, h - fs * 0.9);
  x.shadowBlur = 0; x.fillStyle = 'rgba(255,220,160,.85)';
  x.fillText(txt, w - fs * 1.1, h - fs * 0.9);
  x.restore();
}

/** src (Bild/Canvas) → out (Canvas). maxSide begrenzt die Größe (Vorschau). info.date = Aufnahmezeit für den Datum-Stempel. */
export function render(src, e, out, maxSide = 0, info = {}) {
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const k = maxSide ? Math.min(1, maxSide / Math.max(sw, sh)) : 1;
  const w = Math.round(sw * k), h = Math.round(sh * k);
  const work = document.createElement('canvas'); work.width = w; work.height = h;
  const x = work.getContext('2d', { willReadFrequently: true });
  const L = LOOKS.find((l) => l.id === e.look)?.p || {};
  const fx = { date: 0, ...e.fx };

  // Alter Sensor: klein rechnen und wieder hochziehen → weich & detailarm
  if (L.soft || L.pixel) {
    const f = L.pixel ? 0.11 : L.soft;
    const t = document.createElement('canvas'); t.width = Math.max(8, Math.round(w * f)); t.height = Math.max(8, Math.round(h * f));
    const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'medium'; tx.drawImage(src, 0, 0, t.width, t.height);
    x.imageSmoothingEnabled = !L.pixel; x.imageSmoothingQuality = 'low';
    x.drawImage(t, 0, 0, w, h);
    x.imageSmoothingEnabled = true;
  } else x.drawImage(src, 0, 0, w, h);

  const P = {
    exp: (L.exp || 0) + e.adj.exp * 0.6, con: (L.con || 0) + e.adj.con * 0.5, sat: (L.sat || 0) + e.adj.sat * 0.8,
    warm: (L.warm || 0) + e.adj.warm, fade: L.fade || 0, sepia: L.sepia || 0, bw: L.bw || 0, split: L.split || 0,
    hl: e.adj.hl, sh: e.adj.sh, vig: Math.min(1.2, (L.vig || 0) + fx.vig), grain: Math.min(1, (L.grain || 0) + fx.grain),
    noise: L.noise || 0, clip: L.clip || 0, cast: L.cast || null, lines: L.lines || 0,
  };
  const img = x.getImageData(0, 0, w, h), d = img.data;
  // VHS: Rot nach rechts, Blau nach links verschieben
  if (L.rgb) {
    const o = Math.max(1, Math.round(w * 0.006)), c = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const i = (y * w + xx) * 4;
      d[i] = c[(y * w + Math.max(0, xx - o)) * 4];
      d[i + 2] = c[(y * w + Math.min(w - 1, xx + o)) * 4 + 2];
    }
  }
  // Pixel 98: wenige Farben wie ein alter Bildschirm
  const pal = L.pixel ? [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]] : null;
  // Tonkurve als Tabelle (schnell)
  const lut = new Uint8ClampedArray(256), ex = Math.pow(2, P.exp);
  for (let i = 0; i < 256; i++) {
    let v = i / 255 * ex;
    v = (v - 0.5) * (1 + P.con) + 0.5;
    if (P.clip && v > 0.7) v += (v - 0.7) * P.clip * 1.6; // Lichter brennen aus
    if (P.clip && v < 0.12) v -= (0.12 - v) * P.clip * 0.8; // Schatten saufen ab
    if (P.hl && v > 0.5) v += P.hl * 0.25 * (v - 0.5) * 2;
    if (P.sh && v < 0.5) v += P.sh * 0.25 * (0.5 - v) * 2;
    v = P.fade * 0.16 + v * (1 - P.fade * 0.22);
    lut[i] = v * 255;
  }
  const rnd = rng(w * 7919 + h);
  const cx = w / 2, cy = h / 2, rmax = Math.hypot(cx, cy);
  const lineH = Math.max(2, Math.round(h / 260));
  // Korn in Bildgröße skalieren, damit Vorschau und Endbild gleich wirken
  const gs = Math.max(1, Math.round(Math.max(w, h) / 1400));
  const grainRow = new Float32Array(w);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = lut[d[i]], g = lut[d[i + 1]], b = lut[d[i + 2]];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (P.sat) { r = l + (r - l) * (1 + P.sat); g = l + (g - l) * (1 + P.sat); b = l + (b - l) * (1 + P.sat); }
    if (P.warm) { r += P.warm * 22; g += P.warm * 6; b -= P.warm * 22; }
    if (P.split) { const t = l / 255; r += P.split * (t - 0.5) * 30; b -= P.split * (t - 0.5) * 30; g += P.split * (0.5 - t) * 6; }
    if (P.cast) { r += P.cast[0]; g += P.cast[1]; b += P.cast[2]; }
    if (P.sepia) { const sr = l * 1.07 + 18, sg = l * 0.95 + 8, sb = l * 0.78; r += (sr - r) * P.sepia; g += (sg - g) * P.sepia; b += (sb - b) * P.sepia; }
    if (P.bw) { const m = 0.3 * r + 0.59 * g + 0.11 * b; r += (m - r) * P.bw; g += (m - g) * P.bw; b += (m - b) * P.bw; }
    const px = p % w, py = (p / w) | 0;
    if (P.vig) {
      const rr = Math.max(0, Math.hypot(px - cx, py - cy) / rmax - 0.3) / 0.7;
      const f = 1 - P.vig * 0.85 * rr * rr * 1.5;
      r *= f; g *= f; b *= f;
    }
    if (P.noise) { // Handy-Rauschen: farbig, vor allem im Dunkeln
      const a = P.noise * 38 * (1 - l / 300);
      r += (rnd() - 0.5) * a; g += (rnd() - 0.5) * a * 0.8; b += (rnd() - 0.5) * a * 1.2;
    }
    if (P.grain) {
      if (px === 0 && py % gs === 0) for (let j = 0; j < w; j += gs) { const v = (rnd() - 0.5) * P.grain * 46; for (let q = 0; q < gs && j + q < w; q++) grainRow[j + q] = v; }
      const n = grainRow[px] * (0.6 + 0.4 * (1 - Math.abs(l - 128) / 128));
      r += n; g += n; b += n;
    }
    if (P.lines && Math.floor(py / lineH) % 2) { r *= 1 - P.lines * 0.22; g *= 1 - P.lines * 0.22; b *= 1 - P.lines * 0.22; }
    if (pal) {
      const m = 0.3 * r + 0.59 * g + 0.11 * b, c = pal[Math.max(0, Math.min(3, Math.floor(m / 64)))];
      r = c[0]; g = c[1]; b = c[2];
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  x.putImageData(img, 0, 0);
  // Glühen / helle Stellen strahlen: verkleinertes Bild weich darüberlegen
  const glow = Math.min(1, e.fx.glow + (L.bloom || 0));
  if (glow) {
    const s = document.createElement('canvas'); s.width = Math.max(8, w >> 4); s.height = Math.max(8, h >> 4);
    s.getContext('2d').drawImage(work, 0, 0, s.width, s.height);
    x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = glow * 0.55; x.imageSmoothingQuality = 'high';
    x.drawImage(s, 0, 0, w, h); x.restore();
  }
  // Lichtleck: warmer Schein von der Ecke
  const leak = Math.min(1, e.fx.leak + (L.leak || 0));
  if (leak) {
    x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = leak * 0.8;
    const gr = x.createRadialGradient(w * 0.95, h * 0.08, 0, w * 0.95, h * 0.08, Math.max(w, h) * 0.7);
    gr.addColorStop(0, 'rgba(255,140,40,.95)'); gr.addColorStop(0.4, 'rgba(255,60,80,.35)'); gr.addColorStop(1, 'rgba(255,60,80,0)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h); x.restore();
  }
  // Datum-Stempel
  const date = Math.min(1, fx.date + (L.date || 0));
  if (date) stamp(x, w, h, info.date, date);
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

// Hält den gelben Rahmen auf dem Motiv, während das Handy bewegt wird.
// Prinzip: kleines Graustufen-Bild, das Motiv als Vorlage suchen (Block-Matching mit Helligkeitsausgleich).
const TW = 96;

function gray(src, w, h) {
  const c = gray.c || (gray.c = document.createElement('canvas'));
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return g;
}

export class Tracker {
  /** src: Sucherbild beim Scan, box: Ziel (0–1) */
  constructor(src, box) {
    this.w = TW; this.h = Math.round(TW * src.height / src.width);
    const g = gray(src, this.w, this.h);
    this.box0 = { ...box };
    // Vorlage: Mitte des Rahmens (60 %), höchstens 40 px
    const tw = Math.max(12, Math.min(40, Math.round(box.w * this.w * 0.6)));
    const th = Math.max(12, Math.min(40, Math.round(box.h * this.h * 0.6)));
    this.tx = Math.round((box.x + box.w / 2) * this.w - tw / 2);
    this.ty = Math.round((box.y + box.h / 2) * this.h - th / 2);
    this.tw = tw; this.th = th;
    this.t = new Float32Array(tw * th); let m = 0, v = 0;
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const yy = Math.min(this.h - 1, Math.max(0, this.ty + y)), xx = Math.min(this.w - 1, Math.max(0, this.tx + x));
      const p = g[yy * this.w + xx]; this.t[y * tw + x] = p; m += p;
    }
    this.tm = m / this.t.length;
    for (const p of this.t) v += Math.abs(p - this.tm);
    this.tv = v / this.t.length || 1; // Kontrast der Vorlage → Maßstab für „gefunden“
    this.dx = 0; this.dy = 0; this.lost = 0;
  }

  cost(g, ox, oy, step) {
    const { tw, th, w, h, t } = this;
    let sc = 0, n = 0;
    for (let y = 0; y < th; y += step) {
      const yy = oy + y; if (yy < 0 || yy >= h) continue;
      for (let x = 0; x < tw; x += step) { const xx = ox + x; if (xx < 0 || xx >= w) continue; sc += g[yy * w + xx]; n++; }
    }
    if (n < (tw * th) / (step * step) * 0.4) return Infinity; // Motiv zu weit aus dem Bild
    const shift = sc / n - this.tm; let s = 0;
    for (let y = 0; y < th; y += step) {
      const yy = oy + y; if (yy < 0 || yy >= h) continue;
      for (let x = 0; x < tw; x += step) { const xx = ox + x; if (xx < 0 || xx >= w) continue; s += Math.abs(t[y * tw + x] - (g[yy * w + xx] - shift)); }
    }
    return s / n;
  }

  /** Neues Sucherbild → aktuelle Rahmen-Position */
  update(src) {
    const g = gray(src, this.w, this.h);
    const R = this.lost > 2 ? 40 : 22;
    let best = Infinity, bx = this.dx, by = this.dy;
    for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) {
      const c = this.cost(g, this.tx + this.dx + dx, this.ty + this.dy + dy, 2);
      if (c < best) { best = c; bx = this.dx + dx; by = this.dy + dy; }
    }
    // Feinsuche
    let fb = Infinity, fx = bx, fy = by;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = this.cost(g, this.tx + bx + dx, this.ty + by + dy, 1);
      if (c < fb) { fb = c; fx = bx + dx; fy = by + dy; }
    }
    const ok = fb < this.tv * 0.75 + 6;
    if (ok) { this.dx = fx; this.dy = fy; this.lost = 0; } else this.lost++;
    return { box: { ...this.box0, x: this.box0.x + this.dx / this.w, y: this.box0.y + this.dy / this.h }, ok: this.lost < 4 };
  }
}

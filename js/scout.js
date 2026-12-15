// Motivsuche („Finde dein Foto“):
// 1) KI-Scout (Claude), wenn ein Anthropic-API-Key hinterlegt ist
// 2) sonst der eingebaute App-Scout: Objekterkennung (MediaPipe, offline) + Bild-Analyse
// Ergebnis: { box: {x,y,w,h} (0–1, relativ zum Sucher, gleiches Seitenverhältnis), label, tip, source }

/* ---------- Objekterkennung (lazy, offline) ---------- */
let detP = null;
function detector() {
  if (!detP) detP = (async () => {
    const { FilesetResolver, ObjectDetector } = await import('../vendor/mediapipe/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(new URL('../vendor/mediapipe/wasm', import.meta.url).href);
    return ObjectDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: new URL('../models/efficientdet_lite0.tflite', import.meta.url).href, delegate: 'CPU' },
      runningMode: 'IMAGE', scoreThreshold: 0.35, maxResults: 6,
    });
  })().catch((e) => { detP = null; throw e; });
  return detP;
}
/** Schon mal im Hintergrund laden, damit der erste Scan schnell ist */
export function warmUp() { detector().catch(() => {}); }

const DE = {
  person: 'Person', bicycle: 'Fahrrad', car: 'Auto', motorcycle: 'Motorrad', airplane: 'Flugzeug', bus: 'Bus', train: 'Zug', truck: 'Lkw', boat: 'Boot',
  'traffic light': 'Ampel', 'fire hydrant': 'Hydrant', 'stop sign': 'Stoppschild', bench: 'Bank', bird: 'Vogel', cat: 'Katze', dog: 'Hund', horse: 'Pferd',
  sheep: 'Schaf', cow: 'Kuh', elephant: 'Elefant', bear: 'Bär', zebra: 'Zebra', giraffe: 'Giraffe', backpack: 'Rucksack', umbrella: 'Schirm', handbag: 'Handtasche',
  tie: 'Krawatte', suitcase: 'Koffer', frisbee: 'Frisbee', skis: 'Ski', snowboard: 'Snowboard', 'sports ball': 'Ball', kite: 'Drachen', skateboard: 'Skateboard',
  surfboard: 'Surfbrett', 'tennis racket': 'Tennisschläger', bottle: 'Flasche', 'wine glass': 'Weinglas', cup: 'Tasse', fork: 'Gabel', knife: 'Messer', spoon: 'Löffel',
  bowl: 'Schüssel', banana: 'Banane', apple: 'Apfel', sandwich: 'Sandwich', orange: 'Orange', broccoli: 'Brokkoli', carrot: 'Karotte', 'hot dog': 'Hotdog', pizza: 'Pizza',
  donut: 'Donut', cake: 'Kuchen', chair: 'Stuhl', couch: 'Sofa', 'potted plant': 'Pflanze', bed: 'Bett', 'dining table': 'Tisch', toilet: 'Toilette', tv: 'Fernseher',
  laptop: 'Laptop', mouse: 'Maus', remote: 'Fernbedienung', keyboard: 'Tastatur', 'cell phone': 'Handy', microwave: 'Mikrowelle', oven: 'Ofen', sink: 'Waschbecken',
  refrigerator: 'Kühlschrank', book: 'Buch', clock: 'Uhr', vase: 'Vase', scissors: 'Schere', 'teddy bear': 'Teddy', 'hair drier': 'Föhn', toothbrush: 'Zahnbürste',
};

/* ---------- Bild-Analyse ---------- */
const W = 128;
function analyse(src) {
  const H = Math.round(W * src.height / src.width);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data;
  const n = W * H, lum = new Float32Array(n), R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
  let mr = 0, mg = 0, mb = 0;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    R[i] = r; G[i] = g; B[i] = b; lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    mr += r; mg += g; mb += b;
  }
  mr /= n; mg /= n; mb /= n;
  // Kanten (Details) + Farb-Auffälligkeit → „Interessantheit“ je Pixel
  const edge = new Float32Array(n), dist = new Float32Array(n);
  let me = 0, md = 0;
  for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) {
    const i = y * W + xx;
    const gx = lum[i + 1] - lum[i - 1] + 0.5 * (lum[i - W + 1] - lum[i - W - 1] + lum[i + W + 1] - lum[i + W - 1]);
    const gy = lum[i + W] - lum[i - W] + 0.5 * (lum[i + W - 1] - lum[i - W - 1] + lum[i + W + 1] - lum[i - W + 1]);
    edge[i] = Math.abs(gx) + Math.abs(gy); me += edge[i];
  }
  for (let i = 0; i < n; i++) {
    const sat = Math.max(R[i], G[i], B[i]) - Math.min(R[i], G[i], B[i]);
    dist[i] = Math.hypot(R[i] - mr, G[i] - mg, B[i] - mb) * (0.6 + sat); md += dist[i];
  }
  me = me / n || 1; md = md / n || 1;
  const sal = new Float32Array(n);
  for (let i = 0; i < n; i++) sal[i] = 0.6 * Math.min(edge[i] / me, 4) + 0.4 * Math.min(dist[i] / md, 4);
  return { W, H, sal: blur(sal, W, H, 2), lum, R, G, B, edge };
}
function blur(a, W, H, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0, k = 0;
    for (let j = -r; j <= r; j++) { const xx = x + j; if (xx >= 0 && xx < W) { s += a[y * W + xx]; k++; } }
    t[y * W + x] = s / k;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0, k = 0;
    for (let j = -r; j <= r; j++) { const yy = y + j; if (yy >= 0 && yy < H) { s += t[yy * W + x]; k++; } }
    o[y * W + x] = s / k;
  }
  return o;
}
/** Summen-Tabelle: Summe eines Rechtecks in O(1) */
function integral(a, W, H, f = (v) => v) {
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) { row += f(a[y * W + x], x, y); I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; }
  }
  return (x0, y0, x1, y1) => I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0];
}

/** Bester Ausschnitt nach Bildregeln (Details, Drittel-Regel, nichts anschneiden) */
function bestCrop(A, dets) {
  const { W, H } = A;
  const sal = A.sal.slice();
  // Erkannte Objekte zählen extra – Menschen und Tiere am meisten
  for (const dt of dets) {
    const boost = /person|dog|cat|bird|horse/.test(dt.name) ? 2.2 : 1.2;
    for (let y = Math.max(0, dt.y0 | 0); y < Math.min(H, dt.y1); y++) for (let x = Math.max(0, dt.x0 | 0); x < Math.min(W, dt.x1); x++) sal[y * W + x] += boost * dt.score;
  }
  const S = integral(sal, W, H), SX = integral(sal, W, H, (v, x) => v * x), SY = integral(sal, W, H, (v, x, y) => v * y);
  const total = S(0, 0, W, H) || 1, meanAll = total / (W * H);
  let best = null;
  for (const s of [0.45, 0.52, 0.6, 0.68, 0.76, 0.84]) {
    const bw = Math.round(W * s), bh = Math.round(H * s);
    for (let y0 = 0; y0 + bh <= H; y0 += 2) for (let x0 = 0; x0 + bw <= W; x0 += 2) {
      const x1 = x0 + bw, y1 = y0 + bh, sum = S(x0, y0, x1, y1);
      if (sum <= 0) continue;
      const density = (sum / (bw * bh)) / meanAll;
      const coverage = sum / total;
      // Was am Rand liegt, wird angeschnitten
      const b = 2, inner = S(x0 + b, y0 + b, x1 - b, y1 - b);
      const borderMean = (sum - inner) / (bw * bh - (bw - 2 * b) * (bh - 2 * b));
      const cut = borderMean / (sum / (bw * bh));
      // Schwerpunkt nahe Drittel-Punkt oder Mitte?
      const cx = (SX(x0, y0, x1, y1) / sum - x0) / bw, cy = (SY(x0, y0, x1, y1) / sum - y0) / bh;
      let dmin = 1;
      for (const px of [1 / 3, 0.5, 2 / 3]) for (const py of [1 / 3, 0.5, 2 / 3]) dmin = Math.min(dmin, Math.hypot(cx - px, cy - py));
      const comp = 1 - Math.min(dmin / 0.25, 1);
      let det = 0;
      for (const dt of dets) {
        const ix = Math.max(0, Math.min(x1, dt.x1) - Math.max(x0, dt.x0)), iy = Math.max(0, Math.min(y1, dt.y1) - Math.max(y0, dt.y0));
        const part = (ix * iy) / ((dt.x1 - dt.x0) * (dt.y1 - dt.y0) || 1);
        if (part > 0.9) det += 0.35 * dt.score; else if (part > 0.15) det -= 0.3 * dt.score;
      }
      const sizePref = -Math.abs(s - 0.64) * 0.35;
      const score = 0.45 * Math.min(density, 2.5) / 2.5 + 0.3 * coverage + 0.25 * comp - 0.3 * Math.min(cut, 2) / 2 + det + sizePref;
      if (!best || score > best.score) best = { score, x0, y0, bw, bh };
    }
  }
  return { x: best.x0 / W, y: best.y0 / H, w: best.bw / W, h: best.bh / H };
}

/** Name fürs Motiv, wenn kein Objekt erkannt wurde */
function sceneLabel(A, box) {
  const { W, H, R, G, B, lum, edge } = A;
  let n = 0, blue = 0, green = 0, warm = 0, dark = 0, grayEdge = 0, sumE = 0;
  for (let y = Math.floor(box.y * H); y < Math.ceil((box.y + box.h) * H); y++) for (let x = Math.floor(box.x * W); x < Math.ceil((box.x + box.w) * W); x++) {
    const i = y * W + x; n++;
    const r = R[i], g = G[i], b = B[i], sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (b > r + 0.06 && b > g - 0.02 && lum[i] > 0.4) blue++;
    if (g > r + 0.03 && g > b + 0.01) green++;
    if (r > b + 0.18 && sat > 0.2) warm++;
    if (lum[i] < 0.18) dark++;
    if (sat < 0.12 && edge[i] > 0.12) grayEdge++;
    sumE += edge[i];
  }
  n = n || 1;
  if (dark / n > 0.55) return 'Lichter im Dunkeln';
  if (grayEdge / n > 0.18 || (sumE / n > 0.14 && blue / n < 0.5)) return blue / n > 0.15 ? 'Fassade & Himmel' : 'Architektur & Linien';
  if (green / n > 0.3) return blue / n > 0.15 ? 'Grün & Himmel' : 'Pflanzen & Natur';
  if (blue / n > 0.35) return 'Himmel & Wolken';
  if (warm / n > 0.25) return 'Warme Farben';
  return 'Dein Motiv';
}
function lightTip(A, box, dets) {
  const { W, H, R, B, lum } = A;
  let L = 0, top = 0, inBox = 0, nb = 0, warmth = 0, nw = 0;
  for (let i = 0; i < lum.length; i++) {
    L += lum[i];
    const y = Math.floor(i / W), x = i % W;
    if (y < H * 0.3) top += lum[i];
    if (x >= box.x * W && x < (box.x + box.w) * W && y >= box.y * H && y < (box.y + box.h) * H) { inBox += lum[i]; nb++; }
    if (lum[i] > 0.55) { warmth += R[i] - B[i]; nw++; }
  }
  L /= lum.length; top /= (W * Math.floor(H * 0.3)) || 1; inBox /= nb || 1; warmth /= nw || 1;
  if (L < 0.22) return 'wenig Licht – halte das Handy ganz ruhig';
  if (top > 0.82 && inBox < top - 0.3) return 'starkes Gegenlicht – geh etwas zur Seite';
  if (dets.some((d) => d.name === 'person')) return 'Person auf die Drittel-Linie – wirkt natürlicher';
  if (warmth > 0.12) return 'schönes Licht – nutze die goldene Stunde';
  if (L > 0.75) return 'sehr hell – gegen den Himmel leicht abdunkeln';
  return 'ruhig halten und abdrücken';
}

async function appScout(src) {
  const A = analyse(src);
  let dets = [];
  try {
    const det = await detector();
    const res = det.detect(src);
    const sx = A.W / src.width, sy = A.H / src.height;
    dets = (res.detections || []).map((d) => ({
      name: d.categories[0].categoryName, score: d.categories[0].score,
      x0: d.boundingBox.originX * sx, y0: d.boundingBox.originY * sy,
      x1: (d.boundingBox.originX + d.boundingBox.width) * sx, y1: (d.boundingBox.originY + d.boundingBox.height) * sy,
    })).filter((d) => (d.x1 - d.x0) * (d.y1 - d.y0) > A.W * A.H * 0.01);
  } catch { /* ohne Objekterkennung geht’s auch */ }
  const box = bestCrop(A, dets);
  const inside = dets.filter((d) => d.x0 >= box.x * A.W - 2 && d.x1 <= (box.x + box.w) * A.W + 2 && d.y0 >= box.y * A.H - 2 && d.y1 <= (box.y + box.h) * A.H + 2)
    .sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) * b.score - (a.x1 - a.x0) * (a.y1 - a.y0) * a.score);
  const label = inside[0] ? (DE[inside[0].name] || inside[0].name) : sceneLabel(A, box);
  return { box, label, tip: lightTip(A, box, dets), source: 'app' };
}

/* ---------- KI-Scout (Claude) ---------- */
let sdk = null;
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['x', 'y', 'w', 'h', 'label', 'tip'],
  properties: { x: { type: 'integer' }, y: { type: 'integer' }, w: { type: 'integer' }, h: { type: 'integer' }, label: { type: 'string' }, tip: { type: 'string' } },
};
async function aiScout(apiKey, src, aspect) {
  if (!sdk) sdk = (await import('../vendor/anthropic-sdk.js')).default;
  const client = new sdk({ apiKey, dangerouslyAllowBrowser: true, timeout: 20000, maxRetries: 0 });
  // Bild so klein, dass Claude es nicht umrechnet → Pixel-Koordinaten passen direkt
  const long = 1000, k = long / Math.max(src.width, src.height);
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  const data = c.toDataURL('image/jpeg', 0.82).split(',')[1];
  const res = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: 'Du bist ein Foto-Assistent in einer Kamera-App. Du bekommst das aktuelle Sucherbild. Finde darin den schönsten Bildausschnitt für ein Foto, ' +
      'so wie ein guter Fotograf ihn wählen würde: klares Hauptmotiv, Drittel-Regel, gerade Linien, nichts Wichtiges angeschnitten, keine störenden Ränder. ' +
      `Der Ausschnitt muss genau das Seitenverhältnis Breite:Höhe = ${aspect.toFixed(4)} haben und zwischen 40 % und 85 % der Bildhöhe groß sein. ` +
      'Gib x, y (linke obere Ecke), w und h in Pixeln dieses Bildes an. ' +
      '"label": das Motiv in 2–4 Wörtern auf Deutsch, klein geschrieben (z. B. "glasfassade mit palme"). ' +
      '"tip": ein kurzer Profi-Tipp auf Deutsch zu Licht oder Haltung, höchstens 8 Wörter, klein geschrieben (z. B. "schönes licht, nutze die goldene stunde").',
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
      { type: 'text', text: `Bildgröße: ${c.width} × ${c.height} Pixel. Finde meinen besten Ausschnitt.` },
    ] }],
  });
  if (res.stop_reason === 'refusal') throw new Error('refusal');
  const j = JSON.parse(res.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
  return { box: fitBox({ x: j.x / c.width, y: j.y / c.height, w: j.w / c.width, h: j.h / c.height }), label: j.label, tip: j.tip, source: 'ki' };
}
/** Auf Sucher-Seitenverhältnis bringen (Box ist relativ, also w = h) und ins Bild schieben */
function fitBox(b) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const s = Math.min(0.9, Math.max(0.35, Math.sqrt(Math.max(0.01, b.w * b.h))));
  return { x: Math.min(1 - s, Math.max(0, cx - s / 2)), y: Math.min(1 - s, Math.max(0, cy - s / 2)), w: s, h: s };
}

export async function findShot(src, { apiKey, aspect }) {
  if (apiKey) {
    try { return await aiScout(apiKey, src, aspect); }
    catch (e) { console.warn('KI-Scout nicht erreichbar, App-Scout übernimmt', e); const r = await appScout(src); r.aiFailed = true; return r; }
  }
  return appScout(src);
}

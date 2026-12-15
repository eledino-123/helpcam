// HelpCam – Kamera, die dein bestes Foto findet.
import { findShot, warmUp } from './scout.js';
import { Tracker } from './tracker.js';
import { LOOKS, ADJUST, EFFECTS, FRAMES, defaultEdit, isChanged, render } from './editor.js';
import { BUILTIN_KEY } from './config.js';
import { putPhoto, getPhoto, delPhoto, listPhotos, clearPhotos } from './store.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const view = $('#view');
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ================= Einstellungen ================= */
const SKEY = 'helpcam.settings.v1';
const DEFAULTS = { ratio: '3:4', grid: true, level: true, haptics: true, apiKey: '', autoShoot: false, accent: '#ffd60a', facing: 'environment' };
const settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SKEY) || '{}') };
function setSetting(k, v) { settings[k] = v; localStorage.setItem(SKEY, JSON.stringify(settings)); }
const RATIOS = { '3:4': 3 / 4, '4:5': 4 / 5, '1:1': 1, '9:16': 9 / 16 };

/* ================= Kleinkram ================= */
let hapticLabel = null;
function haptic() {
  if (!settings.haptics) return;
  if (!isIOS && navigator.vibrate) { navigator.vibrate(8); return; }
  try {
    if (!hapticLabel) {
      // iOS 18: Tippen auf einen „switch“-Schalter löst Haptik aus
      const inp = document.createElement('input');
      inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.id = 'haptic-switch'; inp.tabIndex = -1; inp.setAttribute('aria-hidden', 'true');
      const lab = document.createElement('label');
      lab.htmlFor = inp.id; lab.setAttribute('aria-hidden', 'true');
      const hide = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      inp.style.cssText = hide; lab.style.cssText = hide;
      document.body.append(inp, lab);
      hapticLabel = lab;
    }
    hapticLabel.click();
  } catch { /* kein Haptik-Support */ }
}
let toastT = 0;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
const fmtDate = (ts) => new Date(ts).toLocaleDateString('de-AT', { day: 'numeric', month: 'short' });

const I = {
  chev: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M10 2.5c.7 4.6 2.6 6.6 7.2 7.3-4.6.7-6.5 2.7-7.2 7.3-.7-4.6-2.6-6.6-7.2-7.3 4.6-.7 6.5-2.7 7.2-7.3Z"/><path d="M18.5 13.5c.35 2.2 1.2 3.1 3.3 3.4-2.1.35-2.95 1.25-3.3 3.4-.35-2.15-1.2-3.05-3.3-3.4 2.1-.3 2.95-1.2 3.3-3.4Z"/></svg>',
  redo: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>',
  flashOff: '<svg viewBox="0 0 24 24"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z"/><path d="M3.5 3.5l17 17"/></svg>',
  flashOn: '<svg viewBox="0 0 24 24"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z"/></svg>',
  gridI: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/></svg>',
  flip: '<svg viewBox="0 0 24 24"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-9Z"/><path d="M15 11.5a3 3 0 0 0-5.3-1.4M9 14.5a3 3 0 0 0 5.3 1.4M9.5 8.8v1.6h1.6M14.5 17.2v-1.6h-1.6"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.6Z"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  redoA: '<svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 19.5h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7M9 7V4.5h6V7"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3.5v12M7.5 8 12 3.5 16.5 8"/><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>',
  insta: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-9Z"/><circle cx="12" cy="13" r="3.6"/></svg>',
  gallery: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/></svg>',
  move: '<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
  level: '<svg viewBox="0 0 24 24"><rect x="2.5" y="8" width="19" height="8" rx="4"/><circle cx="12" cy="12" r="1.8"/><path d="M9 8v8M15 8v8"/></svg>',
  ai: '<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="12" rx="4"/><path d="M12 7V4M9.5 12v1.5M14.5 12v1.5M2.5 12v3M21.5 12v3"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/></svg>',
  palette: '<svg viewBox="0 0 24 24"><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.5-1-2.6 0-1 .8-1.7 1.8-1.7h2.2a3.7 3.7 0 0 0 3.7-3.7c0-4.2-3.8-7.3-8.5-7.3Z"/><circle cx="7.8" cy="11" r="1.1"/><circle cx="10.5" cy="7.4" r="1.1"/><circle cx="15" cy="7.6" r="1.1"/></svg>',
  haptic: '<svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M3 9v6M21 9v6"/></svg>',
  auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>',
};

/* ================= Kamera-Zustand ================= */
const cam = {
  stream: null, track: null, video: null, vf: null, lens: 'wide', devices: [], ultraId: null,
  view: { z: 1, ox: 0, oy: 0 }, torch: false, error: null,
  scan: null, // { phase, snap, result, tracker, box, ... }
  lastScene: null, // { blob, box, label, tip } vom letzten Scan → „Was ich sehe“
};
let tilt = { roll: 0, ok: false };

async function startCamera() {
  stopCamera();
  if (!navigator.mediaDevices?.getUserMedia) { cam.error = 'unsupported'; return; }
  const v = { width: { ideal: 4032 }, height: { ideal: 3024 }, aspectRatio: { ideal: 4 / 3 } };
  if (settings.facing === 'user') v.facingMode = 'user';
  else if (cam.lens === 'ultra' && cam.ultraId) v.deviceId = { exact: cam.ultraId };
  else v.facingMode = { ideal: 'environment' };
  try {
    cam.stream = await navigator.mediaDevices.getUserMedia({ video: v, audio: false });
    cam.error = null;
  } catch (e) {
    cam.error = e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'denied' : 'failed';
    return;
  }
  cam.track = cam.stream.getVideoTracks()[0];
  // Höchste Auflösung, die die Kamera kann (4:3 wie die iPhone-Kamera)
  try {
    const caps = cam.track.getCapabilities?.() || {}, st = cam.track.getSettings?.() || {};
    const maxW = Math.max(caps.width?.max || 0, caps.height?.max || 0), maxH = Math.min(caps.width?.max || 0, caps.height?.max || 0);
    if (maxW && Math.max(st.width || 0, st.height || 0) < maxW) {
      const h = Math.min(maxH, Math.round(maxW * 3 / 4));
      await cam.track.applyConstraints({ width: { ideal: maxW }, height: { ideal: h } });
    }
  } catch { /* bleibt bei der Start-Auflösung */ }
  saveCamInfo();
  // Ultraweitwinkel suchen (Labels gibt’s erst nach der Erlaubnis)
  try {
    cam.devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    cam.ultraId = cam.devices.find((d) => /ultra/i.test(d.label))?.deviceId || null;
  } catch {}
  if (cam.video) { cam.video.srcObject = cam.stream; cam.video.play().catch(() => {}); }
}
function saveCamInfo() {
  try {
    const st = cam.track.getSettings?.() || {}, caps = cam.track.getCapabilities?.() || {};
    const info = { w: Math.max(st.width || 0, st.height || 0), h: Math.min(st.width || 0, st.height || 0),
      maxW: Math.max(caps.width?.max || 0, caps.height?.max || 0), maxH: Math.min(caps.width?.max || 0, caps.height?.max || 0),
      zoom: caps.zoom ? [caps.zoom.min, caps.zoom.max] : null, label: cam.track.label || '' };
    localStorage.setItem('helpcam.caminfo', JSON.stringify(info));
  } catch {}
}
function stopCamera() {
  cam.stream?.getTracks().forEach((t) => t.stop());
  cam.stream = null; cam.track = null; cam.torch = false;
}
/** Sichtbarer Sucher-Ausschnitt (ohne Zoom) in Video-Pixeln */
function vfRect() {
  const v = cam.video, vw = v.videoWidth, vh = v.videoHeight, fw = cam.vf.clientWidth, fh = cam.vf.clientHeight;
  const sc = Math.max(fw / vw, fh / vh), sw = fw / sc, sh = fh / sc;
  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}
const mirrored = () => settings.facing === 'user';
/** Genau das, was im Sucher zu sehen ist, als Canvas */
function grab(maxSide, vw = cam.view, into) {
  const b = vfRect(), w = b.sw / vw.z, h = b.sh / vw.z;
  const cx = b.sx + b.sw * (0.5 + (mirrored() ? -vw.ox : vw.ox)), cy = b.sy + b.sh * (0.5 + vw.oy);
  const k = Math.min(1, maxSide / Math.max(w, h));
  const c = into || document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: !!into });
  if (mirrored()) { x.translate(c.width, 0); x.scale(-1, 1); }
  x.drawImage(cam.video, cx - w / 2, cy - h / 2, w, h, 0, 0, c.width, c.height);
  return c;
}
function applyView(animate = true) {
  const v = cam.video; if (!v) return;
  const { z, ox, oy } = cam.view, fw = cam.vf.clientWidth, fh = cam.vf.clientHeight;
  v.style.transition = animate ? '' : 'none';
  v.style.transform = `scale(${z}) translate(${(mirrored() ? ox : -ox) * fw}px, ${-oy * fh}px)`;
  renderZooms();
}
function setView(z, ox = 0, oy = 0, animate = true) {
  z = Math.max(1, Math.min(8, z));
  const lim = 0.5 - 0.5 / z;
  cam.view = { z, ox: Math.max(-lim, Math.min(lim, ox)), oy: Math.max(-lim, Math.min(lim, oy)) };
  applyView(animate);
}
const effZoom = () => (cam.lens === 'ultra' ? 0.5 : 1) * cam.view.z;

/* ================= Wasserwaage ================= */
// Schwerkraft direkt vom Beschleunigungssensor (stabil, kein „Gimbal-Lock“ bei senkrechtem Handy).
// Android liefert die Richtung nach oben, iOS teils umgekehrt – für die Abweichung zur nächsten 90°-Lage egal.
let grav = null, motionSeen = false, wasOk = false;
function onGravity(x, y, z) {
  if (x == null || y == null || z == null) return;
  if (!grav) grav = { x, y, z };
  const a = 0.2; // Glättung gegen Zittern
  grav = { x: grav.x + (x - grav.x) * a, y: grav.y + (y - grav.y) * a, z: grav.z + (z - grav.z) * a };
  const g = Math.hypot(grav.x, grav.y, grav.z) || 9.81;
  const inPlane = Math.hypot(grav.x, grav.y) / g;
  if (inPlane < 0.5) {
    // Handy zeigt nach oben/unten (Himmel, Essen von oben): Libelle statt Linie
    const tx = Math.asin(Math.max(-1, Math.min(1, grav.x / g))) * 180 / Math.PI;
    const ty = Math.asin(Math.max(-1, Math.min(1, grav.y / g))) * 180 / Math.PI;
    const dev = Math.hypot(tx, ty);
    tilt = { flat: true, tx, ty, ok: dev < (wasOk ? 2 : 1.2) };
  } else {
    const roll = Math.atan2(-grav.x, grav.y) * 180 / Math.PI;
    const dev = roll - Math.round(roll / 90) * 90;
    tilt = { flat: false, roll: dev, ok: Math.abs(dev) < (wasOk ? 1.5 : 0.8) };
  }
  if (tilt.ok && !wasOk && cam.video?.isConnected) haptic(); // einrasten wie in der iPhone-Kamera
  wasOk = tilt.ok;
  drawLevel();
}
function onMotion(e) {
  const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
  motionSeen = true; onGravity(g.x, g.y, g.z);
}
function onOrient(e) {
  if (motionSeen || e.beta == null) return; // nur Ersatz, falls es keine Bewegungsdaten gibt
  const b = e.beta * Math.PI / 180, gm = (e.gamma || 0) * Math.PI / 180;
  onGravity(-Math.sin(gm) * Math.cos(b), Math.sin(b), Math.cos(gm) * Math.cos(b));
}
let levelRaf = 0;
function drawLevel() {
  if (levelRaf) return;
  levelRaf = requestAnimationFrame(() => {
    levelRaf = 0;
    const l = $('.level'), bu = $('.bubble'); if (!l || !bu) return;
    const show = settings.level && grav;
    l.style.display = show && !tilt.flat ? '' : 'none';
    bu.style.display = show && tilt.flat ? '' : 'none';
    if (!tilt.flat) { l.querySelector('.bar').style.transform = `rotate(${-tilt.roll}deg)`; l.classList.toggle('ok', tilt.ok); }
    else {
      const k = 2.2, cl = (v) => Math.max(-28, Math.min(28, v * k));
      bu.querySelector('i').style.transform = `translate(${cl(-tilt.tx)}px, ${cl(tilt.ty)}px)`;
      bu.classList.toggle('ok', tilt.ok);
    }
  });
}
let sensorsAsked = false;
async function askSensors() {
  if (sensorsAsked) return; sensorsAsked = true;
  // iOS: Erlaubnis nur direkt nach einem echten Tippen (click/touchend)
  try { if (typeof DeviceMotionEvent?.requestPermission === 'function') await DeviceMotionEvent.requestPermission(); } catch {}
  try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch {}
  addEventListener('devicemotion', onMotion);
  addEventListener('deviceorientation', onOrient);
}
const needsAsk = typeof DeviceMotionEvent?.requestPermission === 'function' || typeof DeviceOrientationEvent?.requestPermission === 'function';
if (!needsAsk) askSensors();
else { addEventListener('click', askSensors, { capture: true }); addEventListener('touchend', askSensors, { capture: true, passive: true }); }

/* ================= Ansicht: Kamera ================= */
let hintText = '';
function setHint(text, cls = '') {
  const h = $('.cam-hint'); if (!h) return;
  if (text === hintText && h.className.includes(cls)) return;
  hintText = text;
  h.className = 'cam-hint swap ' + cls; h.textContent = text;
  void h.offsetWidth; // Animation neu starten
}
function idleHint() { setHint('Tippe ✦, um die Szene zu scannen'); }

async function viewCamera() {
  view.innerHTML = `<div class="cam">
    <div class="cam-top">
      <button class="ratio-btn pressable" data-ratio><span class="r-ico"></span><span>${settings.ratio}<small>FOTO</small></span>${I.chev}</button>
      <div class="sp"></div>
      <button class="ibtn pressable" data-torch aria-label="Blitz">${I.flashOff}</button>
      <button class="ibtn pressable ${settings.grid ? 'on' : ''}" data-grid aria-label="Raster">${I.gridI}</button>
      <button class="ibtn pressable" data-flip aria-label="Kamera wechseln">${I.flip}</button>
      <a class="ibtn pressable" href="#/einstellungen" aria-label="Einstellungen">${I.gear}</a>
    </div>
    <div class="vf-wrap"><div class="vf">
      <video playsinline muted autoplay></video>
      <div class="ov grid" ${settings.grid ? '' : 'hidden'}><i></i><i></i><i></i><i></i></div>
      <div class="ov"><div class="level" style="display:none"><b class="ref"></b><b class="ref2"></b><div class="bar" style="position:absolute;inset:0"><b></b></div></div><div class="bubble" style="display:none"><i></i></div></div>
      <div class="ov fx"></div>
    </div></div>
    <div class="cam-hint"></div>
    <div class="zooms"></div>
    <div class="cam-bot">
      <a class="thumb pressable" href="#/galerie" aria-label="Galerie"></a>
      <button class="shutter" data-shoot aria-label="Foto aufnehmen"><i></i></button>
      <button class="spark pressable" data-spark aria-label="Finde mein Foto">${I.spark}</button>
    </div>
  </div>`;
  cam.video = $('video'); cam.vf = $('.vf');
  if (mirrored()) cam.video.classList.add('mirror');
  hintText = ''; idleHint();
  layoutVF(); setView(1, 0, 0, false);
  updateThumb();
  drawLevel();
  await startCamera();
  if (location.hash.slice(1).split('?')[0] !== '/kamera' && location.hash !== '' && location.hash !== '#/') return stopCamera();
  if (cam.error) return showCamError();
  cam.video.srcObject = cam.stream;
  await cam.video.play().catch(() => {});
  cam.video.addEventListener('loadedmetadata', () => applyView(false), { once: true });
  renderZooms();
  setTimeout(warmUp, 1200);

  const c = $('.cam');
  c.onclick = async (e) => {
    const t = e.target.closest('button'); if (!t) { if (!e.target.closest('.menu')) closeMenu(); return; }
    if (t.dataset.ratio != null) { toggleRatioMenu(t); return; }
    if (t.dataset.setratio) { haptic(); setSetting('ratio', t.dataset.setratio); closeMenu(); $('.ratio-btn span:nth-child(2)').innerHTML = `${settings.ratio}<small>FOTO</small>`; cancelScan(); layoutVF(); setView(1, 0, 0); return; }
    closeMenu();
    if (t.dataset.grid != null) { haptic(); setSetting('grid', !settings.grid); t.classList.toggle('on', settings.grid); $('.grid').hidden = !settings.grid; return; }
    if (t.dataset.torch != null) return toggleTorch(t);
    if (t.dataset.flip != null) { haptic(); cancelScan(); setSetting('facing', settings.facing === 'user' ? 'environment' : 'user'); cam.lens = 'wide'; return route(); }
    if (t.dataset.zoom) { haptic(); return pickZoom(+t.dataset.zoom); }
    if (t.dataset.spark != null) { haptic(); askSensors(); return cam.scan && cam.scan.phase !== 'done' ? cancelScan(true) : startScan(); }
    if (t.dataset.shoot != null) return shoot();
  };
  // Zwei-Finger-Zoom
  let pinch = null;
  cam.vf.addEventListener('touchstart', (e) => { if (e.touches.length === 2) pinch = { d: dist(e.touches), z: cam.view.z }; }, { passive: true });
  cam.vf.addEventListener('touchmove', (e) => { if (pinch && e.touches.length === 2) { cancelScan(); setView(pinch.z * dist(e.touches) / pinch.d, cam.view.ox, cam.view.oy, false); } }, { passive: true });
  cam.vf.addEventListener('touchend', () => { pinch = null; }, { passive: true });
}
const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

function showCamError() {
  const msg = cam.error === 'denied'
    ? `<b>Kamera-Zugriff erlauben</b>HelpCam braucht die Kamera. Tippe auf „Nochmal“ und dann auf „Erlauben“.<br><br><small>Kommt keine Frage? Am iPhone: Einstellungen → Apps → Safari → Kamera → „Erlauben“. Danach HelpCam neu öffnen.</small>`
    : cam.error === 'unsupported' ? '<b>Keine Kamera verfügbar</b>Dieser Browser kann die Kamera nicht öffnen. Öffne HelpCam in Safari oder Chrome.'
      : '<b>Kamera startet nicht</b>Vielleicht nutzt eine andere App gerade die Kamera.';
  $('.fx').innerHTML = `<div class="vf-msg">${I.cam}<div>${msg}</div><button class="btn y" data-retry>Nochmal</button></div>`;
  $('[data-retry]').onclick = () => route();
  setHint('');
}

function layoutVF() {
  const wrap = $('.vf-wrap'), vf = cam.vf; if (!wrap) return;
  const a = RATIOS[settings.ratio] || 0.75, W = wrap.clientWidth, H = wrap.clientHeight;
  const w = Math.min(W, H * a); vf.style.width = w + 'px'; vf.style.height = w / a + 'px';
  $('.ratio-btn .r-ico').style.cssText = `width:${Math.round(16 * a)}px;height:16px`;
}
addEventListener('resize', () => { if (cam.vf?.isConnected) { layoutVF(); applyView(false); } });

function toggleRatioMenu(btn) {
  if ($('.menu')) return closeMenu();
  haptic(); btn.classList.add('open');
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = '<div class="mh">Seitenverhältnis</div>' + Object.keys(RATIOS).map((r) =>
    `<button data-setratio="${r}" class="${r === settings.ratio ? 'sel' : ''}"><span class="r-ico" style="width:${Math.round(14 * RATIOS[r])}px;height:14px"></span>${r}${r === settings.ratio ? `<svg class="chk" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7"/></svg>` : ''}</button>`).join('');
  $('.cam').appendChild(m);
}
function closeMenu() { $('.menu')?.remove(); $('.ratio-btn')?.classList.remove('open'); }

function zoomStops() { return [...(cam.ultraId && settings.facing !== 'user' ? [0.5] : []), 1, 2, 5]; }
function renderZooms() {
  const el = $('.zooms'); if (!el) return;
  const z = effZoom(), stops = zoomStops();
  // aktive Stufe = die nächstkleinere; zeigt den echten Wert (z. B. 1.6×)
  let act = stops[0]; for (const s of stops) if (z >= s - 0.01) act = s;
  el.innerHTML = stops.map((s) => {
    const on = s === act, exact = Math.abs(z - s) < 0.05;
    const lbl = on && !exact ? `${(Math.round(z * 10) / 10).toString().replace('.', ',')}×` : s === 0.5 ? ',5' : `${s}${on ? '×' : ''}`;
    return `<button class="${on ? 'on' : ''}" data-zoom="${s}">${lbl}</button>`;
  }).join('');
}
async function pickZoom(s) {
  cancelScan();
  const want = s < 1 ? 'ultra' : 'wide';
  if (want !== cam.lens && settings.facing !== 'user') {
    cam.lens = want; await startCamera();
    if (cam.error) return showCamError();
    cam.video.srcObject = cam.stream; await cam.video.play().catch(() => {});
  }
  setView(s < 1 ? 1 : s);
}
async function toggleTorch(btn) {
  haptic();
  const caps = cam.track?.getCapabilities?.() || {};
  if (!caps.torch) return toast('Blitz wird auf diesem Gerät im Browser nicht unterstützt');
  cam.torch = !cam.torch;
  try { await cam.track.applyConstraints({ advanced: [{ torch: cam.torch }] }); } catch { cam.torch = false; }
  btn.innerHTML = cam.torch ? I.flashOn : I.flashOff; btn.classList.toggle('on', cam.torch);
}

/* ================= Scan: „Finde dein Foto“ ================= */
let scanId = 0;
function sparkBtn(mode) {
  const b = $('[data-spark]'); if (!b) return;
  b.className = 'spark pressable' + (mode === 'x' ? ' x' : mode === 'redo' ? ' redo' : '');
  b.innerHTML = mode === 'x' ? I.x : mode === 'redo' ? I.redo : I.spark;
}
function fx(html) { const f = $('.fx'); if (f) f.innerHTML = html; }
function cancelScan(resetZoom = false) {
  if (!cam.scan) return;
  scanId++; cam.scan = null;
  fx(''); sparkBtn('spark'); $('.shutter')?.classList.remove('ready');
  if (resetZoom) setView(1, 0, 0);
  idleHint();
}

async function startScan() {
  if (!cam.stream || !cam.video?.videoWidth) return toast('Kamera ist noch nicht bereit');
  const id = ++scanId; const alive = () => id === scanId;
  if (cam.view.z !== 1 || cam.view.ox || cam.view.oy) { setView(1, 0, 0); await sleep(450); }
  cam.scan = { phase: 'hold' };
  sparkBtn('x'); $('.shutter').classList.remove('ready');
  setHint('Halte still für beste Ergebnisse', 'y');
  fx('');
  await sleep(900); if (!alive()) return;
  cam.scan.phase = 'count';
  setHint('Suche dein Foto …', 'y');
  fx('<div class="scanfx"></div><div class="countdown tick">3</div>');
  let result = null, failed = null, snap = null;
  for (const n of [3, 2, 1]) {
    const cd = $('.countdown'); if (cd) { cd.textContent = n; cd.classList.remove('tick'); void cd.offsetWidth; cd.classList.add('tick'); }
    if (n === 2) {
      snap = grab(720);
      cam.scan.snap = snap;
      findShot(snap, { apiKey: settings.apiKey.trim() || BUILTIN_KEY, aspect: snap.width / snap.height })
        .then((r) => { result = r; }, (e) => { failed = e; });
    }
    haptic();
    await sleep(850); if (!alive()) return;
  }
  const t0 = Date.now();
  while (!result && !failed && alive()) { await sleep(100); if (Date.now() - t0 > 25000) { failed = new Error('timeout'); } }
  if (!alive()) return;
  if (!result) { cancelScan(); return toast('Kein Motiv gefunden – versuch’s nochmal'); }
  if (result.aiFailed) toast('KI nicht erreichbar – eingebaute Suche genutzt');
  cam.scan.result = result;
  // Szene für „Was ich sehe“ merken
  snap.toBlob((b) => { cam.lastScene = { blob: b, box: result.box, label: result.label, tip: result.tip, source: result.source }; }, 'image/jpeg', 0.85);
  haptic();
  guide(id, snap, result);
}

/** Phase „Anleitung“: Rahmen folgen, bis das Motiv in der Mitte ist */
async function guide(id, snap, result) {
  const alive = () => id === scanId && cam.scan;
  cam.scan.phase = 'guide';
  const tracker = new Tracker(snap, result.box);
  fx(`<div class="target"></div><div class="tlabel">${esc(result.label)}</div><div class="arrow" hidden></div>`);
  const tg = $('.target'), tl = $('.tlabel'), ar = $('.arrow');
  let box = result.box, stable = 0, ok = true;
  const small = document.createElement('canvas');
  const draw = () => {
    tg.style.cssText = `left:${box.x * 100}%;top:${box.y * 100}%;width:${box.w * 100}%;height:${box.h * 100}%`;
    tg.classList.toggle('lost', !ok);
    tl.style.cssText = `left:${(box.x + box.w / 2) * 100}%;top:calc(${(box.y + box.h) * 100}% + 6px)`;
  };
  draw();
  const tol = 0.055;
  while (alive()) {
    await sleep(70); if (!alive()) return;
    const r = tracker.update(grab(200, cam.view, small));
    box = r.box; ok = r.ok; draw();
    const dx = box.x + box.w / 2 - 0.5, dy = box.y + box.h / 2 - 0.5;
    if (!ok) { setHint('Motiv verloren – schwenk zurück', 'y'); ar.hidden = true; stable = 0; continue; }
    if (Math.abs(dx) > tol || Math.abs(dy) > tol) {
      stable = 0;
      const horiz = Math.abs(dx) >= Math.abs(dy);
      const dir = horiz ? (dx > 0 ? 'rechts' : 'links') : (dy > 0 ? 'unten' : 'oben');
      setHint(`Bewege dein Handy nach ${dir}`, 'y');
      const rot = { rechts: 0, unten: 90, links: 180, oben: 270 }[dir];
      ar.hidden = false; ar.innerHTML = `<svg viewBox="0 0 24 24" style="transform:rotate(${rot}deg)"><path d="M5 12h13M13 6l6 6-6 6"/></svg>`;
      ar.style.cssText = dir === 'rechts' ? 'right:12px;top:calc(50% - 27px)' : dir === 'links' ? 'left:12px;top:calc(50% - 27px)' : dir === 'oben' ? 'top:12px;left:calc(50% - 27px)' : 'bottom:12px;left:calc(50% - 27px)';
      continue;
    }
    ar.hidden = true;
    if (!tilt.flat && Math.abs(tilt.roll) > 3) { setHint('Halte das Handy gerade', 'y'); stable = 0; continue; }
    setHint('Zentriert – wird eingerahmt …', 'y');
    if (++stable >= 5) break;
  }
  if (!alive()) return;
  // Einrahmen: reinzoomen, bis der Rahmen das Bild füllt
  cam.scan.phase = 'frame'; haptic();
  const v = cam.view, z1 = v.z / box.w;
  const ox = v.ox + (box.x + box.w / 2 - 0.5) / v.z, oy = v.oy + (box.y + box.h / 2 - 0.5) / v.z;
  tg.style.transition = 'left .7s cubic-bezier(.2,.8,.2,1), top .7s cubic-bezier(.2,.8,.2,1), width .7s cubic-bezier(.2,.8,.2,1), height .7s cubic-bezier(.2,.8,.2,1), opacity .3s';
  tl.style.transition = 'all .7s cubic-bezier(.2,.8,.2,1)';
  setView(z1, ox, oy);
  box = { x: 0, y: 0, w: 1, h: 1 }; ok = true; draw();
  tl.style.top = '58%';
  await sleep(750); if (!alive()) return;
  setHint('Bild wird eingerahmt …', 'y');
  await sleep(700); if (!alive()) return;
  cam.scan.phase = 'done';
  tg.classList.add('done'); tl.classList.add('done');
  setHint(result.tip, 'g');
  sparkBtn('redo'); $('.shutter').classList.add('ready');
  haptic();
  if (settings.autoShoot) { await sleep(700); if (alive()) shoot(); }
}

/* ================= Foto aufnehmen ================= */
/** Foto in voller Auflösung. Beim Reinzoomen nimmt sie den echten Kamera-Zoom (Tele-Linse), wenn der Browser ihn anbietet. */
async function captureFull() {
  let vw = { ...cam.view }, restore = null;
  try {
    const caps = cam.track.getCapabilities?.() || {}, st = cam.track.getSettings?.() || {};
    if (caps.zoom && st.zoom && vw.z > 1.1) {
      const target = Math.min(caps.zoom.max, st.zoom * vw.z), zH = target / st.zoom;
      if (zH > 1.1) {
        cam.video.style.opacity = '0';
        await cam.track.applyConstraints({ advanced: [{ zoom: target }] });
        restore = st.zoom;
        await sleep(450); // Linse umschalten + Belichtung nachziehen
        const z = vw.z / zH, lim = 0.5 - 0.5 / Math.max(1, z);
        vw = { z: Math.max(1, z), ox: Math.max(-lim, Math.min(lim, vw.ox * zH)), oy: Math.max(-lim, Math.min(lim, vw.oy * zH)) };
      }
    }
  } catch { restore = null; vw = { ...cam.view }; }
  const c = grab(8192, vw);
  if (restore != null) cam.track.applyConstraints({ advanced: [{ zoom: restore }] }).catch(() => {}).finally(() => { setTimeout(() => { if (cam.video) cam.video.style.opacity = ''; }, 350); });
  else if (cam.video) cam.video.style.opacity = '';
  return c;
}
let shooting = false;
async function shoot() {
  if (shooting || !cam.stream || !cam.video?.videoWidth) return;
  shooting = true; haptic();
  try {
    const full = await captureFull();
    const fl = document.createElement('div'); fl.className = 'flash'; cam.vf.appendChild(fl); setTimeout(() => fl.remove(), 500);
    const scene = cam.scan?.phase === 'done' ? cam.lastScene : null;
    const dev = document.createElement('div'); dev.className = 'dev'; dev.innerHTML = `<span class="pill"><svg class="spin" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9"/></svg>Foto wird entwickelt</span>`;
    cam.vf.appendChild(dev);
    const blob = await new Promise((r) => full.toBlob(r, 'image/jpeg', 0.95));
    await sleep(600);
    dev.remove();
    const photo = { id: 'p' + Date.now().toString(36), date: Date.now(), orig: blob, scene: scene?.blob || null, box: scene?.box || null, label: scene?.label || '', tip: scene?.tip || '', source: scene?.source || '', edit: defaultEdit() };
    await openEditor(photo, true);
  } finally { shooting = false; }
}
async function updateThumb() {
  const t = $('.thumb'); if (!t) return;
  const [p] = await listPhotos().catch(() => []);
  if (p?.final) { const u = URL.createObjectURL(p.final); t.style.backgroundImage = `url(${u})`; urls.push(u); }
}

/* ================= Editor ================= */
const blobImg = (b) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(b); });

async function openEditor(photo, fresh) {
  const img = await blobImg(photo.orig);
  let e = structuredClone(photo.edit || defaultEdit());
  const hist = [structuredClone(e)]; let hi = 0;
  let tab = 'looks';
  const root = document.createElement('div'); root.className = 'ed';
  root.innerHTML = `<div class="ed-img"><canvas></canvas><span class="badge">HELPCAM</span></div>
    <div class="tabs"></div><div class="ed-panel"></div>
    <div class="ed-bot">
      <button class="btn pressable" data-del>${fresh ? 'Löschen' : 'Abbrechen'}</button>
      <button class="ibtn pressable" data-undo aria-label="Rückgängig">${I.undo}</button>
      <button class="ibtn pressable" data-redo aria-label="Wiederholen">${I.redoA}</button>
      <div class="sp"></div>
      <button class="btn y pressable" data-save>${I.check}Sichern</button>
    </div>`;
  document.body.appendChild(root);
  const cv = $('canvas', root);
  // Vorschau in Bildschirmgröße
  const pv = document.createElement('canvas'); { const k = Math.min(1, 1400 / Math.max(img.width, img.height)); pv.width = Math.round(img.width * k); pv.height = Math.round(img.height * k); pv.getContext('2d').drawImage(img, 0, 0, pv.width, pv.height); }
  let raf = 0;
  const redraw = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; render(pv, e, cv); }); };
  const commit = () => { hist.length = hi + 1; hist.push(structuredClone(e)); hi++; btns(); };
  const btns = () => { $('[data-undo]', root).disabled = hi === 0; $('[data-redo]', root).disabled = hi >= hist.length - 1; tabs(); };
  const tabs = () => {
    $('.tabs', root).innerHTML = [['looks', 'Looks', 'look'], ['adj', 'Anpassen', 'adj'], ['fx', 'Effekte', 'fx'], ['frame', 'Rahmen', 'frame']]
      .map(([id, n, part]) => `<button class="${tab === id ? 'on' : ''} ${isChanged(e, part) && id !== 'looks' ? 'dot' : ''}" data-tab="${id}">${n}</button>`).join('');
  };
  // Kleine Vorschauen für die Looks
  const mini = document.createElement('canvas'); { const k = 160 / Math.max(img.width, img.height); mini.width = Math.round(img.width * k); mini.height = Math.round(img.height * k); mini.getContext('2d').drawImage(img, 0, 0, mini.width, mini.height); }
  const panel = () => {
    const p = $('.ed-panel', root);
    if (tab === 'looks') {
      p.innerHTML = `<div class="looks">${LOOKS.map((l) => `<button class="look ${e.look === l.id ? 'on' : ''}" data-look="${l.id}"><canvas></canvas><span>${l.name}</span></button>`).join('')}</div>`;
      $$('.look', p).forEach((b) => render(mini, { ...defaultEdit(), look: b.dataset.look }, $('canvas', b)));
      $('.look.on', p)?.scrollIntoView({ inline: 'center', block: 'nearest' });
    } else if (tab === 'frame') {
      p.innerHTML = `<div class="looks">${FRAMES.map(([id, n]) => `<button class="look ${e.frame === id ? 'on' : ''}" data-frame="${id}"><canvas></canvas><span>${n}</span></button>`).join('')}</div>`;
      $$('.look', p).forEach((b) => render(mini, { ...e, frame: b.dataset.frame, fx: { ...e.fx, grain: 0 } }, $('canvas', b)));
    } else {
      const list = tab === 'adj' ? ADJUST : EFFECTS, obj = e[tab], min = tab === 'adj' ? -100 : 0;
      p.innerHTML = `<div class="sliders">${list.map(([k, n]) => `<label class="sl"><span>${n}</span><input type="range" min="${min}" max="100" value="${Math.round(obj[k] * 100)}" data-k="${k}"><output>${Math.round(obj[k] * 100)}</output></label>`).join('')}</div>`;
    }
  };
  root.oninput = (ev) => {
    const r = ev.target.closest('input[type=range]'); if (!r) return;
    e[tab][r.dataset.k] = +r.value / 100; r.nextElementSibling.textContent = r.value; redraw();
  };
  root.onchange = (ev) => { if (ev.target.closest('input[type=range]')) commit(); };
  root.onclick = async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { haptic(); tab = b.dataset.tab; tabs(); panel(); return; }
    if (b.dataset.look) { haptic(); e.look = b.dataset.look; $$('.look', root).forEach((x) => x.classList.toggle('on', x === b)); redraw(); commit(); return; }
    if (b.dataset.frame) { haptic(); e.frame = b.dataset.frame; $$('.look', root).forEach((x) => x.classList.toggle('on', x === b)); redraw(); commit(); return; }
    if (b.dataset.undo != null && hi > 0) { haptic(); e = structuredClone(hist[--hi]); btns(); panel(); redraw(); return; }
    if (b.dataset.redo != null && hi < hist.length - 1) { haptic(); e = structuredClone(hist[++hi]); btns(); panel(); redraw(); return; }
    if (b.dataset.del != null) { haptic(); close(); if (fresh) toast('Foto verworfen'); return; }
    if (b.dataset.save != null) {
      haptic(); b.disabled = true; b.innerHTML = `<svg class="spin" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9"/></svg>Sichern`;
      await sleep(30);
      const out = render(img, e, document.createElement('canvas'));
      photo.final = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.92));
      photo.edit = e; photo.w = out.width; photo.h = out.height;
      await putPhoto(photo);
      close();
      toast('In HelpCam gesichert ✓ – in der Galerie kannst du es in Fotos sichern');
      if (fresh) { updateThumb(); cancelScan(); } else route();
    }
  };
  const close = () => { root.style.transition = 'opacity .25s'; root.style.opacity = '0'; setTimeout(() => root.remove(), 260); URL.revokeObjectURL(img.src); };
  tabs(); panel(); btns(); redraw();
}

/* ================= Ansicht: Galerie ================= */
let urls = [];
function freeUrls() { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; }
async function viewGallery() {
  const photos = await listPhotos();
  view.innerHTML = `<div class="page">
    <div class="ptop"><a class="ibtn pressable" href="#/kamera" aria-label="Zur Kamera">${I.back}</a><h1></h1><a class="ibtn pressable" href="#/kamera">${I.cam}</a></div>
    <div class="bigtitle">Galerie<small>${photos.length ? `${photos.length} Foto${photos.length > 1 ? 's' : ''} · nur auf diesem Gerät` : 'Noch leer'}</small></div>
    ${photos.length ? `<div class="gal">${photos.map((p) => { const u = URL.createObjectURL(p.final); urls.push(u); return `<a href="#/foto/${p.id}" style="background-image:url(${u})"></a>`; }).join('')}</div>`
    : `<div class="empty">${I.gallery}<b>Noch keine Fotos</b>Tippe in der Kamera auf ✦ und lass dir dein bestes Foto zeigen.<br><br><a class="btn y" href="#/kamera">${I.cam}Zur Kamera</a></div>`}
  </div>`;
}

/* ================= Ansicht: Foto ================= */
async function viewPhoto(id) {
  const p = await getPhoto(id);
  if (!p) { location.hash = '#/galerie'; return; }
  const fu = URL.createObjectURL(p.final); urls.push(fu);
  let su = null; if (p.scene) { su = URL.createObjectURL(p.scene); urls.push(su); }
  const b = p.box;
  view.innerHTML = `<div class="photo">
    <div class="ptop"><a class="ibtn pressable" href="#/galerie" aria-label="Zurück">${I.back}</a><h1>${fmtDate(p.date)}${p.source === 'ki' ? ' <small>· KI</small>' : ''}</h1>
      <button class="ibtn pressable" data-dl aria-label="In Fotos sichern">${I.save}</button><button class="ibtn pressable" data-rm aria-label="Löschen">${I.trash}</button></div>
    <div class="pager">
      ${su ? `<div class="pg"><div class="frame"><img src="${su}" alt="Was ich sehe"><span class="see">Was ich sehe</span>
        <div class="tbox" style="left:${b.x * 100}%;top:${b.y * 100}%;width:${b.w * 100}%;height:${b.h * 100}%"></div>
        <span class="take" style="left:${b.x * 100}%;top:${b.y * 100}%">was ich aufnehme</span></div></div>` : ''}
      <div class="pg"><div class="frame"><img src="${fu}" alt="Foto"></div></div>
    </div>
    ${su ? '<div class="dots"><i></i><i class="on"></i></div>' : ''}
    <div class="photo-info">${p.label ? `<b>● ${esc(p.label)}</b>${p.tip ? ' · ' + esc(p.tip) : ''}` : ''}</div>
    <div class="photo-bot">
      <button class="ab pressable" data-insta>${I.insta}Instagram</button>
      <button class="btn w pressable" data-edit>${I.edit}Bearbeiten</button>
      <button class="ab pressable" data-share>${I.share}Teilen</button>
    </div></div>`;
  const pager = $('.pager');
  if (su) {
    requestAnimationFrame(() => { pager.scrollLeft = pager.clientWidth; });
    pager.onscroll = () => { const i = Math.round(pager.scrollLeft / pager.clientWidth); $$('.dots i').forEach((d, k) => d.classList.toggle('on', k === i)); };
  }
  const file = () => new File([p.final], `HelpCam-${new Date(p.date).toISOString().slice(0, 10)}-${p.id}.jpg`, { type: 'image/jpeg' });
  const share = async (hint) => {
    haptic();
    const f = file();
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); } catch (err) { if (err.name !== 'AbortError') toast('Teilen hat nicht geklappt'); }
      return;
    }
    const a = document.createElement('a'); a.href = fu; a.download = f.name; a.click();
    if (hint) toast(hint);
  };
  $('.photo').onclick = async (ev) => {
    const t = ev.target.closest('button'); if (!t) return;
    if (t.dataset.dl != null) return share('Foto heruntergeladen');
    if (t.dataset.share != null) return share();
    if (t.dataset.insta != null) { toast('Wähle im Menü „Instagram“', 1800); return share(); }
    if (t.dataset.edit != null) { haptic(); return openEditor(p, false); }
    if (t.dataset.rm != null) {
      haptic();
      if (!confirm('Dieses Foto aus HelpCam löschen?')) return;
      await delPhoto(p.id); toast('Foto gelöscht'); location.hash = '#/galerie';
    }
  };
}

/* ================= Ansicht: Einstellungen ================= */
const ACCENTS = ['#ffd60a', '#ff9f0a', '#ff453a', '#ff375f', '#bf5af2', '#5e5ce6', '#0a84ff', '#64d2ff', '#30d158', '#ffffff'];
async function viewSettings() {
  const { CHANGELOG } = await import('./changelog.js');
  const ver = CHANGELOG[0];
  const n = (await listPhotos().catch(() => [])).length;
  const sw = (k) => `<label class="sw"><input type="checkbox" data-sw="${k}" ${settings[k] ? 'checked' : ''}><span></span></label>`;
  const row = (icon, t, meta, right = '', attrs = '') => `<div class="row" ${attrs}><span class="si">${icon}</span><div class="grow"><div class="t">${t}</div>${meta ? `<div class="meta">${meta}</div>` : ''}</div>${right}</div>`;
  const brow = (icon, t, meta, attr, cls = '') => `<button class="row pressable ${cls}" ${attr}><span class="si">${icon}</span><div class="grow"><div class="t">${t}</div>${meta ? `<div class="meta">${meta}</div>` : ''}</div><svg class="chev" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>`;
  view.innerHTML = `<div class="page">
    <div class="ptop"><a class="ibtn pressable" href="#/kamera" aria-label="Zur Kamera">${I.back}</a><h1></h1></div>
    <div class="bigtitle">Einstellungen<small>Kamera, Motivsuche & App</small></div>

    <div class="group"><h3>Kamera</h3><div class="card">
      ${row(I.gridI, 'Raster', 'Drittel-Linien im Sucher', sw('grid'))}
      ${row(I.level, 'Wasserwaage', 'Linie in der Mitte – gelb, wenn das Handy gerade ist', sw('level'))}
      ${(() => { const ci = JSON.parse(localStorage.getItem('helpcam.caminfo') || 'null'); return ci?.w ? row(I.info, 'Kamera-Auflösung', `${ci.w} × ${ci.h} (${(ci.w * ci.h / 1e6).toFixed(1).replace('.', ',')} MP)${ci.maxW > ci.w ? ` · max. ${ci.maxW} × ${ci.maxH}` : ''}${ci.zoom ? ` · echter Zoom bis ${Math.round(ci.zoom[1] * 10) / 10}×` : ' · nur digitaler Zoom'}`) : ''; })()}
      ${row(I.cam, 'Seitenverhältnis', '', '')}
      <div class="seg" data-seg="ratio">${Object.keys(RATIOS).map((r) => `<button class="${settings.ratio === r ? 'on' : ''}" data-v="${r}">${r}</button>`).join('')}</div>
    </div></div>

    <div class="group"><h3>Motivsuche</h3><div class="card">
      ${row(I.auto, 'Automatisch auslösen', 'Sobald das Bild eingerahmt ist, macht HelpCam das Foto', sw('autoShoot'))}
      ${row(I.ai, 'KI-Motivsuche (Claude)', settings.apiKey ? '<span style="color:var(--ok)">● aktiv</span> – mit deinem eigenen Key' : BUILTIN_KEY ? '<span style="color:var(--ok)">● aktiv</span> – schon eingebaut, nichts zu tun' : 'Optional – ohne Key sucht die eingebaute App-Suche', '')}
      <input class="field" type="password" autocomplete="off" placeholder="${BUILTIN_KEY ? 'Eigener Key (optional, sonst eingebauter)' : 'Anthropic-API-Key (sk-ant-…)'}" value="${esc(settings.apiKey)}" data-key>
    </div><div class="foot">Mit KI wird beim Scannen ein kleines Bild an Claude geschickt. Ohne KI läuft alles offline auf dem Gerät.</div></div>

    <div class="group"><h3>Allgemein</h3><div class="card">
      ${row(I.haptic, 'Haptisches Feedback', 'Leichtes Tippen beim Bedienen (iPhone ab iOS 18)', sw('haptics'))}
      ${row(I.palette, 'Akzentfarbe', '', '')}
      <div class="swatches">${ACCENTS.map((c) => `<button class="swatch ${settings.accent === c ? 'on' : ''}" style="--c:${c}" data-accent="${c}" aria-label="Farbe ${c}"></button>`).join('')}</div>
    </div></div>

    <div class="group"><h3>App</h3><div class="card">
      ${brow(I.star, 'Was ist neu', `Update ${ver.version} · ${esc(ver.title)}`, 'data-news')}
      ${brow(I.redo, 'Nach Updates suchen', 'Lädt die neueste Version der App', 'data-update')}
      ${brow(I.trash, 'Galerie leeren', `${n} Foto${n === 1 ? '' : 's'} auf diesem Gerät`, 'data-clear', 'danger')}
      ${row(I.info, 'HelpCam', `Version ${ver.version} vom ${new Date(ver.date + 'T12:00').toLocaleDateString('de-AT')} · Fotos bleiben nur auf deinem Gerät`)}
    </div></div>
  </div>`;
  const p = $('.page');
  p.onchange = (e) => {
    const s = e.target.closest('[data-sw]'); if (s) { haptic(); setSetting(s.dataset.sw, s.checked); return; }
    if (e.target.matches('[data-key]')) { setSetting('apiKey', e.target.value.trim()); toast(settings.apiKey ? 'KI-Motivsuche aktiv' : 'KI-Key entfernt'); viewSettings(); }
  };
  p.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.closest('[data-seg]')) { haptic(); setSetting('ratio', b.dataset.v); $$('button', b.parentNode).forEach((x) => x.classList.toggle('on', x === b)); return; }
    if (b.dataset.accent) { haptic(); setSetting('accent', b.dataset.accent); document.documentElement.style.setProperty('--accent', b.dataset.accent); $$('.swatch').forEach((x) => x.classList.toggle('on', x === b)); return; }
    if (b.dataset.news != null) { haptic(); return showWhatsNew(true); }
    if (b.dataset.update != null) {
      haptic(); toast('Suche nach Updates …');
      try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch {}
      setTimeout(() => toast('Du hast die neueste Version'), 1500); return;
    }
    if (b.dataset.clear != null) { haptic(); if (confirm('Alle Fotos aus HelpCam löschen? Fotos, die du schon in „Fotos“ gesichert hast, bleiben dort.')) { await clearPhotos(); toast('Galerie geleert'); viewSettings(); } }
  };
}

/* ================= „Was ist neu“ ================= */
const NEWS_KEY = 'helpcam.seenVersion';
const NI = { sparkle: I.spark.replace('<svg', '<svg style="fill:currentColor;stroke:none"'), camera: I.cam, frame: I.gridI, move: I.move, edit: I.edit, gallery: I.gallery, share: I.share, level: I.level, ai: I.ai, star: I.star };
async function showWhatsNew(force = false) {
  const { CHANGELOG, WELCOME } = await import('./changelog.js');
  const latest = CHANGELOG[0].version;
  const latestHash = String(JSON.stringify(CHANGELOG[0].items).split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7));
  const seen = +localStorage.getItem(NEWS_KEY) || 0;
  const changedLatest = seen === latest && localStorage.getItem(NEWS_KEY + '.hash') !== latestHash;
  const markSeen = () => { localStorage.setItem(NEWS_KEY, String(latest)); localStorage.setItem(NEWS_KEY + '.hash', latestHash); };
  if (!force && seen > latest) { markSeen(); return; }
  if (!force && seen === latest && !changedLatest) return;
  let title, sub, groups;
  if (!seen && !force) {
    title = WELCOME.title; sub = 'Deine Kamera, die dein bestes Foto findet';
    groups = [{ items: WELCOME.items }];
  } else {
    const news = force ? CHANGELOG.slice(0, 6) : changedLatest ? CHANGELOG.slice(0, 1) : CHANGELOG.filter((c) => c.version > seen);
    title = 'Was ist neu';
    sub = force ? 'Die letzten Updates' : news.length > 1 ? `${news.length} Updates seit deinem letzten Besuch` : news[0].title;
    const fmtD = (d) => new Date(d + 'T12:00').toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });
    groups = news.map((c) => ({ head: news.length > 1 || force ? `<span class="news-v">Update ${c.version}</span><span class="news-vt">${esc(c.title)}</span><span class="news-vd">${esc(fmtD(c.date))}</span>` : '', items: c.items }));
  }
  let n = 0; const stag = () => Math.min(n++, 10);
  const root = document.createElement('div');
  root.className = 'news-root';
  root.innerHTML = `<div class="news-bg"></div>
    <div class="news" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="news-glow"></div>
      <div class="news-badge">${I.spark}</div>
      <h2>${esc(title)}</h2><p class="news-sub">${esc(sub)}</p>
      <div class="news-list">${groups.map((g) => (g.head ? `<div class="news-head" style="--i:${stag()}">${g.head}</div>` : '') +
        g.items.map(([ic, h, txt]) => `<div class="news-item" style="--i:${stag()}"><span class="ico">${NI[ic] || NI.sparkle}</span><div><b>${esc(h)}</b><div class="meta">${esc(txt)}</div></div></div>`).join('')).join('')}</div>
      <button class="btn y" data-ok style="--i:${stag()}">Los geht’s</button>
    </div>`;
  document.body.appendChild(root);
  const close = () => { haptic(); markSeen(); root.classList.add('out'); setTimeout(() => root.remove(), 380); };
  $('[data-ok]', root).onclick = close;
  $('.news-bg', root).onclick = close;
}

/* ================= Router ================= */
async function route() {
  freeUrls();
  const path = (location.hash.slice(1) || '/kamera').split('?')[0];
  const parts = path.split('/').filter(Boolean);
  const page = parts[0] || 'kamera';
  if (page !== 'kamera') { cancelScan(); stopCamera(); }
  try {
    if (page === 'galerie') await viewGallery();
    else if (page === 'foto') await viewPhoto(parts[1]);
    else if (page === 'einstellungen') await viewSettings();
    else await viewCamera();
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="page"><div class="empty"><b>Hoppla</b>${esc(e.message)}<br><br><a class="btn y" href="#/kamera">Zur Kamera</a></div></div>`;
  }
}
addEventListener('hashchange', route);
// App im Hintergrund → Kamera aus (spart Akku), zurück → wieder an
document.addEventListener('visibilitychange', () => {
  const onCam = !location.hash || location.hash.startsWith('#/kamera') || location.hash === '#/';
  if (document.hidden) { cancelScan(); stopCamera(); } else if (onCam && !$('.ed')) route();
});

(function boot() {
  route();
  setTimeout(() => showWhatsNew().catch(() => {}), 600);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Neue Version installiert → einmal neu laden, damit sie sofort aktiv ist
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloaded && !$('.ed')) { reloaded = true; location.reload(); }
    });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();

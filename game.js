/* ==========================================================================
   KartParty - shared code for tv.html (host) and index.html (phone controller)

   1. FIREBASE CONFIG   <- paste your own config here
   2. Constants & helpers
   3. Net               Firebase sync (+ same-browser fallback for local tests)
   4. Sfx               Web Audio synthesised sounds
   5. Track             geometry, pads, slicks, item box positions
   6. Race              authoritative 60Hz simulation (no DOM access)
   7. Art & Renderer    canvas drawing
   8. TvApp             lobby, race HUD, podium
   9. PhoneApp          controller
   ========================================================================== */
'use strict';

/* ===================== 1. FIREBASE CONFIG ================================= */
// Firebase console -> Project settings -> Your apps -> Web app -> SDK config.
// `databaseURL` is required (create a Realtime Database first).
const firebaseConfig = {
  apiKey: 'AIzaSyAXR-PgMYeN-AwM8IU5rlPXx7Y94BXcs7U',
  authDomain: 'kartparty-cb028.firebaseapp.com',
  databaseURL: 'https://kartparty-cb028-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'kartparty-cb028',
  storageBucket: 'kartparty-cb028.firebasestorage.app',
  messagingSenderId: '988920144568',
  appId: '1:988920144568:web:3ca812857e929a12fa4a4d'
};

/* ===================== 2. CONSTANTS & HELPERS ============================= */
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';

const MAX_KARTS = 8;
const LAPS = 3;
const STEP = 1 / 60;

const COLORS = [
  { name: 'אדום', main: '#f0413a', dark: '#9c1d1c' },
  { name: 'כחול', main: '#2f7df6', dark: '#164598' },
  { name: 'צהוב', main: '#ffd02e', dark: '#b07f00' },
  { name: 'ירוק', main: '#27c469', dark: '#107a3d' },
  { name: 'כתום', main: '#ff8a1f', dark: '#a94c00' },
  { name: 'סגול', main: '#a35bf5', dark: '#5c269e' },
  { name: 'ורוד', main: '#ff74b8', dark: '#ad2f70' },
  { name: 'טורקיז', main: '#1fd0d6', dark: '#0b7d85' }
];

const shellSvg = (c, d) =>
  `<path d="M6 42C6 22 18 10 32 10s26 12 26 32z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/>
   <path d="M32 18l11 7v11l-11 5-11-5V25zM21 25l-9-1M43 25l9-1M21 36l-6 6M43 36l6 6M32 18v-7" fill="none" stroke="${d}" stroke-width="3.5" stroke-linejoin="round"/>
   <rect x="3" y="40" width="58" height="12" rx="6" fill="#fff6dc" stroke="#b9a77a" stroke-width="3"/>`;

const ITEMS = {
  turbo: {
    name: 'טורבו',
    svg: `<path d="M34 3c3 12 20 18 20 37 0 13-10 21-22 21S10 53 10 40c0-9 5-14 9-20 2 6 4 8 7 9 0-11 2-19 8-26z" fill="#ff5a1f" stroke="#a52b00" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M34 28c2 7 9 10 9 18 0 6-5 10-11 10s-11-4-11-10c0-5 3-7 5-10 2 3 3 4 4 4 0-5 1-8 4-12z" fill="#ffd53d"/>`
  },
  green: { name: 'פגז ירוק', svg: shellSvg('#2fc65b', '#0f6b2c') },
  red: { name: 'פגז מונחה', svg: shellSvg('#f0413a', '#8f1512') },
  banana: {
    name: 'בננה',
    svg: `<path d="M44 5l7 3-1 9c7 22-10 42-37 42-6 0-9-3-8-6 1-2 4-3 7-3 18-3 30-16 30-35z" fill="#ffdc3a" stroke="#a87a00" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M46 19c2 17-9 31-28 35" fill="none" stroke="#d9a90c" stroke-width="3" stroke-linecap="round"/><path d="M44 5l7 3-1 6-7-1z" fill="#6b4a12"/>`
  },
  oil: {
    name: 'שמן',
    svg: `<path d="M12 30C8 18 22 10 32 14c9-7 24 0 20 11 10 5 9 18-1 20-3 11-18 12-24 6C15 56 3 46 12 30z" fill="#17131f" stroke="#443a58" stroke-width="3"/>
          <path d="M20 29c3-7 9-9 15-8" fill="none" stroke="#7be0ff" stroke-width="4" stroke-linecap="round"/><path d="M40 43c4-1 6-4 6-7" fill="none" stroke="#ff8df0" stroke-width="4" stroke-linecap="round"/>`
  }
};
const iconSvg = id => ITEMS[id]
  ? `<svg viewBox="0 0 64 64" aria-hidden="true">${ITEMS[id].svg}</svg>` : '';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const wrapAngle = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12);

// Storage can throw in private mode; the game must still work without it.
const store = kind => ({
  get(k) { try { return window[kind].getItem(k); } catch { return null; } },
  set(k, v) { try { window[kind].setItem(k, v); } catch { /* ignore */ } }
});
const localStore = store('localStorage');
const tabStore = store('sessionStorage');

const loadScript = src => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = ok;
  s.onerror = () => fail(new Error('script failed: ' + src));
  document.head.appendChild(s);
});

function keepAwake() {
  const request = () => {
    if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {});
  };
  document.addEventListener('visibilitychange', request);
  request();
}

/* ===================== 3. NET ============================================= */
/* Database layout (every line is one small document):
     rooms/CODE/host          { online }
     rooms/CODE/state         { phase }
     rooms/CODE/players/PID   { name, color, online }
     rooms/CODE/inputs/PID    { steer, drift, brake, gas, useItem }   phone -> TV
     rooms/CODE/fb/PID        { item, rank, lap, ev, n, ... }         TV -> phone  */

const isFirebaseConfigured = () =>
  !!firebaseConfig.databaseURL && !JSON.stringify(firebaseConfig).includes('YOUR_');

class FirebaseNet {
  static async create() {
    await loadScript(FIREBASE_SDK + 'firebase-app-compat.js');
    await loadScript(FIREBASE_SDK + 'firebase-database-compat.js');
    if (!window.firebase.apps.length) window.firebase.initializeApp(firebaseConfig);
    return new FirebaseNet(window.firebase.database());
  }
  constructor(db) {
    this.db = db;
    this.local = false;
    this.connected = false;
    this.onError = () => {};
    this.connListeners = [];
    db.ref('.info/connected').on('value', s => {
      this.connected = s.val() === true;
      this.connListeners.forEach(f => f(this.connected));
    });
  }
  onConnection(cb) { this.connListeners.push(cb); cb(this.connected); }
  set(path, v) { return this.db.ref(path).set(v).catch(e => this.onError(e)); }
  remove(path) { return this.db.ref(path).remove().catch(e => this.onError(e)); }
  get(path) { return this.db.ref(path).get().then(s => s.val()); }
  watch(path, cb) {
    const ref = this.db.ref(path);
    const fn = s => cb(s.val());
    ref.on('value', fn, e => this.onError(e));
    return () => ref.off('value', fn);
  }
  watchChildren(path, cb) {
    const ref = this.db.ref(path);
    const err = e => this.onError(e);
    ref.on('child_added', s => cb(s.key, s.val()), err);
    ref.on('child_changed', s => cb(s.key, s.val()), err);
    ref.on('child_removed', s => cb(s.key, null), err);
  }
  /* Keeps `path` equal to makeDoc() while connected; the server flips `online`
     to false when the socket dies. A late server timeout of an OLD socket can
     mark us offline after we already reconnected, so we also self-heal. */
  presence(path, makeDoc) {
    let active = true;
    const write = () => {
      if (!active || !this.connected) return;
      this.db.ref(path + '/online').onDisconnect().set(false).catch(e => this.onError(e));
      this.set(path, makeDoc());
    };
    this.onConnection(c => c && write());
    const unwatch = this.watch(path, v => { if (!v || v.online !== true) write(); });
    return () => {
      active = false;
      unwatch();
      this.db.ref(path + '/online').onDisconnect().cancel().catch(() => {});
      return this.remove(path);
    };
  }
}

/* Used while firebaseConfig is still the placeholder: tabs of the SAME browser
   talk through localStorage, so the full phone flow can be tried on one PC. */
class LocalNet {
  constructor() {
    this.local = true;
    this.connected = true;
    this.onError = () => {};
    this.prefix = 'kartparty:';
    this.subs = [];
    window.addEventListener('storage', e => {
      if (!e.key || !e.key.startsWith(this.prefix)) return;
      this.notify(e.key.slice(this.prefix.length), e.newValue ? JSON.parse(e.newValue) : null);
    });
  }
  notify(path, v) { this.subs.slice().forEach(s => s(path, v)); }
  onConnection(cb) { cb(true); }
  async set(path, v) {
    localStorage.setItem(this.prefix + path, JSON.stringify(v));
    this.notify(path, v);
  }
  async remove(path) {
    for (const k of Object.keys(localStorage)) {
      const p = k.slice(this.prefix.length);
      if (k.startsWith(this.prefix) && (p === path || p.startsWith(path + '/'))) {
        localStorage.removeItem(k);
        this.notify(p, null);
      }
    }
  }
  read(path) { return JSON.parse(localStorage.getItem(this.prefix + path) || 'null'); }
  async get(path) { return this.read(path); }
  watch(path, cb) {
    const fn = (p, v) => { if (p === path) cb(v); };
    this.subs.push(fn);
    cb(this.read(path));
    return () => { this.subs = this.subs.filter(s => s !== fn); };
  }
  watchChildren(path, cb) {
    const base = path + '/';
    this.subs.push((p, v) => { if (p.startsWith(base)) cb(p.slice(base.length), v); });
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(this.prefix + base)) {
        const p = k.slice(this.prefix.length);
        cb(p.slice(base.length), this.read(p));
      }
    }
  }
  presence(path, makeDoc) {
    const off = () => this.set(path, { ...makeDoc(), online: false });
    const on = () => this.set(path, makeDoc());
    window.addEventListener('pagehide', off);
    window.addEventListener('pageshow', on);
    on();
    return () => {
      window.removeEventListener('pagehide', off);
      window.removeEventListener('pageshow', on);
      return this.remove(path);
    };
  }
}

const createNet = () => (isFirebaseConfigured() ? FirebaseNet.create() : Promise.resolve(new LocalNet()));

/* ===================== 4. SFX ============================================= */
class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.hum = null; }

  // Must be called from a user gesture at least once (browser autoplay rules).
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.02);
  }
  tone(freq, dur, { type = 'square', vol = 0.18, to = freq, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  noise(dur, { from = 1200, to = from, vol = 0.25, q = 1 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur);
  }
  startHum() {
    if (!this.ctx || this.hum) return;
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;
    const a = c.createOscillator(), b = c.createOscillator();
    a.type = 'sawtooth';
    b.type = 'square';
    a.connect(lp);
    b.connect(lp);
    lp.connect(g).connect(this.master);
    a.start();
    b.start();
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 5;
    f.frequency.value = 2600;
    const dg = c.createGain();
    dg.gain.value = 0;
    s.connect(f).connect(dg).connect(this.master);
    s.start();
    this.hum = { a, b, s, g, lp, dg, f };
  }
  setHum(speed, driftLevel) { // speed 0..1.4, driftLevel 0 (none) .. 3
    if (!this.hum) return;
    const t = this.ctx.currentTime, h = this.hum;
    const f = 46 + speed * 95;
    h.a.frequency.setTargetAtTime(f, t, 0.06);
    h.b.frequency.setTargetAtTime(f * 0.503, t, 0.06);
    h.lp.frequency.setTargetAtTime(260 + speed * 700, t, 0.08);
    h.g.gain.setTargetAtTime(0.07 + speed * 0.05, t, 0.08);
    h.dg.gain.setTargetAtTime(driftLevel ? 0.1 + driftLevel * 0.04 : 0, t, 0.03);
    h.f.frequency.setTargetAtTime(2000 + driftLevel * 900, t, 0.05);
  }
  stopHum() {
    if (!this.hum) return;
    const h = this.hum, t = this.ctx.currentTime;
    h.g.gain.setTargetAtTime(0, t, 0.1);
    h.dg.gain.setTargetAtTime(0, t, 0.05);
    [h.a, h.b, h.s].forEach(n => n.stop(t + 0.6));
    this.hum = null;
  }
  play(name) {
    switch (name) {
      case 'beep': this.tone(440, 0.22, { vol: 0.25 }); break;
      case 'go': this.tone(880, 0.6, { vol: 0.3 }); this.tone(1320, 0.6, { vol: 0.12 }); break;
      case 'join': this.tone(520, 0.1); this.tone(780, 0.16, { delay: 0.09 }); break;
      case 'pickup': [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.09, { type: 'triangle', vol: 0.22, delay: i * 0.06 })); break;
      case 'item': this.tone(1047, 0.1, { vol: 0.14 }); this.tone(1568, 0.2, { vol: 0.14, delay: 0.09 }); break;
      case 'boost': this.noise(0.55, { from: 500, to: 3500, vol: 0.4 }); this.tone(180, 0.5, { type: 'sawtooth', vol: 0.16, to: 620 }); break;
      case 'shell': this.tone(900, 0.22, { vol: 0.2, to: 240 }); this.noise(0.15, { from: 2500, to: 700 }); break;
      case 'drop': this.tone(500, 0.2, { type: 'sine', vol: 0.3, to: 170 }); break;
      case 'bounce': this.tone(700, 0.07, { type: 'triangle', vol: 0.2, to: 500 }); break;
      case 'bump': this.tone(130, 0.12, { type: 'triangle', vol: 0.35, to: 65 }); this.noise(0.07, { from: 700, vol: 0.2 }); break;
      case 'hit': this.noise(0.4, { from: 1800, to: 200, vol: 0.5 }); this.tone(640, 0.7, { type: 'sawtooth', vol: 0.18, to: 90 }); break;
      case 'lap': this.tone(784, 0.12); this.tone(1175, 0.22, { delay: 0.11 }); break;
      case 'finish': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.2, { vol: 0.2, delay: i * 0.12 })); break;
    }
  }
}

/* ===================== 5. TRACK =========================================== */
const WORLD_W = 3600, WORLD_H = 2440;
const ROAD = 105;   // half width of the asphalt
const WALL = 168;   // distance from the centre line to the tyre wall
const KART_R = 22;

function buildTrack() {
  // Closed Catmull-Rom loop. The first point is the start/finish line.
  const P = [
    [1500, 2060], [2100, 2060], [2700, 2050], [3180, 1920], [3360, 1540], [3230, 1150],
    [3310, 760], [3060, 440], [2620, 420], [2370, 730], [2450, 1130], [2280, 1500],
    [1880, 1540], [1640, 1220], [1640, 780], [1390, 460], [900, 400], [440, 580],
    [400, 940], [650, 1130], [930, 1250], [920, 1520], [560, 1590], [330, 1760], [440, 2010], [760, 2060], [1100, 2060]
  ];
  const n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i + n - 1) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let j = 0; j < 60; j++) {
      const t = j / 60, t2 = t * t, t3 = t2 * t;
      const f = k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
      raw.push([f(0), f(1)]);
    }
  }
  // Re-sample at equal arc length (about 10 units apart).
  const cum = [0];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[raw.length];
  const N = Math.round(length / 10), ds = length / N;
  const pts = [];
  for (let i = 0, k = 0; i < N; i++) {
    const s = i * ds;
    while (cum[k + 1] < s) k++;
    const a = raw[k], b = raw[(k + 1) % raw.length], t = (s - cum[k]) / (cum[k + 1] - cum[k]);
    pts.push({ x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), tx: 0, ty: 0 });
  }
  for (let i = 0; i < N; i++) {
    const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], l = Math.hypot(b.x - a.x, b.y - a.y);
    pts[i].tx = (b.x - a.x) / l;
    pts[i].ty = (b.y - a.y) / l;
  }
  const track = {
    pts, N, ds, length,
    at(i) { return pts[((i % N) + N) % N]; },
    // Nearest centre-line sample; `hint` limits the search to the neighbourhood.
    nearest(x, y, hint) {
      let best = 0, bd = Infinity;
      const from = hint == null ? 0 : hint - 25, to = hint == null ? N - 1 : hint + 25;
      for (let i = from; i <= to; i++) {
        const p = this.at(i), d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      return ((best % N) + N) % N;
    },
    // idx -> arc position `s`, signed lateral offset `lat` (+ = right of travel)
    locate(x, y, hint) {
      const idx = this.nearest(x, y, hint), p = pts[idx], rx = x - p.x, ry = y - p.y;
      return { idx, s: idx * ds + rx * p.tx + ry * p.ty, lat: -rx * p.ty + ry * p.tx };
    },
    place(s, lat) {
      const f = s / ds, i = Math.floor(f), a = this.at(i), b = this.at(i + 1), t = f - i;
      return {
        x: lerp(a.x, b.x, t) - a.ty * lat,
        y: lerp(a.y, b.y, t) + a.tx * lat,
        a: Math.atan2(a.ty, a.tx),
        idx: ((i % N) + N) % N
      };
    }
  };
  const L = length;
  track.pads = [[0.075, -45], [0.265, 40], [0.45, 0], [0.655, -40], [0.93, 45]]
    .map(([f, lat]) => ({ s: f * L, lat, ...track.place(f * L, lat) }));
  track.slicks = [[0.17, 45], [0.385, -48], [0.565, 42], [0.79, -35]]
    .map(([f, lat]) => ({ ...track.place(f * L, lat), r: 30 }));
  track.boxes = [0.12, 0.33, 0.52, 0.72, 0.87]
    .flatMap(f => [-66, -22, 22, 66].map(lat => track.place(f * L, lat)));
  return track;
}

/* ===================== 6. RACE (authoritative simulation) ================= */
const PHY = {
  maxSpeed: 400, accel: 380, brake: 900, reverse: 150,
  turn: 2.75, grip: 9, driftGrip: 3.2,
  boostMul: 1.42, grassMul: 0.5,
  driftMin: 170, miniTurbo: [0.65, 1.4], miniTurboTime: [0.65, 1.25]
};

class Race {
  /* entrants: [{ id, name, color, bot }]. onEvent(type, kart, data). */
  constructor(track, entrants, { onEvent = () => {}, demo = false } = {}) {
    this.track = track;
    this.emit = onEvent;
    this.demo = demo;
    this.time = 0;
    this.phase = demo ? 'race' : 'countdown';
    this.countdown = 3.6;
    this.lastCount = 4;
    this.finishers = 0;
    this.deadline = Infinity;
    this.endAt = Infinity;
    this.shells = [];
    this.hazards = [];
    this.boxes = track.boxes.map(b => ({ x: b.x, y: b.y, wait: 0, born: -1 }));
    this.karts = entrants.map((e, i) => this.makeKart(e, i));
    this.updateRanks();
  }

  makeKart(e, i) {
    const s = this.demo
      ? (i / 6) * this.track.length * 0.5
      : -70 - Math.floor(i / 2) * 85 - (i % 2) * 30;
    const p = this.track.place(s, i % 2 ? 48 : -48);
    return {
      id: e.id, name: e.name, color: e.color, bot: !!e.bot, offline: false,
      x: p.x, y: p.y, a: p.a, ox: p.x, oy: p.y, oa: p.a, vx: 0, vy: 0, vf: 0,
      idx: p.idx, s, lat: 0, prog: s, rank: i + 1, lap: 1, onGrass: false,
      input: { steer: 0, drift: false, brake: false, gas: true }, use: false,
      steer: 0, drift: 0, charge: 0, boost: 0, spin: 0, spinDur: 1, safe: 0, padWait: 0,
      item: null, roll: 0, finished: 0, stuck: 0, wrong: 0, bumpWait: 0,
      botLat: rand(-50, 50), botWait: 0, botUse: 0, perf: e.bot ? rand(0.9, 0.985) : 1
    };
  }

  isAuto(k) { return k.bot || k.offline || k.finished > 0; }
  driftLevel(k) { return !k.drift ? 0 : k.charge > PHY.miniTurbo[1] ? 3 : k.charge > PHY.miniTurbo[0] ? 2 : 1; }

  step(dt) {
    this.time += dt;
    for (const k of this.karts) { k.ox = k.x; k.oy = k.y; k.oa = k.a; }
    for (const s of this.shells) { s.ox = s.x; s.oy = s.y; }
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const c = Math.ceil(this.countdown);
      if (c < this.lastCount) {
        this.lastCount = c;
        if (c > 0) this.emit('count', null, c);
      }
      for (const k of this.karts) k.use = false;
      if (this.countdown > 0) return;
      this.phase = 'race';
      this.time = 0;
      this.emit('go');
    }
    for (const k of this.karts) {
      this.updateKart(k, dt);
      if (k.use) { k.use = false; this.useItem(k); }
    }
    this.collideKarts();
    for (const k of this.karts) this.updatePosition(k, dt);
    this.updateRanks();
    this.updateBoxes(dt);
    this.updateShells(dt);
    this.updateHazards(dt);
    if (this.phase === 'race' && !this.demo) this.checkEnd();
  }

  /* --- driving --- */
  updateKart(k, dt) {
    k.boost = Math.max(0, k.boost - dt);
    k.safe = Math.max(0, k.safe - dt);
    k.padWait = Math.max(0, k.padWait - dt);
    k.bumpWait = Math.max(0, k.bumpWait - dt);
    if (k.roll > 0) {
      k.roll -= dt;
      if (k.roll <= 0) { k.roll = 0; k.item = this.rollItem(k); this.emit('item', k); }
    }
    const auto = this.isAuto(k);
    const inp = auto ? this.think(k, dt) : k.input;

    if (k.spin > 0) {
      k.spin = Math.max(0, k.spin - dt);
      const f = Math.exp(-2.4 * dt);
      k.vx *= f;
      k.vy *= f;
      k.vf = k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a);
      k.steer = 0;
      return;
    }

    k.steer += (clamp(inp.steer, -1, 1) - k.steer) * Math.min(1, dt * 14);
    let fx = Math.cos(k.a), fy = Math.sin(k.a);
    let vf = k.vx * fx + k.vy * fy, vl = -k.vx * fy + k.vy * fx;

    // Engine. Karts that trail far behind get up to 6% extra to keep it a party.
    const boosting = k.boost > 0, slowed = k.onGrass && !boosting;
    const catchUp = 1 + 0.06 * clamp((this.leadProg - k.prog) / 2500, 0, 1);
    const max = PHY.maxSpeed * k.perf * catchUp * (boosting ? PHY.boostMul : 1) * (slowed ? PHY.grassMul : 1);
    if (inp.brake) {
      vf = vf > 0 ? Math.max(0, vf - PHY.brake * dt) - 1 : Math.max(-PHY.reverse, vf - 350 * dt);
    } else if (inp.gas || boosting) {
      if (vf < max) vf = Math.min(max, vf + (boosting ? 1300 : PHY.accel * (1 - 0.55 * Math.max(0, vf) / max)) * dt);
      else vf = Math.max(max, vf - (slowed ? 800 : 280) * dt);
    } else {
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), 220 * dt);
    }

    // Drift: hold to charge, release for a mini-turbo.
    if (!k.drift && inp.drift && Math.abs(inp.steer) > 0.3 && vf > PHY.driftMin) {
      k.drift = Math.sign(inp.steer);
      k.charge = 0;
    } else if (k.drift) {
      if (!inp.drift || vf < PHY.driftMin * 0.7) {
        const lvl = this.driftLevel(k);
        k.drift = 0;
        if (!inp.drift && lvl > 1) this.boost(k, PHY.miniTurboTime[lvl - 2], 'drift');
      } else {
        k.charge += dt * (k.steer * k.drift > 0.3 ? 1.15 : 0.8);
      }
    }

    // Steering. A little authority is kept at standstill so nobody gets stuck.
    const wx = vf * fx - vl * fy, wy = vf * fy + vl * fx;
    const authority = clamp(Math.abs(vf) / 130, 0.35, 1) * (vf < -5 ? -1 : 1);
    const rate = k.drift ? k.drift * (1.85 + 1.15 * k.steer * k.drift) : k.steer * PHY.turn * authority;
    k.a = wrapAngle(k.a + rate * dt);
    fx = Math.cos(k.a);
    fy = Math.sin(k.a);
    vf = wx * fx + wy * fy;
    vl = -wx * fy + wy * fx;
    // Tyres turn sideways motion into forward motion instead of just losing it.
    const before = Math.hypot(vf, vl);
    vl *= Math.exp(-(k.drift ? PHY.driftGrip : PHY.grip) * dt);
    vf += (before - Math.hypot(vf, vl)) * (k.drift ? 0.97 : 0.9) * (vf < 0 ? -1 : 1);
    k.vf = vf;
    k.vx = vf * fx - vl * fy;
    k.vy = vf * fy + vl * fx;
  }

  updatePosition(k, dt) {
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    let loc = this.track.locate(k.x, k.y, k.idx);
    const p = this.track.pts[loc.idx], limit = WALL - KART_R;

    if (Math.abs(loc.lat) > limit) {
      const side = Math.sign(loc.lat), nx = -p.ty * side, ny = p.tx * side;
      const over = Math.abs(loc.lat) - limit;
      k.x -= nx * over;
      k.y -= ny * over;
      loc.lat = limit * side;
      const vn = k.vx * nx + k.vy * ny;
      if (vn > 0) {
        const keep = 1 - Math.min(0.3, vn / 1000);
        k.vx = (k.vx - nx * vn * 1.45) * keep;
        k.vy = (k.vy - ny * vn * 1.45) * keep;
        if (vn > 200) k.drift = 0;
        if (vn > 110 && k.bumpWait <= 0) { k.bumpWait = 0.3; this.emit('wall', k); }
      }
      // Nudge the nose along the wall, in whichever direction it is closer to.
      let diff = wrapAngle(Math.atan2(p.ty, p.tx) - k.a);
      if (Math.abs(diff) > Math.PI / 2) diff = wrapAngle(diff + Math.PI);
      if (k.spin <= 0) k.a = wrapAngle(k.a + diff * Math.min(1, 3.5 * dt));
    }

    // Progress is cumulative along the track: driving backwards over the line
    // subtracts, so laps cannot be farmed or skipped.
    const L = this.track.length;
    let d = loc.s - (((k.prog % L) + L) % L);
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    k.prog += d;
    k.idx = loc.idx;
    k.s = loc.s;
    k.lat = loc.lat;
    k.onGrass = Math.abs(loc.lat) > ROAD + 4;
    const lap = Math.floor(k.prog / L) + 1;
    if (lap > k.lap && !k.finished) {
      k.lap = lap;
      if (!this.demo) {
        if (lap > LAPS) this.finish(k);
        else this.emit('lap', k, lap);
      }
    }

    if (k.padWait <= 0 && k.spin <= 0) {
      for (const pad of this.track.pads) {
        if (Math.abs(pad.x - k.x) < 90 && Math.abs(pad.y - k.y) < 90 &&
            Math.abs(pad.s - k.s) < 48 && Math.abs(pad.lat - k.lat) < 46) {
          k.padWait = 0.8;
          this.boost(k, 0.85, 'pad');
        }
      }
    }

    const facing = Math.cos(k.a) * p.tx + Math.sin(k.a) * p.ty;
    k.wrong = facing < -0.4 && k.vf > 40 ? k.wrong + dt : 0;
    const wantsToMove = this.isAuto(k) || (k.input.gas && !k.input.brake);
    k.stuck = wantsToMove && k.spin <= 0 && Math.hypot(k.vx, k.vy) < 30 ? k.stuck + dt : 0;
    if (k.stuck > 2.2) this.rescue(k);
  }

  rescue(k) {
    const p = this.track.place(k.s, clamp(k.lat, -50, 50));
    Object.assign(k, { x: p.x, y: p.y, ox: p.x, oy: p.y, a: p.a, oa: p.a, vx: 0, vy: 0, stuck: 0, drift: 0, safe: 1.5 });
  }

  collideKarts() {
    const ks = this.karts, R = KART_R * 2;
    for (let i = 0; i < ks.length; i++) {
      for (let j = i + 1; j < ks.length; j++) {
        const a = ks[i], b = ks[j];
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 0.01, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0;
        const push = (R - d) / 2;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const imp = rel * 0.85 + 25; // bouncy, with a minimum kick
        a.vx -= nx * imp; a.vy -= ny * imp;
        b.vx += nx * imp; b.vy += ny * imp;
        if (rel > 40 && a.bumpWait <= 0 && b.bumpWait <= 0) {
          a.bumpWait = b.bumpWait = 0.25;
          this.emit('bump', a, { other: b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
    }
  }

  boost(k, time, src) {
    k.boost = Math.max(k.boost, time);
    this.emit('boost', k, src);
  }

  hit(k, dur, src) {
    if (k.spin > 0 || k.safe > 0) return false;
    k.spin = k.spinDur = dur;
    k.safe = dur + 1.3;
    k.drift = 0;
    k.boost = 0;
    k.vx *= 0.45;
    k.vy *= 0.45;
    this.emit('hit', k, src);
    return true;
  }

  /* --- items --- */
  rollItem(k) {
    const n = this.karts.length, r = n > 1 ? (k.rank - 1) / (n - 1) : 0;
    const w = {
      turbo: 0.2 + 0.4 * r,
      green: 0.3,
      red: k.rank === 1 ? 0 : 0.15 + 0.3 * r,
      banana: 0.45 - 0.35 * r
    };
    let x = Math.random() * (w.turbo + w.green + w.red + w.banana);
    for (const id in w) if ((x -= w[id]) < 0) return id === 'banana' && Math.random() < 0.4 ? 'oil' : id;
    return 'green';
  }

  useItem(k) {
    if (!k.item || k.spin > 0 || this.phase !== 'race') return;
    const item = k.item, fx = Math.cos(k.a), fy = Math.sin(k.a);
    k.item = null;
    this.emit('use', k, item);
    if (item === 'turbo') {
      this.boost(k, 1.7, 'turbo');
    } else if (item === 'banana' || item === 'oil') {
      this.hazards.push({ type: item, x: k.x - fx * 50, y: k.y - fy * 50, owner: k, age: 0, r: 17, rot: rand(-0.5, 0.5) });
      if (this.hazards.length > 24) this.hazards.shift();
    } else {
      const speed = (item === 'red' ? 610 : 660) + Math.max(0, k.boost > 0 ? 100 : 0);
      const target = item === 'red'
        ? this.karts.filter(o => o !== k && !o.finished && o.prog > k.prog).sort((a, b) => a.prog - b.prog)[0] || null
        : null;
      const x = k.x + fx * 40, y = k.y + fy * 40;
      this.shells.push({ type: item, x, y, ox: x, oy: y, vx: fx * speed, vy: fy * speed, speed, owner: k, target, age: 0, bounces: 0, idx: k.idx });
    }
  }

  updateBoxes(dt) {
    for (const b of this.boxes) {
      if (b.wait > 0) {
        b.wait -= dt;
        if (b.wait <= 0) b.born = this.time;
        continue;
      }
      for (const k of this.karts) {
        if ((k.x - b.x) ** 2 + (k.y - b.y) ** 2 < 40 * 40) {
          b.wait = 4;
          if (!k.item && !k.roll && !k.finished) {
            k.roll = 1;
            k.botUse = rand(1.8, 4);
            this.emit('pickup', k, b);
          } else this.emit('smash', k, b);
          break;
        }
      }
    }
  }

  updateShells(dt) {
    for (const s of this.shells) {
      s.age += dt;
      if (s.type === 'red') {
        // Follow the road until close, then lock on to the kart ahead.
        const t = s.target;
        let aim = this.track.at(s.idx + 12);
        if (t && Math.hypot(t.x - s.x, t.y - s.y) < 230) aim = t;
        const cur = Math.atan2(s.vy, s.vx);
        const diff = wrapAngle(Math.atan2(aim.y - s.y, aim.x - s.x) - cur);
        const a = cur + clamp(diff, -7 * dt, 7 * dt);
        s.vx = Math.cos(a) * s.speed;
        s.vy = Math.sin(a) * s.speed;
        if (s.age > (t ? 10 : 5)) s.dead = true;
      } else if (s.age > 8 || s.bounces > 6) s.dead = true;

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const loc = this.track.locate(s.x, s.y, s.idx);
      s.idx = loc.idx;
      const limit = WALL - 13;
      if (Math.abs(loc.lat) > limit) {
        const p = this.track.pts[loc.idx], side = Math.sign(loc.lat);
        const nx = -p.ty * side, ny = p.tx * side, over = Math.abs(loc.lat) - limit;
        s.x -= nx * over;
        s.y -= ny * over;
        const vn = s.vx * nx + s.vy * ny;
        if (vn > 0) {
          s.vx -= 2 * vn * nx;
          s.vy -= 2 * vn * ny;
          s.bounces++;
          this.emit('bounce', null, s);
        }
      }
      for (const k of this.karts) {
        if (s.dead) break;
        if (k === s.owner && (s.type === 'red' || s.age < 0.5)) continue;
        if ((k.x - s.x) ** 2 + (k.y - s.y) ** 2 < 34 * 34) {
          this.hit(k, 1.2, s.type);
          s.dead = true;
        }
      }
      for (const h of this.hazards) {
        if (!s.dead && h.type === 'banana' && (h.x - s.x) ** 2 + (h.y - s.y) ** 2 < 30 * 30) h.dead = s.dead = true;
      }
      if (s.dead) this.emit('break', null, s);
    }
    this.shells = this.shells.filter(s => !s.dead);
  }

  updateHazards(dt) {
    for (const h of this.hazards) {
      h.age += dt;
      if (h.age > 45) h.dead = true;
      for (const k of this.karts) {
        if (h.dead || (k === h.owner && h.age < 0.7)) continue;
        if ((k.x - h.x) ** 2 + (k.y - h.y) ** 2 < (KART_R + h.r - 5) ** 2 && this.hit(k, 1.1, h.type)) h.dead = true;
      }
    }
    this.hazards = this.hazards.filter(h => !h.dead);
    for (const o of this.track.slicks) {
      for (const k of this.karts) {
        if ((k.x - o.x) ** 2 + (k.y - o.y) ** 2 < (o.r + 10) ** 2) this.hit(k, 0.7, 'slick');
      }
    }
  }

  /* --- ranking & finish --- */
  updateRanks() {
    this.order = this.karts.slice().sort((a, b) =>
      a.finished && b.finished ? a.finished - b.finished
        : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
    this.order.forEach((k, i) => { k.rank = i + 1; });
    this.leadProg = Math.max(...this.karts.map(k => k.prog));
  }

  finish(k) {
    k.finished = this.time;
    k.item = null;
    k.roll = 0;
    k.drift = 0;
    this.finishers++;
    if (this.deadline === Infinity) this.deadline = this.time + 45;
    this.emit('finish', k, this.finishers);
  }

  checkEnd() {
    const people = this.karts.filter(k => !k.bot && !k.offline);
    const waitFor = people.length ? people : this.karts;
    if (this.endAt === Infinity && (waitFor.every(k => k.finished) || this.time > this.deadline)) this.endAt = this.time + 2.5;
    if (this.time > this.endAt) {
      this.phase = 'over';
      this.results = this.order.slice();
      this.emit('end');
    }
  }

  /* --- computer driver (bots, disconnected phones, finished karts) --- */
  think(k, dt) {
    k.botWait -= dt;
    if (k.botWait <= 0) { k.botWait = rand(1.5, 3.5); k.botLat = rand(-60, 60); }
    let lat = k.botLat;
    const L = this.track.length;
    for (const h of this.hazards.concat(this.track.slicks)) {
      if (Math.abs(h.x - k.x) > 280 || Math.abs(h.y - k.y) > 280) continue;
      const loc = this.track.locate(h.x, h.y, k.idx), ahead = (loc.s - k.s + L) % L;
      if (ahead < 270 && Math.abs(loc.lat - lat) < 52) lat = loc.lat + (loc.lat > 0 ? -62 : 62);
    }
    const p = this.track.place(k.s + 100 + Math.max(0, k.vf) * 0.3, clamp(lat, -80, 80));
    const diff = wrapAngle(Math.atan2(p.y - k.y, p.x - k.x) - k.a);
    if (k.item && !k.finished) {
      k.botUse -= dt;
      if (k.botUse <= 0) k.use = true;
    }
    return { steer: clamp(diff * 3.2, -1, 1), drift: false, gas: true, brake: Math.abs(diff) > 1.1 && k.vf > 240 };
  }
}

/* ===================== 7. ART & RENDERER ================================== */
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function kartBody(c) {
  c.beginPath();
  c.moveTo(-25, -12);
  c.lineTo(4, -13);
  c.quadraticCurveTo(24, -11, 29, -6);
  c.quadraticCurveTo(32, 0, 29, 6);
  c.quadraticCurveTo(24, 11, 4, 13);
  c.lineTo(-25, 12);
  c.quadraticCurveTo(-29, 0, -25, -12);
  c.closePath();
}

/* Stacks rotated layers at increasing height -> chunky 2.5D look. */
function drawKart(c, colorIdx, angle, steer = 0, S = 1) {
  const col = COLORS[colorIdx] || COLORS[0];
  const layer = (h, fn) => {
    c.save();
    c.translate(0, -h * S);
    c.rotate(angle);
    c.scale(S, S);
    fn();
    c.restore();
  };
  c.save();
  c.translate(5 * S, 8 * S);
  c.rotate(angle);
  c.scale(S, S);
  c.fillStyle = 'rgba(10,14,30,.32)';
  roundRect(c, -29, -20, 60, 40, 12);
  c.fill();
  c.restore();

  const wheels = fill => {
    c.fillStyle = fill;
    for (const [x, y, w, front] of [[-17, -17, 9, 0], [-17, 17, 9, 0], [16, -15, 7, 1], [16, 15, 7, 1]]) {
      c.save();
      c.translate(x, y);
      if (front) c.rotate(steer * 0.45);
      roundRect(c, -8, -w / 2, 16, w, 3);
      c.fill();
      c.restore();
    }
  };
  layer(0, () => wheels('#0d0e16'));
  layer(4, () => wheels('#2b2e3e'));
  c.fillStyle = col.dark;
  for (let h = 3; h < 8; h += 1.5) layer(h, () => { c.fillStyle = col.dark; kartBody(c); c.fill(); });
  layer(8, () => {
    c.fillStyle = col.main;
    kartBody(c);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)';
    c.fillRect(9, -3, 19, 6);
    c.fillStyle = '#1b1d2a';
    c.beginPath();
    c.ellipse(-7, 0, 13, 9, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#8d93a8';
    c.fillRect(-29, -8, 6, 5);
    c.fillRect(-29, 3, 6, 5);
  });
  layer(12, () => { c.fillStyle = col.dark; c.beginPath(); c.arc(-7, 0, 9, 0, TAU); c.fill(); });
  layer(17, () => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(-7, 0, 9.5, 0, TAU);
    c.fill();
    c.fillStyle = col.main;
    c.beginPath();
    c.arc(-7, 0, 9.5, 0.75, TAU - 0.75);
    c.fill();
    c.strokeStyle = '#141624';
    c.lineWidth = 4.5;
    c.beginPath();
    c.arc(-7, 0, 7.2, -0.75, 0.75);
    c.stroke();
  });
}

function kartThumb(canvas, colorIdx, angle = -0.55) {
  const w = canvas.width, h = canvas.height, c = canvas.getContext('2d');
  canvas.oncontextrestored = () => kartThumb(canvas, colorIdx, angle);
  c.clearRect(0, 0, w, h);
  c.save();
  c.translate(w / 2, h * 0.58);
  drawKart(c, colorIdx, angle, 0, Math.min(w / 82, h / 66));
  c.restore();
}

const itemImages = {};
function loadItemImages() {
  for (const id in ITEMS) {
    const img = new Image();
    img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${ITEMS[id].svg}</svg>`);
    itemImages[id] = img;
  }
}

/* The static scenery is painted once to an off-screen canvas. */
function paintTrack(track) {
  const S = 4096 / WORLD_W; // stays within common 4096px texture limits
  const cv = document.createElement('canvas');
  cv.width = Math.round(WORLD_W * S);
  cv.height = Math.round(WORLD_H * S);
  const c = cv.getContext('2d');
  // Half-size copy for the zoomed-out camera: sharper and far cheaper than
  // asking the browser for high-quality downscaling on every frame.
  const half = document.createElement('canvas');
  half.width = cv.width >> 1;
  half.height = cv.height >> 1;
  const paint = () => {
    paintScenery(c, track, S);
    const h = half.getContext('2d');
    h.imageSmoothingQuality = 'high';
    h.drawImage(cv, 0, 0, half.width, half.height);
  };
  paint();
  // The browser may wipe canvases (GPU reset, TV waking from sleep): paint again.
  cv.oncontextrestored = half.oncontextrestored = paint;
  return { canvas: cv, half, scale: S };
}

function paintScenery(c, track, S) {
  c.setTransform(S, 0, 0, S, 0, 0);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  c.fillStyle = '#4fae4b';
  c.fillRect(0, 0, WORLD_W, WORLD_H);
  c.fillStyle = 'rgba(255,255,255,.045)';
  for (let x = 0; x < WORLD_W; x += 240) c.fillRect(x, 0, 120, WORLD_H);

  const center = new Path2D();
  track.pts.forEach((p, i) => (i ? center.lineTo(p.x, p.y) : center.moveTo(p.x, p.y)));
  center.closePath();
  const stroke = (w, style, dash) => {
    c.setLineDash(dash || []);
    c.lineWidth = w;
    c.strokeStyle = style;
    c.stroke(center);
  };
  const distToRoad = (x, y) => {
    const p = track.pts[track.nearest(x, y)];
    return Math.hypot(p.x - x, p.y - y);
  };
  c.lineJoin = 'round';

  // Pond, placed wherever there is enough room inside the infield.
  for (const [x, y, rx, ry] of [[2850, 1240, 170, 210], [1230, 1790, 180, 66], [1120, 830, 230, 120]]) {
    const blob = (k, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx * k, ry * k, 0.25, 0, TAU); c.fill(); };
    if (distToRoad(x, y) < WALL + Math.min(rx, ry)) continue;
    blob(1.1, '#e8d591');
    blob(1, '#2f9fd8');
    blob(0.72, '#4db9ea');
  }
  const inPond = (x, y) => [[2850, 1240, 230], [1230, 1790, 220], [1120, 830, 290]].some(q => Math.hypot(q[0] - x, q[1] - y) < q[2]);

  // Flowers and grass tufts
  for (let i = 0; i < 900; i++) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H;
    c.fillStyle = ['#3f9a3e', '#3f9a3e', '#6cc65e', '#fff3b0', '#ffb3d1'][Math.floor(rnd() * 5)];
    c.beginPath();
    c.arc(x, y, 2 + rnd() * 4, 0, TAU);
    c.fill();
  }

  // Tyre wall (raised), grass verge, kerbs, asphalt. Wide strokes of the centre
  // line are exactly "all points within distance d", the same test physics uses.
  c.save();
  c.translate(8, 12);
  stroke((WALL + 14) * 2, 'rgba(15,40,20,.35)');
  c.restore();
  stroke((WALL + 14) * 2, '#23253a');
  c.save();
  c.translate(0, -7);
  stroke((WALL + 14) * 2, '#f7f3e8');
  stroke((WALL + 14) * 2, '#2f7df6', [60, 60]);
  c.restore();
  stroke(WALL * 2, '#23253a');
  stroke(WALL * 2 - 6, '#6cc257');
  stroke((ROAD + 11) * 2, '#fff');
  stroke((ROAD + 11) * 2, '#e8362f', [34, 34]);
  stroke(ROAD * 2, '#4a4d63');
  stroke(ROAD * 2 - 26, '#52556d');
  stroke(5, 'rgba(255,255,255,.4)', [38, 46]);
  c.setLineDash([]);
  for (let i = 0; i < 2600; i++) {
    const p = track.place(rnd() * track.length, (rnd() * 2 - 1) * (ROAD - 6));
    c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)';
    c.fillRect(p.x, p.y, 4 + rnd() * 6, 3 + rnd() * 3);
  }

  // Start / finish
  const at = (s, lat, fn) => {
    const p = track.place(s, lat);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.a);
    fn();
    c.restore();
  };
  at(0, 0, () => {
    const q = ROAD / 7;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 14; j++) {
      c.fillStyle = (i + j) % 2 ? '#fff' : '#16182a';
      c.fillRect((i - 2) * q, -ROAD + j * q, q, q);
    }
  });
  c.strokeStyle = 'rgba(255,255,255,.75)';
  c.lineWidth = 5;
  for (let i = 0; i < MAX_KARTS; i++) {
    at(-70 - Math.floor(i / 2) * 85 - (i % 2) * 30, i % 2 ? 48 : -48, () => {
      c.beginPath();
      c.moveTo(12, -26); c.lineTo(36, -26); c.lineTo(36, 26); c.lineTo(12, 26);
      c.stroke();
    });
  }
  // Direction arrows
  c.fillStyle = 'rgba(255,255,255,.22)';
  for (let f = 0.035; f < 1; f += 0.083) {
    at(f * track.length, 0, () => {
      c.beginPath();
      c.moveTo(34, 0); c.lineTo(-6, -30); c.lineTo(-6, -11); c.lineTo(-40, -11);
      c.lineTo(-40, 11); c.lineTo(-6, 11); c.lineTo(-6, 30);
      c.closePath();
      c.fill();
    });
  }
  for (const o of track.slicks) {
    c.save();
    c.translate(o.x, o.y);
    c.rotate(o.a);
    c.fillStyle = '#15121d';
    c.beginPath();
    c.ellipse(0, 0, 42, 30, 0, 0, TAU);
    c.ellipse(30, 14, 16, 12, 0, 0, TAU);
    c.ellipse(-32, -13, 14, 10, 0, 0, TAU);
    c.fill();
    c.lineWidth = 5;
    c.lineCap = 'round';
    [['#7be0ff', 24, 3.4, 4.6], ['#ff8df0', 17, 3.5, 4.7], ['#ffe27a', 22, 0.4, 1.2]].forEach(([s, r, a, b]) => {
      c.strokeStyle = s;
      c.globalAlpha = 0.55;
      c.beginPath();
      c.ellipse(0, 0, r * 1.3, r * 0.9, 0, a, b);
      c.stroke();
    });
    c.restore();
  }

  // Trees, back to front
  const trees = [];
  for (let i = 0; i < 1500 && trees.length < 170; i++) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H, r = 26 + rnd() * 24;
    if (distToRoad(x, y) > WALL + r + 34 && !inPond(x, y) && trees.every(t => Math.hypot(t.x - x, t.y - y) > (t.r + r) * 0.8)) {
      trees.push({ x, y, r, hue: rnd() });
    }
  }
  trees.sort((a, b) => a.y - b.y);
  for (const t of trees) {
    const cols = t.hue > 0.86 ? ['#c2557f', '#e57fa5', '#ffb0cb'] : t.hue > 0.4 ? ['#1f7a3a', '#2f9a4a', '#52b85f'] : ['#2b6f45', '#3c8f57', '#63ad6e'];
    c.fillStyle = 'rgba(15,50,20,.3)';
    c.beginPath();
    c.ellipse(t.x + t.r * 0.45, t.y + t.r * 0.45, t.r * 1.05, t.r * 0.8, 0.5, 0, TAU);
    c.fill();
    c.fillStyle = '#6b4a2d';
    c.fillRect(t.x - 5, t.y - 4, 10, t.r * 0.8);
    cols.forEach((f, i) => {
      c.fillStyle = f;
      c.beginPath();
      c.arc(t.x - i * t.r * 0.1, t.y - 8 - i * t.r * 0.24, t.r * (1 - i * 0.27), 0, TAU);
      c.fill();
    });
  }
}

class Renderer {
  constructor(canvas, track) {
    this.cv = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.track = track;
    this.bg = paintTrack(track);
    this.parts = [];
    this.skids = [];
    this.cam = { x: WORLD_W / 2, y: WORLD_H / 2, z: 0.4 };
    this.hudFraction = 0; // share of the width covered by the leaderboard (right)
    this.t = 0;
    this.quality = 1;
    this.frameAvg = 1 / 60;
    this.slowFor = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const q = Math.min(devicePixelRatio || 1, 2, Math.max(1, 1920 / w)) * this.quality;
    if (this.q) this.cam.z *= q / this.q;
    this.q = q;
    this.cv.width = Math.round(w * q);
    this.cv.height = Math.round(h * q);
  }
  // Slow screens (smart TVs): lower the resolution until the frame rate holds.
  adapt(dt) {
    if (dt <= 0 || dt > 0.25 || document.hidden || this.quality <= 0.5) return;
    this.frameAvg = lerp(this.frameAvg, dt, 0.05);
    this.slowFor = this.frameAvg > 1 / 42 ? this.slowFor + dt : 0;
    if (this.slowFor > 1.5) {
      this.quality = Math.max(0.5, this.quality * 0.8);
      this.frameAvg = 1 / 60;
      this.slowFor = 0;
      this.resize();
    }
  }
  clear() { this.parts.length = 0; this.skids.length = 0; }

  camTarget(race, a) {
    const vw = this.cv.width * (1 - this.hudFraction), vh = this.cv.height;
    const fit = Math.min(vw / WORLD_W, vh / WORLD_H);
    if (race.demo) return { x: WORLD_W / 2, y: WORLD_H / 2, z: Math.max(this.cv.width / WORLD_W, vh / WORLD_H) * 1.02, vw };
    let ks = race.karts.filter(k => !k.finished);
    if (!ks.length) ks = race.karts;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const k of ks) {
      const x = lerp(k.ox, k.x, a), y = lerp(k.oy, k.y, a);
      x0 = Math.min(x0, x, x + k.vx * 0.35); x1 = Math.max(x1, x, x + k.vx * 0.35);
      y0 = Math.min(y0, y, y + k.vy * 0.35); y1 = Math.max(y1, y, y + k.vy * 0.35);
    }
    const pad = 250;
    const z = clamp(Math.min(vw / (x1 - x0 + pad * 2), vh / (y1 - y0 + pad * 2)), fit, 1.15 * this.q);
    const hw = vw / 2 / z, hh = vh / 2 / z;
    return {
      x: hw * 2 >= WORLD_W ? WORLD_W / 2 : clamp((x0 + x1) / 2, hw, WORLD_W - hw),
      y: hh * 2 >= WORLD_H ? WORLD_H / 2 : clamp((y0 + y1) / 2, hh, WORLD_H - hh),
      z, vw
    };
  }
  snap(race) { const t = this.camTarget(race, 1); Object.assign(this.cam, { x: t.x, y: t.y, z: t.z }); }

  spawn(p) {
    if (this.parts.length > 500) this.parts.shift();
    this.parts.push(Object.assign({ vx: 0, vy: 0, life: 0.5, age: 0, r: 5, grow: 0, color: '#fff' }, p));
  }
  burst(x, y, n, colors, speed = 220, r = 6) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), v = rand(0.3, 1) * speed;
      this.spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.7), r: rand(0.5, 1) * r, grow: -6, color: colors[i % colors.length] });
    }
  }
  onEvent(type, k, d) {
    if (type === 'hit') this.burst(k.x, k.y, 22, ['#fff', '#ffd23f', '#ff7b2e'], 300, 8);
    else if (type === 'bump') this.burst(d.x, d.y, 8, ['#fff', '#ffe58a'], 180, 4);
    else if (type === 'wall') this.burst(k.x, k.y, 7, ['#fff', '#c9cede'], 150, 4);
    else if (type === 'pickup' || type === 'smash') this.burst(d.x, d.y, 16, ['#ffd23f', '#5ce1ff', '#ff74b8', '#fff'], 260, 7);
    else if (type === 'break') this.burst(d.x, d.y, 14, [d.type === 'red' ? '#f0413a' : '#2fc65b', '#fff6dc'], 240, 7);
    else if (type === 'finish') this.burst(k.x, k.y, 50, COLORS.map(c => c.main), 420, 8);
  }

  // Per-frame exhaust: flames, drift sparks, grass dust, skid marks.
  trail(race, dt) {
    for (const k of race.karts) {
      const fx = Math.cos(k.a), fy = Math.sin(k.a);
      const bx = k.x - fx * 28, by = k.y - fy * 28;
      if (k.boost > 0) {
        for (let i = 0; i < 2; i++) {
          this.spawn({ x: bx + rand(-6, 6), y: by - 6 + rand(-6, 6), vx: k.vx * 0.3 - fx * rand(60, 200), vy: k.vy * 0.3 - fy * rand(60, 200), life: rand(0.15, 0.38), r: rand(7, 13), grow: -22, color: ['#fff2a8', '#ffc22e', '#ff7a1a', '#f0413a'][Math.floor(rand(0, 4))] });
        }
      }
      const lvl = race.driftLevel(k);
      if (lvl) {
        const col = [null, ['#fff', '#d7dcec'], ['#4fc3ff', '#d2f1ff'], ['#ff9a2e', '#ffe27a']][lvl];
        for (const side of [-15, 15]) {
          const wx = k.x - fx * 18 - fy * side, wy = k.y - fy * 18 + fx * side;
          if (Math.random() < 0.7) this.spawn({ x: wx, y: wy, vx: -fx * 90 + rand(-90, 90), vy: -fy * 90 + rand(-90, 90), life: rand(0.12, 0.32), r: lvl > 1 ? rand(3, 6) : rand(2, 4), grow: -8, color: col[Math.random() < 0.6 ? 0 : 1] });
          const last = side < 0 ? 'skidA' : 'skidB';
          if (k[last]) this.skids.push({ x0: k[last].x, y0: k[last].y, x1: wx, y1: wy, age: 0 });
          k[last] = { x: wx, y: wy };
        }
      } else k.skidA = k.skidB = null;
      if (k.onGrass && Math.abs(k.vf) > 60 && Math.random() < 0.4) {
        this.spawn({ x: bx, y: by, vx: rand(-40, 40), vy: rand(-40, 40), life: 0.5, r: 5, grow: 12, color: 'rgba(120,96,60,.55)' });
      }
    }
    for (const s of race.shells) {
      if (Math.random() < 0.5) this.spawn({ x: s.x, y: s.y, life: 0.3, r: 7, grow: -14, color: s.type === 'red' ? '#ff9b94' : '#a5f5b8' });
    }
    for (const p of this.parts) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r = Math.max(0, p.r + p.grow * dt);
    }
    this.parts = this.parts.filter(p => p.age < p.life);
    for (const s of this.skids) s.age += dt;
    this.skids = this.skids.filter(s => s.age < 4).slice(-500);
  }

  draw(race, alpha, dt) {
    const c = this.c, cam = this.cam;
    this.t += dt;
    this.trail(race, dt);
    const T = this.camTarget(race, alpha);
    const kp = 1 - Math.exp(-3.2 * dt), kz = 1 - Math.exp(-(T.z < cam.z ? 3.5 : 1.6) * dt);
    cam.x = lerp(cam.x, T.x, kp);
    cam.y = lerp(cam.y, T.y, kp);
    cam.z = lerp(cam.z, T.z, kz);
    // While zooming, never show past the edge of the world.
    const hw = T.vw / 2 / cam.z, hh = this.cv.height / 2 / cam.z;
    if (!race.demo && hw * 2 < WORLD_W) cam.x = clamp(cam.x, hw, WORLD_W - hw);
    if (!race.demo && hh * 2 < WORLD_H) cam.y = clamp(cam.y, hh, WORLD_H - hh);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#4fae4b';
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    // The free area is on the left; the leaderboard covers the right edge.
    c.setTransform(cam.z, 0, 0, cam.z, T.vw / 2 - cam.x * cam.z, this.cv.height / 2 - cam.y * cam.z);
    c.drawImage(cam.z < this.bg.scale * 0.55 ? this.bg.half : this.bg.canvas, 0, 0, WORLD_W, WORLD_H);

    this.drawPads();
    c.lineWidth = 7;
    c.lineCap = 'round';
    for (const s of this.skids) {
      c.strokeStyle = `rgba(20,20,32,${0.4 * (1 - s.age / 4)})`;
      c.beginPath();
      c.moveTo(s.x0, s.y0);
      c.lineTo(s.x1, s.y1);
      c.stroke();
    }
    // Far-out camera: enlarge karts and items a bit so they stay readable.
    const zoom = cam.z / this.q, S = clamp(0.72 / zoom, 1, 1.45);
    for (const h of race.hazards) {
      const s = 46 * S * Math.min(1, h.age * 6 + 0.3);
      c.save();
      c.translate(h.x, h.y);
      c.rotate(h.rot);
      c.drawImage(itemImages[h.type], -s / 2, -s / 2, s, s);
      c.restore();
    }
    this.drawBoxes(race, S);
    for (const s of race.shells) {
      const x = lerp(s.ox, s.x, alpha), y = lerp(s.oy, s.y, alpha), z = 42 * S;
      c.fillStyle = 'rgba(10,14,30,.3)';
      c.beginPath();
      c.ellipse(x + 3, y + 12, z * 0.42, z * 0.22, 0, 0, TAU);
      c.fill();
      c.save();
      c.translate(x, y - 4);
      c.rotate(Math.sin(this.t * 24) * 0.3);
      c.drawImage(itemImages[s.type], -z / 2, -z / 2, z, z);
      c.restore();
    }
    const ks = race.karts.slice().sort((a, b) => a.y - b.y);
    for (const k of ks) {
      const x = lerp(k.ox, k.x, alpha), y = lerp(k.oy, k.y, alpha);
      let a = k.oa + wrapAngle(k.a - k.oa) * alpha + k.drift * 0.32;
      if (k.spin > 0) a += (1 - k.spin / k.spinDur) * TAU * (k.spinDur > 1 ? 3 : 2);
      c.save();
      c.translate(x, y);
      if (k.safe > 0 && k.spin <= 0 && Math.sin(this.t * 30) > 0.2) c.globalAlpha = 0.5;
      drawKart(c, k.color, a, k.steer, S);
      c.restore();
    }
    for (const p of this.parts) {
      c.globalAlpha = 1 - p.age / p.life;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.r * S, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    if (!race.demo) this.drawLabels(ks, alpha, S);
  }

  drawPads() {
    const c = this.c;
    for (const p of this.track.pads) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.a);
      c.fillStyle = '#ff7a1a';
      roundRect(c, -48, -36, 96, 72, 10);
      c.fill();
      c.clip();
      c.fillStyle = '#ffe04a';
      const off = (this.t * 70) % 34;
      for (let x = -90; x < 60; x += 34) {
        c.beginPath();
        c.moveTo(x + off, -36); c.lineTo(x + off + 15, -36); c.lineTo(x + off + 37, 0);
        c.lineTo(x + off + 15, 36); c.lineTo(x + off, 36); c.lineTo(x + off + 22, 0);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
  }

  drawBoxes(race, S) {
    const c = this.c;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 27px Rubik, Arial, sans-serif';
    race.boxes.forEach((b, i) => {
      if (b.wait > 0) return;
      const grow = b.born < 0 ? 1 : clamp((race.time - b.born) * 4, 0, 1);
      const hop = Math.sin(this.t * 3 + i) * 4;
      c.fillStyle = 'rgba(10,14,30,.3)';
      c.beginPath();
      c.ellipse(b.x + 4, b.y + 14, 19 * S * grow, 9 * S * grow, 0, 0, TAU);
      c.fill();
      c.save();
      c.translate(b.x, b.y - 8 + hop);
      c.scale(S * grow, S * grow);
      c.rotate(Math.sin(this.t * 2 + i) * 0.16);
      c.fillStyle = `hsl(${(this.t * 70 + i * 40) % 360} 85% 42%)`;
      roundRect(c, -18, -13, 36, 36, 7);
      c.fill();
      c.fillStyle = `hsl(${(this.t * 70 + i * 40) % 360} 90% 62%)`;
      roundRect(c, -18, -19, 36, 36, 7);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.9)';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = '#fff';
      c.fillText('?', 0, 1);
      c.restore();
    });
  }

  drawLabels(ks, alpha, S) {
    const c = this.c, u = this.q / this.cam.z; // u = one CSS pixel in world units
    const size = Math.max(15, innerHeight / 52) * u;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.font = `700 ${size}px Rubik, Arial, sans-serif`;
    for (const k of ks) {
      const x = lerp(k.ox, k.x, alpha), y = lerp(k.oy, k.y, alpha) - 38 * S - size * 0.6;
      const w = c.measureText(k.name).width + size * 0.9;
      c.fillStyle = 'rgba(18,20,38,.78)';
      roundRect(c, x - w / 2, y - size * 0.7, w, size * 1.4, size * 0.4);
      c.fill();
      c.fillStyle = COLORS[k.color].main;
      c.fillRect(x - w / 2 + size * 0.4, y + size * 0.52, w - size * 0.8, size * 0.13);
      c.fillStyle = '#fff';
      c.fillText(k.name, x, y);
      if (k.wrong > 0.6 && !this.auto(k)) {
        c.fillStyle = '#ffd23f';
        c.fillText('כיוון הפוך!', x, y - size * 1.5);
      } else if (k.item) {
        const s = size * 1.9;
        c.drawImage(itemImages[k.item], x - s / 2, y - size * 0.8 - s, s, s);
      }
    }
  }
  auto(k) { return k.bot || k.offline || k.finished; }
}

/* ===================== 8. TV APP ========================================== */
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I mix-ups
const BOT_NAMES = ['בורג', 'צמיגי', 'טורבינה', 'בלמס', 'ניטרו', 'גלגלון', 'פנצ׳ר', 'קפיץ'];
const RANK_HE = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני'];
const fmtTime = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

class TvApp {
  constructor() {
    this.track = buildTrack();
    this.sfx = new Sfx();
    this.players = new Map();  // phones: pid -> player
    this.inputs = new Map();   // latest raw input docs
    this.keyboard = false;
    this.bots = 0;
    this.keys = {};
    this.phase = 'lobby';
    this.net = null;
    this.room = '----';
    loadItemImages();
    this.view = new Renderer($('game'), this.track);
    this.bindUi();
    this.showLobby();
    this.acc = 0;
    this.last = performance.now();
    this.hudAt = 0;
    requestAnimationFrame(t => this.frame(t));
    keepAwake();
    this.connect();
  }

  /* --- networking --- */
  async connect() {
    try {
      this.net = await createNet();
    } catch (e) {
      console.error(e);
      this.notice('לא הצלחנו לטעון את Firebase. בדקו את החיבור לאינטרנט ורעננו. מצב מקלדת עובד גם בלי רשת.');
      return;
    }
    const net = this.net;
    net.onError = e => {
      console.error(e);
      this.notice(/permission/i.test(e.message || e.code || '')
        ? 'Firebase חסם את הגישה. הדביקו את כללי האבטחה שמופיעים בקובץ README.'
        : 'שגיאת Firebase: ' + (e.message || e));
    };
    if (net.local) {
      this.notice('מצב מקומי: עדיין לא הוגדר firebaseConfig ב-game.js, ולכן טלפונים לא יוכלו להתחבר. אפשר לפתוח שלט בלשונית נוספת באותו דפדפן.');
    } else {
      let timer = setTimeout(() => this.notice('אין חיבור ל-Firebase. בדקו את databaseURL ואת הרשת.'), 9000);
      net.onConnection(c => {
        if (c) { clearTimeout(timer); this.notice(''); }
      });
    }

    // A refresh keeps the same room, so phones stay connected.
    const timeout = ms => new Promise(r => setTimeout(r, ms, null));
    const saved = tabStore.get('kp-room');
    let code = /^[A-Z2-9]{4}$/.test(saved || '') ? saved : null;
    if (!code) {
      for (let i = 0; i < 6; i++) {
        code = Array.from({ length: 4 }, () => ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)]).join('');
        const host = await Promise.race([net.get(`rooms/${code}/host`).catch(() => null), timeout(5000)]);
        if (!host || !host.online) break;
      }
      net.remove('rooms/' + code);
      tabStore.set('kp-room', code);
    }
    this.room = code;
    net.presence(`rooms/${code}/host`, () => ({ online: true }));
    this.publishPhase();
    net.watchChildren(`rooms/${code}/players`, (id, v) => this.onPlayer(id, v));
    net.watchChildren(`rooms/${code}/inputs`, (id, v) => this.onInput(id, v));
    setInterval(() => this.dropOffline(), 1000);
    this.showJoinInfo();
  }

  publishPhase() {
    if (this.net && this.room !== '----') this.net.set(`rooms/${this.room}/state`, { phase: this.phase });
  }

  onPlayer(id, v) {
    let p = this.players.get(id);
    if (!v || !cleanName(v.name)) {
      if (p) { p.online = false; p.offSince ||= Date.now(); }
      this.syncOffline();
      return;
    }
    if (!p) {
      if (!v.online) return;
      if (this.players.size + (this.keyboard ? 1 : 0) >= MAX_KARTS) {
        this.net.set(`rooms/${this.room}/fb/${id}`, { full: true });
        return;
      }
      p = { id, color: -1, wish: -1, n: 0, sent: '', sentAt: 0, ev: '', lastUse: this.inputs.get(id)?.useItem };
      this.players.set(id, p);
      this.sfx.play('join');
    }
    p.name = cleanName(v.name);
    p.online = v.online === true;
    p.offSince = p.online ? 0 : p.offSince || Date.now();
    if (p.online) p.sent = ''; // a (re)connected phone gets a fresh status
    const wish = clamp(Math.floor(Number(v.color)) || 0, 0, COLORS.length - 1);
    if (p.wish !== wish) {
      p.wish = wish;
      const taken = new Set([...this.players.values()].filter(o => o !== p).map(o => o.color));
      p.color = !taken.has(wish) ? wish : COLORS.findIndex((_, i) => !taken.has(i));
    }
    this.syncOffline();
    this.renderPlayers();
  }

  onInput(id, v) {
    if (!v) { this.inputs.delete(id); return; }
    this.inputs.set(id, v);
    const p = this.players.get(id);
    const k = this.race && this.race.karts.find(o => o.id === id);
    if (k) {
      k.input.steer = clamp(Number(v.steer) || 0, -1, 1);
      k.input.drift = v.drift === true;
      k.input.brake = v.brake === true;
      k.input.gas = v.gas !== false;
    }
    if (p && v.useItem !== p.lastUse) {
      // The first value we ever see is only a baseline, not a button press.
      if (k && p.lastUse !== undefined) k.use = true;
      p.lastUse = v.useItem;
    }
  }

  // A phone that dropped out mid-race is driven by the computer until it returns.
  syncOffline() {
    if (!this.race || this.race.demo) return;
    for (const k of this.race.karts) {
      if (!k.bot && k.id !== 'kb') k.offline = !this.players.get(k.id)?.online;
    }
  }

  dropOffline() {
    if (this.phase === 'countdown' || this.phase === 'race') return;
    let changed = false;
    for (const [id, p] of this.players) {
      if (!p.online && Date.now() - p.offSince > 8000) {
        this.players.delete(id);
        this.inputs.delete(id);
        for (const n of ['players', 'inputs', 'fb']) this.net.remove(`rooms/${this.room}/${n}/${id}`);
        changed = true;
      }
    }
    if (changed) this.renderPlayers();
  }

  // Per-phone status; sent only when changed. Rank/lap flicker is throttled.
  sendFeedback(now) {
    if (!this.net) return;
    for (const p of this.players.values()) {
      if (!p.online) continue;
      const k = this.race && !this.race.demo ? this.race.karts.find(o => o.id === p.id) : null;
      const fb = {
        color: p.color, item: k?.item || '', roll: !!k && k.roll > 0,
        rank: k ? k.rank : 0, lap: k ? clamp(k.lap, 1, LAPS) : 0,
        done: !!k && k.finished > 0, racing: !!k, ev: p.ev, n: p.n
      };
      const urgent = `${fb.color}|${fb.item}|${fb.roll}|${fb.done}|${fb.racing}|${fb.n}`;
      const key = `${urgent}|${fb.rank}|${fb.lap}`;
      if (key === p.sent || (urgent === p.sentUrgent && p.sent && now - p.sentAt < 300)) continue;
      p.sent = key;
      p.sentUrgent = urgent;
      p.sentAt = now;
      this.net.set(`rooms/${this.room}/fb/${p.id}`, fb);
    }
  }

  /* --- UI wiring --- */
  bindUi() {
    const click = (id, fn) => $(id).addEventListener('click', () => { this.sfx.unlock(); fn(); });
    click('btn-start', () => this.startRace());
    click('btn-again', () => this.startRace());
    click('btn-lobby', () => this.showLobby());
    click('btn-quit', () => this.showLobby());
    click('btn-keyboard', () => {
      if (!this.keyboard && this.players.size >= MAX_KARTS) return;
      this.keyboard = !this.keyboard;
      if (this.keyboard && !this.bots && !this.players.size) this.bots = 3;
      this.renderPlayers();
    });
    click('bots-more', () => { this.bots = Math.min(this.bots + 1, this.freeSlots()); this.renderPlayers(); });
    click('bots-less', () => { this.bots = Math.max(0, Math.min(this.bots, this.freeSlots()) - 1); this.renderPlayers(); });
    click('btn-sound', () => {
      this.sfx.setMuted(!this.sfx.muted);
      $('btn-sound').setAttribute('aria-pressed', String(!this.sfx.muted));
      $('btn-sound').textContent = this.sfx.muted ? 'צליל כבוי' : 'צליל פועל';
    });
    click('btn-full', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.().catch(() => {});
    });
    const used = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyZ', 'ShiftLeft', 'ShiftRight'];
    addEventListener('keydown', e => {
      if (!this.driving() || !used.includes(e.code)) return;
      e.preventDefault();
      if (e.code === 'Space' && !e.repeat) {
        const k = this.race.karts.find(o => o.id === 'kb');
        if (k) k.use = true;
      }
      this.keys[e.code] = true;
      this.applyKeys();
    });
    addEventListener('keyup', e => {
      if (this.driving() && used.includes(e.code)) e.preventDefault();
      this.keys[e.code] = false;
      this.applyKeys();
    });
    addEventListener('blur', () => { this.keys = {}; this.applyKeys(); });
  }
  driving() { return this.keyboard && (this.phase === 'countdown' || this.phase === 'race'); }
  applyKeys() {
    const k = this.race && this.race.karts.find(o => o.id === 'kb'), K = this.keys;
    if (!k) return;
    k.input.steer = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0);
    k.input.drift = !!(K.KeyZ || K.ShiftLeft || K.ShiftRight);
    k.input.brake = !!K.ArrowDown;
    k.input.gas = $('kb-auto').checked || !!K.ArrowUp;
  }

  notice(msg) { $('notice').textContent = msg; $('notice').hidden = !msg; }
  freeSlots() { return MAX_KARTS - this.players.size - (this.keyboard ? 1 : 0); }

  async showJoinInfo() {
    const url = new URL('index.html', location.href);
    url.search = '?room=' + this.room;
    url.hash = '';
    $('room-code').textContent = this.room;
    $('join-link').href = url.href;
    $('join-link').textContent = this.net.local ? 'פתיחת שלט בלשונית חדשה' : url.host + url.pathname.replace(/index\.html$/, '');
    const localhost = location.protocol === 'file:' || /^(localhost|127\.|\[::1\])/.test(location.hostname);
    if (localhost && !this.net.local) this.notice('הדף נפתח מהמחשב עצמו (localhost). כדי שטלפונים יוכלו לסרוק את הקוד, העלו את התיקייה ל-GitHub Pages.');
    try {
      if (!window.qrcode) await loadScript(QR_LIB);
      const qr = window.qrcode(0, 'M');
      qr.addData(url.href);
      qr.make();
      $('qr').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true });
      $('qr').firstElementChild.setAttribute('aria-label', 'קוד QR להצטרפות');
    } catch {
      $('qr').textContent = 'הקלידו את הכתובת והקוד בטלפון';
    }
  }

  renderPlayers() {
    this.bots = clamp(this.bots, 0, this.freeSlots());
    const list = [...this.players.values()].map(p => ({ name: p.name, color: p.color, off: !p.online }));
    const free = this.unusedColors();
    if (this.keyboard) list.push({ name: 'מקלדת', color: free.shift() });
    for (let i = 0; i < this.bots; i++) list.push({ name: BOT_NAMES[i], color: free.shift(), bot: true });
    const grid = $('players');
    grid.replaceChildren();
    for (let i = 0; i < MAX_KARTS; i++) {
      const li = document.createElement('li');
      const p = list[i];
      if (p) {
        li.style.setProperty('--kart', COLORS[p.color].main);
        li.className = 'slot taken' + (p.off ? ' off' : '');
        const cv = document.createElement('canvas');
        cv.width = 150;
        cv.height = 110;
        kartThumb(cv, p.color);
        const name = document.createElement('b');
        name.textContent = p.name;
        li.append(cv, name);
        if (p.bot || p.off) {
          const tag = document.createElement('small');
          tag.textContent = p.off ? 'מתחבר מחדש…' : 'מחשב';
          li.append(tag);
        }
      } else {
        li.className = 'slot';
        li.textContent = 'פנוי';
      }
      grid.append(li);
    }
    $('player-count').textContent = `${list.length} מתוך ${MAX_KARTS}`;
    $('bots-count').textContent = this.bots;
    $('btn-keyboard').setAttribute('aria-pressed', String(this.keyboard));
    $('kb-help').hidden = !this.keyboard;
    $('btn-start').disabled = !list.length;
  }
  unusedColors() {
    const used = new Set([...this.players.values()].map(p => p.color));
    return COLORS.map((_, i) => i).filter(i => !used.has(i));
  }

  /* --- phases --- */
  setPhase(p) {
    this.phase = p;
    document.body.dataset.phase = p;
    this.publishPhase();
  }
  showLobby() {
    this.sfx.stopHum();
    this.race = new Race(this.track, COLORS.slice(0, 6).map((_, i) => ({ id: 'demo' + i, name: '', color: i, bot: true })), { demo: true, onEvent: (t, k, d) => this.view.onEvent(t, k, d) });
    this.view.clear();
    this.view.hudFraction = 0;
    this.view.snap(this.race);
    this.setPhase('lobby');
    this.renderPlayers();
    $('btn-start').focus({ preventScroll: true });
  }
  startRace() {
    const free = this.unusedColors();
    const list = [...this.players.values()].filter(p => p.online).map(p => ({ id: p.id, name: p.name, color: p.color }));
    if (this.keyboard) list.push({ id: 'kb', name: 'מקלדת', color: free.shift() });
    for (let i = 0; i < this.bots && list.length < MAX_KARTS; i++) list.push({ id: 'bot' + i, name: BOT_NAMES[i], color: free.shift(), bot: true });
    if (!list.length) { this.showLobby(); return; }
    // Computer karts start in front, people get a random spot behind them.
    list.sort((a, b) => (b.bot ? 1 : 0) - (a.bot ? 1 : 0) || Math.random() - 0.5);
    document.activeElement?.blur();
    this.keys = {};
    this.race = new Race(this.track, list, { onEvent: (t, k, d) => this.onRaceEvent(t, k, d) });
    for (const k of this.race.karts) {
      const v = this.inputs.get(k.id);
      if (v) this.onInput(k.id, v);
      k.use = false;
    }
    this.applyKeys();
    this.view.clear();
    this.view.hudFraction = 0.19;
    this.view.snap(this.race);
    this.buildBoard();
    $('big').textContent = '';
    this.setPhase('countdown');
    this.sfx.stopHum();
    this.sfx.startHum();
  }
  big(text, cls = '') {
    const el = $('big');
    el.className = cls;
    el.textContent = text;
    void el.offsetWidth; // restart the CSS animation
    el.classList.add('pop');
  }

  onRaceEvent(type, k, d) {
    this.view.onEvent(type, k, d);
    const human = k && !k.bot;
    if (human && ['hit', 'boost', 'pickup', 'finish'].includes(type)) {
      const p = this.players.get(k.id);
      if (p) { p.ev = type; p.n++; }
    }
    switch (type) {
      case 'count': this.big(String(d)); this.sfx.play('beep'); break;
      case 'go': this.big('סע!', 'go'); this.sfx.play('go'); this.setPhase('race'); break;
      case 'use': this.sfx.play(d === 'red' || d === 'green' ? 'shell' : d === 'turbo' ? '' : 'drop'); break;
      case 'bump': if (human || !d.other.bot) this.sfx.play('bump'); break;
      case 'wall': if (human) this.sfx.play('bump'); break;
      case 'boost': case 'pickup': case 'item': if (human) this.sfx.play(type); break;
      case 'hit': case 'bounce': this.sfx.play(type); break;
      case 'lap':
        if (human) this.sfx.play('lap');
        if (d === LAPS && k.rank === 1) this.big('הקפה אחרונה!', 'small');
        break;
      case 'finish':
        if (human || d === 1) this.sfx.play('finish');
        if (d === 1) this.big(`${k.name} במקום הראשון!`, 'small');
        break;
      case 'end': this.showPodium(); break;
    }
  }

  buildBoard() {
    const ol = $('board');
    ol.replaceChildren();
    ol.style.setProperty('--rows', this.race.karts.length);
    this.rows = new Map();
    for (const k of this.race.karts) {
      const li = document.createElement('li');
      li.style.setProperty('--kart', COLORS[k.color].main);
      const parts = ['rank', 'name', 'held', 'lap'].map(c => {
        const s = document.createElement('span');
        s.className = c;
        li.append(s);
        return s;
      });
      parts[1].textContent = k.name;
      ol.append(li);
      this.rows.set(k.id, { li, rank: parts[0], held: parts[2], lap: parts[3], item: null });
    }
    this.updateBoard();
  }
  updateBoard() {
    const r = this.race;
    for (const k of r.karts) {
      const row = this.rows.get(k.id);
      row.li.style.setProperty('--pos', k.rank - 1);
      row.rank.textContent = k.rank;
      row.lap.textContent = k.finished ? 'סיים' : `${clamp(k.lap, 1, LAPS)}/${LAPS}`;
      row.li.classList.toggle('off', k.offline);
      const item = k.roll > 0 ? '?' : k.item || '';
      if (item !== row.item) {
        row.item = item;
        row.held.innerHTML = item === '?' ? '?' : iconSvg(item);
      }
    }
    $('lap-now').textContent = clamp(Math.max(...r.karts.map(k => k.lap)), 1, LAPS);
    const left = Math.ceil(r.deadline - r.time);
    $('deadline').hidden = !(r.phase === 'race' && left <= 30 && r.endAt === Infinity);
    $('deadline').textContent = `המרוץ נסגר בעוד ${Math.max(0, left)}`;
  }

  showPodium() {
    this.sfx.stopHum();
    this.view.hudFraction = 0;
    this.updateBoard();
    const res = this.race.results;
    const stage = $('podium-stage');
    stage.replaceChildren();
    for (const i of [1, 0, 2]) {
      const k = res[i];
      if (!k) continue;
      const div = document.createElement('div');
      div.className = 'place p' + (i + 1);
      div.style.setProperty('--kart', COLORS[k.color].main);
      const cv = document.createElement('canvas');
      cv.width = 300;
      cv.height = 220;
      kartThumb(cv, k.color, i === 0 ? -0.55 : i === 1 ? -0.35 : -2.7);
      const name = document.createElement('b');
      name.textContent = k.name;
      const time = document.createElement('span');
      time.textContent = k.finished ? fmtTime(k.finished) : 'לא סיים';
      const block = document.createElement('div');
      block.className = 'block';
      block.textContent = i + 1;
      div.append(cv, name, time, block);
      stage.append(div);
    }
    const rest = $('podium-rest');
    rest.replaceChildren();
    res.slice(3).forEach((k, i) => {
      const li = document.createElement('li');
      li.style.setProperty('--kart', COLORS[k.color].main);
      li.textContent = `${i + 4}. ${k.name}`;
      rest.append(li);
    });
    const conf = $('confetti');
    conf.replaceChildren();
    for (let i = 0; i < 70; i++) {
      const s = document.createElement('i');
      s.style.cssText = `left:${rand(0, 100)}%;background:${COLORS[i % 8].main};animation-delay:${rand(-5, 0)}s;animation-duration:${rand(3, 6)}s`;
      conf.append(s);
    }
    this.setPhase('podium');
    $('btn-again').focus({ preventScroll: true });
  }

  /* --- main loop: fixed 60Hz physics, interpolated drawing --- */
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    this.view.adapt((now - this.last) / 1000);
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.acc += dt;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.race.step(STEP);
    }
    this.view.draw(this.race, this.acc / STEP, dt);
    if (this.phase === 'countdown' || this.phase === 'race') {
      const mine = this.race.karts.filter(k => !k.bot && !k.finished);
      const top = mine.length ? mine : this.race.karts;
      this.sfx.setHum(
        top.reduce((s, k) => s + Math.abs(k.vf), 0) / top.length / PHY.maxSpeed,
        Math.max(0, ...mine.map(k => this.race.driftLevel(k))));
      if (now - this.hudAt > 120) { this.hudAt = now; this.updateBoard(); }
    }
    this.sendFeedback(now);
  }
}

/* ===================== 9. PHONE APP ======================================= */
class PhoneApp {
  constructor() {
    this.net = null;
    this.joined = false;
    this.phase = 'lobby';
    this.hostOnline = true;
    this.fb = null;
    this.evSeen = null;
    this.useItem = 0;
    this.touch = { steer: 0, drift: false, brake: false, gas: false };
    this.tiltOn = false;
    this.tiltSteer = 0;
    this.tilt = 0;
    this.neutral = 0;
    this.auto = localStore.get('kp-auto') !== '0';
    this.lastSent = '';
    this.color = clamp(Number(localStore.get('kp-color')) || 0, 0, COLORS.length - 1);
    this.buildJoin();
    this.bindPad();
    this.blockGestures();
    this.netReady = createNet().then(n => {
      this.net = n;
      n.onError = e => { console.error(e); this.error('שגיאת תקשורת עם Firebase. נסו שוב.'); };
      $('local-note').hidden = !n.local;
      return n;
    });
    this.netReady.catch(() => this.error('אין חיבור לאינטרנט. בדקו את הרשת ורעננו את הדף.'));
  }

  /* --- join screen --- */
  buildJoin() {
    const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    $('in-room').value = room;
    $('in-name').value = localStore.get('kp-name') || '';
    $('in-room').addEventListener('input', e => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    COLORS.forEach((c, i) => {
      const label = document.createElement('label');
      label.style.setProperty('--kart', c.main);
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'color';
      input.value = i;
      input.checked = i === this.color;
      input.setAttribute('aria-label', c.name);
      input.addEventListener('change', () => { this.color = i; });
      const cv = document.createElement('canvas');
      cv.width = 132;
      cv.height = 100;
      kartThumb(cv, i);
      label.append(input, cv);
      $('colors').append(label);
    });
    $('join-form').addEventListener('submit', e => { e.preventDefault(); this.join(); });
  }
  error(msg) {
    if (this.joined) { this.status(msg); return; }
    $('join-error').textContent = msg;
  }

  async join() {
    const room = $('in-room').value.trim(), name = cleanName($('in-name').value);
    this.error('');
    if (room.length !== 4) return this.error('קוד החדר הוא 4 תווים. הוא מופיע על מסך הטלוויזיה.');
    if (!name) return this.error('כתבו כינוי כדי שיזהו אתכם במרוץ.');
    if (this.joining || this.joined) return;
    this.joining = true;
    $('btn-join').disabled = true;
    // Needs the click gesture, so it runs before any await.
    document.documentElement.requestFullscreen?.()
      .then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    try {
      const net = await this.netReady;
      const host = await Promise.race([
        net.get(`rooms/${room}/host`),
        new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))
      ]);
      if (!host) throw new Error('missing');
      if (!host.online) throw new Error('offline');
      this.enter(net, room, name);
    } catch (e) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      this.error(e.message === 'missing' ? 'לא מצאנו חדר עם הקוד הזה. בדקו את הקוד על הטלוויזיה.'
        : e.message === 'offline' ? 'הטלוויזיה של החדר הזה לא מחוברת כרגע.'
          : 'לא הצלחנו להתחבר. בדקו את האינטרנט ונסו שוב.');
    } finally {
      this.joining = false;
      $('btn-join').disabled = false;
    }
  }

  enter(net, room, name) {
    localStore.set('kp-name', name);
    localStore.set('kp-color', this.color);
    // Remember who we are so a refresh returns to the same kart. In local test
    // mode every tab has to be a different player.
    const mem = net.local ? tabStore : localStore;
    this.pid = mem.get('kp-pid') || 'p' + Math.random().toString(36).slice(2, 12);
    mem.set('kp-pid', this.pid);
    this.base = `rooms/${room}`;
    this.joined = true;
    this.name = name;
    this.lastSent = '';
    this.evSeen = null;
    this.fb = null;
    document.body.dataset.screen = 'pad';
    $('my-name').textContent = name;
    this.paint();

    const first = net.remove(`${this.base}/fb/${this.pid}`); // forget old "room full"
    this.send();
    this.leaveRoom = net.presence(`${this.base}/players/${this.pid}`, () => ({ name, color: this.color, online: true }));
    this.unwatch = [
      net.watch(`${this.base}/state`, v => { if (v) this.phase = v.phase; this.refresh(); }),
      net.watch(`${this.base}/host`, v => { this.hostOnline = !!v && v.online === true; this.refresh(); })
    ];
    Promise.resolve(first).then(() => {
      if (this.joined) this.unwatch.push(net.watch(`${this.base}/fb/${this.pid}`, v => this.onFeedback(v)));
    });
    if (!this.awake) { this.awake = true; keepAwake(); }
  }

  leave(msg = '') {
    this.joined = false;
    this.unwatch.forEach(f => f());
    this.leaveRoom();
    this.net.remove(`${this.base}/inputs/${this.pid}`);
    this.setTilt(false);
    document.body.dataset.screen = 'join';
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.error(msg);
  }

  /* --- TV -> phone --- */
  onFeedback(v) {
    if (!v) return;
    if (v.full) { this.leave('החדר מלא (8 נהגים). נסו שוב כשמישהו יוצא.'); return; }
    this.fb = v;
    if (this.evSeen !== null && v.n !== this.evSeen) {
      if (v.ev === 'hit') this.buzz([140, 50, 220], 'hit');
      else if (v.ev === 'boost') this.buzz([70], 'boost');
      else if (v.ev === 'pickup') this.buzz([25]);
      else if (v.ev === 'finish') this.buzz([80, 60, 80, 60, 200], 'boost');
    }
    this.evSeen = v.n;
    this.refresh();
  }
  buzz(pattern, flash) {
    navigator.vibrate?.(pattern);
    if (!flash) return; // iPhones cannot vibrate from the web: flash as well
    const b = document.body;
    b.classList.remove('flash-hit', 'flash-boost');
    void b.offsetWidth;
    b.classList.add('flash-' + flash);
  }
  status(t) { $('status').textContent = t; }
  paint() {
    const c = COLORS[this.fb?.color ?? this.color] || COLORS[0];
    document.body.style.setProperty('--kart', c.main);
    document.body.style.setProperty('--kart-dark', c.dark);
  }
  refresh() {
    if (!this.joined) return;
    const f = this.fb;
    this.paint();
    if (!this.hostOnline) this.status('הטלוויזיה התנתקה. מחכים שתחזור…');
    else if (this.phase === 'lobby') this.status('אתם בפנים! מחכים שיתחילו את המרוץ בטלוויזיה');
    else if (this.phase === 'podium') this.status(f?.rank ? `סיימתם במקום ה${RANK_HE[f.rank]}! מחכים לסיבוב הבא` : 'מחכים לסיבוב הבא');
    else if (f && !f.racing) this.status('המרוץ כבר התחיל. תצטרפו לסיבוב הבא');
    else if (this.phase === 'countdown') this.status('היכון…');
    else if (f?.done) this.status(`סיימתם במקום ה${RANK_HE[f.rank]}!`);
    else this.status(f ? `מקום ${f.rank} · הקפה ${f.lap}/${LAPS}` : '');

    const item = f?.item || '';
    const btn = $('btn-item');
    btn.classList.toggle('ready', !!item);
    btn.classList.toggle('rolling', !!f?.roll);
    if (btn.dataset.item !== item) {
      btn.dataset.item = item;
      $('item-icon').innerHTML = iconSvg(item);
    }
    $('item-label').textContent = item ? 'הפעל ' + ITEMS[item].name : f?.roll ? 'מגריל…' : 'אין פריט';
  }

  /* --- phone -> TV: one small write, only when something changed --- */
  send() {
    if (!this.joined) return;
    const t = this.touch;
    const doc = {
      steer: t.steer || (this.tiltOn ? this.tiltSteer : 0),
      drift: t.drift, brake: t.brake,
      gas: this.auto || t.gas,
      useItem: this.useItem
    };
    const key = JSON.stringify(doc);
    if (key === this.lastSent) return;
    this.lastSent = key;
    this.net.set(`${this.base}/inputs/${this.pid}`, doc);
  }

  bindPad() {
    // Steering is one surface: a thumb can slide from left to right without lifting.
    const pad = $('steer');
    const fingers = new Map();
    const update = () => {
      this.touch.steer = fingers.size ? [...fingers.values()].pop() : 0;
      $('steer-l').classList.toggle('on', this.touch.steer < 0);
      $('steer-r').classList.toggle('on', this.touch.steer > 0);
      this.send();
    };
    const track = e => {
      const r = pad.getBoundingClientRect();
      fingers.set(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1);
      update();
    };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); capture(pad, e); fingers.delete(e.pointerId); track(e); });
    pad.addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) track(e); });
    const lift = e => { if (fingers.delete(e.pointerId)) update(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => pad.addEventListener(t, lift));

    const releases = [];
    const hold = (id, key) => {
      const el = $(id), ids = new Set();
      const set = () => {
        this.touch[key] = ids.size > 0;
        el.classList.toggle('on', ids.size > 0);
        this.send();
      };
      el.addEventListener('pointerdown', e => { e.preventDefault(); capture(el, e); ids.add(e.pointerId); set(); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t =>
        el.addEventListener(t, e => { if (ids.delete(e.pointerId)) set(); }));
      releases.push(() => { ids.clear(); set(); });
    };
    hold('btn-drift', 'drift');
    hold('btn-brake', 'brake');
    hold('btn-gas', 'gas');

    const item = $('btn-item');
    item.addEventListener('pointerdown', e => {
      e.preventDefault();
      item.classList.add('on');
      if (!this.fb?.item) return;
      this.useItem = Math.max(Date.now(), this.useItem + 1);
      this.send();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => item.addEventListener(t, () => item.classList.remove('on')));

    // Never leave a button stuck when a call or notification interrupts.
    const releaseAll = () => { fingers.clear(); update(); releases.forEach(f => f()); };
    addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

    $('btn-tilt').addEventListener('click', () => this.toggleTilt());
    $('btn-calibrate').addEventListener('click', () => { this.neutral = this.tilt; navigator.vibrate?.(30); });
    $('btn-auto').addEventListener('click', () => {
      this.auto = !this.auto;
      localStore.set('kp-auto', this.auto ? '1' : '0');
      this.showAuto();
      this.send();
    });
    $('btn-leave').addEventListener('click', () => this.leave());
    $('btn-portrait-ok').addEventListener('click', () => document.body.classList.add('portrait-ok'));
    this.showAuto();
  }
  showAuto() {
    $('btn-auto').setAttribute('aria-pressed', String(this.auto));
    document.body.classList.toggle('manual-gas', !this.auto);
  }

  /* --- tilt steering --- */
  async toggleTilt() {
    if (this.tiltOn) { this.setTilt(false); return; }
    const D = window.DeviceOrientationEvent;
    if (!D) { this.status('הטלפון הזה לא תומך בהיגוי בהטיה'); return; }
    try { // iOS asks for permission, and only from a tap
      if (D.requestPermission && (await D.requestPermission()) !== 'granted') throw new Error('denied');
    } catch {
      this.status('אין הרשאה לחיישן התנועה. ההיגוי נשאר בכפתורים');
      return;
    }
    this.setTilt(true);
  }
  setTilt(on) {
    this.tiltOn = on;
    this.tiltSteer = 0;
    $('btn-tilt').setAttribute('aria-pressed', String(on));
    $('btn-calibrate').hidden = !on;
    document.body.classList.toggle('tilting', on);
    if (on) {
      this.needNeutral = true;
      this.onTilt ||= e => this.readTilt(e);
      addEventListener('deviceorientation', this.onTilt);
    } else if (this.onTilt) {
      removeEventListener('deviceorientation', this.onTilt);
    }
    this.send();
  }
  readTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    // Gravity along the screen's horizontal axis: works held flat or upright.
    const rad = Math.PI / 180, b = e.beta * rad, g = e.gamma * rad;
    const gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b);
    const angle = (((screen.orientation?.angle ?? window.orientation ?? 0) % 360) + 360) % 360;
    const side = angle === 90 ? -gy : angle === 270 ? gy : angle === 180 ? -gx : gx;
    this.tilt = Math.asin(clamp(side, -1, 1)) / rad;
    if (this.needNeutral) { this.needNeutral = false; this.neutral = this.tilt; }
    // Hysteresis: engage at 9 degrees, release at 5, so it never chatters.
    const d = this.tilt - this.neutral, s = Math.sign(d);
    const next = Math.abs(d) > 9 ? s : Math.abs(d) < 5 || s !== this.tiltSteer ? 0 : this.tiltSteer;
    if (next !== this.tiltSteer) { this.tiltSteer = next; this.send(); }
    $('tilt-dot').style.transform = `translateX(${clamp(d, -30, 30) * 3}%)`;
  }

  blockGestures() {
    const inPad = () => document.body.dataset.screen === 'pad';
    document.addEventListener('touchmove', e => { if (inPad()) e.preventDefault(); }, { passive: false });
    ['gesturestart', 'dblclick', 'contextmenu'].forEach(t =>
      document.addEventListener(t, e => { if (t !== 'contextmenu' || inPad()) e.preventDefault(); }));
  }
}
function capture(el, e) { try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } }

/* ===================== BOOT =============================================== */
document.addEventListener('DOMContentLoaded', () => {
  window.kartParty = document.body.dataset.page === 'tv' ? new TvApp() : new PhoneApp();
});

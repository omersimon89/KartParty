/* ==========================================================================
   KartParty party pack. Loaded after minigames.js on the TV.
   Four more mini-games, the surprise wheel, the evening's awards and the
   spoken announcer.
   ========================================================================== */
Object.assign(THEMES, {
  lounge: { ...THEMES.arena, ground: '#4a1f4d', road: '#7a3a6b', road2: '#844275', wall: ['#ffd23f', '#1fd0d6'], dots: ['#5c2a60', '#3a173d', '#ffd23f'], root: 5 },
  space: { ...THEMES.arena, ground: '#0b0d1f', dots: ['#ffffff', '#2a2f5e', '#5c66b8', '#ffd23f'], root: 3 },
  disco: { ...THEMES.arena, ground: '#231a45', dots: ['#33276180', '#ff74b8', '#1fd0d6'], root: 7 },
  paper: { ...THEMES.arena, ground: '#2f6f73', dots: ['#38807f', '#28605f', '#ffd23f'], root: 0 }
});
const ROW = dy => (i, n) => ({ x: CX + (i - (n - 1) / 2) * 300, y: CY + dy, a: -Math.PI / 2, idx: 0 });
const nothing = () => {};

Object.assign(STAGES, {
  chairs: () => rectStage('chairs', 'lounge', 2000, 1400),
  floor: () => openStage('floor', 'space', nothing, (i, n) => {
    const a = (i / n) * TAU + 0.3;
    return { x: CX + Math.cos(a) * 560, y: CY + Math.sin(a) * 400, a: a + Math.PI / 2, idx: 0 };
  }),
  simon: () => openStage('simon', 'disco', nothing, ROW(640)),
  draw: () => openStage('draw', 'paper', nothing, ROW(690))
});

/* 10. Musical chairs: when the music stops, park. One spot is always missing. */
class Chairs extends MiniGame {
  constructor(s, e, o) {
    super(s, e, o, 240);
    this.state = 'music';
    this.left = rand(6, 9);
    this.spots = [];
  }
  paceOf(k) { return k.parked ? 0.01 : 0.92; }
  stopMusic() {
    const list = this.alive(), A = this.track.arena;
    this.spots = [];
    for (let i = 0; i < 4000 && this.spots.length < list.length - 1; i++) {
      const x = rand(A.x0 + 130, A.x1 - 130), y = rand(A.y0 + 130, A.y1 - 130);
      if (this.track.contact(x, y, 110) || this.spots.some(o => Math.hypot(o.x - x, o.y - y) < 230)) continue;
      this.spots.push({ x, y, by: null });
    }
    this.state = 'rush';
    this.left = 9;
    this.emit('music', null, false);
    this.say('לחנות!', 'small', 'whistle');
    for (const k of list) {
      k.react = rand(...[[0.5, 1.1], [0.25, 0.7], [0.1, 0.35]][LEVELS.indexOf(this.level)]);
      this.emit('rush', k);
    }
  }
  tick(dt) {
    this.left -= dt;
    for (const k of this.karts) {
      if (!k.parked) continue;
      Object.assign(k, { x: k.parked.x, y: k.parked.y, vx: 0, vy: 0, vf: 0, stuck: 0 });
    }
    if (this.state === 'music') {
      if (this.left <= 0) this.stopMusic();
    } else if (this.state === 'rush') {
      const pairs = [];
      for (const k of this.alive()) {
        if (k.parked || k.spin > 0) continue;
        k.react -= dt;
        for (const s of this.spots) {
          const d = Math.hypot(k.x - s.x, k.y - s.y);
          if (!s.by && d < 52) pairs.push([d, k, s]);
        }
      }
      pairs.sort((a, b) => a[0] - b[0]).forEach(([, k, s]) => {
        if (k.parked || s.by) return;
        s.by = k;
        k.parked = s;
        k.score++;
        this.emit('score', k);
        this.emit('sfx', null, 'pop');
      });
      if (this.left > 0 && this.spots.some(s => !s.by)) return;
      // Nobody parked at all: the round simply does not count.
      if (this.spots.some(s => s.by)) {
        for (const k of this.alive().filter(o => !o.parked)) { k.out = this.time; k.item = null; this.emit('out', k); }
      }
      this.state = 'rest';
      this.left = 1.7;
    } else if (this.left <= 0) {
      this.spots = [];
      for (const k of this.karts) k.parked = null;
      this.state = 'music';
      this.left = rand(4, 8);
      this.emit('music', null, true);
    }
  }
  isOver() { return this.lastStanding(); }
  lights() { return [...super.lights(), ...this.spots.map(o => ({ x: o.x, y: o.y, r: 120 }))]; }
  headline() { return `נשארו ${this.alive().length}`; }
  subline() { return this.state === 'music' ? 'המוזיקה מנגנת…' : this.state === 'rush' ? 'מהר לחניה!' : this.track.name; }
  hurry() { return false; }
  boardText(k) { return k.out ? 'בחוץ' : k.parked ? 'חנה ✓' : ''; }
  podiumText(k) { return k.score === 1 ? 'חניה אחת' : `${k.score} חניות`; }
  liveText(k) { return k.out ? 'נשארתם בלי חניה' : k.parked ? 'חניתם! נשארים במשחק' : this.state === 'rush' ? 'מהר! לתפוס חניה!' : 'המשיכו לנסוע עד שהמוזיקה נעצרת'; }
  thinkBattle(k) {
    if (this.state === 'rush' && k.react <= 0 && !k.parked) {
      const s = this.near(k, this.spots.filter(o => !o.by));
      if (s) {
        const d = Math.hypot(s.x - k.x, s.y - k.y);
        if (k.use) k.use = d > 420;
        const r = this.driveTo(k, s.x, s.y);
        return { ...r, brake: r.brake || (d < 170 && k.vf > 210 && Math.abs(r.steer) > 0.6) };
      }
    }
    k.use = false;
    const a = Math.atan2(k.y - CY, k.x - CX) + 0.75, r = 340 + (k.color % 4) * 60;
    return this.driveTo(k, CX + Math.cos(a) * r * 1.35, CY + Math.sin(a) * r);
  }
  drawUnder(c, alpha, t) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 74px Rubik, Arial, sans-serif';
    for (const s of this.spots) {
      const glow = s.by ? 0 : 0.5 + 0.5 * Math.sin(t * 9);
      c.fillStyle = s.by ? COLORS[s.by.color].main : '#2467d6';
      c.strokeStyle = s.by ? '#fff' : `rgb(255,${210 + glow * 45 | 0},${63 + glow * 150 | 0})`;
      c.lineWidth = 9 + glow * 6;
      roundRect(c, s.x - 66, s.y - 66, 132, 132, 24);
      c.fill();
      c.stroke();
      c.fillStyle = '#fff';
      if (!s.by) c.fillText('P', s.x, s.y + 4);
    }
  }
}

/* 11. Tiles crack under the wheels and fall. The dash hovers over holes. */
const TILE = 130, TX = 14, TY = 10;
class Collapse extends MiniGame {
  constructor(s, e, o) {
    super(s, e, o, 90);
    this.full = this.karts.length > 3 ? 3 : 2;
    this.x0 = CX - (TX * TILE) / 2;
    this.y0 = CY - (TY * TILE) / 2;
    this.tiles = Array.from({ length: TX * TY }, () => ({ hp: this.full, fall: 0, gone: 0, shake: 0 }));
    this.dash = 4.5;
    this.decay = 1;
    this.frame = { x: CX, y: CY, w: TX * TILE + 260, h: TY * TILE + 240 };
    for (const k of this.karts) { k.tile = -1; k.stay = 0; k.air = 0; }
  }
  paceOf() { return 0.62; }
  tileAt(x, y) {
    const i = Math.floor((x - this.x0) / TILE), j = Math.floor((y - this.y0) / TILE);
    return i < 0 || j < 0 || i >= TX || j >= TY ? -1 : j * TX + i;
  }
  solid(x, y) { const t = this.tiles[this.tileAt(x, y)]; return !!t && !t.gone; }
  crack(i) {
    const t = this.tiles[i];
    if (!t || t.hp <= 0) return;
    t.hp--;
    t.shake = 0.25;
    if (!t.hp) t.fall = 0.75;
  }
  useItem(k) {
    if (!k.item || k.out || this.phase !== 'race') return;
    super.useItem(k);
    k.air = 0.8;
  }
  tick(dt) {
    for (const t of this.tiles) {
      t.shake = Math.max(0, t.shake - dt);
      if (t.gone) t.gone += dt;
      else if (!t.hp && (t.fall -= dt) <= 0) t.gone = dt;
    }
    // After a while loose tiles drop on their own, faster and faster.
    if (this.time > 18 && (this.decay -= dt) <= 0) {
      this.decay = Math.max(0.12, 0.7 - (this.time - 18) * 0.012);
      this.crack(Math.floor(rand(0, this.tiles.length)));
    }
    if (this.time < 0.8) return;
    for (const k of this.alive()) {
      k.air = Math.max(0, k.air - dt);
      if (k.air > 0) { k.tile = -1; continue; }
      const i = this.tileAt(k.x, k.y);
      if (!this.solid(k.x, k.y)) {
        if (this.alive().length < 2) continue;
        k.out = this.time;
        k.item = null;
        this.emit('out', k);
        continue;
      }
      k.stay = i === k.tile ? k.stay + dt : 0;
      if (i !== k.tile || k.stay > 0.9) { k.tile = i; k.stay = 0; this.crack(i); }
      k.score = Math.floor(this.time);
    }
  }
  isOver() { return this.lastStanding(); }
  headline() { return `נשארו ${this.alive().length}`; }
  hurry() { return this.phase === 'race' && this.time > 40; }
  boardText(k) { return k.out ? 'נפל' : ''; }
  podiumText(k) { return k.out ? `החזיק ${Math.round(k.out)} שניות` : 'שרד עד הסוף'; }
  liveText(k) { return k.out ? 'נפלתם!' : k.item ? 'טורבו מוכן: מרחפים מעל חורים' : `מקום ${k.rank}. אל תעצרו!`; }
  thinkBattle(k) {
    const worth = (x, y) => {
      const t = this.tiles[this.tileAt(x, y)];
      return !t || t.gone || t.fall > 0 ? -7 : t.hp;
    };
    let best = k.a, top = -Infinity;
    const lv = LEVELS.indexOf(this.level);
    for (let i = 0; i < 16; i++) {
      const a = k.a + (i / 16) * TAU, cx = Math.cos(a), cy = Math.sin(a), turn = Math.abs(wrapAngle(a - k.a));
      let v = -turn * 1.5 + (lv ? 0 : rand(-1.5, 1.5));
      [[80, 2], [160, 1.4], [250, 0.8], [360, 0.4]].forEach(([d, w]) => { v += worth(k.x + cx * d, k.y + cy * d) * w; });
      v -= Math.hypot(k.x + cx * 200 - CX, k.y + cy * 200 - CY) * 0.002;
      if (v > top) { top = v; best = a; }
    }
    const fx = Math.cos(k.a), fy = Math.sin(k.a);
    k.use = !!k.item && !this.solid(k.x + fx * 65, k.y + fy * 65) && [170, 240, 310].some(d => this.solid(k.x + fx * d, k.y + fy * d));
    return this.driveTo(k, k.x + Math.cos(best) * 250, k.y + Math.sin(best) * 250);
  }
  drawUnder(c, alpha, t) {
    const tops = ['#ff5a4d', '#ffb13d', '#4fc3d9'];
    this.tiles.forEach((o, i) => {
      if (o.gone > 0.5) return;
      const x = this.x0 + (i % TX) * TILE, y = this.y0 + Math.floor(i / TX) * TILE;
      const s = o.gone ? 1 - o.gone * 1.8 : 1, wob = o.shake || (!o.hp && !o.gone) ? Math.sin(t * 60 + i) * 4 : 0;
      c.save();
      c.globalAlpha = Math.max(0, s);
      c.translate(x + TILE / 2 + wob, y + TILE / 2 + (o.gone ? o.gone * 160 : 0));
      c.scale(s, s);
      const h = TILE / 2 - 4, col = tops[Math.max(0, o.hp - 1 + (3 - this.full))];
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.fillRect(-h, -h + 14, h * 2, h * 2);
      c.fillStyle = o.hp ? col : '#b0242b';
      roundRect(c, -h, -h, h * 2, h * 2, 14);
      c.fill();
      if (o.hp < this.full) { // cracks
        c.strokeStyle = 'rgba(20,20,40,.55)';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(-h * 0.8, -h * 0.3); c.lineTo(-h * 0.1, 0); c.lineTo(h * 0.2, -h * 0.7);
        if (o.hp < this.full - 1 || !o.hp) { c.moveTo(-h * 0.1, 0); c.lineTo(h * 0.3, h * 0.4); c.lineTo(h * 0.2, h * 0.9); }
        c.stroke();
      }
      c.restore();
    });
  }
}

/* 12. Watch the colours on the TV, then repeat them on the phone. Two lives. */
const SIMON = [['#f0413a', '#ff9c96', '▲'], ['#2f7df6', '#a8ccff', '●'], ['#e0a800', '#fff0a8', '■'], ['#1fae58', '#a6f7c4', '★']];
class Simon extends QuickGame {
  constructor(s, e, o) {
    super(s, e, o, 999);
    this.frame = { x: CX, y: CY + 10, w: 2700, h: 1620 };
    this.seq = [0, 1].map(() => Math.floor(rand(0, 4)));
    this.round = 0;
    this.lit = -1;
    for (const k of this.karts) { k.lives = 2; k.got = 0; k.best = 0; }
    this.state = 'rest';
    this.left = 0.8;
  }
  get beat() { return Math.max(0.36, 0.66 - this.round * 0.035); }
  tick(dt) {
    this.left -= dt;
    if (this.state === 'rest') {
      if (this.left > 0) return;
      this.round++;
      let n;
      do n = Math.floor(rand(0, 4)); while (n === this.seq.at(-1) && n === this.seq.at(-2));
      this.seq.push(n);
      this.state = 'show';
      this.clock0 = 0;
      this.shown = -1;
      for (const k of this.karts) { k.got = 0; k.miss = false; }
    } else if (this.state === 'show') {
      this.clock0 += dt;
      const i = Math.floor(this.clock0 / this.beat);
      if (i >= this.seq.length) { this.lit = -1; this.ask(); return; }
      if (i !== this.shown) { this.shown = i; this.emit('sfx', null, 'n' + this.seq[i]); }
      this.lit = this.clock0 % this.beat < this.beat * 0.72 ? this.seq[i] : -1;
    } else {
      const busy = this.alive().filter(k => !k.miss && k.got < this.seq.length);
      for (const k of busy) {
        if (!this.auto(k) || (k.botWait -= dt) > 0) continue;
        k.botWait = rand(0.3, 0.7);
        this.press1(k, k.botFail === k.got ? (this.seq[k.got] + 1) % 4 : this.seq[k.got]);
      }
      if (this.left <= 0) busy.forEach(k => this.fail(k));
      if (this.left <= 0 || !busy.length) this.judge();
    }
  }
  ask() {
    this.state = 'ask';
    this.left = 3.5 + this.seq.length * 0.9;
    const slip = [0.075, 0.045, 0.022][this.lv];
    for (const k of this.karts) {
      k.botWait = rand(0.5, 1.4);
      k.botFail = this.seq.findIndex((_, i) => Math.random() < slip * (0.4 + i * 0.28));
    }
    this.emit('sfx', null, 'item');
  }
  press1(k, n) {
    if (this.state !== 'ask' || k.out || k.miss || k.got >= this.seq.length) return;
    if (n !== this.seq[k.got]) { this.fail(k); return; }
    k.got++;
    k.score++;
    if (k.got === this.seq.length) { k.best = k.got; this.pop(k.x, k.y - 70, 'יפה!', '#a6f7c4'); this.emit('score', k); }
  }
  // A phone sends everything it pressed this round, so nothing can get lost.
  answer(k, text, round) {
    if (round !== this.round) return;
    for (const ch of String(text).slice(k.got, 60)) {
      const n = '0123'.indexOf(ch);
      if (n >= 0) this.press1(k, n);
      if (k.miss) break;
    }
  }
  key(k, code) { const n = ['ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].indexOf(code); if (n >= 0) this.press1(k, n); }
  fail(k) {
    k.miss = true;
    k.lives--;
    this.pop(k.x, k.y - 70, 'אופס!', '#ff8a80');
    this.emit('early', k);
  }
  judge() {
    for (const k of this.alive()) if (k.lives <= 0) { k.out = this.time; this.emit('out', k); }
    this.state = 'rest';
    this.left = 1.5;
  }
  isOver() { return this.state === 'rest' && (this.lastStanding() || this.round >= 14); }
  headline() { return this.round ? `רצף של ${this.seq.length}` : 'סימון'; }
  subline() { return this.state === 'show' ? 'הסתכלו וזכרו' : this.state === 'ask' ? `עכשיו תורכם! ${Math.max(0, Math.ceil(this.left))}` : this.track.name; }
  hurry() { return false; }
  boardText(k) { return k.out ? 'בחוץ' : '♥'.repeat(Math.max(0, k.lives)); }
  podiumText(k) { return k.best ? `זכר רצף של ${k.best}` : 'לא השלים רצף'; }
  liveText(k) {
    return k.out ? 'נגמרו הלבבות. צפו בטלוויזיה' : this.state !== 'ask' ? 'הסתכלו על הטלוויזיה וזכרו' : k.miss ? 'טעות! ירד לב אחד' : k.got >= this.seq.length ? 'מצוין! מחכים לשאר' : `תורכם! ${k.got} מתוך ${this.seq.length}`;
  }
  extra(k) { return { r: this.round, open: this.state === 'ask' && !k.out && !k.miss && k.got < this.seq.length }; }
  drawUnder(c) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    SIMON.forEach(([dark, light, mark], i) => {
      const w = 660, h = 500, x = CX + (i % 2 ? 20 : -w - 20), y = CY - 680 + (i > 1 ? h + 40 : 0), on = this.lit === i;
      c.fillStyle = on ? light : dark;
      c.globalAlpha = on ? 1 : 0.5;
      roundRect(c, x, y, w, h, 80);
      c.fill();
      if (on) { c.strokeStyle = '#fff'; c.lineWidth = 22; c.stroke(); }
      c.fillStyle = on ? dark : '#fff';
      c.font = '900 220px Rubik, Arial, sans-serif';
      c.fillText(mark, x + w / 2, y + h / 2);
      c.globalAlpha = 1;
    });
    if (this.state !== 'ask') return;
    for (const k of this.alive()) { // progress dots under every kart
      this.seq.forEach((_, i) => {
        c.fillStyle = i < k.got ? '#7dff8a' : k.miss ? '#ff5a4d' : 'rgba(255,255,255,.3)';
        c.beginPath();
        c.arc(k.x + (i - (this.seq.length - 1) / 2) * Math.min(26, 260 / this.seq.length), k.y + 78, 9, 0, TAU);
        c.fill();
      });
    }
  }
}

/* 13. One player draws on the phone, everybody else types a guess. */
const WORDS = ('כלב חתול פיל גירפה דג פרפר נחש צב ארנב עכביש דינוזאור פינגווין תוכי סוס תנין כריש תמנון חילזון דבורה קוף אריה תרנגול ' +
  'בית עץ פרח שמש ירח כוכב ענן קשת הר ים אי מדבר גשם שלג ברק אוהל מגדל גשר ארמון ' +
  'פיצה המבורגר גלידה תפוח בננה אבטיח גזר תירס עוגה ביצה פלאפל צ׳יפס סופגנייה לימון פטרייה תות ענבים קקטוס ' +
  'מכונית אוטובוס מטוס רכבת אופניים קורקינט סירה טרקטור מסוק רקטה משאית צוללת בלון ' +
  'כדור גיטרה תוף חצוצרה פסנתר טלפון מחשב טלוויזיה מצלמה שעון מטרייה משקפיים כובע נעל גרב כתר חרב מפתח מנורה כיסא שולחן מיטה מברשת מספריים פטיש סולם מזוודה נר ספר עיפרון עפיפון ' +
  'רובוט חייזר מפלצת מכשפה מלך נסיכה ליצן פיראט שוטר רופא טבח בלרינה שלגון זומבי דרקון מלאך').split(' ');
const PAPER_W = 800, PAPER_H = 600, DRAW_TIME = 60, PICK_TIME = 9;
const plain = s => {
  const ends = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
  const t = String(s ?? '').replace(/[^\u05d0-\u05ea]/g, '').replace(/[ךםןףץ]/g, c => ends[c]).replace(/וו/g, 'ו').replace(/יי/g, 'י');
  return t;
};
function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
class DrawGuess extends QuickGame {
  constructor(s, e, o) {
    super(s, e, o, 9999);
    this.frame = { x: CX, y: CY + 30, w: 2780, h: 1660 };
    // Everybody draws once; inside a party only the first three do.
    this.artists = this.karts.filter(k => k.phone).sort(() => Math.random() - 0.5).slice(0, o.party ? 3 : 8);
    this.rounds = this.artists.length;
    this.round = 0;
    this.used = new Set();
    this.state = 'rest';
    this.left = 0.2;
    this.cv = document.createElement('canvas');
    this.cv.width = PAPER_W;
    this.cv.height = PAPER_H;
    this.lines = [];
    this.cv.oncontextrestored = () => this.repaint();
    this.wipe();
    for (const k of this.karts) { k.right = false; k.words = 0; k.said = ''; k.saidAt = -9; }
  }
  auto(k) { return k.bot || k.offline || k.id === 'kb'; } // the test keyboard cannot type guesses
  wipe() {
    this.lines = [];
    this.repaint();
  }
  repaint() {
    const c = this.cv.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, PAPER_W, PAPER_H);
    this.lines.forEach(l => this.line(l));
  }
  line({ c: color, w, p }) {
    const c = this.cv.getContext('2d');
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(p[0], p[1]);
    if (p.length < 4) c.lineTo(p[0] + 0.1, p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.stroke();
  }
  // One piece of a line from the artist's phone, in thousandths of the paper.
  stroke(id, v) {
    if (this.state !== 'draw' || !this.artist || this.artist.id !== id || v.r !== this.round) return;
    if (v.clear) { this.wipe(); return; }
    const p = String(v.p || '').split(',').slice(0, 400).map(Number);
    if (p.length < 2 || p.length % 2 || !p.every(Number.isFinite)) return;
    const l = {
      c: /^#[0-9a-f]{6}$/i.test(v.c) ? v.c : '#1b1d2a', w: clamp(Number(v.w) || 8, 2, 80),
      p: p.map((n, i) => clamp(n, 0, 1000) / 1000 * (i % 2 ? PAPER_H : PAPER_W))
    };
    if (this.lines.length > 6000) return;
    this.lines.push(l);
    this.line(l);
  }
  tick(dt) {
    this.left -= dt;
    if (this.state === 'rest') {
      if (this.left > 0) return;
      this.artist = null;
      while (this.artists.length && !this.artist) {
        const k = this.artists.shift();
        if (!k.offline) this.artist = k;
      }
      if (!this.artist) { this.done = true; return; }
      this.round++;
      this.wipe();
      this.emit('wipe');
      const pool = WORDS.filter(w => !this.used.has(w));
      this.options = [0, 1, 2].map(() => pool.splice(Math.floor(rand(0, pool.length)), 1)[0]);
      this.word = '';
      this.order2 = 0;
      for (const k of this.karts) { k.right = false; k.said = ''; k.close = false; k.botWait = rand(8, 15); }
      this.state = 'pick';
      this.left = PICK_TIME;
      this.emit('rush', this.artist);
    } else if (this.state === 'pick') {
      if (this.left <= 0 || this.artist.offline) this.choose(this.artist, 0);
    } else if (this.state === 'draw') {
      const waiting = this.karts.filter(k => k !== this.artist && !k.right);
      for (const k of waiting) {
        if (!this.auto(k) || (k.botWait -= dt) > 0) continue;
        k.botWait = rand(5, 11);
        const lines = this.lines.length, know = [0.1, 0.17, 0.26][this.lv] * clamp(1.4 - this.left / DRAW_TIME, 0.4, 1.3);
        if (lines > 3 && Math.random() < know) this.guess(k, this.word);
        else if (lines) this.guess(k, WORDS[Math.floor(rand(0, WORDS.length))]);
      }
      // Once every real guesser knows, computers do not hold up the game.
      const people = waiting.filter(k => !this.auto(k)), anyone = this.karts.some(k => k !== this.artist && !this.auto(k));
      if (this.left <= 0 || this.artist.offline || !waiting.length || (anyone && !people.length)) this.reveal();
    } else if (this.left <= 0) {
      this.state = 'rest';
    }
  }
  choose(k, i) {
    if (this.state !== 'pick' || k !== this.artist || !this.options[i]) return;
    this.word = this.options[i];
    this.used.add(this.word);
    this.state = 'draw';
    this.left = DRAW_TIME;
    this.emit('sfx', null, 'go');
  }
  guess(k, text) {
    const said = String(text ?? '').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16);
    if (!said || this.state !== 'draw' || k === this.artist || k.right) return;
    const a = plain(said), b = plain(this.word), hit = a === b || a === 'ה' + b;
    k.close = false;
    k.saidAt = this.time;
    if (!hit) {
      k.said = said;
      k.close = b.length > 3 && editDistance(a, b) === 1;
      this.emit('sfx', null, 'tick');
      return;
    }
    k.said = '';
    k.right = true;
    k.hits++;
    k.words++;
    const pts = Math.max(1, 5 - this.order2++);
    k.score += pts;
    this.artist.score += 2;
    this.pop(k.x, k.y - 90, `+${pts}`, '#7dff8a');
    this.pop(this.artist.x, this.artist.y - 90, '+2', '#ffd23f');
    this.emit('score', k);
    this.emit('guess', k);
    this.emit('sfx', null, 'pickup');
  }
  reveal() {
    this.state = 'show';
    this.left = 4;
    this.say(`${this.word}!`, 'small', this.karts.some(k => k.right) ? 'finish' : 'out');
  }
  isOver() { return !!this.done; }
  headline() { return this.round ? `ציור ${this.round} מתוך ${this.rounds}` : 'ציור וניחוש'; }
  subline() { return this.state === 'draw' ? `נשארו ${Math.max(0, Math.ceil(this.left))} שניות` : this.track.name; }
  hurry() { return false; }
  boardText(k) { return `${k === this.artist ? '✎ ' : k.right ? '✓ ' : ''}${k.score}`; }
  podiumText(k) { return `${k.score} נקודות`; }
  liveText(k) {
    if (this.state === 'pick') return k === this.artist ? 'בחרו מילה לציור' : `${this.artist.name} על הציור. תכף מנחשים`;
    if (this.state === 'show') return `המילה: ${this.word}`;
    if (this.state !== 'draw') return 'תכף מתחילים';
    return k === this.artist ? `ציירו: ${this.word}` : k.right ? 'ניחוש נכון!' : k.close ? 'קרוב מאוד!' : 'מה מצויר בטלוויזיה?';
  }
  extra(k) {
    const role = k !== this.artist ? (this.state === 'draw' && !k.right ? 'guess' : 'wait') : this.state === 'pick' ? 'pick' : this.state === 'draw' ? 'draw' : 'wait';
    return { r: this.round, role, words: role === 'pick' ? this.options.join() : '' };
  }
  // Letters appear one by one in the second half.
  hint() {
    const n = this.word.length, open = this.state === 'show' ? n : this.left < 12 && n > 3 ? 2 : this.left < 30 ? 1 : 0;
    return [...this.word].map((ch, i) => (i === 0 ? open > 0 : i === n - 1 ? open > 1 : open === n) ? ch : '');
  }
  drawUnder(c) {
    const w = 1500, h = 1125, x = CX - w / 2, y = CY - 610;
    c.fillStyle = '#7a4a26';
    roundRect(c, x - 34, y - 34, w + 68, h + 68, 36);
    c.fill();
    c.drawImage(this.cv, x, y, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (this.state === 'pick') {
      c.fillStyle = '#1d2038';
      c.font = '900 96px Rubik, Arial, sans-serif';
      c.fillText(`${this.artist.name}`, CX, y + h / 2 - 70);
      c.font = '700 70px Rubik, Arial, sans-serif';
      c.fillText('על הציור. בוחרים מילה…', CX, y + h / 2 + 50);
    }
    if (this.state === 'draw' || this.state === 'show') {
      const letters = this.hint(), s = 104;
      letters.forEach((ch, i) => { // right to left
        const lx = CX + ((letters.length - 1) / 2 - i) * s;
        c.fillStyle = ch ? '#ffd23f' : 'rgba(255,255,255,.9)';
        roundRect(c, lx - 45, y - 146, 90, 100, 14);
        c.fill();
        c.fillStyle = '#1d2038';
        c.font = '900 76px Rubik, Arial, sans-serif';
        c.fillText(ch, lx, y - 92);
      });
    }
  }
  drawOver(c, alpha, t, S) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 46px Rubik, Arial, sans-serif';
    for (const k of this.karts) {
      const text = k.right ? '✓' : k === this.artist ? '✎' : this.time - k.saidAt < 6 ? k.said : '';
      if (!text) continue;
      const w = Math.min(290, c.measureText(text).width + 50), y = k.y - 150;
      c.fillStyle = k.right ? '#1fae58' : k === this.artist ? '#ffd23f' : '#fff';
      roundRect(c, k.x - w / 2, y - 38, w, 76, 24);
      c.fill();
      c.fillStyle = k.right ? '#fff' : '#1d2038';
      c.fillText(text, k.x, y + 3, 260);
    }
    super.drawOver(c, alpha, t, S);
  }
}
Object.assign(MINIS, { chairs: Chairs, floor: Collapse, simon: Simon, draw: DrawGuess });

/* ===================== SURPRISE WHEEL ===================================== */
/* `on` = where it makes sense: drive, aim, or any game (points need a series). */
const TWISTS = {
  plain: { name: 'בלי הפתעות', hint: 'הפעם משחקים רגיל', color: '#7d86ad', on: 'any' },
  mirror: { name: 'היגוי הפוך', hint: 'ימין זה שמאל ושמאל זה ימין', color: '#a35bf5', on: 'drive aim' },
  giant: { name: 'קארטים ענקיים', hint: 'כולם גדולים וצפוף', color: '#f0413a', on: 'drive' },
  tiny: { name: 'קטנים וזריזים', hint: 'קארטים זעירים ומהירים', color: '#1fae58', on: 'drive' },
  ice: { name: 'רצפה חלקה', hint: 'מחליקים בכל פנייה', color: '#2fa8e0', on: 'drive' },
  dark: { name: 'חושך', hint: 'רואים רק מה שקרוב', color: '#3d4268', on: 'drive aim' },
  double: { name: 'ניקוד כפול', hint: 'כל הנקודות בסיבוב הזה נספרות פעמיים', color: '#ff8a1f', on: 'points' },
  steal: { name: 'גניבת נקודות', hint: 'המקום הראשון לוקח 5 נקודות מהמוביל', color: '#d6408f', on: 'points' }
};
function twistsFor(mode, points) {
  const pad = MODES[mode].pad;
  const list = Object.keys(TWISTS).filter(id => {
    const on = TWISTS[id].on;
    // Darkness would hide the falling tiles completely; size changes nothing there.
    return on === 'any' || (on === 'points' ? points : on.split(' ').includes(pad) && !(mode === 'floor' && id === 'dark'));
  });
  return list.length > 1 ? list : [];
}
/* Draws the wheel turned by `angle`; the pointer is at the top. */
function drawWheel(cv, ids, angle) {
  const c = cv.getContext('2d'), R = cv.width / 2, step = TAU / ids.length;
  c.clearRect(0, 0, cv.width, cv.height);
  c.save();
  c.translate(R, R);
  c.rotate(angle);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.direction = 'rtl';
  c.font = `900 ${R * 0.092}px Rubik, Arial, sans-serif`;
  ids.forEach((id, i) => {
    c.fillStyle = TWISTS[id].color;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, R - 8, i * step, (i + 1) * step);
    c.closePath();
    c.fill();
    c.strokeStyle = '#fff8e7';
    c.lineWidth = 6;
    c.stroke();
    c.save();
    c.rotate((i + 0.5) * step);
    c.translate(R * 0.6, 0);
    if (Math.cos(angle + (i + 0.5) * step) < 0) c.rotate(Math.PI); // never upside down
    c.fillStyle = '#fff';
    c.fillText(TWISTS[id].name, 0, 0, R * 0.68);
    c.restore();
  });
  c.fillStyle = '#ffd23f';
  c.beginPath();
  c.arc(0, 0, R * 0.13, 0, TAU);
  c.fill();
  c.restore();
}

/* ===================== AWARDS ============================================= */
const AWARDS = [
  ['aim', 'עין של צלף', n => n === 1 ? 'פגיעה אחת' : `${n} פגיעות`],
  ['bump', 'שק החבטות', n => n === 1 ? 'חבטה אחת' : `${n} חבטות`],
  ['out', 'הכי הרבה פסילות', n => n === 1 ? 'פסילה אחת' : `${n} פסילות`],
  ['win', 'הכי הרבה ניצחונות', n => n === 1 ? 'ניצחון אחד' : `${n} ניצחונות`],
  ['bite', 'רעב במיוחד', n => n === 1 ? 'נשיכה אחת' : `${n} נשיכות`],
  ['bull', 'שעון שוויצרי', n => n === 1 ? 'עצירה מדויקת אחת' : `${n} עצירות מדויקות`],
  ['guess', 'ניחוש מהיר', n => n === 1 ? 'ציור אחד' : `${n} ציורים`],
  ['crowd', 'הקהל הכי רועש', n => n === 1 ? 'התערבות אחת' : `${n} התערבויות`],
  ['early', 'אצבע עצבנית', n => n === 1 ? 'לחיצה מוקדמת אחת' : `${n} לחיצות מוקדמות`],
  ['boost', 'רגל על הגז', n => n === 1 ? 'האצה אחת' : `${n} האצות`]
];
/* Up to four awards; everybody gets one before anybody gets two. */
function giveAwards(stats, people) {
  const got = new Map(), out = [];
  const ranked = AWARDS.map(a => {
    const best = people.map(p => ({ p, n: stats.get(p.id)?.[a[0]] || 0 })).filter(o => o.n > 0).sort((x, y) => y.n - x.n);
    return { a, best };
  }).filter(o => o.best.length);
  for (let round = 0; round < 2; round++) {
    for (const { a, best } of ranked) {
      const top = best.find(o => o.n === best[0].n && (got.get(o.p.id) || 0) <= round);
      if (!top || out.length >= 4 || out.some(o => o.title === a[1])) continue;
      got.set(top.p.id, (got.get(top.p.id) || 0) + 1);
      out.push({ title: a[1], who: top.p, text: a[2](top.n) });
    }
  }
  return out;
}

/* ===================== ANNOUNCER ========================================== */
/* The browser's own Hebrew voice, when the device has one. */
class Voice {
  constructor(music) {
    this.music = music;
    this.on = localStore.get('kp-voice') !== '0';
    this.voice = null;
    this.api = window.speechSynthesis;
    const find = () => {
      this.voice = this.api?.getVoices().find(v => /^(he|iw)\b/i.test(v.lang)) || null;
      this.onChange?.();
    };
    this.api?.addEventListener?.('voiceschanged', find);
    find();
  }
  setOn(on) { this.on = on; localStore.set('kp-voice', on ? '1' : '0'); if (!on) this.api?.cancel(); }
  // Unimportant lines are dropped while another one is still being spoken.
  say(text, important = false) {
    if (!this.on || !this.voice || !text) return;
    if (this.api.speaking || this.api.pending) {
      if (!important) return;
      this.api.cancel();
    }
    const u = new SpeechSynthesisUtterance(String(text).replace(/[\u2066-\u2069]/g, ''));
    u.voice = this.voice;
    u.lang = this.voice.lang;
    u.rate = 1.08;
    u.onstart = () => this.music.duck(true);
    u.onend = u.onerror = () => this.music.duck(false);
    this.api.speak(u);
  }
}

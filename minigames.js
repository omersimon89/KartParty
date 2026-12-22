/* ==========================================================================
   KartParty mini-games. Loaded after game.js on the TV.
   MiniGame  - arena games that drive with the normal kart physics
   QuickGame - reaction games: no driving, one big button on the phone
   Each class owns its rules, its computer players and its own drawing.
   ========================================================================== */
const CX = 1800, CY = 1220; // middle of the world

Object.assign(THEMES, {
  sumo: { ...THEMES.arena, ground: '#c43d1b', dots: ['#e8622a', '#ffb13d', '#a52d12', '#ffd23f'], grip: 0.62, root: 3 },
  throne: { ...THEMES.arena, ground: '#23366e', road: '#39508f', road2: '#425a9c', wall: ['#ffd23f', '#7a4fd0'], dots: ['#2c4282', '#1d2d5c', '#ffd23f'], root: 7 },
  bomb: { ...THEMES.arena, ground: '#3a3f52', road: '#5b6178', road2: '#656c85', wall: ['#ffd23f', '#1b1d2a'], dots: ['#464c62', '#2f3344', '#ffd23f'], root: 2 },
  pitch: { ...THEMES.arena, ground: '#2d6b3a', road: '#3f9a4c', road2: '#47a655', wall: ['#ffffff', '#2f7df6'], dots: ['#357a43', '#28602f', '#ffffff'], root: 0 },
  studio: { ...THEMES.arena, ground: '#e9e3f2', road: '#fbf8ff', road2: '#f1ecf8', wall: ['#ff74b8', '#1fd0d6'], dots: ['#ff74b8', '#1fd0d6', '#ffd02e', '#a35bf5'], root: 7 },
  street: { ...THEMES.meadow, root: 0 },
  west: { ...THEMES.desert, root: 2 },
  rope: { ...THEMES.meadow, ground: '#5fb04f', root: 7 },
  fair: { ...THEMES.arena, ground: '#26305e', dots: ['#313d74', '#ffd23f', '#ff74b8'], root: 0 }
});

/* --- stages ------------------------------------------------------------- */
function rectStage(id, theme, w, h, floor) {
  return Object.assign(
    buildArena({ x0: CX - w / 2, x1: CX + w / 2, y0: CY - h / 2, y1: CY + h / 2, r: 230, blocks: [] }),
    { id, name: MODES[id].name, theme: THEMES[theme], pads: [], slicks: [], boxes: [], floor });
}
function openStage(id, theme, paint, start) {
  return { id, name: MODES[id].name, theme: THEMES[theme], arena: { blocks: [] }, pads: [], slicks: [], boxes: [], contact: () => null, paint, start };
}
/* Trees, rocks... on both sides of the playing strip. */
function border(c, decor, y0, y1, rnd) {
  const things = [];
  for (let i = 0; i < 260; i++) {
    const y = rnd() * WORLD_H;
    if (y > y0 && y < y1) continue;
    things.push({ x: rnd() * WORLD_W, y, r: 28 + rnd() * 24, v: rnd() });
  }
  things.sort((a, b) => a.y - b.y).forEach(t => DECOR[decor](c, t, rnd));
}
const LANE = 125, RUN_FROM = 640, RUN_TO = 2980;

const STAGES = {
  sumo: () => openStage('sumo', 'sumo', (c, rnd) => {
    // Lava with glowing cracks; the shrinking platform is drawn live.
    c.lineWidth = 9;
    for (let i = 0; i < 90; i++) {
      let x = rnd() * WORLD_W, y = rnd() * WORLD_H;
      c.strokeStyle = ['#ff8a2b', '#ffc33d', '#9c2a10'][i % 3];
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 5; j++) c.lineTo(x += rnd() * 160 - 80, y += rnd() * 160 - 80);
      c.stroke();
    }
  }, (i, n) => {
    const a = (i / n) * TAU + 0.4;
    return { x: CX + Math.cos(a) * 520, y: CY + Math.sin(a) * 520, a: a + Math.PI, idx: 0 };
  }),
  crown: () => rectStage('crown', 'throne', 2100, 1450),
  bomb: () => rectStage('bomb', 'bomb', 1900, 1350),
  paint: () => rectStage('paint', 'studio', 1880, 1320),
  soccer: () => rectStage('soccer', 'pitch', 2100, 1350, (c, A) => {
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(CX, A.y0); c.lineTo(CX, A.y1);
    c.moveTo(CX + 210, CY); c.arc(CX, CY, 210, 0, TAU);
    c.stroke();
    for (const [x, s] of [[A.x0, 1], [A.x1, -1]]) c.strokeRect(s > 0 ? x : x - 300, CY - 370, 300, 740);
  }),
  light: () => openStage('light', 'street', (c, rnd) => {
    border(c, 'trees', 560, 1950, rnd);
    c.fillStyle = '#4a4d63';
    c.fillRect(0, CY - LANE * 4 + 60, WORLD_W, LANE * 8);
    c.fillStyle = '#fff';
    c.fillRect(0, CY - LANE * 4 + 48, WORLD_W, 12);
    c.fillRect(0, CY + LANE * 4 + 60, WORLD_W, 12);
    c.strokeStyle = 'rgba(255,255,255,.4)';
    c.lineWidth = 5;
    c.setLineDash([40, 40]);
    for (let i = 1; i < 8; i++) {
      c.beginPath();
      c.moveTo(0, CY - LANE * 4 + 60 + i * LANE);
      c.lineTo(WORLD_W, CY - LANE * 4 + 60 + i * LANE);
      c.stroke();
    }
    c.setLineDash([]);
    c.fillRect(RUN_FROM + 45, CY - LANE * 4 + 60, 10, LANE * 8);
    const q = LANE / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 32; j++) {
      c.fillStyle = (i + j) % 2 ? '#fff' : '#16182a';
      c.fillRect(RUN_TO + i * q, CY - LANE * 4 + 60 + j * q, q, q);
    }
  }, (i, n) => ({ x: RUN_FROM, y: CY + 60 + (i - (n - 1) / 2) * LANE, a: 0, idx: 0 })),
  west: () => openStage('west', 'west', (c, rnd) => {
    border(c, 'desert', 560, 1900, rnd);
    c.fillStyle = '#c98f47';
    c.fillRect(0, 1450, WORLD_W, 260);
    c.fillStyle = '#7a4a26';
    c.fillRect(0, 930, WORLD_W, 26);
    for (let x = 60; x < WORLD_W; x += 240) c.fillRect(x, 890, 26, 110);
  }, (i, n) => ({ x: CX + (i - (n - 1) / 2) * Math.min(330, 2500 / n), y: 1570, a: -Math.PI / 2, idx: 0 })),
  tug: () => openStage('tug', 'rope', (c, rnd) => {
    border(c, 'trees', 760, 1700, rnd);
    c.fillStyle = '#6b4a2d';
    c.beginPath();
    c.ellipse(CX, CY + 10, 180, 270, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#8a6238';
    c.beginPath();
    c.ellipse(CX, CY + 4, 150, 230, 0, 0, TAU);
    c.fill();
    TEAMS.forEach((t, i) => {
      c.fillStyle = t.color;
      c.fillRect(CX + (i ? 1 : -1) * TUG_WIN - 8, CY - 270, 16, 540);
    });
  }, () => ({ x: CX, y: CY, a: 0, idx: 0 })),
  shoot: () => openStage('shoot', 'fair', c => {
    c.fillStyle = '#5a2f86';
    c.fillRect(CX - 1330, CY - 640, 2660, 1130);
    c.fillStyle = 'rgba(255,255,255,.07)';
    for (let i = 0; i < 14; i += 2) c.fillRect(CX - 1330 + i * 190, CY - 640, 190, 1130);
    for (let i = 0; i < 28; i++) { // striped awning
      c.fillStyle = i % 2 ? '#fff' : '#e8362f';
      c.beginPath();
      c.roundRect(CX - 1330 + i * 95, CY - 720, 95, 120, [0, 0, 45, 45]);
      c.fill();
    }
    c.fillStyle = '#8a5a2f';
    c.fillRect(CX - 1370, CY + 480, 2740, 60);
  }, (i, n) => ({ x: CX + (i - (n - 1) / 2) * 280, y: CY + 640, a: -Math.PI / 2, idx: 0 }))
};

/* ===================== ARENA GAMES ======================================== */
class MiniGame extends Race {
  constructor(stage, entrants, opts, seconds) {
    super(stage, entrants, opts);
    this.lives = false;     // no balloons to lose here
    this.now = opts.now || (() => Date.now());
    this.countdown = 6;     // time to read the rules
    this.deadline = seconds;
    this.hold = 0;          // > 0: everything is frozen (kick-off)
    this.dash = 3.5;        // seconds between dashes, 0 = no dash button
    this.pops = [];
    if (stage.arena.x0) this.frame = { x: CX, y: CY, w: stage.arena.x1 - stage.arena.x0 + 220, h: stage.arena.y1 - stage.arena.y0 + 240 };
  }
  makeKart(e, i, n) {
    const k = super.makeKart(e, i, n);
    k.balloons = 0;
    k.recharge = 1;
    return k;
  }
  say(text, cls = 'small', sfx = '') { this.emit('say', null, { text, cls, sfx }); }
  pop(x, y, text, color = '#fff') { this.pops.push({ x, y, text, color, age: 0 }); }
  alive() { return this.karts.filter(k => !k.out); }
  near(k, list) {
    let best = null, bd = Infinity;
    for (const o of list) {
      const d = Math.hypot(o.x - k.x, o.y - k.y);
      if (o !== k && d < bd) { bd = d; best = o; }
    }
    return best;
  }

  step(dt) {
    for (const p of this.pops) p.age += dt;
    this.pops = this.pops.filter(p => p.age < 1.1);
    if (this.hold > 0 && this.phase === 'race') {
      this.hold -= dt;
      this.time += dt;
      this.deadline += dt;
      for (const k of this.karts) { k.ox = k.x; k.oy = k.y; k.oa = k.a; }
      return;
    }
    super.step(dt);
    if (this.phase !== 'race' || this.endAt !== Infinity) return;
    if (this.dash) {
      for (const k of this.karts) {
        if (k.item || k.out || (k.recharge -= dt) > 0) continue;
        k.item = 'turbo';
        k.botUse = rand(0.4, 2.5);
      }
    }
    this.tick(dt);
  }
  tick() {}

  useItem(k) { // the only item here is the dash
    if (!k.item || k.out || this.phase !== 'race') return;
    k.item = null;
    k.recharge = this.dash;
    this.boost(k, 0.6, 'dash');
  }

  /* --- ranking: still in > left last; then score; then hits --- */
  updateRanks() {
    this.leadProg = 0;
    this.order = this.karts.slice().sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || (a.out ? b.out - a.out : 0) || b.score - a.score || b.hits - a.hits);
    this.order.forEach((k, i) => { k.rank = i + 1; });
  }
  isOver() { return false; }
  // For elimination games: one side left, or every person already out.
  lastStanding() {
    const people = this.karts.filter(k => !k.bot && !k.offline);
    return new Set(this.alive().map(k => (this.teams ? k.team : k.id))).size <= 1 || (people.length > 0 && people.every(k => k.out));
  }
  checkEnd() {
    if (this.endAt === Infinity && (this.time >= this.deadline || this.isOver())) {
      this.endAt = this.time + 1.8;
      this.say('סוף!', '', 'whistle');
    }
    if (this.time > this.endAt) {
      this.phase = 'over';
      this.updateRanks();
      this.results = this.order.slice();
      this.emit('end');
    }
  }

  /* --- texts --- */
  clock() {
    const t = clamp(Math.ceil(this.deadline - (this.phase === 'countdown' ? 0 : this.time)), 0, 999);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }
  headline() { return this.clock(); }
  subline() { return this.track.name; }
  boardText(k) { return k.out ? 'בחוץ' : String(Math.floor(k.score)); }
  podiumText(k) { return `${Math.floor(k.score)} נקודות`; }
  liveText(k) { return k.out ? 'נפלתם! צפו בטלוויזיה' : `מקום ${k.rank}`; }
  hurry() { return this.phase === 'race' && this.deadline - this.time < 12; }

  /* --- computer players --- */
  driveTo(k, x, y) {
    const diff = wrapAngle(Math.atan2(y - k.y, x - k.x) - k.a);
    return { steer: clamp(diff * 3, -1, 1), drift: false, gas: true, brake: Math.abs(diff) > 1.4 && k.vf > 170 };
  }
  // Best of twelve directions: far from the threat, away from walls.
  flee(k, from) {
    let best = null, top = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, x = k.x + Math.cos(a) * 330, y = k.y + Math.sin(a) * 330;
      const score = Math.hypot(x - from.x, y - from.y) - (this.track.contact(x, y, 40) ? 450 : 0) -
        Math.hypot(x - CX, y - CY) * 0.25 - Math.abs(wrapAngle(a - k.a)) * 45;
      if (score > top) { top = score; best = { x, y }; }
    }
    return this.driveTo(k, best.x, best.y);
  }

  /* --- drawing --- */
  drawUnder() {}
  drawOver(c) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 64px Rubik, Arial, sans-serif';
    c.lineJoin = 'round';
    for (const p of this.pops) {
      c.globalAlpha = clamp(2.2 - p.age * 2, 0, 1);
      c.lineWidth = 12;
      c.strokeStyle = '#1d2038';
      c.strokeText(p.text, p.x, p.y - 50 - p.age * 70);
      c.fillStyle = p.color;
      c.fillText('\u200e' + p.text, p.x, p.y - 50 - p.age * 70);
    }
    c.globalAlpha = 1;
  }
}

/* 1. Push everybody off a platform that keeps shrinking. */
class Sumo extends MiniGame {
  constructor(s, e, o) {
    super(s, e, o, 80);
    this.shove = 1.75;
    this.dash = 3;
    this.radius = 780;
    this.frame = { x: CX, y: CY, w: 1900, h: 1720 };
  }
  paceOf() { return 0.78; }
  touch(a, b) { a.foe = b; a.foeAt = this.time; b.foe = a; b.foeAt = this.time; }
  tick() {
    this.radius = 780 - clamp((this.time - 5) / 62, 0, 1) * 650;
    for (const k of this.alive()) {
      if (Math.hypot(k.x - CX, k.y - CY) < this.radius + 8 || this.alive().length < 2) continue;
      k.out = this.time;
      k.item = null;
      const by = k.foe && this.time - k.foeAt < 2.5 && !this.sameTeam(k, k.foe) ? k.foe : null;
      if (by) { by.hits++; by.score++; }
      this.emit('out', k, by);
    }
  }
  isOver() { return this.lastStanding(); }
  boardText(k) { return k.out ? 'בחוץ' : k.score ? `הפיל ${k.score}` : ''; }
  podiumText(k) { return `${k.out ? `החזיק ${Math.round(k.out)} שניות` : 'שרד עד הסוף'}, הפיל ${k.hits}`; }
  thinkBattle(k) {
    const d = Math.hypot(k.x - CX, k.y - CY) || 1, ahead = Math.hypot(k.x + k.vx * 0.55 - CX, k.y + k.vy * 0.55 - CY);
    if (ahead > this.radius - 95) {
      k.use = false;
      const r = this.driveTo(k, CX, CY);
      return { ...r, brake: r.brake || (k.vf > 90 && ahead > this.radius - 20) };
    }
    // Attack rivals that stand further out than we do.
    const foe = this.near(k, this.rivals(k).filter(o => Math.hypot(o.x - CX, o.y - CY) > d - 60)) || this.near(k, this.rivals(k));
    if (!foe) return this.driveTo(k, CX, CY);
    const diff = Math.abs(wrapAngle(Math.atan2(foe.y - k.y, foe.x - k.x) - k.a));
    if (k.use) k.use = diff < 0.35 && Math.hypot(foe.x - k.x, foe.y - k.y) < 330 && d < this.radius - 230;
    return this.driveTo(k, foe.x + foe.vx * 0.2, foe.y + foe.vy * 0.2);
  }
  drawUnder(c, alpha, t) {
    const disc = (dy, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(CX, CY + dy, Math.max(1, r), 0, TAU); c.fill(); };
    const R = this.radius;
    disc(40, R + 24, 'rgba(60,10,0,.45)');
    for (let h = 32; h > 0; h -= 8) disc(h, R + 10, '#2b2e48');
    disc(0, R + 10, '#e8362f');
    disc(0, R - 8, '#f2dfb4');
    disc(0, R * 0.62, '#e6cd98');
    disc(0, R * 0.6, '#f2dfb4');
    if (this.time > 5 && this.phase === 'race') {
      c.strokeStyle = `rgba(232,54,47,${0.35 + 0.3 * Math.sin(t * 6)})`;
      c.lineWidth = 34;
      c.beginPath();
      c.arc(CX, CY, Math.max(20, R - 26), 0, TAU);
      c.stroke();
    }
  }
}

/* 2. Hold the crown longer than anyone else. Bump the holder to steal it. */
class Crown extends MiniGame {
  constructor(s, e, o) { super(s, e, o, 60); this.crown = { x: CX, y: CY, by: null, wait: 0 }; }
  paceOf(k) { return this.crown?.by === k ? 0.93 : 1; }
  give(k) {
    const w = this.crown;
    w.by = k;
    w.wait = 1.1;
    this.emit('crown', k);
  }
  touch(a, b) {
    const w = this.crown;
    if (this.phase !== 'race' || w.wait > 0 || !w.by || this.sameTeam(a, b)) return;
    if (w.by === a) this.give(b);
    else if (w.by === b) this.give(a);
  }
  tick(dt) {
    const w = this.crown;
    w.wait -= dt;
    if (w.by) { w.by.score += dt; w.x = w.by.x; w.y = w.by.y; return; }
    const k = this.near(w, this.karts);
    if (k && Math.hypot(k.x - w.x, k.y - w.y) < 62) this.give(k);
  }
  lights() { return [...super.lights(), { x: this.crown.x, y: this.crown.y, r: 200 }]; }
  boardText(k) { return `${k.score.toFixed(1)}`; }
  podiumText(k) { return `${k.score.toFixed(1)} שניות עם הכתר`; }
  liveText(k) { return this.crown.by === k ? 'הכתר אצלכם! ברחו!' : `מקום ${k.rank} · ${k.score.toFixed(0)} שניות`; }
  thinkBattle(k) {
    const w = this.crown;
    if (w.by === k) return this.flee(k, this.near(k, this.rivals(k)) || { x: CX, y: CY });
    if (w.by && this.sameTeam(w.by, k)) { // guard a team mate
      const foe = this.near(w.by, this.rivals(k));
      if (foe) return this.driveTo(k, foe.x, foe.y);
    }
    const o = w.by || w;
    return this.driveTo(k, o.x + (o.vx || 0) * 0.25, o.y + (o.vy || 0) * 0.25);
  }
  drawOver(c, alpha, t, S) {
    const w = this.crown, k = w.by;
    const x = k ? lerp(k.ox, k.x, alpha) : w.x, y = (k ? lerp(k.oy, k.y, alpha) - 36 * S : w.y) + Math.sin(t * 5) * 5;
    c.save();
    c.translate(x, y);
    c.scale(1.5 * S, 1.5 * S);
    if (!k) { c.fillStyle = 'rgba(255,230,120,.35)'; c.beginPath(); c.arc(0, -4, 34 + Math.sin(t * 6) * 4, 0, TAU); c.fill(); }
    c.fillStyle = '#ffd23f';
    c.strokeStyle = '#8a5a00';
    c.lineWidth = 2.5;
    c.lineJoin = 'round';
    c.beginPath();
    [[-18, 8], [-21, -14], [-9, -4], [0, -20], [9, -4], [21, -14], [18, 8]].forEach(p => c.lineTo(...p));
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#f0413a';
    for (const i of [-10, 0, 10]) { c.beginPath(); c.arc(i, 3, 2.6, 0, TAU); c.fill(); }
    c.restore();
    super.drawOver(c, alpha, t, S);
  }
}

/* 3. Pass the bomb by touching somebody before it goes off. */
class Bomb extends MiniGame {
  constructor(s, e, o) { super(s, e, o, 150); this.holder = null; this.fuse = 0; this.full = 1; this.wait = 0; this.gap = 0.6; }
  paceOf(k) { return this.holder === k ? 1.13 : 1; }
  pass(k) {
    this.from = this.holder;
    this.holder = k;
    this.wait = 0.55;
    this.emit('bomb', k);
  }
  touch(a, b) {
    if (this.phase !== 'race' || !this.holder || this.wait > 0) return;
    if (this.holder === a) this.pass(b);
    else if (this.holder === b) this.pass(a);
  }
  tick(dt) {
    this.wait -= dt;
    if (!this.holder) {
      if ((this.gap -= dt) > 0) return;
      const list = this.alive();
      this.fuse = this.full = rand(6, 10);
      this.pass(list[Math.floor(rand(0, list.length))]);
      return;
    }
    const before = this.fuse;
    this.fuse -= dt;
    const every = this.fuse < 2.5 ? 0.25 : 0.7;
    if (Math.floor(before / every) !== Math.floor(this.fuse / every)) this.emit('sfx', null, 'tick');
    if (this.fuse > 0) return;
    const k = this.holder;
    k.out = this.time;
    k.item = null;
    this.holder = null;
    this.gap = 1.6;
    this.emit('sfx', null, 'boom');
    this.emit('out', k);
    for (const o of this.alive()) { // the blast throws nearby karts away
      const dx = o.x - k.x, dy = o.y - k.y, d = Math.hypot(dx, dy) || 1;
      if (d < 380) { o.vx += (dx / d) * (420 - d); o.vy += (dy / d) * (420 - d); }
    }
  }
  isOver() { return this.lastStanding(); }
  headline() { return `נשארו ${this.alive().length}`; }
  hurry() { return this.phase === 'race' && this.alive().length <= 2; }
  boardText(k) { return k.out ? 'בום!' : this.holder === k ? 'פצצה' : ''; }
  podiumText(k) { return k.out ? `החזיק ${Math.round(k.out)} שניות` : 'שרד עד הסוף'; }
  liveText(k) { return k.out ? 'בום! צפו בטלוויזיה' : this.holder === k ? 'הפצצה אצלכם! געו במישהו!' : 'ברחו מהפצצה!'; }
  thinkBattle(k) {
    if (this.holder === k) {
      const foe = this.near(k, this.rivals(k).filter(o => o !== this.from || this.wait < 0));
      if (foe) return this.driveTo(k, foe.x + foe.vx * 0.3, foe.y + foe.vy * 0.3);
    }
    const h = this.holder;
    if (!h || Math.hypot(h.x - k.x, h.y - k.y) > 700) { k.use = false; return this.flee(k, h || { x: CX, y: CY }); }
    if (k.use) k.use = Math.hypot(h.x - k.x, h.y - k.y) < 320;
    return this.flee(k, { x: h.x + h.vx * 0.2, y: h.y + h.vy * 0.2 });
  }
  drawOver(c, alpha, t, S) {
    const k = this.holder;
    if (k) {
      const hot = 1 - this.fuse / this.full, x = lerp(k.ox, k.x, alpha), y = lerp(k.oy, k.y, alpha) - 34 * S;
      const s = S * (1.25 + 0.22 * Math.sin(t * (8 + hot * 26)));
      c.fillStyle = `rgba(232,54,47,${0.18 + 0.18 * Math.sin(t * (8 + hot * 26))})`;
      c.beginPath();
      c.arc(x, y + 34 * S, 95 * S, 0, TAU);
      c.fill();
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.fillStyle = hot > 0.7 && Math.sin(t * 30) > 0 ? '#e8362f' : '#1b1d2a';
      c.beginPath();
      c.arc(0, 0, 17, 0, TAU);
      c.fill();
      c.strokeStyle = '#d9b27a';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(8, -14);
      c.quadraticCurveTo(14, -24, 20, -20);
      c.stroke();
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.arc(20, -20, 5 + Math.sin(t * 40) * 2, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)';
      c.beginPath();
      c.arc(-6, -6, 4, 0, TAU);
      c.fill();
      c.restore();
    }
    super.drawOver(c, alpha, t, S);
  }
}

/* 4. Two teams, one giant ball. First to three, or the lead after 100 seconds. */
const GOAL = 235, BALL_R = 60, GOALS_TO_WIN = 3;
class Soccer extends MiniGame {
  constructor(s, e, o) {
    super(s, e, o, 100);
    this.goals = [0, 0];
    this.ball = this.newBall();
    this.frame.w += 260;
  }
  newBall() { return { x: CX, y: CY, ox: CX, oy: CY, vx: 0, vy: 0, spin: 0, last: null, r: BALL_R }; }
  goalY() { return CY; } // the middle of a side's goal
  // Red defends the left goal, blue the right one.
  spot(team, slot) {
    const s = team ? 1 : -1;
    return { x: CX + s * (360 + Math.floor(slot / 3) * 230), y: CY + [0, -260, 260][slot % 3], a: team ? Math.PI : 0 };
  }
  makeKart(e, i, n) {
    const k = super.makeKart(e, i, n);
    this.slots ||= [0, 0];
    k.slot = this.slots[k.team]++;
    const p = this.spot(k.team, k.slot);
    return Object.assign(k, p, { ox: p.x, oy: p.y, oa: p.a });
  }
  step(dt) {
    if (this.ball) { this.ball.ox = this.ball.x; this.ball.oy = this.ball.y; }
    super.step(dt);
  }
  tick(dt) { this.roll(this.ball, dt); }
  roll(b, dt) {
    const A = this.track.arena, R = b.r, team = b.x > CX ? 1 : 0;
    const f = Math.exp(-0.42 * dt);
    b.vx *= f;
    b.vy *= f;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.spin += (b.vx * dt) / R;
    for (const k of this.karts) {
      const dx = b.x - k.x, dy = b.y - k.y, d = Math.hypot(dx, dy) || 1;
      if (d > R + KART_R * this.size) continue;
      const nx = dx / d, ny = dy / d, rel = (k.vx - b.vx) * nx + (k.vy - b.vy) * ny;
      b.x = k.x + nx * (R + KART_R * this.size);
      b.y = k.y + ny * (R + KART_R * this.size);
      if (rel <= 0) continue;
      const kick = rel * 1.35 + 45;
      b.vx += nx * kick;
      b.vy += ny * kick;
      k.vx -= nx * rel * 0.25;
      k.vy -= ny * rel * 0.25;
      if (b.last !== k) b.prev = b.last;
      b.last = k;
      if (rel > 60 && k.bumpWait <= 0) { k.bumpWait = 0.2; this.emit('kick', k); }
    }
    const v = Math.hypot(b.vx, b.vy);
    if (v > 1150) { b.vx *= 1150 / v; b.vy *= 1150 / v; }
    const mouth = Math.abs(b.y - this.goalY(team)) < GOAL - R * 0.6;
    if (mouth && (b.x < A.x0 + R || b.x > A.x1 - R)) {
      if (b.x < A.x0 - 15 || b.x > A.x1 + 15) this.goal(b.x < CX ? 1 : 0, b);
      return;
    }
    const c = this.track.contact(b.x, b.y, R);
    if (c) {
      b.x -= c.nx * c.over;
      b.y -= c.ny * c.over;
      const vn = b.vx * c.nx + b.vy * c.ny;
      if (vn > 0) { b.vx -= 1.75 * vn * c.nx; b.vy -= 1.75 * vn * c.ny; }
      if (vn > 90) this.emit('sfx', null, 'bounce');
      // Never leave the ball glued to a wall.
      b.vx += (CX - b.x) * 0.25 * dt;
      b.vy += (CY - b.y) * 0.25 * dt;
    }
  }
  goal(team) {
    this.goals[team]++;
    const b = this.ball;
    const by = b.last && b.last.team === team ? b.last : b.prev && b.prev.team === team ? b.prev : null;
    if (by) by.score++;
    this.emit('spark', null, { x: b.x, y: b.y, n: 60, speed: 520, colors: [TEAMS[team].color, '#fff', '#ffd23f'] });
    this.say(by ? `גול של ${by.name}!` : 'גול!', 'small', 'finish');
    if (this.goals[team] >= GOALS_TO_WIN) return;
    this.hold = 1.7;
    this.ball = this.newBall();
    for (const k of this.karts) {
      const p = this.spot(k.team, k.slot);
      Object.assign(k, p, { ox: p.x, oy: p.y, oa: p.a, vx: 0, vy: 0, vf: 0, drift: 0, boost: 0, spin: 0 });
    }
  }
  isOver() { return Math.max(...this.goals) >= GOALS_TO_WIN; }
  target() { return this.ball; }
  updateRanks() {
    const g = this.goals || [0, 0], lead = g[0] === g[1] ? -1 : g[0] > g[1] ? 0 : 1;
    this.leadProg = 0;
    this.order = this.karts.slice().sort((a, b) => (b.team === lead) - (a.team === lead) || b.score - a.score);
    this.order.forEach((k, i) => { k.rank = i + 1; });
  }
  sides() { return this.goals; }
  lights() { return [...super.lights(), { x: this.ball.x, y: this.ball.y, r: 260 }]; }
  headline() { return `${TEAMS[0].name} ${this.goals[0]} : ${this.goals[1]} ${TEAMS[1].name}`; }
  subline() { return this.clock(); }
  boardText(k) { return k.score ? '⚽'.repeat(Math.min(3, k.score)) : ''; }
  podiumText(k) { return k.score === 1 ? 'גול אחד' : `${k.score} גולים`; }
  liveText(k) { return `${TEAMS[k.team].name}: ${this.goals[k.team]} מול ${this.goals[1 - k.team]}`; }
  thinkBattle(k) {
    const b = this.target(k), A = this.track.arena, goalX = k.team ? A.x0 : A.x1, ownX = k.team ? A.x1 : A.x0;
    const mates = this.karts.filter(o => o.team === k.team);
    const px = b.x + b.vx * 0.3, py = b.y + b.vy * 0.3;
    // The last one of a bigger team stays home unless the ball comes close.
    if (mates.length > 1 && k === mates[mates.length - 1] && Math.abs(b.x - ownX) > 900) {
      return this.driveTo(k, ownX + Math.sign(CX - ownX) * 330 + Math.sin(this.time * 1.3) * 120, CY + clamp(b.y - CY, -260, 260));
    }
    const gx = goalX - px, gy = this.goalY(1 - k.team) - py, gd = Math.hypot(gx, gy) || 1;
    const behind = ((k.x - px) * gx + (k.y - py) * gy) / gd; // negative = we are behind the ball
    if (k.use) k.use = behind < -60 && Math.hypot(b.x - k.x, b.y - k.y) < 420;
    if (behind < -25) {
      const side = ((k.x - px) * -gy + (k.y - py) * gx) / gd;
      return this.driveTo(k, px - (gx / gd) * 30 - (-gy / gd) * side * 0.35, py - (gy / gd) * 30 - (gx / gd) * side * 0.35);
    }
    const s = (k.y - py) * Math.sign(gx) >= 0 ? 1 : -1; // go around, not through
    return this.driveTo(k, px - (gx / gd) * 190 - (gy / gd) * 150 * s, py - (gy / gd) * 190 + (gx / gd) * 150 * s);
  }
  drawUnder(c) {
    const A = this.track.arena;
    for (const [x, s, t] of [[A.x0, -1, 0], [A.x1, 1, 1]]) {
      const CY = this.goalY(t), l = s < 0 ? x - 125 : x - 16;
      c.fillStyle = '#3f9a4c';
      c.fillRect(l, CY - GOAL, 141, GOAL * 2);
      c.strokeStyle = 'rgba(255,255,255,.45)';
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i <= 141; i += 20) { c.moveTo(l + i, CY - GOAL); c.lineTo(l + i, CY + GOAL); }
      for (let i = -GOAL; i <= GOAL; i += 20) { c.moveTo(l, CY + i); c.lineTo(l + 141, CY + i); }
      c.stroke();
      c.strokeStyle = TEAMS[t].color;
      c.lineWidth = 16;
      c.beginPath();
      c.moveTo(s < 0 ? l + 141 : l, CY - GOAL);
      c.lineTo(s < 0 ? l : l + 141, CY - GOAL);
      c.lineTo(s < 0 ? l : l + 141, CY + GOAL);
      c.lineTo(s < 0 ? l + 141 : l, CY + GOAL);
      c.stroke();
    }
  }
  drawOver(c, alpha, t, S) {
    const b = this.ball, x = lerp(b.ox, b.x, alpha), y = lerp(b.oy, b.y, alpha);
    c.fillStyle = 'rgba(10,20,14,.35)';
    c.beginPath();
    c.ellipse(x + 10, y + 26, BALL_R, BALL_R * 0.7, 0, 0, TAU);
    c.fill();
    c.save();
    c.translate(x, y - 6);
    c.fillStyle = '#fff';
    c.strokeStyle = '#1b1d2a';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, BALL_R, 0, TAU);
    c.fill();
    c.stroke();
    c.clip();
    c.rotate(b.spin);
    c.fillStyle = '#1b1d2a';
    const pent = (px, py, r, a0) => {
      c.beginPath();
      for (let i = 0; i < 5; i++) c.lineTo(px + Math.cos(a0 + (i * TAU) / 5) * r, py + Math.sin(a0 + (i * TAU) / 5) * r);
      c.closePath();
      c.fill();
    };
    pent(0, 0, 21, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      pent(Math.cos(a) * 55, Math.sin(a) * 55, 19, a + Math.PI);
      c.beginPath();
      c.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      c.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
      c.stroke();
    }
    c.restore();
    super.drawOver(c, alpha, t, S);
  }
}

/* 5. Every kart leaves paint. Most floor covered wins. */
const CELL = 40;
class Paint extends MiniGame {
  constructor(s, e, o) {
    super(s, e, o, 60);
    const A = s.arena;
    this.cols = Math.round((A.x1 - A.x0) / CELL);
    this.rows = Math.round((A.y1 - A.y0) / CELL);
    this.cells = new Int8Array(this.cols * this.rows).fill(-1);
    this.floor = [];
    for (let i = 0; i < this.cells.length; i++) {
      const p = this.cellAt(i);
      if (s.contact(p.x, p.y, 12)) this.cells[i] = -2; // outside the round corners
      else this.floor.push(i);
    }
    this.cv = document.createElement('canvas');
    this.cv.width = this.cols;
    this.cv.height = this.rows;
    this.cv.oncontextrestored = () => this.cells.forEach((v, i) => this.dot(i, v));
  }
  cellAt(i) { const A = this.track.arena; return { x: A.x0 + (i % this.cols + 0.5) * CELL, y: A.y0 + (Math.floor(i / this.cols) + 0.5) * CELL }; }
  dot(i, v) {
    if (v < 0) return;
    const k = this.karts[v], c = this.cv.getContext('2d');
    c.fillStyle = k.team !== null ? TEAMS[k.team].color : COLORS[k.color].main;
    c.fillRect(i % this.cols, Math.floor(i / this.cols), 1, 1);
  }
  mine(k, i) { const v = this.cells[i]; return v >= 0 && (this.karts[v] === k || this.sameTeam(this.karts[v], k)); }
  tick() {
    const A = this.track.arena;
    this.karts.forEach((k, n) => {
      const r = 56, x0 = Math.floor((k.x - r - A.x0) / CELL), x1 = Math.floor((k.x + r - A.x0) / CELL);
      const y0 = Math.floor((k.y - r - A.y0) / CELL), y1 = Math.floor((k.y + r - A.y0) / CELL);
      for (let y = Math.max(0, y0); y <= Math.min(this.rows - 1, y1); y++) {
        for (let x = Math.max(0, x0); x <= Math.min(this.cols - 1, x1); x++) {
          const i = y * this.cols + x, v = this.cells[i];
          if (v === n || v === -2) continue;
          const p = this.cellAt(i);
          if ((p.x - k.x) ** 2 + (p.y - k.y) ** 2 > r * r) continue;
          if (v >= 0) { if (this.sameTeam(this.karts[v], k)) continue; this.karts[v].score--; }
          this.cells[i] = n;
          k.score++;
          this.dot(i, n);
        }
      }
    });
  }
  percent(k) { return Math.round((k.score / this.floor.length) * 100); }
  teamValue(k) { return (k.score / this.floor.length) * 100; }
  boardText(k) { return `${this.percent(k)}%`; }
  podiumText(k) { return `${this.percent(k)}% מהרצפה`; }
  liveText(k) { return `מקום ${k.rank} · צבעתם ${this.percent(k)}%`; }
  thinkBattle(k, dt) {
    k.botWait -= dt;
    if (k.botWait <= 0 || !k.botGoal || Math.hypot(k.botGoal.x - k.x, k.botGoal.y - k.y) < 60) {
      k.botWait = rand(1, 2.2);
      let top = Infinity;
      for (let n = 0; n < 24; n++) {
        const i = this.floor[Math.floor(rand(0, this.floor.length))];
        if (this.mine(k, i)) continue;
        const p = this.cellAt(i), turn = Math.abs(wrapAngle(Math.atan2(p.y - k.y, p.x - k.x) - k.a));
        const cost = Math.hypot(p.x - k.x, p.y - k.y) + turn * 260;
        if (cost < top) { top = cost; k.botGoal = p; }
      }
      k.botGoal ||= { x: CX, y: CY };
    }
    return this.driveTo(k, k.botGoal.x, k.botGoal.y);
  }
  drawUnder(c) {
    const A = this.track.arena;
    c.save();
    c.beginPath();
    c.roundRect(A.x0 + 12, A.y0 + 6, A.x1 - A.x0 - 24, A.y1 - A.y0 - 16, A.r - 10);
    c.clip();
    c.imageSmoothingEnabled = false;
    c.globalAlpha = 0.82;
    c.drawImage(this.cv, A.x0, A.y0, this.cols * CELL, this.rows * CELL);
    c.restore();
    c.imageSmoothingEnabled = true;
  }
}

/* ===================== REACTION GAMES ===================================== */
class QuickGame extends MiniGame {
  constructor(s, e, o, seconds) { super(s, e, o, seconds); this.dash = 0; }
  get crowdOk() { return false; }
  get lv() { return LEVELS.indexOf(this.level); }
  auto(k) { return k.bot || k.offline; }
  press(k) { this.tap(k, 1, 0); }
  tap() {}
  step(dt) {
    this.time += dt;
    for (const p of this.pops) p.age += dt;
    this.pops = this.pops.filter(p => p.age < 1.1);
    for (const k of this.karts) { k.ox = k.x; k.oy = k.y; k.oa = k.a; k.boost = Math.max(0, k.boost - dt); k.spin = Math.max(0, k.spin - dt); }
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const c = Math.ceil(this.countdown);
      if (c < this.lastCount) { this.lastCount = c; if (c > 0) this.emit('count', null, c); }
      if (this.countdown > 0) return;
      this.phase = 'race';
      this.time = 0;
      this.emit('go');
    }
    if (this.phase === 'race' && this.endAt === Infinity) this.tick(dt);
    this.updateRanks();
    if (this.phase === 'race') this.checkEnd();
  }
}

/* 6. Hold to drive, let go before the light turns red. */
class RedLight extends QuickGame {
  constructor(s, e, o) {
    super(s, e, o, 90);
    this.frame = { x: CX, y: CY - 20, w: 2820, h: 1560 };
    this.light = 'green';
    this.left = rand(2, 3.5);
    this.since = 0;
    for (const k of this.karts) k.nerve = 0;
  }
  tick(dt) {
    this.since += dt;
    if ((this.left -= dt) <= 0) {
      this.since = 0;
      if (this.light === 'green') { this.light = 'yellow'; this.left = rand(0.5, 0.85); this.emit('sfx', null, 'tick'); }
      else if (this.light === 'yellow' && Math.random() < 0.85) { this.light = 'red'; this.left = rand(1.1, 2.4); this.emit('sfx', null, 'early'); }
      else { this.light = 'green'; this.left = rand(1.1, 3.4); this.emit('sfx', null, 'lap'); }
      for (const k of this.karts) k.nerve = Math.random();
    }
    for (const k of this.karts) {
      if (k.finished) { k.vf = Math.max(0, k.vf - 700 * dt); k.x += k.vf * dt; continue; }
      if (k.spin > 0) { k.vf = 0; continue; }
      const hold = this.auto(k) ? this.botHolds(k) : k.input.hold;
      k.vf = hold ? Math.min(250, k.vf + 420 * dt) : Math.max(0, k.vf - 950 * dt);
      k.x += k.vf * dt;
      if (this.light === 'red' && this.since > 0.18 && k.vf > 20) {
        const x = Math.max(RUN_FROM, k.x - 550);
        this.pop(k.x, k.y, 'נתפסת!', '#ff8a80');
        Object.assign(k, { x, ox: x, vf: 0, spin: 1.1, spinDur: 1.1 });
        k.hits++;
        this.emit('hit', k, 'light');
      } else if (k.x > RUN_TO + 20) this.finish(k);
      k.score = k.x;
    }
  }
  finish(k) {
    k.finished = this.time;
    this.finishers++;
    this.deadline = Math.min(this.deadline, this.time + 15);
    this.emit('finish', k, this.finishers);
  }
  botHolds(k) {
    const react = [0.42, 0.33, 0.25][this.lv];
    if (this.light === 'green') return this.since > react * 0.8;
    if (this.light === 'yellow') return this.since < react + k.nerve * [0.75, 0.55, 0.42][this.lv];
    return k.nerve > [0.82, 0.9, 0.95][this.lv] && this.since < 0.3;
  }
  updateRanks() {
    this.leadProg = 0;
    this.order = this.karts.slice().sort((a, b) => (a.finished || 1e9) - (b.finished || 1e9) || b.x - a.x);
    this.order.forEach((k, i) => { k.rank = i + 1; });
  }
  isOver() {
    const people = this.karts.filter(k => !this.auto(k));
    return (people.length ? people : this.karts).every(k => k.finished);
  }
  boardText(k) { return k.finished ? 'הגיע' : `${Math.round(clamp((k.x - RUN_FROM) / (RUN_TO - RUN_FROM), 0, 1) * 100)}%`; }
  podiumText(k) { return k.finished ? `${k.finished.toFixed(1)} שניות` : 'לא הגיע'; }
  liveText(k) { return k.finished ? 'הגעתם!' : `מקום ${k.rank}. החזיקו בירוק, עזבו בצהוב`; }
  drawOver(c, alpha, t, S) {
    const x = CX, y = 560;
    c.fillStyle = '#1b1d2a';
    roundRect(c, x - 270, y - 95, 540, 190, 60);
    c.fill();
    [['red', '#ff3b30'], ['yellow', '#ffd23f'], ['green', '#34d058']].forEach(([id, f], i) => {
      const on = this.light === id && this.phase !== 'countdown';
      c.globalAlpha = on ? 1 : 0.16;
      c.fillStyle = f;
      c.beginPath();
      c.arc(x + (i - 1) * 165, y, 70, 0, TAU);
      c.fill();
      if (on) { c.globalAlpha = 0.3; c.beginPath(); c.arc(x + (i - 1) * 165, y, 105, 0, TAU); c.fill(); }
    });
    c.globalAlpha = 1;
    super.drawOver(c, alpha, t, S);
  }
}

/* 7. Wait for the real signal, then shoot. The phone stamps the tap with the
   shared server clock, so a slow connection does not cost anybody a round. */
const WEST_ROUNDS = 5, DECOYS = ['אבטיח!', 'אשכולית!', 'אסלה!', 'אקדח!', 'אמא!', 'ארטיק!'];
class West extends QuickGame {
  constructor(s, e, o) {
    super(s, e, o, 999);
    this.frame = { x: CX, y: 1230, w: 2820, h: 1480 };
    this.round = 0;
    for (const k of this.karts) k.sum = 0;
    this.nextRound();
  }
  nextRound() {
    this.round++;
    this.state = 'wait';
    this.left = rand(2.2, 6);
    this.decoy = this.left > 3.4 && Math.random() < 0.65 ? this.left - rand(1.3, this.left - 1.6) : 0;
    for (const k of this.karts) {
      k.shot = 0;
      k.foul = false;
      k.react = rand(...[[0.42, 0.75], [0.32, 0.55], [0.24, 0.38]][this.lv]);
    }
  }
  tap(k, n, at) {
    if (this.phase !== 'race' || k.foul || k.shot || this.state === 'show') return;
    const seen = this.state === 'draw' ? this.time - this.drawT : 0;
    const r = this.state !== 'draw' ? -1 : at ? (at - this.drawAt) / 1000 : seen;
    if (r < -0.03) {
      k.foul = true;
      this.pop(k.x, k.y - 120, 'מוקדם!', '#ff8a80');
      this.emit('early', k);
      return;
    }
    this.fire(k, clamp(r, 0.05, seen + 0.02));
  }
  fire(k, r) {
    k.shot = r;
    this.firstT ??= this.time;
    this.emit('sfx', null, 'shot');
    this.emit('spark', null, { x: k.x, y: 1160, n: 16, speed: 260, colors: ['#fff', '#ffd23f', '#ff7a1a'] });
  }
  tick(dt) {
    this.left -= dt;
    if (this.state === 'wait') {
      if (this.decoy && this.left < this.decoy) { this.decoy = 0; this.say(DECOYS[Math.floor(rand(0, DECOYS.length))], 'small', 'item'); }
      const ready = this.karts.filter(k => !k.foul);
      if (this.left <= 0 && ready.length) {
        this.state = 'draw';
        this.left = 2.4;
        this.drawT = this.time;
        this.drawAt = this.now();
        this.firstT = null;
        this.say('אש!', 'go', 'go');
      } else if (!ready.length) this.close();
    } else if (this.state === 'draw') {
      for (const k of this.karts) if (this.auto(k) && !k.shot && !k.foul && this.time - this.drawT >= k.react) this.fire(k, k.react);
      // A second of grace, so that a late message can still turn out to be the fastest.
      if (this.left <= 0 || (this.firstT && this.time - this.firstT > 1) || (this.karts.every(k => k.shot || k.foul) && this.time - this.drawT > 0.8)) this.close();
    } else if (this.left <= 0) {
      if (this.round >= WEST_ROUNDS) this.done = true;
      else this.nextRound();
    }
  }
  close() {
    const hit = this.karts.filter(k => k.shot).sort((a, b) => a.shot - b.shot);
    hit.slice(0, 3).forEach((k, i) => {
      k.score += 3 - i;
      k.hits += 1 / (1 + k.shot); // tie-break: faster hands
      this.pop(k.x, k.y - 60, `+${3 - i}`, '#ffd23f');
    });
    if (hit.length) this.say(`${hit[0].name} הכי מהיר!`, 'small', 'pickup');
    this.state = 'show';
    this.left = 2.6;
  }
  isOver() { return !!this.done; }
  headline() { return `סיבוב ${this.round} מתוך ${WEST_ROUNDS}`; }
  subline() { return this.track.name; }
  hurry() { return this.round === WEST_ROUNDS; }
  liveText(k) { return k.foul ? 'מוקדם מדי! חכו לסיבוב הבא' : k.shot && this.state === 'show' ? `${Math.round(k.shot * 1000)} אלפיות שנייה` : 'חכו ל"אש!" ואז לחצו'; }
  drawUnder(c) {
    for (const k of this.karts) {
      const y = 1080;
      c.fillStyle = '#7a4a26';
      c.fillRect(k.x - 8, y, 16, 150);
      const broken = !!k.shot;
      [[86, '#fff'], [62, '#e8362f'], [38, '#fff'], [16, '#e8362f']].forEach(([r, f]) => {
        c.fillStyle = f;
        c.globalAlpha = broken ? 0.45 : 1;
        c.beginPath();
        c.arc(k.x, y, r, 0, TAU);
        c.fill();
      });
      c.globalAlpha = 1;
      if (broken) {
        c.fillStyle = '#1b1d2a';
        c.beginPath();
        c.arc(k.x, y, 13, 0, TAU);
        c.fill();
      }
      if (k.foul) {
        c.strokeStyle = '#e8362f';
        c.lineWidth = 22;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(k.x - 70, y - 70); c.lineTo(k.x + 70, y + 70);
        c.moveTo(k.x + 70, y - 70); c.lineTo(k.x - 70, y + 70);
        c.stroke();
      }
      if (broken && this.state === 'show') {
        c.font = '900 50px Rubik, Arial, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 12;
        c.strokeStyle = '#1d2038';
        const s = k.shot.toFixed(3);
        c.strokeText(s, k.x, y - 130);
        c.fillStyle = '#fff';
        c.fillText(s, k.x, y - 130);
      }
    }
  }
}

/* 8. Two teams hammer their phones. Best of three pulls. */
const TUG_WIN = 330;
class Tug extends QuickGame {
  constructor(s, e, o) {
    super(s, e, o, 999);
    this.frame = { x: CX, y: CY, w: 2700, h: 1180 };
    this.wins = [0, 0];
    const slots = [0, 0];
    for (const k of this.karts) {
      k.power = 0;
      k.budget = 4;
      k.pace = rand(...[[3.6, 4.8], [5, 6.4], [6.6, 8]][this.lv]);
      k.slot = slots[k.team]++;
      k.a = k.team ? 0 : Math.PI;
    }
    this.sizes = slots;
    this.reset();
    this.place();
  }
  reset() { this.pos = 0; this.speed = 0; this.left = 20; this.rest = 0; for (const k of this.karts) k.power = 0; }
  place() {
    for (const k of this.karts) {
      k.x = CX + this.pos + (k.team ? 1 : -1) * (270 + k.slot * 165);
      k.y = CY + (k.power > 0.2 ? Math.sin(this.time * 38 + k.color) * 2.5 : 0);
    }
  }
  tap(k, n) {
    if (this.phase !== 'race' || this.rest > 0) return;
    const real = Math.min(n, Math.floor(k.budget)); // about 15 taps a second at most
    k.budget -= real;
    k.power += real;
    k.score += real;
  }
  tick(dt) {
    for (const k of this.karts) {
      k.budget = Math.min(6, k.budget + 15 * dt);
      if (this.auto(k) && !this.rest && Math.random() < k.pace * dt) this.tap(k, 1);
      k.power *= Math.exp(-dt / 0.6);
    }
    if (this.rest > 0) {
      if ((this.rest -= dt) <= 0) this.reset();
      this.place();
      return;
    }
    // Average per driver, so the bigger team has no advantage.
    const pull = TEAMS.map((_, t) => this.karts.filter(k => k.team === t).reduce((s, k) => s + k.power, 0) / Math.max(1, this.sizes[t]));
    this.speed = lerp(this.speed, (pull[1] - pull[0]) * 62, Math.min(1, dt * 3));
    this.pos += this.speed * dt;
    this.left -= dt;
    this.place();
    if (Math.abs(this.pos) < TUG_WIN && this.left > 0) return;
    const t = this.pos > 0 ? 1 : 0;
    this.wins[t]++;
    this.say(`נקודה ל${TEAMS[t].name}!`, 'small', 'finish');
    if (this.wins[t] < 2) this.rest = 2.6;
  }
  isOver() { return Math.max(...this.wins) >= 2; }
  updateRanks() {
    const w = this.wins || [0, 0], lead = w[0] === w[1] ? -1 : w[0] > w[1] ? 0 : 1;
    this.leadProg = 0;
    this.order = this.karts.slice().sort((a, b) => (b.team === lead) - (a.team === lead) || b.score - a.score);
    this.order.forEach((k, i) => { k.rank = i + 1; });
  }
  sides() { return this.wins; }
  headline() { return `${TEAMS[0].name} ${this.wins[0]} : ${this.wins[1]} ${TEAMS[1].name}`; }
  subline() { return this.phase === 'race' && !this.rest ? `נשארו ${Math.max(0, Math.ceil(this.left))} שניות` : 'הטוב משלושה'; }
  hurry() { return this.wins[0] === 1 && this.wins[1] === 1; }
  podiumText(k) { return `${k.score} משיכות`; }
  liveText(k) { return `${TEAMS[k.team].name}: תופפו הכי מהר שאפשר!`; }
  drawUnder(c) {
    const ends = [0, 1].map(t => CX + this.pos + (t ? 1 : -1) * (270 + Math.max(0, this.sizes[t] - 1) * 165));
    c.lineCap = 'round';
    for (const [w, f] of [[20, '#5d4020'], [13, '#d9b27a']]) {
      c.lineWidth = w;
      c.strokeStyle = f;
      c.beginPath();
      c.moveTo(ends[0], CY);
      c.lineTo(ends[1], CY);
      c.stroke();
    }
    c.fillStyle = '#e8362f';
    c.beginPath();
    c.moveTo(CX + this.pos - 30, CY); c.lineTo(CX + this.pos + 30, CY); c.lineTo(CX + this.pos, CY + 75);
    c.closePath();
    c.fill();
  }
}

/* 9. Shooting gallery: drag on the phone to aim, tap to fire. */
const GX0 = CX - 1240, GX1 = CX + 1240, GY0 = CY - 540, GY1 = CY + 420;
class Gallery extends QuickGame {
  constructor(s, e, o) {
    super(s, e, o, 50);
    this.frame = { x: CX, y: CY + 20, w: 2760, h: 1560 };
    this.targets = [];
    this.nextIn = 0;
    this.karts.forEach((k, i) => {
      k.aim = { x: lerp(GX0, GX1, (i + 0.5) / this.karts.length), y: CY };
      k.input.ax = (k.aim.x - GX0) / (GX1 - GX0);
      k.input.ay = 0.5;
      k.cool = 0;
      k.shots = 0;
      k.botUse = rand(0.4, 1.2);
    });
  }
  spawn() {
    const roll = Math.random(), side = Math.random() < 0.5 ? 1 : -1;
    const kind = roll < 0.16 ? 'gold' : roll < 0.34 ? 'bomb' : 'plain';
    const r = kind === 'gold' ? 46 : rand(62, 88);
    const t = { kind, r, age: 0, points: { gold: 3, bomb: -2, plain: 1 }[kind] };
    if (Math.random() < 0.5) { // slides across
      Object.assign(t, { x: side > 0 ? GX0 : GX1, y: rand(GY0 + 90, GY1 - 90), vx: side * rand(230, kind === 'gold' ? 620 : 430), life: 20 });
    } else Object.assign(t, { x: rand(GX0 + 120, GX1 - 120), y: rand(GY0 + 90, GY1 - 90), vx: 0, life: rand(1.6, 3) });
    this.targets.push(t);
  }
  tap(k, n, at, ax, ay) {
    if (this.phase !== 'race' || k.cool > 0 || this.endAt !== Infinity) return;
    // A phone sends the exact spot together with the shot.
    if (ax !== undefined) { k.aim.x = lerp(GX0, GX1, clamp(ax, 0, 1)); k.aim.y = lerp(GY0, GY1, clamp(ay, 0, 1)); }
    k.cool = 0.22;
    k.shots++;
    k.flash = 0.12;
    this.emit('sfx', null, 'shot');
    const { x, y } = k.aim;
    const t = this.targets.filter(o => Math.hypot(o.x - x, o.y - y) < o.r + 14).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!t) { this.emit('spark', null, { x, y, n: 5, speed: 90, colors: ['#fff', '#b9bddb'] }); return; }
    t.dead = true;
    k.score = Math.max(0, k.score + t.points);
    if (t.points > 0) k.hits++;
    this.pop(x, y, t.points > 0 ? `+${t.points}` : `${t.points}`, t.points > 0 ? COLORS[k.color].main : '#ff8a80');
    this.emit('spark', null, { x: t.x, y: t.y, n: 20, speed: 300, colors: t.kind === 'gold' ? ['#ffd23f', '#fff'] : t.kind === 'bomb' ? ['#ff7a1a', '#1b1d2a'] : ['#e8362f', '#fff'] });
    this.emit('sfx', null, t.points > 0 ? 'pop' : 'boom');
    this.emit(t.points > 0 ? 'score' : 'hit', k, 'bomb');
  }
  tick(dt) {
    if ((this.nextIn -= dt) <= 0) {
      this.nextIn = rand(0.6, 1.2) / (0.55 + this.karts.length * 0.22);
      if (this.targets.length < 6 + this.karts.length * 2) this.spawn();
    }
    for (const t of this.targets) {
      t.age += dt;
      t.x += t.vx * dt;
      if (t.age > t.life || t.x < GX0 - 5 || t.x > GX1 + 5) t.dead = true;
    }
    this.targets = this.targets.filter(t => !t.dead);
    for (const k of this.karts) {
      k.cool -= dt;
      k.flash = Math.max(0, (k.flash || 0) - dt);
      const I = k.input;
      if (this.auto(k)) { this.botAim(k, dt); continue; }
      if (!k.phone) { // keyboard: arrows move the sight
        I.ax = clamp(I.ax + I.steer * dt * 0.55, 0, 1);
        I.ay = clamp(I.ay + ((I.brake ? 1 : 0) - (I.up ? 1 : 0)) * dt * 0.9, 0, 1);
      }
      const f = Math.min(1, dt * 22);
      k.aim.x = lerp(k.aim.x, lerp(GX0, GX1, I.ax), f);
      k.aim.y = lerp(k.aim.y, lerp(GY0, GY1, I.ay), f);
    }
  }
  botAim(k, dt) {
    if (!k.goal || k.goal.dead) {
      const open = this.targets.filter(t => t.kind !== 'bomb');
      k.goal = open[Math.floor(rand(0, open.length))];
      k.off = { x: rand(-1, 1) * [95, 70, 45][this.lv], y: rand(-1, 1) * [95, 70, 45][this.lv] };
      k.botUse = rand(...[[0.45, 1.1], [0.3, 0.75], [0.15, 0.45]][this.lv]);
    }
    if (!k.goal) return;
    const x = k.goal.x + k.goal.vx * 0.12 + k.off.x, y = k.goal.y + k.off.y, d = Math.hypot(x - k.aim.x, y - k.aim.y), v = [650, 900, 1250][this.lv] * dt;
    if (d > v) { k.aim.x += ((x - k.aim.x) / d) * v; k.aim.y += ((y - k.aim.y) / d) * v; return; }
    k.aim.x = x;
    k.aim.y = y;
    if ((k.botUse -= dt) <= 0) { this.tap(k, 1); k.goal = null; }
  }
  lights() { return [...super.lights(), ...this.karts.map(k => ({ ...k.aim, r: 330 }))]; }
  liveText(k) { return `${k.score} נקודות. גוררים כדי לכוון`; }
  podiumText(k) { return `${k.score} נקודות, ${k.hits} פגיעות`; }
  drawUnder(c, alpha, t) {
    for (const o of this.targets) {
      const s = Math.min(1, o.age * 7) * (o.vx ? 1 : clamp((o.life - o.age) * 6, 0, 1));
      c.save();
      c.translate(o.x, o.y);
      c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.3)';
      c.beginPath();
      c.arc(8, 12, o.r, 0, TAU);
      c.fill();
      const rings = { plain: [['#fff', 1], ['#e8362f', 0.74], ['#fff', 0.48], ['#e8362f', 0.22]], gold: [['#fff3b0', 1], ['#ffb800', 0.8], ['#fff3b0', 0.4]], bomb: [['#ff5a1f', 1], ['#1b1d2a', 0.88]] }[o.kind];
      for (const [f, r] of rings) { c.fillStyle = f; c.beginPath(); c.arc(0, 0, o.r * r, 0, TAU); c.fill(); }
      if (o.kind !== 'plain') {
        c.fillStyle = o.kind === 'gold' ? '#7a4a00' : '#fff';
        c.font = `900 ${o.r * 0.75}px Rubik, Arial, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(o.kind === 'gold' ? '3' : '✖', 0, 4);
      }
      c.restore();
    }
  }
  drawOver(c, alpha, t, S) {
    for (const k of this.karts) {
      const { x, y } = k.aim, r = 40 + (k.flash > 0 ? 16 : 0);
      for (const [w, f] of [[15, '#12142a'], [8, COLORS[k.color].main]]) {
        c.strokeStyle = f;
        c.lineWidth = w;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + dx * r * 0.65, y + dy * r * 0.65); c.lineTo(x + dx * r * 1.4, y + dy * r * 1.4); }
        c.stroke();
      }
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x, y, 5, 0, TAU);
      c.fill();
    }
    super.drawOver(c, alpha, t, S);
  }
}

const MINIS = { sumo: Sumo, crown: Crown, bomb: Bomb, soccer: Soccer, paint: Paint, light: RedLight, west: West, tug: Tug, shoot: Gallery };

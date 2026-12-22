/* ==========================================================================
   KartParty: three more mini-games. Loaded after party.js on the TV.
   ========================================================================== */
Object.assign(THEMES, {
  graveyard: { ...THEMES.arena, ground: '#26323a', road: '#46584f', road2: '#4d6157', wall: ['#9be36b', '#5b3a7a'], dots: ['#1d272e', '#33434c', '#9be36b'], root: 2 },
  snack: { ...THEMES.pitch, ground: '#7a3f8f', road: '#4fb8a6', road2: '#58c4b1', wall: ['#ffffff', '#ff74b8'], dots: ['#8a4da0', '#ffd23f', '#ff74b8'], root: 5 },
  clock: { ...THEMES.arena, ground: '#1f3358', dots: ['#2a4270', '#ffd23f', '#182846'], root: 4 }
});
Object.assign(STAGES, {
  snack: () => Object.assign(STAGES.soccer(), { id: 'snack', name: MODES.snack.name, theme: THEMES.snack }),
  zombie: () => {
    const st = rectStage('zombie', 'graveyard', 2200, 1500);
    st.arena.blocks.push(...[[-520, -260], [520, 260], [-520, 300], [520, -300], [0, 0]].map(([x, y]) => ({ x: CX + x, y: CY + y, r: 85 })));
    return st;
  },
  clock: () => openStage('clock', 'clock', nothing, ROW(640))
});

/* 14. Soccer with several balls, sliding goals and a golden ball worth three. */
const GOLD_EVERY = 16;
class Snack extends Soccer {
  constructor(s, e, o) {
    super(s, e, o);
    this.deadline = 90;
    this.goalAt = 0;
    this.gold = 9;
    this.balls = [-300, 0, 300].map((dy, i) => this.serve({ ...this.newBall(), kind: i, r: 46 }, dy));
    this.ball = this.balls[0];
  }
  serve(b, dy = rand(-320, 320)) {
    return Object.assign(b, { x: CX, y: CY + dy, ox: CX, oy: CY + dy, vx: rand(-60, 60), vy: rand(-60, 60), last: null, prev: null, wait: 0 });
  }
  goalY(team) { return CY + Math.sin((this.goalAt || 0) * 0.7 + team * 2.4) * 190; }
  isOver() { return false; }
  hurry() { return MiniGame.prototype.hurry.call(this); }
  step(dt) {
    for (const b of this.balls || []) { b.ox = b.x; b.oy = b.y; }
    super.step(dt);
  }
  tick(dt) {
    this.goalAt += dt;
    if (!this.balls.some(b => b.gold) && (this.gold -= dt) <= 0) {
      this.balls.push(this.serve({ ...this.newBall(), gold: true, r: 40 }));
      this.say('כדור זהב!', 'small', 'star');
    }
    const live = this.balls.filter(b => !(b.wait > 0));
    for (const b of this.balls) if (b.wait > 0 && (b.wait -= dt) <= 0) this.serve(b);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.r + b.r - d;
      if (over <= 0) continue;
      const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      a.x -= nx * over / 2; a.y -= ny * over / 2;
      b.x += nx * over / 2; b.y += ny * over / 2;
      if (rel > 0) { a.vx -= nx * rel; a.vy -= ny * rel; b.vx += nx * rel; b.vy += ny * rel; }
    }
    for (const b of live) this.roll(b, dt);
    this.balls = this.balls.filter(b => !b.gone);
  }
  goal(team, b) {
    const worth = b.gold ? 3 : 1;
    this.goals[team] += worth;
    const by = b.last && b.last.team === team ? b.last : b.prev && b.prev.team === team ? b.prev : null;
    if (by) by.score += worth;
    this.emit('spark', null, { x: b.x, y: b.y, n: b.gold ? 80 : 45, speed: 520, colors: [TEAMS[team].color, '#fff', '#ffd23f'] });
    this.say(b.gold ? `זהב! שלוש נקודות ל${TEAMS[team].name}!` : by ? `גול של ${by.name}!` : 'גול!', 'small', 'finish');
    if (b.gold) { b.gone = true; this.gold = GOLD_EVERY; }
    else Object.assign(b, { x: CX, y: CY, ox: CX, oy: CY, vx: 0, vy: 0, wait: 1.3 });
  }
  // Computer players: the nearest ball, with a taste for gold.
  target(k) {
    let best = this.balls[0], top = Infinity;
    for (const b of this.balls) {
      if (b.wait > 0) continue;
      const cost = Math.hypot(b.x - k.x, b.y - k.y) * (b.gold ? 0.55 : 1) + (b.kind === k.slot % 3 ? 0 : 220);
      if (cost < top) { top = cost; best = b; }
    }
    return best;
  }
  lights() { return [...Race.prototype.lights.call(this), ...this.balls.map(b => ({ x: b.x, y: b.y, r: 220 }))]; }
  boardText(k) { return k.score ? `${k.score} נק׳` : ''; }
  podiumText(k) { return k.score === 1 ? 'נקודה אחת' : `${k.score} נקודות`; }
  drawOver(c, alpha, t, S) {
    for (const b of this.balls) {
      if (b.wait > 0) continue;
      const x = lerp(b.ox, b.x, alpha), y = lerp(b.oy, b.y, alpha), R = b.r;
      const oval = (f, px, py, r) => { c.fillStyle = f; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); };
      c.fillStyle = 'rgba(10,20,30,.35)';
      c.beginPath();
      c.ellipse(x + 8, y + 20, R, R * 0.7, 0, 0, TAU);
      c.fill();
      c.save();
      c.translate(x, y - 6);
      if (b.gold) oval(`rgba(255,220,80,${0.3 + 0.2 * Math.sin(t * 9)})`, 0, 0, R * 1.6);
      c.rotate(b.spin);
      if (b.gold) {
        oval('#8a5a00', 0, 0, R);
        oval('#ffd23f', 0, 0, R - 5);
        c.fillStyle = '#fff';
        c.beginPath();
        for (let i = 0; i < 10; i++) c.lineTo(Math.sin(i * TAU / 10) * R * (i % 2 ? 0.28 : 0.62), -Math.cos(i * TAU / 10) * R * (i % 2 ? 0.28 : 0.62));
        c.fill();
      } else if (b.kind === 0) { // doughnut
        oval('#7a4518', 0, 0, R);
        oval('#d9924e', 0, 0, R - 4);
        oval('#ff74b8', 0, 0, R - 11);
        for (let i = 0; i < 12; i++) { c.fillStyle = ['#fff', '#ffd23f', '#5ce1ff'][i % 3]; c.fillRect(Math.cos(i * 2.1) * R * 0.52 - 4, Math.sin(i * 2.1) * R * 0.52 - 2, 9, 4); }
        oval('#4fb8a6', 0, 0, R * 0.27);
      } else if (b.kind === 1) { // cookie
        oval('#6b3f1d', 0, 0, R);
        oval('#dba55c', 0, 0, R - 4);
        for (const [px, py, r] of [[-15, -12, 7], [14, -17, 6], [19, 8, 7], [-4, 7, 6], [-19, 16, 5], [6, 24, 6]]) oval('#4a2712', px, py, r);
      } else { // pizza
        oval('#a8601f', 0, 0, R);
        oval('#ffcf57', 0, 0, R - 7);
        for (let i = 0; i < 5; i++) oval('#d8392b', Math.cos(i * TAU / 5) * 22, Math.sin(i * TAU / 5) * 22, 8);
        c.strokeStyle = 'rgba(150,80,20,.7)';
        c.lineWidth = 3;
        c.beginPath();
        for (let i = 0; i < 3; i++) { const a = i * TAU / 6; c.moveTo(-Math.cos(a) * R, -Math.sin(a) * R); c.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
        c.stroke();
      }
      c.restore();
    }
    MiniGame.prototype.drawOver.call(this, c, alpha, t, S);
  }
}

/* 15. Zombie tag: two rounds, and somebody else starts each of them. */
const ZOMBIE_TIME = 42;
class Zombies extends MiniGame {
  constructor(s, e, o) {
    super(s, e, o, 999);
    this.round = 0;
    this.gap = 1.2;
    this.left = ZOMBIE_TIME;
  }
  paceOf(k) { return k.zombie ? (this.time < this.freeUntil ? 0.02 : 1.06) : 0.96; }
  turn(k) {
    k.zombie = true;
    k.own = k.char;
    k.char = -1;
  }
  cure() { for (const k of this.karts) if (k.zombie) { k.zombie = false; k.char = k.own; } }
  begin() {
    this.round++;
    this.left = ZOMBIE_TIME;
    const fresh = this.karts.filter(k => !k.first), k = (fresh.length ? fresh : this.karts)[Math.floor(rand(0, fresh.length || this.karts.length))];
    k.first = true;
    k.score += 12; // the first zombie cannot earn survival points
    this.turn(k);
    this.running = true;
    this.freeUntil = this.time + 3;
    this.emit('bomb', k);
    this.say(`${k.name} זומבי! ברחו!`, 'small', 'drop');
  }
  touch(a, b) {
    if (!this.running || this.time < this.freeUntil || !a.zombie === !b.zombie) return;
    const z = a.zombie ? a : b, k = a.zombie ? b : a;
    if (z.spin > 0) return;
    this.turn(k);
    k.spin = k.spinDur = 0.8;
    k.item = null;
    k.recharge = 2.5;
    z.score += 8;
    z.hits++;
    this.pop(k.x, k.y, 'נתפסת!', '#9be36b');
    this.emit('hit', k, 'zombie');
    this.emit('bite', z);
    this.emit('spark', null, { x: k.x, y: k.y, n: 26, speed: 300, colors: ['#9be36b', '#4f9a3a', '#fff'] });
  }
  tick(dt) {
    if (!this.running) {
      if ((this.gap -= dt) > 0) return;
      if (this.round >= 2) { this.done = true; return; }
      this.begin();
      return;
    }
    this.left -= dt;
    const safe = this.karts.filter(k => !k.zombie);
    for (const k of safe) k.score += dt;
    if (safe.length && this.left > 0) return;
    this.running = false;
    this.gap = 2.6;
    this.say(safe.length ? (safe.length === 1 ? `${safe[0].name} שרד!` : `${safe.length} שורדים!`) : 'כולם זומבים!', 'small', 'finish');
    this.cure();
  }
  isOver() { return !!this.done; }
  headline() { return this.running ? `נשארו ${this.karts.filter(k => !k.zombie).length}` : `סיבוב ${clamp(this.round + 1, 1, 2)} מתוך 2`; }
  subline() { return this.running ? `סיבוב ${this.round} · ${Math.max(0, Math.ceil(this.left))} שניות` : this.track.name; }
  hurry() { return !!this.running && this.left < 12; }
  boardText(k) { return `${k.zombie ? 'זומבי ' : ''}${Math.floor(k.score)}`; }
  podiumText(k) { return `${Math.floor(k.score)} נקודות${k.hits ? `, תפס ${k.hits}` : ''}`; }
  liveText(k) { return !this.running ? 'מתכוננים לסיבוב' : k.zombie ? 'אתם זומבים! תפסו את כולם!' : `ברחו! עוד ${Math.max(0, Math.ceil(this.left))} שניות`; }
  // Straight to a point, but around the tyre stacks.
  around(k, x, y) {
    let want = Math.atan2(y - k.y, x - k.x);
    const far = Math.hypot(x - k.x, y - k.y);
    for (const b of this.track.arena.blocks) {
      const dx = b.x - k.x, dy = b.y - k.y, d = Math.hypot(dx, dy) || 1;
      if (d > b.r + 190 || d > far + b.r) continue;
      const off = wrapAngle(Math.atan2(dy, dx) - want), need = Math.asin(clamp((b.r + 48) / d, 0, 1));
      if (Math.abs(off) < need) want += off > 0 ? off - need : off + need;
    }
    return this.driveTo(k, k.x + Math.cos(want) * 300, k.y + Math.sin(want) * 300);
  }
  thinkBattle(k) {
    const foes = this.karts.filter(o => !o.zombie !== !k.zombie), foe = this.near(k, foes);
    const d = foe ? Math.hypot(foe.x - k.x, foe.y - k.y) : Infinity;
    if (k.use) k.use = !!foe && d < 380;
    if (k.zombie && foe) return this.around(k, foe.x + foe.vx * 0.3, foe.y + foe.vy * 0.3);
    if (foe && d < 750) return this.flee(k, { x: foe.x + foe.vx * 0.25, y: foe.y + foe.vy * 0.25 });
    k.botWait -= STEP;
    if (k.botWait <= 0 || !k.botGoal) { k.botWait = rand(1.5, 3); k.botGoal = { x: CX + rand(-850, 850), y: CY + rand(-520, 520) }; }
    return this.around(k, k.botGoal.x, k.botGoal.y);
  }
  drawUnder(c, alpha, t) {
    for (const k of this.karts) {
      if (!k.zombie) continue;
      c.fillStyle = `rgba(130,220,80,${0.3 + 0.12 * Math.sin(t * 6 + k.color)})`;
      c.beginPath();
      c.arc(lerp(k.ox, k.x, alpha), lerp(k.oy, k.y, alpha), 62 + 5 * Math.sin(t * 5 + k.color), 0, TAU);
      c.fill();
    }
  }
}

/* 16. Stop a clock you cannot see. Taps carry the shared server time, as in West. */
const CLOCK_GOALS = [10, 6, 14], CLOCK_SEEN = 3;
class HiddenClock extends QuickGame {
  constructor(s, e, o) {
    super(s, e, o, 999);
    this.frame = { x: CX, y: CY, w: 2700, h: 1620 };
    this.round = 0;
    for (const k of this.karts) k.miss = 0;
    this.nextRound();
  }
  get goal() { return CLOCK_GOALS[this.round - 1]; }
  nextRound() {
    this.round++;
    this.state = 'ready';
    this.left = 3;
    for (const k of this.karts) {
      k.stop = 0;
      k.gain = 0;
      k.react = this.goal + (Math.random() + Math.random() - 1) * [2.8, 1.7, 0.8][this.lv];
    }
  }
  seen() { return this.time - this.startT; }
  tap(k, n, at) {
    if (this.phase !== 'race' || this.state !== 'run' || k.stop) return;
    const seen = this.seen();
    // Not earlier than two seconds ago: that is no network delay any more.
    this.halt(k, clamp(at ? (at - this.startAt) / 1000 : seen, Math.max(0.05, seen - 2), seen + 0.02));
  }
  halt(k, t) {
    k.stop = t;
    this.emit('sfx', null, 'pop');
    this.emit('rush', k);
  }
  tick(dt) {
    this.left -= dt;
    if (this.state === 'ready') {
      if (this.left > 0) return;
      this.state = 'run';
      this.startT = this.time;
      this.startAt = this.now();
      this.beat = 0;
      this.emit('music', null, false);
      this.emit('sfx', null, 'go');
    } else if (this.state === 'run') {
      const t = this.seen();
      for (const k of this.karts) if (this.auto(k) && !k.stop && t >= k.react) this.halt(k, k.react);
      if (Math.floor(t) > this.beat) { this.beat = Math.floor(t); if (this.beat < CLOCK_SEEN) this.emit('sfx', null, 'tick'); }
      if (this.karts.every(k => k.stop)) this.allAt ??= this.time;
      if (t > this.goal + 5 || (this.allAt && this.time - this.allAt > 0.9)) this.close();
    } else if (this.left <= 0) {
      if (this.round >= CLOCK_GOALS.length) this.done = true;
      else this.nextRound();
    }
  }
  close() {
    this.allAt = null;
    this.state = 'show';
    this.left = 4.5;
    this.emit('music', null, true);
    for (const k of this.karts) {
      const e = k.stop ? Math.abs(k.stop - this.goal) : 5;
      k.miss += e;
      k.hits = -k.miss; // tie-break: closest overall
      k.gain = Math.max(0, Math.round(100 - e * 40)) + (e < 0.15 ? 25 : 0);
      k.score += k.gain;
      this.pop(k.x, k.y - 90, `+${k.gain}`, e < 0.15 ? '#7dff8a' : '#ffd23f');
      if (e < 0.15) this.emit('bull', k);
      if (k.gain) this.emit('score', k);
    }
    const best = this.karts.filter(k => k.stop).sort((a, b) => Math.abs(a.stop - this.goal) - Math.abs(b.stop - this.goal))[0];
    this.say(best ? `${best.name} הכי קרוב!` : 'אף אחד לא עצר!', 'small', 'pickup');
  }
  isOver() { return !!this.done; }
  headline() { return `סיבוב ${this.round} מתוך ${CLOCK_GOALS.length}`; }
  hurry() { return false; }
  podiumText(k) { return `${k.score} נקודות`; }
  liveText(k) {
    return this.state === 'ready' ? `עוצרים אחרי ${this.goal} שניות. עוד לא…`
      : this.state === 'show' ? (k.stop ? `עצרתם ב-${k.stop.toFixed(2)}` : 'לא עצרתם')
        : k.stop ? 'עצרתם! מחכים לשאר' : `עצרו כשעוברות בדיוק ${this.goal} שניות`;
  }
  drawUnder(c, alpha, t) {
    const y = CY - 150, R = 400, run = this.state === 'run' && this.phase === 'race', s = run ? this.seen() : 0;
    const disc = (r, f, dy = 0) => { c.fillStyle = f; c.beginPath(); c.arc(CX, y + dy, r, 0, TAU); c.fill(); };
    c.fillStyle = '#ffd23f';
    c.fillRect(CX - 60, y - R - 90, 120, 90);
    disc(R + 34, 'rgba(0,0,0,.35)', 22);
    disc(R + 30, '#e8362f');
    disc(R, '#fff8e7');
    c.strokeStyle = '#1b1d2a';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU, l = i % 5 ? 16 : 40;
      c.lineWidth = i % 5 ? 5 : 11;
      c.beginPath();
      c.moveTo(CX + Math.cos(a) * (R - 16), y + Math.sin(a) * (R - 16));
      c.lineTo(CX + Math.cos(a) * (R - 16 - l), y + Math.sin(a) * (R - 16 - l));
      c.stroke();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    const text = (str, size, py, f) => { c.fillStyle = f; c.font = `900 ${size}px Rubik, Arial, sans-serif`; c.fillText(str, CX, py); };
    text(`עוצרים אחרי ${this.goal} שניות`, 58, y + 175, '#a3271f');
    const hidden = run && s > CLOCK_SEEN;
    if (hidden) text('?', 280 + 12 * Math.sin(t * 5), y - 40, '#1b1d2a');
    else text((this.state === 'show' ? this.goal : s).toFixed(this.state === 'show' ? 0 : 1), 230, y - 40, this.state === 'show' ? '#1fae58' : '#1b1d2a');
  }
  drawOver(c, alpha, t, S) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 58px Rubik, Arial, sans-serif';
    for (const k of this.karts) {
      const show = this.state === 'show', text = show ? (k.stop ? k.stop.toFixed(2) : '✗') : k.stop ? '✓' : '';
      if (!text) continue;
      const w = Math.max(90, c.measureText(text).width + 36), close = show && k.stop && Math.abs(k.stop - this.goal) < 0.15;
      c.fillStyle = show ? (close ? '#1fae58' : '#fff8e7') : COLORS[k.color].main;
      roundRect(c, k.x - w / 2, k.y + 62, w, 76, 20);
      c.fill();
      c.fillStyle = close ? '#fff' : '#1b1d2a';
      c.fillText(text, k.x, k.y + 103);
    }
    super.drawOver(c, alpha, t, S);
  }
}
Object.assign(MINIS, { snack: Snack, zombie: Zombies, clock: HiddenClock });

// 「星船オーロラ号」の進行役：1隻の飛行を、出発から帰りまで計算する。席に人がいなければ CPU が座って手伝う。
// ふだんはサーバー（server/crew.js）が動かし、「ひとりで歩く」のときは、同じものを画面の側で動かす
import { SEATS, isGun, ARC, LEVELS, LANE, T1, T3, FIGHT, LAG, WIDE, FULL, PUSH, MOB, SPIT, BOSS, FLY, STATE, ORDER, MAW, plan, mobAt, rammed, bossAt, bossActs, spitAt, hits, rel, boss0 } from './crew-rules.js';
import { TAU, clamp, mix, rng } from './math.js';

// CPU の腕前。人より、気づくのが遅く、動きがにぶく、ときどき見落とす
export const CPU = {
  helm: { late: 1.05, v: 4.6, err: 1.9, miss: .15 }, // 動き出すまで、速さ(m/s)、ねらいのずれ(m)、よけそこなう割合
  gun: { see: [.6, 1.4], gap: .36, hit: .52, rest: .22 }, // ねらいを付けるまで、撃つ間隔(秒)、当たる割合、ひと息つく割合
  wall: { late: .5, v: 2.5, miss: .17 }, // 動き出すまで、回す速さ(ラジアン/秒)、見落とす割合
  fix: { see: 1.5, step: [2, 3], wheel: .36 }, // 気づくまで、1つ進めるのにかかる時間、はずみ車を回す強さ
  push: [.35, 1.9], // 合体砲を押すまで
};
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

export class Flight {
  // o: { seed, lv, at 出発の時刻(ms), seats: [{ i 人の番号（CPU は 0）, k 姿, n 名前 } × 6], send(o) 全員へ, done(結果) }
  constructor(o) {
    Object.assign(this, o); const P = this.P = plan(o.seed, o.lv); this.L = LEVELS[o.lv]; this.R = rng(o.seed ^ 0x5bd1e995); this.T = 0; this.hull = 100; this.ch = 0; this.stars = 0; this.wear = 0; this.br = [0, 0, 0, 0, 0, 0]; this.ev = []; this.over = 0; this.cn = null; this.nCan = 0; this.block = this.fixes = this.kills = 0;
    this.pos = [[0, 0, 0]]; this.sh = [[0, 0]]; this.gun = [0, 0, 0, 0].map((_, s) => [ARC[s] ? ARC[s][0] : 0, 0, 0]); this.wheel = 0; this.wt = 0; this.dead = new Map(); this.hp = new Map(); this.aim = new Map(); this.hot = new Set(); this.live = []; this.bolts = P.bolts.map((b, i) => ({ ...b, id: SPIT + 5000 + i })); this.extra = []; this.pr = this.pg = 0; this.rams = P.mobs.map((m, i) => ({ t: rammed(m), i })).filter(q => P.mobs[q.i].k !== 1).sort((a, b) => a.t - b.t); this.pm = 0; this.ring = []; this.on = [0, 0, 0, 0, 0, 0]; this.men = o.seats.filter(q => q.i).length; this.top = this.bossMax = boss0(o.lv, this.men); this.bh = this.bossMax; this.bs = null; this.maw = 0; this.pop = 0; this.stat = new Map(); this.cost = new Map();
    this.ai = SEATS.map(() => ({ t: 0, to: null })); for (const q of o.seats) this.mark(q);
  }
  mark(q) { if (q.i && !this.stat.has(q.i)) this.stat.set(q.i, { k: q.k, n: q.n, hit: 0, kill: 0, block: 0, fix: 0, gem: 0, wheel: 0, push: 0 }); }
  add(s, k, v = 1) { const q = this.seats[s], a = q && q.i && this.stat.get(q.i); if (a) a[k] += v; }
  say(...e) { this.ev.push(e); }
  seatOf(i) { return i ? this.seats.findIndex(q => q.i === i) : -1; }

  // ============ 席 ============
  // 空いている（CPU の）席に人が座る。もとの席があれば、そこには CPU が移る
  sit(i, s, k, n) { const old = this.seatOf(i), q = this.seats[s]; if (!q || q.i) return false; if (old >= 0) { const a = this.seats[old]; k = a.k; n = a.n; this.seats[old] = { i: 0, k: q.k, n: '' }; this.rest(old); } this.seats[s] = { i, k, n }; this.on[s] = this.T + 6; this.rest(s); this.mark(this.seats[s]); this.say('seat', s, i, k, n); if (old >= 0) this.say('seat', old, 0, this.seats[old].k, ''); this.differ(); return true; }
  // 人と同じ姿の CPU がいたら、別のキャラクターに替える
  differ() { this.seats.forEach((q, s) => { if (q.i || !this.seats.some(o => o.i && o.k === q.k)) return; const used = new Set(this.seats.map(o => o.k)); q.k = SEATS[s].cpu.find(k => !used.has(k)) || ALL.find(k => !used.has(k)); this.say('seat', s, 0, q.k, ''); }); }
  rest(s) { this.ai[s] = { t: this.T + .8, to: null }; if (isGun(s)) this.gun[s][2] = 0; if (s === 5) this.wheel = 0; }
  // 人がいなくなったら、CPU が代わる
  leave(i) { const s = this.seatOf(i); if (s < 0) return; const used = new Set(this.seats.map(q => q.k)); this.seats[s] = { i: 0, k: SEATS[s].cpu.find(k => !used.has(k)) || SEATS[s].cpu[0], n: '' }; this.rest(s); this.say('seat', s, 0, this.seats[s].k, ''); }
  get people() { return this.seats.filter(q => q.i).length; }

  // ============ 人からの操作 ============
  // t は、その人の画面での時刻（秒）。判定のときに、その瞬間の位置へさかのぼるために使う
  input(i, o) {
    const s = this.seatOf(i); if (s < 0 || this.over) return; const now = (this.now() - this.at) / 1000; if (now > this.on[s] + IDLE) this.rest(s); this.on[s] = now; const t = num(o.T, -10, 1e4) ? clamp(o.T, now - .7, now + .06) : now;
    if (o.q === 'u') {
      if (s === 0 && num(o.x, -LANE[0] - .1, LANE[0] + .1) && num(o.y, -LANE[1] - .1, LANE[1] + .1)) this.put(this.pos, [t, o.x, o.y]); else if (s === 4 && num(o.a, -10, 10)) this.put(this.sh, [t, rel(o.a)]);
      else if (isGun(s) && num(o.a, -10, 10) && num(o.b, -2, 2)) this.gun[s] = [o.a, o.b, o.f ? 1 : 0]; else if (s === 5 && num(o.w, 0, 1)) { this.wheel = o.w; this.wt = now; }
    } else if (o.q === 'h' && isGun(s) && Array.isArray(o.l)) { const b = this.cost.get(i) || { n: 14, t: now }; b.n = Math.min(14, b.n + (now - b.t) * 8.5); b.t = now; for (const id of o.l.slice(0, 12)) if (b.n >= 1 && Number.isInteger(id)) { b.n--; this.shoot(s, id); } this.cost.set(i, b); }
    else if (o.q === 'x' && s === 5 && Number.isInteger(o.k) && this.br[o.k] > 0) { const a = this.ai[5]; if (now - (a.fx || -9) < .3) return; a.fx = now; this.repair(o.k, 1); }
    else if (o.q === 'c') this.press(s); else if (o.q === 'y' && Number.isInteger(o.w) && o.w >= 0 && o.w < 6) { const a = this.ai[s]; if (now - (a.sy || -9) > .9) { a.sy = now; this.say('say', s, o.w); } }
  }
  put(H, v) { const l = H[H.length - 1]; if (v[0] < l[0]) v[0] = l[0]; H.push(v); if (H.length > 60) H.splice(0, 30); }
  posAt(t) { const H = this.pos; let i = H.length - 1; while (i > 0 && H[i][0] > t) i--; const a = H[i], b = H[i + 1]; if (!b) return [a[1], a[2]]; const k = clamp((t - a[0]) / Math.max(.001, b[0] - a[0])); return [mix(a[1], b[1], k), mix(a[2], b[2], k)]; }
  angAt(t) { const H = this.sh; let i = H.length - 1; while (i > 0 && H[i][0] > t) i--; const a = H[i], b = H[i + 1]; if (!b) return a[1]; return a[1] + rel(b[1] - a[1]) * clamp((t - a[0]) / Math.max(.001, b[0] - a[0])); }

  // ============ 当たり ============
  hpOf(id) { let h = this.hp.get(id); if (h === undefined) { const o = this.thing(id); if (!o) return 0; h = o.hp; this.hp.set(id, h); } return h; }
  thing(id) { return id < MOB ? this.P.rocks[id] : id < SPIT ? this.P.mobs[id - MOB] : this.live.find(r => r.id === id); }
  // 砲台の弾が1発当たった。s: 席
  shoot(s, id, d = 1) {
    if (id >= BOSS) return this.wound(s, id); if (this.dead.has(id)) return; const o = this.thing(id); if (!o) return; const T = this.T; if (id < MOB ? T > o.t + .4 || T < o.t - 12 : id < SPIT ? T < o.t0 - .2 : T > o.t + .4) return; const h = this.hpOf(id) - d; this.add(s, 'hit'); if (h > 0) return this.hp.set(id, h); this.kill(id, s);
  }
  kill(id, s) { if (this.dead.has(id)) return; this.dead.set(id, this.T); const o = this.thing(id), n = id < MOB ? o.s ? 3 : 1 : id < SPIT ? [1, 3, 1][o.k] : o.s ? 3 : 1; this.stars += n; this.kills++; if (s >= 0) this.add(s, 'kill'); this.power(id < MOB ? .5 : 1.2); this.say('k', id, s, n); }
  // 星くいに当たった。3000 体・3001〜 星の斑・3010 口
  wound(s, id) {
    const b = this.bs; if (!b || !['swim', 'ring', 'maw', 'stun'].includes(b.k)) return; const u = this.T - b.t, w = b.k === 'maw' && u > MAW[0] && u < MAW[1]; let d = id === BOSS + 10 ? w ? 3 : 1 : id > BOSS ? 2 : 1; if (b.k === 'stun') d++; this.add(s, 'hit'); if (w && id === BOSS + 10) { this.maw += d; if (this.maw >= this.L.maw * (.7 + .1 * this.men)) return this.hush(s); } this.hurt(d);
  }
  hurt(d) { this.bh -= d; const n = Math.min(7, Math.floor((1 - Math.max(0, this.bh) / this.bossMax) * 8)); while (this.pop < n) { this.pop++; this.stars += 10; this.power(3); this.say('p', this.pop); } if (this.bh <= 0) { this.bh = 0; this.state('last'); } }
  hush(s) { this.stars += 12; this.say('hush', s); this.hurt(this.bossMax * .04); if (this.bs.k === 'maw') this.state('stun'); }
  power(n) { if (this.cn || this.ch >= FULL || this.T < T1) return; this.ch = Math.min(FULL, this.ch + n); if (this.ch >= FULL) { this.say('cr'); this.ready = this.T; } }
  damage(d, a, id) { const v = d * this.L.hit; this.hull = Math.max(0, this.hull - v); this.say('d', id, r1(v), r2(a)); this.wear += v; if (this.wear > 11) { this.wear = 0; this.crack(); } if (this.hull <= 0) this.lose('hull'); }
  crack() { const F = [0, 1, 2, 3, 4, 5].filter(k => !this.br[k]); if (!F.length) return; const k = this.R.pick(F); this.br[k] = 3; this.say('br', k); }
  repair(k, n) { this.br[k] = Math.max(0, this.br[k] - n); if (this.br[k]) return this.say('fs', k, this.br[k]); this.fixes++; this.add(5, 'fix'); this.hull = Math.min(100, this.hull + 3); this.power(4); this.say('fx', k); }

  // ============ 合体砲 ============
  press(s) {
    const T = this.T; if (this.over) return; if (!this.cn) { if (this.ch < FULL) return; this.cn = { t: T, m: 0, at: [] }; this.seats.forEach((q, i) => { if (!q.i) this.ai[i].push = T + this.R.r(...CPU.push); }); } if (this.cn.m >> s & 1) return; this.cn.m |= 1 << s; this.cn.at.push(T); if (this.seats[s].i) this.add(s, 'push'); this.say('cp', s, r2(PUSH - (T - this.cn.t)));
    if (this.cn.m === 63) this.fire();
  }
  fire() {
    const c = this.cn, n = c.at.length, sync = n === 6 && c.at[5] - c.at[0] < 1.5, f = (.45 + .55 * n / 6) * (sync ? 1.25 : 1), T = this.T; this.cn = null; this.ch = 0; this.nCan++; this.say('cf', c.m, sync ? 1 : 0); this.ready = 0;
    this.P.mobs.forEach((m, i) => { if (T > m.t0 && !this.dead.has(MOB + i) && mobAt(m, T, [0, 0])) this.kill(MOB + i, -1); }); this.P.rocks.forEach((r, i) => { if (r.t > T && r.t < T + 5.5 && !this.dead.has(i)) this.kill(i, -1); }); for (const r of this.live) if (r.t > T && !this.dead.has(r.id)) this.kill(r.id, -1);
    this.quiet = T + 1.6; const b = this.bs; if (!b) return; if (b.k === 'last') { this.stars += 60; return this.state('win'); } if (b.k === 'maw' && T - b.t < MAW[1]) { this.hurt(this.bossMax * .09 * f); return this.hush(-1); } if (b.k !== 'in') this.hurt(this.bossMax * .1 * f);
  }

  // ============ 星くい ============
  state(k, T = this.T) {
    const b = this.bs = { n: this.bs ? this.bs.n + 1 : 0, k, t: r2(T), d: STATE[k], s: this.R() < .5 ? -1 : 1 }; this.maw = 0; this.bit = 0; this.say('bs', b.n, b.k, b.t, b.s, r1(this.bh)); const A = bossActs(b, this.seed, this.lv); this.live = this.live.filter(r => r.t > T - 1).concat(A.rocks); this.extra = this.extra.filter(q => q.hit > T).concat(A.bolts).sort((a, c) => a.hit - c.hit); this.ring = A.gems; if (k === 'last') { this.live = []; this.extra = []; this.ch = FULL; this.cn = null; this.ready = T; this.say('cr'); }
  }
  beast() {
    const T = this.T; if (!this.bs) { if (T >= T3) { this.fight = T + STATE.in; this.state('in', T3); } return; } const b = this.bs, u = T - b.t; if (b.k === 'win' || b.k === 'gulp') { if (u >= b.d) this.finish(b.k === 'win' ? 'win' : 'time'); return; }
    if (b.k === 'maw' && !this.bit && u > MAW[1] + LAG) { this.bit = 1; this.say('bite'); this.damage(20, 0, BOSS); this.crack(); } if (b.k === 'last') { if (u >= b.d && !this.cn) { this.bh = this.bossMax * .12; this.pop = Math.min(this.pop, 6); this.say('back'); this.turn = 0; this.state('swim'); } return; }
    if (T > this.fight + FIGHT && b.k !== 'stun') return this.state('gulp'); if (u >= b.d) { this.turn = b.k === 'in' ? 0 : b.k === 'stun' ? this.turn : (this.turn + 1) % 3; this.state(b.k === 'stun' ? ORDER[this.turn = (this.turn + 1) % 3] : ORDER[this.turn]); }
  }
  lose(y) { if (this.over || (this.bs && this.bs.k === 'win')) return; this.finish(y); }
  finish(y) {
    if (this.over) return; this.over = 1; const win = y === 'win', L = this.L, T = this.T, left = win ? Math.max(0, FIGHT - (T - this.fight)) : 0, pt = Math.round((this.stars * 90 + this.block * 60 + this.fixes * 80 + (win ? 3000 + this.hull * 45 + left * 30 : 0)) * L.k / 10) * 10;
    this.say('end', y); this.flush(); this.done({ win, y, p: pt, stars: this.stars, hull: Math.round(this.hull), T: Math.round(T), lv: this.lv, block: this.block, fix: this.fixes, can: this.nCan, bh: Math.round(this.bh / this.bossMax * 100), l: this.seats.map((q, s) => ({ i: q.i, k: q.k, n: q.n, s, r: q.i ? this.stat.get(q.i) : null })) });
  }

  // ============ 進める ============
  tick(now = this.now()) {
    if (this.over) return; const T = (now - this.at) / 1000, dt = clamp(T - this.T, 0, .5); this.T = T; if (T < 0) return; if (dt) this.seats.forEach((q, s) => { if (!q.i || T > this.on[s] + IDLE) this.auto(s, dt); }); const J = T - LAG, L = this.L;
    // 岩・星の輪
    const R = this.P.rocks; while (this.pr < R.length && R[this.pr].t <= J) { const i = this.pr++, r = R[i]; if (this.dead.has(i)) continue; if (hits(r.r, r.x, r.y, this.posAt(r.t))) { this.dead.set(i, T); this.damage(8 + r.r * 3.2, 0, i); this.say('x', i); } } const G = this.P.gems; while (this.pg < G.length && G[this.pg].t <= J) { const i = this.pg++, g = G[i], p = this.posAt(g.t); if (Math.hypot(p[0] - g.x, (p[1] - g.y) * 1.2) < 3.7) { this.stars += 5; this.power(6); this.add(0, 'gem'); this.say('g', i, 1); } else this.say('g', i, 0); }
    while (this.ring.length && this.ring[0].t <= J) { const g = this.ring.shift(), p = this.posAt(g.t), ok = Math.hypot(p[0] - g.x, (p[1] - g.y) * 1.2) < 3.7; if (ok) { this.stars += 3; this.power(5); this.add(0, 'gem'); } this.say('g', g.id, ok ? 1 : 0); }
    // 突っこんでくる敵・飛んでくる弾
    while (this.pm < this.rams.length && this.rams[this.pm].t <= J) { const { i, t } = this.rams[this.pm++], m = this.P.mobs[i], id = MOB + i; if (this.dead.has(id)) continue; this.dead.set(id, T); this.meet(rel(m.a + m.w * (m.t2 - m.t1)), t, m.k ? 8 : 6, id); }
    for (const [B, own] of [[this.bolts, 1], [this.extra, 0]]) while (B.length && B[0].hit <= J) { const b = B.shift(); if (own) { const d = this.dead.get(MOB + b.m); if (d !== undefined && d < b.t + .05) continue; } if (b.t < (this.quiet || 0) && b.hit > (this.quiet || 0) - 1.6) continue; this.meet(b.a, b.hit, own ? 5 : 6, b.id); } // 合体砲を撃ったとき、飛んでいた弾は消える
    this.live = this.live.filter(r => { if (r.t > J) return true; if (!this.dead.has(r.id)) { const a = this.aim.get(r.id) || [0, 0], x = r.x === 'S' ? a[0] : r.x, y = r.x === 'S' ? a[1] : r.y; if (hits(r.r, x, y, this.posAt(r.t))) { this.dead.set(r.id, T); this.damage(4 + r.r * 2.6, r.v < 0 ? 3.14 : 0, r.id); this.say('x', r.id); } } return r.t > T - 2; });
    for (const r of this.live) if (r.x === 'S' && !this.aim.has(r.id) && T >= r.t - 2.7) { const p = this.posAt(T); this.aim.set(r.id, p); this.say('am', r.id, r1(p[0]), r1(p[1])); }
    // 力・もれ・状態
    if (T > T1) { const w = this.seats[5].i && T < this.on[5] + IDLE && T - this.wt > 1.2 ? 0 : this.wheel; if (this.seats[5].i) this.add(5, 'wheel', w * dt); this.power((.55 + 2.2 * w) * dt); } if (this.br[5]) { this.hull = Math.max(0, this.hull - .65 * L.hit * dt); if (this.hull <= 0) return this.lose('hull'); } if (this.over) return;
    if (this.cn && T - this.cn.t > PUSH) this.fire(); this.beast(); if (!this.over) this.flush();
  }
  // 盾で受けられるかを決める。a: 来る向き
  meet(a, t, d, id) { if (Math.abs(rel(a - this.angAt(t))) < WIDE[this.br[4] ? 1 : 0]) { this.block++; this.stars++; this.power(1.3); this.add(4, 'block'); this.say('b', id, r2(a)); } else this.damage(d, a, id); }
  flush() {
    const p = this.pos[this.pos.length - 1], g = this.gun.slice(1).map(q => [r2(q[0]), r2(q[1]), q[2]]); this.send({ q: 's', T: r2(this.T), p: [r2(p[1]), r2(p[2])], g, a: r2(this.sh[this.sh.length - 1][1]), w: r2(this.wheel), h: r1(this.hull), c: Math.floor(this.ch * 10) / 10, b: this.br, n: this.stars, B: this.bs ? [Math.round(this.bh), r1(this.maw)] : 0, e: this.ev }); this.ev = [];
  }
  // 途中から乗る人・つなぎ直した人に、いまの様子をまとめて渡す
  full() { return { seed: this.seed, lv: this.lv, at: this.at, seats: this.seats, bm: this.bossMax, bh: Math.round(this.bh), maw: this.L.maw * (.7 + .1 * this.men), dead: [...this.dead.keys()], bs: this.bs && [this.bs.n, this.bs.k, this.bs.t, this.bs.s], pop: this.pop, br: this.br, h: r1(this.hull), c: r1(this.ch), n: this.stars, p: this.pos[this.pos.length - 1].slice(1), a: this.sh[this.sh.length - 1][1] }; }

  // ============ CPU ============
  auto(s, dt) {
    const a = this.ai[s], T = this.T, R = this.R; if (this.cn && a.push && T >= a.push) { a.push = 0; this.press(s); if (!this.cn && this.over) return; } if (T < T1 - 2) return;
    if (s === 0) this.steer(a, dt, R); else if (isGun(s)) this.gunner(s, a, dt, R); else if (s === 4) this.guard(a, dt, R); else this.mend(a, R);
  }
  steer(a, dt, R) {
    const T = this.T, C = CPU.helm, p = this.pos[this.pos.length - 1]; if (T > (a.next || 0)) { // つぎに来る岩の壁や、はき出された岩を見て、行き先を決める
      const w = this.P.wave.find(q => q[0] > T + .3); if (w && w[0] - T < 4.4) { if (a.w !== w) { a.w = w; a.go = T + C.late * R.r(.5, 1.4); const m = R() < C.miss ? 2.2 : 1; a.to = [w[1] + C.err * m * R.r(-1, 1), w[2] + C.err * .7 * m * R.r(-1, 1)]; } }
      else if (this.ring.length && this.ring[0].t - T < 2.6) { const g = this.ring[0]; if (a.w !== g) { a.w = g; a.go = T + C.late * R.r(.5, 1.4); a.to = [g.x + C.err * R.r(-1, 1), g.y + C.err * .7 * R.r(-1, 1)]; } }
      else { const r = this.live.find(q => q.t > T + .3 && q.t - T < 2.2 && !this.dead.has(q.id) && !(a.seen || (a.seen = new Set())).has(q.id)); if (r) { a.seen.add(r.id); const m = r.x === 'S' ? this.aim.get(r.id) || p.slice(1) : [r.x, r.y]; if (hits(r.r, m[0], m[1], [p[1], p[2]]) && R() > C.miss * 1.3) { const sx = p[1] >= m[0] ? 1 : -1, x = m[0] + sx * (r.r + HX); a.to = Math.abs(x) < LANE[0] ? [x, p[2]] : [m[0] - sx * (r.r + HX), p[2]]; a.go = T + C.late * .35; } } else if (T - (a.go || 0) > 3) { a.to = [2.6 * Math.sin(T * .3), 1.2 * Math.sin(T * .23)]; } } a.next = T + .2;
    }
    if (!a.to || T < (a.go || 0)) return this.put(this.pos, [T, p[1], p[2]]); const v = C.v * (1 - .22 * ((this.br[0] ? 1 : 0) + (this.br[1] ? 1 : 0))) * dt, dx = clamp(a.to[0], -LANE[0], LANE[0]) - p[1], dy = clamp(a.to[1], -LANE[1], LANE[1]) - p[2], d = Math.hypot(dx, dy), k = d > v ? v / d : 1; this.put(this.pos, [T, p[1] + dx * k, p[2] + dy * k]);
  }
  gunner(s, a, dt, R) {
    const T = this.T, C = CPU.gun, S = this.pos[this.pos.length - 1].slice(1), [mid, wide] = ARC[s], g = this.gun[s], see = p => p && Math.abs(rel(Math.atan2(p[0] - S[0], -p[2]) - mid)) < wide; const at = id => { if (id >= BOSS) { const b = this.bs; return b && ['swim', 'ring', 'maw', 'stun'].includes(b.k) ? bossAt(b, T).p : null; } if (this.dead.has(id)) return null; const o = this.thing(id); if (!o) return null; return id < MOB ? o.t < T || o.t - T > 4.2 ? null : [o.x, o.y, (T - o.t) * o.v] : id < SPIT ? mobAt(o, T, S) : o.t < T ? null : spitAt(o, T, this.aim.get(id) || [0, 0]); };
    let p = a.id === undefined ? null : at(a.id); if (!p || !see(p)) { // 新しい相手を探す。見つけても、すぐには撃てない
      a.id = undefined; g[2] = 0; if (T < (a.t || 0)) return; let b = null, bd = 1e9; const look = id => { const q = at(id); if (!see(q)) return; const d = Math.hypot(...q) * R.r(.7, 1.3) + (id >= BOSS ? 25 : 0); if (d < bd) { bd = d; b = id; } }; this.P.mobs.forEach((m, i) => { if (m.t0 < T - .4 && rammed(m) > T) look(MOB + i); }); if (s === 1) for (let i = this.pr; i < this.P.rocks.length && this.P.rocks[i].t < T + 4.2; i++) look(i); if (s === 1) for (const r of this.live) if (r.v > 0) look(r.id); look(BOSS); if (b === null) return void (a.t = T + .3); a.id = b; a.t = T + R.r(...C.see); p = at(b);
    }
    const to = Math.atan2(p[0] - S[0], -p[2]), el = Math.atan2(p[1] - S[1] - 1.5, Math.hypot(p[0] - S[0], p[2])); g[0] += rel(to - g[0]) * Math.min(1, dt * 5); g[1] += (el - g[1]) * Math.min(1, dt * 5); if (T < a.t) return; g[2] = 1; const hot = this.br[s === 1 ? 2 : 3] ? 2 : 1; a.t = T + C.gap * hot * R.r(.8, 1.25); if (R() < C.hit) { const id = a.id >= BOSS ? this.bs.k === 'maw' && R() < .55 ? BOSS + 10 : R() < .3 ? BOSS + 1 : BOSS : a.id; this.shoot(s, id); if (this.dead.has(id) && R() < C.rest) { a.t = T + R.r(.8, 1.8); g[2] = 0; } }
  }
  guard(a, dt, R) {
    const T = this.T, C = CPU.wall, h = this.sh[this.sh.length - 1], skip = a.skip || (a.skip = new Map()), no = id => { let v = skip.get(id); if (v === undefined) skip.set(id, v = R() < C.miss); return v; }; let b = null, t = 1e9; const look = (q, w, id) => { if (w > T - .05 && w < T + 2.1 && w < t && !no(id)) { t = w; b = q; } };
    for (let i = this.pm; i < this.rams.length && this.rams[i].t < T + 2.1; i++) { const q = this.rams[i], m = this.P.mobs[q.i]; if (!this.dead.has(MOB + q.i)) look(rel(m.a + m.w * (m.t2 - m.t1)), q.t, MOB + q.i); } for (const q of this.bolts) { if (q.hit > T + 2.1) break; if (q.t < T && !(this.dead.get(MOB + q.m) < q.t)) look(q.a, q.hit, q.id); } for (const q of this.extra) { if (q.hit > T + 2.1) break; if (q.t < T) look(q.a, q.hit, q.id); }
    if (b !== a.b) { a.b = b; a.go = T + C.late * R.r(.5, 1.4) * .5; } if (b === null || T < a.go) return this.put(this.sh, [T, h[1]]); const d = rel(b - h[1]), v = C.v * dt; this.put(this.sh, [T, rel(h[1] + clamp(d, -v, v))]);
  }
  mend(a, R) { const T = this.T, C = CPU.fix; if (a.dv === undefined || !this.br[a.dv]) { const k = this.br.findIndex(v => v > 0); if (k < 0) { a.dv = undefined; this.wheel = C.wheel; return; } a.dv = k; a.t = T + C.see * R.r(.7, 1.4) + R.r(...C.step); this.wheel = 0; return; } this.wheel = 0; if (T >= a.t) { a.t = T + R.r(...C.step); this.repair(a.dv, 1); } }
}
const HX = 3.4, IDLE = 5, // IDLE: 席の人から何も届かないまま、CPU が代わるまでの秒数
  ALL = Array.from({ length: 16 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));

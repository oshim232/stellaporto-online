// 向かい合って遊ぶミニゲーム：誘う・受ける、2人の立ち位置と動き、カメラ、効果、進み具合。まわりの人どうしの勝負も同じしくみで映す。
// 勝ち負けはサーバー（server/duel.js）が決め、ここは届いた合図を、園の時計に合わせて見せる
import { game, TM, NEAR, Fight, STEP, LIMIT, HP, START, RIM } from './duel-rules.js';
import { DuelUI } from './duel-ui.js';
import { force } from './acts.js';
import { rel, turn } from './crowd.js';
import { Sparks } from './dive-fx.js';
import { nameCut } from './share.js';
import { PI, TAU, clamp, mix, smooth, norm } from './math.js';

const SIDE = .94, NIL = {}, IDLE = () => -900 + performance.now() / 1000 % 600; // SIDE: 立つ所（まん中からの長さ）。IDLE: 拍が始まる前の、待っているあいだの時刻
const BEATS = [['じゃん', 'けん', 'ぽん！'], ['あい', 'こで', 'しょ！'], ['あっち', '向いて', 'ホイ！']], GOLD = [1, .78, .26], SEA = [.35, .78, .95];

// 1つの勝負。who: [誘った人, 受けた人] の番号  me: 自分がどちらか（見ているだけなら -1）  P: 2人の、いまの位置と動き
class Match {
  constructor(D, o) { this.D = D; this.id = o.d; this.who = o.w; this.me = o.w.indexOf(D.on.net.i); this.floor(o.s); this.P = [0, 1].map(i => ({ ...D.where(o.w[i], this, i), v: 0, sp: 0, q: '', T: 0, std: '', du: NIL })); this.start(o); }
  floor([x, y, z, a, r]) { this.s = { x, y, z, a, r, ux: Math.sin(a), uz: Math.cos(a) }; }
  start(o) { this.floor(o.s); this.g = o.g; this.ph = 'go'; this.at = o.at; this.sc = [0, 0]; this.k = ''; this.n = 0; this.F = null; this.w = -1; this.why = ''; this.again = 0; this.want = [0, 0]; this.fell = 0; this.from = this.P.map(p => ({ x: p.x, z: p.z, a: p.a })); this.limit = o.at + TM.WALK + 6000; }
  // 立つ所。i の人の、まん中からの位置（m）
  spot(i, d) { const s = this.s, k = i ? d : -d; return [s.x + s.ux * k, s.z + s.uz * k]; }
  msg(o) {
    const t = this.D.now(); if (o.q === 'rd') { this.ph = 'rd'; this.k = o.k; this.n = o.n; this.at = o.at; this.end = o.end; this.sig = o.sig; this.l = o.l; this.v = [null, null]; this.set = [0, 0]; this.lit = 0; this.limit = (o.end || o.sig || o.at + LIMIT) + 7000; if (o.k === 'f') { this.F = new Fight(this.s.r); this.guess = []; this.seen = new Set(); this.shown = 0; } }
    else if (o.q === 'set') this.set[o.i] = 1; else if (o.q === 'pon') { this.ph = 'pon'; this.at = o.k === 'q' ? Math.max(o.at, t - 60) : o.at; this.v = o.v; this.w = o.w; this.sc = o.sc; this.l = o.l; this.f = o.f; this.beat = 0; this.told = 0; this.word = o.k === 'h' ? 2 : this.again; this.again = o.k === 'r' && o.w < 0 ? 1 : 0; this.limit = o.at + 9000; }
    else if (o.q === 'in') this.input(o); else if (o.q === 'end') { if (this.F && o.k) { this.F.to(o.k); this.hp = o.hp; } this.ph = 'end'; this.w = o.w; this.why = o.y; this.sc = o.sc; this.at = Math.max(o.at, t - 200); this.limit = o.at + o.ms + 6000; this.told = 0; }
    else if (o.q === 'more') this.want[o.i] = o.g, this.limit = t + TM.AFTER + 6000;
  }
  // 格闘の入力。自分の分は先に効かせておき、審判から正式な時刻が届いたら入れかえる
  input(o) { if (!this.F) return; if (o.i === this.me) { const j = this.guess.findIndex(e => e.n === o.n); if (j >= 0) for (const e of this.guess.splice(0, j + 1)) this.F.pull(e); } this.F.push({ k: o.k, i: o.i, c: o.c, q: o.z }); }
  tick(t) { return Math.floor((t - this.at) / STEP); }
  tell(c) { const D = this.D, t = D.now(), F = this.F; if (!F || this.ph !== 'rd' || this.tick(t) < 0 || F.s.over) return; const e = { k: this.tick(t + Math.min(D.on.net.rtt, 400) / 2) + 1, i: this.me, c, q: 1e9 + (this.no = (this.no || 0) + 1), n: this.no, t }; this.guess.push(F.push(e)); D.send({ q: 'in', c, n: this.no }); }
  // 1コマ進める：位置と、いまの動き
  step(dt, t) {
    const T = (t - this.at) / 1000, D = this.D, W = D.W; if (this.F && this.ph === 'rd') { while (this.guess.length && t - this.guess[0].t > 1500) this.F.pull(this.guess.shift()); this.F.to(Math.max(0, this.tick(t))); D.hits(this); }
    for (let i = 0; i < 2; i++) {
      const p = this.P[i], ox = p.x, oz = p.z, home = i ? this.s.a + PI : this.s.a; let to = home, rate = 11; p.std = ''; p.q = ''; p.du = NIL;
      if (this.ph === 'go') { const f = this.from[i], [x, z] = this.spot(i, this.g === 'fight' ? START : SIDE), d = Math.hypot(x - f.x, z - f.z), L = clamp(d / 2.5, .3, 1.35), k = smooth(0, 1, T / L); p.x = mix(f.x, x, k); p.z = mix(f.z, z, k); if (d > .45 && T < L - .12) to = Math.atan2(x - f.x, z - f.z); if (T > L + .05) this.ready(p, i); }
      else if (this.F) { const S = this.F.s, f = S.f[i], u = this.ph === 'rd' ? clamp((t - this.at) / STEP - S.k) : 1, c = this.spot(1, mix(f.px, f.x, u)); p.x = c[0]; p.z = c[1]; rate = 30; const go = ((p.x - ox) * this.s.ux + (p.z - oz) * this.s.uz) * (i ? -1 : 1); p.far = (p.far || 0) + go; p.mv = (p.mv || 0) + (clamp(go / Math.max(dt, .001) / 1.6, -1, 1) - (p.mv || 0)) * Math.min(1, dt * 14); this.brawl(p, i, f, S, t); }
      else { const [x, z] = this.spot(i, SIDE); p.x += (x - p.x) * Math.min(1, dt * 8); p.z += (z - p.z) * Math.min(1, dt * 8); this.act(p, i, T); }
      p.a = turn(p.a, p.a + rel(to - p.a), dt * rate); const v = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, .001); p.v += (Math.min(v, 6) - p.v) * Math.min(1, dt * 14); if (p.v < .04) p.v = 0; p.sp = this.ph === 'go' ? p.v : 0; const h = W.groundAt(p.x, p.z, this.s.y + .4, .5); p.y += ((h > -50 ? h : this.s.y) - p.y) * Math.min(1, dt * 14);
    }
  }
  pose(p, q, T, du = NIL) { p.q = q; p.T = T; p.du = du; }
  ready(p, i) { const g = this.g; if (g === 'fight') this.pose(p, 'box', performance.now() / 1000 % 600 + i * .4, { mv: p.mv || 0, far: p.far || 0 }); else if (g === 'quick') this.pose(p, 'aim', performance.now() / 1000 % 600 + i); else this.pose(p, 'jan', IDLE() + i * .3); }
  // じゃんけん・あっち向いてホイ・早うち
  act(p, i, T) {
    const won = i === this.w, s = TM.SHOW / 1000, k = this.k; if (this.ph === 'end') { if (this.w < 0) p.std = T < 2.6 ? 'bow' : ''; else if (won) p.std = T < 6.4 ? 'dance' : ''; else this.pose(p, 'gloom', T + 1); return; }
    if (this.ph === 'rd') { if (k === 'h') this.pose(p, i === this.l ? 'hoi' : 'turn', IDLE()); else this.ready(p, i); return; }
    if (k === 'r') { if (T < s + (this.w < 0 ? .8 : .95)) this.pose(p, 'jan', T); else if (this.w < 0) this.ready(p, i); else if (won) p.std = 'cheer'; else this.pose(p, 'gloom', T - s - .95); }
    else if (k === 'h') { const lead = i === this.l; if (T < s + 1) this.pose(p, lead ? 'hoi' : 'turn', T, { dir: this.v[i] }); else if ((this.w >= 0) === lead) p.std = 'cheer'; else this.pose(p, 'gloom', T - s - 1); }
    else if (this.f >= 0) i === this.f ? this.pose(p, 'gloom', T) : this.ready(p, i); else if (this.w < 0) this.ready(p, i); else if (won) T < 1.2 ? this.pose(p, 'toss', T) : p.std = 'cheer'; else if (T < .2) this.ready(p, i); else T < .85 ? this.pose(p, 'hurt', T - .2) : this.pose(p, 'dizzy', T);
  }
  // 格闘：計算の結果を動きにする
  brawl(p, i, f, S, t) {
    const fin = this.ph === 'end', el = k => Math.max(0, (t - this.at - k * STEP) / 1000); if (fin || S.over) {
      const w = fin ? this.w : S.w, T = (performance.now() - (this.fell = this.fell || performance.now())) / 1000; if (w === i) { if (T > .9) p.std = T < 7.4 ? 'dance' : ''; else this.ready(p, i); } else if ((fin ? this.why : S.why) === 'ko') this.pose(p, 'flop', T); else if (w < 0) p.std = T > .5 && T < 3 ? 'bow' : ''; else this.pose(p, 'gloom', T); return;
    }
    this.fell = 0; if (f.st > 0) { if (f.sk === 'b') this.pose(p, 'dizzy', el(f.sa)); else if (f.sk === 'r') this.pose(p, 'hurt', el(f.sa) + .12); else this.pose(p, 'hurt', el(f.sa)); } else if (f.a) this.pose(p, f.a === 'p' ? 'punch' : f.a === 'k' ? 'kick' : 'comet', el(f.at), { arm: f.n % 2 ? 1 : -1 }); else if (f.bl) this.pose(p, 'guard', el(f.ba)); else this.ready(p, i);
  }
}

export class Duels {
  // on: いっしょに歩くしくみの本体（online.js）。a: 園の道具箱
  constructor(on) { this.on = on; this.a = on.a; this.L = new Map(); this.by = new Map(); this.mine = null; this.ask = null; this.inn = null; this.sh = 0; this.out = 0; this.cp = [0, 0, 0]; this.cd = [0, 0, -1]; this.ui = new DuelUI(this); }
  get W() { return this.a.W; } get PLR() { return this.a.PLR; } get mates() { return this.on.mates; } get snd() { return this.a.snd; }
  now() { return this.on.net.now(); }
  send(o) { return this.on.net.send({ t: 'gm', ...o }); }
  bind() { this.fx = null; const D = this, R = this.a.R; R.hooks.push({ prep(r, cam, pl, dt) { D.glow(r, cam, dt); }, fwd(r) { const f = D.fx; if (f && f.n && f.p.done() && f.pd.done()) f.fwd(r); } }); this.clear(1); }
  busy(i) { return this.by.has(i); }
  mate(i) { return this.mates.M.get(i); }
  name(i) { const m = this.mate(i); return m ? m.cut : i === this.on.net.i ? nameCut(this.on.name) : '相手'; }
  kind(i) { const m = this.mate(i); return m ? m.k : this.a.opt.who; }
  // いま見えている位置。始まるときに、そこから歩きはじめる
  where(i, m, s) { const L = this.PLR, q = this.mate(i); if (i === this.on.net.i) return { x: L.p[0], y: L.p[1], z: L.p[2], a: L.face }; if (q && q.on) return { x: q.x, y: q.y, z: q.z, a: q.a }; const [x, z] = m.spot(s, SIDE); return { x, y: m.s.y, z, a: s ? m.s.a + PI : m.s.a }; }

  // --- 誘う・受ける ---
  invite(m, g) { if (this.mine || !this.on.on || this.PLR.ride) return; const no = !this.mate(m.i) ? 'gone' : m.r ? 'ride' : this.apart(m) > NEAR ? 'far' : ''; if (no) return this.a.tip(this.ui.why(no, m.name), 5000); if (!this.stage(this.PLR.p, [m.x, m.y, m.z], g)) return this.a.tip(this.tight(this.PLR.p, 'もう少し広い所で誘ってください。'), 5000); this.ask = { i: m.i, g, t: performance.now(), ms: TM.ASK }; this.send({ q: 'ask', i: m.i, g }); this.ui.card(); }
  apart(m) { const p = this.PLR.p; return Math.hypot(m.x - p[0], m.z - p[2]); }
  stop() { if (!this.ask) return; this.ask = null; this.send({ q: 'stop' }); this.ui.card(); }
  reply(y, w) { const n = this.inn; if (!n) return; this.inn = null; this.ui.card(); if (!y) return this.send({ q: 'ans', i: n.i, y: 0, w }); const m = this.mate(n.i), s = m && m.on && this.stage([m.x, m.y, m.z], this.PLR.p, n.g); if (!s && m && m.on && this.apart(m) <= NEAR) { this.a.tip(this.tight(this.PLR.p, '広い所へ移ってから遊んでください。'), 5000); return this.send({ q: 'ans', i: n.i, y: 0, w: 'place' }); } this.stop(); this.send({ q: 'ans', i: n.i, y: 1, s: s || 0 }); }
  msg(o) {
    if (!this.W || !this.PLR || !this.a.playing) { if (o.q === 'ask') this.send({ q: 'ans', i: o.i, y: 0, w: 'ride' }); if (o.q !== 'over') return; } // 園を組み立て直しているあいだは受けない
    if (o.q === 'ask') { const m = this.mate(o.i), n = { i: o.i, g: o.g, t: performance.now(), ms: o.ms }; this.inn = n; if (!m || m.away || !game(o.g)) return this.reply(0, 'no'); if (!this.a.opt.game) return this.reply(0, 'off'); if (this.PLR.ride || this.mine) return this.reply(0, 'ride'); this.ui.card(); this.snd.duel('call'); return; } // 「隠す」にした人からのお誘いは、だまって断る
    if (o.q === 'wait') { if (this.ask) this.ask.ms = o.ms; return; } if (o.q === 'stop') { if (this.inn && this.inn.i === o.i) { this.inn = null; this.ui.card(); } return; }
    if (o.q === 'no') { if (this.ask && this.ask.i === o.i) this.ask = null; this.ui.card(); return this.a.tip(this.ui.why(o.y, this.name(o.i).replace(/\|/g, '')), 5200); }
    if (o.q === 'go') return this.go(o); const m = this.L.get(o.d); if (!m) return; if (o.q === 'over') return this.drop(m, o.y, o.i); m.msg(o); if (m === this.mine) this.ui.msg(o, m); else this.watch(o, m);
  }
  go(o) {
    let m = this.L.get(o.d); if (m && m.who.join() !== o.w.join()) { this.drop(m, '', -1); m = null; } if (m) m.start(o); else { // 番号が同じでも、別の人たちなら別の勝負（サーバーが置き直されると、番号は1から始まる）
      m = new Match(this, o); this.L.set(m.id, m); m.who.forEach((i, s) => this.by.set(i, [m, s])); } if (!this.fx && this.a.R) this.fx = new Sparks(420); // 光の粒は、はじめて勝負があったときに用意する
    if (m.me < 0) return; const first = this.mine !== m; this.mine = m; this.ask = this.inn = null; this.ui.card(); if (first) { this.back = this.PLR.p.slice(); this.cp = (this.PLR.eye || [0, 2, 0]).slice(); this.cd = this.look ? this.look.slice() : [0, 0, -1]; this.a.open(null); } this.PLR.jx = this.PLR.jy = 0; this.mv = 0; this.gd = 0; this.view(m); this.ui.begin(m, first);
  }
  // 終わり。y: 理由  i: やめた・いなくなった人
  drop(m, y, i) {
    this.L.delete(m.id); for (const w of m.who) { const b = this.by.get(w); if (b && b[0] === m) this.by.delete(w); this.ui.bar(this.mate(w), null); } if (m !== this.mine) return; this.mine = null; this.ui.close(); const L = this.PLR, p = m.P[m.me], W = this.W; if (!L || !W) return;
    let q = [p.x, p.y, p.z]; if (!W.free(q[0], q[2], q[1], L.b.f.r * .8)) { W.resolve(q, L.b.f.r); if (!W.free(q[0], q[2], q[1], .2)) q = this.back; } L.go(q[0], q[1], q[2], p.a + PI); L.pitch = -.06; L.b.pose = ''; this.out = .85; const t = this.ui.why(y, this.name(m.who[1 - m.me]).replace(/\|/g, ''), i === m.me); if (t) this.a.tip(t, 5200);
  }
  leave() { const m = this.mine; if (!m) return; this.send({ q: 'bye' }); this.drop(m, 'mine', m.me); }
  // つながりが切れた・園を移った・描画を組み立て直す。つながっていれば、相手をすぐ自由にする
  clear(quiet) { if (this.ask) this.send({ q: 'stop' }); if (this.mine) this.send({ q: 'bye' }); this.ask = this.inn = null; this.ui.card(); for (const m of [...this.L.values()]) this.drop(m, quiet ? '' : 'cut', -1); }
  left(i) { const b = this.by.get(i); if (b && b[0] !== this.mine) this.drop(b[0], '', -1); /* 見えなくなった人の勝負は、もう映さない */ if (this.ask && this.ask.i === i) { this.ask = null; this.ui.card(); } if (this.inn && this.inn.i === i) { this.inn = null; this.ui.card(); } }

  // --- 舞台さがし ---
  tight(p, t) { return this.W.way && this.W.way(p[0], p[2], 5).length ? 'ここは|パレードの|通り道です。|少しはなれた|所で|遊んでください。' : 'ここは場所がせまくて遊べません。' + t; }
  // 2人の近くで、まっすぐ向かい合えて、平らで、何もない線を探す。パレードの通り道はよける。[中心 x y z, a から見た b の向き, 半分の長さ]
  stage(A, B, g) {
    const W = this.W, need = g === 'fight' ? RIM[0] : 1.2, want = g === 'fight' ? RIM[1] : 1.7, mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2, y0 = Math.abs(A[1] - B[1]) < 1.2 ? (A[1] + B[1]) / 2 : B[1], a0 = Math.atan2(B[0] - A[0], B[2] - A[2]), way = W.way ? W.way(mx, mz, 11) : [], hit = (x, z) => way.some(w => (w[0] - x) ** 2 + (w[1] - z) ** 2 < 7.3); let best = null, bs = -1e9;
    for (const [r, n] of [[0, 1], [.7, 6], [1.4, 8], [2.3, 10], [3.3, 12], ...(way.length ? [[4.2, 16], [5, 18]] : [])]) {
      if (best && bs > want * 3 - r * .8) break; for (let j = 0; j < n; j++) {
        const x = mx + Math.sin(j / n * TAU) * r, z = mz + Math.cos(j / n * TAU) * r, y = W.groundAt(x, z, y0 + .4, .7); if (y < -50 || Math.abs(y - y0) > 1 || !W.free(x, z, y, .45) || hit(x, z)) continue;
        for (const d of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4]) { const a = a0 + d, L = [1, -1].map(s => { let l = 0; for (let e = .3; e <= want + .001; e += .2) { const X = x + Math.sin(a) * e * s, Z = z + Math.cos(a) * e * s, h = W.groundAt(X, Z, y + .3, .5); if (h < -50 || Math.abs(h - y) > .22 || !W.free(X, Z, h, .45) || hit(X, Z)) break; l = e; } return l; }), c = (L[0] - L[1]) / 2, h = Math.min(want, (L[0] + L[1]) / 2); if (h < need) continue; const v = h * 3 - (r + Math.abs(c)) * .8 - Math.abs(d) * .5; if (v > bs) { bs = v; best = [x + Math.sin(a) * c, y, z + Math.cos(a) * c, a, Math.max(RIM[0], h)]; } }
      }
    }
    return best && best.map(v => Math.round(v * 1000) / 1000);
  }

  // --- 毎コマ ---
  // 進めて、自分の勝負の途中ならカメラを返す。ここでつまずいても園は止めず、勝負だけを終わらせる
  run(dt) { if (!this.L.size) return null; try { this.step(dt); return this.cam(dt); } catch (e) { console.error('duel', e); if (this.mine) this.send({ q: 'bye' }); try { for (const m of [...this.L.values()]) this.drop(m, 'stop', -1); } catch (_) { this.L.clear(); this.by.clear(); this.mine = null; } return null; } }
  step(dt) {
    if (!this.L.size) return; const t = this.now(); for (const m of [...this.L.values()]) { m.step(dt, t); if (t > m.limit) { if (m === this.mine) this.send({ q: 'bye' }); this.drop(m, 'stop', -1); continue; } if (m.ph === 'pon') this.rhythm(m, (t - m.at) / 1000); } if (this.mine) this.ui.tick(dt, t); this.sh = Math.max(0, this.sh - dt * 3.2);
  }
  // 拍に合わせて、声と音を出す
  rhythm(m, T) {
    if (m.k === 'q') return; const b = TM.BEAT / 1000, g = m === this.mine ? 1 : this.far(m); while (m.beat < 3 && T >= m.beat * b - .02) { const i = m.beat++; if (g > 0) this.snd.duel(i < 2 ? 'beat' : 'pon', g); if (m === this.mine) this.ui.call(BEATS[m.word][i], '', i === 2 ? 'pon' : 'beat'); if (i === 2) this.open(m); }
    if (!m.told && T > TM.SHOW / 1000 + .75) { m.told = 1; if (m === this.mine) this.ui.told(m); }
  }
  // 手や向きを、頭の上に出す
  open(m) { m.who.forEach((w, i) => { const icon = m.k === 'r' ? 'h' + m.v[i] : i === m.l ? 'p' + m.v[i] : 'f' + m.v[i]; this.ui.show(m, i, icon); }); }
  far(m) { const e = this.PLR.eye || this.PLR.p; return clamp(1 - Math.hypot(m.s.x - e[0], m.s.z - e[2]) / 34) * .7; }
  // まわりの人どうしの勝負の知らせ
  watch(o, m) { if (o.q !== 'end' || o.w < 0) return; const d = Math.hypot(m.s.x - this.PLR.p[0], m.s.z - this.PLR.p[2]), a = this.mate(m.who[o.w]), b = this.mate(m.who[1 - o.w]); if (d < 45 && a && b && !a.away && !b.away) this.on.feed(`${a.cut}さんが|${b.cut}さんに|${game(m.g).n}で|勝ちました`, a.k); }

  // 新しく当たった分だけ、効果と音を出す（計算をやり直しても、同じものは1回だけ）
  hits(m) {
    const F = m.F, my = m === this.mine; if (!my) m.who.forEach((w, i) => this.ui.bar(this.mate(w), F.s.f[i].hp / HP)); const g = my ? 1 : this.far(m); F.s.f.forEach((f, i) => { const id = 'a' + i + ':' + f.n; if (!f.a || m.seen.has(id)) return; m.seen.add(id); if (g > 0) this.snd.duel(f.a === 's' ? 'charge' : 'swing', g); if (f.a === 's' && my) this.ui.pop(m, i, '流星アタック！', 'big'); });
    for (const e of F.fx) {
      const id = e.t[0] + e.i + ':' + e.n; if (m.seen.has(id) || e.k < F.s.k - 40) continue; m.seen.add(id); if (e.t === 'miss') continue; const j = 1 - e.i, p = m.P[j], q = m.P[e.i], d = Math.hypot(q.x - p.x, q.z - p.z) || 1, c = [p.x + (q.x - p.x) / d * .36, p.y + 1.02 + (e.a === 'k' ? -.1 : .08), p.z + (q.z - p.z) / d * .36], heavy = e.a !== 'p', K = this.gain || 1;
      if (e.t === 'hit') { this.star(c, e.a === 's' ? 16 : heavy ? 9 : 5, e.a === 's' ? 5 : heavy ? 3.6 : 2.7, e.a === 's' ? .3 : heavy ? .24 : .18, GOLD); if (g > 0) this.snd.duel(e.a === 's' ? 'smash' : heavy ? 'kick' : 'hit', g); if (my) { this.sh = Math.max(this.sh, e.a === 's' ? 1.6 : heavy ? .8 : .4); this.ui.pop(m, j, e.c ? 'カウンター！' : e.a === 's' ? 'ドカン！' : heavy ? 'バシッ！' : 'ポカッ', heavy || e.c ? 'big' : ''); this.ui.hurt(j); if (j === m.me && !this.a.calm && navigator.vibrate) try { navigator.vibrate(e.a === 's' ? 90 : heavy ? 45 : 20); } catch (_) { } } }
      else { if (this.fx) this.fx.add({ p: c, v: [0, 0, 0], s: .55, c: SEA.map(v => v * K), a: .9, k: 3, life: .32, grow: 1.6 }); if (g > 0) this.snd.duel(e.t === 'break' ? 'break' : 'guard', g); if (my) this.ui.pop(m, j, e.t === 'break' ? 'ガードが割れた！' : 'ガード！', e.t === 'break' ? 'big' : 'gd'); if (e.t === 'break') this.star(c, 12, 4, .16, SEA); }
    }
  }
  star(p, n, v, s, col) { const f = this.fx, K = this.gain || 1; if (!f) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, y = Math.random() * 1.5 - .35, h = Math.sqrt(Math.max(.1, 1 - y * y)), w = v * (.5 + Math.random() * .7); f.add({ p: p.slice(), v: [Math.sin(a) * h * w, y * w + .6, Math.cos(a) * h * w], s: s * (.6 + Math.random() * .8), c: col.map(q => q * K), a: 1, k: i % 4 === 3 ? 1 : 5, life: .45 + Math.random() * .3, g: -5, drag: 2.2, rot: Math.random() * 2, spin: Math.random() * 8 - 4, m: 0, hold: 1 }); } f.add({ p: p.slice(), v: [0, 0, 0], s: s * 2.4, c: col.map(q => q * K), a: .6, k: 3, life: .3, grow: 2.4, m: 0 }); f.add({ p: p.slice(), v: [0, 0, 0], s: s * 4, c: col.map(q => q * K), a: .7, k: 0, life: .2, grow: .6, m: 0 }); }
  // 地面の星の輪、夜の明かり、目を回しているときの星、必殺技の尾
  glow(r, cam, dt) {
    const f = this.fx; if (!f) return; f.begin(dt); this.gain = 1.15 / Math.max(.07, r.L.wexp); const K = this.gain, e = cam.p, time = r.time; for (const m of this.L.values()) {
      if (Math.hypot(m.s.x - e[0], m.s.z - e[2]) > 70) continue; const s = m.s, L = (m.g === 'fight' ? s.r : 1.05) + .62, w = m.g === 'fight' ? 1.05 : 1.15, N = m.g === 'fight' ? 34 : 24, on = m.ph === 'go' ? smooth(.2, 1.2, (this.now() - m.at) / 1000) : 1; if (r.L.lamps > .05 && r.dynLights) r.dynLights.push({ p: [s.x, s.y + 3.1, s.z], r: 6.5, c: [8.5, 7.2, 5.4].map(v => v * r.L.lamps * on) }); // 暗い時間は、舞台をほんのり照らす
      for (let i = 0; i < N; i++) { const a = i / N * TAU + time * .10, c = Math.cos(a), q = Math.sin(a), X = L * Math.sign(c) * Math.pow(Math.abs(c), .72), Z = w * Math.sign(q) * Math.pow(Math.abs(q), .72), x = s.x + s.ux * X + s.uz * Z, z = s.z + s.uz * X - s.ux * Z, tw = .75 + .25 * Math.sin(time * 3 + i * 2.1); f.put([x, s.y + .07, z], .15 * on, GOLD.map(v => v * K * .9 * tw), .95 * on, 5, a + time * .4, 0); }
      m.P.forEach((p, i) => { const M = m.me === i ? this.PLR.b : (this.mate(m.who[i]) || NIL).p, H = M && M.f ? M.f.H || 1.5 : 1.5, low = p.q === 'flop' ? M && M.f.hum ? H * .62 : 1.05 : H, back = p.q === 'flop' && !(M && M.f.hum) ? -.95 : 0; if ((p.q === 'flop' && p.T > .5) || (p.q === 'dizzy' && m.g !== 'rps')) for (let k = 0; k < 4; k++) { const a = time * 4.2 + k / 4 * TAU; f.put([p.x + Math.sin(p.a) * back + Math.sin(a) * .34, p.y + low + .12 + .05 * Math.sin(a * 2), p.z + Math.cos(p.a) * back + Math.cos(a) * .34], .15, GOLD.map(v => v * K), 1, 5, a, 0); } if (p.q === 'comet' && p.T > .3 && p.T < .66 && Math.random() < dt * 90) f.add({ p: [p.x, p.y + .5 + Math.random() * .7, p.z], v: [-Math.sin(p.a) * 1.4 + Math.random() - .5, Math.random(), -Math.cos(p.a) * 1.4 + Math.random() - .5], s: .2, c: (Math.random() < .5 ? GOLD : SEA).map(v => v * K), a: 1, k: 5, life: .5, drag: 1.5, rot: Math.random() * 3, spin: 5, m: 0 }); else if (p.q === 'comet' && p.T < .3 && Math.random() < dt * 60) { const a = Math.random() * TAU; f.add({ p: [p.x + Math.sin(a) * .9, p.y + .3 + Math.random(), p.z + Math.cos(a) * .9], v: [-Math.sin(a) * 2.6, .2, -Math.cos(a) * 2.6], s: .11, c: GOLD.map(v => v * K), a: 1, k: 1, life: .32, drag: .2, m: 0 }); } });
    }
  }
  // ほかの人の位置（mates.js から毎コマ聞かれる）
  of(i) { const b = this.by.get(i); return b ? b[0].P[b[1]] : null; }
  dress(b, p) { b.du = p.du; if (p.q) force(b, p.q, p.T); else b.pose = p.std; }
  // 来園者によけてもらう所
  fence() { const O = []; for (const m of this.L.values()) { const L = m.g === 'fight' ? m.s.r : .6; for (let e = -L; e <= L + .01; e += .85) O.push({ x: m.s.x + m.s.ux * e, y: m.s.y, z: m.s.z + m.s.uz * e, vx: 0, vz: 0 }); } return O; }

  // --- 自分の体とカメラ ---
  cam(dt) {
    const m = this.mine; if (!m) return null; this.dt = dt; const L = this.PLR, b = L.b, p = m.P[m.me], o = m.P[1 - m.me]; b.t += dt; b.x = p.x; b.y = p.y; b.z = p.z; b.yaw = p.a; b.sp = p.sp; b.run = clamp((p.sp - 2.8) / 2.4); b.hide = false; b.nod += -b.nod * Math.min(1, dt * 6); b.look += -b.look * Math.min(1, dt * 6); if (p.sp > 0) b.ph += p.sp * dt / (b.f.pl * b.s) * (p.sp < .8 ? 1.2 : 1); b.ges = null; b.hi = 0; this.dress(b, p);
    L.p[0] = p.x; L.p[1] = p.y; L.p[2] = p.z; L.face = p.a; L.v = m.F ? Math.min(p.v, 2.2) : p.sp; L.vy = 0; L.sy = p.y; const tall = innerWidth < innerHeight, W = this.W, fov = L.fov(), fin = m.ph === 'end' ? smooth(.6, 2.2, (this.now() - m.at) / 1000) : 0, c = this.eye(m, m.vw[0] + (tall ? .34 : 0) * fin, m.vw[1]), q = c.q; // 壁の中に入らない所まで寄る
    let k = 1; for (let i = 2; i <= 16; i++) { const e = i / 16, x = mix(q[0], c.p[0], e), y = mix(q[1] + .25, c.p[1], e), z = mix(q[2], c.p[2], e); if (W.blocked(x, y, z, .18)) { k = Math.max(.3, (i - 1.6) / 16); break; } } const to = [0, 1, 2].map(i => mix(q[i] + (i === 1 ? .25 : 0), c.p[i], k)), g = W.groundAt(to[0], to[2], to[1], .6); if (to[1] < g + .3) to[1] = g + .3;
    const r = Math.min(1, dt * (m.F ? 5.5 : 4)); for (let i = 0; i < 3; i++) this.cp[i] += (to[i] - this.cp[i]) * r; const e = this.cp.slice(), sh = this.a.calm ? 0 : this.sh * this.sh * .035; if (sh) for (let i = 0; i < 3; i++) e[i] += (Math.random() - .5) * sh; let d = norm([q[0] - e[0], q[1] - e[1], q[2] - e[2]]); const h = Math.hypot(d[0], d[2]) || 1, pi = Math.atan2(d[1], h) - (tall ? .135 : .03) * fov; d = [d[0] / h * Math.cos(pi), Math.sin(pi), d[2] / h * Math.cos(pi)]; if (fin && !tall && innerHeight < 501) { const a = .30 * fin, x = d[0], z = d[2]; d[0] = x * Math.cos(a) - z * Math.sin(a); d[2] = z * Math.cos(a) + x * Math.sin(a); } const w = Math.min(1, dt * 7); this.cd = norm(this.cd.map((v, i) => v + (d[i] - v) * w)); L.eye = e; return this.last = { p: e, d: this.cd.slice(), fov, near: .1 };
  }
  // 目の置き場所。th: 自分のうしろ（0）から横（90度）へ回りこむ角度  sg: 1 右 -1 左
  eye(m, th, sg) {
    const A = m.P[m.me], B = m.P[1 - m.me], y = m.s.y, tall = innerWidth < innerHeight, u = m.me ? -1 : 1, ux = m.s.ux * u, uz = m.s.uz * u, sep = Math.max(1.5, Math.hypot(B.x - A.x, B.z - A.z)), sp = m.sep = m.sep === undefined ? sep : m.sep + (sep - m.sep) * (1 - Math.exp(-(this.dt || .016) * 3.6)), T = Math.tan(this.PLR.fov() / 2) * innerWidth / innerHeight, c = Math.cos(th), s = Math.sin(th), D = Math.max(tall ? 3.5 : 3.2, (sp / 2 * s + .7) / (T * (tall ? .93 : .8)) + sp / 2 * c), x = (A.x + B.x) / 2, z = (A.z + B.z) / 2;
    return { p: [x - ux * D * c - uz * sg * D * s, y + (tall ? 1.72 : 1.5) + D * .03, z - uz * D * c + ux * sg * D * s], q: [x, y + .86, z] };
  }
  // 2人ともよく見える向きを選ぶ
  view(m) {
    const W = this.W, tall = innerWidth < innerHeight, P = [m.spot(0, m.g === 'fight' ? START : SIDE), m.spot(1, m.g === 'fight' ? START : SIDE)], keep = m.P.map(p => [p.x, p.z]); m.P.forEach((p, i) => { [p.x, p.z] = P[i]; }); m.sep = undefined; let best = [tall ? .74 : 1.12, 1], bs = -1;
    (tall ? [.74, .58, .92, .42, 1.12, .28] : [1.12, .92, 1.32, .72, .5, 1.5]).forEach((th, n) => { for (const sg of [1, -1]) { const e = this.eye(m, th, sg).p; let see = 0, all = 0; for (const [x, z] of P) for (let i = 1; i < 14; i++) { const k = i / 14; all++; if (W.blocked(mix(x, e[0], k), mix(m.s.y + 1.05, e[1], k), mix(z, e[2], k), .12)) break; see++; } const v = see / all - n * .035 - (sg < 0 ? .01 : 0); if (v > bs) { bs = v; best = [th, sg]; } } }); m.P.forEach((p, i) => { [p.x, p.z] = keep[i]; }); m.sep = undefined; m.vw = best;
  }
  // 終わったあと、ふだんのカメラへなめらかに戻す
  after(dt, cam) { this.look = cam.d; if (!(this.out > 0) || !this.last) return cam; this.out -= dt; const k = smooth(0, 1, 1 - this.out / .85), a = this.last; const p = a.p.map((v, i) => mix(v, cam.p[i], k)), d = norm(a.d.map((v, i) => mix(v, cam.d[i], k))); return { ...cam, p, d }; }

  // --- 格闘の操作 ---
  // 押している向きを、進む・下がるに直す。相手は画面の奥の、右か左にいるので、上と、相手のいる側が「進む」
  steer(x, y) { const m = this.mine; if (!m || !m.F) return; let v = 0; if (Math.hypot(x, y) > .3) { const d = x * this.ui.line[0] - y * .62; v = d > .26 ? 1 : d < -.26 ? -1 : 0; } if (v !== this.mv) { this.mv = v; m.tell(v > 0 ? '>' : v < 0 ? '<' : '-'); } }
  guard(on) { const m = this.mine; if (!m || !m.F || !!on === !!this.gd) return; this.gd = on ? 1 : 0; m.tell(on ? 'g' : 'h'); }
  hit(c) { const m = this.mine; if (m && m.F && (c !== 's' || m.F.s.f[m.me].en >= 99.5)) m.tell(c); }
  // 始まる前から押していた分を、始まったときに伝える
  resend() { const m = this.mine; if (this.mv) m.tell(this.mv > 0 ? '>' : '<'); if (this.gd) m.tell('g'); }
}

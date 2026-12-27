// 向かい合って遊ぶミニゲームの審判。誘う・受ける・断るの取りつぎと、勝ち負けの判定をする。
// 進み具合はメモリーだけに置く。勝負のあいだは次の合図の予約（setTimeout）があるので、園は眠らない
import { okGame, NEED, TM, NEAR, beats, meets, Fight, STEP, RIM, CODES } from '../public/js/duel-rules.js';
import { BOX, unpack } from '../public/js/share.js';

const COOL = 20e3, SULK = 300e3; // 断られたあと、同じ人をまた誘えるまでの長さ。3回断られたら長くする
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const at = p => p.m ? unpack(new DataView(p.m.buffer, p.m.byteOffset), 0) : null, dist = (a, b) => a && b ? Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 1.5) : 1e9;

export class Referee {
  // park: 園。asks: 返事を待っているお誘い（誘った人の番号 → 中身）、on: 勝負の途中の人（番号 → 勝負）
  constructor(park) { this.park = park; this.asks = new Map(); this.on = new Map(); this.cool = new Map(); this.n = 0; }
  who(i) { for (const [ws, p] of this.park.P) if (p.hi && p.i === i) return { ws, p }; return null; }
  to(i, o) { const w = this.who(i); if (w) this.park.put(w.ws, JSON.stringify({ t: 'gm', ...o })); }
  all(o, who) { this.park.tell({ t: 'gm', ...o }, null, who); }
  msg(p, o) {
    if (o.q === 'ask') this.ask(p, o); else if (o.q === 'stop') this.cancel(p.i, 'stop'); else if (o.q === 'ans') this.answer(p, o);
    else { const d = this.on.get(p.i); if (d) d.msg(d.who.indexOf(p.i), o); }
  }
  // --- お誘い ---
  ask(p, o) {
    if (!okGame(o.g) || !Number.isInteger(o.i) || o.i === p.i || p.r || this.on.has(p.i)) return; const w = this.who(o.i), no = y => this.to(p.i, { q: 'no', i: o.i, y }); if (!w || this.park.tail.apart(p, w.p)) return no('gone');
    if (this.on.has(o.i)) return no('busy'); if (w.p.r) return no('ride'); if (dist(at(p), at(w.p)) > NEAR) return no('far'); const back = this.asks.get(o.i); if (back && back.to === p.i) return no('cross');
    this.cancel(p.i); for (const a of this.asks.values()) if (a.to === o.i) return no('busy'); const c = this.cool.get(p.s + '>' + w.p.s); if (c && c.t > Date.now()) return no('wait');
    this.asks.set(p.i, { to: o.i, g: o.g, T: setTimeout(() => this.cancel(p.i, 'late'), TM.ASK) }); this.to(o.i, { q: 'ask', i: p.i, g: o.g, ms: TM.ASK }); this.to(p.i, { q: 'wait', i: o.i, g: o.g, ms: TM.ASK });
  }
  // i の人が出したお誘いを取り消す。y: 誘った人へ知らせる理由
  cancel(i, y) { const a = this.asks.get(i); if (!a) return null; clearTimeout(a.T); this.asks.delete(i); if (y !== 'yes') { this.to(a.to, { q: 'stop', i }); if (y && y !== 'stop') this.to(i, { q: 'no', i: a.to, y }); } return a; }
  answer(p, o) {
    const a = this.asks.get(o.i); if (!a || a.to !== p.i) return; const w = this.who(o.i); if (!o.y) {
      const y = ['off', 'place', 'ride'].includes(o.w) ? o.w : 'no'; this.cancel(o.i, y); if (w && y === 'no') { const k = w.p.s + '>' + p.s, c = this.cool.get(k) || { n: 0 }; c.n++; c.t = Date.now() + (c.n > 2 ? SULK : COOL); this.cool.set(k, c); if (this.cool.size > 200) this.cool.delete(this.cool.keys().next().value); } return;
    }
    this.cancel(o.i, 'yes'); const no = y => { this.to(o.i, { q: 'no', i: p.i, y }); this.to(p.i, { q: 'no', i: o.i, y }); }; if (!w) return this.to(p.i, { q: 'no', i: o.i, y: 'gone' }); if (this.on.has(p.i) || this.on.has(o.i)) return no('busy'); if (p.r || w.p.r) return no('ride');
    // 舞台：受けた人の画面が、近くの空いた所を探して知らせてくる [中心 x y z, 誘った人から見た相手の向き, 半分の長さ]
    const s = o.s, A = at(w.p), B = at(p); if (dist(A, B) > NEAR + 3) return no('far'); if (!Array.isArray(s) || s.length !== 5 || !num(s[0], BOX.x0, BOX.x1) || !num(s[1], BOX.y0, BOX.y1) || !num(s[2], BOX.z0, BOX.z1) || !num(s[3], -7, 7) || !num(s[4], RIM[0], RIM[1])) return no('place');
    const c = { x: s[0], y: s[1], z: s[2] }; if (dist(c, A) > NEAR + 3 || dist(c, B) > NEAR + 3) return no('place'); this.cancel(p.i, 'stop'); this.cool.delete(w.p.s + '>' + p.s); new Duel(this, [o.i, p.i], a.g, s.map(v => Math.round(v * 1000) / 1000));
  }
  // 帰った・つなぎ直した・乗り物に乗った人の分を片づける
  left(i, y = 'left') { this.cancel(i, 'stop'); for (const [k, a] of [...this.asks]) if (a.to === i) this.cancel(k, y === 'left' ? 'gone' : 'ride'); const d = this.on.get(i); if (d) d.over(y, d.who.indexOf(i)); }
  // a の人が b の人を追いはらったとき。2人のあいだのお誘いと勝負を終わらせる
  part(a, b) { for (const [k, q] of [...this.asks]) if ((k === a && q.to === b) || (k === b && q.to === a)) this.cancel(k, 'gone'); const d = this.on.get(a); if (d && d.who.includes(b)) d.over('bye', d.who.indexOf(a)); }
}

// 1つの勝負。合図はすべて園の全員へ送るので、まわりの人にも見える
class Duel {
  constructor(ref, who, g, s) { this.ref = ref; this.id = ++ref.n; this.who = who; this.s = s; for (const i of who) ref.on.set(i, this); this.begin(g); }
  send(o) { this.ref.all({ d: this.id, ...o }, this.who); }
  // ms 後に f をする。途中でつまずいたら、勝負を終わらせて2人を自由にする
  after(ms, f) { clearTimeout(this.T); this.T = setTimeout(() => { try { f(); } catch (e) { console.error('duel', e); this.over('stop', -1); } }, ms); }
  begin(g) { this.g = g; this.sc = [0, 0]; this.n = this.sets = 0; this.want = [0, 0]; this.idle = [0, 0]; this.k = ''; this.send({ q: 'go', g, w: this.who, s: this.s, at: Date.now(), ms: TM.WALK }); this.after(TM.WALK, () => this.next()); }
  next() { if (this.g === 'quick') this.signal(); else if (this.g === 'fight') this.fight(); else this.choose('r', TM.PICK); }
  // --- 手や向きを選ぶ回。k: r じゃんけん・h 向き ---
  choose(k, ms, lead) { this.k = k; this.n++; this.v = [null, null]; const now = Date.now(); this.send({ q: 'rd', k, n: this.n, at: now, end: now + ms, l: lead }); this.after(ms + 300, () => this.close()); }
  msg(i, o) {
    if (o.q === 'bye') return this.over('bye', i); if (o.q === 'more') return this.more(i, o); if (o.q === 'in') return this.input(i, o); if (o.q !== 'pick' || o.n !== this.n || !this.k || this.v[i] !== null) return;
    if (this.k === 'q') return this.tap(i, o.v); if (!Number.isInteger(o.v) || o.v < 0 || o.v > (this.k === 'r' ? 2 : 3)) return; this.v[i] = o.v; if (this.v[1 - i] !== null) this.close(); else this.send({ q: 'set', n: this.n, i });
  }
  // 選ばれなかった分は、おまかせで決める。続けて2回選ばなければ、いないものとして終わる
  close() {
    const k = this.k, auto = this.v.map(v => v === null ? 1 : 0); this.k = ''; auto.forEach((a, i) => { this.idle[i] = a ? this.idle[i] + 1 : 0; if (a) this.v[i] = rnd(k === 'r' ? 3 : 4); }); if (this.gone()) return; const at = Date.now() + 80, open = at + TM.SHOW, m = { q: 'pon', k, n: this.n, at, v: this.v, u: auto };
    if (k === 'r') {
      const w = beats(this.v[0], this.v[1]), hoi = this.g === 'hoi'; if (w >= 0 && !hoi) this.sc[w]++; this.send({ ...m, w, sc: this.sc }); const wait = open - Date.now(); if (w < 0) this.after(wait + TM.AGAIN, () => this.next()); else if (hoi) this.after(wait + TM.AGAIN, () => { this.lead = w; this.choose('h', TM.TURN, w); }); else this.settle(w, wait);
    } else { const l = this.lead, hit = meets(this.v[l], this.v[1 - l]), w = hit ? l : -1; if (hit) this.sc[l]++; this.send({ ...m, l, w, sc: this.sc }); const wait = open - Date.now(); if (hit) this.settle(w, wait); else if (++this.sets >= 12) this.after(wait + TM.REST, () => this.end(-1, 'long')); else this.after(wait + TM.AGAIN + 350, () => this.next()); }
  }
  gone() { const i = this.idle.findIndex(v => v >= 2); if (i < 0) return false; this.over('idle', this.idle[1 - i] >= 2 ? -1 : i); return true; }
  // 決着がついていれば終わり、まだなら次の回へ
  settle(w, wait) { const fin = this.sc[w] >= NEED[this.g]; this.after(wait + (fin ? 1500 : TM.REST), () => fin ? this.end(w, 'win') : this.next()); }
  // --- 早うち。合図の時刻を先に知らせ、押すまでの長さは、それぞれの画面で計る（回線の遅れで損をしないように）---
  signal() { this.k = 'q'; this.n++; this.v = [null, null]; const now = Date.now(); this.sig = now + 1700 + rnd(2900); this.send({ q: 'rd', k: 'q', n: this.n, at: now, sig: this.sig }); this.after(this.sig - now + 2600, () => this.shot()); }
  tap(i, v) {
    if (!num(v, -1e5, 5000)) return; const now = Date.now(), past = now - this.sig; v = Math.round(v); if (v < TM.FOUL || past < 0) { this.v[i] = -1; return this.shot(i); } // 合図より前（または、早すぎて見てからとは思えないとき）はお手つき
    this.v[i] = Math.max(v, past - 1500); if (this.v[1 - i] !== null) this.shot(); else { this.send({ q: 'set', n: this.n, i }); this.after(900, () => this.shot()); }
  }
  shot(foul = -1) {
    this.k = ''; const [a, b] = this.v; let w = -1; if (foul >= 0) { w = 1 - foul; this.idle = [0, 0]; } else { [a, b].forEach((v, i) => { this.idle[i] = v === null ? this.idle[i] + 1 : 0; }); w = a === null && b === null ? -1 : b === null ? 0 : a === null ? 1 : a === b ? -1 : a < b ? 0 : 1; if (this.gone()) return; }
    if (w >= 0) this.sc[w]++; this.send({ q: 'pon', k: 'q', n: this.n, at: Date.now(), v: this.v, w, f: foul, sc: this.sc }); if (w < 0) this.after(TM.REST, () => this.next()); else this.settle(w, 700);
  }
  // --- 格闘 ---
  fight() { this.n++; this.F = new Fight(this.s[4]); this.q = 0; this.t0 = Date.now() + TM.READY; this.send({ q: 'rd', k: 'f', n: this.n, at: this.t0 }); this.after(TM.READY, () => this.run()); }
  now() { return Math.floor((Date.now() - this.t0) / STEP); }
  input(i, o) { const F = this.F; if (!F || F.s.over || typeof o.c !== 'string' || o.c.length !== 1 || !CODES.includes(o.c)) return; const n = this.now(); if (n < -20) return; const k = Math.max(n, F.s.k, 0) + 1, e = { k, i, c: o.c, q: ++this.q }; F.push(e); this.send({ q: 'in', i, c: o.c, k, n: Number.isInteger(o.n) ? o.n : 0, z: e.q }); }
  run() { const F = this.F, s = F.to(Math.max(0, this.now())); if (!s.over) return this.after(80, () => this.run()); this.F = null; if (s.w >= 0) this.sc[s.w]++; this.end(s.w, s.why, { k: s.over, hp: [s.f[0].hp, s.f[1].hp] }); }
  // --- おわり ---
  end(w, y, o = {}) { this.k = ''; this.F = null; this.done = 1; this.send({ q: 'end', g: this.g, w, y, sc: this.sc, at: Date.now(), ms: TM.AFTER, ...o }); this.after(TM.AFTER, () => this.over('time', -1)); }
  // もう一度、または別の遊び。2人が同じものを選んだら始める
  more(i, o) { if (!this.done || !okGame(o.g)) return; this.want[i] = o.g; if (this.want[1 - i] === o.g) { this.done = 0; return this.begin(o.g); } this.send({ q: 'more', i, g: o.g }); this.after(TM.AFTER, () => this.over('time', -1)); }
  // 解散。i: やめた・いなくなった人（いなければ -1）
  over(y, i) { clearTimeout(this.T); this.F = null; this.k = ''; for (const j of this.who) if (this.ref.on.get(j) === this) this.ref.on.delete(j); this.send({ q: 'over', y, i }); }
}

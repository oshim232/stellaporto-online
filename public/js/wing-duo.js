// 竜の二人乗り。かじ取りの人の画面で起きたことを、となりの席の人の画面で、少しだけ遅らせて同じように見せる。
// かじ取り（role 0）：竜の場所などを毎秒10回（s）、起きたこと（e）といっしょに送る。当たりや点数は、こちらの画面が決める
// となりの席（role 1）：届いた場所へ竜を動かす（mir）。自分の撃った星の息が当たったら知らせて、かじ取りの人の画面で当たりにしてもらう
import { show } from './wing-show.js';
import { SEAT } from './wyrm.js';
import { PI, TAU, xf, norm, sub, mix, clamp } from './math.js';
const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; }, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, P = p => p.map(r2);
const ST = ['take', 'rail', 'fly', 'cut', 'boss', 'end'], LATE = .22, RATE = .1; // LATE: 遅らせる長さ（秒）
const okV = p => Array.isArray(p) && p.length === 3 && p.every(v => Number.isFinite(v) && Math.abs(v) < 2000);
// 前後の点も使って、なめらかにつなぐ
const curve = (a, b, c, d, u) => b.map((v, i) => { const m = a ? (c[i] - a[i]) / 2 : c[i] - v, n = d ? (d[i] - v) / 2 : c[i] - v, w = u * u, q = w * u; return (2 * q - 3 * w + 1) * v + (q - 2 * w + u) * m + (3 * w - 2 * q) * c[i] + (q - w) * n; });

export class Duo {
  // w: 竜（wing.js）、co: 相乗り（party.js）、p: 相手 { i, k, n, cut, role 自分の役目 }
  constructor(w, co, p) { Object.assign(this, { w, co, p, i: p.i, mir: p.role === 1, ok: !!p.rdy, app: 0, run: 0, lx: 0, ly: 0 }); this.reset(); }
  reset() { this.S = []; this.Q = []; this.E1 = []; this.H = []; this.pf = 0; this.pk = 0; this.t = 0; this.jump = 0; this.lag = 0; this.seen = performance.now(); this.cl = 0; this.bp = null; this.ps = ''; }
  tx(o) { return this.co.tx(o); }
  // 行き先を選ぶ画面になった
  menu() { this.reset(); this.tx({ k: 'rdy' }); }
  // かじ取りの人が、行き先を決めた
  start(k) { this.ok = false; this.run = (this.run + 1) % 1000; this.tx({ k: 'go', m: k, n: this.run }); }
  flip() { this.p.role = 1 - this.p.role; this.mir = this.p.role === 1; }
  // 起きたことを控える。となりの席の画面では、届いた知らせのとおりにだけ起こす（true なら、何もしないで帰る）
  E(k, a) { if (this.mir) return !this.app; if (this.E1.length < 60) this.E1.push([r3(this.w.T), k, ...a]); return false; }
  // 竜や大蛇を別の場所へ移したとき。すぐに送り、あいだをつながない
  cut() { if (this.mir) return; this.jump++; this.snap(); }
  snap() {
    const w = this.w, f = w.f, b = w.boss; if (!f) return; this.t = 0; const s = [r3(w.T), ST.indexOf(w.st), ...P(f.p), r3(wrap(f.h)), r3(f.th), r3(f.w), r3(f.q), r2(f.v), r2(f.b), (w.fz > 0 ? 1 : 0) | (f.tn ? 2 : 0), w.hp, Math.round(w.pt), w.got, w.ch, r2(f.c), w.hold ? r3(w.hold.v) : -1, w.lock ? w.lock.key : 0, r2(f.s), this.jump]; if (b) s.push(...P(b.p));
    this.tx({ k: 's', n: this.run, s, ...(this.E1.length ? { e: this.E1.splice(0, 12) } : {}) });
  }
  // 毎コマの終わり
  send(dt) {
    const w = this.w; if (w.st === 'menu' || !w.f) return; this.t += dt; if (!this.mir) { if (this.t >= RATE || this.E1.length > 11) this.snap(); return; }
    const fi = w.fire1 ? 1 : 0, k = w.lock ? w.lock.key : 0, id = fi + '/' + k; if (this.t < .12 || (id === this.ps && !this.H.length && this.t < .6)) return; this.t = 0; this.ps = id; this.tx({ k: 'p', n: this.run, f: fi, l: k, ...(this.H.length ? { h: this.H.splice(0, 8) } : {}) });
  }
  hit(k, q) { if (this.H.length < 16) this.H.push([k, ...P(q)]); }

  // ============ 届いた知らせ ============
  recv(o) {
    const w = this.w; this.seen = performance.now(); if (o.k === 'rdy') { this.ok = true; if (w.st === 'menu') show.ready(1); } else if (o.k === 'ask') { if (w.st === 'end') w.again(1); }
    else if (o.k === 'swap') { if (this.p.role === 1) { this.flip(); if (w.st === 'menu') w.ask(); } }
    else if (o.k === 'go' && this.mir && (o.m === 'quest' || o.m === 'free') && Number.isInteger(o.n)) { this.reset(); this.run = o.n; w.go2(o.m); }
    else if (o.k === 's' && this.mir && o.n === this.run && Array.isArray(o.s)) { const s = o.s; if (!s.slice(0, 18).every(Number.isFinite) || !okV(s.slice(2, 5)) || !ST[s[1]]) return; const l = this.S[this.S.length - 1]; if (l && s[0] < l[0]) return; if (this.S.length > 80) this.S.splice(0, 40); this.S.push(s); this.lt = performance.now(); if (Array.isArray(o.e)) for (const e of o.e) if (Array.isArray(e) && Number.isFinite(e[0])) this.Q.push(e); }
    else if (o.k === 'p' && !this.mir && o.n === this.run && w.f) { this.pf = o.f ? 1 : 0; this.pk = o.l; this.pt = performance.now(); if (Array.isArray(o.h) && (w.st === 'fly' || w.st === 'boss')) for (const h of o.h.slice(0, 8)) { if (!Array.isArray(h) || !okV(h.slice(1, 4))) continue; const t = w.targets().find(t => t.key === h[0]); if (t) t.hit(h.slice(1, 4)); } }
  }

  // ============ となりの席の画面 ============
  // 竜を動かし、起きたことを起こす。返り値は、進んだ時間（秒）
  play(dt) {
    const w = this.w, S = this.S, f = w.f, l = S[S.length - 1]; if (!l) return 0; const to = Math.min(l[0] + (performance.now() - this.lt) / 1000 - LATE, l[0] + .12), T0 = w.T; let e = to - T0; if (e > 1.5) w.T = to; else w.T = Math.max(T0, T0 + dt * clamp(1 + (e - dt) * 2, 0, 1.6)); if (w.T > l[0] + .12) w.T = Math.max(T0, l[0] + .12); const T = w.T, d = T - T0;
    while (this.Q.length && this.Q[0][0] <= T) { const [, k, ...a] = this.Q.shift(); this.app = 1; try { this.act(k, a); } catch (e) { console.error(k, e); } this.app = 0; if (!w.f) return d; }
    while (S.length > 3 && S[2][0] <= T) S.shift(); let i = 0; while (i < S.length - 1 && S[i + 1][0] <= T) i++; const a = S[i], b = S[i + 1], c = S[i - 1], n = S[i + 2], J = 20, same = (x, y) => x && y && x[J] === y[J], on = same(a, b), u = on ? clamp((T - a[0]) / Math.max(.001, b[0] - a[0])) : 0, v = k => on ? mix(a[k], b[k], u) : a[k], at = (x, k) => x.slice(k, k + 3), line = k => on && okV(at(b, k)) ? curve(same(c, a) && okV(at(c, k)) ? at(c, k) : null, at(a, k), at(b, k), same(b, n) && okV(at(n, k)) ? at(n, k) : null, u) : at(a, k);
    f.p = line(2); f.h = on ? a[5] + wrap(b[5] - a[5]) * u : a[5]; f.th = v(6); f.w = v(7); f.q = v(8); f.v = v(9); f.b = v(10); f.tn = !!(a[11] & 2); f.c = v(16); f.s = Number.isFinite(a[19]) ? v(19) : f.s; this.pf = a[11] & 1; this.pk = a[18]; w.hp = a[12]; w.pt = Math.max(0, a[13]); w.got = a[14]; w.ch = a[15]; show.hearts(w.hp); if (w.hold && a[17] >= 0) w.hold.v = v(17); if (ST[a[1]] === 'fly' && (w.st === 'rail' || w.st === 'take')) w.st = 'fly'; w.alt = f.p[1] - w.H.at(f.p[0], f.p[2]); this.bp = okV(at(a, 21)) ? line(21) : null;
    if (f.lo) { f.lo.t += d / 1.75; const e = clamp(f.lo.t); f.lth = f.th + TAU * e * e * (3 - 2 * e); if (f.lo.t >= 1) f.lo = null; } if (f.ro) { f.ro.t += d / .7; if (f.ro.t >= 1) f.ro = null; } return d;
  }
  act(k, a) {
    const w = this.w, L = w.L && w.L[a[0]], b = w.boss, fo = () => L && L.foes[a[1]]; if (k === 'take') { if (L && L.R[a[1]] && !L.R[a[1]].s) w.take(L, a[1], L.R[a[1]]); } else if (k === 'miss') { if (L) w.miss(L, a[1]); } else if (k === 'gain') { if (L && !L.s) w.gain(L); } else if (k === 'crack') { if (L && okV(a[1])) w.crack(L, a[1]); } else if (k === 'zap') { if (fo()) w.zap(fo()); } else if (k === 'pop1') { if (fo()) w.pop1(fo()); }
    else if (k === 'ball') { if (okV(a[1]) && okV(a[2])) w.ball({ id: a[0], p: a[1], v: a[2], L: a[3], home: a[4], sp: a[5] }); } else if (k === 'gone') { const q = w.balls.find(q => q.id === a[0]); if (q) { if (a[1]) w.popBall(q); else q.t = 99; } } else if (k === 'hurt') { if (okV(a[0])) w.hurt(a[0]); } else if (k === 'award') w.award(+a[0] || 0, w.said(a[1])); else if (k === 'act') w.dash1(a[0], a[1] < 0 ? -1 : 1);
    else if (k === 'boss') { if (!b) w.meet(); } else if (k === 'strike') { if (b) b.strike(a[0], a[1]); } else if (k === 'pearl') { if (b && b.pearl[a[0]] && okV(a[1])) b.crack(b.pearl[a[0]], a[0], a[1]); } else if (k === 'stun') { if (b) b.stun(); } else if (k === 'fin') { if (b) b.fin(); } else if (k === 'end') w.end(a[0] ? 1 : 0);
  }
  // 見まわす向き。はなすと、まん中へ戻る
  look(I, dt) { const f = this.w.f, tn = f.tn ? .25 : 1, k = 1 - Math.exp(-dt * 5); this.lx += (-I.x * 1.9 * tn - this.lx) * k; this.ly += (I.y * .8 * tn - this.ly) * k; }
  sight() { const f = this.w.f, o = Object.create(f); o.h = f.h + this.lx; o.th = clamp(f.th + this.ly, -1.3, 1.25); return o; }
  // 星の息の出どころ。かじ取りは竜の口、となりの席はゴンドラ
  from(role) { const w = this.w; if (!role) return xf(w.wy.mat(w.d, 7), [0, 1.7, 4.5]); const s = SEAT(-1); return xf(w.wy.mat(w.d, 1), [s[0], s[1] + 1.2, s[2] + .7]); }
  // 相手の撃った星の息を、見せるだけのために飛ばす
  ghost(dt, T1, Z) { const w = this.w; this.cl -= dt; if (!this.mir && this.pf && performance.now() - this.pt > 1500) this.pf = 0; if (!this.pf || this.cl > 0 || w.hold) return; this.cl = .135; const g = T1.find(t => t.key === this.pk), o = this.from(this.mir ? 0 : 1); w.shots.push({ p: o, v: g ? norm(sub(g.p, o)) : Z, t: 0, k: g || null, n: this.gn = (this.gn || 0) + 1, g: 1, r: this.mir ? 0 : 1 }); }
  // 相手から、しばらく何も届いていない
  get quiet() { return this.mir && this.lt && performance.now() - this.lt > 4000; }
}

// 沿道で見物する来園者：山車が来る少し前から道ばたに並んで待ち、手を振って見送り、行ってしまったら、また歩きだす。園にいる人数は変えず、通り道から離れている人たちに来てもらう
import { CARS, END, GATE, HL, LEN, OPEN, road } from './parade-rules.js';
import { TAU, clamp, mix } from './math.js';
const CROWD = .75, AHEAD = 40; // 集まる人の割合（園にいる来園者のうち）、先頭の山車の何 m 前から並びはじめるか
const AWAY = 2.7, LINE = [0, .72, -.72, 1.44], CUE = ['wave', 'wave', 'clap', 'cheer', 'photo', 'clap', 'wave', 'point']; // 並ぶ所（道のまん中から、m）、いっしょに来た人たちが先頭の人から離れて並ぶ長さ（m）、しぐさ
// 通り道の 1m ごとの点と、左を向く向き。端の先も少しふくむ
const PRE = 8, WAY = Array.from({ length: Math.ceil(LEN) + PRE * 2 + 1 }, (_, i) => { const d = i - PRE, p = road(d), a = road(d + .5), b = road(d - .5), l = Math.hypot(a[0] - b[0], a[1] - b[1]); return [p[0], p[1], (a[1] - b[1]) / l, -(a[0] - b[0]) / l]; });
const gap = (x, z, lo = 0, hi = WAY.length - 1) => { let b = 1e9; for (let i = lo; i <= hi; i++) { const w = WAY[i], l = (w[0] - x) ** 2 + (w[1] - z) ** 2; if (l < b) b = l; } return Math.sqrt(b); }; // 通り道の lo 番から hi 番までの、いちばん近い所までの長さ
export const span = p => gap(p[0], p[2]);
const apart = (a, b, lo) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2])); for (let i = 1; i <= n; i++) if (gap(mix(a[0], b[0], i / n), mix(a[2], b[2], i / n), lo) < (i > 2 ? 3.2 : 2.6)) return false; return true; }; // b から a まで横に並んで歩いてきても、このあと山車が通る所をふまないか

export class Watch {
  constructor(pd) { this.pd = pd; this.at = this.wk = 0; this.fill = 0; }
  // これから山車が通る所のうち、x, z から r メートルまでの点。2人で遊ぶ場所は、ここをよけて選ぶ（duel.js）
  way(x, z, r) { const P = this.pd, d = P.s < OPEN ? 0 : Math.max(0, P.cars[CARS - 1].d - HL - 4); return WAY.filter((w, i) => i - PRE >= d && (w[0] - x) ** 2 + (w[1] - z) ** 2 < r * r); }
  // 見物の人がいる範囲（WAY の番号）：最後の山車の少しうしろから、先頭の山車の AHEAD m 前まで
  get zone() { const P = this.pd, at = d => clamp(Math.round(d) + PRE, 0, WAY.length - 1); return [at(P.cars[CARS - 1].d - HL - 9), at(Math.max(P.hd, 5) + AHEAD)]; }
  // 毎コマ、来園者を動かす前に（crowd.js から）
  run() {
    const P = this.pd, live = P.s > 4 && P.s < END, [lo, hi] = this.zone; if (live) this.gather(lo, hi); else this.fill = 0;
    for (const q of P.CR.ag) { if (q.p.hide) continue; if (q.d2 >= 55) q.ax = q.az = 0; if (!live) q.goal = undefined; if (live && this.line(q, lo, hi)) continue; if ((q.lead || q).goal === undefined) q.to = undefined; if (q.see === undefined) continue; q.see = q.rs = undefined; if (!q.lead) q.w = Math.min(q.w, .4 + q.p.seed); }
  }
  // 1人ぶん：立つ所へ寄って、しぐさをする。通り道の近く（7.5m まで）にいない人と、まだ歩いて向かっている人は false
  line(q, lo, hi) {
    const P = this.pd, C = P.CR, p = q.p, h = q.lead || q; if (h.goal !== undefined) { if (h.d < h.goal) return false; h.goal = undefined; }
    const { x, y, z } = C.want(h, h); let w = null, b = 56; for (let i = lo; i <= hi; i++) { const e = WAY[i], l = (e[0] - x) ** 2 + (e[1] - z) ** 2; if (l < b) { b = l; w = e; } } if (!w || !(q.to || this.stand(q, x, y, z, w, lo))) return false;
    let c = GATE, m = 1e9; for (const e of P.cars) if (e.on) { const l = Math.hypot(e.x - p.x, e.z - p.z); if (l < m) { m = l; c = e; } } q.see = Math.atan2(c.x - p.x, c.z - p.z); if (!q.lead) { q.st = 'idle'; q.w = Math.max(q.w, 1); q.face = q.see; } p.pose = p.sp > .3 ? '' : m < 15 ? CUE[Math.floor(p.seed * 8 + P.s / 7) % 8] : p.seed > .7 ? 'talk' : '';
    const o = C.want(h, q); let [X, Z] = q.to; const by = (x, z) => { const a = X - x, b = Z - z, l = Math.hypot(a, b) || .01; if (l < .8) { X += a / l * (.8 - l); Z += b / l * (.8 - l); } }; if (!P.PLR.ride) by(P.PLR.p[0], P.PLR.p[2]); for (const m of P.mates()) if (m.on && !m.r && !m.away && Math.abs(m.y - y) < 2) by(m.x, m.z); // 遊ぶ人がそばに来たら、少しよける
    q.ax = X - o.x; q.az = Z - o.z; q.lim = 9; return true;
  }
  // 立つ所（q.to）を決める。x, y, z は先頭の人のいる所、w はそこから近い通り道の点。組ごとに、道ばたに 1列に並ぶ（もとから道の外にいる組は、その場所に）。ほかの人と重なるなら、前後や、うしろの列へずらす。このあと山車が通る所には立たない
  stand(q, x, y, z, w, lo) {
    const P = this.pd, v = (x - w[0]) * w[2] + (z - w[1]) * w[3], s0 = (q.lead || q).rs || (v < 0 ? -1 : 1), u = q.lead ? LINE[q.i] : 0, T = AWAY + q.p.seed * .3, near = P.CR.ag.filter(o => o !== q && o.to && !o.p.hide && Math.hypot(o.to[0] - x, o.to[1] - z) < 12); let far = 0; q.to = undefined;
    for (const s of [s0, -s0]) for (const r of [0, .75, 1.5, 2.25, 3]) for (const k of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2.4, -2.4, 3.2, -3.2]) {
      const a = s * (Math.max(T, s * v) + r) - v, b = u + k, X = x + w[2] * a - w[3] * b, Z = z + w[3] * a + w[2] * b; let l = .64; for (const o of near) l = Math.min(l, Math.hypot(o.to[0] - X, o.to[1] - Z)); if (l <= far || !P.W.free(X, Z, y, .3) || gap(X, Z, lo) < 2.3) continue; far = l; q.to = [X, Z]; q.rs = s; if (l >= .64) return true;
    }
    return !!q.to;
  }

  // ============ 集まってもらう ============
  // 通り道から離れていて、いま画面に映っていない組を呼ぶ。画面が暗いあいだ（園内の移動・乗り降り）は、まとめて並ばせておく
  gather(lo, hi) { const P = this.pd, c = P.R.cam, now = this.fill === 1 || P.CR.f === 3; if (this.fill) this.fill--; if (!c || (!now && Math.abs(P.t - this.at) < .3)) return; this.at = P.t; for (let n = now ? 24 : 1; n-- && this.call(lo, hi, now, c.p, c.d);); }
  // ひと組に来てもらう。来てもらえたら true。画面に映らない所には、じかに立たせる。映る所へは、映らない所から歩いてきてもらう。通り道から遠くにいるほど、呼ぶ人をへらす
  call(lo, hi, now, e, f) {
    const P = this.pd, W = P.W, C = P.CR, R = C.R, far = gap(e[0], e[2], lo, hi); if (far > 60) return false;
    const A = C.ag.filter(a => !a.p.hide), seen = (x, z) => { const a = x - e[0], b = z - e[2], l = Math.hypot(a, b); return !now && (l < 10 || (l < 62 && (a * f[0] + b * f[2]) / l > .45)); }, come = new Set(A.filter(a => (a.lead || a).goal !== undefined || gap(a.p.x, a.p.z, lo, hi) < 7.5)), full = A.length * CROWD * mix(1, .4, clamp((far - 20) / 40)); if (come.size > full) return false;
    let back = 0; for (const a of come) if (!seen(a.to ? a.to[0] : a.p.x, a.to ? a.to[1] : a.p.z)) back++; const more = now || back < full * .6; // more: 映らない所にも、まだ呼ぶか（6割まで。残りは、目の前に来てもらう）
    const G = A.filter(a => !a.lead && a.grp.every(b => !b.p.hide && !come.has(b) && !seen(b.p.x, b.p.z) && (far < 20 || b.d2 > 30))); if (!G.length) return false; const a = R.pick(G);
    if (!this.spot) { this.spot = []; for (const e of C.edges) { const l = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z); for (let d = 2; d < l - 2; d++) { const x = mix(e.a.x, e.b.x, d / l), z = mix(e.a.z, e.b.z, d / l), I = WAY.map((w, i) => [Math.hypot(w[0] - x, w[1] - z), i]).filter(q => q[0] < 5.5).sort((a, b) => a[0] - b[0]).map(q => q[1]); if (I.length) this.spot.push({ e, t: d / l, x, z, I }); } } } // 園路のうち、通り道に重なる所
    const S = this.spot.filter(s => Math.hypot(s.x - e[0], s.z - e[2]) < 60 && (s.i = s.I.find(i => i > lo + 8 && i < hi)) !== undefined); let s = null, m = .7, v = 0, to = null;
    for (let k = 0; k < 12 && S.length; k++) { // いちばん空いている所をさがす。まわり 10m に 13人まで（かたまらず、道ぞいに長く並ぶように）
      const q = R.pick(S), w = WAY[q.i], h = R() < .5 ? -1 : 1, x = w[0] + w[2] * h * AWAY, z = w[1] + w[3] * h * AWAY; if ((!more && !seen(x, z)) || !W.free(x, z, q.e.a.y, .4)) continue; let b = 9, c = a.grp.length;
      for (const o of A) { const X = (o.to ? o.to[0] : o.p.x) - w[0], Z = (o.to ? o.to[1] : o.p.z) - w[1], u = X * w[2] + Z * w[3], y = Z * w[2] - X * w[3]; if (X * X + Z * Z < 100) c++; if (Math.abs(u) < 7.5 && ((o.lead || o).rs || u) * h > 0) for (let j = 0; j < a.grp.length; j++) b = Math.min(b, Math.abs(y - LINE[j])); } if (b > m && c < 14) { m = b; s = q; v = h; to = [x, q.e.a.y, z]; }
    }
    if (!s) return false; const w = WAY[s.i]; let from = null;
    if (seen(to[0], to[2])) { if (Math.abs(P.t - this.wk) < .9) return false; for (let k = 0; k < 16 && !from; k++) { const t = R.r(0, TAU), l = R.r(11, 42), x = to[0] + Math.sin(t) * l, z = to[2] + Math.cos(t) * l, y = W.groundAt(x, z, to[1] + .4, 1), q = [x, y, z]; if (!seen(x, z) && Math.abs(y - to[1]) < .5 && W.free(x, z, y, .5) && C.clear(to, q, .42) && apart(to, q, lo)) from = q; } if (!from) return false; this.wk = P.t; }
    C.lay(a, s.e, s.t); a.rs = v; if (from) { const o = a.P.filter(p => p[3] > a.d + 1); a.P = []; C.put(a, [from, to]); a.goal = a.P[a.P.length - 1][3] - .3; C.put(a, (C.join(to, o[0]) || [o[0]]).concat(o.slice(1))); a.d = .1; a.i = a.stop = 0; } // 見おわったら、もとの園路へ戻る
    for (const q of a.grp) { const p = q.p; this.stand(q, ...to, w, lo); q.ax = q.az = 0; if (from) { p.x = from[0] + (q.i || 0) % 3 * .5 * (q.lead ? 1 : 0); p.y = from[1]; p.z = from[2]; p.yaw = Math.atan2(to[0] - from[0], to[2] - from[2]); } else if (this.line(q, lo, hi)) { p.x += q.ox = q.ax; p.z += q.oz = q.az; p.yaw = q.see; p.sp = 0; } } return true;
  }
}

// 着がえ：買った帽子・めがね・首もと・背中・手の物を、歩く人の骨に付けて描く。服は色の表を塗りかえ、ぬいぐるみは小さな人形として肩に乗せる
import { gl } from './gl.js';
import { PS } from './cast.js';
import { NB, ROW, PALW, DRESS, pose } from './people.js';
import { Make } from './goods-make.js';
import { SHAPE, INK, TIP, ink } from './goods-shape.js';
import { GOODS, SLOT, dress, rgbL } from './goods.js';
import { wearFit } from './wear-fit.js';
import { DUEL } from './acts.js';
import { PI, TAU, clamp, mix, smooth, norm, cross, T, S, RX } from './math.js';

// 帽子の種類。1 かぶる物（もとの帽子を脱ぎ、髪や耳を中へ入れる）、2 カチューシャや花かんむり（もとの帽子は脱ぐ）、3 頭のてっぺんにのせる物、0 頭の上に浮く物
const MODE = { otter: 2, fox: 2, rabbit: 2, bear: 2, star: 2, dragon: 2, flower: 2, wizard: 1, pirate: 1, sailor: 1, crown: 3, knit: 1, halo: 0, kitsune: 2, hachi: 2 };
const W0 = 216, PLUSH = 24, ZERO = new Float32Array(8), BARE = [0, 0, 0, 0, 0, 0, 0], HAIR = 11; // W0: 骨の表の中で、買った物の6つの骨が始まる所

// ============ 形 ============ 姿と品物の組み合わせごとに一度だけ作り、画質を変えても使い回す
const PARTS = new Map(), LOD = [1, .5];
// 帽子を脱いだあとの頭の穴を、丸い頭でふさぐ。lid: かぶる帽子の輪の高さより上へは出さない
const dome = (m, W, lid) => { const H = W.head; if (H.top < 32) return; const [a, b, c] = H.fill || H.r.map(v => v - 1.6), n = m.n(28, 16), k = m.n(12, 6), [t, q] = H.dome, ct = Math.cos(t), st = Math.sin(t); m.bank = 0; m.ao = W.hum ? 10 : 13; m.set(H.top).bone(H.b).push(T(...H.c)); m.grid((i, j) => { const u = i / n * TAU, v = j / k * q, s = Math.sin(v), x = Math.sin(u) * s, h = Math.cos(v), w = Math.cos(u) * s, y = h * ct + w * st, z = w * ct - h * st, r = 1 / Math.hypot(x / a, y / b, z / c); return [x * r, lid ? Math.min(y * r, H.at[0] + 4 - H.c[1]) : y * r, z * r]; }, n, k, { cu: 1, s: -1 }); m.pop(); };
function piece(F, s, k, l) { const id = F.id + s + k + l; let g = PARTS.get(id); if (g) { PARTS.delete(id); PARTS.set(id, g); return g; } const m = new Make(LOD[l]), W = wearFit(F); if (s === 'dome') dome(m, W, k === 1); else SHAPE[s][k](m, W); PARTS.set(id, g = m.done()); if (PARTS.size > 260) PARTS.delete(PARTS.keys().next().value); return g; }
const modeOf = w => w[0] ? MODE[GOODS.head[w[0] - 1] && GOODS.head[w[0] - 1][0]] : 0, keyOf = (s, n) => n && GOODS[SLOT[s]][n - 1] ? GOODS[SLOT[s]][n - 1][0] : '';
// 知らない番号（あとから増えた品物）は、付けていないものとして扱う
export const seen = w => !w ? null : w.some((n, i) => keyOf(i, n)) ? w.map((n, i) => keyOf(i, n) ? n : 0) : null;

// ============ ゆれ ============ 3x3 の回転を、骨 a（表の中の位置）に、px の点 p を支点にして掛け、e に入れる
const put = (D, a, e, R, p, S, up = 0) => { const x = p[0] * S, y = p[1] * S, z = p[2] * S, d0 = x - (R[0] * x + R[1] * y + R[2] * z), d1 = y - (R[3] * x + R[4] * y + R[5] * z) + up, d2 = z - (R[6] * x + R[7] * y + R[8] * z); for (let r = 0; r < 3; r++) { const m = a + r * 4, q = e + r * 4, A = D[m], B = D[m + 1], C = D[m + 2]; D[q] = A * R[0] + B * R[3] + C * R[6]; D[q + 1] = A * R[1] + B * R[4] + C * R[7]; D[q + 2] = A * R[2] + B * R[5] + C * R[8]; D[q + 3] = D[m + 3] + A * d0 + B * d1 + C * d2; } };
const rot = (a, b, c) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); return [cb * cc + sb * sa * sc, -cb * sc + sb * sa * cc, sb * ca, ca * sc, ca * cc, -sa, -sb * cc + cb * sa * sc, sb * sc + cb * sa * cc, cb * ca]; };
const spring = (s, k, to, f, d, dt) => { if (dt === 0) return s[k]; if (!(dt > 0) || dt > .3) { s[k] = to; s[k + 1] = 0; return to; } for (let i = 0, n = Math.max(1, Math.ceil(dt / .016)), h = dt / n; i < n; i++) { s[k + 1] += ((to - s[k]) * f - s[k + 1] * d) * h; s[k] += s[k + 1] * h; } return s[k]; };

export class Wear {
  constructor(PE, q) {
    this.PE = PE; this.q = q; this.base = PE.ids.length; this.own = this.base + 8; this.sets = new Map(); this.rows = new Map(); this.free = [...Array(DRESS).keys()].reverse(); this.L = []; this.P = []; this.f = -1; this.cap = q.base === 'mini' ? 24 : q.base === 'low' ? 44 : 72;
    const K = Object.values(INK), P = new Float32Array(PALW * 32); K.forEach(([c, mt, c2 = 0, pt = 0, a = 0, b = 0, d = 0, e = 0], i) => { const o = (i >> 5) * PALW * 4 + (i & 31) * 16; P.set(rgbL(c), o); P[o + 3] = mt; P.set(rgbL(c2), o + 4); P[o + 7] = pt; P.set([a, b, d, e], o + 8); }); this.up(this.base, 8, P);
  }
  up(y, h, P) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.PE.pal.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, PALW, h, gl.RGBA, gl.FLOAT, P); }
  // 着がえた人の色の行：上着を塗りかえ、脱ぐ帽子とはずすめがねに印を付ける（people.js の tuck が見る）
  // man: マネキン。服のほかは、ぜんぶ同じ白い色にする
  row(F, w, man) {
    const md = modeOf(w), W = wearFit(F), off = md && !(md === 2 && W.keep) && W.hat.length ? 1 : 0, gl_ = w[1] && W.eyeOff.length ? 1 : 0, top = keyOf(4, w[4]); if (!off && !gl_ && !top && !man) return -1; const key = F.id + off + gl_ + top + (man ? 'M' : ''); let r = this.rows.get(key); if (r !== undefined) { this.rows.delete(key); this.rows.set(key, r); return r; }
    if (this.free.length) r = this.free.pop(); else { const [k, v] = this.rows.entries().next().value; this.rows.delete(k); r = v; } this.rows.set(key, r); const P = F.pal.slice(); if (man) for (let i = 0; i < PALW / 4; i++) { const c = rgbL(i === 0 ? 0xeadfcb : 0xe2d5bd); P.set(c, i * 16); P[i * 16 + 3] = 2; P[i * 16 + 7] = 0; } if (top) dress(F, top, P); for (let i = 0; i < PALW / 4; i++) P[i * 16 + 15] = 0; if (off) for (const i of W.hat) P[i * 16 + 15] = F.hum ? 2 : 1; if (gl_) for (const i of W.eyeOff) P[i * 16 + 15] = 2; this.up(this.own + r, 1, P); return r;
  }
  // 付けている物をまとめた形。使わなくなった形は、古い順に捨てる
  // h: いま使っている物（屋台の景品）。手の物の代わりに持つ
  set(F, w, l, h = '') {
    const md = modeOf(w), key = h +  F.id + '|' + w[0] + '|' + w[1] + '|' + w[2] + '|' + w[3] + '|' + w[5] + '|' + l; let s = this.sets.get(key); if (s !== undefined) { this.sets.delete(key); this.sets.set(key, s); return s; }
    const G = []; if (md && wearFit(F).head.top >= 32 && !(md === 2 && wearFit(F).keep) && !(md === 1 && F.hum)) G.push(piece(F, 'dome', md, l)); for (const i of [0, 1, 2, 3, 5]) { const k = i === 5 && h || keyOf(i, w[i]); if (k) G.push(piece(F, SLOT[i], k, l)); }
    if (!G.length) s = null; else { const nv = G.reduce((a, g) => a + g.nv, 0), n = G.reduce((a, g) => a + g.n, 0), V = new Uint8Array(nv * 12), I = new Uint32Array(n); let a = 0, b = 0; for (const g of G) { V.set(new Uint8Array(g.vb), a * 12); for (let i = 0; i < g.n; i++) I[b + i] = g.ib[i] + a; a += g.nv; b += g.n; } const v = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 12, 8); gl.bindVertexArray(null); s = { v, vb, ib, n }; }
    this.sets.set(key, s); if (this.sets.size > this.cap) { const [k, o] = this.sets.entries().next().value; this.sets.delete(k); if (o) { gl.deleteVertexArray(o.v); gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); } } return s;
  }
  // 骨の表の o から始まる行に、着がえの分を書く（people.js の prepare が、姿勢を決めたあとに呼ぶ）
  pose(p, D, o) {
    if (this.f !== this.PE.f) { this.f = this.PE.f; this.L.length = this.P.length = 0; } const F = p.f, w = p.wear || BARE, W = wearFit(F), S = F.S, md = modeOf(w), r = this.row(F, w, p.man), H = W.head; p.own = r < 0 ? this.PE.gpu[F.id].row : this.own + r; const sq = md === 1 ? H.at[0] - (H.dip || 0) : md === 3 ? H.lid : 0; D[o + 194] = r < 0 && !sq ? 0 : p.own + 1; if (sq) { const [, rx, rz, x, z] = md === 1 ? H.at : H.crown; D[o + 196] = sq + 1000 * H.b; D[o + 197] = x; D[o + 198] = z; D[o + 199] = Math.round(H.out * 100) * 1000 + Math.min(rx, rz) * (md === 1 ? .96 : .88); }
    if (w[6]) this.P.push(p); if (!(w[0] || w[1] || w[2] || w[3] || w[5] || p.hand)) return; this.L.push(p); const e = o + W0, chest = o + 12, head = o + H.b * 12, s = p.wv || (p.wv = { t: p.t, S: new Float32Array(16), rt: 0, x: 0, z: 0 }), dt = p.t - s.t, sp = p.mat ? 0 : p.sp, mv = clamp(sp / 1.6), run = p.run || 0; s.t = p.t; const Q = s.S, t = p.t + p.seed * 7;
    // 背中：ケープは首を支点に垂れ、歩くとうしろへなびく。羽はゆっくり羽ばたく
    const bk = keyOf(3, w[3]); if (bk) { const B = W.back, N = W.neck; if (bk === 'night' || bk === 'hero') { const pit = Math.atan2(D[chest + 9], D[chest + 5]), a = spring(Q, 0, clamp(-pit * (p.mat ? .3 : .9), 0, 1.1) + mv * (.16 + .20 * run) + (.03 + .05 * mv) * Math.sin(t * (1.6 + mv * 3)), 60, 9, dt), b = spring(Q, 2, .05 * Math.sin(t * .9) + mv * .07 * Math.sin(p.ph), 60, 9, dt); put(D, chest, e, rot(Math.max(0, a), 0, b), [N.x, N.y, N.z - N.r(PI)], S); D.copyWithin(e + 12, e, e + 12); } else if (bk === 'angel' || bk === 'fairy') { const up = p.h && /^(cheer|dance)$/.test(p.h.q) ? p.h.k : 0, v = bk === 'fairy' ? .10 * Math.sin(t * 2.2) + (.10 + .16 * up) * Math.sin(t * 15) * (.35 + .65 * Math.max(up, mv, .5 + .5 * Math.sin(t * .7))) : (.10 + .16 * mv + .24 * up) * Math.sin(t * (1.7 + 3.4 * Math.max(mv, up))); for (const d of [1, -1]) put(D, chest, d > 0 ? e : e + 12, rot(0, d * v, d * v * .35), [B.x + d * B.k * .05, B.y, B.z], S); } else { D.copyWithin(e, chest, chest + 12); D.copyWithin(e + 12, chest, chest + 12); } }
    // 頭の上でゆれる物
    const hk = keyOf(0, w[0]); if (hk === 'star') { const c = spring(Q, 4, .07 * Math.sin(t * 1.3) + mv * .16 * Math.sin(p.ph * 2), 150, 5, dt), f = spring(Q, 6, -mv * .14 + mv * .12 * Math.cos(p.ph * 2), 150, 5, dt), q = H.band(0); put(D, head, e + 48, rot(f, 0, c), q.p, S); } else if (hk === 'halo') { const c = spring(Q, 4, .05 * Math.sin(t * 1.1), 40, 6, dt); put(D, head, e + 48, rot(.03 * Math.sin(t * .8), t * .35, c), [H.c[0], H.c[1], H.c[2]], S, .014 * Math.sin(t * 1.7) + .004); }
    if (w[5] || p.hand) this.hold(p, D, o, e, W, S, p.hand || keyOf(5, w[5]), s, dt, mv, t);
  }
  // 手に持つ物：手先の位置に、いつも上を向けて持つ。風船は、手から糸の長さだけ上で、進む向きのうしろへ流れる
  hold(p, D, o, e, W, S, k, s, dt, mv, t) {
    const [x, y, z] = W.hand.p.map(v => v * S), h = o + W.hand.b * 12, P = [0, 1, 2].map(r => D[h + r * 4] * x + D[h + r * 4 + 1] * y + D[h + r * 4 + 2] * z + D[h + r * 4 + 3]), q = p.h && p.h.k > .3 ? p.h.q : '', M = (a, X, Y, Z, O) => { for (let r = 0; r < 3; r++) { const i = a + r * 4; D[i] = X[r]; D[i + 1] = Y[r]; D[i + 2] = Z[r]; D[i + 3] = O[r] - (X[r] * x + Y[r] * y + Z[r] * z); } }; if (!p.par && (p.mat || (q && (DUEL.has(q) || q === 'eat')))) { const O = [0, 0, 0]; M(e + 24, O, O, O, P); M(e + 36, O, O, O, P); return; } // 乗り物や遊びのあいだはしまう。パレードで踊る人（par）は持ったまま
    const sc = p.s, yw = p.mat ? Math.atan2(p.mat[8], p.mat[10]) : p.yaw, cy = Math.cos(yw), sy = Math.sin(yw), d = W.hand.d, R = [cy, 0, -sy], F = [sy, 0, cy]; let U, O = P;
    if (k[0] === 'b') { const L = (W.hum ? .80 : .98) * sc, sd = W.hum ? .05 : Math.max(.12, .64 - Math.abs(x)), fx = -sy * p.sp * .085 + cy * d * sd, fz = -cy * p.sp * .085 - sy * d * sd, ox = spring(s.S, 8, clamp(fx, -.62, .62) + .045 * Math.sin(t * .83), 22, 5, dt), oz = spring(s.S, 10, clamp(fz, -.62, .62) + .045 * Math.sin(t * .61 + 2), 22, 5, dt), oy = Math.sqrt(Math.max(.1, L * L - ox * ox - oz * oz)) + .012 * Math.sin(t * 1.4); O = [P[0] + ox, P[1] + oy, P[2] + oz]; U = norm([ox * .8, oy, oz * .8]); }
    else { const b = h, i = W.hand.b, J = p.f.J, a = [0, 1, 2].map(c => W.hand.p[c] * S - J[i * 3 + c]), l = Math.hypot(...a) || 1, g = [0, 1, 2].map(r => (D[b + r * 4] * a[0] + D[b + r * 4 + 1] * a[1] + D[b + r * 4 + 2] * a[2]) / l), wv = q === 'wave' || q === 'cheer' ? .22 * Math.sin(t * 7) : 0; U = norm([R[0] * (d * .16 + wv) + F[0] * .34 + g[0] * .55, .95 + g[1] * .45, R[2] * (d * .16 + wv) + F[2] * .34 + g[2] * .55]); }
    let X = cross(U, F); X = norm(X); const Z = cross(X, U), m = v => v.map(c => c * sc); M(e + 24, m(X), m(U), m(Z), O); if (p.hand) { const q = TIP[k], v = sc * W.hand.k; p.tip = [0, 1, 2].map(r => O[r] + (X[r] * q[0] + U[r] * q[1] + Z[r] * q[2]) * v); p.tipZ = Z; }
    if (k === 'pin') { s.rt += clamp(dt, 0, .1) * (1.6 + 9 * mv); const c = Math.cos(s.rt), n = Math.sin(s.rt), v = .305 * W.hand.k, g = [0, 1, 2].map(r => O[r] + U[r] * v * sc), X2 = X.map((q, r) => (q * c + U[r] * n) * sc), Y2 = U.map((q, r) => (q * c - X[r] * n) * sc), Z2 = m(Z); for (let r = 0; r < 3; r++) { const i = e + 36 + r * 4; D[i] = X2[r]; D[i + 1] = Y2[r]; D[i + 2] = Z2[r]; D[i + 3] = g[r] - (X2[r] * x + Y2[r] * (y + v) + Z2[r] * z); } }
  }
  // 肩のぬいぐるみ：見える人の行のうしろに、人形の行を足す。B: まとめて描く一覧。戻り値は、行の数
  riders(D, n, B) {
    if (this.f !== this.PE.f) return n; const PE = this.PE; let m = 0; for (const p of this.P) { if (n >= PE.max || m >= PLUSH) break; if (p.d > 42 * this.q.det + 10) continue; const kind = keyOf(6, p.wear[6]), F = PE.F[kind], W = wearFit(p.f), S = p.f.S, a = W.pal; let b = p.bud; if (!b || b.kind !== kind) b = p.bud = { kind, f: F, x: 0, y: 0, z: 0, yaw: 0, s: 1, sp: 0, ph: 0, t: 0, seed: .37, look: 0, nod: 0, gr: 0, run: 0, pose: '', mat: new Float32Array(16) }; b.t = p.t * .6; b.look = .18 * Math.sin(p.t * .5); const o = n * ROW * 4, h = p.row * ROW * 4 + a.b * 12, C = Math.cos(a.a), N = Math.sin(a.a), M = b.mat, s = a.s, q = a.p.map(v => v * S), f = .012 * Math.sin(p.t * 2 + p.ph); // 人形は、少しかたむけて乗せる
      for (let r = 0; r < 3; r++) { const X = D[h + r * 4], Y = D[h + r * 4 + 1], Z = D[h + r * 4 + 2]; M[r] = (X * C - Y * N) * s; M[4 + r] = (X * N + Y * C) * s; M[8 + r] = Z * s; M[12 + r] = X * q[0] + Y * (q[1] + f) + Z * q[2] + D[h + r * 4 + 3]; } M[3] = M[7] = M[11] = 0; M[15] = 1; pose(b, D, o); D[o + 192] = p.mid || 0; D[o + 193] = 0; D[o + 194] = D[o + 196] = 0; b.x = p.x; b.z = p.z; b.d = p.d; b.row = n; B.push({ k: kind, l: p.d < 3.2 && this.q.det > .8 ? 1 : 2, a: [b], base: n }); b.x = p.x; b.z = p.z; n++; m++; } return n;
  }
  draw(P, r, L) { const PE = this.PE; for (const p of L) { const s = this.set(p.f, p.wear || BARE, p.d < 7 * (p.f.hum ? 1 : 1.5) || p.hero ? 0 : 1, p.hand); if (!s) continue; P.i('uBase', p.row).i2('uOwn', p.own, 0).f('uSc', p.f.S / PS, 1 / PS); gl.bindVertexArray(s.v); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_INT, 0); r.dc++; r.tris += s.n / 3; } }
  gbuf(r, vp) { if (this.f !== this.PE.f || !this.L.length) return; if (this.L.length > this.cap - 6) { this.L.sort((a, b) => a.d - b.d); this.L.length = this.cap - 6; } // 作り置きの数を超えたら、近い人の分だけを描く
     const PE = this.PE, P = PE.p.use().m('uMVP', vp).tex('uBone', PE.t).tex('uPal', PE.pal).tex('uNoise', r.noise).i('uWr', 1).i('uRow', this.base).v4('uBl', ZERO); this.draw(P, r, this.L); }
  shadow(r, vp, ok) { if (this.f !== this.PE.f) return; const L = this.L.filter(p => p.d < 40 && ok(p)); if (!L.length) return; const PE = this.PE, P = PE.pd.use().m('uMVP', vp).tex('uBone', PE.t).tex('uPal', PE.pal).i('uWr', 1); this.draw(P, r, L); }
}

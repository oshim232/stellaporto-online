// 首から下げたポップコーン：体の形に合わせたひもの道すじ、ゆれ方、入れ物と中身、つまんで口へ運ぶ1つぶ
import { gl, Prog } from './gl.js';
import { FRAME, UTIL } from './glsl.js';
import { PS } from './cast.js';
import { ROW } from './people.js';
import { ARMS, LAST, bite, free } from './acts.js';
import { TUB, TASTE } from './pop-stand.js';
import { FULL, TUBS } from './share.js';
import { PI, TAU, clamp, mix, smooth, norm, cross } from './math.js';

// キャラクターごとの下げ方（見本の px）。top 入れ物の口の高さ、ny ひもが首を回る高さ、x 左右のずれ、s 大きさ、my 口の高さ、bow ひもを外へふくらませる量、out 前へ離す量
export const HANG = {
  m01: { top: 90, ny: 128 }, m02: { top: 66, ny: 128 }, m03: { top: 92, ny: 128 }, m04: { top: 96, ny: 122, my: 152 }, m05: { top: 62, ny: 118, my: 92, bow: 34 }, m06: { top: 84, ny: 122 }, m07: { top: 70, ny: 134 }, m08: { top: 92, ny: 134 },
  m09: { top: 92, ny: 134 }, m10: { top: 84, ny: 130 }, m11: { top: 88, ny: 118 }, m12: { top: 72, ny: 138 }, m13: { top: 66, ny: 108, x: 40 }, m14: { top: 90, ny: 138 }, m15: { top: 74, ny: 128, x: -14 }, m16: { top: 80, ny: 146 },
};

// 体の前がわの起伏：上から当てた格子（4px）に、いちばん前の面の z を入れる。use: 使う骨
const GC = 4, GW = 80, GH = 92;
export function relief(F, use) {
  const m = F.lod[0], P = new Int16Array(m.vb), U = new Uint8Array(m.vb), I = m.ib, Z = new Float32Array(GW * GH).fill(-999), T = []; const bone = i => { const b = U[i * 12 + 10]; return U[i * 12 + 11] > 15 ? b >> 4 : b & 15; }, pt = i => [P[i * 6] / PS, P[i * 6 + 1] / PS, P[i * 6 + 2] / PS];
  for (let k = 0; k < m.n; k += 3) {
    if (!use(bone(I[k])) || !use(bone(I[k + 1])) || !use(bone(I[k + 2]))) continue; const a = pt(I[k]), b = pt(I[k + 1]), c = pt(I[k + 2]); T.push([a, b, c]); const X = p => p[0] / GC + GW / 2, Y = p => p[1] / GC + 2, x0 = X(a), y0 = Y(a), x1 = X(b), y1 = Y(b), x2 = X(c), y2 = Y(c), d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); const put = (x, y, z) => { const i = Math.round(x), j = Math.round(y); if (i >= 0 && j >= 0 && i < GW && j < GH && z > Z[j * GW + i]) Z[j * GW + i] = z; }; put(x0, y0, a[2]); put(x1, y1, b[2]); put(x2, y2, c[2]); if (Math.abs(d) < 1e-3) continue;
    for (let j = Math.max(0, Math.ceil(Math.min(y0, y1, y2))); j <= Math.min(GH - 1, Math.floor(Math.max(y0, y1, y2))); j++) for (let i = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); i <= Math.min(GW - 1, Math.floor(Math.max(x0, x1, x2))); i++) { const v = ((i - x0) * (y2 - y0) - (x2 - x0) * (j - y0)) / d, w = ((x1 - x0) * (j - y0) - (i - x0) * (y1 - y0)) / d; if (v >= -.01 && w >= -.01 && v + w <= 1.01) put(i, j, a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * w); }
  }
  // 範囲の中で、いちばん前に出ている z（何もなければ -999）
  const top = (xa, xb, ya, yb) => { let z = -999; for (let j = Math.max(0, Math.round(ya / GC + 2)); j <= Math.min(GH - 1, Math.round(yb / GC + 2)); j++) for (let i = Math.max(0, Math.round(xa / GC + GW / 2)); i <= Math.min(GW - 1, Math.round(xb / GC + GW / 2)); i++) z = Math.max(z, Z[j * GW + i]); return z; }; return { T, top };
}
// 高さ y での輪切り：中心から見た向きごとの半径
export function girth(T, y, x0, cap) {
  const Q = []; for (const t of T) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if ((a[1] < y) === (b[1] < y)) continue; const k = (y - a[1]) / (b[1] - a[1]); Q.push([mix(a[0], b[0], k), mix(a[2], b[2], k)]); } if (Q.length < 6) return { z: 0, r: () => cap * .8 }; const zs = Q.map(q => q[1]), z = (Math.min(...zs) + Math.max(...zs)) / 2, n = 36, R = new Float32Array(n); for (const q of Q) { const a = Math.atan2(q[0] - x0, q[1] - z), i = Math.round((a + TAU) / TAU * n) % n; R[i] = Math.max(R[i], Math.min(cap, Math.hypot(q[0] - x0, q[1] - z))); }
  for (let t = 0; t < n; t++) for (let i = 0; i < n; i++) if (!R[i]) { const a = R[(i + 1) % n], b = R[(i + n - 1) % n]; if (a || b) R[i] = a && b ? (a + b) / 2 : a || b; } for (let t = 0; t < 2; t++) { const o = R.slice(); for (let i = 0; i < n; i++) R[i] = Math.max(o[i] * .97, (o[(i + 1) % n] + 2 * o[i] + o[(i + n - 1) % n]) / 4); }
  return { z, r: a => { const x = ((a / TAU * n) % n + n) % n, i = Math.floor(x); return mix(R[i % n], R[(i + 1) % n], x - i); } };
}
// 姿 F と入れ物 k の組み合わせごとに、下げる場所とひもの形を決める（一度だけ計算する）
export function fit(F, k) {
  const L = F.hang || (F.hang = []); if (L[k]) return L[k]; const hum = F.hum, S = F.S, J = F.J, q = hum ? {} : HANG[F.id], B = TUB[k], c = hum ? {} : ARMS[F.id]; const R = F.relief || (F.relief = { body: relief(F, b => b < 2 || (b > 6 && b < 13 && b !== c.prop) || (F.id === 'm13' && (b === 2 || (b > 2 && b < 7)))), face: relief(F, b => b < 3) });
  const s = hum ? clamp(F.H / 1.64, .70, 1.02) : q.s || 1.34, ny = hum ? J[7] / S - 7 : q.ny, top = hum ? Math.min(ny - 15, J[22] / S + (.075 + .2 * s) / S) : q.top, x0 = q.x || 0, h = B.y * s / S, w = (Math.max(B.w, B.lug[0] * .8) * s) / S, back = Math.max(0, R.body.top(x0 - w, x0 + w, top - h, top)) + 1.5 + (q.out || 0), zc = back + B.b * s / S;
  // 首のうしろを回る輪
  const G = R.G || (R.G = girth(R.body.T, ny, x0, hum ? 27 : 92)); R.body.T = R.face.T = null; const th = (hum ? .0036 : .005) / S, wd = (hum ? .0105 * clamp(s, .8, 1) : .0145) / S, a0 = hum ? .85 : .95, m = 13, n = 12, P = [], ringAt = a => { const r = G.r(a) + th; return [x0 + Math.sin(a) * r, ny + (hum ? 6 : 5) * (.5 - .5 * Math.cos(a)), G.z + Math.cos(a) * r]; };
  // 前がわ：首の横から入れ物の耳まで、出ている所にふれながら、ぴんと張る（上に凸な包み）
  const side = d => { const A = ringAt(d * a0), E = [x0 + d * B.lug[0] * s / S, top - (B.y - B.lug[1]) * s / S, zc], Q = []; for (let i = 0; i <= n; i++) { const u = i / n, x = mix(A[0], E[0], u) + d * (q.bow || 0) * Math.sin(u * PI), y = mix(A[1], E[1], u), z = i === 0 ? A[2] : i === n ? E[2] : Math.max(-60, R.body.top(x - 3, x + 3, y - 4, y + 4)) + th; Q.push([x, y, z, u]); } const H = [0]; for (let i = 1; i <= n; i++) { while (H.length > 1) { const a = Q[H[H.length - 2]], b = Q[H[H.length - 1]], e = Q[i]; if ((b[2] - a[2]) * (e[3] - a[3]) <= (e[2] - a[2]) * (b[3] - a[3])) H.pop(); else break; } H.push(i); } for (let t = 0; t < H.length - 1; t++) { const a = Q[H[t]], b = Q[H[t + 1]]; for (let i = H[t] + 1; i < H[t + 1]; i++) Q[i][2] = mix(a[2], b[2], (Q[i][3] - a[3]) / (b[3] - a[3])); } return Q; };
  for (const [x, y, z, u] of side(1).reverse()) P.push([x, y, z, u]); for (let i = 1; i < m; i++) P.push([...ringAt(mix(a0, TAU - a0, i / m)), 0]); for (const [x, y, z, u] of side(-1)) P.push([x, y, z, u]);
  const V = [], I = [], K = 6; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), o = norm([(p[0] - x0) * (p[3] ? .45 : 1), .12, Math.max(p[2] - G.z, p[3] ? 20 : -999)]), e = o[0] * t[0] + o[1] * t[1] + o[2] * t[2], N = norm(o.map((v, j) => v - t[j] * e)), Y = cross(t, N), sw = smooth(.02, .3, p[3]); for (let j = 0; j < K; j++) { const g = (j + .5) / K * TAU, cs = Math.cos(g), sn = Math.sin(g), nn = norm(N.map((v, d) => v * cs / th + Y[d] * sn / wd)); V.push((p[0] + (N[0] * cs * th + Y[0] * sn * wd)) * S, (p[1] + (N[1] * cs * th + Y[1] * sn * wd)) * S, (p[2] + (N[2] * cs * th + Y[2] * sn * wd)) * S, sw, ...nn, sn); } if (i) for (let j = 0; j < K; j++) { const c0 = (i - 1) * K + j, c1 = (i - 1) * K + (j + 1) % K, d0 = i * K + j, d1 = i * K + (j + 1) % K; I.push(c0, c1, d1, c0, d1, d0); } });
  const my = hum ? J[7] / S + 11 : q.my || c.cy - 4, mx = c.cx || 0, mz = Math.max(8, R.face.top(mx - 8, mx + 8, my - 6, my + 6)), C = [x0 * S, (top - h) * S, zc * S], pv = [x0 * S, (ny + 2) * S, G.z * S];
  // x top z r h my mz は px（キャラクターの腕の行き先）、ほかは m
  return L[k] = { x: x0, top, z: zc, r: B.lug[0] * s / S + 2, h, my, mz, s, C, up: [C[0], C[1] + B.y * s, C[2]], rad: B.lug[0] * s + .012, tall: B.y * s, mouth: [mx * S, my * S, mz * S], pv, lean: Math.atan2(C[2] - pv[2], pv[1] - C[1] - B.y * s * .5), V: new Float32Array(V), I: new Uint16Array(I) };
}
// 手先の位置（骨の番号と、見本の姿勢での m）
export const tip = (F, d) => { const a = d > 0 ? 3 : 5; if (F.hum) { const w = (d > 0 ? 14 : 15) * 3; const e = (a + 1) * 3, k = 1.62; return [a + 1, ...[0, 1, 2].map(i => mix(F.J[e + i], F.J[w + i], k))]; } const H = ARMS[F.id], u = d > 0 ? H.L : H.R, l = (H.n + 9) * F.S; return [a, F.J[a * 3] + u[0] * l, F.J[a * 3 + 1] + u[1] * l, F.J[a * 3 + 2] + u[2] * l]; };

const VS = FRAME + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aN;uniform mat4 uMVP;uniform highp sampler2D uBone;uniform int uBase;out vec3 vN;out float vS;flat out float vI;
mat3x4 bm(int c){return mat3x4(texelFetch(uBone,ivec2(c,uBase),0),texelFetch(uBone,ivec2(c+1,uBase),0),texelFetch(uBone,ivec2(c+2,uBase),0));}
void main(){mat3x4 m=bm(3)*(1.-aP.w)+bm(51)*aP.w;vN=vec4(aN.xyz,0.)*m;vS=aN.w;vI=texelFetch(uBone,ivec2(48,uBase),0).x;gl_Position=uMVP*vec4(vec4(aP.xyz,1.)*m,1.);}`;
const FS = FRAME + UTIL + `in vec3 vN;in float vS;flat in float vI;uniform vec3 uC;layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
void main(){vec3 c=uC*uC*(1.-.22*smoothstep(.62,.72,abs(vS))*smoothstep(.95,.85,abs(vS)));g0=vec4(sqrt(clamp(c,0.,1.)),1.);g1=vec4(octE(normalize(vN)),.8,2./3.);g2=vec4(0.,0.,.25,vI/255.);}`;
const M2 = 204; // M2: 骨の表の中で、ゆれた入れ物の行列を置く所

export class Tubs {
  constructor(W, PE, q) { this.PE = PE; this.q = q; this.p = new Prog('cord', VS, FS); this.sets = new Map(); this.L = []; this.D = [...Array(TUBS)].map((_, k) => W.pm['tubD' + k]); this.heap = W.pm.pheapD; this.corn = W.pm.pcornD; this.pool = new Map(); PE.hang = (p, D, o) => this.hang(p, D, o); PE.lend = p => this.lend(p); }
  // ほかの人（p.src）のケースからつまむとき：そのケースの口が、自分から見てどこにあるかを求める。p.spot: { p 位置（m）, px 見本の px での位置と口, fit 自分の口の位置, w 園の中での位置 }
  lend(p) {
    const s = p.src; if (!(p.pose === 'share' || (p.h && p.h.q === 'share')) || p.mat || (!s.tub && !p.spot)) { p.spot = null; return; } const A = fit(s.f, s.tub ? s.tub[0] : p.spot.k), B = fit(p.f, p.tub ? p.tub[0] : 0), c = Math.cos(s.yaw), n = Math.sin(s.yaw), q = A.up, w = [s.x + (q[0] * c + q[2] * n) * s.s, s.y + (q[1] + .01) * s.s, s.z + (q[2] * c - q[0] * n) * s.s];
    const dx = w[0] - p.x, dz = w[2] - p.z, C = Math.cos(p.yaw), N = Math.sin(p.yaw), l = [(dx * C - dz * N) / p.s, (w[1] - p.y) / p.s, (dx * N + dz * C) / p.s], S = p.f.S; p.spot = { p: l, k: s.tub ? s.tub[0] : p.spot.k, fit: B, w, px: { sx: l[0] / S, sy: l[1] / S, sz: l[2] / S, my: B.my, mz: B.mz } };
  }
  // ひもと入れ物は首を支点にぶら下がる。体が前へたおれるとおなかから離れ、うしろへは体で止まる。歩くとゆれる
  // o が負のときは、姿勢を決める前に、下げる場所だけを用意する
  hang(p, D, o) {
    const f = p.fit = fit(p.f, p.tub[0]); if (o < 0) return; const a = o + 12, A = D[a + 4], B = D[a + 5], C = D[a + 6], w = p.mat ? 0 : clamp(p.sp / 1.2), run = p.run || 0, ph = p.ph, k = p.mat ? .3 : 1; let to = clamp((Math.atan2(-C, B) - f.lean * .75) * k, 0, 1.05) + w * (.03 + .05 * Math.abs(Math.sin(ph)) * (1 + run * 1.6)), ro = clamp(Math.atan2(-A, B) * k, -.6, .6) + w * .085 * Math.sin(ph) * (1 + run * .5);
    const s = p.sw || (p.sw = { a: to, b: ro, u: 0, v: 0, t: p.t }), dt = p.t - s.t; s.t = p.t; if (dt < 0 || dt > .3) { s.a = to; s.b = ro; s.u = s.v = 0; } else for (let i = 0, n = Math.max(1, Math.ceil(dt / .016)), h = dt / n; i < n; i++) { s.u += ((to - s.a) * 95 - s.u * 7) * h; s.a += s.u * h; if (s.a < 0) { s.a = 0; s.u *= -.25; } s.v += ((ro - s.b) * 95 - s.v * 6) * h; s.b += s.v * h; }
    const cx = Math.cos(s.a), sx = -Math.sin(s.a), cz = Math.cos(s.b), sz = Math.sin(s.b), P = f.pv, Q = [cz, -sz * cx, sz * sx, sz, cz * cx, -cz * sx, 0, sx, cx], d = [0, 1, 2].map(r => P[r] - (Q[r * 3] * P[0] + Q[r * 3 + 1] * P[1] + Q[r * 3 + 2] * P[2])), e = o + M2; for (let r = 0; r < 3; r++) { const m = a + r * 4; for (let c = 0; c < 3; c++) D[e + r * 4 + c] = D[m] * Q[c] + D[m + 1] * Q[3 + c] + D[m + 2] * Q[6 + c]; D[e + r * 4 + 3] = D[m + 3] + D[m] * d[0] + D[m + 1] * d[1] + D[m + 2] * d[2]; }
  }
  // 使い回しの入れ物から1つ取り出して、描く一覧に加える
  put(P, id, c) { let L = this.pool.get(P); if (!L) this.pool.set(P, L = []); const i = P.inst.length, q = L[i] || (L[i] = { d: new Float32Array(16), x: 0, y: 0, z: 0, r: P.r }); P.inst.push(q); q.d[12] = c[0]; q.d[13] = c[1]; q.d[14] = c[2]; q.d[15] = id; return q; }
  // 行列 D[e..] の中で、位置 C・拡大 sx sy sz に置く
  at(q, D, e, C, sx, sy, sz) { const d = q.d; for (let r = 0; r < 3; r++) { const m = e + r * 4; d[r * 4] = D[m] * sx; d[r * 4 + 1] = D[m + 1] * sy; d[r * 4 + 2] = D[m + 2] * sz; d[r * 4 + 3] = D[m] * C[0] + D[m + 1] * C[1] + D[m + 2] * C[2] + D[m + 3]; } q.x = d[3]; q.y = d[7]; q.z = d[11]; }
  dot(id, c, p, r, a) { const q = this.put(this.corn, id, c), s = Math.sin(a) * r, k = Math.cos(a) * r, d = q.d; d[0] = k; d[1] = -s * .6; d[2] = s * .8; d[4] = s; d[5] = k * .6; d[6] = -k * .8; d[8] = 0; d[9] = r * .8; d[10] = r * .6; d[3] = q.x = p[0]; d[7] = q.y = p[1]; d[11] = q.z = p[2]; }
  prep(r, cam) {
    for (const P of [...this.D, this.heap, this.corn]) P.inst.length = 0; this.L.length = 0; const PE = this.PE, D = PE.D, far = 46 * this.q.det + 8;
    for (const p of PE.list) {
      if (p.spot && p.src.tub && p.fr === PE.f && p.h && p.h.q === 'share' && p.h.k > .5 && p.d < 26) this.morsel(p, p.spot.fit, D, p.row * ROW * 4, 0, p.mid || 0, TASTE[p.src.tub[1]].c, cam, p.spot.w);
      if (!p.tub || p.fr !== PE.f || !p.fit) continue; const [k, t, n] = p.tub, f = p.fit, B = TUB[k], o = p.row * ROW * 4, e = o + M2, s = f.s, id = p.mid || 0, col = TASTE[t].c; this.at(this.put(this.D[k], id, [1, 1, 1]), D, e, f.C, s, s, s); if (p.d < far) this.L.push(p);
      const on = p.h && p.h.q === 'eat' && p.h.k > .5, n2 = n + (on && (p.hero || p.mate) ? 1 - smooth(.36, .62, (p.t - p.h.at) % LAST.eat) : 0); // 食べた人の中身は、つまんだところで減らす
      if (n2 > .02) { const lv = n2 / FULL, w = 1 - .12 * (1 - lv); this.at(this.put(this.heap, id, col), D, e, [f.C[0], f.C[1] + (B.y - B.low * (1 - lv)) * s, f.C[2]], B.w * s * w, .105 * s, B.d * s * w); }
      if (on && p.d < 26) this.morsel(p, f, D, o, e, id, col, cam);
    }
  }
  // つまんだ1つぶと、口からこぼれるかけら
  // from: ほかの人のケースからつまむときの、ケースの口の位置
  morsel(p, f, D, o, e, id, c, cam, from) {
    const b = bite(p.t - p.h.at), F = p.f, X = (q, x, y, z) => [0, 1, 2].map(r => D[q + r * 4] * x + D[q + r * 4 + 1] * y + D[q + r * 4 + 2] * z + D[q + r * 4 + 3]), R = F.hum ? .024 : .040, short = !F.hum && ARMS[F.id].tip, mouth = p.peek ? cam.p.map((v, i) => v + cam.d[i] * .2 - (i === 1 ? .13 : 0)) : X(o + 24, ...f.mouth);
    if (b.has) { let q; if (short || p.peek) { const u = clamp((b.T - .5) / .6), g = from || X(e, f.up[0], f.up[1] + .03, f.up[2]); q = g.map((v, i) => mix(v, mouth[i], u) + (i === 1 ? (short ? 1.5 : .35) * u * (1 - u) : 0)); } else { const [h, x, y, z] = tip(F, free(p)); q = X(o + h * 12, x, y, z); const u = smooth(.86, 1.1, b.T); q = q.map((v, i) => mix(v, mouth[i], u * .8)); } this.dot(id, c, q, R, b.T * 3); }
    else if (b.T > 1.12 && b.T < 1.62 && !p.peek) { const t = b.T - 1.12; for (let i = 0; i < 3; i++) { const a = p.yaw + (i - 1) * 1.1 + p.seed * 2, v = .35 + .12 * i; this.dot(id, c, [mouth[0] + Math.sin(a) * (v * t + .02), mouth[1] - .02 + .5 * t - 4.9 * t * t, mouth[2] + Math.cos(a) * (v * t + .02)], R * (.34 - .05 * i), a + t * 9); } }
  }
  cord(p) { const key = p.f.id + p.tub[0]; let s = this.sets.get(key); if (s) return s; const f = p.fit, v = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f.V, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.I, gl.STATIC_DRAW); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); } gl.bindVertexArray(null); this.sets.set(key, s = { v, n: f.I.length }); return s; }
  gbuf(r, vp) { if (!this.L.length) return; const S = this.L.map(p => this.cord(p)), P = this.p.use().m('uMVP', vp).tex('uBone', this.PE.t); this.L.forEach((p, i) => { P.i('uBase', p.row).f('uC', ...TUB[p.tub[0]].cord); gl.bindVertexArray(S[i].v); gl.drawElements(gl.TRIANGLES, S[i].n, gl.UNSIGNED_SHORT, 0); r.dc++; r.tris += S[i].n / 3; }); }
}

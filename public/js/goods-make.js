// 品物の造形に使う部品。人形と同じ形の頂点（cast.js の decode が作る12バイト）で積むので、骨に付けて動かせ、人形と同じ質感と柄が使える
// 長さは、着る人の見本の px（人は 4.6mm、キャラクターは 5.3mm）
import { PS, NQ } from './cast.js';
import { PI, TAU, ident, chain, norm, cross, clamp, mix } from './math.js';

export class Make {
  // q: 細かさ（1 近くで見る形、.5 遠くの形）
  constructor(q = 1) { this.q = q; this.A = []; this.I = []; this.m = ident(); this.st = []; this.bank = 0; this.ao = 15; this.set(0).bone(2); }
  // 分割数。遠くで見る形は粗くする
  n(k, lo = 3) { return Math.max(lo, Math.round(k * this.q)); }
  // 色番号（32〜 は、着ている人の色）
  set(c) { this.c = c; return this; }
  // 骨 a と b を、重み w（b の割合）で混ぜる
  bone(a, b = 0, w = 0) { this.b = a; this.b2 = b; this.w = w; return this; }
  push(...M) { this.st.push(this.m); if (M.length) this.m = chain(this.m, ...M); return this; }
  pop() { this.m = this.st.pop(); return this; }
  at(M, f) { this.push(...(M.length === 16 ? [M] : M)); f(this); return this.pop(); } // M: 行列1つか、行列の並び
  // 頂点を1つ積む。n: 向き、ao: 陰り（0〜15）、w: 骨の重み
  v(p, n, ao = this.ao, w = this.w) {
    const m = this.m, [x, y, z] = p, [a, b, c] = n; let k = this.nk; if (this.nm !== m) { this.nm = m; k = this.nk = [m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8], m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9], m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]]; if (m[0] * k[0] + m[1] * k[1] + m[2] * k[2] < 0) this.nk = k = k.map(v => -v); } // 縦横の比が違う拡大でも、向きが正しくなるように回す
    this.A.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], k[0] * a + k[3] * b + k[6] * c, k[1] * a + k[4] * b + k[7] * c, k[2] * a + k[5] * b + k[8] * c, this.c + clamp(Math.round(ao), 0, 15) * 64, this.b | this.b2 << 4, Math.round(clamp(w) * 30) | this.bank << 5); return this.A.length / 9 - 1;
  }
  t(a, b, c) { this.I.push(a, b, c); }
  // 格子の面。f(i, j) → [x, y, z, 陰り, 重み]。cu: i の向きに輪にする、s: 向きを返すときは -1、off: 面から浮かせる厚み
  grid(f, nu, nv, o = {}) {
    const U = o.cu ? nu : nu + 1, P = [], s = o.s || 1, N = [], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; for (let j = 0; j <= nv; j++) for (let i = 0; i < U; i++) P.push(f(i, j)); const at = (i, j) => P[clamp(j, 0, nv) * U + (o.cu ? (i + U) % U : clamp(i, 0, nu))];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < U; i++) { const n = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))), l = Math.hypot(...n); N.push(l > 1e-7 ? n.map(v => v / l * s) : null); }
    for (let j = 0; j <= nv; j++) for (let i = 0; i < U; i++) if (!N[j * U + i]) { const q = [0, 0, 0]; for (const d of [-1, 1]) if (j + d >= 0 && j + d <= nv) for (let k = 0; k < U; k++) { const n = N[(j + d) * U + k]; if (n) for (let c = 0; c < 3; c++) q[c] += n[c]; } N[j * U + i] = Math.hypot(...q) > 1e-6 ? norm(q) : [0, 1, 0]; } // 1点に集まる所は、となりの列の平均
    const d = o.off || 0, id = P.map((p, i) => this.v(d ? [0, 1, 2].map(c => p[c] + N[i][c] * d) : p, N[i], p[3], p[4])); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * U + i], b = id[j * U + (i + 1) % U], c = id[(j + 1) * U + (i + 1) % U], e = id[(j + 1) * U + i]; if (s > 0) { this.t(a, b, c); this.t(a, c, e); } else { this.t(a, c, b); this.t(a, e, c); } } return id;
  }
  // 回転体。prof: [[r, y], …] 下から上。角を立てる所は、同じ点を2回書く
  lathe(prof, seg = 20, o = {}) { const n = o.exact ? seg : this.n(seg, 6), a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, cu = a1 - a0 > TAU - .001; let a = 0; for (let i = 1; i <= prof.length; i++) if (i === prof.length || (prof[i][0] === prof[i - 1][0] && prof[i][1] === prof[i - 1][1])) { const L = prof.slice(a, i); if (L.length > 1) this.grid((u, j) => { const t = mix(a0, a1, u / n), w = o.wave ? 1 + o.wave[1] * Math.cos(t * o.wave[0]) : 1; return [Math.sin(t) * L[j][0] * w, L[j][1], Math.cos(t) * L[j][0] * w, L[j][2]]; }, n, L.length - 1, { cu }); a = i; } return this; }
  // 管。P: 通る点、r: 太さ（数、[横, 縦]、または進み具合 0〜1 の関数）、up: 断面の縦の向き。closed: 輪にする
  tube(P, r, seg = 8, o = {}) {
    const n = this.n(seg, 4), L = P.length, cl = o.closed, T = P.map((p, i) => { const a = P[cl ? (i + L - 1) % L : Math.max(0, i - 1)], b = P[cl ? (i + 1) % L : Math.min(L - 1, i + 1)]; return norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); }), F = []; let B = o.up ? (typeof o.up === 'function' ? o.up(0) : o.up) : Math.abs(T[0][1]) > .8 ? [0, 0, 1] : [0, 1, 0];
    T.forEach((t, i) => { if (typeof o.up === 'function') B = o.up(i); const k = B[0] * t[0] + B[1] * t[1] + B[2] * t[2]; B = norm([B[0] - t[0] * k, B[1] - t[1] * k, B[2] - t[2] * k]); F.push([cross(B, t), B]); });
    const m = cl ? L : L - 1, R = t => { const q = typeof r === 'function' ? r(t) : r; return Array.isArray(q) ? q : [q, q]; }; return this.grid((u, j) => { const i = j % L, a = u / n * TAU, [N, U] = F[i], [x, y] = R(j / m), c = Math.cos(a) * x, s = Math.sin(a) * y, p = P[i]; return [p[0] + N[0] * c + U[0] * s, p[1] + N[1] * c + U[1] * s, p[2] + N[2] * c + U[2] * s, p[3], p[4]]; }, n, m, { cu: 1 });
  }
  // 玉。e: 1 で丸、小さいほど角ばる
  ball(x, y = x, z = x, seg = 14, e = 1) { const n = this.n(seg, 6), m = this.n(seg * .6, 4), k = v => Math.sign(v) * Math.pow(Math.abs(v), e); return this.grid((i, j) => { const a = i / n * TAU, b = (j / m - .5) * PI, c = k(Math.cos(b)); return [k(Math.sin(a)) * c * x, k(Math.sin(b)) * y, k(Math.cos(a)) * c * z]; }, n, m, { cu: 1 }); }
  // 輪郭 O（[[x, y], …]）をふくらませた形。t: 厚みの半分、k: 面の平らさ（小さいほど平ら）
  puff(O, t, o = {}) { let A = 0; O.forEach((p, i) => { const q = O[(i + 1) % O.length]; A += p[0] * q[1] - q[0] * p[1]; }); if (A < 0) O = O.slice().reverse(); const n = O.length, m = this.n(o.seg || 3, 2) * 2, c = o.c || [0, 0], k = o.k || .7; return this.grid((i, j) => { const f = (j / m - .5) * PI, r = Math.cos(f), q = O[i % n]; return [c[0] + (q[0] - c[0]) * r, c[1] + (q[1] - c[1]) * r, -Math.sign(f) * Math.pow(Math.abs(Math.sin(f)), k) * t]; }, n, m, { cu: 1, s: -1 }); }
  // 布。f(u, v) → [x, y, z, 陰り, 重み]（u, v は 0〜1）。t: 厚み。c2: 裏の色
  cloth(f, nu, nv, t = 1.2, c2 = this.c) { const a = this.n(nu, 3), b = this.n(nv, 2), g = (i, j) => f(i / a, j / b), c = this.c, P = this.grid(g, a, b, { off: t / 2 }); this.set(c2); const Q = this.grid(g, a, b, { s: -1, off: t / 2 }), U = a + 1, rim = (i, j, k, l) => { const x = j * U + i, y = l * U + k; this.t(P[x], P[y], Q[y]); this.t(P[x], Q[y], Q[x]); }; for (let i = 0; i < a; i++) { rim(i, 0, i + 1, 0); rim(i, b, i + 1, b); } for (let j = 0; j < b; j++) { rim(0, j, 0, j + 1); rim(a, j, a, j + 1); } this.set(c); return this; }
  // GPU に送る形にまとめる
  done() {
    const A = this.A, n = A.length / 9, vb = new ArrayBuffer(n * 12), P = new Int16Array(vb), U = new Uint8Array(vb); for (let i = 0, k = 0; i < n; i++, k += 9) { const o = i * 6, q = i * 12; for (let c = 0; c < 3; c++) P[o + c] = Math.round(clamp(A[k + c] * PS, -32000, 32000)); P[o + 3] = A[k + 6]; let x = A[k + 3], y = A[k + 4]; const z = A[k + 5], s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; if (z < 0) { const X = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = X; } U[q + 8] = Math.round(x * NQ) + 128; U[q + 9] = Math.round(y * NQ) + 128; U[q + 10] = A[k + 7]; U[q + 11] = A[k + 8]; }
    return { vb, ib: n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), nv: n, n: this.I.length };
  }
}
// ============ 輪郭（[[x, y], …] 左回り）============
// 角が n こある星。q: くぼみの深さ、rd: 角の丸み
export const star = (R, n = 5, q = .5, k = 4, rd = .16) => { const C = [], O = []; for (let i = 0; i < n * 2; i++) { const a = PI / 2 + i / (n * 2) * TAU, r = i & 1 ? R * q : R; C.push([Math.cos(a) * r, Math.sin(a) * r]); } C.forEach((p, i) => { const a = C[(i + C.length - 1) % C.length], b = C[(i + 1) % C.length], t = i & 1 ? rd * .8 : rd, u = [mix(p[0], a[0], t), mix(p[1], a[1], t)], v = [mix(p[0], b[0], t), mix(p[1], b[1], t)]; for (let j = 0; j <= k; j++) { const s = j / k, w = 1 - s; O.push([u[0] * w * w + 2 * p[0] * w * s + v[0] * s * s, u[1] * w * w + 2 * p[1] * w * s + v[1] * s * s]); } }); return O; };
export const heart = (R, n = 32) => Array.from({ length: n }, (_, i) => { const a = -i / n * TAU + PI, s = Math.sin(a), c = Math.cos(a); return [R * .98 * s * s * s, R * (.80 * c - .31 * Math.cos(2 * a) - .12 * Math.cos(3 * a) - .06 * Math.cos(4 * a) + .10)]; });
export const oval = (a, b = a, n = 20) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * a, Math.sin(i / n * TAU) * b]);
// しずく形（葉、羽、耳）。根もとが原点、先が +y。w: 半分の幅、h: 長さ、p: いちばん広い所の高さ（0〜1）、e: 先のとがり
export const drop = (w, h, p = .4, e = 1, n = 10) => { const R = []; for (let i = 0; i <= n; i++) { const t = i / n, s = t < p ? Math.sin(t / p * PI / 2) : Math.pow(Math.cos((t - p) / (1 - p) * PI / 2), e); R.push([w * (i === 0 ? .18 : s), h * t]); } return [...R, ...R.slice(1, -1).reverse().map(q => [-q[0], q[1]]), [-R[0][0], R[0][1]]]; };

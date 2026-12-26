// 造形キット：頂点36バイト（位置12・法線4・接線4・UV8・色4・材質4）をまとめて積む
import { MID } from './materials.js';
import { PI, TAU, ident, mmul, T, S, RX, RY, RZ, norm, cross, sub, add, mul, dot, len, clamp, mix } from './math.js';

export const M = { ...MID, sign: 40, window: 41, glow: 42, water: 43, leafcard: 44, skylight: 45 };
const hex = c => { if (typeof c !== 'number') return c; return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; };

// 造形の細かさ（端末の力に合わせて曲面の分割数を減らす）
export const DET = { seg: 1, bevel: 0 };
const sg = (n, lo) => DET.seg < 1 && n > lo ? Math.max(lo, Math.round(n * DET.seg)) : n;

export class Buf {
  constructor(n = 4096) { this.n = 0; this.ni = 0; this.f = new Float32Array(n * 9); this.b = new Uint8Array(this.f.buffer); this.sb = new Int8Array(this.f.buffer); this.i = new Uint32Array(n * 2); this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; }
  clear() { this.n = this.ni = 0; this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; }
  growV(k) { if ((this.n + k) * 9 > this.f.length) { const f = new Float32Array(Math.max(this.f.length * 2, (this.n + k) * 9 + 1024)); f.set(this.f.subarray(0, this.n * 9)); this.f = f; this.b = new Uint8Array(f.buffer); this.sb = new Int8Array(f.buffer); } }
  growI(k) { if (this.ni + k > this.i.length) { const a = new Uint32Array(Math.max(this.i.length * 2, this.ni + k + 1024)); a.set(this.i.subarray(0, this.ni)); this.i = a; } }
}

// G: 現在の変換・材質・色のもとで頂点を積むビルダー
export class Geo {
  constructor() { this.m = ident(); this.st = []; this.mat = M.plaster; this.c = [1, 1, 1]; this.ao = 1; this.p1 = 0; this.p2 = 0; this.p3 = 0; this.buf = new Buf(); this.flip = false; this.uvs = 1; }
  to(b) { const o = this.buf; this.buf = b; return o; }
  set(mat, c, p1 = 0) { this.mat = typeof mat === 'string' ? M[mat] : mat; if (c !== undefined) this.c = hex(c); this.p1 = p1; this.p2 = 0; return this; }
  color(c) { this.c = hex(c); return this; }
  push(m) { this.st.push([this.m, this.flip]); if (m) this.mult(m); return this; }
  pop() { [this.m, this.flip] = this.st.pop(); return this; }
  mult(m) { this.m = mmul(this.m, m); const a = this.m; const d = a[0] * (a[5] * a[10] - a[6] * a[9]) - a[4] * (a[1] * a[10] - a[2] * a[9]) + a[8] * (a[1] * a[6] - a[2] * a[5]); this.flip = d < 0; return this; }
  at(x, y, z, ry = 0, f) { this.push(ry ? mmul(T(x, y, z), RY(ry)) : T(x, y, z)); f && f(this); f && this.pop(); return this; }
  // 頂点（ローカル座標）
  v(x, y, z, nx, ny, nz, tx, ty, tz, u, v, ao = this.ao, c = this.c) {
    const B = this.buf, m = this.m; B.growV(1); const i = B.n++, o = i * 9, F = B.f;
    const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
    F[o] = X; F[o + 1] = Y; F[o + 2] = Z;
    const L = B.lo, H = B.hi; if (X < L[0]) L[0] = X; if (Y < L[1]) L[1] = Y; if (Z < L[2]) L[2] = Z; if (X > H[0]) H[0] = X; if (Y > H[1]) H[1] = Y; if (Z > H[2]) H[2] = Z;
    let a = m[0] * nx + m[4] * ny + m[8] * nz, b = m[1] * nx + m[5] * ny + m[9] * nz, d = m[2] * nx + m[6] * ny + m[10] * nz, l = Math.hypot(a, b, d); if (!(l > 1e-9)) { a = d = 0; b = l = 1; } l = 127 / l; const S = B.sb, q = o * 4; // つぶれた面でも法線をゼロにしない
    S[q + 12] = a * l; S[q + 13] = b * l; S[q + 14] = d * l; S[q + 15] = 0;
    a = m[0] * tx + m[4] * ty + m[8] * tz; b = m[1] * tx + m[5] * ty + m[9] * tz; d = m[2] * tx + m[6] * ty + m[10] * tz; l = Math.hypot(a, b, d); if (!(l > 1e-9)) { b = d = 0; a = l = 1; } l = 127 / l;
    S[q + 16] = a * l; S[q + 17] = b * l; S[q + 18] = d * l; S[q + 19] = this.flip ? -127 : 127;
    F[o + 5] = u * this.uvs; F[o + 6] = v * this.uvs; const U = B.b;
    U[q + 28] = clamp(c[0]) * 255; U[q + 29] = clamp(c[1]) * 255; U[q + 30] = clamp(c[2]) * 255; U[q + 31] = clamp(ao) * 255;
    U[q + 32] = this.mat; U[q + 33] = this.p1; U[q + 34] = this.p2; U[q + 35] = this.p3; return i;
  }
  t(a, b, c) { const B = this.buf; B.growI(3); if (this.flip) { B.i[B.ni++] = a; B.i[B.ni++] = c; B.i[B.ni++] = b; } else { B.i[B.ni++] = a; B.i[B.ni++] = b; B.i[B.ni++] = c; } }
  // 四角形 a,b,c,d（反時計回り）。UV は a→b を u、a→d を v とした実寸
  quad(a, b, c, d, o = {}) {
    let e = sub(b, a), n0 = cross(e, sub(c, a)); if (len(n0) < 1e-9) n0 = cross(sub(c, a), sub(d, a)); if (len(e) < 1e-6) e = sub(c, d); const n = o.n || (len(n0) > 0 ? norm(n0) : [0, 1, 0]), t = len(e) > 0 ? norm(e) : [1, 0, 0], bt = cross(n, t);
    const uv = p => { const q = sub(p, a); return [dot(q, t) + (o.u || 0), dot(q, bt) + (o.v || 0)]; };
    const U = (o.uv || [uv(a), uv(b), uv(c), uv(d)]).map(q => o.sw ? [q[1], q[0]] : q), A = o.ao || [], tt = o.uv ? norm(sub(b, a)) : t;
    const i = [a, b, c, d].map((p, k) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], tt[0], tt[1], tt[2], U[k][0], U[k][1], A[k] === undefined ? this.ao : A[k]));
    this.t(i[0], i[1], i[2]); this.t(i[0], i[2], i[3]); return this;
  }
  tri3(a, b, c) { const n = norm(cross(sub(b, a), sub(c, a))), t = norm(sub(b, a)), bt = cross(n, t); const i = [a, b, c].map(p => { const q = sub(p, a); return this.v(p[0], p[1], p[2], ...n, ...t, dot(q, t), dot(q, bt)); }); this.t(...i); return this; }
  // 直方体。o.skip に面(xXyYzZ)、o.b に面取り幅
  box(x0, y0, z0, x1, y1, z1, o = {}) {
    const sk = o.skip || '', b = o.b || 0; if (b) return this.bbox(x0, y0, z0, x1, y1, z1, b, sk);
    const u = o.u || 0, X = x1 - x0, Y = y1 - y0, Z = z1 - z0, W = this.mat === M.timber, sx = W && X > Y && X >= Z, sz = W && Z > Y && Z > X;
    if (!sk.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], { u: x0 + u, v: y0, sw: sx });
    if (!sk.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], { u: -x1 + u, v: y0, sw: sx });
    if (!sk.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], { u: -z1 + u, v: y0, sw: sz });
    if (!sk.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], { u: z0 + u, v: y0, sw: sz });
    if (!sk.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], { u: x0 + u, v: -z1, sw: sx });
    if (!sk.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], { u: x0 + u, v: z0, sw: sx });
    return this;
  }
  bbox(x0, y0, z0, x1, y1, z1, b, sk = '') { if (DET.bevel && Math.max(x1 - x0, y1 - y0, z1 - z0) < DET.bevel) return this.box(x0, y0, z0, x1, y1, z1, { skip: sk }); // 面取りつき（上と縦の稜線）。滑らかな法線で角が光を拾う
    const by = sk.includes('y') ? 0 : b, P = [[x0 + b, z1], [x1 - b, z1], [x1, z1 - b], [x1, z0 + b], [x1 - b, z0], [x0 + b, z0], [x0, z0 + b], [x0, z1 - b]], N = [[0, 1], [0, 1], [1, 0], [1, 0], [0, -1], [0, -1], [-1, 0], [-1, 0]];
    let u = 0; const lo = y0 + by, hi = y1 - b, DX = x1 - x0, DY = y1 - y0, DZ = z1 - z0, W = this.mat === M.timber, sx = W && DX > DY && DX >= DZ, sz = W && DZ > DY && DZ > DX;
    for (let i = 0; i < 8; i++) {
      const p = P[i], q = P[(i + 1) % 8], n = N[i], m = N[(i + 1) % 8], L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / (L || 1), 0, (q[1] - p[1]) / (L || 1)];
      const sw = Math.abs(t[0]) > .7 ? sx : sz, U = (a, b) => sw ? [b, a] : [a, b]; const a = this.v(p[0], lo, p[1], n[0], 0, n[1], ...t, ...U(u, lo)), c = this.v(q[0], lo, q[1], m[0], 0, m[1], ...t, ...U(u + L, lo)), d = this.v(q[0], hi, q[1], m[0], 0, m[1], ...t, ...U(u + L, hi)), e = this.v(p[0], hi, p[1], n[0], 0, n[1], ...t, ...U(u, hi));
      this.t(a, c, d); this.t(a, d, e);
      const ins = (pp, nn) => [pp[0] - nn[0] * b, pp[1] - nn[1] * b];
      const pi = ins(p, n), qi = ins(q, m), f = this.v(qi[0], y1, qi[1], 0, 1, 0, ...t, ...U(u + L, y1)), g = this.v(pi[0], y1, pi[1], 0, 1, 0, ...t, ...U(u, y1)); this.t(e, d, f); this.t(e, f, g); u += L;
    }
    this.quad([x0 + b, y1, z1 - b], [x1 - b, y1, z1 - b], [x1 - b, y1, z0 + b], [x0 + b, y1, z0 + b], { u: x0, v: -z1, sw: sx });
    if (!sk.includes('y')) this.quad([x0 + b, y0, z0 + b], [x1 - b, y0, z0 + b], [x1 - b, y0, z1 - b], [x0 + b, y0, z1 - b]);
    return this;
  }
  // 回転体。prof: [[r,y],...] 下から上。角で法線を分けるときは同じ点を2回書く
  lathe(prof, seg = 16, o = {}) {
    if (!o.wave) seg = sg(seg, 8);
    const n = prof.length, a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, rows = []; let vv = 0;
    const ns = prof.map((p, i) => { let a = prof[i - 1], b = prof[i + 1]; if (a && a[0] === p[0] && a[1] === p[1]) a = null; if (b && b[0] === p[0] && b[1] === p[1]) b = null; const q = a || p, r = b || p; let d = [r[0] - q[0], r[1] - q[1]], l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; });
    const rm = o.uw || Math.max(...prof.map(p => p[0])), w = o.wave;
    for (let i = 0; i < n; i++) {
      if (i) vv += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); const row = [];
      for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, s = Math.sin(a), c = Math.cos(a), r = prof[i][0] * (w ? 1 + w[1] * Math.cos(a * w[0]) : 1); row.push(this.v(s * r, prof[i][1], c * r, s * ns[i][0], ns[i][1], c * ns[i][0], c, 0, -s, a * rm, o.v0 === undefined ? vv : o.v0 + vv)); }
      rows.push(row);
    }
    for (let i = 0; i < n - 1; i++) { if (prof[i][0] === prof[i + 1][0] && prof[i][1] === prof[i + 1][1]) continue; for (let k = 0; k < seg; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k + 1], d = rows[i + 1][k]; if (prof[i][0] > 1e-5) this.t(a, b, c); if (prof[i + 1][0] > 1e-5) this.t(a, c, d); } }
    return this;
  }
  cyl(r, y0, y1, seg = 12, r1 = r, cap = 3) { const p = []; if (cap & 1) p.push([0, y0], [r, y0], [r, y0]); else p.push([r, y0]); if (cap & 2) p.push([r1, y1], [r1, y1], [0, y1]); else p.push([r1, y1]); return this.lathe(p, seg); }
  // 角柱（n角形）。面ごとに平らな法線
  prism(n, r0, y0, r1, y1, o = {}) {
    const a0 = o.rot === undefined ? PI / n : o.rot;
    for (let k = 0; k < n; k++) { const a = a0 + k * TAU / n, b = a + TAU / n, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)]; const w = 2 * r0 * Math.sin(PI / n); if (r1 < 1e-4) this.quadT([A[0] * r0, y0, A[1] * r0], [B[0] * r0, y0, B[1] * r0], [0, y1, 0]); else this.quad([A[0] * r0, y0, A[1] * r0], [B[0] * r0, y0, B[1] * r0], [B[0] * r1, y1, B[1] * r1], [A[0] * r1, y1, A[1] * r1], { u: k * w, v: y0 }); }
    if (o.top) { const P = []; for (let k = 0; k < n; k++) { const a = a0 + k * TAU / n; P.push([Math.sin(a) * r1, y1, Math.cos(a) * r1]); } this.fan(P); }
    return this;
  }
  quadT(a, b, c) { return this.tri3(a, b, c); }
  fan(P, up = 1) { const n = [0, up, 0], i0 = P.map(p => this.v(p[0], p[1], p[2], 0, up, 0, 1, 0, 0, p[0], -p[2])); for (let k = 1; k < P.length - 1; k++) up > 0 ? this.t(i0[0], i0[k], i0[k + 1]) : this.t(i0[0], i0[k + 1], i0[k]); return this; }
  // 断面 prof [[外向き,上],...] を平面パス P [[x,z],...] に沿って押し出す（蛇腹・縁石・手すり）
  mould(prof, P, y = 0, closed = false, o = {}) {
    const n = P.length, dirs = [], N = closed ? n : n - 1; for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; dirs.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]); }
    // 進行方向の右側を外とする
    const out = d => [-d[1], d[0]]; const sgn = o.side || 1;
    const mit = i => { const d0 = closed ? dirs[(i - 1 + N) % N] : dirs[Math.max(0, i - 1)], d1 = closed ? dirs[i % N] : dirs[Math.min(N - 1, i)], a = out(d0), b = out(d1), m = [a[0] + b[0], a[1] + b[1]], l2 = (m[0] * m[0] + m[1] * m[1]) / 2 || 1; return [m[0] / l2 * sgn, m[1] / l2 * sgn]; };
    let u = 0; const sm = o.smooth;
    const pl = [0]; for (let j = 1; j < prof.length; j++) pl[j] = pl[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]);
    for (let i = 0; i < N; i++) {
      const a = P[i], b = P[(i + 1) % n], ma = mit(i), mb = mit(closed ? (i + 1) % n : i + 1), d = dirs[i], ou = out(d).map(x => x * sgn);
      for (let j = 0; j < prof.length - 1; j++) {
        const p = prof[j], q = prof[j + 1], e = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...e); if (l < 1e-5) continue;
        // 断面を下から上へ外回りに並べたとき外向きになる法線
        const nn = [e[1] / l, -e[0] / l]; const nA = sm ? null : null;
        const nv = [ou[0] * nn[0], nn[1], ou[1] * nn[0]], A = [a[0] + ma[0] * p[0], y + p[1], a[1] + ma[1] * p[0]], B = [b[0] + mb[0] * p[0], y + p[1], b[1] + mb[1] * p[0]], C = [b[0] + mb[0] * q[0], y + q[1], b[1] + mb[1] * q[0]], D = [a[0] + ma[0] * q[0], y + q[1], a[1] + ma[1] * q[0]], t = [d[0], 0, d[1]];
        const f = (X, uu, vv) => this.v(...X, ...nv, ...t, uu, vv); const i0 = f(A, u, pl[j]), i1 = f(B, u + d[2], pl[j]), i2 = f(C, u + d[2], pl[j + 1]), i3 = f(D, u, pl[j + 1]);
        if (sgn > 0) { this.t(i0, i2, i1); this.t(i0, i3, i2); } else { this.t(i0, i1, i2); this.t(i0, i2, i3); }
      }
      u += d[2];
    }
    return this;
  }
  // 三次元パスに沿う丸管
  tube(P, r, seg = 6, closed = false, o = {}) {
    seg = sg(seg, 4);
    const n = P.length; let up = null, rows = [], u = 0; const vy = o.vy || this.mat === M.timber; const rad = typeof r === 'function' ? r : () => r;
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const p = P[i % n], a = closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)], b = closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)], d = norm(sub(b, a));
      if (!up) { up = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; } let x = norm(cross(up, d)); up = cross(d, x); const row = [], R = rad(i / (n - 1), i);
      if (i) u += len(sub(p, P[(i - 1) % n]));
      for (let k = 0; k <= seg; k++) { const t = k / seg * TAU, c = Math.cos(t), s = Math.sin(t), nn = [x[0] * c + up[0] * s, x[1] * c + up[1] * s, x[2] * c + up[2] * s]; row.push(this.v(p[0] + nn[0] * R, p[1] + nn[1] * R, p[2] + nn[2] * R, ...nn, ...d, vy ? k / seg * TAU * R : u, vy ? u : k / seg * TAU * R)); }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < seg; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k + 1], d = rows[i + 1][k]; this.t(a, b, c); this.t(a, c, d); }
    return this;
  }
  rod(a, b, r, seg = 6) { return this.tube([a, b], r, seg); }
  // 角材
  beam(a, b, w, h = w, up = [0, 1, 0]) {
    const d = norm(sub(b, a)); if (Math.abs(dot(d, up)) > .98) up = [1, 0, 0]; const x = norm(cross(up, d)), y = cross(d, x), L = len(sub(b, a)); const m = new Float32Array([...x, 0, ...y, 0, ...d, 0, ...a, 1]);
    this.push(m).box(-w / 2, -h / 2, 0, w / 2, h / 2, L); return this.pop();
  }
  sphere(r, seg = 12, rings = 8, y = 0, sy = 1) { rings = sg(rings, 5); const p = []; for (let i = 0; i <= rings; i++) { const a = -PI / 2 + PI * i / rings; p.push([Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r * sy]); } p[0][0] = 0; p[rings][0] = 0; return this.lathe(p, seg); }
  // 平らな多角形（xz、時計まわり不問）を上向きに三角形分割
  poly(P, y = 0, o = {}) {
    P = P.slice(); let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } if (A > 0) P.reverse();
    const yf = typeof y === 'function' ? y : () => y, up = o.down ? -1 : 1, id = P.map(p => this.v(p[0], yf(p[0], p[1]), p[1], 0, up, 0, 1, 0, 0, p[0], -p[1])), I = P.map((_, i) => i);
    const ar = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let g = 0;
    while (I.length > 3 && g++ < 4000) { let ok = false; for (let k = 0; k < I.length; k++) { const a = I[(k + I.length - 1) % I.length], b = I[k], c = I[(k + 1) % I.length]; if (ar(P[a], P[b], P[c]) >= -1e-9) continue; let inside = false; for (const j of I) { if (j === a || j === b || j === c) continue; const p = P[j]; if (ar(P[a], P[b], p) <= 0 && ar(P[b], P[c], p) <= 0 && ar(P[c], P[a], p) <= 0) { inside = true; break; } } if (inside) continue; up > 0 ? this.t(id[a], id[b], id[c]) : this.t(id[a], id[c], id[b]); I.splice(k, 1); ok = true; break; } if (!ok) break; }
    if (I.length === 3) up > 0 ? this.t(id[I[0]], id[I[1]], id[I[2]]) : this.t(id[I[0]], id[I[2]], id[I[1]]); return this;
  }
  // 三角形メッシュ（位置・法線つき）をそのまま積む
  raw(pos, nrm, idx, o = {}) { const b = this.buf.n; for (let i = 0; i < pos.length; i += 3) { const n = [nrm[i], nrm[i + 1], nrm[i + 2]], t = Math.abs(n[1]) > .8 ? [1, 0, 0] : norm([n[2], 0, -n[0]]); const uv = o.uv ? o.uv(pos[i], pos[i + 1], pos[i + 2], n) : Math.abs(n[1]) > .8 ? [pos[i], -pos[i + 2]] : [pos[i] * t[0] + pos[i + 2] * t[2], pos[i + 1]]; if (o.c) this.c = o.c(pos[i], pos[i + 1], pos[i + 2], n, i / 3); this.v(pos[i], pos[i + 1], pos[i + 2], ...n, ...t, uv[0], uv[1], o.ao ? o.ao(pos[i], pos[i + 1], pos[i + 2], n) : 1); } for (let i = 0; i < idx.length; i += 3) this.t(b + idx[i], b + idx[i + 1], b + idx[i + 2]); return this; }
}

export const arc = (cx, cz, r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]); } return o; };
export const rectP = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export { hex };

// SDF を表面ネット法で三角形化（人体・馬・岩など有機的な形）
export function surfaceNet(sdf, lo, hi, cell, opt = {}) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, D = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  const at = (x, y, z) => x + nx * (y + ny * z); const bk = opt.block; if (bk) { const hd = cell * bk * .87 + cell; for (let z = 0; z < nz; z += bk) for (let y = 0; y < ny; y += bk) for (let x = 0; x < nx; x += bk) { const d = sdf(lo[0] + (x + (bk - 1) / 2) * cell, lo[1] + (y + (bk - 1) / 2) * cell, lo[2] + (z + (bk - 1) / 2) * cell), far = Math.abs(d) > hd * 1.35; for (let c = z; c < Math.min(nz, z + bk); c++) for (let b = y; b < Math.min(ny, y + bk); b++) for (let a = x; a < Math.min(nx, x + bk); a++) D[at(a, b, c)] = far ? d : sdf(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell); } } else for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) D[at(x, y, z)] = sdf(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  const pos = [], nrm = [], idx = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0; const c = []; for (let k = 0; k < 8; k++) { const d = D[at(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]; c.push(d); if (d < 0) m |= 1 << k; } if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of E) { if ((m >> a & 1) === (m >> b & 1)) continue; const t = c[a] / (c[a] - c[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    const X = lo[0] + (x + sx / n) * cell, Y = lo[1] + (y + sy / n) * cell, Z = lo[2] + (z + sz / n) * cell, e = cell * (opt.eps || .5);
    const g = norm([sdf(X + e, Y, Z) - sdf(X - e, Y, Z), sdf(X, Y + e, Z) - sdf(X, Y - e, Z), sdf(X, Y, Z + e) - sdf(X, Y, Z - e)]); id[at(x, y, z)] = pos.length / 3; pos.push(X, Y, Z); nrm.push(...g);
  }
  const q = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = D[at(x, y, z)] < 0;
    if (s !== D[at(x + 1, y, z)] < 0) q(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], s);
    if (s !== D[at(x, y + 1, z)] < 0) q(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], s);
    if (s !== D[at(x, y, z + 1)] < 0) q(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], s);
  }
  return { pos, nrm, idx };
}

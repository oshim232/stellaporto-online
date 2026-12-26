// 霧嶺トロッコの造形：岩山をくりぬく坑道と空洞、線路、支柱、車両。通り道は coaster-path.js
import { surfaceNet, DET } from './mesh.js';
import { star } from './arch.js';
import { COL } from './props.js';
import { smin, smax, ell } from './sdf.js';
import { course } from './coaster-path.js';
import { PI, TAU, T, S, RX, RY, RZ, mmul, chain, basis, norm, cross, sub, add, mul, dot, len, mix, clamp, smooth, rng, fbm3, noise3 } from './math.js';
const C = COL, WOOD = [.56, .42, .3], RAIL = [.46, .28, .2], GOLD = [1, .92, .72];
const lite = () => DET.seg < .7; // 携帯向けの軽い造形か
const horiz = v => { const l = Math.hypot(v[0], v[2]) || 1; return [v[0] / l, 0, v[2] / l]; };

// ============ 岩山のかたち ============
// 坑道の外では、線路のまわりの岩を低くする。点は 6m のます目に分けておき、近くだけを調べる
let open = null; const key = (x, z) => Math.floor(x / 6) * 1000 + Math.floor(z / 6);
function openCut() { if (open) return open; const c = course(); open = new Map(); const fall = c.tuns.find(t => t.n === 'fall'); for (let d = 0; d < c.L; d += 1.5) { if (c.inTun(d) || (d > fall.b && d < fall.b + 4.5)) continue; /* 滝のうらの崖は、切り立ったまま残す */ const p = c.fr(d).p; if (p[0] < -200 || p[0] > -76 || p[2] < -172 || p[2] > -46) continue; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(p[0] + i * 6, p[2] + j * 6); if (!open.has(k)) open.set(k, []); open.get(k).push(p); } } return open; }
export function cutRock(x, z, h) { const L = openCut().get(key(x, z)); if (L) for (const p of L) { const d = Math.hypot(x - p[0], z - p[2]); if (d < 5.5 && h > p[1] - 1.4) h = mix(h, Math.min(h, p[1] - 1.4), smooth(5.5, 2.7, d)); } return h; }

// ============ 坑道と空洞（内側が負の距離関数）============
const HALL = { c: [-140, 10.8, -114.5], r: [13.5, 8.8, 12.5], y: 5.5 }, CELL = .8; // y: 空洞の床
let hole = null;
export function cave() {
  if (hole) return hole; const c = course(), lo = [1e9, -.6, 1e9], hi = [-1e9, 1, -1e9], P = []; for (const t of c.tuns) for (let d = t.a - .5; d <= t.b + .5; d += .8) { const f = c.fr(d), e = Math.min(d - t.a, t.b - d), q = add(f.p, [f.up[0] * 1.2, 1.2, f.up[2] * 1.2]), r = 2.85 + .35 * smooth(4, 0, e); P.push([q, r, f.p[1] - .68]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k] - r - 1.6); hi[k] = Math.max(hi[k], q[k] + r + 1.6); } } for (const k of [0, 2]) { lo[k] = Math.min(lo[k], HALL.c[k] - HALL.r[k] - 1.6); hi[k] = Math.max(hi[k], HALL.c[k] + HALL.r[k] + 1.6); } lo[1] = Math.max(.2, lo[1]); hi[1] = Math.max(hi[1], HALL.c[1] + HALL.r[1] + 1.6);
  const N = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / CELL) + 1), [nx, ny, nz] = N, E = new Float32Array(nx * ny * nz).fill(6), F = new Float32Array(nx * ny * nz).fill(-99); // E: 通り道までの距離, F: そこの床の高さ
  for (const [q, r, fy] of P) { const m = r + 5, a = [0, 1, 2].map(k => Math.max(0, Math.ceil((q[k] - m - lo[k]) / CELL))), b = [0, 1, 2].map(k => Math.min(N[k] - 1, Math.floor((q[k] + m - lo[k]) / CELL))); for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) { const e = Math.hypot(lo[0] + x * CELL - q[0], lo[1] + y * CELL - q[1], lo[2] + z * CELL - q[2]) - r, k = x + nx * (y + ny * z); if (e < E[k]) { E[k] = e; F[k] = fy; } } }
  for (let k = 0; k < E.length; k++) if (F[k] > -90) { const y = lo[1] + (Math.floor(k / nx) % ny) * CELL; E[k] = smax(E[k], F[k] - y, .5); }
  const tri = (x, y, z) => { x = (x - lo[0]) / CELL; y = (y - lo[1]) / CELL; z = (z - lo[2]) / CELL; if (x < 0 || y < 0 || z < 0 || x >= nx - 1 || y >= ny - 1 || z >= nz - 1) return 6; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, o = i + nx * (j + ny * k), g = q => mix(mix(E[q], E[q + 1], u), mix(E[q + nx], E[q + nx + 1], u), v); return mix(g(o), g(o + nx * ny), w); };
  const f = (x, y, z) => { let d = tri(x, y, z); if (d > 3.5 && ell(x, y, z, HALL.c, HALL.r) > 3.5) return d; const big = ell(x, y, z, HALL.c, HALL.r); d = smin(d, smax(big, HALL.y - y, .8), 1.4); const w = .75 + 1.1 * smooth(3, -2, big); return d + (fbm3(x * .3, y * .3, z * .3, 3) - .5) * w * smooth(-.2, 1.8, y - HALL.y * (big < 1 ? 1 : 0)); };
  return hole = { f, lo, hi, floor(p, max = 14) { let y = p[1] - .7; for (; y > p[1] - max; y -= .2) if (f(p[0], y, p[2]) > 0) return y; return null; } };
}
// 三角形を、f が正の側だけ残して切る。頂点は [x, y, z, 引き継ぐ値…]。far: f が距離として使えるとき、遠い面を割らずに通す
export function clip(A, B, D, f, out, far, n = 0) {
  const a = f(A[0], A[1], A[2]), b = f(B[0], B[1], B[2]), d = f(D[0], D[1], D[2]), ab = len(sub(A, B)), bd = len(sub(B, D)), da = len(sub(D, A)), L = Math.max(ab, bd, da); if (far ? Math.min(a, b, d) > L : a > 0 && b > 0 && d > 0 && L < 1.2) return out(A, B, D); if (far ? Math.max(a, b, d) < -L : a <= 0 && b <= 0 && d <= 0 && L < 1.2) return;
  const lerp = (P, Q, t) => P.map((v, i) => mix(v, Q[i], t)); if (L > (lite() ? .95 : .62) && n < 9) { const [P, Q, R] = L === ab ? [A, B, D] : L === bd ? [B, D, A] : [D, A, B], M = lerp(P, Q, .5); clip(P, M, R, f, out, far, n + 1); clip(M, Q, R, f, out, far, n + 1); return; }
  const V = [[A, a], [B, b], [D, d]], K = []; for (let i = 0; i < 3; i++) { const [p, u] = V[i], [q, v] = V[(i + 1) % 3]; if (u > 0) K.push(p); if (u > 0 !== v > 0) K.push(lerp(p, q, u / (u - v))); } for (let i = 1; i < K.length - 1; i++) out(K[0], K[i], K[i + 1]);
}
// 坑道の内側の岩肌。surf(x, z): 岩山の表面の高さ。表面より外へ出る所は切り落とす
export function lining(W, surf) {
  const g = W.g, h = cave(), { f, lo, hi } = h; W.use('cave', 150); inner(W, () => { const m = surfaceNet(f, lo, hi, DET.seg < .55 ? 1.25 : DET.seg < 1 ? 1.05 : .85, { block: 4 }), Q = []; for (let i = 0; i < m.pos.length; i += 3) Q.push([m.pos[i], m.pos[i + 1], m.pos[i + 2], m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]]);
  const id = new Map(), put = p => { let k = id.get(p); if (k === undefined) { const n = norm([-p[3], -p[4], -p[5]]), up = Math.abs(n[1]) > .75, t = up ? [1, 0, 0] : norm([n[2], 0, -n[0]]), q = .5 + .5 * noise3(p[0] * .4, p[1] * .6, p[2] * .4), dk = n[1] > .7 ? .72 : 1; k = g.v(p[0], p[1], p[2], ...n, ...t, up ? p[0] : p[0] * t[0] + p[2] * t[2], up ? -p[2] : p[1], 1, [mix(.62, .84, q) * dk, mix(.56, .74, q) * dk, mix(.6, .78, q) * dk]); id.set(p, k); } return k; };
  g.set('rock', [1, 1, 1]); const side = (x, y, z) => { const e = surf(x, z) - y; return e < 1.6 && f(x, y + 1, z) < -.25 ? e - 1.2 : e + .45; }; // 床は、岩にかぶさっている所だけ残す
  for (let i = 0; i < m.idx.length; i += 3) clip(Q[m.idx[i]], Q[m.idx[i + 1]], Q[m.idx[i + 2]], side, (a, b, c) => g.t(put(a), put(c), put(b)), false); });
}
// 山の中身：遠くからは見えないので細部の層へ。細部を省く設定でも、これだけは造る
const inner = (W, f) => W.skip ? f() : W.detail(f);

// ============ 線路・支柱・車両 ============
// o: { H(x, z) 地面や岩の高さ, surf 岩の表面の高さ, DK 乗り場の高さ, wet(x, z) 池の中か }
export function buildCoaster(W, o) {
  const g = W.g, K = course(), { L, fr } = K, R = rng(31), hd = cave(), lt = lite(); W.coaster = K.tk; W.cfr = fr; W.course = K;
  const at = (f, a, b) => [f.p[0] + f.x[0] * a + f.up[0] * b, f.p[1] + f.x[1] * a + f.up[1] * b, f.p[2] + f.x[2] * a + f.up[2] * b];
  // 枕木と受け金具は使い回し、レールと背骨の管だけを通しで造る
  W.proto('ctie', lt ? .66 : .8, lt ? 75 : 110, [{ op: g => { g.set('timber', [.5, .36, .26]); g.box(-.66, -.135, -.08, .66, -.045, .08, { skip: 'y' }); g.set('iron', [.42, .26, .2]); for (const s of [-1, 1]) g.beam([s * .5, -.06, 0], [0, -.46, 0], .045, .045, [0, 0, 1]); } }]);
  const nt = Math.round(L / .92); for (let i = 0; i < nt; i++) { const f = fr((i + .5) / nt * L); W.putM('ctie', basis(f.x, f.up, f.z, f.p)); }
  const SEC = lt ? 6 : 12, sec = i => { W.use('track' + i, 120); }, n = Math.round(L / (lt ? 1.25 : .95)); for (let q = 0; q < SEC; q++) { sec(q); const a = Math.round(n * q / SEC), b = Math.round(n * (q + 1) / SEC), P = [[], [], []]; for (let i = a; i <= b; i++) { const f = fr(i / n * L); P[0].push(at(f, -.52, 0)); P[1].push(at(f, .52, 0)); P[2].push(at(f, 0, -.48)); } g.set('iron', RAIL); g.tube(P[0], .055, 5); g.tube(P[1], .055, 5); g.tube(P[2], .12, 6); }
  // 巻き上げ：まん中の歯止めと、点検の歩み板
  W.use('clift', 110); for (const l of K.lifts) { const A = [], B = [], D = []; for (let d = l.a; d <= l.b - 3; d += 2) { const f = fr(d); A.push(at(f, 0, -.02)); const s = horiz(f.x), e = 1.16 + 1.3 * Math.max(0, f.up[0] * s[0] + f.up[2] * s[2]), q = [f.p[0] + s[0] * e, f.p[1] - .1, f.p[2] + s[2] * e]; B.push(q); D.push([q[0] + s[0] * .3, q[1] + 1, q[2] + s[2] * .3]); } g.set('iron', [.24, .22, .21]); g.tube(A, .05, 4); g.set('deck', [.7, .56, .44]); for (let i = 0; i < B.length - 1; i++) { const a = B[i], b = B[i + 1], s = horiz(cross([0, 1, 0], sub(b, a))), k = .32; g.quad([a[0] - s[0] * k, a[1], a[2] - s[2] * k], [a[0] + s[0] * k, a[1], a[2] + s[2] * k], [b[0] + s[0] * k, b[1], b[2] + s[2] * k], [b[0] - s[0] * k, b[1], b[2] - s[2] * k]); } g.set('timber', WOOD); g.tube(D, .035, 4); W.detail(() => { for (let i = 0; i < D.length; i++) g.beam([D[i][0], D[i][1] - 1.15, D[i][2]], D[i], .06, .06); }); W.bulbs(D.map(q => [q[0], q[1] + .12, q[2]]), 1.1, .13, [1, .8, .46], 2, .7); }
  supports(W, K, o, hd, fr); loopFrame(W, K, fr, at); mine(W, K, hd, o, R); cars(W, K, o.DK, fr); return K;
}

// 支柱：線路を受ける横木と、ハの字に開いた2本の脚。横木は、内がわへ傾いた車体に触れない高さまで下げる。
// 真下に別の線路が重なる所は、下の車両がくぐれる幅に脚を開き、何段かをまとめて受ける
function supports(W, K, o, hd, fr) {
  const g = W.g, { L, pos, tan, up, n: N, h: hs } = K, at = d => ((Math.round(d / hs) % N) + N) % N, lp = K.loops[0], DONE = [], SP = 7.6, NB = lite() ? 6 : 12, BENT = Array.from({ length: NB }, () => []);
  const list = []; for (let i = 0, m = Math.round(L / SP); i < m; i++) list.push((i + .5) / m * L); list.sort((a, b) => pos[at(b)][1] - pos[at(a)][1]);
  const bed = i => { const u = up[i], sp = add(pos[i], mul(u, -.48)); return { sp, y: Math.min(sp[1] - .24, pos[i][1] - .72 * Math.hypot(u[0], u[2]) - .28) }; }, body = i => add(pos[i], mul(up[i], 1.05)); // bed: 背骨と横木の高さ、body: 車体のまん中
  const plan = d => {
    const i = at(d), f = fr(d), { sp: p, y } = bed(i), s = horiz(f.x), t = horiz(f.z), inn = (K.inTun(d, -1.5) || hd.f(p[0], p[1] + 1.5, p[2]) < -.3) && o.surf(p[0], p[2]) > p[1] + 3; let gy; if (inn) { const q = hd.floor(p); if (q === null) return null; gy = () => q - .15; } else gy = (x, z) => o.wet(x, z) ? -1.7 : Math.min(o.H(x, z), y - .2); const g0 = gy(p[0], p[2]); if (y - g0 < .45) return { skip: 1 };
    // 下を通る別の線路を探す：重なって走るもの（stack）と、横切るもの（cr）
    const stack = [], cr = []; for (let j = 0; j < N; j += 2) { if (Math.min(Math.abs(j - i), N - Math.abs(j - i)) * hs < 12) continue; const q = body(j); if (q[1] > y - .2 || q[1] < g0 - .5) continue; const dx = q[0] - p[0], dz = q[2] - p[2]; if (dx * dx + dz * dz > 81) continue; const v = horiz(tan[j]), par = Math.abs(v[0] * t[0] + v[2] * t[2]), al = dx * t[0] + dz * t[2], la = dx * s[0] + dz * s[2]; if (Math.abs(al) < .7 && par > .86 && Math.abs(la) < 2.2) stack.push([pos[j][1], la, j]); else cr.push([al, la, j]); }
    const H = y - g0; let a = -.5, b = .5, ka, kb; if (stack.length) { a = Math.min(-.7, ...stack.map(q => q[1] - 1.55)); b = Math.max(.7, ...stack.map(q => q[1] + 1.55)); const far = (e, k) => { for (let t = 0; t < 16; t++) { const q = [p[0] + s[0] * e, p[2] + s[2] * e]; let ok = true; for (let j = 0; j < N && ok; j++) { const c = body(j); if (c[1] < y - .6 && c[1] > g0 - .5 && Math.min(Math.abs(j - i), N - Math.abs(j - i)) * hs > 12 && Math.hypot(c[0] - q[0], c[2] - q[1]) < 1.44) ok = false; } if (ok) break; e += k * .15; } return e; }; a = far(a, -1); b = far(b, 1); ka = a - H * .015; kb = b + H * .015; } else { const k = d < 27 || d > L - 26 ? .56 + Math.max(0, H - 2.4) * .06 : 1 + H * .085; ka = -k; kb = k; }
    for (const [al, la, j] of cr) if (Math.abs(al) < 1.8 && la > ka - 1.6 && la < kb + 1.6 && !stack.some(q => Math.abs(q[2] - j) < 24)) return null;
    return { p, y, s, a, b, ka, kb, gy, g0, H, d, stack, inn };
  };
  for (const d0 of list) { if (lp && d0 > lp.a - 4 && d0 < lp.b + 4) continue; const c = pos[at(d0)]; if (DONE.some(q => Math.hypot(q[0] - c[0], q[2] - c[2]) < 4 && Math.abs(q[1] - c[1]) < 1.6)) continue; let b = null; for (const e of [0, 1, -1, 2, -2, 3, -3, 3.8, -3.8]) { b = plan(d0 + e); if (b) break; } if (b && !b.skip) { DONE.push(pos[at(b.d)], ...b.stack.map(q => pos[q[2]])); BENT[Math.floor(((b.d + L) % L) / L * NB) % NB].push(b); } }
  BENT.forEach((B, i) => { if (B.length) { W.use('bent' + i, 95); B.forEach(bent); } });
  function bent({ p, y, s, a, b, ka, kb, gy, g0, H, d, stack, inn }) {
    const P = (e, yy) => [p[0] + s[0] * e, yy, p[2] + s[2] * e], foot = e => { const q = P(e, 0); return Math.min(gy(q[0], q[2]), g0 + 1.5) - .5; }, w = H > 16 ? .3 : .24, A = yy => mix(ka, a, clamp((yy - g0) / H)), B = yy => mix(kb, b, clamp((yy - g0) / H));
    g.set('timber', WOOD); g.beam(P(a - .22, y), P(b + .22, y), .22, .24); if (p[1] - y > .4) g.beam(P(0, y), p, .2, .2); g.beam(P(a, y - .05), P(ka, foot(ka)), w, w); g.beam(P(b, y - .05), P(kb, foot(kb)), w, w);
    const lev = []; { let l = 1e9; for (const [yy, , j] of stack.sort((q, r) => r[0] - q[0])) { if (l - yy < 2) continue; l = yy; const e = bed(j), Y = e.y, la = (e.sp[0] - p[0]) * s[0] + (e.sp[2] - p[2]) * s[2]; if (Y < g0 + .3) continue; g.beam(P(A(Y) - .2, Y), P(B(Y) + .2, Y), .24, .26); if (e.sp[1] - Y > .4) g.beam(P(la, Y), P(la, e.sp[1]), .2, .2); lev.push(Y); } }
    W.detail(() => { if (lev.length) { let hi = y; for (const l of [...lev, g0 - 1]) { const lo = l + 4; if (hi - lo > .9) { g.beam(P(A(lo), lo), P(mix(A(hi), B(hi), .3), hi), .12, .12); g.beam(P(B(lo), lo), P(mix(A(hi), B(hi), .7), hi), .12, .12); } hi = l; } return; } const nl = Math.floor(H / 3.2); for (let j = 1; j <= nl; j++) { const Y = mix(y, g0, j / (nl + 1)), Z = mix(y, g0, (j - 1) / (nl + 1)); g.beam(P(A(Y), Y), P(B(Y), Y), .16, .16); if (!lite()) g.beam(P(j & 1 ? A(Z) : B(Z), Z), P(j & 1 ? B(Y) : A(Y), Y), .1, .1); } });
    if (!inn && H > 1.4) for (const e of [A(g0 + 1), B(g0 + 1)]) W.round(p[0] + s[0] * e, p[2] + s[2] * e, .3, g0 - .5, g0 + 2.4);
  }
}

// 1回転の所：両わきに組んだ木の塔から、外がわの背骨を支える
function loopFrame(W, K, fr, at) {
  const l = K.loops[0]; if (!l) return; const g = W.g, S0 = []; for (let d = l.a; d <= l.b; d += .5) S0.push(fr(d)); const X = S0.map(f => f.p[0]), Y = S0.map(f => f.p[1]), Z = S0.map(f => f.p[2]), xa = Math.min(...X) - 2.4, xb = Math.max(...X) + 2.4, yt = Math.max(...Y) + 2.3, zc = (Math.min(...Z) + Math.max(...Z)) / 2, zt = S0[Y.indexOf(Math.max(...Y))].p[2]; W.use('cloop', 130); g.set('timber', WOOD);
  const hz = (y, s) => zc + s * mix(5, 1.5, clamp(y / yt)), near = (x, y, side) => { let b = null, e0 = 1e9; for (const f of S0) { if (side * (f.p[0] - (xa + xb) / 2) < 3) continue; const e = Math.abs(f.p[1] - y); if (e < e0) { e0 = e; b = f; } } return b; };
  for (const [x, sd] of [[xa, -1], [xb, 1]]) { for (const s of [-1, 1]) { g.beam([x, -.5, hz(0, s)], [x, yt, hz(yt, s)], .34, .34); g.beam([x + sd * 3.4, -.5, hz(0, s)], [x, yt * .62, hz(yt * .62, s)], .24, .24); W.round(x, hz(1, s), .4, 0, 3); W.round(x + sd * 3.2, hz(1, s), .35, 0, 3); } const lv = [7.4, 10.6, 13.8, 17, yt]; for (const y of lv) if (y <= yt) g.beam([x, y, hz(y, -1) - .3], [x, y, hz(y, 1) + .3], .24, .26); W.detail(() => { for (let i = 0; i < lv.length - 1; i++) { const a = lv[i], b = Math.min(yt, lv[i + 1]); g.beam([x, a, hz(a, -1)], [x, b, hz(b, 1)], .13, .13); g.beam([x, a, hz(a, 1)], [x, b, hz(b, -1)], .13, .13); } });
    for (const y of [7.4, 10.6, 13.8, 17]) { const f = near(x, y, sd); if (!f) continue; const q = at(f, 0, -.58); g.beam([x, y, clamp(q[2], hz(y, -1), hz(y, 1))], q, .2, .2); W.detail(() => g.beam([x, y - 2.2, clamp(q[2], hz(y - 2.2, -1), hz(y - 2.2, 1))], q, .13, .13)); } }
  for (const s of [-1, 1]) { const z = hz(yt, s); g.beam([xa - .3, yt, z], [xb + .3, yt, z], .28, .32); g.beam([xa - .3, yt + 1.7, z], [xb + .3, yt + 1.7, z], .2, .24); const m = 8; for (let i = 0; i <= m; i++) { const a = mix(xa, xb, i / m); g.beam([a, yt, z], [a, yt + 1.7, z], .14, .14); if (i < m) W.detail(() => g.beam([a, i & 1 ? yt + 1.7 : yt, z], [mix(xa, xb, (i + 1) / m), i & 1 ? yt : yt + 1.7, z], .1, .1)); } }
  { const f = S0[Y.indexOf(Math.max(...Y))], q = at(f, 0, -.55); for (const s of [-1, 1]) for (const e of [-1.6, 1.6]) g.beam([q[0] + e, yt - .1, hz(yt, s)], q, .18, .18); for (const x of [xa, xb]) g.at(x, yt + 1.8, zt, PI / 2, () => { g.set('brass', GOLD); star(g, .9, .22, 8); g.set('timber', WOOD); }); }
  W.bulbs(S0.map(f => at(f, 0, -.72)), .85, .2, [1, .8, .45], 2, .6); for (const x of [xa, xb]) W.light(x, 5.4, zc, 12, [13, 9, 5]); W.light((xa + xb) / 2, yt - 3, zc + 2.5, 14, [14, 10, 5.6]);
}

// 坑道の中と入口：木の枠、ランタン、星の結晶。空洞のまん中には、山に落ちた大きな星
function mine(W, K, hd, o, R) {
  const g = W.g, { fr, tuns } = K, COLS = [[[.34, .78, 1], [9, 24, 34]], [[1, .78, .3], [32, 21, 7]], [[.72, .56, 1], [19, 13, 34]], [[1, .52, .72], [32, 13, 20]], [[.42, 1, .8], [10, 32, 23]]];
  W.proto('cry', 1.7, lite() ? 70 : 110, [{ d: 30, op: g => crystals(g, 9) }, { op: g => crystals(g, 5) }], .5); W.use('mine', 90);
  const clear = (q, r) => { for (let i = 0; i < K.n; i += 3) { const p = K.pos[i]; if (Math.hypot(p[0] - q[0], p[1] + 1 - q[1], p[2] - q[2]) < r) return false; } return true; };
  // 岩肌に結晶を生やす：中から外へ光線をのばし、岩に当たった所に置く
  const grow = (p, dir, s, c, lit) => { let t = 0; const q = p.slice(); for (let i = 0; i < 90; i++) { const d = -hd.f(...q); if (d < .04) break; const e = Math.max(.05, d * .6); t += e; if (t > 26) return null; for (let k = 0; k < 3; k++) q[k] += dir[k] * e; } if (o.surf(q[0], q[2]) < q[1] + 1.2 || !clear(q, 2.1 + s * .9)) return null; const e = .3, nn = norm([hd.f(q[0] - e, q[1], q[2]) - hd.f(q[0] + e, q[1], q[2]), hd.f(q[0], q[1] - e, q[2]) - hd.f(q[0], q[1] + e, q[2]), hd.f(q[0], q[1], q[2] - e) - hd.f(q[0], q[1], q[2] + e)]), x = norm(cross(Math.abs(nn[1]) > .9 ? [1, 0, 0] : [0, 1, 0], nn)), z = cross(x, nn), a = R.r(0, TAU), m = mmul(basis(x, nn, z, add(q, mul(nn, -.15 * s))), mmul(RY(a), S(s))); W.putM('cry', m, c[0], s); if (lit) W.light(...add(q, mul(nn, .9 * s)), lit, c[1], { day: 1 }); return q; };
  for (const t of tuns) for (let d = t.a + 5, i = 0; d < t.b - 4; d += 4.6, i++) { const f = fr(d), c = COLS[(i + t.n.length) % 5], a = (i & 1 ? 1 : -1) * R.r(.5, 1.25); grow(add(f.p, [0, 1.3, 0]), norm(add(mul(f.x, Math.sin(a) * 1.2), [0, R.r(-.5, .7), 0])), R.r(.5, .95), c, i % 2 ? 0 : 7.5); }
  // 空洞
  const H = [-140, 9.5, -114.5]; let k = 0; for (let i = 0; i < 46; i++) { const a = i * 2.39996, y = mix(-.75, .7, ((i * 7) % 46) / 46), r = Math.sqrt(1 - y * y), c = COLS[(i * 3 + (i >> 2)) % 5]; if (grow(H, [Math.cos(a) * r, y, Math.sin(a) * r], y < -.2 ? R.r(1.2, 2.5) : R.r(.7, 1.6), c, k % 4 === 0 ? 11 : 0)) k++; }
  { const p = [-137.6, 0, -119.4], y = hd.floor([p[0], 12, p[2]], 16) || 5.4; W.heart = [p[0], y + 5.2, p[2]]; for (const [a, r, tl, s, c] of [[0, 0, 0, 2.5, 0], [.4, .9, .42, 2, 2], [1.7, 1, .5, 1.8, 0], [2.9, 1, .46, 2.1, 3], [4.1, .9, .5, 1.9, 4], [5.3, 1, .44, 2, 1]]) W.putM('cry', chain(T(p[0] + Math.sin(a) * r, y - .3, p[2] + Math.cos(a) * r), RY(a), RX(tl), S(s)), COLS[c][0], s);
    W.proto('heart', 2.7, 110, [{ op: g => bigStar(g, 2.3, .95) }], 0); W.addDyn('heart', t => chain(T(W.heart[0], W.heart[1] + .14 * Math.sin(t * 1.1), W.heart[2]), RY(t * .4), RZ(.1 * Math.sin(t * .7)))); W.light(...W.heart, 19, [84, 58, 24], { day: 1 }); }
  // 木の枠とランタン。lamp: 0 なし、1 右、2 両わき
  const timber = (w, h, r, lamp) => ({ op: g => { g.set('timber', [.52, .38, .27]); for (const s of [-1, 1]) { g.beam([s * (w + .22), -1.5, 0], [s * w, h, 0], r, r); g.beam([s * w, h - .85, 0], [s * (w - .8), h, 0], r * .6, r * .6); } g.beam([-w - .5, h + r * .3, 0], [w + .5, h + r * .3, 0], r, r * 1.15); for (const s of lamp === 2 ? [-1, 1] : lamp ? [1] : []) { const x = s * (w - .34), y = h - .72; g.set('iron', [.2, .18, .17]); g.rod([x, y + .22, 0], [x, h, 0], .02, 4); g.set('glow', [1, .74, .36], 108, 1); g.p3 = 1; g.at(x, y, 0, 0, () => { g.prism(6, .11, -.16, .13, .14); g.prism(6, .13, .14, .03, .24); }); g.p3 = 0; } } }), far = lite() ? 70 : 100;
  W.proto('mset', 4, far, [timber(2.05, 3.35, .2, 1)], 1); W.proto('mgate', 4.4, 240, [{ op: g => { timber(2.4, 3.72, .34, 2).op(g); g.push(T(0, 0, 1.1)); timber(2.5, 3.82, .34, 0).op(g); g.pop(); g.set('timber', [.48, .34, .24]); for (let i = 0; i < 9; i++) { const u = -2.7 + i * .6; g.quad([u, 4.16, -.2], [u, 4.2, 1.35], [u + .56, 4.2, 1.35], [u + .56, 4.16, -.2]); } } }], 1);
  const stand = (f, sx, sz) => { const s = horiz(f.x), t = horiz(f.z), e = 1.05 * (f.up[0] * s[0] + f.up[2] * s[2]); return basis(mul(s, sx), [0, 1, 0], mul(t, sz), [f.p[0] + s[0] * e, f.p[1], f.p[2] + s[2] * e]); }, lampOn = (m, x, y, r, c) => W.light(...[0, 1, 2].map(k => m[k] * x + m[4 + k] * y + m[12 + k]), r, c, { day: 1 });
  for (const t of tuns) { const ends = [mouth(t, 1), mouth(t, -1)]; for (let d = t.a + 1, i = 0; d < t.b - 1; d += 5.4, i++) { const f = fr(d), roof = o.surf(f.p[0], f.p[2]) > f.p[1] + 4; if (!roof || ends.some(e => e !== null && Math.abs(e - d) < 2.6)) continue; const wide = -hd.f(f.p[0], f.p[1] + 2.2, f.p[2]) > 2.6 || -hd.f(...add(f.p, add(mul(f.x, 2.4), [0, 1.2, 0]))) > .9 || -hd.f(...add(f.p, add(mul(f.x, -2.4), [0, 1.2, 0]))) > .9; if (wide) continue; const m = stand(f, i & 1 ? 1 : -1, 1); W.putM('mset', m); lampOn(m, 1.71, 2.5, 6.5, [11, 6.6, 3]); }
    ends.forEach((d, e) => { if (d === null) return; const f = fr(d), z = e ? 1 : -1, m = Math.abs(f.z[1]) > .35 ? basis(f.x, f.up, mul(f.z, z), f.p) : stand(f, 1, z); /* 急な坂の口は、線路に直角に立てる */ W.putM('mgate', m); for (const s of [-1, 1]) lampOn(m, s * 2.06, 2.9, 9, [15, 9.4, 4.4]); }); }
  // 坑道の口：天井が岩におおわれはじめる所
  function mouth(t, dir) { const a = dir > 0 ? t.a - 2 : t.b + 2; for (let e = 0; e < 14; e += .25) { const d = a + dir * e, f = fr(d); if (o.surf(f.p[0], f.p[2]) > f.p[1] + 4.3) return d - dir * .5; } return null; }
}
// 山に落ちた星：五つの角をもつ結晶。面ごとに明るさを変える
function bigStar(g, r, d) { g.p3 = 1; for (const s of [1, -1]) for (let i = 0; i < 10; i++) { const P = k => { const a = k * PI / 5, q = k & 1 ? r * .5 : r; return [Math.sin(a) * q, Math.cos(a) * q, 0]; }, A = P(i), B = P(i + 1), M = i & 1 ? B : A, q = [1, .62, .86, .52, .95, .58, .8, .66, .9, .5][(i + (s > 0 ? 0 : 3)) % 10], m = mul(M, .5), O = [0, 0, d * s], H = [m[0], m[1], d * .62 * s]; for (const [a, b, c, e] of [[O, A, B, q], [H, A, B, q * .8]]) { g.set('glow', [1, .84 * (.75 + .25 * e), .34 + .3 * (1 - e)].map(v => v * (.55 + .45 * e)), 62, 1); if (a === O) s > 0 ? g.tri3(a, b, c) : g.tri3(a, c, b); } } g.p3 = 0; }
// 六角の結晶がいくつか寄りそった株。面ごとに明るさを変えて、透けた感じを出す
function crystals(g, n) { const R = rng(12); for (let i = 0; i < n; i++) { const a = i * 2.4, r = i ? .17 + .034 * i : 0, t = i ? .22 + .075 * i + R.r(-.08, .08) : .08, h = i ? R.r(.6, 1.15) * (1 - .035 * i) : 1.5, w = i ? R.r(.11, .18) : .24; g.push(chain(T(Math.sin(a) * r, 0, Math.cos(a) * r), RY(a), RX(t))); for (let k = 0; k < 6; k++) { const b = k / 6 * TAU, c = (k + 1) / 6 * TAU, A = [Math.sin(b) * w, Math.cos(b) * w], B = [Math.sin(c) * w, Math.cos(c) * w], q = [.5, .82, .62, 1, .56, .74][(k + i) % 6]; g.set('glow', [q, q, q], 74, 1); g.p3 = 1; g.quad([A[0], -.2, A[1]], [B[0], -.2, B[1]], [B[0], h * .74, B[1]], [A[0], h * .74, A[1]]); g.color([Math.min(1, q * 1.2), Math.min(1, q * 1.2), Math.min(1, q * 1.2)]); g.tri3([A[0], h * .74, A[1]], [B[0], h * .74, B[1]], [0, h, 0]); } g.p3 = 0; g.pop(); } }

// 車両。先頭だけ、星の飾りと前照灯が付く
function cars(W, K, DK, fr) {
  const { run, time, L } = K, body = lead => g => { g.set('timber', [.62, .42, .27]); g.bbox(-.62, .12, -1.0, .62, .75, 1.0, .05); g.set('iron', [.3, .27, .25]); for (const y of [.2, .62]) g.box(-.66, y, -1.03, .66, y + .08, 1.03); for (const x of [-.6, .6]) for (const zz of [-.95, .95]) g.box(x - .05, .1, zz - .05, x + .05, .82, zz + .05); for (const x of [-.52, .52]) for (const zz of [-.6, .6]) g.push(chain(T(x, .06, zz), RZ(PI / 2))) && (g.lathe([[0, -.06], [.17, -.06], [.17, .06], [0, .06]], 12), g.pop()); g.set('paint', [.5, .16, .16]); for (const zz of [-.45, .45]) { g.bbox(-.5, .5, zz - .3, .5, .78, zz + .15, .05); g.bbox(-.5, .7, zz - .42, .5, 1.25, zz - .28, .05); } g.set('brass', C.brass); g.tube([[-.45, .95, .0], [0, 1.0, .02], [.45, .95, 0]], .025, 6);
    if (lead) { g.set('iron', [.3, .27, .25]); g.bbox(-.5, .3, 1.0, .5, .74, 1.2, .05); g.set('brass', GOLD); g.at(0, .55, 1.21, 0, () => star(g, .2, .06, 8)); for (const s of [-1, 1]) g.push(chain(T(s * .4, .56, 1.2), RX(PI / 2))) && (g.set('brass', GOLD), g.lathe([[0, -.02], [.09, 0], [.12, .1], [.1, .12]], 12), g.set('glow', [1, .9, .66], 100, 1), g.p3 = 1, g.lathe([[.1, .1], [0, .12]], 12), g.p3 = 0, g.pop()); } };
  W.proto('ccar', 1.6, 500, [{ op: body(0) }], .6); W.proto('ccar0', 1.7, 500, [{ op: body(1) }], .6);
  const dw = 9, per = run + dw, off = 3, at = t => { t = ((t % per) + per) % per; return t >= run ? 0 : time(t); }, D = t => at(t + W.sh.coaster - off), GAP = 2.35, M = (d, y) => { const f = fr(d); return basis(f.x, f.up, f.z, add(f.p, mul(f.up, y))); };
  for (let i = 0; i < 6; i++) W.addDyn(i ? 'ccar' : 'ccar0', t => M(D(t) + 12 - i * GAP, .06));
  // 前照灯：坑道の中を照らしながら進む
  const lamp = { p: [0, -99, 0], r: 24, c: [44, 36, 22], dir: [0, 0, 1], cos: .8 }; (W.movers = W.movers || []).push({ l: lamp, on(t) { const f = fr(D(t) + 13.4); lamp.p = add(f.p, mul(f.up, .6)); lamp.dir = norm(add(f.z, mul(f.up, -.12))); return true; } });
  const ride = { id: 'coaster', max: 6, seat: (s, t) => M(D(t) + 12.4 - (s % 6) * GAP, .375), n: '霧嶺トロッコ', x: -76, y: DK, z: -109, r: 7, dur: per, board: t => { W.sh.coaster = per - 3 + off - t; }, cam: t => { const d = D(t) + 12, f = fr(d), a = fr(d + 3.4), z = norm(add(mul(f.z, .62), mul(a.z, .38))); return { p: add(f.p, mul(f.up, 1.42)), f: z, up: f.up, yaw: Math.atan2(-z[0], -z[2]) }; },
    // いまの様子（音に使う）：巻き上げ中か、坑道の中か、滝をくぐったか
    feel(t) { const d = D(t) + 12, q = K.inTun(d); return { lift: K.lifts.some(l => d > l.a && d < l.b + 6), cave: q ? 1 : 0, wet: W.fallAt ? clamp(1.15 - Math.abs(d - 8 - W.fallAt) / 26) : 0 }; } };
  W.rides.push(ride);
}

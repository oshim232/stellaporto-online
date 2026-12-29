// パレードの山車の形（昼）と、昼夜で共通の部品。原点は山車のまん中の地面、前が +z、山車から見て左が +x
// 床の形と乗る所は、昼も夜も同じ。だから、とちゅうで日が暮れても、乗っている人はそのままで姿だけが変わる
import { star } from './arch.js';
import { sheet } from './rides2.js';
import { surfaceNet, DET } from './mesh.js';
import { HW, HL, DECK, LEAD } from './parade-rules.js';
import { smin, ell, cap } from './sdf.js';
import { PI, TAU, T, S, RX, RY, RZ, chain, clamp, mix, smooth, norm, rng } from './math.js';
export const GOLD = [1, .92, .72], WHITE = [.97, .96, .94], CREAM = [.98, .93, .82], LEAF = [.42, .66, .34];
export const B = { far: 0, out: null }; // far: 遠くから見るときの軽い形をつくっている間 1。out: 電球の置き場（夜の、近くで見る形をつくる間だけ）
const TAUn = (i, n) => i / n * TAU;

// ============ 共通の部品 ============
// 床のふちを、同じ間隔で n 点に分ける（外へ o だけ広げる）。[x, z, 外向き x, 外向き z]
const RC = {};
export function rim(n, o = 0) {
  const key = n + '_' + o; if (RC[key]) return RC[key]; const F = 720, P = [];
  for (let i = 0; i < F; i++) { const a = TAUn(i, F), s = Math.sin(a), c = Math.cos(a), z = Math.sign(c) * Math.pow(Math.abs(c), .46); P.push([Math.sign(s) * Math.pow(Math.abs(s), .5) * (1 - .16 * Math.max(0, z) ** 3) * HW, z * HL]); }
  const Q = P.map((p, i) => { const a = P[(i + F - 1) % F], b = P[(i + 1) % F], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [p[0] - z / l * o, p[1] + x / l * o, -z / l, x / l]; }), D = [0]; for (let i = 1; i <= F; i++) { const a = Q[i - 1], b = Q[i % F]; D[i] = D[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const R = []; for (let k = 0, i = 0; k < n; k++) { const d = D[F] * k / n; while (D[i + 1] < d) i++; const t = (d - D[i]) / (D[i + 1] - D[i] || 1), a = Q[i], b = Q[(i + 1) % F], m = norm([mix(a[2], b[2], t), 0, mix(a[3], b[3], t)]); R.push([mix(a[0], b[0], t), mix(a[1], b[1], t), m[0], m[2]]); } R.len = D[F]; return RC[key] = R;
}
const xz = R => R.map(p => [p[0], p[1]]);
export const ball = (g, x, y, z, r, sy = 1, n = 14) => g.at(x, y, z, 0, () => g.sphere(r, B.far ? 8 : n, B.far ? 4 : Math.round(n * .6), 0, sy));
// 前から見た形 [x, y] に厚みをつける
export function plate(g, P, d = .06, side) {
  const c = g.c, h = d / 2, Q = P.map(p => [p[0], -p[1]]); g.push(RX(PI / 2)); g.poly(Q, h); g.poly(Q, -h, { down: true }); g.pop(); if (side) g.color(side); let A = 0; const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
  for (let i = 0; i < n; i++) { let a = P[i], b = P[(i + 1) % n]; if (A < 0) [a, b] = [b, a]; g.quad([a[0], a[1], -h], [b[0], b[1], -h], [b[0], b[1], h], [a[0], a[1], h]); } g.color(c);
}
export const starP = (r, n = 5, k = .46, y = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = TAUn(i, n * 2), q = i & 1 ? r * k : r; return [Math.sin(a) * q, y + Math.cos(a) * q]; });
// ぽってりした星（まん中が高い）
export function puff(g, r, d, n = 5, k = .5) { const P = starP(r, n, k); for (const s of [1, -1]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (s > 0) g.tri3([0, 0, d], [b[0], b[1], 0], [a[0], a[1], 0]); else g.tri3([0, 0, -d], [a[0], a[1], 0], [b[0], b[1], 0]); } }
export const curve = (f, n) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// 小さな花：花びら 5 枚のつぼ形と、まるい芯。+y を向く
export function bloom(g, r, c, k = [1, .85, .4]) { g.set('paint', c); g.lathe([[r, r * .18], [r * .62, r * .02], [0, r * .1]], B.far ? 5 : 10, { wave: [5, .24] }); if (!B.far) { g.set('paint', k); g.lathe([[r * .3, r * .08], [r * .2, r * .3], [0, r * .36]], 6); } }
// ひもに下げた三角の旗
export function bunting(g, a, b, sag, n, cols, s = .2, sway = 60) {
  const P = curve(t => [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * Math.sin(t * PI), mix(a[2], b[2], t)], B.far ? 4 : 10), d = norm([b[0] - a[0], 0, b[2] - a[2]]); g.set('paint', WHITE); g.tube(P, .012, 4); if (B.far) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t) - sag * Math.sin(t * PI), z = mix(a[2], b[2], t), w = s * .5; g.set('canvas', cols[i % cols.length]); const nx = -d[2], nz = d[0], v = (p, q, k) => { g.p2 = k; return g.v(x + d[0] * p, y + q, z + d[2] * p, nx, 0, nz, d[0], 0, d[2], p, q); }; g.t(v(-w, 0, 0), v(w, 0, 0), v(0, -s * 1.25, sway)); g.p2 = 0; }
}
// 雲：[x, y, z, r] の玉を重ねる
export function clouds(g, L, c = WHITE) { g.set('paint', c, 60); for (const [x, y, z, r] of L) ball(g, x, y, z, r, .84, r > .7 ? 16 : 13); }
export const PUFF = [[0, 1.42, -2.1, .98], [.92, 1.2, -1.72, .62], [-.92, 1.2, -1.72, .62], [1.02, 1.16, -2.6, .64], [-1.02, 1.16, -2.6, .64], [.3, 1.2, -2.98, .56], [-.36, 1.24, -2.96, .52], [.44, 1.1, -1.3, .42], [-.44, 1.1, -1.3, .42], [0, 1.02, -1.1, .3], [1.3, 1.02, -2.14, .4], [-1.3, 1.02, -2.14, .4]];

// 車体：ひだの幕・金のふち・床・花づな・前と横の紋章。o: a,b 幕の色、t ふちの色、d 床の色、v 花づなの色、f 花の色、e 紋章の地の色
export function body(g, o) {
  const f = B.far, n = f ? 13 : 26, R = rim(n * 2), m = n * 2, st = R.len / m;
  for (let k = 0; k < n; k++) { g.set('damask', k & 1 ? o.a : o.b); for (let h = 0; h < 2; h++) { const V = (p, w, y, u) => { const t = w ? 0 : (h ? 1 : -1) * .55, c = Math.cos(t), s = Math.sin(t), q = (y < .5 ? .075 : 0) + w * .035; return g.v(p[0] + p[2] * q, y, p[1] + p[3] * q, p[2] * c + p[3] * s, .06, p[3] * c - p[2] * s, p[3], 0, -p[2], u, y); }, a = R[k * 2 + h], b = R[(k * 2 + h + 1) % m], u = (k * 2 + h) * st, A = V(a, h, h ? .06 : .17, u), C = V(b, 1 - h, h ? .17 : .06, u + st), D = V(b, 1 - h, .8, u + st), E = V(a, h, .8, u); g.t(A, C, D); g.t(A, D, E); } }
  const E = rim(f ? 16 : 34), Q = xz(E); g.set(o.t ? 'paint' : 'brass', o.t || GOLD); g.mould(f ? [[.0, .76], [.095, .85], [-.05, .94]] : [[.0, .77], [.075, .79], [.1, .85], [.065, .915], [.0, .945], [-.05, .93]], Q, 0, true); g.set('carpet', o.d); g.poly(Q, DECK); if (f) return;
  if (o.c) { g.set('paint', o.c); g.tube(rim(34, .06).map(p => [p[0], .735, p[1]]), .034, 5, true); }
  if (o.v) { const N = 14, A = rim(N * 6, .115); for (let k = 0; k < N; k++) { g.set(o.vm || 'hedge', o.v); g.tube(curve(t => { const p = A[(k * 6 + Math.round(t * 6)) % (N * 6)]; return [p[0], .74 - .27 * Math.sin(t * PI), p[1]]; }, 6), t => .036 + .034 * Math.sin(t * PI), 5); const p = A[k * 6]; g.push(chain(T(p[0] + p[2] * .02, .74, p[1] + p[3] * .02), RY(Math.atan2(p[2], p[3])), RX(PI / 2))); bloom(g, .125, o.f[k % o.f.length]); g.pop(); } }
  if (o.e) { const p = [0, .5, HL + .1]; for (const [x, y, z, a, r] of [[...p, 0, .36], [HW + .06, .47, -.9, PI / 2, .27], [-HW - .06, .47, -.9, -PI / 2, .27]]) { g.push(chain(T(x, y, z), RY(a), RX(PI / 2))); g.set('paint', o.e); g.lathe([[r, -.05], [r, .03], [r, .03], [0, .06]], 20); g.set('brass', GOLD); g.lathe([[r - .02, .02], [r + .03, .035], [r + .045, 0], [r + .03, -.04]], 20); g.pop(); g.push(chain(T(x + Math.sin(a) * .065, y, z + Math.cos(a) * .065), RY(a))); g.set('brass', GOLD); star(g, r * .8, .045, 8); g.pop(); } }
}
// キャラクターの立つ、まるい台
export function stand(g, a, b, t = GOLD) { const [x, z, h] = LEAD, n = 14; g.at(x, DECK, z, 0, () => { for (let i = 0; i < n; i++) { g.set('damask', i & 1 ? a : b); g.lathe([[.62, 0], [.58, h - .03]], 1, { a0: TAUn(i, n), a1: TAUn(i + 1, n), wave: [1, 0] }); } g.set('brass', t); g.lathe([[.57, h - .06], [.64, h - .04], [.65, h], [.6, h + .02], [.55, h]], 24); g.set('carpet', b); g.lathe([[.58, h], [0, h]], 24); if (B.far) return; g.set('brass', t); g.push(chain(T(0, h + .006, 0), RX(-PI / 2))); star(g, .42, .01, 5, .46); g.pop(); }); }

// ============ 0 太陽のファンファーレ ============
function horn(g, p, d, L, c) { // ラッパと、下げた旗
  d = norm(d); const x = norm([d[2], 0, -d[0]]), y = [d[1] * x[2] - 0 * d[2], d[2] * x[0] - d[0] * x[2], 0 - d[1] * x[0]]; g.push(new Float32Array([...x, 0, ...d, 0, y[0], y[1], y[2], 0, ...p, 1])); g.set('brass', GOLD);
  g.lathe(B.far ? [[.03, 0], [.03, L * .75], [.21, L]] : [[0, 0], [.045, 0], [.045, .04], [.02, .09], [.021, L * .42], [.034, L * .43], [.034, L * .46], [.022, L * .47], [.024, L * .7], [.04, L * .82], [.08, L * .91], [.15, L * .97], [.215, L], [.215, L], [.13, L * .96], [.05, L * .87], [0, L * .85]], 12); g.pop();
  const at = t => [p[0] + d[0] * L * t, p[1] + d[1] * L * t, p[2] + d[2] * L * t]; const a = at(.2), b = at(.72); g.set('damask', c); sheet(g, 3, B.far ? 1 : 4, (u, v) => [mix(a[0], b[0], u), mix(a[1], b[1], u) - .02 - v * (.5 + .1 * Math.abs(u - .5) * 2), mix(a[2], b[2], u)], { w: (u, v) => v * 34, su: .6, sv: .6 });
}
export function sunFace(g, R = 1.02) { // 顔は、前にも後ろにもつける
  g.push(RX(PI / 2)); g.set('paint', [1, .80, .28], 20); g.lathe([[0, -.3], [R * .45, -.27], [R * .78, -.19], [R * .95, -.08], [R, 0], [R * .95, .08], [R * .78, .19], [R * .45, .27], [0, .3]], 30); g.set('paint', [.98, .62, .22]); g.lathe([[R * .985, -.07], [R * 1.07, -.05], [R * 1.1, 0], [R * 1.07, .05], [R * .985, .07]], 30); g.pop();
  for (const s of [0, PI]) { g.push(RY(s)); face(g, R, .245); g.pop(); }
}
export function face(g, R, z) { // にっこり閉じた目・ほっぺ・口。z: 顔の面の奥行き
  if (B.far) return; g.set('paint', [.42, .22, .16]); for (const s of [1, -1]) g.tube(curve(t => { const a = mix(-1.15, 1.15, t); return [s * R * .36 + Math.sin(a) * R * .15, R * .13 + Math.cos(a) * R * .13, z + .03]; }, 7), .034, 5);
  g.tube(curve(t => { const a = mix(-1.05, 1.05, t); return [Math.sin(a) * R * .27, -R * .02 - Math.cos(a) * R * .24, z + .045]; }, 9), .032, 5); g.set('paint', [1, .56, .42], 60); for (const s of [1, -1]) g.at(s * R * .56, -R * .12, z - .045, 0, () => g.push(S(1, .8, .5)).sphere(R * .16, 12, 7).pop());
}
export const SUN = { x: 0, y: 3.86, z: -2.02 };
function sun(g) {
  body(g, { a: [.94, .42, .34], b: [1, .95, .84], c: [1, .72, .3], d: [.95, .64, .36], v: [1, .74, .3], vm: 'paint', f: [[1, .97, .9], [.98, .6, .5]], e: [.94, .42, .34] }); stand(g, [1, .76, .32], [1, .96, .88]); clouds(g, PUFF); g.set('brass', GOLD); g.at(0, 0, -2.05, 0, () => g.lathe([[.2, 1.9], [.13, 2.2], [.1, 2.7], [.14, 2.95]], 12));
  g.at(SUN.x, SUN.y, SUN.z, 0, () => sunFace(g)); for (const s of [1, -1]) { horn(g, [s * .86, 1.62, -1.42], [s * .5, .8, .42], 1.5, [.94, .42, .34]); horn(g, [s * .98, 1.6, -2.1], [s * .62, .84, .02], 1.5, [1, .8, .36]); horn(g, [s * .86, 1.6, -2.75], [s * .6, .76, -.42], 1.45, [.94, .42, .34]); }
}
function sunRays(g) { for (let i = 0; i < 20; i++) { const l = i & 1, r1 = l ? 1.42 : 1.68, w = l ? .13 : .19, d = .075, r0 = 1.04; g.push(RZ(TAUn(i, 20))); g.set('paint', l ? [1, .86, .42] : [.98, .56, .22]); const a = [-w, r0, 0], b = [w, r0, 0], c = [0, r1, 0], m = r0 + (r1 - r0) * .3; for (const s of [1, -1]) { const q = [0, m, d * s], [p, o] = s > 0 ? [a, b] : [b, a]; g.tri3(p, o, q); g.tri3(o, c, q); g.tri3(c, p, q); } g.pop(); } }

// ============ 1 花かご ============
// 花。+y を向く。k: 0 ひなぎく 1 コスモス 2 チューリップ 3 ばら。c 花びら、e 芯
export function flower(g, k, r, c, e = [1, .8, .3], mat = 'paint', p1 = 30) {
  const f = B.far; if (k === 2) { g.set(mat, c, p1); g.lathe([[r * .12, 0], [r * .5, r * .12], [r * .72, r * .5], [r * .66, r * .95], [r * .56, r * 1.25]], f ? 6 : 12, { wave: [3, .13] }); g.lathe([[r * .5, r * .3], [r * .5, r * .9], [r * .4, r * 1.32]], f ? 6 : 12, { wave: [3, -.16] }); return; }
  if (k === 3) { g.set(mat, c, p1); for (const [q, h, w, n] of f ? [[1, .5, .1, 5]] : [[1, .34, .1, 5], [.74, .5, .1, 4], [.46, .62, .1, 3]]) g.lathe([[r * q * .35, 0], [r * q * .85, r * h * .45], [r * q, r * h], [r * q * .82, r * h * 1.06]], f ? 5 : 11, { wave: [n, w] }); g.set(mat, c.map(v => v * .86), p1); g.lathe([[r * .26, r * .3], [r * .2, r * .62], [0, r * .7]], 6); return; }
  const n = k ? 8 : 12, w = k ? .44 : .24; g.set(mat, c, p1); for (let i = 0; i < n; i++) { g.push(RY(TAUn(i, n))); const y = i & 1 ? .02 : -.02, V = (x, z, h) => g.v(x * r, (h + y) * r, z * r, x * .5, 1, -.25, 1, 0, 0, x, z), a = V(-.1, .16, .06), b = V(.1, .16, .06), p = V(w, .68, .15), q = V(-w, .68, .15), t = V(0, k ? .9 : 1, .06); g.t(a, b, p); g.t(a, p, q); g.t(q, p, t); if (k) { g.t(q, t, V(-w * .55, 1, .04)); g.t(p, V(w * .55, 1, .04), t); } g.pop(); }
  g.set(mat === 'glow' ? mat : 'paint', e, mat === 'glow' ? p1 + 12 : 90); g.lathe([[r * .27, r * .05], [r * .24, r * .17], [0, r * .24]], f ? 6 : 10);
}
export function leafy(g, L, w, droop = .5, c = LEAF) { g.set('paint', c, 40); sheet(g, 2, B.far ? 2 : 4, (u, v) => { const x = (u - .5) * 2, q = Math.sin(Math.pow(v, .8) * PI * .97 + .05); return [x * w * q, L * (.55 * v - droop * v * v) + Math.abs(x) * w * .3 * q, L * v]; }); }
const BASKET = [[0, 2.62, -2.05, 0, 0, .62, 0], [.62, 2.5, -1.62, .7, .8, .5, 3], [-.62, 2.5, -1.62, -.7, .8, .5, 1], [0, 2.44, -1.36, 0, .95, .46, 2], [.9, 2.36, -2.15, 1.6, .95, .5, 0], [-.9, 2.36, -2.15, -1.6, .95, .5, 3], [.55, 2.46, -2.72, 2.5, .85, .48, 1], [-.55, 2.46, -2.72, -2.5, .85, .48, 0], [1.16, 2.08, -1.52, .95, 1.35, .38, 1], [-1.16, 2.08, -1.52, -.95, 1.35, .38, 0], [.42, 2.08, -1.0, .3, 1.35, .36, 0], [-.42, 2.08, -1.0, -.3, 1.35, .36, 3], [1.22, 2.05, -2.7, 2.1, 1.35, .38, 3], [-1.22, 2.05, -2.7, -2.1, 1.35, .38, 1], [0, 2.1, -3.12, PI, 1.3, .42, 2]]; // x y z 向き かたむき 大きさ 種類
const PETAL = [[1, .98, .95], [.98, .62, .72], [.96, .36, .36], [1, .82, .38], [.78, .62, .92]];
export function flowers(g, mat, p1, cols, f = null) { BASKET.forEach(([x, y, z, a, t, r, k], i) => { g.push(chain(T(x, y, z), RY(a), RX(t))); if (!B.far && mat === 'paint') for (const q of [1.3, 3.6, 5.2]) g.push(RY(q + i)), leafy(g, r * 1.25, r * .3, .2, i & 1 ? LEAF : [.5, .74, .4]), g.pop(); g.push(T(0, .04, 0)); flower(g, k, r, cols[(k * 2 + i) % cols.length], undefined, mat, p1); f && f(k, r, i); g.pop(); g.pop(); }); }
function hoop(g, c, m = 'paint', p1 = 0) { const P = curve(t => { const a = mix(-PI / 2, PI / 2, t); return [Math.sin(a) * 1.24, 2.05 + Math.cos(a) * 3.05, -2.05]; }, B.far ? 10 : 26); g.set(m, c, p1); g.tube(P, .085, 8); return P; }
function basket(g) {
  body(g, { a: [.95, .58, .68], b: [1, .97, .95], c: [.62, .8, .46], d: [.60, .78, .46], v: LEAF, f: [[1, .98, .95], [.98, .58, .68], [1, .84, .42]], e: [.52, .74, .42] }); stand(g, [.62, .8, .46], [1, .98, .94]);
  g.at(0, DECK, -2.05, 0, () => { const C = [.78, .56, .34], D = [.66, .44, .26]; g.set('paint', D, 60); g.lathe([[.94, 0], [1.0, .1], [1.24, .95], [1.28, 1.12], [1.12, 1.1], [0, 1.05]], 28); if (B.far) return; for (let j = 0; j < 7; j++) { const y = .1 + j * .14, r = mix(1.01, 1.27, y / 1.05), N = 40; g.set('paint', j & 1 ? C : [.86, .66, .42], 60); g.tube(Array.from({ length: N }, (_, i) => { const a = TAUn(i, N), q = r + .034 * Math.cos(a * 20 + j * PI); return [Math.sin(a) * q, y, Math.cos(a) * q]; }), .066, 4, true); } g.set('paint', [.9, .7, .46], 60); for (const k of [0, 1]) g.tube(Array.from({ length: 44 }, (_, i) => { const a = TAUn(i, 44), p = a * 11 + k * PI; return [Math.sin(a) * (1.3 + .045 * Math.cos(p)), 1.13 + .05 * Math.sin(p), Math.cos(a) * (1.3 + .045 * Math.cos(p))]; }), .06, 5, true); });
  flowers(g, 'paint', 30, PETAL); const P = hoop(g, [.86, .66, .42]); if (!B.far) { g.set('damask', [.95, .46, .56]); g.tube(P.map((p, i) => { const a = i * 1.15; return [p[0] + Math.cos(a) * .1 * Math.sign(p[0] || 1), p[1] + Math.cos(a) * .03, p[2] + Math.sin(a) * .1]; }), .035, 4); for (let i = 2; i < 25; i += 3) { const p = P[i], a = mix(-PI / 2, PI / 2, i / 26); g.push(chain(T(p[0], p[1], p[2] + (i & 1 ? .1 : -.1)), RZ(-a), RX(i & 1 ? .9 : -.9))); leafy(g, .3, .09, .1); bloom(g, .15, PETAL[i % 5]); g.pop(); } for (const s of [1, -1]) bow(g, s * 1.24, 2.35, -1.92, .5, [.95, .46, .56]); }
}
export function bow(g, x, y, z, s, c, m = 'damask', p1 = 0) { g.set(m, c, p1); g.at(x, y, z, 0, () => { for (const q of [1, -1]) { sheet(g, 4, 3, (u, v) => { const t = u, w = Math.sin(t * PI * .86 + .22); return [q * s * (.04 + t * .62), s * ((v - .5) * .62 * w + .05 * Math.sin(t * 3)), s * .16 * Math.sin(v * PI) * w]; }); sheet(g, 1, 3, (u, v) => [q * s * (.05 + v * .34) + (u - .5) * s * .2, -s * v * .95, s * .05 + .02 * Math.sin(v * 5)], { w: (u, v) => v * 26 }); } g.push(S(1, 1.2, .8)); g.sphere(s * .13, 10, 7); g.pop(); }); }
// ちょうちょ。左右の羽は、かたむけて付ける
export const wingP = (k, s = 1) => (k ? [[0, 0], [.1, -.02], [.42, -.1], [.62, -.32], [.56, -.62], [.34, -.74], [.16, -.56], [.05, -.24]] : [[0, .02], [.08, .3], [.3, .66], [.66, .86], [.92, .74], [.92, .42], [.68, .14], [.3, -.02]]).map(p => [p[0] * s, p[1] * s]);
function flutter(g, s, c, d) { for (const q of [1, -1]) { g.push(chain(S(q, 1, 1), RY(-.55))); for (const k of [0, 1]) { const P = wingP(k, s); g.set('damask', k ? d : c); g.push(RX(PI / 2)); g.p2 = 70; g.poly(P.map(p => [p[0], -p[1]]), 0); g.p2 = 0; g.pop(); g.set('paint', WHITE); g.at(P[4][0] * .72, P[4][1] * .62, .012, 0, () => { g.push(RX(PI / 2)); g.lathe([[s * .12, 0], [0, .004]], 8); g.pop(); }); } g.pop(); } g.set('paint', [.35, .24, .2]); g.push(S(1, 3.6, 1)); g.sphere(s * .075, 8, 6); g.pop(); g.at(0, s * .3, 0, 0, () => g.sphere(s * .085, 8, 6)); for (const q of [1, -1]) g.tube(curve(t => [q * s * .2 * t, s * (.34 + .3 * t), s * .1 * t], 4), .012, 4); }
function flies(g) { for (const [a, y, r, s, c, d] of [[0, .3, 1.36, .44, [1, .76, .34], [.98, .56, .3]], [2.2, 1.0, 1.2, .38, [.56, .74, .96], [.42, .56, .9]], [4.1, .55, 1.42, .4, [.96, .6, .8], [.86, .44, .72]]]) { g.push(chain(RY(a), T(0, y, r), RY(-PI / 2 - .25), RX(.5))); flutter(g, s, c, d); g.pop(); } }

// ============ 2 雲の帆船 ============
export const hull = (u, v) => { // u: 0 船尾 → 1 船首、v: -1〜1（左右のふち）、0 が底
  const a = u < .36 ? (.36 - u) / .36 : 0, b = u > .36 ? (u - .36) / .64 : 0, w = u < .36 ? 1.2 * (1 - .18 * a * a) : 1.2 * Math.sqrt(Math.max(0, 1 - Math.pow(b, 2.3))), top = 2.02 + .72 * a * a + .5 * b * b, lo = DECK - .02 + .62 * b ** 3, q = Math.abs(v) * PI / 2; return [Math.sign(v) * w * Math.pow(Math.sin(q), .72), mix(lo, top, Math.pow(1 - Math.cos(q), .85)), mix(-3.32, -.5, u) + .3 * b * b * (1 - Math.cos(q))];
};
export function sail(g, x, y, z, w, h, k, c, mat = 'canvas', p1 = 0) { // 風をはらんだ帆。k: 上のはばの割合。c(u, v): 色
  g.set(mat, WHITE, p1); sheet(g, B.far ? 4 : 12, B.far ? 3 : 8, (u, v) => [x + (u - .5) * w * mix(k, 1, v), y - v * h - .1 * Math.sin(u * PI) * v, z + .46 * Math.sin(u * PI) * Math.sin(v * PI * .86 + .28) * Math.min(1, w / 2)], { c, su: w, sv: h });
}
export const SAIL = [[0, 4.5, -1.86, 2.75, 1.62, .82], [0, 5.2, -1.88, 1.65, .62, .72]];
export function rig(g, wood, gold) { // 帆柱・帆げた・へさきの棒
  g.set('paint', wood); g.at(0, 0, -1.95, 0, () => g.lathe([[.1, 1.6], [.085, 3.4], [.06, 5.3], [.05, 5.42]], 10)); for (const [x, y, z, w, , k] of SAIL) { g.tube([[-w * k / 2 - .1, y + .03, z - .02], [0, y + .05, z - .02], [w * k / 2 + .1, y + .03, z - .02]], .04, 6); if (!B.far) { g.set('brass', gold); for (const s of [1, -1]) ball(g, s * (w * k / 2 + .12), y + .03, z - .02, .06, 1, 8); g.set('paint', wood); } } g.tube([[0, 2.42, -.75], [0, 3.42, .72]], t => .075 - .035 * t, 7); g.set('brass', gold); ball(g, 0, 5.45, -1.95, .085, 1, 10); ball(g, 0, 3.45, .76, .08, 1, 10);
}
export function waves(g, c, d, mat = 'paint', p1 = 0) { // 船のまわりの波。上のふちが白い
  const N = B.far ? 36 : 84, k = 14, C = [c, mix3(c, d, .4), d]; for (const [q, h, ph] of B.far ? [[1, .42, 0]] : [[1.0, .30, 0], [.9, .52, PI]]) { g.set(mat, WHITE, p1); const rows = []; for (let j = 0; j < 3; j++) { const r = []; g.color(C[j]); for (let i = 0; i <= N; i++) { const a = TAUn(i, N), w = Math.sin(a * k + ph), x = Math.sin(a), z = Math.cos(a), y = [0, .62, 1][j], s = q + .07 * Math.sin(y * 3) + .05 * y * Math.cos(a * k + ph); r.push(g.v(x * 1.5 * s, DECK - .02 + y * (h + .13 * w), -1.98 + z * 1.42 * s, x, .35, z, z, 0, -x, a * 1.4, y * h)); } rows.push(r); } for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { g.t(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]); g.t(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]); } }
}
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const FLAGS = [[.95, .46, .4], [1, .82, .38], [.38, .72, .78], [1, .97, .92], [.62, .54, .86]];
function vessel(g) {
  body(g, { a: [.22, .56, .68], b: [.98, .97, .94], c: [1, .8, .4], d: [.78, .58, .36], v: [.98, .95, .88], vm: 'paint', f: [[1, .82, .42], [.95, .5, .44]], e: [.16, .34, .56] }); stand(g, [.22, .56, .68], [1, .98, .94]);
  const V = [[.95, .44, .38], [.98, .96, .92], [.24, .58, .68], [.24, .58, .68]]; g.set('paint', WHITE, 30); sheet(g, B.far ? 6 : 16, B.far ? 8 : 20, (u, v) => hull(u, v * 2 - 1), { c: (u, v) => { const q = Math.abs(v * 2 - 1); return q > .93 ? [1, .86, .5] : q > .78 ? V[0] : q > .62 ? V[1] : V[2]; } }); g.set('timber', [.8, .58, .36]); g.poly(curve(t => hull(t, .84), 10).concat(curve(t => hull(1 - t, -.84), 10)).map(p => [p[0], p[2]]), 1.86);
  g.set('brass', GOLD); for (const s of [1, -1]) g.tube(curve(t => hull(t, s), B.far ? 5 : 14), .05, 6); g.set('paint', [.98, .95, .88]); g.bbox(-.72, 1.9, -3.2, .72, 2.86, -2.62, .06); g.set('paint', [.95, .44, .38]); g.bbox(-.84, 2.84, -3.3, .84, 2.96, -2.52, .05); if (!B.far) { g.set('glow', [1, .84, .5], 60); for (const s of [1, -1]) { g.at(s * .725, 2.44, -2.92, s * PI / 2, () => { g.push(RX(PI / 2)); g.lathe([[.15, 0], [0, .01]], 14); g.pop(); }); g.at(s * .33, 2.44, -3.205, PI, () => { g.push(RX(PI / 2)); g.lathe([[.15, 0], [0, .01]], 14); g.pop(); }); } g.set('brass', GOLD); for (const s of [1, -1]) g.at(s * .725, 2.44, -2.92, s * PI / 2, () => { g.push(RX(PI / 2)); g.lathe([[.14, 0], [.19, .02], [.2, 0]], 14); g.pop(); }); }
  waves(g, [.2, .5, .7], [.95, .98, 1]); rig(g, [.62, .42, .26], GOLD); SAIL.forEach(([x, y, z, w, h, k], i) => sail(g, x, y, z, w, h, k, (u, v) => i ? WHITE : (Math.floor(u * 11.999) % 4 < 2 ? [1, .98, .94] : [.97, .62, .54]))); g.at(0, 3.78, -1.34, 0, () => { g.set('brass', GOLD); puff(g, .5, .08, 5, .48); });
  g.set('paint', [.9, .88, .84]); for (const s of [1, -1]) { g.rod([0, 5.2, -1.95], [s * 1.12, 2.1, -2.35], .013, 4); g.rod([0, 5.2, -1.95], [s * 1.12, 2.08, -1.75], .013, 4); } bunting(g, [0, 5.36, -1.93], [0, 3.46, .74], .16, 9, FLAGS); bunting(g, [0, 5.36, -1.97], [0, 2.98, -3.28], .14, 8, FLAGS);
  g.set('damask', [.95, .44, .38]); sheet(g, 8, 1, (u, v) => [.05, 5.4 - .02 - v * .24 * (1 - u) - .1 * u, -1.95 - u * .95], { w: u => u * 90 }); if (!B.far) for (const s of [1, -1]) { g.set('brass', GOLD); g.at(s * .62, 2.96, -3.12, 0, () => { g.lathe([[.05, 0], [.03, .1], [.1, .14], [.1, .16]], 8); g.lathe([[.1, .4], [.12, .42], [.04, .52], [0, .56]], 8); g.set('glow', [1, .84, .55], 84); g.lathe([[.08, .16], [.1, .28], [.08, .4]], 8); }); }
}

// ============ 3 ポップコーンとお菓子 ============
export const CUP = { z: -2.05, r0: .92, r1: 1.26, h: 1.72 };
const heap = (() => { const R = rng(31), L = []; for (let i = 0; i < 46; i++) { const t = i / 46, a = i * 2.4, r = 1.12 * Math.sqrt(t), y = .72 * (1 - (r / 1.2) ** 2); L.push([Math.sin(a) * r, y + R.r(-.04, .1), Math.cos(a) * r, R.r(.19, .27)]); } return L; })();
export function popcorn(g, c1 = [1, .97, .86], c2 = [1, .84, .44]) { const m = surfaceNet((x, y, z) => { let d = 9; for (const [a, b, c, r] of heap) { const q = Math.hypot(x - a, y - b, z - c); if (q - r < d + .12) { const n = Math.sin(x * 13 + a * 9) * Math.sin(y * 13 + b * 7) * Math.sin(z * 13 + c * 5); d = Math.min(d, q - r - .035 * n); } } return d; }, [-1.5, -.15, -1.5], [1.5, 1.2, 1.5], B.far ? .22 : DET.seg < .7 ? .105 : .08); g.set('paint', c1, 80); g.raw(m.pos, m.nrm, m.idx, { c: (x, y, z) => { let d = 9; for (const [a, b, c, r] of heap) d = Math.min(d, Math.hypot(x - a, y - b, z - c) / r); return mix3(c2, c1, smooth(.86, 1.08, d + .05 * Math.sin(x * 31 + z * 27))); } }); }
function cane(g, h, r, k, a, b) { // しましまのステッキ
  const P = t => t < .6 ? [0, h * t / .6, 0] : (q => [k * (1 - Math.cos(q)), h + Math.sin(q) * k, 0])((t - .6) / .4 * PI), N = B.far ? 8 : 18; for (let i = 0; i < N; i++) { g.set('paint', i & 1 ? a : b); g.tube([P(i / N), P((i + .5) / N), P((i + 1) / N)], r, 8); }
}
export function lolly(g, r, a, b, d = .11) { // うずまきのあめ（XY 平面）
  const N = B.far ? 8 : 16; for (const s of [1, -1]) for (let i = 0; i < N; i++) { g.set('paint', i & 1 ? a : b); const f = (q, t) => { const w = (TAUn(i + t, N)) + q * 2.6, c = Math.cos(q * PI / 2); return [Math.sin(w) * r * q * s, Math.cos(w) * r * q, s * d * Math.sqrt(Math.max(.0, 1 - q * q * .96)) * (.6 + .4 * c)]; }; sheet(g, 1, B.far ? 2 : 5, (u, v) => f(v, u)); }
}
function sweets(g) {
  body(g, { a: [.88, .24, .28], b: [1, .96, .86], c: [1, .82, .4], d: [.98, .82, .52], v: [1, .93, .74], vm: 'paint', f: [[1, .86, .5], [.98, .62, .72], [.6, .82, .8]], e: [.88, .24, .28] }); stand(g, [.98, .62, .72], [1, .97, .92]);
  g.at(0, DECK, CUP.z, 0, () => { const n = 14, h = CUP.h; for (let i = 0; i < n; i++) { g.set('paint', i & 1 ? [.88, .22, .26] : [1, .97, .9], 20); g.lathe([[CUP.r0, 0], [mix(CUP.r0, CUP.r1, .5), h * .5], [CUP.r1, h - .1], [CUP.r1 + .02, h]], 2, { a0: TAUn(i, n), a1: TAUn(i + 1, n), wave: [1, 0] }); g.push(RY(TAUn(i + .5, n))); g.push(chain(T(0, h, CUP.r1 + .02), RX(.1))); const w = PI * CUP.r1 / n; g.poly([[w, .0], [w * .7, -.0], [0, 0], [-w, 0]].map(p => [p[0], p[1]]), 0); g.push(S(1, 1, .3)); g.sphere(w * 1.02, 8, 6); g.pop(); g.pop(); g.pop(); } g.set('brass', GOLD); for (const [y, r] of [[.04, CUP.r0 + .03], [h - .16, CUP.r1]]) g.lathe([[r - .02, y - .04], [r + .035, y], [r - .02, y + .04]], 28); g.at(0, h - .04, 0, 0, () => popcorn(g)); if (!B.far) for (const a of [0, PI / 2, -PI / 2, PI]) { g.push(chain(RY(a), T(0, h * .5, mix(CUP.r0, CUP.r1, .5) + .03), RX(-.19))); g.set('brass', GOLD); puff(g, .42, .07); g.pop(); } });
  for (const s of [1, -1]) { g.at(s * 1.36, DECK, -1.2, s * -.5, () => { g.push(RZ(-s * .12)); cane(g, 1.42, .085, s * .24, [.88, .22, .26], WHITE); g.pop(); }); g.at(s * 1.22, DECK, -3.02, 0, () => { g.set('paint', WHITE); g.cyl(.04, 0, 1.5, 7); g.at(0, 1.95, 0, .5 * s, () => lolly(g, .46, s > 0 ? [.98, .56, .68] : [.5, .78, .84], WHITE)); }); macaron(g, s * 1.42, DECK, -2.1, [[.98, .66, .76], [.64, .84, .66], [1, .84, .46]]); }
  g.at(1.02, DECK, -.98, 0, () => donut(g, .3, [.98, .6, .74])); g.at(-1.02, DECK, -.98, 0, () => donut(g, .3, [.62, .42, .3])); g.set('paint', WHITE); g.at(0, 0, CUP.z, 0, () => g.cyl(.045, 3.2, 4.45, 8));
}
export function macaron(g, x, y, z, C) { let h = y; for (const c of C) { g.at(x, h, z, 0, () => { g.set('paint', c, 40); g.lathe([[0, 0], [.17, .005], [.215, .05], [.2, .075]], 14); g.lathe([[.2, .105], [.215, .13], [.17, .19], [0, .21]], 14); g.set('paint', WHITE); g.lathe([[.185, .07], [.195, .09], [.185, .11]], 14); }); h += .205; } }
export function donut(g, r, c) { g.at(0, r * .42, 0, 0, () => { const q = r * .44, L = (a, b, n) => curve(t => { const p = mix(a, b, t); return [r + Math.cos(p) * q, Math.sin(p) * q]; }, n); g.set('paint', [.9, .66, .38], 50); g.lathe(L(-PI * .9, .1 * PI, 5), 18); g.lathe(L(.9 * PI, 1.1 * PI, 2), 18); g.set('paint', c); g.lathe(L(-.02, PI * .96, 6).map(p => [p[0], p[1] + .012]), 18, { wave: [7, .012] }); if (B.far) return; const R = rng(5); for (let i = 0; i < 16; i++) { const a = TAUn(i, 16), e = R.r(-.5, .7), p = PI / 2 + e; g.set('paint', PETAL[i % 5]); g.at(Math.sin(a) * (r + Math.cos(p) * q), Math.sin(p) * q + .02, Math.cos(a) * (r + Math.cos(p) * q), i * 1.7, () => g.box(-.028, 0, -.009, .028, .018, .009)); } }); }
function topper(g) { lolly(g, .56, [.95, .34, .44], [1, .96, .9], .14); g.set('damask', [.36, .7, .78]); bow(g, 0, -.6, .1, .42, [.36, .7, .78]); }

// ============ 4 星竜の子 ============
const EGG = { z: -2.06, r: 1.16, y: 1.2 };
export function egg(g, c, d, mat = 'paint', p1 = 30) { // われたたまごの、下はんぶん
  const N = B.far ? 18 : 36, k = 9, rows = [], M = B.far ? 4 : 8; g.set(mat, c, p1); for (let j = 0; j <= M; j++) { const r = []; for (let i = 0; i <= N; i++) { const a = TAUn(i, N), z = Math.abs(((i / N * k) % 1) - .5) * 2, top = EGG.y + (z - .5) * .34, y = top * j / M, q = EGG.r * Math.sqrt(Math.max(0, 1 - ((y - 1.02) / 1.18) ** 2)); r.push(g.v(Math.sin(a) * q, y, Math.cos(a) * q, Math.sin(a), (y - 1.02) * .7, Math.cos(a), Math.cos(a), 0, -Math.sin(a), a, y)); } rows.push(r); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { g.t(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]); g.t(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]); }
  if (B.far) return; for (let i = 0; i < 9; i++) { const a = TAUn(i + .5, 9), y = i & 1 ? .5 : .78, q = EGG.r * Math.sqrt(1 - ((y - 1.02) / 1.18) ** 2) + .012; g.push(chain(RY(a), T(0, y, q), RX((y - 1.02) * -.75))); g.set(mat === 'glow' ? mat : 'paint', d[i % d.length], p1); puff(g, i & 1 ? .19 : .25, .035, 5, .5); g.pop(); }
}
// 子竜。足もとが原点、+z を向く
export function whelp(g, o) {
  const f = B.far, sd = (x, y, z) => { const q = Math.abs(x); let d = ell(x, y, z, [0, .62, 0], [.56, .68, .52]); d = smin(d, cap(x, y, z, [0, .95, .02], [0, 1.4, .1], .4, .36), .2); let h = ell(x, y, z, [0, 1.76, .12], [.62, .53, .56]); h = smin(h, ell(x, y, z, [0, 1.56, .56], [.36, .25, .3]), .2); h = smin(h, ell(q, y, z, [.36, 1.55, .36], [.22, .2, .2]), .14); h = smin(h, ell(q, y, z, [.3, 2.02, .34], [.22, .17, .2]), .1); d = smin(d, h, .1); d = smin(d, cap(q, y, z, [.42, .98, .12], [.76, 1.2, .34], .15, .13), .1); d = smin(d, ell(q, y, z, [.82, 1.27, .4], [.14, .15, .13]), .06); return d; };
  const m = surfaceNet(sd, [-1.05, -.1, -.6], [1.05, 2.4, 1.0], f ? .15 : DET.seg < .7 ? .085 : .064, { block: 4 }); g.set(o.mat || 'paint', o.c, o.p1 === undefined ? 50 : o.p1); g.raw(m.pos, m.nrm, m.idx, { c: (x, y, z, n) => { const q = Math.abs(x), b = smooth(.0, .16, n[2] * .5 + .06 - q * .55) * (y < 1.24 ? 1 : 0) * smooth(1.3, 1.1, y), s = smooth(1.64, 1.52, y) * smooth(.42, .6, z) * (y > 1.24 ? 1 : 0); return mix3(mix3(o.c, o.c2 || o.c, smooth(.6, 2.3, y) * .5), o.b, Math.max(b, s)); } });
  g.set('brass', GOLD); for (const s of [1, -1]) g.tube(curve(t => [s * (.27 + .16 * t + .05 * Math.sin(t * 3)), 2.18 + .42 * t, .06 - .22 * t * t], f ? 2 : 6), t => .095 * (1 - t) + .012, 8);
  g.set(o.wm || 'paint', o.w, o.wp || 0); for (let i = 0; i < 4; i++) { const t = i / 3; g.at(0, 2.27 - .34 * t * t - .12 * t, .1 - .5 * t, 0, () => { g.push(RX(-.35 - .5 * t)); g.push(S(.4, 1, 1)); g.lathe([[.12 - .02 * t, -.04], [.07, .12], [0, .24 - .05 * t]], 8); g.pop(); g.pop(); }); }
  for (const s of [1, -1]) { sheet(g, 3, 3, (u, v) => [s * (.55 + .46 * u), 1.92 + (v - .5) * .4 * (1 - u * .72) + .22 * u, -.02 - .12 * u + .06 * Math.sin(v * PI)], { c: u => mix3(o.w, o.w2, u) }); }
  // つばさ：骨と、ふちが波うつ膜
  for (const s of [1, -1]) { const b = [s * .3, 1.08, -.38], e = [s * 1.06, 1.72, -.62], K = [[s * 1.55, 1.42, -.72], [s * 1.36, .98, -.7], [s * .92, .74, -.58]]; sheet(g, f ? 3 : 9, f ? 1 : 3, (u, v) => { const t = clamp(u) * 2.999, i = Math.floor(t), k = t - i, H = [e, K[0], K[1], K[2]], a = H[i], c = H[i + 1], sc = .82 + .18 * Math.abs(k - .5) * 2; return [0, 1, 2].map(n => mix(b[n], mix(a[n], c[n], k), v * (v > .4 ? mix(1, sc, (v - .4) / .6) : 1))); }, { c: (u, v) => mix3(o.w, o.w2, v), w: (u, v) => v * 22 }); g.set('brass', GOLD); g.tube([b, e, K[0]], .035, 5); if (!f) { g.tube([e, K[1]], .02, 4); g.tube([e, K[2]], .02, 4); } g.set(o.wm || 'paint', o.w, o.wp || 0); }
  if (f) return; for (const s of [1, -1]) { g.push(chain(T(s * .27, 1.86, .565), RY(s * .34), RX(-.1))); g.set('paint', WHITE); g.push(S(1, 1.2, .5)); g.sphere(.165, 14, 9); g.pop(); g.set(o.eye || 'paint', o.ec || [.2, .14, .3], o.eye ? 60 : 0); g.at(-s * .02, .0, .052, 0, () => { g.push(S(1, 1.22, .42)); g.sphere(.118, 12, 8); g.pop(); }); g.set('paint', WHITE); g.at(-s * .05, .055, .098, 0, () => star(g, .055, .012, 4, .42)); g.at(s * .035, -.05, .092, 0, () => g.sphere(.018, 6, 5)); g.pop(); }
  g.set('paint', [.24, .3, .4]); for (const s of [1, -1]) ball(g, s * .11, 1.66, .845, .022, 1, 6); g.tube(curve(t => { const a = mix(-.95, .95, t); return [Math.sin(a) * .22, 1.565 - Math.cos(a) * .075, .82 - Math.abs(Math.sin(a)) * .1]; }, 8), .015, 4); g.set('paint', [1, .6, .56], 60); for (const s of [1, -1]) g.at(s * .47, 1.62, .47, s * .8, () => { g.push(S(1, .7, .35)); g.sphere(.1, 10, 6); g.pop(); });
  if (o.s) { g.set('damask', o.s); g.tube(curve(t => { const a = t * TAU; return [Math.sin(a) * .42, 1.23 + .035 * Math.cos(a), .06 + Math.cos(a) * .4]; }, 20), .085, 7); sheet(g, 2, 4, (u, v) => [.16 + u * .2 + v * .1, 1.18 - v * .5, .5 + .05 * Math.sin(v * 5) + .02 * v], { w: (u, v) => v * 20 }); }
}
function wyrmling(g) {
  body(g, { a: [.52, .46, .82], b: [.96, .96, .98], c: [.98, .76, .42], d: [.62, .80, .86], v: [.62, .84, .84], vm: 'paint', f: [[1, .86, .5], [.94, .56, .5], [1, 1, 1]], e: [.34, .32, .66] }); stand(g, [.52, .46, .82], [1, .97, .9]);
  g.at(0, DECK, EGG.z, 0, () => { g.at(0, .1, 0, 0, () => egg(g, [1, .97, .9], [[.52, .76, .86], [.98, .72, .42], [.72, .62, .9]])); g.set('paint', [.5, .44, .8], 60); g.lathe([[1.36, 0], [1.42, .08], [1.3, .2], [1.0, .24]], 24, { wave: [12, .035] }); if (B.far) return; for (let i = 0; i < 12; i++) { const a = TAUn(i + .5, 12); g.set('paint', FLAGS[i % 5]); g.at(Math.sin(a) * 1.38, .13, Math.cos(a) * 1.38, a, () => { g.push(RX(-.5)); puff(g, .14, .05); g.pop(); }); } });
  for (const [x, z, h, r, i] of [[1.18, -1.05, 1.5, .24, 1], [-1.18, -1.05, 1.5, .24, 1], [1.3, -2.95, 2.5, .3, 0], [-1.3, -2.95, 2.5, .3, 0]]) { g.set('brass', GOLD); g.at(x, DECK, z, 0, () => { g.lathe([[.13, 0], [.13, .05], [.03, .12], [.022, h]], 8); g.at(0, h + r * .9, 0, x > 0 ? .4 : -.4, () => { g.set('paint', i ? [1, .82, .38] : [.96, .56, .5], 20); puff(g, r, .1, 5, .52); }); if (!B.far) for (const q of [1, -1]) { g.set('damask', q > 0 ? FLAGS[3] : FLAGS[2]); sheet(g, 1, 5, (u, v) => [q * (.05 + v * .14) + (u - .5) * .06, h - .05 - v * .62, .05 * Math.sin(v * 6 + q)], { w: (u, v) => v * 40 }); } }); }
}
const TEAL = { c: [.36, .76, .80], c2: [.30, .62, .86], b: [1, .94, .83], w: [.94, .55, .5], w2: [.44, .36, .82], s: [.95, .5, .44] };

// 昼の姿：m 本体、p 動く所 [{f 形, at 支点, k 動き方}]。動き方は parade.js の MOVE
export const DAY = [
  { m: sun, p: [{ f: sunRays, at: [SUN.x, SUN.y, SUN.z], k: 'spin' }] },
  { m: basket, p: [{ f: flies, at: [0, 2.95, -2.05], k: 'orbit' }] },
  { m: vessel, p: [] },
  { m: sweets, p: [{ f: topper, at: [0, 4.98, CUP.z], k: 'twirl' }] },
  { m: wyrmling, p: [{ f: g => { g.push(S(1.32)); whelp(g, TEAL); g.pop(); }, at: [0, DECK + .74, EGG.z], k: 'rock' }] },
];

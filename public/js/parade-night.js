// パレードの山車の形（夜）。暗い紺の車体を、たくさんの電球と光る面でふちどる。電球はここで位置と色と光り方を決め、parade-lights.js が描く
import { star } from './arch.js';
import { sheet } from './rides2.js';
import { DET } from './mesh.js';
import { DECK, LEAD, SPOT } from './parade-rules.js';
import { B, GOLD, rim, body, stand, ball, plate, puff, starP, curve, clouds, PUFF, flowers, hull, sail, SAIL, rig, waves, mix3 } from './parade-float.js';
import { PI, TAU, T, S, RX, RY, RZ, chain, clamp, mix, norm, rng } from './math.js';
const DARK = [.10, .12, .27], DARK2 = [.16, .18, .40], IRON = [.12, .13, .24];
const YEL = [1, .84, .46], WARM = [1, .74, .4], ICE = [.62, .86, 1], AQUA = [.3, .9, .95], BLUE = [.32, .5, 1], PINK = [1, .46, .74], VIO = [.68, .48, 1], MINT = [.45, 1, .72], RED = [1, .36, .36], SNOW = [.95, .97, 1];

// ============ 電球 ============
// 光り方 k: 0 ついたまま 1 またたく 2 流れる 3 色が流れる 4 拍で光る 5 ゆっくり息をする。ph 位相、sp 速さ。a: ゆれ幅（正は上下、負は横）、q: ゆれの位相
export function lamp(g, x, y, z, s, c, k = 0, ph = 0, sp = 1, a = 0, q = 0) { const o = B.out; if (!o) return; const m = g.m; o.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], s, c[0], c[1], c[2], k, ph, sp, a, q); }
// 折れ線にそって、同じ間隔で並べる。o: { c 色（または t→色）, s 大きさ, k, w 1m あたりの位相, ph, sp, a, q, closed }
export function string(g, P, step, o) {
  if (!B.out) return; if (DET.seg < .7) step *= 1.3; if (o.closed) P = P.concat([P[0]]); let D = 0; const L = [0]; for (let i = 1; i < P.length; i++) L.push(D += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); const n = Math.max(1, Math.round(D / step)), m = o.closed ? n : n + 1;
  for (let k = 0, i = 0; k < m; k++) { const d = Math.min(D, D * k / n); while (i < P.length - 2 && L[i + 1] < d) i++; const t = (d - L[i]) / (L[i + 1] - L[i] || 1), a = P[i], b = P[i + 1], u = d / D; lamp(g, mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), o.s || .1, typeof o.c === 'function' ? o.c(u, k) : o.c, o.k || 0, (o.ph || 0) + d * (o.w === undefined ? .5 : o.w), o.sp === undefined ? 1 : o.sp, o.a ? (typeof o.a === 'function' ? o.a(u) : o.a) : 0, (o.q || 0) + d * (o.qw || 0)); }
}
const glow = (g, c, p) => g.set('glow', c, p);
// なめらかな閉じた線
export const loop = (P, n = 5) => { const o = [], N = P.length; for (let i = 0; i < N; i++) { const p = [-1, 0, 1, 2].map(k => P[(i + k + N) % N]); for (let j = 0; j < n; j++) { const t = j / n, a = t * t, b = a * t; o.push([0, 1].map(e => .5 * (2 * p[1][e] + (p[2][e] - p[0][e]) * t + (2 * p[0][e] - 5 * p[1][e] + 4 * p[2][e] - p[3][e]) * a + (3 * p[1][e] - p[0][e] - 3 * p[2][e] + p[3][e]) * b))); } } return o; };

// 車体。a 上のふちを走る光、b 花づなの光、c すそと、ひだを上る光
function base(g, o) {
  body(g, { a: DARK, b: DARK2, d: [.16, .16, .34], e: DARK, v: IRON, vm: 'paint', f: [o.a, o.b, o.c], t: B.far ? [.2, .2, .4] : undefined }); if (B.far) { glow(g, o.a, 26); g.mould([[.1, .84], [.1, .9]], rim(16).map(p => [p[0], p[1]]), 0, true); glow(g, o.c, 20); g.mould([[.1, .08], [.1, .14]], rim(16).map(p => [p[0], p[1]]), 0, true); return; }
  const R = rim(96, .125).map(p => [p[0], .86, p[1]]); string(g, R, .165, { c: o.a, s: .105, k: 2, w: .52, sp: 1, closed: 1 }); string(g, rim(96, .15).map(p => [p[0], .115, p[1]]), .21, { c: o.c, s: .1, k: 0, closed: 1 });
  const N = 14, A = rim(N * 6, .19); for (let k = 0; k < N; k++) string(g, curve(t => { const p = A[(k * 6 + Math.round(t * 6)) % (N * 6)]; return [p[0], .74 - .27 * Math.sin(t * PI), p[1]]; }, 6), .13, { c: o.b, s: .085, k: 1, w: 2.3, ph: k * .37, sp: .5 });
  const F = rim(52, .12); for (let k = 0; k < 26; k++) { const p = F[(k * 2 + 1) % 52]; for (let j = 0; j < 3; j++) lamp(g, p[0], .2 + j * .115, p[1], .07, o.c, 3, k / 26 * 2 - j * .05, .35); }
  for (const [x, z] of SPOT) { glow(g, o.b, 16); g.at(x, DECK + .012, z, 0, () => g.lathe([[.36, 0], [.39, .006], [.42, 0]], 22)); }
}
function podium(g, c) { stand(g, DARK2, DARK, B.far ? undefined : GOLD); if (B.far) return; const [x, z, h] = LEAD; string(g, curve(t => [x + Math.sin(t * TAU) * .67, DECK + h, z + Math.cos(t * TAU) * .67], 24), .15, { c, s: .09, k: 4, w: 0 }); glow(g, c, 30); g.at(x, DECK + h + .012, z, 0, () => { g.push(RX(-PI / 2)); star(g, .42, .01, 5, .46); g.pop(); }); }
// ふちに電球のついた、光る星
function litStar(g, r, c, p = 34, k = 1, ph = 0) { glow(g, c, p); puff(g, r, r * .3); if (B.far) return; const P = starP(r * 1.04); string(g, P.map(q => [q[0], q[1], 0]), Math.max(.09, r * .28), { c: mix3(c, SNOW, .4), s: Math.max(.07, r * .2), k, w: 1.7, ph, sp: .6, closed: 1 }); }

// ============ 0 三日月と星 ============
const MOON = t => { const a = mix(.62, TAU - .62, t); return [Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0]; }, MR = t => .53 * Math.pow(Math.sin(clamp(t) * PI), .72) + .012;
function crescent(g) { // 支点は、三日月のまん中
  g.push(RZ(-.3)); g.push(T(.42, 0, 0)); glow(g, [1, .87, .52], 27); g.tube(curve(MOON, B.far ? 12 : 30), MR, B.far ? 7 : 16);
  if (!B.far) {
    for (const s of [1, -1]) { g.set('paint', [.42, .24, .2]); g.tube(curve(t => { const a = mix(-1.1, 1.1, t); return [-1.02 + Math.sin(a) * .17, .30 - Math.cos(a) * .12, s * .53]; }, 7), .03, 5); for (const e of [-1, 0, 1]) g.rod([-1.02 + e * .11, .19 + Math.abs(e) * .03, s * .525], [-1.02 + e * .16, .12 + Math.abs(e) * .05, s * .52], .016, 4); g.tube(curve(t => { const a = mix(-.9, 1.0, t); return [-.86 + Math.sin(a) * .2, -.16 - Math.cos(a) * .13, s * .5]; }, 7), .028, 5); glow(g, [1, .5, .42], 20); g.at(-1.16, -.02, s * .475, 0, () => { g.push(S(1, .8, .4)); g.sphere(.12, 10, 6); g.pop(); }); }
    for (const [f, k, c] of [[0, 2, SNOW], [1.0, 1, YEL], [-1.0, 1, YEL], [PI - .4, 0, WARM], [PI + .4, 0, WARM]]) string(g, curve(t => { const u = mix(.03, .97, t), a = mix(.62, TAU - .62, u), r = MR(u) * 1.03, n = [Math.cos(a), Math.sin(a)], q = Math.cos(f) * r; return [n[0] * (1.1 + q), n[1] * (1.1 + q), Math.sin(f) * r]; }, 40), .125, { c, s: k === 2 ? .12 : .09, k, w: .45, sp: .8 });
  }
  g.pop(); g.pop();
}
const NSTAR = [[1.3, 2.9, -1.35, .2], [-1.32, 3.1, -1.4, .24], [1.42, 4.0, -2.5, .28], [-1.45, 4.25, -2.35, .22], [.92, 5.02, -2.75, .24], [-.8, 5.12, -2.7, .28], [1.28, 2.6, -3.0, .22], [-1.3, 2.7, -3.0, .2]];
function moonlit(g) {
  base(g, { a: SNOW, b: YEL, c: BLUE }); podium(g, YEL); clouds(g, PUFF, [.17, .20, .44]);
  if (!B.far) for (const [i, [x, y, z, r]] of PUFF.entries()) for (const a of [0, PI / 2]) { let run = []; const put = () => { if (run.length > 1) string(g, run, .13, { c: i % 3 ? ICE : BLUE, s: .085, k: 5, w: .4, ph: i * .3, sp: 1.2 }); run = []; }; for (let k = 0; k <= 24; k++) { const t = mix(-.1, PI + .1, k / 24), q = Math.cos(t) * r * 1.02, p = [x + Math.cos(a) * q, y + Math.sin(t) * r * .86, z + Math.sin(a) * q]; if (p[1] > DECK && !PUFF.some(([X, Y, Z, R], j) => j !== i && Math.hypot(p[0] - X, (p[1] - Y) / .84, p[2] - Z) < R)) run.push(p); else put(); } put(); }
  NSTAR.forEach(([x, y, z, r], i) => { g.set('paint', IRON); g.tube(curve(t => [x * mix(.7, 1, Math.sin(t * PI / 2)), mix(1.3, y - r * .7, t), z], 6), .02, 5); g.at(x, y, z, x * .35, () => litStar(g, r, i & 1 ? YEL : [1, .95, .8], 36, 1, i * .31)); });
  g.set('paint', IRON); g.at(0, 0, -2.05, 0, () => g.lathe([[.2, 1.9], [.12, 2.15], [.1, 2.4]], 10)); if (B.far) return;
  for (const s of [1, -1]) for (const [a, b] of [[[s * .8, 5.0, -2.7], [s * 1.58, .98, -1.0]], [[s * .8, 5.0, -2.75], [s * 1.5, .98, -3.0]]]) { const P = curve(t => [mix(a[0], b[0], t) + s * .16 * Math.sin(t * PI), mix(a[1], b[1], t), mix(a[2], b[2], t)], 12); g.set('paint', IRON); g.tube(P, .01, 4); string(g, P, .17, { c: ICE, s: .085, k: 2, w: .3, ph: s * .2, sp: .7 }); }
}

// ============ 1 光の花園と、大きなちょうちょ ============
const WU = [[.0, .02], [.10, .30], [.34, .68], [.70, .88], [.95, .78], [.95, .46], [.72, .16], [.32, -.02]], WD = [[.02, -.02], [.34, -.06], [.62, -.24], [.66, -.52], [.48, -.76], [.28, -.72], [.14, -.46], [.05, -.22]], WS = 1.92;
const inner = (P, k, c) => P.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
function wing(q) { return g => { g.push(S(q, 1, 1)); for (const [P, c, C] of [[WU, [.55, .44], [[.30, .10, .44], VIO, PINK, YEL]], [WD, [.40, -.40], [[.26, .10, .42], BLUE, AQUA, MINT]]]) { const L = loop(P, B.far ? 2 : 4); [1, .80, .56, .30].forEach((k, i) => { const Q = inner(L, k, c).map(p => [p[0] * WS, p[1] * WS]); if (i) glow(g, C[i], [0, 13, 16, 26][i]); else g.set('paint', C[0]); g.push(RX(PI / 2)); for (const z of [.012 + i * .008, -.012 - i * .008]) g.poly(Q.map(p => [p[0], -p[1]]), z); g.pop(); if (i < 3 && !B.far) string(g, Q.map(p => [p[0], p[1], 0]), [.105, .13, .16][i], { c: i ? C[i + 1] : SNOW, s: [.12, .1, .09][i], k: 3, w: .22, ph: i * .18, sp: .45, closed: 1 }); }); } g.pop(); }; }
export const FLY = [0, 3.52, -2.05];
function garden(g) {
  base(g, { a: PINK, b: MINT, c: VIO }); podium(g, PINK); g.set('hedge', [.16, .3, .26]); g.at(0, DECK, -2.05, 0, () => g.lathe([[1.36, 0], [1.34, .5], [1.2, 1.0], [.86, 1.42], [.4, 1.62], [0, 1.66]], 20, { wave: [9, .03] }));
  flowers(g, 'glow', 15, [PINK, YEL, VIO, AQUA, [1, .6, .5]], (k, r, i) => { if (B.far) return; const c = [PINK, YEL, VIO, AQUA, [1, .6, .5]][(k * 2 + i) % 5], h = k === 2 ? r * 1.25 : k === 3 ? r * .36 : r * .12, q = k === 2 ? r * .62 : r * 1.0; string(g, curve(t => [Math.sin(t * TAU) * q, h, Math.cos(t * TAU) * q], 20), .15, { c: mix3(c, SNOW, .3), s: .09, k: 4, w: 0, ph: i % 2 * .5 }); lamp(g, 0, k === 2 ? r * .9 : r * .3, 0, .16, YEL, 5, i * .3, 1.4); });
  if (!B.far) { const R = rng(12); for (let i = 0; i < 70; i++) { const a = R.r(0, TAU), y = R.r(.1, 1.3), r = mix(1.38, .95, (y / 1.4) ** 2.2); lamp(g, Math.sin(a) * r, DECK + y, -2.05 + Math.cos(a) * r, .075, i % 3 ? MINT : [.8, 1, .5], 1, R(), R.r(.4, .9)); } }
  g.set('paint', IRON); g.at(FLY[0], 0, FLY[2], 0, () => g.cyl(.05, 2.4, 2.9, 7)); g.at(...FLY, 0, () => { g.set('paint', [.2, .1, .34]); g.lathe([[0, -.95], [.09, -.8], [.13, -.4], [.12, -.1], [.17, .1], [.17, .38], [.11, .5], [.17, .6], [.18, .74], [.1, .88], [0, .9]], 12); if (B.far) return; for (const s of [1, -1]) { const P = curve(t => [s * (.05 + .46 * t + .1 * Math.sin(t * PI)), .84 + .72 * t, .1 + .1 * t], 8); g.tube(P, .016, 4); string(g, P, .12, { c: YEL, s: .08, k: 2, w: .8, sp: 1 }); lamp(g, P[8][0], P[8][1], P[8][2], .2, YEL, 4); for (const z of [1]) lamp(g, s * .1, .72, .15, .1, SNOW); } for (let i = 0; i < 9; i++) for (const z of [.16, -.16]) lamp(g, 0, -.75 + i * .16, z, .1, i & 1 ? PINK : YEL, 2, i * .12, 1); });
}

// ============ 2 光の帆船 ============
function lightship(g) {
  base(g, { a: AQUA, b: SNOW, c: BLUE }); podium(g, AQUA); g.set('paint', DARK2, 30); sheet(g, B.far ? 6 : 14, B.far ? 6 : 12, (u, v) => hull(u, v * 2 - 1)); g.set('paint', IRON); g.poly(curve(t => hull(t, .84), 10).concat(curve(t => hull(1 - t, -.84), 10)).map(p => [p[0], p[2]]), 1.86); g.bbox(-.72, 1.9, -3.2, .72, 2.86, -2.62, .06); glow(g, WARM, 60); for (const s of [1, -1]) { g.at(s * .725, 2.44, -2.92, s * PI / 2, () => { g.push(RX(PI / 2)); g.lathe([[.17, 0], [0, .01]], 12); g.pop(); }); g.at(s * .33, 2.44, -3.205, PI, () => { g.push(RX(PI / 2)); g.lathe([[.17, 0], [0, .01]], 12); g.pop(); }); }
  waves(g, [.08, .2, .5], [.35, .75, .95], 'glow', 9); rig(g, IRON, GOLD); const tint = (u, v) => mix3(mix3([.62, .8, 1], [.72, .56, 1], v), SNOW, .35 * Math.sin(u * PI)); SAIL.forEach(([x, y, z, w, h, k]) => sail(g, x, y, z, w, h, k, tint, 'glow', 13)); g.at(0, 3.78, -1.33, 0, () => litStar(g, .5, YEL, 34, 4)); if (B.far) return;
  for (const s of [1, -1]) { string(g, curve(t => hull(t, s), 14), .13, { c: YEL, s: .12, k: 2, w: .5, sp: 1 }); for (const [v, c] of [[.86, SNOW], [.72, AQUA], [.58, BLUE]]) string(g, curve(t => { const p = hull(t, s * v); return [p[0] * 1.02, p[1], p[2]]; }, 14), .16, { c, s: .085, k: 5, w: .35, ph: v * 3, sp: 1.6 }); }
  for (const [x, y, z, w, h, k] of SAIL) { const f = (u, v) => [x + (u - .5) * w * mix(k, 1, v), y - v * h - .1 * Math.sin(u * PI) * v, z + .46 * Math.sin(u * PI) * Math.sin(v * PI * .86 + .28) * Math.min(1, w / 2) + .03]; string(g, curve(t => t < .25 ? f(t * 4, 0) : t < .5 ? f(1, (t - .25) * 4) : t < .75 ? f(1 - (t - .5) * 4, 1) : f(0, 1 - (t - .75) * 4), 32), .13, { c: SNOW, s: .105, k: 1, w: 1.3, sp: .5 }); for (const u of [.25, .5, .75]) string(g, curve(t => f(u, t), 8), .2, { c: ICE, s: .08, k: 5, w: .5, ph: u, sp: 1.4 }); }
  string(g, curve(t => [0, mix(2.0, 5.4, t), -1.86], 3), .17, { c: WARM, s: .09, k: 2, w: .4, sp: .9 }); string(g, [[0, 2.42, -.72], [0, 3.44, .76]], .14, { c: WARM, s: .09, k: 2, w: .4, sp: .9 }); lamp(g, 0, 5.52, -1.95, .3, YEL, 4); lamp(g, 0, 3.5, .8, .24, RED, 4, .5);
  for (const [a, b, n] of [[[0, 5.4, -1.93], [0, 3.46, .74], 0], [[0, 5.4, -1.97], [0, 2.98, -3.28], 1], [[0, 5.3, -1.95], [1.14, 2.1, -2.35], 2], [[0, 5.3, -1.95], [-1.14, 2.1, -2.35], 3], [[0, 5.3, -1.95], [1.14, 2.08, -1.6], 4], [[0, 5.3, -1.95], [-1.14, 2.08, -1.6], 5]]) { const P = curve(t => [mix(a[0], b[0], t), mix(a[1], b[1], t) - .1 * Math.sin(t * PI), mix(a[2], b[2], t)], 8); g.set('paint', IRON); g.tube(P, .01, 4); string(g, P, .17, { c: (u, k) => [PINK, YEL, MINT, ICE, VIO][k % 5], s: .1, k: 4, w: .9, ph: n * .2 }); }
  for (const [q, h, ph, c] of [[1.06, .3, 0, SNOW], [.95, .52, PI, AQUA]]) string(g, curve(t => { const a = t * TAU; return [Math.sin(a) * 1.55 * q, DECK + h + .11 * Math.sin(a * 14 + ph), -1.98 + Math.cos(a) * 1.46 * q]; }, 84), .13, { c, s: .1, k: 5, w: .5, sp: 2, a: .05, qw: 2.4 });
}
function leap(g) { for (const [s, o] of [[1, 0], [-1, PI / 3]]) for (let i = 0; i < 3; i++) { g.push(chain(RX(TAU * i / 3 + o), T(s * 1.53, 1.12, 0))); const c = [PINK, YEL, AQUA][(i + (s > 0 ? 0 : 1)) % 3]; glow(g, c, 22); g.push(S(.55, .8, 1)); g.push(RX(PI / 2)); g.lathe([[0, -.27], [.07, -.2], [.13, -.02], [.12, .12], [.05, .25], [0, .27]], 10); g.pop(); g.pop(); g.push(RY(PI / 2)); plate(g, [[.2, 0], [.4, .16], [.35, 0], [.4, -.16]], .03); plate(g, [[-.05, .08], [.1, .22], [.12, .08]], .03); g.pop(); if (!B.far) { string(g, curve(t => { const a = t * TAU; return [0, Math.cos(a) * .125, Math.sin(a) * .28]; }, 14), .12, { c: SNOW, s: .08, k: 0, closed: 0 }); lamp(g, .06, .04, .16, .07, SNOW); lamp(g, -.06, .04, .16, .07, SNOW); lamp(g, 0, .15, -.38, .08, c); lamp(g, 0, -.15, -.38, .08, c); } g.pop(); } }

// ============ 3 くらげの海 ============
function jelly(r, c, d, n) {
  return g => {
    const f = B.far; glow(g, c, 12); g.lathe([[r * 1.02, -r * .12], [r * 1.0, r * .05], [r * .93, r * .32], [r * .74, r * .62], [r * .44, r * .82], [0, r * .9]], f ? 10 : 28, { wave: f ? null : [9, .035] }); g.set('paint', [.14, .12, .34]); g.lathe([[r * .98, -r * .1], [r * .5, r * .08], [0, r * .12]], f ? 8 : 18); glow(g, d, 16); g.lathe([[r * 1.0, -r * .16], [r * 1.05, -r * .08], [r * 1.0, 0]], f ? 10 : 28, { wave: f ? null : [9, .035] });
    glow(g, d, 9); for (let i = 0; i < 4; i++) { const a = TAU * i / 4 + .4; sheet(g, 1, f ? 3 : 9, (u, v) => { const q = r * (.34 - .1 * v), w = (u - .5) * r * .26 * (1 - v * .6), b = a + v * 1.1; return [Math.sin(b) * q + Math.cos(b) * w, -v * r * 1.75, Math.cos(b) * q - Math.sin(b) * w]; }, { w: (u, v) => v * 60 }); }
    if (f) return; for (let i = 0; i < n; i++) { const a = TAU * i / n, R = r * .98; string(g, curve(t => [Math.sin(a) * R * (1 - .16 * t), -r * .14 - t * r * (1.75 + .3 * Math.sin(i * 2.4)), Math.cos(a) * R * (1 - .16 * t)], 8), .125, { c: u => mix3(c, d, u), s: .085, k: 2, w: .55, ph: i * .13, sp: .8, a: u => -.16 * u * u - .001, q: i * .9, qw: 1.7 }); }
    for (let i = 0; i < 9; i++) { const a = TAU * i / 9; string(g, curve(t => { const b = mix(.06, 1.42, t); return [Math.sin(a) * r * Math.sin(b) * 1.03, r * (.92 * Math.cos(b) - .03), Math.cos(a) * r * Math.sin(b) * 1.03]; }, 8), r * .2, { c: SNOW, s: .08, k: 2, w: .6 / r, ph: 0, sp: -.6 }); } string(g, curve(t => [Math.sin(t * TAU) * r * 1.06, -r * .08, Math.cos(t * TAU) * r * 1.06], 30), .115, { c: SNOW, s: .1, k: 4, w: 0 });
  };
}
export const JELLY = [[0, 4.42, -2.1, .98, PINK, VIO, 12], [.92, 3.18, -1.5, .5, AQUA, BLUE, 8], [-.94, 3.62, -1.55, .56, VIO, PINK, 8], [.98, 3.9, -2.85, .44, YEL, PINK, 7], [-.96, 2.95, -2.8, .42, MINT, AQUA, 7]];
function coral(g, x, z, h, c, seed) { // 枝さんご
  const R = rng(seed), go = (p, d, l, r, n) => { const q = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; g.set('paint', mix3(DARK2, c, .35)); g.tube([p, q], t => r * (1 - .3 * t), 6); string(g, [p, q], .12, { c, s: .085, k: 5, w: .6, ph: seed * .3 + n * .2, sp: 1.3 }); if (!n) { glow(g, c, 34); ball(g, ...q, r * 1.1, 1, 8); lamp(g, ...q, .15, mix3(c, SNOW, .4), 4, seed * .5); return; } for (const s of [1, -1]) { const e = norm([d[0] + s * R.r(.35, .8), d[1] + .2, d[2] + s * R.r(-.6, .6)]); go(q, e, l * R.r(.62, .8), r * .7, n - 1); } }; go([x, DECK, z], norm([R.r(-.12, .12), 1, R.r(-.12, .12)]), h * .42, .075, B.far ? 1 : 2);
}
function seabed(g) {
  base(g, { a: AQUA, b: PINK, c: BLUE }); podium(g, AQUA); g.set('paint', [.16, .2, .42], 60); g.at(0, DECK, -2.1, 0, () => g.lathe([[1.42, 0], [1.3, .16], [.9, .34], [.4, .46], [0, .5]], 20, { wave: [7, .05] })); for (const [x, y, z, r] of JELLY) { g.set('paint', IRON); g.tube([[x * .82, DECK + .1, z], [x * .95, mix(DECK, y, .5), z], [x, y + r * .3, z]], .022, 5); }
  coral(g, 1.15, -1.08, 1.5, PINK, 3); coral(g, -1.12, -1.08, 1.3, YEL, 5); coral(g, 1.25, -2.3, 1.2, MINT, 8); coral(g, -1.28, -2.25, 1.45, [1, .55, .4], 11); coral(g, .3, -3.1, 1.3, AQUA, 14);
  if (B.far) return; const R = rng(9); for (let i = 0; i < 46; i++) { const a = R.r(0, TAU), r = R.r(.2, 1.45); lamp(g, Math.sin(a) * r, R.r(1.4, 5.3), -2.1 + Math.cos(a) * Math.min(r, 1.2), R.r(.06, .11), i & 1 ? ICE : SNOW, 1, R(), R.r(.3, .7), .08, R.r(0, 6)); }
  for (const s of [1, -1]) { g.push(chain(T(s * .62, DECK + .22, -.98), RY(s * .5), RX(-.5))); glow(g, YEL, 14); g.push(S(1, .5, 1)); g.lathe([[.3, 0], [.26, .16], [.12, .3], [0, .32]], 16, { wave: [8, .09] }); g.pop(); string(g, curve(t => [Math.sin(t * TAU) * .31, .03, Math.cos(t * TAU) * .31], 18), .13, { c: YEL, s: .08, k: 1, w: 1.7, sp: .5 }); g.pop(); }
}

// ============ 4 光の竜 ============
const TAIL = [[1.38, 2.55, -3.2], [1.5, 1.95, -2.85], [1.22, 1.42, -2.0], [.5, 1.28, -1.15], [-.5, 1.36, -1.12], [-1.22, 1.62, -1.85], [-1.05, 1.98, -2.8], [-.1, 2.32, -3.15], [.92, 2.68, -2.6], [.86, 3.14, -1.75], [.1, 3.6, -1.62], [-.32, 4.1, -2.1], [-.1, 4.62, -1.98], [0, 4.86, -1.42], [0, 4.86, -1.05]];
const spine = (P, n) => { const o = [], N = P.length - 1; for (let i = 0; i <= n; i++) { const t = i / n * N, k = Math.min(N - 1, Math.floor(t)), f = t - k, p = [-1, 0, 1, 2].map(j => P[clamp(k + j, 0, N)]), a = f * f, b = a * f; o.push([0, 1, 2].map(e => .5 * (2 * p[1][e] + (p[2][e] - p[0][e]) * f + (2 * p[0][e] - 5 * p[1][e] + 4 * p[2][e] - p[3][e]) * a + (3 * p[1][e] - p[0][e] - 3 * p[2][e] + p[3][e]) * b))); } return o; };
const GIRTH = t => .06 + .27 * Math.pow(Math.sin(Math.min(1, t * 1.25 + .02) * PI / 2), .8) * (t > .8 ? 1 - (t - .8) * .9 : 1);
export const HEAD = [0, 4.84, -1.08];
function serpent(g) {
  base(g, { a: VIO, b: AQUA, c: PINK }); podium(g, VIO); const f = B.far, P = spine(TAIL, f ? 26 : 84), n = P.length - 1; g.set('paint', [.16, .16, .46], 20); g.tube(P, GIRTH, f ? 6 : 12);
  const up = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), k = d[1]; let u = norm([-d[0] * k, 1 - d[1] * k, -d[2] * k]); if (Math.abs(k) > .75) { const o = norm([P[i][0], 0, P[i][2] + 2.05]), m = o[0] * d[0] + o[2] * d[2]; const w = norm([o[0] - d[0] * m, -d[1] * m, o[2] - d[2] * m]), h = (Math.abs(k) - .75) * 4; u = norm([mix(u[0], w[0], h), mix(u[1], w[1], h), mix(u[2], w[2], h)]); } return [u, [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], d]; };
  const side = (i, a, k = 1.05) => { const [u, x] = up(i), r = GIRTH(i / n) * k, c = Math.cos(a) * r, s = Math.sin(a) * r; return [P[i][0] + u[0] * c + x[0] * s, P[i][1] + u[1] * c + x[1] * s, P[i][2] + u[2] * c + x[2] * s]; };
  for (let i = f ? 2 : 2; i < n - 1; i += f ? 3 : 2) { const [u, , d] = up(i), r = GIRTH(i / n), b = side(i, 0, .9), h = r * .85; glow(g, mix3(PINK, YEL, i / n), 20); const q = [b[0] + u[0] * h - d[0] * h * .5, b[1] + u[1] * h - d[1] * h * .5, b[2] + u[2] * h - d[2] * h * .5], w = r * .42; g.tri3([b[0] - d[0] * w, b[1] - d[1] * w, b[2] - d[2] * w], [b[0] + d[0] * w, b[1] + d[1] * w, b[2] + d[2] * w], q); if (!f) lamp(g, ...q, .11, mix3(PINK, YEL, i / n), 2, i / n * 3, 1); }
  { const t = P[0], d = norm([P[0][0] - P[2][0], P[0][1] - P[2][1], P[0][2] - P[2][2]]); glow(g, YEL, 26); for (const s of [-1, 0, 1]) { const e = [t[0] + d[0] * .5 + s * .1, t[1] + d[1] * .42 + (s ? 0 : .1), t[2] + d[2] * .5 + s * .24]; g.tri3([t[0], t[1] - .05, t[2]], [t[0], t[1] + .06, t[2]], e); if (!f) string(g, [t, e], .12, { c: YEL, s: .1, k: 4, w: 0 }); } }
  g.set('paint', IRON); g.at(0, DECK, -2.05, 0, () => g.lathe([[.34, 0], [.3, .1], [.12, .3], [.1, 2.0], [.3, 2.15], [.34, 2.3]], 12)); glow(g, [.75, .9, 1], 17); g.at(0, DECK + 2.62, -2.05, 0, () => g.sphere(.4, 16, 10)); if (f) return; // まん中の、星の玉
  for (let k = 0; k < 3; k++) string(g, curve(t => { const a = t * TAU, q = [Math.cos(a) * .43, Math.sin(a) * .43, 0], b = k * PI / 3; return [q[0] * Math.cos(b), DECK + 2.62 + q[1], -2.05 + q[0] * Math.sin(b)]; }, 20), .13, { c: SNOW, s: .09, k: 1, w: 1.9, ph: k * .3, sp: .7, closed: 1 });
  for (const [a, c, s, k] of [[.62, AQUA, .1, 3], [-.62, AQUA, .1, 3], [1.25, ICE, .09, 2], [-1.25, ICE, .09, 2], [1.9, VIO, .08, 5], [-1.9, VIO, .08, 5]]) string(g, P.map((_, i) => side(i, a)).slice(2), .13, { c, s, k, w: k === 3 ? .16 : .42, sp: k === 3 ? .5 : .9 });
  for (const s of [1, -1]) for (const [x, z] of [[s * 1.45, -1.0], [s * 1.46, -3.0]]) g.at(x, DECK, z, 0, () => { const roll = (t, k) => { if (t < .2) { const q = 1 - t / .2; return [.25 + .16 * q * q, .36 * (1 - q)]; } const q = (t - .2) / .8, a = q * 5.6, r = k * (1 - q * .8); return [Math.cos(a) * r - .05, .36 + Math.sin(a) * r]; }; glow(g, BLUE, 8); g.push(RY(z)); sheet(g, f ? 6 : 12, 2, (u, v) => { const q = roll(clamp(u), .3); return [q[0], q[1], (v - .5) * .2]; }); g.pop(); string(g, curve(t => { const q = roll(t, .31); return [q[0] * Math.cos(z), q[1], -q[0] * Math.sin(z)]; }, 18), .12, { c: ICE, s: .085, k: 2, w: .9, sp: .8 }); });
}
function dragonHead(g) { // 支点は首のつけ根。+z を向く
  const f = B.far; g.set('paint', [.18, .18, .5], 20); g.at(0, .06, .14, 0, () => { g.push(S(1, .86, 1.15)); g.sphere(.36, 14, 9); g.pop(); }); g.at(0, -.02, .56, 0, () => { g.push(chain(S(1, .7, 1.1), RX(PI / 2))); g.lathe([[.27, -.2], [.26, .05], [.23, .2], [.13, .3], [0, .32]], 14); g.pop(); }); g.set('paint', [.12, .1, .3]); g.at(0, -.2, .42, 0, () => { g.push(chain(RX(.16), S(1, .34, 1.15), RX(PI / 2))); g.lathe([[.22, -.24], [.21, .1], [.13, .28], [0, .32]], 12); g.pop(); });
  g.set('brass', GOLD); for (const s of [1, -1]) { const H = curve(t => [s * (.17 + .28 * t), .32 + .5 * Math.sin(t * 1.5), -.02 - .55 * t + .12 * t * t], f ? 3 : 8); g.tube(H, t => .065 * (1 - t) + .012, 7); if (!f) string(g, H, .11, { c: YEL, s: .095, k: 2, w: .7, sp: 1 }); }
  for (const s of [1, -1]) { glow(g, YEL, 58); g.at(s * .235, .2, .4, s * .7, () => { g.push(S(1, .82, .5)); g.sphere(.1, 10, 7); g.pop(); g.set('paint', [.05, .03, .1]); g.at(0, 0, .042, 0, () => { g.push(S(.42, 1, .5)); g.sphere(.062, 8, 6); g.pop(); }); }); glow(g, PINK, 22); for (let i = 0; i < 5; i++) { const a = mix(-.9, .95, i / 4), l = .5 - .06 * Math.abs(i - 2); g.push(chain(T(s * .3, .06, -.02), RY(s * -.45), RZ(s * (PI / 2 - a) - PI / 2 * 0))); g.tri3([-.055, 0, 0], [.055, 0, 0], [0, 0, 0]); g.pop(); const e = [s * (.3 + Math.cos(a) * l * .62), .05 + Math.sin(a) * l, -.12 - .28 * Math.cos(a)]; g.tri3([s * .29, .02 + Math.sin(a) * .16, .1], [s * .29, .14 + Math.sin(a) * .16, -.02], e); if (!f) string(g, [[s * .33, .06 + Math.sin(a) * .16, .04], e], .11, { c: i & 1 ? PINK : YEL, s: .085, k: 3, w: .3, ph: i * .1, sp: .6 }); } if (f) continue; const W = curve(t => [s * (.2 + .52 * Math.sin(t * 2)), -.02 - .1 * Math.sin(t * 5), .74 - .1 * t - .55 * t * t], 10); g.set('brass', GOLD); g.tube(W, t => .018 * (1 - t) + .006, 4); string(g, W, .1, { c: AQUA, s: .08, k: 2, w: .7, sp: 1, a: .035, qw: 4 }); lamp(g, s * .1, .13, .84, .07, RED, 5); for (let i = 0; i < 5; i++) lamp(g, s * (.27 - i * .022), -.09, .46 + i * .09, .055, SNOW); string(g, [[s * .3, .26, .14], [s * .24, .33, .4], [s * .12, .22, .66], [s * .1, .15, .84]], .1, { c: AQUA, s: .085, k: 3, w: .3, sp: .5 }); }
}

// 夜の姿：DAY と同じ並び
export const NIGHTS = [
  { m: moonlit, p: [{ f: crescent, at: [0, 3.62, -2.02], k: 'cradle' }] },
  { m: garden, p: [{ f: wing(1), at: [.1, FLY[1], FLY[2]], k: 'flapL' }, { f: wing(-1), at: [-.1, FLY[1], FLY[2]], k: 'flapR' }] },
  { m: lightship, p: [{ f: leap, at: [0, 1.12, -2.0], k: 'wheel' }] },
  { m: seabed, p: JELLY.map(([x, y, z, r, c, d, n], i) => ({ f: jelly(r, c, d, n), at: [x, y, z], k: 'bob' + i })) },
  { m: serpent, p: [{ f: dragonHead, at: HEAD, k: 'nod' }] },
];

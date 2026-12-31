// 園をぐるりと囲む柵。石の台座に鉄の格子を立て、石の門柱でつなぐ。入口は入園ゲートと、花時計の村の駅だけ
import { star } from './arch.js';
import { COL } from './props.js';
import { VS } from './canal-path.js';
import { PI, TAU, T, S, RY, chain, clamp, mix } from './math.js';
const IR = [.12, .22, .23], ST = [.95, .92, .85];
// 園の内と外の境。歩けるのは内側だけ（南へ張り出した所は、ゲートの外の駅前）
const RING = [[-206, 150], [-206, -170], [-170, -204], [-90, -208], [90, -208], [170, -204], [206, -170], [206, 150], [170, 168], [46, 168], [46, 247.05], [-46, 247.05], [-46, 168], [-170, 168]];
// 北の柵の外へ、花時計の村の駅の岸壁までを張り出させる
export const BOUND = [...RING.slice(0, 4), [VS.x0, -208], [VS.x0, VS.q + .45], [VS.x1, VS.q + .45], [VS.x1, -208], ...RING.slice(4)];
const OUT = .45, line = () => { // 柵を立てる線：右の翼の端から園をひと回りして左の翼の端まで
  const B = RING, P = [[34.1, 168], B[8], B[7], B[6], B[5], B[4], B[3], B[2], B[1], B[0], B[13], [-34.1, 168]], n = P.length, N = P.map((p, i) => { const f = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }; const u = f(P[Math.max(0, i - 1)], P[Math.max(1, i)]), v = f(P[Math.min(n - 2, i)], P[Math.min(n - 1, i + 1)]), m = [u[0] + v[0], u[1] + v[1]], q = 2 / (m[0] * m[0] + m[1] * m[1]); return i === 0 || i === n - 1 ? [0, 0] : [m[0] * q, m[1] * q]; });
  return P.map((p, i) => [p[0] + N[i][0] * OUT, p[1] + N[i][1] * OUT]);
};
export const FENCE = line();
// 柵からの距離（植木をよけるのに使う）
export const fenceD = (x, z) => { let b = 1e9; for (let i = 0; i < FENCE.length - 1; i++) { const a = FENCE[i], c = FENCE[i + 1], ex = c[0] - a[0], ez = c[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)); b = Math.min(b, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t)); } return b; };
export function fenceProtos(W) {
  const L = 4, rise = x => .26 * Math.sin(clamp(x / L) * PI), base = (g, far) => { g.set('ashlar', ST); g.box(0, -.4, -.2, L, .42, .2, { skip: 'yxX' }); if (!far) { g.set('lime', [.97, .95, .89]); g.box(0, .42, -.25, L, .5, .25, { skip: 'xX' }); } };
  const rail = (g, y, h, w, n, k = 0) => { for (let i = 0; i < n; i++) { const a = L * i / n, b = L * (i + 1) / n; k ? g.beam([a, y + rise(a) * k, 0], [b, y + rise(b) * k, 0], w, h) : i || g.box(0, y - h / 2, -w / 2, L, y + h / 2, w / 2, { skip: 'xX' }); } };
  // 平たい棒。表と裏だけを張る（中くらいの距離から先）
  const slat = (g, x, y0, y1, w) => { g.quad([x - w, y0, .012], [x + w, y0, .012], [x + w, y1, .012], [x - w, y1, .012]); g.quad([x + w, y0, -.012], [x - w, y0, -.012], [x - w, y1, -.012], [x + w, y1, -.012]); };
  const n = 25;
  W.proto('fence', 2.6, 330, [
    { d: 26, op: g => { base(g); g.set('iron', IR); rail(g, .66, .05, .05, 1); rail(g, 1.72, .045, .045, 8, 1); rail(g, 2.02, .06, .055, 8, 1); for (let i = 0; i < n; i++) { const x = (i + .5) * L / n, y = 2.02 + rise(x), t = i % 2 ? .13 : .24; g.box(x - .013, .5, -.013, x + .013, y + t, .013, { skip: 'yY' }); g.at(x, y + t, 0, 0, () => g.lathe([[.018, 0], [.036, .05], [0, .16]], 4)); } for (let i = 0; i < n - 1; i += 2) { const x = (i + 1) * L / n, y = 1.87 + rise(x); g.at(x, y, 0, 0, () => { let p = null; for (let k = 0; k <= 8; k++) { const a = k / 8 * TAU, q = [Math.sin(a) * .1, Math.cos(a) * .1, 0]; if (p) g.beam(p, q, .02, .018, [0, 0, 1]); p = q; } }); } g.set('brass', COL.brass); g.at(L / 2, 1.18, 0, 0, () => star(g, .27, .05, 8)); g.set('iron', IR); g.at(L / 2, 1.18, 0, 0, () => { let p = null; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU, q = [Math.sin(a) * .36, Math.cos(a) * .36, 0]; if (p) g.beam(p, q, .035, .035, [0, 0, 1]); p = q; } }); } },
    { d: 78, op: g => { base(g); g.set('iron', IR); rail(g, .66, .05, .05, 1); rail(g, 1.72, .045, .045, 4, 1); rail(g, 2.02, .06, .055, 4, 1); for (let i = 0; i < n; i++) { const x = (i + .5) * L / n; slat(g, x, .5, 2.02 + rise(x) + (i % 2 ? .24 : .36), .016); } g.set('brass', COL.brass); g.at(L / 2, 1.18, 0, 0, () => star(g, .3, .05, 4)); } },
    { d: 1e9, op: g => { base(g, 1); g.set('iron', IR); rail(g, 1.98, .1, .05, 2, 1); for (let i = 0; i < 13; i++) { const x = (i + .5) * L / 13; slat(g, x, .42, 2.0 + rise(x) + .24, .026); } } }], 1.2);
  const pier = (lamp, far) => g => { const s = .34; g.set('ashlar', ST); if (far) { g.box(-s, -.4, -s, s, 2.5, s, { skip: 'y' }); } else { g.bbox(-s - .08, -.4, -s - .08, s + .08, .55, s + .08, .03); g.bbox(-s, .55, -s, s, 2.42, s, .02); g.set('lime', [.97, .95, .89]); g.box(-s - .1, 2.42, -s - .1, s + .1, 2.55, s + .1); g.prism(4, s * 1.55, 2.55, .12, 2.76); }
    if (lamp) { g.set('iron', COL.iron); g.lathe([[.07, 2.7], [.05, 2.8], [.12, 2.86], [.12, 2.9]], far ? 4 : 8); g.set('glow', [1, .85, .58], 108); g.prism(far ? 4 : 6, .13, 2.9, .19, 3.3); g.set('iron', COL.iron); g.lathe([[.26, 3.29], [.22, 3.36], [.08, 3.48], [.02, 3.62]], far ? 4 : 10); } else if (!far) { g.set('brass', COL.brass); g.lathe([[.05, 2.72], [.09, 2.76], [.04, 2.84], [.04, 2.9]], 8); g.at(0, 3.08, 0, 0, () => star(g, .22, .06, 8)); } };
  W.proto('pier', 2.0, 330, [{ d: 45, op: pier(0) }, { d: 1e9, op: pier(0, 1) }], 1.3); W.proto('pierL', 2.2, 420, [{ d: 45, op: pier(1) }, { d: 1e9, op: pier(1, 1) }], 1.6);
}
export function buildFence(W) {
  W.use('fence', 60); for (const s of [-1, 1]) W.solid(s < 0 ? -47 : 33.9, 167.6, s < 0 ? -33.9 : 47, 170, -5, 40); // 券売所から広場のはしまで
  let k = 0; const I = [1, 1, 1];
  for (let i = 0; i < FENCE.length - 1; i++) { const a = FENCE[i], b = FENCE[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(l / 8.2) * 2), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), s = l / n / 4; for (let j = 0; j < n; j++) { const p = [mix(a[0], b[0], j / n), mix(a[1], b[1], j / n)], gap = p[1] < -208 && p[0] < VS.x1 + .1 && p[0] > VS.x0 + .1; /* 駅の所は、駅の建物と柵がつなぐ */ if (!gap) W.putM('fence', chain(T(p[0], 0, p[1]), RY(ry), S(s, 1, 1)), I, 1); if (j % 2 === 0 && (!gap || p[0] > VS.x1 - .1)) { const lamp = k++ % 3 === 0; W.putM(lamp ? 'pierL' : 'pier', chain(T(p[0], 0, p[1]), RY(ry)), I, 1); if (lamp) { W.bulb(p[0], 3.1, p[1], .3, [1, .8, .5]); if (k % 2) W.light(p[0], 3.4, p[1], 7, [5, 3.7, 2.2]); } } } }
  for (const p of [FENCE[FENCE.length - 1]]) W.putM('pierL', T(p[0], 0, p[1]), I, 1);
}

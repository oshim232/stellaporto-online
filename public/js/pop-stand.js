// ポップコーン屋台：味、場所、首から下げる入れ物（屋台ごとに形がちがう）、屋台の造形
import { star } from './arch.js';
import { signQ, F } from './signs.js';
import { COL } from './props.js';
import { PI, TAU, T, S, RX, RY, RZ, mmul, chain, rng, norm } from './math.js';
const GOLD = COL.brass, CREAM = [.98, .94, .84];

// 味：名前、ひとこと、色。並びは share.js の TASTES と合わせる（増やすときは、うしろに足す）
export const TASTE = [
  { n: 'しお', d: '港の海からとれた塩の、あきない味', c: [1, .97, .9] },
  { n: 'キャラメル', d: 'こがしたお砂糖の、香ばしいあまさ', c: [.95, .72, .42] },
  { n: 'はちみつバター', d: 'とろりとしたはちみつを、ひとさじ', c: [1, .85, .5] },
  { n: '星屑ココア', d: 'カフェ・コメットのココアをたっぷり', c: [.64, .44, .33] },
  { n: '夜空ぶどう', d: '夜空の色をした、あまずっぱい味', c: [.78, .63, .95] },
  { n: 'しょうゆバター', d: '灯台パンのバターに、しょうゆを少し', c: [.97, .79, .53] },
  { n: 'メープル', d: '霧の森のかえでの、やさしいあまさ', c: [.9, .62, .42] },
  { n: 'いちごミルク', d: '曲芸テントで人気の、ピンクの味', c: [1, .69, .76] },
  { n: '彗星ソーダ', d: 'しゅわっとはじける、彗星の尾の味', c: [.62, .86, .99] },
  { n: 'まっちゃ', d: '花時計の庭でつんだ、お茶の味', c: [.71, .83, .5] },
];

// 屋台：k 入れ物の形、f そこだけの味、c 車体の色。front() は、お客さんが立つ所
export const STANDS = [
  { id: 'gate', n: '入園ゲート', x: 15, z: 132.8, ry: -.64, k: 0, f: 2, c: [.8, .2, .23] },
  { id: 'gal', n: 'グランド・ガレリア', x: -3.7, z: 61.3, ry: .5, k: 1, f: 3, c: [.17, .43, .45] },
  { id: 'hub', n: '天球広場', x: 15, z: 38.6, ry: -.5, k: 2, f: 4, c: [.2, .27, .54] },
  { id: 'harbor', n: '帆影の港', x: -75, z: 88, ry: .7, k: 3, f: 5, c: [.2, .45, .66] },
  { id: 'forest', n: '霧嶺の森', x: -86.2, z: -75, ry: 1.45, k: 4, f: 6, c: [.3, .47, .3] },
  { id: 'fair', n: 'からくり遊園・回転木馬', x: 100, z: 38, ry: .4, k: 5, f: 7, c: [.9, .43, .52] },
  { id: 'fair2', n: 'からくり遊園・空中ブランコ', x: 118, z: 70, ry: 2, k: 5, f: 7, c: [.9, .43, .52] },
  { id: 'sky', n: '宙の工房', x: 99, z: -49.4, ry: PI + .12, k: 6, f: 8, c: [.4, .68, .8] },
  { id: 'village', n: '花時計の村', x: 13.2, z: -138.6, ry: -.6, k: 7, f: 9, c: [.5, .64, .33] },
];
export const front = (s, d = 1.85) => [s.x + Math.sin(s.ry) * d, s.z + Math.cos(s.ry) * d];

// 入れ物の寸法（m）。w d ポップコーンの山の半径（横・奥）、y 口の高さ、low 食べ終わりまでに中身が下がる深さ、lug ひもを付ける所 [横, 高さ]、b 中心から背中側の面まで、cord ひもの色
export const TUB = [
  { n: 'しましまバケツ', w: .099, d: .099, y: .200, low: .14, lug: [.113, .186], b: .108, cord: [.76, .17, .2] },
  { n: '旅のトランク', w: .108, d: .056, y: .150, low: .10, lug: [.128, .128], b: .084, cord: [.5, .31, .19] },
  { n: 'ちいさな天球儀', w: .073, d: .073, y: .172, low: .11, lug: [.121, .118], b: .108, cord: [.2, .27, .54] },
  { n: '港のたる', w: .088, d: .088, y: .196, low: .14, lug: [.106, .172], b: .106, cord: [.93, .89, .78] },
  { n: 'きのこの切り株', w: .080, d: .080, y: .196, low: .14, lug: [.104, .176], b: .098, cord: [.36, .5, .28] },
  { n: 'サーカスのたいこ', w: .101, d: .101, y: .196, low: .14, lug: [.118, .184], b: .114, cord: [.98, .8, .36] },
  { n: 'ほうき星ロケット', w: .074, d: .074, y: .204, low: .14, lug: [.092, .184], b: .098, cord: [.93, .47, .24] },
  { n: '花時計の花かご', w: .096, d: .096, y: .176, low: .12, lug: [.112, .164], b: .112, cord: [.45, .6, .32] },
];

// ============ 造形の部品 ============
const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm), I = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]; return { V, I }; })();
// まるい粒（12頂点）。sy: 上下のつぶし
function puff(g, x, y, z, r, c, sy = 1, ao) { if (c) g.color(c); const id = ICO.V.map(v => g.v(x + v[0] * r, y + v[1] * r * sy, z + v[2] * r, v[0], v[1], v[2], 1, 0, 0, v[0] * .1, v[1] * .1, ao)); for (let i = 0; i < 60; i += 3) g.t(id[ICO.I[i]], id[ICO.I[i + 1]], id[ICO.I[i + 2]]); }
// はじけた1つぶ：黄色みのある芯から、大きさのちがう白いふくらみが n こ張り出す。up: 上へ寄せる度合い
function corn(g, R, x, y, z, r, n = 4, ao = 1, up = 0) {
  const a0 = R.r(0, TAU); if (n > 2) puff(g, x, y, z, r * .5, [1, .9, .66], 1, ao * .8); for (let i = 0; i < n; i++) { const e = (i + .5) / n * (1.7 - up) - .85 + up, h = Math.sqrt(Math.max(0, 1 - e * e)), a = a0 + i * 2.4 + R.r(-.4, .4), q = r * R.r(.34, .56), d = r * (.98 - q / r); puff(g, x + Math.sin(a) * h * d, y + e * d, z + Math.cos(a) * h * d, q, [1, R.r(.965, 1), R.r(.9, .98)], 1, ao); }
  if (n > 3 && R() < .5) puff(g, x + Math.sin(a0 + 1) * r * .5, y + r * .3, z + Math.cos(a0 + 1) * r * .5, r * .2, [.84, .62, .34], .7, ao);
}
// 半径1の山
function heap(g, N, n) { const R = rng(12); g.set('plaster', [1, .93, .78]); g.lathe([[.97, -.3], [.95, -.06], [.72, .08], [.38, .18], [0, .22]], 10, {}); for (let i = 0; i < N; i++) { const t = (i + .4) / N, r = Math.sqrt(t) * .86, a = i * 2.39996; corn(g, R, Math.sin(a) * r, .40 * (1 - r * r) + R.r(-.03, .09) - .04, Math.cos(a) * r, .25 * R.r(.84, 1.2), n, .7 + .3 * (1 - r * .5), .35); } }
// ガラスの箱の中の大きな山（横 .62・奥 .33・高さ .36 m）
function mound(g, N, n) { const R = rng(31), h = r => .30 * Math.pow(Math.max(0, 1 - r ** 2.4), .75), P = [0, .3, .5, .66, .8, .9, .97, 1].map(r => [r, Math.max(0, h(r) - .03 * (1 - r))]).reverse(); g.set('plaster', [.96, .83, .61]); g.push(S(.61, 1, .32)); g.lathe(P, 18); g.pop(); const m = Math.round(N * .23), m2 = m * 2; for (let i = 0; i < N; i++) { const rim = i < m2, r = i < m ? R.r(.96, .99) : rim ? R.r(.87, .92) : Math.sqrt((i - m2 + .5) / (N - m2)) * .83, a = rim ? (i + (i < m ? 0 : .5)) / m * TAU : i * 2.39996, x = Math.sin(a) * r, z = Math.cos(a) * r; /* すそは傾きが急なので、ふちに沿って2周並べる */ corn(g, R, x * .60, h(r) + R.r(.002, .020), z * .312, R.r(.056, .074), n, .74 + .26 * (1 - r), .3); } }
const ring = (g, R, r, m = 24, k = 5) => { const P = []; for (let i = 0; i < m; i++) { const a = i / m * TAU; P.push([Math.sin(a) * R, 0, Math.cos(a) * R]); } g.tube(P, r, k, true); };
// 色ちがいの板をぐるりと並べた筒
const staves = (g, prof, n, cols, seg = 2) => { for (let i = 0; i < n; i++) { g.color(cols[i % cols.length]); g.lathe(prof, seg, { a0: i / n * TAU, a1: (i + 1) / n * TAU, wave: [0, 0] }); } };
const well = (g, r0, r1, y, c = [.96, .88, .74]) => { g.set('plaster', c); g.lathe([[0, .028], [r0, .028], [r0, .028], [r1, y]], 14); }; // 内がわ
const lip = (g, r, y, t = .008) => g.lathe([[r - t * .6, y - t], [r + t, y - t * .6], [r + t, y + t * .4], [r, y + t], [r - t * .8, y + t * .3]], 22);
const lugs = (g, k) => { const [x, y] = TUB[k].lug; g.set('brass', GOLD); for (const s of [-1, 1]) g.at(s * x, y, 0, 0, () => { g.push(RZ(PI / 2)); ring(g, .0105, .0036, 9, 4); g.pop(); puff(g, -s * .009, 0, 0, .0075, GOLD); }); };
const badge = (g, y, z, r, tilt = 0, n = 5) => { g.set('brass', GOLD); g.push(chain(T(0, y, z), RX(tilt))); star(g, r, r * .34, n, .5); g.pop(); };

// 入れ物。q: 1 近くで見る形、0 遠くの形
const BUILD = [
  (g, q) => { // しましまのバケツ
    const P = [[.074, 0], [.081, .005], [.104, .192]], c = [[.82, .15, .18], CREAM]; g.set('paint', c[0], 60); staves(g, P, q ? 16 : 8, c, q ? 2 : 1); well(g, .074, .099, .192); g.set('brass', GOLD); lip(g, .103, .196); if (!q) return; g.lathe([[.0775, .001], [.0845, .004], [.0855, .014], [.083, .016]], 22); badge(g, .102, .096, .043, -.12); lugs(g, 0);
  },
  (g, q) => { // 旅行かばん
    const w = .117, h = .148, d = .064, L = [.6, .36, .21], D = [.36, .2, .12]; g.set('paint', L, 95); g.box(-w, 0, -d, w, h, d, { skip: 'Y' }); g.set('plaster', [.93, .8, .6]); g.box(-w + .006, .02, -d + .006, w - .006, h, d - .006, { skip: 'Yy' }); g.quad([-w + .006, .03, d - .006], [w - .006, .03, d - .006], [w - .006, .03, -d + .006], [-w + .006, .03, -d + .006]); if (!q) { g.set('paint', L, 95); g.box(-w, h, -d - .016, w, h + .1, -d, {}); return; }
    g.push(chain(T(0, h, -d), RX(-.10))); g.set('paint', L, 95); g.bbox(-w, 0, -.024, w, .112, 0, .007); g.set('plaster', [.93, .8, .6]); g.quad([-w + .012, .012, .001], [w - .012, .012, .001], [w - .012, .1, .001], [-w + .012, .1, .001]); g.pop();
    g.set('paint', D, 80); for (const x of [-.066, .066]) { g.box(x - .012, -.003, -d - .003, x + .012, h, d + .004, { skip: 'Y' }); } g.box(-w - .003, h - .014, -d - .003, w + .003, h + .002, d + .004, { skip: 'Yy' });
    g.set('brass', GOLD); for (const x of [-1, 1]) for (const y of [.013, h - .013]) g.at(x * (w - .011), y, d - .009, 0, () => g.sphere(.0165, 8, 6)); for (const x of [-.066, .066]) g.bbox(x - .015, .086, d + .002, x + .015, .114, d + .010, .003); badge(g, .072, d + .004, .032); lugs(g, 1); g.set('paint', [.2, .5, .54], 40); g.push(chain(T(-.092, .045, d + .0015), RZ(.2))); g.quad([-.018, -.013, 0], [.018, -.013, 0], [.018, .013, 0], [-.018, .013, 0]); g.pop();
  },
  (g, q) => { // 天球儀
    const R = .099, y0 = .104, P = []; for (let i = 0; i <= 9; i++) { const a = -1.36 + i / 9 * 2.09; P.push([Math.cos(a) * R, y0 + Math.sin(a) * R]); } g.set('paint', [.13, .2, .47], 20); g.lathe(P, q ? 22 : 12); well(g, .05, .071, .166); g.set('brass', GOLD); lip(g, .0745, .171, .007); g.lathe([[.052, .0], [.054, .006], [.03, .012], [.028, .016]], 16); if (!q) { g.push(chain(T(0, y0, 0), RX(.36))); ring(g, .117, .006, 12, 3); g.pop(); return; }
    g.push(chain(T(0, y0, 0), RX(.38), RZ(.12))); ring(g, .119, .0052, 34, 6); g.pop(); g.push(chain(T(0, y0, 0), RX(-.75), RZ(.3))); ring(g, .1085, .0036, 34, 5); g.pop(); const k = rng(8); for (let i = 0; i < 26; i++) { const a = i * 2.4, e = -.9 + i / 26 * 1.5, r = R * .997; puff(g, Math.sin(a) * Math.cos(e) * r, y0 + Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r, k.r(.0016, .0034), [1, .9, .6]); } badge(g, .098, .099, .031, 0, 4); lugs(g, 2);
  },
  (g, q) => { // たると浮き輪
    const P = [[.083, 0], [.083, 0], [.099, .05], [.104, .1], [.099, .15], [.09, .192]]; g.set('timber', COL.wood); g.uvs = 5; staves(g, P, q ? 14 : 7, [[.78, .54, .34], [.68, .45, .27], [.74, .5, .31]], 1); g.uvs = 1; well(g, .078, .087, .19, [.8, .62, .42]); g.set('brass', [.82, .8, .74]); for (const [r, y] of [[.091, .022], [.0985, .154]]) g.lathe([[r, y], [r + .005, y + .002], [r + .004, y + .017], [r - .001, y + .019]], 22); lip(g, .0895, .194, .006); if (!q) return;
    g.push(chain(T(0, .094, .108), RX(PI / 2))); for (let i = 0; i < 8; i++) { g.set('paint', i & 1 ? [.98, .97, .94] : [.87, .22, .2], 50); const A = []; for (let k = 0; k <= 4; k++) { const a = (i + k / 4) / 8 * TAU; A.push([Math.sin(a) * .045, 0, Math.cos(a) * .045]); } g.tube(A, .0135, 7); } g.pop(); badge(g, .094, .107, .026); lugs(g, 3);
  },
  (g, q) => { // きのこの生えた切り株
    g.set('bark', [.98, .84, .66]); g.uvs = 3; g.lathe([[.1, 0], [.09, .02], [.086, .09], [.087, .16], [.095, .19]], q ? 27 : 12, q ? { wave: [9, .045] } : {}); g.uvs = 1; g.set('timber', [.98, .84, .6]); g.lathe([[.096, .188], [.095, .197], [.08, .198], [.078, .19]], 22); well(g, .072, .079, .192, [.86, .68, .46]); if (!q) return;
    const mush = (x, y, z, s, a) => { g.push(chain(T(x, y, z), RZ(a), S(s))); g.set('plaster', [.98, .93, .84]); g.lathe([[.012, 0], [.009, .02], [.0085, .04]], 9); g.set('paint', [.86, .16, .15], 20); g.lathe([[0, .034], [.028, .034], [.031, .039], [.027, .055], [.015, .068], [0, .072]], 14); for (const p of [[.0, .070, .010], [.017, .058, .014], [-.016, .058, .013], [.004, .046, .029], [-.022, .046, .012], [.024, .045, .004]]) puff(g, ...p, .0052, [1, .98, .94], .8); g.pop(); }; mush(.034, .02, .087, 1.35, -.1); mush(-.004, .012, .095, .85, .14); mush(.074, .012, .062, .7, -.25);
    g.set('hedge', [.62, .8, .4]); for (const [a, y] of [[-.55, .03], [-.9, .02], [1.05, .02], [2.6, .03]]) g.push(chain(RY(a), T(0, y, .09))).sphere(.02, 7, 5, 0, .6).pop(); g.set('bark', [.9, .76, .6]); g.push(chain(RY(-1.0), T(0, .125, .08), RX(1.05))); g.cyl(.017, 0, .032, 9, .014); g.set('timber', [.98, .84, .6]); g.at(0, .0325, 0, 0, () => g.lathe([[.014, 0], [0, .001]], 9)); g.pop(); lugs(g, 4);
  },
  (g, q) => { // サーカスのたいこ
    const P = [[.088, 0], [.088, 0], [.109, .188]]; g.set('paint', CREAM, 50); staves(g, P, 12, [[.94, .4, .5], CREAM], q ? 2 : 1); well(g, .084, .103, .186); g.set('brass', GOLD); lip(g, .108, .191); g.lathe([[.086, .0], [.095, .003], [.096, .016], [.09, .018]], 22); if (!q) return;
    for (let i = 0; i < 12; i++) { g.set('paint', i & 1 ? [.2, .56, .6] : [1, .82, .35], 40); g.push(chain(RY((i + .5) / 12 * TAU), T(0, .182, .1125), RX(.1))); const n = 6, w = .0288; for (let k = 0; k < n; k++) { const a = PI * k / n, b = PI * (k + 1) / n; g.tri3([0, 0, 0], [-Math.cos(a) * w, -Math.sin(a) * w * 1.25, 0], [-Math.cos(b) * w, -Math.sin(b) * w * 1.25, 0]); } g.pop(); } g.set('brass', GOLD); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; puff(g, Math.sin(a) * .1145, .185, Math.cos(a) * .1145, .0072, GOLD); } badge(g, .082, .1, .037, -.1, 8); lugs(g, 5);
  },
  (g, q) => { // ロケット
    const P = [[.044, .006], [.06, .02], [.081, .06], [.09, .105], [.086, .155], [.079, .196]]; g.set('paint', [.99, .98, .95], 10); g.lathe(P, q ? 22 : 12); well(g, .06, .074, .194); g.set('brass', GOLD); lip(g, .0785, .199, .007); g.set('paint', [.93, .42, .2], 40); g.lathe([[.0852, .16], [.0872, .163], [.0838, .182], [.081, .184]], 22); g.set('paint', [.3, .33, .37], 60); g.lathe([[.044, -.008], [.047, -.004], [.044, .012]], 14); if (!q) return;
    for (const a of [PI / 2, -PI / 2, PI]) { g.push(RY(a)); g.set('paint', [.93, .42, .2], 40); const p = [[.076, .082], [.112, .03], [.122, -.022], [.104, -.024], [.088, .004], [.058, .016]], t = .0055; for (const s of [-1, 1]) for (let k = 1; k < 5; k++) { const a = p[0], b = p[k], c = p[k + 1], v = q => [s * t * (1 - (q[0] - .058) * 6), q[1], q[0]]; s > 0 ? g.tri3(v(a), v(c), v(b)) : g.tri3(v(a), v(b), v(c)); } g.pop(); }
    g.push(chain(T(0, .108, .0885), RX(PI / 2 + .02))); g.set('brass', GOLD); ring(g, .0305, .0062, 22, 6); g.set('paint', [.3, .66, .92], 0); g.lathe([[.029, 0], [.02, .007], [0, .0105]], 16); g.pop(); g.set('glow', [1, .6, .2], 64); g.p3 = 1; g.lathe([[.0, -.05], [.022, -.026], [.034, -.009]], 11); g.p3 = 0; lugs(g, 6);
  },
  (g, q) => { // 花かご
    const P = [], n = 7; for (let j = 0; j <= n * 2; j++) { const y = j / (n * 2) * .164, r = .08 + y * .135; P.push([r + (j & 1 ? .0055 : 0), y]); } g.set('canvas', [.86, .64, .38]); g.uvs = 6; g.lathe(P, q ? 36 : 12, q ? { wave: [18, .02] } : {}); g.uvs = 1; well(g, .078, .096, .162, [.8, .6, .36]); g.set('canvas', [.74, .5, .28]); lip(g, .102, .167, .0095); if (!q) { g.set('paint', [.97, .55, .66], 60); lip(g, .108, .168, .012); return; }
    const FC = [[.98, .5, .62], [1, .83, .36], [.99, .97, .94], [.74, .58, .92], [.98, .62, .4]]; for (let i = 0; i < 11; i++) { const a = (i + .2) / 11 * TAU, c = FC[i % 5]; g.push(chain(RY(a), T(0, .163, .108), RX(1.05), RY(i))); g.set('plaster', c); for (let k = 0; k < 5; k++) { const b = k / 5 * TAU; puff(g, Math.sin(b) * .0135, .001, Math.cos(b) * .0135, .0105, c, .5); } puff(g, 0, .0045, 0, .0078, i % 5 === 1 ? [.98, .62, .4] : [1, .84, .36], .7); g.pop(); }
    for (let i = 0; i < 11; i++) { const a = (i + .72) / 11 * TAU; g.set('hedge', [.6, .82, .4]); g.push(chain(RY(a), T(0, .154, .108), RX(1.4))); const l = .026, w = .0105; g.quad([0, 0, -l * .4], [w, .002, l * .2], [0, 0, l], [-w, .002, l * .2]); g.pop(); } lugs(g, 7);
  },
];

// 園で使い回す形。tub0〜7 入れ物、pheap ポップコーンの山、pcorn 1つぶ、pwagon・pwagonC 屋台（C は車体の色で塗る所）
function shapes(W) {
  const lo = W.q.seg < .6, D = (p, name) => { const q = { ...p, name, inst: [], dynamic: true }; W.protos.push(q); W.pm[name] = q; }; // D: 同じ形を、動くものとしても使う
  BUILD.forEach((f, k) => D(W.proto('tub' + k, .3, 90, [{ d: 13, op: g => f(g, 1) }, { op: g => f(g, 0) }], .1), 'tubD' + k));
  D(W.proto('pheap', .3, 90, [{ d: 12, op: g => heap(g, lo ? 15 : 24, lo ? 3 : 4) }, { op: g => heap(g, 9, 2) }], .05), 'pheapD'); D(W.proto('pcorn', .1, 40, [{ op: g => corn(g, rng(5), 0, 0, 0, 1) }], 0), 'pcornD');
  const N = 14, X = 1.3, w = X * 2 / N, FR = [[.05, 2.90], [.34, 2.85], [.66, 2.70], [.98, 2.45]], BK = [[.05, 2.90], [-.28, 2.84], [-.56, 2.69], [-.80, 2.45]];
  const stripes = (g, odd, q) => { for (let i = 0; i < N; i++) { if ((i & 1) !== odd) continue; const a = -X + i * w, b = a + w; for (const [P, s] of [[FR, 1], [BK, -1]]) { for (let k = 0; k < 3; k++) { const p = P[k], r = P[k + 1]; s > 0 ? g.quad([a, r[1], r[0]], [b, r[1], r[0]], [b, p[1], p[0]], [a, p[1], p[0]]) : g.quad([b, r[1], r[0]], [a, r[1], r[0]], [a, p[1], p[0]], [b, p[1], p[0]]); } const [z, y] = P[3], m = (a + b) / 2; g.quad(s > 0 ? [a, y - .12, z] : [b, y - .12, z], s > 0 ? [b, y - .12, z] : [a, y - .12, z], s > 0 ? [b, y, z] : [a, y, z], s > 0 ? [a, y, z] : [b, y, z]); if (q) { const n = 4; for (let k = 0; k < n; k++) { const u = PI * k / n, v = PI * (k + 1) / n; g.tri3([m, y - .12, z], [m - s * Math.cos(u) * w / 2, y - .12 - Math.sin(u) * .065, z], [m - s * Math.cos(v) * w / 2, y - .12 - Math.sin(v) * .065, z]); } } } } };
  const gable = (g, s) => { const x = s * (X - .012), P = [...BK.slice().reverse(), ...FR.slice(1)]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (Math.max(a[1], b[1]) > 2.46) g.quad([x, 2.44, a[0]], [x, 2.44, b[0]], [x, b[1], b[0]], [x, a[1], a[0]]); } };
  const post = (g, q) => { g.set('brass', GOLD); for (const x of [-1.1, 1.1]) for (const z of [-.44, .54]) { g.at(x, 0, z, 0, () => { g.cyl(.022, 1.08, 2.5, q ? 8 : 4, .022, 0); if (q) { g.lathe([[.034, 1.09], [.04, 1.12], [.022, 1.17]], 8); g.lathe([[.022, 2.30], [.036, 2.34], [.022, 2.38]], 8); } }); } };
  W.proto('pwagon', 2.6, 210, [{ d: 27, op: g => {
    // 車輪と台車
    g.set('iron', COL.iron); for (const x of [-.76, .76]) { g.beam([x, .38, -.52], [x, .38, .55], .05, .05); for (const z of [-.54, .57]) { g.push(chain(T(x, .38, z), RX(PI / 2))); g.set('iron', COL.iron); g.lathe([[.345, -.026], [.38, -.026], [.38, .026], [.345, .026], [.345, -.026]], 24); g.set('timber', [.86, .62, .38]); g.lathe([[.31, -.02], [.347, -.02], [.347, .02], [.31, .02], [.31, -.02]], 24); g.set('brass', GOLD); g.lathe([[0, -.05], [.05, -.05], [.075, -.03], [.075, .03], [.05, .05], [0, .05]], 12); g.set('timber', [.86, .62, .38]); for (let i = 0; i < 6; i++) { const a = i / 6 * PI, s = Math.sin(a) * .32, c = Math.cos(a) * .32; g.beam([-s, 0, -c], [s, 0, c], .03, .026); } g.pop(); } }
    // 車体のふち、台
    g.set('paint', CREAM); g.box(-1.07, .44, -.45, 1.07, .53, .45); g.box(-1.07, .95, -.45, 1.07, 1.03, .45); for (const x of [-1.05, -.83, .83, 1.05]) for (const z of [-.44, .44]) g.box(x - .03, .53, z - .012, x + .03, .95, z + .012); g.set('marble', [1, .98, .95]); g.bbox(-1.17, 1.03, -.5, 1.17, 1.09, .62, .02); g.set('brass', GOLD); g.tube([[-1.17, 1.0, .635], [1.17, 1.0, .635]], .016, 6); for (const x of [-.94, .94]) g.at(x, .74, .425, 0, () => star(g, .1, .03, 8));
    // ガラスの箱と、中の釜
    g.box(-1.03, 1.09, -.37, .31, 1.16, .35, { skip: 'y' }); for (const x of [-1.01, .29]) for (const z of [-.35, .33]) g.box(x - .014, 1.16, z - .014, x + .014, 1.95, z + .014, { skip: 'yY' }); g.set('glow', [1, .86, .6], 64); g.p3 = 1; g.box(-.93, 1.925, -.27, .21, 1.945, .25); g.p3 = 0;
    g.push(chain(T(-.36, 1.64, -.02), RZ(-.42))); g.set('paint', [.74, .77, .8]); g.lathe([[0, 0], [.12, 0], [.15, .02], [.158, .05], [.158, .17], [.168, .175], [.168, .19], [.15, .19], [.148, .1], [0, .09]], 20); g.set('paint', [.93, .32, .24], 30); g.lathe([[.159, .06], [.161, .07], [.161, .12], [.159, .13]], 20); g.set('iron', [.3, .3, .3]); g.tube([[-.165, .15, 0], [-.19, .24, 0], [0, .33, 0], [.19, .24, 0], [.165, .15, 0]], .009, 5); g.pop(); g.set('iron', [.3, .3, .3]); g.rod([-.24, 1.93, -.02], [-.24, 1.985, -.02], .011, 5); g.push(chain(T(-.36, 1.64, -.02), RZ(-.42), T(.01, .165, 0), S(.142))); g.set('plaster', [1, 1, 1]); { const R = rng(9); for (let i = 0; i < 12; i++) { const r = Math.sqrt((i + .4) / 12) * .82, a = i * 2.4; corn(g, R, Math.sin(a) * r, .3 * (1 - r * r), Math.cos(a) * r, .28, 3, .9, .4); } } g.pop();
    // 入れ物を下げる棒、柱、棟
    g.set('brass', GOLD); g.tube([[.36, 2.30, .54], [1.1, 2.30, .54]], .013, 6); post(g, 1); g.tube([[-X - .02, 2.905, .05], [X + .02, 2.905, .05]], .022, 6); g.set('canvas', CREAM); stripes(g, 1, 1); gable(g, 1); gable(g, -1);
    // 看板の台
    g.set('paint', [.36, .09, .13]); g.bbox(-1.0, 2.93, 0, 1.0, 3.38, .10, .03); g.set('brass', GOLD); for (const z of [.108, -.008]) g.tube([[-.985, 2.945, z], [.985, 2.945, z], [.985, 3.365, z], [-.985, 3.365, z]], .016, 5, true); for (const s of [-1, 1]) g.at(s * 1.14, 3.14, .05, 0, () => star(g, .15, .05, 8));
  }, glass: g => { g.set('paint', [1, 1, 1], 7); g.box(-1.01, 1.16, -.35, .29, 1.93, .33, { skip: 'yY' }); } }, { op: g => {
    g.set('timber', [.7, .5, .32]); for (const x of [-.76, .76]) for (const z of [-.54, .57]) { g.push(chain(T(x, .38, z), RX(PI / 2))); g.lathe([[.3, 0], [.38, 0]], 10); g.pop(); } g.set('paint', CREAM); g.box(-1.17, .98, -.5, 1.17, 1.09, .62); g.box(-1.07, .44, -.45, 1.07, .53, .45); g.set('glow', [1, .86, .6], 64); g.p3 = 1; g.box(-.93, 1.925, -.27, .21, 1.945, .25); g.p3 = 0; post(g, 0); g.set('canvas', CREAM); stripes(g, 1, 0); gable(g, 1); gable(g, -1); g.set('paint', [.36, .09, .13]); g.box(-1.0, 2.93, 0, 1.0, 3.38, .10);
  } }], 1.75);
  W.proto('pmound', .7, 120, [{ d: 13, op: g => mound(g, lo ? 108 : 150, 3) }, { op: g => mound(g, 54, 1) }], .15);
  W.proto('pwagonC', 2.6, 210, [{ d: 27, op: g => { g.set('boards', [1, 1, 1]); g.box(-1.04, .5, -.42, 1.04, .98, .42, { skip: 'yY' }); g.set('paint', [1, 1, 1]); g.bbox(-1.05, 1.95, -.39, .33, 2.04, .37, .025); g.set('canvas', [1, 1, 1]); stripes(g, 0, 1); } }, { op: g => { g.set('paint', [1, 1, 1]); g.box(-1.04, .5, -.42, 1.04, .98, .42, { skip: 'yY' }); g.box(-1.05, 1.95, -.39, .33, 2.04, .37); g.set('canvas', [1, 1, 1]); stripes(g, 0, 0); } }], 1.75);
}

// 入れ物を置く。t: 味、lv: 中身の量（0〜1）、いまの座標で
function tubAt(W, k, t, x, y, z, ry, s, lv = 1) { const B = TUB[k], g = W.g; W.put('tub' + k, x, y, z, ry, s); W.putM('pheap', mmul(g.m, chain(T(x, y + (B.y - B.low * (1 - lv)) * s, z), RY(ry), S(B.w * s, .085 * s, B.d * s))), TASTE[t].c, B.w * s * 3.4); }
export function popStands(W) {
  const g = W.g, SG = W.signs; shapes(W); SG.board('pop', 'ポップコーン', 640, 132, { sub: 'STELLA  POPCORN', bg: '#7b1f2c', fg: '#ffe3a4', font: F.antique }); for (const f of new Set(STANDS.map(s => s.f))) SG.board('pop' + f, TASTE[f].n, 440, 92, { sub: 'この屋台だけの味', bg: '#fbf3df', fg: '#6a2a22', font: F.antique, sfont: F.gothic, edge: 1 }); W.clerks = W.clerks || []; W.popc = [];
  STANDS.forEach((s, i) => {
    W.use('pop-' + s.id, 60); g.push(chain(T(s.x, 0, s.z), RY(s.ry))); W.put('pwagon', 0, 0, 0); W.put('pwagonC', 0, 0, 0, 0, 1, s.c); W.solid(-1.2, -.6, 1.2, .68, 0, 3.4);
    g.at(0, 0, .05, 0, () => signQ(g, SG, 'pop', 0, 3.155, .053, 1.9, .39, 110, true)); signQ(g, SG, 'pop' + s.f, 0, .79, .428, 1.24, .259, 60);
    // 箱の中の山
    W.put('pmound', -.36, 1.155, -.01, i % 2 ? PI : 0, 1, TASTE[s.f].c.map(v => .45 + .55 * v)); // 限定の味の色を少し混ぜる
    // 売っている入れ物：台の上と、棒から下げた見本。屋根の上には、目印の大きなもの
    tubAt(W, s.k, s.f, .62, 1.09, .26, -.15, 1.1); tubAt(W, s.k, 1, .92, 1.09, .02, .3, 1.1); for (const [x, y, f] of [[.54, 1.74, 0], [.9, 1.70, s.f]]) { const B = TUB[s.k], q = .8; tubAt(W, s.k, f, x, y, .54, 0, q); W.detail(() => { g.set('canvas', B.cord); for (const d of [-1, 1]) g.beam([x + d * B.lug[0] * q, y + B.lug[1] * q, .54], [x + d * .012, 2.30, .54], .013, .006, [0, 0, 1]); }); } tubAt(W, s.k, s.f, 0, 3.38, .05, 0, 2.7);
    W.light(.1, 2.25, .85, 5.5, [8.5, 6, 3.4]); W.light(-.36, 1.86, .1, 2.6, [2.6, 1.9, 1], { day: 1 }); W.bulbs([[-1.24, 2.40, 1.0], [1.24, 2.40, 1.0]], .19, .12, [1, .82, .5], 1); W.bulbs([[-.99, 3.42, .05], [.99, 3.42, .05]], .24, .13, [1, .82, .5], 2, .6);
    const p = W.world(-.36, 1.72, -.02), c = W.world(.12, 0, -1.06); W.popc.push(p); W.clerks.push({ x: c[0], z: c[2], yaw: s.ry, id: s.id }); W.round(.12, -1.06, .26, 0, 1.7); g.pop();
  });
}

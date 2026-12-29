// パレードの建物と山車の原型：遊園の芝生と港に建つ「パレードの門」、道の舗装、5 台の山車（昼と夜の姿）
import { DAY, B, GOLD, curve } from './parade-float.js';
import { NIGHTS } from './parade-night.js';
import { wall, trim, star, finial, PR } from './arch.js';
import { signPost, sheet } from './rides2.js';
import { signQ } from './signs.js';
import { CARS, GATE, GOAL, road } from './parade-rules.js';
import { DET } from './mesh.js';
import { PI, T, S, RX, mmul, mix, norm } from './math.js';
export const HIDE = mmul(T(0, -60, 0), S(.001)); // 見えない所へしまう
export const FRONT = 4.3; // 門の中で山車がせり上がる所から、門の口まで
const HOLE = { x: 0, y: 0, w: 4.8, h: 6.35, rise: 1.7 }, WX = 3.85, H = 7.05, DEEP = 9.5; // 門の口の形、建物の半幅・高さ・奥行き

// 門：原点は門の口のまん中、+z が外。c 壁、d 柱と帯、s 屋根のしま、cu 幕
function gate(W, x, z, id, o) {
  const g = W.g, N = [.05, .06, .13]; W.use('pg' + id, 95); g.push(T(x, 0, z));
  // 正面の壁と、口のふちどり
  g.set('plaster', o.c); g.at(-WX, 0, 0, 0, () => wall(g, WX * 2, 0, H, [{ ...HOLE, x: WX }], .5)); g.set('paint', o.d); trim(g, HOLE, .34, .12); g.set('brass', GOLD); trim(g, { ...HOLE, w: HOLE.w - .02, h: HOLE.h - .01 }, .09, .17); trim(g, { ...HOLE, w: HOLE.w + .66, h: HOLE.h + .33, rise: HOLE.rise + .33 }, .06, .15);
  // 両わきの柱と、星の飾り
  for (const s of [1, -1]) { g.set('paint', o.d); g.bbox(s * 3.3 - .42, 0, -.1, s * 3.3 + .42, .55, .34, .04); g.set('plaster', [.99, .97, .93]); g.bbox(s * 3.3 - .3, .55, -.1, s * 3.3 + .3, H - .5, .2, .03); g.set('paint', o.d); g.bbox(s * 3.3 - .42, H - .5, -.1, s * 3.3 + .42, H + .02, .32, .04); g.set('brass', GOLD); for (const y of [.62, H - .58]) g.bbox(s * 3.3 - .34, y - .05, -.08, s * 3.3 + .34, y + .05, .26, .02); W.detail(() => { for (let i = 0; i < 5; i++) g.at(s * 3.3, 1.35 + i * 1.12, .2, 0, () => { g.set('brass', GOLD); star(g, .2, .05, i & 1 ? 4 : 8); }); }); g.at(s * 3.3, H + .02, .1, 0, () => finial(g, .12, .55)); }
  // 上の、扇の形の飾り壁
  { const n = 9, R = 3.0, h = 1.75, y0 = H - .02, at = (i, k = 1) => { const a = mix(-PI / 2, PI / 2, i / n); return [Math.sin(a) * R * k, y0 + Math.cos(a) * h * k]; }; g.set('damask', o.d); for (let i = 0; i < n; i++) { const a = at(i), m = at(i + .5, 1.09), b = at(i + 1); for (const q of [.14, -.1]) { g.tri3([0, y0, q], [m[0], m[1], q], [a[0], a[1], q]); g.tri3([0, y0, q], [b[0], b[1], q], [m[0], m[1], q]); } } g.set('brass', GOLD); g.tube(Array.from({ length: n * 4 + 1 }, (_, i) => [...at(i / 4, 1 + .09 * Math.sin((i % 4) / 4 * PI)), .02]), .09, 7); for (let i = 1; i < n; i++) g.rod([at(i, .2)[0], at(i, .2)[1], .15], [...at(i), .15], .035, 5); W.detail(() => { for (let i = 0; i < n; i++) { const p = at(i + .5, .84); g.at(p[0], p[1], .16, 0, () => star(g, .15, .03, 5, .46)); } }); g.at(0, y0 + .02, .16, 0, () => { g.push(RX(PI / 2)); g.lathe([[.62, -.04], [.62, .05], [.56, .08], [0, .1]], 24, { a0: PI / 2, a1: PI * 1.5 }); g.pop(); }); g.at(0, y0 + .78, .2, 0, () => star(g, .55, .12, 8)); }
  g.set('plaster', [1, .98, .94]); g.mould(PR.band, [[-WX, .06], [-3.75, .06], [3.75, .06], [WX, .06]], H - .1); W.signs && signQ(g, W.signs, 'pgate', 0, H - .32, .2, 4.0, .56, 60); g.set('paint', o.d); g.bbox(-2.1, H - .66, .06, 2.1, H + .02, .18, .03);
  // 側面・背面・しま模様のまる屋根
  g.set('plaster', o.c); g.quad([WX, 0, 0], [WX, 0, -DEEP], [WX, H - .5, -DEEP], [WX, H - .5, 0]); g.quad([-WX, 0, -DEEP], [-WX, 0, 0], [-WX, H - .5, 0], [-WX, H - .5, -DEEP]); g.quad([WX, 0, -DEEP], [-WX, 0, -DEEP], [-WX, H - .5, -DEEP], [WX, H - .5, -DEEP]);
  { const n = 14, at = i => { const a = mix(-PI / 2, PI / 2, i / n); return [Math.sin(a) * (WX + .12), H - .62 + Math.cos(a) * 1.35]; }; for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), v = norm([a[0] + b[0], (a[1] + b[1] - 2 * (H - .62)) * 2.6, 0]); g.set('canvas', i & 1 ? o.s : [1, .98, .94]); g.quad([a[0], a[1], -.12], [b[0], b[1], -.12], [b[0], b[1], -DEEP - .15], [a[0], a[1], -DEEP - .15], { n: v }); g.tri3([0, H - .62, -DEEP - .01], [b[0], b[1], -DEEP - .01], [a[0], a[1], -DEEP - .01]); } }
  g.set('paint', o.d); g.mould(PR.plinth, [[WX, 0], [WX, -DEEP], [-WX, -DEEP], [-WX, 0]], 0, false, { side: -1 });
  W.detail(() => { for (const s of [1, -1]) for (let i = 0; i < 3; i++) g.at(s * WX, 0, -1.9 - i * 2.85, s * PI / 2, () => { g.set('paint', o.d); g.bbox(-.95, 1.2, -.02, .95, 4.6, .05, .02); g.set('brass', GOLD); trim(g, { x: 0, y: 1.3, w: 1.7, h: 3.2, rise: .85 }, .06, .09); g.set('paint', [1, .97, .9]); g.at(0, 3.0, .09, 0, () => star(g, .62, .06, i & 1 ? 4 : 8)); }); });
  // 中は暗い舞台裏
  g.set('paint', N, 120); const w = WX - .2, b = -DEEP + .2, t = H - .7; g.quad([-w, 0, b], [w, 0, b], [w, t, b], [-w, t, b]); g.quad([-w, 0, -.52], [-w, 0, b], [-w, t, b], [-w, t, -.52]); g.quad([w, 0, b], [w, 0, -.52], [w, t, -.52], [w, t, b]); g.quad([-w, t, b], [w, t, b], [w, t, -.52], [-w, t, -.52]); g.quad([-w, .015, -.4], [w, .015, -.4], [w, .015, b], [-w, .015, b]);
  // 灯り：口のまわりを流れる電球と、足もとの灯り
  { const P = curve(t => { const q = t * 2 - 1, k = Math.abs(q), s = Math.sign(q) || 1; return k > .52 ? [s * 2.58, mix(4.72, .25, (k - .52) / .48), .2] : [s * 2.58 * Math.sin(k / .52 * PI / 2), 4.72 + 1.8 * Math.cos(k / .52 * PI / 2), .2]; }, 40); W.bulbs(P, .34, .2, [1, .84, .52], 2, .55); const Q = curve(t => { const a = mix(-PI / 2, PI / 2, t); return [Math.sin(a) * 3.0, H - .02 + Math.cos(a) * 1.75, .2]; }, 24); W.bulbs(Q, .3, .17, [1, .9, .66], 1); } W.light(0, 5.6, 2.6, 13, [15, 10.5, 5.8]); for (const s of [1, -1]) W.light(s * 3.6, 2.2, 1.6, 8, [8, 5.4, 2.8]);
  // 中へは入れない
  W.solid(-WX - .1, -DEEP - .1, WX + .1, .1, 0, 7); for (const s of [1, -1]) W.round(s * 3.3, .1, .46, 0, 6); g.pop();
  // 幕。左右に開く
  const name = 'pcur' + id; W.proto(name, 4.2, 260, [{ op: q => { q.set('damask', o.cu); const n = DET.seg < .7 ? 26 : 40; sheet(q, n, 3, (u, v) => { const f = Math.sin(u * PI * 13); return [-u * 2.6, 6.45 * (1 - v), .09 * f * (.55 + .45 * v)]; }, { su: 2.6, sv: 6.4, c: (u, v) => { const f = .5 + .5 * Math.sin(u * PI * 13), k = v > .955 ? 0 : 1; return k ? o.cu.map(a => a * (.72 + .28 * f)) : [1, .84, .5]; } }); q.set('brass', GOLD); q.tube([[0, .42, .1], [-2.6, .42, .1]], .03, 5); } }], 3.2);
  return { x, z, cur: name };
}

export function buildParade(W) {
  const G = W.ground, g = W.g, pave = (k, w, a, b) => G.stroke(k, w, c => { for (let d = a; d <= b; d += .5) { const p = road(d); c[d === a ? 'moveTo' : 'lineTo'](p[0], p[1]); } });
  // 道：門から広場への道までを、石だたみでつなぐ
  pave('paver', 7.4, -FRONT, 15.5); pave('light', .26, -FRONT, 15.5); for (const s of [1, -1]) G.stroke('dark', .3, c => { c.moveTo(GATE.x + s * 3.3, GATE.z + FRONT); c.lineTo(GATE.x + s * 3.3, GATE.z + FRONT + 7.6); });
  W.signs.board('pgate', 'パレードの門', 520, 74, { bg: '#1a2252', fg: '#ffe3a0', edge: 0 }); W.signs.board('pinfo', 'パレードの通り道', 520, 96, { sub: 'STELLA PORTO PARADE', bg: '#7c2036', fg: '#ffe3a0' });
  W.pg = [gate(W, GATE.x, GATE.z + FRONT, 0, { c: [.99, .93, .84], d: [.80, .22, .26], s: [.88, .27, .3], cu: [.70, .10, .17] }), gate(W, GOAL.x, GOAL.z + FRONT, 1, { c: [.93, .95, .96], d: [.13, .2, .42], s: [.2, .42, .62], cu: [.14, .16, .46] })]; W.pg.forEach((q, i) => { q.o = 0; for (const s of [1, -1]) W.addDyn(q.cur, () => { const k = mix(1, .2, q.o); return mmul(T(q.x + s * 2.5, 0, q.z - .72), S(s * k, 1, 1)); }, { id: 149 + i }); });
  W.use('pgsign', 80); signPost(W, 'pinfo', GATE.x + 6.2, GATE.z + FRONT + 1.6, -.25, 3.5, .66, [.5, .13, .2]); signPost(W, 'pinfo', GOAL.x + 6.4, GOAL.z + FRONT + 1.4, .15, 3.5, .66, [.1, .13, .34]);
  // 山車。W.pf[i] に、いまの行列と姿（0 昼・1 夜）を parade.js が毎コマ入れる
  W.pf = Array.from({ length: CARS }, () => ({ m: null, f: 0, p: [null, null, null, null] })); W.pb = [];
  const lod = (r, far) => [{ d: far, op: g => { B.far = 0; r(g); } }, { d: 1e9, op: g => { const s = DET.seg; B.far = 1; DET.seg = Math.min(s, .6); r(g); DET.seg = s; B.far = 0; } }];
  for (let i = 0; i < CARS; i++) for (const f of [0, 1]) {
    const F = (f ? NIGHTS : DAY)[i]; if (!F) continue; const st = W.pf[i], groups = []; // 電球：近い形をつくるときに集める
    const make = (name, fn, r, cy, bulbs) => W.proto(name, r, 420, lod(g => { B.out = f && !B.far ? bulbs : null; fn(g); B.out = null; }, 46), cy);
    const main = []; groups.push(main); make(`pf${i}${f}`, F.m, 4.7, 2.6, main); W.addDyn(`pf${i}${f}`, () => st.m && st.f === f ? st.m : HIDE, { id: 139 + i });
    F.p.forEach((p, k) => { const b = []; groups.push(b); make(`pf${i}${f}_${k}`, p.f, p.r || 2.2, 0, b); W.addDyn(`pf${i}${f}_${k}`, () => st.m && st.f === f && st.p[k] ? st.p[k] : HIDE, { id: 144 + i }); });
    if (f) W.pb[i] = groups;
  }
}

// 星竜の止まり木：天球広場の西がわ。竜が休む丸い石の台と、星の灯り、のぼり、案内板、きょうの竜乗りの順位を映す掲示板
import { star, finial } from './arch.js';
import { signPost, sheet } from './rides2.js';
import { ledFace } from './board.js';
import { ROOST } from './wing-rules.js';
import { PI, TAU, T, RX, RY, RZ, chain, mix } from './math.js';
const GOLD = [1, .92, .72], NAVY = [.10, .13, .34], CORAL = [.93, .42, .36], STONE = [.95, .92, .88];
export function buildRoost(W) {
  const g = W.g, G = W.ground, R = ROOST, r = R.r, m = Math.cos(R.yaw), n = Math.sin(R.yaw), at = (x, z) => [R.x + x * m + z * n, R.z - x * n + z * m]; // 竜から見た左 x・前 z を、園の座標にする
  // まわりの石だたみ。広場とつなぐ
  G.disc('marble', R.x, R.z, r + 1.9); G.stroke('dark', .34, c => c.arc(R.x, R.z, r + 1.55, 0, TAU)); G.stroke('light', .22, c => c.arc(R.x, R.z, r + 1.12, 0, TAU));
  W.signs.board('wing', '星竜の止まり木', 520, 96, { sub: 'ROOST OF THE STAR DRAGON', bg: '#1a2252', fg: '#f3d996' }); W.use('roost', 110); g.push(chain(T(R.x, 0, R.z), RY(R.yaw))); g.set('lime', STONE); g.lathe([[r + .42, 0], [r + .42, .19], [r + .36, .22], [r, .22], [r, .38], [r - .05, R.y], [r - .5, R.y], [0, R.y]], 56, { uw: 9 }); g.set('brass', GOLD); g.lathe([[r - .03, R.y - .05], [r + .05, R.y - .02], [r - .03, R.y + .03]], 56); g.lathe([[r - 1.1, R.y + .004], [r - 1.24, R.y + .016], [r - 1.38, R.y + .004]], 56);
  // 床の、八方の星と北斗の七つ星
  g.push(chain(T(0, R.y + .012, .2), RX(-PI / 2))); for (let i = 0; i < 8; i++) { g.push(RZ(i * PI / 4)); const l = i % 2 ? 2.1 : 3.9, w = i % 2 ? .34 : .5; g.set('paint', [.96, .74, .34], 40); g.tri3([0, 0, .02], [w, .82, 0], [0, l, 0]); g.set('paint', NAVY, 30); g.tri3([0, 0, .02], [0, l, 0], [-w, .82, 0]); g.pop(); } g.pop();
  // 金のくいと、さんご色の綱。前は、乗る人のためにあけておく
  const N = 14, post = i => { const a = (i + .5) / N * TAU; return [Math.sin(a) * (r - .22), Math.cos(a) * (r - .22)]; }, open = i => { const a = (i + .5) / N * TAU; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .75 || Math.abs(Math.atan2(Math.sin(a - PI), Math.cos(a - PI))) < .42; };
  for (let i = 0; i < N; i++) { if (open(i)) continue; const [x, z] = post(i); g.set('brass', GOLD); g.at(x, R.y, z, 0, () => { g.lathe([[.13, 0], [.13, .05], [.045, .1], [.04, .86], [.07, .9], [.085, .97], [.05, 1.04], [0, 1.06]], 10); }); if (!open((i + 1) % N)) { const [a, b] = post((i + 1) % N); g.set('damask', CORAL); g.tube(Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [mix(x, a, t), R.y + .88 - .26 * Math.sin(t * PI), mix(z, b, t)]; }), .032, 6); } }
  // 星の灯りの柱：ゴンドラのランタンと同じ形
  for (const [x, z, h] of [[r - .5, 3.1, 3.3], [-r + .5, 3.1, 3.3], [r - .9, -3.5, 2.7], [-r + .9, -3.5, 2.7]]) { g.at(x, R.y, z, 0, () => { g.set('paint', NAVY); g.lathe([[.26, 0], [.26, .1], [.13, .22], [.08, .4], [.07, h - .3], [.12, h - .22]], 12); g.set('brass', GOLD); for (const y of [.24, h * .55, h - .24]) g.lathe([[.08, y - .04], [.13, y], [.08, y + .04]], 12); g.lathe([[.1, h - .2], [.24, h - .12], [.26, h - .06], [.2, h - .04]], 12); g.lathe([[.22, h + .48], [.29, h + .52], [.2, h + .66], [.07, h + .78], [0, h + .8]], 12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.rod([Math.sin(a) * .21, h - .05, Math.cos(a) * .21], [Math.sin(a) * .21, h + .5, Math.cos(a) * .21], .014, 4); } g.at(0, h + 1.02, 0, 0, () => { star(g, .27, .08, 8); g.push(RY(PI / 2)); star(g, .27, .08, 8); g.pop(); }); g.set('glow', [1, .78, .42], 84); g.lathe([[0, h], [.13, h + .02], [.16, h + .22], [.12, h + .42], [0, h + .45]], 10); W.light(0, h + .2, 0, 9, [11, 7.6, 3.8]); W.bulb(0, h + .22, 0, .42, [1, .8, .5], 0); }); }
  W.light(0, 4.6, 6.2, 12, [9, 7, 5]); // 竜の顔を照らす
  // のぼり：紺の布に金の星。両わきに立てる
  for (const s of [1, -1]) g.at(s * (r + 1.0), 0, 4.0, s * -.35, () => { g.set('paint', NAVY); g.lathe([[.16, 0], [.16, .12], [.08, .2], [.065, 6.1]], 10); g.set('brass', GOLD); finial(g, 6.12, .42); g.rod([0, 5.55, 0], [s * 1.32, 5.55, 0], .032, 6); g.at(s * 1.32, 5.55, 0, 0, () => g.sphere(.07, 8, 6)); for (const q of [1, -1]) { g.set('damask', NAVY); sheet(g, 4, 9, (u, v) => { const x = s * mix(.12, 1.22, u), y = 5.5 - v * (3.1 + .42 * (1 - Math.abs(u - .5) * 2)); return [x, y, .10 * Math.sin(v * 5 + u * 2) * v + q * .006]; }, { inv: (q > 0) === (s > 0), su: 1, sv: 2 }); } g.set('brass', GOLD); for (const q of [1, -1]) g.at(s * .67, 4.35, q * .06, 0, () => star(g, .40, .03, 8)); });
  // 名前の看板
  g.pop(); { const [x, z] = at(r + 2.9, 5.3); signPost(W, 'wing', x, z, R.yaw - .28, 3.9, .72, NAVY); }
  // きょうの竜乗りの順位
  { const [x, z] = at(-r - 2.7, 5.0), w = 3.3, h = w * 138 / 352, y0 = 1.62, y1 = y0 + h + .12, X = w / 2 + .06; g.push(chain(T(x, 0, z), RY(R.yaw + .30))); for (const s of [-1, 1]) { g.at(s * (X - .22), 0, -.16, 0, () => { g.set('paint', NAVY); g.lathe([[.17, 0], [.17, .14], [.09, .24], [.08, y1 + .02], [0, y1 + .06]], 10); g.set('brass', GOLD); g.lathe([[.09, 1.0], [.14, 1.05], [.09, 1.1]], 10); }); W.round(s * (X - .22), -.16, .2, 0, 3); } g.set('paint', NAVY); g.bbox(-X, y0, -.12, X, y1, 0, .03); g.set('brass', GOLD); g.tube([[-X + .02, y0 + .02, .012], [X - .02, y0 + .02, .012], [X - .02, y1 - .02, .012], [-X + .02, y1 - .02, .012]], .024, 5, true); g.at(0, y1 + .32, -.06, 0, () => star(g, .34, .1, 8)); ledFace(W, 0, (y0 + y1) / 2, .015, w, 1, 3); W.light(0, .7, 1.4, 5, [4.6, 3.2, 1.6]); W.solid(-X, -.2, X, .1, 1.3, y1); g.pop(); }
  // 台には上がれない
  W.round(R.x, R.z, r + .1, 0, 3);
}

// 屋台ゲームの屋台（射的・輪投げ・くじ引き）の中の造り。外側の屋台は w-lands.js の stall が建て、カウンターの内側だけをここで作る
// 座標は屋台の中の向き：客は +z 側に立って −z を向く。x 右、カウンターの上は y 1.08、奥の壁は z −1.6
import { TAU, T } from './math.js';
import { signQ } from './signs.js';
import { GOODS, SLOT, PRIZES, TREATS, partOf, numOf } from './goods.js';
export const YATAI = { f1: 'ring', f3: 'shot', f5: 'lot' };
// 射的の棚：[台の高さ, 奥行きのまん中, 並べる数]。落ちた景品が後ろへ落ちるように、奥の壁との間をあけてある
export const RACK = [[1.16, -.72, 5], [1.62, -.92, 5], [2.08, -1.12, 4]], RACKW = .92;
// 輪投げの段：[段の高さ, 奥行き, 点]。棒は段ごとに3本、x は PEGX
export const STEP = [[.86, .12, 1], [1.06, -.46, 2], [1.26, -1.04, 3]], PEGX = [-.62, 0, .62], PEG = .24;
// くじ引きのひも：横木から下がる8本
export const CORD = 8, cordX = i => (i - (CORD - 1) / 2) * .195, BAR = [2.12, .30], CORDL = .80, HUE = [[.86, .16, .20], [.96, .62, .14], [.98, .85, .28], [.30, .62, .30], [.22, .58, .74], [.25, .32, .72], [.60, .32, .72], [.93, .48, .66]];
const NONE = T(0, -60, 0), wood = [.62, .44, .30], dark = [.42, .29, .20];

function shapes(W) {
  if (W.pm.yt_ring) return;
  // 輪：なわを巻いた輪に、赤い布を巻く
  W.proto('yt_ring', .2, 30, [{ op: g => { const P = Array.from({ length: 25 }, (_, i) => [Math.sin(i / 24 * TAU) * .115, 0, Math.cos(i / 24 * TAU) * .115]); g.set('canvas', [.90, .74, .46]); g.tube(P, .0125, 7); for (let k = 0; k < 4; k++) { g.set('canvas', [.80, .20, .22]); g.tube([-.16, 0, .16].map(d => { const a = k / 4 * TAU + d; return [Math.sin(a) * .115, 0, Math.cos(a) * .115]; }), .0145, 7); } } }]);
  W.proto('yt_cork', .04, 30, [{ op: g => { g.set('boards', [.86, .66, .44]); g.cyl(.013, -.017, .017, 10, .0105); } }]);
  // コルク銃：銃口が +z、手もとが原点
  W.proto('yt_gun', .7, 30, [{ op: g => { g.set('iron', [.24, .25, .28]); g.rod([0, .02, .10], [0, .02, .66], .0155, 10); g.rod([0, .02, .60], [0, .02, .665], .021, 10); g.set('brass', [.86, .66, .32]); g.rod([0, .02, .30], [0, .02, .335], .022, 10); g.box(-.004, .036, .63, .004, .052, .645); g.set('timber', [.60, .36, .20]); g.bbox(-.022, -.028, -.02, .022, .018, .36, .008); g.beam([0, -.008, .02], [0, -.075, -.26], .038, .075); g.bbox(-.021, -.125, -.30, .021, -.02, -.24, .008); g.set('iron', [.24, .25, .28]); g.tube([[0, -.03, .10], [0, -.065, .085], [0, -.07, .04], [0, -.035, .025]], .0035, 5); } }]);
  // くじのひも。上の端が原点
  for (let i = 0; i < CORD; i++) W.proto('yt_cord' + i, .5, 30, [{ op: g => { const c = HUE[i]; g.set('carpet', c); g.tube([[0, 0, 0], [.003, -CORDL * .5, .002], [0, -CORDL, 0]], .0075, 6); g.set('brass', [.88, .68, .34]); g.at(0, -CORDL - .012, 0, 0, () => g.sphere(.020, 10, 7)); g.set('carpet', c); g.at(0, -CORDL - .02, 0, 0, () => g.lathe([[.012, 0], [.020, -.02], [.026, -.10], [.022, -.105], [0, -.10]], 10)); } }], -CORDL / 2);
}
const item = (W, k, x, y, z, ry = 0, s = 1) => W.put('yt_' + k, x, y, z, ry, s);
const plank = (g, w, y, z, d, c = wood) => { g.set('timber', c); g.bbox(-w, y - .035, z - d / 2, w, y, z + d / 2, .008); };
// 棚の前に下げる、星のついた布
const skirt = (g, w, y, z, h, c) => { const n = 10; for (let i = 0; i < n; i++) { const a = -w + 2 * w * i / n, b = a + 2 * w / n; g.set('canvas', i & 1 ? [.96, .93, .85] : c); g.quad([a, y - h, z], [b, y - h, z], [b, y, z], [a, y, z]); g.tri3([a, y - h, z], [(a + b) / 2, y - h - .05, z], [b, y - h, z]); } };

// 奥の壁に張る幕の絵：屋台ごとに [絵が届かないときの色, 左へずらす割合（流れ星が、スマホの縦でも見えるように。空いた右端は、裏返した絵で続ける）, 絵]
const BACK = { shot: ['#02303a', .08], ring: ['#5c0008', 0], lot: ['#380d38', 0] };
export const backs = (ms = 6000) => Promise.race([Promise.all(Object.keys(BACK).map(async k => { const i = new Image(); i.src = `icons/yatai-${k}.webp`; try { await i.decode(); BACK[k][2] = i; } catch (_) { } })), new Promise(r => setTimeout(r, ms))]);

export function fitOut(W, sg, c) {
  shapes(W); const g = W.g, k = YATAI[sg], m = g.m, st = { k, id: 'yt-' + k, m, x: m[12], z: m[14] }; (W.yatai || (W.yatai = [])).push(st);
  // 店員。手前から見て右の、台のわき
  const p = W.world(1.72, 0, -.15); (W.clerks || (W.clerks = [])).push({ x: p[0], z: p[2], yaw: Math.atan2(m[8], m[10]), id: st.id });
  // 奥の壁の布。絵のある屋台は、その上に幕を張る
  g.set('canvas', { shot: [.20, .34, .30], ring: [.44, .14, .18], lot: [.10, .02, .16] }[k]); g.quad([-2.2, .9, -1.585], [2.2, .9, -1.585], [2.2, 2.88, -1.585], [-2.2, 2.88, -1.585]);
  { const id = 'yb-' + k; W.signs.add(id, 1016, 572, (q, w, h) => { const b = BACK[k]; q.fillStyle = b[0]; q.fillRect(-1, -1, w + 2, h + 2); if (!b[2]) return; const d = b[1] * w; q.drawImage(b[2], -d, 0, w, h); if (d) { q.translate(w * 2 - d, 0); q.scale(-1, 1); q.drawImage(b[2], 0, 0, w, h); } }); signQ(g, W.signs, id, 0, k === 'lot' ? 1.37 : 1.72 /* くじ引きは、大きな星が横木の下に見えるように下げる */, -1.58, 4.4, 2.475); }
  if (k === 'shot') {
    for (const [y, z] of RACK) { plank(g, 1.22, y, z, .24); skirt(g, 1.22, y - .035, z + .121, .07, c); } g.set('timber', dark); for (const s of [-1, 1]) { g.beam([s * 1.20, 0, -.66], [s * 1.20, 2.10, -1.20], .06, .06); g.beam([s * 1.20, 0, -1.22], [s * 1.20, 2.14, -1.22], .05, .05); }
    W.detail(() => { for (const x of [-1.95, -1.62]) { g.set('timber', dark); g.bbox(x - .13, 1.08, .86, x + .13, 1.10, 1.12, .006); } g.set('boards', [.86, .66, .44]); for (let i = 0; i < 9; i++) g.at(-1.95 + (i % 3) * .05 - .05, 1.10, .93 + Math.floor(i / 3) * .05, 0, () => g.cyl(.013, 0, .034, 8, .0105)); }); item(W, 'uchiwa', -1.62, 1.10, .98, .3);
  } else if (k === 'ring') {
    for (const [y, z, n] of STEP) { g.set('boards', [c, [.94, .90, .80], c][n - 1]); g.bbox(-1.12, .3, z - .29, 1.12, y, z + .29, .01); g.set('brass', [.88, .68, .34]); for (const x of PEGX) for (let i = 0; i < n; i++) g.at(x + (i - (n - 1) / 2) * .085, y - .075, z + .292, 0, () => star5(g, .034)); }
    for (const [y, z, n] of STEP) for (const x of PEGX) { g.set('timber', [.92, .86, .74]); g.at(x, y, z, 0, () => g.lathe([[.05, 0], [.05, .012], [.018, .02], [.0155, PEG - .02], [.012, PEG - .004], [0, PEG]], 12)); g.set('paint', [[.30, .62, .36], [.22, .48, .78], [.90, .34, .28]][n - 1]); g.at(x, y + PEG - .045, z, 0, () => g.cyl(.0175, 0, .03, 12)); }
    for (const [y, L] of [[1.72, ['uchiwa', 'chochin', 'kitsune', 'yoyo', 'happi']], [2.18, ['cracker', 'ramune', 'hanabi', 'cotton', 'shabon', 'apple']]]) { plank(g, 1.5, y, -1.45, .24, dark); L.forEach((q, i) => item(W, q, (i - (L.length - 1) / 2) * 2.5 / L.length, y, -1.42)); }
  } else {
    // 横木：左右の柱に渡した、しんちゅうの棒。ひもは、上の星の板を通って、奥の景品へのびる
    g.set('timber', dark); for (const s of [-1, 1]) g.bbox(s * 1.02 - .035, 0, BAR[1] - .035, s * 1.02 + .035, 2.30, BAR[1] + .035, .006); g.set('brass', [.88, .68, .34]); g.rod([-1.0, BAR[0], BAR[1]], [1.0, BAR[0], BAR[1]], .019, 10); g.set('paint', [.30, .22, .50]); g.bbox(-1.0, 2.16, BAR[1] - .02, 1.0, 2.36, BAR[1] + .02, .008); g.set('brass', [.90, .72, .36]); for (let i = 0; i < CORD; i++) g.at(cordX(i), 2.26, BAR[1] + .021, 0, () => star5(g, .05));
    const L = ['medal', 'yukata', 'kitsune', 'kingyo', 'happi', 'chochin', 'hachi', 'uchiwa'], Q = ['apple', 'shabon', 'ramune', 'cotton', 'yoyo', 'cracker', 'hanabi', 'apple']; for (const [y, z, A] of [[1.14, -.95, Q], [1.62, -1.18, L]]) { plank(g, 1.42, y, z, .26); skirt(g, 1.42, y - .035, z + .131, .07, c); A.forEach((q, i) => item(W, q, (i - 3.5) * .335, y, z)); } g.set('timber', dark); for (const s of [-1, 1]) g.beam([s * 1.4, 0, -.95], [s * 1.4, 1.62, -1.24], .05, .05);
    g.set('carpet', [.95, .90, .80]); for (let i = 0; i < CORD; i++) g.tube([[cordX(i), 2.14, BAR[1] - .03], [cordX(i) * 1.3, 2.05, -.4], [(i - 3.5) * .335, 1.92, -1.18]], .004, 4);
  }
}
const star5 = (g, r) => { const P = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, q = i & 1 ? r * .46 : r; return [Math.sin(a) * q, Math.cos(a) * q, 0]; }), n = [0, 0, 1], o = g.v(0, 0, r * .25, 0, 0, 1, 1, 0, 0, 0, 0), v = P.map(p => g.v(p[0], p[1], 0, p[0] / r * .5, p[1] / r * .5, .8, 1, 0, 0, p[0], p[1])); for (let i = 0; i < 10; i++) g.t(o, v[(i + 1) % 10], v[i]); };

export const kindOf = id => GOODS[SLOT[partOf(id)]][numOf(id) - 1][0]; // 品物の番号から、形の名
// 動く物の置き場。kinds: 景品の形の名と、用意する数。at に行列を入れると、そこに出る（null なら隠す）
export class Things {
  constructor(W) { shapes(W); this.L = []; this.M = {}; for (const [n, c] of [...PRIZES.map(id => [kindOf(id), 2]), ...TREATS.map(t => [t[0], 4]), ['gun', 1], ['cork', 1], ['ring', 6], ...HUE.map((_, i) => ['cord' + i, 1])]) this.M[n] = Array.from({ length: c }, () => { const o = { n, at: null }; W.addDyn('yt_' + n, () => o.at || NONE, { id: 0 }); this.L.push(o); return o; }); }
  // まだ使っていない n を1つ借りる
  take(n) { const o = this.M[n].find(q => !q.use); if (o) o.use = 1; return o || null; }
  free(o) { if (o) { o.use = 0; o.at = null; } }
}

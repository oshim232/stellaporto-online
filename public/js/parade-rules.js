// パレードの決まりごと：通り道・時刻表・乗る所・値段。描画には触れないので、試験からもそのまま読める
// 園の時計（秒）だけから、どの山車がどこにいるかが決まる。だから、知らせを送り合わなくても、みんなに同じパレードが見える
import { PI, TAU, clamp, smooth } from './math.js';
export const SLOT = 450, OPEN = 24, V = 1.2, GAP = 13.5, CARS = 5, SEATS = 5, COST = 5, BEAT = .5; // 7分半ごとに1回・始まりの合図から門が開くまで・進む速さ・山車の間隔・台数・1台に乗れる人数・星コインの枚数・1拍（秒）
export const HW = 1.7, HL = 3.5, DECK = .92; // 山車の半幅・半長・乗る床の高さ（m）
export const RISE = 7, REST = 40; // 門の中でせり上がる長さ、広場で止まって踊る長さ（秒）
export const NAME = ['ひだまりパレード', '星あかりパレード'];
// 乗る所（山車の前が +z）。0 がいちばん前のまん中。LEAD はキャラクターの立つ台
export const SPOT = [[0, 2.72], [1.12, 1.5], [-1.12, 1.5], [1.2, -.35], [-1.2, -.35]], LEAD = [0, .62, .34];

// ============ 通り道 ============
// 遊園の芝生の門 → 広場の東の道 → 噴水のまわりを1周半 → 西の道 → 港の門。角度は x=sin a, z=cos a（0 が南）
export const GATE = { x: 71, z: -21.5 }, GOAL = { x: -91, z: -25.5 }, RING = 17.5;
const R2 = 7, ZI = .8, ZO = .2, hit = z => { const c = z + R2, d = RING + R2, x = Math.sqrt(d * d - c * c); return [x, c, Math.atan2(x, c)]; }, A = hit(ZI), B = hit(ZO), R1 = 8, R3 = 8;
const SEG = [
  ['l', GATE.x, GATE.z, GATE.x, ZI - R1], ['a', GATE.x - R1, ZI - R1, R1, PI / 2, 0], ['l', GATE.x - R1, ZI, A[0], ZI], // 門を出て、広場へ
  ['a', A[0], A[1], R2, PI, PI + A[2]], ['a', 0, 0, RING, A[2], -TAU - B[2]], ['a', -B[0], B[1], R2, PI - B[2], PI], // 噴水のまわり
  ['l', -B[0], ZO, GOAL.x + R3, ZO], ['a', GOAL.x + R3, ZO - R3, R3, 0, -PI / 2], ['l', GOAL.x, ZO - R3, GOAL.x, GOAL.z],
].map(([k, ...q]) => k === 'l' ? { q, l: Math.hypot(q[2] - q[0], q[3] - q[1]), k } : { q, l: Math.abs(q[4] - q[3]) * q[2], k });
{ let d = 0; for (const s of SEG) { s.d = d; d += s.l; } }
export const LEN = SEG[SEG.length - 1].d + SEG[SEG.length - 1].l;
// はじまりから d メートルの所 → [x, z]。端の先は、まっすぐのばす
export function road(d) {
  if (d < 0) return [GATE.x, GATE.z + d]; if (d > LEN) return [GOAL.x, GOAL.z - (d - LEN)]; let s = SEG[0]; for (const q of SEG) if (d >= q.d) s = q; const k = (d - s.d) / s.l, q = s.q;
  if (s.k === 'l') return [q[0] + (q[2] - q[0]) * k, q[1] + (q[3] - q[1]) * k]; const a = q[3] + (q[4] - q[3]) * k; return [q[0] + Math.sin(a) * q[2], q[1] + Math.cos(a) * q[2]];
}
// 前後の車輪が道の上を通るように置いた、体の中心と向き。w: 車輪の間の半分
export function place(d, w = 2.1) { const a = road(d + w), b = road(d - w); return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, a: Math.atan2(a[0] - b[0], a[1] - b[1]) }; }
// 広場で止まる所：まん中の山車が、南（いちばん人の集まる側）に来たとき。2周目に止まる
export const HALT = SEG[4].d + (A[2] + TAU) * RING + GAP * (CARS - 1) / 2;
export const END = OPEN + (LEN + GAP * (CARS - 1)) / V + REST + RISE; // 最後の山車が港の門の中に下りるまで（秒）

// ============ 時刻表 ============
// s: その回が始まってからの秒数。先頭の進んだ道のり。止まるときと動き出すときは、少しずつ
const HT = OPEN + HALT / V, EZ = 2.4; // EZ: 止まる・動き出すのにかける秒数
export function head(s) {
  const f = s - HT; if (f < -EZ / 2) return (s - OPEN) * V; if (f < EZ / 2) { const u = f + EZ / 2; return HALT - EZ / 2 * V + V * (u - u * u / (2 * EZ)); }
  const g = f - REST; if (g < EZ / 2) return HALT; /* 減速で進む長さは EZ/2 ぶん */ const v = g - EZ / 2; if (v < EZ) return HALT + V * v * v / (2 * EZ); return HALT + V * (v - EZ / 2);
}
export const pace = s => { const f = s - HT, g = f - REST - EZ / 2; return V * (g > 0 ? clamp(g / EZ) : clamp(.5 - f / EZ)); }; // いまの速さ
export const resting = s => smooth(-1, 1.5, s - HT) * (1 - smooth(REST - 1, REST + 1.5, s - HT)); // 広場で止まっている度合い
// i 台目のようす。d 道のり、y 高さ（門の床下から上がり、最後に床下へ下りる）、on 見えている、go 乗れる（終点の手前では乗せない）
export function car(i, s) {
  const d = head(s) - i * GAP; if (d < -RISE * V || d > LEN + RISE * V) return { d, y: -9, on: false, go: false };
  const up = d < 0 ? 1 - smooth(-RISE * V, -.6, d) : d > LEN ? smooth(LEN + .4, LEN + RISE * V, d) : 0; return { d: clamp(d, 0, LEN), y: -7.4 * up, on: true, go: d > 3 && d < LEN - 16 };
}
// 園の時計 t（秒）から、何回目の何秒目か。みんなの園と友だちの園は、サーバーの時計にそろえる。ひとりのときは、入ったときを始まりとする
export const LAG = 1700; // share.js の clock() が足している秒数
export const slot = (t, off = LAG) => { const u = t - off, k = Math.floor(u / SLOT); return { k, s: u - k * SLOT }; };
export const night = h => h >= 17.9 || h < 5; // 夜の姿になる時刻

// ============ 席 ============
// 席の番号 → 山車と、乗る所。山車ごとに 5 席ずつ並ぶ
export const seatOf = n => ({ i: Math.floor(n / SEATS) % CARS, k: n % SEATS });
export const seatNo = (i, k = 0) => i * SEATS + k;
// 乗りたい席 want が空いていなければ、同じ山車の空いている席へ。それもなければ、近くの、いま乗れる山車へ。used: 使われている席の集まり、ok: 乗れる山車か（選んだ山車は、選んだ人の画面で確かめてある）
export function choose(want, used, ok = () => true) { const L = [want], i0 = seatOf(want).i, free = n => !used.has(n); for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const i = i0 + d; if (i >= 0 && i < CARS) for (let k = 0; k < SEATS; k++) L.push(seatNo(i, k)); } return L.find(n => free(n) && (seatOf(n).i === i0 || ok(seatOf(n).i))) ?? L.find(free) ?? want; }
export const okSeat = n => Number.isInteger(n) && n >= 0 && n < CARS * SEATS;

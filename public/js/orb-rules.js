// 星めぐりの天球儀の時刻表と、席の並び。u は出発の用意からの秒数。いっしょに乗る人は、同じ u で動く
import { TAU, clamp, smooth } from './math.js';
export const C = [0, -77], Y0 = 1.54; // 天球の間のまん中と、床の高さ
export const SEATS = 8, RS = 3.42, R0 = 2.62, R1 = 4.34; // 席の数、席の半径、台の内がわと外がわ
export const WAIT = 10, HI = 13, VOID = 23, ROOF = 44.1; // 出発までの秒数、天井の手前の高さ（床から）、星空の場面と、丸屋根の上の高さ
export const T_IN = 27.2, ROUND = [28.5, 52.5, 76.5], LEN = 24, FIN = 100.5, T_OUT = 108.2, T_BACK = 139.2, DUR = 154; // 星空へ入る、星座3つ、しめくくり、屋根の上へ出る、広間へもどる、終わり
const ORD = [0, 1, 7, 2, 6, 3, 5, 4]; // 席の番号順に、となりへ座っていく。0 は南（広場）向き
export const ang = s => ORD[(s % SEATS + SEATS) % SEATS] / SEATS * TAU;
// 台の高さと向き
export function ring(u) {
  if (u < T_IN) return [Y0 + HI * smooth(WAIT, T_IN - 3.6, u), 0]; if (u < T_OUT) return [VOID + .10 * Math.sin((u - T_IN) * .8), 0];
  if (u < T_BACK) return [ROOF + .9 * smooth(T_OUT + 5, T_OUT + 13, u) + .06 * Math.sin(u * .9), TAU * smooth(T_OUT + 2, T_BACK - 1, u)]; return [Y0 + HI * (1 - smooth(T_BACK + 2.6, DUR - 2, u)), 0];
}
// 星空のまく。1 のとき、まわりの景色がすっかり星空になる
export const veil = u => smooth(T_IN - 3.8, T_IN - .3, u) * (1 - smooth(T_OUT + .3, T_OUT + 5, u)) + smooth(T_BACK - 3.4, T_BACK - .3, u) * (1 - smooth(T_BACK + .3, T_BACK + 3.4, u));
// 目線の傾き。のぼるときは上、屋根の上では下を見る
export const tilt = u => .10 + .26 * smooth(WAIT, WAIT + 5, u) * (1 - smooth(T_IN - 2, T_IN + 1, u)) + .06 * smooth(T_IN, T_IN + 2, u) * (1 - smooth(T_OUT, T_OUT + 2, u)) - .34 * smooth(T_OUT, T_OUT + 3, u) * (1 - smooth(T_BACK - 3, T_BACK, u));
// 惑星の軌道のひらき具合。台が天球儀のところを通るあいだ、1
export const gate = u => smooth(WAIT - 5, WAIT + 3, u) * (1 - smooth(T_IN, T_IN + 3, u)) + smooth(T_BACK - 6, T_BACK - 1, u) * (1 - smooth(DUR - 5, DUR, u));
// 床で待っている台の、しずみ具合。前の台が出たあとに上がってきて、もどってくる前にしずむ
export const sunk = u => u < 0 || u > DUR ? 0 : 1 - smooth(WAIT + 6, WAIT + 11, u) * (1 - smooth(T_BACK - 5, T_BACK - 1, u));
export const stage = u => u < T_IN - 2 ? 'hall' : u < T_OUT ? 'stars' : u < T_BACK ? 'roof' : 'back';
export const lim = u => clamp(u, 0, DUR);
// 乗った人を、どの台のどの席にするか（サーバーが使う）。L: 乗っている人の [席, 時刻のずれ]、h: その人の画面のずれ、now: 園の時計（秒）。返り値は [席, ずれ]
// 出発前の台があればいっしょに乗り、なければ新しい台。3台とも飛んでいるときは、いちばんあとに出た台に途中から乗る
export const FLEET = 3, JOIN = WAIT - 1;
export function berth(L, h, now) {
  const G = new Map(); for (const [s, k] of L) { const u = now + k; if (u < -2 || u > DUR + 2) continue; if (!G.has(k)) G.set(k, new Set()); G.get(k).add(s); }
  const R = [...G].filter(([, q]) => q.size < SEATS).sort((a, b) => b[0] - a[0]).reverse(), W = R.filter(([k]) => now + k < JOIN), g = W[0] || (G.size >= FLEET ? R[0] : null); if (!g) return [0, h]; let s = 0; while (g[1].has(s)) s++; return [s, g[0]];
}
// 仲間と集まって、新しい台で出発できるか。K: 乗っている人の時刻のずれ
export const room = (K, now) => new Set(K.filter(k => now + k > -2 && now + k < DUR + 2)).size < FLEET;

// しぐさ：長さ（秒）と、キャラクター16体の体・腕の動かし方。
// 腕の短い体でも見分けがつくよう、体ごとの動き（跳ねる・かたむく・回る）と、空いている腕の動きを組み合わせる
import { PI, TAU, clamp, mix, smooth } from './math.js';
export const LAST = { wave: 3, cheer: 3.2, clap: 3.2, bow: 2.7, point: 3, photo: 3.4, dance: 6.6, heart: 2.6 };

// free: 空いている腕（1 左＝+x、-1 右）。手をふる・指さすのに使う  hold: 物を持っている腕を上げてよい角度（ない体は両手とも空く）
// L R: 休んでいるときの腕の向き  n: 腕の長さ  hw cy: 顔の横に手を出す位置（半幅・高さ）  gy zf: 胸の前に手を出す位置（高さ・前）  cx: 顔の中心のずれ（どれも見本の px）
// tip: のばせない短いひれ  lim: 腕を曲げてよい角度  prop: 両手を使うあいだ、しまっておく持ち物の骨  deep: おじぎの深さ  one: 胴がひと続きで、曲げずに傾ける体
export const ARMS = {
  m01: { free: -1, prop: 8, L: [-.22, -.38, .90], R: [.22, -.42, .88], n: 76, hw: 108, cy: 158, gy: 104, zf: 82 },
  m02: { free: -1, L: [-.21, -.48, .85], R: [.33, -.46, .82], n: 59, hw: 102, cy: 150, gy: 104, zf: 88 },
  m03: { free: 1, L: [.70, -.71, .07], R: [-.17, -.76, .63], hold: .75, n: 64, hw: 104, cy: 144, gy: 98, zf: 92 },
  m04: { free: 1, L: [1, .09, -.01], R: [-1, .09, .01], lim: .72, n: 60, tip: 1, hw: 104, cy: 205, gy: 150, zf: 60, deep: 1.3 },
  m05: { free: -1, L: [.84, -.51, .21], R: [-.84, -.51, .21], lim: 1.6, n: 56, tip: 1, hw: 132, cy: 96, gy: 60, zf: 70, one: 1 },
  m06: { free: -1, L: [.80, .47, .36], R: [-.97, .25, -.07], hold: .6, n: 74, hw: 112, cy: 158, gy: 104, zf: 84 },
  m07: { free: -1, L: [-.28, -.11, .95], R: [.38, -.12, .91], n: 70, hw: 96, cy: 158, gy: 96, zf: 100 },
  m08: { free: 1, L: [-.07, -.27, .96], R: [-.32, -.56, .77], hold: .7, n: 58, hw: 106, cy: 156, gy: 102, zf: 82 },
  m09: { free: -1, L: [.68, -.71, .17], R: [-.69, -.70, .17], n: 60, hw: 102, cy: 158, gy: 104, zf: 82 },
  m10: { free: -1, L: [.31, .42, .86], R: [-.12, -.88, .45], hold: .45, n: 59, hw: 106, cy: 156, gy: 100, zf: 92 },
  m11: { free: -1, L: [.63, -.10, .77], R: [-.15, -.80, .58], hold: .7, n: 47, hw: 108, cy: 156, gy: 100, zf: 78 },
  m12: { free: -1, L: [.35, -.93, .09], R: [-.34, -.93, .09], lim: 2.2, n: 80, tip: 1, hw: 134, cy: 150, gy: 96, zf: 60 },
  m13: { free: 1, L: [.28, -.61, .74], R: [.33, -.44, .84], n: 47, hw: 92, cy: 134, gy: 74, zf: 104, cx: 42, deep: .8 },
  m14: { free: -1, L: [.21, -.20, .96], R: [.29, -.25, .93], hold: .35, n: 51, hw: 112, cy: 164, gy: 108, zf: 88 },
  m15: { free: -1, L: [.30, .16, .94], R: [.75, -.19, .64], hold: 1, n: 107, hw: 132, cy: 140, gy: 84, zf: 122 },
  m16: { free: -1, L: [-.33, -.15, .93], R: [.33, -.16, .93], n: 60, hw: 104, cy: 164, gy: 104, zf: 134 },
};

// 1コマぶんの動き。y: 高さ(m) dx: 横のずれ sq: のびちぢみ a r w: 体の前後・左右・回り ta: 胸 ha hb hr: 頭 leg step: 足 hide: 持ち物をしまう度合い fun: 耳やしっぽの弾み
// L R: 手先の行き先 x y z(px) と、その効き具合
const M = { y: 0, dx: 0, sq: 1, a: 0, r: 0, w: 0, ta: 0, ha: 0, hb: 0, hr: 0, leg: 0, step: 0, hide: 0, fun: 0, L: [0, 0, 0, 0], R: [0, 0, 0, 0] };
const hand = (c, side, x, y, z) => { const A = side > 0 ? M.L : M.R; A[0] = (c.cx || 0) + side * x; A[1] = y; A[2] = z; A[3] = 1; }, both = f => { f(1); f(-1); };
const bump = (T, at, w) => { const x = (T - at) / w; return Math.exp(-x * x); };
export function act(q, T, c) {
  M.y = M.dx = M.a = M.r = M.w = M.ta = M.ha = M.hb = M.hr = M.leg = M.step = M.hide = M.fun = 0; M.sq = 1; M.L[3] = M.R[3] = 0; const f = c.free, { hw, cy, gy, zf } = c;
  if (q === 'wave') { const s = Math.sin(T * 9); hand(c, f, hw + 14 + 24 * s, cy + 26 - 12 * s, 46); M.r = f * (.08 + .03 * Math.sin(T * 4.5)); M.hr = -f * .12; M.y = .05 * Math.abs(Math.sin(T * 4.5)); M.fun = 1; }
  else if (q === 'cheer') { // しゃがんで、4回とび上がる
    const P = .66, n = (T - .16) / P, j = Math.floor(n), g = n - j; let up = .6; if (n < 0) { M.sq = 1 - .14 * smooth(0, 1, T / .16); up = .1; } else if (j < 4) { if (g < .7) { const z = g / .7, h = 4 * z * (1 - z); M.y = .34 * h; M.sq = 1 + .10 * Math.sin(z * TAU) * (z < .5 ? 1 : .5); M.leg = .55 * h; up = .5 + .5 * h; } else { const z = (g - .7) / .3; M.sq = 1 - .17 * Math.sin(z * PI); up = .5 - .25 * Math.sin(z * PI); } }
    both(s => hand(c, s, hw + 26 - 14 * up, cy - 42 + 92 * up, 46)); M.ha = -.12; M.r = .05 * Math.sin(T * PI / P); M.hide = 1; M.fun = 1;
  } else if (q === 'clap') { // 胸の前で打つ。ひれの短いものは、羽ばたくように打つ
    const o = .5 + .5 * Math.cos(T * TAU * 3.2); if (c.tip) both(s => hand(c, s, hw + 8, gy - 26 + (cy - gy + 40) * o, zf)); else if (c.hold) hand(c, f, -8 + 50 * o, gy + 4, zf + 2); else both(s => hand(c, s, 10 + 40 * o, gy + 6, zf));
    M.y = .022 * o; M.sq = 1 + .05 * (o - .5); M.ha = .07 - .10 * o; M.r = .055 * Math.sin(T * 5); M.hr = .06 * Math.sin(T * 5); M.hide = 1; M.fun = .6;
  } else if (q === 'bow') { const k = (smooth(0, .5, T) - smooth(1.65, 2.35, T)) * (c.deep || 1); M.a = (c.one ? .38 : .17) * k; M.ta = c.one ? 0 : .38 * k; M.ha = .34 * k; M.sq = 1 - .03 * k; }
  else if (q === 'point') { // 腕を横へまっすぐのばし、2回念を押す。顔もそちらへ向く
    const p = bump(T, .55, .13) + bump(T, 1.25, .13); hand(c, f, hw + 42 + 12 * p, gy + 40, 44); M.hb = f * .42; M.r = -f * (.07 + .05 * p); M.hr = f * .06; M.ha = -.06; M.y = .05 * p; M.fun = .3;
  } else if (q === 'photo') { // 顔の前でかまえて、写して、よろこぶ
    const s = smooth(1.75, 2, T), b = bump(T, 1.42, .07), g = Math.max(0, Math.sin((T - 1.95) * 7.2)); both(d => hand(c, d, mix(c.tip ? hw - 20 : 30, hw + 10, s), mix(c.tip ? cy : cy - 22, cy + 34, s), mix(zf + 14, 46, s))); M.hr = -f * .13 * (1 - s); M.r = -f * .05 * (1 - s) + .02 * Math.sin(T * 2.4); M.ha = .05 * (1 - s) - .1 * s; M.sq = 1 - .07 * b; M.y = T > 1.95 && T < 2.85 ? .13 * g : 0; M.hide = 1; M.fun = s;
  } else if (q === 'dance') { // 左右にゆれ、足ぶみし、最後にくるりと回って決める
    const b = T * 6.4, s = Math.sin(b / 2), e = smooth(4.3, 4.55, T), z = smooth(4.4, 5.35, T), p = smooth(5.3, 5.5, T); M.w = (1 - e) * .5 * s + (z < 1 ? TAU * z : 0); M.r = (1 - p) * .17 * s; M.dx = (1 - p) * .13 * s; M.hr = (1 - p) * -.15 * s; M.y = (1 - p) * .075 * Math.abs(Math.sin(b)) + .16 * Math.sin(clamp((T - 4.4) / .95) * PI); M.sq = 1 + (1 - p) * .055 * Math.cos(b * 2) - .1 * bump(T, 5.45, .09); M.step = (1 - p) * .5 * Math.sin(b);
    both(d => { const u = mix(.5 + .5 * Math.sin(b + (d > 0 ? 0 : PI)), 1, p); hand(c, d, hw + 22 - 10 * u, mix(gy - 4, cy + 44, u), 50); }); M.ha = -.1 * p; M.hide = 1; M.fun = 1;
  } else if (q === 'up') { both(s => hand(c, s, hw + 8 + 6 * Math.sin(T * 6), cy + 46, 44)); // 乗り物で両手を上げる
  } else if (q === 'heart') { const s = Math.sin(T * 5.4), o = smooth(.5, .8, T) - smooth(1.9, 2.2, T); both(d => c.tip ? hand(c, d, hw, cy + 10 * s, zf + 20) : hand(c, d, 14 + 20 * o, gy + 16 + 14 * o, zf + 6 + 26 * o)); M.r = .11 * s; M.hr = -.08 * s; M.y = .05 * Math.abs(Math.sin(T * 5.4)); M.hide = 1; M.fun = 1; }
  return M;
}

// しぐさの移り変わり：前のしぐさを戻してから次を始める。k: 0〜1 の効き具合、at: 始めた時刻
export function ease(st) {
  const h = st.h || (st.h = { q: '', k: 0, t: st.t, at: st.t }), dt = clamp(st.t - h.t, 0, .1), q = st.pose || ''; h.t = st.t;
  if (q !== h.q) { h.k = h.q ? Math.max(0, h.k - dt * 5.5) : 0; if (!h.k) { h.q = q; h.at = st.t; } } else if (q) h.k = Math.min(1, h.k + dt * 5); return h;
}
// 手をふる・指さす側（1 左、-1 右）。来園者は、右手だけがふさがっているときに左
export const free = st => { const F = st.f, H = ARMS[F.id]; return H ? H.free : F.hr && !F.hl ? 1 : -1; };
// 同じしぐさを続けて選んだとき、はじめからやり直す
export const again = (st, k) => { if (st && st.h && st.h.q === k) st.h.at = st.t; };
// 向き u を d へ重ねる最短の回転を、k の割合だけ掛けた 3x3 行列（行ごと）
export function swing(o, u, d, k, lim) {
  let x = u[1] * d[2] - u[2] * d[1], y = u[2] * d[0] - u[0] * d[2], z = u[0] * d[1] - u[1] * d[0]; const n = Math.hypot(x, y, z), w = u[0] * d[0] + u[1] * d[1] + u[2] * d[2]; let a = Math.atan2(n, w); if (lim && a > lim) a = lim; a *= k; if (n < 1e-5) { x = y = 0; z = 1; } else { x /= n; y /= n; z /= n; }
  const c = Math.cos(a), s = Math.sin(a), v = 1 - c; o[0] = c + x * x * v; o[1] = x * y * v - z * s; o[2] = x * z * v + y * s; o[3] = y * x * v + z * s; o[4] = c + y * y * v; o[5] = y * z * v - x * s; o[6] = z * x * v - y * s; o[7] = z * y * v + x * s; o[8] = c + z * z * v; return o;
}

// しぐさ：長さ（秒）と、キャラクター16体の体・腕の動かし方。
// 腕の短い体でも見分けがつくよう、体ごとの動き（跳ねる・かたむく・回る）と、空いている腕の動きを組み合わせる
import { PI, TAU, clamp, mix, smooth } from './math.js';
import { danceM, danceU } from './parade-dance.js';
export const LAST = { wave: 3, cheer: 3.2, clap: 3.2, bow: 2.7, point: 3, photo: 3.4, dance: 6.6, heart: 2.6, eat: 2.4, share: 2.4, lick: 5.2 };
// ポップコーンをひとくち食べる進み具合（続けて食べるときは、同じ長さでくり返す）。k 手をのばす度合い、m 入れ物（0）から口（1）へ、dig 中をさぐる、has 1つぶを持っている、chew もぐもぐする
export const bite = T => { T %= LAST.eat; const on = (a, b) => T > a && T < b; return { T, k: smooth(0, .34, T) * (1 - smooth(1.24, 1.72, T)), m: smooth(.62, .98, T), dig: on(.34, .62) ? Math.sin((T - .34) / .28 * PI) : 0, has: on(.5, 1.12), chew: smooth(1.05, 1.2, T) * (1 - smooth(2.05, 2.35, T)) }; };

// 手に持った物を口へ運ぶ度合い。lick 2回食べる、blow しゃぼん玉をふく、spark 花火を前へ出す
export const lick = (T, q) => q !== 'lick' ? smooth(0, .3, T) : (T %= 2.5, smooth(.05, .45, T) * (1 - smooth(1.35, 1.8, T)));

// free: 空いている腕（1 左＝+x、-1 右）。手をふる・指さすのに使う  hold: 物を持っている腕を上げてよい角度（ない体は両手とも空く）
// L R: 休んでいるときの腕の向き  n: 腕の長さ  hw cy: 顔の横に手を出す位置（半幅・高さ）  gy zf: 胸の前に手を出す位置（高さ・前）  cx: 顔の中心のずれ（どれも見本の px）
// solo: 食べるとき、もう片方の手をそえない  tip: のばせない短いひれ  lim: 腕を曲げてよい角度  prop: 両手を使うあいだ、しまっておく持ち物の骨  deep: おじぎの深さ  one: 胴がひと続きで、曲げずに傾ける体  lay: あおむけに転んだとき、床に着くように上げる高さ(m)
export const ARMS = {
  m01: { free: -1, lay: .11, prop: 8, L: [-.22, -.38, .90], R: [.22, -.42, .88], n: 76, hw: 108, cy: 158, gy: 104, zf: 82 },
  m02: { free: -1, lay: .17, L: [-.21, -.48, .85], R: [.33, -.46, .82], n: 59, hw: 102, cy: 150, gy: 104, zf: 88 },
  m03: { free: 1, lay: .04, L: [.70, -.71, .07], R: [-.17, -.76, .63], hold: .75, n: 64, hw: 104, cy: 144, gy: 98, zf: 92 },
  m04: { free: 1, lay: -.05, L: [1, .09, -.01], R: [-1, .09, .01], lim: .72, n: 60, tip: 1, hw: 104, cy: 205, gy: 150, zf: 60, deep: 1.3 },
  m05: { free: -1, lay: .42, L: [.84, -.51, .21], R: [-.84, -.51, .21], lim: 1.6, n: 56, tip: 1, hw: 132, cy: 96, gy: 60, zf: 70, one: 1 },
  m06: { free: -1, lay: .06, L: [.80, .47, .36], R: [-.97, .25, -.07], hold: .6, n: 74, hw: 112, cy: 158, gy: 104, zf: 84 },
  m07: { free: -1, lay: .04, L: [-.28, -.11, .95], R: [.38, -.12, .91], n: 70, hw: 96, cy: 158, gy: 96, zf: 100 },
  m08: { free: 1, lay: .16, L: [-.07, -.27, .96], R: [-.32, -.56, .77], hold: .7, n: 58, hw: 106, cy: 156, gy: 102, zf: 82 },
  m09: { free: -1, lay: .02, L: [.68, -.71, .17], R: [-.69, -.70, .17], n: 60, hw: 102, cy: 158, gy: 104, zf: 82 },
  m10: { free: -1, lay: .17, L: [.31, .42, .86], R: [-.12, -.88, .45], hold: .45, n: 59, hw: 106, cy: 156, gy: 100, zf: 92 },
  m11: { free: -1, lay: .19, L: [.63, -.10, .77], R: [-.15, -.80, .58], hold: .7, n: 47, hw: 108, cy: 156, gy: 100, zf: 78 },
  m12: { free: -1, lay: -.02, L: [.35, -.93, .09], R: [-.34, -.93, .09], lim: 2.2, n: 80, tip: 1, hw: 134, cy: 150, gy: 96, zf: 60 },
  m13: { free: 1, solo: 1, lay: .35, L: [.28, -.61, .74], R: [.33, -.44, .84], n: 47, hw: 92, cy: 134, gy: 74, zf: 104, cx: 42, deep: .8 },
  m14: { free: -1, lay: -.05, L: [.21, -.20, .96], R: [.29, -.25, .93], hold: .35, n: 51, hw: 112, cy: 164, gy: 108, zf: 88 },
  m15: { free: -1, lay: .06, L: [.30, .16, .94], R: [.75, -.19, .64], hold: 1, n: 107, hw: 132, cy: 140, gy: 84, zf: 122 },
  m16: { free: -1, lay: .06, L: [-.33, -.15, .93], R: [.33, -.16, .93], n: 60, hw: 104, cy: 164, gy: 104, zf: 134 },
};

// 1コマぶんの動き。y: 高さ(m) dx dz: 横・前へのずれ sq: のびちぢみ a r w: 体の前後・左右・回り ta: 胸 ha hb hr: 頭 leg step: 足 hide: 持ち物をしまう度合い fun: 耳やしっぽの弾み arm off: 腕をのばしてよい倍率と、それでも届かないとき前へずらしてよい長さ(px)
// L R: 手先の行き先 x y z(px) と、その効き具合
const NONE = {}, M = { y: 0, dx: 0, dz: 0, sq: 1, a: 0, r: 0, w: 0, ta: 0, ha: 0, hb: 0, hr: 0, leg: 0, step: 0, hide: 0, fun: 0, arm: 1.38, off: 1e3, L: [0, 0, 0, 0], R: [0, 0, 0, 0] };
const hand = (c, side, x, y, z) => { const A = side > 0 ? M.L : M.R; A[0] = (c.cx || 0) + side * x; A[1] = y; A[2] = z; A[3] = 1; }, both = f => { f(1); f(-1); };
const bump = (T, at, w) => { const x = (T - at) / w; return Math.exp(-x * x); };
export function act(q, T, c, du) {
  M.y = M.dx = M.dz = M.a = M.r = M.w = M.ta = M.ha = M.hb = M.hr = M.leg = M.step = M.hide = M.fun = 0; M.sq = 1; M.arm = 1.38; M.off = 1e3; M.L[3] = M.R[3] = 0; const f = c.free, { hw, cy, gy, zf } = c;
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
  else if (q === 'eat') { // B: 首から下げた入れ物と口の位置（px）。空いている手でつまんで口へ運び、もう片方の手は入れ物にそえる。腕の短いものは、ほうり上げて口で受ける
    const B = du || NONE, b = bite(T), up = B.top || gy, z = B.z || zf, w = Math.sin(T * 13) * b.chew, set = (s, x, y, d, k) => { const A = s > 0 ? M.L : M.R; A[0] = x; A[1] = y; A[2] = d; A[3] = k; }; M.off = 40; M.hide = 1; M.fun = .4 * b.chew; M.sq = 1 + .028 * w - .05 * bump(T % LAST.eat, 1.12, .07); M.hr = .035 * Math.sin(T * 6.5) * b.chew; M.ha = -.07 * bump(T % LAST.eat, 1.08, .16) + .05 * b.dig;
    if (c.tip) { const f2 = bump(T % LAST.eat, .52, .12); both(s => hand(c, s, hw + 8, gy - 20 + 62 * f2, zf)); M.ha = -.24 * bump(T % LAST.eat, .92, .24) + .1 * f2; M.y = .05 * bump(T % LAST.eat, 1.12, .1); }
    else { set(f, mix((B.x || 0) + f * 7, (c.cx || 0) + f * 13, b.m), mix(up + 7 - 9 * b.dig, (B.my || cy) - 6, b.m), mix(z + 2, (B.mz || zf) + 7, b.m), b.k); if (c.solo) { M.arm = .95; M.off = 90; } else if (!c.hold) set(-f, (B.x || 0) - f * (B.r || 28), up - (B.h || 40) * .5, z + 4, .9); }
  }
  else if (q === 'share') { // ほかの人のケースからつまんで食べる。B: 相手のケースの口（sx sy sz）と、自分の口の位置（px）。相手のほうへ体をかたむけて手をのばす
    const B = du || NONE, b = bite(T), u = T % LAST.eat, k = b.k * (1 - b.m), w = Math.sin(T * 13) * b.chew; M.off = 90; M.arm = 1.55; M.hide = 1; M.fun = .5 * b.chew; M.a = (c.one ? .2 : .13) * k; M.ta = c.one ? 0 : .1 * k; M.dz = .05 * k; M.sq = 1 + .028 * w - .05 * bump(u, 1.12, .07); M.hr = .035 * Math.sin(T * 6.5) * b.chew; M.ha = -.07 * bump(u, 1.08, .16) + .06 * b.dig;
    if (c.tip) { const f2 = bump(u, .52, .12); both(s => hand(c, s, hw * .6, gy - 10 + 50 * f2, zf + 40)); M.ha = -.24 * bump(u, .92, .24) + .1 * f2; M.y = .05 * bump(u, 1.12, .1); }
    else { const A = f > 0 ? M.L : M.R; A[0] = mix(B.sx || 0, (c.cx || 0) + f * 13, b.m); A[1] = mix((B.sy || gy) + 8 - 9 * b.dig, (B.my || cy) - 6, b.m); A[2] = mix(B.sz || zf + 80, (B.mz || zf) + 7, b.m); A[3] = b.k; }
  }
  else if (q === 'spark') { const k = lick(T, q), A = f > 0 ? M.L : M.R; A[0] = (c.cx || 0) + f * hw * (c.tip ? .9 : .62); A[1] = cy - 14 + 3 * Math.sin(T * 1.7); A[2] = zf + 34; A[3] = k; M.off = 60; M.arm = 1.5; M.hide = 1; M.ha = -.05 * k; M.fun = .4 * k; } // 手持ち花火を、体の前へ出す
  else if (q === 'lick' || q === 'blow') { // 屋台の景品を、口もとへ運ぶ。腕の届かないものは、体をかたむけて近づける
    const B = du || NONE, k = lick(T, q), u = T % 2.5, ch = q === 'lick' ? smooth(1.0, 1.2, u) * (1 - smooth(2.1, 2.4, u)) : 0, w = Math.sin(T * 13) * ch; const A = f > 0 ? M.L : M.R; A[0] = (c.cx || 0) + f * (c.tip ? hw * .5 : 22); A[1] = (B.my || cy) - 26; A[2] = (B.mz || zf) + 16; A[3] = k; M.off = 60; M.arm = 1.5; M.hide = 1; M.ha = .06 * k; M.hr = f * .05 * k + .035 * Math.sin(T * 6.5) * ch; M.sq = 1 + .028 * w; M.y = .02 * Math.abs(w); M.fun = .4 * ch; if (c.tip) { M.a = .08 * k; M.r = f * .06 * k; }
  }
  else if (DUEL.has(q)) face2(q, T, c, du || NIL);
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

// ============ 向かい合って遊ぶミニゲームの動き ============
// jan じゃんけん・hoi 指をさす・turn 顔を向ける（T は「じゃん」「あっち」を 0 とした秒。拍は .48 秒おき、.96 秒で決まる。負なら待っているあいだ）
// para パレードの振り付け（parade-dance.js）
// aim 早うちの構え・toss 星を投げる・box 格闘の構え・punch・kick・guard・hurt・comet 必殺技・dizzy 目が回る・flop しりもち・gloom しょんぼり
// du: { dir: 向き（0 上 1 右 2 下 3 左、自分から見て）, arm: パンチの腕（1 左、-1 右） }
export const DUEL = new Set(['jan', 'hoi', 'turn', 'aim', 'toss', 'box', 'punch', 'kick', 'guard', 'hurt', 'comet', 'dizzy', 'flop', 'gloom', 'para']);
const NIL = {}, BT = .48, HIT = .96, sway = (T, a, b) => a * Math.sin(T * b), side = d => d === 3 ? 1 : d === 1 ? -1 : 0; // side: 向きが左なら 1、右なら -1
// 拍に合わせて上下する手（0 下 1 上）と、決まるときに前へ出る度合い
const pump = T => T < -.24 ? .62 + .08 * Math.sin(T * 5) : T < HIT ? .5 - .5 * Math.cos(T / BT * TAU) : 0, out = (T, at = HIT, w = .07) => smooth(at - w, at + w * .6, T);
// 当たったときの、はじかれる強さ（すぐ立ち上がり、ゆっくり戻る）。パンチの腕ののび
const jolt = T => T < .05 ? T / .05 : Math.exp(-(T - .05) * 4.6), reachP = T => T < .165 ? smooth(.03, .15, T) : 1 - smooth(.2, .4, T);

// キャラクター16体。手の行き先は見本の px
function face2(q, T, c, du) {
  const f = c.free, { hw, cy, gy, zf } = c, X = side(du.dir), set = (s, x, y, z) => { const A = s > 0 ? M.L : M.R; A[0] = (c.cx || 0) + x; A[1] = y; A[2] = z; A[3] = 1; }; M.hide = 1; M.arm = 1.62; M.off = 9; // のびすぎて体から離れないように
  if (q === 'para') return danceM(T, c, du, M, hand, both);
  if (q === 'jan') { const u = pump(T), o = out(T); hand(c, f, mix(hw * .62, hw * .28, o), mix(gy - 16 + 96 * u, gy + 30, o), mix(zf - 4, zf + 74, o)); M.y = .05 * u * (1 - o) + .05 * bump(T, HIT + .02, .07); M.a = mix(.10 * (1 - u), .16, o); M.w = -f * .22 * o; M.dz = .12 * o; M.ha = -.12 * o; M.sq = 1 - .06 * (1 - u) * (1 - o); M.fun = .6; }
  else if (q === 'hoi') { // 指で相手の鼻先をねらい、決まる拍でさっと向きを変える
    const o = out(T, HIT, .05), w = T > -.1 && T < HIT ? 1 : .35, x0 = f * hw * .3 + 14 * w * Math.sin(T * 13), y0 = cy - 12 + 14 * w * Math.cos(T * 13), P = X ? [X * (hw + 74), cy - 6, 40] : du.dir === 0 ? [f * hw * .42, cy + 150, 30] : [f * hw * .34, gy - 96, zf + 30]; set(f, mix(x0, P[0], o), mix(y0, P[1], o), mix(zf + 62, P[2], o));
    M.w = mix(-f * .14, X * .34, o); M.r = -X * .16 * o; M.a = mix(.08, du.dir === 0 ? -.16 : du.dir === 2 ? .24 : .02, o); M.y = (du.dir === 0 ? .09 : .02) * o; M.hb = X * .3 * o; M.ha = (du.dir === 0 ? -.2 : du.dir === 2 ? .2 : 0) * o; M.sq = 1 + (du.dir === 0 ? .06 : du.dir === 2 ? -.07 : 0) * o; M.fun = .5;
  } else if (q === 'turn') { // どきどきしながら待ち、決まる拍で顔ごと向く
    const o = out(T, HIT, .05), v = 1 - o, k = T > 0 ? 1 : .45; both(s => hand(c, s, hw * .42, gy + 8, zf + 8)); M.w = X * .62 * o + v * k * .06 * Math.sin(T * 17); M.hb = X * .62 * o; M.r = -X * .07 * o; M.a = du.dir === 0 ? -.24 * o : du.dir === 2 ? .27 * o : 0; M.ha = du.dir === 0 ? -.42 * o : du.dir === 2 ? .42 * o : 0; M.y = du.dir === 0 ? .06 * o : 0; M.sq = 1 - v * k * (.03 + .02 * Math.sin(T * 9)) + (du.dir === 2 ? -.06 : 0) * o; M.fun = .3;
  } else if (q === 'aim') { both(s => hand(c, s, hw + 12, gy - 40 + 4 * Math.sin(T * 2.6 + s), 34)); M.sq = .95 + .012 * Math.sin(T * 2.6); M.a = .10; M.w = sway(T, .07, 1.7); M.hr = sway(T, .03, 1.7); }
  else if (q === 'toss') { const o = smooth(0, .14, T) - smooth(.75, 1.15, T), b = bump(T, .02, .05); hand(c, f, mix(hw + 10, hw * .16, o), mix(cy + 36, gy + 30, o), mix(-6, zf + 96, o)); M.a = .24 * o - .1 * b; M.dz = .16 * o; M.w = -f * .34 * o; M.y = .08 * bump(T, .1, .08); M.sq = 1 + .05 * o; M.fun = .5; }
  else if (q === 'box') { const b = Math.abs(Math.sin(T * 5.2)); both(s => hand(c, s, hw * .44, gy + 30 + 5 * Math.sin(T * 10.4 + s), zf + 18)); M.y = .035 * b; M.sq = .975 + .03 * b; M.w = -f * .16 + sway(T, .05, 2.6); M.a = .07 + .1 * (du.mv || 0); M.r = sway(T, .03, 5.2); if (du.mv) { const s = Math.sin(du.far / .17); M.step = .5 * s * Math.min(1, Math.abs(du.mv) * 2); M.r += .07 * s * Math.abs(du.mv); } M.fun = .3; }
  else if (q === 'punch') { const p = c.hold ? f : du.arm || f, e = reachP(T); hand(c, p, hw * mix(.44, .08, e), gy + 32, zf + 14 + 118 * e); hand(c, -p, hw * .46, gy + 26, zf + 10); M.w = -p * mix(.12, .52, e); M.dz = .24 * e; M.a = .06 + .16 * e; M.y = .04 * e; M.sq = 1 + .07 * e; M.ha = -.08 * e; M.fun = .4; if (c.tip) { M.dz *= 1.5; M.a += .16 * e; } }
  else if (q === 'kick') { // ひねってとび上がり、くるりと回って体ごとぶつかる
    const a = smooth(0, .16, T) - smooth(.16, .24, T), z = smooth(.18, .5, T), h = Math.sin(clamp((T - .16) / .4) * PI); both(s => hand(c, s, hw + 24, cy - 46, 30)); M.sq = 1 - .17 * a + .07 * h - .1 * bump(T, .6, .06); M.w = -f * .5 * a + f * TAU * z; M.y = .32 * h; M.dz = .46 * bump(T, .37, .15); M.a = -.12 * h + .1 * a; M.r = f * .16 * h; M.leg = .9 * h; M.fun = 1;
  } else if (q === 'guard') { both(s => hand(c, s, hw * .34, mix(gy, cy, .55), zf + 26)); M.sq = .92 + .008 * Math.sin(T * 14); M.a = .12; M.ha = .12; }
  else if (q === 'hurt') { const k = jolt(T); both(s => hand(c, s, hw + 34 * k, gy + 20 + 40 * k, 26)); M.a = -.44 * k; M.dz = -.08 * k; M.y = .09 * k; M.sq = 1 + .08 * k - .05 * bump(T, .02, .03); M.w = f * .26 * k; M.ha = -.2 * k; M.leg = .5 * k; M.fun = 1; }
  else if (q === 'comet') { // ためて、流れ星のように回りながらつっこむ
    const a = smooth(0, .12, T) - smooth(.3, .36, T), d = smooth(.31, .4, T) - smooth(.62, .82, T), z = smooth(.33, .66, T); both(s => hand(c, s, mix(hw + 14, hw * .22, d), mix(gy + 20 + 46 * a, gy + 44, d), mix(30, zf + 116, d))); M.sq = 1 - .16 * a + .12 * d; M.dx = .018 * a * Math.sin(T * 70); M.a = -.1 * a + .58 * d; M.w = f * TAU * 2 * z; M.y = .16 * d; M.leg = .8 * d; M.fun = 1;
  } else if (q === 'dizzy') { both(s => hand(c, s, hw * .9, gy - 34 + 12 * Math.sin(T * 3.4 + s), 30)); M.r = sway(T, .17, 3.4); M.w = sway(T, .24, 2.3); M.a = .05 + sway(T + .4, .06, 3.4); M.hr = sway(T + .2, .2, 3.4); M.sq = .96 + .02 * Math.sin(T * 6.8); M.fun = .5; }
  else if (q === 'flop') { // あおむけに、ころんとひっくり返る
    const d = smooth(0, .34, T), z = clamp(T / .4); both(s => hand(c, s, hw + 30, gy + 18 + 8 * Math.sin(T * 2.7 + s), 6)); M.y = (.30 + c.lay) * d + .26 * Math.sin(z * PI) * (1 - d * .4) + .07 * Math.sin(clamp((T - .4) / .24) * PI); M.a = -1.22 * d; M.dz = .16 * d; M.sq = 1 - .10 * bump(T, .42, .06); M.leg = .55 * d; M.ha = .3 * d; M.hr = sway(T, .16 * d, 2.7); M.r = sway(T, .10 * d, 2.2); M.fun = .3; }
  else if (q === 'gloom') { const d = smooth(0, .4, T); both(s => hand(c, s, hw * .52, gy - 54, zf - 16)); M.a = .15 * d; M.ha = .4 * d; M.sq = 1 - .075 * d; M.r = sway(T, .035, 1.7); M.hr = sway(T, .05, 1.7); }
}

// 来園者。手の行き先は、肩からの向き（腕の長さが1。x は外が＋）。足首の行き先は、立っているときからのずれ（脚の長さが1）
// x 横（左が＋。脚の長さが1） y 腰の高さ z 前へのずれ a w r 体の前後・回り・左右 ta tw tr 胸 ha hb hr 頭 sit しりもちの度合い  L R 手 [外, 上, 前, 効き]  l q 左右の足 [外, 上, 前, つま先]
const U = { x: 0, y: 0, z: 0, a: 0, w: 0, r: 0, ta: 0, tw: 0, tr: 0, ha: 0, hb: 0, hr: 0, sit: 0, L: [0, 0, 0, 0], R: [0, 0, 0, 0], l: [0, 0, 0, 0], q: [0, 0, 0, 0] };
const arm = (s, x, y, z) => { const A = s > 0 ? U.L : U.R; A[0] = x; A[1] = y; A[2] = z; A[3] = 1; }, foot = (s, x, y, z, p = 0) => { const A = s > 0 ? U.l : U.q; A[0] = x; A[1] = y; A[2] = z; A[3] = p; };
export function man(q, T, f, two, du) { // f: 主に使う腕（1 左、-1 右） two: 両手が空いている
  du = du || NIL;
  for (const k in U) typeof U[k] === 'number' ? U[k] = 0 : U[k].fill(0); const X = side(du.dir); if (q === 'para') { danceU(T, du, U, arm, foot); return U; }
  if (q === 'jan') { const u = pump(T), o = out(T); arm(f, mix(.16, -.06, o), mix(-.66 + .74 * u, -.1, o), mix(.52, .95, o)); arm(-f, .36, -.62, .02); U.tw = -f * (.10 + .30 * o); U.hb = f * .26 * o; U.ta = .05 + .06 * (1 - u) * (1 - o) + .1 * o; U.z = .10 * o; U.y = -.015 - .02 * (1 - u) * (1 - o) - .02 * o; foot(f, .05, 0, .13 * o); foot(-f, .05, 0, -.08 * o); }
  else if (q === 'hoi') {
    const o = out(T, HIT, .05), w = T > -.1 && T < HIT ? 1 : .35, a = [.0 + .06 * w * Math.sin(T * 13), .16 + .06 * w * Math.cos(T * 13), .95], P = X ? X === f ? [.96, .16, .16] : [-.72, .12, .62] : du.dir === 0 ? [.1, 1, .12] : [.06, -.66, .72]; arm(f, ...a.map((v, i) => mix(v, P[i], o))); arm(-f, .36, -.62, .02);
    U.tw = mix(-f * .2, X * .3, o); U.hb = mix(f * .14, X * .4, o); U.ta = (du.dir === 0 ? -.1 : du.dir === 2 ? .2 : .03) * o; U.ha = (du.dir === 0 ? -.35 : du.dir === 2 ? .28 : 0) * o; U.tr = -X * .08 * o; foot(f, .05, 0, .10); foot(-f, .05, 0, -.06); U.y = -.012;
  } else if (q === 'turn') { const o = out(T, HIT, .05), v = 1 - o, k = T > 0 ? 1 : .45; for (const s of [1, -1]) { arm(s, .1, mix(-.52, -.7, o), mix(.5, .22, o)); foot(s, .05, 0, 0); } U.hb = X * 1.12 * o + v * k * .05 * Math.sin(T * 17); U.tw = X * .34 * o; U.w = X * .12 * o; U.ha = du.dir === 0 ? -.62 * o : du.dir === 2 ? .62 * o : 0; U.ta = du.dir === 0 ? -.14 * o : du.dir === 2 ? .26 * o : .03; U.y = -.02 - .012 * v * k * (1 + Math.sin(T * 9)); }
  else if (q === 'aim') { for (const s of [1, -1]) { arm(s, .46, -.68, .14 + .02 * Math.sin(T * 2.6 + s)); foot(s, .13, 0, s === f ? -.08 : .1); } U.y = -.05; U.ta = .12; U.ha = -.06; U.tw = sway(T, .04, 1.7); }
  else if (q === 'toss') { const o = smooth(0, .14, T) - smooth(.75, 1.15, T); arm(f, mix(.42, -.04, o), mix(.5, .06, o), mix(-.42, .98, o)); arm(-f, mix(.1, .4, o), mix(.1, -.6, o), mix(.7, -.1, o)); U.tw = f * mix(.5, -.42, o); U.hb = -f * mix(.4, -.34, o); U.ta = .18 * o; U.z = .14 * o; U.y = -.04; foot(-f, .05, 0, .24 * o); foot(f, .05, 0, -.16 * o); }
  else if (q === 'box') { const b = Math.sin(T * 8.4); U.w = f * .42; U.hb = -f * .40; U.y = -.05 + .016 * b; U.ta = .07; arm(-f, -.02, .04 + .02 * b, .64); arm(f, -.04, .03 - .02 * b, .46); const m = Math.min(1, Math.abs(du.mv || 0) * 1.6), h = (du.far || 0) / .13, s = Math.sin(h) * m, c = Math.cos(h) * m * Math.sign(du.mv || 1); foot(-f, .03, .07 * Math.max(0, c), .2 + .11 * s); foot(f, .07, Math.max(0, b) * .012 + .07 * Math.max(0, -c), -.2 - .11 * s, .25); U.ta += .06 * (du.mv || 0); }
  else if (q === 'punch') { const p = two ? du.arm || f : f, e = reachP(T), m = p === f; U.w = f * (m ? mix(.42, -.16, e) : mix(.42, .56, e)); U.hb = -U.w * .95; U.y = -.05 - .02 * e; U.z = .2 * e; U.ta = .07 + .1 * e; arm(p, mix(-.02, m ? .02 : -.02, e), mix(.04, .08, e), mix(m ? .46 : .64, 1.06, e)); arm(-p, -.04, .06, .46); foot(-f, .03, 0, .2 + .06 * e); foot(f, .07, 0, -.2 - .04 * e, .4 * e); }
  else if (q === 'kick') { // ひざを上げてから、前へけり出す
    const c = smooth(.03, .24, T) * (1 - smooth(.5, .74, T)), e = smooth(.24, .33, T) * (1 - smooth(.42, .56, T)); U.w = f * mix(.42, -.42, c); U.hb = -U.w * .9; U.y = -.03; U.ta = .04 - .34 * e; U.ha = .26 * e; U.z = .16 * e; arm(-f, .3, -.12, .5); arm(f, .42, -.42, -.05 + .1 * c); foot(-f, .03, 0, mix(.2, .02, c)); foot(f, .05 * (1 - c), mix(0, mix(.42, .74, e), c), mix(-.2, mix(.18, .86, e), c), -.25 * e);
  } else if (q === 'guard') { for (const s of [1, -1]) arm(s, -.2, .16, .5); U.w = f * .22; U.hb = -f * .18; U.y = -.1; U.ta = .2; U.ha = .16; foot(-f, .05, 0, .2); foot(f, .08, 0, -.2, .2); }
  else if (q === 'hurt') { const k = jolt(T); for (const s of [1, -1]) arm(s, mix(.1, .62, k), mix(-.5, .1, k), .4); U.w = f * .3; U.ta = -.46 * k; U.ha = -.34 * k; U.hr = f * .16 * k; U.z = -.1 * k; U.y = -.05; foot(-f, .03, .08 * k, .22); foot(f, .08, 0, -.2 - .08 * k); }
  else if (q === 'comet') { const a = smooth(0, .12, T) - smooth(.3, .36, T), d = smooth(.31, .4, T) - smooth(.64, .86, T); U.w = f * .42 * a; U.y = -.05 - .15 * a + .1 * d; U.ta = .26 * a; U.a = .62 * d; U.ha = -.42 * d - .1 * a; U.z = .1 * d; U.tw = -f * .3 * d; arm(f, mix(.24, -.04, d), mix(-.5, .34, d), mix(-.34, 1.04, d)); arm(-f, mix(.2, .34, d), mix(-.3, -.66, d), mix(.5, -.34, d)); foot(-f, .04, .16 * d, mix(.2, .1, d), .3 * d); foot(f, .06, .02 * d, mix(-.2, -.42, d), .7 * d); }
  else if (q === 'dizzy') { for (const s of [1, -1]) { arm(s, .2, -.9, .2 + .06 * Math.sin(T * 3.4 + s)); foot(s, .1, 0, s * .06); } U.tr = sway(T, .15, 3.4); U.hr = sway(T + .2, .24, 3.4); U.hb = sway(T, .24, 2.3); U.ta = .14 + sway(T + .4, .05, 3.4); U.y = -.05; }
  else if (q === 'flop') { const d = smooth(0, .28, T); U.sit = d; U.y = .05 * Math.sin(clamp((T - .28) / .18) * PI); U.z = -.2 * d; U.ta = -.42 * bump(T, .16, .1) - .16 * d; U.ha = .34 * d; U.hr = sway(T, .2 * d, 2.7); U.hb = sway(T, .1 * d, 1.6); for (const s of [1, -1]) { arm(s, mix(.6, .36, d), mix(.1, -.74, d), mix(.3, -.36, d)); foot(s, .12, .03 * d, .84 * d, -.9 * d); } }
  else if (q === 'gloom') { const d = smooth(0, .4, T); U.ta = .32 * d; U.ha = .46 * d; U.y = -.03 * d; U.tr = sway(T, .03, 1.7); for (const s of [1, -1]) arm(s, .03, -.94, .3 * d); }
  return U;
}

// 遊びの動きどうしを、なめらかにつなぐ。技はすばやく、構えはゆっくり追いつく
const FAST = /^(punch|kick|comet|hurt|toss)$/;
export function soft(st, A, q) {
  const n = []; for (const k in A) typeof A[k] === 'number' ? n.push([A, k]) : A[k].forEach((_, i) => n.push([A[k], i])); const m = st.sm && st.sm.v.length === n.length ? st.sm : (st.sm = { v: new Float32Array(n.length), t: -9 }), dt = st.t - m.t, k = dt < 0 || dt > .25 ? 1 : 1 - Math.exp(-dt * (FAST.test(q) ? 46 : 17)); m.t = st.t;
  n.forEach(([o, i], j) => { if (i === 'w') { while (o[i] - m.v[j] > PI) m.v[j] += TAU; while (o[i] - m.v[j] < -PI) m.v[j] -= TAU; } m.v[j] += (o[i] - m.v[j]) * k; o[i] = m.v[j]; }); return A;
}
// 動きを時刻 T の所に合わせる（園の時計にそろえるため）。はじめだけ、少しかけて移る
export function force(st, q, T) { const h = st.h || (st.h = { q: '', k: 0, t: st.t, at: st.t }); if (!DUEL.has(h.q)) h.k = 0; h.k = Math.min(1, h.k + clamp(st.t - h.t, 0, .1) * 8); st.pose = h.q = q; h.t = st.t; h.at = st.t - T; }

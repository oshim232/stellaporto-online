// パレードの振り付け：8拍で1つの動き。キャラクター16体（M）と来園者（U）の両方の体に、同じ動きを作る
// 時計から決まる拍だけで動くので、知らせを送り合わなくても、みんなの振りがそろう（1拍 .5 秒）
import { PI, TAU, clamp, mix, smooth } from './math.js';
import { BEAT } from './parade-rules.js';
const { sin, cos, abs, max, floor } = Math, frac = x => x - floor(x);
// 昼・夜・広場で止まって踊るとき（10回ぶん、40秒）の順番
export const DAYS = ['sway', 'point', 'spin', 'jump'], NIGHTS = ['twinkle', 'flow', 'spin', 'sway', 'flow', 'point', 'clap', 'jump'], SHOW = ['ripple', 'clap', 'kick', 'jump', 'ripple', 'spin', 'clap', 'kick', 'ripple', 'jump'];
export const SHOWAT = 55; // 止まって踊りはじめるのは、始まりから 55 回目の8拍（220秒）
// 始まってから s 秒の、いまの動きと、その中の拍（0〜8）
export const step = (s, night) => { const b = s / BEAT, k = floor(b / 8), j = k - SHOWAT, L = night ? NIGHTS : DAYS, n = (j < 0 ? k - 6 : j - SHOW.length) + 16; return { m: j >= 0 && j < SHOW.length ? SHOW[j] : j === -1 ? 'clap' : L[n % L.length], x: b - k * 8, k }; }; // 曲の楽節の頭（6 回目と、踊り終えたところ）から数える

// 足の運び：左右へ1歩ずつ（4拍で行って戻る）。[腰, 左足, 右足, 左足の上がり, 右足の上がり]（-1〜1 の横の位置）
const TOUCH = x => { const n = floor(x) % 4, f = frac(x), e = smooth(.05, .8, f), u = sin(clamp(f / .85) * PI); return n === 0 ? [mix(-1, .5, e), mix(-1, 1, e), -1, u, 0] : n === 1 ? [mix(.5, 1, e), 1, mix(-1, 1, e), 0, u * .7] : n === 2 ? [mix(1, -.5, e), 1, mix(1, -1, e), 0, u] : [mix(-.5, -1, e), mix(1, -1, e), -1, u * .7, 0]; };
const hop = x => { const f = frac(x), u = clamp((f - .14) / .72); return [4 * u * (1 - u), max(0, 1 - f / .14) + max(0, (f - .86) / .14)]; }; // 1拍に1回とぶ。[高さ, しゃがみ]
const beatDip = x => .5 + .5 * cos(TAU * x); // 拍の頭で沈む

// ============ キャラクター ============ c: acts.js の ARMS、手の行き先は見本の px
export function danceM(T, c, du, M, hand, both) {
  const x = T / BEAT, m = du.m, F = du.f || 1, f = c.free, { hw, cy, gy, zf } = c, e = du.e || 1, dip = beatDip(x), go = du.walk ? 0 : 1; M.hide = 1; M.fun = 1; M.arm = 1.45; M.off = c.tip ? 20 : 46;
  M.y = .03 * (1 - dip) * e; M.sq = 1 - .035 * dip * e; const sway = (k, a = 1) => { M.r = -.13 * k * a; M.dx = .13 * k * a * go; M.hr = .09 * k * a; };
  if (m === 'sway') { const s = F * sin(PI * (x - .5) / 2); sway(s, 1.1); M.step = .42 * go * sin(PI * x / 2); both(d => hand(c, d, hw + 14 + d * s * 26, cy + 34 - d * s * 20 + 5 * dip, 44)); M.ha = -.06; }
  else if (m === 'point') {
    const n = floor(x), d0 = n < 2 ? f : -f; if (n < 4) { const up = !(n & 1), s = d0; sway(up ? s * .8 : -s * .3); M.hb = up ? s * .3 : 0; M.ha = up ? -.16 : .06; M.y += up ? .05 : 0; M.step = .3 * go * (up ? s : -s); if (c.hold || c.tip) both(d => hand(c, d, d === s && up ? hw + 34 : hw * .5, d === s && up ? cy + 52 : gy + 8, d === s && up ? 40 : zf)); else { hand(c, s, up ? hw + 30 : hw * .34, up ? cy + 54 : gy + 4, up ? 40 : zf + 6); hand(c, -s, hw * .52, gy - 6, zf - 8); } }
    else if (n < 6) { const o = .5 - .5 * cos(TAU * (x - 4) * (x < 5 ? 2 : 1)); both(d => hand(c, d, 10 + 42 * o, gy + 10 + 14 * (x - 4), zf + 2)); M.r = .06 * sin(PI * x) * F; M.ha = .06 - .1 * o; M.y += .03 * o; }
    else { const o = smooth(6, 7, x); both(d => hand(c, d, hw * mix(.4, 1, o) + 30 * o, mix(gy, cy + 50, o), mix(zf, 40, o))); M.sq += .07 * o - .05 * (1 - o); M.ha = -.12 * o; M.y += .05 * o; M.r = .05 * sin(PI * x) * F; }
  } else if (m === 'spin') {
    if (x < 4) { const z = smooth(0, 3.7, x), h = sin(clamp(x / 3.7) * PI); M.w = F * TAU * z; M.y += .07 * h * abs(sin(PI * x)); M.r = -F * .07 * h; M.step = .4 * sin(PI * x); both(d => hand(c, d, hw + 40, gy + 34 + 12 * sin(PI * x + d), 14)); M.sq += .03 * h; }
    else { const s = sin(PI * x), k = c.tip || !c.hold ? floor(x / 2) & 1 ? -f : f : f; sway(sin(PI * (x - .5) / 2) * F, .9); hand(c, k, hw + 14 + 22 * s, cy + 36 - 10 * s, 46); if (!c.hold) hand(c, -k, hw * .55, gy - 4, zf - 8); M.hb = k * .22; M.step = .3 * go * sin(PI * x / 2); }
  } else if (m === 'jump') {
    if (x < 4) { const [h, q] = hop(x); M.y = .30 * h * e; M.sq = 1 - .15 * q + .07 * h; M.leg = .5 * h; M.r = .07 * F * (floor(x) & 1 ? 1 : -1) * h; both(d => hand(c, d, hw + 26 - 12 * h, cy - 30 + 82 * h, 46)); M.ha = -.12 * h; }
    else if (x < 6) { const s = sin(TAU * x) * F; M.w = .42 * s; M.sq = .95 - .02 * dip; M.y = .01; M.r = -.05 * s; both(d => hand(c, d, hw * .7, gy + 14 + d * s * 22, zf + d * s * 16)); M.step = .3 * go * s; M.hb = -.3 * s; }
    else { const o = 1 - Math.exp(-(x - 6) * 7), s = f, b = Math.exp(-(((x - 6.15) / .16) ** 2)); hand(c, s, hw + 24, cy + 56, 40); if (!c.hold) hand(c, -s, hw * .62, gy - 10, zf - 16); M.r = -s * .13 * o; M.hr = s * .08 * o; M.ha = -.16 * o; M.hb = s * .22 * o; M.sq = 1 + .05 * o - .11 * b; M.y = .10 * o * max(0, 1 - (x - 6) * 1.4); M.w = -s * .18 * o; }
  } else if (m === 'flow') { const p = PI * x / 2, s = sin(PI * (x - .5) / 4) * F; both(d => { const u = .5 + .5 * sin(p + d * .9); hand(c, d, hw + 40 - 16 * u, mix(gy - 4, cy + 46, u), 34 + 12 * cos(p + d)); }); sway(s, 1.2); M.w = .34 * s; M.hb = .12 * s; M.step = .25 * go * sin(PI * x / 2); M.y = .025 + .025 * sin(p); M.sq = 1 + .02 * sin(p); }
  else if (m === 'twinkle') { const u = .5 + .5 * cos(TAU * x / 8), q = 7 * sin(T * 21), s = sin(PI * (x - .5) / 2) * F; both(d => hand(c, d, mix(hw * .72, hw + 22, u) + q * d, mix(gy + 16, cy + 50, u), mix(zf + 8, 42, u) + 6 * cos(T * 23 + d))); sway(s, .9); M.ha = mix(.10, -.16, u); M.step = .3 * go * sin(PI * x / 2); }
  else if (m === 'ripple') { const u = frac((x - (du.d || 0)) / 4), k = smooth(.02, .26, u) * (1 - smooth(.5, .92, u)), b = sin(clamp(u / .16) * PI) * (u < .16 ? 1 : 0); both(d => hand(c, d, hw + 26 - 14 * k, mix(gy - 40, cy + 54, k), mix(zf - 26, 44, k))); M.sq = 1 - .13 * b + .08 * k; M.y = .13 * k; M.ha = mix(.14, -.18, k); M.leg = .2 * k; }
  else if (m === 'kick') { const n = floor(x), g = frac(x), k = sin(PI * clamp(g / .8)), s = n & 1 ? -1 : 1; M.y = .11 * k; M.sq = 1 + .03 * k - .05 * dip; M.step = -.85 * s * k * go; M.r = s * .12 * k; M.a = -.08 * k; M.hr = -s * .07 * k; both(d => hand(c, d, hw + 34, gy + 26 + 14 * k * (d === s ? 1 : -1), 26)); M.w = .12 * s * k; }
  else { const o = .5 + .5 * cos(PI * x), s = sin(PI * (x - .5) / 2) * F; both(d => hand(c, d, 12 + (hw + 26) * o, mix(gy + 26, cy + 34, o), mix(zf + 6, 44, o))); sway(s, 1); M.step = .4 * go * sin(PI * x / 2); M.y += .04 * o; M.ha = -.05; } // clap
}

// ============ 来園者 ============ 手は肩からの向き（腕の長さが1）、足は立ち位置からのずれ（脚の長さが1）
export function danceU(T, du, U, arm, foot) {
  const x = T / BEAT, m = du.m, F = du.f || 1, e = du.e || 1, dip = beatDip(x), sl = du.sl || 0, L = du.lead || 1; let free = !sl; U.y = -(.022 + .035 * dip) * e;
  const hip = (s, k = 0) => arm(s, .10, -.60 + k, .16), lean = (s, a = 1) => { U.tr = -.13 * s * a; U.hr = -.07 * s * a; U.r = .03 * s * a; };
  // 足。歩いて進む人（sl: 1歩の半分）は、上半身だけ同じ振りにして、拍に合わせて進む
  const feet = (h, l, r, ul, ur) => { if (!free) return; const w = .13; U.x = w * .8 * h * F; const a = F > 0 ? [l, ul] : [-r, ur], b = F > 0 ? [r, ur] : [-l, ul]; foot(1, a[0] * w - U.x + .03, .07 * a[1], 0, .25 * a[1]); foot(-1, -(b[0] * w - U.x) + .03, .07 * b[1], 0, .25 * b[1]); };
  const mark = (a = 1) => { if (free) for (const s of [1, -1]) { const u = max(0, sin(PI * x + (s > 0 ? 0 : PI))); foot(s, .05, .09 * u * a, .02 * u, .3 * u); } };
  if (m === 'sway') { const s = F * sin(PI * (x - .5) / 2); feet(...TOUCH(x)); for (const d of [1, -1]) arm(d, .20 + d * s * .36, .86 - .05 * dip, .16); lean(s); U.ha = -.08; U.tw = .08 * s; }
  else if (m === 'point') {
    const n = floor(x); if (n < 4) { const s = n < 2 ? L : -L, up = !(n & 1); arm(s, up ? .50 : -.34, up ? .82 : -.30, up ? .2 : .58); hip(-s); U.tw = up ? s * .22 : -s * .18; U.hb = up ? s * .34 : 0; U.ha = up ? -.22 : .06; lean(up ? s : -s * .4, .9); if (free) { U.x = .05 * (up ? s : -s); foot(s, .10 - U.x * s, 0, .06, up ? 0 : .2); foot(-s, .06 + U.x * s, up ? 0 : .03, -.04, up ? .45 : .1); } }
    else if (n < 6) { const o = .5 - .5 * cos(TAU * (x - 4) * (x < 5 ? 2 : 1)), h = (x - 4) * .3; for (const d of [1, -1]) arm(d, mix(-.27, .16, o), -.12 + h, .62); mark(); U.ha = .04; U.tr = .05 * sin(PI * x); }
    else { const o = smooth(6, 6.9, x); for (const d of [1, -1]) arm(d, mix(-.1, .46, o), mix(-.4, .86, o), mix(.5, .1, o)); U.ta = mix(.14, -.06, o); U.ha = -.18 * o; U.y -= .07 * (1 - o); if (free) for (const d of [1, -1]) foot(d, .12 * o, 0, 0, 0); }
  } else if (m === 'spin') {
    if (x < 4) { const z = smooth(0, 3.7, x), h = sin(clamp(x / 3.7) * PI); if (free) U.w = F * TAU * z; else U.tw = .3 * F * sin(PI * x / 2); for (const d of [1, -1]) arm(d, .90, .18 + .12 * sin(PI * x + d), .18); mark(.8); U.tr = -F * .06 * h; U.hb = F * .2 * h; U.ha = -.06; }
    else { const s = sin(PI * x), k = floor(x / 2) & 1 ? -L : L; arm(k, .34 + .26 * s, .86, .2); hip(-k); const w = F * sin(PI * (x - .5) / 2); lean(w, .8); U.hb = k * .24; feet(...TOUCH(x)); }
  } else if (m === 'jump') {
    if (x < 4) { const [h, q] = hop(x), H = free ? .26 * h * e : .03 * h; U.y = H - .13 * q * (free ? 1 : .3) - .02; for (const d of [1, -1]) { arm(d, .30, mix(.05, .92, h), mix(.45, .12, h)); if (free) foot(d, .07, H + .10 * h, -.14 * h, .55 * h); } U.ta = .10 * q - .04 * h; U.ha = -.14 * h; U.tr = .06 * F * (floor(x) & 1 ? 1 : -1) * h; }
    else if (x < 6) { const s = sin(TAU * x) * F; if (free) { U.w = .40 * s; for (const d of [1, -1]) foot(d, .09, 0, d * .03 * s, .12); } U.tw = -.62 * s; U.hb = .22 * s; U.y = -.13 - .03 * dip; U.ta = .08; for (const d of [1, -1]) arm(d, .16, -.24 + .10 * d * s, .50 + .26 * d * s); }
    else { const o = 1 - Math.exp(-(x - 6) * 7), s = L; arm(s, .24, .94, .12); hip(-s); U.tr = -.12 * s * o; U.hr = -.08 * s * o; U.ha = -.24 * o; U.hb = s * .28 * o; U.tw = s * .14 * o; U.y = -.03; if (free) { U.x = -.06 * s * o; foot(-s, .10 - .06 * o, 0, -.02, 0); foot(s, .12 + .06 * o, 0, .14 * o, .30 * o); } }
  } else if (m === 'flow') { const p = PI * x / 2, s = sin(PI * (x - .5) / 4) * F; for (const d of [1, -1]) { const u = sin(p + d * 1.1); arm(d, .78 - .12 * u, .22 + .50 * u, .26 + .10 * cos(p + d)); } lean(s, 1.1); U.tw = .22 * s; U.hb = .16 * s; U.y = -.03 - .015 * cos(p); feet(...TOUCH(x)); }
  else if (m === 'twinkle') { const u = .5 + .5 * cos(TAU * x / 8), q = .05 * sin(T * 21), s = F * sin(PI * (x - .5) / 2); for (const d of [1, -1]) arm(d, mix(.02, .36, u) + q, mix(-.16, .88, u) + .04 * cos(T * 23 + d), mix(.72, .2, u)); lean(s, .8); U.ha = mix(.12, -.22, u); U.ta = mix(.10, -.04, u); feet(...TOUCH(x)); }
  else if (m === 'ripple') { const u = frac((x - (du.d || 0)) / 4), k = smooth(.02, .26, u) * (1 - smooth(.5, .92, u)), b = u < .16 ? sin(u / .16 * PI) : 0; for (const d of [1, -1]) { arm(d, mix(.10, .24, k), mix(-.74, .94, k), mix(.34, .10, k)); if (free) foot(d, .06, .05 * k, 0, .35 * k); } U.y = -.03 - .20 * b + .05 * k; U.ta = mix(.26, -.08, k); U.ha = mix(.20, -.26, k); }
  else if (m === 'kick') { const n = floor(x), g = frac(x), k = sin(PI * clamp(g / .8)), s = n & 1 ? -1 : 1; for (const d of [1, -1]) arm(d, .84, .10 + .10 * k * (d === s ? -1 : 1), .22); U.ta = -.07 * k; U.tw = -.12 * s * k; U.tr = .05 * s * k; U.y = -.02 + .05 * k; if (free) { foot(s, .06, .30 * k, .62 * k, -.35 * k); foot(-s, .02, .03 * k, -.02, .2 * k); } }
  else { const o = .5 + .5 * cos(PI * x), s = F * sin(PI * (x - .5) / 2); for (const d of [1, -1]) arm(d, mix(-.25, .62, o), mix(.74, .52, o), mix(.40, .16, o)); lean(s, .8); U.ha = -.10; feet(...TOUCH(x)); } // clap
  if (sl) { // 歩く足：1拍で1歩。地面についた足は、進むぶんだけうしろへ流れる
    const g = frac(x), n = floor(x) & 1, w = smooth(0, 1, g), a = sl * (1 - 2 * g), b = sl * (2 * w - 1), u = sin(PI * g); for (const s of [1, -1]) { const swing = (s > 0) === !n; if (swing) foot(s, .02, .12 * u, b, .5 * (1 - w) * (1 - w) - .28 * w * w); else foot(s, .02, 0, a, -.28 * (1 - g) ** 4 + .5 * g ** 4); }
    U.y = -(1 - Math.sqrt(1 - max(abs(a), abs(b)) ** 2)) - .012; U.tw += .10 * (n ? -1 : 1) * cos(PI * g); U.w = -.06 * (n ? -1 : 1) * cos(PI * g);
  }
}

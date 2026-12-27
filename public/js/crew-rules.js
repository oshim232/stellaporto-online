// 「星船オーロラ号」の決まり：席、難しさ、道のり、敵と岩の出方、星くいの動き。画面とサーバーの両方が使う。
// 船は z=0 の面の上だけを上下左右に動き、岩や敵が前（-z）から近づいてくる。時刻はすべて、出発（at）からの秒。
// 向き a は、前が 0、右まわりに増える（右が 90°）。ここの値は、同じ種（seed）と難しさなら、どの端末でも同じになる
import { TAU, PI, clamp, mix, smooth, rng } from './math.js';

// 席。0 操縦・1〜3 砲台（前・左・右）・4 盾・5 修理
export const SEATS = [
  { id: 'helm', n: '操縦', d: '岩をよけて、すき間を通る', cpu: ['m09', 'm02', 'm01'] },
  { id: 'gf', n: '前の砲台', d: '前から来る岩と敵をねらう', cpu: ['m13', 'm01', 'm11'] },
  { id: 'gl', n: '左の砲台', d: '左と、左うしろを守る', cpu: ['m03', 'm16', 'm14'] },
  { id: 'gr', n: '右の砲台', d: '右と、右うしろを守る', cpu: ['m07', 'm15', 'm05'] },
  { id: 'wall', n: '盾', d: '攻撃が来る向きへ盾を回す', cpu: ['m08', 'm12', 'm04'] },
  { id: 'fix', n: '修理', d: 'こわれた所を直し、力をためる', cpu: ['m06', 'm10', 'm14'] },
];
export const isGun = s => s > 0 && s < 4;
// 砲台の向きの、まん中と、左右へ回せる幅（ラジアン）
export const ARC = { 1: [0, 1.25], 2: [-1.3, 1.72], 3: [1.3, 1.72] };

// 難しさ。hit 受ける痛さ  mob 敵の数  shot 撃ってくる回数  v 岩の速さ  rock 岩の数  boss 星くいの体力  maw 吸いこみを止めるのに要る力  k 得点の倍率  pay 成功でもらえる星コイン
export const LEVELS = [
  { n: 'やさしい', d: 'はじめての人向け', hit: .55, mob: .7, shot: .65, v: 15, rock: 6, boss: 520, maw: 34, k: 1, pay: 8 },
  { n: 'ふつう', d: '手分けすれば勝てる', hit: .82, mob: .9, shot: .85, v: 17, rock: 8, boss: 820, maw: 52, k: 1.6, pay: 12 },
  { n: 'むずかしい', d: '息を合わせて挑む', hit: 1.02, mob: 1.15, shot: 1.1, v: 19, rock: 10, boss: 1250, maw: 80, k: 2.4, pay: 18 },
];

export const LANE = [8, 4.2], HULL = [2.9, 1.6]; // 船が動ける幅の半分、船の大きさの半分（m）
export const T1 = 11, T2 = 69, T3 = 131, FIGHT = 125; // 小惑星帯の始まり、かげの群れの始まり、星くいの登場、星くいと戦える長さ（秒）
export const LAG = .26; // 当たりを判定するまで待つ長さ（秒）。操縦や盾の人の動きが、回線を通って届くのを待つ
export const WIDE = [.82, .5]; // 盾の広さの半分（ふだん・発生器がこわれたとき）
export const FULL = 100, PUSH = 3.2; // 合体砲の力がいっぱいになる値、最初の人が押してから待つ秒数
export const GEM = 8000, MOB = 1000, SPIT = 2000, BOSS = 3000; // 番号の分け方：岩 0〜、敵 1000〜、星くいがはき出す岩 2000〜、星くい 3000（体）・3001〜（星の斑）・3010（口）、星くいとの戦いのあいだの星の輪 8000〜
export const CALLS = ['まかせて！', '助けて！', 'ナイス！', '左をみて！', '右をみて！', '修理おねがい！'];
// 修理の部屋の機械。n: 名前  w: こわれたときの困りごと
export const DEV = [
  { n: '左のエンジン', w: '船の動きがにぶくなる' }, { n: '右のエンジン', w: '船の動きがにぶくなる' }, { n: '前の砲台', w: '前の砲台が撃ちにくい' },
  { n: '横の砲台', w: '左右の砲台が撃ちにくい' }, { n: '盾の発生器', w: '盾がせまくなる' }, { n: '船の外板', w: '船の力がもれていく' },
];

const rel = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
export { rel };
export const dir = a => [Math.sin(a), 0, -Math.cos(a)];

// ============ 岩と敵の出方 ============
// 岩: { t 船の横を通る時刻, x, y, r, v 速さ, hp, s 星入り, q 形, w 回る速さ }
// 星の輪（gem）: { t, x, y }  くぐると星が手に入る
// 敵: { k 0 かげぼし・1 かげくらげ・2 かげの矢, t0 現れる, t1 陣取る, t2 動き出す, a, w 回る速さ, R, h, hp, sh: [撃つ時刻...] }
export function plan(seed, lv) {
  const L = LEVELS[lv], R = rng(seed + 11), rocks = [], gems = [], mobs = [], wave = [];
  // 小惑星帯：すき間のある岩の壁が、つぎつぎに来る
  let gx = 0, gy = 0; const gap = 4.15; for (let k = 0; k < 12; k++) {
    const t = T1 + 6 + k * gap; let x, y, n = 0; do { x = R.r(-6.6, 6.6); y = R.r(-3.1, 3.1); n++; } while (n < 40 && (Math.hypot(x - gx, (y - gy) * 1.4) < 4.6 || Math.hypot(x - gx, y - gy) > 10)); gx = x; gy = y; wave.push([t, x, y]); gems.push({ t, x, y });
    const C = []; for (const i of [-2, -1, 0, 1, 2]) for (const j of [-1, 0, 1]) { const px = i * 5.1 + R.r(-1.2, 1.2), py = j * 4.5 + R.r(-.9, .9); if (Math.hypot((px - x) / 1.2, py - y) > 5.2) C.push([px, py, Math.hypot(px - x, py - y) + R.r(0, 6)]); } C.sort((a, b) => a[2] - b[2]);
    for (const [px, py] of C.slice(0, L.rock)) { const r = R.r(1.35, 2.9); rocks.push({ t: t + R.r(-.3, .3), x: px, y: py, r, v: L.v, hp: r < 1.9 ? 3 : r < 2.5 ? 6 : 10, s: R() < .3 ? 1 : 0, q: R.i(0, 3), w: R.r(-.9, .9) }); }
  }
  const add = (k, t0, a, o = {}) => { const hold = k === 2 ? 0 : k ? R.r(8.4, 10.5) : R.r(5.4, 8.4), t1 = t0 + (k === 2 ? 0 : 2.4), t2 = t1 + hold, m = { k, t0, t1, t2, a: rel(a), w: k === 2 ? 0 : R.r(.05, .16) * (R() < .5 ? -1 : 1), R: k === 2 ? 74 : k ? R.r(27, 33) : R.r(21, 26), h: k === 2 ? R.r(-1, 5) : R.r(-4, 9), hp: k === 1 ? 9 : 3, sh: [], q: R.r(0, 9), ...o }; if (k === 1) { const n = Math.max(1, Math.round((1.5 + R.r(0, 1.3)) * L.shot)); for (let i = 0; i < n; i++) m.sh.push(t1 + 1 + (hold - 1.6) * (i + R.r(.1, .6)) / n); } mobs.push(m); return m; };
  // 小惑星帯のあいだも、横からときどき「かげの矢」と「かげぼし」が来る
  for (let i = 0; i < Math.round(8 * L.shot); i++) add(2, T1 + 9 + i * 45 / Math.round(8 * L.shot) + R.r(-.8, .8), (R() < .5 ? -1 : 1) * R.r(.5, 2.7)); for (const [t, s] of [[24, -1], [37, 1], [50, -1], [56, 1]]) for (let i = 0; i < Math.max(1, Math.round(2 * L.mob)); i++) add(0, t + i * .5, s * R.r(1, 2));
  // かげの群れ：向きを変えながら、まとまってやって来る
  const D = [0, 1.45, -1.45, .75, -2.4, 2.4, -.7, 3.1, 0]; D.forEach((a, k) => { const t = T2 + 2 + k * 6, n = Math.round((3 + (k > 2 ? 1 : 0) + (k > 6 ? 1 : 0)) * L.mob), j = Math.round((k % 2 ? 2 : 1) * (k > 4 ? 1.3 : 1) * L.mob); for (let i = 0; i < n; i++) add(0, t + i * .45, a + (i - (n - 1) / 2) * .26 + R.r(-.08, .08)); for (let i = 0; i < Math.max(1, j); i++) add(1, t + .6 + i * .8, a + (i % 2 ? -1 : 1) * R.r(.25, .8)); if (k > 1) add(2, t + 3 + R.r(0, 1.4), a + PI + R.r(-.9, .9)); });
  rocks.sort((a, b) => a.t - b.t); mobs.sort((a, b) => a.t0 - b.t0);
  // 飛んでくる弾: { m 撃った敵, t 撃つ時刻, hit 船に届く時刻, a 来る向き }
  const bolts = []; mobs.forEach((m, i) => { for (const t of m.sh) bolts.push({ m: i, t, hit: t + FLY, a: rel(m.a + m.w * (t - m.t1)) }); }); bolts.sort((a, b) => a.hit - b.hit); return { rocks, gems, mobs, bolts, wave };
}
export const EDGE = 6.8; // 盾のある所（船の中心からの距離）。飛んでくるものは、届く時刻にここへ着き、受けられなければ船体まで進む
export const FLY = 1.9, RAM = [1.7, 0, 3.3]; // 弾が届くまでの秒数、敵が突っこんでくるときの秒数（種類ごと。くらげは突っこまず、帰っていく）
export const rammed = m => m.t2 + RAM[m.k]; // 突っこんでくる敵が、船に着く時刻
export const rockAt = (r, T) => [r.x, r.y, (T - r.t) * r.v];
// 敵の位置。S: 船の位置 [x, y]。まだいない・もういないときは null
export function mobAt(m, T, S) {
  if (T < m.t0) return null; const a = m.a + m.w * (Math.min(T, m.t2) - m.t1);
  if (m.k === 2) { const w = m.t2 + RAM[2], u = Math.min(1, (T - m.t2) / RAM[2]); if (T > w + IN) return null; const d = T > w ? EDGE * (1 - .8 * (T - w) / IN) : mix(m.R, EDGE, u); return [S[0] * u + Math.sin(a) * d, mix(m.h, S[1], u), -Math.cos(a) * d]; }
  if (T < m.t1) { const u = (T - m.t0) / (m.t1 - m.t0), e = 1 - (1 - u) ** 3, d = mix(95, m.R, e), b = a + (1 - e) * .5 * Math.sign(m.w); return [Math.sin(b) * d, m.h + (1 - e) * 16, -Math.cos(b) * d]; }
  const bob = Math.sin(T * 1.7 + m.q), x = Math.sin(a) * m.R, z = -Math.cos(a) * m.R, y = m.h + bob * 1.1; if (T < m.t2) return [x + Math.cos(T * 1.1 + m.q) * .8, y, z];
  if (m.k) { const u = (T - m.t2) / 2.4; return u > 1 ? null : [x * (1 + 2.6 * u * u), y + 30 * u * u, z * (1 + 2.6 * u * u)]; }
  const w = m.t2 + RAM[0], u = Math.min(1, (T - m.t2) / RAM[0]); if (T > w + IN) return null; const e = u * u * (1.6 - .6 * u), k = T > w ? 1 - (EDGE / m.R) * (1 - .8 * (T - w) / IN) : e * (1 - EDGE / m.R); return [mix(x, S[0], k), mix(y, S[1], Math.min(1, e + (T > w ? 1 : 0))), mix(z, 0, k)];
}
const IN = .42; // 盾の所から船体までにかかる秒数
export const boltAng = b => b.a;
// 弾の位置。p0: 撃ったときの敵の位置
export function boltAt(b, T, S, p0) { const u = clamp((T - b.t) / (b.hit - b.t)), d = 1 - u, R = Math.hypot(p0[0], p0[2]), n = [Math.sin(b.a), -Math.cos(b.a)], k = d * d, q = T > b.hit ? EDGE * Math.max(.15, 1 - .85 * (T - b.hit) / IN) : EDGE + (R - EDGE) * d; return [S[0] + n[0] * q + (p0[0] - S[0] - n[0] * R) * k, S[1] + (p0[1] - S[1]) * k + .6 * Math.sin(u * PI), n[1] * q + (p0[2] - n[1] * R) * k]; }

// ============ 星くい ============
// 状態: { n 何番目か, k 種類, t 始まる時刻, d 長さ, s 向き（1・-1） }。in 登場・swim 前を泳ぐ・ring まわりを回る・maw 吸いこみ・stun 目を回す・last とどめを待つ・win 星をはき出す・gulp 船が飲みこまれる
export const STATE = { in: 9, swim: 16, ring: 17, maw: 11, stun: 6.5, last: 13, win: 9, gulp: 4 };
export const ORDER = ['swim', 'ring', 'maw'], MAW = [1.4, 9.8]; // MAW: 口が開いていて、力をためている間
const FZ = 50; // ふだんの距離
export function bossAt(b, T) {
  const u = T - b.t, s = b.s, o = { p: [0, 2, -FZ], yaw: 0, open: .12, roll: 0, calm: 0 }, sway = Math.sin(u * .74 * s) * 15 * smooth(0, 2, u); // yaw 0 は船のほう（+z）を向く
  if (b.k === 'in') { const e = smooth(0, 7.4, u); o.p = [mix(-60 * s, 0, e), mix(-46, 2, e), mix(-190, -FZ, e)]; o.yaw = mix(-1.1 * s, 0, smooth(4, 7.6, u)); o.open = .12 + .8 * smooth(6.4, 7, u) * (1 - smooth(8, 8.8, u)); }
  else if (b.k === 'swim') { const q = smooth(b.d - 1.6, b.d, u); o.p = [sway * (1 - q), 2 + 2.6 * Math.sin(u * .9), -FZ + 4 * Math.sin(u * .5)]; o.yaw = -.02 * o.p[0] + .1 * Math.sin(u * .74 * s + 1.2); o.roll = -.1 * Math.cos(u * .74 * s) * s; for (const t of SPITS) o.open = Math.max(o.open, bump(u, t, .45)); }
  else if (b.k === 'ring') { const e = smooth(0, b.d, u) * TAU * s, r = mix(FZ, 38, smooth(0, 2, u) * (1 - smooth(b.d - 2, b.d, u))); o.p = [Math.sin(e) * r, 2 + 3 * Math.sin(u * .8), -Math.cos(e) * r]; o.yaw = -e - .75 * s * smooth(0, 1.4, u) * (1 - smooth(b.d - 1.4, b.d, u)); o.roll = -.16 * s; o.open = .3; }
  else if (b.k === 'maw') { const e = smooth(0, 1.6, u); o.p = [0, mix(2, .5, e), mix(-FZ, -40, e) + .5 * Math.sin(u * 9) * e]; o.open = mix(.12, 1, smooth(.4, 1.6, u)) * (1 - smooth(MAW[1], MAW[1] + .35, u)); }
  else if (b.k === 'stun' || b.k === 'last') { o.p = [1.6 * Math.sin(u * 1.3), 1 + Math.sin(u * 1.1), -42]; o.roll = .28 * Math.sin(u * 1.7); o.yaw = .25 * Math.sin(u * 1.1); o.open = .3 + .1 * Math.sin(u * 3); o.calm = .4; }
  else if (b.k === 'win') { const e = smooth(2, 7, u); o.p = [mix(0, 9 * s, e), 1 + 2 * Math.sin(u) + 5 * e, mix(-42, -34, e)]; o.open = .9 * bump(u, 1, .5) + .7 * bump(u, 2.2, .4) + .25; o.calm = smooth(.5, 3, u); }
  else if (b.k === 'gulp') { const e = smooth(0, 3, u); o.p = [0, .5, mix(-40, -9, e)]; o.open = 1; }
  return o;
}
const bump = (x, a, w) => { const q = (x - a) / w; return Math.exp(-q * q); };
export const SPITS = [3.2, 8.6, 12.6]; // 泳いでいるとき、岩をはき出す時刻
// その状態のあいだに飛んでくるもの。弾と岩。番号は、状態の順番から決まる
export function bossActs(b, seed, lv) {
  const L = LEVELS[lv], R = rng(seed * 3 + b.n * 97 + 5), bolts = [], rocks = [], gems = [], ang = t => { const p = bossAt(b, t).p; return Math.atan2(p[0], -p[2]); }, shot = (t, a, f = FLY) => bolts.push({ m: -1, n: b.n, t, hit: t + f, a: rel(a) });
  if (b.k === 'swim') { const N = Math.max(2, Math.round(4 * L.shot)); for (let i = 0; i < N; i++) { const t = b.t + 1.6 + i * (b.d - 4) / N, a = ang(t), s = R() < .5 ? -1 : 1, w = R.r(.7, 1.3); shot(t, a); shot(t + .5, a + s * w); if (lv) shot(t + 1, a - s * w * R.r(.6, 1)); } for (const q of SPITS) for (let i = 0; i < (lv > 1 ? 3 : 2); i++) { const r = R.r(1.4, 2.3), p = bossAt(b, b.t + q).p; rocks.push({ t: b.t + q + 2.7 + i * .28, x: i ? R.r(-7.5, 7.5) : 'S', y: i ? R.r(-3.8, 3.8) : 0, r, from: p, v: -p[2] / 2.7, hp: r < 1.8 ? 3 : 5, s: R() < .4 ? 1 : 0, q: R.i(0, 3), w: R.r(-1.5, 1.5) }); } }
  if (b.k === 'ring') { const N = Math.max(5, Math.round(9 * L.shot)); for (let i = 0; i < N; i++) { const t = b.t + 1.2 + i * (b.d - 3.6) / N; shot(t, ang(t), 1.5); } let x = 0, y = 0; for (let i = 0; i < 5; i++) { do { x = R.r(-6.4, 6.4); } while (gems.length && Math.abs(x - gems[i - 1].x) > 8.5); y = R.r(-3, 3); gems.push({ t: b.t + 3 + i * 2.7, x, y, id: GEM + b.n * 8 + i }); } } // 船が動く番の人は、星の輪をくぐって力をためる
  if (b.k === 'maw') for (let i = 0; i < 5 + lv * 2; i++) { const r = R.r(1.1, 1.9); rocks.push({ t: b.t + 2.6 + i * 6.6 / (5 + lv * 2), x: R.r(-7, 7), y: R.r(-3.6, 3.6), r, v: -13, hp: 4, s: 0, q: R.i(0, 3), w: R.r(-2, 2) }); } // うしろから吸いこまれていく岩
  bolts.forEach((q, i) => { q.id = SPIT + 500 + b.n * 40 + i; }); rocks.forEach((q, i) => { q.id = SPIT + b.n * 16 + i; }); bolts.sort((a, c) => a.hit - c.hit); rocks.sort((a, c) => a.t - c.t); return { bolts, rocks, gems };
}
// 星くいがはき出した岩の位置。x が 'S' のものは、はき出したときの船（aim）をめがけて飛ぶ
export function spitAt(r, T, aim) { const x = r.x === 'S' ? aim[0] : r.x, y = r.x === 'S' ? aim[1] : r.y; if (!r.from) return [x, y, (T - r.t) * r.v]; const t0 = r.t + r.from[2] / r.v, u = (T - t0) / (r.t - t0); return u < 0 ? null : [mix(r.from[0], x, Math.min(u, 1)), mix(r.from[1], y, Math.min(u, 1)), (T - r.t) * r.v]; }
export const hits = (r, x, y, S) => ((S[0] - x) / (r + HULL[0])) ** 2 + ((S[1] - y) / (r + HULL[1])) ** 2 < 1; // 船とぶつかるか
export const stageOf = T => T < T1 ? 0 : T < T2 ? 1 : T < T3 ? 2 : 3;
export const STAGE = ['', '小惑星帯', 'かげの群れ', '星くい'];
export const RANKS = [[0, '見習いの乗組員'], [30000, '一人前の乗組員'], [52000, '腕ききの乗組員'], [90000, '伝説の乗組員']];
export const boss0 = (lv, men) => Math.round(LEVELS[lv].boss * (.8 + .11 * clamp(men, 1, 6))); // 人が多いほど、少し手ごわくなる

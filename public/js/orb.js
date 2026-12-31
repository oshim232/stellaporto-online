// 星めぐりの天球儀（天球城の天球の間）：輪になった席が浮かび、惑星のあいだを通って天井の星空へのぼる。造形と、台の動き
import { star } from './arch.js';
import { COL } from './props.js';
import { signQ, F } from './signs.js';
import { DET } from './mesh.js';
import { C, Y0, SEATS, FLEET, RS, R0, R1, DUR, T_IN, T_OUT, T_BACK, ang, ring, tilt, gate, sunk, stage, lim } from './orb-rules.js';
import { PI, TAU, T, RX, RY, chain, clamp, xf, norm } from './math.js';
const NAVY = [.10, .17, .34], CUSH = [.62, .20, .26];

function model(g, hi) {
  const n = hi ? 72 : 36; g.set('brass', COL.brass); g.lathe([[R1 - .10, 0], [R1, .02], [R1 + .05, .07], [R1, .13], [R1 - .10, .15]], n); g.lathe([[R0 + .10, .15], [R0, .13], [R0 - .04, .07], [R0, .02], [R0 + .10, 0]], n); g.set('panel', NAVY); g.lathe([[R1 - .10, .13], [R0 + .10, .13]], n); g.lathe([[R0 + .10, .01], [R1 - .10, .01]], n);
  g.set('glow', [.62, .80, 1], 90); g.lathe([[R0 + .24, .008], [R0 + .24, -.02], [R0 + .34, -.02], [R0 + .34, .008]], n); g.lathe([[R1 - .34, .008], [R1 - .34, -.02], [R1 - .24, -.02], [R1 - .24, .008]], n); // 台のうらの光の輪
  g.set('brass', COL.brass); { const P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; P.push([Math.sin(a) * (R0 + .10), 1.02, Math.cos(a) * (R0 + .10)]); } g.tube(P, .032, hi ? 7 : 5, true); }
  for (let k = 0; k < SEATS; k++) {
    g.push(RY((k + .5) / SEATS * TAU)); g.set('brass', COL.brass); g.rod([0, .13, R0 + .10], [0, 1.02, R0 + .10], .026, 6); g.push(chain(T(0, .142, RS + .1), RX(-PI / 2))); if (hi) star(g, .30, .015, 8); g.pop(); g.rod([0, .13, R1 - .12], [0, .92, R1 - .12], .024, 6); g.set('glow', [1, .84, .50], 74); g.at(0, 1.0, R1 - .12, 0, () => g.sphere(.085, 9, 7)); g.pop(); // 席と席のあいだの、小さな灯り
    g.push(chain(RY(k / SEATS * TAU), T(0, .13, RS))); g.set('brass', COL.brass); g.lathe([[.30, 0], [.24, .03], [.10, .08], [.08, .24], [.20, .30]], hi ? 18 : 10);
    g.set('panel', NAVY); g.bbox(-.45, .29, -.40, .45, .37, .20, .03); g.set('canvas', CUSH); g.bbox(-.41, .37, -.36, .41, .465, .18, .035);
    // 背もたれ：丸い貝の形に、金のふち
    { const m = hi ? 18 : 10, W2 = .47, H = 1.02, P = []; for (let i = 0; i <= m; i++) { const a = PI * i / m; P.push([-Math.cos(a) * W2, .44 + Math.sin(a) * (H - .30), -.36 - .16 * Math.sin(a)]); } const c = [0, .44, -.34]; for (let i = 0; i < m; i++) { g.set('canvas', i % 2 ? CUSH : [.70, .27, .32]); g.tri3([c[0], c[1], c[2]], P[i + 1], P[i]); g.set('panel', NAVY); const q = p => [p[0], p[1], p[2] - .07]; g.tri3(q(c), q(P[i]), q(P[i + 1])); } g.set('brass', COL.brass); g.tube(P.map(p => [p[0], p[1], p[2] - .03]), .035, hi ? 7 : 5); g.push(T(0, H + .22, -.54)); star(g, .15, .05, 5, .5); g.pop(); }
    for (const s of [-1, 1]) { g.set('brass', COL.brass); g.tube([[s * .47, .33, .14], [s * .50, .52, .20], [s * .50, .68, .10], [s * .49, .70, -.22], [s * .47, .62, -.36]], .026, 5); g.set('canvas', NAVY); g.bbox(s * .495 - .045, .69, -.22, s * .495 + .045, .735, .12, .015); }
    g.set('brass', COL.brass); g.tube([[-.50, .66, .14], [-.40, .72, .30], [.40, .72, .30], [.50, .66, .14]], .024, 5); // 安全バー
    g.pop();
  }
}
export function buildOrb(W) {
  const g = W.g, SG = W.signs; W.sh.orb = 0; const O = W.orb = { t: 0, own: 0, H: [], list: [], open: 0, taken: () => false }; // H: 飛んでいる台の、時刻のずれ。own: 自分が乗っているか
  SG.board('orb', '星めぐりの天球儀', 620, 116, { sub: 'THE  ORRERY  OF  STARS', bg: '#142449', fg: '#f3dc9c', font: F.antique });
  // 床の、台がおさまる輪。その上は歩けない
  W.use('orb-base', 60); g.at(C[0], Y0 - .005, C[1], 0, () => { g.set('brass', COL.brass); g.lathe([[R1 + .22, 0], [R1 + .20, .02], [R1 + .10, .02], [R1 + .09, 0]], 72); W.round(0, 0, R1 + .02, -.3, 1.15); });
  // 看板：広間の北の壁と、城の入口のわき
  g.at(0, 1.5 + 8.35, C[1] - 7.95, 0, () => { g.set('timber', [.30, .20, .15]); g.bbox(-2.35, -.50, -.12, 2.35, .50, .02, .04); signQ(g, SG, 'orb', 0, 0, .03, 4.5, .84, 60); });
  g.at(4.75, 1.5, -54.3, -.28, () => { g.set('brass', COL.brass); for (const s of [-1, 1]) { g.rod([s * 1.0, 0, 0], [s * 1.0, 1.95, 0], .035, 7); g.at(s * 1.0, 2.0, 0, 0, () => g.sphere(.07, 9, 7)); g.at(s * 1.0, 0, 0, 0, () => g.lathe([[.17, 0], [.15, .04], [.04, .08]], 12)); } g.set('timber', [.30, .20, .15]); g.bbox(-1.0, 1.36, -.035, 1.0, 1.80, .035, .015); signQ(g, SG, 'orb', 0, 1.58, .04, 1.92, .36, 50, true); W.solid(-1.1, -.1, 1.1, .1, 0, 1.9); W.light(0, 2.1, .9, 4.5, [3.4, 2.6, 1.5]); });
  // 台
  W.proto('orbring', R1 + 1.6, 420, [{ d: 34, op: q => model(q, DET.seg > .7) }, { op: q => model(q, 0) }], .6);
  const away = T(0, -60, 0), M = u => { const [y, a] = ring(lim(u)); return chain(T(C[0], y, C[1]), RY(a)); }, idle = () => { let k = 0; for (const h of O.H) k = Math.max(k, sunk(O.t + h)); return T(C[0], Y0 - 1.95 * k, C[1]); };
  W.addDyn('orbring', t => { O.t = t; O.open = 0; for (const h of O.H) O.open = Math.max(O.open, gate(t + h)); return idle(); }, { id: 0 });
  for (let k = 0; k < FLEET; k++) { W.addDyn('orbring', t => O.H[k] === undefined || t + O.H[k] > DUR + 1 ? away : M(t + O.H[k]), { id: 0 }); W.dyn[W.dyn.length - 1].pool = 1; }
  const sit = s => chain(RY(ang(s)), T(0, .13, RS - .06)), seat = (s, t, h = W.sh.orb) => chain(M(t + h), sit(s)); O.seat = seat; O.ring = M;
  // 相席の来園者。だれも飛んでいなければ、床の台で待っている
  for (const s of [3, 4, 5, 6]) { const h = () => O.own ? W.sh.orb : O.H[0]; W.seats.push({ x: 0, z: 0, R: 60, k: t => { const u = t + (h() || 0); return h() !== undefined && ((u > 14 && u < 18) || (u > T_OUT + 4 && u < T_OUT + 9)) ? 'up' : 'sit'; }, at: () => O.taken(s, h()) ? [1e5, 0, 0] : [C[0], 0, C[1]], m: t => h() === undefined ? chain(idle(), sit(s)) : seat(s, t, h()) }); }
  const U = () => O.t + W.sh.orb, name = { hall: '天球の間', stars: '星の海', roof: '丸屋根の上', back: '天球の間' };
  const ride = O.ride = { id: 'orb', n: '星めぐりの天球儀', x: C[0], y: Y0 - .04, z: C[1] + 6.1, r: 1.9, dur: DUR, seat, get zone() { return { hall: 'hall', stars: 'stars', roof: 'home', back: 'hall' }[stage(U())]; }, get nm() { return `星めぐりの天球儀 ${name[stage(U())]}`; }, get speed() { const u = U(); return u > T_IN && u < T_BACK ? 0 : Math.abs(ring(u + .1)[0] - ring(u)[0]) * 10; },
    board: t => { W.sh.orb = 2.5 - t; }, end: t => t + W.sh.orb > DUR - 1.4, get over() { return [1.34, .14, -tilt(U())]; }, cam: t => { const m = seat(0, t), k = tilt(t + W.sh.orb); return { p: xf(m, [0, 1.34, .14]), f: norm([m[8], m[9] + k, m[10]]), up: [0, 1, 0] }; },
    guest: m => seat(m.r[1], O.t, m.r[2]), move: (m, p) => { p.pose = m.actT > 0 && /wave|cheer/.test(m.act) ? 'up' : 'sit'; }, exitAt: () => [C[0] + clamp((ride.at || 0) % 5 - 2, -2, 2) * .75, Y0 - .04, C[1] + 6.2, PI], tip: ['星空に|のぼります。|星座を|つなぐと、|動きだします', '星空に|のぼります。|星座を|つなぐと、|動きだします'] };
  W.rides.push(ride);
}

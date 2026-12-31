// 星舟ライン：水路をひと回りする木の舟。船頭が櫂をとり、来園者も乗り合わせる。止まるのは、舟の駅と花時計の村の駅
import { star } from './arch.js';
import { COL } from './props.js';
import { loft } from './rides.js';
import { bloom } from './canal-props.js';
import { LEN, DOCK, LAND, VS, at, dir, where, wrap } from './canal-path.js';
import { PI, TAU, T, S, RX, RY, RZ, chain, basis, norm, cross, mix, clamp, xf } from './math.js';
const TEAL = [.14, .40, .43], GOLD = COL.brass, IV = [.97, .95, .89];
const N = 6, V = 7.2, ACC = .55, DWELL = 24, STAY = 18; // 舟の数、速さ（m/秒）、加速、舟の駅と花時計の村の駅に着いている秒数
const FL = .16, ROW = [2.15, .95, -.25, -1.45]; // 床の高さと、腰かけの並び
const SEC = [[-4.7, .50, .98], [-4.2, .86, .84], [-3, 1.16, .70], [-1, 1.30, .62], [1.2, 1.28, .62], [2.9, 1.05, .70], [4.1, .66, .86], [4.9, .26, 1.08], [5.25, .05, 1.26]]; // 前後の位置・半幅・ふちの高さ
const lerpS = z => { let i = 0; while (i < SEC.length - 2 && SEC[i + 1][0] < z) i++; const a = SEC[i], b = SEC[i + 1], k = clamp((z - a[0]) / (b[0] - a[0])); return [mix(a[1], b[1], k), mix(a[2], b[2], k)]; };

function boatProto(W) {
  const cs = (w, y, n, q = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = -PI / 2 + PI * i / n, s = Math.sin(a), c = Math.cos(a); return [Math.sign(s) * Math.pow(Math.abs(s), .72) * w * q, y - Math.pow(Math.max(0, c), .8) * (y + .34 * Math.min(1, w * 1.4 + .1)) * (q < 1 ? .86 : 1)]; });
  const hull = (g, n) => {
    g.set('boards', TEAL); loft(g, SEC.map(([z, w, y]) => [z, cs(w, y, n)]), { col: (k, i, p, z) => { const y = SEC[i][2]; return p[1] > y - .13 ? [.95, .76, .40] : p[1] > y - .30 ? IV : TEAL; } });
    g.set('timber', [.80, .62, .44]); loft(g, SEC.map(([z, w, y]) => [z, cs(w, y, n, .93).reverse()]));
    g.set('deck', [.92, .78, .62]); for (let i = 0; i < 8; i++) { const a = -4.3 + i * 1.08, b = a + 1.08, u = lerpS(a)[0] * .86, v = lerpS(b)[0] * .86; g.quad([-v, FL, b], [v, FL, b], [u, FL, a], [-u, FL, a]); }
    g.set('timber', [.56, .38, .26]); for (const s of [-1, 1]) g.tube(SEC.map(([z, w, y]) => [s * w, y + .02, z]), .055, n > 8 ? 6 : 4);
    g.box(-.9, FL, -4.35, .9, FL + .30, -3.05); // 船頭の立つ台
    g.beam([0, -.15, 4.55], [0, .55, 4.98], .30, .34); g.beam([0, .45, 4.93], [0, 1.30, 5.24], .20, .24); // 舳先の柱
  };
  const curl = [[0, 1.0, 5.12], [0, 1.2, 5.27], [0, 1.45, 5.38], [0, 2.0, 5.56], [0, 2.5, 5.44], [0, 2.82, 5.08], [0, 2.84, 4.68], [0, 2.62, 4.46]], tail = [[0, .86, -4.6], [0, 1.4, -4.98], [0, 1.95, -5.02], [0, 2.32, -4.74], [0, 2.3, -4.42]];
  const lantern = (g, x, y, z, s, n) => { g.at(x, y, z, 0, () => { g.set('glow', [1, .80, .47], 114); g.lathe([[.07 * s, -.24 * s], [.15 * s, -.17 * s], [.18 * s, 0], [.15 * s, .17 * s], [.07 * s, .24 * s]], n); g.set('iron', COL.iron); g.lathe([[0, -.29 * s], [.085 * s, -.28 * s], [.085 * s, -.23 * s]], n); g.lathe([[.085 * s, .23 * s], [.085 * s, .28 * s], [.01, .32 * s], [.01, .44 * s]], n); }); };
  const roofY = x => 2.34 + .42 * Math.cos(x / 1.34 * PI / 2), canopy = (g, nx, fine) => {
    const Z = [1.52, 1.0, .5, 0, -.5, -1, -1.5, -2.0, -2.5]; g.set('canvas', IV); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < nx; i++) { const a = mix(-1.34, 1.34, i / nx), b = mix(-1.34, 1.34, (i + 1) / nx); g.set('canvas', j & 1 ? [.98, .95, .87] : [.20, .50, .53]); const q = [[a, roofY(a), Z[j]], [b, roofY(b), Z[j]], [b, roofY(b), Z[j + 1]], [a, roofY(a), Z[j + 1]]]; g.quad(...q); g.quad(q[1], q[0], q[3], q[2]); }
    for (const s of [-1, 1]) for (let j = 0; j < 16; j++) { const a = Z[0] - j * .2512, b = a - .2512, y = 2.34, c = j >> 1 & 1 ? [.98, .95, .87] : [.20, .50, .53]; g.set('canvas', c); const m = (a + b) / 2, x = s * 1.34; g.quad([x, y - .12, a], [x, y - .12, b], [x, y + .01, b], [x, y + .01, a]); g.quad([x, y - .12, b], [x, y - .12, a], [x, y + .01, a], [x, y + .01, b]); g.tri3([x, y - .12, b], [x, y - .24, m], [x, y - .12, a]); g.tri3([x, y - .12, a], [x, y - .24, m], [x, y - .12, b]); }
    g.set('timber', [.56, .38, .26]); for (const z of [1.45, -2.42]) for (const s of [-1, 1]) { const w = lerpS(z)[0]; g.rod([s * (w - .06), .5, z], [s * 1.24, 2.36, z], .035, fine ? 6 : 4); } g.set('brass', GOLD); for (const z of [1.52, -2.5]) { let p = null; for (let i = 0; i <= nx; i++) { const x = mix(-1.36, 1.36, i / nx), q = [x, roofY(x) + .01, z]; if (p) g.beam(p, q, .05, .05); p = q; } } if (fine) for (const z of [1.52, -2.5]) { g.push(chain(T(0, 2.90, z), RY(z > 0 ? 0 : PI))); star(g, .19, .05, 8); g.pop(); }
  };
  W.proto('starboat', 5.9, 520, [{ d: 38, op: g => {
    hull(g, 12); g.set('brass', GOLD); g.tube(curl, t => mix(.085, .035, t), 7); g.tube(tail, t => mix(.075, .035, t), 7); g.push(T(0, 3.10, 5.0)); star(g, .34, .09, 8); g.pop(); lantern(g, 0, 2.30, 4.46, .68, 9); lantern(g, 0, 1.92, -4.42, .8, 8);
    canopy(g, 8, 1); for (const s of [-1, 1]) for (const z of [.9, -.5, -1.9]) lantern(g, s * 1.1, 2.05, z, .42, 6);
    for (const z of ROW) { const w = lerpS(z)[0] * .88; g.set('timber', [.70, .50, .34]); g.bbox(-w, FL + .36, z - .22, w, FL + .41, z + .20, .012); g.box(-w * .8, FL, z - .1, -w * .8 + .07, FL + .36, z + .08); g.box(w * .8 - .07, FL, z - .1, w * .8, FL + .36, z + .08); g.set('canvas', [.62, .20, .24]); g.bbox(-w + .06, FL + .41, z - .19, w - .06, FL + .455, z + .17, .02); g.set('timber', [.70, .50, .34]); g.push(chain(T(0, FL + .45, z - .24), RX(-.16))); g.bbox(-w, .10, -.02, w, .42, .02, .01); g.pop(); }
    g.set('timber', [.56, .38, .26]); g.box(-.3, FL, 3.2, .3, FL + .34, 3.7); g.set('hedge', [.9, 1, .8]); g.at(0, FL + .34, 3.45, 0, () => g.sphere(.26, 9, 6)); // 舳先の花かご
  }, leaf: g => { const c = [[1, .55, .62], [1, .86, .5], [.98, .96, .95], [.80, .62, .95]]; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .26 * Math.sqrt(i / 9); bloom(g, [Math.sin(a) * r, FL + .44 + .1 * (1 - i / 9), 3.45 + Math.cos(a) * r], .24, c[i % 4]); } } }, { d: 1e9, op: g => { hull(g, 6); g.set('brass', GOLD); g.tube(curl, .06, 4); g.tube(tail, .055, 4); g.push(T(0, 3.10, 5.0)); star(g, .36, .09, 4); g.pop(); lantern(g, 0, 2.30, 4.46, .8, 5); lantern(g, 0, 1.92, -4.42, 1, 5); canopy(g, 4, 0); g.set('canvas', [.62, .20, .24]); for (const z of ROW) { const w = lerpS(z)[0] * .86; g.box(-w, FL + .3, z - .2, w, FL + .45, z + .18); } } }], 1.2);
  W.proto('oar', 3.2, 150, [{ op: g => { g.set('timber', [.66, .48, .32]); g.rod([0, 0, 0], [0, -2.7, 0], .032, 6); g.bbox(-.035, -3.6, -.13, .035, -2.6, .13, .02); g.rod([0, .02, -.16], [0, .02, .16], .026, 5); } }], -1.5);
  // 舟のうしろに広がる波
  W.proto('wake', 9, 170, [{ glass: g => { g.set('paint', [.93, .98, 1], 30); const row = (s, x0, x1, z0, z1, w0, w1) => { const n = 7; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = t => [s * (mix(x0, x1, t) + Math.sin(t * 5) * .05), mix(z0, z1, t)], w = t => mix(w0, w1, t) * (1 - .75 * t * t), [xa, za] = f(a), [xb, zb] = f(b); const p = [[xa - s * w(a), .025, za], [xa + s * w(a), .025, za], [xb + s * w(b), .02, zb], [xb - s * w(b), .02, zb]]; s > 0 ? g.quad(p[3], p[2], p[1], p[0]) : g.quad(p[2], p[3], p[0], p[1]); } }; for (const s of [-1, 1]) { row(s, .62, 2.5, 4.0, -7.2, .035, .10); row(s, 1.0, 1.85, -1.2, -8.4, .02, .07); } } }], 0);
}
// 出発から t 秒で進む道のり。止まる・加速・一定・減速を、駅から駅まで2回くり返す
const TR = V / ACC, D1 = VS.d - DOCK, D2 = LEN - D1, go = l => l / V + TR, T1 = go(D1), T2 = go(D2), HALT = DWELL + T1, PER = HALT + STAY + T2;
const run = (t, l) => { const T = go(l); if (t < TR) return .5 * ACC * t * t; if (t < T - TR) return .5 * V * TR + V * (t - TR); const u = Math.max(0, T - t); return l - .5 * ACC * u * u; };
export const pos = t => { t = ((t % PER) + PER) % PER; return t < DWELL ? 0 : t < HALT ? run(t - DWELL, D1) : t < HALT + STAY ? D1 : D1 + run(t - HALT - STAY, D2); };
const speed = t => (pos(t + .1) - pos(t - .1) + LEN) % LEN / .2;
export function starboat(W) {
  boatProto(W); const ph = (k, t) => t + W.sh.mono + k * PER / N;
  // 舟の置き方：水面の上で、ゆっくり上下にゆれ、傾く
  const M = (k, t) => { const u = ph(k, t), d = DOCK + pos(u), p = at(d), z = dir(d, 3.2), x = cross([0, 1, 0], z), v = Math.min(1, speed(u) / V); return chain(basis(x, [0, 1, 0], z, [p[0], W.waterY + .02 + .022 * Math.sin(t * 1.25 + k * 2), p[2]]), RZ(.018 * Math.sin(t * .93 + k * 1.7)), RX(-.010 * v + .010 * Math.sin(t * 1.1 + k))); };
  const wake = (k, t) => { const u = ph(k, t), d = DOCK + pos(u), p = at(d), z = dir(d, 3.2), v = clamp(speed(u) / V); return chain(basis(cross([0, 1, 0], z), [0, 1, 0], z, [p[0], v < .06 ? -30 : W.waterY, p[2]]), S(mix(.8, 1, v), 1, mix(.45, 1, v))); };
  for (let k = 0; k < N; k++) { W.addDyn('starboat', t => M(k, t)); W.addDyn('oar', t => { const v = clamp(speed(ph(k, t)) / V), a = t * 1.5 + k; return chain(M(k, t), T(.50, 1.55, -3.55), RZ(.34 + .05 * v * Math.sin(a + 1.2)), RX(.10 + .30 * v * Math.sin(a))); }); W.addDyn('wake', t => wake(k, t), { id: 0 }); }
  // 席：前から2人ずつ、8人まで。0番は前の左
  const seat = (s, t) => { s %= 8; return chain(M(0, t), T((s & 1 ? -1 : 1) * .52, FL, ROW[s >> 1] - .02)); };
  const guest = [1, 3, 4, 6], near = (t, e) => { let b = 1, m = 1e9; for (let k = 1; k < N; k++) { const p = at(DOCK + pos(ph(k, t))), q = (p[0] - e[0]) ** 2 + (p[2] - e[2]) ** 2; if (q < m) { m = q; b = k; } } return b; };
  let eye = [0, 0, 0]; const other = t => near(t, eye), pt = f => (t, e) => { if (e) eye = e; return at(DOCK + pos(ph(f(t), t))); };
  for (const s of guest) W.seats.push({ rd: 'mono', x: 0, z: 0, R: 85, k: 'sit', at: pt(() => 0), m: t => seat(s, t) });
  for (const s of [0, 3, 5, 6]) W.seats.push({ x: 0, z: 0, R: 70, k: s === 3 ? t => t % 23 < 4 ? 'wave' : 'sit' : 'sit', at: pt(other), m: t => chain(M(other(t), t), T((s & 1 ? -1 : 1) * .52, FL, ROW[s >> 1] - .02)) });
  for (const f of [() => 0, other]) W.seats.push({ x: 0, z: 0, R: 85, k: 'hold', who: 'k01', at: pt(f), m: t => chain(M(f(t), t), T(.08, FL + .30, -3.62)) }); // 船頭
  // 駅は2つ。どちらからでも乗れて、着いているあいだに降りられる。乗った駅へもどると終わり
  const STOP = [{ n: '舟の駅', s: 'ステラポルト駅', a: 0, w: DWELL, p: [LAND[0], 0, 245.6], r: 5.2, out: t => [LAND[0] - 1.6 + (t % 4) * .8, 0, 245.2, 0] }, { n: '花時計の村', s: '花時計の村駅', a: HALT, w: STAY, p: [VS.x, 0, -213.9], r: 3.6, out: t => [VS.x - 1.6 + (t % 4) * .8, 0, -213.7, PI] }];
  const turnOf = t => { const u = ph(0, t); return ((u % PER) + PER) % PER; }, halt = t => { const u = turnOf(t); return STOP.findIndex(s => u > s.a + 1.2 && u < s.a + s.w - 4); };
  let place = '舟の駅', T0 = 0, was = -1; const mk = k => { const me = STOP[k], o = STOP[1 - k], ride = { id: 'mono', n: '星舟ライン', x: me.p[0], y: 0, z: me.p[2], r: me.r, dur: PER - me.w + 14, zone: 'harbor', get nm() { return `星舟ライン ${place}`; }, get spot() { return place; }, end: t => halt(t) === k, seat, npc: s => guest.indexOf(s % 8), out: 0, speed: 0, stop: 0, call: '',
    // 途中で降りたら、水路づたいに近いほうの駅へ
    exitAt: () => { const d = pos(ph(0, T0)), b = Math.abs(d - D1) < Math.min(d, LEN - d) ? 1 : 0; return STOP[b].out(Math.floor(T0)); },
    cam: t => { const m = M(0, t), u = ph(0, t), h = halt(t); T0 = t; place = where(DOCK + pos(u)); ride.speed = speed(u); ride.stop = h === 1 - k ? 1 : 0; if (h !== was) { was = h; if (ride.stop) ride.call = `${o.s}に着きました。ここで降りることも、このまま乗っていることもできます`; } return { p: xf(m, [.34, 1.62, 2.28]), f: norm([m[8] - m[4] * .045, m[9] - m[5] * .045, m[10] - m[6] * .045]), up: norm([m[4], m[5], m[6]]) }; },
    board: t => { was = k; ride.call = ''; W.sh.mono = me.a + me.w - 5 - t; } }; return ride; };
  W.rides.push(mk(0), mk(1)); W.boatAt = (k, t) => M(k, t); W.boatTrip = { PER, HALT, STAY, DWELL, pos, N };
}

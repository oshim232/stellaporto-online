// 花の迷路（花時計の村）：生けがきの道でスタンプをさがす。ここは形と道の計算、遊びの進め方は maze.js
import { star, gable } from './arch.js';
import { COL } from './props.js';
import { bed } from './world.js';
import { card, LF } from './plants.js';
import { F, signQ } from './signs.js';
import { PI, TAU, T, S, RX, RY, RZ, chain, rng, mix, clamp, norm } from './math.js';
export const NX = 15, NZ = 7, P = 3.2, X0 = -30.6, Z0 = -176.6, H = 1.62, TH = .74; // ます目の数、1ますの幅、南西のかど、生けがきの高さと厚み
export const X1 = X0 + NX * P, Z1 = Z0 - NZ * P, GATE = 7, MID = [7, 3]; // 東北のかど、入口の列、まん中の広場のます
export const cx = i => X0 + (i + .5) * P, cz = j => Z0 - (j + .5) * P, id = (i, j) => j * NX + i, IJ = c => [c % NX, Math.floor(c / NX)];
export const GO = [cx(GATE), 0, Z0 + 5.2, 0], BELL = [cx(MID[0]), cz(MID[1])], cellAt = (x, z) => { const i = Math.floor((x - X0) / P), j = Math.floor((Z0 - z) / P); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : id(i, j); };
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // 東・北・西・南
const plaza = (i, j) => Math.abs(i - MID[0]) < 2 && Math.abs(j - MID[1]) < 2;
// 道を掘る。いつも同じ形になるよう、決まった乱数を使う。行き止まりは花の置き場に使い、残りはつないで、ぐるぐる回れるようにする
function carve() {
  const R = rng(7), open = new Set(), key = (a, b) => a < b ? a * 1000 + b : b * 1000 + a, link = (a, b) => open.add(key(a, b)), has = (a, b) => open.has(key(a, b)), seen = new Set(), inn = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ;
  for (let i = MID[0] - 1; i <= MID[0] + 1; i++) for (let j = MID[1] - 1; j <= MID[1] + 1; j++) { seen.add(id(i, j)); for (const [a, b] of D) if (plaza(i + a, j + b)) link(id(i, j), id(i + a, j + b)); }
  const st = [id(GATE, 0)]; seen.add(st[0]); while (st.length) { const c = st[st.length - 1], [i, j] = IJ(c), L = D.map(([a, b]) => [i + a, j + b]).filter(([a, b]) => inn(a, b) && !seen.has(id(a, b))); if (!L.length) { st.pop(); continue; } const [a, b] = L[Math.floor(R() * L.length)], n = id(a, b); link(c, n); seen.add(n); st.push(n); }
  link(id(5, 3), id(6, 3)); link(id(8, 4), id(9, 4)); link(id(7, 4), id(7, 5)); // 広場の口
  const deg = c => { const [i, j] = IJ(c); return D.filter(([a, b]) => inn(i + a, j + b) && has(c, id(i + a, j + b))).length; }, ends = () => { const o = []; for (let c = 0; c < NX * NZ; c++) if (!plaza(...IJ(c)) && c !== id(GATE, 0) && deg(c) === 1) o.push(c); return o; };
  for (let n = 0; n < 9; n++) { const i = Math.floor(R() * NX), j = Math.floor(R() * NZ), [a, b] = D[Math.floor(R() * 4)]; if (!inn(i + a, j + b) || plaza(i, j) || plaza(i + a, j + b) || has(id(i, j), id(i + a, j + b)) || deg(id(i, j)) < 2 || deg(id(i + a, j + b)) < 2) continue; link(id(i, j), id(i + a, j + b)); }
  return { has, ends: ends(), inn };
}
const C = carve(); export const joined = C.has;
// a から b までの、いちばん短い道（ます目の番号の列）
export function route(a, b) { const from = new Map([[a, -1]]), q = [a]; for (let k = 0; k < q.length; k++) { const c = q[k]; if (c === b) break; const [i, j] = IJ(c); for (const [u, v] of D) { if (!C.inn(i + u, j + v)) continue; const n = id(i + u, j + v); if (from.has(n) || !C.has(c, n)) continue; from.set(n, c); q.push(n); } } if (!from.has(b)) return []; const o = [b]; while (o[0] !== a) o.unshift(from.get(o[0])); return o; }
// 花の置き場：行き止まりのうち、たがいに離れた9か所
export const SPOTS = (() => { const L = C.ends.slice(), o = []; let c = id(GATE, 0); while (o.length < 9 && L.length) { let b = -1, bd = -1; for (const e of L) { const d = Math.min(...[c, ...o].map(q => route(q, e).length)); if (d > bd) { bd = d; b = e; } } o.push(b); L.splice(L.indexOf(b), 1); } return o; })();

// 来園者が歩く線：入口から広場までの曲がりかど
export const WALK = (() => { const L = route(id(GATE, 0), id(...MID)).map(IJ), o = [[cx(GATE), Z0 + 8.4], [cx(GATE), Z0 + 2.6]]; L.forEach(([i, j], k) => { const a = L[k - 1], b = L[k + 1]; if (!b || !a || (a[0] !== b[0] && a[1] !== b[1])) o.push([cx(i), cz(j)]); }); return o; })();
// 生けがきの線：まっすぐ続く所は1本にまとめる。[x0, z0, x1, z1]
export const RUNS = (() => {
  const o = [], lineX = j => Z0 - j * P, wallH = (i, j) => j === 0 ? i !== GATE : j === NZ || !C.has(id(i, j - 1), id(i, j)), wallV = (i, j) => i === 0 || i === NX || !C.has(id(i - 1, j), id(i, j));
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) if (wallH(i, j)) { let k = i; while (k < NX && wallH(k, j)) k++; o.push([X0 + i * P, lineX(j), X0 + k * P, lineX(j)]); i = k; }
  for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) if (wallV(i, j)) { let k = j; while (k < NZ && wallV(i, k)) k++; o.push([X0 + i * P, lineX(j), X0 + i * P, lineX(k)]); j = k; }
  return o;
})();
// 花の向き：行き止まりの口のほう
export const face = c => { const [i, j] = IJ(c); for (const [a, b] of D) if (C.inn(i + a, j + b) && C.has(c, id(i + a, j + b))) return Math.atan2(a, -b); return 0; };
export const spotAt = k => { const c = SPOTS[k], [i, j] = IJ(c), a = face(c); return [cx(i) - Math.sin(a) * .62, cz(j) - Math.cos(a) * .62, a]; };
// 今日の5つの花：n は、きょう何回目か。同じ日の同じ回なら、だれが歩いても同じ場所に咲く
export function pick(day, n) { const R = rng((day * 31 + n * 7 + 5) % 99991 + 1), L = SPOTS.map((_, i) => i); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }

// --- 花の形 ---
const plump = (g, r, len, w, th, up, seg = 8) => { g.push(chain(T(0, r + len / 2, 0), RX(up), S(w / 2, len / 2, th))); g.sphere(1, seg, 6); g.pop(); }; // ふっくらした花びら1枚（+y 向き、+z が表）
const ringOf = (g, n, off, f) => { for (let i = 0; i < n; i++) { g.push(RZ(off + i / n * TAU)); f(i); g.pop(); } };
export const BLOOM = [
  ['ひまわり', g => { g.set('canvas', [1, .74, .14]); ringOf(g, 13, 0, () => plump(g, .30, .36, .19, .035, .12)); g.set('canvas', [1, .84, .28]); ringOf(g, 13, .24, () => plump(g, .26, .30, .17, .035, .3)); g.push(RX(PI / 2)); g.set('canvas', [.36, .21, .12]); g.sphere(.33, 16, 7, .02, .42); g.set('canvas', [.55, .34, .16]); g.lathe([[.21, .10], [.25, .145], [.29, .10]], 16); g.pop(); }],
  ['チューリップ', g => { g.push(T(0, -.42, 0)); for (const [n, off, r, c, h] of [[3, 0, .15, [.86, .16, .22], .84], [3, PI / 3, .19, [.96, .28, .30], .76]]) for (let i = 0; i < n; i++) { g.set('canvas', c); g.push(chain(RY(off + i / n * TAU), T(0, .04, r), RX(.13))); plump(g, 0, h, .44, .10, 0, 10); g.pop(); } g.set('canvas', [1, .84, .4]); g.at(0, .1, 0, 0, () => g.sphere(.2, 10, 6)); g.pop(); }],
  ['バラ', g => { g.push(RX(.55)); for (const [n, r, h, c, o, w] of [[6, .33, .40, [.98, .46, .62], .95, .42], [5, .25, .44, [.96, .36, .54], .55, .38], [4, .15, .46, [.92, .26, .46], .24, .32], [3, .06, .44, [.84, .18, .38], .05, .24]]) for (let i = 0; i < n; i++) { g.set('canvas', c); g.push(chain(RY(n * 1.3 + i / n * TAU), T(0, -.16, r * .62), RX(o))); plump(g, 0, h, w, .055, 0, 9); g.pop(); } g.set('canvas', [.80, .14, .34]); g.at(0, .13, 0, 0, () => g.sphere(.1, 9, 6)); g.pop(); }],
  ['あさがお', g => { g.push(RX(PI / 2)); const c = [.36, .38, .92]; g.set('canvas', [.96, .94, 1]); g.lathe([[.05, -.46], [.09, -.30], [.15, -.12]], 20); g.set('canvas', c); g.lathe([[.15, -.12], [.27, .04], [.46, .13], [.58, .13], [.585, .115], [.46, .10], [.25, .0], [.13, -.14]], 30, { wave: [5, .045] }); g.set('canvas', [.98, .97, 1]); g.lathe([[0, -.02], [.12, .0], [.17, .035]], 16); g.pop(); g.set('canvas', [.97, .96, 1]); ringOf(g, 5, 0, () => { g.push(chain(T(0, .29, .098), RX(.34), S(.052, .24, .02))); g.sphere(1, 8, 6); g.pop(); }); g.set('canvas', [1, .85, .35]); g.at(0, 0, .02, 0, () => g.sphere(.055, 8, 6)); }],
  ['コスモス', g => { g.set('canvas', [.99, .97, .96]); ringOf(g, 8, 0, () => plump(g, .10, .46, .30, .035, .1, 9)); g.set('canvas', [.93, .60, .82]); ringOf(g, 8, 0, () => { g.push(T(0, 0, .022)); plump(g, .08, .22, .13, .03, .1); g.pop(); }); g.push(RX(PI / 2)); g.set('canvas', [1, .78, .16]); g.sphere(.15, 12, 7, .02, .7); g.pop(); }],
];
const TINT = [[1, .74, .2], [.98, .4, .55], [.97, .95, .9], [.62, .5, .95], [1, .56, .36], [.55, .78, .98]];
const BANDS = [[.98, .52, .62], [1, .72, .42], [1, .9, .5], [.98, .97, .93], [.74, .66, .98], [.62, .78, .99]]; // 西から東へ、生けがきの花の色が少しずつ変わる

export function buildMaze(W) {
  const g = W.g, SG = W.signs, R = rng(61), G = W.ground, gx = cx(GATE); W.zones.push({ n: '花の迷路', s: 'Flower Maze', box: [X0, Z1, X1, Z0], id: 'village', maze: 1 });
  SG.board('maze', '花の迷路', 560, 118, { sub: 'FLOWER  MAZE', bg: '#7a2b4a', fg: '#ffe9c4', font: F.antique, sub2: 1 });
  SG.tx.push([800, F.mincho, '5つの花をさがして、鐘を鳴らそうはなかね'], [700, F.gothic, 'まよったら、ちょうちょについていってね']); SG.add('mazemap', 512, 300, (c, w, h) => { // 入口の案内板：上から見た道と、まん中の鐘
    c.fillStyle = '#f7edd6'; c.fillRect(-1, -1, w + 2, h + 2); c.strokeStyle = '#b98a54'; c.lineWidth = 6; c.strokeRect(7, 7, w - 14, h - 14); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#5a3324'; c.font = `800 27px ${F.mincho}`; c.fillText('5つの花をさがして、鐘を鳴らそう', w / 2, 36); c.font = `700 18px ${F.gothic}`; c.fillText('まよったら、ちょうちょについていってね', w / 2, h - 27);
    const k = 9.1, ox = w / 2 - NX * P * k / 2, oy = 58, X = x => ox + (x - X0) * k, Y = z => oy + (z - Z1) * k * .87; c.fillStyle = '#e9d9b4'; c.fillRect(ox, oy, NX * P * k, NZ * P * k * .87); c.strokeStyle = '#4f8a45'; c.lineWidth = 6; c.lineCap = 'round'; for (const [a, b, d, e] of RUNS) { c.beginPath(); c.moveTo(X(a), Y(b)); c.lineTo(X(d), Y(e)); c.stroke(); } c.fillStyle = '#d9a13a'; c.beginPath(); c.arc(X(BELL[0]), Y(BELL[1]), 13, 0, TAU); c.fill(); c.fillStyle = '#c8405e'; c.beginPath(); c.moveTo(X(gx), Y(Z0) - 12); c.lineTo(X(gx) + 11, Y(Z0) + 8); c.lineTo(X(gx) - 11, Y(Z0) + 8); c.fill();
  });
  // 道と花畑
  G.rect('agg', X0, Z1, X1, Z0); G.path('agg', 3.3, [[gx, -151], [gx, -160], [gx, Z0 - 1]]); G.disc('herring', BELL[0], BELL[1], 4.3); G.disc('agg', BELL[0], BELL[1], 3.3);
  W.use('mazebeds', 60); const cl = [[.95, .35, .42], [.98, .84, .35], [.62, .40, .74]]; for (let i = 0; i < 3; i++) for (const [a, b] of [[X0, gx - 3.4], [gx + 3.4, X1]]) { const z = Z0 + 3.55 - i * 1.02; bed(W, [[a, z], [b, z], [b, z - .98], [a, z - .98]], { fl: [cl[i]], den: .40, h: .12, cm: 'timber', cc: [.6, .45, .32], solid: i ? 0 : 1 }); }
  // 生けがき：3つの群れに分けて置く
  const k = TH / 2, prof = [[k * 1.02, 0], [k * 1.05, .62], [k, H - .2], [k * .72, H - .02], [0, H + .02], [-k * .72, H - .02], [-k, H - .2], [-k * 1.05, .62], [-k * 1.02, 0]], nrm = [[1, .05], [1, .05], [.94, .34], [.45, .9], [0, 1], [-.45, .9], [-.94, .34], [-1, .05], [-1, .05]], vl = [0]; for (let i = 1; i < 9; i++) vl[i] = vl[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]);
  const band = x => { const f = clamp((x - X0) / (X1 - X0)) * (BANDS.length - 1), i = Math.min(BANDS.length - 2, Math.floor(f)); return R() < f - i ? BANDS[i + 1] : BANDS[i]; };
  for (let part = 0; part < 3; part++) {
    W.use('maze' + part, 58); g.set('hedge', [.9, 1, .86]); const mine = RUNS.filter(r => clamp(Math.floor(((r[0] + r[2]) / 2 - X0) / (X1 - X0) * 3), 0, 2) === part);
    for (const [x0, z0, x1, z1] of mine) {
      const L = Math.hypot(x1 - x0, z1 - z0) + TH, a = Math.atan2(x1 - x0, z1 - z0), ux = Math.sin(a), uz = Math.cos(a), sx = x0 - ux * k, sz = z0 - uz * k; g.set('hedge', [.9, 1, .86]); g.push(chain(T(sx, 0, sz), RY(a)));
      const n = Math.max(2, Math.round(L / 1.6)), rows = []; for (let i = 0; i <= n; i++) { const z = L * i / n, e = i === 0 || i === n ? .9 : 1, w = 1 + R.r(-.05, .05), h = R.r(-.03, .03); rows.push(prof.map(([x, y], q) => g.v(x * w * e, y + (y > 1 ? h : 0), z, nrm[q][0], nrm[q][1], 0, 0, 0, 1, z, vl[q], y < .1 ? .45 : y < .7 ? .8 : 1))); }
      for (let i = 0; i < n; i++) for (let q = 0; q < 8; q++) { const A = rows[i][q], B = rows[i + 1][q], C1 = rows[i + 1][q + 1], D1 = rows[i][q + 1]; g.t(A, C1, B); g.t(A, D1, C1); }
      for (const [z, s] of [[0, -1], [L, 1]]) { const c = g.v(0, .8, z, 0, 0, s, 1, 0, 0, 0, .8), o = prof.map(([x, y]) => g.v(x * .9, y, z, x * .5, .1, s, 1, 0, 0, x, y, y < .1 ? .45 : 1)); for (let q = 0; q < 8; q++) s > 0 ? g.t(c, o[q], o[q + 1]) : g.t(c, o[q + 1], o[q]); }
      W.leaf(() => { // へりの葉と、ところどころに咲く花
        for (let j = 0, m = Math.round(L / .19); j < m; j++) { const z = R() * L, s = R() < .5 ? 1 : -1, tp = R() < .66, x = tp ? R.r(-k, k) * .9 : k * s, y = tp ? H : R.r(.2, H), o = tp ? [0, 1, 0] : [s, .25, 0], an = R.r(0, TAU); card(g, [x, y - .06, z], norm([Math.cos(an), R.r(-.4, .4), Math.sin(an)]), norm([o[0] + R.r(-.5, .5), o[1] + R.r(.1, .7), R.r(-.5, .5)]), .27, .23, o, LF.box, .92, [.9 * R.r(.82, 1), R.r(.86, 1), .84 * R.r(.8, 1)], 26); }
        for (let j = 0, m = Math.round(L / .2); j < m; j++) { const z = R.r(.1, L - .1), s = R() < .5 ? 1 : -1, tp = R() < .24, y = tp ? H + .03 : mix(.35, H - .06, Math.pow(R(), .62)), q = R.r(.24, .36), c = band(sx + ux * z).map(v => clamp(v * R.r(.9, 1.04))); if (tp) card(g, [R.r(-.2, .2), y, z - q / 2], [1, 0, 0], norm([0, .15, 1]), q, q, [0, 1, 0], R() < .4 ? LF.rose : LF.petal, 1, c, 16); else { const e = k * (y > H - .2 ? 1.0 : 1.05) + .03; card(g, [s * e, y - q / 2, z], [0, 0, -s], norm([-s * .12, 1, 0]), q, q, norm([s, .3, 0]), R() < .4 ? LF.rose : LF.petal, .96, c, 16); } }
      });
      g.pop(); W.addWall([[sx - uz * k, sz + ux * k], [sx + ux * L - uz * k, sz + uz * L + ux * k], [sx + ux * L + uz * k, sz + uz * L - ux * k], [sx + uz * k, sz - ux * k]], 0, H + .5); // カメラが葉にめりこまないよう、見た目より少し高くする
      for (let z = .6; z < L; z += 1.5) W.bulb(sx + ux * z, H + .10, sz + uz * z, .035, [1, .82, .5], 1, R(), .4);
    }
  }
  // 入口の花のアーチと、案内板
  W.use('mazegate', 80); g.at(gx, 0, Z0); const w = P / 2 + .02; for (const s of [-1, 1]) { g.set('ashlar', [.95, .9, .82]); g.bbox(s * w - .46, 0, -.46, s * w + .46, .34, .46, .05); g.set('hedge', [.9, 1, .86]); g.at(s * w, .34, 0, 0, () => { g.bbox(-.36, 0, -.36, .36, 2.1, .36, .1); g.at(0, 2.46, 0, 0, () => g.sphere(.42, 14, 9)); }); W.solid(s * w - .46, -.46, s * w + .46, .46, 0, 3); }
  g.set('hedge', [.9, 1, .86]); const ar = []; for (let i = 0; i <= 16; i++) { const a = mix(-PI / 2, PI / 2, i / 16); ar.push([Math.sin(a) * w, 2.5 + Math.cos(a) * 1.25, 0]); } g.tube(ar, .25, 9);
  W.leaf(() => { for (let i = 0; i < 90; i++) { const a = R.r(-PI / 2, PI / 2), b = R.r(-1.5, 1.5) + (R() < .5 ? PI : 0), n = [Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), Math.cos(b)], q = R.r(.26, .4), p = [Math.sin(a) * w + n[0] * .27, 2.5 + Math.cos(a) * 1.25 + n[1] * .27, n[2] * .27], x = norm([n[2], 0, -n[0] + 1e-3]), y = norm([-n[1] * n[0], 1 - n[1] * n[1] + .05, -n[1] * n[2]]); card(g, [p[0] - y[0] * q / 2, p[1] - y[1] * q / 2, p[2] - y[2] * q / 2], x, y, q, q, n, i % 3 ? LF.petal : LF.rose, 1, BANDS[i % 6], 14); } for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const y = R.r(.5, 2.8), b = R.r(0, TAU), r = y > 2.2 ? .43 : .40, n = [Math.sin(b), y > 2.2 ? .2 : 0, Math.cos(b)], q = R.r(.24, .36); card(g, [s * w + n[0] * r, y - q / 2, n[2] * r], [n[2], 0, -n[0]], [0, 1, 0], q, q, norm(n), i % 3 ? LF.petal : LF.rose, 1, BANDS[(i + (s > 0 ? 3 : 0)) % 6], 14); } });
  g.set('timber', [.52, .34, .24]); g.bbox(-1.12, 2.32, .0, 1.12, 2.86, .09, .03); for (const s of [-1, 1]) g.rod([s * .9, 2.84, .04], [s * .9, 3.36, .04], .014, 5); signQ(g, SG, 'maze', 0, 2.59, .10, 2.12, .447, 30); g.push(chain(T(0, 2.59, .045), RY(PI))); signQ(g, SG, 'maze', 0, 0, .055, 2.12, .447, 30); g.pop(); g.pop(); W.light(gx, 3.0, Z0 + 1.4, 8, [9, 6, 3.4]);
  g.push(chain(T(gx + 2.75, 0, Z0 + 1.7), RY(-.28))); g.set('timber', [.5, .33, .23]); for (const s of [-1, 1]) g.bbox(s * .98 - .05, 0, -.05, s * .98 + .05, 1.98, .05, .015); g.bbox(-1.06, .78, -.03, 1.06, 1.92, .05, .02); g.set('shake', [.8, .7, .6]); gable(g, -1.12, -.16, 1.12, .2, 1.98, .26, .08, 'x'); signQ(g, SG, 'mazemap', 0, 1.35, .062, 1.92, 1.06, 24); W.solid(-1.1, -.12, 1.1, .16, 0, 2.2); g.pop();
  // まん中の、花の鐘
  W.use('mazebell', 90); g.at(BELL[0], 0, BELL[1]); g.set('lime', [.96, .93, .88]); g.lathe([[2.36, 0], [2.36, .10], [2.30, .13], [0, .13]], 40); g.set('paint', [.97, .95, .92]); const N6 = 6, RP = 1.92; for (let i = 0; i < N6; i++) { const a = (i + .5) / N6 * TAU, x = Math.sin(a) * RP, z = Math.cos(a) * RP; g.at(x, .13, z, 0, () => { g.lathe([[.17, 0], [.17, .16], [.10, .22], [.085, .3], [.075, 2.4], [.12, 2.48], [.12, 2.56], [0, 2.56]], 12); }); W.round(x, z, .16, 0, 3); const rib = []; for (let j = 0; j <= 9; j++) { const t = j / 9 * PI / 2; rib.push([Math.sin(a) * RP * Math.cos(t), 2.66 + 1.5 * Math.sin(t), Math.cos(a) * RP * Math.cos(t)]); } g.tube(rib, .045, 7); }
  for (const [r, y, th] of [[RP, 2.68, .07], [RP * .90, 3.31, .03], [RP * .60, 3.86, .03]]) { const c = []; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; c.push([Math.sin(a) * r, y, Math.cos(a) * r]); } g.tube(c, th, 6, true); } g.set('brass', COL.brass); g.at(0, 4.14, 0, 0, () => { g.lathe([[.16, 0], [.2, .08], [.07, .16], [.05, .3], [0, .34]], 14); g.push(T(0, .56, 0)); star(g, .30, .08, 8); g.pop(); });
  W.leaf(() => { for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; for (let j = 0; j < 16; j++) { const t = j / 16 * PI / 2 * .92, q = R.r(.3, .46), o = [Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t)], p = [o[0] * RP + R.r(-.1, .1), 2.66 + 1.5 * o[1] + .04, o[2] * RP + R.r(-.1, .1)], x = norm([Math.cos(a), 0, -Math.sin(a)]), y = norm([-Math.sin(a) * Math.sin(t), Math.cos(t), -Math.cos(a) * Math.sin(t)]); card(g, [p[0] - y[0] * q / 2, p[1] - y[1] * q / 2, p[2] - y[2] * q / 2], x, y, q, q, norm([o[0], o[1] + .3, o[2]]), j % 2 ? LF.rose : LF.petal, 1, BANDS[(i + j) % 6], 14); } } for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, q = R.r(.28, .4); card(g, [Math.sin(a) * (RP + .08), 2.66 - q / 2, Math.cos(a) * (RP + .08)], [Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], q, q, norm([Math.sin(a), .3, Math.cos(a)]), i % 3 ? LF.petal : LF.rose, 1, BANDS[i % 6], 14); } });
  g.pop(); W.light(BELL[0], 3.4, BELL[1], 9, [13, 9, 4.8]); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { W.put('rose', BELL[0] + a * 3.9, 0, BELL[1] + b * 3.9, a, .95); }
  for (const [x, z, r] of [[BELL[0] - 3.85, BELL[1] - 1.9, PI / 2], [BELL[0] + 3.85, BELL[1] + 1.9, -PI / 2]]) W.put('bench', x, 0, z, r);
  // 花の台：9か所の行き止まり
  W.use('mazestand', 60); SPOTS.forEach((_, i) => { const [x, z, a] = spotAt(i); g.push(chain(T(x, 0, z), RY(a))); g.set('timber', [.6, .45, .32]); g.lathe([[.42, 0], [.42, .2], [.36, .2], [.36, .14]], 14); g.set('soil'); g.lathe([[.37, .15], [0, .19]], 14); g.set('hedge', [.72, .95, .5]); g.tube([[0, .12, 0], [.03, .9, -.02], [0, 1.6, -.05], [0, 2.08, -.02]], .045, 7); for (const s of [-1, 1]) { g.push(chain(T(0, .55 + (s > 0 ? .2 : 0), 0), RZ(-s * 1.0), S(.09, .30, .035), T(0, 1, 0))); g.sphere(1, 8, 6); g.pop(); } W.round(0, 0, .40, 0, 2.2); W.light(0, 2.3, .9, 4.6, [4.6, 3.2, 2.1]); g.pop(); });
  // 動く物：花5つ、つぼみ4つ、鐘、ちょうちょ、花びら
  BLOOM.forEach(([, f], i) => W.proto('mfl' + i, .8, 160, [{ op: f }])); W.proto('mbud', .5, 120, [{ op: q => { q.set('hedge', [.66, .92, .46]); q.push(S(.17, .28, .17)); q.sphere(1, 10, 7); q.pop(); q.set('canvas', [.98, .72, .80]); q.at(0, .19, 0, 0, () => q.sphere(.085, 9, 6, 0, 1.4)); } }]);
  W.proto('mbell', .8, 200, [{ op: q => { q.set('brass', COL.brass); q.lathe([[.40, -.62], [.43, -.60], [.41, -.55], [.33, -.36], [.27, -.12], [.20, .0], [.06, .06], [.05, .16], [0, .17]], 24); q.lathe([[.18, .0], [.26, -.12], [.32, -.36], [.39, -.60]].reverse(), 24); q.set('iron', COL.iron); q.rod([0, -.1, 0], [0, -.66, 0], .02, 6); q.at(0, -.70, 0, 0, () => q.sphere(.075, 9, 6)); } }], -.3);
  W.proto('mwing', .3, 90, [{ op: q => { for (const [c, k1, y] of [[[.98, .66, .2], 1, 0], [[1, .9, .5], .62, .006]]) { q.set('glow', c, 70); const v = [[.01, y, -.02], [.13 * k1 + .02, y, -.15 * k1], [.22 * k1 + .02, y, -.11 * k1], [.21 * k1 + .02, y, .0], [.03, y, .02]], u = [[.01, y, .0], [.17 * k1 + .02, y, .02], [.16 * k1 + .02, y, .12 * k1], [.08, y, .15 * k1], [.01, y, .05]]; for (const L of [v, u]) for (let i = 1; i < 4; i++) { q.tri3(L[0], L[i + 1], L[i]); q.tri3(L[0], L[i], L[i + 1]); } } q.set('timber', [.3, .2, .16]); q.rod([0, 0, -.09], [0, 0, .09], .014, 5); } }]);
  W.proto('mpetal', .15, 70, [{ op: q => { q.set('canvas', [1, 1, 1]); q.push(S(.055, .012, .085)); q.sphere(1, 7, 5); q.pop(); } }]);
  const M = W.maze = { pick: SPOTS.map((_, i) => i), at: [], ring: -99, fly: null, seen: 0, puff: null }, away = T(0, -40, 0), base = (i, y) => { const [x, z, a] = spotAt(i); return chain(T(x, y, z), RY(a)); };
  BLOOM.forEach((_, i) => W.addDyn('mfl' + i, t => { const a = M.at[i] === undefined ? 99 : t - M.at[i], e = a < 0 ? 0 : Math.exp(-2.6 * a), z = 1 + .45 * e * Math.sin(a * 11), sp = a < 1.5 ? TAU * 2 * (1 - Math.pow(1 - clamp(a / 1.5), 3)) : 0; return chain(base(M.pick[i], 2.28 + .5 * e * Math.sin(Math.min(PI, a * 3))), RY(sp + .10 * Math.sin(t * .9 + i)), RZ(.05 * Math.sin(t * 1.3 + i * 2)), S(z)); }, { id: 0 }));
  for (let i = 0; i < 4; i++) W.addDyn('mbud', t => chain(base(M.pick[5 + i], 2.12), RZ(.06 * Math.sin(t * 1.1 + i)), S(1)), { id: 0 });
  W.addDyn('mbell', t => { const a = t - M.ring; return chain(T(BELL[0], 3.22, BELL[1]), RX(a > 0 && a < 9 ? .62 * Math.sin(a * 5.2) * Math.exp(-a * .42) : .02 * Math.sin(t))); }, { id: 0 });
  // 道案内のちょうちょと、まわりを飛ぶ3びき
  for (let i = 0; i < 4; i++) { const pos = t => { if (!i) return M.fly; const a = t * .22 + i * 2.1; return [mix(X0 + 5, X1 - 5, .5 + .46 * Math.sin(a * .7 + i)), H + .55 + .28 * Math.sin(t * 1.3 + i), mix(Z1 + 3, Z0 - 3, .5 + .44 * Math.sin(a + i * 1.7)), a * 1.3 + Math.sin(t * .4 + i)]; }; for (const s of [-1, 1]) W.addDyn('mwing', t => { const p = pos(t); return p ? chain(T(p[0], p[1], p[2]), RY(p[3]), RZ(s * (.35 + .75 * Math.sin(t * (i ? 13 : 15) + i))), S((i ? 1 : 1.9) * s, i ? 1 : 1.9, i ? 1 : 1.9)) : away; }, { id: 0, tint: i ? [[1, 1, 1], [.7, .85, 1], [1, .75, .85], [.85, 1, .8]][i] : [1, 1, 1] }); }
  for (let i = 0; i < 22; i++) { const a = i * 2.4, q = R.r(1.2, 2.6), up = R.r(2.2, 4.2), sp = R.r(3, 8); W.addDyn('mpetal', t => { const b = M.puff; if (!b) return away; const s = t - b.t; if (s < 0 || s > 3.2) return away; const d = (1 - Math.exp(-1.6 * s)) / 1.6 * b.k; return chain(T(b.p[0] + Math.sin(a) * q * d, Math.max(.04, b.p[1] + up * d - .85 * s * s), b.p[2] + Math.cos(a) * q * d), RY(a + s * sp), RX(s * sp * .7), S(clamp((3.2 - s) * 2))); }, { id: 0, tint: TINT[i % 6] }); }
  W.rides.push({ id: 'maze', n: '花の迷路', x: GO[0], y: 0, z: GO[2], r: 0 }); W.probes.push([BELL[0], 2.4, BELL[1]]);
}

// 霧嶺トロッコの線形：通り道・傾き・速さ。形だけを決める計算で、描画には触れない（造形は coaster.js）
import { PI, TAU, Curve, norm, cross, sub, add, mul, dot, len, clamp, mix, smooth } from './math.js';
const D = PI / 180, G = 9.8;

// 通り道の点を順に並べる。[x, y, z, なめらかにする強さ]。
//  mark('tun', 名前) 〜 mark('tun') が坑道、mark('lift', 速さ) 〜 mark('lift') が巻き上げ、mark('loop', 1) 〜 が1回転。始まりは次に置く点、終わりは前に置いた点
function layout() {
  const P = [], M = []; let k = 1; const p = (...a) => { for (const q of a) P.push([q[0], q[1], q[2], q[3] === undefined ? k : q[3]]); }, mark = (t, v) => M.push([P.length - (v ? 0 : 1), t, v]);
  // 円弧。角度は度で、0 が東、90 が南、180 が西、270 が北
  const arc = (cx, cz, r, a0, a1, y0, y1, n = Math.max(2, Math.round(Math.abs(a1 - a0) / 15))) => { for (let i = 0; i <= n; i++) { const t = i / n, a = mix(a0, a1, t) * D; p([cx + Math.cos(a) * r, mix(y0, y1, t), cz + Math.sin(a) * r]); } };
  // 縦の1回転。h: 進む向き（水平）、Rb・Rt: 下と上の丸みの半径、s: 横へずれる長さ
  const loop = (x, y, z, hx, hz, Rb, Rt, s) => { const n = 36; k = .16; let u = 0, v = 0; for (let i = 0; i <= n; i++) { const a = i / n * TAU, w = s * smooth(0, 1, i / n); p([x + hx * u - hz * w, y + v, z + hz * u + hx * w]); const b = (i + .5) / n * TAU, R = mix(Rb, Rt, (1 - Math.cos(b)) / 2), e = R * TAU / n; u += Math.cos(b) * e; v += Math.sin(b) * e; } k = 1; };

  // 乗り場を北へ出て、左へまわる
  p([-80, 2.6, -106], [-80, 2.6, -111], [-80, 2.6, -116], [-80, 2.7, -122], [-80, 2.9, -127]); arc(-98, -130, 18, -10, -100, 3.4, 6.2);
  // 坑道1：巻き上げ機で登りながら、星の結晶の空洞を抜ける
  p([-110, 6.5, -145.4]); mark('lift', 3.6); p([-118, 6.9, -141.2]); mark('tun', 'lift'); p([-125, 8.2, -136.8], [-131.5, 10.4, -132.4], [-138, 13, -128.4], [-144, 15.4, -125.4]); arc(-141, -105, 20, 246, 230, 17.6, 19.8, 2); mark('tun'); arc(-141, -105, 20, 216, 180, 22, 27.4);
  // 西の峰のいただきから、岩山の根もとの穴へ落ち、湖のほうへ抜ける
  p([-161, 30, -101]); mark('lift'); p([-161, 31, -97], [-161, 29.6, -92.6], [-161, 25, -88.4], [-161, 18.6, -84.4]); mark('tun', 'drop'); p([-161, 12.2, -80], [-161, 7.2, -74.4], [-161, 4.4, -68], [-161, 3.4, -61.6]); mark('tun');
  // 湖畔：左へ大きくまわり、1回転して、東の端で折り返す
  arc(-141, -56, 20, 178, 96, 3.3, 3.4); p([-136, 3.3, -36.2]); mark('loop', 1); loop(-130, 3.3, -36.2, 1, 0, 11.6, 5.4, -5); mark('loop'); p([-113, 3.6, -41.2], [-107, 4.2, -41.4]);
  arc(-107, -53.6, 12.2, 82, -92, 4.4, 6.6);
  p([-120, 8.6, -65.2], [-132, 11, -64.4], [-144, 11.8, -63], [-154, 11.8, -61.4], [-162, 11.7, -60.4]);
  // 南西のらせん。岩の根もとを抜けながら、1周と4分の1
  p([-172, 11.5, -60]); arc(-184, -75, 15, 84, 268, 11.4, 8.8); mark('tun', 'spiral'); arc(-184, -75, 15, 285, 345, 8.6, 7.9); mark('tun'); arc(-184, -75, 15, 360, 530, 7.6, 5);
  // 西がわを北へ。こぶを越えて、2つめの巻き上げへ
  p([-198.8, 5.2, -84], [-198.4, 6.6, -94], [-198, 9.6, -104], [-197.6, 9.6, -112], [-197, 6.6, -122], [-195.6, 5.4, -132]); mark('lift', 4); p([-192, 6.6, -144]); arc(-169, -158, 24, 162, 262, 8.6, 20.4);
  p([-158, 23.2, -182.2], [-147, 25, -182.4]); mark('lift'); p([-138.4, 25.2, -182.2], [-131, 22.4, -181.9]);
  // 北のらせん。2周と4分の1
  arc(-118, -168, 13.4, 262, 1082, 18.8, 6.4);
  // 乗り場の横を通り、東の崖から坑道へ
  p([-104.2, 8.4, -158.5], [-103.5, 11, -150.5], [-101.8, 12, -142], [-99, 11.5, -131], [-96.8, 10.9, -121]); arc(-108.6, -112, 12, 2, 86, 10.6, 10.4);
  mark('tun', 'east'); p([-113, 10.5, -100], [-120, 11, -100.6], [-129, 11.8, -103.4], [-138, 12.4, -107.4], [-148, 12.6, -112.4], [-156, 12.4, -116.6]); mark('tun');
  // 北西の草地で折り返し、北の崖から最後の坑道へ
  p([-166.4, 11.7, -122.6]); arc(-165.4, -143, 14.4, 152, 356, 11, 8, 11); mark('tun', 'fall'); p([-150.8, 7.6, -139], [-150, 7.1, -131], [-147, 6.5, -122.4], [-141, 6.1, -113.6], [-133, 6.1, -105.6], [-124, 6.3, -98], [-115, 6.7, -91], [-109.5, 6.9, -87.2]); mark('tun');
  // 滝を突き破り、池の上をまわって乗り場へ
  p([-102, 6.8, -82.9]); arc(-96, -94.6, 13, 80, -2, 6.6, 4.4, 6); p([-81.8, 3.6, -98.4], [-80.4, 2.9, -102.4]); return { P, M };
}

// 閉じた折れ線を、同じ間隔の点に並べ直す。V は点ごとに引き継ぐ値
function even(Q, V, step) { const n = Q.length, S = [0]; for (let i = 1; i <= n; i++) S.push(S[i - 1] + len(sub(Q[i % n], Q[i - 1]))); const L = S[n], m = Math.round(L / step), P = [], W = []; let j = 0; for (let i = 0; i < m; i++) { const d = i / m * L; while (S[j + 1] < d) j++; const t = (d - S[j]) / (S[j + 1] - S[j] || 1), a = Q[j], b = Q[(j + 1) % n]; P.push([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]); W.push(mix(V[j], V[(j + 1) % n], t)); } return [P, W, S, L]; }

let memo = null;
export function course() {
  if (memo) return memo; const { P, M } = layout(), c0 = new Curve(P.map(p => p.slice(0, 3)), true, 8), K = []; for (let i = 0; i < P.length; i++) for (let j = 0; j < 8; j++) K.push(mix(P[i][3], P[(i + 1) % P.length][3], j / 8));
  // 1m おきの点にして、曲がり方が急に変わる所をならす
  let [Q, V] = even(c0.p.slice(0, -1), K, 1); for (let r = 0; r < 26; r++) { const n = Q.length, o = Q.map(q => q); for (let i = 0; i < n; i++) { const a = o[(i + n - 1) % n], b = o[(i + 1) % n], w = .5 * V[i]; Q[i] = [0, 1, 2].map(j => mix(o[i][j], (a[j] + b[j]) / 2, w)); } }
  const N0 = Q.length, tk = new Curve(Q, true, 2), L = tk.length;
  // 印の付いた点の、ならしたあとの道のり
  const at0 = i => { const q = P[i % P.length]; return q; }, order = []; { let from = 0; for (const [i, t, v] of M) { const q = at0(i); let b = 1e9, bi = from; for (let j = from; j < Math.min(N0, from + 420); j++) { const e = (Q[j][0] - q[0]) ** 2 + (Q[j][1] - q[1]) ** 2 + (Q[j][2] - q[2]) ** 2; if (e < b) { b = e; bi = j; } if (b < 9 && e > b + 60) break; } from = bi; order.push([i >= P.length ? L - 5 : bi / N0 * L, t, v]); } }
  const tuns = [], lifts = [], loops = []; for (const [d, t, v] of order) { const A = { tun: tuns, lift: lifts, loop: loops }[t]; if (v) A.push({ n: v, v, a: d, b: d }); else A[A.length - 1].b = d; }

  // 0.5m おきの位置・向き・曲がり・速さ・上向き
  const n = Math.round(L / .5), h = L / n, pos = [], tan = [], cur = []; for (let i = 0; i < n; i++) pos.push(tk.at(i * h)); const I = i => ((i % n) + n) % n; for (let i = 0; i < n; i++) tan.push(norm(sub(pos[I(i + 1)], pos[I(i - 1)]))); for (let i = 0; i < n; i++) cur.push(mul(sub(tan[I(i + 2)], tan[I(i - 2)]), 1 / (4 * h)));
  // 速さ：高さの差と、転がり・風の抵抗から。巻き上げでは決まった速さへ寄せ、乗り場の手まえでは、ちょうど止まるように落とす
  const STAT = 24, v = new Float32Array(n + 1), T1 = new Float32Array(n + 1); { let q = 0, t = 0; for (let i = 0; i <= n; i++) { const d = i * h, y = pos[I(i)][1]; v[i] = q; T1[i] = t; if (i === n) break; const dy = pos[I(i + 1)][1] - y, lf = lifts.find(l => d >= l.a && d < l.b); let e = q * q - 2 * G * dy - 2 * h * (.13 + .00062 * q * q); if (d < STAT) q = Math.min(4.4, Math.max(.7, q + .055)); else if (lf) q = q > lf.v + .2 ? Math.max(lf.v, Math.sqrt(Math.max(1, Math.min(e, q * q - .55)))) : Math.min(lf.v, q + .12); else q = Math.sqrt(Math.max(3.2 * 3.2, e)); q = Math.min(q, Math.sqrt(3.5 * Math.max(0, L - d - h)) + .3); t += h / Math.max((q + v[i]) / 2, .5); } }
  // 上向き：体が座席に押しつけられる向きへ傾ける。1回転の所では、自然に上下が逆になる
  let up = pos.map((_, i) => { const a = mul(cur[i], v[i] * v[i] * .86), f = [a[0], a[1] + G, a[2]], z = tan[i], q = sub(f, mul(z, dot(f, z))); return len(q) > 1.2 ? norm(q) : null; }); { let l = [0, 1, 0]; up = up.map(u => u || l).map(u => l = u); } // ほぼ無重力の所では、向きを変えない
  for (let r = 0; r < 60; r++) { const o = up; up = o.map((u, i) => norm(add(mul(u, 2), add(o[I(i - 1)], o[I(i + 1)])))); } up = up.map((u, i) => { const z = tan[i], flat = clamp((14 - i * h) / 10) + clamp((i * h - L + 6) / 5), w = norm([mix(u[0], 0, Math.min(1, flat)), mix(u[1], 1, Math.min(1, flat)), mix(u[2], 0, Math.min(1, flat))]); return norm(sub(w, mul(z, dot(w, z)))); });
  const fr = d => { d = ((d % L) + L) % L; const f = d / h, i = Math.floor(f) % n, t = f - Math.floor(f), j = I(i + 1), z = norm(add(mul(tan[i], 1 - t), mul(tan[j], t))), p = add(mul(pos[i], 1 - t), mul(pos[j], t)); let u = add(mul(up[i], 1 - t), mul(up[j], t)); const x = norm(cross(u, z)); u = cross(z, x); return { p, x, up: u, z }; };
  const run = T1[n], time = t => { let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (T1[m] <= t) a = m; else b = m; } return (a + clamp((t - T1[a]) / (T1[b] - T1[a] || 1))) * h; };
  const inTun = (d, e = 0) => { d = ((d % L) + L) % L; for (const t of tuns) if (d > t.a - e && d < t.b + e) return t; return null; };
  return memo = { P, tk, L, h, n, pos, tan, cur, up, v, T1, tuns, lifts, loops, fr, run, time, inTun, stat: STAT };
}

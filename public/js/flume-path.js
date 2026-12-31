// 丸太くだりの道すじ：水路の中心線、速さ、山のかたち。形だけを決める計算で、描画には触れない（造形は flume.js）
import { PI, TAU, Curve, norm, cross, sub, clamp, mix, smooth, noise3, fbm3 } from './math.js';
const { hypot, max, min, sqrt } = Math;
const D = PI / 180, G = 9.8;
export const Y0 = .45, TOP = 12.7, N = 5, DWELL = 9; // 低い所の水面と、山の上の水面の高さ。舟の数と、乗り場に着いている秒数
// 山の中の広間。水路がぐるりと半分まわる内側に、大きな切り株の舞台がある。r: 広さ、w: 西がわの広さ、h: 天井の高さ、st: 舞台の広さ、y: 壁が丸くなりはじめる高さ、fl: 底
export const HALL = { x: -51, z: -195, r: 7.3, h: 4.75, w: 4.9, y: 12.9, fl: 11.7, st: 3.72 };
export const BOX = [-99, -206, -34, -148]; // この中の木は、いちど片づける

const P = [], K = {}; { const p = (...a) => { for (const q of a) P.push(q); }, mark = n => { K[n] = P.length; };
  const arc = (cx, cz, r, a0, a1, y, n = Math.round(Math.abs(a1 - a0) / 18)) => { for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n) * D; p([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]); } }; // 角度は 0 が東、90 が南、180 が西、270 が北
  // 乗り場を西へ出て、林の沢を北へ
  p([-64, Y0, -155], [-68, Y0, -155]); mark('dock'); p([-73, Y0, -155], [-78, Y0, -155]); arc(-82, -161, 6, 90, 180, Y0);
  p([-87.4, Y0, -167], [-89.6, Y0, -173], [-94.6, Y0, -178], [-97, Y0, -184], [-95.7, Y0, -189.6]); arc(-88, -194, 6, 180, 270, Y0);
  // 巻き上げ
  mark('lift'); p([-86, Y0, -200], [-84, 1.0, -200], [-80, 3.2, -200], [-74, 6.5, -200], [-68, 9.8, -200], [-64.6, 11.7, -200], [-62.6, TOP - .1, -200]); mark('top'); p([-60.4, TOP, -200], [-56, TOP, -200]);
  // 山の中で折り返して、滝の上へ
  arc(-51, -195, 5, 270, 450, TOP); arc(-53, -185, 5, 270, 180, TOP); mark('fall'); p([-58, TOP - .1, -183.8], [-58, 11.5, -181.7], [-58, 9.2, -179.4], [-58, 6.6, -176.8], [-58, 4.0, -174.2], [-58, 1.7, -171.8], [-58, .62, -169.7]); mark('pool'); p([-58, Y0, -167], [-58, Y0, -163.5]); arc(-63, -160, 5, 0, 90, Y0);
}
const C = new Curve(P, true, 8); export const L = C.length, mark = n => C.s[K[n] * 8];
export const at = d => C.at(d);
// 丸太の舟は、前と後ろの2か所で水に乗る。滝の口では、ふっと前へ傾く
const H = 1.45;
export function pose(d) { const a = at(d - H), b = at(d + H), z = norm(sub(b, a)), x = norm(cross([0, 1, 0], z)); return { x, y: cross(z, x), z, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] }; }
export const DOCK = mark('dock') + 2.6, LIFT = [mark('lift') + 1.4, mark('top') + .6], TUN = [mark('top') + 3.4, mark('fall') + .2], FALL = [mark('fall') + 1.2, mark('pool') - .4];

// 広間に入って、出るまで
export const ROOM = [TUN[0] + 4.6, TUN[0] + 23.5];

// 進み方：乗り場から1周する道のりと時刻の表
const T = [0], S = [0], V = [0]; { let v = 0, d = 0, t = 0; const dt = .02; while (d < L - .02 && t < 400) { const q = (DOCK + d) % L, left = L - d, dy = at(q + .1)[1] - at(q)[1];
  if (q > FALL[0] && q < FALL[1]) v += G * -dy / .1 * .90 * dt; else { const run = q >= FALL[1] || q < DOCK, want = q > LIFT[0] - 2 && q < LIFT[1] ? 1.65 : q > TUN[0] && q < FALL[0] ? (q > TUN[1] - 4 ? 1.1 : q > ROOM[0] && q < ROOM[1] ? 1.15 : 1.75) : 1.85, a = run && v > 2.4 ? 11.5 * clamp(.2 + v / 9) : .9; v += clamp(want - v, -a * dt, a * dt); }
  if (left < 3) v = Math.min(v, Math.sqrt(2 * .62 * left) + .02); v = Math.max(v, .02); d += v * dt; t += dt; if (T.length * .1 <= t) { T.push(t); S.push(Math.min(d, L)); V.push(v); } } }
export const RUN = T[T.length - 1], PER = RUN + DWELL;
const look = (A, u) => { const i = clamp(u / .1, 0, A.length - 1.001), k = Math.floor(i); return mix(A[k], A[k + 1], i - k); };
const wrap = t => ((t % PER) + PER) % PER;
export const dist = t => { const u = wrap(t); return u < DWELL ? 0 : look(S, u - DWELL); }, speed = t => { const u = wrap(t); return u < DWELL ? 0 : look(V, u - DWELL); };
// 道のり d（水路の始まりから）に着くまでの、1周のなかの時刻
export const when = d => { const q = ((d - DOCK) % L + L) % L; let i = 0; while (i < S.length - 1 && S[i] < q) i++; return DWELL + i * .1; };

// ---- 山のかたち ----
const Q = []; for (let d = 0; d < L; d += .8) { const p = at(d); Q.push([p[0], p[1], p[2], d > TUN[0] && d < TUN[1] ? 1 : 0, (d > LIFT[1] - 5 && d < TUN[0]) || (d > TUN[1] - .5 && d < FALL[1] - 2.5) ? 1 : 0]); }
const inBore = []; for (let d = TUN[0] - 1.3; d <= TUN[1] + 1.3; d += .7) { const p = at(d); inBore.push([p[0], p[1] + 1.1, p[2]]); }
export const BR = 2.08; // 山の中の穴の半径
const hq = (x, z) => hypot((x - HALL.x) / (x < HALL.x ? HALL.w : HALL.r), (z - HALL.z) / HALL.r); // 1 で壁
export const hall = (x, y, z) => max((y > HALL.y ? hypot(hq(x, z), (y - HALL.y) / HALL.h) - 1 : hq(x, z) - 1) * HALL.h, HALL.fl - y);
export const bore = (x, y, z) => { let m = 1e9; for (const p of inBore) { const e = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2; if (e < m) m = e; } return min(sqrt(m) - BR, hall(x, y, z)); };
const pk = (x, z, px, pz, h, w, wz = w) => h * Math.pow(Math.max(0, 1 - Math.hypot((x - px) / w, (z - pz) / wz)), .82);
export function hill(x, z) {
  if (x < -86 || x > -34 || z < -206 || z > -164) return 0;
  let h = Math.max(pk(x, z, -52, -195, 20.5, 17, 13), pk(x, z, -63, -196, 17, 14, 12), pk(x, z, -49.6, -184.5, 16, 11), pk(x, z, -66.4, -185, 15.5, 11), pk(x, z, -70.5, -178.6, 6.5, 8.5), pk(x, z, -47, -175.5, 7.5, 9.5), pk(x, z, -73, -192, 9, 9));
  h += (fbm3(x * .11, 4, z * .11, 3) - .5) * 7 * smooth(0, 7, h) + (fbm3(x * .32, 8, z * .32, 2) - .5) * 2.2 * smooth(.3, 3, h);
  let up = -9, lo = 1e9; { const q = hq(x, z); if (q < 1.6) up = HALL.y + HALL.h * sqrt(max(0, 1 - q * q)) + 1.15 - max(0, q - 1) * 11; } for (const q of Q) { const d = Math.hypot(x - q[0], z - q[2]); if (d > 9) continue; if (q[3]) up = Math.max(up, q[1] + 4.1 - Math.max(0, d - 2.7) * 1.7); else { if (q[4]) up = Math.max(up, q[1] - .75 - Math.max(0, d - 1.5) * 1.55); lo = Math.min(lo, q[1] - .75 + Math.max(0, d - 1.45) * (q[1] > 1 ? 2.1 : 1.15)); } }
  h = Math.min(Math.max(h, up), lo); return h * smooth(-205.9, -203.2, z) * smooth(-34.4, -38.4, x) * smooth(-85.6, -81, x);
}

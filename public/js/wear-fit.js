// 体に合わせる：買った物を、姿ごとにどこへ、どの大きさで付けるか。形を調べて決め、決めにくい所は下の表で手直しする。長さは見本の px
import { HANG, tip } from './pop-wear.js';
import { PS } from './cast.js';
import { ARMS } from './acts.js';
import { PI, TAU, clamp, mix, smooth, norm } from './math.js';

// キャラクターの頭。c r: 帽子を脱いだ頭の中心と半径、b: 頭の骨、hat: 脱ぐ帽子の色番号、top: 脱いだあとを埋める丸い頭の色番号、
// at: 帽子をかぶる輪 [高さ, 横の半径, 奥の半径, 横のずれ, 奥のずれ, かたむき]、keep: カチューシャや花かんむりのときは脱がない、z: カチューシャを通す所（奥行き）、tidy: 帽子の中に入れる髪や耳がない（かたむけてのせる）、dome: 丸い頭を [うしろへかたむける角度, 広げる角度]、span: カチューシャを短くする割合、ring: 花かんむりの輪（なければ at）
const HEAD = {
  m01: { c: [0, 148, -3], r: [90, 97, 72], b: 2, hat: [5, 14, 0], top: 2, at: [213, 70, 58, 0, 0, 0], z: -2 },
  m02: { c: [0, 181, -2], r: [83, 58, 65], b: 2, hat: [0], at: [222, 46, 42, 0, 0, 0], z: 22 },
  m03: { c: [0, 160, 0], r: [84, 51, 68], b: 2, hat: [4, 13, 7, 12, 5], top: 1, dome: [.95, 1.7], at: [184, 74, 62, 0, -2, 0], z: -6 },
  m04: { c: [0, 190, 0], r: [58, 78, 40], b: 14, hat: [], at: [226, 31, 33, 0, 0, 0], z: 0, tip: 1, span: .5, ring: [238, 38, 38, 0, 0, 0] },
  m05: { c: [0, 109, 0], r: [106, 97, 91], b: 1, hat: [4, 3, 0], top: 1, at: [186, 50, 48, -50, -4, .46], z: 14, tidy: 1 },
  m06: { c: [0, 203, -2], r: [101, 85, 88], b: 2, hat: [6, 7], top: 3, dome: [.1, 1.5], at: [244, 88, 78, 0, -4, 0], z: -20, keep: 1 },
  m07: { c: [0, 164, 0], r: [79, 62, 68], b: 2, hat: [4, 5, 0], top: 1, at: [199, 65, 58, 0, 0, 0], z: -4 },
  m08: { c: [0, 190, -2], r: [78, 62, 68], b: 2, hat: [6, 0], top: 1, eye: [7], at: [222, 66, 58, 0, -4, 0], z: -4 },
  m09: { c: [0, 192, 0], r: [82, 69, 70], b: 2, hat: [4, 5, 6, 7], top: 1, dome: [1.05, 1.72], at: [222, 74, 64, 0, -2, 0], z: -4 },
  m10: { c: [0, 182, -2], r: [91, 68, 72], b: 2, hat: [2, 10, 0], top: 1, at: [218, 76, 62, 0, -2, 0], z: -4 },
  m11: { c: [0, 170, 0], r: [92, 57, 66], b: 2, hat: [4, 8, 6, 7, 0], top: 1, at: [206, 52, 48, 0, 2, 0], z: 20 },
  m12: { c: [0, 150, 0], r: [118, 104, 105], b: 2, hat: [4, 5], top: 1, at: [234, 68, 62, 0, 0, 0], z: 30, keep: 1 },
  m13: { c: [46, 120, 18], r: [58, 58, 50], b: 2, hat: [3, 0, 5], top: 1, at: [157, 48, 42, 46, 18, 0], z: 20 },
  m14: { c: [0, 189, -2], r: [81, 70, 68], b: 2, hat: [5, 6, 7, 0], top: 1, at: [231, 56, 50, 0, 0, 0], z: 14 },
  m15: { c: [-6, 157, 0], r: [102, 89, 85], b: 1, hat: [2, 5, 0], at: [203, 88, 74, -6, 0, 0], z: -6 },
  m16: { c: [0, 203, 0], r: [72, 65, 67], b: 2, hat: [0], at: [233, 62, 58, 0, -2, 0], z: 16, keep: 1 },
};
// 来園者の、脱ぐ帽子と髪かざり、はずすめがねの色番号
const HAT = { a01: [17], a02: [24], a03: [21, 22, 23], a08: [19], a12: [17, 18], a14: [17, 18], p01: [16, 17], p07: [17, 18, 19], p08: [16, 17, 18], p10: [19, 20], p13: [18], p15: [21], s01: [15, 16], s02: [16, 17, 18, 19, 20, 21], s04: [20, 21], s06: [22, 23, 24], s12: [23, 24], s13: [15, 16], s15: [21, 22, 23, 24, 25], s16: [18, 19, 20], k01: [17, 18, 19, 20, 21], k02: [21, 22, 23, 24, 25] };
const WIDE = { s07: 1 }, BUN = { a06: 1.25, s05: 1.25, p04: 1.3 }; // 髪の広がりが大きく、輪を髪の形に合わせる人と、おだんごなどを帽子の外に出す人
const EYE = { p03: [7], p09: [6], p12: [7], s07: [7], s11: [6], a08: [6], a10: [7] };

// ============ 形を調べる ============
// 三角形ごとの頂点（px）と、いちばん効いている骨、色番号
function read(F) { const m = F.lod[0], P = new Int16Array(m.vb), U = new Uint8Array(m.vb); return { I: m.ib, n: m.n, p: i => [P[i * 6] / PS, P[i * 6 + 1] / PS, P[i * 6 + 2] / PS], b: i => U[i * 12 + 11] > 15 ? U[i * 12 + 10] >> 4 : U[i * 12 + 10] & 15, c: i => P[i * 6 + 3] & 63 }; }
// 平面（軸 ax が at の所）で切った切り口の点。ok(骨, 色番号) に合う所だけ
function slice(M, ax, at, ok) { const Q = []; for (let k = 0; k < M.n; k += 3) { const t = [M.I[k], M.I[k + 1], M.I[k + 2]]; if (!ok(M.b(t[0]), M.c(t[0]))) continue; const p = t.map(M.p); for (let i = 0; i < 3; i++) { const a = p[i], b = p[(i + 1) % 3]; if ((a[ax] < at) === (b[ax] < at)) continue; const s = (at - a[ax]) / (b[ax] - a[ax]); Q.push([0, 1, 2].map(c => mix(a[c], b[c], s))); } } return Q; }
// 切り口を、中心から見た向きごとの半径にする。u v: 向き 0 と 90° の軸、fb(a): 点のない向きの半径
function polar(Q, u, v, cu, cv, cap, fb, n = 48, soft = 3) {
  const R = new Float32Array(n); for (const q of Q) { const a = q[u] - cu, b = q[v] - cv, r = Math.hypot(a, b), i = Math.round((Math.atan2(b, a) + TAU) / TAU * n) % n; if (r < cap) R[i] = Math.max(R[i], r); } const E = R.slice(), g = Math.round(n / 9); for (let i = 0; i < n; i++) if (!R[i]) { let a = 1, b = 1; while (a < g && !E[(i + a) % n]) a++; while (b < g && !E[(i + n - b) % n]) b++; const u = E[(i + a) % n], v = E[(i + n - b) % n]; R[i] = u && v ? mix(v, u, b / (a + b)) : fb(i / n * TAU); }
  for (let t = 0; t < soft; t++) { const o = R.slice(); for (let i = 0; i < n; i++) R[i] = Math.max(o[i] * .985, (o[(i + 1) % n] + 2 * o[i] + o[(i + n - 1) % n]) / 4); } return a => { const x = ((a / TAU * n) % n + n) % n, i = Math.floor(x); return mix(R[i % n], R[(i + 1) % n], x - i); };
}
// 体の前（s 1）か、うしろ（s -1）の起伏。上から当てた格子に、いちばん張り出した面の奥行きを入れる
const GC = 4, GW = 88, GH = 100;
function relief(M, ok, s) {
  const Z = new Float32Array(GW * GH).fill(-999), X = p => p[0] / GC + GW / 2, Y = p => p[1] / GC + 2, put = (x, y, z) => { const i = Math.round(x), j = Math.round(y); if (i >= 0 && j >= 0 && i < GW && j < GH && z > Z[j * GW + i]) Z[j * GW + i] = z; };
  for (let k = 0; k < M.n; k += 3) { const t = [M.I[k], M.I[k + 1], M.I[k + 2]]; if (!ok(M.b(t[0]), M.c(t[0]))) continue; const [a, b, c] = t.map(M.p), x0 = X(a), y0 = Y(a), x1 = X(b), y1 = Y(b), x2 = X(c), y2 = Y(c), d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); put(x0, y0, a[2] * s); put(x1, y1, b[2] * s); put(x2, y2, c[2] * s); if (Math.abs(d) < 1e-3) continue; for (let j = Math.max(0, Math.ceil(Math.min(y0, y1, y2))); j <= Math.min(GH - 1, Math.floor(Math.max(y0, y1, y2))); j++) for (let i = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); i <= Math.min(GW - 1, Math.floor(Math.max(x0, x1, x2))); i++) { const v = ((i - x0) * (y2 - y0) - (x2 - x0) * (j - y0)) / d, w = ((x1 - x0) * (j - y0) - (i - x0) * (y1 - y0)) / d; if (v >= -.01 && w >= -.01 && v + w <= 1.01) put(i, j, s * (a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * w)); } }
  return (xa, xb, ya, yb, no = -999) => { let z = -999; for (let j = Math.max(0, Math.round(ya / GC + 2)); j <= Math.min(GH - 1, Math.round(yb / GC + 2)); j++) for (let i = Math.max(0, Math.round(xa / GC + GW / 2)); i <= Math.min(GW - 1, Math.round(xb / GC + GW / 2)); i++) z = Math.max(z, Z[j * GW + i]); return z < -900 ? no : z * s; };
}

// 姿 F に合わせた寸法（一度だけ計算する）
export function wearFit(F) {
  if (F.wf) return F.wf; const M = read(F), hum = F.hum, S = F.S, J = F.J, id = F.id, m = HEAD[id], j = (i, c) => J[i * 3 + c] / S, W = F.wf = { hum, S };
  // 目：黒い点の、左右それぞれのまん中
  const E = [[], []]; for (let i = 0; i < F.lod[0].nv; i++) { const c = M.c(i), o = c * 16; if (F.pal[o + 3] === 7 && F.pal[o] + F.pal[o + 1] + F.pal[o + 2] < .06 && (hum ? c === 2 : 1)) { const p = M.p(i); E[p[0] > (m ? m.c[0] : 0) ? 0 : 1].push(p); } } const mid = L => [0, 1, 2].map(c => { let a = 1e9, b = -1e9; for (const p of L) { a = Math.min(a, p[c]); b = Math.max(b, p[c]); } return (a + b) / 2; }), eL = mid(E[0]), eR = mid(E[1]), ex = (eL[0] - eR[0]) / 2, ey = (eL[1] + eR[1]) / 2, hs = ex / 8;
  let hair = -1; if (hum) { let y = -1; for (let i = 0; i < F.lod[0].nv; i++) if (M.b(i) === 2 && F.pal[M.c(i) * 16 + 3] === 11 && M.p(i)[1] > y) { y = M.p(i)[1]; hair = M.c(i); } } // いちばん上にある髪の色
  const hat = hum ? HAT[id] || [] : m.hat, eye = hum ? EYE[id] || [] : m.eye || [], bare = (b, c) => b === 2 && !hat.includes(c) && !eye.includes(c); W.hat = hat; W.eyeOff = eye; W.keep = !!(m && m.keep);
  // 頭：カチューシャが通る線（正面から見た輪）と、帽子をかぶる輪
  const H = W.head = hum ? { b: 2, c: [0, ey + 5 * hs, -5 * hs], r: [27 * hs, 30 * hs, 27 * hs], z: -5 * hs, k: 27 * hs, top: hat.length && hair >= 0 ? 32 + hair : -1, dome: id === 's15' ? [.34, 1.42] : [.34, 1.2], fill: [25, 25.5, 26].map(v => v * hs * (id === 's15' ? 1.09 : 1)) } : { b: m.b, c: m.c, r: m.r, z: m.z, k: 86, top: m.top === undefined ? -1 : 32 + m.top, dome: m.dome || [.30, 1.18] }; H.span = m && m.span || 1;
  if (m) H.k = { m04: 50, m13: 60, m05: 70 }[id] || 86; // 耳や飾りの大きさの目安（頭の半分の幅）
  { const e = (a, x, y) => 1 / Math.hypot(Math.sin(a) / x, Math.cos(a) / y), [cx, cy, cz] = H.c, dz = clamp((H.z - cz) / H.r[2], -.9, .9), q = Math.sqrt(1 - dz * dz), rx = H.r[0] * q, ry = H.r[1] * q; let rad = a => e(a, rx, ry); if (hum || m.tip) { const Q = slice(M, 2, H.z, hum ? bare : (b, c) => c === 1), f = polar(Q, 1, 0, cy, cx, hum ? (BUN[id] ? 31 : 41) * hs : 200, a => hum ? 0 : e(a, rx, ry), hum ? 48 : 96, hum ? 3 : 1); rad = a => Math.max(f(a), hum ? (hat.length ? e(a, 25 * hs, 25.5 * hs) : e(a, 21 * hs, 20 * hs)) : 0); } H.rad = rad; // a: 真上が 0、左（+x）が正
    H.band = (a, g = 0) => { a *= H.span; const r = rad(a) + g, d = .06, r1 = rad(a - d), r2 = rad(a + d), P = [Math.sin(a - d) * r1, Math.cos(a - d) * r1], Q = [Math.sin(a + d) * r2, Math.cos(a + d) * r2], n = norm([P[1] - Q[1], Q[0] - P[0], 0]); return { p: [cx + Math.sin(a) * r, cy + Math.cos(a) * r, H.z], n }; }; }
  if (hum) { const y = ey + 13 * hs, f = polar(slice(M, 1, y, bare), 2, 0, -4.5 * hs, 0, (WIDE[id] ? 60 : 36) * hs, () => 25 * hs, 36, 4); let a = 0, b = 0; for (let i = 0; i < 6; i++) { a += f(PI / 2 + (i - 2.5) * .2) + f(-PI / 2 + (i - 2.5) * .2); b += f((i - 2.5) * .2) + f(PI + (i - 2.5) * .2); } const w = 30; H.at = [y, clamp(a / 12, 24 * hs, w * hs) + .8 * hs, clamp(b / 12, 25 * hs, w * hs) + .8 * hs, 0, -4.5 * hs, 0]; if (WIDE[id]) { const u = f(0), v = f(PI), l = f(PI / 2), r = f(-PI / 2); H.at = [y, (l + r) / 2, (u + v) / 2, (l - r) / 2, -4.5 * hs + (u - v) / 2, 0]; } H.crown = [ey + 21 * hs, 20 * hs, 20.5 * hs, 0, -5 * hs, -.05]; H.lid = ey + 27 * hs; H.dip = 3 * hs; } else { const [y, rx, rz, x, z, t] = m.at, k = m.tip ? 1.15 : .84, q = clamp((rx * k) / m.r[0], 0, .95); H.at = m.at; H.crown = m.tidy || m.tip ? [y + (m.tip ? 2 : 0), rx * k, rz * k, x, z, t] : [Math.max(y, m.c[1] + m.r[1] * Math.sqrt(1 - q * q) - 3), rx * k, rz * k, x, z, 0]; H.lid = 0; } H.ring = m && m.ring || H.at; H.out = hum ? BUN[id] || 1.55 : 1.3; H.tidy = !!(m && m.tidy);
  // 目もと：左右のレンズの中心と、顔の丸みに沿った向き
  const face = relief(M, (b, c) => b < 3 && !hat.includes(c) && !eye.includes(c) && (!hum || c === 0 || c === 5 || c === 6), 1); { const R = hum ? 7.9 * hs : 27, k = hum ? .16 : .5; W.eyes = { r: R, L: [eL, eR].map((p, i) => { const d = i ? -1 : 1, z = face(p[0] - R * .5, p[0] + R * .5, p[1] - R * .5, p[1] + R * .5, p[2]); return { p: [p[0], p[1], Math.max(z, p[2]) + (hum ? 1.6 * hs : 3)], a: d * k * clamp((p[0] - H.c[0]) * d / (hum ? 10 * hs : 40), .6, 1.5) }; }), hs: hum ? hs : 3.4, y: ey, b: id === 'm04' || id === 'm05' || id === 'm15' ? 1 : 2, side: H.r[0] * (hum ? .86 : .98), back: H.c[2] }; }
  // 体：前とうしろの起伏、首まわりの輪
  const prop = hum ? -1 : ARMS[id].prop, body = (b, c) => (b < 2 || (b > 6 && b < 13 && b !== prop)) && !(b === 2), back = (b, c) => b < 2 || (id === 'm12' && b === 2) || (hum && (b === 7 || b === 10 || b === 8 || b === 11)) || (!hum && b > 6 && b < 13 && b !== prop && id !== 'm12'), h = hum ? {} : HANG[id]; W.front = relief(M, (b, c) => body(b, c) || (id === 'm13' && b < 7), 1); W.rear = relief(M, back, -1);
  const ny = hum ? j(2, 1) - 6 : h.ny, nx = h.x || 0; let z0 = 0; { const Q = slice(M, 1, ny, hum ? (b, c) => b === 1 || (b === 2 && c === 0) : body); let a = 1e9, b = -1e9; for (const q of Q) if (Math.abs(q[0] - nx) < 30) { a = Math.min(a, q[2]); b = Math.max(b, q[2]); } z0 = b > a ? (a + b) / 2 : 0; const cap = hum ? 20 * hs : 96, f = polar(Q, 2, 0, z0, nx, cap, () => hum ? 11 * hs : 62, 36, 3); W.neck = { y: ny, x: nx, z: z0, r: f, t: hum ? 5.6 * hs : 12.5, k: hum ? 27 * hs : 86 }; }
  // 肩とうしろ：背中に付ける所
  const sh = hum ? j(3, 1) : ny - 16, sw = hum ? j(3, 0) + 9 * hs : Math.max(62, j(3, 0) + 14), by = hum ? mix(j(0, 1), sh, .64) : { m05: 118, m13: 150, m08: 96, m12: 150, m15: 104, m04: 128 }[id] || 100, bx = id === 'm13' ? -30 : 0; W.back = { x: bx, y: by, z: W.rear(bx - 12, bx + 12, by - 14, by + 14, -20), sh, sw, k: hum ? (F.kid ? 40 : 56) : 86, end: hum ? mix(j(8, 1), j(7, 1), .28) : { m04: 46, m05: 26, m12: 62 }[id] || 22 };
  // 手：空いているほうの手先（骨の番号と、見本の姿勢での位置）
  const d = hum ? (F.hr && !F.hl ? 1 : -1) : ARMS[id].free, [hb, x, y, z] = tip(F, d); W.hand = { d, b: hb, p: [x / S, y / S, z / S], k: hum ? F.kid ? .84 : 1 : 1.3 }; // k: 持つ物の大きさ
  // ぬいぐるみを乗せる肩。肩のないキャラクターは、頭の横
  W.pal = hum ? { b: 1, p: [-d * -1 * (j(3, 0) + 1.5 * hs) * 1, j(3, 1) + 9.5 * hs, -1], s: F.kid ? .15 : .175, a: 0 } : { b: H.b, p: null, s: .27 };
  if (!hum) { const a = d * -.62, q = H.band(a, -4); W.pal.p = [q.p[0], q.p[1], H.c[2] + 6]; W.pal.a = a * .5; } else W.pal.p[0] = -d * (j(3, 0) + 1.5 * hs); // 手に持つ物と反対の肩
  return W;
}

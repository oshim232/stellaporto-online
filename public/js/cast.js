// 人形の形を読む：cast/figures.json は1行1体で、骨の位置・色の表と、詰めた頂点と三角形（g）を持つ
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], CO = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
// 符号長 → 引き表（下位 m ビットで引くと、記号<<4 | 長さ）
function table(len) { let m = 1; for (const l of len) if (l > m) m = l; const cnt = new Uint16Array(17), nx = new Uint16Array(17), T = new Uint16Array(1 << m); for (const l of len) if (l) cnt[l]++; let c = 0; for (let i = 1; i <= m; i++) { c = (c + cnt[i - 1]) << 1; nx[i] = c; } for (let s = 0; s < len.length; s++) { const l = len[s]; if (!l) continue; let k = nx[l]++, r = 0; for (let i = 0; i < l; i++) { r = r << 1 | k & 1; k >>= 1; } for (; r < 1 << m; r += 1 << l) T[r] = s << 4 | l; } T.m = (1 << m) - 1; return T; }
// 生の deflate を伸長する（古いブラウザでも動くよう自前で持つ）
export function inflate(S, size) {
  const O = new Uint8Array(size); let p = 0, o = 0, b = 0, n = 0, last = 0; const bits = k => { while (n < k) { b |= S[p++] << n; n += 8; } const v = b & (1 << k) - 1; b >>>= k; n -= k; return v; }, sym = T => { while (n < 15 && p < S.length) { b |= S[p++] << n; n += 8; } const e = T[b & T.m], l = e & 15; b >>>= l; n -= l; return e >> 4; };
  while (!last) {
    last = bits(1); const ty = bits(2); if (ty === 0) { b >>>= n & 7; n -= n & 7; while (n >= 8) { p--; n -= 8; } b = n = 0; const L = S[p] | S[p + 1] << 8; p += 4; O.set(S.subarray(p, p + L), o); p += L; o += L; continue; }
    let A, D; if (ty === 1) { const l = new Uint8Array(288).fill(8); l.fill(9, 144, 256); l.fill(7, 256, 280); A = table(l); D = table(new Uint8Array(30).fill(5)); } else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Uint8Array(19); for (let i = 0; i < nc; i++) cl[CO[i]] = bits(3); const C = table(cl), l = new Uint8Array(nl + nd); for (let i = 0; i < nl + nd;) { const s = sym(C); if (s < 16) l[i++] = s; else { const r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7), v = s === 16 ? l[i - 1] : 0; l.fill(v, i, i + r); i += r; } } A = table(l.subarray(0, nl)); D = table(l.subarray(nl)); }
    for (; ;) { const s = sym(A); if (s < 256) { O[o++] = s; continue; } if (s === 256) break; const L = LB[s - 257] + bits(LE[s - 257]), d = sym(D), q = DB[d] + bits(DE[d]); if (q >= L) { O.copyWithin(o, o - q, o - q + L); o += L; } else for (let i = 0; i < L; i++, o++) O[o] = O[o - q]; }
  }
  return O;
}
const b64 = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a; };
export const PS = 6, NQ = 50; // 位置と向きの刻み（作る側と同じ値）
// 三角形は最近使った辺をたどって並んでいる。新しい頂点は辺の中点からの差、向きは面から求めた法線からの差で入っている
// 頂点 12 バイト: 位置 x y z、色番号+陰影*64（int16）、向き2・骨2つ・重み（uint8）
export function decode(f) {
  const raw = inflate(b64(f.g), f.n.reduce((a, b) => a + b, 0)), S = []; let q = 0; for (const n of f.n) { S.push(raw.subarray(q, q + n)); q += n; } const [CD, EX, XL, XH, YL, YH, ZL, ZH, NA, NB_, PL, AO, B0, B1, WT] = S, z8 = v => v >> 1 ^ -(v & 1); let ic = 0, ix = 0, iv = 0, il = 0; const out = [];
  for (let L = 0; L < 3; L++) {
    const nv = f.l[L * 2], nt = f.l[L * 2 + 1], vb = new ArrayBuffer(nv * 12), P = new Int16Array(vb), U = new Uint8Array(vb), I = new Uint16Array(nt * 3), pal = new Uint8Array(nv), ao = new Uint8Array(nv), b0 = new Uint8Array(nv); let hw = 0, ne = 0, nf = 0, k = 0; const ea = new Int32Array(nt * 3 + 8), eb = new Int32Array(nt * 3 + 8), vf = new Int32Array(nt * 3 + 8);
    const vert = (x, y, z, r) => { const i = iv++, h = hw++, o = h * 6; P[o] = x + z8(XL[i] | XH[i] << 8); P[o + 1] = y + z8(YL[i] | YH[i] << 8); P[o + 2] = z + z8(ZL[i] | ZH[i] << 8); pal[h] = z8(PL[i]) + (r < 0 ? 0 : pal[r]); ao[h] = z8(AO[i]) + (r < 0 ? 12 : ao[r]); b0[h] = z8(B0[i]) + (r < 0 ? 0 : b0[r]); P[o + 3] = pal[h] + ao[h] * 64; U[h * 12 + 10] = b0[h] | b0[h] + z8(B1[i]) << 4; U[h * 12 + 11] = WT[i]; return h; };
    for (let t = 0; t < nt; t++) {
      const c = CD[ic++], e = c & 15, v = c >> 4; if (e < 15) { const j = ne - 1 - e, a = ea[j], b = eb[j]; let n; if (v === 0) { const A = a * 6, B = b * 6; n = vert(P[A] + P[B] >> 1, P[A + 1] + P[B + 1] >> 1, P[A + 2] + P[B + 2] >> 1, b); vf[nf++] = n; } else if (v < 15) n = vf[nf - v]; else { n = hw - (EX[ix] | EX[ix + 1] << 8); ix += 2; vf[nf++] = n; } I[k++] = b; I[k++] = a; I[k++] = n; ea[ne] = a; eb[ne++] = n; ea[ne] = n; eb[ne++] = b; } else { const d = [0, 0, 0]; for (let j = 0; j < 3; j++) { const x = EX[ix] | EX[ix + 1] << 8; ix += 2; if (x) d[j] = hw - x; else { const r = j ? d[j - 1] : hw - 1; d[j] = r < 0 ? vert(0, 0, 0, -1) : vert(P[r * 6], P[r * 6 + 1], P[r * 6 + 2], r); } I[k++] = d[j]; vf[nf++] = d[j]; } for (let j = 0; j < 3; j++) { ea[ne] = d[j]; eb[ne++] = d[(j + 1) % 3]; } }
    }
    const N = new Float64Array(nv * 3); for (let i = 0; i < k; i += 3) { const a = I[i] * 6, b = I[i + 1] * 6, c = I[i + 2] * 6, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let j = 0; j < 3; j++) { const n = I[i + j] * 3; N[n] += x; N[n + 1] += y; N[n + 2] += z; } }
    for (let i = 0; i < nv; i++) { let x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], a = 0, b = 0; const s = Math.abs(x) + Math.abs(y) + Math.abs(z); if (s) { x /= s; y /= s; if (z < 0) { const X = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = X; } a = Math.floor(x * NQ + .5); b = Math.floor(y * NQ + .5); } U[i * 12 + 8] = a + z8(NA[il]) + 128; U[i * 12 + 9] = b + z8(NB_[il++]) + 128; }
    out.push({ vb, ib: I, nv, n: k });
  }
  return out;
}

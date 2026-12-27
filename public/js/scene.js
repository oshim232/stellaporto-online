// シーンの入れ物：静的チャンク、使い回す小物（インスタンス）、灯り、当たり判定
import { Geo, Buf, M } from './mesh.js';
import { ident, mmul, T, S, RY, RZ, clamp, mix, rng } from './math.js';
import { MID } from './materials.js';
import { gl } from './gl.js';

// 小物の当たり判定（半径・高さ、または箱）。置いた場所に自動で付ける
const RND = { bin: [.38, 1.6], flag: [.13, 4], barrel: [.38, .95], crate: [.5, .8], bollard: [.16, 1], cafe: [.93, 1.1], balloons: [.3, 2.2], urn: [.46, 1.35], lamp: [.23, 4], lamp2: [.23, 4], lampM: [.17, 4], rk0: [.95, .7], rk1: [.9, .7], rk2: [.9, .65], rk3: [.85, .65], shrub: [.6, .75], azalea: [.52, .65], hydra: [.64, .75], rose: [.56, .65], oak0: [.47, 5], oak1: [.47, 5], linden0: [.31, 5], linden1: [.31, 5], maple0: [.35, 5], maple1: [.35, 5], cherry0: [.4, 5], cherry1: [.4, 5], palm: [.38, 5], fir0: [3.4, 5], fir1: [4.2, 5] };
const BOX = { bench: [-.98, -.42, .98, .38, 1], planter: [-.66, -.66, .66, .66, 1] };
// 枝葉の張り（高さごとの半径）。軌道や建物とぶつからないかを調べるのに使う
export const CROWN = { oak0: [10, 3.1, 4, 2.7], oak1: [10.2, 4.6, 5.1, 2.6], linden0: [9.4, 3.1, 3.4, 2.6], linden1: [9, 2.9, 3.5, 2.9], maple0: [7.9, 4.3, 4.4, 2.2], maple1: [7.7, 4.7, 4.9, 2.2], cherry0: [8, 5.2, 5.4, 2.2], cherry1: [7.9, 5, 5.1, 2.2], fir0: [11, 3.6, 3.6, 0], fir1: [14, 4.5, 4.5, 0], palm: [10.8, .4, 2.9, 6] }; // 高さ・下の張り・上の張り・枝下の高さ
const BUSH = /^(shrub|azalea|hydra|rose)$/;
export class Scene {
  // 形は建物ごとに GPU へ送り、手もとの置き場は空にして使い回す（読み込み中のメモリーを増やさないため）
  constructor(q = {}) {
    this.scr = {}; this.nv = this.nx = 0; this.capV = q.vcap || 1.3e6; this.capI = q.icap || 2.9e6; this.skip = q.nodet ? 1 : 0; gl.bindVertexArray(null); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.capV * 36, gl.STATIC_DRAW); this.eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.capI * 4, gl.STATIC_DRAW);
    this.g = new Geo(); this.g.W = this; this.groups = []; this.protos = []; this.pm = {}; this.lights = []; this.blb = []; this.walls = []; this.floors = []; this.probes = []; this.waterY = -.55; this.chunksRaw = []; this.spots = []; this.plants = []; this.R = rng(7);
    this.use('base');
  }
  // 以後の造形をまとめるグループ（建物単位で視錐台カリング）。far: 細部を描く距離。mfar を入れると、建物の中のように、離れたら全体を描かない
  use(name, far = 85) { this.seal(); const G = { name, far, main: null, detail: null, glass: null, leaf: null, ground: null }; this.groups.push(G); this.cur = G; this.layer('main'); return this.g; }
  layer(k) { this.g.buf = this.scr[k] || (this.scr[k] = new Buf(4096)); this.lay = k; return this.g; }
  // いまのグループを GPU へ送って閉じる
  seal() { const G = this.cur; if (G) for (const k of ['main', 'detail', 'glass', 'leaf', 'ground']) if (this.scr[k]) { const o = this.send(this.scr[k]); if (o) G[k] = o; } }
  send(b) {
    if (!b.ni) { b.clear(); return null; } const vo = this.nv, io = this.nx, o = { first: io, count: b.ni, lo: b.lo, hi: b.hi }, a = b.i; if (vo) for (let i = 0; i < b.ni; i++) a[i] += vo; gl.bindVertexArray(null);
    if (vo + b.n > this.capV) { this.vb = this.wider(gl.ARRAY_BUFFER, this.vb, vo * 36, (this.capV = Math.ceil(Math.max(this.capV * 1.2, vo + b.n + 5e4))) * 36); } if (io + b.ni > this.capI) { this.eb = this.wider(gl.ELEMENT_ARRAY_BUFFER, this.eb, io * 4, (this.capI = Math.ceil(Math.max(this.capI * 1.2, io + b.ni + 1e5))) * 4); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, vo * 36, b.b, 0, b.n * 36); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.eb); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, io * 4, a, 0, b.ni); this.nv += b.n; this.nx += b.ni; b.clear(); return o;
  }
  wider(tg, old, used, size) { const b = gl.createBuffer(); gl.bindBuffer(tg, b); gl.bufferData(tg, size, gl.STATIC_DRAW); gl.bindBuffer(gl.COPY_READ_BUFFER, old); gl.copyBufferSubData(gl.COPY_READ_BUFFER, tg, 0, 0, used); gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.deleteBuffer(old); return b; }
  // 層を移して造形し、終わったら材質の設定ごと元へ戻す
  inLayer(k, f) { const g = this.g, p = this.lay, s = [g.mat, g.c, g.p1, g.p2, g.p3, g.uvs]; this.layer(k); f(g); this.layer(p); [g.mat, g.c, g.p1, g.p2, g.p3, g.uvs] = s; }
  detail(f) { if (!this.skip) this.inLayer('detail', f); }
  glass(f) { this.inLayer('glass', f); }
  leaf(f) { this.inLayer('leaf', f); }
  // 小物の原型。lods: [{d:切替距離, op:fn, leaf:fn, glass:fn}]
  proto(name, r, far, lods, cy = 0) { const st = this.g.buf, m = this.g.m; const P = { name, r, far, cy, inst: [], lods: lods.map(l => { const parts = []; for (const c of ['op', 'leaf', 'glass']) if (l[c]) { const b = this.scr.proto || (this.scr.proto = new Buf(4096)); this.g.buf = b; this.g.m = ident(); l[c](this.g); const q = this.send(b); if (q) parts.push({ cls: c, ...q }); } return { d: l.d || 1e9, parts }; }) }; this.g.buf = st; this.g.m = m; this.protos.push(P); this.pm[name] = P; return P; }
  // 配置。ローカル変換（ビルダーの現在行列）も考慮する
  put(name, x, y, z, ry = 0, s = 1, tint = [1, 1, 1]) {
    const it = this.putM(name, mmul(mmul(this.g.m, T(x, y, z)), s === 1 ? RY(ry) : mmul(RY(ry), S(s))), tint, s), c = RND[name], b = BOX[name]; let w = null; if (c) { this.round(x, z, c[0] * s, y, y + c[1] * s); w = this.walls[this.walls.length - 1]; } else if (b) this.g.at(x, y, z, ry, () => this.solid(b[0] * s, b[1] * s, b[2] * s, b[3] * s, 0, b[4] * s));
    if (CROWN[name] || BUSH.test(name)) { it.plant = { name, s, w, P: this.pm[name] }; if (w) w.plant = 1; this.plants.push(it); } return it;
  }
  // 目分量でばらまいた草木。あとで prune が、舗装・水面・建物に重なるものを外す
  scatter(...a) { const it = this.put(...a); if (it.plant) it.plant.rnd = 1; return it; }
  // 階段や台の下にもぐれないよう、上面のすぐ下までを壁にする。z0 側の高さ h0、z1 側の高さ h1、下の地面 base
  under(x0, x1, z0, z1, h0, h1 = h0, n = 1, base = 0) { for (let i = 0; i < n; i++) { const a = mix(z0, z1, i / n), b = mix(z0, z1, (i + 1) / n), h = mix(h0, h1, (i + .5) / n) - .12; if (h - base > .4) { this.solid(x0, Math.min(a, b), x1, Math.max(a, b), base - .5, h); this.walls[this.walls.length - 1].low = 1; } } }
  // 草木の整理：軌道・建物・舗装・水面にかかるものは、少し動かすか取り除く
  prune(kind) {
    const near2 = (P, x, z) => { let b = 1e9, y = 0; for (const p of P) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < b) { b = d; y = p[1]; } } return [Math.sqrt(b), y]; }; const line = (c, st) => { const o = []; for (let d = 0; d < c.length; d += st) o.push(c.at(d)); return o; }; const MR = this.track ? line(this.track, 1.5) : [], CT = []; if (this.course) for (let d = 0; d < this.course.L; d += 1.2) { const f = this.course.fr(d); CT.push([0, 1, 2].map(k => f.p[k] + f.up[k] * 1.05)); } // CT: コースターの車体のまん中が通る点
    // 高さ t での枝の張り。針葉樹は円すい、ほかは玉の形とみなす
    const spread = (C, s, t) => { t /= s; if (t > C[0]) return 0; if (C[3] < .5) return C[1] * (1 - Math.max(0, t) / C[0]) * s; const m = (C[0] + C[3]) / 2, h = (C[0] - C[3]) / 2, k = 1 - ((t - m) / h) ** 2; return k > 0 ? C[2] * Math.sqrt(k) * s + .2 : .4; };
    const own = new Set(this.plants.map(p => p.plant.w)), firs = this.plants.filter(p => p.plant.w && CROWN[p.plant.name] && CROWN[p.plant.name][3] < .5).map(p => p.plant.w);
    const big = this.walls.filter(w => !own.has(w) && w.y1 - w.y0 > 3 && w.y1 > 3.5 && w.y1 < 35 && !w.rock && !w.low && (w.hi[0] - w.lo[0]) * (w.hi[1] - w.lo[1]) > 4), cut = (w, x, z, r) => { if (x < w.lo[0] - r || x > w.hi[0] + r || z < w.lo[1] - r || z > w.hi[1] + r) return null; return push(w, x, z, r); };
    let gone = 0, moved = 0; const keep = []; for (const it of this.plants) {
      const q = it.plant, s = q.s, C = CROWN[q.name], y = it.d[7]; let x = it.d[3], z = it.d[11], ok = true; const x0 = x, z0 = z;
      const clash = () => { if (C) { const R = C[2] * s, top = y + C[0] * s; const [a] = near2(MR, x, z); if (a < 7 + R && a < R + 2.3 && top > 5.2) return 1; for (const p of CT) { const b = Math.hypot(p[0] - x, p[2] - z), t = p[1] - y; if (b < 9 && t > -1 && t < C[0] * s + 1.2 && b < Math.max(spread(C, s, t - 1.2), spread(C, s, t), spread(C, s, t + 1.2)) + 1.5) return 1; } } if (q.rnd) { const r = C ? (C[3] < .5 ? C[1] * s * .8 : .9) : .7 * s; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (kind(x + a * r, z + b * r)) return 2; } return 0; };
      if (C) for (let t = 0; t < 4; t++) { let hit = 0; for (const w of big) { if (w.y0 > y + C[0] * s) continue; const o = cut(w, x, z, (C[3] < .5 ? C[1] : C[2]) * s * .94); if (o) { x += o[0]; z += o[1]; hit = 1; } } if (!hit) break; if (t === 3) ok = false; } if (Math.hypot(x - x0, z - z0) > 5) ok = false;
      if (ok && q.rnd) for (const w of firs) if (w !== q.w && !w.dead && Math.hypot(x - w.c[0], z - w.c[1]) < w.r + .3 && Math.abs(w.y0 - y) < 6) { ok = false; break; } // 針葉樹の枝の中に別の木を立てない
      if (ok && clash()) ok = false; if (!C && ok) for (const w of big) if (cut(w, x, z, .5 * s)) { ok = false; break; }
      if (!ok) { gone++; q.P.inst.splice(q.P.inst.indexOf(it), 1); if (q.w) q.w.dead = 1; continue; } if (x !== x0 || z !== z0) { moved++; it.d[3] = it.x = x; it.d[11] = it.z = z; if (q.w) { const w = q.w; w.c = [x, z]; w.lo = [x - w.r, z - w.r]; w.hi = [x + w.r, z + w.r]; } } keep.push(it);
    }
    this.plants = keep; this.walls = this.walls.filter(w => !w.dead); return [gone, moved];
  }
  putM(name, m, tint = [1, 1, 1], s = 1) { const P = this.pm[name]; if (!P) throw new Error('proto ' + name); const d = new Float32Array([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], tint[0], tint[1], tint[2], 0]); const o = { d, x: m[12], y: m[13] + P.cy * s, z: m[14], r: P.r * s }; P.inst.push(o); return o; }
  // 動く物。fn(t) が行列を返す。id は残像防止用の識別番号（0:静止扱い）
  addDyn(name, fn, o = {}) { const id = o.id === undefined ? (this.nid = (this.nid || 1) + 1) : o.id; const P = this.pm[name]; if (!P) throw new Error('proto ' + name); const d = new Float32Array(16), t = o.tint || [1, 1, 1]; d[12] = t[0]; d[13] = t[1]; d[14] = t[2]; d[15] = id; const it = { d, x: 0, y: 0, z: 0, r: P.r }; P.dynamic = true; P.inst.push(it); this.dyn.push({ it, fn, id, own: o.id === undefined, cy: P.cy, m: null, pm: null }); return id; }
  world(x, y, z) { const m = this.g.m; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
  // 灯り。c は強さ込みの色。o.day: 昼も点灯、o.dir/o.cos: スポット
  light(x, y, z, r, c, o = {}) { const l = { p: this.world(x, y, z), r, c, ...o }; if (o.dir) { const m = this.g.m, d = o.dir; const v = [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]], n = Math.hypot(...v); l.dir = v.map(q => q / n); } this.lights.push(l); return l; }
  // 電球。kind: 0 常灯 1 またたき 2 流れる
  bulb(x, y, z, size, c, kind = 0, ph = 0, sp = 0) { const p = this.world(x, y, z); this.blb.push(p[0], p[1], p[2], size, c[0], c[1], c[2], c[3] === undefined ? 1 : c[3], 0, kind, ph, sp); }
  bulbs(P, step, size, c, kind = 0, sp = .5) { let k = 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (; k <= L; k += step) { const t = k / L; this.bulb(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), size, c, kind, (this.blb.length / 12 * .23) % 1, sp); } k -= L; } }
  // 当たり判定：向きつき直方体（ローカル座標で指定）。高さ y0..y1
  solid(x0, z0, x1, z1, y0 = 0, y1 = 6) { const m = this.g.m, a = this.world(x0, 0, z0), b = this.world(x1, 0, z0), c = this.world(x1, 0, z1), d = this.world(x0, 0, z1); const oy = m[13], s = Math.hypot(m[4], m[5], m[6]); const P = [a, b, c, d].map(p => [p[0], p[2]]); this.addWall(P, oy + y0 * s, oy + y1 * s); }
  addWall(P, y0, y1) { let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } if (A < 0) P = P.slice().reverse(); const xs = P.map(p => p[0]), zs = P.map(p => p[1]); this.walls.push({ P, y0, y1, lo: [Math.min(...xs), Math.min(...zs)], hi: [Math.max(...xs), Math.max(...zs)] }); }
  round(x, z, r, y0 = 0, y1 = 6) { const p = this.world(x, 0, z), s = Math.hypot(this.g.m[0], this.g.m[2]); r *= s; this.walls.push({ c: [p[0], p[2]], r, y0: p[1] + y0, y1: p[1] + y1, lo: [p[0] - r, p[2] - r], hi: [p[0] + r, p[2] + r] }); }
  // 歩ける床。四隅の高さ（階段・斜路は傾いた面として扱う） y: [x0z0, x1z0, x1z1, x0z1]
  floor(x0, z0, x1, z1, y) { const h = Array.isArray(y) ? y : [y, y, y, y]; const P = [this.world(x0, h[0], z0), this.world(x1, h[1], z0), this.world(x1, h[2], z1), this.world(x0, h[3], z1)]; const xs = P.map(p => p[0]), zs = P.map(p => p[2]); const e1 = [P[1][0] - P[0][0], P[1][2] - P[0][2]], e2 = [P[3][0] - P[0][0], P[3][2] - P[0][2]], det = e1[0] * e2[1] - e1[1] * e2[0]; this.floors.push({ P, e1, e2, det, lo: [Math.min(...xs), Math.min(...zs)], hi: [Math.max(...xs), Math.max(...zs)] }); }
  // GPU へ渡す形にまとめる
  finish() {
    this.seal(); this.scr = {}; this.g.buf = null; const chunks = [];
    for (const G of this.groups) for (const [k, cls] of [['main', 'op'], ['detail', 'op'], ['glass', 'glass'], ['leaf', 'leaf'], ['ground', 'ground']]) { const c = G[k]; if (c) { c.cls = cls; c.name = G.name + ':' + k; if (k === 'detail' || k === 'leaf') c.far = G.far; if (k === 'detail') c.det = 1; if (k === 'main' && G.mfar) c.far = G.mfar; if (k === 'glass') c.far = G.gfar || 260; if (G.water) c.water = true; chunks.push(c); } }
    // 当たり判定の格子
    const cell = 6, W = new Map(), key = (i, j) => i * 4096 + j; const ins = (o, t) => { for (let i = Math.floor(o.lo[0] / cell); i <= Math.floor(o.hi[0] / cell); i++) for (let j = Math.floor(o.lo[1] / cell); j <= Math.floor(o.hi[1] / cell); j++) { const k = key(i, j); let c = W.get(k); if (!c) W.set(k, c = { w: [], f: [] }); c[t].push(o); } }; this.walls.forEach(o => ins(o, 'w')); this.floors.forEach(o => ins(o, 'f')); this.grid = { cell, W, key };
    return { vb: this.vb, eb: this.eb, chunks, protos: this.protos, lights: this.lights, bulbs: new Float32Array(this.blb), probes: this.probes, movers: this.movers, waterY: this.waterY, tris: this.nx / 3, verts: this.nv };
  }
  near(x, z) { const g = this.grid; return g.W.get(g.key(Math.floor(x / g.cell), Math.floor(z / g.cell))); }
  // 足もとの高さ：今の高さ y から段差 step 以内で最も高い床
  groundAt(x, z, y, step = .55) { let h = this.base ? this.base(x, z) : 0, ok = h <= y + step ? h : -99; const c = this.near(x, z); if (c) for (const f of c.f) { const dx = x - f.P[0][0], dz = z - f.P[0][2], u = (dx * f.e2[1] - dz * f.e2[0]) / f.det, v = (f.e1[0] * dz - f.e1[1] * dx) / f.det; if (u < -.002 || u > 1.002 || v < -.002 || v > 1.002) continue; const q = f.P[0][1] + u * (f.P[1][1] - f.P[0][1]) + v * (f.P[3][1] - f.P[0][1]); if (q <= y + step && q > ok) ok = q; } return ok; }
  // 半径 r の円柱を壁から押し出す
  resolve(p, r, h = 1.7) { for (let it = 0; it < 3; it++) { let hit = false; const g = this.grid; const seen = new Set(); for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const c = g.W.get(g.key(Math.floor(p[0] / g.cell) + di, Math.floor(p[2] / g.cell) + dj)); if (!c) continue; for (const w of c.w) { if (seen.has(w)) continue; seen.add(w); if (p[1] + h < w.y0 || p[1] + .42 > w.y1) continue; if (p[0] < w.lo[0] - r || p[0] > w.hi[0] + r || p[2] < w.lo[1] - r || p[2] > w.hi[1] + r) continue; const o = push(w, p[0], p[2], r); if (o) { p[0] += o[0]; p[2] += o[1]; hit = true; } } } if (!hit) break; } return p; }
  // 人が立てる場所か：半径 r の体が壁に触れず、足もとの高さが y とそろい、水の上でもない
  free(x, z, y, r) { const g = this.grid, c = g.cell, i1 = Math.floor((x + r) / c), j1 = Math.floor((z + r) / c); for (let i = Math.floor((x - r) / c); i <= i1; i++) for (let j = Math.floor((z - r) / c); j <= j1; j++) { const q = g.W.get(g.key(i, j)); if (q) for (const w of q.w) { if (w.y0 > y + 1.75 || w.y1 < y + .3) continue; if (x < w.lo[0] - r || x > w.hi[0] + r || z < w.lo[1] - r || z > w.hi[1] + r) continue; if (push(w, x, z, r)) return false; } } const h = this.groundAt(x, z, y, .6); return h > y - .6 && !(h < .1 && this.ground.isWater(x, z)); }
  blocked(x, y, z, r) { const c = this.near(x, z); if (c) for (const w of c.w) { if (y < w.y0 || y > w.y1) continue; if (x < w.lo[0] - r || x > w.hi[0] + r || z < w.lo[1] - r || z > w.hi[1] + r) continue; if (push(w, x, z, r)) return true; } return false; }
}
function push(w, x, z, r) {
  if (w.c) { const dx = x - w.c[0], dz = z - w.c[1], d = Math.hypot(dx, dz), R = w.r + r; if (d >= R) return null; if (d < 1e-4) return [R, 0]; return [dx / d * (R - d), dz / d * (R - d)]; }
  const P = w.P, n = P.length; let best = -1e9, bn = null, outside = false, near = null, nd = 1e9;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1e-6, nx = ez / l, nz = -ex / l, d = (x - a[0]) * nx + (z - a[1]) * nz; if (d > r) return null; if (d > best) { best = d; bn = [nx, nz]; } if (d > 0) outside = true; const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (l * l)), qx = a[0] + ex * t, qz = a[1] + ez * t, dd = Math.hypot(x - qx, z - qz); if (dd < nd) { nd = dd; near = [qx, qz]; } }
  if (outside) { if (nd >= r) return null; const dx = x - near[0], dz = z - near[1], d = nd || 1e-6; return [dx / d * (r - nd), dz / d * (r - nd)]; }
  return [bn[0] * (r - best), bn[1] * (r - best)];
}

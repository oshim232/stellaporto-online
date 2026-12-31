// 園全体の配置。原点は中央広場、+z が南（駅側）、-z が北（城側）
import { friendWalls } from './friends.js';
import { Scene } from './scene.js';
import { M, arc } from './mesh.js';
import { tex, gl, mipmap } from './gl.js';
import { MID, NM } from './materials.js';
import { Signs } from './signs.js';
import { backs } from './yatai-stand.js';
import { defineTrees, leafTexture } from './plants.js';
import { defineProps } from './props.js';
import { TAU, PI, rng, clamp, noise3, fbm3, mix } from './math.js';
import { buildStation, buildGate } from './w-entrance.js';
import { buildGalleria } from './w-galleria.js';
import { buildHub, buildCastle } from './w-castle.js';
import { buildLands, mountH, MT } from './w-lands.js';
import { buildFlume } from './flume.js';
import { hill } from './flume-path.js';
import { buildOrb } from './orb.js';
import { buildOuter } from './w-outer.js';
import { canalProtos } from './canal-props.js';
import { buildCanal, mapLine } from './w-canal.js';
import { buildVillStation } from './w-vstation.js';
import { FENCE, fenceD } from './w-fence.js';
import { popStands } from './pop-stand.js';
import { buildRoost } from './w-roost.js';
import { RUNS, BELL } from './w-maze.js';
import { buildParade } from './w-parade.js';
import { shopProtos, buildShops } from './w-shops.js';
import { gulls } from './fx.js';

export const AREA = { x0: -232, z0: -228, w: 464, d: 492 };
// 地面の塗り分け：setts 小舗石 / marble 大理石・paver 御影石 / herring 煉瓦 / agg 洗い出し / sky 白タイル / water 水面、dark・light は象嵌
export class Ground {
  constructor(s) { this.s = s; this.c = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.setTransform(s / AREA.w, 0, 0, s / AREA.d, -AREA.x0 * s / AREA.w, -AREA.z0 * s / AREA.d); return x; }); this.K = { setts: [0, '#f00'], marble: [0, '#0f0'], paver: [0, '#0f0'], herring: [0, '#00f'], agg: [1, '#f00'], sky: [1, '#0f0'], water: [1, '#00f'], grass: [0, '#000'], dark: [2, '#f00'], light: [2, '#0f0'] }; }
  fill(k, path) { const [i, col] = this.K[k]; if (i === 2) { const c = this.c[2]; c.fillStyle = col; c.beginPath(); path(c); c.fill('evenodd'); return; } for (const j of [0, 1]) { const c = this.c[j]; c.fillStyle = j === i ? col : '#000'; c.beginPath(); path(c); c.fill(); } }
  stroke(k, w, path) { const [i, col] = this.K[k]; const js = i === 2 ? [2] : [0, 1]; for (const j of js) { const c = this.c[j]; c.strokeStyle = j === i ? col : '#000'; c.lineWidth = w; c.lineCap = 'butt'; c.lineJoin = 'round'; c.beginPath(); path(c); c.stroke(); } }
  rect(k, x0, z0, x1, z1) { this.fill(k, c => c.rect(x0, z0, x1 - x0, z1 - z0)); }
  disc(k, x, z, r) { this.fill(k, c => c.arc(x, z, r, 0, TAU)); }
  poly(k, P) { this.fill(k, c => { P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); }); }
  path(k, w, P) { this.stroke(k, w, c => { c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) { const m = [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; c.quadraticCurveTo(P[i][0], P[i][1], ...(i === P.length - 2 ? P[i + 1] : m)); } if (P.length === 2) c.lineTo(P[1][0], P[1][1]); }); }
  // 境目を少しぼかし、細い帯に分けて GPU へ送る（全面の配列を持たない）
  textures() {
    const s = this.s, h = s >> 1, t = document.createElement('canvas'); t.width = t.height = s; const x = t.getContext('2d'); x.imageSmoothingQuality = 'high';
    for (const i of [0, 1]) { const c = this.c[i]; c.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = c.globalCompositeOperation = 'copy'; c.imageSmoothingQuality = 'high'; if ('filter' in x) { x.filter = `blur(${s / 2048 * 1.6}px)`; x.drawImage(c.canvas, 0, 0); x.filter = 'none'; c.drawImage(t, 0, 0); } else { x.drawImage(c.canvas, 0, 0, h, h); c.drawImage(t, 0, 0, h, h, 0, 0, s, s); } }
    t.width = t.height = 1; const out = [0, 1].map(() => tex({ w: s, h: s, mips: true, aniso: 8 })), K = this.kind = new Uint8Array(s * s), n = 64, A = new Uint8Array(s * n * 4), B = new Uint8Array(s * n * 4);
    for (let y = 0; y < s; y += n) {
      const m = Math.min(n, s - y), [p, q, r] = this.c.map(c => c.getImageData(0, y, s, m).data); for (let i = 0, k = y * s; i < s * m * 4; i += 4, k++) { A[i] = p[i]; A[i + 1] = p[i + 1]; A[i + 2] = p[i + 2]; A[i + 3] = q[i]; B[i] = q[i + 1]; B[i + 1] = r[i]; B[i + 2] = r[i + 1]; B[i + 3] = q[i + 2]; K[k] = q[i + 2] > 128 ? 6 : p[i] > 128 ? 1 : p[i + 1] > 128 ? 2 : p[i + 2] > 128 ? 3 : q[i] > 128 ? 4 : q[i + 1] > 128 ? 5 : 0; }
      [A, B].forEach((d, e) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, out[e].t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, s, m, gl.RGBA, gl.UNSIGNED_BYTE, d); });
    }
    this.c.forEach(c => { c.canvas.width = c.canvas.height = 1; }); this.c = null; out.forEach(mipmap); return out;
  }
  at(x, z) { const s = this.s, i = Math.floor((x - AREA.x0) / AREA.w * s), j = Math.floor((z - AREA.z0) / AREA.d * s); return i >= 0 && j >= 0 && i < s && j < s ? this.kind[j * s + i] : 0; }
  isWater(x, z) { const s = this.s, i = Math.floor((x - AREA.x0) / AREA.w * s), j = Math.floor((z - AREA.z0) / AREA.d * s); return i >= 0 && j >= 0 && i < s && j < s && this.kind[j * s + i] === 6; }
}

export async function buildWorld(q, tick) {
  const W = new Scene(q), g = W.g; W.ground = new Ground(q.gmap || 1536); W.signs = new Signs(2048, 4352, q.sgn || 1); W.dyn = []; W.zones = []; W.rides = []; W.q = q; W.fount = []; W.jets = []; W.seats = []; W.sh = { mono: 0, coaster: 0, ferris: 0 };
  defineTrees(W); defineProps(W); shopProtos(W); canalProtos(W); await tick(.1);
  const steps = [buildStation, buildGate, buildGalleria, buildHub, buildCastle, buildOrb, buildLands, buildFlume, buildShops, buildOuter, buildCanal, buildVillStation, popStands, buildRoost, buildParade]; for (let i = 0; i < steps.length; i++) { g.m.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); g.st.length = 0; g.uvs = 1; g.ao = 1; const r = steps[i](W); if (r && r.then) await r; if (g.st.length) console.warn('matrix stack', steps[i].name, g.st.length); await tick(.15 + .6 * (i + 1) / steps.length); }
  // 平らな地面（舗装はシェーダーが塗り分ける）
  W.use('ground'); W.layer('ground'); g.set('paver', [1, 1, 1]); const n = 12; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x0 = AREA.x0 + AREA.w * i / n, x1 = AREA.x0 + AREA.w * (i + 1) / n, z0 = AREA.z0 + AREA.d * j / n, z1 = AREA.z0 + AREA.d * (j + 1) / n; g.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]); }
  friendWalls(W); gulls(W); await tick(.78); const [a, b] = W.ground.textures(); W.fenceD = fenceD; W.pruned = W.prune((x, z) => W.ground.at(x, z)); await tick(.82); const sc = W.finish(); await tick(.84); W.mapCv = drawMap(W); await tick(.87); sc.gA = a; sc.gB = b; sc.gM = [AREA.x0, AREA.z0, 1 / AREA.w, 1 / AREA.d]; sc.gId = new Float32Array([MID.grass, MID.setts, MID.marble, MID.herring, MID.aggregate, MID.skytile, MID.paver, MID.lime]);
  await Promise.all([W.signs.fonts(), backs()]); sc.signTex = W.signs.draw(); W.signs = null; await tick(.92); sc.leafTex = leafTexture(q.leaf || 512); await tick(.98);
  sc.volO = [AREA.x0, -1, AREA.z0]; sc.volSz = [AREA.w, 45, AREA.d]; sc.center = [0, 0, 18]; if (!sc.probes.length) sc.probes = [[0, 2.4, 20]]; const mw = sc.matw = []; const set = (k, d, n) => mw[MID[k]] = [d, n]; set('marble', .1, 1); set('paint', .12, 1); set('brass', .1, 1); set('panel', .35, .8); set('window', 0, 1); set('canvas', .3, 1); set('skytile', .4, 1); set('damask', .1, 1); set('carpet', .15, 1); set('timber', .3, 1.1); set('rock', .7, 1.3); set('hedge', .5, 1.2); set('ashlar', .55, 1.15); set('iron', .3, 1);
  W.sc = sc; return W;
}
// 水面。境界の護岸と笠石、立入防止の壁もまとめて作る。gaps: 壁を開ける箱 [x0,z0,x1,z1]
export function waterBody(W, name, P, o = {}) {
  const g = W.g; W.ground.poly('water', P); W.use(name); W.cur.water = true; g.set('water', o.c || [.24, .42, .4], 255 - Math.round((o.wave || .5) * 255)); g.poly(P, W.waterY); g.p1 = 0; W.use(name + '-wall', 120); quay(W, P, o);
}
export function quay(W, P, o = {}) {
  const g = W.g; let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } const Q = A > 0 ? P : P.slice().reverse(); // 内側が右になる向き
  g.set(o.wm || 'ashlar', o.wc || [.86, .83, .78]); g.mould([[0, -2.6], [.0, -.02]], Q, 0, true); g.set('lime', o.cc || [.9, .87, .8]); g.mould([[-.34, 0], [-.34, .13], [-.3, .16], [.06, .16], [.1, .12], [.1, -.05], [0, -.08]].reverse(), Q, 0, true); const gp = o.gaps || [];
  const inG = (x, z) => gp.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]); for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / 1.5)); for (let j = 0; j < k; j++) { const p = [mix(a[0], b[0], j / k), mix(a[1], b[1], j / k)], q = [mix(a[0], b[0], (j + 1) / k), mix(a[1], b[1], (j + 1) / k)], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (inG(...m)) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l; W.addWall([[p[0] - nx * .2, p[1] - nz * .2], [q[0] - nx * .2, q[1] - nz * .2], [q[0] + nx * .5, q[1] + nz * .5], [p[0] + nx * .5, p[1] + nz * .5]], -3, 3); } }
}
export const smoothPoly = (P, n = 6) => { const o = [], L = P.length; for (let i = 0; i < L; i++) for (let k = 0; k < n; k++) { const t = k / n, a = P[(i - 1 + L) % L], b = P[i], c = P[(i + 1) % L], d = P[(i + 2) % L]; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } return o; };
// 縁石で囲った花壇・芝生。fl: 花の色配列、den: 株の間隔
export function bed(W, P, o = {}) {
  const g = W.g, R = W.R, h = o.h || .2; let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } const Q = A < 0 ? P : P.slice().reverse(); g.set(o.cm || 'lime', o.cc || [.92, .89, .83]); g.mould([[0, 0], [0, h + .06], [-.03, h + .1], [-.2, h + .1], [-.22, h + .02]], Q, 0, true); const xs = Q.map(p => p[0]), zs = Q.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2; g.set(o.top || 'soil', o.tc || [1, 1, 1]); const mound = o.mound || 0; if (mound) { const n = 5, ring = k => Q.map(p => [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]); for (let i = 0; i < n; i++) { const a = ring(1 - i / n), b = ring(1 - (i + 1) / n), ya = h + mound * Math.sin(i / n * PI / 2), yb = h + mound * Math.sin((i + 1) / n * PI / 2); for (let k = 0; k < Q.length; k++) { const j = (k + 1) % Q.length; g.quad([a[k][0], ya, a[k][1]], [a[j][0], ya, a[j][1]], [b[j][0], yb, b[j][1]], [b[k][0], yb, b[k][1]], { uv: [[a[k][0], -a[k][1]], [a[j][0], -a[j][1]], [b[j][0], -b[j][1]], [b[k][0], -b[k][1]]] }); } } } else g.poly(Q, h);
  if (o.solid !== 0) for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; W.addWall([a, b, [b[0] + nx * .5, b[1] + nz * .5], [a[0] + nx * .5, a[1] + nz * .5]], 0, h + .9); }
  const inside = (x, z) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }; const yy = (x, z) => { if (!mound) return h; let k = 0; for (let t = 1; t > 0; t -= .1) { if (inside(cx + (x - cx) / t, cz + (z - cz) / t)) k = 1 - t; else break; } return h + mound * Math.sin(k * PI / 2); };
  if (o.fl) { const s = o.den || .36; for (let x = Math.min(...xs) + .3; x < Math.max(...xs) - .2; x += s) for (let z = Math.min(...zs) + .3; z < Math.max(...zs) - .2; z += s) { const px = x + R.r(-.1, .1), pz = z + R.r(-.1, .1); if (!inside(px, pz)) continue; const q = 1.12; if (!inside(cx + (px - cx) * q, cz + (pz - cz) * q) && !o.full) continue; const c = o.pat ? o.pat(px, pz, R) : o.fl[Math.floor(noise3(px * .35, 5, pz * .35) * 1.6 * o.fl.length) % o.fl.length]; if (!c) continue; W.put('flora', px, yy(px, pz), pz, R.r(0, 6), R.r(.85, 1.2), c.map(v => clamp(v * R.r(.88, 1.05)))); } }
  return { inside, y: yy };
}

// 園内マップ：地面の塗り分けと建物・樹木の配置から描き起こす
function drawMap(W) {
  const s = 1024, G = W.ground, c = document.createElement('canvas'); c.width = Math.round(s * AREA.w / AREA.d); c.height = s; const x = c.getContext('2d'), im = x.createImageData(c.width, s), d = im.data, S0 = G.s; const C = [[176, 196, 142], [231, 215, 184], [240, 228, 204], [224, 180, 152], [228, 210, 172], [214, 226, 226], [132, 184, 194]]; // 芝・小舗石・御影石・煉瓦・洗い出し・白タイル・水面
  for (let j = 0; j < s; j++) for (let i = 0; i < c.width; i++) { const q = C[G.kind[Math.floor(j / s * S0) * S0 + Math.floor(i / c.width * S0)]], o = (j * c.width + i) * 4, n = ((i * 7 + j * 13) % 5 - 2) * 1.2; d[o] = q[0] + n; d[o + 1] = q[1] + n; d[o + 2] = q[2] + n; d[o + 3] = 255; } x.putImageData(im, 0, 0);
  const X = v => (v - AREA.x0) / AREA.w * c.width, Y = v => (v - AREA.z0) / AREA.d * s; const shape = w => { x.beginPath(); if (w.c) x.arc(X(w.c[0]), Y(w.c[1]), w.r / AREA.d * s, 0, TAU); else { w.P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.closePath(); } };
  relief(x, X, Y, s / AREA.d); { const k = s / AREA.d, el = (rx, rz, f, st) => { x.beginPath(); x.ellipse(X(0), Y(-76), rx * k, rz * k, 0, 0, TAU); if (f) { x.fillStyle = f; x.fill(); } if (st) { x.strokeStyle = st; x.lineWidth = 2; x.stroke(); } }; x.save(); x.translate(3, 4); el(32, 27.5, 'rgba(20,60,70,.3)'); x.restore(); el(32, 27.5, '#efe5cd', '#fbf6e8'); x.fillStyle = '#e7d7b8'; x.fillRect(X(-4.8), Y(-117), 9.6 * k, 82 * k); } x.fillStyle = 'rgba(70,96,60,.32)'; for (const P of W.protos) if (/^(oak|linden|cherry|maple|fir|palm)/.test(P.name)) for (const t of P.inst) { x.beginPath(); x.arc(X(t.x) + 2, Y(t.z) + 2, 6.5, 0, TAU); x.fill(); } for (const P of W.protos) if (/^(oak|linden|cherry|maple|fir|palm)/.test(P.name)) { x.fillStyle = P.name.startsWith('cherry') ? '#e6bcc4' : P.name.startsWith('maple') ? '#d6a06a' : P.name.startsWith('fir') ? '#6f9468' : '#8fb070'; for (const t of P.inst) { x.beginPath(); x.arc(X(t.x), Y(t.z), 6, 0, TAU); x.fill(); } }
  const big = W.walls.filter(w => !w.rock && !w.low && !w.plant && w.y1 - w.y0 > 2.6 && w.y0 < 4 && w.y1 < 35 && (w.hi[0] - w.lo[0]) * (w.hi[1] - w.lo[1]) > 5); x.fillStyle = 'rgba(60,40,30,.25)'; x.save(); x.translate(3, 4); for (const w of big) { shape(w); x.fill(); } x.restore(); for (const w of big) { const cx = (w.lo[0] + w.hi[0]) / 2, cz = (w.lo[1] + w.hi[1]) / 2; x.fillStyle = Math.abs(cx) < 34 && cz < -44 && cz > -106 ? '#5f9a9c' : cz > 224 ? '#d8d5cc' : Math.abs(cx) < 24 && cz > 50 && cz < 130 ? '#6fa0a0' : cx < -60 && cz < -50 ? '#a08a72' : cx > 60 && cz < -40 ? '#c9d6d8' : cz < -125 ? '#b98a62' : '#c47a58'; shape(w); x.fill(); x.strokeStyle = 'rgba(60,40,30,.35)'; x.lineWidth = 1; x.stroke(); }
  mapFeatures(W, x, X, Y, s / AREA.d);
mapLine(x, X, Y); { for (const [st, lw] of [['rgba(40,50,46,.55)', 5], ['#f4ead0', 2.4]]) { x.strokeStyle = st; x.lineWidth = lw; x.beginPath(); FENCE.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.stroke(); } } /* 花時計の村の駅 */ x.fillStyle = 'rgba(60,40,30,.3)'; x.fillRect(X(15) + 3, Y(-209.6) + 4, X(25.9) - X(15), Y(-203.4) - Y(-209.6)); x.fillStyle = '#c47a58'; x.strokeStyle = 'rgba(60,40,30,.4)'; x.lineWidth = 1.4; x.fillRect(X(15), Y(-209.6), X(25.9) - X(15), Y(-203.4) - Y(-209.6)); x.strokeRect(X(15), Y(-209.6), X(25.9) - X(15), Y(-203.4) - Y(-209.6)); x.beginPath(); x.moveTo(X(15), Y(-206.5)); x.lineTo(X(25.9), Y(-206.5)); x.stroke(); return c;
}
// 岩山の起伏：高さ場に北西からの光を当てて陰影をつける
function relief(x, X, Y, k) {
  const r = MT.r * 1.12, x0 = Math.floor(X(MT.x - r)), y0 = Math.floor(Y(MT.z - r)), n = Math.ceil(r * 2 * k), im = x.getImageData(x0, y0, n, n), d = im.data, H = new Float32Array((n + 1) * (n + 1)); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = mountH(MT.x - r + i / k, MT.z - r + j / k);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = H[j * (n + 1) + i]; if (h < .5) continue; const gx = (H[j * (n + 1) + i + 1] - h) * k, gz = (H[(j + 1) * (n + 1) + i] - h) * k, l = clamp(.84 + (gx + gz) * .2 / Math.sqrt(1 + gx * gx + gz * gz), .6, 1.08), a = clamp((h - .5) / 1.4), t = clamp(h / 34), o = (j * n + i) * 4; const c = [mix(150, 206, t), mix(132, 192, t), mix(104, 172, t)]; for (let q = 0; q < 3; q++) d[o + q] = mix(d[o + q], c[q] * l, a); }
  x.putImageData(im, x0, y0);
}
// 乗り物や船の形：上から見た姿を小さく描く
function mapFeatures(W, x, X, Y, k) {
  const ring = (cx, cz, r, f, st, lw = 1) => { x.beginPath(); x.arc(X(cx), Y(cz), r * k, 0, TAU); if (f) { x.fillStyle = f; x.fill(); } if (st) { x.strokeStyle = st; x.lineWidth = lw; x.stroke(); } }; const fan = (cx, cz, r, n, a, b, off = 0) => { ring(cx + .8, cz + 1, r, 'rgba(60,40,30,.28)'); for (let i = 0; i < n; i++) { x.fillStyle = i & 1 ? a : b; x.beginPath(); x.moveTo(X(cx), Y(cz)); x.arc(X(cx), Y(cz), r * k, i / n * TAU + off, (i + 1.04) / n * TAU + off); x.fill(); } ring(cx, cz, r, null, 'rgba(60,40,30,.45)'); }; const seg = (a, b, st, lw) => { x.strokeStyle = st; x.lineWidth = lw; x.beginPath(); x.moveTo(X(a[0]), Y(a[1])); x.lineTo(X(b[0]), Y(b[1])); x.stroke(); };
  ring(.8, -76, 12.6, 'rgba(40,50,50,.3)'); fan(0, -77, 11.8, 24, '#3f8f94', '#5aa9ac'); ring(0, -77, 3, '#d9b25a', 'rgba(60,40,20,.5)'); { x.fillStyle = '#5f9a9c'; x.fillRect(X(-9), Y(-64), 18 * k, 7 * k); x.strokeStyle = 'rgba(40,60,60,.45)'; x.lineWidth = 1; x.strokeRect(X(-9), Y(-64), 18 * k, 7 * k); seg([0, -64], [0, -57], '#d9b25a', 1.6); }
  x.lineCap = 'round'; for (const [st, lw] of [['rgba(40,60,36,.45)', 3.4], ['#6a9a55', 2.2]]) { x.strokeStyle = st; x.lineWidth = lw; for (const [a, b, c, d] of RUNS) { x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(c), Y(d)); x.stroke(); } } x.lineCap = 'butt'; ring(BELL[0], BELL[1], 2.2, '#f4a3bd', '#fff', 1.4); // 花の迷路
  seg([-88, 5.6], [-106, 5.6], '#caa070', 4); seg([-106, 5.7], [-113, 5.7], '#caa070', 9); x.save(); x.setLineDash([3, 3]); x.beginPath(); x.ellipse(X(-130), Y(26), 20.5 * k, 22.5 * k, 0, 0, TAU); x.strokeStyle = '#fff6df'; x.lineWidth = 2.2; x.stroke(); x.restore(); [['#e8484a', -139, 18], ['#f5bd35', -124, 36], ['#8a68d8', -121, 16], ['#2f9a9f', -138, 37]].forEach(([c, a, b]) => { ring(a, b, 2, c, '#fff', 1.6); }); ring(-130, 26, 2.2, '#e8484a', '#fff', 2.4); // ぷかぷかボート
  { for (let a = -86; a < -34; a += 1) for (let b = -206; b < -166; b += 1) { const h = hill(a, b); if (h < .4) continue; const l = clamp(.86 + (hill(a + 1, b) - h + hill(a, b + 1) - h) * .05, .62, 1.1), t = clamp(h / 17); x.fillStyle = `rgb(${[mix(150, 208, t), mix(140, 194, t), mix(108, 172, t)].map(v => Math.round(v * l)).join()})`; x.fillRect(X(a), Y(b), k + .6, k + .6); } const { L: n, at, TUN } = W.flumeMap; for (const [st, lw] of [['#5b4630', 5.4], ['#7cc4d2', 3]]) { x.strokeStyle = st; x.lineWidth = lw; x.beginPath(); let on = false; for (let d = 0; d <= n; d += 1.5) { const p = at(d); if (d > TUN[0] && d < TUN[1]) { on = false; continue; } x[on ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[2])); on = true; } x.stroke(); } ring(-58, -164, 4.6, '#7cc4d2', '#8d8068', 2); seg([-58, -183], [-58, -168], '#f4fbfc', 3.4); x.fillStyle = '#b5683f'; x.fillRect(X(-83), Y(-158), 18 * k, 9 * k); x.strokeStyle = '#6b3a22'; x.lineWidth = 1; x.strokeRect(X(-83), Y(-158), 18 * k, 9 * k); seg([-83, -153.4], [-65, -153.4], '#8c4a2b', 1.4); } // 丸太くだり
  if (W.course) { const c = W.course; for (const [st, lw] of [['rgba(40,24,16,.55)', 5], ['#a2603a', 2.6]]) { x.strokeStyle = st; x.lineWidth = lw; x.beginPath(); let on = false; for (let d = 0; d <= c.L; d += 2) { const p = c.fr(d).p, t = c.inTun(d, -1.5); if (t && Math.floor(d / 4) % 2) { on = false; continue; } x[on ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[2])); on = true; } x.stroke(); } } // 坑道の中は点線
  fan(122, 4, 13, 24, '#c0453f', '#f4ead6'); ring(122, 4, 1.4, '#d9a441'); fan(84, 22, 8.6, 20, '#2f7f82', '#f3e6cc'); ring(84, 22, 1.6, '#d9a441'); fan(104, 84, 7.4, 16, '#d88a3a', '#f6ecd8'); ring(104, 84, 1.2, '#8c3a34'); fan(124, -102, 19.4, 24, '#c3d3d6', '#dfe9ea'); ring(124, -102, 4, '#eef4f4', 'rgba(60,90,96,.4)');
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2, p = [90 + Math.sin(a) * 6.6, -70 + Math.cos(a) * 6.6]; seg([90, -70], p, '#8fa9ad', 2); ring(p[0], p[1], 1.2, '#f2f6f6', 'rgba(60,90,96,.6)'); } ring(90, -70, 2, '#f2f6f6', 'rgba(60,90,96,.6)');
  ring(109, -78, 5.2, '#84b8c2', '#f4f8f8', 2); ring(109, -78, 1.3, '#d9a441'); ring(0, 0, 8.6, '#84b8c2', '#fbf4e4', 2.5); ring(0, 0, 3.4, '#f4e9d2', 'rgba(90,70,40,.5)'); ring(0, 0, 1.4, '#d9a441'); ring(0, -157.6, 4.7, '#e58a94', '#f4ead6', 2); ring(0, -157.6, 2.4, '#f0c65a');
  { x.lineWidth = 1; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; ring(146, 48 + Math.cos(a) * 22, 1.5, ['#d85a50', '#eebb55', '#5a9ca0', '#efe6d0', '#7a70a6'][i % 5], 'rgba(60,40,30,.5)'); } seg([146, 26], [146, 70], '#f7f2e6', 3); for (const q of [-1, 1]) seg([142, 48 + q * 9.5], [150, 48 + q * 9.5], '#f7f2e6', 3); }
  // 大クジラと桟橋・海賊船・回転カップ・大ダコ・流れ星の塔
  seg([-144.7, 99], [-144.7, 85], '#caa070', 7); seg([-144.7, 85], [-156, 85], '#caa070', 8); { const w = (cx, cz, rx, rz, f) => { x.beginPath(); x.ellipse(X(cx), Y(cz), rx * k, rz * k, 0, 0, TAU); x.fillStyle = f; x.fill(); }; w(-165, 83.5, 14, 8.2, 'rgba(20,60,70,.35)'); x.fillStyle = '#2f8088'; for (const q of [-1, 1]) { x.beginPath(); x.moveTo(X(-180), Y(82)); x.quadraticCurveTo(X(-187), Y(82), X(-190), Y(82 + q * 7)); x.quadraticCurveTo(X(-184), Y(82 + q * 6), X(-178), Y(82)); x.fill(); } w(-166, 82, 15.5, 7.9, '#3a949c'); w(-154.5, 82, 3.6, 5.6, '#e9a89c'); ring(-161.5, 81, 3.2, '#fbf7ea', '#20345c', 1.6); ring(-169, 82, 1.5, '#8ad6e2'); }
  { x.fillStyle = 'rgba(60,40,30,.28)'; x.fillRect(X(-73), Y(-18), 24 * k, 5 * k); x.fillStyle = '#84b8c2'; x.fillRect(X(-74.5), Y(-19.5), 25 * k, 5 * k); x.beginPath(); x.ellipse(X(-62), Y(-17), 6 * k, 1.9 * k, 0, 0, TAU); x.fillStyle = '#a4473a'; x.fill(); x.strokeStyle = '#d9b25a'; x.lineWidth = 1.4; x.stroke(); for (const q of [-1, 1]) { ring(-62 + q * 6.6, -17, 1.1, '#e2604a'); seg([-62 + q * 6, -20.6], [-62, -19.4], '#24406a', 2); seg([-62 + q * 6, -13.4], [-62, -14.6], '#24406a', 2); } }
  fan(74, -166, 8.4, 28, '#e2bd62', '#ecca78'); ring(74, -166, 2.9, '#f0d68c', '#2f8088', 2.4); ring(74, -163, 1.2, '#f2a92e'); { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2, p = [137 + Math.sin(a) * 9, 89 + Math.cos(a) * 9]; seg([137, 89], p, '#d8563f', 3.4); ring(...p, 1.5, ['#c9774f', '#3f8a90', '#efe0bd'][i % 3], 'rgba(60,40,30,.5)'); } ring(137, 89, 2.7, '#e2604a', 'rgba(90,30,20,.5)'); ring(136.2, 88.3, 1.7, '#6e4632'); } ring(112.8, -146, 4.2, 'rgba(60,90,96,.35)'); ring(112, -147, 4, '#f3cf4e', '#b8902a', 1.6); ring(112, -147, 1.5, '#f6f8f8', 'rgba(60,90,96,.6)');
  { const sx = -94.6, sz = 39, P = []; for (let i = 0; i <= 24; i++) { const t = i / 24, z = -19 + t * 38.5, w = 4.7 * Math.pow(Math.sin(Math.min(1, .06 + t * 1.12) * PI * .5), .8) * (t > .86 ? 1 - (t - .86) * 1.4 : 1); P.push([w, z]); } const hull = (e, f, st) => { x.beginPath(); P.forEach(([w, z], i) => x[i ? 'lineTo' : 'moveTo'](X(sx + w * e), Y(sz + z))); for (let i = P.length - 1; i >= 0; i--) x.lineTo(X(sx - P[i][0] * e), Y(sz + P[i][1])); x.closePath(); x.fillStyle = f; x.fill(); if (st) { x.strokeStyle = st; x.lineWidth = 1.4; x.stroke(); } }; x.save(); x.translate(3, 4); hull(1, 'rgba(20,60,70,.35)'); x.restore(); hull(1, '#8a5a38', '#4a2c1a'); hull(.74, '#d9b585'); for (const z of [28.4, 37.9, 47.8]) { seg([sx - 5.6, z], [sx + 5.6, z], '#f8f1de', 4); seg([sx - 5.6, z], [sx + 5.6, z], 'rgba(120,100,70,.5)', 1); ring(sx, z, .7, '#5a3a22'); } seg([sx, 20], [sx, 13], '#5a3a22', 2); seg([-90, 39.5], [-86, 39.5], '#caa070', 4); }
}

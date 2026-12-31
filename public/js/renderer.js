// レンダラー本体：影 → 映り込み → Gバッファ → 遮蔽 → 照明 → 空と霞 → ガラス・光点 → TAA → ブルーム → 仕上げ
import { gl, caps, Prog, tex, fbo, bindF, tri, freeTex, mipmap, sampler } from './gl.js';
import { MATS } from './materials.js';
import { UTIL, FRAME, SKYF, SHADOW } from './glsl.js';
import * as SH from './shaders.js';
import { Sky } from './sky.js';
import { PI, TAU, clamp, mix, mmul, minv, perspective, ortho, lookDir, norm, cross, dot, sub, add, mul, len, rng } from './math.js';

// 端末の力に合わせた4段階。携帯は low、パソコンは high から始め、読み込めなければ一段ずつ下げる
// mat/nrm 質感の画像, sh 影, dome 雲, vol 空の見え方の格子, gmap 地面の塗り分け, sgn 看板, leaf 葉, seg/bevel/nodet 造形の細かさ
export const TIERS = ['mini', 'low', 'mid', 'high'];
export const QUAL = {
  mini: { scale: .5, maxPix: .7e6, dpr: 1, sh: 768, shd: 'd16', SHQ: 1, SHN: 3, AOS: 1, AOT: 2, SSR: 0, VOL: 0, LMAX: 8, bloom: 4, dome: 384, cnoise: 32, csteps: 24, tiles: 4, mat: 128, nrm: 128, probe: 64, refl: .25, det: .5, volDirs: 24, vsh: 512, vol: [112, 12, 132], gmap: 768, sgn: .4, leaf: 128, seg: .5, bevel: 9, nodet: 1, ppl: 36, cell: 1.5, every1: 2, vcap: 1.17e6, icap: 2.8e6 },
  low: { scale: .62, maxPix: 1.4e6, dpr: 1.75, sh: 1024, shd: 'd16', SHQ: 1, SHN: 5, AOS: 1, AOT: 3, SSR: 1, VOL: 4, LMAX: 12, bloom: 5, dome: 512, cnoise: 48, csteps: 30, tiles: 5, mat: 256, nrm: 256, probe: 64, refl: .28, det: .8, volDirs: 32, vsh: 768, vol: [160, 16, 176], gmap: 1024, sgn: .5, leaf: 256, seg: .6, bevel: .5, ppl: 90, cell: 1.2, every1: 2, vcap: 1.91e6, icap: 4.25e6 },
  mid: { scale: .66, maxPix: 1.6e6, dpr: 1.75, sh: 1152, shd: 'd16', SHQ: 2, SHN: 5, AOS: 1, AOT: 4, SSR: 1, VOL: 5, LMAX: 16, bloom: 5, dome: 640, cnoise: 64, csteps: 40, tiles: 7, mat: 320, nrm: 256, probe: 64, refl: .4, det: .85, volDirs: 48, vsh: 768, vol: [168, 16, 196], gmap: 1024, sgn: .55, leaf: 256, seg: .75, bevel: .25, ppl: 110, cell: 1.1, every1: 2, vcap: 2.06e6, icap: 4.79e6 },
  high: { scale: .8, maxPix: 3.2e6, dpr: 2, sh: 2048, shd: 'd16', SHQ: 2, SHN: 9, AOS: 2, AOT: 4, SSR: 1, VOL: 10, LMAX: 16, bloom: 6, dome: 1024, cnoise: 96, csteps: 56, tiles: 8, mat: 768, nrm: 512, probe: 96, refl: .5, det: 1.4, volDirs: 64, vsh: 1024, vol: [224, 22, 264], gmap: 1536, sgn: 1, leaf: 512, seg: 1, bevel: 0, ppl: 170, cell: 1, every1: 1, vcap: 2.13e6, icap: 5.15e6 },
};
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Renderer {
  constructor(canvas, q) {
    this.cv = canvas; this.q = q; this.frameNo = 0; this.time = 0; this.sub = q.scale; this.hooks = []; this.ptsBufs = []; this.wet = 0; this.wind = 1;
    this.ub = gl.createBuffer(); this.ud = new Float32Array(4 * 16 * 5 + 200); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ub); gl.bufferData(gl.UNIFORM_BUFFER, this.ud.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ub);
    this.sky = new Sky(q); this.expo = 1; this.lum = { night: 0 }; this.gmeta = null;
    const D = { SHQ: q.SHQ, SHN: q.SHN, AOS: q.AOS, AOT: q.AOT, LMAX: q.LMAX }; if (q.SSR) D.SSR = 1; const DV = { ...D }; if (q.VOL) DV.VOL = q.VOL;
    this.P = {}; this.todo = []; const p = (...a) => this.todo.push(a);
    p('stat', SH.VS_STATIC, SH.FS_STATIC, { CANVAS: Object.keys(MATS).indexOf('canvas'), ROCK: Object.keys(MATS).indexOf('rock') }); p('ground', SH.VS_STATIC, SH.FS_GROUND); p('leaf', SH.VS_LEAF, SH.FS_LEAF);
    p('dep', SH.VS_DEPTH, SH.FS_DEPTH); p('depl', SH.VS_DEPTH_LEAF, SH.FS_DEPTH_LEAF); p('lite', SH.VS_STATIC, SH.FS_LITE, D); p('litel', SH.VS_STATIC, SH.FS_LITE, { ...D, LEAF: 1 });
    if (q.AOS) { p('ao', 0, SH.FS_AO, D); p('aob', 0, SH.FS_AOB); }
    p('light', 0, SH.FS_LIGHT, D); p('skyfog', 0, SH.FS_SKYFOG, DV); p('glass', SH.VS_STATIC, SH.FS_GLASS, D); p('pts', SH.VS_PTS, SH.FS_PTS);
    p('taa', 0, SH.FS_TAA); p('down', 0, SH.FS_DOWN); p('up', 0, SH.FS_UP); p('exp', 0, SH.FS_EXP); p('post', 0, SH.FS_POST);
    p('skylite', 0, FRAME + UTIL + SKYF + `uniform vec3 uGr;in vec2 uv;out vec4 o;void main(){vec4 p=uIVP*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam.xyz);vec3 s=skyAt(vec3(d.x,max(d.y,.0),d.z));vec4 c=cloudAt(d);vec3 k=s*c.a+c.rgb;if(d.y<0.)k=mix(k,uGr,smoothstep(0.,-.12,d.y));o=vec4(k,1);}`);
    p('irr', 0, UTIL + SKYF + `uniform vec3 uX,uY,uZ;uniform vec4 uGr;in vec2 uv;out vec4 o;void main(){vec3 n=normalize(uZ+(uv.x*2.-1.)*uX+(uv.y*2.-1.)*uY);vec3 t=normalize(cross(abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0),n)),b=cross(n,t);vec3 s=vec3(0);float w=0.;for(int i=0;i<96;i++){float u=(float(i)+.5)/96.,a=float(i)*2.399963;float r=sqrt(u);vec3 d=normalize(t*cos(a)*r+b*sin(a)*r+n*sqrt(1.-u));if(d.y>0.){vec4 c=textureLod(uDomeB,domeUV(d),4.);s+=skyAt(d)*c.a+c.rgb;w+=1.;}else{s+=mix(skyAt(normalize(vec3(d.x,.12,d.z))),skyAt(vec3(0,1,0)),.5);w+=1.;}}o=vec4(s/w,1);}`);
    p('pref', 0, UTIL + `uniform samplerCube uS;uniform vec3 uX,uY,uZ;uniform vec4 uK;in vec2 uv;out vec4 o;void main(){vec3 n=normalize(uZ+(uv.x*2.-1.)*uX+(uv.y*2.-1.)*uY);vec3 t=normalize(cross(abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0),n)),b=cross(n,t);vec3 s=vec3(0);float w=0.,a2=uK.x*uK.x*uK.x*uK.x;for(int i=0;i<32;i++){float u=(float(i)+.5)/32.,a=float(i)*2.399963;float ct=sqrt((1.-u)/(1.+(a2-1.)*u)),st=sqrt(1.-ct*ct);vec3 h=t*cos(a)*st+b*sin(a)*st+n*ct,l=reflect(-n,h);float nl=dot(n,l);if(nl>0.){s+=min(textureLod(uS,l,uK.y).rgb,vec3(30))*nl;w+=nl;}}o=vec4(s/max(w,1e-3),1);}`);
    p('cmix', 0, `uniform samplerCube uS;uniform vec3 uX,uY,uZ;uniform vec4 uK;in vec2 uv;out vec4 o;void main(){vec3 n=uZ+(uv.x*2.-1.)*uX+(uv.y*2.-1.)*uY;o=vec4(textureLod(uS,n,uK.x).rgb,uK.y);}`);
    p('vola', 0, `precision highp sampler2DArray;uniform sampler2DArray uD;uniform mat4 uM[4];uniform vec4 uDir[4];uniform vec4 uO,uS;uniform float uYc;in vec2 uv;out vec4 o;void main(){vec3 P=uO.xyz+vec3(uv.x/uS.x,uYc/uS.y,uv.y/uS.z);vec4 s=vec4(0);for(int i=0;i<4;i++){vec3 q=(uM[i]*vec4(P,1)).xyz;float v=0.;for(int k=0;k<4;k++){vec2 f=vec2(k&1,k>>1)*.0011-.00055;v+=step(q.z-.0012,textureLod(uD,vec3(q.xy+f,float(i)),0.).r);}s+=v*.25*vec4(1,uDir[i].xyz)*uDir[i].w;}o=s;}`);
    // 影
    const s = q.sh; this.shT = tex({ kind: 'arr', w: s, h: s, d: 4, fmt: q.shd, cmp: true }); this.shF = [0, 1, 2, 3].map(i => fbo([], { t: this.shT, layer: i })); this.shRaw = { ...this.shT, sampler: sampler({ linear: false }) };
    this.cas = [{ r: 13, off: 9 }, { r: 48, off: 34 }, { r: 150, off: 60 }, { r: 345, off: 0 }].map(c => ({ ...c, m: new Float32Array(16), vp: new Float32Array(16), c: null, k: -1, tx: 2 * c.r / s }));
    this.shift = new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]);
    // 灯り
    this.li = tex({ w: 4, h: 256, fmt: 'rgba32f' }); this.liD = new Float32Array(4 * 4 * 256); this.cl = tex({ w: 128, h: 48, fmt: 'rgba8ui' }); this.clD = new Uint8Array(128 * 48 * 4);
    this.mot = tex({ w: 4, h: 256, fmt: 'rgba32f' }); this.motD = new Float32Array(4 * 4 * 256);
    this.ex = [0, 1].map(() => tex({ w: 1, h: 1, fmt: 'rgba16f', linear: false })); this.exF = this.ex.map(t => fbo([t])); this.exReset = 1;
    this.blk = tex({ w: 1, h: 1, data: new Uint8Array([255, 255, 255, 255]) });
    this.iD = new Float32Array(16 * 16000); this.ibs = [0, 1, 2].map(() => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, this.iD.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0])); return b; }); this.ibk = 0; this.ib = this.ibs[0]; this.iN = this.iF = 1;
    const B = PI; this.face = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];
    this.irr = this.cube(16, 1); this.env = this.cube(q.probe, 7);
  }
  cube(s, lv) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, gl.RGBA16F, s, s); const p = (a, b) => gl.texParameteri(gl.TEXTURE_CUBE_MAP, a, b);
    p(gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); p(gl.TEXTURE_MAG_FILTER, gl.LINEAR); p(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); p(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = []; for (let l = 0; l < lv; l++) for (let i = 0; i < 6; i++) { const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, l); f.push({ f: b, w: Math.max(1, s >> l), h: Math.max(1, s >> l) }); }
    return { t, target: gl.TEXTURE_CUBE_MAP, w: s, lv, f };
  }
  // シェーダーは数本ずつコンパイルする（一度に頼むと携帯では負担が大きい）。全部そろったら true
  pump(n = 4) {
    const P = this.P, T = this.todo; if (!caps.par) { if (T.length) { const a = T.shift(); (P[a[0]] = new Prog(...a)).use(); } return !T.length; }
    let busy = 0; for (const k in P) if (!P[k].done()) busy++; for (; T.length && busy < n; busy++) { const a = T.shift(); P[a[0]] = new Prog(...a); } return !T.length && !busy;
  }

  // 静的シーンを GPU へ
  setScene(sc) {
    this.sc = sc; this.vao = this.mkVao(sc);
    const mu = new Float32Array(48 * 4); Object.values(MATS).forEach((m, i) => { const w = sc.matw && sc.matw[i] || [.6, 1]; mu.set([1 / m[0], m[2], w[0], w[1]], i * 4); }); const mb = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, mb); gl.bufferData(gl.UNIFORM_BUFFER, mu, gl.STATIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, mb);
    this.probes = sc.probes.map(p => ({ p, c: this.cube(this.q.probe, 7) })); this.pdep = tex({ w: this.q.probe * 2, h: this.q.probe * 2, fmt: 'd24' }); this.pcol = tex({ w: this.q.probe * 2, h: this.q.probe * 2, fmt: 'rgba16f' }); this.pF = fbo([this.pcol], this.pdep); this.pjob = null; this.envKey = '';
    for (const P of sc.protos) { P.cells = null; if (P.inst.length < 60 || P.dynamic) continue; const M = new Map(); for (const o of P.inst) { const k = Math.floor(o.x / 20) * 1000 + Math.floor(o.z / 20); let c = M.get(k); if (!c) M.set(k, c = { a: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); c.a.push(o); const q = [o.x, o.y, o.z]; for (let i = 0; i < 3; i++) { c.lo[i] = Math.min(c.lo[i], q[i] - o.r); c.hi[i] = Math.max(c.hi[i], q[i] + o.r); } } P.cells = [...M.values()]; }
    this.volO = sc.volO; this.volSz = sc.volSz; this.cas[3].c = sc.center;
    this.ptsBufs.push(this.mkPts(sc.bulbs, sc.bulbs.length / 12, gl.STATIC_DRAW));
  }
  mkVao(sc) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, sc.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sc.eb);
    const at = (l, n, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, 36, o); }; at(0, 3, gl.FLOAT, false, 0); at(1, 4, gl.BYTE, true, 12); at(2, 4, gl.BYTE, true, 16); at(3, 2, gl.FLOAT, false, 20); at(4, 4, gl.UNSIGNED_BYTE, true, 28); gl.enableVertexAttribArray(5); gl.vertexAttribIPointer(5, 4, gl.UNSIGNED_BYTE, 36, 32);
    for (let k = 6; k < 10; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); } gl.bindVertexArray(null); return v;
  }
  // 別の場面（乗り物の中の海など）へ切り替える。b: { sc, vao, P, hooks, pts, L }。園の側の影・映り込みの計算は、戻るまで止めておく
  visit(b) { if (this.home) return; this.home = { sc: this.sc, vao: this.vao, P: this.P, hooks: this.hooks, ptsBufs: this.ptsBufs, L: this.L, ev: this.ev, wet: this.wet, wind: this.wind }; Object.assign(this, { sc: b.sc, vao: b.vao, P: { ...this.P, ...b.P }, hooks: b.hooks, ptsBufs: b.pts, L: b.L, ev: b.L.wexp, wet: 0, wind: 1 }); this.fresh(); }
  back() { if (!this.home) return; Object.assign(this, this.home); this.home = null; this.envKey = ''; this.fresh(); }
  fresh() { this.cas[3].c = this.sc.center; this.cas[2].c = this.cas[1].c = this.cas[0].c = null; this.sunDirty = true; this.frameNo = 0; this.exReset = 2; }
  mkPts(data, n, usage = gl.DYNAMIC_DRAW) { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 48, k * 16); } gl.bindVertexArray(null); return { v, b, n }; }

  // 画面サイズに依存するターゲット
  resize(cw, ch, force) {
    const q = this.q, dpr = Math.min(window.devicePixelRatio || 1, q.dpr); let W = Math.round(cw * dpr), H = Math.round(ch * dpr); const k = Math.min(1, Math.sqrt(q.maxPix / (W * H))); W = Math.max(16, Math.round(W * k)); H = Math.max(16, Math.round(H * k)); const w = Math.max(16, Math.round(W * this.sub) & ~1), h = Math.max(16, Math.round(H * this.sub) & ~1);
    if (!force && this.W === W && this.H === H && this.w === w && this.h === h) return;
    const out = this.W !== W || this.H !== H; if (this.rt) { Object.values(this.rt).forEach(freeTex); this.rf.forEach(f => f.free()); } this.w = w; this.h = h;
    const R = this.rt = { g0: tex({ w, h, linear: false }), g1: tex({ w, h, fmt: 'rgb10', linear: false }), g2: tex({ w, h, linear: false }), z: tex({ w, h, fmt: 'd24' }), c: tex({ w, h, fmt: 'rgba16f' }) }; const hw = w >> 1, hh = h >> 1; if (q.AOS) { R.a0 = tex({ w: hw, h: hh, fmt: 'rgba16f', linear: false }); R.a1 = tex({ w: hw, h: hh, fmt: 'rgba16f', linear: false }); }
    const pw = Math.max(16, Math.round(W * q.refl)), ph = Math.max(16, Math.round(H * q.refl)); R.pl = tex({ w: pw, h: ph, fmt: 'rgba16f' }); R.pz = tex({ w: pw, h: ph, fmt: 'd24' });
    this.fG = fbo([R.g0, R.g1, R.g2], R.z); this.fC = fbo([R.c]); this.fP = fbo([R.pl], R.pz); this.rf = [this.fG, this.fC, this.fP]; if (q.AOS) { this.fA0 = fbo([R.a0]); this.fA1 = fbo([R.a1]); this.rf.push(this.fA0, this.fA1); }
    if (out) {
      if (this.hist) { this.hist.forEach(freeTex); this.hF.forEach(f => f.free()); this.bl.forEach(freeTex); this.bF.forEach(f => f.free()); } this.W = W; this.H = H; this.cv.width = W; this.cv.height = H; this.hist = [0, 1].map(() => tex({ w: W, h: H, fmt: 'rgba16f' })); this.hF = this.hist.map(t => fbo([t])); this.bl = []; this.bF = []; let a = W, b = H;
      for (let i = 0; i < q.bloom; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const t = tex({ w: a, h: b, fmt: 'rgba16f' }); this.bl.push(t); this.bF.push(fbo([t])); }
    }
    this.frameNo = 0; this.hi = this.hi || 0;
  }

  // 時刻の設定。L: {sun, light, color, E, ...} は timeofday.js が作る
  setLight(L, now) { this.L = L; this.sky.set(L.sky); if (now !== 'keep') this.sky.startClouds(L.sky.off || 0, now); this.cas[2].c = null; this.sunDirty = true; this.ev = L.wexp; if (now) { this.boot = 1; this.upload(); this.staticShadow(); this.bounce(); this.irradiance(); this.captureProbes(true); this.exReset = 2; this.boot = 0; } else this.pend = 1; }

  // 読み込み時の最初の光。ひと区切りごとに tick で GPU を待ち、仕事をためない
  async firstLight(L, tick) {
    this.L = L; this.sky.set(L.sky); this.cas[2].c = null; this.sunDirty = false; this.ev = L.wexp; this.boot = 1; this.upload(); this.staticShadow(); await tick(); this.bounce(); await tick(); this.irradiance(); await tick(); let i = 0;
    for (const p of this.order()) for (const _ of this.probeJob(p)) if (++i % 2 === 0) await tick(); this.exReset = 2; this.boot = 0;
  }
  quickLight(L) { this.L = L; this.ev = L.wexp; this.sky.set(L.sky); this.sunDirty = true; this.cas[2].c = null; this.irrNow = 1; }
  planes(m) { const p = []; for (let i = 0; i < 6; i++) { const s = i & 1 ? -1 : 1, r = i >> 1, a = [m[3] + s * m[r], m[7] + s * m[4 + r], m[11] + s * m[8 + r], m[15] + s * m[12 + r]], l = Math.hypot(a[0], a[1], a[2]) || 1; p.push(a.map(x => x / l)); } return p; }
  vis(pl, lo, hi, n = 6) { for (let i = 0; i < n; i++) { const p = pl[i]; if (p[0] * (p[0] > 0 ? hi[0] : lo[0]) + p[1] * (p[1] > 0 ? hi[1] : lo[1]) + p[2] * (p[2] > 0 ? hi[2] : lo[2]) + p[3] < 0) return false; } return true; }

  // 可視リスト作成。view: {pl, eye, det, lod, cls, shadow}
  list(v) {
    const S = this.sc, L = { op: [], leaf: [], glass: [], ground: [], iop: [], ileaf: [], iglass: [] }, e = v.eye, dk = this.q.det * (v.dk || 1) * (this.thin || 1); // thin: 高い所を飛ぶあいだ、遠くの細かい物を減らす割合
    for (const c of S.chunks) {
      const dx = Math.max(c.lo[0] - e[0], 0, e[0] - c.hi[0]), dy = Math.max(c.lo[1] - e[1], 0, e[1] - c.hi[1]), dz = Math.max(c.lo[2] - e[2], 0, e[2] - c.hi[2]), d = Math.hypot(dx, dy, dz);
      if (v.nodetail && c.det) continue; if (c.far && d > c.far * dk) continue; if (v.min && c.hi[0] - c.lo[0] + c.hi[1] - c.lo[1] + c.hi[2] - c.lo[2] < v.min) continue; if (c.cls === 'glass' && v.noglass) continue; if (!this.vis(v.pl, c.lo, c.hi, v.np || 6)) continue; L[c.cls].push([d, c]);
    }
    for (const k of ['op', 'ground', 'leaf']) L[k].sort((a, b) => a[0] - b[0]);
    // インスタンス
    let n = this.iN || 1; const D = this.iD, pl = v.pl, np = v.np || 6; const cap = D.length / 16 - 1;
    for (const P of S.protos) {
      if (!P.inst.length || (v.minr && P.r < v.minr)) continue; const lods = P.lods, buckets = lods.map(() => []), fm = P.far * dk, lk = (v.lk || 1) / Math.max(.6, dk);
      const scan = I => { for (let i = 0; i < I.length; i++) { const o = I[i], x = o.x - e[0], y = o.y - e[1], z = o.z - e[2], d = Math.sqrt(x * x + y * y + z * z) - o.r; if (d > fm) continue; let ok = 1; for (let k = 0; k < np; k++) { const p = pl[k]; if (p[0] * o.x + p[1] * o.y + p[2] * o.z + p[3] < -o.r) { ok = 0; break; } } if (!ok) continue; let l = 0; const dd = d * lk; while (l < lods.length - 1 && dd > lods[l].d) l++; if (v.minlod) l = Math.max(l, Math.min(v.minlod, lods.length - 1)); buckets[l].push(o); } };
      if (P.cells) { for (const c of P.cells) { const dx = Math.max(c.lo[0] - e[0], 0, e[0] - c.hi[0]), dz = Math.max(c.lo[2] - e[2], 0, e[2] - c.hi[2]); if (dx * dx + dz * dz > fm * fm || !this.vis(pl, c.lo, c.hi, np)) continue; scan(c.a); } } else scan(P.inst);
      buckets.forEach((b, l) => { if (!b.length) return; const s = n; for (const o of b) { if (n >= cap) break; D.set(o.d, n * 16); n++; } if (n > s) for (const c of lods[l].parts) { if (v.noglass && c.cls === 'glass') continue; L['i' + c.cls].push([s, n - s, c]); } });
    }
    this.iN = n; return L;
  }
  rew() { this.ibk = (this.ibk + 1) % 3; this.ib = this.ibs[this.ibk]; this.iN = this.iF = 1; }
  flushInst() { if (this.iN > this.iF) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, this.iF * 64, this.iD.subarray(this.iF * 16, this.iN * 16)); this.iF = this.iN; } }
  instAt(o) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); for (let k = 0; k < 4; k++) gl.vertexAttribPointer(6 + k, 4, gl.FLOAT, false, 64, o * 64 + k * 16); }
  drawS(a) { if (!a.length) return; this.instAt(0); if (caps.multi && a.length > 1) { const n = a.length, c = new Int32Array(n), f = new Int32Array(n); a.forEach((x, i) => { c[i] = x[1].count; f[i] = x[1].first * 4; }); caps.multi.multiDrawElementsWEBGL(gl.TRIANGLES, c, 0, gl.UNSIGNED_INT, f, 0, n); this.dc++; } else for (const x of a) { gl.drawElements(gl.TRIANGLES, x[1].count, gl.UNSIGNED_INT, x[1].first * 4); this.dc++; } for (const x of a) this.tris += x[1].count / 3; }
  drawI(a) { for (const [s, n, c] of a) { this.instAt(s); gl.drawElementsInstanced(gl.TRIANGLES, c.count, gl.UNSIGNED_INT, c.first * 4, n); this.dc++; this.tris += c.count / 3 * n; } }

  // --- フレーム定数 ---
  camera(cam) {
    const asp = this.W / this.H, P = perspective(cam.fov, asp, cam.near || .12, 1800), V = lookDir(cam.p, cam.d, cam.up); this.cam = cam; this.Vm = V; const Pn = P.slice(); const i = this.frameNo % 16 + 1; const j = this.noJit ? [0, 0] : [halton(i, 2) - .5, halton(i, 3) - .5]; this.jit = j;
    this.pvp = this.vpn || null; this.vpn = mmul(Pn, V); P[8] -= 2 * j[0] / this.w; P[9] -= 2 * j[1] / this.h; this.Pj = P; this.vp = mmul(P, V); this.ivp = minv(this.vp); if (!this.pvp) this.pvp = this.vpn;
  }
  upload(o = {}) {
    const d = this.ud, L = this.L, vp = o.vp || this.vp, cam = o.cam || (this.cam ? this.cam.p : [0, 2, 0]); let k = 0; const m = a => { if (a) d.set(a, k); k += 16; }, v = (...a) => { d.set(a, k); k += 4; };
    m(vp); m(o.vp || this.vpn); m(o.vp || this.pvp); m(o.vp ? minv(o.vp) : this.ivp); m(this.Vm); v(...cam, this.time); v(...L.light, L.night); v(...L.color, L.lamps); const w = o.w || this.w || 1, h = o.h || this.h || 1; v(w, h, 1 / w, 1 / h); v(...(this.jit || [0, 0]), this.frameNo, Math.log2(this.sub || 1) - .25);
    v(L.fog[0], L.fog[1], L.fog[2], L.fog[3]); v(...this.volO, 0); v(1 / this.volSz[0], 1 / this.volSz[1], 1 / this.volSz[2], 0); for (const c of this.cas) v(c.tx, 700, c.r, .0135); for (const c of this.cas) m(c.m); v(...L.sky.sun, L.elev); v(this.wet, this.wind, L.amb || 1, 0);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ub); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, d);
  }

  // --- 影 ---
  casFit(i, eye, fwd) {
    const c = this.cas[i], L = this.L.light, ctr = i === 3 ? this.cas[3].c : i === 0 && this.focus ? this.focus : [eye[0] + fwd[0] * c.off, i ? 6 : eye[1] * .6, eye[2] + fwd[2] * c.off]; const V0 = lookDir([0, 0, 0], mul(L, -1), Math.abs(L[1]) > .98 ? [0, 0, 1] : [0, 1, 0]);
    let x = V0[0] * ctr[0] + V0[4] * ctr[1] + V0[8] * ctr[2], y = V0[1] * ctr[0] + V0[5] * ctr[1] + V0[9] * ctr[2], z = V0[2] * ctr[0] + V0[6] * ctr[1] + V0[10] * ctr[2]; x = Math.round(x / c.tx) * c.tx; y = Math.round(y / c.tx) * c.tx; const V = V0.slice(); V[12] = -x; V[13] = -y; V[14] = -z; c.vp = mmul(ortho(-c.r, c.r, -c.r, c.r, -350, 350), V); c.m = mmul(this.shift, c.vp); c.ctr = ctr;
  }
  casDraw(i, dyn) {
    const c = this.cas[i], pl = this.planes(c.vp); const L = this.list({ pl, np: 4, eye: i < 3 ? this.cam ? this.cam.p : c.ctr : c.ctr, dk: i === 3 ? 9 : i ? 1.2 : 1, min: [0, 3, 6, 9][i], lk: [1.2, 1.6, .8, .3][i], minlod: i ? 1 : 0, noglass: 1, nodetail: i > 0, minr: [.28, .7, 1.4, 1.4][i] }); this.flushInst(); bindF(this.shF[i]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
    gl.bindVertexArray(this.vao); this.P.dep.use().m('uMVP', c.vp); this.drawS(L.op); this.drawI(L.iop); this.P.depl.use().m('uMVP', c.vp).tex('uLeaf', this.sc.leafTex); this.drawS(L.leaf); this.drawI(L.ileaf); if (dyn) for (const h of this.hooks) h.shadow && h.shadow(this, c.vp, i); gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  staticShadow() { this.rew(); this.casFit(3); this.casDraw(3); this.upload(); }

  // --- 遮蔽ボリューム（空の見え方を全方位から集計） ---
  *bakeVolume() {
    const E = new Prog('vole2', 0, `uniform sampler3D uA;uniform float uZc;in vec2 uv;out vec4 o;void main(){vec4 a=textureLod(uA,vec3(uv.x,uZc,uv.y),0.);o=vec4(a.x,a.yzw*.5+.5);}`);
    this.bncP = new Prog('bnc2', 0, FRAME + UTIL + SHADOW + `uniform float uZc;in vec2 uv;out vec4 o;void main(){vec3 P=uVolO.xyz+vec3(uv.x/uVolS.x,uv.y/uVolS.y,uZc/uVolS.z);float s=0.;for(int i=0;i<24;i++){float a=float(i)*2.399963,u=(float(i)+.5)/24.;vec3 q;if(i%3>0){float h=max(P.y,.6)*1.1+1.2;q=vec3(P.x+cos(a)*h*sqrt(u)*1.5,.35,P.z+sin(a)*h*sqrt(u)*1.5);}else{float z=1.-2.*u;q=P+vec3(cos(a)*sqrt(1.-z*z),z,sin(a)*sqrt(1.-z*z))*6.;}vec3 k=(uSM[3]*vec4(q,1)).xyz;s+=texture(uShC,vec4(k.xy,3.,k.z-.0016));}o=vec4(s/24.);}`, { SHQ: 1, SHN: 4 });
    const n = this.q.volDirs, R = this.cas[3].r, s = this.q.vsh, D = tex({ kind: 'arr', w: s, h: s, d: 4, fmt: 'd16' }), F = [0, 1, 2, 3].map(i => fbo([], { t: D, layer: i })); const [vw, vh, vd] = this.q.vol;
    // 3Dテクスチャは (x, y=高さ, z) の並び。z スライスごとに描くため内部では (x,z) を面、y を層にする
    const A2 = tex({ kind: '3d', w: vw, h: vd, d: vh, fmt: 'rgba16f', linear: false }); const AF = []; for (let y = 0; y < vh; y++) { const f = fbo([{ t: A2, layer: y }]); AF.push(f); bindF(f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    const dirs = []; for (let i = 0; i < n; i++) { const y = .04 + .96 * (i + .5) / n, a = i * 2.399963, r = Math.sqrt(1 - y * y); dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); } for (let i = n - 1; i > 0; i--) { const j = (i * 7919 + 13) % (i + 1);[dirs[i], dirs[j]] = [dirs[j], dirs[i]]; }
    this.volO = this.sc.volO; const O = this.volO, Z = this.volSz, c = this.cas[3].c;
    for (let g = 0; g < n; g += 4) {
      const ms = [], dd = []; for (let k = 0; k < 4; k++) { const d = dirs[g + k], V = lookDir(c, mul(d, -1), Math.abs(d[1]) > .95 ? [0, 0, 1] : [0, 1, 0]), vp = mmul(ortho(-R, R, -R, R, -350, 350), V); this.rew(); const L = this.list({ pl: this.planes(vp), np: 4, eye: c, dk: 9, min: 6, minlod: 2, noglass: 1, nodetail: 1, minr: 1.4 }); this.flushInst(); bindF(F[k]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.vao); this.P.dep.use().m('uMVP', vp); this.drawS(L.op); this.drawI(L.iop); if ((g + k) % 2 === 0) { this.P.depl.use().m('uMVP', vp).tex('uLeaf', this.sc.leafTex); this.drawS(L.leaf); this.drawI(L.ileaf); } ms.push(...mmul(this.shift, vp)); dd.push(...d, 1 / n); }
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const P = this.P.vola.use().tex('uD', D).f('uO', ...O, 0).f('uS', 1 / Z[0], 1 / Z[1], 1 / Z[2], 0); P.m('uM', new Float32Array(ms)); P.v4('uDir', new Float32Array(dd)); for (let y = 0; y < vh; y++) { bindF(AF[y]); P.f('uYc', (y + .5) / vh); tri(); } gl.disable(gl.BLEND); yield g / n;
    }
    this.vol = tex({ kind: '3d', w: vw, h: vh, d: vd }); // 参照は (x,y,z) の自然な並びに詰め替える
    while (!E.done()) yield 1; for (let z = 0; z < vd; z++) { const f = fbo([{ t: this.vol, layer: z }]); bindF(f); E.use().tex('uA', A2).f('uZc', (z + .5) / vd); tri(); f.free(); }
    this.bou = tex({ kind: '3d', w: vw >> 1, h: vh, d: vd >> 1, fmt: 'r8' }); this.bouF = []; for (let z = 0; z < vd >> 1; z++) this.bouF.push(fbo([{ t: this.bou, layer: z }])); AF.forEach(f => f.free()); F.forEach(f => f.free()); freeTex(D); freeTex(A2);
    while (!this.bncP.done()) yield 1;
  }
  bounce() { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const n = this.bouF.length; const P = this.bncP.use().tex('uShC', this.shT); for (let z = 0; z < n; z++) { bindF(this.bouF[z]); P.f('uZc', (z + .5) / n); tri(); } }
  skyT(P) { const s = this.sky; return P.tex('uSkyV', s.view).tex('uDomeA', s.dome[s.cur]).tex('uDomeB', s.dome[1 - s.cur]).f('uDomeK', s.blend, 0, 0, 0); }
  irradiance() { gl.disable(gl.DEPTH_TEST); const P = this.skyT(this.P.irr.use()); P.tex('uDomeB', this.sky.dome[this.sky.cur]); this.face.forEach((f, i) => { bindF(this.irr.f[i]); P.f('uX', ...f[0]).f('uY', ...f[1]).f('uZ', ...f[2]); tri(); }); }
  bncC() { const L = this.L, c = L.color, y = Math.max(L.light[1], 0) * .85 + .12; return [c[0] * y * .30 / PI, c[1] * y * .27 / PI, c[2] * y * .23 / PI, 0]; }

  // --- 簡易描画（反射用） ---
  liteDraw(vp, eye, opt) {
    const L = this.list({ pl: this.planes(vp), eye, dk: opt.dk, min: opt.min, minlod: opt.minlod || 1, noglass: 1, nodetail: 1, minr: 1, lk: 1.6 }); this.flushInst(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.vao);
    for (const n of ['lite', 'litel']) { const P = this.P[n].use().m('uMVP', vp).tex('uAlb', this.mat.alb).tex('uSign', this.sc.signTex).tex('uLeaf', this.sc.leafTex).tex('uShC', this.shT).tex('uVol', this.vol).tex('uBou', this.bou).tex('uIrr', this.irr).f('uBnc', ...this.bncC()).f('uClip', opt.clip === undefined ? -50 : opt.clip).f('uFogC', ...this.L.fogC).tex('uLi', this.li).tex('uCl', this.cl).m('uMain', this.vpn || vp).f('uCluP', opt.clip === undefined ? 0 : this.nLights, 0, 0, this.lfar || 1); if (n === 'lite') { this.drawS(L.op); if (opt.clip === undefined) this.drawS(L.ground); this.drawI(L.iop); } else { this.drawS(L.leaf); this.drawI(L.ileaf); } }
    gl.disable(gl.DEPTH_TEST);
  }
  skyLite(gr) { gl.disable(gl.DEPTH_TEST); this.skyT(this.P.skylite.use()).f('uGr', ...gr); tri(); }
  *probeJob(P) {
    const s = this.q.probe; for (let i = 0; i < 6; i++) { if (this.boot) this.rew(); const f = this.face[i], V = lookDir(P.p, f[2], f[1]), pr = perspective(PI / 2, 1, .2, 900), vp = mmul(pr, V); this.upload({ vp, cam: P.p }); bindF(this.pF); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); const gC = this.L.fogC.map((x, k) => this.bncC()[k] * .8 + x * .1); this.skyLite(gC); this.liteDraw(vp, P.p, { dk: .5, min: 1.5, minlod: 1 });
      gl.disable(gl.DEPTH_TEST); bindF(P.c.f[i]); this.P.down.use().tex('uT', this.pcol).f('uK', 1, 0, 0, 0); tri(); yield; }
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, P.c.t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); if (!this.tmpC) this.tmpC = this.cube(s, 7); for (let i = 0; i < 6; i++) { bindF(this.tmpC.f[i]); const f = this.face[i]; this.P.cmix.use().tex('uS', P.c).f('uX', ...f[0]).f('uY', ...f[1]).f('uZ', ...f[2]).f('uK', 0, 1, 0, 0); tri(); } gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.tmpC.t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); yield;
    for (let l = 1; l < 7; l++) for (let i = 0; i < 6; i++) { const f = this.face[i]; bindF(P.c.f[l * 6 + i]); this.P.pref.use().tex('uS', this.tmpC).f('uX', ...f[0]).f('uY', ...f[1]).f('uZ', ...f[2]).f('uK', Math.min(1, l / 6), Math.max(0, l - 1.2), 0, 0); tri(); } P.ok = true; this.envKey = '';
  }
  captureProbes(now) { this.pjob = (function* (s) { for (const p of s.order()) { yield* s.probeJob(p); } })(this); if (now) { for (const _ of this.pjob); this.pjob = null; } }
  order() { const c = this.cam ? this.cam.p : [0, 2, 0]; return this.probes.slice().sort((a, b) => len(sub(a.p, c)) - len(sub(b.p, c))); }
  blendEnv() {
    const c = this.cam.p, a = this.probes.filter(p => p.ok).map(p => ({ p, d: len(sub(p.p, c)) })).sort((x, y) => x.d - y.d); if (!a.length) return; const d0 = a[0].d, ws = a.slice(0, 3).map(x => Math.pow(clamp(1 - (x.d - d0) / 26), 2)); const t = ws.reduce((x, y) => x + y, 0); const key = a.slice(0, 3).map((x, i) => this.probes.indexOf(x.p) + ':' + Math.round(ws[i] / t * 24)).join(); if (key === this.envKey) return; this.envKey = key;
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); const P = this.P.cmix; for (let l = 0; l < 7; l++) for (let i = 0; i < 6; i++) { bindF(this.env.f[l * 6 + i]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const f = this.face[i]; for (let k = 0; k < Math.min(3, a.length); k++) { if (ws[k] < .02) continue; P.use().tex('uS', a[k].p.c).f('uX', ...f[0]).f('uY', ...f[1]).f('uZ', ...f[2]).f('uK', l, ws[k] / t, 0, 0); tri(); } } gl.disable(gl.BLEND);
  }

  // --- 灯りのクラスタ割り当て ---
  clusters(pl) {
    const L = this.sc.lights, c = this.cam.p, V = this.Vm, A = []; const on = this.L.lamps, far = 150; for (const l of L) { const k = l.day ? 1 : on; if (k < .01) continue; const d = Math.hypot(l.p[0] - c[0], l.p[1] - c[1], l.p[2] - c[2]); if (d - l.r > far) continue; let ok = 1; for (let i = 0; i < 5; i++) { const p = pl[i]; if (p[0] * l.p[0] + p[1] * l.p[1] + p[2] * l.p[2] + p[3] < -l.r) { ok = 0; break; } } if (ok) A.push([d - l.r * .5, l, k]); } for (const e of this.dynLights || []) A.push([0, e, 1]); for (const m of this.sc.movers || []) if (m.on(this.time)) { const l = m.l, d = Math.hypot(l.p[0] - c[0], l.p[1] - c[1], l.p[2] - c[2]); if (d - l.r < far) A.push([d - l.r * .5, l, 1]); } // 動く灯り
    A.sort((a, b) => a[0] - b[0]); const n = Math.min(A.length, 250), D = this.liD, C = this.clD; C.fill(255); const cnt = new Uint8Array(1536), t = Math.tan(this.cam.fov / 2), as = this.W / this.H, lf = Math.log(far), mx = this.q.LMAX;
    for (let i = 0; i < n; i++) {
      const l = A[i][1], k = A[i][2], fade = clamp((far - A[i][0]) / 30), o = i * 16; D[o] = l.p[0]; D[o + 1] = l.p[1]; D[o + 2] = l.p[2]; D[o + 3] = l.r; const g = k * fade * (l.f ? .92 + .08 * Math.sin(this.time * 9 + i) * Math.sin(this.time * 5.3 + i * 2) : 1); D[o + 4] = l.c[0] * g; D[o + 5] = l.c[1] * g; D[o + 6] = l.c[2] * g; if (l.dir) { D[o + 8] = l.dir[0]; D[o + 9] = l.dir[1]; D[o + 10] = l.dir[2]; D[o + 11] = l.cos; } else D[o + 11] = -2;
      const x = V[0] * l.p[0] + V[4] * l.p[1] + V[8] * l.p[2] + V[12], y = V[1] * l.p[0] + V[5] * l.p[1] + V[9] * l.p[2] + V[13], z = -(V[2] * l.p[0] + V[6] * l.p[1] + V[10] * l.p[2] + V[14]); const z0 = Math.max(z - l.r, .1), z1 = z + l.r; if (z1 < .1) continue; const s = v => clamp(Math.floor(Math.log(Math.max(v, 1)) / lf * 12), 0, 11); const e = (v, w, a) => { const lo = v / a, zz = w > 0 ? 0 : 0; return lo; };
      const zn = z0, zf = z1; const xs = [(x - l.r) / zn, (x - l.r) / zf, (x + l.r) / zn, (x + l.r) / zf], ys = [(y - l.r) / zn, (y - l.r) / zf, (y + l.r) / zn, (y + l.r) / zf]; const X0 = clamp(Math.floor((Math.min(xs[0], xs[1]) / (t * as) * .5 + .5) * 16), 0, 15), X1 = clamp(Math.floor((Math.max(xs[2], xs[3]) / (t * as) * .5 + .5) * 16), 0, 15), Y0 = clamp(Math.floor((Math.min(ys[0], ys[1]) / t * .5 + .5) * 8), 0, 7), Y1 = clamp(Math.floor((Math.max(ys[2], ys[3]) / t * .5 + .5) * 8), 0, 7);
      for (let zz = s(z0); zz <= s(z1); zz++) for (let yy = Y0; yy <= Y1; yy++) for (let xx = X0; xx <= X1; xx++) { const id = xx + yy * 16 + zz * 128, q = cnt[id]; if (q >= mx) continue; C[(zz * 4 + (q >> 2)) * 128 * 4 + (xx + yy * 16) * 4 + (q & 3)] = i; cnt[id]++; }
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.li.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 256, gl.RGBA, gl.FLOAT, D); gl.bindTexture(gl.TEXTURE_2D, this.cl.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 48, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, C); this.nLights = n; this.lfar = far;
  }
  motion(id, cur, prev) { const m = mmul(prev, minv(cur)), o = id * 16, D = this.motD; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D[o + r * 4 + c] = m[c * 4 + r]; }

  matUni(P) { return P.tex('uAlb', this.mat.alb).tex('uNrm', this.mat.nrm).tex('uNoise', this.noise).tex('uSign', this.sc.signTex).tex('uLeaf', this.sc.leafTex); }

  // --- 1フレーム ---
  frame(cam, dt) { for (const _ of this.passes(cam, dt)); }
  *passes(cam, dt) { // 工程の区切りごとに名前を返す
    const q = this.q, S = this.sc, sky = this.sky; this.time += dt; this.dc = 0; this.tris = 0; this.camera(cam); this.rew(); const fwd = norm([cam.d[0], 0, cam.d[2]]), pl = this.planes(this.vpn); for (const h of this.hooks) h.prep && h.prep(this, cam, pl, dt);
    // 空の更新を少しずつ
    if (sky.job) { if (sky.step(q.tiles > 6 ? 2 : 1)) this.skyFade = 0; } else if (this.skyFade !== undefined) { this.skyFade += dt / (this.pend ? .8 : 14); sky.blend = Math.min(1, this.skyFade); if (this.skyFade >= 1) { sky.cur = 1 - sky.cur; sky.blend = 0; this.skyFade = undefined; } }
    this.upload(); if (this.home) { if (this.sunDirty) { this.staticShadow(); this.sunDirty = false; } } else if (this.sunDirty) { this.staticShadow(); this.bounce(); this.sunDirty = false; if (this.irrNow) { this.irradiance(); this.irrNow = 0; } if (this.pend) { this.irradiance(); this.captureProbes(false); this.pend = 0; this.irrT = 1; } }
    if (!this.home && this.irrT !== undefined && !sky.job && this.skyFade === undefined) { this.irradiance(); this.captureProbes(false); this.irrT = undefined; } if (this.pjob && !this.home) { const r = this.pjob.next(); if (r.done) this.pjob = null; }
    // 影
    for (let i = 0; i < 3; i++) { const c = this.cas[i]; let go = i < 2 && !(i === 1 && q.every1 > 1 && this.frameNo % 2 && c.c) && !(i === 0 && this.eco && !(this.frameNo % 2) && c.c); if (i === 2) go = !c.c || len(sub(c.c, cam.p)) > (this.focus ? 34 : 9); if (go) { this.casFit(i, cam.p, fwd); c.c = cam.p.slice(); this.casDraw(i, i < 2); } }
    yield '影'; if (!this.home) this.blendEnv(); this.clusters(pl);
    // 水面の映り込み
    const wy = S.waterY, rd = this.reflMax !== undefined ? this.reflMax : 58 + Math.max(0, cam.p[1] - 3) * 8; let refl = false; for (const c of S.chunks) if (c.water && this.vis(pl, c.lo, c.hi) && Math.hypot(Math.max(c.lo[0] - cam.p[0], 0, cam.p[0] - c.hi[0]), Math.max(c.lo[2] - cam.p[2], 0, cam.p[2] - c.hi[2])) < Math.min(rd, 200)) { refl = true; break; } if (cam.p[1] < wy + .1) refl = false;
    if (refl) { const e = [cam.p[0], 2 * wy - cam.p[1], cam.p[2]], d = [cam.d[0], -cam.d[1], cam.d[2]], V = lookDir(e, d), vp = this.reflVP = mmul(perspective(cam.fov, this.W / this.H, .2, 1500), V); this.upload({ vp, cam: e, w: this.fP.w, h: this.fP.h }); bindF(this.fP); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); this.skyLite(this.L.fogC); this.liteDraw(vp, e, { dk: .8, min: 3, clip: wy - .05, minlod: 1 }); for (const h of this.hooks) if (h.refl) { gl.enable(gl.DEPTH_TEST); gl.depthMask(false); h.refl(this); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(this.vao); } }
    else { bindF(this.fP); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mot.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 256, gl.RGBA, gl.FLOAT, this.motD);
    yield '映り込み';
    // Gバッファ
    this.upload(); const L = this.list({ pl, eye: cam.p }); this.flushInst(); bindF(this.fG); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.bindVertexArray(this.vao);
    gl.disable(gl.CULL_FACE); this.matUni(this.P.stat.use().m('uMVP', this.vp)); this.drawS(L.op); this.drawI(L.iop); const gp = this.matUni(this.P.ground.use().m('uMVP', this.vp)).tex('uGA', S.gA).tex('uGB', S.gB).f('uGM', ...S.gM); gp.v4('uGid', S.gId); this.drawS(L.ground); for (const h of this.hooks) h.gbuf && h.gbuf(this, this.vp); gl.bindVertexArray(this.vao);
    this.matUni(this.P.leaf.use().m('uMVP', this.vp)); this.drawS(L.leaf); this.drawI(L.ileaf); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    yield '形'; const R = this.rt; if (q.AOS) { bindF(this.fA0); this.P.ao.use().tex('uZ', R.z).tex('uG1', R.g1).m('uIP', minv(this.Pj)); tri(); bindF(this.fA1); this.P.aob.use().tex('uA', R.a0).f('uD', 1, 0); tri(); bindF(this.fA0); this.P.aob.use().tex('uA', R.a1).f('uD', 0, 1); tri(); }
    yield '陰り';
    // 照明
    bindF(this.fC); this.P.light.use().tex('uG0', R.g0).tex('uG1', R.g1).tex('uG2', R.g2).tex('uZ', R.z).tex('uAO', R.a0).tex('uPlan', R.pl).tex('uLi', this.li).tex('uCl', this.cl).tex('uHist', this.hist[this.hi]).tex('uEnv', this.env).tex('uShC', this.shT).tex('uShD', this.shRaw).tex('uVol', this.vol).tex('uBou', this.bou).tex('uIrr', this.irr).tex('uNoise', this.noise).f('uBnc', ...this.bncC()).f('uCluP', this.nLights, 0, 0, this.lfar); tri();
    yield '照明'; bindF(this.fC); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); this.skyT(this.P.skyfog.use()).tex('uZ', R.z).tex('uNoise', this.noise).tex('uShC', this.shT).tex('uShD', this.shRaw).f('uMoon', ...this.L.moon, this.L.sky.cover < 0 ? 1 : 0); tri();
    yield '空'; bindF(this.fC); gl.enable(gl.BLEND);
    // ガラスと光点
    if (L.glass.length || L.iglass.length) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vao); this.P.glass.use().m('uMVP', this.vp).tex('uEnv', this.env).tex('uZ', R.z).tex('uNoise', this.noise).tex('uShC', this.shT).tex('uShD', this.shRaw); this.drawS(L.glass); this.drawI(L.iglass); }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const h of this.hooks) h.fwd && h.fwd(this, this.vp); gl.blendFunc(gl.ONE, gl.ONE); this.P.pts.use().tex('uZ', R.z).f('uP', this.h * .5 / Math.tan(cam.fov / 2) * 2, this.h * .5, 0, 0); for (const b of this.ptsBufs) if (b.n) { gl.bindVertexArray(b.v); gl.drawArrays(gl.POINTS, 0, b.n); } gl.disable(gl.BLEND);
    yield '光'; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    // TAA
    const h1 = 1 - this.hi; bindF(this.hF[h1]); this.P.taa.use().tex('uC', R.c).tex('uZ', R.z).tex('uG2', R.g2).tex('uH', this.hist[this.hi]).tex('uMot', this.mot).f('uO', this.W, this.H, 1.6 / Math.max(this.sub, .5) * .9, (this.ev || 1) * .9); tri(); this.hi = h1;
    yield 'なじませ';
    // ブルーム・露出・仕上げ
    let src = this.hist[h1]; this.bl.forEach((t, i) => { bindF(this.bF[i]); this.P.down.use().tex('uT', src).f('uK', i ? 0 : (this.ev || 1), 0, 0, 0); tri(); src = t; }); const last = this.bl.length - 1; const e = this.frameNo & 1; bindF(this.exF[e]); this.P.exp.use().tex('uT', this.bl[last - 1]).tex('uP', this.ex[1 - e]).f('uK', this.L.key, this.L.emin, this.L.emax, this.exReset > 0 ? 1 : 1 - Math.exp(-dt * 1.4)); tri(); if (this.exReset > 0) this.exReset--;
    gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, .62); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); for (let i = last - 1; i >= 0; i--) { bindF(this.bF[i]); this.P.up.use().tex('uT', this.bl[i + 1]).f('uR', 1); tri(); } gl.disable(gl.BLEND);
    bindF(null, this.W, this.H); this.P.post.use().tex('uT', src === undefined ? 0 : this.hist[h1]).tex('uB', this.bl[0]).tex('uE', this.ex[e]).f('uK', .16, this.L.bloom, .3, this.L.ev || 1).f('uG', ...this.L.grade).f('uO', this.W, this.H, 1 / this.W, 1 / this.H); tri(); for (const h of this.hooks) if (h.late) { h.late(this); gl.disable(gl.BLEND); } this.frameNo++;
  }
}

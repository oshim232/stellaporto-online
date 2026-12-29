// パレードの光と粒：夜の山車の電球、道の両はしの灯り、紙ふぶき・花びら・星くず・ポップコーン
import { gl, Prog } from './gl.js';
import { FRAME, UTIL } from './glsl.js';
import { LEN, HW, road } from './parade-rules.js';
import { TAU, clamp, rng } from './math.js';

// ============ 電球 ============
// aC.w 光り方：0 ついたまま 1 またたく 2 流れる 3 色が流れる 4 拍で光る 5 ゆっくり息をする。aK：位相・速さ・ゆれ幅（正は上下、負は横）・ゆれの位相（並べ方は parade-night.js）
// uT：拍・明るさ・大きさの係数・点の最大の大きさ  uS：下から何 m までともっているか
const VB = FRAME + UTIL + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;layout(location=2) in vec4 aK;uniform mat4 uM;uniform sampler2D uZ;uniform vec4 uT;uniform float uS;out vec3 vC;
#define TAU 6.2831853
void main(){vec3 p=aP.xyz,c=aC.rgb;float k=aC.w,t=uCam.w,b=.8;if(aK.z>0.)p.y+=aK.z*sin(t*1.9+aK.w);else if(aK.z<0.){p.x+=aK.z*sin(t*1.7+aK.w);p.z+=aK.z*.8*cos(t*1.35+aK.w*1.3);}
 vec4 w=uM*vec4(p,1.);vec3 e=uCam.xyz-w.xyz;vec4 q=uVP*vec4(w.xyz+normalize(e)*.07,1.);gl_Position=q;
 if(k>4.5)b=.62+.42*sin(t*aK.y*2.+aK.x*TAU);else if(k>3.5)b=.30+1.25*exp(-4.*fract(uT.x+aK.x));else if(k>2.5){float h=fract(aK.x-t*aK.y);c=mix(c,.5+.5*cos(TAU*(h+vec3(0.,.36,.70))),.72);b=.85+.4*sin(TAU*h*2.);}else if(k>1.5){float f=fract(aK.x-t*aK.y);b=.17+1.6*f*f*f;}else if(k>.5)b=.32+1.3*pow(max(0.,sin(TAU*(aK.x+t*aK.y*.5))),3.);
 b*=uT.y*smoothstep(uS,uS-.7,w.y);float px=aP.w/q.w*uT.z,m=1.7,s=max(px,m);b*=min(1.,px*px/(m*m));vec2 u=q.xy/q.w*.5+.5;float z=textureLod(uZ,clamp(u,0.,1.),0.).r;if(q.w<.05||b<.003||q.z/q.w*.5+.5>z+2e-5){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}gl_PointSize=min(s,uT.w);vC=c*c*b;}`;
const FB = `in vec3 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;o=vec4(vC*(1.-r)*(.22+3.6*exp(-r*14.)),0.);}`;
// 道の灯り。aP: 位置と大きさ、aC: 色と、道のりの位置。uB: 先頭と、しんがりの道のり
const VE = FRAME + UTIL + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform sampler2D uZ;uniform vec4 uT;uniform vec4 uB;out vec3 vC;
void main(){vec4 q=uVP*vec4(aP.xyz,1.);gl_Position=q;float d=aC.w,b=smoothstep(uB.x+uB.z,uB.x+4.,d)*smoothstep(uB.y-6.,uB.y,d);b*=(.35+.9*exp(-3.*fract(uT.x*.5-d*.07)))*uT.y;float px=aP.w/q.w*uT.z,m=1.7;b*=min(1.,px*px/(m*m));vec2 u=q.xy/q.w*.5+.5;float z=textureLod(uZ,clamp(u,0.,1.),0.).r;if(q.w<.05||b<.004||q.z/q.w*.5+.5>z+4e-5){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}gl_PointSize=min(max(px,m),uT.w);vC=aC.rgb*aC.rgb*b;}`;
const vao = (d, n, dyn) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 16, i * 16); } gl.bindVertexArray(null); return [v, b]; };
export class Bulbs {
  constructor(G) { // G[i][k]: i 台目の、k 番目の部品（0 は本体）につく電球。1 個 12 数
    const F = []; this.at = G.map(L => L.map(a => { const n = a.length / 12, o = F.length / 12; for (const [, i] of Array.from({ length: n }, (_, i) => [i * .618033988749 % 1, i]).sort((x, y) => x[0] - y[0])) for (let j = 0; j < 12; j++) F.push(a[i * 12 + j]); return [o, n]; })); // 遠くでは数を減らして描く。片寄らないように、順番を混ぜておく
    this.n = F.length / 12; [this.v] = vao(new Float32Array(F), 3); this.p = new Prog('山車の電球', VB, FB);
    const E = [], C = [[1, .80, .46], [.52, .82, 1]]; for (let d = 6, k = 0; d < LEN - 6; d += 1.5, k++) { const a = road(d - .3), b = road(d + .3), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, p = road(d); for (const s of [1, -1]) E.push(p[0] + nx * s * (HW + .85), .035, p[1] + nz * s * (HW + .85), .17, ...C[k & 1], d); } this.ne = E.length / 8; [this.ve] = vao(new Float32Array(E), 2); this.pe = new Prog('道の灯り', VE, FB);
  }
  ready() { return this.p.done() && this.pe.done(); }
  // L: [{ i, M: [行列], on 明るさ, up 点灯の高さ, d 目からの距離 }]、way: [先頭, しんがり, 明るさ]
  draw(r, L, beat, way) {
    const k = r.h * .5 / Math.tan(r.cam.fov / 2) * 2, mx = r.h * .5; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (L.length) { const p = this.p.use().tex('uZ', r.rt.z); gl.bindVertexArray(this.v); for (const e of L) { const [f, s] = e.d > 95 ? [.34, 1.75] : e.d > 48 ? [.6, 1.3] : [1, 1]; p.f('uT', beat, e.on, k * s, mx).f('uS', e.up); this.at[e.i].forEach(([o, n], j) => { if (n && e.M[j]) { p.m('uM', e.M[j]); gl.drawArrays(gl.POINTS, o, Math.ceil(n * f)); } }); } }
    if (way && way[2] > .01) { this.pe.use().tex('uZ', r.rt.z).f('uT', beat, way[2], k, mx).f('uB', way[0], way[1], 26, 0); gl.bindVertexArray(this.ve); gl.drawArrays(gl.POINTS, 0, this.ne); } gl.bindVertexArray(null);
  }
}

// ============ 粒 ============
// 種類 k: 0 紙ふぶき 1 花びら 2 ポップコーン 3 星くず（光る） 4 四つの光芒（光る） 5 シャボン玉
const VC = FRAME + UTIL + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;layout(location=2) in vec4 aK;uniform vec4 uP;uniform vec3 uLit;out vec4 vC;out vec4 vK;
void main(){vec4 q=uVP*vec4(aP.xyz,1.);gl_Position=q;float px=aP.w/max(q.w,.01)*uP.x,m=1.6;gl_PointSize=clamp(px,m,uP.y);bool g=aK.x>2.5&&aK.x<4.5;vC=vec4(aC.rgb*aC.rgb*(g?vec3(uP.z):uLit),aC.a*min(1.,px*px/(m*m)));vK=aK;if(q.w<.08||vC.a<.004){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;}}`;
const FC = UTIL + `in vec4 vC;in vec4 vK;uniform sampler2D uZ;out vec4 o;
void main(){if(gl_FragCoord.z>texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r)discard;vec2 p=gl_PointCoord*2.-1.;float c=cos(vK.y),s=sin(vK.y),f=cos(vK.z),a=0.,b=1.,l=1.;p=mat2(c,-s,s,c)*p;float r=length(p);
 if(vK.x<.5){vec2 e=abs(p)-vec2(.12+.6*abs(f),.5);a=smoothstep(.06,-.06,max(e.x,e.y));l=.72+.42*f;}
 else if(vK.x<1.5){p.x/=.35+.65*abs(f);float g=length(vec2(p.x*1.5,p.y))+.18*p.y;a=smoothstep(.86,.74,g);l=.86+.24*f-.12*p.y;}
 else if(vK.x<2.5){float g=atan(p.y,p.x),R=.72+.14*sin(g*3.+vK.w*9.)+.07*sin(g*5.+vK.w*4.);a=smoothstep(R,R-.12,r);l=1.05-.35*smoothstep(-.3,.8,p.y)+.1*sin(p.x*9.)*sin(p.y*8.);}
 else if(vK.x<3.5){a=sat(1.-r);a=a*a*a*1.6;b=0.;}
 else if(vK.x<4.5){vec2 q=abs(p);float e=sqrt(q.x)+sqrt(q.y);a=1.4*pow(max(1.-e,1e-4),.8)+.9*exp(-r*r*26.);b=0.;}
 else{float e=smoothstep(1.,.92,r);a=e*(.08+.75*smoothstep(.62,.97,r))+.8*smoothstep(.2,.05,length(p-vec2(-.36,-.4)));b=.6;}
 a=clamp(a,0.,3.);if(a<.004)discard;o=vec4(vC.rgb*l*a*vC.a,min(a,1.)*vC.a*b);}`;
const N = { mini: 130, low: 280, mid: 460, high: 700 };
export class Flakes {
  constructor(q) { const n = this.max = N[q.base] || 280; this.L = []; this.d = new Float32Array(n * 12); this.R = rng(4419); this.p = new Prog('紙ふぶき', VC, FC); [this.v, this.b] = vao(this.d, 3, 1); this.n = 0; }
  // o: { k, p, v, s 大きさ, c 色, L 寿命, g 重さ, dr 空気の重さ, w ひらひら }
  add(o) { if (this.L.length >= this.max) this.L.shift(); const R = this.R; this.L.push({ t: 0, r: R.r(0, TAU), f: R.r(0, TAU), vr: R.r(-2.5, 2.5), vf: R.r(3, 8), h: R(), g: 1, dr: 1.6, w: 1, L: 5, ...o, p: o.p.slice(), v: o.v.slice() }); }
  update(dt) {
    const L = this.L; let j = 0; for (const e of L) {
      e.t += dt; if (e.t > e.L) continue; const lie = e.p[1] <= .03 && e.g > 0; if (!lie) { const k = Math.exp(-e.dr * dt); e.v[0] *= k; e.v[2] *= k; e.v[1] = (e.v[1] - 9.8 * e.g * dt) * (e.g > .5 ? 1 : k); const w = e.w * .55; e.p[0] += (e.v[0] + Math.sin(e.t * 2.3 + e.h * 40) * w) * dt; e.p[1] += e.v[1] * dt; e.p[2] += (e.v[2] + Math.cos(e.t * 1.9 + e.h * 60) * w) * dt; e.r += e.vr * dt; e.f += e.vf * dt; if (e.p[1] < .03 && e.g > 0) { if (e.k === 2 && e.v[1] < -1.2) { e.p[1] = .035; e.v[1] *= -.34; } else { e.p[1] = .025; e.L = Math.min(e.L, e.t + 2.2); } } } L[j++] = e;
    } L.length = j;
    const d = this.d; for (let i = 0; i < j; i++) { const e = L[i], o = i * 12, a = Math.min(1, e.t * 8) * clamp((e.L - e.t) * (e.k > 2 ? 1.2 : 2)); d[o] = e.p[0]; d[o + 1] = e.p[1]; d[o + 2] = e.p[2]; d[o + 3] = e.s * (e.k === 4 ? .6 + .5 * Math.sin(e.t * 9 + e.h * 20) : 1); d[o + 4] = e.c[0]; d[o + 5] = e.c[1]; d[o + 6] = e.c[2]; d[o + 7] = a; d[o + 8] = e.k; d[o + 9] = e.r; d[o + 10] = e.f; d[o + 11] = e.h; } this.n = j; this.dirty = 1;
  }
  draw(r) {
    if (!this.n) return; if (this.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.d, 0, this.n * 12); this.dirty = 0; } const L = r.L, lit = L.color.map((c, i) => c * (.18 + .1 * Math.max(0, L.light[1])) + [.55, .7, .9][i] * (1 - L.night) * .9 + [.34, .27, .20][i] * L.lamps); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.p.use().tex('uZ', r.rt.z).f('uP', r.h * .5 / Math.tan(r.cam.fov / 2) * 2, r.h * .3, 1.2 + 2.4 * (1 - L.lamps), 0).f('uLit', ...lit); gl.bindVertexArray(this.v); gl.drawArrays(gl.POINTS, 0, this.n); gl.bindVertexArray(null);
  }
}

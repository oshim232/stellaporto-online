// 園内の人とマスコット：cast/figures.json の形を GPU スキニングで動かす。来園者・係員・主人公・マスコットで共用
import { gl, Prog, tex } from './gl.js';
import { FRAME, UTIL } from './glsl.js';
import { decode, PS } from './cast.js';
import { PI, TAU, clamp, mix, rng, smooth } from './math.js';

// 骨: 0腰 1胸 2頭 3左上腕 4左前腕 5右上腕 6右前腕 7左腿 8左脛 9左足 10右腿 11右脛 12右足 13尾 14左耳など 15右耳など（左＝+x）
export const NB = 16, ROW = 64, PALW = 128;
const PAR = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 8, 0, 10, 11, 0, 2, 2];

// --- 形の読み込み（一度読んだら、描画を組み立て直しても使い回す） ---
let CAST = null, job = null;
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }, rgb = c => [lin(c >> 16 & 255), lin(c >> 8 & 255), lin(c & 255)];
async function pull(on) {
  const url = new URL('../cast/figures.json', import.meta.url); let err = null;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); if (!r.body || !r.body.getReader) return await r.json(); const rd = r.body.getReader(), A = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; A.push(value); n += value.length; on.k = Math.min(1, n / 3.78e6); }
      const b = new Uint8Array(n); let o = 0; for (const a of A) { b.set(a, o); o += a.length; } return JSON.parse(new TextDecoder().decode(b));
    } catch (e) { err = e; await new Promise(r => setTimeout(r, 700 * (i + 1))); }
  }
  const e = new Error('人の形を読み込めませんでした（' + String(err && err.message || err).slice(0, 60) + '）'); e.net = true; throw e;
}
export function loadCast() { if (!CAST && !job) { job = { k: 0 }; job.p = pull(job).then(a => { CAST = { raw: a, by: {} }; }, e => { job = null; throw e; }); job.p.catch(() => { }); } return job; }
const hold = (J, a, b, c) => { const d = (i, j) => [J[j * 3] - J[i * 3], J[j * 3 + 1] - J[i * 3 + 1], J[j * 3 + 2] - J[i * 3 + 2]], u = d(a, b), v = d(b, c); return (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1) < .86; }; // 見本で腕を曲げて物を持っている
function prepare(f) {
  const J = new Float32Array(f.J.map(v => v * f.px)), leg = J[7 * 3 + 1], c = MASCOT[f.id], hum = !c; const F = { id: f.id, S: f.px, J, H: f.H * f.px, kid: !!f.kid, sit: !!f.sit, hum, c, par: PAR, lod: decode(f), eye: hum ? J[7] + 23 * f.px : 1.35, r: hum ? .3 : .42, bl: f.bl, bc: rgb(f.bc) };
  if (hum) { F.A = f.kid ? .56 : .42; F.pl = 2 * leg * Math.sin(F.A) / PI * .97; F.k = clamp(leg / .85, .5, 1.1); F.hl = hold(J, 3, 4, 14); F.hr = hold(J, 5, 6, 15); F.seat = (f.kid ? .078 : .1); } else { F.par = PAR.slice(); for (const [k, v] of Object.entries(c.par || {})) F.par[k] = v; for (const [k, v] of Object.entries(c.at || {})) for (let i = 0; i < 3; i++) if (v[i] !== null) J[k * 3 + i] = v[i] * f.px; F.A = .5; F.pl = .15; F.k = .5; }
  const P = F.pal = new Float32Array(PALW * 4); f.pal.forEach((p, i) => { const o = i * 16; P.set(rgb(p[0]), o); P[o + 3] = p[1]; P.set(rgb(p[2]), o + 4); P[o + 7] = p[3]; P.set(p.slice(4, 8), o + 8); P.set(rgb(p[7]), o + 12); }); return F;
}

// --- 描画 ---
const VS = FRAME + `
layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform mat4 uMVP;uniform highp sampler2D uBone;uniform int uBase;uniform vec2 uSc;
out vec3 vP;out vec3 vN;out vec3 vR;out vec3 vM;out vec3 vA;
mat3x4 bm(int r,int b){int c=b*3;return mat3x4(texelFetch(uBone,ivec2(c,r),0),texelFetch(uBone,ivec2(c+1,r),0),texelFetch(uBone,ivec2(c+2,r),0));}
vec3 on(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);return normalize(n);}
void main(){int r=uBase+gl_InstanceID,b=int(aQ.z+.5),b1=b/16,b0=b-b1*16;float w=aQ.w/30.;mat3x4 m=bm(r,b0)*(1.-w);if(w>0.)m+=bm(r,b1)*w;vP=vec4(aP.xyz*uSc.x,1.)*m;vM=on((aQ.xy-128.)/50.);vN=vec4(vM,0.)*m;vR=aP.xyz*uSc.y;float ao=floor(aP.w/64.);vA=vec3(ao/15.,aP.w-ao*64.,texelFetch(uBone,ivec2(48,r),0).x);gl_Position=uMVP*vec4(vP,1.);}`;
const VSD = `layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform mat4 uMVP;uniform highp sampler2D uBone;uniform int uBase;uniform vec2 uSc;mat3x4 bm(int r,int b){int c=b*3;return mat3x4(texelFetch(uBone,ivec2(c,r),0),texelFetch(uBone,ivec2(c+1,r),0),texelFetch(uBone,ivec2(c+2,r),0));}void main(){int r=uBase+gl_InstanceID,b=int(aQ.z+.5),b1=b/16,b0=b-b1*16;float w=aQ.w/30.;mat3x4 m=bm(r,b0)*(1.-w)+bm(r,b1)*w;gl_Position=uMVP*vec4(vec4(aP.xyz*uSc.x,1.)*m,1.);}`;
// 色の表: 1色 4 画素（色+質感、2色目+柄、柄の寸法、3色目）。柄は静止姿勢での位置（見本画像の 1px 単位）から描く
const FS = FRAME + UTIL + `#define sat3(x) clamp(x,vec3(0),vec3(1))
in vec3 vP;in vec3 vN;in vec3 vR;in vec3 vM;in vec3 vA;uniform highp sampler2D uPal;uniform sampler2D uNoise;uniform int uRow;uniform vec4 uBl[2];uniform vec3 uBlC;
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
float fl(vec2 p,vec2 c,float R,float pet,out float core){vec2 g=floor(p/c.x);float hit=0.;core=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 k=g+vec2(i,j);float ox=mod(abs(k.y),2.)>.5?.5:0.;vec2 q=p-(k+.5+vec2(ox,0)+(vec2(h12(k),h12(k.yx+7.))-.5)*.35)*c.x;float r=length(q),a=atan(q.y,q.x)+h12(k+vec2(3,9))*6.283;float s=R*(.8+.4*h12(k+vec2(11,5)));if(r<s*(.42+.58*sqrt(abs(cos(a*pet*.5))))){hit=1.;if(r<s*.17)core=1.;}}return hit;}
void main(){int p=int(vA.y+.5)*4;vec4 t0=texelFetch(uPal,ivec2(p,uRow),0),t1=texelFetch(uPal,ivec2(p+1,uRow),0),q=texelFetch(uPal,ivec2(p+2,uRow),0);vec3 c=t0.rgb,c2=t1.rgb,c3=texelFetch(uPal,ivec2(p+3,uRow),0).rgb,N=normalize(vN);int mt=int(t0.a+.5),pt=int(t1.a+.5);float ao=vA.x,sg=vR.z>0.?1.:-1.;
 vec2 u=abs(vM.x)>.75?vR.zy:abs(vM.y)>.85?vR.xz:vR.xy;vec3 fw=fwidth(vR);float px=max(fw.x,max(fw.y,fw.z)); // px: 画面の1画素が見本の何画素か
 #define FADE(P) (1.-smoothstep(.22,.6,px/(P)))
 if(pt==1)c=mix(c,c2,smoothstep(q.x,q.y,vR.y));
 else if(pt==2){float t=(vR.x*sin(radians(q.w))+vR.y*cos(radians(q.w)))/q.x+q.z,f=fract(t),e=px/q.x*.7;c=mix(c,c2,smoothstep(-e,e,f)*smoothstep(q.y+e,q.y-e,f)+smoothstep(1.-e,1.+e,f));}
 else if(pt==3){vec2 f=fract(u/q.x),e=vec2(px/q.x*.7);vec2 b=smoothstep(.44+e,.44-e,f);c=mix(c,c2,(b.x+b.y)*.5*q.y);vec2 l=smoothstep(.04+e,.04-e,abs(f-.72));c=mix(c,c3,.42*max(l.x,l.y));}
 else if(pt==4){vec2 k=vec2(vR.x/q.x,(vR.y-q.z)/q.y);float a=k.x+k.y,b=k.x-k.y;if(abs(k.x)<2.4&&abs(k.y)<2.&&vR.z>0.){float m=mod(abs(floor(a)),2.)+2.*mod(abs(floor(b)),2.);c=m<.5?c2:m<1.5?mix(c,c2,.35):m<2.5?c3:mix(c,vec3(.09,.05,.07),.55);}}
 else if(pt==5){vec2 g=abs(fract(vec2(u.x+u.y,u.x-u.y)/q.x)-.5);c*=mix(.9,.62+.38*smoothstep(0.,.16,.5-max(g.x,g.y)),FADE(q.x*.3));}
 else if(pt==6)c*=mix(.93,.80+.24*sin(fract((q.z>0.?u.y:u.x)/q.x)*PI),FADE(q.x));
 else if(pt==7){float k0,k1;vec2 o=vec2(vR.z<0.?37.:0.,0);float a=fl(u+o,vec2(q.x),q.y,5.,k0),b=fl(u+o+vec2(q.x*.5+11.,q.x*.45),vec2(q.x),q.y*.62,3.,k1);if(b>0.)c=c3;if(a>0.)c=k0>0.?mix(c2,t0.rgb,.7):c2;}
 else if(pt==8){float r=q.y>0.?length(vR.xz-vec2(q.z,0)):vR.y;c*=mix(.94,.80+.22*sin(fract(r/q.x)*PI)+.07*sin(atan(vR.z,vR.x)*42.+floor(r/q.x)*2.4),FADE(q.x));}
 else if(pt==9){float t=fract(u.x/q.x)-.5;c*=mix(.96,.86+.2*sin((u.y/q.x)*3.45+t*5.)*(.5-abs(t))+.1*cos(t*6.2832),FADE(q.x));}
 else if(pt==11)c=mix(c,c2,smoothstep(-1.,1.,(q.x-q.y*vR.x*vR.x-vR.y)/q.z)*smoothstep(q.w-9.,q.w+9.,vR.z));
 else if(pt==12){vec2 d=vec2(abs(vR.x)-q.x,vR.y-q.y)/q.zw;c=mix(c,c2,(1.-smoothstep(.72,1.12,length(d)))*smoothstep(-4.,8.,vR.z));}
 float r=.86,me=0.,em=0.,mi=0.,dk=0.;int sm=2;vec4 n1=texture(uNoise,u*.0125+vR.z*.004),n2=texture(uNoise,u*.0041+vR.z*.003);
 if(mt==0){r=.52;mi=1.;c*=.97+.06*n2.b;}else if(mt==1){r=.93;mi=.3;c*=.91+.17*n1.b;}else if(mt==2){c*=.94+.11*n1.b;}else if(mt==3){r=.93;c*=mix(1.,.90+.16*abs(sin(u.x*1.4+.9*abs(sin(u.y*1.1)))),FADE(2.2));}else if(mt==4){r=.9;c*=.86+.27*texture(uNoise,u*vec2(.03,.009)).b;}
 else if(mt==5){r=.44;sm=0;c*=.94+.11*n1.b;}else if(mt==6){r=.27;me=.68;sm=0;c*=vec3(1.1,.94,.74);}else if(mt==7){r=.14;sm=0;if(max(c.r,max(c.g,c.b))<.05){r=.34;dk=1.;}}else if(mt==8){r=.06;sm=0;}else if(mt==9){r=.42;sm=0;}else if(mt==10){r=.82;c*=.86+.25*n1.b;}
 else if(mt==11){r=.46;mi=.35;c*=.80+.40*texture(uNoise,vec2(atan(vR.x,vR.z+6.)*1.6,vR.y*.004)).b;}else if(mt==12){r=.17;mi=1.;c*=mix(vec3(.96,1.,1.05),vec3(1.06,.97,1.04),.5+.5*sin(dot(vM,vec3(4,6,3))+vR.y*.05));}
 else if(mt==13){r=.96;c*=.80+.36*n1.b;N=normalize(N+(n1.brg-.5)*.45*FADE(3.));}else if(mt==14){r=.92;c*=mix(.94,.80+.24*abs(sin(u.x*.9)),FADE(3.4));}else if(mt==15){sm=0;r=.4;em=mix(.7,7.,uSunC.w);}else if(mt==16){r=.3;me=1.;sm=0;}
 if((mt==0||mt==1||mt==9||mt==12)&&vR.z>0.)for(int k=0;k<2;k++){vec4 b=uBl[k];if(b.z>0.){float d=dot(vR.xy-b.xy,vR.xy-b.xy)/(b.z*b.z);c=mix(c,uBlC,b.w*exp(-d*d*1.1));}}
 float d=ign(gl_FragCoord.xy,uJit.z)-.5;g0=vec4(sqrt(sat3(c))+d/255.,dk>0.?.12:mix(.32,1.,ao)); // 黒い目は空の映り込みを抑えて、見本のようにくっきり見せる
 g1=vec4(octE(N),r,float(sm)/3.);g2=vec4(me,encE(em),mi,floor(vA.z+.5)/255.);}`;

// --- 姿勢 ---
const G = []; for (let i = 0; i < NB; i++) G.push(new Float32Array(12)); const L = new Float32Array(9);
const rx = (a, b, c, o) => { // オイラー角 (a:前後 b:ひねり c:左右) → 3x3
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); // R = Ry*Rx*Rz
  o[0] = cb * cc + sb * sa * sc; o[1] = -cb * sc + sb * sa * cc; o[2] = sb * ca; o[3] = ca * sc; o[4] = ca * cc; o[5] = -sa; o[6] = -sb * cc + cb * sa * sc; o[7] = sb * sc + cb * sa * cc; o[8] = cb * ca; return o;
};
function bone(F, i, a, b, c) { const J = F.J, j = i * 3, p = G[F.par[i]], g = G[i]; if (!a && !b && !c) { g.set(p); return; } rx(a, b, c, L); for (let r = 0; r < 3; r++) { const q = r * 4, A = p[q], B = p[q + 1], C = p[q + 2], x = A * L[0] + B * L[3] + C * L[6], y = A * L[1] + B * L[4] + C * L[7], z = A * L[2] + B * L[5] + C * L[8]; g[q] = x; g[q + 1] = y; g[q + 2] = z; g[q + 3] = p[q + 3] + (A * J[j] + B * J[j + 1] + C * J[j + 2]) - (x * J[j] + y * J[j + 1] + z * J[j + 2]); } }
function root(F, x, y, z, a, b, c, s, sq = 1) { const J = F.J, g = G[0], w = s / Math.sqrt(sq); rx(a, b, c, L); for (let r = 0; r < 3; r++) { const q = r * 4; g[q] = L[r * 3] * w; g[q + 1] = L[r * 3 + 1] * s * sq; g[q + 2] = L[r * 3 + 2] * w; g[q + 3] = (r ? r === 1 ? y : z : x) - (g[q] * J[0] + g[q + 1] * J[1] + g[q + 2] * J[2]); } }
// 来園者・係員。st: {x,y,z,yaw,s,ph,sp,run,pose,t,seed}
function human(st, F, out, o) {
  const J = F.J, s = st.s, ph = st.ph, w = clamp(st.sp / 1.1), rn = st.run || 0, t = st.t, sd = st.seed, sn = Math.sin(ph), cs = Math.cos(ph), br = Math.sin(t * 1.5 + sd * 9) * .5, A = mix(F.A * Math.min(1, .45 + st.sp * .4), F.A + .34, rn) * w, sit = st.pose === 'sit' || st.pose === 'up' || st.pose === 'ride', kn0 = J[8 * 3 + 1], th = J[7 * 3 + 1] - kn0; const bob = (-.022 * Math.cos(ph * 2) - .012) * w * (1 + rn * 1.3) * F.k, sa = clamp((.465 / s + F.seat - kn0) / th, 0, .22);
  const dn = st.pose === 'dance' ? Math.sin(t * 6.4) : 0, bow = st.pose === 'bow' ? smooth(0, .5, st.pt || 0) * (1 - smooth(1.5, 2.1, st.pt || 0)) : 0, lean = (.03 + rn * .16) * w + (st.lean || 0), roll = cs * (F.kid ? .05 : .035) * w + dn * .09; root(F, st.x + Math.cos(st.yaw) * (cs * .018 * w + dn * .05), st.y + (sit ? .465 + F.seat * s : (J[1] + bob + Math.abs(Math.sin(t * 6.4)) * (dn ? .035 : 0)) * s), st.z - Math.sin(st.yaw) * (cs * .018 * w + dn * .05), lean, st.yaw + sn * .07 * w, roll, s);
  bone(F, 1, -lean * .5 + br * .008 + (sit ? -.04 : 0) + bow * .62, -sn * .13 * w, -roll * .8); bone(F, 2, -lean * .4 + (st.nod || 0) + br * .012 + bow * .34, (st.look || 0) + sn * .05 * w, Math.sin(t * .7 + sd * 13) * .02);
  const leg = (h, p, side) => { if (st.pose === 'ride') { bone(F, h, -1.02, side * .3, side * .44); bone(F, h + 1, 1.28, 0, 0); bone(F, h + 2, .1, 0, 0); return; } if (sit) { bone(F, h, sa - PI / 2 + .02 * br, side * .05, 0); bone(F, h + 1, PI / 2 - sa - .06 + .1 * Math.sin(sd * 7 + side) + (F.kid ? .16 * Math.sin(t * 2.2 + side + sd * 5) : 0), 0, 0); bone(F, h + 2, .06, 0, 0); return; } const a = Math.sin(p), sw = Math.max(0, Math.cos(p)), hip = -(A * a + .06 * w) + rn * -.12, kn = (.05 + mix(.95, 1.45, rn) * Math.pow(sw, 1.6) + .16 * Math.max(0, a) * Math.max(0, -Math.cos(p))) * w; bone(F, h, hip, -sn * .07 * w, -roll); bone(F, h + 1, kn, 0, 0); bone(F, h + 2, (-.22 * Math.max(0, a) * Math.max(0, .35 - Math.cos(p)) + .5 * Math.pow(Math.max(0, -a), 1.5) * (1 - sw * .6)) * w - (1 - w) * (hip + kn + lean) * .9, 0, 0); }; leg(7, ph, 1); leg(10, ph + PI, -1);
  // 腕は見本の下ろした形から振る。物を持っている腕はほとんど動かさない
  const E = mix(.2, 1.4, rn), arm = (a, p, side, keep) => {
    if (keep) { bone(F, a, Math.sin(p) * .05 * w + br * .02, 0, 0); bone(F, a + 1, br * .03 - .03 * Math.max(0, Math.sin(p)) * w, 0, 0); return; } let sx = Math.sin(p) * mix(.40, .8, rn) * w, sz = 0, sy = 0, el = -(E * w + .2 * Math.max(0, Math.sin(p)) * w + .06), ey = 0; const q = st.pose;
    if (q === 'wave' && side < 0) { sx = -2.62; sz = -.12; el = -.5; ey = Math.sin(t * 7 + sd * 5) * .5; } else if (q === 'photo') { sx = -1.12; sy = -side * .46; el = -1.05; } else if (q === 'sit') { sx = -.42; el = -.62; sy = -side * .16; } else if (q === 'talk' && side < 0) { const k = .5 + .5 * Math.sin(t * 1.9 + sd * 11); sx = -.3 - .3 * k; el = -1.1 - .35 * k; sy = .25; } else if (q === 'hold' && side > 0) { sx = -.5; el = -1.35; sy = -.2; } else if (q === 'point' && side < 0) { sx = -1.4; el = -.1; sy = .25; } else if (q === 'clap') { const k = .5 + .5 * Math.sin(t * 15); sx = -1.12; sy = -side * (.34 + .2 * k); el = -1.0; } else if (q === 'bow') { sx = -.06; } else if (q === 'dance') { const k = Math.sin(t * 6.4 + (side > 0 ? 0 : PI)); sx = -1.75 - .75 * k; sz = side * (.34 + .16 * k); el = -.75; } else if (q === 'ride') { sx = -.95; sy = -side * .3; el = -.72; } else if (q === 'cheer' || q === 'up') { sx = -2.75 + .15 * Math.sin(t * 6 + sd * 4); sz = side * .1; el = -.3; }
    bone(F, a, sx - lean * .3, sy, sz); bone(F, a + 1, el, ey, 0); }; arm(3, ph, 1, F.hl); arm(5, ph + PI, -1, F.hr);
  G[13].set(G[0]); G[14].set(G[2]); G[15].set(G[2]); for (let i = 0; i < NB; i++) out.set(G[i], o + i * 12);
}
// マスコット。st.gr: あいさつの度合い 0..1、st.look / st.nod: 相手のほうを見る
function mascot(st, F, out, o) {
  const c = F.c, s = st.s, t = st.t + st.seed * 20, g = st.gr || 0, w = clamp(st.sp / 1), ph = st.ph, hop = g * Math.abs(Math.sin(t * 4.4)) * (c.hop === undefined ? .07 : c.hop) + w * Math.abs(Math.sin(ph)) * (c.leg ? .045 : .09), fy = c.fly ? c.fly + .05 * Math.sin(t * 1.15) : 0, sq = 1 + .010 * Math.sin(t * 2) + (hop ? .05 * (Math.abs(Math.sin(g > w ? t * 4.4 : ph)) - .55) * Math.max(g, w) : 0), roll = w * Math.cos(ph) * .11 + .014 * Math.sin(t * 1.1) + g * .075 * Math.sin(t * 4.4);
  root(F, st.x, st.y + (F.J[1] * sq + hop + fy) * s, st.z, .05 * w * (1 + (st.run || 0) * 2), st.yaw + Math.sin(ph) * .06 * w, roll, s, sq); for (let i = 1; i < NB; i++) { const m = c.b[i]; let a = 0, b = 0, d = 0; if (m) { const v = Math.sin(t * m[1] + (m[2] || 0)) * (1 + g * (m[3] || 0)) * (1 + w * .6); a = m[0][0] * v; b = m[0][1] * v; d = m[0][2] * v; if (m[4]) { const k = m[5] ? Math.sin(t * m[5]) : 0, f = m[6]; a += g * (m[4][0] + (f ? f[0] * k : 0)); b += g * (m[4][1] + (f ? f[1] * k : 0)); d += g * (m[4][2] + (f ? f[2] * k : 0)); } } if (i === 1) d -= roll * .5; if (i === 2) { a += (st.nod || 0) - .02 * w; b += (st.look || 0) * (c.neck || .8); d -= roll * .4; } if (w && c.leg && (i === 7 || i === 9 || i === 10 || i === 12)) { const L7 = i < 10 ? 1 : -1, z = Math.sin(ph) * L7 * .62 * w; if (i === 7 || i === 10) { if (c.leg > 1) a -= z; } else a += c.leg > 1 ? z * .5 : -z; } bone(F, i, a, b, d); }
  for (let i = 0; i < NB; i++) out.set(G[i], o + i * 12);
}
// st.mat があれば乗り物に乗っている人：原点で姿勢を作ってから、乗り物の行列で運ぶ
export function pose(st, out, o) {
  const f = st.f.hum ? human : mascot, m = st.mat; if (!m) return f(st, st.f, out, o); const k = [st.x, st.y, st.z, st.yaw]; st.x = st.y = st.z = st.yaw = 0; f(st, st.f, out, o); [st.x, st.y, st.z, st.yaw] = k;
  for (let i = 0; i < NB; i++) { const q = o + i * 12; for (let c = 0; c < 4; c++) { const a = out[q + c], b = out[q + 4 + c], d = out[q + 8 + c]; for (let r = 0; r < 3; r++) out[q + r * 4 + c] = m[r] * a + m[4 + r] * b + m[8 + r] * d + (c === 3 ? m[12 + r] : 0); } }
}
// マスコットの動き。b: 骨ごとに [振れ幅 xyz, 速さ, ずれ, あいさつで増す割合, あいさつの姿勢 xyz, そのときの振りの速さ, 振れ幅 xyz]
// par: 骨のつながり  at: 骨の位置(px)  leg: 1 足だけ 2 脚ごと動かして歩ける  fly: 浮く高さ(m)
const B = (...a) => Object.fromEntries(a);
export const MASCOT = {
  m01: { leg: 1, par: { 8: 1, 9: 0, 11: 1, 12: 0 }, at: { 9: [null, 52, 4], 12: [null, 52, 4] }, b: B([2, [[.02, .03, .035], 1.3, 0, 1.2]], [4, [[.05, 0, 0], 1.1, 0, 1, [0, 0, .10], 4.4, [0, 0, .22]]], [6, [[.05, 0, 0], 1.1, 1, 1, [0, 0, -.10], 4.4, [0, 0, .22]]], [8, [[0, 0, .16], .9, 0, 1.4, [0, 0, 0], 4.4, [0, 0, .5]]], [13, [[.05, .22, 0], 1.7, 0, 1.6]], [14, [[0, 0, .05], 2.3]], [15, [[0, 0, -.05], 2.3]]) },
  m02: { leg: 2, b: B([1, [[.012, 0, 0], 2]], [2, [[.02, .03, .045], 1.1, .6, 1.2]], [4, [[.05, 0, 0], 1.3, 0, 0, [-.14, .1, 0], 4.4, [.07, 0, 0]]], [6, [[.05, 0, 0], 1.3, .5, 0, [-.14, -.1, 0], 4.4, [.07, 0, 0]]], [13, [[.05, .20, .05], 1.5, 0, 1.8]], [14, [[.05, 0, .05], 1.9, 0, 1.6]], [15, [[.05, 0, -.05], 1.9, .4, 1.6]]) },
  m03: { leg: 1, par: { 9: 0, 12: 0 }, at: { 9: [null, 50, 4], 12: [null, 50, 4] }, b: B([2, [[.02, .04, .03], 1.2, 0, 1]], [3, [[.03, 0, .05], 1.4, 0, 0, [-.2, 0, 1.75], 8, [0, 0, .34]]], [4, [[0, 0, .05], 2, 0, 0, [0, 0, .25]]], [6, [[.07, 0, .05], 1.6, 0, 1.2, [-.18, 0, 0]]]) },
  m04: { leg: 2, hop: .11, b: B([1, [[.012, .03, .02], 1.6]], [3, [[0, .05, .05], 1.8, 0, 0, [0, 0, .42], 9, [0, 0, .24]]], [5, [[0, .05, -.05], 1.8, .4, 0, [0, 0, -.42], 9, [0, 0, .24]]], [14, [[.03, 0, .04], 1.7, 1, 1.5]]) },
  m05: { hop: .05, par: { 14: 1, 15: 1 }, b: B([1, [[.015, 0, .012], 1.2]], [3, [[0, 0, .10], 1.9, 0, 0, [0, 0, .5], 8, [0, 0, .4]]], [5, [[0, 0, -.10], 1.9, 0, 0, [0, 0, -.5], 8, [0, 0, .4]]], [13, [[.10, .05, 0], 1.6, 0, 2]], [14, [[.03, 0, .06], 2.1, 0, 1.5]]) },
  m06: { hop: .03, par: { 8: 0, 9: 0, 11: 0, 12: 0, 14: 0, 15: 0 }, b: B([2, [[.02, .04, .04], 1.1, 0, 1]], [3, [[.06, .05, .06], 1.5, 0, 0, [0, 0, .35], 7, [0, 0, .28]]], [5, [[.05, .08, .08], 1.3, 1, 1, [0, 0, -.25], 5, [0, 0, .2]]], [7, [[.02, .07, .02], 1.2, 2, 1]], [8, [[.02, .06, .02], 1, 3, 1]], [9, [[.02, .08, .02], 1.4, 4, 1]], [10, [[.02, .07, .02], 1.1, 5, 1]], [11, [[.02, .06, .02], 1.2, 6, 1]], [12, [[.02, .08, .02], 1.3, 1, 1]], [14, [[.02, .07, .02], .9, 2, 1]], [15, [[.02, .07, .02], .9, 5, 1]]) },
  m07: { b: B([2, [[.025, .04, .05], 1.4, 0, 1.2]], [14, [[.05, 0, .06], 1.9, 0, 0, [0, 0, .3], 8.8, [0, 0, .25]]], [15, [[.05, 0, -.06], 1.9, 0, 0, [0, 0, -.3], 8.8, [0, 0, -.25]]], [13, [[0, .28, 0], 5, 0, 1.2]]) },
  m08: { hop: .03, b: B([2, [[.03, .05, .03], .8, 0, 1, [.12, 0, 0]]], [3, [[.03, 0, .03], 1, 0, 0, [-.1, 0, .5], 5, [0, 0, .3]]], [5, [[.03, 0, .03], 1, 1]], [13, [[0, .2, 0], 2]]) },
  m09: { b: B([2, [[.02, .04, .04], 1.3, 0, 1]], [3, [[.05, 0, .05], 1.5, 0, 0, [-.3, 0, 1.9], 8.5, [0, 0, .32]]], [5, [[.05, 0, -.05], 1.5, 1]], [14, [[.05, 0, .06], 1.6, 0, 0, [0, 0, .16], 8.8, [0, 0, .16]]], [15, [[.05, 0, -.06], 1.6, .4, 0, [0, 0, -.16], 8.8, [0, 0, -.16]]]) },
  m10: { hop: .03, b: B([2, [[.02, .10, .05], .9, 0, 1]], [4, [[.05, .03, 0], .8, 0, 0, [-.18, .1, 0]]], [5, [[.03, 0, -.05], 1.4, 0, 0, [0, 0, -.6], 7, [0, 0, .35]]], [14, [[.10, 0, .10], 1.7, 0, 2]]) },
  m11: { b: B([2, [[.02, .04, .05], 1.5, 0, 1]], [4, [[.05, 0, .03], 1.5, 0, 0, [-.10, 0, .06], 4.4, [.08, 0, 0]]], [6, [[.10, 0, .05], 3, 0, 0, [-1.1, 0, -.3], 8.8, [.35, 0, .2]]], [13, [[.04, .16, .04], 1.6, 0, 1.6]], [14, [[0, 0, .05], 2.1, 0, 2]], [15, [[0, 0, -.05], 2.1, 0, 2]]) },
  m12: { fly: .17, hop: .05, par: { 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1 }, b: B([1, [[.03, .05, .03], 1.1]], [2, [[.02, .03, .03], 1.1, .8, 1]], [3, [[.05, .06, .14], 1.3, 0, 1.4]], [5, [[.05, .06, -.14], 1.3, .3, 1.4]], [7, [[.12, 0, .08], 1.2, 1, 1]], [8, [[.10, 0, .10], 1.1, 2, 1]], [9, [[.12, 0, .06], 1.3, 3, 1]], [10, [[.12, 0, -.08], 1.2, 1.6, 1]], [11, [[.10, 0, -.10], 1.1, 2.6, 1]], [12, [[.12, 0, -.06], 1.3, 3.6, 1]], [13, [[.12, 0, .05], 1.2, 4, 1]]) },
  m13: { hop: .02, par: { 8: 0, 11: 0 }, b: B([2, [[.02, .04, .03], 1.3, 0, 1]], [4, [[.05, 0, .05], 1.7, 0, 0, [-.45, 0, .1], 7, [.12, 0, .2]]], [6, [[.05, 0, -.05], 1.4, 1, 0, [-.2, 0, 0], 7, [.1, 0, .1]]], [7, [[.05, 0, .04], 2, 0, 1]], [8, [[.05, 0, .04], 2, 2, 1]], [10, [[.05, 0, .04], 2, 1, 1]], [11, [[.05, 0, .04], 2, 3, 1]], [14, [[.05, 0, .06], 1.6, 0, 1.5]]) },
  m14: { par: { 14: 4 }, b: B([2, [[.02, .04, .04], 1.1, 0, 1]], [4, [[.03, 0, .03], 1.2, 0, 1]], [6, [[.03, 0, .03], 1.2, 1, 0, [-.55, 0, -.25], 8, [.1, .1, .35]]], [13, [[0, .15, 0], 3]], [14, [[.03, 0, .05], 1.4, 0, 1.6]]) },
  m15: { hop: .02, par: { 15: 1 }, b: B([1, [[.012, 0, .02], .9]], [4, [[.05, 0, .04], 1.2, 0, 1]], [6, [[.05, 0, .04], 1.1, 1, 0, [0, 0, -.12], 7, [0, .1, .14]]], [13, [[.05, .10, 0], 1.4, 0, 2, [.12, 0, 0]]], [14, [[.06, 0, .07], 1.8, 0, 2]], [15, [[.05, 0, .05], 1.3]]) },
  m16: { hop: .03, par: { 8: 13 }, b: B([2, [[.02, .05, .05], 1.1, 0, 1]], [4, [[.05, 0, 0], 1.2, 0, 0, [-.2, 0, 0], 4.4, [.07, 0, 0]]], [6, [[.05, 0, 0], 1.2, .3, 0, [-.2, 0, 0], 4.4, [.07, 0, 0]]], [13, [[.03, .10, .05], 1.1, 0, 1.8]], [8, [[.05, .1, .12], 1.6, 1, 1.5]], [14, [[0, .14, .04], 1.7, 0, 1.4]], [15, [[0, -.14, -.04], 1.7, 0, 1.4]]) },
};
const ANY = { hum: true, eye: 1.5, H: 1.6, pl: .24, r: .3 };

export class People {
  constructor(W, q) { this.W = W; this.q = q; this.max = 256; this.R = rng(1234); this.D = new Float32Array(ROW * 4 * this.max); this.t = tex({ w: ROW, h: this.max, fmt: 'rgba32f' }); this.p = new Prog('people', VS, FS); this.pd = new Prog('peopleD', VSD, `void main(){}`); this.list = []; this.batches = []; this.time = 0; this.gpu = {}; this.near = []; this.cap = q.base === 'mini' ? 12 : q.base === 'low' ? 18 : 99; this.f = 0; }
  // 形を組み立て、離れて見るときの形だけ先に送る。近くで見る形は、必要になったときに送る
  *build() { const raw = CAST.raw; let i = 0; for (const f of raw) { if (!CAST.by[f.id]) { CAST.by[f.id] = prepare(f); f.g = null; } yield ++i / raw.length * .8; } this.F = CAST.by; const ids = this.ids = Object.keys(this.F), P = new Float32Array(PALW * 4 * ids.length); ids.forEach((k, i) => { P.set(this.F[k].pal, PALW * 4 * i); }); this.pal = tex({ w: PALW, h: ids.length, fmt: 'rgba32f', data: P }); for (const k of ids) { this.gpu[k] = { row: ids.indexOf(k), l: [null, null, null] }; for (const l of [1, 2]) this.send(k, l); if (++i % 8 === 0) yield .8 + .2 * (i - raw.length) / ids.length; } for (const p of this.list) p.f = this.F[p.kind]; }
  send(k, l) { const m = this.F[k].lod[l], v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.vb, gl.STATIC_DRAW); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ib, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 12, 8); gl.bindVertexArray(null); return this.gpu[k].l[l] = { v, b, e, n: m.n, use: this.f }; }
  mesh(k, l) { const g = this.gpu[k]; let m = g.l[l]; if (!m) { m = this.send(k, l); if (l === 0) { this.near.push(k); if (this.near.length > this.cap) { let o = -1; this.near.forEach((n, i) => { const x = this.gpu[n].l[0]; if (x.use < this.f - 2 && (o < 0 || x.use < this.gpu[this.near[o]].l[0].use)) o = i; }); if (o >= 0) { const x = this.gpu[this.near[o]].l; gl.deleteVertexArray(x[0].v); gl.deleteBuffer(x[0].b); gl.deleteBuffer(x[0].e); x[0] = null; this.near.splice(o, 1); } } } } m.use = this.f; return m; }
  add(kind, o = {}) { const R = this.R, p = { kind, x: 0, y: 0, z: 0, yaw: 0, s: R.r(.97, 1.04), ph: R.r(0, TAU), sp: 0, t: R.r(0, 100), seed: R(), look: 0, f: this.F ? this.F[kind] : ANY, ...o }; this.list.push(p); return p; }
  turn(p, kind) { p.kind = kind; p.f = this.F[kind]; p.pm = null; }
  // 可視の人を距離別にまとめ、骨行列をテクスチャへ
  prepare(r, cam, pl) {
    this.f++; const D = this.D, B = {}; let n = 0; const e = cam.p, vis = []; for (const p of this.list) { if (p.hide) continue; const dx = p.x - e[0], dz = p.z - e[2], d = Math.hypot(dx, dz, p.y + 1 - e[1]); if (d > 120 * this.q.det + 20) continue; let inF = true; for (let k = 0; k < 4; k++) { const q = pl[k]; if (q[0] * p.x + q[1] * (p.y + .9) + q[2] * p.z + q[3] < -1.4) { inF = false; break; } } if (!inF && d > 16) continue; p.d = d; vis.push(p); } vis.sort((a, b) => a.d - b.d); if (vis.length > this.max) vis.length = this.max; for (const p of vis) { const K = this.q.det * (p.f.hum ? 1 : 1.5), l = p.hero || p.st ? 0 : p.d < 9 * K ? 0 : p.d < 30 * K ? 1 : 2; (B[p.kind + l] || (B[p.kind + l] = { k: p.kind, l, a: [] })).a.push(p); }
    this.batches = []; let id = 256; for (const b of Object.values(B)) { b.base = n; for (const p of b.a) { const o = n * ROW * 4; pose(p, D, o); let mid = 0; if (p.d < 60 && id > 140) { mid = --id; const cur = p.mat || rootM(p.x, p.y, p.z, p.yaw), pv = p.pm || cur; r.motion(mid, cur, pv); } p.pm = p.mat || rootM(p.x, p.y, p.z, p.yaw); D[o + 48 * 4] = mid; p.mid = mid; n++; } this.batches.push(b); }
    this.n = n; if (n) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, n, gl.RGBA, gl.FLOAT, D.subarray(0, n * ROW * 4)); }
  }
  draw(P, vp, r, min = 0, ok = null) { P.use().m('uMVP', vp).tex('uBone', this.t); if (!min) P.tex('uPal', this.pal).tex('uNoise', r.noise); for (const b of this.batches) { if (ok && !b.a.some(ok)) continue; const f = this.F[b.k], m = this.mesh(b.k, Math.max(b.l, min)); P.i('uBase', b.base).f('uSc', f.S / PS, 1 / PS); if (!min) { P.i('uRow', this.gpu[b.k].row).v4('uBl', f.bl).v3('uBlC', f.bc); } gl.bindVertexArray(m.v); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, b.a.length); r.dc++; r.tris += m.n / 3 * b.a.length; } }
  prep(r, cam, pl) { this.eye = cam.p; this.dir = cam.d; this.prepare(r, cam, pl); }
  gbuf(r, vp) { if (this.n) this.draw(this.p, vp, r); }
  // 影：近い段と遠い段のそれぞれで、範囲に入る人だけを描く
  shadow(r, vp, i) { if (!this.n || i > 1) return; const c = r.cas[i], e = this.eye, d = this.dir, l = Math.hypot(d[0], d[2]) || 1, x = e[0] + d[0] / l * c.off, z = e[2] + d[2] / l * c.off, R = c.r * 1.42 + 5; this.draw(this.pd, vp, r, 1 + i, p => Math.abs(p.x - x) < R && Math.abs(p.z - z) < R); }
}
const rootM = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]); };

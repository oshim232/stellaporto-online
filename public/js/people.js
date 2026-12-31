// 園内の人とマスコット：cast/figures.json の形を GPU スキニングで動かす。来園者・係員・主人公・マスコットで共用
import { gl, Prog, tex } from './gl.js';
import { FRAME, UTIL } from './glsl.js';
import { decode, PS } from './cast.js';
import { PI, TAU, clamp, mix, rng, smooth } from './math.js';
import { ARMS, DUEL, act, bite, ease, lick, free, man, soft, swing } from './acts.js';

// 骨: 0腰 1胸 2頭 3左上腕 4左前腕 5右上腕 6右前腕 7左腿 8左脛 9左足 10右腿 11右脛 12右足 13尾 14左耳など 15右耳など（左＝+x）
export const NB = 16, ROW = 72, PALW = 128, DRESS = 64; // DRESS: 着がえた人の色を置く行の数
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
  if (hum) { F.A = f.kid ? .56 : .42; F.pl = 2 * leg * Math.sin(F.A) / PI * .97; F.k = clamp(leg / .85, .5, 1.1); { const d = (i, j) => Math.hypot(J[j * 3] - J[i * 3], J[j * 3 + 1] - J[i * 3 + 1], J[j * 3 + 2] - J[i * 3 + 2]); F.arm = d(5, 6) + d(6, 15); } F.hl = hold(J, 3, 4, 14); F.hr = hold(J, 5, 6, 15); F.seat = (f.kid ? .078 : .1); } else { F.par = PAR.slice(); for (const [k, v] of Object.entries(c.par || {})) F.par[k] = v; for (const [k, v] of Object.entries(c.at || {})) for (let i = 0; i < 3; i++) if (v[i] !== null) J[k * 3 + i] = v[i] * f.px; F.A = .5; F.pl = .15; F.k = .5; F.ord = []; const put = i => { if (i > 0 && !F.ord.includes(i)) { put(F.par[i]); F.ord.push(i); } }; for (let i = 1; i < NB; i++) put(i); } // ord: つながる先を必ず先に決める順
  const P = F.pal = new Float32Array(PALW * 4); f.pal.forEach((p, i) => { const o = i * 16; P.set(rgb(p[0]), o); P[o + 3] = p[1]; P.set(rgb(p[2]), o + 4); P[o + 7] = p[3]; P.set(p.slice(4, 8), o + 8); P.set(rgb(p[7]), o + 12); }); return F;
}

// --- 描画 ---
// 骨の表は1人1行。0〜47 骨、48 識別番号・しぐさの効き・色の行（0 なら姿そのまま）、49 帽子をかぶる所、51〜53 首から下げた入れ物、54〜71 買った物が使う6つの骨（wear.js）
// uWr: 買った物を描いている。骨 7〜12 は上の6つの骨、重みの上位3ビットは色の表の何行目か（7 はぬいぐるみの行）。色番号 32〜 は、着ている人の色
// tuck: 買った帽子をかぶるあいだ、もとの帽子を消し、帽子の中に入る髪や耳を、かぶる高さまで押しこむ（輪よりずっと外にある耳やおだんごは、そのまま出しておく）
const VIN = `layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform mat4 uMVP;uniform highp sampler2D uBone,uPal;uniform int uBase,uRow,uWr;uniform ivec2 uOwn;uniform vec2 uSc;
mat3x4 bm(int r,int b){int c=b*3;if(uWr>0&&b>6&&b<13)c+=33;return mat3x4(texelFetch(uBone,ivec2(c,r),0),texelFetch(uBone,ivec2(c+1,r),0),texelFetch(uBone,ivec2(c+2,r),0));}
bool tuck(inout vec3 p,int b,int pa,int row,int r){float f=texelFetch(uPal,ivec2(pa*4+3,row),0).a;if(f>.5&&f<1.5&&(b==2||b>13))return true;if(f>1.5&&f<2.5)return true;vec4 c=texelFetch(uBone,ivec2(49,r),0);if(c.x<=0.||f>2.5)return false;int h=int(c.x)/1000;if(b!=h)return false;float y=c.x-float(h*1000);vec3 q=p*uSc.y;if(q.y>y){vec2 d=q.xz-c.yz;float l=length(d),k=floor(c.w/1000.),R=c.w-k*1000.;if(l>R*k*.01)return false;if(l>R)q.xz=c.yz+d*(R/l);q.y=y;p=q/uSc.y;}return false;}
`;
const VS = FRAME + `
` + VIN + `
out vec3 vP;out vec3 vN;out vec3 vR;out vec3 vM;out vec3 vA;flat out int vW;
vec3 on(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);return normalize(n);}
void main(){int r=uBase+gl_InstanceID,b=int(aQ.z+.5),b1=b/16,b0=b-b1*16;float w=aQ.w,ao=floor(aP.w/64.),pa=aP.w-ao*64.;vec4 ex=texelFetch(uBone,ivec2(48,r),0);vec3 q=aP.xyz;bool off=false;vW=uRow;if(uWr>0){int k=int(w)/32;w-=float(k*32);vW=k>6?uOwn.y:uRow+k;if(pa>31.5){pa-=32.;vW=uOwn.x;}}else if(ex.z>.5){vW=int(ex.z+.5)-1;off=tuck(q,b0,int(pa+.5),vW,r);}
 w/=30.;mat3x4 m=bm(r,b0)*(1.-w);if(w>0.)m+=bm(r,b1)*w;vP=vec4(q*uSc.x,1.)*m;vM=on((aQ.xy-128.)/50.);vN=vec4(vM,0.)*m;vR=q*uSc.y;if(b0!=2)ao=max(ao,ex.y*10.);vA=vec3(ao/15.,pa,ex.x);gl_Position=off?vec4(2.,2.,2.,1.):uMVP*vec4(vP,1.);}`;
const VSD = VIN + `void main(){int r=uBase+gl_InstanceID,b=int(aQ.z+.5),b1=b/16,b0=b-b1*16;float w=aQ.w,ao=floor(aP.w/64.),ez=texelFetch(uBone,ivec2(48,r),0).z;vec3 q=aP.xyz;bool off=false;if(uWr>0)w-=float(int(w)/32*32);else if(ez>.5)off=tuck(q,b0,int(aP.w-ao*64.+.5),int(ez+.5)-1,r);w/=30.;mat3x4 m=bm(r,b0)*(1.-w)+bm(r,b1)*w;gl_Position=off?vec4(2.,2.,2.,1.):uMVP*vec4(vec4(q*uSc.x,1.)*m,1.);}`;
// 色の表: 1色 4 画素（色+質感、2色目+柄、柄の寸法、3色目）。柄は静止姿勢での位置（見本画像の 1px 単位）から描く
const FS = FRAME + UTIL + `#define sat3(x) clamp(x,vec3(0),vec3(1))
in vec3 vP;in vec3 vN;in vec3 vR;in vec3 vM;in vec3 vA;flat in int vW;uniform highp sampler2D uPal;uniform sampler2D uNoise;uniform vec4 uBl[2];uniform vec3 uBlC;
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
float fl(vec2 p,vec2 c,float R,float pet,out float core){vec2 g=floor(p/c.x);float hit=0.;core=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 k=g+vec2(i,j);float ox=mod(abs(k.y),2.)>.5?.5:0.;vec2 q=p-(k+.5+vec2(ox,0)+(vec2(h12(k),h12(k.yx+7.))-.5)*.35)*c.x;float r=length(q),a=atan(q.y,q.x)+h12(k+vec2(3,9))*6.283;float s=R*(.8+.4*h12(k+vec2(11,5)));if(r<s*(.42+.58*sqrt(abs(cos(a*pet*.5))))){hit=1.;if(r<s*.17)core=1.;}}return hit;}
float sta(vec2 p,float R){float k=1.2566371,t=abs(mod(atan(p.x,p.y)+k*.5,k)-k*.5),r=R*.47;return length(p)-R*r*.5877853/(R*sin(t)+r*sin(.6283185-t));} // 5つの角の星。内がわが負
float sky5(vec2 p,float c,float R){vec2 g=floor(p/c);float d=9.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 k=g+vec2(i,j);float o=mod(abs(k.y),2.)>.5?.5:0.,a=h12(k+vec2(3,9))*6.283,s=R*(.45+.75*h12(k+vec2(11,5)));vec2 e=p-(k+.5+vec2(o,0)+(vec2(h12(k),h12(k.yx+7.))-.5)*.5)*c;d=min(d,sta(mat2(cos(a),sin(a),-sin(a),cos(a))*e,s));}return d;}
void main(){int p=int(vA.y+.5)*4;vec4 t0=texelFetch(uPal,ivec2(p,vW),0),t1=texelFetch(uPal,ivec2(p+1,vW),0),q=texelFetch(uPal,ivec2(p+2,vW),0);vec3 c=t0.rgb,c2=t1.rgb,c3=texelFetch(uPal,ivec2(p+3,vW),0).rgb,N=normalize(vN);int mt=int(t0.a+.5),pt=int(t1.a+.5);float ao=vA.x,sg=vR.z>0.?1.:-1.;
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
 else if(pt==13)c=mix(c,c2,smoothstep(px*.6,-px*.6,sky5(u+vec2(vR.z<0.?37.:0.,0),q.x,q.y)));
 else if(pt==14){vec2 d=vR.xy-q.xy;float a=min(sta(d,q.z),abs(length(d)-q.z*1.34)-q.z*.075);c=mix(c,c2,smoothstep(px*.7,-px*.7,a)*smoothstep(.1,.35,vM.z)*step(0.,vR.z));}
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
function bone(F, i, a, b, c) { if (!a && !b && !c) { G[i].set(G[F.par[i]]); return; } rx(a, b, c, L); joint(F, i); }
// L の回転を骨 i に掛ける。ox oy oz: 付け根のずれ(m)
function joint(F, i, ox = 0, oy = 0, oz = 0) { const J = F.J, j = i * 3, p = G[F.par[i]], g = G[i]; for (let r = 0; r < 3; r++) { const q = r * 4, A = p[q], B = p[q + 1], C = p[q + 2], x = A * L[0] + B * L[3] + C * L[6], y = A * L[1] + B * L[4] + C * L[7], z = A * L[2] + B * L[5] + C * L[8]; g[q] = x; g[q + 1] = y; g[q + 2] = z; g[q + 3] = p[q + 3] + (A * J[j] + B * J[j + 1] + C * J[j + 2]) - (x * J[j] + y * J[j + 1] + z * J[j + 2]) + A * ox + B * oy + C * oz; } }
// 持ち物を、付け根へ向けて縮める
function shrink(F, i, f) { const J = F.J, j = i * 3, g = G[i]; for (let r = 0; r < 3; r++) { const q = r * 4; g[q + 3] += (g[q] * J[j] + g[q + 1] * J[j + 1] + g[q + 2] * J[j + 2]) * (1 - f); g[q] *= f; g[q + 1] *= f; g[q + 2] *= f; } }
function root(F, x, y, z, a, b, c, s, sq = 1) { const J = F.J, g = G[0], w = s / Math.sqrt(sq); rx(a, b, c, L); for (let r = 0; r < 3; r++) { const q = r * 4; g[q] = L[r * 3] * w; g[q + 1] = L[r * 3 + 1] * s * sq; g[q + 2] = L[r * 3 + 2] * w; g[q + 3] = (r ? r === 1 ? y : z : x) - (g[q] * J[0] + g[q + 1] * J[1] + g[q + 2] * J[2]); } }
const Q = new Float32Array(9), K = new Float32Array(9), V = [0, 0, 0], mul3 = (o, a, b) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; };
// 手先が行き先 x y z(m) へ届くように、肩とひじを曲げる。a: 上腕の骨、k: 効き具合
const U1 = [0, 0, 0], U2 = [0, 0, 0], D1 = [0, 0, 0], D2 = [0, 0, 0], P0 = [0, 0, 0], P1 = new Float32Array(9), P2 = new Float32Array(9);
function reach(F, a, side, x, y, z, k) {
  const J = F.J, s = a * 3, e = s + 3, w = (a === 3 ? 14 : 15) * 3; let l1 = 0, l2 = 0, n = 0, t = 0, m = 0; V[0] = x - J[s]; V[1] = y - J[s + 1]; V[2] = z - J[s + 2]; for (let r = 0; r < 3; r++) { U1[r] = J[e + r] - J[s + r]; U2[r] = J[w + r] - J[e + r]; l1 += U1[r] ** 2; l2 += U2[r] ** 2; n += V[r] ** 2; } l1 = Math.sqrt(l1); l2 = Math.sqrt(l2); n = Math.sqrt(n);
  const d = clamp(n, Math.abs(l1 - l2) + .01, l1 + l2 - .002), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), h = Math.sqrt(1 - c * c); P0[0] = side * .55; P0[1] = -1; P0[2] = -.2; for (let r = 0; r < 3; r++) { V[r] /= n; t += P0[r] * V[r]; } for (let r = 0; r < 3; r++) { P0[r] -= t * V[r]; m += P0[r] ** 2; } m = Math.sqrt(m) || 1; // ひじは下の外側へ
  for (let r = 0; r < 3; r++) { D1[r] = V[r] * c + P0[r] / m * h; D2[r] = (V[r] * d - D1[r] * l1) / l2; U1[r] /= l1; U2[r] /= l2; } swing(P1, U1, D1, k); swing(P2, U2, D2, k); L.set(P1); joint(F, a); for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) K[r * 3 + q] = P1[q * 3 + r]; mul3(L, K, P2); joint(F, a + 1);
}
// 来園者・係員。st: {x,y,z,yaw,s,ph,sp,run,pose,t,seed}
function human(st, F, out, o) {
  const J = F.J, s = st.s, ph = st.ph, w = clamp(st.sp / 1.1), rn = st.run || 0, t = st.t, sd = st.seed, sn = Math.sin(ph), cs = Math.cos(ph), br = Math.sin(t * 1.5 + sd * 9) * .5, A = mix(F.A * Math.min(1, .45 + st.sp * .4), F.A + .34, rn) * w, sit = st.pose === 'sit' || st.pose === 'up' || st.pose === 'ride', kn0 = J[8 * 3 + 1], th = J[7 * 3 + 1] - kn0; const bob = (-.022 * Math.cos(ph * 2) - .012) * w * (1 + rn * 1.3) * F.k, sa = clamp((.465 / s + F.seat - kn0) / th, 0, .22);
  const fs = free(st), h = ease(st), hk = h.k * h.k * (3 - 2 * h.k), T = st.t - h.at, shr = hk && h.q === 'share' && st.spot, B = shr ? st.spot.fit : st.fit, eat = hk && (h.q === 'eat' || shr) && B ? bite(T) : null, S = !eat ? null : shr ? st.spot.p : [B.up[0] + fs * .025, B.up[1], B.up[2] - .01], bend = shr ? hk * eat.k * (1 - eat.m) : 0, dn = h.q === 'dance' ? Math.sin(t * 6.4) * hk : 0, bow = h.q === 'bow' ? smooth(0, .5, T) * (1 - smooth(1.65, 2.35, T)) * hk : 0, full = F.hl && F.hr ? 1.8 : 1, sway = hk && /^(wave|clap|heart|photo)$/.test(h.q) ? Math.sin(T * 4.8) * hk * full : 0, up = h.q === 'cheer' ? hk * .13 * Math.abs(Math.sin(T * 5.2)) : Math.abs(sway) * (h.q === 'photo' ? .004 : .02), lean = (.03 + rn * .16) * w + (st.lean || 0), roll = cs * (F.kid ? .05 : .035) * w + dn * .09 + sway * .035; root(F, st.x + Math.cos(st.yaw) * (cs * .018 * w + dn * .05), st.y + (sit ? .465 + F.seat * s : (J[1] + bob + up + Math.abs(dn) * .035) * s), st.z - Math.sin(st.yaw) * (cs * .018 * w + dn * .05), lean, st.yaw + sn * .07 * w, roll, s);
  bone(F, 1, -lean * .5 + br * .008 + (sit ? -.04 : 0) + bow * .62 + bend * .2, -sn * .13 * w, -roll * .8); bone(F, 2, -lean * .4 + (st.nod || 0) + br * .012 + bow * .34 + (eat ? hk * (.12 * eat.dig + .03 * Math.sin(T * 13) * eat.chew - .05 * eat.m * eat.k) : 0), (st.look || 0) + sn * .05 * w + (h.q === 'point' ? fs * .5 * hk : 0), Math.sin(t * .7 + sd * 13) * .02);
  const leg = (h, p, side) => { if (st.pose === 'ride') { bone(F, h, -1.02, side * .3, side * .44); bone(F, h + 1, 1.28, 0, 0); bone(F, h + 2, .1, 0, 0); return; } if (sit) { bone(F, h, sa - PI / 2 + .02 * br, side * .05, 0); bone(F, h + 1, PI / 2 - sa - .06 + .1 * Math.sin(sd * 7 + side) + (F.kid ? .16 * Math.sin(t * 2.2 + side + sd * 5) : 0), 0, 0); bone(F, h + 2, .06, 0, 0); return; } const a = Math.sin(p), sw = Math.max(0, Math.cos(p)), hip = -(A * a + .06 * w) + rn * -.12, kn = (.05 + mix(.95, 1.45, rn) * Math.pow(sw, 1.6) + .16 * Math.max(0, a) * Math.max(0, -Math.cos(p))) * w; bone(F, h, hip, -sn * .07 * w, -roll); bone(F, h + 1, kn, 0, 0); bone(F, h + 2, (-.22 * Math.max(0, a) * Math.max(0, .35 - Math.cos(p)) + .5 * Math.pow(Math.max(0, -a), 1.5) * (1 - sw * .6)) * w - (1 - w) * (hip + kn + lean) * .9, 0, 0); }; leg(7, ph, 1); leg(10, ph + PI, -1);
  // 腕は見本の下ろした形から振る。物を持っている腕は、持った形のまま肩から少しだけ動かす。片手がふさがっている人は、空いているほうの手で手をふる
  const E = mix(.2, 1.4, rn), arm = (a, p, side, keep) => {
    if (hk && B && side === fs && !keep && h.q === 'spark') return reach(F, a, side, side * .2, B.mouth[1] - .46 + .012 * Math.sin(T * 1.7), B.mouth[2] + .30, hk * lick(T, h.q)); // 手持ち花火を、前へ出す
    if (hk && B && side === fs && !keep && (h.q === 'lick' || h.q === 'blow')) return reach(F, a, side, B.mouth[0] + side * .035, B.mouth[1] - .15, B.mouth[2] + .06, hk * lick(T, h.q)); // 屋台の景品を、口もとへ運ぶ
    if (eat && side === fs) return reach(F, a, side, mix(S[0], B.mouth[0] + side * .05, eat.m), mix(S[1] + .055 - .05 * eat.dig, B.mouth[1] - .082, eat.m), mix(S[2], B.mouth[2] + .042, eat.m), hk * eat.k); // 首から下げたポップコーンをつまんで食べる
    if (eat && !shr && !keep) return reach(F, a, side, B.up[0] + side * B.rad, B.up[1] - B.tall * .55, B.up[2] - .01, hk * .94);
    if (keep && hk && F.hl && F.hr && side === fs && /^(wave|point|cheer|up|dance)$/.test(h.q)) { // 両手で抱えている人は、片手を離して動かす
      const i = a * 3, A = F.arm, q = h.q, u = q === 'wave' ? [.42 + .16 * Math.sin(T * 8), .64, .3] : q === 'point' ? [.97, .06, .14] : q === 'dance' ? [.6, .2 + .5 * Math.sin(t * 6.4), .3] : [.22, .93, .1]; reach(F, a, side, J[i] + side * u[0] * A, J[i + 1] + u[1] * A, J[i + 2] + u[2] * A, hk); return;
    }
    if (keep) { const q = h.q, k = !hk ? 0 : q === 'cheer' || q === 'up' ? -1.05 + .12 * Math.sin(t * 6) : q === 'dance' ? -.55 - .3 * Math.sin(t * 6.4 + (side > 0 ? 0 : PI)) : side === fs && (q === 'wave' || q === 'point') ? -1 + (q === 'wave' ? .24 * Math.sin(t * 8) : 0) : q === 'photo' || q === 'heart' ? -.3 : 0; bone(F, a, Math.sin(p) * .05 * w + br * .02 + k * hk, 0, 0); bone(F, a + 1, br * .03 - .03 * Math.max(0, Math.sin(p)) * w, 0, 0); return; } let sx = Math.sin(p) * mix(.40, .8, rn) * w, sz = 0, sy = 0, el = -(E * w + .2 * Math.max(0, Math.sin(p)) * w + .06), ey = 0; const q = h.q;
    if (hk && (q === 'clap' || q === 'photo' || q === 'heart')) { // 両手を使うしぐさは、手先の行き先から決める
      const i = a * 3, A = F.arm, y = J[i + 1], o = .5 + .5 * Math.cos(T * TAU * 3.2), e = smooth(.5, .85, T) - smooth(1.9, 2.2, T), g = smooth(1.75, 2, T);
      if (q === 'clap') reach(F, a, side, side * (.018 + .2 * A * o), y - .16 * A, J[i + 2] + .66 * A, hk); else if (q === 'photo') reach(F, a, side, side * mix(.24, .62, g) * A, F.eye + mix(-.33, .42, g) * A, J[i + 2] + mix(.66, .3, g) * A, hk); else reach(F, a, side, side * (.02 + .16 * A * e), y - .1 * A + .05 * A * e, J[i + 2] + (.5 + .34 * e) * A, hk); return;
    }
    if (hk) { // しぐさの腕。[前後, ひねり, 左右, ひじ, ひじのひねり]
      let v = null; if (q === 'wave' && side === fs) v = [-2.62, 0, side * .12, -.5, Math.sin(t * 7 + sd * 5) * .5]; else if (q === 'sit') v = [-.42, -side * .16, 0, -.62, 0]; else if (q === 'talk' && side === fs) { const k = .5 + .5 * Math.sin(t * 1.9 + sd * 11); v = [-.3 - .3 * k, -side * .25, 0, -1.1 - .35 * k, 0]; } else if (q === 'hold' && side > 0) v = [-.5, -.2, 0, -1.35, 0]; else if (q === 'point' && side === fs) v = [-.32, 0, side * (1.38 + .1 * (Math.exp(-(((T - .55) / .13) ** 2)) + Math.exp(-(((T - 1.25) / .13) ** 2)))), -.06, 0];
      else if (q === 'bow') v = [-.06, 0, 0, -.06, 0]; else if (q === 'dance') { const k = Math.sin(t * 6.4 + (side > 0 ? 0 : PI)); v = [-1.75 - .75 * k, 0, side * (.34 + .16 * k), -.75, 0]; } else if (q === 'ride') v = [-.95, -side * .3, 0, -.72, 0]; else if (q === 'cheer' || q === 'up') v = [-2.75 + .15 * Math.sin(t * 6 + sd * 4), 0, side * .1, -.3, 0];
      if (v) { sx = mix(sx, v[0], hk); sy = mix(sy, v[1], hk); sz = mix(sz, v[2], hk); el = mix(el, v[3], hk); ey = v[4] * hk; }
    }
    bone(F, a, sx - lean * .3, sy, sz); bone(F, a + 1, el, ey, 0); }; arm(3, ph, 1, F.hl); arm(5, ph + PI, -1, F.hr);
  G[13].set(G[0]); G[14].set(G[2]); G[15].set(G[2]); for (let i = 0; i < NB; i++) out.set(G[i], o + i * 12);
}
// マスコット。st.gr: 表紙などでのあいさつの度合い 0..1、st.pose: しぐさ、st.look / st.nod: 相手のほうを見る
function mascot(st, F, out, o) {
  const c = F.c, s = st.s, t = st.t + st.seed * 20, h = ease(st), k = h.k * h.k * (3 - 2 * h.k), H = ARMS[F.id], A = !k ? null : DUEL.has(h.q) ? soft(st, act(h.q, st.t - h.at, H, st.du), h.q) : act(h.q, st.t - h.at, H, h.q === 'share' ? st.spot && st.spot.px : st.fit), g = (st.gr || 0) * (1 - k), fun = A ? Math.max(g, A.fun * k) : g, w = clamp(st.sp / 1), ph = st.ph, hop = g * Math.abs(Math.sin(t * 4.4)) * (c.hop === undefined ? .07 : c.hop) + w * Math.abs(Math.sin(ph)) * (c.leg ? .045 : .09), fy = c.fly ? c.fly + .05 * Math.sin(t * 1.15) : 0, sq = (1 + .010 * Math.sin(t * 2) + (hop ? .05 * (Math.abs(Math.sin(g > w ? t * 4.4 : ph)) - .55) * Math.max(g, w) : 0)) * (A ? 1 + (A.sq - 1) * k : 1), roll = w * Math.cos(ph) * .11 + .014 * Math.sin(t * 1.1) + g * .075 * Math.sin(t * 4.4);
  let X = st.x, Y = st.y + (F.J[1] * sq + hop + fy) * s, Z = st.z, pa = .05 * w * (1 + (st.run || 0) * 2), pr = roll, yw = st.yaw + Math.sin(ph) * .06 * w; const ga = A ? A.a * k : 0, gr = A ? A.r * k : 0;
  if (A) { // 体ごとかたむけるときは、足もとを支点にする
    const J1 = F.J[1], ox = A.dx * k - J1 * Math.sin(gr), oz = J1 * Math.sin(ga) + A.dz * k, cy = Math.cos(yw), sy = Math.sin(yw); X += (ox * cy + oz * sy) * s; Z += (oz * cy - ox * sy) * s; Y += (A.y * k + J1 * (Math.cos(ga) * Math.cos(gr) - 1) + Math.abs(Math.sin(gr)) * .19 + Math.sin(ga) * (H.one ? .4 : .06)) * s; pa += ga; pr += gr; yw += A.w * k;
  }
  root(F, X, Y, Z, pa, yw, pr, s, sq);
  for (const i of F.ord) {
    const m = c.b[i], hand = i > 2 && i < 7; let a = 0, b = 0, d = 0; if (m) { const v = Math.sin(t * m[1] + (m[2] || 0)) * (1 + fun * (m[3] || 0)) * (1 + w * .6); a = m[0][0] * v; b = m[0][1] * v; d = m[0][2] * v; const e = hand || i === (H && H.prop) ? g : fun; if (m[4] && e) { const n = m[5] ? Math.sin(t * m[5]) : 0, f = m[6]; a += e * (m[4][0] + (f ? f[0] * n : 0)); b += e * (m[4][1] + (f ? f[1] * n : 0)); d += e * (m[4][2] + (f ? f[2] * n : 0)); } }
    if (i === 1) { d -= roll * .5; if (A) a += A.ta * k; } if (i === 2) { a += (st.nod || 0) * (1 - k) - .02 * w; b += (st.look || 0) * (c.neck || .8) * (1 - k); d -= roll * .4; if (A) { a += A.ha * k; b += A.hb * k; d += A.hr * k; } }
    if (c.leg && (i === 7 || i === 9 || i === 10 || i === 12)) { const L7 = i < 10 ? 1 : -1, up = i === 7 || i === 10, whole = c.leg > 1; if (w) { const z = Math.sin(ph) * L7 * .62 * w; if (up) { if (whole) a -= z; } else a += whole ? z * .5 : -z; } if (A && (up ? whole : !whole)) { a += (A.leg + A.step * L7) * k - ga; d -= gr; } }
    if (A && (i === 3 || i === 5)) {
      const side = i === 3 ? 1 : -1, D = side > 0 ? A.L : A.R, u = side > 0 ? H.L : H.R, e = k * D[3], j = i * 3; if (e) {
        rx(a, b, d, K); if (H.hold && side !== H.free) { V[0] = side * .5; V[1] = .86; V[2] = .1; swing(Q, u, V, e, H.hold); mul3(L, Q, K); joint(F, i); continue; } // 物を持っている腕は、少し上げるだけ
        let n = 0; for (let r = 0; r < 3; r++) { V[r] = D[r] - F.J[j + r] / F.S; n += V[r] * V[r]; } n = Math.sqrt(n); for (let r = 0; r < 3; r++) V[r] /= n; swing(Q, u, V, e, H.lim); mul3(L, Q, K); if (H.tip) { joint(F, i); continue; }
        const z = clamp(n / H.n, .85, A.arm), m = Math.min(A.off, Math.max(0, n - H.n * A.arm)) * F.S * e, x = mix(1, z, e); for (let r = 0; r < 9; r++) L[r] *= x; joint(F, i, V[0] * m, V[1] * m, V[2] * m); continue; // 行き先まで届くように、腕を少しのばす
      }
    }
    bone(F, i, a, b, d); if (i === (H && H.prop) && (st.tub || (A && A.hide))) shrink(F, i, st.tub ? .001 : Math.max(.001, 1 - A.hide * k)); // 首から下げているあいだは、おなかの前の持ち物をしまう
  }
  for (let i = 0; i < NB; i++) out.set(G[i], o + i * 12);
}
// 来園者が、向かい合って遊んでいるとき（じゃんけん、格闘など）。足首の行き先からひざを曲げ、手は肩からの行き先へのばす
function duel(st, F, out, o) {
  const J = F.J, s = st.s, f = free(st), h = ease(st), k = h.k * h.k * (3 - 2 * h.k), U = soft(st, man(h.q, st.t - h.at, f, !F.hl && !F.hr, st.du), h.q), ll = J[22] - J[28], c = Math.cos(st.yaw), n = Math.sin(st.yaw), br = Math.sin(st.t * 1.5 + st.seed * 9) * .5, drop = (U.y * ll - U.sit * (J[1] - .11)) * k, z = U.z * k * s, x = U.x * ll * k * s;
  root(F, st.x + z * n + x * c, st.y + (J[1] + drop) * s, st.z + z * c - x * n, U.a * k, st.yaw + U.w * k, U.r * k, s); bone(F, 1, U.ta * k + br * .008, U.tw * k, U.tr * k); bone(F, 2, U.ha * k + (st.nod || 0) * (1 - k) + br * .012, U.hb * k + (st.look || 0) * (1 - k), U.hr * k);
  for (const d of [1, -1]) { const a = d > 0 ? 3 : 5, i = a * 3, D = d > 0 ? U.L : U.R, A = F.arm, e = D[3] * k; if ((d > 0 ? F.hl : F.hr) && !(F.hl && F.hr && d === f)) { bone(F, a, (-.10 + D[1] * .12) * e, 0, 0); bone(F, a + 1, 0, 0, 0); } else reach(F, a, d, J[i] + d * D[0] * A, J[i + 1] + D[1] * A, J[i + 2] + D[2] * A, e); } // 物を持っている腕は、持った形のまま少しだけ動かす
  for (const d of [1, -1]) { const b = d > 0 ? 7 : 10, D = d > 0 ? U.l : U.q, L1 = J[b * 3 + 1] - J[b * 3 + 4], L2 = J[b * 3 + 4] - J[b * 3 + 7], x = d * D[0] * ll * k, y = D[1] * ll * k - L1 - L2 - drop, v = D[2] * ll * k, l = clamp(Math.hypot(x, y, v), Math.abs(L1 - L2) + .01, (L1 + L2) * .9995), p = Math.atan2(v, -y), q = Math.acos(clamp((L1 * L1 + l * l - L2 * L2) / (2 * L1 * l), -1, 1)), kn = PI - Math.acos(clamp((L1 * L1 + L2 * L2 - l * l) / (2 * L1 * L2), -1, 1)); bone(F, b, -(p + q), 0, Math.atan2(x, -y)); bone(F, b + 1, kn, 0, 0); bone(F, b + 2, p + q - kn + D[3] * k, 0, 0); }
  G[13].set(G[0]); G[14].set(G[2]); G[15].set(G[2]); for (let i = 0; i < NB; i++) out.set(G[i], o + i * 12);
}
// st.mat があれば乗り物に乗っている人：原点で姿勢を作ってから、乗り物の行列で運ぶ
export function pose(st, out, o) {
  const f = !st.f.hum ? mascot : st.h && DUEL.has(st.h.q) ? duel : human, m = st.mat; if (!m) return f(st, st.f, out, o); const k = [st.x, st.y, st.z, st.yaw]; st.x = st.y = st.z = st.yaw = 0; f(st, st.f, out, o); [st.x, st.y, st.z, st.yaw] = k;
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
  constructor(W, q) { this.W = W; this.q = q; this.max = 384; this.R = rng(1234); this.D = new Float32Array(ROW * 4 * this.max); this.t = tex({ w: ROW, h: this.max, fmt: 'rgba32f' }); this.p = new Prog('people', VS, FS); this.pd = new Prog('peopleD', VSD, `void main(){}`); this.list = []; this.batches = []; this.time = 0; this.gpu = {}; this.near = []; this.hang = this.wr = null; this.cap = q.base === 'mini' ? 12 : q.base === 'low' ? 18 : 99; this.f = 0; }
  // 形を組み立て、離れて見るときの形だけ先に送る。近くで見る形は、必要になったときに送る
  *build() { const raw = CAST.raw; let i = 0; for (const f of raw) { if (!CAST.by[f.id]) { CAST.by[f.id] = prepare(f); f.g = null; } yield ++i / raw.length * .8; } this.F = CAST.by; const ids = this.ids = Object.keys(this.F), P = new Float32Array(PALW * 4 * ids.length); ids.forEach((k, i) => { P.set(this.F[k].pal, PALW * 4 * i); }); this.pal = tex({ w: PALW, h: ids.length + 8 + DRESS, fmt: 'rgba32f' }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PALW, ids.length, gl.RGBA, gl.FLOAT, P); for (const k of ids) { this.gpu[k] = { row: ids.indexOf(k), l: [null, null, null] }; for (const l of [1, 2]) this.send(k, l); if (++i % 8 === 0) yield .8 + .2 * (i - raw.length) / ids.length; } for (const p of this.list) p.f = this.F[p.kind]; }
  send(k, l) { const m = this.F[k].lod[l], v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.vb, gl.STATIC_DRAW); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ib, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 12, 8); gl.bindVertexArray(null); return this.gpu[k].l[l] = { v, b, e, n: m.n, use: this.f }; }
  mesh(k, l) { const g = this.gpu[k]; let m = g.l[l]; if (!m) { m = this.send(k, l); if (l === 0) { this.near.push(k); if (this.near.length > this.cap) { let o = -1; this.near.forEach((n, i) => { const x = this.gpu[n].l[0]; if (x.use < this.f - 2 && (o < 0 || x.use < this.gpu[this.near[o]].l[0].use)) o = i; }); if (o >= 0) { const x = this.gpu[this.near[o]].l; gl.deleteVertexArray(x[0].v); gl.deleteBuffer(x[0].b); gl.deleteBuffer(x[0].e); x[0] = null; this.near.splice(o, 1); } } } } m.use = this.f; return m; }
  add(kind, o = {}) { const R = this.R, p = { kind, x: 0, y: 0, z: 0, yaw: 0, s: R.r(.97, 1.04), ph: R.r(0, TAU), sp: 0, t: R.r(0, 100), seed: R(), look: 0, f: this.F ? this.F[kind] : ANY, ...o }; this.list.push(p); return p; }
  turn(p, kind) { p.kind = kind; p.f = this.F[kind]; p.pm = null; }
  // 可視の人を距離別にまとめ、骨行列をテクスチャへ
  prepare(r, cam, pl) {
    this.f++; const D = this.D, B = {}; let n = 0; const e = cam.p, vis = [], own = [], SH = this.W.shops; for (const p of this.list) { if (p.hide) { if (p.peek && (p.tub || (p.src && p.pose === 'share'))) own.push(p); continue; } const dx = p.x - e[0], dz = p.z - e[2], d = Math.hypot(dx, dz, p.y + 1 - e[1]); if (d > (p.doll ? 14 + 16 * this.q.det : 120 * this.q.det + 20) || (p.room !== undefined && SH && SH[p.room].vis === false)) continue; let inF = true; for (let k = 0; k < 4; k++) { const q = pl[k]; if (q[0] * p.x + q[1] * (p.y + .9) + q[2] * p.z + q[3] < -1.4) { inF = false; break; } } if (!inF && d > 16) continue; p.d = d; vis.push(p); } vis.sort((a, b) => a.d - b.d); if (vis.length > this.max) { let k = vis.length - this.max; for (let i = vis.length - 1; i >= 0 && k > 0; i--) if (vis[i].doll) { vis.splice(i, 1); k--; } if (k > 0) vis.length = this.max; } for (const p of vis) { const K = this.q.det * (p.f.hum ? 1 : 1.5), l = p.doll ? p.d < (p.man || p.brow ? 4.5 : 1.9) * K ? 1 : 2 : p.hero || p.st ? 0 : p.d < 9 * K ? 0 : p.d < 30 * K ? 1 : 2; (B[p.kind + l] || (B[p.kind + l] = { k: p.kind, l, a: [] })).a.push(p); }
    this.batches = []; let id = 256; for (const b of Object.values(B)) { b.base = n; for (const p of b.a) { const o = n * ROW * 4; if (p.bk) { D.set(p.bk, o); p.row = n++; p.fr = this.f; continue; } if (p.src && this.lend) this.lend(p); if (p.tub && this.hang) this.hang(p, D, -1); pose(p, D, o); if (p.tub && this.hang) this.hang(p, D, o); p.row = n; p.fr = this.f; D[o + 194] = D[o + 196] = 0; if ((p.wear || p.hand) && this.wr) this.wr.pose(p, D, o); let mid = 0; if (p.d < 60 && id > 152 && !p.doll) { mid = --id; const cur = p.mat || rootM(p.x, p.y, p.z, p.yaw), pv = p.pm || cur; r.motion(mid, cur, pv); } p.pm = p.mat || rootM(p.x, p.y, p.z, p.yaw); D[o + 48 * 4] = mid; D[o + 48 * 4 + 1] = p.h ? p.h.k : 0; p.mid = mid; if (p.doll && !p.wear && !p.brow) p.bk = D.slice(o, o + ROW * 4); /* 棚のぬいぐるみは動かないので、姿勢を1回だけ計算する */ n++; } this.batches.push(b); }
    if (this.hang) for (const p of own) { if (n >= this.max) break; const o = n * ROW * 4; if (p.src && this.lend) this.lend(p); if (p.tub) this.hang(p, D, -1); pose(p, D, o); if (p.tub) this.hang(p, D, o); p.row = n; p.fr = this.f; p.d = 0; const cur = rootM(p.x, p.y, p.z, p.yaw); r.motion(p.mid = --id, cur, p.pm || cur); p.pm = cur; D[o + 48 * 4] = id; n++; }
    if (this.wr) n = this.wr.riders(D, n, this.batches); // 肩のぬいぐるみ
    this.n = n; if (n) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, n, gl.RGBA, gl.FLOAT, D.subarray(0, n * ROW * 4)); }
  }
  draw(P, vp, r, min = 0, ok = null) { P.use().m('uMVP', vp).tex('uBone', this.t).tex('uPal', this.pal).i('uWr', 0); if (!min) P.tex('uNoise', r.noise); for (const b of this.batches) { if (ok && !b.a.some(ok)) continue; const f = this.F[b.k], m = this.mesh(b.k, Math.max(b.l, min)); P.i('uBase', b.base).i('uRow', this.gpu[b.k].row).f('uSc', f.S / PS, 1 / PS); if (!min) P.v4('uBl', f.bl).v3('uBlC', f.bc); gl.bindVertexArray(m.v); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, b.a.length); r.dc++; r.tris += m.n / 3 * b.a.length; } }
  prep(r, cam, pl) { this.eye = cam.p; this.dir = cam.d; this.prepare(r, cam, pl); }
  gbuf(r, vp) { if (this.n) this.draw(this.p, vp, r); if (this.wr) this.wr.gbuf(r, vp); }
  // 影：近い段と遠い段のそれぞれで、範囲に入る人だけを描く
  shadow(r, vp, i) { if (i > 1 || (!this.n && !(this.wr && !i))) return; const c = r.cas[i], e = this.eye, d = this.dir, l = Math.hypot(d[0], d[2]) || 1, x = e[0] + d[0] / l * c.off, z = e[2] + d[2] / l * c.off, R = c.r * 1.42 + 5; const ok = p => !p.doll && Math.abs(p.x - x) < R && Math.abs(p.z - z) < R; this.draw(this.pd, vp, r, 1 + i, ok); if (this.wr && !i) this.wr.shadow(r, vp, ok); }
}
const rootM = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]); };

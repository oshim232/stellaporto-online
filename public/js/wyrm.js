// 竜の姿と動き。形は cast/wyrm.bin（tools/wyrm.mjs で作る）にあり、骨の回転から、羽ばたき・首・しっぽ・脚の形を毎コマ決めて描く。
// 乗り場で待つ竜、自分の竜、同じ園の人の竜、雲の大蛇ナルカミを、同じ描き方で受け持つ
import { gl, Prog } from './gl.js';
import { FRAME, UTIL } from './glsl.js';
import { PI, TAU, clamp, mix, mmul, T } from './math.js';
export const NB = 50, BL = NB * 12; // 骨の数と、1頭分の行列の長さ

// --- 形の読み込み（一度読んだら、描画を組み立て直しても使い回す） --- dragon は園に入ったとき、storm（ナルカミ）は飛ぶときに読む
const FILE = { dragon: 'wyrm', storm: 'narukami' }, DATA = {}, job = {};
export function loadWyrm(k = 'dragon') {
  if (DATA[k]) return Promise.resolve(DATA[k]); if (job[k]) return job[k]; const url = new URL(`../cast/${FILE[k]}.bin`, import.meta.url);
  return job[k] = (async () => { for (let i = 0; ; i++) try { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); const a = await r.arrayBuffer(), d = new DataView(a); if (d.getUint32(0, true) !== 0x4d525957) throw new Error('形の種類が違います'); const n = d.getUint32(4, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 8, n))); m.par = m.bones.map(b => b[1]); m.J = new Float32Array(m.bones.flatMap(b => b.slice(2, 5))); m.buf = a; m.off = 8 + n; return DATA[k] = m; } catch (e) { if (i > 2) { job[k] = null; throw e; } await new Promise(r => setTimeout(r, 700 * (i + 1))); } })();
}

// ============ 描き方 ============
// 種類：0 うろこ・2 つめときば・3 つばさの膜・4 目・5 口の中・6 革・7 金・8 灯りと星・9 紺の布・10 雲のたてがみ・12 ひれ・13 スカーフ・14 まつげ
const VIN = `layout(location=0) in vec3 aP;layout(location=1) in vec2 aA;layout(location=5) in uvec4 aB;layout(location=6) in vec3 aW;uniform mat4 uMVP;uniform vec4 uB[${NB * 3}];uniform vec4 uS;
vec3 tr(uint b,vec4 p){return vec3(dot(uB[b*3u],p),dot(uB[b*3u+1u],p),dot(uB[b*3u+2u],p));}vec3 skin(vec4 p){return tr(aB.x,p)*aW.x+tr(aB.y,p)*aW.y+tr(aB.z,p)*aW.z+tr(aB.w,p)*(1.-aW.x-aW.y-aW.z);}
`; // uS: 縮尺, 膜のふくらみ, 時刻, ゆれの強さ
const VS = FRAME + VIN + `layout(location=2) in vec3 aN;layout(location=3) in vec2 aU;layout(location=4) in uint aD;layout(location=7) in uint aK;uniform int uId[8];uniform vec2 uQ;
out vec3 vP;out vec3 vN;out vec3 vB;out vec2 vU;out float vA;out float vK;flat out int vI;flat out int vM;
void main(){vec3 q=aP*uS.x,n=normalize(aN);vI=int(aD);vK=float(aK)/127.;float w=aA.y;vec3 d=vec3(0.);if(w>0.){float t=uS.z,k=vI==13?1.:vI==10?.8:vI==12?.5:.3;d=vec3(0.,uS.y*w*step(float(vI),9.),0.)+n*sin(t*(vI==3?7.:4.6)+q.z*2.3+q.x*1.7)*w*uS.w*.09*k;if(vI!=3)d+=vec3(.22*sin(t*3.3+q.z*2.2),.26*sin(t*4.1+q.z*2.6+1.),0.)*w*uS.w*k;}
vec3 p=skin(vec4(q+d,1.));vP=p;vN=normalize(skin(vec4(n,0.)));vB=q;vU=aU*uQ.x;vA=aA.x;int b=int(aB.x);vM=uQ.y>.5?uId[b>23?6:b>>2]:b>8&&b<16?uId[6]:b>2&&b<9?uId[1]:b<16||b>37?uId[0]:b<18?uId[2]:b<27?uId[3]:b<29?uId[4]:uId[5];gl_Position=uMVP*vec4(p,1.);}`;
const VSD = VIN + `void main(){gl_Position=uMVP*vec4(skin(vec4(aP*uS.x,1.)),1.);}`;
// uC: 色（0 背・1 腹・2 ひれと膜の根もと・3 その先・4 つめ・5 星の光・6 スカーフ）  uG: 光の強さ, 走る光の位置, まぶた, ともった星の数  uE: 視線, 雲の大蛇の荒れぐあい
const FS = FRAME + UTIL + `
in vec3 vP;in vec3 vN;in vec3 vB;in vec2 vU;in float vA;in float vK;flat in int vI;flat in int vM;uniform vec3 uC[7];uniform vec4 uG;uniform vec3 uE;uniform vec2 uQ;uniform sampler2D uNoise;
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
#define sat3(x) clamp(x,vec3(0),vec3(1))
const vec3 GOLD=vec3(1.,.73,.32);const vec2 DP[7]=vec2[](vec2(2.34,.30),vec2(2.28,-.72),vec2(3.62,-1.22),vec2(4.28,-.50),vec2(5.30,-.70),vec2(6.06,-.90),vec2(6.60,-1.60));
vec3 bump(vec3 N,float h,float k){vec3 a=dFdx(vP),b=dFdy(vP),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k;return normalize(abs(d)*N-g);}
float st4(vec2 p,float r){p=abs(p)/r;float a=pow(pow(p.x,.55)+pow(p.y,.55),1.82),b=length(p)*3.;return min(a,b);} // 四方にとがった星。1 より内側が星
float seg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
void main(){vec3 N=normalize(vN),V=normalize(vP-uCam.xyz);if(dot(N,V)>0.)N=-N;float ao=vA,r=.5,me=0.,em=0.,mi=0.;int sm=0;vec3 c=uC[0];vec4 nz=texture(uNoise,vB.xz*.11+vB.y*.07);float lp=uSunC.w;bool st=uQ.y>.5;
 if(vI==0){float f=clamp(vK,0.,1.),hd=st?0.:smoothstep(3.0,3.5,vB.z+vB.y*.4),sz=st?.17:mix(.15,.10,smoothstep(-3.,-6.,vB.z));vec2 q=vU/sz;float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 g=fract(q)-.5;float px=max(fwidth(vU.y),min(fwidth(vU.x),.4))/sz,fd=smoothstep(.55,.14,px)*(1.-.72*hd);float hs=h12(vec2(floor(q.x),row)),e=length(vec2(g.x*1.05,max(g.y,0.)*1.2-min(g.y,0.)*.5)),sc=smoothstep(.62,.30,e),rm=smoothstep(.34,.44,e)*smoothstep(.60,.50,e);
  float back=st?smoothstep(-.4,.9,vB.y):smoothstep(.0,.85,vB.y-(vB.z>1.?min(vB.z-1.,1.9)*.95:0.)-(vU.y>19.?9.:0.));c=mix(uC[0]*vec3(1.35,1.18,1.12),uC[0]*vec3(.60,.86,1.02),back);c=mix(c,c*vec3(1.1,1.12,1.1)+.02,hd);c*=mix(1.,.86+.24*sc+.14*(hs-.5),fd*(1.-f));c=mix(c,c*1.35+vec3(.05,.06,.05),rm*fd*(1.-f)*.55);c+=GOLD*.10*fd*(1.-f)*step(.86,hs)*sc;
  float bb=fract(vU.y/.25),bh=smoothstep(0.,.2,bb)*smoothstep(1.,.9,bb),bf=smoothstep(.5,.12,fwidth(vU.y)/.25)*(1.-hd);vec3 bc=uC[1]*mix(1.,.72+.32*bh,bf)*(.95+.1*nz.b);float fm=smoothstep(.2,.8,f);c=mix(c,bc,fm);r=mix(.42,.55,fm)+.1*nz.g;N=bump(N,mix(sc*fd*.014,bh*bf*.022,fm),1.);ao*=mix(1.,.76+.24*mix(sc,bh,f),max(fd,bf*f));
  if(st){float an=atan(vB.x,vB.y+.001),z=vB.z*.55,tr=abs(fract(z*.5+an*.16)-.5)*2.,l=abs(an-.9*sign(an)-.5*(tr-.5)*sign(an)),pw=fwidth(vB.z)*.5+fwidth(an)*.7,pu=smoothstep(.35,1.,sin(vB.z*.22+uCam.w*4.6)*.5+.5),v=smoothstep(.075+pw,.02,l)*step(vB.z,-3.)*smoothstep(-57.,-50.,vB.z)*uE.z*(.35+.65*pu);em=v*uG.x*(1.+3.2*pu);c=mix(c,uC[5],v);}}
 else if(vI==2){float t=clamp(vK,0.,1.);c=mix(uC[4]*.86,uC[4],smoothstep(0.,.6,t));r=.32;if(st){c*=.92+.1*sin(t*46.);em=smoothstep(.45,1.,t)*uG.x*1.3*uE.z;c=mix(c,uC[5],smoothstep(.3,.9,t));}}
 else if(vI==3){vec2 u=vU;float X=abs(u.x),t=clamp((X-1.1)/5.9-.05*u.y+.12*(nz.r-.5),0.,1.);vec2 d=vec2(X,u.y)-vec2(4.1,1.4);float an=atan(d.x,-d.y),ra=length(d);c=mix(uC[2],uC[3],smoothstep(.08,.92,t));c=mix(c,mix(uC[3],vec3(.42,.25,.95),.5),smoothstep(.7,1.,t)*smoothstep(.2,.9,vK+.5*t));float a=an*13.+(nz.g-.5)*2.2,k=abs(fract(a)-.5);c*=mix(1.,.80+.20*smoothstep(.0,.13,k),smoothstep(.5,1.4,ra)*smoothstep(.09,.03,fwidth(a)));c*=.88+.24*nz.b;
  float pw=fwidth(X)+fwidth(u.y),gl=0.;vec2 P=vec2(X,u.y);for(int i=0;i<7;i++){float on=clamp(uG.w-float(i),0.,1.);float s=st4(P-DP[i],i<4?.27:.24);gl=max(gl,smoothstep(1.+pw*2.5,.8,s)*mix(.14,1.,on));if(i>0){float l=seg(P,DP[i-1],DP[i]);gl=max(gl,smoothstep(.012+pw*.62,.004,l)*mix(.08,.62,on));}}{float l=seg(P,DP[3],DP[0]);gl=max(gl,smoothstep(.012+pw*.62,.004,l)*mix(.08,.62,clamp(uG.w-3.,0.,1.)));}
  vec2 q=u*3.4;vec2 id=floor(q),h=vec2(h12(id),h12(id+37.)),fq=fract(q)-.5-(h-.5)*.7;float sz=mix(.03,.10,h12(id+91.)),px=fwidth(q.x)+fwidth(q.y),dst=smoothstep(sz+px*.5,sz*.2,length(fq))*step(.55,h12(id+13.))*(.6+.4*sin(uCam.w*2.4+h.x*40.))*(1.-gl)*sz*sz*4./(sz*sz*4.+px*px);float rim=smoothstep(.42,.62,vK),run=exp(-pow((ra-uG.y)*2.2,2.));
  em=uG.x*(gl*(.8+1.7*lp)+dst*(.6+1.4*lp)+run*1.1);c=mix(c,uC[5],max(gl,max(dst*.7,run*.35)));c=mix(c,GOLD,rim);me=rim*.9;r=mix(.64,.3,rim);sm=rim>.5?0:1;mi=1.;ao=mix(ao,1.,.3);}
 else if(vI==12){float e=clamp(vK,0.,1.),y=abs(vU.y-.5)*2.;c=mix(uC[2],uC[3],smoothstep(.05,1.,e));if(st){c*=.8+.3*nz.b;em=smoothstep(.55,1.,e)*uG.x*1.1*uE.z;c=mix(c,uC[5],smoothstep(.55,1.,e)*.7*uE.z);}else{float vn=abs(fract(vU.y*4.+.08*sin(vU.x*5.))-.5);c*=.86+.20*smoothstep(.02,.2,vn);float rim=smoothstep(.80,.92,y);c=mix(c,mix(c,vec3(1.,.90,.66),.75),rim);em=.10*lp*uG.x;}r=.6;sm=1;mi=1.;ao=mix(ao,1.,.3);}
 else if(vI==4){vec2 e=vU;float s=sign(vB.x),R0=length(e);vec2 g=e-vec2(-.10+uE.x*s,-.02+uE.y);float R=length(g),pu=.36,ir=.68;c=vec3(.93,.94,.95)*mix(1.,.62,smoothstep(.2,.95,e.y));float a=atan(g.y,g.x),fb=.82+.18*sin(a*19.+nz.r*9.)*smoothstep(.25,.6,R);vec3 ic=mix(vec3(1.,.80,.20),vec3(.42,.16,.02),smoothstep(-.55,.45,g.y))*fb;ic=mix(ic,vec3(.16,.06,.01),smoothstep(.56,.68,R));if(st)ic=mix(vec3(1.),uC[5],.5);c=mix(c,ic,smoothstep(ir+.02,ir-.02,R));c=mix(c,vec3(.012,.01,.015),smoothstep(pu+.03,pu-.03,R*(st?1.4:1.)));em=st?smoothstep(.72,.6,R)*4.*uE.z*uG.x:smoothstep(ir,ir-.2,R)*smoothstep(.1,-.6,g.y)*(.18+.5*lp);float hl=max(smoothstep(1.05,.85,st4(g-vec2(-.16*s,.30),.30)),smoothstep(.10,.07,length(g-vec2(.20*s,-.22))));c=mix(c,vec3(1.),hl);em+=hl*(.8+.8*lp);float lid=1.-uG.z*2.;if(e.y>lid||(uG.z>.02&&e.y<-1.+uG.z*.35)){c=uC[0]*vec3(1.35,1.18,1.12);em=0.;r=.5;}else r=.06;}
 else if(vI==5){c=vK>.5?vec3(.86,.30,.32):vec3(.30,.055,.07);r=vK>.5?.35:.5;if(st)c=mix(c,uC[5],.35*uE.z);}
 else if(vI==6){if(vK<.5){c=vec3(.17,.075,.04)*(.85+.4*nz.b);r=.48;N=bump(N,nz.b*.004,1.);}else{c=vec3(.56,.25,.085)*(.88+.24*nz.b);vec2 a=vU*4.2;vec2 f=abs(fract(vec2(a.x+a.y,a.x-a.y))-.5);float ds=min(.5-f.x,.5-f.y),fq=smoothstep(.5,.15,fwidth(a.x)+fwidth(a.y)),h=smoothstep(.0,.30,ds);c*=mix(1.,.62+.42*h,fq);N=bump(N,h*.03*fq,1.);r=.40;ao*=mix(1.,.6+.4*h,fq);}}
 else if(vI==7){c=vec3(1.,.74,.31)*(.94+.1*nz.b);me=.42;r=.29+.12*nz.g;em=.10*lp;}
 else if(vI==8){if(vK>1.85){c=vec3(1.,.72,.36);em=2.5+7.*lp;}else{c=vec3(1.,.70,.22);em=(.7+.7*lp)*(.45+.75*pow(max(dot(N,normalize(vec3(-.3,.75,-.6))),0.),.7))*(.92+.08*sin(uCam.w*3.));me=.2;}r=.3;}
 else if(vI==9){vec3 nv=vec3(.030,.034,.13)*(.8+.5*nz.b);float w=smoothstep(.45,.55,vK);c=mix(nv,GOLD,w);me=w;r=mix(.62,.28,w);N=bump(N,(1.-w)*nz.b*.004,1.);}
 else if(vI==10){float t=clamp(vK,0.,1.);c=mix(uC[2],uC[3],smoothstep(.0,.8,t));em=t*uG.x*.4*uE.z;r=.75;sm=1;mi=1.;}
 else if(vI==13){float w=smoothstep(.45,.55,vK);vec2 a=vU*90.;float wv=.5+.25*sin(a.x)*sin(a.y),fq=smoothstep(2.,.6,fwidth(a.x)+fwidth(a.y));c=uC[6]*(.84+.30*nz.b)*mix(1.,.86+.28*wv,fq);float s=min(min(st4(vU-vec2(2.22,.10),.20),st4(vU-vec2(1.92,-.14),.13)),st4(vU-vec2(2.05,.24),.10));w=max(w,smoothstep(1.1,.8,s));c=mix(c,vec3(.95,.70,.30),w);me=w*.7;r=mix(.85,.4,w);if(w<.5){sm=1;mi=.4;}}
 else{c=vec3(.012,.012,.018);r=.4;}
 if(!st&&(vI==0||vI==3||vI==12||vI==13))em+=uG.x*ao*(.035+.13*smoothstep(-.55,.95,N.y)+.12*pow(1.-abs(dot(N,V)),2.5)); /* 日が落ちても、体の色が沈まないように、上とふちを少し明るくする */ float dn=ign(gl_FragCoord.xy,uJit.z)-.5;g0=vec4(sqrt(sat3(c))+dn/255.,ao);g1=vec4(octE(N),clamp(r,.05,1.),float(sm)/3.);g2=vec4(me,encE(em),mi,float(vM)/255.);}`;

// 竜の色。席の番号の順に使う。名前は、りゅう座の星から [名前, 背, 腹, ひれと膜の根もと, その先, つめ, 星の光, スカーフ]
const lin = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => Math.pow(v / 255, 2.2));
export const COATS = [['エルタニン', 0x5cc8d4, 0xfff0d6, 0x62d6dc, 0x4146d6, 0xfbf0da, 0xffe9a8, 0xf0857a], ['ラスタバン', 0xe58478, 0xfbeedb, 0xf6a88a, 0xb03f8e, 0xf4e7cc, 0xffe2a0, 0x3f86b8], ['トゥバン', 0x62bf88, 0xf6efcf, 0x7cd6a0, 0x1f7f9c, 0xf4e7cc, 0xfff0a8, 0xf0b44a], ['アルタイス', 0xc9d3e6, 0xfdf6ea, 0xbcd4f4, 0x6d6fd6, 0xf4e7cc, 0xd8ecff, 0x4c5fae], ['エダシク', 0x9a86d8, 0xf5e8ee, 0xb49cec, 0x5a2fae, 0xf4e7cc, 0xffd6f4, 0x55b8a6], ['グルミウム', 0xf0b84e, 0xfdf3d8, 0xf8cf74, 0xd8603c, 0xf4e7cc, 0xfff4b8, 0x5a4fb0]].map(([n, ...c]) => ({ n, c: new Float32Array(c.flatMap(lin)) }));
// 雲の大蛇ナルカミ。荒れているときと、しずまったとき
const STORM = [[0x5a5f96, 0xb4b6d6, 0x6a70ac, 0xaab2e6, 0xc9c0e6, 0xffd24a, 0], [0xe6eefc, 0xffffff, 0xd4e4ff, 0xffd9ec, 0xffe9b0, 0xfff2c0, 0]].map(a => new Float32Array(a.flatMap(lin)));

// ============ 姿勢 ============
const G = Array.from({ length: NB }, () => new Float32Array(12)), L = new Float32Array(9), D2 = PI / 180;
const eul = (a, b, c) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); L[0] = cb * cc + sb * sa * sc; L[1] = -cb * sc + sb * sa * cc; L[2] = sb * ca; L[3] = ca * sc; L[4] = ca * cc; L[5] = -sa; L[6] = -sb * cc + cb * sa * sc; L[7] = sb * sc + cb * sa * cc; L[8] = cb * ca; }; // R = Ry*Rx*Rz。a: 前後（＋で下向き） b: 左右の向き（＋で左） c: かたむき（＋で左が上がる）
function joint(M, i, a, b, c) { eul(a, b, c); const J = M.J, j = i * 3, p = G[M.par[i]], g = G[i]; for (let r = 0; r < 3; r++) { const q = r * 4, A = p[q], B = p[q + 1], C = p[q + 2], x = A * L[0] + B * L[3] + C * L[6], y = A * L[1] + B * L[4] + C * L[7], z = A * L[2] + B * L[5] + C * L[8]; g[q] = x; g[q + 1] = y; g[q + 2] = z; g[q + 3] = p[q + 3] + (A * J[j] + B * J[j + 1] + C * J[j + 2]) - (x * J[j] + y * J[j + 1] + z * J[j + 2]); } }
// 姿勢の材料。m: 体の行列（原点は胴のまん中）  ph fl: 羽ばたきの位相と強さ  fold: たたみ具合  sweep: 後ろへ引く度合い  tuck: 脚をしまう（1 飛行中）  sit: 沈みこみ  up: 首を立てる
// ty tp: 首としっぽの曲がり（左右・上下）  hy hp: 頭の向き  jaw: 口  glow run lid: 光・走る光・まぶた  amp: 大きさの倍率
export const state = o => ({ m: null, s: 1, t: Math.random() * 60, ph: 0, fl: 0, gl: 0, fold: 0, sweep: 0, tuck: 1, sit: 0, up: 0, ty: 0, tp: 0, lag: new Float32Array(14), hy: 0, hp: 0, jaw: 0, glow: 1, run: -9, lid: 0, lit: 7, gx: 0, gy: 0, air: 1, bil: 0, sway: 1, ...o });
export function dragonPose(M, S, B) {
  const I = M.id, m = S.m, s = S.s, t = S.t, g0 = G[0], c = Math.cos(S.ph), c1 = Math.cos(S.ph - .75), c2 = Math.cos(S.ph - 1.5), sn = Math.sin(S.ph), fl = S.fl, br = Math.sin(t * 1.35), tk = S.tuck, air = S.air;
  // 羽ばたきに合わせて、体が上下する
  const by = (-.30 * c * fl) * air - S.sit; for (let r = 0; r < 3; r++) { g0[r * 4] = m[r] * s; g0[r * 4 + 1] = m[4 + r] * s; g0[r * 4 + 2] = m[8 + r] * s; g0[r * 4 + 3] = m[12 + r] + m[4 + r] * by * s; }
  joint2(M, 0, .05 * sn * fl * air - .02 * br * (1 - air), 0, 0); joint(M, 1, S.tp * .16 - .05 * sn * fl + .012 * br, S.ty * .10, 0); joint(M, 2, S.tp * .16 - .05 * sn * fl + (1 - air) * -.03 * br, S.ty * .12, 0);
  // 首：曲がる側へ先に向く。待つときは立てる
  const U = S.up, nk = [[-.14, .20], [-.08, .22], [.02, .24], [.06, .26]]; for (let i = 0; i < 4; i++) joint(M, 3 + i, U * nk[i][0] + S.hp * .16 + S.tp * .13 + .035 * c1 * fl * (i < 2 ? 1 : -1) + .018 * Math.sin(t * 1.1 - i * .5), S.hy * nk[i][1] + S.ty * .17 + .03 * Math.sin(t * .8 - i * .6), 0);
  joint(M, 7, U * .12 + S.hp * .36 - .05 * c1 * fl + .02 * br + (S.head || 0), S.hy * .22 + S.ty * .10, S.tilt || 0); joint(M, 8, S.jaw * .52, 0, 0);
  // しっぽ：遅れてついてくる
  for (let i = 0; i < 7; i++) { const w = (i + 1) / 7, a = S.lag[i * 2], b = S.lag[i * 2 + 1]; joint(M, 9 + i, -b * .22 + .05 * w * Math.sin(S.ph - 1.2 - i * .55) * fl + (1 - air) * [-.16, -.12, .02, .14, .18, .18, .16][i] + .03 * Math.sin(t * .9 - i * .7), -a * .24 + (.03 + .07 * (1 - air)) * w * Math.sin(t * (air ? 1.5 : .8) - i * .62) + (1 - air) * (S.curl || 0) * .16, 0); }
  // つばさ
  const f = S.fold, k = S.sweep * (1 - f), up = Math.max(0, sn) * fl; for (const [q, o] of [[1, 16], [-1, 27]]) {
    const bank = q * (S.bk || 0), A = (.62 * c + .10) * fl + (.13 + S.gl) * (1 - f) * (1 - Math.min(1, fl) * .5) + bank * .10, tw = (.22 * sn * fl) * (1 - f);
    joint(M, o, -tw, q * (f * 24 * D2 + k * .42 + up * .16), q * (A * (1 - f * .8) + f * 12 * D2)); joint(M, o + 1, f * .10, q * (f * -104 * D2 - k * .52 - up * .42), q * ((.34 * c1 * fl) * (1 - f) + f * -16 * D2)); joint(M, o + 2, f * -.16, q * (f * 10 * D2 + k * .18 + up * .24), q * ((.40 * c2 * fl + .05) * (1 - f)));
    for (let i = 0; i < 4; i++) { const j = o + 3 + i * 2, F = [142, 108, 83, 58][i] * D2; joint(M, j, 0, q * (f * F + k * [.62, .44, .26, .10][i] + up * [.30, .22, .14, .06][i]), q * ((.16 * c2 * fl - .02 * i) * (1 - f) + f * (i * .035 - .05))); joint(M, j + 1, 0, q * (f * [.16, .12, .05, 0][i] + k * .10), q * ((.30 * Math.cos(S.ph - 2.1) * fl + .10 * (S.gl > 0 ? 1 : .5)) * (1 - f))); }
  }
  // 脚：飛ぶときは、前脚を前へ、後ろ脚をうしろへのばす
  const z = S.sit * 1.25; for (const [q, o, h] of [[1, 38, 1], [-1, 41, 1], [1, 44, 0], [-1, 47, 0]]) { const w = tk * .10 * Math.sin(t * 2.3 + o * .8) + tk * .12 * sn * fl; if (h) { joint(M, o, tk * 1.10 + w - z * .75, 0, q * tk * .06); joint(M, o + 1, tk * .30 + z * 1.4 + w * .6, 0, 0); joint(M, o + 2, tk * .42 - z * .66, 0, 0); } else { joint(M, o, tk * -.95 + w + z * .55, 0, q * tk * .05); joint(M, o + 1, tk * -.22 - z * 1.25 + w * .5, 0, 0); joint(M, o + 2, tk * .62 + z * .7 - w * .5, 0, 0); } }
  for (let i = 0; i < NB; i++) B.set(G[i], i * 12); return B;
}
// 腰は体の行列のすぐ下。胴のまん中を支点に回す
function joint2(M, i, a, b, c) { const p = G[0]; T0.set(p); eul(a, b, c); for (let r = 0; r < 3; r++) { const q = r * 4, A = T0[q], B = T0[q + 1], C = T0[q + 2]; p[q] = A * L[0] + B * L[3] + C * L[6]; p[q + 1] = A * L[1] + B * L[4] + C * L[7]; p[q + 2] = A * L[2] + B * L[5] + C * L[8]; } } const T0 = new Float32Array(12);
export const col = (B, i) => { const o = i * 12; return new Float32Array([B[o], B[o + 4], B[o + 8], 0, B[o + 1], B[o + 5], B[o + 9], 0, B[o + 2], B[o + 6], B[o + 10], 0, B[o + 3], B[o + 7], B[o + 11], 1]); }; // 骨 i の行列を、列優先の 4x4 にする
export const SEAT = s => [s * .455, 1.07, -.52]; // ゴンドラの席（背骨の骨の座標）。s: 1 左、-1 右

// ============ 園に出す竜たち ============
const ID0 = 81, ID1 = 129; // 残像を防ぐための番号（この範囲は竜だけが使う）
const SPAN = 11; // 体を包む球の半径
export class Wyrms {
  constructor(q) { this.q = q; this.list = []; this.ids = []; for (let i = ID1; i >= ID0; i--) this.ids.push(i); this.P = new Prog('竜', VS, FS); this.Pd = new Prog('竜の影', VSD, 'void main(){}'); this.G = {}; this.im = new Int32Array(8); loadWyrm().catch(() => { }); }
  get ready() { return !!DATA.dragon; }
  // n: 残像を防ぐ番号の数（7 体の部分ごと・3 胴と左右のつばさ・1 全体）
  add(o = {}) { const n = o.n || 3, it = { k: 'dragon', S: null, B: new Float32Array(BL), ids: this.ids.length >= n ? this.ids.splice(-n) : [], pm: [], hide: 0, coat: 0, r: SPAN, vis: 0, lod: 1, d: 0, fill: null, calm: 0, wild: 1, ...o }; if (!it.S) it.S = state({}); this.list.push(it); return it; }
  drop(it) { const i = this.list.indexOf(it); if (i < 0) return; this.list.splice(i, 1); this.ids.push(...it.ids); it.ids = []; }
  // 形を GPU へ送る（はじめて描くとき）
  mesh(k) { const M = DATA[k]; if (!M || this.G[k]) return this.G[k]; return this.G[k] = M.lod.map(l => { const v = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(M.buf, M.off + l.v, l.n * 24), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(M.buf, M.off + l.i, l.m * 2), gl.STATIC_DRAW); const at = (i, n, t, nm, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, nm, 24, o); }, ai = (i, n, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(i, n, gl.UNSIGNED_BYTE, 24, o); }; at(0, 3, gl.SHORT, false, 0); at(1, 2, gl.UNSIGNED_BYTE, true, 6); at(2, 3, gl.BYTE, true, 8); ai(4, 1, 11); at(3, 2, gl.SHORT, false, 12); ai(5, 4, 16); at(6, 3, gl.UNSIGNED_BYTE, true, 20); ai(7, 1, 23); gl.bindVertexArray(null); return { v, m: l.m }; }); }
  // 骨の行列をすぐに求める（乗る人の席を決めるときなど）
  pose(it) { if (!DATA[it.k]) return null; it.fill ? it.fill(it.B) : dragonPose(DATA[it.k], it.S, it.B); it.fresh = 1; return it.B; }
  // 骨 i に取りつけた点の行列
  mat(it, i, p) { const m = col(it.B, i); return p ? mmul(m, T(...p)) : m; }
  prep(r, cam, pl) {
    const q = this.q, e = cam.p, far = (q.base === 'high' ? 62 : q.base === 'mid' ? 46 : 32) * (Math.tan(.5) / Math.tan(cam.fov / 2));
    for (const it of this.list) { if (it.hide || !DATA[it.k] || (!it.S.m && !it.fill)) { it.vis = it.sh = 0; it.pm.length = 0; continue; } const c = it.c || [it.S.m[12], it.S.m[13], it.S.m[14]], R = it.r * (it.S.s || 1); it.cc = c; it.d = Math.max(0, Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]) - R * .5); let v = 1; for (let i = 0; i < 6; i++) { const p = pl[i]; if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -R) { v = 0; break; } } it.vis = v; it.sh = it.d < 130; it.lod = it.d > far ? 1 : 0; if (!v && !it.sh && !it.fresh) { it.pm.length = 0; continue; } if (!it.fresh) this.pose(it); it.fresh = 0; const n = it.ids.length, g = it.k === 'storm' ? [2, 6, 10, 14, 18, 22, 24] : n === 7 ? [0, 7, 17, 21, 28, 32, 12] : n === 3 ? [0, 17, 28] : [0]; for (let i = 0; i < n; i++) { const m = col(it.B, g[i]); r.motion(it.ids[i], m, it.pm[i] || m); it.pm[i] = m; } }
  }
  each(P, vp, r, ok, lod) { P.use().m('uMVP', vp); for (const it of this.list) { if (!ok(it)) continue; const M = DATA[it.k], G = this.mesh(it.k), l = lod === undefined ? it.lod : lod, S = it.S; gl.uniform4fv(P.u.uB, it.B); P.f('uS', M.sc, S.bil || 0, S.t || 0, S.sway === undefined ? 1 : S.sway); if (r) { const n = it.ids.length, I = this.im; for (let i = 0; i < 7; i++) I[i] = !n ? 0 : n === 7 ? it.ids[i] : n === 3 ? it.ids[i === 2 || i === 3 ? 1 : i === 4 || i === 5 ? 2 : 0] : it.ids[0]; gl.uniform1iv(P.u.uId, I); let C = COATS[it.coat % COATS.length].c; if (it.k === 'storm') { C = this.sc || (this.sc = new Float32Array(21)); for (let i = 0; i < 21; i++) C[i] = mix(STORM[0][i], STORM[1][i], it.calm); } P.v3('uC', C).f('uG', S.glow, S.run, S.lid, S.lit).f('uE', S.gx || 0, S.gy || 0, it.wild).f('uQ', M.su, it.k === 'storm' ? 1 : 0); } gl.bindVertexArray(G[l].v); gl.drawElements(gl.TRIANGLES, G[l].m, gl.UNSIGNED_SHORT, 0); } }
  gbuf(r, vp) { if (this.list.some(i => i.vis)) this.each(this.P.use().tex('uNoise', r.noise), vp, r, i => i.vis); }
  shadow(r, vp, i) { if (i > 1) return; const s = r.cas[i].r, ok = it => { if (it.hide || !it.sh || !it.cc || !DATA[it.k]) return false; const c = it.cc, R = it.r * (it.S.s || 1), x = vp[0] * c[0] + vp[4] * c[1] + vp[8] * c[2] + vp[12], y = vp[1] * c[0] + vp[5] * c[1] + vp[9] * c[2] + vp[13]; return Math.abs(x) < 1 + R / s && Math.abs(y) < 1 + R / s; }; if (this.list.some(ok)) this.each(this.Pd, vp, null, ok, i ? 1 : this.q.base === 'high' ? 0 : 1); }
}
// 飛ぶ姿勢を、動きに合わせてなめらかに変える。o: { flap 0〜1, rate, dive 0〜1, turn 左が＋(rad/s), rise 上が＋(rad/s), bank }
export function fly(S, dt, o) { const k = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt * s)); S.t += dt; S.fl = k(S.fl, o.flap, 4.5); S.ph = (S.ph + dt * o.rate) % TAU; S.sweep = k(S.sweep, o.dive || 0, 3.2); S.fold = k(S.fold, o.fold || 0, 6); S.gl = k(S.gl, .04 + .10 * (1 - (o.dive || 0)), 2); S.bk = k(S.bk || 0, o.bank || 0, 5); S.ty = k(S.ty, clamp((o.turn || 0) * .9, -1, 1), 3.5); S.tp = k(S.tp, clamp(-(o.rise || 0) * .8, -1, 1), 3.5); S.bil = .16 * S.fl * Math.sin(S.ph) + .07; const L = S.lag; L[0] = k(L[0], S.ty, 5); L[1] = k(L[1], S.tp, 5); for (let i = 1; i < 7; i++) { L[i * 2] = k(L[i * 2], L[i * 2 - 2], 7); L[i * 2 + 1] = k(L[i * 2 + 1], L[i * 2 - 1], 7); } }

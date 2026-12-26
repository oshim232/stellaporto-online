// 海の中の見え方：水面から届く光と網目のゆらぎ、青く沈む霞、光の筋、くらげや泡の透け、光の粒
// 園の描き方とは別の組で、乗り物「星すくい潜水艇」に乗ったときだけ用意する
import { gl, Prog } from './gl.js';
import { FRAME, UTIL, BRDF, SHADOW } from './glsl.js';
import { VS_STATIC } from './shaders.js';
import { rng, TAU } from './math.js';

// uSea: 水面からの光・網目の強さ・水面の高さ・光の筋  uMist: 霞の濃さ・水面のきらめき・-・-  uAu/uAd: 上下からの明かり  uFu/uFd: 霞の色（上・下）  uAbs: 色ごとの吸われやすさ
const SEA = `uniform vec4 uSea,uMist;uniform vec3 uAu,uAd,uFu,uFd,uAbs;
vec3 mist(vec3 d){float k=smoothstep(-.75,.95,d.y);return mix(uFd,uFu,k*k*(.35+.65*k));}
float net(sampler2D s,vec2 p,float t){float a=texture(s,p*.052+vec2(t*.010,t*.006)).g-texture(s,p*.046+vec2(-t*.007,t*.009)+.37).g,b=texture(s,p*.093+vec2(-t*.012,t*.005)+.11).b-texture(s,p*.084+vec2(t*.011,-t*.008)+.71).b;a=1.-sat(abs(a)*15.);b=1.-sat(abs(b)*13.);return a*a*1.5+b*b*.8;}
`;
const FS_SEA = FRAME + UTIL + BRDF + SHADOW + SEA + `
uniform sampler2D uG0,uG1,uG2,uZ,uAO,uLi,uNoise;uniform usampler2D uCl;uniform vec4 uCluP;in vec2 uv;out vec4 o;
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);float z=texelFetch(uZ,ip,0).r;if(z>=1.){o=vec4(0,0,0,1);return;}vec4 a=texelFetch(uG0,ip,0),b=texelFetch(uG1,ip,0),c=texelFetch(uG2,ip,0),w=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);
 vec3 P=w.xyz/w.w,N=octD(b.xy),V=uCam.xyz-P;float vd=length(V);V/=vd;float vz=dot(P-uCam.xyz,-vec3(uView[0].z,uView[1].z,uView[2].z));int sm=int(b.w*3.+.5);vec3 alb=a.rgb*a.rgb;float me=c.r,em=decE(c.g),rg=max(b.z,.08),rn=ign(gl_FragCoord.xy,uJit.z);
 #if AOS>0
 float ao=textureLod(uAO,uv,0.).r;
 #else
 float ao=1.;
 #endif
 float cav=a.a;vec3 f0=mix(vec3(.04),alb,me),df=alb*(1.-me),L=uSun.xyz;float nl=dot(N,L),nv=max(dot(N,V),1e-3),r2=rg*rg;
 float dp=max(uSea.z-P.y,0.),s=nl>0.||sm==1?shSun(P,N,sm==1?.6:max(nl,.02),rn):0.;vec2 q=P.xz-L.xz/L.y*P.y;float nt=net(uNoise,q,uCam.w)*exp(-dp*.035);
 vec3 E=uSunC.rgb*uSea.x*s*exp(-dp*uAbs*.55)*(.55+nt*uSea.y);vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
 float wl=sm==1||sm==2?sat((nl+.4)/1.4):sat(nl);vec3 C=df/PI*E*wl;if(nl>0.)C+=E*nl*F_S(f0,vh)*D_GGX(max(r2*r2,4e-3),nh)*V_S(r2*r2,nv,nl);
 vec3 am=mix(uAd,uAu,N.y*.5+.5)*mix(1.,exp(-dp*.02),.5);if(sm==2)am=am*1.35+uAu*.35;C+=df*am*ao*cav;
 vec3 R=reflect(-V,N);vec2 eb=envB(rg,nv);C+=mix(uAd*.6,uAu*1.7,smoothstep(-.3,.9,R.y))*(f0*eb.x+eb.y)*ao*cav;
 if(uCluP.x>0.&&vz<uCluP.w){ivec3 cl=ivec3(uv*vec2(16,8),clamp(log(max(vz,1.))/log(uCluP.w)*12.,0.,11.));ivec2 bs=ivec2(cl.x+cl.y*16,cl.z*4);uvec4 cv=uvec4(255u);for(int i=0;i<LMAX;i++){int k4=i-(i/4)*4;if(k4==0)cv=texelFetch(uCl,bs+ivec2(0,i/4),0);uint id=k4==0?cv.x:k4==1?cv.y:k4==2?cv.z:cv.w;if(id==255u)break;vec4 l0=texelFetch(uLi,ivec2(0,int(id)),0),l1=texelFetch(uLi,ivec2(1,int(id)),0),l2=texelFetch(uLi,ivec2(2,int(id)),0);vec3 d=l0.xyz-P;float d2=dot(d,d),g=d2/(l0.w*l0.w);if(g>=1.)continue;d/=sqrt(d2);float at=(1.-g*g);at*=at;at/=d2+.35;if(l2.w>-1.){float cs=dot(-d,l2.xyz);at*=smoothstep(l2.w,mix(l2.w,1.,.55),cs);}
  float n0=dot(N,d);vec3 e=l1.rgb*at;C+=e*df*.05*ao;if(sm==1)n0=sat(n0*.6+.4);if(n0<=0.)continue;vec3 h=normalize(d+V);C+=e*n0*(df/PI*mix(1.,ao,.6)+F_S(f0,max(dot(V,h),0.))*min(D_GGX(max(r2*r2,4e-3),max(dot(N,h),0.))*V_S(r2*r2,nv,n0),20.));}}
 C+=alb*em;C*=exp(-vd*uAbs);{float k=dot(C,vec3(1));if(isnan(k)||isinf(k)||!(k<1e6))C=vec3(.02);}o=vec4(clamp(C,vec3(0),vec3(200)),1.);}`;
// 霞・光の筋・下から見上げた水面
const FS_MIST = FRAME + UTIL + SEA + `
uniform sampler2D uZ,uNoise;in vec2 uv;out vec4 o;
void main(){float z=texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r;vec4 p=uIVP*vec4(uv*2.-1.,min(z,.999999)*2.-1.,1.);vec3 d=p.xyz/p.w-uCam.xyz;float t=length(d);d/=t;if(z>=1.)t=400.;float sf=0.,al=1.;
 if(d.y>.02&&uCam.y<uSea.z){float ts=(uSea.z-uCam.y)/d.y;if(ts<t){t=ts;sf=1.;al=0.;}}
 float T=exp(-t*uMist.x);vec3 f=mist(d)*(1.-T);
 if(sf>0.){vec2 q=uCam.xz+d.xz*t;float n=net(uNoise,q*.7,uCam.w*1.4);float win=smoothstep(.35,.95,d.y);vec3 c=mix(uFu*1.1,uSunC.rgb*uSea.x*.16*vec3(.7,1.,1.),win*.6)*(.55+n*uMist.y);c+=uSunC.rgb*uSea.x*.5*pow(sat(dot(d,uSun.xyz)),40.);f+=c*T*exp(-t*uAbs*.6);}
 if(uSea.w>.001){float jt=ign(gl_FragCoord.xy,uJit.z),m=min(t,30.),r=0.;for(int i=0;i<RAYS;i++){float k=m*(float(i)+jt)/float(RAYS);vec3 q=uCam.xyz+d*k;vec2 u=q.xz-uSun.xz/uSun.y*q.y;float n=textureLod(uNoise,u*.021+vec2(uCam.w*.0035,-uCam.w*.0022),1.).g+.5*textureLod(uNoise,u*.052-vec2(uCam.w*.005,0.),2.).b;r+=smoothstep(.70,1.08,n)*exp(-k*.05)*exp(-max(uSea.z-q.y,0.)*.05);}f+=mix(uFu,vec3(.75,1.,.95),.45)*r/float(RAYS)*m*uSea.w*(.35+.65*sat(dot(d,uSun.xyz)*.5+.5));}
 o=vec4(f,T*al);}`;
// 透ける物：くらげ・泡・ガラス。p1 は光の強さ
const FS_JELLY = FRAME + UTIL + SEA + `
in vec3 vP;in vec3 vN;in vec4 vT;in vec2 vU;in vec4 vC;in vec4 vMf;in vec4 vI;uniform sampler2D uZ;out vec4 o;
void main(){if(gl_FragCoord.z>texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r)discard;vec3 N=normalize(vN),V=uCam.xyz-vP;float d=length(V);V/=d;float nv=abs(dot(N,V)),rim=pow(1.-nv,2.4),em=exp2(floor(vMf.y+.5)/255.*7.)-1.;vec3 c=vC.rgb*vC.rgb,R=reflect(-V,N);float a=mix(.10+.10*min(em,1.),.80,rim);
 vec3 k=c*mix(uAd,uAu,N.y*.5+.5)*(.8+2.*rim)+c*em*(.3+1.3*rim)+uAu*pow(sat(R.y),24.)*1.2;float T=exp(-d*uMist.x);k=mix(mist(-V),k*exp(-d*uAbs),T);o=vec4(k*a,a)*smoothstep(.2,.7,d);}`;
// 光の粒。aK: 種類（0 にじみ 1 四つの光芒 2 泡 3 輪 4 五つ角の星 5 ふちのある、透けない星）・向き・霞の受けやすさ
const VS_SPK = FRAME + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;layout(location=2) in vec4 aK;uniform vec4 uP;out vec4 vC;out vec4 vK;
void main(){vec4 q=uVP*vec4(aP.xyz,1.);gl_Position=q;float px=aP.w/max(q.w,.01)*uP.x,m=aK.x>1.5&&aK.x<3.5?1.:2.4;gl_PointSize=clamp(px,m,uP.y);float f=exp(-q.w*uP.z*aK.z);vC=vec4(aC.rgb,aC.a*min(1.,px*px/(m*m))*f);vK=aK;if(q.w<.06||vC.a<.003){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;}}`;
const FS_SPK = UTIL + `in vec4 vC;in vec4 vK;uniform sampler2D uZ;out vec4 o;
void main(){if(gl_FragCoord.z>texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r)discard;vec2 p=gl_PointCoord*2.-1.;float c=cos(vK.y),s=sin(vK.y);p=mat2(c,-s,s,c)*p;float r=length(p),a=0.,b=0.;vec3 k=vC.rgb;
 if(vK.x<.5){a=sat(1.-r);a*=a*a;}
 else if(vK.x<1.5){vec2 q=abs(p);float e=sqrt(q.x)+sqrt(q.y);a=1.3*pow(max(1.-e,1e-4),.8)+.9*exp(-r*r*26.);}
 else if(vK.x<2.5){float e=smoothstep(1.,.9,r);a=e*(.10+.9*smoothstep(.66,.97,r)*(.4+.6*sat(-p.y*.8+.45)))+.9*smoothstep(.2,.05,length(p-vec2(-.34,-.4)));b=.12*e;}
 else if(vK.x<3.5)a=smoothstep(1.,.88,r)*smoothstep(.55,.9,r);
 else if(vK.x>4.5){float g=atan(p.x+1e-5,-p.y),R=mix(.5,.98,pow(max(.5+.5*cos(5.*g),1e-4),1.05)),e=smoothstep(R,R-.08,r);a=e*mix(.22,1.,smoothstep(R-.14,R-.24,r))*(.92+.3*exp(-r*r*7.));b=e;}
 else{float g=atan(p.x+1e-5,-p.y),R=mix(.5,.98,pow(max(.5+.5*cos(5.*g),1e-4),1.15)),e=smoothstep(R,R-.1,r);a=e*(.8+.5*exp(-r*r*5.))+.25*pow(sat(1.-r),2.);}
 a=clamp(a,0.,4.);o=vec4(k*vC.a*a,vC.a*b);}`;
// 水中の細かなちり：目のまわりの箱の中をいつまでも漂う
const VS_DUST = FRAME + UTIL + `layout(location=0) in vec4 aP;uniform vec4 uP;out vec4 vC;out vec4 vK;const vec3 B=vec3(22.,13.,22.);
void main(){vec3 d=vec3(.04,-.05,.02)*uCam.w*(.5+aP.w)+vec3(sin(uCam.w*.3+aP.w*40.),cos(uCam.w*.23+aP.w*31.),sin(uCam.w*.27+aP.w*17.))*.25,p=(fract(aP.xyz+(d-uCam.xyz)/B)-.5)*B;vec4 q=uVP*vec4(p+uCam.xyz,1.);gl_Position=q;float px=.03*(.5+aP.w)/max(q.w,.01)*uP.x;gl_PointSize=clamp(px,1.5,uP.y);float e=smoothstep(11.,7.,length(p))*smoothstep(.5,1.6,q.w);vC=vec4(vec3(.65,.9,.95),.16*e*min(1.,px*px/2.25)*uP.w);vK=vec4(0.);if(q.w<.1||e<.01)gl_Position=vec4(2.,2.,2.,1.);}`;

// 組み立て。light / skyfog / glass を差し替える
export function seaProgs(q) { const D = { SHQ: q.SHQ, SHN: q.SHN, AOS: q.AOS, LMAX: q.LMAX }; return { light: new Prog('sea', 0, FS_SEA, D), skyfog: new Prog('mist', 0, FS_MIST, { RAYS: q.base === 'mini' ? 3 : q.base === 'high' ? 8 : 5 }), glass: new Prog('jelly', VS_STATIC, FS_JELLY) }; }
export class Sparks {
  constructor(max = 900) {
    this.max = max; this.p = new Prog('spk', VS_SPK, FS_SPK); this.pd = new Prog('dust', VS_DUST, FS_SPK); this.D = new Float32Array(max * 12); this.n = 0; this.L = []; this.R = rng(77); this.mist = 0; this.dust = 0;
    this.v = gl.createVertexArray(); this.b = gl.createBuffer(); gl.bindVertexArray(this.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, this.D.byteLength, gl.DYNAMIC_DRAW); for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 48, k * 16); }
    const m = this.nd = 260, A = new Float32Array(m * 4); for (let i = 0; i < A.length; i++) A[i] = this.R(); this.vd = gl.createVertexArray(); this.bd = gl.createBuffer(); gl.bindVertexArray(this.vd); gl.bindBuffer(gl.ARRAY_BUFFER, this.bd); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  }
  // 生きている粒：{p,v,s,c,a,k,life,t,g,drag,rot,grow,to}。to があれば、そこへ吸い寄せられる
  add(o) { if (this.L.length < this.max * .8) this.L.push({ t: 0, g: 0, drag: 1.5, rot: 0, spin: 0, grow: 0, k: 0, a: 1, m: 1, ...o }); }
  put(p, s, c, a, k = 0, rot = 0, m = 1) { if (this.n >= this.max || !(a > .003) || !(s > 0)) return; const D = this.D, o = this.n++ * 12; D[o] = p[0]; D[o + 1] = p[1]; D[o + 2] = p[2]; D[o + 3] = s; D[o + 4] = c[0]; D[o + 5] = c[1]; D[o + 6] = c[2]; D[o + 7] = a; D[o + 8] = k; D[o + 9] = rot; D[o + 10] = m; }
  begin(dt) {
    this.n = 0; const L = this.L; let j = 0; for (let i = 0; i < L.length; i++) { const q = L[i]; q.t += dt; if (q.t >= q.life) { q.end && q.end(q); continue; } L[j++] = q; if (q.t < 0) continue; const f = q.t / q.life; if (q.path) q.path(q, f, dt); else { const d = Math.exp(-q.drag * dt); for (let i = 0; i < 3; i++) { q.v[i] *= d; q.p[i] += q.v[i] * dt; } q.v[1] += q.g * dt; }
      q.rot += q.spin * dt; this.put(q.p, q.s * (1 + q.grow * f), q.c, q.a * Math.min(1, q.t * 14) * (q.hold ? 1 - Math.pow(f, 6) : (1 - f) * (1 - f * .3)), q.k, q.rot, q.m); } L.length = j;
  }
  // ぱっと散る光
  burst(p, c, n = 14, v = 3, s = .16, life = .75) { const R = this.R; for (let i = 0; i < n; i++) { const a = R.r(0, TAU), y = R.r(-1, 1), h = Math.sqrt(1 - y * y), w = v * R.r(.5, 1.15); this.add({ p: p.slice(), v: [Math.sin(a) * h * w, y * w, Math.cos(a) * h * w], s: s * R.r(.6, 1.5), c, a: R.r(.7, 1.3), k: i % 3 ? 1 : 0, life: life * R.r(.7, 1.25), g: .5, drag: 2.6, rot: R.r(0, 1.5), spin: R.r(-3, 3) }); } this.add({ p: p.slice(), v: [0, 0, 0], s: s * 5, c, a: .9, k: 0, life: .35, grow: .8 }); this.add({ p: p.slice(), v: [0, 0, 0], s: s * 3, c, a: .55, k: 3, life: .5, grow: 3.2 }); }
  fwd(r) {
    const px = r.h * .5 / Math.tan(r.cam.fov / 2) * 2, mx = Math.min(r.h * .6, 480); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (this.dust > .01) { this.pd.use().tex('uZ', r.rt.z).f('uP', px, 24, 0, this.dust); gl.bindVertexArray(this.vd); gl.drawArrays(gl.POINTS, 0, this.nd); }
    if (this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.D.subarray(0, this.n * 12)); this.p.use().tex('uZ', r.rt.z).f('uP', px, mx, this.mist, 0); gl.bindVertexArray(this.v); gl.drawArrays(gl.POINTS, 0, this.n); }
  }
  free() { gl.deleteVertexArray(this.v); gl.deleteVertexArray(this.vd); gl.deleteBuffer(this.b); gl.deleteBuffer(this.bd); for (const p of [this.p, this.pd]) freeProg(p); }
}
export const freeProg = p => { gl.deleteProgram(p.p); gl.deleteShader(p.vs); gl.deleteShader(p.fs); };

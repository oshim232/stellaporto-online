// 宇宙の見え方：星空と星雲、惑星、船や岩に当たる光、盾や合体砲などの透ける光、流れていく塵の筋。
// 園の描き方とは別の組で、「星船オーロラ号」に乗ったときだけ用意する
import { gl, Prog, bindF, tri, mipmap } from './gl.js';
import { FRAME, UTIL, BRDF, SHADOW } from './glsl.js';
import { VS_STATIC } from './shaders.js';
import { rng } from './math.js';

// uAu/uAd: 上下からの明かり  uRc: ふちの明かり  uRd: その向きと強さ  uSk: 空の回転（向き→星空）
const SKYU = `uniform samplerCube uNeb;uniform mat4 uSk;uniform vec3 uAu,uAd,uRc;uniform vec4 uRd;`;
const FS_SPACE = FRAME + UTIL + BRDF + SHADOW + SKYU + `
uniform sampler2D uG0,uG1,uG2,uZ,uAO,uLi;uniform usampler2D uCl;uniform vec4 uCluP;in vec2 uv;out vec4 o;
float shad(vec3 P,vec3 N,float nl,float rn){vec3 q;int c=-1;for(int i=0;i<2;i++){q=(uSM[i]*vec4(P,1.)).xyz;vec2 a=abs(q.xy-.5);if(max(a.x,a.y)<.47&&q.z<1.){c=i;break;}}if(c<0)return 1.;float tx=uCas[c].x,sl=sqrt(1.-nl*nl);q=(uSM[c]*vec4(P+N*(tx*(1.2+2.2*sl)+.01),1.)).xyz;float b=(tx*.8+.005)/uCas[c].y,w=tx/uCas[c].z*.9,a0=rn*6.283,s=0.;for(int i=0;i<4;i++){float a=a0+float(i)*2.4,r=sqrt((float(i)+.5)*.25)*w;s+=shTap(q.xy+vec2(cos(a),sin(a))*r,c,q.z-b);}return s*.25;}
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);float z=texelFetch(uZ,ip,0).r;if(z>=1.){o=vec4(0,0,0,1);return;}vec4 a=texelFetch(uG0,ip,0),b=texelFetch(uG1,ip,0),c=texelFetch(uG2,ip,0),w=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);
 vec3 P=w.xyz/w.w,N=octD(b.xy),V=uCam.xyz-P;float vd=length(V);V/=vd;float vz=dot(P-uCam.xyz,-vec3(uView[0].z,uView[1].z,uView[2].z));int sm=int(b.w*3.+.5);vec3 alb=a.rgb*a.rgb;float me=c.r,em=decE(c.g),rg=max(b.z,.07),rn=ign(gl_FragCoord.xy,uJit.z);
 #if AOS>0
 float ao=textureLod(uAO,uv,0.).r;
 #else
 float ao=1.;
 #endif
 float cav=a.a;vec3 f0=mix(vec3(.04),alb,me),df=alb*(1.-me),L=uSun.xyz;float nl=dot(N,L),nv=max(dot(N,V),1e-3),r2=rg*rg,s=nl>0.||sm>0?shad(P,N,max(nl,.05),rn):0.;
 vec3 E=uSunC.rgb*s,H=normalize(L+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),wl=sm==1||sm==2?sat((nl+.3)/1.3):sat(nl);vec3 C=df/PI*E*wl;if(nl>0.)C+=min(E*nl*F_S(f0,vh)*D_GGX(max(r2*r2,2e-3),nh)*V_S(r2*r2,nv,nl),vec3(24));
 vec3 am=mix(uAd,uAu,N.y*.5+.5);C+=df*am*ao*cav;vec3 R=reflect(-V,N);vec2 eb=envB(rg,nv);C+=(textureLod(uNeb,(uSk*vec4(R,0)).xyz,rg*6.).rgb*1.6+am*.35)*(f0*eb.x+eb.y)*ao*cav;
 C+=uRc*uRd.w*pow(1.-nv,2.6)*(.25+.75*sat(dot(N,uRd.xyz)*.6+.4))*(.35+.65*alb)*cav;
 if(uCluP.x>0.&&vz<uCluP.w){ivec3 cl=ivec3(uv*vec2(16,8),clamp(log(max(vz,1.))/log(uCluP.w)*12.,0.,11.));ivec2 bs=ivec2(cl.x+cl.y*16,cl.z*4);uvec4 cv=uvec4(255u);for(int i=0;i<LMAX;i++){int k4=i-(i/4)*4;if(k4==0)cv=texelFetch(uCl,bs+ivec2(0,i/4),0);uint id=k4==0?cv.x:k4==1?cv.y:k4==2?cv.z:cv.w;if(id==255u)break;vec4 l0=texelFetch(uLi,ivec2(0,int(id)),0),l1=texelFetch(uLi,ivec2(1,int(id)),0),l2=texelFetch(uLi,ivec2(2,int(id)),0);vec3 d=l0.xyz-P;float d2=dot(d,d),g=d2/(l0.w*l0.w);if(g>=1.)continue;d/=sqrt(d2);float at=(1.-g*g);at*=at;at/=d2+.35;if(l2.w>-1.){float cs=dot(-d,l2.xyz);at*=smoothstep(l2.w,mix(l2.w,1.,.55),cs);}
  float n0=dot(N,d);vec3 e=l1.rgb*at;C+=e*df*.05*ao;if(n0<=0.)continue;vec3 h=normalize(d+V);C+=e*n0*(df/PI*mix(1.,ao,.5)+F_S(f0,max(dot(V,h),0.))*min(D_GGX(max(r2*r2,2e-3),max(dot(N,h),0.))*V_S(r2*r2,nv,n0),20.));}}
 C+=alb*em;{float k=dot(C,vec3(1));if(isnan(k)||isinf(k)||!(k<1e6))C=vec3(.02);}o=vec4(clamp(C,vec3(0),vec3(200)),1.);}`;

// 星空。uPl: 惑星の向き（星空の側）と見かけの大きさ、uPk: [星の明るさ, 吸いこまれて暗くなる度合い, 惑星の明るさ, 太陽]
const FS_SKY = FRAME + UTIL + SKYU + `
uniform sampler2D uZ,uNoise;uniform vec4 uPl[3],uPk;in vec2 uv;out vec4 o;
vec3 star(vec3 d,float n,float th,float g){vec3 q=d*n,i=floor(q);uint h=uhash(uint(int(i.x)+4096)+uhash(uint(int(i.y)+4096)+uhash(uint(int(i.z)+4096))));float r=float(h&65535u)/65535.;if(r<th)return vec3(0);vec3 c=i+.5+(vec3(h>>16u&63u,h>>22u&63u,h>>26u&63u)/63.-.5)*.5;float l=length(q-c),k=(r-th)/(1.-th),t=float(h>>18u&255u)/255.;return mix(vec3(1.,.78,.55),vec3(.62,.8,1.),t)*exp(-l*l*g)*(.25+2.2*k*k*k)*(.8+.2*sin(uCam.w*(1.+3.*t)+t*60.));}
vec3 ball(vec3 d,vec4 p,int k,vec3 bg,vec3 sun){float mu=dot(d,p.xyz);if(mu<.2)return bg;vec3 X=normalize(cross(vec3(.18,1.,.1),p.xyz)),Y=cross(p.xyz,X);vec2 q=vec2(dot(d,X),dot(d,Y))/mu/p.w;float r=length(q);if(k==1){float c=.42,s=.9;vec2 e=vec2(q.x*s+q.y*c,(q.y*s-q.x*c)*4.2);float R=length(e);if(R>1.3&&R<2.35&&(q.y*s-q.x*c>0.||r>1.)){float b=texture(uNoise,vec2(R*.33,.3)).g,m=smoothstep(1.3,1.36,R)*smoothstep(2.35,2.25,R)*(.25+.75*smoothstep(.35,.6,b));bg=mix(bg,vec3(1.,.82,.6)*(.35+.65*b)*uPk.z*.62,m*.85);}}
 float aa=fwidth(q.x)*1.5+.002;if(r<1.25){vec3 at=k==0?vec3(.25,.62,1.):k==1?vec3(1.,.72,.4):vec3(.8,.6,1.);vec3 n=normalize(X*q.x+Y*q.y-p.xyz*sqrt(max(0.,1.-min(r*r,1.))));float l=sat(dot(n,sun)*1.15+.12);bg+=at*exp(-max(r-1.,0.)*24.)*.32*l*step(1.,r)*uPk.z;if(r<1.+aa){vec2 g=vec2(atan(dot(n,X),-dot(n,p.xyz))*.32+uCam.w*.0012,dot(n,Y)*.5);vec3 c;if(k==0){float a=texture(uNoise,g*.9+.13).r*.6+texture(uNoise,g*2.3).g*.4,b=texture(uNoise,g*1.3+vec2(uCam.w*.0006,.4)).b;c=mix(vec3(.03,.16,.36),mix(vec3(.16,.34,.13),vec3(.52,.44,.28),smoothstep(.55,.68,a)),smoothstep(.5,.55,a));c=mix(c,vec3(.95),smoothstep(.54,.74,b)*.85);}
  else if(k==1){float a=texture(uNoise,vec2(g.x*.25,g.y*1.6)).g,b=texture(uNoise,vec2(g.x*.7,g.y*4.)).r;c=mix(vec3(.62,.34,.18),vec3(.98,.8,.55),smoothstep(.3,.7,a*.7+b*.3));}else{float a=texture(uNoise,g*2.6).r;c=vec3(.5,.46,.56)*(.55+.7*a);}
  float f=pow(1.-sqrt(max(0.,1.-min(r*r,1.))),3.);c=c*(l*1.25+.05)+at*f*(l*.8+.16);bg=mix(bg,c*uPk.z,smoothstep(1.+aa,1.-aa,r));}}return bg;}
void main(){float z=texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r;if(z<1.){o=vec4(0,0,0,1);return;}vec4 p=uIVP*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam.xyz),s=(uSk*vec4(d,0)).xyz,sun=(uSk*vec4(uSun.xyz,0)).xyz;
 vec3 c=textureLod(uNeb,s,0.).rgb*mix(1.,.34,uPk.y)+(star(s,86.,.986,34.)*1.5+star(s.yzx,170.,.968,20.)*.8)*uPk.x;float mu=dot(d,uSun.xyz);
 for(int i=2;i>=0;i--)if(uPl[i].w>0.)c=ball(s,uPl[i],i,c,sun);c+=uSunC.rgb*uPk.w*(smoothstep(.99955,.9998,mu)*3.+pow(sat(mu),1400.)*.5+pow(sat(mu),90.)*.028);o=vec4(c,0.);}`;

// 透ける物。p3: 0 ガラス・1 盾（六角の網）・2 合体砲の光・3 口の中の渦・4 かげくらげ
const FS_GLOW = FRAME + UTIL + SKYU + `
in vec3 vP;in vec3 vN;in vec4 vT;in vec2 vU;in vec4 vC;in vec4 vMf;in vec4 vI;uniform sampler2D uZ,uNoise;out vec4 o;
float hex(vec2 p){const vec2 s=vec2(1.,1.7320508);vec2 a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b;g=abs(g);float e=.5-max(dot(g,s*.5),g.x);return e;}
void main(){if(gl_FragCoord.z>texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r)discard;vec3 N=normalize(vN),V=uCam.xyz-vP;float d=length(V);V/=d;float nv=abs(dot(N,V)),rim=pow(1.-nv,2.4),em=exp2(floor(vMf.y+.5)/255.*7.)-1.,t=uCam.w;vec3 c=vC.rgb*vC.rgb,k;float a;int m=int(vMf.w+.5);
 if(m==1){vec2 q=vU*1.5;float x=hex(q),l=fwidth(q.x)+fwidth(q.y),h=smoothstep(.045+l*.6,.012,x),w=.5+.5*sin(vU.y*3.-t*5.+sin(vU.x*1.4+t));k=c*em*(.035+.5*h*(.45+.55*w)+.28*rim);o=vec4(k,.05+.10*h);return;}
 if(m==2){float n=texture(uNoise,vec2(vU.x*.35,vU.y*.02-t*1.4)).g,r=.5+.5*sin(vU.x*6.283*2.+t*9.);a=1.;vec3 q=mix(c,vec3(1.,.95,.8),pow(nv,3.)*.8);q=mix(q,vec3(.45,1.,.8),r*.35);k=q*em*(.35+.9*n)*(.25+nv);o=vec4(k,0.);return;}
 if(m==3){vec2 q=vU;float r=length(q),g=atan(q.y,q.x),s=sin(g*3.+log(r+.05)*7.+t*7.),e=smoothstep(1.,.75,r);k=mix(vec3(.02,0.,.05),c*em*(.4+.6*s),smoothstep(.1,.7,s*.5+.5)*smoothstep(0.,.5,r));a=e*vC.a;o=vec4(k*a,a);return;}
 vec3 R=reflect(-V,N),env=textureLod(uNeb,(uSk*vec4(R,0)).xyz,1.).rgb;if(m==4){a=mix(.34,.86,rim);k=c*(.18+em*(.25+1.6*rim))+uRc*rim*.5;o=vec4(k*a,a);return;}
 float F=.04+.96*pow(1.-nv,5.);vec3 H=normalize(uSun.xyz+V);k=env*F*2.2+uSunC.rgb*min(pow(max(dot(N,H),0.),420.)*7.,9.)*.35+c*em*(.1+rim);a=sat(F*.8+.03);o=vec4(k,a);}`;

// 星雲の下絵。立方体の6面に一度だけ描く
const FS_NEB = UTIL + `uniform vec3 uX,uY,uZ;in vec2 uv;out vec4 o;
float hs(vec3 p){uint h=uhash(uint(int(p.x)+999)+uhash(uint(int(p.y)+999)+uhash(uint(int(p.z)+999))));return float(h&65535u)/65535.;}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 d=normalize(uZ+(uv.x*2.-1.)*uX+(uv.y*2.-1.)*uY),w=vec3(fb(d*2.+3.,4),fb(d*2.+11.,4),fb(d*2.+23.,4))-.47;float a=fb(d*2.4+w*2.6,6),b=fb(d*3.1-w*2.+40.,5),e=fb(d*5.+w*1.4+80.,5),g=atan(d.x,-d.z);
 float fr=.5+.5*cos(g),le=.5+.5*cos(g+1.75),bk=.5+.5*cos(g+3.5);vec3 c=vec3(.006,.010,.026);
 float mw=exp(-pow(dot(d,normalize(vec3(.28,.93,.22)))+(a-.5)*.35,2.)*13.);c+=mw*(vec3(.20,.15,.13)*smoothstep(.35,.8,b)+vec3(.03,.045,.085))*smoothstep(.72,.36,e*.8+.12)*(.45+.55*fr);
 float q=smoothstep(.44,.8,a);c+=q*mix(vec3(.02,.20,.26),vec3(.05,.42,.33),smoothstep(.35,.7,b))*pow(le,2.)*1.15;float ct=smoothstep(.02,.3,fract(g*3.8+w.x*2.6+d.y*.7)*(1.-fract(g*3.8+w.x*2.6+d.y*.7)))*smoothstep(-.12,.2,d.y+w.y*.5)*smoothstep(.95,.3,d.y);c+=vec3(.05,.55,.40)*ct*pow(le,3.)*(.25+.6*b);
 c+=smoothstep(.46,.86,b)*mix(vec3(.24,.05,.34),vec3(.48,.10,.26),smoothstep(.4,.7,e))*pow(bk,1.6)*.7+smoothstep(.55,.9,a)*vec3(.42,.17,.07)*fr*.34;c*=mix(1.,.35+.75*e,.7);o=vec4(max(c,0.),1.);}`;

export function spaceProgs(q) { const D = { SHQ: 1, SHN: 4, AOS: q.AOS, LMAX: q.LMAX }; return { light: new Prog('space', 0, FS_SPACE, D), skyfog: new Prog('spsky', 0, FS_SKY), glass: new Prog('spglow', VS_STATIC, FS_GLOW) }; }
export function* paintNebula(R, q) {
  const s = { mini: 192, low: 320, mid: 384, high: 512 }[q.base] || 320, c = R.cube(s, 7), p = new Prog('neb', 0, FS_NEB); while (!p.done()) yield; for (let i = 0; i < 6; i++) { const f = R.face[i]; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bindF(c.f[i]); p.use().f('uX', ...f[0]).f('uY', ...f[1]).f('uZ', ...f[2]); tri(); yield; } mipmap(c); gl.deleteProgram(p.p); gl.deleteShader(p.vs); gl.deleteShader(p.fs); return c;
}
export function freeCube(c) { for (const f of c.f) gl.deleteFramebuffer(f.f); gl.deleteTexture(c.t); }

// 流れていく塵の筋。目のまわりの箱の中を、うしろへ流れつづける。v: 速さ(m/s)、len: 筋の長さ(秒)
const VS_STK = FRAME + `layout(location=0) in vec4 aP;layout(location=1) in vec2 aQ;uniform vec4 uV;uniform vec4 uW;out vec2 vQ;out float vA;const vec3 B=vec3(64.,44.,130.);
void main(){vec3 p=(fract(aP.xyz+(vec3(0,0,uV.x)-uCam.xyz)/B)-.5)*B+uCam.xyz;vec3 h=p+vec3(0,0,uV.y*(.5+aP.w));vec4 a=uVP*vec4(p,1.),b=uVP*vec4(h,1.);vec2 rs=uRes.xy;float w=(.6+1.1*aP.w);if(a.w<.4||b.w<.4){gl_Position=vec4(2,2,2,1);vA=0.;vQ=aQ;return;}vec2 d=(b.xy/b.w-a.xy/a.w)*rs;float l=length(d);d=l>.01?d/l:vec2(0,1);vec2 n=vec2(-d.y,d.x);vec4 q=mix(a,b,aQ.y);q.xy+=(n*(aQ.x*2.-1.)*w+d*(aQ.y*2.-1.)*w)*q.w/rs*2.;gl_Position=q;vQ=aQ;vec3 r=(p-uCam.xyz)/B*2.;vA=uV.z*(.3+.7*aP.w)*smoothstep(1.,.6,max(abs(r.x),max(abs(r.y),abs(r.z))))*smoothstep(1.5,7.,length(p-uCam.xyz));}`;
const FS_STK = `in vec2 vQ;in float vA;uniform vec4 uW;uniform sampler2D uZ;out vec4 o;void main(){if(gl_FragCoord.z>texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r)discard;float a=vA*(1.-abs(vQ.x*2.-1.))*(1.-vQ.y*.92);o=vec4(uW.rgb*a,0.);}`;
export class Streaks {
  constructor(n = 230) { const R = rng(5), V = []; for (let i = 0; i < n; i++) { const p = [R(), R(), R(), R()]; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) V.push(...p, x, y); } this.n = n * 6; this.p = new Prog('streak', VS_STK, FS_STK); this.v = gl.createVertexArray(); this.b = gl.createBuffer(); gl.bindVertexArray(this.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16); gl.bindVertexArray(null); this.go = 0; this.len = 1; this.a = 1; this.c = [.7, .86, 1]; }
  step(dt, v, len) { this.go = (this.go + v * dt) % 13000; this.len += (v * len - this.len) * Math.min(1, dt * 3); }
  fwd(r) { if (this.a < .01 || !this.p.done()) return; gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.p.use().tex('uZ', r.rt.z).f('uV', this.go, -this.len, this.a, 0).f('uW', ...this.c, 0); gl.bindVertexArray(this.v); gl.drawArrays(gl.TRIANGLES, 0, this.n); }
  free() { gl.deleteVertexArray(this.v); gl.deleteBuffer(this.b); gl.deleteProgram(this.p.p); gl.deleteShader(this.p.vs); gl.deleteShader(this.p.fs); }
}

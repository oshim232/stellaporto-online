// 描画パスのシェーダー。G0: 色√,遮蔽 / G1: 法線(八面体),粗さ,種別 / G2: 金属,発光,補助,動体ID
import { FRAME, UTIL, BRDF, SKYF, SHADOW } from './glsl.js';

export const VS_STATIC = FRAME + `
layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aT;layout(location=3) in vec2 aU;layout(location=4) in vec4 aC;layout(location=5) in uvec4 aM;
layout(location=6) in vec4 aI0;layout(location=7) in vec4 aI1;layout(location=8) in vec4 aI2;layout(location=9) in vec4 aI3;
uniform mat4 uMVP;out vec3 vP;out vec3 vN;out vec4 vT;out vec2 vU;out vec4 vC;out vec4 vMf;out vec4 vI;
void main(){vec4 p=vec4(aP,1.);if(aM.z>0u){float w=float(aM.z)/255.,t=uCam.w*2.2+aU.x*3.5+aI0.w*.7+aI2.w*.9;p.xyz+=aN.xyz*(sin(t)*.7+sin(t*2.3+aU.y*2.)*.3)*w*.55*uWet.y;}
vP=vec3(dot(aI0,p),dot(aI1,p),dot(aI2,p));mat3 m=mat3(aI0.x,aI1.x,aI2.x,aI0.y,aI1.y,aI2.y,aI0.z,aI1.z,aI2.z);vN=normalize(m*aN.xyz);vT=vec4(normalize(m*aT.xyz+1e-6),aT.w);vU=aU;vC=vec4(aC.rgb*aI3.rgb,aC.a);vMf=vec4(aM);vI=vec4(aI3.w,aI0.w,aI1.w,aI2.w);gl_Position=uMVP*vec4(vP,1.);}`;

const GOUT = `layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
void put(vec3 a,float ao,vec3 n,float r,int sm,float me,float em,float mi,float id){float d=ign(gl_FragCoord.xy,uJit.z)-.5;g0=vec4(sqrt(sat3(a))+d/255.,ao);g1=vec4(octE(n),r,float(sm)/3.);g2=vec4(me,encE(em),mi,id/255.);}
`;
const SAT3 = `#define sat3(x) clamp(x,vec3(0),vec3(1))\n`;
export const MATU = `layout(std140) uniform Mats{vec4 uMat[48];};\n`; // 1/タイル寸法, 金属, 汚れやすさ, 溝の強さ

// st: 0 住居 1 店 2 塔
const WINDOW = `
void window(vec3 N,vec3 T,vec3 B,vec3 V,out vec3 alb,out float em){float seed=float(vM.w)/255.,st=float(vM.y);
 if(st>2.5){vec2 c=vU/vec2(3.3,3.4),id=floor(c),f=fract(c)-.5;float aa=clamp(fwidth(c.x)*1.5,.02,.5);float w=smoothstep(.31+aa,.31-aa,abs(f.x))*smoothstep(.3+aa,.3-aa,abs(f.y+.02));float on=step(h12(id+floor(seed*255.)*7.),uSunC.w*.26);vec3 t=vC.rgb*vC.rgb;alb=mix(t*(.86+.14*h12(id.yy+3.)),mix(vec3(.05,.07,.09),vec3(1.,.72,.42)*(.5+.5*h12(id+9.)),on),w);em=on*w*(.3+.4*h12(id+21.));return;}
 vec3 v=vec3(dot(V,T),dot(V,B),max(.12,-dot(V,N)));
 vec3 S=st>1.5?vec3(6.,4.2,7.):vec3(3.4,2.9,4.2);vec2 q=vU;vec2 f=clamp(vec2(q.x/S.x+.5,(q.y+.75)/S.y),.01,.99);vec3 iv=1./max(abs(v),vec3(1e-3));
 float tx=((v.x>0.?1.-f.x:f.x)*S.x)*iv.x,ty=((v.y>0.?1.-f.y:f.y)*S.y)*iv.y,tz=S.z*iv.z,t=min(tx,min(ty,tz));vec3 h=vec3(f.x*S.x,f.y*S.y,0.)+v*t;
 vec3 tint=vC.rgb*vC.rgb,w=mix(vec3(.5,.4,.3),tint,.5),c;
 if(t==tz){c=w;vec2 k=h.xy/vec2(1.13,1.)+seed*7.;vec2 id=floor(k);float r=h12(id+seed*91.);vec2 fr=abs(fract(k)-.5);float mx=max(fr.x*1.2,fr.y);if(r>.45&&mx<.34)c=mx<.28?vec3(h12(id+3.),h12(id+7.),h12(id+11.))*.5+.05:vec3(.09,.05,.03);if(h.y<.95&&fract(h.x*.37+seed)<.7)c=vec3(.1,.055,.03);}
 else if(t==ty)c=v.y>0.?vec3(.7,.66,.6):vec3(.12,.07,.04)*(.7+.5*step(.5,fract(h.z*2.)));else c=w*.7;
 vec3 lp=h-vec3(S.x*.5,S.y*.8,S.z*.45);float gl=.35+1.9*exp(-dot(lp,lp)*.3);float on=step(h11(seed*997.),uSunC.w*.72+.0);
 vec3 lc=mix(vec3(1.,.62,.3),vec3(1.,.8,.55),h11(seed*313.));float day=.13*mix(1.,.4,h.z/S.z);
 if(st<.5){float fold=.5+.5*sin(q.x*46.+seed*20.),ed=.40+.05*sin(q.y*5.+seed*9.);vec3 cc=mix(vec3(.75,.7,.6),tint,.35);if(abs(q.x)>ed){c=cc*(.5+.5*fold);gl=.5;day=.6;}else if(h11(seed*77.)>.55&&q.y>h11(seed*55.)*1.1){c=cc*(.8+.1*fold);gl=.75;day=.6;}}
 vec3 e=c*lc*gl*on;vec3 base=c*day;float E=max(e.r,max(e.g,e.b));alb=mix(base,e/max(E,1e-3)*.75,on*sat(E*4.));em=on*E*1.5*(1.+.0*st);}
`;

export const FS_STATIC = FRAME + UTIL + SAT3 + MATU + `
in vec3 vP;in vec3 vN;in vec4 vT;in vec2 vU;in vec4 vC;in vec4 vMf;in vec4 vI;
#define vM uvec4(vMf+.5)

uniform sampler2DArray uAlb,uNrm;uniform sampler2D uSign,uNoise;
` + GOUT + WINDOW + `
void main(){int m=int(vM.x);vec3 N=normalize(vN),V=normalize(vP-uCam.xyz);{vec3 Ng=cross(dFdx(vP),dFdy(vP));if(dot(Ng,V)>0.)Ng=-Ng;if(dot(N,Ng)<0.)N=-N;}vec3 T=normalize(vT.xyz-N*dot(vT.xyz,N)),B=cross(N,T);if(vT.w<0.)B=-B;
 vec2 mu=abs(vN.y)>.7?vP.xz:vec2(vP.x+vP.z,vP.y);vec3 n1=texture(uNoise,mu*.031).rgb;float mac=n1.r*.6+n1.g*.4;
 if(m<40){vec4 k=uMat[m];vec3 u=vec3(vU*k.x,float(m));vec4 a,n;if(m==ROCK){vec3 w=pow(abs(N),vec3(6.));w/=w.x+w.y+w.z;vec3 q=vP*k.x;vec4 ax=texture(uAlb,vec3(q.zy,u.z),uJit.w),ay=texture(uAlb,vec3(q.xz,u.z),uJit.w),az=texture(uAlb,vec3(q.xy,u.z),uJit.w),nx=texture(uNrm,vec3(q.zy,u.z),uJit.w),ny=texture(uNrm,vec3(q.xz,u.z),uJit.w),nz=texture(uNrm,vec3(q.xy,u.z),uJit.w);a=ax*w.x+ay*w.y+az*w.z;n=nx*w.x+ny*w.y+nz*w.z;vec2 tx=nx.xy*2.-1.,ty=ny.xy*2.-1.,tz=nz.xy*2.-1.;N=normalize(N+(w.x*vec3(0.,tx.y,tx.x)+w.y*vec3(ty.x,0.,ty.y)+w.z*vec3(tz.x,tz.y,0.))*k.w*1.15);n.xy=vec2(.5);}else{a=texture(uAlb,u,uJit.w);n=texture(uNrm,u,uJit.w);}vec3 tint=vC.rgb*vC.rgb;vec3 c=a.rgb*a.rgb*tint;
  c*=mix(1.,.72+.56*mac,k.z);float gr=(1.-smoothstep(0.,.55,vP.y+n1.b*.35-.1))*step(abs(vN.y),.6)*k.z;c*=1.-.38*gr;float dirt=1.-vC.a;c*=mix(vec3(1),vec3(.62,.56,.5),dirt*.8*smoothstep(.2,.8,n1.b+dirt*.5));
  vec3 t;t.xy=(n.xy*2.-1.)*k.w;t.z=sqrt(max(.05,1.-dot(t.xy,t.xy)));vec3 nn=normalize(T*t.x+B*t.y+N*t.z);float r=n.b;r=clamp(r+(mac-.5)*.18*k.z+float(vM.y)/255.-0.,.04,1.);
  if(uWet.x>0.&&vM.w<255u){float up=smoothstep(.6,.95,N.y);if((abs(vP.x)<22.5&&vP.z>50.&&vP.z<130.&&vP.y<11.)||(length(vP.xz-vec2(0.,-77.))<15.&&vP.y<15.)||(vP.z>228.&&vP.z<250.&&vP.y>5.&&vP.y<12.)||(length(vP.xz-vec2(122.,4.))<12.6&&vP.y<9.)||(length(vP.xz-vec2(124.,-102.))<19.3&&vP.y<21.))up=0.;float wt=uWet.x*up;c*=1.-.3*wt;r=mix(r,.1+.3*n1.g,wt*.85);}
  bool cl=m==CANVAS;put(c,n.a*mix(.7,1.,vC.a),nn,r,cl?1:0,k.y,0.,cl?1.:0.,floor(vI.x+.5));return;}
 if(m==41){vec3 a;float e;window(N,T,B,V,a,e);float wob=(n1.b-.5)*.006;put(a,1.,normalize(N+T*wob+B*wob),.05,0,0.,e,.5,floor(vI.x+.5));return;}
 if(m==40){vec4 s=texture(uSign,vU,-.6);if(s.a<.5)discard;vec3 c=s.rgb*s.rgb*vC.rgb;float e=float(vM.y)/255.*(vM.w>0u?1.:uSunC.w)*3.2;put(c*.92,1.,N,.42,0,0.,e,0.,floor(vI.x+.5));return;}
 if(m==42){vec3 c=vC.rgb*vC.rgb;float on=vM.w>0u?1.:max(uSunC.w,.0);float e=exp2(float(vM.y)/255.*7.)-1.;put(max(c,.02),1.,N,.35,0,0.,e*on,0.,floor(vI.x+.5));return;}
 if(m==43){float t=uCam.w;vec2 p=vP.xz;vec2 a=texture(uNoise,p*.045+vec2(t*.012,t*.007)).rg+texture(uNoise,p*.045+.013+vec2(t*.012,t*.007)).rg*-1.,b=texture(uNoise,p*.13+vec2(-t*.021,t*.016)).gb-texture(uNoise,p*.13+.011+vec2(-t*.021,t*.016)).gb,d=texture(uNoise,p*.45+vec2(t*.03,-t*.05)).gb-texture(uNoise,p*.45+.009+vec2(t*.03,-t*.05)).gb;float fd=1./(1.+length(vP-uCam.xyz)*.02);vec2 s=(a*.35+b*.32+d*.30*fd)*float(255u-vM.y)/255.;vec3 nn=normalize(vec3(s.x,1.,s.y));vec3 c=vC.rgb*vC.rgb;put(c,1.,nn,.05,3,0.,0.,0.,floor(vI.x+.5));return;}
 put(vec3(1,0,1),1.,N,.5,0,0.,0.,0.,0.);}`;

// 地面：舗装の塗り分けマップを参照
export const FS_GROUND = FRAME + UTIL + SAT3 + MATU + `
in vec3 vP;in vec3 vN;in vec4 vT;in vec2 vU;in vec4 vC;in vec4 vMf;in vec4 vI;
#define vM uvec4(vMf+.5)

uniform sampler2DArray uAlb,uNrm;uniform sampler2D uNoise,uGA,uGB;uniform vec4 uGM;uniform vec4 uGid[2];
` + GOUT + `
float bd(float d,float w,float a){return smoothstep(w+a,w-a,abs(d));}
float st8(vec2 q,float R,float k,float ro,float n,float a){float t=atan(q.x,q.y)+ro,s=6.2831853/n,u=abs(mod(t,s)-s*.5),r=length(q);float h=s*.5;vec2 A=R*vec2(sin(h),cos(h)),B=vec2(0.,R*k),p=r*vec2(sin(u),cos(u)),e=normalize(A-B);float d=(p.x-B.x)*-e.y+(p.y-B.y)*e.x;return smoothstep(a,-a,d);}
vec2 inlay(vec2 p,float w,bool hall){float a=w*.7;if(hall){float ax=abs(p.x),dz=p.y-90.;float D=0.,L=0.;if(abs(dz)>9.5){D=bd(ax-6.12,.22,a);L=bd(ax-5.55,.2,a);if(abs(dz)>11.){float k=floor((p.y-52.)/4.75),z=p.y-52.-(k+.5)*4.75,d=(ax/4.4+abs(z)/2.2);float aa=a*.5;L=max(L,smoothstep(1.+aa,1.-aa,d));float q=smoothstep(.8+aa,.8-aa,d)*smoothstep(.66-aa,.66+aa,d);D=max(D,q);D=max(D,st8(vec2(p.x,z),.95,.45,0.,8.,a));}}
 float r=length(vec2(p.x,dz));if(r<8.2){D=max(bd(r-7.6,.19,a),bd(r-3.1,.17,a));L=bd(r-6.75,.17,a);if(r<6.4&&r>3.1){float s1=st8(vec2(p.x,dz),6.2,.5,.3927,8.,a),s2=st8(vec2(p.x,dz),6.2,.34,0.,8.,a);L=max(L,s1);D=max(D,s2);L*=1.-s2;}if(r<2.9){L=max(L,st8(vec2(p.x,dz),2.6,.5,0.,8.,a));}}return vec2(D,L);}
 float r=length(p);float D=max(max(bd(r-40.6,.25,a),bd(r-22.6,.25,a)),max(bd(r-21.,.16,a),bd(r-12.2,.25,a))),L=max(max(bd(r-41.6,.35,a),bd(r-21.8,.27,a)),bd(r-11.4,.3,a));if(r>12.5&&r<20.6){float t=atan(p.x,p.y),s=.39269908,i=floor(t/s+.5),u=t-i*s;float R=mod(i,2.)>.5?17.:20.3;float hw=max(0.,(R-r)/(R-12.8))*1.75;float x=u*r;float m=smoothstep(a,-a,abs(x)-hw);D=max(D,m*smoothstep(-a,a,x));L=max(L,m*smoothstep(a,-a,x));}return vec2(D,L);}
void main(){vec2 g=(vP.xz-uGM.xy)*uGM.zw;vec4 A=texture(uGA,g),B=texture(uGB,g);if(B.a>.5)discard;vec2 fw=fwidth(vP.xz);float w=clamp(max(fw.x,fw.y)*1.2,.02,.5);
 vec3 n1=texture(uNoise,vP.xz*.021).rgb;float mac=n1.r*.6+n1.g*.4;int id=int(uGid[0].x);float best=.5;
 if(A.r>best){best=A.r;id=int(uGid[0].y);}if(A.g>best){best=A.g;id=abs(vP.x)<23.&&vP.z>51.&&vP.z<129.?int(uGid[0].z):int(uGid[1].z);}if(A.b>best){best=A.b;id=int(uGid[0].w);}if(A.a>best){best=A.a;id=int(uGid[1].x);}if(B.r>best){best=B.r;id=int(uGid[1].y);}
 vec4 k=uMat[id];vec2 p=vP.xz;mat2 R=mat2(1);float rr=length(p);
 if(id==int(uGid[0].y)&&rr<46.){float a=atan(p.x,p.y);float rq=max(rr,.5);float seg=floor(rq/7.2+.5)*7.2;seg=max(seg,3.6);p=vec2(a*seg,rr);float c=p.x;vec2 e=vP.xz/rq;R=mat2(e.y,-e.x,e.x,e.y);}
 vec3 u=vec3(p*k.x,float(id));vec2 dx=dFdx(vP.xz)*R*k.x*exp2(uJit.w),dy=dFdy(vP.xz)*R*k.x*exp2(uJit.w);vec4 a=textureGrad(uAlb,u,dx,dy),n=textureGrad(uNrm,u,dx,dy);
 vec3 c=a.rgb*a.rgb;float r=n.b;bool hall=id==int(uGid[0].z);if(hall)c*=.96+.12*mac;else{c*=.74+.5*mac;c*=.88+.2*n1.b;}
 vec3 ink=vec3(0.);float di=smoothstep(.32,.68,B.g),li=smoothstep(.32,.68,B.b);if(hall||(id==int(uGid[0].y)&&rr<43.)){vec2 q=inlay(vP.xz,w,hall);di=q.x;li=q.y;}
 if(hall){c=mix(c,c*vec3(.86,.62,.42),li);c=mix(c,c*vec3(.2,.19,.19),di);r*=.9;}
 else{c=mix(c,c*vec3(.45,.43,.43),di);c=mix(c,min(c*vec3(1.5,1.42,1.28)+.03,.8),li);}
 vec2 t=(n.xy*2.-1.)*k.w;t=t*vec2(1,1);vec3 N;vec2 tw=R*vec2(t.x,t.y);N=normalize(vec3(tw.x,1.,tw.y));
 float gum=smoothstep(.72,.78,texture(uNoise,vP.xz*.37).b)*.1;c*=1.-gum;
 if(uWet.x>0.&&!hall&&id!=int(uGid[0].x)&&!(vP.z>229.&&vP.z<246.&&abs(vP.x)<15.)&&length(vP.xz-vec2(122.,4.))>12.4&&length(vP.xz-vec2(124.,-102.))>19.3){float hg=n.a;vec2 pq=vP.xz-vec2(-3.,21.);float pd=smoothstep(.43,.55,n1.g*.62+n1.b*.38+.14*(1.-hg)+.12*exp(-dot(pq*vec2(.055,.12),pq*vec2(.055,.12)))-.16*(1.-uWet.x));c*=mix(1.,mix(.8,.58,pd),uWet.x);r=mix(r,mix(.2,.04,pd),uWet.x*.96);N=normalize(mix(N,vec3(0,1,0),mix(.5,.99,pd)*uWet.x));}
 float ge=0.;if(id==int(uGid[1].y)&&di>.4){ge=di*uSunC.w*2.6;c=mix(c,vec3(.25,.85,1.),uSunC.w);}put(c,n.a,N,clamp(r+(mac-.5)*.12,.05,1.),0,0.,ge,1.,0.);}`;

// 葉・花びら：カード状。uLeaf は配列
export const FS_LEAF = FRAME + UTIL + SAT3 + `
in vec3 vP;in vec3 vN;in vec4 vT;in vec2 vU;in vec4 vC;in vec4 vMf;in vec4 vI;
#define vM uvec4(vMf+.5)
uniform sampler2DArray uLeaf;
` + GOUT + `
void main(){vec4 a=texture(uLeaf,vec3(vU,float(vM.y)),uJit.w-.3);float sh=fwidth(vU.x)*512.;float al=a.a*(1.+max(0.,log2(max(sh,1.)))*.22);if(al<.28+.44*ign(gl_FragCoord.xy,uJit.z))discard;vec3 c=a.rgb*a.rgb*vC.rgb*vC.rgb;vec3 N=normalize(vN);
 float up=float(vM.w)/255.;put(c*1.25,vC.a,N,.55,1,0.,0.,up,floor(vI.x+.5));}`;

export const VS_LEAF = VS_STATIC.replace('void main(){vec4 p=vec4(aP,1.);', `void main(){vec4 p=vec4(aP,1.);{float ph=dot(vec3(aI0.w,aI1.w,aI2.w),vec3(.37,.11,.29)),h=max(aP.y,0.),t=uCam.w;vec3 w=vec3(sin(t*.9+ph)+.5*sin(t*2.1+ph*3.),0.,cos(t*.8+ph*1.3))*.004*h;w+=vec3(sin(t*3.1+aP.x*2.+ph),sin(t*3.7+aP.z*2.3),cos(t*2.9+aP.y*2.1+ph))*.014*float(aM.w)/255.;p.xyz+=w*uWet.y;}`).replace('if(aM.z>0u)', 'if(false)');

export const FS_DEPTH = `void main(){}`;
export const FS_DEPTH_LEAF = `in vec2 vU;in vec4 vMf;
#define vM uvec4(vMf+.5)
uniform sampler2DArray uLeaf;void main(){if(texture(uLeaf,vec3(vU,float(vM.y))).a<.42)discard;}`;
export const VS_DEPTH = `layout(location=0) in vec3 aP;layout(location=6) in vec4 aI0;layout(location=7) in vec4 aI1;layout(location=8) in vec4 aI2;uniform mat4 uMVP;void main(){vec4 p=vec4(aP,1.);gl_Position=uMVP*vec4(dot(aI0,p),dot(aI1,p),dot(aI2,p),1.);}`;
export const VS_DEPTH_LEAF = `layout(location=0) in vec3 aP;layout(location=3) in vec2 aU;layout(location=5) in uvec4 aM;layout(location=6) in vec4 aI0;layout(location=7) in vec4 aI1;layout(location=8) in vec4 aI2;uniform mat4 uMVP;out vec2 vU;out vec4 vMf;void main(){vec4 p=vec4(aP,1.);vU=aU;vMf=vec4(aM);gl_Position=uMVP*vec4(dot(aI0,p),dot(aI1,p),dot(aI2,p),1.);}`;

// 簡易前方描画（水面の映り込み・反射プローブ用）
const AMB = `
uniform sampler3D uVol,uBou;uniform samplerCube uIrr;uniform vec4 uBnc;
float gMinV=0.;
vec4 volAt(vec3 P){return texture(uVol,(P-uVolO.xyz)*uVolS.xyz);}
vec3 ambient(vec3 P,vec3 N,float ao,vec3 alb){vec3 q=P+N*1.3;vec3 uvw=(q-uVolO.xyz)*uVolS.xyz;vec4 v=vec4(1,0,.5,0);float bo=1.;if(all(greaterThan(uvw.xz,vec2(0)))&&all(lessThan(uvw.xz,vec2(1)))){uvw.y=clamp(uvw.y,0.,1.);v=texture(uVol,uvw);v.yzw=v.yzw*2.-1.;v.x*=1.;bo=texture(uBou,uvw).r;float top=smoothstep(.9,1.,uvw.y);v=mix(v,vec4(1,0,.5,0),top);}
 v.x=max(v.x,gMinV);bo=max(bo,gMinV*.6);float sv=max(sat(.5*v.x+dot(v.yzw,N)),gMinV*(.5+.4*N.y));vec3 bn=normalize(N+v.yzw*1.4+vec3(0,.12,0));vec3 sky=texture(uIrr,bn).rgb*1.08*uWet.z;vec3 up=texture(uIrr,vec3(0,1,0)).rgb*1.08*uWet.z;
 vec3 gr=(uBnc.rgb*bo+up*v.x*.24);float dn=.5-.5*N.y;vec3 r=sky*sv+gr*(dn*.95+.55*max(0.,(1.-dn)-sv));vec3 a3=max(vec3(ao),((ao*(alb*2.0404-.3324)-(alb*4.7951-.6417))*ao+(alb*2.7552+.6903))*ao);return r*a3;}
`;
export const FS_LITE = FRAME + UTIL + SAT3 + MATU + SHADOW + AMB + `
in vec3 vP;in vec3 vN;in vec4 vT;in vec2 vU;in vec4 vC;in vec4 vMf;in vec4 vI;
#define vM uvec4(vMf+.5)
uniform sampler2DArray uAlb;uniform sampler2D uSign,uLi;uniform usampler2D uCl;uniform mat4 uMain;uniform vec4 uCluP;uniform float uClip;uniform vec3 uFogC;out vec4 o;
#ifdef LEAF
uniform sampler2DArray uLeaf;
#endif
void main(){if(vP.y<uClip||(uClip>-40.&&vM.x==43u))discard;int m=int(vM.x);vec3 N=normalize(vN),c;float e=0.;
#ifdef LEAF
 vec4 a=texture(uLeaf,vec3(vU,float(vM.y)));if(a.a<.45)discard;c=a.rgb*a.rgb*vC.rgb*vC.rgb*1.25;
#else
 {vec3 Ng=cross(dFdx(vP),dFdy(vP));if(dot(Ng,vP-uCam.xyz)>0.)Ng=-Ng;if(dot(N,Ng)<0.)N=-N;}c=vC.rgb*vC.rgb;if(m<40){vec4 a=texture(uAlb,vec3(vU*uMat[m].x,float(m)),1.);c*=a.rgb*a.rgb;}else if(m==40){vec4 s=texture(uSign,vU);c=s.rgb*s.rgb;e=float(vM.y)/255.*(vM.w>0u?1.:uSunC.w)*3.2;}else if(m==42)e=(exp2(float(vM.y)/255.*7.)-1.)*(vM.w>0u?1.:uSunC.w);else if(m==41&&vM.y==3u){vec2 k=vU/vec2(3.3,3.4),id=floor(k),f=fract(k)-.5;float fw=smoothstep(.3,.9,fwidth(k.x)+fwidth(k.y)),w=mix(step(abs(f.x),.31)*step(abs(f.y+.02),.3),.37,fw),on=mix(step(h12(id+float(vM.w)*7.),uSunC.w*.26),uSunC.w*.26,fw);c=mix(vC.rgb*vC.rgb*.93,mix(vec3(.05,.07,.09),vec3(.75,.54,.31),on),w);e=on*w*.5;}else if(m==41){float on=step(h11(float(vM.w)/255.*997.),uSunC.w*.72);c=mix(vec3(.05),vec3(.8,.5,.26),on);e=on;}else if(m==43)c=vec3(.05,.08,.09);
#endif
 float nl=max(dot(N,uSun.xyz),0.);float s=nl>0.?shFast(vP,N):1.;vec3 L=c*(uSunC.rgb*nl*s/PI+ambient(vP,N,1.,c))+c*e;float d=length(vP-uCam.xyz);
 // 水面に映る灯り：本来の視点の灯りの表を引き直す
 if(uCluP.x>0.){vec4 q=uMain*vec4(vP,1.);if(q.w>.5&&q.w<uCluP.w&&abs(q.x)<q.w&&abs(q.y)<q.w){vec2 u=q.xy/q.w*.5+.5;ivec3 cl=ivec3(u*vec2(16,8),clamp(log(max(q.w,1.))/log(uCluP.w)*12.,0.,11.));ivec2 bs=ivec2(cl.x+cl.y*16,cl.z*4);uvec4 cv=uvec4(255u);for(int i=0;i<8;i++){int k=i-(i/4)*4;if(k==0)cv=texelFetch(uCl,bs+ivec2(0,i/4),0);uint id=k==0?cv.x:k==1?cv.y:k==2?cv.z:cv.w;if(id==255u)break;vec4 l0=texelFetch(uLi,ivec2(0,int(id)),0),l1=texelFetch(uLi,ivec2(1,int(id)),0),l2=texelFetch(uLi,ivec2(2,int(id)),0);vec3 v=l0.xyz-vP;float d2=dot(v,v),g=d2/(l0.w*l0.w);if(g>=1.)continue;v/=sqrt(d2);float at=(1.-g*g);at*=at;at/=d2+.35;if(l2.w>-1.){float cs=dot(-v,l2.xyz);at*=smoothstep(l2.w,mix(l2.w,1.,.55),cs);}L+=c/PI*l1.rgb*at*max(dot(N,v),0.);}}}L=mix(L,uFogC,1.-exp(-d*uFog.x*.6));{float q=L.x+L.y+L.z;if(isnan(q)||isinf(q)||!(q<1e6))L=uFogC;}o=vec4(L,1.);}`;

// 半解像度の環境遮蔽（GTAO）
export const FS_AO = FRAME + UTIL + `uniform sampler2D uZ,uG1;in vec2 uv;out vec4 o;uniform mat4 uIP;
vec3 vp(vec2 u,float z){vec4 p=uIP*vec4(u*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
void main(){ivec2 ip=ivec2(gl_FragCoord.xy)*2;float z=texelFetch(uZ,ip,0).r;if(z>=1.){o=vec4(1,900,0,0);return;}vec2 u=(vec2(ip)+.5)*uRes.zw;vec3 P=vp(u,z),V=normalize(-P),N=normalize(mat3(uView)*octD(texelFetch(uG1,ip,0).xy));
 float R=1.35,px=min(R*uRes.w*.0+R/(-P.z)*uRes.y*.75,uRes.y*.16);float n1=ign(gl_FragCoord.xy,uJit.z),n2=fract(n1*7.31+uJit.z*.618);float vis=0.;
 for(int s=0;s<AOS;s++){float ph=(float(s)+n1)*PI/float(AOS);vec2 om=vec2(cos(ph),sin(ph));vec3 d=vec3(om,0.);vec3 ax=normalize(cross(d,V));vec3 pn=N-ax*dot(N,ax);float ln=length(pn);vec3 od=d-dot(d,V)*V;float cn=sat(dot(pn,V)/max(ln,1e-4));float n=sign(dot(od,pn))*acos(cn);float ch[2];ch[0]=cos(n-PI*.5);ch[1]=cos(n+PI*.5);
  for(int k=0;k<2;k++){float sg=k==0?-1.:1.;float lo=ch[k];for(int t=0;t<AOT;t++){float f=(float(t)+n2)/float(AOT);f=f*f+1.5/px;vec2 su=u+om*sg*f*px*uRes.zw;float sz=textureLod(uZ,su,0.).r;vec3 D=vp(su,sz)-P;float l=length(D);float c=dot(D/l,V);float w=sat(1.6-1.6*l*l/(R*R));ch[k]=max(ch[k],mix(lo,c,w));}}
  float h0=-acos(clamp(ch[0],-1.,1.)),h1=acos(clamp(ch[1],-1.,1.));h0=n+max(h0-n,-PI*.5);h1=n+min(h1-n,PI*.5);vis+=ln*(cn+2.*h0*sin(n)-cos(2.*h0-n)+cn+2.*h1*sin(n)-cos(2.*h1-n))*.25;}
 o=vec4(pow(sat(vis/float(AOS)),1.25),-P.z,0,0);}`;
export const FS_AOB = UTIL + `uniform sampler2D uA;uniform vec2 uD;in vec2 uv;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uA,0)-1;vec2 c=texelFetch(uA,p,0).rg;float s=c.r,w=1.;for(int i=-2;i<=2;i++){if(i==0)continue;vec2 q=texelFetch(uA,clamp(p+ivec2(uD)*i,ivec2(0),m),0).rg;float k=exp(-abs(q.g-c.g)/(c.g*.02+.02))*(abs(i)==1?.8:.5);s+=q.r*k;w+=k;}o=vec4(s/w,c.g,0,0);}`;

// 遅延ライティング
export const FS_LIGHT = FRAME + UTIL + BRDF + SHADOW + AMB + `
uniform sampler2D uG0,uG1,uG2,uZ,uAO,uPlan,uLi,uHist;uniform usampler2D uCl;uniform samplerCube uEnv;uniform vec4 uCluP;in vec2 uv;out vec4 o;
vec3 wpos(vec2 u,float z){vec4 p=uIVP*vec4(u*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
#ifdef SSR
vec4 ssr(vec3 P,vec3 R,float vz,float rn,float cap){vec4 a=uVPn*vec4(P,1.),b=uVPn*vec4(P+R*mix(min(vz*.9+2.,28.),130.,uWet.x),1.);if(b.w<.1)return vec4(0);vec3 p0=a.xyz/a.w,p1=b.xyz/b.w;vec3 d=p1-p0;float ml=1.;vec2 md=(sign(d.xy)*1.-p0.xy)/d.xy;ml=min(ml,min(md.x,md.y));d*=ml;const int N=22;float t=(.3+rn)/float(N);float pt=0.;for(int i=0;i<N;i++){vec3 q=p0+d*t;vec2 u=q.xy*.5+.5;float z=textureLod(uZ,u,0.).r*2.-1.;float dz=q.z-z;if(dz>0.){float lo=pt,hi=t;for(int k=0;k<4;k++){float m=(lo+hi)*.5;vec3 qq=p0+d*m;float zz=textureLod(uZ,qq.xy*.5+.5,0.).r*2.-1.;if(qq.z>zz)hi=m;else lo=m;}q=p0+d*hi;u=q.xy*.5+.5;z=textureLod(uZ,u,0.).r;vec3 H=wpos(u,z),Q=wpos(u,q.z*.5+.5);if(z>=1.||length(H-Q)>.5+.04*max(vz,length(H-P)*uWet.x*2.))return vec4(0);vec4 h=uPVP*vec4(H,1.);vec2 hu=h.xy/h.w*.5+.5;if(any(lessThan(hu,vec2(0)))||any(greaterThan(hu,vec2(1))))return vec4(0);vec2 e=min(u,1.-u);vec3 hc=textureLod(uHist,hu,0.).rgb;hc*=min(1.,cap/max(1e-3,max(hc.r,max(hc.g,hc.b))));return vec4(hc,smoothstep(0.,.08,min(e.x,e.y)));}pt=t;t+=1./float(N);}return vec4(0);}
#endif
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);float z=texelFetch(uZ,ip,0).r;if(z>=1.){o=vec4(0,0,0,1);return;}vec4 a=texelFetch(uG0,ip,0),b=texelFetch(uG1,ip,0),c=texelFetch(uG2,ip,0);
 vec3 P=wpos(uv,z),N=octD(b.xy),V=uCam.xyz-P;float vd=length(V);V/=vd;float vz=dot(P-uCam.xyz,-vec3(uView[0].z,uView[1].z,uView[2].z));int sm=int(b.w*3.+.5);vec3 alb=a.rgb*a.rgb;float me=c.r,em=decE(c.g),rg=max(b.z,.045);
 float rn=ign(gl_FragCoord.xy,uJit.z);
 #if AOS>0
 vec2 hp=gl_FragCoord.xy*.5-.5;ivec2 hb=ivec2(floor(hp));vec2 hf=hp-vec2(hb);float as=0.,aw=0.;for(int i=0;i<4;i++){ivec2 q=hb+ivec2(i&1,i>>1);vec2 t=texelFetch(uAO,clamp(q,ivec2(0),textureSize(uAO,0)-1),0).rg;float w=((i&1)==1?hf.x:1.-hf.x)*((i>>1)==1?hf.y:1.-hf.y)+.02;w*=exp(-abs(t.g-vz)/(vz*.02+.02))+1e-4;as+=t.r*w;aw+=w;}float ao=as/aw;
 #else
 float ao=1.;
 #endif
 float cav=a.a;vec3 f0=mix(vec3(.04),alb,me),df=alb*(1.-me);vec3 L=uSun.xyz;float nl=dot(N,L),nv=max(dot(N,V),1e-3);
 float s=0.;bool lit=nl>0.||sm==1;if(lit&&uSunC.r+uSunC.b>.002)s=shSun(P,N,sm==1?.6:max(nl,.02),rn);
 vec3 E=uSunC.rgb*s,D=vec3(0),S=vec3(0);vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);float r2=rg*rg;
 if(sm==1){float w=sat((nl+.35)/1.35);float bk=sat(-nl*.7+.3);float th=pow(sat(dot(-V,L)),4.);D=df/PI*E*(w*.95)+df*(c.b>.9?vec3(1.,.95,.86):vec3(1.05,1.15,.55))/PI*E*(bk*.55+th*1.1)*(.4+.6*cav);S=E*D_GGX(.09,nh)*.02*w;}
 else if(sm==2){float sk=c.b;vec3 w=sat((nl+vec3(.45,.18,.12)*sk)/(1.+vec3(.45,.18,.12)*sk));D=df/PI*E*w;S=E*max(nl,0.)*F_S(vec3(.04),vh)*D_GGX(r2*r2,nh)*V_S(r2*r2,nv,max(nl,1e-3));S+=E*max(nl,0.)*(1.-sk)*.04*pow(1.-nv,3.);}
 else if(nl>0.){D=df/PI*E*nl;S=E*nl*F_S(f0,vh)*D_GGX(max(r2*r2,2e-4),nh)*V_S(r2*r2,nv,nl);}
 if(sm==1&&c.b<.9){gMinV=.5;ao=mix(ao,1.,.55);cav=mix(cav,1.,.25);}vec3 am=ambient(P,N,ao*cav,df);if(sm==1)am=mix(am,ambient(P,vec3(0,1,0),ao*cav,df),.35)*1.05;vec3 C=D+df*am;
 vec3 R=reflect(-V,N);vec2 eb=envB(rg,nv);float so=sat(pow(nv+ao*cav,exp2(-16.*rg-1.))-1.+ao*cav);vec3 env=textureLod(uEnv,R,rg*6.).rgb;vec4 vv=volAt(P+N);float oc=mix(1.,sat(vv.x*1.15+.12),smoothstep(.15,.6,rg));vec3 spec=env*oc;
 #ifdef SSR
 if(sm!=3&&rg<.42&&N.y>.7&&vz<45.+45.*uWet.x){vec4 r=ssr(P+N*.02,normalize(R+(vec3(h12(gl_FragCoord.xy+uJit.z),h12(gl_FragCoord.yx+uJit.z*3.),rn)-.5)*rg*mix(.45,.3,uWet.x)),vz,rn,mix(60.,1.3*(1.-.75*smoothstep(.05,.18,rg)),uWet.x));spec=mix(spec,r.rgb,r.a*(1.-smoothstep(.25,.42,rg)));}
 #endif
 if(sm==3){vec2 pu=clamp(vec2(uv.x,1.-uv.y)+vec2(N.x,-N.z)*vec2(.9,.9)*min(1.,14./vd)*vec2(1.,1.),.002,.998);vec4 pr=textureLod(uPlan,pu,0.);vec3 rf=pr.a>.0?pr.rgb:env;float F=.02+.98*pow(1.-max(dot(N,V),.0),5.);F=mix(F,1.,.03);float dp=exp(-vd*.0);vec3 body=alb*(uSunC.rgb*(.12+.5*s)*max(L.y,0.)/PI*1.1+am*.75);C=body*(1.-F)+rf*F;S=E*max(nl,0.)*F_S(vec3(.02),vh)*D_GGX(.0009,nh)*V_S(.01,nv,max(nl,.01));o=vec4(C+min(S,vec3(40)),1.);return;}
 C+=spec*(f0*eb.x+eb.y)*so+min(S,vec3(50))*1.;
 // 灯り（クラスタ）
 if(uCluP.x>0.&&vz<uCluP.w){ivec3 cl=ivec3(uv*vec2(16,8),clamp(log(max(vz,1.))/log(uCluP.w)*12.,0.,11.));ivec2 bs=ivec2(cl.x+cl.y*16,cl.z*4);uvec4 cv=uvec4(255u);for(int i=0;i<LMAX;i++){int k4=i-(i/4)*4;if(k4==0)cv=texelFetch(uCl,bs+ivec2(0,i/4),0);uint id=k4==0?cv.x:k4==1?cv.y:k4==2?cv.z:cv.w;if(id==255u)break;vec4 l0=texelFetch(uLi,ivec2(0,int(id)),0),l1=texelFetch(uLi,ivec2(1,int(id)),0),l2=texelFetch(uLi,ivec2(2,int(id)),0);vec3 d=l0.xyz-P;float d2=dot(d,d),q=d2/(l0.w*l0.w);if(q>=1.)continue;float di=sqrt(d2);d/=di;float at=(1.-q*q);at*=at;at/=d2+.35;if(l2.w>-1.){float cs=dot(-d,l2.xyz);at*=smoothstep(l2.w,mix(l2.w,1.,.55),cs);}
  float n0=dot(N,d);vec3 e=l1.rgb*at;C+=e*df*.04*ao;if(sm==1)n0=sat(n0*.6+.4);if(n0<=0.)continue;vec3 h=normalize(d+V);float nh2=max(dot(N,h),0.);C+=e*n0*(df/PI*mix(1.,ao,.6)+F_S(f0,max(dot(V,h),0.))*min(D_GGX(max(r2*r2,1e-3),nh2)*V_S(r2*r2,nv,n0),30.));}}
 C+=alb*em;{float q=dot(C,vec3(1));if(isnan(q)||isinf(q)||!(q<1e6))C=vec3(.02);}o=vec4(clamp(C,vec3(0),vec3(200)),1.);}`;

// 空と霞の合成（加算＋透過）
export const FS_SKYFOG = FRAME + UTIL + SKYF + SHADOW + `
uniform sampler2D uZ;uniform vec4 uMoon;in vec2 uv;out vec4 o;
float star(vec3 d){vec3 q=d*170.;vec3 i=floor(q);float s=0.;float h=h12(i.xy+i.z*57.);if(h>.988){vec3 c=i+.5+(vec3(h12(i.yz),h12(i.zx+9.),h12(i.xy+31.))-.5)*.6;float r=length(q-c);s=smoothstep(.34,.0,r)*pow((h-.988)/.012,2.5)*(.75+.25*sin(uCam.w*2.+h*900.));}return s;}
void main(){float z=texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r;vec4 p=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);vec3 P=p.xyz/p.w,d=P-uCam.xyz;float t=length(d);d/=t;
 if(z>=1.){vec3 s=skyAt(d);vec4 c=cloudAt(d);float mu=dot(d,uSunD.xyz);float sd=smoothstep(.99994,.99997,mu)*step(-.01,d.y);s+=uSunC.rgb*(1.-uSun.w)*sd*60.;s+=uSunC.rgb*(1.-uSun.w)*(pow(sat(mu),900.)*.12+pow(sat(mu),60.)*.012);
  float ns=uSun.w;if(ns>.02&&d.y>0.){s*=mix(1.,.46,ns*smoothstep(-.02,.42,d.y));if(uMoon.w<.5)s+=vec3(.75,.85,1.)*star(d)*.35*ns*smoothstep(0.,.25,d.y);float mm=dot(d,uMoon.xyz);if(mm>.9994){vec3 mx=normalize(cross(uMoon.xyz,vec3(0,1,0))),my=cross(mx,uMoon.xyz);vec2 mq=vec2(dot(d,mx),dot(d,my))/.0225;float md=smoothstep(1.,.97,length(mq));float cr=.8+.2*sin(mq.x*5.+sin(mq.y*7.))*sin(mq.y*6.+1.);s=mix(s,vec3(1.,.96,.88)*1.25*cr,md*ns);}s+=vec3(.5,.6,.8)*.02*pow(sat(mm),300.)*ns;}
  o=vec4(s*c.a+c.rgb,0.);return;}
 float h0=uCam.y,h1=P.y,k=uFog.y;float hi=abs(h1-h0)>.1?(exp(-h0*k)-exp(-h1*k))/((h1-h0)*k):exp(-h0*k);float od=t*uFog.x*max(hi,.02);float T=exp(-od);
 vec3 hz=normalize(vec3(d.x,max(d.y*.35,.0)+.055,d.z));vec3 fc=skyAt(hz)*uFog.w;float mu=dot(d,uSun.xyz);fc+=uSunC.rgb*uFog.z*(.004+.055*pow(sat(mu*.5+.5),9.));
 #ifdef VOL
 float jt=ign(gl_FragCoord.xy,uJit.z),mx=min(t,46.),acc=0.;for(int i=0;i<VOL;i++){vec3 q=uCam.xyz+d*mx*(float(i)+jt)/float(VOL);vec3 w;int cc=casAt(q,w);acc+=cc<0?1.:shTap(w.xy,cc,w.z-.0005);}acc/=float(VOL);float g=.68,ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.08;vec3 vs=uSunC.rgb*ph*acc*mx*uFog.z*.0068;o=vec4(fc*(1.-T)*mix(1.,.55+.45*acc,.6)+vs,T);
 #else
 o=vec4(fc*(1.-T),T);
 #endif
}`;

// 前方：ガラス
export const FS_GLASS = FRAME + UTIL + BRDF + SHADOW + `
in vec3 vP;in vec3 vN;in vec4 vT;in vec2 vU;in vec4 vC;in vec4 vMf;in vec4 vI;
#define vM uvec4(vMf+.5)
uniform samplerCube uEnv;uniform sampler2D uZ,uNoise;out vec4 o;
void main(){if(gl_FragCoord.z>texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r)discard;vec3 N=normalize(vN),V=normalize(uCam.xyz-vP);if(dot(N,V)<0.)N=-N;float nz=texture(uNoise,vU*.22).g-.5;N=normalize(N+vT.xyz*nz*.012);float nv=max(dot(N,V),0.);float F=.045+.955*pow(1.-nv,5.);vec3 R=reflect(-V,N);vec3 e=textureLod(uEnv,R,.6).rgb;vec3 H=normalize(uSun.xyz+V);float nh=max(dot(N,H),0.);float s=dot(N,uSun.xyz)>0.?shFast(vP,N):0.;vec3 c=e*F+uSunC.rgb*s*min(D_GGX(.0008,nh),40.)*F*.25;vec3 t=vC.rgb*vC.rgb;float dirt=float(vM.y)/255.;c+=t*dirt*(uSunC.rgb*(.15+.1*s)*max(uSun.y,0.)/PI+textureLod(uEnv,vec3(0,1,0),5.).rgb)*.6;o=vec4(c,sat(F+dirt*.8));}`;

// 電飾・花火・水しぶきなどの光点／粒
export const VS_PTS = FRAME + UTIL + `
layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;layout(location=2) in vec4 aK;uniform sampler2D uZ;uniform vec4 uP;out vec4 vC;out float vS;out float vK;
void main(){vec4 q=uVP*vec4(aP.xyz,1.);gl_Position=q;vK=aK.x;float on=1.;vec3 c=aC.rgb*aC.rgb;if(aK.x<.5){float tw=aK.y;on=tw>2.5?1.:uSunC.w;float ph=fract(aK.z-uCam.w*aK.w);if(tw>1.5)on*=.35+1.3*smoothstep(.35,.0,abs(ph-.5));else if(tw>.5)on*=.55+.75*smoothstep(.6,1.,sin(uCam.w*2.3+aK.z*97.)*.5+.5);}
 float px=aP.w/q.w*uP.x;float mn=1.6;float sz=max(px,mn);float fade=min(1.,px*px/(mn*mn)*1.);vec2 u=q.xy/q.w*.5+.5;float z=q.z/q.w*.5+.5;float d=textureLod(uZ,clamp(u,0.,1.),0.).r;float vis=z<=d+3e-5?1.:0.;if(q.w<.05||on*fade*vis*aC.a<.002){gl_Position=vec4(2,2,2,1);gl_PointSize=1.;return;}
 gl_PointSize=min(sz,uP.y);vS=sz;vC=vec4(c,aC.a*on*fade);}`;
export const FS_PTS = `in vec4 vC;in float vS;in float vK;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float a=vK>.5?(1.-r)*(1.-r):smoothstep(1.,.0,r)*(.25+4.*exp(-r*16.));o=vec4(vC.rgb*vC.a*a,vK>1.5?vC.a*a*.0:0.);}`;

// 時間方向のアンチエイリアス兼アップスケール
export const FS_TAA = FRAME + UTIL + `uniform sampler2D uC,uZ,uG2,uH,uMot;uniform vec4 uO;in vec2 uv;out vec4 o;
vec3 tY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 fY(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 tm(vec3 c){return c/(1.+lum(c)*uO.w);}vec3 itm(vec3 c){return c/max(1.-lum(c)*uO.w,.002);}
vec3 hist(vec2 u){vec2 s=uO.xy,p=u*s,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2;vec2 t0=(c-1.)/s,t3=(c+2.)/s,t12=(c+w2/w12)/s;vec4 r=vec4(textureLod(uH,vec2(t12.x,t0.y),0.).rgb,1.)*(w12.x*w0.y)+vec4(textureLod(uH,vec2(t0.x,t12.y),0.).rgb,1.)*(w0.x*w12.y)+vec4(textureLod(uH,t12,0.).rgb,1.)*(w12.x*w12.y)+vec4(textureLod(uH,vec2(t3.x,t12.y),0.).rgb,1.)*(w3.x*w12.y)+vec4(textureLod(uH,vec2(t12.x,t3.y),0.).rgb,1.)*(w12.x*w3.y);return max(r.rgb/r.a,vec3(0));}
void main(){vec2 p=uv*uRes.xy;ivec2 i=ivec2(floor(p+uJit.xy)),mx=ivec2(uRes.xy)-1;vec3 s=vec3(0),m1=vec3(0),m2=vec3(0);float ws=0.,zm=2.;ivec2 zi=i;float w0=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(i+ivec2(x,y),ivec2(0),mx);vec3 c=tY(tm(texelFetch(uC,q,0).rgb));vec2 d=vec2(q)+.5-uJit.xy-p;float w=exp(-dot(d,d)*uO.z);s+=c*w;ws+=w;w0=max(w0,w);m1+=c;m2+=c*c;if(((x^y)&1)==0){float z=texelFetch(uZ,q,0).r;if(z<zm){zm=z;zi=q;}}}
 s/=ws;m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,vec3(0)));vec4 P=uIVP*vec4((vec2(zi)+.5)*uRes.zw*2.-1.,zm*2.-1.,1.);P/=P.w;vec4 P0=uVPn*P;float id=floor(texelFetch(uG2,zi,0).a*255.+.5);if(zm<1.&&id>.5){int k=int(id);vec4 a=texelFetch(uMot,ivec2(0,k),0),b=texelFetch(uMot,ivec2(1,k),0),c=texelFetch(uMot,ivec2(2,k),0);P=vec4(dot(a,P),dot(b,P),dot(c,P),1.);}
 vec4 h=uPVP*P;vec2 v=P0.xy/P0.w-h.xy/h.w;vec2 hu=uv-v*.5;float a=mix(.045,.13,w0);if(any(lessThan(hu,vec2(0)))||any(greaterThan(hu,vec2(1)))||uJit.z<1.){o=vec4(max(itm(fY(s)),vec3(0)),1);return;}
 vec3 hh=hist(hu);{float q=hh.x+hh.y+hh.z;if(isnan(q)||isinf(q)||!(q<1e6))hh=max(itm(fY(s)),vec3(0));}vec3 hc=tY(tm(hh));float sp=length(v*uRes.xy)*.5;float g=mix(1.35,.95,sat(sp*.15));vec3 lo=m1-sd*g-.001,hi=m1+sd*g+.001;lo=min(lo,s);hi=max(hi,s);vec3 cc=.5*(lo+hi),ex=.5*(hi-lo)+1e-4,dd=hc-cc,u=abs(dd/ex);float mu=max(u.x,max(u.y,u.z));if(mu>1.)hc=cc+dd/mu;
 a=mix(a,.24,sat(sp*.06));if(id>.5)a=max(a,.16);o=vec4(max(itm(fY(mix(hc,s,a))),vec3(0)),1);}`;

export const FS_DOWN = `uniform sampler2D uT;uniform vec4 uK;in vec2 uv;out vec4 o;void main(){vec2 t=1./vec2(textureSize(uT,0));vec3 a=texture(uT,uv+t*vec2(-1,-1)).rgb,b=texture(uT,uv+t*vec2(1,-1)).rgb,c=texture(uT,uv+t*vec2(-1,1)).rgb,d=texture(uT,uv+t*vec2(1,1)).rgb;vec3 e=texture(uT,uv+t*vec2(-2,0)).rgb+texture(uT,uv+t*vec2(2,0)).rgb+texture(uT,uv+t*vec2(0,-2)).rgb+texture(uT,uv+t*vec2(0,2)).rgb;if(uK.x>0.){vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b)))*uK.x);o=vec4((a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1)),1);}else o=vec4((a+b+c+d)*.175+e*.075,1);}`;
export const FS_UP = `uniform sampler2D uT;uniform float uR;in vec2 uv;out vec4 o;void main(){vec2 t=uR/vec2(textureSize(uT,0));vec3 s=texture(uT,uv).rgb*4.;s+=(texture(uT,uv+vec2(t.x,0)).rgb+texture(uT,uv-vec2(t.x,0)).rgb+texture(uT,uv+vec2(0,t.y)).rgb+texture(uT,uv-vec2(0,t.y)).rgb)*2.;s+=texture(uT,uv+t).rgb+texture(uT,uv-t).rgb+texture(uT,uv+vec2(t.x,-t.y)).rgb+texture(uT,uv+vec2(-t.x,t.y)).rgb;o=vec4(s/16.,1);}`;
export const FS_EXP = UTIL + `uniform sampler2D uT,uP;uniform vec4 uK;in vec2 uv;out vec4 o;void main(){float s=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8,6);float k=mix(.35,1.,exp(-dot(u-vec2(.5,.45),u-vec2(.5,.45))*7.));s+=log(max(lum(textureLod(uT,u,0.).rgb),1e-4))*k;w+=k;}float e=uK.x/exp(s/w);e=clamp(e,uK.y,uK.z);float p=texelFetch(uP,ivec2(0),0).r;if(p<=0.||uK.w>=1.)p=e;o=vec4(exp(mix(log(p),log(e),uK.w)),0,0,1);}`;
export const FS_POST = UTIL + `uniform sampler2D uT,uB,uE,uB2;uniform vec4 uK,uG,uO;in vec2 uv;out vec4 o;
vec3 agx(vec3 c){const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);c=M*c;c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x=c,x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
vec3 agxI(vec3 c){const mat3 M=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return M*c;}
void main(){vec2 t=uO.zw;vec3 c=texture(uT,uv).rgb;float ex=texelFetch(uE,ivec2(0),0).r*uK.w;
 vec3 n=texture(uT,uv+vec2(0,t.y)).rgb,s=texture(uT,uv-vec2(0,t.y)).rgb,e=texture(uT,uv+vec2(t.x,0)).rgb,w=texture(uT,uv-vec2(t.x,0)).rgb;
 vec3 q=1./(1.+c*ex);vec3 cc=c*ex*q,nn=n*ex/(1.+n*ex),ss=s*ex/(1.+s*ex),ee=e*ex/(1.+e*ex),ww=w*ex/(1.+w*ex);vec3 mn=min(cc,min(min(nn,ss),min(ee,ww))),mxx=max(cc,max(max(nn,ss),max(ee,ww)));vec3 am=sqrt(sat(min(mn,1.-mxx)/max(mxx,1e-3)));vec3 wt=-am*uK.x;cc=sat((cc+(nn+ss+ee+ww)*wt)/(1.+4.*wt));c=cc/max(1.-cc,.004);
 vec3 b=texture(uB,uv).rgb*ex;c=mix(c,b,uK.y);
 vec2 d=uv-.5;d.x*=uO.x/uO.y*.75;c*=1.-uK.z*smoothstep(.15,1.05,dot(d,d)*1.9);
 c*=uG.rgb;c=agx(c);float l=lum(c);c=pow(max(c,0.),vec3(uG.w));c=l+(c-l)*1.22;c=agxI(c);c=sat(c);
 float g=ign(gl_FragCoord.xy,uB2X)-.5;c+=g/255.;o=vec4(c,1);}`.replace('uB2X', '1.');

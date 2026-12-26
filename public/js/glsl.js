// 各パスで共有する GLSL 断片
export const FRAME = `
layout(std140) uniform Frame{
 mat4 uVP,uVPn,uPVP,uIVP,uView;
 vec4 uCam;   // xyz, 秒
 vec4 uSun;   // 光源方向(太陽/月), w:夜の度合い0..1
 vec4 uSunC;  // 光源の色と強さ, w:灯りの点灯率
 vec4 uRes;   // 内部解像度 w,h,1/w,1/h
 vec4 uJit;   // ジッター(px), フレーム番号, ミップ補正
 vec4 uFog;   // 密度, 高さ減衰, 前方散乱, 霞の明るさ
 vec4 uVolO,uVolS; // 遮蔽ボリュームの原点と逆寸法
 vec4 uCas[4];// 各カスケードの 1texel(m), 深度範囲(m), 有効半径, 影のぼけ
 mat4 uSM[4];
 vec4 uSunD;  // 実際の太陽方向, w: 太陽高度
 vec4 uWet;   // x:濡れ y:風の強さ z:- w:-
};
`;
export const UTIL = `
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.xy;if(n.z<0.)e=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return e*.5+.5;}
vec3 octD(vec2 f){f=f*2.-1.;vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
float ign(vec2 p,float f){p+=5.588238*mod(f,64.);return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
uint uhash(uint x){x^=x>>16u;x*=0x7feb352du;x^=x>>15u;x*=0x846ca68bu;x^=x>>16u;return x;}
float h11(float p){return float(uhash(uint(int(p)+70000)))/4294967295.;}
float h12(vec2 p){return float(uhash(uint(int(p.x)+9000)*7919u+uint(int(p.y)+9000)*104729u))/4294967295.;}
float encE(float e){return sat(log2(1.+e)/7.);} float decE(float v){return exp2(v*7.)-1.;}
`;
// GGX と拡散
export const BRDF = `
float D_GGX(float a2,float nh){float d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float V_S(float a2,float nv,float nl){float k=sqrt(a2)*.5+.0;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
vec3 F_S(vec3 f0,float vh){float f=pow(1.-vh,5.);return f0+(1.-f0)*f;}
vec2 envB(float r,float nv){vec4 c0=vec4(-1,-.0275,-.572,.022),c1=vec4(1,.0425,1.04,-.04);vec4 q=r*c0+c1;float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;return vec2(-1.04,1.04)*a+q.zw;}
`;
// 大気（1単位=1km）。Hillaire 2020 の近似
export const ATMO = `
const float Rg=6360.,Rt=6460.;const vec3 bR=vec3(5.802,13.558,33.1)*1e-3;const float bMs=3.996e-3*1.4,bMa=4.4e-3*1.2;const vec3 bO=vec3(.65,1.881,.085)*1e-3;
vec4 dens(float h){return vec4(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.),0.);}
vec3 ext(vec4 d){return bR*d.x+(bMs+bMa)*d.y+bO*d.z;}
float rs(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return -1.;h=sqrt(h);return -b-h>0.?-b-h:-b+h;}
float rsFar(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;return h<0.?-1.:-b+sqrt(h);}
vec2 tUV(float h,float mu){return vec2(sat01(mu*.5+.5),sqrt(clamp(h/100.,0.,1.)));}
`.replace(/sat01/g, 'sat');
// 雲ドームと空の参照
export const SKYF = `
uniform sampler2D uSkyV,uDomeA,uDomeB;uniform vec4 uDomeK;
vec2 skUV(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5707963;float v=.5+.5*sign(e)*sqrt(abs(e));return vec2(atan(d.x,-d.z)/6.2831853+.5,v);}
vec3 skyAt(vec3 d){vec2 u=skUV(d);return textureLod(uSkyV,u,0.).rgb;}
vec2 domeUV(vec3 d){float r=sqrt(max(0.,1.-max(d.y,0.)));return .5+.498*r*normalize(d.xz+1e-6);}
vec4 cloudAt(vec3 d){vec2 u=domeUV(d);vec4 a=textureLod(uDomeA,u,0.),b=textureLod(uDomeB,u,0.);vec4 c=mix(a,b,uDomeK.x);float f=smoothstep(-.02,.035,d.y);return vec4(c.rgb*f,mix(1.,c.a,f));}
`;
// 太陽の影（カスケード4枚・接触部ほど締まる半影）
export const SHADOW = `
uniform sampler2DArrayShadow uShC;uniform sampler2DArray uShD;
float shTap(vec2 uv,int c,float z){return texture(uShC,vec4(uv,float(c),z));}
int casAt(vec3 P,out vec3 q){for(int i=0;i<4;i++){q=(uSM[i]*vec4(P,1.)).xyz;vec2 a=abs(q.xy-.5);if(max(a.x,a.y)<.47&&q.z<1.)return i;}return -1;}
float shFast(vec3 P,vec3 N){vec3 q;int c=casAt(P+N*.12,q);if(c<0)return 1.;return shTap(q.xy,c,q.z-.0009);}
float shSun(vec3 P,vec3 N,float ndl,float rn){
 vec3 q;int c=casAt(P,q);if(c<0)return 1.;
 float tx=uCas[c].x,rg=uCas[c].y,sl=sqrt(1.-ndl*ndl);vec3 O=P+N*(tx*(1.1+2.2*sl)+.006);q=(uSM[c]*vec4(O,1.)).xyz;
 float bias=(tx*.7+.004)/rg,uvt=tx/(2.*uCas[c].z);float a0=rn*6.2831853;
 #if SHQ>1
 float br=clamp(.55/(2.*uCas[c].z),uvt*2.,uvt*16.),bs=0.,bn=0.;
 for(int i=0;i<6;i++){float a=a0+float(i)*2.399963,r=sqrt((float(i)+.5)/6.)*br;float d=textureLod(uShD,vec3(q.xy+vec2(cos(a),sin(a))*r,float(c)),0.).r;if(d<q.z-bias){bs+=d;bn+=1.;}}
 if(bn<.5)return 1.;float w=clamp((q.z-bs/bn)*rg*uCas[c].w,uvt*2.*uCas[c].z*1.25,1.1)/(2.*uCas[c].z);
 #else
 float w=uvt*1.8;
 #endif
 float s=0.;for(int i=0;i<SHN;i++){float a=a0+float(i)*2.399963,r=sqrt((float(i)+.5)/float(SHN))*w;s+=shTap(q.xy+vec2(cos(a),sin(a))*r,c,q.z-bias*(1.+r/uvt*.35));}
 s/=float(SHN);vec2 e=abs(q.xy-.5);if(c==3)s=mix(s,1.,smoothstep(.42,.47,max(e.x,e.y)));return s;}
`;

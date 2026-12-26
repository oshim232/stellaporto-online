// 大気散乱（透過率・多重散乱・空の見え方のLUT）と、立体的な雲をドームに焼く処理
import { gl, Prog, tex, fbo, bindF, tri, caps } from './gl.js';
import { UTIL, ATMO } from './glsl.js';
import { NOISE } from './materials.js';

const COM = UTIL + ATMO;
export class Sky {
  constructor(q) {
    this.q = q; const h = 'rgba16f';
    this.trans = tex({ w: 256, h: 64, fmt: h }); this.ms = tex({ w: 32, h: 32, fmt: h }); this.view = tex({ w: 256, h: 192, fmt: h, repeat: 'x' });
    this.dome = [0, 1].map(() => tex({ w: q.dome, h: q.dome, fmt: h, mips: true })); this.cur = 0; this.blend = 0; this.job = null;
    this.fT = fbo([this.trans]); this.fM = fbo([this.ms]); this.fV = fbo([this.view]); this.fD = this.dome.map(d => fbo([d]));
    const cs = q.cnoise; this.n3 = tex({ kind: '3d', w: cs, h: cs, d: cs, repeat: true });
    this.pT = new Prog('trans', 0, COM + `in vec2 uv;out vec4 o;void main(){float mu=uv.x*2.-1.,h=uv.y*uv.y*100.;vec3 p=vec3(0,Rg+max(h,.001),0),d=vec3(sqrt(max(0.,1.-mu*mu)),mu,0);float t=rsFar(p,d,Rt);float dt=t/40.;vec3 s=vec3(0);for(int i=0;i<40;i++){vec3 q=p+d*(float(i)+.5)*dt;s+=ext(dens(max(0.,length(q)-Rg)))*dt;}float g=rs(p,d,Rg);o=vec4(exp(-s)*(mu<0.&&g>0.?smoothstep(-.12,.0,mu):1.),1);}`);
    this.pM = new Prog('ms', 0, COM + `uniform sampler2D uT;in vec2 uv;out vec4 o;void main(){float mu=uv.x*2.-1.,h=uv.y*100.;vec3 p=vec3(0,Rg+h+.01,0),L=vec3(sqrt(max(0.,1.-mu*mu)),mu,0);vec3 l2=vec3(0),f=vec3(0);for(int j=0;j<64;j++){float z=1.-2.*(float(j)+.5)/64.,a=float(j)*2.39996,s=sqrt(1.-z*z);vec3 d=vec3(cos(a)*s,z,sin(a)*s);float g=rs(p,d,Rg),t=g>0.&&z<0.?g:rsFar(p,d,Rt);float dt=t/20.;vec3 T=vec3(1);for(int i=0;i<20;i++){vec3 q=p+d*(float(i)+.5)*dt;float H=length(q)-Rg;vec4 D=dens(max(H,0.));vec3 sc=bR*D.x+bMs*D.y,e=ext(D),st=exp(-e*dt),ii=(1.-st)/max(e,1e-6);vec3 S=texture(uT,tUV(H,dot(normalize(q),L))).rgb;l2+=T*sc*S*ii/(4.*PI);f+=T*sc*ii;T*=st;}if(g>0.&&z<0.){vec3 q=normalize(p+d*g);l2+=T*texture(uT,tUV(0.,dot(q,L))).rgb*max(0.,dot(q,L))*.3/PI;}}l2/=64.;f/=64.;o=vec4(l2/(1.-f)*1.,1);}`);
    this.pV = new Prog('view', 0, COM + `uniform sampler2D uT,uM;uniform vec3 uS;uniform vec4 uK;in vec2 uv;out vec4 o;void main(){float v=uv.y*2.-1.,e=sign(v)*v*v*1.5707963,az=(uv.x-.5)*6.2831853;vec3 d=vec3(sin(az)*cos(e),sin(e),-cos(az)*cos(e));vec3 dd=d;if(d.y<.004){d.y=.004;d=normalize(d);}vec3 p=vec3(0,Rg+.2,0);float t=rsFar(p,d,Rt);float c=dot(d,uS);float pr=3./(16.*PI)*(1.+c*c);float g=.8,pm=3./(8.*PI)*(1.-g*g)*(1.+c*c)/((2.+g*g)*pow(1.+g*g-2.*g*c,1.5));pm=min(pm,6.);vec3 T=vec3(1),L=vec3(0);float pt=0.;for(int i=0;i<36;i++){float x=(float(i)+1.)/36.;float tt=t*x*x;float dt=tt-pt;vec3 q=p+d*(pt+dt*.5);pt=tt;float H=max(0.,length(q)-Rg);vec4 D=dens(H);float mu=dot(normalize(q),uS);vec3 S=texture(uT,tUV(H,mu)).rgb;vec3 sR=bR*D.x;float sM=bMs*D.y;vec3 m=texture(uM,vec2(mu*.5+.5,sat(H/100.))).rgb;vec3 ex=ext(D),st=exp(-ex*dt),ii=(1.-st)/max(ex,1e-6);L+=T*((sR*pr+sM*pm)*S+(sR+sM)*m)*ii;T*=st;}
L*=uK.x*1.55;{float lu=dot(L,vec3(.2126,.7152,.0722));L=max(vec3(0.),mix(vec3(lu),L,1.+uK.z));}vec3 night=mix(vec3(.020,.026,.052),vec3(.0045,.0085,.024),smoothstep(0.,.55,d.y))+vec3(.03,.018,.012)*exp(-d.y*9.);L+=night*uK.y;if(dd.y<0.)L=mix(L,L*vec3(.42,.45,.46),smoothstep(0.,-.16,dd.y));o=vec4(L,1);}`);
    this.pN = new Prog('n3', 0, `uniform float uZ;in vec2 uv;out vec4 o;
uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(vec3 p){return vec3(pcg3(uvec3(ivec3(p)+500)))/4294967295.;}
float wo(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;float d=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),r=g+h3(mod(i+g,n)+n)-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float gr(vec3 i,vec3 f,vec3 g,float n){vec3 h=h3(mod(i+g,n)+n*3.)*2.-1.;return dot(normalize(h),f-g);}
float pe(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(gr(i,f,vec3(0,0,0),n),gr(i,f,vec3(1,0,0),n),u.x),mix(gr(i,f,vec3(0,1,0),n),gr(i,f,vec3(1,1,0),n),u.x),u.y),mix(mix(gr(i,f,vec3(0,0,1),n),gr(i,f,vec3(1,0,1),n),u.x),mix(gr(i,f,vec3(0,1,1),n),gr(i,f,vec3(1,1,1),n),u.x),u.y),u.z);}
void main(){vec3 p=vec3(uv,uZ);float P=0.,a=.5;for(int i=0;i<4;i++){P+=a*pe(p,float(4<<i));a*=.55;}P=clamp(P*1.1+.5,0.,1.);float W=wo(p,4.)*.6+wo(p,8.)*.28+wo(p,16.)*.12;float pw=clamp(mix(P,1.,W*.62)-.18+W*.22,0.,1.);float w2=wo(p,8.)*.55+wo(p,16.)*.3+wo(p,32.)*.15;o=vec4(pw,w2,P,W);}`);
    this.pC = new Prog('cloud', 0, COM + `uniform sampler3D uN;uniform sampler2D uT,uV;uniform vec3 uS;uniform vec4 uK,uC,uW;in vec2 uv;out vec4 o;
const float B0=1.25,B1=3.3;
float cov(vec2 p){vec2 q=p/34.+uW.xy;float a=textureLod(uN,vec3(q,.31),0.).b,b=textureLod(uN,vec3(q*2.7+.4,.77),0.).b,c=textureLod(uN,vec3(q*.41+.2,.11),0.).b;return sat((a*.55+b*.3+c*.5)-.68+uC.x*.62);}
float den(vec3 p,float H,bool hi){float h=(H-B0)/(B1-B0);if(h<0.||h>1.)return 0.;float c=cov(p.xz);if(c<=.01)return 0.;float top=mix(.32,1.,c);float g=smoothstep(0.,.1,h)*smoothstep(top,top*.35,h);vec3 q=p/5.6+vec3(uW.x*6.,0.,uW.y*6.);float s=textureLod(uN,q,0.).r;float d=s*g-(1.-c*1.18);d=clamp(d/max(.05,c*1.1),0.,1.);if(hi&&d>0.){float w=textureLod(uN,p/1.15+uW.z,0.).g;float w2=textureLod(uN,p/.37,0.).g;w=mix(w,w2,.35);d=clamp(d-(1.-w)*.36*mix(1.,.45,h)*(1.-d),0.,1.);}return d*mix(.55,1.35,h);}
float hg(float g,float c){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5));}
void main(){vec2 u=uv*2.-1.;float r2=dot(u,u)/.992;float y=max(1.-r2,.0025);vec3 d=normalize(vec3(normalize(u+1e-6)*sqrt(max(0.,1.-y*y)),y).xzy);if(r2>1.12){o=vec4(0,0,0,1);return;}
vec3 p0=vec3(0,Rg+.02,0);float t0=rsFar(p0,d,Rg+B0),t1=rsFar(p0,d,Rg+B1);t1=min(t1,t0+14.);float c=dot(d,uS);vec3 L=vec3(0);float T=1.,ds=0.,dw=0.;
const int NS=CST;float dt=(t1-t0)/float(NS),j=h12(gl_FragCoord.xy);float t=t0+dt*j;
vec3 am1=texture(uV,vec2(.5,.93)).rgb*1.2,am0=texture(uV,vec2(.25,.62)).rgb*.55;
if(t0<150.&&uC.x>-1.)for(int i=0;i<NS;i++){vec3 p=p0+d*t;float R=length(p),H=R-Rg;vec3 pl=vec3(p.x,H,p.z);float dn=den(pl,H,true);
 if(dn>0.){float sg=dn*uC.y;float od=0.,sl=.09;vec3 q=p;for(int k=0;k<5;k++){q+=uS*sl;float Hq=length(q)-Rg;od+=den(vec3(q.x,Hq,q.z),Hq,k<2)*sl;sl*=1.75;}od*=uC.y;
 vec3 S=texture(uT,tUV(H,dot(p/R,uS))).rgb*uK.x;float ph=0.;float a=1.,b=1.,cc=1.;for(int k=0;k<3;k++){ph+=b*exp(-od*a)*mix(hg(-.18*cc,c),hg(.78*cc,c),.55);a*=.38;b*=.52;cc*=.5;}
 float pw=1.-exp(-sg*.9-od*.35);float h=(H-B0)/(B1-B0);vec3 am=mix(am0,am1,sat(h*1.2+.1))*mix(.55,1.,sat(1.-dn*.5));
 vec3 e=S*ph*mix(1.,pw*1.7,.45)*PI*.92+am*uK.z+uK.w*vec3(.06,.045,.05);float st=exp(-sg*dt);L+=T*e*(1.-st);ds+=t*T*(1.-st);dw+=T*(1.-st);T*=st;if(T<.01)break;}t+=dt;}
 float D=dw>0.?ds/dw:t0;float ap=exp(-D/mix(46.,70.,uC.x));vec3 sk=texture(uV,vec2(atan(d.x,-d.z)/6.2831853+.5,.5+.5*sqrt(asin(d.y)/1.5707963))).rgb;L=mix(sk*(1.-T),L,ap);
 vec2 cp=(d.xz/max(d.y,.03))*.55+uW.xy*9.;float ci=textureLod(uN,vec3(cp*vec2(.05,.16)+.2,.6),0.).b*.6+textureLod(uN,vec3(cp*vec2(.17,.5),.2),0.).b*.4;ci=smoothstep(.52,.86,ci)*uC.z*smoothstep(.03,.3,d.y);vec3 cS=texture(uT,tUV(8.,uS.y)).rgb*uK.x;vec3 cl=cS*(hg(.6,c)*.9+.06)+am1*.3;L+=T*cl*ci*.6;T*=1.-ci*.55;
 o=vec4(L,T);}`, { CST: q.csteps });
  }
  init() {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bindF(this.fT); this.pT.use(); tri(); bindF(this.fM); this.pM.use().tex('uT', this.trans); tri();
    for (let z = 0; z < this.n3.d; z++) { const f = fbo([{ t: this.n3, layer: z }]); bindF(f); this.pN.use().f('uZ', (z + .5) / this.n3.d); tri(); f.free(); }
  }
  // 太陽方向・雲量を与えて空を更新
  set(s) { this.s = s; bindF(this.fV); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); this.pV.use().tex('uT', this.trans).tex('uM', this.ms).f('uS', ...s.sun).f('uK', s.E, s.nightSky, s.sat || 0, 0); tri(); }
  // 雲の描画を小片に分け、フレームをまたいで進める。戻り値 true で完了
  startClouds(off, now) { this.job = { i: 0, off, n: this.q.tiles, to: 1 - this.cur }; if (now) { while (!this.step(999)); this.cur = 1 - this.cur; this.blend = 0; } }
  step(k = 1) {
    const j = this.job; if (!j) return true; const s = this.s, D = this.fD[j.to], n = j.n, w = Math.ceil(D.w / n);
    bindF(D); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
    this.pC.use().tex('uN', this.n3).tex('uT', this.trans).tex('uV', this.view).f('uS', ...(s.cloudSun || s.sun)).f('uK', s.cloudE === undefined ? s.E : s.cloudE, 0, 1, s.nightGlow || 0).f('uC', s.cover, 26, s.cirrus, 0).f('uW', .13 + j.off, .37 + j.off * .4, j.off * 3, 0);
    for (; k > 0 && j.i < n * n; k--, j.i++) { gl.scissor((j.i % n) * w, Math.floor(j.i / n) * w, w, w); tri(); }
    gl.disable(gl.SCISSOR_TEST); if (j.i < n * n) return false;
    gl.bindTexture(gl.TEXTURE_2D, this.dome[j.to].t); gl.generateMipmap(gl.TEXTURE_2D); this.job = null; return true;
  }
}

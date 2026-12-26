// 花火：城の裏手から打ち上げる。昇る玉 → 開花（菊・芯入り・土星・星形・椰子・千輪・錦冠）→ 消え口までを、
// 星ひとつずつの軌跡（空気抵抗と重力つき）に沿った光の筋で描く。筋は尾ほど細く暗く、星は途中で色が変わる
import { gl, Prog } from './gl.js';
import { FRAME } from './glsl.js';
import { rng, TAU, mix, clamp } from './math.js';

const VS = FRAME + `
layout(location=0) in vec4 aD;            // 星ごとの乱数
layout(location=1) in vec2 aV;            // 筋の位置（-1:先端の丸み 0:星 1:尾の端）と左右
uniform vec4 uC,uQ,uF,uS,uX,uY,uP;uniform vec3 uA,uB,uE,uG;
// uC:中心と経過秒  uQ:半径・寿命・種類・明るさ  uF:抵抗・落下・尾の秒数・太さ  uS:星の数・種・点滅・色変わり
// uX,uY:模様の軸や打上げ元（w:束の数・尾の色の強さ）  uP:1mの画素・最小の太さ・縦横比・縦の画素数
uniform float uK,uH;                      // 火の粉のきらめき・にじみの幅
out vec3 vC;out vec2 vU;
float h1(float n){return fract(sin(n*91.345+uS.y)*47453.5453);}
vec3 fib(float i,float n){float y=1.-2.*(i+.5)/n,a=i*2.399963,r=sqrt(max(0.,1.-y*y));return vec3(cos(a)*r,y,sin(a)*r);}
vec2 cor(float j){float r=mod(j,2.)<.5?1.:.42,a=j*.6283185;return vec2(sin(a),cos(a))*r;}
vec3 C,D;float R,T0,KD,GR;
vec3 shell(float a){a=max(a-T0,0.);float e=1.-exp(-KD*a);return C+D*R*e-vec3(0.,GR/KD*(a-e/KD),0.)+vec3(.9,0.,.3)*a;}
vec3 climb(float a,float c){
 if(uQ.z<7.5){float f=clamp(a/uQ.y,0.,1.);f=1.-(1.-f)*(1.-f);return mix(uX.xyz,uC.xyz,f)+vec3(sin(a*4.+uS.y)*.5*f*(1.-f),0.,0.);}
 float n=max(uX.w-1.,1.),u=c/n*2.-1.,th=u*uY.x+uY.y,e=(1.-exp(-.42*a))/.42;
 return uC.xyz+vec3(sin(th),cos(th),0.)*uQ.x*(1.-.1*abs(u))*e-vec3(0.,2.7*a*a,0.);}
void main(){
 float id=float(gl_InstanceID),t=uC.w,rn=aD.w,k=uQ.z,L=uQ.y,s=max(aV.x,0.),I=0.,wd=uF.w;vec3 p0=uC.xyz,p1=p0,col=uA;
 if(k>6.5){
  float m=max(uX.w,1.),c=mod(id,m),j=floor(id/m),n=max(floor(uS.x/m)-1.,1.);
  if(j<.5){float a=min(t,L);p0=climb(max(a-.3*s,0.),c);p1=climb(max(a-.3*s-.04,0.),c);I=t<L?1.5*(1.-s)*(1.-s)*smoothstep(0.,.12,t)*(k>7.5?smoothstep(L,L*.72,t):smoothstep(L,L*.9,t)*.7):0.;col=uB;wd*=1.05;}
  else{float te=L*.94*(j-1.+rn)/n,a=t-te,l=(k<7.5?.35:.5)+.6*h1(id);vec3 b=climb(te,c);float e=(1.-exp(-3.*max(a,0.)))*.33;b+=aD.xyz*uF.x*e-vec3(0.,1.7*a*a+.6*a,0.);p0=b+vec3(0.,.55,0.)*s;p1=p0+vec3(0.,.3,0.);if(a>0.&&a<l)I=(1.-a/l)*(1.-s)*(.18+.75*step(.5,h1(id+floor(t*21.))));wd*=.62;}
 }else{
  C=uC.xyz;R=uQ.x;T0=0.;KD=uF.x;GR=uF.y;float N=uS.x,q=.95+.1*rn,lf=L*(.86+.22*h1(id+3.)),tau=uF.z;col=mix(uA,uB,smoothstep(uS.w,uS.w+.1,t/L));
  if(k<.5)D=fib(id,N);
  else if(k<1.5){float n=floor(N*.3);if(id<n){D=fib(id,n);q*=.45;col=uE;}else D=fib(id-n,N-n);}
  else if(k<2.5){float n=floor(N*.42);if(id<n){float a=id*2.399963;D=uX.xyz*cos(a)+uY.xyz*sin(a);q=1.1+.05*rn;col=uE;}else{D=fib(id-n,N-n);q*=.58;}}
  else if(k<3.5){float a=(id+.5)/N*10.,i=floor(a);vec2 v=mix(cor(i),cor(i+1.),a-i);D=uX.xyz*v.x+uY.xyz*v.y;q=1.;lf=L*(.96+.08*rn);}
  else if(k<4.5){float m=uX.w,b=floor(id/m)/max(floor(N/m)-1.,1.);D=normalize(fib(mod(id,m),m)+vec3(0.,.2,0.)+aD.xyz*.045);q=mix(1.,.36,b);tau*=mix(1.,.5,b);wd*=mix(1.,.65,b);}
  else{float m=18.,g=floor(id/m),n=floor(N/m),h=h1(g+5.);T0=.3+.85*h1(g+11.);C+=fib(g,n)*R*(.5+.5*h1(g))*(1.-exp(-1.9*t))-vec3(0.,.55*t*t,0.);D=fib(mod(id,m),m);R*=.21;KD=3.2;GR*=1.4;lf=min(lf,T0+1.35+.4*rn);col=h<.34?uA:h<.67?uB:uE;}
  D*=q;float u=t-T0,f=clamp(u/(lf-T0),0.,1.),a=t-tau*s*(1.-exp(-max(u,0.)*3.));p0=shell(a);p1=shell(a-tau*.04-.012);
  I=u<0.?0.:smoothstep(-.02,.16,u)*smoothstep(1.,.6,f)*(1.+1.6*exp(-u*4.))*pow(1.-s,1.5)*(.75+1.6*exp(-s*14.));float ta=smoothstep(0.,.1,s);col=mix(col,uG,ta*uY.w);
  I*=mix(1.,step(.52,h1(id+floor(t*17.+rn*9.)))*2.1,smoothstep(.55,.75,f)*uS.z);
  I*=mix(1.,.2+2.4*pow(h1(id*7.+floor((t-tau*s)*28.)),3.),ta*uK);
 }
 vec4 q0=uVPn*vec4(p0,1.),q1=uVPn*vec4(p1,1.);
 if(I<.004&&aV.x>=0.||q0.w<1.||q1.w<1.){gl_Position=vec4(2.,2.,2.,1.);vC=vec3(0.);vU=vec2(0.);return;}
 vec2 as=vec2(uP.z,1.),d=(q0.xy/q0.w-q1.xy/q1.w)*as;float l=length(d);d=l>1e-6?d/l:vec2(0.,1.);
 float w=wd*(1.-.55*s)*uP.x/q0.w,b=min(1.,w/uP.y);w=max(w,uP.y);float hw=w*1.6+uH*uP.w*.001;vec2 o=vec2(-d.y,d.x)*aV.y*hw;if(aV.x<0.){o+=d*hw;I=0.;}
 gl_Position=q0+vec4(o/as*2./uP.w*q0.w,0.,0.);vC=col*(I*b*uQ.w);vU=vec2(aV.y*hw,w);
}`;
// 画面には仕上げのあとに重ねる。濃い所ほど白く、薄い所は色が残るように飽和させ、建物の縁は4点で見えがくれをならす
const VIS = `uniform sampler2D uZ;uniform vec4 uW;out vec4 o;float vis(){if(uW.x<.5)return 1.;vec2 u=gl_FragCoord.xy*uW.yz,h=.5/vec2(textureSize(uZ,0));float z=gl_FragCoord.z;return dot(step(vec4(z),vec4(texture(uZ,u-h).r,texture(uZ,u+h).r,texture(uZ,u+vec2(h.x,-h.y)).r,texture(uZ,u+vec2(-h.x,h.y)).r)),vec4(.25));}
void put(vec3 c){float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));o=vec4(uW.x>.5?max(1.-exp(-c)+(g-.5)*.008*smoothstep(0.,.02,c.r+c.g+c.b),0.):c*uW.w,0.);}`;
const FS = FRAME + VIS + `uniform vec4 uP;uniform float uH;in vec3 vC;in vec2 vU;void main(){float x=abs(vU.x),w=vU.y,k=x/w,h=max(1.-x/(w*1.6+uH*uP.w*.001),0.);float a=exp(-k*k*2.6)+.13*h*h;float v=vis();if(v<=0.)discard;put(vC*a*v);}`;
// 開いた瞬間の閃光と、まわりの空がうっすら染まる光
const VG = FRAME + `uniform vec4 uC,uP;out vec2 vP;void main(){vec2 c=vec2((gl_VertexID==1||gl_VertexID==2||gl_VertexID==4)?1.:-1.,(gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:-1.);vec4 q=uVPn*vec4(uC.xyz,1.);vP=c;if(q.w<1.){gl_Position=vec4(2.,2.,2.,1.);return;}gl_Position=q+vec4(c/vec2(uP.z,1.)*uC.w*uP.x*2./uP.w,0.,0.);}`;
const FG = FRAME + VIS + `in vec2 vP;uniform vec3 uA,uB;void main(){float r=dot(vP,vP);if(r>1.)discard;float v=vis();if(v<=0.)discard;float e=1.-r;put((uA*(exp(-r*160.)+.12*exp(-r*22.))+uB*e*e*e)*v);}`;

// 晴れた夜の星。明るい星、暗い星、天の川の細かな星を点で置く
const VT = FRAME + `layout(location=0) in vec4 aS;layout(location=1) in vec4 aT;uniform vec4 uP;out vec3 vC;void main(){vec4 q=uVPn*vec4(uCam.xyz+aS.xyz*1000.,1.);if(q.w<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;vC=vec3(0.);return;}gl_Position=vec4(q.xy,q.w*.99999,q.w);float b=aS.w;gl_PointSize=(1.7+3.*b)*uP.x;vC=aT.rgb*b*uP.y*(1.-.32*b*sin(uCam.w*(1.7+aT.w*2.4)+aT.w*60.))*smoothstep(.02,.24,aS.y);}`;
const FT = FRAME + VIS + `in vec3 vC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float v=vis();if(v<=0.)discard;float e=1.-r;put(vC*(e*e+.6*exp(-r*9.))*v);}`;
const P = { gold: [1, .58, .19], ember: [1, .34, .08], red: [1, .09, .06], pink: [1, .22, .42], violet: [.56, .18, 1], blue: [.13, .32, 1], aqua: [.14, .78, 1], green: [.18, 1, .3], lemon: [1, .84, .22], silver: [.85, .93, 1], peach: [1, .46, .28] };
const PAIR = [['red', 'aqua', 'lemon'], ['aqua', 'pink', 'silver'], ['violet', 'lemon', 'pink'], ['green', 'violet', 'lemon'], ['blue', 'red', 'silver'], ['pink', 'aqua', 'lemon'], ['lemon', 'blue', 'red'], ['peach', 'green', 'silver']];
const ROW = [-1, 0, .035, .11, .24, .42, .66, 1];
export class Fireworks {
  constructor(q) {
    this.pw = new Prog('fire', VS, FS); this.pg = new Prog('fireglow', VG, FG); this.pt = new Prog('stars', VT, FT); this.R = rng(29); this.ns = clamp(.5 + .5 * q.det, .5, 1); const R = rng(71), N = 420, D = []; for (let i = 0; i < N; i++) D.push(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1), R()); const V = []; for (const s of ROW) V.push(s, -1, s, 1);
    this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); const b = (d, l, n, v) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, v); }; b(D, 0, 4, 1); b(V, 1, 2, 0); this.v0 = gl.createVertexArray(); const S = [], m = [-.42, .62, .66].map(v => v / Math.hypot(.42, .62, .66)), star = (x, y, z, b) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; if (y < .02 || x * m[0] + y * m[1] + z * m[2] > .9985) return; const k = R(); S.push(x, y, z, b, k < .16 ? 1 : k < .5 ? .72 : .94, k < .16 ? .8 : k < .5 ? .84 : .95, k < .16 ? .58 : 1, R()); };
    const n = Math.round(1500 * this.ns); for (let i = 0; i < n * 2; i++) star(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1), .13 + .87 * Math.pow(R(), 7)); for (let i = 0; i < n * 2.4; i++) { const a = R.r(0, TAU), g = () => (R() + R() + R() - 1.5) * .2, u = [Math.cos(a), Math.sin(a) * .8, Math.sin(a) * .6]; star(u[0] + g(), u[1] + g(), u[2] + g(), .05 + .13 * R() * R()); } this.vs = gl.createVertexArray(); gl.bindVertexArray(this.vs); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(S), gl.STATIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } this.nt = S.length / 8; gl.bindVertexArray(null);
    this.it = []; this.q = []; this.act = 0; this.on = false; this.onBurst = this.onRise = null;
  }
  // ---- 玉の種類。c: 開く位置、t: 開く時刻 ----
  add(o) { o.s = this.R.r(1, 90); o.N = Math.min(420, Math.round((o.N || 200) * this.ns)); this.it.push(o); return o; }
  shell(t, c, o, rise = 1) { const R = this.R; if (rise) { const T = .95 + c[1] / 78; this.add({ k: 7, t: t - T, L: T, c, R: 1, F: [2.4, 0, 0, .5], N: 74, A: P.gold, B: [1, .76, .42], E: P.gold, G: P.ember, X: [c[0] * .62 + R.r(-6, 6), 4, c[2] + R.r(-5, 5), 1], Y: [0, 0, 0, 0], g: 1.0 }); } return this.add({ t, c, X: [1, 0, 0, 1], Y: [0, 1, 0, 0], tw: 0, cc: 2, kk: 0, g: 1, ...o }); }
  pair() { return this.R.pick(PAIR).map(n => P[n]); }
  kiku(t, c, r = 40, p = this.pair()) { return this.shell(t, c, { k: 0, R: r, L: 3.3, F: [1.75, 3, 1.15, .40], N: 270, A: p[0], B: p[1], E: p[2], G: P.gold, Y: [0, 1, 0, .8], tw: .9, cc: .42 }); }
  shin(t, c, r = 43, p = this.pair()) { return this.shell(t, c, { k: 1, R: r, L: 3.4, F: [1.75, 3, .95, .42], N: 330, A: p[0], B: p[1], E: p[2], G: P.gold, Y: [0, 1, 0, .6], tw: .9, cc: .48 }); }
  botan(t, c, r = 26, p = this.pair(), rise = 0) { return this.shell(t, c, { k: 0, R: r, L: 2.2, F: [2.5, 2.4, .16, .62], N: 170, A: p[0], B: p[1], E: p[2], G: p[0], tw: .3, cc: .5, g: 1.1 }, rise); }
  dosei(t, c, r = 34, p = this.pair()) { const R = this.R, a = R.r(.25, .6) * (R() < .5 ? -1 : 1), b = R.r(.2, .42); return this.shell(t, c, { k: 2, R: r, L: 3, F: [2.1, 1.7, .22, .52], N: 300, A: p[0], B: p[0], E: p[1], G: p[1], X: [Math.cos(a), Math.sin(a), 0, 1], Y: [-Math.sin(a) * b, Math.cos(a) * b, Math.sqrt(1 - b * b), 0], tw: .4 }); }
  hoshi(t, c, r = 31, p = null) { const R = this.R, a = R.r(-.22, .22), q = p || [P.lemon, P.lemon, P.lemon]; return this.shell(t, c, { k: 3, R: r, L: 2.9, F: [2.2, 1.5, .12, .62], N: 170, A: q[0], B: q[1], E: q[2], G: q[0], X: [Math.cos(a), Math.sin(a), 0, 1], Y: [-Math.sin(a), Math.cos(a), 0, 0], tw: .5, cc: .55, g: 1.15 }); }
  yashi(t, c, r = 46) { return this.shell(t, c, { k: 4, R: r, L: 3, F: [1.5, 4.2, 1.05, .8], N: 170, A: [1, .74, .36], B: P.gold, E: P.gold, G: P.ember, X: [1, 0, 0, 17], Y: [0, 1, 0, .7], tw: .5, cc: .5, kk: .55 }); }
  senrin(t, c, r = 42, p = this.pair()) { return this.shell(t, c, { k: 5, R: r, L: 3.2, F: [2, 1.5, .34, .5], N: 414, A: p[0], B: p[1], E: p[2], G: p[0], tw: .6 }); }
  kamuro(t, c, r = 52, a = [1, .66, .28]) { return this.shell(t, c, { k: 0, R: r, L: 6.2, F: [1.2, 9.5, 2.9, .36], N: 340, A: a, B: P.gold, E: P.gold, G: [1, .5, .16], Y: [0, 1, 0, .9], tw: 1, cc: .35, kk: .92, g: 1.05 }); }
  fan(t, x, z, v = 50, m = 7, sp = .5, tilt = 0, col = P.gold) { return this.add({ k: 8, t, L: 1.9, c: [x, 3, z], R: v, F: [3, 0, 0, .62], N: m * 46, A: col, B: col.map(v => v * .55 + .45), E: col, G: col, X: [0, 0, 0, m], Y: [sp, tilt, 0, 0], g: 1.1 }); }
  // ---- 演目：数十秒の流れを、開く時刻の一覧にして積む ----
  spot(i = 0, hi = 0) { const R = this.R, x = i ? i * R.r(36, 84) : R.r(-20, 20); return [x, (Math.abs(x) < 34 ? R.r(122, 138) : R.r(90, 120)) + hi, -190 + R.r(-10, 10)]; }
  play(t) {
    const R = this.R, n = this.act++ % 6, Q = this.q, at = (d, f) => Q.push([t + d, f]), side = () => R() < .5 ? -1 : 1; let end = 0;
    if (n === 0 || n === 3) { const K = n ? ['dosei', 'shin', 'hoshi', 'kiku', 'dosei', 'shin'] : ['kiku', 'shin', 'dosei', 'kiku', 'hoshi']; let s = side(); K.forEach((k, i) => { const c = this.spot(i === K.length - 1 ? 0 : s); s = -s; at(i * 2.3, u => this[k](u + 3, c)); if (i > 1) at(i * 2.3 + .7, u => this.botan(u + 3, this.spot(s, -16), R.r(18, 24), undefined, 1)); }); end = K.length * 2.3 + .4; }
    else if (n === 1) { for (let i = 0; i < 7; i++) { const s = i & 1 ? 1 : -1; at(i * 1.15, u => { this.fan(u, s * 58, -190, 47, 6, .42, -s * .16, i % 3 ? P.gold : P.silver); }); } for (let i = 0; i < 20; i++) at(1.1 + i * .38, u => this.botan(u, [R.r(-92, 92), R.r(70, 104), -190 + R.r(-8, 8)], R.r(14, 21))); for (const s of [-1, 1]) at(7.4, u => this.kiku(u + 2.4, [s * 52, 112, -190], 44)); end = 11.5; }
    else if (n === 2) { for (let i = 0; i < 3; i++) at(i * 1.5, u => this.senrin(u + 3, this.spot(i - 1), 44)); at(4.4, u => this.shin(u + 3, [0, 132, -190], 48)); for (const s of [-1, 1]) at(5.6, u => this.botan(u + 3, [s * 74, 98, -190], 26, undefined, 1)); end = 6.4; }
    else if (n === 4) { for (const [i, d] of [[-1, 0], [1, .5], [0, 1.6]]) at(d, u => this.kamuro(u + 3, [i * 62, i ? 112 : 136, -190], i ? 50 : 56)); at(2.6, u => { this.yashi(u + 3, [-34, 96, -186], 36); this.yashi(u + 3.35, [36, 98, -186], 36); }); end = 6.4; }
    else { for (let i = 0; i < 6; i++) at(i * .9, u => { this.fan(u, -66, -190, 50, 7, .45, .16); this.fan(u, 66, -190, 50, 7, .45, -.16); }); for (let i = 0; i < 9; i++) at(.6 + i * .62, u => (i % 3 === 1 ? this.shin : i % 3 ? this.kiku : this.botan).call(this, u + 2.4, [R.r(-88, 88), R.r(92, 128), -190 + R.r(-10, 10)], R.r(30, 42))); for (const [x, y, d] of [[0, 138, 0], [-46, 122, .15], [46, 122, .15], [-92, 104, .35], [92, 104, .35]]) at(6.4, u => this.kamuro(u + 3 + d, [x, y, -190], 54)); end = 16.5; }
    this.next = t + end + (n === 5 ? 1.6 : 0);
  }
  // t までに起きることを、時刻の早い順に起こす
  run(t) { for (; ;) { const a = this.on ? this.next : 1e12, b = this.q.length ? this.q[0][0] : 1e12; if (Math.min(a, b) > t) return; if (b <= a) { const e = this.q.shift(); e[1](e[0]); } else { this.play(a); this.q.sort((x, y) => x[0] - y[0]); } } }
  // t0 に始まった演目を、いまの時刻 t まで進めておく。seed が同じなら、だれが見ても同じ花火になる
  join(t0, t, seed) { const f = [this.onBurst, this.onRise]; this.onBurst = this.onRise = null; this.R = rng(seed); this.it = []; this.q = []; this.act = 0; this.next = t0 + .6; this.on = true; this.run(t); this.it = this.it.filter(b => t < b.t + b.L * 1.12 + 1.2); for (const b of this.it) if (b.t < t - .5) b.x = 1; [this.onBurst, this.onRise] = f; }
  shift(d) { this.next += d; for (const e of this.q) e[0] += d; for (const b of this.it) b.t += d; }
  update(t, r, on) {
    if (on !== this.on) { this.on = on; if (on) { this.next = t + .6; this.act = 0; } else this.q.length = 0; } this.run(t);
    r.dynLights = []; if (!this.it.length) return; this.it = this.it.filter(b => t < b.t + b.L * 1.12 + 1.2); const A = [];
    for (const b of this.it) { const u = t - b.t; if (u < 0) continue; if (!b.x) { b.x = 1; if (u < .5) { if (b.k === 7) this.onRise && this.onRise(b); else if (b.k < 7) this.onBurst && this.onBurst(b); } } if (b.k < 7) { const f = (Math.exp(-u * 2.6) * 1.5 + Math.max(0, 1 - u / b.L) * .35) * (b.R / 40) ** 2; if (f > .03) A.push([f, b, u]); } }
    A.sort((a, b) => b[0] - a[0]); for (const [f, b, u] of A.slice(0, 3)) { const c = u / b.L < b.cc ? b.A : b.B; r.dynLights.push({ p: b.c, r: 380, c: c.map((v, i) => (v * .8 + b.G[i] * .2 + .06) * f * 7600) }); }
  }
  // 画面へ（refl: 水面の映り込みへ）重ねる
  draw(r, refl) {
    const st = !refl && r.L.sky.cover < 0 ? r.L.night : 0; if (!this.it.length && st < .02) return; const t = r.time, F = refl ? r.fP : { w: r.W, h: r.H }, K = 1 / Math.tan(r.cam.fov / 2), px = F.h * .5 * K, mn = refl ? 1.9 : Math.max(.8, F.h / 1300), W = [refl ? 0 : 1, 1 / F.w, 1 / F.h, .25], U = [px, mn, r.W / r.H, F.h], gain = refl ? 1.7 : 2.3, hal = refl ? 4 : r.q.det < .6 ? 1 : r.q.det < 1 ? 2.5 : 3.4; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, refl ? gl.ONE : gl.ONE_MINUS_SRC_COLOR); gl.disable(gl.CULL_FACE);
    if (st > .02) { this.pt.use().tex('uZ', r.rt.z).f('uW', ...W).f('uP', F.h / 1000, st * 1.6, 0, 0); gl.bindVertexArray(this.vs); gl.drawArrays(gl.POINTS, 0, this.nt); }
    const g = this.pg.use().tex('uZ', r.rt.z).f('uW', ...W).f('uP', ...U); gl.bindVertexArray(this.v0); for (const b of this.it) { const u = t - b.t; if (u <= 0 || b.k > 6.5 || u > b.L) continue; const a = Math.exp(-u * 9) * 5 * b.g, e = (Math.exp(-u * 3.2) * .22 + Math.max(0, 1 - u / b.L) * .10) * b.g; g.f('uC', ...b.c, b.R * 2.3).f('uA', ...b.A.map(v => (v * .5 + .5) * a)).f('uB', ...b.A.map((v, i) => (v * .6 + b.G[i] * .4) * e)); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    const p = this.pw.use().tex('uZ', r.rt.z).f('uW', ...W).f('uP', ...U); gl.bindVertexArray(this.va); for (const b of this.it) { const u = t - b.t; if (u <= 0) continue; p.f('uC', ...b.c, u).f('uQ', b.R, b.L, b.k, gain * b.g).f('uH', hal).f('uF', ...b.F).f('uS', b.N, b.s, b.tw || 0, b.cc === undefined ? 2 : b.cc).f('uX', ...b.X).f('uY', ...b.Y).f('uK', b.kk || 0).f('uA', ...b.A).f('uB', ...b.B).f('uE', ...b.E).f('uG', ...b.G); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ROW.length * 2, b.N); } gl.bindVertexArray(null);
  }
}

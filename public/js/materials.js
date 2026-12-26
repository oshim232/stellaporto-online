// 質感テクスチャをすべて GPU 上で手続き生成する（外部画像は使わない）。
// a: 色（ガンマ2.0空間）  h: 高さ0..1  r: 粗さ  o: 溝の暗さ
import { compiled, gl, Prog, tex, fbo, bindF, tri, mipmap, freeTex, caps } from './gl.js';

const NOISE = `
uvec2 pcg2(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;return v;}
vec2 h2(vec2 p){return vec2(pcg2(uvec2(ivec2(floor(p+.5))+32768)))/4294967295.;}
float h1(vec2 p){return h2(p).x;}
float vn(vec2 p,vec2 q){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(h1(mod(i,q)),h1(mod(i+vec2(1,0),q)),f.x),mix(h1(mod(i+vec2(0,1),q)),h1(mod(i+1.,q)),f.x),f.y);}
float fb(vec2 p,vec2 q,int o){float s=0.,a=.5,t=0.;for(int i=0;i<o;i++){s+=a*vn(p+float(i*7+3),q);t+=a;a*=.5;p*=2.;q*=2.;}return s/t;}
float rf(vec2 p,vec2 q,int o){float s=0.,a=.5,t=0.;for(int i=0;i<o;i++){float n=1.-abs(vn(p+float(i*5+1),q)*2.-1.);s+=a*n*n;t+=a;a*=.5;p*=2.;q*=2.;}return s/t;}
vec4 vo(vec2 p,vec2 q,float j){vec2 n=floor(p),f=p-n,id=vec2(0);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(n+g,q),r=g+mix(vec2(.5),h2(c+91.),j)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),id);}
float rbox(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;

// name: [タイルの一辺(m), 起伏の高さ(m), 金属度, GLSL]
export const MATS = {
  plaster: [3, .006, 0, `float s=fb(uv*48.,vec2(48),4),b=fb(uv*3.,vec2(3),5),st=fb(uv*vec2(30,2),vec2(30,2),4);
a=vec3(.95)-.09*smoothstep(.35,.8,b)-.05*s;a*=mix(vec3(1),vec3(.93,.9,.85),smoothstep(.55,.85,st)*.8);
vec4 v=vo(uv*5.+(fb(uv*10.,vec2(10),4)-.5)*.9,vec2(5),1.);float c=(1.-smoothstep(0.,.014,v.y-v.x))*smoothstep(.58,.7,b);a*=1.-.35*c;h=.55*s+.35*fb(uv*9.,vec2(9),3)-c*.7;r=.78+.16*s;o=1.-.3*c;`],
  brick: [2, .009, 0, `vec2 q=uv*vec2(8,24);float w=floor(q.y);q.x+=.5*mod(w,2.);vec2 id=vec2(mod(floor(q.x),8.),w),f=(fract(q)-.5)*vec2(.25,.08333);
float n=fb(uv*60.,vec2(60),4),e=-rbox(f,vec2(.1195,.0365),.006)+(fb(uv*48.,vec2(48),3)-.5)*.006,m=smoothstep(-.0005,.004,e);vec2 k=h2(id+5.);
vec3 b=mix(vec3(.66,.38,.29),vec3(.78,.49,.37),k.x);b=mix(b,vec3(.5,.29,.25),smoothstep(.78,.95,k.y));b=mix(b,vec3(.8,.58,.45),step(.93,h1(id+77.)));b*=.8+.36*n;b*=1.-.18*smoothstep(.6,.8,fb(uv*22.,vec2(22),3));
vec3 mo=vec3(.76,.72,.66)*(.82+.25*fb(uv*90.,vec2(90),2));a=mix(mo,b,m);a*=.93+.12*fb(uv*2.,vec2(2),4);h=m*(.72+.16*k.x)+.2*n;r=mix(.95,.8,m);o=mix(.62,1.,smoothstep(-.004,.006,e));`],
  ashlar: [4, .022, 0, `float R=9.;vec2 q=uv*vec2(1,R);float w=floor(q.y),N=4.+floor(h1(vec2(w,3.))*2.);float x=uv.x*N+h1(vec2(w,9.));float i=floor(x),jx=0.;float J0=i+.32*(h1(vec2(mod(i,N),w+20.))-.5),J1=i+1.+.32*(h1(vec2(mod(i+1.,N),w+20.))-.5);
if(x<J0){J1=J0;i-=1.;J0=i+.32*(h1(vec2(mod(i+N,N),w+20.))-.5);}else if(x>J1){J0=J1;i+=1.;J1=i+1.+.32*(h1(vec2(mod(i+1.,N),w+20.))-.5);}
vec2 id=vec2(mod(i+N,N),w),sz=vec2((J1-J0)*4./N,4./R),f=vec2((x-J0)*4./N,fract(q.y)*4./R)-sz*.5;
float n=fb(uv*34.,vec2(34),5),n2=fb(uv*9.,vec2(9),4),e=-rbox(f,sz*.5-.007,.02)+(n-.5)*.016,m=smoothstep(-.001,.009,e);vec2 k=h2(id+11.);
vec3 b=mix(vec3(.83,.78,.69),vec3(.9,.86,.78),k.x);b=mix(b,vec3(.76,.7,.63),step(.8,k.y));b*=.86+.24*n;b=mix(b,b*vec3(.86,.83,.78),smoothstep(.5,.8,n2));
float pit=smoothstep(.68,.8,fb(uv*70.,vec2(70),3));b*=1.-.2*pit;a=mix(vec3(.66,.61,.54),b,m);float st=fb(uv*vec2(26,3),vec2(26,3),4);a*=1.-.16*smoothstep(.55,.85,st);
h=m*(.62+.12*k.x+.1*smoothstep(0.,.05,e))+.26*n-.12*pit;r=.86+.1*n;o=mix(.55,1.,smoothstep(-.006,.012,e));`],
  rock: [7, .5, 0, `vec2 w=vec2(fb(uv*3.,vec2(3),5),fb(uv*3.+9.,vec2(3),5))-.5;vec2 p=uv+w*.34;float s=rf(p*3.,vec2(3),7),t=fb(uv*vec2(2,14)+w*vec2(2,7),vec2(2,14),6),n=fb(uv*44.,vec2(44),5),g=rf(p*11.+3.,vec2(11),4);
vec4 v=vo(p*5.,vec2(5),1.);float c=smoothstep(0.,.09,v.y-v.x);float bl=h1(v.zw+4.);h=.4*s+.3*t+.16*n+.14*g+.1*bl+.12*c;h*=.82;
vec3 b=mix(vec3(.55,.49,.44),vec3(.76,.7,.62),t);b=mix(b,vec3(.68,.6,.52),bl*.35);b*=.66+.55*n;b*=mix(.74,1.,c)*(.72+.38*smoothstep(.1,.7,s));b=mix(b,vec3(.47,.5,.37),.45*smoothstep(.55,.78,fb(uv*6.,vec2(6),6)));b=mix(b,vec3(.82,.79,.73),.35*smoothstep(.62,.8,fb(uv*13.+5.,vec2(13),4)));a=b;r=.9;o=mix(.75,1.,c)*(.62+.42*s);`],
  setts: [1.8, .016, 0, `vec2 q=uv*15.;float w=floor(q.y);q.x+=.5*mod(w,2.)+.0*w;vec2 id=vec2(mod(floor(q.x),15.),w),k=h2(id+2.),f=fract(q)-.5;f+=(k-.5)*.08;f=rot((k.x-.5)*.16)*f;
float n=fb(uv*90.,vec2(90),3),e=.455-length(pow(abs(f),vec2(3.4)))*0.-pow(pow(abs(f.x),4.)+pow(abs(f.y),4.),.25)+(n-.5)*.07,m=smoothstep(0.,.06,e);
vec3 b=mix(vec3(.55,.53,.52),vec3(.72,.69,.66),k.x);b=mix(b,vec3(.62,.52,.46),step(.82,k.y));b*=.82+.32*n;vec3 g=vec3(.43,.4,.35)*(.8+.4*n);g=mix(g,vec3(.38,.42,.27),smoothstep(.55,.7,fb(uv*5.,vec2(5),4))*.7);a=mix(g,b,m);h=m*(.5+.3*sqrt(clamp(e*2.4,0.,1.)))+.14*n+.1*k.y*m;r=mix(.95,.68,m);o=mix(.55,1.,smoothstep(-.02,.12,e));`],
  paver: [2.4, .006, 0, `vec2 q=uv*vec2(4,6);float w=floor(q.y);q.x+=.5*mod(w,2.);vec2 id=vec2(mod(floor(q.x),4.),w),k=h2(id+8.),f=(fract(q)-.5)*vec2(.6,.4);
float n=fb(uv*200.,vec2(200),2),g=vn(uv*330.,vec2(330)),n2=fb(uv*6.,vec2(6),5),e=-rbox(f,vec2(.2955,.1955),.005)+(n-.5)*.0016,m=smoothstep(-.0012,.0022,e);
vec3 b=mix(vec3(.73,.7,.665),vec3(.81,.785,.75),k.x);b=mix(b,vec3(.7,.655,.61),step(.72,k.y));b*=.9+.16*n;b=mix(b,vec3(.44),.38*smoothstep(.72,.84,g));b=mix(b,vec3(.95),.3*smoothstep(.8,.9,vn(uv*280.+5.,vec2(280))));
b*=1.-.17*smoothstep(.5,.8,n2);b*=1.-.35*smoothstep(.8,.86,fb(uv*17.,vec2(17),2))*.6;a=mix(vec3(.42,.4,.37),b,m);h=m*(.72+.14*k.x)+.1*n;r=mix(.95,.66+.16*n2,m);o=mix(.6,1.,m);`],
  concrete: [4, .004, 0, `float n=fb(uv*70.,vec2(70),4),b=fb(uv*3.,vec2(3),6),p=smoothstep(.86,.93,vn(uv*150.,vec2(150)))*smoothstep(.5,.7,fb(uv*11.,vec2(11),2))*.7;a=vec3(.79,.785,.77)*(.88+.16*b)*(.94+.1*n);a*=1.-.35*p;
float st=fb(uv*vec2(36,2),vec2(36,2),5);a*=1.-.16*smoothstep(.55,.85,st);vec2 f=abs(fract(uv*vec2(2,2))-.5);float j=smoothstep(.4985,.497,max(f.x,f.y));a*=mix(.7,1.,j);h=.5*n-.5*p+.4*j;r=.8+.14*n;o=mix(.7,1.,j);`],
  aggregate: [1.6, .005, 0, `vec4 v=vo(uv*62.,vec2(62),.95);float n=fb(uv*50.,vec2(50),3),m=smoothstep(.06,.16,v.y-v.x),b=fb(uv*3.,vec2(3),5);vec2 k=h2(v.zw+6.);vec3 c=mix(vec3(.62,.54,.45),vec3(.82,.76,.67),k.x);c=mix(c,vec3(.5,.46,.44),step(.8,k.y));c=mix(c,vec3(.72,.56,.44),step(.9,h1(v.zw+50.)));
a=mix(vec3(.66,.61,.54)*(.85+.2*n),c,m*.8);a*=.9+.16*b;h=m*(.4+.5*(1.-v.x))+.2*n;r=.82;o=mix(.75,1.,m);`],
  boards: [1.2, .006, 0, `float q=uv.x*8.,i=floor(q),f=fract(q)-.5,k=h1(vec2(i,4.));float g=fb(vec2(uv.x*90.,uv.y*3.+k*7.),vec2(90,3),4),e=.5-abs(f),m=smoothstep(.012,.05,e);
a=vec3(.93)*(.93+.07*k)*(.92+.1*g);float w=smoothstep(.62,.78,fb(uv*vec2(20,5),vec2(20,5),5));a*=1.-.1*w;a*=mix(.55,1.,m);h=m*.8+.16*g;r=.5+.2*g+.1*w;o=mix(.55,1.,m);`],
  deck: [2.4, .008, 0, `float q=uv.x*12.,i=floor(q),f=fract(q)-.5;vec2 k=h2(vec2(i,7.));float y=uv.y+k.x,l=fract(y*1.)-.5;float w2=(fb(vec2(uv.x*24.,uv.y*3.),vec2(24,3),3)-.5)*1.5;float g=fb(vec2(uv.x*150.+w2,uv.y*4.),vec2(150,4),5),n=fb(uv*vec2(30,6),vec2(30,6),4);
float e=min(.5-abs(f),(.5-abs(l))*12.),m=smoothstep(.02,.055,e);vec3 b=mix(vec3(.55,.45,.36),vec3(.69,.6,.5),k.y);b=mix(b,vec3(.63,.6,.55),.45*n);b*=.68+.5*g;float cr=smoothstep(.72,.8,fb(vec2(uv.x*110.,uv.y*2.+3.),vec2(110,2),3));b*=1.-.4*cr;
vec2 nq=vec2(abs(f)-.3,abs(abs(l)-.47)*12.);float nl=1.-smoothstep(.02,.035,length(nq));b=mix(b,vec3(.3,.27,.25),nl);a=mix(vec3(.13,.11,.1),b,m);h=m*(.7+.1*k.x)+.22*g-.2*cr;r=.78+.14*g;o=mix(.35,1.,m);`],
  slate: [2, .014, 0, `vec2 q=uv*vec2(8,10);float w=floor(q.y);q.x+=.5*mod(w,2.);vec2 id=vec2(mod(floor(q.x),8.),w),k=h2(id+31.),f=fract(q);float n=fb(uv*40.,vec2(40),4),by=f.y-.05*k.y-(n-.5)*.09;float ex=.5-abs(f.x-.5)+(n-.5)*.03;
float m=smoothstep(.008,.03,ex),lip=smoothstep(.0,.05,by);vec3 b=vec3(.86)*(.8+.22*k.x);b=mix(b,b*vec3(1.03,1.,.95),step(.75,k.y));b*=.82+.3*n;b*=1.-.2*smoothstep(.55,.8,fb(uv*vec2(20,3),vec2(20,3),4));a=b*mix(.45,1.,m)*mix(.5,1.,lip);
h=(lip*(1.-.75*f.y)*.8+.12*k.x)*mix(.5,1.,m)+.14*n;r=.55+.25*n;o=mix(.5,1.,m*lip);`],
  tile: [2, .05, 0, `vec2 q=uv*vec2(9,6);vec2 id=floor(q),k=h2(id+14.),f=fract(q);float n=fb(uv*50.,vec2(50),4),x=(f.x-.5)*2.,c=sqrt(max(0.,1.-x*x*1.25));float lip=smoothstep(.02,.07,f.y+(n-.5)*.03);
vec3 b=mix(vec3(.78,.47,.34),vec3(.88,.6,.44),k.x);b=mix(b,vec3(.65,.38,.3),step(.82,k.y));b*=.76+.36*n;b=mix(b,vec3(.56,.52,.42),.4*smoothstep(.6,.8,fb(uv*7.,vec2(7),5)));a=b*mix(.45,1.,smoothstep(0.,.35,c))*mix(.55,1.,lip);h=c*(.8-.25*f.y)*mix(.8,1.,lip)+.05*n;r=.78+.14*n;o=mix(.4,1.,smoothstep(0.,.5,c));`],
  patina: [3, .006, 0, `float n=fb(uv*30.,vec2(30),4),s=fb(uv*vec2(40,3),vec2(40,3),5),b=fb(uv*4.,vec2(4),5);float q=fract(uv.x*6.)-.5,e=abs(q),m=smoothstep(.0,.03,.5-e-.0),rb=1.-smoothstep(.02,.045,.5-e);
a=vec3(.88)*(.72+.36*s)*(.9+.2*n);a=mix(a,a*vec3(.72,.6,.5),.6*smoothstep(.62,.82,b));h=.3*n+rb*.9;r=.55+.25*n;o=1.-.25*rb*0.;`],
  paint: [2, .0012, 0, `float n=fb(uv*120.,vec2(120),2),b=fb(uv*4.,vec2(4),5);a=vec3(.95)*(.95+.06*b);h=n;r=.3+.14*b;o=1.;`],
  brass: [1.5, .002, 1, `float n=fb(uv*30.,vec2(30),4),b=fb(uv*5.,vec2(5),5),s=fb(uv*vec2(90,4),vec2(90,4),3);a=mix(vec3(.95,.78,.45),vec3(.78,.58,.32),smoothstep(.4,.75,b));a*=.88+.16*n;float p=smoothstep(.7,.9,fb(uv*7.,vec2(7),6));a=mix(a,vec3(.5,.42,.29),p*.35);h=n+.3*s;r=.2+.18*b+.16*p;o=1.;`],
  grass: [2.2, .05, 0, `float t=0.;vec3 c=vec3(.2,.25,.1);for(int l=0;l<4;l++){float L=float(l);vec2 Q=vec2(34.+L*9.);vec2 p=uv*Q,i=floor(p),f=p-i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),id=mod(i+g,Q)+L*40.,k=h2(id),k2=h2(id+300.);vec2 d=f-g-k;float an=(k2.x-.5)*2.6;d=rot(an)*d;
float yy=clamp(d.y/1.1+.5,0.,1.),wd=.085*(1.-yy*yy)+.01;float m=smoothstep(wd,wd*.4,abs(d.x))*step(abs(d.y),.55);float hh=(.35+.65*yy)*(.55+.15*L)*(.7+.3*k2.y);if(m>.3&&hh>t){t=hh;vec3 gc=mix(vec3(.38,.5,.2),vec3(.55,.63,.28),k2.y);gc=mix(gc,vec3(.68,.64,.38),step(.93,k.y));c=gc*(.55+.5*yy);}}}
a=c*(.9+.2*fb(uv*4.,vec2(4),4));h=t;r=.82;o=.45+.55*t;`],
  soil: [2, .03, 0, `float t=0.,n=fb(uv*40.,vec2(40),4);vec3 c=vec3(.3,.23,.18)*(.6+.6*n);for(int l=0;l<3;l++){float L=float(l);vec2 Q=vec2(20.+L*8.),p=uv*Q,i=floor(p),f=p-i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),id=mod(i+g,Q)+L*50.,k=h2(id),k2=h2(id+400.);vec2 d=rot(k2.x*6.28)*(f-g-k);float e=rbox(d,vec2(.42,.13)*(.6+.6*k2.y),.05);if(e<0.){float hh=(.4+.2*L)+.15*k2.y+d.x*.2;if(hh>t){t=hh;c=mix(vec3(.4,.29,.21),vec3(.58,.43,.31),k2.y)*(.7+.5*vn(p*vec2(6),Q*6.));}}}}a=c;h=t+.15*n;r=.95;o=.4+.6*smoothstep(.0,.7,t);`],
  bark: [1.4, .04, 0, `vec2 w=vec2(fb(uv*vec2(6,3),vec2(6,3),4)-.5,0.);float s=rf(uv*vec2(12,3)+w*2.2,vec2(12,3),5),n=fb(uv*50.,vec2(50),4);h=smoothstep(.1,.75,s)*.85+.2*n;a=mix(vec3(.3,.25,.21),vec3(.62,.54,.46),h)*(.8+.3*n);a=mix(a,vec3(.5,.52,.4),.3*smoothstep(.6,.8,fb(uv*5.,vec2(5),4)));r=.93;o=.4+.6*h;`],
  marble: [2.6, .0004, 0, `vec2 w=vec2(fb(uv*5.,vec2(5),5),fb(uv*5.+7.,vec2(5),5))-.5;float v=rf(uv*3.+w*1.6,vec2(3),5),v2=rf(uv*8.+w*3.,vec2(8),4),n=fb(uv*3.+w,vec2(3),5);a=vec3(.93,.92,.9)-.12*n;a=mix(a,vec3(.62,.6,.58),smoothstep(.62,.95,v)*.6);a=mix(a,vec3(.72,.66,.58),smoothstep(.7,.95,v2)*.35);h=.5+.1*v;r=.13+.07*n;o=1.;`],
  canvas: [.6, .0012, 0, `vec2 q=uv*90.,f=abs(fract(q)-.5);float c=mod(floor(q.x)+floor(q.y),2.);float t=mix(.5-f.x,.5-f.y,c)*2.;float n=fb(uv*4.,vec2(4),4);a=vec3(.95)*(.82+.2*t)*(.92+.12*n);h=t;r=.88;o=.8+.2*t;`],
  hedge: [1.3, .07, 0, `float t=0.;vec3 c=vec3(.12,.17,.07);for(int l=0;l<4;l++){float L=float(l);vec2 Q=vec2(20.+L*4.),p=uv*Q,i=floor(p),f=p-i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),id=mod(i+g,Q)+L*30.,k=h2(id),k2=h2(id+200.);vec2 d=rot(k2.x*6.28)*(f-g-k);float yy=d.y/.62;float wd=.3*(1.-yy*yy);float e=abs(d.x)-wd;if(abs(yy)<1.&&e<0.){float hh=.25+.2*L+.12*k2.y+.1*yy;if(hh>t){t=hh;vec3 gc=mix(vec3(.27,.38,.15),vec3(.5,.6,.26),k2.y*k2.y);c=gc*(.55+.12*L)*(1.-.25*smoothstep(.05,.0,abs(d.x)))*(.85+.3*smoothstep(.3,-.3,d.x));}}}}a=c;h=t;r=.6;o=.35+.65*smoothstep(.1,.9,t);`],
  panel: [4, .008, 0, `vec2 q=uv*vec2(2,3);float w=floor(q.y);q.x+=.5*mod(w,2.);vec2 id=vec2(mod(floor(q.x),2.),w),f=(fract(q)-.5)*vec2(2.,1.3333);float e=-rbox(f,vec2(.992,.6587),.05),m=smoothstep(0.,.006,e),b=fb(uv*4.,vec2(4),5),s=fb(uv*vec2(50,3),vec2(50,3),4);a=vec3(.95)*(.93+.05*h1(id+3.))*(.95+.07*b);a*=1.-.07*smoothstep(.6,.85,s);a=mix(vec3(.3),a,m);h=m;r=.26+.14*b;o=mix(.5,1.,m);`],
  lime: [2.4, .004, 0, `vec2 w=vec2(fb(uv*3.,vec2(3),4)-.5);float t=fb(uv*vec2(3,26)+w*vec2(1,4),vec2(3,26),5),n=fb(uv*70.,vec2(70),4),p=smoothstep(.7,.8,fb(uv*vec2(44,90),vec2(44,90),3))*.8;a=mix(vec3(.88,.84,.77),vec3(.95,.925,.88),t)*(.92+.12*n);a*=1.-.22*p;float st=fb(uv*vec2(24,2),vec2(24,2),4);a*=1.-.1*smoothstep(.55,.85,st);h=.6*n-.6*p+.2*t;r=.72+.14*n;o=1.-.3*p;`],
  iron: [1, .0016, 0, `float n=fb(uv*70.,vec2(70),4),b=fb(uv*5.,vec2(5),5);a=vec3(.92)*(.82+.2*b)*(.9+.14*n);float ru=smoothstep(.7,.85,fb(uv*8.,vec2(8),6));a=mix(a,a*vec3(.85,.62,.45),ru*.5);h=n;r=.42+.2*b+.2*ru;o=1.;`],
  shake: [2, .025, 0, `vec2 q=uv*vec2(13,7);float w=floor(q.y);q.x+=h1(vec2(w,2.));vec2 id=vec2(mod(floor(q.x),13.),w),k=h2(id+61.),f=fract(q);float g=fb(vec2(uv.x*140.,uv.y*6.+k.x*5.),vec2(140,6),4),n=fb(uv*30.,vec2(30),3),by=f.y-.14*k.y,ex=.5-abs(f.x-.5),m=smoothstep(.015,.06,ex),lip=smoothstep(0.,.04,by);
vec3 b=mix(vec3(.5,.42,.35),vec3(.7,.62,.53),k.x)*(.7+.45*g);b=mix(b,vec3(.46,.49,.38),.35*smoothstep(.55,.8,n));a=b*mix(.4,1.,m)*mix(.45,1.,lip);h=(lip*(1.-.7*f.y)+.15*k.x)*mix(.5,1.,m)*.8+.15*g;r=.92;o=mix(.4,1.,m*lip);`],
  timber: [1.6, .008, 0, `float w=(fb(uv*vec2(4,2),vec2(4,2),4)-.5)*3.;float g=fb(vec2(uv.x*70.+w*3.,uv.y*3.),vec2(70,3),5),cr=smoothstep(.7,.8,fb(vec2(uv.x*40.+w,uv.y*2.+2.),vec2(40,2),4)),n=fb(uv*50.,vec2(50),3);a=mix(vec3(.6),vec3(.92),g)*(.86+.2*n);a*=1.-.5*cr;h=.6*g-.6*cr+.2*n;r=.8;o=1.-.5*cr;`],
  damask: [1, .001, 0, `vec2 q=uv*vec2(4,3);float w=floor(q.y);q.x+=.5*mod(w,1.);vec2 f=fract(q)-.5;f.x=abs(f.x);f*=vec2(1.,1.33);float d=length(f*vec2(1.3,1.));float an=atan(f.x,f.y);float p=.27+.09*cos(an*6.)+.03*cos(an*14.);float m=smoothstep(.0,.02,p-d)*(1.-smoothstep(.0,.02,p*.62-d)*.0);m-=smoothstep(.0,.015,.12+.04*cos(an*5.)-d)*.8;float v=smoothstep(.02,.0,abs(f.x-.36-.05*sin(f.y*9.)));m=max(m,v*.8);float n=fb(uv*120.,vec2(120),2);a=vec3(.72+.22*clamp(m,0.,1.))*(.94+.08*n);h=m;r=.75-.25*clamp(m,0.,1.);o=1.;`],
  sand: [2.4, .02, 0, `float n=fb(uv*vec2(8,20)+(fb(uv*4.,vec2(4),3)-.5)*3.,vec2(8,20),3),g=vn(uv*300.,vec2(300)),b=fb(uv*3.,vec2(3),5);a=vec3(.82,.74,.6)*(.86+.12*n)*(.92+.12*g)*(.92+.14*b);h=n+.1*g;r=.93;o=.8+.2*n;`],
  herring: [1.6, .006, 0, `vec2 p=uv*16.,i=floor(p),f=p-i;float m0=mod(i.x-i.y,4.);vec2 l,s,id;if(m0<1.5){l=vec2(f.x+(m0>.5?1.:0.),f.y);s=vec2(2,1);id=mod(vec2(i.x-(m0>.5?1.:0.),i.y),16.);}else{l=vec2(f.x,f.y+(m0<2.5?1.:0.));s=vec2(1,2);id=mod(vec2(i.x,i.y-(m0<2.5?1.:0.)),16.)+40.;}
float n=fb(uv*90.,vec2(90),3),e=-rbox(l-s*.5,s*.5-.035,.07)+(n-.5)*.05,m=smoothstep(0.,.05,e);vec2 k=h2(id+3.);vec3 b=mix(vec3(.66,.42,.34),vec3(.79,.54,.43),k.x);b=mix(b,vec3(.55,.37,.33),step(.8,k.y));b=mix(b,vec3(.75,.6,.5),step(.92,h1(id+90.)));b*=.82+.3*n;a=mix(vec3(.48,.43,.37),b,m);a*=.92+.14*fb(uv*3.,vec2(3),5);h=m*(.7+.2*k.x)+.15*n;r=mix(.95,.76,m);o=mix(.6,1.,m);`],
  skytile: [2.4, .003, 0, `vec2 q=uv*2.,id=floor(q),f=(fract(q)-.5)*1.2;float n=fb(uv*130.,vec2(130),3),b=fb(uv*4.,vec2(4),6),e=-rbox(f,vec2(.596),.008),m=smoothstep(0.,.004,e);vec4 v=vo(uv*110.,vec2(110),1.);float gl=step(.93,h1(v.zw+5.))*smoothstep(.35,.2,v.x);a=vec3(.8,.82,.83)*(.92+.05*h1(id+2.))*(.92+.1*n)*(.93+.1*b);a=mix(a,vec3(.5,.72,.8),gl*.7);a=mix(vec3(.45),a,m);h=m*.8+.2*n;r=mix(.5+.16*b,.1,gl);o=mix(.7,1.,m);`],
  carpet: [1, .003, 0, `float n=vn(uv*260.,vec2(260)),b=fb(uv*5.,vec2(5),4);vec2 q=uv*3.,f=fract(q)-.5;float d=abs(f.x)+abs(f.y);float m=smoothstep(.03,.0,abs(d-.42))+smoothstep(.02,.0,abs(d-.3))+smoothstep(.14,.1,length(f))*(.5+.5*cos(atan(f.x,f.y)*8.));a=vec3(.62+.3*clamp(m,0.,1.))*(.75+.35*n)*(.95+.08*b);h=n;r=.97;o=.8+.2*n;`],
};
export const MID = {}; Object.keys(MATS).forEach((k, i) => MID[k] = i);
export const NM = Object.keys(MATS).length;

const VSM = `out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
export async function buildMaterials(size, tick, ns = size) { // size: 色の画素数, ns: 法線の画素数（2のべき乗）
  const n = NM;
  const alb = tex({ kind: 'arr', w: size, h: size, d: n, mips: true, repeat: true, aniso: 8 });
  const nrm = tex({ kind: 'arr', w: ns, h: ns, d: n, mips: true, repeat: true, aniso: 4 });
  const names = Object.keys(MATS);
  const progs = [], mk = k => new Prog('mat-' + k, VSM, `${NOISE}in vec2 uv;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){vec3 a=vec3(.5);float h=0.,r=.8,o=1.;${MATS[k][3]}o0=vec4(clamp(a,0.,1.),1.);float H=clamp(h*.5+.25,0.,.99998)*255.;o1=vec4(floor(H)/255.,fract(H),clamp(r,.02,1.),clamp(o,0.,1.));}`);
  const pn = new Prog('mat-normal', VSM, `in vec2 uv;uniform sampler2D uH;uniform vec4 uK;out vec4 o;
float H(ivec2 p){int s=int(uK.x);vec4 t=texelFetch(uH,(p+s)&(s-1),0);return (t.r*255.+t.g)/255.*2.-.5;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float k=uK.y;
float tl=H(p+ivec2(-1,1)),t=H(p+ivec2(0,1)),tr=H(p+ivec2(1,1)),l=H(p+ivec2(-1,0)),r=H(p+ivec2(1,0)),bl=H(p+ivec2(-1,-1)),b=H(p+ivec2(0,-1)),br=H(p+ivec2(1,-1)),c=H(p);
vec2 d=vec2(tr+2.*r+br-tl-2.*l-bl,tl+2.*t+tr-bl-2.*b-br)*.125;vec3 n=normalize(vec3(-d*k,1.));
float ao=0.;int st=max(1,int(uK.x)/256);for(int i=0;i<12;i++){float a=float(i)*2.399;float R=float(st)*(1.5+float(i)*.9);float q=H(p+ivec2(vec2(cos(a),sin(a))*R));ao+=max(0.,(q-c)*k/R*.5);}
ao=1./(1.+ao*.16);vec4 m=texelFetch(uH,p,0);o=vec4(n.xy*.5+.5,m.b,ao*m.a);}`);
  const tmp = tex({ w: ns, h: ns, linear: false }), tm2 = tex({ w: ns, h: ns, linear: false }), fT = fbo([tm2, tmp]);
  for (let i = 0; i < n; i++) {
    while (progs.length < Math.min(n, i + 5)) progs.push(mk(names[progs.length])); // 数本ずつ先に頼んでおく
    for (let k = 0; k < 3000 && !progs[i].done(); k++) await new Promise(r => setTimeout(r, 10)); // コンパイルを待つあいだ画面を止めない
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const f = fbo([{ t: alb, layer: i }]); bindF(f); progs[i].use(); tri(); f.free(); bindF(fT); tri();
    const f2 = fbo([{ t: nrm, layer: i }]); bindF(f2); const m = MATS[names[i]];
    pn.use().tex('uH', tmp).f('uK', ns, m[1] * ns / m[0], 0, 0); tri(); f2.free(); gl.deleteProgram(progs[i].p); gl.deleteShader(progs[i].vs); gl.deleteShader(progs[i].fs);
    if (tick) await tick(i / n);
  }
  fT.free(); freeTex(tm2);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); mipmap(alb); mipmap(nrm); freeTex(tmp);
  return { alb, nrm };
}
// 汎用ノイズ（R:粗い G:中 B:細 A:白色）
export async function buildNoise(tick, s = 256) {
  const P = new Prog('noise', VSM, NOISE + `in vec2 uv;out vec4 o;void main(){o=vec4(smoothstep(.25,.75,fb(uv*4.,vec2(4),5)),smoothstep(.25,.75,fb(uv*8.+3.,vec2(8),5)),smoothstep(.2,.8,fb(uv*24.,vec2(24),4)),h1(floor(uv*${s}.)));}`); await compiled(tick); const t = tex({ w: s, h: s, mips: true, repeat: true }), f = fbo([t]); bindF(f); P.use(); tri(); f.free(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); mipmap(t); return t;
}
export { NOISE };

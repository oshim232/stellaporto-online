// 星めぐりの天球儀の星空：まわりをつつむ星の海、指でつなぐ星座、動きだす光の動物
import { gl, Prog, tri } from './gl.js';
import { FRAME, UTIL } from './glsl.js';
import { BEASTS, dots, move } from './orb-beasts.js';
import { C, FLEET, ROUND, LEN, FIN, T_IN, DUR, WAIT, ang, ring, veil, stage } from './orb-rules.js';
import { TAU, clamp, mix, smooth, norm, cross, dot, rng } from './math.js';
const HELP = 7, LAST = 14.5; // 手が止まったら流れ星が手伝うまでの秒数、のこりの星をぜんぶつなぐ時刻（星座が出てから）
// 台と、乗っている人のいる円柱の中だけは、星空でかくさない。uC: まん中 x z、下と上の高さ
const MASK = `uniform sampler2D uZ;uniform vec4 uC,uS;bool kept(){vec2 g=gl_FragCoord.xy*uS.xy;float z=texelFetch(uZ,ivec2(g),0).r;if(z>.999999)return false;vec4 p=uIVP*vec4(g*uRes.zw*2.-1.,z*2.-1.,1.);p.xyz/=p.w;return length(p.xz-uC.xy)<5.1&&p.y>uC.z&&p.y<uC.w;}`;
const FB = FRAME + UTIL + MASK + `uniform vec4 uK;uniform sampler2D uNoise,uArt;in vec2 uv;out vec4 o;
float nz(vec3 d,float s){vec3 w=abs(d);w=w*w*w;w/=w.x+w.y+w.z;return texture(uNoise,d.yz*s).r*w.x+texture(uNoise,d.zx*s+.37).r*w.y+texture(uNoise,d.xy*s+.71).r*w.z;}
void ball(vec3 d,vec3 c,float R,vec3 a,vec3 b,float rg,inout vec3 col){float m=dot(d,c);if(m<.3)return;vec3 x=normalize(cross(vec3(.25,1.,.1),c)),y=cross(c,x);vec2 p=vec2(dot(d,x),dot(d,y))/m/R;float r=length(p),e=fwidth(r)*1.2;vec2 q=vec2(p.x*.94+p.y*.34,(p.y*.94-p.x*.34)*3.6);float g=length(q),front=step(q.y,0.);vec3 rc=mix(vec3(.95,.80,.55),vec3(.60,.52,.62),smoothstep(1.5,2.2,g))*(.55+.45*sin(g*34.))*smoothstep(1.42,1.5,g)*smoothstep(2.25,2.12,g)*.5*rg;
 float s=smoothstep(1.+e,1.-e,r);vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));float l=sat(dot(n,normalize(vec3(-.6,.5,.55))))*.95+.05,w=sin((p.y*.94-p.x*.34)*9.+3.*texture(uNoise,p*.2+R).r)*.5+.5;vec3 k=mix(a,b,w)*l+vec3(.25,.4,.8)*pow(1.-n.z,3.)*.35;col=mix(col+rc*.5*(1.-s),k*.26+rc*front*s*.5,s);col+=mix(a,b,.5)*.022*exp(-max(0.,r-1.)*4.)*(1.-s);}
void main(){if(kept())discard;vec4 p=uIVP*vec4(uv*2.-1.,.5,1.);vec3 d=normalize(p.xyz/p.w-uCam.xyz);float a=uK.y*.006,cs=cos(a),sn=sin(a);vec3 e=vec3(d.x*cs-d.z*sn,d.y,d.x*sn+d.z*cs);
 float n1=nz(e,.42),n2=nz(e*1.3+n1*.35,1.1),b=dot(e,normalize(vec3(.35,.86,-.36))),band=exp(-pow((b+(n1-.5)*.5)*2.6,2.));
 vec3 c=mix(vec3(.006,.012,.050),vec3(.018,.050,.125),smoothstep(-.7,.6,d.y+n1*.4));c+=vec3(.05,.15,.26)*band*n2*1.1+vec3(.20,.08,.27)*band*smoothstep(.45,.95,n1)*n2*1.5+vec3(.34,.20,.10)*band*smoothstep(.62,1.,n2)*.6+vec3(.02,.13,.14)*smoothstep(.55,.95,nz(e+4.,.6))*.5;
 c*=.34;
 // 絵の空：横に2回くりかえして、ひと回り。上と下の端より先は、端の色のまま。uK.w: 絵を出す濃さ
 if(uK.w>0.){float w=(n2-.5)*.012,y=.51-asin(clamp(e.y,-1.,1.))*.477;vec3 t=textureLod(uArt,vec2(atan(e.x,e.z)/3.14159265+w,clamp(y+w,.002,.998)),0.).rgb;t=t*t*(.55+.45*t);c=mix(c,t*.46+vec3(.0015,.004,.014),uK.w);}
 
 ball(d,normalize(vec3(.92,.30,.62)),.20,vec3(.95,.70,.42),vec3(.72,.42,.26),1.,c);ball(d,normalize(vec3(-.95,.12,.42)),.13,vec3(.26,.56,.72),vec3(.14,.34,.62),0.,c);ball(d,normalize(vec3(-.35,.42,-.92)),.17,vec3(.66,.46,.78),vec3(.42,.28,.62),0.,c);ball(d,normalize(vec3(.55,-.16,-.95)),.09,vec3(.86,.42,.34),vec3(.62,.26,.24),0.,c);
 o=vec4(c*uK.z*uK.x,uK.x);}`;
const VP = FRAME + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform vec4 uP;uniform mat4 uM;out vec4 vC;void main(){vec4 q=uM*vec4(uCam.xyz+aP.xyz*60.,1.);gl_Position=q;float s=max(aP.w*uP.x,1.6),k=min(1.,aP.w*uP.x/1.6);gl_PointSize=min(s,uP.y);vC=vec4(aC.rgb*uP.z*k*k,aC.a);if(q.w<.05||dot(aC.rgb,aC.rgb)<1e-7){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;}}`;
const FP = FRAME + UTIL + MASK + `in vec4 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.||kept())discard;float a;if(vC.a>.5){vec2 q=abs(p);a=1.5*pow(max(1.-sqrt(q.x)-sqrt(q.y),0.),.8)+1.3*exp(-r*r*30.)+.22*pow(1.-r,2.);}else a=pow(1.-r,2.)*.55+1.1*exp(-r*r*9.)*(1.-r);vec3 c=vC.rgb*a;o=vec4(1.-exp(-c*1.25),0.);}`;
const ART = new URL('../icons/starsea.webp', import.meta.url).href, CAP = 9000, NC = [1, .86, .52], CC = [.62, .84, 1];

export class OrbShow {
  // o: { W, PLR, ON, snd, q, calm, touch, tip, show, playing }
  constructor(o) {
    Object.assign(this, o); this.O = o.W.orb; const lo = o.q.base === 'low' || o.q.base === 'mini'; this.B = BEASTS.map(b => dots(b, lo ? .6 : 1)); this.d = new Float32Array(CAP * 8); this.n = 0; this.pb = new Prog('星の海', null, FB); this.pp = new Prog('星座', VP, FP);
    this.art = gl.createTexture(); this.ak = 0; gl.bindTexture(gl.TEXTURE_2D, this.art); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); this.vao = gl.createVertexArray(); this.b = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, this.d.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } gl.bindVertexArray(null);
    this.R = rng(5150); { // 空にちらばる星。惑星の上には置かない
      const R = rng(808), P = [[.92, .30, .62, .30], [-.95, .12, .42, .18], [-.35, .42, -.92, .23], [.55, -.16, -.95, .13]].map(p => [norm(p.slice(0, 3)), Math.cos(p[3])]); this.st = []; for (let i = 0; i < (lo ? 700 : 1100); i++) { const y = R.r(-1, 1), a = R() * TAU, h = Math.sqrt(1 - y * y), d = [Math.sin(a) * h, y, Math.cos(a) * h], w = R() ** 7, c = R(); if (P.some(p => dot(d, p[0]) > p[1])) continue; this.st.push([d, .008 + .030 * w, c > .72 ? [1, .84, .60] : c > .4 ? [.72, .84, 1] : [.94, .96, 1], .35 + .75 * w, R() * 50, w > .55]); } }
     this.pt = []; this.k = 0; this.u = -1; this.on = false; this.fr = {}; this.O.taken = (s, h) => (this.O.own && this.seat() === s && h === this.W.sh.orb) || [...this.ON.mates.M.values()].some(m => m.r && m.r[0] === 'orb' && m.r[1] === s && Math.abs(m.r[2] - h) < .02);
    this.O.ride.aim = (k, e) => this.aim(k, e); this.O.ride.letgo = () => { this.f = null; };
  }
  seat() { return this.O.ride.at || 0; }
  // 飛んでいる台を数える。自分の台を先頭に、いま乗り場へ来た人の画面でも、ほかの人の台が見える
  runs(t) { const W = this.W, H = [], put = h => { const u = t + h; if (u > -3 && u < DUR + 1.5 && H.length < FLEET && !H.some(q => Math.abs(q - h) < .02)) H.push(h); }; if (this.O.own) put(W.sh.orb); for (const m of this.ON.mates.M.values()) if (m.r && m.r[0] === 'orb') put(m.r[2]); this.O.H = H; }
  prep(r, cam, pl, dt) {
    const O = this.O, W = this.W, mine = !!(this.PLR.ride && this.PLR.ride.id === 'orb'); O.own = mine ? 1 : 0; const t = r.time; this.runs(t); const D = r.dynLights; if (D) for (const h of O.H) { const u = t + h, y = ring(clamp(u, 0, DUR))[0]; if (u < WAIT || y > 60) continue; D.push({ p: [C[0], y + 1.6, C[1]], r: 9, c: [7, 9, 14].map(v => v * (.35 + .65 * Math.max(veil(u), r.L.lamps))) }, { p: [C[0], y - .5, C[1]], r: 8, c: [4, 7, 13] }); }
    this.k = 0; this.n = 0; if (!mine) { if (this.on) this.stop(); return; } const u = t + W.sh.orb; if (!this.on || Math.abs(this.h0 - W.sh.orb) > .02 && u < T_IN) this.begin(u); this.cam = cam; this.asp = r.W / r.H; this.y = ring(u)[0]; this.k = veil(u); if (this.ready) this.ak = this.k > .02 ? Math.min(1, this.ak + dt * .7) : 1; this.t = t; this.play(u, dt);
  }
  // 空の絵は、はじめて乗ったときに読む。読めるまでと、読めなかったときは、計算で描いた空のまま
  load() {
    if (this.img) return; const im = this.img = new Image(); im.onerror = () => { this.img = null; }; im.onload = () => { if (gl.isContextLost()) return; const T = this.art; gl.bindTexture(gl.TEXTURE_2D, T); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.ready = 1; }; im.src = ART;
  }
  begin(u) { this.load(); this.on = true; this.h0 = this.W.sh.orb; const s = ((Math.round(this.h0 * 1000) % 6) + 6) % 6; this.set = [s, (s + 1) % 6, (s + 3) % 6]; this.done = [null, null, null]; this.r = -1; this.c = 0; this.u = u; this.pt.length = 0; this.said = 0; this.stg = ''; this.f = null; }
  stop() { this.on = false; this.f = null; this.pt.length = 0; this.u = -1; }
  say(k, ...a) { if (this.said & k) return; this.said |= k; this.tip(...a); }
  // 席の正面の向きを基準にした、空の方向。x 右、y 上
  dir(x, y, th = 0) { const a = ang(this.seat()) - th, s = Math.sin(a), c = Math.cos(a), h = y + this.el; const l = 1 / Math.hypot(1, x, h); return [(s - c * x) * l, h * l, (c + s * x) * l]; }
  size() { const f = Math.tan(this.cam.fov / 2), w = f * this.asp * .76, h = f * .56; this.el = this.asp < 1 ? .20 : .12; return Math.min(w, h); }
  px(d) { const c = this.cam, r = norm(cross(c.d, [0, 1, 0])), q = cross(r, c.d), z = dot(d, c.d), f = Math.tan(c.fov / 2); return z < .05 ? null : [(dot(d, r) / z / f / this.asp * .5 + .5) * innerWidth, (.5 - dot(d, q) / z / f * .5) * innerHeight]; }
  get live() { return this.on && this.r >= 0 && !this.done[this.r] && this.v > 1.2 && this.v < LEN; }
  aim(k, e) { if (k === 'up') { this.f = null; return false; } if (!this.live) return false; if (e.pointerType !== 'mouse' && k === 'move' && !this.f) return false; this.f = { x: e.clientX, y: e.clientY, a: this.f && k === 'move' ? [this.f.x, this.f.y] : [e.clientX, e.clientY] }; this.touchd(); return true; }
  // 指が、次の星に届いたか。すばやく動かしても通りすぎないように、動いた道すじで見る
  touchd() { const f = this.f; for (let g = 0; g < 9 && this.live; g++) { const B = BEASTS[this.set[this.r]], s = B.S[this.c]; if (!s) return; const p = this.px(this.dir(s[0] * this.sc, s[1] * this.sc)); if (!p) return; const dx = f.x - f.a[0], dy = f.y - f.a[1], l = dx * dx + dy * dy, q = l ? clamp(((p[0] - f.a[0]) * dx + (p[1] - f.a[1]) * dy) / l) : 0, R = clamp(Math.min(innerWidth, innerHeight) * .072, 26, 46); if (Math.hypot(f.a[0] + dx * q - p[0], f.a[1] + dy * q - p[1]) > R) return; this.link(); } }
  nextPx() { const s = BEASTS[this.set[this.r]].S[this.c]; return this.px(this.dir(s[0] * this.sc, s[1] * this.sc)); }
  link(auto) { const B = BEASTS[this.set[this.r]], s = B.S[this.c]; this.at[this.c] = this.v; this.c++; this.idle = 0; this.snd.scoop(this.c, 0); this.burst(this.dir(s[0] * this.sc, s[1] * this.sc), 9, .10, NC); if (this.c === B.S.length) this.finish(B); else if (!auto && this.c === 1) this.say(2, 'その調子！|つぎに光る星へ', 2600); }
  finish(B) { this.done[this.r] = this.v; this.f = null; this.snd.big(); this.snd.fanfare(); this.show(B.n, ''); const L = this.B[this.set[this.r]]; for (let i = 0; i < 70; i++) { const p = L[Math.floor(this.R() * L.length)]; this.burst(this.dir(p[0] * this.sc, p[1] * this.sc), 1, .16, B.c2); } }
  burst(d, n, v, c) { for (let i = 0; i < n; i++) { const a = this.R() * TAU, w = v * (.3 + this.R()); this.pt.push({ d, x: Math.cos(a) * w, y: Math.sin(a) * w, t: 0, L: .7 + this.R() * .9, c, s: .010 + this.R() * .014 }); } if (this.pt.length > 420) this.pt.splice(0, this.pt.length - 420); }
  put(d, s, c, k, st) { if (this.n >= CAP || k < .004) return; const o = this.n++ * 8, D = this.d; D[o] = d[0]; D[o + 1] = d[1]; D[o + 2] = d[2]; D[o + 3] = s; D[o + 4] = c[0] * k; D[o + 5] = c[1] * k; D[o + 6] = c[2] * k; D[o + 7] = st ? 1 : 0; }
  play(u, dt) {
    const t = this.t, L = this.PLR, st = stage(u); this.sc = this.size(); if (st !== this.stg) { this.stg = st; if (st === 'stars') this.snd.open(); if (st === 'roof') { this.snd.big(); this.tip('丸屋根の上に|出ました。|台が回って、|園をひと回り|見わたせます', 6500); } if (st === 'back') this.f = null; } if (this.u < WAIT && u >= WAIT) this.snd.ship('ready'); this.u = u;
    let r = -1; ROUND.forEach((a, i) => { if (u >= a && u < a + LEN) r = i; }); if (r !== this.r) { this.r = r; this.c = 0; this.at = []; this.idle = 0; this.f = null; } this.v = r < 0 ? 0 : u - ROUND[r];
    if (r >= 0 && !this.done[r]) { // つないでいるあいだは、星座が正面に来るように、目線をもどす
      const e = Math.exp(-dt * 3); L.lookX *= e; L.lookY *= e; if (this.v > 1.2) { this.idle += dt; if (r === 0) this.say(1, this.touch ? '大きく光る星から|順番に、|指でなぞろう' : '大きく光る星から|順番に、|マウスでなぞろう', 5200); const key = L.keys[' ']; if (key && !this.key) this.link(); this.key = key; if (!this.done[r] && (this.v > LAST ? this.idle > .34 : this.idle > HELP)) this.link(1); } }
    if (this.k > .01) for (const q of this.st) this.put(q[0], q[1], q[2], q[3] * (.72 + .28 * Math.sin(t * (1 + q[4] % 2) + q[4])), q[5]); if (this.k > .01) { if (r >= 0) this.constellation(r); for (let i = 0; i < 3; i++) if (this.done[i] && u > ROUND[i] + this.done[i]) this.beast(i, u); this.shoot(t); }
    let j = 0; for (const p of this.pt) { p.t += dt; if (p.t > p.L) continue; const q = p.t / p.L, e = 1 - (1 - q) * (1 - q), a = norm(cross(p.d, [0, 1, 0])), b = cross(a, p.d), x = p.x * e, y = p.y * e - .04 * q * q; this.put(norm([0, 1, 2].map(i => p.d[i] + a[i] * x + b[i] * y)), p.s * (1 - q * .5), p.c, 1.5 * (1 - q), 1); this.pt[j++] = p; } this.pt.length = j;
  }
  // つなぐ星と、つないだ線
  constellation(r) {
    const B = BEASTS[this.set[r]], S = B.S, v = this.v, dn = this.done[r], out = dn ? 1 - smooth(dn + .3, dn + 1.6, v) : 1, s = this.sc; if (out <= 0) return; const D = i => this.dir(S[i][0] * s, S[i][1] * s);
    for (let i = 0; i < S.length; i++) { const a = smooth(.12 * i, .12 * i + .7, v) * out, on = i < this.c, nx = i === this.c && !dn, p = nx ? .5 + .5 * Math.sin(this.t * 5) : 0, f = on ? Math.exp(-3 * (v - this.at[i])) : 0; this.put(D(i), nx ? .095 + .035 * p : on ? .062 + .07 * f : .042, on || nx ? NC : CC, a * (nx ? 1.7 + p : on ? 1.4 : .8), 1); if (nx && v > 1.2) for (let j = 0; j < 20; j++) { const q = j / 20 * TAU + this.t * .7, w = .030 + .010 * p; this.put(this.dir(S[i][0] * s + Math.cos(q) * w, S[i][1] * s + Math.sin(q) * w), .006, NC, a * .9); } }
    for (let i = 1; i < S.length; i++) { const got = i < this.c, a = S[i - 1], b = S[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * s, n = Math.max(3, Math.round(l / (got ? .0045 : .022))), g = got ? smooth(0, .25, v - this.at[i]) : 1; if (!got && i !== this.c) continue; for (let j = 1; j < n; j++) { const q = j / n; if (q > g) break; this.put(this.dir(mix(a[0], b[0], q) * s, mix(a[1], b[1], q) * s), got ? .0075 : .006, got ? NC : CC, out * (got ? .85 : .5)); } } if (this.f && this.c && this.live) { const w = S[this.c - 1], p = this.px(D(this.c - 1)); if (p) { const f = Math.tan(this.cam.fov / 2) * 2 / innerHeight, dx = (this.f.x - p[0]) * f, dy = (p[1] - this.f.y) * f, n = Math.round(Math.hypot(dx, dy) / .008); for (let j = 1; j <= Math.min(n, 160); j++) this.put(this.dir(w[0] * s + dx * j / n, w[1] * s + dy * j / n), .007, NC, .5); } }
  }
  // 光の動物。しばらく正面で動いてから、空をぐるりと走り、しめくくりで、もういちど3びきそろって通る
  beast(i, u) {
    const B = BEASTS[this.set[i]], L = this.B[this.set[i]], T0 = ROUND[i] + this.done[i], v = u - T0, wake = smooth(.5, 1.6, v), o = [0, 0]; let th = 0, sc = this.sc * (1 + .06 * Math.sin(v * 1.3)), up = 0, a = smooth(0, .8, v); const f1 = u - FIN + .6;
    if (f1 > 0) { const w = f1 - i * 1.6; th = -.95 + w * .36; sc = this.sc * .86; up = [.02, .16, -.10][i] * (this.asp < 1 ? 1.2 : .8); a = smooth(0, .8, w) * (1 - smooth(1.0, 1.4, th)); } else { const w = Math.max(0, v - 4.2); th = Math.min(4.6, .035 * w * w + .02 * w); if (th > .3) up = .10 * Math.sin(th * 2); a *= 1 - smooth(3.6, 4.4, th); a *= 1 - smooth(FIN - 1.4, FIN - .6, u); } if (a < .01) return;
    const tw = this.t * 3; for (let j = 0; j < L.length; j++) { const d = L[j]; move(B, d, v, wake, o); const e = d[4], k = d[3] === 2 ? 2.4 : d[3] ? .34 + .5 * Math.max(0, Math.sin(tw * (.5 + e) + e * 40)) ** 4 : .62 + .5 * Math.max(0, Math.sin(tw + e * 50)) ** 6; this.put(this.dir(o[0] * sc, o[1] * sc + up, th), d[3] === 2 ? .040 : d[3] ? .0125 : .0125, d[3] === 1 ? B.c : B.c2, k * a * (d[3] === 2 ? 1.2 : d[3] ? 1.3 : 1.55), d[3] === 2); if (j % 3 === 0 && d[3] < 2) this.put(this.dir(o[0] * sc, o[1] * sc + up, th), .085 * (sc / .34), B.c, .10 * a, 0); }
    if (th && this.R() < .5) { const p = L[Math.floor(this.R() * L.length)]; this.burst(this.dir(p[0] * sc - .1, p[1] * sc + up, th), 1, .05, B.c2); }
  }
  // ときどき流れる星
  shoot(t) { for (let i = 0; i < 3; i++) { const T = 5.3 + i * 1.7, n = Math.floor(t / T), q = t / T - n, h = k => { const s = Math.sin(n * 12.98 + i * 78.2 + k * 37.7) * 43758.5; return s - Math.floor(s); }; if (q > .22) continue; const a = h(1) * TAU, e = .35 + h(2) * .6, w = q / .22; for (let j = 0; j < 22; j++) { const z = w * .55 - j * .011; if (z < 0) continue; this.put(norm([Math.sin(a + z), e - z * .5, Math.cos(a + z)]), .013 * (1 - j / 26), [.8, .92, 1], (1 - j / 22) * Math.sin(w * Math.PI) * .9); } } }
  fwd(r) {
    if (this.k < .002 || !this.pb.done() || !this.pp.done()) return; const g = mix(1, 1.45, 1 - r.L.lamps), c = [C[0], C[1], this.y - .7, this.y + 2.7]; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.pb.use().tex('uZ', r.rt.z).f('uS', 1, 1, 0, 0).tex('uNoise', r.noise).tex('uArt', { t: this.art, target: gl.TEXTURE_2D }).f('uC', ...c).f('uK', this.k, this.t, g, this.ak); tri();
  }
  // 星と光の動物は、画面の仕上げのあとに、そのままの細かさで描く。動いても、にじんで消えない
  late(r) {
    if (this.k < .002 || !this.n || !this.pp.done()) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.d, 0, this.n * 8);
    this.pp.use().m('uM', r.vpn).tex('uZ', r.rt.z).f('uC', C[0], C[1], this.y - .7, this.y + 2.7).f('uS', r.w / r.W, r.h / r.H, 0, 0).f('uP', r.H * .5 / Math.tan(r.cam.fov / 2), r.H * .3, this.k, 0); gl.drawArrays(gl.POINTS, 0, this.n); gl.bindVertexArray(null);
  }
}

// 竜で飛ぶあいだだけ使う、空の造形：光の輪・灯・黒雲・小雲のゴロッコ・雲の上の島・流れる雲。それと、ぶつからないための、真上から見た高さの地図
import { gl, Prog, tex, fbo, bindF } from './gl.js';
import { Scene } from './scene.js';
import { surfaceNet, M } from './mesh.js';
import { smin } from './sdf.js';
import { FRAME, UTIL } from './glsl.js';
import { AREA } from './world.js';
import { PI, TAU, T, S, RX, RY, RZ, chain, cross, mix, clamp, smooth, rng, noise3, fbm3 } from './math.js';

// ============ 造形 ============
const GOLD = [1, .84, .48];
const star5 = (g, r, d, k = .46) => { const P = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = i & 1 ? r * k : r; P.push([Math.sin(a) * q, Math.cos(a) * q, 0]); } for (let i = 0; i < 10; i++) { const p = P[i], q = P[(i + 1) % 10]; g.tri3([0, 0, d], q, p); g.tri3([0, 0, -d], p, q); } };
// もこもこした雲の玉の集まり
const blob = (L, c) => { const f = (x, y, z) => { let d = 9; for (const [p, r] of L) d = smin(d, Math.hypot(x - p[0], y - p[1], z - p[2]) - r, .12); return d; }; const R = Math.max(...L.map(([p, r]) => Math.hypot(...p) + r)) + .1; return surfaceNet(f, [-R, -R, -R], [R, R, R], c); };
function parts(W, lo) {
  const s = lo ? 16 : 24, R = rng(4);
  // 光の輪：金の二重の輪に、八つの星
  W.proto('ring', 5.6, 420, [{ d: 70, op: g => { g.set('glow', [1, .66, .24], 72); const P = r => Array.from({ length: s * 2 }, (_, i) => { const a = i / (s * 2) * TAU; return [Math.sin(a) * r, Math.cos(a) * r, 0]; }); g.tube(P(4.9), .13, 6, true); g.set('glow', [.55, .92, 1], 60); g.tube(P(4.55), .05, 5, true); g.set('glow', [1, .80, .42], 80); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.push(chain(T(Math.sin(a) * 4.9, Math.cos(a) * 4.9, 0), RZ(-a))); star5(g, i % 2 ? .42 : .66, .16); g.pop(); } } }, { op: g => { g.set('glow', [1, .70, .28], 76); g.tube(Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU; return [Math.sin(a) * 4.85, Math.cos(a) * 4.85, 0]; }), .2, 4, true); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.push(T(Math.sin(a) * 4.9, Math.cos(a) * 4.9, 0)); star5(g, .8, .2); g.pop(); } } }]);
  // 灯：大きな金の星
  W.proto('light', 1.8, 700, [{ op: g => { g.set('glow', [1, .80, .36], 88); star5(g, 1.5, .46); g.push(RY(PI / 2)); star5(g, 1.05, .34); g.pop(); } }]);
  // 黒雲：灯を包んでいる
  { const n = 15, L = []; for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.399; L.push([[Math.cos(a) * r * 1.9, y * 1.7, Math.sin(a) * r * 1.9], R.r(.85, 1.3)]); } const m = blob(L, lo ? .42 : .30); W.proto('dark', 3.6, 600, [{ op: g => { g.set('paint', [.17, .16, .30], 4); g.raw(m.pos, m.nrm, m.idx, { c: (x, y, z, n) => { const k = .5 + .5 * n[1]; return [mix(.20, .50, k), mix(.19, .48, k), mix(.34, .72, k)]; } }); } }]); }
  // 小雲のゴロッコ：怒ったまゆと、黄色いいなずまのしっぽ。前は +z
  { const m = blob([[[0, 0, 0], .62], [[.52, -.08, -.05], .44], [[-.52, -.08, -.05], .44], [[.28, .36, -.05], .42], [[-.26, .38, -.05], .40], [[0, .1, -.42], .46], [[.0, -.22, .1], .42]], lo ? .16 : .11); W.proto('gor', 1.35, 420, [{ op: g => { g.set('paint', [.42, .44, .66], 6); g.raw(m.pos, m.nrm, m.idx, { c: (x, y, z, n) => { const k = .5 + .5 * n[1]; return [mix(.27, .60, k), mix(.27, .62, k), mix(.46, .86, k)]; } });
    for (const s of [1, -1]) { g.set('paint', [.97, .97, .95], 30); g.push(chain(T(s * .23, .04, .52), S(1, 1.15, .5))); g.sphere(.17, 10, 7); g.pop(); g.set('paint', [.03, .03, .05], 40); g.push(chain(T(s * .20, .02, .60), S(1, 1.1, .4))); g.sphere(.085, 8, 6); g.pop(); g.set('paint', [.10, .10, .20]); g.push(chain(T(s * .24, .235, .585), RZ(s * .5))); g.box(-.15, -.035, -.03, .15, .035, .03); g.pop(); g.set('paint', [.92, .55, .62]); g.push(chain(T(s * .42, -.12, .42), S(1, .6, .3))); g.sphere(.09, 7, 5); g.pop(); }
    g.set('paint', [.12, .05, .10]); g.push(chain(T(0, -.17, .57), S(1.3, .7, .3))); g.sphere(.10, 8, 6); g.pop();
    g.set('glow', [1, .84, .28], 86); for (const [x, z, k] of [[0, -.1, 1], [.34, -.12, .6], [-.34, -.12, .6]]) { const P = [[0, 0], [.13, -.30], [.02, -.28], [.10, -.62], [-.10, -.24], [.0, -.26], [-.10, 0]].map(([a, b]) => [x + a * k, -.42 + b * k, z]); for (const q of [1, -1]) for (const [a, b, c] of [[0, 1, 5], [0, 5, 6], [1, 2, 5], [2, 3, 4], [2, 4, 5]]) q > 0 ? g.tri3(P[a], P[b], P[c]) : g.tri3(P[a], P[c], P[b]); } } }]); }
  // かみなりの玉（ナルカミの弱み）と、飛んでくる玉
  W.proto('pearl', 1.5, 700, [{ op: g => { g.set('glow', [1, .80, .26], 92); g.sphere(1, lo ? 12 : 16, lo ? 8 : 11); g.set('brass', GOLD); for (let i = 0; i < 3; i++) { g.push(chain(RY(i * PI / 3), RX(PI / 2))); g.tube(Array.from({ length: 20 }, (_, k) => { const a = k / 20 * TAU; return [Math.sin(a) * 1.12, 0, Math.cos(a) * 1.12]; }), .07, 5, true); g.pop(); } } }]);
  W.proto('spark', .9, 420, [{ op: g => { g.set('glow', [.78, .72, 1], 96); g.sphere(.55, 10, 7); g.set('glow', [1, .9, .5], 90); for (let i = 0; i < 3; i++) { g.push(chain(RY(i * 2.1), RX(i * 1.3))); star5(g, .95, .1, .3); g.pop(); } } }]);
}
// 雲の上の島。まん中に星見の台、まわりに桜の木、ふちから雲へ落ちる滝
export const ISLES = [[66, 131, -92, 1, 0], [28, 146, -128, .5, 1.3], [104, 148, -64, .42, 3.4], [22, 126, -58, .36, 5]];
function isle(W, lo) {
  const f = (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), R = 13 + 1.6 * Math.sin(a * 3 + 1) + 1.1 * Math.sin(a * 5), k = clamp(-y / 15), w = R * Math.pow(1 - k, .62) + 1.5 * (fbm3(x * .22, y * .28, z * .22, 3) - .5) * (.5 + k * 3); const side = (r - w) * .72, top = y - .35 * Math.cos(r * .24) - .5 * (noise3(x * .2 + 4, 1, z * .2) - .5); return Math.max(side, top, -15 - y); }; const m = surfaceNet(f, [-17, -16, -17], [17, 1.6, 17], lo ? .82 : .58), tree = (g, x, z, h, r, R) => { g.set('bark', [.62, .46, .40]); g.tube([[x, -.2, z], [x + .15, h * .5, z], [x, h, z + .1]], t => .30 * (1 - t * .5), 6); };
  W.proto('isle', 18, 900, [{ op: g => { const R = rng(9); g.set('rock', [1, .95, .93]); g.raw(m.pos, m.nrm, m.idx, { c: (x, y, z, n) => { const top = n[1] > .62 && y > -1.5; g.mat = top ? M.grass : M.rock; return top ? [.86, 1.08, .72] : [1.02, .93, .92]; } }); const h = (x, z) => .35 * Math.cos(Math.hypot(x, z) * .24) + .5 * (noise3(x * .2 + 4, 1, z * .2) - .5);
    // 星見の台：八方の星の床と、三日月のかざり
    g.set('marble', [.97, .95, .92]); g.at(0, h(0, 0) - .15, 0, 0, () => { g.lathe([[4.4, 0], [4.4, .28], [3.9, .30], [3.9, .52], [0, .52]], 28); g.set('brass', GOLD); g.push(chain(T(0, .54, 0), RX(-PI / 2))); for (let i = 0; i < 8; i++) { g.push(RZ(i * PI / 4)); const l = i % 2 ? 1.9 : 3.3; g.tri3([0, 0, .03], [-.28, .55, 0], [0, l, 0]); g.tri3([0, 0, .03], [0, l, 0], [.28, .55, 0]); g.pop(); } g.pop(); });
    for (const a of [0, 1, 2, 3]) { const x = Math.sin(a * PI / 2 + PI / 4) * 4.9, z = Math.cos(a * PI / 2 + PI / 4) * 4.9, y = h(x, z); g.set('marble', [.97, .95, .92]); g.at(x, y - .3, z, 0, () => { g.lathe([[.5, 0], [.5, .3], [.3, .45], [.24, 2.6], [.4, 2.8], [.4, 3.0], [0, 3.0]], 12); g.set('glow', [1, .84, .5], 70); g.push(T(0, 3.55, 0)); star5(g, .5, .18); g.pop(); }); }
    // 桜
    for (let i = 0; i < (lo ? 7 : 10); i++) { const a = i * 2.4 + .5, r = 7.4 + (i * 1.7) % 3.6, x = Math.sin(a) * r, z = Math.cos(a) * r, y = h(x, z), k = R.r(.8, 1.25); g.push(T(0, y, 0)); tree(g, x, z, 2.2 * k); const b = blob([[[0, 0, 0], 1.2], [[.9, -.2, .3], .85], [[-.8, -.1, -.4], .9], [[.1, .7, -.2], .9], [[-.2, -.1, .9], .8]], lo ? .5 : .36); g.push(chain(T(x, 2.9 * k, z), S(k), RY(i))); g.set('paint', [1, .74, .84], 3); g.raw(b.pos, b.nrm, b.idx, { c: (x, y, z, n) => { const q = .5 + .5 * n[1]; return [mix(.95, 1, q), mix(.62, .88, q), mix(.76, .94, q)]; } }); g.pop(); g.pop(); }
    g.set('glow', [1, .85, .5], 60); for (let i = 0; i < 26; i++) { const a = R.r(0, TAU), r = R.r(5.5, 12), x = Math.sin(a) * r, z = Math.cos(a) * r; g.push(T(x, h(x, z) + .16, z)); g.sphere(.09, 5, 4); g.pop(); } } }]);
}
export function* buildSky(q, park) {
  const lo = q.base === 'low' || q.base === 'mini', W = new Scene({ nodet: 1, vcap: lo ? 4.2e4 : 7.5e4, icap: lo ? 1.9e5 : 3.4e5 }); W.q = q; W.dyn = []; W.jets = []; W.seats = []; W.ground = { isWater: () => false }; parts(W, lo); yield .5; isle(W, lo); yield .9; const sc = W.finish(), p = park.sc; for (const k of ['signTex', 'leafTex', 'gA', 'gB', 'gM', 'gId']) sc[k] = p[k]; sc.center = [0, 0, 0]; W.sc = sc; return W;
}

// ============ 物の置き場 ============ 毎コマ put した物だけが描かれる
export class Props {
  constructor(R, W, ids) { this.R = R; this.W = W; this.vao = R.mkVao(W.sc); this.on = new Map(); this.pool = {}; this.ids = ids; this.fr = 0; }
  begin() { this.fr++; }
  put(k, name, m, c, id = 0) { let e = this.on.get(k); if (!e || e.name !== name) { if (e) this.off(e); const P = this.W.pm[name]; let v = (this.pool[name] = this.pool[name] || []).pop(); if (!v) { const d = new Float32Array(16), it = { d, x: 1e6, y: 0, z: 0, r: P.r }; P.dynamic = true; P.cells = null; P.inst.push(it); v = { d, it, R: P.r }; } v.id = id && this.ids.length ? this.ids.pop() : 0; v.pm = null; e = { name, v }; this.on.set(k, e); } e.f = this.fr; const { d, it } = e.v; d[0] = m[0]; d[1] = m[4]; d[2] = m[8]; d[3] = m[12]; d[4] = m[1]; d[5] = m[5]; d[6] = m[9]; d[7] = m[13]; d[8] = m[2]; d[9] = m[6]; d[10] = m[10]; d[11] = m[14]; d[12] = c ? c[0] : 1; d[13] = c ? c[1] : 1; d[14] = c ? c[2] : 1; d[15] = e.v.id; it.x = m[12]; it.y = m[13]; it.z = m[14]; it.r = e.v.R * Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])); if (e.v.id) this.R.motion(e.v.id, m, e.v.pm || m); e.v.pm = m; }
  off(e) { e.v.it.x = 1e6; if (e.v.id) this.ids.push(e.v.id); e.v.id = 0; this.pool[e.name].push(e.v); }
  end() { for (const [k, e] of this.on) if (e.f !== this.fr) { this.off(e); this.on.delete(k); } }
  // 園の描画に割りこんで、同じ絵づくりで描く
  gbuf(r, vp) { if (!this.on.size) return; const sc = r.sc; r.sc = this.W.sc; const L = r.list({ pl: r.planes(r.vpn), eye: r.cam.p, dk: 1 / Math.max(.5, r.q.det) }); r.sc = sc; r.flushInst(); if (!L.iop.length) return; gl.bindVertexArray(this.vao); r.matUni(r.P.stat.use().m('uMVP', vp)); r.drawI(L.iop); }
  free() { for (const [k, e] of this.on) this.off(e); this.on.clear(); gl.deleteVertexArray(this.vao); const s = this.W.sc; gl.deleteBuffer(s.vb); gl.deleteBuffer(s.eb); }
}

// ============ 雲 ============ やわらかい板を重ねて描く。奥から順に並べる
const VC = FRAME + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform mat4 uMVP;uniform vec3 uR,uU;out vec2 vQ;out vec4 vC;out vec3 vP;flat out vec2 vR;
void main(){vec2 c=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;float r=aP.w;vec3 p=aP.xyz+(uR*c.x*1.25+uU*c.y)*r;vP=p;vQ=c;vC=aQ;vR=vec2(r,aQ.w);gl_Position=uMVP*vec4(p,1.);}`;
const FC = FRAME + UTIL + `in vec2 vQ;in vec4 vC;in vec3 vP;flat in vec2 vR;uniform sampler2D uZ,uNoise;uniform vec3 uR,uU,uLit,uAmb,uLow;uniform vec4 uK;out vec4 o;
void main(){float q=dot(vQ,vQ);if(q>1.)discard;vec2 s=vQ*.23+vec2(vC.x*.37,vC.x*.71);float n=texture(uNoise,s+vec2(uCam.w*.004,0.)).r*.6+texture(uNoise,s*2.7+vec2(0.,uCam.w*.007)).g*.4;float a=smoothstep(1.,.12,q+(n-.5)*1.25);if(a<.004)discard;
vec3 nn=normalize(uR*vQ.x+uU*(vQ.y+.25*(n-.5))+cross(uR,uU)*sqrt(max(1.-q,0.))*.8);float d=sat(dot(nn,uSun.xyz)*.55+.45),up=sat(nn.y*.5+.5);vec3 c=mix(uLow,uAmb,up)+uLit*d*(.55+.45*n);float vd=length(vP-uCam.xyz);
float z=texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r;vec4 h=uIVP*vec4(gl_FragCoord.xy*uRes.zw*2.-1.,z*2.-1.,1.);float sd=length(h.xyz/h.w-uCam.xyz);a*=sat((sd-vd)/(vR.x*.35))*smoothstep(2.,14.,vd)*vC.y*uK.x;vec3 V=(vP-uCam.xyz)/vd;c+=uLit*pow(sat(dot(V,uSun.xyz)),6.)*(1.-a)*.8;c=mix(c,uAmb*.9+uLit*.12,sat(vd*uK.y));o=vec4(c*a,a);}`;
export class Clouds {
  constructor(q) { this.q = q; this.p = new Prog('竜の雲', VC, FC); const n = this.n = q.base === 'mini' ? 90 : q.base === 'low' ? 150 : q.base === 'mid' ? 210 : 300, R = rng(63), L = this.L = []; const add1 = (c, r, k, w = 1) => { for (let i = 0; i < k; i++) { const a = R.r(0, TAU), d = Math.sqrt(R()) * r; L.push({ p: [c[0] + Math.sin(a) * d * 1.5, c[1] + R.r(-.16, .22) * r, c[2] + Math.cos(a) * d], r: R.r(.42, .8) * r, s: R.r(0, 20), a: w }); } }; for (const [x, y, z, k] of ISLES) add1([x, y - 9 * k, z], 24 * k + 6, Math.round(n * .10 * (.4 + k))); const ring = Math.round(n * .55 / 8); for (let i = 0; i < ring; i++) { const a = i / ring * TAU + R.r(-.2, .2), d = R.r(60, 190), y = R.r(94, 118); add1([Math.sin(a) * d * 1.05, y, 10 + Math.cos(a) * d], R.r(13, 24), 8); } add1([0, 116, -76], 36, 16, -1); while (L.length < n + 16) { const a = R.r(0, TAU), d = R.r(185, 235); add1([Math.sin(a) * d, R.r(52, 84), 10 + Math.cos(a) * d], R.r(9, 15), 5, .85); } this.N = L.length; this.D = new Float32Array(this.N * 8); this.o = L.map((_, i) => i); this.k = 1; this.dark = 0; this.v = gl.createVertexArray(); this.b = gl.createBuffer(); gl.bindVertexArray(this.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, this.D.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); }
  fwd(r, vp) {
    if (this.k < .02 || !this.p.done()) return; const e = r.cam.p, L = this.L, D = this.D, V = r.Vm, f = [-V[2], -V[6], -V[10]], pl = r.planes(r.vpn); let n = 0; for (const c of L) { const x = c.p[0] - e[0], y = c.p[1] - e[1], z = c.p[2] - e[2]; c.d = x * f[0] + y * f[1] + z * f[2]; c.v = c.d > -c.r; if (c.v) for (let i = 0; i < 4; i++) { const p = pl[i]; if (p[0] * c.p[0] + p[1] * c.p[1] + p[2] * c.p[2] + p[3] < -c.r * 1.3) { c.v = 0; break; } } } this.o.sort((a, b) => L[b].d - L[a].d); for (const i of this.o) { const c = L[i]; if (!c.v) continue; const o = n++ * 8; D[o] = c.p[0]; D[o + 1] = c.p[1]; D[o + 2] = c.p[2]; D[o + 3] = c.r; D[o + 4] = c.s; D[o + 5] = c.a < 0 ? this.dark : c.a; D[o + 6] = D[o + 7] = 0; } if (!n) return;
    const K = r.L, s = K.color, F = K.fogC, g = 1 - .6 * this.dark, l = Math.max(...s, .001), dk = smooth(9, .4, l), lit = s.map((v, i) => (v * mix(.27, .055, dk) + [.17, .065, .07][i] * dk) * g), amb = F.map((v, i) => (v * mix(3.4, .55, dk) + mix(.12, [.15, .09, .22][i], dk)) * g), low = F.map((v, i) => (v * mix(2.5, .32, dk) + mix(.06, [.085, .05, .17][i], dk)) * g); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.subarray(0, n * 8)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.p.use().m('uMVP', vp).tex('uZ', r.rt.z).tex('uNoise', r.noise).f('uR', V[0], V[4], V[8]).f('uU', V[1], V[5], V[9]).f('uLit', ...lit).f('uAmb', ...amb).f('uLow', ...low).f('uK', .92 * this.k, .0011, 0, 0); gl.bindVertexArray(this.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  // 点 p が、雲の中にどれくらい入っているか
  inside(p) { let k = 0; for (const c of this.L) { if (c.a < 0) continue; const d = Math.hypot(p[0] - c.p[0], p[1] - c.p[1], p[2] - c.p[2]); if (d < c.r) k = Math.max(k, 1 - d / c.r); } return k; }
  free() { gl.deleteVertexArray(this.v); gl.deleteBuffer(this.b); gl.deleteProgram(this.p.p); gl.deleteShader(this.p.vs); gl.deleteShader(this.p.fs); }
}

// ============ 高さの地図 ============ 園を真上から写して、1m ごとの高さを読み取る
const VH = `layout(location=0) in vec3 aP;layout(location=6) in vec4 aI0;layout(location=7) in vec4 aI1;layout(location=8) in vec4 aI2;uniform vec4 uA;out float vH;void main(){vec4 p=vec4(aP,1.);vec3 q=vec3(dot(aI0,p),dot(aI1,p),dot(aI2,p));vH=q.y;gl_Position=vec4((q.x-uA.x)*uA.z*2.-1.,(q.z-uA.y)*uA.w*2.-1.,1.-(q.y+10.)/80.,1.);}`;
const FH = `in float vH;out vec4 o;void main(){float h=clamp((vH+10.)/160.,0.,1.)*255.;o=vec4(floor(h)/255.,fract(h),0.,1.);}`;
export class Heights {
  constructor(R) {
    const w = this.w = Math.round(AREA.w), d = this.d = Math.round(AREA.d), t = tex({ w, h: d, fmt: 'rgba8', linear: false }), z = tex({ w, h: d, fmt: 'd24' }), F = fbo([t], z), P = new Prog('高さ', VH, FH), far = Array.from({ length: 6 }, () => [0, 0, 0, 1e9]); R.rew(); const L = R.list({ pl: far, eye: [0, 40, 20], dk: 99, minlod: 2, nodetail: 1, minr: 1.3 }); R.flushInst(); bindF(F); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(R.vao); P.use().f('uA', AREA.x0, AREA.z0, 1 / AREA.w, 1 / AREA.d); for (const k of ['op', 'ground', 'leaf', 'glass']) R.drawS(L[k]); for (const k of ['iop', 'ileaf', 'iglass']) R.drawI(L[k]);
    const B = new Uint8Array(w * d * 4); gl.readPixels(0, 0, w, d, gl.RGBA, gl.UNSIGNED_BYTE, B); const H = this.H = new Float32Array(w * d); for (let i = 0; i < w * d; i++) H[i] = (B[i * 4] + B[i * 4 + 1] / 255) / 255 * 160 - 10; bindF(null, R.W, R.H); F.free(); gl.deleteTexture(t.t); gl.deleteTexture(z.t); gl.deleteProgram(P.p); gl.deleteShader(P.vs); gl.deleteShader(P.fs);
    // まわり 4m のいちばん高い所（つばさのぶんの余裕）
    const mx = (A, r) => { const X = new Float32Array(w * d), O = new Float32Array(w * d); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { let m = -99; for (let k = Math.max(0, i - r); k <= Math.min(w - 1, i + r); k++) m = Math.max(m, A[j * w + k]); X[j * w + i] = m; } for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) { let m = -99; for (let k = Math.max(0, j - r); k <= Math.min(d - 1, j + r); k++) m = Math.max(m, X[k * w + i]); O[j * w + i] = m; } return O; }; this.M = mx(H, 4); this.N = mx(H, 1);
  }
  get(A, x, z) { const u = clamp(x - AREA.x0 - .5, 0, this.w - 1.001), v = clamp(z - AREA.z0 - .5, 0, this.d - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * this.w + i; return mix(mix(A[o], A[o + 1], f), mix(A[o + this.w], A[o + this.w + 1], f), g); }
  // すぐ下の高さ・つばさのぶんまで見た高さ
  at(x, z) { return this.get(this.N, x, z); }
  wide(x, z) { return this.get(this.M, x, z); }
}

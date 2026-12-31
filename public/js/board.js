// 園の電光掲示板。星すくい潜水艇と星竜の止まり木の前では、きょうの上位5人を、天文台のドームでは、星船の上位チームと乗組員の募集を、LED の点の集まりとして映す。
// 門と枠は園の造形に入れ、光る面だけを別に描く。中身が変わったときだけ、小さな絵（1画素＝LED 1つ）を描き直す
import { gl, Prog, tex, mipmap } from './gl.js';
import { FRAME, UTIL } from './glsl.js';
import { star, finial } from './arch.js';
import { signQ } from './signs.js';
import { T, RY, chain } from './math.js';
const LW = 352, LH = 138, ROW = 24, STEP = 18, TICK = 118, TW = 1024, TH = 256, TY = 144; // LED の数、1位の行の始まり、行の間隔、流れる文字の行、下絵の大きさ、下絵の中で流れる文字を置く所
const NAVY = [.13, .2, .36], GOLD = [1, .92, .72], PITCH = .018, ID = [131, 135, 137, 130]; // ID: 動きを表す番号の空き（乗り物は下から、人は255から140まで）。掲示板の種類ごと：0 星すくいの順位・1 星船の上位チーム・2 乗組員の募集・3 竜乗りの順位

// ============ 造形 ============
// 光る面を1枚置く（いまの座標で、中心 x,y、+z 向き）。t: 掲示板の種類
export function ledFace(W, x, y, z, w, back = 1, t = 0) { const h = w * LH / LW, a = x - w / 2 * back, b = x + w / 2 * back; (W.led = W.led || []).push({ t, P: [W.world(a, y - h / 2, z), W.world(b, y - h / 2, z), W.world(b, y + h / 2, z), W.world(a, y + h / 2, z)] }); }
// 桟橋へ向かう道をまたぐ門
export function rankGate(W, x, z, ry) {
  const g = W.g, w = LW * PITCH, h = LH * PITCH, y0 = 2.8, yc = y0 + h / 2, X = w / 2 + .15, D = .17, px = 2.75, top = y0 + h + .1; W.use('rankgate', 90); g.push(chain(T(x, 0, z), RY(ry)));
  for (const s of [-1, 1]) { g.set('lime', [.95, .92, .86]); g.at(s * px, 0, 0, 0, () => { g.bbox(-.36, 0, -.36, .36, .46, .36, .05); g.set('paint', NAVY); g.lathe([[.24, .46], [.24, .56], [.15, .68], [.125, .8], [.125, 6.1]], 14); g.set('brass', GOLD); for (const y of [.7, 1.5, 2.6]) g.lathe([[.13, y - .05], [.19, y], [.13, y + .05]], 14); finial(g, 6.12, .5); }); W.round(s * px, 0, .34, 0, 3);
    g.set('brass', GOLD); g.tube([[s * (px - .1), 1.75, 0], [s * (px - .22), 2.3, 0], [s * (px - .62), 2.66, 0]], .045, 6); g.tube([[s * (px + .1), 2.1, 0], [s * (px + .3), 2.44, 0], [s * (px + .5), 2.68, 0]], .035, 6); }
  g.set('paint', NAVY); g.bbox(-X, y0 - .1, -D, X, top, D, .05); g.set('paint', [.02, .025, .03]); for (const s of [-1, 1]) g.box(-w / 2 - .02, y0 - .02, Math.min(s * D, s * (D + .012)), w / 2 + .02, y0 + h + .02, Math.max(s * D, s * (D + .012)));
  g.set('brass', GOLD); for (const s of [-1, 1]) { const q = s * (D + .03), a = w / 2 + .05, b = y0 - .05, c = y0 + h + .05; g.tube([[-a, b, q], [a, b, q], [a, c, q], [-a, c, q]], .035, 6, true); }
  // 名前の看板と星の飾り
  g.set('paint', NAVY); g.bbox(-2.06, top + .06, -.09, 2.06, top + .84, .09, .04); signQ(g, W.signs, 'r1', 0, top + .45, .1, 3.94, .69, 90, true); g.set('brass', GOLD); g.tube([[-2.06, top + .87, 0], [2.06, top + .87, 0]], .04, 6); g.at(0, top + 1.36, 0, 0, () => star(g, .58, .16, 8)); for (const s of [-1, 1]) g.at(s * 2.35, top + .42, 0, 0, () => star(g, .26, .08, 8));
  for (const s of [-1, 1]) { ledFace(W, 0, yc, s * (D + .03), w, s); W.light(0, 2.3, s * .9, 7, [6, 4.3, 2.1]); } W.bulbs([[-X, top + .06, 0], [X, top + .06, 0]], .27, .14, [1, .82, .5], 2, .6); W.solid(-X, -.24, X, .24, 2.62, top + .9); // 高い所だけの当たり。視点がめりこまないように
  g.pop();
}
// 小さい表示。額だけのもの（壁かけ）と、2本の杭で水の上に立つもの（桟橋の角）
function frame(g, X, y0, y1, d) { g.set('paint', NAVY); g.bbox(-X, y0, -d, X, y1, 0, .03); g.set('brass', GOLD); const q = .012, e = .02; g.tube([[-X + e, y0 + e, q], [X - e, y0 + e, q], [X - e, y1 - e, q], [-X + e, y1 - e, q]], .022, 5, true); }
export function rankWall(W, x, y, z, w) { const h = w * LH / LW; W.g.push(T(x, y, z)); frame(W.g, w / 2 + .06, -h / 2 - .06, h / 2 + .06, .1); ledFace(W, 0, 0, .015, w); W.light(0, -1, .9, 3.6, [2.4, 1.7, .9], { day: 1 }); W.g.pop(); }
export function rankPier(W, w) {
  const g = W.g, h = w * LH / LW, y0 = 1.72, y1 = y0 + h + .12, X = w / 2 + .06; for (const s of [-1, 1]) g.at(s * (X - .3), 0, -.2, 0, () => { g.set('timber', [.42, .3, .22]); g.lathe([[.15, -3], [.15, .4], [.11, .46], [.11, y1 + .1], [0, y1 + .16]], 9); g.set('brass', GOLD); g.lathe([[.12, 1.5], [.16, 1.55], [.12, 1.6]], 9); });
  frame(g, X, y0, y1, .12); g.at(0, y1 + .3, -.06, 0, () => star(g, .34, .1, 8)); ledFace(W, 0, (y0 + y1) / 2, .015, w); W.light(0, .7, 1.4, 5, [4.6, 3.2, 1.6]);
}

// ============ 光る面 ============
const VS = FRAME + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;uniform mat4 uMVP;out vec2 vU;out vec3 vN;out vec3 vP;flat out float vI;void main(){vI=float(gl_VertexID/6);vU=aU;vN=aN;vP=aP;gl_Position=uMVP*vec4(aP,1.);}`;
// uK: 明るさ, 書きかえてからの秒数, またたかせる行（なければ負）, 流れる文字の長さ。uGo: 流れた量（LED いくつ分か）
const LED = `in vec2 vU;in vec3 vN;in vec3 vP;flat in float vI;uniform sampler2D uL;uniform vec4 uK;uniform float uGo,uId;
const vec2 SZ=vec2(${LW}.,${LH}.),TS=vec2(${TW}.,${TH}.);
vec2 src(vec2 g,float go){return g.y>=${TICK}.?vec2(mod(g.x+go,uK.w),g.y+${TY - TICK}.):g;}
float act(vec2 c){float a=1.,r=floor((c.y-${ROW}.)/${STEP}.);if(uK.y<7.&&r==uK.z&&c.y<${TICK}.)a*=.3+.9*step(.42,fract(uK.y*1.9));if(c.y<${TICK}.&&c.x>uK.y*460.)a=0.;return a;}
vec4 led(){vec2 g=vU*SZ,c=min(floor(g),SZ-1.),f=g-c-.5,dx=dFdx(g),dy=dFdy(g);float s=max(length(dx),length(dy)),go=uGo;vec3 n=texelFetch(uL,ivec2(src(c,go)),0).rgb,a=textureGrad(uL,src(g,go)/TS,dx/TS,dy/TS).rgb;float m=smoothstep(.47+s*.5,.33-s*.3,length(f)),k=smoothstep(.4,1.,s);
 float w=max(a.r,max(a.g,a.b));vec3 h=a/max(w,1e-3),e=mix(n*n*m*2.,h*h*pow(w,1.15)*1.15,k)*act(c);float edge=step(abs(c.x-uK.y*460.),3.)*step(c.y,${TICK}.);e+=vec3(.9,.7,.3)*edge*m;return vec4(e,mix(.007,.024,m*(1.-k)));}
`;
const FS = FRAME + UTIL + `layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;` + LED + `void main(){vec4 q=led();float i=max(q.r,max(q.g,q.b));vec3 a=mix(vec3(q.a),q.rgb/max(i,1e-3),clamp(i*1.6,0.,1.));g0=vec4(sqrt(clamp(a,0.,1.)),1.);g1=vec4(octE(normalize(vN)),.72,0.);g2=vec4(0.,encE(i*uK.x),0.,vU.y*SZ.y<${TICK}.?0.:(uId+vI)/255.);}`;
const FR = FRAME + UTIL + `out vec4 o;` + LED + `void main(){if(vP.y<-1.)discard;vec4 q=led();o=vec4(q.rgb*uK.x+q.a*.2,1.);}`;

const num = n => Math.round(n).toLocaleString('ja-JP'), GO = '"Zen Kaku Gothic New","Hiragino Sans","Noto Sans CJK JP",sans-serif', RANKC = ['#ffc828', '#dfeaff', '#ff9a52', '#7fdcff', '#7fdcff'];
let ART = null; // 顔の絵は、掲示板どうしで分け合う
export class Board {
  // k: 掲示板の種類
  constructor(W, k = 0) {
    this.kind = k; const F = (W.led || []).filter(f => f.t === k), V = []; this.n = F.length * 6; this.go = 0; this.ax = F.map(({ P }) => P[1].map((v, i) => (v - P[0][i]) / LW)); /* LED 1つ分の右向き */ for (const { P } of F) { const e = P[1].map((v, i) => v - P[0][i]), f = P[3].map((v, i) => v - P[0][i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], U = [[0, 1], [1, 1], [1, 0], [0, 0]]; for (const i of [0, 1, 2, 0, 2, 3]) V.push(...P[i], ...n, ...U[i]); }
    this.v = gl.createVertexArray(); const b = gl.createBuffer(); gl.bindVertexArray(this.v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); }); gl.bindVertexArray(null);
    this.pg = new Prog('led', VS, FS); this.pr = new Prog('ledr', VS, FR); this.cv = document.createElement('canvas'); this.cv.width = TW; this.cv.height = TH; this.c = this.cv.getContext('2d'); this.t = tex({ w: TW, h: TH, mips: true, aniso: 8 }); this.key = ''; this.at = 1e9; this.row = -1; this.len = TW; this.wt = 9; this.old = null;
    this.img = ART = ART || new Image(); const seen = () => { this.ok = 1; if (this.last) this.paint(this.last); }; if (ART.complete && ART.naturalWidth) this.ok = 1; else ART.addEventListener('load', seen, { once: true }); if (!ART.src) ART.src = new URL('../cast/faces.webp', import.meta.url).href;
  }
  // get: いま映す内容を返す関数。{ park, solo, day, list: [{ k, n, p, me }] }
  update(dt, get) {
    this.at += dt; this.wt += dt; if (this.wt < .4 || !this.n) return; this.wt = 0; const v = get(), key = JSON.stringify(v); if (key === this.key) return; const L = this.old, same = L && L.park === v.park && L.day === v.day && this.kind !== 2; this.key = key; this.old = v; this.last = v;
    this.row = same ? v.list.findIndex(q => !L.list.some(o => o.n === q.n && o.p === q.p)) : -1; this.at = 0; this.paint(v); // 新しく入った人の行を、しばらくまたたかせる
    if (document.fonts && document.fonts.load) { const s = (this.kind === 2 ? v.l.map(q => q[1]).join('') : this.kind === 1 ? v.list.map(q => q.m.map(m => m[1]).join('')).join('') : v.list.map(q => q.n).join('')) + (v.park || '') + this.words(v) + '本日のランキング竜乗り上位チームほか人やさしいふつうむずかしい自分の記録点月日星船オーロラ号乗組員募集中飛行空席操縦前砲左右盾修理'; document.fonts.load('700 16px "Zen Kaku Gothic New"', s).then(f => { if (f.length && this.key === key && gl) this.paint(v); }, () => { }); }
  }
  words(v) {
    if (this.kind === 2) return v.l.length ? v.st === 'c' ? '★　まもなく出発します　★　乗組員は、席へ移ります　' : `★　${v.l.length < 6 ? `あと${6 - v.l.length}人　★　そろわなくても、CPUの仲間が手伝います` : '6人そろいました'}　★　受付で「乗組員に加わる」を押してください　` : `★　${v.f ? 'いま、星船が飛んでいます。途中からでも乗れます' : '乗組員を待っています'}　★　受付で「乗組員に加わる」を押すと、ここに名前が出ます　★　1人でも、CPUの仲間と飛べます　`;
    if (this.kind === 1) { const a = v.list[0], n = a && a.m[0][1]; return (a ? `★　いまの1位は ${n || 'ひみつのチーム'}${n && !v.solo ? 'さん' : ''}${a.n > 1 ? `と仲間たち（${a.n}人）` : ''} ${num(a.p)}点　` : '★　きょうの記録は、まだありません　') + '★　力を合わせて、星くいから星を取り返そう　★　順位は、毎日 0時に新しくなります　'; }
    const a = v.list[0], s = v.solo ? 'きょう、この端末で「ひとりで歩く」を選んで遊んだ記録です' : this.kind === 3 ? '北斗の七つの灯を取り返して、上位5人をめざそう' : '海に落ちた星をすくって、上位5人をめざそう'; return (a ? `★　いまの1位は ${a.n}${v.solo || a.n[0] === '（' ? ' ' : 'さん '}${num(a.p)}点　★　${s}　` : `★　きょうの記録は、まだありません　★　${v.solo ? s : '最初の1位になろう'}　`) + '★　順位は、毎日 0時に新しくなります　';
  }
  txt(s, x, y, col, px = 16, al = 'left', max) { const c = this.c; c.font = `700 ${px}px ${GO}`; c.textAlign = al; c.fillStyle = col; c.fillText(s, x, y, max); return Math.min(max || 1e9, c.measureText(s).width); }
  // 丸い顔。x y: まん中、d: 直径
  head(k, x, y, d) { const c = this.c, id = k ? 'mpsa'.indexOf(k[0]) * 16 + +k.slice(1) - 1 : -1; c.save(); c.beginPath(); c.arc(x, y, d / 2, 0, 7); c.fillStyle = '#8a8470'; c.fill(); if (id >= 0 && this.ok) { c.clip(); c.drawImage(this.img, id % 8 * 112 + 6, Math.floor(id / 8) * 112 + 6, 100, 100, x - d / 2, y - d / 2, d, d); } c.restore(); }
  paint(v) {
    const c = this.c; c.fillStyle = '#000'; c.fillRect(0, 0, TW, TH); c.textBaseline = 'middle'; [this.stars, this.teams, this.wanted, this.stars][this.kind].call(this, v, c);
    const s = this.words(v); c.font = `700 15px ${GO}`; const w = Math.min(TW - 2, c.measureText(s).width); this.txt(s, 0, TY + 9.5, '#ff6a3c', 15, 'left', TW - 2); this.len = Math.max(LW, Math.ceil(w));
    if (!gl) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.cv); mipmap(this.t);
  }
  // 見出しと、行の頭の番号。中身のない行は、点線だけにする
  top(v, c, t) { const d = new Date(v.day * 864e5), md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; const w = this.txt(`${v.park}　${md}`, LW - 4, 12.5, '#ff8a5a', 13, 'right', 176); this.txt(t, 4, 12, '#ffb020', 17, 'left', LW - 16 - w); c.fillStyle = '#7a4a10'; c.fillRect(2, 22, LW - 4, 1); }
  rank(i, q, c) { const y = ROW + i * STEP, m = y + STEP / 2; c.fillStyle = q ? RANKC[i] : '#33414a'; c.beginPath(); c.roundRect ? c.roundRect(3, y + 1, 16, 16, 3) : c.rect(3, y + 1, 16, 16); c.fill(); this.txt(i + 1, 11, m + .5, '#000', 14, 'center'); if (!q) { c.fillStyle = '#33414a'; for (let x = 28; x < 230; x += 9) c.fillRect(x, m, 5, 1); c.fillRect(300, m, 32, 1); } return m; }
  // 点数を右に書き、使った幅を返す
  pts(p, m, c) { const w = this.txt('点', LW - 3, m + 1, '#5fd98a', 12, 'right'); this.txt(num(p), LW - 5 - w, m + .5, '#8bffae', 16, 'right'); c.font = `700 16px ${GO}`; return c.measureText(num(p)).width + w + 5; }
  // 星すくいと、竜の冒険の上位5人
  stars(v, c) { this.top(v, c, v.solo ? 'きょうの自分の記録' : this.kind ? '本日の竜乗り' : '本日のランキング'); for (let i = 0; i < 5; i++) { const q = v.list[i], m = this.rank(i, q, c); if (!q) continue; this.head(q.k, 31, m, 16.8); const w = this.pts(q.p, m, c); this.txt(q.n, 43, m + .5, q.me ? '#ffe25a' : i ? '#f2f6ff' : '#fff3c8', 16, 'left', LW - 47 - w); } }
  // 星船の上位チーム。顔をならべ、先頭の人の名前を書く
  teams(v, c) { this.top(v, c, v.solo ? '星船　自分の記録' : '星船　本日の上位チーム'); for (let i = 0; i < 5; i++) { const q = v.list[i], m = this.rank(i, q, c); if (!q) continue; const L = q.m.slice(0, 6); L.forEach((p, j) => { const x = 30 + (L.length - 1 - j) * 9.5; this.head(L[L.length - 1 - j][0], x, m, 15); }); const w = this.pts(q.p, m, c), lw = this.txt(q.lv, LW - 6 - w, m + 1, '#7fdcff', 11, 'right'), x = 41 + (L.length - 1) * 9.5; this.txt((L[0][1] || '（表示していません）') + (q.n > 1 ? ` ほか${q.n - 1}人` : ''), x, m + .5, q.me ? '#ffe25a' : i ? '#f2f6ff' : '#fff3c8', 14, 'left', LW - 10 - w - lw - x); } }
  // 乗組員の募集。6つの席と、座っている人
  wanted(v, c) { this.txt('星船オーロラ号　乗組員募集中', 4, 12, '#ffb020', 16, 'left', 244); this.txt(v.l.length ? v.lv : v.f ? '飛行中' : '', LW - 4, 12.5, '#7fdcff', 13, 'right', 90); c.fillStyle = '#7a4a10'; c.fillRect(2, 22, LW - 4, 1); ['操縦', '前の砲台', '左の砲台', '右の砲台', '盾', '修理'].forEach((t, s) => { const x = 4 + s % 3 * 117, y = 27 + Math.floor(s / 3) * 44, q = v.l.find(q => q[2] === s); if (q) this.head(q[0], x + 17, y + 20, 33); else { c.strokeStyle = '#3f5864'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + 17, y + 20, 14.5, 0, 7); c.stroke(); this.txt('？', x + 17, y + 21, '#3f5864', 15, 'center'); } this.txt(t, x + 38, y + 11, q ? '#8bffae' : '#5b7f8c', 12, 'left', 76); this.txt(q ? q[1] || '（表示なし）' : '空席', x + 38, y + 28, q ? '#fff3c8' : '#48626d', 15, 'left', 73); }); }
  prep(r) { const go = Math.floor(r.time * 45), d = Math.min(9, Math.max(0, go - this.go)); this.go = go; this.ax.forEach((a, i) => r.motion(ID[this.kind] + i, T(0, 0, 0), T(a[0] * d, a[1] * d, a[2] * d))); }
  put(P, r, vp) { if (!this.n || !this.last) return; P.use().m('uMVP', vp).tex('uL', this.t).f('uK', (2.1 + .6 * r.L.night) / Math.max(.05, r.L.wexp), this.at, this.row, this.len).f('uGo', this.go % (this.len * 64)).f('uId', ID[this.kind]); gl.bindVertexArray(this.v); gl.drawArrays(gl.TRIANGLES, 0, this.n); }
  gbuf(r, vp) { this.put(this.pg, r, vp); }
  refl(r) { gl.disable(gl.BLEND); this.put(this.pr, r, r.reflVP); }
}

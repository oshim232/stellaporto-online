// からくり遊園の屋台ゲーム：射的・輪投げ・くじ引き。当てた景品は、身につける物なら「着がえ」に、使う物なら「おまつり袋」に入る。屋台の形は yatai-stand.js
import { GOODS, SLOT, PRIZES, TREATS, goodBy, partOf } from './goods.js';
import { RACK, RACKW, STEP, PEGX, PEG, CORD, cordX, BAR, CORDL, kindOf } from './yatai-stand.js';
import { Flakes } from './parade-lights.js';
import { fit } from './pop-wear.js';
import { pict } from './shop.js';
import { coin } from './pop.js';
import { LAST, again as anew } from './acts.js';
import { turn } from './crowd.js';
import { PI, TAU, T, S, RX, RY, RZ, basis, chain, mmul, xf, clamp, mix, smooth, norm, cross } from './math.js';
const $ = id => document.getElementById(id), el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; };
const cut = (e, t) => { e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); return e; };
const any = L => L[Math.floor(Math.random() * L.length)], mixL = L => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FULLBAG = 99, LIFT = 78; // LIFT: 指で隠れないように、ねらいの印を指より上に出す高さ（px）
// 遊びの決まり。cost 星コイン、n 回数、eye at: カメラの位置と向く所、w h: 画面に入れる幅と高さの半分（m）
export const GAMES = {
  shot: { t: '射的', go: '射的で遊ぶ', cost: 4, n: 5, eye: [0, 1.60, 2.30], at: [0, 1.66, -.92], w: 1.20, h: .78, tip: ['なぞってねらい、|指をはなすと|うちます', 'マウスでねらい、|クリックで|うちます'], sub: '上のほうに当てると、|たおれやすい' },
  ring: { t: '輪投げ', go: '輪投げで遊ぶ', cost: 3, n: 6, eye: [0, 2.02, 2.35], at: [0, 1.16, -.42], w: .96, h: .72, tip: ['なぞってねらい、|指をはなすと|投げます', 'マウスでねらい、|クリックで|投げます'], sub: '奥の棒ほど、|点が高い' },
  lot: { t: 'くじ引き', go: 'くじを引く', cost: 3, n: 1, eye: [0, 1.62, 2.40], at: [0, 1.66, .30], w: .84, h: .62, tip: ['ひもを1本えらんで、|引いてください', 'ひもを1本えらんで、|クリックで|引きます'], sub: 'はずれなし' },
};
const NEED = 8, PAIR = 4; // 輪投げ：身につける景品がもらえる点、使う景品が2つになる点

export class Fest {
  // on: いっしょに歩くしくみの本体（online.js）
  constructor(on) {
    this.on = on; const a = this.a = on.a, b = a.mem.get('bag') || {}; this.bag = {}; for (const [k] of TREATS) if (Number.isInteger(b[k]) && b[k] > 0) this.bag[k] = Math.min(b[k], FULLBAG);
    this.near = null; this.g = null; this.u = null; this.E = new Map(); this.rack = []; this.keys = {}; $('cyb').onclick = () => a.open('yb'); $('ytx').onclick = () => this.quit(); $('ybg').onclick = () => this.visit(); this.chip();
    const p = $('ytp'), at = (e, up) => { const g = this.g; if (!g || g.end) return; g.px = clamp(e.clientX, 0, innerWidth); g.py = clamp(e.clientY - (e.pointerType === 'mouse' || g.k === 'lot' ? 0 : LIFT), 0, innerHeight); g.see = 1; if (up) this.fire(); };
    p.onpointerdown = e => { if (this.fin !== undefined && this.fin !== null) return; this.fin = e.pointerId; try { p.setPointerCapture(e.pointerId); } catch (_) { } at(e); }; p.onpointermove = e => { if (this.fin === e.pointerId || (e.pointerType === 'mouse' && !e.buttons)) at(e); }; p.onpointerup = e => { if (this.fin !== e.pointerId) return; this.fin = null; at(e, 1); }; p.onpointercancel = p.onlostpointercapture = e => { if (this.fin === e.pointerId) this.fin = null; }; p.oncontextmenu = e => e.preventDefault();
    for (const n of ['touchstart', 'touchmove']) p.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  }
  // 描画を組み立て直したあとも、棚に景品を並べる
  bind() {
    const { W, R, q } = this.a, me = this; this.stop(1); this.E.clear(); this.th = W.yt; this.st = W.yatai; this.rack = []; this.fx = new Flakes(q); this.fill();
    R.hooks.push({ prep(r, cam, pl, dt) { me.glow(r, cam, dt); }, fwd(r) { if (me.fx.n && me.fx.p.done()) me.fx.draw(r); } });
  }
  save() { this.a.mem.set('bag', this.bag); this.chip(); }
  count() { return Object.values(this.bag).reduce((s, n) => s + n, 0); }
  chip() { const n = this.count(), b = $('cyb'); b.hidden = !n; b.lastElementChild.textContent = n; b.setAttribute('aria-label', `おまつり袋を開く（${n}こ）`); }
  left() { return PRIZES.filter(i => !this.on.shop.have.has(i)); } // まだ持っていない、身につける景品

  // --- 屋台のそばにいるか（0.2秒ごと）---
  watch(p, free) {
    let b = null; if (free && !this.g) for (const s of this.st || []) { const m = s.m, dx = p[0] - m[12], dz = p[2] - m[14], x = dx * m[0] + dz * m[2], z = dx * m[8] + dz * m[10]; if (Math.abs(x) < 2.5 && z > 1 && z < 3.7 && Math.abs(p[1]) < 1.6) b = s; }
    if ((this.near && this.near.s) !== b) { this.near = b ? { s: b, id: b.id, act: GAMES[b.k].go, cost: GAMES[b.k].cost, go: () => this.start(b) } : null; if (b) this.on.shop.clerk(b, 'wave', 2.6); }
  }
  visit() { const s = this.st.find(s => s.k === 'shot'), p = xf(s.m, [0, 0, 3.1]); this.a.travel(p[0], 0, p[2], Math.atan2(s.m[8], s.m[10])); }

  // --- 遊ぶ ---
  start(s) {
    const a = this.a, G = GAMES[s.k], L = a.PLR; if (!s || L.ride || this.on.duel.mine || (this.g && !this.g.end)) return; if (!this.on.pop.spend(G.cost)) return a.tip(`星コインが|あと${G.cost - this.on.pop.n}枚|いります。|乗り物に乗ると、|もらえます`, 5200);
    const old = this.g; if (old) this.clean(); else { a.open(null); this.on.fol.stop(); this.on.pop.stop(); this.put(); } const p = xf(s.m, [0, 0, 1.85]); L.p[0] = p[0]; L.p[2] = p[2]; L.v = 0; L.face = Math.atan2(-s.m[8], -s.m[10]); L.yaw = Math.atan2(s.m[8], s.m[10]); L.pitch = -.04; L.b.hi = 0; L.b.ges = null; L.hold = () => { };
    this.g = { k: s.k, G, s, m: s.m, n: G.n, t: 0, in: old ? 1 : 0, c0: old ? null : a.cam, px: innerWidth / 2, py: innerHeight * .42, see: 0, win: [], pts: 0, fly: [], held: 0, rec: 0, seed: Math.random() * 50 }; this.fin = null; this.near = null;
    $('hud').classList.add('yatai'); const y = $('yt'); y.hidden = false; y.dataset.g = s.k; $('yte').hidden = true; cut($('ytn'), G.t); cut($('yth'), G.tip[a.touch ? 0 : 1] + `|<${G.sub}`.replace('|<', '。|')); $('yth').classList.remove('off'); $('ytw').textContent = ''; this.dots(); a.snd.corn('get'); this.on.shop.clerk(s, 'bow', 2.4); if (s.k === 'shot') this.fill(); a.cut(); $('ytp').focus({ preventScroll: true });
    if (s.k === 'lot') { this.g.cords = Array.from({ length: CORD }, (_, i) => ({ i, o: this.th.M['cord' + i][0], y: 0, v: 0 })); this.g.pick = -1; }
  }
  // 残りの玉・輪の数と、輪投げの点
  dots() { const g = this.g, e = $('ytc'); e.textContent = ''; if (g.k !== 'lot') for (let i = 0; i < g.G.n; i++) e.append(el('i', '', i < g.n ? 'on' : '')); e.setAttribute('aria-label', g.k === 'lot' ? '' : `残り${g.n}回`); $('yts').textContent = g.k === 'ring' ? `${g.pts}点` : ''; }
  // 画面の点 → 屋台の中の、目からの向き
  ray(x, y) { const c = this.C, h = Math.tan(c.fov / 2), nx = (x / innerWidth * 2 - 1) * h * innerWidth / innerHeight, ny = (1 - y / innerHeight * 2) * h; return norm(c.f.map((v, i) => v + c.r[i] * nx + c.u[i] * ny)); }
  px(p) { const c = this.C, q = p.map((v, i) => v - c.e[i]), z = q[0] * c.f[0] + q[1] * c.f[1] + q[2] * c.f[2], h = Math.tan(c.fov / 2), d = v => q[0] * v[0] + q[1] * v[1] + q[2] * v[2]; return [(d(c.r) / z / h / innerWidth * innerHeight * .5 + .5) * innerWidth, (.5 - d(c.u) / z / h * .5) * innerHeight]; }
  // ねらいの所。手もとが、ゆっくりゆれる
  aim() { const g = this.g, k = g.k === 'lot' ? 0 : Math.min(innerWidth, innerHeight * .8) * (this.a.calm ? .008 : g.k === 'ring' ? .020 : .016), t = g.t + g.seed; return [g.px + k * (Math.sin(t * 1.7) + .6 * Math.sin(t * 2.9 + 1)), g.py + k * (Math.cos(t * 1.4) + .5 * Math.sin(t * 3.3))]; }
  spot(d, z) { const e = this.C.e, k = (z - e[2]) / d[2]; return [e[0] + d[0] * k, e[1] + d[1] * k, z]; }
  fire() { const g = this.g; if (!g || g.end || g.n < 1 || g.in < .9 || g.wait > 0) return; $('yth').classList.add('off'); this[g.k](g, this.ray(...this.aim())); }

  // 射的：コルクは、いちばん手前にある棚の景品に当たる
  shot(g, d) {
    g.n--; g.wait = .5; g.rec = 1; this.dots(); const s = this.a.snd; s.burst(1500, .8, .09, .42, 0, 'bandpass'); s.pip(300, 0, .11, .16, 'triangle', .4); let hit = null, p = this.spot(d, -1.58);
    for (const q of this.rack) { if (q.st !== 'on') continue; const w = this.spot(d, q.z + .03), dx = Math.abs(w[0] - q.x), dy = w[1] - q.y; if (dx < q.w + .018 && dy > -.012 && dy < q.h + .018) { hit = q; p = w; break; } }
    if (!hit) for (const [y, z] of RACK) { const w = this.spot(d, z + .12); if (Math.abs(w[0]) < 1.22 && w[1] < y && w[1] > y - .11) { p = w; break; } }
    const o = this.th.take('cork'); g.fly.push({ o, a: this.muz || [0, 1.3, 1.5], b: p, t: 0, L: Math.hypot(...p.map((v, i) => v - (this.muz || [0, 1.3, 1.5])[i])) / 17, hit, v: null });
  }
  knock(q, p) {
    const g = this.g, s = this.a.snd, r = clamp((p[1] - q.y) / q.h, 0, 1); q.dmg += .55 + .85 * r; s.pip(620, 0, .07, .12, 'triangle', .6); s.burst(900, 1.4, .06, .22, 0, 'bandpass'); this.spark(p, 5, .5);
    if (q.dmg >= q.need) { q.st = 'fall'; q.a = .05; q.w1 = 1.2 + r; q.vy = 0; this.got(q.id, q.k, p); s.scoop(g.win.length * 2 + 1, 1); } else { q.rock = 1; q.z -= .025; this.word(p, q.need - q.dmg < .7 ? 'おしい！' : 'ぐらり'); }
  }
  // 輪投げ：ねらった所の高さに合わせて、弧をえがいて飛ぶ
  ring(g, d) {
    const e = this.C.e, [y0, z0] = [STEP[0][0] + PEG * .55, STEP[0][1]], [y1, z1] = [STEP[2][0] + PEG * .55, STEP[2][1]], k = (y1 - y0) / (z1 - z0), u = (y0 + k * (e[2] - z0) - e[1]) / (d[1] - k * d[2]), p = [e[0] + d[0] * u, e[1] + d[1] * u, e[2] + d[2] * u]; if (!(u > 0) || p[2] < -1.7) { p[2] = -1.5; p[0] = clamp(p[0], -1.6, 1.6); p[1] = 1.3; } p[2] = Math.min(p[2], .7); g.n--; g.wait = .62; this.dots(); this.a.snd.duel('swing', 1);
    let on = null; for (const [y, z, n] of STEP) for (const x of PEGX) { const l = Math.hypot(p[0] - x, (p[2] - z) * .55); /* 奥行きは、画面では分かりにくいので、ゆるめに見る */ if (l < .18 && (!on || l < on.l)) on = { x, y, z, n, l }; } if (on && on.l >= .105) { /* 外れた輪が、棒にはまって見えないように、外へずらす */ const x = p[0] - on.x, z = p[2] - on.z, l = Math.hypot(x, z), k = Math.max(1, .19 / l); p[0] = on.x + x * k; p[2] = on.z + z * k; } const o = this.th.take('ring'), a = this.hand0 || [0, 1.4, 1.5]; g.fly.push({ o, a, b: on && on.l < .105 ? [on.x + (p[0] - on.x) * .5, on.y + PEG + .02, on.z + (p[2] - on.z) * .5] : [p[0], p[1] + PEG * .5, p[2]], on: on && on.l < .105 ? on : null, near: !!on, t: 0, L: .58, st: 'fly' });
  }
  // くじ引き：いちばん近いひもを引く
  lot(g) { if (g.pick < 0) return; g.n = 0; const c = g.cords[g.pick]; c.pull = .001; g.wait = 9; this.a.snd.burst(420, 1.2, .3, .2, 0, 'bandpass'); this.a.snd.duel('swing', .8); const L = this.left(), id = L.length && Math.random() < .4 ? any(L) : 0; g.prize = [id, id ? kindOf(id) : any(TREATS)[0]]; }

  // 景品を手に入れる。その場で、この端末に残す
  got(id, k, p) {
    const g = this.g; g.win.push({ id, k }); if (id) { this.on.shop.have.add(id); this.on.shop.save(); if (this.on.on) this.on.net.send({ t: 'yt', g: id }); } else { this.bag[k] = Math.min(FULLBAG, (this.bag[k] || 0) + 1); this.save(); } if (p) this.word(p, (id ? goodBy(id)[1] : TREATS.find(t => t[0] === k)[1]) + '！', 1);
  }
  word(p, t, big) { const [x, y] = this.px(p), e = el('span', t, big ? 'big' : ''); $('ytw').append(e); const w = e.offsetWidth / 2 + 12; e.style.left = clamp(x, w, innerWidth - w) + 'px'; e.style.top = Math.max(90, y - 16) + 'px'; setTimeout(() => e.remove(), 1300); }
  spark(p, n, v, k = 4) { const m = this.g.m; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, b = Math.random() * 2 - .6; this.fx.add({ k, p: xf(m, p), v: [Math.cos(a) * v, b * v, Math.sin(a) * v], s: .05 + Math.random() * .05, c: any([[1, .85, .4], [1, .95, .75], [1, .6, .5]]), L: .7 + Math.random() * .4, g: .06, dr: 2.4, w: .2 }); } }

  // 棚に並べる。まだ持っていない物を上の段へ、のこりは使う物
  fill() {
    if (!this.th) return; for (const q of this.rack) this.th.free(q.o); const W = this.a.W, L = mixL(this.left()), used = {}; this.rack = []; let bag = []; const treat = () => { if (!bag.length) bag = mixL(TREATS.map(t => t[0])); return bag.pop(); };
    RACK.forEach(([y, z, n], r) => { for (let i = 0; i < n; i++) { const top = r === 2 || (r === 1 && i % 2 === 1), id = top && L.length ? L.pop() : 0; let k = id ? kindOf(id) : treat(), o = this.th.take(k); if (!o) { k = treat(); o = this.th.take(k); } if (!o) continue; const d = W.ytd[k], s = clamp(.27 / d.h, .8, 1.2); this.rack.push({ id, k, o, x: (i - (n - 1) / 2) * (2 * RACKW / 4), y, z, s, w: d.w * s, h: Math.max(.10, d.h * s), dmg: 0, need: id ? 1.75 : 1, st: 'on', a: 0, rock: 0, ry: (Math.random() - .5) * .3 }); } });
  }

  // --- 毎コマ：物の動き（園の動く物より前に呼ぶ）---
  run(dt, t) {
    const S0 = this.st && this.st.find(s => s.k === 'shot'), g = this.g; if (!S0) return; for (const q of this.rack) { if (q.st === 'gone') continue; if (q.st === 'fall') { if (q.a < 1.5) { q.w1 += (4 + 16 * Math.sin(q.a)) * dt; q.a += q.w1 * dt; } else { q.vy += 9.8 * dt; q.dy = (q.dy || 0) + q.vy * dt; if (q.dy > q.y - .1) { q.st = 'gone'; this.th.free(q.o); continue; } } } else if (q.rock > 0) q.rock = Math.max(0, q.rock - dt * 1.5); const a = q.a + .32 * q.rock * Math.sin((1 - q.rock) * 18); q.o.at = mmul(S0.m, chain(T(q.x, q.y - (q.dy || 0), q.z - .05 - (q.a > .9 ? .06 : 0)), RX(-a), T(0, 0, .05), RY(q.ry), S(q.s))); }
    if (!g) return; if (this.on.duel.mine || this.a.PLR.ride) return this.stop(1); g.t += dt; g.in = Math.min(1, g.in + dt / .6); if (g.wait > 0) g.wait -= dt; g.rec = Math.max(0, g.rec - dt * 5); if (this.C) this[g.k + 'Run'](g, dt); if (!this.g) return; this.keyAim(g, dt);
    if (!g.end && g.n < 1 && !g.fly.some(f => f.busy !== 0) && !(g.k === 'lot')) { g.over = (g.over || 0) + dt; if (g.over > .9) this.finish(); } if (g.show) this.reveal(g, dt);
  }
  put1(o, m) { if (o) o.at = mmul(this.g.m, m); }
  shotRun(g, dt) {
    const c = this.C, gun = this.th.M.gun[0]; if (g.end) gun.at = null; else { const d = this.ray(...this.aim()), p = this.spot(d, -.9), w = Math.min(1, innerWidth / innerHeight), o = c.e.map((v, i) => v + c.f[i] * (.62 - .05 * g.rec) + c.r[i] * (.05 + .10 * w) - c.u[i] * (.25 + .10 * (1 - g.in))), z = norm(p.map((v, i) => v - o[i])), x = norm(cross([0, 1, 0], z)), y = cross(z, x); this.put1(gun, mmul(basis(x, y, z, o), RX(-.10 * g.rec))); this.muz = o.map((v, i) => v + z[i] * .66 + y[i] * .02); }
    for (const f of g.fly) { if (f.busy === 0) continue; f.t += dt; if (!f.v) { const u = Math.min(1, f.t / f.L), p = f.a.map((v, i) => mix(v, f.b[i], u) + (i === 1 ? .10 * u * (1 - u) : 0)); this.put1(f.o, chain(T(...p), RX(PI / 2))); if (u >= 1) { f.p = f.b.slice(); f.v = [(Math.random() - .5) * .9, .9, 1.1]; if (f.hit && f.hit.st === 'on') this.knock(f.hit, f.b); else { this.a.snd.burst(500, 1.2, .07, .16, 0, 'bandpass'); } } } else { f.v[1] -= 9.8 * dt; f.p = f.p.map((v, i) => v + f.v[i] * dt); this.put1(f.o, chain(T(...f.p), RX(f.t * 14))); if (f.p[1] < .2) { this.th.free(f.o); f.busy = 0; } } }
  }
  ringRun(g, dt) {
    const c = this.C, held = g.n > 0 && !g.end && !(g.wait > .2) ? this.th.M.ring.find(o => !o.use) : null; g.up = mix(g.up || 0, held ? 1 : 0, Math.min(1, dt * 12)); { const a = this.ray(...this.aim()), o = c.e.map((v, i) => v + c.f[i] * .62 + a[i] * .12 - c.u[i] * (.27 + .15 * (1 - g.up))); this.hand0 = o; if (g.hold && g.hold !== held && !g.hold.use) g.hold.at = null; g.hold = held; if (held) this.put1(held, chain(T(...o), RX(.45), RZ(.08 * Math.sin(g.t * 2)))); }
    for (const f of g.fly) {
      if (f.st === 'lie') continue; f.t += dt; if (f.st === 'fly') { const u = Math.min(1, f.t / f.L), p = f.a.map((v, i) => mix(v, f.b[i], u) + (i === 1 ? 1.5 * u * (1 - u) : 0)); this.put1(f.o, chain(T(...p), RX(.45 * (1 - u) + .12 * Math.sin(u * 9)), RY(u * 7))); if (u < 1) continue; f.p = p; f.v = 0; f.t = 0; if (f.on) { f.st = 'peg'; g.pts += f.on.n; this.dots(); this.a.snd.scoop(f.on.n * 2 + 1, 1); this.a.snd.pip(1100, 0, .12, .1, 'triangle', .8); this.spark(f.b, 8, .7); this.word(f.b, `${f.on.n}点！`, 1); } else { f.st = 'miss'; f.vx = (Math.random() - .5) * .5; if (f.near) this.word(p, 'おしい！'); } }
      else { f.v += 9.8 * dt; let q = f.p, y = 0; if (f.st === 'peg') { y = f.on.y + .018 + .026 * g.fly.filter(o => o !== f && o.st === 'lie' && o.on && o.on.x === f.on.x && o.on.z === f.on.z).length; q[0] = mix(q[0], f.on.x, dt * 6); q[2] = mix(q[2], f.on.z, dt * 6); } else { const s = STEP.find(s => Math.abs(q[2] - s[1]) < .30 && Math.abs(q[0]) < 1.14); y = s && q[1] > s[0] - .12 ? s[0] + .018 : .1; q[0] += f.vx * dt; } q[1] -= f.v * dt; if (q[1] <= y) { q[1] = y; f.st = 'lie'; f.busy = 0; this.a.snd.burst(700, 1.6, .06, .2, 0, 'bandpass'); if (y < .5) { f.o.at = null; continue; } } this.put1(f.o, chain(T(...q), RX(f.st === 'lie' ? 0 : .3 * Math.sin(f.t * 22)), RY(f.t * 3))); }
    }
  }
  lotRun(g, dt) {
    if (!g.end && g.n) { const [x, y] = this.aim(), d = this.ray(x, y), p = this.spot(d, BAR[1]), i = clamp(Math.round(p[0] / cordX(CORD - 1) * (CORD - 1) / 2 + (CORD - 1) / 2), 0, CORD - 1); if (i !== g.pick && (g.see || g.pick < 0)) { g.pick = g.see ? i : -1; if (g.see) this.a.snd.tick(i); } }
    for (const c of g.cords) { const on = g.pick === c.i && !g.end; let y = 0; if (c.pull) { c.pull += dt; const u = c.pull; y = .34 * smooth(0, .28, u) * (1 - smooth(.5, .95, u)); if (u > .55 && !g.rang) { g.rang = 1; this.a.snd.duel('bell', 1); const [id, k] = g.prize; this.got(id, k); this.finish(); } } c.y = mix(c.y, on && !c.pull ? .05 : 0, Math.min(1, dt * 12)); this.put1(c.o, chain(T(cordX(c.i), BAR[0] - .02 - y - c.y, BAR[1]), RZ(.035 * Math.sin(g.t * 1.3 + c.i * 1.7) + (on ? .06 * Math.sin(g.t * 7) : 0)), RX(.03 * Math.sin(g.t * 1.1 + c.i)))); }
  }
  // 当てた景品を、目の前に出してゆっくり回す
  reveal(g, dt) {
    const c = this.C, n = g.show.length, wide = innerWidth > innerHeight, tk = Math.tan(c.fov / 2), D = 1.05, hw = tk * D * (wide ? innerWidth / innerHeight * .45 : innerWidth / innerHeight), gap = Math.min(.34, hw * 1.75 / n), k = Math.min(1, gap / .30); g.st2 = (g.st2 || 0) + dt;
    g.show.forEach((q, i) => { const u = smooth(i * .12, .55 + i * .12, g.st2), d = this.a.W.ytd[q.k], s = .25 / Math.max(d.h, d.w * 1.7) * k, x = (i - (n - 1) / 2) * gap - (wide ? tk * D * innerWidth / innerHeight * .42 : 0), y = tk * D * (wide ? -.08 : .22) - .125 * k - .5 * (1 - u) + .012 * Math.sin(g.t * 2 + i), p = c.e.map((v, j) => v + c.f[j] * D + c.r[j] * x + c.u[j] * y); this.put1(q.o, chain(basis(c.r, c.u, c.f.map(v => -v), p), RY(.55 * Math.sin(g.st2 * 1.4 + i) + (1 - u) * 5), S(s * (.3 + .7 * u)))); });
  }

  // --- 終わり ---
  finish() {
    const g = this.g; if (!g || g.end) return; if (g.k === 'ring') { const L = this.left(); if (g.pts >= NEED && L.length) { const id = any(L); this.got(id, kindOf(id)); } else for (const k of mixL(TREATS.map(t => t[0])).slice(0, g.pts >= PAIR ? g.pts >= NEED ? 3 : 2 : 1)) this.got(0, k); } else if (!g.win.length) { this.got(0, any(TREATS)[0]); g.poor = 1; }
    g.end = 1; $('yth').classList.add('off'); g.show = g.win.map(w => ({ k: w.k, o: this.th.take(w.k) })).filter(q => q.o); this.a.snd.fanfare(); if (!this.a.calm) for (let i = 0; i < 26; i++) { const c = this.C, p = c.e.map((v, j) => v + c.f[j] * 1.5 + c.r[j] * (Math.random() - .5) * 1.6 + c.u[j] * (.7 + Math.random() * .5)); this.fx.add({ k: 0, p: xf(g.m, p), v: [(Math.random() - .5) * .5, -.2, (Math.random() - .5) * .5], s: .05, c: any([[1, .4, .4], [1, .85, .35], [.4, .8, .95], [.6, .9, .5], [.95, .6, .9]]), L: 3, g: .06, dr: 1.6, w: .5 }); }
    this.on.shop.clerk(g.s, 'bow', 2.6); setTimeout(() => { if (this.g === g) this.panel(g); }, g.k === 'lot' ? 750 : 500);
  }
  panel(g) {
    const wear = g.win.filter(w => w.id), use = g.win.length - wear.length, G = g.G, box = $('ytl'), two = $('ytb'), pop = this.on.pop; box.textContent = two.textContent = ''; const name = w => w.id ? goodBy(w.id)[1] : TREATS.find(t => t[0] === w.k)[1];
    cut($('ytr'), g.poor ? '参加賞です' : g.win.length > 1 ? `景品を${g.win.length}こ|ゲット！` : `${name(g.win[0])}を|ゲット！`); cut($('ytm'), (g.k === 'ring' ? `${g.pts}点でした。|` : '') + (use ? (wear.length ? '使う物は、|' : '') + 'おまつり袋に|入れました。|いつでも使えます。' : '「着がえ」で、|いつでも|身につけられます。'));
    for (const w of g.win) { const d = el('div', '', 'yti'); d.append(w.id ? pict(w.id) : pict(0, 'i', TREATS.findIndex(t => t[0] === w.k)), el('b', name(w))); if (w.id) { const b = el('button', '身につける'), S = this.on.shop, on = () => { const v = S.wears(w.id); b.textContent = v ? 'つけています' : '身につける'; b.setAttribute('aria-pressed', v); }; b.onclick = () => { const q = S.with(w.id); if (S.wears(w.id)) q[partOf(w.id)] = 0; S.set(q); this.a.snd.corn('get'); for (const f of g.on) f(); }; (g.on || (g.on = [])).push(on); on(); d.append(b); } box.append(d); } box.dataset.n = Math.min(4, g.win.length);
    const b = el('button'), p = el('span', '', 'pr2'); p.append(coin(), `${G.cost}枚`); b.append(el('span', 'もう一度'), p); b.disabled = pop.n < G.cost; b.onclick = () => this.start(g.s); const e = el('button', '終わる'); e.onclick = () => this.stop(); two.append(b, e); $('yte').hidden = false; (b.disabled ? e : b).focus({ preventScroll: true });
  }
  // やめる。1回も使っていなければ、払った星コインを返す
  quit() { const g = this.g; if (!g || (g.k === 'lot' && !g.n && !g.end)) return; if (!g.end) { if (g.n === g.G.n) { this.on.pop.earn(g.G.cost, '', 1); this.a.tip('星コインを|返しました', 2600); } else if (!g.win.length && g.k === 'shot') this.got(0, any(TREATS)[0]); else if (g.k === 'ring') return this.finish(); } this.stop(); }
  clean(g = this.g) { for (const f of g.fly) this.th.free(f.o); for (const q of g.show || []) this.th.free(q.o); for (const n in this.th.M) if (/^(gun|cork|ring|cord\d)$/.test(n)) for (const o of this.th.M[n]) this.th.free(o); }
  // hush: 1 なら、ほかの事（移動・対戦・組み立て直し）のために閉じる
  stop(hush) {
    const g = this.g; if (!g) return; this.g = null; this.C = null; if (this.th) this.clean(g); $('hud').classList.remove('yatai'); $('yt').hidden = true; this.keys = {}; const L = this.a.PLR; if (L) L.hold = null; if (hush) return; this.fill(); this.a.cut(); const n = g.win.filter(w => !w.id).length; if (n && !this.a.mem.get('ybn')) { this.a.mem.set('ybn', 1); this.on.feed('左上の「おまつり袋」を|押すと、|使えます'); }
    if (g.win.some(w => w.id) && L && !L.fp) { L.yaw = L.face + .3; anew(L.b, 'cheer'); L.b.ges = { k: 'cheer', t: 1.9, to: null }; }
  }

  // --- カメラ：カウンターの前から見る ---
  view(dt, cam) {
    const g = this.g; if (!g) return null; const G = g.G, e = G.eye, f = norm(G.at.map((v, i) => v - e[i])), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), D = Math.hypot(...G.at.map((v, i) => v - e[i])), fov = clamp(2 * Math.atan(Math.max(G.h, G.w * innerHeight / innerWidth) / D), .6, 1.45); this.C = { e, f, r, u, fov }; const L = this.a.PLR; L.b.hide = true;
    const p = xf(g.m, e), d = norm([0, 1, 2].map(i => g.m[i] * f[0] + g.m[4 + i] * f[1] + g.m[8 + i] * f[2])), k = g.c0 && !this.a.calm ? smooth(0, 1, g.in) : 1; { const s = $('yta'), [x, y] = this.aim(); s.style.transform = `translate(${x}px,${y}px)`; s.classList.toggle('on', !g.end && g.k !== 'lot' && g.n > 0); s.classList.toggle('hot', !(g.wait > 0)); }
    if (k < 1) { const c = g.c0, q = c.p.map((v, i) => mix(v, p[i], k)); L.eye = q; return { p: q, d: norm(c.d.map((v, i) => mix(v, d[i], k))), fov: mix(c.fov, fov, k), near: .06 }; } L.eye = p; return { p, d, fov, near: .06 };
  }
  // 遊んでいるあいだ、カメラとカウンターの間に立っている人を映さない
  clear() { const g = this.g; if (!g) return; const m = g.m; for (const o of this.on.mates.M.values()) if (o.p && !o.p.hide) { const dx = o.x - m[12], dz = o.z - m[14], x = dx * m[0] + dz * m[2], z = dx * m[8] + dz * m[10]; if (Math.abs(x) < 1.7 && z > .8 && z < 3.2) { o.p.hide = true; o.lab.e.style.visibility = 'hidden'; } } }
  key(k, on) {
    const g = this.g; if (!g) return false; this.keys[k] = on; if (!on) return true; if (k === 'escape') g.end ? this.stop() : this.quit(); else if (g.end) { if (k === 'enter' || k === ' ') { const b = document.activeElement; if (!(b && b.closest && b.closest('#yte')) && !$('yte').hidden) $('ytb').lastChild.click(); return true; } } else if (k === ' ' || k === 'enter') this.fire(); return true;
  }
  keyAim(g, dt) { const K = this.keys, x = (K.arrowright || K.d ? 1 : 0) - (K.arrowleft || K.a ? 1 : 0), y = (K.arrowdown || K.s ? 1 : 0) - (K.arrowup || K.w ? 1 : 0); if ((x || y) && !g.end) { const v = innerHeight * (g.k === 'lot' ? .75 : .42) * dt; g.px = clamp(g.px + x * v, 0, innerWidth); g.py = clamp(g.py + y * v, 0, innerHeight); g.see = 1; } }

  // --- おまつり袋 ---
  bagUI() {
    const b = $('ybl'); b.textContent = ''; const L = this.a.PLR; TREATS.forEach(([k, n, d, v], i) => { const c = this.bag[k] || 0, e = el('button', '', 'ybi'), s = el('span', '', 'nm'); s.append(cut(el('b'), n), el('span', d)); e.append(pict(0, 'i', i), s, el('em', '×' + c)); e.disabled = !c; const w = el('strong', v); e.append(w); e.setAttribute('aria-label', `${n}を${v === 'つける' ? 'つける' : v}（あと${c}こ）`); e.onclick = () => this.use(k); b.append(e); });
    cut($('ybm'), this.count() ? L && L.ride ? '乗り物を|降りると|使えます。' : '身につける景品は、|「着がえ」に|入っています。' : 'からっぽです。|からくり遊園の屋台で、|使える景品が|当たります。'); $('ybg').hidden = !this.a.playing;
  }
  use(k) {
    const a = this.a, L = a.PLR; if (!this.bag[k] || !a.playing) return; a.open(null); if (L.ride || this.on.duel.mine) return a.tip('乗り物を|降りると|使えます', 3000); if (a.WG && a.WG.mode) return; this.bag[k]--; if (!this.bag[k]) delete this.bag[k]; this.save(); this.on.pop.stop(); const i = TREATS.findIndex(t => t[0] === k); this.begin(L.b, k, null); this.u = this.E.get(L.b); L.b.ges = null; L.b.hi = 0; const m = L.fp ? null : this.on.close(L.p); this.u.to = L.v > .5 ? null : m ? Math.atan2(m.x - L.p[0], m.z - L.p[2]) : L.yaw + .34; if (this.on.on) this.on.net.send({ t: 'yt', k: i + 1 });
  }
  // p: 使う人の体、m: ほかの人（自分なら null）
  begin(p, k, m) { const i = TREATS.findIndex(t => t[0] === k), pose = k === 'shabon' ? 'blow' : k === 'cracker' ? 'cheer' : k === 'hanabi' ? 'spark' : 'lick'; if (!p.tub) p.fit = fit(p.f, 0); p.hand = k; p.tip = null; const e = { p, k, m, pose, t: 0, d: TREATS[i][4], n: 0, a: 0 }; this.E.set(p, e); if (pose) anew(p, pose); if (m) { m.act = pose; m.actT = pose ? e.d : 0; } return e; }
  end(e) { e.p.hand = ''; this.E.delete(e.p); if (this.u === e) this.u = null; if (e.m && e.m.act === e.pose) e.m.actT = 0; }
  put() { if (this.u) this.end(this.u); }
  // 自分が使っているあいだの姿勢。歩きながらでも使える
  step(dt) {
    const u = this.u; if (!u) return ''; const L = this.a.PLR; if (u.p !== L.b || L.ride || this.on.duel.mine || this.on.pop.T > 0 || (u.pose && u.k !== 'cracker' && L.b.ges)) { this.end(u); return ''; } if (L.v > .5) u.to = null; if (u.to !== null && !L.fp && u.t < 1.2) L.face = turn(L.face, u.to, dt * 9); return u.pose;
  }
  // 音・しゃぼん玉・火花・紙ふぶき
  glow(r, cam, dt) {
    const s = this.a.snd, L = this.a.PLR; for (const e of [...this.E.values()]) {
      const p = e.p, me = p === L.b; e.t += dt; if (e.t > e.d || (e.m && (e.m.p !== p || e.m.r || e.m.away || (e.k !== 'cracker' && e.m.act !== e.pose)))) { this.end(e); continue; } const fp = me && p.hide, far = me ? 0 : Math.hypot(p.x - cam.p[0], p.z - cam.p[2]); if (far > 45) continue; const v = me ? 1 : Math.max(0, 1 - far / 22), F = fp ? [cam.d[0], 0, cam.d[2]] : [Math.sin(p.yaw), 0, Math.cos(p.yaw)], P = fp ? cam.p.map((c, i) => c + cam.d[i] * .8 - (i === 1 ? .16 : 0)) : p.tip && !p.hide ? p.tip : null; if (!P) continue; const R = Math.random, at = q => e.t >= q && e.t - dt < q;
      if (e.k === 'shabon') { if (e.t > .5) { e.a += dt * 6.5 * (Math.sin(e.t * 2.4) > -.35 ? 1 : 0); while (e.a > 1) { e.a--; this.fx.add({ k: 5, p: P.map(c => c + (R() - .5) * .03), v: [F[0] * (.5 + R() * .7) + (R() - .5) * .35, .12 + R() * .35, F[2] * (.5 + R() * .7) + (R() - .5) * .35], s: .05 + R() * R() * .15, c: any([[.80, .95, 1], [1, .85, .95], [.88, 1, .90], [1, .96, .80]]), L: 4 + R() * 3.5, g: -.012, dr: .7, w: .55 }); if (R() < .4) s.pip(900 + R() * 900, 0, .08, .018 * v, 'sine', 1.5); } } }
      else if (e.k === 'hanabi') { const on = smooth(.3, .6, e.t) * (1 - smooth(e.d - .8, e.d, e.t)), H = [[1, .80, .40], [.55, 1, .60], [1, .50, .62], [.62, .80, 1]][Math.floor(e.t / 4) % 4]; if (at(.3)) s.burst(3200, .6, .4, .16 * v, 0, 'bandpass'); e.a += dt * 90 * on; while (e.a > 1) { e.a--; const a = R() * TAU, b = R() * PI, q = .6 + R() * 1.5; this.fx.add({ k: R() < .22 ? 4 : 3, p: P, v: [F[0] * .5 + Math.cos(a) * Math.sin(b) * q, .35 + Math.cos(b) * q, F[2] * .5 + Math.sin(a) * Math.sin(b) * q], s: .07 + R() * .10, c: R() < .3 ? [1, .95, .80] : H, L: .25 + R() * .45, g: .32, dr: 2.2, w: 0 }); } e.n += dt; if (e.n > .07 && on > .3) { e.n = 0; s.burst(3000 + R() * 4000, 1.2, .035, .05 * v * R(), 0, 'bandpass'); } if (r.dynLights && on > .1) r.dynLights.push({ p: P.slice(), r: 4.2, c: H.map(c => c * on * (5 + 1.6 * Math.sin(e.t * 41))) }); }
      else if (e.k === 'cracker') { if (at(.36)) { s.duel('smash', .55 * v); for (let i = 0; i < 58; i++) this.fx.add({ k: R() < .12 ? 4 : 0, p: P, v: [F[0] * (.6 + R() * 1.6) + (R() - .5) * 1.7, 2.2 + R() * 2.6, F[2] * (.6 + R() * 1.6) + (R() - .5) * 1.7], s: .045 + R() * .03, c: any([[1, .36, .40], [1, .84, .34], [.36, .78, .96], [.55, .88, .46], [.94, .56, .90], [1, 1, 1]]), L: 3.4 + R(), g: .22, dr: 1.7, w: .6 }); } }
      else if (e.pose === 'lick') { if (e.k === 'ramune' ? at(.3) || at(2.8) : 0) { s.pip(2400, .1, .10, .04 * v, 'sine', .9); s.pip(2900, .22, .10, .03 * v, 'sine', .9); } if (at(1.0) || at(3.5)) for (let i = 0; i < 5; i++) e.k === 'apple' ? s.burst(2300 + R() * 1800, 1.2, .04, .10 * v, i * .12, 'bandpass') : e.k === 'ramune' ? s.pip(300 + i * 40, i * .15, .10, .05 * v, 'sine', 1.35) : s.burst(700 + R() * 300, .9, .06, .05 * v, i * .14, 'bandpass'); }
    } this.fx.update(dt);
  }

  // --- ほかの人 ---
  seen(o) {
    const m = this.on.mates.M.get(o.i), L = this.a.PLR; if (!m || m.away || !L) return; const e = L.eye || L.p, d = Math.hypot(m.x - e[0], m.z - e[2]);
    if (o.g) { if (PRIZES.includes(o.g) && d < 45 && m.on) this.on.feed(`${m.cut}さんが|${goodBy(o.g)[1]}を|当てました`, m.k); return; }
    const k = TREATS[o.k - 1]; if (!k || !m.p || !m.on || m.r) return; this.begin(m.p, k[0], m);
  }
}

// お店と着がえ：園内の店で星コインを使って買い、その場で試し、いつでも着がえる。持ち物と着ている物は、この端末の中にだけ残す
import { GOODS, SLOT, PART, SHOPS, ALLG, SHEET, PRIZES, isPrize, goodBy, idOf, partOf, numOf, soldAt } from './goods.js';
import { WEARS, okWear } from './share.js';
import { Wear, seen } from './wear.js';
import { coin } from './pop.js';
import { again as anew } from './acts.js';
import { PI, TAU, clamp, mix, norm, cross } from './math.js';
const $ = id => document.getElementById(id), el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; };
const FRAME = 7, ZERO = () => new Array(WEARS).fill(0), COLS = 8, ROWS = 8; // COLS ROWS: 品物の絵（icons/goods.webp）の並び
// 品物の絵
// id が 0 なら、屋台で当たる使う物の n 番目
export const pict = (id, tag = 'i', n = 0) => { const e = el(tag, '', 'gpc'), i = SHEET.indexOf(id); if (i < 0) { const j = id ? PRIZES.indexOf(id) : PRIZES.length + n; e.classList.add('prz'); e.style.backgroundPosition = `${j % 5 * 25}% ${Math.floor(j / 5) * 50}%`; return e; } e.style.backgroundPosition = `${i % COLS / (COLS - 1) * 100}% ${Math.floor(i / COLS) / (ROWS - 1) * 100}%`; return e; };

export class Shop {
  // on: いっしょに歩くしくみの本体（online.js）
  constructor(on) {
    this.on = on; const a = this.a = on.a, h = a.mem.get('have'), w = a.mem.get('dress'); this.have = new Set(Array.isArray(h) ? h.filter(i => ALLG.includes(i)) : []); this.w = okWear(w) && w ? seen(w.map((n, s) => n && this.have.has(idOf(s, n)) ? n : 0)) : null;
    this.try = null; this.near = null; this.mode = ''; this.shop = null; this.sel = 0; this.turn = 0; this.cam = null; this.part = -1; $('bshp').onclick = () => { this.mode = 'shop'; a.open('sp'); }; $('bwear').onclick = () => { if (a.sheet !== 'sp') { this.mode = 'own'; this.sel = 0; } a.open('sp'); }; $('spb').onclick = () => this.act(); $('spo').onclick = () => this.bare();
  }
  save() { this.a.mem.set('have', [...this.have]); this.a.mem.set('dress', this.w || 0); }
  // 描画を組み立て直したあとも、同じ物を着る
  bind() { const { PE, PLR } = this.a; PE.wr = new Wear(PE, this.a.q); this.near = null; this.cam = null; this.put(); if (PLR) PLR.b.wv = null; }
  put() { const L = this.a.PLR; if (L) L.b.wear = this.try || this.w; }
  // 着ている物を決めて、ほかの人にも伝える。b: いま買った物
  set(w, b = 0) { this.w = w && w.some(n => n) ? w : null; this.save(); this.put(); if (this.on.on) this.on.net.send({ t: 'wear', w: this.w || 0, b }); }
  wears(id) { return !!this.w && this.w[partOf(id)] === numOf(id); }
  with(id) { const w = (this.w || ZERO()).slice(), s = partOf(id); if (s < WEARS) w[s] = numOf(id); return w; }

  // --- 店の中にいるか（0.2秒ごと）---
  watch(p, free) {
    let b = null; if (free) for (const s of this.a.W.shops || []) { const dx = p[0] - s.x, dz = p[2] - s.z, c = Math.cos(s.a), n = Math.sin(s.a), u = dx * c - dz * n, v = dx * n + dz * c; if (Math.abs(u) < s.w / 2 && Math.abs(v) < s.d / 2 && p[1] > s.y - .7 && p[1] < s.y + 3) { b = s; break; } }
    if (b !== this.near) { this.near = b; if (b && b.id) this.clerk(b, 'bow', 2.4); } $('bshp').hidden = !b;
  }
  clerk(s, pose, t) { const c = (this.a.W.clerks || []).find(c => c.id === s.id); if (c && c.p) { c.p.pose = pose; c.p.left = t; anew(c.p, pose); } }

  // --- 画面 ---
  // 開いたとき。店の中なら買い物、ほかの所なら着がえ
  start() { const L = this.a.PLR; if (this.mode === 'shop') { this.shop = this.near || this.shop; if (!this.shop) this.mode = 'own'; } if (this.mode === 'shop') { const S = SHOPS[this.shop.k]; if (!S.L.includes(this.sel)) this.sel = 0; } this.turn = 0; this.cam = null; this.part = -1; this.try = null; L.hold = (dx) => { this.turn += dx * .011; }; if (!L.ride) { this.on.pop.stop(); L.v = 0; } this.ui(); $('spl').scrollTop = 0; $('hud').classList.add('shop'); this.a.cut(); }
  end() { $('hud').classList.remove('shop'); this.try = null; this.put(); this.cam = null; const L = this.a.PLR; if (L) { L.hold = null; if (this.face !== undefined && !L.ride) L.face = this.face; } this.face = undefined; this.a.cut(); }
  // 並べる品物
  list() { return this.mode === 'shop' ? SHOPS[this.shop.k].L : this.mode === 'cat' ? ALLG : ALLG.filter(i => this.have.has(i)); }
  ui() {
    const m = this.mode, S = m === 'shop' ? SHOPS[this.shop.k] : null, L = this.list(), box = $('spl'), sg = $('sps'); $('spn').textContent = S ? S.n : 'きがえ'; sg.hidden = !!S; $('sp').dataset.m = m; if (!S && !sg.children.length) for (const [k, t] of [['own', '持っている物'], ['cat', 'カタログ']]) { const b = el('button', t); b.dataset.k = k; b.onclick = () => { this.mode = k; this.sel = 0; this.try = null; this.put(); this.ui(); box.scrollTop = 0; }; sg.append(b); } for (const b of sg.children) b.setAttribute('aria-pressed', b.dataset.k === m);
    box.textContent = ''; let s0 = -1; const parts = new Set(L.map(partOf)); if (!L.length) box.append(el('p', 'まだ何も持っていません。星コインは、アトラクションに乗るとたまります。カタログで、どの店に何があるかを見られます。', 'none'));
    for (const id of L) { const s = partOf(id), g = goodBy(id), own = this.have.has(id), on = this.wears(id), b = el('button', '', 'gd'); if (s !== s0 && parts.size > 1) box.append(el('h3', PART[s])); s0 = s; b.append(pict(id), el('span', g[1])); const f = el('small', on ? '着ています' : own ? '持っています' : '', on ? 'on' : own ? 'has' : isPrize(id) ? '' : 'pr2'); if (!own) isPrize(id) ? f.append('屋台の景品') : f.append(coin(), String(g[2])); b.append(f); b.dataset.i = id; b.setAttribute('aria-pressed', id === this.sel); b.onclick = () => this.pick(id); box.append(b); }
    $('spo').hidden = m !== 'own' || !this.w; this.foot();
  }
  // 品物を選ぶ。身につける物は、その場で試着する
  pick(id) { const s = partOf(id), same = this.sel === id; this.sel = same && this.mode !== 'cat' && !this.have.has(id) ? 0 : id; this.a.snd.tick(1); this.try = this.sel && s < WEARS ? this.with(id) : null; this.part = this.sel ? s : -1; if (this.sel) this.turn = s === 3 ? 2.75 : 0; this.put(); for (const b of $('spl').querySelectorAll('.gd')) b.setAttribute('aria-pressed', +b.dataset.i === this.sel); this.foot(); }
  foot() {
    const id = this.sel, b = $('spb'), n = $('spg'), d = $('spd'); b.textContent = ''; b.className = ''; if (!id) { n.textContent = this.mode === 'shop' ? '押すと、試着できます' : this.mode === 'cat' ? '押すと、売っている店が分かります' : this.have.size ? '押すと、着がえられます' : ''; d.textContent = this.mode === 'own' && !this.have.size ? '' : '姿のほうを横になぞると、向きが変わります。'; b.hidden = true; return; } b.hidden = false; const g = goodBy(id), own = this.have.has(id), s = partOf(id); n.textContent = g[1]; d.textContent = g[3];
    if (this.mode === 'cat' && !own && isPrize(id)) { d.textContent = g[3] + '。からくり遊園の屋台（射的・輪投げ・くじ引き）の景品です。'; b.textContent = '屋台へ行く'; b.disabled = false; return; }
    if (this.mode === 'cat' && !own) { const at = soldAt(id); d.textContent = `${g[3]}。${at.map(k => SHOPS[k].n).join('、')}で売っています。`; b.append(el('span', '店へ行く'), this.price(g[2])); b.disabled = !(this.a.W.shops || []).some(s => at.includes(s.k)); return; }
    b.disabled = false; if (own) { if (s === FRAME) { b.textContent = '写真を撮る'; b.className = 'sub'; d.textContent = g[3] + '。写真を撮るときに選べます。'; } else { b.textContent = this.wears(id) ? 'はずす' : '着る'; b.className = this.wears(id) ? 'sub' : ''; } return; }
    const no = g[2] - this.on.pop.n; b.disabled = no > 0; b.append(el('span', no > 0 ? `あと${no}枚` : '買う'), this.price(g[2]));
  }
  price(n) { const q = el('span', '', 'pr2'); q.append(coin(), String(n)); return q; }
  // 下の大きなボタン
  act() {
    const id = this.sel; if (!id) return; const s = partOf(id), n = numOf(id), g = goodBy(id), L = this.a.PLR; if (this.mode === 'cat' && !this.have.has(id) && isPrize(id)) return this.on.fest.visit(); if (this.mode === 'cat' && !this.have.has(id)) { const at = soldAt(id), T = (this.a.W.shops || []).filter(s => at.includes(s.k)), p = L.ride ? L.eye : L.p; if (T.length) this.go(T.sort((a, b) => Math.hypot(a.x - p[0], a.z - p[2]) - Math.hypot(b.x - p[0], b.z - p[2]))[0].k); return; }
    if (this.have.has(id)) { if (s === FRAME) { this.a.open(null); this.a.photo(n); return; } const on = this.wears(id), w = this.with(id); if (on) { w[s] = 0; this.try = null; } this.set(w); this.a.snd.corn(on ? 'bite' : 'get'); this.after(); return; }
    if (!this.on.pop.spend(g[2])) return; this.have.add(id); if (s < WEARS) this.set(this.with(id), id); else { this.save(); if (this.on.on) this.on.net.send({ t: 'wear', w: this.w || 0, b: id }); } this.a.snd.corn('buy'); if (this.shop) this.clerk(this.shop, 'bow', 2.6); if (!L.ride) { const b = L.b; b.hi = 0; anew(b, 'cheer'); b.ges = { k: 'cheer', t: 1.9, to: null }; this.part = -1; this.turn = 0; } this.after(); this.said(s === FRAME ? '買いました。写真を撮るときに使えます' : '買いました。もう身につけています');
  }
  said(t) { $('spd').textContent = t; }
  after() { const y = $('spl').scrollTop; this.ui(); $('spl').scrollTop = y; }
  bare() { this.sel = 0; this.try = null; this.part = -1; this.set(null); this.a.snd.tick(1); this.after(); }
  // 店へ移る：入口から少し入った、棚の見える所に立つ
  go(k) { const s = (this.a.W.shops || []).find(s => s.k === k); if (s) this.a.travel(s.at[0], s.at[1], s.at[2], s.at[3]); }

  // --- 着がえのカメラ：姿の正面に立ち、画面のあいている所に大きく映す ---
  // 帽子は頭、背中の物はうしろから、のように、選んだ物が見える所へ寄る。[中心の高さ, 映す高さ, 映す幅]
  zoom(F) { const p = this.part; if (F.hum) { const H = F.H, e = F.eye; return [[e + .10, .86, .7], [e, .62, .6], [e - .20, .72, .7], [H * .60, H * .98, 1.15], [H * .60, H * .80, .9], [H * .70, H * 1.36, 1.9], [e - .06, .84, .85]][p] || [H * .53, H * 1.22, .9]; } return [[1.10, 1.45, 1.2], [.92, 1.02, 1.05], [.70, 1.05, 1.1], [.80, 1.9, 2.35], [.60, 1.25, 1.2], [1.02, 2.0, 1.5], [1.12, 1.4, 1.2]][p] || [.78, 1.75, 1.3]; }
  view(dt, c) {
    const L = this.a.PLR; if (this.a.sheet !== 'sp' || !L || L.ride || this.on.duel.mine) return null; const W = this.a.W, b = L.b, w = innerWidth, h = innerHeight, r = $('sp').getBoundingClientRect(), tall = r.left < w * .2, X = tall ? w : Math.max(80, r.left), Y = tall ? Math.max(80, r.top) : h, fov = (tall ? 58 : 44) * PI / 180, K = Math.tan(fov / 2), as = w / h, Z = this.zoom(b.f), top = tall ? 34 : 24; // X Y: あいている所の大きさ
    b.hide = false; if (!this.cam) { // 姿の正面の、いちばん奥まで見通せる向きに立つ
      const at = L.face; let best = null; for (const o of [0, .35, -.35, .75, -.75, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, PI]) { const f = this.free(at + o, L.p, Z[0], 5.4); if (!best || f > best.f + .5) best = { a: at + o, f }; if (f >= 5.3) break; } this.cam = { a: best.a, f: best.f, y: Z[0], h: Z[1], w: Z[2], t: this.turn }; this.face = best.a; }
    const C = this.cam, k = 1 - Math.exp(-dt * 7); C.y += (Z[0] - C.y) * k; C.h += (Z[1] - C.h) * k; C.w += (Z[2] - C.w) * k; C.t += (this.turn - C.t) * k; const D = clamp(Math.max(C.h / (2 * K * (Y - top) / h), C.w / (2 * K * as * X / w)) + b.f.r * .7, .8, Math.max(1, C.f - .25)); L.face = C.a + C.t; b.yaw = L.face; b.look = 0; b.nod = 0;
    const e = [Math.sin(C.a) * .995, .10, Math.cos(C.a) * .995], T = [L.p[0], (L.sy === undefined ? L.p[1] : L.sy) + C.y, L.p[2]], P = T.map((v, i) => v + e[i] * D), f = e.map(v => -v), R = norm(cross(f, [0, 1, 0])), U = cross(R, f), nx = X / w - 1, ny = 1 - (Y + top) / h, d = norm(f.map((v, i) => v - R[i] * nx * K * as - U[i] * ny * K)); L.eye = P; return { p: P, d, fov, near: .08 };
  }
  free(a, p, y, max) { const W = this.a.W, s = Math.sin(a), c = Math.cos(a); for (let q = .5; q < max; q += .15) { const x = p[0] + s * q, z = p[2] + c * q; if (W.blocked(x, p[1] + y, z, .16) || W.blocked(x, p[1] + 1.4, z, .12) || W.groundAt(x, z, p[1] + .5, .6) > p[1] + .5) return q - .15; } return max; }

  // --- ほかの人 ---
  seen(o) {
    const m = this.on.mates.M.get(o.i); if (!m) return; m.w = o.w && okWear(o.w) ? seen(o.w) : null; if (m.p) m.p.wear = m.w; const L = this.a.PLR; if (!o.b || !ALLG.includes(o.b) || !m.p || m.away || !m.on || m.r || !L) return; const e = L.eye || L.p, d = Math.hypot(m.x - e[0], m.z - e[2]); m.act = 'cheer'; m.actT = 1.9; anew(m.p, 'cheer'); if (d < 40) this.on.feed(`${m.cut}さんが|${goodBy(o.b)[1]}を|買いました`, m.k);
  }
}

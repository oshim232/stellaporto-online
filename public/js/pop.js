// 園内だけの「星コイン」と、屋台のポップコーン。コインはアトラクションで貯まり、屋台とお店で使える。買った物とコインは、この端末の中にだけ残す
import { STANDS, TASTE, TUB, front } from './pop-stand.js';
import { FULL, ATE, GOT, okTub, jday } from './share.js';
import { LAST, again as anew } from './acts.js';
import { turn } from './crowd.js';
import { clamp } from './math.js';
const $ = id => document.getElementById(id), el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; };
const cut = (e, t) => { e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); return e; }; // | の所で折り返せるように書く
export const COST = { tub: 3, fill: 1 }; // 値段（枚）：入れ物つき、おかわり
const FIRST = 10, DAILY = 5, SERVED = [0, 1]; // はじめに持っている枚数、1日の最初の入園でもらえる枚数、どの屋台にもある味
// アトラクションに乗りきったときの枚数。その日にはじめて乗ったアトラクションは FRESH 倍になる
export const PAY = { coaster: 6, ferris: 5, flume: 5, orb: 5, ship: 4, cups: 4, octo: 4, drop: 4, maze: 4, bobo: 4, mono: 3, crsl: 3, swings: 3, spin: 3 }, FRESH = 2;
// 星すくいでもらえる枚数。c: すくった星の数
export const starPay = c => clamp(2 + Math.floor(c / 16), 2, 10);
const LIMIT = 9999; // 持っていられる枚数

const NS = 'http://www.w3.org/2000/svg', node = (s, t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); s.append(e); return e; }, pic = (vb, k) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', k); return s; };
const css = c => `rgb(${c.map(v => Math.round(Math.pow(v, .92) * 255)).join()})`;
// 味の見本：はじけたポップコーン3つぶ
function kernels(c) { const s = pic('0 0 48 48', 'pk'); for (const [x, y, r] of [[15, 31, 1], [33, 32, 1.04], [24, 16, 1.1]]) { const g = node(s, 'g', { transform: `translate(${x} ${y}) scale(${r})` }); for (const [a, b, q] of [[-5, 3, 5.4], [5, 3.4, 5], [0, -4.6, 5.8], [-5.6, -3, 4], [5.8, -2.8, 4.2], [0, 1, 5]]) node(g, 'circle', { cx: a, cy: b, r: q, fill: css(c) }); node(g, 'path', { d: 'M-3 2.500q3 2.400 6 0M-4-2.500q1-2 3-2M2.500-1.500q2.200-.6 3.300 1', class: 'ln' }); } return s; }
export function coin() { const s = pic('0 0 24 24', 'cn'); node(s, 'circle', { cx: 12, cy: 12, r: 11 }); node(s, 'path', { d: 'M12 4.600l2.150 4.700 5.100.550-3.800 3.450 1.050 5L12 15.750 7.500 18.300l1.050-5L4.750 9.850l5.100-.55z' }); return s; }

export class Pop {
  // on: いっしょに歩くしくみの本体（online.js）。a: 園の道具箱
  constructor(on) { this.on = on; const a = this.a = on.a, t = a.mem.get('tub'), c = a.mem.get('coin') || {}; this.tub = t && okTub(t) ? t : 0; this.n = Number.isInteger(c.n) && c.n >= 0 ? c.n : FIRST; this.d = c.d || 0; this.met = Array.isArray(c.m) ? c.m : []; this.T = 0; this.more = 0; this.to = null; this.near = this.shopAt = null; this.taste = 0; this.rest = 0; $('beat').onclick = () => this.eat(); $('bpop').onclick = () => this.shop(); this.coins(); }
  // いま首から下げている物 [形, 味, 残り]。しまっているときは 0
  get worn() { return this.a.opt.hang === false ? 0 : this.tub; }
  save() { this.a.mem.set('tub', this.tub); this.a.mem.set('coin', { n: this.n, d: this.d, m: this.met }); this.coins(); }
  // 持っている枚数を、画面に出している所（class="cnw"）ぜんぶに映す。増えたとき、減ったときは、少しはずませる
  coins() { for (const e of document.querySelectorAll('.cnw')) { let b = e.querySelector('b'); if (!b) e.append(coin(), b = el('b')); const t = String(this.n), was = b.textContent; if (was === t) continue; b.textContent = t; e.setAttribute('aria-label', `星コイン ${t}枚`); if (was) { e.classList.remove('up', 'dn'); void e.offsetWidth; e.classList.add(+was < this.n ? 'up' : 'dn'); } } }
  // 描画を組み立て直したあとも、同じ物を下げる
  bind() { this.T = 0; this.near = null; this.dress(); }
  dress() { const L = this.a.PLR; if (L) L.b.tub = this.worn; this.ui(); }
  send(e = 0) { if (this.on.on) this.on.net.send({ t: 'pop', b: this.worn, e }); }
  hang() { this.dress(); this.send(); }

  // --- 星コイン ---
  // その日の最初の入園でもらう
  enter() { const d = jday(Date.now()), first = !this.d; if (this.d === d) return; this.d = d; this.met = []; if (!first) this.n += DAILY; const n = this.n; this.save(); setTimeout(() => this.on.feed(first ? `星コインを|${n}枚|もらいました。|園のお店と|屋台で|使えます` : `きょうの|星コインを|${DAILY}枚|もらいました`), 3200); }
  // once: 1日に1回だけもらえるものの印
  // quiet: 1 なら知らせを出さない（もらった枚数を、ほかの所に書くとき）。文字なら、知らせの前に付ける
  earn(n, once, quiet) { if (once) { if (this.met.includes(once)) return; this.met.push(once); } this.n = Math.min(LIMIT, this.n + n); this.save(); if (quiet === 1) return; this.a.snd.corn('get'); this.on.feed(`${quiet || ''}星コインを|${n}枚|もらいました`); if (this.a.sheet === 'pp') this.list(); }
  spend(n) { if (this.n < n) return false; this.n -= n; this.save(); return true; }
  // 乗り物 r に乗りきったら、もらえる枚数
  pay(r) { return (PAY[r.id] || 0) * (this.met.includes('r-' + r.id) ? 1 : FRESH); }
  // 乗り物から降りたとき。t: 乗っていた秒数。途中で降りたら、乗っていたぶんだけ
  rode(r, t) { const k = t / (r.dur ? r.dur - 3 : 45), full = k > .9, n = full ? this.pay(r) : Math.floor((PAY[r.id] || 0) * k); if (n < 1) return; const first = full && !this.met.includes('r-' + r.id); if (first) this.met.push('r-' + r.id); this.earn(n, '', first ? 'きょう1回目なので2倍、|' : ''); }

  // --- 屋台 ---
  // 近くの屋台を探す（0.2秒ごと）。free: 歩いている（乗り物やミニゲームの途中ではない）
  watch(p, free) {
    if (this.d !== jday(Date.now())) this.enter(); let b = null, bd = 1e9; for (const s of STANDS) { const [x, z] = front(s, 1.5), d = Math.hypot(p[0] - x, p[2] - z); if (d < bd) { bd = d; b = s; } } const near = free && bd < 2.5 && Math.abs(p[1]) < 1.6 ? b : null; if (near !== this.near) { this.near = near; if (near) this.clerk(near, 'wave', 2.6); } $('bpop').hidden = !near;
    if (this.rest > 0) { this.rest--; $('bpop').hidden = true; } // 買った直後は、ボタンが入れ物に重ならないように引っこめる
    if (free && bd < 13 && Math.random() < .45) this.a.snd.corn('pop', (1 - bd / 13) * .8);
  }
  clerk(s, pose, t) { const c = (this.a.W.clerks || []).find(c => c.id === s.id); if (c && c.p) { c.p.pose = pose; c.p.left = t; anew(c.p, pose); } }
  shop() { if (!this.near || this.a.PLR.ride || this.on.duel.mine) return; this.shopAt = this.near; this.taste = this.near.f; this.list(); this.a.open('pp'); }
  // 買う画面。そこだけの味を先に、どの屋台にもある味をそのあとに並べる
  list() {
    const s = this.shopAt; if (!s) return; const own = this.tub, box = $('ppl'), two = $('ppb'), c = $('ppc'), same = own && own[0] === s.k, need = own ? COST.fill : COST.tub; cut($('pps'), s.n.replace('・', '・|')); $('ppi').style.backgroundPosition = `${s.k % 4 / 3 * 100}% ${s.k > 3 ? 100 : 0}%`; $('ppd').textContent = TUB[s.k].n; c.textContent = ''; c.append(coin(), el('b', `${this.n}枚`), '持っています'); box.textContent = two.textContent = '';
    for (const f of [s.f, ...SERVED]) { const t = TASTE[f], b = el('button', '', 'pt'), d = el('span', '', 'nm'), h = el('b', t.n); if (f === s.f) h.append(el('i', 'ここだけの味')); d.append(h, el('span', t.d)); b.append(kernels(t.c), d); b.setAttribute('aria-pressed', f === this.taste); b.onclick = () => { this.taste = f; this.a.snd.tick(1); this.list(); }; box.append(b); }
    const add = (t, n, f) => { const b = el('button'), q = el('span', '', 'pr2'); q.append(coin(), `${n}枚`); b.append(cut(el('span'), t), q); b.disabled = this.n < n; b.onclick = f; two.append(b); }; if (own) add('いまの入れ物に|おかわり', COST.fill, () => this.buy(1)); if (!same) add(own ? 'この入れ物で|買う' : '買って|首から下げる', COST.tub, () => this.buy(0)); two.classList.toggle('one', two.children.length < 2);
    cut($('ppn'), this.n < need ? '星コインが足りません。|乗り物に乗る、|キャラクターにあいさつする、|ミニゲームで遊ぶと、もらえます。' : own && own[2] ? `いま残っている${TASTE[own[1]].n}は、|新しいポップコーンに|入れかわります。` : '園内の星コインで買えます。|お金はかかりません。');
  }
  buy(fill) {
    const s = this.shopAt, c = fill ? COST.fill : COST.tub, L = this.a.PLR; if (!s || this.n < c || (fill && !this.tub)) return; this.n -= c; this.tub = [fill ? this.tub[0] : s.k, this.taste, FULL]; if (this.a.opt.hang === false) { this.a.opt.hang = true; this.a.mem.set('hang', true); this.a.timeUI(); } this.save(); this.a.open(null); L.b.sw = null; this.T = 0; this.rest = 40; $('bpop').hidden = true; this.dress(); this.clerk(s, 'bow', 2.7); this.a.snd.corn('buy'); this.send(GOT);
    this.a.show(TASTE[this.taste].n, fill ? 'おかわりしました' : `${TUB[this.tub[0]].n}に入っています`); if (!L.fp) { L.b.hi = 0; anew(L.b, 'cheer'); L.b.ges = { k: 'cheer', t: 1.9, to: L.yaw + .3 }; } this.on.feed(matchMedia('(hover:hover) and (pointer:fine)').matches ? '「食べる」か|Q キーで、|ひとくち|食べます' : '「食べる」を|押すと、|ひとくち|食べます');
  }

  // --- 食べる ---
  eat() {
    const L = this.a.PLR; if (!this.worn || !this.a.playing || L.ride || this.on.duel.mine) return; if (!this.tub[2]) return this.on.feed('からっぽです。|屋台で|おかわり|できます'); if (this.on.treat.T > .8 || this.on.treat.go) return; if (this.T > .8) { this.more = 1; return; } this.bite();
  }
  bite() { const L = this.a.PLR, b = L.b, m = L.fp ? null : this.on.close(L.p); this.more = 0; this.tub = [this.tub[0], this.tub[1], this.tub[2] - 1]; this.save(); b.tub = this.worn; b.ges = null; b.hi = 0; this.T = LAST.eat; this.to = m ? Math.atan2(m.x - L.p[0], m.z - L.p[2]) : L.yaw + .34; anew(b, 'eat'); this.a.snd.corn('bite'); this.send(ATE); this.ui(); }
  // 食べているあいだ true。歩きながらでも食べられる。立ち止まっているときは、近くの人かカメラのほうを向く
  step(dt) {
    if (!(this.T > 0)) return false; const L = this.a.PLR; this.T -= dt; if (this.T < .8 && this.more && this.tub[2]) this.bite(); if (L.v > .5) this.to = null; if (this.to !== null && !L.fp) L.face = turn(L.face, this.to, dt * 9);
    if (this.T <= 0) { this.more = 0; if (!this.tub[2]) this.on.feed('食べ終わりました。|屋台で|おかわり|できます'); return false; } return true;
  }
  stop() { this.T = 0; this.more = 0; }
  // 分けた人が、ひとくち食べた。b: サーバーが数えた中身。同時に自分も食べたときなど、数が合わなければ、正しい残りを伝えなおす
  shared(b) { const t = this.tub; if (!t) return; if (t[0] === b[0] && t[1] === b[1]) this.tub = [t[0], t[1], Math.max(0, t[2] - 1)]; this.save(); this.dress(); if (this.worn && this.worn.join() !== b.join()) this.send(); }
  // 「食べる」のボタン。まわりの輪と数字が残り
  ui() { const t = this.worn, w = $('etw'), b = $('beat'); w.hidden = !t; if (!t) return; b.style.setProperty('--v', t[2] / FULL); b.style.setProperty('--c', css(TASTE[t[1]].c)); b.lastElementChild.textContent = t[2]; $('ett').textContent = t[2] ? '食べる' : 'からっぽ'; b.classList.toggle('out', !t[2]); b.setAttribute('aria-label', t[2] ? `${TASTE[t[1]].n}のポップコーンを食べる（残り${t[2]}回）` : 'ポップコーンはからっぽです'); }

  // --- ほかの人 ---
  seen(o) {
    const m = this.on.mates.M.get(o.i); if (!m) return; const L = this.a.PLR; m.c = okTub(o.b) ? o.b : 0; if (m.p) m.p.tub = m.c; if (!m.c || !m.p || m.away || !m.on || m.r || !L) return; const e = L.eye || L.p, d = Math.hypot(m.x - e[0], m.z - e[2]);
    if (o.e === ATE) { m.act = 'eat'; m.actT = LAST.eat; anew(m.p, 'eat'); if (d < 14) this.a.snd.corn('bite', .7 * (1 - d / 14)); } else if (o.e === GOT) { m.act = 'cheer'; m.actT = 1.9; anew(m.p, 'cheer'); if (d < 45) this.on.feed(`${m.cut}さんが|${TASTE[m.c[1]].n}の|ポップコーンを|買いました`, m.k); }
  }
}

// 相乗り：乗り場で仲間を集めて、同じ1台で、いっしょに出発する。
// 集まりの顔ぶれと席は、サーバー（server/party.js）が決める。竜（wing-duo.js）は、出発したあとも2人で知らせを送り合う
import { PARTY } from './share.js';
import { face } from './roster.js';
const $ = id => document.getElementById(id), el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; };
const cut = (e, t) => { e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); return e; };
const NEAR = 45, STAY = 9, FULL = 3000; // 乗り場からこの長さ（m）にいる人には、すぐ知らせる。乗り場からこれだけ離れたら、集まりから抜ける。満員になってから、自動で出発するまで（ミリ秒）
const SHORT = { wing: '二人乗り', cups: '三人乗り' };

export class Party {
  // on: いっしょに歩くしくみの本体（online.js）
  constructor(on) { this.on = on; this.L = []; this.g = 0; this.pair = null; this.set = ''; this.told = new Map(); this.sp = 0; this.spT = 0; $('bco').onclick = () => this.press(); this.near = null; }
  get a() { return this.on.a; }
  get me() { return this.on.net.i; }
  mate(i) { return this.on.mates.M.get(i); }
  send(o) { return this.on.net.send({ t: 'co', ...o }); }
  bind() { this.a.W.spun = v => { this.sp += v; }; }
  // 乗り物の本体。舟の駅は2つあるので、乗り場の番号 n で見分ける
  ride(r, n = 0) { const L = this.a.W ? this.a.W.rides.filter(q => q.id === r) : []; return L[n] || L[0]; }
  // 園を移ったとき・つながりが切れたとき
  clear() { this.L = []; this.g = 0; this.set = ''; this.told.clear(); this.lost(); this.ui(); }
  hello(l) { this.list(l || []); }
  // 降りたとき
  off() { this.pair = null; this.set = ''; }
  // 組の相手が、いなくなった
  lost() { const p = this.pair; if (!p) return; this.pair = null; const r = this.a.WG; if (r) r.lost(p); }
  // 席がもう決まっている乗り物に乗り込むところか（online.js の board が聞く）
  took(r) { if (!this.set || this.set !== r.id) return false; this.set = ''; r.at = this.on.res ? this.on.res[1] : 0; return true; }
  // 見えている集まり { g 番号, r 乗り物, n 乗り場, m 人の番号の一覧 }。「隠す」にした人の集まりは出さない
  list(l) { const was = this.g; this.L = l.filter(q => PARTY[q[1]]).map(([g, r, n, m]) => ({ g, r, n, m })).filter(q => q.m.includes(this.me) || !q.m.some(i => { const m = this.mate(i); return m && m.away; })); const o = this.mine; this.g = o ? o.g : 0; if (o && !this.told.has(this.key(o))) this.told.set(this.key(o), 1); if (was && !this.g) this.fullT = 0; for (const q of this.L) this.hear(q); this.ui(); }
  get mine() { return this.L.find(q => q.m.includes(this.me)); }
  key(q) { return q.g + ':' + q.m[0]; }

  // --- お誘い ---
  // 近くで集まりができたら知らせる。loud: 園の全員への呼びかけ
  hear(q, loud) {
    const L = this.a.PLR, r = this.ride(q.r, q.n); if (!L || !r || q.m.includes(this.me) || !this.a.opt.game || this.g || L.ride) return; const k = this.key(q); if (!loud && this.told.has(k)) return; if (!loud && Math.hypot(L.p[0] - r.x, L.p[2] - r.z) > NEAR) return; const m = this.mate(q.m[0]); if (!m || q.m.length >= PARTY[q.r][0]) return; this.told.set(k, 1);
    const now = () => this.L.find(v => v.g === q.g && v.r === q.r), til = performance.now() + 25e3; this.on.fol.ask({ id: 'co' + q.g, snd: 1, ms: 2e4, k: m.k, t: `${m.cut}さんが、|${r.n}に|いっしょに乗る人を|さがしています`, s: `あと${PARTY[q.r][0] - q.m.length}人|乗れます。`, a: ['いっしょに乗る', () => this.join(now())], b: ['今はやめる'], off: () => performance.now() > til || !now() || now().m.length >= PARTY[q.r][0] || !!this.g || !!this.a.PLR.ride });
  }
  join(q) { if (!q) return this.a.tip('もう出発したか、集まりが終わりました。', 4500); const L = this.a.PLR, r = this.ride(q.r, q.n), go = () => { this.quiet = performance.now() + 2500; this.send({ q: 'in', r: q.r, g: q.g }); }; if (Math.hypot(L.p[0] - r.x, L.p[2] - r.z) < r.r + 2) return go(); this.a.travel(r.x, r.y, r.z, r.out === undefined ? L.yaw : r.out, go); }
  // 乗り場のボタン
  press() { const r = this.near; if (!r || this.g || !this.on.on) return; this.on.pop.stop(); const q = this.open(r); if (q) return this.join(q); this.quiet = performance.now() + 2500; this.send({ q: 'in', r: r.id, n: this.nth(r) }); }
  nth(r) { return Math.max(0, this.a.W.rides.filter(q => q.id === r.id).indexOf(r)); }
  open(r) { return this.L.find(q => q.r === r.id && q.n === this.nth(r) && q.m.length < PARTY[q.r][0]); }
  // 先頭の人が出発を決める。動きの始まりは、先頭の人の画面が計算して、全員でそろえる
  go() { const q = this.mine; if (!q || q.m[0] !== this.me || q.m.length < 2) return; const r = this.ride(q.r, q.n), sh = this.a.W.sh, o = sh[r.id]; let h = 0; if (r.board) { r.board(this.a.R.time + .9); h = sh[r.id] || 0; if (o !== undefined) sh[r.id] = o; } this.send({ q: 'go', h: Math.round(h * 1000) / 1000 }); this.fullT = performance.now() + 4000; }

  // 0.2秒ごと。near: いま、そばにある乗り物や人
  watch(near) {
    const L = this.a.PLR, now = performance.now(); if (this.sp && now - this.spT > 330) { this.spT = now; this.send({ q: 'spin', v: Math.max(-20, Math.min(20, Math.round(this.sp * 100) / 100)) }); this.sp = 0; } if (L.ride && L.ride.id === 'cups') this.cups();
    this.near = near && !L.ride && near.id && PARTY[near.id] && (near.enter || !near.mate && !near.go) ? near : null; const q = this.mine; if (!q) { this.g = 0; return this.ui(); }
    const r = this.ride(q.r, q.n); if (now > (this.quiet || 0) && !L.ride && !this.a.leaving() && Math.hypot(L.p[0] - r.x, L.p[2] - r.z) > r.r + STAY) { this.quiet = now + 2500; this.send({ q: 'out' }); this.a.tip('乗り場から離れたので、集まりから抜けました。', 4500); }
    if (q.m.length >= PARTY[q.r][0]) { if (!this.fullT) this.fullT = now + FULL; if (now > this.fullT) this.go(); } else this.fullT = 0; this.ui();
  }
  cups() { const o = this.a.W.cupOwn; o.forEach(c => { c.men = 0; }); const add = r => { if (r && r[0] === 'cups') o[Math.floor(r[1] / 3) % 12].men++; }; add(this.on.res); for (const m of this.on.mates.M.values()) add(m.r); }
  ui() {
    const b = $('bco'), c = $('cop'), q = this.mine; if (q) { if (c.hidden) $('tip').classList.add('off'); /* 待ち札に重なる説明は、しまう */ const k = q.g + '/' + q.m.join() + '/' + q.m.map(i => (this.mate(i) || {}).n || '').join(); if (c.dataset.k !== k || c.hidden) { c.dataset.k = k; this.card(c, q); } } c.hidden = !q; const r = this.near, o = r && this.open(r); b.hidden = !r || !!q || !this.on.on || !this.on.mates.size || r.check && !!r.check(); if (b.hidden) return;
    const m = o && this.mate(o.m[0]), t = m ? `${m.n}さん${o.m.length > 1 ? 'たち' : ''}と乗る（${o.m.length}/${PARTY[o.r][0]}人）` : SHORT[r.id] ? SHORT[r.id] + 'の仲間を集める' : 'いっしょに乗る仲間を集める'; if (b.dataset.t !== t) { b.dataset.t = t; b.textContent = t; }
  }
  // 待っているあいだの札
  card(c, q) {
    const max = PARTY[q.r][0], r = this.ride(q.r, q.n), n = q.m.length, host = q.m[0] === this.me, w = el('div', '', 'mn'), g = el('div', '', 'bt'), add = (t, f, k) => { const b = el('button', t, k); b.onclick = f; g.append(b); return b; }; c.textContent = '';
    for (const i of q.m) { const m = this.mate(i), f = face(i === this.me ? this.a.opt.who : m ? m.k : 'm01'); f.title = i === this.me ? 'あなた' : m ? m.n : ''; w.append(f); } for (let i = n; i < max; i++) w.append(el('i'));
    const h = this.mate(q.m[0]), role = q.r === 'wing' ? host ? '|あなたが|竜を|操縦します。' : '|あなたは|となりの席から|星の息を|ねらいます。' : ''; c.append(cut(el('p'), `${r.n}　${n}/${max}人|　${n >= max ? 'そろいました。|まもなく|出発します。' : host ? n > 1 ? 'いつでも|出発できます。' : '仲間を|待っています。' : `${h ? h.cut : ''}さんの|合図を|待っています。`}${n > 1 ? role : ''}`), w);
    if (host) { const b = add('出発する', () => this.go()); b.disabled = n < 2; } if (n < max) add('園のみんなを呼ぶ', () => { this.send({ q: 'call' }); this.a.tip('園にいる人に、呼びかけました。', 3500); }, 'sub'); add('やめる', () => this.send({ q: 'out' }), 'sub'); c.append(g);
  }

  // ============ 届いた知らせ ============
  msg(o) {
    if (o.q === 'l') { if (Array.isArray(o.l)) this.list(o.l); } else if (o.q === 'call') { const q = this.L.find(q => q.g === o.g); if (q) this.hear(q, 1); }
    else if (o.q === 'no') { this.fullT = performance.now() + 5000; this.a.tip({ full: 'もう、いっぱいです。', busy: 'いま、空いている席が足りません。少し待ってから、もう一度お試しください。', wait: '呼びかけは、30秒に1回までです。', gone: 'もう出発したか、集まりが終わりました。' }[o.y] || 'うまくいきませんでした。', 5000); }
    else if (o.q === 'spin') { const c = this.a.W && this.a.W.cupOwn[o.c]; if (c && Number.isFinite(o.v)) { this.cups(); c.push(o.v); } }
    else if (o.q === 'go') this.depart(o); else if (o.q === 'bye') this.lost();
  }
  async depart(o) {
    const a = this.a, me = this.me, i = o.m.find(i => i !== me); this.g = 0; this.fullT = 0; this.set = o.r; if (o.r === 'wing') { const m = this.mate(i); this.pair = { r: o.r, i, k: m ? m.k : 'm01', n: m ? m.n : '相手', cut: m ? m.cut : '相手', role: o.m[0] === me ? 0 : 1 }; } const pr = this.pair;
    for (let k = 0; k < 60 && (a.leaving() || !a.playing); k++) await new Promise(r => setTimeout(r, 100)); if (this.set !== o.r || !this.on.on) return; const L = a.PLR, r = this.ride(o.r, o.n); if (!a.playing || L.ride || !r || (pr && this.pair !== pr)) { this.set = ''; return this.on.unride(); }
    if (a.sheet) a.open(null); if (this.on.photo.on) this.on.photo.stop(); this.on.pop.stop(); const N = o.m.filter(i => i !== me).map(i => this.mate(i)).filter(Boolean); if (!pr && N.length) this.on.feed(o.r === 'cups' ? 'みんなで|同じほうへ|なぞると、|カップが|もっと速く|回ります' : `${N[0].cut}さん${N.length > 1 ? 'たち' : ''}と|いっしょに|乗ります`, N[0].k); a.board(r);
  }
  // 組の相手へ送る・相手から届く。人が送った数や番号なので、おかしな中身は読みとばす
  tx(o) { return !!this.pair && this.on.net.send({ t: 'cw', ...o }); }
  recv(o) { const p = this.pair; if (!p) return; const r = this.a.WG; try { if (r && r.duo) r.duo.recv(o); else if (o.k === 'rdy') p.rdy = 1; } catch (e) { console.error(e); } }
  swap() { this.send({ q: 'swap' }); }
}

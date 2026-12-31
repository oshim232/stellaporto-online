// 「星竜エルタニン」の画面：北斗の進み具合・点数・心・案内・ボタン・選ぶ画面・結果
import { face } from './roster.js';
import { LIGHTS, FOE, rank, BOSS } from './wing-rules.js';
import { clamp } from './math.js';
const $ = id => document.getElementById(id), num = n => Math.round(n).toLocaleString('ja-JP'), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const DP = [[12, 12], [14, 36], [48, 45], [62, 26], [92, 30], [116, 34], [146, 54]], NS = 'http://www.w3.org/2000/svg'; // 画面の北斗七星の形
const svg = (t, o) => { const e = document.createElementNS(NS, t); for (const k in o) e.setAttribute(k, o[k]); return e; };
const starP = (x, y, r) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, q = i & 1 ? r * .36 : r; return (x + Math.sin(a) * q).toFixed(1) + ',' + (y - Math.cos(a) * q).toFixed(1); }).join(' ');
export const show = {
  on(v, touch) { this.touch = touch; $('wg').hidden = !v; $('hud').classList.toggle('wing', v); $('joy').hidden = !v || !touch; if (v) { this.c = {}; $('wgp').textContent = ''; $('wgs').className = ''; $('wgq').className = ''; this.dip(0); this.boss(null); this.flash(0); this.cine(0); this.arrow(null); this.mode('menu'); } else { $('wr').classList.remove('on'); } },
  set(k, v, f) { if (this.c[k] !== v) { this.c[k] = v; f(v); } },
  // mode: menu 選ぶ画面・cine 場面・quest 冒険・free 気ままに・end 結果
  mode(m) { this.set('mode', m, v => { $('wg').dataset.m = v; $('joy').hidden = !this.touch || !(v === 'quest' || v === 'free'); }); },
  // 選ぶ画面
  menu(o) {
    const m = $('wgm'); m.textContent = ''; const h = el('div', 'hd'); h.append(face(o.who), el('p', '', o.say)); m.append(h); const D = o.duo, me = D && D.role; if (D) { h.firstChild.replaceWith(face(D.k)); h.lastChild.textContent = me ? `行き先は、${D.n}さんが選びます。少し待ってください` : D.ok ? `${D.n}さんと、いっしょに飛びます。行き先を選んでください` : `${D.n}さんの準備を待っています`; } const go = (k, a, b, c) => { const e = el('button', 'go ' + k); e.append(el('b', '', a), el('span', '', b)); e.onclick = () => o.go(k); if (D) e.disabled = !D.ok; m.append(e); return e; }; if (!me) { go('quest', '七つの灯を取り返す', '雲の大蛇' + FOE + 'との冒険（3〜4分）'); go('free', '気ままに飛ぶ', '時間の制限はありません'); } this.duoN = D && !me ? D.n : '';
    const g = el('div', 'sw'); for (const [k, t] of [['auto', me ? '星の息を自動で撃つ' : '星の息を自動で吐く'], ['inv', '上下を逆にする']]) { const b = el('button', '', t); b.setAttribute('role', 'switch'); const f = () => b.setAttribute('aria-checked', !!o.opt[k]); b.onclick = () => { o.opt[k] = !o.opt[k]; f(); o.save(); }; f(); g.append(b); } m.append(g); const n = el('p', 'nt', me ? (o.touch ? '左側をなぞって見まわし、「星の息」で黒雲や小雲をねらいます。' : '矢印キーで見まわし、J で星の息です。') + '竜は、' + D.n + 'さんが操縦します。' : o.touch ? '左側をなぞって向きを変えます。上へなぞると昇ります。' : '矢印キーか W A S D で向き、スペースで羽ばたき、J で星の息です。'); m.append(n); if (o.best) m.append(el('p', 'bt', '自己最高 ' + num(o.best) + '点（' + rank(o.best) + '）')); const x = el('button', 'x', '降りる'); x.onclick = () => o.go(''); if (D && !me) { const b = el('button', 'x sw2', 'かじ取りを代わってもらう'), w = el('div', 'xx'); b.onclick = D.swap; b.disabled = !D.ok; w.append(b, x); m.append(w); } else m.append(x); if (!o.touch) (m.querySelector('.go:not(:disabled)') || x).focus({ preventScroll: true }); // パソコンでは、Enter でそのまま始められる
  },
  // 二人乗りの相手の準備ができた
  ready() { if (!this.duoN) return; const m = $('wgm'); for (const b of m.querySelectorAll('button:disabled')) b.disabled = false; m.querySelector('.hd p').textContent = `${this.duoN}さんと、いっしょに飛びます。行き先を選んでください`; if (!this.touch) m.querySelector('.go').focus({ preventScroll: true }); },
  tell(t) { const p = $('wgm').querySelector('.hd p'); if (p) p.textContent = t; },
  // 自分の役目：0 かじ取り、1 となりの席、-1 ひとり
  role(r) { $('wg').dataset.r = r; },
  build() { if (this.built) return; this.built = 1; const s = $('wgt'); s.append(svg('polyline', { points: [...DP.slice(0, 4), DP[0]].map(p => p.join()).join(' '), class: 'ln' }), svg('polyline', { points: DP.slice(3).map(p => p.join()).join(' '), class: 'ln' })); DP.forEach((p, i) => s.append(svg('polygon', { points: starP(p[0], p[1], 9), class: 'st', id: 'wgt' + i }))); for (let i = 0; i < 5; i++) $('wgh').append(el('i')); for (let i = 0; i < 3; i++) $('wgd').querySelector('.pp').append(el('i')); for (let i = 0; i < BOSS.pearls; i++) $('wgb').querySelector('.pp').append(el('i')); },
  // 取り返した灯の数。next はいま向かっている灯
  dip(n, next = -1) { this.build(); this.set('dip', n + '/' + next, () => LIGHTS.forEach((_, i) => { const e = $('wgt' + i); e.setAttribute('class', 'st' + (i < n ? ' on' : i === next ? ' nx' : '')); })); },
  hearts(n) { this.set('h', n, () => [...$('wgh').children].forEach((e, i) => e.className = i < n ? '' : 'no')); },
  score(p, ch) { if (this.sp === undefined || p < this.sp) this.sp = p; this.sp += Math.min(p - this.sp, Math.max(12, (p - this.sp) * .18)); this.set('p', num(this.sp), v => { $('wgn').textContent = v; }); this.set('ch', ch > 1 ? ch : 0, v => { const e = $('wgc'); e.textContent = v ? v + 'つ続けて' : ''; if (v) { e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); } }); },
  charge(v) { this.set('b', Math.round(v * 20), () => { [...$('wgd').querySelectorAll('.pp i')].forEach((e, i) => e.style.setProperty('--v', clamp(v - i))); $('wgd').classList.toggle('no', v < 1); }); },
  boss(n, t) { this.set('bs', n === null ? null : n + '/' + (t || ''), () => { $('wgb').hidden = n === null; if (n !== null) { $('wgb').querySelector('span').textContent = t || 'かみなりの玉'; [...$('wgb').querySelectorAll('.pp i')].forEach((e, i) => e.className = i < n ? '' : 'no'); } }); },
  // 案内の矢印。a: 画面での向き（上が 0、右まわり）、d: 距離。画面の中に見えているときは null
  arrow(a, d, t) { const e = $('wga'); this.set('ar', a === null ? 0 : 1, v => e.classList.toggle('on', !!v)); if (a !== null) { const w = innerWidth, h = innerHeight, r = Math.min(w, h) * .33; e.style.transform = `translate(${(w / 2 + Math.sin(a) * r * Math.min(1.25, w / h + .35)).toFixed(1)}px,${(h * .46 - Math.cos(a) * r).toFixed(1)}px)`; e.firstElementChild.style.transform = `rotate(${a.toFixed(3)}rad)`; this.set('ad', Math.round(d / 5) * 5, v => { e.lastElementChild.textContent = v + 'm'; }); } },
  say(who, t, ms = 4600) { const e = $('wgs'); e.textContent = ''; e.append(face(who), el('p', '', t)); e.className = 'on'; clearTimeout(this.ts); this.ts = setTimeout(() => { e.className = ''; }, ms); },
  hush() { $('wgs').className = ''; }, // 案内の吹き出しを消す
  big(a, b = '', k = '', ms = 2300) { const e = $('wgq'); e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = ''; void e.offsetWidth; e.className = 'on ' + k; clearTimeout(this.tb); this.tb = setTimeout(() => { e.className = k; }, ms); },
  pop(x, y, t, k = '') { const p = $('wgp'); if (p.childElementCount > 9) p.firstElementChild.remove(); const e = el('span', k, t); e.style.left = clamp(x, 40, innerWidth - 40) + 'px'; e.style.top = clamp(y, 60, innerHeight - 80) + 'px'; p.append(e); setTimeout(() => e.remove(), 950); },
  flash(v, c = '#fff') { this.set('fl', v > .003 ? Math.round(v * 100) / 100 : 0, a => { $('wgw').style.opacity = a; }); this.set('fc', c, a => { $('wgw').style.background = a; }); },
  hurt(v) { this.set('hu', Math.round(clamp(v) * 50) / 50, a => { $('wgr').style.opacity = a; }); },
  cine(v) { this.set('ci', !!v, a => $('wg').classList.toggle('cine', a)); },
  // 最後の息：押しつづけてもらう
  // 「やめる」は、操作しているあいだは消しておく
  quit(v) { this.set('qx', !!v, a => $('wgx').classList.toggle('no', !a)); },
  hold(v) { this.set('ho', v === null ? -1 : Math.round(v * 60), a => { $('wgf').classList.toggle('big', a >= 0); $('wgf').style.setProperty('--v', a >= 0 ? a / 60 : 0); }); },
  result(o) { $('wrk').textContent = o.win ? rank(o.pt) : o.n ? '灯を' + o.n + 'つ取り返しました' : 'また、いっしょに飛びましょう'; $('wrs').textContent = (o.mate ? o.mate + 'さんといっしょに飛びました。' : '') + (o.win ? '北斗の七つの灯が、園に戻りました。' : '残りの灯は、また取り返しに行けます。'); const L = $('wrl'); L.textContent = ''; for (const [a, b] of o.rows) L.append(el('dt', '', a), el('dd', '', b)); $('wrr').textContent = o.note || ''; this.hush(); $('wr').classList.add('on'); this.mode('end'); },
};

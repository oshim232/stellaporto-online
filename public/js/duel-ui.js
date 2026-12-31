// ミニゲームの画面部品：遊びを選ぶ、お誘いのカード、手や向きのボタン、格闘の操作、体力、掛け声、結果
import { GAMES, game, NEED, HANDS, WAYS, LIMIT, HP } from './duel-rules.js';
import { face } from './roster.js';
import { clamp, cross, norm } from './math.js';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg', el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; };
const cn = g => game(g).n.replace('ホイ', '|ホイ'); // せまいボタンに入れる遊びの名前
const cut = (e, t) => { e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); return e; }; // | の所で折り返せるように書く

// --- 絵 ---
// 手の形：角の丸い棒を重ねて描く。[x, y, 幅, 高さ, 傾き]。前半をふちどってから塗り、折った指の境目だけ線を足す
const HAND = [
  { b: [[21, 44, 22, 16, 0], [13, 19, 38, 31, 0], [12.5, 13, 10.5, 24, 0], [22, 10.5, 10.5, 24, 0], [31.5, 11, 10.5, 24, 0], [41, 14, 10.5, 22, 0]], t: [[13, 34, 28, 12, -9]], l: ['M23 17v14M32.3 15v16M41.6 16.500v14'] },
  { b: [[22, 44, 21, 16, 0], [15, 29, 34, 22, 0], [18, 3, 11, 35, -13], [34, 3, 11, 35, 14]], t: [[33, 30, 9.5, 15, 0], [41, 31, 9, 14, 0], [15, 37, 22, 11.5, -14]], l: [] },
  { b: [[21, 46, 22, 14, 0], [14, 27, 36, 26, 0], [12.5, 11, 9.8, 28, -9], [22, 4, 9.8, 32, -3], [32, 4, 9.8, 32, 3], [41.5, 10, 9.8, 28, 9], [6.5, 29, 10.5, 24, -38]], t: [], l: [] },
];
const svg = (vb, k) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); if (k) s.setAttribute('class', k); return s; }, node = (s, t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); s.append(e); return e; };
export function hand(v) { const s = svg('-4 -1 72 66', 'gh'), H = HAND[v], bar = ([x, y, w, h, r], k) => node(s, 'rect', { x, y, width: w, height: h, rx: Math.min(w, h) / 2, class: k, transform: r ? `rotate(${r} ${x + w / 2} ${y + h * .75})` : '' }); for (const L of [H.b, ...H.t.map(q => [q])]) { L.forEach(q => bar(q, 'o')); L.forEach(q => bar(q, 'i')); } H.l.forEach(d => node(s, 'path', { d, class: 'l' })); return s; }
const ARROW = 'M32 8 54 32H42V56H22V32H10z';
export function arrow(d, k = 'ga') { const s = svg('0 0 64 64', k); node(s, 'path', { d: ARROW, transform: `rotate(${d * 90} 32 32)` }); return s; }
const LINE = { rps: null, hoi: 'M2.800 9.200h10.700a1.600 1.600 0 0 1 0 3.200H9.800M2.800 9.200v8.600h7.400c1.700 0 2.800-1 3-2.500l.3-2.900M17.200 6.500l4.300 4.300-4.300 4.300', quick: 'M12 2.500l2.600 6 6.400.6-4.800 4.300 1.400 6.300L12 16.400l-5.600 3.300 1.400-6.300L3 9.100l6.400-.6z', fight: 'M7 11V7.800a1.700 1.700 0 0 1 3.400 0m0 2.200V6.800a1.700 1.700 0 0 1 3.400 0V10m0-2.200a1.700 1.700 0 0 1 3.400 0V13c0 3.400-2 5.500-5.200 5.500S7 16.800 7 14v-3zm0 2.600h5.500', kick: 'M8.500 3v7.500L6 14.500c-.8 1.500 0 3 1.700 3H19c1.200 0 2-.8 2-1.900 0-1.600-1.300-2.300-3-2.600l-4.500-1V3zM6 20.500h15', guard: 'M12 2.800 19.500 5.500v5.300c0 4.700-3 8.300-7.500 10.200-4.500-1.900-7.500-5.500-7.500-10.200V5.500z' };
const line = k => { const s = svg('0 0 24 24', 'gl'); node(s, 'path', { d: LINE[k] }); return s; };
const icon = g => g === 'rps' ? hand(1) : line(g);

export class DuelUI {
  constructor(D) {
    this.D = D; this.m = null; this.L = []; this.line = [1, 0]; this.res = null; const G = this.G = $('gm'), side = k => { const p = $(k), f = el('span', '', 'gf'), i = el('div', '', 'gi'), b = el('b'), h = el('div', '', 'hp'), e = el('div', '', 'en'), s = el('div', '', 'st'); h.append(el('i'), el('i')); e.append(el('i')); i.append(b, h, e, s); p.append(f, i); return { p, f, b, h1: h.firstChild, h2: h.lastChild, e: e.firstChild, s }; };
    this.S = [side('gp0'), side('gp1')]; $('gx').onclick = () => D.leave(); $('gag').onclick = () => this.more(this.alt || this.m.g); $('got').onclick = () => this.menu(null); $('gen').onclick = () => D.leave(); addEventListener('blur', () => D.guard(0));
  }
  get a() { return this.D.a; }

  // --- 遊びを選ぶ ---
  // m: 誘う相手。なければ、続けて遊ぶときの選び直し
  menu(m) {
    this.to = m; const b = $('gsl'), rec = this.a.mem.get('duel') || {}; cut($('gst'), m ? `${m.cut}さんと|遊ぶ` : 'ほかの遊び'); $('gsn').textContent = m ? '相手が受けると始まります。' : '相手も同じ遊びを選ぶと始まります。'; b.textContent = '';
    for (const g of GAMES) { const e = el('button', '', 'gsb'), r = rec[g.id]; e.append(icon(g.id), cut(el('b'), cn(g.id))); if (r) e.append(cut(el('small'), `${r[0]}勝|${r[1]}敗`)); e.setAttribute('aria-label', `${g.n}。${g.d.replace(/\|/g, '')}`); /* 遊び方は、始まるときに大きく出る。ここでは名前だけにして、うしろのキャラクターを見せる */ e.onclick = () => { this.a.open(null); if (m) this.D.invite(m, g.id); else if (this.m) this.more(g.id); }; b.append(e); } this.a.open('gs');
  }
  // --- お誘いのカード ---
  card() {
    const D = this.D, q = D.inn || D.ask, e = $('gq'); e.hidden = !q; if (!q) return; if (this.q === q) return; this.q = q; e.textContent = ''; const w = D.name(q.i), p = el('p'), T = el('div', '', 'gqb'), two = el('div', '', 'two'), add = (t, f) => { const b = el('button', t); b.onclick = f; two.append(b); }; cut(p, D.inn ? `${w}さんから、|${game(q.g).n}の|お誘いです` : `${w}さんの|返事を|待っています`);
    if (D.inn) { add('受ける', () => D.reply(1)); add('断る', () => D.reply(0, 'no')); } else { add('誘うのをやめる', () => D.stop()); two.className = 'two one'; } const i = el('i'); i.style.animationDuration = q.ms + 'ms'; T.append(i); e.append(face(D.kind(q.i)), p, two, T);
  }
  // うまくいかなかった理由・終わった理由。空なら知らせない
  why(y, n, mine) { return { no: `${n}さんは、いまは遊べないそうです。`, off: `${n}さんは、お誘いを受けない設定にしています。`, busy: `${n}さんは、ほかの人の相手をしています。`, ride: mine ? '' : `${n}さんは、乗り物に乗っています。`, far: '離れすぎています。そばへ行ってから誘ってください。', late: `${n}さんから、返事がありませんでした。`, wait: '少し時間をおいてから、誘ってください。', gone: `${n}さんは帰りました。`, place: 'ここは場所がせまくて遊べません。広い所へ移ってから誘ってください。', cross: `${n}さんからも、お誘いが届いています。`, bye: mine ? '' : `${n}さんが終わりにしました。`, left: `${n}さんが帰りました。`, idle: mine ? 'しばらく選ばれなかったので、終わりました。' : `${n}さんの返事がないので、終わりました。`, stop: '勝負を続けられなくなりました。', cut: 'つながりが切れたので、勝負を終わりにしました。' }[y] || ''; }

  // --- 勝負の画面 ---
  begin(m, first) {
    this.m = m; this.alt = ''; this.fin = 0; this.G.hidden = false; $('hud').classList.add('duel'); $('hud').classList.toggle('gfi', m.g === 'fight'); this.G.dataset.g = m.g; $('ge').hidden = true; $('gx').hidden = false; this.wipe(); this.ctl(''); [m.me, 1 - m.me].forEach((i, k) => { const s = this.S[k]; s.f.textContent = ''; s.f.append(face(this.D.kind(m.who[i]))); cut(s.b, this.D.name(m.who[i])); s.v = 1; s.h1.style.transform = s.h2.style.transform = ''; s.e.style.transform = 'scaleX(0)'; }); this.score(); $('gtm').textContent = ''; this.tut = m.g === 'fight' && !(this.a.mem.get('duel') || {}).fight; this.call(game(m.g).n, game(m.g).d, 'ttl'); if (first) this.D.snd.duel('call'); // tut: 初めての格闘では、近づき方を出しておく
  }
  close() { this.m = null; this.G.hidden = true; $('hud').classList.remove('duel', 'gfi'); this.wipe(); this.ctl(''); if (this.a.sheet === 'gs') this.a.open(null); const j = $('joy'); j.style.left = j.style.top = j.style.opacity = ''; }
  wipe() { for (const q of this.L) q.e.remove(); this.L = []; $('gst2').classList.remove('on'); this.G.classList.remove('hot'); }
  score() { const m = this.m, n = NEED[m.g]; [m.me, 1 - m.me].forEach((i, k) => { const s = this.S[k].s; s.textContent = ''; if (m.g === 'fight' || m.g === 'hoi') return; for (let j = 0; j < n; j++) s.append(el('i', '', j < m.sc[i] ? 'on' : '')); s.setAttribute('aria-label', `${m.sc[i]}勝`); }); }
  // 大きな掛け声と、その下の説明
  call(t, sub, k = '') { const e = $('gct'), b = e.firstElementChild; b.textContent = t; b.className = ''; void b.offsetWidth; b.className = 'in ' + k; if (sub !== undefined) this.note(sub); }
  note(t) { const e = $('gct').lastElementChild; if (e.dataset.t !== t) { e.dataset.t = t; cut(e, t); } }
  // 操作。k: r 手・h 向き・q 早うち・f 格闘。空なら片づける
  ctl(k, lead) {
    const c = $('gc'), m = this.m; c.textContent = ''; c.dataset.k = k; this.B = []; this.res = null; if (!k) return;
    if (k === 'r') HANDS.forEach((t, v) => { const b = el('button', '', 'ghb'); b.append(hand(v), el('span', t)); b.onclick = () => this.choose(v); this.B.push(b); c.append(b); });
    else if (k === 'h') WAYS.forEach((t, v) => { const b = el('button', '', 'gwb w' + v); b.append(arrow(v)); b.setAttribute('aria-label', `${t}を${lead ? '指す' : '向く'}`); b.onclick = () => this.choose(v); this.B.push(b); c.append(b); });
    else if (k === 'q') { const b = el('button', '', 'gqk'); b.append(el('span', '押す')); this.press(b, e => this.tap(e)); const z = el('button', '', 'gall'); z.tabIndex = -1; z.setAttribute('aria-hidden', 'true'); this.press(z, e => this.tap(e)); c.append(z, b); this.B.push(b); }
    else if (k === 'f') { const D = this.D, fine = matchMedia('(hover:hover) and (pointer:fine)').matches; for (const [n, t, ic, on, off, key] of [['p', 'パンチ', 'fight', () => D.hit('p'), null, 'J'], ['k', 'キック', 'kick', () => D.hit('k'), null, 'K'], ['g', 'ガード', 'guard', () => D.guard(1), () => D.guard(0), 'L'], ['s', '必殺技', 'quick', () => D.hit('s'), null, 'I']]) { const b = el('button', '', 'gfb f' + n); b.append(line(ic), el('span', t)); if (fine) b.append(el('kbd', key)); this.press(b, on, off); c.append(b); this.B[n] = b; } }
  }
  // 押した瞬間に効くボタン（指を離すのを待たない）。キーボードで選んだときは click で受ける
  press(b, on, off) { b.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { } b.classList.add('dn'); on(e); }); const up = () => { if (!b.classList.contains('dn')) return; b.classList.remove('dn'); if (document.activeElement === b) b.blur(); if (off) off(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (e.detail === 0) { on(e); if (off) setTimeout(off, 400); } }); }
  choose(v) { const m = this.m; if (!m || m.ph !== 'rd' || this.res !== null || !this.B[v]) return; this.res = v; this.D.send({ q: 'pick', n: m.n, v }); this.D.snd.duel('pick'); this.B.forEach((b, i) => { b.classList.toggle('on', i === v); b.classList.toggle('no', i !== v); b.disabled = true; }); this.note(m.set[1 - m.me] ? '' : '相手を|待っています'); }
  // 早うち。星が光ってから押すまでの長さを、この画面で計って送る
  tap(e) { const m = this.m; if (!m || m.k !== 'q' || m.ph !== 'rd' || this.res !== null) return; const t = e && e.timeStamp > 1e3 && e.timeStamp <= performance.now() ? e.timeStamp : performance.now(), v = m.lit ? Math.round(t - m.lit) : -1; this.res = v; this.D.send({ q: 'pick', n: m.n, v }); this.D.snd.duel('pick'); this.B[0].classList.add('on'); this.note(v < 0 ? '' : `${(v / 1000).toFixed(3)}秒。|相手を|待っています`); }
  more(g) { const m = this.m; if (!m || m.ph !== 'end') return; this.asked = g; this.D.send({ q: 'more', g }); $('gag').disabled = true; cut($('gag'), '返事を|待っています'); $('gem').textContent = ''; if (g !== m.g) cut($('gem'), `「${game(g).n}」を|提案しました。`); }

  msg(o, m) {
    const D = this.D, me = m.me, op = D.name(m.who[1 - me]); if (o.q === 'rd') {
      this.wipe(); this.G.classList.remove('hot'); if (o.k === 'r') { this.ctl('r'); if (m.again) this.call('あいこ', 'もう一度、|出す手を|選んでください', 'sm'); else this.call('', '出す手を|選んでください'); }
      else if (o.k === 'h') { const l = o.l === me; this.ctl('h', l); this.call(l ? '指す番' : '向く番', l ? '指す向きを|選んでください。|同じ向きなら勝ちです' : '顔を向ける先を|選んでください。|同じ向きだと負けです', 'sm'); }
      else if (o.k === 'q') { this.ctl('q'); this.call('かまえて', '星が光ったら|押してください。|早すぎると|お手つきです', 'sm'); } else { this.ctl('f'); this.call('用意', '近づいて打ち、|ガードで|はじき返そう', 'sm'); this.go = 0; }
    } else if (o.q === 'set') { if (o.i !== me && this.res === null) this.note(m.k === 'q' ? '' : `${op}さんは|選びました`); }
    else if (o.q === 'pon') { if (o.k !== 'q') { if (this.res === null && this.B[o.v[me]]) this.B.forEach((b, i) => { b.disabled = true; b.classList.toggle('on', i === o.v[me]); b.classList.toggle('no', i !== o.v[me]); }); this.note(o.u && o.u[me] ? '選ばなかったので、|おまかせで決めました' : ''); } else this.shot(o, m); }
    else if (o.q === 'end') { this.ctl(''); $('gx').hidden = true; this.fin = performance.now() + (m.g === 'fight' ? 1700 : 500); if (m.g === 'fight') this.call(o.y === 'ko' ? 'ダウン！' : '時間切れ', '', 'pon'); }
    else if (o.q === 'more' && o.i !== me) { const g = o.g; if (this.asked === g) return; this.alt = g; const b = $('gag'); b.disabled = false; cut(b, g === m.g ? 'もう一度' : `「${cn(g)}」で|遊ぶ`); cut($('gem'), g === m.g ? `${op}さんは、|もう一度|遊びたいそうです。` : `${op}さんは、|「${game(g).n}」で|遊びたいそうです。`); D.snd.duel('call'); }
  }
  // 早うちの結果
  shot(o, m) {
    const me = m.me, s = v => v === null ? 'なし' : (v / 1000).toFixed(3) + '秒', T = `あなた ${s(o.v[me])}|　相手 ${s(o.v[1 - me])}`; $('gst2').classList.remove('on'); this.G.classList.remove('hot'); this.B.forEach(b => { b.disabled = true; }); this.score();
    if (o.f >= 0) this.call('お手つき', o.f === me ? '光る前に|押しました。|相手の1勝です' : '相手が|早く押しすぎました。|あなたの1勝です', 'sm'); else if (o.w < 0) this.call('引き分け', o.v[0] === null ? '2人とも|押しませんでした' : T, 'sm'); else this.call(o.w === me ? '取った！' : '取られた', T, 'sm'); this.D.snd.duel(o.w < 0 ? 'even' : o.w === me ? 'win' : 'lose');
  }
  // 手や向きを見せたあとのひとこと
  told(m) {
    const me = m.me, w = m.w; if (m.k === 'r') { const h = `${HANDS[m.v[me]]}と${HANDS[m.v[1 - me]]}`; if (w < 0) { this.call('あいこ', '', 'sm'); this.D.snd.duel('even'); } else { this.score(); this.call(w === me ? '勝ち！' : '負け', m.g === 'hoi' ? w === me ? '次は、|指す番です' : '次は、|向く番です' : h, 'sm'); this.D.snd.duel(w === me ? 'win' : 'lose'); } }
    else { const l = m.l === me; if (w >= 0) { this.score(); this.call(l ? '当たり！' : '引っかかった', '', 'sm'); this.D.snd.duel(w === me ? 'win' : 'lose'); } else { this.call(l ? 'はずれ' : 'セーフ！', 'もう一度、|じゃんけんから', 'sm'); this.D.snd.duel('even'); } }
  }
  // 結果のカード
  result(m) {
    const me = m.me, w = m.w, op = this.D.name(m.who[1 - me]), all = this.a.mem.get('duel') || {}, r = all[m.g] = all[m.g] || [0, 0, 0]; r[w < 0 ? 2 : w === me ? 0 : 1]++; this.a.mem.set('duel', all); $('gct').firstElementChild.textContent = ''; this.note(''); $('ge').hidden = false; $('ger').textContent = w < 0 ? '引き分け' : w === me ? '勝ち' : '負け'; $('ge').dataset.w = w < 0 ? 'd' : w === me ? 'w' : 'l'; const hp = m.hp ? `残りの体力　|あなた ${m.hp[me]}、|相手 ${m.hp[1 - me]}` : '';
    cut($('get'), m.g === 'fight' ? w < 0 ? `${op}さんと|引き分けました。` : `${op}さんに|${m.why === 'ko' ? 'ダウンで' : '判定で'}|${w === me ? '勝ちました' : '負けました'}。|${hp}` : w < 0 ? `${op}さんと|引き分けました。` : `${op}さんに|${m.g === 'hoi' ? '' : `${m.sc[me]}対${m.sc[1 - me]}で|`}${w === me ? '勝ちました' : '負けました'}。`); $('gec').textContent = `${game(m.g).n}の成績　${r[0]}勝\u00a0${r[1]}敗${r[2] ? `\u00a0${r[2]}分け` : ''}　星コイン\u00a0+${w === me ? 2 : 1}枚`; this.D.on.pop.earn(w === me ? 2 : 1, '', 1); this.asked = ''; $('gem').textContent = ''; const b = $('gag'); b.disabled = false; b.textContent = 'もう一度'; if (m.want[1 - me]) this.msg({ q: 'more', i: 1 - me, g: m.want[1 - me] }, m); if (m.g === 'fight') this.D.snd.duel(w < 0 ? 'even' : w === me ? 'win' : 'lose');
  }

  // --- 毎コマ ---
  tick(dt, t) {
    const m = this.m, D = this.D, c = D.last; if (!m) return; const me = m.me; if (this.fin && performance.now() > this.fin) { this.fin = 0; this.result(m); }
    let k = 0; if (m.ph === 'rd' && m.end) k = clamp((m.end - t) / (m.end - m.at)); $('gtb').style.transform = `scaleX(${k.toFixed(3)})`;
    if (m.k === 'q' && m.ph === 'rd' && !m.lit && t >= m.sig) { m.lit = performance.now(); this.G.classList.add('hot'); if (this.res === null) this.call('いま！', '', 'pon now'); $('gst2').classList.add('on'); D.snd.duel('sig'); }
    if (m.F) {
      const s = m.F.s, T = (t - m.at) / 1000, L = this.S; if (m.ph === 'rd' && T >= 0 && !this.go) { this.go = 1; this.call('はじめ！', '', 'pon'); D.snd.duel('bell'); D.resend(); this.goT = 1.1; } if (this.goT > 0 && (this.goT -= dt) <= 0 && m.ph === 'rd') this.call('', this.tut ? matchMedia('(hover:hover) and (pointer:fine)').matches ? 'D で近づき、|A で下がります' : '左のスティックで|相手に|近づきます' : ''); if (this.tut && D.mv > 0 && !(this.goT > 0)) { this.tut = false; setTimeout(() => { if (this.m === m && m.ph === 'rd') this.note(''); }, 900); }
      if (m.ph === 'rd') $('gtm').textContent = Math.ceil(clamp(LIMIT / 1000 - Math.max(0, T), 0, LIMIT / 1000)); [me, 1 - me].forEach((i, k) => { const f = s.f[i], v = (m.ph === 'end' && m.hp ? m.hp[i] : f.hp) / HP, q = L[k]; q.v += (v - q.v) * Math.min(1, dt * 2.2); q.h1.style.transform = `scaleX(${Math.max(v, q.v).toFixed(3)})`; q.h2.style.transform = `scaleX(${v.toFixed(3)})`; q.p.classList.toggle('low', v <= .25); q.e.style.transform = `scaleX(${(f.en / 100).toFixed(3)})`; q.p.classList.toggle('full', f.en >= 100); }); if (this.B.s) { this.B.s.classList.toggle('ok', s.f[me].en >= 100); this.B.g.classList.toggle('worn', s.f[me].wr > 55); }
      const P = D.PLR, K = P.keys, x = P.jx + (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0), y = P.jy + (K.s || K.arrowdown ? 1 : 0) - (K.w || K.arrowup ? 1 : 0); if (m.ph === 'rd') D.steer(x, y);
    }
    if (!c) return; const w = innerWidth, h = innerHeight, head = i => { const p = m.P[i], o = i === me ? D.PLR.b : (D.mate(m.who[i]) || {}).p, H = o && o.f ? o.f.H || 1.5 : 1.5; return this.proj(c, w, h, [p.x, p.y + H + .08, p.z]); }, H = [head(0), head(1)], a = H[me], b = H[1 - me], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 8) this.line = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (const q of [...this.L]) { if (q.life && (q.t += dt) > q.life) { q.e.remove(); this.L.splice(this.L.indexOf(q), 1); continue; } const p = H[q.i], n = q.big ? this.lift(H, q.i) : 0; q.e.style.transform = `translate3d(${clamp(p[0] + (q.dx || 0), 54, w - 54).toFixed(1)}px,${Math.max(q.big ? 150 : 90, p[1] - n).toFixed(1)}px,0)`; q.e.style.visibility = p[2] > 0 ? '' : 'hidden'; }
  }
  // 2人の印が重なるときは、奥の人のほうを上へずらす
  lift(H, i) { const d = Math.abs(H[0][0] - H[1][0]); return d > 96 || H[i][2] < H[1 - i][2] ? 0 : Math.max(0, 92 - Math.abs(H[0][1] - H[1][1])); }
  proj(c, w, h, e) { const f = c.d, r = norm(cross(f, [0, 1, 0])), u = cross(r, f), v = [e[0] - c.p[0], e[1] - c.p[1], e[2] - c.p[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], T = Math.tan(c.fov / 2), x = (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / (z * T * w / h), y = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * T); return [(x * .5 + .5) * w, (.5 - y * .5) * h, z]; }
  // 出した手・向きを頭の上に出す。kind: h 手・p 指す・f 顔を向ける。左右は、いまのカメラから見た向きに直す
  show(m, i, code) {
    const v = +code[1], cam = m === this.m ? this.D.last : { d: this.D.look || [0, 0, -1] }, a = m.P[i].a, mine = cam && (-Math.cos(a) * -cam.d[2] + Math.sin(a) * cam.d[0]) > 0, d = v % 2 && !mine ? 4 - v : v, pic = () => code[0] === 'h' ? hand(v) : arrow(d, code[0] === 'p' ? 'ga' : 'ga fc2');
    if (m === this.m) { const e = el('div', '', 'gbb ' + (i === m.me ? 'me' : 'op')); e.append(pic()); $('gpo').append(e); this.L.push({ e, i, big: 1, t: 0, life: 0 }); return; } const q = this.D.mate(m.who[i]); if (!q || q.away) return; const l = q.lab; l.q.textContent = ''; l.q.className = 'ic gic'; l.q.append(pic()); l.q.hidden = false; q.sayT = 2.2;
  }
  pop(m, i, t, k = '') { const e = el('span', t, 'gpp ' + k); $('gpo').append(e); this.L.push({ e, i, t: 0, life: 1, dx: Math.random() * 40 - 20 }); }
  hurt(i) { const s = this.S[i === this.m.me ? 0 : 1].p; s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit'); }
  // まわりから見ている格闘の体力。名札の下に細く出す
  bar(q, v) { if (!q) return; const l = q.lab; if (v === null) { if (l.hp) { l.hp.remove(); l.hp = null; } return; } if (!l.hp) { l.hp = el('i', '', 'thp'); l.hp.append(el('i')); l.e.append(l.hp); } l.hp.firstChild.style.transform = `scaleX(${v.toFixed(2)})`; }

  // キーボード。使ったら true
  key(k, on) {
    const D = this.D, m = this.m; if (this.a.sheet === 'gs') return false; if (!m) { if (on && D.inn && (k === 'y' || k === 'n')) { D.reply(k === 'y' ? 1 : 0, 'no'); return true; } return false; }
    if (m.ph === 'end') { if (on && !this.fin && !$('ge').hidden) { if (k === 'enter' && !$('gag').disabled) $('gag').click(); if (k === 'escape') D.leave(); } return true; } if (on && k === 'escape') { D.leave(); return true; } if (m.F) { const c = { j: 'p', z: 'p', k: 'k', x: 'k', i: 's', ' ': 's' }[k]; if (c && on) D.hit(c); if (k === 'l' || k === 'c') D.guard(on); return k !== 'f'; }
    if (on && m.ph === 'rd') { if (m.k === 'r' && /^[123]$/.test(k)) this.choose(+k - 1); else if (m.k === 'h') { const v = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 }[k]; if (v !== undefined) this.choose(v); } else if (m.k === 'q' && /^( |enter|j)$/.test(k)) this.tap(); } return k !== 'f';
  }
}

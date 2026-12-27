// 星船オーロラ号の待合室：仲間を待つ、席と難しさを決める、園のみんなに呼びかける、出発する。結果を受け取り、本日の上位チームを覚える。
// 飛んでいるあいだの画面は crew.js。「ひとりで歩く」のときと、つながっていないときは、進行役（crew-core.js）もこちらで動かす
import { SEATS, LEVELS, T3 } from './crew-rules.js';
import { Flight } from './crew-core.js';
import { face } from './roster.js';
import { nameCut, jday, parkName } from './share.js';
const $ = id => document.getElementById(id), el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; }, cut = (e, t) => { e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); return e; };
const num = n => Math.round(n).toLocaleString('ja-JP'), ALONE = 3000;
// 席の印
const ICON = ['M12 3.200a8.800 8.800 0 1 0 0 17.600a8.800 8.800 0 1 0 0-17.600M12 9.600a2.400 2.400 0 1 0 0 4.800a2.400 2.400 0 1 0 0-4.800M12 3.200v6.400M4.400 16.400l5.500-3.200M19.600 16.400l-5.500-3.200', 'M12 3v5M12 16v5M3 12h5M16 12h5M12 6.500a5.500 5.500 0 1 0 0 11a5.500 5.500 0 1 0 0-11', 0, 0, 'M12 3l7.500 2.600v5.600c0 4.600-3.100 7.900-7.500 9.800c-4.400-1.900-7.500-5.200-7.500-9.800V5.600zM12 7.500v9M8.300 11.500h7.400', 'M14.800 6.200a4.400 4.400 0 0 0-5.600 5.600L3.500 17.500l3 3l5.700-5.700a4.400 4.400 0 0 0 5.600-5.600l-2.900 2.900l-2.700-.300l-.300-2.700z'];
ICON[2] = ICON[3] = ICON[1];
const svg = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };

export class Hall {
  // on: Online（接続と人の表示のまとめ役）
  constructor(on) { this.on = on; this.L = []; this.loc = null; this.top = []; this.topD = 0; this.want = null; this.no = new Map(); this.card = ''; this.n = -1; this.lv = this.rec().v || 0; setInterval(() => this.tick(), 250); }
  get a() { return this.on.a; }
  get solo() { return this.on.mode === 'solo' || !this.on.on; }
  get id() { return this.loc ? 1 : this.on.net.i; }
  get SF() { return this.a.SF; }
  rec() { const o = this.on.a.mem.get('crew'); return o && typeof o === 'object' ? o : {}; }
  now() { return this.loc ? Date.now() : this.on.net.now(); }
  mine() { return this.loc || this.L.find(v => v.l.some(q => q[0] === this.id)) || null; }
  seat(v) { const q = v && v.l.find(q => q[0] === this.id); return q ? q[1] : -1; }
  who(i) { if (i === this.id) return { k: this.a.opt.who, n: this.on.name, me: 1 }; const m = this.on.mates.M.get(i); return m ? { k: m.k, n: m.away ? '（表示していません）' : m.name } : { k: 'm01', n: '' }; }
  send(o) { this.on.net.send({ t: 'sf', ...o }); }

  // ============ 待合室に入る・出る ============
  // 受付で声をかけたとき。まだなら乗組員に加わり、待合室の画面を開く
  enter() { this.ask(); const v = this.mine(); if (v) { if (v.st === 'f' && !this.loc) return this.send({ q: 'full' }); return this.a.open('cr'); } this.join({}, 1); }
  // again: 降りた船にもう一度乗る。もうなければ、ほかの船か新しい船で待つ
  join({ again, ...o }, show) {
    this.show = show; if (this.solo) { this.loc = { d: 1, st: 'w', lv: this.lv, at: 0, l: [[1, o.s >= 0 ? o.s : 1]] }; return this.changed(); } this.want = { t: performance.now(), s: again ? o.s : undefined }; this.send({ q: 'in', lv: this.lv, ...o });
  }
  quit() { const v = this.mine(); this.want = null; if (this.loc) { clearTimeout(this.tm); this.loc = null; this.changed(); } else if (v) this.send({ q: 'out' }); if (this.a.sheet === 'cr') this.a.open(null); }
  sit(s) { const v = this.mine(); if (!v || v.l.some(q => q[1] === s)) return; if (this.loc) { v.l[0][1] = s; this.changed(); } else this.send({ q: 'seat', s }); this.a.snd.ship('tap', 1); }
  level(k) { const v = this.mine(); if (!v || v.st !== 'w') return; this.lv = k; this.a.mem.set('crew', { ...this.rec(), v: k }); if (this.loc) { v.lv = k; this.changed(); } else this.send({ q: 'lv', v: k }); }
  start() { const v = this.mine(); if (!v) return; if (v.st === 'c') { if (this.loc) { clearTimeout(this.tm); v.st = 'w'; this.changed(); } else this.send({ q: 'hold' }); return; } if (this.loc) { v.st = 'c'; v.at = Date.now() + ALONE; this.tm = setTimeout(() => this.alone(), ALONE); this.changed(); } else this.send({ q: 'go' }); }
  // ひとりのとき：進行役を、この画面の中で動かす
  alone() {
    const v = this.loc; if (!v) return; if (!this.a.playing) { this.loc = null; return this.changed(); } const me = this.a.opt.who, used = new Set([me]), s0 = v.l[0][1], seats = SEATS.map((q, s) => { if (s === s0) return { i: 1, k: me, n: this.on.name }; const k = q.cpu.find(k => !used.has(k)) || q.cpu[0]; used.add(k); return { i: 0, k, n: '' }; });
    const F = new Flight({ seed: Math.floor(Math.random() * 1e6), lv: v.lv, at: 4500, seats, now: () => F.lc || 0, send: o => this.SF && this.SF.recv(JSON.parse(JSON.stringify(o))), done: r => this.SF && this.SF.recv({ q: 'end', ...r, rank: 0 }) }); F.lc = 0; v.st = 'f'; this.changed(); this.a.fly({ d: 1, ...F.full() }, 1, () => F.lc, F);
  }

  // ============ 届いた知らせ ============
  hello(o) {
    const S = this.SF, fly = S && S.mode && !S.F && !S.over, l = this.loc, back = l && l.st !== 'f' ? { s: l.l[0][1] } : null; if (back) { clearTimeout(this.tm); this.loc = null; } this.L = o && o.l || []; this.tops(o && o.top); if (fly) { const v = this.L.find(v => v.d === S.d); if (v && v.st === 'f' && this.g === this.on.net.g) this.send({ q: 'in', d: S.d, s: S.me }); else S.leave(0, 'つなぎ直しているあいだに、飛行が終わりました。'); } else if (this.kept && this.g === this.on.net.g && performance.now() - this.kept.t < 9e4) { const v = this.L.find(v => v.d === this.kept.d); this.join(v ? { d: v.d, s: this.kept.s } : { s: this.kept.s }); } else if (back) this.join(back); this.kept = null; this.g = this.on.net.g; this.changed();
  }
  // 船を降りたとき
  left() { this.loc = null; this.want = null; this.changed(); }
  // 回線が切れた。待っている席は、つながりなおしたら取り直す
  off() { const v = this.loc ? null : this.mine(); if (v && v.st !== 'f') this.kept = { d: v.d, s: this.seat(v), t: performance.now() }; this.L = []; this.want = null; this.changed(); }
  clear() { clearTimeout(this.tm); this.loc = this.kept = this.want = null; this.L = []; this.top = []; this.hide(); this.changed(); }
  // 園を組み立て直したあと、飛んでいるはずの船に戻る
  resume() { const v = this.mine(); if (v && v.st === 'f' && !this.loc) this.send({ q: 'full' }); else if (this.loc && this.loc.st === 'f') { this.loc = null; } this.changed(); }
  msg(o) {
    const on = this.on, S = this.SF; if (o.q === 's' || o.q === 'end') { if (S && S.P0 && !S.F) { S.recv(o); } return; }
    if (o.q === 'w') { const was = this.mine(); this.L = o.l; const v = this.mine(); if (v && this.want) { this.want = null; if (this.show && this.a.playing && v.st !== 'f') { this.show = 0; this.a.open('cr'); } } if (v && was && was.d === v.d && v.st !== 'f') for (const [i] of v.l) if (i !== this.id && !was.l.some(q => q[0] === i)) { const m = this.who(i); this.a.snd.ship('join', 1); if (this.a.sheet !== 'cr') on.feed(`${nameCut(m.n)}さんが、|星船の乗組員に|加わりました`, m.k); } if (was && was.st === 'w' && v && v.st === 'c' && was.d === v.d) this.a.snd.ship('ready', .7); this.changed(); }
    else if (o.q === 'go') { this.hide(); if (S && S.mode && S.d === o.d) S.arm(o, on.net.i, () => on.net.now()); else if (this.a.playing) this.a.fly(o, on.net.i, () => on.net.now()); }
    else if (o.q === 'call') this.called(o); else if (o.q === 'rang') on.feed(o.n ? `${o.n}人に、|仲間を待っていると|知らせました` : 'いま、|知らせる相手が|いません'); else if (o.q === 'held') { const m = this.who(o.i); if (!m.me) on.feed(`${nameCut(m.n)}さんが、|「まだ待つ」を|押しました`, m.k); }
    else if (o.q === 'no') { const w = this.want; this.want = null; if (o.y === 'gone' && w && w.s >= 0) return this.join({ s: w.s }, 1); const t = { gone: 'その船は、もうありません。', many: 'いま、船がすべて出ています。少し待ってから、もう一度お試しください。', full: 'その船は、満員です。', wait: '呼びかけは、30秒に1回です。', stop: '飛行を続けられなくなりました。' }[o.y]; if (o.y === 'stop' && S && S.mode) S.leave(0, t); else { this.a.tip(t || '乗れませんでした。', 5000); if (o.y === 'gone' && this.a.sheet === 'cr' && !this.mine()) this.a.open(null); } }
    else if (o.q === 'res') { this.tops(o.top); if (o.m.includes(on.net.i) || !o.win || !o.m.length) return; const L = o.m.map(i => this.who(i)).filter(q => q.n && q.n[0] !== '（'); if (L.length) on.feed(`${nameCut(L[0].n)}さん${o.m.length > 1 ? 'たち' : ''}の星船が、|星を取り返しました${o.rank === 1 ? '。|本日の1位です' : ''}`, L[0].k); }
  }
  // だれかが仲間をさがしている
  called(o) {
    const m = this.on.mates.M.get(o.i), a = this.a, L = a.PLR; if (!m || m.away || a.opt.game === false || (this.no.get(m.name) || 0) > performance.now() || this.mine()) return; if (!a.playing || a.sheet || L.ride || this.on.duel.mine || this.on.duel.ask || this.on.duel.inn || this.card) { if (a.playing) this.on.feed(`${m.cut}さんが、|星船の仲間を|さがしています`, m.k); return; }
    const c = $('cq'); c.textContent = ''; const t = el('div', '', 'two'), y = el('button', '待合室へ行く'), n = el('button', '今はやめる'); y.onclick = () => { this.hide(); this.visit(o.d); }; n.onclick = () => { this.no.set(m.name, performance.now() + 24e4); this.hide(); }; t.append(y, n); c.append(face(m.k), cut(el('p'), `${m.cut}さんが、|星船の仲間を|さがしています`), t); c.hidden = false; this.card = 'call'; clearTimeout(this.cT); this.cT = setTimeout(() => { if (this.card === 'call') this.hide(); }, 15e3); a.snd.ship('call', 1);
  }
  visit(d) { const r = this.a.W.rides.find(r => r.id === 'crew'); this.a.travel(r.x, r.y, r.z, r.out, () => this.join({ d }, 1)); }
  hide() { $('cq').hidden = true; this.card = ''; }

  // ============ 画面 ============
  changed() { const v = this.mine(); if (!v && this.a.sheet === 'cr') this.a.open(null); if (this.loc && this.show && v.st === 'w') { this.show = 0; this.a.open('cr'); } this.n = -1; this.tick(); if (this.a.sheet === 'cr') this.ui(); }
  // 秒読みと、待っているあいだの札
  tick() {
    const c = $('cwc'), v = this.mine(), S = this.SF, on = v && v.st !== 'f' && !(S && S.mode) && this.a.playing; if (this.want && performance.now() - this.want.t > 4000) { this.want = null; } c.hidden = !on; if (!on) { if (this.card === 'count') this.hide(); return; } const n = v.st === 'c' ? Math.max(0, Math.ceil((v.at - this.now()) / 1000)) : 0, t = n ? `出発まで ${n}` : `待合室 ${v.l.length}/6人`; if (c.lastElementChild.textContent !== t) c.lastElementChild.textContent = t; if (n === this.n) return; const was = this.n; this.n = n; if (n && n <= 3 && was > n) this.a.snd.ship('count', .7);
    if (this.a.sheet === 'cr') this.main(v, n); if (v.st === 'c' && this.a.sheet !== 'cr') { if (this.card !== 'count') { const q = $('cq'); q.textContent = ''; const w = el('div', '', 'two one'), b = el('button', 'まだ待つ'); b.onclick = () => this.start(); w.append(b); q.append(el('big'), cut(el('p'), '星船オーロラ号が、|まもなく出発します。|席へ移ります'), w); q.hidden = false; this.card = 'count'; } $('cq').firstElementChild.textContent = n; } else if (this.card === 'count') this.hide();
  }
  main(v, n) { const b = $('crg'); b.textContent = v.st === 'c' ? `まだ待つ（あと${n}秒）` : v.l.length < 6 ? `この${v.l.length}人とCPUで出発する` : 'みんなで出発する'; if (v.l.length === 1 && v.st !== 'c') b.textContent = 'CPUの仲間と出発する'; b.dataset.c = v.st === 'c' ? 1 : 0; }
  ui() {
    const v = this.mine(), a = this.a; if (!v) return; const n = v.l.length, me = this.seat(v), first = v.l[0][0] === this.id, wait = v.st === 'w'; $('crn').textContent = this.loc ? 'ひとりで乗る' : `待合室　${n}/6人`; $('crw').textContent = v.st === 'c' ? 'まもなく出発します。まだ仲間を待つときは、「まだ待つ」を押してください。' : this.loc ? '6つの席のうち、好きな席を選んでください。ほかの席には、CPUの仲間が座ります。飛んでいるあいだも、CPUの席に移れます。' : n === 1 ? '仲間が来るまで、いつまでも待てます。この画面を閉じて、園内を歩いて待っても大丈夫です。集まらない席には、CPUの仲間が座ります。' : `${n}人います。だれかが出発を押すと、10秒の秒読みが始まります。空いた席には、CPUの仲間が座ります。`;
    // ほかの船
    const V = $('crv'); V.textContent = ''; if (!this.loc) for (const o of this.L) { if (o.d === v.d || o.st === 'e' || !o.l.length || o.l.length >= 6) continue; const b = el('button'), f = el('span', '', 'fs'), d = el('span', '', 'nm'); for (const [i] of o.l.slice(0, 3)) f.append(face(this.who(i).k)); d.append(el('b', o.st === 'f' ? 'いま飛んでいる船に乗る' : 'もう1つの待合室へ移る'), el('span', `${o.l.length}人・${LEVELS[o.lv].n}${o.st === 'f' ? '・途中から、CPUの席を代わります' : ''}`)); b.append(f, d); b.onclick = () => { if (o.st === 'f') a.open(null); this.join({ d: o.d }, o.st !== 'f'); }; V.append(b); } V.style.marginBottom = V.children.length ? '12px' : '0';
    const S = $('crs'); S.textContent = ''; SEATS.forEach((q, s) => { const o = v.l.find(e => e[1] === s), p = o && this.who(o[0]), b = el('button', '', 'crb' + (o ? ' on' : '') + (s === me ? ' me' : '')), d = el('span', '', 'nm'); let i; if (p) i = face(p.k); else { i = el('span', '', 'ro'); i.append(svg(ICON[s])); } d.append(el('b', q.n)); const w = el('span'); if (s === me) w.textContent = 'あなたの席'; else if (p) cut(w, nameCut(p.n)); else w.textContent = q.d; d.append(w); b.append(i, d); b.disabled = !!o; b.setAttribute('aria-label', o ? `${q.n}：${s === me ? 'あなたの席' : p.n}` : `${q.n}の席に座る。${q.d}`); b.onclick = () => this.sit(s); S.append(b); });
    const l = $('crl'); l.firstElementChild.textContent = first ? '難しさ' : `難しさ（${this.who(v.l[0][0]).n}さんが決めます）`; const g = l.lastElementChild; g.textContent = ''; LEVELS.forEach((q, i) => { const b = el('button'); b.append(el('span', q.n), el('small', q.d)); b.setAttribute('aria-pressed', i === v.lv); b.disabled = !first || !wait; b.onclick = () => this.level(i); g.append(b); });
    const t = $('crt'); t.hidden = !(a.touch && 'DeviceOrientationEvent' in window); if (!t.hidden) { const g = t.lastElementChild; g.textContent = ''; for (const [x, k] of [['なし', false], ['あり', true]]) { const b = el('button', x); b.setAttribute('aria-pressed', !!a.mem.get('tilt', false) === k); b.onclick = () => this.tilt(k); g.append(b); } }
    const C = $('crc'); C.textContent = ''; const add = (x, f) => { const b = el('button', x); b.onclick = f; C.append(b); return b; }; C.hidden = !!this.loc; if (!this.loc) { add('みんなに呼びかける', () => this.send({ q: 'call' })).disabled = n >= 6; add('園内を歩いて待つ', () => a.open(null)); if (n > 1 && wait) add('別の船で待つ', () => this.join({ d: -1 }, 1)); if (this.on.mode === 'prv') add('友だちを招待する', () => { a.open(null); a.open('ev'); }); } this.main(v, this.n > 0 ? this.n : Math.max(0, Math.ceil((v.at - this.now()) / 1000)));
  }
  // スマホの動きで見回す。端末によっては、押したときに許可をたずねる（ページを開くたびに要るので、受付でも頼む）
  ask() { const D = window.DeviceOrientationEvent; if (this.a.touch && this.a.mem.get('tilt', false) && D && D.requestPermission) D.requestPermission().catch(() => { }); }
  async tilt(k) { let ok = k; if (k) try { const D = window.DeviceOrientationEvent; if (D && D.requestPermission) ok = await D.requestPermission() === 'granted'; } catch (_) { ok = false; } this.a.mem.set('tilt', ok); if (k && !ok) this.a.tip('この端末では、動きを使えませんでした。指で向きを変えて遊べます。', 5000); this.ui(); }
  build() { $('cwc').onclick = () => { if (this.a.playing) this.a.open('cr'); }; $('crg').onclick = () => { const v = this.mine(); if (v) this.start(); }; $('crx').onclick = () => this.quit(); }

  // ============ 結果と、本日の上位チーム ============
  // 飛行が終わったとき。コインを渡し、自分の記録と比べる
  onEnd(o) {
    const r = this.rec(), B = Array.isArray(r.b) ? r.b : [0, 0, 0], old = B[o.lv] || 0, a = this.a, coin = o.win ? LEVELS[o.lv].pay : o.T > T3 ? 4 : 2; if (o.win && o.p > old) B[o.lv] = o.p; a.mem.set('crew', { ...r, v: o.lv, b: B, n: (r.n || 0) + 1, w: (r.w || 0) + (o.win ? 1 : 0) }); this.on.pop.earn(coin, '', 1); const alone = !!this.loc; if (alone && o.win) this.keep(o); this.loc = null; this.changed();
    return { coin, best: o.win ? o.p > old ? old ? '更新！' : 'はじめての記録' : num(old) + '点' : old ? num(old) + '点' : '', rank: !o.win || alone ? '' : o.rank ? o.rank === 1 ? 'きょう、|この園で|1位のチームです。' : `きょう、|この園で|${o.rank}位のチームです。` : '上位10チームには、|あと少しでした。' };
  }
  tops(l) { this.top = Array.isArray(l) ? l : []; this.topD = jday(this.on.net.now()); }
  keep(o) { const m = this.a.mem, d = jday(Date.now()), t = m.get('crewday'), l = t && t.d === d && Array.isArray(t.l) ? t.l : []; l.push({ p: o.p, lv: o.lv, m: [[this.a.opt.who, this.on.name]] }); l.sort((a, b) => b.p - a.p); l.length = Math.min(l.length, 5); m.set('crewday', { d, l }); }
  // ドームの掲示板に出す内容。「隠す」にした人の名前は出さない
  ranking() { const on = this.on, solo = on.mode === 'solo', day = jday(solo ? Date.now() : on.net.now()), t = solo ? this.a.mem.get('crewday') : { d: this.topD, l: this.top }, L = t && t.d === day && Array.isArray(t.l) ? t.l : []; return { park: solo ? 'ひとりで散歩' : on.topG ? parkName(on.topG) : '', solo: solo ? 1 : 0, day, list: L.slice(0, 5).map(q => ({ p: q.p, lv: LEVELS[q.lv] ? LEVELS[q.lv].n : '', n: q.m.length, me: q.m.some(m => m[1] === (solo ? on.name : on.nick)) ? 1 : 0, m: q.m.map(([k, n]) => on.hid(n) ? ['', ''] : [k, n]) })) }; }
  // 待合室の大画面に出す内容
  board() { const v = this.L.filter(v => v.st === 'w' || v.st === 'c').sort((a, b) => b.l.length - a.l.length)[0] || (this.loc && this.loc.st !== 'f' ? this.loc : null), f = this.L.filter(v => v.st === 'f').length; return { st: v ? v.st : f ? 'f' : '', lv: v ? LEVELS[v.lv].n : '', at: v && v.st === 'c' ? v.at : 0, f, l: v ? v.l.map(([i, s]) => { const q = this.who(i); return [q.n[0] === '（' ? '' : q.k, q.n[0] === '（' ? '' : q.n, s]; }) : [] }; }
}

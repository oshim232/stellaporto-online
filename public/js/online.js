// いっしょに歩くしくみのまとめ役：接続と人の表示をつなぎ、名前・しぐさ・園の人たち・招待の画面を受け持つ
import { Net } from './net.js';
import { keep } from './hira.js';
import { Mates, seatUp } from './mates.js';
import { HEAD, TAIL, NAME, ACTS, WORDS, SAY, mime, CAP, DAY, CHAP, chapter, okPark, nameFix, nameAuto, nameCut, parkName, clock, jday } from './share.js';
import { face, nameOf } from './roster.js';
import { Duels } from './duel.js';
import { game } from './duel-rules.js';
import { Hall } from './crew-ui.js';
import { Follow } from './follow.js';
import { Treats } from './treat.js';
import { Party } from './party.js';
const $ = id => document.getElementById(id), pick = L => L[Math.floor(Math.random() * L.length)], ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
const el = (t, x, k) => { const e = document.createElement(t); if (x !== undefined && x !== '') e.textContent = x; if (k) e.className = k; return e; };
// 折り返してよい所（|）に wbr を入れて書く
const cut = (e, t) => { e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); return e; };
const ICON = { wave: 'M7 12V6.8a1.3 1.3 0 0 1 2.6 0V11m0-5.8a1.3 1.3 0 0 1 2.6 0V11m0-4.6a1.3 1.3 0 0 1 2.6 0V12m0-2.8a1.2 1.2 0 0 1 2.4 0V15c0 3.4-2.3 6-5.8 6-2.6 0-4-1.1-5.3-3.2L3.8 14c-.8-1.4.9-2.6 2-1.4L7 14M19 3.4a6 6 0 0 1 2.4 3.4', cheer: 'M12 9.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM4.5 3.5l4 7.5v9.5M19.5 3.5l-4 7.5v9.5M8.5 15h7', clap: 'M8.2 20.5 4.4 15c-1-1.6 1-3 2.1-1.6l1.7 2V7.6a1.4 1.4 0 0 1 2.8 0v5M15.8 20.5l3.8-5.5c1-1.6-1-3-2.1-1.6l-1.7 2V7.6a1.4 1.4 0 0 0-2.8 0v5M12 1.8v2M6.8 3.2l1 1.6M17.2 3.2l-1 1.6', bow: 'M17.2 9.6a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM14.5 9 8 11.5V21M12 10.2l1.5 5.3M4.5 4.5c1.6-1.6 4-2.2 6-1.6M4.2 1.8v3h3', point: 'M3.5 9.5h11a1.6 1.6 0 0 1 0 3.2H11M3.5 9.5v8.8h7.8c1.8 0 3-1 3.2-2.6l.4-3M17.8 7.2 21.5 11l-3.7 3.8', photo: 'M4 7.5h3.4L9 5h6l1.6 2.5H20V19H4zM12 16.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z', dance: 'M12.4 6.4a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2zM5 5.5l4.6 3.6 3.2-.4 5.2-4M12 9l-1.2 5 3.6 2.6-1.8 5M10.8 14 6.5 18.5M20.5 12v5.2a1.6 1.6 0 1 1-1.4-1.6', heart: 'M12 20S3.8 15 3.8 9.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8.2 1.8C20.2 15 12 20 12 20z' };
const svg = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };

export class Online {
  // a: 本体の道具箱 { opt, mem, snd, get R W PE PLR DV fx sheet hour, open, travel, tip, show, zone(p), setHour, goTime, weather, facing, calm }
  constructor(a) {
    this.a = a; this.mode = 'solo'; this.sky = null; this.top = []; this.topD = 0; this.topG = ''; this.nick = ''; this.skip = new Set(); this.gone = new Map(); this.skT = 0; this.seed = 0; this.res = null; this.ch = -1; this.ui = false; this.wait = null;
    const n = a.mem.get('name'); this.name = nameFix(Array.isArray(n) ? (HEAD[n[0]] || '') + (TAIL[n[1]] || '') : n) || nameAuto(); keep(this.name); if (this.name !== n) a.mem.set('name', this.name); const h = location.hash.slice(1); this.inv = okPark(h) ? h : '';
    this.mates = new Mates($('tags'), k => svg(ICON[k])); this.net = new Net({ state: (s, w) => this.state(s, w), hello: o => this.hello(o), msg: o => this.msg(o), batch: L => this.mates.batch(L) }, () => ({ k: a.opt.who, n: this.name, c: this.pop ? this.pop.worn : 0, w: this.shop ? this.shop.w || 0 : 0, sh: 1, ...this.fol.hi() })); this.fol = new Follow(this); // ついていく・追いはらう
    this.duel = new Duels(this); this.mates.duel = this.duel; this.hall = new Hall(this); /* 星船の待合室 */ this.treat = new Treats(this); /* おすそわけ */ this.party = new Party(this); // 相乗り
    addEventListener('hashchange', () => { const p = location.hash.slice(1); if (okPark(p) && p !== this.net.g) { this.inv = p; if (this.a.playing) this.go(p); else this.titleUI(); } });
  }
  get on() { return this.net.state === 'on'; } get live() { return this.mode !== 'solo' && this.net.off !== null; }
  bind() { const a = this.a; seatUp(a.W); this.mates.bind(a); this.duel.bind(); this.fol.bind(); this.treat.bind(); this.party.bind(); { const L = a.PLR, f = L.lead; L.lead = () => this.treat.lead() || f(); } this.seed = 0; }
  // --- 入園と退園 ---
  begin(mode) { this.hall.clear(); this.fol.leave(); this.want = mode === 'new' ? this.fresh() : mode === 'inv' ? this.inv : 'auto'; this.mode = mode === 'solo' ? 'solo' : this.want[0] === 'f' ? 'prv' : 'pub'; if (mode === 'solo') { this.net.leave(); this.state('off'); return Promise.resolve(); } this.net.enter(this.want); return Promise.race([new Promise(r => { this.wait = r; }), new Promise(r => setTimeout(r, 1500))]); }
  fresh() { const r = crypto.getRandomValues(new Uint8Array(10)); return 'f-' + [...r].map(v => ABC[v % ABC.length]).join(''); }
  // 園を移る。'new'・'solo'・'auto'・園の名
  go(p) { this.a.open(null); this.duel.clear(); this.treat.clear(); this.party.clear(); this.hall.clear(); this.fol.leave(); this.mates.clear(); this.mates.me = null; this.top = []; this.topG = ''; this.ch = -1; const solo = p === 'solo', was = this.mode; if (!solo) { const w = p === 'new' ? this.fresh() : p; this.mode = w[0] === 'f' ? 'prv' : 'pub'; this.sky = null; this.net.enter(w); } else { this.mode = 'solo'; this.net.leave(); this.sky = null; this.feed('ひとりで|歩いています'); } if (was !== this.mode) this.a.weather(); this.bar(); }
  hello(o) {
    const first = !this.met, back = this.met === o.g; this.met = o.g; this.mode = o.g[0] === 'f' ? 'prv' : 'pub'; this.duel.clear(); this.treat.clear(); this.mates.clear(); this.mates.me = { r: 0 }; for (const p of o.l) this.enter(p, true); this.tops(o.top); this.topsW(o.air); this.topG = o.g; this.nick = o.n; this.sky = o.sky || null; this.seed = 0; this.hall.hello(o.sf); this.fol.hello(o.fl, back); this.party.hello(o.co);
    if (this.inv && this.inv !== o.g && this.inv[0] === 'v') this.feed(`招待された園は|満員でした。|${parkName(o.g)}に|入りました`); this.inv = ''; try { history.replaceState(history.state, '', o.g[0] === 'f' ? '#' + o.g : location.pathname + location.search); } catch (_) { }
    if (!back) { this.ch = -1; this.light(first || !this.a.playing); if (this.a.playing && !first) this.a.show(parkName(o.g), `${o.l.length + 1}人`); } else this.light(true);
    const L = this.a.PLR; if (L && L.ride) this.board(L.ride, true); this.net.jump = true; if (this.wait) { this.wait(); this.wait = null; } this.owed(o.g); this.bar();
  }
  state(s, why) {
    if (s !== 'on' && s !== 'wait') { this.duel.clear(); this.treat.clear(); this.party.clear(); this.hall.off(); this.mates.clear(); this.fol.by = []; } if (s === 'stop') { const T = { moved: '別の画面で開いたため、ここでは同時プレイを止めました。', full: 'この園は満員です。', park: 'この招待リンクは使えません。', many: '接続が多すぎるため、同時プレイを止めました。', version: '新しい版があります。ページを読み込み直してください。' }; this.why = T[why] || '同時プレイを止めました。'; this.a.tip(this.why, 9000); this.sky = null; if (this.wait) { this.wait(); this.wait = null; } }
    else if (why && !this.told) { this.told = 1; this.a.tip(why === 'busy' ? 'いま混み合っていて、ほかの人とつながれません。ひとりで歩きながらお待ちください。' : 'ほかの人とつながっていません。ひとりで歩けます。つながり次第お知らせします。', 9000); } if (s === 'on') { if (this.told) this.feed('つながりました'); this.told = 0; this.why = ''; } this.bar();
  }
  // --- 届いた知らせ ---
  id(d) { return d.k + d.n; }
  enter(d, quiet) { const o = this.mates.M.get(d.i), was = o && o.away, m = this.mates.add(d, quiet), k = this.id(d); if (was) this.skip.add(k); m.away = this.skip.has(k); if (d.r) this.phase(d.r); return m; } // 隠した人は、名前や姿が変わっても隠れたままにする
  phase(r) { const W = this.a.W, L = this.a.PLR; if (W && r[0] in W.sh && !(L.ride && L.ride.id === r[0])) W.sh[r[0]] = r[2]; }
  msg(o) {
    if (o.t === 'gm') return this.duel.msg(o); if (o.t === 'sf') return this.hall.msg(o); if (o.t === 'fl') return this.fol.msg(o); if (o.t === 'sh') return this.treat.msg(o); if (o.t === 'co') return this.party.msg(o); if (o.t === 'cw') return this.party.recv(o); const M = this.mates, me = this.net.i, t = Date.now();
    if (o.t === 'in') { const m = this.enter(o.p, o.q), g = this.gone.get(this.id(o.p)); this.gone.delete(this.id(o.p)); if (g) clearTimeout(g); else if (!o.q && !m.away) { this.feed(`${m.cut}さんが|来ました`, m.k); this.a.snd.tick(2); this.a.snd.pip(1320, .12, .3, .05, 'triangle', 1.002); } this.fol.meet(m); }
    else if (o.t === 'out') { const lost = this.fol.i === o.i, hush = lost || o.y; this.duel.left(o.i); const m = M.drop(o.i); if (m && !m.away) { const k = this.id(m); this.gone.set(k, setTimeout(() => { this.gone.delete(k); if (!hush) this.feed(`${m.cut}さんが|帰りました`, m.k); }, 6000)); } if (lost) this.fol.miss(); } // y: 追いはらった間柄になった（帰ったのではないので、なにも言わない）
    else if (o.t === 'me') { if (o.i === me) this.nick = o.n; else { const m = M.M.get(o.i); if (m) this.fol.named(this.enter({ i: o.i, k: o.k, n: o.n, r: m.r }, true)); } }
    else if (o.t === 'bo') { if (o.i !== me && this.heard) this.heard(o); } // ぷかぷかボートの星の数
    else if (o.t === 'pop') this.pop.seen(o);
    else if (o.t === 'wear') this.shop.seen(o);
    else if (o.t === 'yt') this.fest.seen(o);
    else if (o.t === 'do') { const m = M.act(o.i, o.e); if (m && m.on) { const p = this.a.PLR.eye || this.a.PLR.p, d = Math.hypot(m.x - p[0], m.z - p[2]); if (d < 40) { this.a.snd.pip(o.e >= SAY ? 980 : 1240, 0, .14, .06 * (1 - d / 48), 'triangle', 1.2); this.a.snd.act(mime(o.e), 1 - d / 44); } } }
    else if (o.t === 'ride') { if (o.i === me) { M.me = { r: o.r }; M.seats(); if (o.r) { this.res = o.r; this.seat(); } } else { M.ride(o.i, o.r); if (o.r) this.phase(o.r); } }
    else if (o.t === 'sky') { const w = this.sky; this.sky = { h: o.h, w: o.w, f: o.f, at: o.at }; const m = M.M.get(o.i); if (m && w && w.h !== o.h) this.feed(`${m.cut}さんが|時刻を|変えました`, m.k); this.light(false); if (this.a.sheet === 'tm') this.a.timeUI(); }
    else if (o.t === 'wing') { this.topsW(o.top); const m = M.M.get(o.i), s = Number(o.p).toLocaleString('ja-JP'); if (o.i === me) this.rankW(o); else if (m && !m.away) this.feed(`${m.cut}さんが|竜の冒険で|${s}点|${o.r === 1 ? '（この園で1位）' : ''}`, m.k); }
    else if (o.t === 'star') { this.tops(o.top); const m = M.M.get(o.i), s = Number(o.p).toLocaleString('ja-JP'); if (o.i === me) { const q = this.a.mem.get('starq'); if (q && o.p >= q.p) this.a.mem.del('starq'); this.rank(o); } else if (m && !m.away) this.feed(`${m.cut}さんが|星すくいで|${s}点|${o.r === 1 ? '（この園で1位）' : ''}`, m.k); }
    this.bar(/^(do|pop|wear|yt)$/.test(o.t));
  }
  // --- 園の時計・時刻・花火 ---
  // 自分の経過時間で進めながら、サーバーの時計へ少しずつ寄せる。大きくずれていたら飛ぶ
  clock(t0, dt) { const now = performance.now(), rd = this.pt ? Math.min((now - this.pt) / 1000, 2) : dt; this.pt = now; if (!this.live) return t0 + dt; const e = this.net.time() - t0 - rd; if (Math.abs(e) > .6) { this.a.jump(e + rd - dt); this.seed = 0; return t0 + rd + e; } return Math.max(t0 + rd * .2, t0 + rd + e * Math.min(1, rd * 3)); }
  wx() { return this.mode === 'pub' ? 'sun' : this.mode === 'prv' && this.sky ? this.sky.w : null; }
  hour() { return this.mode === 'pub' && this.net.off !== null ? CHAP[Math.max(0, this.ch)][1] : this.mode === 'prv' && this.sky ? this.sky.h : null; }
  light(now) { if (this.mode === 'pub') this.ch = chapter(this.net.now()).i; const h = this.hour(); if (h === null) return; if (this.a.weatherIs !== this.wx()) this.a.weather(); if (now) this.a.setHour(h); else this.a.goTime(h); }
  // 花火の始まり（サーバーの時刻）。打ち上げないときは 0
  show() { const now = this.net.now(); if (this.mode === 'pub') { const c = chapter(now); return c.i === CHAP.length - 1 && now > c.from + 6e3 && c.left > 5e3 ? c.from + 6e3 : 0; } return this.sky && this.sky.f && this.sky.h > 18.6 ? this.sky.at + 5e3 : 0; }
  fire(t, dark) { const s = dark ? this.show() : 0; if (!s) { this.seed = 0; return false; } if (this.net.now() < s) return false; const k = Math.floor(s / 1000) % 1e6 + 1; if (this.seed !== k) { this.seed = k; const age = Math.min((this.net.now() - s) / 1000, 1500); this.a.fx.fw.join(t - age, t, k); } return true; }
  setSky(o) { const s = this.sky || { h: 12.5, w: 'sun', f: 1 }, n = { ...s, ...o }; clearTimeout(this.skq); this.skq = setTimeout(() => this.net.send({ t: 'sky', h: n.h, w: n.w, f: n.f ? 1 : 0 }), 260); }
  // --- 乗り物 ---
  // 乗り込みの暗転が始まるときに席を頼み、明けるときに席と動きをそろえる
  board(r, again) { if (!again && this.party.took(r)) return; /* 相乗りで、席がもう決まっているとき */ r.at = r.want ? r.want(again) : 0; this.res = null; if (!this.on) return; const W = this.a.W, sh = W.sh, o = sh[r.id]; if (r.board && !again) { r.board(this.a.R.time + .36); } const h = sh[r.id] || 0; if (!again && o !== undefined) sh[r.id] = o; this.net.send({ t: 'ride', r: r.id, h: Math.round(h * 1000) / 1000, ...(r.want ? { s: r.at } : {}) }); } // s: 乗りたい席（パレードだけ）
  seat() { const r = this.a.PLR && this.a.PLR.ride, q = this.res; if (!r || !q || q[0] !== r.id) return; r.at = q[1]; if (r.id in this.a.W.sh) this.a.W.sh[r.id] = q[2]; }
  // いま飛んでいる人のなかでの番号（ひとりのときは 0）。竜の色に使う
  seatNo() { const r = this.on && this.res; if (r && r[4]) { const m = this.mates.M.get(r[3]); if (m && m.r) return m.r[1]; } /* となりの席の人は、かじ取りの人の竜に乗る */ return r && r[0] === 'wing' ? r[1] : 0; }
  unride() { this.res = null; this.party.off(); this.mates.me = { r: 0 }; this.mates.seats(); for (const r of this.a.W.rides) r.at = 0; if (this.on) this.net.send({ t: 'ride', r: 0 }); this.net.jump = true; }
  // 星すくいの得点を送る。サーバーから返事が来るまで端末に控え（starq）を残し、つながりが切れていたら、つなぎ直したときに送る
  star(p, c) { $('drr').textContent = ''; if (this.mode === 'solo') return this.keep(p); const m = this.a.mem, d = jday(this.net.now()), g = this.topG || (this.mode === 'pub' ? 'v' : this.want), o = m.get('starq'); if (!(o && o.d === d && o.g === g && o.p > p)) m.set('starq', { p, c, d, g }); if (this.on) this.net.send({ t: 'star', p, c }); }
  // 控えが残っていれば送る。友だちだけの園の記録は、同じ園にだけ送る
  owed(g) { const m = this.a.mem, o = m.get('starq'); if (!o) return; if (o.d !== jday(this.net.now())) return m.del('starq'); if (o.g === g || (o.g[0] === 'v' && g[0] === 'v')) this.net.send({ t: 'star', p: o.p, c: o.c }); }
  // --- 本日の順位（星すくいの前の電光掲示板に出す）---
  tops(l) { this.top = l || []; this.topD = jday(this.net.now()); }
  // つながっていないときの自分の記録。その日の分だけを端末に残す
  keep(p) { const m = this.a.mem, d = jday(Date.now()), o = m.get('today'), l = o && o.d === d && Array.isArray(o.l) ? o.l : []; l.push({ k: this.a.opt.who, n: this.name, p: Math.round(p) }); l.sort((a, b) => b.p - a.p); l.length = Math.min(l.length, 5); m.set('today', { d, l }); }
  hid(n) { for (const k of this.skip) if (k.slice(3) === n) return true; return false; } // 「隠す」にした名前か（姿の番号3文字のあとが名前）
  // 日付が変わったら空にする。「隠す」にした人の名前は出さない
  ranking() {
    if (this.mode === 'solo') { const day = jday(Date.now()), o = this.a.mem.get('today'); return { park: 'ひとりで散歩', solo: 1, day, list: o && o.d === day && Array.isArray(o.l) ? o.l.slice(0, 5) : [] }; }
    const day = jday(this.net.now()); return { park: this.topG ? parkName(this.topG) : '', solo: 0, day, list: this.topD === day ? this.top.slice(0, 5).map(q => this.hid(q.n) ? { k: q.k, n: '（表示していません）', p: q.p } : { k: q.k, n: q.n, p: q.p, me: q.n === this.nick ? 1 : 0 }) : [] };
  }
  // --- 竜の冒険の、本日の順位 ---
  topsW(l) { this.air = l || []; this.airD = jday(this.net.now()); }
  wing(o) { if (this.on) { this.net.send({ t: 'wing', p: o.pt, c: o.n }); return; } const m = this.a.mem, d = jday(Date.now()), q = m.get('todayw'), l = q && q.d === d && Array.isArray(q.l) ? q.l : []; l.push({ k: this.a.opt.who, n: this.name, p: Math.round(o.pt) }); l.sort((a, b) => b.p - a.p); l.length = Math.min(l.length, 5); m.set('todayw', { d, l }); }
  rankW(o) { const e = $('wrr'), b = o.top[0]; cut(e, o.r === 1 ? 'きょう、|この園で|1位です。' : `${o.r ? `きょう、|この園で|${o.r}位です。` : '上位10人には|あと少しでした。'}|1位は${nameCut(b.n)}さんの|${Number(b.p).toLocaleString('ja-JP')}点。`); }
  riders() {
    if (this.mode === 'solo') { const day = jday(Date.now()), o = this.a.mem.get('todayw'); return { park: 'ひとりで散歩', solo: 1, day, list: o && o.d === day && Array.isArray(o.l) ? o.l.slice(0, 5) : [] }; }
    const day = jday(this.net.now()); return { park: this.topG ? parkName(this.topG) : '', solo: 0, day, list: this.airD === day ? (this.air || []).slice(0, 5).map(q => this.hid(q.n) ? { k: q.k, n: '（表示していません）', p: q.p } : { k: q.k, n: q.n, p: q.p, me: q.n === this.nick ? 1 : 0 }) : [] };
  }
  rank(o) { const e = $('drr'), b = o.top[0]; cut(e, o.r === 1 ? 'きょう、|この園で|1位です。' : `${o.r ? `きょう、|この園で|${o.r}位です。` : '上位10人には|あと少しでした。'}|1位は${nameCut(b.n)}さんの|${Number(b.p).toLocaleString('ja-JP')}点。`); }
  // --- 毎コマ ---
  tick(dt, T, cam, cover) {
    if (this.mode === 'solo') { this.mates.update(dt, Date.now(), T, cam, cover); this.fol.cards(performance.now()); /* ひとりのときも、パレードの札は出す */ return; } const L = this.a.PLR; if (!L.ride && this.a.playing) this.net.move(L.p, L.face, L.v, L.v > 3); else if (L.ride && L.ride.id === 'wing' && this.a.WG && this.a.WG.mode) { const g = this.a.WG; if (!g.mir) this.net.move(g.pos, g.f ? g.f.h : g.out, g.speed, g.dashing, 40); } /* 竜で飛んでいるあいだは、竜のいる所を送る */ else if (L.ride && L.ride.pos && this.a.playing) { const q = L.ride.pos(); this.net.move(q.p, q.a, q.v, false, 9); } /* 自分で動かすボートも同じ */ this.mates.update(dt, this.net.now(), T, cam, cover || !!this.a.sheet); if (this.a.playing) this.fol.tick(dt);
    this.skT += dt; if (this.skT > .5) { this.skT = 0; if (this.mode === 'pub' && this.net.off !== null) { const c = chapter(this.net.now()); if (c.i !== this.ch) { const f = this.ch >= 0; this.ch = c.i; this.light(!f); if (f) this.feed(['朝になりました', '昼になりました', '夕方になりました', '日が暮れました', '夜になりました。|花火が|上がります'][c.i]); if (this.a.sheet === 'tm') this.a.timeUI(); } } if (this.a.sheet === 'ev') this.where(); if (this.a.sheet === 'tm') this.left(); if (this.a.sheet === 'mp') this.dots(); }
  }
  // 近くにいる人（あいさつの相手）。ついてきている人は、いつもそばにいるので、ほかの人をさきに選ぶ
  // f: この人でもよいかを調べる関数（なければ、だれでも）
  close(p, f) { let b = null, bd = 9; for (const m of this.mates.M.values()) { if (!m.on || m.r || m.away || (f && !f(m))) continue; const d = Math.hypot(m.x - p[0], m.z - p[2]), w = d + (this.fol.by.includes(m.i) ? 1 : 0); if (d < 2.6 && w < bd && Math.abs(m.y - p[1]) < 1.6) { bd = w; b = m; } } return b; }
  act(e) { this.net.send({ t: 'do', e }); const a = this.a; a.snd.pip(e >= SAY ? 980 : 1240, 0, .14, .05, 'triangle', 1.2); a.snd.act(mime(e), 1); a.gesture(mime(e)); if (a.PLR.fp || (a.PLR.ride && !a.PLR.ride.body)) this.feed(e >= SAY ? `「${WORDS[e - SAY]}」` : `しぐさ：${ACTS[e][1]}`, a.opt.who); else this.mates.own(e); }

  // --- 画面部品 ---
  feed(t, k) { const b = $('feed'), p = el('p'); if (k) p.append(face(k)); p.append(cut(el('span'), t)); b.append(p); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => { p.classList.add('off'); setTimeout(() => p.remove(), 500); }, 6200); }
  bar(small) { const n = this.mates.size + 1, s = this.net.state, e = $('pc'), T = this.mode === 'solo' ? 'ひとり' : s === 'on' ? `${n}人` : s === 'stop' ? '同時プレイ停止中' : s === 'again' || s === 'away' ? 'つなぎ直しています' : 'つないでいます'; if (e.lastChild.textContent !== T) e.lastChild.textContent = T; e.dataset.s = this.mode === 'solo' ? 'off' : s; e.setAttribute('aria-label', `この園の人たち（${T}）`); this.fol.chips(); if (this.a.sheet === 'ev' && !small) this.people(); }
  // 表紙：姿と名前、入り方
  titleUI() { const i = $('idc'); if (!i) return; i.textContent = ''; const d = el('span', '', 'nm'); d.append(el('small', 'あなたの姿と名前'), cut(el('b'), nameCut(this.name))); i.append(face(this.a.opt.who), d, el('span', '', 'cnw'), el('span', '変える')); if (this.pop) this.pop.coins(); $('alt').hidden = !this.a.ready; $('apub').hidden = !this.inv; $('anew').hidden = !!this.inv; }
  label() { return this.inv ? this.inv[0] === 'f' ? '友だちの園に入る' : `${parkName(this.inv)}に入る` : 'みんなの園に入る'; }
  build() {
    if (this.ui) return; this.ui = true; this.hall.build(); const a = this.a; $('pc').onclick = () => a.open('ev'); $('bact').onclick = () => a.open('sg');
    const g = $('sga'), w = $('sgw'); ACTS.forEach(([k, t], i) => { const b = el('button'); b.append(svg(ICON[k]), el('span', t)); b.onclick = () => { a.open(null); if (k === 'photo') a.photo(); else this.act(i); }; g.append(b); }); WORDS.forEach((t, i) => { const b = el('button', t); b.onclick = () => { a.open(null); this.act(SAY + i); }; w.append(b); });
  }
  // 姿と名前を選ぶ画面の、名前の部分。書いている途中の文字は送らず、決定・改行・ほかを押したときに決める
  names() {
    const i = $('ni'), count = () => { const n = [...i.value].length; $('nc').textContent = `${n}／${NAME}`; $('nc').classList.toggle('over', n > NAME); }; i.value = this.name; count(); if (i.onblur) return;
    i.oninput = count; i.onblur = () => { this.rename(i.value); count(); scrollTo(0, 0); }; i.onkeyup = e => e.stopPropagation(); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); i.blur(); } }; // 文字を書くあいだ、歩く操作に伝えない
    $('nr').onclick = () => { this.rename(nameAuto()); count(); };
  }
  // 画面を閉じるとき。端末によっては、ボタンを押しても入力欄が選ばれたまま残る
  named() { const i = $('ni'); if (document.activeElement === i) i.blur(); }
  rename(v) { const n = nameFix(v) || this.name; $('ni').value = n; if (n === this.name) return; this.name = n; keep(n); this.a.mem.set('name', n); this.titleUI(); this.a.whoUI(); clearTimeout(this.nmT); this.nmT = setTimeout(() => { if (this.on) this.net.send({ t: 'me', n: this.name }); }, 500); }
  nameOn(e) { cut(e, nameCut(this.name)); }
  who() { if (this.on) this.net.send({ t: 'me', k: this.a.opt.who }); this.titleUI(); }
  spot(m) { const W = this.a.W, D = this.duel.by.get(m.i); if (D) return game(D[0].g).n + 'で遊んでいます'; if (m.r) { const r = W.rides.find(q => q.id === m.r[0]); return r && r.id === 'parade' ? 'パレードで踊っています' : (r ? r.n : '乗り物') + 'に乗っています'; } if (!m.on) return ''; const z = this.a.zone([m.x, m.y, m.z]); return z ? z.n : '園内'; }
  // この園の人たち
  people() {
    const b = $('evl'), s = this.net.state, a = this.a; b.textContent = ''; $('evt').textContent = this.mode === 'solo' ? 'ひとりで散歩中' : this.on ? parkName(this.net.g) : '同時プレイ'; $('evn').textContent = this.mode === 'solo' ? '' : this.on ? `${this.mates.size + 1}人（${CAP}人まで）` : this.why || 'つないでいます';
    if (this.on) { const L = [...this.mates.M.values()].sort((p, q) => this.fol.by.includes(q.i) - this.fol.by.includes(p.i)); if (!L.length) b.append(el('p', this.mode === 'prv' ? 'まだほかの人はいません。招待リンクを送ると、友だちがここに来られます。' : 'まだほかの人はいません。だれかが来ると、ここに並びます。', 'none')); for (const m of L) b.append(this.person(m)); if (this.fol.by.length) b.append(el('p', '設定の「ほかの人がついてくること」を「受けない」にすると、だれもついてこなくなります。', 'none sm'));
      // 掲示板の名前は、その人が帰ったあとも1日残る。いやな名前を消せるように、いない人もここに並べる
      const day = this.topD === jday(this.net.now()), here = n => n === this.nick || L.some(m => m.n === n), old = day ? this.top.slice(0, 5).filter(q => !here(q.n)) : []; if (day) for (const t of this.hall.top.slice(0, 5)) for (const [k, n] of t.m) if (!here(n) && !old.some(q => q.n === n)) old.push({ k, n, p: t.p }); if (this.airD === jday(this.net.now())) for (const q of this.air.slice(0, 5)) if (!here(q.n) && !old.some(v => v.n === q.n)) old.push(q); if (old.length) b.append(el('h3', '園の掲示板に出ている人'));
      for (const q of old) { const off = this.hid(q.n), r = el('div', '', 'pr'), d = el('span', '', 'nm'), no = el('button', off ? '表示する' : '隠す', 'sub'); d.append(cut(el('b'), nameCut(q.n)), el('span', off ? '表示していません' : `きょう ${Number(q.p).toLocaleString('ja-JP')}点`)); no.onclick = () => { if (off) { for (const k of [...this.skip]) if (k.slice(3) === q.n) this.skip.delete(k); } else this.skip.add(q.k + q.n); this.people(); }; no.setAttribute('aria-label', off ? `${q.n}さんを掲示板に表示する` : `${q.n}さんを自分の画面の掲示板で隠す`); r.append(face(q.k), d, no); b.append(r); } }
    b.append(...this.fol.rows()); $('evi').hidden = !this.on; $('evi').onclick = () => this.share(); const O = $('evo'); O.textContent = ''; const add = (t, f) => { const q = el('button', t); q.onclick = f; O.append(q); }; if (s === 'stop' && this.mode !== 'solo') add('もう一度つなぐ', () => { try { sessionStorage.removeItem('stella.sid'); } catch (_) { } this.net.sid = this.fresh().slice(2); this.go(this.net.g || 'auto'); }); if (this.mode !== 'prv') add('友だちだけの園をつくる', () => this.go('new')); if (this.mode !== 'pub') add('みんなの園に入る', () => this.go('auto')); if (this.mode !== 'solo') add('ひとりで歩く', () => this.go('solo'));
  }
  // 一覧の1人分。ついてきている人は、いちばん上に並ぶ
  person(m) {
    const F = this.fol, r = el('div', '', 'pr wd'), d = el('span', '', 'nm'), w = el('span', m.away ? '表示していません' : this.spot(m)), g = el('div', '', 'bt'), tail = F.by.includes(m.i), add = (t, f, k, l) => { const q = el('button', t, k); q.onclick = f; q.setAttribute('aria-label', l); g.append(q); return q; }; w.dataset.i = m.i; d.append(cut(el('b'), m.cut), w); if (tail) d.append(el('span', 'あとについてきています', 'at')); r.append(face(m.k), d, g);
    if (F.sure === m.i) { g.className = 'bt sure'; g.append(cut(el('p'), '追いはらうと、|おたがいに|見えなくなります。|相手には|知らせません。|あとで|もどせます。')); add('やめておく', () => { F.sure = 0; this.people(); }, '', `${m.name}さんを追いはらうのをやめておく`); add('追いはらう', () => F.shoo(m.i), 'yes', `${m.name}さんを追いはらう`); return r; }
    const hide = () => { m.away = !m.away; const k = this.id(m); if (m.away) this.skip.add(k); else this.skip.delete(k); this.people(); }; if (m.away) add('表示する', hide, '', `${m.name}さんを表示する`); else { const on = F.i === m.i; add('ついていく', () => on ? (F.stop(), this.people()) : F.start(m), '', on ? `${m.name}さんについていくのをやめる` : `${m.name}さんについていく`).setAttribute('aria-pressed', on); add('そばへ', () => this.visit(m), '', `${m.name}さんのそばへ移る`); add('隠す', hide, 'sub', `${m.name}さんを自分の画面で隠す`); }
    add('追いはらう', () => { F.sure = m.i; this.people(); }, tail ? '' : 'sub', `${m.name}さんを追いはらう`); return r;
  }
  where() { for (const e of $('evl').querySelectorAll('[data-i]')) { const m = this.mates.M.get(+e.dataset.i); if (m && !m.away) { const t = this.spot(m); if (e.textContent !== t) e.textContent = t; } } }
  // そばへ行く。相手の近くの空いた所に立ち、相手のほうを向く。カメラは少し横へずらし、2人とも見えるようにする
  visit(m) { const F = this.fol, on = F.i === m.i; F.hopping = on ? 1 : 0; this.beside(m); F.hopping = 0; if (on) F.re = 1; } // ついていく相手のそばへ移るときは、ついていくのを続ける
  beside(m) { const W = this.a.W, r = m.r && W.rides.find(q => q.id === m.r[0]); if (r && r.beside && m.on) return this.a.travel(...r.exitAt(m.r[1])); if (r) return this.a.travel(r.x, r.y, r.z, 0); if (!m.on) return; for (const d of [1.8, 2.4, 1.3, 3.2]) for (let i = 0; i < 12; i++) { const b = m.a + i * 2.2, x = m.x + Math.sin(b) * d, z = m.z + Math.cos(b) * d, h = W.groundAt(x, z, m.y + .4, .8); if (h > -50 && Math.abs(h - m.y) < .7 && W.free(x, z, h, .36)) return this.a.travel(x, h, z, Math.atan2(x - m.x, z - m.z) + (this.a.PLR.fp ? 0 : innerWidth > innerHeight ? .8 : .5), () => this.a.facing(m)); } this.a.travel(m.x, m.y, m.z, m.a); }
  link() { return location.origin + '/i#' + (this.net.g || this.want || ''); } // /i は表紙と同じ。貼った先で絵が出るように、サーバーが整えて返す
  async share() { const u = this.link(), b = $('evi'), t = b.textContent, say = x => { b.textContent = x; setTimeout(() => { b.textContent = t; }, 2600); }; if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: 'ステラポルト', text: 'いっしょに園内を歩きませんか。', url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(u); say('リンクをコピーしました'); } catch (_) { say('コピーできませんでした'); $('evu').textContent = u; $('evu').hidden = false; } }
  // 時刻の画面（みんなの園では、共通の1日を見せる）
  timeUI() { const pub = this.mode === 'pub' && this.live; $('tpub').hidden = !pub; $('town').hidden = pub; $('tprv').hidden = this.mode !== 'prv' || !this.live; if (!pub) return; const O = $('tch'); O.textContent = ''; const c = chapter(this.net.now()); CHAP.forEach(([, , n], i) => { const e = el('li', n); if (i === c.i) e.setAttribute('aria-current', 'true'); O.append(e); }); $('tdy').textContent = DAY % 60 ? DAY + '分' : DAY / 60 + '時間'; this.left(); }
  left() { if (this.mode !== 'pub') return; const c = chapter(this.net.now()), m = Math.ceil(c.left / 6e4); $('tlf').textContent = `いまは${c.n}。あと${m}分で${c.next}になります。`; }
  // 地図の上の、いる人の印。「みんな」では顔を並べ、ほかでは小さな点だけ見せる
  dots() {
    const mi = $('mi'), A = this.a.AREA, L = [...this.mates.M.values()].filter(m => m.on && !m.away), w = mi.clientWidth, h = mi.clientHeight, big = this.a.mapMode === 'm'; for (const e of mi.querySelectorAll('.pt,.mt')) if (e.classList.contains('pt') === big || !L.some(m => m.i === +e.dataset.i)) e.remove();
    if (!big) { const g = mi.querySelector('.mt0'); if (g) g.remove(); for (const m of L) { let e = mi.querySelector(`.pt[data-i="${m.i}"]`); if (!e) { e = el('i', '', 'pt'); e.dataset.i = m.i; mi.append(e); } e.style.left = (m.x - A.x0) / A.w * 100 + '%'; e.style.top = (m.z - A.z0) / A.d * 100 + '%'; } return; }
    let g = mi.querySelector('.mt0'); if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); g.setAttribute('class', 'lead mt0'); mi.append(g); } g.setAttribute('viewBox', `0 0 ${w} ${h}`); g.textContent = '';
    const S = Math.min(40, w * .105), P = L.map(m => { const a = (m.x - A.x0) / A.w * w, b = (m.z - A.z0) / A.d * h, q = m.pin || [a, b - S * .9]; return { m, a, b, x: q[0], y: q[1] }; });
    for (let n = 0; n < 90; n++) { for (const p of P) { p.x += (p.a - p.x) * .03; p.y += (p.b - S * .8 - p.y) * .03; } for (let i = 0; i < P.length; i++) for (let k = i + 1; k < P.length; k++) { const p = P[i], q = P[k]; let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d < .01) { dx = Math.cos(i + k); dy = Math.sin(i + k); d = 1; } if (d < S * 1.08) { const f = (S * 1.08 - d) / 2 / d; p.x -= dx * f; p.y -= dy * f; q.x += dx * f; q.y += dy * f; } } for (const p of P) { p.x = Math.min(w - S / 2, Math.max(S / 2, p.x)); p.y = Math.min(h - S / 2, Math.max(S / 2, p.y)); } }
    for (const p of P) { const m = p.m; m.pin = [p.x, p.y]; const l = document.createElementNS(g.namespaceURI, 'path'), c = document.createElementNS(g.namespaceURI, 'circle'); l.setAttribute('d', `M${p.a.toFixed(1)} ${p.b.toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`); c.setAttribute('cx', p.a.toFixed(1)); c.setAttribute('cy', p.b.toFixed(1)); c.setAttribute('r', 3.5); c.setAttribute('fill', '#ffd35c'); g.append(l, c); let e = mi.querySelector(`.mt[data-i="${m.i}"]`); if (!e || e.dataset.k !== m.k) { if (e) e.remove(); e = face(m.k, 'button'); e.classList.add('mt'); e.dataset.i = m.i; e.dataset.k = m.k; e.onclick = () => { for (const q of mi.querySelectorAll('.mt')) q.setAttribute('aria-pressed', q === e); this.a.card(m); }; mi.append(e); } e.style.setProperty('--s', S + 'px'); e.setAttribute('aria-label', m.name); e.style.left = p.x / w * 100 + '%'; e.style.top = p.y / h * 100 + '%'; }
  }
}

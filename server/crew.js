// 星船オーロラ号の受付。待合室で仲間を待つ、席と難しさを決める、園のみんなに呼びかける、出発させる。
// 飛んでいるあいだの計算は public/js/crew-core.js。待っているだけのあいだは園が眠ってもよいように、だれがどの船のどの席かを、接続ごとの控えに残す
import { Flight } from '../public/js/crew-core.js';
import { SEATS, LEVELS } from '../public/js/crew-rules.js';

const FIRST = [1, 0, 4, 5, 2, 3], COUNT = 10e3, ALONE = 3e3, LEAD = 4500, TICK = 100, SHIPS = 4, REST = 90e3, CALL = 30e3; // はじめに勧める席の順、出発までの秒読み（2人以上・1人）、秒読みのあと時計が 0 になるまで、計算の間隔、同時に置ける船の数、終わったあと残しておく長さ、呼びかけの間隔
const day = () => Math.floor((Date.now() + 324e5) / 864e5), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

export class Fleet {
  // park: 園。L: 番号 → 船 { d 番号, st: w 待っている・c 秒読み・f 飛行中・e 終わった, lv, at 出発の時刻, F 飛行, T 予約 }。乗っている人は、園の人の控え p.f = [船, 席, 並んだ順, 難しさ] に持つ
  constructor(park) { this.park = park; this.L = new Map(); this.n = 0; this.o = 0; this.top = null; this.cool = new Map(); for (const p of park.P.values()) if (p.f) { const [d, , o, lv] = p.f; if (!this.L.has(d)) this.L.set(d, { d, st: 'w', lv }); this.n = Math.max(this.n, d); this.o = Math.max(this.o, o); } }
  crew(d) { return [...this.park.P.values()].filter(p => p.hi && p.f && p.f[0] === d).sort((a, b) => a.f[2] - b.f[2]); }
  // 園の人に見せる一覧。q の人から見えない人（追いはらった間柄の人）は抜き、その人しか乗っていない船は出さない
  view(q) { const T = this.park.tail, cut = q && T.any; return [...this.L.values()].map(v => { const C = this.crew(v.d), S = cut ? C.filter(p => !T.apart(p, q)) : C; return C.length && !S.length ? null : { d: v.d, st: v.st, lv: v.lv, at: v.st === 'c' ? v.at : 0, l: S.map(p => [p.i, p.f[1]]) }; }).filter(Boolean); }
  tell() { if (!this.park.tail.any) return this.park.tell({ t: 'sf', q: 'w', l: this.view() }); for (const [ws, p] of this.park.P) if (p.hi) this.park.put(ws, JSON.stringify({ t: 'sf', q: 'w', l: this.view(p) })); }
  // 船に、p の人から見えない人が乗っているか
  shy(p, d) { return this.park.tail.any && this.crew(d).some(q => this.park.tail.apart(p, q)); }
  to(p, o) { const w = this.sock(p); if (w) this.park.put(w, JSON.stringify({ t: 'sf', ...o })); }
  sock(p) { for (const [ws, q] of this.park.P) if (q === p) return ws; return null; }
  hold(p, f) { p.f = f; const w = this.sock(p); if (w) this.park.save(w, p); }
  msg(p, o) {
    const v = p.f && this.L.get(p.f[0]); if (o.q === 'in') return this.join(p, o); if (!v) { if (o.q === 'full') this.to(p, { q: 'no', y: 'gone' }); return; } if (o.q === 'out') return this.left(p.i, 1);
    if (v.st === 'f') { if (o.q === 'seat') { if (int(o.s, 0, 5) && v.F.sit(p.i, o.s)) { this.hold(p, [v.d, o.s, p.f[2], v.lv]); this.tell(); } } else if (o.q === 'full') this.to(p, { q: 'go', d: v.d, ...v.F.full() }); else v.F.input(p.i, o); return; }
    if (o.q === 'seat') { if (int(o.s, 0, 5) && !this.crew(v.d).some(q => q.f[1] === o.s)) { this.hold(p, [v.d, o.s, p.f[2], v.lv]); this.tell(); } }
    else if (o.q === 'lv') { if (int(o.v, 0, LEVELS.length - 1) && this.crew(v.d)[0] === p && v.st === 'w') { v.lv = o.v; for (const q of this.crew(v.d)) this.hold(q, [v.d, q.f[1], q.f[2], v.lv]); this.tell(); } }
    else if (o.q === 'go') { if (v.st !== 'w') return; const ms = this.crew(v.d).length > 1 ? COUNT : ALONE; v.st = 'c'; v.at = Date.now() + ms; clearTimeout(v.T); v.T = setTimeout(() => this.launch(v), ms); this.tell(); }
    else if (o.q === 'hold') { if (v.st !== 'c') return; clearTimeout(v.T); v.st = 'w'; this.tell(); this.each(v, { q: 'held', i: p.i }); }
    else if (o.q === 'call') { const t = Date.now(); if (t - (this.cool.get(p.s) || 0) < CALL) return this.to(p, { q: 'no', y: 'wait' }); this.cool.set(p.s, t); if (this.cool.size > 100) this.cool.delete(this.cool.keys().next().value); const on = q => q.hi && !q.f && !this.crew(v.d).some(c => this.park.tail.apart(c, q)); for (const [ws, q] of this.park.P) if (on(q)) this.park.put(ws, JSON.stringify({ t: 'sf', q: 'call', i: p.i, d: v.d })); this.to(p, { q: 'rang', n: [...this.park.P.values()].filter(on).length }); }
  }
  each(v, o) { const s = JSON.stringify({ t: 'sf', ...o }); for (const [ws, p] of this.park.P) if (p.hi && p.f && p.f[0] === v.d) this.park.put(ws, s); }
  // 船に加わる。d: 船の番号（なければ、待っている船か新しい船。-1 なら新しい船）、s: 座りたい席
  join(p, o) {
    if (p.f) { if (o.d === undefined || p.f[0] === o.d) return; this.left(p.i, 1); } let v = int(o.d, 1, 1e6) ? this.L.get(o.d) : null; if (o.d > 0 && !v) return this.to(p, { q: 'no', y: 'gone' }); if (v && this.shy(p, v.d)) return this.to(p, { q: 'no', y: 'shut' }); /* 追いはらった間柄の人とは、同じ船にしない */ if (v && v.st === 'e') { clearTimeout(v.T); v.st = 'w'; v.F = null; } // 終わった船に「もう一度」
    if (!v && o.d !== -1) v = [...this.L.values()].find(q => (q.st === 'w' || q.st === 'c') && this.crew(q.d).length < 6 && !this.shy(p, q.d)); if (!v) { if (this.L.size >= SHIPS) { const e = [...this.L.values()].find(q => q.st === 'e'); if (!e) return this.to(p, { q: 'no', y: 'many' }); this.drop(e); } v = { d: ++this.n, st: 'w', lv: int(o.lv, 0, LEVELS.length - 1) ? o.lv : 0 }; this.L.set(v.d, v); }
    if (v.st === 'f') { const S = v.F.seats, s = int(o.s, 0, 5) && !S[o.s].i ? o.s : FIRST.find(s => !S[s].i); if (s === undefined) return this.to(p, { q: 'no', y: 'full' }); this.hold(p, [v.d, s, ++this.o, v.lv]); v.F.sit(p.i, s, p.k, p.n); this.to(p, { q: 'go', d: v.d, ...v.F.full() }); return this.tell(); } // 飛行中の船に、途中から乗る
    const used = this.crew(v.d).map(q => q.f[1]), s = int(o.s, 0, 5) && !used.includes(o.s) ? o.s : FIRST.find(s => !used.includes(s)); if (s === undefined) return this.to(p, { q: 'no', y: 'full' }); this.hold(p, [v.d, s, ++this.o, v.lv]); this.tell();
  }
  drop(v) { clearTimeout(v.T); this.L.delete(v.d); }
  // 出発。人のいない席には CPU が座る
  launch(v) {
    const C = this.crew(v.d); if (!C.length) { this.drop(v); return this.tell(); } const used = new Set(C.map(p => p.k)), seats = SEATS.map((q, s) => { const p = C.find(p => p.f[1] === s); if (p) return { i: p.i, k: p.k, n: p.n }; const k = q.cpu.find(k => !used.has(k)) || q.cpu[0]; used.add(k); return { i: 0, k, n: '' }; });
    for (const p of C) this.park.duel.left(p.i, 'ride'); v.st = 'f'; v.F = new Flight({ seed: crypto.getRandomValues(new Uint32Array(1))[0] % 1e6, lv: v.lv, at: Date.now() + LEAD, seats, now: () => Date.now(), send: o => this.each(v, o), done: r => this.done(v, r) }); this.each(v, { q: 'go', d: v.d, ...v.F.full() }); this.tell(); this.run(v);
  }
  run(v) { v.T = setTimeout(() => { if (v.st !== 'f') return; try { v.F.tick(); } catch (e) { console.error('crew', e); this.each(v, { q: 'no', y: 'stop' }); this.free(v); this.drop(v); return this.tell(); } if (v.st === 'f') this.run(v); }, TICK); }
  free(v) { for (const p of this.crew(v.d)) this.hold(p, 0); }
  done(v, r) {
    const men = r.l.filter(q => q.i); let rank = 0; if (r.win && men.length) rank = this.score({ p: r.p, lv: r.lv, m: men.map(q => [q.k, q.n]) }); this.each(v, { q: 'end', ...r, rank, top: this.best() }); this.park.tell({ t: 'sf', q: 'res', win: r.win ? 1 : 0, lv: r.lv, p: r.p, m: men.map(q => q.i), rank, top: this.best() }, null, men.map(q => q.i));
    this.free(v); v.st = 'e'; v.F = null; v.T = setTimeout(() => { if (v.st === 'e') { this.drop(v); this.tell(); } }, REST); this.tell();
  }
  // やめた・帰った・つなぎ直した人の分を片づける。飛行中なら、CPU が席を代わる
  left(i, tell) { for (const p of this.park.P.values()) if (p.i === i && this.quit(p) && tell) this.tell(); }
  quit(p) { if (!p.f) return false; const v = this.L.get(p.f[0]); this.hold(p, 0); if (!v) return true; if (v.st === 'f') { v.F.leave(p.i); if (!v.F.people) this.drop(v); } else if (v.st !== 'e' && !this.crew(v.d).length) this.drop(v); return true; }
  // a の人が b の人を追いはらったとき。同じ船なら、b の人に降りてもらう
  part(a, b) { if (!a.f || !b.f || a.f[0] !== b.f[0]) return; const v = this.L.get(b.f[0]); if (v && v.st === 'f') this.to(b, { q: 'no', y: 'stop' }); this.quit(b); }
  // 姿や名前を変えたとき
  renamed(p) { const v = p.f && this.L.get(p.f[0]), s = v && v.F && v.F.seatOf(p.i); if (v && v.st === 'f' && s >= 0) Object.assign(v.F.seats[s], { n: p.n }); }
  // --- 本日の上位チーム。名前が入るので、日付が変わったら消す ---
  best() { return this.top && this.top.d === day() ? this.top.l.slice(0, 5) : []; }
  score(q) { const d = day(); if (!this.top || this.top.d !== d) this.top = { d, l: [] }; const same = v => v.lv === q.lv && v.m.length === q.m.length && v.m.every(a => q.m.some(b => a[1] === b[1])), old = this.top.l.find(same); if (old && old.p >= q.p) return this.top.l.indexOf(old) + 1; const l = this.top.l = [...this.top.l.filter(v => !same(v)), q].sort((a, b) => b.p - a.p).slice(0, 10); this.park.ctx.storage.put('crew', this.top); return l.indexOf(q) + 1; }
}

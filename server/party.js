// 相乗りの受付。乗り場で仲間を集めて、いっしょに出発する。竜では、組になった2人のあいだだけの知らせを取りつぐ。
// だれが集まっているかは、人の控え（p.co）だけに持つので、園が眠っても忘れない
import { PARTY, clock } from '../public/js/share.js';
import { room } from '../public/js/orb-rules.js';

export class Party {
  // park: 園。人の控え p に持つもの： co 集まり [乗り物, 集まりの番号, 並んだ順, 乗り場の番号]。組で乗っているときは、席 p.r の4つめに相手の番号、5つめに役目（0 かじ取り、1 となり）
  constructor(park) { this.park = park; this.rung = new Map(); }
  get all() { return [...this.park.P.values()].filter(p => p.hi); }
  to(p, o) { this.park.tail.put(p, { t: 'co', ...o }); }
  // 集まり g の顔ぶれ（来た順。先頭の人が出発を決める）
  men(g) { return this.all.filter(p => p.co && p.co[1] === g).sort((a, b) => a.co[2] - b.co[2]); }
  // p から見える集まりの一覧 [番号, 乗り物, 乗り場, [人の番号]]。追いはらった間柄の人がいる集まりは、見せない
  view(p) { const o = []; for (const g of new Set(this.all.filter(q => q.co).map(q => q.co[1]))) { const L = this.men(g); if (!L.some(q => this.park.tail.apart(p, q))) o.push([g, L[0].co[0], L[0].co[3], L.map(q => q.i)]); } return o; }
  tell() { for (const p of this.all) this.to(p, { q: 'l', l: this.view(p) }); }
  mate(p) { if (!p.r || !p.r[3]) return null; const w = this.park.tail.who(p.r[3]); return w && w.r && w.r[3] === p.i && w.r[0] === p.r[0] ? w : null; }

  msg(p, o) {
    if (o.q === 'in') this.enter(p, o); else if (o.q === 'out') { if (this.quit(p)) this.tell(); } else if (o.q === 'call') this.call(p); else if (o.q === 'go') this.go(p, o.h); else if (o.q === 'swap') this.swap(p); else if (o.q === 'spin') this.spin(p, o.v);
  }
  // 集まりをつくるか、g の集まりに加わる
  enter(p, o) {
    const k = PARTY[o.r], no = y => this.to(p, { q: 'no', y }); if (!Object.hasOwn(PARTY, o.r) || p.r) return; const n = o.n === 1 ? 1 : 0;
    if (Number.isInteger(o.g)) { const L = this.men(o.g); if (!L.length || L[0].co[0] !== o.r || L.some(q => q !== p && this.park.tail.apart(p, q))) return no('gone'); if (L.includes(p)) return; if (L.length >= k[0]) return no('full'); this.quit(p); p.co = [o.r, o.g, L[L.length - 1].co[2] + 1, L[0].co[3]]; }
    else { this.quit(p); const used = new Set(this.all.map(q => q.co && q.co[1])); let g = 1; while (used.has(g)) g++; p.co = [o.r, g, 0, n]; }
    this.park.tail.save(p); this.tell();
  }
  quit(p) { if (!p.co) return false; p.co = 0; this.park.tail.save(p); return true; }
  // 園の全員に呼びかける（30秒に1回）
  call(p) { if (!p.co) return; const now = Date.now(); if ((this.rung.get(p.s) || 0) > now) return this.to(p, { q: 'no', y: 'wait' }); this.rung.set(p.s, now + 3e4); if (this.rung.size > 200) this.rung.delete(this.rung.keys().next().value); this.park.tell({ t: 'co', q: 'call', i: p.i, g: p.co[1] }, null, this.men(p.co[1]).map(q => q.i)); }
  // 出発。同じ1台の席を、来た順に渡す
  go(p, h) {
    if (!p.co || typeof h !== 'number' || !(Math.abs(h) <= 1e6)) return; const [r, g, , n] = p.co, L = this.men(g), [, size, cars] = PARTY[r]; if (L[0] !== p || L.length < 2) return;
    const orb = r === 'orb', on = this.all.filter(q => q.r && q.r[0] === r && !orb), used = new Set(on.map(q => q.r[1])), duo = r === 'wing'; let at = null;
    if (orb && !room(this.all.filter(q => q.r && q.r[0] === r).map(q => q.r[2]), clock(Date.now()))) return this.to(p, { q: 'no', y: 'busy' }); // 天球儀は、いつも新しい台で出発する。3台とも飛んでいるときは待つ
    for (let c = 0; c < cars && !at; c++) { const s = Array.from({ length: size }, (_, i) => c * size + i).filter(s => !used.has(s)); if (s.length >= L.length && (cars === 1 || s.length === size)) at = s; } if (!at) return this.to(p, { q: 'no', y: 'busy' }); // 空いた1台がないとき
    const t = on.length ? on[0].r[2] : h; L.forEach((q, i) => { this.park.duel.left(q.i, 'ride'); this.park.treat.left(q.i, 'ride'); q.co = 0; q.r = duo ? [r, at[i], t, L[1 - i].i, i] : [r, at[i], t]; this.park.tail.save(q); });
    for (const q of L) this.park.tell({ t: 'ride', i: q.i, r: q.r }, null, q); for (const q of L) this.to(q, { q: 'go', r, n, m: L.map(v => v.i) }); this.tell();
  }
  // 竜のかじ取りを代わる。行き先を選んでいるあいだに、かじ取りの人が押す
  swap(p) { const w = this.mate(p); if (!w || p.r[0] !== 'wing' || p.r[4] !== 0) return; for (const q of [p, w]) { q.r = [...q.r]; q.r[4] = 1 - q.r[4]; this.park.tail.save(q); this.park.tell({ t: 'ride', i: q.i, r: q.r }, null, q); } }
  // カップを回す力。同じカップの人にも、まわりで見ている人にも伝える
  spin(p, v) { if (p.r && p.r[0] === 'cups' && typeof v === 'number' && Math.abs(v) <= 20) this.park.tell({ t: 'co', q: 'spin', i: p.i, c: Math.floor(p.r[1] / 3), v }, this.park.tail.sock(p), p); }
  // 組になった相手へ、そのまま取りつぐ
  relay(p, o) { const w = this.mate(p); if (w) this.park.tail.put(w, o); }
  // 降りた・帰った・つなぎ直した人の分を片づける。mute: 集まりの知らせは、あとでまとめて出す
  left(p) { const w = p.r && p.r[3] ? this.park.tail.who(p.r[3]) : null; if (w && w.r && w.r[3] === p.i) { w.r = w.r.slice(0, 3); this.park.tail.save(w); this.to(w, { q: 'bye', i: p.i }); this.park.tell({ t: 'ride', i: w.i, r: w.r }, this.park.tail.sock(w), w); } if (this.quit(p)) this.tell(); }
  // a の人が b の人を追いはらったとき
  part(a, b) { if (a.co && b.co && a.co[1] === b.co[1]) this.quit(b); if (this.mate(a) === b) this.left(a), a.r = a.r.slice(0, 3), this.to(a, { q: 'bye', i: b.i }), this.park.tail.save(a); }
}

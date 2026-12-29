// ポップコーンのおすそわけの受付。「ちょっとちょうだい」のお願いと返事を取りつぎ、受け入れた人のケースから、決まった回数だけ食べられるようにする。
// 食べてよい回数と、ケースの残りはここで数えるので、受け入れていない人のケースからは食べられない
import { BITES, TREAT, okTub, unpack } from '../public/js/share.js';

const NEAR = 4, COOL = 20e3, SULK = 300e3; // お願いや、つまむのに届く長さ（m）。断られたあと、同じ人にまた頼めるまでの長さ（3回断られたら長くする）
const at = p => p.m ? unpack(new DataView(p.m.buffer, p.m.byteOffset), 0) : null, dist = (a, b) => a && b ? Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 1.5) : 1e9;

export class Treat {
  // park: 園。asks: 返事を待っているお願い（頼んだ人の番号 → 中身）。受け入れられた分は、頼んだ人の控え p.tr に [相手の番号, 残りの回数, いつまで] で持つ（園が眠っても残る）
  constructor(park) { this.park = park; this.asks = new Map(); this.cool = new Map(); }
  to(p, o) { this.park.tail.put(p, { t: 'sh', ...o }); }
  all(o, who) { this.park.tell({ t: 'sh', ...o }, null, who); }
  who(i) { return this.park.tail.who(i); }
  full(p) { return !!(okTub(p.c) && p.c && p.c[2] > 0); }
  // いま分けられない理由。なければ ''
  bar(p, w) { return !w || w === p || this.park.tail.apart(p, w) ? 'gone' : !w.sh ? 'old' : p.r || w.r ? 'ride' : this.park.duel.on.has(p.i) || this.park.duel.on.has(w.i) ? 'busy' : !this.full(w) ? 'none' : dist(at(p), at(w)) > NEAR ? 'far' : ''; }
  msg(p, o) { if (o.q === 'ask') this.ask(p, o.i); else if (o.q === 'ans') this.answer(p, o); else if (o.q === 'stop') this.cancel(p.i, ''); else if (o.q === 'bite') this.bite(p); }
  ask(p, i) {
    if (!Number.isInteger(i)) return; const w = this.who(i), no = y => this.to(p, { q: 'no', i, y }), y = this.bar(p, w); if (y) return no(y); this.cancel(p.i, ''); for (const a of this.asks.values()) if (a.to === i) return no('busy');
    const c = this.cool.get(p.s + '>' + w.s); if (c && c.t > Date.now()) return no('wait'); this.asks.set(p.i, { to: i, T: setTimeout(() => this.cancel(p.i, 'late'), TREAT) }); this.all({ q: 'ask', i: p.i, to: i, ms: TREAT }, [p.i, i]);
  }
  // i の人が出したお願いを片づける。y: 頼んだ人へ知らせる理由（なければ知らせない）
  cancel(i, y) { const a = this.asks.get(i); if (!a) return; clearTimeout(a.T); this.asks.delete(i); if (y === 'yes') return; const w = this.who(a.to), p = this.who(i); if (w) this.to(w, { q: 'stop', i }); if (p && y) this.to(p, { q: 'no', i: a.to, y }); }
  answer(p, o) {
    const a = this.asks.get(o.i); if (!a || a.to !== p.i) return; const w = this.who(o.i); if (!w) return this.cancel(o.i, '');
    if (!o.y) { const y = o.w === 'off' || o.w === 'ride' ? o.w : 'no'; this.cancel(o.i, y); if (y === 'no') { const k = w.s + '>' + p.s, c = this.cool.get(k) || { n: 0 }; c.n++; c.t = Date.now() + (c.n > 2 ? SULK : COOL); this.cool.set(k, c); if (this.cool.size > 200) this.cool.delete(this.cool.keys().next().value); } return; }
    const y = this.bar(w, p); if (y) { this.cancel(o.i, y); return this.to(p, { q: 'off', i: o.i, y }); } this.cancel(o.i, 'yes'); this.cool.delete(w.s + '>' + p.s); w.tr = [p.i, BITES, Date.now() + TREAT * 6]; this.park.tail.save(w); this.all({ q: 'ok', i: p.i, to: w.i, n: BITES, ms: TREAT * 6 }, [p.i, w.i]);
  }
  bite(p) {
    const g = p.tr; if (!g) return this.to(p, { q: 'end', y: 'late' }); const w = this.who(g[0]), y = Date.now() > g[2] ? 'late' : this.bar(p, w); if (y === 'far') return this.to(p, { q: 'end', y, k: 1 }); if (y) { p.tr = 0; this.park.tail.save(p); return this.to(p, { q: 'end', y }); } // 離れすぎているだけなら、近づけばまた食べられる
    w.c = [w.c[0], w.c[1], w.c[2] - 1]; g[1]--; const n = w.c[2] ? g[1] : 0; if (!n) p.tr = 0; this.park.tail.save(w); this.park.tail.save(p); this.all({ q: 'ate', i: p.i, w: w.i, b: w.c, n }, [p.i, w.i]);
  }
  // 帰った・乗り物に乗った人の分を片づける
  left(i, y = 'gone') { this.cancel(i, ''); for (const [k, a] of [...this.asks]) if (a.to === i) this.cancel(k, y); for (const q of this.park.P.values()) if (q.tr && (q.i === i || q.tr[0] === i)) { q.tr = 0; this.park.tail.save(q); if (q.i !== i) this.to(q, { q: 'end', y }); } }
  // a の人が b の人を追いはらったとき
  part(a, b) { for (const [k, q] of [...this.asks]) if ((k === a && q.to === b) || (k === b && q.to === a)) this.cancel(k, 'gone'); for (const q of this.park.P.values()) if (q.tr && ((q.i === a && q.tr[0] === b) || (q.i === b && q.tr[0] === a))) { q.tr = 0; this.park.tail.save(q); this.to(q, { q: 'end', y: 'gone' }); } }
}

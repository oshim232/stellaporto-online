// 「ついていく」と「追いはらう」の受付。
// 追いはらった2人には、おたがいの様子（位置、しぐさ、乗り物、出入り、待合室、まわりで見える勝負）を、どちらにも配らない。
// 画面で隠すのではなく、ここで止めるので、追いはらわれた人の画面には、相手の居場所がそもそも届かない。
// だれを追いはらったかは、追いはらった人の端末が印で覚えていて、園に入るときに知らせてくる。サーバーには、つながっているあいだしか置かない
import { FOES, okDev, okMark } from '../public/js/share.js';

// 端末の番号を、元に戻せない短い印（11文字）に直す
export function mark(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}

export class Escort {
  // park: 園。人の控え p に持つもの： u 端末の印・no 追いはらった人の印の一覧・fx ついてこられるのを受けない・nw 「ついていく」が分かる画面・fo ついていく相手 [番号, 列の順番]
  constructor(park) { this.park = park; for (const p of park.P.values()) if (p.hi && !p.u) Object.assign(p, { u: mark('s:' + p.s), no: [], fx: 0, nw: 0, fo: 0 }); this.count(); }
  // any: 追いはらった人が、園にひとりでもいるか。いなければ、配るときに調べるのを省く
  count() { this.any = [...this.park.P.values()].some(p => p.no && p.no.length); }
  // 2人が、おたがいに見えない間柄か
  apart(a, b) { return a !== b && !!((a.no && a.no.includes(b.u)) || (b.no && b.no.includes(a.u))); }
  who(i) { for (const p of this.park.P.values()) if (p.hi && p.i === i) return p; return null; }
  sock(p) { for (const [ws, q] of this.park.P) if (q === p) return ws; return null; }
  put(p, o) { const w = this.sock(p); if (w) this.park.put(w, JSON.stringify(o)); }
  to(p, o) { this.put(p, { t: 'fl', ...o }); }
  save(p) { const w = this.sock(p); if (w) this.park.save(w, p); }
  // i の人についてきている人たち（列の順）
  tail(i) { return [...this.park.P.values()].filter(q => q.hi && q.fo && q.fo[0] === i).sort((a, b) => a.fo[1] - b.fo[1]); }
  // ついてこられている人に、いまの顔ぶれを知らせる。n: 新しくついてきた人
  report(p, n = 0) { this.to(p, { q: 'by', l: this.tail(p.i).map(q => q.i), n }); }
  // 追いはらった人のうち、いま園にいる人の印。相手からも追いはらわれているときは、いることを知らせない
  here(p) { return p.no && p.no.length ? [...new Set([...this.park.P.values()].filter(q => q.hi && q !== p && p.no.includes(q.u) && !(q.no && q.no.includes(p.u))).map(q => q.u))] : []; }
  stir(x) { if (this.any) for (const p of this.park.P.values()) if (p.hi && p !== x && p.no && p.no.includes(x.u)) this.to(p, { q: 'here', l: this.here(p) }); }

  // --- 園に入る・いなくなる ---
  enter(p, o) { p.nw = okDev(o.d) ? 1 : 0; p.u = mark(p.nw ? o.d : 's:' + (p.s || p.i + '.' + p.at)); p.no = Array.isArray(o.x) ? [...new Set(o.x.filter(okMark))].slice(0, FOES) : []; p.fx = o.f === 0 ? 1 : 0; p.fo = 0; this.count(); for (const q of this.tail(p.i)) if (p.fx || !p.nw || this.apart(p, q)) this.cut(q, 'off'); } // つなぎ直した人には、ついてきていた人がそのまま残る
  first(p) { return { by: this.tail(p.i).map(q => q.i), here: this.here(p) }; }
  // same: 同じ人が、すぐにつなぎ直したとき
  left(p, same) { const f = p.fo; p.fo = 0; if (f) { const w = this.who(f[0]); if (w) this.report(w); } if (!same) for (const q of this.tail(p.i)) { q.fo = 0; this.save(q); } if (p.hi) this.stir(p); this.count(); } // 相手がいなくなったことは、out で伝わる
  cut(q, y) { q.fo = 0; this.save(q); this.to(q, { q: 'end', y }); }

  msg(p, o) {
    if (o.q === 'on') return this.follow(p, o.i); if (o.q === 'off') { const w = p.fo && this.who(p.fo[0]); p.fo = 0; this.save(p); if (w) this.report(w); return; }
    if (o.q === 'set') { p.fx = o.y ? 0 : 1; this.save(p); if (p.fx) { const L = this.tail(p.i); for (const q of L) this.cut(q, 'off'); if (L.length) this.report(p); } return; }
    if (o.q === 'drop') { const q = this.who(o.i); if (q && q.fo && q.fo[0] === p.i) { this.cut(q, 'off'); this.report(p); } return; }
    if (o.q === 'shoo') return this.shoo(p, this.who(o.i)); if (o.q === 'back' && okMark(o.u)) this.back(p, o.u);
  }
  // --- ついていく ---
  follow(p, i) {
    const w = this.who(i), no = y => this.to(p, { q: 'no', i, y }); if (!w || w === p || this.apart(p, w)) return no('gone'); if (!w.nw) return no('old'); if (w.fx) return no('off'); // 古い画面の人には知らせが出ないので、ついていけない
    if (p.fo && p.fo[0] === i) return this.to(p, { q: 'ok', i, s: p.fo[1] }); const was = p.fo && this.who(p.fo[0]); p.fo = 0; if (was) this.report(was);
    const used = new Set(this.tail(i).map(q => q.fo[1])); let s = 0; while (used.has(s)) s++; p.fo = [i, s]; this.save(p); this.to(p, { q: 'ok', i, s }); this.report(w, p.i);
  }
  // --- 追いはらう ---
  // p が q を追いはらう。ついていくのも、勝負も、同じ船も解いて、どちらの画面からも相手を消す。追いはらわれたことは q に知らせない
  shoo(p, q) {
    if (!q || q === p || this.apart(p, q)) return; const same = [...this.park.P.values()].filter(v => v.hi && v !== p && v.u === q.u); let tail = 0; // 同じ端末で画面を2つ開いているときは、両方
    for (const v of same) { if (p.fo && p.fo[0] === v.i) { p.fo = 0; this.report(v); } if (v.fo && v.fo[0] === p.i) { v.fo = 0; tail = 1; } this.park.duel.part(p.i, v.i); this.park.treat.part(p.i, v.i); this.park.crew.part(p, v); this.park.party.part(p, v); this.save(v); }
    p.no = [q.u, ...p.no].slice(0, FOES); this.save(p); this.count(); this.to(p, { q: 'shoo', i: q.i, u: q.u }); for (const v of same) { this.put(v, { t: 'out', i: p.i, y: 1 }); this.put(p, { t: 'out', i: v.i, y: 1 }); }
    this.park.party.tell(); if (tail) this.report(p); this.to(p, { q: 'here', l: this.here(p) }); this.park.crew.tell();
  }
  // もどす。相手が園にいれば、おたがいの画面にまた現れる（相手からも追いはらわれているあいだは、現れない）
  back(p, u) {
    if (!p.no || !p.no.includes(u)) return; const L = [...this.park.P.values()].filter(q => q.hi && q !== p && q.u === u); p.no = p.no.filter(v => v !== u); this.save(p); this.count(); this.to(p, { q: 'here', l: this.here(p) });
    let n = 0; for (const q of L) if (!this.apart(p, q)) { n++; this.put(p, { t: 'in', p: this.park.view(q), q: 1 }); this.put(q, { t: 'in', p: this.park.view(p), q: 1 }); } if (n) { this.park.crew.tell(); this.park.party.tell(); }
  }
}

// 1つの園。中にいる人の位置と動作を受け取り、ほかの人へ配る。
// だれも動いていないあいだは眠る（WebSocket Hibernation）ので、立ち止まっている時間は無料枠を使わない。
// 眠るとメモリーの中身は消える。必要なことは、接続ごとの控え（attachment）と storage に残しておく
import { berth } from '../public/js/orb-rules.js';
import { DurableObject } from 'cloudflare:workers';
import { VER, CAP, SIZE, MOVE, BATCH, RIDES, WX, ATE, GOT, okAct, okFest, okKind, okTub, okWear, nameFix, unpack, inBox, clock } from '../public/js/share.js';
import { MAXPT } from '../public/js/wing-rules.js';
import { car, choose, okSeat, slot } from '../public/js/parade-rules.js';
import { Referee } from './duel.js';
import { Fleet } from './crew.js';
import { Escort } from './follow.js';
import { Treat } from './treat.js';
import { Party } from './party.js';

const BEAT = 100, // 位置をまとめて配る間隔（ミリ秒）
  SWEEP = 60e3, SILENT = 100e3, // 応答のない接続を片づける間隔と、待つ長さ
  SAME = 12, // 同じ回線から同時に入れる人数
  RATE = { mv: [14, 40], tx: [4, 24], gm: [16, 48], sf: [24, 72], cw: [22, 80] }; // [1秒に送れる数, ためておける数]
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, day = () => Math.floor((Date.now() + 324e5) / 864e5); // 日本時間の日付

export class Park extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.P = new Map(); this.dirty = new Map(); this.beat = 0; this.nx = 0; this.sky = this.top = this.air = null; this.skyT = 0; this.born = Date.now(); this.duel = new Referee(this); // ミニゲームの審判
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    let cut = ''; for (const ws of ctx.getWebSockets()) {
      const a = ws.deserializeAttachment(); if (!a) continue; if (a.v !== VER) { cut = a.g; try { ws.close(4010, 'version'); } catch { } continue; } // 置き直したあとも残っている、古い版の画面とは切る
      this.P.set(ws, { ...a, m: a.m ? new Uint8Array(a.m) : null }); this.nx = Math.max(this.nx, a.i);
    }
    this.tail = new Escort(this); // 「ついていく」と「追いはらう」
    this.crew = new Fleet(this); // 星船の受付
    this.treat = new Treat(this); // ポップコーンのおすそわけ
    this.party = new Party(this); // 相乗り
    if (cut[0] === 'f' && !this.P.size) ctx.storage.deleteAll();
    ctx.blockConcurrencyWhile(async () => { this.sky = await ctx.storage.get('sky') || null; this.top = await ctx.storage.get('top') || null; this.air = await ctx.storage.get('air') || null; this.crew.top = await ctx.storage.get('crew') || null; });
  }
  async fetch(req) {
    const u = new URL(req.url), name = u.pathname.slice(1), sid = (u.searchParams.get('s') || '').slice(0, 24), ip = req.headers.get('x-visitor') || ''; let old = null, same = 0;
    for (const [ws, p] of this.P) { if (sid && p.s === sid) old = [ws, p]; else if (p.ip === ip) same++; }
    if (!old && this.P.size >= CAP) return new Response(null, { status: 409 }); if (same >= SAME) return new Response(null, { status: 429 });
    const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); const p = { i: old ? old[1].i : this.id(), s: sid, ip, g: name, at: Date.now(), hi: 0, k: '', n: null, c: 0, w: 0, r: 0, f: 0, m: null, back: old && old[1].hi ? 1 : 0 };
    if (old) { this.duel.left(old[1].i); this.crew.left(old[1].i, 1); this.treat.left(old[1].i, 'cut'); this.party.left(old[1]); this.P.delete(old[0]); this.dirty.delete(old[0]); this.tail.left(old[1], 1); try { old[0].close(4001, 'moved'); } catch { } } // 同じ人のつなぎ直し
    this.P.set(b, p); this.save(b, p); const al = await this.ctx.storage.getAlarm(); if (al === null || al > Date.now() + SWEEP) await this.ctx.storage.setAlarm(Date.now() + SWEEP); return new Response(null, { status: 101, webSocket: a });
  }
  id() { const used = new Set([...this.P.values()].map(p => p.i)); for (let i = 0; i < 250; i++) { this.nx = this.nx % 250 + 1; if (!used.has(this.nx)) return this.nx; } return 251; }
  save(ws, p) { try { ws.serializeAttachment({ v: VER, i: p.i, s: p.s, ip: p.ip, g: p.g, at: p.at, hi: p.hi, k: p.k, n: p.n, c: p.c, w: p.w, r: p.r, f: p.f || 0, m: p.m ? [...p.m] : 0, back: p.back, u: p.u, no: p.no, fx: p.fx, nw: p.nw, fo: p.fo, sh: p.sh, tr: p.tr, co: p.co }); } catch { } }
  put(ws, d) { try { ws.send(d); } catch { } }
  // 全員に配る。by: だれの様子か（人か、番号の一覧）。追いはらった間柄の人には配らない
  tell(o, skip, by) { const s = JSON.stringify(o), T = this.tail, B = by && T.any ? Array.isArray(by) ? by.map(i => T.who(i)).filter(Boolean) : [by] : null; for (const [ws, p] of this.P) if (p.hi && ws !== skip && !(B && B.some(q => T.apart(p, q)))) this.put(ws, s); }
  // 送りすぎを抑える。守られないままなら切る
  pay(ws, p, k) { const [v, max] = RATE[k], now = Date.now(), b = (p.b = p.b || {})[k] || (p.b[k] = { n: max, t: now }); b.n = Math.min(max, b.n + (now - b.t) / 1000 * v); b.t = now; if (b.n >= 1) { b.n--; return true; } p.bad = (p.bad || 0) + 1; if (p.bad > 240) this.kick(ws, 4008, 'too many'); return false; }
  kick(ws, code, why) { try { ws.close(code, why); } catch { } this.gone(ws); }

  webSocketMessage(ws, d) {
    const p = this.P.get(ws); if (!p) { try { ws.close(4000, 'unknown'); } catch { } return; } p.seen = Date.now();
    if (typeof d !== 'string') {
      if (!p.hi || d.byteLength !== SIZE || !this.pay(ws, p, 'mv')) return; const v = new DataView(d); if (v.getUint8(0) !== MOVE || !inBox(unpack(v, 0))) return;
      p.m = new Uint8Array(d.slice(0)); p.m[0] = p.i; this.dirty.set(ws, p); if (!this.beat) this.beat = setTimeout(() => { this.beat = 0; this.flush(); }, BEAT); return;
    }
    if (d.length > (d.startsWith('{"t":"hi"') ? 1200 : d.startsWith('{"t":"cw"') ? 1000 : 300) || !this.pay(ws, p, d.startsWith('{"t":"cw"') ? 'cw' : d.startsWith('{"t":"gm"') ? 'gm' : d.startsWith('{"t":"sf"') ? 'sf' : 'tx')) return; let o = null; try { o = JSON.parse(d); } catch { } if (!o || typeof o !== 'object') return;
    if (o.t === 'ck') { if (num(o.c, 0, 1e15)) this.put(ws, JSON.stringify({ t: 'ck', c: o.c, s: Date.now() })); return; }
    if (o.t === 'hi') return this.hello(ws, p, o); if (!p.hi) return;
    if (o.t === 'me') { const n = nameFix(o.n); if (okKind(o.k)) p.k = o.k; if (n) this.name(p, n); this.save(ws, p); this.crew.renamed(p); this.tell({ t: 'me', i: p.i, k: p.k, n: p.n }, null, p); }
    else if (o.t === 'do') { if (okAct(o.e)) this.tell({ t: 'do', i: p.i, e: o.e }, ws, p); }
    else if (o.t === 'pop') this.snack(ws, p, o);
    else if (o.t === 'wear') this.dress(ws, p, o);
    else if (o.t === 'yt') { if (okFest(o)) this.tell({ t: 'yt', i: p.i, ...(o.g ? { g: o.g } : { k: o.k }) }, ws, p); } // 屋台ゲームの景品を使った・当てた
    else if (o.t === 'ride') this.ride(ws, p, o);
    else if (o.t === 'bo') this.stars(ws, p, o);
    else if (o.t === 'sky') this.weather(p, o);
    else if (o.t === 'star') this.score(p, o);
    else if (o.t === 'wing') this.score(p, o, 'air');
    else if (o.t === 'gm') this.duel.msg(p, o);
    else if (o.t === 'sf') this.crew.msg(p, o);
    else if (o.t === 'fl') this.tail.msg(p, o);
    else if (o.t === 'sh') this.treat.msg(p, o);
    else if (o.t === 'co') this.party.msg(p, o);
    else if (o.t === 'cw') this.party.relay(p, o);
  }
  flush() {
    const L = [...this.dirty], T = this.tail; this.dirty.clear(); if (!L.length) return; for (const [ws, p] of L) this.save(ws, p); const make = L => { const b = new Uint8Array(1 + L.length * SIZE); b[0] = BATCH; L.forEach(([, p], i) => b.set(p.m, 1 + i * SIZE)); return b.buffer; }, all = make(L);
    for (const [ws, p] of this.P) { if (!p.hi) continue; const S = T.any ? L.filter(([, q]) => !T.apart(p, q)) : L; if (S.length && !(S.length === 1 && S[0][0] === ws)) this.put(ws, S.length === L.length ? all : make(S)); } // 追いはらった間柄の人の位置は、抜いて配る
  }
  view(p) { return { i: p.i, k: p.k, n: p.n, c: p.c || 0, w: p.w || 0, r: p.r || 0, m: p.m ? [...p.m] : 0 }; }
  // 同じ名前の人がいたら番号を付ける
  name(p, n) { const used = new Set([...this.P.values()].filter(q => q !== p).map(q => q.n)); let t = n, c = 1; while (used.has(t)) t = n + ' ' + ++c; p.n = t; }
  hello(ws, p, o) {
    const n = nameFix(o.n); if (p.hi || !okKind(o.k) || !n) return; p.k = o.k; p.c = o.c && okTub(o.c) ? o.c : 0; p.w = this.worn(o.w); p.sh = o.sh ? 1 : 0; /* おすそわけが分かる画面 */ this.name(p, n); this.tail.enter(p, o); p.hi = 1; this.save(ws, p); const now = Date.now();
    this.put(ws, JSON.stringify({ t: 'hi', i: p.i, g: p.g, n: p.n, s: now, b: this.born, cap: CAP, sky: p.g[0] === 'f' ? this.sky || { h: 12.5, w: 'sun', f: 1, at: now - 6e4 } : 0, top: this.best(), air: this.best('air'), sf: { l: this.crew.view(p), top: this.crew.best() }, fl: this.tail.first(p), co: this.party.view(p), l: [...this.P].filter(([w, q]) => q.hi && w !== ws && !this.tail.apart(p, q)).map(([, q]) => this.view(q)) }));
    this.tell({ t: 'in', p: this.view(p), q: p.back }, ws, p); this.tail.stir(p); p.back = 1;
  }
  // ポップコーン。首から下げている物と、買った・ひとくち食べたことを伝える。値段や残りは、買った人の画面が数える
  snack(ws, p, o) { if (!okTub(o.b)) return; p.c = o.b; this.save(ws, p); this.tell({ t: 'pop', i: p.i, b: p.c, e: o.e === ATE || o.e === GOT ? o.e : 0 }, ws, p); }
  // 着がえ。身につけている物と、いま買った物（b）を伝える。持っているかどうかは、着がえた人の画面が見分ける
  worn(w) { return w && okWear(w) && w.some(n => n) ? w : 0; }
  dress(ws, p, o) { if (!okWear(o.w)) return; p.w = this.worn(o.w); this.save(ws, p); this.tell({ t: 'wear', i: p.i, w: p.w, b: Number.isInteger(o.b) && o.b > 0 && o.b < 1000 ? o.b : 0 }, ws, p); }
  // 乗り物。先に乗っている人がいれば動きをそろえ、空いている席へ。パレードでは、乗りたい席（s）か、その近くへ
  ride(ws, p, o) {
    if (!o.r) { if (!p.r) return; this.party.left(p); p.r = 0; this.save(ws, p); return this.tell({ t: 'ride', i: p.i, r: 0 }, null, p); } if (!RIDES.includes(o.r) || !num(o.h, -1e6, 1e6)) return; this.duel.left(p.i, 'ride'); this.treat.left(p.i, 'ride'); this.party.left(p);
    const on = [...this.P.values()].filter(q => q !== p && q.r && q.r[0] === o.r), used = new Set(on.map(q => q.r[1])); let s = 0; if (o.r === 'parade') { const { s: at } = slot(clock(Date.now())); s = choose(okSeat(o.s) ? o.s : 0, used, i => car(i, at).go); } else if (o.r === 'orb') { const [k, h] = berth(on.map(q => [q.r[1], q.r[2]]), o.h, clock(Date.now())); p.r = [o.r, k, h]; } else while (used.has(s)) s++; if (o.r !== 'orb') p.r = [o.r, s, on.length ? on[0].r[2] : o.h]; this.save(ws, p); this.tell({ t: 'ride', i: p.i, r: p.r }, null, p);
  }
  // ぷかぷかボートの、回（始まりの時刻）と星の数。乗っている人のぶんだけ、みんなに伝える
  stars(ws, p, o) { if (p.r && p.r[0] === 'bobo' && Number.isInteger(o.k) && Math.abs(Date.now() - o.k) < 2e5 && Number.isInteger(o.n) && o.n >= 0 && o.n < 400) this.tell({ t: 'bo', i: p.i, k: o.k, n: o.n, f: o.f ? 1 : 0 }, ws, p); }
  // 時刻・空模様・花火。友だちだけの園でだけ変えられる
  weather(p, o) {
    const now = Date.now(); if (p.g[0] !== 'f' || now - this.skyT < 700 || !num(o.h, 6, 21.5) || !WX.includes(o.w)) return; this.skyT = now; this.sky = { h: Math.round(o.h * 100) / 100, w: o.w, f: o.f ? 1 : 0, at: now }; this.ctx.storage.put('sky', this.sky); this.tell({ t: 'sky', i: p.i, ...this.sky });
  }
  // 星すくい（top）と、竜の冒険（air）の得点。園ごとに、その日の上位を覚えておく。名前が入るので、日付が変わったら消す
  best(k = 'top') { const t = this[k]; return t && t.d === day() ? t.l.slice(0, 5).map(q => ({ k: q.k, n: q.n, p: q.p })) : []; }
  // きょうの順位が、ひとつでも残っているか
  held() { return !!(this.best().length || this.best('air').length || this.crew.best().length); }
  score(p, o, k = 'top') {
    if (!num(o.p, 0, k === 'air' ? MAXPT : 2e5) || !num(o.c, 0, 500)) return; const d = day(); if (!this[k] || this[k].d !== d) this[k] = { d, l: [] };
    // 1人1行で、いちばん良い点だけを残す。園の中では名前が重ならないので、つなぎ直した人は名前で見分ける
    const same = v => (v.s && v.s === p.s) || v.n === p.n, L = this[k].l, q = { s: p.s, k: p.k, n: p.n, p: Math.round(o.p) }, now = q.p; for (const v of L) if (same(v)) q.p = Math.max(q.p, v.p);
    const l = this[k].l = [...L.filter(v => !same(v)), q].sort((a, b) => b.p - a.p).slice(0, 10), r = l.indexOf(q) + 1; this.ctx.storage.put(k, this[k]); this.tell({ t: k === 'air' ? 'wing' : 'star', i: p.i, p: now, r, top: this.best(k) }, null, p);
  }
  gone(ws) {
    const p = this.P.get(ws); if (!p) return; this.P.delete(ws); this.dirty.delete(ws); if (p.hi) { this.duel.left(p.i); this.treat.left(p.i); this.party.left(p); this.tell({ t: 'out', i: p.i }, null, p); if (this.crew.quit(p)) this.crew.tell(); } this.tail.left(p);
    if (this.P.size) return; const st = this.ctx.storage; if (p.g[0] !== 'f' && this.held()) return st.setAlarm((day() + 1) * 864e5 - 324e5); // きょうの順位があるうちは残し、日付が変わるときに消す
    this.sky = this.top = this.air = this.crew.top = null; st.deleteAlarm(); st.deleteAll(); // 友だちだけの園は、だれもいなくなったら消す
  }
  webSocketClose(ws) { this.gone(ws); try { ws.close(1000, 'bye'); } catch { } }
  webSocketError(ws) { this.gone(ws); }
  async alarm() {
    const now = Date.now(); for (const [ws, p] of [...this.P]) { const a = this.ctx.getWebSocketAutoResponseTimestamp(ws), last = Math.max(p.at, p.seen || 0, a ? a.getTime() : 0); if (now - last > SILENT || (!p.hi && now - p.at > 2e4)) this.kick(ws, 4002, 'silent'); }
    if (this.P.size) await this.ctx.storage.setAlarm(now + SWEEP); else if (!this.held()) { this.top = this.air = this.crew.top = null; await this.ctx.storage.deleteAll(); }
  }
}

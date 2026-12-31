// 園のサーバーとの接続。つなぎ直し、時計合わせ、自分の位置の送り出し
import { scan } from './hira.js';
import { VER, MOVE, BATCH, SIZE, F_JUMP, F_RUN, pack, unpack, clock, LOOP } from './share.js';
const GAP = 200, LONE = 6000; // 位置を送る間隔（ミリ秒）。ほかにだれもいないときは、ごくたまにしか送らない
const sid = () => { const k = 'stella.sid', mk = () => [...crypto.getRandomValues(new Uint8Array(10))].map(v => (v % 36).toString(36)).join(''); try { let v = sessionStorage.getItem(k); if (!v) sessionStorage.setItem(k, v = mk()); return v; } catch (_) { return mk(); } };

export class Net {
  // on: { state(名前, 理由), hello(o), msg(o), batch(点の一覧) }、me: () => ({ k, n })
  constructor(on, me) { this.on = on; this.me = me; this.sid = sid(); this.want = null; this.ws = null; this.state = 'off'; this.off = null; this.rtt = 1e9; this.tries = 0; this.i = 0; this.n = 0; this.last = null; this.lt = 0; this.jump = false; this.T = {}; this.bye = 0;
    document.addEventListener('visibilitychange', () => { if (!this.want) return; clearTimeout(this.T.hide); if (document.hidden) this.T.hide = setTimeout(() => this.drop('away'), 45e3); else if (this.state === 'away' || !this.ws || this.ws.readyState > 1) this.open(); else this.beat(); });
    addEventListener('pagehide', () => { this.drop('away'); }); addEventListener('pageshow', () => { if (this.want && this.state === 'away') this.open(); }); addEventListener('online', () => { if (this.want && this.state !== 'on') { this.tries = 0; this.open(); } }); }
  now() { return this.off === null ? Date.now() : performance.now() + this.off; } // サーバーの時刻（ミリ秒）
  time() { return clock(this.now()); } // 園の時計（秒）
  set(s, why) { if (this.state !== s || why) { this.state = s; this.on.state(s, why); } }
  // park: 'auto'（空いているみんなの園）・'v3'・'f-…'
  enter(park) { this.leave(); this.want = park; this.tries = 0; this.open(); }
  leave() { this.want = null; this.drop('off'); this.i = 0; this.n = 0; }
  drop(s) { for (const k in this.T) clearTimeout(this.T[k]); const w = this.ws; this.ws = null; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(1000, 'bye'); } catch (_) { } } this.set(s); }
  open() {
    this.drop(this.i ? 'again' : 'wait'); const u = new URL(`ws/${this.want}?v=${VER}&s=${this.sid}`, location.href); u.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; u.hash = ''; let w; try { w = new WebSocket(u); } catch (_) { return this.retry(); } this.ws = w; w.binaryType = 'arraybuffer';
    this.T.open = setTimeout(() => { if (this.state !== 'on') { this.drop(this.i ? 'again' : 'wait'); this.retry(); } }, 12e3);
    w.onopen = () => { this.send({ t: 'hi', ...this.me() }); }; w.onclose = e => { if (this.ws === w) this.closed(e.code); }; w.onmessage = e => { if (this.ws === w) this.read(e.data); };
  }
  closed(c) {
    this.ws = null; for (const k in this.T) clearTimeout(this.T[k]); const stop = { 4001: 'moved', 4004: 'park', 4008: 'many', 4010: 'version' }[c]; if (stop) { this.want = null; return this.set('stop', stop); }
    if (c === 4009) { if (this.want[0] === 'f') { this.want = null; return this.set('stop', 'full'); } if (this.want !== 'auto') { this.want = 'auto'; return this.open(); } } this.why = c === 4011 || c === 4009 ? 'busy' : ''; this.retry();
  }
  retry() { if (!this.want) return; const n = this.tries++; this.set(this.i ? 'again' : 'wait', n >= 2 ? this.why || 'fail' : undefined); if (document.hidden) return this.drop('away'); this.T.re = setTimeout(() => this.open(), Math.min(30e3, 800 * 1.9 ** n) * (.8 + Math.random() * .4)); }
  send(o) { const w = this.ws; if (w && w.readyState === 1) { w.send(typeof o === 'string' ? o : JSON.stringify(o)); return true; } return false; }
  // 生きているかの確認。返事がなければつなぎ直す
  beat() { clearTimeout(this.T.beat); clearTimeout(this.T.pong); if (!this.send('ping')) return; this.T.pong = setTimeout(() => { this.drop('again'); this.retry(); }, 10e3); this.T.beat = setTimeout(() => this.beat(), 30e3); }
  sync(n) { this.send({ t: 'ck', c: performance.now() }); clearTimeout(this.T.ck); this.T.ck = setTimeout(() => { if (n < 5) this.rtt = n ? this.rtt : 1e9; else this.rtt *= 1.5; this.sync(n + 1); }, n < 4 ? 350 : 60e3); }
  read(d) {
    if (d instanceof ArrayBuffer) { const v = new DataView(d); if (v.byteLength < 1 + SIZE || v.getUint8(0) !== BATCH) return; const L = [], now = this.now(); for (let o = 1; o + SIZE <= v.byteLength; o += SIZE) { const m = unpack(v, o); if (m.id === this.i) continue; m.at = stamp(m.t, now); L.push(m); } if (L.length) this.on.batch(L); return; }
    if (d === 'pong') { clearTimeout(this.T.pong); return; } let o; try { o = JSON.parse(d); scan(o); } catch (_) { return; }
    if (o.t === 'ck') { const r = performance.now(), rtt = r - o.c; if (rtt <= this.rtt) { this.rtt = rtt; this.off = o.s + rtt / 2 - r; } return; }
    if (o.t === 'hi') { if (this.off === null) this.off = o.s - performance.now(); this.i = o.i; this.g = o.g; this.want = o.g; this.tries = 0; this.why = ''; this.n = o.l.length; this.last = null; this.jump = true; clearTimeout(this.T.open); this.sync(0); this.beat(); this.set('on'); this.on.hello(o); return; }
    if (o.t === 'in') { this.n++; this.lt = 0; this.last = null; } else if (o.t === 'out') this.n--; this.on.msg(o); // 新しく来た人に、すぐ自分の居場所を知らせる
  }
  // 自分の位置。動いているあいだだけ、決まった間隔で送る
  move(p, a, s, run, leap = 6) { // leap: 1回でこれより遠くへ動いたら、飛び移ったとみなす
    if (this.state !== 'on') return; const t = performance.now(), l = this.last, far = l ? Math.hypot(p[0] - l.x, p[2] - l.z, p[1] - l.y) : 9, dt = t - this.lt; if (l && !this.jump) { const da = Math.abs(((a - l.a) % 6.2832 + 9.4248) % 6.2832 - 3.1416), stop = s < .05 && l.s >= .05; if (far < .03 && da < .06 && !stop) return; if (dt < (this.n ? stop || l.s < .05 ? 90 : GAP : LONE)) return; }
    if (l && far > leap) this.jump = true; const m = { x: p[0], y: p[1], z: p[2], a, s, f: (run ? F_RUN : 0) | (this.jump ? F_JUMP : 0), t: Math.floor(this.now()) }, b = new ArrayBuffer(SIZE); pack(new DataView(b), 0, MOVE, m); if (this.ws && this.ws.readyState === 1) { this.ws.send(b); this.last = m; this.lt = t; this.jump = false; }
  }
}
// 下16ビットだけの時刻を、今に近い元の時刻へ戻す
export const stamp = (t, now) => { const b = Math.floor(now / 65536) * 65536 + t; return b - now > 32768 ? b - 65536 : now - b > 32768 ? b + 65536 : b; };
export { LOOP };

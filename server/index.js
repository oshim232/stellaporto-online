// 入口。/ws/ への接続と、招待リンクの /i だけをここで受ける。ほかの画面のファイルは Cloudflare がそのまま配る
import { okPark, PUBLIC, VER, MOVE, SIZE, pack } from '../public/js/share.js';
export { Park } from './park.js';

// 園の実体。版が変わったら別の実体にして、古い版の人と混ざらないようにする
const room = (env, name) => env.PARK.get(env.PARK.idFromName(VER + '/' + name), { locationHint: 'apac' });

// つなげない理由を番号で伝えて閉じる（ブラウザーには、つながる前の失敗の理由が見えないため）
function refuse(code, why) { const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.close(code, why); return new Response(null, { status: 101, webSocket: a }); }

// 同じ回線からの接続を数えるための印。元の番号は残さず、日ごとに変わる短い符号にする
async function mark(req) {
  const s = (req.headers.get('CF-Connecting-IP') || '') + '|' + Math.floor(Date.now() / 864e5), h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...h.slice(0, 6)].map(v => v.toString(16).padStart(2, '0')).join('');
}

// 自己点検（/ws/test）。サーバーの中から試し用の園に2人分の接続を作り、ひと通り動かす。
// つながらないときに、サーバーの問題か、使っている回線が WebSocket を通さないのかを見分けるために使う
async function test(env) {
  const ABC = 'abcdefghijkmnpqrstuvwxyz23456789', name = 'f-' + [...crypto.getRandomValues(new Uint8Array(10))].map(v => ABC[v % ABC.length]).join(''), park = room(env, name), t = Date.now(), done = [], all = [];
  const join = async (s, k, n) => {
    const r = await park.fetch('https://park/' + name + '?s=' + s, { headers: { Upgrade: 'websocket', 'x-visitor': 'test' } }), w = r.webSocket; if (!w) throw new Error('接続 ' + r.status); const box = [], ask = []; w.binaryType = 'arraybuffer';
    w.addEventListener('message', e => { const o = typeof e.data === 'string' ? JSON.parse(e.data) : { t: 'at', n: e.data.byteLength }; box.push(o); for (const f of [...ask]) f(o); }); w.accept(); const tx = o => w.send(o instanceof ArrayBuffer ? o : JSON.stringify(o));
    const wait = (f, ms = 5000) => box.find(f) || new Promise((ok, no) => { const T = setTimeout(() => no(new Error('返事なし')), ms); ask.push(o => { if (f(o)) { clearTimeout(T); ok(o); } }); }); const me = { w, tx, wait, box }; all.push(me); tx({ t: 'hi', k, n, sh: 1, d: (s + '0'.repeat(16)).slice(0, 16) }); const hi = await wait(o => o.t === 'hi'); me.i = hi.i; me.n = hi.n; return me;
  };
  try {
    const a = await join('testa', 'm01', 'ためし'); done.push('入園'); const b = await join('testb', 'p03', 'ためし'); await a.wait(o => o.t === 'in' && o.p.i === b.i); if (b.n !== 'ためし 2') throw new Error('名前が違う'); done.push('2人目');
    const m = new ArrayBuffer(SIZE); pack(new DataView(m), 0, MOVE, { x: 1, y: 0, z: 2, a: 0, s: 1, f: 0, t: 0 }); b.tx(m); await a.wait(o => o.t === 'at' && o.n === SIZE + 1); done.push('位置');
    pack(new DataView(m), 0, MOVE, { x: 2, y: 0, z: 2, a: 0, s: 0, f: 0, t: 0 }); a.tx(m); a.tx({ t: 'gm', q: 'ask', i: b.i, g: 'rps' }); await b.wait(o => o.t === 'gm' && o.q === 'ask' && o.i === a.i); b.tx({ t: 'gm', q: 'ans', i: a.i, y: 1, s: [1.5, 0, 2, 0, 2] }); const r = await a.wait(o => o.q === 'rd'); await b.wait(o => o.q === 'rd'); a.tx({ t: 'gm', q: 'pick', n: r.n, v: 0 }); b.tx({ t: 'gm', q: 'pick', n: r.n, v: 1 });
    const j = await a.wait(o => o.q === 'pon'); await b.wait(o => o.q === 'pon'); if (j.w !== 0) throw new Error('勝ち負けが違う'); a.tx({ t: 'gm', q: 'bye' }); await b.wait(o => o.q === 'over'); done.push('じゃんけん');
    a.tx({ t: 'do', e: 0 }); await b.wait(o => o.t === 'do' && o.i === a.i); done.push('しぐさ');
    a.tx({ t: 'fl', q: 'on', i: b.i }); await a.wait(o => o.t === 'fl' && o.q === 'ok' && o.i === b.i); await b.wait(o => o.t === 'fl' && o.q === 'by' && o.l.includes(a.i)); done.push('ついていく');
    b.tx({ t: 'fl', q: 'shoo', i: a.i }); const f = await b.wait(o => o.q === 'shoo'); await a.wait(o => o.t === 'out' && o.i === b.i); const seen = () => a.box.filter(o => o.t === 'at').length, was = seen(); pack(new DataView(m), 0, MOVE, { x: 3, y: 0, z: 2, a: 0, s: 1, f: 0, t: 0 }); b.tx(m); b.tx({ t: 'do', e: 0 }); await new Promise(r => setTimeout(r, 400)); if (seen() !== was || a.box.some(o => o.t === 'do' && o.i === b.i)) throw new Error('追いはらったあとも様子が届く'); b.tx({ t: 'fl', q: 'back', u: f.u }); await a.wait(o => o.t === 'in' && o.p.i === b.i && o.q === 1); await b.wait(o => o.t === 'in' && o.p.i === a.i && o.q === 1); done.push('追いはらう・もどす');
    a.tx({ t: 'pop', b: [2, 4, 15], e: 2 }); await b.wait(o => o.t === 'pop' && o.i === a.i && o.b[1] === 4 && o.e === 2); done.push('ポップコーン'); const sh = q => o => o.t === 'sh' && o.q === q; b.tx({ t: 'sh', q: 'ask', i: a.i }); await a.wait(o => sh('ask')(o) && o.i === b.i && o.to === a.i); a.tx({ t: 'sh', q: 'ans', i: b.i, y: 1 }); await b.wait(o => sh('ok')(o) && o.i === a.i); b.tx({ t: 'sh', q: 'bite' }); const e = await a.wait(o => sh('ate')(o) && o.i === b.i); if (e.w !== a.i || e.b[2] !== 14 || e.n !== 2) throw new Error('おすそわけの残りが違う'); done.push('おすそわけ'); a.tx({ t: 'wear', w: [8, 0, 1, 3, 2, 4, 16], b: 8 }); await b.wait(o => o.t === 'wear' && o.i === a.i && o.w[6] === 16 && o.b === 8); a.tx({ t: 'wear', w: [999, 0, 0, 0, 0, 0, 0] }); a.tx({ t: 'wear', w: 0 }); await b.wait(o => o.t === 'wear' && o.i === a.i && o.w === 0); done.push('着がえ'); b.tx({ t: 'yt', k: 99 }); b.tx({ t: 'yt', k: 5 }); await a.wait(o => o.t === 'yt' && o.i === b.i && o.k === 5); b.tx({ t: 'yt', g: 14 }); await a.wait(o => o.t === 'yt' && o.i === b.i && o.g === 14); done.push('屋台の景品'); a.tx({ t: 'ride', r: 'ferris', h: 1 }); b.tx({ t: 'ride', r: 'ferris', h: 2 }); const p = await b.wait(o => o.t === 'ride' && o.i === a.i), q = await a.wait(o => o.t === 'ride' && o.i === b.i); if (p.r[1] === q.r[1]) throw new Error('席が重なる'); done.push('乗り物');
    a.tx({ t: 'ride', r: 'wing', h: 0 }); await b.wait(o => o.t === 'ride' && o.i === a.i && o.r && o.r[0] === 'wing'); a.tx({ t: 'wing', p: 12345, c: 7 }); const v = await b.wait(o => o.t === 'wing' && o.i === a.i); if (v.p !== 12345 || v.r !== 1 || v.top[0].n !== a.n) throw new Error('竜の順位が違う'); a.tx({ t: 'ride', r: 0 }); done.push('竜の冒険');
    const co = q => o => o.t === 'co' && o.q === q; b.tx({ t: 'ride', r: 0 }); a.tx({ t: 'co', q: 'in', r: 'cups', n: 0 }); const c1 = await b.wait(o => co('l')(o) && o.l.length === 1); b.tx({ t: 'co', q: 'in', r: 'cups', g: c1.l[0][0] }); await a.wait(o => co('l')(o) && o.l.some(g => g[3].length === 2)); a.tx({ t: 'co', q: 'go', h: 3 }); const c2 = await b.wait(co('go')); if (c2.m.join() !== [a.i, b.i].join()) throw new Error('相乗りの顔ぶれが違う'); const c3 = [a, b].map(p => b.box.find(o => o.t === 'ride' && o.i === p.i && o.r && o.r[0] === 'cups')); if (c3.some(o => !o || o.r[2] !== 3 || o.r[1] > 2)) throw new Error('相乗りの席が違う'); b.tx({ t: 'co', q: 'spin', v: 2 }); await a.wait(o => co('spin')(o) && o.c === 0 && o.v === 2); a.tx({ t: 'ride', r: 0 }); b.tx({ t: 'ride', r: 0 }); done.push('相乗り');
    const seat = (s, n) => o => o.t === 'ride' && o.i === s && o.r && o.r[0] === 'parade' && (n === undefined || o.r[1] === n); a.tx({ t: 'ride', r: 'parade', h: 0, s: 12 }); await b.wait(seat(a.i, 12)); b.tx({ t: 'ride', r: 'parade', h: 0, s: 12 }); const y = await a.wait(seat(b.i)); if (y.r[1] === 12 || Math.floor(y.r[1] / 5) !== 2) throw new Error('パレードの席が違う'); a.tx({ t: 'ride', r: 0 }); b.tx({ t: 'ride', r: 0 }); done.push('パレード');
    a.tx({ t: 'sky', h: 20.5, w: 'sun', f: 1 }); await b.wait(o => o.t === 'sky' && o.h === 20.5); done.push('時刻');
    const sf = q => o => o.t === 'sf' && o.q === q, on = (i, st) => o => sf('w')(o) && o.l.some(v => (!st || v.st === st) && v.l.some(e => e[0] === i)); a.tx({ t: 'sf', q: 'in', lv: 0 }); await b.wait(on(a.i)); b.tx({ t: 'sf', q: 'in' }); await a.wait(o => on(b.i)(o) && o.l.length === 1 && o.l[0].l.length === 2); b.tx({ t: 'sf', q: 'out' }); a.tx({ t: 'sf', q: 'go' }); await b.wait(on(a.i, 'c')); done.push('星船の待合室'); const g = await a.wait(sf('go'), 9000); if (g.seats.filter(s => s.i).length !== 1 || g.seats.length !== 6) throw new Error('席が違う'); await a.wait(sf('s'), 9000); a.tx({ t: 'sf', q: 'out' }); await b.wait(o => sf('w')(o) && !o.l.length); done.push('星船の出発'); b.w.close(1000, 'bye'); await a.wait(o => o.t === 'out' && o.i === b.i && !o.y); done.push('退園'); return { ok: true, done, ms: Date.now() - t };
  } catch (e) { console.error('test', e); return { ok: false, done, error: String(e && e.message || e).slice(0, 200) }; } finally { for (const q of all) try { q.w.close(1000, 'bye'); } catch { } }
}

// 招待リンク（/i）。中身は表紙と同じ。LINE などに貼ったときに絵が出るよう、絵のアドレスだけを https から始まる形に書きかえる
async function invite(u, env) {
  const r = await env.ASSETS.fetch(new URL('/', u)); if (r.status !== 200) return r; const h = new Headers(r.headers); for (const k of ['content-length', 'content-encoding', 'etag']) h.delete(k);
  return new Response((await r.text()).replace('content="./icons/share.jpg"', `content="${u.origin}/icons/share.jpg"`), { headers: h });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), want = u.pathname.startsWith('/ws/') ? u.pathname.slice(4) : null;
    if (u.pathname === '/i') return invite(u, env);
    if (want === null) return new Response('ページが見つかりません', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (want === 'test' && req.method === 'GET') return Response.json(await test(env), { headers: { 'cache-control': 'no-store' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket でつないでください', { status: 426, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    // ほかのサイトに置かれたページからは使わせない
    let from = ''; try { from = new URL(req.headers.get('Origin') || '').host; } catch { } if (from !== u.host) return new Response(null, { status: 403 });
    if (u.searchParams.get('v') !== String(VER)) return refuse(4010, 'version');
    if (want !== 'auto' && !okPark(want)) return refuse(4004, 'park');
    let many = false; const who = await mark(req), list = want === 'auto' ? Array.from({ length: PUBLIC }, (_, i) => 'v' + (i + 1)) : [want];
    try {
      for (const name of list) {
        const r = new Request('https://park/' + name + '?s=' + (u.searchParams.get('s') || ''), req); r.headers.set('x-visitor', who);
        const a = await room(env, name).fetch(r); if (a.status === 101) return a; if (a.status === 429) many = true; // 満員か、同じ回線の人が多いときは、次の園へ
      }
    } catch (e) { console.error('park', e); return refuse(4011, 'busy'); }
    return many ? refuse(4008, 'too many') : refuse(4009, 'full');
  },
};

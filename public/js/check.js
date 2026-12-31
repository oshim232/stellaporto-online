// つながりの確認：試し用の園に2人分の接続を作り、サーバーの働きを順に確かめる（園の描画は使わない）
import { VER, SIZE, MOVE, BATCH, SAY, ATE, GOT, pack, unpack } from './share.js';
const $ = id => document.getElementById(id), rest = ms => new Promise(r => setTimeout(r, ms)), ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
const code = () => [...crypto.getRandomValues(new Uint8Array(10))].map(v => ABC[v % ABC.length]).join('');
const WHY = { 4001: '別の接続に切り替わりました', 4004: '園の名前が受け付けられませんでした', 4008: '同じ回線からの接続が多すぎます', 4009: '満員です', 4010: 'ページの版が古いようです。読み込み直してください', 4011: 'サーバーが混み合っています' };

class One { // 1人分の接続
  constructor(park, k, n, sid = code()) { this.park = park; this.k = k; this.n = n; this.sid = sid; this.box = []; this.ask = []; this.shut = 0; }
  open() {
    const u = new URL(`/ws/${this.park}?v=${VER}&s=${this.sid}`, location.href); u.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; const t = performance.now(), w = this.w = new WebSocket(u); w.binaryType = 'arraybuffer';
    w.onopen = () => { this.ms = Math.round(performance.now() - t); this.send({ t: 'hi', k: this.k, n: this.n, sh: 1 }); };
    w.onmessage = e => { let o; if (typeof e.data === 'string') { try { o = JSON.parse(e.data); } catch (_) { return; } } else { const v = new DataView(e.data); if (v.getUint8(0) !== BATCH) return; o = { t: 'at', l: [] }; for (let i = 1; i + SIZE <= v.byteLength; i += SIZE) o.l.push(unpack(v, i)); } this.box.push(o); this.look(); };
    w.onclose = e => { this.shut = e.code; this.look(); }; return this;
  }
  look() { this.ask = this.ask.filter(q => { const o = this.box.find(q.f); if (o) { q.ok(o); return false; } if (this.shut) { q.no(new Error(WHY[this.shut] || `接続が閉じられました（番号 ${this.shut}）`)); return false; } return true; }); }
  // 条件に合う知らせが届くまで待つ
  wait(f, ms = 9000) { return new Promise((ok, no) => { const q = { f, ok, no }; this.ask.push(q); setTimeout(() => { if (this.ask.includes(q)) { this.ask = this.ask.filter(x => x !== q); no(new Error('返事が届きませんでした')); } }, ms); this.look(); }); }
  send(o) { this.w.send(JSON.stringify(o)); }
  move(x, z, y = 0) { const b = new ArrayBuffer(SIZE); pack(new DataView(b), 0, MOVE, { x, y, z, a: 1, s: 1.4, f: 0, t: Math.floor(Date.now()) }); this.w.send(b); }
  close() { try { this.w.close(1000, 'bye'); } catch (_) { } }
}
const must = (c, t) => { if (!c) throw new Error(t); };

// [見出し, 中身, 失敗したら先へ進めないか]
let A, B, a, b, line = false; const STEPS = [
  ['この端末で3Dを表示できる', () => { const c = document.createElement('canvas').getContext('webgl2'); must(c, 'このブラウザーでは、園の景色を表示できません'); const e = c.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }],
  ['サーバーにつながる', async () => { const park = 'f-' + code(); A = new One(park, 'm01', 'ためし').open(); B = new One(park, 'p03', 'ためし'); try { a = await A.wait(o => o.t === 'hi', 15000); } catch (e) { const r = await fetch('/ws/test').then(r => r.json()).catch(() => null); if (!r || !r.ok) throw r ? new Error(`サーバーの中で問題が起きています（${r.done.join('・') || '入園前'}まで成功、${r.error}）`) : e; line = true; throw new Error('サーバーは正常に動いています。いまの回線が、同時プレイの通信（WebSocket）を通していないようです'); } must(a.g === park && a.l.length === 0, '違う園に入りました'); return `${A.ms}ミリ秒`; }, 1],
  ['2人目が入ると、知らせが届く', async () => { B.open(); b = await B.wait(o => o.t === 'hi', 15000); must(b.l.length === 1 && b.l[0].i === a.i, '1人目が見えません'); await A.wait(o => o.t === 'in' && o.p.i === b.i); }, 1],
  ['歩いた位置が、もう1人に届く', async () => { const t = performance.now(); B.move(12.34, 45.6); const o = await A.wait(o => o.t === 'at' && o.l.some(m => m.id === b.i)), m = o.l.find(m => m.id === b.i); must(Math.abs(m.x - 12.34) < .02 && Math.abs(m.z - 45.6) < .02, '位置がずれています'); return `${Math.round(performance.now() - t)}ミリ秒`; }],
  ['しぐさとひとことが届く', async () => { A.send({ t: 'do', e: 0 }); B.send({ t: 'do', e: SAY }); await B.wait(o => o.t === 'do' && o.i === a.i && o.e === 0); await A.wait(o => o.t === 'do' && o.i === b.i && o.e === SAY); }],
  ['買ったポップコーンが、もう1人にも見える', async () => { A.send({ t: 'pop', b: [2, 4, 15], e: GOT }); const o = await B.wait(o => o.t === 'pop' && o.i === a.i); must(o.b.join() === '2,4,15' && o.e === GOT, '中身が違います'); A.send({ t: 'pop', b: [2, 4, 14], e: ATE }); await B.wait(o => o.t === 'pop' && o.i === a.i && o.e === ATE && o.b[2] === 14); }],
  ['ポップコーンを分けてもらえる', async () => { const sh = q => o => o.t === 'sh' && o.q === q; A.move(11, 45.6); await B.wait(o => o.t === 'at' && o.l.some(m => m.id === a.i)); B.send({ t: 'sh', q: 'ask', i: a.i }); await A.wait(sh('ask')); A.send({ t: 'sh', q: 'ans', i: b.i, y: 1 }); await B.wait(sh('ok')); B.send({ t: 'sh', q: 'bite' }); const o = await A.wait(sh('ate')); must(o.i === b.i && o.w === a.i && o.b[2] === 13, '残りが違います'); A.send({ t: 'pop', b: [2, 4, 14], e: 0 }); }],
  ['ミニゲームの結果が、2人ともそろう', async () => {
    const gm = q => o => o.t === 'gm' && o.q === q; A.move(11, 45.6); await B.wait(o => o.t === 'at' && o.l.some(m => m.id === a.i)); A.send({ t: 'gm', q: 'ask', i: b.i, g: 'rps' }); await B.wait(gm('ask')); B.send({ t: 'gm', q: 'ans', i: a.i, y: 1, s: [11.7, 0, 45.6, 1.57, 2] }); const r = await A.wait(gm('rd')); await B.wait(gm('rd')); A.send({ t: 'gm', q: 'pick', n: r.n, v: 0 }); B.send({ t: 'gm', q: 'pick', n: r.n, v: 1 });
    const p = await A.wait(gm('pon')), q = await B.wait(gm('pon')); must(p.w === 0 && q.w === 0 && p.v.join() === q.v.join(), '勝ち負けがそろいません'); A.send({ t: 'gm', q: 'bye' }); await B.wait(gm('over'));
  }],
  ['同じ乗り物で、席が分かれる', async () => { A.send({ t: 'ride', r: 'ferris', h: 1.5 }); const p = await B.wait(o => o.t === 'ride' && o.i === a.i && o.r); B.send({ t: 'ride', r: 'ferris', h: 9 }); const q = await A.wait(o => o.t === 'ride' && o.i === b.i && o.r); must(p.r[1] !== q.r[1] && p.r[2] === q.r[2], '席か動きがそろいません'); }],
  ['仲間と集まって、同じ竜で出発できる', async () => {
    const co = q => o => o.t === 'co' && o.q === q, two = o => co('l')(o) && o.l.some(g => g[3].length === 2), on = (i, r) => o => o.t === 'ride' && o.i === i && o.r && o.r[0] === r; A.send({ t: 'ride', r: 0 }); B.send({ t: 'ride', r: 0 }); A.send({ t: 'co', q: 'in', r: 'wing', n: 0 }); const l = await B.wait(o => co('l')(o) && o.l.length === 1 && o.l[0][3][0] === a.i); B.send({ t: 'co', q: 'in', r: 'wing', g: l.l[0][0] }); await A.wait(two); A.send({ t: 'co', q: 'go', h: 0 }); const g = await B.wait(co('go')); must(g.m.join() === [a.i, b.i].join(), '顔ぶれが違います'); const p = await B.wait(on(a.i, 'wing')); must(p.r[3] === b.i && p.r[4] === 0, '役目が決まりません');
    A.send({ t: 'cw', k: 'try' }); await B.wait(o => o.t === 'cw' && o.k === 'try'); B.send({ t: 'ride', r: 0 }); await A.wait(co('bye')); B.box = B.box.filter(o => o.t !== 'ride'); A.send({ t: 'ride', r: 'ferris', h: 1.5 }); await B.wait(on(a.i, 'ferris')); B.send({ t: 'ride', r: 'ferris', h: 9 });
  }],
  ['ボートの星の数が、もう1人へ届く', async () => { const k = Date.now(); A.send({ t: 'ride', r: 'bobo', h: 0 }); await B.wait(o => o.t === 'ride' && o.i === a.i && o.r && o.r[0] === 'bobo'); A.send({ t: 'bo', k, n: 7, f: 0 }); const o = await B.wait(o => o.t === 'bo' && o.i === a.i); must(o.k === k && o.n === 7, '数が違います'); A.send({ t: 'ride', r: 'ferris', h: 9 }); }],
  ['竜で飛ぶ高さと点数が届く', async () => { A.move(-60, 20, 130); const o = await B.wait(o => o.t === 'at' && o.l.some(m => m.id === a.i && m.y > 100)), m = o.l.find(m => m.id === a.i); must(Math.abs(m.y - 130) < .02, '高さがずれています'); A.send({ t: 'wing', p: 4321, c: 3 }); const q = await B.wait(o => o.t === 'wing' && o.i === a.i); must(q.p === 4321 && q.r === 1 && q.top.length === 1, '順位が違います'); A.move(11, 45.6); }],
  ['星船の待合室で、2人がそろう', async () => { const sf = q => o => o.t === 'sf' && o.q === q; A.send({ t: 'sf', q: 'in', lv: 0 }); await B.wait(o => sf('w')(o) && o.l.length === 1 && o.l[0].l[0][0] === a.i); B.send({ t: 'sf', q: 'in' }); const o = await A.wait(o => sf('w')(o) && o.l.length === 1 && o.l[0].l.length === 2); must(new Set(o.l[0].l.map(q => q[1])).size === 2, '席が重なりました'); B.send({ t: 'sf', q: 'out' }); }],
  ['星船が出発して、様子が届く', async () => { const sf = q => o => o.t === 'sf' && o.q === q; A.send({ t: 'sf', q: 'go' }); const g = await A.wait(sf('go'), 9000); must(g.seats.length === 6 && g.seats.filter(s => s.i).length === 1, '席の数が違います'); const s = await A.wait(sf('s'), 9000), n = A.box.length; must(s.h === 100, '船の力が違います'); await rest(1000); const k = A.box.slice(n).filter(sf('s')).length; A.send({ t: 'sf', q: 'out' }); must(k > 5, '様子が続けて届きません'); return `1秒に${k}回`; }],
  ['時刻を変えると、2人ともそろう', async () => { A.send({ t: 'sky', h: 20.5, w: 'sun', f: 1 }); await A.wait(o => o.t === 'sky' && o.h === 20.5); await B.wait(o => o.t === 'sky' && o.h === 20.5); }],
  ['園の時計が合う', async () => { const t = performance.now(); A.send({ t: 'ck', c: 7 }); const o = await A.wait(o => o.t === 'ck' && o.c === 7), r = performance.now() - t, d = Math.round((o.s + r / 2 - Date.now()) / 100) / 10; return `往復${Math.round(r)}ミリ秒、端末との差${Math.abs(d)}秒`; }],
  ['つなぎ直しても同じ人のまま', async () => { const o = B; B = new One(A.park, 'p03', 'ためし', o.sid).open(); const n = await B.wait(o => o.t === 'hi', 15000); must(n.i === b.i, '別の人として入りました'); must(n.l.length === 1 && n.l[0].r && n.l[0].r[0] === 'ferris' && n.l[0].c && n.l[0].c[2] === 14, '1人目の様子が消えています'); must(n.sky && n.sky.h === 20.5, '時刻が元に戻りました'); await o.wait(() => false, 6000).catch(() => { }); must(o.shut === 4001, '前の接続が残っています'); }],
  ['しばらく休んだあとも届く', async () => { await rest(15000); const n = A.box.length; B.send({ t: 'do', e: 2 }); await A.wait((o) => o.t === 'do' && o.i === b.i && o.e === 2); must(A.box.length > n, '届いていません'); const c = new One(A.park, 'a07', 'ためし').open(), h = await c.wait(o => o.t === 'hi', 15000); c.close(); must(h.l.length === 2 && h.l.some(p => p.r && p.r[0] === 'ferris'), '園の様子が消えています'); return h.b !== b.b ? 'サーバーが一度休んで起きたあとも、園の様子が残っていました' : '15秒たっても、園の様子が残っていました'; }],
  ['帰ると、知らせが届く', async () => { B.close(); await A.wait(o => o.t === 'out' && o.i === b.i); }],
];
const SAID = { wait: '順番待ち', run: '調べています', ok: 'できました', ng: 'できません', no: '調べていません' };
async function run() {
  const L = $('list'), S = $('sum'); line = false; $('again').disabled = true; S.textContent = '調べています。30秒ほどかかります。'; delete S.dataset.s; L.textContent = '';
  const R = STEPS.map(([t]) => { const e = document.createElement('li'), h = document.createElement('b'), s = document.createElement('span'), d = document.createElement('small'); h.textContent = t; d.hidden = true; e.append(h, s, d); L.append(e); const set = (k, x) => { e.dataset.s = k; s.textContent = SAID[k]; d.hidden = !x; d.textContent = x || ''; }; set('wait'); return set; });
  let bad = 0, stop = false, eye = true; for (const [i, [, f, key]] of STEPS.entries()) { if (stop) { R[i]('no'); continue; } R[i]('run'); try { R[i]('ok', await f()); } catch (e) { if (i) bad++; else eye = false; if (key) stop = true; R[i]('ng', e.message); } }
  for (const q of [A, B]) if (q) q.close(); S.dataset.s = bad ? 'ng' : 'ok'; S.textContent = line ? 'サーバーは正常です。いまの回線では、ほかの人とつながれません。携帯の回線や、別の Wi-Fi で試してください。' : bad ? 'サーバーとのつながりに、うまくいかない所があります。この画面の画像を残しておくと、原因を調べやすくなります。' : eye ? 'すべてできました。この端末で、同時プレイができます。' : 'サーバーの働きは、すべて正常です。この端末では3Dの景色を表示できないので、別の端末で遊んでください。'; $('again').disabled = false;
}
$('again').onclick = run; run();

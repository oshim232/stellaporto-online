// ポップコーンのおすそわけ：近くの人に「ちょっとちょうだい」とお願いし、受け入れてもらえたら、その人のケースからつまんで食べる。
// 食べてよい回数とケースの残りは、サーバー（server/treat.js）が数える。ケースの持ち主の画面は、届いた知らせで自分の残りを減らす
import { BITES, okTub } from './share.js';
import { LAST, again as anew } from './acts.js';
import { fit } from './pop-wear.js';
import { TASTE } from './pop-stand.js';
import { rel, turn } from './crowd.js';
import { clamp } from './math.js';
const $ = id => document.getElementById(id), CALL = 'ちょっとちょうだい', bare = t => t.replace(/\|/g, '');
const REACH = 3.4; // 分けてもらえるあいだ、「もらって食べる」を出しておく長さ（m）

export class Treats {
  // on: いっしょに歩くしくみの本体（online.js）
  constructor(on) { this.on = on; $('bshr').onclick = () => this.press(); this.clear(); }
  get a() { return this.on.a; }
  // ask 返事を待っている相手  inn 届いているお願い { i }  got 分けてくれる人 { i, n 残りの回数, til いつまで }  go つまみに行くところ  T つまんで食べる動きの残り（秒）  to 体を向ける相手  sent 食べたと伝えて、返事を待っている
  clear() { this.ask = 0; this.inn = null; this.got = null; this.go = null; this.T = 0; this.to = null; this.sent = 0; this.pick = null; this.ui(); }
  bind() { this.go = null; this.T = 0; this.to = null; }
  mate(i) { return this.on.mates.M.get(i); }
  send(o) { return this.on.net.send({ t: 'sh', ...o }); }
  far(m) { const p = this.a.PLR.p; return Math.hypot(m.x - p[0], m.z - p[2], (m.y - p[1]) * 1.5); }
  // いま、ほかのことをしていないか
  get free() { const a = this.a, L = a.PLR; return a.playing && this.on.on && !L.ride && !L.hold && !a.leaving() && !this.on.duel.mine && !this.on.photo.on; }
  has(m) { return !!(m && m.on && !m.r && !m.away && m.c && m.c[2] > 0 && !this.on.duel.busy(m.i)); }

  // --- お願いする ---
  // 0.2秒ごと。near: いま、近くの人へのボタンを出してよいか
  watch(near) {
    if (!this.free) this.go = null; const g = this.got; if (g) { const m = this.mate(g.i); if (!m || performance.now() > g.til) this.done(); } const m = this.got && this.mate(this.got.i);
    this.pick = !this.free ? null : m ? this.has(m) && this.far(m) < REACH && m.v < .6 ? m : null : near ? this.on.close(this.a.PLR.p, q => this.has(q)) : null; this.ui();
    if (this.pick && !this.got && !this.a.mem.get('shrt')) { this.a.mem.set('shrt', 1); this.a.tip('「ちょっとちょうだい」を押すと、相手のポップコーンを分けてもらえるように、お願いできます。', 7000); }
  }
  ui() { const b = $('bshr'), g = this.got, show = !!this.pick || !!this.ask, t = !show ? '' : g ? 'もらって|食べる' : this.ask ? '返事を|待っています' : 'ちょっと|ちょうだい'; b.hidden = !show; if (t && b.dataset.t !== t) { b.dataset.t = t; const e = b.lastElementChild; e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); } if (show) { const n = g ? g.n : 0, i = b.firstElementChild; if (n) i.dataset.n = n; else delete i.dataset.n; b.setAttribute('aria-label', g ? `もらって食べる（あと${n}回）` : bare(t)); } b.disabled = !!(g ? this.go || this.T > .8 || this.sent : this.ask); b.classList.toggle('hot', !!g); }
  press() { const m = this.pick; if (!m || !this.free) return; if (this.got) return this.walk(m); if (this.ask) return; this.ask = m.i; if (!this.send({ q: 'ask', i: m.i })) this.ask = 0; this.on.pop.stop(); this.face(m); this.ui(); }
  face(m, t = 1.4) { this.to = { i: m.i, t }; }
  // --- 返事をする ---
  asked(o) {
    const m = this.mate(o.i), n = this.inn = { i: o.i }, no = w => { this.inn = null; this.send({ q: 'ans', i: o.i, y: 0, w }); }; if (!m || m.away) return no('no'); if (!this.a.opt.game) return no('off'); if (!this.free) return no('ride'); // 「隠す」にした人からのお願いは、だまって断る
    this.on.fol.ask({ id: 'sh', first: 1, snd: 1, ms: o.ms, k: m.k, t: `${m.cut}さんが、|ポップコーンを|「ちょっと|ちょうだい」と|言っています`, s: `「どうぞ」を|選ぶと、|あなたのケースから|${BITES}回まで|食べられます。`, a: ['どうぞ', () => { this.inn = null; this.send({ q: 'ans', i: o.i, y: 1 }); }], b: ['いまはだめ', () => no('no')], off: () => this.inn !== n });
  }
  why(y, n) { return { no: `${n}さんは、いまは分けられないそうです。`, off: `${n}さんは、お誘いやお願いを受けない設定にしています。`, late: `${n}さんから、返事がありませんでした。`, busy: `${n}さんは、いま手がはなせないようです。`, ride: `${n}さんは、いま手がはなせないようです。`, far: '離れすぎています。そばへ行ってからお願いしてください。', wait: '少し時間をおいてから、お願いしてください。', none: `${n}さんのポップコーンは、もうありません。`, gone: `${n}さんを見失いました。`, old: `${n}さんの画面が古いので、まだお願いできません。${n}さんがページを読み込み直すと、お願いできます。` }[y] || ''; }

  msg(o) {
    const me = this.on.net.i, M = this.on.mates, m = this.mate(o.i), n = m ? m.name : '相手'; if (!this.a.PLR) { if (o.q === 'ask' && o.to === me) this.send({ q: 'ans', i: o.i, y: 0, w: 'ride' }); return; }
    if (o.q === 'ask') { if (o.i === me) return M.own(CALL); M.say(o.i, CALL); if (o.to === me) this.asked(o); }
    else if (o.q === 'stop') { if (this.inn && this.inn.i === o.i) this.inn = null; }
    else if (o.q === 'no') { if (this.ask !== o.i) return; this.ask = 0; this.ui(); this.a.tip(this.why(o.y, n), 5600); }
    else if (o.q === 'off') this.a.tip(o.y === 'far' ? `${n}さんが離れたので、分けられませんでした。` : `${n}さんに、分けられませんでした。`, 5000);
    else if (o.q === 'ok') { // i 分ける人、to もらう人
      const w = this.mate(o.to); if (o.i === me) { M.own('どうぞ'); if (w) this.face(w, 2.4); return; } M.say(o.i, 'どうぞ'); if (o.to !== me) return; M.selfT = 0; this.ask = 0; this.got = { i: o.i, n: o.n, til: performance.now() + o.ms }; this.a.snd.corn('get'); if (m) { this.on.feed(`${m.cut}さんが|ポップコーンを|${o.n}回まで|分けてくれます`, m.k); this.face(m); this.pick = m; } this.ui();
    } else if (o.q === 'ate') this.ate(o, me); else if (o.q === 'end') { this.sent = 0; if (o.k) { this.a.tip('離れすぎています。もう少し近づいてください。', 4200); return this.ui(); } const g = this.got; if (!g) return; const w = this.mate(g.i); this.done(1); const t = o.y === 'late' ? '時間がたったので、もう一度お願いしてください。' : w ? this.why(o.y, w.name) : ''; if (t) this.a.tip(t, 5000); }
  }
  // 分けてもらうのを終わりにする。mute: 知らせない
  done(mute) { const g = this.got, m = g && this.mate(g.i); this.got = null; this.go = null; this.sent = 0; this.pick = null; this.ui(); if (!mute && m) this.on.feed(`${m.cut}さんに|分けてもらう|時間が|終わりました`, m.k); }

  // --- つまんで食べる ---
  // 立つ所：相手のケースに手が届き、体どうしが重ならない長さだけ離れた、空いた所
  gap(b, w) { const L = this.a.PLR, F = b.f, k = p => fit(p.f, p.tub ? p.tub[0] : 0), A = k(w), B = k(b), arm = F.hum ? F.J[11] + F.arm * .8 : .84; return Math.max(A.up[2] * w.s + arm * b.s, (A.up[2] + A.rad) * w.s + (b.tub ? B.up[2] + B.rad : B.up[2] * .7) * b.s + .06, L.b.f.r + .3); }
  walk(m) { if (this.go || this.T > .8 || this.sent || !m.p) return; const a = this.a, L = a.PLR, W = a.W, d = this.gap(L.b, m.p), h = Math.atan2(L.p[0] - m.x, L.p[2] - m.z); let s = null; for (const k of [0, .4, -.4, .8, -.8, 1.3, -1.3, 2, -2, 2.8]) { const x = m.x + Math.sin(h + k) * d, z = m.z + Math.cos(h + k) * d, y = W.groundAt(x, z, m.y + .4, .8); if (y > -50 && Math.abs(y - m.y) < .3 && W.free(x, z, y, L.b.f.r * .7)) { s = [x, y, z]; break; } } if (!s) return a.tip('ここはせまくて、手が届きません。', 4000); this.on.pop.stop(); L.b.ges = null; this.go = { i: m.i, s, t: performance.now(), x: m.x, z: m.z }; this.ui(); }
  // 進む向きと速さ。player.js が、スティックを倒していないあいだ、毎コマ聞いてくる
  lead() { const g = this.go; if (!g) return null; const p = this.a.PLR.p, d = Math.hypot(p[0] - g.s[0], p[2] - g.s[2]); return d < .07 ? { a: 0, v: 0 } : { a: Math.atan2(p[0] - g.s[0], p[2] - g.s[2]), v: clamp(d * 3.2, .35, 2.2) }; }
  // 毎コマ。つまんで食べているあいだ true
  step(dt) {
    const L = this.a.PLR, g = this.go, m = g && this.mate(g.i); if (!this.free) { this.go = null; this.T = 0; this.to = null; return false; }
    if (g) { const d = Math.hypot(L.p[0] - g.s[0], L.p[2] - g.s[2]); if (!m || !this.has(m) || Math.hypot(m.x - g.x, m.z - g.z) > .6 || performance.now() - (L.man || 0) < 200 || performance.now() - g.t > 4000) { this.go = null; this.ui(); } /* 相手が動いたとき、自分で歩いたときは、やめる */ else if (d < .1 && L.v < .4) { const to = Math.atan2(m.x - L.p[0], m.z - L.p[2]); L.face = turn(L.face, to, dt * 11); if (Math.abs(rel(to - L.face)) < .12) { this.go = null; this.sent = performance.now(); this.face(m, LAST.share); this.on.net.move(L.p, L.face, 0, false); if (!this.send({ q: 'bite' })) this.sent = 0; this.ui(); } } }
    if (L.fp && (g || this.T > 0)) { const w = m || (this.to && this.mate(this.to.i)); if (w) { L.yaw = turn(L.yaw, Math.atan2(L.p[0] - w.x, L.p[2] - w.z), dt * 6); L.pitch += (-.3 - L.pitch) * Math.min(1, dt * 4); } } // 主観では、相手のケースのほうを見る
    if (this.sent && performance.now() - this.sent > 4000) { this.sent = 0; this.ui(); }
    const f = this.to, q = f && this.mate(f.i); if (f) { f.t -= dt; if (f.t <= 0 || !q || L.v > .5) this.to = null; else if (!g) L.face = turn(L.face, Math.atan2(q.x - L.p[0], q.z - L.p[2]), dt * 7); }
    if (!(this.T > 0)) return false; const was = this.T; this.T -= dt; if (L.v > .5) this.T = 0; if ((was > .8 && this.T <= .8) || this.T <= 0) this.ui(); return this.T > 0;
  }
  // だれかが、分けてもらった1つぶを食べた。i 食べた人、w ケースの持ち主、b ケースの中身、n あと何回
  ate(o, me) {
    if (!okTub(o.b) || !o.b) return; const L = this.a.PLR, pop = this.on.pop, m = this.mate(o.i), w = this.mate(o.w), t = TASTE[o.b[1]].n, src = o.w === me ? L.b : w && w.p; if (w) { w.c = o.b; if (w.p) w.p.tub = w.c; }
    if (o.w === me) { pop.shared(o.b); if (m) { this.face(m, LAST.share); if (!m.away && o.n === BITES - 1) this.on.feed(`${m.cut}さんが|${t}を|ひとくち|食べました`, m.k); } } // 分けた人は、食べる人のほうを向く
    if (o.i === me) { this.sent = 0; const g = this.got; if (g) { g.n = o.n; if (!o.n) { this.got = null; this.pick = null; } } this.T = LAST.share; L.b.src = src; L.b.ges = null; L.b.hi = 0; anew(L.b, 'share'); this.a.snd.corn('bite'); if (w) this.on.feed(o.n ? `${w.cut}さんの|${t}を|ひとくち|もらいました` : `ごちそうさまでした。|${w.cut}さんの|${t}でした`, w.k); this.ui(); }
    else if (m && m.p && m.on && !m.away && !m.r) { m.p.src = src; m.act = 'share'; m.actT = LAST.share; anew(m.p, 'share'); const e = L.eye || L.p, d = Math.hypot(m.x - e[0], m.z - e[2]); if (d < 14) this.a.snd.corn('bite', .7 * (1 - d / 14)); }
  }
}

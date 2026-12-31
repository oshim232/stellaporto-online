// ほかの人についていく・ついてくる人を追いはらう。
// ついていく：相手の歩いた跡をたどって歩く。相手がマップで移動したときや、はぐれたときは、そばへ移る。相手が乗り物に乗ると、いっしょに乗る。
// 追いはらう：サーバーが2人を引き離し、おたがいの様子が、どちらの画面にも届かなくなる（server/follow.js）。まちがえたときは、すぐにも、あとからでも、もどせる
import { FOES, nameCut, okDev, okMark } from './share.js';
import { face } from './roster.js';
import { scan } from './hira.js';
import { rel, turn } from './crowd.js';
import { clamp, mix, PI } from './math.js';
const GAP = 1.5, LINE = 1.3, SIDE = 1.15, // 相手とのあいだ、何人かでついていくときの列の間隔、横へずれる幅（m）。真うしろだと、相手は自分の体に隠れ、相手のカメラもふさいでしまうので、道の幅があれば、ななめうしろを歩く（1人目は右、2人目は左）
  NEAR = 16, FAR = 26, // これより近ければ、歩ける道をさがす。跡がこれより長くのびたら、そばへ移る（m）
  REST = 1300, // スティックで自分で歩いたあと、またついていくまで（ミリ秒）
  LOST = 40e3, BACK = 6e5, // 見えなくなった相手を待つ長さと、そのあと戻ってきたときに、また、ついていくかを聞く長さ
  CARD = 13e3, UNDO = 25e3, DULL = 500, // 知らせの札と「取り消す」を出しておく長さ。札が出てすぐは、押しても受けつけない（出た拍子に押してしまうのを防ぐ）
  GAME = /^(dive|crew|wing)$/, // 1人ずつ遊ぶ乗り物。いっしょには乗らず、乗り場の近くで待つ
  OWN = /^(dive|crew|wing|parade)$/; // 乗るのも降りるのも、相手に合わせず自分で決める乗り物（パレードは、星コインを使うので）
const $ = id => document.getElementById(id), el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; }, cut = (e, t) => { e.textContent = ''; t.split('|').forEach((x, i) => { if (i) e.append(document.createElement('wbr')); e.append(x); }); return e; };
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), bare = t => t.replace(/\|/g, '');

export class Follow {
  // on: いっしょに歩くしくみの本体（online.js）
  constructor(on) {
    this.on = on; const m = on.a.mem, L = m.get('foes'); let d = m.get('dv'); if (!okDev(d)) m.set('dv', d = [...crypto.getRandomValues(new Uint8Array(16))].map(v => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join('')); this.dv = d; // 端末の番号。追いはらった相手を見分けるためだけに使う
    this.foes = (Array.isArray(L) ? L : []).filter(q => q && okMark(q.u) && typeof q.n === 'string').slice(0, FOES); scan(this.foes); // 追いはらった人 { u 印, k 姿, n 名前, t いつ, z どこで }
    this.by = []; this.here = []; this.told = new Map(); this.met = new Set(); this.Q = []; this.c = null; this.last = null; this.clear();
  }
  get a() { return this.on.a; }
  mate(i = this.i) { return this.on.mates.M.get(i); }
  send(o) { return this.on.net.send({ t: 'fl', ...o }); }
  // 園に入るときに、サーバーへ知らせること
  hi() { return { d: this.dv, x: this.foes.map(q => q.u), f: this.a.opt.tail === false ? 0 : 1 }; }
  // 設定の「ほかの人がついてくること」を変えたとき。「受けない」なら、いまついてきている人も、サーバーがやめさせる
  accept() { this.send({ q: 'set', y: this.a.opt.tail ? 1 : 0 }); }
  bind() { this.a.PLR.lead = () => this.lead(); this.path = []; this.seen = null; this.re = 1; }
  // i 相手の番号  st ask 返事待ち・go ついていく途中・lost 見えない  who 相手の姿と名前  s 列の順番  path 相手の歩いた跡  rd 相手が乗っている物  sat いっしょに乗ったか  re 道をさがし直す
  clear() { this.i = 0; this.st = ''; this.who = null; this.s = 0; this.path = []; this.seen = null; this.rd = ''; this.sat = 0; this.re = 0; this.go = this.mv = this.idle = false; this.off = null; this.hw = this.out = this.dir = this.w = this.on1 = this.t0 = this.wait = this.hopT = this.ck = this.jam = 0; this.cp = null; }
  // 園を移るとき
  leave() { this.clear(); this.by = []; this.here = []; this.met.clear(); this.last = null; this.Q = []; this.shut(); this.chips(); }

  // ============ ついていく ============
  can(m) { return this.on.on && !!m && !m.away && this.i !== m.i; }
  // again: はぐれたあとの、つづき
  start(m, again = 0) {
    const a = this.a; if (!this.on.on) return a.tip('ほかの人とつながっていないので、ついていけません。', 5000); if (!m || m.away || (this.i === m.i && this.st !== 'lost')) return;
    this.clear(); this.i = m.i; this.who = { id: this.on.id(m), k: m.k, n: m.n, cut: m.cut }; this.st = 'ask'; this.t0 = performance.now(); this.again = again; this.last = null; this.send({ q: 'on', i: m.i }); if (!again && a.sheet) a.open(null); this.chips();
  }
  // 自分でやめる
  stop(quiet) { if (!this.i) return; if (this.st !== 'lost') this.send({ q: 'off' }); this.clear(); this.chips(); if (!quiet) this.on.feed('ついていくのを|やめました'); }
  // 自分でほかの所へ移ったときは、ついていくのをやめる（ついていくために移るときは hop が呼ぶので、ここへは来ない）
  stray() { if (this.i && !this.hopping) this.stop(); }
  // 相手が見えなくなった。帰ったのか、追いはらわれたのかは、画面では区別しない
  miss() { this.st = 'lost'; this.t0 = performance.now(); this.go = false; this.path = []; this.seen = null; this.chips(); }
  // 相手が、姿や名前を変えたとき
  named(m) { if (!m || m.i !== this.i) return; this.who = { id: this.on.id(m), k: m.k, n: m.n, cut: m.cut }; this.chips(); }
  // だれかが園に現れたとき。はぐれた相手なら、つづける。しばらくたっていれば、聞いてからにする
  meet(m) {
    if (!m || m.away) return; const id = this.on.id(m); if (this.st === 'lost' && this.who.id === id) return this.start(m, 1); const l = this.last; if (this.i || !l || l.id !== id) return; this.last = null; if (performance.now() - l.t > BACK) return;
    this.ask({ id: 'again', k: m.k, t: `${m.cut}さんが、|見つかりました`, s: 'また、|ついていきますか？', a: ['ついていく', () => this.start(this.mate(m.i))], b: ['今はやめる'], off: () => !this.mate(m.i) || !!this.i });
  }

  // 毎コマ。相手の跡をためて、歩くか、移るか、いっしょに乗るかを決める
  tick(dt) {
    const now = performance.now(), a = this.a, L = a.PLR; this.cards(now); if (!this.i || !L) return; if (!this.on.on) { this.t0 = now; this.go = false; return; }
    if (this.st === 'ask') { if (now - this.t0 > 6000) { this.clear(); this.chips(); a.tip('ついていけませんでした。もう一度お試しください。', 5000); } return; }
    const m = this.mate(); if (!m) { if (this.st !== 'lost') this.miss(); else if (now - this.t0 > LOST) { const w = this.who; this.clear(); this.last = { ...w, t: now }; this.chips(); this.on.feed(`${w.cut}さんを|見失いました。|ついていくのを|終わります`, w.k); } return; }
    if (m.away) return this.stop(); const mine = now - (L.man || 0) < REST, busy = !!a.sheet || !!L.hold || this.on.photo.on || !!this.on.duel.mine || a.leaving() || now < this.wait || $('black').classList.contains('on'), was = this.idle; this.go = this.idle = false; if (this.out && !busy) { this.out = 0; if (L.ride && !OWN.test(L.ride.id) && !(m.r && m.r[0] === L.ride.id)) { this.wait = now + 1200; return a.off(); } } // 乗り物に乗っているときに「ついていく」を押したら、すぐ降りる
    if (m.r) this.aboard(m, L, busy || mine, now); else {
      this.trace(m, now); if (this.rd) { const on = L.ride && L.ride.id === this.rd && this.sat && !OWN.test(this.rd); this.rd = ''; this.sat = 0; this.re = 1; if (on && !a.leaving()) { this.wait = now + 1200; a.off(); return; } } // 相手が降りたら、いっしょに降りる
      if (L.ride || mine) this.re = 1; else if (!busy) this.walk(m, L, dt, now);
    }
    if (this.idle !== was || this.how() !== this.saw) this.chips();
  }
  // 相手の歩いた跡をためる。急に遠くへ動いたら、飛び移ったとみなす
  trace(m, now) { if (!m.on) return; const s = this.seen, p = this.seen = [m.x, m.y, m.z], q = this.path, lim = 2.2 + 7 * clamp((now - (this.tt || now)) / 1000); this.tt = now; if (!s || flat(s, p) > lim || Math.abs(s[1] - p[1]) > lim || q.length > 130) { this.path = []; this.re = 1; return; } const l = q[q.length - 1] || s; if (flat(l, p) > .3) q.push(p); else this.seen = q.length ? p : l; }
  walk(m, L, dt, now) {
    const p = L.p, to = [m.x, m.y, m.z], d = flat(p, to), dy = Math.abs(p[1] - m.y); if (!m.on) return;
    if (this.re) { if (!this.route(p, to, d, dy)) return this.hop(m, now); this.re = 0; }
    if (this.path.length * .3 > d * 1.35 + 1.5 && d < 8 && dy < .6 && (this.k = (this.k || 0) + 1) % 12 === 0 && this.a.CR.clear(p, to, .4)) this.path = []; // 相手が引き返してきたときなど、まっすぐ行けるなら近道をする
    if (this.len > FAR) return this.hop(m, now); this.go = true;
    if (this.mv || this.off || d > .75 || m.v > .1) this.on1 = 0; else if ((this.on1 += dt) > .4) { this.on1 = 0; const o = this.spot(m); if (flat(o, to) > 1 && this.a.CR.clear(p, o, .3)) { this.off = o; this.path = []; } } // 同じ所に重なって立ってしまったとき（いっしょに乗り物を降りたあとなど）は、1歩よける
    // 物に引っかかって進めないときは、道をさがし直し、それでもだめなら、そばへ移る
    const e = this.len - this.gap; if (!this.mv || e < 1.2) { this.ck = 0; this.cp = null; if (this.len > 0 && e < .6) this.jam = 0; return; } this.ck += dt; if (this.cp && this.ck < 1.4) return; const c = this.cp; this.ck = 0; this.cp = p.slice(); if (!c) return; if (flat(c, p) > .9) { this.jam = 0; return; } this.w = 0; if (++this.jam > 1) this.hop(m, now); else this.re = 1;
  }
  // いまの所から相手までの道。近ければ物をよけてつなぎ、だめなら、残っている跡へ戻る
  route(p, to, d, dy) {
    const C = this.a.CR; this.len = 0; if (d < 2.4 && dy < 1) { this.path = []; return true; } if (d < NEAR && dy < 1.4) { const j = C.join(p.slice(), to); if (j) { this.path = []; let a = p; for (const c of j) { const n = Math.ceil(flat(a, c) / .4); for (let i = 1; i <= n; i++) this.path.push([0, 1, 2].map(q => mix(a[q], c[q], i / n))); a = c; } return true; } }
    let k = -1, b = 3; this.path.forEach((c, i) => { const e = flat(c, p); if (e < b && Math.abs(c[1] - p[1]) < 1) { b = e; k = i; } }); if (k < 0 || !C.clear(p, this.path[k], .36)) return false; this.path.splice(0, k); return true;
  }
  // 相手のそばへ移る。ななめうしろの空いた所に立ち、相手と同じほうを見る
  hop(m, now) {
    if (now - this.hopT < 1200) return; if (this.by.includes(this.i) && this.on.net.i > this.i) { this.hw = this.hw || now; if (now - this.hw < 3500) return; } this.hw = 0; this.hopT = now; // おたがいについていくときは、番号の若い人だけが移る（入れ違いをくり返さないように）
    this.wait = now + 1300; this.path = []; this.re = 1; this.jam = this.len = this.w = 0; const [x, y, z] = this.spot(m); this.hopping = 1; this.a.travel(x, y, z, m.a + PI, () => this.a.facing(m)); this.hopping = 0;
  }
  // 列の何番目かで決まる、相手とのあいだと、横へずれる向き
  get gap() { return GAP + Math.floor(this.s / 2) * LINE; } get hand() { return this.s % 2 ? -1 : 1; }
  spot(m) { const W = this.a.W, C = this.a.CR, c = [m.x, m.y, m.z]; for (const d of [this.gap + .3, this.gap + 1.1, 1.3, 3.4]) for (const k of [.62, .3, 0, -.62, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4, PI]) { const b = m.a + PI + k * this.hand, x = m.x + Math.sin(b) * d, z = m.z + Math.cos(b) * d, h = W.groundAt(x, z, m.y + .4, .8); if (h > -50 && Math.abs(h - m.y) < .7 && W.free(x, z, h, .36) && C.clear(c, [x, h, z], .2)) return [x, h, z]; } return c; } // 壁の向こうには立たない
  // 相手が乗り物に乗っているあいだ
  aboard(m, L, busy, now) {
    const a = this.a, id = m.r[0], r = a.W.rides.find(q => q.id === id); this.path = []; this.seen = null; if (!r) return; if (this.rd !== id) { this.rd = id; this.sat = 0; } if (L.ride) { if (L.ride.id === id) this.sat = 1; return; }
    if (id === 'parade') { this.idle = true; if (!this.sat && !busy && r.cost !== undefined) { this.sat = 1; this.join(r, m); } return; } // パレードは、星コインを使うので、聞いてからにする
    if (GAME.test(id) || this.sat) { this.idle = true; if (!busy && flat(L.p, [r.x, 0, r.z]) > 26 && now - this.hopT > 1500) { this.hopT = now; this.wait = now + 1300; this.hopping = 1; a.travel(r.x, r.y, r.z, r.out === undefined ? 0 : r.out); this.hopping = 0; } return; } // 先に自分で降りたときも、下で待つ
    if (busy) return; this.sat = 1; this.wait = now + 1600; this.on.feed(`${this.who.cut}さんと|いっしょに|乗ります`, this.who.k); a.board(r);
  }
  // 相手がパレードに乗ったとき。「いっしょに乗る」を選んだら、同じ山車へ
  join(r, m) { const n = r.cost; this.Q = this.Q.filter(v => v.id !== 'pd'); if (this.c && this.c.id === 'pd') this.shut(); /* 「見に行く」の札（parade-ui.js）は、こちらに替える */ this.ask({ id: 'par', ms: 25e3, k: m.k, t: `${this.who.cut}さんが|パレードに|乗りました`, s: n ? `星コイン${n}枚で、|いっしょに|踊れます。` : 'いっしょに|踊れます。', a: ['いっしょに乗る', () => { const L = this.a.PLR; if (L.ride || this.a.leaving()) return; r.near(m.r && m.r[1]); this.a.board(r); }], b: ['ここで待つ'], off: () => !m.r || m.r[0] !== 'parade' || !!this.a.PLR.ride }); }
  // 進む向きと速さ。player.js が、スティックを倒していないあいだ、毎コマ聞いてくる
  lead() {
    const m = this.go && this.mate(); if (!m) { this.mv = false; return null; } const L = this.a.PLR, dt = Math.min(.08, (performance.now() - (this.lt || 0)) / 1000); this.lt = performance.now(); const p = L.p, q = this.path, C = this.a.CR, end = [m.x, m.y, m.z];
    if (this.off) { const o = this.off, d = flat(p, o); if (d > .25 && m.v < .5 && !this.path.length) return { a: Math.atan2(p[0] - o[0], p[2] - o[2]), v: Math.min(1.8, d * 2 + .4) }; this.off = null; }
    // 跡のうち、いまの自分にいちばん近い点まで進んだことにする（内がわの角は、自然に近道になる）。壁の向こうの点へは飛ばない
    let k = 0, bd = 1e9; for (let i = 0, s = 0; i < q.length && s < 2.6; i++) { if (i) s += flat(q[i - 1], q[i]); const d = flat(q[i], p); if (d < bd - .01) { bd = d; k = i; } } if (k && (k < 4 || C.clear(p, q[k], .3))) q.splice(0, k);
    const P = [...q, end], n = P.length, way = i => { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)], x = b[0] - a[0], z = b[2] - a[2], t = Math.hypot(x, z); return t > .01 ? [x / t, z / t] : null; }; // way: その点での進む向き
    const f = n > 1 && way(0), gone = f ? (p[0] - P[0][0]) * f[0] + (p[2] - P[0][2]) * f[1] : 0, far = flat(p, P[0]); let l = n < 2 || (far > 1.4 && gone < 0) ? far : -clamp(gone, -1.4, .4), to = null, eye = null; const side = (i, w = this.w) => { const h = n > 1 && way(i); return h ? [P[i][0] - h[1] * w, P[i][1], P[i][2] + h[0] * w] : P[i]; }; // 進む向きに向かって右が (-z, x)
    for (let i = 1; i < n; i++) { l += flat(P[i - 1], P[i]); if (!to && l > .85) { const o = side(i), h = way(i) || [0, 0]; if (flat(o, p) > .55 && ((o[0] - p[0]) * h[0] + (o[2] - p[2]) * h[1] > 0 || i === n - 1)) to = i; } if (eye === null && l > 2.8) eye = i; } this.len = l; if (to === null) to = n - 1; if (eye === null) eye = n - 1;
    const e = l - this.gap, walk = m.v > .35, was = this.mv; this.mv = walk ? e > (was ? -.6 : .2) : e > (was ? .1 : .6); if (!this.mv) return { a: 0, v: 0 }; // 相手が歩いているあいだは、追いついても足を止めず、同じ速さで歩く
    // 少し先まで道の幅があれば、ななめうしろへ寄る
    let want = 0; const r = Math.max(.38, L.b.f.r + .04); if (n > 1) for (const o of [SIDE, SIDE * .5]) { const w = o * this.hand, c = side(to, w); if (C.clear(p, c, r) && C.clear(c, side(eye, w), r)) { want = w; break; } } this.w += clamp(want - this.w, -dt * 1.5, dt * 1.5);
    const T = side(to), g = side(eye), a = Math.atan2(p[0] - T[0], p[2] - T[2]); this.dir = was ? turn(this.dir, a, dt * 9) : a; // 向きは、くるくる変わらないように、少しずつ変える
    if (performance.now() - (L.gaze || 0) > 2400) { const w = Math.atan2(p[0] - g[0], p[2] - g[2]); L.yaw = turn(L.yaw, w, dt * clamp(Math.abs(rel(w - L.yaw)) * 1.7, .1, 2)); } // 自分で見回していないときは、カメラを進むほうへ、ゆっくり向ける
    const slow = clamp(1.6 - Math.abs(rel(a - this.dir)), .25, 1); return { a: this.dir, v: (walk ? clamp(m.v + e * 1.4, 0, e > 7 ? 7.2 : 6.2) : clamp(e * 1.6, .7, 5.9)) * slow };
  }

  // ============ 届いた知らせ ============
  hello(o, same) {
    const f = o || {}; this.by = Array.isArray(f.by) ? f.by : []; this.here = Array.isArray(f.here) ? f.here : []; if (this.i && same) { const m = [...this.on.mates.M.values()].find(m => this.on.id(m) === this.who.id); if (m) { this.st = 'lost'; this.start(m, 1); } else this.miss(); } else if (this.i) this.clear(); this.found(); this.chips();
  }
  msg(o) {
    const w = this.who, a = this.a; if (o.q === 'ok') { if (o.i !== this.i) return; this.s = o.s; this.st = 'go'; this.re = 1; if (!this.again) { this.out = 1; this.on.feed(`${w.cut}さんに|ついていきます`, w.k); if (!a.mem.get('folt')) { a.mem.set('folt', 1); a.tip('ついていくあいだも、自分で歩いたり、見回したりできます。やめるときは、左上の「やめる」を押します。', 8000); } } this.chips(); }
    else if (o.q === 'no') { if (o.i !== this.i) return; const n = bare(w.cut); this.clear(); this.chips(); a.tip({ off: `${n}さんには、いま、ついていけません。`, old: `${n}さんの画面が古いので、まだついていけません。${n}さんがページを読み込み直すと、ついていけます。` }[o.y] || `${n}さんを見失いました。`, 6000); }
    else if (o.q === 'end') { if (!this.i) return; this.clear(); this.chips(); this.on.feed(`${w.cut}さんには、|いま、|ついていけません`, w.k); }
    else if (o.q === 'by') this.tails(o.l, o.n); else if (o.q === 'here') { this.here = o.l; this.found(); this.list(); } else if (o.q === 'shoo') this.shooed(o);
  }
  // ついてきている人の顔ぶれが変わった
  tails(l, n) {
    const now = performance.now(); for (const i of this.by) if (!l.includes(i)) setTimeout(() => { const m = this.mate(i); if (m && !m.away && !this.by.includes(i)) this.on.feed(`${m.cut}さんは、|ついてくるのを|やめました`, m.k); }, 2500); /* つなぎ直しただけのこともあるので、少し待ってから知らせる */ this.by = l; const m = n && this.mate(n); if (m) {
      if (m.away) return this.send({ q: 'drop', i: n }); // 「隠す」にした人には、ついてこさせない
      const id = this.on.id(m), old = this.told.get(id) || 0; this.told.set(id, now); if (now - old > 18e4 || !old) this.ask({ id: 'by' + n, k: m.k, snd: 1, t: `${m.cut}さんが、|あとに|ついてきています`, s: '追いはらうと、|おたがいに|見えなくなります。', a: ['いいよ'], b: ['追いはらう', () => this.shoo(n)], off: () => !this.by.includes(n) });
    } this.chips(); this.list();
  }

  // ============ 追いはらう・もどす ============
  shoo(i) { this.sure = 0; if (!this.mate(i)) return; if (!this.send({ q: 'shoo', i })) this.a.tip('つながっていないので、追いはらえませんでした。つながってから、もう一度お試しください。', 6000); }
  shooed(o) {
    const m = this.mate(o.i); if (!m || !okMark(o.u)) return; const z = m.on && this.a.zone([m.x, m.y, m.z]), q = { u: o.u, k: m.k, n: m.n, t: Date.now(), z: z ? z.n : '' }; this.keep([q, ...this.foes.filter(v => v.u !== o.u)].slice(0, FOES)); this.met.add(o.u); this.by = this.by.filter(i => i !== o.i); if (this.i === o.i) this.clear(); if (this.a.sheet === 'ev') this.a.open(null); // 一覧から追いはらったときも、すぐ「取り消す」を出す
    this.a.snd.pip(660, 0, .16, .06, 'triangle', .7); this.ask({ id: 'undo', first: 1, ms: UNDO, k: m.k, t: `${m.cut}さんを|追いはらいました`, s: 'おたがいに|見えません。|あとで|もどすときは、|左上の人数を|押してください。', rv: 1, a: ['取り消す', () => this.back(o.u)], b: ['このまま'], off: () => !this.foes.some(v => v.u === o.u) }); this.chips(); this.list();
  }
  // もどす。サーバーにつながっていなくても、次に入るときから、また見えるようになる
  back(u) { const q = this.foes.find(v => v.u === u); if (!q) return; this.keep(this.foes.filter(v => v.u !== u)); this.here = this.here.filter(v => v !== u); if (this.on.on) this.send({ q: 'back', u }); this.on.feed(`${nameCut(q.n)}さんを|もどしました`, q.k); this.list(); }
  keep(L) { this.foes = L; this.a.mem.set('foes', L); }
  // 友だちだけの園に、前に追いはらった人がいるとき。招待した相手と会えないままにならないように、1回だけ聞く
  found() {
    if (this.on.mode !== 'prv') return; for (const u of this.here) { const q = this.foes.find(v => v.u === u); if (!q || this.met.has(u)) continue; this.met.add(u); this.ask({ id: 'at' + u, ms: 3e4, k: q.k, t: `前に追いはらった|${nameCut(q.n)}さんが、|この園にいます`, s: 'もどすと、|おたがいに|見えるように|なります。', rv: 1, a: ['もどす', () => this.back(u)], b: ['このまま'], off: () => !this.here.includes(u) }); }
  }

  // ============ 画面 ============
  // 知らせの札。ほかの札や画面が出ているあいだは待ち、1枚ずつ出す { id, k 顔, t 文, s 小さな文, a・b ボタン [文字, すること], ms 出しておく長さ, off 要らなくなったか, first 先に出す, snd 音を出す, rv 右のボタンのほうを目立たせる }
  ask(c) { this.Q = this.Q.filter(v => v.id !== c.id); if (c.first) { const n = this.c; if (n && n.id !== c.id) this.Q.unshift(n); this.Q.unshift(c); this.shut(); } else if (!this.c || this.c.id !== c.id) this.Q.push(c); }
  room() { const a = this.a, d = this.on.duel, L = a.PLR; return a.playing && !a.sheet && !a.leaving() && !L.hold && !this.on.photo.on && !d.mine && !d.ask && !d.inn && !this.on.hall.card && !(L.ride && GAME.test(L.ride.id)); }
  cards(now) {
    const c = this.c; if (c) { if ((c.off && c.off()) || now > c.end) this.shut(); else if (!this.room()) { this.shut(); if (c.end - now > 2000) this.Q.unshift({ ...c, ms: c.end - now, first: 0, snd: 0 }); } return; }
    if (!this.Q.length || !this.room()) return; const n = this.Q.shift(); if (n.off && n.off()) return; n.end = now + (n.ms || CARD); this.c = n; const e = $('fq'), p = cut(el('p'), n.t), w = el('div', '', n.rv ? 'two rv' : 'two'); e.textContent = ''; p.append(cut(el('small'), n.s));
    for (const [t, f] of [n.a, n.b]) { const b = el('button', t); b.onclick = () => { if (this.c !== n || performance.now() - now < DULL) return; this.shut(); if (f) f(); }; w.append(b); } e.append(face(n.k), p, w); e.hidden = false; if (n.snd) this.a.snd.duel('call');
  }
  shut() { this.c = null; $('fq').hidden = true; }
  list() { if (this.a.sheet === 'ev') this.on.people(); }
  // 左上の札に書く、いまの様子
  how() { const L = this.a.PLR, R = L && L.ride, m = this.mate(); return this.st === 'lost' || !this.on.on ? 'さがしています' : this.idle ? 'もどるのを待っています' : !R ? 'あとを歩いています' : !(m && m.r && m.r[0] === R.id) ? '降りたら追いかけます' : R.id === 'parade' ? 'いっしょに踊っています' : 'いっしょに乗っています'; }
  // 左上の札：ついていく相手と、ついてきている人の数
  chips() {
    const on = this.on.mode !== 'solo', f = $('cfl'), b = $('cby'), w = this.who, t = this.saw = this.how(), key = on && w ? w.k + w.n + t : ''; f.hidden = !key; if (key && f.dataset.k !== key) { f.dataset.k = key; f.textContent = ''; const d = el('span', '', 'nm'); d.append(cut(el('b'), w.cut), el('i', t)); f.append(face(w.k), d, el('u', 'やめる')); f.setAttribute('aria-label', `${w.n}さん：${t}。押すと、ついていくのをやめます`); }
    const n = on ? this.by.filter(i => { const m = this.mate(i); return m && !m.away; }).length : 0; b.hidden = !n; if (n) b.lastElementChild.textContent = `ついてくる人 ${n}人`;
  }
  // 「追いはらった人」の欄。園につながっていなくても出す
  rows() {
    if (!this.foes.length) return []; const day = t => new Date(t).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' }), L = [el('h3', '追いはらった人')];
    for (const q of this.foes) { const r = el('div', '', 'pr'), d = el('span', '', 'nm'), b = el('button', 'もどす'), t = `${day(q.t) === day(Date.now()) ? 'きょう' : day(q.t)} ${new Date(q.t).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}`; d.append(cut(el('b'), nameCut(q.n)), el('span', t + (q.z ? '　' + q.z : ''))); if (this.on.on && this.here.includes(q.u)) d.append(el('span', 'いま、この園にいます', 'at')); b.setAttribute('aria-label', `${q.n}さんをもどす`); b.onclick = () => this.back(q.u); r.append(face(q.k), d, b); L.push(r); }
    L.push(el('p', '追いはらった人とは、おたがいに見えません。「もどす」を押すと、また会えます。', 'none sm')); return L;
  }
}

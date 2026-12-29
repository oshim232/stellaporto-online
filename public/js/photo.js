// 写真：ファインダーで構図とポーズを決めて撮り、スマホやパソコンに保存する。撮った写真は、この端末の中（IndexedDB）にだけ残り、どこへも送らない
import { GOODS, idOf, SHOPS, soldAt } from './goods.js';
import { paint, fonts } from './photo-frame.js';
import { LAST, again as anew } from './acts.js';
import { PI, clamp, mix, norm, cross, smooth } from './math.js';
const $ = id => document.getElementById(id), el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; };
const KEEP = 30, SHOT = 14; // 残しておく枚数、1枚の写真を仕上げるのに重ねて描くコマ数
const SIZE = { mini: [1e6, .72], low: [1.9e6, .8], mid: [2.4e6, .86], high: [3.8e6, 1] }; // 写真の画素数と、描く細かさ
const POSE = [['', 'そのまま'], ['wave', '手をふる'], ['cheer', 'ばんざい'], ['heart', 'ハート'], ['point', '指さす'], ['dance', 'おどる'], ['clap', '拍手'], ['bow', 'おじぎ']], SIDE = [['', '中央'], [1, '右'], [-1, '左']];
const FR = [['', '枠なし'], ['plain', '白いふち'], ...GOODS.frame.map(([k, n], i) => [k, n.replace(/の枠$/, ''), idOf(7, i + 1)])], NG = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // NG: iPhone と iPad。写真アプリへ入れるには、共有の画面を通す
const two = v => String(v).padStart(2, '0'), day = (d, s = '.') => [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join(s);

// ============ アルバム（この端末の中だけ）============
let dbp = null; const mem = []; // mem: 端末に書けないときの控え（ページを閉じると消える）
const db = () => dbp || (dbp = new Promise(r => { try { const q = indexedDB.open('stella-photo', 1); q.onupgradeneeded = () => q.result.createObjectStore('p', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = q.onblocked = () => r(null); } catch (_) { r(null); } }));
const run = (mode, f) => db().then(d => new Promise(r => { if (!d) return r(null); try { const t = d.transaction('p', mode), q = f(t.objectStore('p')); t.oncomplete = () => r(q ? q.result : true); t.onerror = t.onabort = () => r(null); } catch (_) { r(null); } }));
async function all() { const L = await run('readonly', s => s.getAll()); return [...(L || []), ...mem].sort((a, b) => b.id - a.id); }
async function keep(p) { if (!await run('readwrite', s => s.put(p))) mem.push(p); const L = await all(); for (const o of L.slice(KEEP)) await drop(o.id); }
async function drop(id) { const i = mem.findIndex(p => p.id === id); if (i >= 0) mem.splice(i, 1); await run('readwrite', s => s.delete(id)); }

export class Photo {
  constructor(on) { this.net = on; this.a = on.a; this.on = false; this.me = 1; this.fr = 0; this.po = 0; this.sd = 0; this.z = 1; this.zs = 1; this.burst = null; this.box = null; this.shot = null; this.cur = null; this.urls = []; this.pt = 0; this.n = this.a.mem.get('shots', 0);
    $('phx').onclick = () => this.stop(); $('phc').onclick = () => this.shoot(); $('pha').onclick = () => { this.stop(); this.a.open('al'); }; $('phz').oninput = e => this.zoom(+e.target.value); $('pvs').onclick = () => this.save(); $('pvh').onclick = () => this.send(); $('pvg').onclick = () => this.back(); $('pvd').onclick = () => this.trash(); }
  bind() { this.on = false; this.burst = null; this.hide(); const me = this; this.a.R.hooks.push({ prep(r, cam) { if (!me.on || !me.self || !r.dynLights) return; const R = norm(cross(cam.d, [0, 1, 0])); r.dynLights.push({ p: [0, 1, 2].map(i => cam.p[i] + R[i] * .7 + (i === 1 ? .55 : 0)), r: Math.min(9, me.D + 3.5), c: [5.7, 5.1, 4.1].map(v => v * clamp(me.D * me.D / 6, .25, 1.7)) }); } }); } // 自分を撮るときは、カメラの横からほんのり照らす。日かげや夜でも、顔が暗くならない
  // パレードの山車の上では、選んだときだけポーズをとる（「そのまま」なら、踊りつづける）
  get pose() { const r = this.a.PLR.ride; return r ? r.body && this.po ? POSE[this.po][0] : null : this.me ? POSE[this.po][0] : null; }
  toggle() { if (!$('pv').hidden) return; if (this.on) this.stop(); else this.start(); }
  // n: はじめに選ぶ枠（買った枠の番号）
  start(n) {
    const a = this.a, L = a.PLR; if (!a.playing || !L || this.on || a.leaving() || this.net.duel.mine || (a.DV && a.DV.mode) || (a.SF && a.SF.mode)) return; if (a.sheet) a.open(null); this.net.pop.stop(); this.on = true; if (n) this.fr = 1 + n; if (FR[this.fr][2] && !this.net.shop.have.has(FR[this.fr][2])) this.fr = 0; this.z = this.zs = 1; this.box = null; L.v = 0; L.hold = (dx, dy, k) => this.drag(dx, dy, k); this.p0 = L.pitch; if (Math.abs(L.pitch) > .5) L.pitch = .5 * Math.sign(L.pitch); $('hud').classList.add('photo'); $('ph').hidden = false; this.ui(); this.last(); a.cut(); fonts(this.where());
    if (!a.mem.get('snap')) { a.mem.set('snap', 1); this.say('なぞると向き、2本の指で大きさが変わります。'); }
  }
  stop() { if (!this.on || this.burst) return; this.on = false; const L = this.a.PLR; if (L) { L.hold = null; L.b.pose = ''; } this.hide(); this.a.cut(); }
  hide() { $('hud').classList.remove('photo'); $('ph').hidden = true; $('phw').className = ''; }
  say(t) { const e = $('pho'); e.textContent = t; e.className = 'on'; clearTimeout(this.sT); this.sT = setTimeout(() => { e.className = ''; }, 3600); }
  where() { const L = this.a.PLR; if (L.ride) return L.ride.nm || L.ride.n; const z = this.a.zone(L.p); return z ? z.n : 'ステラポルト'; }
  info() { return { place: this.where(), date: day(new Date()), no: this.n + 1 }; }

  // --- 操作 ---
  // パソコンのキー：Enter と Space で撮り、Esc で1つもどる
  key(k, on) { const pv = !$('pv').hidden; if (!pv && !this.on) return false; if (!on || k === 'f') return false; if (k === 'escape') { if (pv) this.back(); else this.stop(); } else if (!pv) { if (k === 'enter' || k === ' ') this.shoot(); else if (k === 'p') this.stop(); } return true; }
  drag(dx, dy, k) { const L = this.a.PLR; if (k) return this.zoom(this.z * k, 1); const s = .0046 * (this.self ? 1 : clamp(this.fov() / 1.05, .22, 1)); if (L.ride) { if (!L.ride.drag) L.lookX -= dx * s; else L.ride.drag(dx); L.lookY = clamp(L.lookY - dy * s, -1.2, 1.2); } else { L.yaw -= dx * s; L.pitch = clamp(L.pitch - dy * s, this.self ? -.95 : -1.2, this.self ? .42 : 1.2); } }
  // z: 1 がふつう、小さいほど大きく写る
  zoom(z, raw) { this.z = raw ? clamp(z, .26, 2.4) : Math.pow(2, -z / 50); if (raw) $('phz').value = Math.round(-50 * Math.log2(this.z)); }
  get self() { return this.me && !this.a.PLR.ride; }
  fov() { const tall = this.box && this.box.h > this.box.w; return 2 * Math.atan(Math.tan((tall ? 62 : 50) * PI / 360) * this.zs); }
  ui() {
    const a = this.a, ride = !!a.PLR.ride, chip = (box, t, on, f, k) => { const b = el('button', t, k); b.setAttribute('aria-pressed', on); b.onclick = f; box.append(b); return b; }, sg = $('phs'), P = $('php'), F = $('phf'); sg.textContent = P.textContent = F.textContent = ''; sg.hidden = ride; P.hidden = !this.self && !(ride && a.PLR.ride.body && !a.PLR.fp); $('phk').hidden = !this.self; $('phz').value = Math.round(-50 * Math.log2(this.z));
    [['自分を撮る', 1], ['景色を撮る', 0]].forEach(([t, v]) => chip(sg, t, this.me === v, () => { if (this.me === v) return; this.me = v; this.z = 1; this.ui(); a.cut(); })); POSE.forEach(([k, t], i) => chip(P, t, this.po === i, () => { this.po = i; this.pt = 0; a.snd.tick(1); this.ui(); this.see(P); })); $('phk').lastChild.textContent = SIDE[this.sd][1]; $('phk').onclick = () => { this.sd = (this.sd + 1) % 3; a.snd.tick(1); this.ui(); };
    FR.forEach(([k, t, id], i) => { const own = !id || this.net.shop.have.has(id); if (!own && i > 7) return; chip(F, t, this.fr === i, () => { if (!own) return this.say(`${SHOPS[soldAt(id)[0]].n}で売っています。`); this.fr = i; a.snd.tick(1); this.ui(); this.see(F); this.draw(); }, own ? '' : 'no'); }); this.draw();
  }
  see(box) { const b = box.querySelector('[aria-pressed=true]'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  // 写る範囲。縦長の画面では 3:4、横長の画面では 4:3。ボタンの場所を残して、できるだけ大きく取る
  layout(w, h) { const cs = getComputedStyle($('ph')), t = parseFloat(cs.paddingTop) || 0, b = parseFloat(cs.paddingBottom) || 0, l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0, tall = h > w; let W, H, x, y; if (tall) { const y0 = t + 58, room = h - y0 - b - 190; H = Math.min(w * 4 / 3, Math.max(200, room)); W = H * .75; x = (w - W) / 2; y = y0 + Math.max(0, (room - H) * .3); } else { const x0 = l + 12; H = Math.min(h - t - b - 24, (w - x0 - r - 236) * .75); W = H * 4 / 3; x = x0 + Math.max(0, (w - x0 - r - 236 - W) / 2); y = t + (h - t - b - H) / 2; } this.box = { x, y, w: W, h: H, W: w, H: h }; const e = $('ph'); e.dataset.v = tall ? 'p' : 'l'; for (const [k, v] of [['x', x], ['y', y], ['w', W], ['h', H]]) e.style.setProperty('--' + k, v.toFixed(1) + 'px'); this.draw(); }
  // 選んだ枠を、写る範囲に重ねて見せる
  draw() { const B = this.box, cv = $('phg'); if (!B) return; const k = Math.min(2, devicePixelRatio || 1), W = Math.round(B.w * k), H = Math.round(B.h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const c = cv.getContext('2d'); c.clearRect(0, 0, W, H); paint(FR[this.fr][0], c, W, H, this.info()); const f = this.fr; if (FR[f][0]) fonts(this.where()).then(() => { if (this.fr === f && this.on && cv.width === W) { c.clearRect(0, 0, W, H); paint(FR[f][0], c, W, H, this.info()); } }); }

  // --- ファインダー ---
  view(dt, c) {
    if (!this.on) return null; const a = this.a, L = a.PLR, b = L.b, w = $('view').clientWidth || innerWidth, h = $('view').clientHeight || innerHeight; if (this.net.duel.mine || a.leaving()) { this.burst = null; this.stop(); return null; } if (!this.box || this.box.W !== w || this.box.H !== h) this.layout(w, h); if (this.wasRide !== !!L.ride) { this.wasRide = !!L.ride; this.ui(); }
    this.zs += (this.z - this.zs) * (1 - Math.exp(-dt * 12)); const B = this.box, q = this.shot = this.self ? this.mine(dt, L, b) : this.sight(c, L, b), K = Math.tan(q.fov / 2) * h / B.h, as = w / h, nx = (B.x + B.w / 2) / w * 2 - 1, ny = 1 - (B.y + B.h / 2) / h * 2, R = norm(cross(q.d, q.up)), U = cross(R, q.d); L.eye = q.p; return { p: q.p, d: norm(q.d.map((v, i) => v - R[i] * nx * K * as - U[i] * ny * K)), up: q.up, fov: 2 * Math.atan(K), near: .08 }; // 写る範囲のまんなかが、写真のまんなかになるように向ける
  }
  dir(L) { const c = Math.cos(L.pitch); return [-Math.sin(L.yaw) * c, Math.sin(L.pitch), -Math.cos(L.yaw) * c]; }
  sight(c, L, b) { b.peek = false; if (L.ride) return { p: c.p, d: c.d, up: c.up || [0, 1, 0], fov: this.fov() }; b.hide = true; return { p: [L.p[0], (L.sy === undefined ? L.p[1] : L.sy) + b.f.eye * b.s, L.p[2]], d: this.dir(L), up: [0, 1, 0], fov: this.fov() }; }
  // 自分を撮る：カメラは自分の前へまわり、姿はいつもカメラのほうを向く。なぞると、背景を選べる
  mine(dt, L, b) {
    const F = b.f, W = this.a.W, B = this.box, tall = B.h > B.w, fov = (tall ? 50 : 42) * PI / 180, K = Math.tan(fov / 2), z = this.zs, H = F.hum ? F.H : 1.62, d = this.dir(L), up = [0, 1, 0], R = norm(cross(d, up)), U = cross(R, d), near = 1 - smooth(.45, 1, z), sy = L.sy === undefined ? L.p[1] : L.sy, T = [L.p[0], sy + mix(H * .56, F.hum ? F.eye : .98, near), L.p[2]], ox = -SIDE[this.sd][0] * (tall ? .36 : .46) || 0, oy = -.10 * (1 - near); let D = H * (tall ? 1.62 : 1.5) * z / (2 * K);
    const at = q => [0, 1, 2].map(i => T[i] - q * (d[i] - R[i] * ox * K * B.w / B.h + U[i] * oy * K)); let ok = D; for (let q = .4; q <= D + .01; q += .14) { const c = at(q); if (c[1] < W.groundAt(c[0], c[2], T[1], .4) + .18 || W.blocked(c[0], c[1], c[2], .16)) { ok = Math.max(.5, q - .2); break; } } this.D = this.D === undefined || !(dt > 0) ? ok : ok < this.D ? mix(this.D, ok, Math.min(1, dt * 18)) : mix(this.D, ok, Math.min(1, dt * 7)); const p = at(this.D);
    b.hide = false; L.face = Math.atan2(p[0] - L.p[0], p[2] - L.p[2]) - .10; b.yaw = L.face; b.look = .08; b.nod = clamp(Math.atan2(sy + F.eye - p[1], Math.max(.6, this.D)) * .7, -.3, .3); const k = POSE[this.po][0]; if (k) { this.pt -= dt; if (this.pt <= 0) { anew(b, k); this.pt = LAST[k] || 3; } } return { p, d, up, fov };
  }

  // --- 撮る ---
  // シャッター：景色を止めたまま、写真の大きさで何コマか重ねて描き、なめらかに仕上げる（main.js の step が、毎コマ snap を呼ぶ）
  shoot() { if (!this.on || this.burst || !this.shot || !$('pv').hidden) return; const a = this.a; this.burst = { n: 0 }; $('phw').className = 'on'; a.snd.shutter(); if (this.net.on) this.net.net.send({ t: 'do', e: 5 }); }
  snap() {
    const a = this.a, R = a.R, q = a.q, u = this.burst, B = this.box; try {
      if (!u.old) { const [px, sub] = SIZE[q.base] || SIZE.low, as = B.w / B.h, h = Math.sqrt(px / as), dpr = Math.min(devicePixelRatio || 1, 1); u.old = [q.maxPix, q.dpr, R.sub]; u.wait = 2; q.maxPix = px * 1.02; q.dpr = 1; R.sub = sub; R.resize(h * as / dpr, h / dpr, true); u.cam = { ...this.shot, near: .08 }; return; } if (u.wait-- > 0) return;
      R.frame(u.cam, 0); if (++u.n < SHOT) return; const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = R.W; cv.height = R.H; c.drawImage(R.cv, 0, 0); this.undo(); this.make(cv, c);
    } catch (e) { console.error(e); this.undo(); $('phw').className = ''; this.say('撮れませんでした。もう一度お試しください。'); }
  }
  undo() { const u = this.burst, a = this.a, R = a.R, q = a.q, v = $('view'); this.burst = null; if (u && u.old) { [q.maxPix, q.dpr, R.sub] = u.old; R.resize(v.clientWidth || innerWidth, v.clientHeight || innerHeight, true); } }
  async make(cv, c) {
    const o = this.info(), k = FR[this.fr][0]; try { if (k) { await fonts(o.place); const f = document.createElement('canvas'); f.width = cv.width; f.height = cv.height; const g = f.getContext('2d'); g.drawImage(cv, 0, 0); paint(k, g, f.width, f.height, o); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(f, 0, 0); f.width = f.height = 1; }
      const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', .93)); if (!b) throw new Error('写真を作れませんでした'); const p = { id: Date.now(), w: cv.width, h: cv.height, at: o.place, d: await b.arrayBuffer() }; cv.width = cv.height = 1; this.a.mem.set('shots', ++this.n); keep(p).then(() => this.last()); this.show(p, 1);
    } catch (e) { console.error(e); this.say('撮れませんでした。もう一度お試しください。'); } $('phw').className = '';
  }

  // --- できあがり・保存 ---
  file(p) { const d = new Date(p.id); return new File([p.d], `stellaporto-${day(d, '')}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`, { type: 'image/jpeg' }); }
  // fresh: いま撮った写真（アルバムから開いたときは 0）
  show(p, fresh) { this.cur = { p, fresh, f: this.file(p) }; this.free(); const u = URL.createObjectURL(this.cur.f); this.urls.push(u); $('pvi').src = u; $('pvi').alt = `${p.at}で撮った写真`; $('pv').hidden = false; const can = !!(navigator.canShare && navigator.share && navigator.canShare({ files: [this.cur.f] })); this.can = can; $('pvs').textContent = NG || matchMedia('(pointer:coarse)').matches ? 'スマホに保存' : 'パソコンに保存'; $('pvh').hidden = !can || NG; $('pvg').textContent = fresh ? 'もう一枚撮る' : 'もどる'; $('pvt').textContent = NG ? can ? '次の画面で「画像を保存」を選ぶと、「写真」に入ります。' : '写真を長押しして、「“写真”に保存」を選んでください。' : ''; $('pvs').hidden = NG && !can; $('pvs').focus({ preventScroll: true }); }
  free() { for (const u of this.urls) URL.revokeObjectURL(u); this.urls = []; }
  async save() {
    const q = this.cur; if (!q) return; const t = $('pvt'); if (NG && this.can) { try { await navigator.share({ files: [q.f] }); t.textContent = '「画像を保存」を選んだ写真は、「写真」に入っています。'; } catch (e) { if (!e || e.name !== 'AbortError') t.textContent = '写真を長押しして、「“写真”に保存」を選んでください。'; } return; }
    const a = el('a'), u = URL.createObjectURL(q.f); a.href = u; a.download = q.f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); t.textContent = '「ダウンロード」に保存しました。入っていないときは、写真を長押しして保存してください。'; if (!matchMedia('(pointer:coarse)').matches) t.textContent = '「ダウンロード」に保存しました。'; this.a.snd.corn('get');
  }
  async send() { const q = this.cur; if (q) try { await navigator.share({ files: [q.f] }); } catch (_) { } }
  back() { const q = this.cur; $('pv').hidden = true; $('pvi').removeAttribute('src'); this.free(); this.cur = null; if (q && !q.fresh) this.album(); }
  async trash() { const q = this.cur, b = $('pvd'); if (!q) return; if (b.dataset.y !== '1') { b.dataset.y = 1; b.textContent = 'もう一度押すと消えます'; clearTimeout(this.dT); this.dT = setTimeout(() => { b.dataset.y = ''; b.textContent = 'この写真を消す'; }, 3000); return; } clearTimeout(this.dT); b.dataset.y = ''; b.textContent = 'この写真を消す'; await drop(q.p.id); this.back(); this.last(); }
  // ファインダーのすみに、最後に撮った写真を小さく出す
  async last() { const L = await all(), e = $('pha'), p = L[0]; if (this.lu) URL.revokeObjectURL(this.lu); this.lu = p ? URL.createObjectURL(new Blob([p.d], { type: 'image/jpeg' })) : ''; e.style.backgroundImage = p ? `url("${this.lu}")` : ''; e.classList.toggle('none', !p); }
  // アルバムの画面
  async album() { const b = $('all'), L = await all(); this.free(); b.textContent = ''; $('aln').textContent = L.length ? `写真は、この端末の中にだけ、新しいものから${KEEP}枚まで残ります。残しておきたい写真は、早めに保存してください。` : 'まだ写真がありません。右上のカメラのボタンで撮れます。'; for (const p of L) { const e = el('button'), i = el('img'), u = URL.createObjectURL(new Blob([p.d], { type: 'image/jpeg' })); this.urls.push(u); i.src = u; i.alt = `${p.at} ${day(new Date(p.id))}`; i.loading = 'lazy'; e.append(i); e.onclick = () => this.show(p, 0); b.append(e); } }
}

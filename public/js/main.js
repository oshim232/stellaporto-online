// 起動・進行・画面操作
import { gl, initGL, dropGL, drain, compiled, caps } from './gl.js';
import { Renderer, QUAL, TIERS } from './renderer.js';
import { buildMaterials, buildNoise } from './materials.js';
import { buildWorld, AREA } from './world.js';
import { DET } from './mesh.js';
import { lighting } from './timeofday.js';
import { People, loadCast } from './people.js';
import { Crowd, turn } from './crowd.js';
import { LAST, free, again as anew } from './acts.js';
import { Friends, FRIENDS } from './friends.js';
import { picker, spots, tags, face, nameOf, roleOf, known } from './roster.js';
import * as full from './full.js';
import { FX } from './fx.js';
import { Dive } from './dive.js';
import { Crew, NAME as SHIP } from './crew.js';
import { Wing } from './wing.js';
import { Parade } from './parade.js';
import { Wyrms } from './wyrm.js';
import { Board } from './board.js';
import { Tubs } from './pop-wear.js';
import { Pop, starPay, coin } from './pop.js';
import { Shop } from './shop.js';
import { peek } from './w-shops.js';
import { SHOPS } from './goods.js';
import { Photo } from './photo.js';
import { Fest } from './yatai.js';
import { STANDS, TASTE, front } from './pop-stand.js';
import { Maze } from './maze.js';
import { Bobo } from './bobo.js';
import { Splash } from './flume.js';
import { ForestShow } from './flume-show.js';
import { OrbShow } from './orb-sky.js';
import { EA } from './w-dome.js';
import { Online } from './online.js';
import { Player } from './player.js';
import { Sound } from './audio.js';
import { nearest } from './canal-path.js';
import { hira } from './hira.js';
import { PI, TAU, norm, cross, clamp, mix, smooth } from './math.js';

const $ = id => document.getElementById(id), QS = new URLSearchParams(location.search), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mem = {
  get(k, d = null) { try { const v = localStorage.getItem('stella.' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem('stella.' + k, JSON.stringify(v)); } catch (_) { } }, del(k) { try { localStorage.removeItem('stella.' + k); } catch (_) { } },
};
const opt = { q: mem.get('q', 'auto'), snd: mem.get('snd', true), who: mem.get('who', 'm01'), wear: mem.get('wear', 'mix'), ppl: mem.get('ppl', 1), wx: QS.get('wx') || mem.get('wx', 'sun'), full: mem.get('full', true), game: mem.get('game', true), hang: mem.get('hang', true), tail: mem.get('tail', true), hira: hira.on };
if (!known(opt.who)) opt.who = 'm01'; loadCast(); let R, W, PE, CR, FR, fx, BD, PLR, DV, SF, WY, WG, PD, MZ, BB, FS, q, hour = +QS.get('h') || 15.2, state = 'load', zone = null, tw = null, fire = true, body, last = 0, sheet = null; const snd = new Sound(), sleep = ms => new Promise(r => setTimeout(r, ms));
const WX = { sun: { cover: -9, haze: 1, wet: 0 }, cloud: { cover: .84, haze: 1.5, wet: 0 }, rain: { cover: .635, haze: 1.1, wet: 1 } }, wxKey = () => ON.wx() || opt.wx, wx = () => WX[wxKey()] || WX.sun; // 空模様：雲の量（負なら雲なし）・霞・路面の濡れ
let wxOn = '', stale = false; const light = h => { wxOn = wxKey(); return lighting(h, wx()); }, relight = () => { if (R.home) stale = true; else R.setLight(light(hour), false); }, fresh = () => { if (stale && R && !R.home) { stale = false; R.setLight(light(hour), false); } }; // 海の中や宇宙にいるあいだの変化は、園へ戻ってから映す
// いっしょに歩くしくみに渡す道具
const dark = () => DV && DV.dark ? DV : WG && WG.dark ? WG : null; // 自分だけ空の時刻を変えている乗り物。園の時刻は h0 に控えておく
const ON = new Online({
  opt, mem, snd, AREA, get R() { return R; }, get W() { return W; }, get PE() { return PE; }, get PLR() { return PLR; }, get DV() { return DV; }, get SF() { return SF; }, get WG() { return WG; }, get WY() { return WY; }, get PD() { return PD; }, get CR() { return CR; }, get fx() { return fx; }, get sheet() { return sheet; }, get playing() { return state === 'play'; }, get ready() { return state === 'title'; }, get weatherIs() { return wxOn; }, get mapMode() { return mmode; }, get q() { return q; }, get cam() { return lastCam; }, cut() { if (R) { R.frameNo = 0; R.cas[2].c = null; } }, photo: n => ON.photo.start(n), leaving: () => leaving || busy,
  calm, touch, fly: (...a) => fly(...a), board: r => ride(r), off: () => leave(), open: id => open(id), travel: (...a) => travel(...a), tip: (t, ms) => { if (state === 'play') tip(t, ms); else why(t); }, show: (a, b) => show(a, b), zone: p => findZone(p), card: m => mateCard(m), timeUI: () => timeUI(), whoUI: () => whoUI(), facing: m => { PLR.face = turnTo(m); PLR.pitch = -.06; },
  setHour(h) { const d = dark(); if (d) { d.h0 = h; return; } hour = h; tw = null; if (R && R.L) { relight(); clockUI(); } }, goTime: h => goTime(h), weather() { if (R && R.L && !tw && !dark()) relight(); },
  jump(d) { if (PLR) PLR.r0 = (PLR.r0 || 0) + d; if (fx) fx.fw.shift(d); if (W) W.sh.mono -= d; }, gesture(k) { // 近くに人がいればその人へ、いなければカメラのほうへ向いて見せる。指さすときは、のばした腕が見ている先を指すように、ななめに立つ
    if (!k) return; ON.pop.stop(); const own = PLR.fp || PLR.ride, m = own ? null : ON.close(PLR.p); body.hi = 0; anew(body, k); body.ges = { k, t: LAST[k], to: own ? null : m ? turnTo(m) : PLR.yaw + (k === 'point' ? free(body) * .42 : .3) }; },
});
ON.pop = new Pop(ON); ON.shop = new Shop(ON); ON.photo = new Photo(ON); ON.fest = new Fest(ON); // 星コインとポップコーン、お店と着がえ、写真、屋台ゲーム
const vw = () => $('view').clientWidth || innerWidth, vh = () => $('view').clientHeight || innerHeight; // 画面いっぱいに広げた描画面の大きさ

// --- 読み込み ---
// 携帯では、メモリーが足りないとページごと落とされて、その場では何も知らせられない。そこで進み具合を端末に書き残し、
// 次に開いたとき途中のままなら一段軽い設定で始める。描画機能だけが止まったときは、ページはそのままで軽く組み立て直す。
const BACK = '画面に戻ったので、描画を組み立て直しています。', VER = 3, phone = touch || Math.min(screen.width, screen.height) < 820, HALT = Symbol('halt');
let gen = 0, tier = 'low', redo = 'mini', stage = '', okT = 0, painted = 0, shown = -1e5, resume = null, back = null, uiOk = false, hideT = 0, want0 = 'low', weak = false; const segs = [];
const rank = t => TIERS.indexOf(t), lower = t => TIERS[Math.max(0, rank(t) - 1)], save = t => mem.set('tier', { t, v: VER }), mark = sub => mem.set('run', { t: tier, s: stage + (sub ? '・' + sub : ''), at: Date.now() });
function pick() { // weak: 描く力の弱い端末。同じ設定のまま、画面の細かさだけ控える
  if (QUAL[QS.get('q')]) return QS.get('q'); const n = caps.name || '', w = Math.min(screen.width, screen.height), h = Math.max(screen.width, screen.height), old = mem.get('tier');
  weak = /Adreno \(TM\) [3-5]\d\d|Adreno \(TM\) 6[01]\d|Mali-[T4]|Mali-G[357][12]\b|PowerVR|SwiftShader|llvmpipe/i.test(n) || navigator.deviceMemory < 4 || (/iPhone|iPod/.test(navigator.userAgent) && (w < 390 || (w === 414 && h <= 896)));
  let t = phone || weak ? 'low' : /Intel|UHD|Iris|HD Graphics|Radeon\(TM\) Graphics|Vega \d+ Graphics/i.test(n) ? 'mid' : 'high'; if (QUAL[opt.q]) t = phone && opt.q === 'high' ? 'mid' : opt.q; if (old && old.v === VER && QUAL[old.t] && rank(old.t) < rank(t)) t = old.t; return t;
}
const why = m => { $('why').textContent = m || ''; $('why').hidden = !m; };
const fail = m => { state = 'dead'; $('stx').textContent = '表示できませんでした'; $('lite').hidden = true; why(m); };
const again = (m, t = 'mini') => { state = 'again'; redo = t; bar(1, 'もう一度読み込む'); $('start').disabled = false; $('start').classList.add('ok'); $('lite').hidden = true; why(m); };
const bar = (k, t) => { $('start').firstElementChild.style.transform = `scaleX(${k})`; if (t) $('stx').textContent = t; };
const cover = () => { clearTimeout(hideT); $('title').hidden = false; $('title').classList.remove('off', 'live'); $('hud').classList.remove('on'); $('hud').setAttribute('aria-hidden', 'true'); }; // 表紙を出す
const wait = () => new Promise(r => { let ok = 0; const f = () => { if (!ok) { ok = 1; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 60); });
// 進み具合を見せ、GPU が追いつくのを待つ。裏に回っているあいだは進めない
async function prog(my, k, t, sub) {
  const live = () => { if (my !== gen) throw HALT; }; live(); if (t) stage = t; if (t || sub) { bar(k, t); mark(sub); } else bar(k); if (R) R.pump();
  if (t || performance.now() - painted > 45) { await wait(); painted = performance.now(); } live(); while (document.hidden) { await sleep(200); live(); } await drain(); live();
}
// 描画機能が始められない。前に落ちたときの影響で、アプリを開き直すまで使えないことがある
const noGL = t => 'WebGL2RenderingContext' in window ? again('描画機能を開始できませんでした。前に止まったときの影響が残っているようです。アプリ（ブラウザー）を完全に終了してから、もう一度開いてください。', t) : fail('この端末のブラウザーは WebGL2 に対応していません。Safari や Chrome の最新版でお試しください。');
async function main() {
  const ok = initGL($('view')); if (ok && !caps.hdr) return fail('この端末のグラフィックス機能では表示できません。別の端末でお試しください。');
  const r = mem.get('run'); let t = pick(), m = ''; mem.del('run'); want0 = t; if (!ok) return noGL(t);
  // 途中のままの記録が3分以内なら落ちたとみなす。時間がたっていれば自分で閉じただけかもしれないので、1回は同じ設定で試す
  if (r && QUAL[r.t] && !QS.has('q') && (Date.now() - r.at > 18e4) && !mem.get('miss')) mem.set('miss', 1);
  else if (r && QUAL[r.t] && !QS.has('q')) { mem.del('miss'); opt.q = 'auto'; mem.set('q', 'auto'); if (r.t === 'mini') return again(`前回は、いちばん軽い設定でも「${r.s}」の途中で止まりました。アプリ（ブラウザー）を完全に終了してから、もう一度お試しください。`); t = lower(r.t); save(t); m = `前回は「${r.s}」の途中で止まったため、軽い設定で読み込んでいます。`; }
  run(t, m);
}
// t の設定で園を組み立てる。2回目からは描画面ごと新しくする
async function run(t, m) {
  const my = ++gen; tier = t; state = 'load'; $('alt').hidden = true; okT = acc = cnt = calmT = 0; tgt = 1 / 60; drop = null; if (sheet) open(null); why(m); cover();  $('start').disabled = true; $('start').classList.remove('ok'); $('lite').hidden = t === 'mini'; bar(0, '園を組み立てています');
  try {
    if (my > 1 || !gl) { ON.duel.clear(1); ON.fest.stop(1); if (PLR && PLR.unbind) PLR.unbind(); dropGL(); { const d = dark(); if (d) hour = d.h0; } if (DV) DV.hud(false); if (WG && WG.mode) WG.shut(); if (SF) { SF.unlook(); SF.hud(false); } stale = false; $('dv').className = ''; $('dr').classList.remove('on'); $('black').classList.remove('on'); $('bw').textContent = ''; R = W = PE = CR = FR = fx = BD = PLR = DV = SF = WY = WG = PD = MZ = body = zone = tw = near = null; leaving = busy = false; hands(null); const o = $('view'), n = o.cloneNode(false); n.width = n.height = 1; o.replaceWith(n); o.width = o.height = 1; mapReset(); await sleep(350); while (document.hidden) await sleep(200); if (my !== gen) return; if (!initGL(n) || !caps.hdr) return noGL(t); }
    await boot(my);
  } catch (e) { if (my !== gen || e === HALT) return; if (e.net) { mem.del('run'); gen++; console.error(e); return again('人やキャラクターの形を受け取れませんでした。通信の状態を確かめて、もう一度お試しください。', t); } trouble(e); }
}
async function boot(my) {
  const cv = $('view'), P = (k, t, s) => prog(my, k, t, s); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (my !== gen || state === 'dead') return; const away = document.hidden || performance.now() - shown < 3000; if (!away) return trouble(new Error('描画機能が止まりました')); save1(); here(); if (document.hidden) { back = tier; state = 'lost'; gen++; } else run(tier, BACK); });
  q = { ...QUAL[tier], base: tier }; for (const k of ['mat', 'nrm', 'gmap', 'dome', 'volDirs', 'scale', 'seg', 'bevel', 'nodet', 'sgn']) if (QS.get(k)) q[k] = +QS.get(k); DET.seg = q.seg; DET.bevel = q.bevel; if (rank(tier) < 2) caps.multi = null; applyOpt();
  await P(.02, '石と煉瓦を焼いています'); PE = new People(null, q); const mat = await buildMaterials(q.mat, k => P(.02 + .2 * k), q.nrm), noise = await buildNoise(() => P(.22));
  await P(.23, '駅と城を建てています'); R = new Renderer(cv, q); R.mat = mat; R.noise = noise; W = await buildWorld(q, k => P(.23 + .3 * k)); await P(.55, '来園者とキャラクターを招いています'); PE.W = W; { const j = loadCast(); let ok = 0; j.p.then(() => { ok = 1; }, e => { ok = e; }); while (!ok) { await sleep(40); await P(.55 + .04 * j.k); } if (ok !== 1) throw ok; } for (const k of PE.build()) await P(.59 + .09 * k); R.setScene(W.sc);
  await P(.68, '光を測っています'); fx = new FX(W, q); BD = [0, 1, 2, 3].map(k => new Board(W, k)); while (!R.pump()) { await sleep(20); await P(.69); } await compiled(async () => { await sleep(20); await P(.7); }); R.sky.init(); await P(.7); for (const k of R.bakeVolume()) await P(.7 + .12 * k); body = PE.add(opt.who, { hero: 1, s: 1 }); PLR = new Player(W, body); ON.bind(); ON.pop.bind(); ON.shop.bind(); ON.photo.bind(); ON.fest.bind(); { const h = ON.hour(); if (h !== null) hour = h; } CR = new Crowd(W, PE, q.ppl, opt.wear); FR = new Friends(W, PE); R.hooks.push(PE, WY = new Wyrms(q), new Tubs(W, PE, q), fx, ...BD); applyPpl(); W.rides.push(DV = new Dive({ R, W, PE, PLR, snd, q, touch, calm, light, mem, vw, vh, dusk() { if (R.L.night > .55) return false; this.h0 = hour; hour = 20.2; R.setLight(light(hour), false); return true; }, dawn() { hour = this.h0; this.dark = 0; R.setLight(light(hour), false); clockUI(); }, onKept() { const s = kept(); if (s) { mem.del('dkept'); tip(s, 6500); } }, onScore(p, c) { ON.star(p, c); const n = starPay(c); mem.set('dkept', { p, c, n }); /* 結果を見せるまでの控え */ $('drw').textContent = n + '枚'; ON.pop.earn(n, '', 1); /* 知らせは出さず、結果の表に書く */ } }));
  { const c = W.rides.find(r => r.id === 'crew'); SF = new Crew({ R, W, PE, PLR, snd, q, touch, calm, light, mem, vw, vh, send: o => ON.net.send({ t: 'sf', ...o }), hid: n => ON.hid(n), worn: (i, me) => me ? ON.shop.w : (ON.mates.M.get(i) || {}).w, onEnd: o => ON.hall.onEnd(o), leave: (again, why) => { if (!SF || !SF.mode || leaving) return; const at = { d: SF.d, s: SF.me, again: 1 }; leave().then(() => { if (why) tip(why, 6500); if (again) ON.hall.join(at, 1); }); } }); Object.assign(c, { step: dt => SF.step(dt), aim: (k, e) => SF.aim1(k, e), exit() { SF.exit(); ON.hall.left(); } }); }
  W.rides.push(WG = new Wing({ R, W, PE, PLR, snd, q, touch, calm, mem, vw, vh, wy: WY, opt, coat: () => ON.seatNo(), black: f => black(f), leave: () => { if (PLR.ride === WG && !leaving && !busy) leave(); }, dusk() { WG.h0 = hour; tw = null; hour = 18.45; R.setLight(WG.sunset(lighting(hour, { cover: -9, haze: 1, wet: 0 })), false); }, dawn() { hour = WG.h0; R.setLight(light(hour), false); clockUI(); }, earn: (n, told) => ON.pop.earn(n, '', told ? '' : 1), onScore: o => ON.wing(o) })); WG.co = ON.party;
  PD = new Parade({ R, W, PE, PLR, CR, snd, q, calm, mem, pop: ON.pop, hour: () => hour, who: () => opt.who, mates: () => ON.mates.M.values(), area: AREA, playing: () => state === 'play' && !(PLR.ride === WG && !WG.free) /* 竜の冒険のあいだは、パレードの曲も知らせも出さない */, leaving: () => leaving || busy, tip: (t, ms) => tip(t, ms), show: (a, b) => show(a, b), feed: (t, k) => ON.feed(t, k), ask: c => ON.fol.ask(c), travel: (...a) => travel(...a), leave: () => { if (PLR.ride === PD.ride && !leaving && !busy) leave(); } });
  MZ = new Maze({ W, PLR, ON, snd, mem, tip: (t, ms) => tip(t, ms), show: (a, b) => show(a, b), travel: (...a) => travel(...a), playing: () => state === 'play' && !leaving && !busy && !ON.duel.mine });
  R.hooks.push(new Splash({ W, q, snd, calm, riding: () => PLR.ride && PLR.ride.id === 'flume', busy: () => state !== 'play' }));
  FS = new ForestShow({ W, PE, snd, q, who: () => opt.who });
  R.hooks.push(new OrbShow({ W, PLR, ON, snd, q, calm, touch, tip: (t, ms) => tip(t, ms), show: (a, b) => show(a, b) }));
  BB = new Bobo({ W, PLR, ON, PE, snd, calm, who: () => opt.who, rid: () => CR.rid, again: () => { PLR.r0 = R.time; wake(SEE[0]); }, leave: () => { if (PLR.ride === BB.ride && !leaving && !busy) leave(); }, tip: (t, ms) => tip(t, ms), show: (a, b) => show(a, b), cam: () => PLR.eye || [0, 2, 0] });
  await P(.82, wx().cover < 0 ? '空を塗っています' : '空に雲を浮かべています'); W.clock = hour; const L = light(hour); R.L = L; R.wet = wx().wet; R.sky.set(L.sky); R.sky.startClouds(0, false); while (!R.sky.step(1)) await P(.82 + .07 * R.sky.job.i / (q.tiles * q.tiles)); R.sky.cur = 1 - R.sky.cur; R.sky.blend = 0;
  await P(.89, '日ざしを当てています'); let n = 0; await R.firstLight(L, () => P(Math.min(.95, .89 + .001 * ++n)));
  // 小さな画面で1枚、次に本来の大きさで1枚。工程ごとに区切って描き、どこで止まったかも残す
  await P(.95, '最初の景色を描いています'); R.resize(96, Math.round(96 * vh() / vw())); for (const s of step(.016, true)) await P(.96, '', s); R.resize(vw(), vh()); for (const s of step(.016, true)) await P(.98, '', s); step(.016); await P(1);
  PLR.bind(cv, ui); PLR.on = true; PLR.onStep = v => snd.step(v); { const far = b => { const e = PLR.eye || [0, 2, 0]; return Math.hypot(b.c[0] - e[0], b.c[1] - e[1], b.c[2] - e[2]); }; fx.fw.onBurst = b => snd.boom(far(b), b.R / 40, b.kk); fx.fw.onRise = b => snd.rise(far(b), b.L); } buildUI(); clockUI(); segs.forEach(f => f());
  bar(1, resume ? '続きから歩く' : ON.label()); $('start').disabled = false; $('start').classList.add('ok'); $('lite').hidden = true; if (!$('why').hidden) why(resume ? '組み立て直しました。もといた場所から続けられます。' : rank(tier) < rank(want0) ? '軽い設定で読み込みました。画質は、あとから設定で変えられます。' : ''); { const s = kept(); if (s) why($('why').textContent + s); } state = 'title'; ON.titleUI(); if (resume) $('alt').hidden = true; stage = '表紙の景色を動かしています'; mark(); setTimeout(() => { if (my === gen) $('title').classList.add('live'); }, 120); spin(my); if (QS.has('auto')) start(QS.get('auto') || 'solo');
}
// 星すくいの途中で描画が止まったら、そこまでの点を残す。結果を見せられなかった記録は、次の表紙で知らせる
function save1() { try { if (DV && DV.mode === 'sea' && DV.got) DV.bank(); } catch (e) { console.error(e); } }
const kept = () => { const k = mem.get('dkept'); return k ? `星すくいの記録（${Number(k.p).toLocaleString('ja-JP')}点・星${k.c}こ・星コイン${k.n}枚）は、残してあります。` : ''; };
// いまの場所を覚えて、組み立て直したあとの続きに使う
function here() { if (state === 'play' && PLR && W) { const r = PLR.ride, p = r ? r.beside ? r.exitAt(r.at) : [r.x, r.y, r.z] : PLR.p; resume = { p: [p[0], p[1], p[2]], yaw: PLR.yaw }; } }
// 読み込みや描画に失敗したら、一段軽くして組み立て直す。いちばん軽くてもだめなら理由を出す
function trouble(e) {
  if (state === 'dead' || state === 'again') return; console.error(e); ON.duel.clear(1); save1(); here(); mem.del('run'); const m = String(e && e.message || e).split('\n').filter(Boolean).slice(0, 2).join(' ').slice(0, 110);
  if (tier !== 'mini') { const t = lower(tier), s = stage; opt.q = 'auto'; mem.set('q', 'auto'); save(t); return run(t, state === 'load' ? `「${s}」の途中で止まったため、軽い設定で読み込み直しています。` : '描画が止まったため、軽い設定で読み込み直しています。'); }
  gen++; dropGL(); cover(); again('この端末では描画の途中で問題が起きました。アプリ（ブラウザー）を完全に終了してから、もう一度お試しください。（記録：' + stage + '／' + m + '）');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) return mem.del('run'); shown = performance.now(); if (back) { const t = back; back = null; run(t, BACK); } else if (state === 'load' || (state === 'title' && okT < 4)) mark(); });
addEventListener('pagehide', () => { mem.del('run'); if (state !== 'dead') { here(); back = tier; gen++; state = 'lost'; dropGL(); } }); addEventListener('pageshow', e => { if (e.persisted && back) { const t = back; back = null; run(t, BACK); } });
$('lite').onclick = () => { if (state !== 'load' || tier === 'mini') return; const t = lower(tier); save(t); run(t, '軽い設定で読み込んでいます。'); };
// 画質の選び直し。質感まで変わるときは、その場で読み込み直す
function setQ() { const t = phone && opt.q === 'high' ? 'mid' : opt.q; if (QUAL[t] && rank(t) > rank(tier)) { here(); mem.del('tier'); run(t, '選んだ画質で読み込み直しています。'); } else applyOpt(); }
function applyOpt() { const m = { mini: [.5, .7e6, .5, 2, 1], low: weak || opt.q === 'low' ? [.55, 1e6, .7, 2, 1.25] : [.62, 1.4e6, .8, 2, 1.75], mid: [.66, 1.6e6, .85, 2, 1.75], high: phone ? [.8, 2.4e6, 1, 2, 2.25] : [.8, 3.2e6, 1.4, 1, 2] }[opt.q === 'auto' || !QUAL[opt.q] ? q.base : opt.q]; if (!QS.get('scale')) q.scale = m[0]; q.maxPix = m[1]; q.det = m[2]; q.every1 = m[3]; q.dpr = m[4]; if (R) { R.sub = q.scale; R.resize(vw(), vh(), true); } }
function applyPpl() { let i = 0; const n = Math.max(6, CR.ag.length * [.35, .7, 1][opt.ppl] - ON.mates.size); for (const a of CR.ag) { a.p.hide = i >= n; i++; } }

// --- ループ ---
// 「遊ぶ」「しぐさ」を開いているあいだは、カメラの向きを少し変え、メニューに隠れない所へキャラクターを寄せる
const EASE = [0, 0]; function aside(dt, cam) {
  let x = 0, y = 0; const h = innerHeight; if ((sheet === 'gs' || sheet === 'sg') && !PLR.ride && !ON.duel.mine) { const e = $(sheet), w = e.offsetWidth; if (w > innerWidth * .9) y = e.offsetHeight / h; else if (e.offsetHeight > h * .9) x = w / h; }
  const k = calm ? 1 : Math.min(1, dt * 7); EASE[0] += (x - EASE[0]) * k; EASE[1] += (y - EASE[1]) * k; if (Math.abs(EASE[0]) + Math.abs(EASE[1]) < .002) return cam; const T = Math.tan(cam.fov / 2), d = cam.d, r = norm(cross(d, [0, 1, 0])), u = cross(r, d); return { ...cam, d: norm([0, 1, 2].map(i => d[i] + (r[i] * EASE[0] - u[i] * EASE[1]) * T)) };
}
let lastCam = null, acc = 0, cnt = 0, calmT = 0, tgt = 1 / 60, drop = null, need = 5, up = false;
// 前のコマからの動きを知らせる番号は数が限られるので、ボートと丸太の舟は、カメラに近い5つだけに渡す
const PID = [78, 79, 80, 151, 152];
function lend() { const e = PLR && PLR.eye || [0, 0, 0], L = W.pool || (W.pool = W.dyn.filter(d => d.pool)); for (const d of L) { d.id = 0; d.far = Math.hypot(d.it.x - e[0], d.it.z - e[2]); } L.sort((a, b) => a.far - b.far); PID.forEach((id, i) => { if (L[i]) L[i].id = id; }); for (const d of L) { d.it.d[15] = d.id; d.own = !!d.id; } }
function dyn(t) { W.clock = hour; lend(); for (const d of W.dyn) { d.pm = d.m; const m = d.m = d.fn(t), a = d.it.d; if (!d.pm) d.pm = m; a[0] = m[0]; a[1] = m[4]; a[2] = m[8]; a[3] = m[12]; a[4] = m[1]; a[5] = m[5]; a[6] = m[9]; a[7] = m[13]; a[8] = m[2]; a[9] = m[6]; a[10] = m[10]; a[11] = m[14]; d.it.x = m[12]; d.it.y = m[13] + d.cy; d.it.z = m[14]; if (d.own && d.id) R.motion(d.id, m, d.pm); } }
const POSE = { a: 0, pos: null, eye: [0, 0, 0] };
function titleCam(t) { // 表紙：広場に並んだ4体と城。縦画面は正面から、横画面は4体が右に来るように立つ
  const u = calm ? 0 : t * .05, a = vw() / vh(), tall = a < 1.05, f = (tall ? 66 : 48) * PI / 180, T = Math.tan(f / 2) * a, x0 = tall ? .24 : -1.9, z0 = 36.4; if (Math.abs(POSE.a - a) > .002) { POSE.a = a; const c = tall ? 0 : mix(.2, .4, clamp((a - 1.3) / .9)), w = Math.min(1.03, (2 * T * 6.8 - 1.4) / 3.05), e = tall ? .3 : 0; POSE.pos = {}; ['m02', 'm01', 'm04', 'm03'].forEach((k, i) => { const d = (i % 3 ? 6.6 : 7.1) + e; POSE.pos[k] = [x0 + d * T * c + (i - 1.5) * w * d / 6.8, z0 - d]; }); }
  const x = x0 + (tall ? .22 : .4) * Math.sin(u * 1.3), y = 1.3 + .1 * Math.sin(u * .9), z = z0 - .25 * Math.sin(u * .7); POSE.eye[0] = x; POSE.eye[2] = z; return { p: [x, y, z], d: norm([(x0 - x) * .12, tall ? .058 : .13, -1]), fov: f, near: .2 };
}
// 画面の大きさに合わせる。回転や全画面の切り替えでは、知らせが来たあとで寸法が変わる端末があるので、毎コマ見比べて落ち着いたら描き直す
const FIT = { w: 0, h: 0, t: 0 };
function fit(now) { if (document.activeElement === $('ni') || ON.photo.burst) return; const w = vw(), h = vh(); /* 文字を書くあいだはキーボードで画面が縮むことがあるので、組み立て直さない */ if (w !== FIT.w || h !== FIT.h) { FIT.w = w; FIT.h = h; FIT.t = now; } else if (FIT.t && now - FIT.t > 90) { FIT.t = 0; R.resize(w, h); if (sheet === 'mp') mapUI(); } }
function spin(my) {
  last = performance.now(); const loop = now => {
    if (my !== gen || state === 'lost' || state === 'dead') return; requestAnimationFrame(loop); if (document.hidden || busy) { last = now; return; } const raw = (now - last) / 1000; last = now; fit(now); const dt = clamp(raw, .001, .08); try { step(dt); } catch (e) { return trouble(e); } adapt(raw);
    if (okT < 4) { okT += Math.min(raw, .25); if (okT >= 4) { mem.del('run'); mem.del('miss'); } } // 4秒動いたら、読み込みは無事に終わったとみなす
  }; requestAnimationFrame(loop);
}
function step(dt, slow) { // slow: 工程ごとに区切って描く（読み込み時）
  if (ON.photo.burst && !slow) return ON.photo.snap(); rest(); // 写真を仕上げるあいだは、景色を止めておく
  if (state === 'play' && PLR.ride && PLR.ride.step && PLR.ride.step(dt)) { PD.hush(); FS.hush(); return ON.mates.hide(); } // 海の中は、乗り物の側で描く
  const t = ON.clock(R.time, dt); R.time = t - dt; if (tw) { tw.t += dt / tw.d; const k = Math.min(1, tw.t), e = k * k * (3 - 2 * k); hour = mix(tw.a, tw.b, e); if (k >= 1) { hour = tw.b; tw = null; R.setLight(light(hour), false); } else if ((R.frameNo % 3) === 0) R.quickLight(light(hour)); clockUI(); }
  { const d = wx().wet - R.wet; if (d) R.wet += clamp(d, -dt * .4, dt * .6); } PD.move(dt, t); BB.step(dt, t); ON.fest.run(dt, t); dyn(t); let cam; if (state === 'play') { cam = ON.duel.run(dt) || ON.duel.after(dt, PLR.update(dt, t)); cam = ON.photo.view(dt, cam) || ON.shop.view(dt, cam) || ON.fest.view(dt, cam) || aside(dt, cam); if (PLR.ride && PLR.ride.dur && !leaving && (t - PLR.r0 > PLR.ride.dur - 1.5 || PLR.ride.end && t - PLR.r0 > 30 && PLR.ride.end(t))) leave(); if (PLR.ride && PLR.ride.call) { tip(PLR.ride.call, 9000); PLR.ride.call = ''; snd.pip(988, 0, .5, .06, 'sine', 1); snd.pip(784, .28, .8, .06, 'sine', 1); wake(12000); } } else { cam = titleCam(t); body.hide = true; } const e = cam.p; peek(W, e); FR.update(dt, state === 'play' && !PLR.ride ? PLR.p : null, opt.who, body.f.eye, state === 'play' ? null : POSE); FS.update(dt, t, e, state === 'play' ? 1 - Math.min(1, PD.march.g * 1.4) : 0); CR.show = fx.fw.on; CR.update(dt, t, state === 'play' && !PLR.ride ? PLR.p : [e[0], 0, e[2]], cam.d, body.f.r * 1.2, ON.mates.size ? ON.mates.near(e) : null); CR.carry(dt, t, e, W.busy); if (opt.ppl < 2 || ON.mates.size) { let i = 0; const n = Math.max(6, CR.ag.length * [.35, .7, 1][opt.ppl] - ON.mates.size); for (const a of CR.ag) a.p.hide = i++ >= n; } // ほかの人が増えたぶん、園の来園者を減らして重さをそろえる
  body.tub = ON.duel.mine ? 0 : ON.pop.worn; body.peek = PLR.fp && !PLR.ride && state === 'play' && !ON.fest.g; const use = state === 'play' ? ON.fest.step(dt) : ''; /* use: 屋台の景品を使っているときの姿勢 */ if (ON.duel.mine) { ON.pop.stop(); /* 遊んでいるあいだの動きは duel.js が決める */ } else if (state === 'play' && ON.treat.step(dt)) body.pose = 'share'; else if (state === 'play' && ON.pop.step(dt)) body.pose = 'eat'; else if (use) body.pose = use; else if (ON.photo.on && ON.photo.pose !== null) body.pose = ON.photo.pose; else if (body.ges) { const g = body.ges; g.t -= dt; if (g.t > 0 && PLR.v < .5) { body.pose = g.k; if (g.to !== null && !PLR.ride) PLR.face = turn(PLR.face, g.to, dt * 9); } else { body.ges = null; body.pose = ''; } } else if (body.hi > 0) { body.hi -= dt; body.pose = body.hi > .35 && PLR.v < .4 ? 'wave' : ''; } else if (PLR.ride && PLR.ride.step1) PLR.ride.step1(body, PLR.ride.at); else if (PLR.ride && PLR.ride.ps) body.pose = PLR.ride.ps; else if (body.pose) body.pose = '';
  if (WY.ready) WG.nest(dt, state === 'play' && !PLR.ride ? PLR.p : null, state === 'play' && !PLR.ride && Math.hypot(PLR.p[0] - WG.x, PLR.p[2] - WG.z) < 16);
  MZ.step(dt, t); PD.guide.tick(dt, sheet); ON.tick(dt, t, cam, state !== 'play' || !$('hud').classList.contains('on')); ON.fest.clear(); BD[0].update(dt, () => ON.ranking()); BD[1].update(dt, () => ON.hall.ranking()); BD[2].update(dt, () => ON.hall.board()); BD[3].update(dt, () => ON.riders()); fx.update(dt, t, R, !ON.live ? fire && R.L.night > .55 && state !== 'load' : ON.fire(t, R.L.night > .55)); lastCam = cam; if (slow) return R.passes(cam, dt); R.frame(cam, dt); if (state === 'play') { watch(dt, cam); }
}
// 描画が重いときは内部解像度を下げ、余裕があれば戻す
function adapt(raw) {
  if (ON.photo.burst) { acc = cnt = 0; return; } if (raw > .7 || opt.q !== 'auto' || tw) return; acc += raw; cnt++; if (cnt < 45 && acc < 1.6) return; const f = acc / cnt, set = v => { R.sub = v; R.resize(vw(), vh(), true); calmT = 0; }; acc = cnt = 0; if (f < .024) tgt = 1 / 60; if (f < tgt * 1.2) drop = null;
  if (f > tgt * 1.65 && R.sub > .42) {
    if (drop && drop.n > 1 && f > .0315 && f < .0355) { set(drop.sub); tgt = 1 / 30; drop = null; return; } // 2段下げても毎秒30コマのままなら、描画の重さではなく端末側の上限（省電力など）
    if (up) { need = Math.min(80, need * 2.5); up = false; } drop = drop || { sub: R.sub, n: 0 }; drop.n++; set(Math.max(.42, R.sub * (f > tgt * 2.7 ? .8 : .9)));
  } else if (f > tgt * 2.16 && !R.eco) R.eco = true; else if (f > tgt * 2.4 && q.det > .5) q.det *= .85; else if (f < tgt * 1.07 && R.sub < q.scale && ++calmT > need) { up = true; set(Math.min(q.scale, R.sub * 1.08)); }
}

// --- 乗っているあいだの「降りる」 ---
// しばらくさわらないと消えていき、画面にさわる（パソコンではマウスを動かすか、キーを押す）と、また出る
const SEE = [5600, 3000]; // 出しておく長さ（ミリ秒）。乗ったときと、さわったあと
const OFF = { r: null, on: false, til: 0, out: 0, at: -1e4, ok: true, down: new Set(), x: 0, y: 0 }; // on: 消えている、til: この時刻までは出しておく、out: 消えかけを押せるのはこの時刻まで、at: さわって、また出た時刻、ok: 「降りる」を押しにいったか、down: さわっている指
function wake(ms) { const n = performance.now(); OFF.til = Math.max(OFF.til, n + ms); if (OFF.on) { OFF.on = false; $('hud').classList.remove('rest'); } }
function rest() {
  const r = state === 'play' && PLR.ride || null; if (r !== OFF.r) { OFF.r = r; wake(r ? SEE[0] : 0); if (r && document.activeElement === $('act')) $('view').focus({ preventScroll: true }); }
  if (!r || OFF.on || OFF.down.size || performance.now() < OFF.til) return; OFF.on = true; OFF.out = performance.now() + 800; $('hud').classList.add('rest');
  if (!r.step && !r.joy && !sheet && !ON.photo.on && !mem.get('off')) { mem.set('off', 1); tip(touch ? 'さわると「降りる」が出ます' : 'マウスを動かすと「降りる」が出ます'); } // はじめて消えたときだけ知らせる
}
for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(n, e => {
  const d = OFF.down; if (n === 'pointermove') { if (e.pointerType !== 'mouse' || Math.abs(e.clientX - OFF.x) + Math.abs(e.clientY - OFF.y) < 4) return; if (!e.buttons) d.delete(e.pointerId); } // 指は、はなすまで down に残る。マウスは、本当に動いたときだけ
  else if (n === 'pointerdown') { if (e.isPrimary) d.clear(); d.add(e.pointerId); OFF.ok = (e.target.id === 'act' || e.target.id === 'dout') && (OFF.on ? e.timeStamp < OFF.out : e.timeStamp - OFF.at > 400); } else d.delete(e.pointerId); // 出た直後は受けつけない。画面を続けて2回さわっただけで降りてしまうのを防ぐ
  OFF.x = e.clientX; OFF.y = e.clientY; if (OFF.on) OFF.at = e.timeStamp; wake(SEE[1]);
}, { capture: true, passive: true });
addEventListener('keydown', () => wake(SEE[1])); const offOK = e => !e.detail || OFF.ok; // detail が 0 なら、キーボードや読み上げの機能から押した

// --- 場所・乗り物 ---
let near = null, wt = 0, leaving = false, busy = false, zt = null;
function findZone(p) { let b = null, ba = 1e9; for (const z of W.zones) { if (z.y !== undefined && p[1] < z.y - .4) continue; const inn = z.box ? p[0] > z.box[0] && p[0] < z.box[2] && p[2] > z.box[1] && p[2] < z.box[3] : Math.hypot(p[0] - z.x, p[2] - z.z) < z.r; if (!inn) continue; const a = z.box ? (z.box[2] - z.box[0]) * (z.box[3] - z.box[1]) : 3.1 * z.r * z.r; if (a < ba) { ba = a; b = z; } } return b; }
function watch(dt, cam) {
  wt += dt; if (wt < .2) return; wt = 0; const p = PLR.p; const z = PLR.ride ? null : findZone(p); if (z && z !== zone) { zone = z; $('pn').textContent = brk(z.n); show(z.n, z.s); } { const n = PLR.ride && brk(PLR.ride.nm || PLR.ride.n); if (n && $('pn').textContent !== n) $('pn').textContent = n; } clockUI();
  near = null; ON.pop.watch(p, !PLR.ride && !ON.duel.mine); ON.shop.watch(p, !PLR.ride && !ON.duel.mine); ON.fest.watch(p, !PLR.ride && !ON.duel.mine); if (!PLR.ride && !ON.duel.mine) { for (const r of W.rides) if (Math.hypot(p[0] - r.x, p[2] - r.z) < r.r && Math.abs(p[1] - r.y) < 2.5) near = r; if (MZ.near) near = MZ.near; if (ON.fest.near) near = ON.fest.near; if (FR.at && !(near && near.id === 'parade')) near = FR.at; if (!near && !ON.fol.mv && !(ON.fol.by.length && PLR.v > .4)) { const m = ON.close(p); if (m) near = { mate: m }; } } /* だれかとつながって歩いているあいだは、あいさつなどのボタンを出さない。止まると出る */ $('bhi').hidden = !(near && near.mate); const a = $('act'), tx = PLR.ride ? PLR.ride.stop ? 'ここで降りる' : '降りる' : near && !near.mate ? near.act && !near.enter ? near.act : near.mascot ? near.n.length < 5 ? near.n + 'にあいさつ' : 'あいさつする' : near.id === 'crew' ? ON.hall.mine() ? '待合室を開く' : '乗組員に加わる' : near.n + 'に乗る' : ''; const pay = tx && !PLR.ride && near && near.id && !near.mate ? near.cost === undefined ? ON.pop.pay(near) : -near.cost : 0; if (a.dataset.t !== tx + pay) { a.dataset.t = tx + pay; a.textContent = tx; if (pay) { const e = document.createElement('span'); e.className = 'pr2'; e.append(coin(), pay < 0 ? -pay + '枚' : '＋' + pay); a.append(e); } } a.hidden = !tx; $('bply').hidden = !(near && near.mate) || ON.duel.busy(near.mate.i) || !!(ON.duel.ask || ON.duel.inn); $('bfol').hidden = !(near && near.mate) || !ON.fol.can(near.mate); ON.treat.watch(!!(near && near.mate)); ON.party.watch(near); if (!$('bply').hidden && !mem.get('hint')) { mem.set('hint', 1); tip('「遊ぶ」を押すと、じゃんけんや格闘に誘えます。「ついていく」を押すと、いっしょに歩けます。', 7000); }
  // 音の具合
  const e = cam.p; let c = 0; for (const g of PE.list) if (!g.hide && g !== body && !g.mascot && !g.doll) { const d = Math.hypot(g.x - e[0], g.z - e[2]); if (d < 26) c += 1 - d / 26; } const wd = Math.min(Math.hypot(e[0], e[2]), Math.hypot(e[0] - W.falls[0][0], e[2] - W.falls[0][2])); snd.update(.2, { zone: PLR.ride ? PLR.ride.zone || { coaster: 'forest', ferris: 'hub', crsl: 'fair', swings: 'fair', spin: 'sky', ship: 'ship', cups: 'fair', octo: 'fair', drop: 'sky', dive: 'stars' }[PLR.ride.id] : zone ? zone.id : 'hub', crowd: clamp(c / 7 + PD.march.g * .3), duck: Math.max(PD.march.g, FS.g), water: Math.max(clamp(1.25 - wd / 26), canalSnd(e)), sea: Math.max(clamp(1.1 - Math.max(0, e[0] + 84) / 40) * (e[2] > -30 ? 1 : 0), clamp(1.1 - Math.max(0, e[0] + 212) / 40)), night: R.L.night, green: e[2] < -40 || Math.abs(e[0]) > 28 ? 1 : .4, speed: PLR.ride ? PLR.ride.speed || spd(e) : PLR.v, ride: PLR.ride && PLR.ride.id, feel: PLR.ride && PLR.ride.feel && PLR.ride.feel(R.time) });
}
let pe0 = null; const spd = e => { const s = pe0 ? Math.hypot(e[0] - pe0[0], e[1] - pe0[1], e[2] - pe0[2]) / .2 : 0; pe0 = e.slice(); return Math.min(s, 30); };
const brk = s => s.replace(/・/g, '・\u200b').replace('りパレード', 'り\u200bパレード'); // 長い名前は中黒で折り返す
function show(a, b) { $('bn').textContent = brk(a); $('bs').textContent = b || ''; $('big').classList.add('on'); clearTimeout(zt); zt = setTimeout(() => $('big').classList.remove('on'), 2600); }
const black = f => new Promise(r => { const my = gen; $('black').classList.add('on'); setTimeout(() => { if (my === gen) f(); setTimeout(() => { if (my === gen) $('black').classList.remove('on'); r(); }, 160); }, 340); });
// 潜水艇：海の場面は乗るときに組み立てる。用意できなかったときは、元の場所に戻す
async function dive(r) {
  if (busy) return; busy = true; const my = gen, cut = () => { if (my !== gen) throw HALT; }; $('bw').textContent = r.wait || '潜水艇に乗り込んでいます'; $('black').classList.add('on'); await sleep(360);
  try { cut(); await r.enter(async () => { await wait(); cut(); while (document.hidden) { await sleep(200); cut(); } await drain(); cut(); }); PLR.ride = r; PLR.r0 = R.time; PLR.lookX = PLR.lookY = 0; ON.net.jump = true; ON.board(r); $('side').hidden = $('joy').hidden = true; $('tip').classList.add('off'); }
  catch (e) { if (my !== gen || e === HALT) return; console.error(e); PLR.ride = null; r.exit(); ON.unride(); tip(r.sorry || '潜水艇を出せませんでした。もう一度お試しください。'); }
  busy = false; $('bw').textContent = ''; setTimeout(() => $('black').classList.remove('on'), 120);
}
// 星船オーロラ号の出発。園のどこにいても、ほかの乗り物に乗っていても、席へ移る。様子は、場面を組み立てるあいだも届きつづける
async function fly(o, me, now, F) {
  if (state !== 'play' || !SF || SF.mode) return; const my = gen, cut = () => { if (my !== gen) throw HALT; }; SF.arm(o, me, now, F); while (busy || leaving) { await sleep(80); if (my !== gen) return; } if (SF.mode) return; busy = true; if (sheet) open(null); ON.pop.stop(); ON.fest.stop(1); $('bw').textContent = 'ゴーグルをかけています'; $('black').classList.add('on'); snd.ship('goggles'); await sleep(360);
  try { cut(); if (PLR.ride) { if (PLR.ride.exit) PLR.ride.exit(); PLR.ride = null; } await SF.enter(async () => { await wait(); cut(); while (document.hidden) { await sleep(200); cut(); } await drain(); cut(); }); const c = W.rides.find(r => r.id === 'crew'); PLR.ride = c; PLR.r0 = R.time; PLR.lookX = PLR.lookY = 0; ON.board(c); $('side').hidden = $('joy').hidden = true; $('tip').classList.add('off'); $('big').classList.remove('on'); }
  catch (e) { if (my !== gen || e === HALT) return; console.error(e); PLR.ride = null; SF.exit(); ON.hall.left(); ON.unride(); $('side').hidden = $('joy').hidden = false; tip(SHIP + 'を出せませんでした。もう一度お試しください。', 6000); }
  busy = false; $('bw').textContent = ''; setTimeout(() => $('black').classList.remove('on'), 120);
}
// 乗っているあいだの、右下のボタン。パレードでは、しぐさと視点だけを残す
const hands = r => { const e = $('side'); $('joy').hidden = !!r && !r.joy; e.hidden = !!r && !r.body; e.classList.toggle('para', !!r && !!r.body); };
const ride = r => { if (r.enter) return dive(r); const no = r.check ? r.check() : ''; if (no) return tip(no, 6500); ON.board(r); return black(() => { if (r.begin && !r.begin()) { ON.unride(); return tip(r.check() || '乗れませんでした。もう一度お試しください。', 6500); } r.board && r.board(R.time); PLR.ride = r; PLR.r0 = R.time; ON.seat(); PLR.lookX = PLR.lookY = 0; R.frameNo = 0; R.cas[2].c = null; hands(r); tip(r.tip ? r.tip[touch ? 0 : 1] : touch ? '画面をなぞると見回せます' : 'ドラッグで見回せます'); }); };
const canalSnd = e => Math.abs(e[0]) < 185 && Math.abs(e[2]) < 185 ? 0 : clamp(.6 - Math.max(0, Math.abs(nearest(e[0], e[2])[1]) - 5) / 38); // 水路の水音
const leave = () => { leaving = true; return black(() => { const r = PLR.ride, to = r.exitAt ? r.exitAt(r.at) : [r.x, r.y, r.z, r.out === undefined ? PLR.yaw : r.out]; if (r.exit) r.exit(); else ON.pop.rode(r, R.time - PLR.r0); PLR.ride = null; ON.unride(); fresh(); PLR.go(...to); const h = W.groundAt(to[0], to[2], to[1] + 1, 1); PLR.p[1] = h > -50 ? h : r.y; R.frameNo = 0; hands(null); leaving = false; }); };
// あいさつ：相手が手を振り、こちらも応える
function greet(p) { ON.pop.stop(); FR.hello(p); show(p.n, p.role); body.hi = 2.6; snd.hello(+p.kind.slice(1)); PLR.face = turnTo(p); setTimeout(() => ON.pop.earn(1, p.kind), 1500); }
const turnTo = p => Math.atan2(p.x - PLR.p[0], p.z - PLR.p[2]);
const tip = (t, ms = 5200) => { const e = $('tip'); e.textContent = t.replace(/\|/g, '\u200b'); e.classList.toggle('kp', t.includes('|')); /* | の所で折り返す */ e.classList.remove('off'); clearTimeout(tip.h); tip.h = setTimeout(() => e.classList.add('off'), ms); };
// mode: 'join'（みんなの園か、招待された園）・'pub'・'new'（友だちだけの園をつくる）・'solo'
async function start(mode) {
  if (state === 'again') return run(redo, ''); if (state !== 'title') return; if (opt.full && (touch || phone)) full.enter(); if (sheet) open(null); state = 'go'; mem.del('dkept'); const my = gen; if (opt.snd) snd.start(); $('alt').hidden = true;
  if (mode === 'pub') ON.inv = ''; const go = resume && ON.mode !== 'solo' ? null : ON.begin(mode === 'join' ? ON.inv ? 'inv' : 'pub' : mode); $('black').classList.add('on'); await sleep(340); if (my !== gen) return;
  if (resume) { PLR.go(...resume.p, resume.yaw); resume = null; } else { W.sh.mono = 0; const mono = W.rides.find(r => r.id === 'mono'); mono.board(R.time); W.sh.mono -= 11; let x = -1.6, z = 244.2; if (mode !== 'solo') for (let i = 0; i < 12; i++) { const a = -1.6 + (Math.random() - .5) * 5, b = 243.6 + (Math.random() - .5) * 2.4; if (W.free(a, b, 0, .4)) { x = a; z = b; break; } } PLR.go(x, 0, z, 0); }
  PLR.fp = mem.get('fp', false); viewUI(); ON.net.jump = true; PD.off = ON.mode === 'solo' ? R.time : undefined; /* ひとりのときは、入ったときに最初のパレードが始まる */ state = 'play'; if (go) { $('bw').textContent = mode === 'solo' ? '' : '園に入っています'; await go; $('bw').textContent = ''; if (my !== gen) return; } R.frameNo = 0; R.exReset = 2; $('title').classList.add('off'); $('hud').classList.add('on'); $('hud').removeAttribute('aria-hidden'); ON.bar(); ON.hall.resume(); { const on = () => my === gen && state === 'play', news = [['orbn', 'm05', '天球城の中に、|「星めぐりの天球儀」が|できました。|星をつなぐと、|星座が動きだします'], ['yatn', 'm02', 'からくり遊園の|屋台で、|射的・輪投げ・くじ引きが|できます。|景品は、|身につけたり|使ったりできます'], ['shrn', 'm06', '近くの人の|ポップコーンを、|「ちょっとちょうだい」と|お願いして、|分けてもらえるように|なりました'], ['pdn', 'm14', '昼と夜に、|パレードが|通るようになりました。|星コインで|山車に乗って、|踊りながら進めます'], ['folw', 'm03', '人のそばで|「ついていく」を押すと、|いっしょに歩けます。|マップで移動しても、|ついていきます'], ['shopn', 'm01', `入れるお店が${W.shops.length}軒に増え、|星コインで|服やグッズを買えます`], ['camn', 'm02', `カメラのボタンで写真を撮って、|${touch ? 'スマホ' : 'パソコン'}に保存できます`], ['wingn', 'm02', '天球広場に、星竜が|やって来ました。|背中に乗って、|園の空を飛べます'], ['ship', 'm10', '天文台のドームに、|みんなで乗り組む|「星船オーロラ号」が|できました']].filter(q => !mem.get(q[0])).slice(0, 2); news.forEach(([k, who, t], i) => setTimeout(() => { if (on()) { mem.set(k, 1); ON.feed(t, who); } }, 4200 + i * 6500)); } /* 新しくできた物のお知らせ。1回に2つまで */ setTimeout(() => { if (my === gen) $('black').classList.remove('on'); }, 160);
  hideT = setTimeout(() => { if (my === gen) $('title').hidden = true; }, 900); $('view').focus({ preventScroll: true }); tip(touch ? '左側をなぞると歩き、右側をなぞると見回せます。まっすぐ進んで、正面の門をくぐると園に入れます。' : 'W A S D で歩き、ドラッグで見回します。Shift で走り、V で視点を切り替えます。', 9000); if (ON.on && ON.mode === 'prv' && !ON.mates.size) setTimeout(() => { if (my === gen && state === 'play' && !ON.mates.size) ON.feed('左上の人数を|押すと、|招待リンクを|送れます'); }, 1500);
}
// --- 画面部品 ---
const ui = {
  joy(x, y, dx, dy, on) { const j = $('joy'); if (on) { j.style.left = x + 'px'; j.style.top = y + 'px'; j.style.opacity = 1; } else { j.style.left = j.style.top = ''; j.style.opacity = ''; } j.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; },
  toggleView() { PLR.fp = !PLR.fp; mem.set('fp', PLR.fp); viewUI(); }, key: (k, on) => state === 'play' && (SF && SF.mode ? SF.key(k, on) : WG && WG.mode ? WG.key(k, on) : ON.fest.key(k, on) || ON.photo.key(k, on) || ON.duel.ui.key(k, on)), play() { if (state === 'play' && near && near.mate && !ON.duel.mine && !ON.duel.ask) ON.duel.ui.menu(near.mate); }, follow() { if (state !== 'play' || ON.duel.mine) return; if (near && near.mate && ON.fol.can(near.mate)) ON.fol.start(near.mate); else ON.fol.stop(); }, act() { if (leaving || state !== 'play' || ON.duel.mine) return; if (PLR.ride) leave(); else if (near && near.mate) { PLR.face = turnTo(near.mate); show(near.mate.name, ''); ON.act(0); } else if (near && near.go && !near.enter) near.go(); else if (near && near.mascot) greet(near);  else if (near) { ON.pop.stop(); near.id === 'crew' ? ON.hall.enter() : ride(near); } else ON.pop.shop(); }, eat() { ON.pop.eat(); }, bag() { if (state === 'play') open('yb'); }, map() { open('mp'); }, time() { open('tm'); }, share() { if (state === 'play' && !$('bshr').hidden && !$('bshr').disabled) ON.treat.press(); }, wear() { if (state === 'play') $('bwear').onclick(); }, photo() { if (state === 'play') ON.photo.toggle(); }, async full() { if (full.isFull()) return full.exit(); if (!await full.enter()) { full.guide($('fg')); if (sheet !== 'fs') open('fs'); } }, close() { open(null); },
};
const fullUI = () => { const on = full.isFull(), b = $('bfull'); document.documentElement.classList.toggle('full', on); b.setAttribute('aria-label', on ? '全画面をやめる' : '全画面にする'); b.hidden = full.alone() && !full.can(); };
const viewUI = () => { $('vt').textContent = PLR.fp ? '第三者へ' : '主観へ'; };
const hm = h => { const m = Math.round(h * 60 / 5) * 5; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
function clockUI() { $('pt').textContent = hm(hour); $('hh').textContent = hm(hour); if (document.activeElement !== $('tr')) $('tr').value = hour; document.querySelectorAll('#tseg button').forEach(b => b.setAttribute('aria-pressed', Math.abs(+b.dataset.h - (tw ? tw.b : hour)) < .02)); }
const timeUI = () => { ON.timeUI(); segs.forEach(f => f()); clockUI(); };
function askTime(h) { goTime(h); if (ON.mode === 'prv') ON.setSky({ h }); }
function goTime(h) { const d = dark(); if (d) { d.h0 = h; return; } if (Math.abs(h - hour) < .01) return; tw = { a: hour, b: h, t: 0, d: clamp(Math.abs(h - hour) * .5, .9, 3.2) }; }
function open(id) { if (id && id !== 'fs' && ((DV && DV.mode) || (SF && SF.mode) || (WG && WG.mode))) return; if (id && ON.duel.mine && id !== 'gs' && id !== 'fs') return; if (id && ON.fest.g) { if (id !== 'fs') return; } if (id && ON.photo.on) ON.photo.stop(); if (sheet === 'wh') ON.named(); if (sheet) $(sheet).classList.remove('on'); const was = sheet; sheet = sheet === id ? null : id; $('hud').classList.toggle('back', !!sheet); if (sheet) { $(sheet).classList.add('on'); if (id === 'mp') mapUI(); if (id === 'tm') { timeUI(); PD.guide.time(); } if (id === 'ev') { ON.fol.sure = 0; ON.people(); } if (id === 'cr') ON.hall.ui(); if (id === 'sp') ON.shop.start(); if (id === 'al') ON.photo.album(); if (id === 'yb') ON.fest.bagUI(); if (id === 'wh') { ON.names(); picker($('wl'), opt.who, k => { setWho(k); if (state === 'play') open(null); }); } } if (was === 'sp' && sheet !== 'sp') ON.shop.end(); if (PLR) PLR.jx = PLR.jy = 0; }
const seg = (el, items, cur, fn) => { segs.push(() => [...el.children].forEach((c, i) => c.setAttribute('aria-pressed', items[i][0] === cur()))); el.innerHTML = ''; items.forEach(([v, t]) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', v === cur()); b.onclick = () => { fn(v); [...el.children].forEach((c, i) => c.setAttribute('aria-pressed', items[i][0] === cur())); }; el.append(b); }); };
const SPOT = [['駅', -1.6, 0, 243.6, 0, 0, 238], ['入園ゲート', 0, 0, 186, 0, 0, 170], ['ガレリア', 0, 0, 122, 0, 0, 98], ['天球広場', 7, 0, 30, .2, 0, 22], ['天球城', 0, 1.2, -44, 0, 0, -78], ['帆影の港', -75, 0, 52, .8, -124, 52], ['霧嶺の森', -80, 0, -74, 1, -138, -92], ['からくり遊園', 70, 0, 34, -1.5, 112, 50], ['宙の工房', 62, 0, -51.5, -.95, 124, -114], ['花時計の村', 0, 0, -131, .2, 0, -160], ['村の駅', 20.45, 0, -213.4, PI, 20.45, -208]];
const mapReset = () => { const mi = $('mi'); mfr = []; delete mi.dataset.ok; for (const e of [...mi.children]) if (e.id !== 'me') e.remove(); };
let mmode = 'p', mfr = [];
// 乗り物の名札: [名前, 地図での位置 x, z, 着いたときの向き]
const RN = { dive: ['星すくい潜水艇', -160, 82, 1.2], ship: ['海賊船', -62, -17, 0], cups: ['回転カップ', 74, -166, 0], octo: ['大ダコ', 137, 89, -2.36], drop: ['落下塔', 112, -147, -.94], ferris: ['観覧車', 146, 48, -PI / 2], coaster: ['コースター', -112, -135, 1.2], crsl: ['回転木馬', 84, 22, 0], swings: ['空中ブランコ', 104, 84, -PI / 2], spin: ['流星艇', 90, -70, 0], crew: ['星船オーロラ号', 124, -108, EA], wing: ['星竜エルタニン', -40, -30, 1.1], maze: ['花の迷路', -6.6, -188, 0], bobo: ['ぷかぷかボート', -118, 16, PI / 2], flume: ['丸太くだり', -74, -170, 0], orb: ['星めぐりの天球儀', 0, -77, 0] };
function mapUI() {
  const mi = $('mi'); if (!mi.dataset.ok) { mi.dataset.ok = 1; mi.prepend(W.mapCv); } for (const e of mfr) e.remove(); card(null);
  mfr = mmode === 's' ? shopTags(mi) : mmode === 'f' ? tags(mi, AREA, [...STANDS.map(s => [TASTE[s.f].n, s.x, s.z, 'food', () => { const [x, z] = front(s, 2.1); travel(x, 0, z, s.ry); }]), ['射的・輪投げ・くじ引き', 91, 60, 'ride', () => ON.fest.visit()]]) : mmode === 'm' ? [] : mmode === 'c' ? spots(mi, AREA, opt.who, card) : tags(mi, AREA, mmode === 'p' ? SPOT.map(([n, x, y, z, yaw, mx, mz]) => [n, mx, mz, '', () => travel(x, y, z, yaw)]) : [...W.rides.filter(r => RN[r.id]).map(r => { const k = RN[r.id]; return [k[0], k[1], k[2], 'ride', () => travel(r.x, r.y, r.z, k[3])]; }), ['パレード', ...PD.guide.pin, 'ride', () => PD.guide.go()]]);
  PD.guide.map(mi, mmode); const p = PLR.ride ? PLR.eye : PLR.p, m = $('me'); m.style.left = (p[0] - AREA.x0) / AREA.w * 100 + '%'; m.style.top = (p[2] - AREA.z0) / AREA.d * 100 + '%'; m.style.transform = `rotate(${-PLR.yaw}rad)`; ON.dots();
}
// 地図の「お店」。ガレリアの中の店は1つの名札にまとめ、押すと下の欄に店の一覧を出す
function shopTags(mi) {
  const L = W.shops || [], G = L.filter(s => SHOPS[s.k].a === 'グランド・ガレリア'), O = L.filter(s => !G.includes(s)); return tags(mi, AREA, [...(G.length ? [[`ガレリアの${G.length}軒`, 0, 90, 'shop', () => shopCard(G)]] : []), ...O.map(s => [SHOPS[s.k].n, s.x, s.z, 'shop', () => ON.shop.go(s.k)])]);
}
function shopCard(L) { const c = $('mc'); c.textContent = ''; c.className = 'sh'; for (const s of L) { const b = document.createElement('button'); b.textContent = SHOPS[s.k].n; b.onclick = () => ON.shop.go(s.k); c.append(b); } }
// 地図の下の欄。id があればそのキャラクターの紹介
function card(id) {
  const c = $('mc'); c.textContent = ''; c.className = mmode === 'c' ? 'ch' : ''; const el = (t, x, k) => { const e = document.createElement(t); if (x) e.textContent = x; if (k) e.className = k; return e; };
  if (!id) { const p = el('p'); for (const t of mmode === 'c' ? ['海に落ちた星を集めて、', '夜空へ送り届ける仲間たちです。', '顔を押すと、居場所が分かります。'] : mmode === 'r' ? ['乗り物を押すと、', '乗り場へ移動します。'] : mmode === 's' ? ['中に入って買い物できる店です。', '押すと、その店の中へ', '移動します。'] : mmode === 'f' ? ['ポップコーンの味と、', '屋台ゲームの場所です。', '押すと移動します。'] : mmode === 'm' ? ON.mates.size ? ['顔を押すと、', 'その人のそばへ行けます。'] : ['いま、この園には', 'ほかの人がいません。'] : ['行き先を押すと、', 'その場所へ移動します。']) p.append(el('span', t)); c.append(p); return; }
  const f = FRIENDS[id], d = el('div', '', 'nm'), g = el('div', '', 'two'), a = el('button', '会いに行く'), b = el('button', 'この姿で歩く'); d.append(el('b', nameOf(id)), el('span', roleOf(id)), el('span', f[6])); a.onclick = () => meetAt(id); b.onclick = () => { setWho(id); open(null); }; g.append(a, b); c.append(face(id), d, g);
}
// 地図で、いっしょにいる人の印を押したとき
function mateCard(m) { const c = $('mc'); c.textContent = ''; c.className = 'ch'; const d = document.createElement('div'), n = document.createElement('b'), w = document.createElement('span'), g = document.createElement('div'), a = document.createElement('button'), b = document.createElement('button'), f = document.createElement('button'); d.className = 'nm'; n.textContent = m.name; w.textContent = ON.spot(m); d.append(n, w); g.className = 'two thr'; a.textContent = 'そばへ行く'; a.onclick = () => ON.visit(m); f.textContent = 'ついていく'; f.disabled = !ON.fol.can(m); f.onclick = () => ON.fol.start(m); b.textContent = '手をふる'; b.onclick = () => { open(null); ON.act(0); }; g.append(a, f, b); c.append(face(m.k), d, g); }
// そのキャラクターの正面で空いている所へ移動する。相手が自分の右に見える向きに立つ
function meetAt(id) {
  const p = FR.by(id); let b = null; for (const r of [2.4, 2.8, 2.1, 3.3]) for (const a of [0, .35, -.35, .7, -.7, 1.1, -1.1]) { const x = p.x + Math.sin(p.y0 + a) * r, z = p.z + Math.cos(p.y0 + a) * r; if (!b && W.free(x, z, p.y, .36)) b = [x, p.y, z, p.y0 + a]; } if (b) travel(b[0], b[1], b[2], b[3] + (PLR.fp ? 0 : innerWidth > innerHeight ? .8 : .5), () => { PLR.face = turnTo(p); PLR.pitch = -.06; });
}
// 歩く人を変える。姿が見えるように、主観のときは第三者の視点へ切り替える
function setWho(id) { opt.who = id; mem.set('who', id); if (body && PE.F) { PE.turn(body, id); body.hi = 0; body.pose = ''; body.ges = null; if (PLR && PLR.fp && state === 'play') ui.toggleView(); } ON.who(); whoUI(); }
let whoUI = () => { };
function travel(x, y, z, yaw, then) { ON.fol.stray(); ON.fest.stop(1); open(null); black(() => { if (PLR.ride) { if (PLR.ride.exit) PLR.ride.exit(); PLR.ride = null; ON.unride(); fresh(); hands(null); } ON.net.jump = true; PLR.go(x, y, z, yaw); then && then(); const h = W.groundAt(x, z, y + 1.2, 1); if (h > -50) PLR.p[1] = h; R.frameNo = 0; R.cas[2].c = null; zone = null; for (const a of CR.ag) if (!a.lead && Math.hypot(a.p.x - x, a.p.z - z) > 70 && Math.random() < .8) CR.spawn(a, false, [x, 0, z], [0, 0, 0]); CR.f = 0; }); }
function buildUI() {
  if (uiOk) return; uiOk = true; $('bmap').onclick = ui.map; $('btime').onclick = ui.time; $('bset').onclick = () => open('st'); $('bview').onclick = ui.toggleView; $('act').onclick = e => { if (!PLR.ride || offOK(e)) ui.act(); }; $('bhi').onclick = () => { if (!PLR.ride && near && near.mate) ui.act(); }; $('bply').onclick = ui.play; $('bfol').onclick = ui.follow; $('cfl').onclick = () => ON.fol.stop(); $('cby').onclick = () => open('ev'); $('brun').onclick = () => { PLR.run = !PLR.run; $('brun').setAttribute('aria-pressed', PLR.run); };
  $('tseg').innerHTML = [[8, '朝'], [12.5, '昼'], [17.35, '夕'], [18.25, '宵'], [20.5, '夜']].map(([h, t]) => `<button data-h="${h}">${t}</button>`).join(''); $('tseg').onclick = e => { const h = e.target.dataset.h; if (h) askTime(+h); }; $('tr').oninput = e => { askTime(+e.target.value); if (tw) tw.d = .5; }; seg($('wseg'), [['sun', '晴れ'], ['cloud', 'くもり'], ['rain', '雨上がり']], wxKey, v => { if (v === wxKey()) return; if (ON.mode === 'prv') { ON.sky = { ...ON.sky, w: v }; ON.setSky({ w: v }); } else { opt.wx = v; mem.set('wx', v); } if (!tw) R.setLight(light(hour), false); }); seg($('fseg'), [[true, '打ち上げる'], [false, '止める']], () => ON.mode === 'prv' && ON.sky ? !!ON.sky.f : fire, v => { if (ON.mode === 'prv') { ON.sky = { ...ON.sky, f: v ? 1 : 0, at: ON.net.now() }; ON.setSky({ f: v }); } else fire = v; });
  const O = [['文字', [[false, '漢字まじり'], [true, 'ひらがな']], 'hira', () => hira.set(opt.hira)], ['画質', [['auto', '自動'], ['low', '軽い'], ['mid', '標準'], ['high', '高い']], 'q', setQ], ['音楽と環境音', [[true, 'あり'], [false, 'なし']], 'snd', () => opt.snd ? snd.start() : snd.stop()], ['来園者の服', [['mix', 'いろいろ'], ['spring', '春'], ['summer', '夏'], ['winter', '秋冬']], 'wear', () => CR.dress(opt.wear)], ['来園者の多さ', [[0, '少ない'], [1, 'ふつう'], [2, '多い']], 'ppl', applyPpl], ['ほかの人からのお誘い', [[true, '受ける'], [false, '受けない']], 'game', () => { }], ['ほかの人がついてくること', [[true, '受ける'], [false, '受けない']], 'tail', () => ON.fol.accept()], ['買ったポップコーン', [[true, '首から下げる'], [false, 'しまう']], 'hang', () => ON.pop.hang()]]; if (full.can() && (touch || phone)) O.push(['全画面', [[true, '自動で切り替える'], [false, 'ボタンで切り替える']], 'full', () => { }]); for (const [t, items, k, f] of O) { const d = document.createElement('div'), s = document.createElement('span'), g = document.createElement('div'); d.className = 'row'; s.textContent = t; g.className = 'seg'; d.append(s, g); $('opts').append(d); seg(g, items, () => opt[k], v => { opt[k] = v; mem.set(k, v); f(); }); }
  { const d = document.createElement('div'), s = document.createElement('span'), b = document.createElement('button'); d.className = 'row'; s.textContent = '姿と名前'; b.className = 'pick'; b.onclick = () => open('wh'); d.append(s, b); $('opts').prepend(d); whoUI = () => { const n = document.createElement('b'), c = document.createElement('span'); ON.nameOn(n); c.textContent = '変える'; b.textContent = ''; b.append(face(opt.who), n, c); }; whoUI(); }
  seg($('mseg'), [['p', '場所'], ['r', '乗り物'], ['s', 'お店'], ['f', '屋台'], ['c', 'キャラ'], ['m', 'みんな']], () => mmode, v => { mmode = v; mapUI(); });
  $('bcam').onclick = ui.photo; $('dout').onclick = e => { if (PLR.ride && !leaving && offOK(e)) leave(); }; $('dgo').onclick = () => { if (PLR.ride && !leaving) leave(); }; $('dag').onclick = () => { if (DV.mode === 'sky' && !leaving) { leaving = true; black(() => DV.begin()).then(() => { leaving = false; }); } };
  $('bfull').onclick = ui.full; full.onChange(fullUI); fullUI();
  if (window.ResizeObserver) new ResizeObserver(() => { const e = $('place'); if (e.offsetHeight) document.documentElement.style.setProperty('--ph', e.offsetHeight + 24 + 'px'); }).observe($('place')); // 左上の札が増えたら、お知らせの行・場所の名前・知らせの札を、その下へずらす
}
// ひらがな表示：表紙のボタンと設定。看板と掲示板は描き直す
const hiraUI = () => { opt.hira = hira.on; $('hb').setAttribute('aria-pressed', hira.on); segs.forEach(f => f()); }; $('hb').onclick = () => { hira.set(!hira.on); };
hira.onChange(() => { hiraUI(); if (R && R.sc && R.sc.signTex && R.sc.signTex.redo) R.sc.signTex.redo(); for (const b of BD || []) { b.key = ''; b.wt = 9; } }); hiraUI();
window.__park = { ON, get MZ() { return MZ; }, get BB() { return BB; }, get FS() { return FS; }, get R() { return R; }, get W() { return W; }, get PLR() { return PLR; }, get CR() { return CR; }, get PE() { return PE; }, get FR() { return FR; }, get state() { return state; }, get fx() { return fx; }, get board() { return BD; }, step, start, ride, leave, travel, goTime, open, get DV() { return DV; }, get SF() { return SF; }, get WG() { return WG; }, get WY() { return WY; }, get PD() { return PD; }, get busy() { return busy; }, set hour(h) { hour = h; }, get hour() { return hour; }, light, stop() { state = 'lost'; }, play() { state = 'play'; }, get tier() { return tier; }, opt };
$('start').onclick = () => start('join'); $('apub').onclick = () => start('pub'); $('anew').onclick = () => start('new'); $('asolo').onclick = () => start('solo'); $('idc').onclick = () => open('wh'); document.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => open(null); }); ON.titleUI(); ON.build(); main();

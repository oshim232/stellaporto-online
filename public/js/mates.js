// いっしょに歩く人たち：届いた位置をなめらかにつなぎ、姿・しぐさ・乗車中の席・頭の上の名札を動かす
import { SAY, WORDS, RIDES, nameCut, mime, okTub, okWear, F_JUMP } from './share.js';
import { seen } from './wear.js';
import { LAST, again as anew } from './acts.js';
import { PI, TAU, clamp, mix, norm, cross, smooth, xf } from './math.js';
import { rel, turn } from './crowd.js';
export const LAG = 300; // 少し前の位置を映す（ミリ秒）。届く間隔のむらを、この間に吸収する
const ICON = 2.4, TALK = 4.6; // しぐさの印と、ひとことを見せる長さ（秒）

// 来園者の席に鍵を付け、席を決めた乗り物のカメラを席に合わせる
export function seatUp(W) {
  const n = {}; for (const s of W.seats) if (s.rd) { const k = n[s.rd] = n[s.rd] || []; s.key = s.rd + ':' + k.length; k.push(s); } W.npc = n; W.busy = new Set();
  for (const r of W.rides) { if (!r.seat) continue; const own = r.seat, cam = r.cam, L = n[r.id] || []; r.at = 0; r.key = s => { const j = r.npc && s ? r.npc(s) : -1; return j < 0 || !L.length ? '' : L[j % L.length].key; }; r.mat = (s, t) => { const j = r.npc && s ? r.npc(s) : -1; return j < 0 || !L.length ? own(s, t) : L[j % L.length].m(t); }; r.cam = t => { if (!r.at && !r.eye) return cam(t); const m = r.mat(r.at, t), [h, z, d] = r.over || [1.34, .14, .07]; /* over: たてに並ぶ席は、前の人の頭ごしに見る */ return { p: xf(m, [0, h, z]), f: norm([m[8] - m[4] * d, m[9] - m[5] * d, m[10] - m[6] * d]), up: norm([m[4], m[5], m[6]]) }; }; }
}

export class Mates {
  // icon: しぐさの印を作る関数
  constructor(root, icon) { this.root = root; this.icon = icon; this.M = new Map(); this.W = this.PE = this.PLR = null; this.me = null; this.k = 0; this.self = null; }
  get size() { return this.M.size; }
  bind(o) { this.a = o; this.W = o.W; this.PE = o.PE; this.PLR = o.PLR; for (const m of this.M.values()) { m.p = m.fl = null; this.body(m); } } // 描画を組み立て直したあとも、同じ人たちを映す
  // 海の中や宇宙では人の一覧が入れ替わっているので、園のほうの一覧に入れる
  list() { const a = this.a; if (a) for (const d of [a.DV, a.SF]) if (d && d.home && (d.mode === 'sea' || d.mode === 'fly')) return d.home; return this.PE.list; }
  body(m) { if (!this.PE) return; if (!m.p) { m.p = this.PE.add(m.k, { s: 1, hide: true, mate: 1, gr: 0, nod: 0 }); const L = this.list(); if (L !== this.PE.list) { this.PE.list.pop(); L.push(m.p); } } else if (m.p.kind !== m.k) this.PE.turn(m.p, m.k); m.p.pm = null; m.p.tub = m.c || 0; m.p.wear = m.w || null; }
  tag(cls) { const e = document.createElement('div'), q = document.createElement('q'), b = document.createElement('b'); e.className = 'tg ' + cls; q.hidden = true; e.append(q, b); e.style.visibility = 'hidden'; this.root.append(e); return { e, q, b, on: false, see: 1, w: 0, dim: 1 }; }
  add(d, quiet) {
    let m = this.M.get(d.i); if (!m) { m = { i: d.i, S: [], x: 0, y: -99, z: 0, a: 0, v: 0, on: false, r: 0, act: '', actT: 0, sayT: 0, t: 0, away: false, ex: 0, ez: 0, lab: this.tag('') }; this.M.set(d.i, m); }
    m.k = d.k; if (d.c !== undefined) m.c = okTub(d.c) ? d.c : 0; if (d.w !== undefined) m.w = d.w && okWear(d.w) ? seen(d.w) : null; m.n = m.name = d.n; m.cut = nameCut(d.n); m.lab.b.textContent = m.name; m.lab.w = m.lab.b.offsetWidth || [...m.name].length * 12 + 20; m.lab.e.classList.toggle('new', !quiet); this.body(m); if (d.m) { const v = new DataView(new Uint8Array(d.m).buffer); m.S = []; this.put(m, { f: 0, x: v.getInt16(2) / 100, z: v.getInt16(4) / 100, y: v.getInt16(6) / 100, a: v.getUint8(8) / 256 * TAU, s: 0, at: 0 }); } this.ride(d.i, d.r); return m;
  }
  drop(i) { const m = this.M.get(i); if (!m) return null; this.M.delete(i); this.land(m); m.lab.e.remove(); if (m.p && this.PE) for (const L of [this.PE.list, this.list()]) { const j = L.indexOf(m.p); if (j >= 0) L.splice(j, 1); } this.seats(); return m; }
  clear() { for (const i of [...this.M.keys()]) this.drop(i); if (this.self) this.self.e.style.visibility = 'hidden'; }
  // 位置の点を時刻順にためる。しばらく止まっていた人が動き出したら、その直前まで止まっていたことにする
  put(m, s) { const S = m.S, l = S[S.length - 1]; if (l) { if (s.at <= l.at) return; if (!(s.f & F_JUMP) && s.at - l.at > 420) S.push({ ...l, s: 0, at: s.at - 200 }); } S.push(s); if (S.length > 40) S.splice(0, S.length - 40); }
  batch(L) { for (const s of L) { const m = this.M.get(s.id); if (m) this.put(m, s); } }
  land(m) { if (m.fl && this.a && this.a.WG) this.a.WG.bye(m); m.fl = null; } // 乗っていた竜を片づける
  ride(i, r) { const m = this.M.get(i); if (!m) return; this.land(m); m.r = r && RIDES.includes(r[0]) ? r : 0; if (m.p) { m.p.mat = m.p.pm = m.p.du = null; m.p.par = 0; } this.seats(); }
  seats() { if (!this.W || !this.W.busy) return; const B = this.W.busy; B.clear(); const f = (id, s) => { const r = this.W.rides.find(q => q.id === id), k = r && r.key && r.key(s); if (k) B.add(k); if (r && r.clear) for (const q of this.W.npc[id] || []) if (r.clear(s, q)) B.add(q.key); /* 席の来園者に、場所をゆずってもらう */ }; for (const m of this.M.values()) if (m.r) f(m.r[0], m.r[1]); if (this.me && this.me.r) f(this.me.r[0], this.me.r[1]); }
  // 頭の上の吹き出し。ひとことか、しぐさの印を出す。返り値は見せる長さ（秒）
  // e が文字なら、そのまま出す（おすそわけの「ちょっとちょうだい」など、決まった言葉だけ）
  bubble(l, e) { const s = typeof e === 'string', k = s ? '' : mime(e); l.q.textContent = ''; l.q.className = ''; if (s) l.q.textContent = e; else if (e >= SAY) l.q.textContent = WORDS[e - SAY]; else if (k === 'heart') l.q.className = 'ht'; else { l.q.className = 'ic ' + k; l.q.append(this.icon(k)); } l.q.hidden = false; l.q.style.animation = 'none'; void l.q.offsetWidth; l.q.style.animation = ''; return s || e >= SAY || k === 'heart' ? TALK : ICON; }
  act(i, e) { const m = this.M.get(i); if (!m || m.away) return null; m.sayT = this.bubble(m.lab, e); const k = mime(e); if (k) { m.act = k; m.actT = LAST[k]; anew(m.p, k); } return m; }
  say(i, t) { const m = this.M.get(i); if (m && !m.away) m.sayT = this.bubble(m.lab, t); }
  // 自分のひとことも、第三者の視点では頭の上に出す
  own(e) { if (!this.self) this.self = this.tag('me'); this.selfT = this.bubble(this.self, e); }

  // now: サーバーの時刻（ミリ秒）、T: 園の時計（秒）、cam: いまのカメラ、cover: 名札を隠す
  update(dt, now, T, cam, cover) {
    const t = now - LAG, me = this.PLR, w = innerWidth, h = innerHeight; let n = 0; const chk = this.k++ % Math.max(1, this.M.size); let j = 0;
    for (const m of this.M.values()) {
      const p = m.p; if (!p) continue; m.t += dt; p.t += dt; let vis = !m.away; const ox = m.x, oz = m.z, was = m.on; let jump = false; const R = m.r && this.W.rides.find(q => q.id === m.r[0]);
      if (R) { const M = R.guest ? R.guest(m, t, dt) : R.mat ? R.mat(m.r[1], T) : null; if (M) { p.mat = M; if (R.move) R.move(m, p); else p.pose = R.sit ? typeof R.sit === 'string' ? R.sit : R.sit(T) : m.actT > 0 && /wave|cheer/.test(m.act) ? 'up' : 'sit'; m.x = M[12]; m.y = M[13]; m.z = M[14]; m.up = [M[4], M[5], M[6]]; } else { const c = R.cam ? R.id === 'dive' ? null : R.cam(T).p : null; m.x = c ? c[0] : R.x; m.y = c ? c[1] : R.y + 3; m.z = c ? c[2] : R.z; vis = false; } m.on = true; m.v = 0; p.sp = 0; p.gr = 0; }
      else { p.mat = null; m.up = null; jump = this.sample(m, t); const D = m.du = this.duel && this.duel.of(m.i); if (D) { jump = false; m.x = D.x; m.y = D.y; m.z = D.z; m.a = D.a; m.ex = m.ez = 0; m.on = true; } if (!m.on) vis = false; if (jump || !was || D) m.ex = m.ez = 0; else { // 通信が途切れたあとの位置の飛びは、少しずつ追いつかせる
          const gx = ox - m.x, gz = oz - m.z, g = Math.hypot(gx, gz); if (g > 8 * dt + .1 && g < 12) { m.ex = gx; m.ez = gz; } const k = Math.exp(-dt * 5); m.ex *= k; m.ez *= k; if (Math.abs(m.ex) + Math.abs(m.ez) < .004) m.ex = m.ez = 0; m.sx = m.x; m.sz = m.z; m.x += m.ex; m.z += m.ez; } }
      if (R || jump || !was) { if (!R) p.pm = null; m.v = 0; } else { const v = Math.hypot(m.x - ox, m.z - oz) / Math.max(dt, .001); m.v += (Math.min(v, 9) - m.v) * Math.min(1, dt * 12); if (m.v < .03) m.v = 0; }
      p.x = m.x; p.y = m.y; p.z = m.z; if (!R) { p.yaw = m.a; p.sp = m.v; p.run = clamp((m.v - 2.8) / 2.4); const f = p.f, pl = Math.max(mix(.232, .42, p.run) * f.pl / .232, f.hum ? .1 : mix(.2, .36, p.run)) * (m.v < .8 ? .8 : 1); p.ph += m.v * dt / pl; m.actT = Math.max(0, m.actT - dt); p.pose = m.actT > 0 && (m.v < .5 || m.act === 'wave' || m.act === 'eat') ? m.act : ''; const dx = me.p[0] - m.x, dz = me.p[2] - m.z, d = Math.hypot(dx, dz), lk = d < 5 && !me.ride && m.v < 1 ? clamp(rel(Math.atan2(dx, dz) - m.a), -1, 1) * .8 : 0; p.look += (lk - p.look) * Math.min(1, dt * 4); p.nod += -p.nod * Math.min(1, dt * 5); if (m.du) { p.sp = m.du.sp; p.look *= .8; this.duel.dress(p, m.du); } else p.du = null; } else { m.actT = Math.max(0, m.actT - dt); p.look = Math.sin(m.t * .5 + m.i) * .4; }
      p.tub = R || !m.du ? m.c || 0 : 0; // 向かい合って遊ぶあいだは、ポップコーンをしまう
      m.sayT = Math.max(0, m.sayT - dt); if (!m.sayT && !m.lab.q.hidden) m.lab.q.hidden = true; p.hide = !vis;
      // 名札：近いほどはっきり。壁の向こうの人のものは出さない
      const H = p.f.hum ? R && !R.body ? 1.62 : p.f.H + .16 : p.f.H + .1, e = m.up ? [m.x + m.up[0] * H, m.y + m.up[1] * H, m.z + m.up[2] * H] : [m.x, m.y + (vis ? H : .6), m.z]; if (j++ === chk && m.on) m.lab.see = this.sees(cam.p, e) ? 1 : 0; const far = R ? R.guest ? 190 : 110 : m.sayT ? 60 : 44; this.place(m.lab, e, cam, w, h, far, cover || !m.on || m.away || !!(R && R.quiet && R.quiet(m)) || !!(this.duel && this.duel.mine && this.duel.mine.who.includes(m.i)));
    }
    if (this.k % 5 === 0) { const L = []; for (const m of this.M.values()) if (m.lab.on) L.push(m.lab); L.sort((a, b) => a.d - b.d); L.forEach((a, i) => { let c = 1; for (let k = 0; k < i; k++) { const b = L[k]; if (b.dim && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < 21) { c = 0; break; } } if (c !== a.dim) { a.dim = c; a.b.style.opacity = c ? '' : '0'; } }); const Q = L.filter(l => !l.q.hidden); Q.forEach((a, i) => { let up = 0; a.qw = a.q.offsetWidth; for (let g = 0; g < 4; g++) { const hit = Q.slice(0, i).some(b => Math.abs(a.x - b.x) < (a.qw + b.qw) / 2 + 4 && Math.abs(a.y - up * 42 - (b.y - b.up * 42)) < 40); if (!hit) break; up++; } a.up = up; a.q.style.bottom = up ? 26 + up * 42 + 'px' : ''; }); }
    const s = this.self; if (s) { this.selfT = Math.max(0, (this.selfT || 0) - dt); if (!this.selfT) s.q.hidden = true; const b = me.b; this.place(s, [me.p[0], (me.sy === undefined ? me.p[1] : me.sy) + (b.f.H || 1.5) + .1, me.p[2]], cam, w, h, 60, cover || !this.selfT || b.hide || !!(me.ride && !me.ride.body)); }
  }
  // t の時刻の位置を、前後の2点から求める。飛んで移動したときは true
  sample(m, t) {
    const S = m.S; let jump = false; while (S.length > 1 && S[1].at <= t) { if (S[1].f & F_JUMP) jump = true; S.shift(); } const a = S[0], b = S[1]; if (!a) return false; if (!m.on) { m.on = true; jump = true; }
    if (b && !(b.f & F_JUMP) && t > a.at) { const k = clamp((t - a.at) / (b.at - a.at)); m.x = mix(a.x, b.x, k); m.y = mix(a.y, b.y, k); m.z = mix(a.z, b.z, k); m.a = a.a + rel(b.a - a.a) * k; } else { const d = b ? 0 : clamp(t - a.at, 0, 260) / 1000 * (a.s > .3 ? a.s : 0); m.x = a.x + Math.sin(a.a) * d; m.y = a.y; m.z = a.z + Math.cos(a.a) * d; m.a = a.a; } return jump;
  }
  sees(a, b) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l > 70) return true; for (let s = .8; s < l - .7; s += .55) { const k = s / l; if (this.W.blocked(a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k, .04)) return false; } return true; }
  place(L, e, cam, w, h, far, off) {
    let on = false; if (!off) { const f = cam.d, up = cam.up || [0, 1, 0], r = norm(cross(f, up)), u = cross(r, f), v = [e[0] - cam.p[0], e[1] - cam.p[1], e[2] - cam.p[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], d = Math.hypot(...v); if (z > .4 && d < far) { const T = Math.tan(cam.fov / 2), x = (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / (z * T * w / h), y = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * T); if (Math.abs(x) < 1.15 && y > -1.1 && y < 1.12) { L.op = (L.op || 0) + (L.see * (1 - smooth(far * .72, far, d)) - (L.op || 0)) * .2; on = L.op > .02; if (on) { L.x = (x * .5 + .5) * w; L.y = (.5 - y * .5) * h; L.d = d; L.e.style.transform = `translate3d(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px,0)`; L.e.style.opacity = L.op.toFixed(2); L.e.style.zIndex = Math.round(200 - Math.min(d, 199)); } } } }
    if (!on) L.op = 0; if (on !== L.on) { L.on = on; L.e.style.visibility = on ? 'visible' : 'hidden'; }
  }
  hide() { for (const m of this.M.values()) this.place(m.lab, null, null, 0, 0, 0, true); if (this.self) this.place(this.self, null, null, 0, 0, 0, true); }
  // 来園者がよける相手（向かい合って遊んでいる所も）
  near(p, r = 60) { const O = this.duel ? this.duel.fence() : []; for (const m of this.M.values()) if (m.on && !m.r && !m.away && Math.hypot(m.x - p[0], m.z - p[2]) < r) O.push({ x: m.x, y: m.y, z: m.z, vx: Math.sin(m.a) * m.v, vz: Math.cos(m.a) * m.v }); return O; }
}

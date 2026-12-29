// パレード：時計から決まる山車の位置と姿、光と紙ふぶき、踊る人たち、星コインで乗って踊るところ
import { Bulbs, Flakes } from './parade-lights.js';
import { DAY } from './parade-float.js';
import { NIGHTS } from './parade-night.js';
import { Cast } from './parade-cast.js';
import { March } from './parade-music.js';
import { Ride } from './parade-ride.js';
import { Watch, span } from './parade-watch.js';
import { Guide } from './parade-ui.js';
import { CARS, LEN, BEAT, OPEN, END, GATE, slot, car, head, place, night } from './parade-rules.js';
import { PI, TAU, T, S, RX, RY, RZ, mmul, chain, clamp, smooth, xf } from './math.js';
const FORMS = [DAY, NIGHTS], sin = Math.sin;
// 動く部品の、支点のまわりの動き。t 秒、b 拍
const MOVE = {
  spin: t => RZ(-t * .32), orbit: t => mmul(T(0, .12 * sin(t * 1.1), 0), RY(-t * .55)), twirl: t => RY(t * .8), wheel: t => RX(t * 1.15), cradle: t => RZ(.10 * sin(t * .8)),
  rock: (t, b) => { const h = Math.abs(sin(b * PI / 2)), a = sin(b * PI / 2); return chain(T(0, .06 * h, 0), RZ(-.085 * a), RY(.16 * sin(b * PI / 8)), S(1 + .018 * (1 - h), 1 - .03 * (1 - h), 1 + .018 * (1 - h))); },
  flapL: t => RY(-(.30 + .38 * sin(t * 2.5))), flapR: t => RY(.30 + .38 * sin(t * 2.5)), nod: (t, b) => chain(RY(.24 * sin(t * .85)), RX(.05 + .10 * sin(b * PI / 2)), RZ(.08 * sin(t * .6))),
};
for (let i = 0; i < 5; i++) MOVE['bob' + i] = t => { const p = sin(t * 2.3 + i * 1.3); return chain(T(0, .15 * sin(t * 1.1 + i * 1.7), 0), RZ(.05 * sin(t * .7 + i)), S(1 + .05 * p, 1 - .05 * p, 1 + .05 * p)); };
// 姿ごとの、足もとを照らす灯りの色（夜）と、まわりに舞う粒
const GLOW = [[1, .78, .42], [1, .5, .8], [.4, .8, 1], [.5, .75, 1], [.68, .5, 1]];
const PAPER = [[.98, .45, .42], [1, .82, .36], [.40, .76, .82], [.98, .96, .9], [.72, .58, .92], [.56, .82, .5]];

export class Parade {
  constructor(a) { // a: { R, W, PE, PLR, CR, snd, q, calm, mem, pop, hour(), who(), mates(), playing(), leaving(), tip(), show(), feed(), ask(), travel(), leave(), area }
    Object.assign(this, a); this.off = undefined; this.bulbs = new Bulbs(this.W.pb); this.flakes = new Flakes(this.q); this.cars = this.W.pf.map((p, i) => ({ i, p, f: -1, on: false, go: false, d: 0, x: 0, y: 0, z: 0, a: 0, up: 9, dim: 1, m: null, pm: null, near: 1e9, nx: 0, e: 0 })); this.s = 0; this.k = -1; this.lit = 0; this.R.hooks.push(this); this.cast = new Cast(this.PE, this.W, this.q); this.taken = new Set(); // taken: 遊ぶ人が乗っている席の番号
    this.hd = -9; this.march = new March(this.snd); this.W.rides.push(this.ride = new Ride(this)); this.watch = new Watch(this); this.CR.road = () => this.watch.run(); this.PLR.shove = (p, r, dt) => this.ride.shove(p, r, dt); this.W.way = (x, z, r) => this.watch.way(x, z, r); this.guide = new Guide(this); this.acts = new Map(); // acts: 山車の上の人が、いま見せているしぐさ
  }
  get live() { return this.s > OPEN - 3 && this.s < END + 1; }
  // 毎コマ、園の物を動かす前に呼ぶ
  move(dt, t) {
    const W = this.W, R = this.R, { k, s } = slot(t, this.off), b = s / BEAT; if (k !== this.k || Math.abs(s - this.s) > 3) this.jump = true; this.k = k; this.s = s; this.t = t; this.beat = b; this.hd = head(s); const N = night(this.hour()) ? 1 : 0, e = R.cam ? R.cam.p : [0, 2, 0];
    if (this.jump || this.N === undefined) { this.N = N; this.turn = -99; } else if (N !== this.N) { this.N = N; this.turn = t; }
    for (const c of this.cars) {
      const q = car(c.i, s); c.on = q.on; c.go = q.go; c.d = q.d; const p = place(q.d); c.x = p.x; c.y = q.y; c.z = p.z; c.a = p.a; c.near = Math.hypot(p.x - e[0], p.z - e[2]); const m = mmul(T(p.x, q.y, p.z), RY(p.a)); c.pm = this.jump || !c.m ? m : c.m; c.m = m; R.motion(139 + c.i, m, c.pm);
      if (c.f < 0 || this.jump || !c.on) { c.f = N; c.up = N ? 9 : 0; } else if (c.f !== N && t - this.turn > c.i * .55) { c.f = N; c.up = N ? 0 : 9; if (c.near < 60) this.burst(c); } if (c.f) c.up = Math.min(9, c.up + dt * 6);
      const st = c.p; st.m = c.on ? m : null; st.f = c.f; const F = FORMS[c.f][c.i]; F && F.p.forEach((g, j) => { const o = mmul(T(...g.at), MOVE[g.k](t, b)); st.p[j] = mmul(m, o); if (!j) { R.motion(144 + c.i, st.p[0], c.pp && !this.jump && c.pf === c.f ? c.pp : st.p[0]); c.pp = st.p[0]; c.pf = c.f; } });
    }
    { const z = this.cars[CARS - 1], o = [s > OPEN - 2.6 && s < END && z.d < 11 && head(s) < LEN ? 1 : 0, head(s) > LEN - 17 && s < END - .5 ? 1 : 0]; W.pg.forEach((g, i) => { g.o = this.jump ? o[i] : clamp(g.o + clamp(o[i] - g.o, -dt * .55, dt * .55)); const m = T(g.x + g.o, 0, g.z); R.motion(149 + i, m, g.pm || m); g.pm = m; }); }
    this.jump = false; const L = this.ride, A = this.taken; A.clear(); for (const m of this.mates()) if (m.r && m.r[0] === 'parade' && !m.away) { A.add(m.r[1]); this.cheer(m.i, m.actT > 0 ? m.act : '', m.r[1]); } if (L.on) { A.add(L.at); const g = this.PLR.b.ges; this.cheer(0, g ? g.k : '', L.at); L.tick(); } else if (!this.PLR.ride) L.find(this.PLR.p);
    this.cast.update(dt, s, this.cars, A, this.who(), N, L.on && !this.PLR.fp ? this.PLR.eye : null); this.emit(dt); this.flakes.update(dt); this.song(s, N, e);
  }
  // 曲：いちばん近い山車の音色で鳴る。始まりの合図だけは、通り道のどこにいても聞こえる
  song(s, N, e) {
    const d = this.R.cam ? this.R.cam.d : [0, 0, -1]; let b = 1e9, v = 0, x = GATE.x, z = GATE.z; for (const c of this.cars) if (c.on && c.y > -4 && c.near < b) { b = c.near; v = c.i; x = c.x; z = c.z; } if (b > 1e8) b = Math.hypot(x - e[0], z - e[2]);
    let g = s < END + 1 ? Math.pow(1 - smooth(8, 78, b), 1.2) : 0; if (s < OPEN + 8) g = Math.max(g, .5 * (1 - smooth(14, 60, span(e))) * (1 - smooth(OPEN, OPEN + 8, s)));
    this.march.update(s, this.playing() ? g : 0, v, N, ((x - e[0]) * -d[2] + (z - e[2]) * d[0]) / Math.max(6, b) * .6);
  }
  // 海の中や宇宙にいるあいだは、曲を止める
  hush() { if (this.march.g) this.march.update(0, 0, 0, 0, 0); }
  // 山車の上でしぐさをすると、紙ふぶき（夜は星くず）が舞う
  cheer(i, k, n) {
    if (this.acts.get(i) === k) return; this.acts.set(i, k); const m = k && this.ride.mat(n); if (!m) return; const F = this.flakes, R = F.R, c = this.cars[Math.floor(n / 5) % CARS]; if (c.near > 45) return;
    for (let j = 0; j < 26; j++) { const a = R.r(0, TAU), q = R.r(.3, 1.3), p = xf(m, [sin(a) * .3, R.r(1.3, 2), Math.cos(a) * .3]); if (this.N) F.add({ k: j % 3 ? 3 : 4, p, v: [sin(a) * q, R.r(.8, 2.4), Math.cos(a) * q], s: R.r(.10, .26), c: [GLOW[c.i], [1, .93, .7], [.8, .92, 1]][j % 3], L: R.r(.9, 2), g: .1, dr: 1.2, w: .5 }); else F.add({ k: 0, p, v: [sin(a) * q * 1.4, R.r(2, 4), Math.cos(a) * q * 1.4], s: R.r(.07, .11), c: PAPER[j % 6], L: 7, g: .09, dr: 1.1, w: 1.3 }); }
  }
  // 姿が変わるときの、きらめき
  burst(c) { const F = this.flakes, R = F.R; for (let i = 0; i < 46; i++) { const a = R.r(0, TAU), r = R.r(.6, 1.9), p = xf(c.m, [sin(a) * r, R.r(.5, 5.2), Math.cos(a) * r * 1.8]); F.add({ k: i % 3 ? 4 : 3, p, v: [sin(a) * R.r(.4, 1.8), R.r(.3, 1.6), Math.cos(a) * R.r(.4, 1.8)], s: R.r(.16, .42), c: i & 1 ? [1, .92, .66] : [.8, .92, 1], L: R.r(.7, 1.7), g: .02, dr: 1.4, w: .3 }); } }
  emit(dt) {
    const F = this.flakes, R = F.R, lo = this.q.base === 'low' || this.q.base === 'mini' ? .6 : 1; if (this.calm) return;
    for (const c of this.cars) {
      if (!c.on || c.y < -.5 || c.near > 42) continue; c.e += dt * lo * (c.near < 16 ? 1 : .55); const at = (x, y, z) => xf(c.m, [x, y, z]); for (; c.e > 0; c.e -= .075) {
        const i = c.i, u = R(); if (c.f) { const a = R.r(0, TAU); F.add({ k: u < .55 ? 3 : 4, p: at(sin(a) * R.r(.8, 2), R.r(1, 5), R.r(-3.4, 3)), v: [R.r(-.2, .2), R.r(-.1, .35), R.r(-.2, .2)], s: R.r(.07, .19), c: [GLOW[i], [1, .95, .8], [.8, .92, 1]][Math.floor(R() * 3)], L: R.r(1.2, 2.8), g: .012, dr: .6, w: .5 }); }
        else if (i === 1) F.add({ k: 1, p: at(R.r(-1.1, 1.1), R.r(2.4, 4.9), R.r(-3, -1)), v: [R.r(-.9, .9), R.r(.2, 1.1), R.r(-.9, .9)], s: R.r(.09, .15), c: [[1, .74, .82], [1, .93, .95], [1, .86, .5], [.96, .52, .6]][Math.floor(R() * 4)], L: 8, g: .055, dr: 1, w: 1.2 });
        else if (i === 2) F.add({ k: 5, p: at(R.r(-1.5, 1.5), R.r(1, 1.6), R.r(-3.4, -.6)), v: [R.r(-.4, .4), R.r(.3, .9), R.r(-.4, .4)], s: R.r(.09, .24), c: [[.72, .9, 1], [1, .82, .94], [.84, 1, .9]][Math.floor(R() * 3)], L: R.r(3, 5.5), g: -.012, dr: .7, w: .7 });
        else if (i === 3 && u < .75) { const a = R.r(0, TAU), q = R.r(.4, 1.5); F.add({ k: 2, p: at(sin(a) * .6, 3.25, -2.05 + Math.cos(a) * .6), v: [sin(a) * q, R.r(3.4, 5.4), Math.cos(a) * q], s: R.r(.09, .13), c: R() < .7 ? [1, .97, .86] : [1, .86, .5], L: 4.5, g: 1, dr: .1, w: 0 }); }
        else { const s = R() < .5 ? -1 : 1; F.add({ k: 0, p: at(s * R.r(.4, 1.3), R.r(2.6, 3.6), R.r(-2.8, -.8)), v: [R.r(-1.2, 1.2), R.r(1.6, 3.4), R.r(-1.2, 1.2)], s: R.r(.07, .11), c: PAPER[Math.floor(R() * 6)], L: 9, g: .075, dr: 1.1, w: 1.3 }); }
      }
    }
  }
  // ---- 描画の差しこみ ----
  prep(r) { const L = r.L.lamps, D = r.dynLights; this.lit += clamp(L - this.lit, -.02, .02); if (!D || L < .05) return; for (const c of this.cars) if (c.on && c.f && c.near < 90) { const k = (.86 + .14 * sin(this.beat * PI)) * L * clamp(c.up / 5), g = GLOW[c.i]; D.push({ p: xf(c.m, [0, 3.0, 1.3]), r: 8.5, c: g.map(v => (v * .7 + .3) * 13 * k) }); if (c.near < 45) D.push({ p: xf(c.m, [0, 1.2, -4.4]), r: 6.5, c: g.map(v => v * 7 * k) }); } }
  fwd(r) {
    if (!this.bulbs.ready() || !this.flakes.p.done()) return; const L = []; for (const c of this.cars) if (c.on && c.f && c.y > -6.8) L.push({ i: c.i, M: [c.m, ...c.p.p], on: .62 + .5 * this.lit, up: c.up, d: c.near }); L.sort((a, b) => b.d - a.d);
    const a = this.cars[0], z = this.cars[CARS - 1], way = this.N && this.live && (a.on || z.on) ? [head(this.s), z.d, .9 * this.lit * smooth(OPEN - 2, OPEN + 6, this.s)] : null; if (L.length || way) this.bulbs.draw(r, L, this.beat % 16, way); this.flakes.draw(r);
  }
}

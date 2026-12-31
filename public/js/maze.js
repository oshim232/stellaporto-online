// 花の迷路の進め方：5つの花をさがし、ぜんぶ見つけたら、まん中の鐘を鳴らす。形と道は w-maze.js
import { SPOTS, BELL, GO, MID, X0, X1, Z0, Z1, id, cx, cz, IJ, cellAt, route, spotAt, pick, H } from './w-maze.js';
import { jday } from './share.js';
import { clamp } from './math.js';
import { turn } from './crowd.js';
const $ = i => document.getElementById(i), NS = 'http://www.w3.org/2000/svg';
const HELP = [16, 26]; // ちょうちょが道を教えに来るまでの秒数（はじめの1つ、2つ目から）
export const NAMES = ['ひまわり', 'チューリップ', 'バラ', 'あさがお', 'コスモス'];
// 見つけた花を並べる印（24×24）
const petals = (n, r, c, rx, ry, o = 0) => Array.from({ length: n }, (_, i) => `<ellipse cx="12" cy="${12 - r}" rx="${rx}" ry="${ry}" fill="${c}" transform="rotate(${o + i * 360 / n} 12 12)"/>`).join('');
const PIC = [
  petals(12, 7.4, '#ffc233', 1.9, 3.8) + '<circle cx="12" cy="12" r="5" fill="#6b4322"/><circle cx="12" cy="12" r="2.6" fill="#8f5f30"/>',
  '<path d="M12 22v-8" stroke="#5f9a48" stroke-width="2.200"/><path d="M12 21q-6-1-6-6 5 0 6 6" fill="#5f9a48"/><path d="M5.500 5q3 1.200 3.600 3.200L12 2.500l2.900 5.700q.6-2 3.600-3.200.8 10.500-6.500 10.500T5.500 5" fill="#e8394f"/>',
  petals(6, 5, '#f27aa0', 5, 5) + petals(5, 2.8, '#e2527e', 3.6, 3.6, 20) + '<path d="M9.500 12a2.500 2.500 0 1 1 2.500 2.500" fill="none" stroke="#b62f5c" stroke-width="1.500"/>',
  '<circle cx="12" cy="12" r="10" fill="#5b63e6"/>' + petals(5, 5, '#fff', 1.5, 5) + '<circle cx="12" cy="12" r="2.200" fill="#ffe08a"/>',
  petals(8, 6.6, '#fbf3f3', 3.3, 5) + petals(8, 4, '#ee9fd2', 1.5, 2.6) + '<circle cx="12" cy="12" r="3" fill="#ffc528"/>',
];
export class Maze {
  // o: { W, PLR, ON, snd, mem, tip, show, travel, playing }
  constructor(o) {
    Object.assign(this, o); this.M = o.W.maze; this.run = null; this.near = null; this.out = 0; this.day = jday(Date.now()); const m = this.mem.get('mz') || {}; this.n = m.d === this.day ? m.n : 0; this.best = m.b || 0; this.M.pick = pick(this.day, this.n); this.ui();
  }
  // いま迷路の中にいるか
  get inside() { const p = this.PLR.p; return p[0] > X0 && p[0] < X1 && p[2] > Z1 && p[2] < Z0 + .3; }
  begin(t) { const d = jday(Date.now()); if (d !== this.day) { this.day = d; this.n = 0; } this.M.pick = pick(d, this.n); this.M.at = []; this.run = { t0: t, got: 0, last: t, done: 0 }; this.tilt = this.PLR.pitch > -.2 && !this.PLR.fp; this.ui(); this.snd.scoop(1); this.tip(this.n ? '花の場所が変わりました。|5つの花を見つけて、|まん中の鐘を鳴らそう' : '5つの花を見つけて、|まん中の鐘を鳴らそう。|迷ったら、|ちょうちょが|道を教えてくれます', 7500); }
  step(dt, t) {
    const M = this.M, p = this.PLR.p, on = this.playing() && !this.PLR.ride, r = this.run; this.near = null;
    if (!on || !this.inside) { if (r) { this.out += dt; if (r.done || this.out > 240 || t < r.t0) this.end(); } if (!this.inside || !on) { this.guide(dt, t, null); if (this.vis) this.hide(true); return; } }
    if (this.out > 0 && r && !r.done) { r.t0 += this.out; r.last += this.out; } this.out = 0; if (!r) return this.begin(t); if (!this.vis) this.hide(false);
    if (r.done) { if (Math.hypot(p[0] - BELL[0], p[2] - BELL[1]) < 5) this.near = { act: '迷路の外へ出る', go: () => { this.travel(...GO); } }; return this.guide(dt, t, null); }
    if (this.tilt) { const L = this.PLR; if (performance.now() - (L.gaze || 0) < 400 || L.fp) this.tilt = false; else { L.pitch += (-.30 - L.pitch) * Math.min(1, dt * 1.6); if (L.pitch < -.28) this.tilt = false; } } // 生けがきの上から道が見えるように、目線を少し上げる
    // 花のそばへ来たら、見つけたことにする
    for (let i = 0; i < 5; i++) { if (M.at[i] !== undefined) continue; const [x, z] = spotAt(M.pick[i]); if (Math.hypot(p[0] - x, p[2] - z) < 1.75) this.find(i, x, z, t); }
    const b = Math.hypot(p[0] - BELL[0], p[2] - BELL[1]); if (b < 1.75) { if (r.got === 5) this.goal(t); else if (!this.said || t - this.said > 25) { this.said = t; this.tip(`鐘を鳴らすには、|あと${5 - r.got}つの花が|いります`, 4200); } }
    if (!r.done) this.guide(dt, t, r.got === 5 || t - r.last > HELP[r.got ? 1 : 0] ? r : null);
  }
  find(i, x, z, t) { const M = this.M, r = this.run; M.at[i] = t; M.puff = { t, p: [x, 2.2, z], k: 1 }; r.got++; r.last = t; this.ui(i); this.snd.scoop(r.got * 2 + 1, 1); this.tip(r.got === 5 ? `${NAMES[i]}を見つけた！|ぜんぶそろいました。|まん中の鐘を|鳴らしに行こう` : `${NAMES[i]}を見つけた！|あと${5 - r.got}つ`, r.got === 5 ? 6500 : 3200); }
  goal(t) {
    const r = this.run, M = this.M, s = Math.round(t - r.t0); r.done = t; M.ring = t; M.puff = { t, p: [BELL[0], 3.2, BELL[1]], k: 1.7 }; this.snd.fanfare(); [0, 1.2, 2.4].forEach(d => { this.snd.pip(784, d, 1.8, .12, 'triangle', 1.001); this.snd.pip(1568, d, 1.1, .05, 'sine', 1.001); }); const best = !this.best || s < this.best; if (best) this.best = s; this.n++; this.mem.set('mz', { d: this.day, n: this.n, b: this.best });
    const tm = q => q < 60 ? q + '秒' : `${Math.floor(q / 60)}分${q % 60 ? q % 60 + '秒' : ''}`; this.show('ゴール！', tm(s)); this.ON.act(1); setTimeout(() => { if (this.run === r) this.tip(best && this.n > 1 ? `鐘が鳴りました。|${tm(s)}は、|いままででいちばん|早い記録です` : `鐘が鳴りました。|もう一度入ると、|花の場所が|変わります`, 7000); }, 2900); setTimeout(() => this.ON.pop.rode({ id: 'maze', dur: 4 }, 9), 1600);
  }
  end() { this.run = null; this.M.at = []; this.M.pick = pick(this.day, this.n); this.said = 0; this.ui(); }
  // ちょうちょ：いちばん近い花（そろったら鐘）への道の、少し先を飛ぶ
  guide(dt, t, r) {
    const M = this.M, p = this.PLR.p; if (!r) { if (M.fly) { M.fly[1] += dt * 2.4; if (M.fly[1] > 7) M.fly = null; } return; } const c = cellAt(p[0], p[2]); if (c < 0) return;
    if (this.cell !== c || this.gn !== r.got || !this.way) { this.cell = c; this.gn = r.got; let b = null; if (r.got === 5) b = route(c, id(...MID)); else for (let i = 0; i < 5; i++) if (M.at[i] === undefined) { const q = route(c, SPOTS[M.pick[i]]); if (q.length && (!b || q.length < b.length)) b = q; } this.way = b || []; }
    const L = [[p[0], p[2]], ...this.way.slice(1).map(q => { const [i, j] = IJ(q); return [cx(i), cz(j)]; })]; let left = 3.1, q = L[0]; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > left) { q = [a[0] + (b[0] - a[0]) * left / d, a[1] + (b[1] - a[1]) * left / d]; break; } left -= d; q = b; }
    if (!M.fly) { M.fly = [p[0], 3.4, p[2], 0]; if (!this.told) { this.told = 1; this.tip('ちょうちょが、|道を教えに来ました。|ついていこう', 5200); } } const f = M.fly, dx = q[0] - f[0], dz = q[1] - f[2], d = Math.hypot(dx, dz), v = Math.min(d, dt * (2 + d * 2.2)); if (d > .05) { f[0] += dx / d * v; f[2] += dz / d * v; f[3] = turn(f[3], Math.atan2(dx, dz), dt * 6); } f[1] += (1.32 + .16 * Math.sin(t * 2.6) - f[1]) * Math.min(1, dt * 2.2);
  }
  // 画面の左上の、花の印
  hide(h) { this.vis = !h; $('mz').hidden = h; }
  ui(pop = -1) { const e = $('mz'), M = this.M; e.textContent = ''; for (let i = 0; i < 5; i++) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = PIC[i]; if (M.at[i] !== undefined) s.classList.add('on'); if (i === pop) s.classList.add('pop'); e.append(s); } e.setAttribute('aria-label', `見つけた花 ${M.at.filter(v => v !== undefined).length}/5`); }
}

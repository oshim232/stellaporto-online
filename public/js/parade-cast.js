// パレードで踊る人たち：山車のまん中の台に立つキャラクター、衣装をそろえた踊り手、山車のあいだを歩いて踊る人
import { force } from './acts.js';
import { GOODS, SLOT } from './goods.js';
import { WEARS } from './share.js';
import { rel } from './crowd.js';
import { step } from './parade-dance.js';
import { BEAT, CARS, DECK, GAP, LEAD, LEN, SPOT, V, head, pace, place, resting, seatNo } from './parade-rules.js';
import { PI, T, RY, chain } from './math.js';

// 昼と夜の、5台のキャラクター。持ち場が通り道から離れているものから選ぶ（同じ姿が2つ並んで見えないように）
const HERO = [['m03', 'm14', 'm05', 'm07', 'm16'], ['m15', 'm14', 'm03', 'm06', 'm16']], SPARE = 'm10'; // SPARE: 遊ぶ人が同じ姿のときの代わり
export const suit = t => { const w = new Array(WEARS).fill(0); for (const q of t.split(' ')) { const [s, k] = q.split(':'), i = SLOT.indexOf(s), n = GOODS[s].findIndex(g => g[0] === k); if (n < 0) throw new Error('衣装 ' + q); w[i] = n + 1; } return w; };
const TEAM = [['p05', 'p03', 'a13', 'a05'], ['p07', 's09', 'p02', 'a04'], ['p02', 's11', 'p05', 'p11'], ['p02', 'p11', 's09', 'p03'], ['a13', 'a05', 'p07', 's01']]; // 踊り手の姿（右前、左前、右うしろ、左うしろ）
const SUIT = [
  ['head:star neck:bow top:circus', 'head:flower neck:lei top:floral', 'head:sailor neck:scarf top:marine', 'head:rabbit neck:bow top:tee', 'head:dragon back:hero top:forest'].map(suit),
  ['head:wizard back:night top:hood hand:light', 'head:flower back:fairy top:aurora hand:light', 'head:sailor neck:scarf top:marine hand:light', 'head:halo top:aurora neck:bow hand:light', 'head:dragon back:hero top:space hand:light'].map(suit),
];
const WALK = [suit('head:crown back:hero neck:bow top:tee hand:flag'), suit('head:star back:fairy top:hood hand:wand')], FOOT = ['p03', 's07', 'p05', 'a05', 'p07', 's11', 'a13', 'p11', 's09', 's01'];
// 歩く人の場所 [何台目から, 前へ何m, 横]。はじめの2人は、先頭の旗手
const FROM = [[0, 5.9, 1.05], [0, 5.9, -1.05], [1, 6.75, 1.15], [1, 6.75, -1.15], [3, 6.75, 1.15], [3, 6.75, -1.15], [2, 6.75, 1.15], [2, 6.75, -1.15], [4, 6.75, 1.15], [4, 6.75, -1.15]];
const TURN = [0, .5, -.5, .95, -.95]; // 乗る所ごとの、体の向き（左右の人は外を向く）
// 山車 c の、乗る所 k（-1 はまん中の台）に立つ人の行列。広場で止まっているあいだは、みんな外がわの人たちのほうを向く
export function stand(c, k, s) { const p = k < 0 ? [LEAD[0], DECK + LEAD[2], LEAD[1]] : [SPOT[k][0], DECK, SPOT[k][1]], a = k < 0 ? .45 * Math.sin(s * PI / 16) : TURN[k]; return chain(c.m, T(...p), RY(a + rel(Math.atan2(c.x, c.z) - c.a - a) * resting(s))); }
// 振り付けを体に付ける。i: 山車、k: 乗る所、sl: 歩く人の1歩の半分（脚の長さが1）
export function dance(p, s, dark, i, k, sl = 0, walk = 0) { const { m, x } = step(s, dark), d = p.du && p.du.par ? p.du : (p.du = { par: 1 }); d.m = m; d.f = 1; d.lead = k === 2 || k === 4 ? -1 : 1; d.d = i * .5; d.sl = sl; d.walk = walk; d.e = p.f.kid ? 1.25 : 1; force(p, 'para', x * BEAT); }

export class Cast {
  constructor(PE, W, q) {
    this.PE = PE; this.W = W; const b = q.base, n = b === 'mini' ? 1 : b === 'low' ? 2 : 4, w = b === 'mini' ? 0 : b === 'low' ? 4 : b === 'mid' ? 6 : 10, o = { hide: true, gr: 0, nod: 0, s: 1, par: 1 };
    this.hero = HERO[0].map(k => PE.add(k, { ...o, mascot: 1 })); this.team = TEAM.map((L, i) => L.slice(0, n).map((k, j) => ({ k: j + 1, p: PE.add(k, { ...o, s: .98 + .02 * ((i + j) % 3) }) }))); this.foot = FROM.slice(0, w).map(([i, d, x], j) => ({ i, d, x, p: PE.add(FOOT[j], { ...o }) })); this.f = Array(CARS).fill(-1); this.who = '';
  }
  // 山車 i が姿 f に変わったら、乗っている人も着がえる
  dress(i, f, who) { this.f[i] = f; const k = HERO[f][i] === who ? SPARE : HERO[f][i], h = this.hero[i]; if (h.kind !== k) this.PE.turn(h, k); for (const t of this.team[i]) { t.p.wear = SUIT[f][i]; t.p.wv = null; } }
  // cars: 山車のようす、taken: 遊ぶ人が乗っている席、who: 自分の姿、dark: 夜の部、eye: 山車に乗って自分を見ているときの、カメラの位置（すぐ前をふさぐ踊り手は、かくす）
  update(dt, s, cars, taken, who, dark, eye) {
    if (who !== this.who) { this.who = who; this.f.fill(-1); } const shut = p => { if (eye && Math.hypot(p.x - eye[0], p.z - eye[2]) < .85 && Math.abs(p.y + .9 - eye[1]) < 1.6) { p.hide = true; p.pm = null; } };
    for (const c of cars) {
      const i = c.i, off = !c.on || c.y < -6.9 || c.near > 130; if (c.f >= 0 && c.f !== this.f[i]) this.dress(i, c.f, who); const go = (p, k) => { p.t += dt; p.mat = stand(c, k, s); p.x = p.mat[12]; p.y = p.mat[13]; p.z = p.mat[14]; p.look = .22 * Math.sin(p.t * .6 + i * 2 + k); dance(p, s, dark, i, k); };
      const h = this.hero[i]; if (h.hide = off) h.pm = null; else go(h, -1); for (const t of this.team[i]) { const p = t.p; if (p.hide = off || taken.has(seatNo(i, t.k))) p.pm = null; else { go(p, t.k); shut(p); } }
    }
    const v = pace(s) / V, r = resting(s); this.foot.forEach((w, j) => {
      const p = w.p, d = head(s) - w.i * GAP + w.d; if (p.hide = d < -5 || d > LEN + 5) { p.pm = null; return; } const q = place(d, .4), a = q.a, c = Math.cos(a), n = Math.sin(a), f = dark ? 1 : 0; if (w.f !== f) { w.f = f; p.wear = WALK[f]; p.wv = null; } p.t += dt;
      p.x = q.x + c * w.x; p.z = q.z - n * w.x; const h = this.W.groundAt(p.x, p.z, .6, 1); p.y = h > -50 ? h : 0; const o = a + rel(Math.atan2(p.x, p.z) - a) * r; p.yaw = o; p.look = .2 * Math.sin(p.t * .7 + j); const J = p.f.J, ll = J ? (J[22] - J[28]) * p.s : .75; dance(p, s, dark, w.i, w.x > 0 ? 1 : 2, v > .12 ? .3 * v / ll : 0, 1); shut(p);
    });
  }
}

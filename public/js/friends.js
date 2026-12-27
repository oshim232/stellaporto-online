// マスコット16体の持ち場。近づくとこちらを向いて手を振り、「あいさつ」でおじぎをして名前と役割を見せる
import { clamp } from './math.js';
import { rel, turn } from './crowd.js';
import { LAST } from './acts.js';
// id: [x, z, 向き, 半径, 名前, 役割, 居場所, 床の高さの目安]
export const FRIENDS = {
  m01: [-80.5, 33.6, 1.35, .62, 'ポルト', '冒険船の船長', '帆影の港・星渡り号の前'], m02: [6.5, -36, -.1, .62, 'ルミナ', '星を読む航海士', '天球城の橋のたもと'], m03: [-121.5, 104, 1.5, .62, 'ピカロ', '港の灯台守', '帆影の港・灯台の手前'], m04: [-6.6, 33, .15, .62, 'ステラ', '幸せを届ける郵便屋さん', '天球広場'],
  m05: [-150.4, 83.5, 1.5, .78, 'クジラの水兵', '星すくい潜水艇の案内役', '帆影の港・大クジラの桟橋', .3], m06: [131.9, 77.6, -2.6, .84, 'タコの整備士', '踊る大ダコの整備係', 'からくり遊園・踊る大ダコ'], m07: [6.5, 108.8, -1.4, .62, '子犬の料理長', 'カフェ・コメットの看板役', 'グランド・ガレリア'], m08: [0, 158.7, 0, .66, 'カメの案内人', '園内案内の生き字引', '入園ゲートを入った正面'],
  m09: [80.4, -56.6, -1, .66, 'うさぎの飛行士', '流星艇の操縦士', '宙の工房・流星艇'], m10: [123.3, -109.9, 3.75, .66, 'ふくろうの博士', '星船オーロラ号の案内役', '宙の工房・天文台のドーム'], m11: [106.6, .6, -1.45, .72, 'レッサーパンダの楽隊長', '曲芸テントの呼び込み役', 'からくり遊園・曲芸テント'], m12: [76.4, 31.8, -2.5, .72, 'くらげの踊り子', '潮風の回転木馬の案内役', 'からくり遊園・回転木馬'],
  m13: [-66.8, -6, .35, .84, 'やどかりの海賊', '海賊船 大うねりの船長', '帆影の港・海賊船'], m14: [70, -153.4, -.1, .66, 'くまの庭師', '花のカップと花時計の世話係', '花時計の村・回転カップ'], m15: [-77.2, -87.5, -.9, .74, 'あざらしの番人', '霧嶺ロッジの管理人', '霧嶺の森・ロッジ'], m16: [-86.2, -85.6, 1.2, .72, '水辺の竜', '滝つぼの守り役', '霧嶺の森・滝の池'],
};
// 得意なしぐさ。近くに人がいると、ときどき見せる。先頭は、あいさつのあとに見せるもの
const SHOW = { m01: ['point', 'cheer', 'clap'], m02: ['point', 'heart', 'dance'], m03: ['cheer', 'wave', 'photo'], m04: ['cheer', 'dance', 'heart'], m05: ['cheer', 'dance', 'clap'], m06: ['dance', 'cheer', 'clap'], m07: ['clap', 'heart', 'cheer'], m08: ['point', 'photo', 'clap'], m09: ['cheer', 'point', 'dance'], m10: ['point', 'photo', 'bow'], m11: ['dance', 'cheer', 'clap'], m12: ['dance', 'heart', 'wave'], m13: ['cheer', 'dance', 'point'], m14: ['clap', 'heart', 'dance'], m15: ['clap', 'dance', 'wave'], m16: ['dance', 'heart', 'cheer'] };
// 当たり判定と、夜に姿が見えるようにする手前の明かり。園を組み立てるときに置いておく（表紙で並ぶ一画は、来園者がよけて通るように囲っておく）
export function friendWalls(W) {
  const put = f => { W.g.at(0, 0, 0, 0, f); const w = W.walls[W.walls.length - 1]; w.low = 1; w.top = w.y1; return w; };
  W.fw = {}; for (const [id, [x, z, a, r]] of Object.entries(FRIENDS)) { W.fw[id] = put(() => W.round(x, z, r, 0, 1.7)); W.light(x + Math.sin(a) * 1.9, 2.9, z + Math.cos(a) * 1.9, 5.6, [4.6, 4.1, 3.2]); } W.fw.stage = put(() => W.solid(-2.3, 28.1, 2.8, 37.2, 0, 1.7));
}
export class Friends {
  constructor(W, pe) { this.W = W; this.L = Object.entries(FRIENDS).map(([id, [x, z, yaw, r, n, role, at, y = 0]]) => { const h = W.groundAt(x, z, y + 1, 1.5); return pe.add(id, { x, z, y: h > -50 ? h : y, yaw, x0: x, z0: z, y0: yaw, s: 1, n, role, at, r, gr: 0, nod: 0, mascot: 1, left: 0, next: 2 + Math.random() * 8, met: 0, then: '' }); }); this.on = null; }
  by(id) { return this.L.find(p => p.kind === id); }
  // 表紙では4体が並び、歩きはじめたら持ち場へ戻る。on: 並ぶ位置の表（なければ持ち場）
  stage(on) { if (this.on === on) return; const was = this.on; this.on = on; for (const p of this.L) { const q = on && on[p.kind]; p.x = q ? q[0] : p.x0; p.z = q ? q[1] : p.z0; p.pm = null; p.st = !!q; if (!was !== !on) { p.yaw = q ? 0 : p.y0; p.gr = p.left = p.met = 0; p.pose = p.then = ''; } } this.wall(this.W.fw.stage, !!on); }
  wall(w, on) { w.y1 = on ? w.top : -99; }
  // pl: 相手の位置（乗り物のあいだは null）、who: いま歩いている姿（同じキャラクターは持ち場から出かけている）
  update(dt, pl, who, eye, title) {
    this.stage(title && title.pos); this.at = null; let bd = 3, i = 0; if (this.who !== who) { this.who = who; for (const p of this.L) this.wall(this.W.fw[p.kind], p.kind !== who); }
    for (const p of this.L) {
      p.t += dt; p.hide = p.kind === who && !title; i++; if (p.hide) continue; const c = p.st ? title.eye : pl, dx = c ? c[0] - p.x : 0, dz = c ? c[2] - p.z : 0, d = c && Math.abs(c[1] - p.y) < 2 ? Math.hypot(dx, dz) : 99; if (pl && d < bd) { bd = d; this.at = p; }
      const close = d < 7 || p.st, to = Math.atan2(dx, dz), want = p.st && (p.t * .1 + p.seed + i * .23) % 1 < .24; if (!p.st) this.play(p, dt, d); p.gr += clamp((want ? 1 : 0) - p.gr, -dt * 1.6, dt * 2.4); const face = close ? (p.st ? 0 : p.y0) + clamp(rel(to - (p.st ? 0 : p.y0)), -1.1, 1.1) : p.y0; p.yaw = turn(p.yaw, face, dt * 1.4);
      const lk = close && !p.st ? clamp(rel(to - p.yaw), -.8, .8) : Math.sin(p.t * .37 + p.seed * 9) * (p.st ? .12 : .28), nd = close && !p.st ? clamp((p.y + p.f.H * .6 - (c[1] + eye)) / Math.max(1, d) * .8, -.35, .3) : 0, k = Math.min(1, dt * 3); p.look += (lk - p.look) * k; p.nod += (nd - p.nod) * k;
    }
  }
  // ふだんのしぐさ：人が近づいたら手をふり、そのあとは得意なしぐさをときどき見せる
  play(p, dt, d) {
    if (d > 9) p.met = 0; else if (d < 4.4 && !p.met && p.left <= 0) { p.met = 1; return this.show(p, 'wave'); }
    if (p.left > 0) { p.left -= dt; if (p.left <= 0) { p.pose = ''; p.next = (d < 7 ? 3.5 : 6) + Math.random() * 6; if (p.then) this.show(p, p.then); p.then = ''; } return; }
    p.next -= dt; if (p.next <= 0 && d < 45) { const L = SHOW[p.kind]; this.show(p, L[Math.floor(Math.random() * L.length)]); }
  }
  show(p, k) { p.pose = k; p.left = LAST[k]; }
  hello(p) { p.met = 1; this.show(p, 'bow'); p.then = SHOW[p.kind][0]; }
}

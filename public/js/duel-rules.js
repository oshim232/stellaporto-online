// 向かい合って遊ぶミニゲームの決まり：遊びの種類、時間の割りふり、勝ち負け、格闘の計算。画面とサーバーの両方が使う
export const GAMES = [ // n: 名前  d: 説明（| の所で折り返せる）
  { id: 'rps', n: 'じゃんけん', d: '先に2回勝った|人の勝ち' },
  { id: 'hoi', n: 'あっち向いてホイ', d: 'じゃんけんに|勝ったら、|指した先へ|向かせよう' },
  { id: 'quick', n: '星の早うち', d: '星が光ったら、|先に押す。|先に2回で勝ち' },
  { id: 'fight', n: '格闘', d: 'パンチ、|キック、|ガード、|必殺技。|45秒勝負' },
];
export const game = id => GAMES.find(g => g.id === id), okGame = id => GAMES.some(g => g.id === id);
export const NEED = { rps: 2, hoi: 1, quick: 2, fight: 1 }; // 何回勝てば終わるか

// 時間はすべてミリ秒。ASK 返事を待つ  WALK 向かい合う所まで歩く  PICK・TURN 手・向きを選ぶ  BEAT じゃん・けん・ぽん の拍
// SHOW 拍の終わり（手を見せる時）  REST 見せたあとの間  AGAIN あいこのあとの間  AFTER もう一度遊ぶかを決める
export const TM = { ASK: 15000, WALK: 1700, PICK: 9000, TURN: 7000, BEAT: 480, SHOW: 960, REST: 2300, AGAIN: 1250, READY: 1500, AFTER: 30000, FOUL: 100 };
export const NEAR = 9; // 誘える距離（m）

// じゃんけん。0 グー 1 チョキ 2 パー。返り値：先の人の勝ち 0、あとの人の勝ち 1、あいこ -1
export const HANDS = ['グー', 'チョキ', 'パー'];
export const beats = (a, b) => a === b ? -1 : (b - a + 3) % 3 === 1 ? 0 : 1;
// あっち向いてホイ。向きは自分から見て 0 上 1 右 2 下 3 左。向かい合うので、左右は逆どうしで同じ向きになる
export const WAYS = ['上', '右', '下', '左'];
export const meets = (a, b) => a % 2 ? a !== b && b % 2 === 1 : a === b;

// ============ 格闘 ============
// 2人は1本の線の上で向かい合う（0 の人は + を向き、1 の人は - を向く）。STEP ミリ秒ごとに進め、同じ入力なら、どの端末でも同じ結果になる。
// 四則計算だけで書いておくこと（sin などは、ブラウザーによって最後の桁が違うことがある）
export const STEP = 20, LIMIT = 45000, HP = 100, START = 1.3, GAP = .8, RIM = [1.7, 2.6]; // RIM: 舞台の半分の長さ（いちばん短いとき・長いとき）
// on 当たる時 end 次に動ける時 reach 届く間合い dmg 痛さ push 飛ばす長さ stun 相手が動けない長さ rec ガードされたとき自分が動けない長さ wear ガードを削る量 chip ガードの上からの痛さ en 当てたときにたまる力 dash [始まり, 終わり, 進む長さ]
// step [始まり, 終わり, 踏みこむ長さ]。相手にくっつくまでで止まり、押しはしない  tire [何回目までは平気か, 1回ごとに延びる長さ] 休まず続けて出すと、end が延びていく
export const MOVES = {
  p: { on: 160, end: 420, reach: 1.24, dmg: 5, push: .3, stun: 300, rec: 460, wear: 10, chip: 1, en: 11, step: [40, 160, .25], tire: [2, 120] },
  k: { on: 340, end: 780, reach: 1.6, dmg: 11, push: .95, stun: 460, rec: 660, wear: 28, chip: 2, en: 17, step: [120, 340, .25], tire: [1, 160] },
  s: { on: 580, end: 1240, reach: 1.34, dmg: 26, push: 1.5, stun: 760, rec: 900, wear: 72, chip: 8, en: 0, dash: [340, 580, 2.3] },
};
const FWD = 2, BACK = 1.75, BUF = 13, DAZE = 1500; // 進む・下がる速さ（m/s）、先行入力を覚える長さ（コマ）、ガードが割れたあとに動けない長さ
const CALM = 15, TIRED = 480, CHAIN = 45, OFF = 3, FAR = 1.2; // 連打とみなす間（コマ）、連打で延びる長さの上限（ミリ秒）、続けて当たったとみなす間（コマ）、何発目で大きく離れるか、その長さ（m）
const last = f => { const m = MOVES[f.a]; return m.end + (m.tire ? Math.min(TIRED, Math.max(0, f.rn - m.tire[0]) * m.tire[1]) : 0); }; // いまの技が終わる時
export const CODES = '><-ghpks'; // 進む・下がる・止まる・ガード・ガードをやめる・パンチ・キック・必殺技
const one = () => ({ x: 0, px: 0, hp: HP, en: 0, wr: 0, mv: 0, bl: 0, a: '', t: 0, hit: 0, st: 0, sk: '', kb: 0, bf: '', bt: 0, n: 0, at: 0, sa: 0, ba: 0, v: 0, rn: 0, dn: -99, cb: 0 }); // rn 休まず続けて出した数 dn 前の技が終わったコマ cb 続けて当てられた数
const copy = s => ({ ...s, f: [{ ...s.f[0] }, { ...s.f[1] }] });

export class Fight {
  // r: 舞台の半分の長さ
  constructor(r = RIM[1]) { this.r = r; const f = [one(), one()]; f[0].x = f[0].px = -START; f[1].x = f[1].px = START; this.s = { k: 0, f, over: 0, w: -1, why: '' }; this.ev = []; this.old = [copy(this.s)]; this.fx = []; }
  // 入力を加える。k: 効くコマ i: どちらの人 c: 種類 q: 届いた順。すでに進めた所の入力なら、そこまで戻ってやり直す
  push(e) { const L = this.ev; let i = L.length; while (i && (L[i - 1].k > e.k || (L[i - 1].k === e.k && L[i - 1].q > e.q))) i--; L.splice(i, 0, e); if (e.k <= this.s.k) this.back(e.k - 1); return e; }
  pull(e) { const i = this.ev.indexOf(e); if (i < 0) return; this.ev.splice(i, 1); if (e.k <= this.s.k) this.back(e.k - 1); }
  back(k) { const O = this.old; while (O.length > 1 && O[O.length - 1].k > k) O.pop(); this.s = copy(O[O.length - 1]); this.fx = this.fx.filter(e => e.k <= this.s.k); }
  // k コマ目まで進める
  to(k) { if (k < this.s.k) this.back(k); let i = 0; const L = this.ev; while (i < L.length && L[i].k <= this.s.k) i++; while (this.s.k < k) { const n = ++this.s.k, now = []; while (i < L.length && L[i].k === n) now.push(L[i++]); this.step(now); if (n % 25 === 0) this.old.push(copy(this.s)); } return this.s; }
  step(now) {
    const s = this.s, [A, B] = s.f, W = this.r, ms = STEP / 1000; A.px = A.x; B.px = B.x; if (s.over) { this.slide(0); this.slide(1); return; }
    for (const e of now) { const f = s.f[e.i], c = e.c; if (c === '>') f.mv = 1; else if (c === '<') f.mv = -1; else if (c === '-') f.mv = 0; else if (c === 'g') { if (!f.bl) f.ba = s.k; f.bl = 1; } else if (c === 'h') f.bl = 0; else if (MOVES[c]) { f.bf = c; f.bt = BUF; } }
    s.f.forEach((f, i) => {
      const d = i ? -1 : 1; if (f.st > 0) { f.st -= STEP; if (f.st <= 0) { f.st = 0; f.sk = ''; } } else if (f.a) { f.t += STEP; if (f.t >= last(f)) { f.a = ''; f.dn = s.k; } }
      if (!f.st && !f.a) { if (f.bf && f.bt > 0 && (f.bf !== 's' || f.en >= 100)) { f.a = f.bf; f.t = 0; f.hit = 0; f.bf = ''; f.at = s.k; f.n++; f.rn = s.k - f.dn <= CALM ? f.rn + 1 : 1; if (f.a === 's') f.en = 0; } else if (!f.bl && f.mv) f.x += d * f.mv * (f.mv > 0 ? FWD : BACK) * ms; }
      if (f.bt > 0) f.bt--; else f.bf = ''; if (f.a) { const D = MOVES[f.a].dash, S = MOVES[f.a].step, o = B.x - A.x - GAP; if (S && f.t > S[0] && f.t <= S[1] && o > 0) f.x += d * Math.min(o, S[2] / ((S[1] - S[0]) / STEP)); if (D && f.t > D[0] && f.t <= D[1] && !f.hit) f.x += d * D[2] / ((D[1] - D[0]) / STEP); }
      if (!f.bl || f.st) f.wr = f.wr > .4 ? f.wr - .4 : 0; if (f.a !== 's') f.en = Math.min(100, f.en + .05); // ガードの力はやめているあいだに、必殺技の力はいつも、少しずつたまる
      this.slide(i);
    });
    // 体は重ならない。舞台の端より外へも出ない
    const o = GAP - (B.x - A.x); if (o > 0) { A.x -= o / 2; B.x += o / 2; } if (A.x < -W) { A.x = -W; if (B.x < GAP - W) B.x = GAP - W; } if (B.x > W) { B.x = W; if (A.x > W - GAP) A.x = W - GAP; }
    // 当たり。2人同時に当たることもあるので、先に両方を調べてから効かせる
    const gap = B.x - A.x, L = []; s.f.forEach((f, i) => { if (!f.a || f.hit) return; const m = MOVES[f.a]; if (f.t === m.on || (m.dash && f.t > m.dash[0] && f.t < m.on && gap <= m.reach)) { if (gap <= m.reach + 1e-9) { L.push([i, f.a]); f.hit = 1; } else if (f.t === m.on) this.fx.push({ k: s.k, t: 'miss', i, a: f.a, n: f.n }); } });
    for (const [i, a] of L) this.land(i, a, L.length > 1);
    if (A.hp <= 0 || B.hp <= 0) this.stop(A.hp <= 0 ? B.hp <= 0 ? -1 : 1 : 0, 'ko'); else if (s.k * STEP >= LIMIT) this.stop(A.hp === B.hp ? -1 : A.hp > B.hp ? 0 : 1, 'time');
  }
  // 飛ばされた分だけ下がる。端に着いたら、残りは相手を押し返す
  slide(i) { const f = this.s.f[i], g = this.s.f[1 - i], d = i ? -1 : 1; if (f.kb <= 0) return; const m = f.kb < .11 ? f.kb : .11, W = this.r; f.kb -= m; f.x -= d * m; const o = i ? f.x - W : -W - f.x; if (o > 0) { f.x = i ? W : -W; g.x += d * o; if (g.x > W) g.x = W; if (g.x < -W) g.x = -W; } }
  land(i, a, both) {
    const s = this.s, f = s.f[i], g = s.f[1 - i], m = MOVES[a]; if (g.bl && !g.st && !g.a && !both) {
      g.wr += m.wear; g.hp = Math.max(1, g.hp - m.chip); g.kb += m.push * .6; g.en = Math.min(100, g.en + 8); f.en = Math.min(100, f.en + m.en * .3); if (g.wr >= 100) { g.wr = 0; g.st = DAZE; g.sk = 'b'; g.sa = s.k; g.bf = ''; this.fx.push({ k: s.k, t: 'break', i, a, n: f.n }); } else { f.a = ''; f.st = m.rec; f.sk = 'r'; f.sa = s.k; this.fx.push({ k: s.k, t: 'guard', i, a, n: f.n }); } return; // はじかれた側にすきができる
    }
    const c = !both && g.a && g.t < MOVES[g.a].on; // 相手の技の出ぎわに当てると、よく効く
    const dmg = Math.round(m.dmg * (c ? 1.3 : g.sk === 'b' ? 1.2 : 1)); g.hp = Math.max(0, g.hp - dmg); g.cb = g.sk !== 'b' && s.k - g.sa < CHAIN ? g.cb + 1 : 1; const far = g.cb >= OFF; if (far) g.cb = 0; /* 続けて当たったら大きく離して、連打で固めつづけられないようにする */ g.st = m.stun; g.sk = 'h'; g.sa = s.k; g.a = both ? g.a : ''; g.bf = ''; g.kb += far ? Math.max(FAR, m.push) : m.push; g.v = dmg; f.en = Math.min(100, f.en + m.en); g.en = Math.min(100, g.en + m.en * .6); if (both) g.a = ''; this.fx.push({ k: s.k, t: 'hit', i, a, n: f.n, v: dmg, c: c ? 1 : 0 });
  }
  stop(w, why) { const s = this.s; s.over = s.k; s.w = w; s.why = why; for (const f of s.f) { f.mv = 0; f.bl = 0; f.bf = ''; } }
}

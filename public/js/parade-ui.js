// パレードの案内：始まりの知らせ、地図の印、「時間と空模様」の行。「見に行く」を押すと、山車のそばへ案内する
import { CARS, COST, END, GATE, GOAL, HALT, LEN, NAME, OPEN, REST, SLOT, V, resting, road } from './parade-rules.js';
import { span } from './parade-watch.js';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg', FULL = OPEN + HALT / V + REST; // FULL: 広場を出るころ（秒）
let said = 0; // 札を出したか。札は、園に入ってから1回だけ。2回目からは、知らせの行にする

export class Guide {
  // pd: パレードの本体（parade.js）
  constructor(pd) { this.pd = pd; this.k = null; this.T = this.w = 0; const me = this, z = (g, id) => pd.W.zones.push({ id, n: 'パレードの門', get s() { return me.short(); }, x: g.x, z: g.z + 13, r: 12 }); z(GATE, 'fair'); z(GOAL, 'harbor'); $('tpb').onclick = () => this.go(); }
  get nm() { return NAME[this.pd.N ? 1 : 0]; }
  get next() { return Math.max(1, Math.ceil((SLOT - this.pd.s) / 60)); }
  short() { return this.pd.s < OPEN ? 'まもなく始まります' : this.pd.s < END ? `${this.nm}の途中` : `次は、あと${this.next}分`; }
  // いまのようす
  text() { const { s, hd } = this.pd; return s < OPEN ? `まもなく、|${this.nm}が|始まります。|遊園の門から|出てきます。` : s > END - 20 ? `次の|パレードは、|あと${this.next}分ほどで|始まります。` : `いま、|${this.nm}が|${resting(s) > .5 ? '広場で|止まって|踊っています' : hd < 50 ? '遊園から|広場へ|向かっています' : hd < LEN - 58 ? '噴水の|まわりを|進んでいます' : '港の門へ|向かっています'}。|その次は、|あと${this.next}分ほどで|始まります。`; }
  time() { const t = this.text().replace(/りパ/g, 'り|パ').replace(/\|/g, '\u200b'); if ($('tpt').textContent !== t) $('tpt').textContent = t; }
  // 山車のそばへ。始まる前は、門の前へ
  go() { const P = this.pd, R = P.ride, c = P.s > OPEN + 8 ? [1, 2, 0, 3, 4].map(i => P.cars[i]).find(c => c.go && c.d > 9) : null; if (c) return P.travel(...R.beside(c)); const p = road(17), to = R.beside({ x: p[0], z: p[1], a: 0 }, 1); P.travel(to[0], to[1], to[2], Math.atan2(to[0] - GATE.x, to[2] - GATE.z - 5) + (innerWidth > innerHeight ? .26 : .1)); /* 自分の体で門がかくれないように、少しずらす */ }
  // 毎コマ
  tick(dt, sheet) {
    const P = this.pd, L = P.PLR; if (!P.playing()) { this.T = 0; return; } this.T += dt; if ((this.w += dt) < .5) return; this.w = 0; if (sheet === 'tm') this.time(); if (sheet === 'mp') this.mark();
    const s = P.s; if (this.k === P.k || s < 1 || s > FULL - 15 || this.T < 11 || P.leaving()) return; this.k = P.k; if (L.ride === P.ride) return; const early = s < OPEN + 6, t = early ? `まもなく、|${this.nm}が|始まります` : `いま、|${this.nm}が|広場を|進んでいます`;
    if (said || L.ride || span(L.p) < 22) P.feed(said ? t : `${t}。|星コインで、|山車に乗って|踊れます`, 'm14'); else P.ask({ id: 'pd', k: 'm14', snd: 1, t, s: `星コイン${COST}枚で、|山車に乗って|踊れます。`, a: ['見に行く', () => this.go()], b: ['あとで'], off: () => !!L.ride || P.s > FULL }); said = 1;
  }
  // 地図：通り道の点線と、5台の山車の印
  map(mi, mode) {
    const A = this.pd.area, on = this.pd.s < END, at = (x, z) => `${((x - A.x0) / A.w * 1000).toFixed(1)} ${((z - A.z0) / A.d * 1000).toFixed(1)}`; let g = mi.querySelector('.way'); if (g) g.remove(); for (const e of mi.querySelectorAll('.pdm')) e.remove(); if ((!on && mode !== 'r') || mode === 's' || mode === 'f' || mode === 'c') return;
    g = document.createElementNS(NS, 'svg'); g.setAttribute('viewBox', '0 0 1000 1000'); g.setAttribute('preserveAspectRatio', 'none'); g.setAttribute('class', 'way'); let d = ''; for (let i = 0; i <= LEN; i += 3) d += (d ? 'L' : 'M') + at(...road(i)); for (const k of ['b', 'a']) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', k); g.append(p); } mi.querySelector('canvas').after(g); for (let i = 0; i < CARS; i++) { const e = document.createElement('i'); e.className = 'pdm'; g.after(e); } this.mark(); // 印は、行き先の札より下に描く
  }
  mark() { const A = this.pd.area; [...$('mi').querySelectorAll('.pdm')].reverse().forEach((e, i) => { const c = this.pd.cars[i]; e.hidden = !c.on; e.style.left = (c.x - A.x0) / A.w * 100 + '%'; e.style.top = (c.z - A.z0) / A.d * 100 + '%'; }); }
  // 地図の名札の場所：まん中の山車か、出てくる門
  get pin() { const c = this.pd.cars[2]; return c.on ? [c.x, c.z] : [GATE.x, GATE.z]; }
}

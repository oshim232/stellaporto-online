// 星コインで山車に乗り、踊りながら進む：近くの山車をさがす、席に着く、カメラ、降りる所。歩いている自分を、山車の前からよけさせるのもここ
import { stand, dance } from './parade-cast.js';
import { COST, DECK, GATE, HL, HW, LEAD, LEN, NAME, SPOT, V, choose, okSeat, place, seatNo, seatOf } from './parade-rules.js';
import { rel } from './crowd.js';
import { PI, clamp, mix, norm } from './math.js';
const sin = Math.sin, cos = Math.cos, REACH = HW + 1.7, OUT = LEN - 10, LATE = OUT - 54; // 乗れる近さ（m）、降りてもらう所（終点の門の手前）、星コインを払って乗れる所まで（残りが45秒を切ったら、もらわない）
// 世界の x, z を、山車 c から見た位置に直す（左が＋、前が＋）
const local = (c, x, z) => { const dx = x - c.x, dz = z - c.z, s = sin(c.a), k = cos(c.a); return [dx * k - dz * s, dx * s + dz * k]; };

export class Ride {
  // pd: パレードの本体（parade.js）
  constructor(pd) { this.pd = pd; this.id = 'parade'; this.n = 'パレード'; this.zone = 'hub'; this.body = 1; this.speed = V; this.r = REACH; this.x = GATE.x; this.z = GATE.z; this.y = -99; this.at = 0; this.i = 0; this.on = false; this.paid = pd.mem.get('pdpass', 0); this.tip = ['「しぐさ」で|手を振れます。|なぞると|見回せます。', '「しぐさ」で|手を振れます。|ドラッグで|見回せます。']; }
  get nm() { return NAME[this.pd.N ? 1 : 0]; }
  get car() { return this.pd.cars[seatOf(this.at).i]; }
  // この回が始まった時刻（秒）。払ったぶんが、どの回のものかを見分ける
  get id0() { return Math.round(Date.now() / 1000 - this.pd.s); }
  // 値段。この回のぶんを、もう払っていれば 0（降りても、同じ回のあいだは、また乗れる）
  get cost() { return Math.abs(this.id0 - this.paid) < 8 ? 0 : COST; }
  // 歩いている人から見て、いちばん近い山車。乗り場の位置（x・z）は、山車のまん中の線の、いちばん近い所
  find(p) { let b = 1e9; this.y = -99; for (const c of this.pd.cars) { if (!c.go) continue; const [u, v] = local(c, p[0], p[2]), f = clamp(v, .4 - HL, HL - .4), d = Math.hypot(u, v - f); if (d < b) { b = d; this.i = c.i; this.x = c.x + sin(c.a) * f; this.z = c.z + cos(c.a) * f; this.y = 0; } } }
  // 乗りたい席。いちばん近い山車の、空いている所。again: つなぎ直したときは、いまの席のまま
  want(again) { return again ? this.at : choose(seatNo(this.i), this.pd.taken, i => this.pd.cars[i].go); }
  // ついていく相手と同じ山車を選ぶ
  near(n) { if (okSeat(n)) this.i = seatOf(n).i; }
  // 山車 i に乗れないわけ。乗れるなら ''
  check(i = this.i) { const P = this.pd, n = this.cost, c = P.cars[i]; return !c.go && c.d < 9 ? 'この山車は、|いま|満員です。|うしろの|山車を|お待ちください。' : !c.go || (n && c.d > LATE) ? `この山車は、|まもなく|終点です。|次のパレードは、|あと${P.guide.next}分ほどで|始まります。` : P.pop.n < n ? `パレードに|乗るには、|星コインが|${n}枚|必要です。|いまは${P.pop.n}枚です。|乗り物に|乗りきると、|もらえます。` : ''; }
  // 席に着く。画面がいちばん暗いときに呼ばれ、ここで星コインを払う。乗れなかったら false
  begin() { const P = this.pd, n = this.cost; if (this.check(seatOf(this.at).i)) return false; if (n) { if (!P.pop.spend(n)) return false; P.mem.set('pdpass', this.paid = this.id0); } this.on = true; this.bye = 0; P.watch.fill = 3; this.f = this.cd = this.fp = undefined; P.snd.open(); P.show(this.nm, n ? `星コイン${n}枚で参加しました` : 'おかえりなさい'); return true; }
  exit() { const b = this.pd.PLR.b; this.on = false; this.pd.watch.fill = 3; b.mat = b.pm = b.du = null; b.par = 0; b.pose = ''; b.look = 0; }
  // 席 n の人の行列。山車が門の中にいるあいだは、姿を見せない
  mat(n) { const { i, k } = seatOf(n), c = this.pd.cars[i]; return c.on && c.m && c.y > -6.9 ? stand(c, k, this.pd.s) : null; }
  // 振り付けで踊る。しぐさをしているあいだは、そのしぐさを見せる
  step1(p, n, act) { p.par = 1; if (act) { p.pose = act; return; } const { i, k } = seatOf(n); dance(p, this.pd.s, this.pd.N, i, k); }
  move(m, p) { this.step1(p, m.r[1], m.actT > 0 ? m.act : ''); }
  // 毎コマ。終点が近づいたら降りてもらう
  tick() { const P = this.pd, c = this.car; if (!this.on) return; if (!this.bye && c.d > OUT - 20 && c.d < OUT) { this.bye = 1; P.tip('まもなく|終点です。|いっしょに|踊ってくれて、|ありがとう！', 6000); } if (this.bye < 2 && (!c.on || c.d > OUT)) { this.bye = 2; P.leave(); } }

  // ============ カメラ ============
  // ふだんは、踊っている自分を、ななめ前から見る。なぞると、まわりをぐるりと見回せる。主観に切り替えると、山車の上から沿道が見える
  view(dt) {
    const P = this.pd, L = P.PLR, W = P.W, b = L.b, F = b.f, { i, k } = seatOf(this.at), c = P.cars[i], M = stand(c, k, P.s), tall = innerWidth < innerHeight, f0 = Math.atan2(M[8], M[10]);
    b.mat = M; b.x = M[12]; b.y = M[13]; b.z = M[14]; b.sp = b.run = b.gr = 0; b.par = 1; b.look = .16 * sin(P.t * .7); L.p[0] = b.x; L.p[1] = L.sy = b.y; L.p[2] = b.z; L.v = 0; this.x = b.x; this.z = b.z; this.y = 0;
    if (this.fp !== L.fp || this.f === undefined) { if (this.fp !== undefined) L.lookX = L.lookY = 0; this.fp = L.fp; this.f = f0; this.cd = undefined; } this.f += rel(f0 - this.f) * (1 - Math.exp(-dt * 2.4));
    const dir = (y, p) => [-sin(y) * cos(p), sin(p), -cos(y) * cos(p)], fov = L.fov(); if (L.fp) { b.hide = true; const h = F.eye * b.s + (P.calm ? 0 : .018 * Math.abs(sin(P.beat * PI))), e = [b.x + sin(this.f) * .1, b.y + h, b.z + cos(this.f) * .1]; return { p: e, d: dir(this.f + PI + L.lookX, clamp(L.lookY - .05, -1.2, 1.2)), fov, near: .1 }; }
    const own = !L.lookX && !L.lookY, H = F.hum ? clamp(F.H * b.s * .82, .85, 1.36) : 1.2, D = L.dist * (F.hum ? 1 : 1.15) * (tall ? 1.4 : 1.2) + .4, w = tall ? .3 : .5, aim = s => dir(this.f + s * w + L.lookX, clamp(L.lookY - .13, -1.1, .4)), at = (d, q) => [b.x - d[0] * q, b.y + H + .1 - d[1] * q, b.z - d[2] * q];
    // 山車の飾りの中には入らない。台の上のキャラクターや園の物は、カメラの所がふさがっているときだけよける（街灯の前を通るたびに、がくんと近づかないように）
    let hid = 0; const room = d => { let ok = D; hid = 0; for (let q = .45; q <= D + .01; q += .15) { const w = this.wall(c, at(d, q)); if (w === 1) { ok = Math.max(.4, q - .2); break; } if (w) hid = 1; } while (ok > .8) { const e = at(d, ok); if (!this.wall(c, e) && !W.blocked(e[0], e[1], e[2], .24) && e[1] > W.groundAt(e[0], e[2], e[1], .6) + .3) break; ok -= .15; } return ok; };
    // 見やすさ：広さから、間に立って自分をかくす踊り手やキャラクターのぶんを引く
    const good = d => { const m = room(d), sn = sin(c.a), cs = cos(c.a), u = -d[0] * cs + d[2] * sn, v = -d[0] * sn - d[2] * cs, l = Math.hypot(u, v) || 1; let h = hid; SPOT.forEach(([x, z], j) => { const a = x - SPOT[k][0], e = z - SPOT[k][1], q = (a * u + e * v) / l; if (j !== k && q > .3 && Math.abs(a * v - e * u) / l < .55) h += .6; }); return m - 2.5 * h; };
    const s0 = k === 2 || k === 4 ? -1 : 1; if (this.sd === undefined || this.cd === undefined) this.sd = this.sw = s0; if (own) { if (this.sd !== s0 && good(aim(s0)) > D - .3) this.sd = s0; else { let m = good(aim(this.sd)); if (m < D - .5) { m += 1; for (const s of [1, -1, .5, -.5, 0]) { const v = good(aim(s)); if (v > m) { m = v + .3; this.sd = s; } } } } } this.sw += clamp(this.sd - this.sw, -dt * 1.1, dt * 1.1); // ふさがっているときは、広く見えるほうへ回る
    const d = aim(this.sw), ok = room(d); this.cd = this.cd === undefined ? ok : mix(this.cd, ok, 1 - Math.exp(-dt * (ok < this.cd ? 9 : 2.2))); const e = at(d, this.cd), up = clamp((1.9 - this.cd) / 1.3); if (up > 0) { e[1] += up * 1.05; d[1] -= up * .3; } b.hide = this.cd < .5; return { p: e, d: norm(d), fov, near: .1 }; // うしろが近いときは、頭の上から前を見る
  }
  // その点が、山車の体や飾りの中（1）か、台の上のキャラクターの所（2）か。c は自分の山車
  wall(c, e) {
    for (const o of this.pd.cars) { if (!o.on || Math.abs(o.x - e[0]) + Math.abs(o.z - e[2]) > 8) continue; const [u, v] = local(o, e[0], e[2]), y = e[1], w = Math.abs(u); if (o !== c) { if (w < 2.1 && Math.abs(v) < HL + .5 && y < 5.4) return 1; continue; } if ((w < HW + .25 && Math.abs(v) < HL + .25 && y < DECK + .3) || (w < 1.8 && v < -.95 && v > -HL - .35 && y < 5.1)) return 1; if (Math.hypot(u - LEAD[0], v - LEAD[1]) < .62 && y < DECK + 2.1) return 2; } return 0;
  }

  // ============ 降りる所・よける ============
  // 山車 c のわきの、立てる所 [x, 高さ, z, 向き]。山車のほうを向く。s: さきにさがす側（1 左、-1 右）
  beside(c, s = 1) {
    if (c.m && (!c.on || c.d < 9 || c.d > OUT + 2)) c = place(clamp(c.on ? c.d : LEN, 9, OUT)); /* 門の中や、終わったあとは、門の手前 */ const W = this.pd.W, sn = sin(c.a), cs = cos(c.a), r = Math.hypot(c.x, c.z); if (r < 24) s = c.x * cs - c.z * sn > 0 ? 1 : -1; /* 広場では、噴水の反対がわ */ for (const o of [2.9, 3.4, 2.5, 4.2, 5.2]) for (const v of [0, 1.6, -1.6, 3.2, -3.2]) for (const q of [s, -s]) { const x = c.x + cs * o * q + sn * v, z = c.z - sn * o * q + cs * v, h = W.groundAt(x, z, .6, .9); if (h > -.4 && h < .6 && W.free(x, z, h, .42)) return [x, h, z, Math.atan2(x - c.x, z - c.z)]; } return [c.x + cs * 2.5 * s, 0, c.z - sn * 2.5 * s, 0];
  }
  exitAt(n) { const { i, k } = seatOf(n); return this.beside(this.pd.cars[i], SPOT[k][0] < 0 ? -1 : 1); }
  // 歩いている自分を、山車の前からどかす。すぐ前にいるときは、横へすべらせる
  shove(p, r, dt) {
    if (p[1] > DECK || p[1] < -.6) return; for (const c of this.pd.cars) {
      if (!c.on || c.y < -2.4) continue; const [u, v] = local(c, p[0], p[2]), w = HW + .1 + r, sn = sin(c.a), cs = cos(c.a), was = c.u; c.u = Math.abs(u); if (Math.abs(u) >= w || v < -HL - r || v > HL + 1.1 + r) continue; const go = (a, b) => { p[0] = c.x + cs * a + sn * b; p[2] = c.z - sn * a + cs * b; };
      if (v < 0 && v + HL + r < w - Math.abs(u)) { go(u, -HL - r); continue; } let s = this.ws && Math.abs(u) < .7 ? this.ws : u < 0 ? -1 : 1; const X = c.x + cs * w * s + sn * v, Z = c.z - sn * w * s + cs * v; if (!this.pd.W.free(X, Z, p[1], r * .8)) s = -s; this.ws = s; const need = w * s - u, hit = was >= w - .05 || Math.abs(need) < .16; if (hit) c.u = w; go(hit && v < HL ? w * s : u + clamp(need, -dt * 4, dt * 4), v); // 横から歩いてきたときは、そこで止まる
    }
  }
}

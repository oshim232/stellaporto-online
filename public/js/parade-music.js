// パレードの曲：昼「ひだまりパレード」と夜「星あかりパレード」。どちらも自作で、4拍子・1分に120拍。すべて合成
// 園の時計から、いま何小節目かが決まるので、みんなに同じところが聞こえる。旋律の音色は、いちばん近い山車のものになる
import { clamp } from './math.js';
const hz = m => 440 * Math.pow(2, (m - 69) / 12), BAR = 2, B = .5; // 1小節・1拍の秒数

// ============ 譜面 ============ 旋律は「音の高さ,拍」をつなぐ。0 は休み。| で小節を分ける。和音は1小節に1つか2つ
const tune = t => t.split('|').map(b => b.trim().split(/\s+/).map(n => n.split(',').map(Number))), PC = { C: 0, 'C#': 1, D: 2, E: 4, 'F#': 6, G: 7, 'G#': 8, A: 9, B: 11 }, KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11] };
const chords = t => t.split('|').map(b => b.trim().split(/\s+/).map(n => { const [, r, k] = /^([A-G]#?)(.*)$/.exec(n); return [PC[r], KIND[k]]; }));
const part = (c, m) => { const p = { c: chords(c), m: tune(m) }; if (p.c.length !== p.m.length || p.m.some(b => Math.abs(b.reduce((a, n) => a + n[1], 0) - 4) > .01)) throw new Error('譜面 ' + m.slice(0, 40)); return p; };
const DAY = {
  O: part('D|D|G|A|D|G|Em|A|D|Bm|G|A7', '69,.5 69,.25 69,.25 74,1 78,1 81,1|86,3 0,1|79,.5 79,.25 79,.25 83,1 86,1 91,1|90,2 88,2|78,2 81,2|83,3 81,1|79,2 83,2|81,4|74,.5 74,.5 78,.5 78,.5 81,1 78,1|78,.5 78,.5 83,.5 83,.5 86,1 83,1|79,.5 79,.5 83,.5 83,.5 86,.5 86,.5 91,1|88,.5 88,.5 85,.5 85,.5 88,.5 85,.5 81,1'),
  A: part('D|A|Bm|F#m|G|D|Em|A7', '78,1 81,.5 79,.5 78,.5 76,.5 74,1|76,1 73,.5 76,.5 81,2|83,1 86,.5 85,.5 83,.5 81,.5 78,1|81,1.5 78,.5 73,2|71,.5 74,.5 79,.5 83,.5 81,1 79,1|78,1 81,.5 78,.5 74,2|76,.5 78,.5 79,.5 83,.5 81,.5 79,.5 78,.5 76,.5|81,1 76,1 81,1 0,1'),
  A2: part('D|A|Bm|F#m|G|A|D|D', '78,1 81,.5 79,.5 78,.5 76,.5 74,1|76,1 73,.5 76,.5 81,2|83,1 86,.5 85,.5 83,.5 81,.5 78,1|81,1.5 78,.5 73,2|83,.5 83,.5 86,1 83,.5 81,.5 79,1|85,.5 85,.5 88,1 85,.5 83,.5 81,1|86,1.5 81,.5 78,1 81,1|86,1 81,1 86,2'),
  B: part('Em|A|F#m|Bm|G|A|D|A7', '79,1.5 78,.5 76,1 71,1|73,1.5 76,.5 81,2|81,1.5 78,.5 73,1 78,1|83,1.5 81,.5 78,2|79,.5 81,.5 83,1 86,1 83,1|81,.5 83,.5 85,1 88,1 85,1|86,3 81,.5 83,.5|85,1 81,1 76,1 0,1'),
  C: part('D|G|D|A|D|G|A|D', '74,.5 78,.5 81,.5 78,.5 74,1 0,1|79,.5 83,.5 86,.5 83,.5 79,1 0,1|81,.5 78,.5 81,.5 86,.5 81,1 78,1|76,.5 81,.5 85,.5 81,.5 88,1 0,1|74,.5 78,.5 81,.5 78,.5 86,1 0,1|79,.5 83,.5 86,.5 83,.5 91,1 0,1|88,.5 85,.5 81,.5 85,.5 83,.5 81,.5 79,.5 76,.5|74,1 81,1 86,2'),
  T: part('G|A|G A|D', '83,.5 83,.5 86,1 83,.5 81,.5 79,1|85,.5 85,.5 88,1 85,.5 83,.5 81,1|86,.5 86,.5 83,.5 83,.5 85,.5 85,.5 88,.5 88,.5|86,1 81,1 86,2'),
  F: part('G A|A7', '83,.5 86,.5 83,.5 79,.5 85,.5 88,.5 85,.5 81,.5|81,.5 81,.5 83,.5 83,.5 85,.5 85,.5 88,1'),
  Z: part('G|A|F#m|Bm|G|A|D|D', '83,1 86,1 83,1 79,1|85,1 88,1 85,1 81,1|81,1.5 85,.5 90,2|86,1.5 85,.5 83,2|83,.5 83,.5 86,1 91,1 86,1|88,1 85,1 81,1 85,1|86,4|86,1 81,.5 81,.5 86,2'),
};
const NIGHT = {
  O: part('D|A|Bm7|GM7|D|A|Bm7|GM7|Em7|F#m7|GM7|A', '86,1 81,1 83,1 78,1|79,1 74,1 76,2|78,3 81,1|83,4|86,2 81,2|85,3 81,1|83,2 78,2|79,4|79,2 83,2|81,2 85,2|83,1 86,1 91,2|88,2 93,2'),
  A: part('GM7|A|F#m7|Bm7|GM7|A|D|D', '74,1 79,1 83,2|85,1.5 83,.5 81,2|73,1 78,1 81,2|83,1.5 81,.5 78,2|74,1 79,1 86,2|88,1.5 86,.5 85,1 81,1|86,3 78,1|81,3 0,1'),
  A2: part('GM7|A|F#m7|Bm7|GM7|A|Bm7|A', '74,1 79,1 83,2|85,1.5 83,.5 81,2|73,1 78,1 81,2|83,1.5 81,.5 78,2|83,1 86,1 91,2|90,1.5 88,.5 85,2|86,2 85,1 83,1|81,1 78,1 81,2'),
  B: part('Em7|F#m7|GM7|A|Em7|F#m7|GM7|A7', '79,1 78,.5 76,.5 83,2|81,1 78,.5 76,.5 85,2|86,1 85,.5 83,.5 79,1 83,1|81,1.5 83,.5 85,1 88,1|91,1 90,.5 88,.5 83,2|90,1 88,.5 85,.5 81,2|83,1 86,1 91,1 90,1|88,2 85,1 81,1'),
  C: part('Bm7|GM7|D|A|Bm7|GM7|A|A7', '78,3 76,1|74,3 79,1|78,2 81,2|76,4|78,3 83,1|86,3 83,1|85,2 88,2|81,1 85,1 88,2'),
  T: part('GM7|A|GM7 A|D', '83,1 86,1 91,2|90,1 88,1 85,2|86,.5 86,.5 83,.5 83,.5 85,.5 85,.5 88,.5 88,.5|90,1 88,1 86,2'),
  F: part('GM7 A|A7', '79,1 83,1 85,1 88,1|93,1 91,1 88,1 85,1'),
  Z: part('GM7|A|F#m7|Bm7|GM7|A|D|D', '83,2 86,2|85,2 88,2|90,3 88,1|86,2 83,2|83,1 86,1 91,2|88,2 85,2|86,4|90,1 88,1 86,2'),
};
// 曲の組み立て（小節）。0〜 合図、12〜 行進、108〜 止まる前の合いの手、110〜 広場で止まって踊る、130〜 行進、194 おしまいの一打
const GO = 'A A2 B A2 C B A A2 B A2 C A2'.split(' '), BACK = 'A A2 B A2 C B A2 Z'.split(' ');
export function where(k) { if (k < 0 || k > 194) return null; if (k < 12) return ['O', k, 0]; if (k < 108) return [GO[(k - 12) >> 3], (k - 12) & 7, 0]; if (k < 110) return ['F', k - 108, 0]; if (k < 118) return ['A2', k - 110, 2]; if (k < 126) return ['B', k - 118, 2]; if (k < 130) return ['T', k - 126, 2]; if (k < 194) return [BACK[(k - 130) >> 3], (k - 130) & 7, 0]; return ['E', 0, 0]; } // [楽節, 小節, 上げる半音]
const VOICE = [['brass', 'flute', 'reed', 'toy', 'pipe'], ['bell', 'glass', 'synth', 'bubble', 'bow']], SCALE = [2, 4, 6, 7, 9, 11, 1];
const under = m => { let i = SCALE.indexOf(m % 12), n = m; if (i < 0) return m - 4; const p = SCALE[(i + 5) % 7]; do n--; while (n % 12 !== p); return n; }; // ニ長調の音階で3度下

export class March {
  constructor(snd) { this.snd = snd; this.k = null; this.T = 0; this.g = 0; this.v = 0; this.c = null; }
  // 音の通り道と、打楽器の音を用意する
  make() {
    const c = this.c = this.snd.c, bus = this.bus = c.createGain(); bus.gain.value = 0; let o = bus; if (c.createStereoPanner) { this.pn = c.createStereoPanner(); bus.connect(this.pn); o = this.pn; } else this.pn = null; o.connect(this.snd.master); const w = c.createGain(); w.gain.value = .55; o.connect(w); w.connect(this.snd.rev); const G = (v, f) => { const g = c.createGain(); g.gain.value = v; if (f) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; g.connect(q); q.connect(bus); } else g.connect(bus); return g; }; this.o = { lead: G(.62), arp: G(.95), pad: G(.95, 1700), bass: G(.42, 900), drum: G(.40) };
    const R = c.sampleRate, buf = (L, f) => { const b = c.createBuffer(1, Math.floor(R * L), R), d = b.getChannelData(0); let l = 0, h = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; l += (n - l) * .28; h = n - l; d[i] = f(i / R, n, h, l); } return b; }, s = Math.sin, e = Math.exp, P = 2 * Math.PI;
    this.D = { kick: buf(.34, t => s(P * (52 * t + 3.4 * (1 - e(-t * 34)))) * e(-t * 11) * .95), snare: buf(.2, (t, n, h) => h * e(-t * 26) * .8 + s(P * 192 * t) * e(-t * 34) * .45), tap: buf(.09, (t, n, h) => h * e(-t * 62) * .7), hat: buf(.06, (t, n, h) => h * e(-t * 95)), clap: buf(.2, (t, n, h, l) => (l * 1.6 + h * .5) * (e(-t * 30) * .8 + [0, .011, .023].reduce((a, q) => a + (t > q ? e(-(t - q) * 260) : 0), 0) * .6)), crash: buf(1.9, (t, n, h) => h * e(-t * 2.5) * (1 + .2 * s(P * 340 * t)) * .7), tim: buf(.9, t => (s(P * 98 * t) + .4 * s(P * 147 * t)) * e(-t * 5) * .8), soft: buf(.3, t => s(P * (46 * t + 1.6 * (1 - e(-t * 26)))) * e(-t * 13) * .8), snap: buf(.12, (t, n, h, l) => (h * .5 + l) * e(-t * 48) * .8) };
  }
  hit(k, t, g = 1) { const c = this.c, s = c.createBufferSource(), e = c.createGain(); s.buffer = this.D[k]; e.gain.value = g; s.connect(e); e.connect(this.o.drum); s.start(t); }
  // 1つの音。a 立ち上がり、h 鳴りつづける割合（0 なら、はじく音）、v ゆれ、g0 前の高さからすべる
  note(type, m, t, L, g, out, a = .01, h = .8, det = 0, vib = 0, from = 0) {
    const c = this.c, o = c.createOscillator(), e = c.createGain(), f = hz(m); o.type = type; o.frequency.value = f; if (from) { o.frequency.setValueAtTime(f * from, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); } o.detune.value = det; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); if (h) { e.gain.setValueAtTime(g * h, t + Math.max(a, L * .82)); e.gain.linearRampToValueAtTime(0, t + L + .05); } else e.gain.exponentialRampToValueAtTime(.0005, t + L); if (vib && L > .4) { const l = c.createOscillator(), q = c.createGain(); l.frequency.value = 5.4; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(vib, t + .3); l.connect(q); q.connect(o.detune); l.start(t); l.stop(t + L + .1); } o.connect(e); e.connect(out); o.start(t); o.stop(t + L + .1); return o;
  }
  // こもった音から明るくひらく、金管やのこぎり波の声
  horn(types, m, t, L, g, f0, f1, out, a = .02, vib = 0, from = 0) { const c = this.c, q = c.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = .8; q.frequency.setValueAtTime(f0, t); q.frequency.linearRampToValueAtTime(f1, t + a * 2.2); q.frequency.linearRampToValueAtTime(f0 * 1.5 + f1 * .3, t + Math.max(a * 3, L)); q.connect(out); types.forEach(([k, d, u, v], i) => this.note(k, m + u, t, L, g * v, q, a, .85, d, i ? 0 : vib, from)); }
  lead(v, m, t, L, g) {
    const o = this.o.lead, l = L * .92; if (v === 'brass') this.horn([['sawtooth', -6, 0, 1], ['sawtooth', 7, 0, 1]], m, t, l, .155 * g, 700, 3300, o, .022, 7); else if (v === 'flute') { this.note('triangle', m, t, l, .185 * g, o, .035, .85, 0, 10); this.note('sine', m + 12, t, Math.min(l, .5), .05 * g, o, .004, 0); } else if (v === 'reed') this.horn([['square', -9, 0, .8], ['sawtooth', 9, 0, .8], ['square', 0, -12, .35]], m, t, l, .13 * g, 1300, 2300, o, .03, 6);
    else if (v === 'toy') { this.note('triangle', m, t, Math.max(.7, L), .36 * g, o, .003, 0); this.note('sine', m + 24, t, .16, .12 * g, o, .002, 0); this.note('sine', m + 12, t, .4, .10 * g, o, .003, 0); } else if (v === 'pipe') { this.note('sine', m, t, l, .16 * g, o, .03, .85, 0, 16, .96); this.note('triangle', m + 12, t, l, .035 * g, o, .04, .7); }
    else if (v === 'bell') { this.note('sine', m, t, L + 1.3, .27 * g, o, .004, 0); this.note('sine', m + 17.58, t, .8, .06 * g, o, .003, 0); this.note('triangle', m + 12, t, L + .5, .07 * g, o, .004, 0); } else if (v === 'glass') { this.note('triangle', m, t, L + 1.2, .28 * g, o, .012, 0); this.note('sine', m + 12, t, L + .8, .12 * g, o, .02, 0, 6); } else if (v === 'synth') this.horn([['square', -7, 0, .8], ['sawtooth', 8, 0, .7]], m, t, l, .14 * g, 900, 2400, o, .03, 9, .985);
    else if (v === 'bubble') { this.note('sine', m, t, Math.max(.7, L + .5), .33 * g, o, .008, 0, 0, 0, .84); this.note('sine', m + 12, t + .03, .4, .12 * g, o, .004, 0, 0, 0, .9); } else this.horn([['sawtooth', -5, 0, 1], ['triangle', 5, 0, .9]], m, t, l, .14 * g, 700, 1900, o, .05, 14, .97);
  }
  // s: 始まりからの秒、g: 大きさ（0〜1）、v: いちばん近い山車、dark: 夜の部、pan: 左右
  update(s, g, v, dark, pan) {
    const S = this.snd, c = S.c; this.g = g; if (!c || !S.on || g < .012 || c.state !== 'running') { this.k = null; if (this.bus && this.c === c && c) this.bus.gain.setTargetAtTime(0, c.currentTime, .15); return; }
    if (this.c !== c) this.make(); const t = c.currentTime, lat = Math.min(.25, c.outputLatency || c.baseLatency || 0), at = k => t + k * BAR - s - lat; this.bus.gain.setTargetAtTime(.6 * g, t, .18); if (this.pn) this.pn.pan.setTargetAtTime(clamp(pan, -.6, .6), t, .2);
    if (this.k === null || Math.abs(at(this.k) - this.T) > .3) { this.k = Math.ceil((s + lat + .06) / BAR); this.T = at(this.k); } // 途中から聞こえはじめたら、次の小節の頭から
    for (let n = 0; this.T < t + .32 && n < 2; n++) { if (this.T > t) this.bar(this.k, this.T, VOICE[dark ? 1 : 0][v], dark); this.k++; this.T += BAR; const e = at(this.k) - this.T; this.T += Math.abs(e) > .3 ? e : clamp(e, -.03, .03); } // 時計とのずれは、少しずつ直す
  }
  bar(k, T, v, dark) {
    const w = where(k); if (!w) return; const [id, i, up] = w; if (id === 'E') { for (const m of dark ? [62, 69, 74, 78, 86] : [62, 66, 69, 74, 86]) this.lead(v, m, T, 1.6, .7); this.hit('crash', T, .5); this.hit('kick', T, .9); return; }
    const P = (dark ? NIGHT : DAY)[id], C = P.c[i].map(([r, q]) => [r, q]), M = P.m[i], show = up > 0; let x = 0;
    for (const [m, b] of M) { if (m) { this.lead(v, m + up, T + x * B, b * B, show ? 1.12 : 1); if ((id === 'A2' || id === 'Z' || id === 'T') && b >= .5) this.note(dark ? 'triangle' : 'sawtooth', under(m) + up, T + x * B, b * B * .9, dark ? .05 : .026, this.o.pad, .03, .8); } x += b; }
    const n = C.length, low = r => { const p = 36 + (r + up) % 12; return p < 38 ? p + 12 : p; }, near = (r, q, a) => q.map(d => { let p = 60 + (r + up + d) % 12; while (p > a + 11) p -= 12; while (p < a) p += 12; return p; }).sort((a, b) => a - b);
    C.forEach(([r, q], j) => (dark ? this.nightBar : this.dayBar).call(this, { id, i, T: T + j * BAR / n, L: BAR / n, b: 4 / n, r: low(r), f: low(r) + (q[2] || 7), up: near(r, q, dark ? 66 : 62), pad: near(r, q, 57), show, last: id !== 'O' && i === P.m.length - 1, first: i === 0 && !j }));
  }
  dayBar({ id, i, T, L, b, r, f, up, pad, show, last, first }) {
    const o = this.o, D = (k, x, g) => this.hit(k, T + x * B, g); if (first && id !== 'O' && id !== 'F') D('crash', 0, .34);
    if (id === 'O') { // 合図のファンファーレ。だんだんにぎやかに
      if (i < 4) { for (const m of pad) this.note('sawtooth', m, T, L, .035, o.pad, .05, .8); this.note('triangle', r, T, L, .3, o.bass, .02, .7); if (i % 2 === 0) { D('tim', 0, .8); D('tim', 2, .5); D('tim', 2.5, .5); D('tim', 3, .7); D('tim', 3.5, .8); } else { D('crash', 0, .4); D('tim', 0, .9); } return; }
      const k = (i - 4) / 7; for (let j = 0; j < 16; j++) D('tap', j * .25, (.10 + .30 * k) * (j % 4 ? .6 : 1)); for (let j = 0; j < 4; j++) D('kick', j, .2 + .6 * k); for (const m of pad) this.note('sawtooth', m, T, L, .02 + .016 * k, o.pad, .1, .8); for (let j = 0; j < 8; j++) this.note('triangle', up[j % up.length] + 12, T + j * B / 2, .3, .06 + .04 * k, o.arp, .003, 0); this.note('triangle', r, T, L, .24, o.bass, .02, .7); return;
    }
    // 行進：どん・ぱっ・どん・ぱっ の上に、小太鼓とタンバリン。山場では手びょうし
    const F = id === 'F', C = id === 'C'; for (let j = 0; j < b; j++) { if (j % 2 === 0) { D('kick', j, .85); if (!F) D('kick', j + (j ? .5 : 1.5), .34); } else D('snare', j, .55); D('hat', j, .16); D('hat', j + .5, .30); if (!last) { D('tap', j + .5, .12); D('tap', j + .75, .20); } if ((show || C) && j % 2) D('clap', j, .55); } if (last) for (let j = 0; j < 8; j++) D(j > 5 ? 'snare' : 'tap', b - 2 + j * .25, .18 + .05 * j); if (C) D('clap', 3, .5), D('clap', 3.5, .4);
    for (const [x, m, g] of b > 2 ? [[0, r, .34], [1.5, r + 12, .16], [2, f, .30], [3, r, .26], [3.5, f, .18]] : [[0, r, .34], [1, f, .26], [1.5, r + 12, .16]]) { this.note('triangle', m, T + x * B, .42 * (x ? .8 : 1), g, o.bass, .008, .6); this.note('sawtooth', m, T + x * B, .24, g * .22, o.bass, .005, 0); }
    for (let j = 0; j < b; j++) for (const m of pad) this.note('sawtooth', m + (C ? 12 : 0), T + (j + .5) * B, .15, .032, o.pad, .006, .7); if (id !== 'C') for (const m of pad) this.note('sawtooth', m, T, L, .014, o.pad, .12, .8);
    if (id === 'A2' || id === 'B' || id === 'Z' || id === 'T') { const N = b * 2, S = [0, 1, 2, 1, 3, 2, 1, 2]; for (let j = 0; j < N; j++) { const m = up[S[j % 8] % up.length] + (S[j % 8] >= up.length ? 12 : 0) + 12; this.note('sine', m, T + j * B / 2, .42, .085, o.arp, .003, 0); this.note('sine', m + 24, T + j * B / 2, .10, .022, o.arp, .002, 0); } }
  }
  nightBar({ id, i, T, L, b, r, f, up, pad, show, last, first }) {
    const o = this.o, D = (k, x, g) => this.hit(k, T + x * B, g), O = id === 'O', C = id === 'C', k = O ? Math.max(0, (i - 1) / 10) : 1; if (first && !O) D('crash', 0, .2);
    for (const m of pad) for (const d of [-7, 7]) this.note('sawtooth', m, T, L + .25, .0135, o.pad, .22, .9, d); if (O && i < 2) return;
    // きらきらした分散和音。16分の粒を、左から右へ流れる電球のように並べる
    const N = b * 4, S = [0, 2, 1, 3, 2, 4, 3, 5]; for (let j = 0; j < N; j++) { const q = S[j % 8] + (j >= 8 ? 1 : 0), m = up[q % up.length] + 12 * Math.floor(q / up.length); if (C && j % 2) continue; this.note('triangle', m, T + j * B / 4, .26, (j % 4 ? .075 : .12) * (.35 + .65 * k), o.arp, .003, 0); if (j % 4 === 0) this.note('sine', m + 12, T + j * B / 4, .6, .05 * k, o.arp, .003, 0); }
    for (let j = 0; j < b * 2; j++) { const a = j % 2 ? .8 : .55; this.note('sawtooth', j % 4 === 3 ? r + 12 : r, T + j * B / 2, .20, .17 * a * k, o.bass, .008, .5); if (j % 2 === 0) this.note('triangle', r, T + j * B / 2, .24, .20 * k, o.bass, .008, .6); } void f;
    if (O && i < 6) return; for (let j = 0; j < b; j++) { D('soft', j, C ? .5 : .85); D('hat', j + .5, .20); D('hat', j + .25, .07); D('hat', j + .75, .09); if (j % 2) { D('snap', j, .40); if (show) D('clap', j, .42); } } if (last) for (let j = 0; j < 4; j++) this.note('sine', up[up.length - 1] + 12 + j * 2, T + (b - 1 + j * .25) * B, .5, .05, o.arp, .003, 0);
  }
}

// 画面とサーバーの両方が使う決まりごと：名前とひとこと、送り合うデータの形、上限
export const VER = 5;

// 名前は、好きな文字で NAME 字まで。ほかの人の画面をくずす、見えない文字・改行・重ねすぎた記号だけを取りのぞく
export const NAME = 14;
export const nameFix = s => typeof s !== 'string' ? '' : [...s.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}\u115F\u1160\u2800\u3164\uFFA0]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\p{Zs}+/gu, ' ').replace(/\|/g, '｜').trim()].slice(0, NAME).join('').trim();
// 「おまかせ」で付ける名前の言葉
export const HEAD = ['ほしぞらの', 'なみまの', 'ゆうやけの', 'あさやけの', 'みなとの', 'はなぞのの', 'もりかげの', 'つきよの', 'にじいろの', 'ひだまりの', 'しおかぜの', 'ながれぼしの', 'こもれびの', 'さんごの', 'くもまの', 'はなびの', 'とうだいの', 'よぞらの', 'はやおきの', 'よふかしの', 'おひるねの', 'くいしんぼうの', 'のんびりやの', 'さすらいの', 'ひみつの', 'しろがねの', 'こがねの', 'あめあがりの', 'はるかぜの', 'ゆきみちの'];
export const TAIL = ['ラッコ', 'きつね', 'ペンギン', 'くじら', 'タコ', 'こいぬ', 'カメ', 'うさぎ', 'ふくろう', 'くらげ', 'やどかり', 'くま', 'あざらし', 'りゅう', 'かもめ', 'ねこ', 'りす', 'いるか', 'せんちょう', 'こうかいし', 'とうだいもり', 'ゆうびんや', 'にわし', 'パンやさん', 'とけいや', 'がくし', 'たんけんか', 'しゃしんか', 'てんもんがかり', 'たびびと', 'うたうたい', 'ふなのり'];
export const nameAuto = () => [HEAD, TAIL].map(L => L[Math.floor(Math.random() * L.length)]).join('');
// 折り返してよい所に | を入れる（おまかせの名前は、前の言葉のあと）
export const nameCut = s => { const h = HEAD.find(h => s.length > h.length && s.startsWith(h)); return h ? h + '|' + s.slice(h.length) : s; };

// しぐさ（0〜）と、ひとこと（SAY〜）
export const ACTS = [['wave', '手をふる'], ['cheer', 'ばんざい'], ['clap', '拍手'], ['bow', 'おじぎ'], ['point', '指さす'], ['photo', '写真をとる'], ['dance', 'おどる'], ['heart', 'ハート']];
export const SAY = 100;
export const WORDS = ['こんにちは', 'はじめまして', 'いっしょに行こう', 'いっしょに乗ろう', 'こっちだよ', 'ついていくね', 'ちょっと待って', 'すごいね', 'きれいだね', '花火を見よう', 'ありがとう', 'またね'];
// ひとことに添えるしぐさ（WORDS と同じ並び。空ならしぐさなし）
export const MIME = ['wave', 'bow', 'point', 'cheer', 'point', '', '', 'clap', 'clap', 'point', 'bow', 'wave'], mime = e => e < SAY ? ACTS[e][0] : MIME[e - SAY];
export const okAct = e => Number.isInteger(e) && ((e >= 0 && e < ACTS.length) || (e >= SAY && e < SAY + WORDS.length));

// 姿：キャラクター m01〜16、来園者 p・s・a 01〜16
export const okKind = k => typeof k === 'string' && /^[mpsa](0[1-9]|1[0-6])$/.test(k);

// ポップコーン。入れ物の形 TUBS 種類、味 TASTES 種類、1杯で食べられる回数 FULL。首から下げている物は [形, 味, 残り]（なければ 0）
// 知らせ pop の e は、ATE ひとくち食べた・GOT 買った（ほかは 0）
export const TUBS = 8, TASTES = 10, FULL = 15, ATE = 1, GOT = 2;
export const okTub = v => v === 0 || (Array.isArray(v) && v.length === 3 && [TUBS, TASTES, FULL + 1].every((m, i) => Number.isInteger(v[i]) && v[i] >= 0 && v[i] < m));

// おすそわけ（知らせ sh）。BITES: 受け入れてもらったら食べられる回数、TREAT: 返事を待つ長さ（ミリ秒）
export const BITES = 3, TREAT = 15e3;

// 身につけている物：[頭, 目もと, 首もと, 背中, 服, 手, 肩のぬいぐるみ]。0 はなし、1〜 は goods.js の並びの番号（SLOTS は上限。品物を足すときのために、いまの数より多くしてある）。なにも付けていなければ 0
export const SLOTS = [60, 30, 30, 30, 40, 40, 40], WEARS = SLOTS.length;
export const okWear = v => v === 0 || (Array.isArray(v) && v.length === WEARS && v.every((n, i) => Number.isInteger(n) && n >= 0 && n <= SLOTS[i]));

// 屋台ゲーム（知らせ yt）。k: 使う景品の番号（1〜FEST）、g: 当てた景品の品物の番号（頭 2けた×100 ＋ 並びの番号）
export const FEST = 6, okFest = o => (Number.isInteger(o.k) && o.k > 0 && o.k <= FEST) || (Number.isInteger(o.g) && o.g > 0 && o.g % 100 > 0 && o.g % 100 <= (SLOTS[Math.floor(o.g / 100)] || 0));

// 「ついていく」と「追いはらう」。端末の番号（英小文字と数字16文字）は端末の中で作り、ほかの人には渡さない。サーバーが短い印（11文字）に直して、追いはらった相手を見分けるのに使う
export const FOES = 40; // 追いはらった人を覚えておく数。接続の控え（2,048バイトまで）に入るように、増やしすぎない
export const okDev = s => typeof s === 'string' && /^[a-z0-9]{16}$/.test(s), okMark = s => typeof s === 'string' && /^[a-z0-9]{11}$/.test(s);

// 園の分け方。みんなの園は v1〜v8 を順に埋める。友だちだけの園は f- と合い言葉（招待リンクに入る）
export const CAP = 24, PUBLIC = 8;
export const STARS = ['ベガ', 'アルタイル', 'デネブ', 'スピカ', 'シリウス', 'カペラ', 'リゲル', 'アンタレス'];
export const okPark = s => /^v[1-8]$/.test(s) || /^f-[a-z2-9]{10}$/.test(s);
export const parkName = s => s[0] === 'v' ? STARS[+s.slice(1) - 1] + 'の園' : '友だちだけの園';

// 乗り物。席の番号はサーバーが決める
export const RIDES = ['mono', 'coaster', 'ferris', 'crsl', 'swings', 'spin', 'ship', 'cups', 'octo', 'drop', 'dive', 'crew', 'wing', 'parade', 'bobo', 'flume', 'orb'];

// 相乗り：[いっしょに出発できる人数, 1台の席の数, 台の数]。同じ仲間は、同じ1台に乗る。
// 竜は2人の組になり、組のあいだだけで知らせ（cw）を送り合う。星船とパレードには、別に乗り方がある。潜水艇は、ひとりで乗る
export const PARTY = { mono: [8, 8, 1], coaster: [6, 6, 1], ferris: [4, 4, 20], crsl: [8, 12, 1], swings: [8, 16, 1], spin: [8, 10, 1], ship: [6, 11, 1], cups: [3, 3, 12], octo: [3, 3, 8], drop: [6, 9, 1], wing: [2, 2, 12], bobo: [6, 6, 1], flume: [4, 4, 1], orb: [8, 8, 1] };

// 園の時計（秒）。乗り物・水面・花火の動きを全員でそろえる。6時間でひと回りする
export const LOOP = 21600, clock = ms => (ms / 1000 + 1700) % LOOP;

// 日本時間の日付（1970年からの日数）。順位を日ごとに分けるのに使う
export const jday = ms => Math.floor((ms + 324e5) / 864e5);

// みんなの園の1日：1時間で朝から夜までめぐる。60分なので、毎時0分に朝が始まる。[始まる分, 時刻, 短い呼び名, 文の中での呼び名]
export const DAY = 60, CHAP = [[0, 8, '朝', '朝'], [7.5, 12.5, '昼', '昼'], [22.5, 17.35, '夕', '夕方'], [32.5, 18.25, '宵', '宵'], [40, 20.5, '夜', '夜']];
export const chapter = ms => { const m = ms / 6e4 % DAY; let i = CHAP.length - 1; while (i && CHAP[i][0] > m) i--; const end = i < CHAP.length - 1 ? CHAP[i + 1][0] : DAY; return { i, h: CHAP[i][1], n: CHAP[i][3], from: ms - (m - CHAP[i][0]) * 6e4, left: (end - m) * 6e4, next: CHAP[(i + 1) % CHAP.length][3] }; };
export const WX = ['sun', 'cloud', 'rain'];

// 位置のデータ（12バイト）。先頭は、画面→サーバーでは MOVE、サーバー→画面では人の番号
// [番号 u8, 印 u8, x i16, z i16, y i16（センチ）, 向き u8, 速さ u8（1/20 m/s）, 時刻 u16（ミリ秒の下16ビット）]
export const MOVE = 1, BATCH = 2, SIZE = 12, F_RUN = 1, F_JUMP = 2;
export const BOX = { x0: -240, x1: 240, z0: -236, z1: 268, y0: -6, y1: 200 };
const TAU = Math.PI * 2, lim = (v, a, b) => v < a ? a : v > b ? b : v;
export function pack(v, o, id, m) { v.setUint8(o, id); v.setUint8(o + 1, m.f); v.setInt16(o + 2, Math.round(lim(m.x, BOX.x0, BOX.x1) * 100)); v.setInt16(o + 4, Math.round(lim(m.z, BOX.z0, BOX.z1) * 100)); v.setInt16(o + 6, Math.round(lim(m.y, BOX.y0, BOX.y1) * 100)); v.setUint8(o + 8, Math.round(((m.a % TAU) + TAU) % TAU / TAU * 256) & 255); v.setUint8(o + 9, lim(Math.round(m.s * 20), 0, 255)); v.setUint16(o + 10, m.t & 65535); }
export function unpack(v, o) { return { id: v.getUint8(o), f: v.getUint8(o + 1), x: v.getInt16(o + 2) / 100, z: v.getInt16(o + 4) / 100, y: v.getInt16(o + 6) / 100, a: v.getUint8(o + 8) / 256 * TAU, s: v.getUint8(o + 9) / 20, t: v.getUint16(o + 10) }; }
export const inBox = m => m.x >= BOX.x0 && m.x <= BOX.x1 && m.z >= BOX.z0 && m.z <= BOX.z1 && m.y >= BOX.y0 && m.y <= BOX.y1;

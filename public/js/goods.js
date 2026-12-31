// 園で買える物の一覧：名前、値段（星コイン）、ひとこと。並びの番号は、ほかの人へ送るときと、持ち物の記録に使うので、足すときは後ろへ
import { SLOTS } from './share.js';
import { MASCOT } from './people.js';
import { HANG } from './pop-wear.js';

// 付ける所：頭・目もと・首もと・背中・服・手・肩のぬいぐるみ。写真の枠は身につけない
export const SLOT = ['head', 'face', 'neck', 'back', 'top', 'hand', 'pal', 'frame'], PART = ['頭', '目もと', '首もと', '背中', '服', '手', 'ぬいぐるみ', '写真の枠'];
const PALS = [['ポルト', '船長さんの、片手サイズ'], ['ルミナ', 'しっぽまでふかふか'], ['ピカロ', '灯台の明かりつき'], ['ステラ', '手紙を運ぶ小さな星'], ['クジラの水兵', 'まるくて、軽い'], ['タコの整備士', '足がぜんぶで8本'], ['子犬の料理長', '白い帽子もそのまま'], ['カメの案内人', '甲羅は取り外せない'], ['うさぎの飛行士', '長い耳が目じるし'], ['ふくろうの博士', '夜になると物知り顔'], ['レッサーパンダの楽隊長', 'しましまのしっぽ'], ['くらげの踊り子', '歩くとゆらゆら'], ['やどかりの海賊', '貝の家つき'], ['くまの庭師', '花の香りがしそう'], ['あざらしの番人', 'いちばんの抱き心地'], ['水辺の竜', '角はやわらかい']];
export const GOODS = {
  head: [['otter', '船長のカチューシャ', 12, 'ポルトの丸い耳と、小さな船長帽'], ['fox', '狐の耳カチューシャ', 10, 'ルミナとおそろいの、三日月つき'], ['rabbit', 'うさぎの耳カチューシャ', 10, '片方だけ折れた、長い耳'], ['bear', 'くまの耳カチューシャ', 10, 'ひまわりを1輪そえて'], ['star', '星のアンテナ', 8, '歩くとゆれる。夜は光る'], ['dragon', '竜の角カチューシャ', 14, '金の角と、珊瑚色のひれ'], ['flower', '花かんむり', 9, '花時計の村の、咲きたての色'], ['wizard', '星読みの帽子', 16, '先の折れた、とんがり帽子'], ['pirate', '海賊船長の帽子', 16, '金のふちどりと、白い羽根'], ['sailor', '水兵帽', 10, 'うしろにリボンがたなびく'], ['crown', '天球城のかんむり', 24, '宝石を散らした、金のかんむり'], ['knit', 'ポンポンニット帽', 9, '霧嶺の山小屋の編みもの'], ['halo', '光の輪', 28, '頭の上にうかぶ、星の輪'], ['kitsune', 'きつねのお面', 0, '頭の横に、ちょこんとかける'], ['hachi', 'ねじりはちまき', 0, '屋台の人みたいに、きりっと']],
  face: [['star', '星のサングラス', 8, '昼も、星が見える気がする'], ['heart', 'ハートのサングラス', 8, '景色がすこし桃色になる'], ['round', '金ぶちの丸めがね', 7, '天文台の人みたいに']],
  neck: [['scarf', 'しましまマフラー', 9, '紺と生成りの、長いマフラー'], ['lei', '花のレイ', 8, '海風に似合う、花の首かざり'], ['bow', '大きなリボン', 7, 'まんなかに金の留め具'], ['medal', '縁日名人のメダル', 0, '赤いひもの、金のメダル']],
  back: [['night', '夜空のケープ', 20, '金の星を散らした、紺のケープ'], ['hero', '流星のマント', 18, '走ると、うしろへひるがえる'], ['angel', '天使の羽', 28, 'ふんわり重なる、白い羽根'], ['fairy', '光る妖精の羽', 30, '夜の園で、ほのかに光る'], ['rocket', 'ロケットの背負いかばん', 22, '丸窓つき。飛べはしない'], ['shell', '甲羅のリュック', 18, 'カメの案内人のおすすめ']],
  top: [['tee', '星のロゴTシャツ', 12, '胸に、園のしるしの星'], ['hood', '夜空のパーカー', 16, '小さな星がいっぱい'], ['marine', 'マリンボーダー', 12, '帆影の港の、船乗りの服'], ['circus', 'サーカスのしましま', 14, '曲芸テントの紅白'], ['forest', '森のチェックシャツ', 14, '霧嶺の森の、深い緑'], ['floral', '花がらのシャツ', 14, '花時計の村の花もよう'], ['aurora', 'オーロラの服', 24, '見る向きで色がうつる'], ['space', '銀のスペースウェア', 22, '星船の乗組員みたいに'], ['happi', '祭りのはっぴ', 0, '胸に、丸でかこんだ星のしるし'], ['yukata', 'あさがおの浴衣がら', 0, '白い布に、青いあさがお']],
  hand: [['bStar', '星の風船', 6, 'にこっと笑う、黄色い星'], ['bWhale', 'クジラの風船', 7, '空を泳ぐ、港のクジラ'], ['bHeart', 'ハートの風船', 6, 'つやつやの桃色'], ['wand', '星の魔法のステッキ', 12, '先の星が、夜に光る'], ['light', '光るペンライト', 8, '花火の夜のおともに'], ['pin', 'かざぐるま', 5, '歩くと、くるくる回る'], ['flag', '園の小旗', 4, 'ふって、だれかを呼ぼう'], ['uchiwa', 'お日さまのうちわ', 0, '赤いお日さまと、青い波'], ['yoyo', '水ヨーヨー', 0, '輪ゴムの先で、ぽよんとゆれる'], ['kingyo', '金魚のふくろ', 0, '赤い金魚が1ぴき'], ['chochin', '手持ちちょうちん', 0, '夜になると、赤く光る']],
  pal: PALS.map(([n, d], i) => ['m' + String(i + 1).padStart(2, '0'), n + 'のぬいぐるみ', 12, d]),
  frame: [['sky', '星空の枠', 5, '四すみに、星と三日月'], ['sea', '帆影の港の枠', 5, '波と、かもめと、帆'], ['bloom', '花時計の枠', 5, '花と葉をひとまわり'], ['tent', 'からくり遊園の枠', 5, '紅白の幕と電球'], ['mist', '霧嶺の森の枠', 5, '針葉樹と、降る雪'], ['ticket', '入園券の枠', 6, '切り取り線のある、古い切符']],
};
SLOT.slice(0, 7).forEach((s, i) => { if (GOODS[s].length > SLOTS[i]) throw new Error('品物が多すぎます ' + s); });
export const good = (s, n) => GOODS[SLOT[s]][n - 1]; // 付ける所 s の n 番目（1 から）。[形, 名前, 値段, ひとこと]
export const idOf = (s, n) => s * 100 + n, partOf = id => Math.floor(id / 100), numOf = id => id % 100; // 持ち物の番号
export const goodBy = id => good(partOf(id), numOf(id));
export const ALLG = SLOT.flatMap((s, i) => GOODS[s].map((_, k) => idOf(i, k + 1)));
const G = (...L) => L.flatMap(t => { const [s, ks] = t.split(':'), i = SLOT.indexOf(s); return (ks === '*' ? GOODS[s].map(g => g[0]) : ks.split(',')).map(k => { const n = GOODS[s].findIndex(g => g[0] === k); if (n < 0) throw new Error('品物 ' + t); return idOf(i, n + 1); }); });

// 屋台ゲーム（yatai.js）の景品。店では売らない
export const PRIZES = G('head:kitsune,hachi', 'neck:medal', 'top:happi,yukata', 'hand:uchiwa,yoyo,kingyo,chochin'), isPrize = id => PRIZES.includes(id);
// 屋台で当たる、使う物。おまつり袋に入り、使うとなくなる。[形, 名前, 説明, ボタンの言葉, 使っている秒数]。知らせ yt の k は、ここの番号＋1（share.js の FEST は数）
export const TREATS = [['apple', 'りんごあめ', 'つやつやの、赤いあめ', '食べる', 5], ['cotton', 'わたあめ', 'ふわふわで、口の中でとける', '食べる', 5], ['ramune', 'ラムネ', 'ビー玉が、からんと鳴る', '飲む', 5], ['shabon', 'しゃぼん玉', '虹色の玉を、たくさん飛ばせる', '吹く', 12], ['hanabi', '手持ち花火', '光る火花。持って歩ける', 'つける', 16], ['cracker', 'クラッカー', '紙ふぶきが、ぱんと飛び出す', '鳴らす', 1.9]];
// 店の品物の絵（icons/goods.webp）の並び。景品の絵は icons/prizes.webp（横5・縦3）に、PRIZES、TREATS の順で並ぶ
export const SHEET = ALLG.filter(i => !isPrize(i));

// ============ 服 ============
// 上着に当たる色番号（いちばん広い所から）
const WHERE = {
  m01: [5], m02: [3], m03: [3], m04: [2], m05: [5], m06: [5], m07: [5, 6], m08: [8], m09: [9, 10], m10: [2], m11: [4], m12: [6], m13: [3], m14: [3, 4], m15: [4, 3], m16: [5], p01: [13, 14], p02: [11], p03: [16], p04: [14, 15], p05: [14, 15], p06: [13], p07: [11], p08: [13, 14], p09: [14, 15], p10: [12], p11: [13], p12: [16, 17], p13: [14, 15], p14: [13], p15: [16], p16: [13, 14],
  s01: [11], s02: [10], s03: [13], s04: [13], s05: [12], s06: [12], s07: [10], s08: [13], s09: [13], s10: [13, 14], s11: [14], s12: [13], s13: [11, 12], s14: [9], s15: [13], s16: [11], a01: [11, 12], a02: [16], a03: [13], a04: [14], a05: [16], a06: [13, 14], a07: [12], a08: [14, 12, 13], a09: [13, 15, 16], a10: [17, 18], a11: [15], a12: [12], a13: [12], a14: [13, 14], a15: [13], a16: [13],
};
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; export const rgbL = c => [lin(c >> 16 & 255), lin(c >> 8 & 255), lin(c & 255)];
// 服 k を着せる：姿 F の色の表の写し P の、上着の所を塗りかえる。色と質感と柄は people.js の FS
export function dress(F, k, P) {
  const hum = F.hum, z = hum ? F.kid ? .82 : 1 : 2.1, J = F.J, S = F.S, cy = hum ? (J[1] + (J[10] - J[1]) * .70) / S : HANG[F.id].ny - 40, cx = hum ? 0 : HANG[F.id].x || 0, lo = hum ? J[1] / S - 10 : 30, hi = hum ? J[10] / S + 4 : HANG[F.id].ny + 8;
  const [c, mt, c2, pt, q, c3] = { tee: [0xf7f1e4, 2, 0x2b3a70, 14, [cx, cy, hum ? 11.5 * z : 21, 0], 0], hood: [0x2d3472, 2, 0xf8d366, 13, [15 * z, 3.9 * z, 0, 0], 0], marine: [0xf6f2ea, 2, 0x2f467f, 2, [11 * z, .44, 0, 0], 0], circus: [0xd8453d, 2, 0xfaf1e0, 2, [13 * z, .5, .25, 90], 0], forest: [0x3f7350, 2, 0x1f3a30, 3, [17 * z, .95, 0, 0], 0xf2d98c], floral: [0xf3a9b4, 2, 0xfffaf2, 7, [24 * z, 7.4 * z, 0, 0], 0x7fae7a], aurora: [0x57d6c4, 12, 0xb48cf2, 1, [lo, hi, 0, 0], 0], space: [0xc3cad6, 16, 0, 5, [15 * z, 0, 0, 0], 0], happi: [0xc9302b, 2, 0xfbf0d8, 14, [cx, cy, hum ? 11.5 * z : 21, 0], 0], yukata: [0xf7f5fc, 2, 0x4f62d2, 7, [25 * z, 8 * z, 0, 0], 0x9a7fe0] }[k];
  for (const i of WHERE[F.id] || []) { const o = i * 16; P.set(rgbL(c), o); P[o + 3] = mt; P.set(rgbL(c2), o + 4); P[o + 7] = pt; P.set(q, o + 8); P.set(rgbL(c3), o + 12); }
}

// ============ お店 ============ 名前、エリア、売っている物、レジの前（買い物を始める所。w-*.js が建てるときに at を入れる）
export const SHOPS = {
  gate: { n: 'みやげ処 ポルト', a: 'ステラポルト駅', L: G('head:otter,star,sailor', 'top:tee', 'hand:flag,bStar', 'pal:m01,m02,m04') },
  star: { n: '星屑商会', a: 'グランド・ガレリア', L: G('head:otter,fox,rabbit,bear,star', 'neck:scarf', 'top:tee,hood', 'hand:flag', 'pal:m01,m02,m03,m04') },
  toy: { n: 'おもちゃの軌道', a: 'グランド・ガレリア', L: G('hand:bStar,bWhale,bHeart,pin', 'pal:*') },
  photo: { n: '写真館 アケルナル', a: 'グランド・ガレリア', L: G('frame:*', 'face:round') },
  cloth: { n: '糸と布 ベガ', a: 'グランド・ガレリア', L: G('top:*', 'neck:*') },
  lamp: { n: '硝子と灯り', a: 'グランド・ガレリア', L: G('face:*', 'hand:wand,light', 'head:halo,star', 'back:fairy') },
  cape: { n: '旅じたく カペラ', a: 'グランド・ガレリア', L: G('back:*', 'neck:scarf') },
  hat: { n: '帽子屋 アルビレオ', a: 'グランド・ガレリア', L: G('head:*') },
  port: { n: '船具 錨堂', a: '帆影の港', L: G('head:pirate,sailor', 'top:marine', 'back:shell', 'hand:bWhale', 'pal:m03,m05,m13', 'frame:sea') },
  lodge: { n: '霧嶺ロッジの売店', a: '霧嶺の森', L: G('head:knit,bear,dragon', 'neck:scarf', 'top:forest', 'pal:m14,m15,m16', 'frame:mist') },
  orbit: { n: '宇宙用品 アポジ', a: '宙の工房', L: G('head:star', 'back:rocket', 'top:space,aurora', 'hand:light', 'pal:m09,m10', 'frame:sky') },
  bloom: { n: '花屋 つぼみ', a: '花時計の村', L: G('head:flower,rabbit', 'neck:lei', 'top:floral', 'hand:pin', 'back:fairy', 'pal:m14', 'frame:bloom') },
  tent: { n: '曲芸団の衣装べや', a: 'からくり遊園', L: G('head:star', 'face:star,heart', 'neck:bow', 'back:hero', 'top:circus', 'hand:bStar,bHeart', 'pal:m06,m11,m12', 'frame:tent') },
  castle: { n: '王室御用達 スピカ', a: '天球城', L: G('head:crown,wizard,halo', 'back:night,angel,hero', 'neck:bow', 'hand:wand', 'frame:ticket,sky') },
};
for (const id of ALLG) if (!isPrize(id) && !Object.values(SHOPS).some(s => s.L.includes(id))) throw new Error('どこにも売っていない ' + id);
export const soldAt = id => Object.keys(SHOPS).filter(k => SHOPS[k].L.includes(id));
if (Object.keys(MASCOT).length !== PALS.length) throw new Error('ぬいぐるみの数');

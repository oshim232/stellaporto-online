// ひらがな表示：画面と看板の漢字を、ひらがなに読みかえる。人が付けた名前は変えない
import { WORDS, UNIT } from './hira-words.js';
const KAN = /[一-龠々]/, HI = /[ぁ-ん]/, D = new Map(), names = new Set(), subs = []; let MAX = 1, memo = new Map(), on = false;
for (const q of WORDS.split(/\s+/)) if (q) { const i = q.indexOf(':'); D.set(q.slice(0, i), q.slice(i + 1).replace(/␣/g, ' ')); MAX = Math.max(MAX, i); }
// 数と助数詞。小さい「っ」で読みが変わるものを書き分ける
const num = (d, u) => { const e = d.slice(-1), f = (a, b) => d + (a.includes(e) ? b : UNIT[u]); return u === '人' && d === '1' ? 'ひとり' : u === '人' && d === '2' ? 'ふたり' : u === '分' ? f('134680', 'ぷん') : u === '本' ? e === '3' ? d + 'ぼん' : f('1680', 'ぽん') : u === '軒' ? f('3', 'げん') : u === '敗' ? f('134680', 'ぱい') : d + UNIT[u]; };
// 名詞のすぐあとの助詞。ここまでを1つづきにして、次の言葉とのあいだを空ける
const JO = /^(には|にも|とは|との|とも|では|でも|から[のはも]?|まで[のはも]?|より|へは|への|が(?![りるっらろれ])|は|へ(?![はの])|に(?![はも])|の|と(?![うはのも])|も(?![のらっ])|で(?![きすしもは]))(?=[ぁ-ん])/;
function run(s) {
  let o = '', i = 0; const gap = () => { if (o && HI.test(o.slice(-1))) o += ' '; };
  while (i < s.length) {
    const c = s[i], b = s[i - 1] || '';
    if (c >= '0' && c <= '9') { let j = i; while (j < s.length && /[0-9,.]/.test(s[j])) j++; const d = s.slice(i, j), u = [2, 1].map(k => s.substr(j, k)).find(w => UNIT[w] && !(w === '分' && s[j + 1] === 'け')); if (HI.test(b)) gap(); o += u ? num(d, u) : d; i = j + (u ? u.length : 0); if (u) i = tail(i); continue; }
    let w = ''; for (let n = Math.min(MAX, s.length - i); n > 0; n--) { const q = s.substr(i, n); if (D.has(q)) { w = q; break; } }
    if (w) {
      const r = D.get(w), z = s[i + w.length] || ''; if (!KAN.test(b)) { if ((b === 'お' || b === 'ご') && KAN.test(c)) { const p = o.slice(0, -1); if (HI.test(p.slice(-1))) o = p + ' ' + b; } else gap(); }
      o += KAN.test(z) ? r : r.trimEnd(); i += w.length; if (KAN.test(w.slice(-1))) i = tail(i); continue;
    }
    if (c >= 'ァ' && c <= 'ヶ' && HI.test(b)) gap(); o += c; i++; if (c === 'を' && HI.test(s[i] || '')) o += ' ';
  }
  function tail(i) { const m = JO.exec(s.slice(i, i + 4)); if (!m) return i; o += m[0] + ' '; return i + m[0].length; }
  return o.replace(/ {2,}/g, ' ');
}
export function yomi(s) {
  if (!KAN.test(s)) return s; let r = memo.get(s); if (r !== undefined) return r; const hit = [...names].filter(n => s.includes(n));
  if (!hit.length) r = run(s); else { hit.sort((a, b) => b.length - a.length); r = s.split(new RegExp(`(${hit.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`)).map((p, i) => i & 1 ? p : run(p)).join(''); }
  if (memo.size > 3000) memo.clear(); memo.set(s, r); return r;
}
// 人の名前を覚えて、読みかえない。届いた知らせの中の n を拾う
export const keep = n => { if (typeof n === 'string' && KAN.test(n) && !names.has(n)) { names.add(n); memo.clear(); if (on) sweep(document.body); } };
export const scan = o => { if (o && typeof o === 'object') for (const k in o) { const v = o[k]; if (k === 'n') keep(v); if (Array.isArray(v) && (k === 'm' || k === 'l') && v.length < 99) for (const q of v) { if (Array.isArray(q)) q.forEach(x => keep(x)); } if (typeof v === 'object') scan(v); } };

// 画面の文字。元の文を控えておき、切ったら戻す
const src = new WeakMap(), SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'NOSCRIPT']);
const sew = n => { const p = n.previousSibling, q = p && p.nodeName === 'WBR' && p.previousSibling; return q && q.nodeType === 3 && /[ぁ-ん]$/.test(q.data) && /^[^\s、。！？）」・…]/.test(n.data) ? ' ' : ''; }; // 折り返してよい所は、言葉の切れ目なので空ける
function word(n) {
  const v = n.data, m = src.get(n); if (m && m.r === v) { if (on) return; n.data = m.o; src.delete(n); return; } if (!on || !v || (n.parentNode && SKIP.has(n.parentNode.nodeName))) return;
  const r = sew(n) + yomi(v); if (r === v) { src.delete(n); return; } src.set(n, { o: v, r }); n.data = r;
}
function sweep(e) { if (!e) return; if (e.nodeType === 3) return word(e); if (e.nodeType !== 1 || SKIP.has(e.nodeName)) return; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) L.push(w.currentNode); L.forEach(word); }
let eye = null, laid = false;
// 看板や掲示板は Canvas に描くので、描く命令の側で読みかえる
function canvas() {
  if (laid) return; laid = true; const P = CanvasRenderingContext2D.prototype; for (const k of ['fillText', 'strokeText', 'measureText']) { const f = P[k]; P[k] = function (t, ...a) { return f.call(this, on ? yomi(String(t)) : t, ...a); }; }
  const F = document.fonts; if (F && F.load) { const f = F.load.bind(F); F.load = (a, t) => f(a, on && t ? t + yomi(t) + 'あいうえおっゃゅょ' : t); }
}
export const hira = {
  get on() { return on; }, onChange(f) { subs.push(f); },
  set(v, quiet) {
    on = !!v; try { localStorage.setItem('stella.hira', JSON.stringify(on)); } catch (_) { } document.documentElement.classList.toggle('hira', on); if (on) canvas(); if (!document.body) return; sweep(document.body);
    if (on && !eye) { eye = new MutationObserver(L => { for (const m of L) if (m.type === 'characterData') word(m.target); else for (const n of m.addedNodes) sweep(n); eye.takeRecords(); }); eye.observe(document.body, { subtree: true, childList: true, characterData: true }); } else if (!on && eye) { eye.disconnect(); eye = null; }
    if (!quiet) for (const f of subs) f(on);
  },
};
if (typeof document !== 'undefined') { let v = false; try { v = JSON.parse(localStorage.getItem('stella.hira')) === true; } catch (_) { } if (new URLSearchParams(location.search).get('hira') === '1') v = true; if (v) hira.set(true, 1); }

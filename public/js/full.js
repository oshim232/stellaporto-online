// 全画面の切り替え。押した操作の中でしか始められないので、「歩きはじめる」と右上のボタンから呼ぶ。
// iPhone の Safari のように切り替えの機能がない所では、ボタンから別の開き方を案内する
const D = document, E = D.documentElement, UA = navigator.userAgent;
const now = () => D.fullscreenElement || D.webkitFullscreenElement || null;
export const isFull = () => !!now();
export const can = () => !!(D.fullscreenEnabled || D.webkitFullscreenEnabled) && !!(E.requestFullscreen || E.webkitRequestFullscreen);
// ホーム画面のアイコンから開いていて、もう枠が出ていない
export const alone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const settle = (p, ms) => Promise.race([Promise.resolve(p).catch(() => { }), new Promise(r => setTimeout(r, ms))]);
// 切り替わったら true。すぐ戻されてしまう端末もあるので、少し待ってから確かめる
export async function enter() { if (now()) return true; if (!can()) return false; try { const f = E.requestFullscreen || E.webkitRequestFullscreen; await settle(f.call(E, { navigationUI: 'hide' }), 1500); } catch (_) { return false; } await new Promise(r => setTimeout(r, 450)); return !!now(); }
export async function exit() { const f = D.exitFullscreen || D.webkitExitFullscreen; if (now() && f) try { await settle(f.call(D), 1000); } catch (_) { } }
export function onChange(fn) { for (const n of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(n, fn); }

// 切り替えられない端末への案内
export function guide(box) {
  const el = (t, x) => { const e = D.createElement(t); if (x) e.textContent = x; return e; }, ios = /iPhone|iPod/.test(UA), PAGE = location.origin + location.pathname, copy = el('button', 'このページのリンクをコピー'); box.textContent = ''; copy.className = 'copy';
  copy.onclick = async () => { try { await navigator.clipboard.writeText(PAGE); copy.textContent = 'コピーしました'; } catch (_) { copy.textContent = 'コピーできませんでした'; } setTimeout(() => { copy.textContent = 'このページのリンクをコピー'; }, 2600); };
  if (ios) { const o = el('ol'); for (const t of ['Safari の共有ボタンを押す', '「ホーム画面に追加」を選ぶ', 'ホーム画面にできたアイコンから開く']) o.append(el('li', t)); box.append(el('p', 'iPhone では、ページから全画面に切り替えられません。ホーム画面に追加して開くと、ブラウザーの枠が消えて、縦でも横でも広く見られます。'), o); if (!/Safari/.test(UA) || /CriOS|FxiOS|Line/i.test(UA)) box.append(el('p', 'いまのアプリでは追加できないことがあります。リンクをコピーして、Safari で開いてください。'), copy); }
  else box.append(el('p', 'このブラウザーでは、全画面に切り替えられません。Chrome や Safari で開くと切り替えられることがあります。'), copy);
}

// 入口。/ws/ への接続だけをここで受け、入る園を決めてつなぐ。画面のファイルは Cloudflare がそのまま配る
import { okPark, PUBLIC, VER } from '../public/js/share.js';
export { Park } from './park.js';

// つなげない理由を番号で伝えて閉じる（ブラウザーには、つながる前の失敗の理由が見えないため）
function refuse(code, why) { const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.close(code, why); return new Response(null, { status: 101, webSocket: a }); }

// 同じ回線からの接続を数えるための印。元の番号は残さず、日ごとに変わる短い符号にする
async function mark(req) {
  const s = (req.headers.get('CF-Connecting-IP') || '') + '|' + Math.floor(Date.now() / 864e5), h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...h.slice(0, 6)].map(v => v.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), want = u.pathname.startsWith('/ws/') ? u.pathname.slice(4) : null;
    if (want === null) return new Response('ページが見つかりません', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket でつないでください', { status: 426, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    // ほかのサイトに置かれたページからは使わせない
    let from = ''; try { from = new URL(req.headers.get('Origin') || '').host; } catch { } if (from !== u.host) return new Response(null, { status: 403 });
    if (u.searchParams.get('v') !== String(VER)) return refuse(4010, 'version');
    if (want !== 'auto' && !okPark(want)) return refuse(4004, 'park');
    let many = false; const who = await mark(req), list = want === 'auto' ? Array.from({ length: PUBLIC }, (_, i) => 'v' + (i + 1)) : [want];
    try {
      for (const name of list) {
        const r = new Request('https://park/' + name + '?s=' + (u.searchParams.get('s') || ''), req); r.headers.set('x-visitor', who);
        const a = await env.PARK.get(env.PARK.idFromName(name), { locationHint: 'apac' }).fetch(r); if (a.status === 101) return a; if (a.status === 429) many = true; // 満員か、同じ回線の人が多いときは、次の園へ
      }
    } catch (e) { console.error('park', e); return refuse(4011, 'busy'); }
    return many ? refuse(4008, 'too many') : refuse(4009, 'full');
  },
};

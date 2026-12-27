// WebGL2 の薄いラッパー
export let gl = null; let evao = null;
export const caps = {};
export function initGL(canvas) {
  evao = null;
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl || gl.isContextLost()) return gl = null;
  const e = n => gl.getExtension(n);
  caps.f = e('EXT_color_buffer_float'); caps.hf = e('EXT_color_buffer_half_float'); caps.fl = e('OES_texture_float_linear');
  caps.aniso = e('EXT_texture_filter_anisotropic'); caps.par = e('KHR_parallel_shader_compile'); caps.multi = e('WEBGL_multi_draw');
  caps.maxAniso = caps.aniso ? gl.getParameter(caps.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  const d = e('WEBGL_debug_renderer_info'); caps.name = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '';
  caps.hdr = !!(caps.f || caps.hf);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  return gl;
}

// GPU にたまった仕事が終わるまで待つ。命令をためこむと携帯ではメモリーがあふれて落ちるため、読み込み中はこまめに呼ぶ
let noFence = 0;
export async function drain(ms = 4000) {
  const lost = () => { if (!gl || gl.isContextLost()) throw new Error('描画機能が止まりました'); }; lost(); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const t0 = performance.now(), nap = t => new Promise(r => setTimeout(r, t)); if (noFence > 2) { await nap(12); return lost(); }
  for (let k = 0; s; k++) { await nap(k < 4 ? 0 : 4); if (!gl) break; if (gl.clientWaitSync(s, 0, 0) !== gl.TIMEOUT_EXPIRED) break; if (performance.now() - t0 > ms) { noFence++; break; } } if (s && gl) gl.deleteSync(s); lost();
}
// シェーダーのコンパイルがすべて終わるまで待つ。終わる前に使うと描画担当が固まり、ブラウザーに止められることがある
const queue = new Set();
export async function compiled(tick) { for (const t0 = performance.now(); performance.now() - t0 < 120000;) { for (const p of queue) if (p.done()) queue.delete(p); if (!queue.size) return; await tick(); } }
// 描画機能を手放す（やり直しや、ページを離れるときにメモリーをすぐ返す）
export function dropGL() { if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x && !gl.isContextLost()) x.loseContext(); } gl = null; evao = null; queue.clear(); }

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler3D;
precision highp sampler2DShadow;precision highp sampler2DArrayShadow;precision highp usampler2D;
`;
export const FSQ = `out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

// シェーダーは先にまとめてコンパイルを始め、使う直前にリンク結果を確かめる
export class Prog {
  constructor(name, vs, fs, defs = {}) {
    this.name = name; const D = Object.entries(defs).map(([k, v]) => `#define ${k} ${v}\n`).join('');
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, HEAD + D + s); gl.compileShader(o); return o; };
    this.vs = mk(gl.VERTEX_SHADER, vs || FSQ); this.fs = mk(gl.FRAGMENT_SHADER, fs);
    this.p = gl.createProgram(); gl.attachShader(this.p, this.vs); gl.attachShader(this.p, this.fs); gl.linkProgram(this.p);
    this.ok = false; this.u = {}; this.units = {}; this.nu = 0; queue.add(this);
  }
  done() { return this.ok || !caps.par || gl.getProgramParameter(this.p, caps.par.COMPLETION_STATUS_KHR); }
  check() {
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(this.vs), gl.getShaderInfoLog(this.fs), gl.getProgramInfoLog(this.p)].join('\n');
      const src = gl.getShaderSource(this.fs).split('\n'), m = /ERROR: \d+:(\d+)/.exec(log);
      const ctx = m ? src.slice(Math.max(0, m[1] - 3), +m[1] + 2).join('\n') : '';
      throw new Error('shader ' + this.name + ': ' + log.slice(0, 900) + '\n' + ctx);
    }
    const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS); gl.useProgram(this.p);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(this.p, i); if (!a) continue; const nm = a.name.replace('[0]', ''), l = gl.getUniformLocation(this.p, a.name); if (!l) continue;
      this.u[nm] = l;
      if ([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW, gl.UNSIGNED_INT_SAMPLER_2D].includes(a.type)) {
        const arr = []; for (let k = 0; k < a.size; k++) arr.push(this.nu++); this.units[nm] = arr[0]; gl.uniform1iv(l, arr);
      }
    }
    const b = gl.getUniformBlockIndex(this.p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(this.p, b, 0);
    const c = gl.getUniformBlockIndex(this.p, 'Mats'); if (c !== gl.INVALID_INDEX) gl.uniformBlockBinding(this.p, c, 1);
    this.ok = true;
  }
  use() { if (!this.ok) this.check(); gl.useProgram(this.p); return this; }
  tex(n, t, k = 0) { const u = this.units[n]; if (u === undefined || !t) return this; gl.activeTexture(gl.TEXTURE0 + u + k); gl.bindTexture(t.target, t.t); gl.bindSampler(u + k, t.sampler || null); return this; }
  f(n, ...v) { const l = this.u[n]; if (l) gl['uniform' + v.length + 'f'](l, ...v); return this; }
  i(n, v) { const l = this.u[n]; if (l) gl.uniform1i(l, v); return this; }
  i2(n, a, b) { const l = this.u[n]; if (l) gl.uniform2i(l, a, b); return this; }
  v4(n, a) { const l = this.u[n]; if (l) gl.uniform4fv(l, a); return this; }
  v3(n, a) { const l = this.u[n]; if (l) gl.uniform3fv(l, a); return this; }
  m(n, a) { const l = this.u[n]; if (l) gl.uniformMatrix4fv(l, false, a); return this; }
}

const FMT = () => ({
  rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], rgb10: [gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
  r11: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], rg8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT],
  d24: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], d16: [gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT], rgba8ui: [gl.RGBA8UI, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE],
});
// opts: w,h,d(配列/3D), fmt, kind('2d'|'arr'|'3d'), mips, linear, repeat, data, cmp, aniso
export function tex(o) {
  const [ifmt, fmt, type] = FMT()[o.fmt || 'rgba8'], kind = o.kind || '2d', target = { '2d': gl.TEXTURE_2D, arr: gl.TEXTURE_2D_ARRAY, '3d': gl.TEXTURE_3D }[kind];
  const t = gl.createTexture(), lin = o.linear !== false && !/32f|ui|^d/.test(o.fmt || '') || o.cmp;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(target, t);
  const lv = o.mips ? (o.mips === true ? Math.floor(Math.log2(Math.max(o.w, o.h))) + 1 : o.mips) : 1;
  if (kind === '2d') gl.texStorage2D(target, lv, ifmt, o.w, o.h); else gl.texStorage3D(target, lv, ifmt, o.w, o.h, o.d);
  if (o.data) kind === '2d' ? gl.texSubImage2D(target, 0, 0, 0, o.w, o.h, fmt, type, o.data) : gl.texSubImage3D(target, 0, 0, 0, 0, o.w, o.h, o.d, fmt, type, o.data);
  const p = (k, v) => gl.texParameteri(target, k, v);
  p(gl.TEXTURE_MIN_FILTER, lin ? (o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR) : gl.NEAREST); p(gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
  const w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; p(gl.TEXTURE_WRAP_S, w); p(gl.TEXTURE_WRAP_T, o.repeat === 'x' ? gl.CLAMP_TO_EDGE : w); if (kind === '3d') p(gl.TEXTURE_WRAP_R, w);
  if (o.cmp) { p(gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); p(gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  if (o.aniso && caps.aniso) gl.texParameterf(target, caps.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, caps.maxAniso));
  return { t, target, w: o.w, h: o.h, d: o.d || 1, lv, fmt, type, kind, ifmt };
}
export const mipmap = t => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(t.target, t.t); gl.generateMipmap(t.target); };
export const freeTex = t => t && gl.deleteTexture(t.t);
// 描画先。col: [{t,layer?,level?}|tex...], depth: 同上
export function fbo(col, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  const at = (a, x) => { const t = x.t && x.t.target ? x.t : x, lv = x.level || 0; t.kind === '2d' ? gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, t.t, lv) : gl.framebufferTextureLayer(gl.FRAMEBUFFER, a, t.t, lv, x.layer || 0); return t; };
  let w = 0, h = 0; const db = [];
  col.forEach((c, i) => { const t = at(gl.COLOR_ATTACHMENT0 + i, c), l = c.level || 0; w = Math.max(1, t.w >> l); h = Math.max(1, t.h >> l); db.push(gl.COLOR_ATTACHMENT0 + i); });
  if (depth) { const t = at(gl.DEPTH_ATTACHMENT, depth); if (!w) { w = t.w; h = t.h; } }
  if (db.length) gl.drawBuffers(db); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  return { f, w, h, free() { gl.deleteFramebuffer(f); } };
}
export const bindF = (F, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, F ? F.w : w, F ? F.h : h); };
export const tri = () => { if (!evao) evao = gl.createVertexArray(); gl.bindVertexArray(evao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
export function sampler(o = {}) {
  const s = gl.createSampler(), l = o.linear === false ? gl.NEAREST : gl.LINEAR;
  gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : l); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, l);
  gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return s;
}

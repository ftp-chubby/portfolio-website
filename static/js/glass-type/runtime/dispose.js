// Glass type: a runtime helper the template imports. FIXED. (JS port of runtime/dispose.ts)
export const DPR_CAP = 2;
export function capDpr(cap = DPR_CAP) {
  return Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, Math.min(cap, DPR_CAP));
}

export function watchContextLoss(canvas, onLost) {
  const lost = () => onLost();
  canvas.addEventListener('webglcontextlost', lost);
  return () => canvas.removeEventListener('webglcontextlost', lost);
}

export function disposeGl(gl, objects = {}) {
  if (!gl) return;
  for (const p of objects.programs ?? []) if (p) gl.deleteProgram(p);
  for (const s of objects.shaders ?? []) if (s) gl.deleteShader(s);
  for (const b of objects.buffers ?? []) if (b) gl.deleteBuffer(b);
  for (const t of objects.textures ?? []) if (t) gl.deleteTexture(t);
  for (const f of objects.framebuffers ?? []) if (f) gl.deleteFramebuffer(f);
  for (const r of objects.renderbuffers ?? []) if (r) gl.deleteRenderbuffer(r);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}

// Tekutá chromová kapka s holo odleskem: tečka za jménem.
// Raymarchované metaballs (hlavní koule + dvě kapky, které kolem ní obíhají a slévají se s ní),
// odraz studiového prostředí a duhový film na okrajích jako u holografické fólie.
// Výkon: pauza mimo obrazovku a ve skryté záložce, při reduced motion jen jeden snímek,
// pixel ratio max 1.5, při ztrátě kontextu se smyčka zastaví, destroy() uvolní GL.

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uMouse;   // xy: ukazatel ve scéně, z: síla (0 = žádný)

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float map(vec3 p) {
  float t = uTime;
  float wob = 0.045 * sin(2.6 * p.x + t * 1.3) * sin(2.9 * p.y - t * 1.05)
            + 0.03 * sin(3.3 * p.z + 2.1 * p.y + t * 0.8);
  float d = length(p) - 1.0 + wob;
  vec3 c1 = vec3(1.2 * cos(t * 0.55), 0.8 * sin(t * 0.73), 0.45 * sin(t * 0.41));
  vec3 c2 = vec3(-1.08 * cos(t * 0.42 + 1.7), -0.86 * sin(t * 0.61 + 2.3), 0.5 * cos(t * 0.67));
  d = smin(d, length(p - c1) - 0.26, 0.42);
  d = smin(d, length(p - c2) - 0.19, 0.40);
  vec3 cm = vec3(uMouse.xy * 1.7, 0.55);
  d = smin(d, length(p - cm) - 0.3 * uMouse.z, 0.5);
  return d;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)));
}

// studio: tmavý základ, ostrý světlý horizont, softbox, svislý pruh a barevné kontry
vec3 env(vec3 r) {
  float y = r.y;
  vec3 col = vec3(0.02, 0.02, 0.032);
  col += vec3(0.62, 0.65, 0.78) * smoothstep(-0.05, 0.85, y) * 0.95;
  col += vec3(1.0) * exp(-pow((y - 0.05) * 12.0, 2.0)) * 1.4;
  col *= mix(0.16, 1.0, smoothstep(-0.12, 0.02, y));
  col += vec3(0.3, 0.31, 0.38) * smoothstep(-0.25, -1.0, y) * 0.9;
  col += vec3(1.5) * smoothstep(0.72, 0.93, dot(r, normalize(vec3(-0.5, 0.8, 0.35))));
  col += vec3(0.8) * smoothstep(0.8, 0.97, dot(r, normalize(vec3(0.6, 0.45, 0.6))));
  float strip = exp(-pow((atan(r.x, r.z) - 1.15) * 6.0, 2.0)) * smoothstep(-0.2, 0.5, y);
  col += vec3(0.9, 0.95, 1.0) * strip * 1.1;
  col += vec3(0.45, 0.4, 1.0) * pow(max(0.0, dot(r, normalize(vec3(-1.0, 0.15, -0.3)))), 5.0) * 1.6;
  col += vec3(1.0, 0.45, 0.78) * pow(max(0.0, dot(r, normalize(vec3(1.0, -0.2, -0.4)))), 5.0) * 1.3;
  return col;
}

vec3 film(float x) {
  return 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
}

vec3 shade(vec3 p, vec3 rd) {
  vec3 n = calcNormal(p);
  vec3 r = reflect(rd, n);
  float a = uTime * 0.12;
  r.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * r.xz;
  float fr = pow(1.0 - max(dot(n, -rd), 0.0), 2.6);
  vec3 base = env(r);
  vec3 f = film(fr * 1.15 + n.y * 0.22 + uTime * 0.03);
  vec3 col = base * mix(vec3(0.93, 0.94, 0.98), f * 1.3, 0.18 + 0.6 * fr);
  col += f * fr * 0.3;
  col = col / (1.0 + col * 0.3);
  return col;
}

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  uv.x *= uRes.x / uRes.y;
  vec3 ro = vec3(0.0, 0.0, 4.2);
  vec3 rd = normalize(vec3(uv * 0.62, -1.0));
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 2.5 * 2.5;
  float h = b * b - c;
  if (h <= 0.0) { gl_FragColor = vec4(0.0); return; }
  float t = max(-b - sqrt(h), 0.0);
  float tMax = -b + sqrt(h);
  float md = 1e3;
  float tm = t;
  bool hit = false;
  for (int i = 0; i < 64; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);
    if (d < md) { md = d; tm = t; }
    if (d < 0.0015) { hit = true; break; }
    t += d * 0.92;
    if (t > tMax) break;
  }
  float px = 2.0 * 4.2 * 0.62 / uRes.y * 1.2; // přibližná velikost pixelu na povrchu
  if (hit) {
    gl_FragColor = vec4(shade(ro + rd * t, rd), 1.0);
  } else if (md < px) {
    float a = 1.0 - md / px;
    gl_FragColor = vec4(shade(ro + rd * tm, rd) * a, a);
  } else {
    gl_FragColor = vec4(0.0);
  }
}`;

const DPR_CAP = 1.5;
const capDpr = () => Math.min(window.devicePixelRatio || 1, DPR_CAP);
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class ChromeDrop {
  constructor(canvas) {
    this.ok = false;
    this.canvas = canvas;
    this.running = false;
    this.raf = 0;
    this.t0 = performance.now();
    this.elapsed = 0;
    this.mouse = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 };
    this.last = 0;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    this.gl = gl;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[chrome-drop]', gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    this.vs = compile(gl.VERTEX_SHADER, VERT);
    this.fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!this.vs || !this.fs) return;
    const p = gl.createProgram();
    gl.attachShader(p, this.vs);
    gl.attachShader(p, this.fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
    this.prog = p;
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.u = {};
    for (const n of ['uRes', 'uTime', 'uMouse']) this.u[n] = gl.getUniformLocation(p, n);
    this.onLost = (e) => { e.preventDefault(); this.stop(); this.lost = true; this.canvas.dispatchEvent(new CustomEvent('chromelost', { bubbles: true })); };
    canvas.addEventListener('webglcontextlost', this.onLost);
    this.ok = true;
    this.resize();
  }

  resize() {
    if (!this.ok) return;
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = capDpr();
    const w = Math.round(r.width * dpr);
    const h = Math.round(r.height * dpr);
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w;
    this.canvas.height = h;
    if (!this.running) this.renderStill();
  }

  // ukazatel v souřadnicích stránky; null = pryč
  setPointer(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    if (clientX == null || !r.width) { this.mouse.tz = 0; return; }
    const nx = ((clientX - r.left) / r.width) * 2 - 1;
    const ny = -(((clientY - r.top) / r.height) * 2 - 1);
    const dist = Math.hypot(nx, ny);
    this.mouse.tx = Math.max(-1, Math.min(1, nx));
    this.mouse.ty = Math.max(-1, Math.min(1, ny));
    this.mouse.tz = dist < 1.6 ? 1 : 0;
  }

  draw(time) {
    const gl = this.gl;
    if (!gl || this.lost || !this.prog || !this.canvas.width) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const loc = gl.getAttribLocation(this.prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(this.u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.u.uTime, time);
    gl.uniform3f(this.u.uMouse, this.mouse.x, this.mouse.y, this.mouse.z);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  renderStill() { this.draw(this.elapsed / 1000 || 2.2); }

  start() {
    if (this.running || !this.ok || this.lost) return;
    this.running = true;
    this.t0 = performance.now() - this.elapsed;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    if (this.running) this.elapsed = performance.now() - this.t0;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  loop = () => {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min(Math.max((now - this.last) / 1000, 1 / 240), 0.1);
    this.last = now;
    const m = this.mouse;
    const k = 1 - Math.exp(-dt * 5);
    m.x += (m.tx - m.x) * k;
    m.y += (m.ty - m.y) * k;
    m.z += (m.tz - m.z) * (1 - Math.exp(-dt / (m.tz > m.z ? 0.25 : 0.6)));
    this.draw((now - this.t0) / 1000);
    this.raf = requestAnimationFrame(this.loop);
  };

  destroy() {
    this.stop();
    const gl = this.gl;
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    if (gl) {
      if (this.prog) gl.deleteProgram(this.prog);
      if (this.vs) gl.deleteShader(this.vs);
      if (this.fs) gl.deleteShader(this.fs);
      if (this.buf) gl.deleteBuffer(this.buf);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    this.gl = null;
    this.ok = false;
  }
}

// Připojí kapku k <canvas>, hlídá viditelnost, záložku, reduced motion a velikost.
export function mountChromeDrop(canvas, { onReady } = {}) {
  const drop = new ChromeDrop(canvas);
  if (!drop.ok) return null;
  onReady?.(drop);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let onScreen = false;
  let hidden = document.hidden;
  const sync = () => {
    if (onScreen && !hidden && !motion.matches) drop.start();
    else { drop.stop(); drop.renderStill(); }
  };
  const io = new IntersectionObserver((entries) => { onScreen = entries.some((e) => e.isIntersecting); sync(); }, { threshold: 0.05 });
  io.observe(canvas);
  const onVis = () => { hidden = document.hidden; sync(); };
  document.addEventListener('visibilitychange', onVis);
  motion.addEventListener('change', sync);
  const onMove = (e) => { if (e.pointerType === 'mouse') drop.setPointer(e.clientX, e.clientY); };
  const onLeave = () => drop.setPointer(null);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  let timer = 0;
  const onResize = () => { clearTimeout(timer); timer = setTimeout(() => drop.resize(), 120); };
  window.addEventListener('resize', onResize);
  if (prefersReducedMotion()) drop.renderStill();
  return {
    drop,
    destroy() {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      motion.removeEventListener('change', sync);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', onResize);
      clearTimeout(timer);
      drop.destroy();
    },
  };
}

var e=()=>Math.min(window.devicePixelRatio||1,1.5),t=()=>window.matchMedia(`(prefers-reduced-motion: reduce)`).matches,n=class{constructor(e){this.ok=!1,this.canvas=e,this.running=!1,this.raf=0,this.t0=performance.now(),this.elapsed=0,this.mouse={x:0,y:0,z:0,tx:0,ty:0,tz:0},this.last=0;let t=e.getContext(`webgl`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,powerPreference:`low-power`});if(!t)return;this.gl=t;let n=(e,n)=>{let r=t.createShader(e);return t.shaderSource(r,n),t.compileShader(r),t.getShaderParameter(r,t.COMPILE_STATUS)?r:(console.warn(`[chrome-drop]`,t.getShaderInfoLog(r)),null)};if(this.vs=n(t.VERTEX_SHADER,`
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`),this.fs=n(t.FRAGMENT_SHADER,`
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
}`),!this.vs||!this.fs)return;let r=t.createProgram();if(t.attachShader(r,this.vs),t.attachShader(r,this.fs),t.linkProgram(r),t.getProgramParameter(r,t.LINK_STATUS)){this.prog=r,this.buf=t.createBuffer(),t.bindBuffer(t.ARRAY_BUFFER,this.buf),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW),this.u={};for(let e of[`uRes`,`uTime`,`uMouse`])this.u[e]=t.getUniformLocation(r,e);this.onLost=e=>{e.preventDefault(),this.stop(),this.lost=!0,this.canvas.dispatchEvent(new CustomEvent(`chromelost`,{bubbles:!0}))},e.addEventListener(`webglcontextlost`,this.onLost),this.ok=!0,this.resize()}}resize(){if(!this.ok)return;let t=this.canvas.getBoundingClientRect();if(!t.width||!t.height)return;let n=e(),r=Math.round(t.width*n),i=Math.round(t.height*n);(r!==this.canvas.width||i!==this.canvas.height)&&(this.canvas.width=r,this.canvas.height=i,this.running||this.renderStill())}setPointer(e,t){let n=this.canvas.getBoundingClientRect();if(e==null||!n.width){this.mouse.tz=0;return}let r=(e-n.left)/n.width*2-1,i=-((t-n.top)/n.height*2-1),a=Math.hypot(r,i);this.mouse.tx=Math.max(-1,Math.min(1,r)),this.mouse.ty=Math.max(-1,Math.min(1,i)),this.mouse.tz=+(a<1.6)}draw(e){let t=this.gl;if(!t||this.lost||!this.prog||!this.canvas.width)return;t.viewport(0,0,this.canvas.width,this.canvas.height),t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT),t.useProgram(this.prog),t.bindBuffer(t.ARRAY_BUFFER,this.buf);let n=t.getAttribLocation(this.prog,`aPos`);t.enableVertexAttribArray(n),t.vertexAttribPointer(n,2,t.FLOAT,!1,0,0),t.uniform2f(this.u.uRes,this.canvas.width,this.canvas.height),t.uniform1f(this.u.uTime,e),t.uniform3f(this.u.uMouse,this.mouse.x,this.mouse.y,this.mouse.z),t.drawArrays(t.TRIANGLES,0,3)}renderStill(){this.draw(this.elapsed/1e3||2.2)}start(){this.running||!this.ok||this.lost||(this.running=!0,this.t0=performance.now()-this.elapsed,this.last=performance.now(),this.raf=requestAnimationFrame(this.loop))}stop(){this.running&&(this.elapsed=performance.now()-this.t0),this.running=!1,cancelAnimationFrame(this.raf),this.raf=0}loop=()=>{if(!this.running)return;let e=performance.now(),t=Math.min(Math.max((e-this.last)/1e3,1/240),.1);this.last=e;let n=this.mouse,r=1-Math.exp(-t*5);n.x+=(n.tx-n.x)*r,n.y+=(n.ty-n.y)*r,n.z+=(n.tz-n.z)*(1-Math.exp(-t/(n.tz>n.z?.25:.6))),this.draw((e-this.t0)/1e3),this.raf=requestAnimationFrame(this.loop)};destroy(){this.stop();let e=this.gl;this.canvas.removeEventListener(`webglcontextlost`,this.onLost),e&&(this.prog&&e.deleteProgram(this.prog),this.vs&&e.deleteShader(this.vs),this.fs&&e.deleteShader(this.fs),this.buf&&e.deleteBuffer(this.buf),e.getExtension(`WEBGL_lose_context`)?.loseContext()),this.gl=null,this.ok=!1}};function r(e,{onReady:r}={}){let i=new n(e);if(!i.ok)return null;r?.(i);let a=window.matchMedia(`(prefers-reduced-motion: reduce)`),o=!1,s=document.hidden,c=!0,l=0,u=()=>{o&&!s&&!a.matches&&c?i.start():(i.stop(),i.renderStill())},d=()=>{clearTimeout(l),l=setTimeout(()=>{c=!1,u()},4e3),c||(c=!0,u())};d();let f=new IntersectionObserver(e=>{o=e.some(e=>e.isIntersecting),u()},{threshold:.05});f.observe(e);let p=()=>{s=document.hidden,u()};document.addEventListener(`visibilitychange`,p),a.addEventListener(`change`,u);let m=e=>{d(),e.pointerType===`mouse`&&i.setPointer(e.clientX,e.clientY)},h=()=>i.setPointer(null);window.addEventListener(`pointermove`,m,{passive:!0}),window.addEventListener(`scroll`,d,{passive:!0}),document.addEventListener(`pointerleave`,h),window.addEventListener(`blur`,h);let g=0,_=()=>{clearTimeout(g),g=setTimeout(()=>i.resize(),120)};return window.addEventListener(`resize`,_),t()&&i.renderStill(),{drop:i,wake:d,destroy(){f.disconnect(),document.removeEventListener(`visibilitychange`,p),a.removeEventListener(`change`,u),window.removeEventListener(`pointermove`,m),window.removeEventListener(`scroll`,d),clearTimeout(l),document.removeEventListener(`pointerleave`,h),window.removeEventListener(`blur`,h),window.removeEventListener(`resize`,_),clearTimeout(g),i.destroy()}}}export{r as mountChromeDrop};
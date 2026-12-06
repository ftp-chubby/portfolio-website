// Holo fólie: náklon a duhový odlesk podle polohy myši.
// Prvek s [data-holo] dostane CSS proměnné --mx, --my, --rx, --ry a --o (viz .holo v site.css).
// data-holo="12" nastaví maximální náklon ve stupních. [data-holo-idle] se bez myši sám pomalu leskne,
// pokud je vidět a uživatel nemá zapnuté omezení pohybu.

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

function set(el, x, y, o) {
  const max = parseFloat(el.dataset.holo) || 8;
  el.style.setProperty('--mx', `${(x * 100).toFixed(2)}%`);
  el.style.setProperty('--my', `${(y * 100).toFixed(2)}%`);
  el.style.setProperty('--rx', `${((0.5 - y) * max * 2).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${((x - 0.5) * max * 2).toFixed(2)}deg`);
  el.style.setProperty('--o', o.toFixed(3));
}

export function initHolo(root = document) {
  const items = [...root.querySelectorAll('[data-holo]')];
  const idle = new Set();

  for (const el of items) {
    if (!el.querySelector('.holo__shine')) {
      const shine = document.createElement('span');
      shine.className = 'holo__shine';
      shine.setAttribute('aria-hidden', 'true');
      const glare = document.createElement('span');
      glare.className = 'holo__glare';
      glare.setAttribute('aria-hidden', 'true');
      el.append(shine, glare);
    }
    el.classList.add('holo');
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      el.classList.add('is-active');
      el.dataset.hover = '1';
      set(el, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 1);
    });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-active');
      delete el.dataset.hover;
      set(el, 0.5, 0.5, 0);
    });
    if (el.hasAttribute('data-holo-idle')) idle.add(el);
  }

  if (!idle.size) return;
  // pomalý lesk naprázdno, jen když je prvek vidět
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    if (visible.size && !raf) raf = requestAnimationFrame(tick);
  }, { threshold: 0.1 });
  idle.forEach((el) => io.observe(el));
  let raf = 0;
  const t0 = performance.now();
  function tick(now) {
    raf = 0;
    if (document.hidden || reduce.matches || !visible.size) return;
    const t = (now - t0) / 1000;
    for (const el of visible) {
      if (el.dataset.hover) continue;
      const x = 0.5 + Math.sin(t * 0.55) * 0.32;
      const y = 0.5 + Math.cos(t * 0.37) * 0.26;
      set(el, x, y, 0.55);
    }
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible.size && !raf) raf = requestAnimationFrame(tick); });
}

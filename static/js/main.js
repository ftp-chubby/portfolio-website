// Společný skript všech stránek: navigace, odhalování při scrollu, rozsvěcování textu,
// lightbox, holo karty, chromová tečka a glass-type.
import { initHolo } from './holo.js';

document.documentElement.classList.remove('no-js');

/* ---------- Navigace ---------- */
const nav = document.querySelector('.nav');
if (nav) {
  const btn = nav.querySelector('.nav__menu');
  btn?.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(open));
  });
  nav.querySelectorAll('.nav__links a').forEach((a) => a.addEventListener('click', () => {
    nav.classList.remove('is-open');
    btn?.setAttribute('aria-expanded', 'false');
  }));
  let lastY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (!nav.classList.contains('is-open')) nav.classList.toggle('is-hidden', y > 240 && y > lastY);
    lastY = y;
  }, { passive: true });
}

/* ---------- Odhalení při scrollu ---------- */
const revealIO = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
document.querySelectorAll('.reveal').forEach((el) => revealIO.observe(el));

/* ---------- Text, který se rozsvěcuje slovo po slově ---------- */
document.querySelectorAll('[data-words]').forEach((block) => {
  const words = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const s = document.createElement('span');
          s.className = 'w' + (node.classList?.contains('serif') ? ' serif' : '');
          s.textContent = part;
          words.push(s);
          frag.append(s);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    }
  };
  walk(block);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { block.classList.add('done'); return; }
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = block.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
    const n = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('on', i < n));
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
});

/* ---------- Lightbox ---------- */
const lb = document.querySelector('.lb');
if (lb) {
  const img = lb.querySelector('img');
  const cap = lb.querySelector('.lb__cap');
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lightbox]');
    if (!t) return;
    e.preventDefault();
    img.src = t.dataset.lightbox;
    img.alt = t.dataset.alt || '';
    cap.innerHTML = '';
    if (t.dataset.title) {
      const s = document.createElement('strong');
      s.textContent = t.dataset.title;
      cap.append(s);
    }
    if (t.dataset.cat) cap.append(` · ${t.dataset.cat}`);
    lb.showModal();
  });
  lb.addEventListener('click', (e) => { if (e.target === lb || e.target.closest('.lb__close')) lb.close(); });
  lb.addEventListener('close', () => { img.removeAttribute('src'); });
}

/* ---------- Rok v patičce ---------- */
document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

/* ---------- Holo ---------- */
initHolo();

/* ---------- Chromová tečka (WebGL) ---------- */
const dropCanvases = document.querySelectorAll('[data-chrome-drop]');
if (dropCanvases.length) {
  import('./chrome-drop.js').then(({ mountChromeDrop }) => {
    for (const canvas of dropCanvases) {
      if (!mountChromeDrop(canvas)) continue;
      canvas.parentElement.classList.add('has-gl');
      canvas.addEventListener('chromelost', () => canvas.parentElement.classList.remove('has-gl'));
    }
  });
}

/* ---------- Glass type ---------- */
const glassBox = document.querySelector('[data-glass-type]');
if (glassBox) {
  import('./glass-type/mount.js').then(({ mountGlassType }) => mountGlassType(glassBox));
}

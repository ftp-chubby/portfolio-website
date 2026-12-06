// Glass type (https://design.how/vault/glass-type), mount.js — vanilla JS náhrada za card.tsx + runtime/use-pause.ts.
// FIXED chování z card.tsx: engine se vytvoří v dalším snímku, font se změří z --visual-display,
// myš (ne dotyk) táhne čočku, resize s debounce 120 ms, destroy() při odpojení.
// Pauza z use-pause.ts: IntersectionObserver (threshold 0.2), visibilitychange, prefers-reduced-motion.
import { GlassType } from './engine.js';
import { FONT_VAR, FONT_WEIGHT, PAPER } from './params.js';

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function mountGlassType(box) {
  box.setAttribute('role', 'img');
  if (!box.hasAttribute('aria-label')) {
    box.setAttribute('aria-label', 'Černé patkové písmo na bílém, zkreslené skleněnou čočkou s duhovým lemem.');
  }
  box.style.backgroundColor = PAPER;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
  box.appendChild(canvas);

  let engine = null;
  let cancelled = false;
  const running = { current: false };

  // usePause
  let onScreen = false;
  let hidden = document.hidden;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sync = () => {
    const next = onScreen && !hidden && !motion.matches;
    if (next === running.current) return;
    running.current = next;
    if (next) engine?.start();
    else engine?.stop();
  };
  const io = new IntersectionObserver((entries) => { onScreen = entries.some((e) => e.isIntersecting); sync(); }, { threshold: 0.2 });
  io.observe(box);
  const onVisibility = () => { hidden = document.hidden; sync(); };
  document.addEventListener('visibilitychange', onVisibility);
  motion.addEventListener('change', sync);

  const raf = requestAnimationFrame(() => {
    if (cancelled) return;
    const next = new GlassType(canvas);
    engine = next;
    if (!next.ok) return;
    if (prefersReducedMotion()) next.renderStill();
    else if (running.current) next.start();

    const probe = document.createElement('span');
    probe.style.cssText = `position:absolute;visibility:hidden;font-family:var(${FONT_VAR})`;
    probe.textContent = 'Ag';
    document.body.appendChild(probe);
    const family = getComputedStyle(probe).fontFamily.split(',')[0].replace(/["']/g, '').trim();
    probe.remove();
    if (family) document.fonts?.load?.(`${FONT_WEIGHT} 1em "${family}"`).then(() => { if (!cancelled) engine?.setFont(`"${family}"`); }, () => {});
  });

  const onMove = (event) => {
    if (event.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    if (r.width && r.height) engine?.setPointer({ x: (event.clientX - r.left) / r.width, y: (event.clientY - r.top) / r.height });
  };
  const onLeave = () => engine?.setPointer(null);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);

  let timer = 0;
  const onResize = () => { window.clearTimeout(timer); timer = window.setTimeout(() => engine?.resize(), 120); };
  window.addEventListener('resize', onResize);

  return {
    destroy() {
      cancelled = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motion.removeEventListener('change', sync);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(timer);
      engine?.destroy();
      engine = null;
      canvas.remove();
    },
  };
}

// Vykreslí chromové kapky jako statický snímek a dá vědět exportu, že je stránka hotová.
// Každé plátno může mít data-time (čas animace v sekundách) a vybrat si tak tvar kapky.
import { ChromeDrop } from '../../static/js/chrome-drop.js';

const drops = [...document.querySelectorAll('.drop canvas')].map((canvas) => {
  const drop = new ChromeDrop(canvas);
  if (!drop.ok) return null;
  canvas.parentElement.classList.add('has-gl');
  return { drop, t: parseFloat(canvas.dataset.time || '2.2') };
});

const paint = () => drops.forEach((d) => { if (d) { d.drop.resize(); d.drop.draw(d.t); } });

Promise.all([
  document.fonts.ready,
  ...[...document.images].map((img) => img.decode().catch(() => {})),
]).then(() => {
  paint();
  requestAnimationFrame(() => requestAnimationFrame(() => { document.documentElement.dataset.ready = '1'; }));
});

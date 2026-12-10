// Vygeneruje tisková data vizitky a obrázky na sociální sítě do brand/files/.
//
//   npm install            (jednou, stáhne Playwright)
//   npx playwright install chromium
//   npm run export         (nebo: node tools/export.mjs)
//
// Volitelně jen část: node tools/export.mjs vizitka   |   node tools/export.mjs social

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'brand/files');
const only = process.argv[2];

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    // globální instalace (NODE_PATH) se do ESM importu nepropíše
    return createRequire(import.meta.url)('playwright');
  }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

function serve() {
  const server = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// [šablona, šířka, výška, výstup, měřítko]
const SOCIAL = [
  ['post-novy-web.html', 1080, 1350, 'post-novy-web.png'],
  ['post-hmyz.html', 1080, 1350, 'post-hmyz.png'],
  ['post-sluzby.html', 1080, 1350, 'post-sluzby.png'],
  ['story-kontakt.html', 1080, 1920, 'story-kontakt.png'],
  ['avatar.html', 1080, 1080, 'avatar-1080.png'],
  ['avatar.html', 1080, 1080, 'avatar-512.png', 512 / 1080],
  ['avatar.html', 1080, 1080, 'avatar-180.png', 180 / 1080],
  ['og-image.html', 1200, 630, 'og-image.png'],
];

const MM = 96 / 25.4; // CSS px na milimetr
const BLEED = 2 * MM;

async function main() {
  const { chromium } = await loadPlaywright();
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  // softwarové WebGL, aby kapka vypadala všude stejně
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  await fs.mkdir(path.join(OUT, 'nahledy'), { recursive: true });
  const done = [];

  try {
    if (!only || only === 'vizitka') {
      const ctx = await browser.newContext({ reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      for (const [mode, file] of [['print', 'vizitka-tisk.pdf'], ['foil', 'vizitka-folie.pdf']]) {
        await page.goto(`${base}/brand/vizitka/?mode=${mode}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.emulateMedia({ media: 'print' });
        await page.pdf({ path: path.join(OUT, file), width: '94mm', height: '54mm', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
        await page.emulateMedia({ media: 'screen' });
        done.push(file);
      }
      await ctx.close();

      // náhledy bez spadávky
      const pctx = await browser.newContext({ deviceScaleFactor: 4, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
      const prev = await pctx.newPage();
      await prev.goto(`${base}/brand/vizitka/?mode=screen`, { waitUntil: 'networkidle' });
      await prev.evaluate(() => document.fonts.ready);
      for (const [sel, file] of [['.vk--front', 'vizitka-nahled-predni.png'], ['.vk--back', 'vizitka-nahled-zadni.png']]) {
        const box = await prev.locator(sel).boundingBox();
        await prev.screenshot({ path: path.join(OUT, file), clip: { x: box.x + BLEED, y: box.y + BLEED, width: box.width - 2 * BLEED, height: box.height - 2 * BLEED } });
        done.push(file);
      }
      await pctx.close();
    }

    if (!only || only === 'social') {
      for (const [tpl, w, h, file, scale = 1] of SOCIAL) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
        const page = await ctx.newPage();
        page.on('pageerror', (e) => console.warn(`  ${tpl}: ${e.message}`));
        await page.goto(`${base}/brand/social/${tpl}`, { waitUntil: 'networkidle' });
        await page.waitForSelector('html[data-ready]', { timeout: 20000 });
        await page.screenshot({ path: path.join(OUT, file), clip: { x: 0, y: 0, width: w, height: h } });
        await ctx.close();
        done.push(file);
        if (scale === 1) {
          // menší JPG náhled pro stránku brand/
          const tctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 0.5, reducedMotion: 'reduce' });
          const thumb = await tctx.newPage();
          await thumb.goto(`${base}/brand/social/${tpl}`, { waitUntil: 'networkidle' });
          await thumb.waitForSelector('html[data-ready]', { timeout: 20000 });
          await thumb.screenshot({ path: path.join(OUT, 'nahledy', file.replace('.png', '.jpg')), type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: w, height: h } });
          await tctx.close();
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`Hotovo, brand/files/: ${done.join(', ')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });

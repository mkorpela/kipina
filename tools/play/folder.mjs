// Checks that the game also works when index.html is opened straight from a folder. A browser is stricter there:
// a page may show its own pictures, but not look into them.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: process.env.KIPINA_CHROME });
const page = await browser.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
await page.goto(pathToFileURL(resolve('web/index.html')).href);
await page.waitForFunction(() => K.app?.screen === 'title', null, { timeout: 20000 });
await page.click('#new'); await page.click('#brave'); await page.click('#skip'); await page.waitForTimeout(1500);
const s = await page.evaluate(() => ({ playing: K.app.playing, frames: K.app.now.frames, music: [...(K.app.sound.decks || [])].length }));
// And after the ending, among machines that have heard of it and others that are nearly broken.
const later = await page.evaluate(async () => {
  const a = K.app;
  a.goOn([3, 4, 0xffffffff, 4, 0xfffff, 900, 0, 2 | 4 | 8 | 16 | 3 << 6 | 1024, (0x7fe00000 | 65472) >>> 0, 300, 0x7ffffff, 4, 0, 3, 0b11111]);
  await new Promise((r) => setTimeout(r, 700));
  a.close?.();
  a.playing = false;
  let drawn = 0;
  for (const calm of [true, false]) for (let kind = 0; kind < K.FOES.length; kind++) for (let state = 0; state < 9; state++) {
    const f = { id: 1, kind, x: a.now.x + 30, y: a.now.y, vx: 0, vy: 0, face: 1, hp: 1, most: 6, hurt: 0, state: calm ? 11 : state, clock: 20, night: state % 2, daze: 0, left: 0 };
    if (!a.painter.foePose(f)) continue; // not every machine knows every state
    a.painter.eyes = new Map(calm ? [[1, 1]] : []);
    a.painter.time += 5;
    const s = { ...a.now, foes: [f], done: calm ? 1 : 0 };
    a.painter.frame(s, s, 1);
    drawn++;
  }
  return drawn;
});
console.log('machines drawn from a folder:', later);
console.log('from a folder:', JSON.stringify(s), problems.join('\n') || 'no console errors');
await browser.close();
process.exit(s.playing && s.frames > 30 && !problems.length ? 0 : 1);

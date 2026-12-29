// Checks the game where people play it: every file is there and the same as here, and the game starts.
//   node tools/play/site.mjs <address>
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const address = new URL(process.argv[2].replace(/\/?$/, '/'));
const files = readdirSync('web', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith('.')).map((f) => `${f.parentPath ?? f.path}/${f.name}`.replaceAll('\\', '/').slice(4));
const wrong = [];
const queue = [...files];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let f; (f = queue.pop());) {
    const answer = await fetch(new URL(f, address));
    const body = Buffer.from(await answer.arrayBuffer());
    if (!answer.ok) wrong.push(`${f}: ${answer.status}`);
    else if (!body.equals(readFileSync(`web/${f}`))) wrong.push(`${f}: not the same as here`);
  }
}));
const browser = await chromium.launch({ executablePath: process.env.KIPINA_CHROME });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
page.on('pageerror', (e) => wrong.push(String(e)));
page.on('response', (r) => { if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
await page.goto(address.href);
await page.waitForFunction(() => K.app?.screen === 'title', null, { timeout: 60000 });
await page.click('#new');
await page.click('#brave');
await page.click('#skip');
await page.waitForTimeout(1500);
const playing = await page.evaluate(() => K.app.playing && K.app.now.frames > 30);
if (!playing) wrong.push('the game did not start');
const picture = await page.getAttribute('meta[property="og:image"]', 'content');
await browser.close();
console.log(`${files.length} files compared, the game ${playing ? 'starts' : 'does NOT start'}, picture for shared links: ${picture}`);
console.log(wrong.length ? wrong.join('\n') : 'nothing wrong');
process.exit(wrong.length ? 1 : 0);

// A new version comes out while browsers still hold files of the old one. Nobody may ever see half of each.
//   node tools/play/cached.mjs
// Serves two versions the way the real address does, where a browser may keep every file for ten minutes.
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';
import { publish } from '../publish.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.json': 'application/json' };
let failed = 0;
const check = (good, what) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${what}`); if (!good) failed++; };

const dir = mkdtempSync(join(tmpdir(), 'kipina-cached-'));
// The new version has another sheet of pictures and another list for it, and says so.
cpSync('web', join(dir, 'new-web'), { recursive: true });
appendFileSync(join(dir, 'new-web/js/atlas.js'), "\nK.SHEET = 'new';\n");
appendFileSync(join(dir, 'new-web/art/sprites.webp'), Buffer.alloc(16));
publish('web', join(dir, 'old'));
publish(join(dir, 'new-web'), join(dir, 'new'));
const NEW_SIZE = statSync(join(dir, 'new-web/art/sprites.webp')).size;

const browser = await chromium.launch({ executablePath: process.env.KIPINA_CHROME });

// One visitor with a cache of their own, and a site that can change under them.
const visit = async (site) => {
  let loads = 0;   // how often the page itself was asked for, not counting those that the browser had kept
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html')).replaceAll('\\', '/');
    site.asked?.(path);
    if (path === '/index.html') loads++;
    try {
      const body = readFileSync(join(site.at(path), path));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/plain', 'cache-control': 'max-age=600', 'content-length': body.length }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const go = async () => {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`).catch(() => {});
    return page;
  };
  return { go, loads: () => loads, close: async () => { await context.close(); server.close(); } };
};
// Once the title is there with all its pictures: which list and which sheet did this page get?
const half = `K.app?.screen === 'title' && K.app.art.whole`;
const ready = (page, more = 'true') => page.waitForFunction(`typeof K === 'object' && ${half} && (${more})`, null, { timeout: 30000 }).then(() => true, () => false);
const both = (page) => page.evaluate((size) => {
  const sheet = performance.getEntriesByType('resource').find((r) => /art\/sprites\./.test(r.name));
  return `${K.SHEET || 'old'} list, ${sheet?.decodedBodySize === size ? 'new' : 'old'} sheet`;
}, NEW_SIZE);
const web = { old: 'web', new: join(dir, 'new-web') };
const ONLINE = { old: join(dir, 'old'), new: join(dir, 'new') };

const cases = {
  // Without the marks, to see that this check can see the fault at all.
  async plain() {
    let now = 'old';
    const site = { at: () => web[now], asked: (p) => { if (/art\/sprites/.test(p)) now = 'new'; } };
    const v = await visit(site);
    const page = await v.go();
    await ready(page);
    check(await both(page) === 'old list, new sheet', `plain files get mixed when a release comes in the middle: ${await both(page)}`);
    await v.close();
  },
  async middle() {
    let now = 'old';
    const site = { at: () => ONLINE[now], asked: (p) => { if (/art\/sprites/.test(p)) now = 'new'; } };
    const v = await visit(site);
    const page = await v.go();
    const there = await ready(page, "K.SHEET === 'new'");
    check(there && await both(page) === 'new list, new sheet', `a release in the middle of loading: ${await both(page)}`);
    await v.close();
  },
  async kept() {
    let now = 'old';
    const v = await visit({ at: () => ONLINE[now] });
    const first = await v.go();
    await ready(first);
    await first.close();
    now = 'new';
    const page = await v.go();
    const there = await ready(page, "K.SHEET === 'new'");
    check(there && await both(page) === 'new list, new sheet', `the old page is still in the browser: ${await both(page)}`);
    const address = await page.evaluate(() => location.search + location.hash);
    check(address === '' && v.loads() === 2, `they were taken there once (${v.loads() - 1}), and the address is as clean as before: "${address}"`);
    await v.close();
  },
  async playing() {
    let now = 'old';
    const v = await visit({ at: () => ONLINE[now] });
    const page = await v.go();
    await ready(page);
    await page.click('#new'); await page.click('#brave'); await page.click('#skip');
    await page.waitForFunction(() => K.app.playing && K.app.now.frames > 40);
    now = 'new';
    await page.evaluate(() => KIPINA.look());
    await page.waitForTimeout(600);
    const s = await page.evaluate(() => ({ playing: K.app.playing, sheet: K.SHEET, frames: K.app.now.frames }));
    check(s.playing && !s.sheet && s.frames > 60, 'whoever is playing is left alone');
    await page.evaluate(() => { K.app.pause(); document.getElementById('leave').click(); });
    const there = await ready(page, "K.SHEET === 'new'");
    check(there && await page.isVisible('#go-on'), 'from the title they get the new version, and their game is still there');
    await page.click('#go-on');
    const on = await page.waitForFunction(() => K.app.playing && K.app.now.frames > 40, null, { timeout: 8000 }).then(() => true, () => false);
    check(on, 'the game goes on in the new version');
    await v.close();
  },
  // Some cache on the way holds on to the old page although the site says that there is a new one.
  async stuck() {
    const v = await visit({ at: (p) => ONLINE[p === '/version.json' ? 'new' : 'old'] });
    const page = await v.go();
    await ready(page);
    await page.waitForTimeout(1500);
    check(await both(page) === 'old list, old sheet' && v.loads() === 2, `an old page that will not go away plays as it is, and is not loaded over and over (${v.loads()})`);
    await v.close();
  },
  async alone() {
    const v = await visit({ at: (p) => (p === '/version.json' ? join(dir, 'nowhere') : ONLINE.old) });
    const page = await v.go();
    check(await ready(page) && await both(page) === 'old list, old sheet', 'without an answer about the version the game still starts');
    await v.close();
  },
};
await Promise.all(Object.entries(cases).map(([name, run]) => run().catch((e) => check(false, `${name}: ${e.message.split('\n')[0]}`))));
await browser.close();
rmSync(dir, { recursive: true });
console.log(failed ? `${failed} wrong` : 'old and new never mix');
process.exit(failed ? 1 : 0);

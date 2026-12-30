// Opens the page in a headless Chromium for the scripts in this folder.
// Set KIPINA_CHROME to a Chrome or Chromium binary. Needs `npm install --no-save playwright-core`.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '../../web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf' };

export async function open({ width = 1280, height = 720, phone = false, scale = 1, strict = false, more = {} } = {}) {
  const server = createServer(async (req, res) => {
    const path = normalize(join(WEB, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html')));
    if (!path.startsWith(WEB)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(path);
      const type = TYPES[extname(path)] || 'application/octet-stream';
      // Music can only be joined in the middle where a server answers for parts of a file.
      const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (part) {
        const from = +part[1];
        const to = Math.min(part[2] ? +part[2] : body.length - 1, body.length - 1);
        res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${body.length}`, 'content-length': to - from + 1 });
        res.end(body.subarray(from, to + 1));
        return;
      }
      res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': body.length });
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch({ executablePath: process.env.KIPINA_CHROME, args: [`--autoplay-policy=${strict ? 'document-user-activation-required' : 'no-user-gesture-required'}`] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: phone, isMobile: phone, ...more });
  const page = await context.newPage();
  const problems = [];
  // Many browsers side by side fight over the one sound device of this machine. That is not the page's fault.
  const crowded = /^The AudioContext encountered an error from the audio device/;
  page.on('console', (m) => { if (crowded.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`exception: ${e.stack || e}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => (window.K ?? K).app?.screen === 'title', null, { timeout: 30000 }).catch((e) => problems.push(`never reached the title: ${e.message}`));
  await page.evaluate(() => K.app?.art.rest);
  return { page, problems, close: async () => { await browser.close(); server.close(); } };
}

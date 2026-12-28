// Checks that the game also starts when index.html is opened straight from a folder.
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
console.log('from a folder:', JSON.stringify(s), problems.join('\n') || 'no console errors');
await browser.close();
process.exit(s.playing && s.frames > 30 && !problems.length ? 0 : 1);

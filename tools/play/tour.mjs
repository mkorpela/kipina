// Takes pictures of every screen and every room, to look the game over.
//   node tools/play/tour.mjs [folder]
import { mkdirSync } from 'node:fs';
import { open } from './browser.mjs';

const out = process.argv[2] || 'out/tour';
mkdirSync(out, { recursive: true });
const { page, problems, close } = await open();
const shot = (name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 });
const wait = (ms) => page.waitForTimeout(ms);

await shot('00-title');
await page.click('#new'); await wait(200); await shot('01-choose');
await page.click('#brave'); await wait(900); await shot('02-intro');
await page.click('#skip'); await wait(1300); await shot('03-start');
await page.keyboard.press('Escape'); await wait(200); await shot('04-pause');
await page.click('#to-map'); await wait(300); await shot('05-map');
await page.keyboard.press('Escape'); await page.click('#to-how'); await wait(200); await shot('06-how');
await page.keyboard.press('Escape'); await page.click('#to-options'); await wait(200); await shot('07-options');
await page.keyboard.press('Escape'); await page.click('#to-log'); await wait(200); await shot('08-log');
await page.keyboard.press('Escape'); await wait(100); await page.keyboard.press('Escape'); await wait(200);

// Every room, by moving the camera and Kipinä there in the picture only.
const spots = [['crash', 0, 700, 1040], ['roots', 1, 300, 1040], ['spine-low', 2, 1200, 1040], ['spine-mid', 2, 1200, 770], ['spine-top', 2, 1350, 498], ['green-west', 3, 150, 740], ['green-east', 3, 700, 700], ['coolant-west', 4, 1560, 1040], ['coolant-east', 4, 2060, 1040], ['cryo-west', 5, 1700, 700], ['cryo-east', 5, 2050, 700], ['archive-west', 6, 1600, 490], ['archive-east', 6, 2050, 490], ['observatory', 7, 700, 490], ['stair', 8, 1290, 226], ['arena', 9, 1700, 226]];
for (const [name, room, x, y] of spots) {
  await page.evaluate(([room, x, y]) => {
    const a = K.app;
    a.playing = false;
    const r = K.RECTS[room];
    const s = { ...a.now, room, x, y, camX: Math.min(Math.max(x - 190, r.x), r.x + r.w - 400), camY: Math.min(Math.max(y - 130, r.y), r.y + r.h - 225) };
    for (let i = 0; i < 40; i++) a.painter.step(s);
    a.painter.frame(s, s, 1);
  }, [room, x, y]);
  await shot(`r-${name}`);
}
console.log(problems.length ? problems.join('\n') : 'no console errors');
await close();

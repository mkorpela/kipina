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

// Every room, by moving the camera and Kipinä there in the picture only. [name, room, column, row, changes]
const LIT = { lamps: 0x7ffffff, charge: 9, nuts: 57, abilities: 7 };
const spots = [
  ['crash', 0, 33, 65, {}], ['crash-lit', 0, 41, 65, LIT], ['roots', 1, 18, 65, LIT], ['spine-low', 2, 75, 65, LIT], ['spine-post', 2, 70, 48, LIT], ['spine-top', 2, 84, 31, LIT],
  ['green-west', 3, 10, 46, LIT], ['garden', 3, 55, 47, { ...LIT, beds: [[4, 0, 0], [3, 1, 0], [2, 0, 0], [1, 0, 0]] }], ['garden-bloom', 3, 57, 47, { ...LIT, beds: [[4, 0, 1], [4, 0, 1], [4, 0, 1], [4, 0, 1]] }],
  ['coolant-west', 4, 97, 65, LIT], ['coolant-east', 4, 128, 65, LIT], ['cryo-west', 5, 106, 43, LIT], ['cryo-east', 5, 128, 43, LIT], ['archive-west', 6, 100, 30, LIT], ['archive-east', 6, 128, 30, LIT],
  ['observatory', 7, 43, 30, LIT], ['stair', 8, 80, 14, LIT], ['arena', 9, 106, 14, LIT], ['boilers-1', 10, 70, 82, LIT], ['boilers-2', 10, 105, 82, LIT], ['boilers-3', 10, 135, 82, LIT],
  ['furnace', 11, 165, 82, LIT], ['chimney-low', 12, 160, 64, { ...LIT, heat: 1110, warm: 1 }], ['chimney-mid', 12, 160, 45, LIT], ['chimney-top', 12, 165, 22, LIT],
  ['outside-1', 13, 170, 13, LIT], ['outside-2', 13, 130, 13, LIT], ['sorting-1', 14, 10, 82, LIT], ['sorting-2', 14, 45, 82, { ...LIT, openA: 120 }], ['sorting-mid', 14, 28, 82, LIT],
  ['memory-low', 15, 12, 31, { ...LIT, echo: 2, echoAt: 120, echoX: 200, echoY: 480, echoHow: 3, openB: 90 }], ['memory-high', 15, 14, 14, { ...LIT, echo: 1, echoAt: 200 }],
  ['lost', 16, 34, 13, LIT], ['lost-offer', 16, 42, 13, { ...LIT, wave: 4, offers: [0, 3, 6] }],
];
const only = process.argv[3];
for (const [name, room, col, row, more] of spots) {
  if (only && !name.includes(only)) continue;
  await page.evaluate(([room, col, row, more]) => {
    const a = K.app;
    a.playing = false;
    const r = K.RECTS[room];
    const x = col * 16;
    const y = row * 16 + 2;
    const s = { ...a.now, room, x, y, grounded: 1, vx: 0, vy: 0, camX: Math.min(Math.max(x - 190, r.x), r.x + r.w - 400), camY: Math.min(Math.max(y - 130, r.y), r.y + r.h - 225), ...more };
    if (more.beds) s.beds = more.beds.map(([stage, wet, picked]) => ({ stage, wet, picked }));
    for (let i = 0; i < 40; i++) a.painter.step(s);
    a.painter.frame(s, s, 1);
  }, [room, col, row, more]);
  await shot(`r-${name}`);
}
// Screens that need something to show.
await page.evaluate(() => {
  const a = K.app;
  a.playing = true;
  a.now = { ...a.now, abilities: 7 | 8 | 16 | 32 | 256 | 1024 | 4096 | 16384, nuts: 64, taken: 0xffffff, lamps: 0x5555, seen: 0xffff };
  a.shop();
});
await wait(500); await shot('20-shop');
await page.evaluate(() => K.app.map()); await wait(200); await shot('21-map');
await page.evaluate(() => K.app.log()); await wait(500); await shot('22-log');
await page.evaluate(() => { K.app.close(); K.app.meetGuardian(true); }); await wait(900); await shot('23-stoker');
console.log(problems.length ? problems.join('\n') : 'no console errors');
await close();

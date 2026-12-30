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
await page.click('#title-made'); await wait(200); await shot('09-made');
await page.click('#hunts button:nth-child(1)'); await wait(500); await shot('09-made-busy');
await page.waitForFunction(() => /^Found/.test(document.getElementById('hunt-words').textContent), null, { timeout: 40000 }); await wait(6000); await shot('09-made-found');
console.log(await page.textContent('#hunt-words'));
await page.evaluate(() => document.querySelector('#backstage .back').scrollIntoView()); await wait(100); await shot('09-made-more');
await page.click('#backstage .back');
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
  ['crash', 0, 33, 65, {}], ['crash-lit', 0, 53, 65, { ...LIT, power: 1 }], ['roots', 1, 18, 65, LIT], ['spine-low', 2, 75, 65, LIT], ['spine-post', 2, 70, 48, LIT], ['spine-top', 2, 84, 31, LIT],
  ['green-west', 3, 10, 46, LIT], ['garden', 3, 55, 47, { ...LIT, beds: [[4, 0, 0], [3, 1, 0], [2, 0, 0], [1, 0, 0]] }], ['garden-bloom', 3, 57, 47, { ...LIT, beds: [[4, 0, 1], [4, 0, 1], [4, 0, 1], [4, 0, 1]] }],
  ['coolant-west', 4, 97, 65, LIT], ['coolant-east', 4, 128, 65, LIT], ['cryo-west', 5, 106, 43, LIT], ['cryo-east', 5, 128, 43, LIT], ['archive-west', 6, 100, 30, LIT], ['archive-east', 6, 128, 30, LIT],
  ['observatory', 7, 43, 30, LIT], ['stair', 8, 80, 14, LIT], ['arena', 9, 106, 14, LIT], ['boilers-1', 10, 70, 82, LIT], ['boilers-2', 10, 105, 82, LIT], ['boilers-3', 10, 135, 82, LIT],
  ['furnace', 11, 165, 82, LIT], ['chimney-low', 12, 160, 64, { ...LIT, heat: 1110, warm: 1 }], ['chimney-mid', 12, 160, 45, LIT], ['chimney-top', 12, 165, 22, LIT],
  ['outside-1', 13, 170, 13, LIT], ['outside-2', 13, 130, 13, LIT], ['sorting-1', 14, 10, 82, LIT], ['sorting-2', 14, 45, 82, { ...LIT, openA: 120 }], ['sorting-mid', 14, 28, 82, LIT],
  ['memory-low', 15, 12, 31, { ...LIT, echo: 2, echoAt: 120, echoX: 200, echoY: 480, echoHow: 3, openB: 90 }], ['memory-high', 15, 14, 14, { ...LIT, echo: 1, echoAt: 200 }],
  ['bilge-1', 17, 70, 90, { ...LIT, water: 1424, valves: 0 }], ['bilge-2', 17, 92, 93, { ...LIT, water: 1500, valves: 3 }], ['bilge-3', 17, 106, 97, { ...LIT, abilities: 7, drained: 1, water: 1590, valves: 15 }], ['shift', 18, 136, 99, { ...LIT, shift: 500, shiftLong: 2700, abilities: 7 | 524288 }],
  ['window-1', 19, 25, 90, LIT], ['window-2', 19, 45, 92, { ...LIT, air: 62, sealed: 0 }], ['window-3', 19, 9, 91, { ...LIT, air: 24, sealed: 6 }], ['window-4', 19, 30, 94, { ...LIT, abilities: 7 | 1048576 }],
  ['corridor-1', 20, 158, 99, LIT], ['corridor-2', 20, 172, 89, LIT], ['corridor-3', 20, 172, 89, { ...LIT, abilities: (7 | 1 << 31) >>> 0 }],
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
    if (more.lamps) a.painter.lesson = null;
    for (let i = 0; i < 40; i++) a.painter.step(s);
    a.painter.frame(s, s, 1);
  }, [room, col, row, more]);
  await shot(`r-${name}`);
}
// The newer machines in each pose, and the northern lights.
if (!only || 'machines'.includes(only)) {
  await page.evaluate(() => {
    const a = K.app;
    a.playing = false;
    const r = K.RECTS[6];
    const foe = (id, kind, x, y, state, clock, face = -1, vx = 0) => ({ id, kind, x, y, vx, vy: 0, face, hp: 3, state, clock, hurt: 0 });
    const s = { ...a.now, room: 6, x: 1640, y: 482, grounded: 1, vx: 0, vy: 0, face: 1, bright: 3, camX: 1440 + 80, camY: 272 + 47, lamps: 0x7ffffff, abilities: 7, nuts: 57,
      foes: [foe(0, 7, 1700, 472, 0, 30, -1, -0.5), foe(1, 7, 1745, 472, 1, 12), foe(2, 7, 1790, 472, 2, 5), foe(3, 7, 1840, 472, 3, 20), foe(4, 7, 1600, 472, 0, 9, -1), foe(5, 8, 1880, 468, 3, 3), foe(6, 8, 1720, 340, 1, 9)] };
    a.painter.stampInk(1893, 482);
    for (let i = 0; i < 60; i++) { s.x = 1580 + i; a.painter.step(s); }
    a.painter.frame(s, s, 1);
  });
  await shot('r-machines');
}
// The carrier in each pose, its mites and its shell, by day and by night.
if (!only || 'carrier'.includes(only)) {
  await page.evaluate(() => {
    const a = K.app;
    a.playing = false;
    const r = K.RECTS[7];
    const foe = (kind, x, state, clock, night, more = {}) => ({ id: 0, kind, x, y: r.y + 240 - K.FOES[kind].h, vx: 0, vy: 0, face: -1, hp: 5, state, clock, hurt: 0, night, ...more });
    const row = (x, night) => [foe(9, x, 0, 5, night), foe(9, x + 34, 1, 20, night), foe(9, x + 68, 5, 9, night, { y: r.y + 196 }), foe(9, x + 102, 0, 5, night, { hp: 1 }), foe(10, x + 128, 0, 5, night), foe(10, x + 128, 7, 5, night, { y: r.y + 200 }), foe(10, x + 142, 5, 5, night, { y: r.y + 214 })];
    const s = { ...a.now, room: 7, x: r.x + 230, y: r.y + 226, grounded: 1, vx: 0, vy: 0, face: 1, bright: 3, camX: r.x + 40, camY: r.y + 47, lamps: 0x7ffffff, foes: [...row(r.x + 48, false), ...row(r.x + 258, true)].map((f, id) => ({ ...f, id })) };
    a.painter.leaveHusk(r.x + 205, r.y + 230, false);
    a.painter.leaveHusk(r.x + 416, r.y + 230, true);
    for (let i = 0; i < 60; i++) a.painter.step(s);
    a.painter.frame(s, s, 1);
  });
  await shot('r-carrier');
}
// What the rules see.
await page.evaluate(() => {
  const a = K.app;
  a.goOn([2, 7, 0, 4, 0xffff, 900, 0, 24, 128, 30, 0x7ffffff, 0, 0, 0, 0]);
  K.options.xray = true;
  a.input.bits = () => 2;
  for (let i = 0; i < 150; i++) a.step();
  a.painter.frame(a.was, a.now, 1);
  a.playing = false;
});
await shot('24-xray');
await page.evaluate(() => { K.options.xray = false; delete K.app.input.bits; });
// Screens that need something to show.
await page.evaluate(() => {
  const a = K.app;
  a.playing = true;
  a.now = { ...a.now, abilities: 7 | 8 | 16 | 32 | 256 | 1024 | 4096 | 16384, nuts: 64, taken: 0xffffff, lamps: 0x5555, seen: 0xffff };
  a.shop();
});
await wait(500); await shot('20-shop');
await page.evaluate(() => K.app.map()); await wait(200); await shot('21-map');
// A real trip by tube post, from a save with nine lamps lit.
const trip = await page.evaluate(async () => {
  const a = K.app;
  a.goOn([2, 7, 0, 0, 511, 900, 0, 64, 0, 30, 511, 0, 0, 0, 0b10111]);
  a.lessons.learn('tube');
  for (let i = 0; i < 90; i++) a.step();
  a.map(true);
  await new Promise((r) => setTimeout(r, 150));
  return a.travel.posts.map((i) => a.stopName(i));
});
console.log('tube post offers', trip.join(' | '));
await shot('21-tubes');
// By touch: a tap on a station goes there.
const spot = await page.evaluate(() => { const a = K.app; const c = document.getElementById('map-view'); const box = c.getBoundingClientRect(); const [k, left, top] = a.painter.mapFit; const p = a.painter.travelSpots.find((q) => q.i === a.travel.posts[1]); return [box.x + (p.x * k + left) * (box.width / c.width), box.y + (p.y * k + top) * (box.height / c.height)]; });
await page.mouse.click(...spot); await wait(250); await shot('21-tube-ride');
await page.waitForFunction((i) => K.app.now.pod === i, 2, { timeout: 8000 });
console.log('arrived in', await page.evaluate(() => `${K.ROOMS[K.app.now.room].name}, screen ${K.app.screen}`));
await page.evaluate(() => K.app.log()); await wait(500); await shot('22-log');
await page.evaluate(() => { K.app.close(); K.app.meetGuardian(true); }); await wait(900); await shot('23-stoker');
console.log(problems.length ? problems.join('\n') : 'no console errors');
process.exitCode = problems.length ? 1 : 0;
await close();

// Follows the music on the real page: which track each room plays, going on where a track was left,
// stepping back for menus, and joining a track's end to its start.   node tools/play/music.mjs
import { open } from './browser.mjs';
const { page, problems, close } = await open();
let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
await page.click('#new'); await page.click('#brave'); await page.click('#skip'); await page.waitForTimeout(500);
const wanted = await page.evaluate(() => K.ROOMS.map((r) => `${r.name}: ${r.music}`));
console.log(wanted.join(', '));
const playing = () => page.evaluate(() => K.app.sound.decks.map((d) => ({ name: d.name, goal: d.goal, gain: +d.gain?.toFixed?.(2), at: +d.el.currentTime.toFixed(1), long: +(d.el.duration || 0).toFixed(1), paused: d.el.paused })));
for (const name of await page.evaluate(() => [...new Set([...K.ROOMS.map((r) => r.music), 'warden', 'stoker', 'chimney', 'dawn', 'title'])])) {
  const r = await page.evaluate(async (n) => { const a = new Audio(`music/${n}.mp3`); await new Promise((ok) => { a.oncanplay = a.onerror = ok; setTimeout(ok, 6000); a.load(); }); return a.error ? 0 : a.duration; }, name);
  if (!(r > 60)) check(false, `${name} can be played (${r})`);
}
await page.evaluate(() => { K.app.sound.play('green', 0.2); }); await page.waitForTimeout(700);
await page.evaluate(() => { K.app.sound.decks.at(-1).el.currentTime = 40; }); await page.waitForTimeout(300);
await page.evaluate(() => { K.app.sound.play('cryo', 0.2); }); await page.waitForTimeout(900);
await page.evaluate(() => { K.app.sound.play('green', 0.2); }); await page.waitForTimeout(900);
let now = await playing();
check(now.at(-1).name === 'green' && now.at(-1).at > 39, `a track goes on where it was left (${JSON.stringify(now.at(-1))})`);
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
check(await page.evaluate(() => K.app.sound.low) < 1, 'music steps back for the pause screen');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
check(await page.evaluate(() => K.app.sound.low) === 1, 'and comes back after it');
await page.evaluate(() => { const d = K.app.sound.decks.at(-1); d.el.currentTime = d.el.duration - 9; }); await page.waitForTimeout(11000);
now = (await playing()).filter((d) => d.goal);
check(now.length === 1 && now[0].name === 'green' && now[0].at < 8 && !now[0].paused, `the end leads into the start (${JSON.stringify(now)})`);
check(!problems.length, `no console errors ${problems.join(' | ')}`);
await close();
process.exit(failed ? 1 : 0);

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
// Back and forth between two rooms: one copy of each track, not two.
await page.evaluate(() => { K.app.sound.play('green', 0.2); }); await page.waitForTimeout(500);
await page.evaluate(() => { K.app.sound.play('cryo'); }); await page.waitForTimeout(400);
await page.evaluate(() => { K.app.sound.play('green'); }); await page.waitForTimeout(200);
now = await playing();
check(now.filter((d) => d.name === 'green').length === 1, `no second copy after hopping between rooms (${now.map((d) => `${d.name} ${d.goal}`)})`);
for (let i = 0; i < 30; i++) { await page.evaluate((n) => { K.app.sound.play(n, 0.05); }, ['green', 'cryo', 'roots', 'spine', 'crash'][i % 5]); await page.waitForTimeout(90); }
await page.waitForTimeout(400);
const pool = await page.evaluate(() => [K.app.sound.decks.length, K.app.sound.idle.length]);
check(pool[0] === 1 && pool[1] < 8, `players are used again (${pool})`);
// A phone that wants a real touch before anything may sound.
{
  const phone = await open({ width: 844, height: 390, phone: true, strict: true });
  await phone.page.tap('#new'); await phone.page.waitForTimeout(600);
  const heard = await phone.page.evaluate(() => K.app.sound.decks.map((d) => ({ name: d.name, paused: d.el.paused, at: d.el.currentTime })));
  check(heard.some((d) => d.name === 'title' && !d.paused && d.at > 0), `the title music starts with the first touch (${JSON.stringify(heard)})`);
  await phone.page.evaluate(() => new Promise((ok) => setTimeout(ok, 5500)));
  await phone.page.evaluate(() => { K.app.sound.play('cryo'); }); await phone.page.waitForTimeout(600);
  check(await phone.page.evaluate(() => K.app.sound.decks.some((d) => d.name === 'cryo' && !d.el.paused && d.el.currentTime > 0)), 'and the next track starts without one');
  await phone.close();
}
check(!problems.length, `no console errors ${problems.join(' | ')}`);
await close();
process.exit(failed ? 1 : 0);

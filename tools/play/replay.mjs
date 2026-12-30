// Plays a run from pilot.mjs on the real page, much faster than life, clicking through every story
// screen on the way. Checks that the page follows the rules through every screen on the way.
//   node tools/play/replay.mjs [out/run.json] [folder for pictures] [seconds of play between pictures]
import { mkdirSync, readFileSync } from 'node:fs';
import { open } from './browser.mjs';

const [file = 'out/run.json', out = 'out/replay', gap = '10'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { seed, save, run, stage, buys = [] } = JSON.parse(readFileSync(file, 'utf8'));
const { page, problems, close } = await open();
const shot = (name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 });
await page.click('#new');
await page.click('#brave');
const intro = [];
for (;;) { await page.waitForTimeout(60); if (!await page.isVisible('#story')) break; if (await page.isVisible('#panel')) { intro.push(await page.textContent('#panel-text')); await page.click('#next'); } }
await page.evaluate(([seed, save, run]) => {
  const a = K.app;
  a.engine.drop();
  if (save) a.engine.load(save, seed); else a.engine.game = a.engine.e.kip_new(0, seed);
  a.painter.newHall();
  a.now = a.was = a.engine.read();
  a.playing = false; // the page's own clock stands still; `go` below drives it
  // How long each sign that teaches a move is there. One that nobody obeys must not stay for the whole game.
  window.signs = {};
  const { step } = a.lessons;
  a.lessons.step = function (s) { step.call(this, s); if (this.shown) signs[this.shown.id] = (signs[this.shown.id] || 0) + 1 / 60; };
  let i = 0;
  a.input.bits = () => run[i++] ?? 0;
  a.input.hush = () => {}; // it would read, and so skip, one of ours
  window.go = (n) => {
    a.playing = true;
    let slowest = 0;
    for (let k = 0; k < n && !a.screen && i < run.length; k++) a.step();
    const t = performance.now();
    a.painter.frame(a.was, a.now, 1);
    slowest = performance.now() - t;
    const s = a.now;
    if (!a.screen) a.playing = false;
    return { i, all: run.length, screen: a.screen, room: s.room, hp: s.hp, deaths: s.deaths, done: s.done, slowest };
  };
}, [seed, save, run]);
const seen = [];
let next = 0;
let r;
let drawn = [];
for (;;) {
  r = await page.evaluate((n) => window.go(n), 30);
  drawn.push(r.slowest);
  if (r.i >= next) { await shot(`f-${String(r.i).padStart(6, '0')}`); next = r.i + gap * 60; }
  if (r.screen === 'story') {
    await page.waitForFunction(() => !document.getElementById('panel').hidden || K.app.screen !== 'story');
    await page.waitForTimeout(500);
    seen.push((await page.textContent('#panel-text')).slice(0, 60));
    await shot(`s-${String(seen.length).padStart(2, '0')}`);
    await page.click('#next');
  } else if (r.screen === 'shop') {
    await page.waitForTimeout(400);
    await shot('shop');
    for (const [at, i] of buys) if (Math.abs(at - r.i) < 40) await page.locator('#shelf .item').nth(i).click();
    await shot('shop-after');
    await page.click('#shop-leave');
  } else if (r.screen === 'map') {
    // The nose opens the map by itself, to show what it is for.
    await page.waitForTimeout(300);
    await shot('map');
    await page.keyboard.press('Escape');
  } else if (r.screen === 'card') {
    await page.waitForTimeout(200);
    await shot(`card-${String(r.i).padStart(6, '0')}`);
    await page.click('#card-ok');
  } else if (r.screen === 'boss') { await page.waitForTimeout(700); await shot('boss'); await page.click('#boss'); } else if (r.screen === 'end') { await page.waitForTimeout(200); await shot('end'); break; } else if (r.screen) { problems.push(`unexpected screen ${r.screen}`); break; } else if (r.i >= r.all) { await page.evaluate(() => { K.app.input.bits = () => 0; for (let k = 0; k < 400 && !K.app.screen; k++) K.app.step(); }); if (!await page.evaluate(() => K.app.screen)) { if (stage === 'ending') problems.push('the run ended without an ending'); break; } }
  await page.evaluate(() => { if (!K.app.screen) K.app.playing = false; });
}
drawn.sort((a, b) => a - b);
console.log(`intro panels ${intro.length}, story screens ${seen.length}, last state ${JSON.stringify(r)}`);
if (r.screen === 'end') console.log(`end screen: ${(await page.textContent('#end')).replace(/\s+/g, ' ').slice(0, 220)}`);
console.log(`drawing a frame: middle ${drawn[drawn.length >> 1].toFixed(1)} ms, worst ${drawn.at(-1).toFixed(1)} ms`);
const signs = Object.entries(await page.evaluate(() => window.signs)).sort((a, b) => b[1] - a[1]);
console.log(`signs, in seconds: ${signs.map(([id, s]) => `${id} ${s.toFixed(0)}`).join(', ') || 'none'}`);
for (const [id, s] of signs) if (s > 45) problems.push(`the sign "${id}" was there for ${s.toFixed(0)} seconds`);
console.log(problems.length ? problems.join('\n') : 'no console errors');
await close();
process.exit(problems.length ? 1 : 0);

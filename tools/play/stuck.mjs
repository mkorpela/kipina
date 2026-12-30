// Somebody who keeps jumping at a wall that needs a move from later on: does the page notice, does it show the
// right move, is the place on the map, and does the pin turn to gold and go away again?
//   node tools/play/stuck.mjs [folder for pictures]
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './browser.mjs';
const folder = process.argv[2];
if (folder) mkdirSync(folder, { recursive: true });
let failed = 0;
const check = (good, what) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${what}`); if (!good) failed++; };
const { page, problems, close } = await open({ width: 1280, height: 720 });
const shot = async (name) => { if (folder) writeFileSync(`${folder}/${name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 88 })); };

await page.evaluate(() => {
  const a = K.app;
  a.keep = () => {};
  window.load = (own, nuts = 0) => {
    const e = a.engine;
    const taken = e.finds.reduce((n, f, i) => ('123'.includes(f.what) && own & (1 << (f.what - 1)) ? n | (1 << i) : n), 0);
    e.load([3, 0, taken >>> 0, 3, 1, 0, 0, 0, nuts, 0, 7, 0, 0, 0, 63], 5);
    a.begin();
    a.lessons.learned = new Set(Object.keys(K.LESSONS));
    a.tips = new Set(['station', 'field', 'field2', 'drop', 'bounce', 'mend', 'fizz', 'empty']);
  };
  window.put = (c, r) => a.engine.e.kip_put(a.engine.game, c, r);
  window.go = (n, bits = 0) => { a.input.bits = () => bits; for (let i = 0; i < n; i++) { a.playing = true; if (a.screen) a.close(); a.step(); } a.playing = false; };
  a.playing = false;
});

// Every place that opens later: stand near it without the move, on the nearest floor, and jump six times.
const found = await page.evaluate(() => {
  const a = K.app;
  const e = a.engine;
  const solid = (c, r) => [K.TILE.HULL, K.TILE.SLICK, K.TILE.LEDGE].includes(e.tile(c, r));
  const out = { seen: 0, all: 0, wrong: [] };
  for (const g of K.GATES) {
    const [move, from, to, row] = g;
    // Somebody who has everything that comes before it.
    const own = move - 1;
    let spot = null;
    let best = 99;
    for (let r = row + 1; r <= row + 8; r++) for (let c = from - 4; c <= to + 4; c++) {
      if (!solid(c, r + 1) || solid(c, r) || solid(c, r - 1)) continue;
      if (K.GATES.some(([m, x0, x1, y]) => m >= move && r === y && c >= x0 && c <= x1)) continue;
      const far = Math.max(0, from - c, c - to) + (r - row) * 0.4;
      if (far < best) { best = far; spot = [c, r]; }
    }
    if (!spot) continue;
    a.ways.forget();
    load(own);
    put(...spot);
    go(20);
    // Whatever lives there is not what this is about.
    const read = e.read.bind(e);
    e.read = () => { const s = read(); s.foes = s.foes.map((f) => ({ ...f, x: -999, y: -999 })); return s; };
    let thought = null;
    for (let i = 0; i < 6; i++) { go(14, K.BUTTON.JUMP); thought ||= a.painter.thought?.what; go(46); thought ||= a.painter.thought?.what; }
    e.read = read;
    // Where the only place to stand is deadly, or gives way, somebody has other worries.
    if (a.now.dead || a.now.wet || a.now.room === 19 || Math.abs(a.now.x / 16 - spot[0]) > 9 || a.now.y / 16 - spot[1] > 1.5) continue;
    out.all++;
    const [pin] = a.ways.pins;
    if (!pin) { out.wrong.push(`nothing at ${g} from ${spot}`); continue; }
    if (!(pin[0] >= move)) out.wrong.push(`${pin} for ${g}`); else out.seen++;
  }
  return out;
});
check(found.seen === found.all && found.all > 10, `somebody jumps at ${found.all} walls without the move, and ${found.seen} times Kipinä knows what is missing ${found.wrong.join(' | ')}`);

const story = await page.evaluate(() => {
  const a = K.app;
  const [move, from, to, row] = K.GATES.find((g) => g[0] === 1);
  a.ways.forget();
  load(0);
  a.ways.pin(1, (from + to) / 2, row);
  a.ways.pin(2, 104, 25);
  a.ways.pin(4, 90, 14);
  a.ways.pin(21, a.engine.frost.col, a.engine.frost.row);
  a.painter.think('kick', true);
  go(40);
  a.painter.frame(a.was, a.now, 1);
  return { pins: a.ways.pins.length, at: [Math.round((from + to) / 2), row] };
});
await shot('thought');
await page.evaluate(() => { K.app.playing = true; K.app.map(); });
await page.waitForTimeout(300);
await shot('map-before');
const gold = await page.evaluate((at) => {
  const a = K.app;
  a.close();
  load(1, 60);
  a.ways.look(a.now);
  a.playing = true;
  a.map();
  return a.ways.pins.filter(([m]) => a.ways.has(a.now, m)).length;
}, story.at);
await page.waitForTimeout(300);
await shot('map-after');
check(story.pins === 4 && gold === 1, `four places are on the map, and ${gold} of them is golden with the claws`);
const gone = await page.evaluate(([c, r]) => { const a = K.app; a.close(); put(c, r); go(40); return a.ways.pins.filter(([m]) => m === 1).length; }, story.at);
check(gone === 0, 'whoever gets there needs the pin no more');
const shop = await page.evaluate(() => {
  const a = K.app;
  load(3, 10);
  a.met = 1;
  const { post } = a.engine;
  put(post.col - 2, post.row);
  go(40);
  a.painter.thought = null;
  const read = a.engine.read.bind(a.engine);
  a.engine.read = () => { const s = read(); s.nuts = 55; return s; };
  go(40);
  a.engine.read = read;
  a.painter.frame(a.was, a.now, 1);
  return JSON.stringify(a.painter.thought?.what);
});
await shot('shop');
check(/nuts/.test(shop || ''), `with enough nuts for something, Kipinä thinks of the post office: ${shop}`);
check(!problems.length, `no console errors ${problems.join(' | ')}`);
await close();
process.exit(failed ? 1 : 0);

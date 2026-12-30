// Checks what the page does in corners that a normal run never visits: the rules stopping, an ending
// seen twice, a lost picture, the sound switch.   node tools/play/corners.mjs
import { open } from './browser.mjs';
const { page, problems, close } = await open();
let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const state = () => page.evaluate(() => ({ screen: K.app.screen, playing: K.app.playing, room: K.app.now?.room, tip: document.getElementById('tip').textContent, shown: document.getElementById('tip').classList.contains('show') }));
const wait = (ms) => page.waitForTimeout(ms);

// The first two panels of the story are there before the rooms are.
await page.click('#new'); await page.click('#brave'); await wait(150);
check(await page.isVisible('#panel'), 'the story starts at once');
await page.click('#skip'); await wait(400);

// The rules stop: back to the last save, with a word about it.
await page.evaluate(() => { K.app.engine.tick = () => { delete K.app.engine.tick; throw new Error('made up for this check'); }; });
await wait(500);
let s = await state();
check(s.playing && !s.screen && s.shown && /slipped/.test(s.tip), `the game goes on after the rules stop (${JSON.stringify(s)})`);

// A new game does not begin with the last one's note.
await page.evaluate(() => { K.app.start(false); });
s = await state();
check(!s.shown, 'a new game starts without an old note');

// Endings: the first plays, a visit does not, and the whole log brings the last letter.
const bridge = async (taken, flags) => {
  await page.evaluate(([taken, flags]) => {
    const a = K.app;
    const bits = a.engine.finds.reduce((all, f, i) => ('123'.includes(f.what) || (f.what === '*' && taken) ? all | (1 << i) : all), 0);
    const pod = a.engine.stations.findIndex((m) => { const r = K.RECTS[8]; return m.col * 16 > r.x && m.col * 16 < r.x + r.w && m.row * 16 > r.y && m.row * 16 < r.y + r.h; });
    a.goOn([3, 0, bits, pod, 0xffff, 5000, 0, flags, 0, 0, 0x7ffffff, 0, 0, 0, 1 << pod]);
    a.react({ what: K.EV.DAWN, x: 0, y: 0, value: flags & 4 ? 1 : 0 }, a.now);
  }, [taken, flags]);
  await wait(500);
  return (await state()).screen;
};
const click = async () => { let n = 0; let last = ''; while ((await state()).screen === 'story' && n < 12) { last = await page.textContent('#panel-text'); await page.click('#next'); await wait(450); n++; } return { n, last }; };
await page.evaluate(() => { K.app.told = null; });
check(await bridge(false, 26) === 'story', 'the first ending plays');
// The end after the happy end: the music stops, somebody knocks, and the last screen says where to write.
await page.evaluate(() => { window.played = []; const { sound } = K.app; const fx = sound.fxPlay.bind(sound); sound.fxPlay = (n) => { window.played.push(n); fx(n); }; });
const first = await click();
check(/I will get it/.test(first.last), `Tuuli has the last word (${first.last.trim().slice(0, 40)})`);
check(await page.evaluate(() => window.played.includes('knocks') && !K.app.sound.now), 'three knocks, and no music');
const asked = await page.evaluate(() => {
  const real = window.open;
  const to = [];
  window.open = (url) => { to.push(url); return null; };
  document.getElementById('write').click();
  window.open = real;
  return { to, says: document.getElementById('end-where').textContent, first: document.activeElement.id, screen: K.app.screen };
});
check(asked.to.length === 1 && asked.to[0] === 'https://github.com/mkorpela/kipina/issues', `"Write back" goes to ${asked.to}`);
check(/kept that page shut.*github.com.mkorpela.kipina.issues/.test(asked.says) && asked.screen === 'end', 'and says the address when the browser opens nothing');
check(asked.first === 'again' || asked.first === 'write', 'the game goes on unless somebody chooses to write');
check((await state()).screen === 'end' && await page.isVisible('#end-hint'), `it ends on the last screen, which tells what is missing (${first.n} panels)`);
await page.click('#again'); await wait(700);
check(await page.evaluate(() => K.app.playing && !!K.app.sound.now), 'the music comes back for whoever stays');
check(await bridge(false, 30) === null, 'after that it is only a visit');
check(await bridge(true, 30) === 'story', 'with the whole log the ending plays again');
const second = await click();
check(second.n === first.n + 1 && !await page.isVisible('#end-hint'), `with one more letter (${second.n} panels)`);
check(await bridge(true, 30) === null, 'and only once');
await page.evaluate(() => { K.app.told = null; });
check(await bridge(false, 30) === 'story', 'an ending that was cut off can be seen again');
await click();

// The sound switch says what it does, and moving a slider brings the sound back.
await page.evaluate(() => { K.app.quit(); });
await page.click('#mute');
check(await page.textContent('#mute') === 'Turn sound on' && await page.evaluate(() => K.options.mute), 'the sound can be turned off');
await page.evaluate(() => { const e = document.getElementById('o-music'); e.value = 50; e.dispatchEvent(new Event('input')); });
check(await page.evaluate(() => !K.options.mute), 'moving a slider turns it on');

// "How it was made" can be read with a controller or the arrow keys.
await page.evaluate(() => K.app.title()); await page.click('#title-made'); await wait(300);
const read = [];
for (let i = 0; i < 12; i++) { await page.keyboard.press('ArrowDown'); await wait(60); read.push(await page.evaluate(() => document.activeElement.textContent.slice(0, 24) || document.activeElement.id)); }
check(new Set(read).size >= 6, `the arrows go through the page (${[...new Set(read)].join(' | ')})`);
await page.keyboard.press('Escape'); await wait(100);
check((await state()).screen === 'title', 'and out of it');

// A picture that does not come is asked for again, and then the player is told.
const seen = problems.length;
check(await page.evaluate(async () => (await new K.Art().load(['not-there']))[0] === null), 'a missing picture is reported');
await page.evaluate(() => { const { art } = K.app; art.whole = false; art.rest = Promise.reject(new Error('made up')); K.app.whenDrawn(() => {}); });
await wait(100);
check(await page.isVisible('#loading') && /pictures/.test(await page.textContent('#loading p')), 'the player is told when pictures are missing');
const others = problems.slice(0, seen).filter((p) => !/made up for this check/.test(p));
check(!others.length, `nothing else went wrong ${others.join(' ')}`);
await close();
process.exit(failed ? 1 : 0);

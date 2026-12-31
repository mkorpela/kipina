// Checks every story panel, every screen and the touch controls on small phones.
//   node tools/play/small.mjs [folder for pictures]
import { mkdirSync } from 'node:fs';
import { open } from './browser.mjs';

const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
// What a page gets once the browser's own bars are drawn, and how much of it lies under a notch: [wide, high, sides, bottom].
const SIZES = {
  'se-up': [375, 547], 'se-side': [667, 325], 'se-side-full': [667, 375], 'se1-up': [320, 454], 'se1-side': [568, 232],
  'pro-tabs-side': [874, 284, 62, 21], 'pro-up': [402, 660], 'mini-side': [812, 293, 50, 21], 'android-up': [360, 612], 'android-side': [740, 290], 'tablet-up': [768, 950], 'computer': [1280, 720],
};
let failed = 0;
const lines = [];

// Runs in the page. Says what is wrong with the screen that is open now.
const look = () => {
  const bad = [];
  const id = K.app.screen;
  const root = $(id);
  const seen = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const name = (e) => e.id || e.className || e.tagName;
  const side = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-l')) || 0;
  const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  if (root.scrollWidth > root.clientWidth + 1) bad.push('wider than the screen');
  const taps = [...root.querySelectorAll('button')].filter(seen);
  for (const b of taps) {
    b.scrollIntoView({ block: 'nearest' });
    const r = b.getBoundingClientRect();
    if (r.left < side - 1 || r.right > innerWidth - side + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push(`${name(b)} sticks out`);
    if (r.height < 40) bad.push(`${name(b)} is only ${Math.round(r.height)} high`);
    if (!b.disabled && !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) bad.push(`${name(b)} is covered`);
    for (const c of taps) if (c !== b && !c.matches('.back') && !b.matches('.back') && over(r, c.getBoundingClientRect())) bad.push(`${name(b)} lies on ${name(c)}`);
  }
  // Back stays in sight on long pages. At their end it must not hide any words.
  const back = root.querySelector('.sheet > .back');
  if (back && seen(back)) {
    root.scrollTop = root.scrollHeight;
    const b = back.getBoundingClientRect();
    const words = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const t = words.currentNode;
      if (back.contains(t) || !t.data.trim()) continue;
      const line = document.createRange();
      line.selectNodeContents(t);
      if ([...line.getClientRects()].some((r) => r.width && over(b, r))) bad.push(`Back hides "${t.data.trim().slice(-24)}"`);
    }
  }
  if (id === 'story') {
    const row = root.querySelector('.row').getBoundingClientRect();
    const text = $('panel-text');
    const t = text.getBoundingClientRect();
    const p = $('panel-art').getBoundingClientRect();
    const scrolls = [text, $('panel')].some((e) => e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY === 'auto');
    if (!scrolls && t.bottom > row.top + 1 && t.right > row.left + 1 && t.left < row.right - 1) bad.push('the words lie on the buttons');
    if (!scrolls && (t.top < -1 || t.bottom > innerHeight + 1)) bad.push('the words are cut off');
    if (!scrolls && text.scrollHeight > text.clientHeight + 1) bad.push('the words are longer than their box');
    if (scrolls) bad.push(`(the words scroll: ${text.textContent.length} letters)`);
    if (p.width) {
      if (p.left < side - 1 || p.right > innerWidth - side + 1 || p.top < -1 || p.bottom > innerHeight + 1) if (!scrolls) bad.push('the picture is cut off');
      if (over(p, row)) bad.push('the picture lies on the buttons');
      if (innerWidth <= 900 && Math.min(innerWidth, innerHeight) < 500 && over(p, t) && Math.min(p.bottom, t.bottom) - Math.max(p.top, t.top) > 8 && Math.min(p.right, t.right) - Math.max(p.left, t.left) > 8) bad.push('the words lie on the picture');
      if (Math.min(innerWidth, innerHeight) < 500 && p.width * p.height < innerWidth * innerHeight * 0.2) bad.push(`the picture is small: ${Math.round(p.width)} by ${Math.round(p.height)}`);
      if (innerWidth < 500 && Math.abs(p.left + p.right - innerWidth) > 4) bad.push('the picture is not in the middle');
    }
  }
  return bad;
};

async function size(phone, [width, height, sides = 0, bottom = 0]) {
  const { page, problems, close } = await open({ width, height, phone: true, scale: out ? 2 : 1 });
  if (sides) await page.addStyleTag({ content: `:root { --safe-l: ${sides}px !important; --safe-r: ${sides}px !important; --safe-b: ${bottom}px !important; }` });
  const say = (what, bad) => { const real = bad.filter((b) => !b.startsWith('(')); failed += real.length; if (bad.length) lines.push(`${real.length ? 'FAIL' : 'note'} ${phone} ${what}: ${bad.join(', ')}`); };
  const shot = async (n) => { if (out) await page.screenshot({ path: `${out}/${phone}-${n}.jpg`, type: 'jpeg', quality: 85 }); };
  const check = async (what, ms = 120) => { await page.waitForTimeout(ms); say(what, await page.evaluate(look)); await shot(what); };

  await check('title', 500);
  await page.evaluate(() => { K.app.savedGame = () => [2]; $('full').hidden = false; $('go-on').hidden = false; });
  await check('title-saved');
  await page.evaluate(() => { delete K.app.savedGame; $('replace').hidden = false; K.app.open('choose'); });
  await check('choose');
  await page.evaluate(() => K.app.open('bigger'));
  await check('bigger');
  // Every panel of the story, with the longest words each can have.
  const panels = await page.evaluate(async () => {
    const gift = (g) => ({ ...g, head: g.name, boom: g.sound, gift: true });
    window.panels = [...K.INTRO.map((p, i) => [`intro${i + 1}`, p]), ...Object.entries(K.GIFTS).filter(([, g]) => g.art).map(([k, g]) => [`gift-${k}`, gift(g)]), ...Object.entries(K.GAVE).filter(([, g]) => g.art).map(([k, g]) => [`gave-${k}`, gift(g)]), ...K.PAGES.map((p, i) => [`page${i + 1}`, { ...p, page: `Page ${i + 1} of 8` }]),
      ...K.ENDING.map((p, i) => [`end${i + 1}`, p]), ['foxes', K.ENDING_17], ...K.OUTSIDE.map((p, i) => [`outside${i + 1}`, p]), ['secret', { ...K.SECRET, text: K.SECRET.text.replace('We are keeping', `${K.SECRET_UNTO}We are keeping`) }], ['letter', { letter: true }]];
    await Promise.all(window.panels.map(([, p]) => p.art && K.app.art.get(p.art)));
    return window.panels.map(([n]) => n);
  });
  for (const [i, n] of panels.entries()) {
    await page.evaluate(async (i) => { const p = window.panels[i][1]; K.app.tell([p, p], () => {}, i < K.INTRO.length); await new Promise((ok) => setTimeout(ok, 30)); const a = $('panel-art'); if (p.art && !a.complete) await new Promise((ok) => { a.onload = ok; }); }, i);
    await check(n, out ? 520 : 60);
  }
  // A game in the middle, and its screens.
  await page.evaluate(() => { K.app.story = null; K.app.goOn([2, 7, 0xffff, 2, 0xffff, 90000, 3, 0, 0, 57, 0x3ffff, 2, 0, 0, 0x3f]); K.app.tipUntil = 0; });
  for (const [n, run] of [['pause', () => K.app.open('pause')], ['options', () => K.app.settings()], ['how', () => K.app.controls()], ['map', () => K.app.map()], ['log', () => K.app.log()],
    ['shop', () => K.app.shop()], ['ease', () => K.app.open('ease')], ['made', () => K.app.made()], ['end', () => K.app.theEnd(K.app.now, 5)],
    ['book', () => { K.app.seen = new Set(K.BOOK.map((b) => b.id)); K.app.book(); }],
    ...['12', '13', '17', '18', '19', 'tube'].map((id) => [`card-${id}`, `(() => { const a = K.app; a.close(); a.cards = new Set(); a.now = { ...a.now, room: ${+id || 2} }; a.playing = true; a.card(${id === 'tube' ? "'tube'" : id}, 0); for (const l of a.later) l.run(); a.later = []; })()`])]) {
    await page.evaluate(run);
    await check(n, 450);
  }
  // The names of the keys stay inside their sheet, whatever the player holds.
  for (const what of ['keys', 'xbox', 'playstation', 'nintendo', 'touch']) {
    say(`how, ${what}`, await page.evaluate((what) => {
      K.app.input.device = what;
      K.app.controls();
      const edge = $('how-list').parentNode.getBoundingClientRect().right - 8;
      return [...$('how-list').querySelectorAll('kbd')].filter((e) => e.getBoundingClientRect().right > edge).map((e) => `"${e.textContent}" sticks out of the sheet`);
    }, what));
  }
  // The controls over the game.
  await page.evaluate(() => { K.app.close(); $('b-dash').hidden = false; });
  await page.waitForTimeout(300);
  say('controls', await page.evaluate(() => {
    const bad = [];
    const box = (id) => { const e = $(id); const b = e.getBoundingClientRect(); return b.width && getComputedStyle(e).display !== 'none' ? [id, b, ['stick', 'b-jump', 'b-strike', 'b-dash', 'b-spark'].includes(id)] : null; };
    const all = ['stick', 'b-jump', 'b-strike', 'b-dash', 'b-spark', 't-map', 't-pause', 'turn'].map(box).filter(Boolean);
    for (const [i, [a, p, round]] of all.entries()) {
      if (p.left < 0 || p.right > innerWidth || p.top < 0 || p.bottom > innerHeight) bad.push(`${a} sticks out`);
      for (const [b, q, round2] of all.slice(i + 1)) {
        const dx = Math.abs(p.x + p.width / 2 - q.x - q.width / 2);
        const dy = Math.abs(p.y + p.height / 2 - q.y - q.height / 2);
        if (round && round2 ? Math.hypot(dx, dy) < (p.width + q.width) / 2 - 1 : dx < (p.width + q.width) / 2 - 1 && dy < (p.height + q.height) / 2 - 1) bad.push(`${a} lies on ${b}`);
      }
    }
    return bad;
  }));
  await shot('play');
  // Every hint, with its picture and its words, stays clear of the buttons and of the first lamps of health.
  for (const id of ['station', 'drop', 'bounce', 'mend', 'fizz', 'empty', 'field', 'field2', 'crackle']) {
    say(`the hint ${id}`, await page.evaluate(async (id) => {
      const text = { mend: K.TIP_MEND, fizz: K.TIP_FIZZ, empty: K.TIP_EMPTY, field: K.TIP_FIELD[0], field2: K.TIP_FIELD[1], crackle: K.TIP_EEL }[id] || K.TIPS.find((t) => t.id === id).text;
      const e = $('tip');
      e.style.transition = 'none';
      K.app.note(text, 380, K.TIP_PICTURES[id]);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const b = e.getBoundingClientRect();
      const st = $('stage').getBoundingClientRect();
      const k = (st.width / K.VIEW_W) * K.app.painter.small;
      const all = { Map: $('t-map').getBoundingClientRect(), Pause: $('t-pause').getBoundingClientRect(), 'the stick': $('stick').getBoundingClientRect(), Jump: $('b-jump').getBoundingClientRect(), Swipe: $('b-strike').getBoundingClientRect(), Dash: $('b-dash').getBoundingClientRect(), Spark: $('b-spark').getBoundingClientRect(), 'the health': { left: st.left, top: st.top, right: st.left + 88 * k, bottom: st.top + 24 * k } };
      const bad = b.left < 0 || b.right > innerWidth || b.top < 0 ? ['sticks out'] : [];
      for (const [n, r] of Object.entries(all)) if (r.right > r.left && Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1) bad.push(`lies on ${n} (${[b.left, b.right, b.top, b.bottom, r.left, r.right, r.top, r.bottom].map(Math.round)})`);
      const rail = K.app.painter.railSize(14);
      if (!document.body.classList.contains('tall') && b.left < st.left + rail.right * k && b.top < st.top + rail.low * k) bad.push('lies on the bulbs of health');
      if (b.height > innerHeight * 0.52) bad.push(`is ${Math.round(b.height)} of ${innerHeight} high`);
      return bad;
    }, id));
    if (['drop', 'crackle'].includes(id)) await shot(`hint-${id}`);
  }
  await page.evaluate(() => { K.app.tipUntil = 0; $('tip').classList.remove('show'); });
  // The same for the longest thing that the loudspeakers say, with as many bulbs as there can be.
  say('the loudspeaker', await page.evaluate(async () => {
    const a = K.app;
    const e = $('speaker');
    e.style.transition = 'none';
    const s = { ...a.now, hp: 9, maxHp: 14 };
    a.painter.frame(s, s, 1);
    e.querySelector('b').textContent = Object.values(K.SPEAKER).sort((p, q) => q.length - p.length)[0];
    e.querySelector('i').textContent = '';
    e.classList.add('show');
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const b = e.getBoundingClientRect();
    const bad = b.left < 0 || b.right > innerWidth || b.top < 0 ? ['sticks out'] : [];
    for (const id of ['t-map', 't-pause', 'b-dash', 'b-jump', 'b-strike', 'b-spark', 'stick']) {
      const r = $(id).getBoundingClientRect();
      if (r.right > r.left && Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1) bad.push(`lies on ${id}`);
    }
    const st = $('stage').getBoundingClientRect();
    const k = (st.width / K.VIEW_W) * a.painter.small;
    const rail = a.painter.railSize(14);
    if (!document.body.classList.contains('tall') && b.left < st.left + rail.right * k && b.top < st.top + rail.low * k) bad.push('lies on the bulbs of health');
    return bad;
  }));
  await shot('speaker');
  await page.evaluate(() => { $('speaker').classList.remove('show'); });
  // The fox is in sight at both ends of the first room, and not under the controls.
  if (width > height) {
    for (const end of ['start', 'end']) {
      say(`the fox at the ${end}`, await page.evaluate((end) => {
        const a = K.app;
        a.start(false);
        a.playing = false;
        const r = K.RECTS[a.now.room];
        const x = end === 'start' ? a.now.x : r.x + r.w - 40;
        const s = { ...a.now, x, camX: end === 'start' ? r.x : r.x + r.w - K.VIEW_W, face: end === 'start' ? 1 : -1 };
        a.painter.frame(s, s, 1);
        const b = $('stage').getBoundingClientRect();
        const at = b.left + ((x + 5 - a.painter.cam.x) / K.VIEW_W) * b.width;
        const [p, q] = ['stick', 'buttons'].map((id) => $(id).getBoundingClientRect());
        return at < p.right || at > q.left ? [`is at ${Math.round(at)}, under the controls: ${Math.round(p.right)} to ${Math.round(q.left)}`] : [];
      }, end));
      await shot(`fox-${end}`);
    }
  }
  // At the start the name of the room, the first sign and the meters are all there at once.
  await page.evaluate(() => { K.app.start(false); K.app.close(); K.app.playing = true; });
  await page.waitForFunction(() => K.app.painter.lesson?.box && K.app.painter.lesson.age > 8);
  await page.waitForTimeout(450);
  say('the first moment', await page.evaluate(() => {
    const p = K.app.painter;
    const st = $('stage').getBoundingClientRect();
    const k = st.width / K.VIEW_W;
    const box = ([x, y, w, h], by = k) => ({ left: st.left + x * by, top: st.top + y * by, right: st.left + (x + w) * by, bottom: st.top + (y + h) * by });
    const name = $('caption').getBoundingClientRect();
    const all = { 'the sign': box(p.lesson.box), 'the meters': box([0, 0, 88, 50], k * p.small), 'Map': $('t-map').getBoundingClientRect(), 'Pause': $('t-pause').getBoundingClientRect(), 'the stick': $('stick').getBoundingClientRect() };
    const bad = +getComputedStyle($('caption')).opacity < 0.5 ? ['the name of the room is not shown'] : [];
    for (const [n, b] of Object.entries(all)) if (b.right > b.left && Math.min(name.right, b.right) - Math.max(name.left, b.left) > 1 && Math.min(name.bottom, b.bottom) - Math.max(name.top, b.top) > 1) bad.push(`the name of the room lies on ${n}`);
    return bad;
  }));
  await shot('first');
  say('page', problems);
  await close();
}

async function touches() {
  const { page, problems, close } = await open({ width: 667, height: 325, phone: true });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const mid = (id) => page.evaluate((id) => { const b = $(id).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width / 2]; }, id);
  const tap = async (x, y, id = 1) => { await touch('touchStart', [[x, y, id]]); await touch('touchEnd', []); };
  const say = (ok, what) => { if (!ok) { failed++; lines.push(`FAIL touch: ${what}`); } };
  await page.evaluate(() => {
    window.free = [];
    for (const type of ['touchstart', 'touchend']) addEventListener(type, (e) => { if (!e.defaultPrevented) free.push(`${type} on ${e.target.id || e.target.tagName}`); });
  });
  const left = () => page.evaluate(() => { const f = window.free; window.free = []; return f; });
  // Quick taps on Next all count, and the browser never sees two in a row, which it would take for a zoom.
  await page.evaluate(() => K.app.fresh(false));
  await page.waitForTimeout(700);
  await left();
  const [nx, ny] = await mid('next');
  for (let i = 0; i < 3; i++) { await tap(nx, ny); await page.waitForTimeout(110); }
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => K.app.story?.at);
  say(at === 3, `three quick taps on Next went to panel ${at + 1}, not 4`);
  const seen = (await left()).filter((l) => l.startsWith('touchend'));
  say(seen.length <= 1, `quick taps in a menu left to the browser: ${seen}`);
  await page.evaluate(() => $('skip').click());
  await page.waitForFunction(() => K.app.playing && !K.app.screen);
  await page.waitForTimeout(500);
  await left();
  // Hammering Jump, the picture and the empty side during play.
  const [jx, jy, jr] = await mid('b-jump');
  for (const [x, y] of [[jx, jy], [333, 150], [333, 40], [650, 160], [jx, jy]]) for (let i = 0; i < 3; i++) { await tap(x, y); await page.waitForTimeout(60); }
  const loose = await left();
  say(!loose.length, `left to the browser during play: ${[...new Set(loose)].join(', ')}`);
  say(await page.evaluate(() => visualViewport.scale) === 1, 'the page was zoomed');
  // A near miss of Jump still jumps.
  const bits = () => page.evaluate(() => K.app.input.touch);
  await touch('touchStart', [[jx, jy - jr - 14, 1]]);
  say(await bits() & 16, 'a near miss of Jump does nothing');
  await touch('touchEnd', []);
  say(await bits() === 0, 'Jump stays down');
  // The thumb may land beside the stick, go far and turn back at once.
  const [sx, sy, sr] = await mid('stick');
  await touch('touchStart', [[sx + sr + 50, sy, 1]]);
  say(await bits() === 2, `right of the stick gives ${await bits()}, not walking right`);
  await touch('touchMove', [[sx + sr + 120, sy, 1]]);
  await touch('touchMove', [[sx + sr + 20, sy, 1]]);
  say(await bits() === 1, `turning back gives ${await bits()}, not walking left`);
  await touch('touchEnd', []);
  await page.waitForTimeout(60);
  const [hx] = await mid('stick');
  say(await bits() === 0 && Math.abs(hx - sx) < 1, 'the stick does not come back');
  // Three falls on Brave: Gentle is offered once, keeps everything, and can be undone.
  const falls = await page.evaluate(async () => {
    const a = K.app;
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    // Two lamps that are not on the bridge, where the Warden puts them out.
    const lamps = 3 << 10;
    const save = [2, 1, a.now.taken, 0, 3, 5000, 0, 64, 0, 57, lamps, 2, 0, 0, 1];
    a.goOn(save);
    const offers = [];
    for (let i = 1; i <= 4; i++) { a.now.deaths = i; a.ease(a.now); offers.push(a.screen); if (a.screen && i > 3) a.close(); if (i === 3) { await wait(400); $('ease-yes').click(); } }
    const kept = a.engine.save();
    const gentle = { max: a.now.maxHp, sturdy: a.now.sturdy };
    a.settings();
    const word = $('o-courage').textContent;
    $('o-courage').click();
    return { offers, gentle, word, back: a.now.maxHp, same: [2, 4, 8, 9, 10, 11, 12, 14].every((i) => kept[i] === a.engine.save()[i]) && kept[9] === 57 && kept[10] === lamps && kept[3] === 0 };
  });
  say(JSON.stringify(falls) === JSON.stringify({ offers: [null, null, 'ease', null], gentle: { max: 7, sturdy: 1 }, word: 'Switch to Brave', back: 4, same: true }), `falls: ${JSON.stringify(falls)}`);
  say(!problems.length, problems.join(' | '));
  await close();
}

await Promise.all([...Object.entries(SIZES).map(([n, s]) => size(n, s)), touches()]);
console.log(lines.sort().join('\n') || 'nothing wrong');
console.log(failed ? `${failed} wrong` : `all ok on ${Object.keys(SIZES).length} screens`);
process.exit(failed ? 1 : 0);

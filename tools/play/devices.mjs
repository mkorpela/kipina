// Checks touch on phone-sized screens, three makes of controller, the keyboard, and saving.
//   node tools/play/devices.mjs [folder for pictures]
import { mkdirSync } from 'node:fs';
import { open } from './browser.mjs';

const out = process.argv[2] || 'out/devices';
mkdirSync(out, { recursive: true });
let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const state = (page) => page.evaluate(() => { const s = K.app.now; return s && { x: s.x, y: s.y, vx: s.vx, vy: s.vy, strike: s.strike, room: s.room, screen: K.app.screen, playing: K.app.playing, device: K.app.input.device, brand: K.app.input.brand }; });

// Wait for so many milliseconds of play: counted in pictures drawn, so that a busy computer does not
// make the page miss a button.
const pause = (page, ms) => page.evaluate((n) => new Promise((ok) => { const next = () => { if (n-- > 0) requestAnimationFrame(next); else ok(); }; next(); }), Math.ceil(ms / 16.7));

// The most speed up, and the most speed sideways while rising, in the next third of a second. One look
// could come too late on a busy computer, or while the fox still stands against a ledge.
const rise = (page) => page.evaluate(() => new Promise((ok) => { let n = 20; let best = 0; let vx = 0; const next = () => { const s = K.app.now; best = Math.min(best, s.vy); if (s.vy < -1) vx = Math.max(vx, s.vx); if (n-- > 0) requestAnimationFrame(next); else ok({ vx, vy: best }); }; next(); }));

async function phone(name, width, height) {
  const { page, problems, close } = await open({ width, height, phone: true, scale: 2 });
  const shot = (n) => page.screenshot({ path: `${out}/${name}-${n}.jpg`, type: 'jpeg', quality: 80 });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const mid = async (sel) => { const b = await page.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await shot('title');
  await page.tap('#new'); await pause(page, 200); await shot('choose');
  await page.tap('#brave'); await pause(page, 900); await shot('intro');
  await page.tap('#skip'); await pause(page, 700); await shot('play');
  const from = await state(page);
  check(from.device === 'touch', `${name}: knows it is a touch screen`);
  const [sx, sy] = await mid('#stick');
  const [jx, jy] = await mid('#b-jump');
  await touch('touchStart', [[sx, sy, 1]]);
  await touch('touchMove', [[sx + 45, sy, 1]]);
  await pause(page, 350);
  const ran = await state(page);
  check(ran.x > from.x + 20, `${name}: the stick walks (${from.x.toFixed(0)} to ${ran.x.toFixed(0)})`);
  await touch('touchStart', [[sx + 45, sy, 1], [jx, jy, 2]]);
  const up = await rise(page);
  check(up.vy < -1 && up.vx > 1, `${name}: jumps while walking (${up.vx.toFixed(1)}, ${up.vy.toFixed(1)})`);
  await shot('jump');
  await touch('touchEnd', []);
  await pause(page, 700);
  const rest = await state(page);
  check(Math.abs(rest.vx) < 0.1, `${name}: stops when let go`);
  await page.tap('#b-strike');
  await pause(page, 60);
  check((await state(page)).strike > 0, `${name}: swipes`);
  await page.tap('#t-map'); await pause(page, 300); await shot('map');
  check((await state(page)).screen === 'map', `${name}: the map button works`);
  const wide = await page.evaluate(() => [...document.querySelectorAll('#map *, #pad .b, #corner button')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1); }).map((e) => e.id || e.tagName));
  check(!wide.length, `${name}: nothing sticks out sideways ${wide}`);
  await page.tap('#map .back'); await pause(page, 150);
  await page.tap('#t-pause'); await pause(page, 200); await shot('pause');
  await page.tap('#to-options'); await pause(page, 200); await shot('options');
  await page.tap('#options .back');
  await page.tap('#to-how'); await pause(page, 200); await shot('how');
  // Pages and gifts, through made-up moments.
  await page.evaluate(() => { K.app.playing = true; K.app.tell([{ ...K.PAGES[0], page: 1 }]); });
  await pause(page, 900); await shot('page');
  await page.evaluate(() => K.app.tell([{ ...K.GIFTS[1], head: K.GIFTS[1].name, boom: K.GIFTS[1].sound, gift: true }]));
  await pause(page, 900); await shot('gift');
  await page.evaluate(() => K.app.tell([{ letter: true }]));
  await pause(page, 700); await shot('letter');
  check(!problems.length, `${name}: no console errors ${problems.join(' | ')}`);
  await close();
}

async function controller(id, brand, jumpName) {
  const { page, problems, close } = await open();
  await page.evaluate((id) => {
    const pad = { id, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), timestamp: 0 };
    window.pad = pad;
    navigator.getGamepads = () => [pad, null, null, null];
    dispatchEvent(new Event('gamepadconnected'));
  }, id);
  const press = async (n, ms = 90) => { await page.evaluate((n) => { pad.buttons[n] = { pressed: true, touched: true, value: 1 }; }, n); await pause(page, ms); await page.evaluate((n) => { pad.buttons[n] = { pressed: false, touched: false, value: 0 }; }, n); await pause(page, 130); };
  const yes = brand === 'nintendo' ? 1 : 0;
  await press(13); // down
  check(await page.evaluate(() => document.activeElement.id) !== 'new', `${brand}: the d-pad moves through the menu`);
  await press(12);
  await press(yes); // New game
  check(await page.evaluate(() => K.app.screen) === 'choose', `${brand}: the yes button picks`);
  await press(yes === 1 ? 0 : 1);
  check(await page.evaluate(() => K.app.screen) === 'title', `${brand}: the no button goes back`);
  await press(yes); await press(yes); await pause(page, 600);
  for (let i = 0; i < 8 && await page.evaluate(() => K.app.screen); i++) { await press(yes); await pause(page, 350); }
  const from = await state(page);
  check(from.playing && !from.screen, `${brand}: the intro can be read through to the game`);
  check(from.device === 'pad' && from.brand === brand, `${brand}: recognised as ${from.device} ${from.brand}`);
  await page.evaluate(() => { pad.axes[0] = 0.9; }); await pause(page, 350);
  const ran = await state(page);
  check(ran.x > from.x + 20, `${brand}: the stick walks`);
  await page.evaluate(() => { pad.axes[0] = 0; }); await pause(page, 250);
  await page.evaluate(() => { pad.buttons[0] = { pressed: true, touched: true, value: 1 }; });
  check((await rise(page)).vy < -1, `${brand}: the bottom button jumps`);
  await page.evaluate(() => { pad.buttons[0] = { pressed: false, touched: false, value: 0 }; }); await pause(page, 700);
  await page.evaluate(() => { pad.buttons[2] = { pressed: true, touched: true, value: 1 }; }); await pause(page, 50);
  check((await state(page)).strike > 0, `${brand}: the left button swipes`);
  await page.evaluate(() => { pad.buttons[2] = { pressed: false, touched: false, value: 0 }; });
  await press(9); check(await page.evaluate(() => K.app.screen) === 'pause', `${brand}: the menu button pauses`);
  await press(9); check(!await page.evaluate(() => K.app.screen), `${brand}: and goes on`);
  await press(8); check(await page.evaluate(() => K.app.screen) === 'map', `${brand}: the other one opens the map`);
  await press(8);
  const name = await page.evaluate(() => K.app.input.name('jump'));
  check(name === jumpName, `${brand}: jump is called ${name}`);
  check(!problems.length, `${brand}: no console errors ${problems.join(' | ')}`);
  await close();
}

async function keyboard() {
  const { page, problems, close } = await open();
  await page.keyboard.press('Enter'); await pause(page, 150);
  await page.keyboard.press('ArrowRight'); await pause(page, 80);
  check(await page.evaluate(() => document.activeElement.id) === 'gentle', 'keyboard: arrows move through the menu');
  await page.keyboard.press('Enter'); await pause(page, 700);
  for (let i = 0; i < 8 && await page.evaluate(() => K.app.screen); i++) { await page.keyboard.press('Space'); await pause(page, 500); }
  check(await page.evaluate(() => K.app.now.maxHp) === 7, 'keyboard: Gentle has seven lamps');
  const from = await state(page);
  await page.keyboard.down('ArrowRight'); await pause(page, 500); await page.keyboard.up('ArrowRight');
  check((await state(page)).x > from.x + 40, 'keyboard: arrows walk');
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('Control'); await page.keyboard.up('ArrowRight'); await page.keyboard.up('Control'); await pause(page, 300);
  check(Math.abs((await state(page)).vx) < 0.1, 'keyboard: letting go counts while Ctrl is held');
  // Frames per second of the real clock, measured over two seconds.
  const clock = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => ok([K.app.now.frames, performance.now()]))));
  const [steps0, time0] = await clock(); await page.waitForTimeout(2000); const [steps1, time1] = await clock();
  const rate = ((steps1 - steps0) * 1000) / (time1 - time0);
  check(rate > 57 && rate < 63, `keyboard: the clock runs at ${rate.toFixed(1)} steps a second`);
  await page.evaluate(() => { K.app.saved = null; });
  await page.reload();
  await page.waitForFunction(() => K.app?.screen === 'title');
  check(await page.isVisible('#go-on'), 'saving: Continue is offered after closing the page');
  await page.click('#go-on'); await pause(page, 300);
  check((await state(page)).playing, 'saving: Continue goes back to the game');
  await page.keyboard.press('Escape'); await page.click('#leave'); await pause(page, 200);
  await page.evaluate(() => localStorage.setItem('kipina.save', '[9,9,9,9,9,9,9,9]'));
  await page.evaluate(() => { K.app.title(); }); await page.click('#go-on'); await pause(page, 200);
  check(await page.evaluate(() => K.app.screen) === 'title', 'saving: a broken save is refused and the title stays');
  check(!problems.length, `keyboard: no console errors ${problems.join(' | ')}`);
  await close();
}

// A phone that was used with a keyboard or a controller gets its touch controls back at a touch,
// and a pause made just before a guardian's picture arrives stays a pause.
async function mixed() {
  const { page, problems, close } = await open({ width: 844, height: 390, phone: true });
  await page.evaluate(() => { K.app.goOn([2, 0, 7, 8, 0x1ffff, 900, 0, 24, 0, 0, 0, 0, 0, 0, 0xffff]); });
  await page.keyboard.press('ArrowRight'); await pause(page, 100);
  check(!(await page.isVisible('#stick')), 'mixed: a keyboard hides the touch controls');
  await page.touchscreen.tap(400, 150); await pause(page, 100);
  check(await page.isVisible('#stick') && await page.isVisible('#t-pause'), 'mixed: a touch brings them back');
  await page.keyboard.press('KeyM'); await pause(page, 100);
  await page.tap('#map .back'); await pause(page, 100);
  check((await state(page)).screen === null, 'mixed: the first touch on a button counts');
  const splash = await page.evaluate(async () => {
    const a = K.app; const get = a.art.get.bind(a.art); let arrive;
    a.now = { ...a.now, fighting: 1 }; a.step = () => { for (const l of a.later) l.wait--; const due = a.later.filter((l) => l.wait <= 0); a.later = a.later.filter((l) => l.wait > 0); for (const l of due) l.run(); };
    a.art.get = () => new Promise((ok) => { arrive = ok; });
    a.meetGuardian(false); a.menu('pause'); arrive(); a.art.get = get;
    await new Promise((ok) => setTimeout(ok, 200)); const during = a.screen;
    a.menu('no'); await new Promise((ok) => setTimeout(ok, 400));
    return [during, a.screen];
  });
  check(splash.join() === 'pause,boss', `mixed: a late guardian picture waits for the pause to end (${splash})`);
  check(!problems.length, `mixed: no console errors ${problems.join(' | ')}`);
  await close();
}

// Choosing other keys: they work, are named in the prompts, survive a reload and can be undone.
async function rekey() {
  const { page, problems, close } = await open();
  const press = async (...keys) => { for (const k of keys) { await page.keyboard.press(k); await pause(page, 90); } };
  const change = async (nth, key) => { await page.click(`#how-list dd:nth-of-type(${nth}) button`); await pause(page, 60); await press(key); };
  await page.click('#title-how'); await page.click('#keys-change');
  await change(5, 'g'); await change(8, 'p');
  check(await page.evaluate(() => document.activeElement.textContent) === 'P', 'keys: the changed key keeps the focus');
  await page.screenshot({ path: `${out}/keys.jpg`, type: 'jpeg', quality: 80 });
  await change(6, 'Escape');
  check(await page.evaluate(() => K.NAMES.keys.strike) === 'X or J', 'keys: Escape changes nothing');
  await press('Escape');
  check(await page.evaluate(() => document.querySelector('#how-list kbd') && [...document.querySelectorAll('#how-list kbd')].map((k) => k.textContent).join()) === 'Arrow keys or A and D,G,X or J,E or F,P,M,Esc', 'keys: the list names them');
  await page.reload(); await page.waitForFunction(() => K.app?.screen === 'title');
  await page.evaluate(() => { K.app.goOn([2, 0, 3, 0, 1, 900, 0, 0, 0, 0, 0, 0, 0, 0, 1]); });
  await pause(page, 500);
  const y = (await state(page)).y;
  await page.keyboard.down('g'); await pause(page, 180);
  check((await state(page)).y < y - 12, 'keys: the new key jumps, also after a reload');
  await page.keyboard.up('g'); await pause(page, 600);
  await press('p');
  check((await state(page)).screen === null, 'keys: a key taken from Pause no longer pauses');
  await press('Escape'); await page.click('#to-how'); await page.click('#keys-change'); await page.click('#keys-reset');
  check(await page.evaluate(() => K.NAMES.keys.jump) === 'Space or Z', 'keys: the usual keys come back');
  check(!problems.length, `keys: no console errors ${problems.join(' | ')}`);
  await close();
}

await Promise.all([
  rekey(),
  mixed(),
  phone('portrait', 390, 844), phone('small', 360, 640), phone('landscape', 844, 390), phone('tablet', 1024, 768),
  controller('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', 'xbox', 'A'),
  controller('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'playstation', '✕'),
  controller('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'nintendo', 'B'),
  keyboard(),
]);
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);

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
// How many steps of the game pass between the moment when a press reaches the page and the swipe, -1 if there is none.
// Counted in steps and from that moment, so that it does not matter how busy this machine is.
const swipe = async (page, press) => {
  await page.evaluate(() => { window.pressedAt = null; addEventListener('pointerdown', () => { window.pressedAt ??= K.app.now.frames; }, { capture: true, once: true }); });
  const seen = page.evaluate(() => new Promise((ok) => { let n = 0; const next = () => { const { strike, frames } = K.app.now; const at = window.pressedAt; if (at !== null && strike > 0) ok(frames - at); else if (at !== null ? frames - at > 60 : ++n > 1200) ok(-1); else requestAnimationFrame(next); }; next(); }));
  await press();
  return seen;
};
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
  const soon = await swipe(page, () => page.tap('#b-strike'));
  check(soon >= 0 && soon <= 6, `${name}: swipes ${soon} steps after the press`);
  // A thumb in a hurry, without looking. The first person who played on a phone kept hitting the wrong button. In the
  // layout of that day this thumb went wrong 5 to 7 times in a hundred, and a dash with a swipe was no single press at all.
  const thumb = await page.evaluate(() => {
    const dash = $('b-dash');
    const was = dash.hidden;
    dash.hidden = false;
    let roll = 7;
    const rnd = () => ((roll = (Math.imul(roll, 1103515245) + 12345) >>> 0) >>> 8) / 16777216;
    const off = (size) => { const r = size * Math.sqrt(-2 * Math.log(rnd() + 1e-9)); const a = rnd() * 6.283; return [Math.cos(a) * r, Math.sin(a) * r]; };
    const at = (id) => { const b = $(id).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
    const pad = K.app.pad;
    const press = ([x, y], size) => { const [a, b] = off(size); const e = { clientX: x + a, clientY: y + b }; return pad.under ? pad.under(e) : +pad.nearest(e)?.dataset.bit || 0; };
    const B = K.BUTTON;
    const n = 4000;
    const wrong = ['jump', 'strike', 'dash'].map((id) => { const bit = B[id.toUpperCase()]; let c = 0; for (let i = 0; i < n; i++) { const got = press(at(`b-${id}`), 24); if (!(got & bit) || (id !== 'jump' && got & B.JUMP)) c++; } return c / n; });
    const [a, b] = [at('b-strike'), at('b-dash')];
    let both = 0;
    for (let i = 0; i < n; i++) if ((press([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 9) & (B.STRIKE | B.DASH)) === (B.STRIKE | B.DASH)) both++;
    dash.hidden = was;
    return { wrong, both: both / n };
  });
  check(Math.max(...thumb.wrong) < 0.055 && thumb.both > 0.35, `${name}: a hurried thumb misses jump, swipe and dash in ${thumb.wrong.map((v) => `${(v * 100).toFixed(1)}`).join(', ')} % of presses, and gets dash and swipe at once in ${(thumb.both * 100).toFixed(0)} %`);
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
  const soon = await swipe(page, () => page.evaluate(() => { window.pressedAt = K.app.now.frames; pad.buttons[2] = { pressed: true, touched: true, value: 1 }; }));
  check(soon >= 0 && soon <= 6, `${brand}: the left button swipes ${soon} steps after the press`);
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
  await page.keyboard.down('g');
  // Watched for a while, since a busy machine shows few frames.
  let jumped = false;
  for (let i = 0; i < 60 && !jumped; i++) { await pause(page, 20); jumped = (await state(page)).y < y - 12; }
  check(jumped, 'keys: the new key jumps, also after a reload');
  await page.keyboard.up('g'); await pause(page, 600);
  await press('p');
  check((await state(page)).screen === null, 'keys: a key taken from Pause no longer pauses');
  await press('Escape'); await page.click('#to-how'); await page.click('#keys-change'); await page.click('#keys-reset');
  check(await page.evaluate(() => K.NAMES.keys.jump) === 'Space or Z', 'keys: the usual keys come back');
  check(!problems.length, `keys: no console errors ${problems.join(' | ')}`);
  await close();
}

// A Steam Deck, in every way it can reach the page. The orders of the buttons are those of Valve's own layouts,
// of Chrome and of Firefox.
const UA = (firefox) => (firefox ? 'Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0' : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36');
const deck = async (firefox) => {
  const it = await open({ width: 1280, height: 720, more: { userAgent: UA(firefox), screen: { width: 1280, height: 800 } } });
  const { page } = it;
  // What the engine is told in one frame after another, as the names of the moves.
  it.moves = async (run) => {
    await page.evaluate(() => { window.told = 0; const i = K.app.input; i.bitsOld ??= i.bits; i.bits = () => { const b = i.bitsOld(); window.told |= b; return b; }; });
    await run(); await pause(page, 120);
    return page.evaluate(() => Object.entries(K.BUTTON).filter(([, b]) => window.told & b).map(([n]) => n).join('+'));
  };
  it.play = () => page.evaluate(() => { K.app.story = null; K.app.goOn([2, 7, 0xffff, 2, 0xffff, 90000, 3, 0, 0, 57, 0x3ffff, 2, 0, 0, 0x3f]); K.app.tipUntil = 0; });
  it.kind = () => page.evaluate(() => K.app.input.kind);
  return it;
};

async function deckKeys(name, buttons, { move = 'ArrowRight', walk = 'RIGHT', no }) {
  const { page, problems, close, moves, play, kind } = await deck();
  const down = async (keys) => {
    // Steam types both keys of one button in the same moment.
    if (keys.length > 1 && keys.every((k) => /^(Enter|Space)$/.test(k))) { await page.evaluate((keys) => { for (const code of keys) (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true })); }, keys); return; }
    for (const k of keys) await (typeof k === 'number' ? page.evaluate((b) => dispatchEvent(Object.assign(new MouseEvent('mousedown', { button: b, cancelable: true, bubbles: true }))), k) : k === 'wheel' ? page.mouse.wheel(0, -100) : page.keyboard.down(k));
  };
  const up = async (keys) => { for (const k of keys) if (k !== 'wheel') await (typeof k === 'number' ? page.evaluate((b) => dispatchEvent(new MouseEvent('mouseup', { button: b, cancelable: true, bubbles: true })), k) : /^(Enter|Space)$/.test(k) ? page.evaluate((code) => document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })), k) : page.keyboard.up(k)); };
  const tap = async (keys) => { await down(keys); await pause(page, 60); await up(keys); await pause(page, 60); };
  // One press of A is one step in the menus.
  await tap(buttons.A);
  check(await page.evaluate(() => K.app.screen) === 'choose', `${name}: A picks once`);
  await tap(no);
  check(await page.evaluate(() => K.app.screen) === 'title', `${name}: B goes back`);
  await play();
  check(await moves(() => tap([move])) === walk, `${name}: the stick or cross walks`);
  for (const [button, want] of [['A', 'JUMP'], ['R2', 'STRIKE'], ['L2', 'SPARK'], ...Object.entries(buttons.more)]) {
    await play();
    const got = await moves(() => tap(buttons[button] || buttons.keys[button]));
    check(got === want, `${name}: ${button} is ${got || 'nothing'}`);
    check(!await page.evaluate(() => K.app.screen), `${name}: ${button} opens no screen`);
  }
  check(await kind() === name, `${name}: recognised as ${await kind()}`);
  // Every button that the game names does what it says.
  const names = await page.evaluate(() => K.NAMES[K.app.input.kind]);
  for (const [what, want] of [['jump', 'JUMP'], ['strike', 'STRIKE'], ['dash', 'DASH'], ['spark', 'SPARK']]) {
    for (const b of names[what].split(' or ')) { await play(); const got = await moves(() => tap(buttons[b] || buttons.keys[b])); check(got === want, `${name}: "${b}" for ${what} is ${got}`); }
  }
  // The shoulder buttons are Ctrl and Alt on the desktop. Walking goes on under them, and Alt with an arrow stays on the page.
  if (name === 'steamDesk') { await play(); const got = await moves(async () => { await down(['Alt', 'ArrowLeft']); await pause(page, 80); await up(['ArrowLeft', 'Alt']); }); check(got === 'LEFT+DASH' && await page.evaluate(() => K.app.playing), `${name}: R1 while walking is ${got}`); }
  await play(); await tap(buttons.keys[names.map]);
  check(await page.evaluate(() => K.app.screen) === 'map', `${name}: ${names.map} opens the map`);
  await play(); await tap(buttons.keys.Menu);
  check(await page.evaluate(() => K.app.screen) === 'pause', `${name}: Menu pauses`);
  await page.evaluate(() => K.app.controls());
  check(await page.isVisible('#how-steam') && await page.textContent('#how-head') === 'Steam Deck', `${name}: Controls tells how to get the gamepad`);
  if (out) await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85 });
  // Another letter means a real keyboard.
  await play(); await page.keyboard.press('KeyX');
  check(await kind() === 'keys', `${name}: a real keyboard is noticed`);
  check(!problems.length, `${name}: no console errors ${problems.join(' | ')}`);
  await close();
}

async function deckPad(name, firefox, id, mapping, count, axes, at) {
  const { page, problems, close, moves, play, kind } = await deck(firefox);
  await page.evaluate(({ id, mapping, count, axes }) => {
    window.pad = { id, index: 0, connected: true, mapping, axes: [...axes], buttons: Array.from({ length: count }, () => ({ pressed: false, touched: false, value: 0 })), timestamp: 0 };
    navigator.getGamepads = () => [window.pad, null, null, null];
  }, { id, mapping, count, axes });
  const set = (where, on) => page.evaluate(({ where, on, axes }) => {
    if (typeof where === 'number') pad.buttons[where] = { pressed: on, touched: on, value: +on };
    else pad.axes[where[0]] = on ? where[1] : axes[where[0]];
  }, { where, on, axes });
  await play(); await pause(page, 150);
  check(await moves(async () => {}) === '', `${name}: nothing is pressed at rest`);
  for (const [button, want] of Object.entries({ A: 'JUMP', X: 'STRIKE', B: 'DASH', Y: 'SPARK', L1: 'SPARK', R1: 'DASH', L2: 'SPARK', R2: 'DASH', up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', stick: 'RIGHT' })) {
    await play();
    const got = await moves(async () => { await set(at[button], true); await pause(page, 60); await set(at[button], false); });
    check(got === want, `${name}: ${button} is ${got || 'nothing'}`);
  }
  check(await kind() === 'deck', `${name}: recognised as ${await kind()}`);
  for (const [button, want] of [['Menu', 'pause'], ['View', 'map']]) {
    await play(); await set(at[button], true); await pause(page, 60); await set(at[button], false); await pause(page, 60);
    check(await page.evaluate(() => K.app.screen) === want, `${name}: ${button} opens ${want}`);
  }
  await page.evaluate(() => K.app.controls());
  check(await page.textContent('#pad-swap') === 'Swap X and Y' && !await page.isVisible('#how-steam'), `${name}: X and Y can be swapped`);
  await page.click('#pad-swap'); await play();
  const got = await moves(async () => { await set(at.X, true); await pause(page, 60); await set(at.X, false); });
  check(got === 'SPARK', `${name}: and then X is ${got}`);
  check(!problems.length, `${name}: no console errors ${problems.join(' | ')}`);
  await close();
}

const PAD = { A: 0, B: 1, X: 2, Y: 3, L1: 4, R1: 5, L2: 6, R2: 7, View: 8, Menu: 9, up: 12, down: 13, left: 14, right: 15, stick: [0, 1] };
const steamDeck = () => Promise.all([
  deckKeys('steamDesk', { A: ['Enter'], R2: [0], L2: [2], more: { Y: 'JUMP', L1: 'DASH', R1: 'DASH', L4: 'DASH' }, keys: { Y: ['Space'], L1: ['Control'], R1: ['Alt'], L4: ['Shift'], View: ['Tab'], Menu: ['Escape'] } }, { no: ['Escape'] }),
  deckKeys('steamWeb', { A: ['Enter', 'Space'], R2: [0], L2: [2], more: { B: 'DASH', Y: 'SPARK', L1: 'DASH', R1: 'SPARK' }, keys: { B: [3], Y: [4, 'KeyS'], L1: [3], R1: [4], L5: [1], Menu: ['Escape'] } }, { no: [3] }),
  deckKeys('steamWasd', { A: ['Space'], R2: [0], L2: [2], more: { X: 'STRIKE', B: 'SPARK', Y: 'SPARK', R1: 'DASH', L1: 'DASH', L3: 'DASH' }, keys: { X: ['KeyR'], B: ['KeyE'], Y: ['KeyF'], R1: ['wheel'], L1: ['wheel'], L3: ['Shift'], View: ['Tab'], Menu: ['Escape'] } }, { move: 'KeyD', no: ['KeyE'] }),
  deckPad('deck in Chrome', false, 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', 'standard', 17, [0, 0, 0, 0], PAD),
  deckPad('deck in Firefox', true, '28de-11ff-Microsoft X-Box 360 pad 0', 'standard', 17, [0, 0, 0, 0], { ...PAD, X: 3, Y: 2 }),
  deckPad('deck in an older Firefox', true, '28de-11ff-Microsoft X-Box 360 pad 0', '', 11, [0, 0, -1, 0, 0, -1, 0, 0], { ...PAD, L2: [2, 1], R2: [5, 1], View: 6, Menu: 7, up: [7, -1], down: [7, 1], left: [6, -1], right: [6, 1] }),
  deckPad('deck without Steam in an older Firefox', true, '28de-1205-Steam Deck', '', 24, [0, 0, 0, 0, 0, 0, 0, 0, -1, -1], { ...PAD, A: 3, B: 4, X: 5, Y: 6, L1: 7, R1: 8, L2: [9, 1], R2: [8, 1], View: 11, Menu: 12, up: 16, down: 17, left: 18, right: 19 }),
]);

await Promise.all([
  steamDeck(),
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

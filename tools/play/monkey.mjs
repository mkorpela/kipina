// Mashes random buttons on the real page from many saves, and opens and closes screens at bad moments.
//   node tools/play/monkey.mjs [seconds] [first seed]
// Looks for exceptions, a game that stops answering, numbers that are not numbers, and growing memory.
import { open } from './browser.mjs';
const seconds = +(process.argv[2] || 40);
const first = +(process.argv[3] || 0);
const ALL = 0xffffff;
const saves = [
  ['new', null], ['mid', [2, 0, ALL, 4, 0xffff, 9000, 3, 0, 0, 80, 0x155, 4, 0, 1, 0b1111111]], ['all', [2, 0, 0xfffffff, 8, 0x1ffff, 90000, 9, 8 | 16 | 32 | 192 | 256, 65472, 300, 0x7ffffff, 4, 0, 3, 0xffff]],
  // Everything that the shop sells and that somebody gives away, before and after the ending; and the rooms against the clock.
  ['gifts', [3, 0, 0xffffffff, 2, 0xfffff, 900, 0, 8 | 16 | 2 << 6 | 1024, (0x7fe00000 | 65472) >>> 0, 300, 0x3ffff, 4, 0, 3, 0b11111]], ['after', [3, 0, 0xffffffff, 4, 0xfffff, 900, 0, 2 | 4 | 8 | 16 | 3 << 6 | 1024, (0x7fe00000 | 65472) >>> 0, 300, 0x7ffffff, 4, 0, 3, 0b11111]],
  ['bilge', [3, 0, 7, 4, 0xfffff, 900, 0, 8 | 24, 1 << 27, 300, 0xffff, 0, 0, 0, 0b11111], [86, 98]], ['window', [3, 0, 7, 0, 0xfffff, 900, 0, 8 | 24, 0, 300, 0xffff, 0, 0, 0, 0b11111], [36, 92]],
  ['corridor', [3, 0, 7, 0, 0x1fffff, 900, 0, 8 | 24, 0, 300, 0xffff, 0, 0, 0, 0b11111], [153, 99]],
  // With Courier 17 on the hull, before the pile in the doorway, and on the bridge.
  ['two', [3, 0, 0xffffffff, 1, 0x1fffff, 900, 0, 8 | 24, 1 << 23, 300, 0x1ff, 0, 0, 0, 0b11111], [150, 14]], ['pile', [3, 0, 0xffffffff, 0, 0x1fffff, 900, 0, 8 | 24, 1 << 23, 300, 0x1ff, 0, 0, 0, 0b11111], [84, 14]], ['bridge', [3, 0, 0xffffffff, 0, 0x1fffff, 900, 0, 8 | 24 | 131072, 1 << 23, 300, 0x1ff, 0, 0, 0, 0b11111], [90, 14]],
  ['stoker', [2, 0, 7, 11, 0xffff, 900, 0, 0, 0, 10, 0, 0, 0, 0, 0xffff]], ['gentle', [2, 0, 7, 10, 0x1ffff, 900, 0, 1 | 24, 1024, 10, 0xff, 2, 0, 0, 0xffff]], ['done', [2, 0, ALL, 13, 0x1ffff, 900, 0, 2 | 4 | 8 | 16, 0, 10, 0xffff, 2, 0, 0, 0xffff]],
];
let failed = 0;
await Promise.all(saves.map(async ([name, save, at], n) => {
  const { page, problems, close } = await open({ width: 640, height: 360 });
  const r = await page.evaluate(async ([save, seconds, seed, at]) => {
    const a = K.app;
    let roll = seed * 7919 + 1;
    const rnd = (n) => { roll = (Math.imul(roll, 1103515245) + 12345) >>> 0; return (roll >>> 8) % n; };
    if (save) { if (!a.goOn(save)) return { error: 'the save was refused' }; } else a.start(false);
    if (at) a.engine.e.kip_duel(a.engine.game, 0, 0, ...at, 0, 0);
    const rooms = new Set(); const screens = {};
    let bits = 0, steps = 0, stuck = 0, odd = null, wins = 0;
    const heap = () => performance.memory?.usedJSHeapSize / 1e6;
    const before = heap();
    a.input.bits = () => bits;
    const until = performance.now() + seconds * 1000;
    let next = performance.now();
    while (performance.now() < until) {
      for (let i = 0; i < 40; i++) {
        if (!a.playing) { screens[a.screen] = (screens[a.screen] || 0) + 1; if (a.screen === 'title') { if (!a.goOn(a.savedGame() || save)) return { error: 'could not go on' }; } }
        if (a.screen) {
          screens[a.screen] = (screens[a.screen] || 0) + 1;
          const shown = [...document.querySelectorAll('.screen')].filter((e) => !e.hidden);
          if (shown.length !== 1 || shown[0].id !== a.screen) odd = `screens ${shown.map((e) => e.id)} while ${a.screen}`;
          a.menu(['yes', 'yes', 'yes', 'no', 'down', 'up', 'left', 'right', 'map', 'pause'][rnd(10)]);
          if (++stuck > 4000) return { error: `stuck on ${a.screen}` };
          await new Promise((ok) => setTimeout(ok, 0));
          continue;
        }
        stuck = 0;
        if (rnd(9) === 0) bits = [0, 1, 2, 1, 2, 2][rnd(6)] | [0, 4, 8][rnd(3)] | (rnd(2) ? 16 : 0) | (rnd(3) ? 0 : 32) | (rnd(3) ? 0 : 64) | (rnd(3) ? 0 : 128);
        a.step(); steps++;
        if (rnd(900) === 0) a.menu(['pause', 'map'][rnd(2)]);
        const s = a.now;
        rooms.add(s.room);
        if (![s.x, s.y, s.hp, s.camX, s.nuts].every(Number.isFinite) || s.hp > s.maxHp) odd = `odd numbers ${s.x} ${s.y} ${s.hp}/${s.maxHp}`;
        if (s.done) wins++;
      }
      if (a.playing && a.now) a.painter.frame(a.was, a.now, 0.5);
      if (performance.now() > next) { next += 40; await new Promise((ok) => setTimeout(ok, 0)); }
    }
    // A number kept under the name of a method breaks whoever calls the method later, perhaps rooms away.
    for (const part of [a, a.painter, a.painter.fx, a.input, a.sound, a.lessons, a.engine]) for (const k of Object.keys(part)) if (typeof Object.getPrototypeOf(part)[k] === 'function' && !(part === a.input && k === 'bits')) odd = `${part.constructor.name}.${k} is covered up`;
    return { steps, rooms: rooms.size, screens, odd, heap: [before, heap()].map((h) => Math.round(h)), decks: a.sound.decks.length, kept: a.painter.rooms.size, bits: a.painter.fx.bits?.length, deaths: a.now.deaths };
  }, [save, seconds, first + n + 1, at]).catch((e) => ({ error: String(e) }));
  const bad = r.error || r.odd || problems.length;
  if (bad) failed++;
  console.log(`${bad ? 'FAIL' : 'ok  '} ${name.padEnd(7)} ${JSON.stringify(r)} ${[...new Set(problems)].slice(0, 4).join(' | ')}`);
  await close();
}));
process.exit(failed ? 1 : 0);

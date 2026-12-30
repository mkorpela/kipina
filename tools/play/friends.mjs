// Talks to everybody on the real page, before and after the ending, with their gifts and without: also in the
// order that nobody planned, like meeting Tuuli only after the ending.   node tools/play/friends.mjs
import { open } from './browser.mjs';

const cases = [];
for (const done of [0, 1]) for (const gifts of [0, 1]) for (const who of ['stool', 'bed', 'courier', 'stoker', 'post']) cases.push({ done, gifts, who });
const { page, problems, close } = await open({ width: 640, height: 360 });
let failed = 0;
for (const c of cases) {
  const r = await page.evaluate(async ({ done, gifts, who }) => {
    const a = K.app;
    const said = [];
    a.keep = () => {};
    const given = gifts ? (1 << 21 | 1 << 22 | 1 << 23 | 7 << 24) >>> 0 : 0;
    if (!a.goOn([3, 1, 0xffffffff, 2, 0xfffff, 90000, 0, (done ? 2 | 4 : 0) | 8 | 16 | 1024, given, 100, 0x7ffffff, 4, 0, 3, 0b11111])) return { error: 'the save was refused' };
    a.playing = true;
    const fx = a.painter.fx;
    const { say } = fx;
    fx.say = function (words, ...rest) { said.push(words); return say.call(this, words, ...rest); };
    let bits = 0;
    a.input.bits = () => bits;
    const { engine } = a;
    // Once it is awake, Courier 17 is wherever it sits.
    const mate = a.engine.read().mate;
    const stoker = () => a.engine.read().foes.find((f) => f.kind === 6);
    const at = { stool: engine.stool, bed: engine.pod, courier: mate.how ? { col: Math.floor((mate.x + 5) / 16), row: Math.floor((mate.y + 7) / 16) } : engine.finds.find((m) => m.what === 'L'), post: engine.post, stoker: stoker() && { col: Math.floor(stoker().x / 16), row: Math.floor((stoker().y + 30) / 16) } }[who];
    if (!at) return { error: 'nobody there' };
    const screens = [];
    const run = async (n) => {
      for (let i = 0; i < n; i++) {
        for (let k = 0; a.screen && k < 200; k++) { if (k === 0) screens.push(a.screen); a.menu(k % 2 ? 'yes' : 'no'); await new Promise((ok) => setTimeout(ok, 5)); }
        a.step();
        if (i % 6 === 0) a.painter.frame(a.was, a.now, 0.5);
      }
    };
    await run(30);
    engine.e.kip_put(engine.game, at.col, at.row);
    await run(60);
    const near = [];
    for (let k = 0; k < 4; k++) { near.push(a.now.near); bits = K.BUTTON.SPARK; await run(2); bits = 0; await run(260); }
    fx.say = say;
    return { near: String.fromCharCode(...near.map((n) => n || 45)), done: a.now.done, said: said.length, odd: said.filter((w) => typeof w !== 'string' || !w).length, screens: [...new Set(screens)].join('+') };
  }, c).catch((e) => ({ error: String(e).slice(0, 200) }));
  const bad = r.error || r.odd;
  if (bad) failed++;
  console.log(`${bad ? 'FAIL' : 'ok  '} ${c.who.padEnd(8)} ${c.done ? 'after ' : 'before'} the ending, ${c.gifts ? 'with' : 'without'} gifts: ${JSON.stringify(r)}`);
}
if (problems.length) { failed++; console.log(problems.slice(0, 4).join('\n')); }
await close();
console.log(failed ? `${failed} wrong` : 'everybody can be talked to');
process.exit(failed ? 1 : 0);

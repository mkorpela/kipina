// Plays the opening room on the real page from a run of the pilot, and takes a picture of every
// sign that teaches a move, so that the first minute can be looked over.
//   node tools/play/opening.mjs [out/runs/story.json] [folder] [phone]
import { mkdirSync, readFileSync } from 'node:fs';
import { open } from './browser.mjs';

const [file = 'out/runs/story.json', out = 'out/opening', phone] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { seed, run } = JSON.parse(readFileSync(file, 'utf8'));
const { page, problems, close } = await open(phone ? { width: 844, height: 390, phone: true, scale: 2 } : {});
await page.evaluate((seed) => {
  const a = K.app;
  a.start(false);
  a.engine.drop();
  a.engine.game = a.engine.e.kip_new(0, seed);
  a.begin();
  a.playing = false;
}, seed);
// First somebody who does not press anything.
await page.evaluate(() => { const a = K.app; a.playing = true; a.input.bits = () => 0; for (let i = 0; i < 300; i++) a.step(); a.painter.frame(a.was, a.now, 1); a.playing = false; });
await page.screenshot({ path: `${out}/still.jpg`, type: 'jpeg', quality: 84 });
await page.evaluate((seed) => { const a = K.app; a.start(false); a.engine.drop(); a.engine.game = a.engine.e.kip_new(0, seed); a.begin(); a.playing = false; }, seed);
const seen = [];
let at = 0;
for (let shots = 0; shots < 26 && at < Math.min(run.length, 3600);) {
  // Play on until a sign has been up for a moment, a remark is typed out, or something is said.
  const got = await page.evaluate(([bits, at]) => {
    const a = K.app;
    window.looked ??= new Set();
    a.playing = true;
    for (let i = 0; i < bits.length; i++) {
      a.input.bits = () => bits[i];
      if (a.screen) a.close();
      a.step();
      const now = [a.lessons.shown?.age === 14 && a.lessons.shown.id, a.speaker.id && a.speaker.age === 130 && `speaker-${a.speaker.id}`, a.now.events.some((e) => e.what === K.EV.POWERED) && 'powered'].find((n) => n && !window.looked.has(n));
      if (now) { window.looked.add(now); a.painter.frame(a.was, a.now, 1); a.playing = false; return { now, at: at + i + 1 }; }
    }
    a.playing = false;
    return { now: null, at: at + bits.length };
  }, [run.slice(at, at + 600), at]);
  at = got.at;
  if (!got.now) continue;
  seen.push(`${got.now} at ${(at / 60).toFixed(1)} s`);
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${out}/${String(shots++).padStart(2, '0')}-${got.now}.jpg`, type: 'jpeg', quality: 84 });
}
console.log(seen.join('\n'));
console.log(problems.length ? problems.join('\n') : 'no console errors');
process.exitCode = problems.length ? 1 : 0;
await close();

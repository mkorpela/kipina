// Holds back every story picture for a moment and measures the buttons in every frame meanwhile:
// they must keep their size and place while a panel waits for its picture.   node tools/play/slow.mjs
import { open } from './browser.mjs';
let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

const run = async (name, size) => {
  const { page, problems, close } = await open(size);
  // Pictures the page already has would hide the wait, so each panel here asks for a new address.
  await page.route('**/art/*slow*', async (route) => {
    await new Promise((ok) => setTimeout(ok, 350));
    // On a busy computer that can be a frame or two. The page must have had time to show the wait.
    await page.evaluate(() => new Promise((ok) => { let n = 0; const count = () => (++n > 9 ? ok() : requestAnimationFrame(count)); count(); })).catch(() => {});
    const url = route.request().url().replace(/\.slow\d+/, '');
    const answer = await route.fetch({ url });
    await route.fulfill({ response: answer }).catch(() => {});
  });
  await page.route('**/art/never.webp', () => {});
  const seen = await page.evaluate(async () => {
    const box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { top: Math.round(r.top), height: Math.round(r.height) }; };
    const next = () => new Promise(requestAnimationFrame);
    const kinds = [
      ['a comic panel', { art: K.ENDING.find((p) => p.art).art, text: 'Words' }],
      ['a log page', { ...K.PAGES[0], page: 'Page 1' }],
      ['a paper', { ...K.PAPERS.E, page: 'Not in the log' }],
      ['a last panel', { art: K.ENDING.findLast((p) => p.art).art, text: 'Words' }],
    ].map(([kind, p], i) => [kind, { ...p, art: `${p.art}.slow${i}` }]);
    const out = [];
    for (const skippable of [false, true]) {
      K.app.tell(kinds.map(([, p]) => ({ ...p, art: p.art + (skippable ? 1 : 0) })), () => K.app.title(), skippable);
      for (const [kind] of kinds) {
        const frames = [];
        let after = 0;
        const from = performance.now();
        while (after < 40 && performance.now() - from < 4000) {
          const shown = !document.getElementById('panel').hidden;
          if (shown) after++;
          // offsetWidth, because the panel grows into place when it opens.
          frames.push({ shown, wide: document.getElementById('panel-art').offsetWidth, next: box('next'), skip: skippable ? box('skip') : null });
          await next();
        }
        const all = frames.flatMap((f) => [f.next, f.skip].filter(Boolean));
        out.push({ kind: kind + (skippable ? ' with Skip' : ''), first: kind === kinds[0][0], widths: [...new Set(frames.filter((f) => f.shown).map((f) => f.wide))], waited: frames.filter((f) => !f.shown).length, shown: after,
          heights: [...new Set(all.map((b) => b.height))], tops: [...new Set(frames.map((f) => f.next.top))] });
        document.getElementById('next').click();
      }
    }
    return out;
  });
  for (const s of seen) {
    // Only the first panel waits long: the others are fetched along with it.
    check(s.waited > (s.first ? 5 : 0) && s.shown >= 40, `${name}, ${s.kind}: waited ${s.waited} frames for the picture, then showed it`);
    check(s.widths.length === 1 && s.widths[0] > 100, `${name}, ${s.kind}: the picture has its size from the start, ${s.widths.join(', ')} wide`);
    check(Math.max(...s.heights) < 80 && s.tops.length === 1, `${name}, ${s.kind}: button heights ${s.heights.join(', ')}, top edge at ${s.tops.join(', ')}`);
  }
  // The shop and the log, while their pictures are on the way.
  const before = await page.evaluate(async () => {
    const next = () => new Promise(requestAnimationFrame);
    const sizes = (root) => [...document.querySelectorAll(`${root} button`)].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; });
    const watch = async (root, sources) => {
      const pictures = [...document.querySelectorAll(`${root} img`)];
      const kept = pictures.map((im) => im.src);
      for (const im of pictures) { im.loading = 'eager'; im.src = 'art/never.webp'; }
      await next(); await next();
      const without = sizes(root);
      pictures.forEach((im, i) => { im.src = kept[i]; });
      await Promise.all(pictures.map((im) => im.decode()));
      await next(); await next();
      return { pictures: pictures.length, without: JSON.stringify(without), with: JSON.stringify(sizes(root)) };
    };
    K.app.start(false);
    await next();
    K.app.shop();
    const shop = await watch('#shop');
    K.app.close();
    const bits = K.app.engine.finds.reduce((all, f, i) => (f.what === '*' ? all | (1 << i) : all), 0);
    K.app.goOn([2, 0, bits, 0, 0xffff, 5000, 0, 26, 0, 0, 0x7ffffff, 0, 0, 0, 1]);
    await next(); await next();
    K.app.log();
    return { shop, log: await watch('#log') };
  });
  for (const [where, w] of Object.entries(before)) check(w.without === w.with, `${name}, ${where}: the buttons stay where they are when the ${w.pictures} pictures arrive${w.without === w.with ? '' : ` ${w.without} ${w.with}`}`);
  check(!problems.length, `${name}: nothing else went wrong ${problems.join(' ')}`);
  await close();
};
await Promise.all([
  run('desktop', {}),
  run('phone', { width: 844, height: 390, phone: true }),
  run('phone upright', { width: 390, height: 844, phone: true }),
]);
process.exit(failed ? 1 : 0);

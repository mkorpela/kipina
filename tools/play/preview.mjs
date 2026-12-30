// Makes web/preview.jpg, the picture shown when somebody shares a link to the game: the title, and two
// moments from recorded runs of the test player.
//   node tools/play/preview.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { open } from './browser.mjs';

// Which run, at which step, which spot of the picture goes to the middle of its panel, and how wide the picture is.
const MOMENTS = [['lamps', 319, [0.81, 0.74, 1480]], ['ending', 432, [0.425, 0.66, 1400]]];
const { page, problems, close } = await open({ width: 1280, height: 720, scale: 2 });
const runs = MOMENTS.map(([name, at, look]) => ({ at, look, ...JSON.parse(readFileSync(`out/runs/${name}.json`, 'utf8')) }));
const picture = await page.evaluate((runs) => {
  const a = K.app;
  a.keep = () => {};
  const shots = runs.map(({ save, seed, run, at }) => {
    a.playing = false;
    a.engine.drop();
    if (save) a.engine.load(save, seed); else a.engine.game = a.engine.e.kip_new(0, seed);
    let step = 0;
    for (; step < at - 90; step++) a.engine.tick(run[step]);
    a.begin();
    a.lessons.learned = new Set(Object.keys(K.LESSONS));
    a.input.bits = () => run[step] ?? 0;
    for (; step < at; step++) { a.playing = true; a.step(); if (a.screen) a.close(); }
    a.playing = false;
    // No speech bubbles, which come at random and cover everybody, and nobody in the middle of blinking.
    a.painter.fx.bubbles = [];
    a.now.mate.mercy = 0;
    a.painter.frame(a.was, a.now, 1);
    const c = document.createElement('canvas');
    c.width = $('view').width;
    c.height = $('view').height;
    c.getContext('2d').drawImage($('view'), 0, 0);
    return c;
  });
  const c = document.createElement('canvas');
  [c.width, c.height] = [1200, 627];
  const g = c.getContext('2d');
  const im = a.art.images['title-art'];
  const z = 1.06 * Math.max(1200 / im.width, 627 / im.height);
  g.drawImage(im, -20, 627 - im.height * z, im.width * z, im.height * z);
  const shade = g.createLinearGradient(0, 0, 700, 0);
  shade.addColorStop(0, 'rgba(8,12,22,.8)');
  shade.addColorStop(1, 'rgba(8,12,22,0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 1200, 627);
  // Two slanted panels, like a page of a comic. [corners, picture, where the picture's middle goes, scale]
  const panels = [[[690, -20], [1230, -20], [1230, 300], [622, 330]], [[616, 356], [1230, 324], [1230, 660], [548, 660]]];
  panels.forEach((corners, i) => {
    g.save();
    g.beginPath();
    corners.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.lineWidth = 20;
    g.strokeStyle = K.INK;
    g.stroke();
    g.lineWidth = 9;
    g.strokeStyle = '#fdf6e3';
    g.stroke();
    g.clip();
    const s = shots[i];
    const [fx, fy, w] = runs[i].look;
    const h = (w * s.height) / s.width;
    g.drawImage(s, 920 - fx * w, [155, 490][i] - fy * h, w, h);
    g.restore();
  });
  g.save();
  g.translate(52, 236);
  g.rotate(-0.05);
  g.font = '190px Bangers';
  g.lineJoin = 'round';
  g.lineWidth = 22;
  g.strokeStyle = K.INK;
  g.strokeText('Kipinä', 0, 0);
  g.fillStyle = '#ffd23f';
  g.fillText('Kipinä', 0, 0);
  g.restore();
  g.fillStyle = '#fdf6e3';
  g.font = '700 34px "Comic Neue"';
  ['A small fox. A dark ship.', 'A very late letter.'].forEach((l, i) => g.fillText(l, 58, 304 + i * 44));
  return c.toDataURL('image/jpeg', 0.88).slice(23);
}, runs);
writeFileSync('web/preview.jpg', Buffer.from(picture, 'base64'));
await close();
console.log(problems.length ? problems.join('\n') : 'web/preview.jpg made, no console errors');

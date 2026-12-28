// Draws Kipinä in every pose, large, to check the tail and scarf.
import { open } from './browser.mjs';
const { page, problems, close } = await open({ width: 1920, height: 1200 });
await page.evaluate(() => {
  const a = K.app;
  a.start(false);
  a.playing = false;
  const list = [
    ['idle', {}], ['run', { vx: 2.2 }], ['run back', { vx: -2.2, face: -1 }], ['leap', { grounded: 0, vy: -4 }], ['apex', { grounded: 0, vy: 0, vx: 2 }], ['fall', { grounded: 0, vy: 5 }],
    ['dash', { dash: 6, vx: 5.6, grounded: 0 }], ['cling', { grounded: 0, sliding: 1, vy: 1 }], ['swipe', { strike: 9 }], ['up', { strike: 9, aim: 1 }], ['down', { strike: 9, aim: 2, grounded: 0 }], ['mend', { mending: 20 }],
    ['sit', { resting: 1 }], ['hurt', { mercy: 75, grounded: 0, vx: -2, vy: -2 }], ['off', { dead: 30 }], ['idle left', { face: -1 }],
  ];
  const out = document.createElement('canvas');
  out.width = 1600; out.height = 1200;
  const o = out.getContext('2d');
  const p = a.painter;
  list.forEach(([name, set], i) => {
    const s = { ...a.now, x: 800, y: 1000, camX: 610, camY: 860, foes: [], mercy: 0, resting: 0, grounded: 1, vx: 0, vy: 0, hp: 4, ...set };
    p.idle = 0;
    for (let k = 0; k < 60; k++) p.step(s);
    p.fx.clear();
    const s2 = { ...s, resting: set.resting || 0 };
    p.frame(s2, s2, 1);
    const z = p.scale;
    o.drawImage(p.canvas, (805 - 610 - 28) * z, (1014 - 860 - 34) * z, 52 * z, 39 * z, (i % 4) * 400, Math.floor(i / 4) * 300, 400, 300);
    o.fillStyle = '#fff'; o.font = '20px sans-serif'; o.fillText(name, (i % 4) * 400 + 8, Math.floor(i / 4) * 300 + 22);
  });
  document.body.innerHTML = '';
  document.body.append(out);
  out.style.cssText = 'position:fixed;left:0;top:0;z-index:99';
});
await page.screenshot({ path: 'out/poses.jpg', type: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: 1600, height: 1200 } });
console.log(problems.join('\n') || 'ok');
await close();

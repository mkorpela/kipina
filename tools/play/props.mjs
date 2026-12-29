// Goes round every prop that stands in the ship: measures how much floor is under it, and takes a close
// picture of each. A prop must stand on floor along its whole foot and must not be inside a wall.
//   node tools/play/props.mjs [folder]
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './browser.mjs';

const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
const { page, problems, close } = await open({ width: 1200, height: 675 });
const seen = await page.evaluate((shoot) => {
  const a = K.app;
  const e = a.engine;
  const p = a.painter;
  a.start(false);
  a.playing = false;
  p.drawFox = () => {};
  p.hidePrompt = true;
  const T = K.TILE;
  // How far each prop reaches to the left and right of its middle at the floor, and how high it is.
  const foot = (name, wide) => { const w = wide ?? K.ATLAS[name][2] * 0.148; return [-w / 2, w / 2, wide ? (K.ATLAS[name][3] / K.ATLAS[name][2]) * w : K.ATLAS[name][3] * 0.148]; };
  const props = [
    { kind: 'post', at: [e.post], size: [-31, 31, 60] },
    { kind: 'station', at: e.stations, size: foot('station1') },
    { kind: 'lamp', at: e.lamps, size: [-10, 0, 40], low: [-5, 5, 15] },
    { kind: 'bed', at: e.beds, size: foot('bed', 27.5) },
    { kind: 'tape', at: e.tapes, size: foot('tape0', K.ATLAS.tape0[2] * 0.165) },
    { kind: 'wheel', at: [e.wheel], size: foot('wheel0', 44) },
    { kind: 'valve', at: e.valves, size: foot('valve0', (K.ATLAS.valve0[2] / K.ATLAS.valve0[3]) * 42) },
    { kind: 'clock', at: [e.clock], size: foot('clock0', (K.ATLAS.clock0[2] / K.ATLAS.clock0[3]) * 52) },
    { kind: 'wreck', at: [e.start41], size: [-30, 2, 25] },
    { kind: 'oldFox', at: e.finds.filter((f) => f.what === 'L'), size: [-10, 10, 25] },
  ];
  const solid = (c, r) => [T.HULL, T.SLICK].includes(e.tile(c, r));
  const floor = (c, r) => solid(c, r) || e.tile(c, r) === T.LEDGE;
  const rows = [];
  const shot = (x, y, s = {}) => {
    const now = { ...a.now, ...s, camX: x - 200, camY: y - 130, x: x + 30, y: y - 20, near: 0, power: 1 };
    p.room(0);
    for (let i = 0; i < 2; i++) p.frame(now, now, 1);
    const c = document.createElement('canvas');
    c.width = 480; c.height = 400;
    const k = document.getElementById('view').width / K.VIEW_W;
    c.getContext('2d').drawImage(document.getElementById('view'), (200 - 60) * k, (130 - 75) * k, 120 * k, 100 * k, 0, 0, 480, 400);
    return c.toDataURL('image/jpeg', 0.9).slice(23);
  };
  for (const { kind, at, size, low } of props) {
    for (const [i, m] of at.entries()) {
      const [l, r, h] = m.low ? low : size;
      const x = m.col * 16 + 8 + (K.PROPS_ASIDE[kind]?.(i) || 0);
      let held = 0;
      let all = 0;
      let inWall = 0;
      for (let px = Math.ceil(x + l); px < x + r; px++) {
        all++;
        if (floor(px >> 4, m.row + 1)) held++;
        for (let k = 0; k * 16 < h - 4; k++) if (solid(px >> 4, m.row - k)) inWall++;
      }
      rows.push({ kind, col: m.col, row: m.row, held: held / all, inWall, picture: shoot ? shot(x, m.row * 16 + 16) : null });
    }
  }
  // The ones that hang or lie, for looks only.
  if (shoot) {
    const once = new Set();
    for (const [kind, list] of [['door', p.doors], ['plate', p.plates], ['flap', p.flaps], ['draft', p.drafts]]) {
      for (const d of list) {
        const id = `${kind}${d.kind}${d.w > d.h}`;
        if (once.has(id)) continue;
        once.add(id);
        for (const q of p.doors) q.shut = 1;
        rows.push({ kind: `${kind}-${d.kind}`, col: d.x / 16, row: d.y / 16, looks: true, held: 1, inWall: 0, picture: shot(d.x + d.w / 2, d.y + d.h / 2 + 25) });
      }
    }
    for (const m of e.cracks) rows.push({ kind: 'crack', col: m.col, row: m.row, looks: true, held: 1, inWall: 0, picture: shot(m.col * 16 + 8, m.row * 16 + 30) });
    for (const f of e.finds) if (!once.has(f.what)) { once.add(f.what); rows.push({ kind: `find-${f.what === '*' ? 'page' : f.what === '+' ? 'cell' : f.what}`, col: f.col, row: f.row, looks: true, held: 1, inWall: 0, picture: shot(f.col * 16 + 8, f.row * 16 + 30) }); }
  }
  return rows;
}, !!out);
let bad = 0;
for (const r of seen) {
  const wrong = r.held < 1 || r.inWall;
  if (wrong) bad++;
  if (r.looks) console.log(`look ${r.kind} at ${r.col},${r.row}`);
  else if (wrong || out) console.log(`${wrong ? 'FAIL' : 'ok  '} ${r.kind} at ${r.col},${r.row}: ${Math.round(r.held * 100)}% of its foot on floor${r.inWall ? ', partly inside a wall' : ''}`);
  if (out) writeFileSync(`${out}/${r.kind}-${r.col}-${r.row}.jpg`, Buffer.from(r.picture, 'base64'));
}
const looks = seen.filter((r) => r.looks).length;
console.log(`${seen.length - looks} props measured, ${bad} wrong${looks ? `, and ${looks} more pictures to look at` : ''}. ${problems.length ? problems.join('\n') : 'no console errors'}`);
await close();
process.exit(bad || problems.length ? 1 : 0);

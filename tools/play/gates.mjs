// Which places only open with a move that Kipinä does not have yet. The first real beginners spent their time
// jumping at walls that nobody can get over without it, because nothing said so. The search that proves that the
// ship can be finished knows better: it goes everywhere with the moves of each part of the story, and what it
// can stand on for the first time is written down with the move that opened it.
//   node tools/play/gates.mjs            writes web/js/gates.js
//   node tools/play/gates.mjs check      only looks whether it still fits the ship
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { engine } from './pilot.mjs';

const FILE = new URL('../../web/js/gates.js', import.meta.url);
const { K, e } = await engine();
const [W, H] = [K.MAP_W, Math.max(...K.RECTS.map((r) => r.y + r.h)) / 16];

if (!isMainThread) {
  const room = 60000;
  const out = e.e.blood_alloc(4 * room, 16) >>> 0;
  const hunt = e.e.kip_hunt(...workerData, 0, 0);
  const been = new Uint8Array(W * H);
  for (;;) {
    const n = e.e.kip_hunt_on(hunt, 4000, out, room);
    const a = new Uint32Array(e.e.memory.buffer, out, room);
    for (let i = 0; i < n; i++) { const [c, r] = [Math.floor(((a[i + 3] & 0xffff) + 5) / 16), Math.floor(((a[i + 3] >>> 16) + 7) / 16)]; if (c < W && r < H) been[r * W + c] = 1; }
    if (a[2] || a[0] >= a[1]) break;
  }
  parentPort.postMessage(been);
  process.exit(0);
}

// The move that is new, the moves so far, and whether the Stoker is calm.
const STAGES = [[0, 0, 0], [1, 1, 0], [2, 3, 0], [4, 7, 1]];
const been = await Promise.all(STAGES.map(([, ...how]) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: how }); w.on('message', ok); w.on('error', no); })));
const { AIR, HULL, SLICK, LEDGE } = K.TILE;
const floor = (c, r) => [HULL, SLICK, LEDGE].includes(e.tile(c, r + 1)) && ![HULL, SLICK].includes(e.tile(c, r));
const stands = been.map((b) => (c, r) => b[r * W + c] && floor(c, r));

const gates = [];
for (let i = 1; i < STAGES.length; i++) {
  for (let r = 0; r < H - 1; r++) {
    for (let c = 0; c < W; c++) {
      if (!stands[i](c, r)) continue;
      const from = c;
      let old = false;
      for (; c < W && stands[i](c, r); c++) old ||= stands.slice(0, i).some((s) => s(c, r));
      // Far from where anybody can stand without the move, nobody tries.
      let near = false;
      for (let y = r - 9; y <= r + 9 && !near; y++) for (let x = from - 9; x < c + 9 && !near; x++) near = x >= 0 && y >= 0 && x < W && y < H && !!stands[i - 1](x, y);
      if (!old && near) gates.push([STAGES[i][0], from, c - 1, r]);
    }
  }
}
const text = `// Made by tools/play/gates.mjs: where one can only stand with a move that is found later.
// The move (1 claws, 2 dash, 4 double jump), from which column to which, and the row.
'use strict';

K.GATES = [
${Array.from({ length: Math.ceil(gates.length / 8) }, (_, i) => `  ${gates.slice(i * 8, i * 8 + 8).map((g) => `[${g.join(', ')}]`).join(', ')},`).join('\n')}
];
`;
const count = [1, 2, 4].map((n) => gates.filter((g) => g[0] === n).length);
const same = existsSync(FILE) && readFileSync(FILE, 'utf8').replaceAll('\r', '') === text;
if (process.argv[2] === 'check') { console.log(same ? `ok   the page knows all ${gates.length} places that open later` : 'FAIL web/js/gates.js is not of this ship: run node tools/play/gates.mjs'); process.exit(same ? 0 : 1); }
writeFileSync(FILE, text);
console.log(`${gates.length} places open later: ${count[0]} with the claws, ${count[1]} with the dash, ${count[2]} with the double jump`);

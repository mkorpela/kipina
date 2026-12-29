// How much the solver in the engine looks at for each of the searches behind the scenes, and how fast.
//   node tools/play/hunt.mjs [all]
import { engine } from './pilot.mjs';

const { K, e } = await engine();
const ROOM = 60000;
const out = e.e.blood_alloc(4 * ROOM, 16) >>> 0;
// The last one has nowhere to go, so it tries everything there is: about 14 million situations.
for (const hunt of [...K.HUNTS, { name: 'With the dash as well', moves: 3, warm: true, what: '3' }, ...(process.argv[2] === 'all' ? [{ name: 'Everything', moves: 7, warm: true }] : [])]) {
  const { col, row } = e.finds.find((m) => m.what === hunt.what) || { col: 0, row: 0 };
  const h = e.e.kip_hunt(hunt.moves, hunt.warm ? 1 : 0, col, row);
  const began = performance.now();
  let s;
  do { e.e.kip_hunt_on(h, 4000, out, ROOM); s = [...new Uint32Array(e.e.memory.buffer, out, 3)]; } while (!s[2] && s[0] < s[1]);
  const ms = performance.now() - began;
  const n = e.e.kip_hunt_way(h, out, ROOM);
  console.log(`${hunt.name}: ${s[2] ? 'found' : 'nothing more to try'} after ${s[0]} situations in ${ms.toFixed(0)} ms, a way of ${(n * 4 / 60).toFixed(1)} s, ${s[1]} known, memory ${(e.e.memory.buffer.byteLength / 1e6).toFixed(0)} MB`);
}

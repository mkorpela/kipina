// How many brass nuts there are to earn, against what the post office asks.   node tools/play/purse.mjs
import { engine } from './pilot.mjs';
const { K, e } = await engine();
e.game = e.e.kip_new(0, 7);
for (let i = 0; i < 60; i++) e.tick(0);
const s = e.read();
const kinds = {};
for (const f of s.foes) { const r = K.RECTS.findIndex((q) => f.x >= q.x && f.x < q.x + q.w && f.y >= q.y && f.y < q.y + q.h); (kinds[K.ROOMS[r]?.name] ??= []).push(f.kind); }
for (const [room, list] of Object.entries(kinds)) console.log(room.padEnd(20), list.sort().join(' '));
console.log('stacks of nuts lying about:', e.finds.filter((f) => f.what === 'n').length, '| shop:', K.SHELF.map((i) => `${i.name} ${i.price}`).join(', '));

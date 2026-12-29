// Lists every find with its room, to see what a run left behind.   node tools/play/finds.mjs [room ...]
import { engine } from './pilot.mjs';
const { K, e } = await engine();
const rooms = process.argv.slice(2).map(Number);
e.finds.forEach((f, i) => {
  const room = K.RECTS.findIndex((r) => f.col * 16 >= r.x && f.col * 16 < r.x + r.w && f.row * 16 >= r.y && f.row * 16 < r.y + r.h);
  if (!rooms.length || rooms.includes(room)) console.log(i, `'${f.what}'`, f.col, f.row, K.ROOMS[room].name);
});

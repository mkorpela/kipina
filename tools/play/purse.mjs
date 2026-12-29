// What there is to earn, against what the post office asks. Every source of nuts on one side, every
// price on the other, and how long each thing takes to earn.   node tools/play/purse.mjs
import { engine } from './pilot.mjs';
const { K, e } = await engine();
e.game = e.e.kip_new(0, 7);
for (let i = 0; i < 60; i++) e.tick(0);
const s = e.read();

// What machines leave, by kind, as nuts_in says, and two more from the night shift. A carrier has its
// mites in it. The great stamp cannot be broken.
const LEAVES = { 0: 3, 1: 2, 2: 4, 5: 5, 7: 5, 9: 7 };
const [STACK, GUARDIAN, FIRST_TREE] = [25, 30, 40];
// A round in the hall: one nut a machine, for the machines of its three waves.
const round = (n) => [1, 2, 3].reduce((sum, wave) => sum + 1 + wave + Math.floor(Math.min(n, 4) / 2), 0);
const inRoom = (m, r) => m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h;

// The rooms that each move opens, in the order of the story.
const STAGES = [['no moves', 0, 0], ['claws', 1, 0], ['dash', 3, 0], ['double jump', 7, 1]];
const seen = new Set();
const rows = [];
for (const [name, moves, warm] of STAGES) {
  const been = await reach(moves, warm);
  const near = (x, y, d = 3) => { const [c, r] = [Math.floor(x / 16), Math.floor(y / 16)]; for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) if (been.has((r + a) * K.MAP_W + c + b)) return true; return false; };
  const machines = s.foes.filter((f) => LEAVES[f.kind] && near(f.x, f.y));
  const stacks = e.finds.filter((m, i) => m.what === 'n' && near(m.col * 16 + 8, m.row * 16 + 8, 1) && !seen.has(i) && seen.add(i));
  rows.push({ name, sweep: machines.reduce((n, f) => n + LEAVES[f.kind] + (f.night ? 2 : 0), 0), once: stacks.length * STACK });
}

function reach(moves, warm) {
  const room = 60000;
  const out = e.e.blood_alloc(4 * room, 16) >>> 0;
  const hunt = e.e.kip_hunt(moves, warm, 0, 0);
  const been = new Set();
  for (;;) {
    const n = e.e.kip_hunt_on(hunt, 4000, out, room);
    const a = new Uint32Array(e.e.memory.buffer, out, room);
    for (let i = 0; i < n; i++) been.add(Math.floor(((a[i + 3] >>> 16) + 7) / 16) * K.MAP_W + Math.floor(((a[i + 3] & 0xffff) + 5) / 16));
    if (a[2] || a[0] >= a[1]) return been;
  }
}

console.log('Within reach                machines, each time they are back   stacks, once');
for (const r of rows) console.log(`  ${r.name.padEnd(26)}${String(r.sweep).padStart(8)}${String(r.once).padStart(30)}`);
const all = rows.at(-1).sweep;
const stacks = rows.reduce((n, r) => n + r.once, 0);
const hall = [0, 1, 2, 3, 4, 5].reduce((n, i) => n + round(i), 0);
const shelf = K.SHELF.map((it, i) => [it.name, e.price(i)]);
const cost = shelf.reduce((n, [, p]) => n + p, 0);

// Two ways to play, up to the last guardian. The shares are guesses about people, not measurements.
const story = Math.round(STACK + GUARDIAN + 0.75 * all);
const curious = Math.round(stacks + GUARDIAN + FIRST_TREE + 1.7 * all + hall);
console.log(`\nSix rounds in the hall: ${hall}. Both guardians: ${2 * GUARDIAN}. First harvest of the nut tree: ${FIRST_TREE}.`);
console.log(`Straight through the story, beating every other machine: about ${story}. Looking everywhere: about ${curious}, and ${GUARDIAN} more at the end.`);

// The coded player earned 24 to 36 nuts a minute from the ship's machines, fighting with a person's reactions.
const RATE = 28;
console.log(`\nOn the shelf                price   minutes of nothing but fighting   share of a curious player's nuts`);
for (const [name, p] of [...shelf, ['Everything', cost]]) console.log(`  ${name.padEnd(26)}${String(p).padStart(5)}${(p / RATE).toFixed(1).padStart(20)}${`${Math.round((p / curious) * 100)}%`.padStart(28)}`);

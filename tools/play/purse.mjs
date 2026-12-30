// What there is to earn, against what the post office asks. Every source of nuts on one side, every
// price on the other, and how long each thing takes to earn. Checked against the first person who
// played the game to the end.   node tools/play/purse.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { engine } from './pilot.mjs';
const { K, e } = await engine();

// Each set of moves is a search of its own, so they go side by side.
if (!isMainThread) { parentPort.postMessage([...reach(...workerData)]); process.exit(0); }
e.game = e.e.kip_new(0, 7);
for (let i = 0; i < 60; i++) e.tick(0);
const s = e.read();

// What machines leave, by kind, as nuts_in says, and two more from the night shift. A carrier has its
// mites in it. The great stamp cannot be broken.
const LEAVES = { 0: 3, 1: 2, 2: 4, 5: 5, 7: 5, 9: 7, 11: 1 };
const [STACK, GUARDIAN, FIRST_TREE] = [25, 30, 40];
// A round in the hall: one nut a machine, for the machines of its three waves.
const round = (n) => [1, 2, 3].reduce((sum, wave) => sum + 1 + wave + Math.floor(Math.min(n, 4) / 2), 0);
const inRoom = (m, r) => m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h;

// The rooms that each move opens, in the order of the story.
const STAGES = [['no moves', 0, 0], ['claws', 1, 0], ['dash', 3, 0], ['double jump', 7, 1]];
const places = await Promise.all(STAGES.map(([, ...how]) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: how }); w.on('message', (l) => ok(new Set(l))); w.on('error', no); })));
const seen = new Set();
const rows = [];
for (const [i, [name]] of STAGES.entries()) {
  const been = places[i];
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

// The first person to finish the game had seen 61 % of the ship, bought only the map, for 40 nuts, and
// had 300 left. A guess at how people fight, with every other machine beaten once, was far too low.
const PERSON = { seen: 0.61, earned: 340, minutes: 16.2 };
// What lies about once, and the machines, seen as often as it takes to get from that to the 340.
const once = PERSON.seen * stacks + 2 * GUARDIAN;
const sweeps = (PERSON.earned - once) / (PERSON.seen * all);
const story = Math.round(PERSON.earned);
const curious = Math.round(stacks + 2 * GUARDIAN + FIRST_TREE + sweeps * all + hall);
console.log(`\nSix rounds in the hall: ${hall}. Both guardians: ${2 * GUARDIAN}. First harvest of the nut tree: ${FIRST_TREE}.`);
console.log(`Somebody who finishes the story after seeing ${PERSON.seen * 100} % of the ship: ${story}, measured. So every machine is beaten ${sweeps.toFixed(2)} times on average, and looking everywhere brings about ${curious}.`);

const RATE = PERSON.earned / PERSON.minutes;
console.log(`\nOn the shelf                price   minutes of play   share of all there is to earn`);
for (const [name, p] of [...shelf, ['Everything', cost]]) console.log(`  ${name.padEnd(26)}${String(p).padStart(5)}${(p / RATE).toFixed(1).padStart(18)}${`${Math.round((p / curious) * 100)}%`.padStart(32)}`);

// What the shelf should do: the story buys two or three things and leaves nothing much over, the first
// purchase is never the last, and nobody has to fight for hours to own it all.
const prices = shelf.map(([, p]) => p).sort((a, b) => a - b);
const wrong = [];
const judge = (ok, words) => { if (!ok) wrong.push(words); };
let [n, sum] = [0, 0];
for (const p of prices) if (sum + p <= story) { sum += p; n++; }
judge(n >= 2 && n <= 4, `the story buys ${n} of the cheapest things, not 2 to 4`);
judge(cost > story * 1.8, 'half of the shelf is paid for by the story alone');
judge(cost > curious * 0.85 && cost < curious * 1.3, `everything costs ${Math.round((cost / curious) * 100)} % of what there is to earn, not 85 to 130`);
judge(shelf[0][1] > story * 0.3 && shelf[0][1] < story * 0.55, `the map takes ${Math.round((shelf[0][1] / story) * 100)} % of the story's nuts, not 30 to 55`);
console.log(wrong.length ? `\nWRONG: ${wrong.join('; ')}` : '\nThe prices do what they should.');
process.exitCode = wrong.length ? 1 : 0;

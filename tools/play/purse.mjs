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
const LEAVES = { 0: 3, 1: 2, 2: 4, 5: 5, 7: 5, 9: 7 };
const [STACK, PURSE, GUARDIAN, FIRST_TREE] = [25, 15, 30, 40];
// Whatever is put back together pays half the second time, and then nothing. The night shift counts anew.
const paid = (worth, times) => worth * Math.min(1, times) + Math.ceil(worth / 2) * Math.min(1, Math.max(0, times - 1));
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
  const purses = e.purses.filter((m) => near(m.col * 16 + 8, m.row * 16 + 8, 1) && !seen.has(m) && seen.add(m));
  const worth = machines.map((f) => LEAVES[f.kind]);
  rows.push({ name, worth, sweep: worth.reduce((n, v) => n + v, 0), stacks: stacks.length * STACK, purses: purses.length * PURSE, once: stacks.length * STACK + purses.length * PURSE });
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

console.log('Within reach                machines, the first time   stacks and purses, once');
for (const r of rows) console.log(`  ${r.name.padEnd(26)}${String(r.sweep).padStart(8)}${String(r.once).padStart(26)}`);
const all = rows.at(-1).sweep;
const add = (key) => rows.reduce((n, r) => n + r[key], 0);
const hall = [0, 1, 2, 3, 4, 5].reduce((n, i) => n + round(i), 0);
const shelf = K.SHELF.map((it, i) => [it.name, e.price(i)]);
const cost = shelf.reduce((n, [, p]) => n + p, 0);
const machinesPay = (times, extra = 0) => rows.at(-1).worth.reduce((n, v) => n + paid(v + extra, times), 0);

// The first person to finish the game had seen 61 % of the ship, bought only the map, for 40 nuts, and
// had 300 left. That was when machines paid every time and no purses were hidden. So this says how often
// a person beats each machine, and with it what the same way of playing brings today.
const PERSON = { seen: 0.61, earned: 340, minutes: 16.2 };
const times = (PERSON.earned - PERSON.seen * add('stacks') - 2 * GUARDIAN) / (PERSON.seen * all);
// Purses are hidden, and whoever is on the way to the end walks past most of them.
const story = Math.round(PERSON.seen * (add('stacks') + machinesPay(times)) + 0.25 * add('purses') + 2 * GUARDIAN);
const rest = add('once') + 2 * GUARDIAN + FIRST_TREE + hall;
// Whoever looks everywhere also meets about half of the machines again after the night shift has come out.
const curious = Math.round(rest + machinesPay(times) + machinesPay(0.5, 2));
// Somebody who stays to break everything again and again, by day and by night, until nothing is left in it.
const farmer = Math.round(rest + machinesPay(2) + machinesPay(2, 2));
console.log(`\nSix rounds in the hall: ${hall}. Both guardians: ${2 * GUARDIAN}. First harvest of the nut tree: ${FIRST_TREE}. Every machine is beaten ${times.toFixed(2)} times on average.`);
console.log(`The story, with ${PERSON.seen * 100} % of the ship seen: ${story}. Looking everywhere: ${curious}. Every last nut, with the night shift out and everything broken four times: ${farmer}.`);

const RATE = story / PERSON.minutes;
console.log(`\nOn the shelf                price   minutes of play   share of all there is to earn`);
for (const [name, p] of [...shelf, ['Everything', cost]]) console.log(`  ${name.padEnd(26)}${String(p).padStart(5)}${(p / RATE).toFixed(1).padStart(18)}${`${Math.round((p / curious) * 100)}%`.padStart(32)}`);

// What the shelf should do: the story buys two or three things and leaves nothing much over, the first
// purchase is never the last, and nobody has to fight for hours to own it all.
const prices = shelf.map(([, p]) => p).sort((a, b) => a - b);
const wrong = [];
const judge = (ok, words) => { if (!ok) wrong.push(words); };
let [n, sum] = [0, 0];
for (const p of prices) if (sum + p <= story) { sum += p; n++; }
judge(n >= 2 && n <= 3, `the story buys ${n} of the cheapest things, not 2 or 3`);
judge(cost > story * 1.8, 'half of the shelf is paid for by the story alone');
judge(cost > curious * 0.8 && cost <= curious, `everything costs ${Math.round((cost / curious) * 100)} % of what looking everywhere brings, not 80 to 100`);
judge(shelf[0][1] > story * 0.3 && shelf[0][1] < story * 0.55, `the map takes ${Math.round((shelf[0][1] / story) * 100)} % of the story's nuts, not 30 to 55`);
// Breaking the same machines again must not be a way to get rich.
const again = machinesPay(2) - machinesPay(1);
judge(again < cost * 0.25, `beating everything a second time pays for ${Math.round((again / cost) * 100)} % of the shelf`);
console.log(wrong.length ? `\nWRONG: ${wrong.join('; ')}` : '\nThe prices do what they should.');
process.exitCode = wrong.length ? 1 : 0;

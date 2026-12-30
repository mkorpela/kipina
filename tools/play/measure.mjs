// How a guardian goes for the three made-up people, with numbers of its own if some are given.
//   node tools/play/measure.mjs warden,alone [fights] [hp,warn,speed,rest,span] [gentle]
import { USUAL } from './duel.mjs';
import { pool } from './pool.mjs';

const [who = 'warden', many = '60', numbers = '', gentle] = process.argv.slice(2);
const skill = numbers ? numbers.split(',').map(Number) : undefined;
const team = await pool();
await Promise.all(who.split(',').map(async (name) => {
  for (const person of USUAL) {
    const out = await team.run(Array.from({ length: +many }, (_, i) => ({ who: name, person, seed: 600000 + i, skill, gentle: !!gentle })), 1);
    const won = out.filter((f) => f.won);
    const spread = (l) => { l.sort((a, b) => a - b); return [0.1, 0.5, 0.9, 1].map((q) => (l[Math.min(l.length - 1, Math.floor(q * l.length))] || 0).toFixed(1)).join(' / '); };
    const mean = (l, of) => (l.reduce((n, f) => n + of(f), 0) / (l.length || 1)).toFixed(1);
    console.log(`${name} ${person}: ${Math.round((100 * won.length) / out.length)}% won in ${mean(won, (f) => f.secs)} s, ${mean(out, (f) => f.knocks)} bulbs lost, ${mean(out, (f) => f.lit || 0)} lamps lit, ${mean(out, (f) => f.healed || 0)} drops, the courier out after ${mean(out.filter((f) => f.mate), (f) => f.mate)} s in ${out.filter((f) => f.mate).length} of ${out.length}, lamps burn ${spread(out.flatMap((f) => f.burns || []))} s`);
  }
}));
await team.close();

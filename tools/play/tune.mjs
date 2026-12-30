// Finds the numbers in engine/skills.blood. Three made-up people (duel.mjs) fight each machine many
// times, and CMA-ES (cma.mjs) moves the machine's numbers until the fights go as the table below
// wants. Every round has new fights, and the answer is checked on fights that were never used.
//   node tools/play/tune.mjs [names, or "all"] [write]      looks for new numbers; with "write" keeps them
//   node tools/play/tune.mjs check [fights]                 only measures the numbers in the engine
//   node tools/play/tune.mjs sense [fights]                 whether hammering and stickers make sense
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cma } from './cma.mjs';
import { DUELS, USUAL } from './duel.mjs';
import { pool } from './pool.mjs';

const FILE = resolve(dirname(fileURLToPath(import.meta.url)), '../../engine/skills.blood');
const NAMES = USUAL;

// How the fights should go, in the order of the story: knocks taken by [new, usual, sharp] people, and
// seconds for the usual one. A guardian has the share of first tries that are won instead. The people
// know the rules by heart, so a real first try goes worse than theirs. A knock from the night shift
// costs two bulbs, and counts as two. The first person to play it through found the first version of
// this table too easy once the first deck was behind them, so all that comes later was raised by half.
const WANT = {
  crawler: { knocks: [0.6, 0.3, 0.12], secs: 3 },
  wisp: { knocks: [1.1, 0.55, 0.24], secs: 4 },
  sentry: { knocks: [0.9, 0.45, 0.18], secs: 3.5 },
  tumbler: { knocks: [1.3, 0.65, 0.26], secs: 4 },
  doorman: { knocks: [1.3, 0.65, 0.26], secs: 4.5 },
  stamp: { knocks: [0.3, 0.12, 0.03], secs: 2 },
  carrier: { knocks: [1.6, 0.8, 0.32], secs: 7 },
  eel: { knocks: [1.0, 0.5, 0.2], secs: 7 },
  'crawler night': { knocks: [2.0, 1.1, 0.45], secs: 4.5 },
  'wisp night': { knocks: [2.3, 1.3, 0.55], secs: 5.5 },
  'sentry night': { knocks: [2.1, 1.1, 0.45], secs: 5 },
  'tumbler night': { knocks: [2.4, 1.3, 0.55], secs: 5.5 },
  'doorman night': { knocks: [2.4, 1.3, 0.55], secs: 6 },
  'stamp night': { knocks: [0.8, 0.35, 0.1], secs: 2.2 },
  'carrier night': { knocks: [2.8, 1.5, 0.6], secs: 10 },
  stoker: { won: [0.2, 0.65, 0.95], secs: 45 },
  // With Courier 17 on the other side. What comes of it without, see `alone` in the checks.
  warden: { won: [0.04, 0.6, 0.95], secs: 65 },
  leak: { won: [0.25, 0.65, 0.93], secs: 24 },
  shift: { won: [0.25, 0.7, 0.96], secs: 45 },
};
// How far each number may go: health, warning, speed, rest, span. The least warning is what a person
// needs to see it and move, about a quarter of a second, and more by day.
const REACH = {
  crawler: [[3, 3], [22, 40], [1.5, 2.6], [40, 110], [30, 54]],
  wisp: [[2, 4], [18, 34], [1.1, 2.4], [16, 90], [22, 44]],
  sentry: [[2, 4], [22, 46], [1.4, 3.2], [20, 90], [18, 18]],
  tumbler: [[2, 4], [20, 40], [1.8, 3.4], [20, 90], [80, 170]],
  doorman: [[3, 5], [18, 36], [2.4, 4.4], [15, 70], [26, 70]],
  stamp: [[1, 1], [14, 26], [0.4, 1.2], [10, 60], [20, 60]],
  carrier: [[3, 5], [22, 44], [1.4, 3.2], [20, 100], [24, 60]],
  eel: [[3, 6], [38, 60], [1.5, 2.6], [50, 120], [44, 72]],
  'crawler night': [[3, 6], [16, 34], [1.8, 3.3], [24, 90], [32, 60]],
  'wisp night': [[2, 5], [15, 40], [0.9, 2.4], [14, 120], [16, 44]],
  'sentry night': [[3, 6], [18, 44], [1.6, 3.4], [15, 80], [18, 18]],
  'tumbler night': [[3, 6], [16, 36], [2.1, 3.6], [15, 80], [90, 190]],
  'doorman night': [[4, 7], [16, 34], [2.8, 4.8], [12, 60], [22, 60]],
  'stamp night': [[1, 1], [14, 26], [0.4, 1.2], [10, 60], [20, 60]],
  'carrier night': [[4, 8], [18, 38], [1.8, 3.6], [15, 80], [18, 50]],
  stoker: [[24, 44], [20, 44], [3.0, 5.4], [18, 60], [36, 90]],
  warden: [[60, 104], [17, 36], [4.6, 7.4], [8, 40], [36, 80]],
  // How fast the air runs out for every open crack, and what each plug gives back.
  leak: [[1, 1], [1, 1], [0.03, 0.06], [0, 30], [1, 1]],
  // Machines at once, the first gap and the last one, and the seconds until the bell.
  shift: [[3, 10], [90, 420], [1, 1], [30, 200], [45, 45]],
};
const guardian = (name) => !!WANT[name].won;
const job = (name) => { const [who, night] = name.split(' '); return { who, night: !!night }; };
const row = (name) => { const { who, night } = job(name); return DUELS[who].kind * 2 + (night ? 1 : 0); };

// The numbers as they stand in the engine.
const lines = readFileSync(FILE, 'utf8').split(/\r?\n/);
const spots = lines.flatMap((l, i) => (/^ {4}Skill \{/.test(l) ? [i] : []));
const read = (name) => lines[spots[row(name)]].match(/[\d.]+/g).map(Number);
const tidy = (v, i) => (i !== 2 ? Math.round(v) : v < 1 ? Math.round(v * 1000) / 1000 : Math.round(v * 100) / 100);
const place = (name, x) => REACH[name].map(([a, b], i) => tidy(a + (b - a) * x[i], i));
const inside = (name, skill) => REACH[name].map(([a, b], i) => (b === a ? 0.5 : Math.min(1, Math.max(0, (skill[i] - a) / (b - a)))));

const mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const tell = (fights) => ({ won: mean(fights.map((f) => (f.won ? 1 : 0))), knocks: mean(fights.map((f) => f.knocks)), secs: mean((fights.some((f) => f.won) ? fights.filter((f) => f.won) : fights).map((f) => f.secs)) });

// How far off the wanted fights these are.
function miss(name, seen, skill) {
  const want = WANT[name];
  let sum = 0;
  NAMES.forEach((_, i) => {
    if (want.won) sum += ((seen[i].won - want.won[i]) / 0.09) ** 2;
    else sum += ((seen[i].knocks - want.knocks[i]) / (0.06 + 0.22 * want.knocks[i])) ** 2 + (i && !name.endsWith('night') ? (Math.max(0, 0.98 - seen[i].won) / 0.04) ** 2 : 0);
  });
  sum += ((seen[1].secs - want.secs) / (0.22 * want.secs)) ** 2;
  // Among answers that do as well, the one nearest to the machine as it was made by hand.
  if (skill) { const [a, b] = [inside(name, skill), inside(name, HAND[name])]; sum += 0.5 * a.reduce((n, v, i) => n + (v - b[i]) ** 2, 0); }
  return sum;
}
const HAND = Object.fromEntries(Object.keys(WANT).map((n) => [n, read(n)]));

let team;
async function fights(name, skill, many, from, more = {}) {
  const jobs = NAMES.flatMap((person) => Array.from({ length: many }, (_, i) => ({ ...job(name), skill, person, seed: from + i, ...more })));
  const out = await team.run(jobs, guardian(name) ? 1 : 4);
  return NAMES.map((_, i) => tell(out.slice(i * many, (i + 1) * many)));
}
const pc = (v) => `${String(Math.round(v * 100)).padStart(3)}%`;
const say = (name, seen) => seen.map((s, i) => `${NAMES[i]} ${guardian(name) ? pc(s.won) : `${s.knocks.toFixed(2)}`}${WANT[name].won ? ` (${pc(WANT[name].won[i]).trim()})` : ` (${WANT[name].knocks[i]})`}`).join('  ') + `  ${seen[1].secs.toFixed(1)} s (${WANT[name].secs})`;

let rounds = 0;
async function tune(name) {
  let roll = 12345 + row(name) * 7919;
  const random = () => { roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0; return roll / 4294967296; };
  const many = guardian(name) ? 24 : 36;
  const { mean: best, story } = await cma({
    start: inside(name, HAND[name]), rounds: guardian(name) ? 10 : 14, guesses: 9, random,
    cost: (points, round) => { rounds++; return Promise.all(points.map(async (x) => { const skill = place(name, x); return miss(name, await fights(name, skill, many, 100000 + round * 1000), skill); })); },
  });
  const skill = place(name, best);
  // On fights it has never seen, next to the numbers made by hand.
  const many2 = guardian(name) ? 80 : 240;
  const [before, after] = await Promise.all([fights(name, HAND[name], many2, 900000), fights(name, skill, many2, 900000)]);
  console.log(`${name.padEnd(14)} ${JSON.stringify(HAND[name])} -> ${JSON.stringify(skill)}\n    before  ${say(name, before)}  off by ${miss(name, before).toFixed(1)}\n    after   ${say(name, after)}  off by ${miss(name, after).toFixed(1)}   (search: ${story.map((v) => v.toFixed(0)).join(' ')})`);
  return { name, skill, better: miss(name, after) + 1 < miss(name, before) };
}

const [what = 'check', extra] = process.argv.slice(2);
team = await pool();
if (what === 'check') {
  const many = +(extra || 200);
  let off = 0;
  await Promise.all(Object.keys(WANT).map(async (name) => {
    const seen = await fights(name, HAND[name], guardian(name) ? many / 2 : many, 500000);
    const m = miss(name, seen);
    if (m > (guardian(name) ? 14 : 12)) off++;
    console.log(`${name.padEnd(14)} ${say(name, seen)}  off by ${m.toFixed(1)}`);
  }));
  // The gentle way to play is for people like the first of these, who should win more often than not.
  for (const name of Object.keys(WANT).filter(guardian)) {
    const seen = await fights(name, undefined, many / 2, 700000, { gentle: true });
    if (seen[0].won < 0.6) off++;
    console.log(`${name}, gentle: ${seen.map((s, i) => `${NAMES[i]} ${pc(s.won)}`).join('  ')}`);
  }
  console.log(off ? `${off} far from what is wanted` : 'every machine is about as hard as it should be');
  process.exitCode = off ? 1 : 0;
} else if (what === 'sense') {
  // Not how hard it is, but whether the right things are hard.
  const many = +(extra || 100);
  const sticker = (n) => 1024 << n;
  let off = 0;
  const run = async (job, n = many) => tell(await team.run(Array.from({ length: n }, (_, i) => ({ ...job, seed: 800000 + i })), 2));
  const judge = (ok, words) => { if (!ok) off++; console.log(`${ok ? 'fine ' : 'WRONG'}  ${words}`); };
  await Promise.all([
    // Hammering the button must not be a way to play.
    ...['tumbler', 'doorman', 'carrier', 'stoker', 'warden'].map(async (who) => {
      const [mash, usual] = await Promise.all(['masher', 'usual'].map((person) => run({ who, person })));
      judge(WANT[who].won ? mash.won < 0.1 : mash.knocks > usual.knocks * 1.6, `hammering at the ${who}: ${pc(mash.won).trim()} won with ${mash.knocks.toFixed(1)} knocks, against ${pc(usual.won).trim()} with ${usual.knocks.toFixed(1)}`);
    }),
    // Courier 17 is a help, but whoever sees it sit down early can still win.
    Promise.all(['warden', 'alone'].map((who) => run({ who, person: 'usual' }))).then(([two, one]) => judge(one.won > 0.1 && one.won < two.won, `the warden with Courier 17 ${pc(two.won).trim()}, and without ${pc(one.won).trim()}`)),
    // A sticker helps, but does not win by itself.
    ...['stoker', 'warden'].map(async (who) => {
      const [none, star, three] = await Promise.all([sticker(5), sticker(2), sticker(0) | sticker(2) | sticker(4)].map((earned) => run({ who, person: 'usual', earned })));
      judge(star.won - none.won < 0.2 && three.won < 0.97, `the ${who} with a plain sticker ${pc(none.won).trim()}, with the magnetic star ${pc(star.won).trim()}, with star, three ways and oversize ${pc(three.won).trim()}`);
    }),
    // Runners get quicker the deeper they live. There still has to be time to get out of the way.
    ...['crawler', 'tumbler'].flatMap((who) => [1, 2, 3].map(async (deep) => {
      const [hp, warn, speed, rest, span] = HAND[who];
      const seen = await fights(who, [hp, warn - Math.floor(warn * deep / 8), speed * (1 + 0.09 * deep), rest - Math.floor(rest * deep / 6), span], many, 820000);
      judge(seen[1].knocks < 1.3 && seen[2].knocks < 0.6, `${who} on depth ${deep}: ${seen.map((s) => s.knocks.toFixed(2)).join(', ')} knocks`);
    })),
  ]);
  console.log(off ? `${off} do not make sense` : 'all of it makes sense');
  process.exitCode = off ? 1 : 0;
} else {
  const names = what === 'all' ? Object.keys(WANT) : what.split(',');
  // It takes long, so it says how far it is: every machine as it is done, and the rounds every minute.
  const began = Date.now();
  const tick = setInterval(() => console.log(`  ${Math.round((Date.now() - began) / 60000)} min: ${rounds} of ${names.reduce((n, name) => n + (guardian(name) ? 10 : 14), 0)} rounds`), 60000);
  const found = await Promise.all(names.map(tune));
  clearInterval(tick);
  if (extra === 'write') {
    for (const { name, skill, better } of found) {
      if (!better) { console.log(`${name}: not clearly better than before, so left alone`); continue; }
      const [hp, warn, speed, rest, span] = skill;
      lines[spots[row(name)]] = `    Skill { hp: ${hp}, warn: ${warn}, speed: ${Number.isInteger(speed) ? speed.toFixed(1) : speed}, rest: ${rest}, span: ${span} },`;
    }
    writeFileSync(FILE, lines.join('\n'));
    console.log('written to engine/skills.blood');
  }
}
await team.close();

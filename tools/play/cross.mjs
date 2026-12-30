// How hard is it to get over the spikes? Made-up people (duel.mjs) cross every pit on the ship, both ways, with
// whatever lives in that room, until they are over. A fight is tuned in an empty arena, so a machine that is fair
// there can still be cruel above a pit: it knocks you in, and shoots again before you are back on your feet.
//   node tools/play/cross.mjs [crossings of each kind] [part of a room's name] [out.json]
// Fails if anybody needs more lives for a pit than WANT allows.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { PEOPLE, USUAL } from './duel.mjs';
import { engine, Pilot } from './pilot.mjs';

// The most lives lost at one pit, on average, for [new, usual, sharp], on a phone and for a new one on Gentle, and the
// most hits from machines. The first real beginner called one pit by far the hardest place of the game, and died there
// ten times. Under the rules of that day it cost the new one 2.1 lives and the phone 2.0, with 6.8 hits, and no other
// pit came near on all three. The limits are about half of that. Falls are no part of it: the new one slips so often
// that any long jump costs lives, and nobody complained about those.
export const WANT = { lives: [9, 0.4, 0.1], thumb: 1, gentle: 1.5, hits: 3.5 };
const [STEP, LONG] = [6, 14];
const KIND = ['crawler', 'wisp', 'watcher', 'Warden', 'moth', 'tumbler', 'Stoker', 'doorman', 'stamp', 'carrier', 'mite', 'eel', 'Curfew'];
// On a phone one thumb does the jumping, the dashing and the swiping, and often lands on the button next to the right one.
const CROSS = { ...PEOPLE, thumb: { lag: 3, slip: 0.1, plans: 24, mixes: 0.3 } };

if (!isMainThread) {
  const cross = await course();
  // A crowded room may ask for more memory in the middle of a run. Then that run begins again.
  const steady = (what) => { for (let i = 0; ; i++) { try { return what(); } catch (x) { if (i > 5 || !/grew/.test(x.message)) throw x; } } };
  parentPort.on('message', (job) => parentPort.postMessage(job.find ? { ...job, route: steady(() => cross.way(job.n, job.back, job.least)) } : job.reach !== undefined ? { ...job, been: cross.reach(job.reach) } : { ...job, route: undefined, ...steady(() => cross.go(job)) }));
}

// Every stretch of spikes with a floor on both sides.
function pitsOf(K, e) {
  const T = K.TILE;
  const out = [];
  const solid = (c, r) => [T.HULL, T.SLICK].includes(e.tile(c, r));
  const stand = (c, r) => solid(c, r) && !solid(c, r - 1) && !solid(c, r - 2) && e.tile(c, r - 1) !== T.SPIKES;
  for (let r = 0; r < K.MAP_H; r++) for (let c = 1; c < K.MAP_W; c++) {
    if (e.tile(c, r) !== T.SPIKES || e.tile(c - 1, r) === T.SPIKES) continue;
    let end = c;
    while (e.tile(end + 1, r) === T.SPIKES) end++;
    const from = [c - 3, c - 2, c - 1].find((x) => stand(x, r) && stand(x + 1, r)) ?? (stand(c - 1, r) ? c - 1 : undefined);
    const to = [end + 3, end + 2, end + 1].find((x) => stand(x, r) && stand(x - 1, r)) ?? (stand(end + 1, r) ? end + 1 : undefined);
    if (end - c < 2 || from === undefined || to === undefined) continue;
    const room = K.RECTS.findIndex((q) => c * 16 >= q.x && c * 16 < q.x + q.w && r * 16 >= q.y && r * 16 < q.y + q.h);
    out.push({ room, row: r - 1, from, to, wide: end - c + 1 });
  }
  return out;
}

export async function course() {
  const { K, e } = await engine();
  const at = Object.fromEntries(K.HEAD.map((n, i) => [n, i]));
  const B = K.BUTTON;
  const dice = e.findDice();
  const pits = pitsOf(K, e);
  const has = (moves) => e.finds.reduce((all, f, i) => ('123'.includes(f.what) && moves & (1 << (f.what - 1)) ? all | (1 << i) : all), 0);
  const save = (moves, warm, cells, gentle) => {
    let taken = has(moves);
    e.finds.forEach((f, i) => { if (f.what === '+' && cells > 0) { cells--; taken |= 1 << i; } });
    return [3, 0, taken, 0, 1, 0, 0, (gentle ? 1 : 0) | (warm ? 24 : 0), 0, 0, 0, 0, 0, 0, 0];
  };
  // Which places somebody with these moves can get to.
  const reach = (moves) => {
    const room = 60000;
    const out = e.e.blood_alloc(4 * room, 16) >>> 0;
    const hunt = e.e.kip_hunt(moves, moves === 7 ? 1 : 0, 0, 0);
    const been = new Set();
    for (;;) {
      const n = e.e.kip_hunt_on(hunt, 4000, out, room);
      const a = new Uint32Array(e.e.memory.buffer, out, room);
      for (let i = 0; i < n; i++) been.add(Math.floor(((a[i + 3] >>> 16) + 7) / 16) * K.MAP_W + Math.floor(((a[i + 3] & 0xffff) + 5) / 16));
      if (a[2] || a[0] >= a[1]) return [...been];
    }
  };
  // The way over with nobody in it, for the first set of moves that has one, from those somebody has who stands here.
  const way = (n, back, least = 0) => {
    const o = pits[n];
    const [a, b] = back ? [o.to, o.from] : [o.from, o.to];
    for (const moves of [0, 1, 3, 7].filter((m) => m >= least)) {
      const p = new Pilot(K, e, 5, { quiet: true });
      e.drop();
      e.settle();
      e.load(save(moves, moves === 7, 0), 5);
      e.e.kip_duel(e.game, 46, 0, a, o.row, a, o.row);
      p.s = e.read();
      const found = p.seek((s, i) => Math.abs(s[i.x] + 5 - b * 16 - 8) < 14 && Math.abs(s[i.y] + 14 - (o.row + 1) * 16) < 8 && s[i.grounded], [{ col: b, row: o.row }], 60000);
      if (!found) continue;
      const steps = [];
      for (const bits of found.list) for (let i = 0; i < 5; i++) { p.play(bits); steps.push([p.s.x, p.s.y, bits]); }
      return { steps, moves };
    }
    return null;
  };
  const go = ({ n, back, person, warm, seed, route, gentle = false, watch = null }) => {
    const o = pits[n];
    const p = CROSS[person];
    let roll = (seed * 2654435761) >>> 0;
    const rnd = (m) => { roll = (Math.imul(roll, 1103515245) + 12345) >>> 0; return (roll >>> 8) % m; };
    e.drop();
    e.settle();
    const cells = Math.min(2, route.moves >> 1);
    const start = () => {
      e.settle();
      e.load(save(route.moves, warm || route.moves === 7, cells, gentle), seed + 77 * lives);
      e.e.kip_put(e.game, back ? o.to : o.from, o.row);
    };
    let lives = 0;
    start();
    let f;
    const look = () => { e.e.kip_read(e.game, e.sheet, 512); f = new Float32Array(e.e.memory.buffer, e.sheet, 512); };
    look();
    // All the machines on the ship and all the shots, which is more than `look` reads.
    const everything = () => { e.e.kip_read(e.game, e.sheet, 4096); return new Float32Array(e.e.memory.buffer, e.sheet, 4096).slice(); };
    const { steps } = route;
    const last = steps.at(-1);
    const along = () => {
      let [top, spot] = [-Infinity, 0];
      for (let i = 0; i < steps.length; i += 4) { const v = i - 1.6 * Math.hypot(steps[i][0] - f[at.x], steps[i][1] - f[at.y]); if (v > top) { top = v; spot = i; } }
      return top + (spot > steps.length - 6 ? 10 : 0);
    };
    // Everybody can see how the jump goes. Doing it in time, with somebody shooting, is another matter: from the closest
    // place on the way that has floor under it (or right here, in the air) the buttons of the way, a little early or late.
    const known = (head) => {
      const out = [...head];
      let [top, spot] = [Infinity, 0];
      for (let i = 0; i < steps.length; i++) { const v = Math.hypot(steps[i][0] - f[at.x], steps[i][1] - f[at.y]); if (v < top) { top = v; spot = i; } }
      if (top > 20) { const way = steps[spot][0] > f[at.x] ? B.RIGHT : B.LEFT; while (out.length < LONG) out.push(way | (rnd(3) ? 0 : B.JUMP)); return out; }
      spot += out.length * STEP + rnd(13) - 6;
      while (out.length < LONG) { const at1 = steps[Math.max(0, spot)]; out.push(at1 ? at1[2] : back ? B.LEFT : B.RIGHT); spot += STEP; }
      return out;
    };
    const over = () => (back ? f[at.x] <= last[0] + 8 : f[at.x] >= last[0] - 8) && f[at.grounded] && Math.abs(f[at.y] - last[1]) < 12;
    const acts = [0, 0, B.JUMP, B.JUMP, B.STRIKE, B.JUMP | B.STRIKE, route.moves & 2 ? B.DASH : 0, B.UP | B.STRIKE];
    const any = () => [0, B.LEFT, B.RIGHT][rnd(3)] | acts[rnd(acts.length)];
    const plan = (head) => { const out = [...head]; while (out.length < LONG) { const m = any(); for (let i = rnd(3); i >= 0 && out.length < LONG; i--) out.push(m); } return out; };
    // What it cost, and how: `twice` is into the spikes because of a hit, `again` a hit within a second and a half of being put back.
    const sum = { falls: 0, hits: 0, bulbs: 0, twice: 0, again: 0, by: {} };
    // Who was closest when it hurt: a shot, or a kind of machine.
    const whose = (b) => {
      let [name, close] = ['?', 60];
      const try1 = (d, w) => { if (d < close) [name, close] = [w, d]; };
      const n = b[at.foeCount];
      for (let i = 0; i < n; i++) { const o = K.HEAD_LEN + i * K.FOE_LEN; if (b[o + 6] > 0) try1(Math.hypot(b[o + 1] + 9 - b[at.x] - 5, b[o + 2] + 8 - b[at.y] - 7), KIND[b[o]] || b[o]); }
      for (let i = 0; i < b[at.shotCount]; i++) { const o = K.HEAD_LEN + n * K.FOE_LEN + i * 5; try1(Math.hypot(b[o] + 4 - b[at.x] - 5, b[o + 1] + 4 - b[at.y] - 7) - 8, 'shot'); }
      return name;
    };
    let best = plan([]);
    let [frames, hitAt, backAt] = [0, -999, -999];
    while (frames < 60 * 60 && lives < 6) {
      if (watch) watch(`${(f[at.x] / 16).toFixed(0)},${(f[at.y] / 16).toFixed(0)}:${f[at.hp]}`);
      const here = e.copy();
      const hp = f[at.hp];
      const fixed = best.slice(0, p.lag);
      const ways = Array.from({ length: (p.plans >> 2) + 1 }, () => known(fixed));
      let top = -Infinity;
      for (let k = 0; k <= p.plans; k++) {
        const w = !k ? best : k % 4 === 1 ? ways[k >> 2] : plan(fixed);
        if (k) e.paste(here);
        new DataView(e.e.memory.buffer).setBigUint64(dice, (BigInt(rnd(1 << 24)) << 32n) | BigInt(rnd(1 << 24) | 1), true);
        let score = 0;
        for (const bits of w) {
          for (let i = 0; i < STEP; i++) e.tick(bits);
          look();
          if (f[at.dead]) { score -= 900; break; }
          if (over()) { score += 200; break; }
        }
        score += along() + (f[at.hp] - hp) * 60 - (f[at.spiked] ? 40 : 0);
        if (score > top) { top = score; best = w; }
      }
      e.paste(here);
      look();
      let bits = best[0];
      if (rnd(1000) / 1000 < p.slip) bits = rnd(2) ? any() : 0;
      const keys = [B.JUMP, B.STRIKE, ...(route.moves & 2 ? [B.DASH] : [])];
      if (p.mixes && keys.some((b) => bits & b) && rnd(1000) / 1000 < p.mixes) bits = (bits & (B.LEFT | B.RIGHT)) | keys[rnd(keys.length)];
      for (let i = 0; i < STEP; i++) {
        const [had, was] = [f[at.hp], f[at.spiked]];
        const before = everything();
        e.tick(bits);
        look();
        frames++;
        if (was && !f[at.spiked]) backAt = frames;
        if (f[at.hp] < had || (f[at.spiked] && !was)) {
          sum.bulbs += had - f[at.hp];
          if (f[at.spiked] && !was) { sum.falls++; if (frames - hitAt < 70) sum.twice++; } else { sum.hits++; const w = whose(before); sum.by[w] = (sum.by[w] || 0) + 1; hitAt = frames; if (frames - backAt < 90) sum.again++; }
        }
        if (f[at.dead]) { lives++; start(); look(); best = plan([]); [hitAt, backAt] = [-999, -999]; break; }
        if (over()) return { ...sum, lives, secs: frames / 60, moves: route.moves };
      }
      best = plan(best.slice(1));
    }
    return { ...sum, lives, secs: frames / 60, moves: route.moves, late: true };
  };
  return { pits, go, way, reach };
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const [many = '24', part = '', file] = process.argv.slice(2);
  const { K, e } = await engine();
  const pits = pitsOf(K, e);
  const people = [...USUAL.map((person) => ({ person })), { person: 'thumb' }, { person: 'new', gentle: true }];
  const crew = (size) => Array.from({ length: size }, () => new Worker(fileURLToPath(import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 1024 } }));
  const share = async (jobs, team) => {
    const out = [];
    await Promise.all(team.map((w) => new Promise((ok, no) => {
      const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else ok(); };
      w.removeAllListeners();
      w.on('message', (m) => { out.push(m); next(); });
      w.on('error', no);
      next();
    })));
    return out;
  };
  const near = pits.map((o, n) => [o, n]).filter(([o]) => K.ROOMS[o.room].name.toLowerCase().includes(part.toLowerCase()));
  // Looking through the whole ship leaves an engine with a big memory, and big memories are slow to copy. So these four go home afterwards.
  const scouts = crew(4);
  const been = Object.fromEntries((await share([0, 1, 3, 7].map((reach) => ({ reach })), scouts)).map((o) => [o.reach, new Set(o.been)]));
  await Promise.all(scouts.map((w) => w.terminate()));
  const team = crew(Math.max(1, availableParallelism() - 3));
  const first = (o) => [0, 1, 3, 7].find((m) => [o.from, o.to].some((c) => [0, 1].some((up) => been[m].has((o.row - up) * K.MAP_W + c)))) ?? 7;
  const ways = (await share(near.flatMap(([o, n]) => [false, true].map((back) => ({ find: true, n, back, least: first(o) }))), team)).filter((w) => w.route);
  const jobs = [];
  for (const { n, back, route } of ways) for (const warm of route.moves === 7 ? [true] : [false, true]) for (const who of people) for (let i = 0; i < +many; i++) jobs.push({ n, back, warm, ...who, route, seed: 1000 + i });
  const all = await share(jobs, team);
  await Promise.all(team.map((w) => w.terminate()));
  if (file) writeFileSync(file, JSON.stringify({ pits, all }));
  const mean = (l, key) => l.reduce((s, o) => s + o[key], 0) / (l.length || 1);
  const blame = (l) => { const n = {}; for (const a of l) for (const [k, v] of Object.entries(a.by)) n[k] = (n[k] || 0) + v / l.length; return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') || 'nobody'; };
  let wrong = 0;
  const rows = [];
  pits.forEach((o, n) => { for (const back of [false, true]) for (const warm of [false, true]) {
    const of = people.map((q) => all.filter((a) => a.n === n && a.back === back && a.warm === warm && a.person === q.person && !!a.gentle === !!q.gentle));
    if (!of[0].length) continue;
    const lives = of.map((l) => mean(l, 'lives'));
    const bulbs = of.map((l) => mean(l, 'bulbs'));
    const bad = USUAL.some((_, i) => lives[i] > WANT.lives[i]) || mean(of[0], 'hits') - mean(of[0], 'lives') > WANT.hits || lives[3] > WANT.thumb || lives[4] > WANT.gentle;
    if (bad) wrong++;
    rows.push([lives[0] + lives[1] * 2, `${bad ? '!' : ' '} ${`${K.ROOMS[o.room].name} ${o.from},${o.row} ${back ? '<-' : '->'} ${o.wide} wide${warm ? ', later' : ''}`.padEnd(48)} ${'with nothing,claws,,dash,,,,double jump'.split(',')[of[0][0].moves].padEnd(12)} lives ${lives.map((v) => v.toFixed(2)).join(' ')}   bulbs ${bulbs.map((v) => v.toFixed(1)).join(' ')}   falls ${mean(of[0], 'falls').toFixed(1)} (${mean(of[0], 'twice').toFixed(1)} after a hit)   hits ${mean(of[0], 'hits').toFixed(1)} (${mean(of[0], 'again').toFixed(1)} just put back)   by ${blame(of.slice(0, 4).flat())}   ${mean(of[1], 'secs').toFixed(0)} s${of.flat().some((a) => a.late) ? `  ${of.flat().filter((a) => a.late).length} never got over` : ''}`]);
  } });
  console.log('Lives and bulbs that a pit costs [new, usual, sharp, on a phone, new on Gentle]; falls and hits for the new one');
  rows.sort((a, b) => b[0] - a[0]).forEach(([, t]) => console.log(t));
  console.log(wrong ? `${wrong} pits are too cruel` : 'every pit is fair');
  process.exit(wrong ? 1 : 0);
}

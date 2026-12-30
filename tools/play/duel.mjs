// A made-up person against one machine. The person tries out many short plans in their head and goes
// with the best, but sees everything late, cannot see what the machine will do, and slips.
import { engine, Pilot } from './pilot.mjs';

const STEP = 6; // frames that every button choice lasts
const LONG = 14; // choices in one plan

// Three people. `lag` is how many choices pass before something seen turns into buttons, so 2, 3 and
// 4 of them are 200, 300 and 400 ms. `slip` is how often a choice comes out wrong.
export const PEOPLE = {
  new: { lag: 4, slip: 0.2, plans: 12 },
  usual: { lag: 3, slip: 0.1, plans: 24 },
  sharp: { lag: 2, slip: 0.03, plans: 40 },
  // Somebody who only runs at whatever is closest and hammers the button.
  masher: { lag: 3, slip: 0.1, plans: 0, mash: true },
};
// The three that the numbers are made for.
export const USUAL = ['new', 'usual', 'sharp'];

// What a duel is like: the letter on the map, where the two stand, and what Kinipä has by then.
export const DUELS = {
  crawler: { kind: 0, letter: 'c', moves: 1, cells: 1, at: [104, 14] },
  wisp: { kind: 1, letter: 'f', moves: 1, cells: 1, at: [103, 10] },
  sentry: { kind: 2, letter: 't', moves: 1, cells: 1, at: [106, 14] },
  tumbler: { kind: 5, letter: 'r', moves: 3, cells: 2, at: [105, 14] },
  doorman: { kind: 7, letter: 'd', moves: 3, cells: 2, at: [103, 14] },
  // Inside it there are three mites, or five on the night shift, and they have to go too.
  carrier: { kind: 9, letter: 'p', moves: 3, cells: 2, at: [105, 14], inside: [3, 5] },
  // It needs a real ceiling to hang from, so it stands where one of them does in the ship.
  stamp: { kind: 8, letter: 'h', moves: 3, cells: 2, from: [109, 48], at: [118, 46], cross: 122 },
  // In the pool, and with all the breath in the world.
  eel: { kind: 11, letter: 'q', moves: 3, cells: 2, from: [84, 99], at: [97, 98], skills: [[26, 3, 200, 0.16, 60000, 1]] },
  stoker: { kind: 6, letter: 'K', moves: 3, cells: 3, from: [157, 82], at: [167, 82], limit: 180 },
  // Nobody gets there without Courier 17, and some come out of it alone. The two lamps are where a bulb can be had.
  warden: { kind: 3, letter: 'W', moves: 7, cells: 5, at: [108, 14], limit: 180, earned: 1 << 23, lamps: [96, 113] },
  alone: { kind: 3, letter: 'W', moves: 7, cells: 5, at: [108, 14], limit: 180, lamps: [96, 113] },
  // The rooms against the clock. Each crack and the loose thing to press over it, nearest first, before the air is gone the first time.
  leak: { kind: 14, letter: 'A', moves: 3, cells: 3, from: [36, 90], at: [36, 90], limit: 90, plugs: [[3, 2], [2, 1], [0, 0]] },
  shift: { kind: 13.5, letter: 'C', moves: 3, cells: 3, from: [136, 99], at: [134, 99], limit: 120 },
};

export async function arena() {
  const { K, e } = await engine();
  const dice = e.findDice();
  const at = Object.fromEntries(K.HEAD.map((n, i) => [n, i]));
  const MATE = K.HEAD.length + 47; // where the sheet tells about Courier 17
  const B = K.BUTTON;
  const memory = () => e.e.memory.buffer;
  // The quickest way from crack to crack, which the made-up people follow as well as they can. For each: how to have all the time in the world, the letter, and what says that it is done.
  const TASK = {
    leak: { slow: [28, 1, 1, 0.0001, 0, 1], letter: 79, done: 'sealed', prize: 1048576 },
  };
  const known = {};
  const lead = (who) => {
    if (known[who]) return known[who];
    const ways = known[who] = [];
    const t = TASK[who];
    const d = DUELS[who];
    const p = new Pilot(K, e, 5, { quiet: true });
    e.drop();
    e.load([3, 0, bit('12'), 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 5);
    e.e.kip_skill(e.game, ...t.slow);
    e.e.kip_duel(e.game, d.letter.charCodeAt(0), 0, ...d.from, ...d.at);
    e.settle();
    p.s = e.read();
    const walk = (won, goal, what) => {
      const found = p.seek(won, [goal], 400000);
      if (!found) throw new Error(`no way to ${what}`);
      const way = [];
      for (const bits of found.list) for (let i = 0; i < 5; i++) { p.play(bits); way.push([p.s.x, p.s.y]); }
      return way;
    };
    // Two legs for every crack: to the loose thing, and with it to the glass.
    for (const [thing, nth] of d.plugs || []) {
      const o = p.s.loose[thing];
      ways.push({ grab: true, nth, way: walk((s, i) => s[i.near] === t.letter && s[i.nearNth] === thing, { col: Math.floor(o.x / 16), row: Math.floor(o.y / 16) }, `loose thing ${thing}`) });
      p.play(B.SPARK, 1);
      if (!p.s.holding) throw new Error(`loose thing ${thing} slipped away`);
      ways.push({ nth, way: walk((s, i) => s[i.sealed] & (1 << nth) || s[i.abilitiesHigh] & 16, e.cracks[nth], `crack ${nth}`) });
    }
    return ways;
  };
  const bit = (what) => e.finds.reduce((all, f, i) => (what.includes(f.what) ? all | (1 << i) : all), 0);

  // `skill` is [hp, warn, speed, rest, span], or nothing for the numbers in the engine. `earned` is for
  // stickers and the like, and with `cross` it is enough to get past the machine.
  return function duel({ who, night = false, skill, person, seed, gentle = false, earned = 0, cross = false, watch = null }) {
    const d = DUELS[who];
    const p = typeof person === 'string' ? PEOPLE[person] : person;
    const task = TASK[who];
    let roll = (seed * 2654435761) >>> 0;
    const rnd = (n) => { roll = (Math.imul(roll, 1103515245) + 12345) >>> 0; return (roll >>> 8) % n; };
    const chance = () => rnd(100000) / 100000;

    const route = task && lead(who);
    const [turned, clock] = task ? [at[task.done], at.air] : [];
    let taken = bit(d.moves === 7 ? '123' : d.moves === 3 ? '12' : '1');
    let cells = d.cells + (night ? 1 : 0);
    e.finds.forEach((f, i) => { if (f.what === '+' && cells > 0) { cells--; taken |= 1 << i; } });
    e.drop();
    e.load([3, 0, taken, 0, 1, 0, 0, gentle ? 1 : 0, earned | (d.earned || 0), 0, 0, 0, 0, 0, 0], seed);
    for (const more of d.skills || []) e.e.kip_skill(e.game, ...more);
    if (skill) e.e.kip_skill(e.game, d.kind * 2 + (night ? 1 : 0), ...skill);
    const [col, row] = d.from || [97, 14];
    const [c, r] = d.at;
    e.e.kip_duel(e.game, d.letter.charCodeAt(0), night ? 1 : 0, col, row, c, r);

    // Straight from the sheet, since this is read millions of times.
    let f;
    const look = () => { e.e.kip_read(e.game, e.sheet, 512); f = new Float32Array(memory(), e.sheet, 512); };
    const foe = K.HEAD_LEN;
    const bridge = (d.lamps || []).map((c) => 1 << e.lamps.findIndex((l) => l.col === c && l.row === 14));
    const goal = d.cross ? d.cross * 16 : cross ? (c + 7) * 16 : 0;
    const timed = route || d.letter === 'C';
    const prize = task ? task.prize : 524288;
    // What is left to beat, the ones still inside too, and how far away the nearest is.
    let left = 0;
    let near = 0;
    let side = 0; // where the nearest one is
    const count = () => {
      left = 0;
      near = 1e9;
      for (let i = 0; i < f[at.foeCount]; i++) {
        const o = foe + i * K.FOE_LEN;
        if (f[o + 6] <= 0) continue;
        left += f[o + 6];
        const away = Math.hypot(f[o + 1] + 10 - f[at.x], (f[o + 2] - f[at.y]) * 0.6);
        if (away < near) { near = away; side = f[o + 1] + 6 - f[at.x]; }
      }
      if (d.inside) left += Math.max(0, d.inside[night ? 1 : 0] - (f[at.foeCount] - 1));
      if (near === 1e9) near = 0;
    };
    const owned = () => (task?.over && f[at[task.over]]) || (f[at.abilities] | (f[at.abilitiesHigh] << 16)) & prize;
    const over = () => { if (timed) return owned(); if (goal) return f[at.x] > goal; if (d.letter === 'K') return f[at.warm]; if (d.letter === 'W') return f[at.freed]; count(); return left <= 0; };
    const acts = [0, 0, B.JUMP, B.STRIKE, B.STRIKE, B.JUMP | B.STRIKE, d.moves & 2 ? B.DASH : 0, B.DOWN | B.STRIKE, B.UP | B.STRIKE];
    const lamp = () => d.lamps && f[at.near] === 108 && f[at.charge] >= 3 && f[at.hp] < f[at.maxHp];
    const any = () => lamp() && !rnd(4) ? B.SPARK : who === 'leak' || f[at.wet] ? [0, B.LEFT, B.RIGHT][rnd(3)] | [0, B.UP, B.DOWN][rnd(3)] | (who !== 'leak' && !rnd(3) ? B.STRIKE : rnd(4) ? 0 : rnd(4) ? B.JUMP : B.DASH) : [0, B.LEFT, B.RIGHT][rnd(3)] | acts[rnd(acts.length)];
    const plan = (start) => { const out = [...start]; while (out.length < LONG) { const m = any(); for (let i = m === B.DOWN ? 5 + rnd(9) : rnd(3); i >= 0 && out.length < LONG; i--) out.push(m); } return out; };

    // How far along the way to the next valve this place is. Off the way counts against it.
    const along = () => {
      let n = 0;
      while (n < route.length && (f[turned] & (1 << route[n].nth) || (route[n].grab && f[at.holding]))) n++;
      if (n === route.length || owned()) return route.length * 900 + 300;
      const { way, grab } = route[n];
      // Loose things drift off, so close to one it is where it is now that counts.
      if (grab) {
        let close = 90;
        for (let i = K.HEAD.length; i < K.HEAD.length + 12; i += 3) if (f[i] && !f[i + 2]) close = Math.min(close, Math.hypot(f[i] - f[at.x] - 5, f[i + 1] - f[at.y] - 7));
        if (close < 90) return n * 900 + 400 - close * 2;
      }
      let [top, spot] = [-Infinity, 0];
      for (let i = 0; i < way.length; i += 4) { const v = i - 1.6 * Math.hypot(way[i][0] - f[at.x], way[i][1] - f[at.y]); if (v > top) { top = v; spot = i; } }
      return n * 900 + top + (spot > way.length - 6 ? 10 : 0);
    };
    // All the machines in the hall, and how close the nearest one is.
    const crowd = () => { let [sum, near] = [0, 300]; for (let i = 0; i < f[at.foeCount]; i++) { const o = foe + i * K.FOE_LEN; if (f[o + 6] <= 0 || f[o + 2] < 85 * 16) continue; sum += f[o + 6]; near = Math.min(near, Math.hypot(f[o + 1] + 8 - f[at.x], f[o + 2] - f[at.y])); } return [sum, near]; };
    look();
    e.settle();
    let best = plan([]);
    let frames = 0;
    let full = f[at.charge];
    let knocks = 0;
    let at_thing = 0;
    // Lamps lit, drops of light taken, and whether the courier has had to sit down.
    const tally = { lit: 0, healed: 0, mate: 0, burns: [] };
    const burning = bridge.map(() => 0);
    // What the machine did, by the number of each state, and how often.
    const did = {};
    let state = -1;
    const most = (d.limit || 40) * 60;
    while (frames < most) {
      if (watch && frames % (watch.every || 60) === 0) watch({ at: [f[at.x] / 16, f[at.y] / 16].map((v) => +v.toFixed(1)), along: route && +along().toFixed(0), near: f[at.near], nth: f[at.nearNth], holding: f[at.holding], done: route && f[turned], clock: route && +f[clock].toFixed(0), hp: f[at.hp], vx: +f[at.vx].toFixed(1), vy: +f[at.vy].toFixed(1) });
      const here = e.copy();
      const hp = f[at.hp];
      count();
      const foeHp = left;
      const [mob] = d.letter === 'C' ? crowd() : [0];
      const fixed = best.slice(0, p.lag);
      let top = -Infinity;
      for (let k = 0; k <= p.plans; k++) {
        const way = k ? plan(fixed) : best;
        if (k) e.paste(here);
        // Nobody sees the machine's next idea.
        new DataView(memory()).setBigUint64(dice, (BigInt(rnd(1 << 24)) << 32n) | BigInt(rnd(1 << 24) | 1), true);
        let score = 0;
        for (const bits of way) {
          for (let i = 0; i < STEP; i++) e.tick(bits);
          look();
          if (f[at.dead]) { score -= 900; break; }
          if (route && !f[clock] && !over()) { score -= 600; break; }
          if (over()) { score += 200; break; }
        }
        count();
        // A knock is worth taking when the clock runs.
        if (route) score += along() + (foeHp - left) * 12;
        if (d.letter === 'C') { const [sum, near] = crowd(); score += Math.max(-4, mob - sum) * 7 - (near < 26 ? 6 : near > 150 ? 3 : 0); }
        const away = timed ? 0 : goal ? Math.max(0, goal - f[at.x]) : near;
        // Whoever is hurt and has light in the tail goes to a dark lamp when there is time for it.
        if (d.lamps && f[at.charge] >= 3 && f[at.hp] < f[at.maxHp]) score -= Math.min(...d.lamps.map((c, i) => (f[at.lamps1] & bridge[i] ? 400 : Math.abs(c * 16 + 3 - f[at.x])))) * 0.05;
        score += (f[at.hp] - hp) * 60 + (goal || timed ? 0 : (foeHp - left) * 9) - away * (goal ? 0.12 : 0.03);
        if (score > top) { top = score; best = way; }
      }
      e.paste(here);
      let bits = p.mash ? (side < 0 ? B.LEFT : B.RIGHT) | (rnd(3) ? B.STRIKE : B.JUMP | B.STRIKE) : best[0];
      if (chance() < p.slip) bits = rnd(2) ? any() : 0;
      // Whoever is close to a loose thing takes it, as soon as they have noticed that they are.
      if (route) { const next = route.find((r) => !(f[turned] & (1 << r.nth))); at_thing = f[at.near] === task.letter && next && !f[at.holding] ? at_thing + 1 : 0; if (at_thing > p.lag - 1) { bits = B.SPARK; at_thing = 0; } }
      for (let i = 0; i < STEP; i++) {
        e.tick(bits);
        const had = f[at.hp];
        look();
        frames++;
        if (!goal && f[foe + 7] !== state) { state = f[foe + 7]; did[state] = (did[state] || 0) + 1; }
        if (f[at.hp] < had) knocks += had - f[at.hp];
        if (d.lamps) {
          if (f[at.hp] > had) tally.healed++;
          if (f[at.charge] < full - 1) tally.lit++;
          full = f[at.charge];
          if (f[MATE] === 5 && !tally.mate) tally.mate = frames / 60;
          // How long a lamp burns.
          bridge.forEach((b, i) => {
            if (f[at.lamps1] & b) burning[i]++;
            else { if (burning[i]) tally.burns.push(burning[i] / 60); burning[i] = 0; }
          });
        }
        if (route && f[at.spiked]) return { won: false, secs: frames / 60, knocks };
        if (f[at.dead]) return { won: false, secs: frames / 60, knocks, did, ...tally };
        if (over()) return { won: true, secs: frames / 60, knocks, did, ...tally };
      }
      best = plan(best.slice(1));
    }
    return { won: false, late: true, secs: frames / 60, knocks, did, ...tally };
  };
}

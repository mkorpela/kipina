// A made-up person against one machine. The person tries out many short plans in their head and goes
// with the best, but sees everything late, cannot see what the machine will do, and slips.
import { engine } from './pilot.mjs';

const STEP = 6; // frames that every button choice lasts
const LONG = 14; // choices in one plan

// Three people. `lag` is how many choices pass before something seen turns into buttons, so 2, 3 and
// 4 of them are 200, 300 and 400 ms. `slip` is how often a choice comes out wrong.
export const PEOPLE = {
  new: { lag: 4, slip: 0.2, plans: 12 },
  usual: { lag: 3, slip: 0.1, plans: 24 },
  sharp: { lag: 2, slip: 0.03, plans: 40 },
};

// What a duel is like: the letter on the map, where the two stand, and what Kinipä has by then.
export const DUELS = {
  crawler: { kind: 0, letter: 'c', moves: 1, cells: 1, at: [104, 14] },
  wisp: { kind: 1, letter: 'f', moves: 1, cells: 1, at: [103, 10] },
  sentry: { kind: 2, letter: 't', moves: 1, cells: 1, at: [106, 14] },
  tumbler: { kind: 5, letter: 'r', moves: 3, cells: 2, at: [105, 14] },
  doorman: { kind: 7, letter: 'd', moves: 3, cells: 2, at: [103, 14] },
  // Inside it there are three mites, or five on the night shift, and they have to go too.
  carrier: { kind: 9, letter: 'p', moves: 3, cells: 2, at: [105, 14], inside: [3, 5] },
  stamp: { kind: 8, letter: 'h', moves: 3, cells: 2, at: [104, 10], cross: 110 },
  stoker: { kind: 6, letter: 'K', moves: 3, cells: 3, from: [157, 82], at: [167, 82], limit: 180 },
  warden: { kind: 3, letter: 'W', moves: 7, cells: 5, at: [111, 14], limit: 180 },
};

export async function arena() {
  const { K, e } = await engine();
  const dice = e.findDice();
  const at = Object.fromEntries(K.HEAD.map((n, i) => [n, i]));
  const B = K.BUTTON;
  const memory = () => e.e.memory.buffer;
  const bit = (what) => e.finds.reduce((all, f, i) => (what.includes(f.what) ? all | (1 << i) : all), 0);

  // `skill` is [hp, warn, speed, rest, span], or nothing for the numbers in the engine.
  return function duel({ who, night = false, skill, person, seed, gentle = false }) {
    const d = DUELS[who];
    const p = typeof person === 'string' ? PEOPLE[person] : person;
    let roll = (seed * 2654435761) >>> 0;
    const rnd = (n) => { roll = (Math.imul(roll, 1103515245) + 12345) >>> 0; return (roll >>> 8) % n; };
    const chance = () => rnd(100000) / 100000;

    let taken = bit(d.moves === 7 ? '123' : d.moves === 3 ? '12' : '1');
    let cells = d.cells + (night ? 1 : 0);
    e.finds.forEach((f, i) => { if (f.what === '+' && cells > 0) { cells--; taken |= 1 << i; } });
    e.drop();
    e.load([2, 0, taken, 0, 1, 0, 0, gentle ? 1 : 0, 0, 0, 0, 0, 0, 0, 0], seed);
    if (skill) e.e.kip_skill(e.game, d.kind * 2 + (night ? 1 : 0), ...skill);
    const [col, row] = d.from || [97, 14];
    const [c, r] = d.at;
    e.e.kip_duel(e.game, d.letter.charCodeAt(0), night ? 1 : 0, col, row, c, r);

    // Straight from the sheet, since this is read millions of times.
    let f;
    const look = () => { e.e.kip_read(e.game, e.sheet, 512); f = new Float32Array(memory(), e.sheet, 512); };
    const foe = K.HEAD_LEN;
    const goal = d.cross ? d.cross * 16 : 0;
    // What is left to beat, the ones still inside too, and how far away the nearest is.
    let left = 0;
    let near = 0;
    const count = () => {
      left = 0;
      near = 1e9;
      for (let i = 0; i < f[at.foeCount]; i++) {
        const o = foe + i * K.FOE_LEN;
        if (f[o + 6] <= 0) continue;
        left += f[o + 6];
        near = Math.min(near, Math.hypot(f[o + 1] + 10 - f[at.x], (f[o + 2] - f[at.y]) * 0.6));
      }
      if (d.inside) left += Math.max(0, d.inside[night ? 1 : 0] - (f[at.foeCount] - 1));
      if (near === 1e9) near = 0;
    };
    const over = () => { if (goal) return f[at.x] > goal; if (d.letter === 'K') return f[at.warm]; if (d.letter === 'W') return f[at.freed]; count(); return left <= 0; };
    const acts = [0, 0, B.JUMP, B.STRIKE, B.STRIKE, B.JUMP | B.STRIKE, d.moves & 2 ? B.DASH : 0, B.DOWN | B.STRIKE, B.UP | B.STRIKE];
    const any = () => [0, B.LEFT, B.RIGHT][rnd(3)] | acts[rnd(acts.length)];
    const plan = (start) => { const out = [...start]; while (out.length < LONG) { const m = any(); for (let i = rnd(3); i >= 0 && out.length < LONG; i--) out.push(m); } return out; };

    look();
    let best = plan([]);
    let frames = 0;
    let knocks = 0;
    // What the machine did, by the number of each state, and how often.
    const did = {};
    let state = -1;
    const most = (d.limit || 40) * 60;
    while (frames < most) {
      const here = e.copy();
      const hp = f[at.hp];
      count();
      const foeHp = left;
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
          if (over()) { score += 200; break; }
        }
        count();
        const away = goal ? Math.max(0, goal - f[at.x]) : near;
        score += (f[at.hp] - hp) * 60 + (goal ? 0 : (foeHp - left) * 9) - away * (goal ? 0.12 : 0.03);
        if (score > top) { top = score; best = way; }
      }
      e.paste(here);
      let bits = best[0];
      if (chance() < p.slip) bits = rnd(2) ? any() : 0;
      for (let i = 0; i < STEP; i++) {
        e.tick(bits);
        const had = f[at.hp];
        look();
        frames++;
        if (!goal && f[foe + 7] !== state) { state = f[foe + 7]; did[state] = (did[state] || 0) + 1; }
        if (f[at.hp] < had) knocks += had - f[at.hp];
        if (f[at.dead]) return { won: false, secs: frames / 60, knocks, did };
        if (over()) return { won: true, secs: frames / 60, knocks, did };
      }
      best = plan(best.slice(1));
    }
    return { won: false, late: true, secs: frames / 60, knocks, did };
  };
}

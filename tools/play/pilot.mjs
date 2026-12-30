// Plays the whole game by itself, with the real engine: finds a way to every pickup, solves the
// puzzles, lights lamps, shops, gardens, beats both guardians and walks to the ending. Writes the
// buttons it pressed, which replay.mjs then plays on the page.
//   node tools/play/pilot.mjs [out/run.json] [stage] [seed]     (the stages are listed near the end)
//   node tools/play/pilot.mjs out/runs/whole.json whole 7 on    (goes on with the step at which that run stopped)
// Ways that were found are kept in tools/play/ways, and are tried first the next time. WAYS=new looks for all of them
// again, and WAYS=off neither reads nor writes any.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export async function engine() {
  const js = resolve(dirname(fileURLToPath(import.meta.url)), '../../web/js');
  const ctx = vm.createContext({ console, atob, WebAssembly, Uint8Array, Uint32Array, Float32Array, Date });
  for (const f of ['story', 'wasm', 'engine']) vm.runInContext(readFileSync(`${js}/${f}.js`, 'utf8'), ctx);
  const K = vm.runInContext('K', ctx);
  const e = await K.Engine.open();
  // Room for the most crowded fight, made now by a second game that is given back at once.
  const pair = [e.e.kip_new(0, 1), e.e.kip_new(0, 2)];
  for (const g of pair) { e.game = g; e.drop(); }
  // A game is a stretch of memory, so copying that stretch copies the game.
  const from = 1040384;
  let size = 0;
  const all = () => {
    if (size && e.e.memory.buffer.byteLength !== size) throw new Error('the engine grew its memory, so copies are no longer safe');
    size = e.e.memory.buffer.byteLength;
    return new Uint8Array(e.e.memory.buffer);
  };
  // Between two games there are no copies, so it may have grown then.
  e.settle = () => { size = 0; };
  e.copy = () => all().slice(from);
  e.paste = (m) => all().set(m, from);
  // Thousands of copies that differ little are kept as the pages that differ from `base`.
  const PAGE = 32; // eight-byte words
  e.copyFrom = (base) => {
    const now = new BigUint64Array(all().buffer, from);
    const old = new BigUint64Array(base.buffer);
    const out = [];
    for (let p = 0; p < now.length; p += PAGE) {
      for (let i = p; i < p + PAGE; i++) if (now[i] !== old[i]) { out.push(p, now.slice(p, p + PAGE)); break; }
    }
    return out;
  };
  e.pasteOver = (base, pages) => {
    e.paste(base);
    const now = new BigUint64Array(e.e.memory.buffer, from);
    for (let i = 0; i < pages.length; i += 2) now.set(pages[i + 1], pages[i]);
  };
  // Where the game keeps its dice, so that a planner can be kept from seeing the future.
  e.findDice = () => {
    const at = [];
    for (const seed of [1000003, 2000003]) {
      e.game = e.e.kip_new(0, seed);
      const words = new BigUint64Array(all().buffer, from);
      at.push([...words.keys()].filter((i) => words[i] === BigInt(seed)));
      e.drop();
    }
    const both = at[0].filter((i) => at[1].includes(i));
    if (!both.length) throw new Error('cannot find the dice');
    return from + both[0] * 8;
  };
  return { K, e };
}

const HOLD = 5;
// How far from a known way somebody may be to be led along it, in tiles, and what a tile beside it costs, in frames.
const BESIDE = 5;
const ASTRAY = 18;

// A way as it is kept: where it began and what for, the buttons of every fifth frame, and the tiles it went through.
const WAYS = new URL('./ways/', import.meta.url);
const short = (list) => { const out = []; for (const b of list) { const last = out.at(-1); if (last?.[0] === b) last[1]++; else out.push([b, 1]); } return out.map(([b, n]) => (n > 1 ? `${b}x${n}` : `${b}`)).join(' '); };
const long = (text) => text.split(' ').flatMap((w) => { const [b, n = 1] = w.split('x').map(Number); return Array(n).fill(b); });
// A stage that has no list of its own yet begins with those of all the others.
const readWays = (stage) => {
  if (process.env.WAYS || !existsSync(WAYS)) return [];
  const own = `${stage}.json`;
  const all = readdirSync(WAYS).filter((f) => f.endsWith('.json')).sort();
  return (all.includes(own) ? [own] : all).flatMap((f) => JSON.parse(readFileSync(new URL(f, WAYS), 'utf8'))).map(({ from, goals, moves, lost, keys, tiles, none, fight }) => { if (none) return { goals, none }; if (fight) return { fight, plan: long(keys) }; let q = 0; return { from, goals, moves, lost, keys: long(keys), tiles: long(tiles).map((d) => (q += d)) }; });
};
const writeWays = (stage, ways) => {
  mkdirSync(WAYS, { recursive: true });
  const line = ({ from, goals, moves, lost, keys, tiles, none, fight, plan }) => JSON.stringify(none ? { goals, none } : fight ? { fight, keys: short(plan) } : { from, goals, moves, lost, keys: short(keys), tiles: short(tiles.map((q, i) => q - (i ? tiles[i - 1] : 0))) });
  writeFileSync(new URL(`${stage}.json`, WAYS), `[\n${ways.map(line).join(',\n')}\n]\n`);
};

export class Pilot {
  constructor(K, e, seed, { quiet = false, sturdy = false, ways = null } = {}) {
    Object.assign(this, { K, e, seed, quiet, keeps: !!ways, B: K.BUTTON, run: [], buys: [], marks: [], ways: ways || [], went: [], last: -1, shut: new Set(), how: { again: 0, beside: 0, new: 0, none: 0, fought: 0, planned: 0 } });
    this.at = Object.fromEntries(K.HEAD.map((name, i) => [name, i]));
    e.game = e.e.kip_new(sturdy ? 1 : 0, seed);
    this.s = e.read();
    this.roll = seed;
    this.hurts = 0;
  }

  log(t) {
    const n = this.run.length;
    if (!this.quiet) console.log(`${String(Math.floor(n / 3600)).padStart(2)}:${String(Math.floor(n / 60) % 60).padStart(2, '0')}  ${t}`);
  }

  rnd(n) { this.roll = (Math.imul(this.roll, 1103515245) + 12345) >>> 0; return (this.roll >>> 8) % n; }

  // Play some frames for real.
  play(bits, frames = 1) {
    for (let i = 0; i < frames; i++) {
      this.e.tick(bits);
      this.run.push(bits);
      const hp = this.s.hp;
      this.s = this.e.read();
      if (this.s.hp < hp) this.hurts += hp - this.s.hp;
      for (const ev of this.s.events) if (ev.what === this.K.EV.VISITED) this.visited = true;
    }
    return this.s;
  }

  look() { this.e.e.kip_read(this.e.game, this.e.sheet, 4096); return new Float32Array(this.e.e.memory.buffer, this.e.sheet, this.K.HEAD.length); }

  // How many tiles away the nearest goal is from every tile, or -1 where nothing leads.
  spread(goals, s = this.s) {
    const { K, e } = this;
    const T = K.TILE;
    const far = new Int32Array(K.MAP_W * K.MAP_H).fill(-1);
    const queue = goals.map((g) => g.row * K.MAP_W + g.col);
    for (const q of queue) far[q] = 0;
    const shut = new Set([T.HULL, T.SLICK, T.FLAP]);
    if (!(s.abilities & 2)) shut.add(T.STATIC);
    if (!s.warm) shut.add(T.DOOR);
    if (!s.power) shut.add(T.BULKHEAD);
    if (!s.openA) shut.add(T.SHUTTER_A);
    if (!s.openB) shut.add(T.SHUTTER_B);
    if (!s.lit) shut.add(T.SHUTTER_EYE);
    if (s.water < 1584) shut.add(T.SLUICE);
    if (s.fighting || s.wave || s.shift || s.air) shut.add(T.GATE);
    // The float tank in the bilge fills four rows of its shaft, as in engine/world.blood.
    const tank = 1392 + 160 * Math.min(1, Math.max(0, (s.water - 1424) / 166));
    const inTank = (q) => { const y = Math.floor(q / K.MAP_W) * 16 + 8; return y >= tank && y < tank + 64; };
    for (let i = 0; i < queue.length; i++) {
      for (const d of [1, -1, K.MAP_W, -K.MAP_W]) {
        const q = queue[i] + d;
        // The hatch in the hull is too high to climb back up through.
        if (d === K.MAP_W && Math.floor(queue[i] / K.MAP_W) === 16 && queue[i] % K.MAP_W > 124 && queue[i] % K.MAP_W < 128) continue;
        if (q < 0 || q >= far.length || far[q] >= 0 || shut.has(e.tiles[q]) || (e.tiles[q] === T.TANK && inTank(q))) continue;
        far[q] = far[queue[i]] + 1;
        queue.push(q);
      }
    }
    return far;
  }

  tileOf(s) { return Math.floor((s.y + 7) / 16) * this.K.MAP_W + Math.floor((s.x + 5) / 16); }

  // A way that led to the same place before, if it still does. It is played with the rules as they are now, so one that
  // is out of date is of no use, but does no harm. Where it does not fit any more, the search keeps close to it.
  again(won, goals, wanted) {
    const { e, at } = this;
    const { x, y, hp, abilities } = this.s;
    const W = this.K.MAP_W;
    // It is enough that it ended at one of these places: with one thing more in a room, all the ways there still hold.
    const ends = (q) => goals.some((g) => Math.abs(q % W - g.col) < 3 && Math.abs(Math.floor(q / W) - g.row) < 3);
    const ways = this.ways.filter((w) => w.keys && !(w.moves & ~abilities) && (w.goals === wanted || ends(w.tiles.at(-1))));
    const start = e.copy();
    // The one that began closest to here, and of those the one that came next the last time.
    const off = (w) => Math.max(Math.abs(w.from[0] - x), Math.abs(w.from[1] - y));
    const turn = (w) => (this.ways.indexOf(w) - this.last - 1 + this.ways.length) % this.ways.length;
    const other = (w) => (w.goals === wanted ? 0 : 1);
    for (const w of ways.filter((o) => off(o) < 12).sort((a, b) => other(a) - other(b) || Math.round(off(a)) - Math.round(off(b)) || turn(a) - turn(b))) {
      e.paste(start);
      for (let i = 0; i < w.keys.length; i++) {
        for (let k = 0; k < HOLD; k++) e.tick(w.keys[i]);
        const s = this.look();
        if (s[at.dead] || s[at.spiked] || hp - s[at.hp] > w.lost) break;
        if (won(s, at)) { e.paste(start); this.how.again++; this.last = this.ways.indexOf(w); return { list: w.keys.slice(0, i + 1), looked: i + 1 }; }
      }
    }
    e.paste(start);
    const [c, r] = [(x + 5) / 16, (y + 7) / 16];
    const close = ways.filter((w) => w.tiles.some((q) => Math.hypot(q % W + 0.5 - c, Math.floor(q / W) + 0.5 - r) < BESIDE));
    if (!close.length) return null;
    const found = this.seek(won, goals, 30000, this.along(close));
    if (found) this.how.beside++;
    return found;
  }

  // For every tile, how many frames it is from there to the end of one of these ways, by going back to it first.
  along(ways) {
    const { K, e } = this;
    const [W, N] = [K.MAP_W, K.MAP_W * K.MAP_H];
    const solid = [K.TILE.HULL, K.TILE.SLICK];
    const far = new Int32Array(N).fill(-1);
    const queue = [];
    const put = (q, cost) => (queue[cost] ||= []).push(q);
    for (const { tiles } of ways) tiles.forEach((q, i) => put(q, (tiles.length - i) * HOLD));
    for (let cost = 0; cost < queue.length; cost++) {
      for (const q of queue[cost] || []) {
        if (far[q] >= 0) continue;
        far[q] = cost;
        for (const p of [q - 1, q + 1, q - W, q + W]) if (p >= 0 && p < N && far[p] < 0 && !solid.includes(e.tiles[p])) put(p, cost + ASTRAY);
      }
    }
    return far;
  }

  // Spread out from here, soonest first, until `won(state, at)`. Answers the buttons that lead there.
  seek(won, goals, most, along = null) {
    const { e, at, B } = this;
    const first = this.s;
    const moves = [];
    for (const steer of [0, B.LEFT, B.RIGHT]) for (const act of [0, B.JUMP, ...(first.abilities & 2 ? [B.DASH] : []), ...(steer ? [B.STRIKE] : [B.DOWN | B.JUMP])]) moves.push(steer | act);
    // In water, and where there is no weight, up and down are ways to go too.
    const floating = [];
    for (const steer of [0, B.LEFT, B.RIGHT]) for (const rise of [0, B.UP, B.DOWN]) for (const act of [0, B.JUMP]) floating.push(steer | rise | act);
    if (first.abilities & 2) floating.push(B.LEFT | B.DASH, B.RIGHT | B.DASH);
    const far = along || this.spread(goals);
    const W = this.K.MAP_W;
    const ahead = (x, y) => { const d = far[Math.floor((y + 7) / 16) * W + Math.floor((x + 5) / 16)]; return d < 0 ? 900 : along ? d : d * 6; };
    const start = e.copy();
    const base = ahead(first.x, first.y);
    // Costs are whole frames, so a list per frame does as a queue.
    const queue = [[{ mem: [], from: null, bits: 0, spent: 0, hp: first.hp, light: first.room === 19 || !!first.wet }]];
    const known = new Set();
    let looked = 0;
    for (let cost = 0; cost < queue.length; cost++) {
      for (const n of queue[cost] || []) {
        if (++looked > most) { e.paste(start); if (process.env.PILOT_DEBUG) console.log(`stopped at ${looked} looks, cost ${cost}`); return null; }
        for (const bits of n.light ? floating : moves) {
          e.pasteOver(start, n.mem);
          for (let i = 0; i < HOLD; i++) e.tick(bits);
          const s = this.look();
          if (s[at.dead] || s[at.spiked]) continue;
          if (won(s, at)) {
            const list = [bits];
            for (let m = n; m.from; m = m.from) list.unshift(m.bits);
            e.paste(start);
            return { list, looked };
          }
          const slow = Math.abs(s[at.vx]) < 0.8 ? 0 : Math.sign(s[at.vx]);
          const key = ((s[at.x] / 8 | 0) * 1024 + (s[at.y] / 8 | 0)) * 2048 + (slow + 1) * 512 + (Math.round(s[at.vy] / 2.5) + 4) * 32 + (s[at.grounded] ? 1 : 0) + (s[at.sliding] ? 2 : 0) + (s[at.dashReady] ? 4 : 0) + (s[at.flareReady] ? 8 : 0) + (bits & B.JUMP ? 16 : 0) + (s[at.wet] ? 2 ** 40 : 0);
          if (known.has(key)) continue;
          known.add(key);
          const spent = n.spent + HOLD + Math.max(0, n.hp - s[at.hp]) * 180;
          const when = Math.max(cost, spent + ahead(s[at.x], s[at.y]) - base);
          (queue[when] ||= []).push({ mem: e.copyFrom(start), from: n, bits, hp: s[at.hp], spent, light: s[at.room] === 19 || !!s[at.wet] });
        }
        n.mem = null;
      }
      queue[cost] = null;
    }
    e.paste(start);
    if (process.env.PILOT_DEBUG) {
      console.log(`gave up after ${looked} looks and ${known.size} situations`);
      const been = new Set([...known].map((k) => k % 2 ** 40).map((k) => { const c = Math.floor(k / 2048); return `${Math.floor((Math.floor(c / 1024) * 8 + 5) / 16)},${Math.floor(((c % 1024) * 8 + 7) / 16)}`; }));
      const at = [...been].map((b) => b.split(',').map(Number));
      const [c0, c1] = [Math.min(...at.map((a) => a[0])) - 2, Math.max(...at.map((a) => a[0])) + 3];
      const [r0, r1] = [Math.min(...at.map((a) => a[1])) - 2, Math.max(...at.map((a) => a[1])) + 3];
      for (let r = r0; r < r1; r++) { let line = ''; for (let c = c0; c < c1; c++) line += been.has(`${c},${r}`) ? '*' : ' #oL^%D|B..XY.ZvH'[e.tile(c, r)] || '?'; console.log(`${String(r).padStart(3)} ${line}`); }
      console.log(`columns ${c0} to ${c1}`);
    }
    return null;
  }

  goTo(won, goals, most = 250000, wait = 6) {
    const wanted = goals.map((g) => g.row * this.K.MAP_W + g.col).join();
    let found = this.again(won, goals, wanted);
    if (!found) {
      // That there is no way cannot be shown by walking it, so it is only believed for the same rules and the same game.
      const none = this.mark(`${most}`);
      if (this.ways.some((w) => w.none === none && w.goals === wanted)) this.how.none++;
      else if ((found = this.seek(won, goals, most))) this.how.new++;
      if (!found) { this.went.push({ goals: wanted, none }); return 0; }
    }
    const { x, y, hp, abilities } = this.s;
    const way = { from: [Math.round(x), Math.round(y)], goals: wanted, moves: abilities & 7, lost: 0, keys: found.list, tiles: [] };
    for (const bits of found.list) { way.tiles.push(this.tileOf(this.s)); this.play(bits, HOLD); way.lost = Math.max(way.lost, hp - this.s.hp); }
    this.went.push(way);
    // Let go of everything for a moment, as anybody would when a picture comes up.
    this.play(0, wait);
    return found.looked;
  }

  // Find things until none of `wanted` (places in the list of finds) is left within reach.
  gather(wanted, most = 600000) {
    const { e } = this;
    for (;;) {
      const s = this.s;
      const here = this.spread([{ row: Math.floor((s.y + 7) / 16), col: Math.floor((s.x + 5) / 16) }]);
      const left = wanted.filter((i) => !(s.taken & (1 << i)) && here[e.finds[i].row * this.K.MAP_W + e.finds[i].col] >= 0);
      if (!left.length) return;
      this.healIfHurt();
      const low = left.reduce((m, i) => m | (1 << i), 0) & 0xffff;
      const high = (left.reduce((m, i) => m | (1 << i), 0) >>> 16) & 0xffff;
      const had = this.s.taken;
      const looked = this.goTo((t, i) => (t[i.taken] & ~had & low) || (t[i.taken2] & ~(had >>> 16) & high), left.map((i) => e.finds[i]), most);
      if (!looked) { left.forEach((i) => this.shut.add(i)); this.log(`cannot reach ${left.map((i) => `${e.finds[i].what}@${e.finds[i].col},${e.finds[i].row}`).join(' ')} yet`); return; }
      const got = e.finds.filter((_, i) => (this.s.taken & ~had) & (1 << i)).map((f) => `'${f.what}' at ${f.col},${f.row}`);
      this.log(`took ${got.join(' and ')}  health ${this.s.hp}/${this.s.maxHp}, charge ${this.s.charge}, nuts ${this.s.nuts}  (${looked} looked at)`);
      this.lampNearby();
    }
  }

  // Let go, then press. Whoever comes in fast may slide out of reach in between, and takes a step back.
  spark() {
    const { near, x } = this.s;
    this.play(0, 2);
    for (let k = 0; k < 40 && near && this.s.near !== near && this.s.grounded; k++) this.play(this.s.x > x ? this.B.LEFT : this.B.RIGHT, 1);
    return this.play(this.B.SPARK, 1);
  }

  cost() { return this.s.abilities & 128 ? 2 : 3; }

  // The first room of a new game stays shut until its lamp is lit.
  firstLamp() {
    if (this.s.power) return;
    const lamp = this.e.lamps.filter((m) => this.inRoom(m, 0));
    if (!this.goTo((t, i) => t[i.near] === 108 && t[i.grounded], lamp)) throw new Error('could not reach the first lamp');
    if (this.s.charge < this.cost()) {
      this.chargeUp(this.cost());
      this.goTo((t, i) => t[i.near] === 108 && t[i.grounded], lamp);
    }
    this.spark();
    if (!this.s.power) throw new Error('the bulkheads stayed shut');
    this.log(`the first lamp is lit, health ${this.s.hp}`);
    this.rest(this.e.stations.find((m) => this.inRoom(m, 0)));
  }

  // Light a dark lamp if there is one close by and static for it.
  lampNearby(range = 26) {
    const { e } = this;
    for (;;) {
      if (this.s.charge < this.cost()) return;
      const here = this.spread([{ row: Math.floor((this.s.y + 7) / 16), col: Math.floor((this.s.x + 5) / 16) }]);
      const near = e.lamps.filter((m, i) => !(this.s.lamps & (1 << i)) && here[m.row * this.K.MAP_W + m.col] >= 0 && here[m.row * this.K.MAP_W + m.col] <= range);
      if (!near.length) return;
      const had = this.s.lamps;
      if (!this.goTo((t, i) => t[i.near] === 108 && t[i.grounded], near, 60000)) return;
      this.spark();
      if (this.s.lamps === had) return;
      this.play(0, 3);
    }
  }

  // Walk to and fro until the tail holds enough.
  chargeUp(want) {
    const { B } = this;
    for (let k = 0; k < 60 && this.s.charge < want; k++) {
      const hp = this.s.hp;
      const before = this.e.copy();
      const was = this.run.length;
      const hurts = this.hurts;
      this.play(k % 2 ? B.LEFT : B.RIGHT, 40);
      if (this.s.hp < hp || this.s.spiked || this.s.dead) { this.e.paste(before); this.run.length = was; this.hurts = hurts; this.s = this.e.read(); this.play(0, 4); }
    }
    this.play(0, 6);
  }

  // After falling, until Kipinä stands at its station again.
  wakeUp() { for (let i = 0; i < 600 && (this.s.dead || this.s.waking); i++) this.play(0); }

  healIfHurt(least = 2) {
    if (this.s.hp > least) return;
    if (this.goTo((t, i) => t[i.resting] && t[i.hp] === t[i.maxHp], this.e.stations)) this.log('hurt, so rested');
  }

  rest(where) {
    const ok = this.goTo((t, i) => t[i.resting] && t[i.hp] === t[i.maxHp] && (!where || (Math.abs(t[i.x] / 16 - where.col) < 3 && Math.abs(t[i.y] / 16 - where.row) < 3)), where ? [where] : this.e.stations, 900000);
    if (!ok) throw new Error('could not reach a station');
  }

  // The rules, everything that is going on, and `more`, as one short text.
  mark(more) { return createHash('sha1').update(this.K.WASM).update(this.e.copy()).update(more).digest('hex'); }

  // A fight goes the same way again if nothing at all is different: neither the rules nor what is going on. Then the
  // moves of the last time are played, and the rules say how it ended. Otherwise it is planned anew.
  fight(foes, over, how = {}) {
    if (!this.keeps) return this.planned(foes, over, how);
    const fight = this.mark(JSON.stringify(how));
    const known = this.ways.find((w) => w.fight === fight);
    const from = this.run.length;
    for (const bits of known?.plan || []) if (!over(this.s) && !this.s.dead) this.play(bits, 6);
    let end = over(this.s) ? 'won' : this.s.dead ? 'lost' : '';
    this.how[end && known ? 'fought' : 'planned']++;
    end ||= this.planned(foes, over, how);
    this.went.push({ fight, plan: this.run.slice(from).filter((_, i) => i % 6 === 0) });
    return end;
  }

  // Many random plans from here: keep the best, do a little of it, and think again.
  // `foes(state)` are the ones to beat. With `human`, the next moves are already decided when the
  // plan is made, and the dice are thrown anew for every plan, so nothing can be foreseen.
  planned(foes, over, { human = false, plans = 90, limit = 240, weight = 9 } = {}) {
    const { e, B } = this;
    const acts = [0, 0, B.JUMP, B.STRIKE, B.STRIKE, B.JUMP | B.STRIKE, ...(this.s.abilities & 2 ? [B.DASH] : [0]), B.DOWN | B.STRIKE, B.UP | B.STRIKE];
    const lag = human ? 3 : 0;
    const plan = (start = []) => { const out = [...start]; while (out.length < 14) { const m = [0, B.LEFT, B.RIGHT][this.rnd(3)] | acts[this.rnd(acts.length)]; for (let i = 0; i <= this.rnd(3); i++) out.push(m); } return out; };
    let best = plan();
    const started = this.run.length;
    // Those that turn up later do not count against a plan.
    const total = (t, known = Infinity) => foes(t).reduce((n, f) => n + (f.id < known ? Math.max(0, f.hp) : 0), 0);
    while (!over(this.s)) {
      if (this.run.length - started > 60 * limit) return `too long, with ${foes(this.s).map((f) => `${this.K.EV && f.kind}:${f.hp}@${f.x / 16 | 0},${f.y / 16 | 0}/${f.state}`).join(' ')} left`;
      const here = e.copy();
      const s = this.s;
      const h0 = total(s);
      const fixed = best.slice(0, lag);
      let top = -Infinity;
      for (const p of [best, ...Array.from({ length: plans }, () => plan(fixed))]) {
        e.paste(here);
        if (human) new DataView(e.e.memory.buffer).setBigUint64(this.dice, (BigInt(this.rnd(1 << 24)) << 32n) | BigInt(this.rnd(1 << 24) | 1), true);
        let t;
        let score = 0;
        for (const bits of p) {
          for (let i = 0; i < 6; i++) e.tick(bits);
          t = e.read();
          if (t.dead) { score -= 900; break; }
          if (over(t)) { score += 200; break; }
        }
        const near = foes(t).reduce((n, f) => Math.min(n, Math.hypot(f.x + 10 - t.x, (f.y - t.y) * 0.6)), 400);
        score += (t.hp - s.hp) * 60 + (h0 - total(t, s.foes.length)) * weight - near * 0.03;
        if (score > top) { top = score; best = p; }
      }
      e.paste(here);
      this.play(best[0], 6);
      best = plan(best.slice(1));
      if (this.s.dead) return 'lost';
    }
    return 'won';
  }

  // `human` fights as a person would: slow to react and unable to see what comes. It may lose, rest and try again.
  boss(kind, human = false) {
    for (let k = 0; human && k < 6; k++) if (this.tryBoss(kind, k)) return;
    if (human) throw new Error(`guardian ${kind} was too much, six times`);
    this.bossAtBest(kind);
  }

  tryBoss(kind, k) {
    const r = this.K.RECTS[kind === 3 ? 9 : 11];
    this.rest();
    // The bridge is a long climb, so go by way of the stations.
    if (kind === 3) for (const room of [2, 8]) this.rest(this.station(room));
    if (!this.goTo((t, i) => t[i.fighting], [{ col: r.x / 16 + 8, row: r.y / 16 + 14 }], 900000)) throw new Error(`could not reach guardian ${kind}`);
    const [n, hurts] = [this.run.length, this.hurts];
    const how = this.fight((t) => t.foes.filter((f) => f.kind === kind), (t) => (kind === 3 ? t.freed : t.warm), { human: true, plans: 36 });
    this.log(`guardian ${kind}, try ${k + 1}: ${how} in ${((this.run.length - n) / 60).toFixed(0)} s with ${this.hurts - hurts} knocks`);
    if (how === 'won') { this.play(0, 200); return true; }
    if (how !== 'lost') throw new Error(how);
    this.wakeUp();
    this.play(0, 30);
    return false;
  }

  bossAtBest(kind) {
    const room = kind === 3 ? 9 : 11;
    const r = this.K.RECTS[room];
    const before = this.run.length;
    if (!this.goTo((t, i) => t[i.fighting], [{ col: r.x / 16 + 8, row: r.y / 16 + 14 }])) throw new Error(`could not reach guardian ${kind}`);
    const hp = this.s.hp;
    const how = this.fight((t) => t.foes.filter((f) => f.kind === kind), (t) => (kind === 3 ? t.freed : t.warm));
    if (how !== 'won') throw new Error(`guardian ${kind}: ${how}`);
    this.log(`guardian ${kind} is freed after ${((this.run.length - before) / 60).toFixed(0)} s, health ${this.s.hp} of ${hp}`);
    this.play(0, 200);
  }

  // ── The rooms with machines to think about ─────────────────────────────

  sorting() {
    const { B, e } = this;
    const T = this.K.EV;
    if (!this.goTo((t, i) => t[i.room] === 14 && Math.abs(t[i.x] - 17 * 16 - 3) < 7 && t[i.grounded] && t[i.y] > 80 * 16, [{ col: 17, row: 82 }])) throw new Error('could not reach the sorting hall');
    // Once solved, the first shutter stays open.
    let open = this.s.openA > 1000;
    for (let k = 0; k < 1500 && !open; k++) {
      // Face left and bat the tumbler as it rolls in from there.
      const f = this.s.foes.find((o) => o.kind === 5 && o.state === 2 && o.face > 0 && o.x + 16 > this.s.x - 26 && o.x < this.s.x && Math.abs(o.y - this.s.y) < 30);
      this.play(this.s.face > 0 ? B.LEFT : f ? B.STRIKE : 0);
      open = this.s.events.some((o) => o.what === T.CLICKED && o.value === 0);
      if (this.s.hp < 2) { this.rest(); return this.sorting(); }
    }
    if (!open) throw new Error('the tumbler never reached the plate');
    if (!this.goTo((t, i) => t[i.x] > 33 * 16, [{ col: 34, row: 82 }], 60000)) throw new Error('could not run through the shutter in time');
    this.log(`through the first shutter, health ${this.s.hp}`);
    if (!this.goTo((t, i) => t[i.grounded] && Math.abs(t[i.x] - 44 * 16 - 3) < 6 && t[i.y] < 75 * 16, [{ col: 44, row: 74 }])) throw new Error('could not climb to the orb ledge');
    for (let k = 0; k < 60 && !this.s.lit; k++) {
      const near = this.s.shots.some((o) => o.kind === 0 && o.x > this.s.x - 52 && o.x < this.s.x);
      if (near) for (const bits of this.hop()) this.play(bits); else this.play(0, 12);
      if (this.s.hp < 2 || this.s.dead || this.s.room !== 14) { this.wakeUp(); this.play(0, 10); this.rest(); return this.sorting(); }
      if (this.s.y > 76 * 16) { if (!this.goTo((t, i) => t[i.grounded] && Math.abs(t[i.x] - 44 * 16 - 3) < 6 && t[i.y] < 75 * 16, [{ col: 44, row: 74 }])) throw new Error('fell off the orb ledge'); }
    }
    if (!this.s.lit) throw new Error(`the lamp-eye stayed dark, with ${this.s.foes.filter((f) => this.inRoom({ col: f.x / 16, row: f.y / 16 }, 14)).map((f) => `${f.kind}:${f.hp}@${f.x / 16 | 0},${f.y / 16 | 0}/${f.state}/${f.daze}`).join(' ')} at ${this.s.x / 16 | 0},${this.s.y / 16 | 0}, ${this.s.settled || 'no'} moth on the tail`);
    this.log(`the lamp-eye is lit, health ${this.s.hp}`);
    this.gather(e.finds.map((_, i) => i).filter((i) => this.inRoom(e.finds[i], 14)));
  }

  // Over a shot, but on the ground again when the next one is aimed: a hop that only avoids each shot can fall
  // into step with the machine, and then every shot is aimed too high.
  hop() {
    const { B, e } = this;
    const here = e.copy();
    const { hp } = this.s;
    let top = -Infinity;
    let best = [0];
    for (let wait = 0; wait < 24; wait += 3) for (const hold of [0, 2, 6, 10, 16]) {
      const plan = [...Array(wait).fill(0), ...Array(hold).fill(B.JUMP), ...Array(56 - wait - hold).fill(0)];
      let score = 0;
      for (const bits of plan) {
        e.tick(bits);
        const t = e.read();
        if (t.lit) score += 100;
        if (t.events.some((o) => o.what === this.K.EV.FIRED) && !t.grounded) score -= 10;
      }
      const t = e.read();
      score += (t.hp - hp) * 40 - (t.grounded ? 0 : 5);
      if (score > top) { top = score; best = plan; }
      e.paste(here);
    }
    return best;
  }

  all(...rooms) { return this.e.finds.map((_, i) => i).filter((i) => rooms.some((r) => this.inRoom(this.e.finds[i], r))); }

  inRoom(m, room) { const r = this.K.RECTS[room]; return m.col * 16 >= r.x && m.col * 16 < r.x + r.w && m.row * 16 >= r.y && m.row * 16 < r.y + r.h; }

  // Let a recorder listen while running to a plate, and stay on it until the echo starts.
  record(tape, plate, open) {
    if (!this.goTo((t, i) => t[i.near] === 82 && Math.abs(t[i.nearX] / 16 - tape.col) < 2 && Math.abs(t[i.nearY] / 16 - tape.row) < 3 && t[i.grounded], [tape])) throw new Error('could not reach a recorder');
    this.spark();
    if (this.s.echo !== 1) throw new Error('the recorder did not listen');
    if (!this.goTo((t, i) => t[i[open]] > 176 && t[i.grounded] && Math.abs(t[i.vx]) < 1, [plate], 400000)) throw new Error('could not reach a plate');
    for (let k = 0; k < 320 && this.s.echo !== 2; k++) this.play(0);
    if (this.s.echo !== 2) throw new Error('no echo');
  }

  muistola() {
    const { e } = this;
    const [high, low] = [...e.tapes].sort((a, b) => a.row - b.row);
    this.record(low, { col: 3, row: 24 }, 'openA');
    if (!this.goTo((t, i) => t[i.openB] > 176 && t[i.openA] > 0, [{ col: 27, row: 24 }], 120000)) throw new Error('could not reach the other plate');
    if (!this.goTo((t, i) => t[i.y] < 16 * 16 && t[i.grounded], [{ col: 15, row: 14 }], 120000)) throw new Error('could not climb through the hatches');
    this.log(`up through both hatches, health ${this.s.hp}`);
    this.record(high, { col: 5, row: 5 }, 'openA');
    this.play(0, 30);
    if (!this.goTo((t, i) => t[i.openB] > 176, [{ col: 26, row: 14 }], 120000)) throw new Error('could not reach the last plate');
    this.gather(e.finds.map((_, i) => i).filter((i) => this.inRoom(e.finds[i], 15)));
    this.log('the room of echoes is solved');
    // Out again, by the plate on the inside.
    if (this.s.x < 9 * 16 && this.s.y < 17 * 16) this.goTo((t, i) => t[i.openB] > 170, [{ col: 8, row: 14 }]);
  }

  hall() {
    const { e } = this;
    if (!this.goTo((t, i) => t[i.near] === 81 && t[i.grounded], [e.wheel])) throw new Error('could not reach the parcel machine');
    this.spark();
    e.hall();
    const r = this.K.RECTS[16];
    const inside = (f) => f.hp > 0 && f.x > r.x && f.x < r.x + r.w && f.y > r.y && f.y < r.y + r.h;
    const how = this.fight((t) => t.foes.filter(inside), (t) => t.wave === 4 || !t.wave, { weight: 30, plans: 60 });
    if (how !== 'won') throw new Error(`the hall: ${how}`);
    const had = this.s.round;
    if (!this.goTo((t, i) => t[i.near] === 37 && t[i.grounded], [11, 15, 19].map((c) => ({ col: 30 + c, row: 14 })))) throw new Error('could not reach a parcel');
    this.spark();
    if (this.s.round !== had + 1) throw new Error('the parcel was not given');
    const names = this.K.STICKERS.slice(0, 6).filter((_, i) => this.s.abilities & (1024 << i)).map((k) => k.name);
    this.log(`won round ${this.s.round} in the hall with health ${this.s.hp}. Stickers: ${names.join(', ')}`);
  }

  // The four valves of the bilge, the nearest first, and what the float tank was in front of.
  bilge() {
    const { e } = this;
    const n = this.run.length;
    while (!this.s.drained) {
      const left = e.valves.map((_, i) => i).filter((i) => !(this.s.valves & (1 << i)));
      const was = this.s.valves;
      if (!this.goTo((t, i) => t[i.near] === 86 && left.includes(t[i.nearNth]), left.map((i) => e.valves[i]), 900000, 0)) throw new Error(`could not reach any of the valves ${left}`);
      // At once, since whoever stops swimming drifts away.
      this.play(this.B.SPARK, 1);
      if (this.s.valves === was) throw new Error('a valve would not turn');
      this.play(0, 1);
    }
    this.log(`the bilge is empty after ${((this.run.length - n) / 60).toFixed(0)} s, health ${this.s.hp}/${this.s.maxHp}`);
    this.play(0, 200);
    if (!this.goTo((t, i) => t[i.abilitiesHigh] & 4, [e.bulb])) throw new Error('could not reach the bulb behind the float tank');
    this.play(0, 120);
  }

  // Down to the long window, and something pressed over each crack before the air is gone.
  leak() {
    const { e } = this;
    const seal = (nth) => {
      const free = this.s.loose.filter((o) => o.x && !o.plugs);
      const thing = free.reduce((a, b) => (Math.hypot(b.x - this.s.x, b.y - this.s.y) < Math.hypot(a.x - this.s.x, a.y - this.s.y) ? b : a));
      if (!this.goTo((t, i) => t[i.near] === 79, [{ col: Math.floor(thing.x / 16), row: Math.floor(thing.y / 16) }], 900000, 0)) throw new Error('could not reach a loose thing');
      this.spark();
      if (!this.s.holding) throw new Error('it slipped away');
      if (!this.goTo((t, i) => t[i.sealed] & (1 << nth) || t[i.abilitiesHigh] & 16, [e.cracks[nth]], 900000, 0)) throw new Error(`crack ${nth} is still open, with ${this.s.air.toFixed(0)} left`);
    };
    const r = this.K.RECTS[19];
    if (!this.goTo((t, i) => t[i.air] > 0, [{ col: r.x / 16 + 33, row: r.y / 16 + 4 }], 900000)) throw new Error('could not reach the long window');
    const n = this.run.length;
    for (const nth of [2, 1, 0]) seal(nth);
    if (!(this.s.abilities & 1048576)) throw new Error('the window still leaks');
    this.log(`the window is tight after ${((this.run.length - n) / 60).toFixed(0)} s, health ${this.s.hp}/${this.s.maxHp}`);
    this.play(0, 90);
  }

  // Go to somebody, or something, and give it a spark.
  meet(letter, goal, what) {
    if (!this.goTo((t, i) => t[i.near] === letter.charCodeAt(0) && t[i.grounded], [goal], 900000, 6)) throw new Error(`could not reach ${what}`);
    this.spark();
    this.play(0, 20);
  }

  // The ember from the Stoker, the ice, and the bed behind it.
  tuuli() {
    const { e } = this;
    const stoker = this.s.foes.find((f) => f.kind === 6);
    this.play(0, 200);
    this.meet('K', { col: Math.floor((stoker.x + 17) / 16), row: Math.floor((stoker.y + 30) / 16) }, 'the Stoker');
    if (!(this.s.abilities & 1 << 21)) throw new Error('no ember');
    this.log('has the ember');
    this.rest();
    this.meet('e', { col: e.frost.col - 1, row: e.frost.row }, 'the ice');
    if (!this.s.thawed) throw new Error('the ice is still there');
    this.meet('T', e.pod, 'the bed');
    if (!(this.s.abilities & 1 << 22)) throw new Error('no night light');
    this.log(`Tuuli is up, health ${this.s.hp}/${this.s.maxHp}`);
    this.rest();
    this.meet('U', e.stool, 'Tuuli at the post office');
    if (!this.s.events) throw new Error('nothing happened');
  }

  // A bell from the shop, a spring and some oil, and then number seventeen.
  parts() {
    for (const m of this.e.parts) {
      const bit = m.what === 'a' ? 9 : 10;
      if (this.s.abilities & 1 << (16 + bit)) continue;
      if (!this.goTo((t, i) => t[i.abilitiesHigh] & 1 << bit, [m], 900000)) throw new Error(`could not reach part ${m.what}`);
      this.log(`has part ${m.what}`);
    }
  }

  wake17() {
    this.meet('L', this.e.finds.find((f) => f.what === 'L'), 'number seventeen');
    if (!(this.s.abilities & 1 << 23)) throw new Error('number seventeen sleeps on');
    this.log('number seventeen is awake');
  }

  // Clock in, and hold out until the bell.
  shift() {
    if (!this.goTo((t, i) => t[i.near] === 67 && t[i.grounded], [this.e.clock], 900000)) throw new Error('could not reach the time clock');
    this.spark();
    if (!this.s.shift) throw new Error('the shift did not start');
    const r = this.K.RECTS[18];
    const inside = (f) => f.hp > 0 && f.x > r.x && f.x < r.x + r.w && f.y > r.y;
    const hurts = this.hurts;
    const how = this.fight((t) => t.foes.filter(inside), (t) => !t.shift, { weight: 7, plans: 60 });
    if (how !== 'won' || !(this.s.abilities & 524288)) throw new Error(`the shift: ${how}`);
    this.log(`the bell rang, health ${this.s.hp}/${this.s.maxHp}, ${this.hurts - hurts} knocks`);
    this.play(0, 90);
  }

  garden() {
    const { e, B } = this;
    this.log(`${this.s.seeds} seeds for the garden`);
    const beds = e.beds;
    const visit = (i) => {
      if (!this.goTo((t, a) => t[a.near] === 103 && t[a.nearNth] === i && t[a.grounded], [beds[i]], 60000)) return false;
      this.spark();
      this.play(0, 20);
      return true;
    };
    for (let round = 0; round < 40 && !this.s.beds.every((b) => b.picked); round++) {
      for (let i = 0; i < 4; i++) {
        const b = this.s.beds[i];
        if (b.stage === 0 ? this.s.seeds > 0 : b.stage === 4 ? !b.picked : !b.wet) visit(i);
      }
      this.play(0, 300);
    }
    if (!this.s.beds.every((b) => b.picked)) throw new Error('the garden did not bloom');
    this.log(`the garden has bloomed, health ${this.s.hp}/${this.s.maxHp}`);
    void B;
  }

  shop() {
    if (!this.goTo((t, i) => t[i.near] === 78 && t[i.grounded], [this.e.post])) throw new Error('could not reach Lokero');
    this.visited = false;
    this.spark();
    if (!this.visited) throw new Error('Lokero did not answer');
    this.play(0, 3);
    const got = [];
    this.K.SHELF.forEach((it, i) => { if (!(this.s.abilities & it.bit) && this.e.buy(i)) { got.push(it.name); this.buys.push([this.run.length, i]); } });
    this.play(0, 10);
    this.log(`bought ${got.join(', ') || 'nothing'}, ${this.s.nuts} nuts left`);
  }

  station(room, from = 0) { return this.e.stations.find((m) => this.inRoom(m, room) && m.col >= from) || this.e.stations.find((m) => this.inRoom(m, 2)); }

  // The sleeping corridor as a careful person takes it: from moth to moth, and on when the warden has gone back.
  corridor() {
    const { K, B } = this;
    if (this.s.abilities >>> 31) return;
    if (!this.goTo((t, i) => t[i.room] === 20 && t[i.grounded], [{ col: 152, row: 99 }], 900000)) throw new Error('could not reach the corridor');
    const stops = [[158, 99, 1], [167, 99, 1], [175, 99, 1], [176, 96, 0], [176, 94, 0], [172, 94, 1], [163, 94, 1], [155, 94, 1], [152, 91, 0], [153, 89, 0], [158, 89, 1], [166, 89, 1], [174, 89, 1]];
    let [at, slow, clear, caught] = [0, 0, 0, 0];
    for (let n = 0; n < 9000 && !(this.s.abilities >>> 31); n++) {
      const { s } = this;
      let bits = B.RIGHT;
      if (at < stops.length) {
        const [col, row, moth] = stops[at];
        const [tx, ty] = [col * 16 + 3, (row + 1) * 16 - 14];
        if (Math.abs(s.x - tx) < 9 && Math.abs(s.y - ty) < 4 && s.grounded) {
          // On again a moment after the warden has gone by, or while it is on another floor.
          const f = s.foes.find((o) => o.kind === 12);
          slow++;
          bits = 0;
          clear = f.state === 0 && (Math.abs(f.y - s.y) > 50 || (s.x - f.x) * f.face < -30) ? clear + 1 : 0;
          if (moth ? s.settled && clear > 25 : slow > 2) { at++; slow = 0; clear = 0; }
        } else {
          slow = 0;
          bits = s.x < tx - 5 ? B.RIGHT : s.x > tx + 5 ? B.LEFT : 0;
          if (s.y > ty + 6 && Math.abs(s.x - tx) < 14 && (s.grounded || s.vy < 0)) bits |= B.JUMP;
        }
      }
      this.play(bits);
      for (const o of this.s.events) if (o.what === K.EV.CAUGHT) { caught++; at = o.value * 5; slow = 0; }
      if (caught > 3) break;
    }
    if (!(this.s.abilities >>> 31)) throw new Error(`the reading bulb is still in the locker, caught ${caught} times`);
    this.log(`through the sleeping corridor, caught ${caught} times`);
  }

  // Up on the big moth, once around, and off again.
  ride() {
    const { B } = this;
    const big = () => this.s.foes.filter((f) => f.kind === 4 && f.night).sort((a, b) => Math.hypot(a.x - this.s.x, a.y - this.s.y) - Math.hypot(b.x - this.s.x, b.y - this.s.y))[0];
    if (!this.goTo((t, i) => t[i.grounded] && Math.hypot(t[i.x] - big().x - 28, t[i.y] - big().y - 17) < 120, [{ col: Math.floor((big().x + 28) / 16), row: Math.floor((big().y + 17) / 16) }], 900000)) throw new Error('could not reach a big moth');
    for (let tries = 0; tries < 6 && !this.s.riding; tries++) {
      this.play(0, 330);
      for (let i = 0; i < 70 && !this.s.riding; i++) { const d = big().x + 28 - this.s.x - 5; this.play((i < 14 ? B.JUMP : 0) | (d > 6 ? B.RIGHT : d < -6 ? B.LEFT : 0)); }
    }
    if (!this.s.riding) throw new Error('could not get up on the moth');
    const from = [this.s.x, this.s.y];
    this.play(B.UP | B.RIGHT, 70);
    this.play(B.LEFT, 90);
    this.play(B.RIGHT, 60);
    if (!this.s.riding || Math.hypot(this.s.x - from[0], this.s.y - from[1]) < 40) throw new Error('the ride went nowhere');
    this.play(B.JUMP, 4);
    if (this.s.riding) throw new Error('it does not let go');
    this.play(0, 60);
    this.log(`up on the moth and off again, health ${this.s.hp}/${this.s.maxHp}`);
  }

  // Every lamp that is still dark, nearest first.
  allLamps(rooms) {
    const { e } = this;
    for (;;) {
      const dark = e.lamps.filter((m, i) => !(this.s.lamps & (1 << i)) && rooms.some((r) => this.inRoom(m, r)));
      if (!dark.length) { this.log('every lamp is lit'); return; }
      this.healIfHurt();
      if (this.s.charge < this.cost()) this.chargeUp(this.cost());
      const n = this.s.lamps;
      if (!this.goTo((t, i) => t[i.near] === 108 && t[i.grounded], dark, 900000)) throw new Error(`cannot reach the lamps at ${dark.map((m) => `${m.col},${m.row}`).join(' ')}`);
      if (this.s.charge < this.cost()) this.chargeUp(this.cost());
      this.goTo((t, i) => t[i.near] === 108 && t[i.grounded], dark, 40000);
      this.spark();
      if (this.s.lamps !== n) this.log(`lit one at ${this.s.x / 16 | 0},${this.s.y / 16 | 0}, health ${this.s.hp}, charge ${this.s.charge}, ${dark.length - 1} to go`);
    }
  }

  finish() {
    const f = this.s.foes.find((o) => o.kind === 3);
    if (!this.goTo((t, i) => t[i.near] === 87 && t[i.grounded], [{ col: Math.floor((f.x + 20) / 16), row: 14 }])) throw new Error('could not reach the Warden');
    this.spark();
    if (!this.s.done) throw new Error('the letter was not taken');
    this.log(`the end. Deaths ${this.s.deaths}, finds ${this.e.finds.filter((_, i) => this.s.taken & (1 << i)).length} of ${this.e.finds.length}, knocks taken ${this.hurts}`);
  }
}

// Each stage is a run of its own, from a new game or from a save, so that they can go side by side.
// The engine works out most abilities from what has been taken, so `has(7)` stands for the claws,
// the dash and the flare. A save: version, abilities, taken, station, seen, frames, deaths, flags, earned, nuts, lamps, seeds, beds, round.
// How a person might fare: slow to react, and unable to see what comes. Tells the health left.
const trial = (kind, abilities, sturdy, earned = 0) => ({
  human: true,
  save: (at, has) => [3, 0, has(abilities), kind === 3 ? at(8) : at(10, 120), 0, 0, 0, (sturdy ? 1 : 0) | (kind === 3 ? 24 : 0), earned, 0, 0x7ffffff, 0, 0, 0, 0],
  run(p) {
    const r = p.K.RECTS[kind === 3 ? 9 : 11];
    const tries = [];
    const start = p.e.copy();
    for (let k = 0; k < 6; k++) {
      p.e.paste(start);
      p.s = p.e.read();
      p.run = [];
      p.hurts = 0;
      p.roll = 77 + k * 1313;
      p.goTo((t, i) => t[i.fighting], [{ col: r.x / 16 + 8, row: r.y / 16 + 14 }]);
      const n = p.run.length;
      const how = p.fight((t) => t.foes.filter((f) => f.kind === kind), (t) => (kind === 3 ? t.freed : t.warm), { human: true, plans: 36 });
      tries.push(`${how} in ${((p.run.length - n) / 60).toFixed(0)} s with ${p.hurts} knocks`);
    }
    p.log(tries.join(' | '));
  },
});
const STAGES = {
  warden: trial(3, 7, false),
  wardenGentle: trial(3, 7, true),
  wardenStickers: trial(3, 7, false, 64512),
  stoker: trial(6, 3, false),
  stokerStickers: trial(6, 3, false, 64512),
  stokerGentle: trial(6, 3, true),
  // Everything, in one go, from a new game to the ending: every lamp, page, sticker and seed.
  whole: {
    human: true,
    // One after the other. Where each of them began is kept with the run, so that it can be taken up again there.
    steps: [
      (p) => p.firstLamp(),
      (p) => p.gather(p.all(0, 1, 2, 3)),
      (p, { index }) => p.gather(index('2')),
      (p) => p.gather(p.all(4, 5)),
      (p) => p.sorting(),
      (p) => p.leak(),
      (p) => { p.rest(); p.gather(p.all(6, 7)); },
      (p) => { p.rest(p.station(10)); p.bilge(); },
      (p) => p.shift(),
      (p) => p.corridor(),
      (p) => { p.rest(p.station(10, 120)); p.boss(6, true); },
      (p) => p.tuuli(),
      (p, { index }) => { p.rest(p.station(10)); p.gather(index('3')); p.gather(index('6')); },
      (p) => { p.rest(p.station(13)); p.gather(p.all(13)); },
      (p) => p.gather(p.all(2, 8)),
      (p) => { p.rest(p.station(2)); p.muistola(); },
      ...Array(6).fill((p) => { p.rest(); p.hall(); }),
      (p) => { p.rest(); p.gather(p.all(10)); },
      (p) => p.parts(),
      (p) => p.shop(),
      (p) => p.garden(),
      (p) => { p.rest(p.station(13)); p.wake17(); },
      (p) => p.allLamps([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15]),
      (p) => p.boss(3, true),
      (p) => p.allLamps([9]),
      (p) => p.finish(),
    ],
    run(p, c, from = 0) { this.steps.slice(from).forEach((step) => { p.marks.push(p.run.length); step(p, c); }); },
  },
  // The shortest way through the story.
  story: {
    run(p, { index }) {
      p.firstLamp();
      p.gather(index('1'));
      p.gather(index('2'));
      p.rest(p.station(10, 120));
      p.boss(6);
      p.gather(index('3'));
    },
  },
  chase: { save: (at, has) => [3, 0, has(7), at(10, 120), 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0], run(p, { index }) { p.gather(index('6')); p.rest(p.station(13)); } },
  ending: { save: (at, has) => [3, 0, has(7), at(8), 0, 0, 0, 24, 0, 0, 0, 0, 0, 0, 0], run(p) { p.rest(p.station(8)); p.boss(3); p.finish(); } },
  // The way from the furnace to the bridge without the chimney.
  climb: { save: (at, has) => [3, 0, has(7), at(4), 0, 0, 0, 24, 0, 0, 0, 0, 0, 0, 0], run(p) { p.gather(p.e.finds.map((_, i) => i).filter((i) => p.inRoom(p.e.finds[i], 8) || (p.e.finds[i].what === 's' && p.inRoom(p.e.finds[i], 2)))); p.rest(p.station(8)); } },
  // One seed in the Greenhouse is there for whoever comes back.
  finds: { later: ['s@74,21'], run(p) { p.firstLamp(); p.gather(p.e.finds.map((_, i) => i).filter((i) => [0, 1, 2, 3].some((r) => p.inRoom(p.e.finds[i], r)))); } },
  finds2: { save: (at, has) => [3, 0, has(1), at(4), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.gather(p.e.finds.map((_, i) => i).filter((i) => [4, 5].some((r) => p.inRoom(p.e.finds[i], r)))); } },
  nose: { save: (at, has) => [3, 0, has(1), at(2), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p, { index }) { p.gather(index('i')); p.rest(); } },
  finds3: { save: (at, has) => [3, 0, has(3), at(6), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.gather(p.e.finds.map((_, i) => i).filter((i) => [6, 7].some((r) => p.inRoom(p.e.finds[i], r)))); } },
  finds4: { save: (at, has) => [3, 0, has(3), at(10), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.gather(p.e.finds.map((_, i) => i).filter((i) => p.inRoom(p.e.finds[i], 10))); } },
  outside: { save: (at, has) => [3, 0, has(7), at(13), 0, 0, 0, 24, 0, 0, 0, 0, 0, 0, 0], run(p) { p.gather(p.e.finds.map((_, i) => i).filter((i) => p.inRoom(p.e.finds[i], 13))); } },
  tuuli: { save: (at, has) => [3, 0, has(3), at(10, 120), 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0], run(p) { p.tuuli(); } },
  courier: { save: (at, has) => [3, 0, has(7), at(2), 0, 0, 0, 24, 0, 900, 0, 0, 0, 0, 0], run(p, { index }) { p.shop(); p.parts(); p.gather(index('L')); p.wake17(); } },
  // Beside a door greeter with moths overhead: it shoots at a light, but not while a moth covers it.
  statues: { save: (at, has) => [3, 0, has(7) | 1 << 22, at(10, 120), 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0], run(p) {
    const greeter = p.s.foes.filter((f) => f.kind === 2).sort((a, b) => Math.hypot(a.x - p.s.x, a.y - p.s.y) - Math.hypot(b.x - p.s.x, b.y - p.s.y))[0];
    const moth = p.s.foes.filter((f) => f.kind === 4 && !f.night).sort((a, b) => Math.hypot(a.x - greeter.x, a.y - greeter.y) - Math.hypot(b.x - greeter.x, b.y - greeter.y))[0];
    const at = { col: Math.floor(greeter.x / 16), row: Math.floor(greeter.y / 16) };
    if (!p.goTo((t, i) => t[i.grounded] && Math.abs(t[i.x] - moth.x) < 100 && Math.abs(t[i.y] - moth.y) < 90 && Math.abs(t[i.x] - greeter.x) > 40, [at], 900000)) throw new Error('could not reach a door greeter');
    const fired = () => p.s.events.some((o) => o.what === p.K.EV.FIRED && Math.abs(o.x - greeter.x) < 30);
    const wait = (frames, until) => { for (let i = 0; i < frames; i++) { p.play(0, 1); if (until()) return i; } return -1; };
    const dark = wait(900, () => p.s.settled);
    if (dark < 0) throw new Error('no moth came');
    wait(60, () => false);
    if (p.s.settled) { const shot = wait(200, () => p.s.settled && fired()); if (shot >= 0) throw new Error(`shot at under a moth after ${shot} frames`); }
    p.play(p.B.LEFT, 8); p.play(p.B.RIGHT, 8);
    if (p.s.settled) throw new Error('the moth did not mind being carried');
    p.log(`a moth came after ${dark} frames, health ${p.s.hp}/${p.s.maxHp}`);
    for (let i = 0; i < 16; i++) p.play(i % 2 ? p.B.LEFT : p.B.RIGHT, 10);
  } },
  // Every paper is in the bag here, or there would be no moths. Hold still beside a big one until it has looked.
  moth: { save: (at, has) => [3, 0, has(7) | 1 << 22, at(13), 0, 0, 0, 24, 0, 0, 0, 0, 0, 0, 0], run(p, { index }) {
    if (index('E')[0] !== 22 || !p.s.moths) throw new Error('nobody knows about moths');
    const big = p.s.foes.filter((f) => f.kind === 4 && f.night).sort((a, b) => Math.hypot(a.x - p.s.x, a.y - p.s.y) - Math.hypot(b.x - p.s.x, b.y - p.s.y))[0];
    const at = { col: Math.floor((big.x + 28) / 16), row: Math.floor((big.y + 17) / 16) };
    if (!p.goTo((t, i) => t[i.grounded] && Math.hypot(t[i.x] - big.x - 28, t[i.y] - big.y - 17) < 120, [at], 900000)) throw new Error('could not reach a big moth');
    for (let i = 0; i < 12 && !(p.s.abilities & 1 << 29); i++) p.play(0, 60);
    if (!(p.s.abilities & 1 << 29)) throw new Error('it does not know how big it is');
  } },
  corridor: { save: (at, has) => [3, 0, has(3), at(10, 120), 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0], run(p) { p.corridor(); p.rest(); } },
  ride: { save: (at, has) => [3, 0, has(7) | 1 << 22, at(13), 0, 0, 0, 24, 1 << 29, 0, 0, 0, 0, 0, 0], run(p) { p.ride(); } },
  sorting: { save: (at, has) => [3, 0, has(1), at(0), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.sorting(); } },
  hall: { save: (at, has) => [3, 0, has(3), at(8), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.hall(); p.hall(); p.hall(); } },
  echoes: { save: (at, has) => [3, 0, has(7), at(8), 0, 0, 0, 24, 0, 0, 0, 0, 0, 0, 0], run(p) { p.muistola(); } },
  leak: { save: (at, has) => [3, 0, has(3), at(0), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.leak(); p.rest(); } },
  bilge: { save: (at, has) => [3, 0, has(3), at(10), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.bilge(); } },
  shift: { save: (at, has) => [3, 0, has(3), at(10, 120), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run(p) { p.shift(); p.rest(); } },
  garden: { save: (at, has) => [3, 0, has(3), at(2, 0), 0, 0, 0, 0, 0, 200, 0, 4, 0, 0, 0], run(p) { p.shop(); p.garden(); } },
  lamps: { save: (at, has) => [3, 0, has(7), at(0), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([0, 1, 3, 14]); } },
  lamps2: { save: (at, has) => [3, 0, has(7), at(2), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([2]); } },
  lamps6: { save: (at, has) => [3, 0, has(7), at(2), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([7, 15]); } },
  lamps3: { save: (at, has) => [3, 0, has(7), at(6), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([4]); } },
  lamps7: { save: (at, has) => [3, 0, has(7), at(6), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([5]); } },
  lamps8: { save: (at, has) => [3, 0, has(7), at(6), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([6]); } },
  lamps4: { save: (at, has) => [3, 0, has(7), at(10), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([10]); } },
  lamps9: { save: (at, has) => [3, 0, has(7), at(10), 0, 0, 0, 24, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([11, 12]); } },
  lamps5: { save: (at, has) => [3, 0, has(7), at(8), 0, 0, 0, 26, 128, 0, 0, 0, 0, 0, 0], run(p) { p.allLamps([8, 9, 13]); } },
};

async function main() {
  const [file = 'out/run.json', kind = 'story', seedText = '7', on] = process.argv.slice(2);
  const { K, e } = await engine();
  const seed = +seedText;
  const stage = STAGES[kind];
  if (!stage) throw new Error(`stages: ${Object.keys(STAGES).join(' ')}`);
  const dice = stage.human ? e.findDice() : 0;
  const p = new Pilot(K, e, seed, { ways: readWays(kind) });
  p.dice = dice;
  let save = null;
  if (stage.save) {
    save = stage.save((room, from = 0) => e.stations.indexOf(p.station(room, from)),
      (moves) => e.finds.reduce((all, f, i) => ('123'.includes(f.what) && moves & (1 << (f.what - 1)) ? all | (1 << i) : all), 0));
    if (!e.load(save, seed)) throw new Error('the save was refused');
    p.s = e.read();
  }
  const index = (letters) => e.finds.map((_, i) => i).filter((i) => letters.includes(e.finds[i].what));
  let sorry = null;
  try {
    if (on) {
      const was = JSON.parse(readFileSync(file, 'utf8'));
      const till = was.marks.pop();
      p.marks = was.marks;
      p.buys = was.buys.filter(([at]) => at < till);
      was.run.slice(0, till).forEach((bits, i) => { for (const [at, what] of p.buys) if (at === i) e.buy(what); p.play(bits); });
      p.log(`going on with step ${p.marks.length + 1} of ${stage.steps.length}`);
      stage.run(p, { index }, p.marks.length);
    } else stage.run(p, { index });
    // What was given up on the way has to be in the bag by now, or be known to need a move from later on.
    const missing = [...p.shut].filter((i) => !(p.s.taken & (1 << i))).map((i) => `${e.finds[i].what}@${e.finds[i].col},${e.finds[i].row}`).filter((f) => !(stage.later || []).includes(f));
    if (missing.length) throw new Error(`nobody can get to ${missing.join(' ')}`);
  } catch (err) { sorry = err; }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ seed, save, stage: kind, run: p.run, buys: p.buys, marks: p.marks }));
  const { again, beside, new: fresh, none, fought, planned } = p.how;
  if (fought + planned) p.log(`${fought + planned} fights: ${fought} fought before, ${planned} planned`);
  p.log(`${again + beside + fresh + none} ways: ${again} known ones, ${beside} close to a known one, ${fresh} looked for${none ? `, ${none} known to be shut` : ''}`);
  if (!sorry && !on && process.env.WAYS !== 'off') writeWays(kind, p.went);
  p.log(sorry ? `FAILED ${kind} at ${p.s.x / 16 | 0},${p.s.y / 16 | 0}: ${sorry.message}` : `done: ${kind}, ${p.hurts} knocks taken`);
  process.exit(sorry ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

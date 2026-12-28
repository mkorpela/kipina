// Plays the whole game by itself, with the real engine: finds a way to every pickup in turn, beats the
// Warden and walks to the ending. Writes the buttons it pressed, which replay.mjs then plays on the page.
//   node tools/play/pilot.mjs [out/run.json] [story|all] [seed]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export async function engine() {
  const js = resolve(dirname(fileURLToPath(import.meta.url)), '../../web/js');
  const ctx = vm.createContext({ console, atob, WebAssembly, Uint8Array, Uint32Array, Float32Array, Date });
  for (const f of ['story', 'wasm', 'engine']) vm.runInContext(readFileSync(`${js}/${f}.js`, 'utf8'), ctx);
  const K = vm.runInContext('K', ctx);
  const e = await K.Engine.open();
  // A game is a stretch of memory, so copying that stretch copies the game.
  const from = 1040000;
  let size = 0;
  e.copy = () => { size = e.e.memory.buffer.byteLength; return new Uint8Array(e.e.memory.buffer).slice(from); };
  e.paste = (m) => {
    if (e.e.memory.buffer.byteLength !== size) throw new Error('the engine grew its memory, so copies are no longer safe');
    new Uint8Array(e.e.memory.buffer).set(m, from);
  };
  return { K, e };
}

const HOLD = 5;

async function main() {
  const [file = 'out/run.json', kind = 'all', seedText = '7'] = process.argv.slice(2);
  const { K, e } = await engine();
  const B = K.BUTTON;
  const seed = +seedText;
  e.game = e.e.kip_new(0, seed);
  const run = [];
  const log = (t) => console.log(`${String(Math.floor(run.length / 3600)).padStart(2)}:${String(Math.floor(run.length / 60) % 60).padStart(2, '0')}  ${t}`);

  // Spread out from here, soonest first, until `won(state)`. Answers the buttons that lead there.
  const look = () => { e.e.kip_read(e.game, e.sheet, 4096); return new Float32Array(e.e.memory.buffer, e.sheet, 40); };
  const at = Object.fromEntries(K.HEAD.map((name, i) => [name, i]));
  // Frames it takes at the very least to get from any tile to the nearest of `goals`.
  const spread = (goals, abilities) => {
    const far = new Int32Array(K.MAP_W * K.MAP_H).fill(-1);
    const queue = goals.map((g) => g.row * K.MAP_W + g.col);
    for (const q of queue) far[q] = 0;
    for (let i = 0; i < queue.length; i++) {
      for (const d of [1, -1, K.MAP_W, -K.MAP_W]) {
        const q = queue[i] + d;
        if (q < 0 || q >= far.length || far[q] >= 0) continue;
        const t = e.tiles[q];
        if (t === K.TILE.HULL || t === K.TILE.SLICK || (t === K.TILE.STATIC && !(abilities & 2))) continue;
        far[q] = far[queue[i]] + 1;
        queue.push(q);
      }
    }
    return (x, y) => { const d = far[Math.floor((y + 7) / 16) * K.MAP_W + Math.floor((x + 5) / 16)]; return d < 0 ? 600 : d * 6; };
  };

  const seek = (won, goals, most) => {
    const first = e.read();
    const moves = [];
    for (const steer of [0, B.LEFT, B.RIGHT]) for (const act of [0, B.JUMP, ...(first.abilities & 2 ? [B.DASH] : []), ...(steer ? [B.STRIKE] : [B.DOWN | B.JUMP])]) moves.push(steer | act);
    // Costs are whole frames, so a list per frame does as a queue.
    const queue = [[{ mem: e.copy(), from: null, bits: 0 }]];
    const ahead = spread(goals, first.abilities);
    const base = ahead(first.x, first.y);
    queue[0][0].spent = 0;
    const known = new Set();
    let looked = 0;
    for (let cost = 0; cost < queue.length; cost++) {
      for (const n of queue[cost] || []) {
        if (++looked > most) return null;
        for (const bits of moves) {
          e.paste(n.mem);
          for (let i = 0; i < HOLD; i++) e.tick(bits);
          const s = look();
          if (s[at.dead] || s[at.spiked]) continue;
          if (won(s, at)) {
            const list = [bits];
            for (let m = n; m.from; m = m.from) list.unshift(m.bits);
            return { list, looked };
          }
          const slow = Math.abs(s[at.vx]) < 0.8 ? 0 : Math.sign(s[at.vx]);
          const key = ((s[at.x] / 8 | 0) * 1024 + (s[at.y] / 8 | 0)) * 2048 + (slow + 1) * 512 + (Math.round(s[at.vy] / 2.5) + 4) * 32 + (s[at.grounded] ? 1 : 0) + (s[at.sliding] ? 2 : 0) + (s[at.dashReady] ? 4 : 0) + (s[at.flareReady] ? 8 : 0) + (bits & B.JUMP ? 16 : 0);
          if (known.has(key)) continue;
          known.add(key);
          const spent = n.spent + HOLD + Math.max(0, n.hp - s[at.hp] || 0) * 180;
          const when = Math.max(cost, spent + ahead(s[at.x], s[at.y]) - base);
          (queue[when] ||= []).push({ mem: e.copy(), from: n, bits, hp: s[at.hp], spent });
        }
        n.mem = null;
      }
      queue[cost] = null;
    }
    return null;
  };

  const follow = (start, list) => {
    e.paste(start);
    for (const bits of list) for (let i = 0; i < HOLD; i++) { e.tick(bits); run.push(bits); }
    // Let go of everything for a moment, as anybody would when a picture comes up.
    for (let i = 0; i < 6; i++) { e.tick(0); run.push(0); }
    return e.read();
  };

  let s = e.read();
  const wanted = new Set(e.finds.map((_, i) => i).filter((i) => kind === 'all' || '123'.includes(e.finds[i].what)));
  const goTo = (won, goals, most = 400000) => {
    const start = e.copy();
    const found = seek(won, goals, most);
    if (!found) { e.paste(start); return 0; }
    s = follow(start, found.list);
    return found.looked;
  };
  const rested = (t, i) => t[i.resting] && t[i.hp] === t[i.maxHp];
  for (;;) {
    const left = [...wanted].filter((i) => !(s.taken & (1 << i)));
    if (!left.length) break;
    if (s.hp <= 2 && goTo(rested, e.pods)) log('hurt, so rested');
    const mask = left.reduce((m, i) => m | (1 << i), 0);
    const had = s.taken;
    const looked = goTo((t, i) => t[i.taken] & mask, left.map((i) => e.finds[i]));
    if (!looked) throw new Error(`stuck at ${s.x / 16 | 0},${s.y / 16 | 0} with ${left.map((i) => `${e.finds[i].what}@${e.finds[i].col},${e.finds[i].row}`).join(' ')} left`);
    const gained = e.finds.filter((_, i) => (s.taken & ~had) & (1 << i)).map((f) => `'${f.what}' at ${f.col},${f.row}`);
    log(`took ${gained.join(' and ')}  health ${s.hp}/${s.maxHp}  (${looked} looked at)`);
  }

  // The last pod, then the fight.
  if (!goTo((t, i) => rested(t, i) && t[i.room] === 8, [e.pods[0]])) throw new Error('could not reach the last pod');
  log('rested before the Warden');
  if (!goTo((t, i) => t[i.fighting], [{ col: 100, row: 14 }])) throw new Error('could not reach the Warden');
  log('the fight starts');

  // In the fight: try many random plans from here, keep the best one, do a little of it, and think again.
  let roll = seed;
  const rnd = (n) => { roll = (Math.imul(roll, 1103515245) + 12345) >>> 0; return (roll >>> 8) % n; };
  const acts = [0, 0, B.JUMP, B.STRIKE, B.STRIKE, B.JUMP | B.STRIKE, B.DASH, B.DOWN | B.STRIKE, B.UP | B.STRIKE];
  const plan = () => { const out = []; while (out.length < 14) { const m = [0, B.LEFT, B.RIGHT][rnd(3)] | acts[rnd(acts.length)]; for (let i = 0; i <= rnd(3); i++) out.push(m); } return out; };
  let best = plan();
  const warden = (t) => t.foes.find((f) => f.kind === 3);
  const started = run.length;
  const hurtBy = { hp: s.hp };
  while (!s.freed) {
    if (run.length - started > 60 * 240) throw new Error('the fight takes too long');
    const here = e.copy();
    const w0 = warden(s).hp;
    let top = -Infinity;
    for (const p of [best, ...Array.from({ length: 90 }, plan)]) {
      e.paste(here);
      let t;
      let score = 0;
      for (const bits of p) {
        for (let i = 0; i < 6; i++) e.tick(bits);
        t = e.read();
        if (t.dead) { score -= 900; break; }
        if (t.freed) { score += 200; break; }
      }
      score += (t.hp - s.hp) * 60 + (w0 - (warden(t)?.hp ?? 0)) * 9 - Math.abs(warden(t) ? warden(t).x + 20 - t.x : 0) * 0.02;
      if (score > top) { top = score; best = p; }
    }
    e.paste(here);
    for (let i = 0; i < 6; i++) { e.tick(best[0]); run.push(best[0]); }
    best = [...best.slice(1), rnd(3)];
    s = e.read();
    if (s.dead) throw new Error('lost to the Warden');
  }
  log(`the Warden is freed after ${((run.length - started) / 60).toFixed(0)} s, health ${s.hp}/${s.maxHp} of ${hurtBy.hp}`);

  for (let i = 0; i < 200; i++) { e.tick(0); run.push(0); }
  s = e.read();
  if (!s.done && !goTo((t, i) => t[i.done], [{ col: Math.floor((s.foes[0].x + 20) / 16), row: 14 }])) throw new Error('could not reach the ending');
  log(`the end. Deaths ${s.deaths}, finds ${e.finds.filter((_, i) => s.taken & (1 << i)).length} of ${e.finds.length}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ seed, run }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

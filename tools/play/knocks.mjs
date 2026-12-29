// Where did a run get hurt, and by what?   node tools/play/knocks.mjs out/runs/<run>.json ...
import { readFileSync } from 'node:fs';
import { engine } from './pilot.mjs';
const { K, e } = await engine();
const NAME = ['crawler', 'floater', 'sentry', 'Warden', 'moth', 'tumbler', 'Stoker', 'doorman', 'stamper'];
const spots = new Map();
for (const file of process.argv.slice(2)) {
  const { seed, save, run } = JSON.parse(readFileSync(file, 'utf8'));
  if (save) e.load(save, seed); else e.game = e.e.kip_new(0, seed);
  let s = e.read();
  for (const bits of run) {
    e.tick(bits);
    const t = e.read();
    if (t.hp < s.hp) {
      const x = s.x + 5, y = s.y + 7;
      const spike = [-1, 0, 1].some((dx) => [0, 1].some((dy) => e.tile(Math.floor(x / 16) + dx, Math.floor(y / 16) + dy) === K.TILE.SPIKES));
      const foe = s.foes.filter((f) => f.hp > 0 && Math.abs(f.x - s.x) < 34 && Math.abs(f.y - s.y) < 30).map((f) => `${NAME[f.kind]}:${f.state}`)[0];
      const shot = s.shots.some((o) => Math.abs(o.x - x) < 20 && Math.abs(o.y - y) < 20);
      const why = shot ? 'orb' : spike ? 'spikes' : foe || 'something else';
      const key = `${K.ROOMS[s.room].name} ${Math.floor(x / 48) * 3},${Math.floor(y / 48) * 3} ${why}`;
      spots.set(key, (spots.get(key) || 0) + 1);
    }
    s = t;
  }
}
for (const [k, n] of [...spots].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(String(n).padStart(4), k);

// Lets Tuuli talk for a long time, in a quiet game and in one where everything has happened. She must not
// start on anything twice before all of it has been said, and every piece of news has to come up.
//   node tools/play/chatter.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { engine } from './pilot.mjs';
const { K } = await engine();
const store = {};
const ctx = vm.createContext({ K, console, document: { getElementById: () => null }, localStorage: {}, Math, Set, Object });
K.memory = { get: (k) => store[k] ?? null, set: (k, v) => { store[k] = v; } };
K.options = { scarf: 0 };
K.GOT ||= { NIGHT_LIGHT: 1 << 22, STREAK: 1 << 23, FRIENDS: 1 << 29 };
K.App = class {};
vm.runInContext(readFileSync('web/js/meet.js', 'utf8'), ctx);
Object.assign(K.App.prototype, K.Meetings);
const make = () => { const a = Object.create(K.App.prototype); const said = []; a.painter = { fx: { say: (w) => said.push(w) }, whereIs: () => [0, 0] }; a.soon = () => {}; a.tips = new Set(); a.has = (s, l) => !!s.has?.includes(l); K.app = a; a.remember(); return [a, said]; };
const base = { hp: 4, abilities: 1 << 22, seen: 1, lamps: 0, nuts: 0, deaths: 0, drained: 0, escaped: 0, done: 0, x: 0, y: 0 };
let bad = 0;
const talk = (a, s, times) => { const ids = []; for (let i = 0; i < times; i++) { const before = new Set(a.heard); const fresh = !a.small.rest.length; a.chatter(s); if (fresh) ids.push([...a.heard].find((h) => !before.has(h)) || a.small.last); } return ids; };
{
  const [a, said] = make();
  const ids = talk(a, base, 220);
  const small = ids.filter((i) => /^t\d/.test(i));
  const first = small.slice(0, K.TUULI.talk.length);
  if (new Set(first).size !== K.TUULI.talk.length) { bad++; console.log('something came twice', first); }
  for (let i = 1; i < ids.length; i++) if (ids[i] === ids[i - 1]) { bad++; console.log('twice in a row', ids[i]); }
  console.log(`quiet game: ${ids.length} things said in ${said.length} bubbles, ${new Set(said).size} different`);
}
{
  const [a] = make(); store.tuuli = []; a.remember(); a.tips.add('ride');
  K.options.scarf = 1;
  const all = { ...base, hp: 1, abilities: -1 >>> 0, seen: -1 >>> 0, lamps: 0x7ffffff, nuts: 200, deaths: 9, drained: 1, escaped: 1, done: 1, has: 'L' };
  const ids = new Set([...talk(a, { ...all, done: 0 }, 120), ...talk(a, all, 60)]);
  const rest = Object.keys(K.TUULI.news).filter((k) => !ids.has(k));
  const [b] = make(); store.tuuli = []; b.remember();
  const early = new Set(talk(b, { ...base, has: 'L', seen: 1 << 17 }, 20));
  const never = rest.filter((k) => !early.has(k));
  if (never.length) { bad++; console.log('never said', never); }
  console.log(`busy game: ${ids.size} things, ${Object.keys(K.TUULI.news).length} pieces of news, all of them come up: ${!never.length}`);
}
process.exit(bad ? 1 : 0);

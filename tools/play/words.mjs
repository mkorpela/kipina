// Holds the words of the story against the ship itself. The first person to play the game to the end
// asked where Tuuli was: every page spoke of her, and she was nowhere. So: is everybody the story
// names somewhere to be met, has every machine a page in the creature book, has every room with
// laws of its own a card that explains them, and do all the pictures exist?
//   node tools/play/words.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { engine } from './pilot.mjs';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '../../web');
const { K, e } = await engine();
const shown = vm.createContext({ K });
for (const f of ['atlas', 'demo']) vm.runInContext(readFileSync(`${web}/js/${f}.js`, 'utf8'), shown);
const DEMOS = new Set(Object.keys(K.DEMOS));
// With a paper that tells about the moths, since they stay away until then.
e.load([3, 0, e.finds.reduce((n, f, i) => (f.what === 'E' ? n | (1 << i) : n), 0), 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 7);
e.tick(0);
const s = e.read();
let wrong = 0;
const check = (ok, what) => { if (!ok) { wrong++; console.log(`FAIL ${what}`); } };

// Everything written down, with the path to it.
const all = [];
const walk = (v, path) => {
  if (typeof v === 'string') all.push([path, v]);
  else if (v && typeof v === 'object' && !ArrayBuffer.isView(v)) for (const [k, w] of Object.entries(v)) walk(w, `${path}.${k}`);
};
for (const [k, v] of Object.entries(K)) if (/^[A-Z]/.test(k) && !['ATLAS', 'WASM', 'EV', 'HEAD', 'BUTTON', 'TILE'].includes(k)) walk(v, k);

for (const [path, v] of all) {
  const last = path.split('.').at(-1);
  if (['art', 'icon'].includes(last)) check(K.ATLAS[v] || existsSync(`${web}/art/${v}.webp`), `${path}: there is no picture "${v}"`);
  if (last === 'bg') check(existsSync(`${web}/art/bg-${v}.webp`) || existsSync(`${web}/art/${v}.webp`), `${path}: there is no background "${v}"`);
  for (const [, word] of v.matchAll(/\{(\w+)\}/g)) check(['move', 'jump', 'strike', 'dash', 'spark', 'down', 'map', 'n', 't', 'w'].includes(word), `${path}: nothing fills in {${word}}`);
}
// Whatever has to be understood is also shown by a little loop.
for (const [path, v] of all) if (path.endsWith('.demo')) check(DEMOS.has(v), `${path}: there is no loop "${v}"`);
for (const [what, list] of Object.entries({ card: K.CARDS, 'thing on the shelf': K.SHELF, sticker: K.STICKERS, gift: K.GIFTS })) for (const [id, it] of Object.entries(list)) check(it.demo, `${what} ${id} is only told in words`);
for (const id of Object.keys(K.LESSONS)) check(DEMOS.has(id), `the lesson ${id} is only told in words`);

// Who the story names, and what they are in the ship.
const foe = (kind, night) => s.foes.some((f) => f.kind === kind && (night === undefined || !!f.night === night));
// Unto is only told of, by Tuuli and in a picture of the log: nobody has seen him since.
const CAST = { Tuuli: () => e.pod && e.stool, Unto: () => true, Lokero: () => e.post, Stoker: () => foe(6), Warden: () => foe(3), 'number seventeen': () => e.finds.some((f) => f.what === 'L'), crawler: () => foe(0) };
for (const [name, there] of Object.entries(CAST)) {
  check(all.some(([, v]) => v.toLowerCase().includes(name.toLowerCase())), `nobody ever speaks of ${name}`);
  check(there(), `the story speaks of ${name}, who is nowhere in the ship`);
}

// Tuuli has enough to say, and none of it is too long for a speech bubble.
const says = [...Object.values(K.TUULI.news).map((n) => n.slice(1)), ...K.TUULI.talk, ...K.TUULI.later];
for (const [fits] of Object.values(K.TUULI.news)) check(typeof fits === 'function', 'some news of Tuuli never fits');
check(says.every((l) => l.length > 1), 'Tuuli says something without a second line');
for (const line of says.flat()) check(line.length < 125, `too long for a bubble: ${line}`);

// The book and the cards.
for (const kind of new Set([...s.foes.map((f) => f.kind), 4, 10])) check(K.BOOK.some((b) => b.kind === kind), `machine ${kind} has no page in the creature book`);
for (const b of K.BOOK) check(b.text && b.name && (b.kind !== 4 || (b.after && b.before.text && b.before.after)), `the page about ${b.id} is not finished`);
for (const room of [12, 13, 17, 18, 19]) check(K.CARDS[room], `${K.ROOMS[room].name} has laws of its own and no card about them`);
check(K.SHELF.every((_, i) => e.price(i) > 0), 'something on the shelf has no price');

console.log(wrong ? `${wrong} wrong` : `${all.length} pieces of text, ${K.BOOK.length} pages about creatures and ${Object.keys(K.CARDS).length} cards fit the ship`);
process.exit(wrong ? 1 : 0);

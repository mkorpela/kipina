// Are the numbers that the game tells about itself still true?   node tools/counts.mjs
// The page "How it was made" says how much there is of everything. This counts again. Tests and music have to be right to
// the last one, and what is told in round numbers may be off by two in a hundred. Some pictures were ordered more than
// once, which only the ledger knows, and it stays at home: without it there must be at least as many as are listed.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const files = (dir, end) => readdirSync(new URL(`${dir}/`, root)).filter((f) => f.endsWith(end)).map((f) => `${dir}/${f}`);
const lines = (list) => list.reduce((n, f) => n + read(f).split('\n').length - 1, 0);
const orders = (list) => list.reduce((n, f) => n + JSON.parse(read(f)).jobs.length, 0);

const blood = files('engine', '.blood');
const music = files('tools/art', '.json').filter((f) => /music|listen/.test(f));
const wasm = Buffer.from(/K\.WASM = '([^']+)'/.exec(read('web/js/wasm.js'))[1], 'base64').length;
const ledger = process.env.KIPINA_LEDGER || new URL('tools/ledger.jsonl', root);
const bought = existsSync(ledger) ? readFileSync(ledger, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((b) => b.ok && b.model.includes('banana')).length : 0;
const real = {
  Rules: [lines(blood.filter((f) => !/_tests|screens/.test(f))), lines(['engine/screens.blood']), wasm / 1000],
  Tests: [blood.reduce((n, f) => n + (read(f).match(/^test "/gm) || []).length, 0)],
  Page: [lines(files('web/js', '.js').filter((f) => !/wasm|atlas/.test(f)))],
  Pictures: [bought || orders(files('tools/art', '.json').filter((f) => !music.includes(f)))],
  Music: [orders(music), files('web/music', '').length],
};
const exact = ['Tests', 'Pictures', 'Music'];

const context = vm.createContext({});
vm.runInContext(`${read('web/js/story.js')}\nthis.list = K.BACKSTAGE.list;`, context);
const told = Object.fromEntries(context.list);
let wrong = 0;
for (const [what, counted] of Object.entries(real)) {
  // Names such as lyria-4 have numbers in them too.
  const said = (told[what].replace(/[a-z]+(-[a-z0-9]+)+/g, '').match(/\d[\d,]*/g) || []).map((n) => +n.replace(/,/g, ''));
  counted.forEach((n, i) => {
    const ok = what === 'Pictures' && !bought ? said[i] >= n : exact.includes(what) ? said[i] === n : Math.abs(said[i] - n) <= n * 0.02;
    if (!ok) { wrong++; console.log(`FAIL ${what}: the page says ${said[i]}, but there are ${Math.round(n)}`); }
  });
}
console.log(wrong ? `${wrong} wrong: mend K.BACKSTAGE in web/js/story.js` : 'the numbers on the page are true');
process.exitCode = wrong ? 1 : 0;

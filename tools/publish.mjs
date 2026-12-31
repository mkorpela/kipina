// Makes the folder that goes online out of web/, which stays as it is.
//   node tools/publish.mjs <folder>
//
// Browsers keep every file for a while, each by itself. After a release somebody could get the new sheet of pictures
// and still have the old list of what is where on it, and then a lamp was drawn as half a door. So online every file
// has a mark of its content in its name: another content is another file, and an old page cannot get a new one by
// mistake. If what it asks for is gone, or if there is a newer version when it starts, the page moves on to that one.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const mark = (body) => createHash('sha256').update(body).digest('hex').slice(0, 10);

// This runs in the browser, before anything else on the page.
function online(version, files) {
  const at = new URL(location);
  // The version that this page was asked for, if it came here because of a newer one.
  const asked = at.searchParams.get('v');
  if (asked) { at.searchParams.delete('v'); history.replaceState(null, '', at); }
  window.KIPINA = {
    version,
    files,
    // Go to the newest version if this is not it. Whoever is playing is left alone and gets it from the title.
    look: () => fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).then((now) => {
      // Only once for each version, or a page that some cache holds on to would go round and round.
      if (!now.version || now.version === version || now.version === asked) return;
      if (typeof K === 'object' && K.app?.playing) return;
      const to = new URL(location);
      to.searchParams.set('v', now.version);
      location.replace(to);
    }).catch(() => {}),
  };
  addEventListener('error', (e) => { if (e.target !== window) window.KIPINA.look(); }, true);
  window.KIPINA.look();
}

// Copies `from` to `to` and gives everything there its names. Leaves nothing half done behind.
export function publish(from, to) {
  // Never empty a folder that this has not made.
  if (existsSync(to)) {
    if (!existsSync(join(to, 'version.json'))) throw new Error(`${to} is there already, and it is not one of mine`);
    rmSync(to, { recursive: true });
  }
  try { return make(from, to); } catch (e) { rmSync(to, { recursive: true, force: true }); throw e; }
}

function make(from, to) {
  cpSync(from, to, { recursive: true });
  const read = (f) => readFileSync(join(to, f), 'utf8');
  const all = readdirSync(to, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => join(f.parentPath ?? f.path, f.name).slice(join(to, 'x').length - 1).replaceAll('\\', '/')).sort();
  const names = {};
  const rename = (f) => {
    names[f] = f.replace(/(\.\w+)$/, `.${mark(readFileSync(join(to, f)))}$1`);
    renameSync(join(to, f), join(to, names[f]));
  };
  // Names that others know stay: the page, its icon, the picture for shared links, the licences.
  const own = all.filter((f) => /^(js|art|music|fonts)\//.test(f) && !f.endsWith('.txt'));
  for (const f of own.filter((o) => o.endsWith('.js'))) {
    for (const [line, i] of read(f).split('\n').map((l, n) => [l, n + 1])) {
      if (/(?<!K\.file\()[`'"](art|music|fonts)\//.test(line)) throw new Error(`${f}:${i} asks for a file without K.file(), so it would not be found online`);
    }
  }
  own.forEach(rename);
  const known = (f, where) => names[f] || (() => { throw new Error(`${where} asks for ${f}, which is not there`); })();
  for (const f of all.filter((a) => a.endsWith('.css'))) {
    writeFileSync(join(to, f), read(f).replace(/url\(\.\.\/([^)]+)\)/g, (_, u) => `url(../${known(u, f)})`));
    rename(f);
  }
  const page = read('index.html').replace(/(src|href)="((?:js|css|art)\/[^"]+)"/g, (_, how, f) => `${how}="${known(f, 'index.html')}"`);
  const asked = Object.fromEntries(Object.entries(names).filter(([f]) => /^(art|music)\//.test(f)));
  const version = mark(JSON.stringify(names) + page + online);
  const head = '<meta charset="utf-8">';
  if (page.split(head).length !== 2) throw new Error('index.html has no place for the list of files');
  writeFileSync(join(to, 'index.html'), page.replace(head, () => `${head}\n<script>(${online})(${JSON.stringify(version)}, ${JSON.stringify(asked)});</script>`));
  writeFileSync(join(to, 'version.json'), `${JSON.stringify({ version })}\n`);
  return { version, files: all.length + 1 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('node tools/publish.mjs <folder>'); process.exit(1); }
  const { version, files } = publish(fileURLToPath(new URL('../web', import.meta.url)), resolve(process.argv[2]));
  console.log(`${files} files for version ${version} are in ${process.argv[2]}`);
}

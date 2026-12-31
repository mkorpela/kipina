// The gates in front of a commit and in front of the public repository. Git calls them, so that nobody has to remember.
//   node tools/gate.mjs commit            looks at what is about to be committed, in seconds
//   node tools/gate.mjs push [commit]     tests a whole commit, HEAD if none is named
//   node tools/gate.mjs push --again      also what has passed before
//   node tools/gate.mjs hooks             makes git call them in this copy of the repository
//
// Both look at a clean copy of what git has, not at the files that lie around in the folder. What passed is remembered
// by the content that it depends on (in .git/kipina-passed), so a change to the README does not play the game again.
//
// The heavy checks run on another machine if there is one:   git config kipina.host user@host
// Words that must never get into the public repository, one on each line, go to .git/info/private-words. With a = in
// front a word counts only in this very spelling, for names that are also ordinary words.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const ask = (...args) => { try { return git(...args).trim(); } catch { return ''; } };
const [what, ...rest] = process.argv.slice(2);

// ── The heavy checks ─────────────────────────────────────────────────────

const TESTS = 'unset BLOOD_CC BLOOD_WASM_LD; blood test --release engine --db .blood-tests';
const play = (name, ...args) => ['node', `tools/play/${name}.mjs`, ...args];
// Each group with the files that it depends on. Whoever adds a check that reads something else adds it here too.
// What is in one list of a group runs side by side, and the lists one after the other: some checks look at the clock,
// and go wrong when the machine is busy with other things.
const GROUPS = {
  rules: {
    files: ['engine', 'package.blood', 'package.lock', 'tools/build.sh', 'tools/fresh.sh', 'web/js/wasm.js'],
    checks: [{
      fresh: ['sh', 'tools/fresh.sh'],
      lint: ['blood', 'lint', '--db', '.blood-lint'],
      // The compiler for the browser's build cannot make the tests.
      tests: ['sh', '-c', TESTS],
    }],
  },
  player: {
    files: ['tools/play', 'engine/skills.blood', 'web/js/wasm.js', 'web/js/engine.js', 'web/js/story.js', 'web/js/gates.js'],
    checks: [{
      stages: ['sh', 'tools/play/all.sh', '900'],
      whole: ['sh', 'tools/play/all.sh', '3000', 'whole'],
      purse: play('purse'),
      gates: play('gates', 'check'),
    }, {
      cross: play('cross'),
    }, {
      tune: play('tune', 'check', '100'),
    }],
  },
  page: {
    files: ['tools/play', 'tools/publish.mjs', 'web'],
    checks: [{
      opening: play('opening', 'out/runs/story.json', 'out/opening'),
      small: play('small', 'out/small'),
      devices: play('devices'),
      corners: play('corners'),
      tour: play('tour'),
      folder: play('folder'),
      cached: play('cached'),
    }, {
      slow: play('slow'),
      music: play('music'),
      props: play('props'),
      words: play('words'),
      chatter: play('chatter'),
      monkey: play('monkey', '60'),
      friends: play('friends'),
      stuck: play('stuck'),
      replay: play('replay', 'out/runs/whole.json', 'out/replay', '60'),
    }],
  },
};

const run = ([cmd, ...args], log) => new Promise((ok) => {
  const from = Date.now();
  let text = '';
  const p = spawn(cmd, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { text += d; });
  const end = (code) => { writeFileSync(log, `${text}\nexit ${code}\n`); ok({ code, text, secs: Math.round((Date.now() - from) / 1000) }); };
  p.on('error', (e) => { text += e.message; end(1); });
  p.on('close', end);
});

// Runs in the clean copy, on whatever machine that is.
async function heavy(groups) {
  mkdirSync(join(ROOT, 'out/gate'), { recursive: true });
  // The page checks show runs of the coded player. If only the page changed, those have to be played first.
  if (groups.includes('page') && !groups.includes('player')) {
    await run(['sh', 'tools/play/all.sh', '3000', 'story', 'whole'], join(ROOT, 'out/gate/runs.txt'));
  }
  const failed = [];
  const why = (text) => {
    const lines = text.split('\n').filter((l) => l.trim());
    const told = lines.filter((l) => /FAIL|WRONG|^ +fail |^refused|failed=[1-9]|refused=[1-9]|not finish|exception|rror(?!s$)/.test(l) && !/^ok /.test(l));
    for (const l of (told.length ? told : lines).slice(-12)) console.log(`     ${l.slice(0, 220)}`);
  };
  const judge = async (name, how, words = '') => {
    const { code, text, secs } = await run(how, join(ROOT, `out/gate/${name}${words ? '-again' : ''}.txt`));
    console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${name}, ${secs} s${words}`);
    if (code === 0) return;
    failed.push(name);
    why(text);
  };
  for (const group of groups) {
    // Checks of the page that look at the clock may have been kept waiting by the others. Those that do not pass get
    // one more go with nothing beside them, and it is said when that was needed. If many fail, it was not the clock.
    const late = [];
    const page = group === 'page';
    for (const together of GROUPS[group].checks) {
      await Promise.all(Object.entries(together).map(async ([name, how]) => {
        if (!page) { await judge(name, how); return; }
        const { code, text, secs } = await run(how, join(ROOT, `out/gate/${name}.txt`));
        if (code === 0) { console.log(`ok   ${name}, ${secs} s`); return; }
        console.log(`?    ${name}, ${secs} s, did not pass. It said:`);
        why(text);
        late.push([name, how]);
      }));
    }
    if (late.length > 3) failed.push(...late.map(([name]) => name));
    else for (const [name, how] of late) await judge(name, how, ', at the second go');
    if (group === 'player') {
      // How many ways the coded player had to look for, since the lists that came with the commit did not fit.
      const said = readdirSync(join(ROOT, 'out/runs')).filter((f) => f.endsWith('.txt')).map((f) => readFileSync(join(ROOT, 'out/runs', f), 'utf8')).join('\n');
      const odd = [...said.matchAll(/(\d+) close to a known one, (\d+) looked for/g)].reduce((n, m) => n + +m[1] + +m[2], 0);
      if (odd) console.log(`     ${odd} ways were not known yet. Run tools/play/all.sh and commit tools/play/ways, and this will be faster.`);
    }
    if (failed.length) {
      const left = groups.slice(groups.indexOf(group) + 1);
      console.log(`FAIL ${failed.join(', ')}${left.length ? `. Not tried after that: ${left.join(', ')}` : ''}`);
      break;
    }
    console.log(`passed ${group}`);
  }
  return failed;
}

// ── The quick ones ───────────────────────────────────────────────────────

const SECRETS = [
  [/AIza[0-9A-Za-z_-]{35}|\bgh[pousr]_[0-9A-Za-z]{30,}|\bsk-[0-9A-Za-z_-]{20,}|\bAKIA[0-9A-Z]{16}\b|-----BEGIN [A-Z ]*PRIVATE KEY/, 'a key'],
  [/\b[A-Za-z]:[\\/]+Users[\\/]+\w|(^|[^\w.])\/(Users|home)\/[a-z]/, 'a path of somebody\'s own machine'],
  [/[\w.+-]+@(?!users\.noreply\.github\.com)(?!example\.)[\w-]+\.(com|fi|net|org|io|dev|studio|local)\b/, 'an address'],
];
// Those that are not written by hand.
const NOT_READ = /^web\/js\/(wasm|atlas)\.js$|\.(webp|png|jpg|mp3|ttf|ico)$/;

const privateWords = () => {
  const file = join(resolve(ROOT, git('rev-parse', '--git-common-dir').trim()), 'info/private-words');
  const words = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/).map((w) => w.trim()).filter((w) => w && !w.startsWith('#')) : [];
  if (!words.length) console.log('note: there is no list in .git/info/private-words, so only keys, paths and addresses are looked for');
  // As words of their own, or a short name would be found inside of other words.
  const any = (list, how) => (list.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, how) : /(?!)/);
  const loose = any(words.filter((w) => !w.startsWith('=')), 'iu');
  const exact = any(words.filter((w) => w.startsWith('=')).map((w) => w.slice(1)), 'u');
  return { test: (text) => loose.test(text) || exact.test(text), hide: (text) => text.replace(loose, '...').replace(exact, '...') };
};

// What must not be told is not printed either, since somebody may show this to others: only where it is.
const searchFor = (text, where, wrong, words) => {
  text.split('\n').forEach((line, i) => {
    for (const [is, name] of SECRETS) if (is.test(line)) wrong.push(`${where}:${i + 1} has ${name} in it`);
    if (words.test(line)) wrong.push(`${where}:${i + 1} has a word in it that is on your private list`);
  });
};

// A copy of what git has: `tree` is a commit, or nothing for what is about to be committed.
const copyOf = (tree) => {
  const dir = mkdtempSync(join(tmpdir(), 'kipina-gate-'));
  if (tree) {
    git('-c', 'core.autocrlf=false', 'archive', '-o', join(dir, 'all.tar'), tree);
    execFileSync('tar', ['xf', 'all.tar'], { cwd: dir });
    rmSync(join(dir, 'all.tar'));
  } else git('-c', 'core.autocrlf=false', 'checkout-index', '-a', `--prefix=${dir.replaceAll('\\', '/')}/`);
  return dir;
};

// Looks at `files` in the copy. Answers what is wrong.
const quick = (dir, files, notes = []) => {
  const wrong = [];
  const words = privateWords();
  for (const [name, text] of notes) searchFor(text, name, wrong, words);
  for (const f of files) {
    if (words.test(f)) wrong.push(`the name of ${words.hide(f)} has a word in it that is on your private list`);
    const at = join(dir, f);
    if (NOT_READ.test(f) || !existsSync(at)) continue;
    const text = readFileSync(at, 'utf8');
    searchFor(text, f, wrong, words);
    if (/^(<{7}|>{7}) /m.test(text)) wrong.push(`${f} still has both sides of a merge in it`);
    if (/\.json$/.test(f)) try { JSON.parse(text); } catch (e) { wrong.push(`${f}: ${e.message}`); }
    if (/\.m?js$/.test(f)) try { execFileSync(process.execPath, ['--check', at], { stdio: 'pipe' }); } catch (e) { const said = String(e.stderr); wrong.push(`${f}:${/:(\d+)\r?$/m.exec(said)?.[1] || '?'} ${/^\w*Error: .*$/m.exec(said)?.[0] || 'cannot be read'}`); }
  }
  for (const how of [['sh', ['tools/fresh.sh']], [process.execPath, ['tools/counts.mjs']]]) {
    const ledger = join(ROOT, 'tools/ledger.jsonl');
    const env = { ...process.env, ...(existsSync(ledger) ? { KIPINA_LEDGER: ledger } : {}) };
    try { execFileSync(how[0], how[1], { cwd: dir, stdio: 'pipe', env }); } catch (e) { wrong.push(...`${e.stdout || ''}${e.stderr || ''}`.trim().split('\n').slice(0, 6)); }
  }
  return wrong;
};

class Shut extends Error {}
const tell = (wrong, gate) => { if (wrong.length) throw new Shut([`\nThis cannot be ${gate} yet:`, ...wrong.slice(0, 30).map((w) => `  - ${w}`)].join('\n')); };

// ── Somewhere to run the heavy ones ──────────────────────────────────────

const HOST = process.env.KIPINA_MAC || ask('config', 'kipina.host');
const THERE = (process.env.KIPINA_DIR || 'kipina-work/src').replace(/\/[^/]*$/, '');

// Runs `command` in a copy of `dir`, here or on the other machine, and prints what it says. Answers what it said.
const inCopy = (dir, name, parts, command, log = 'out/gate') => new Promise((ok) => {
  let p;
  const at = `${THERE}/gate-${name}`;
  if (HOST) {
    const tar = spawn('tar', ['cf', '-', ...parts], { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'] });
    const src = (process.env.KIPINA_DIR || 'kipina-work/src').replace(/^.*\//, '');
    // The folder is of our own making, and is thrown away unless something went wrong in it.
    const steps = `rm -rf ${at} && mkdir -p ${at} && cd ${at} && tar xf - && ln -s ../${src}/node_modules node_modules && . ../env.sh && ${command}; code=$?; cd ..; [ $code = 0 ] && rm -rf gate-${name}; exit $code`;
    p = spawn('ssh', ['-o', 'BatchMode=yes', HOST, steps], { stdio: ['pipe', 'pipe', 'inherit'] });
    tar.stdout.pipe(p.stdin);
    p.stdin.on('error', () => {});
  } else {
    if (existsSync(join(ROOT, 'node_modules')) && !existsSync(join(dir, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), 'junction');
    p = spawn('sh', ['-c', command], { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'] });
  }
  let said = '';
  p.stdout.on('data', (d) => { said += d; process.stdout.write(d); });
  p.on('error', (e) => { console.error(e.message); ok({ code: 1, said }); });
  p.on('close', (code) => {
    if (code && HOST) console.error(`All that was printed is in ${at}/${log} on the other machine.`);
    ok({ code, said });
  });
});

// ── The gates ────────────────────────────────────────────────────────────

async function commit() {
  const files = git('diff', '--cached', '--name-only', '--diff-filter=d', '-z').split('\0').filter(Boolean);
  if (!files.length && !ask('diff', '--cached', '--name-only')) return;
  const dir = copyOf();
  try {
    const wrong = quick(dir, files);
    try { git('diff', '--cached', '--check', '--', '.', ':!web/js/wasm.js'); } catch (e) { wrong.push(...String(e.stdout).trim().split('\n').filter((l) => !/^[+-]/.test(l)).slice(0, 8)); }
    tell(wrong, 'committed');
    if (ask('diff', '--cached', '--name-only', '--', 'engine', 'package.blood', 'package.lock')) {
      console.log('The rules changed, so their tests run too.');
      const { code } = await inCopy(dir, 'commit', ['engine', 'package.blood', 'package.lock', 'tools/build.sh'], '(unset BLOOD_CC BLOOD_WASM_LD; blood lint --db .blood-lint && blood test --release engine/game_tests.blood --db .blood-tests) > out.txt 2>&1 && tail -1 out.txt || { grep -E "^ +fail |^refused|error|warning| [!=<>]=" out.txt | head -12; tail -1 out.txt; exit 1; }', 'out.txt');
      if (code) tell(['the tests of the rules did not pass'], 'committed');
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log(`Fine to commit: ${files.length} files.`);
}

async function push(names) {
  const again = names.includes('--again');
  const sha = git('rev-parse', '--verify', `${names.find((n) => !n.startsWith('--')) || 'HEAD'}^{commit}`).trim();
  const short = sha.slice(0, 7);
  const passed = join(resolve(ROOT, git('rev-parse', '--git-common-dir').trim()), 'kipina-passed');
  const known = existsSync(passed) ? readFileSync(passed, 'utf8') : '';
  const mark = (files) => createHash('sha1').update(git('ls-tree', '-r', sha, '--', 'tools/gate.mjs', ...files)).digest('hex');
  const marks = Object.fromEntries(Object.entries(GROUPS).map(([name, { files }]) => [name, `${name} ${mark(files)}`]));

  // Everything that would become public: every file as it is now, and every new commit with its words and its changes.
  const dir = copyOf(sha);
  try {
    const fresh = ask('rev-list', sha, '--not', '--remotes=origin').split('\n').filter(Boolean);
    const notes = fresh.flatMap((c) => [
      [`the message of ${c.slice(0, 7)}`, git('log', '-1', '--format=%B', c).replace(/^Co-Authored-By: .*<noreply@anthropic\.com>$/gm, '')],
      [`what ${c.slice(0, 7)} added`, git('show', '--format=', '--unified=0', c, '--', '.', ':!web/js/wasm.js', ':!web/js/atlas.js').split('\n').filter((l) => l.startsWith('+')).join('\n')],
    ]);
    const files = git('ls-tree', '-r', '--name-only', '-z', sha).split('\0').filter(Boolean);
    tell(quick(dir, files, notes), 'pushed');
    for (const c of fresh) if (!/@users\.noreply\.github\.com$/.test(ask('log', '-1', '--format=%ae', c))) tell([`${c.slice(0, 7)} was made with a private mail address`], 'pushed');
    console.log(`ok   ${files.length} files and ${fresh.length} new commits have nothing private in them, and the numbers on the page are true`);

    const due = Object.keys(GROUPS).filter((g) => again || !known.includes(marks[g]));
    for (const g of Object.keys(GROUPS)) if (!due.includes(g)) console.log(`ok   ${g}: the same files have passed before`);
    if (due.length) {
      console.log(`Now ${due.join(', ')} of ${short}${HOST ? ', on the other machine' : ''}. This takes up to ten minutes.`);
      const { code, said } = await inCopy(dir, short, readdirSync(dir).filter((f) => f !== 'node_modules'), `node tools/gate.mjs heavy ${due.join(' ')}`);
      for (const g of due) if (new RegExp(`^passed ${g}\\r?$`, 'm').test(said)) appendFileSync(passed, `${marks[g]} ${short} ${new Date().toISOString()}\n`);
      if (code) tell(['something above did not pass'], 'pushed');
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log(`Fine to push: ${short}.`);
}

const gate = async (how) => { try { await how(); } catch (e) { if (!(e instanceof Shut)) throw e; console.error(e.message); process.exitCode = 1; } };

if (what === 'commit') await gate(commit);
else if (what === 'push') await gate(() => push(rest));
else if (what === 'heavy') process.exitCode = (await heavy(rest)).length ? 1 : 0;
else if (what === 'hooks') { git('config', 'core.hooksPath', '.githooks'); console.log('Git calls .githooks in this copy from now on.'); }
else { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exitCode = 1; }

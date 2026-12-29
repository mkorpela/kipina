// Makes the trailer from recorded runs of the test player: every step of play is drawn once at sixty
// pictures a second, with the game's own sound effects and one of its tracks. Needs ffmpeg.
//   node tools/play/trailer.mjs [out/trailer.mp4] [height, 1080] [music]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { open } from './browser.mjs';

const [out = 'out/trailer.mp4', height = '1080', music = 'chimney'] = process.argv.slice(2);
const high = +height;
const wide = Math.round((high * 16) / 9);
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

// Which run, from which step, for how many, and the words over it. `xray` turns that view on after so many steps.
// A third number in the words lifts them, and they stay up beside the next ones. `code` shows lines of a file during `hold`.
// `hold` stops the game at a step for so many pictures, so that the words can be read. Count on three words a second.
const CLIPS = JSON.parse(readFileSync(new URL('./trailer.json', import.meta.url), 'utf8'));
for (const { code } of CLIPS) {
  if (!code) continue;
  const all = readFileSync(code.file, 'utf8').split('\n');
  const at = all.findIndex((l) => l.startsWith(code.from));
  if (at < 0) throw new Error(`${code.file} has no line that starts with "${code.from}"`);
  code.first = at + 1;
  code.text = all.slice(at, at + code.lines).map((l) => l.slice(4));
}

const { page, problems, close } = await open({ width: wide, height: high });
await page.evaluate(([wide, high]) => {
  const a = K.app;
  a.playing = false;
  const page = document.createElement('canvas');
  page.width = wide;
  page.height = high;
  const g = page.getContext('2d');
  const u = high / 1080;
  const heard = [];
  let clock = 0; // pictures made so far
  a.sound.fxPlay = (name) => { if (K.FX[name] && !heard.some((h) => h[1] === name && clock - h[0] < 3)) heard.push([clock, name]); };
  a.keep = () => {};
  a.input.hush = () => {};
  a.input.rumble = () => {};
  const words = (text, age, left, x = 70 * u, y = high - 90 * u, size = 66 * u) => {
    if (!text) return;
    const pop = age < 5 ? 0.6 + age * 0.09 : age < 9 ? 1.05 - (age - 5) * 0.0125 : 1;
    g.save();
    g.globalAlpha = Math.min(1, left / 10);
    g.font = `${size}px Bangers`;
    const w = g.measureText(text).width + size;
    g.translate(x, y);
    g.rotate(-0.018);
    g.scale(pop, pop);
    g.fillStyle = K.INK;
    g.fillRect(8 * u, -size * 1.02 + 9 * u, w, size * 1.5);
    g.fillStyle = '#ffd23f';
    g.fillRect(0, -size * 1.02, w, size * 1.5);
    g.strokeStyle = K.INK;
    g.lineWidth = 6 * u;
    g.strokeRect(0, -size * 1.02, w, size * 1.5);
    g.fillStyle = K.INK;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(text, size * 0.5, -size * 0.24);
    g.restore();
  };
  // A few real lines of the rules, coloured like in an editor.
  const listing = ({ file, first, text }, age, left) => {
    const size = 25 * u;
    const row = 39 * u;
    const [x, y] = [70 * u, 50 * u];
    const t = Math.min(1, age / 10, left / 8);
    if (t <= 0) return;
    g.save();
    g.globalAlpha = t;
    g.translate(0, (1 - t) * -40 * u);
    g.font = `${size}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const one = g.measureText('0').width;
    const w = one * (Math.max(...text.map((l) => l.length)) + 5) + 56 * u;
    const h = row * text.length + 92 * u;
    g.fillStyle = K.INK;
    g.fillRect(x + 10 * u, y + 12 * u, w, h);
    g.fillStyle = '#121a2b';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#ffd23f';
    g.fillRect(x, y, w, 52 * u);
    g.strokeStyle = K.INK;
    g.lineWidth = 6 * u;
    g.strokeRect(x, y, w, h);
    g.fillStyle = K.INK;
    g.fillText(file, x + 28 * u, y + 28 * u);
    text.forEach((l, i) => {
      const at = y + 52 * u + row * (i + 0.5) + 20 * u;
      g.fillStyle = '#5b6885';
      g.fillText(String(first + i), x + 24 * u, at);
      for (const m of l.matchAll(/\/\/.*|\b[A-Z][A-Z_]+\b|\b(?:if|else|let|mut|for|in|return|fn|pub|true|false)\b|\.?\b[A-Z]\w+|\b\d[\d.]*\b|[^\s]/g)) {
        const s = m[0];
        g.fillStyle = s.startsWith('//') ? '#7f8ca8' : /^(if|else|let|mut|for|in|return|fn|pub|true|false)$/.test(s) ? '#ff9b6b' : /^[A-Z][A-Z_]+$/.test(s) ? '#8af0ff' : /^\.?[A-Z]/.test(s) ? '#ffd23f' : /^\d/.test(s) ? '#c9a2ff' : '#e9eefb';
        g.fillText(s, x + 24 * u + one * (5 + m.index), at);
      }
    });
    g.restore();
  };
  // Clips change with a slanted sweep of ink, like turning a page.
  const sweep = (age, left) => {
    const t = age < 9 ? 1 - age / 9 : left < 9 ? 1 - left / 9 : 0;
    if (!t) return;
    const lean = 260 * u;
    const reach = t * (wide + lean);
    g.fillStyle = K.INK;
    g.beginPath();
    if (age < 9) { g.moveTo(wide + lean, 0); g.lineTo(wide + lean - reach, 0); g.lineTo(wide - reach, high); g.lineTo(wide, high); g.lineTo(wide + lean, high); }
    else { g.moveTo(-lean, 0); g.lineTo(reach, 0); g.lineTo(reach - lean, high); g.lineTo(-lean, high); }
    g.fill();
  };
  const title = (age, left, clip) => {
    const im = a.art.images['title-art'];
    const z = Math.max(wide / im.width, high / im.height) * (1.02 + age * 0.0002);
    g.drawImage(im, (wide - im.width * z) * 0.35, (high - im.height * z) * 0.5, im.width * z, im.height * z);
    const shade = g.createLinearGradient(0, 0, wide * 0.7, 0);
    shade.addColorStop(0, 'rgba(8,12,22,.88)');
    shade.addColorStop(1, 'rgba(8,12,22,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, wide, high);
    g.save();
    g.translate(110 * u, 330 * u);
    g.rotate(-0.05);
    g.font = `${260 * u}px Bangers`;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineWidth = 26 * u;
    g.strokeStyle = K.INK;
    g.strokeText('Kipinä', 0, 0);
    g.fillStyle = '#ffd23f';
    g.fillText('Kipinä', 0, 0);
    g.restore();
    clip.lines.forEach(([from, l], i) => {
      const t = Math.min(1, Math.max(0, (age - from) / 12));
      g.globalAlpha = t;
      g.fillStyle = '#fdf6e3';
      g.font = `700 ${52 * u}px "Comic Neue"`;
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillText(l, 116 * u, (470 + i * 76) * u + (1 - t) * 20 * u);
      g.globalAlpha = 1;
    });
  };
  let clip;
  let age;
  let run;
  let step;
  let hunt;
  window.cue = async (c, r) => {
    clip = c;
    age = 0;
    if (clip.run) {
      K.options.xray = false;
      a.engine.drop();
      if (r.save) a.engine.load(r.save, r.seed); else a.engine.game = a.engine.e.kip_new(0, r.seed);
      run = r.run;
      // Up to a second before the clip only the rules run, and then the page as well, unseen.
      for (step = 0; step < clip.from - 60; step++) a.engine.tick(run[step]);
      a.begin();
      a.lessons.learned = new Set(clip.signs ? [] : ['walk', 'jump', 'high', 'swipe', 'run', 'spark', 'rest', 'kick', 'dash', 'flare', 'dazzle']);
      a.input.bits = () => run[step] ?? 0;
      const quiet = a.sound.fxPlay;
      a.sound.fxPlay = () => {};
      for (; step < clip.from; step++) { a.playing = true; a.step(); if (a.screen) a.close(); }
      a.sound.fxPlay = quiet;
      a.playing = false;
    } else if (clip.hunt !== undefined) {
      const engine = await K.Engine.open();
      hunt = { search: engine.hunt(K.HUNTS[clip.hunt]), tried: 0, way: null };
      const b = a.backstage;
      a.screen = 'backstage';
      b.view = document.createElement('canvas');
      b.view.width = wide;
      b.view.height = Math.round((wide * K.MAP_H) / K.MAP_W);
      b.k = wide / (K.MAP_W * 16);
      b.ship();
      hunt.been = new Uint8Array(720 * 340);
    }
  };
  const drawHunt = () => {
    const b = a.backstage;
    const h = b.view.getContext('2d');
    const { k } = b;
    if (!hunt.way) {
      const s = hunt.search.on(clip.pace);
      hunt.tried = s.tried;
      h.fillStyle = `hsl(${18 + Math.sqrt(s.tried) / 4}, 88%, 58%)`;
      for (const p of s.places) {
        const [x, y] = [((p & 0xffff) + 5) >> 2, ((p >>> 16) + 7) >> 2];
        if (hunt.been[y * 720 + x]) continue;
        hunt.been[y * 720 + x] = 1;
        h.fillRect(x * 4 * k, y * 4 * k, 4 * k + 0.5, 4 * k + 0.5);
      }
      if (s.found) { hunt.way = hunt.search.way(); hunt.since = age; }
    }
    g.fillStyle = '#0a0c15';
    g.fillRect(0, 0, wide, high);
    const zoom = 1.32;
    const [left, top] = [-10 * u, -330 * u];
    g.drawImage(b.view, left, top, b.view.width * zoom, b.view.height * zoom);
    if (hunt.way) {
      const n = Math.min(hunt.way.length, 1 + Math.ceil((age - hunt.since) * hunt.way.length / 70));
      g.lineJoin = g.lineCap = 'round';
      for (const [c, w] of [[K.INK, 16], ['#fff3c4', 7]]) {
        g.strokeStyle = c;
        g.lineWidth = w * u;
        g.beginPath();
        hunt.way.slice(0, n).forEach(([x, y]) => g.lineTo(left + (x + 5) * k * zoom, top + (y + 7) * k * zoom));
        g.stroke();
      }
      const [x, y] = hunt.way[n - 1];
      const pose = K.RUN[Math.floor(age / 5) % K.RUN.length];
      K.sprite(g, a.art.images.sprites, pose, left + (x + 5) * k * zoom, top + (y + 14) * k * zoom, (92 * u) / K.ATLAS[pose][3], n > 1 && hunt.way[n - 1][0] < hunt.way[n - 2][0] ? -1 : 1, ...K.foot(pose));
    }
    words(`${hunt.tried.toLocaleString('en')} situations tried`, 20, 99, wide - 900 * u, 150 * u, 58 * u);
  };
  window.shoot = (n) => {
    const pictures = [];
    for (let i = 0; i < n && age < clip.steps; i++, age++, clock++) {
      const left = clip.steps - age - 1;
      if (clip.run) {
        if (clip.xray !== undefined) K.options.xray = age >= clip.xray;
        const [from, long] = clip.hold || [0, 0];
        if (age < from || age >= from + long) {
          a.playing = true;
          a.step();
          step++;
          if (a.screen) a.close();
          a.playing = false;
        }
        a.painter.frame(a.was, a.now, 1);
        g.drawImage($('view'), 0, 0, wide, high);
      } else if (clip.hunt !== undefined) drawHunt(); else title(age, left, clip);
      if (clip.code) listing(clip.code, age - clip.hold[0] - 6, clip.hold[0] + clip.hold[1] - age);
      const said = (clip.words || []).filter((w) => age >= w[0]);
      // Above the guardian's name and strength, when there is one.
      said.forEach(([from, text, up], i) => { if (up || i === said.length - 1) words(text, age - from, left + 1, 70 * u, high - ((clip.fight ? 190 : 90) + (up || 0)) * u); });
      // The video ends on its last words, because that is the picture most players stop on.
      if (!clip.open || age > 9) sweep(clip.open ? 99 : age, clip.close ? 99 : left);
      pictures.push(page.toDataURL('image/jpeg', 0.93).slice(23));
    }
    return pictures;
  };
  // The same sound effects, played into a file.
  window.effects = async () => {
    const rate = 48000;
    const off = new OfflineAudioContext(2, Math.ceil((clock / 60 + 1) * rate), rate);
    let at = 0;
    const ctx = new Proxy(off, { get: (o, key) => { if (key === 'currentTime') return at; const v = o[key]; return typeof v === 'function' ? v.bind(o) : v; } });
    const s = Object.create(K.Sound.prototype);
    s.ctx = ctx;
    s.fx = off.createGain();
    s.fx.gain.value = 0.55;
    s.fx.connect(off.destination);
    s.echo = off.createDelay(1);
    s.echo.delayTime.value = 0.19;
    const back = off.createGain();
    back.gain.value = 0.32;
    const soft = off.createBiquadFilter();
    soft.frequency.value = 1500;
    const wet = off.createGain();
    wet.gain.value = 0.22;
    s.echo.connect(soft).connect(back).connect(s.echo);
    soft.connect(wet).connect(s.fx);
    s.hiss = off.createBuffer(1, rate, rate);
    const d = s.hiss.getChannelData(0);
    for (let i = 0; i < rate; i++) d[i] = Math.random() * 2 - 1;
    for (const [when, name] of heard) { at = when / 60; K.FX[name](s, 0.94 + Math.random() * 0.12); }
    const made = await off.startRendering();
    const [l, r] = [made.getChannelData(0), made.getChannelData(1)];
    const both = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) { both[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; both[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
    const bytes = new Uint8Array(both.buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { data: btoa(text), heard: heard.length, seconds: clock / 60 };
  };
}, [wide, high]);

const video = spawn(FFMPEG, ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
  // The colour range every player expects, and says so.
  '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `${out}.silent.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((ok) => video.on('close', ok));
for (const clip of CLIPS) {
  await page.evaluate(([c, r]) => window.cue(c, r), [clip, clip.run ? JSON.parse(readFileSync(`out/runs/${clip.run}.json`, 'utf8')) : null]);
  for (;;) {
    const pictures = await page.evaluate(() => window.shoot(20));
    if (!pictures.length) break;
    for (const p of pictures) if (!video.stdin.write(Buffer.from(p, 'base64'))) await new Promise((ok) => video.stdin.once('drain', ok));
  }
}
video.stdin.end();
await done;
const fx = await page.evaluate(() => window.effects());
writeFileSync(`${out}.pcm`, Buffer.from(fx.data, 'base64'));
await close();
const end = fx.seconds;
const mix = spawn(FFMPEG, ['-v', 'error', '-y', '-i', `${out}.silent.mp4`, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${out}.pcm`, '-ss', process.env.MUSIC_FROM || '0', '-i', `web/music/${music}.mp3`,
  '-filter_complex', `[2:a]aresample=48000,volume=0.75,afade=t=in:d=0.6,afade=t=out:st=${end - 2.2}:d=2.2[m];[1:a]volume=0.8[f];[m][f]amix=inputs=2:normalize=0,atrim=0:${end},loudnorm=I=-15:TP=-1.5:LRA=11[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out], { stdio: 'inherit' });
await new Promise((ok) => mix.on('close', ok));
console.log(`${out}: ${end.toFixed(1)} s, ${fx.heard} sounds. ${problems.length ? problems.join('\n') : 'no console errors'}`);

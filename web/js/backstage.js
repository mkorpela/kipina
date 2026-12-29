// Behind the scenes: how the game was made, and its own rules looking for a way through the ship.
'use strict';

K.Backstage = class {
  constructor(app) {
    this.app = app;
    this.view = document.getElementById('hunt-view');
    this.words = document.getElementById('hunt-words');
    this.run = 0;
    const row = document.getElementById('hunts');
    for (const hunt of K.HUNTS) {
      const b = document.createElement('button');
      b.textContent = hunt.name;
      b.onclick = () => { app.sound.fxPlay('yes'); this.start(hunt); };
      row.append(b);
    }
  }

  open() {
    this.app.open('backstage');
    const box = this.view.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    this.view.width = Math.max(1, Math.round(box.width * d));
    this.view.height = Math.round((this.view.width * K.MAP_H) / K.MAP_W);
    this.k = this.view.width / (K.MAP_W * 16);
    this.ship();
    this.words.textContent = K.BACKSTAGE.start;
  }

  // Walls and floors only, as the rules see them.
  ship() {
    const g = this.view.getContext('2d');
    const { engine } = this.app;
    const z = this.view.width / K.MAP_W;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0a0c15';
    g.fillRect(0, 0, this.view.width, this.view.height);
    const colors = { 1: '#27414f', 2: '#35586b', 3: '#c9b083', 4: '#a8485a', 5: '#2b6f80', 8: '#7a3f22' };
    for (let r = 0; r < K.MAP_H; r++) {
      for (let c = 0; c < K.MAP_W; c++) {
        const color = colors[engine.tile(c, r)];
        if (!color) continue;
        g.fillStyle = color;
        g.fillRect(c * z, r * z, z + 0.5, engine.tile(c, r) === K.TILE.LEDGE ? z * 0.4 : z + 0.5);
      }
    }
  }

  // Each search has the rules to itself, in a fresh engine, so a saved game is never touched.
  async start(hunt) {
    const run = ++this.run;
    const engine = await K.Engine.open();
    if (run !== this.run) return;
    const search = engine.hunt(hunt);
    this.ship();
    const g = this.view.getContext('2d');
    const { k } = this;
    const dot = 4 * k + 0.4;
    const been = new Uint8Array(720 * 340);   // places of four by four pixels, each drawn once
    let spent = 0;
    const say = (text, o) => { this.words.textContent = text.replace(/\{(\w)\}/g, (_, w) => o[w]); };
    const many = (n) => n.toLocaleString('en');
    const mark = () => {
      const [x, y] = [(search.goal.col * 16 + 8) * k, (search.goal.row * 16 + 8) * k];
      g.globalCompositeOperation = 'source-over';
      for (const [c, w] of [[K.INK, 6], ['#ff5a3c', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); }
    };
    const look = () => {
      if (run !== this.run || this.app.screen !== 'backstage') return;
      const began = performance.now();
      let s;
      g.globalCompositeOperation = 'source-over';
      do {
        try { s = search.on(1200); } catch (e) { console.error(e); this.words.textContent = K.BACKSTAGE.full; return; }
        // The colour drifts from ember to northern lights as the search spreads.
        g.fillStyle = `hsl(${18 + Math.sqrt(s.tried) / 4}, 88%, 58%)`;
        for (const p of s.places) {
          const [x, y] = [((p & 0xffff) + 5) >> 2, ((p >>> 16) + 7) >> 2];
          if (been[y * 720 + x]) continue;
          been[y * 720 + x] = 1;
          g.fillRect(x * 4 * k, y * 4 * k, dot, dot);
        }
      } while (!s.found && s.tried < s.known && performance.now() - began < 9);
      spent += performance.now() - began;
      if (!s.found && s.tried < s.known) { say(K.BACKSTAGE.busy, { n: many(s.tried) }); requestAnimationFrame(look); return; }
      if (!s.found) return;
      mark();
      const way = search.way();
      say(K.BACKSTAGE.found, { n: many(s.tried), t: (spent / 1000).toFixed(1), w: Math.round((way.length * 4) / 60) });
      this.app.sound.fxPlay('page');
      this.walk(way, run);
    };
    look();
  }

  // Kipinä goes the way that was found, as fast as it would in the game.
  walk(way, run) {
    const g = this.view.getContext('2d');
    const { k } = this;
    const still = document.createElement('canvas');
    still.width = this.view.width;
    still.height = this.view.height;
    still.getContext('2d').drawImage(this.view, 0, 0);
    const began = performance.now();
    const line = (n) => { g.beginPath(); way.slice(0, n).forEach(([x, y]) => g.lineTo((x + 5) * k, (y + 7) * k)); g.stroke(); };
    const step = (now) => {
      if (run !== this.run || this.app.screen !== 'backstage') return;
      const at = Math.min(way.length - 1, Math.max(0, (now - began) / (4000 / 60)));
      const i = Math.floor(at);
      g.globalCompositeOperation = 'source-over';
      g.drawImage(still, 0, 0);
      g.lineJoin = g.lineCap = 'round';
      for (const [c, w] of [[K.INK, 7], ['#fff3c4', 3.2]]) { g.strokeStyle = c; g.lineWidth = w; line(i + 1); }
      const a = way[i];
      const b = way[Math.min(i + 1, way.length - 1)];
      const x = (a[0] + (b[0] - a[0]) * (at - i) + 5) * k;
      const y = (a[1] + (b[1] - a[1]) * (at - i) + 14) * k;
      const pose = K.RUN[Math.floor(now / 90) % K.RUN.length];
      const art = K.ATLAS[pose];
      K.sprite(g, this.app.art.images.sprites, pose, x, y, 46 / art[3], b[0] < a[0] ? -1 : 1, ...K.foot(pose));
      if (at < way.length - 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
};

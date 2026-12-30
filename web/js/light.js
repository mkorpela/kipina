// How dark the ship is, and what shines in it. The dark is painted small, holes are wiped into it wherever
// there is light, and it is laid over the picture: one small canvas, and soft at the edges.
'use strict';

{
  const T = K.TILE;
  const [HALF, WIDE, HIGH] = [0.5, 440, 270];
  const CORRIDOR = 20;
  // Each room with none of its lamps lit. The numbers go by K.ROOMS.
  const DARK = [0.84, 0.88, 0.87, 0.82, 0.86, 0.82, 0.88, 0.84, 0.86, 0.7, 0.86, 0.5, 0.64, 0.58, 0.84, 0.84, 0.46, 0.84, 0.5, 0.54, 0.92];
  const LIT = 0.3;
  const DONE = 0.2;
  // How far the tail shines when it is empty, and how much further with every bit of static in it.
  const EMBER = 58;
  const MORE = 15;
  const BLAZE = 84;

  const mix = (a, b, t) => a + (b - a) * t;
  const has = (s, i) => s.lamps & (1 << i);

  Object.assign(K.Painter.prototype, {
    findLight() {
      const roomOf = (m) => K.RECTS.findIndex((r) => m.col * 16 >= r.x && m.col * 16 < r.x + r.w && m.row * 16 >= r.y && m.row * 16 < r.y + r.h);
      this.lampsIn = K.RECTS.map(() => []);
      this.engine.lamps.forEach((m, i) => this.lampsIn[roomOf(m)].push(i));
      // Spikes can be made out in any dark.
      this.sharp = K.blocks(this.engine, T.SPIKES).flatMap((b) => {
        const out = [];
        for (let x = 8; x < b.w; x += 16) for (let y = 8; y < b.h; y += 16) out.push([b.x + x, b.y + y]);
        return out;
      });
      // A soft round hole, painted once.
      const c = this.disc = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
      const g = c.getContext('2d', { willReadFrequently: true });
      const o = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (let k = 0; k <= 10; k++) { const t = k / 10; const u = Math.min(1, Math.max(0, (t - 0.16) / 0.84)); o.addColorStop(t, `rgba(0,0,0,${1 - u * u * (3 - 2 * u)})`); }
      g.fillStyle = o;
      g.fillRect(0, 0, 128, 128);
      this.blaze = 0;
    },

    // How dark it should be here now. Every lamp that is lit makes its room brighter for good.
    gloom(s) {
      if (s.done) return DONE;
      if (s.room === CORRIDOR) return s.abilities & K.GOT.CONFISCATED ? 0.7 : DARK[CORRIDOR];
      const all = this.lampsIn[s.room];
      const lit = all.filter((i) => has(s, i)).length;
      const dark = mix(DARK[s.room], LIT, all.length ? (lit / all.length) ** 0.8 : 0);
      return s.fighting || s.wave || s.shift || s.heat || s.air ? Math.min(dark, 0.5) : dark;
    },

    // The setting under Options: half way is as it is meant to be.
    seenGloom(d) {
      const v = K.options.light ?? 0.5;
      return v < 0.5 ? mix(d, Math.min(0.96, d * 1.25), 1 - v * 2) : d * (1 - (v - 0.5) * 1.5);
    },

    stepLight(s) {
      const want = this.gloom(s);
      this.dark = this.dark === undefined || this.darkIn === undefined ? want : this.dark + (want - this.dark) * (this.darkIn === s.room ? 0.035 : 0.12);
      if (Math.abs(this.dark - want) < 0.05) this.darkIn = s.room;
      if (this.blaze > 0) this.blaze--;
      const reach = this.reachOf(s);
      this.reach = this.reach === undefined ? reach : this.reach + (reach - this.reach) * (reach < this.reach ? 0.2 : 0.1);
    },

    // How far the tail lights up the ship: by the static in it, and a small ember is always left. Only a moth
    // sits down on that.
    reachOf(s) {
      if (s.dead) return Math.max(0, 1 - (K.fallen(s) - 8) / 30) * EMBER;
      if (s.waking) return EMBER * K.caught(s);
      const quiet = s.settled ? 0.42 : s.wet && Math.hypot(s.vx, s.vy) < 0.55 ? 0.62 : 1;
      return (EMBER + MORE * s.charge) * quiet * (s.gather ? 1 - s.gather / 60 : 1);
    },

    // From 0, an ember, to 1, a tail that is full.
    spark(s) { return Math.min(1, Math.max(0, ((this.reach ?? EMBER) - 24) / (EMBER + MORE * 9 - 24))); },

    // Orange as an ember, and more and more like lightning with every bit of static.
    tailColor(s) {
      const t = Math.min(1, s.charge / 9);
      return [255 - 95 * t, 168 + 62 * t, 78 + 177 * t].map(Math.round).join(',');
    },

    hole(x, y, size, much) {
      if (much < 0.02 || !this.sees(x, y, 0, 0, size)) return;
      const h = this.shades.pen;
      h.globalAlpha = Math.min(1, much);
      h.drawImage(this.disc, x - size, y - size, size * 2, size * 2);
    },

    // The dark over everything that has been drawn so far.
    darkness(x, y, s) {
      const flash = this.blaze / BLAZE;
      const dying = s.dead ? Math.min(1, K.fallen(s) / 50) : s.waking ? 1 - K.caught(s) : 0;
      let deep = this.seenGloom(this.dark ?? this.gloom(s));
      deep = mix(deep, 0.95, dying) * (1 - 0.94 * Math.min(1, flash * 1.7));
      this.deep = deep;
      if (deep < 0.02) return;
      if (!this.shades) {
        this.shades = Object.assign(document.createElement('canvas'), { width: WIDE * HALF, height: HIGH * HALF });
        // Kept in ordinary memory. It is tiny, and a second canvas on the graphics card has to be waited for.
        this.shades.pen = this.shades.getContext('2d', { willReadFrequently: true });
      }
      const h = this.shades.pen;
      const [left, top] = [this.cam.x - 20, this.cam.y - 20];
      h.setTransform(1, 0, 0, 1, 0, 0);
      h.globalAlpha = 1;
      h.globalCompositeOperation = 'copy';
      h.fillStyle = `rgba(4,6,18,${deep})`;
      h.fillRect(0, 0, WIDE * HALF, HIGH * HALF);
      h.globalCompositeOperation = 'destination-out';
      h.setTransform(HALF, 0, 0, HALF, -left * HALF, -top * HALF);

      const reach = this.reach ?? EMBER;
      if (reach > 4) { this.hole(x, y, reach * 1.3, 1); this.hole(x, y, reach * 0.7, 0.8); }
      const at = (m, size, much, lift = 0) => m && this.hole(m.col * 16 + 8, m.row * 16 + 8 - lift, size, much);
      const e = this.engine;
      const alive = 1 - dying;
      e.lamps.forEach((m, i) => { const lit = this.lampLight[i]; const [lx, ly] = this.lampAt(m); this.hole(lx, ly, 26 + 150 * lit, (0.4 + 0.6 * lit) * (0.35 + 0.65 * alive)); });
      e.stations.forEach((m, i) => at(m, s.stops & (1 << i) ? 64 : 44, i === s.pod && dying ? 0.95 : 0.7 * (0.4 + 0.6 * alive), 20));
      // What burns in the tube of a station lights it up to there.
      const n = K.count(s.lamps);
      if (n) e.stations.forEach((m) => { const high = 5 * (n >= 9 ? 9 : n); this.hole(m.col * 16 + 8, m.row * 16 - 35 - high, 26 + high, 0.75 * (0.3 + 0.7 * alive)); });
      if (alive > 0.05) this.wipe(s, at, alive);
      this.g.drawImage(this.shades, left, top, WIDE, HIGH);
    },

    // Whatever else shines a little, so that nobody needs to guess what is there.
    wipe(s, at, alive) {
      const e = this.engine;
      const g = (v) => v * alive;
      e.finds.forEach((f, i) => { if (!(s.taken & (1 << i)) && f.what !== 'L') at(f, 46, g(0.85)); });
      at(e.post, 92, g(0.9), 30);
      for (const [list, size, much, lift] of [[e.tapes, 40, 0.6, 20], [e.beds, 52, 0.55, 20], [e.valves, 40, 0.6, 14], [[e.wheel], 60, 0.7, 26], [[e.clock], 60, 0.7, 26], [e.cracks, 46, 0.6, 0], [[e.stool, e.frost], 54, 0.6, 10]]) for (const m of list) at(m, size, g(much), lift);
      for (const [cx, cy] of this.sharp) this.hole(cx, cy, 15, g(0.42));
      for (const p of this.plates) this.hole(p.x + p.w / 2, p.y + p.h / 2, 24, g(0.5));
      for (const d of this.doors) if (d.shut > 0.03) this.hole(d.x + d.w / 2, d.y + d.h / 2, 22 + Math.max(d.w, d.h) * 0.4, g(0.36));
      for (const c of this.curtains) for (let k = 12; k < c.long; k += 26) this.hole(c.up ? c.x + c.w / 2 : c.x + k, c.up ? c.y + k : c.y + c.h / 2, 34, g(0.7));
      for (const d of this.drafts) for (let k = 14; k < d.h; k += 34) this.hole(d.x + d.w / 2, d.y + k, 26, g(0.3));
      for (const o of s.shots) this.hole(o.x + 4, o.y + 4, 36, 0.85);
      for (const o of s.loose) if (o.plugs) this.hole(o.x, o.y, 26, g(0.4));
      for (const o of this.loot || []) this.hole(o.x, o.y, 15, g(0.5));
      if (s.mate.how) this.hole(s.mate.x + 5, s.mate.y + 6, s.mate.how === 5 ? 30 : 56, g(0.85));
      if (this.pile && !s.down) this.hole(this.pile.x + this.pile.w / 2, this.pile.y + 26, 40, g(0.5));
      if (s.echo) this.hole(s.echoX + 5, s.echoY + 7, 40, g(0.8));
      for (const f of s.foes) {
        if (f.hp <= 0) continue;
        const kind = K.FOES[f.kind];
        const [fx, fy] = [f.x + kind.w / 2, f.y + kind.h / 2];
        const big = f.kind === 3 || f.kind === 6;
        // Whatever is about to strike lights up.
        const warns = f.state === 1 || f.state === 5 || f.state === 2;
        if (f.kind === 4) this.hole(fx, fy, 24, g(f.state === 4 ? 0 : 0.42));
        else if (f.kind === 12) this.beamHole(f, g(1));
        else this.hole(fx, fy, big ? 90 : warns ? 44 : 30, g(big ? 0.9 : warns ? 0.85 : f.daze ? 0.7 : 0.34));
      }
      // Fire comes up the chimney, and the furnace never goes out.
      if (s.heat) for (let k = 0; k < WIDE; k += 60) this.hole(this.cam.x - 20 + k, s.heat + 20, 90, 0.9);
      const locker = e.locker;
      if (!(s.abilities & K.GOT.CONFISCATED)) at(locker, 46, g(0.85), 20);
    },

    // The lamp of the warden in the sleeping corridor, but not through the floor.
    beamHole(f, much) {
      if (f.state === 8) return;
      const h = this.shades.pen;
      const [fx, fy] = [f.x + 12, f.y + 21];
      if (!this.sees(fx, fy, 0, 0, 260)) return;
      const far = this.sight(f);
      const ex = fx + 7.5 * f.face;
      this.hole(fx, fy - 6, 40, 0.95 * much);
      h.globalAlpha = much;
      const o = h.createLinearGradient(ex, 0, ex + far * f.face, 0);
      o.addColorStop(0, 'rgba(0,0,0,.95)');
      o.addColorStop(0.6, 'rgba(0,0,0,.6)');
      o.addColorStop(1, 'rgba(0,0,0,0)');
      h.fillStyle = o;
      const low = fy + 25;
      h.beginPath();
      h.moveTo(ex, fy - 11);
      h.lineTo(ex + far * f.face, fy - 8 - far * 0.12);
      h.lineTo(ex + far * f.face, low);
      h.lineTo(ex + 100 * f.face, low);
      h.lineTo(ex, fy - 5);
      h.fill();
    },

    // Drawn above the dark, as eyes and warnings have to be seen in it. The list starts anew with each frame.
    above(draw) { (this.over ||= []).push(draw); },

    drawAbove() {
      for (const draw of this.over || []) draw();
      this.over = [];
    },

    // Remember the eyes of a machine, to draw them once more when the dark is there.
    eyesOf(f, name, x, y, scale, ax, ay, o) {
      this.above(() => {
        const a = Math.min(1, (this.deep || 0) * 1.25);
        if (a > 0.1) K.sprite(this.g, this.gleam ||= new K.Shine(this.art.images.glow, K.SHINES), name, x, y, scale, f.face, ax, ay, { ...o, alpha: a * (f.dim ?? 1) });
      });
    },

    // All the static in the tail at once.
    letFlash(x, y, much) {
      this.blaze = BLAZE;
      this.burst = { x, y, age: 0, much };
      this.reach = 0;
    },

    drawBurst() {
      const b = this.burst;
      if (!b) return;
      const g = this.g;
      const t = (this.time - (b.at ??= this.time)) / 22;
      if (t >= 1) { this.burst = null; return; }
      const far = 130 * (0.35 + 0.65 * Math.sqrt(t));
      g.save();
      g.translate(b.x, b.y);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 1 - t;
      g.fillStyle = 'rgba(200,240,255,.8)';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.2;
        const long = far * (i % 2 ? 1 : 0.66);
        const w = 0.05 * (1 - t * 0.7);
        g.beginPath();
        g.moveTo(Math.cos(a - w * 3) * 7, Math.sin(a - w * 3) * 7);
        g.lineTo(Math.cos(a) * long, Math.sin(a) * long);
        g.lineTo(Math.cos(a + w * 3) * 7, Math.sin(a + w * 3) * 7);
        g.fill();
      }
      g.restore();
      this.glow(b.x, b.y, far, `rgba(190,235,255,${0.8 * (1 - t)})`);
    },
  });
  K.CORRIDOR = CORRIDOR;
}

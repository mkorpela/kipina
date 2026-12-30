// What the air itself does on this ship: curtains of static, water, and places without weight.
'use strict';

{
  const T = K.TILE;
  const solid = (t) => t === T.HULL || t === T.SLICK;
  // As in engine/world.blood: the step in front of the sluice door, the door, and the float tank.
  const SILL = { top: 1584, x: 116 * 16, door: 118 * 16 };
  const TANK = { high: 1392, low: 1552, tall: 64, x: 96 * 16, wide: 48 };
  K.LEVELS = [1424, 1462, 1500, 1538, 1590];
  K.tankTop = (water) => TANK.high + (TANK.low - TANK.high) * Math.min(1, Math.max(0, (water - K.LEVELS[0]) / (K.LEVELS[4] - K.LEVELS[0])));
  const [OUTSIDE, WINDOW, BILGE] = [13, 19, 17];

  Object.assign(K.Painter.prototype, {
    findForces() {
      const e = this.engine;
      this.curtains = K.blocks(e, T.STATIC).map((c) => ({ ...c, up: c.h >= c.w, long: Math.max(c.w, c.h), thick: Math.min(c.w, c.h) }));
      // Everywhere in the bilge that water can be.
      const r = K.RECTS[BILGE];
      this.basin = new Path2D();
      for (let row = r.y / 16; row < (r.y + r.h) / 16; row++) {
        for (let col = r.x / 16; col < (r.x + r.w) / 16; col++) if (!solid(e.tile(col, row))) this.basin.rect(col * 16 - 0.3, row * 16 - 0.3, 16.6, 16.6);
      }
      // The doorways of the places without weight.
      this.veils = [];
      for (const i of [OUTSIDE, WINDOW]) {
        const q = K.RECTS[i];
        const [c0, r0, c1, r1] = [q.x / 16, q.y / 16, (q.x + q.w) / 16, (q.y + q.h) / 16];
        const side = (n, inside, outside, make) => {
          let from = null;
          for (let k = 0; k <= n; k++) {
            const open = k < n && !solid(e.tile(...inside(k))) && !solid(e.tile(...outside(k)));
            if (open && from === null) from = k;
            if (!open && from !== null) { this.veils.push({ room: i, at: -99, ...make(from, k - from) }); from = null; }
          }
        };
        side(r1 - r0, (k) => [c0, r0 + k], (k) => [c0 - 1, r0 + k], (k, n) => ({ x: c0 * 16, y: (r0 + k) * 16, long: n * 16, up: true, way: 1 }));
        side(r1 - r0, (k) => [c1 - 1, r0 + k], (k) => [c1, r0 + k], (k, n) => ({ x: c1 * 16, y: (r0 + k) * 16, long: n * 16, up: true, way: -1 }));
        side(c1 - c0, (k) => [c0 + k, r0], (k) => [c0 + k, r0 - 1], (k, n) => ({ x: (c0 + k) * 16, y: r0 * 16, long: n * 16, up: false, way: 1 }));
        side(c1 - c0, (k) => [c0 + k, r1 - 1], (k) => [c0 + k, r1], (k, n) => ({ x: (c0 + k) * 16, y: r1 * 16, long: n * 16, up: false, way: -1 }));
      }
      this.rings = [];
      this.streaks = [];
    },

    // Where Kipinä is seen from a curtain or a doorway: how far along it, and how far to the side.
    beside(c, s) {
      const [x, y] = [s.x + 5, s.y + 7];
      return c.up ? [y - c.y, x - c.x - (c.thick || 0) / 2] : [x - c.x, c.y + (c.thick || 0) / 2 - y];
    },

    stepForces(s) {
      for (const c of this.curtains) {
        const [along, aside] = this.beside(c, s);
        const inside = along > -4 && along < c.long + 4 && Math.abs(aside) < c.thick / 2 + 4;
        if (inside && !c.inside) { c.ripple = { along, at: this.time }; this.onForce?.('through', s); }
        c.inside = inside;
      }
      const floats = [OUTSIDE, WINDOW].includes(s.room);
      if (this.floats !== undefined && floats !== this.floats) {
        let best = null;
        for (const v of this.veils) { const [along, aside] = this.beside(v, s); const far = Math.abs(aside) + Math.max(0, -along, along - v.long); if (!best || far < best.far) best = { v, far, along }; }
        if (best && best.far < 60) { best.v.at = this.time; best.v.along = best.along; this.onForce?.(floats ? 'floats' : 'falls', s); }
      }
      this.floats = floats;
      this.rings = this.rings.filter((o) => ++o.age < 80);
      // The blue streak of Courier 17 stays in the air for a moment.
      this.streaks = this.streaks.filter((o) => ++o.age < 16);
      if (s.dash > 0 && s.abilities & 1 << 23) this.streaks.push({ x: s.x + 5, y: s.y + 7, age: 0 });
      // Bubbles from the snout.
      if (s.wet && this.time % 34 === 0) this.fx.add(3, (i) => ({ kind: 'bubble', x: s.x + 5 + s.face * 7, y: s.y + 3, vx: s.face * 0.2 + (Math.random() - 0.5) * 0.4, vy: -0.4, fall: -0.035, drag: 0.96, size: 1 + i * 0.5, life: Math.min(90, 12 + Math.max(0, s.y - this.level(s, s.x)) * 1.5), color: '#d8fff8' }));
    },

    // A line that lightning might take from one point to another.
    bolt(x0, y0, x1, y1, seed, wild = 5) {
      const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6));
      const path = new Path2D();
      const [nx, ny] = [-(y1 - y0), x1 - x0].map((v) => v / (Math.hypot(x1 - x0, y1 - y0) || 1));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const off = (K.hash(i, seed, 3) - 0.5) * wild * Math.sin(Math.PI * t) * 2;
        path.lineTo(x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off);
      }
      return path;
    },

    spark2(path, wide, alpha = 1) {
      const g = this.g;
      for (const [color, w] of [[`rgba(40,170,255,${0.22 * alpha})`, wide * 5], [`rgba(120,230,255,${0.6 * alpha})`, wide * 2.1], [`rgba(245,255,255,${alpha})`, wide * 0.8]]) {
        g.strokeStyle = color;
        g.lineWidth = w;
        g.stroke(path);
      }
    },

    // Curtains of static: threads of light between two coils. They reach for Kipinä, bulge when it leans on
    // them, and ring like a string when it dashes through.
    drawFields(s) {
      const g = this.g;
      const t = this.time;
      this.curtains.forEach((c, id) => {
        if (!this.sees(c.x, c.y, c.w, c.h, 30)) return;
        const [along, aside] = this.beside(c, s);
        const reach = s.dead ? 0 : Math.max(0, 1 - Math.max(0, Math.abs(aside) - c.thick / 2) / 46) * Math.max(0, 1 - Math.max(0, -along, along - c.long) / 30);
        const press = reach > 0.6 ? Math.min(1, s.press / 16) : 0;
        const side = Math.sign(aside) || 1;
        const since = c.ripple ? t - c.ripple.at : 999;
        const shock = since < 50 ? Math.exp(-since / 15) : 0;
        g.save();
        // From here on the curtain hangs from (0, 0) down to (0, long), whichever way it really runs.
        if (c.up) g.translate(c.x + c.w / 2, c.y);
        else { g.translate(c.x, c.y + c.h / 2); g.rotate(-Math.PI / 2); }
        g.globalCompositeOperation = 'lighter';
        const breath = 0.85 + 0.15 * Math.sin(t * 0.07 + id);
        const wide = c.thick / 2 + 12;
        const haze = g.createLinearGradient(-wide, 0, wide, 0);
        haze.addColorStop(0, 'rgba(30,140,255,0)');
        haze.addColorStop(0.5, `rgba(60,200,255,${(0.3 + 0.25 * shock + 0.12 * press) * breath})`);
        haze.addColorStop(1, 'rgba(30,140,255,0)');
        g.fillStyle = haze;
        g.fillRect(-wide, 0, wide * 2, c.long);
        g.lineJoin = g.lineCap = 'round';
        const STRANDS = 5;
        for (let i = 0; i < STRANDS; i++) {
          const home = ((i / (STRANDS - 1)) * 2 - 1) * (c.thick / 2 - 1.5);
          const path = new Path2D();
          for (let y = 0; y <= c.long; y += 4) {
            const ends = Math.min(1, Math.sin((Math.PI * y) / c.long) * 1.9 + 0.05);
            let off = home * ends + (Math.sin(y * 0.085 + t * (0.075 + i * 0.013) + i * 2.1) * 2.1 + Math.sin(y * 0.19 - t * 0.13 + i * 1.3) * 1.2) * ends;
            const near = Math.exp(-((y - along) ** 2) / 420);
            off += side * near * ends * (reach * 4 - press * 13);
            if (shock > 0.03) { const d = Math.abs(y - c.ripple.along); off += Math.sin(d * 0.22 - since * 0.75) * 8 * shock * ends * Math.exp(-((d - since * 2.4) ** 2) / 1600); }
            path.lineTo(off, y);
          }
          const flicker = 0.55 + 0.45 * Math.sin(t * 0.21 + i * 1.9 + id * 3);
          g.strokeStyle = `rgba(40,160,255,${0.2 + 0.1 * shock})`;
          g.lineWidth = 5;
          g.stroke(path);
          g.strokeStyle = `rgba(110,225,255,${0.35 + 0.4 * flicker})`;
          g.lineWidth = 1.5;
          g.stroke(path);
          if (i % 2 === 0) { g.strokeStyle = `rgba(240,255,255,${0.35 + 0.5 * flicker})`; g.lineWidth = 0.6; g.stroke(path); }
        }
        // Now and then a bolt goes all the way.
        const beat = Math.floor(t / 5);
        if (K.hash(beat, id, 9) > 0.62 || shock > 0.5) this.spark2(this.bolt((K.hash(beat, id) - 0.5) * c.thick * 0.5, 5, (K.hash(id, beat) - 0.5) * c.thick * 0.5, c.long - 5, beat + id * 31, 6), 0.9, 0.9);
        // Specks that climb.
        for (let i = 0; i < 5; i++) {
          const y = c.long - ((K.hash(i, id) * c.long + t * (0.35 + K.hash(id, i) * 0.4)) % c.long);
          g.fillStyle = `rgba(210,250,255,${0.75 * Math.sin((Math.PI * y) / c.long)})`;
          g.beginPath();
          g.arc(Math.sin(t * 0.05 + i * 2) * c.thick * 0.45, y, 0.8, 0, 7);
          g.fill();
        }
        // It smells a tail full of static: little fingers of light reach out for it.
        if (reach > 0.3 && !s.dash) {
          const quick = Math.floor(t / 3);
          for (let i = 0; i < 2 + Math.round(press * 3); i++) {
            if (K.hash(quick, i, id) > 0.35 + reach * 0.4 + press * 0.25) continue;
            const y = along + (K.hash(i, quick) - 0.5) * 16;
            this.spark2(this.bolt(side * c.thick * 0.2, Math.min(c.long - 6, Math.max(6, y + (K.hash(quick, i) - 0.5) * 18)), aside - side * 4, along + (K.hash(i, quick, 4) - 0.5) * 9, quick * 7 + i, 4), 0.55 + press * 0.3, reach);
          }
        }
        g.globalCompositeOperation = 'source-over';
        // The coils it runs between.
        const a = K.ATLAS.zapper;
        const k = 15 / a[3];
        K.sprite(g, this.art.images.sprites, 'zapper', 0, -1, k, 1, a[4] + a[2] / 2, a[5] + 4);
        K.sprite(g, this.art.images.sprites, 'zapper', 0, c.long + 1, k, 1, a[4] + a[2] / 2, a[5] + 4, { turn: Math.PI });
        this.glow(0, 11, 15, `rgba(120,225,255,${0.5 * breath})`);
        this.glow(0, c.long - 11, 15, `rgba(120,225,255,${0.5 * breath})`);
        g.restore();
        if (shock > 0.05) this.glow(c.x + c.w / 2, c.y + c.h / 2, 90, `rgba(120,230,255,${0.5 * shock})`);
      });
    },

    drawStreaks() {
      const g = this.g;
      const all = this.streaks;
      if (all.length < 2) return;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      for (const [color, wide] of [['60,120,255', 13], ['90,200,255', 7], ['240,252,255', 2.4]]) {
        for (let i = 1; i < all.length; i++) {
          const [a, b] = [all[i - 1], all[i]];
          if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 20) continue;
          const k = 1 - b.age / 16;
          g.strokeStyle = `rgba(${color},${0.7 * k})`;
          g.lineWidth = wide * k + 0.5;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
      }
      g.restore();
    },

    // ── Water ──────────────────────────────────────────────────────────────

    // How high the water stands at this place, or 0 if there is none. What is left behind the step has run
    // out through the sluice door.
    level(s, x) {
      const r = K.RECTS[BILGE];
      return x >= r.x && x < (s.water < SILL.top ? SILL.door : SILL.x) ? s.water : 0;
    },

    splashAt(x, y, big) {
      this.rings.push({ x, age: 0, big });
      this.fx.add(big ? 26 : 14, (i) => {
        const side = i % 2 ? 1 : -1;
        return { kind: 'dot', x: x + side * (2 + Math.random() * 6), y: y - 1, vx: side * (0.3 + Math.random() * 1.5), vy: -1.2 - Math.random() * (big ? 2.9 : 1.7), fall: 0.17, drag: 0.985, size: 1 + Math.random() * 1.7, life: 26 + Math.random() * 16, color: Math.random() < 0.5 ? '#eafffb' : '#7fe0d6' };
      });
      this.fx.puff(x, y, big ? 9 : 5, 18, '#e2fffa');
    },

    // The surface at a point: small waves, and the rings round everything that fell in.
    swell(x) {
      const t = this.time;
      let y = Math.sin(x * 0.05 + t * 0.05) * 1.3 + Math.sin(x * 0.13 - t * 0.07) * 0.8;
      for (const o of this.rings) {
        const d = Math.abs(x - o.x);
        y += Math.sin(d * 0.3 - o.age * 0.34) * (o.big ? 4.4 : 2.6) * (1 - o.age / 80) * Math.exp(-((d - o.age * 1.15) ** 2) / 500);
      }
      return y;
    },

    // The old float tank. It is pressed against the ceiling at first, goes down with the water, and corks up
    // its shaft until all of the water is gone. The bulb is in the pocket behind the top of it.
    drawTank(s) {
      const b = this.engine.bulb;
      const [x, y] = [b.col * 16 + 8, b.row * 16 + 16];
      const t = this.time;
      if (!(s.abilities & 262144) && this.sees(x - 60, y - 60, 120, 110)) {
        const beat = 0.7 + 0.3 * Math.sin(t * 0.06);
        this.glow(x, y - 9, 34 + 6 * beat, `rgba(255,220,130,${0.75 * beat})`);
        this.place('lastbulb', x, y - 1.5 + Math.sin(t * 0.05) * 0.8, { high: 17 });
      }
      const mid = TANK.x + TANK.wide / 2;
      const top = K.tankTop(s.water);
      if (!this.sees(TANK.x, top - 12, TANK.wide, TANK.tall + 12)) return;
      const sunk = top >= TANK.low - 0.5;
      const hit = this.clonked ? Math.max(0, 1 - (t - this.clonked) / 26) : 0;
      // Whoever swipes at it hears that it is hollow.
      if (s.strike && !hit && Math.abs(s.x + 5 - mid) < 44 && s.y + 7 > top - 14 && s.y < top + TANK.tall + 12) {
        this.clonked = t;
        this.fx.word(sunk ? 'CLUNK.' : 'BONNNG!', mid, Math.max(top, this.cam.y + 30) + 24, 18, '#fff3c4', '#8a3a1c');
        this.onClonk?.(sunk);
      }
      // The scrape marks it has left in its shaft say where it goes.
      const g = this.g;
      g.save();
      g.beginPath();
      g.rect(TANK.x - 6, TANK.high, TANK.wide + 12, TANK.low + TANK.tall - TANK.high + 2);
      g.clip();
      const free = sunk || top <= TANK.high + 0.5 ? 0.35 : 1;
      g.translate(mid, top + TANK.tall + 0.5 + Math.sin(t * 0.045) * 0.9 * (sunk ? 0 : free));
      g.rotate(Math.sin(t * 0.031) * 0.012 * (sunk ? 0 : free) + hit * Math.sin(t * 0.9) * 0.02);
      const a = K.ATLAS.tank0;
      this.place(sunk ? 'tank1' : 'tank0', 0, 0, { high: ((TANK.wide - 1) * a[3]) / a[2] });
      g.restore();
      // Bubbles where it scrapes along.
      if (s.water < K.LEVELS[K.count(s.valves)] - 0.5) this.fx.add(1, () => ({ kind: 'dot', x: mid + (Math.random() < 0.5 ? -23 : 23), y: top + 30 + Math.random() * 34, vx: 0, vy: -0.5 - Math.random() * 0.5, size: 0.8 + Math.random(), life: 24, color: '#d6fff7' }));
    },

    // Its light comes out of the pocket, so that anybody wonders what is up there.
    drawLastBulb(s) {
      // So do the wheels that are still shut, however deep the water is over them.
      this.engine.valves.forEach((m, i) => {
        const [vx, vy] = [m.col * 16 + 8, m.row * 16 + 2];
        if (s.valves & (1 << i) || s.water > vy + 20 || !this.sees(vx - 40, vy - 40, 80, 80)) return;
        this.glow(vx + 4, vy, 30 + 4 * Math.sin(this.time * 0.08 + i), 'rgba(255,120,84,.5)');
      });
      const b = this.engine.bulb;
      const [x, y] = [b.col * 16 + 8, b.row * 16 + 7];
      if (s.abilities & 262144 || !this.sees(x - 70, y - 60, 130, 110)) return;
      const beat = 0.75 + 0.25 * Math.sin(this.time * 0.06);
      this.glow(x, y, 44, `rgba(255,222,130,${0.55 * beat})`);
      this.glow(x, y - 2, 12, `rgba(255,250,215,${0.85 * beat})`);
      const g = this.g;
      g.beginPath();
      for (let k = 0; k < 8; k++) { const [r, a] = [k % 2 ? 1.5 : 7 + 4 * beat, k * Math.PI / 4 + 0.2]; g.lineTo(x + Math.cos(a) * r, y - 2 + Math.sin(a) * r); }
      g.closePath();
      g.fillStyle = `rgba(255,248,210,${0.35 + 0.4 * beat})`;
      g.fill();
    },

    // Drawn twice: the depth of it behind everything that swims, and a thin veil, the light and the surface
    // in front, so that whatever is under the surface looks it and can still be seen well.
    drawWater(s, front) {
      const r = K.RECTS[BILGE];
      if (!this.sees(r.x, r.y, r.w, r.h, 0)) return;
      const g = this.g;
      const t = this.time;
      const floor = r.y + r.h;
      const seen = [this.cam.x - 6, this.cam.x + K.VIEW_W + 6];
      const bodies = [[r.x, s.water < SILL.top ? SILL.door : SILL.x, s.water]];
      g.save();
      g.clip(this.basin);
      for (const [from, to, y] of bodies) {
        const [left, right] = [Math.max(from, seen[0]), Math.min(to, seen[1])];
        if (right <= left || y > this.cam.y + K.VIEW_H + 10) continue;
        const top = new Path2D();
        for (let x = left; x <= right + 4; x += 4) top.lineTo(x, y + this.swell(x));
        const body = new Path2D(top);
        body.lineTo(right + 4, floor);
        body.lineTo(left, floor);
        body.closePath();
        const deep = g.createLinearGradient(0, y, 0, y + 120);
        for (const [at, color] of front ? [[0, 'rgba(96,226,214,.1)'], [1, 'rgba(24,96,128,.26)']] : [[0, 'rgba(96,226,214,.34)'], [0.25, 'rgba(34,142,152,.48)'], [1, 'rgba(8,44,74,.72)']]) deep.addColorStop(at, color);
        g.fillStyle = deep;
        g.fill(body);
        if (!front) continue;
        // Light comes down through it in slow, slanted bars.
        g.save();
        g.clip(body);
        g.globalCompositeOperation = 'lighter';
        for (let i = Math.floor(left / 46) - 1; i * 46 < right + 40; i++) {
          const x = i * 46 + Math.sin(t * 0.012 + i * 1.7) * 14;
          const w = 9 + 7 * Math.sin(t * 0.02 + i * 2.3);
          const beam = g.createLinearGradient(0, y, 0, y + 84);
          beam.addColorStop(0, `rgba(170,255,240,${0.13 + 0.05 * Math.sin(t * 0.03 + i)})`);
          beam.addColorStop(1, 'rgba(120,240,230,0)');
          g.fillStyle = beam;
          g.beginPath();
          g.moveTo(x, y - 4);
          g.lineTo(x + w, y - 4);
          g.lineTo(x + w - 26, y + 84);
          g.lineTo(x - 34, y + 84);
          g.fill();
        }
        g.restore();
        // Bubbles rise from the bottom.
        g.strokeStyle = 'rgba(214,255,247,.75)';
        g.lineWidth = 0.7;
        for (let i = 0; i < 16; i++) {
          const x = left + K.hash(i, 5) * (right - left) + Math.sin(t * 0.04 + i) * 3;
          const down = Math.min(floor, y + 150) - y;
          const up = (K.hash(i, 6) * down + t * (0.25 + K.hash(i, 7) * 0.4)) % down;
          const by = y + down - up;
          if (by < y + 4) continue;
          g.beginPath();
          g.arc(x, by, 0.7 + K.hash(i, 8) * 1.7, 0, 7);
          g.stroke();
        }
        // The surface: a pale band, a line of ink under a line of light, and glints that wander.
        g.lineJoin = g.lineCap = 'round';
        for (const [color, wide, lift] of [['rgba(200,255,245,.3)', 7, 3.5], ['rgba(10,20,34,.5)', 3.4, 0.7], ['#effffb', 1.7, 0]]) {
          g.save();
          g.translate(0, lift);
          g.strokeStyle = color;
          g.lineWidth = wide;
          g.stroke(top);
          g.restore();
        }
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 1.1;
        for (let i = Math.floor(left / 60); i * 60 < right; i++) {
          const x = i * 60 + ((t * 0.18 + K.hash(i, 3) * 60) % 60);
          const w = 6 + 5 * Math.sin(t * 0.05 + i);
          if (w < 3) continue;
          g.beginPath();
          g.moveTo(x, y + this.swell(x) + 3.2);
          g.lineTo(x + w, y + this.swell(x + w) + 3.2);
          g.stroke();
        }
      }
      g.restore();
    },

    // ── No weight ──────────────────────────────────────────────────────────

    // A shimmering veil hangs in the doorways of the places where nothing falls.
    drawVeils(s) {
      const g = this.g;
      const t = this.time;
      this.veils.forEach((v, id) => {
        if (!this.sees(v.x, v.y, v.up ? 0 : v.long, v.up ? v.long : 0, 50)) return;
        const since = t - v.at;
        const shock = since < 70 ? Math.exp(-since / 22) : 0;
        g.save();
        if (v.up) { g.translate(v.x, v.y); g.scale(v.way, 1); } else { g.translate(v.x, v.y); g.rotate(-Math.PI / 2); g.scale(-v.way, 1); }
        // Now +x leads into the place without weight and y runs along the doorway.
        g.globalCompositeOperation = 'lighter';
        const light = g.createLinearGradient(-8, 0, 40, 0);
        light.addColorStop(0, 'rgba(150,160,255,0)');
        light.addColorStop(0.17, `rgba(190,190,255,${0.42 + 0.35 * shock})`);
        light.addColorStop(1, 'rgba(150,160,255,0)');
        g.fillStyle = light;
        g.fillRect(-8, 0, 48, v.long);
        g.lineJoin = g.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const path = new Path2D();
          for (let y = 0; y <= v.long; y += 4) {
            let off = i * 5 + Math.sin(y * 0.07 + t * 0.04 + i * 1.4 + id) * 2.6;
            if (shock > 0.02) { const d = Math.abs(y - (v.along || 0)); off += Math.sin(d * 0.2 - since * 0.4) * 9 * shock; }
            path.lineTo(off, y);
          }
          g.strokeStyle = `rgba(214,210,255,${(0.75 - i * 0.17) * (0.8 + 0.2 * Math.sin(t * 0.06 + i))})`;
          g.lineWidth = i ? 0.9 : 1.8;
          g.stroke(path);
        }
        // Dust falls in front of it and forgets how, behind it.
        for (let i = 0; i < 9; i++) {
          const p = (K.hash(i, id) + t * (0.0011 + K.hash(id, i) * 0.0012)) % 1;
          const y = (K.hash(i, 4, id) * v.long + Math.sin(t * 0.02 + i * 2) * 7 + v.long) % v.long;
          g.fillStyle = `rgba(236,232,255,${0.8 * Math.sin(Math.PI * p)})`;
          g.beginPath();
          g.arc(2 + p * 44, y, 0.7 + K.hash(i, 9), 0, 7);
          g.fill();
        }
        g.restore();
        // What it means, in a sign: a weight that is not one.
        const [sx, sy] = v.up ? [v.x - v.way * 17, v.y - 8] : [v.x + v.long / 2, v.y - v.way * 17];
        if (v.up && s.room !== v.room) this.text('NO GRAVITY', sx, sy, 7.5, '#dcd8ff');
      });
    },
  });
}

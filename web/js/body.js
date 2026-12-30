// What a body shows. Kipinä's own: how it feels is in its eyes, its ears and the way it walks. A machine's:
// every hit leaves something loose, until it is one swipe away from breaking.
'use strict';

// How badly off Kipinä is: 0 well, 1 knocked about, 2 low, 3 on the last bulb.
K.plight = (s) => (s.hp <= 1 ? 3 : s.hp / s.maxHp <= 0.34 ? 2 : s.hp / s.maxHp <= 0.5 ? 1 : 0);

{
  const VISOR = '#141d2d';
  // The middle and the rim of an eye, how wide it is open, and how often it fails.
  const EYES = [['#ffedb0', '#ffb02e', 1, 0], ['#ffdf94', '#ff9626', 0.74, 0], ['#ffb08c', '#ff4326', 0.44, 0.16], ['#ff9a80', '#ff2a18', 0.36, 0.34]];
  const STRING = 110;
  // Where plates come loose on a machine, as parts of its drawing. The alarm has only cables further down.
  const SPOTS = [[0.4, 0.42], [0.62, 0.56], [0.52, 0.3]];
  const HIGH = [[0.42, 0.34], [0.66, 0.42], [0.54, 0.22]];
  const SOFT = new Set([4, 12]); // moths have no plates, and nobody ever hits the Curfew

  Object.assign(K.Painter.prototype, {
    // ── Kipinä ─────────────────────────────────────────────────────────────

    // Eyes over the drawn ones, whenever they are not simply bright and open. `place` turns a point of the
    // drawing into one of the ship.
    drawGaze(s, name, place, turn, wide) {
      const eyes = K.GAZE[name];
      if (!eyes) return;
      const p = K.plight(s);
      const bare = K.BARE.has(name);
      const lids = s.dead || s.waking ? this.lids(s) : 1;
      if (!bare && !p && lids === 1) return;
      const [core, rim, open, fails] = EYES[p];
      const g = this.g;
      const k = K.HERO_SCALE;
      const beat = this.time >> 2;
      const on = lids > 0.02 && (s.dead || K.hash(beat, 5) > fails || K.hash(beat >> 3, 6) > 0.5);
      const blink = this.time % 190 < 6 ? 0.15 : 1;
      const lean = turn * s.face + (p > 1 ? 0.22 * s.face : 0);
      eyes.forEach(([ex, ey], i) => {
        const [x, y] = place(ex, ey);
        const [w, h] = i ? [2.7, 6.2] : [4.3, 7.4];
        if (!bare) {
          g.beginPath();
          g.ellipse(x, y, (w + 2.4) * k * wide, (h + 2.6) * k, turn * s.face, 0, 7);
          g.fillStyle = VISOR;
          g.fill();
        }
        if (!on) return;
        const tall = Math.max(0.12, open * lids * blink);
        for (const [color, more] of [[rim, 1.5], [core, 0]]) {
          g.beginPath();
          g.ellipse(x, y, (w + more) * k * wide * (p > 1 ? 1.16 : 1), (h * tall + more) * k, lean, 0, 7);
          g.fillStyle = color;
          g.fill();
        }
      });
      if (on && p > 1 && !s.dead) this.glow(...place(...eyes[0]), 7, 'rgba(255,60,40,.5)');
    },

    // Standing and walking, for somebody who has almost nothing left. It is only how it looks: Kipinä is as fast as ever.
    wearyPose(s) {
      if (K.plight(s) < 2 || !s.grounded) return null;
      if (Math.abs(s.vx) > 0.4) return Math.floor(this.stride / 15) % 2 ? 'limp1' : 'limp2';
      return this.idle % 150 > 96 ? 'weary2' : 'weary1';
    },

    stepBody(s) {
      const p = K.plight(s);
      const awake = !s.dead && !s.waking;
      if (this.hadHp !== undefined && s.hp !== this.hadHp && awake) this.string = { was: this.hadHp, now: s.hp, age: 0, down: s.hp < this.hadHp };
      this.hadHp = awake ? s.hp : undefined;
      if (this.string && ++this.string.age > STRING) this.string = null;
      if (this.string && !awake) this.string = null;
      if (p === 3 && awake) {
        const back = [s.x + 5 - s.face * 3, s.y + 2];
        if (this.time % 11 === 0) this.fx.smoke(back[0] + (Math.random() - 0.5) * 5, back[1], 1);
        if (this.time % 47 === 0 || this.time % 47 === 5) {
          this.fx.lines(s.x + 5 + (Math.random() - 0.5) * 8, s.y + 5, 2, ['#ffe9a8', '#ffb02e'], 2.4);
          this.fx.burst(s.x + 5, s.y + 5, 3, 1.5, ['#ffd257', '#ffffff'], 1.1, 0.1, 22);
        }
      }
      this.stepLoot(s);
      this.stepDamage(s);
    },

    // The string of bulbs over Kipinä's head, for a moment whenever a bulb breaks or lights up.
    drawString(s, px, py) {
      const o = this.string;
      if (!o) return;
      const g = this.g;
      const im = this.art.images.sprites;
      const n = s.maxHp;
      const k = Math.sqrt(this.small);
      const gap = 7.6 * k;
      const out = Math.min(1, o.age / 7) * Math.min(1, (STRING - o.age) / 16);
      const long = (n - 1) * gap;
      const cx = Math.min(Math.max(px, this.cam.x + long / 2 + 12), this.cam.x + K.VIEW_W - long / 2 - 12);
      const y = Math.max(py - 40 - 6 * k, this.cam.y + 14);
      const shake = o.down && o.age < 14 ? Math.sin(o.age * 2.3) * (14 - o.age) * 0.2 : 0;
      const cord = (i) => y + Math.sin((Math.PI * (i + 0.5)) / n) * 3.4 * k;
      g.save();
      g.globalAlpha = out;
      g.translate(shake, 0);
      g.lineCap = 'round';
      for (const [color, wide] of [[K.INK, 2.2], ['#7d8b70', 0.8]]) {
        g.beginPath();
        g.moveTo(cx - long / 2 - gap * 0.7, y - 1);
        for (let i = 0; i < n; i++) g.lineTo(cx - long / 2 + i * gap, cord(i));
        g.lineTo(cx + long / 2 + gap * 0.7, y - 1);
        g.strokeStyle = color;
        g.lineWidth = wide;
        g.stroke();
      }
      const a = K.ATLAS.bulb1;
      for (let i = 0; i < n; i++) {
        const x = cx - long / 2 + i * gap;
        const breaks = o.down && i >= o.now && i < o.was;
        const lights = !o.down && i >= o.was && i < o.now;
        const lit = breaks ? o.age < 9 || (o.age < 22 && o.age % 5 < 2) : lights ? o.age > 8 : i < s.hp;
        const swing = breaks ? Math.sin(o.age * 0.4) * 0.5 * Math.max(0, 1 - o.age / 70) : Math.sin(this.time * 0.06 + i) * 0.06;
        if (lit) this.glow(x, cord(i) + 6 * k, 10 * k, breaks ? 'rgba(255,240,210,.8)' : 'rgba(255,190,80,.5)');
        const size = 0.084 * k * (lights && o.age > 8 ? 1 + 0.5 * Math.max(0, 1 - (o.age - 8) / 12) : 1);
        K.sprite(g, im, lit ? 'bulb1' : 'bulb0', x, cord(i) - 1, size, 1, a[4] + a[2] / 2, a[5] + 4, { turn: swing });
        if (breaks && o.age === 9 && o.told !== this.time) { o.told = this.time; this.fx.shards(x, cord(i) + 6, 5, ['#ffe9a8', '#ffffff', '#8a97a5'], 1.7); this.fx.lines(x, cord(i) + 6, 6, ['#ffffff', '#ffd257'], 3); }
      }
      g.restore();
    },

    // ── Machines ───────────────────────────────────────────────────────────

    // How much a machine has been through: 0 nothing, 1 hit, 2 more than half gone, 3 one swipe from the end.
    wear(f) {
      if (SOFT.has(f.kind) || f.hp >= f.most || f.state === 8 || f.state === 11) return 0;
      if (f.kind === 3 || f.kind === 6) return f.hp <= f.most / 5 ? 3 : f.hp <= f.most / 2 ? 2 : f.hp <= f.most * 0.8 ? 1 : 0;
      return f.hp <= 1 ? 3 : f.hp <= f.most / 2 ? 2 : 1;
    },

    // Glowing cracks and hanging plates, on the drawing itself, so they move and turn with it.
    drawWear(f, name, x, y, scale, ax, ay, o) {
      const much = this.wear(f);
      if (!much) return;
      const g = this.g;
      const [, , w, h, ox, oy] = K.ATLAS[name];
      const big = 1 / scale;
      g.save();
      g.translate(x, y);
      if (o.turn) g.rotate(o.turn * f.face);
      g.scale(scale * f.face * (o.wide || 1), scale * (o.tall || 1));
      g.translate(ox - ax, oy - ay);
      const spots = f.kind === 1 ? HIGH : SPOTS;
      const heat = 0.55 + 0.45 * Math.sin(this.time * 0.17 + f.id);
      const unit = Math.min(w, h * 1.5) / 100;
      g.lineCap = g.lineJoin = 'round';
      for (let i = 0; i < much; i++) {
        const [u, v] = spots[(i + f.id) % 3];
        const crack = new Path2D();
        // Out from one point, like glass.
        for (let arm = 0; arm < 3; arm++) {
          let [cx, cy] = [u * w, v * h];
          const way = arm * 2.1 + K.hash(f.id, i) * 6;
          crack.moveTo(cx, cy);
          for (let k = 0; k < (arm ? 2 : 3); k++) { const a = way + (K.hash(k, arm, f.id) - 0.5) * 1.7; cx += Math.cos(a) * 7.5 * unit; cy += Math.sin(a) * 6 * unit; crack.lineTo(cx, cy); }
        }
        for (const [color, line] of [[K.INK, 1.25], [`rgba(255,${120 + 80 * heat},60,${0.5 + 0.5 * heat})`, 0.5]]) { g.strokeStyle = color; g.lineWidth = line * big; g.stroke(crack); }
      }
      // A plate that hangs by one rivet, and swings.
      const a = K.ATLAS.plate;
      const plates = Math.min(2, much);
      for (let i = 0; i < plates; i++) {
        const [u, v] = spots[(i + 1 + f.id) % 3];
        const size = (much > 1 ? 0.2 : 0.17) * unit;
        g.save();
        g.translate(u * w + (i ? -9 : 9) * unit, v * h + 3 * unit);
        g.rotate(0.9 + Math.sin(this.time * 0.14 + f.id * 2 + i * 2) * 0.28 + Math.abs(f.vx) * 0.12);
        g.scale(size, size);
        g.drawImage(this.art.images.sprites, a[0], a[1], a[2], a[3], -a[2] * 0.12, -a[3] * 0.12, a[2], a[3]);
        g.restore();
      }
      g.restore();
      // Its eye fails now and then when there is hardly anything left of it.
      const beat = (this.time + f.id * 31) >> 2;
      f.dim = much === 3 && K.hash(beat, f.id) < 0.42 ? 0 : 1;
      if (!f.dim) K.sprite(g, this.unlit ||= new K.Shine(this.art.images.glow, K.SHINES, '#241c26'), name, x, y, scale, f.face, ax, ay, o);
    },

    // Smoke and sparks from what is broken.
    stepDamage(s) {
      for (const f of s.foes) {
        if (f.hp <= 0) continue;
        const much = this.wear(f);
        if (!much) continue;
        const kind = K.FOES[f.kind];
        const [x, y] = [f.x + kind.w / 2, f.y + kind.h * 0.3];
        if (!this.sees(x, y)) continue;
        const big = f.kind === 3 || f.kind === 6;
        const t = this.time + f.id * 17;
        const wet = f.kind === 11;
        if (much > 1 && t % (much === 3 ? 8 : 20) === 0 && !wet) this.fx.smoke(x + (Math.random() - 0.5) * kind.w * 0.5, y, big ? 2 : 1, much === 3 ? '#6f6a76' : '#8f8a94');
        if (t % (much === 3 ? 26 : much === 2 ? 58 : 104) === 0) {
          const at = x + (Math.random() - 0.5) * kind.w * 0.7;
          this.fx.lines(at, y + 3, 2 + much, ['#fff3c4', '#ffb02e'], 2.6);
          this.fx.burst(at, y + 3, 2 + much, 1.4, ['#ffd257', '#ff8a3a'], 1.1, 0.12, 20);
        }
      }
    },

    // ── What is left behind ────────────────────────────────────────────────

    // Nuts fly out of a broken machine and roll after Kipinä. One that has nothing left gives only dust.
    pay(x, y, nuts) {
      if (!nuts) { this.fx.puff(x, y, 9, 16, '#a59a8a'); return; }
      this.loot ||= [];
      const n = Math.min(nuts, 15);
      for (let i = 0; i < n; i++) this.loot.push({ x, y, vx: (Math.random() - 0.5) * 3.4, vy: -2.2 - Math.random() * 2.2, age: -i, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 0.5 });
    },

    stepLoot(s) {
      if (!this.loot?.length) return;
      const to = [s.x + 5, s.y + 7];
      const solid = (x, y) => { const t = this.engine.tile(Math.floor(x / 16), Math.floor(y / 16)); return t === K.TILE.HULL || t === K.TILE.SLICK || t === K.TILE.LEDGE; };
      this.loot = this.loot.filter((o) => {
        if (++o.age < 0) return true;
        o.turn += o.spin;
        if (o.age < 30) {
          o.vy += 0.22;
          if (solid(o.x, o.y + o.vy + 2) && o.vy > 0) { o.vy *= -0.45; o.vx *= 0.7; } else o.y += o.vy;
          if (!solid(o.x + o.vx, o.y)) o.x += o.vx; else o.vx *= -0.5;
          return true;
        }
        const far = Math.hypot(to[0] - o.x, to[1] - o.y);
        const fast = Math.min(far, 1.5 + (o.age - 30) * 0.42);
        o.x += ((to[0] - o.x) / (far || 1)) * fast;
        o.y += ((to[1] - o.y) / (far || 1)) * fast;
        if (far > 9 && o.age < 150) return true;
        this.onNut?.();
        this.nutPop = this.time + 8;
        this.fx.add(1, () => ({ kind: 'ring', x: o.x, y: o.y, vx: 0, vy: 0, size: 6, life: 8, color: '#ffe08a' }));
        return false;
      });
    },

    drawLoot() {
      for (const o of this.loot || []) if (o.age >= 0) this.place('nut', o.x, o.y, { high: 5.6, mid: true, turn: o.turn });
    },

    // Purses that somebody hid, and never came back for.
    drawPurses(s) {
      this.engine.purses.forEach((m, i) => {
        if (s.purses & (1 << i)) return;
        const [x, y] = [m.col * 16 + 8, m.row * 16 + 16.5];
        if (!this.sees(x, y)) return;
        this.place('purse', x, y, { high: 13 });
        // Brass catches whatever light there is.
        const t = (this.time + i * 41) % 170;
        if (t < 22) this.above(() => this.glint(x + 1, y - 10, 5 * Math.sin((t / 22) * Math.PI)));
      });
    },
  });
}

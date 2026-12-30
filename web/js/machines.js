// Machines that are more than one drawing: the warden on its rail in the sleeping corridor, the shock of the
// eel, the charging stations that unfold into stops of the tube post, and the blue eyes after the letter.
'use strict';

{
  const near = (a, b, d) => Math.abs(a - b) < d;
  // The rail as in engine/curfew.blood, but where it hangs: right under the ceiling.
  const RAIL = [[2440, 1576], [2816, 1576], [2816, 1496], [2464, 1496], [2464, 1416], [2836, 1416]];
  const UNDER = 22;
  K.RAIL = RAIL;
  const CURFEW = 12;
  const EEL = 11;
  const CALM = 11; // the state of a machine without orders
  const STOP = { scale: 0.173, feet: 323, mid: { stop0: 110.5, stop1: 108.5, stop2: 91.5 } };
  const TRIP = { up: 44, down: 34 };

  // The same drawing with everything that glows red in blue instead.
  K.Calm = class extends K.Tint {
    constructor(sheet) { super(sheet, ''); }
    paint(g, w, h) {
      const all = g.getImageData(0, 0, w, h);
      const d = all.data;
      // Red light, but not copper and rust.
      const red = new Uint8Array(w * h);
      for (let i = 0; i < red.length; i++) {
        const [r, green, b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
        red[i] = r > 130 && green < r * 0.46 && b < r * 0.46 && Math.abs(green - b) < r * 0.2 ? 1 : 0;
      }
      // The pale middle of a light has red on both sides of it.
      const between = (at) => {
        const x = at % w;
        const y = (at - x) / w;
        let [left, right, up, down] = [0, 0, 0, 0];
        for (let k = 1; k < 34; k++) {
          if (x >= k) left |= red[at - k];
          if (x + k < w) right |= red[at + k];
          if (y >= k) up |= red[at - k * w];
          if (y + k < h) down |= red[at + k * w];
        }
        return (left && right) || (up && down);
      };
      for (let i = 0; i < d.length; i += 4) {
        const [r, green, b] = [d[i], d[i + 1], d[i + 2]];
        if (red[i / 4] || (r > 170 && green < r * 0.86 && near(green, b, 56) && between(i / 4))) { d[i] = green * 0.7; d[i + 1] = Math.min(255, r * 0.62 + green * 0.35); d[i + 2] = Math.min(255, r * 1.06); }
      }
      g.putImageData(all, 0, 0);
    }
  };

  Object.assign(K.Painter.prototype, {
    // ── The sleeping corridor ──────────────────────────────────────────────

    drawRail() {
      const g = this.g;
      if (!this.sees(2430, 1380, 430, 200)) return;
      const line = new Path2D();
      RAIL.forEach(([x, y], i) => line.lineTo(i === 0 ? x - 40 : i === RAIL.length - 1 ? x + 24 : x, y - UNDER));
      g.lineJoin = 'round';
      g.lineCap = 'butt';
      for (const [color, wide] of [[K.INK, 5.6], ['#8c97a1', 3.6], ['#59646e', 1.6]]) { g.strokeStyle = color; g.lineWidth = wide; g.stroke(line); }
      // Every few steps a bracket holds it up.
      for (const [from, to, y] of [[2410, 2810, 1576], [2476, 2800, 1496], [2476, 2850, 1416]]) {
        for (let x = from; x < to; x += 52) { g.fillStyle = K.INK; g.fillRect(x - 3, y - UNDER - 4.4, 6, 4.6); g.fillStyle = '#b0843e'; g.fillRect(x - 2, y - UNDER - 4, 4, 3); }
      }
    },

    // What it took away from Tuuli, behind the wire of an old locker.
    drawLocker(s) {
      const m = this.engine.locker;
      const x = m.col * 16 + 8;
      const y = m.row * 16 + 16.5;
      if (!this.sees(x, y - 40, 0, 40)) return;
      const g = this.g;
      const open = s.abilities & K.GOT.CONFISCATED;
      const box = (l, t, w, h, r, fill, line = 1.8) => { g.beginPath(); g.roundRect(x + l, y + t, w, h, r); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = K.INK; g.lineWidth = line; g.stroke(); } };
      if (!open) this.glow(x, y - 22, 40, `rgba(255,205,110,${0.42 + 0.06 * Math.sin(this.time * 0.05)})`);
      box(-11, -37, 22, 35, 2, '#4a5a68');
      box(-8.5, -34.5, 17, 27, 1, '#141a28', 1);
      for (const l of [-9, 5]) box(l, -2.6, 4, 2.6, 0.6, '#2c3642', 1);
      if (open) {
        // The door hangs open, with nothing behind it but a night cap.
        g.beginPath();
        g.moveTo(x + 11, y - 37); g.lineTo(x + 19, y - 33.5); g.lineTo(x + 19, y - 3.5); g.lineTo(x + 11, y - 2);
        g.closePath();
        g.fillStyle = '#5d7080'; g.fill(); g.strokeStyle = K.INK; g.lineWidth = 1.6; g.stroke();
        return;
      }
      this.place('lastbulb', x, y - 21 + Math.sin(this.time * 0.04) * 0.6, { high: 15, mid: true });
      g.strokeStyle = 'rgba(150,170,186,.75)';
      g.lineWidth = 0.7;
      g.beginPath();
      for (let i = -34; i < 34; i += 5) {
        for (const way of [-1, 1]) {
          const a = Math.max(-8.5, i); const b = Math.min(8.5, i + 27);
          if (a >= b) continue;
          g.moveTo(x + a * way, y - 34.5 + (a - i)); g.lineTo(x + b * way, y - 34.5 + (b - i));
        }
      }
      g.stroke();
      box(8, -20, 2.4, 5, 0.8, '#c9a24c', 1);
    },

    // How far the lamp of the warden shines.
    sight(f) { return f.state === 8 ? 0 : f.state === 1 || f.state === 2 ? 230 : f.state === 3 ? 60 : 170; },

    // After ten the corridor is dark, but for whatever shines in it. The dark is painted small, holes are
    // wiped into it, and it is laid over the picture: that costs one small canvas and is soft at the edges.
    night(x, y, s) {
      const want = s.room !== 20 || s.done ? 0 : s.abilities & K.GOT.CONFISCATED ? 0.6 : 1;
      this.deep = want + ((this.deep || 0) - want) * 0.95 ** Math.max(0, Math.min(200, this.time - (this.nightAt || 0)));
      this.nightAt = this.time;
      if (this.deep < 0.02) return;
      const half = 0.5;
      if (!this.shades) { this.shades = document.createElement('canvas'); this.shades.width = 440 * half; this.shades.height = 270 * half; }
      const h = this.shades.getContext('2d');
      const [left, top] = [this.cam.x - 20, this.cam.y - 20];
      h.setTransform(1, 0, 0, 1, 0, 0);
      h.globalCompositeOperation = 'copy';
      h.fillStyle = `rgba(4,5,17,${0.86 * this.deep})`;
      h.fillRect(0, 0, this.shades.width, this.shades.height);
      h.globalCompositeOperation = 'destination-out';
      h.setTransform(half, 0, 0, half, -left * half, -top * half);
      const hole = (hx, hy, size, much) => {
        const o = h.createRadialGradient(hx, hy, 0, hx, hy, size);
        o.addColorStop(0, `rgba(0,0,0,${much})`);
        o.addColorStop(0.45, `rgba(0,0,0,${much * 0.72})`);
        o.addColorStop(1, 'rgba(0,0,0,0)');
        h.fillStyle = o;
        h.fillRect(hx - size, hy - size, size * 2, size * 2);
      };
      const shine = this.spark(s);
      hole(x, y, 34 + 84 * shine, 0.55 + 0.45 * Math.min(1, shine * 1.6));
      for (const f of s.foes) {
        if (f.kind === 4 && f.state !== 4) hole(f.x + 13, f.y + 8, 32, 0.42);
        if (f.kind !== CURFEW || f.state === 8) continue;
        const [fx, fy] = [f.x + 12, f.y + 21];
        const far = this.sight(f);
        const ex = fx + 7.5 * f.face;
        hole(fx, fy - 6, 34, 0.9);
        const o = h.createLinearGradient(ex, 0, ex + far * f.face, 0);
        o.addColorStop(0, 'rgba(0,0,0,.95)');
        o.addColorStop(0.6, 'rgba(0,0,0,.6)');
        o.addColorStop(1, 'rgba(0,0,0,0)');
        h.fillStyle = o;
        // Not through the floor.
        const low = fy + 25;
        h.beginPath();
        h.moveTo(ex, fy - 11);
        h.lineTo(ex + far * f.face, fy - 8 - far * 0.12);
        h.lineTo(ex + far * f.face, low);
        h.lineTo(ex + 100 * f.face, low);
        h.lineTo(ex, fy - 5);
        h.fill();
      }
      const m = this.engine.locker;
      if (!(s.abilities & K.GOT.CONFISCATED)) hole(m.col * 16 + 8, m.row * 16 - 6, 46, 0.85);
      this.g.drawImage(this.shades, left, top, 440, 270);
    },

    // The beam of its eye, along the floor it is on. It is asleep in the end, and snores.
    drawBeam(f, x, y) {
      const g = this.g;
      const [ex, ey] = [x + 7.5 * f.face, y - 8];
      if (f.state === 8) {
        g.fillStyle = '#dfe6ff';
        g.strokeStyle = K.INK;
        g.textAlign = 'center';
        for (let i = 0; i < 3; i++) {
          const t = ((this.time + i * 50) % 150) / 150;
          g.globalAlpha = Math.sin(t * Math.PI);
          g.font = `${5 + t * 7}px Bangers, Impact, sans-serif`;
          g.lineWidth = 2;
          const at = [ex + 6 + Math.sin(t * 6 + i) * 4 + t * 10, ey - 4 - t * 12];
          g.strokeText('z', ...at);
          g.fillText('z', ...at);
        }
        g.globalAlpha = 1;
        return;
      }
      const hunts = f.state === 1 || f.state === 2;
      const off = f.state === 3;
      const color = hunts ? '255,70,50' : '255,214,120';
      const far = this.sight(f);
      const light = g.createLinearGradient(ex, 0, ex + far * f.face, 0);
      light.addColorStop(0, `rgba(${color},${hunts ? 0.5 : 0.34})`);
      light.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = light;
      g.beginPath();
      g.moveTo(ex, ey - 2);
      g.lineTo(ex + far * f.face, ey - far * 0.12);
      g.lineTo(ex + far * f.face, y + 25);
      g.lineTo(ex + Math.min(far, 100) * f.face, y + (far < 100 ? 12 : 25));
      g.lineTo(ex, ey + 2);
      g.fill();
      this.glow(ex, ey, hunts ? 26 : 15, `rgba(${color},.6)`);
      if (f.state === 2 && this.time % 3 === 0) this.fx.burst(x, y - UNDER, 2, 1.6, ['#ffd257', '#fff3c4'], 1.1, 0.06, 16);
    },

    // ── The eel ────────────────────────────────────────────────────────────

    // How far its shock will reach shows for as long as it crackles, so that nobody has to guess.
    drawCrackle(f, x, y) {
      const g = this.g;
      const far = this.zapFar || 50;
      const arc = (a, from, to, seed, wide) => {
        for (const [color, w] of [['rgba(70,170,255,.5)', wide * 2.6], ['#eaffff', wide]]) {
          g.beginPath();
          for (let k = 0; k <= 6; k++) {
            const r = from + ((to - from) * k) / 6;
            const off = k && k < 6 ? (K.hash(k, seed) - 0.5) * 11 : 0;
            g.lineTo(x + Math.cos(a) * r - Math.sin(a) * off, y + Math.sin(a) * r + Math.cos(a) * off);
          }
          g.strokeStyle = color;
          g.lineWidth = w;
          g.stroke();
        }
      };
      g.lineCap = 'round';
      if (f.state === 1) {
        const k = Math.min(1, f.clock / 46);
        g.setLineDash([5, 6]);
        g.lineDashOffset = -this.time * (0.4 + k);
        g.strokeStyle = `rgba(160,230,255,${0.3 + 0.5 * k})`;
        g.lineWidth = 1.3;
        g.beginPath();
        g.arc(x, y, far, 0, 7);
        g.stroke();
        g.setLineDash([]);
        this.glow(x, y, 18 + far * 0.6 * k, `rgba(120,210,255,${0.25 + 0.35 * k})`);
        const seed = this.time >> 2;
        for (let i = 0; i < 2 + 4 * k; i++) if (K.hash(i, seed) > 0.35) arc(K.hash(i, seed, 1) * 6.3, 9, 15 + 14 * k, seed * 9 + i, 0.8);
      } else if (f.state === 5) {
        const k = Math.min(1, f.clock / 4);
        const fade = 1 - Math.max(0, f.clock - 6) / 9;
        this.glow(x, y, far * k + 4, `rgba(150,225,255,${0.75 * fade})`);
        g.globalAlpha = Math.max(0, fade);
        for (let i = 0; i < 11; i++) arc((i / 11) * Math.PI * 2 + K.hash(i, f.id), 6, far * k, (this.time >> 1) * 13 + i, 1.5);
        g.strokeStyle = '#eaffff';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, far * k, 0, 7);
        g.stroke();
        g.globalAlpha = 1;
      }
    },

    // ── After the letter ───────────────────────────────────────────────────

    // The order is off, but a machine only hears of it when somebody comes by: it blinks, and its eyes turn blue.
    calmEyes(f, name, x, y, scale, ax, ay, o) {
      const k = this.eyes?.get(f.id) || 0;
      const blue = k < 0.5 ? (k && Math.sin(k * 60) > 0.2 ? 0.6 : 0) : 1;
      if (blue) K.sprite(this.g, this.calm ||= new K.Calm(this.art.images.sprites), name, x, y, scale, f.face, ax, ay, { ...o, alpha: blue });
    },

    // It has met somebody, from now on it knows.
    hears(id) { this.eyes ||= new Map(); if (!this.eyes.has(id)) this.eyes.set(id, 0.01); },

    stepEyes(s) {
      for (const [id, k] of this.eyes || []) {
        if (k >= 1) continue;
        this.eyes.set(id, Math.min(1, k + 1 / 60));
        const f = k < 0.5 && k + 1 / 60 >= 0.5 && s.foes.find((o) => o.id === id);
        if (f) { this.fx.ring(f.x + K.FOES[f.kind].w / 2, f.y + 2, 22, '#8ad4ff', 20); this.onCalm?.(); }
      }
    },

    // ── Stations of the tube post ──────────────────────────────────────────

    // Where the pipe goes into the ceiling.
    pipeTop(p) {
      let row = p.row - 3;
      while (row > 0 && !this.engine.tile(p.col, row)) row--;
      return Math.max((row + 1) * 16, (p.row - 13) * 16);
    },

    // To which side a word fits into the picture.
    inward(x) { return x > this.cam.x + K.VIEW_W - 90 ? -1 : 1; },

    stepStations(s) {
      const { stations } = this.engine;
      const wants = (i) => (s.bright && s.stops & (1 << i) ? 1 : 0);
      // What had unfolded before this game went on is there from the start.
      this.stops ||= stations.map((_, i) => wants(i));
      stations.forEach((p, i) => {
        const [x, y] = [p.col * 16 + 8, p.row * 16 + 17];
        const was = this.stops[i];
        if (!wants(i)) { this.stops[i] = 0; return; }
        // It waits until somebody is there to see it.
        if (was >= 1 || !this.sees(x, y - 30, 0, 30, -20)) return;
        const k = this.stops[i] = Math.min(1, was + 1 / 84);
        const past = (at) => was < at && k >= at;
        const side = this.inward(x);
        if (past(0.01)) this.onStop?.('creak');
        if (past(0.3)) { this.onStop?.('shutter'); this.fx.puff(x, y - 24, 9, 16, '#f1ece0'); this.fx.word('KLIK-KLAK!', x + 26 * side, y - 50, 13); }
        if (past(0.62)) { this.onStop?.('gate'); this.onStop?.('tube'); this.fx.puff(x, y - 34, 10, 14, '#f1ece0'); this.fx.word('SHOOP!', x + 30 * side, y - 70, 18, '#eafffb', '#1f8a86'); this.fx.bump(3); }
      });
      if (this.trip) {
        const t = this.trip;
        t.left--;
        const { x, y } = t;
        if (t.up && t.left === TRIP.up - 14) this.fx.puff(x, y - 18, 8, 14, '#f1ece0');
        if (!t.up && t.left === 6) { this.fx.puff(x, y - 14, 10, 18, '#f1ece0'); this.fx.word('POP!', x + 26 * this.inward(x), y - 36, 20, '#fdfaf0', '#d8322e'); this.fx.bump(3); }
        if (t.left <= 0) this.trip = null;
      }
    },

    // Into the hatch, or out of one. Answers how many frames that takes.
    travel(p, up) {
      const [x, y] = [p.col * 16 + 8, p.row * 16 + 17];
      this.trip = { up, x, y, left: up ? TRIP.up : TRIP.down };
      return this.trip.left;
    },

    drawStop(p, i, s, x, y) {
      const g = this.g;
      const k = this.stops[i];
      const { sprites } = this.art.images;
      const trip = this.trip && near(this.trip.x, x, 2) && near(this.trip.y, y, 2) ? this.trip : null;
      const shut = trip && (trip.up ? trip.left < TRIP.up - 8 : trip.left > 6);
      const name = k < 0.62 ? 'stop0' : shut ? 'stop2' : 'stop1';
      const jolt = k < 1 ? Math.sin(this.time * 2.1) * 0.7 : trip ? Math.sin(this.time * 1.7) * 0.5 : 0;
      const top = this.pipeTop(p);
      if (k >= 0.62) {
        // The pipe goes up into the ceiling, piece by piece.
        const end = y - 50 - (y - 50 - top) * Math.min(1, (k - 0.62) / 0.3);
        const glass = g.createLinearGradient(x - 4, 0, x + 4, 0);
        for (const [at, c] of [[0, 'rgba(150,200,220,.75)'], [0.3, 'rgba(235,250,255,.8)'], [0.5, 'rgba(120,170,195,.55)'], [1, 'rgba(90,130,155,.75)']]) glass.addColorStop(at, c);
        g.fillStyle = glass;
        g.fillRect(x - 4, end, 8, y - 50 - end);
        g.fillStyle = K.INK;
        g.fillRect(x - 5, end, 1.2, y - 50 - end);
        g.fillRect(x + 3.8, end, 1.2, y - 50 - end);
        if (trip) {
          const t = trip.up ? Math.max(0, (TRIP.up - 12 - trip.left) / (TRIP.up - 12)) ** 2 : 1 - Math.min(1, (TRIP.down - trip.left) / (TRIP.down - 8)) ** 0.7;
          const at = y - 34 + (top - 20 - (y - 34)) * t;
          if (at > end - 14 && at < y - 44) {
            g.save();
            g.beginPath();
            g.rect(x - 4, end, 8, y - 50 - end);
            g.clip();
            this.place('capsule', x, at, { high: 9, mid: true, turn: -Math.PI / 2 });
            g.restore();
          }
          this.glow(x, Math.max(end, Math.min(y - 40, at)), 26, 'rgba(255,215,130,.6)');
        }
        for (let ring = y - 64; ring > end + 4; ring -= 26) {
          g.fillStyle = K.INK; g.fillRect(x - 6.2, ring - 2.6, 12.4, 5.2);
          g.fillStyle = '#b0843e'; g.fillRect(x - 5.2, ring - 1.7, 10.4, 3.4);
          g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(x - 3.6, ring - 1.7, 1.6, 3.4);
        }
        if (k >= 0.9) { g.fillStyle = K.INK; g.fillRect(x - 8.5, top - 1, 17, 5); g.fillStyle = '#b0843e'; g.fillRect(x - 7.4, top - 1, 14.8, 3.8); }
        this.glow(x - 10, y - 38, 18, `rgba(150,255,140,${0.3 + 0.08 * Math.sin(this.time * 0.07)})`);
      }
      K.sprite(g, sprites, name, x + jolt, y, STOP.scale, 1, STOP.mid[name], STOP.feet);
      if (k >= 1) this.place('tubesign', x + 0.4, y - 73, { high: 17, mid: true });
    },
  });
}

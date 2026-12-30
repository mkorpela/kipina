// The light that a lamp gives: drops of it that mend, and the glass that shows how the ship is waking up. The post
// of every burning lamp and the tube over every station are glass in nine pieces, and each lamp fills one more.
'use strict';

{
  const EACH = 9;
  K.FLASH_LAMPS = 3;
  const BLAZE = 130;
  const RUN = 30;
  const FAST = 4.6;
  // The tube over a station: how high over the floor it ends, and how high a piece is.
  const LOW = 52;
  const PIECE = 10;
  // The first nine are lamplight, the next nine static, the last nine the northern lights.
  const LIGHTS = [['255,186,76', '#ffdf92'], ['120,228,255', '#bdf3ff'], ['255,128,214', '#ffc4ec']];
  const DAWN = [['110,255,180', '#c6ffdd'], ['110,210,255', '#c4eeff'], ['255,140,220', '#ffc9ee']];
  // What comes when the glass is full.
  const NEXT = [[9, 'tubesign'], [18, 'cell'], [27, 'aurora']];
  const solid = (e, x, y) => [K.TILE.HULL, K.TILE.SLICK].includes(e.tile(Math.floor(x / 16), Math.floor(y / 16)));

  Object.assign(K.Painter.prototype, {
    // Which light is in a piece of glass, if any.
    lightIn(i, count) {
      if (count >= EACH * 3) return DAWN[(i + (this.time >> 4)) % 3];
      const round = Math.floor(count / EACH);
      return LIGHTS[count % EACH > i ? round : round - 1];
    },

    // A lamp has just been lit. Its light falls through the post, and runs along the floor to the nearest station.
    pour(lamp, count) {
      const e = this.engine;
      const m = e.lamps[lamp];
      const [x0, y] = [m.col * 16 + 3, m.row * 16 + 16];
      const far = (p) => Math.abs(p.col - m.col) + 2 * Math.abs(p.row - m.row);
      const to = e.stations.reduce((a, b) => (far(b) < far(a) ? b : a));
      const goal = to.row === m.row ? to.col * 16 + 8 : (to.col > m.col ? 1 : -1) * 1e5;
      const way = Math.sign(goal - x0) || 1;
      let x = x0;
      while (Math.abs(x - x0) < 420 && (goal - x) * way > 0 && !solid(e, x, y - 8) && e.tile(Math.floor(x / 16), Math.floor((y + 4) / 16))) x += way * 4;
      const into = (goal - x) * way <= 0 ? e.stations.indexOf(to) : -1;
      const long = Math.abs(x - x0);
      const nth = (count - 1) % EACH;
      this.pulse = { lamp, count, nth, at: this.time, x0, y, way, long, into, there: into < 0 ? 0 : 14 + (long + LOW + nth * PIECE) / FAST };
    },

    // How many lamps a piece of glass knows of. The light needs a moment to get there.
    countIn(s, station = -1) {
      const n = K.count(s.lamps);
      const p = this.pulse;
      return p && this.time - p.at < (station >= 0 && station === p.into ? p.there : RUN) ? n - 1 : n;
    },

    stepGlass() {
      const p = this.pulse;
      if (!p) return;
      const age = this.time - p.at;
      if (age === RUN) this.onBulb?.(p.nth, p.count);
      if (age === Math.ceil(Math.max(RUN + 12, p.there)) && p.count % EACH === 0) this.onBlaze?.(p.count);
      if (p.into >= 0 && age === Math.ceil(p.there)) {
        const m = this.engine.stations[p.into];
        this.fx.ring(m.col * 16 + 8, m.row * 16 + 17 - LOW - (p.nth + 0.5) * PIECE, 18, '#ffe9a0', 16);
      }
      if (age > RUN + BLAZE) this.pulse = null;
    },

    // The shine of a column of light.
    shine(x, y0, y1, wide, color, much) {
      const g = this.g;
      const tall = (y1 - y0) / 2 + wide * 0.8;
      g.save();
      g.translate(x, (y0 + y1) / 2);
      g.scale(1, tall / wide);
      this.glow(0, 0, wide, `rgba(${color},${much})`);
      g.restore();
    },

    // Pieces of glass, one over the other. Those of the same color shine together.
    pieces(x, low, each, wide, most, count, wave, line) {
      const g = this.g;
      const runs = [];
      for (let k = 0; k < most; k++) {
        const light = this.lightIn(k, count);
        if (!light) continue;
        const b = low - k * each;
        g.globalAlpha = wave(k);
        g.fillStyle = light[1]; g.fillRect(x - wide / 2, b - each + line, wide, each - line);
        g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x - wide * 0.28, b - each + line, wide * 0.3, each - line);
        g.globalAlpha = 1;
        const run = runs.at(-1);
        // Northern lights are three colors, but one shine.
        if (run && (run.color === light[0] || count >= EACH * 3)) run.y0 = b - each; else runs.push({ color: light[0], y0: b - each, y1: b });
      }
      this.above(() => { for (const r of runs) this.shine(x, r.y0, r.y1, wide * 2.4, r.color, wide > 5 ? 0.62 : 0.3); });
    },

    // The tube over a station. Where the ceiling is low it runs in a shaft of its own.
    drawTube(p, i, s, x, y, open) {
      const g = this.g;
      const count = this.countIn(s, i);
      const low = y - LOW + 4 * Math.min(1, Math.max(0, (open - 0.62) / 0.06));
      const roof = this.pipeTop(p);
      const head = low - EACH * PIECE;
      const top = Math.min(roof, head - 24);
      if (roof > head - 24) {
        g.fillStyle = K.INK; g.fillRect(x - 12.4, top - 3, 24.8, roof - top + 4);
        g.fillStyle = '#4b5663'; g.fillRect(x - 11.2, top - 1.8, 22.4, roof - top + 2.8);
        g.fillStyle = '#0c121d'; g.fillRect(x - 9.8, top - 0.4, 19.6, roof - top + 2);
      }
      const glass = g.createLinearGradient(x - 4.4, 0, x + 4.4, 0);
      for (const [at, c] of [[0, 'rgba(120,165,185,.6)'], [0.3, 'rgba(225,245,255,.55)'], [0.55, 'rgba(80,120,140,.45)'], [1, 'rgba(60,95,115,.65)']]) glass.addColorStop(at, c);
      g.fillStyle = K.INK; g.fillRect(x - 5.6, top, 11.2, low - top);
      g.fillStyle = '#131c29'; g.fillRect(x - 4.4, top, 8.8, low - top);
      // Full, but nobody has ever been here: the light runs down and asks for somebody.
      const calls = s.bright && !(s.stops & (1 << i));
      const blazes = this.pulse && this.pulse.count % EACH === 0 && this.time - this.pulse.at > Math.max(RUN, this.pulse.there);
      this.pieces(x, low, PIECE, 8.4, EACH, count, (k) => (calls || blazes ? 0.45 + 0.55 * Math.max(0, Math.sin(this.time * 0.16 + k * 0.8)) : 1), 0);
      g.fillStyle = glass; g.fillRect(x - 4.4, top, 8.8, low - top);
      this.drawTrip(x, y, top, low);
      for (let k = 1; k <= EACH; k++) {
        const b = low - k * PIECE;
        g.fillStyle = K.INK; g.fillRect(x - 6.4, b - 1.3, 12.8, 2.6);
        g.fillStyle = '#a77d3a'; g.fillRect(x - 5.6, b - 0.7, 11.2, 1.4);
      }
      for (const b of [low, top]) { g.fillStyle = K.INK; g.fillRect(x - 8.4, b - 3, 16.8, 6); g.fillStyle = '#b0843e'; g.fillRect(x - 7.4, b - 2.1, 14.8, 4.2); g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(x - 5, b - 2.1, 1.8, 4.2); }
      // What comes when it is full hangs over the ninth piece.
      const next = NEXT.find(([n]) => count < n) || NEXT[2];
      const cy = head - 11;
      for (const [r, c] of [[9.4, K.INK], [8.5, '#a77d3a'], [7.1, K.INK], [6.6, '#1b2740']]) { g.beginPath(); g.arc(x, cy, r, 0, 7); g.fillStyle = c; g.fill(); }
      this.drawNext(next[1], x, cy, 9.6);
    },

    // The post of a lamp, once it burns.
    drawGauge(x, y, s, i, lit) {
      const g = this.g;
      const low = y - 5;
      const each = 3.1;
      const p = this.pulse;
      const age = p ? this.time - p.at : 999;
      const mine = p?.lamp === i;
      g.fillStyle = K.INK; g.fillRect(x - 7.6, low - EACH * each - 1, 5.2, EACH * each + 1.4);
      g.fillStyle = '#1a2636'; g.fillRect(x - 6.5, low - EACH * each, 3, EACH * each);
      if (lit < 0.05) return;
      const count = this.countIn(s);
      // In the lamp itself the glass fills from the bottom to where it is now.
      const upTo = mine && age < RUN ? Math.floor(((age - 12) / (RUN - 12)) * (p.nth + 1)) : EACH;
      this.pieces(x - 5, low, each, 3.2, Math.max(0, Math.min(EACH, upTo)), count, () => lit, 0.8);
      const since = mine ? age - RUN : 99;
      if (since >= 0 && since < 40) this.above(() => this.glow(x - 5, low - (p.nth + 0.5) * each, 14 * (1 - since / 40), 'rgba(255,240,200,.9)'));
    },

    // The light on its way from the lamp to the station.
    drawPour() {
      const p = this.pulse;
      if (!p) return;
      const age = this.time - p.at;
      const m = this.engine.lamps[p.lamp];
      const bead = (x, y, r = 16) => { this.glow(x, y, r, 'rgba(255,220,130,.9)'); this.g.fillStyle = '#ffffff'; this.g.beginPath(); this.g.arc(x, y, 1.9, 0, 7); this.g.fill(); };
      if (!m.low && age < 14) {
        const [x, y] = this.lampAt(m);
        if (age < 6) bead(x + (p.x0 - x) * (age / 6), y - Math.sin((age / 6) * Math.PI) * 10); else bead(p.x0, y + (p.y - y) * ((age - 6) / 8));
      }
      const gone = (age - 14) * FAST;
      if (gone < 0) return;
      const on = Math.min(gone, p.long);
      const fades = p.into < 0 ? Math.min(1, Math.max(0, (p.long + 60 - gone) / 60)) : gone < p.long + 30 ? 1 : 0;
      if (fades > 0 && gone < p.long + 60) {
        const g = this.g;
        const from = Math.max(0, gone - 46);
        const [a, b] = [p.x0 + p.way * Math.min(from, p.long), p.x0 + p.way * on];
        if (a !== b) {
          const o = g.createLinearGradient(a, 0, b, 0);
          o.addColorStop(0, 'rgba(255,205,110,0)');
          o.addColorStop(1, `rgba(255,240,190,${0.95 * fades})`);
          g.fillStyle = o;
          g.fillRect(Math.min(a, b), p.y - 0.4, Math.abs(b - a), 2);
        }
        if (gone < p.long) bead(b, p.y + 0.6, 18);
      }
      if (p.into >= 0 && gone > p.long && age < p.there) {
        const s = this.engine.stations[p.into];
        bead(s.col * 16 + 8, p.y - (gone - p.long), 20);
      }
    },

    // What the ship gives next, as a picture.
    drawNext(what, x, y, high) {
      const g = this.g;
      if (what === 'aurora') {
        for (const [i, c] of ['#7dffba', '#6fd2ff', '#ff8fdc'].entries()) {
          g.beginPath();
          for (let k = 0; k <= 8; k++) g.lineTo(x - high * 0.42 + (k / 8) * high * 0.84, y + (i - 1) * high * 0.22 + Math.sin(k * 0.9 + this.time * 0.05 + i) * high * 0.1);
          g.strokeStyle = c;
          g.lineWidth = high * 0.12;
          g.lineCap = 'round';
          g.stroke();
        }
        return;
      }
      this.place(what, x, y, { high, mid: true });
    },

    // ── Drops of light ─────────────────────────────────────────────────────

    // Where the drops of a lamp hang. Each one jumps out of it.
    dropAt(i, k, n) {
      const [x, y] = this.lampAt(this.engine.lamps[i]);
      const low = this.engine.lamps[i].low;
      const to = [x + (k - (n - 1) / 2) * 14, low ? y - 5 : y + 15 + (k % 2) * 4];
      const since = this.time - (this.dripped?.[i] ?? -999);
      if (since >= 30) return to;
      const t = since / 30;
      return [x + (to[0] - x) * t, y + (to[1] - y) * t - Math.sin(t * Math.PI) * 24];
    },

    drawDrops(s) {
      const needs = s.hp < s.maxHp && !s.dead && !s.waking;
      const low = needs && K.plight(s) > 1;
      this.engine.lamps.forEach((m, i) => {
        if (!(s.lamps & (1 << i))) return;
        const [lx, ly] = this.lampAt(m);
        if (!this.sees(lx, ly, 0, 0, 40)) return;
        const v = s.glows[i];
        const n = Math.floor(v);
        if (n > (this.hung?.[i] ?? n)) (this.dripped ||= [])[i] = this.time;
        (this.hung ||= [])[i] = n;
        if (!n) {
          // The next one, still growing.
          const part = v - n;
          if (part < 0.04) return;
          const high = 2.5 + 7.5 * part;
          const y = m.low ? ly - 5 : ly + 9 + high * 0.4;
          this.glow(lx, y, 5 + 7 * part, `rgba(255,190,80,${0.45 * part})`);
          this.place('drop', lx, y, { high, mid: true, alpha: 0.55 + 0.4 * part });
          return;
        }
        for (let k = 0; k < n; k++) {
          const [x, y0] = this.dropAt(i, k, n);
          // It beckons to whoever could do with it.
          const hop = low ? Math.abs(Math.sin(this.time * 0.13 + k)) * -6 : Math.sin(this.time * 0.06 + k * 2) * 1.6;
          const y = y0 + hop;
          this.glow(x, y, low ? 26 + 6 * Math.sin(this.time * 0.2) : 15, `rgba(255,190,80,${low ? 0.75 : 0.5})`);
          this.place('drop', x, y, { high: 12 * (low ? 1.12 : 1), mid: true });
          if (low && this.time % 34 === k * 9) this.fx.ring(x, y, 20, '#ffd98a', 20);
        }
        if (low && this.time % 9 === 0) {
          const [x, y] = this.dropAt(i, 0, n);
          const [tx, ty] = [s.x + 5, s.y + 6];
          const far = Math.hypot(tx - x, ty - y);
          if (far > 24 && far < 230) this.fx.add(1, () => ({ kind: 'dot', x, y, vx: ((tx - x) / far) * 1.5, vy: ((ty - y) / far) * 1.5, drag: 1, size: 1.4, life: Math.min(60, far / 1.6), color: '#ffd98a' }));
        }
      });
    },

    // One has been touched: it goes to where the bulb was missing.
    drink(i, s) {
      const [x, y] = this.dropAt(i, 0, Math.max(1, Math.floor(s.glows[i]) + 1));
      const to = [s.x + 5, s.y + 5];
      this.fx.add(9, (k) => ({ kind: 'dot', x: x + (Math.random() - 0.5) * 5, y: y + (Math.random() - 0.5) * 5, vx: (to[0] - x) / (12 + k), vy: (to[1] - y) / (12 + k), drag: 1, size: 2.4 - k * 0.12, life: 14 + k, color: k % 2 ? '#fff1bd' : '#ffb347' }));
      this.fx.ring(x, y, 14, '#ffe9a0', 12);
    },
  });

  // A star of light, for whatever has to do with the flash.
  K.burstOf = (g, x, y, r, color, rim) => {
    g.save();
    g.translate(x, y);
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const l = i % 2 ? r * 0.4 : i % 4 ? r * 0.8 : r * 1.1; g.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
    g.closePath();
    g.lineJoin = 'round';
    g.strokeStyle = K.INK;
    g.lineWidth = r * 0.3;
    g.stroke();
    g.fillStyle = color;
    g.fill();
    if (rim) { g.strokeStyle = rim; g.lineWidth = r * 0.1; g.stroke(); }
    g.restore();
  };
}

// The light that a lamp gives: drops of it that mend, and the ring of nine bulbs that shows how the ship is
// waking up. Each lamp puts one bulb on in all the rings, and the picture in the middle is what comes next.
'use strict';

{
  const EACH = 9;
  const FLASH = K.FLASH_LAMPS = 3;
  const BLAZE = 130;
  const RUN = 26;
  // What comes next, and from how many lamps on: a picture from the atlas.
  const NEXT = [[FLASH, 'flash'], [9, 'tubesign'], [18, 'cell'], [27, 'aurora']];
  const solid = (e, x, y) => [K.TILE.HULL, K.TILE.SLICK].includes(e.tile(Math.floor(x / 16), Math.floor(y / 16)));

  Object.assign(K.Painter.prototype, {
    // A free place on the wall next to every lamp and station.
    findWreaths() {
      const e = this.engine;
      const free = (x, y) => [[0, 0], [-14, -14], [14, -14], [-14, 14], [14, 14]].every(([a, b]) => !solid(e, x + a, y + b));
      const spot = (m, tries, i, stop) => {
        const [x, y] = [m.col * 16 + 8, m.row * 16 + 16];
        // Not over the post, the clock or anything else that hangs there.
        const busy = [e.post, e.clock, e.wheel, ...e.finds, ...e.tapes].filter(Boolean).map((p) => [p.col * 16 + 8, p.row * 16 - (p === e.post ? 24 : 4), p === e.post ? 46 : 22]);
        const at = tries.map(([a, b]) => [x + a, y + b]).find(([px, py]) => free(px, py) && busy.every(([bx, by, r]) => Math.hypot(bx - px, by - py) > r));
        return at && { x: at[0], y: at[1], i, stop, lx: x, ly: y };
      };
      this.wreaths = [
        // Where a station stands close by, its ring is enough for both.
        ...e.lamps.map((m, i) => !e.stations.some((p) => Math.hypot(p.col - m.col, (p.row - m.row) * 1.4) < 7) && spot(m, [[-27, -34], [31, -34], [-27, -20], [31, -20], [-38, -24], [42, -24]], i, false)),
        ...e.stations.map((m, i) => spot(m, [[37, -36], [-37, -36], [37, -22], [-37, -22], [0, -100]], i, true)),
      ].filter(Boolean);
    },

    near(w, lamp) { const [x, y] = this.lampAt(this.engine.lamps[lamp]); return Math.hypot(w.x - x, w.y - y) < 150; },

    // A lamp has just been lit: a pulse runs into every ring.
    pulseRings(lamp, count) { this.pulse = { lamp, count, at: this.time }; },

    stepWreaths() {
      const p = this.pulse;
      if (!p) return;
      const age = this.time - p.at;
      if (age === RUN) this.onBulb?.((p.count - 1) % EACH, p.count);
      if (age === RUN + 12 && p.count % EACH === 0) this.onBlaze?.(p.count);
      if (age > RUN + BLAZE) this.pulse = null;
    },

    drawWreaths(s) {
      const count = K.count(s.lamps);
      const p = this.pulse;
      const age = p ? this.time - p.at : 999;
      const before = p && age < RUN ? count - 1 : count;
      // Nine at once stay on for a while, before the ring begins anew.
      const full = count > 0 && count % EACH === 0 && (count === 27 || (p && age >= RUN));
      const lit = full ? EACH : before % EACH;
      const next = NEXT.find(([n]) => before < n) || NEXT.at(-1);
      for (const w of this.wreaths) {
        if (!this.sees(w.x, w.y, 0, 0, 30)) continue;
        const here = p && (!w.stop ? w.i === p.lamp : this.near(w, p.lamp));
        this.above(() => this.drawWreath(w, { lit, next, count: before, age, full, here, blazing: full && age < RUN + BLAZE }));
      }
    },

    drawWreath(w, { lit, next, count, age, full, here, blazing }) {
      const g = this.g;
      const k = w.stop ? 1.02 : 0.92;
      // The dark dims the plate, but not the bulbs.
      const seen = 1 - 0.62 * (this.deep || 0) * (blazing || age < 90 ? 0.2 : 1);
      const jump = age >= RUN && age < RUN + 14 ? 1 + 0.16 * Math.sin(((age - RUN) / 14) * Math.PI) : 1;
      g.save();
      g.translate(w.x, w.y);
      g.scale(k * jump, k * jump);
      g.globalAlpha = seen;
      for (const [r, color] of [[14.4, K.INK], [13.2, '#8a6a34'], [11.6, K.INK], [10.8, blazing ? '#3b2a18' : '#141b2b']]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = color; g.fill(); }
      g.globalAlpha = 1;
      const turning = blazing ? Math.floor(this.time / 4) : -1;
      for (let i = 0; i < EACH; i++) {
        const a = (i / EACH) * Math.PI * 2 - Math.PI / 2;
        const [x, y] = [Math.cos(a) * 12.4, Math.sin(a) * 12.4];
        const on = i < lit && !(blazing && (turning + i) % 3 === 0);
        // The third one is where the flash comes from.
        const special = count < FLASH && i === FLASH - 1;
        const fresh = on && i === lit - 1 && age >= RUN && age < RUN + 40;
        if (on) this.glow(x, y, fresh ? 11 : 6, full && count >= 27 ? ['rgba(90,255,180,.8)', 'rgba(90,210,255,.8)', 'rgba(255,120,215,.8)'][i % 3] : 'rgba(255,196,90,.75)');
        g.beginPath();
        g.arc(x, y, special ? 3 : 2.3, 0, 7);
        g.fillStyle = on ? '#fff1bd' : special ? '#46617a' : '#3a4453';
        g.fill();
        g.strokeStyle = special ? '#8af0ff' : K.INK;
        g.lineWidth = special ? 1 : 0.9;
        g.stroke();
      }
      g.globalAlpha = 0.35 + 0.65 * seen;
      if (next) this.drawNext(next[1], 0, 0, 13);
      g.restore();
      // The pulse on its way from the lamp.
      if (here && age < RUN) {
        const t = age / RUN;
        const [x0, y0] = this.lampAt(this.engine.lamps[this.pulse.lamp]);
        const [x, y] = [x0 + (w.x - x0) * t, y0 + (w.y - y0) * t - Math.sin(t * Math.PI) * 9];
        this.glow(x, y, 16, 'rgba(255,220,130,.9)');
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(x, y, 1.9, 0, 7);
        g.fill();
      }
      if (w.stop && blazing) this.glow(w.lx, w.ly - 26, 60, `rgba(255,214,120,${0.4 + 0.2 * Math.sin(this.time * 0.3)})`);
    },

    // What the ship gives next, as a picture.
    drawNext(what, x, y, high) {
      const g = this.g;
      if (what === 'flash') { K.burstOf(g, x, y, high * 0.56, '#dff6ff', '#8af0ff'); return; }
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

    // Where the drops of a lamp hang. The first three jump out of it.
    dropAt(i, k, n) {
      const [x, y] = this.lampAt(this.engine.lamps[i]);
      const low = this.engine.lamps[i].low;
      const to = [x + (k - (n - 1) / 2) * 14, low ? y - 5 : y + 15 + (k % 2) * 4];
      const since = this.time - (this.poured?.[i] ?? -999);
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

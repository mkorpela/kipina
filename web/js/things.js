// What stands about in the ship and does something: lamps, charging stations, the garden, doors,
// shutters and their plates, recorders, the parcel machine, Lokero's post office, and the heat.
'use strict';

{
  const T = K.TILE;
  const near = (a, b, by = 40) => Math.abs(a - b) < by;
  // Puzzle parts that belong together share a colour and a sign.
  const SIGNS = {
    [T.SHUTTER_A]: { color: '#4cbccb', dark: '#1c525c', sign: 'round', tall: 'shutterA', flat: 'hatchA', button: 'button0' },
    [T.SHUTTER_B]: { color: '#ee6b9b', dark: '#86294d', sign: 'peak', tall: 'shutterB', flat: 'hatchB', button: 'button1' },
    [T.SHUTTER_EYE]: { color: '#f3b73c', dark: '#8a5a12', sign: 'sun', tall: 'shutterEye' },
    [T.DOOR]: { color: '#e0592b', dark: '#4e2214', sign: 'flame', tall: 'furnaceDoor', flat: 'hatchFurnace' },
    [T.GATE]: { color: '#565b63', dark: '#33373e', sign: null, tall: 'gate', flat: 'hatchGate' },
    [T.BULKHEAD]: { color: '#e0a02d', dark: '#3a2c18', sign: 'bolt', tall: 'bulkhead' },
  };
  const PLATE_OF = { [T.PLATE_A]: T.SHUTTER_A, [T.PLATE_B]: T.SHUTTER_B, [T.EYE]: T.SHUTTER_EYE };

  // Rectangles of neighbouring tiles of one kind.
  const blocks = (engine, kind) => {
    const out = [];
    for (let r = 0; r < K.MAP_H; r++) {
      for (let c = 0; c < K.MAP_W; c++) {
        const is = (a, b) => engine.tile(a, b) === kind;
        if (!is(c, r) || is(c - 1, r) || is(c, r - 1)) continue;
        let w = 1;
        let h = 1;
        while (is(c + w, r)) w++;
        while (is(c, r + h)) h++;
        out.push({ kind, x: c * 16, y: r * 16, w: w * 16, h: h * 16, shut: 1 });
      }
    }
    return out;
  };
  // What floats about at the long window: the picture, where it is in the room in tiles, how high, how fast.
  const ADRIFT = [['deckchair', 35, 5.5, 34, 1], ['teacup', 43.5, 9, 20, 1.7], ['suitcase', 44.5, 12.5, 28, 0.8], ['deckchair', 54, 9, 34, -0.9], ['teacup', 15.5, 5, 20, -1.4], ['suitcase', 9, 12.5, 28, 1.1], ['teacup', 23, 12.5, 20, 1.2]];
  // The kiosk stands a little to the left of its mark, or it would hang over the edge of the lift shaft.
  // Its picture is measured in the units of the drawing: the middle of its feet is at KIOSK.x, KIOSK.y.
  const KIOSK = { x: 383, y: 886, scale: 0.106, aside: -8 };
  // What stands in front of Lokero: the counter from its top down, the bell and the parcels.
  const COUNTER = [[60, 636], [470, 636], [472, 624], [491, 611], [512, 626], [518, 640], [518, 624], [537, 618], [540, 596], [571, 587], [607, 598], [607, 624], [617, 628], [617, 640], [705, 640], [705, 900], [60, 900]];
  // The first bed would stick into the hill, so the row stands a little closer together.
  const bedX = (m, i) => m.col * 16 + 14 - i * 2;
  K.PROPS_ASIDE = { post: () => KIOSK.aside, bed: (i) => 6 - i * 2 };
  const roomOf = (x, y) => K.RECTS.findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

  Object.assign(K.Painter.prototype, {
    findThings() {
      const e = this.engine;
      this.doors = [T.BULKHEAD, T.GATE, T.DOOR, T.SHUTTER_A, T.SHUTTER_B, T.SHUTTER_EYE].flatMap((k) => blocks(e, k));
      this.drafts = blocks(e, T.DRAFT);
      this.flaps = blocks(e, T.FLAP);
      this.plates = [T.PLATE_A, T.PLATE_B, T.EYE].flatMap((k) => blocks(e, k));
      for (const p of this.plates) {
        const room = roomOf(p.x, p.y);
        p.to = this.doors.filter((d) => d.kind === PLATE_OF[p.kind] && roomOf(d.x, d.y) === room);
      }
      this.lampLight = e.lamps.map(() => 0);
      for (const m of e.lamps) m.low = [T.HULL, T.SLICK].includes(e.tile(m.col, m.row - 1));
    },

    // The hall has a new floor: forget its old picture and look for its drafts again.
    newHall() {
      this.engine.hall();
      this.rooms.delete(16);
      if (this.brewing?.i === 16) this.brewing = null;
      this.drafts = blocks(this.engine, T.DRAFT);
    },

    sees(x, y, w = 0, h = 0, by = 40) {
      const c = this.cam;
      return x < c.x + K.VIEW_W + by && x + w > c.x - by && y < c.y + K.VIEW_H + by && y + h > c.y - by;
    },

    isShut(d, s) {
      switch (d.kind) {
        case T.GATE: return s.fighting || s.wave > 0;
        case T.DOOR: return !s.warm;
        case T.BULKHEAD: return !s.power;
        case T.SHUTTER_A: return !s.openA;
        case T.SHUTTER_B: return !s.openB;
        default: return !s.lit;
      }
    },

    stepThings(s) {
      for (const d of this.doors) d.shut += ((this.isShut(d, s) ? 1 : 0) - d.shut) * 0.22;
      this.lampLight = this.lampLight.map((v, i) => v + ((s.lamps & (1 << i) ? 1 : 0) - v) * 0.12);
      // Lamplight drifts over to Kipinä while it mends.
      if (s.mending && s.mending % 4 === 0) {
        const to = [s.x + 5, s.y + 6];
        let best = null;
        this.engine.lamps.forEach((m, i) => {
          const at = this.lampAt(m);
          const far = Math.hypot(at[0] - to[0], at[1] - to[1]);
          if (s.lamps & (1 << i) && (!best || far < best.far)) best = { at, far };
        });
        if (best) this.fx.add(1, () => ({ kind: 'dot', x: best.at[0], y: best.at[1], vx: (to[0] - best.at[0]) / 26, vy: (to[1] - best.at[1]) / 26, drag: 1, size: 2, life: 26, color: '#ffe08a' }));
      }
      for (const f of this.flaps) {
        const push = s.foes.find((o) => o.hp > 0 && o.x < f.x + f.w && o.x + 17 > f.x && near(o.y, f.y + f.h - 16, 20));
        f.swing = (f.swing || 0) * 0.93 + (push ? push.face * 0.12 : 0);
      }
    },

    // Put a picture with its feet, or its middle, at a point, `size` pixels wide or high.
    place(name, x, y, { wide, high, mid, face = 1, ...o }) {
      const a = K.ATLAS[name];
      const scale = wide ? wide / a[2] : high / a[3];
      K.sprite(this.g, o.white ? this.white : this.art.images.sprites, name, x, y, scale, face, ...(mid ? K.mid(name) : K.foot(name)), o);
    },

    text(t, x, y, size, color = '#fdfaf0') {
      const g = this.g;
      g.font = `${size}px Bangers, Impact, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = size * 0.26;
      g.strokeStyle = K.INK;
      g.strokeText(t, x, y);
      g.fillStyle = color;
      g.fillText(t, x, y);
    },

    // ── Behind Kipinä ──────────────────────────────────────────────────────

    drawThings(s) {
      this.drawDrafts();
      this.drawWires(s);
      for (const d of this.doors) if (this.sees(d.x, d.y, d.w, d.h) && d.shut > 0.03) this.drawDoor(d);
      this.drawPlates(s);
      this.drawWreck();
      this.drawStations(s);
      this.drawLamps(s);
      this.drawGarden(s);
      this.drawPost(s);
      this.drawTapes(s);
      this.drawWheel(s);
      this.drawValves(s);
      this.drawClock(s);
      this.drawWindow(s);
      this.drawOldFox(s);
    },

    drawDrafts() {
      const g = this.g;
      for (const d of this.drafts) {
        if (!this.sees(d.x, d.y, d.w, d.h)) continue;
        const light = g.createLinearGradient(0, d.y, 0, d.y + d.h);
        light.addColorStop(0, 'rgba(255,214,170,0)');
        light.addColorStop(1, 'rgba(255,190,130,.3)');
        g.fillStyle = light;
        g.fillRect(d.x + 2, d.y, d.w - 4, d.h);
        g.strokeStyle = 'rgba(255,240,215,.6)';
        g.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const k = K.hash(i, d.x);
          const up = (this.time * (1.6 + k) + k * 900) % (d.h + 30);
          const y = d.y + d.h - up;
          const x = d.x + 5 + K.hash(i, d.x, 2) * (d.w - 10) + Math.sin(this.time * 0.06 + i) * 2;
          const from = Math.max(d.y, y);
          const to = Math.min(d.y + d.h, y + 13);
          if (to <= from) continue;
          g.lineWidth = 0.8 + k;
          g.globalAlpha = Math.min(1, up / 30) * Math.min(1, (d.h - up + 30) / 40);
          g.beginPath();
          g.moveTo(x, from);
          g.lineTo(x, to);
          g.stroke();
        }
        g.globalAlpha = 1;
        this.place('grate', d.x + d.w / 2, d.y + d.h + 2.5, { wide: d.w, tall: 0.42 });
      }
    },

    // A cable hangs from every plate to the shutter it opens, so that anybody can follow it.
    drawWires(s) {
      const g = this.g;
      for (const p of this.plates) {
        const sign = SIGNS[PLATE_OF[p.kind]];
        for (const d of p.to) {
          const x0 = p.x + 8;
          const y0 = p.y + (p.kind === T.EYE ? 2 : 14); // out of the foot of the button
          const x1 = d.x + d.w / 2;
          const y1 = d.w > d.h ? d.y + 8 : d.y - 2;
          if (!this.sees(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0) + 60)) continue;
          const sag = 14 + Math.hypot(x1 - x0, y1 - y0) * 0.1;
          const path = new Path2D();
          path.moveTo(x0, y0);
          path.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag - 20, x1, y1);
          const live = !this.isShut(d, s);
          g.strokeStyle = K.INK;
          g.lineWidth = 2.6;
          g.stroke(path);
          g.strokeStyle = live ? sign.color : sign.dark;
          g.lineWidth = 1.1;
          g.stroke(path);
          if (!live) continue;
          // Light runs along it while the shutter is open.
          g.strokeStyle = '#fffbe6';
          g.lineWidth = 1.6;
          g.setLineDash([5, 21]);
          g.lineDashOffset = -this.time * 1.4;
          g.stroke(path);
          g.setLineDash([]);
        }
      }
    },

    sign(kind, x, y, r, lit) {
      const g = this.g;
      const { color, dark } = SIGNS[kind];
      const shape = SIGNS[kind].sign;
      if (!shape) return;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = lit ? '#fff8dc' : K.INK;
      g.fill();
      g.strokeStyle = K.INK;
      g.lineWidth = 1.2;
      g.stroke();
      // A steel rim, so that the sign belongs to the door it is on.
      g.beginPath();
      g.arc(x, y, r - 0.9, 0, 7);
      g.strokeStyle = lit ? color : '#7b868f';
      g.lineWidth = 0.9;
      g.stroke();
      g.fillStyle = lit ? dark : color;
      g.beginPath();
      const k = r * 0.58;
      if (shape === 'round') g.arc(x, y, k * 0.85, 0, 7);
      else if (shape === 'peak') { g.moveTo(x, y - k); g.lineTo(x + k, y + k * 0.75); g.lineTo(x - k, y + k * 0.75); }
      else if (shape === 'flame') { g.moveTo(x, y - k * 1.1); g.quadraticCurveTo(x + k * 1.5, y + k * 0.4, x, y + k); g.quadraticCurveTo(x - k * 1.5, y + k * 0.4, x, y - k * 1.1); }
      else if (shape === 'bolt') for (const [a, b] of [[0.25, -1.1], [-0.65, 0.2], [-0.05, 0.2], [-0.25, 1.1], [0.65, -0.2], [0.05, -0.2]]) g.lineTo(x + a * k, y + b * k);
      else for (let i = 0; i < 16; i++) g.lineTo(x + Math.cos(i * Math.PI / 8) * k * (i % 2 ? 0.6 : 1.1), y + Math.sin(i * Math.PI / 8) * k * (i % 2 ? 0.6 : 1.1));
      g.closePath();
      g.fill();
    },

    drawDoor(d) {
      const g = this.g;
      const flat = d.w > d.h;
      g.save();
      g.beginPath();
      g.rect(d.x - 2, d.y - 3, d.w + 4, d.h + 5);
      g.clip();
      g.lineWidth = 2;
      g.strokeStyle = K.INK;
      // Tall shutters drop from above, flat ones close from both sides.
      const wide = Math.max(d.w, 20);
      const leaves = flat
        ? [[d.x - (d.w / 2) * (1 - d.shut), d.y, d.w / 2, d.h], [d.x + d.w / 2 + (d.w / 2) * (1 - d.shut), d.y, d.w / 2, d.h]]
        : [[d.x + d.w / 2 - wide / 2 + 1, d.y - 2 - d.h * (1 - d.shut), wide - 2, d.h + 2]];
      const [sx, sy, sw, sh] = K.ATLAS[SIGNS[d.kind][flat ? 'flat' : 'tall']];
      for (const [x, y, w, h] of leaves) {
        // Without the thin empty rim that every picture has.
        g.drawImage(this.art.images.sprites, sx + 3, sy + 3, sw - 6, sh - 6, x, y, w, h);
        g.strokeRect(x, y, w, h);
      }
      if (d.shut > 0.5) this.sign(d.kind, d.x + d.w / 2, d.y + (flat ? d.h / 2 : d.h * (d.shut - 0.5)), flat ? 6.5 : 9, false);
      g.restore();
    },

    drawPlates(s) {
      const g = this.g;
      for (const p of this.plates) {
        if (!this.sees(p.x, p.y, 16, 16)) continue;
        const kind = PLATE_OF[p.kind];
        const { color } = SIGNS[kind];
        const x = p.x + 8;
        if (p.kind === T.EYE) {
          if (s.lit) this.glow(x, p.y + 8, 60, 'rgba(255,205,100,.5)');
          this.place(s.lit ? 'eye1' : 'eye0', x + 1, p.y + 8, { high: 25, mid: true, face: -1 });
          continue;
        }
        const left = p.kind === T.PLATE_A ? s.openA : s.openB;
        const down = left > 176;
        this.place(SIGNS[kind].button, x, p.y + 17, { wide: 21, tall: down ? 0.62 : 1 });
        this.sign(kind, x, p.y - 9, 6, left > 0 && (left > 60 || this.time % 12 < 6));
        // How long the shutter will stay open.
        if (left > 0) {
          g.beginPath();
          g.arc(x, p.y - 9, 8.4, -Math.PI / 2, -Math.PI / 2 + (left / 180) * Math.PI * 2);
          g.strokeStyle = color;
          g.lineWidth = 2;
          g.stroke();
        }
      }
    },

    drawFlaps() {
      for (const f of this.flaps) {
        if (!this.sees(f.x, f.y, f.w, f.h)) continue;
        const strip = K.ATLAS.strip;
        for (const i of [0, 2, 1]) {
          const lean = Math.sin(this.time * 0.03 + i) * 0.025 + (f.swing || 0) * (0.55 + i * 0.06);
          const k = (f.h + 1) / strip[3];
          K.sprite(this.g, this.art.images.sprites, 'strip', f.x + 2.6 + i * 5.4, f.y - 1, k, 1, strip[4] + strip[2] / 2, strip[5], { turn: -lean, wide: 6.6 / (strip[2] * k) });
        }
        this.place('flapBox', f.x + 8, f.y - 1, { wide: 27, mid: true });
        // A sign with a little rolling machine on it.
        this.place('plaque', f.x + 8, f.y - 16, { wide: 20, mid: true });
        this.place('ball1', f.x + 8, f.y - 15, { wide: 12, mid: true, turn: this.time * 0.03 });
      }
    },

    drawWreck() {
      const p = this.engine.start41;
      if (this.sees(p.col * 16, p.row * 16)) this.place('wreck', p.col * 16 - 12, p.row * 16 + 17, { wide: 30, turn: -0.18 });
    },

    drawStations(s) {
      this.engine.stations.forEach((p, i) => {
        const x = p.col * 16 + 8;
        const y = p.row * 16 + 17;
        if (!this.sees(x, y - 40, 0, 40)) return;
        const lit = s.pod === i;
        if (lit) this.glow(x, y - 22, 58, 'rgba(255,190,100,.36)');
        const k = 0.148;
        const name = lit ? 'station1' : 'station0';
        const shake = lit && s.resting && this.idle < 50 ? Math.sin(this.time * 1.9) * 0.4 : 0;
        // The same point of the boiler, whichever picture it is.
        K.sprite(this.g, this.art.images.sprites, name, x + shake, y, k, 1, lit ? 154 : 172, 313);
        if (lit && this.time % 50 < 2) this.fx.puff(x - 14 + (this.time % 100 < 50 ? 28 : 0), y - 34, 2, 3, '#f1ece0');
        // Plugged in: the cable runs to Kipinä.
        if (lit && s.resting && s.grounded && near(s.x + 5, x, 16) && Math.abs(s.vx) < 0.3 && !s.dead) {
          const g = this.g;
          const path = new Path2D();
          path.moveTo(x + 11, y - 18);
          path.bezierCurveTo(x + 22, y + 4, s.x + 5 - s.face * 14, y + 5, s.x + 5 - s.face * 4, y - 7);
          g.strokeStyle = K.INK;
          g.lineWidth = 2.6;
          g.stroke(path);
          g.strokeStyle = this.time % 8 < 4 ? '#ffd97a' : '#8a5a3a';
          g.lineWidth = 1;
          g.stroke(path);
        }
      });
    },

    // Where the light is. Under a low ceiling there is no room for a post, so the lantern stands on the floor.
    lampAt(m) { return m.low ? [m.col * 16 + 8, m.row * 16 + 8] : [m.col * 16 + 12, m.row * 16 - 11]; },

    drawLampPost(x, y, lit) {
      const g = this.g;
      const post = new Path2D();
      post.moveTo(x - 5, y);
      post.lineTo(x - 5, y - 32);
      post.quadraticCurveTo(x - 5, y - 40, x + 4, y - 39);
      g.lineCap = 'round';
      g.strokeStyle = K.INK;
      g.lineWidth = 4;
      g.stroke(post);
      g.strokeStyle = lit > 0.5 ? '#b0843e' : '#56626c';
      g.lineWidth = 1.9;
      g.stroke(post);
      g.fillStyle = K.INK;
      g.fillRect(x - 10, y - 3.6, 10, 4.2);
      g.fillStyle = lit > 0.5 ? '#8a6530' : '#3e4850';
      g.fillRect(x - 9, y - 2.6, 8, 2.4);
    },

    drawLamps(s) {
      const g = this.g;
      this.engine.lamps.forEach((m, i) => {
        const x = m.col * 16 + 8;
        const y = m.row * 16 + 16;
        if (!this.sees(x, y - 44, 0, 44, 90)) return;
        const lit = this.lampLight[i];
        if (!m.low) this.drawLampPost(x, y, lit);
        const sway = m.low ? 0 : Math.sin(this.time * 0.03 + i * 2) * 0.05;
        const a = K.ATLAS.lantern;
        const hold = m.low ? K.foot('lantern') : [a[4] + a[2] / 2, a[5] + 8];
        const at = m.low ? [x, y + 0.5] : [x + 4, y - 38];
        const size = m.low ? 0.072 : 0.088;
        K.sprite(g, this.art.images.sprites, 'lantern', ...at, size, 1, ...hold, { turn: sway });
        if (lit < 0.95) { g.globalAlpha = 1; K.sprite(g, this.shade(), 'lantern', ...at, size, 1, ...hold, { turn: sway, alpha: 0.5 * (1 - lit) }); }
        if (lit > 0.05) {
          g.fillStyle = `rgba(255,236,170,${0.85 * lit})`;
          g.beginPath();
          if (m.low) g.ellipse(x, y - 6.6, 2.1, 3.7, 0, 0, 7); else g.ellipse(x + 4, y - 28.5, 2.6, 4.6, 0, 0, 7);
          g.fill();
        }
      });
    },

    // Every picture in plain dark blue, for things that are switched off.
    shade() {
      if (!this.dim) {
        this.dim = document.createElement('canvas');
        this.dim.width = this.white.width;
        this.dim.height = this.white.height;
        const d = this.dim.getContext('2d');
        d.drawImage(this.white, 0, 0);
        d.globalCompositeOperation = 'source-in';
        d.fillStyle = '#10182c';
        d.fillRect(0, 0, this.dim.width, this.dim.height);
      }
      return this.dim;
    },

    drawGarden(s) {
      const g = this.g;
      this.engine.beds.forEach((m, i) => {
        const x = bedX(m, i);
        const y = m.row * 16 + 17;
        if (!this.sees(x, y - 50, 0, 50)) return;
        const b = s.beds[i];
        this.place('bed', x, y, { wide: 27.5 });
        if (b.stage) {
          const name = `plant${i}${b.stage}`;
          const sway = Math.sin(this.time * 0.035 + i) * 0.03;
          K.sprite(g, this.art.images.sprites, name, x - 1, y - 15.5, 0.175, 1, ...K.foot(name), { turn: sway });
          if (i === 1 && b.stage > 2) this.glow(x, y - 38, b.stage * 9, 'rgba(255,205,110,.5)');
        }
        if (b.wet) {
          g.fillStyle = '#7fdcff';
          for (let k = 0; k < 3; k++) {
            const t = ((this.time + k * 26) % 78) / 78;
            g.globalAlpha = 1 - t;
            g.beginPath();
            g.arc(x - 9 + k * 8, y - 14 + t * 9, 1.1, 0, 7);
            g.fill();
          }
          g.globalAlpha = 1;
        } else if (b.stage && b.stage < 4) {
          // Thirsty.
          g.globalAlpha = 0.5 + 0.4 * Math.sin(this.time * 0.08 + i);
          this.place('can', x + 11, y - 20 - b.stage * 5, { wide: 10, mid: true, turn: 0.35 });
          g.globalAlpha = 1;
        }
        if (b.stage === 4 && this.time % 24 === i * 6) this.fx.burst(x + (K.hash(this.time, i) - 0.5) * 22, y - 30 - K.hash(i, this.time) * 16, 1, 0.4, ['#fff3c4', '#ffd257'], 1.4, -0.01, 40);
      });
    },

    // Lokero's post office, a stall in the old lift shaft.
    drawPost(s) {
      const m = this.engine.post;
      const g = this.g;
      const mark = m.col * 16 + 8;
      const x = mark + KIOSK.aside;
      const y = m.row * 16 + 17;
      if (!this.sees(x - 40, y - 90, 80, 90)) return;
      const at = (u, v) => [x + (u - KIOSK.x) * KIOSK.scale, y + (v - KIOSK.y) * KIOSK.scale];
      const { sprites } = this.art.images;
      const cell = K.ATLAS.kiosk[7] / 956; // the drawing was measured 956 high
      const kiosk = () => K.sprite(g, sprites, 'kiosk', x, y, KIOSK.scale / cell, 1, KIOSK.x * cell, KIOSK.y * cell);
      const close = near(s.x + 5, mark, 46) && near(s.y + 14, y, 30);
      this.glow(x, y - 40, 74, 'rgba(255,190,100,.3)');
      kiosk();
      const name = this.lokeroGlad > this.time ? 'lokeroYay' : close ? 'lokeroHi' : this.time % 500 < 320 ? 'lokeroSort' : 'lokero';
      // Held by the wheel, which is in the same place in its cell in every drawing.
      const wheel = { lokero: 303, lokeroHi: 179, lokeroSort: 303, lokeroYay: 201 }[name];
      K.sprite(g, sprites, name, x, y - 5 + Math.sin(this.time * 0.07) * 0.5, 0.165, 1, wheel, 312);
      // The counter once more, in front of him.
      g.save();
      g.beginPath();
      for (const [u, v] of COUNTER) g.lineTo(...at(u, v));
      g.clip();
      kiosk();
      g.restore();
      // The lanterns breathe.
      for (const [i, u] of [226, 539].entries()) this.glow(...at(u, 388), 15 + Math.sin(this.time * 0.05 + i * 2), 'rgba(255,214,130,.5)');
      this.text('LOKERO', ...at(KIOSK.x, 143), 8.6, '#ffd98a');
    },

    drawTapes(s) {
      const g = this.g;
      for (const m of this.engine.tapes) {
        const x = m.col * 16 + 8;
        const y = m.row * 16 + 17;
        if (!this.sees(x, y - 40, 0, 40)) continue;
        const on = s.echo > 0 && roomOf(x, y - 8) === s.room && near(s.y, y, 200) && this.tapeOn !== undefined ? this.tapeOn === m : s.echo > 0;
        if (on) this.glow(x, y - 16, 46, s.echo === 1 ? 'rgba(255,90,80,.4)' : 'rgba(90,220,255,.4)');
        const hop = on ? Math.abs(Math.sin(this.time * 0.25)) * 0.03 : 0;
        const a = K.foot('tape0');
        const b = K.foot('tape1');
        K.sprite(g, this.art.images.sprites, on ? 'tape1' : 'tape0', x, y, 0.165, 1, ...(on ? b : a), { tall: 1 + hop, wide: 1 - hop });
        if (!on) continue;
        // Five seconds, as a ring round the lens.
        const t = s.echoAt / 300;
        g.beginPath();
        g.arc(x, y - 46, 7, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
        g.strokeStyle = s.echo === 1 ? '#ff6a55' : '#8af0ff';
        g.lineWidth = 3;
        g.stroke();
        if (s.echo === 1 && this.time % 30 < 18) { g.fillStyle = '#ff4a36'; g.beginPath(); g.arc(x, y - 46, 3.4, 0, 7); g.fill(); }
        if (s.echo === 2) { g.fillStyle = '#8af0ff'; g.beginPath(); g.moveTo(x - 2, y - 49); g.lineTo(x + 3.6, y - 46); g.lineTo(x - 2, y - 43); g.fill(); }
      }
    },

    // Kipinä as the recorder remembers it.
    drawEcho(s) {
      if (s.echo !== 2) return;
      const g = this.g;
      const [px, py] = this.echoWas || [s.echoX, s.echoY];
      const moved = Math.abs(s.echoX - px);
      if (this.echoTime !== this.time) { this.echoTime = this.time; this.echoWas = [s.echoX, s.echoY]; this.echoMoves = moved > 0.4 && moved < 20; this.echoRun = (this.echoRun || 0) + (moved < 20 ? moved : 0); }
      const how = s.echoHow;
      const name = how & 4 ? 'cling' : !(how & 2) ? 'apex' : this.echoMoves ? K.RUN[Math.floor(this.echoRun / 8.5) % K.RUN.length] : 'idle1';
      const [ax, ay] = K.HERO[name];
      const x = s.echoX + 5;
      const y = s.echoY + 14;
      this.glow(x, y - 8, 30, 'rgba(90,220,255,.45)');
      g.globalCompositeOperation = 'lighter';
      K.sprite(g, this.white, name, x, y, K.HERO_SCALE, how & 1 ? 1 : -1, ax, ay, { alpha: 0.26 });
      g.globalCompositeOperation = 'source-over';
      K.sprite(g, this.art.images.sprites, name, x, y, K.HERO_SCALE, how & 1 ? 1 : -1, ax, ay, { alpha: 0.45 + 0.1 * Math.sin(this.time * 0.3) });
    },

    drawWheel(s) {
      const m = this.engine.wheel;
      const x = m.col * 16 + 8;
      const y = m.row * 16 + 17;
      if (this.sees(x - 30, y - 50, 60, 50)) {
        const on = s.wave > 0;
        if (on) this.glow(x, y - 24, 60, 'rgba(255,180,90,.4)');
        // One bulb for each wave still to come through.
        for (let i = 0; i < 3 && on; i++) {
          this.g.beginPath();
          this.g.arc(x - 12 + i * 12, y - 60, 4, 0, 7);
          this.g.fillStyle = s.wave > i + 1 ? '#ffe08a' : s.wave === i + 1 && this.time % 30 < 18 ? '#ff6a55' : '#27323f';
          this.g.fill();
          this.g.lineWidth = 1.6;
          this.g.strokeStyle = K.INK;
          this.g.stroke();
        }
        this.place(on ? 'wheel1' : 'wheel0', x + (on ? Math.sin(this.time * 1.7) * 0.5 : 0), y, { wide: on ? 47 : 44 });
      }
      if (s.wave !== 4) return;
      // Three parcels to choose from.
      const g = this.g;
      let best = null;
      [11, 15, 19].forEach((c, i) => {
        const ox = (30 + c) * 16 + 8;
        const oy = 14 * 16 + 1 + Math.sin(this.time * 0.06 + i * 2) * 2;
        const what = K.STICKERS[s.offers[i]];
        g.save();
        g.translate(ox, oy);
        g.rotate(this.time * 0.01 + i);
        g.fillStyle = `${what.color}44`;
        for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(0, 0); g.lineTo(-6, -36); g.lineTo(6, -36); g.fill(); }
        g.restore();
        this.glow(ox, oy, 34, `${what.color}66`);
        this.place(s.offers[i] === 6 ? 'nuts' : `sticker${s.offers[i]}`, ox, oy, { high: 22, mid: true });
        const far = Math.abs(s.x + 5 - ox);
        if (!best || far < best.far) best = { far, ox, oy, what };
      });
      this.text(best.what.name, best.ox, best.oy - 32, 13 * Math.sqrt(this.small), best.what.color);
      this.text(best.what.text, best.ox, best.oy - 20, 8.6 * Math.sqrt(this.small));
    },

    // The courier who got here first.
    drawOldFox(s) {
      const i = this.engine.finds.findIndex((f) => f.what === 'L');
      const m = this.engine.finds[i];
      const x = m.col * 16 + 8;
      const y = m.row * 16 + 17;
      if (!this.sees(x, y - 40, 0, 40)) return;
      const k = 0.5 + 0.5 * Math.sin(this.time * 0.03);
      this.place('oldFox', x, y, { high: 25 });
      this.glow(x - 3, y - 4, 26 + 6 * k, `rgba(255,190,90,${0.35 + 0.2 * k})`);
      if (!(s.taken & (1 << i))) this.place('envelope', x + 14, y - 26 + Math.sin(this.time * 0.05) * 2, { wide: 14, mid: true });
    },

    // The stuck valve is the last one. Once the water is out they are all turned.
    drawValves(s) {
      const done = !!(s.abilities & 262144);
      this.engine.valves.forEach((m, i) => {
        const x = m.col * 16 + 8;
        const y = m.row * 16 + 17;
        if (!this.sees(x - 40, y - 60, 80, 60)) return;
        const open = done || (s.flood && (i === 3 || s.valves & (1 << i)));
        const since = this.turned?.nth === i ? this.time - this.turned.at : 99;
        const shake = since < 24 ? Math.sin(since * 1.4) * (1 - since / 24) * 1.6 : 0;
        const wanted = s.flood ? !open : i === 3 && !done;
        if (wanted) this.glow(x, y - 20, 36 + 5 * Math.sin(this.time * 0.12), 'rgba(255,110,80,.42)');
        this.place(open ? 'valve1' : 'valve0', x + shake, y, { high: 42 });
        if (i !== 3 || !s.flood) return;
        // The burst pipe.
        this.fx.add(2, () => ({ kind: 'dot', x: x + 6, y: y - 12, vx: 1 + Math.random() * 2.4, vy: -1.6 - Math.random() * 1.6, fall: 0.14, size: 1.4 + Math.random(), life: 26, color: Math.random() < 0.5 ? '#bff4ec' : '#5cc7bd' }));
      });
    },

    drawClock(s) {
      const m = this.engine.clock;
      const x = m.col * 16 + 8;
      const y = m.row * 16 + 17;
      if (!this.sees(x - 40, y - 80, 80, 80)) return;
      const late = s.shift && s.shift < 600;
      if (s.shift) this.glow(x, y - 30, 58, late && this.time % 30 < 15 ? 'rgba(255,90,60,.5)' : 'rgba(255,200,110,.4)');
      this.place(late ? 'clock1' : 'clock0', x + (late ? Math.sin(this.time * 1.9) * 0.7 : 0), y, { high: 52 });
    },

    // ── In front ───────────────────────────────────────────────────────────

    drawHeat(s) {
      if (!s.heat) return;
      const g = this.g;
      const r = K.RECTS[12];
      const y = s.heat;
      const cam = this.cam;
      const far = Math.max(0, Math.min(1, 1 - (y - cam.y - 225) / 200));
      if (y > cam.y + 225) {
        const below = g.createLinearGradient(0, cam.y + 225, 0, cam.y + 130);
        below.addColorStop(0, `rgba(255,110,40,${0.5 * far})`);
        below.addColorStop(1, 'rgba(255,110,40,0)');
        g.fillStyle = below;
        g.fillRect(r.x, cam.y + 130, r.w, 95);
        return;
      }
      g.save();
      g.beginPath();
      g.rect(r.x, r.y, r.w, r.h);
      g.clip();
      const haze = g.createLinearGradient(0, y - 90, 0, y);
      haze.addColorStop(0, 'rgba(255,120,40,0)');
      haze.addColorStop(1, 'rgba(255,140,50,.55)');
      g.fillStyle = haze;
      g.fillRect(r.x, y - 90, r.w, 90);
      for (const [lift, color, speed] of [[7, 'rgba(255,190,90,.75)', 0.05], [2, '#ff8a35', 0.035], [-6, '#d8431f', 0.026]]) {
        g.beginPath();
        g.moveTo(r.x, y + 400);
        for (let x = r.x; x <= r.x + r.w; x += 12) g.lineTo(x, y - lift + Math.sin(x * 0.045 + this.time * speed * 2) * 5 + Math.sin(x * 0.11 - this.time * speed * 3) * 3);
        g.lineTo(r.x + r.w, y + 400);
        g.closePath();
        g.fillStyle = color;
        g.fill();
      }
      g.restore();
      if (this.time % 3 === 0) this.fx.burst(cam.x + Math.random() * 400, y, 1, 1.4, ['#ffd257', '#ff8a3a'], 2, -0.06, 50);
    },

    // The bilge fills up. When it is over the water runs out faster than it came.
    drawFlood(s) {
      const r = K.RECTS[17];
      const floor = r.y + 15 * 16;
      if (s.flood) this.water = s.flood;
      else if (this.water && s.room === 17) { this.water += 2.6; if (this.water > floor + 20) this.water = 0; } else this.water = 0;
      const y = this.water;
      if (!y || y > floor + 12) return;
      const g = this.g;
      const [left, right] = [Math.max(r.x + 32, this.cam.x - 4), Math.min(r.x + r.w - 32, this.cam.x + 404)];
      const wave = (x, k) => Math.sin(x * 0.05 + this.time * 0.05 * k) * 1.7 + Math.sin(x * 0.13 - this.time * 0.07 * k) * 1.1;
      g.save();
      g.beginPath();
      g.rect(r.x + 32, r.y, r.w - 64, 15 * 16);
      g.clip();
      for (const [lift, color, k] of [[3, 'rgba(120,226,208,.34)', 0.7], [0, 'rgba(30,132,128,.52)', 1]]) {
        g.beginPath();
        g.moveTo(left, floor + 4);
        for (let x = left; x <= right; x += 8) g.lineTo(x, y - lift + wave(x, k));
        g.lineTo(right, floor + 4);
        g.closePath();
        g.fillStyle = color;
        g.fill();
      }
      g.beginPath();
      for (let x = left; x <= right; x += 8) g.lineTo(x, y + wave(x, 1));
      g.strokeStyle = '#d8fff4';
      g.lineWidth = 1.6;
      g.stroke();
      g.restore();
      if (this.time % 9 === 0) this.fx.burst(left + Math.random() * (right - left), y + 14 + Math.random() * 30, 1, 0.4, ['#bff4ec'], 1.6, -0.05, 26);
    },

    // What was left behind at the long window goes round and round, and the cracks wait in the glass.
    drawWindow(s) {
      const r = K.RECTS[19];
      if (!this.sees(r.x, r.y, r.w, r.h)) return;
      const t = this.time;
      for (const [name, col, row, high, k] of ADRIFT) {
        const x = r.x + col * 16 + Math.sin(t * 0.006 * k + col) * 14;
        const y = r.y + row * 16 + Math.cos(t * 0.008 * k + row) * 9;
        if (this.sees(x - 30, y - 30, 60, 60)) this.place(name, x, y, { high, mid: true, turn: Math.sin(t * 0.004 * k + col * 2) * 0.7, alpha: 0.8 });
      }
      const done = !!(s.abilities & 1048576);
      this.engine.cracks.forEach((m, i) => {
        const x = m.col * 16 + 8;
        const y = m.row * 16 + 8;
        if (!this.sees(x - 50, y - 50, 100, 100)) return;
        const shut = done || s.sealed & (1 << i);
        const since = this.welded?.nth === i ? t - this.welded.at : 999;
        if (!shut && s.air) this.glow(x, y, 40 + 6 * Math.sin(t * 0.16), 'rgba(150,200,255,.5)');
        if (since < 150) this.glow(x, y, 44, `rgba(255,150,60,${0.6 * (1 - since / 150)})`);
        const shake = !shut && s.air ? Math.sin(t * 1.7) * 0.5 : 0;
        this.place(shut ? 'crack1' : 'crack0', x + shake, y, { high: 38, mid: true });
      });
    },

    // The air on its way out: streaks and frost, all drawn to the open cracks.
    drawWind(s) {
      if (!s.air || s.room !== 19) return;
      this.engine.cracks.forEach((m, i) => {
        if (s.sealed & (1 << i)) return;
        const x = m.col * 16 + 8;
        const y = m.row * 16 + 8;
        if (!this.sees(x - 130, y - 130, 260, 260)) return;
        this.fx.add(1, () => {
          const a = Math.random() * 7;
          const far = 50 + Math.random() * 75;
          const life = 26;
          return { kind: 'dot', x: x + Math.cos(a) * far, y: y + Math.sin(a) * far, vx: (-Math.cos(a) * far) / life, vy: (-Math.sin(a) * far) / life, drag: 1, size: 0.8 + Math.random() * 0.9, life, color: Math.random() < 0.5 ? '#ffffff' : '#bcdcff' };
        });
      });
    },

    // Where the valves or cracks are that still need somebody, at the edge of the view.
    drawWaySigns(s) {
      const wanted = s.flood ? this.engine.valves.filter((_, i) => i !== 3 && !(s.valves & (1 << i)))
        : s.air ? this.engine.cracks.filter((_, i) => !(s.sealed & (1 << i))) : [];
      const g = this.g;
      wanted.forEach((m) => {
        const x = m.col * 16 + 8;
        const y = m.row * 16 + (s.air ? 8 : -6);
        const [l, t] = [this.cam.x + 16, this.cam.y + 52];
        const [w, h] = [K.VIEW_W - 32, K.VIEW_H - 74];
        const px = Math.min(l + w, Math.max(l, x));
        const py = Math.min(t + h, Math.max(t, y));
        if (px === x && py === y) return;
        const way = Math.atan2(y - py, x - px);
        const k = Math.sqrt(this.small);
        g.save();
        g.translate(px, py);
        g.rotate(way);
        g.beginPath();
        g.moveTo(15 * k, 0);
        g.lineTo(6 * k, -7 * k);
        g.lineTo(6 * k, 7 * k);
        g.closePath();
        g.fillStyle = '#ff6a55';
        g.strokeStyle = K.INK;
        g.lineWidth = 1.8;
        g.fill();
        g.stroke();
        g.restore();
        this.place(s.air ? 'crack0' : 'valve0', px, py, { high: 21 * k, mid: true });
      });
    },

    // Lamplight, laid over the dark.
    drawLamplight(s) {
      this.engine.lamps.forEach((m, i) => {
        const lit = this.lampLight[i];
        if (lit < 0.03) return;
        const [x, y] = this.lampAt(m);
        if (!this.sees(x - 130, y - 130, 260, 260)) return;
        const breath = 1 + Math.sin(this.time * 0.04 + i) * 0.03;
        this.glow(x, y, 124 * breath, `rgba(255,186,92,${0.27 * lit})`);
        this.glow(x, y, 34, `rgba(255,224,150,${0.5 * lit})`);
      });
    },

    // The button to press, over whatever a spark would work on.
    drawPrompt(s) {
      if (!s.near || s.dead || this.hidePrompt) return;
      const g = this.g;
      const k = Math.sqrt(this.small);
      const what = String.fromCharCode(s.near);
      const lift = { l: 58, N: 65, R: 64, Q: 66, V: 58, C: 70, A: 34, g: 66, '%': 58, W: 66 }[what] || 50;
      const bed = what === 'g' ? this.engine.beds.findIndex((m) => near(m.col * 16 + 8, s.nearX, 9)) : -1;
      const x = what === 'N' ? s.nearX + KIOSK.aside : bed >= 0 ? bedX(this.engine.beds[bed], bed) : s.nearX;
      const y = s.nearY + 8 - lift + Math.sin(this.time * 0.1) * 1.2;
      const size = 10 * k;
      const taught = this.lesson?.id === 'spark' || this.lesson?.id === 'run';
      g.font = `${size}px Bangers, Impact, sans-serif`;
      const wide = Math.max(size * 1.5, g.measureText(this.keyName('spark')).width + size);
      const cost = s.abilities & 128 ? 2 : 3;
      const able = what !== 'l' || s.charge >= cost;
      if (what === 'W' && !s.done) this.text('Deliver the letter', x, y - size * 1.7, size * 1.1);
      g.strokeStyle = K.INK;
      if (!taught) {
        g.beginPath();
        g.roundRect(x - wide / 2, y - size * 0.75, wide, size * 1.5, 4);
        g.fillStyle = able ? '#fdf6e3' : '#7d8790';
        g.fill();
        g.strokeStyle = K.INK;
        g.lineWidth = 1.8;
        g.stroke();
        g.fillStyle = K.INK;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(this.keyName('spark'), x, y + size * 0.06);
      }
      if (what !== 'l') return;
      // What the lamp costs, in bits of static.
      for (let i = 0; i < cost; i++) {
        const bx = x + (i - (cost - 1) / 2) * 7;
        g.beginPath();
        g.arc(bx, y + size * 1.25, 2.2, 0, 7);
        g.fillStyle = s.charge > i ? '#8af0ff' : '#2a3440';
        g.fill();
        g.lineWidth = 1.2;
        g.stroke();
      }
    },

    // A sign that shows a move, with its key, pointing at the place where it is needed.
    drawLesson() {
      const m = this.lesson;
      if (!m) return;
      const g = this.g;
      const size = 11 * Math.sqrt(this.small) * (this.small > 1.4 ? 1.12 : 1);
      const pop = Math.min(1, (m.age + 1) / 7);
      g.save();
      g.font = `${size}px Bangers, Impact, sans-serif`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.lineJoin = 'round';
      const parts = m.text.split(/(\{\w+\})/).filter(Boolean).map((t) => {
        const key = /^\{(\w+)\}$/.exec(t);
        const text = key ? this.keyName(key[1]) : t.trim();
        const wide = g.measureText(text).width;
        return { key: !!key, text, wide: key ? Math.max(wide + size * 0.8, size * 1.45) : wide };
      });
      const gap = size * 0.4;
      const wide = parts.reduce((n, p) => n + p.wide + gap, -gap) / 2 + size * 0.7;
      const high = size * 1.05;
      const cx = Math.min(Math.max(m.x, this.cam.x + wide + 5), this.cam.x + K.VIEW_W - wide - 5);
      const cy = (m.under ? m.y + high + 11 : Math.max(m.y - high - 9, this.cam.y + high + 30)) + Math.sin(this.time * 0.09) * 1.6;
      m.box = [cx - wide - this.cam.x, cy - high - this.cam.y, wide * 2, high * 2];
      g.translate(cx, cy);
      g.scale(pop, pop);
      const tip = Math.min(Math.max(m.x - cx, -wide + 9), wide - 9);
      g.beginPath();
      g.roundRect(-wide, -high, wide * 2, high * 2, 4);
      // The same way round as the box, see drawBubble.
      if (m.under) {
        g.moveTo(tip - 6, 1 - high);
        g.lineTo(tip, -high - 9);
        g.lineTo(tip + 6, 1 - high);
      } else {
        g.moveTo(tip + 6, high - 1);
        g.lineTo(tip, high + 9);
        g.lineTo(tip - 6, high - 1);
      }
      g.strokeStyle = K.INK;
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#ffd23f';
      g.fill();
      let x = -wide + size * 0.7;
      for (const p of parts) {
        if (p.key) {
          const press = this.time % 60 < 12 ? size * 0.12 : 0;
          g.beginPath();
          g.roundRect(x, -size * 0.72 + size * 0.14, p.wide, size * 1.44, 3.5);
          g.fillStyle = K.INK;
          g.fill();
          g.beginPath();
          g.roundRect(x, -size * 0.76 + press, p.wide, size * 1.4, 3.5);
          g.fillStyle = '#ffffff';
          g.fill();
          g.lineWidth = 1.5;
          g.stroke();
          g.fillStyle = K.INK;
          g.fillText(p.text, x + (p.wide - g.measureText(p.text).width) / 2, press);
        } else {
          g.fillStyle = K.INK;
          g.fillText(p.text, x, size * 0.05);
        }
        x += p.wide + gap;
      }
      g.restore();
    },

    // The Stoker's fire, in the box where it burns. As Foe.breath in engine/foes.blood.
    drawBreath(f) {
      if (f.state !== 5 || f.clock < 5) return;
      const g = this.g;
      const long = Math.min(f.clock * 6, 86);
      const x0 = f.x + 17 + f.face * 15;
      const y0 = f.y + 36 - 13;
      for (const [size, color] of [[1, '#d8431f'], [0.72, '#ff8a35'], [0.42, '#ffe08a']]) {
        g.fillStyle = color;
        for (let i = 0; i < 11; i++) {
          const t = ((i / 11 + this.time * 0.045) % 1) * (long / 86);
          const r = (4 + t * 10) * size;
          g.beginPath();
          g.arc(x0 + f.face * t * 84, y0 + Math.sin(this.time * 0.4 + i * 2.1) * 4 * t, r, 0, 7);
          g.fill();
        }
      }
      this.glow(x0 + f.face * long * 0.5, y0, 70, 'rgba(255,140,50,.5)');
    },

    // A spark thrown by Kipinä, in the colours of the stickers found.
    drawSpark(o, x, y) {
      const g = this.g;
      const big = o.kind === 4 ? 1.75 : 1;
      this.glow(x, y, 26 * big, 'rgba(255,225,120,.55)');
      g.save();
      g.translate(x, y);
      g.rotate(this.time * 0.35);
      for (const [r, c] of [[7.4 * big, K.INK], [6 * big, this.sparkColor(Math.round(x + y))], [3 * big, '#fffbe6']]) {
        g.beginPath();
        for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const k = i % 2 ? r * 0.42 : r; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
        g.closePath();
        g.fillStyle = c;
        g.fill();
      }
      g.restore();
    },

    sparkColor(n) { const own = this.colors || []; return own.length ? own[Math.abs(n >> 3) % own.length] : '#ffd23f'; },
  });
}

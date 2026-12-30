// Everybody Kipinä can talk to, and what they give: Tuuli in the ice, Courier 17. Also what floats
// about at the long window, because it is made of the same stuff: things that wait for somebody.
'use strict';

{
  const near = (a, b, by) => Math.abs(a - b) < by;
  const roomOf = (x, y) => K.RECTS.findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  // The one bit for each thing that somebody gives. As in engine/body.blood.
  const G = K.GOT = { EMBER: 1 << 21, NIGHT_LIGHT: 1 << 22, STREAK: 1 << 23, BELL: 1 << 24, SPRING: 1 << 25, OIL: 1 << 26, LANTERN: 1 << 27, DYES: 1 << 28, FRIENDS: 1 << 29, WHISTLE: 1 << 30, CONFISCATED: 1 << 31 };
  const LOOSE = ['tray', 'cushion', 'seat', 'lid'];
  // The colours of the scarf, and its shadow. The first is the one Kipinä came with.
  K.SCARVES = [['#e8571f', '#a92f16'], ['#2f8fe0', '#1a5596'], ['#4fae46', '#2b6a2a'], ['#9a5fe0', '#5c3496'], ['#f07ab0', '#a8437a']];

  // Where the moth from the lantern goes: the nearest thing still lying about, those in this room first.
  K.hint = (s, engine) => {
    const x = s.x / 16;
    const y = s.y / 16;
    const here = s.room;
    const all = [];
    const add = (m, icon) => all.push({ m, icon, far: Math.hypot(m.col - x, m.row - y) + (roomOf(m.col * 16 + 8, m.row * 16) === here ? 0 : 60) });
    const could = { 3: 4, 6: 4 }; // things that need a move first
    engine.finds.forEach((f, i) => {
      if (s.taken & (1 << i) || (could[f.what] && !(s.abilities & could[f.what]))) return;
      add(f, f.what === 'L' ? 'oldFox' : K.FINDS[f.what].name);
    });
    for (const p of engine.parts) if (!(s.abilities & (p.what === 'a' ? G.SPRING : G.OIL))) add(p, p.what === 'a' ? 'mainspring' : 'oilcan');
    if (!(s.abilities & G.NIGHT_LIGHT)) add(engine.pod, 'podShut');
    if (!(s.abilities & 262144)) add(engine.valves.find((_, i) => !(s.valves & (1 << i))) || engine.bulb, 'lastbulb');
    if (!all.length) engine.lamps.forEach((m, i) => { if (!(s.lamps & (1 << i))) add(m, 'lantern'); });
    if (!all.length) return null;
    return all.reduce((a, b) => (b.far < a.far ? b : a));
  };

  Object.assign(K.Painter.prototype, {
    findFriends() {
      this.ice = K.blocks(this.engine, K.TILE.ICE);
      this.melted = 0;
      this.pet = null;
    },

    stepFriends(s) {
      this.melted = s.thawed ? Math.min(1, this.melted + 1 / 70) : 0;
      if (s.thawed && this.melted < 1 && this.time % 3 === 0) for (const d of this.ice) this.fx.add(1, () => ({ kind: 'dot', x: d.x + Math.random() * d.w, y: d.y + d.h * this.melted, vx: 0, vy: 0.5, fall: 0.1, size: 1.6, life: 22, color: '#c8f2ff' }));
      if (!(s.abilities & G.LANTERN)) { this.pet = null; return; }
      // The moth from the lantern flies ahead a little, towards whatever is nearest.
      if (!this.pet || Math.hypot(this.pet.x - s.x, this.pet.y - s.y) > 160) this.pet = { x: s.x, y: s.y - 20, face: 1 };
      if (this.time % 30 === 0) this.petHint = K.hint(s, this.engine);
      const p = this.pet;
      const to = this.petHint?.m;
      const [dx, dy] = to ? [to.col * 16 + 8 - s.x, to.row * 16 + 8 - s.y] : [0, 0];
      const far = Math.hypot(dx, dy) || 1;
      const close = to && far < 70;
      const goal = close ? [to.col * 16 + 8 + Math.sin(this.time * 0.07) * 12, to.row * 16 - 8 + Math.cos(this.time * 0.09) * 6] : [s.x + 5 + (dx / far) * 26 + Math.sin(this.time * 0.05) * 5, s.y - 13 + (dy / far) * 16 + Math.sin(this.time * 0.08) * 3];
      const vx = (goal[0] - p.x) * 0.07;
      p.x += vx;
      p.y += (goal[1] - p.y) * 0.07;
      if (Math.abs(vx) > 0.15) p.face = Math.sign(vx);
    },

    // Where somebody is who has something to say.
    whereIs(who) {
      const e = this.engine;
      if (who === 'tuuli') { const m = this.tuuliAt === 'bed' ? { col: e.pod.col + 2.6, row: e.pod.row } : e.stool; return [m.col * 16 + 8, m.row * 16 - 20]; }
      if (who === 'courier') { const m = e.finds.find((f) => f.what === 'L'); return [m.col * 16 + 8, m.row * 16 - 20]; }
      return null;
    },

    // ── Behind Kipinä ──────────────────────────────────────────────────────

    drawFriends(s) {
      const e = this.engine;
      const g = this.g;
      const [px, py] = [e.pod.col * 16 + 4, e.pod.row * 16 + 17];
      const up = !!(s.abilities & G.NIGHT_LIGHT);
      if (this.sees(px - 60, py - 60, 120, 60)) {
        this.glow(px, py - 12, 44, up ? 'rgba(150,210,255,.16)' : `rgba(150,220,255,${0.3 + 0.08 * Math.sin(this.time * 0.05)})`);
        // The same feet, whichever picture it is.
        const k = 47 / K.ATLAS.podShut[2];
        K.sprite(g, this.art.images.sprites, up ? 'podOpen' : 'podShut', px, py, k, 1, ...K.foot(up ? 'podOpen' : 'podShut'));
      }
      this.drawIce(s);
      if (up) this.drawTuuli(s);
      for (const p of e.parts) {
        const [bit, name] = p.what === 'a' ? [G.SPRING, 'mainspring'] : [G.OIL, 'oilcan'];
        const x = p.col * 16 + 8;
        const y = p.row * 16 + 7 + Math.sin(this.time * 0.05 + p.col) * 2;
        if (s.abilities & bit || !this.sees(x, y)) continue;
        this.glow(x, y, 32, p.what === 'a' ? 'rgba(130,190,255,.4)' : 'rgba(255,205,90,.4)');
        this.place(name, x, y, { high: p.what === 'a' ? 14 : 19, mid: true });
      }
    },

    // Old ice, as thick as a wall. It shrinks and drips once an ember has touched it.
    drawIce(s) {
      if (this.melted >= 1) return;
      const g = this.g;
      for (const d of this.ice) {
        if (!this.sees(d.x, d.y, d.w, d.h)) continue;
        const h = d.h * (1 - this.melted);
        const y = d.y + d.h - h;
        const [l, r] = [d.x - 1 + this.melted * 4, d.x + d.w + 1 - this.melted * 4];
        const block = new Path2D();
        block.moveTo(l, d.y + d.h + 1);
        block.lineTo(l - 1, y + 7);
        block.quadraticCurveTo(l + 1, y - 1, l + (r - l) * 0.35, y);
        block.quadraticCurveTo(l + (r - l) * 0.7, y - 3, r, y + 4);
        block.lineTo(r + 1, d.y + d.h + 1);
        block.closePath();
        const cold = g.createLinearGradient(l, y, r, d.y + d.h);
        cold.addColorStop(0, 'rgba(236,252,255,.96)');
        cold.addColorStop(0.45, 'rgba(158,218,244,.9)');
        cold.addColorStop(1, 'rgba(92,162,212,.92)');
        g.fillStyle = cold;
        g.fill(block);
        g.save();
        g.clip(block);
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.moveTo(l + 3 + i * 4, y + 4 + i * 7);
          g.lineTo(l + 8 + i * 3, y + 13 + i * 8);
          g.lineTo(l + 4 + i * 4, y + 19 + i * 8);
          g.stroke();
        }
        g.fillStyle = 'rgba(255,255,255,.5)';
        g.fillRect(l + 2, y, 2.4, h);
        g.restore();
        g.strokeStyle = K.INK;
        g.lineWidth = 1.6;
        g.stroke(block);
        this.glow((l + r) / 2, y + h / 2, 30, 'rgba(160,225,255,.22)');
        // It glitters, so that somebody wonders about it.
        const spot = Math.floor(this.time / 24);
        const wink = Math.sin((Math.PI * (this.time % 24)) / 12);
        if (wink > 0) this.glint(l + 3 + K.hash(spot, 1) * (r - l - 6), y + 4 + K.hash(spot, 2) * (h - 8), 5 * wink);
      }
    },

    glint(x, y, size) {
      const g = this.g;
      g.fillStyle = '#ffffff';
      g.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? size * 0.16 : size; g.lineTo(x + Math.cos((i * Math.PI) / 4) * r, y + Math.sin((i * Math.PI) / 4) * r); }
      g.fill();
    },

    // First she climbs out of bed. From then on she sits at the post office and helps, more or less.
    drawTuuli(s) {
      const e = this.engine;
      const k = 27.5 / K.ATLAS.tuuliWave[3];
      const since = this.wokeUp ? this.time - this.wokeUp : 9999;
      if (this.tuuliAt !== 'bed' || (s.room !== 5 && since > 200)) this.tuuliAt = since < 900 && s.room === 5 ? 'bed' : 'post';
      const [x, y] = this.tuuliAt === 'bed' ? [(e.pod.col + 3.1) * 16, e.pod.row * 16 + 17] : [e.stool.col * 16 + 8, e.stool.row * 16 + 17];
      if (!this.sees(x - 20, y - 40, 40, 40)) return;
      const talks = this.fx.bubbles.some((b) => b.who === 'tuuli');
      const name = this.tuuliAt === 'bed' ? (since < 110 ? 'tuuliYawn' : talks || since < 300 ? 'tuuliLamp' : 'tuuliWave') : talks ? ((this.time >> 5) % 3 === 2 ? 'tuuliLaugh' : 'tuuliTalk') : this.time % 420 > 360 ? 'tuuliLaugh' : 'tuuli';
      const face = this.tuuliAt === 'bed' ? Math.sign(s.x - x) || 1 : 1;
      K.sprite(this.g, this.art.images.sprites, name, x, y, k, face, ...K.foot(name), { tall: 1 + Math.sin(this.time * 0.06) * 0.01 });
      this.glow(x, y - 16, 34, 'rgba(255,215,120,.22)');
    },

    // The courier who got here first. The letter floats beside it until somebody takes it.
    drawOldFox(s) {
      const i = this.engine.finds.findIndex((f) => f.what === 'L');
      const m = this.engine.finds[i];
      const x = m.col * 16 + 8;
      const y = m.row * 16 + 17;
      if (!this.sees(x, y - 40, 0, 40)) return;
      const awake = !!(s.abilities & G.STREAK);
      const k = 0.5 + 0.5 * Math.sin(this.time * 0.03);
      const since = this.stirred ? this.time - this.stirred.at : 999;
      const shiver = since < 70 && !awake ? Math.sin(since * 1.1) * 0.9 * (1 - since / 70) : 0;
      const high = 25 * (awake ? K.ATLAS.oldFoxHi[3] / K.ATLAS.oldFox[3] : 1);
      this.place(awake ? 'oldFoxHi' : 'oldFox', x + shiver, y, { high, tall: awake ? 1 + Math.sin(this.time * 0.07) * 0.012 : 1, face: awake && s.x < x ? -1 : 1 });
      this.glow(x - 3, y - 4, awake ? 40 : 26 + 6 * k, `rgba(255,190,90,${0.35 + 0.2 * k})`);
      if (!(s.taken & (1 << i))) { this.place('envelope', x + 14, y - 26 + Math.sin(this.time * 0.05) * 2, { wide: 14, mid: true }); return; }
      // What it would take to wake it, in pictures: what is there already is in colour.
      if (awake || !near(s.x, x, 120)) return;
      const bob = Math.sin(this.time * 0.05) * 1.2;
      [['bell', G.BELL], ['mainspring', G.SPRING], ['oilcan', G.OIL]].forEach(([name, bit], n) => {
        const own = !!(s.abilities & bit);
        const [bx, by] = [x - 20 + n * 20, y - 45 + bob];
        const g = this.g;
        g.beginPath();
        g.arc(bx, by, 9, 0, 7);
        g.fillStyle = own ? '#fff3c4' : 'rgba(18,26,44,.82)';
        g.fill();
        g.strokeStyle = own ? '#d9a441' : '#7d8aa0';
        g.lineWidth = 1.3;
        g.stroke();
        const a = K.ATLAS[name];
        const size = 13 / Math.max(a[2], a[3]);
        K.sprite(g, own ? this.art.images.sprites : this.shade, name, bx, by, size, 1, ...K.mid(name));
        if (!own) { g.globalAlpha = 0.5; K.sprite(g, this.white, name, bx, by, size, 1, ...K.mid(name)); g.globalAlpha = 1; }
      });
    },

    // ── In front ───────────────────────────────────────────────────────────

    drawPet() {
      const p = this.pet;
      if (!p) return;
      const name = ['moth1', 'moth2', 'moth3', 'moth2'][(this.time >> 2) % 4];
      this.glow(p.x, p.y, 22, 'rgba(255,220,140,.4)');
      K.sprite(this.g, this.art.images.sprites, name, p.x, p.y, 0.085, p.face, ...K.FOES[4].at[name], { turn: K.MOTH[name][2] });
    },

    // What was not tied down at the long window. It can be pushed, carried and pressed over a crack.
    // Whatever is being carried is drawn behind Kipinä, the rest in front.
    drawLoose(s, carried) {
      s.loose.forEach((o, i) => {
        if ((s.holding === i + 1) !== carried) return;
        if (!o.x || !this.sees(o.x - 20, o.y - 20, 40, 40)) return;
        const held = s.holding === i + 1;
        const was = this.looseWas?.[i];
        const speed = was ? o.x - was.x : 0;
        this.looseTurn ??= [0.2, -0.4, 0.9, -0.2];
        if (this.looseTime !== this.time) this.looseTurn[i] += held || o.plugs ? -this.looseTurn[i] * 0.2 : 0.004 + speed * 0.03;
        if (!o.plugs) this.glow(o.x, o.y, held ? 30 : 25, `rgba(255,226,150,${held ? 0.42 : 0.3 + 0.1 * Math.sin(this.time * 0.08 + i)})`);
        this.place(LOOSE[i], o.x, o.y, { high: o.plugs ? 27 : 23, mid: true, turn: this.looseTurn[i] });
        if (!o.plugs) return;
        // The air holds it against the glass, and frost grows round it.
        const g = this.g;
        g.strokeStyle = 'rgba(235,250,255,.8)';
        g.lineWidth = 1;
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2 + i;
          g.beginPath();
          g.moveTo(o.x + Math.cos(a) * 14, o.y + Math.sin(a) * 14);
          g.lineTo(o.x + Math.cos(a) * (17 + 3 * K.hash(k, i)), o.y + Math.sin(a) * (17 + 3 * K.hash(k, i)));
          g.stroke();
        }
      });
      if (!carried && this.looseTime !== this.time) { this.looseTime = this.time; this.looseWas = s.loose; }
    },
  });
}

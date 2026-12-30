// How Kipinä goes out and is lit again. The light leaves the tail, one spark of it runs through the cables of
// the ship to the last charging station, and there it draws the fox anew. The rules only count the frames:
// see FIRST_DEATH and FIRST_WAKING in engine/game.blood. The first time takes longer than the ones after it.
'use strict';

{
  const smooth = (v) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
  const first = (s) => s.deaths < 2;
  const DYING = (s) => (first(s) ? 150 : 92);
  const WAKING = (s) => (first(s) ? 120 : 62);
  // Frames since the last bulb broke, and how much of the waking up is done.
  K.fallen = (s) => DYING(s) - s.dead;
  K.woken = (s) => (s.waking ? 1 - s.waking / WAKING(s) : 1);
  // How well the tail has caught fire again.
  K.caught = (s) => smooth((K.woken(s) - 0.76) / 0.24);
  // Frames of falling down before the spark sets off.
  const LEAVES = (s) => (first(s) ? 58 : 36);
  const [HEAT, WATER, SPIKES, GUARDIAN, WIND] = [1, 2, 3, 4, 5];
  // The parts of waking up: the spark comes in, the station draws the fox, the eyes open, it shakes itself.
  const [COMES, DRAWN, OPENS, SHAKES] = [0.2, 0.5, 0.62, 0.8];

  Object.assign(K.Painter.prototype, {
    // How far the eyes are open, from 0 to 1.
    lids(s) {
      if (s.dead) {
        const f = K.fallen(s);
        return f < 7 ? 1 : f < 30 ? (K.hash(f >> 1, 3) > f / 32 ? 0.7 - f / 60 : 0) : 0;
      }
      const w = K.woken(s);
      return w < DRAWN ? 0 : w < OPENS ? smooth((w - DRAWN) / (OPENS - DRAWN)) * (w > 0.555 && w < 0.575 ? 0 : 1) : 1;
    },

    stepWake(s) {
      if (s.dead) {
        const f = K.fallen(s);
        if (f <= 1 || !this.end) this.end = { x: s.x + 5, y: s.y + 14, face: s.face, floor: this.floorUnder(s.x + 5, s.y + 14), how: s.how, wet: s.wet };
        const e = this.end;
        const at = this.fallOf(s);
        if (e.how === WATER && f % 5 === 0 && f < 60) this.fx.add(1, () => ({ kind: 'bubble', x: e.x + at.dx + e.face * 5 + (Math.random() - 0.5) * 4, y: e.y + at.dy - 12, vx: 0, vy: -0.7 - Math.random() * 0.5, drag: 1, size: 1 + Math.random() * 1.6, life: 44, color: '#d8fbff' }));
        if (e.how === HEAT && f % 4 === 0 && f < 70) this.fx.smoke(e.x + (Math.random() - 0.5) * 12, e.y + at.dy - 6, 1, '#3d3a40');
        if (e.how !== WATER && f > 8 && f < 34 && f % 6 === 0) this.fx.burst(e.x + at.dx, e.y + at.dy - 8, 2, 1.5, ['#ffd257', '#ff9b3a'], 1.2, 0.1, 22);
        // It comes down with a thud.
        if (f === at.lands) { this.fx.puff(e.x + at.dx, e.floor, 6, 14, '#9a9188'); this.onStop?.('land'); }
        if (f === LEAVES(s)) this.onStop?.('cable');
      } else if (s.waking) {
        const w = K.woken(s);
        const past = (at) => w >= at && (this.wokenWas ?? 0) < at;
        const [x, y] = [s.x + 5, s.y + 14];
        if (past(COMES)) { this.onStop?.('hum'); this.fx.bump(2.4); this.fx.ring(x, y - 10, 26, '#ffe08a', 16); this.jolt = this.time; }
        if (w > COMES && w < DRAWN && this.time % 2) { const at = this.scan(s); this.fx.add(1, () => ({ kind: 'dot', x: at, y: y - Math.random() * 20, vx: (Math.random() - 0.5) * 1.2, vy: -0.4 - Math.random(), drag: 0.96, fall: 0.02, size: 1.1, life: 18, color: Math.random() < 0.5 ? '#ffffff' : '#ffd257' })); }
        if (past(DRAWN + 0.02)) this.onStop?.('blink');
        if (past(OPENS)) { this.onStop?.('shiver'); this.fx.burst(x, y - 10, first(s) ? 16 : 9, 2, ['#ffd257', '#ffffff', '#d9d2c4'], 1.2, 0.09, 26); }
        if (past(SHAKES)) { this.onStop?.('catches'); this.fx.ring(x - s.face * 9, y - 9, 30, '#ffb347', 20); }
        this.wokenWas = w;
        return;
      } else this.end = null;
      this.wokenWas = 0;
    },

    floorUnder(x, y) {
      let row = Math.floor((y - 2) / 16);
      const T = K.TILE;
      while (row < K.MAP_H && ![T.HULL, T.SLICK, T.LEDGE, T.SPIKES].includes(this.engine.tile(Math.floor(x / 16), row))) row++;
      const at = row * 16;
      return at - y > 260 ? y : Math.max(y, at);
    },

    // Where the body is on its way down, away from the place where the last bulb broke.
    fallOf(s) {
      const e = this.end || { how: s.how, face: s.face, y: 0, floor: 0 };
      const f = K.fallen(s);
      const drop = Math.max(0, e.floor - e.y);
      const lands = Math.ceil(Math.sqrt(drop / 0.16));
      if (e.how === WATER) return { pose: f < 16 ? 'hurt' : 'tread', dx: 0, dy: Math.min(drop, f * 0.24), turn: Math.sin(f * 0.05) * 0.5 + f * 0.008, lands: -1 };
      // Out of the long window, turning, and smaller and smaller.
      if (e.how === WIND) return { pose: f < 10 ? 'hurt' : 'tuck', dx: e.face * f * 0.7, dy: -f * 0.5, turn: f * 0.13, size: Math.max(0.05, 1 - f / 74), lands: -1 };
      if (e.how === GUARDIAN) {
        // Thrown back, end over end.
        const t = Math.min(1, f / 26);
        const far = -e.face * 34 * t * (this.engine.tile(Math.floor((e.x - e.face * 34) / 16), Math.floor((e.y - 8) / 16)) ? 0.25 : 1);
        return { pose: f < 26 ? 'hurt' : 'off', dx: far, dy: Math.min(drop, f * f * 0.12) - Math.sin(t * Math.PI) * 20, turn: f < 26 ? -t * Math.PI * 2 : 0, lands: 26 };
      }
      const down = Math.min(drop, f * f * 0.16);
      if (e.how === SPIKES) return { pose: f < 18 ? 'hurt' : 'off', dx: 0, dy: down - Math.abs(Math.sin(Math.min(f, 24) / 24 * Math.PI)) * 13, turn: 0, lands: 24 };
      return { pose: f < 9 || down < drop ? 'hurt' : f < Math.max(lands, 9) + 22 ? 'sink' : 'off', dx: 0, dy: down, turn: 0, lands: drop > 6 ? lands : 9 + 22, burnt: e.how === HEAT ? Math.min(0.72, f / 40) : 0 };
    },

    wakingPose(s) { const w = K.woken(s); return w < OPENS ? 'rise' : 'idle1'; },

    // Where the light is that draws the fox, from the tip of its tail to its ears.
    scan(s) { const t = smooth((K.woken(s) - COMES) / (DRAWN - COMES)); return s.x + 5 + s.face * (-24 + 42 * t); },

    // While it is being drawn only the part that is done can be seen. Answers whether there is anything to see.
    clipWaking(s, py) {
      const w = K.woken(s);
      if (w < COMES) return false;
      if (w >= DRAWN) return true;
      const g = this.g;
      const at = this.scan(s);
      const from = s.x + 5 - s.face * 44;
      g.beginPath();
      g.rect(Math.min(from, at), py - 60, Math.abs(at - from), 80);
      g.clip();
      return true;
    },

    // The line of light at the front of the drawing.
    drawScan(s, py) {
      const w = K.woken(s);
      if (w < COMES || w >= DRAWN) return;
      const at = this.scan(s);
      const g = this.g;
      g.fillStyle = 'rgba(255,246,214,.95)';
      g.fillRect(at - 0.6, py - 25, 1.2, 26);
      this.glow(at, py - 12, 22, 'rgba(255,214,120,.75)');
    },

    // ── The spark in the cables ────────────────────────────────────────────

    // Its way through the ship: along the decks, as cables go.
    cableWay(s) {
      const p = this.engine.stations[s.pod] || this.engine.start41;
      const from = [this.end.x, this.end.y];
      const to = [p.col * 16 + 8, p.row * 16 + 12];
      const deck = (y, up) => (up ? Math.floor(y / 272) : Math.ceil(y / 272)) * 272;
      const y = Math.abs(from[1] - to[1]) < 40 ? from[1] + 26 : from[1] < to[1] ? deck(from[1], false) : deck(from[1], true);
      return [from, [from[0], y], [to[0], y], to];
    },

    // The dark ship from the side, with one spark on its way.
    drawCables(s) {
      let t; let fade;
      const f = K.fallen(s);
      if (s.dead) {
        const leaves = LEAVES(s);
        if (f < leaves || !this.end) return;
        t = (f - leaves) / (DYING(s) - leaves);
        fade = Math.min(1, (f - leaves) / 12);
      } else return;
      const g = this.g;
      const k = 0.112;
      const [left, top] = [this.cam.x + (K.VIEW_W - 2880 * k) / 2, this.cam.y + (K.VIEW_H - 1632 * k) / 2];
      const at = ([x, y]) => [left + x * k, top + y * k];
      g.save();
      g.globalAlpha = fade;
      g.fillStyle = 'rgba(3,5,14,.9)';
      g.fillRect(this.cam.x - 20, this.cam.y - 20, 440, 270);
      g.lineJoin = g.lineCap = 'round';
      K.RECTS.forEach((r, i) => {
        const known = s.seen & (1 << i);
        const [x, y] = at([r.x, r.y]);
        g.strokeStyle = known ? 'rgba(96,150,186,.55)' : 'rgba(70,90,120,.16)';
        g.lineWidth = known ? 1 : 0.7;
        g.strokeRect(x + 1.2, y + 1.2, r.w * k - 2.4, r.h * k - 2.4);
      });
      this.engine.lamps.forEach((m, i) => { if (!(s.lamps & (1 << i))) return; const [x, y] = at([m.col * 16, m.row * 16]); g.fillStyle = 'rgba(255,205,110,.8)'; g.beginPath(); g.arc(x, y, 1.1, 0, 7); g.fill(); });
      const way = this.cableWay(s).map(at);
      const long = way.slice(1).map((p, i) => Math.hypot(p[0] - way[i][0], p[1] - way[i][1]));
      const all = long.reduce((a, b) => a + b, 0);
      const point = (d) => { for (let i = 0; i < long.length; i++) { if (d <= long[i] || i === long.length - 1) { const v = long[i] ? Math.min(1, d / long[i]) : 1; return [way[i][0] + (way[i + 1][0] - way[i][0]) * v, way[i][1] + (way[i + 1][1] - way[i][1]) * v]; } d -= long[i]; } return way[way.length - 1]; };
      const gone = all * smooth(t * 1.08);
      g.strokeStyle = 'rgba(120,170,200,.35)';
      g.lineWidth = 1;
      g.beginPath();
      way.forEach((p) => g.lineTo(...p));
      g.stroke();
      const tail = Math.min(gone, 46);
      for (let i = 0; i < 12; i++) {
        const [a, b] = [point(gone - (tail * i) / 12), point(gone - (tail * (i + 1)) / 12)];
        g.strokeStyle = `rgba(255,${200 - i * 7},${110 - i * 6},${1 - i / 12})`;
        g.lineWidth = 2.4 * (1 - i / 14);
        g.beginPath();
        g.moveTo(...a);
        g.lineTo(...b);
        g.stroke();
      }
      const [x, y] = point(gone);
      this.glow(x, y, 20, 'rgba(255,200,110,.8)');
      g.fillStyle = '#fffbe6';
      g.beginPath();
      g.arc(x, y, 2.2, 0, 7);
      g.fill();
      const [sx, sy] = way[3];
      g.strokeStyle = `rgba(255,224,138,${0.5 + 0.4 * Math.sin(this.time * 0.25)})`;
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(sx, sy, 5.5, 0, 7);
      g.stroke();
      g.restore();
    },

    // The spark comes out of the wall along the floor, into the foot of the station.
    drawArrival(s) {
      const w = K.woken(s);
      if (!s.waking || w > COMES) return;
      const t = smooth(w / COMES);
      const p = this.engine.stations[s.pod] || this.engine.start41;
      const [x, y] = [p.col * 16 + 8, p.row * 16 + 15];
      const side = x - this.cam.x > K.VIEW_W / 2 ? 1 : -1;
      const at = x + side * 190 * (1 - t);
      this.glow(at, y, 26, 'rgba(255,200,110,.85)');
      const g = this.g;
      g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { g.strokeStyle = `rgba(255,214,130,${0.8 - i * 0.13})`; g.lineWidth = 2.2 - i * 0.3; g.beginPath(); g.moveTo(at + side * i * 7, y + Math.sin(i * 2 + this.time) * 1.2); g.lineTo(at + side * (i + 1) * 7, y + Math.sin(i * 2 + 2 + this.time) * 1.2); g.stroke(); }
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(at, y, 2, 0, 7);
      g.fill();
    },

    // The station jolts when the spark comes in.
    joltOf(i, s) { return s.waking && i === s.pod && this.jolt && this.time - this.jolt < 20 ? Math.sin(this.time * 2.6) * (20 - (this.time - this.jolt)) * 0.09 : 0; },

    // Slower for a moment when the last bulb breaks.
    pace(s) { return s?.dead && K.options.shake !== 0 ? (K.fallen(s) < (first(s) || s.how === GUARDIAN ? 16 : 9) ? 3 : 1) : 1; },
  });
}

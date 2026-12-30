// Ways that are still shut. Whoever jumps at a wall again and again that needs a move from later on gets to see
// what Kipinä thinks: that move, as somebody else would do it. The place is pinned to the map, and the pin turns
// to gold once Kipinä has what opens it. Nothing here changes the rules: it only looks on.
'use strict';

K.Ways = class {
  constructor(app) { this.app = app; this.recall(); }

  // What each move is called here, the loop that shows it, and its ability.
  static MOVES = { 1: ['kick', 1], 2: ['dash', 2], 4: ['flare', 4], 21: ['ember', 1 << 21] };

  recall() { this.pins = K.memory.get('pins') || []; this.tries = []; this.quiet = 0; this.told = new Map(); this.app.painter.pins = this.pins; }

  forget() { K.memory.set('pins', []); this.recall(); }

  has(s, move) { return !!(s.abilities & K.Ways.MOVES[move][1]); }

  // One pin is enough for things that belong together.
  pin(move, col, row) {
    if (this.pins.some((p) => p[0] === move && Math.hypot(p[1] - col, p[2] - row) < 11)) return;
    this.pins.push([move, Math.round(col), Math.round(row)]);
    K.memory.set('pins', this.pins);
  }

  // The nearest place that somebody who stands here could be after, and cannot reach.
  after(s) {
    const [c, r] = [(s.x + 5) / 16, (s.y + 7) / 16];
    let best = null;
    let close = 9;
    for (const [move, from, to, row] of K.GATES) {
      if (this.has(s, move)) continue;
      const aside = Math.max(0, from - c, c - to - 1);
      const up = r - row;
      // Over the head, or across a gap for the dash.
      if (up > 9 || up < (move === 2 ? -3 : 1)) continue;
      const far = aside + Math.max(0, up) * 0.35;
      if (aside < (move === 2 ? 9 : 6) && far < close) { close = far; best = [move, Math.min(Math.max(c, from), to + 1), row]; }
    }
    return best;
  }

  event(e, s) {
    const E = K.EV;
    if (e.what === E.REPELLED && !this.has(s, 2)) this.pin(2, (s.x + 5) / 16, s.y / 16);
    if (e.what === E.THAWED && !e.value) this.pin(21, e.x / 16, e.y / 16);
    if (e.what !== E.JUMPED && e.what !== E.SPIKED) return;
    if (s.wet || s.dead || s.fighting || s.wave || s.heat || s.shift || s.air || s.room === 19) return;
    // Jumps in a fight are no tries.
    if (s.foes.some((f) => f.hp > 0 && f.state !== 11 && Math.hypot(f.x - s.x, f.y - s.y) < 80)) return;
    const now = this.app.painter.time;
    this.tries = this.tries.filter((t) => now - t.at < 620 && Math.abs(t.x - s.x) < 80 && Math.abs(t.y - s.y) < 40);
    this.tries.push({ at: now, x: s.x, y: s.y });
    if (this.tries.length < 4 || now < this.quiet) return;
    const way = this.after(s);
    if (!way) return;
    this.tries = [];
    this.pin(...way);
    const key = way.join();
    const times = this.told.get(key) || 0;
    this.quiet = now + 900;
    if (times > 1 || this.app.painter.thought) return;
    this.told.set(key, times + 1);
    this.app.painter.think(K.Ways.MOVES[way[0]][0], true);
  }

  // Four times a second.
  look(s) {
    if (s.dead || s.waking) return;
    // Somebody small behind old ice.
    const f = this.app.engine.frost;
    if (f && !s.thawed && !this.has(s, 21) && Math.hypot(f.col * 16 - s.x, f.row * 16 - s.y) < 150) this.pin(21, f.col, f.row);
    // Whoever is there with the right thing needs no pin any more.
    const left = this.pins.filter(([move, c, r]) => !(move === 21 ? s.thawed : this.has(s, move) && Math.hypot(c * 16 - s.x, r * 16 - s.y) < 44));
    if (left.length !== this.pins.length) { this.pins.length = 0; this.pins.push(...left); K.memory.set('pins', this.pins); }
    const open = this.pins.filter(([move]) => this.has(s, move)).length;
    if (this.open !== undefined && open > this.open) this.app.soon(500, () => this.tell());
    this.open = open;
    this.wants(s);
  }

  tell() {
    const s = this.app.now;
    if (!this.pins.some(([move]) => this.has(s, move)) || s.fighting) return;
    this.app.sound.fxPlay('page');
    this.app.note(K.PINNED, 420, 'mapItem');
    document.body.dataset.news = 'map';
  }

  // The first time that there are nuts enough for something at the post office, once it has been seen.
  wants(s) {
    const e = this.app.engine;
    const met = this.app.met > 0 || !!(s.seen & (1 << K.RECTS.findIndex((r) => e.post.col * 16 >= r.x && e.post.col * 16 < r.x + r.w && e.post.row * 16 >= r.y && e.post.row * 16 < r.y + r.h)));
    const now = met ? K.SHELF.map((it, i) => (!(s.abilities & it.bit) && s.nuts >= e.price(i) ? i : -1)).filter((i) => i >= 0) : [];
    const before = this.can;
    this.can = this.app.painter.canBuy = now;
    if (!before || !now.length) return;
    const fresh = now.filter((i) => !before.includes(i));
    if (!fresh.length || s.fighting || this.app.painter.thought || s.nuts <= this.nuts) { this.nuts = s.nuts; return; }
    this.nuts = s.nuts;
    this.app.painter.think([['nuts', true], [K.SHELF[fresh.at(-1)].icon, false]]);
  }
};

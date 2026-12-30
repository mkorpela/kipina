// How the game teaches: each move is shown in the place where it is first needed, and the sign stays
// until the player has done it. The words are in story.js. The loudspeakers of the ship are here too.
'use strict';

K.Lessons = class {
  constructor(app) {
    this.app = app;
    this.learned = new Set(K.memory.get('learned') || []);
  }

  reset() { this.asked = 0; this.learned.clear(); K.memory.set('learned', []); }

  knows(id) { return this.learned.has(id); }

  learn(id) {
    if (this.learned.has(id)) return;
    this.learned.add(id);
    K.memory.set('learned', [...this.learned]);
    // Only what was asked for is worth a cheer.
    if (this.shown?.id !== id) return;
    const { x, y } = this.shown;
    this.app.sound.fxPlay('yes');
    this.app.painter.fx.ring(x, y - 16, 30, '#ffd23f', 18);
    this.app.painter.fx.burst(x, y - 16, 10, 2, ['#ffd23f', '#ffffff', '#ff9b6b'], 1.9, 0.02, 26);
  }

  event(e, s) {
    const E = K.EV;
    switch (e.what) {
      case E.JUMPED: if (s.room === 19) this.learn('push'); else if (s.wet) this.learn('stroke'); else if (s.x > 35 * 16) this.learn('jump'); break;
      case E.BEAT: this.learn('swipe'); break;
      case E.LIT: this.learn('run'); this.learn('spark'); break;
      case E.RESTED: this.learn('rest'); break;
      case E.KICKED: this.learn('kick'); break;
      case E.DASHED: this.learn('dash'); break;
      case E.FLARED: this.learn('flare'); break;
      case E.DAZZLED: this.learn('dazzle'); break;
      case E.SEALED: this.learn('plug'); break;
      case E.FLASHED: this.learn('flash'); break;
    }
  }

  // The one sign to show now, as its name and the point it is about.
  pick(s) {
    const { engine } = this.app;
    if (s.dead || s.spiked) return null;
    // Signs over Kipinä wait until the name of the room is gone, and while somebody talks.
    const patient = (id) => id === 'tube' || id === 'flash' || id === 'cling';
    const me = (id) => (this.app.painter.time < this.app.captionUntil || this.app.painter.fx.bubbles.length || (this.app.tipUntil && patient(id)) ? null : { id, x: s.x + 5, y: s.y - 10 });
    const cost = s.abilities & 128 ? 2 : 3;
    const lampOf = (m) => ({ x: m.col * 16 + 8, y: m.row * 16 - 58 });
    if (s.room === 0 && !s.power) {
      const col = s.x / 16;
      const start = engine.start41;
      if (!this.knows('walk')) {
        if (Math.abs(col - start.col) < 1.6) return { id: 'walk', x: start.col * 16 + 8, y: start.row * 16 - 20 };
        this.learn('walk');
      }
      const { x, y, w, h } = K.RECTS[0];
      const foe = s.foes.find((f) => f.kind === 0 && f.hp > 0 && f.x > x && f.x < x + w && f.y > y && f.y < y + h);
      if (foe && !this.knows('swipe') && Math.abs(foe.x - s.x) < 100) return { id: 'swipe', x: foe.x + 10, y: foe.y - 6 };
      if (col > 44 && s.grounded) this.learn('high');
      if (col < 38 && !this.knows('jump')) return { id: 'jump', x: 37.5 * 16, y: 64 * 16 + 8 };
      if (!this.knows('high')) return { id: 'high', x: 42.5 * 16, y: 64 * 16 };
      const lamp = engine.lamps.find((m) => m.col > 30 && m.col < 60 && m.row > 51 && m.row < 68);
      return { id: s.charge < cost ? 'run' : 'spark', ...lampOf(lamp) };
    }
    if (s.room === 0 && !this.knows('rest') && !s.stops) {
      const p = engine.stations.find((m) => m.col > 30 && m.col < 60 && m.row > 51 && m.row < 68);
      return { id: 'rest', x: p.col * 16 + 8, y: p.row * 16 - 40 };
    }
    if (s.fighting === 1 && !this.knows('dazzle')) {
      const w = s.foes.find((f) => f.kind === 3);
      const arena = K.RECTS[9];
      const dark = engine.lamps.filter((m, i) => !(s.lamps & (1 << i)) && m.col * 16 > arena.x && m.col * 16 < arena.x + arena.w && m.row * 16 < arena.h);
      if (!w || w.hp > s.most / 2 || !dark.length) return null;
      const near = dark.reduce((a, b) => (Math.abs(b.col * 16 - s.x) < Math.abs(a.col * 16 - s.x) ? b : a));
      return { id: s.charge < cost ? 'run' : 'dazzle', ...lampOf(near) };
    }
    // While the air runs out: the nearest crack.
    if (s.air && !this.knows('plug')) {
      const near = (list, at) => list.reduce((a, b) => (Math.hypot(at(b)[0] - s.x, at(b)[1] - s.y) < Math.hypot(at(a)[0] - s.x, at(a)[1] - s.y) ? b : a));
      const open = engine.cracks.filter((m, i) => !(s.sealed & (1 << i)));
      if (!open.length) return null;
      const c = near(open, (m) => [m.col * 16 + 8, m.row * 16 + 8]);
      return { id: 'plug', x: c.col * 16 + 8, y: c.row * 16 - 18 };
    }
    if (s.fighting || s.wave || s.heat || s.shift || s.air) return null;
    if (s.wet) {
      if (!this.knows('stroke')) return me('stroke');
    }
    if (s.bright && s.resting && !this.knows('tube')) return me('tube');
    if (s.room === 19) {
      // It is high up in the room, so the signs hang under Kipinä there, clear of the meters.
      const sign = !this.knows('push') && me('push');
      return sign && { ...sign, y: s.y + 16, under: true };
    }
    if (s.abilities & 1 && !this.knows('kick')) { if (s.sliding) return me('kick'); if (s.room === 1 || (s.room === 3 && s.x < 15 * 16)) return me('cling'); }
    if (s.abilities & 2 && !this.knows('dash')) return me('dash');
    if (s.abilities & 4 && !this.knows('flare')) return me(s.grounded ? 'flare' : 'again');
    // The flash is worth trying once there is something in the tail, and not where the button does something else.
    // Nobody needs it to get on, so its sign asks nicely and then leaves: not beside a machine, and not for long.
    if (K.count(s.lamps) >= K.FLASH_LAMPS && !this.knows('flash') && s.charge >= cost && !s.near) {
      return s.foes.some((f) => f.hp > 0 && f.state !== 11 && Math.hypot(f.x - s.x, f.y - s.y) < 150) ? null : me('flash');
    }
    return null;
  }

  step(s) {
    const sign = this.pick(s);
    const words = sign && ((this.app.input.device === 'touch' && K.LESSONS_TOUCH[sign.id]) || K.LESSONS[sign.id]);
    const same = sign && this.shown?.id === sign.id;
    this.shown = sign && { ...sign, age: same ? this.shown.age + 1 : 0, text: words, danger: !!(s.fighting || s.air || s.heat || s.shift || s.wave) };
    this.app.painter.lesson = this.shown;
    if (sign?.id === 'flash' && (this.asked = (this.asked || 0) + 1) > 600) { this.shown = null; this.learn('flash'); }
    // On a touch screen the button itself beckons as well.
    const want = sign ? /\{(\w+)\}/.exec(words)?.[1] || '' : '';
    if (document.body.dataset.teach !== want) document.body.dataset.teach = want;
  }
};

// The voice over the loudspeakers. It says each thing once in a game, never stops play, and waits
// until nothing else wants to be read.
K.Speaker = class {
  constructor(app) {
    this.app = app;
    this.box = document.getElementById('speaker');
    this.heard = new Set(K.memory.get('heard') || []);
    this.queue = [];
    this.id = null;
  }

  reset() { this.heard.clear(); K.memory.set('heard', []); this.clear(); }

  clear() { this.queue = []; this.hush(); }

  say(id) {
    if (!id || this.heard.has(id) || this.queue.includes(id) || this.id === id) return;
    this.queue.push(id);
  }

  hush() { this.id = null; this.box.classList.remove('show'); }

  // Something more urgent has come up: say it again from the start later.
  yield() {
    if (!this.id) return;
    this.heard.delete(this.id);
    this.queue.unshift(this.id);
    this.hush();
    this.wait = 60;
  }

  step(s) {
    const busy = s.fighting || s.heat || s.dead || s.wave || s.shift || s.air;
    if (this.id) {
      if (busy) { this.yield(); return; }
      this.age++;
      const text = K.SPEAKER[this.id];
      const n = Math.min(text.length, Math.floor(this.age * 0.75));
      if (n !== this.told) {
        this.told = n;
        this.box.querySelector('b').textContent = text.slice(0, n);
        this.box.querySelector('i').textContent = text.slice(n);
        if (n % 3 === 0 && /[A-Z]/.test(text[n - 1])) this.app.sound.fxPlay('murmur');
      }
      if (this.age > text.length * 1.35 + 190) { this.hush(); this.wait = 40; }
      return;
    }
    if (this.wait > 0) { this.wait--; return; }
    if (!this.queue.length || busy || this.app.tipUntil) return;
    // Between the fight and the letter it has nothing left to say.
    if (s.freed && !s.done) { this.queue = []; return; }
    this.id = this.queue.shift();
    this.heard.add(this.id);
    K.memory.set('heard', [...this.heard]);
    this.age = 0;
    this.told = -1;
    this.app.sound.fxPlay('horn');
    this.box.classList.add('show');
  }
};

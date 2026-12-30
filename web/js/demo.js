// Little loops in which somebody shows how a thing is done, so that nobody has to read it. One of them plays
// as a see-through fox in the ship itself, inside a sign, on a card or next to a thing in the shop.
// Lengths are those of the ship: a fox is about 22 high, and 0,0 is the floor in the middle of the stage.
'use strict';

{
  const at = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const mix = (a, b, v) => a + (b - a) * v;
  const soft = (v) => v * v * (3 - 2 * v);
  const BLUE = '160,230,255';
  const EMBER = '255,176,80';

  K.Demo = class {
    constructor(id, app) {
      Object.assign(this, K.DEMOS[id]);
      this.id = id;
      this.app = app;
      this.images = app.art.images;
      this.tail = K.newTail();
      this.scarf = K.newScarf();
      this.clock = 0;
      this.stepped = 0;
    }

    // Draw what happens at a time, counted in frames of the game.
    play(g, time, ghost = false) {
      this.g = g;
      this.ghost = ghost;
      // The first picture can be drawn for a moment just before the loop was put on the page.
      const now = Math.max(0, time);
      this.clock = Math.floor(now);
      const t = now % this.long;
      this.down = '';
      g.save();
      this.draw(this, t);
      g.restore();
    }

    // ── What can be on the stage ─────────────────────────────────────────────

    // Kipinä with its feet at a point. `charge` from 0 to 1 is how blue the tail is.
    fox(pose, x, y, face = 1, { charge = 0, dim = 1, turn = 0, scarf = 0, size = 1, tail = 1, old = false } = {}) {
      const g = this.g;
      const k = K.HERO_SCALE;
      const [ax, ay, nx, ny, tx, ty] = K.HERO[pose];
      // The older one swings a tail of its own.
      const me = old ? (this.second ||= { tail: K.newTail(), scarf: K.newScarf() }) : this;
      const cloth = old ? K.OLD_SCARF : K.SCARVES[scarf];
      const last = me.last || { x, y, at: this.clock - 1 };
      const n = Math.min(4, Math.max(0, this.clock - last.at));
      const [vx, vy] = Math.hypot(x - last.x, y - last.y) > 30 ? [0, 0] : [(x - last.x) / (n || 1), (y - last.y) / (n || 1)];
      for (let i = 0; i < n; i++) { me.tail.step(vx, vy, face); me.scarf.step(vx, vy, face); }
      if (n || this.clock < last.at) me.last = { x, y, at: this.clock };
      const place = (px, py) => [(px - ax) * k * face, (py - ay) * k];
      g.save();
      g.translate(x, y);
      g.scale(size, size);
      if (turn) g.rotate(turn * face);
      g.globalAlpha *= dim;
      if (tail) {
        const tip = K.drawTail(g, this.images.tail, me.tail, ...place(tx, ty), face, 1, charge, charge > 0.3 ? BLUE : EMBER);
        this.glow(...tip, 8 + 16 * charge, `rgba(${charge > 0.3 ? BLUE : EMBER},${0.3 + 0.4 * charge})`);
      }
      const neck = place(nx, ny);
      K.drawScarf(g, me.scarf, neck[0] - 1.6 * face, neck[1] + 0.3, 1, cloth);
      K.sprite(g, this.images.sprites, old ? K.oldFox(pose) : pose, 0, 0, k, face, ax, ay);
      g.beginPath();
      g.ellipse(...neck, 2.6, 1.2, 0.12 * face, 0, 7);
      g.fillStyle = cloth[0];
      g.fill();
      g.restore();
    }

    stride(t) { return K.RUN[Math.floor(t / 5) % K.RUN.length]; }

    // How it looks in the air on the way up and on the way down.
    air(v) { return v < 0.35 ? 'leap' : v < 0.62 ? 'apex' : 'fall'; }

    put(name, x, y, high, { mid, face = 1, ...o } = {}) {
      const a = K.ATLAS[name];
      K.sprite(this.g, this.images.sprites, name, x, y, high / a[3], face, ...(mid ? K.mid(name) : K.foot(name)), o);
    }

    glow(x, y, r, color) {
      const g = this.g;
      const o = g.createRadialGradient(x, y, 0, x, y, r);
      o.addColorStop(0, color);
      o.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = o;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }

    dot(x, y, r, color, line = 1) {
      const g = this.g;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = color;
      g.fill();
      if (line) { g.strokeStyle = K.INK; g.lineWidth = line; g.stroke(); }
    }

    ring(x, y, r, color, wide = 1.6) {
      const g = this.g;
      // Its outline fades together with it.
      const [, rgb, alpha = 1] = /^rgba\((.*),([^,]+)\)$/.exec(color) || [];
      if (r <= 0 || Number(alpha) < 0.01) return;
      g.save();
      g.globalAlpha *= Number(alpha);
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      for (const [c, w] of [[K.INK, wide * 2.2], [rgb ? `rgb(${rgb})` : color, wide]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
      g.restore();
    }

    // Floors and walls are only for a stage of its own: in the ship there are real ones.
    block(x, y, w, h) {
      if (this.ghost) return;
      const g = this.g;
      g.fillStyle = K.INK;
      g.fillRect(x - 1.3, y - 1.3, w + 2.6, h + 2.6);
      g.fillStyle = '#3c4a5c';
      g.fillRect(x, y, w, h);
      g.fillStyle = '#a5bcc4';
      g.fillRect(x, y, w, Math.min(2.2, h));
    }

    floor(x0 = -this.w, x1 = this.w, y = 0) { this.block(x0, y, x1 - x0, 12); }

    wall(x, y0, y1, w = 12) {
      this.block(x, y0, w, y1 - y0);
      if (this.ghost) return;
      this.g.fillStyle = '#8ea3ae';
      for (let y = y0 + 6; y < y1; y += 11) for (const dx of [2.6, w - 2.6]) { this.g.beginPath(); this.g.arc(x + dx, y, 0.9, 0, 7); this.g.fill(); }
    }

    // The button that has to be pressed, and whether it is.
    key(what, x, y, down) {
      if (down) this.down = what;
      if (this.bare) return;
      const g = this.g;
      const text = what === 'down' ? '↓' : this.app.input.short(what);
      g.save();
      g.font = '8.5px Bangers, Impact, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = Math.max(12.5, g.measureText(text).width + 7);
      const drop = down ? 1.7 : 0;
      for (const [dy, color] of [[1.7, K.INK], [drop, down ? '#ffd23f' : '#ffffff']]) {
        g.beginPath();
        g.roundRect(x - w / 2, y - 6 + dy, w, 12, 3);
        g.fillStyle = color;
        g.fill();
        g.strokeStyle = K.INK;
        g.lineWidth = 1.3;
        g.stroke();
      }
      g.fillStyle = K.INK;
      g.fillText(text, x, y + drop + 0.4);
      g.restore();
    }

    // Static in the tail, as at a lamp.
    pips(x, y, have, all = 3) { for (let i = 0; i < all; i++) this.dot(x + (i - (all - 1) / 2) * 6, y, 2, have > i ? '#8af0ff' : '#2a3440', 1.1); }

    // Health as it is at the edge of the picture: a brass rail of bulbs.
    health(lit, all) {
      if (this.ghost) return;
      const g = this.g;
      const [x, y] = [4 - this.w / 2, 4 - this.h];
      const gap = Math.min(8.4, (this.w - 12) / all);
      g.beginPath();
      g.roundRect(x, y - 1.6, all * gap + 5, 3.6, 1.8);
      g.strokeStyle = K.INK;
      g.lineWidth = 1.8;
      g.stroke();
      g.fillStyle = '#b98f45';
      g.fill();
      for (let i = 0; i < all; i++) { const bx = x + 2.5 + (i + 0.5) * gap; if (lit > i) this.glow(bx, y + 7, 8, 'rgba(255,195,80,.5)'); this.put(lit > i ? 'bulb1' : 'bulb0', bx, y + 6, 10, { mid: true }); }
    }

    // The glass over a station, with so many of its nine pieces full.
    tube(x, low, each, lit) {
      const g = this.g;
      const top = low - each * 9;
      for (const [w, c] of [[11.4, K.INK], [8.8, '#1b2838']]) { g.fillStyle = c; g.fillRect(x - w / 2, top - 30, w, low - top + 30); }
      for (let i = 0; i < 9; i++) {
        const y = low - i * each;
        if (lit > i) { this.glow(x, y - each / 2, 13, 'rgba(255,190,80,.55)'); g.fillStyle = '#ffe39a'; g.fillRect(x - 4.2, y - each, 8.4, each); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x - 2.4, y - each, 2.6, each); }
        g.fillStyle = K.INK; g.fillRect(x - 6.4, y - each - 1.1, 12.8, 2.2);
        g.fillStyle = '#a77d3a'; g.fillRect(x - 5.4, y - each - 0.5, 10.8, 1);
      }
      g.fillStyle = K.INK; g.fillRect(x - 8, low - 2.6, 16, 5.2);
      g.fillStyle = '#b0843e'; g.fillRect(x - 7, low - 1.7, 14, 3.4);
    }

    lamp(x, y, lit) {
      const g = this.g;
      if (lit) this.glow(x + 7, y - 27, 34 * lit, `rgba(255,200,100,${0.7 * lit})`);
      if (this.ghost) return;
      g.lineCap = 'round';
      for (const [c, w] of [[K.INK, 4.4], ['#5a6675', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 33); g.quadraticCurveTo(x + 1, y - 37, x + 7, y - 36); g.stroke(); }
      this.put('lantern', x + 7, y - 28, 14, { mid: true });
    }

    // Quick lines behind somebody who is off.
    streak(x, y, face, much) {
      const g = this.g;
      g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { g.strokeStyle = `rgba(190,240,255,${0.8 * much})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - face * (12 + i * 3), y - 4 - i * 4); g.lineTo(x - face * (26 + i * 5) * much, y - 4 - i * 4); g.stroke(); }
    }

    swipe(x, y, face, v, size = 1) {
      if (v <= 0 || v >= 1) return;
      const g = this.g;
      g.save();
      g.translate(x, y);
      g.scale(face * size, size);
      g.beginPath();
      g.arc(0, 0, 17, -1.25 + v * 0.7, 0.2 + v * 1.1);
      g.arc(-5, 0, 16, 0.2 + v * 1.1, -1.25 + v * 0.7, true);
      g.closePath();
      g.globalAlpha *= 1 - v * v;
      g.fillStyle = '#ffffff';
      g.strokeStyle = K.INK;
      g.lineWidth = 1.6;
      g.stroke();
      g.fill();
      g.restore();
    }

    burst(x, y, v, r = 30, color = '#dff6ff') {
      if (v <= 0 || v >= 1) return;
      const g = this.g;
      g.save();
      g.globalAlpha *= 1 - v;
      g.strokeStyle = color;
      g.lineCap = 'round';
      g.lineWidth = 2 * (1 - v) + 0.4;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * v * 0.5, y + Math.sin(a) * r * v * 0.5); g.lineTo(x + Math.cos(a) * r * (0.3 + 0.7 * v), y + Math.sin(a) * r * (0.3 + 0.7 * v)); g.stroke(); }
      g.restore();
      const warm = color === '#dff6ff' ? BLUE : [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join();
      this.glow(x, y, r, `rgba(${warm},${0.8 * (1 - v)})`);
    }

    stars(x, y) { for (let i = 0; i < 3; i++) { const a = this.clock * 0.09 + i * 2.1; this.dot(x + Math.cos(a) * 9, y + Math.sin(a) * 2.6, 1.6, '#ffd23f', 0.9); } }

    // A bolt from the claws: a spark on its way.
    shot(x, y, r = 3.4, color = '#8af0ff') { this.glow(x, y, r * 3, 'rgba(138,240,255,.6)'); this.dot(x, y, r, '#f2fcff', 1.2); this.dot(x, y, r * 0.55, color, 0); }

    curtain(x, y0, y1) {
      const g = this.g;
      this.glow(x, (y0 + y1) / 2, 22, 'rgba(110,235,255,.4)');
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        for (let y = y0; y <= y1; y += 5) g.lineTo(x + (K.hash(y, k, this.clock >> 2) - 0.5) * 8, y);
        g.strokeStyle = k ? 'rgba(120,235,255,.8)' : '#ffffff';
        g.lineWidth = k ? 1.5 : 1;
        g.stroke();
      }
    }

    water(y, y1) {
      const g = this.g;
      const deep = g.createLinearGradient(0, y, 0, y1);
      deep.addColorStop(0, 'rgba(80,215,205,.5)');
      deep.addColorStop(1, 'rgba(8,60,92,.75)');
      g.fillStyle = deep;
      g.fillRect(-this.w, y, this.w * 2, y1 - y);
      g.beginPath();
      for (let x = -this.w; x <= this.w; x += 4) g.lineTo(x, y + Math.sin(x * 0.12 + this.clock * 0.06) * 1.1);
      for (const [c, w] of [[K.INK, 2.6], ['#effffb', 1.3]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
    }

    // Somebody hops from one place to another.
    hop(t, a, b, [x0, y0], [x1, y1], high, face = Math.sign(x1 - x0) || 1, o) {
      const v = at(t, a, b);
      this.fox(this.air(v), mix(x0, x1, v), mix(y0, y1, v) - Math.sin(v * Math.PI) * high, face, o);
    }
  };

  const extra = (d, t, n) => { d.floor(); const more = t > 46; d.fox(t > 46 && t < 90 ? 'look' : 'idle1', 0, 0); d.health(more ? n + 1 : n, n + 1); if (more) d.ring(6.5 - d.w / 2 + (n + 0.5) * Math.min(8.4, (d.w - 12) / (n + 1)), 10 - d.h, (t - 46) * 0.5, `rgba(255,224,138,${1 - at(t, 46, 90)})`); };
  const crawler = (d, x, face, o) => d.put(d.clock % 16 < 8 ? 'crawl1' : 'crawl2', x, 0, 15, { face, ...o });
  // Kipinä throws a spark, and something happens to it on its way.
  const thrower = (then, foe = 44) => ({
    w: 128, h: 46, long: 100,
    draw(d, t) {
      d.floor();
      const v = at(t, 34, 74);
      d.key('strike', -34, -36, t > 22 && t < 32);
      d.fox(t < 22 ? 'idle1' : t < 28 ? 'wind' : t < 36 ? 'swipe' : 'follow', -34, 0);
      d.swipe(-24, -11, 1, at(t, 27, 40));
      then(d, t, v, foe);
    },
  });

  K.DEMOS = {
    // ── Moves ────────────────────────────────────────────────────────────────
    walk: { w: 110, h: 44, long: 110, draw(d, t) { d.floor(); const v = at(t, 14, 88); d.key('move', 0, -36, v > 0 && v < 1); d.fox(v > 0 && v < 1 ? d.stride(t) : 'idle1', mix(-34, 34, v), 0); } },
    jump: { w: 110, h: 54, long: 104, draw(d, t) { d.floor(); d.block(-8, -16, 16, 16); d.key('jump', -40, -42, t > 24 && t < 34); if (t < 24) d.fox(d.stride(t), mix(-52, -26, at(t, 0, 24)), 0); else if (t < 62) d.hop(t, 24, 62, [-26, 0], [26, 0], 32); else d.fox(t < 88 ? d.stride(t) : 'idle1', mix(26, 46, at(t, 62, 88)), 0); } },
    high: { w: 140, h: 64, long: 130, draw(d, t) { d.floor(-140, -30); d.floor(30, 140); d.key('jump', -54, -48, t > 30 && t < 58); if (!d.ghost) for (let i = 0; i < 8; i++) { d.g.beginPath(); d.g.moveTo(-28 + i * 7.4, 12); d.g.lineTo(-24.5 + i * 7.4, 2); d.g.lineTo(-21 + i * 7.4, 12); d.g.fillStyle = '#c6d2d8'; d.g.fill(); d.g.strokeStyle = K.INK; d.g.lineWidth = 1.2; d.g.stroke(); } if (t < 30) d.fox(d.stride(t), mix(-66, -40, at(t, 0, 30)), 0); else if (t < 82) d.hop(t, 30, 82, [-40, 0], [40, 0], 46); else d.fox(t < 104 ? d.stride(t) : 'idle1', mix(40, 58, at(t, 82, 104)), 0); } },
    swipe: { w: 100, h: 44, long: 84, draw(d, t) { d.floor(); d.key('strike', -14, -36, t > 26 && t < 36); if (!d.ghost) crawler(d, 24 + 9 * at(t, 34, 46), -1, t > 34 && t < 42 ? { turn: -0.25 } : {}); d.fox(t < 26 ? 'idle1' : t < 32 ? 'wind' : t < 40 ? 'swipe' : t < 52 ? 'follow' : 'idle1', -14, 0); d.swipe(-3, -11, 1, at(t, 31, 46)); } },
    run: { w: 130, h: 44, long: 150, draw(d, t) { d.floor(); const back = t > 75; const v = back ? at(t, 75, 150) : at(t, 0, 75); const full = at(t, 0, 130); d.pips(0, -35, full * 3.4); d.fox(d.stride(t), back ? mix(46, -46, v) : mix(-46, 46, v), 0, back ? -1 : 1, { charge: full }); } },
    spark: { w: 90, h: 50, long: 120, draw(d, t) { const lit = at(t, 52, 62); d.floor(); d.lamp(12, 0, lit * (t > 108 ? 1 - at(t, 108, 120) : 1)); d.key('spark', -14, -36, t > 40 && t < 52); d.fox(t > 42 && t < 62 ? 'mend' : 'idle1', -10, 0, 1, { charge: t < 52 ? 1 : 0.1 }); d.burst(18, -28, at(t, 50, 74), 24, '#ffe9a8'); } },
    rest: { w: 100, h: 58, long: 330, draw(d, t) {
      // Plugged in, one is well again. And whoever goes out later wakes up here, not where it happened.
      d.floor();
      const back = t > 216;
      if (!d.ghost) d.put(t > 44 ? 'station1' : 'station0', -14, 0, 36);
      d.health(t < 44 ? 1 : t < 172 ? Math.min(4, 1 + Math.floor((t - 44) / 16)) : back ? Math.min(4, 1 + Math.floor((t - 236) / 14)) : 0, 4);
      if (t < 40) d.fox(d.stride(t), mix(-54, -24, at(t, 0, 40)), 0);
      else if (t < 112) d.fox('sit', -24, 0);
      else if (t < 158) d.fox(d.stride(t), mix(-24, 34, at(t, 112, 158)), 0);
      else if (t < 200) d.fox(t < 170 ? 'hurt' : 'sink', 34, 0, 1, { dim: t < 170 ? 1 : 1 - at(t, 176, 200) });
      if (t > 162 && t < 184) d.burst(34, -10, at(t, 162, 184), 24, '#ff8a5a');
      // A little light flies home.
      if (t > 190 && t < 220) { const v = soft(at(t, 190, 220)); const [x, y] = [mix(34, -22, v), -10 - Math.sin(v * Math.PI) * 18]; d.glow(x, y, 12, 'rgba(255,215,130,.9)'); d.dot(x, y, 2, '#ffffff', 0); }
      if (back) { d.ring(-24, -10, 30 * at(t, 216, 244), `rgba(255,224,138,${1 - at(t, 216, 246)})`); d.fox('sit', -24, 0, 1, { dim: at(t, 216, 226) }); }
    } },
    kick: { w: 100, h: 82, long: 156, draw(d, t) {
      const [x, X] = [-30, 26];
      d.wall(-46, -82, 12); d.wall(34, -82, 12); d.floor(-34, 34);
      const slide = (a, b, y0, y1, px, face) => d.fox('cling', px, mix(y0, y1, at(t, a, b)), face);
      d.key('jump', 0, 1.5, (t > 8 && t < 18) || (t > 46 && t < 56) || (t > 88 && t < 98));
      if (t < 8) d.fox('idle1', 0, 0); else if (t < 30) d.hop(t, 8, 30, [0, 0], [X, -20], 12); else if (t < 46) slide(30, 46, -20, -15, X, 1); else if (t < 72) d.hop(t, 46, 72, [X, -15], [x, -36], 14); else if (t < 88) slide(72, 88, -36, -31, x, -1); else if (t < 114) d.hop(t, 88, 114, [x, -31], [X, -54], 14); else slide(114, 156, -54, -42, X, 1);
    } },
    dash: { w: 130, h: 50, long: 120, draw(d, t) { d.floor(); const v = soft(at(t, 40, 56)); if (!d.ghost) d.curtain(0, -46, 0); d.key('dash', -34, -38, t > 32 && t < 44); if (t > 40 && t < 66) d.streak(mix(-34, 38, v), 0, 1, 1 - at(t, 54, 66)); d.fox(t < 40 ? (t < 26 ? d.stride(t) : 'idle1') : t < 58 ? 'dash' : 'idle1', t < 40 ? mix(-56, -34, at(t, 0, 26)) : mix(-34, 38, v), t > 40 && t < 58 ? -3 : 0, 1, { charge: 0.6 }); if (!d.ghost) d.burst(0, -12, at(t, 46, 64), 26); } },
    flare: { w: 100, h: 88, long: 130, draw(d, t) { d.floor(-100, 14); d.block(16, -56, 90, 68); d.key('jump', -30, -76, (t > 18 && t < 28) || (t > 46 && t < 56)); if (t < 18) d.fox('idle1', -20, 0); else if (t < 46) d.fox(d.air(at(t, 18, 56)), mix(-20, -4, at(t, 18, 46)), -Math.sin(at(t, 18, 62) * Math.PI) * 38); else if (t < 88) { const v = at(t, 46, 88); d.ring(-4, -33, 26 * at(t, 46, 62), `rgba(255,190,90,${1 - at(t, 46, 64)})`); d.fox(v < 0.3 ? 'flip' : d.air(v), mix(-4, 32, v), mix(-35, -56, v) - Math.sin(v * Math.PI) * 26, 1, { turn: v < 0.3 ? v * 12 : 0 }); } else d.fox('idle1', 32, -56); } },
    stroke: { w: 90, h: 84, long: 120, draw(d, t) { d.water(-74, 10); const beat = t % 40; const n = Math.floor(t / 40); d.key('jump', 28, -58, beat < 10); const up = (n + soft(at(beat, 0, 26))) * 19; d.fox(beat < 20 ? 'swim1' : 'tread', -10, -6 - up, 1, { turn: beat < 20 ? -0.9 : 0 }); } },
    push: { w: 120, h: 64, long: 140, draw(d, t) { d.wall(-60, -64, 10); d.wall(48, -64, 10); const v = at(t, 40, 128); d.key('jump', -26, -54, t > 32 && t < 44); d.fox(t < 40 ? 'cling' : v < 1 ? 'swim1' : 'cling', t < 40 ? -42 : mix(-42, 40, v), t < 40 ? -18 : mix(-18, -26, v), t < 40 ? -1 : 1, { turn: t < 40 ? 0 : 0.1 }); } },
    plug: { w: 130, h: 60, long: 140, draw(d, t) { d.wall(50, -60, 10); const v = at(t, 30, 92); const shut = t > 92; d.put(shut ? 'crack1' : 'crack0', 44, -26, 26, { mid: true }); d.fox(shut ? 'tread' : 'swim1', mix(-50, 14, v), -16, 1); d.put('tray', shut ? 44 : mix(-26, 42, v), -26, 20, { mid: true, turn: shut ? 0 : v * 2 }); if (!shut) for (let i = 0; i < 4; i++) { const w = (t * 0.05 + i * 0.25) % 1; d.g.strokeStyle = `rgba(220,250,255,${w})`; d.g.lineWidth = 1.2; d.g.beginPath(); d.g.moveTo(mix(0, 40, w), -44 + i * 11); d.g.lineTo(mix(8, 42, w), -42 + i * 10); d.g.stroke(); } else d.ring(44, -26, 24 * at(t, 92, 116), `rgba(255,224,138,${1 - at(t, 92, 118)})`); } },
    tube: { w: 150, h: 66, long: 190, draw(d, t) {
      d.floor();
      const [a, b] = [-44, 44];
      const pipe = (x) => { d.g.fillStyle = 'rgba(160,205,222,.65)'; d.g.fillRect(x - 3.5, -70, 7, 28); d.g.fillStyle = K.INK; d.g.fillRect(x - 4.6, -70, 1.1, 28); d.g.fillRect(x + 3.5, -70, 1.1, 28); };
      pipe(a); pipe(b);
      const inside = t > 62 && t < 136;
      d.put(inside && t < 100 ? 'stop2' : 'stop1', a, 0, 46);
      d.put(t > 112 && t < 140 ? 'stop2' : 'stop1', b, 0, 46);
      d.key('spark', a, -58, t > 48 && t < 58);
      if (t < 44) d.fox(d.stride(t), mix(-72, a, at(t, 0, 44)), 0); else if (!inside && t < 100) d.fox('idle1', a, 0);
      if (t > 70 && t < 84) d.put('capsule', a, mix(-46, -78, at(t, 70, 84)), 7, { mid: true, turn: -1.57 });
      if (t > 104 && t < 118) d.put('capsule', b, mix(-78, -46, at(t, 104, 118)), 7, { mid: true, turn: 1.57 });
      if (t > 136) d.fox(t < 170 ? d.stride(t) : 'idle1', mix(b, 62, at(t, 142, 170)), 0);
    } },
    flash: { w: 130, h: 56, long: 150, draw(d, t) {
      d.floor();
      const v = at(t, 34, 64);
      d.key('spark', -10, -46, t > 34 && t < 66);
      const out = t > 66;
      if (v > 0 && !out) { d.ring(-10, -46, 11, 'rgba(255,255,255,.35)', 1.4); d.g.strokeStyle = '#8af0ff'; d.g.lineWidth = 2.4; d.g.beginPath(); d.g.arc(-10, -45, 10.5, -1.57, -1.57 + v * 6.28); d.g.stroke(); }
      for (const [x, f] of [[-48, 1], [36, -1]]) { const near = Math.min(t, 66) * 0.12; d.put(out ? 'dizzy' : d.clock % 16 < 8 ? 'crawl1' : 'crawl2', x + near * f, 0, 15, { face: f }); if (out) d.stars(x + near * f, -19); }
      d.fox('idle1', -10, 0, 1, { charge: out ? 0 : 0.6 + 0.4 * v, dim: out ? 0.62 : 1 });
      if (v > 0 && !out) K.burstOf(d.g, -22, -14, 2 + 5 * v, '#f2fcff', '#8af0ff');
      d.burst(-10, -12, at(t, 66, 96), 66);
    } },

    drop: { w: 100, h: 72, long: 130, draw(d, t) {
      d.floor(); d.block(-26, -40, 52, 5);
      const on = t > 34 && t < 50;
      d.key('down', -42, -54, t > 28 && t < 54); d.key('jump', 38, -54, on);
      const v = at(t, 44, 66);
      d.fox(t < 44 ? 'idle1' : v < 1 ? 'fall' : 'idle1', 0, -40 + 40 * v * v);
    } },
    bounce: { w: 110, h: 72, long: 120, draw(d, t) {
      d.floor(); crawler(d, 6, -1);
      const [a, b] = [at(t, 14, 50), at(t, 50, 96)];
      d.key('down', -44, -44, t > 34 && t < 56); d.key('strike', -44, -26, t > 42 && t < 54);
      const x = mix(-34, 6, a) + 34 * b;
      const y = t < 50 ? -Math.sin(a * 2.5) * 44 - 8 * a : -26 - Math.sin(b * Math.PI) * 24 + 26 * b;
      d.fox(t < 14 ? 'idle1' : t < 40 ? d.air(a) : t < 58 ? 'down' : b < 1 ? d.air(b) : 'idle1', x, t < 14 ? 0 : y);
      d.burst(6, -14, at(t, 50, 70), 20, '#ffe9a8');
    } },

    // ── What things do ───────────────────────────────────────────────────────
    express: { w: 120, h: 44, long: 90, draw(d, t) { d.floor(); d.key('strike', -36, -36, t > 26 && t < 36); crawler(d, 30 + 8 * at(t, 34, 46), -1, t > 34 && t < 42 ? { turn: -0.25 } : {}); d.fox(t < 26 ? 'idle1' : t < 32 ? 'wind' : t < 40 ? 'swipe' : t < 52 ? 'follow' : 'idle1', -30, 0); d.swipe(-14, -11, 1, at(t, 31, 50), 2.1); } },
    fragile: { w: 100, h: 54, long: 160, draw(d, t) { d.floor(); d.lamp(0, 0, 1); const v = (t % 40) / 32; d.put('drop', 7, -14, 3 + 8 * Math.min(1, v), { mid: true, alpha: v < 1 ? 0.7 : 1 }); d.fox('idle1', -26, 0); d.health(1 + Math.floor(t / 40), 4); } },
    airmail: { w: 150, h: 46, long: 110, draw(d, t) { d.floor(); const n = Math.min(2, Math.floor(t / 26)); const v = soft(at(t % 26, 6, 20)); d.key('dash', 0, -36, t < 78 && t % 26 > 2 && t % 26 < 10); const x = t > 78 ? 60 : -58 + (n + v) * 39.5; if (t < 78) d.streak(x, 0, 1, 1 - Math.abs(v - 0.5)); d.fox(t < 78 ? 'dash' : 'idle1', x, t < 78 ? -6 : 0, 1, { charge: 0.7 }); } },
    nose: { w: 120, h: 62, long: 120, draw(d, t) { d.put('mapItem', 14, -28, 62, { mid: true }); for (const o of [0, 40, 80]) { const v = ((t + o) % 120) / 120; d.ring(24, -34, 14 * v, `rgba(240,50,40,${1 - v})`, 2); } d.dot(24, -34, 3, '#f0402c'); d.fox('look', -42, 0); } },
    more: { w: 100, h: 48, long: 120, draw(d, t) { extra(d, t, 4); } },
    card: { w: 100, h: 52, long: 160, draw(d, t) { d.floor(); const out = t > 40 && t < 78; const back = t >= 78; if (t > 34 && t < 48) d.burst(0, -34, at(t, 34, 52), 20, '#ff8a5a'); d.fox(out ? 'sink' : 'idle1', 0, 0, 1, { dim: out ? 0.6 : 1 }); d.health(out ? 0 : 1, 4); if (back) { d.ring(23 - d.w / 2, 15.6 - d.h, 16 * at(t, 78, 104), `rgba(255,224,138,${1 - at(t, 78, 106)})`); d.put('card', 32, -16, 22, { mid: true, turn: 0.15 }); } } },
    dust: { w: 110, h: 50, long: 110, draw(d, t) { d.floor(); d.fox(t < 20 ? 'idle1' : t < 26 ? 'wind' : t < 34 ? 'swipe' : t < 44 ? 'follow' : 'idle1', -20, 0, 1, { charge: at(t, 50, 78) }); d.swipe(-9, -11, 1, at(t, 25, 40)); if (t < 30) crawler(d, 20, -1); d.burst(20, -8, at(t, 30, 52), 26, '#ffb347'); for (let i = 0; i < 7; i++) { const v = at(t, 38 + i * 2, 66 + i * 2); if (v > 0 && v < 1) d.dot(mix(20 + i * 3, -32, v), -8 - Math.sin(v * 3) * (12 + i * 3), 1.7, '#e6f6ff', 0.8); } d.pips(-20, -36, at(t, 54, 84) * 3.3); } },
    ember: { w: 100, h: 54, long: 130, draw(d, t) { d.floor(); const v = at(t, 50, 100); d.key('spark', -26, -38, t > 34 && t < 46); d.fox(t > 36 && t < 100 ? 'mend' : 'idle1', -22, 0); const g = d.g; g.globalAlpha = 1 - v; g.beginPath(); g.roundRect(6, -44 + 40 * v, 26, 44 - 40 * v, 5); g.fillStyle = '#a9def5'; g.fill(); g.strokeStyle = K.INK; g.lineWidth = 1.8; g.stroke(); g.strokeStyle = '#f4fcff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(12, -34 + 30 * v); g.lineTo(18, -24 + 20 * v); g.lineTo(14, -12 + 10 * v); g.stroke(); g.globalAlpha = 1; if (t > 40) { d.glow(-6, -13, 16, 'rgba(255,140,60,.7)'); d.put('ember', -6, -13, 13, { mid: true }); } for (let i = 0; i < 3 && v > 0 && v < 1; i++) { const w = (t * 0.03 + i / 3) % 1; d.dot(18 + i * 5 - 5, -30 - w * 22, 2.4 + w * 2, `rgba(240,248,250,${0.8 * (1 - w)})`, 0); } } },
    nightlight: { w: 90, h: 50, long: 150, draw(d, t) { d.floor(); const v = at(t, 20, 120); d.fox('sit', 0, 0, 1, { charge: v }); d.pips(0, -36, v * 3.3); d.put('nightlight', 30, 0, 20); d.glow(30, -10, 18, 'rgba(255,220,130,.5)'); } },
    // One dash makes it rock. The other fox does the same a moment later, and that is enough.
    two: { w: 170, h: 66, long: 190, draw(d, t) {
      d.floor();
      const falls = at(t, 88, 104);
      const rocks = t > 50 && t < 88 ? Math.sin((t - 50) * 0.36) * 0.17 * (1 - (t - 50) / 60) : 0;
      if (falls < 1) { const k = 50 / K.ATLAS.pile[3]; const side = rocks + falls > 0 ? 12 : -12; const [ax, ay] = K.foot('pile'); K.sprite(d.g, d.images.sprites, 'pile', 40 + side, 0, k, 1, ax + side / k, ay, { turn: falls ? 0.17 + falls ** 2 * 1.1 : rocks }); } else d.put('fallen', 44, 0, 28);
      const run = (when, from) => { const v = soft(at(t, when, when + 12)); const b = at(t, when + 13, when + 32); const x = t < when ? from : mix(from, 24, v) - 18 * b; return [t < when ? 'idle1' : t < when + 13 ? 'dash' : b < 1 ? 'hurt' : 'idle1', x, t < when ? 0 : t < when + 13 ? -3 : -9 * Math.sin(b * Math.PI)]; };
      d.key('dash', -44, -38, t > 32 && t < 44);
      const [p2, x2, y2] = run(76, -62);
      const [p1, x1, y1] = run(38, -40);
      d.fox(p2, t < 110 ? x2 : 6, y2, 1, { old: true, charge: 0.2 });
      d.fox(p1, x1, y1);
      d.burst(24, -14, at(t, 50, 66), 18, '#ffe9a8');
      d.burst(30, -18, at(t, 88, 112), 34, '#ffe9a8');
    } },
    whistle: { w: 140, h: 48, long: 130, draw(d, t) { d.floor(); d.fox('up', 0, 0); d.put('whistle', 9, -29, 9, { mid: true }); for (const o of [0, 10, 20]) d.ring(10, -30, 34 * at(t, 26 + o, 60 + o), `rgba(255,255,255,${t > 26 + o ? 1 - at(t, 26 + o, 60 + o) : 0})`, 1.2); const v = soft(at(t, 60, 84)); d.put('crawl1X', mix(-92, -46, v), 0, 17, { face: 1 }); d.put('ball1X', mix(92, 48, v), 0, 17, { face: -1 }); } },
    chart: { w: 100, h: 56, long: 160, draw(d, t) { d.put('mapItem', 0, -28, 56, { mid: true }); for (let i = 0; i < 5; i++) if (t > 20 + i * 18) { d.g.save(); d.g.translate(-24 + i * 12, -34 + ((i * 7) % 16)); const k = 0.9 * Math.min(1, (t - 20 - i * 18) / 8); d.g.scale(k, k); d.app.painter.g2star(d.g); d.g.restore(); } } },
    ring: { w: 100, h: 56, long: 120, draw(d, t) { const swing = Math.sin(t * 0.21) * 0.4; d.put('bell', 0, -28, 42, { mid: true, turn: swing }); for (const s of [-1, 1]) for (const o of [0, 15, 30]) { const v = ((t + o) % 45) / 45; d.g.strokeStyle = `rgba(255,224,138,${1 - v})`; d.g.lineWidth = 1.8; d.g.beginPath(); d.g.arc(0, -24, 20 + 22 * v, s > 0 ? -0.6 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.6); d.g.stroke(); } } },
    oil: { w: 150, h: 44, long: 80, draw(d, t) { d.floor(); const slow = K.RUN[Math.floor(t / 7) % K.RUN.length]; d.g.save(); d.g.globalAlpha = 0.35; d.put(slow, mix(-70, 26, t / 80), 0, 21); d.g.restore(); const x = mix(-70, 82, t / 80); d.streak(x, 0, 1, 0.5); d.fox(K.RUN[Math.floor(t / 3.6) % K.RUN.length], x, 0, 1, { charge: 0.5 }); } },
    coil: { w: 100, h: 54, long: 120, draw(d, t) { d.floor(); const lit = at(t, 56, 64); d.lamp(14, 0, lit); d.put('coil2', 40, -12, 18, { mid: true }); d.pips(-14, -36, t < 56 ? 2 : 0, 2); d.fox(t > 46 && t < 66 ? 'mend' : 'idle1', -10, 0, 1, { charge: t < 56 ? 0.6 : 0 }); d.burst(21, -28, at(t, 54, 80), 24, '#ffe9a8'); } },
    dyes: { w: 80, h: 44, long: 200, draw(d, t) { d.floor(); d.fox('idle1', 0, 0, 1, { scarf: Math.floor(t / 40), size: 1.4 }); } },
    mothlamp: { w: 130, h: 52, long: 150, draw(d, t) { d.floor(); const v = soft(at(t, 30, 100)); const [x, y] = [mix(-40, 40, v), -34 - Math.sin(v * Math.PI) * 10]; d.fox(t > 36 && t < 110 ? d.stride(t) : 'idle1', mix(-48, 14, at(t, 36, 110)), 0); d.glow(x, y, 16, 'rgba(180,235,255,.6)'); d.put(d.clock % 14 < 7 ? 'moth1' : 'moth2', x, y, 9, { mid: true }); d.put('page', 44, 0, 15); if (t > 100) d.ring(44, -8, 18 * at(t, 100, 126), `rgba(255,224,138,${1 - at(t, 100, 128)})`); } },
    nuts: { w: 90, h: 46, long: 90, draw(d, t) { d.floor(); d.put('nuts', 0, 0, 30 + Math.sin(Math.min(1, t / 16) * 3.14) * 5); } },

    // The six stickers.
    sticker0: thrower((d, t, v, x) => { crawler(d, x, -1); if (v > 0 && v < 1) for (const s of [-1, 0, 1]) d.shot(mix(-20, x - 4, v), -12 + s * v * 20); }),
    sticker1: thrower((d, t, v) => { d.wall(54, -46, 12, 10); const w = at(t, 34, 90); const x = w < 0.6 ? mix(-20, 50, w / 0.6) : mix(50, 4, (w - 0.6) / 0.4); if (w > 0 && w < 1) d.shot(x, -12 - (w < 0.6 ? 0 : (w - 0.6) * 60)); d.burst(50, -12, at(t, 66, 80), 14); }),
    sticker2: thrower((d, t, v, x) => { d.put('wisp1', x, -22, 26); if (v > 0 && v < 1) d.shot(mix(-20, x, v), -10 - 26 * v ** 3); }),
    sticker3: thrower((d, t, v, x) => { crawler(d, x - 22, -1); d.swipe(-22, -11, 1, at(t, 40, 54), 1.2); if (v > 0 && v < 1) { d.shot(mix(-20, x - 26, v), -9); d.shot(mix(-34, x - 40, v), -17); } }),
    sticker4: thrower((d, t, v, x) => { for (const k of [6, x]) if (t < 34 + 40 * ((k + 20) / 90)) crawler(d, k, -1); else d.burst(k, -8, at(t, 34 + 40 * ((k + 20) / 90), 56 + 40 * ((k + 20) / 90)), 20, '#ffb347'); if (v > 0) d.shot(mix(-20, 76, v), -11, 9, '#ff9a6b'); }),
    sticker5: { w: 128, h: 46, long: 110, draw(d, t) { d.floor(); d.put('awake', 46, 0, 24, { face: -1 }); const turn = 46; d.key('strike', -34, -36, t > 38 && t < 48); d.fox(t < 40 ? 'idle1' : t < 45 ? 'wind' : t < 53 ? 'swipe' : 'idle1', -34, 0); d.swipe(-24, -11, 1, at(t, 43, 58)); if (t > 8 && t < turn) d.shot(mix(34, -20, at(t, 8, turn)), -13, 3.6, '#ff6a55'); if (t >= turn && t < 74) d.shot(mix(-20, 40, at(t, turn, 74)), -13); d.burst(42, -14, at(t, 74, 96), 22); } },

    // ── Places where the world works differently ─────────────────────────────
    outside: { w: 300, h: 124, long: 230, draw(d, t) { d.block(-300, 0, 230, 20); d.block(80, 0, 220, 20); const v = at(t, 40, 190); d.put(d.clock % 60 < 30 ? 'moth1' : 'moth2', 40 - t * 0.35, -96 + Math.sin(t * 0.04) * 6, 26, { mid: true }); d.key('jump', -100, -44, t > 32 && t < 60); if (t < 40) d.fox(d.stride(t * 0.7), mix(-140, -96, at(t, 0, 40)), 0); else if (t < 190) d.fox(d.air(v), mix(-96, 104, v), -Math.sin(v * Math.PI) * 86); else d.fox('idle1', 104, 0); d.g.setLineDash([1.4, 6]); d.g.lineCap = 'round'; d.g.lineWidth = 1.8; d.g.strokeStyle = 'rgba(255,255,255,.5)'; d.g.beginPath(); for (let i = 0; i <= 20; i++) d.g.lineTo(mix(-96, 104, i / 20), -11 - Math.sin((i / 20) * Math.PI) * 86); d.g.stroke(); d.g.setLineDash([]); } },
    bilge: { w: 300, h: 124, long: 400, draw(d, t) {
      // Each wheel lets some water out, and what floats goes down with it.
      const turned = soft(at(t, 60, 100)) + soft(at(t, 170, 210));
      const top = -112 + turned * 38;
      d.block(-20, -140, 70, 34);
      d.glow(62, -92, 26, 'rgba(255,215,120,.6)');
      d.put('lastbulb', 62, -92, 16, { mid: true });
      d.water(top, 14);
      d.put(turned > 0 && turned < 2 ? 'tank1' : 'tank0', 30, Math.max(top + 48, -58 + turned * 26), 50);
      d.floor(-300, 300, 4);
      for (const [x, at0] of [[-112, 50], [-52, 160]]) { d.put('wheel0', x + 14, 4, 24); if (t > at0 && t < at0 + 50) d.put('drop', x + 14, 0, 7, { mid: true }); }
      d.key('spark', t < 130 ? -112 : -52, -36, (t > 50 && t < 62) || (t > 160 && t < 172));
      if (t < 46) d.fox('swim1', mix(-150, -118, at(t, 0, 46)), 2); else if (t < 110) d.fox('mend', -118, 4); else if (t < 156) d.fox('swim1', mix(-118, -58, at(t, 110, 156)), 2); else if (t < 220) d.fox('mend', -58, 4);
      else { const v = at(t, 230, 300); const up = soft(v); d.fox(v < 1 ? 'swim1' : 'tread', mix(-58, 100, up), mix(4, top + 16, up), 1, { turn: v < 1 ? -0.5 : 0 }); }
      // The breath: a dial that empties under water and fills again at the top.
      const air = t < 290 ? 1 - at(t, 0, 330) : at(t, 290, 330);
      const g = d.g;
      g.beginPath(); g.moveTo(126, -20); g.arc(126, -20, 12, -1.57, -1.57 + 6.28 * air); g.closePath(); g.fillStyle = air < 0.3 ? '#ff5a4a' : '#8af0ff'; g.fill(); d.ring(126, -20, 12, '#e8dcc0', 2);
    } },
    window: { w: 300, h: 124, long: 330, draw(d, t) {
      d.wall(-150, -124, 20, 14); d.wall(136, -124, 20, 14);
      const [v, w] = [at(t, 40, 130), at(t, 160, 250)];
      const shut = t > 250;
      d.put(shut ? 'crack1' : 'crack0', 126, -78, 34, { mid: true });
      if (!shut) for (let i = 0; i < 6; i++) { const q = (t * 0.03 + i / 6) % 1; d.g.strokeStyle = `rgba(230,250,255,${q})`; d.g.lineWidth = 1.5; d.g.beginPath(); d.g.moveTo(mix(40, 118, q), -30 - i * 16); d.g.lineTo(mix(52, 121, q), mix(-32 - i * 16, -78, 0.3)); d.g.stroke(); }
      d.key('jump', -112, -92, t > 32 && t < 46);
      d.put('cushion', -20 + t * 0.06, -100, 22, { mid: true, turn: t * 0.006 });
      const [x, y] = t < 40 ? [-128, -48] : t < 130 ? [mix(-128, 0, v), mix(-48, -52, v)] : [mix(0, 84, w), mix(-52, -68, w)];
      d.fox(t < 40 ? 'cling' : t < 130 || (w > 0 && !shut) ? 'swim1' : 'tread', x, y, t < 40 ? -1 : 1);
      d.put('tray', shut ? 126 : t < 130 ? 24 : mix(24, 118, w), shut ? -78 : t < 130 ? -62 : mix(-62, -78, w), 26, { mid: true, turn: 0.4 + w * 2 });
      if (shut) d.ring(126, -78, 34 * at(t, 250, 280), `rgba(255,224,138,${1 - at(t, 250, 284)})`);
    } },
    shift: { w: 300, h: 124, long: 360, draw(d, t) {
      d.floor(-300, 300, 4);
      const over = t > 290;
      const v = at(t, 10, 290);
      const g = d.g;
      d.dot(0, -84, 30, '#fdf6e3', 3);
      g.beginPath(); g.moveTo(0, -84); g.arc(0, -84, 25, -1.57, -1.57 + 6.28 * v); g.closePath(); g.fillStyle = over ? '#8ff0a8' : '#ffb347'; g.fill();
      g.strokeStyle = K.INK; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -84); g.lineTo(Math.sin(v * 6.28) * 21, -84 - Math.cos(v * 6.28) * 21); g.stroke();
      if (over) for (const o of [0, 14, 28]) d.ring(0, -84, 30 + 40 * at(t, 290 + o, 330 + o), `rgba(255,224,138,${t > 290 + o ? 1 - at(t, 290 + o, 330 + o) : 0})`);
      // More and more of them, and all of them go home at the bell.
      [[20, -1], [90, 1], [150, -1], [200, 1], [240, -1]].forEach(([from, side], i) => { const come = at(t, from, from + 60); const go = at(t, 296, 350); const x = side * (mix(190, 52 + i * 17, come) + go * 150); if (come > 0) d.put(i % 2 ? (d.clock % 12 < 6 ? 'ball1X' : 'ball2X') : (d.clock % 12 < 6 ? 'crawl1X' : 'crawl2X'), x, 4, 24, { face: go > 0 ? side : -side }); });
      const hop = [[100, 134, -8, 12], [190, 224, 12, -12], [250, 284, -12, 4]].find(([a, b]) => t > a && t < b);
      const x = t < 100 ? -8 : t < 190 ? 12 : t < 250 ? -12 : 4;
      if (hop) d.hop(t, hop[0], hop[1], [hop[2], 4], [hop[3], 4], 32); else d.fox(over ? 'up' : t % 60 < 8 ? 'wind' : t % 60 < 18 ? 'swipe' : 'idle1', x, 4, t % 120 < 60 ? 1 : -1);
    } },
    chimney: { w: 300, h: 124, long: 300, draw(d, t) {
      const fire = at(t, 170, 280);
      const g = d.g;
      for (const x of [-60, 60]) { d.put('grate', x, 14, 16); for (let i = 0; i < 6; i++) { const up = (t * 1.4 + i * 26) % 130; g.strokeStyle = `rgba(255,226,190,${0.6 * (1 - up / 130)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 14 + i * 5.6, -up); g.lineTo(x - 14 + i * 5.6, -up - 14); g.stroke(); } }
      if (fire > 0) { const y = 20 - 62 * fire; const hot = g.createLinearGradient(0, y, 0, 24); hot.addColorStop(0, '#ffe08a'); hot.addColorStop(0.3, '#ff8a35'); hot.addColorStop(1, '#c8321e'); g.fillStyle = hot; g.beginPath(); g.moveTo(-200, 30); for (let x = -200; x <= 200; x += 10) g.lineTo(x, y + Math.sin(x * 0.2 + t * 0.2) * 5 + (Math.abs(x / 10) % 2) * 6); g.lineTo(200, 30); g.fill(); d.glow(0, y, 80, 'rgba(255,150,60,.4)'); }
      const v = at(t, 30, 150);
      const y = t < 30 ? 0 : t < 170 ? -soft(v) * 62 - Math.sin(t * 0.08) * 3 : -62 - at(t, 170, 260) * 34;
      d.fox(t < 30 ? d.stride(t) : t < 170 ? 'apex' : 'leap', t < 30 ? mix(-140, -60, at(t, 0, 30)) : t < 170 ? -60 : mix(-60, 20, at(t, 170, 260)), y);
      d.key('jump', 104, -92, t > 170 && t < 190);
    } },
    corridor: { w: 300, h: 124, long: 360, draw(d, t) {
      d.floor(-300, 300, 4);
      const g = d.g;
      const wx = 190 - t * 1.05;
      const hid = t > 84 && t < 262;
      const x = t < 70 ? mix(-140, -64, at(t, 0, 70)) : t < 270 ? -64 : mix(-64, 120, at(t, 270, 350));
      const far = 120;
      const beam = g.createLinearGradient(wx - 10, 0, wx - far, 0);
      beam.addColorStop(0, 'rgba(255,240,170,.75)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
      g.fillStyle = beam; g.beginPath(); g.moveTo(wx - 10, -34); g.lineTo(wx - far, -52); g.lineTo(wx - far, 4); g.lineTo(wx - 40, 4); g.fill();
      d.put('curfew', wx, 4, 58, { face: -1 });
      const moving = (t > 0 && t < 70) || t > 270;
      d.fox(moving ? d.stride(t) : 'idle1', x, 4, 1, { charge: hid ? 0 : 0.6, dim: hid ? 0.55 : 1 });
      const m = at(t, 60, 84);
      const off = at(t, 262, 300);
      const [mx, my] = off > 0 ? [mix(-78, -110, off), mix(-10, -90, off)] : [mix(-100, -78, soft(m)), mix(-90, -10, soft(m))];
      d.put(hid ? 'moth3' : d.clock % 14 < 7 ? 'moth1' : 'moth2', mx, my, 13, { mid: true });
    } },
    post: { w: 300, h: 124, long: 420, draw(d, t) {
      // Nine lamps, and the light of them climbs the glass over every station until it is full.
      const [a, b] = [-86, 86];
      const each = 12;
      const v = t < each * 9 ? (t % each) / each : 1;
      const open = t > 124;
      for (const x of [a, b]) d.tube(x, open ? -52 : -56, 6.6, Math.min(9, Math.floor(t / each)));
      d.floor(-300, 300, 4);
      d.lamp(-6, 4, Math.min(1, v * 2));
      if (v < 1) for (const s of [-1, 1]) { const x = -6 + s * mix(6, 88, v); d.glow(x, 4, 16, 'rgba(255,220,130,.9)'); d.dot(x, 4, 2.4, '#ffffff', 0); }
      const inside = t > 216 && t < 312;
      d.put(open ? (inside && t < 262 ? 'stop2' : 'stop1') : 'station1', a, 4, open ? 62 : 54);
      d.put(open ? (t > 286 && t < 314 ? 'stop2' : 'stop1') : 'station1', b, 4, open ? 62 : 54);
      for (const x of [a, b]) d.burst(x, -44, at(t, 122, 146), 34, '#ffe9a8');
      d.key('spark', a + 34, -78, t > 200 && t < 212);
      if (t < 150) d.fox('look', -136, 4); else if (t < 190) d.fox(d.stride(t), mix(-136, a, at(t, 150, 190)), 4); else if (t <= 216) d.fox('idle1', a, 4);
      if (t > 226 && t < 248) d.put('capsule', a, mix(-68, -130, at(t, 226, 248)), 10, { mid: true, turn: -1.57 });
      if (t > 270 && t < 292) d.put('capsule', b, mix(-130, -68, at(t, 270, 292)), 10, { mid: true, turn: 1.57 });
      if (t >= 312) d.fox(t < 360 ? d.stride(t) : 'up', mix(b, 124, at(t, 320, 360)), 4);
    } },
  };
  K.DEMOS.cling = K.DEMOS.kick;
  K.DEMOS.again = K.DEMOS.flare;

  // Play one on a canvas of the page, for as long as that is to be seen.
  const running = new Map();
  let ticking = false;
  const tick = (now) => {
    for (const [canvas, it] of running) {
      if (!canvas.isConnected) { running.delete(canvas); continue; }
      if (canvas.offsetParent === null) { if (++it.unseen > 30) running.delete(canvas); continue; }
      it.unseen = 0;
      const { demo, back, zoom = 1 } = it;
      const box = canvas.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      const [w, h] = [Math.max(1, Math.round(box.width * d)), Math.max(1, Math.round(box.height * d))];
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; it.cover = null; }
      const g = canvas.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      if (back) {
        if (!it.cover) { it.cover = Object.assign(document.createElement('canvas'), { width: w, height: h }); back(it.cover.getContext('2d'), w, h); }
        g.drawImage(it.cover, 0, 0);
      }
      const low = 12;
      const k = Math.min(w / demo.w, h / (demo.h + low)) * zoom;
      g.setTransform(k, 0, 0, k, w / 2, h - low * k);
      // Whoever has asked for less movement sees the most telling moment, standing still.
      demo.play(g, matchMedia('(prefers-reduced-motion: reduce)').matches ? demo.long * 0.45 : ((now - it.from) * 60) / 1000);
    }
    ticking = running.size > 0;
    if (ticking) requestAnimationFrame(tick);
  };
  K.playDemo = (canvas, id, app, more = {}) => {
    running.set(canvas, { demo: new K.Demo(id, app), from: performance.now(), unseen: 0, ...more });
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
    return canvas;
  };
  // A new canvas with one on it.
  K.demoCanvas = (id, app, name = 'demo', more) => { const c = document.createElement('canvas'); c.className = name; c.setAttribute('aria-hidden', 'true'); const { w, h } = K.DEMOS[id]; c.style.aspectRatio = `${w} / ${h + 12}`; return K.playDemo(c, id, app, more); };
}

// Courier 17, once it is awake: it stands exactly as Kipinä does, in older paint. And the pile in the doorway
// of the bridge, which takes two to bring down. What both of them do is in engine/mate.blood.
'use strict';

{
  const mix = (a, b, t) => a + (b - a) * t;
  const [AWAY, SITS, FOLLOWS, OUT] = [0, 1, 2, 5];
  const OLD_SCARF = ['#6f9fc4', '#40637f'];
  const ROCKS = 36;
  // The same drawings with a riveted patch on the forehead.
  const old = (name) => `old${name[0].toUpperCase()}${name.slice(1)}`;
  K.oldFox = old;
  K.OLD_SCARF = OLD_SCARF;

  Object.assign(K.Painter.prototype, {
    findMate() {
      this.pile = K.blocks(this.engine, K.TILE.PILE)[0];
      this.oldTail = K.newTail();
      this.oldScarf = K.newScarf();
      this.junk = [];
      this.oldIs = { stride: 0, idle: 0, squash: 0, vx: 0, vy: 0, hit: 0 };
    },

    stepMate(s) {
      const m = s.mate;
      const o = this.oldIs;
      if (s.down && !this.pileFell) this.pileFell = this.time - 999;
      if (!s.down) this.pileFell = 0;
      if (this.rattled > 0) this.rattled--;
      this.stepJunk();
      if (m.how === AWAY) { o.x = undefined; return; }
      const far = o.x === undefined || Math.hypot(m.x - o.x, m.y - o.y) > 40;
      [o.vx, o.vy] = far ? [0, 0] : [m.x - o.x, m.y - o.y];
      if (m.stands && !o.stands && !far) o.squash = 0.16;
      Object.assign(o, { x: m.x, y: m.y, stands: m.stands });
      const walks = m.stands && Math.abs(o.vx) > 0.4;
      o.stride = walks ? o.stride + Math.abs(o.vx) : 0;
      o.idle = walks || !m.stands || m.strike ? 0 : o.idle + 1;
      o.squash *= 0.8;
      if (o.hit > 0) o.hit--;
      this.oldTail.step(o.vx, o.vy, m.face, 0.7);
      this.oldScarf.step(o.vx, o.vy, m.face, 0.6);
      const plight = K.plight({ hp: m.hp, maxHp: m.most });
      if (m.how === OUT ? this.time % 14 === 0 : plight === 3 && this.time % 11 === 0) this.fx.smoke(m.x + 5 - m.face * 3, m.y + 3, 1);
    },

    matePose(m) {
      const o = this.oldIs;
      // Out of a sleep of a hundred years: it sits up, stretches and gets to its feet.
      const up = this.time - (o.woke ?? -999);
      if (up < 130 && Math.abs(o.vx) < 0.4) return up < 56 ? 'sit' : up < 104 ? 'up' : 'look';
      if (m.how === OUT) return 'off';
      if (m.mercy > 68) return 'hurt';
      if (m.dashes) return 'dash';
      if (m.strike > 0) return m.aim === 1 ? 'up' : m.aim === 2 ? 'down' : m.strike > 11 ? 'wind' : m.strike > 5 ? 'swipe' : 'follow';
      if (m.clings) return 'cling';
      if (!m.stands) return o.vy < -1.6 ? 'leap' : o.vy < 1.6 ? 'apex' : 'fall';
      if (Math.abs(o.vx) > 0.4) return K.RUN[Math.floor(o.stride / 8.5) % K.RUN.length];
      if (o.idle > (m.how === SITS ? 40 : 700)) return 'sit';
      return o.idle % 310 > 284 ? 'idle2' : 'idle1';
    },

    drawMate(was, s, blend) {
      const m = s.mate;
      const o = this.oldIs;
      if (m.how === AWAY || !this.sees(m.x, m.y, 10, 14)) return;
      const g = this.g;
      const b = was.mate && was.mate.how && Math.hypot(was.mate.x - m.x, was.mate.y - m.y) < 40 ? was.mate : m;
      const x = mix(b.x, m.x, blend) + 5;
      const y = mix(b.y, m.y, blend) + 14;
      const name = this.matePose(m);
      const k = K.HERO_SCALE;
      const face = m.face;
      const [ax, ay, nx, ny, tx, ty] = K.HERO[name];
      const tall = 1 - o.squash + (name === 'idle1' ? Math.sin(this.time * 0.06 + 2) * 0.012 : 0);
      const wide = 1 + o.squash * 0.8;
      const place = (px, py) => [x + (px - ax) * k * wide * face, y + (py - ay) * k * tall];
      if (m.stands) {
        g.fillStyle = 'rgba(5,6,16,.4)';
        g.beginPath();
        g.ellipse(x, y + 0.4, 6.5, 1.4, 0, 0, 7);
        g.fill();
      }
      if (m.dashes && this.time % 2 === 0 && o.ghost !== this.time) { o.ghost = this.time; this.fx.ghosts.push({ x, y, face, age: 0, life: 13 }); }
      g.save();
      if (m.mercy > 0 && m.mercy <= 68 && m.how !== OUT && (this.time >> 2) % 2) g.globalAlpha = 0.45;
      const out = m.how === OUT;
      const tip = K.drawTail(g, this.art.images.tail, this.oldTail, ...place(tx, ty), face, blend, out ? 0.1 : 0.55);
      const neck = place(nx, ny);
      K.drawScarf(g, this.oldScarf, neck[0] - 1.6 * face, neck[1] + 0.3, blend, OLD_SCARF);
      K.sprite(g, this.art.images.sprites, old(name), x, y, k, face, ax, ay, { tall, wide });
      if (!out) this.drawGaze({ hp: m.hp, maxHp: m.most, face }, name, place, 0, wide);
      if (o.hit > 0) K.sprite(g, this.white, old(name), x, y, k, face, ax, ay, { tall, wide, alpha: 0.75 });
      if (name !== 'off') this.drawKnot(neck, 0, face, OLD_SCARF[0]);
      g.restore();
      this.glow(...tip, out ? 12 : 23, `rgba(255,205,80,${out ? 0.2 : 0.42 + 0.05 * Math.sin(this.time * 0.13)})`);
      if (m.strike > 2) this.slash({ strike: m.strike, face, aim: m.aim, abilities: 0 }, x, y, blend);
      if (out) this.above(() => this.dizzy(x + face * 6, y - 14));
    },

    // ── The doorway of the bridge ──────────────────────────────────────────

    // Beds, bolsters and watering cans, as high as the door. It rocks, and it comes down.
    drawPile(s) {
      const p = this.pile;
      if (!p || !this.sees(p.x - 30, p.y - 20, p.w + 90, p.h + 20)) return;
      const foot = p.y + p.h + 1;
      const k = (p.h + 9) / K.ATLAS.pile[3];
      const since = this.time - this.pileFell;
      if (s.down && since > 16) {
        this.place('fallen', p.x + p.w * 0.5 + 2, foot, { wide: 62 });
        return;
      }
      // After a blow it swings on its feet, a little less each time. Claws only make it tremble.
      const t = ROCKS - s.rocking;
      let turn = s.rocking ? Math.sin(t * 0.36) * 0.17 * (s.rocking / ROCKS + 0.25) : 0;
      let x = p.x + p.w / 2;
      if (this.rattled > 0) x += Math.sin(this.time * 2.4) * this.rattled * 0.12;
      if (s.down) turn = 0.17 + (since / 16) ** 2 * 1.1;
      // It turns about the foot that stays on the floor.
      const side = turn > 0 ? 13 : -13;
      const [ax, ay] = K.foot('pile');
      K.sprite(this.g, this.art.images.sprites, 'pile', x + side, foot, k, 1, ax + side / k, ay, { turn });
    },

    // Everything that was lying on top flies off.
    spill(x, y, n, hard) {
      for (let i = 0; i < n; i++) this.junk.push({ name: i % 3 === 2 ? 'pillow' : 'dentedCan', x: x + (Math.random() - 0.3) * 26, y: y - Math.random() * 34, vx: (Math.random() * 1.6 + 0.3) * hard, vy: -1.6 - Math.random() * 2.4 * Math.abs(hard), turn: Math.random() * 6, spin: (Math.random() - 0.5) * 0.4, age: 0 });
    },

    stepJunk() {
      const T = K.TILE;
      const solid = (x, y) => [T.HULL, T.SLICK, T.LEDGE].includes(this.engine.tile(Math.floor(x / 16), Math.floor(y / 16)));
      this.junk = this.junk.filter((o) => {
        o.vy += 0.24;
        if (o.vy > 0 && solid(o.x, o.y + 5 + o.vy)) {
          if (o.vy > 1.4 && o.name === 'dentedCan') this.onClink?.();
          o.vy *= -0.42;
          o.vx *= 0.66;
          o.spin *= 0.6;
          if (Math.abs(o.vy) < 0.5) o.vy = o.spin = 0;
        } else o.y += o.vy;
        if (!solid(o.x + o.vx, o.y)) o.x += o.vx; else o.vx *= -0.5;
        o.turn += o.spin;
        return ++o.age < 420;
      });
    },

    drawJunk() { for (const o of this.junk) this.place(o.name, o.x, o.y, { wide: o.name === 'pillow' ? 14 : 12, mid: true, turn: o.turn, alpha: Math.min(1, (420 - o.age) / 60) }); },
  });

  // ── What it says and how it sounds ───────────────────────────────────────

  K.MateTalk = {
    metMate(e, s) {
      const E = K.EV;
      const p = this.painter;
      const fx = p.fx;
      const play = (n) => this.sound.fxPlay(n);
      const pick = (list) => list[Math.floor(Math.random() * list.length)];
      switch (e.what) {
        case E.JOINED:
          play('hello');
          fx.ring(e.x, e.y + 4, 26, '#ffe08a', 18);
          if (Math.random() < 0.4) fx.say(this.nextLine('joins', K.COURIER.joins), 'courier', 90);
          return true;
        case E.STAYED: if (!s.dead) fx.say(this.nextLine('stays', K.COURIER.stays), 'courier', 170); return true;
        case E.MATE_HURT:
          play('clang');
          p.oldIs.hit = 8;
          fx.lines(e.x, e.y, 7, ['#fff3c4', '#9fc4e6'], 4);
          return true;
        case E.MATE_OUT:
          play('fizz'); play('clang');
          p.oldIs.hit = 10;
          fx.word('KLONK!', e.x, e.y - 18, 18, '#fdfaf0', '#3a6fa8');
          fx.puff(e.x, e.y + 6, 9, 18, '#8d95a3');
          this.soon(30, () => fx.say(this.nextLine('out', K.COURIER.out), 'courier', 130));
          return true;
        case E.RATTLED:
          play('clang');
          p.rattled = 14;
          fx.word(pick(['CLANK!', 'TINK-TONK!', 'RATTLE!']), e.x + 8, e.y - 20, 13);
          fx.lines(e.x, e.y, 5, ['#ffe08a', '#c9a24c'], 3);
          this.input.rumble(0.3, 0.3, 80);
          return true;
        case E.ROCKED:
          play('slam');
          this.soon(9, () => play('clang'));
          fx.word(pick(['CREEEAK!', 'WOBBLE!', 'KLATTER!']), e.x + 12, e.y - 34, 19);
          fx.puff(e.x, e.y + 8, 7, 16, '#c9c0b0');
          fx.bump(5);
          p.spill(e.x + 12, e.y, 1, -0.7);
          this.input.rumble(0.8, 0.4, 220);
          // Alone it is no use. Somebody on the loudspeakers has an opinion about that.
          if (!e.value && s.mate.how !== FOLLOWS) this.soon(80, () => this.speaker.say('pile'));
          return true;
        case E.TOPPLED:
          play('slam'); play('clang');
          this.soon(10, () => play('slam'));
          p.pileFell = p.time;
          p.spill(e.x + 10, e.y, 9, 1.9);
          fx.flash = 0.35;
          fx.bump(9);
          fx.word('KRRRASSSH!', e.x + 24, e.y - 40, 27, '#fdfaf0', '#d8322e');
          fx.puff(e.x + 16, e.y + 8, 18, 46, '#d9d2c4');
          this.input.rumble(1, 0.8, 420);
          this.keep();
          this.soon(150, () => this.speaker.say('cans'));
          return true;
        case E.LURED:
          if (Math.random() < 0.55) fx.say(pick(K.WARDEN.lamp), 'warden', 60);
          return true;
      }
      return false;
    },
  };
}

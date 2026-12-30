// Puts each frame together: background, room, machines, Kipinä, effects, light and the meters.
'use strict';

K.Art = class {
  constructor() { this.images = {}; }

  load(names, progress = () => {}) {
    let done = 0;
    return Promise.all(names.map((name) => this.get(name).then((im) => { progress(++done / names.length); return im; })));
  }

  // One image by name. Story art is fetched only when it is about to be shown.
  get(name) {
    this.waiting ??= {};
    this.waiting[name] ??= new Promise((ok) => {
      const ask = (tries) => {
        const im = new Image();
        im.onload = () => { this.images[name] = im; ok(im); };
        im.onerror = () => {
          if (tries) { setTimeout(ask, 1200, tries - 1); return; }
          console.error('missing picture', name);
          ok(null);
        };
        im.src = `art/${name}.webp`;
      };
      ask(3);
    });
    return this.waiting[name];
  }
};

{
  const mix = (a, b, t) => a + (b - a) * t;
  const near = (a, b) => Math.abs(a - b) < 40;

  K.Painter = class {
    constructor(canvas, engine, art) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d', { alpha: false });
      this.engine = engine;
      this.art = art;
      this.ink = [];      // stamp marks on the floor
      this.husks = [];    // what is left of carriers
      this.lights = [];   // where the northern-lights tail has been
      this.rooms = new Map();
      this.fx = new K.Effects();
      this.tail = K.newTail();
      this.scarf = K.newScarf();
      this.time = 0;
      this.stride = 0;
      this.idle = 0;
      this.spin = 0;
      this.squash = 0;
      this.findThings();
      this.findForces();
      this.findFriends();
      this.findLight();
    }

    // Once the pictures are here: each of them again in plain white, for the flash when something is hit.
    dress() {
      this.white = new K.Tint(this.art.images.sprites, '#fff');
      // And in dark blue, for things that are switched off.
      this.shade = new K.Tint(this.art.images.sprites, '#10182c');
      // The tail without any static in it, for the meter.
      const tail = this.art.images.tail;
      const tinted = (layers) => {
        const made = Object.assign(document.createElement('canvas'), { width: tail.width, height: tail.height });
        const c = made.getContext('2d');
        c.drawImage(tail, 0, 0);
        for (const [how, color] of layers) { c.globalCompositeOperation = how; c.fillStyle = color; c.fillRect(0, 0, tail.width, tail.height); }
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(tail, 0, 0);
        return made;
      };
      this.cold = tinted([['saturation', '#808080'], ['multiply', '#5f7488']]);
      // And with it. Orange is for the bulbs, blue for the static.
      this.live = tinted([['color', '#35b8f0'], ['screen', '#16384c']]);
      this.kept = new Map();
    }

    // A small part of the picture that hardly ever changes: painted once for each `state`, and then only copied.
    // Clipping and painting on the side are what a graphics chip is slowest at, so that is done here, in memory.
    keepsake(name, state, wide, high, scale, paint) {
      let c = this.kept.get(name);
      const [w, h] = [Math.ceil(wide * scale), Math.ceil(high * scale)];
      if (!c || c.width !== w || c.height !== h) {
        c = Object.assign(document.createElement('canvas'), { width: w, height: h });
        c.pen = c.getContext('2d', { willReadFrequently: true });
        c.state = null;
        this.kept.set(name, c);
      }
      if (c.state !== state) {
        c.state = state;
        const g = c.pen;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, w, h);
        g.setTransform(scale, 0, 0, scale, 0, 0);
        g.save();
        paint(g);
        g.restore();
      }
      return c;
    }

    resize(wide, high) {
      if (this.canvas.width === wide && this.canvas.height === high) return;
      this.canvas.width = wide;
      this.canvas.height = high;
      this.scale = wide / K.VIEW_W;
      // Meters and words stay readable on small screens.
      this.small = Math.min(1.9, Math.max(1, 2.5 / (this.scale / (window.devicePixelRatio || 1))));
      this.rooms.clear();
      this.brewing = null;
    }

    room(i) {
      let r = this.rooms.get(i);
      if (!r) {
        r = this.brewing?.i === i ? this.brew(Infinity) : K.paintRoom(this.engine, this.art, i, Math.min(this.scale, 4.8));
        this.rooms.set(i, r);
      }
      return r;
    }

    // Work on the picture of a room for so many milliseconds. Answers it once it is done.
    brew(time) {
      const until = performance.now() + time;
      do {
        const r = this.brewing.work.next();
        if (r.done) { this.brewing = null; return r.value; }
      } while (performance.now() < until);
      return null;
    }

    // Paint the rooms closest to Kipinä ahead of time, a little in each frame, and forget the
    // furthest: big canvases are costly, above all on phones.
    prepare(s) {
      const most = matchMedia('(pointer: coarse)').matches ? 4 : 6;
      if (this.brewing) {
        const { i } = this.brewing;
        const r = this.brew(2.5);
        if (r) this.rooms.set(i, r);
        return;
      }
      if (this.time % 10) return;
      const far = (i) => { const r = K.RECTS[i]; return Math.hypot(Math.max(r.x - s.x, 0, s.x - r.x - r.w), Math.max(r.y - s.y, 0, s.y - r.y - r.h)); };
      const order = K.RECTS.map((_, i) => i).sort((a, b) => far(a) - far(b));
      const next = order.slice(0, most).find((i) => !this.rooms.has(i) && far(i) < 420);
      for (const i of order.slice(most)) this.rooms.delete(i);
      if (next !== undefined) this.brewing = { i: next, work: K.roomPainter(this.engine, this.art, next, Math.min(this.scale, 4.8)) };
    }

    // Once per game step.
    step(s) {
      this.time++;
      this.fx.step();
      const moving = s.grounded && Math.abs(s.vx) > 0.4;
      this.stride = moving ? this.stride + Math.abs(s.vx) : 0;
      this.idle = moving || !s.grounded || s.strike ? 0 : this.idle + 1;
      if (this.spin > 0) this.spin--;
      this.squash *= 0.8;
      // In water, and where there is no weight, everything soft drifts.
      const drifts = s.wet || s.room === 19;
      this.tail.step(s.vx, s.vy, s.face, drifts ? 2.6 : 1);
      this.scarf.step(s.vx, s.vy, s.face, drifts ? 3 : 0.6);
      this.stepThings(s);
      this.stepForces(s);
      this.stepFriends(s);
      this.stepStations(s);
      this.stepEyes(s);
      this.stepInk(s);
      this.stepWake(s);
      this.stepBody(s);
      this.stepLight(s);
      this.stepGlass();
      this.prepare(s);
      // Kneel for a moment when a spark is given.
      if (this.tending > 0) this.tending--;
      const own = s.abilities;
      this.colors = K.STICKERS.slice(0, 6).filter((_, i) => own & (1024 << i)).map((k) => k.color);
    }

    // The marks of the great stamp, and the northern lights that follow a tail once every lamp is lit.
    stepInk(s) {
      this.ink = this.ink.filter((m) => ++m.age < 520);
      this.husks = this.husks.filter((h) => ++h.age < 420);
      for (const h of this.husks) {
        const under = this.engine.tile(Math.floor(h.x / 16), Math.floor((h.y + h.fall) / 16));
        if (h.down || under === K.TILE.AIR) { if (!h.down) { h.y += h.fall; h.fall = Math.min(h.fall + 0.3, 6); } } else { h.down = true; h.y = Math.floor((h.y + h.fall) / 16) * 16; }
      }
      if (s.bright < 3) return;
      this.lights.push([s.x + 5 - s.face * 9 - s.vx * 1.5, s.y + 6 - s.vy, this.time]);
      if (this.lights.length > 44) this.lights.shift();
      const [a, b] = this.lights.slice(-2);
      if (b && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 60) this.lights = [b];
    }

    stampInk(x, y) { this.ink.push({ x, y, age: 0, text: K.INK_STAMPS[(Math.random() * K.INK_STAMPS.length) | 0], turn: (Math.random() - 0.5) * 0.5 }); }

    drawInk() {
      const g = this.g;
      for (const m of this.ink) {
        if (!this.sees(m.x, m.y)) continue;
        g.save();
        g.translate(m.x, m.y - 20);
        g.rotate(m.turn);
        g.globalAlpha = 0.85 * Math.min(1, (520 - m.age) / 160);
        const a = K.ATLAS.postmark;
        K.sprite(g, this.art.images.sprites, 'postmark', 0, 0, 0.2, 1, a[4] + a[2] / 2, a[5] + a[3] / 2);
        g.font = '10px Bangers, Impact, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#c23b28';
        g.fillText(m.text, -6, 0.5);
        g.restore();
      }
    }

    // The empty pot rocks for a moment and stays for a while.
    leaveHusk(x, y, night) { this.husks.push({ x, y: y - 2, fall: 0, down: false, age: 0, name: night ? 'carryHuskX' : 'carryHusk' }); }

    drawHusks() {
      for (const h of this.husks) {
        if (!this.sees(h.x, h.y)) continue;
        const [ax, ay] = K.foot(h.name);
        K.sprite(this.g, this.art.images.sprites, h.name, h.x, h.y + 1, K.FOES[9].scale, 1, ax, ay, { turn: Math.sin(h.age * 0.45) * 0.16 * Math.max(0, 1 - h.age / 50), alpha: Math.min(1, (420 - h.age) / 90) });
      }
    }

    drawAurora() {
      const g = this.g;
      const n = this.lights.length;
      if (n < 3) return;
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const [color, tall, wave, lift] of [['80,255,170', 24, 0.09, 0], ['70,210,255', 18, 0.13, 3], ['255,110,215', 13, 0.11, 7]]) {
        for (let i = 1; i < n; i++) {
          const [x0, y0, t0] = this.lights[i - 1];
          const [x1, y1, t1] = this.lights[i];
          const age = (this.time - t1) / 46;
          const k = Math.max(0, 1 - age) * Math.min(1, i / 4 + 0.2);
          const up = (t) => tall * (0.55 + 0.45 * Math.sin(t * wave + lift)) * (0.5 + age * 0.9);
          const base0 = y0 + 5 + Math.sin(t0 * 0.12 + lift) * 2;
          const base1 = y1 + 5 + Math.sin(t1 * 0.12 + lift) * 2;
          const fade = g.createLinearGradient(0, base1, 0, base1 - up(t1));
          fade.addColorStop(0, `rgba(${color},${0.34 * k})`);
          fade.addColorStop(1, `rgba(${color},0)`);
          g.fillStyle = fade;
          g.beginPath();
          g.moveTo(x0, base0);
          g.lineTo(x1, base1);
          g.lineTo(x1, base1 - up(t1));
          g.lineTo(x0, base0 - up(t0));
          g.fill();
        }
      }
      g.restore();
    }

    // Which drawing of Kipinä fits this moment.
    pose(s) {
      if (s.waking) return this.wakingPose(s);
      if (s.spiked || s.mercy > 68) return 'hurt';
      if (s.dash > 0) return 'dash';
      if (s.riding && !s.strike) return 'sit';
      if (s.strike > 0) {
        if (s.aim === 1) return 'up';
        if (s.aim === 2) return 'down';
        return s.strike > 11 ? 'wind' : s.strike > 5 ? 'swipe' : 'follow';
      }
      if (this.tending > 0 && s.grounded && Math.abs(s.vx) < 0.6) return 'mend';
      if (s.sliding) return 'cling';
      if (s.room === 19 || s.wet) return Math.hypot(s.vx, s.vy) > 0.8 ? ((this.time >> 3) % 2 ? 'swim1' : 'swim2') : 'tread';
      if (!s.grounded) return this.spin ? 'flip' : s.vy < -1.6 ? 'leap' : s.vy < 1.6 ? 'apex' : 'fall';
      if (s.press) return 'push';
      const weary = !s.lookUp && !(s.resting && this.idle > 24) && this.wearyPose(s);
      if (weary) return weary;
      if (Math.abs(s.vx) > 0.4) return K.RUN[Math.floor(this.stride / 8.5) % K.RUN.length];
      if (s.lookUp) return 'look';
      if (s.resting && this.idle > 24) return 'sit';
      if (this.idle > 600) return 'sit';
      return this.idle % 260 > 236 ? 'idle2' : 'idle1';
    }

    frame(was, s, blend) {
      this.quiet = s.dead || s.waking;   // nothing to be warned of
      const g = this.g;
      const z = this.scale;
      const at = (name) => (near(was[name], s[name]) ? mix(was[name], s[name], blend) : s[name]);
      let camX = mix(was.camX, s.camX, blend);
      let camY = mix(was.camY, s.camY, blend);
      if (Math.abs(was.camX - s.camX) > 300 || Math.abs(was.camY - s.camY) > 200) { camX = s.camX; camY = s.camY; }
      // Near the end of a room the fox would stand under the controls of a small phone. The view goes on a
      // little there, so that no thumb is on it.
      const plain = camX;
      if (this.cover) {
        const from = at('x') + 5 - camX;
        const { left, right } = this.cover;
        camX += Math.min(100, Math.max(0, from - (K.VIEW_W - right - 14))) - Math.min(100, Math.max(0, left + 14 - from));
      }
      this.over = [];
      const jolt = this.fx.shake * K.options.shake;
      const sx = Math.sin(this.time * 2.3) * jolt;
      const sy = Math.cos(this.time * 3.1) * jolt;
      this.cam = { x: camX, y: camY };
      const seen = { x: camX + sx, y: camY + sy };
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = K.INK;
      g.fillRect(0, 0, this.canvas.width, this.canvas.height);
      g.setTransform(z, 0, 0, z, -seen.x * z, -seen.y * z);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'medium';

      for (let i = 0; i < K.RECTS.length; i++) {
        const r = K.RECTS[i];
        if (r.x > camX + K.VIEW_W || r.x + r.w < camX || r.y > camY + K.VIEW_H || r.y + r.h < camY) continue;
        // A room that shows only because of that waits until its picture is painted in the background.
        if (!this.rooms.has(i) && (r.x > plain + K.VIEW_W || r.x + r.w < plain)) continue;
        g.save();
        g.beginPath();
        g.rect(r.x, r.y, r.w, r.h);
        g.clip();
        this.knowsMoths = s.moths;
        this.backdrop(i, r, camX, camY);
        g.restore();
        const layer = this.room(i);
        g.drawImage(layer.canvas, r.x, r.y, r.w, r.h);
      }

      // Whoever leans on a curtain of static sinks into it a little.
      const px = at('x') + 5 + (s.press ? s.face * Math.min(7, 1.5 + s.press * 0.4) + Math.sin(this.time * 1.9) * 0.5 : 0);
      const py = at('y') + 14;
      if (!s.dead && !s.waking) this.glow(px, py - 8, 40 + 50 * this.spark(s), `rgba(${this.tailColor(s)},${0.1 + 0.16 * this.spark(s)})`);
      this.drawThings(s);
      this.drawFriends(s);
      this.drawFinds(s);
      this.drawPurses(s);
      this.drawEcho(s);
      this.drawInk(s);
      this.drawHusks();
      this.drawWater(s, false);
      this.drawTank(s);
      this.drawFoes(was, s, blend);
      this.drawStreaks();
      this.drawFields(s);
      this.drawLoose(s, true);
      this.drawFox(s, px, py, blend);
      this.drawSettled(blend);
      this.drawFoes(was, s, blend, true);
      this.drawLoose(s, false);
      this.drawPet();
      this.drawShots(was, s, blend);
      this.drawLoot();
      this.drawFlaps();
      this.drawHeat(s);
      this.drawWater(s, true);
      this.drawLastBulb(s);
      this.drawVeils(s);
      this.drawWind(s);
      this.fx.draw(g, blend);
      this.fx.drift(g, s.room, camX, camY, this.time + blend);
      this.darkness(px, py - 8, s);
      this.drawLamplight(s);
      this.drawAbove();
      this.drawPour();
      this.drawDrops(s);
      this.drawBurst();
      this.drawArrival(s);
      this.drawGhost(s);
      this.drawThought(s, px, py);
      this.drawWaySigns(s);
      this.drawPrompt(s);
      this.drawLesson();
      this.fx.drawWords(g, blend, this.small);
      this.drawBubbles(s, camX, camY);
      this.drawCables(s);
      if (K.options.xray) this.drawXray(s);
      if (this.fx.flash > 0.02) {
        g.fillStyle = `rgba(255,250,235,${this.fx.flash})`;
        g.fillRect(camX - 20, camY - 20, 440, 270);
      }

      g.setTransform(1, 0, 0, 1, 0, 0);
      this.meters(s);
    }

    // What the rules see: tiles, boxes, states and numbers.
    drawXray(s) {
      const g = this.g;
      const T = K.TILE;
      const { x: cx, y: cy } = this.cam;
      const size = 6.2 * Math.sqrt(this.small);
      g.save();
      g.fillStyle = 'rgba(6,10,20,.32)';
      g.fillRect(cx - 20, cy - 20, K.VIEW_W + 40, K.VIEW_H + 40);
      g.lineWidth = 0.6;
      g.font = `700 ${size}px "Comic Neue", sans-serif`;
      g.textBaseline = 'bottom';
      g.textAlign = 'left';
      const colors = { [T.HULL]: '#4f86a0', [T.SLICK]: '#7f8cff', [T.LEDGE]: '#ffd23f', [T.SPIKES]: '#ff5a6e', [T.STATIC]: '#5ff0ff', [T.DRAFT]: '#ffb070' };
      for (let r = Math.floor(cy / 16); r <= (cy + K.VIEW_H) / 16; r++) {
        for (let c = Math.floor(cx / 16); c <= (cx + K.VIEW_W) / 16; c++) {
          const t = this.engine.tile(c, r);
          if (!t) continue;
          g.strokeStyle = colors[t] || '#c98cff';
          g.strokeRect(c * 16 + 0.5, r * 16 + 0.5, 15, t === T.LEDGE ? 5 : 15);
        }
      }
      const box = (x, y, w, h, color, ...lines) => {
        g.lineWidth = 1.1;
        g.strokeStyle = color;
        g.strokeRect(x, y, w, h);
        g.fillStyle = color;
        lines.forEach((l, i) => g.fillText(l, x, y - 2 - (lines.length - 1 - i) * size));
      };
      const SIZE = [[20, 13], [14, 16], [16, 18], [40, 46], [26, 16], [17, 16], [34, 36], [18, 24], [26, 14], [22, 20], [11, 8], [26, 11]];
      const DOES = ['wanders', 'winds up', 'rushes', 'recovers', 'crouches', 'leaps', 'fires', 'stunned', 'kneels', 'watches'];
      for (const f of s.foes) if (f.hp > 0 && this.sees(f.x, f.y)) box(f.x, f.y, ...(f.kind === 4 && f.night ? [56, 34] : SIZE[f.kind]), '#ff8a5c', `${DOES[f.state]} ${f.clock}`, `strength ${f.hp}`);
      for (const o of s.shots) box(o.x, o.y, 8, 8, o.kind > 1 ? '#8dff9a' : '#ff5a6e');
      this.engine.lamps.forEach((m, i) => { if (s.lamps & (1 << i) && this.sees(m.col * 16, m.row * 16)) box(m.col * 16 + 8 - 42, m.row * 16 + 8 - 36, 84, 72, '#ffe08a', `light ${s.glows[i].toFixed(1)}`); });
      box(s.x, s.y, 10, 14, '#8dff9a', `${s.x.toFixed(1)}, ${s.y.toFixed(1)}`, `speed ${s.vx.toFixed(1)}, ${s.vy.toFixed(1)}`);
      g.beginPath();
      g.moveTo(s.x + 5, s.y + 7);
      g.lineTo(s.x + 5 + s.vx * 8, s.y + 7 + s.vy * 8);
      g.stroke();
      g.restore();
    }

    // The far view, moving slower than the room.
    backdrop(i, r, camX, camY) {
      const g = this.g;
      const info = K.ROOMS[i];
      const im = this.art.images[`bg-${info.bg}`];
      const slow = 0.42;
      const x = Math.min(Math.max(camX, r.x), r.x + r.w - K.VIEW_W);
      const y = Math.min(Math.max(camY, r.y), r.y + r.h - K.VIEW_H);
      const wide = K.VIEW_W + (r.w - K.VIEW_W) * slow;
      const high = K.VIEW_H + (r.h - K.VIEW_H) * slow;
      const k = Math.max(wide / im.width, high / im.height);
      const left = x - (x - r.x) * slow - (im.width * k - wide) / 2;
      const top = y - (y - r.y) * slow - (im.height * k - high) / 2;
      g.drawImage(im, left, top, im.width * k, im.height * k);
      if (i === 7 && this.knowsMoths) this.moths(x, y);
      g.fillStyle = info.haze;
      g.globalAlpha = 0.34;
      g.fillRect(r.x, r.y, r.w, r.h);
      g.globalAlpha = 1;
    }

    // Something large, circling outside the observatory dome.
    moths(x, y) {
      const g = this.g;
      for (let i = 0; i < 3; i++) {
        const t = this.time * 0.0016 * (1 + i * 0.23) + i * 2.4;
        const mx = x + 200 + Math.cos(t) * (230 - i * 30);
        const my = y + 58 + Math.sin(t * 1.7) * 30 + i * 9;
        const size = 17 + i * 6;
        const beat = Math.abs(Math.sin(this.time * 0.03 + i * 2)) * 0.75 + 0.25;
        g.save();
        g.translate(mx, my);
        g.rotate(Math.sin(t * 1.7) * 0.3);
        g.fillStyle = 'rgba(12,12,30,.5)';
        g.strokeStyle = 'rgba(178,140,255,.4)';
        g.lineWidth = 0.8;
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(side * size * 0.6 * beat, -size, side * size * 1.6 * beat, -size * 0.8, side * size * 1.3 * beat, 0);
          g.bezierCurveTo(side * size * 1.1 * beat, size * 0.7, side * size * 0.4 * beat, size * 0.7, 0, size * 0.15);
          g.fill();
          g.stroke();
        }
        g.restore();
      }
    }

    glow(x, y, size, color) {
      const g = this.g;
      const light = g.createRadialGradient(x, y, 0, x, y, size);
      light.addColorStop(0, color);
      light.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = light;
      g.fillRect(x - size, y - size, size * 2, size * 2);
      g.globalCompositeOperation = 'source-over';
    }

    drawFinds(s) {
      const g = this.g;
      this.engine.finds.forEach((f, i) => {
        if (s.taken & (1 << i) || f.what === 'L') return;
        const look = K.FINDS[f.what];
        const bob = Math.sin(this.time * 0.05 + i) * 2.2;
        const x = f.col * 16 + 8;
        const y = f.row * 16 + 6 + bob;
        if (!this.sees(x, y)) return;
        const gift = (f.what > '0' && f.what < '7') || f.what === 'i';
        this.glow(x, y, gift ? 58 : 32, `rgba(${look.light},.4)`);
        if (gift) {
          // Turning rays, so an ability is seen from across a room.
          g.save();
          g.translate(x, y);
          g.rotate(this.time * 0.008);
          g.fillStyle = `rgba(${look.light},.16)`;
          for (let k = 0; k < 8; k++) {
            g.rotate(Math.PI / 4);
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(-7, -42);
            g.lineTo(7, -42);
            g.fill();
          }
          g.restore();
        }
        this.place(look.name, x, y, { high: look.high, mid: true, turn: f.what === 's' ? Math.sin(this.time * 0.05 + i) * 0.12 : 0 });
      });
    }

    foePose(f) {
      if (f.daze) return { 0: 'coil', 1: 'wisp2', 2: 'recoil', 5: 'dizzy', 7: 'doorOpen', 8: 'stamper', 9: 'carryWind', 10: 'miteTumble', 11: 'eelLimp' }[f.kind] || 'moth1';
      if (f.kind === 0) return f.state === 1 ? 'coil' : f.state === 2 ? 'charge' : (this.time >> 3) % 2 ? 'crawl1' : 'crawl2';
      if (f.kind === 1) return f.hurt || f.state === 1 ? 'angry' : f.state === 5 ? 'dive' : f.state === 2 ? (Math.hypot(f.vx, f.vy) > 0.9 ? 'dive' : 'angry') : (this.time >> 5) % 2 ? 'wisp1' : 'wisp2';
      if (f.kind === 2) return f.state === 1 ? 'aim' : f.state === 3 ? 'recoil' : f.near ? 'awake' : 'asleep';
      if (f.kind === 4) return f.hurt ? 'mothOh' : f.state === 4 ? ((this.time + f.id * 40) % 130 < 14 ? 'moth1' : 'moth3') : ['moth1', 'moth2', 'moth3', 'moth2'][((this.time + f.id * 7) >> (f.night ? 3 : 2)) % 4];
      if (f.kind === 11) return f.state === 1 ? 'eelCoil' : f.state === 5 ? 'eelZap' : f.state === 3 || f.state === 7 ? 'eelLimp' : ['eel1', 'eel3', 'eel2', 'eel3'][(this.time >> (f.state === 2 ? 2 : 3)) % 4];
      if (f.kind === 12) return { 1: 'curfewSees', 2: 'curfewRuns', 8: 'curfewZzz' }[f.state] || 'curfew';
      if (f.kind === 5) return f.state === 7 ? 'dizzy' : f.state === 2 || Math.abs(f.vx) > 1.2 ? 'ball1' : 'roll0';
      if (f.kind === 7) return { 1: 'doorWind', 2: 'doorSlam', 3: 'doorOpen' }[f.state] || (f.near && f.behind ? 'doorTurn' : 'door1');
      if (f.kind === 8) return f.state === 3 && f.clock < 26 ? 'stamped' : 'stamper';
      if (f.kind === 9) return f.state === 5 ? 'carryLeap' : f.state === 1 || (f.state === 3 && f.clock < 14) ? 'carryWind' : f.hp <= (f.night ? 3 : 1) ? 'carryOpen' : (this.time >> 4) % 2 ? 'carry1' : 'carry2';
      if (f.kind === 10) return f.state === 7 ? 'miteTumble' : f.state === 5 ? 'miteHop' : (this.time >> 2) % 2 ? 'mite1' : 'mite2';
      if (f.kind === 6) return { 1: 'stokeWind', 2: 'stokeBall', 4: 'stokeIn', 5: 'stokeOut', 6: 'stokeWind', 7: 'stokeIn', 8: 'stokeSit' }[f.state] || 'stoker';
      return { 9: 'guard', 0: 'guard', 4: 'crouch', 5: 'midair', 3: 'slam', 1: 'crouch', 2: 'rush', 6: 'guard', 7: 'kneel', 8: 'kneel' }[f.state];
    }

    // The body of a moth lifts a little as the wings go down, and sinks as they come up.
    bob(f) {
      const beat = f.night ? 32 : 16;
      const calm = Math.hypot(f.vx, f.vy) < 0.05 ? 0.4 : 1;
      return (f.night ? 2.6 : 1.1) * calm * Math.cos(((this.time + f.id * 7) / beat - 0.17) * Math.PI * 2);
    }

    // The big moths come in front of the fox, except for the one it sits on.
    drawFoes(was, s, blend, front = false) {
      const g = this.g;
      const sprites = this.art.images.sprites;
      const cam = this.cam;
      const still = s.freeze > 0 ? Math.sin(this.time * 2.7) * 1.4 : 0;
      if (!front) this.settled = [];
      for (const f of s.foes) {
        if (f.hp <= 0) continue;
        const big = f.kind === 4 && f.night;
        if (front !== (big && s.riding !== f.id + 1)) continue;
        const kind = big ? K.BIG_MOTH : K.FOES[f.kind];
        const old = was.foes[f.id];
        const ok = old && old.kind === f.kind && near(old.x, f.x) && near(old.y, f.y);
        const fx = ok ? mix(old.x, f.x, blend) : f.x;
        const fy = ok ? mix(old.y, f.y, blend) : f.y;
        if (fx > cam.x + 460 || fx < cam.x - 90 || fy > cam.y + 280 || fy < cam.y - 90) continue;
        f.near = Math.abs(f.x - s.x) < 190 && Math.abs(f.y - s.y) < 130;
        f.behind = (s.x + 5 - f.x - kind.w / 2) * f.face < 0 && Math.abs(f.x - s.x) < 110 && Math.abs(f.y - s.y) < 26;
        const pose = this.foePose(f);
        const name = f.night && K.ATLAS[`${pose}X`] ? `${pose}X` : pose;
        const [ax, ay] = kind.at[name];
        let x = fx + kind.w / 2 + (f.hurt ? still : 0);
        const ball = pose === 'ball1' || pose === 'stokeBall' || pose === 'miteTumble';
        const y = fy + (kind.mid || ball ? kind.h / 2 : kind.h) + (f.kind === 4 && f.state !== 4 ? this.bob(f) : 0);
        let turn = f.kind === 4 ? K.MOTH[name][2] : 0;
        let tall = 1;
        let wide = 1;
        if (f.kind === 0 && f.state === 0) tall = 1 + Math.sin(this.time * 0.3) * 0.025;
        if (f.kind === 2 && f.state === 1) x += (this.time % 4 < 2 ? 0.5 : -0.5) * Math.min(1, f.clock / 20);
        if (f.kind === 3) {
          if (f.state === 0 || f.state === 9 || f.state === 8) { tall = 1 + Math.sin(this.time * 0.045) * 0.012; }
          if (f.state === 1) { x -= f.face * Math.min(f.clock, 16) * 0.5; if (this.time % 4 < 2) x += 0.8; }
          if (f.state === 4) { const k = Math.min(1, f.clock / 14); tall = 1 - 0.1 * k; wide = 1 + 0.07 * k; }
          if (f.state === 3 && f.clock < 8) { tall = 0.86 + f.clock * 0.0175; wide = 1.1 - f.clock * 0.0125; }
          this.wardenShadow(x, y, fy, kind);
        } else if (f.kind === 8) {
          if (f.state === 1) x += this.time % 4 < 2 ? 0.9 : -0.9;
          if (f.state === 3 && f.clock < 10) { tall = 0.82 + f.clock * 0.018; wide = 1.09 - f.clock * 0.009; }
          this.stampArm(f, x, y);
        } else if (f.kind !== 1 && f.kind !== 4 && f.kind !== 11 && f.kind !== 12 && !(f.kind > 8 && (f.state === 5 || f.state === 7))) {
          g.fillStyle = 'rgba(5,6,16,.4)';
          g.beginPath();
          g.ellipse(x, y, kind.w * 0.75, 2.2, 0, 0, 7);
          g.fill();
        }
        if (f.kind === 7) {
          if (f.state === 0 && Math.abs(f.vx) > 0.1) turn = Math.sin(this.time * 0.22) * 0.07;
          if (f.state === 1) x += this.time % 4 < 2 ? 0.6 : -0.6;
          if (f.state === 2) x += f.face * 2;
        }
        if (f.kind === 9) {
          if (f.state === 1) { const k = Math.min(1, f.clock / 20); x += this.time % 4 < 2 ? 0.7 * k : -0.7 * k; tall = 1 - 0.1 * k; wide = 1 + 0.08 * k; }
          if (f.state === 3 && f.clock < 10) { tall = 0.8 + f.clock * 0.02; wide = 1.14 - f.clock * 0.014; }
          if (f.state === 0) turn = Math.sin(this.time * 0.1 + f.id) * 0.035;
        }
        if (f.kind === 10 && f.state === 1) { x += this.time % 4 < 2 ? 0.5 : -0.5; tall = 1.15; wide = 0.94; }
        if (f.kind === 5 && f.state === 1) { x += this.time % 4 < 2 ? 0.8 : -0.8; tall = 0.92; }
        if (ball) turn = (this.time * (f.kind === 6 ? 0.3 : 0.36)) % (Math.PI * 2);
        if (f.kind === 6) {
          if (f.state === 0 || f.state === 9 || f.state === 8) tall = 1 + Math.sin(this.time * 0.06) * 0.014;
          if (f.state === 1 || f.state === 6) x += this.time % 4 < 2 ? 0.6 : -0.6;
          if (f.state === 4) { const k = Math.min(1, f.clock / 26); wide = 1 + 0.13 * k; tall = 1 + 0.05 * k; }
          if (f.state === 7) turn = Math.sin(this.time * 0.09) * 0.07;
          this.glow(x + f.face * 4, fy + 22, f.state === 8 ? 24 : 34, 'rgba(255,130,50,.4)');
        }
        if (f.kind === 4) this.glow(x, y, big ? 60 : 26, 'rgba(190,150,255,.28)');
        if (f.kind === 11) {
          if (f.state === 1) turn = 0;
          else if (f.state === 7) turn = f.vy ? 0.2 : 0;
          else turn = Math.max(-1.1, Math.min(1.1, Math.atan2(f.vy, Math.abs(f.vx) + 0.4)));
          if (f.state === 1) x += this.time % 4 < 2 ? 0.5 : -0.5;
          else tall = 1 + Math.sin(this.time * 0.25 + f.id) * 0.04;
        }
        if (f.kind === 12) {
          // Swaying a little on its hook, and stopped dead when the light goes out.
          turn = 0.12 + (f.state === 3 ? Math.sin(f.clock * 0.6) * 0.14 * Math.exp(-f.clock / 9) : f.state === 2 ? 0 : Math.sin(this.time * 0.04) * 0.03);
          this.drawBeam(f, x, y);
        }
        if (f.kind === 4 && f.state === 4) {
          // It sits on the tail, in front of the light.
          this.settled.push([name, f.face, ...K.MOTH_SITS[name], turn + Math.sin(this.time * 0.05 + f.id) * 0.12]);
          continue;
        }
        if (f.daze) turn = Math.sin(this.time * 0.16 + f.id) * 0.16;
        // It darts away from claws that came too soon.
        if (f.kind === 1 && f.state === 3) turn = -0.35;
        if (f.kind === 1 && f.state === 1) x += this.time % 4 < 2 ? 0.7 : -0.7;
        if (f.kind === 1) this.glow(x, y, 34, f.state || f.night ? 'rgba(255,90,130,.34)' : 'rgba(90,230,255,.3)');
        const o = { tall, wide, turn };
        K.sprite(g, sprites, name, x, y, kind.scale, f.face, ax, ay, o);
        if (f.state === 11) this.calmEyes(f, name, x, y, kind.scale, ax, ay, o);
        this.drawWear(f, name, x, y, kind.scale, ax, ay, o);
        if (f.kind !== 4 && f.state !== 11) this.eyesOf(f, name, x, y, kind.scale, ax, ay, o);
        if (f.daze) this.above(() => this.dizzy(x, fy - 6));
        if (f.kind === 11) this.drawCrackle(f, x, y);
        if (f.kind === 3) this.wardenLight(f, name, x, y, kind, ax, ay, tall);
        if (f.hurt > (f.kind === 3 || f.kind === 6 ? 20 : 8)) K.sprite(g, this.white, name, x, y, kind.scale, f.face, ax, ay, { ...o, alpha: 0.75 });
        if ((f.kind < 3 || f.kind === 11) && f.state === 1) this.alarm(x, fy - 10, f.clock);
        if ((f.kind === 5 || (f.kind > 6 && f.kind < 11)) && f.state === 1) this.alarm(x, fy + (f.kind === 8 ? 26 : -10), f.clock);
        if (f.kind === 7 && f.state === 3 && !f.daze) this.dizzy(x, fy - 7);
        if (f.kind === 3 && f.state === 7) this.dizzy(x + f.face * 10, fy - 4);
        if ((f.kind === 5 || f.kind === 6) && f.state === 7) this.dizzy(x, fy - 5);
        if (f.kind === 6) this.drawBreath(f);
      }
    }

    // Moths sit along the tail, the first of them right over its tip.
    drawSettled(blend) {
      const seats = this.tail.points(...this.tailRoot, blend);
      this.settled.forEach(([name, face, ax, ay, turn], i) => { const [x, y] = seats[[6, 4, 7, 3, 5][i % 5]]; K.sprite(this.g, this.art.images.sprites, name, x, y - 2, 0.1, face, ax, ay, { turn }); });
    }

    // The great stamp hangs from the ceiling on a brass arm.
    stampArm(f, x, y) {
      const g = this.g;
      const col = Math.floor((f.x + 13) / 16);
      let row = Math.floor(f.y / 16);
      while (row > 0 && this.engine.tile(col, row - 1) === 0) row--;
      const top = row * 16;
      const end = y - 16;
      for (const [w, from, to] of [[7, 0, 0.5], [4.6, 0.35, 1]]) {
        const a = top + (end - top) * from - (from ? 0 : 1);
        const b = top + (end - top) * to;
        g.fillStyle = K.INK;
        g.fillRect(x - w / 2 - 1.1, a, w + 2.2, b - a);
        g.fillStyle = w > 5 ? '#6b5a3c' : '#c9a24c';
        g.fillRect(x - w / 2, a, w, b - a);
        g.fillStyle = 'rgba(255,240,200,.4)';
        g.fillRect(x - w / 2 + 0.7, a, 1.1, b - a);
      }
      g.fillStyle = K.INK;
      g.fillRect(x - 9, top - 1, 18, 4.4);
      g.fillStyle = '#7b6a4a';
      g.fillRect(x - 8, top - 1, 16, 3.2);
    }

    wardenShadow(x, y, top, kind) {
      const floor = 15 * 16;
      const high = Math.max(0, floor - (top + kind.h));
      const near = Math.max(0, 1 - high / 260);
      this.g.fillStyle = 'rgba(5,6,16,.45)';
      this.g.beginPath();
      this.g.ellipse(x, floor, 26 * near, 3.4 * near, 0, 0, 7);
      this.g.fill();
    }

    wardenLight(f, name, x, y, kind, ax, ay, tall) {
      const [ex, ey] = K.EYES[name];
      const eye = [x + (ex - ax) * kind.scale * f.face, y + (ey - ay) * kind.scale * tall];
      if (f.state === 8) {
        const g = this.g;
        g.fillStyle = '#7fd6ff';
        g.beginPath();
        g.ellipse(eye[0], eye[1], 1.7, 2.5, 0.5 * f.face, 0, 7);
        g.fill();
        this.glow(eye[0], eye[1], 14, 'rgba(110,200,255,.7)');
        return;
      }
      if (f.state === 9) { this.glow(eye[0], eye[1], 10, 'rgba(255,40,40,.35)'); return; }
      const angry = f.hp <= 17;
      this.glow(eye[0], eye[1], angry ? 30 : 17, `rgba(255,40,40,${0.6 + 0.3 * Math.sin(this.time * 0.2)})`);
      if (f.state === 6 && f.clock < 30) {
        const k = f.clock / 30;
        this.glow(x + 5 * f.face, y - 28, 12 + 34 * k, `rgba(255,150,60,${0.8 * k})`);
      }
    }

    alarm(x, y, clock) { if (this.quiet) return; this.above(() => this.drawAlarm(x, y, clock)); }

    drawAlarm(x, y, clock) {
      const g = this.g;
      const pop = Math.min(1, clock / 6);
      g.font = `${15 * pop * Math.sqrt(this.small)}px Bangers, Impact, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = K.INK;
      g.strokeText('!', x, y);
      g.fillStyle = '#ff5a3c';
      g.fillText('!', x, y);
    }

    dizzy(x, y) {
      const g = this.g;
      for (let i = 0; i < 4; i++) {
        const a = this.time * 0.09 + (i * Math.PI) / 2;
        this.star(x + Math.cos(a) * 14, y + Math.sin(a) * 4, 3.2, '#ffe15a');
      }
      g.lineWidth = 1;
    }

    star(x, y, r, color) {
      const g = this.g;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const k = i % 2 ? r * 0.45 : r;
        g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
      }
      g.closePath();
      g.lineWidth = 1.6;
      g.strokeStyle = K.INK;
      g.stroke();
      g.fillStyle = color;
      g.fill();
    }

    drawShots(was, s, blend) {
      const g = this.g;
      for (const o of s.shots) {
        const x = o.x + 4 - o.vx * (1 - blend);
        const y = o.y + 4 - o.vy * (1 - blend);
        if (o.kind === 3 || o.kind === 4) { this.drawSpark(o, x, y); continue; }
        if (o.kind === 2) {
          this.glow(x, y, 22, 'rgba(255,120,50,.5)');
          this.place('coal', x, y, { wide: 15, mid: true, turn: this.time * 0.2 });
          continue;
        }
        if (o.kind === 1) {
          // A crest of light running along the floor.
          const dir = Math.sign(o.vx);
          g.save();
          g.translate(x, y + 8);
          g.scale(dir, 1);
          g.beginPath();
          g.moveTo(-15, 0);
          g.quadraticCurveTo(-5, -3, -4, -10);
          g.lineTo(0, -7 - Math.sin(this.time * 0.6) * 2);
          g.lineTo(5, -17);
          g.quadraticCurveTo(12, -7, 9, 0);
          g.closePath();
          g.strokeStyle = K.INK;
          g.lineWidth = 2.6;
          g.stroke();
          g.fillStyle = '#ffd9a0';
          g.fill();
          g.fillStyle = '#ff8a3a';
          g.beginPath();
          g.moveTo(-12, 0);
          g.quadraticCurveTo(0, -3, 4, -10);
          g.quadraticCurveTo(8, -5, 6, 0);
          g.fill();
          g.restore();
          this.glow(x, y, 26, 'rgba(255,150,60,.4)');
        } else {
          this.glow(x, y, 22, 'rgba(255,120,60,.55)');
          const k = 1 + Math.sin(this.time * 0.5) * 0.12;
          for (const [r, c] of [[5.6, K.INK], [4.6, '#ff6a35'], [2.6, '#ffe9a8']]) {
            g.fillStyle = c;
            g.beginPath();
            g.arc(x, y, r * k, 0, 7);
            g.fill();
          }
        }
      }
    }

    drawFox(s, px, py, blend) {
      // On its way through the tube post.
      if (this.trip && (this.trip.up ? this.trip.left < 40 : this.trip.left > 6)) return;
      if (s.riding && s.foes[s.riding - 1]) py += 7 + this.bob(s.foes[s.riding - 1]);
      const g = this.g;
      const sprites = this.art.images.sprites;
      const name = s.dead ? this.fallOf(s).pose : this.pose(s);
      const k = K.HERO_SCALE;
      const [ax, ay, nx, ny, tx, ty] = K.HERO[name];
      const face = s.face;
      const fell = s.dead ? this.fallOf(s) : null;

      const floats = (s.room === 19 || s.wet) && !s.dead && !s.waking;
      if (s.grounded && !s.dead && !floats) {
        g.fillStyle = 'rgba(5,6,16,.4)';
        g.beginPath();
        g.ellipse(px, py + 0.4, 6.5, 1.4, 0, 0, 7);
        g.fill();
      }
      // Pale copies left behind by a dash.
      if (s.dash > 0 && this.time % 2 === 0 && this.lastGhost !== this.time) {
        this.lastGhost = this.time;
        this.fx.ghosts.push({ x: px, y: py, face, age: 0, life: 13 });
      }
      for (const o of this.fx.ghosts) {
        const [gx, gy] = K.HERO.dash;
        g.globalCompositeOperation = 'lighter';
        K.sprite(g, this.white, 'dash', o.x, o.y, k, o.face, gx, gy, { alpha: 0.3 * (1 - o.age / o.life) });
        g.globalCompositeOperation = 'source-over';
      }
      // Blink while nothing can hurt.
      if (s.mercy > 0 && s.mercy <= 68 && !s.dead && (this.time >> 2) % 2) g.globalAlpha = 0.45;

      let tall = 1 - this.squash;
      let wide = 1 + this.squash * 0.8;
      if (name === 'idle1' || name === 'look') { tall += Math.sin(this.time * 0.07) * 0.012; }
      let x = px;
      let y = py;
      let turn = 0;
      const free = floats && s.dash > 0;
      if (free) { y = py - 7; turn = Math.atan2(s.dashY, Math.abs(s.dashX) || 0.01) * 0.9; }
      else if (name === 'swim1' || name === 'swim2') {
        // Head first, whichever way that is.
        y = py - 7;
        turn = Math.max(-1.25, Math.min(1.1, Math.atan2(s.vy, Math.abs(s.vx) + 0.35))) + Math.sin(this.time * 0.22) * 0.09;
        tall = 1 + Math.sin(this.time * 0.22) * 0.03;
      } else if (name === 'tread') { y = py - 7 + Math.sin(this.time * 0.05) * 0.9; turn = Math.sin(this.time * 0.035) * 0.12; }
      else if (name === 'flip') { y = py - 8; turn = (1 - (this.spin - blend) / 18) * Math.PI * 2; }
      // Every other step is a heavy one.
      if (name === 'limp1') y += 0.5;
      if (name.startsWith('weary')) tall += Math.sin(this.time * 0.05) * 0.014;
      if (fell) { x = this.end ? this.end.x + fell.dx : px; y = this.end ? this.end.y + fell.dy : py; turn = fell.turn; if (turn) y -= 7; }
      if (s.waking && K.woken(s) > 0.62 && K.woken(s) < 0.8) { x += Math.sin(this.time * 1.9) * 1.1; turn = Math.sin(this.time * 1.9) * 0.07; }
      const place = (cx, cy) => {
        const dx = (cx - ax) * k * wide * face;
        const dy = (cy - ay) * k * tall;
        const c = Math.cos(turn * face);
        const d = Math.sin(turn * face);
        return [x + dx * c - dy * d, y + dx * d + dy * c];
      };
      const spark = this.spark(s);
      g.save();
      if (s.waking && !this.clipWaking(s, py)) { g.restore(); return; }
      if (fell?.size) { g.translate(x, y); g.scale(fell.size, fell.size); g.translate(-x, -y); }
      if (s.bright >= 3 && !s.dead) this.drawAurora(blend);
      this.tailRoot = place(tx, ty);
      const tip = K.drawTail(g, this.art.images.tail, this.tail, ...place(tx, ty), face, blend, spark, this.tailColor(s));
      const neck = place(nx, ny);
      const scarf = K.SCARVES[s.abilities & K.GOT.DYES ? K.options.scarf || 0 : 0];
      K.drawScarf(g, this.scarf, neck[0] - 1.6 * face, neck[1] + 0.3, blend, scarf);
      K.sprite(g, sprites, name, x, y, k, face, ax, ay, { tall, wide, turn });
      if (fell?.burnt) K.sprite(g, this.shade, name, x, y, k, face, ax, ay, { tall, wide, turn, alpha: fell.burnt });
      this.drawGaze(s, name, place, turn, wide);
      // The knot of the scarf round the neck.
      if (name !== 'off') {
        g.save();
        g.translate(...neck);
        g.rotate(turn * face + 0.12 * face);
        g.beginPath();
        g.moveTo(-2.7, -0.4);
        g.quadraticCurveTo(0, 0.8, 2.7, -0.4);
        g.quadraticCurveTo(2.9, 0.9, 1.7, 1.3);
        g.quadraticCurveTo(0.9, 2.5, 0.3, 1.6);
        g.quadraticCurveTo(-1.8, 1.5, -2.7, -0.4);
        g.closePath();
        g.strokeStyle = K.INK;
        g.lineWidth = 0.9;
        g.stroke();
        g.fillStyle = scarf[0];
        g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
      const flicker = 1 + Math.sin(this.time * 0.21) * 0.08 + Math.sin(this.time * 0.077) * 0.06;
      g.restore();
      if (s.waking) this.drawScan(s, py);
      const burns = s.dead ? Math.max(0, 1 - K.fallen(s) / 30) : s.waking ? K.caught(s) : s.settled ? 0.2 : 1;
      this.glow(tip[0], tip[1], (13 + 15 * spark) * flicker, `rgba(${this.tailColor(s)},${(0.34 + 0.3 * spark) * burns})`);
      this.drawStatic(s, px, py, tip);
      if (s.gather) this.drawGather(s, tip);
      if (s.strike > 2 && !s.dead) this.slash(s, px, py, blend);
    }

    // The light is drawn together into the tip, before it is let go.
    drawGather(s, tip) {
      const t = Math.min(1, s.gather / 20);
      this.glow(tip[0], tip[1], 10 + 30 * t, `rgba(205,240,255,${0.35 + 0.6 * t})`);
      const g = this.g;
      g.strokeStyle = `rgba(220,246,255,${0.4 + 0.5 * t})`;
      g.lineWidth = 0.9;
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + this.time * 0.02;
        const far = 40 * (1 - ((t * 1.6 + i * 0.21) % 1));
        g.beginPath();
        g.moveTo(tip[0] + Math.cos(a) * (far + 4), tip[1] + Math.sin(a) * (far + 4));
        g.lineTo(tip[0] + Math.cos(a) * (far + 9), tip[1] + Math.sin(a) * (far + 9));
        g.stroke();
      }
      K.burstOf(g, tip[0], tip[1], 2 + 5 * t, '#f2fcff', '#8af0ff');
    }

    // Little arcs run along the tail, more of them the more static it holds.
    drawStatic(s, px, py, tip) {
      if (s.dead || s.waking || !s.charge) return;
      const g = this.g;
      const full = s.charge / 9;
      const root = [px - s.face * 4, py - 6];
      g.lineCap = 'round';
      for (let i = 0; i < Math.ceil(full * 4); i++) {
        const seed = (this.time >> 2) % 97;
        if (K.hash(i, seed) > 0.25 + full * 0.5) continue;
        const from = K.hash(i, seed, 1) * 0.6;
        g.beginPath();
        for (let k = 0; k <= 4; k++) {
          const t = from + (k / 4) * 0.4;
          g.lineTo(root[0] + (tip[0] - root[0]) * t + (K.hash(i, k, seed) - 0.5) * 7, root[1] + (tip[1] - root[1]) * t + (K.hash(k, i, seed) - 0.5) * 7);
        }
        g.strokeStyle = 'rgba(70,200,240,.55)';
        g.lineWidth = 2;
        g.stroke();
        g.strokeStyle = '#eaffff';
        g.lineWidth = 0.7;
        g.stroke();
      }
      this.glow(tip[0], tip[1], 9 + 12 * full, `rgba(110,225,255,${0.34 * full})`);
    }

    // Three bright claw marks.
    slash(s, px, py, blend) {
      const g = this.g;
      const t = Math.min(1, (13 - s.strike + blend) / 8);
      const face = s.face;
      g.save();
      g.translate(px, py - 8);
      if (s.abilities & 8) g.scale(1.22, 1.22);
      if (s.aim === 0) g.scale(face, 1);
      else g.rotate(s.aim === 1 ? -Math.PI / 2 : Math.PI / 2);
      if (s.aim === 1) g.scale(1, face);
      if (s.aim === 2) g.scale(1, -face);
      const head = -1.15 + 2.3 * Math.sqrt(t);
      const back = Math.max(-1.15, head - 1.9 * (1 - t * 0.55));
      g.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      for (let i = 0; i < 3; i++) {
        const r = 17 + i * 5.5;
        const fat = 3 - Math.abs(i - 1) * 0.7;
        const claw = new Path2D();
        // A blade: pointed at both ends, thickest near the front.
        const n = 14;
        for (let k = 0; k <= n * 2; k++) {
          const u = k <= n ? k / n : 2 - k / n;
          const w = fat * Math.sin(Math.PI * u ** 1.7) * (k <= n ? 0.5 : -0.5);
          const a = back + (head - back) * u + (i - 1) * 0.07;
          claw.lineTo(Math.cos(a) * (r + w), Math.sin(a) * (r + w));
        }
        claw.closePath();
        g.strokeStyle = K.INK;
        g.lineWidth = 1.5;
        g.stroke(claw);
        g.fillStyle = i === 1 ? '#fffbe2' : '#ffe06b';
        g.fill(claw);
      }
      g.restore();
      g.globalAlpha = 1;
    }

    drawBubbles(s, camX, camY) {
      for (const b of this.fx.bubbles) {
        const kind = { warden: 3, stoker: 6, curfew: 12 }[b.who];
        const w = b.foe !== undefined ? s.foes[b.foe] : s.foes.find((f) => f.kind === kind);
        const at = w ? [w.x + (kind ? 18 : K.FOES[w.kind].w / 2), w.y - 12] : this.whereIs(b.who);
        if (at && this.sees(...at, 0, 0, 60)) this.fx.drawBubble(this.g, b, ...at, camX, camX + K.VIEW_W, this.small, camY);
      }
    }

    // Health, charge and, in the fight, the Warden's strength.
    meters(s) {
      const g = this.g;
      const u = this.scale * this.small;
      // The meters fade while Kipinä is behind them.
      const behind = (s.x + 5 - this.cam.x) / this.small < Math.max(118, 46 + s.maxHp * 11) && (s.y + 6 - this.cam.y) / this.small < 52 && !s.dead;
      this.faded = (this.faded ?? 1) + ((behind ? 0.28 : 1) - (this.faded ?? 1)) * 0.14;
      g.save();
      g.globalAlpha = this.faded;
      g.scale(u, u);
      g.lineJoin = 'round';
      const im = this.art.images.sprites;
      const piece = (name, x, y, k, o) => { const a = K.ATLAS[name]; K.sprite(g, im, name, x, y, k, 1, a[4] + a[2] / 2, a[5] + a[3] / 2, o); };

      // How much static there is: Kipinä's own tail, sticking out of the porthole.
      this.tailMeter(s, 33, 33.5);

      // A string of bulbs, one for each point of health.
      const n = s.maxHp;
      // On a small phone the string has to end before the buttons in the corner.
      const gap = Math.min(11, (this.canvas.width / u - (this.small > 1 ? 82 : 60)) / n);
      const cord = (x) => 4 + Math.sin(((x - 34) / (n * gap + 6)) * Math.PI) * 2.2;
      const far = 43 + (n - 0.4) * gap;
      for (const [color, wide] of [[K.INK, 2.3], ['#5d6b57', 0.8]]) {
        g.beginPath();
        g.moveTo(30, 9);
        // The cord sags a little under every bulb.
        for (let i = 0; i <= n; i++) {
          const x = i < n ? 43 + i * gap : far;
          g.quadraticCurveTo(x - gap / 2, cord(x - gap / 2) - 2.4, x, cord(x) - (i < n ? 0 : 1.6));
        }
        g.strokeStyle = color;
        g.lineWidth = wide;
        g.lineCap = 'round';
        g.stroke();
      }
      g.lineCap = 'butt';
      piece('ring', far + 0.6, cord(far) - 1.6, 0.03);
      if (this.bulbs === undefined || s.hp > this.bulbs) this.bulbs = s.hp;
      if (s.hp < this.bulbs) { this.wentOut = [this.bulbs, this.time]; this.bulbs = s.hp; }
      for (let i = 0; i < n; i++) {
        const x = 43 + i * gap;
        // The last one flickers. One that has just gone out swings and blinks a little first.
        const since = this.wentOut && i >= s.hp && i < this.wentOut[0] ? this.time - this.wentOut[1] : 99;
        const lit = i < s.hp ? !(s.hp === 1 && this.time % 34 < 9) : since < 24 && since % 8 < 4;
        const turn = since < 60 ? Math.sin(since * 0.35) * 0.35 * (1 - since / 60) : Math.sin(this.time * 0.03 + i * 1.7) * 0.035;
        const a = K.ATLAS.bulb1;
        if (lit) {
          const y = cord(x) + 11;
          const glow = g.createRadialGradient(x, y, 1, x, y, 9);
          glow.addColorStop(0, 'rgba(255,205,96,.5)');
          glow.addColorStop(1, 'rgba(255,180,60,0)');
          g.fillStyle = glow;
          g.fillRect(x - 9, y - 9, 18, 18);
        }
        K.sprite(g, im, lit ? 'bulb1' : 'bulb0', x, cord(x) - 1.6, 0.122, 1, a[4] + a[2] / 2, a[5] + 4, { turn });
      }

      // The fox behind its porthole.
      const cx = 20.5;
      const cy = 21;
      const face = s.dead ? 'hurt' : s.mercy > 40 ? 'hurt' : s.hp === s.maxHp && s.resting ? 'sit' : 'idle1';
      const red = s.hp === 1 && !s.dead && this.time % 60 < 24;
      const porthole = this.keepsake('porthole', `${face}${red}`, 28, 28, u, (q) => {
        q.beginPath();
        q.arc(14, 14, 13.6, 0, 7);
        q.fillStyle = red ? '#b8321f' : '#24485a';
        q.fill();
        q.clip();
        K.sprite(q, im, face, 14, 15, 0.155, 1, ...{ idle1: [160, 92], sit: [121, 102], hurt: [104, 80] }[face]);
      });
      g.drawImage(porthole, cx - 14, cy - 14, porthole.width / u, porthole.height / u);
      piece('ring', cx, cy, 0.232);

      // Brass nuts, once there are any.
      if (s.nuts || this.hadNuts) {
        this.hadNuts = true;
        piece('nut', 97, 34, this.nutPop > this.time ? 0.1 : 0.085);
        this.text(String(s.nuts), 103.5 + String(s.nuts).length * 2.6, 34.6, 11, '#ffe08a');
      }
      // The time card, for as long as it can still hold the last bulb.
      if (s.abilities & 524288) piece('card', 88, 46, 0.075, { alpha: s.borrowed ? 0.3 : 1 });
      if (K.options.clock) {
        const t = s.frames / 60;
        const two = (n) => String(Math.floor(n)).padStart(2, '0');
        this.text(`${Math.floor(t / 60)}:${two(t % 60)}.${two((t * 100) % 100)}`, this.canvas.width / u - 34, 14, 11);
      }
      g.restore();

      const left = s.air ? s.air / 100 : s.breath < 0.995 ? s.breath : null;
      const wheels = s.room === 17 && !s.drained;
      if (left !== null || wheels || s.air) {
        // Under the words on the screen, while there are any over it.
        const box = this.canvas.getBoundingClientRect();
        const ends = this.noteEnds ? ((this.noteEnds - box.top) / box.height) * (this.canvas.height / u) : 0;
        const want = ends > 0 && ends < 130 ? ends + 24 : 27;
        this.dialY = this.dialY ? this.dialY + (want - this.dialY) * 0.2 : want;
      }
      if (wheels || s.air) {
        // The valves or cracks that there are, and which of them are done.
        const ww = this.canvas.width / u;
        const [closed, name, many] = wheels ? [s.valves, 'valve0', 4] : [s.sealed, 'crack0', 3];
        g.save();
        g.scale(u, u);
        for (let i = 0; i < many; i++) {
          const [x, y] = [ww / 2 + 36 + i * 21, this.dialY];
          const ok = closed & (1 << i);
          g.beginPath();
          g.arc(x, y, 9, 0, 7);
          g.fillStyle = ok ? '#8fd3a8' : '#fdf6e3';
          g.fill();
          g.strokeStyle = K.INK;
          g.lineWidth = 1.8;
          g.stroke();
          const a = K.ATLAS[name];
          K.sprite(g, this.art.images.sprites, name, x, y, 13 / Math.max(a[2], a[3]), 1, ...K.mid(name), { alpha: ok ? 0.35 : 1 });
          if (!ok) continue;
          g.beginPath();
          g.moveTo(x - 4.5, y);
          g.lineTo(x - 1.2, y + 3.6);
          g.lineTo(x + 5, y - 4);
          g.lineWidth = 2.6;
          g.lineCap = 'round';
          g.stroke();
        }
        g.restore();
      }
      if (left !== null) {
        // The air that is left, in the hall or in the fox. The needle falls to the red.
        const ww = this.canvas.width / u;
        const low = left < 0.3;
        g.save();
        g.scale(u, u);
        const [cx, cy, r] = [ww / 2 + (low ? Math.sin(this.time * 1.7) * 0.8 : 0), this.dialY, 18];
        const round = (v) => Math.PI * (0.8 + 1.4 * v);
        g.beginPath();
        g.arc(cx, cy, r, 0, 7);
        g.fillStyle = '#fdf6e3';
        g.fill();
        g.strokeStyle = K.INK;
        g.lineWidth = 6;
        g.stroke();
        g.strokeStyle = '#d9a441';
        g.lineWidth = 2.6;
        g.stroke();
        g.lineWidth = 4;
        for (const [from, to, color] of [[0, 0.3, '#ff6a55'], [0.3, 1, '#7fc8e8']]) {
          g.beginPath();
          g.arc(cx, cy, r - 6.5, round(from), round(to));
          g.strokeStyle = color;
          g.stroke();
        }
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(round(left)) * (r - 5), cy + Math.sin(round(left)) * (r - 5));
        g.strokeStyle = low && this.time % 20 < 10 ? '#ff3b2a' : K.INK;
        g.lineWidth = 2.6;
        g.lineCap = 'round';
        g.stroke();
        g.beginPath();
        g.arc(cx, cy, 2.6, 0, 7);
        g.fillStyle = K.INK;
        g.fill();
        this.text(s.air ? 'AIR' : 'BREATH', cx, cy + 11, s.air ? 8.5 : 6.6);
        g.restore();
      }
      if (s.shift) {
        // What is left of the shift.
        const ww = this.canvas.width / u;
        const secs = Math.ceil(s.shift / 60);
        const late = secs <= 10;
        g.save();
        g.scale(u, u);
        const [cx, cy, r] = [ww / 2, 25, 15];
        g.beginPath();
        g.arc(cx, cy, r, 0, 7);
        g.fillStyle = '#fdf6e3';
        g.fill();
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * s.shift) / s.shiftLong);
        g.closePath();
        g.fillStyle = late && this.time % 30 < 15 ? '#ff6a55' : '#d9a441';
        g.fill();
        g.beginPath();
        g.arc(cx, cy, r, 0, 7);
        g.strokeStyle = K.INK;
        g.lineWidth = 2.4;
        g.stroke();
        this.text(String(secs), cx, cy + 0.5, late ? 17 : 14);
        g.restore();
      }

      if (s.fighting) {
        const w = s.foes.find((f) => f.kind === (s.fighting === 2 ? 6 : 3));
        if (!w) return;
        const [name, most] = [s.fighting === 2 ? 'THE STOKER' : 'THE WARDEN', s.most];
        this.shown = this.shown === undefined ? w.hp : this.shown + (w.hp - this.shown) * 0.12;
        // A boiler gauge: two brass ends and a glass tube, which is drawn as long as it needs to be.
        const ww = this.canvas.width / u;
        const hh = this.canvas.height / u;
        const [sx, sy, sw, sh] = K.ATLAS.gauge;
        const k = 0.17;
        const end = 140;
        const wide = Math.min(214, ww * 0.6);
        const cap = end * k;
        g.save();
        g.scale(u, u);
        g.translate(ww / 2 - wide / 2, hh - 21);
        const high = sh * k;
        g.drawImage(this.art.images.sprites, sx + end, sy, sw - end * 2, sh, cap - 0.5, 0, wide - cap * 2 + 1, high);
        const angry = w.hp <= most / 2;
        const glowing = (stops) => { const f = g.createLinearGradient(0, high * 0.26, 0, high * 0.74); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };
        for (const [v, fill] of [[this.shown, glowing(['#fff6e0', '#ffe2ae', '#e9b878'])], [w.hp, glowing(angry ? ['#ffd27a', '#ff8a2e', '#f2541f', '#a82a12'] : ['#ff9a72', '#e8432f', '#c42a28', '#7c1620'])]]) {
          if (v <= 0) continue;
          const long = ((wide - cap * 2 + 5) * v) / most;
          const from = cap - 2.5;
          // What is in the tube slops about a little at its free end.
          const slop = Math.sin(this.time * 0.09) * 0.8;
          g.beginPath();
          g.moveTo(from, high * 0.26);
          g.lineTo(from + long + slop, high * 0.26);
          g.quadraticCurveTo(from + long + 1.6, high * 0.5, from + long - slop, high * 0.74);
          g.lineTo(from, high * 0.74);
          g.closePath();
          g.fillStyle = fill;
          g.fill();
          g.strokeStyle = K.INK;
          g.lineWidth = 0.8;
          g.stroke();
        }
        const inside = ((wide - cap * 2 + 5) * w.hp) / most;
        g.fillStyle = 'rgba(255,240,200,.7)';
        for (let i = 0; i < 9; i++) {
          const drift = (i * 0.137 + this.time * (0.0016 + (i % 3) * 0.0007)) % 1;
          g.beginPath();
          g.arc(cap + drift * Math.max(0, inside - 6), high * (0.62 - 0.2 * ((i * 0.37 + drift) % 1)), 0.5 + (i % 3) * 0.25, 0, 7);
          g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,.3)';
        g.fillRect(cap, high * 0.31, wide - cap * 2, high * 0.05);
        g.drawImage(this.art.images.sprites, sx, sy, end, sh, 0, 0, cap, high);
        g.drawImage(this.art.images.sprites, sx + sw - end, sy, end, sh, wide - cap, 0, cap, high);
        this.text(name, wide / 2, -1, 11, '#fdfaf0');
        g.restore();
      } else this.shown = undefined;
    }

    // Static, as a fox tail that fills up from the root. Marks show what a lamp costs.
    // The tail with its root at (x, y). As much of it is in colour as there is static in it; the rest is cold.
    tailMeter(s, x, y) {
      const g = this.g;
      const long = 56;
      const { width: w, height: h } = this.cold;
      const k = long / w;
      this.held = this.held === undefined ? s.charge : this.held + (s.charge - this.held) * 0.2;
      const cost = s.abilities & 128 ? 2 : 3;
      // The static sits between a little way out of the porthole and the tip.
      const from = 0.1;
      const at = (v) => (from + (1 - from) * (v / 9)) * long;
      const held = Math.abs(this.held - s.charge) < 0.03 ? s.charge : Math.round(this.held * 10) / 10;
      const to = at(held);
      g.save();
      g.translate(x, y);
      g.rotate(-0.07 + Math.sin(this.time * 0.04) * 0.012);
      const high = h * k;
      const filled = this.keepsake('tail', `${held}/${cost}`, long, high, w / long, (q) => {
        // The edge of the colour is ragged, like the fur.
        const edge = (px) => { for (let i = 0; i <= 8; i++) q.lineTo(px + (i % 2 ? 1.7 : -0.6), (high * i) / 8); };
        q.drawImage(this.cold, 0, 0, long, high);
        if (held > 0.05) {
          q.save();
          q.beginPath();
          q.moveTo(-1, 0);
          edge(to);
          q.lineTo(-1, high);
          q.clip();
          q.drawImage(this.live, 0, 0, long, high);
          q.restore();
        }
        // Marks where each spark is ready, and the crackling front of the static. Both stay inside the tail.
        q.globalCompositeOperation = 'source-atop';
        const line = (px, color, wide) => {
          q.beginPath();
          edge(px);
          q.strokeStyle = color;
          q.lineWidth = wide;
          q.stroke();
        };
        for (let v = cost; v < 9; v += cost) line(at(v), 'rgba(10,12,21,.75)', 1.2);
        if (held > 0.2 && held < 8.9) { line(to, 'rgba(138,240,255,.5)', 3); line(to, '#e6fdff', 1.1); }
      });
      g.drawImage(filled, 0, -high * 0.5, long, high);
      // Full: sparks play about the tip.
      if (s.charge === 9) {
        const beat = Math.floor(this.time / 5);
        const dice = (i) => { const v = Math.sin(beat * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
        for (let i = 0; i < 3; i++) {
          const px = long * (0.45 + dice(i) * 0.5);
          const py = (dice(i + 9) - 0.5) * h * k * 0.8;
          g.beginPath();
          g.moveTo(px, py);
          for (let j = 1; j < 4; j++) g.lineTo(px + j * 2.2, py + (dice(i * 5 + j) - 0.5) * 5);
          g.strokeStyle = K.INK;
          g.lineWidth = 2;
          g.stroke();
          g.strokeStyle = '#a6f6ff';
          g.lineWidth = 0.9;
          g.stroke();
        }
      }
      g.restore();
    }

    // The ship as a comic page: visited rooms are panels, the rest is still blank.
    drawMap(canvas, s, bare = false) {
      const g = canvas.getContext('2d');
      // The tube post needs some room at the edges, for its stations stick out.
      const k = Math.min(canvas.width / (bare ? 3060 : 2920), canvas.height / (bare ? 1800 : 1672));
      this.lastAbilities = s.abilities;
      this.mapFit = [k, (canvas.width - 2880 * k) / 2, (canvas.height - 1632 * k) / 2 + (bare ? 48 * k : 0)];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(k, 0, 0, k, ...this.mapFit.slice(1));
      g.lineJoin = 'round';
      const pad = 13;
      const chart = !!(s.abilities & 256);
      K.RECTS.forEach((r, i) => {
        const known = s.seen & (1 << i);
        const drawn = known || chart;
        g.save();
        g.beginPath();
        g.rect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
        if (drawn) {
          g.clip();
          const im = this.art.images[`bg-${K.ROOMS[i].bg}`];
          const z = Math.max(r.w / im.width, r.h / im.height);
          g.drawImage(im, r.x + (r.w - im.width * z) / 2, r.y + (r.h - im.height * z) / 2, im.width * z, im.height * z);
          g.fillStyle = K.ROOMS[i].haze;
          g.globalAlpha = 0.35;
          g.fillRect(r.x, r.y, r.w, r.h);
          g.globalAlpha = 1;
          for (let row = r.y / 16; row < (r.y + r.h) / 16; row++) {
            for (let c = r.x / 16; c < (r.x + r.w) / 16; c++) {
              const t = this.engine.tile(c, row);
              const color = { 0: null, 3: '#d9c39a', 4: '#ff7d8f', 5: '#6ff0ff', 6: null, 7: 'rgba(255,214,170,.35)', 8: s.warm ? null : '#c4602f', 9: null, 10: null, 11: '#4cbccb', 12: '#ee6b9b', 13: null, 14: '#f3b73c', 15: '#c9d1d6', 16: s.power ? null : '#d99a2b', 17: s.thawed ? null : '#bfe9ff' }[t];
              if (color === null) continue;
              g.fillStyle = color || 'rgba(10,12,24,.86)';
              g.fillRect(c * 16, row * 16, 16.6, t === 3 ? 6 : 16.6);
            }
          }
          if (!known) { g.fillStyle = 'rgba(26,33,48,.74)'; g.fillRect(r.x, r.y, r.w, r.h); }
        } else {
          g.fillStyle = '#1a2130';
          g.fill();
          g.fillStyle = '#3a4860';
          g.font = '120px Bangers, Impact, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('?', r.x + r.w / 2, r.y + r.h / 2);
        }
        g.restore();
        g.strokeStyle = known ? '#fdfaf0' : '#3a4860';
        g.lineWidth = 11;
        g.strokeRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
      });
      // Names of the rooms seen so far, as captions.
      const size = Math.min(120, Math.max(46, 13 * (canvas.width / (canvas.clientWidth || canvas.width)) / k));
      g.font = `${size}px Bangers, Impact, sans-serif`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      K.RECTS.forEach((r, i) => {
        if (bare || !(s.seen & (1 << i))) return;
        const name = K.ROOMS[i].name;
        const wide = Math.min(g.measureText(name).width + size * 0.6, r.w - 40);
        g.fillStyle = K.INK;
        g.fillRect(r.x + 20, r.y + 20, wide, size * 1.25);
        g.fillStyle = '#ffd23f';
        g.fillText(name, r.x + 20 + size * 0.3, r.y + 20 + size * 0.68, wide - size * 0.6);
      });
      const known = (m) => {
        const i = K.RECTS.findIndex((r) => m.col * 16 >= r.x && m.col * 16 < r.x + r.w && m.row * 16 >= r.y && m.row * 16 < r.y + r.h);
        return s.seen & (1 << i);
      };
      this.engine.lamps.forEach((m, i) => {
        if (!known(m) && !chart) return;
        const lit = s.lamps & (1 << i);
        g.beginPath();
        g.arc(m.col * 16 + 8, m.row * 16, lit ? 17 : 13, 0, 7);
        g.fillStyle = lit ? '#ffe08a' : '#27323f';
        g.fill();
        g.lineWidth = 6;
        g.strokeStyle = lit ? '#b0701c' : '#8ea0b0';
        g.stroke();
      });
      const put = (name, m, high) => { const a = K.ATLAS[name]; K.sprite(g, this.art.images.sprites, name, m.col * 16 + 8, m.row * 16 + 20, high / a[3], 1, a[4] + a[2] / 2, a[5] + a[3]); };
      // The station where one wakes up shines. The others have not been used, or not lately.
      if (!bare) this.engine.stations.forEach((p, i) => {
        if (!known(p) && !chart) return;
        const mine = i === s.pod && s.stops & (1 << i);
        if (mine) {
          const [x, y] = [p.col * 16 + 8, p.row * 16 - 40];
          const o = g.createRadialGradient(x, y, 10, x, y, 150);
          o.addColorStop(0, 'rgba(255,214,120,.95)');
          o.addColorStop(1, 'rgba(255,190,90,0)');
          g.fillStyle = o;
          g.fillRect(x - 150, y - 150, 300, 300);
        }
        put(mine ? 'station1' : 'station0', p, mine ? 128 : 92);
      });
      if (known(this.engine.post) || chart) put('lokero', this.engine.post, 104);
      this.engine.finds.forEach((f, i) => {
        if ((!known(f) && !chart) || s.taken & (1 << i)) return;
        g.save();
        g.translate(f.col * 16 + 8, f.row * 16 + 4);
        g.scale(6, 6);
        this.g2star(g);
        g.restore();
      });
      if (bare) return;
      for (const p of this.pins || []) this.drawPin(g, p, s);
      const x = s.x + 5;
      const y = s.y;
      g.beginPath();
      g.arc(x, y, 46, 0, 7);
      g.fillStyle = '#e8742c';
      g.fill();
      g.lineWidth = 9;
      g.strokeStyle = '#fdfaf0';
      g.stroke();
      K.sprite(g, this.art.images.sprites, 'idle1', x, y + 5, 0.52, 1, 160, 92);
      this.mapStill ??= document.createElement('canvas');
      this.mapStill.width = canvas.width;
      this.mapStill.height = canvas.height;
      this.mapStill.getContext('2d').drawImage(canvas, 0, 0);
    }

    // A place where Kipinä could not get on, with what opens it. Gold means that it is in the bag by now.
    drawPin(g, [move, col, row], s, beat = 0) {
      const [id, bit] = K.Ways.MOVES[move];
      const has = !!(s.abilities & bit);
      const [x, y] = [col * 16 + 8, row * 16 + 6];
      g.save();
      g.translate(x, y);
      g.scale(1 + beat, 1 + beat);
      g.beginPath();
      g.arc(0, -76, 50, Math.PI * 0.78, Math.PI * 2.22);
      g.lineTo(0, 0);
      g.closePath();
      g.lineJoin = 'round';
      g.strokeStyle = K.INK;
      g.lineWidth = 22;
      g.stroke();
      g.fillStyle = has ? '#ffd23f' : '#9fb0bd';
      g.fill();
      g.beginPath();
      g.arc(0, -76, 38, 0, 7);
      g.fillStyle = has ? '#fff8dc' : '#dbe3e8';
      g.fill();
      if (id === 'ember') this.pinIcon(g, 'ember', has);
      else { g.translate(-31, -107); g.scale(2.6, 2.6); g.fillStyle = has ? '#c2401c' : '#4d5d6b'; g.fill(K.glyphPath({ kick: 'claws', dash: 'dash', flare: 'twice' }[id])); }
      g.restore();
    }

    pinIcon(g, name, has) { const a = K.ATLAS[name]; K.sprite(g, this.art.images.sprites, name, 0, -76, 62 / a[3], 1, ...K.mid(name), { alpha: has ? 1 : 0.6 }); }

    // Rings that breathe around the next goal, and everything that beckons, over a still copy of the map.
    pulseMap(canvas, now) {
      const open = (this.pins || []).filter(([move]) => this.lastAbilities & K.Ways.MOVES[move][1]);
      const buys = this.canBuy?.length;
      if (!(this.mapGoal || open.length || buys) || !this.mapStill) return;
      const g = canvas.getContext('2d');
      const [k, left, top] = this.mapFit;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(this.mapStill, 0, 0);
      g.setTransform(k, 0, 0, k, left, top);
      for (const [i, p] of open.entries()) this.drawPin(g, p, { abilities: this.lastAbilities }, 0.12 + 0.12 * Math.sin(now * 0.006 + i));
      if (buys) {
        const { post } = this.engine;
        const a = K.ATLAS.nut;
        const [bx, by] = [post.col * 16 + 60, post.row * 16 - 92 + Math.abs(Math.sin(now * 0.004)) * -16];
        g.beginPath(); g.arc(bx, by, 44, 0, 7); g.fillStyle = '#ffd23f'; g.fill(); g.lineWidth = 12; g.strokeStyle = K.INK; g.stroke();
        K.sprite(g, this.art.images.sprites, 'nut', bx, by, 56 / a[3], 1, ...K.mid('nut'));
      }
      if (!this.mapGoal) return;
      const x = this.mapGoal[0] * 16 + 8;
      const y = this.mapGoal[1] * 16 + 4;
      const r = 62 + Math.sin(now * 0.005) * 12;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      for (const [c, w] of [[K.INK, 26], ['#ff5a3c', 14]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
    }

    g2star(g) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 2.4 : 5;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = '#ffd93b';
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = K.INK;
      g.stroke();
    }
  };
}

// Puts each frame together: background, room, machines, Kipinä, effects, light and the meters.
'use strict';

K.Art = class {
  constructor() { this.images = {}; }

  load(names, progress = () => {}) {
    let done = 0;
    return Promise.all(names.map((name) => this.get(name).then(() => progress(++done / names.length))));
  }

  // One image by name. Story art is fetched only when it is about to be shown.
  get(name) {
    this.waiting ??= {};
    this.waiting[name] ??= new Promise((ok) => {
      const im = new Image();
      im.onload = () => { this.images[name] = im; ok(im); };
      im.onerror = () => { console.error('missing picture', name); ok(null); };
      im.src = `art/${name}.webp`;
    });
    return this.waiting[name];
  }
};

{
  const mix = (a, b, t) => a + (b - a) * t;
  const near = (a, b) => Math.abs(a - b) < 40;
  const { STATIC, GATE } = K.TILE;

  K.Painter = class {
    constructor(canvas, engine, art) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d', { alpha: false });
      this.engine = engine;
      this.art = art;
      this.rooms = new Map();
      this.fx = new K.Effects();
      this.tail = K.newTail();
      this.scarf = K.newScarf();
      this.time = 0;
      this.stride = 0;
      this.idle = 0;
      this.spin = 0;
      this.squash = 0;
      this.gate = 0;
      this.statics = [];
      this.gates = [];
      for (let r = 0; r < K.MAP_H; r++) {
        for (let c = 0; c < K.MAP_W; c++) {
          if (engine.tile(c, r) === STATIC) this.statics.push([c, r]);
          if (engine.tile(c, r) === GATE) this.gates.push([c, r]);
        }
      }
      // Every picture again in plain white, for the flash when something is hit.
      const src = art.images.sprites;
      this.white = document.createElement('canvas');
      this.white.width = src.width;
      this.white.height = src.height;
      const w = this.white.getContext('2d');
      w.drawImage(src, 0, 0);
      w.globalCompositeOperation = 'source-in';
      w.fillStyle = '#fff';
      w.fillRect(0, 0, src.width, src.height);
    }

    resize(wide, high) {
      if (this.canvas.width === wide && this.canvas.height === high) return;
      this.canvas.width = wide;
      this.canvas.height = high;
      this.scale = wide / K.VIEW_W;
      // Meters and words stay readable on small screens.
      this.small = Math.min(1.9, Math.max(1, 2.5 / (this.scale / (window.devicePixelRatio || 1))));
      this.rooms.clear();
      this.dots = null;
    }

    room(i) {
      let r = this.rooms.get(i);
      if (!r) {
        r = K.paintRoom(this.engine, this.art, i, Math.min(this.scale, 4.8));
        this.rooms.set(i, r);
        // Big canvases are costly on phones, so keep only the last few rooms.
        if (this.rooms.size > 3) this.rooms.delete(this.rooms.keys().next().value);
      } else { this.rooms.delete(i); this.rooms.set(i, r); }
      return r;
    }

    // Once per game step.
    step(s) {
      this.time++;
      this.fx.step();
      const moving = s.grounded && Math.abs(s.vx) > 0.4;
      this.stride = moving ? this.stride + Math.abs(s.vx) : 0;
      this.idle = moving || !s.grounded || s.strike || s.mending ? 0 : this.idle + 1;
      if (this.spin > 0) this.spin--;
      this.squash *= 0.8;
      this.tail.step(s.vx, s.vy, s.face);
      this.scarf.step(s.vx, s.vy, s.face, 0.6);
      this.gate += ((s.fighting ? 1 : 0) - this.gate) * 0.16;
    }

    // Which drawing of Kipinä fits this moment.
    pose(s) {
      if (s.dead) return s.dead > 62 ? 'hurt' : 'off';
      if (s.spiked || s.mercy > 68) return 'hurt';
      if (s.dash > 0) return 'dash';
      if (s.strike > 0) {
        if (s.aim === 1) return 'up';
        if (s.aim === 2) return 'down';
        return s.strike > 11 ? 'wind' : s.strike > 5 ? 'swipe' : 'follow';
      }
      if (s.mending) return 'mend';
      if (s.sliding) return 'cling';
      if (!s.grounded) return this.spin ? 'flip' : s.vy < -1.6 ? 'leap' : s.vy < 1.6 ? 'apex' : 'fall';
      if (Math.abs(s.vx) > 0.4) return K.RUN[Math.floor(this.stride / 8.5) % K.RUN.length];
      if (s.lookUp) return 'look';
      if (s.resting && this.idle > 24) return 'sit';
      if (this.idle > 600) return 'sit';
      return this.idle % 260 > 236 ? 'idle2' : 'idle1';
    }

    frame(was, s, blend) {
      const g = this.g;
      const z = this.scale;
      const at = (name) => (near(was[name], s[name]) ? mix(was[name], s[name], blend) : s[name]);
      let camX = mix(was.camX, s.camX, blend);
      let camY = mix(was.camY, s.camY, blend);
      if (Math.abs(was.camX - s.camX) > 300 || Math.abs(was.camY - s.camY) > 200) { camX = s.camX; camY = s.camY; }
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
        g.save();
        g.beginPath();
        g.rect(r.x, r.y, r.w, r.h);
        g.clip();
        this.backdrop(i, r, camX, camY);
        g.restore();
        const layer = this.room(i);
        g.drawImage(layer.canvas, r.x, r.y, r.w, r.h);
      }

      const px = at('x') + 5;
      const py = at('y') + 14;
      this.glow(px, py - 8, 60, `rgba(255,190,90,${0.2 * this.spark(s)})`);
      this.drawStatics();
      this.drawPodsAndFinds(s);
      this.drawFoes(was, s, blend);
      this.drawFox(s, px, py, blend);
      this.drawShots(was, s, blend);
      this.drawGate();
      this.fx.draw(g, blend);
      this.fx.drift(g, s.room, camX, camY, this.time + blend);
      this.darkness(px, py - 8, s);
      this.fx.drawWords(g, blend, this.small);
      this.drawBubbles(s, camX);
      if (this.fx.flash > 0.02) {
        g.fillStyle = `rgba(255,250,235,${this.fx.flash})`;
        g.fillRect(camX - 20, camY - 20, 440, 270);
      }

      g.setTransform(1, 0, 0, 1, 0, 0);
      this.halftone();
      this.meters(s);
    }

    spark(s) { return s.dead ? 0.1 : 0.35 + 0.65 * (s.hp / s.maxHp); }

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
      if (i === 7) this.moths(x, y);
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

    // The ship is dark. Kipinä is not.
    darkness(x, y, s) {
      const g = this.g;
      const reach = 150 + 90 * this.spark(s);
      const dark = g.createRadialGradient(x, y, 34, x, y, reach + 60);
      dark.addColorStop(0, 'rgba(6,8,22,0)');
      dark.addColorStop(0.45, 'rgba(6,8,22,.12)');
      dark.addColorStop(1, 'rgba(6,8,22,.44)');
      g.fillStyle = dark;
      g.fillRect(this.cam.x - 20, this.cam.y - 20, 440, 270);
    }

    // Printed dots that thicken toward the corners.
    halftone() {
      const { width, height } = this.canvas;
      if (!this.dots) {
        this.dots = document.createElement('canvas');
        this.dots.width = width;
        this.dots.height = height;
        const d = this.dots.getContext('2d');
        d.fillStyle = 'rgba(8,8,22,.42)';
        const gap = Math.max(5, 3.1 * this.scale);
        for (let j = 0; j * gap * 0.5 < height + gap; j++) {
          for (let i = 0; i * gap < width + gap; i++) {
            const x = i * gap + (j % 2 ? gap / 2 : 0);
            const y = j * gap * 0.5;
            const far = Math.hypot((x / width - 0.5) * 1.75, (y / height - 0.5) * 1.75);
            const r = (far - 0.86) * gap * 1.05;
            if (r > 0.3) { d.beginPath(); d.arc(x, y, Math.min(r, gap * 0.46), 0, 7); d.fill(); }
          }
        }
      }
      this.g.drawImage(this.dots, 0, 0);
    }

    drawStatics() {
      const g = this.g;
      const cam = this.cam;
      for (const [c, r] of this.statics) {
        const x = c * 16;
        const y = r * 16;
        if (x > cam.x + 400 || x < cam.x - 16 || y > cam.y + 225 || y < cam.y - 16) continue;
        const t = this.time >> 1;
        g.fillStyle = 'rgba(60,220,240,.26)';
        g.fillRect(x, y, 16, 16);
        for (let i = 0; i < 5; i++) {
          const k = K.hash(c * 7 + i, r * 5, t % 97);
          g.fillStyle = k > 0.6 ? '#eaffff' : k > 0.3 ? '#46e2f2' : '#1b7f9b';
          g.fillRect(x + k * 11, y + i * 3.2 + (t % 3), 3 + K.hash(i, t % 89, r) * 8, 1.5);
        }
      }
      // A bright frame of lightning round each curtain.
      const done = new Set();
      for (const [c, r] of this.statics) {
        if (done.has(`${c},${r}`)) continue;
        let w = 1;
        let h = 1;
        const is = (a, b) => this.engine.tile(a, b) === STATIC;
        if (is(c - 1, r) || is(c, r - 1)) continue;
        while (is(c + w, r)) w++;
        while (is(c, r + h)) h++;
        const x = c * 16;
        const y = r * 16;
        if (x > cam.x + 420 || x + w * 16 < cam.x - 20 || y > cam.y + 245 || y + h * 16 < cam.y - 20) continue;
        for (const [color, wide] of [[K.INK, 3.2], ['#9ff6ff', 1.3]]) {
          g.strokeStyle = color;
          g.lineWidth = wide;
          for (const side of [0, w * 16]) {
            g.beginPath();
            for (let i = 0; i <= h * 4; i++) g.lineTo(x + side + (K.hash(i, (this.time >> 2) % 61, side) - 0.5) * 4, y + i * 4);
            g.stroke();
          }
        }
        this.glow(x + w * 8, y + h * 8, 46, 'rgba(60,220,255,.22)');
      }
    }

    drawGate() {
      if (this.gate < 0.02 || !this.gates.length) return;
      const g = this.g;
      const x = this.gates[0][0] * 16;
      const y = this.gates[0][1] * 16;
      const high = 48 * this.gate;
      g.fillStyle = '#3c4048';
      g.strokeStyle = K.INK;
      g.lineWidth = 2;
      for (const side of [0, 16]) {
        g.beginPath();
        g.rect(x + side + 2, y - 2, 12, high);
        g.fillStyle = side ? '#565b63' : '#3f434b';
        g.fill();
        g.stroke();
        g.fillStyle = '#c9a24c';
        for (let i = 8; i < high - 4; i += 12) g.fillRect(x + side + 4, y + i, 8, 2.4);
      }
    }

    drawPodsAndFinds(s) {
      const g = this.g;
      const sprites = this.art.images.sprites;
      const cam = this.cam;
      const inView = (x, y) => x > cam.x - 40 && x < cam.x + 440 && y > cam.y - 40 && y < cam.y + 265;
      this.engine.pods.forEach((p, i) => {
        const x = p.col * 16 + 8;
        const y = p.row * 16 + 16;
        if (!inView(x, y)) return;
        const lit = s.pod === i;
        if (lit) this.glow(x, y - 16, 54, 'rgba(255,205,110,.36)');
        const a = K.ATLAS.pod1;
        const name = lit ? 'pod1' : 'pod0';
        const b = K.ATLAS[name];
        K.sprite(g, sprites, name, x, y + 1, 0.2, 1, b[4] + a[2] / 2, b[5] + b[3]);
      });
      this.engine.finds.forEach((f, i) => {
        if (s.taken & (1 << i)) return;
        const bob = Math.sin(this.time * 0.05 + i) * 2.2;
        const x = f.col * 16 + 8;
        const y = f.row * 16 + 6 + bob;
        if (!inView(x, y)) return;
        const name = { 1: 'claws', 2: 'dashgem', 3: 'flare', '*': 'page', '+': 'cell' }[f.what];
        const gift = f.what > '0' && f.what < '4';
        const color = { 1: '255,150,70', 2: '90,220,255', 3: '255,190,70', '*': '255,240,200', '+': '255,200,90' }[f.what];
        this.glow(x, y, gift ? 58 : 32, `rgba(${color},.4)`);
        if (gift) {
          // Turning rays, so an ability is seen from across a room.
          g.save();
          g.translate(x, y);
          g.rotate(this.time * 0.008);
          g.fillStyle = `rgba(${color},.16)`;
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
        const a = K.ATLAS[name];
        K.sprite(g, sprites, name, x, y, gift ? 0.15 : 0.085, 1, a[4] + a[2] / 2, a[5] + a[3] / 2);
      });
    }

    foePose(f) {
      if (f.kind === 0) return f.state === 1 ? 'coil' : f.state === 2 ? 'charge' : (this.time >> 3) % 2 ? 'crawl1' : 'crawl2';
      if (f.kind === 1) return f.hurt ? 'angry' : f.state === 2 ? (Math.hypot(f.vx, f.vy) > 0.9 ? 'dive' : 'angry') : (this.time >> 5) % 2 ? 'wisp1' : 'wisp2';
      if (f.kind === 2) return f.state === 1 ? 'aim' : f.state === 3 ? 'recoil' : f.near ? 'awake' : 'asleep';
      return { 9: 'guard', 0: 'guard', 4: 'crouch', 5: 'midair', 3: 'slam', 1: 'crouch', 2: 'rush', 6: 'guard', 7: 'kneel', 8: 'kneel' }[f.state];
    }

    drawFoes(was, s, blend) {
      const g = this.g;
      const sprites = this.art.images.sprites;
      const cam = this.cam;
      const still = s.freeze > 0 ? Math.sin(this.time * 2.7) * 1.4 : 0;
      for (const f of s.foes) {
        if (f.hp <= 0) continue;
        const kind = K.FOES[f.kind];
        const old = was.foes[f.id];
        const ok = old && old.kind === f.kind && near(old.x, f.x) && near(old.y, f.y);
        const fx = ok ? mix(old.x, f.x, blend) : f.x;
        const fy = ok ? mix(old.y, f.y, blend) : f.y;
        if (fx > cam.x + 460 || fx < cam.x - 90 || fy > cam.y + 280 || fy < cam.y - 90) continue;
        f.near = Math.abs(f.x - s.x) < 190 && Math.abs(f.y - s.y) < 130;
        const name = this.foePose(f);
        const [ax, ay] = kind.at[name];
        let x = fx + kind.w / 2 + (f.hurt ? still : 0);
        const y = fy + (kind.mid ? kind.h / 2 : kind.h);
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
        } else if (f.kind !== 1) {
          g.fillStyle = 'rgba(5,6,16,.4)';
          g.beginPath();
          g.ellipse(x, y, kind.w * 0.75, 2.2, 0, 0, 7);
          g.fill();
        }
        if (f.kind === 1) this.glow(x, y, 34, f.state === 2 ? 'rgba(255,90,130,.34)' : 'rgba(90,230,255,.3)');
        const o = { tall, wide };
        K.sprite(g, sprites, name, x, y, kind.scale, f.face, ax, ay, o);
        if (f.kind === 3) this.wardenLight(f, name, x, y, kind, ax, ay, tall);
        if (f.hurt > 5) K.sprite(g, this.white, name, x, y, kind.scale, f.face, ax, ay, { ...o, alpha: 0.75 });
        if ((f.kind === 0 || f.kind === 2) && f.state === 1) this.alarm(x, fy - 10, f.clock);
        if (f.kind === 3 && f.state === 7) this.dizzy(x + f.face * 10, fy - 4);
      }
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

    alarm(x, y, clock) {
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
        if (o.wave) {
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
      const g = this.g;
      const sprites = this.art.images.sprites;
      const name = this.pose(s);
      const k = K.HERO_SCALE;
      const [ax, ay, nx, ny, tx, ty] = K.HERO[name];
      const face = s.face;

      if (s.grounded && !s.dead) {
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
      if (name === 'flip') { y = py - 8; turn = (1 - (this.spin - blend) / 18) * Math.PI * 2; }
      const place = (cx, cy) => {
        const dx = (cx - ax) * k * wide * face;
        const dy = (cy - ay) * k * tall;
        const c = Math.cos(turn * face);
        const d = Math.sin(turn * face);
        return [x + dx * c - dy * d, y + dx * d + dy * c];
      };
      const spark = this.spark(s);
      const tip = K.drawTail(g, this.art.images.tail, this.tail, ...place(tx, ty), face, blend, spark);
      const neck = place(nx, ny);
      K.drawScarf(g, this.scarf, neck[0] - 1.6 * face, neck[1] + 0.3, blend);
      K.sprite(g, sprites, name, x, y, k, face, ax, ay, { tall, wide, turn });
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
        g.fillStyle = '#e8571f';
        g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
      const flicker = 1 + Math.sin(this.time * 0.21) * 0.08 + Math.sin(this.time * 0.077) * 0.06;
      this.glow(tip[0], tip[1], (12 + 15 * spark) * flicker, `rgba(255,190,80,${0.5 * spark})`);
      if (s.charge >= 3 && !s.dead) this.glow(px, py - 9, 17, `rgba(110,225,255,${0.1 + 0.06 * Math.sin(this.time * 0.12)})`);
      if (s.mending) {
        const t = s.mending / 42;
        g.strokeStyle = '#ffe9a0';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(px, py - 9, 16, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
        g.stroke();
        this.glow(px, py - 9, 26, `rgba(255,220,120,${0.5 * t})`);
      }
      if (s.strike > 2 && !s.dead) this.slash(s, px, py, blend);
    }

    // Three bright claw marks.
    slash(s, px, py, blend) {
      const g = this.g;
      const t = Math.min(1, (13 - s.strike + blend) / 8);
      const face = s.face;
      g.save();
      g.translate(px, py - 8);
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

    drawBubbles(s, camX) {
      for (const b of this.fx.bubbles) {
        const w = s.foes.find((f) => f.kind === 3);
        if (b.who === 'warden' && w) this.fx.drawBubble(this.g, b, w.x + 20, w.y - 12, camX, camX + K.VIEW_W, this.small);
      }
    }

    // Health, charge and, in the fight, the Warden's strength.
    meters(s) {
      const g = this.g;
      const u = this.scale * this.small;
      g.save();
      g.scale(u, u);
      g.lineJoin = 'round';
      // Portrait.
      const cx = 19;
      const cy = 19;
      g.beginPath();
      g.arc(cx, cy, 12.5, 0, 7);
      g.fillStyle = s.hp === 1 && this.time % 40 < 20 ? '#b8321f' : '#1d3b4a';
      g.fill();
      g.save();
      g.clip();
      const face = s.dead ? 'hurt' : s.mercy > 40 ? 'hurt' : s.hp === s.maxHp && s.resting ? 'sit' : 'idle1';
      const head = { idle1: [160, 92], sit: [121, 102], hurt: [104, 80] }[face];
      K.sprite(g, this.art.images.sprites, face, cx, cy + 1, 0.15, 1, head[0], head[1]);
      g.restore();
      g.strokeStyle = K.INK;
      g.lineWidth = 2;
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, 12.5, 0, 7);
      g.stroke();

      // One little lamp for each point of health.
      for (let i = 0; i < s.maxHp; i++) {
        const x = 40 + i * 11.5;
        const y = 14;
        const lit = i < s.hp;
        const last = lit && s.hp === 1;
        g.beginPath();
        for (let c = 0; c < 6; c++) {
          const a = (c / 6) * Math.PI * 2 + Math.PI / 6;
          const r = 5 + (last ? Math.sin(this.time * 0.25) * 0.7 : 0);
          g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 1.12);
        }
        g.closePath();
        g.strokeStyle = K.INK;
        g.lineWidth = 2.6;
        g.stroke();
        g.fillStyle = lit ? '#ffbf3d' : '#27323f';
        g.fill();
        if (lit) {
          g.fillStyle = '#fff3c4';
          g.beginPath();
          g.ellipse(x - 1, y - 1, 1.9, 2.5, 0.4, 0, 7);
          g.fill();
        }
      }
      // Charge: three swipes light a segment, and a segment mends a point.
      for (let i = 0; i < 3; i++) {
        const x = 35 + i * 19;
        const fill = Math.min(1, Math.max(0, (s.charge - i * 3) / 3));
        g.beginPath();
        g.roundRect(x, 24, 17, 5, 2);
        g.strokeStyle = K.INK;
        g.lineWidth = 2.2;
        g.stroke();
        g.fillStyle = '#1c2733';
        g.fill();
        if (fill) {
          g.beginPath();
          g.roundRect(x, 24, 17 * fill, 5, 2);
          g.fillStyle = fill === 1 ? '#6fe9ff' : '#3a98b4';
          g.fill();
        }
      }
      g.restore();

      if (s.fighting) {
        const w = s.foes.find((f) => f.kind === 3);
        if (!w) return;
        this.shown = this.shown === undefined ? w.hp : this.shown + (w.hp - this.shown) * 0.12;
        const wide = 200;
        const ww = this.canvas.width / u;
        const hh = this.canvas.height / u;
        g.save();
        g.scale(u, u);
        g.translate(ww / 2 - wide / 2, hh - 14);
        g.font = '10px Bangers, Impact, sans-serif';
        g.textAlign = 'left';
        g.textBaseline = 'alphabetic';
        g.lineWidth = 3;
        g.strokeStyle = K.INK;
        g.strokeText('THE WARDEN', 1, -3);
        g.fillStyle = '#fdfaf0';
        g.fillText('THE WARDEN', 1, -3);
        g.beginPath();
        g.roundRect(0, 0, wide, 6, 2.5);
        g.stroke();
        g.fillStyle = '#251a22';
        g.fill();
        for (const [v, c] of [[this.shown, '#ffd9a0'], [w.hp, w.hp <= 17 ? '#ff5a2c' : '#d8322e']]) {
          g.beginPath();
          g.roundRect(0, 0, Math.max(3, (wide * v) / 34), 6, 2.5);
          g.fillStyle = c;
          g.fill();
        }
        g.restore();
      } else this.shown = undefined;
    }

    // The ship as a comic page: visited rooms are panels, the rest is still blank.
    drawMap(canvas, s) {
      const g = canvas.getContext('2d');
      const k = Math.min(canvas.width / 2440, canvas.height / 1128);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(k, 0, 0, k, (canvas.width - 2400 * k) / 2, (canvas.height - 1088 * k) / 2);
      g.lineJoin = 'round';
      const pad = 13;
      K.RECTS.forEach((r, i) => {
        const known = s.seen & (1 << i);
        g.save();
        g.beginPath();
        g.rect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
        if (known) {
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
              if (!t) continue;
              g.fillStyle = t === 3 ? '#d9c39a' : t === 4 ? '#ff7d8f' : t === 5 ? '#6ff0ff' : 'rgba(10,12,24,.86)';
              g.fillRect(c * 16, row * 16, 16.6, t === 3 ? 6 : 16.6);
            }
          }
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
      const known = (m) => {
        const i = K.RECTS.findIndex((r) => m.col * 16 >= r.x && m.col * 16 < r.x + r.w && m.row * 16 >= r.y && m.row * 16 < r.y + r.h);
        return s.seen & (1 << i);
      };
      this.engine.pods.forEach((p) => {
        if (!known(p)) return;
        const a = K.ATLAS.pod1;
        K.sprite(g, this.art.images.sprites, 'pod1', p.col * 16 + 8, p.row * 16 + 20, 0.42, 1, a[4] + a[2] / 2, a[5] + a[3]);
      });
      this.engine.finds.forEach((f, i) => {
        if (!known(f) || s.taken & (1 << i)) return;
        g.save();
        g.translate(f.col * 16 + 8, f.row * 16 + 4);
        g.scale(6, 6);
        this.g2star(g);
        g.restore();
      });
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

// Sparks, dust, comic words, speech bubbles and what drifts through the air.
'use strict';

K.Effects = class {
  constructor() { this.clear(); this.motes = []; this.moteRoom = -1; }

  clear() { this.bits = []; this.words = []; this.bubbles = []; this.ghosts = []; this.shake = 0; this.flash = 0; }

  bump(by) { this.shake = Math.max(this.shake, by); }

  add(n, make) { for (let i = 0; i < n && this.bits.length < 420; i++) this.bits.push({ age: 0, drag: 0.94, fall: 0, turn: Math.random() * 6, spin: 0, ...make(i, n) }); }

  burst(x, y, n, speed, colors, size = 2, fall = 0.08, life = 26) {
    this.add(n, () => {
      const a = Math.random() * 7;
      const v = speed * (0.35 + Math.random());
      return { kind: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2, fall, size: size * (0.5 + Math.random()), life: life * (0.6 + Math.random() * 0.7), color: colors[(Math.random() * colors.length) | 0] };
    });
  }

  shards(x, y, n, colors, speed = 2.4) {
    this.add(n, () => {
      const a = Math.random() * 7;
      const v = speed * (0.4 + Math.random());
      return { kind: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.4, fall: 0.16, drag: 0.98, spin: (Math.random() - 0.5) * 0.5, size: 2 + Math.random() * 3.4, life: 34 + Math.random() * 22, color: colors[(Math.random() * colors.length) | 0] };
    });
  }

  lines(x, y, n, colors, speed = 4, angle = null, spread = 7) {
    this.add(n, () => {
      const a = (angle ?? 0) + (Math.random() - 0.5) * spread;
      const v = speed * (0.6 + Math.random() * 0.8);
      return { kind: 'line', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.86, size: 1.2 + Math.random() * 1.2, life: 11 + Math.random() * 9, color: colors[(Math.random() * colors.length) | 0] };
    });
  }

  puff(x, y, n, wide = 5, color = '#d9d2c4') {
    this.add(n, (i) => ({ kind: 'puff', x: x + (Math.random() - 0.5) * wide, y, vx: (i % 2 ? 1 : -1) * (0.3 + Math.random() * 0.9), vy: -Math.random() * 0.5, drag: 0.9, size: 2 + Math.random() * 2.4, life: 15 + Math.random() * 10, color }));
  }

  // Smoke goes up, slowly, and is dark.
  smoke(x, y, n, color = '#7d7885') {
    this.add(n, () => ({ kind: 'puff', x: x + (Math.random() - 0.5) * 3, y, vx: (Math.random() - 0.5) * 0.25, vy: -0.35 - Math.random() * 0.3, fall: -0.006, drag: 0.985, size: 1.6 + Math.random() * 1.6, life: 34 + Math.random() * 18, color }));
  }

  ring(x, y, size, color, life = 16) { this.add(1, () => ({ kind: 'ring', x, y, vx: 0, vy: 0, size, life, color })); }

  word(text, x, y, size, color = '#ffd93b', burst = null) {
    if (this.words.length > 5) this.words.shift();
    this.words.push({ text, x, y, size, color, burst, age: 0, life: 34, turn: (Math.random() - 0.5) * 0.35 });
  }

  // `foe` is the number of a machine, for those that have no name.
  say(text, who, life = 100, foe) { this.bubbles = this.bubbles.filter((b) => b.who !== who); this.bubbles.push({ text, who, foe, age: 0, life }); }

  step() {
    for (const b of this.bits) {
      b.age++;
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= b.drag;
      b.vy = b.vy * b.drag + b.fall;
      b.turn += b.spin;
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const list of ['words', 'bubbles', 'ghosts']) {
      for (const o of this[list]) o.age++;
      this[list] = this[list].filter((o) => o.age < o.life);
    }
    this.shake *= 0.86;
    if (this.shake < 0.05) this.shake = 0;
    this.flash *= 0.84;
  }

  draw(g, blend) {
    g.lineJoin = g.lineCap = 'round';
    for (const b of this.bits) {
      const t = Math.min(1, (b.age + blend) / b.life);
      const x = b.x + b.vx * blend;
      const y = b.y + b.vy * blend;
      g.fillStyle = b.color;
      g.strokeStyle = K.INK;
      if (b.kind === 'dot') {
        const r = b.size * (1 - t);
        g.beginPath();
        g.arc(x, y, r + 0.55, 0, 7);
        g.fillStyle = K.INK;
        g.fill();
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fillStyle = b.color;
        g.fill();
      } else if (b.kind === 'bubble') {
        g.globalAlpha = Math.min(1, (1 - t) * 3);
        g.strokeStyle = b.color;
        g.lineWidth = 0.8;
        g.beginPath();
        g.arc(x, y, b.size + 0.6, 0, 7);
        g.stroke();
        g.globalAlpha = 1;
      } else if (b.kind === 'puff') {
        g.globalAlpha = 0.85 * (1 - t);
        g.beginPath();
        g.arc(x, y, b.size * (0.6 + t), 0, 7);
        g.fill();
        g.globalAlpha = 1;
      } else if (b.kind === 'line') {
        g.strokeStyle = b.color;
        g.lineWidth = b.size * (1 - t);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - b.vx * 2.4, y - b.vy * 2.4);
        g.stroke();
      } else if (b.kind === 'ring') {
        g.strokeStyle = b.color;
        g.lineWidth = 3.2 * (1 - t);
        g.beginPath();
        g.arc(x, y, b.size * (0.3 + 0.7 * Math.sqrt(t)), 0, 7);
        g.stroke();
      } else {
        g.save();
        g.translate(x, y);
        g.rotate(b.turn);
        g.globalAlpha = Math.min(1, (1 - t) * 2.5);
        g.beginPath();
        g.moveTo(-b.size, -b.size * 0.4);
        g.lineTo(b.size * 0.8, -b.size * 0.6);
        g.lineTo(b.size * 0.3, b.size * 0.7);
        g.closePath();
        g.fill();
        g.lineWidth = 0.9;
        g.stroke();
        g.restore();
      }
    }
  }

  // Comic words, drawn over everything in the room.
  drawWords(g, blend, small) {
    for (const w of this.words) {
      const t = Math.min(1, (w.age + blend) / w.life);
      const pop = t < 0.14 ? 0.4 + (t / 0.14) * 0.85 : t < 0.24 ? 1.25 - ((t - 0.14) / 0.1) * 0.25 : 1;
      const size = w.size * pop * small;
      g.save();
      g.translate(w.x, w.y - t * 9);
      g.rotate(w.turn);
      g.globalAlpha = Math.min(1, (1 - t) * 3.5);
      g.font = `${size}px Bangers, Impact, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const half = g.measureText(w.text).width / 2;
      if (w.burst) {
        g.beginPath();
        const n = 13;
        for (let i = 0; i < n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2;
          const r = i % 2 ? 1 : 1.42 + K.hash(i, w.text.length) * 0.34;
          g.lineTo(Math.cos(a) * (half + size * 0.25) * r, Math.sin(a) * size * 0.62 * r);
        }
        g.closePath();
        g.fillStyle = w.burst;
        g.fill();
        g.strokeStyle = K.INK;
        g.lineWidth = 1.8;
        g.stroke();
      }
      g.lineWidth = size * 0.2;
      g.strokeStyle = K.INK;
      g.strokeText(w.text, 0, 0);
      g.fillStyle = w.color;
      g.fillText(w.text, 0, 0);
      g.restore();
    }
  }

  // `top` is the upper edge of the view, where the gauges take up the left corner.
  drawBubble(g, b, x, y, left, right, small, top) {
    const size = 9.5 * small;
    g.save();
    g.font = `${size}px Bangers, Impact, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const most = 130 * small;
    const fold = (width) => {
      const lines = [''];
      for (const word of b.text.split(' ')) {
        const longer = `${lines[lines.length - 1]} ${word}`.trim();
        if (g.measureText(longer).width > width && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = longer;
      }
      return lines;
    };
    // As narrow as it gets without one more line, so that no word is left over on its own.
    let lines = fold(most);
    for (let w = most - size; w > size * 4; w -= size) { const less = fold(w); if (less.length > lines.length) break; lines = less; }
    const wide = Math.max(...lines.map((l) => g.measureText(l).width)) / 2 + size * 0.9;
    const high = (lines.length * size * 1.12) / 2 + size * 0.6;
    const cy = y - high - 8;
    const from = left + (cy - high < top + 58 * small && x > left + 132 * small ? 142 * small : 0);
    const cx = Math.min(Math.max(x, from + wide + 6), right - wide - 6);
    const pop = Math.min(1, b.age / 5);
    g.globalAlpha = Math.min(1, (b.life - b.age) / 8);
    g.translate(cx, cy);
    g.scale(pop, pop);
    g.beginPath();
    g.roundRect(-wide, -high, wide * 2, high * 2, size * 0.9);
    // The pointer goes round the same way as the box. The other way, the strip they share stays unfilled.
    g.moveTo(x - cx + 6, high - 1);
    g.lineTo(x - cx + 1, high + 9);
    g.lineTo(x - cx - 5, high - 1);
    g.strokeStyle = K.INK;
    g.lineWidth = 2.6;
    g.stroke();
    g.fillStyle = '#fdfaf0';
    g.fill();
    g.fillStyle = K.INK;
    lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.12 + 0.5));
    g.restore();
  }

  // Things that drift through a room: snow, spores, petals, paper, bubbles, dust and sparks.
  drift(g, room, camX, camY, time) {
    if (this.moteRoom !== room) {
      this.moteRoom = room;
      this.motes = Array.from({ length: 34 }, (_, i) => ({ x: K.hash(i, 1) * 440, y: K.hash(i, 2) * 260, z: 0.45 + K.hash(i, 3) * 0.8, s: K.hash(i, 4) }));
    }
    const kind = K.ROOMS[room].mote;
    const look = {
      snow: [0.1, 0.42, '#f3fbff'], spore: [0.08, -0.16, '#e9f2a0'], petal: [0.3, 0.3, '#ffb3c6'], paper: [0.24, 0.2, '#f3e6c4'],
      bubble: [0.03, -0.45, '#a8fff4'], dust: [0.09, -0.05, '#d8e4ea'], spark: [0.14, 0.1, '#ffc46b'], ember: [0.1, -0.5, '#ff9a4d'], star: [0.02, 0, '#e8edff'],
    }[kind];
    for (const m of this.motes) {
      const wrap = (v, n) => ((v % n) + n) % n;
      const x = camX - 20 + wrap(m.x + time * look[0] * m.z + Math.sin(time * 0.017 + m.s * 9) * 9 - camX * m.z, 440);
      const y = camY - 18 + wrap(m.y + time * look[1] * m.z - camY * m.z, 261);
      g.globalAlpha = (0.25 + m.s * 0.5) * (kind === 'spark' || kind === 'ember' || kind === 'star' ? 0.5 + 0.5 * Math.sin(time * 0.1 + m.s * 40) : 1);
      g.fillStyle = look[2];
      g.beginPath();
      if (kind === 'paper') {
        const tilt = Math.sin(time * 0.03 + m.s * 20);
        g.save();
        g.translate(x, y);
        g.rotate(m.s * 6 + time * 0.006);
        g.fillRect(-3 * m.z, -2 * tilt * m.z, 6 * m.z, 4 * tilt * m.z);
        g.restore();
      } else if (kind === 'petal') {
        g.ellipse(x, y, 2.1 * m.z, 1.1 * m.z, time * 0.02 + m.s * 7, 0, 7);
        g.fill();
      } else if (kind === 'bubble') {
        g.strokeStyle = look[2];
        g.lineWidth = 0.6;
        g.arc(x, y, 0.8 + 1.8 * m.z * m.s, 0, 7);
        g.stroke();
      } else {
        g.arc(x, y, (0.35 + m.s * 0.8) * m.z * (kind === 'snow' ? 1.5 : 1), 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
};

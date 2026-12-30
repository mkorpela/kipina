// Signs that need no reading: a see-through fox that shows the move in the ship itself, small stages inside
// signs, what Kipinä is thinking of, and symbols for buttons and doors. The words stay, but small.
'use strict';

{
  // Lessons that are played out in the ship, and what is at 0,0 of their stage. The others get a stage in the sign.
  const IN_SHIP = new Set(['walk', 'jump', 'high', 'swipe', 'run', 'spark', 'rest', 'dash', 'flare', 'again']);
  // Where the loop ends for the see-through one, which has nothing to land on up there.
  const CUT = { rest: 112, flare: 90, again: 90, dash: 80, swipe: 70 };
  const THOUGHT = 190;

  Object.assign(K.Painter.prototype, {
    demoOf(id) { this.demos ||= {}; return (this.demos[id] ||= new K.Demo(id, K.app)); },

    // What is drawn after the dark: the fox that shows how it goes.
    drawGhost(s) {
      const m = this.lesson;
      if (!m || !IN_SHIP.has(m.id) || s.dead || s.waking) { this.shows = null; return; }
      const demo = this.demoOf(m.id);
      const long = CUT[m.id] || demo.long;
      let it = this.shows;
      if (!it || it.id !== m.id) it = this.shows = { id: m.id, from: this.time, at: null };
      const t = this.time - it.from;
      // Each time around it starts anew from where it is needed.
      if (!it.at || t >= long) {
        const at = this.ghostAt(m, s);
        if (!at) { if (it.at) this.shows = null; this.press = ''; return; }
        it.at = at;
        it.from = this.time;
        demo.last = null;
      }
      const now = this.time - it.from;
      const z = Math.min(this.scale, 2.6);
      const [w, h] = [demo.w + 50, demo.h + 44];
      const c = this.ghostPaper ||= document.createElement('canvas');
      const [cw, ch] = [Math.ceil(w * z), Math.ceil(h * z)];
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      const q = c.getContext('2d');
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'source-over';
      q.clearRect(0, 0, cw, ch);
      q.setTransform(z * it.at.face, 0, 0, z, (w / 2) * z, (h - 22) * z);
      demo.bare = true;
      demo.play(q, now, true);
      this.press = demo.down;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'source-atop';
      q.fillStyle = 'rgba(150,226,255,.42)';
      q.fillRect(0, 0, cw, ch);
      const g = this.g;
      g.save();
      g.globalAlpha = 0.74 * Math.min(1, now / 10, (long - now) / 12);
      g.drawImage(c, it.at.x - w / 2, it.at.y - (h - 22), w, h);
      g.restore();
    },

    ghostAt(m, s) {
      const e = this.engine;
      const floor = 66 * 16;
      const near16 = (list) => list.find((p) => p.col > 30 && p.col < 60 && p.row > 51 && p.row < 68);
      const lamp = near16(e.lamps).col * 16 + 8;
      const free = (face) => { for (let d = 12; d < 80; d += 8) if ([K.TILE.HULL, K.TILE.SLICK].includes(e.tile(Math.floor((s.x + 5 + d * face) / 16), Math.floor((s.y + 6) / 16)))) return false; return true; };
      const face = free(s.face) ? s.face : free(-s.face) ? -s.face : s.face;
      switch (m.id) {
        case 'walk': return { x: e.start41.col * 16 + 48, y: floor, face: 1 };
        case 'jump': return { x: 37 * 16 + 8, y: floor, face: 1 };
        case 'high': return { x: 42 * 16 + 8, y: floor, face: 1 };
        case 'swipe': return { x: m.x + (s.x < m.x ? -24 : 24), y: floor, face: s.x < m.x ? 1 : -1 };
        case 'run': return s.room === 0 ? { x: lamp - 20, y: floor, face: 1 } : null;
        case 'spark': return s.room === 0 ? { x: lamp - 12, y: floor, face: 1 } : null;
        case 'rest': return { x: near16(e.stations).col * 16 + 22, y: floor, face: 1 };
        case 'dash': return s.grounded ? { x: s.x + 5 + 44 * face, y: s.y + 14, face } : null;
        default: return s.grounded ? { x: s.x + 5 + 30 * face, y: s.y + 14, face } : null;
      }
    },

    // The sign itself: a stage if the lesson needs one, the button, and few words.
    drawLesson() {
      const m = this.lesson;
      if (!m) return;
      const g = this.g;
      const size = 10.5 * Math.sqrt(this.small) * (this.small > 1.4 ? 1.12 : 1);
      const small = size * 0.82;
      const pop = Math.min(1, (m.age + 1) / 7);
      // In a fight, or against the clock, the button and a few words have to do: a stage would hide what is falling.
      const stage = !(m.danger && m.text.includes('{')) && !IN_SHIP.has(m.id) && K.DEMOS[m.id] ? this.demoOf(m.id) : null;
      const zoom = 0.92 * Math.sqrt(this.small);
      const k0 = this.small;
      g.save();
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.lineJoin = 'round';
      const fontOf = (key) => `${key ? size : small}px Bangers, Impact, sans-serif`;
      const parts = m.text.split(/(\{\w+\})/).filter(Boolean).map((t) => {
        const key = /^\{(\w+)\}$/.exec(t)?.[1];
        const text = key ? this.keyName(key) : K.wordless ? '' : t.trim();
        g.font = fontOf(key);
        const wide = g.measureText(text).width;
        return { key, text, wide: key ? Math.max(wide + size * 0.8, size * 1.45) : wide };
      }).filter((p) => p.text);
      const gap = size * 0.4;
      const [sw, sh] = stage ? [stage.w * zoom, (stage.h + 9) * zoom] : [0, 0];
      const line = parts.length ? size * 1.05 : size * 0.3;
      if (!parts.length && !stage) { g.restore(); return; }
      const wide = Math.max(parts.reduce((n, p) => n + p.wide + gap, -gap) / 2 + size * 0.7, sw / 2 + 4);
      const high = line + sh / 2;
      const cy = (m.under ? Math.min(m.y + high + 11, this.cam.y + K.VIEW_H - high - 5) : Math.max(m.y - high - 9, this.cam.y + high + 30)) + Math.sin(this.time * 0.09) * 1.6;
      // Beside the meters, not under them.
      const clear = cy - high < this.cam.y + 48 * k0 ? 124 * k0 : 5;
      const cx = Math.min(Math.max(m.x, this.cam.x + wide + clear), this.cam.x + K.VIEW_W - wide - 5);
      m.box = [cx - wide - this.cam.x, cy - high - this.cam.y, wide * 2, high * 2];
      g.translate(cx, cy);
      g.scale(pop, pop);
      const tip = Math.min(Math.max(m.x - cx, -wide + 9), wide - 9);
      // It leans towards what it is about.
      const to = tip + Math.min(Math.max(m.x - cx - tip, -26), 26);
      g.beginPath();
      g.roundRect(-wide, -high, wide * 2, high * 2, 4);
      // The same way round as the box, see drawBubble.
      if (m.under) {
        g.moveTo(tip - 6, 1 - high);
        g.lineTo(to, -high - 9);
        g.lineTo(tip + 6, 1 - high);
      } else {
        g.moveTo(tip + 6, high - 1);
        g.lineTo(to, high + 9);
        g.lineTo(tip - 6, high - 1);
      }
      g.strokeStyle = K.INK;
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#ffd23f';
      g.fill();
      if (stage) {
        g.save();
        g.beginPath();
        g.roundRect(-sw / 2, 4 - high, sw, sh, 3);
        g.fillStyle = '#22304a';
        g.fill();
        g.lineWidth = 1.6;
        g.stroke();
        g.clip();
        g.translate(0, 4 - high + sh - 9 * zoom);
        g.scale(zoom, zoom);
        stage.bare = false;
        stage.play(g, m.age);
        g.restore();
        this.press = stage.down;
      }
      let x = -parts.reduce((n, p) => n + p.wide + gap, -gap) / 2;
      const y = high - line;
      for (const p of parts) {
        g.font = fontOf(p.key);
        if (p.key) {
          // It goes down whenever the one who shows it presses it.
          const down = this.press === p.key;
          const drop = down ? size * 0.14 : 0;
          g.beginPath();
          g.roundRect(x, y - size * 0.58, p.wide, size * 1.44, 3.5);
          g.fillStyle = K.INK;
          g.fill();
          g.beginPath();
          g.roundRect(x, y - size * 0.76 + drop, p.wide, size * 1.4, 3.5);
          g.fillStyle = down ? '#ff9b6b' : '#ffffff';
          g.fill();
          g.lineWidth = 1.5;
          g.stroke();
          g.fillStyle = K.INK;
          g.fillText(p.text, x + (p.wide - g.measureText(p.text).width) / 2, y + drop);
        } else {
          g.fillStyle = 'rgba(10,12,21,.82)';
          g.fillText(p.text, x, y + size * 0.05);
        }
        x += p.wide + gap;
      }
      g.restore();
    },

    // ── What Kipinä is thinking of ─────────────────────────────────────────

    // `what` is the name of a demo, or a list of pictures with whether it has them. What is `missing` cannot be
    // done yet: then somebody else does it, as a shadow, and there is no button for it.
    think(what, missing = false) { this.thought = { what, missing, at: this.time }; },

    drawThought(s, px, py) {
      const o = this.thought;
      if (!o) return;
      const age = this.time - o.at;
      if (age > THOUGHT || s.dead || s.waking) { this.thought = null; return; }
      const g = this.g;
      const k = Math.sqrt(this.small);
      const demo = typeof o.what === 'string' ? this.demoOf(o.what) : null;
      const [w, h] = demo ? [demo.w * 0.66 * k, (demo.h + 8) * 0.66 * k] : [(o.what.length * 22 + 8) * k, 28 * k];
      const out = Math.min(1, age / 10) * Math.min(1, (THOUGHT - age) / 14);
      const x = Math.min(Math.max(px + 26, this.cam.x + w * 0.55 + 16), this.cam.x + K.VIEW_W - w * 0.55 - 16);
      const y = Math.max(py - 46 - h / 2, this.cam.y + h / 2 + 34);
      g.save();
      g.globalAlpha = out;
      g.strokeStyle = K.INK;
      g.lineWidth = 2.4;
      const cloud = new Path2D();
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        cloud.moveTo(x + Math.cos(a) * w * 0.52 + 11, y + Math.sin(a) * h * 0.56);
        cloud.arc(x + Math.cos(a) * w * 0.52, y + Math.sin(a) * h * 0.56, 11 + (i % 3), 0, 7);
      }
      for (const [r, at] of [[2.4, 0.18], [4, 0.5]]) { const [cx, cy] = [px + 4 + (x - px) * at * 0.7, py - 25 + (y + h * 0.5 - py + 25) * at]; cloud.moveTo(cx + r, cy); cloud.arc(cx, cy, r, 0, 7); }
      g.stroke(cloud);
      g.fillStyle = '#fdf6e3';
      g.fill(cloud);
      g.beginPath();
      g.ellipse(x, y, w * 0.55, h * 0.6, 0, 0, 7);
      g.fill();
      if (demo) {
        g.beginPath();
        g.roundRect(x - w / 2, y - h / 2, w, h, 8);
        g.fillStyle = '#22304a';
        g.fill();
        g.save();
        g.clip();
        g.translate(x, y + h / 2 - 8 * 0.66 * k);
        g.scale(0.66 * k, 0.66 * k);
        demo.bare = !!o.missing;
        demo.play(g, age);
        g.restore();
        if (o.missing) {
          g.globalAlpha = 0.38 * out;
          g.fillStyle = '#22304a';
          g.fillRect(x - w / 2, y - h / 2, w, h);
          g.globalAlpha = out;
          const beat = 1 + 0.08 * Math.sin(this.time * 0.12);
          g.font = `${22 * k * beat}px Bangers, Impact, sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.lineWidth = 4;
          g.lineJoin = 'round';
          g.strokeStyle = K.INK;
          g.strokeText('?', x + w / 2 - 11 * k, y - h / 2 + 13 * k);
          g.fillStyle = '#ffd23f';
          g.fillText('?', x + w / 2 - 11 * k, y - h / 2 + 13 * k);
        }
      } else {
        o.what.forEach(([name, has], i) => {
          const ix = x + (i - (o.what.length - 1) / 2) * 22 * k;
          const hop = has ? 0 : Math.abs(Math.sin(this.time * 0.08 + i)) * -2;
          this.place(name, ix, y + hop, { high: 20 * k, mid: true, alpha: has ? 1 : 0.6 });
          if (has) { g.strokeStyle = '#2f9e54'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(ix + 3, y + 7); g.lineTo(ix + 6, y + 10); g.lineTo(ix + 12, y + 2); g.stroke(); }
        });
      }
      g.restore();
    },

    // ── Symbols at the button ──────────────────────────────────────────────

    // What the button does to whatever is close by.
    drawSymbol(what, x, y, size) {
      const g = this.g;
      const box = (color) => { g.beginPath(); g.arc(x, y, size, 0, 7); g.fillStyle = color; g.strokeStyle = K.INK; g.lineWidth = 1.8; g.fill(); g.stroke(); };
      if (what === 'talk') {
        g.beginPath();
        g.roundRect(x - size * 1.2, y - size * 0.95, size * 2.4, size * 1.6, size * 0.6);
        g.moveTo(x + size * 0.1, y + size * 0.6);
        g.lineTo(x - size * 0.5, y + size * 1.25);
        g.lineTo(x - size * 0.6, y + size * 0.6);
        g.strokeStyle = K.INK;
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = '#ffffff';
        g.fill();
        for (const i of [-1, 0, 1]) { g.beginPath(); g.arc(x + i * size * 0.62, y - size * 0.15 - Math.max(0, Math.sin(this.time * 0.14 - i * 0.9)) * size * 0.3, size * 0.2, 0, 7); g.fillStyle = K.INK; g.fill(); }
        return;
      }
      if (what === 'wake') { box('#fdf6e3'); this.place('bell', x, y, { high: size * 1.7, mid: true, turn: Math.sin(this.time * 0.3) * 0.3 }); return; }
      if (what === 'drain') { box('#2a86a8'); g.beginPath(); g.moveTo(x, y - size * 0.7); g.quadraticCurveTo(x + size * 0.8, y + size * 0.3, x, y + size * 0.6); g.quadraticCurveTo(x - size * 0.8, y + size * 0.3, x, y - size * 0.7); g.fillStyle = '#d8fbff'; g.fill(); return; }
      box({ tubesign: '#8fd0e0', ember: '#fdf6e3', envelope: '#ffd23f', nut: '#8fd0e0' }[what] || '#fdf6e3');
      this.place(what, x, y, { high: size * 1.35, mid: true });
    },
  });

  // ── The same for the page ────────────────────────────────────────────────

  const teeth = () => { let d = ''; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; const r = i % 4 < 2 ? 10.6 : 7.8; d += `${i ? 'L' : 'M'}${(12 + Math.cos(a) * r).toFixed(1)} ${(12 + Math.sin(a) * r).toFixed(1)}`; } return `${d}ZM15.4 12a3.4 3.4 0 1 0-6.8 0 3.4 3.4 0 0 0 6.8 0Z`; };
  // Filled shapes in a box of 24 by 24.
  const GLYPHS = {
    play: 'M6 3l15 9-15 9z', skip: 'M3 4l8 8-8 8zM12 4l8 8-8 8z',
    star: 'M12 1l2.9 8.1L23 12l-8.1 2.9L12 23l-2.9-8.1L1 12l8.1-2.9z',
    pad: 'M7 6h10a6 6 0 0 1 6 6v3a4 4 0 0 1-7.2 2.4L15 16H9l-.8 1.4A4 4 0 0 1 1 15v-3a6 6 0 0 1 6-6zM6.2 9v1.7H4.5v1.8h1.7v1.7H8v-1.7h1.7v-1.8H8V9zM16.6 9.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM18.8 12.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z',
    gear: teeth(),
    tool: 'M22 6.6a6 6 0 0 1-8.2 5.6L6.6 20.6a2.6 2.6 0 0 1-3.8-3.7l8.6-7.3A6 6 0 0 1 18.3 2L15 5.4l.6 3 3 .6L22 5.7z',
    map: 'M2 5l6-2.4V19L2 21.4zM9.4 2.6L15 5v16.4L9.4 19zM16.4 5L22 2.6V19l-5.6 2.4z',
    page: 'M5 1h9.5L20 6.500V23H5zM8 9v1.8h9V9zM8 13v1.800h9V13zM8 17v1.800h6V17z',
    letter: 'M1 4h22L12 13zM1 6.800l11 9 11-9V20H1z',
    book: 'M2 4h7.200a3 3 0 0 1 2 1v16a3 3 0 0 0-2-1H2zM22 4h-7.200a3 3 0 0 0-2 1v16a3 3 0 0 1 2-1H22z',
    whistle: 'M2 8h13l7-3v5l-6.300 2.200A6.500 6.500 0 1 1 4.600 12H2zM9.500 12.200a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    door: 'M3 2h11v5h-2.500V4.500h-6v15h6V17H14v5H3zM16 6.500l6.500 5.500-6.500 5.500V14H9v-4h7z',
    back: 'M10 3v5h5.500a6.500 6.500 0 0 1 0 13H7v-3.600h8.500a2.900 2.900 0 0 0 0-5.800H10v5L1.500 9.800z',
    check: 'M2 12.500L5 9.500l4.600 4.600L19 3.800l3 2.800L9.700 20z',
    sound: 'M2 8.500h4.500L13 3v18l-6.500-5.500H2zM15.500 8a5.500 5.500 0 0 1 0 8zM18 4.500a10 10 0 0 1 0 15l-1.200-1.700a7.800 7.800 0 0 0 0-11.600z',
    mute: 'M2 8.500h4.500L13 3v18l-6.500-5.500H2zM16 8.300l2.300 2.300 2.300-2.300 1.500 1.500-2.300 2.300 2.300 2.300-1.500 1.500-2.300-2.300-2.300 2.300-1.500-1.500 2.300-2.300-2.300-2.300z',
    music: 'M8 3l13-2v15.500a3.500 3.500 0 1 1-2.500-3.300V6.700L10.500 8v11a3.500 3.500 0 1 1-2.500-3.300z',
    full: 'M2 2h8v3H5v5H2zM14 2h8v8h-3V5h-5zM2 14h3v5h5v3H2zM19 14h3v8h-8v-3h5z',
    pause: 'M5 3h5v18H5zM14 3h5v18h-5z',
    sun: 'M12 6.800a5.200 5.200 0 1 0 0 10.400 5.200 5.200 0 0 0 0-10.400zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.900 3.500l2.800 2.800-1.400 1.400-2.800-2.800zM17.700 16.300l2.800 2.800-1.400 1.400-2.800-2.800zM19.100 3.500l1.400 1.400-2.800 2.800-1.400-1.400zM6.300 16.300l1.400 1.400-2.800 2.800-1.400-1.400z',
    shake: 'M8 5h8v14H8zM3 8h2v8H3zM19 8h2v8h-2zM0 10h1.600v4H0zM22.400 10H24v4h-1.600z',
    clock: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM10.800 6.500h2.200v5l3.500 2.600-1.300 1.800-4.400-3.300z',
    jump: 'M12 2l8 9h-4.600v7H8.600v-7H4zM5 20h14v2.500H5z',
    swipe: 'M4 2c10 1 17 8 17 19-3-7-8-11-15-12 3-1 5-1 7 0-2-3-5-5-9-7z',
    dash: 'M11 4l9 8-9 8v-5H7V9h4zM1 7h5v2H1zM0 11h5v2H0zM1 15h5v2H1z',
    spark: 'M13.500 1L4 13.500h6.500L9 23 20 9.500h-7z',
    bulb: 'M12 1a7.500 7.500 0 0 0-4.300 13.600c.8.700 1.300 1.500 1.300 2.400h6c0-.9.500-1.700 1.300-2.400A7.500 7.500 0 0 0 12 1zM9 18.500h6V20H9zM10 21.300h4V23h-4z',
  };
  GLYPHS.claws = 'M6.500 2C5 8 4 14 1.500 21 6 16 9 9 9.500 2zM13 2c-1 7-2 13-4.500 20C13 17 16 9 16.500 2zM20 3c-.500 6-2 12-4.500 18C20 16 22.500 10 23 3z';
  GLYPHS.twice = 'M12 0l8 8h-4.500v3h-7V8H4zM12 11l8 8h-4.500v4h-7v-4H4z';
  K.glyphPath = (name) => new Path2D(GLYPHS[name]);
  K.glyph = (name) => {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('glyph');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', GLYPHS[name]);
    path.setAttribute('fill-rule', 'evenodd');
    svg.append(path);
    return svg;
  };
  // A symbol, and the words beside it.
  K.label = (el, glyph, text) => { const w = document.createElement('span'); w.textContent = text; el.replaceChildren(K.glyph(glyph), w); };
  K.dress = (root = document) => { for (const el of root.querySelectorAll('[data-glyph]')) if (!el.querySelector('.glyph')) { const w = document.createElement('span'); w.append(...[...el.childNodes].filter((n) => n.nodeType === 3)); el.prepend(K.glyph(el.dataset.glyph), w); } };
}

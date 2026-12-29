// Draws the ship itself: walls, ledges, spikes and what grows on them. Each room is painted once
// onto a canvas of its own and then only copied.
'use strict';

K.INK = '#0a0c15';

// A repeatable random number from 0 to 1 for a place, so decorations stay put.
K.hash = (x, y, n = 0) => {
  let h = (x * 374761393 + y * 668265263 + n * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const T = 16;

// Closed outlines around every tile `inside` answers true for. Corners come in tile units.
function outlines(inside, c0, r0, c1, r1) {
  const next = new Map();
  const add = (x0, y0, x1, y1) => {
    const k = `${x0},${y0}`;
    if (!next.has(k)) next.set(k, []);
    next.get(k).push([x1, y1]);
  };
  const has = (c, r) => c >= c0 && r >= r0 && c < c1 && r < r1 && inside(c, r);
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      if (!has(c, r)) continue;
      if (!has(c, r - 1)) add(c, r, c + 1, r);
      if (!has(c + 1, r)) add(c + 1, r, c + 1, r + 1);
      if (!has(c, r + 1)) add(c + 1, r + 1, c, r + 1);
      if (!has(c - 1, r)) add(c, r + 1, c, r);
    }
  }
  const loops = [];
  for (const [start, outs] of next) {
    while (outs.length) {
      const loop = [start.split(',').map(Number)];
      let to = outs.pop();
      while (`${to[0]},${to[1]}` !== start) {
        const from = loop[loop.length - 1];
        loop.push(to);
        const choices = next.get(`${to[0]},${to[1]}`);
        // Where two walls touch at a corner, turn right so that they stay two shapes.
        const dx = to[0] - from[0];
        const dy = to[1] - from[1];
        let pick = choices.findIndex(([x, y]) => x - to[0] === -dy && y - to[1] === dx);
        if (pick < 0) pick = 0;
        to = choices.splice(pick, 1)[0];
      }
      const n = loop.length;
      loops.push(loop.filter((p, i) => {
        const a = loop[(i + n - 1) % n];
        const b = loop[(i + 1) % n];
        return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]);
      }));
    }
  }
  return loops;
}

// A path through the outlines with rounded, very slightly uneven edges, as if inked by hand.
function inkPath(loops, round) {
  const path = new Path2D();
  for (const loop of loops) {
    const pts = [];
    loop.forEach(([x0, y0], i) => {
      const [x1, y1] = loop[(i + 1) % loop.length];
      const long = Math.hypot(x1 - x0, y1 - y0);
      pts.push([x0 * T, y0 * T, round]);
      for (let k = 1; k * 1.5 < long; k++) {
        const t = (k * 1.5) / long;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const j = (K.hash(x * 9, y * 9) - 0.5) * 0.9;
        pts.push([x * T + (y1 !== y0 ? j : 0), y * T + (x1 !== x0 ? j : 0), 6]);
      }
    });
    const n = pts.length;
    path.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const [x, y, r] = pts[i];
      const b = pts[(i + 1) % n];
      path.arcTo(x, y, (x + b[0]) / 2, (y + b[1]) / 2, r);
    }
    path.closePath();
  }
  return path;
}

// Runs of neighbouring tiles in a row for which `test` answers true: [first column, row, length].
function runs(test, c0, r0, c1, r1) {
  const out = [];
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      if (!test(c, r)) continue;
      let n = 1;
      while (c + n < c1 && test(c + n, r)) n++;
      out.push([c, r, n]);
      c += n;
    }
  }
  return out;
}

const LOOK = {
  crash: { dark: 0.3, cap: '#6f97a0', capDark: '#3f5f6a', spike: '#c3cdd2', spikeDark: '#6d7a83', ledge: '#6e7f88', ledgeDark: '#3b4a54' },
  green: { dark: 0.24, cap: '#9cc04e', capDark: '#55782f', spike: '#d9688a', spikeDark: '#7a2f4c', ledge: '#8a6a45', ledgeDark: '#4d3725' },
  coolant: { dark: 0.12, cap: '#58c9c6', capDark: '#237079', spike: '#b7fff2', spikeDark: '#3f9d9c', ledge: '#4a7f8c', ledgeDark: '#234650' },
  cryo: { dark: 0.36, cap: '#f1faff', capDark: '#9cc2da', spike: '#e6f7ff', spikeDark: '#7ea8c4', ledge: '#8ea9ba', ledgeDark: '#4a6172' },
  archive: { dark: 0.3, cap: '#c98a4b', capDark: '#7b4426', spike: '#f0d9a6', spikeDark: '#9a7340', ledge: '#8b4a35', ledgeDark: '#4e251c' },
  boilers: { dark: 0.16, cap: '#d08a56', capDark: '#7a4328', spike: '#ffb27a', spikeDark: '#a04a22', ledge: '#7d5a48', ledgeDark: '#432c22' },
  outside: { dark: 0.1, cap: '#a9b8dc', capDark: '#55638c', spike: '#dfe8ff', spikeDark: '#7785b0', ledge: '#6a7698', ledgeDark: '#343c58' },
  bridge: { dark: 0.12, cap: '#cfae62', capDark: '#7b6233', spike: '#e8dcb8', spikeDark: '#8d7a4e', ledge: '#6d6a55', ledgeDark: '#38382f' },
};
K.LOOK = LOOK;

// All at once, or a little at a time with K.roomPainter, so that the next room is ready in advance.
K.paintRoom = (...from) => {
  const work = K.roomPainter(...from);
  for (;;) { const r = work.next(); if (r.done) return r.value; }
};

K.roomPainter = function* (engine, art, index, scale) {
  const rect = K.RECTS[index];
  const style = K.ROOMS[index].wall;
  const look = LOOK[style];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(rect.w * scale);
  canvas.height = Math.round(rect.h * scale);
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  g.translate(-rect.x, -rect.y);
  g.lineJoin = g.lineCap = 'round';
  const c0 = rect.x / T;
  const r0 = rect.y / T;
  const c1 = c0 + rect.w / T;
  const r1 = r0 + rect.h / T;
  const tile = (c, r) => engine.tile(c, r);
  const { HULL, SLICK, LEDGE, SPIKES } = K.TILE;
  const solid = (c, r) => tile(c, r) === HULL || tile(c, r) === SLICK;

  // Spikes first, so that walls overlap their feet.
  for (const [c, r, n] of runs((x, y) => tile(x, y) === SPIKES, c0, r0, c1, r1)) { paintSpikes(g, look, style, c, r, n); yield; }

  // Walls.
  const all = inkPath(outlines(solid, c0 - 2, r0 - 2, c1 + 2, r1 + 2), 3.5);
  yield;
  g.save();
  g.clip(all);
  const wall = art.images[`wall-${style}`];
  const pattern = g.createPattern(wall, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(168 / wall.width));
  g.fillStyle = pattern;
  g.fillRect(rect.x, rect.y, rect.w, rect.h);
  g.fillStyle = `rgba(8,10,22,${look.dark})`;
  g.fillRect(rect.x, rect.y, rect.w, rect.h);
  yield;
  yield* paintDepth(g, solid, c0, r0, c1, r1);
  yield;

  // Slick hull is smooth and shiny, to tell it from walls that can be climbed.
  const slick = outlines((c, r) => tile(c, r) === SLICK, c0 - 2, r0 - 2, c1 + 2, r1 + 2);
  if (slick.length) paintSlick(g, inkPath(slick, 2), rect);

  // Light along the edges.
  g.strokeStyle = K.ROOMS[index].edge;
  g.globalAlpha = 0.16;
  g.lineWidth = 11;
  g.stroke(all);
  g.globalAlpha = 0.6;
  g.lineWidth = 5;
  g.stroke(all);
  g.restore();
  g.globalAlpha = 1;
  yield;

  const tops = runs((c, r) => solid(c, r) && !solid(c, r - 1) && tile(c, r - 1) !== SPIKES, c0, r0, c1, r1);
  const unders = runs((c, r) => solid(c, r) && !solid(c, r + 1), c0, r0, c1, r1 - 1);
  for (const [c, r, n] of unders) { paintUnder(g, look, style, c, r, n); yield; }
  g.strokeStyle = K.INK;
  g.lineWidth = 2.4;
  g.stroke(all);
  for (const [c, r, n] of tops) { paintTop(g, look, style, c, r, n, tile(c, r) === SLICK, c > c0 && !solid(c - 1, r), c + n < c1 && !solid(c + n, r)); yield; }
  for (const [c, r, n] of runs((x, y) => tile(x, y) === LEDGE, c0, r0, c1, r1)) { paintLedge(g, look, style, c, r, n); yield; }
  return { canvas, scale, rect };
};

// Walls sink into darkness away from the open air.
function* paintDepth(g, solid, c0, r0, c1, r1) {
  const w = c1 - c0 + 2;
  const h = r1 - r0 + 2;
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const s = small.getContext('2d');
  for (let y = 0; y < h; y++) {
    if (y % 6 === 5) yield;
    for (let x = 0; x < w; x++) {
      let near = 9;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (!solid(c0 - 1 + x + dx, r0 - 1 + y + dy)) near = Math.min(near, Math.hypot(dx, dy));
        }
      }
      s.fillStyle = `rgba(7,9,20,${Math.min(0.8, Math.max(0, (near - 1) * 0.27))})`;
      s.fillRect(x, y, 1, 1);
    }
  }
  g.imageSmoothingEnabled = true;
  g.drawImage(small, (c0 - 1) * T, (r0 - 1) * T, w * T, h * T);
}

function paintSlick(g, path, rect) {
  g.save();
  g.clip(path);
  const shade = g.createLinearGradient(rect.x, rect.y, rect.x + rect.w * 0.4, rect.y + rect.h);
  shade.addColorStop(0, '#2b4258');
  shade.addColorStop(1, '#1d2f45');
  g.fillStyle = shade;
  g.globalAlpha = 0.86;
  g.fillRect(rect.x, rect.y, rect.w, rect.h);
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(170,215,240,.17)';
  for (let x = rect.x - rect.h; x < rect.x + rect.w; x += 44) {
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(x, rect.y + rect.h);
    g.lineTo(x + rect.h, rect.y);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 10, rect.y + rect.h);
    g.lineTo(x + 10 + rect.h, rect.y);
    g.stroke();
  }
  g.restore();
}

function paintTop(g, look, style, c, r, n, slick, openLeft, openRight) {
  const x0 = c * T - (openLeft ? 1 : 0);
  const x1 = (c + n) * T + (openRight ? 1 : 0);
  const y = r * T;
  g.fillStyle = slick ? '#8fc4de' : look.cap;
  g.strokeStyle = K.INK;
  g.lineWidth = 1.2;
  const deep = style === 'cryo' || style === 'green' ? 3.4 : 2.4;
  g.beginPath();
  g.moveTo(x0, y - 1.2);
  g.lineTo(x1, y - 1.2);
  g.lineTo(x1, y + deep * 0.7);
  for (let x = x1; x > x0; x -= 8) {
    const drop = style === 'cryo' || style === 'green' ? deep + K.hash(x, y) * 3.4 : deep;
    g.quadraticCurveTo(x - 4, y + drop + (style === 'cryo' ? 1 : 0), Math.max(x - 8, x0), y + deep * 0.7);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillRect(x0 + 1, y - 0.6, x1 - x0 - 2, 0.9);
  if (slick) return;
  if (style === 'green') {
    // Grass and the odd flower.
    for (let x = x0 + 2; x < x1 - 1; x += 3.4) {
      const k = K.hash(x * 3, y);
      if (k < 0.35) continue;
      const tall = 2 + k * 5;
      const lean = (K.hash(x, y, 2) - 0.5) * 5;
      g.fillStyle = k > 0.7 ? look.cap : look.capDark;
      g.strokeStyle = K.INK;
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(x - 1.1, y);
      g.quadraticCurveTo(x + lean * 0.2, y - tall * 0.6, x + lean, y - tall);
      g.quadraticCurveTo(x + lean * 0.5 + 0.8, y - tall * 0.5, x + 1.1, y);
      g.fill();
      g.stroke();
      if (k > 0.94) {
        g.fillStyle = '#ff9fb8';
        g.beginPath();
        g.arc(x + lean, y - tall - 0.8, 1.7, 0, 7);
        g.fill();
        g.stroke();
      }
    }
  } else if (style === 'cryo') {
    for (let x = x0 + 6; x < x1 - 5; x += 13) {
      const k = K.hash(x, y, 5);
      if (k < 0.45) continue;
      g.fillStyle = look.cap;
      g.beginPath();
      g.ellipse(x, y - 0.6, 3 + k * 4, 1 + k * 1.8, 0, Math.PI, 0);
      g.fill();
      g.strokeStyle = K.INK;
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(x, y - 0.6, 3 + k * 4, 1 + k * 1.8, 0, Math.PI, 0);
      g.stroke();
    }
  } else {
    g.fillStyle = look.capDark;
    for (let x = x0 + 5; x < x1 - 3; x += 10) {
      g.beginPath();
      g.arc(x, y + 1, 0.8, 0, 7);
      g.fill();
    }
  }
}

function paintUnder(g, look, style, c, r, n) {
  const y = (r + 1) * T;
  g.strokeStyle = K.INK;
  for (let x = c * T + 3; x < (c + n) * T - 2; x += 5) {
    const k = K.hash(x, y, 7);
    if (style === 'cryo' && k > 0.5) {
      const long = 3 + k * 11 * K.hash(x, y, 8);
      g.fillStyle = k > 0.75 ? '#e4f6ff' : '#a9d0e6';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(x - 1.9, y - 1);
      g.lineTo(x, y + long);
      g.lineTo(x + 1.9, y - 1);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (style === 'green' && k > 0.7) {
      const long = 5 + K.hash(x, y, 8) * 24;
      const sway = (K.hash(x, y, 9) - 0.5) * 9;
      g.lineWidth = 2.1;
      g.strokeStyle = K.INK;
      const vine = new Path2D();
      vine.moveTo(x, y - 1);
      vine.quadraticCurveTo(x + sway, y + long * 0.5, x + sway * 0.4, y + long);
      g.stroke(vine);
      g.lineWidth = 1;
      g.strokeStyle = '#5d7d38';
      g.stroke(vine);
      g.fillStyle = '#86ab48';
      for (let t = 0.3; t < 1; t += 0.28) {
        g.beginPath();
        g.ellipse(x + sway * t * (1.6 - t), y + long * t, 2, 1, sway + t * 9, 0, 7);
        g.fill();
      }
      g.strokeStyle = K.INK;
    } else if ((style === 'crash' || style === 'bridge' || style === 'boilers') && k > 0.93) {
      const long = 6 + K.hash(x, y, 8) * 20;
      const cable = new Path2D();
      cable.moveTo(x, y - 1);
      cable.bezierCurveTo(x + 1, y + long * 0.7, x + 7, y + long * 1.3, x + 9, y + long * 0.7);
      g.lineWidth = 2;
      g.strokeStyle = K.INK;
      g.stroke(cable);
      g.lineWidth = 0.8;
      g.strokeStyle = look.capDark;
      g.stroke(cable);
      g.strokeStyle = K.INK;
    }
  }
}

function paintLedge(g, look, style, c, r, n) {
  const x = c * T;
  const y = r * T;
  const wide = n * T;
  g.strokeStyle = K.INK;
  g.fillStyle = look.ledgeDark;
  g.lineWidth = 1.2;
  for (const [bx, dir] of [[x + 5, 1], [x + wide - 5, -1]]) {
    g.beginPath();
    g.moveTo(bx - 3 * dir, y + 4);
    g.lineTo(bx + 7 * dir, y + 4);
    g.lineTo(bx, y + 10);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.roundRect(x - 1, y - 1, wide + 2, 6.5, 2);
  g.fillStyle = look.ledge;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = look.ledgeDark;
  g.fillRect(x - 1, y + 3, wide + 2, 4);
  g.fillStyle = look.cap;
  g.fillRect(x - 1, y - 1, wide + 2, 1.9);
  g.strokeStyle = 'rgba(8,10,20,.55)';
  g.lineWidth = 0.8;
  for (let i = x + 5; i < x + wide; i += 6) {
    g.beginPath();
    g.moveTo(i, y + 1);
    g.lineTo(i - 1.5, y + 6);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = K.INK;
  g.lineWidth = 1.7;
  g.beginPath();
  g.roundRect(x - 1, y - 1, wide + 2, 6.5, 2);
  g.stroke();
}

function paintSpikes(g, look, style, c, r, n) {
  const base = (r + 1) * T + 2;
  const glow = g.createLinearGradient(0, r * T - 4, 0, base);
  glow.addColorStop(0, 'rgba(255,90,110,0)');
  glow.addColorStop(1, 'rgba(255,90,110,.34)');
  g.fillStyle = glow;
  g.fillRect(c * T, r * T - 4, n * T, T + 6);
  g.strokeStyle = K.INK;
  g.lineWidth = 1.1;
  for (const back of [true, false]) {
    for (let i = 0; i < n * 3; i++) {
      const x = c * T + (i + (back ? 0.05 : 0.5)) * (T / 3);
      const k = K.hash(i + c * 3, r, back ? 3 : 4);
      const tall = (back ? 10 : 8) + k * 6;
      const lean = (K.hash(i, c, 6) - 0.5) * 5;
      const wide = style === 'coolant' || style === 'cryo' ? 3.1 : 2.6;
      g.fillStyle = back ? look.spikeDark : look.spike;
      g.beginPath();
      g.moveTo(x - wide, base);
      g.lineTo(x + lean, base - tall);
      g.lineTo(x + wide, base);
      g.closePath();
      g.fill();
      g.stroke();
      if (!back) {
        g.fillStyle = look.spikeDark;
        g.beginPath();
        g.moveTo(x + 0.4, base);
        g.lineTo(x + lean, base - tall + 1.5);
        g.lineTo(x + wide - 0.4, base);
        g.closePath();
        g.fill();
      }
    }
  }
}

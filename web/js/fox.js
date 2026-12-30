// Kipinä's tail and scarf, which are simulated and drawn here, and the drawing of atlas pictures.
'use strict';

K.turn = (from, to, by) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d * by;
};

// A chain of short pieces that swings behind whatever it hangs from.
K.Chain = class {
  constructor(rest, piece, floaty, limp) {
    this.rest = rest;      // the angle of each piece when facing right and standing still
    this.piece = piece;
    this.floaty = floaty;  // the speed at which it streams straight out behind
    this.limp = limp;      // how slowly it follows
    this.angles = [...rest];
    this.before = [...rest];
    this.time = 0;
  }

  step(vx, vy, face, wag = 1) {
    this.time++;
    const speed = Math.hypot(vx, vy);
    const trail = Math.atan2(-vy, -vx);
    const n = this.rest.length;
    this.before = [...this.angles];
    for (let i = 0; i < n; i++) {
      let goal = face > 0 ? this.rest[i] : Math.PI - this.rest[i];
      goal += Math.sin(this.time * 0.055 - i * 0.55) * 0.13 * wag + Math.sin(this.time * 0.31 - i * 0.9) * Math.min(speed, 4) * 0.05;
      const pull = Math.min(speed / this.floaty, 0.86) * (0.45 + (0.55 * i) / n);
      goal = K.turn(goal, trail, pull);
      this.angles[i] = K.turn(this.angles[i], goal, 0.3 - this.limp * i);
    }
  }

  points(x, y, blend) {
    const out = [[x, y]];
    this.angles.forEach((a, i) => {
      const t = K.turn(this.before[i], a, blend);
      x += Math.cos(t) * this.piece;
      y += Math.sin(t) * this.piece;
      out.push([x, y, t]);
    });
    out[0][2] = out[1][2];
    return out;
  }
};

{
  const P = Math.PI;
  K.newTail = () => new K.Chain([P - 0.3, P - 0.02, P + 0.42, P + 0.9, P + 1.3, P + 1.5, P + 1.35], 2.75, 6.5, 0.026);
  K.newScarf = () => new K.Chain([P - 0.5, P - 0.7, P - 0.85, P - 0.9], 1.7, 2.6, 0.03);

  // A smooth closed shape around a chain, `widths` being half its thickness at each point.
  const around = (pts, widths) => {
    const left = [];
    const right = [];
    pts.forEach(([x, y, a], i) => {
      const w = widths[i];
      left.push([x + Math.sin(a) * w, y - Math.cos(a) * w]);
      right.unshift([x - Math.sin(a) * w, y + Math.cos(a) * w]);
    });
    const all = [...left, ...right];
    const path = new Path2D();
    const n = all.length;
    path.moveTo((all[n - 1][0] + all[0][0]) / 2, (all[n - 1][1] + all[0][1]) / 2);
    all.forEach(([x, y], i) => {
      const b = all[(i + 1) % n];
      path.quadraticCurveTo(x, y, (x + b[0]) / 2, (y + b[1]) / 2);
    });
    path.closePath();
    return path;
  };

  // A smooth curve through a chain, as `n` + 1 evenly spread points.
  const smooth = (pts, n) => {
    const at = (i) => pts[Math.min(Math.max(i, 0), pts.length - 1)];
    const out = [];
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * (pts.length - 1);
      const i = Math.min(Math.floor(t), pts.length - 2);
      const u = t - i;
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u * u + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * u ** 3)));
    }
    return out;
  };

  // The tail is one straight drawing, cut into thin slices that follow the chain. Its belly stays
  // underneath. `spark` from 0 to 1 is how brightly the tip burns. Answers where the tip is.
  K.drawTail = (g, image, chain, x, y, face, blend, spark, color = '255,205,80') => {
    const N = 28;
    const pts = smooth(chain.points(x, y, blend), N);
    const cut = image.width / N;
    const k = (chain.piece * chain.rest.length) / image.width;
    for (let i = 0; i < N; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      g.save();
      g.translate(ax, ay);
      g.rotate(Math.atan2(by - ay, bx - ax));
      const from = Math.max(0, i * cut - cut * 0.35);
      const wide = Math.min(cut * 1.7, image.width - from);
      const stretch = Math.hypot(bx - ax, by - ay) / cut;
      g.scale(stretch, face > 0 ? -k : k);
      g.drawImage(image, from, 0, wide, image.height, from - i * cut, -image.height * 0.5, wide, image.height);
      g.restore();
    }
    const tip = pts[N - 3];
    const warm = g.createRadialGradient(...tip, 0, ...tip, 4.6);
    warm.addColorStop(0, `rgba(${color},${0.3 + 0.5 * spark})`);
    warm.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = warm;
    g.fillRect(tip[0] - 5, tip[1] - 5, 10, 10);
    return tip;
  };

  K.drawScarf = (g, chain, x, y, blend, [color, shadow]) => {
    for (const [dy, widths] of [[0.5, [0.5, 0.7, 0.8, 0.8, 0.5]], [-0.1, [0.6, 0.8, 1, 1, 0.6]]]) {
      const path = around(chain.points(x, y + dy, blend), widths);
      g.strokeStyle = K.INK;
      g.lineWidth = 0.9;
      g.stroke(path);
      g.fillStyle = dy > 0 ? shadow : color;
      g.fill(path);
    }
  };
}

// Kipinä whole, with tail and scarf, somewhere outside the game: on a card or a page.
K.portrait = (g, images, name, x, y, scale, turn = 0) => {
  const [, , w, h, ox, oy] = K.ATLAS[name];
  const [, , nx, ny, tx, ty] = K.HERO[name];
  const [mx, my] = [ox + w / 2, oy + h / 2];
  const k = K.HERO_SCALE;
  const [tail, scarf] = [K.newTail(), K.newScarf()];
  for (let i = 0; i < 40; i++) { tail.step(0.6, 0, 1); scarf.step(0.6, 0, 1); }
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(scale / k, scale / k);
  K.drawTail(g, images.tail, tail, (tx - mx) * k, (ty - my) * k, 1, 1, 1);
  K.drawScarf(g, scarf, (nx - mx) * k - 1.6, (ny - my) * k + 0.3, 1, K.SCARVES[0]);
  K.sprite(g, images.sprites, name, 0, 0, k, 1, mx, my);
  g.beginPath();
  g.ellipse((nx - mx) * k, (ny - my) * k, 2.6, 1.2, 0.12, 0, 7);
  g.fillStyle = K.SCARVES[0][0];
  g.fill();
  g.restore();
};

// Draw one picture from the atlas with its point (ax, ay) at (x, y).
// The pictures again in one plain colour, each cut out when it is first needed. One big sheet of them would
// be easier, but some computers send a canvas of that size to the graphics chip anew for every single use.
K.Tint = class {
  constructor(sheet, color) { this.sheet = sheet; this.color = color; this.cuts = new Map(); }
  where(name) { return K.ATLAS[name]; }
  cut(name) {
    let c = this.cuts.get(name);
    if (!c) {
      const [x, y, w, h] = this.where(name);
      c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.drawImage(this.sheet, x, y, w, h, 0, 0, w, h);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = this.color;
      g.fillRect(0, 0, w, h);
      this.cuts.set(name, c);
    }
    return c;
  }
};

// Only what shines in a drawing, from art/glow.webp: in its own colours, or in one.
K.Shine = class extends K.Tint {
  constructor(sheet, spots, color) { super(sheet, color); this.spots = spots; }
  where(name) { return this.spots[name]; }
};

K.sprite = (g, image, name, x, y, scale, face, ax, ay, o = {}) => {
  let [sx, sy, w, h, ox, oy] = K.ATLAS[name];
  if (image instanceof K.Shine) {
    const p = image.where(name);
    if (!p) return;
    [sx, sy, w, h] = p;
    ox += p[4];
    oy += p[5];
    if (!image.color) image = image.sheet;
  }
  if (image instanceof K.Tint) { image = image.cut(name); sx = sy = 0; }
  g.save();
  g.translate(x, y);
  if (o.turn) g.rotate(o.turn * face);
  g.scale(scale * face * (o.wide || 1), scale * (o.tall || 1));
  if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
  g.drawImage(image, sx, sy, w, h, ox - ax, oy - ay, w, h);
  g.restore();
};

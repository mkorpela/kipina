// The tube post as a map of the whole ship: every station is a picture on it. Lean towards one and the tube
// lights up from here to there; press and off you go. Nothing on it has to be read.
'use strict';

{
  const roomOf = (m) => K.RECTS.findIndex((r) => m.col * 16 >= r.x && m.col * 16 < r.x + r.w && m.row * 16 >= r.y && m.row * 16 < r.y + r.h);
  const spot = (m) => [m.col * 16 + 8, m.row * 16 + 16];
  const DECK = 272;

  // Along the decks, as the pipes go: up or down to the edge of the deck, across, and in again.
  const pipe = (a, b) => {
    const [[x0, y0], [x1, y1]] = [spot(a), spot(b)];
    const top = (y) => Math.floor((y - 1) / DECK) * DECK;
    const y = Math.abs(top(y0) - top(y1)) < 1 ? top(y0) : y0 > y1 ? top(y0) : top(y1);
    return [[x0, y0 - 40], [x0, y], [x1, y], [x1, y1 - 40]];
  };

  Object.assign(K.Painter.prototype, {
    drawTravel(canvas, s, { posts, pick, sent }) {
      const g = canvas.getContext('2d');
      const { width: w, height: h } = canvas;
      if (!this.travelBase || this.travelBase.width !== w || this.travelBase.height !== h || this.travelBase.of !== s.frames) {
        const c = this.travelBase = Object.assign(document.createElement('canvas'), { width: w, height: h });
        c.of = s.frames;
        this.drawMap(c, s, true);
        const q = c.getContext('2d');
        q.setTransform(1, 0, 0, 1, 0, 0);
        q.fillStyle = 'rgba(6,10,24,.42)';
        q.fillRect(0, 0, w, h);
      }
      const [k, left, top] = this.mapFit;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.drawImage(this.travelBase, 0, 0);
      g.setTransform(k, 0, 0, k, left, top);
      g.lineJoin = g.lineCap = 'round';
      const t = this.travelTime = (this.travelTime || 0) + 1;
      const { stations } = this.engine;
      const here = stations[s.pod];
      const { sprites } = this.art.images;
      const high = Math.min(330, Math.max(190, (66 * (window.devicePixelRatio || 1)) / k));
      const put = (name, x, y, size, o = {}) => { const a = K.ATLAS[name]; K.sprite(g, o.dark ? (this.dim ||= new K.Tint(sprites, '#4c5a70')) : sprites, name, x, y, size / a[3], 1, a[4] + a[2] / 2, a[5] + a[3], o); };
      const line = (pts, color, wide) => { g.beginPath(); pts.forEach((p) => g.lineTo(...p)); g.strokeStyle = color; g.lineWidth = wide; g.stroke(); };
      // All the pipes, thin. The chosen one full of light, with a capsule on its way.
      for (const i of posts) { const p = pipe(here, stations[i]); line(p, 'rgba(8,12,22,.9)', 26); line(p, 'rgba(150,196,214,.5)', 12); }
      if (pick !== null && pick !== undefined) {
        const p = pipe(here, stations[pick]);
        line(p, K.INK, 40);
        line(p, '#ffd257', 24);
        line(p, '#fff6d0', 9);
        const long = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
        const all = long.reduce((a, b) => a + b, 0);
        for (const o of sent ? [0] : [0, 0.5]) {
          let d = all * ((t * (sent ? 0.05 : 0.011) + o) % 1);
          for (let i = 0; i < long.length; i++) {
            if (d > long[i]) { d -= long[i]; continue; }
            const v = long[i] ? d / long[i] : 0;
            const a = K.ATLAS.capsule;
            const turn = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]);
            K.sprite(g, sprites, 'capsule', p[i][0] + (p[i + 1][0] - p[i][0]) * v, p[i][1] + (p[i + 1][1] - p[i][1]) * v, 80 / a[3], 1, ...K.mid('capsule'), { turn });
            break;
          }
        }
      }
      // The stations. Those that have not unfolded yet are only shadows.
      const at = this.travelSpots = [];
      stations.forEach((m, i) => {
        if (!(s.seen & (1 << roomOf(m))) && !posts.includes(i) && i !== s.pod) return;
        const [x, y] = spot(m);
        const can = posts.includes(i);
        const mine = i === s.pod;
        const chosen = i === pick;
        const size = high * (chosen ? 1.28 + 0.03 * Math.sin(t * 0.12) : can || mine ? 1 : 0.62);
        if (can || mine) {
          const glow = g.createRadialGradient(x, y - size / 2, 10, x, y - size / 2, size * (chosen ? 1.15 : 0.8));
          glow.addColorStop(0, `rgba(255,214,120,${chosen ? 0.95 : 0.55})`);
          glow.addColorStop(1, 'rgba(255,190,90,0)');
          g.fillStyle = glow;
          g.fillRect(x - size * 1.2, y - size * 1.7, size * 2.4, size * 2.4);
          put('stop1', x, y + 20, size);
          at.push({ i, x, y: y - size / 2, can });
        } else put('station0', x, y + 20, size, { dark: true, alpha: 0.8 });
        if (chosen) { g.beginPath(); g.arc(x, y - size * 0.45, size * 0.74, 0, 7); for (const [c, wide] of [[K.INK, 34], ['#ffffff', 18]]) { g.strokeStyle = c; g.lineWidth = wide; g.stroke(); } }
      });
      // Where the nose points, for whoever has one.
      if (this.mapGoal && !sent) {
        g.beginPath();
        g.arc(this.mapGoal[0] * 16 + 8, this.mapGoal[1] * 16 + 4, 62 + Math.sin(t * 0.09) * 12, 0, 7);
        for (const [c, wide] of [[K.INK, 26], ['#ff5a3c', 14]]) { g.strokeStyle = c; g.lineWidth = wide; g.stroke(); }
      }
      // You are here.
      if (!sent) {
        const [x, y] = spot(here);
        const [ax, ay] = K.HERO.idle1;
        K.sprite(g, sprites, 'idle1', x + high * 0.42, y + 18, (high * 0.62) / K.ATLAS.idle1[3], 1, ax, ay);
      }
    },
  });

  K.Travel = {
    // Lean on the stick, or press an arrow: the next station that way.
    lean(word) {
      const it = this.travel;
      const { stations } = this.engine;
      const [x, y] = spot(stations[it.pick ?? this.now.pod]);
      const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[word];
      let best = null;
      let cost = Infinity;
      for (const i of it.posts) {
        if (i === it.pick) continue;
        const [sx, sy] = spot(stations[i]);
        const along = (sx - x) * dx + (sy - y) * dy;
        const aside = Math.abs((sx - x) * dy) + Math.abs((sy - y) * dx);
        if (along < 20) continue;
        const c = along + aside * 1.8;
        if (c < cost) { cost = c; best = i; }
      }
      if (best !== null) this.choose(best);
    },

    choose(i) {
      if (this.travel.pick === i) return;
      this.travel.pick = i;
      this.sound.fxPlay('move');
      $('map-view').setAttribute('aria-label', this.stopName(i));
    },

    // Which station is under a finger or the mouse.
    under(e) {
      const c = $('map-view');
      const box = c.getBoundingClientRect();
      const [k, left, top] = this.painter.mapFit;
      const [x, y] = [((e.clientX - box.x) * (c.width / box.width) - left) / k, ((e.clientY - box.y) * (c.height / box.height) - top) / k];
      let best = null;
      let far = (56 * (c.width / box.width)) / k;
      for (const p of this.painter.travelSpots || []) { const d = Math.hypot(p.x - x, p.y - y); if (p.can && d < far) { far = d; best = p.i; } }
      return best;
    },

    openTravel(posts) {
      const { stations } = this.engine;
      const [x, y] = spot(stations[this.now.pod]);
      const far = (i) => Math.hypot(spot(stations[i])[0] - x, spot(stations[i])[1] - y);
      this.travel = { posts, pick: null };
      $('map').classList.add('travel');
      this.open('map');
      this.choose(posts.reduce((a, b) => (far(b) < far(a) ? b : a)));
      const c = $('map-view');
      const tick = () => {
        if (this.screen !== 'map' || !this.travel) return;
        const box = c.getBoundingClientRect();
        const d = Math.min(window.devicePixelRatio || 1, 2);
        const [w, h] = [Math.max(1, Math.round(box.width * d)), Math.max(1, Math.round(box.height * d))];
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        this.painter.drawTravel(c, this.now, this.travel);
        requestAnimationFrame(tick);
      };
      tick();
      c.focus({ preventScroll: true });
    },
  };
}

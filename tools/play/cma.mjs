// CMA-ES: looks for the lowest point of something that can only be tried out. It throws a handful of
// guesses from a bell shape, then moves and reshapes the bell towards the best of them.
// After N. Hansen, "The CMA Evolution Strategy: A Tutorial" (arXiv 1604.00772).

// Eigenvectors (columns) and eigenvalues of a small symmetric matrix, by Jacobi rotations.
function eigen(C) {
  const n = C.length;
  const A = C.map((r) => [...r]);
  const V = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
    if (off < 1e-18) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-15) continue;
        const t0 = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = Math.sign(t0 || 1) / (Math.abs(t0) + Math.sqrt(t0 * t0 + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) { const [a, b] = [A[k][p], A[k][q]]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const [a, b] = [A[p][k], A[q][k]]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const [a, b] = [V[k][p], V[k][q]]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
      }
    }
  }
  return { V, d: A.map((r, i) => Math.max(r[i], 1e-12)) };
}

// `cost(points, round)` answers a promise of one number for each point. Points lie between 0 and 1.
export async function cma({ start, sigma = 0.22, rounds = 12, guesses, cost, random }) {
  const n = start.length;
  const lambda = guesses || 4 + Math.floor(3 * Math.log(n));
  const mu = lambda >> 1;
  const raw = Array.from({ length: mu }, (_, i) => Math.log(mu + 0.5) - Math.log(i + 1));
  const sum = raw.reduce((a, b) => a + b, 0);
  const w = raw.map((v) => v / sum);
  const mueff = 1 / w.reduce((a, b) => a + b * b, 0);
  const cc = (4 + mueff / n) / (n + 4 + (2 * mueff) / n);
  const cs = (mueff + 2) / (n + mueff + 5);
  const c1 = 2 / ((n + 1.3) ** 2 + mueff);
  const cmu = Math.min(1 - c1, (2 * (mueff - 2 + 1 / mueff)) / ((n + 2) ** 2 + mueff));
  const damp = 1 + 2 * Math.max(0, Math.sqrt((mueff - 1) / (n + 1)) - 1) + cs;
  const chi = Math.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n));
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const at = (M, v) => M.map((r) => r.reduce((a, x, j) => a + x * v[j], 0));

  let mean = [...start];
  let C = start.map((_, i) => start.map((__, j) => (i === j ? 1 : 0)));
  let [pc, ps] = [Array(n).fill(0), Array(n).fill(0)];
  const story = [];
  for (let round = 0; round < rounds; round++) {
    const { V, d } = eigen(C);
    const root = d.map(Math.sqrt);
    const tries = Array.from({ length: lambda }, () => {
      const y = at(V, root.map((r) => r * normal()));
      const x = mean.map((m, i) => m + sigma * y[i]);
      const inside = x.map((v) => Math.min(1, Math.max(0, v)));
      return { y, x, inside, out: x.reduce((a, v, i) => a + (v - inside[i]) ** 2, 0) };
    });
    const costs = await cost(tries.map((t) => t.inside), round);
    tries.forEach((t, i) => { t.cost = costs[i] + 40 * t.out; });
    tries.sort((a, b) => a.cost - b.cost);
    story.push(tries[0].cost);
    const y = mean.map((_, i) => w.reduce((a, v, k) => a + v * tries[k].y[i], 0));
    mean = mean.map((m, i) => Math.min(1, Math.max(0, m + sigma * y[i])));
    // C^-1/2 y
    const z = at(V, at(V[0].map((_, j) => V.map((r) => r[j])), y).map((v, i) => v / root[i]));
    ps = ps.map((v, i) => (1 - cs) * v + Math.sqrt(cs * (2 - cs) * mueff) * z[i]);
    const len = Math.sqrt(ps.reduce((a, v) => a + v * v, 0));
    const calm = len / Math.sqrt(1 - (1 - cs) ** (2 * (round + 1))) < (1.4 + 2 / (n + 1)) * chi ? 1 : 0;
    pc = pc.map((v, i) => (1 - cc) * v + calm * Math.sqrt(cc * (2 - cc) * mueff) * y[i]);
    C = C.map((r, i) => r.map((v, j) => (1 - c1 - cmu) * v + c1 * (pc[i] * pc[j] + (1 - calm) * cc * (2 - cc) * v) + cmu * w.reduce((a, k, t) => a + k * tries[t].y[i] * tries[t].y[j], 0)));
    sigma *= Math.exp((cs / damp) * (len / chi - 1));
  }
  return { mean, sigma, story };
}

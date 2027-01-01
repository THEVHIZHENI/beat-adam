// A loss landscape on the unit square: a shallow bowl plus seeded hills and pits.
// Everything is a formula, so the gradient is exact rather than estimated.

export function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v) => Math.min(1, Math.max(0, v));
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function makeLandscape(seed) {
  const r = rng(seed);
  const between = (a, b) => a + r() * (b - a);
  const bowl = [between(0.3, 0.7), between(0.3, 0.7)];
  const bumps = [];
  for (let i = 0; i < 9; i++) {
    const pit = i < 5;
    bumps.push({
      x: between(0.08, 0.92), y: between(0.08, 0.92),
      s: between(0.07, 0.16),
      h: pit ? -between(0.35, 1) : between(0.3, 0.8),
    });
  }

  const raw = (x, y) => bumps.reduce(
    (sum, b) => sum + b.h * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (2 * b.s * b.s)),
    0.9 * ((x - bowl[0]) ** 2 + (y - bowl[1]) ** 2),
  );

  // Scan for the lowest and highest points, then scale the map to 0..100.
  const N = 200;
  let lo = { v: Infinity }, hi = -Infinity;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const v = raw(i / N, j / N);
    if (v < lo.v) lo = { v, at: [i / N, j / N] };
    if (v > hi) hi = v;
  }
  const scale = 100 / (hi - lo.v);

  const loss = ([x, y]) => (raw(x, y) - lo.v) * scale;
  const grad = ([x, y]) => {
    let gx = 1.8 * (x - bowl[0]), gy = 1.8 * (y - bowl[1]);
    for (const b of bumps) {
      const e = b.h * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (2 * b.s * b.s)) / (b.s * b.s);
      gx -= e * (x - b.x);
      gy -= e * (y - b.y);
    }
    return [gx * scale, gy * scale];
  };

  // Start somewhere high and away from the answer.
  let start = [0.5, 0.5];
  for (let i = 0; i < 400; i++) {
    const p = [between(0.06, 0.94), between(0.06, 0.94)];
    if (loss(p) > 50 && dist(p, lo.at) > 0.4) { start = p; break; }
    if (loss(p) > loss(start)) start = p;
  }
  return { seed, loss, grad, start, best: lo.at };
}

// One move, never longer than `max` and never off the map.
export function step(from, to, max) {
  const d = dist(from, to);
  const k = d > max ? max / d : 1;
  return [clamp(from[0] + (to[0] - from[0]) * k), clamp(from[1] + (to[1] - from[1]) * k)];
}

import { step } from './landscape.js';

// The textbook update rules. Each returns where it wants to go next.
// Learning rates were chosen on practice maps (see README) and are the same every day.
export const optimizers = {
  SGD: ({ lr = 0.003 } = {}) => (p, g) => [p[0] - lr * g[0], p[1] - lr * g[1]],

  Momentum: ({ lr = 0.002, beta = 0.85 } = {}) => {
    const v = [0, 0];
    return (p, g) => p.map((x, i) => {
      v[i] = beta * v[i] + g[i];
      return x - lr * v[i];
    });
  },

  Adam: ({ lr = 0.12, b1 = 0.9, b2 = 0.999, eps = 1e-8 } = {}) => {
    const m = [0, 0], v = [0, 0];
    let t = 0;
    return (p, g) => {
      t++;
      return p.map((x, i) => {
        m[i] = b1 * m[i] + (1 - b1) * g[i];
        v[i] = b2 * v[i] + (1 - b2) * g[i] * g[i];
        const mHat = m[i] / (1 - b1 ** t);
        const vHat = v[i] / (1 - b2 ** t);
        return x - lr * mHat / (Math.sqrt(vHat) + eps);
      });
    };
  },
};

// Everyone is scored on the lowest point they stood on, the player included.
export function race(land, name, steps, maxStep, options) {
  const next = optimizers[name](options);
  const path = [land.start];
  for (let i = 0; i < steps; i++) {
    const p = path.at(-1);
    path.push(step(p, next(p, land.grad(p)), maxStep));
  }
  return { name, path, best: Math.min(...path.map(land.loss)) };
}

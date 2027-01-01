import assert from 'node:assert/strict';
import test from 'node:test';
import { dist, makeLandscape, step } from '../src/landscape.js';
import { optimizers, race } from '../src/optimizers.js';

const lands = Array.from({ length: 40 }, (_, i) => makeLandscape(`test-${i}`));

test('the same seed gives the same map', () => {
  const [a, b] = [makeLandscape('2027-01-01'), makeLandscape('2027-01-01')];
  assert.deepEqual(a.start, b.start);
  assert.equal(a.loss([0.3, 0.7]), b.loss([0.3, 0.7]));
  assert.notEqual(a.loss([0.3, 0.7]), makeLandscape('2027-01-02').loss([0.3, 0.7]));
});

test('the gradient matches a numerical estimate', () => {
  const h = 1e-5;
  for (const { loss, grad } of lands) for (const p of [[0.2, 0.8], [0.5, 0.5], [0.91, 0.13]]) {
    const g = grad(p);
    const gx = (loss([p[0] + h, p[1]]) - loss([p[0] - h, p[1]])) / (2 * h);
    const gy = (loss([p[0], p[1] + h]) - loss([p[0], p[1] - h])) / (2 * h);
    assert.ok(Math.abs(g[0] - gx) < 1e-3 && Math.abs(g[1] - gy) < 1e-3);
  }
});

test('heights run from 0 to 100 and the start is a fair distance away', () => {
  for (const l of lands) {
    assert.ok(Math.abs(l.loss(l.best)) < 1e-9);
    assert.ok(l.loss(l.start) > 30 && dist(l.start, l.best) > 0.2);
  }
});

test("Adam's first step is its learning rate in each direction", () => {
  const to = optimizers.Adam({ lr: 0.05 })([0.5, 0.5], [12, -3]);
  assert.ok(Math.abs(to[0] - 0.45) < 1e-6 && Math.abs(to[1] - 0.55) < 1e-6);
});

test('nobody moves further than allowed or leaves the map', () => {
  for (const l of lands) for (const name of Object.keys(optimizers)) {
    const { path } = race(l, name, 15, 0.12);
    path.forEach((p, i) => {
      assert.ok(p.every((v) => v >= 0 && v <= 1));
      if (i) assert.ok(dist(p, path[i - 1]) <= 0.12 + 1e-9);
    });
  }
  assert.ok(dist([0.5, 0.5], step([0.5, 0.5], [0.9, 0.9], 0.1)) <= 0.1 + 1e-9);
});

test('every optimizer makes real progress on average', () => {
  const mean = (f) => lands.reduce((s, l) => s + f(l), 0) / lands.length;
  const start = mean((l) => l.loss(l.start));
  for (const n of Object.keys(optimizers)) assert.ok(mean((l) => race(l, n, 15, 0.12).best) < start / 2);
});

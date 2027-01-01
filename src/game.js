import { makeLandscape, step, dist } from './landscape.js';
import { optimizers, race } from './optimizers.js';

const MOVES = 15, REACH = 0.12, TORCH = 0.13;
const COLORS = { You: '#ffb627', Adam: '#ff5d73', Momentum: '#c9a2ff', SGD: '#ffffff' };
const $ = (id) => document.getElementById(id);
const canvas = $('map'), ctx = canvas.getContext('2d'), W = canvas.width;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const seedParam = new URLSearchParams(location.search).get('seed');
const today = new Date().toISOString().slice(0, 10);
let land, path, rivals, done, terrain, fog, shown, round = 0;

const STOPS = [[20, 74, 122], [32, 133, 141], [112, 179, 121], [222, 205, 135], [246, 238, 214]];
function color(v) {
  const t = Math.min(0.9999, Math.max(0, v / 100)) * (STOPS.length - 1);
  const i = Math.floor(t), k = t - i;
  return STOPS[i].map((c, n) => c + (STOPS[i + 1][n] - c) * k);
}

function paintTerrain() {
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d'), img = g.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const v = land.loss([x / W, y / W]);
    // Contour lines every 8 units, kept one width by dividing by the slope.
    const d = Math.min(v % 8, 8 - (v % 8)) / (Math.hypot(...land.grad([x / W, y / W])) / W + 1e-6);
    const edge = d < 0.9 && v > 1 ? 0.8 : 1;
    const [r, gr, b] = color(v), i = (y * W + x) * 4;
    img.data[i] = r * edge; img.data[i + 1] = gr * edge; img.data[i + 2] = b * edge; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function newFog() {
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d');
  g.fillStyle = '#22364d';
  g.fillRect(0, 0, W, W);
  return c;
}

function light(p) {
  const g = fog.getContext('2d'), [x, y] = [p[0] * W, p[1] * W], r = TORCH * W;
  const fade = g.createRadialGradient(x, y, r * 0.75, x, y, r);
  fade.addColorStop(0, '#000'); fade.addColorStop(1, 'transparent');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

function trail(points, name, upTo = points.length - 1) {
  const line = (width, style) => {
    ctx.lineWidth = width; ctx.strokeStyle = style;
    ctx.beginPath();
    points.slice(0, upTo + 1).forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] * W, p[1] * W));
    ctx.stroke();
  };
  ctx.lineJoin = ctx.lineCap = 'round';
  line(8, '#0b1624aa'); line(4, COLORS[name]);
  const p = points[Math.min(upTo, points.length - 1)];
  ctx.beginPath(); ctx.arc(p[0] * W, p[1] * W, 10, 0, 7);
  ctx.fillStyle = COLORS[name]; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#0b1624'; ctx.stroke();
}

function draw(fogAlpha = 1) {
  ctx.globalAlpha = 1;
  ctx.drawImage(terrain, 0, 0);
  ctx.globalAlpha = fogAlpha;
  ctx.drawImage(fog, 0, 0);
  ctx.globalAlpha = 1;
  if (done) {
    for (const r of rivals) trail(r.path, r.name, shown);
    const [x, y] = land.best.map((v) => v * W);
    ctx.lineWidth = 7; ctx.strokeStyle = '#0b1624';
    for (const pass of [0, 1]) {
      if (pass) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; }
      ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.moveTo(x - 28, y); ctx.lineTo(x + 28, y); ctx.moveTo(x, y - 28); ctx.lineTo(x, y + 28); ctx.stroke();
    }
  } else {
    const p = path.at(-1);
    ctx.setLineDash([7, 8]); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffffcc';
    ctx.beginPath(); ctx.arc(p[0] * W, p[1] * W, REACH * W, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  trail(path, 'You');
}

const lowest = () => Math.min(...path.map(land.loss));
const left = () => MOVES - (path.length - 1);

function update(hint) {
  $('now').textContent = land.loss(path.at(-1)).toFixed(1);
  $('best').textContent = lowest().toFixed(1);
  $('left').textContent = left();
  if (hint) $('hint').textContent = hint;
}

function move(target) {
  if (done) return;
  const from = path.at(-1);
  if (dist(from, target) < 0.008) return;
  const before = land.loss(from), to = step(from, target, REACH);
  path.push(to); light(to);
  const now = land.loss(to);
  if (!left()) return finish();
  update(now < before ? 'Lower. Keep going, or look for something deeper.' : 'Higher. Sometimes you have to climb out of a dip to find a better one.');
  draw();
}

function finish() {
  done = true; shown = 0;
  const all = [{ name: 'You', best: lowest() }, ...rivals].sort((a, b) => a.best - b.best);
  const place = all.findIndex((r) => r.name === 'You') + 1;
  const beatAdam = lowest() < rivals.find((r) => r.name === 'Adam').best;
  update(beatAdam
    ? (place === 1 ? 'You beat Adam and everyone else. The cross marks the true lowest point.' : 'You beat Adam, but not everyone. The cross marks the true lowest point.')
    : 'Adam got lower this time. The cross marks the true lowest point.');
  $('ranks').replaceChildren(...all.map((r) => {
    const li = document.createElement('li');
    if (r.name === 'You') li.className = 'you';
    const key = document.createElement('i'); key.style.background = COLORS[r.name];
    const score = document.createElement('span'); score.textContent = r.best.toFixed(1);
    const who = document.createElement('span'); who.textContent = r.name;
    li.append(key, who, score);
    return li;
  }));
  $('ranks').hidden = $('share').hidden = false;
  $('share').textContent = 'Copy result';
  $('share').onclick = async () => {
    const label = land.seed === today ? today : 'practice map';
    const url = land.seed === today ? location.origin + location.pathname : `${location.origin}${location.pathname}?seed=${encodeURIComponent(land.seed)}`;
    const text = `Beat Adam, ${label}\n${all.map((r, i) => `${i + 1}. ${r.name} ${r.best.toFixed(1)}`).join('\n')}\n${url}`;
    try { await navigator.clipboard.writeText(text); $('share').textContent = 'Copied'; } catch { $('hint').textContent = text; }
  };

  const mine = round, t0 = performance.now();
  const frame = (t) => {
    if (mine !== round) return;
    const k = still ? 1 : Math.min(1, (t - t0) / 2200);
    shown = Math.round(k * MOVES);
    draw(1 - k);
    if (k < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function start(seed) {
  round++;
  land = makeLandscape(seed);
  path = [land.start]; done = false;
  rivals = Object.keys(optimizers).map((n) => race(land, n, MOVES, REACH));
  terrain = paintTerrain(); fog = newFog(); light(land.start);
  $('ranks').hidden = $('share').hidden = true;
  $('daily').hidden = seed === today;
  update(`${seed === today ? "Today's map, the same for everyone." : 'Practice map.'} Blue is low. Tap inside the dashed ring to move.`);
  draw();
}

canvas.addEventListener('pointerdown', (e) => {
  const b = canvas.getBoundingClientRect();
  move([(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]);
});
canvas.addEventListener('keydown', (e) => {
  const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
  if (!d) return;
  e.preventDefault();
  const p = path.at(-1);
  move([p[0] + d[0] * REACH, p[1] + d[1] * REACH]);
});
$('practice').onclick = () => {
  const seed = Math.random().toString(36).slice(2, 8);
  history.replaceState(null, '', `?seed=${seed}`);
  start(seed);
};
start(seedParam?.slice(0, 40) || today);

// Shared helpers for Helper C eras (2 Greece, 4 Song Ink, 6 Renaissance).
// Self-contained offscreen caches, procedural tiles, mask-based lighting, and particle helpers.

import { W, H, STAGE, clamp } from '../rig.js';
import { mulberry32, fbm } from '../textures.js';

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const CH = STAGE.chimney;
export const SLOPE = (STAGE.roofRightY - STAGE.roofLeftY) / W;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function lazy(fn) {
  let v = null;
  return () => (v || (v = fn()));
}

export function pixelTile(w, h, fn) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = fn(x, y);
      const i = (y * w + x) * 4;
      d[i] = p[0];
      d[i + 1] = p[1];
      d[i + 2] = p[2];
      d[i + 3] = p[3] ?? 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function seamless(f, w, h) {
  return (x, y) => {
    const u = x / w;
    const v = y / h;
    return (
      f(x, y) * (1 - u) * (1 - v) +
      f(x + w, y) * u * (1 - v) +
      f(x, y + h) * (1 - u) * v +
      f(x + w, y + h) * u * v
    );
  };
}

export function polyPath(pts, close = true) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (close) p.closePath();
  return p;
}

export function ellipsePath(cx, cy, rx, ry, rot = 0) {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, 0, TAU);
  return p;
}

// Generic drifting particles (world space)
export function drift(ctx, t, opts, draw) {
  const {
    seed,
    count,
    x0 = 0,
    x1 = W,
    y0 = 0,
    y1 = H,
    vy = 40,
    vx = 0,
    sway = 20,
    size = [2, 4],
  } = opts;
  const rnd = mulberry32(seed);
  const wv = x1 - x0;
  const hv = y1 - y0;
  for (let i = 0; i < count; i++) {
    const bx = rnd() * wv;
    const by = rnd() * hv;
    const sp = 0.6 + rnd() * 0.8;
    const ph = rnd() * TAU;
    const sz = size[0] + rnd() * (size[1] - size[0]);
    let x = bx + vx * sp * t + Math.sin(t * 0.9 * sp + ph) * sway;
    let y = by + vy * sp * t;
    x = (((x % wv) + wv) % wv) + x0;
    y = (((y % hv) + hv) % hv) + y0;
    draw(ctx, x, y, sz, i, rnd, ph);
  }
}

// True union silhouette mask (avoids nonzero winding holes in S.silhouette)
const SCR = {};
function scratch(name, ctx) {
  let c = SCR[name];
  if (!c) c = SCR[name] = makeCanvas(1, 1);
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.filter = 'none';
  g.clearRect(0, 0, w, h);
  return [c, g];
}

export function silMask(ctx, S) {
  const [c, g] = scratch('mask', ctx);
  g.setTransform(ctx.getTransform());
  g.fillStyle = '#fff';
  for (const k of Object.keys(S.parts)) {
    if (S.parts[k].clip) continue;
    g.fill(S.parts[k].path);
  }
  return c;
}

export function maskedPass(ctx, mask, draw, op = 'source-over', alpha = 1) {
  const [c, g] = scratch('fx', ctx);
  g.setTransform(ctx.getTransform());
  draw(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = op;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

export function maskWash(ctx, mask, x, y, r, rgb, alpha, op = 'soft-light') {
  if (alpha <= 0.002) return;
  maskedPass(
    ctx,
    mask,
    (g) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},${alpha})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    },
    op,
    1
  );
}

export function maskTexture(ctx, mask, pattern, op = 'multiply', alpha = 1, rect = [0, 0, W, H]) {
  maskedPass(
    ctx,
    mask,
    (g) => {
      g.fillStyle = pattern;
      g.fillRect(rect[0], rect[1], rect[2], rect[3]);
    },
    op,
    alpha
  );
}

export function maskRim(ctx, mask, L, width, color, alpha = 1, op = 'screen') {
  const [c, g] = scratch('fx', ctx);
  const t = ctx.getTransform();
  const s = Math.hypot(t.a, t.b) || 1;
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-out';
  g.filter = `blur(${Math.max(1, width * 0.35 * s)}px)`;
  g.drawImage(mask, -L.x * width * s, -L.y * width * s);
  g.filter = 'none';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = op;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

export function multiplyAtop(g, pattern, alpha = 1) {
  const c = g.canvas;
  const t = makeCanvas(c.width, c.height);
  const tg = t.getContext('2d');
  tg.fillStyle = pattern;
  tg.fillRect(0, 0, c.width, c.height);
  tg.globalCompositeOperation = 'destination-in';
  tg.drawImage(c, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = alpha;
  g.globalCompositeOperation = 'multiply';
  g.drawImage(t, 0, 0);
  g.restore();
}

export function fbmTile(seed, size, fn) {
  const n1 = seamless((x, y) => fbm(x * 0.035, y * 0.035, seed, 4), size, size);
  const n2 = seamless((x, y) => fbm(x * 0.16, y * 0.16, seed + 17, 2), size, size);
  return pixelTile(size, size, (x, y) => fn(x, y, clamp(n1(x, y)), clamp(n2(x, y))));
}

// Shared helpers for Helper-E eras (13 Anime90s, 14 Papercut, 17 Cosmic Nebula).
// Self-contained offscreen canvas utilities, mask-based lighting, noise tiles, and star/flare geometry.

import { W, H, STAGE, roofYAt, clamp } from '../rig.js';
import { mulberry32, fbm } from '../textures.js';

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const CH = STAGE.chimney;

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

export function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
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

export function roofArea(off = 0, extra = 40) {
  const p = new Path2D();
  p.moveTo(-extra, roofYAt(-extra) + off);
  p.lineTo(W + extra, roofYAt(W + extra) + off);
  p.lineTo(W + extra, H + 400);
  p.lineTo(-extra, H + 400);
  p.closePath();
  return p;
}

export function polyPath(pts, close = true) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (close) p.closePath();
  return p;
}

// Sharp 4-point cross-star lens flare (90s anime & cosmic diffraction star)
export function drawCrossStar(ctx, x, y, rx, ry, color, alpha = 1, core = '#ffffff', rot = 0) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alpha;
  // Outer elongated cross spikes
  const drawSpike = (lenX, lenY, col, a) => {
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -lenY);
    ctx.quadraticCurveTo(lenX * 0.08, -lenY * 0.08, lenX, 0);
    ctx.quadraticCurveTo(lenX * 0.08, lenY * 0.08, 0, lenY);
    ctx.quadraticCurveTo(-lenX * 0.08, lenY * 0.08, -lenX, 0);
    ctx.quadraticCurveTo(-lenX * 0.08, -lenY * 0.08, 0, -lenY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawSpike(rx, ry, color, 0.92);
  // Subtle diagonal secondary cross
  ctx.rotate(PI / 4);
  drawSpike(rx * 0.42, ry * 0.42, color, 0.55);
  ctx.rotate(-PI / 4);
  if (core) {
    drawSpike(rx * 0.56, ry * 0.56, core, 0.95);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(rx, ry) * 0.14, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// 6-point JWST diffraction spike star
export function drawHexStar(ctx, x, y, r, color, alpha = 1, rot = 0) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * PI) / 3);
    const g = ctx.createLinearGradient(-r, 0, r, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, Math.max(1.1, r * 0.055), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.32);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.45, color);
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Union Silhouette Mask helpers (avoids mixed-winding holes in S.silhouette)
// ---------------------------------------------------------------------------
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
  maskedPass(ctx, mask, (g) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${alpha})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }, op, 1);
}

export function maskTexture(ctx, mask, pattern, op = 'multiply', alpha = 1, rect = [0, 0, W, H]) {
  maskedPass(ctx, mask, (g) => {
    g.fillStyle = pattern;
    g.fillRect(rect[0], rect[1], rect[2], rect[3]);
  }, op, alpha);
}

export function maskRim(ctx, mask, L, width, color, alpha = 1, op = 'screen', blurFactor = 0.35) {
  const [c, g] = scratch('rim', ctx);
  const s = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-out';
  if (blurFactor > 0) g.filter = `blur(${Math.max(0.5, width * blurFactor * s)}px)`;
  g.drawImage(mask, -L.x * width * s, -L.y * width * s);
  g.filter = 'none';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = op;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

// Cast drop shadow of Santa's full union silhouette (e.g. for Papercut diorama depth!)
export function castMaskShadow(ctx, mask, dx, dy, color = 'rgba(28, 16, 10, 0.36)', blur = 14) {
  const [c, g] = scratch('drop', ctx);
  const s = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${blur * s}px)`;
  ctx.drawImage(c, dx * s, dy * s);
  ctx.filter = 'none';
  ctx.restore();
}

// Generic drifting particles in world space
export function drift(ctx, t, opts, draw) {
  const { seed, count, x0 = 0, x1 = W, y0 = 0, y1 = H, vy = 40, vx = 0, sway = 20, size = [2, 4] } = opts;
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
    x = ((x % wv) + wv) % wv + x0;
    y = ((y % hv) + hv) % hv + y0;
    draw(ctx, x, y, sz, i, rnd, ph);
  }
}

// Seamless fine matte paper grain tile for Papercut era
export function buildPaperGrain(seed = 2008, size = 256, strength = 26) {
  const n1 = seamless((x, y) => fbm(x * 0.09, y * 0.09, seed, 3), size, size);
  const n2 = seamless((x, y) => fbm(x * 0.42, y * 0.08, seed + 17, 2), size, size);
  const n3 = seamless((x, y) => fbm(x * 0.08, y * 0.42, seed + 31, 2), size, size);
  return pixelTile(size, size, (x, y) => {
    const fiber = (n2(x, y) + n3(x, y)) * 0.5 - 0.5;
    const tooth = (n1(x, y) - 0.5) * 1.15 + fiber * 0.65;
    const k = clamp(Math.round(248 + tooth * strength), 210, 255);
    return [k, Math.max(205, k - 2), Math.max(198, k - 6), 255];
  });
}

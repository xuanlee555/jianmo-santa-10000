// Shared helpers for Helper A eras (0-3): offscreen caches, procedural tiles, rough strokes, particles.

import { W, H, STAGE, roofYAt, clamp } from '../rig.js';
import { mulberry32, fbm } from '../textures.js';
import { buildSanta, shiftPath } from '../santa.js';

export const PI = Math.PI;
export const TAU = Math.PI * 2;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// lazily built + cached value
export function lazy(fn) {
  let v = null;
  return () => (v || (v = fn()));
}

export function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

// Pixel-generated tile: fn(x, y) -> [r, g, b, a]
export function pixelTile(w, h, fn) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = fn(x, y);
      const i = (y * w + x) * 4;
      d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = p[3] ?? 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Make a scalar field f(x, y) seamlessly tileable over w x h (bilinear blend of 4 shifted copies)
export function seamless(f, w, h) {
  return (x, y) => {
    const u = x / w;
    const v = y / h;
    return f(x, y) * (1 - u) * (1 - v) + f(x + w, y) * u * (1 - v) + f(x, y + h) * (1 - u) * v + f(x + w, y + h) * u * v;
  };
}

// Seamless speckle grain for multiply passes (near-white with darker pits)
export function grainTile(seed, size = 256, strength = 70, base = 255) {
  const n = seamless((x, y) => fbm(x * 0.07, y * 0.07, seed, 3), size, size);
  const s2 = seamless((x, y) => fbm(x * 0.33, y * 0.33, seed + 9, 2), size, size);
  return pixelTile(size, size, (x, y) => {
    const v = clamp(1 - (Math.max(0, (n(x, y) - 0.45) * 1.6) * 1.2 + Math.max(0, (s2(x, y) - 0.5) * 1.6) * 1.4));
    const k = base - (1 - v) * strength;
    return [k, k * 0.97, k * 0.92, 255];
  });
}

// Seamless charcoal stroke pattern: dark with irregular alpha holes (dry brush)
export function charcoalTile(seed, rgb = [26, 14, 8], size = 128) {
  const n = seamless((x, y) => fbm(x * 0.18, y * 0.18, seed, 3), size, size);
  const s2 = seamless((x, y) => fbm(x * 0.6, y * 0.05, seed + 3, 2), size, size);
  return pixelTile(size, size, (x, y) => {
    const a = clamp(((n(x, y) - 0.5) * 1.5 * 0.7 + (s2(x, y) - 0.5) * 1.5 * 0.6 + 0.5 - 0.16) * 2.6);
    return [rgb[0], rgb[1], rgb[2], Math.round(a * 255)];
  });
}

// Area below the roof line (with optional y offset) as a path
export function roofArea(off = 0, extra = 0) {
  const p = new Path2D();
  p.moveTo(-extra, roofYAt(-extra) + off);
  p.lineTo(W + extra, roofYAt(W + extra) + off);
  p.lineTo(W + extra, H + 400);
  p.lineTo(-extra, H + 400);
  p.closePath();
  return p;
}

// Rough multi-pass stroke of a Path2D (charcoal / brush) using shifted copies
export function roughStroke(ctx, path, style, width, passes = [[0, 0, 1, 1]]) {
  ctx.save();
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [dx, dy, wk, a] of passes) {
    ctx.globalAlpha = a;
    ctx.lineWidth = width * wk;
    ctx.stroke(dx || dy ? shiftPath(path, dx, dy) : path);
  }
  ctx.restore();
}

// Fill a Path2D with a cached texture using a composite op, clipped
export function texturePass(ctx, path, tex, op = 'multiply', alpha = 1, x = 0, y = 0, w = W, h = H) {
  ctx.save();
  ctx.clip(path);
  ctx.globalCompositeOperation = op;
  ctx.globalAlpha = alpha;
  if (tex instanceof CanvasPattern) {
    ctx.fillStyle = tex;
    ctx.fillRect(x, y, w, h);
  } else {
    ctx.drawImage(tex, x, y, w, h);
  }
  ctx.restore();
}

// Cast shadow of Santa onto a wall (affine-transformed union silhouette, blurred)
export function castSantaShadow(ctx, pose, m, rgb, alpha, blur = 10, clipPath = null, op = 'source-over') {
  const S = buildSanta(pose);
  const [c, g] = scratch('shadow', ctx);
  const T = ctx.getTransform();
  g.setTransform(T.multiply(m));
  g.fillStyle = `rgb(${rgb})`;
  for (const k of Object.keys(S.parts)) if (!S.parts[k].clip) g.fill(S.parts[k].path);
  if (clipPath) {
    g.setTransform(T);
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = '#000';
    g.fill(clipPath);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = op;
  ctx.filter = `blur(${blur * Math.hypot(T.a, T.b)}px)`;
  ctx.drawImage(c, 0, 0);
  ctx.filter = 'none';
  ctx.restore();
}

// Generic drifting particles (world space). opts: seed,count,area{x0,x1,y0,y1},vy,vx,sway,size
// draw(ctx, x, y, size, i, rnd, phase)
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

export function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}

export function polyPath(pts, close = true) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (close) p.closePath();
  return p;
}

// Irregular rounded blob (stones, clouds)
export function blobPath(cx, cy, rx, ry, seed, n = 9, irr = 0.18) {
  const rnd = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + (rnd() - 0.5) * 2 * irr;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  const p = new Path2D();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let m0 = mid(pts[n - 1], pts[0]);
  p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const b = pts[i];
    const m = mid(b, pts[(i + 1) % n]);
    p.quadraticCurveTo(b[0], b[1], m[0], m[1]);
  }
  p.closePath();
  return p;
}

// ---------------------------------------------------------------------------
// Silhouette MASK passes. S.silhouette is a nonzero union of sub-paths with mixed winding, so
// clipping to it leaves holes where oppositely-wound parts overlap (ring artifacts on the belly).
// These helpers rasterize a true union mask instead and composite effects through it.
// ---------------------------------------------------------------------------
const SCR = {};
function scratch(name, ctx) {
  let c = SCR[name];
  if (!c) c = SCR[name] = makeCanvas(1, 1);
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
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

// draw(g) paints in the same (world) transform as ctx; result is masked then composited with op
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
  maskedPass(ctx, mask, (g) => { g.fillStyle = pattern; g.fillRect(rect[0], rect[1], rect[2], rect[3]); }, op, alpha);
}

// Rim light: band inside the silhouette on the side facing L (world-unit width)
export function maskRim(ctx, mask, L, width, color, alpha = 1, op = 'screen') {
  const [c, g] = scratch('fx', ctx);
  const s = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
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

export const CH = STAGE.chimney;

// Santa silhouette WITHOUT torso-clipped parts (belt/strip extend outside the torso unclipped)
export function cleanSilhouette(S) {
  const p = new Path2D();
  for (const k of Object.keys(S.parts)) {
    if (S.parts[k].clip) continue;
    p.addPath(S.parts[k].path);
  }
  return p;
}

// Multiply a pattern onto an offscreen canvas only where it already has paint (keeps alpha)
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

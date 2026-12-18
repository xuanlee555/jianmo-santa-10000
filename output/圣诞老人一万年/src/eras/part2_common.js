// Small shared helpers for Helper-B eras (Victorian / Pixel / Cyber).

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

// Parallel line set (appended to a fresh path) covering a disc of radius R around (cx, cy)
export function hatchPath(cx, cy, R, angle, spacing, phase = 0) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const p = new Path2D();
  const start = -R + (((phase % spacing) + spacing) % spacing);
  for (let u = start; u <= R; u += spacing) {
    const ox = cx - sa * u;
    const oy = cy + ca * u;
    p.moveTo(ox - ca * R, oy - sa * R);
    p.lineTo(ox + ca * R, oy + sa * R);
  }
  return p;
}

// Clip to `path` minus the same path shifted by (sx, sy): the crescent on the side away from the shift.
export function clipCrescent(ctx, path, c, r, sx, sy) {
  ctx.clip(path);
  const m = r * 3 + 260;
  const ex = new Path2D();
  ex.rect(c.x - m, c.y - m, m * 2, m * 2);
  ex.addPath(path, new DOMMatrix().translate(sx, sy));
  ctx.clip(ex, 'evenodd');
}

export function ellipsePath(cx, cy, rx, ry, rot = 0) {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return p;
}

// 5-point star path
export function starPath(x, y, r, inner = 0.45, rot = -Math.PI / 2, n = 5) {
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 === 0 ? r : r * inner;
    if (i === 0) p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  p.closePath();
  return p;
}

// Santa silhouette WITHOUT the parts that are clipped to another part (belt / fur strip):
// the shared S.silhouette contains those unclipped, which leaks rim light outside the torso.
export function solidSilhouette(S) {
  const p = new Path2D();
  for (const k of Object.keys(S.parts)) if (!S.parts[k].clip) p.addPath(S.parts[k].path);
  return p;
}

// ---- Mask-based lighting (robust against the mixed-winding holes in S.silhouette) ----
const scratch = {};
function scr(name, w, h) {
  let c = scratch[name];
  if (!c) c = scratch[name] = makeCanvas(w, h);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}

// Union of all non-clip Santa parts rendered in device space with ctx's current transform.
export function santaMask(ctx, S) {
  const cv = ctx.canvas;
  const m = scr('mask', cv.width, cv.height);
  const g = m.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, m.width, m.height);
  g.setTransform(ctx.getTransform());
  g.fillStyle = '#fff';
  for (const k of Object.keys(S.parts)) if (!S.parts[k].clip) g.fill(S.parts[k].path);
  return m;
}

function devScale(ctx) {
  const t = ctx.getTransform();
  return Math.hypot(t.a, t.b) || 1;
}

export function rimLightMask(ctx, mask, L, width, color, alpha = 1, op = 'source-over') {
  const s = devScale(ctx);
  const r = scr('rim', mask.width, mask.height);
  const g = r.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'copy';
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, r.width, r.height);
  g.globalCompositeOperation = 'destination-out';
  g.filter = `blur(${Math.max(1, width * 0.35 * s)}px)`;
  g.drawImage(mask, -L.x * width * s, -L.y * width * s);
  g.filter = 'none';
  g.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = op;
  ctx.drawImage(r, 0, 0);
  ctx.restore();
}

export function lightWashMask(ctx, mask, x, y, rad, rgb, alpha, op = 'soft-light') {
  if (alpha <= 0.002) return;
  const r = scr('wash', mask.width, mask.height);
  const g = r.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'copy';
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.setTransform(ctx.getTransform());
  const gr = g.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, `rgba(${rgb},${alpha})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = op;
  ctx.drawImage(r, 0, 0);
  ctx.restore();
}

// Colour a mask; optional vertical fade (device-space y0 -> y1, alpha 1 -> 0).
export function tintMask(mask, color, fade = null) {
  const r = scr('tint', mask.width, mask.height);
  const g = r.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'copy';
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  if (fade) {
    const gr = g.createLinearGradient(0, fade[0], 0, fade[1]);
    gr.addColorStop(0, color);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
  } else g.fillStyle = color;
  g.fillRect(0, 0, r.width, r.height);
  g.globalCompositeOperation = 'source-over';
  return r;
}

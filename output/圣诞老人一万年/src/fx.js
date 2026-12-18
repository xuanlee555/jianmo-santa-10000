// Shared lighting & impact effects (world space unless noted).

import { STAGE, clamp, lerp } from './rig.js';
import { mulberry32 } from './textures.js';

// Soft elliptical contact shadow
export function contactShadow(ctx, x, y, rx, ry, color = '0,0,0', alpha = 0.35) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(0.55, `rgba(${color},${alpha * 0.55})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Shadows under Santa's boots + sack (call before painting Santa)
export function santaGroundShadows(ctx, pose, roofYAt, color = '0,0,0', alpha = 0.34) {
  const fb = pose.footBack;
  const ff = pose.footFront;
  contactShadow(ctx, fb.x + 10, roofYAt(fb.x) + 14, 62, 13, color, alpha);
  const lift = clamp((roofYAt(ff.x) + 10 - ff.y) / 18);
  contactShadow(ctx, ff.x + 12, roofYAt(ff.x) + 14, 64 - lift * 10, 13, color, alpha * (1 - lift * 0.35));
  contactShadow(ctx, pose.hip.x + 4, roofYAt(pose.hip.x) + 16, 120, 18, color, alpha * 0.45);
}

export function radialGlow(ctx, x, y, r, rgb, alpha, op = 'lighter') {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.globalCompositeOperation = op;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.4, `rgba(${rgb},${alpha * 0.45})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// Wash a light source over a clipped shape (e.g. chimney glow onto Santa's silhouette)
export function lightWash(ctx, clipPath, x, y, r, rgb, alpha, op = 'soft-light') {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.clip(clipPath);
  ctx.globalCompositeOperation = op;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// Directional rim light on a silhouette: thin bright crescent on the side facing the light
export function rimLight(ctx, silhouette, L, width, color, alpha = 1, op = 'source-over') {
  // Paint inside silhouette, but only where the silhouette shifted away from light does NOT cover.
  // Uses a scratch canvas so overlapping sub-paths are handled correctly.
  const cv = rimLight._cv || (rimLight._cv = document.createElement('canvas'));
  const W0 = ctx.canvas.width;
  const H0 = ctx.canvas.height;
  if (cv.width !== W0 || cv.height !== H0) { cv.width = W0; cv.height = H0; }
  const c2 = cv.getContext('2d');
  c2.setTransform(1, 0, 0, 1, 0, 0);
  c2.clearRect(0, 0, W0, H0);
  c2.setTransform(ctx.getTransform());
  c2.fillStyle = color;
  c2.fill(silhouette);
  c2.globalCompositeOperation = 'destination-out';
  c2.translate(-L.x * width, -L.y * width);
  c2.filter = `blur(${Math.max(1, width * 0.35)}px)`;
  c2.fill(silhouette);
  c2.filter = 'none';
  c2.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = op;
  ctx.drawImage(cv, 0, 0);
  ctx.restore();
}

// ---- Impact FX at the chimney mouth ----
export function impactK(pose, dur) {
  if (!pose || pose.impactAge < 0 || pose.impactAge > dur) return -1;
  return pose.impactAge / dur;
}

// Vertical light column bursting up out of the chimney
export function impactBeam(ctx, pose, rgb, { dur = 0.45, width = 150, height = 520, alpha = 0.85, op = 'lighter' } = {}) {
  const k = impactK(pose, dur);
  if (k < 0) return;
  const ch = STAGE.chimney;
  const a = alpha * Math.pow(1 - k, 1.6) * clamp(k * 12);
  const w = width * (0.75 + 0.5 * k);
  const top = ch.topY + 10 - height * (0.55 + 0.45 * Math.sqrt(k));
  ctx.save();
  ctx.globalCompositeOperation = op;
  const g = ctx.createLinearGradient(0, ch.topY + 20, 0, top);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.35, `rgba(${rgb},${a * 0.5})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(ch.cx - ch.innerW * 0.5, ch.topY + 16);
  ctx.lineTo(ch.cx - w * 0.5, top);
  ctx.lineTo(ch.cx + w * 0.5, top);
  ctx.lineTo(ch.cx + ch.innerW * 0.5, ch.topY + 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  radialGlow(ctx, ch.cx, ch.topY + 10, 230 * (0.7 + k * 0.6), rgb, a * 0.8, op);
}

// Expanding elliptical shockwave ring at the mouth
export function shockRing(ctx, pose, color, { dur = 0.4, rx = 300, ry = 70, width = 10, delay = 0 } = {}) {
  if (!pose || pose.impactAge < delay) return;
  const k = (pose.impactAge - delay) / dur;
  if (k < 0 || k > 1) return;
  const ch = STAGE.chimney;
  const e = 1 - Math.pow(1 - k, 3);
  ctx.save();
  ctx.globalAlpha *= (1 - k);
  ctx.strokeStyle = color;
  ctx.lineWidth = width * (1 - k * 0.6);
  ctx.beginPath();
  ctx.ellipse(ch.cx, ch.topY + 14, 60 + rx * e, 14 + ry * e, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Generic particle burst from the chimney mouth.
// draw(ctx, x, y, size, alpha, i, rnd, k)
export function burst(ctx, pose, seed, count, draw, { dur = 0.75, speed = [180, 420], spread = 0.8, gravity = 520, size = [8, 18] } = {}) {
  if (!pose || pose.impactAge < 0 || pose.impactAge > dur) return;
  const ch = STAGE.chimney;
  const a = pose.impactAge;
  const k = a / dur;
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * spread;
    const sp = lerp(speed[0], speed[1], rnd());
    const sz = lerp(size[0], size[1], rnd());
    const delay = rnd() * 0.06;
    const tt = Math.max(0, a - delay);
    const x = ch.cx + (rnd() - 0.5) * ch.innerW * 0.6 + Math.cos(ang) * sp * tt;
    const y = ch.topY + 6 + Math.sin(ang) * sp * tt + 0.5 * gravity * tt * tt;
    const alpha = clamp((1 - k) * 1.4) * clamp(tt * 30);
    draw(ctx, x, y, sz * (1 - k * 0.45), alpha, i, rnd, k);
  }
}

// Puff of soft smoke/snow pushed out of the chimney top
export function puff(ctx, pose, rgb, { dur = 0.7, alpha = 0.55, count = 7, seed = 77 } = {}) {
  const k = impactK(pose, dur);
  if (k < 0) return;
  const ch = STAGE.chimney;
  const rnd = mulberry32(seed);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const side = (i / (count - 1) - 0.5) * 2;
    const x = ch.cx + side * (60 + 120 * Math.sqrt(k)) + (rnd() - 0.5) * 20;
    const y = ch.topY + 4 - (30 + rnd() * 50) * Math.sqrt(k) - Math.abs(side) * -10;
    const r = (24 + rnd() * 18) * (0.6 + k * 0.9);
    const a = alpha * (1 - k) * clamp(k * 10);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Screen-space white/colored flash right on impact (call in overlay pass)
export function impactFlash(ctx, pose, rgb = '255,246,220', peak = 0.16, dur = 0.12) {
  const k = impactK(pose, dur);
  if (k < 0) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgba(${rgb},${peak * (1 - k)})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

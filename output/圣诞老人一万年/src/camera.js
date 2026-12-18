// Shared virtual camera. Depends only on time + pose (never on era) so match-cuts lock perfectly.
// screen = (world - focus) * s + anchor + shake

import { W, H, clamp, lerp, smooth, smoother } from './rig.js';

export const CAM_BASE = { s: 1.38, fx: 548, fy: 1070, ax: 540, ay: 1000 };

export function cameraAt(state, pose) {
  const t = state.t;
  let s = CAM_BASE.s;
  let fx = CAM_BASE.fx;
  let fy = CAM_BASE.fy;

  // Opening: slow push-in during the title (only in film timeline)
  if (state.eraStart === 0 && state.era === 0 && !state.forced) {
    s = lerp(1.27, CAM_BASE.s, smoother(t / 3.6));
  }

  // Epilogue: gentle pull-back revealing the cozy glowing window below
  if (state.epilogue > 0) {
    const k = smoother(state.epilogue);
    s = lerp(CAM_BASE.s, 1.24, k);
    fy = lerp(CAM_BASE.fy, 1110, k);
  }

  // Impact punch + decaying shake
  let dx = 0;
  let dy = 0;
  if (pose && pose.impactAge >= 0 && pose.impactAge < 0.6) {
    const a = pose.impactAge;
    s *= 1 + 0.032 * Math.exp(-a * 9) * (1 - Math.exp(-a * 60));
    const sh = Math.exp(-a * 13);
    dx = 7 * sh * Math.sin(a * 92);
    dy = 6 * sh * Math.cos(a * 71);
  }

  return { s, fx, fy, ax: CAM_BASE.ax, ay: CAM_BASE.ay, dx, dy };
}

export function applyCamera(ctx, cam) {
  ctx.translate(cam.ax + cam.dx, cam.ay + cam.dy);
  ctx.scale(cam.s, cam.s);
  ctx.translate(-cam.fx, -cam.fy);
}

export function toScreen(cam, x, y) {
  return {
    x: (x - cam.fx) * cam.s + cam.ax + cam.dx,
    y: (y - cam.fy) * cam.s + cam.ay + cam.dy,
  };
}

// World rect currently visible on screen (useful for full-bleed fills)
export function visibleWorld(cam) {
  const x0 = cam.fx - (cam.ax + cam.dx) / cam.s;
  const y0 = cam.fy - (cam.ay + cam.dy) / cam.s;
  return { x0, y0, x1: x0 + W / cam.s, y1: y0 + H / cam.s };
}

// Shared chimney geometry so every era's chimney mouth lines up pixel-for-pixel across cuts.
// Draw order per era:  back: topFace -> opening (+ inner glow)  ...  Santa / gift ...
//                      front: nearRing -> frontFace -> body (gift falling inside is masked correctly)

import { STAGE, H } from './rig.js';

const ch = STAGE.chimney;

export const CHIM = {
  cx: ch.cx,
  cy: ch.topY + 18,          // center line of the elliptical top surface
  rx: ch.rimW / 2,           // outer crown half-width (142)
  ry: 18,
  ox: ch.innerW / 2,         // opening half-width (82)
  oy: 11,
  faceBottom: ch.topY + 18 + ch.rimH - 6,   // bottom of the crown front face (1164)
  bodyX0: ch.cx - ch.outerW / 2,
  bodyW: ch.outerW,
};

let cache = null;
export function chimneyPaths() {
  if (cache) return cache;
  const { cx, cy, rx, ry, ox, oy, faceBottom, bodyX0, bodyW } = CHIM;
  const topFace = new Path2D();
  topFace.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  const opening = new Path2D();
  opening.ellipse(cx, cy, ox, oy, 0, 0, Math.PI * 2);
  // near half of the top ring (fill with 'evenodd')
  const nearRing = new Path2D();
  nearRing.moveTo(cx - rx, cy);
  nearRing.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
  nearRing.closePath();
  nearRing.moveTo(cx - ox, cy);
  nearRing.ellipse(cx, cy, ox, oy, 0, Math.PI, 0, true);
  nearRing.closePath();
  // crown front face with curved top edge
  const frontFace = new Path2D();
  frontFace.moveTo(cx - rx, cy);
  frontFace.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
  frontFace.lineTo(cx + rx, faceBottom);
  frontFace.lineTo(cx - rx, faceBottom);
  frontFace.closePath();
  const body = new Path2D();
  body.rect(bodyX0, faceBottom, bodyW, H + 400 - faceBottom);
  // everything in front of a falling gift (union, nonzero-safe for clipping/silhouettes)
  const front = new Path2D();
  front.addPath(frontFace);
  front.addPath(body);
  cache = { topFace, opening, nearRing, frontFace, body, front };
  return cache;
}

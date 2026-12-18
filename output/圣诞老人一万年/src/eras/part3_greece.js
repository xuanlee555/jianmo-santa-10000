// ERA 2: BC 500 — Classical Attic Red-Figure Terracotta Amphora Pottery
// Deep glossy obsidian-black glaze, warm terracotta clay figures, crisp incised black contours,
// Acropolis Parthenon ridge, winged Pegasus & stag frieze, fluted Doric altar chimney, meander & palmette bands.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32, drawSparkle } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, shiftPath, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import {
  santaGroundShadows, contactShadow, radialGlow,
  impactBeam, shockRing, burst, puff, impactK, impactFlash,
} from '../fx.js';
import {
  makeCanvas, lazy, fbmTile, drift, polyPath,
  silMask, maskTexture, maskWash, maskRim, multiplyAtop,
  CH, PI, TAU, SLOPE,
} from './part3_common.js';

const LIGHT = { x: 0.62, y: -0.78 };
const BLACK = '#120d0a';
const INK = '#0e0907';
const CLAY = '#d66832';
const CLAY_L = '#ec9358';
const CLAY_HI = '#f4c488';
const CLAY_D = '#8e3616';
const MILTOS = '#b83c20';
const MILTOS_D = '#701e0e';
const IVORY = '#f3e5cb';
const IVORY_D = '#c5af88';
const GOLD = '#dfa844';
const OLIVE = '#7f8c3e';

// ---------------------------------------------------------------------------
// Ceramic textures (cached once): wheel-thrown clay grain + fine kiln patina
// ---------------------------------------------------------------------------
const clayGrain = lazy(() =>
  fbmTile(501, 256, (x, y, n1, n2) => {
    const wheel = Math.sin(y * 0.42 + n1 * 1.5) * 0.035;
    const v = clamp(0.88 + (n1 - 0.5) * 0.24 + (n2 - 0.5) * 0.14 + wheel);
    return [Math.round(255 * v), Math.round(244 * v), Math.round(228 * v), 255];
  })
);

const kilnCraq = lazy(() => {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  const rnd = mulberry32(509);
  g.strokeStyle = 'rgba(18, 10, 6, 0.35)';
  g.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    let x = rnd() * 512;
    let y = rnd() * 512;
    let a = rnd() * TAU;
    g.lineWidth = 0.5 + rnd() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    const steps = 4 + Math.floor(rnd() * 6);
    for (let s = 0; s < steps; s++) {
      a += (rnd() - 0.5) * 1.1;
      const len = 10 + rnd() * 24;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
});

let PAT = null;
function pats(ctx) {
  if (!PAT) {
    PAT = {
      clay: ctx.createPattern(clayGrain(), 'repeat'),
      craq: ctx.createPattern(kilnCraq(), 'repeat'),
    };
  }
  return PAT;
}

// ---------------------------------------------------------------------------
// Authentic Attic Greek Ornamental Helpers: Meander (回纹), Palmette (棕榈叶), Wave Scroll
// ---------------------------------------------------------------------------
function drawMeander(g, x0, x1, y, h, bgCol, fgCol) {
  g.save();
  g.fillStyle = bgCol;
  g.fillRect(x0, y, x1 - x0, h);
  const pad = h * 0.14;
  const gUnit = (h - pad * 2) / 4;
  const step = gUnit * 5;
  const topY = y + pad;
  g.strokeStyle = fgCol;
  g.lineWidth = Math.max(1.5, gUnit * 0.46);
  g.lineCap = 'square';
  g.lineJoin = 'miter';
  g.beginPath();
  for (let x = x0 - step; x < x1 + step; x += step) {
    const pts = [
      [0, 4], [0, 0], [4, 0], [4, 3], [2, 3],
      [2, 2], [3, 2], [3, 1], [1, 1], [1, 4], [5, 4],
    ];
    pts.forEach(([px, py], idx) => {
      const sx = x + px * gUnit;
      const sy = topY + py * gUnit;
      if (idx === 0) g.moveTo(sx, sy);
      else g.lineTo(sx, sy);
    });
  }
  g.stroke();
  // crisp top & bottom framing rules
  g.lineWidth = Math.max(1.5, pad * 0.55);
  g.beginPath();
  g.moveTo(x0, y + 1);
  g.lineTo(x1, y + 1);
  g.moveTo(x0, y + h - 1);
  g.lineTo(x1, y + h - 1);
  g.stroke();
  g.restore();
}

function drawPalmette(g, cx, cy, scale, col, heartCol = BLACK, flipY = 1) {
  g.save();
  g.translate(cx, cy);
  g.scale(scale, scale * flipY);
  // Twin volute scrolls at base
  g.strokeStyle = col;
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 2, 0);
    g.bezierCurveTo(s * 14, 0, s * 22, -6, s * 18, -14);
    g.bezierCurveTo(s * 14, -20, s * 8, -14, s * 12, -10);
    g.stroke();
  }
  // 7 fan petals radiating upward
  const petals = [-0.95, -0.62, -0.31, 0, 0.31, 0.62, 0.95];
  for (let i = 0; i < petals.length; i++) {
    const a = petals[i];
    const len = i === 3 ? 28 : 26 - Math.abs(i - 3) * 3.5;
    g.save();
    g.translate(0, -6);
    g.rotate(a);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-3.8, -len * 0.65, 0, -len);
    g.quadraticCurveTo(3.8, -len * 0.65, 0, 0);
    g.closePath();
    g.fill();
    g.restore();
  }
  // Heart arch
  g.fillStyle = heartCol;
  g.beginPath();
  g.arc(0, -5, 5.5, PI, 0);
  g.closePath();
  g.fill();
  g.strokeStyle = col;
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

function drawWaveBand(g, x0, x1, y, h, bgCol, fgCol) {
  g.save();
  g.fillStyle = bgCol;
  g.fillRect(x0, y, x1 - x0, h);
  const step = h * 1.45;
  g.fillStyle = fgCol;
  g.beginPath();
  g.moveTo(x0, y + h);
  for (let x = x0; x < x1 + step; x += step) {
    g.lineTo(x, y + h * 0.68);
    g.bezierCurveTo(
      x + step * 0.32, y + h * 0.66,
      x + step * 0.42, y + h * 0.12,
      x + step * 0.72, y + h * 0.14
    );
    g.bezierCurveTo(
      x + step * 0.96, y + h * 0.16,
      x + step * 0.92, y + h * 0.56,
      x + step * 0.66, y + h * 0.52
    );
    g.bezierCurveTo(
      x + step * 0.54, y + h * 0.50,
      x + step * 0.60, y + h * 0.34,
      x + step * 0.72, y + h * 0.34
    );
    g.bezierCurveTo(
      x + step * 0.78, y + h * 0.34,
      x + step * 0.80, y + h * 0.68,
      x + step, y + h * 0.68
    );
  }
  g.lineTo(x1 + step, y + h);
  g.closePath();
  g.fill();
  g.restore();
}

function drawOliveLeaf(c, x, y, len, ang, fill, stroke = INK) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(-len * 0.5, 0);
  c.quadraticCurveTo(0, -len * 0.34, len * 0.5, 0);
  c.quadraticCurveTo(0, len * 0.34, -len * 0.5, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = stroke;
  c.lineWidth = Math.max(1, len * 0.08);
  c.stroke();
  c.beginPath();
  c.moveTo(-len * 0.42, 0);
  c.lineTo(len * 0.4, 0);
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------------------
// Attic Painted Sky Figures: Winged Pegasus & Leaping Stag + Parthenon on Acropolis
// ---------------------------------------------------------------------------
function drawPegasus(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = CLAY;
  g.strokeStyle = INK;
  g.lineWidth = 2.4;
  g.lineJoin = 'round';

  // Rear wing (slightly darker terracotta)
  const wBack = new Path2D();
  wBack.moveTo(-8, -14);
  wBack.bezierCurveTo(-30, -56, -68, -68, -94, -56);
  wBack.bezierCurveTo(-72, -38, -50, -24, -18, -12);
  wBack.closePath();
  g.fillStyle = CLAY_D;
  g.fill(wBack);
  g.stroke(wBack);

  // Body + arched neck + leaping legs
  const body = new Path2D();
  body.moveTo(-48, 8);
  body.bezierCurveTo(-32, -16, 4, -22, 24, -16); // back to shoulder
  body.bezierCurveTo(32, -34, 42, -52, 54, -54); // arched neck
  body.lineTo(66, -42); // muzzle
  body.lineTo(60, -34); // jaw
  body.bezierCurveTo(48, -32, 42, -18, 42, -4); // chest
  // Front leaping legs
  body.lineTo(74, 6);
  body.lineTo(72, 13);
  body.lineTo(40, 8);
  body.lineTo(58, 28);
  body.lineTo(50, 32);
  body.lineTo(28, 12);
  // Belly to hindquarters
  body.bezierCurveTo(4, 16, -24, 14, -44, 16);
  // Hind legs stretched back
  body.lineTo(-74, 34);
  body.lineTo(-78, 26);
  body.lineTo(-52, 10);
  body.lineTo(-82, 14);
  body.lineTo(-80, 6);
  body.closePath();
  g.fillStyle = CLAY;
  g.fill(body);
  g.stroke(body);

  // Flowing tail
  g.fillStyle = CLAY_L;
  g.beginPath();
  g.moveTo(-48, 8);
  g.bezierCurveTo(-74, 0, -96, 10, -108, 26);
  g.bezierCurveTo(-88, 22, -68, 18, -46, 14);
  g.closePath();
  g.fill();
  g.stroke();

  // Front sculpted Attic wing with incised feather tips
  const wing = new Path2D();
  wing.moveTo(8, -12);
  wing.bezierCurveTo(-10, -58, -48, -82, -84, -74);
  wing.bezierCurveTo(-72, -54, -60, -40, -76, -32);
  wing.bezierCurveTo(-50, -24, -34, -14, -42, -6);
  wing.bezierCurveTo(-20, -6, -4, -4, 8, -12);
  wing.closePath();
  g.fillStyle = CLAY_L;
  g.fill(wing);
  g.stroke(wing);

  // Incised red-figure feather vanes & anatomy lines
  g.save();
  g.clip(wing);
  g.strokeStyle = INK;
  g.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    g.beginPath();
    g.moveTo(4 - u * 18, -12 - u * 8);
    g.quadraticCurveTo(-24 - u * 28, -44 - u * 18, -76 + u * 26, -68 + u * 54);
    g.stroke();
  }
  g.restore();

  // Incised eye, bridle, mane & rib musculature
  g.strokeStyle = INK;
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(42, -46); g.quadraticCurveTo(32, -34, 28, -18); // mane edge
  g.moveTo(12, 4); g.quadraticCurveTo(-4, 6, -18, 2); // flank line
  g.moveTo(26, -8); g.quadraticCurveTo(22, 2, 16, 8); // shoulder curve
  g.stroke();
  g.fillStyle = INK;
  g.beginPath();
  g.arc(54, -46, 2.2, 0, TAU);
  g.fill();
  g.restore();
}

function drawRunningStag(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = CLAY;
  g.strokeStyle = INK;
  g.lineWidth = 2.2;
  g.lineJoin = 'round';

  const stag = new Path2D();
  stag.moveTo(-44, 6);
  stag.bezierCurveTo(-24, -14, 10, -16, 28, -10);
  stag.bezierCurveTo(36, -24, 44, -38, 52, -42);
  stag.lineTo(66, -34);
  stag.lineTo(62, -28);
  stag.bezierCurveTo(48, -26, 44, -12, 42, -2);
  // Bounding front legs
  stag.lineTo(70, 12);
  stag.lineTo(65, 18);
  stag.lineTo(36, 8);
  stag.lineTo(48, 28);
  stag.lineTo(41, 30);
  stag.lineTo(24, 12);
  // Belly + bounding hind legs
  stag.bezierCurveTo(4, 16, -20, 14, -40, 14);
  stag.lineTo(-70, 30);
  stag.lineTo(-74, 24);
  stag.lineTo(-48, 8);
  stag.lineTo(-74, 10);
  stag.lineTo(-72, 3);
  stag.closePath();
  g.fill(stag);
  g.stroke(stag);

  // Branching Attic antlers
  g.strokeStyle = CLAY_HI;
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(49, -40);
  g.bezierCurveTo(44, -60, 28, -70, 16, -68);
  g.moveTo(40, -56); g.lineTo(46, -70);
  g.moveTo(31, -64); g.lineTo(34, -76);
  g.moveTo(52, -40);
  g.bezierCurveTo(54, -56, 66, -64, 76, -60);
  g.moveTo(60, -56); g.lineTo(62, -70);
  g.stroke();

  // Added white-slip Attic fawn spots + eye
  g.fillStyle = IVORY;
  for (const [sx, sy] of [[-18, -2], [-6, -5], [6, -3], [-10, 4], [2, 3]]) {
    g.beginPath();
    g.arc(sx, sy, 2.2, 0, TAU);
    g.fill();
  }
  g.fillStyle = INK;
  g.beginPath();
  g.arc(54, -36, 2, 0, TAU);
  g.fill();
  g.restore();
}

function drawParthenon(g, cx, baseY, w, h) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  g.save();
  // 3-stepped stylobate
  for (let i = 0; i < 3; i++) {
    const sw = w + (2 - i) * 18;
    const sy = baseY - (i + 1) * 10;
    g.fillStyle = i === 2 ? CLAY_L : CLAY;
    g.fillRect(cx - sw / 2, sy, sw, 11);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.strokeRect(cx - sw / 2, sy, sw, 11);
  }
  const colBot = baseY - 30;
  const colTop = baseY - h * 0.72;
  const colH = colBot - colTop;
  // Dark interior cella recess behind columns
  g.fillStyle = '#22120b';
  g.fillRect(x0 + 16, colTop, w - 32, colH);

  // 6 Fluted Doric Columns
  const nCols = 6;
  for (let i = 0; i < nCols; i++) {
    const ux = lerp(x0 + 18, x1 - 18, i / (nCols - 1));
    const botW = 24;
    const topW = 19;
    const col = new Path2D();
    col.moveTo(ux - botW / 2, colBot);
    col.lineTo(ux - topW / 2, colTop + 10);
    col.lineTo(ux + topW / 2, colTop + 10);
    col.lineTo(ux + botW / 2, colBot);
    col.closePath();
    const cg = g.createLinearGradient(ux - botW / 2, 0, ux + botW / 2, 0);
    cg.addColorStop(0, CLAY_D);
    cg.addColorStop(0.55, CLAY);
    cg.addColorStop(0.85, CLAY_L);
    cg.addColorStop(1, CLAY_D);
    g.fillStyle = cg;
    g.fill(col);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.stroke(col);
    // Vertical flutes
    g.strokeStyle = 'rgba(18, 10, 6, 0.65)';
    g.lineWidth = 1.2;
    for (const k of [-0.32, 0, 0.32]) {
      g.beginPath();
      g.moveTo(ux + k * topW, colTop + 12);
      g.lineTo(ux + k * botW, colBot - 2);
      g.stroke();
    }
    // Echinus + abacus capital
    g.fillStyle = CLAY_L;
    g.beginPath();
    g.moveTo(ux - topW / 2 - 4, colTop);
    g.lineTo(ux + topW / 2 + 4, colTop);
    g.lineTo(ux + topW / 2, colTop + 10);
    g.lineTo(ux - topW / 2, colTop + 10);
    g.closePath();
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1.8;
    g.stroke();
  }

  // Entablature: architrave + triglyph/metope frieze
  const entH = 34;
  const entY = colTop - entH;
  g.fillStyle = CLAY;
  g.fillRect(x0 - 4, entY, w + 8, entH);
  g.strokeStyle = INK;
  g.lineWidth = 2.2;
  g.strokeRect(x0 - 4, entY, w + 8, entH);
  // Triglyphs along upper frieze
  for (let x = x0 + 6; x < x1 - 10; x += 26) {
    g.fillStyle = INK;
    g.fillRect(x, entY + 3, 12, 14);
    g.fillStyle = CLAY_HI;
    g.fillRect(x + 3, entY + 5, 2, 10);
    g.fillRect(x + 7, entY + 5, 2, 10);
  }
  g.beginPath();
  g.moveTo(x0 - 4, entY + 19);
  g.lineTo(x1 + 4, entY + 19);
  g.stroke();

  // Triangular Pediment with tympanum & apex palmette acroterion
  const pedH = h * 0.24;
  const ped = new Path2D();
  ped.moveTo(x0 - 16, entY);
  ped.lineTo(cx, entY - pedH);
  ped.lineTo(x1 + 16, entY);
  ped.closePath();
  g.fillStyle = CLAY_L;
  g.fill(ped);
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.stroke(ped);
  // Dark recessed tympanum with golden relief hints
  const tymp = new Path2D();
  tymp.moveTo(x0 + 14, entY - 6);
  tymp.lineTo(cx, entY - pedH + 12);
  tymp.lineTo(x1 - 14, entY - 6);
  tymp.closePath();
  g.fillStyle = '#24120a';
  g.fill(tymp);
  g.stroke(tymp);
  // Relief chariot/statues silhouette in tympanum
  g.fillStyle = CLAY_HI;
  for (const [dx, hh] of [[-44, 12], [-22, 18], [0, 24], [22, 18], [44, 12]]) {
    g.beginPath();
    g.ellipse(cx + dx, entY - 8 - hh * 0.45, 5, hh * 0.45, 0, 0, TAU);
    g.fill();
  }
  // Acroteria palmettes at apex & corners
  drawPalmette(g, cx, entY - pedH + 2, 0.72, CLAY_HI, BLACK);
  drawPalmette(g, x0 - 14, entY + 1, 0.42, CLAY_L, BLACK);
  drawPalmette(g, x1 + 14, entY + 1, 0.42, CLAY_L, BLACK);
  g.restore();
}

function drawCypress(g, x, baseY, h, col = '#2a160e') {
  g.save();
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x, baseY - h);
  g.bezierCurveTo(x - h * 0.16, baseY - h * 0.6, x - h * 0.18, baseY - h * 0.2, x - 4, baseY);
  g.lineTo(x + 4, baseY);
  g.bezierCurveTo(x + h * 0.18, baseY - h * 0.2, x + h * 0.16, baseY - h * 0.6, x, baseY - h);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(214, 104, 50, 0.45)';
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

// ---------------------------------------------------------------------------
// Static background (cached once)
// ---------------------------------------------------------------------------
const MOON = { x: 825, y: 525 };

const bg = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // Deep Attic obsidian-black ceramic glaze
  const sky = g.createLinearGradient(0, 0, W, 0);
  sky.addColorStop(0, '#0d0907');
  sky.addColorStop(0.18, '#17110d');
  sky.addColorStop(0.5, '#120d0a');
  sky.addColorStop(0.84, '#1b140f');
  sky.addColorStop(1, '#0b0806');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // Subtle curved amphora belly ceramic glaze specular highlight (left & right vertical gloss)
  const glossL = g.createLinearGradient(140, 0, 310, 0);
  glossL.addColorStop(0, 'rgba(255, 226, 185, 0)');
  glossL.addColorStop(0.5, 'rgba(255, 214, 168, 0.055)');
  glossL.addColorStop(1, 'rgba(255, 226, 185, 0)');
  g.fillStyle = glossL;
  g.fillRect(140, 0, 170, H);

  const glossR = g.createLinearGradient(790, 0, 960, 0);
  glossR.addColorStop(0, 'rgba(255, 220, 170, 0)');
  glossR.addColorStop(0.5, 'rgba(255, 210, 160, 0.075)');
  glossR.addColorStop(1, 'rgba(255, 220, 170, 0)');
  g.fillStyle = glossR;
  g.fillRect(790, 0, 170, H);

  // Warm lunar halo behind the upper-right crescent moon
  const mh = g.createRadialGradient(MOON.x, MOON.y, 12, MOON.x, MOON.y, 260);
  mh.addColorStop(0, 'rgba(244, 196, 136, 0.28)');
  mh.addColorStop(0.45, 'rgba(214, 104, 50, 0.11)');
  mh.addColorStop(1, 'rgba(214, 104, 50, 0)');
  g.fillStyle = mh;
  g.fillRect(MOON.x - 260, MOON.y - 260, 520, 520);

  // Subtle top red-figure necklace band above visible badge zone (world y 330..356)
  g.strokeStyle = 'rgba(214, 104, 50, 0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 360);
  g.lineTo(W, 360);
  g.stroke();

  // Painted Attic stars & 8-ray rosettes (keeping badge zone x:400..695, y:405..475 calm)
  const rnd = mulberry32(500);
  for (let i = 0; i < 62; i++) {
    const sx = 90 + rnd() * 900;
    const sy = 365 + rnd() * 440;
    if (sx > 385 && sx < 705 && sy < 495) continue;
    if (Math.hypot(sx - MOON.x, sy - MOON.y) < 90) continue;
    const r = 1.6 + rnd() * 2.6;
    if (r > 3.4) {
      drawSparkle(g, sx, sy, r * 2.4, CLAY_HI, 0.85);
      g.fillStyle = IVORY;
      g.beginPath();
      g.arc(sx, sy, r * 0.45, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = rnd() > 0.45 ? 'rgba(243, 229, 203, 0.8)' : 'rgba(236, 147, 88, 0.75)';
      g.beginPath();
      g.arc(sx, sy, r, 0, TAU);
      g.fill();
    }
  }

  // Archaic Greek Crescent Moon (added white slip + terracotta rim)
  g.save();
  const moonP = new Path2D();
  moonP.arc(MOON.x, MOON.y, 48, 0.35, PI * 1.62, false);
  moonP.arc(MOON.x - 20, MOON.y - 8, 40, PI * 1.48, 0.48, true);
  moonP.closePath();
  const mg = g.createLinearGradient(MOON.x - 10, MOON.y - 45, MOON.x + 45, MOON.y + 45);
  mg.addColorStop(0, IVORY);
  mg.addColorStop(1, CLAY_HI);
  g.fillStyle = mg;
  g.fill(moonP);
  g.strokeStyle = CLAY;
  g.lineWidth = 2.4;
  g.stroke(moonP);
  g.restore();

  // Painted Red-Figure Narrative Sky Frieze: Winged Pegasus & Leaping Stag
  drawPegasus(g, 305, 625, 1.05);
  drawRunningStag(g, 760, 680, 0.92);

  // Subtle incised terracotta divider & decorative dots below the celestial frieze
  g.strokeStyle = 'rgba(214, 104, 50, 0.32)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 764);
  g.lineTo(W, 764);
  g.stroke();
  g.fillStyle = 'rgba(236, 147, 88, 0.45)';
  for (let x = 24; x < W; x += 28) {
    g.beginPath();
    g.arc(x, 773, 2.2, 0, TAU);
    g.fill();
  }

  // Far Aegean hills silhouette (subtle dark terracotta-umber glow)
  const farHill = polyPath([
    [-20, 1260], [-20, 1080], [160, 1020], [340, 1060], [560, 1110],
    [760, 1030], [950, 995], [1100, 1040], [1100, 1260],
  ]);
  g.fillStyle = '#21130c';
  g.fill(farHill);
  g.strokeStyle = 'rgba(214, 104, 50, 0.35)';
  g.lineWidth = 2;
  g.stroke(farHill);

  // Acropolis rocky crag on the left supporting the Parthenon
  const cragL = polyPath([
    [-20, 1280], [-20, 1070], [110, 1042], [295, 1038], [462, 1054],
    [520, 1120], [560, 1280],
  ]);
  const cgL = g.createLinearGradient(0, 1030, 0, 1280);
  cgL.addColorStop(0, '#3a1d11');
  cgL.addColorStop(1, '#1a0e09');
  g.fillStyle = cgL;
  g.fill(cragL);
  g.strokeStyle = CLAY_D;
  g.lineWidth = 2.4;
  g.stroke(cragL);
  // Incised rock contour lines on the Acropolis cliff
  g.save();
  g.clip(cragL);
  g.strokeStyle = 'rgba(214, 104, 50, 0.28)';
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(40 + i * 75, 1050);
    g.quadraticCurveTo(20 + i * 75, 1120, 65 + i * 70, 1210);
    g.stroke();
  }
  g.restore();

  // Monumental Doric Parthenon on the Acropolis ridge (left-mid)
  drawParthenon(g, 290, 1050, 290, 196);

  // Smaller Temple of Athena Nike on far-right ridge
  const cragR = polyPath([
    [820, 1260], [860, 1120], [960, 1075], [1100, 1085], [1100, 1260],
  ]);
  g.fillStyle = '#2d160d';
  g.fill(cragR);
  g.strokeStyle = CLAY_D;
  g.lineWidth = 2;
  g.stroke(cragR);
  drawParthenon(g, 975, 1084, 176, 124);

  // Classical Greek cypress trees along the ridge (keeping behind Santa's head clear & dark!)
  drawCypress(g, 134, 1068, 96, '#2a150c');
  drawCypress(g, 488, 1110, 82, '#22110a');
  drawCypress(g, 872, 1126, 78, '#26130b');

  // Atmospheric warm glaze mist along the temple valley floor
  const mist = g.createLinearGradient(0, 1130, 0, 1275);
  mist.addColorStop(0, 'rgba(18, 13, 10, 0)');
  mist.addColorStop(1, 'rgba(142, 54, 22, 0.26)');
  g.fillStyle = mist;
  g.fillRect(0, 1130, W, 150);

  // Foreground Roof: Classical Corinthian Terracotta Temple Roof + Greek Wave Cornice
  const roof = new Path2D();
  roof.moveTo(-20, roofYAt(-20) - 4);
  roof.lineTo(W + 20, roofYAt(W + 20) - 4);
  roof.lineTo(W + 20, H + 40);
  roof.lineTo(-20, H + 40);
  roof.closePath();

  g.save();
  g.clip(roof);
  const rg = g.createLinearGradient(0, 1220, 0, H);
  rg.addColorStop(0, '#5a2613');
  rg.addColorStop(0.45, '#34160b');
  rg.addColorStop(1, '#140b07');
  g.fillStyle = rg;
  g.fillRect(-20, 1160, W + 40, H - 1100);

  // Pan-and-cover terracotta roof tile channels running down from the ridge
  for (let x = -20; x < W + 40; x += 52) {
    const ty = roofYAt(x) + 46;
    const tg = g.createLinearGradient(x - 14, 0, x + 14, 0);
    tg.addColorStop(0, '#3a180c');
    tg.addColorStop(0.35, '#a84a22');
    tg.addColorStop(0.65, '#d66832');
    tg.addColorStop(1, '#2a1108');
    g.fillStyle = tg;
    g.fillRect(x - 13, ty, 26, H - ty + 40);
    g.strokeStyle = INK;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(x - 13, ty); g.lineTo(x - 13, H + 40);
    g.moveTo(x + 13, ty); g.lineTo(x + 13, H + 40);
    g.stroke();
    // Horizontal overlapping tile steps
    g.strokeStyle = 'rgba(16, 8, 4, 0.72)';
    g.lineWidth = 2;
    for (let y = ty + 48; y < H + 20; y += 56) {
      g.beginPath();
      g.moveTo(x - 26, y);
      g.lineTo(x + 26, y);
      g.stroke();
    }
  }
  // Ambient depth darkening toward bottom
  const botSh = g.createLinearGradient(0, 1460, 0, H);
  botSh.addColorStop(0, 'rgba(14, 8, 5, 0)');
  botSh.addColorStop(1, 'rgba(14, 8, 5, 0.76)');
  g.fillStyle = botSh;
  g.fillRect(0, 1460, W, H - 1460);
  g.restore();

  // Sloped Attic Temple Cornice & Running Wave Band along the roofline
  g.save();
  g.translate(0, roofYAt(0) - 6);
  g.transform(1, SLOPE, 0, 1, 0, 0);
  // Top terracotta ledge
  const ledgeG = g.createLinearGradient(0, 0, 0, 22);
  ledgeG.addColorStop(0, CLAY_HI);
  ledgeG.addColorStop(1, CLAY);
  g.fillStyle = ledgeG;
  g.fillRect(-30, 0, W + 60, 20);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.strokeRect(-30, 0, W + 60, 20);
  // Running wave scroll band directly underneath
  drawWaveBand(g, -30, W + 30, 20, 28, BLACK, CLAY);
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-30, 48);
  g.lineTo(W + 30, 48);
  g.stroke();
  // Little terracotta palmette antefixes along the roof edge
  for (let x = 24; x < W; x += 104) {
    drawPalmette(g, x, 2, 0.48, CLAY_L, BLACK);
  }
  g.restore();

  // Multiply ceramic grain subtly over entire static background
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.45;
  g.fillStyle = g.createPattern(clayGrain(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.28;
  g.fillStyle = g.createPattern(kilnCraq(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return c;
});

// ---------------------------------------------------------------------------
// Chimney: Fluted Doric Marble/Terracotta Column-Altar matching CHIM exactly
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const bw = CHIM.bodyW;
  const x0 = ox - bw / 2;
  const x1 = x0 + bw;

  // Base terracotta-marble shaft
  const baseG = g.createLinearGradient(x0, 0, x1, 0);
  baseG.addColorStop(0, '#6e2c14');
  baseG.addColorStop(0.25, '#b65428');
  baseG.addColorStop(0.62, '#e2884c');
  baseG.addColorStop(0.86, '#f0b878');
  baseG.addColorStop(1, '#7c3218');
  g.fillStyle = baseG;
  g.fillRect(x0, 0, bw, 860);

  // 7 Classical Concave Doric Flutes
  const nFlutes = 7;
  const fw = bw / nFlutes;
  for (let i = 0; i < nFlutes; i++) {
    const fx = x0 + i * fw;
    const fg = g.createLinearGradient(fx, 0, fx + fw, 0);
    fg.addColorStop(0, 'rgba(20, 10, 6, 0.65)');
    fg.addColorStop(0.25, 'rgba(255, 224, 180, 0.20)');
    fg.addColorStop(0.55, 'rgba(214, 104, 50, 0.05)');
    fg.addColorStop(0.88, 'rgba(30, 12, 6, 0.45)');
    fg.addColorStop(1, 'rgba(255, 232, 194, 0.45)');
    g.fillStyle = fg;
    g.fillRect(fx, 44, fw, 816);

    // Arched flute top + crisp black arris line
    g.strokeStyle = INK;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(fx, 860);
    g.lineTo(fx, 58);
    g.arc(fx + fw / 2, 58, fw / 2, PI, 0, false);
    g.lineTo(fx + fw, 860);
    g.stroke();
  }

  // Classical Attic necking collar (egg-and-dart + black slip band) right below the capital
  g.fillStyle = BLACK;
  g.fillRect(x0, 0, bw, 44);
  for (let x = x0 + 10; x < x1 - 6; x += 22) {
    g.fillStyle = CLAY_L;
    g.beginPath();
    g.ellipse(x + 6, 18, 8, 12, 0, 0, TAU);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = IVORY;
    g.beginPath();
    g.moveTo(x + 17, 8);
    g.lineTo(x + 15, 32);
    g.lineTo(x + 19, 32);
    g.closePath();
    g.fill();
  }
  // Astragal gold fillet
  g.fillStyle = GOLD;
  g.fillRect(x0, 36, bw, 8);
  g.strokeStyle = INK;
  g.lineWidth = 2.2;
  g.strokeRect(x0, 0, bw, 44);

  // Sacred Red-Figure Medallion Plaque inlaid on the altar shaft (Olympic laurel wreath + amphora)
  const my = 212;
  g.fillStyle = BLACK;
  g.beginPath();
  g.arc(ox, my, 58, 0, TAU);
  g.fill();
  g.strokeStyle = CLAY_HI;
  g.lineWidth = 4;
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(ox, my, 62, 0, TAU);
  g.stroke();
  // Golden olive wreath inside medallion
  for (let i = 0; i < 12; i++) {
    const a = -PI * 0.8 + (i / 11) * PI * 1.6;
    drawOliveLeaf(g, ox + Math.cos(a) * 44, my + Math.sin(a) * 44, 15, a + PI / 2, i % 2 ? GOLD : CLAY_L);
  }
  // Tiny terracotta amphora silhouette in center of medallion
  g.fillStyle = CLAY_HI;
  g.beginPath();
  g.moveTo(ox - 10, my - 26); g.lineTo(ox + 10, my - 26);
  g.lineTo(ox + 7, my - 14);
  g.bezierCurveTo(ox + 22, my - 6, ox + 20, my + 16, ox + 7, my + 24);
  g.lineTo(ox + 12, my + 30); g.lineTo(ox - 12, my + 30); g.lineTo(ox - 7, my + 24);
  g.bezierCurveTo(ox - 20, my + 16, ox - 22, my - 6, ox - 7, my - 14);
  g.closePath();
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.stroke();

  // Horizontal directional chiaroscuro + top shadow under capital
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(x0, 0, x1, 0);
  sh.addColorStop(0, 'rgba(14, 6, 4, 0.42)');
  sh.addColorStop(0.55, 'rgba(14, 6, 4, 0.05)');
  sh.addColorStop(1, 'rgba(255, 224, 178, 0.14)');
  g.fillStyle = sh;
  g.fillRect(x0, 0, bw, 860);
  const topSh = g.createLinearGradient(0, 0, 0, 32);
  topSh.addColorStop(0, 'rgba(10, 5, 3, 0.65)');
  topSh.addColorStop(1, 'rgba(10, 5, 3, 0)');
  g.fillStyle = topSh;
  g.fillRect(x0, 0, bw, 32);
  g.globalCompositeOperation = 'source-over';

  multiplyAtop(g, g.createPattern(clayGrain(), 'repeat'), 0.42);
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  // Doric altar top surface
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#964320');
  tg.addColorStop(0.6, '#d9783e');
  tg.addColorStop(1, '#f0be82');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke(P.topFace);

  // Dark altar hearth mouth + Olympic flame glow
  ctx.fillStyle = '#120804';
  ctx.fill(P.opening);
  const flick = 0.88 + 0.12 * Math.sin(t * 11.5) + 0.06 * Math.sin(t * 25.3);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? (1 - imp) * 0.9 : 0;

  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 10, 4, CHIM.cx, CHIM.cy + 10, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(255, 224, 128, ${Math.min(1, (0.85 + boost) * flick)})`);
  og.addColorStop(0.55, `rgba(236, 118, 42, ${Math.min(1, (0.62 + boost * 0.5) * flick)})`);
  og.addColorStop(1, 'rgba(120, 30, 8, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke(P.opening);

  radialGlow(ctx, CHIM.cx, CHIM.cy - 10, 230, '255,176,78', (0.38 + boost * 0.65) * flick, 'lighter');

  // Stylized Attic spiral incense wisps rising from the altar
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.28 + i / 3) % 1;
    const wx = CHIM.cx + Math.sin(t * 1.1 + i * 2.1) * 24 + age * 28;
    const wy = CHIM.cy - 28 - age * 280;
    const alpha = 0.34 * (1 - age) * smooth(age * 6);
    ctx.save();
    ctx.strokeStyle = `rgba(243, 229, 203, ${alpha})`;
    ctx.lineWidth = 3.2 - age * 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a < TAU * 1.15; a += 0.28) {
      const r = 5 + a * 3.8 + age * 16;
      const px = wx + Math.cos(a + t * 1.2) * r;
      const py = wy + Math.sin(a + t * 1.2) * r * 0.55;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 1);

  // Near half of the top capital ring
  const ng = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  ng.addColorStop(0, '#b5562a');
  ng.addColorStop(0.65, '#e89658');
  ng.addColorStop(1, '#f4c68e');
  ctx.fillStyle = ng;
  ctx.fill(P.nearRing, 'evenodd');

  // Crown front face: Doric Abacus with Greek Key Meander (回纹) band!
  ctx.save();
  ctx.clip(P.frontFace);
  const fg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  fg.addColorStop(0, '#8a3718');
  fg.addColorStop(0.55, '#d66832');
  fg.addColorStop(1, '#ec9a5e');
  ctx.fillStyle = fg;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy - 20, CHIM.rx * 2, 90);
  drawMeander(ctx, CHIM.cx - CHIM.rx - 10, CHIM.cx + CHIM.rx + 10, CHIM.faceBottom - 36, 30, BLACK, CLAY_HI);
  // Subtle curved lip bevel shading
  const lipSh = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  lipSh.addColorStop(0, 'rgba(255, 232, 194, 0.22)');
  lipSh.addColorStop(0.4, 'rgba(0, 0, 0, 0)');
  lipSh.addColorStop(1, 'rgba(14, 6, 4, 0.35)');
  ctx.fillStyle = lipSh;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy - 10, CHIM.rx * 2, 80);
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke(P.frontFace);
  ctx.beginPath();
  ctx.moveTo(CHIM.bodyX0, CHIM.faceBottom);
  ctx.lineTo(CHIM.bodyX0, H + 50);
  ctx.moveTo(CHIM.bodyX0 + CHIM.bodyW, CHIM.faceBottom);
  ctx.lineTo(CHIM.bodyX0 + CHIM.bodyW, H + 50);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Amphora Sack (matching STAGE.sack footprint with Attic handles & wave band)
// ---------------------------------------------------------------------------
const SACK_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 22,
  lightOff: 8,
  line: INK,
  lineW: 3.8,
  fold: { color: 'rgba(18, 10, 6, 0.55)', width: 2.6 },
  slots: {
    body: { fill: CLAY, shade: CLAY_D, light: CLAY_L },
    frill: { fill: '#241711', shade: BLACK, light: '#4a3123' },
    tie: { fill: GOLD, shade: '#9e681c', light: '#fae08a' },
    patch: { fill: BLACK, shade: BLACK },
  },
};

function drawAmphoraSack(ctx) {
  const sx = STAGE.sack.x;
  const sy = roofYAt(sx) + 12;
  contactShadow(ctx, sx + 6, sy + 2, 108, 18, '8,4,2', 0.65);

  // Twin curved Attic amphora loop handles behind the neck/shoulders
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx + s * 22, sy - 148);
    ctx.bezierCurveTo(sx + s * 98, sy - 166, sx + s * 108, sy - 98, sx + s * 72, sy - 82);
    ctx.stroke();
    ctx.strokeStyle = CLAY_L;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 17;
  }
  ctx.restore();

  const sack = buildSack(sx, sy, 1.0);
  paintSack(ctx, sack, SACK_MAT);

  // Decorate amphora belly with crisp Attic Greek wave band & red-figure palmette
  ctx.save();
  ctx.clip(sack.body.path);
  drawWaveBand(ctx, sx - 110, sx + 110, sy - 116, 20, BLACK, CLAY_HI);
  drawMeander(ctx, sx - 110, sx + 110, sy - 34, 18, BLACK, CLAY_L);
  // Subtle ceramic gloss streak on right shoulder
  ctx.fillStyle = 'rgba(255, 236, 200, 0.22)';
  ctx.beginPath();
  ctx.ellipse(sx + 46, sy - 76, 12, 34, -0.22, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.stroke(sack.body.path);

  // Red-figure palmette emblem on the black patch
  drawPalmette(ctx, sack.patch.c.x, sack.patch.c.y + 10, 0.65, CLAY_HI, BLACK);
}

// ---------------------------------------------------------------------------
// Santa Material — Authentic Attic Red-Figure Hero
// ---------------------------------------------------------------------------
const DRAPERY_TORSO = (() => {
  const p = new Path2D();
  // Classical draped Greek chiton / himation diagonal folds across torso
  p.moveTo(-48, -152); p.bezierCurveTo(-24, -108, 12, -80, 48, -56);
  p.moveTo(-58, -124); p.bezierCurveTo(-26, -86, 10, -60, 46, -42);
  p.moveTo(-64, -92);  p.bezierCurveTo(-28, -62, 6, -44, 42, -32);
  p.moveTo(-56, -8);   p.bezierCurveTo(-22, 6, 18, 12, 56, 4);
  p.moveTo(-48, 14);   p.bezierCurveTo(-14, 24, 22, 26, 62, 18);
  return p;
})();

const BEARD_SPIRALS = (() => {
  const p = new Path2D();
  p.moveTo(-36, 12); p.bezierCurveTo(-40, 46, -32, 74, -18, 92);
  p.moveTo(-14, 28); p.bezierCurveTo(-18, 60, -8, 86, 6, 106);
  p.moveTo(22, 32);  p.bezierCurveTo(28, 62, 22, 88, 12, 108);
  p.moveTo(48, 36);  p.bezierCurveTo(54, 56, 46, 76, 36, 88);
  return p;
})();

const SANTA_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 12,
  lightOff: 5,
  line: INK,
  lineW: 3.8,
  slots: {
    coat: { fill: MILTOS, shade: MILTOS_D, light: CLAY_L },
    sleeve: { fill: MILTOS, shade: MILTOS_D, light: CLAY_L },
    sleeveBack: { fill: '#882814', shade: '#4c1408' },
    hat: { fill: MILTOS, shade: MILTOS_D, light: CLAY_L },
    pants: { fill: '#963218', shade: '#56190a' },
    pantsBack: { fill: '#6e2210', shade: '#3c1006' },
    fur: { fill: IVORY, shade: IVORY_D, light: '#fff9ec' },
    furBack: { fill: '#d6c4a0', shade: '#9e8a68' },
    beard: { fill: IVORY, shade: IVORY_D, light: '#fff9ec', shadeOff: 10 },
    skin: { fill: CLAY_L, shade: CLAY_D, light: CLAY_HI },
    cheek: { fill: 'rgba(184, 60, 32, 0.32)', line: null },
    nose: { fill: CLAY, shade: CLAY_D, light: CLAY_HI, lineW: 3 },
    mouth: { fill: '#4a140a', line: null },
    eye: { fill: INK },
    boot: { fill: '#221610', shade: BLACK, light: '#4d3222' },
    bootTop: { fill: CLAY, shade: CLAY_D, light: CLAY_HI },
    sole: { fill: BLACK, line: null },
    mitten: { fill: '#2a1c14', shade: BLACK, light: '#5c3c28' },
    mittenBack: { fill: '#1c120d', shade: BLACK },
    belt: { fill: BLACK, shade: BLACK, line: CLAY_HI, lineW: 2 },
    buckle: { fill: GOLD, shade: '#9c681c', light: '#ffea9c', lineW: 2.8 },
  },
  paintPart(ctx, name, part) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (e.open > 0.2) {
        // Authentic Attic red-figure classical almond profile eye
        const o = e.open;
        const al = new Path2D();
        al.moveTo(-9, 1);
        al.quadraticCurveTo(0, -8.5 * o, 10, 0);
        al.quadraticCurveTo(1, 7.2 * o, -9, 1);
        ctx.fillStyle = IVORY;
        ctx.fill(al);
        ctx.save();
        ctx.clip(al);
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(2.4, -0.4, 4.8, 0, TAU);
        ctx.fill();
        ctx.fillStyle = IVORY;
        ctx.beginPath();
        ctx.arc(3.6, -2.0, 1.7, 0, TAU);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.stroke(al);
        // Incised upper eyelid crease
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8, -3.5 * o);
        ctx.quadraticCurveTo(0, -11.5 * o, 9, -3.5 * o);
        ctx.stroke();
      } else {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-8, 3);
          ctx.quadraticCurveTo(0, -7, 8, 3);
        } else {
          ctx.moveTo(-8, 1);
          ctx.quadraticCurveTo(0, 5, 8, 0);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    if (name === 'torso') {
      ctx.save();
      ctx.clip(part.path);
      // Draped Greek chiton folds
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.stroke(xf(DRAPERY_TORSO, S.torsoM));
      // Subtle diluted-glaze ochre inner highlight lines alongside folds
      ctx.strokeStyle = 'rgba(244, 196, 136, 0.44)';
      ctx.lineWidth = 1.5;
      ctx.stroke(shiftPath(xf(DRAPERY_TORSO, S.torsoM), 2.5, -2.5));
      ctx.restore();
    } else if (name === 'armFront') {
      // Draped chiton sleeve folds flowing gracefully along the sleeve arc
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(14, 9, 7, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(part.c.x - 56, part.c.y - 26);
      ctx.quadraticCurveTo(part.c.x - 4, part.c.y + 8, part.c.x + 56, part.c.y - 20);
      ctx.moveTo(part.c.x - 48, part.c.y - 10);
      ctx.quadraticCurveTo(part.c.x + 2, part.c.y + 22, part.c.x + 62, part.c.y - 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(244, 196, 136, 0.36)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(part.c.x - 54, part.c.y - 29);
      ctx.quadraticCurveTo(part.c.x - 4, part.c.y + 5, part.c.x + 56, part.c.y - 23);
      ctx.stroke();
      ctx.restore();
    } else if (name === 'hat') {
      // Incised Phrygian/Attic cap crease contours
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(14, 9, 7, 0.68)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(part.c.x - 36, part.c.y + 6);
      ctx.quadraticCurveTo(part.c.x + 2, part.c.y - 10, part.c.x + 34, part.c.y + 12);
      ctx.moveTo(part.c.x - 24, part.c.y - 14);
      ctx.quadraticCurveTo(part.c.x + 6, part.c.y - 24, part.c.x + 28, part.c.y - 4);
      ctx.stroke();
      ctx.restore();
    } else if (name === 'hem' || name === 'strip') {
      // Attic Greek key dot-and-fret trim on fur hem/strip
      ctx.save();
      ctx.clip(part.path);
      if (part.clip) ctx.clip(S.parts[part.clip].path);
      ctx.strokeStyle = CLAY_D;
      ctx.lineWidth = 2.2;
      ctx.stroke(shiftPath(part.path, 0, 5));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.stroke(shiftPath(part.path, 0, 9));
      ctx.setLineDash([]);
      ctx.restore();
    } else if (name === 'belt') {
      // Greek key dots along the black-glaze waist belt
      ctx.save();
      ctx.clip(S.parts.torso.path);
      ctx.clip(part.path);
      ctx.transform(S.torsoM.a, S.torsoM.b, S.torsoM.c, S.torsoM.d, S.torsoM.e, S.torsoM.f);
      drawMeander(ctx, -110, 110, -33, 20, BLACK, GOLD);
      ctx.restore();
    } else if (name === 'brim') {
      // Golden Olive-Laurel Wreath Crown (月桂冠) woven gracefully across Santa's hat brim!
      ctx.save();
      ctx.transform(S.headM.a, S.headM.b, S.headM.c, S.headM.d, S.headM.e, S.headM.f);
      for (let i = 0; i < 9; i++) {
        const u = i / 8;
        const lx = lerp(-52, 46, u);
        const ly = -43 + Math.sin(u * PI) * 4.5;
        const tilt = lerp(-0.5, 0.32, u);
        drawOliveLeaf(ctx, lx, ly - 4.5, 18, tilt - 0.30, i % 2 ? GOLD : OLIVE, INK);
        drawOliveLeaf(ctx, lx + 3, ly + 4.5, 17, tilt + 0.32, i % 2 ? OLIVE : CLAY_HI, INK);
      }
      // Small crimson & gold laurel berries
      for (const [bx, by] of [[-32, -43], [-4, -41], [24, -42], [42, -44]]) {
        ctx.fillStyle = MILTOS;
        ctx.beginPath();
        ctx.arc(bx, by, 3.4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    } else if (name === 'beard') {
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.strokeStyle = 'rgba(142, 54, 22, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke(xf(BEARD_SPIRALS, S.headM));
      ctx.restore();
    } else if (name === 'mustache') {
      ctx.save();
      ctx.clip(part.path);
      ctx.transform(S.headM.a, S.headM.b, S.headM.c, S.headM.d, S.headM.e, S.headM.f);
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.65)';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(30, 19); ctx.quadraticCurveTo(50, 14, 68, 10);
      ctx.moveTo(32, 25); ctx.quadraticCurveTo(50, 25, 66, 18);
      ctx.moveTo(2, 20);  ctx.quadraticCurveTo(14, 20, 26, 22);
      ctx.stroke();
      ctx.restore();
    } else if (name === 'bootFront' || name === 'bootBack') {
      // Cross-laced terracotta Greek leather sandal straps
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = CLAY_HI;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(part.c.x - 18, part.c.y - 26); ctx.lineTo(part.c.x + 14, part.c.y - 6);
      ctx.moveTo(part.c.x + 12, part.c.y - 26); ctx.lineTo(part.c.x - 16, part.c.y - 6);
      ctx.moveTo(part.c.x - 16, part.c.y - 12); ctx.lineTo(part.c.x + 22, part.c.y + 8);
      ctx.stroke();
      ctx.restore();
    }
  },
};

// ---------------------------------------------------------------------------
// Gift: Terracotta & Gold Laurel-Tied Attic Casket / Miniature Amphora Parcel
// ---------------------------------------------------------------------------
const GIFT_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 8,
  lightOff: 4,
  line: INK,
  lineW: 3,
  slots: {
    box: { fill: CLAY, shade: CLAY_D, light: CLAY_L },
    boxTop: { fill: CLAY_L, shade: CLAY, light: CLAY_HI },
    boxSide: { fill: '#22150f', shade: BLACK },
    ribbon: { fill: GOLD, shade: '#9e681c', light: '#fff0a6' },
    bow: { fill: GOLD, shade: '#9e681c', light: '#fff0a6' },
  },
  paintPart(ctx, name, part, spec, G) {
    if (name === 'front') {
      paintPath(ctx, part.path, spec, GIFT_MAT, part);
      ctx.save();
      ctx.clip(part.path);
      ctx.transform(G.m.a, G.m.b, G.m.c, G.m.d, G.m.e, G.m.f);
      // Black-glaze horizontal Greek key band across the terracotta casket
      drawMeander(ctx, -38, 30, -18, 12, BLACK, CLAY_HI);
      drawMeander(ctx, -38, 30, 14, 12, BLACK, CLAY_HI);
      ctx.restore();
      return true;
    }
    if (name === 'bow') {
      // Golden olive-laurel crown bow on top of the Greek casket
      ctx.save();
      ctx.transform(G.m.a, G.m.b, G.m.c, G.m.d, G.m.e, G.m.f);
      drawOliveLeaf(ctx, -12, -37, 24, -0.45, GOLD, INK);
      drawOliveLeaf(ctx, 20, -37, 24, 0.45, GOLD, INK);
      drawOliveLeaf(ctx, -6, -44, 18, -1.0, OLIVE, INK);
      drawOliveLeaf(ctx, 14, -44, 18, 1.0, OLIVE, INK);
      ctx.fillStyle = MILTOS;
      ctx.beginPath();
      ctx.arc(4, -34, 5.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return true;
    }
    return false;
  },
};

// ---------------------------------------------------------------------------
// Impact FX: Radiant Greek Sun-Ray Ring + Golden Olive Leaves + Terracotta Sparks
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  impactBeam(ctx, pose, '248,176,84', { width: 210, height: 560, alpha: 0.72 });
  shockRing(ctx, pose, 'rgba(248, 206, 118, 0.96)', { rx: 295, ry: 66, width: 10 });
  shockRing(ctx, pose, 'rgba(218, 108, 52, 0.92)', { rx: 220, ry: 50, width: 6, delay: 0.05 });
  puff(ctx, pose, '244,218,172', { alpha: 0.48, count: 6, seed: 520 });

  // Radiant Helios sun-ray crown bursting out of the Doric altar
  const k = impactK(pose, 0.56);
  if (k >= 0) {
    const e = 1 - Math.pow(1 - clamp(k * 1.45), 3);
    const al = Math.pow(1 - k, 1.25) * clamp(k * 18);
    ctx.save();
    ctx.globalAlpha = al;
    const N = 19;
    for (let i = 0; i < N; i++) {
      const ang = -PI * 0.94 + (i / (N - 1)) * PI * 0.88;
      const r0 = 56 + e * 38;
      const r1 = r0 + (i % 2 === 0 ? 185 : 108) * (0.35 + 0.65 * e);
      ctx.strokeStyle = i % 2 === 0 ? GOLD : CLAY_HI;
      ctx.lineWidth = i % 2 === 0 ? 5.2 * (1 - k * 0.4) : 2.8 * (1 - k * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(CHIM.cx + Math.cos(ang) * r0, CHIM.cy + Math.sin(ang) * r0 * 0.72);
      ctx.lineTo(CHIM.cx + Math.cos(ang) * r1, CHIM.cy + Math.sin(ang) * r1 * 0.72);
      ctx.stroke();
    }
    // Crisp glowing sun-arc rising over the altar mouth
    ctx.strokeStyle = CLAY_HI;
    ctx.lineWidth = 3.5 * (1 - k * 0.5);
    ctx.beginPath();
    ctx.arc(CHIM.cx, CHIM.cy + 4, 86 + 115 * e, PI * 1.06, PI * 1.94);
    ctx.stroke();
    ctx.restore();
  }

  // Burst of twirling golden olive leaves (punchy launch velocity so they read at phase 0.56!)
  burst(
    ctx,
    pose,
    531,
    24,
    (c, x, y, s, a, i, rnd, kk) => {
      c.save();
      c.globalAlpha *= a;
      drawOliveLeaf(c, x, y, s * 1.55, kk * 6.5 + i * 1.1, i % 3 === 0 ? GOLD : i % 3 === 1 ? CLAY_HI : OLIVE, INK);
      c.restore();
    },
    { speed: [320, 640], spread: 1.08, gravity: 340, size: [12, 20], dur: 0.72 }
  );

  // Burst of terracotta kiln sparks & white-slip stars
  burst(
    ctx,
    pose,
    537,
    24,
    (c, x, y, s, a, i) => {
      if (i % 3 === 0) {
        drawSparkle(c, x, y, s * 1.0, IVORY, a);
      } else {
        c.fillStyle = i % 2 === 0 ? `rgba(248,192,98,${a})` : `rgba(226,104,48,${a})`;
        c.beginPath();
        c.arc(x, y, s * 0.36, 0, TAU);
        c.fill();
      }
    },
    { speed: [280, 600], spread: 1.22, gravity: 520, size: [9, 16], dur: 0.65 }
  );
}

// ---------------------------------------------------------------------------
// Ambient kiln embers & drifting olive leaves + foreground depth
// ---------------------------------------------------------------------------
function drawEmbers(ctx, t, layer) {
  drift(
    ctx,
    t,
    {
      seed: 550 + layer,
      count: layer === 2 ? 7 : 20,
      x0: 100,
      x1: 1000,
      y0: 320,
      y1: 1820,
      vy: layer === 0 ? -18 : layer === 1 ? 26 : 55,
      vx: layer === 1 ? 14 : -8,
      sway: 24 + layer * 10,
      size: layer === 2 ? [11, 17] : [2.4, 4.5],
    },
    (c, x, y, s, i) => {
      if (layer === 2) {
        c.save();
        c.filter = 'blur(3px)';
        drawOliveLeaf(c, x, y, s * 1.5, t * 1.1 + i, i % 2 ? CLAY_L : GOLD, INK);
        c.restore();
      } else {
        const tw = 0.55 + 0.45 * Math.sin(t * 3.2 + i * 1.7);
        c.fillStyle = i % 2 === 0
          ? `rgba(244, 188, 108, ${0.55 * tw})`
          : `rgba(232, 114, 52, ${0.5 * tw})`;
        c.beginPath();
        c.arc(x, y, s, 0, TAU);
        c.fill();
      }
    }
  );
}

function drawForegroundOliveBranch(ctx, t) {
  // Out-of-focus Attic olive branch framing visible lower-left corner for 3-layer depth
  ctx.save();
  ctx.filter = 'blur(4px)';
  const sw = Math.sin(t * 0.8) * 5;
  ctx.strokeStyle = '#381a0d';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(120, 1755);
  ctx.quadraticCurveTo(235, 1650 + sw, 365, 1682 + sw * 1.4);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const u = 0.16 + i * 0.12;
    const x = lerp(120, 365, u);
    const y = 1755 - Math.sin(u * PI) * 85 - u * 55 + sw * u;
    drawOliveLeaf(ctx, x - 6, y - 18, 42, -0.75 + i * 0.08, i % 2 ? '#845028' : '#6a7432', INK);
    drawOliveLeaf(ctx, x + 8, y + 18, 40, 0.65 - i * 0.06, i % 2 ? '#6a7432' : '#9c5a2c', INK);
  }
  ctx.filter = 'none';
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Screen-Space Overlay: Attic Vase Meander & Palmette Decorative Bands + Curved Ceramic Sheen
// ---------------------------------------------------------------------------
const vaseFrame = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // TOP DECORATIVE BAND (y = 0..76 — safely clear above the Era Badge at y = 101..163!)
  g.fillStyle = BLACK;
  g.fillRect(0, 0, W, 76);
  // Top terracotta rim lip
  const rimT = g.createLinearGradient(0, 0, 0, 18);
  rimT.addColorStop(0, '#4e2010');
  rimT.addColorStop(0.5, CLAY_L);
  rimT.addColorStop(1, CLAY_D);
  g.fillStyle = rimT;
  g.fillRect(0, 0, W, 16);
  // Crisp Greek key meander strip (y = 18..54)
  drawMeander(g, 0, W, 18, 36, BLACK, CLAY_L);
  // Delicate red-figure tongue & dot bead band (y = 56..74)
  g.fillStyle = CLAY_D;
  g.fillRect(0, 56, W, 4);
  for (let x = 18; x < W; x += 36) {
    g.fillStyle = CLAY;
    g.beginPath();
    g.arc(x, 66, 6, 0, PI);
    g.fill();
    g.fillStyle = IVORY;
    g.beginPath();
    g.arc(x + 18, 66, 2.4, 0, TAU);
    g.fill();
  }
  // Hanging Attic palmettes strictly at upper-left & upper-right corners (keeping center badge calm!)
  for (const px of [78, 162, 246, W - 246, W - 162, W - 78]) {
    drawPalmette(g, px, 76, 0.92, CLAY, BLACK, -1);
  }

  // BOTTOM DECORATIVE BAND (y = H - 76..H)
  const by = H - 76;
  g.fillStyle = BLACK;
  g.fillRect(0, by, W, 76);
  // Upward palmette-and-lotus frieze resting on the bottom meander
  for (let x = 44; x < W; x += 88) {
    drawPalmette(g, x, by + 2, 0.92, CLAY_L, BLACK, 1);
  }
  drawMeander(g, 0, W, by + 22, 36, BLACK, CLAY_L);
  g.fillStyle = rimT;
  g.fillRect(0, H - 16, W, 16);

  // Slender side framing rules (20px wide — never touches sack on left or chimney on right!)
  for (const sx of [0, W - 20]) {
    g.fillStyle = BLACK;
    g.fillRect(sx, 76, 20, H - 152);
    g.fillStyle = CLAY_D;
    g.fillRect(sx === 0 ? 16 : sx, 76, 4, H - 152);
    g.fillStyle = CLAY_L;
    for (let y = 96; y < H - 96; y += 36) {
      g.beginPath();
      g.arc(sx + 10, y, 3.2, 0, TAU);
      g.fill();
    }
  }

  // Subtle curved amphora glaze reflection along left & right vertical curves
  const sheen = g.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
  sheen.addColorStop(0.08, 'rgba(255, 224, 184, 0.06)');
  sheen.addColorStop(0.16, 'rgba(0, 0, 0, 0)');
  sheen.addColorStop(0.84, 'rgba(0, 0, 0, 0)');
  sheen.addColorStop(0.92, 'rgba(255, 220, 178, 0.08)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.46)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, W, H);

  // Radial ceramic depth vignette
  const vig = g.createRadialGradient(W * 0.5, H * 0.52, H * 0.28, W * 0.5, H * 0.52, H * 0.78);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(8, 4, 2, 0.46)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);

  return c;
});

// ---------------------------------------------------------------------------
// Exported Era Object
// ---------------------------------------------------------------------------
export const GREECE = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bg(), 0, 0);

    // Subtle animated lunar shimmer
    radialGlow(ctx, MOON.x, MOON.y, 170, '248,214,158', 0.16 + 0.04 * Math.sin(t * 2.1), 'lighter');

    drawEmbers(ctx, t, 0);
    drawChimneyBack(ctx, t, pose);
    drawAmphoraSack(ctx);
    santaGroundShadows(ctx, pose, roofYAt, '8,4,2', 0.58);

    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Subtle fired-clay patina + golden crescent rim light + Olympic altar hearth bounce on Santa
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).clay, 'multiply', 0.34, [200, 620, 760, 760]);
    maskRim(ctx, mask, LIGHT, 6.5, 'rgba(255, 224, 168, 1)', 0.72, 'screen');
    const imp = impactK(pose, 0.55);
    maskWash(
      ctx,
      mask,
      CH.cx - 18,
      CH.topY - 12,
      340,
      '255,176,78',
      0.34 + (imp >= 0 ? (1 - imp) * 0.62 : 0),
      'soft-light'
    );

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawEmbers(ctx, t, 1);
    drawEmbers(ctx, t, 2);
    drawForegroundOliveBranch(ctx, t);
  },

  overlay(ctx, pose) {
    ctx.drawImage(vaseFrame(), 0, 0);
    impactFlash(ctx, pose, '255,214,142', 0.14, 0.12);
    ctx.globalAlpha = 0.25;
    ctx.drawImage(getTextures().filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
};

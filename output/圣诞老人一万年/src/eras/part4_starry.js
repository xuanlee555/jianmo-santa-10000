// ERA 9: AD 1889 — Post-Impressionist Starry Night (Vincent van Gogh impasto oil painting)
// Swirling impasto cobalt/cadmium sky, crescent moon with concentric dashed halos, Provençal hills,
// Saint-Rémy village & church spire, undulating flame cypress, hand-painted impasto Santa & chimney.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { mulberry32, fbm } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, impactBeam, burst, impactK, impactFlash } from '../fx.js';
import {
  PI, TAU, CH, makeCanvas, lazy, pixelTile, seamless, roofArea, drift,
  silMask, maskRim, maskWash, maskTexture, multiplyAtop,
} from './part4_common.js';

const LIGHT = { x: 0.62, y: -0.78 };
const LINE_BLUE = '#101b38';
const COBALT_DEEP = '#091533';
const COBALT = '#163574';
const CERULEAN = '#2d68b0';
const SKY_PALE = '#7eb6de';
const CADMIUM = '#f6c83e';
const LEMON = '#fff4ad';
const AMBER = '#e49222';
const CRIMSON = '#cf3229';
const CRIMSON_SH = '#631530';
const VERMILION_HI = '#ec6a38';
const CREAM = '#f6eed7';

// ---------------------------------------------------------------------------
// Cached woven oil-painting linen canvas tile
// ---------------------------------------------------------------------------
const linenTile = lazy(() => {
  const N = seamless((x, y) => fbm(x * 0.05, y * 0.05, 1889, 3), 128, 128);
  return pixelTile(128, 128, (x, y) => {
    const warp = Math.sin(x * 1.55) * 0.5 + 0.5;
    const weft = Math.sin(y * 1.55) * 0.5 + 0.5;
    const weave = (warp * 0.5 + weft * 0.5 - 0.5) * 0.14;
    const mottle = (N(x, y) - 0.5) * 0.10;
    const v = clamp(0.92 + weave + mottle);
    return [Math.round(252 * v), Math.round(248 * v), Math.round(238 * v), 255];
  });
});

let PAT = null;
function pats(ctx) {
  if (!PAT) PAT = { linen: ctx.createPattern(linenTile(), 'repeat') };
  return PAT;
}

// ---------------------------------------------------------------------------
// Core Van Gogh Impasto Brush-Dash Primitive
// ---------------------------------------------------------------------------
function impastoDash(g, x, y, ang, len, thick, col, hiCol = null, curve = 0.16) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const nx = -sa;
  const ny = ca;
  const hx = ca * len * 0.5;
  const hy = sa * len * 0.5;
  const bx = x + nx * len * curve;
  const by = y + ny * len * curve;

  g.lineCap = 'round';
  // Subtle paint-trough shadow underneath
  g.strokeStyle = 'rgba(6, 12, 30, 0.34)';
  g.lineWidth = thick + 1.8;
  g.beginPath();
  g.moveTo(x - hx, y - hy + 1.4);
  g.quadraticCurveTo(bx, by + 1.4, x + hx, y + hy + 1.4);
  g.stroke();

  // Main loaded oil-paint dash
  g.strokeStyle = col;
  g.lineWidth = thick;
  g.beginPath();
  g.moveTo(x - hx, y - hy);
  g.quadraticCurveTo(bx, by, x + hx, y + hy);
  g.stroke();

  // Optional bristle ridge highlight along upper edge
  if (hiCol) {
    g.strokeStyle = hiCol;
    g.lineWidth = Math.max(1.2, thick * 0.32);
    g.beginPath();
    g.moveTo(x - hx * 0.8 + nx * thick * 0.18, y - hy * 0.8 + ny * thick * 0.18);
    g.quadraticCurveTo(bx + nx * thick * 0.2, by + ny * thick * 0.2, x + hx * 0.8 + nx * thick * 0.18, y + hy * 0.8 + ny * thick * 0.18);
    g.stroke();
  }
}

// Cohesive painterly oil-paint stroke for Santa's clothes & beard (no harsh dark trough border)
function softImpasto(g, x, y, ang, len, thick, col, hiCol = null, curve = 0.15) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const nx = -sa;
  const ny = ca;
  const hx = ca * len * 0.5;
  const hy = sa * len * 0.5;
  const bx = x + nx * len * curve;
  const by = y + ny * len * curve;

  g.lineCap = 'round';
  g.strokeStyle = col;
  g.lineWidth = thick;
  g.beginPath();
  g.moveTo(x - hx, y - hy);
  g.quadraticCurveTo(bx, by, x + hx, y + hy);
  g.stroke();

  if (hiCol) {
    g.strokeStyle = hiCol;
    g.lineWidth = Math.max(1.1, thick * 0.32);
    g.beginPath();
    g.moveTo(x - hx * 0.72 + nx * thick * 0.2, y - hy * 0.72 + ny * thick * 0.2);
    g.quadraticCurveTo(bx + nx * thick * 0.22, by + ny * thick * 0.22, x + hx * 0.72 + nx * thick * 0.2, y + hy * 0.72 + ny * thick * 0.2);
    g.stroke();
  }
}

// Concentric dashed impasto halo ring (for moon & Van Gogh stars)
function dashedHaloRing(g, cx, cy, r, dashes, thick, col, hiCol, rotOff = 0, arcFrac = 0.68) {
  const step = TAU / dashes;
  for (let i = 0; i < dashes; i++) {
    const a0 = rotOff + i * step;
    const a1 = a0 + step * arcFrac;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(8, 16, 40, 0.26)';
    g.lineWidth = thick + 2;
    g.beginPath();
    g.arc(cx, cy + 1.2, r, a0, a1);
    g.stroke();

    g.strokeStyle = col;
    g.lineWidth = thick;
    g.beginPath();
    g.arc(cx, cy, r, a0, a1);
    g.stroke();

    if (hiCol) {
      g.strokeStyle = hiCol;
      g.lineWidth = Math.max(1.2, thick * 0.3);
      g.beginPath();
      g.arc(cx, cy, r - thick * 0.16, a0 + 0.03, a1 - 0.03);
      g.stroke();
    }
  }
}

// Analytical Van Gogh sky vortex flow field -> tangent angle & swirl intensity
const VORTICES = [
  { x: 350, y: 635, str: 1.0, dir: 1, r: 175 },   // Great central-left swirling nebula
  { x: 590, y: 685, str: 0.85, dir: -1, r: 145 }, // Counter-curling nebula eddy
  { x: 825, y: 525, str: 0.72, dir: 1, r: 165 },  // Moon halo eddy
];

function skyFlow(x, y) {
  // Base sweeping horizontal starry wave across the sky
  let vx = 1.0;
  let vy = Math.cos(x * 0.0082 - 1.2) * 0.55 - 0.12 * Math.sin(y * 0.01);
  let swirl = 0;
  for (const v of VORTICES) {
    const dx = x - v.x;
    const dy = y - v.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) + 1;
    const w = v.str * Math.exp(-d2 / (2 * v.r * v.r));
    const tx = (-dy / d) * v.dir;
    const ty = (dx / d) * v.dir;
    vx = lerp(vx, tx * 1.4, clamp(w * 1.25));
    vy = lerp(vy, ty * 1.4, clamp(w * 1.25));
    swirl = Math.max(swirl, w);
  }
  return { ang: Math.atan2(vy, vx), swirl };
}

const STARS = [
  { x: 255, y: 800, r: 14, rings: 3, gold: true },  // Bright Venus beside cypress
  { x: 215, y: 495, r: 9, rings: 2, gold: true },
  { x: 382, y: 522, r: 10, rings: 2, gold: false },
  { x: 645, y: 538, r: 11, rings: 2, gold: true },
  { x: 725, y: 745, r: 10, rings: 2, gold: true },
  { x: 518, y: 790, r: 9, rings: 2, gold: false },
  { x: 902, y: 710, r: 11, rings: 2, gold: true },
];

// ---------------------------------------------------------------------------
// Static background (cached once: rich 1,500+ brushstroke Van Gogh painting!)
// ---------------------------------------------------------------------------
function drawCypress(g) {
  // Iconic undulating flame-like cypress framing the left side (x=140..255, behind roof/sack)
  const flame = new Path2D();
  flame.moveTo(118, 1340);
  flame.bezierCurveTo(106, 1140, 128, 960, 152, 795);
  flame.bezierCurveTo(166, 695, 162, 595, 198, 495);
  flame.quadraticCurveTo(212, 462, 226, 442); // main flame tip
  flame.bezierCurveTo(222, 500, 236, 558, 224, 622);
  // side curling flame tongue
  flame.bezierCurveTo(256, 598, 266, 646, 240, 700);
  flame.bezierCurveTo(268, 765, 258, 868, 236, 945);
  flame.bezierCurveTo(264, 1020, 268, 1170, 252, 1340);
  flame.closePath();

  g.fillStyle = '#0a1612';
  g.fill(flame);

  // Flame-curling vertical impasto strokes inside cypress
  g.save();
  g.clip(flame);
  const rnd = mulberry32(1891);
  const cols = ['#0d1c16', '#162d20', '#1d3c28', '#11223a', '#2c2216', '#0c1824'];
  for (let i = 0; i < 240; i++) {
    const u = rnd();
    const y = 455 + u * 880;
    const cx = lerp(212, 185, u) + Math.sin(y * 0.025) * 14;
    const hw = lerp(18, 72, Math.pow(u, 0.72));
    const x = cx + (rnd() - 0.5) * 2 * hw;
    const ang = -PI / 2 + Math.sin(y * 0.022 + x * 0.03) * 0.34;
    const col = cols[Math.floor(rnd() * cols.length)];
    impastoDash(g, x, y, ang, 24 + rnd() * 28, 5 + rnd() * 5, col, null, 0.22);
  }
  // Golden-cerulean moonlit rim dashes along right flame edge
  for (let y = 470; y < 1260; y += 22) {
    const u = (y - 460) / 880;
    const rx = lerp(224, 246, u) + Math.sin(y * 0.026) * 12;
    impastoDash(g, rx - 4, y, -PI / 2 + 0.14, 20, 3.6, 'rgba(130, 178, 136, 0.55)', 'rgba(246, 214, 118, 0.35)', 0.2);
  }
  g.restore();

  g.strokeStyle = '#060c14';
  g.lineWidth = 3.2;
  g.stroke(flame);
}

function drawSaintRemyVillage(g) {
  // Rolling Alpilles mountain ridges in Van Gogh swirling contours
  const drawRidge = (pts, fill, ridgeCols) => {
    const p = new Path2D();
    p.moveTo(-40, 1340);
    p.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      p.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
    }
    p.lineTo(W + 40, pts[pts.length - 1][1]);
    p.lineTo(W + 40, 1340);
    p.closePath();
    g.fillStyle = fill;
    g.fill(p);
    g.save();
    g.clip(p);
    const rnd = mulberry32(1892 + pts.length);
    for (let i = 0; i < 160; i++) {
      const x = rnd() * W;
      const y = 960 + rnd() * 340;
      const ang = Math.sin(x * 0.011) * 0.32;
      const col = ridgeCols[Math.floor(rnd() * ridgeCols.length)];
      impastoDash(g, x, y, ang, 24 + rnd() * 24, 5 + rnd() * 4.5, col, null, 0.14);
    }
    g.restore();
    // Painterly curved impasto ridge crest dashes (instead of a smooth vector line!)
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(3, Math.floor(dist / 26));
      for (let s = 0; s < steps; s++) {
        const u = (s + 0.5) / steps;
        const rx = lerp(x0, x1, u);
        const ry = lerp(y0, y1, u) + Math.sin(u * PI) * -4;
        impastoDash(g, rx, ry, ang, 24, 5.5, s % 2 === 0 ? '#5c9cd4' : '#3a74ba', '#a8d4f0', 0.12);
      }
    }
  };

  drawRidge(
    [[-20, 1025], [140, 975], [320, 1010], [490, 960], [670, 995], [840, 945], [1020, 985], [1120, 970]],
    '#142d63',
    ['#1b3d82', '#26529c', '#10244e', '#3a72b8']
  );
  drawRidge(
    [[-20, 1085], [180, 1038], [380, 1072], [580, 1030], [770, 1068], [950, 1020], [1120, 1055]],
    '#0e2046',
    ['#142c5e', '#1d3c78', '#0a1836', '#284f8c']
  );

  // Iconic Saint-Rémy church & soaring needle spire (x=352, framed heroically between cypress & Santa!)
  const sx = 352;
  const sbase = 1190;
  // Church nave
  g.fillStyle = '#182b54';
  g.beginPath();
  g.moveTo(sx - 46, sbase); g.lineTo(sx - 46, sbase - 88); g.lineTo(sx + 50, sbase - 88); g.lineTo(sx + 50, sbase); g.closePath();
  g.fill();
  g.strokeStyle = LINE_BLUE; g.lineWidth = 3.2; g.stroke();
  // Steep church gable roof
  g.fillStyle = '#122448';
  g.beginPath();
  g.moveTo(sx - 54, sbase - 86); g.lineTo(sx, sbase - 134); g.lineTo(sx + 58, sbase - 86); g.closePath();
  g.fill();
  g.strokeStyle = LINE_BLUE; g.lineWidth = 3; g.stroke();
  // Tall pointed Dutch-Provençal spire piercing up into the starry swirls!
  const spire = new Path2D();
  spire.moveTo(sx - 20, sbase - 110);
  spire.lineTo(sx - 16, sbase - 186);
  spire.lineTo(sx, sbase - 368);
  spire.lineTo(sx + 16, sbase - 186);
  spire.lineTo(sx + 20, sbase - 110);
  spire.closePath();
  g.fillStyle = '#1b3568';
  g.fill(spire);
  // Moonlit cerulean impasto strokes along right flank of spire
  for (let y = sbase - 348; y < sbase - 120; y += 22) {
    const u = (y - (sbase - 368)) / 258;
    impastoDash(g, sx + u * 13, y, PI / 2 - 0.08, 18, 4.2, '#6eaad8', '#c8e6f8', 0.05);
  }
  g.strokeStyle = LINE_BLUE; g.lineWidth = 3.2; g.stroke(spire);
  // Warm golden glowing arched lancet window in church tower
  const cwg = g.createRadialGradient(sx, sbase - 146, 3, sx, sbase - 146, 48);
  cwg.addColorStop(0, 'rgba(255, 224, 110, 0.52)');
  cwg.addColorStop(1, 'rgba(255, 224, 110, 0)');
  g.fillStyle = cwg;
  g.fillRect(sx - 50, sbase - 196, 100, 100);
  g.fillStyle = CADMIUM;
  g.beginPath(); g.arc(sx, sbase - 154, 7.5, PI, 0); g.lineTo(sx + 7.5, sbase - 128); g.lineTo(sx - 7.5, sbase - 128); g.closePath(); g.fill();
  g.strokeStyle = LINE_BLUE; g.lineWidth = 2.2; g.stroke();

  // Warm Provençal cottages clustered around the church & right side
  const cottages = [
    { x: 245, y: 1126, w: 82, h: 90, rh: 36, tilt: -0.03 },
    { x: 408, y: 1146, w: 88, h: 86, rh: 34, tilt: 0.02 },
    { x: 505, y: 1154, w: 84, h: 82, rh: 32, tilt: -0.02 },
    { x: 598, y: 1148, w: 86, h: 86, rh: 34, tilt: 0.03 },
    { x: 690, y: 1136, w: 88, h: 88, rh: 36, tilt: -0.02 },
    { x: 862, y: 1110, w: 102, h: 104, rh: 42, tilt: 0.02 },
    { x: 966, y: 1126, w: 96, h: 94, rh: 36, tilt: -0.03 },
  ];
  const wrnd = mulberry32(1893);
  for (const c of cottages) {
    g.save();
    g.translate(c.x + c.w * 0.5, c.y + c.h * 0.5);
    g.rotate(c.tilt);
    const x = -c.w * 0.5;
    const y = -c.h * 0.5;
    // Cottage wall
    g.fillStyle = '#1b315d';
    g.fillRect(x, y, c.w, c.h);
    impastoDash(g, x + c.w * 0.72, y + c.h * 0.5, PI / 2, c.h * 0.7, 10, '#2a4a82', null, 0.05);
    g.strokeStyle = LINE_BLUE; g.lineWidth = 3; g.strokeRect(x, y, c.w, c.h);
    // Steep gabled roof
    g.fillStyle = '#122246';
    g.beginPath();
    g.moveTo(x - 10, y + 4); g.lineTo(0, y - c.rh); g.lineTo(x + c.w + 10, y + 4); g.closePath();
    g.fill();
    // Moonlit snow-blue highlight stroke on roof
    impastoDash(g, c.w * 0.2, y - c.rh * 0.45, 0.65, c.w * 0.46, 5, '#6aa6d6', null, 0.06);
    g.strokeStyle = LINE_BLUE; g.lineWidth = 3; g.stroke();
    // Glowing cadmium-yellow windows
    for (let i = 0; i < 2; i++) {
      const wx = x + 16 + i * (c.w * 0.44);
      const wy = y + 20 + (wrnd() > 0.5 ? 16 : 0);
      const wg = g.createRadialGradient(wx + 8, wy + 10, 2, wx + 8, wy + 10, 36);
      wg.addColorStop(0, 'rgba(255, 214, 96, 0.42)');
      wg.addColorStop(1, 'rgba(255, 214, 96, 0)');
      g.fillStyle = wg;
      g.fillRect(wx - 28, wy - 26, 72, 72);
      g.fillStyle = i === 0 ? CADMIUM : '#ffda70';
      g.fillRect(wx, wy, 17, 21);
      g.strokeStyle = LINE_BLUE; g.lineWidth = 2.4; g.strokeRect(wx, wy, 17, 21);
    }
    g.restore();
  }
}

const bgCache = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // 1. Deep cobalt-ultramarine underpainting
  const sky = g.createLinearGradient(0, 200, 0, 1180);
  sky.addColorStop(0, '#07122b');
  sky.addColorStop(0.35, '#0e2458');
  sky.addColorStop(0.7, '#193d7e');
  sky.addColorStop(1, '#265496');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // 2. Swirling Van Gogh impasto sky field (1,350+ flow-guided thick oil dashes!)
  const rnd = mulberry32(1889);
  const bluesDeep = ['#0d2252', '#132e6c', '#1b3f8a', '#2352a0'];
  const bluesBright = ['#3876be', '#5697d2', '#7cb8e0', '#b8dcf0'];
  const golds = ['#f6ca45', '#ffe77a', '#d8a632', '#b8dcf0'];

  // Layer A: broad under-strokes covering sky
  for (let i = 0; i < 650; i++) {
    const x = -20 + rnd() * (W + 40);
    const y = 240 + rnd() * 880;
    const { ang, swirl } = skyFlow(x, y);
    const inBadge = x > 385 && x < 705 && y > 395 && y < 485;
    const col = inBadge
      ? bluesDeep[Math.floor(rnd() * 2)]
      : swirl > 0.35 && rnd() > 0.45
        ? bluesBright[Math.floor(rnd() * bluesBright.length)]
        : bluesDeep[Math.floor(rnd() * bluesDeep.length)];
    impastoDash(g, x, y, ang, 28 + rnd() * 26, 8 + rnd() * 6, col, null, (rnd() - 0.5) * 0.25);
  }

  // Layer B: crisp luminous swirling vortex & starry-river ribbons
  for (let i = 0; i < 720; i++) {
    const x = 60 + rnd() * (W - 120);
    const y = 290 + rnd() * 760;
    const inBadge = x > 395 && x < 695 && y > 405 && y < 478;
    if (inBadge && rnd() > 0.28) continue;
    const { ang, swirl } = skyFlow(x, y);
    const band = Math.exp(-Math.pow((y - (640 + Math.sin(x * 0.008) * 75)) / 125, 2));
    const energy = Math.max(swirl, band * 0.85);
    if (energy < 0.22 && rnd() > 0.4) continue;
    let col;
    let hi = null;
    if (energy > 0.62 && rnd() > 0.42) {
      col = golds[Math.floor(rnd() * golds.length)];
      hi = LEMON;
    } else if (energy > 0.38) {
      col = bluesBright[Math.floor(rnd() * bluesBright.length)];
      hi = '#d8eef9';
    } else {
      col = bluesDeep[2 + Math.floor(rnd() * 2)];
    }
    impastoDash(g, x, y, ang, 20 + rnd() * 22, 4.5 + rnd() * 4.5, col, hi, 0.18 * (swirl > 0.3 ? 1 : -0.5));
  }

  // Dedicated crisp concentric spiral strokes inside the two main starry vortices
  for (const v of [VORTICES[0], VORTICES[1]]) {
    for (let ring = 1; ring <= 6; ring++) {
      const r = ring * 21;
      const col = ring % 3 === 0 ? '#f4cc54' : ring % 2 === 0 ? '#8ac4e6' : '#3574bd';
      const hi = ring % 3 === 0 ? LEMON : '#d6eefb';
      dashedHaloRing(g, v.x, v.y, r, 7 + ring * 2, 5.2, col, hi, ring * 0.45 * v.dir, 0.66);
    }
  }

  // 3. Radiant Van Gogh Crescent Moon with concentric dashed halos (upper-right, x=825, y=525)
  const mx = 825;
  const my = 525;
  const mg = g.createRadialGradient(mx, my, 18, mx, my, 185);
  mg.addColorStop(0, 'rgba(255, 240, 148, 0.72)');
  mg.addColorStop(0.45, 'rgba(246, 200, 62, 0.28)');
  mg.addColorStop(1, 'rgba(246, 200, 62, 0)');
  g.fillStyle = mg;
  g.fillRect(mx - 190, my - 190, 380, 380);

  dashedHaloRing(g, mx, my, 134, 24, 6.2, '#629ed4', '#b4ddf5', 0.2, 0.64);
  dashedHaloRing(g, mx, my, 112, 22, 6.8, '#c8c468', LEMON, 0.5, 0.68);
  dashedHaloRing(g, mx, my, 90, 18, 7.2, '#f2c640', LEMON, 0.1, 0.7);
  dashedHaloRing(g, mx, my, 69, 14, 7.4, '#ffe570', '#ffffff', 0.4, 0.72);

  // Blazing impasto crescent moon core
  const moonDisk = new Path2D();
  moonDisk.arc(mx, my, 46, 0, TAU);
  g.fillStyle = '#ffe98a';
  g.fill(moonDisk);
  // Rich cadmium-orange inner crescent
  g.save();
  g.clip(moonDisk);
  const cres = new Path2D();
  cres.arc(mx + 6, my + 2, 44, 0, TAU);
  g.fillStyle = '#f2a422';
  g.fill(cres);
  g.fillStyle = '#fff5b8';
  g.beginPath(); g.arc(mx - 18, my - 8, 34, 0, TAU); g.fill();
  g.restore();
  // Bold concentric crescent brush arcs
  dashedHaloRing(g, mx, my, 46, 10, 5.5, '#f6b82c', LEMON, 0.15, 0.65);

  // 4. Luminous Van Gogh haloed stars
  for (const st of STARS) {
    const sg = g.createRadialGradient(st.x, st.y, 4, st.x, st.y, st.r * 5.2);
    sg.addColorStop(0, 'rgba(255, 246, 178, 0.68)');
    sg.addColorStop(0.5, 'rgba(246, 204, 74, 0.18)');
    sg.addColorStop(1, 'rgba(246, 204, 74, 0)');
    g.fillStyle = sg;
    g.fillRect(st.x - st.r * 5.5, st.y - st.r * 5.5, st.r * 11, st.r * 11);

    for (let k = st.rings; k >= 1; k--) {
      const rr = st.r + k * 14;
      const col = k === 1 ? (st.gold ? '#ffe46e' : '#dcf2ff') : (st.gold ? '#d8b44c' : '#7ebae2');
      dashedHaloRing(g, st.x, st.y, rr, 7 + k * 4, 4.4, col, k === 1 ? '#ffffff' : null, k * 0.5, 0.62);
    }
    g.fillStyle = '#fffbe0';
    g.beginPath(); g.arc(st.x, st.y, st.r, 0, TAU); g.fill();
    g.strokeStyle = AMBER; g.lineWidth = 2.4; g.stroke();
  }

  // 5. Rolling Provençal hills & Saint-Rémy village with church spire
  drawSaintRemyVillage(g);

  // 6. Iconic flame cypress silhouette on the left edge
  drawCypress(g);

  // 7. Foreground impasto Provençal roof (following roofYAt)
  const roofP = roofArea(-4, 40);
  g.save();
  g.clip(roofP);
  g.fillStyle = '#0e1b3c';
  g.fillRect(-40, 1180, W + 80, H);

  const rrnd = mulberry32(1894);
  const roofCols = ['#122452', '#1a3570', '#244b8e', '#0d1936', '#2e5c9e'];
  for (let row = 0; row < 20; row++) {
    for (let x = -30; x < W + 40; x += 38) {
      const y = roofYAt(x) + 36 + row * 30;
      const col = roofCols[Math.floor(rrnd() * roofCols.length)];
      impastoDash(g, x + (rrnd() - 0.5) * 8, y, -0.08 + (rrnd() - 0.5) * 0.14, 34, 13, col, row < 4 ? 'rgba(130, 184, 228, 0.35)' : null, 0.12);
    }
  }
  // Glowing golden Provençal dormer window low on the roof
  const wx = 268;
  const wy = 1480;
  const wg = g.createRadialGradient(wx + 66, wy + 78, 12, wx + 66, wy + 78, 220);
  wg.addColorStop(0, 'rgba(255, 206, 86, 0.45)');
  wg.addColorStop(1, 'rgba(255, 206, 86, 0)');
  g.fillStyle = wg;
  g.fillRect(wx - 160, wy - 140, 460, 440);
  g.fillStyle = '#241a24';
  g.fillRect(wx - 10, wy - 10, 152, 176);
  g.fillStyle = '#f6c848';
  g.fillRect(wx, wy, 132, 156);
  for (let i = 0; i < 24; i++) {
    impastoDash(g, wx + 12 + rrnd() * 108, wy + 12 + rrnd() * 132, 0.15, 22, 7, rrnd() > 0.5 ? '#ffe77a' : '#e69b24', null, 0.1);
  }
  g.strokeStyle = LINE_BLUE; g.lineWidth = 6;
  g.strokeRect(wx, wy, 132, 156);
  g.beginPath();
  g.moveTo(wx + 66, wy); g.lineTo(wx + 66, wy + 156);
  g.moveTo(wx, wy + 78); g.lineTo(wx + 132, wy + 78);
  g.stroke();
  g.restore();

  // Thick painted snow ridge along roofYAt(x)
  const snow = new Path2D();
  snow.moveTo(-24, roofYAt(-24) - 14);
  snow.lineTo(W + 24, roofYAt(W + 24) - 14);
  snow.lineTo(W + 24, roofYAt(W + 24) + 38);
  for (let x = W + 24; x > -24; x -= 48) {
    snow.quadraticCurveTo(x - 24, roofYAt(x - 24) + 52, x - 48, roofYAt(x - 48) + 34);
  }
  snow.closePath();
  g.fillStyle = '#cfe0f4';
  g.fill(snow);
  g.save();
  g.clip(snow);
  for (let x = -10; x < W + 20; x += 24) {
    const ry = roofYAt(x);
    impastoDash(g, x, ry + 4, -0.08, 28, 9, '#f6f2df', '#ffffff', 0.14);
    impastoDash(g, x + 8, ry + 26, -0.06, 26, 8, '#8eb6de', null, -0.1);
  }
  g.restore();
  g.strokeStyle = LINE_BLUE;
  g.lineWidth = 3;
  g.stroke(snow);

  // Subtle woven canvas texture baked over static scene
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.25;
  g.fillStyle = g.createPattern(linenTile(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.restore();

  return c;
});

// ---------------------------------------------------------------------------
// Impasto Chimney matching CHIM
// ---------------------------------------------------------------------------
const chimBodyCache = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  const bw = CHIM.bodyW;

  g.fillStyle = '#182442';
  g.fillRect(x0, 0, bw, 860);

  // Painterly Provençal impasto masonry bricks: crisp painted blocks + layered directional bristle dashes
  const rnd = mulberry32(1895);
  const bh = 32;
  const bwid = 62;
  g.save();
  g.beginPath(); g.rect(x0, 0, bw, 860); g.clip();
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid * 0.5);
    for (let x = x0 - bwid + off; x < x0 + bw + 10; x += bwid) {
      const v = rnd();
      const col = v > 0.72 ? '#b65b34' : v > 0.42 ? '#98402f' : v > 0.18 ? '#72303c' : '#324a7e';
      const hi = v > 0.55 ? '#e4984e' : '#6e94c8';
      const shCol = v > 0.5 ? '#6e2624' : '#1b2c58';
      g.fillStyle = col;
      g.beginPath();
      g.roundRect(x + 2.5, row * bh + 2.5, bwid - 5, bh - 5, 3);
      g.fill();
      // Multi-dash oil texture brushed across each brick
      softImpasto(g, x + bwid * 0.45, row * bh + 10, (rnd() - 0.5) * 0.09, bwid - 16, 6.2, hi, 'rgba(255,232,160,0.28)', 0.08);
      softImpasto(g, x + bwid * 0.55, row * bh + 21, (rnd() - 0.5) * 0.09, bwid - 18, 6.5, shCol, null, -0.06);
    }
  }
  g.restore();

  // Shading + deep ultramarine brush border
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(x0, 0, x0 + bw, 0);
  sh.addColorStop(0, 'rgba(10, 18, 48, 0.52)');
  sh.addColorStop(0.55, 'rgba(10, 18, 48, 0.10)');
  sh.addColorStop(1, 'rgba(255, 224, 130, 0.18)');
  g.fillStyle = sh;
  g.fillRect(x0, 0, bw, 860);
  g.globalCompositeOperation = 'source-over';

  g.strokeStyle = LINE_BLUE;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(x0, 0); g.lineTo(x0, 860);
  g.moveTo(x0 + bw, 0); g.lineTo(x0 + bw, 860);
  g.stroke();

  multiplyAtop(g, g.createPattern(linenTile(), 'repeat'), 0.35);
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#3a5488');
  tg.addColorStop(1, '#8fb2d8');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);

  ctx.fillStyle = '#0d1022';
  ctx.fill(P.opening);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? 1 - imp : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 12, 4, CHIM.cx, CHIM.cy + 12, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(255, 232, 128, ${Math.min(1, 0.85 + boost * 0.2)})`);
  og.addColorStop(0.65, 'rgba(232, 146, 36, 0.55)');
  og.addColorStop(1, 'rgba(160, 60, 20, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();

  ctx.strokeStyle = LINE_BLUE;
  ctx.lineWidth = 3;
  ctx.stroke(P.opening);
  ctx.stroke(P.topFace);

  radialGlow(ctx, CHIM.cx, CHIM.cy - 10, 230, '255,212,96', 0.38 + boost * 0.65, 'lighter');

  // Swirling Van Gogh impasto golden-cream smoke vortices curling up
  for (let i = 0; i < 4; i++) {
    const age = (t * 0.28 + i * 0.25) % 1;
    const sx = CH.cx - 8 + Math.sin(t * 1.4 + i * 1.8) * 28 + age * 46;
    const sy = CH.topY - 24 - age * 280;
    const r = 14 + age * 24;
    const a = 0.65 * (1 - age) * smooth(age * 6);
    ctx.save();
    ctx.globalAlpha = a;
    dashedHaloRing(ctx, sx, sy, r, 6, 4.2, '#f4d97c', '#fff7cc', t * 1.8 + i, 0.58);
    ctx.restore();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBodyCache(), CH.cx - 170, CHIM.faceBottom - 1);

  ctx.fillStyle = '#5c7aa8';
  ctx.fill(P.nearRing, 'evenodd');

  ctx.save();
  ctx.clip(P.frontFace);
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#7294c2');
  fg.addColorStop(1, '#2a4276');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);
  // Thick impasto plaster strokes across the crown face
  for (let x = CHIM.cx - CHIM.rx + 18; x < CHIM.cx + CHIM.rx; x += 32) {
    impastoDash(ctx, x, CHIM.cy + 28, 0.04, 28, 8, x > CHIM.cx ? '#8db2dc' : '#3a5790', '#d8e8f8', 0.08);
  }
  ctx.restore();
  ctx.strokeStyle = LINE_BLUE;
  ctx.lineWidth = 3.2;
  ctx.stroke(P.frontFace);

  // Thick creamy impasto snow mounds on crown shoulders
  const snow = new Path2D();
  const y0 = CHIM.cy;
  const mound = (a, b, pk) => {
    const m = (a + b) * 0.5;
    snow.moveTo(a, y0 + 10);
    snow.bezierCurveTo(a + 2, y0 - pk * 0.7, m - 14, y0 - pk, m, y0 - pk);
    snow.bezierCurveTo(m + 14, y0 - pk, b - 2, y0 - pk * 0.5, b, y0 + 6);
    snow.quadraticCurveTo(m, y0 + 26, a, y0 + 10);
    snow.closePath();
  };
  mound(CHIM.cx - CHIM.rx - 5, CHIM.cx - CHIM.ox - 5, 16);
  mound(CHIM.cx + CHIM.ox + 5, CHIM.cx + CHIM.rx + 5, 18);
  ctx.fillStyle = '#eef4fb';
  ctx.fill(snow);
  ctx.save();
  ctx.clip(snow);
  impastoDash(ctx, CHIM.cx - CHIM.rx + 28, y0, -0.1, 34, 7, '#fff9de', null, 0.14);
  impastoDash(ctx, CHIM.cx + CHIM.rx - 28, y0, 0.1, 34, 7, '#fff9de', null, -0.14);
  ctx.restore();
  ctx.strokeStyle = LINE_BLUE;
  ctx.lineWidth = 2.8;
  ctx.stroke(snow);
}

// ---------------------------------------------------------------------------
// Painterly Impasto Santa, Gift & Sack
// ---------------------------------------------------------------------------
// Dense, cohesive contour-hugging oil brushstrokes anchored in local torso & head space!
const TORSO_STROKES = (() => {
  const rnd = mulberry32(1896);
  const list = [];
  for (let i = 0; i < 62; i++) {
    const x = -72 + rnd() * 158;
    const y = -164 + rnd() * 202;
    const lit = x > 10;
    const col = lit
      ? (rnd() > 0.55 ? '#e85a34' : rnd() > 0.25 ? '#d8382c' : '#f28240')
      : (rnd() > 0.5 ? '#961e2c' : rnd() > 0.25 ? '#721632' : '#4a1b44');
    list.push({
      x, y,
      ang: PI / 2 + (x * 0.004) + (rnd() - 0.5) * 0.24,
      len: 16 + rnd() * 16,
      thick: 5.0 + rnd() * 3.0,
      col,
      hi: lit && rnd() > 0.45 ? 'rgba(255, 224, 146, 0.48)' : null,
    });
  }
  return list;
})();

const BEARD_STROKES = (() => {
  const rnd = mulberry32(1897);
  const list = [];
  for (let i = 0; i < 38; i++) {
    const x = -44 + rnd() * 108;
    const y = 8 + rnd() * 106;
    const lit = x > 8;
    list.push({
      x, y,
      ang: PI / 2 - x * 0.0055 + (rnd() - 0.5) * 0.2,
      len: 14 + rnd() * 14,
      thick: 4.5 + rnd() * 2.6,
      col: lit ? (rnd() > 0.4 ? '#fff9de' : '#f6efcf') : (rnd() > 0.45 ? '#b6d2ea' : '#d8e6f4'),
      hi: lit ? 'rgba(255, 255, 255, 0.72)' : null,
    });
  }
  return list;
})();

function drawLocalImpasto(ctx, m, strokes) {
  ctx.save();
  const cur = ctx.getTransform();
  ctx.setTransform(cur.multiply(m));
  for (const s of strokes) {
    softImpasto(ctx, s.x, s.y, s.ang, s.len, s.thick, s.col, s.hi, 0.16);
  }
  ctx.restore();
}

const SANTA_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 14,
  blur: 7,
  line: LINE_BLUE,
  lineW: 3.3,
  slots: {
    coat: { fill: CRIMSON, shade: CRIMSON_SH, light: 'rgba(255, 212, 128, 0.32)' },
    sleeve: { fill: CRIMSON, shade: CRIMSON_SH, light: 'rgba(255, 212, 128, 0.3)' },
    sleeveBack: { fill: '#961e2a', shade: '#4c112a' },
    hat: { fill: CRIMSON, shade: CRIMSON_SH, light: 'rgba(255, 212, 128, 0.3)' },
    pants: { fill: '#9a202c', shade: '#461430' },
    pantsBack: { fill: '#6c1628', shade: '#300e26' },
    fur: { fill: CREAM, shade: '#89accf', light: 'rgba(255, 248, 210, 0.85)', line: LINE_BLUE },
    furBack: { fill: '#c8d6e6', shade: '#7494ba', line: LINE_BLUE },
    beard: { fill: '#fbf7e8', shade: '#8eb2d8', light: 'rgba(255, 250, 216, 0.9)', line: LINE_BLUE, shadeOff: 10 },
    skin: { fill: '#f3c79e', shade: '#c88068', light: 'rgba(255, 240, 198, 0.7)', line: '#382234' },
    cheek: { fill: 'rgba(232, 92, 74, 0.45)', line: null },
    nose: { fill: '#e8765c', shade: '#b44842', light: 'rgba(255, 234, 186, 0.85)', line: '#382234', shadeOff: 5 },
    mouth: { fill: '#6c1b28', line: null },
    eye: { fill: LINE_BLUE },
    boot: { fill: '#182442', shade: '#0a1126', light: 'rgba(130, 184, 232, 0.4)', line: '#080e20' },
    bootTop: { fill: '#283d6b', shade: '#121f42', line: '#080e20' },
    sole: { fill: '#090e1e', line: null },
    mitten: { fill: '#256c62', shade: '#123e42', light: 'rgba(214, 246, 178, 0.45)', line: LINE_BLUE },
    mittenBack: { fill: '#1c524c', shade: '#0d2c32', line: LINE_BLUE },
    belt: { fill: '#162244', shade: '#0a1228', line: null },
    buckle: { fill: CADMIUM, shade: '#b87416', light: LEMON, line: '#3b2410', shadeOff: 5 },
  },
  paintPart(ctx, name, part) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      if (e.open > 0.2) {
        ctx.fillStyle = '#fff9e6';
        ctx.beginPath(); ctx.ellipse(0, 0, 7.2, 8.2 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2c6cb8';
        ctx.beginPath(); ctx.ellipse(1.5, 0, 5.2, 6.4 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = LINE_BLUE;
        ctx.beginPath(); ctx.ellipse(1.9, 0.2, 3.2, 4.2 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = LEMON;
        ctx.beginPath(); ctx.arc(3.0, -2.4 * e.open, 1.8, 0, TAU); ctx.fill();
        ctx.strokeStyle = LINE_BLUE; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(-7.5, -1.5); ctx.quadraticCurveTo(0, -9.5 * e.open, 8, -3 * e.open); ctx.stroke();
      } else {
        ctx.strokeStyle = LINE_BLUE; ctx.lineWidth = 3.6;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-7.5, 3); ctx.quadraticCurveTo(0, -8, 7.5, 3);
        } else {
          ctx.moveTo(-6.5, 0); ctx.quadraticCurveTo(0, 4, 6.5, 0);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    // Hand-painted impasto oil dashes clipped inside Santa's body, beard, hat, limbs!
    if (name === 'torso') {
      ctx.save(); ctx.clip(part.path);
      drawLocalImpasto(ctx, S.torsoM, TORSO_STROKES);
      ctx.restore();
      ctx.save(); ctx.strokeStyle = LINE_BLUE; ctx.lineWidth = 3.3; ctx.stroke(part.path); ctx.restore();
      return;
    }
    if (name === 'beard') {
      ctx.save(); ctx.clip(part.path);
      drawLocalImpasto(ctx, S.headM, BEARD_STROKES);
      ctx.strokeStyle = 'rgba(46, 88, 148, 0.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.restore();
      ctx.save(); ctx.strokeStyle = LINE_BLUE; ctx.lineWidth = 3; ctx.stroke(part.path); ctx.restore();
      return;
    }
    if (name === 'hat' || name === 'armFront' || name === 'armBack' || name === 'legFront') {
      const rnd = mulberry32(name.length * 1889);
      ctx.save(); ctx.clip(part.path);
      const n = name === 'hat' ? 18 : 14;
      for (let i = 0; i < n; i++) {
        const dx = (rnd() - 0.5) * part.r * 1.15;
        const dy = (rnd() - 0.5) * part.r * 1.15;
        const lit = dx > 0 || dy < 0;
        const col = name === 'armBack'
          ? (lit ? '#b42c32' : '#581632')
          : (lit ? (rnd() > 0.45 ? '#ec6a38' : '#dc3d2c') : '#781834');
        softImpasto(ctx, part.c.x + dx, part.c.y + dy, (rnd() - 0.5) * 0.9, 14 + rnd() * 14, 4.8, col, lit ? 'rgba(255,228,148,0.42)' : null, 0.16);
      }
      ctx.restore();
      ctx.save(); ctx.strokeStyle = LINE_BLUE; ctx.lineWidth = 3.2; ctx.stroke(part.path); ctx.restore();
      return;
    }
    if (name === 'brim' || name === 'hem' || name === 'mustache' || name === 'pompom' || name === 'cuffFront') {
      const rnd = mulberry32(name.length * 1899);
      ctx.save(); ctx.clip(part.path);
      const n = name === 'hem' || name === 'brim' ? 14 : 7;
      for (let i = 0; i < n; i++) {
        const dx = (rnd() - 0.5) * part.r * 1.1;
        const dy = (rnd() - 0.5) * part.r * 0.55;
        softImpasto(ctx, part.c.x + dx, part.c.y + dy, (rnd() - 0.5) * 0.35, 13 + rnd() * 10, 4.2, dy < 0 ? '#fffbe2' : '#b2cee8', null, 0.14);
      }
      ctx.restore();
      ctx.save(); ctx.strokeStyle = LINE_BLUE; ctx.lineWidth = 2.8; ctx.stroke(part.path); ctx.restore();
    }
  },
};

const GIFT_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 8,
  blur: 4,
  line: LINE_BLUE,
  lineW: 2.8,
  slots: {
    box: { fill: '#1e4ea0', shade: '#10285e', light: 'rgba(156, 208, 255, 0.45)' },
    boxTop: { fill: '#3a78c8' },
    boxSide: { fill: '#14326e' },
    ribbon: { fill: CADMIUM, line: '#3b2410' },
    bow: { fill: CADMIUM, shade: '#c47c18', light: LEMON, line: '#3b2410', shadeOff: 5 },
  },
  paintPart(ctx, name, part, spec, G) {
    if (name !== 'front') return false;
    paintPath(ctx, part.path, spec, GIFT_MAT, part);
    ctx.save();
    ctx.clip(part.path);
    const d = new Path2D();
    d.moveTo(-26, -12); d.lineTo(-14, 18);
    d.moveTo(10, -14); d.lineTo(20, 18);
    ctx.strokeStyle = 'rgba(130, 192, 240, 0.55)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke(xf(d, G.m));
    ctx.restore();
    ctx.strokeStyle = LINE_BLUE; ctx.lineWidth = 2.8; ctx.stroke(part.path);
    return true;
  },
};

const SACK_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 24,
  blur: 12,
  line: LINE_BLUE,
  lineW: 3.3,
  fold: { color: 'rgba(22, 32, 68, 0.55)', width: 4 },
  slots: {
    body: { fill: '#c68a38', shade: '#6e3f1e', light: 'rgba(255, 232, 148, 0.5)' },
    frill: { fill: '#dca248', shade: '#7c4c22' },
    tie: { fill: '#2864b4', shade: '#14346c', line: LINE_BLUE },
    patch: { fill: '#cf3a2e', shade: '#761a24', line: LINE_BLUE },
  },
};

// ---------------------------------------------------------------------------
// Impact FX: Swirling Luminous Van Gogh Star-Vortex Rings + Paint-Dash Sparks
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  const k = impactK(pose, 0.6);
  if (k < 0) return;

  impactBeam(ctx, pose, '255,222,96', { width: 200, height: 540, alpha: 0.52 });

  // Swirling concentric dashed Van Gogh vortex rings rising out of the chimney!
  const cx = CH.cx;
  const cy = CH.topY + 6;
  const e = 1 - Math.pow(1 - k, 3);
  ctx.save();
  ctx.globalAlpha = (1 - k) * clamp(k * 16);
  for (let ring = 0; ring < 3; ring++) {
    const rx = 68 + (135 + ring * 68) * e;
    const ry = 18 + (30 + ring * 16) * e;
    const dashes = 10 + ring * 4;
    const rot = k * 2.2 * (ring % 2 === 0 ? 1 : -1) + ring * 0.5;
    const col = ring === 0 ? LEMON : ring === 1 ? CADMIUM : '#8ec8ec';
    ctx.strokeStyle = col;
    ctx.lineWidth = (9 - ring * 1.8) * (1 - k * 0.4);
    ctx.lineCap = 'round';
    const step = TAU / dashes;
    for (let i = 0; i < dashes; i++) {
      const a0 = rot + i * step;
      const a1 = a0 + step * 0.62;
      ctx.beginPath();
      ctx.ellipse(cx, cy - ring * 16 * e, rx, ry, 0, a0, a1);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Swirling luminous Van Gogh star-vortex rising above the chimney mouth!
  const vy = cy - 72 - e * 68;
  ctx.save();
  ctx.globalAlpha = (1 - k) * clamp(k * 18);
  dashedHaloRing(ctx, cx, vy, 22 + e * 68, 10, 6.2, LEMON, '#ffffff', k * 3.2, 0.62);
  dashedHaloRing(ctx, cx, vy, 44 + e * 105, 14, 5.4, CADMIUM, LEMON, -k * 2.6, 0.58);
  dashedHaloRing(ctx, cx, vy, 66 + e * 140, 16, 4.6, '#8ec8ec', '#ffffff', k * 2.0, 0.55);
  ctx.restore();

  // Thick curved yellow / white / cerulean oil-paint dash sparks bursting high!
  burst(ctx, pose, 1898, 30, (c, x, y, s, a, i, rnd, bk) => {
    c.save();
    c.globalAlpha = a;
    const ang = -PI / 2 + (i % 7 - 3) * 0.35 + bk * 2.4;
    const col = i % 3 === 0 ? LEMON : i % 3 === 1 ? CADMIUM : '#8ecaf0';
    softImpasto(c, x, y - 26, ang, s * 1.5, Math.max(4, s * 0.38), col, '#ffffff', 0.24);
    c.restore();
  }, { speed: [340, 740], spread: 1.05, gravity: 620, size: [13, 24] });
}

// ---------------------------------------------------------------------------
// Exported Era 9: AD 1889 · 印象派星夜
// ---------------------------------------------------------------------------
export const drawStarry = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bgCache(), 0, 0);

    // Animated shimmering outer dashed halo arcs on the moon & bright stars (gentle swirl!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34 + 0.14 * Math.sin(t * 2.6);
    dashedHaloRing(ctx, 825, 525, 102, 16, 4.8, '#ffe980', null, t * 0.35, 0.52);
    ctx.globalAlpha = 0.3 + 0.14 * Math.cos(t * 2.2);
    dashedHaloRing(ctx, 350, 635, 96, 12, 4.4, '#92c8ec', null, -t * 0.45, 0.55);
    for (let i = 0; i < 3; i++) {
      const st = STARS[i];
      ctx.globalAlpha = 0.28 + 0.16 * Math.sin(t * 3.1 + i * 1.7);
      dashedHaloRing(ctx, st.x, st.y, st.r + 22, 8, 3.6, '#fff2a4', null, t * 0.5 + i, 0.48);
    }
    ctx.restore();

    // Far swirling starlight motes
    drift(ctx, t, { seed: 1899, count: 28, x0: 120, x1: 980, y0: 320, y1: 1280, vy: 28, vx: 22, sway: 24, size: [4, 9] }, (c, x, y, s, i) => {
      c.save();
      c.globalAlpha = 0.58;
      impastoDash(c, x, y, 0.4 + Math.sin(t + i) * 0.4, s * 1.6, s * 0.42, i % 2 ? LEMON : '#a8d4f2', null, 0.2);
      c.restore();
    });

    drawChimneyBack(ctx, t, pose);

    // Impasto sack
    const sy = roofYAt(STAGE.sack.x) + 12;
    contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 104, 18, '8,18,48', 0.52);
    const sack = buildSack(STAGE.sack.x, sy, 1);
    paintSack(ctx, sack, SACK_MAT);
    // Clipped impasto strokes on the sack
    ctx.save();
    ctx.clip(sack.body.path);
    const srnd = mulberry32(1900);
    for (let i = 0; i < 24; i++) {
      const sx = STAGE.sack.x + (srnd() - 0.5) * 140;
      const ssy = sy - 16 - srnd() * 116;
      softImpasto(ctx, sx, ssy, 1.2 + (srnd() - 0.5) * 0.35, 18 + srnd() * 10, 5.2, sx > STAGE.sack.x ? '#e6b252' : '#804820', sx > STAGE.sack.x ? 'rgba(255,244,186,0.4)' : null, 0.14);
    }
    ctx.restore();

    santaGroundShadows(ctx, pose, roofYAt, '8,18,48', 0.48);

    // Santa painted in Van Gogh impasto
    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Swirling golden starlight rim + warm hearth bounce + oil linen texture on Santa
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).linen, 'multiply', 0.22);
    maskRim(ctx, mask, LIGHT, 7.5, 'rgba(255, 232, 126, 1)', 0.68, 'screen');
    const imp = impactK(pose, 0.55);
    const warm = 0.36 + (imp >= 0 ? (1 - imp) * 0.55 : 0);
    maskWash(ctx, mask, CH.cx - 10, CH.topY - 12, 340, '255,198,82', warm, 'soft-light');

    if (pose.gift.visible && !pose.gift.held) {
      paintGift(ctx, pose.gift, GIFT_MAT);
    }

    drawChimneyFront(ctx);
    drawImpact(ctx, pose);

    // Near-layer swirling painterly snow/starlight paint-dashes
    drift(ctx, t, { seed: 1901, count: 30, x0: 110, x1: 980, y0: 280, y1: 1760, vy: 64, vx: 18, sway: 32, size: [6, 12] }, (c, x, y, s, i) => {
      c.save();
      c.globalAlpha = 0.78;
      const col = i % 3 === 0 ? LEMON : '#dcecf8';
      impastoDash(c, x, y, -0.35 + Math.sin(t * 1.4 + i) * 0.3, s * 1.5, s * 0.44, col, '#ffffff', 0.22);
      c.restore();
    });
  },

  overlay(ctx, pose) {
    impactFlash(ctx, pose, '255,232,126', 0.16, 0.12);
    // Subtle woven oil-painting linen canvas texture across the whole screen
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = pats(ctx).linen;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Warm museum-canvas edge vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.28, W * 0.5, H * 0.5, H * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 12, 30, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  },
};

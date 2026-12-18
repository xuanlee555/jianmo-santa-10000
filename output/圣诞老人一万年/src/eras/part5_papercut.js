// ERA 14: 2008 — Layered Handcrafted Paper-Cut Pop-Up Diorama & Lightbox (立体剪纸书)
// Multi-plane matte cardstock with realistic soft drop shadows, warm golden lightbox glow,
// and delicate Chinese jianzhi (剪纸窗花) openwork motifs clipped inside Santa's coat & sack.

import { W, H, STAGE, roofYAt, clamp, lerp } from '../rig.js';
import { mulberry32 } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, buildSanta, shiftPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, impactBeam, shockRing, burst, impactK, impactFlash } from '../fx.js';
import {
  PI, TAU, CH, makeCanvas, lazy, roofArea,
  silMask, maskRim, maskWash, maskTexture, castMaskShadow, drift, buildPaperGrain,
} from './part5_common.js';

const LIGHT = { x: 0.52, y: -0.85 }; // Warm top-right backlit lightbox direction
const SHADOW_COL = 'rgba(28, 16, 10, 0.34)';

// Cached tactile matte cardstock texture
const paperTile = lazy(() => buildPaperGrain(2008, 256, 28));
let paperPat = null;
function getPaperPat(ctx) {
  if (!paperPat) paperPat = ctx.createPattern(paperTile(), 'repeat');
  return paperPat;
}

function setPaperShadow(g, blur = 14, oy = 8, ox = 3, alpha = 0.34) {
  g.shadowColor = `rgba(28, 16, 10, ${alpha})`;
  g.shadowBlur = blur;
  g.shadowOffsetX = ox;
  g.shadowOffsetY = oy;
}
function clearShadow(g) {
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = 0;
}

// Intricate 6-point cut-paper snowflake / jianzhi window flower (剪纸雪花窗花)
function drawCutSnowflake(g, x, y, r, color, lw = 2.2) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // Center hex floret
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    const px = Math.cos(a) * r * 0.24;
    const py = Math.sin(a) * r * 0.24;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.stroke();
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * TAU) / 6);
    // Main branch
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    // Outer & inner chevron V-cuts
    g.moveTo(-r * 0.24, -r * 0.44);
    g.lineTo(0, -r * 0.62);
    g.lineTo(r * 0.24, -r * 0.44);
    g.moveTo(-r * 0.17, -r * 0.72);
    g.lineTo(0, -r * 0.88);
    g.lineTo(r * 0.17, -r * 0.72);
    g.stroke();
    // Diamond petal tip
    g.beginPath();
    g.moveTo(0, -r * 1.04);
    g.lineTo(r * 0.11, -r * 0.92);
    g.lineTo(0, -r * 0.80);
    g.lineTo(-r * 0.11, -r * 0.92);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();
}

// Delicate Chinese jianzhi rosette / cloud scroll motif for clipping inside coat/sack
function drawJianzhiMotif(g, x, y, r, color) {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = Math.max(1.5, r * 0.08);
  // 8-petal cut-paper floral star
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * TAU) / 8);
    g.beginPath();
    g.moveTo(0, -r * 0.22);
    g.quadraticCurveTo(r * 0.20, -r * 0.56, 0, -r);
    g.quadraticCurveTo(-r * 0.20, -r * 0.56, 0, -r * 0.22);
    g.closePath();
    g.fill();
    g.restore();
  }
  // Cutout ring with scalloped dots
  g.beginPath();
  g.arc(0, 0, r * 1.18, 0, TAU);
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + PI / 8;
    g.beginPath();
    g.arc(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, r * 0.1, 0, TAU);
    g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// Layered Cut-Paper Santa, Gift, and Sack Materials
// ---------------------------------------------------------------------------
// Parts that sit distinctly raised over lower paper layers get crisp physical paper drop shadows!
const RAISED_PARTS = new Set([
  'torso', 'hat', 'face', 'beard', 'mustache', 'nose', 'brim', 'pompom',
  'armFront', 'cuffFront', 'mittenFront', 'hem', 'buckle', 'bootTopFront',
]);

const SANTA_MAT = {
  mode: 'flat',
  light: LIGHT,
  line: 'rgba(64, 30, 18, 0.26)', // Subtle cut-paper edge crease
  lineW: 1.4,
  slots: {
    coat:       { fill: '#cf2a2a', line: 'rgba(110, 18, 16, 0.34)' },
    sleeve:     { fill: '#d6302e', line: 'rgba(110, 18, 16, 0.34)' },
    sleeveBack: { fill: '#a41d22', line: 'rgba(84, 14, 14, 0.35)' },
    hat:        { fill: '#cf2a2a', line: 'rgba(110, 18, 16, 0.34)' },
    pants:      { fill: '#ad2024', line: 'rgba(84, 14, 14, 0.34)' },
    pantsBack:  { fill: '#88171c', line: 'rgba(68, 10, 12, 0.38)' },
    fur:        { fill: '#faf3e5', line: 'rgba(138, 106, 78, 0.34)' },
    furBack:    { fill: '#e5d8c2', line: 'rgba(120, 92, 66, 0.34)' },
    beard:      { fill: '#fbf5e8', line: 'rgba(138, 106, 78, 0.36)' },
    skin:       { fill: '#f4cba2', line: 'rgba(138, 86, 56, 0.32)' },
    cheek:      { fill: 'rgba(218, 96, 74, 0.45)', line: null },
    nose:       { fill: '#df5648', line: 'rgba(118, 32, 26, 0.34)' },
    mouth:      { fill: '#7e1e20', line: null },
    eye:        { fill: '#2c1810' },
    boot:       { fill: '#3c251d', line: 'rgba(26, 14, 10, 0.4)' },
    bootTop:    { fill: '#563628', line: 'rgba(26, 14, 10, 0.35)' },
    sole:       { fill: '#241510', line: null },
    mitten:     { fill: '#2a6258', line: 'rgba(16, 44, 38, 0.4)' },
    mittenBack: { fill: '#1e463f', line: 'rgba(12, 34, 30, 0.4)' },
    belt:       { fill: '#3a241b', line: 'rgba(24, 12, 8, 0.35)' },
    buckle:     { fill: '#eab848', line: 'rgba(122, 78, 18, 0.45)' },
  },
  paintPart(ctx, name, part, spec, S) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      if (e.open > 0.16) {
        // Die-cut espresso paper eye with tiny punched cream glint dot
        setPaperShadow(ctx, 4, 2, 1, 0.25);
        ctx.fillStyle = '#2c1810';
        ctx.beginPath();
        ctx.ellipse(0, 0.3, 6.2, 8.6 * e.open, 0, 0, TAU);
        ctx.fill();
        clearShadow(ctx);
        // Tiny warm cream punched paper highlight
        ctx.fillStyle = '#fbf4e4';
        ctx.beginPath();
        ctx.arc(1.9, -2.5 * e.open, 2.2, 0, TAU);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#2c1810';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-7.5, 3);
          ctx.quadraticCurveTo(0, -8.2, 7.5, 3);
        } else {
          ctx.moveTo(-6.5, 0);
          ctx.quadraticCurveTo(0, 4.4, 6.5, 0);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }

    // Custom tactile layered-cardstock renderer with physical paper drop shadow + top-edge thickness bevel!
    const clip = part.clip ? S.parts[part.clip].path : null;
    ctx.save();
    if (clip) ctx.clip(clip);

    if (RAISED_PARTS.has(name)) {
      setPaperShadow(ctx, 10, 5, 2, 0.32);
    } else if (name !== 'cheek' && name !== 'mouth') {
      setPaperShadow(ctx, 5, 3, 1, 0.22);
    }
    ctx.fillStyle = spec.fill;
    ctx.fill(part.path);
    clearShadow(ctx);

    // Subtle cardstock gradient across the sheet (warm top-right lightbox falloff)
    if (part.c && part.r > 14 && name !== 'cheek' && name !== 'mouth') {
      ctx.save();
      ctx.clip(part.path);
      const gr = ctx.createLinearGradient(
        part.c.x + LIGHT.x * part.r, part.c.y + LIGHT.y * part.r,
        part.c.x - LIGHT.x * part.r, part.c.y - LIGHT.y * part.r,
      );
      gr.addColorStop(0, 'rgba(255, 248, 226, 0.16)');
      gr.addColorStop(0.55, 'rgba(255, 248, 226, 0)');
      gr.addColorStop(1, 'rgba(42, 20, 10, 0.16)');
      ctx.fillStyle = gr;
      ctx.fill(part.path);
      // Crisp 1.8px sunlit paper cut edge (simulates 300gsm thick cut cardstock edge catching light!)
      ctx.strokeStyle = 'rgba(255, 250, 236, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.stroke(shiftPath(part.path, LIGHT.x * 1.2, LIGHT.y * 1.2));
      ctx.restore();
    }

    if (spec.line) {
      ctx.strokeStyle = spec.line;
      ctx.lineWidth = 1.4;
      ctx.lineJoin = 'round';
      ctx.stroke(part.path);
    }
    ctx.restore();
    return true;
  },
  afterPart(ctx, name, part, S) {
    // Delicate white paper-cut window flower & snowflake openwork clipped cleanly inside Santa's red coat!
    if (name === 'torso') {
      ctx.save();
      ctx.clip(part.path);
      // Transform local torso coordinates so motifs move locked with Santa's body
      ctx.save();
      const tm = S.torsoM;
      ctx.transform(tm.a, tm.b, tm.c, tm.d, tm.e, tm.f);
      // Subtle paper fold center crease down coat
      ctx.strokeStyle = 'rgba(255, 245, 226, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, -160);
      ctx.quadraticCurveTo(-8, -70, -14, 34);
      ctx.stroke();
      // Cut-out white jianzhi floral lattice medallions & snow dots along the coat skirt & chest!
      drawJianzhiMotif(ctx, -26, -88, 22, 'rgba(252, 244, 228, 0.78)');
      drawCutSnowflake(ctx, -36, 6, 17, 'rgba(252, 244, 228, 0.76)', 1.8);
      drawCutSnowflake(ctx, 14, 10, 14, 'rgba(252, 244, 228, 0.72)', 1.6);
      // Scalloped paper-cut lace dots along coat hem edge
      ctx.fillStyle = 'rgba(252, 244, 228, 0.72)';
      for (let x = -64; x <= 44; x += 18) {
        ctx.beginPath();
        ctx.arc(x, -46, 3.1, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    } else if (name === 'hat') {
      // Paper-cut snowflake & stitched lattice accent inside the red paper hat
      ctx.save();
      ctx.clip(part.path);
      drawCutSnowflake(ctx, part.c.x - 4, part.c.y - 2, 16, 'rgba(252, 244, 228, 0.72)', 1.7);
      ctx.restore();
    } else if (name === 'armFront') {
      // Tiny paper-cut snowflake lace on the front sleeve
      ctx.save();
      ctx.clip(part.path);
      drawCutSnowflake(ctx, part.c.x, part.c.y, 13, 'rgba(252, 244, 228, 0.65)', 1.5);
      ctx.restore();
    } else if (name === 'beard') {
      // Sculpted layered paper curl ridges inside the cream beard
      ctx.save();
      ctx.clip(part.path);
      setPaperShadow(ctx, 5, 3, 1, 0.25);
      ctx.strokeStyle = '#efe3cc';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      clearShadow(ctx);
      ctx.strokeStyle = '#fffbf2';
      ctx.lineWidth = 2.0;
      ctx.stroke(shiftPath(S.beardCurls, 1, -1.5));
      ctx.restore();
    } else if (name === 'mittenFront') {
      // Tiny cream cut-paper star accent on teal mitten
      ctx.save();
      ctx.clip(part.path);
      drawCutSnowflake(ctx, part.c.x, part.c.y, 9, 'rgba(250, 243, 229, 0.7)', 1.2);
      ctx.restore();
    }
  },
};

const GIFT_MAT = {
  mode: 'flat',
  light: LIGHT,
  line: 'rgba(72, 42, 22, 0.35)',
  lineW: 1.6,
  slots: {
    box:     { fill: '#eab84a' },
    boxTop:  { fill: '#f8d678' },
    boxSide: { fill: '#c68c2c' },
    ribbon:  { fill: '#cf2a2a' },
    bow:     { fill: '#dc3430' },
  },
  paintPart(ctx, name, part, spec) {
    ctx.save();
    setPaperShadow(ctx, 8, 5, 2, 0.3);
    ctx.fillStyle = spec.fill;
    ctx.fill(part.path);
    clearShadow(ctx);
    ctx.strokeStyle = 'rgba(255, 250, 236, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke(part.path);
    if (name === 'front') {
      ctx.save();
      ctx.clip(part.path);
      drawCutSnowflake(ctx, part.c.x, part.c.y, 13, 'rgba(255, 250, 232, 0.55)', 1.3);
      ctx.restore();
    }
    ctx.restore();
    return true;
  },
};

const SACK_MAT = {
  mode: 'flat',
  light: LIGHT,
  line: 'rgba(74, 38, 22, 0.35)',
  lineW: 1.8,
  fold: { color: 'rgba(104, 54, 28, 0.32)', width: 3.2 },
  slots: {
    body:  { fill: '#cc8852' },
    frill: { fill: '#dc9a64' },
    tie:   { fill: '#cf2a2a' },
    patch: { fill: '#2c6258' },
  },
};

// ---------------------------------------------------------------------------
// 4-Layer Stacked Cut-Paper Diorama Background (cached offscreen!)
// ---------------------------------------------------------------------------
const MOON = { x: 798, y: 500, r: 74 };

function cutPine(g, x, baseY, h, w) {
  // Hand-cut 3-tier notched Nordic/Chinese paper spruce silhouette
  g.beginPath();
  g.moveTo(x, baseY - h);
  g.lineTo(x + w * 0.28, baseY - h * 0.64);
  g.lineTo(x + w * 0.14, baseY - h * 0.64);
  g.lineTo(x + w * 0.40, baseY - h * 0.30);
  g.lineTo(x + w * 0.22, baseY - h * 0.30);
  g.lineTo(x + w * 0.50, baseY);
  g.lineTo(x - w * 0.50, baseY);
  g.lineTo(x - w * 0.22, baseY - h * 0.30);
  g.lineTo(x - w * 0.40, baseY - h * 0.30);
  g.lineTo(x - w * 0.14, baseY - h * 0.64);
  g.lineTo(x - w * 0.28, baseY - h * 0.64);
  g.closePath();
  g.fill();
}

const bgDiorama = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const pat = g.createPattern(paperTile(), 'repeat');

  // --- PLANE 0: Warm Golden Lightbox Backplate (glowing translucent honey-cream paper) ---
  const lb = g.createRadialGradient(MOON.x, MOON.y + 80, 40, W * 0.56, 780, 960);
  lb.addColorStop(0.00, '#fffce8');
  lb.addColorStop(0.32, '#fce4ab');
  lb.addColorStop(0.70, '#ebc488');
  lb.addColorStop(1.00, '#d8a670');
  g.fillStyle = lb;
  g.fillRect(0, 0, W, H);

  // --- PLANE 1: Warm Cream Cardstock Sky Sheet with Die-Cut Moon Window & Punched Stars ---
  // Draw sky paper with evenodd cutout for the glowing circular moon + star punches!
  const skySheet = new Path2D();
  skySheet.rect(-40, -40, W + 80, 1280);
  // Die-cut moon window cutout
  skySheet.moveTo(MOON.x + MOON.r, MOON.y);
  skySheet.arc(MOON.x, MOON.y, MOON.r, 0, TAU, true);
  // Delicate punched-out diamond & circular star perforations (avoiding center badge x 400..690, y 390..480)
  const rndStar = mulberry32(20081);
  for (let i = 0; i < 36; i++) {
    const sx = 120 + rndStar() * (W - 240);
    const sy = 290 + rndStar() * 440;
    if (Math.hypot(sx - MOON.x, sy - MOON.y) < MOON.r + 65) continue;
    if (sx > 395 && sx < 695 && sy > 385 && sy < 485) continue;
    const sr = 4.5 + rndStar() * 7.5;
    if (i % 3 === 0) {
      // 4-point star punch hole
      skySheet.moveTo(sx, sy - sr * 1.4);
      skySheet.lineTo(sx - sr * 0.35, sy - sr * 0.35);
      skySheet.lineTo(sx - sr * 1.4, sy);
      skySheet.lineTo(sx - sr * 0.35, sy + sr * 0.35);
      skySheet.lineTo(sx, sy + sr * 1.4);
      skySheet.lineTo(sx + sr * 0.35, sy + sr * 0.35);
      skySheet.lineTo(sx + sr * 1.4, sy);
      skySheet.lineTo(sx + sr * 0.35, sy - sr * 0.35);
      skySheet.closePath();
    } else {
      skySheet.moveTo(sx + sr * 0.55, sy);
      skySheet.arc(sx, sy, sr * 0.55, 0, TAU, true);
    }
  }
  g.save();
  setPaperShadow(g, 14, 7, 3, 0.36);
  const creamGrad = g.createLinearGradient(0, 260, 0, 1180);
  creamGrad.addColorStop(0, '#f7f0e2');
  creamGrad.addColorStop(0.65, '#f2e4ce');
  creamGrad.addColorStop(1, '#ecd2b2');
  g.fillStyle = creamGrad;
  g.fill(skySheet, 'evenodd');
  clearShadow(g);
  g.restore();

  // Concentric paper-cut scallop ring framing the moon cutout (like a lightbox lantern aperture!)
  g.save();
  const moonHalo = new Path2D();
  moonHalo.arc(MOON.x, MOON.y, MOON.r + 30, 0, TAU);
  moonHalo.moveTo(MOON.x + MOON.r + 6, MOON.y);
  moonHalo.arc(MOON.x, MOON.y, MOON.r + 6, 0, TAU, true);
  setPaperShadow(g, 12, 6, 2, 0.28);
  g.fillStyle = '#efe0c8';
  g.fill(moonHalo, 'evenodd');
  clearShadow(g);
  // Subtle cut-paper scalloped sunburst notches around the moon ring
  g.strokeStyle = 'rgba(212, 154, 106, 0.42)';
  g.lineWidth = 2;
  g.setLineDash([5, 7]);
  g.beginPath();
  g.arc(MOON.x, MOON.y, MOON.r + 18, 0, TAU);
  g.stroke();
  g.setLineDash([]);
  g.restore();

  // Layered scalloped cut-paper clouds suspended across the sky (graceful pillowy rounded ends, zero flat walls!)
  const clouds = [
    { cx: 225, cy: 655, rx: 145, ry: 34, bumps: 5, col: '#faf3e6', seed: 11 },
    { cx: 830, cy: 668, rx: 165, ry: 36, bumps: 6, col: '#f3e5ce', seed: 12 },
    { cx: 470, cy: 765, rx: 215, ry: 36, bumps: 7, col: '#edd7b8', seed: 13 },
  ];
  for (const cl of clouds) {
    const rndC = mulberry32(cl.seed);
    const cp = new Path2D();
    // Build pillowy hand-cut paper cloud from overlapping round lobes + gently curved belly
    const n = cl.bumps;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const env = Math.sin(u * PI);
      const lx = cl.cx + (u - 0.5) * cl.rx * 1.75;
      const ly = cl.cy - env * cl.ry * (0.45 + rndC() * 0.35);
      const lr = 24 + env * cl.ry * (0.85 + rndC() * 0.35);
      cp.moveTo(lx + lr, ly);
      cp.arc(lx, ly, lr, 0, TAU);
    }
    // Rounded pill base so bottom edge is soft and organic
    cp.moveTo(cl.cx - cl.rx * 0.85, cl.cy + 14);
    cp.roundRect(cl.cx - cl.rx * 0.92, cl.cy - 10, cl.rx * 1.84, 30, 15);
    g.save();
    setPaperShadow(g, 13, 8, 3, 0.28);
    g.fillStyle = cl.col;
    g.fill(cp);
    clearShadow(g);
    g.restore();
  }

  // --- PLANE 2A: Far Cut-Paper Mountain & Pine Forest Ridge (Warm Peach Cardstock #e6cba8) ---
  g.save();
  setPaperShadow(g, 16, -6, 0, 0.24); // upward + outward depth cast onto sky behind
  const ridge1 = new Path2D();
  ridge1.moveTo(-40, 1400);
  ridge1.lineTo(-40, 960);
  for (let x = -40; x <= W + 40; x += 40) {
    const y = 935 + Math.sin(x * 0.006 + 0.8) * 44 + Math.cos(x * 0.015) * 16;
    ridge1.lineTo(x, y);
  }
  ridge1.lineTo(W + 40, 1400);
  ridge1.closePath();
  g.fillStyle = '#e6cba8';
  g.fill(ridge1);
  // Hand-cut pine tree silhouettes emerging directly from the peach ridge sheet
  const rp1 = mulberry32(20082);
  for (let i = 0; i < 24; i++) {
    const tx = 40 + (i / 23) * (W - 80) + (rp1() - 0.5) * 28;
    const ty = 946 + Math.sin(tx * 0.006 + 0.8) * 44 + Math.cos(tx * 0.015) * 16;
    cutPine(g, tx, ty + 18, 48 + rp1() * 54, 34 + rp1() * 24);
  }
  clearShadow(g);
  g.restore();

  // --- PLANE 2B: Closer Cut-Paper Forest Ridge (Warm Terracotta Cardstock #d49a6a) ---
  g.save();
  setPaperShadow(g, 16, 8, 3, 0.34);
  const ridge2 = new Path2D();
  ridge2.moveTo(-40, 1400);
  ridge2.lineTo(-40, 1020);
  for (let x = -40; x <= W + 40; x += 36) {
    const y = 1005 + Math.sin(x * 0.0085 + 2.4) * 38 + Math.sin(x * 0.022) * 12;
    ridge2.lineTo(x, y);
  }
  ridge2.lineTo(W + 40, 1400);
  ridge2.closePath();
  g.fillStyle = '#d49a6a';
  g.fill(ridge2);
  const rp2 = mulberry32(20083);
  for (let i = 0; i < 20; i++) {
    const tx = 50 + (i / 19) * (W - 100) + (rp2() - 0.5) * 32;
    const ty = 1018 + Math.sin(tx * 0.0085 + 2.4) * 38 + Math.sin(tx * 0.022) * 12;
    cutPine(g, tx, ty + 20, 62 + rp2() * 68, 44 + rp2() * 26);
  }
  clearShadow(g);
  g.restore();

  // --- PLANE 3: Midground Cut-Paper Scalloped Snowy Village (Pine-Teal #2e6258 & #1e423d) ---
  const village = [
    { x: 56,  w: 158, top: 1034, roof: 68, col: '#2e6258', lit: true },
    { x: 218, w: 148, top: 1078, roof: 56, col: '#245249', lit: true },
    { x: 372, w: 174, top: 1020, roof: 72, col: '#2e6258', lit: true },
    { x: 552, w: 132, top: 1090, roof: 50, col: '#1e423d', lit: false },
    { x: 850, w: 186, top: 1024, roof: 74, col: '#245249', lit: true },
  ];
  // Warm golden lightbox glow behind village windows
  const vGlow = g.createLinearGradient(0, 1020, 0, 1280);
  vGlow.addColorStop(0, 'rgba(255, 224, 134, 0)');
  vGlow.addColorStop(0.6, 'rgba(255, 214, 118, 0.34)');
  vGlow.addColorStop(1, 'rgba(255, 200, 96, 0.5)');
  g.fillStyle = vGlow;
  g.fillRect(0, 1020, W, 260);

  const rw = mulberry32(20084);
  for (const h of village) {
    const base = 1350;
    // House silhouette with pitched gable roof cut from pine-teal cardstock
    const hp = new Path2D();
    hp.moveTo(h.x, base);
    hp.lineTo(h.x, h.top);
    hp.lineTo(h.x - 16, h.top + 6);
    hp.lineTo(h.x + h.w * 0.5, h.top - h.roof);
    hp.lineTo(h.x + h.w + 16, h.top + 6);
    hp.lineTo(h.x + h.w, h.top);
    hp.lineTo(h.x + h.w, base);
    hp.closePath();

    g.save();
    setPaperShadow(g, 16, 9, 4, 0.38);
    g.fillStyle = h.col;
    g.fill(hp);
    clearShadow(g);
    g.restore();

    // Backlit punched-out warm golden windows with paper cross-mullions
    for (let wy = h.top + 28; wy < base - 90; wy += 56) {
      for (let wx = h.x + 22; wx < h.x + h.w - 38; wx += 48) {
        const isLit = h.lit && rw() > 0.22;
        if (isLit) {
          // Soft warm lightbox bleed on surrounding teal paper
          const wg = g.createRadialGradient(wx + 14, wy + 18, 2, wx + 14, wy + 18, 40);
          wg.addColorStop(0, 'rgba(255, 226, 138, 0.38)');
          wg.addColorStop(1, 'rgba(255, 204, 102, 0)');
          g.fillStyle = wg;
          g.fillRect(wx - 26, wy - 22, 80, 80);
          // Warm glowing backlit vellum pane
          const pg = g.createLinearGradient(0, wy, 0, wy + 34);
          pg.addColorStop(0, '#fff5c4');
          pg.addColorStop(1, '#f8be56');
          g.fillStyle = pg;
        } else {
          g.fillStyle = '#15312c';
        }
        // Arched Nordic cutout window
        g.beginPath();
        g.moveTo(wx, wy + 34);
        g.lineTo(wx, wy + 12);
        g.arc(wx + 14, wy + 12, 14, PI, 0);
        g.lineTo(wx + 28, wy + 34);
        g.closePath();
        g.fill();
        // Paper window frame mullions
        g.fillStyle = h.col;
        g.fillRect(wx + 12.5, wy - 2, 3, 36);
        g.fillRect(wx - 1, wy + 17, 30, 3);
      }
    }

    // Separate stacked cream cardstock scalloped snow cap glued onto the roof!
    const cap = new Path2D();
    cap.moveTo(h.x - 20, h.top + 8);
    cap.lineTo(h.x + h.w * 0.5, h.top - h.roof - 8);
    cap.lineTo(h.x + h.w + 20, h.top + 8);
    cap.quadraticCurveTo(h.x + h.w + 6, h.top + 20, h.x + h.w * 0.5, h.top - h.roof + 14);
    cap.quadraticCurveTo(h.x - 6, h.top + 20, h.x - 20, h.top + 8);
    cap.closePath();
    g.save();
    setPaperShadow(g, 10, 6, 2, 0.34);
    g.fillStyle = '#faf3e5';
    g.fill(cap);
    clearShadow(g);
    g.restore();
  }

  // Dark foreground pine-teal cut-paper pine trees tucked behind roofline
  g.save();
  setPaperShadow(g, 14, 8, 3, 0.36);
  g.fillStyle = '#1e423d';
  cutPine(g, 196, 1320, 142, 82);
  cutPine(g, 568, 1298, 118, 68);
  cutPine(g, 874, 1270, 134, 78);
  clearShadow(g);
  g.restore();

  // --- PLANE 4: Foreground Cut-Paper Roof Deck (Stacked Scalloped Cardstock!) ---
  const rArea = roofArea(0, 40);
  g.save();
  // Cast shadow upward onto village behind the foreground roof
  setPaperShadow(g, 18, -6, 0, 0.32);
  g.fillStyle = '#8b3428';
  g.fill(rArea);
  clearShadow(g);

  // Stacked scalloped paper shingle rows glued onto the roof deck
  g.clip(rArea);
  const rowCols = ['#b04838', '#9c3d30', '#8c3329', '#7d2c24'];
  for (let row = 0; row < 14; row++) {
    const rp = new Path2D();
    const yOff = 48 + row * 46;
    rp.moveTo(-40, H + 100);
    rp.lineTo(-40, roofYAt(-40) + yOff);
    for (let x = -40; x < W + 60; x += 64) {
      const mx = x + 32;
      const nx = x + 64;
      rp.quadraticCurveTo(mx, roofYAt(mx) + yOff + 22, nx, roofYAt(nx) + yOff);
    }
    rp.lineTo(W + 60, H + 100);
    rp.closePath();
    g.save();
    setPaperShadow(g, 10, -5, 0, 0.30);
    g.fillStyle = rowCols[row % rowCols.length];
    g.fill(rp);
    clearShadow(g);
    // Crisp paper edge highlight along each scalloped shingle row
    g.strokeStyle = 'rgba(255, 232, 206, 0.22)';
    g.lineWidth = 2;
    g.stroke(rp);
    g.restore();
  }

  // Hand-cut round backlit attic dormer window (剪纸圆窗) nestled in the lower-left roof slope!
  const wx = 356;
  const wy = 1562;
  const wr = 74;
  // Warm radial lightbox glow spilling onto surrounding terracotta shingles
  const dwG = g.createRadialGradient(wx, wy, 10, wx, wy, wr * 2.4);
  dwG.addColorStop(0, 'rgba(255, 224, 134, 0.38)');
  dwG.addColorStop(1, 'rgba(255, 190, 96, 0)');
  g.fillStyle = dwG;
  g.fillRect(wx - wr * 2.5, wy - wr * 2.5, wr * 5, wr * 5);
  // Outer scalloped cream cardstock window ring
  g.save();
  setPaperShadow(g, 14, 8, 3, 0.38);
  g.fillStyle = '#faf3e5';
  g.beginPath();
  g.arc(wx, wy, wr + 14, 0, TAU);
  g.fill();
  clearShadow(g);
  // Backlit golden vellum glass interior
  const wgIn = g.createRadialGradient(wx, wy - 10, 6, wx, wy, wr);
  wgIn.addColorStop(0, '#fff9d6');
  wgIn.addColorStop(0.65, '#f9d47c');
  wgIn.addColorStop(1, '#e69f48');
  g.fillStyle = wgIn;
  g.beginPath();
  g.arc(wx, wy, wr, 0, TAU);
  g.fill();
  // Cut-paper pine-teal tiny tree + star silhouette inside the backlit window!
  g.save();
  g.beginPath();
  g.arc(wx, wy, wr, 0, TAU);
  g.clip();
  g.fillStyle = '#245249';
  cutPine(g, wx, wy + wr + 4, wr * 1.45, wr * 1.15);
  g.fillStyle = '#cf2a2a';
  g.beginPath();
  g.arc(wx, wy - wr * 0.48, 8, 0, TAU);
  g.fill();
  // Cream paper circular window mullions
  g.strokeStyle = '#faf3e5';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(wx, wy - wr); g.lineTo(wx, wy + wr);
  g.moveTo(wx - wr, wy); g.lineTo(wx + wr, wy);
  g.stroke();
  g.restore();
  g.restore();

  g.restore();

  // Thick stacked cream-paper scalloped snow eaves with punched jianzhi diamond holes!
  const snowEave = new Path2D();
  snowEave.moveTo(-40, roofYAt(-40) - 12);
  snowEave.lineTo(W + 40, roofYAt(W + 40) - 12);
  snowEave.lineTo(W + 40, roofYAt(W + 40) + 46);
  for (let x = W + 40; x > -40; x -= 54) {
    const nx = x - 54;
    snowEave.quadraticCurveTo(x - 27, roofYAt(x - 27) + 68, nx, roofYAt(nx) + 44);
  }
  snowEave.closePath();
  // Punched diamond lattice perforations along the scalloped paper snow overhang!
  for (let x = 20; x < W; x += 54) {
    const dy = roofYAt(x) + 34;
    snowEave.moveTo(x, dy - 7);
    snowEave.lineTo(x - 6, dy);
    snowEave.lineTo(x, dy + 7);
    snowEave.lineTo(x + 6, dy);
    snowEave.closePath();
  }
  g.save();
  setPaperShadow(g, 15, 9, 2, 0.38);
  g.fillStyle = '#faf3e5';
  g.fill(snowEave, 'evenodd');
  clearShadow(g);
  // Subtle top paper edge crease highlight
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-40, roofYAt(-40) - 11);
  g.lineTo(W + 40, roofYAt(W + 40) - 11);
  g.stroke();
  g.restore();

  // Multiply subtle warm matte paper fiber tooth over the whole cached diorama!
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.55;
  g.fillStyle = pat;
  g.fillRect(0, 0, W, H);
  g.restore();

  return c;
});

// ---------------------------------------------------------------------------
// Animated Dangling Cut-Paper Snowflakes & Lightbox Radiance
// ---------------------------------------------------------------------------
function drawHangingPaperOrnaments(ctx, t) {
  // Positioned gracefully inward from corner filigree brackets and well clear of center badge (x 410..690, y 410..460)!
  const hangers = [
    { x: 244, len: 225, r: 27, col: '#cf2a2a', ph: 0.4 },
    { x: 318, len: 160, r: 20, col: '#e2a428', ph: 1.9 },
    { x: 830, len: 155, r: 21, col: '#2a6258', ph: 3.1 },
    { x: 892, len: 235, r: 26, col: '#cf2a2a', ph: 4.5 },
  ];
  for (const h of hangers) {
    const sway = Math.sin(t * 1.45 + h.ph) * 0.08;
    const tx = h.x + Math.sin(sway) * h.len;
    const ty = 260 + Math.cos(sway) * h.len;
    ctx.save();
    // Delicate paper thread
    ctx.strokeStyle = 'rgba(130, 92, 62, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(h.x, 240);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    // Cast drop shadow + hanging die-cut paper snowflake
    setPaperShadow(ctx, 10, 7, 3, 0.32);
    ctx.translate(tx, ty);
    ctx.rotate(sway * 2.2);
    // Subtle 3D paper turn
    ctx.scale(0.84 + 0.16 * Math.cos(t * 1.1 + h.ph), 1);
    drawCutSnowflake(ctx, 0, 0, h.r, h.col, 2.5);
    clearShadow(ctx);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Folded-Cardstock Pop-Up Chimney (matching CHIM geometry)
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(360, 860);
  const g = c.getContext('2d');
  const ox = 180;
  const bw = CH.outerW;
  const x0 = ox - bw / 2;
  const pat = g.createPattern(paperTile(), 'repeat');

  // Base crimson cardstock column
  g.fillStyle = '#9a2020';
  g.fillRect(x0, 0, bw, 860);

  // Stacked layered paper brick strips (alternating Chinese red, warm terracotta, and cream mortar creases)
  const bh = 36;
  const bwid = 62;
  const rnd = mulberry32(20089);
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid / 2);
    for (let x = x0 - bwid + off; x < x0 + bw; x += bwid) {
      const v = rnd();
      const bx = Math.max(x0, x + 3);
      const bx1 = Math.min(x0 + bw, x + bwid - 3);
      const w = bx1 - bx;
      if (w <= 4) continue;
      g.save();
      setPaperShadow(g, 5, 3, 1, 0.28);
      g.fillStyle = v > 0.72 ? '#d63632' : v > 0.35 ? '#c42b29' : '#b22424';
      g.beginPath();
      g.roundRect(bx, row * bh + 3, w, bh - 6, 3);
      g.fill();
      clearShadow(g);
      // Warm cream top paper bevel
      g.fillStyle = 'rgba(255, 240, 220, 0.22)';
      g.fillRect(bx + 2, row * bh + 4, w - 4, 3);
      g.restore();
    }
  }

  // Decorative cream-paper cut jianzhi medallion pasted onto front of chimney shaft
  g.save();
  setPaperShadow(g, 8, 5, 2, 0.32);
  g.fillStyle = '#faf3e5';
  g.beginPath();
  g.roundRect(ox - 58, 118, 116, 116, 12);
  g.fill();
  clearShadow(g);
  drawJianzhiMotif(g, ox, 176, 38, '#cf2a2a');
  g.restore();

  // Visible 3D folded cardstock corner creases (left shadow crease, right sunlit fold highlight!)
  const leftSh = g.createLinearGradient(x0, 0, x0 + 36, 0);
  leftSh.addColorStop(0, 'rgba(38, 14, 10, 0.35)');
  leftSh.addColorStop(1, 'rgba(38, 14, 10, 0)');
  g.fillStyle = leftSh;
  g.fillRect(x0, 0, 36, 860);

  g.strokeStyle = 'rgba(255, 248, 234, 0.52)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(x0 + 20, 0); g.lineTo(x0 + 20, 860);
  g.moveTo(x0 + bw - 20, 0); g.lineTo(x0 + bw - 20, 860);
  g.stroke();

  // Cast shadow directly beneath crown lip
  const topSh = g.createLinearGradient(0, 0, 0, 30);
  topSh.addColorStop(0, 'rgba(32, 14, 10, 0.44)');
  topSh.addColorStop(1, 'rgba(32, 14, 10, 0)');
  g.fillStyle = topSh;
  g.fillRect(x0, 0, bw, 30);

  // Matte paper grain
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.45;
  g.fillStyle = pat;
  g.fillRect(x0, 0, bw, 860);
  g.restore();
  return c;
});

function drawChimneyBack(ctx, t, epilogue, pose) {
  const P = chimneyPaths();
  // Cast pop-up paper shadow behind crown
  ctx.save();
  setPaperShadow(ctx, 16, 9, 4, 0.34);
  ctx.fillStyle = '#efe3ce';
  ctx.fill(P.topFace);
  clearShadow(ctx);
  ctx.restore();

  // Die-cut opening backlit with warm golden lightbox paper glow
  ctx.fillStyle = '#3a1d10';
  ctx.fill(P.opening);
  const pulse = 0.92 + 0.08 * Math.sin(t * 7.5);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? (1 - imp) * 0.9 : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 10, 4, CHIM.cx, CHIM.cy + 10, CHIM.ox * 1.18);
  og.addColorStop(0, `rgba(255, 246, 198, ${Math.min(1, (0.9 + boost) * pulse)})`);
  og.addColorStop(0.55, `rgba(255, 192, 92, ${Math.min(1, (0.65 + boost * 0.5) * pulse)})`);
  og.addColorStop(1, 'rgba(180, 76, 30, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();

  // Warm lightbox golden aura glowing upward out of the chimney mouth
  radialGlow(ctx, CHIM.cx, CHIM.cy - 12, 230 + epilogue * 110, '255,214,126', (0.36 + epilogue * 0.22 + boost * 0.58) * pulse, 'lighter');
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  // Pop-up drop shadow cast by chimney body onto roof behind
  ctx.save();
  setPaperShadow(ctx, 18, 8, 6, 0.36);
  ctx.drawImage(chimBody(), CH.cx - 180, CHIM.faceBottom - 1);
  clearShadow(ctx);
  ctx.restore();

  // Layered cream-cardstock crown rim + front fascia with folded paper creases
  ctx.fillStyle = '#f8f0e0';
  ctx.fill(P.nearRing, 'evenodd');
  ctx.save();
  setPaperShadow(ctx, 12, 7, 2, 0.32);
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#f5ebd8');
  fg.addColorStop(1, '#dfd0b6');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);
  clearShadow(ctx);
  // Decorative red paper cut-out ribbon strip across crown front face
  ctx.clip(P.frontFace);
  ctx.fillStyle = '#cf2a2a';
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy + 20, CHIM.rx * 2, 12);
  // Tiny punched cream diamonds along the red strip
  ctx.fillStyle = '#faf3e5';
  for (let x = CHIM.cx - CHIM.rx + 14; x < CHIM.cx + CHIM.rx; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, CHIM.cy + 22);
    ctx.lineTo(x + 4, CHIM.cy + 26);
    ctx.lineTo(x, CHIM.cy + 30);
    ctx.lineTo(x - 4, CHIM.cy + 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(116, 86, 60, 0.38)';
  ctx.lineWidth = 1.8;
  ctx.stroke(P.frontFace);

  // Scalloped cut-paper snow trims glued on both shoulders of the chimney crown
  const snow = new Path2D();
  const L0 = CHIM.cx - CHIM.rx - 7;
  const L1 = CHIM.cx - CHIM.ox - 4;
  const R0 = CHIM.cx + CHIM.ox + 4;
  const R1 = CHIM.cx + CHIM.rx + 7;
  const y0 = CHIM.cy;
  const addCutMound = (a, b, peak) => {
    const m = (a + b) * 0.5;
    snow.moveTo(a, y0 + 10);
    snow.bezierCurveTo(a + 2, y0 - peak * 0.65, m - (b - a) * 0.3, y0 - peak, m, y0 - peak);
    snow.bezierCurveTo(m + (b - a) * 0.3, y0 - peak, b - 2, y0 - peak * 0.55, b, y0 + 7);
    snow.quadraticCurveTo(b + 2, y0 + 22, b - (b - a) * 0.25, y0 + 24);
    snow.quadraticCurveTo(m, y0 + 34, a + (b - a) * 0.25, y0 + 24);
    snow.quadraticCurveTo(a - 3, y0 + 24, a, y0 + 10);
    snow.closePath();
  };
  addCutMound(L0, L1, 16);
  addCutMound(R0, R1, 18);
  ctx.save();
  setPaperShadow(ctx, 9, 6, 2, 0.34);
  ctx.fillStyle = '#fbf6ea';
  ctx.fill(snow);
  clearShadow(ctx);
  ctx.strokeStyle = 'rgba(138, 106, 78, 0.3)';
  ctx.lineWidth = 1.4;
  ctx.stroke(snow);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Impact FX: Fluttering Die-Cut Gold & Crimson Paper Snowflakes + Lightbox Glow
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  const k = impactK(pose, 0.72);
  if (k < 0) return;

  // Soft radial warm backlit lightbox glow + feathered paper sunburst rays (ZERO hard vertical box edges!)
  const glowK = impactK(pose, 0.56);
  if (glowK >= 0) {
    const a = Math.pow(1 - glowK, 1.4) * clamp(glowK * 14);
    radialGlow(ctx, CHIM.cx, CHIM.cy - 20, 340 * (0.7 + glowK * 0.5), '255,214,122', a * 0.65, 'lighter');
    // Soft feathered radial golden paper lightbox sunrays fanning upward
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const ang = -PI * 0.88 + (i / 8) * PI * 0.76;
      const len = 180 + 250 * Math.sqrt(glowK);
      const rg = ctx.createLinearGradient(CHIM.cx, CHIM.cy, CHIM.cx + Math.cos(ang) * len, CHIM.cy + Math.sin(ang) * len);
      rg.addColorStop(0, `rgba(255, 224, 134, ${a * 0.42})`);
      rg.addColorStop(1, 'rgba(255, 224, 134, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(CHIM.cx, CHIM.cy);
      ctx.lineTo(CHIM.cx + Math.cos(ang - 0.055) * len, CHIM.cy + Math.sin(ang - 0.055) * len);
      ctx.lineTo(CHIM.cx + Math.cos(ang + 0.055) * len, CHIM.cy + Math.sin(ang + 0.055) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Concentric warm-gold & Chinese-red scalloped shock rings
  shockRing(ctx, pose, 'rgba(232, 162, 42, 0.92)', { rx: 300, ry: 64, width: 8 });
  shockRing(ctx, pose, 'rgba(207, 42, 42, 0.85)', { rx: 230, ry: 50, width: 5.5, delay: 0.06 });

  // Fluttering high-contrast die-cut Chinese-red, gold-foil, and pine-teal paper snowflakes tumbling in 3D!
  const cols = ['#cf2a2a', '#e49f22', '#266056', '#d83834', '#f2bd3e'];
  burst(ctx, pose, 20091, 24, (c, x, y, s, a, i, rnd, kk) => {
    const col = cols[i % cols.length];
    c.save();
    c.globalAlpha *= a;
    c.translate(x, y - 12);
    c.rotate(kk * (3.2 + (i % 4)) + i);
    // 3D fluttering paper flip
    const flip = Math.cos(kk * 7.5 + i * 1.4);
    c.scale(Math.sign(flip || 1) * Math.max(0.24, Math.abs(flip)), 1);
    setPaperShadow(c, 7, 5, 2, 0.34 * a);
    drawCutSnowflake(c, 0, 0, s * 1.15, col, 2.3);
    clearShadow(c);
    c.restore();
  }, { speed: [220, 520], spread: 1.08, gravity: 380, size: [14, 24], dur: 0.78 });

  // Tiny punched paper crimson & gold confetti diamonds
  burst(ctx, pose, 20092, 18, (c, x, y, s, a, i) => {
    c.save();
    c.globalAlpha *= a;
    c.translate(x, y - 10);
    c.rotate(i + pose.impactAge * 5);
    c.fillStyle = i % 3 === 0 ? '#cf2a2a' : i % 3 === 1 ? '#e6a424' : '#266056';
    c.beginPath();
    c.moveTo(0, -s * 0.58);
    c.lineTo(s * 0.44, 0);
    c.lineTo(0, s * 0.58);
    c.lineTo(-s * 0.44, 0);
    c.closePath();
    c.fill();
    c.restore();
  }, { speed: [160, 400], spread: 1.25, gravity: 300, size: [9, 16], dur: 0.7 });
}

// Gentle drifting cut-paper snow petals in foreground
function drawDriftingCutSnow(ctx, t) {
  drift(ctx, t, {
    seed: 20095, count: 24, x0: 40, x1: W - 40, y0: 240, y1: H - 40,
    vy: 56, vx: 12, sway: 28, size: [7, 15],
  }, (c, x, y, s, i, rnd, ph) => {
    c.save();
    c.translate(x, y);
    c.rotate(t * 0.7 + ph);
    c.scale(0.35 + 0.65 * Math.abs(Math.cos(t * 1.3 + ph)), 1);
    c.globalAlpha = 0.78;
    setPaperShadow(c, 5, 4, 1, 0.24);
    if (i % 3 === 0) {
      drawCutSnowflake(c, 0, 0, s, '#faf4e6', 1.5);
    } else {
      c.fillStyle = i % 4 === 0 ? '#f4cc66' : '#fbf6ea';
      c.beginPath();
      c.moveTo(0, -s * 0.5);
      c.lineTo(s * 0.38, 0);
      c.lineTo(0, s * 0.5);
      c.lineTo(-s * 0.38, 0);
      c.closePath();
      c.fill();
    }
    clearShadow(c);
    c.restore();
  });
}

// ---------------------------------------------------------------------------
// Overlay: Thick Die-Cut Cream Museum Shadowbox Frame with Soft Inner Shadow
// ---------------------------------------------------------------------------
const shadowboxFrame = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const pat = g.createPattern(paperTile(), 'repeat');

  // Inner stepped mat bevel (cream-peach cardstock #e8d9c0)
  const drawMatLayer = (mx, my, rad, col, shBlur, shOy) => {
    const p = new Path2D();
    p.rect(-40, -40, W + 80, H + 80);
    // Counter-clockwise rounded opening cutout (evenodd)
    p.roundRect(mx, my, W - mx * 2, H - my * 2, rad);
    g.save();
    setPaperShadow(g, shBlur, shOy, 0, 0.38);
    g.fillStyle = col;
    g.fill(p, 'evenodd');
    clearShadow(g);
    g.restore();
    return p;
  };

  // Step 1: Inner warm sand mat (#e9dac2)
  drawMatLayer(34, 38, 36, '#e9dac2', 24, 8);
  // Step 2: Outer thick cream museum frame (#f5ede0)
  const outerP = drawMatLayer(20, 22, 42, '#f5ede0', 18, 6);

  // Delicate Chinese/Nordic die-cut corner filigree triangles in the 4 outer corners
  // (Kept compact so they NEVER encroach on the badge at y=132 or Santa/chimney!)
  g.save();
  setPaperShadow(g, 8, 4, 2, 0.28);
  g.fillStyle = '#cf2a2a';
  const corners = [
    [34, 38, 1, 1],
    [W - 34, 38, -1, 1],
    [34, H - 38, 1, -1],
    [W - 34, H - 38, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    g.save();
    g.translate(cx, cy);
    g.scale(sx, sy);
    // Scalloped red cut-paper corner bracket
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(106, 0);
    g.quadraticCurveTo(46, 16, 0, 106);
    g.closePath();
    g.fill();
    // Cream punched jianzhi scroll dot inside corner bracket
    clearShadow(g);
    g.fillStyle = '#f5ede0';
    g.beginPath();
    g.arc(28, 28, 11, 0, TAU);
    g.fill();
    g.fillStyle = '#cf2a2a';
    g.beginPath();
    g.arc(28, 28, 4.5, 0, TAU);
    g.fill();
    g.restore();
    setPaperShadow(g, 8, 4, 2, 0.28);
  }
  clearShadow(g);
  g.restore();

  // Tactile cardstock grain multiplied over the shadowbox frame
  g.save();
  g.clip(outerP, 'evenodd');
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.5;
  g.fillStyle = pat;
  g.fillRect(0, 0, W, H);
  g.restore();

  // Thin embossed gold hairline trim inside the shadowbox opening
  g.strokeStyle = 'rgba(202, 156, 76, 0.55)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(35, 39, W - 70, H - 78, 35);
  g.stroke();

  return c;
});

// ---------------------------------------------------------------------------
// Exported Era 14 Renderer
// ---------------------------------------------------------------------------
export const drawPapercut = {
  draw(ctx, pose, state) {
    const { t, epilogue } = state;

    // 1. 4-Plane Stacked Cut-Paper Diorama Background
    ctx.drawImage(bgDiorama(), 0, 0);

    // Subtle warm backlit pulse inside the die-cut moon window
    const moonPulse = 0.92 + 0.08 * Math.sin(t * 2.6);
    radialGlow(ctx, MOON.x, MOON.y, MOON.r * 2.1, '255,232,158', 0.26 * moonPulse, 'lighter');

    // Dangling cut-paper snowflake ornaments swaying softly in upper corners
    drawHangingPaperOrnaments(ctx, t);

    // 2. Chimney back (folded cardstock top & backlit firebox mouth)
    drawChimneyBack(ctx, t, epilogue, pose);

    // 3. Layered cut-paper gift sack with realistic pop-up drop shadow & jianzhi snowflake cutout
    const sx = STAGE.sack.x;
    const sy = roofYAt(sx) + 12;
    contactShadow(ctx, sx + 8, sy + 4, 108, 20, '42,22,12', 0.36);
    const sack = buildSack(sx, sy, 1.0);
    ctx.save();
    setPaperShadow(ctx, 14, 9, 5, 0.35);
    paintSack(ctx, sack, SACK_MAT);
    clearShadow(ctx);
    // Clipped white paper-cut snowflake lace on the sack!
    ctx.clip(sack.body.path);
    drawCutSnowflake(ctx, sx - 16, sy - 76, 28, 'rgba(252, 245, 232, 0.78)', 2.2);
    ctx.restore();

    // 4. Santa ground shadow + FULL POP-UP PAPER DIORAMA DROP SHADOW cast behind Santa!
    santaGroundShadows(ctx, pose, roofYAt, '42,22,12', 0.32);
    const S0 = buildSanta(pose);
    const preMask = silMask(ctx, S0);
    castMaskShadow(ctx, preMask, 9, 12, 'rgba(32, 16, 8, 0.34)', 13);

    // 5. Cut-Paper Layered Santa with jianzhi coat filigree
    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Tactile matte cardstock grain over Santa + crisp sunlit paper edge rim + warm lightbox bounce
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, getPaperPat(ctx), 'multiply', 0.42);
    maskRim(ctx, mask, LIGHT, 4.2, '#fffaf0', 0.55, 'screen', 0.25);
    const imp = impactK(pose, 0.55);
    const warm = 0.26 + epilogue * 0.24 + (imp >= 0 ? (1 - imp) * 0.55 : 0);
    maskWash(ctx, mask, CHIM.cx - 10, CHIM.cy - 20, 340, '255,210,120', warm, 'soft-light');

    // 6. Falling folded-paper gift
    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    // 7. Chimney front (folded cardstock brick shaft & scalloped paper snow)
    drawChimneyFront(ctx);

    // 8. Impact FX (fluttering gold/crimson cut-paper snowflakes + lightbox radiance)
    drawImpact(ctx, pose);

    // 9. Gentle foreground drifting cut-paper snowflakes
    drawDriftingCutSnow(ctx, t);
  },

  overlay(ctx, pose) {
    // Museum die-cut cream shadowbox diorama frame with deep soft inner drop shadow
    ctx.drawImage(shadowboxFrame(), 0, 0);
    // Warm golden lightbox flash on impact
    impactFlash(ctx, pose, '255,238,186', 0.13, 0.12);
  },
};

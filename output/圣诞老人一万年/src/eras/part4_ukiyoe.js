// ERA 7: AD 1830 — Edo Ukiyo-e Woodblock Print (Hokusai / Hiroshige inspired)
// Prussian-blue bokashi sky, Mount Fuji, curling Great Wave, Kawara roof, charred-cedar yakisugi chimney,
// flat vermilion haori with seigaiha waves, furoshiki cloth gift, vertical cartouche & hanko seal.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { mulberry32, fbm } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, shiftPath, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, shockRing, burst, impactK, impactFlash } from '../fx.js';
import {
  PI, TAU, CH, SLOPE, makeCanvas, lazy, pixelTile, seamless, roofArea, drift,
  silMask, maskRim, maskWash, maskTexture, multiplyAtop,
} from './part4_common.js';

const LIGHT = { x: 0.62, y: -0.78 };
const INK = '#16161a';
const WASHI = '#ece2cb';
const WASHI_HI = '#f7f1e0';
const PRUSSIAN_DARK = '#122f58';
const PRUSSIAN = '#1d4c85';
const PRUSSIAN_MID = '#356fa4';
const PRUSSIAN_PALE = '#7ba6c4';
const VERMILION = '#cf3d28';
const VERMILION_SH = '#942318';
const INDIGO = '#1b365d';
const INDIGO_SH = '#10213d';
const TEAL = '#2c6472';
const TEAL_SH = '#1b414c';
const OCHRE = '#d89f3f';
const GOLD_PALE = '#f1d286';

// ---------------------------------------------------------------------------
// Cached Washi paper & Seigaiha (青海波) woodblock patterns
// ---------------------------------------------------------------------------
const washiTile = lazy(() => {
  const N = seamless((x, y) => fbm(x * 0.035, y * 0.035, 1830, 4), 256, 256);
  const G = seamless((x, y) => fbm(x * 0.02, y * 0.24, 1831, 3), 256, 256); // horizontal baren woodgrain
  const c = pixelTile(256, 256, (x, y) => {
    const n = N(x, y);
    const g = G(x, y);
    const v = clamp(0.93 + (n - 0.5) * 0.14 + (g - 0.5) * 0.08);
    return [Math.round(252 * v), Math.round(244 * v), Math.round(224 * v), 255];
  });
  const ctx = c.getContext('2d');
  const rnd = mulberry32(1832);
  ctx.strokeStyle = 'rgba(136, 114, 78, 0.16)';
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 85; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const a = rnd() * TAU;
    const len = 8 + rnd() * 18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a + 0.3) * len * 0.5, y + Math.sin(a + 0.3) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  return c;
});

const seigaihaTile = lazy(() => {
  const sz = 48;
  const c = makeCanvas(sz, sz);
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(246, 224, 166, 0.42)';
  g.lineWidth = 1.6;
  const drawScale = (cx, cy) => {
    for (const r of [22, 16, 10, 4.5]) {
      g.beginPath();
      g.arc(cx, cy, r, PI, TAU);
      g.stroke();
    }
  };
  for (let row = -1; row <= 3; row++) {
    const off = (row & 1) ? sz * 0.5 : 0;
    for (let col = -1; col <= 2; col++) {
      drawScale(col * sz + off, row * (sz * 0.5));
    }
  }
  return c;
});

let PAT = null;
function pats(ctx) {
  if (!PAT) {
    PAT = {
      washi: ctx.createPattern(washiTile(), 'repeat'),
      seigaiha: ctx.createPattern(seigaihaTile(), 'repeat'),
    };
  }
  return PAT;
}

// ---------------------------------------------------------------------------
// Woodblock Motifs: Suyari-gasumi mist, Mount Fuji, Hokusai Great Wave, Snowflakes
// ---------------------------------------------------------------------------
function drawSuyariMist(g, x, y, w, h, fill, edgeCol = 'rgba(22,22,26,0.45)') {
  const r = h * 0.5;
  const p = new Path2D();
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.arc(x + w - r, y + r, r, -PI / 2, PI / 2);
  p.lineTo(x + w * 0.68, y + h);
  p.quadraticCurveTo(x + w * 0.62, y + h + 8, x + w * 0.54, y + h + 8);
  p.lineTo(x + w * 0.3, y + h + 8);
  p.arc(x + w * 0.3, y + h + 8 + r * 0.65, r * 0.65, -PI / 2, PI / 2, true);
  p.lineTo(x + w * 0.14, y + h + 8 + r * 1.3);
  p.lineTo(x + r, y + h);
  p.arc(x + r, y + r, r, PI / 2, PI * 1.5);
  p.closePath();
  g.fillStyle = fill;
  g.fill(p);
  g.strokeStyle = edgeCol;
  g.lineWidth = 1.6;
  g.stroke(p);
}

function drawFuji(g) {
  const px = 635;
  const py = 620;
  const baseY = 1070;

  // Mountain body with classic concave Hokusai slopes
  const mt = new Path2D();
  mt.moveTo(210, baseY);
  mt.bezierCurveTo(395, 995, 520, 815, px - 24, py + 12);
  mt.quadraticCurveTo(px, py - 4, px + 26, py + 10);
  mt.bezierCurveTo(750, 810, 880, 990, 1070, baseY);
  mt.closePath();

  const mg = g.createLinearGradient(0, py, 0, baseY);
  mg.addColorStop(0, '#183f72');
  mg.addColorStop(0.55, '#1d4e88');
  mg.addColorStop(0.86, '#487aa8');
  mg.addColorStop(1, '#c8d6dc');
  g.fillStyle = mg;
  g.fill(mt);

  // Subtle vertical indigo shadow flank on left slope
  g.save();
  g.clip(mt);
  const sh = new Path2D();
  sh.moveTo(210, baseY);
  sh.bezierCurveTo(395, 995, 520, 815, px - 24, py + 12);
  sh.lineTo(px + 2, py + 14);
  sh.bezierCurveTo(px - 36, 790, 480, 960, 420, baseY);
  sh.closePath();
  g.fillStyle = 'rgba(14, 34, 68, 0.42)';
  g.fill(sh);

  // Iconic Hokusai serrated snow cap with downward ridge tongues
  const snow = new Path2D();
  snow.moveTo(px - 24, py + 12);
  snow.quadraticCurveTo(px, py - 4, px + 26, py + 10);
  snow.bezierCurveTo(px + 66, py + 65, px + 108, py + 126, px + 132, py + 158);
  // serrated bottom snow fingers
  snow.lineTo(px + 102, py + 142);
  snow.lineTo(px + 86, py + 190);
  snow.lineTo(px + 56, py + 148);
  snow.lineTo(px + 34, py + 206);
  snow.lineTo(px + 12, py + 152);
  snow.lineTo(px - 14, py + 214);
  snow.lineTo(px - 38, py + 156);
  snow.lineTo(px - 68, py + 196);
  snow.lineTo(px - 90, py + 146);
  snow.lineTo(px - 122, py + 162);
  snow.bezierCurveTo(px - 96, py + 122, px - 60, py + 64, px - 24, py + 12);
  snow.closePath();
  g.fillStyle = WASHI_HI;
  g.fill(snow);
  // Subtle blue shading on left half of snow cap
  const snL = new Path2D();
  snL.rect(px - 150, py - 10, 148, 240);
  g.save();
  g.clip(snow);
  g.fillStyle = 'rgba(130, 166, 198, 0.34)';
  g.fill(snL);
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 2.2;
  g.stroke(snow);
  g.restore();

  // Crisp woodblock mountain contour
  g.strokeStyle = INK;
  g.lineWidth = 2.8;
  g.stroke(mt);
}

// Hokusai curling wave claw helper
function drawWaveClaw(g, x, y, ang, scale, flip = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.scale(scale * flip, scale);
  const p = new Path2D();
  p.moveTo(-26, 20);
  p.bezierCurveTo(-18, -10, 6, -24, 34, -14);
  // 4 iconic Hokusai talon fingers
  p.quadraticCurveTo(22, -6, 14, -4);
  p.quadraticCurveTo(28, 2, 34, 12);
  p.quadraticCurveTo(18, 8, 8, 8);
  p.quadraticCurveTo(20, 18, 22, 28);
  p.quadraticCurveTo(8, 18, -4, 18);
  p.quadraticCurveTo(4, 28, 2, 36);
  p.quadraticCurveTo(-12, 24, -26, 20);
  p.closePath();
  g.fillStyle = WASHI_HI;
  g.fill(p);
  // Subtle woodblock claw inner foam grooves
  g.save();
  g.clip(p);
  g.strokeStyle = 'rgba(29, 76, 133, 0.42)';
  g.lineWidth = 1.6 / Math.max(0.5, scale);
  g.beginPath();
  g.moveTo(-14, 14); g.quadraticCurveTo(4, -6, 22, -6);
  g.moveTo(-10, 18); g.quadraticCurveTo(6, 4, 20, 12);
  g.stroke();
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 2.2 / Math.max(0.5, scale);
  g.stroke(p);
  g.restore();
}

function drawGreatWaves(g) {
  // Distant misty sea horizon band
  const sea = new Path2D();
  sea.moveTo(-20, 1020);
  for (let x = -20; x <= W + 20; x += 60) {
    sea.lineTo(x, 1018 + Math.sin(x * 0.015) * 10);
  }
  sea.lineTo(W + 20, 1340);
  sea.lineTo(-20, 1340);
  sea.closePath();
  const sg = g.createLinearGradient(0, 1010, 0, 1320);
  sg.addColorStop(0, '#5a8ab4');
  sg.addColorStop(0.5, '#265890');
  sg.addColorStop(1, '#14335e');
  g.fillStyle = sg;
  g.fill(sea);

  // Far-left snowy coastal headland with Edo pines & tiny torii silhouette
  const shore = new Path2D();
  shore.moveTo(-20, 1045);
  shore.quadraticCurveTo(110, 1010, 245, 1030);
  shore.quadraticCurveTo(310, 1045, 340, 1068);
  shore.lineTo(-20, 1090);
  shore.closePath();
  g.fillStyle = '#294d66';
  g.fill(shore);
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.stroke(shore);
  // snowy pines on headland
  const prnd = mulberry32(1833);
  for (let i = 0; i < 8; i++) {
    const tx = 145 + i * 24 + (prnd() - 0.5) * 10;
    const ty = 1028 + i * 3;
    g.fillStyle = '#1f4448';
    g.beginPath();
    g.ellipse(tx, ty - 14, 15, 7, 0, 0, TAU);
    g.ellipse(tx + 3, ty - 23, 11, 6, 0, 0, TAU);
    g.fill();
    g.fillStyle = WASHI_HI;
    g.beginPath();
    g.ellipse(tx, ty - 17, 13, 3.5, 0, PI, TAU);
    g.ellipse(tx + 3, ty - 26, 9, 3, 0, PI, TAU);
    g.fill();
  }

  // ---- RIGHT ROLLING WAVE (behind chimney, curling leftward) ----
  const rw = new Path2D();
  rw.moveTo(640, 1260);
  rw.bezierCurveTo(720, 1160, 810, 1040, 855, 975);
  rw.bezierCurveTo(885, 934, 922, 928, 945, 956);
  rw.bezierCurveTo(920, 966, 912, 990, 948, 1015);
  rw.bezierCurveTo(1000, 1048, 1055, 1065, 1110, 1080);
  rw.lineTo(1110, 1320);
  rw.lineTo(640, 1320);
  rw.closePath();
  g.fillStyle = PRUSSIAN;
  g.fill(rw);
  // Striped woodblock wave bands clipped inside right wave
  g.save();
  g.clip(rw);
  const rBands = [
    [0, PRUSSIAN_MID, 16],
    [22, PRUSSIAN_DARK, 14],
    [44, PRUSSIAN_PALE, 12],
    [66, INDIGO, 18],
  ];
  for (const [dy, col, lw] of rBands) {
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(660, 1280 + dy);
    g.bezierCurveTo(750, 1180 + dy, 835, 1055 + dy, 960, 995 + dy);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 2.8;
  g.stroke(rw);
  // Foam crest on right wave
  drawWaveClaw(g, 875, 958, -0.35, 1.05, -1);
  drawWaveClaw(g, 838, 1005, -0.55, 0.85, -1);

  // ---- LEFT ICONIC GREAT WAVE (rising dramatically behind left roof / sack) ----
  const lwv = new Path2D();
  lwv.moveTo(-40, 1290);
  lwv.lineTo(-40, 940);
  lwv.bezierCurveTo(60, 895, 165, 845, 258, 832);
  lwv.bezierCurveTo(332, 822, 392, 846, 412, 898);
  lwv.bezierCurveTo(366, 894, 336, 922, 354, 968);
  lwv.bezierCurveTo(378, 1028, 456, 1098, 590, 1140);
  lwv.quadraticCurveTo(675, 1168, 740, 1270);
  lwv.lineTo(-40, 1340);
  lwv.closePath();

  const wgrad = g.createLinearGradient(0, 820, 460, 1280);
  wgrad.addColorStop(0, '#4d82b0');
  wgrad.addColorStop(0.35, PRUSSIAN);
  wgrad.addColorStop(0.8, PRUSSIAN_DARK);
  wgrad.addColorStop(1, '#0e2240');
  g.fillStyle = wgrad;
  g.fill(lwv);

  // Classic Hokusai dark-and-light curved wave striations
  g.save();
  g.clip(lwv);
  for (let i = 0; i < 9; i++) {
    const o = i * 32;
    g.strokeStyle = i % 3 === 0 ? '#76a4c6' : i % 3 === 1 ? '#122c52' : '#2a6096';
    g.lineWidth = i % 2 === 0 ? 11 : 7;
    g.beginPath();
    g.moveTo(-30, 970 + o);
    g.bezierCurveTo(110, 900 + o * 0.85, 250, 880 + o * 0.75, 365, 965 + o * 0.9);
    g.bezierCurveTo(440, 1030 + o * 0.85, 535, 1125 + o * 0.6, 680, 1200 + o * 0.4);
    g.stroke();
    // fine sumi ink striation line
    g.strokeStyle = 'rgba(22, 22, 26, 0.55)';
    g.lineWidth = 1.6;
    g.stroke();
  }
  // White foam belly rim along curling crest
  g.strokeStyle = WASHI_HI;
  g.lineWidth = 18;
  g.beginPath();
  g.moveTo(85, 882);
  g.bezierCurveTo(185, 842, 300, 828, 392, 874);
  g.stroke();
  g.restore();

  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke(lwv);

  // Dramatic Hokusai foam claws reaching across the crest (well to the left of Santa's head!)
  drawWaveClaw(g, 382, 868, 0.25, 1.25, 1);
  drawWaveClaw(g, 326, 838, -0.08, 1.15, 1);
  drawWaveClaw(g, 256, 838, -0.28, 1.0, 1);
  drawWaveClaw(g, 192, 858, -0.42, 0.9, 1);
  drawWaveClaw(g, 412, 922, 0.65, 0.85, 1);

  // Secondary lower curling wave trough in front of main wave
  const lw2 = new Path2D();
  lw2.moveTo(-40, 1260);
  lw2.bezierCurveTo(140, 1140, 320, 1150, 480, 1215);
  lw2.bezierCurveTo(580, 1255, 670, 1200, 790, 1215);
  lw2.lineTo(1110, 1250);
  lw2.lineTo(1110, 1340);
  lw2.lineTo(-40, 1340);
  lw2.closePath();
  g.fillStyle = '#183f70';
  g.fill(lw2);
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.stroke(lw2);
}

// Traditional 6-pointed Edo woodblock snowflake (雪華)
function drawUkiyoeSnowflake(ctx, x, y, r, alpha = 0.95) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = WASHI_HI;
  ctx.lineWidth = Math.max(1.5, r * 0.19);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ca * r, sa * r);
    // side barbs
    const bx = ca * r * 0.56;
    const by = sa * r * 0.56;
    const bLen = r * 0.34;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.65) * bLen, by + Math.sin(a + 0.65) * bLen);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.65) * bLen, by + Math.sin(a - 0.65) * bLen);
    ctx.stroke();
  }
  ctx.fillStyle = WASHI_HI;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Static background (cached once)
// ---------------------------------------------------------------------------
const bgCache = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // 1. Warm Washi paper ground
  g.fillStyle = WASHI;
  g.fillRect(0, 0, W, H);

  // 2. Iconic Prussian-blue Bokashi (ぼかし) top-down sky gradation + subtle warm Edo dawn blush
  const sky = g.createLinearGradient(0, 240, 0, 1080);
  sky.addColorStop(0, PRUSSIAN_DARK);
  sky.addColorStop(0.18, '#173d70');
  sky.addColorStop(0.38, PRUSSIAN_MID);
  sky.addColorStop(0.62, '#86afc9');
  sky.addColorStop(0.79, '#e4dfce');
  sky.addColorStop(0.91, '#efd8bd');
  sky.addColorStop(1, WASHI);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, 1140);

  // Subtle horizontal woodblock baren wipe bands in upper bokashi
  const brnd = mulberry32(1834);
  for (let y = 260; y < 780; y += 9) {
    const k = 1 - smooth((y - 260) / 520);
    g.fillStyle = `rgba(14, 34, 68, ${(0.05 + brnd() * 0.06) * k})`;
    g.fillRect(0, y, W, 3 + brnd() * 4);
  }

  // Serene winter ivory moon at upper-right (well clear of center badge!)
  const mx = 835;
  const my = 530;
  const mh = g.createRadialGradient(mx, my, 46, mx, my, 175);
  mh.addColorStop(0, 'rgba(248, 242, 224, 0.55)');
  mh.addColorStop(0.55, 'rgba(240, 232, 206, 0.18)');
  mh.addColorStop(1, 'rgba(240, 232, 206, 0)');
  g.fillStyle = mh;
  g.fillRect(mx - 180, my - 180, 360, 360);
  g.fillStyle = WASHI_HI;
  g.beginPath();
  g.arc(mx, my, 52, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(22, 22, 26, 0.35)';
  g.lineWidth = 1.6;
  g.stroke();

  // Traditional Edo Suyari-gasumi mist bands (golden-ivory, clear of badge band y=418..463)
  drawSuyariMist(g, 110, 560, 290, 24, 'rgba(244, 231, 198, 0.85)');
  drawSuyariMist(g, 710, 622, 290, 22, 'rgba(240, 214, 152, 0.72)');
  drawSuyariMist(g, 180, 742, 330, 20, 'rgba(245, 234, 204, 0.78)');

  // 3. Mount Fuji
  drawFuji(g);

  // Subtle mist ribbon wrapping Fuji's base
  drawSuyariMist(g, 380, 962, 520, 24, 'rgba(242, 233, 210, 0.82)', 'rgba(22,22,26,0.28)');

  // 4. Hokusai Great Waves
  drawGreatWaves(g);

  // 5. Foreground Edo Kawara-tiled roof (瓦屋根) following roofYAt(x)
  const roofP = roofArea(-4, 40);
  g.save();
  g.clip(roofP);
  g.fillStyle = '#2c333c';
  g.fillRect(-40, 1180, W + 80, H);

  // Sloped rows of concave flat tiles & convex ridge barrel tiles (本瓦葺き)
  const tileW = 54;
  for (let x = -40; x < W + 60; x += tileW) {
    const ry = roofYAt(x);
    // Flat trough tile column
    g.fillStyle = '#38404b';
    g.fillRect(x, ry, tileW, 310);
    // Curved overlap lines across trough
    g.strokeStyle = 'rgba(18, 20, 24, 0.65)';
    g.lineWidth = 2;
    for (let dy = 34; dy < 268; dy += 36) {
      g.beginPath();
      g.moveTo(x + 8, ry + dy);
      g.quadraticCurveTo(x + tileW * 0.5, ry + dy + 9, x + tileW - 8, ry + dy);
      g.stroke();
    }
    // Convex barrel ridge tube (丸瓦)
    const rg = g.createLinearGradient(x - 13, 0, x + 13, 0);
    rg.addColorStop(0, '#20252c');
    rg.addColorStop(0.35, '#596370');
    rg.addColorStop(0.7, '#3f4752');
    rg.addColorStop(1, '#1a1e24');
    g.fillStyle = rg;
    g.fillRect(x - 12, ry + 10, 24, 255);
    g.strokeStyle = INK;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x - 12, ry + 10); g.lineTo(x - 12, ry + 265);
    g.moveTo(x + 12, ry + 10); g.lineTo(x + 12, ry + 265);
    g.stroke();
    for (let dy = 46; dy < 260; dy += 42) {
      g.beginPath();
      g.moveTo(x - 12, ry + dy);
      g.quadraticCurveTo(x, ry + dy + 7, x + 12, ry + dy);
      g.stroke();
    }
    // Round Nokimarugawara eave medallion (軒丸瓦)
    const ey = ry + 266;
    g.fillStyle = '#48515d';
    g.beginPath(); g.arc(x, ey, 16, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke();
    g.strokeStyle = '#c8cfd6'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(x, ey, 9.5, 0, TAU); g.stroke();
    g.fillStyle = '#c8cfd6';
    for (let k = 0; k < 3; k++) {
      const a = (k * TAU) / 3 - PI / 2;
      g.beginPath(); g.arc(x + Math.cos(a) * 4.5, ey + Math.sin(a) * 4.5, 2.2, 0, TAU); g.fill();
    }
  }

  // Edo timber fascia & warm candle-lit shoji lattice wall below the eaves (visible in lower frame!)
  g.save();
  g.translate(0, roofYAt(0) + 284);
  g.transform(1, Math.tan(SLOPE), 0, 1, 0, 0);
  g.fillStyle = '#2a1f18';
  g.fillRect(-40, 0, W + 80, 520);
  // Warm plaster frieze
  g.fillStyle = '#dfd3b8';
  g.fillRect(-40, 12, W + 80, 28);
  g.strokeStyle = INK; g.lineWidth = 2.6;
  g.strokeRect(-40, 12, W + 80, 28);
  // Glowing shoji lattice window (格子戸)
  const swx = 235;
  const swy = 54;
  const sww = 276;
  const swh = 186;
  const shGlow = g.createRadialGradient(swx + sww * 0.5, swy + swh * 0.5, 20, swx + sww * 0.5, swy + swh * 0.5, 240);
  shGlow.addColorStop(0, 'rgba(246, 198, 96, 0.35)');
  shGlow.addColorStop(1, 'rgba(246, 198, 96, 0)');
  g.fillStyle = shGlow;
  g.fillRect(swx - 100, swy - 60, sww + 200, swh + 140);
  const sgw = g.createLinearGradient(swx, swy, swx, swy + swh);
  sgw.addColorStop(0, '#f8dc94');
  sgw.addColorStop(1, '#e6a648');
  g.fillStyle = sgw;
  g.fillRect(swx, swy, sww, swh);
  g.strokeStyle = '#2d1e15'; g.lineWidth = 3.2;
  for (let gx = swx; gx <= swx + sww; gx += 23) {
    g.beginPath(); g.moveTo(gx, swy); g.lineTo(gx, swy + swh); g.stroke();
  }
  for (let gy = swy; gy <= swy + swh; gy += 31) {
    g.beginPath(); g.moveTo(swx, gy); g.lineTo(swx + sww, gy); g.stroke();
  }
  g.lineWidth = 7;
  g.strokeRect(swx, swy, sww, swh);
  g.restore();
  g.restore();

  // Bold Edo roof ridge beam (大棟) + crisp woodblock snow blanket along the roofline
  const snow = new Path2D();
  snow.moveTo(-24, roofYAt(-24) - 16);
  snow.lineTo(W + 24, roofYAt(W + 24) - 16);
  snow.lineTo(W + 24, roofYAt(W + 24) + 38);
  const srnd = mulberry32(1835);
  for (let x = W + 24; x > -24; x -= 52) {
    const nx = x - 52;
    snow.quadraticCurveTo(x - 26, roofYAt(x - 26) + 54 + srnd() * 14, nx, roofYAt(nx) + 34 + srnd() * 10);
  }
  snow.closePath();
  g.fillStyle = WASHI_HI;
  g.fill(snow);
  g.save();
  g.clip(snow);
  // Crisp Prussian-pale shadow along lower lip of snow drift
  g.strokeStyle = 'rgba(122, 158, 192, 0.55)';
  g.lineWidth = 14;
  g.stroke(shiftPath(snow, 0, -6));
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 2.8;
  g.stroke(snow);

  // Subtle Washi texture over static background
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.5;
  g.fillStyle = g.createPattern(washiTile(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.restore();

  return c;
});

// ---------------------------------------------------------------------------
// Chimney: Yakisugi (烧杉) charred cedar & Kawara tile cornice matching CHIM
// ---------------------------------------------------------------------------
const chimBodyCache = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  const bw = CHIM.bodyW;

  // Charred cedar vertical yakisugi planks (upper half)
  g.fillStyle = '#241e1c';
  g.fillRect(x0, 0, bw, 860);

  const plankW = bw / 6;
  const prnd = mulberry32(1836);
  for (let i = 0; i < 6; i++) {
    const px = x0 + i * plankW;
    const tone = i % 2 === 0 ? '#2b2421' : '#211b19';
    g.fillStyle = tone;
    g.fillRect(px, 0, plankW, 380);
    // subtle vertical woodgrain lines
    g.strokeStyle = 'rgba(72, 58, 48, 0.45)';
    g.lineWidth = 1.4;
    for (let k = 0; k < 4; k++) {
      const gx = px + 6 + k * 9 + (prnd() - 0.5) * 3;
      g.beginPath();
      g.moveTo(gx, 0);
      g.bezierCurveTo(gx + 3, 120, gx - 3, 250, gx, 380);
      g.stroke();
    }
    g.strokeStyle = INK;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(px, 0); g.lineTo(px, 380);
    g.stroke();
  }

  // Dark cedar horizontal tie-beam with bronze/iron kanagu studs
  g.fillStyle = '#3b2d24';
  g.fillRect(x0 - 4, 24, bw + 8, 28);
  g.strokeStyle = INK; g.lineWidth = 2.8;
  g.strokeRect(x0 - 4, 24, bw + 8, 28);
  for (const bx of [x0 + 18, ox, x0 + bw - 18]) {
    g.fillStyle = OCHRE;
    g.beginPath(); g.arc(bx, 38, 6.5, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
  }

  // Hanging Edo paper lantern / wooden crest plaque on chimney front
  const px0 = ox - 44;
  const py0 = 84;
  g.fillStyle = '#dfd2b4';
  g.fillRect(px0, py0, 88, 126);
  g.strokeStyle = INK; g.lineWidth = 3;
  g.strokeRect(px0, py0, 88, 126);
  g.strokeStyle = VERMILION; g.lineWidth = 2.2;
  g.strokeRect(px0 + 7, py0 + 7, 74, 112);
  // Stylized geometric Edo winter crest (雪輪 snow-ring + pine diamond)
  g.strokeStyle = PRUSSIAN; g.lineWidth = 3.2;
  g.beginPath(); g.arc(ox, py0 + 63, 26, 0, TAU); g.stroke();
  g.fillStyle = VERMILION;
  g.beginPath();
  g.moveTo(ox, py0 + 44); g.lineTo(ox + 16, py0 + 63); g.lineTo(ox, py0 + 82); g.lineTo(ox - 16, py0 + 63);
  g.closePath();
  g.fill();
  g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();

  // Traditional Namako-kabe (なまこ壁) diagonal black tile & white mortar grid on lower body
  g.save();
  g.beginPath();
  g.rect(x0, 265, bw, 595);
  g.clip();
  g.fillStyle = '#252930';
  g.fillRect(x0, 265, bw, 595);
  const step = 46;
  g.strokeStyle = WASHI_HI;
  g.lineWidth = 6.5;
  for (let d = -600; d < 900; d += step) {
    g.beginPath(); g.moveTo(x0, 265 + d); g.lineTo(x0 + bw, 265 + d + bw); g.stroke();
    g.beginPath(); g.moveTo(x0 + bw, 265 + d); g.lineTo(x0, 265 + d + bw); g.stroke();
  }
  g.strokeStyle = INK;
  g.lineWidth = 1.4;
  for (let d = -600; d < 900; d += step) {
    g.beginPath(); g.moveTo(x0, 265 + d); g.lineTo(x0 + bw, 265 + d + bw); g.stroke();
    g.beginPath(); g.moveTo(x0 + bw, 265 + d); g.lineTo(x0, 265 + d + bw); g.stroke();
  }
  g.restore();

  // Divider beam between cedar & namako-kabe
  g.fillStyle = '#332822';
  g.fillRect(x0, 254, bw, 18);
  g.strokeStyle = INK; g.lineWidth = 2.6;
  g.strokeRect(x0, 254, bw, 18);

  // Subtle directional shading & crisp outer ink lines
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(x0, 0, x0 + bw, 0);
  sh.addColorStop(0, 'rgba(12, 16, 30, 0.36)');
  sh.addColorStop(0.55, 'rgba(12, 16, 30, 0.06)');
  sh.addColorStop(1, 'rgba(255, 240, 210, 0.12)');
  g.fillStyle = sh;
  g.fillRect(x0, 0, bw, 860);
  g.globalCompositeOperation = 'source-over';

  g.strokeStyle = INK;
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(x0, 0); g.lineTo(x0, 860);
  g.moveTo(x0 + bw, 0); g.lineTo(x0 + bw, 860);
  g.stroke();

  multiplyAtop(g, g.createPattern(washiTile(), 'repeat'), 0.45);
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  // Dark grey Kawara top crown surface
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#3a414c');
  tg.addColorStop(1, '#5e6876');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);

  // Radial woodblock tile grooves on top face
  ctx.save();
  ctx.clip(P.topFace);
  ctx.strokeStyle = 'rgba(18, 20, 26, 0.55)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ctx.beginPath();
    ctx.moveTo(CHIM.cx + Math.cos(a) * CHIM.ox, CHIM.cy + Math.sin(a) * CHIM.oy);
    ctx.lineTo(CHIM.cx + Math.cos(a) * CHIM.rx, CHIM.cy + Math.sin(a) * CHIM.ry);
    ctx.stroke();
  }
  ctx.restore();

  // Dark mouth with warm irori charcoal glow
  ctx.fillStyle = '#141010';
  ctx.fill(P.opening);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? (1 - imp) : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 12, 4, CHIM.cx, CHIM.cy + 12, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(255, 198, 102, ${Math.min(1, 0.72 + boost * 0.35)})`);
  og.addColorStop(1, 'rgba(196, 62, 32, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke(P.opening);
  ctx.stroke(P.topFace);

  radialGlow(ctx, CHIM.cx, CHIM.cy - 8, 200, '246,162,74', 0.25 + boost * 0.55, 'lighter');

  // Stylized Ukiyo-e woodblock curling smoke puffs (pale ivory & Prussian outline)
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.28 + i / 3) % 1;
    const x = CH.cx - 10 + Math.sin(t * 1.2 + i * 2.1) * 22 + age * 40;
    const y = CH.topY - 26 - age * 290;
    const r = 16 + age * 28;
    const a = 0.55 * (1 - age) * smooth(age * 6);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = WASHI_HI;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.arc(x + r * 0.55, y - r * 0.25, r * 0.72, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = PRUSSIAN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, PI * 0.8, TAU * 0.9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBodyCache(), CH.cx - 170, CHIM.faceBottom - 1);

  ctx.fillStyle = '#4f5966';
  ctx.fill(P.nearRing, 'evenodd');

  // Kawara tile cornice front face
  ctx.save();
  ctx.clip(P.frontFace);
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#505a68');
  fg.addColorStop(0.65, '#343b45');
  fg.addColorStop(1, '#232830');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);

  // Overlapping round eave tile-ends along the crown face
  for (let x = CHIM.cx - CHIM.rx + 12; x <= CHIM.cx + CHIM.rx - 10; x += 22) {
    const tCurve = Math.sqrt(Math.max(0, 1 - ((x - CHIM.cx) / CHIM.rx) ** 2)) * CHIM.ry;
    const ey = CHIM.cy + tCurve + 14;
    ctx.fillStyle = '#687382';
    ctx.beginPath(); ctx.arc(x, ey, 9, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = WASHI_HI;
    ctx.beginPath(); ctx.arc(x, ey, 3.2, 0, TAU); ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke(P.frontFace);

  // Slight flared Edo corner tile wings at crown ends
  for (const s of [-1, 1]) {
    const x = CHIM.cx + s * CHIM.rx;
    ctx.fillStyle = '#424b57';
    ctx.beginPath();
    ctx.moveTo(x - s * 16, CHIM.cy + 2);
    ctx.quadraticCurveTo(x + s * 6, CHIM.cy, x + s * 16, CHIM.cy - 14);
    ctx.quadraticCurveTo(x + s * 4, CHIM.cy + 14, x - s * 16, CHIM.cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  }

  // Crisp woodblock snow pillows perched on left & right shoulders of the crown
  const snow = new Path2D();
  const y0 = CHIM.cy;
  const shoulder = (a, b, pk) => {
    const m = (a + b) / 2;
    snow.moveTo(a, y0 + 8);
    snow.bezierCurveTo(a + 2, y0 - pk * 0.6, m - 14, y0 - pk, m, y0 - pk);
    snow.bezierCurveTo(m + 14, y0 - pk, b - 2, y0 - pk * 0.5, b, y0 + 5);
    snow.quadraticCurveTo(m, y0 + 22, a, y0 + 8);
    snow.closePath();
  };
  shoulder(CHIM.cx - CHIM.rx - 4, CHIM.cx - CHIM.ox - 6, 15);
  shoulder(CHIM.cx + CHIM.ox + 6, CHIM.cx + CHIM.rx + 4, 16);
  ctx.fillStyle = WASHI_HI;
  ctx.fill(snow);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke(snow);
}

// ---------------------------------------------------------------------------
// Santa, Furoshiki Gift & Daikokuten Sack Materials
// ---------------------------------------------------------------------------
const SEIGAIHA_PARTS = new Set(['torso', 'hat', 'armFront', 'armBack', 'legFront']);

const SANTA_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 12,
  lightOff: 5,
  line: INK,
  lineW: 3.1,
  slots: {
    coat: { fill: VERMILION, shade: VERMILION_SH, light: '#e45c44' },
    sleeve: { fill: VERMILION, shade: VERMILION_SH, light: '#e45c44' },
    sleeveBack: { fill: '#a62d1e', shade: '#741a10' },
    hat: { fill: VERMILION, shade: VERMILION_SH, light: '#e45c44' },
    pants: { fill: INDIGO, shade: INDIGO_SH },
    pantsBack: { fill: '#142744', shade: '#0b182c' },
    fur: { fill: WASHI_HI, shade: '#b9c6d2', lineW: 2.8 },
    furBack: { fill: '#ded8c6', shade: '#9fb0bf', lineW: 2.8 },
    beard: { fill: WASHI_HI, shade: '#b9c6d2', lineW: 2.8, shadeOff: 10 },
    skin: { fill: '#f3d4b4', shade: '#d4a17e', lineW: 2.7 },
    cheek: { fill: 'rgba(214, 78, 62, 0.42)', line: null },
    nose: { fill: '#e68c74', shade: '#c45c4c', lineW: 2.4, shadeOff: 5 },
    mouth: { fill: '#7c201a', line: null },
    eye: { fill: INK },
    boot: { fill: '#1f232c', shade: '#101218', lineW: 3.1 },
    bootTop: { fill: WASHI, shade: '#b8c3ce', lineW: 2.8 },
    sole: { fill: '#8a6842', line: INK, lineW: 2.2 }, // straw-zori inspired sole!
    mitten: { fill: TEAL, shade: TEAL_SH, light: '#488896', lineW: 3 },
    mittenBack: { fill: '#224f5a', shade: '#14323b', lineW: 3 },
    belt: { fill: INDIGO, shade: INDIGO_SH, line: INK, lineW: 2.6 },
    buckle: { fill: OCHRE, shade: '#9e6b1e', light: GOLD_PALE, lineW: 2.4, shadeOff: 4 },
  },
  paintPart(ctx, name, part) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      if (e.open > 0.2) {
        // Authentic Ukiyo-e almond eye with crisp sumi upper arch
        ctx.fillStyle = WASHI_HI;
        ctx.beginPath();
        ctx.moveTo(-9, 1.5);
        ctx.quadraticCurveTo(0, -8.5 * e.open, 10, -1.5);
        ctx.quadraticCurveTo(0, 6.5 * e.open, -9, 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(2, -0.5, 4.4, 5.8 * e.open, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = WASHI_HI;
        ctx.beginPath();
        ctx.arc(3.3, -2.2 * e.open, 1.5, 0, TAU);
        ctx.fill();
        // Bold calligraphic woodblock upper lid
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-10, 2);
        ctx.quadraticCurveTo(0, -9.5 * e.open, 11.5, -2.5);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-7.5, 3);
        ctx.quadraticCurveTo(0, 6.5 * e.open, 8.5, 1.5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-8.5, 3); ctx.quadraticCurveTo(0, -8, 9.5, 2);
        } else {
          ctx.moveTo(-8, 1); ctx.quadraticCurveTo(0, 4.5, 8.5, 0.5);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    // Clipped Seigaiha (青海波) woodblock wave textile pattern on Santa's vermilion haori
    if (SEIGAIHA_PARTS.has(name)) {
      ctx.save();
      ctx.clip(part.path);
      const p = pats(ctx).seigaiha;
      ctx.fillStyle = p;
      ctx.globalAlpha = name === 'armBack' ? 0.45 : 0.72;
      ctx.fill(part.path);
      ctx.restore();
      // Re-stroke crisp sumi outline on top so pattern never softens the keyblock line
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.1;
      ctx.lineJoin = 'round';
      ctx.stroke(part.path);
      ctx.restore();
      return;
    }
    // Traditional diamond pattern woven into the indigo obi belt
    if (name === 'belt') {
      ctx.save();
      ctx.clip(S.parts.torso.path);
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(241, 210, 134, 0.65)';
      ctx.lineWidth = 1.8;
      const d = new Path2D();
      for (let x = -90; x <= 90; x += 22) {
        d.moveTo(x, -34); d.lineTo(x + 10, -23); d.lineTo(x, -12); d.lineTo(x - 10, -23); d.closePath();
      }
      ctx.stroke(xf(d, S.torsoM));
      ctx.restore();
      return;
    }
    // Crisp woodblock hair lines inside beard & mustache
    if (name === 'beard') {
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(22, 22, 26, 0.68)';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.restore();
      return;
    }
    if (name === 'mustache') {
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(22, 22, 26, 0.55)';
      ctx.lineWidth = 1.7;
      const ml = new Path2D();
      ml.moveTo(32, 22); ml.quadraticCurveTo(50, 18, 68, 12);
      ml.moveTo(4, 22); ml.quadraticCurveTo(16, 22, 26, 24);
      ctx.stroke(xf(ml, S.headM));
      ctx.restore();
    }
  },
};

// Furoshiki cloth-wrapped gift with Mizuhiki (水引) red-white cords & twin cloth ears
const FUROSHIKI_KNOT = (() => {
  const leftEar = new Path2D();
  leftEar.moveTo(0, -32);
  leftEar.bezierCurveTo(-18, -62, -36, -54, -22, -34);
  leftEar.quadraticCurveTo(-10, -28, 0, -32);
  leftEar.closePath();
  const rightEar = new Path2D();
  rightEar.moveTo(6, -32);
  rightEar.bezierCurveTo(24, -64, 42, -52, 24, -34);
  rightEar.quadraticCurveTo(14, -28, 6, -32);
  rightEar.closePath();
  const knot = new Path2D();
  knot.ellipse(3, -32, 8.5, 6.5, 0, 0, TAU);
  return { leftEar, rightEar, knot };
})();

const GIFT_MAT = {
  mode: 'cel',
  light: LIGHT,
  line: INK,
  lineW: 2.9,
  slots: {
    box: { fill: '#275b5e', shade: '#183c40', light: '#3e7f82' },
    boxTop: { fill: '#357478', shade: '#224e52' },
    boxSide: { fill: '#193d40', shade: '#10282a' },
    ribbon: { fill: VERMILION },
    bow: { fill: '#275b5e' },
  },
  paintPart(ctx, name, part, spec, G) {
    if (name === 'front' || name === 'top') {
      paintPath(ctx, part.path, spec, GIFT_MAT, part);
      ctx.save();
      ctx.clip(part.path);
      // Golden Edo karakusa / sakura motif stamped on furoshiki cloth
      ctx.strokeStyle = 'rgba(241, 210, 134, 0.78)';
      ctx.lineWidth = 2;
      const p = new Path2D();
      if (name === 'front') {
        p.arc(-18, -6, 9, 0.4, PI * 1.8);
        p.moveTo(20, 16);
        p.arc(12, 16, 8, 0, PI * 1.6);
      } else {
        p.arc(4, -29, 7, 0, PI * 1.5);
      }
      ctx.stroke(xf(p, G.m));
      ctx.restore();
      return true;
    }
    if (name === 'ribbon') {
      // Red & white Mizuhiki twin cords
      paintPath(ctx, part.path, { fill: WASHI_HI, line: INK, lineW: 2.6 }, GIFT_MAT, part);
      ctx.save();
      ctx.clip(part.path);
      const redBand = new Path2D();
      redBand.rect(-11, -22, 7, 52);
      redBand.rect(-36, -2, 64, 6.5);
      redBand.moveTo(-11, -22); redBand.lineTo(3, -36); redBand.lineTo(10, -36); redBand.lineTo(-4, -22); redBand.closePath();
      ctx.fillStyle = VERMILION;
      ctx.fill(xf(redBand, G.m));
      ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(part.path);
      return true;
    }
    if (name === 'bow') {
      // Twin upright Furoshiki cloth ears + red Mizuhiki center knot
      for (const ear of [FUROSHIKI_KNOT.leftEar, FUROSHIKI_KNOT.rightEar]) {
        const ep = xf(ear, G.m);
        ctx.fillStyle = '#337276';
        ctx.fill(ep);
        ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke(ep);
      }
      const kn = xf(FUROSHIKI_KNOT.knot, G.m);
      ctx.fillStyle = VERMILION;
      ctx.fill(kn);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(kn);
      return true;
    }
    return false;
  },
};

const SACK_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 22,
  line: INK,
  lineW: 3.1,
  fold: { color: 'rgba(14, 24, 44, 0.72)', width: 3 },
  slots: {
    body: { fill: '#274d7a', shade: '#162f52', light: '#3f6fa3' },
    frill: { fill: '#335f92', shade: '#1d3c66' },
    tie: { fill: VERMILION, shade: VERMILION_SH, lineW: 2.6 },
    patch: { fill: WASHI_HI, shade: '#cfc4aa', lineW: 2.4 },
  },
};

// ---------------------------------------------------------------------------
// Impact FX: Vermilion Woodblock Rays (behind Santa!) + Wave-Spray Shock + Edo Snow-Blossoms
// ---------------------------------------------------------------------------
function drawImpactRays(ctx, pose) {
  const k = impactK(pose, 0.56);
  if (k < 0) return;

  // Dramatic tapered bokashi vermilion & gold woodblock sun-rays fanning cleanly behind Santa
  const rayA = (1 - k) * clamp(k * 18);
  const cx = CH.cx;
  const cy = CH.topY + 12;
  const rayLen = 290 + 280 * Math.sqrt(k);
  ctx.save();
  for (let i = -3; i <= 3; i++) {
    const a = -PI / 2 + i * 0.21;
    const spread = 0.068;
    const tx = cx + Math.cos(a) * rayLen;
    const ty = cy + Math.sin(a) * rayLen;
    const rg = ctx.createLinearGradient(cx, cy, tx, ty);
    const colRgb = i % 2 === 0 ? '207,61,40' : '216,159,63';
    rg.addColorStop(0, `rgba(${colRgb}, ${(0.88 * rayA).toFixed(3)})`);
    rg.addColorStop(0.55, `rgba(${colRgb}, ${(0.52 * rayA).toFixed(3)})`);
    rg.addColorStop(1, `rgba(${colRgb}, 0)`);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - spread) * rayLen, cy + Math.sin(a - spread) * rayLen);
    ctx.lineTo(cx + Math.cos(a + spread) * rayLen, cy + Math.sin(a + spread) * rayLen);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawImpact(ctx, pose) {
  const k = impactK(pose, 0.62);
  if (k < 0) return;

  // Golden & ink-rimmed wave-spray shock rings
  shockRing(ctx, pose, 'rgba(241, 210, 134, 0.95)', { rx: 285, ry: 58, width: 10 });
  shockRing(ctx, pose, 'rgba(22, 22, 26, 0.7)', { rx: 295, ry: 62, width: 3.6, delay: 0.02 });
  shockRing(ctx, pose, 'rgba(207, 61, 40, 0.9)', { rx: 215, ry: 46, width: 6.5, delay: 0.06 });

  // Stylized Edo snow-blossoms (雪華) & golden-vermilion medallions bursting high out of chimney!
  burst(ctx, pose, 1837, 22, (c, x, y, s, a, i) => {
    const yy = y - 28;
    if (i % 3 === 0) {
      c.save();
      c.globalAlpha = a;
      c.fillStyle = i % 6 === 0 ? VERMILION : GOLD_PALE;
      c.beginPath(); c.arc(x, yy, s * 0.44, 0, TAU); c.fill();
      c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
      c.restore();
    } else {
      drawUkiyoeSnowflake(c, x, yy, s * 1.05, a);
    }
  }, { speed: [360, 780], spread: 1.0, gravity: 640, size: [14, 26] });

  // Woodblock wave-spray foam beads arching outward
  burst(ctx, pose, 1838, 18, (c, x, y, s, a) => {
    c.save();
    c.globalAlpha = a * 0.92;
    c.fillStyle = WASHI_HI;
    c.beginPath(); c.arc(x, y - 18, s * 0.38, 0, TAU); c.fill();
    c.strokeStyle = PRUSSIAN; c.lineWidth = 1.6; c.stroke();
    c.restore();
  }, { speed: [260, 560], spread: 1.28, gravity: 680, size: [9, 16] });
}

// ---------------------------------------------------------------------------
// Exported Era 7: AD 1830 · 江户浮世绘
// ---------------------------------------------------------------------------
export const drawUkiyoe = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bgCache(), 0, 0);

    // Subtle animated wave-foam spray droplets above the Great Wave crest
    const sprayRnd = mulberry32(1839);
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const bx = 170 + sprayRnd() * 270;
      const by = 780 + sprayRnd() * 115;
      const r = 2.5 + sprayRnd() * 5;
      const bob = Math.sin(t * 2.2 + i * 1.1) * 5;
      ctx.fillStyle = WASHI_HI;
      ctx.beginPath(); ctx.arc(bx, by + bob, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(22, 22, 26, 0.5)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();

    // Far-layer woodblock snow (behind Santa & chimney)
    drift(ctx, t, { seed: 1840, count: 44, x0: 120, x1: 980, y0: 280, y1: 1320, vy: 52, vx: -14, sway: 18, size: [3, 6.5] }, (c, x, y, s) => {
      c.fillStyle = 'rgba(247, 241, 224, 0.82)';
      c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    });

    // Chimney back + tapered bokashi woodblock sun-rays behind Santa!
    drawChimneyBack(ctx, t, pose);
    drawImpactRays(ctx, pose);

    // Daikokuten cloth sack with contact shadow
    const sy = roofYAt(STAGE.sack.x) + 12;
    contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 102, 17, '16,32,60', 0.42);
    const sack = buildSack(STAGE.sack.x, sy, 1);
    paintSack(ctx, sack, SACK_MAT);
    // Clipped gold seigaiha accent on sack body + red woodblock crest on patch
    ctx.save();
    ctx.clip(sack.body.path);
    ctx.fillStyle = pats(ctx).seigaiha;
    ctx.globalAlpha = 0.4;
    ctx.fill(sack.body.path);
    ctx.restore();
    // Red square hanko crest on the cream patch
    ctx.save();
    ctx.fillStyle = VERMILION;
    const pc = sack.patch.c;
    ctx.fillRect(pc.x - 8, pc.y - 8, 16, 16);
    ctx.strokeStyle = WASHI_HI; ctx.lineWidth = 1.4;
    ctx.strokeRect(pc.x - 5.5, pc.y - 5.5, 11, 11);
    ctx.beginPath(); ctx.moveTo(pc.x, pc.y - 5); ctx.lineTo(pc.x, pc.y + 5); ctx.moveTo(pc.x - 5, pc.y); ctx.lineTo(pc.x + 5, pc.y); ctx.stroke();
    ctx.restore();

    // Santa ground shadows
    santaGroundShadows(ctx, pose, roofYAt, '18,34,62', 0.38);

    // Santa
    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Clean union mask lighting + washi paper texture integration on Santa
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).washi, 'multiply', 0.28);
    maskRim(ctx, mask, LIGHT, 5.5, 'rgba(248, 241, 222, 1)', 0.55, 'screen');
    const imp = impactK(pose, 0.5);
    const warm = 0.26 + (imp >= 0 ? (1 - imp) * 0.52 : 0);
    maskWash(ctx, mask, CH.cx - 10, CH.topY - 12, 320, '246,164,74', warm, 'soft-light');

    // Falling furoshiki gift
    if (pose.gift.visible && !pose.gift.held) {
      paintGift(ctx, pose.gift, GIFT_MAT);
    }

    // Chimney front
    drawChimneyFront(ctx);

    // Impact FX
    drawImpact(ctx, pose);

    // Foreground large graphic woodblock snowflakes (雪花) & snowfall depth
    drift(ctx, t, { seed: 1841, count: 32, x0: 110, x1: 980, y0: 260, y1: 1760, vy: 88, vx: -22, sway: 28, size: [6, 14] }, (c, x, y, s, i) => {
      if (i % 4 === 0) {
        drawUkiyoeSnowflake(c, x, y, s * 1.15, 0.9);
      } else {
        c.fillStyle = WASHI_HI;
        c.beginPath(); c.arc(x, y, s * 0.52, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(29, 76, 133, 0.28)';
        c.lineWidth = 1.2;
        c.stroke();
      }
    });
  },

  overlay(ctx, pose) {
    // 1. Subtle screen-space impact flash
    impactFlash(ctx, pose, '248,226,176', 0.14, 0.12);

    // 2. Authentic Edo woodblock print outer Washi margin + double sumi border (枠線)
    const m = 24;
    ctx.save();
    ctx.fillStyle = WASHI;
    ctx.fillRect(0, 0, W, m);
    ctx.fillRect(0, H - m, W, m);
    ctx.fillRect(0, 0, m, H);
    ctx.fillRect(W - m, 0, m, H);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(m + 7, m + 7, W - (m + 7) * 2, H - (m + 7) * 2);

    // 3. Authentic vertical Edo Ukiyo-e title cartouche (題箋) in upper-left margin
    // (Screen x=46..118, y=132..418 — well clear of center era badge x=345..735!)
    const cx = 48;
    const cy = 128;
    const cw = 68;
    const ch = 282;
    ctx.fillStyle = '#e7c886';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(cx, cy, cw, ch);
    // Inner vermilion & cream title tablet
    ctx.fillStyle = WASHI_HI;
    ctx.fillRect(cx + 8, cy + 8, cw - 16, ch - 16);
    ctx.strokeStyle = VERMILION;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);

    // Vertical kanji inscription: 雪夜聖翁 (Snowy Night Saint)
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 40px "Songti SC", "Hiragino Mincho ProN", "Noto Serif CJK JP", serif';
    const chars = ['雪', '夜', '聖', '翁'];
    chars.forEach((chStr, idx) => {
      ctx.fillText(chStr, cx + cw * 0.5, cy + 48 + idx * 62);
    });

    // 4. Authentic red carved Hanko / Rakkan artist seal (落款) below the cartouche
    const sx = cx + 10;
    const sy = cy + ch + 18;
    const ss = 48;
    ctx.fillStyle = '#c42e24';
    ctx.beginPath();
    ctx.roundRect(sx, sy, ss, ss, 4);
    ctx.fill();
    ctx.strokeStyle = WASHI_HI;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(sx + 5, sy + 5, ss - 10, ss - 10);
    // Stylized carved seal script lines (篆書 geometric motif)
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx + 13, sy + 15); ctx.lineTo(sx + 35, sy + 15);
    ctx.moveTo(sx + 24, sy + 10); ctx.lineTo(sx + 24, sy + 38);
    ctx.moveTo(sx + 14, sy + 24); ctx.lineTo(sx + 34, sy + 24);
    ctx.moveTo(sx + 14, sy + 24); ctx.lineTo(sx + 14, sy + 35);
    ctx.moveTo(sx + 34, sy + 24); ctx.lineTo(sx + 34, sy + 35);
    ctx.moveTo(sx + 14, sy + 35); ctx.lineTo(sx + 34, sy + 35);
    ctx.stroke();

    // Gentle woodblock paper warmth around frame edges
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.34, W * 0.5, H * 0.5, H * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(34, 24, 14, 0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  },
};

// ERA 10: 1928 — Vintage Monochrome Rubberhose Cartoon (Steamboat Willie / Fleischer / Cuphead style)
// Strict warm sepia-silver monochrome palette, bold 4.5px ink outlines, pie-cut cartoon eye,
// white gloves with 3 black cuff lines, smiling crescent moon, crooked cartoon town, 35mm film gate.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32 } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, shockRing, burst, impactK, impactFlash } from '../fx.js';
import {
  PI, TAU, CH, makeCanvas, lazy, roofArea, starPath, clipCrescent, hatchPath, drift,
  silMask, maskRim,
} from './part4_common.js';

const LIGHT = { x: 0.62, y: -0.78 };
const INK = '#151412';
const DARK = '#272522';
const CHARCOAL = '#45423d';
const MID = '#6e6a62';
const SILVER = '#999388';
const CEL_LIGHT = '#cfc8b8';
const IVORY = '#ebe5d7';
const WHITE = '#f6f1e4';

let curPose = null;

// ---------------------------------------------------------------------------
// Vintage Cartoon Motifs: Musical Notes (♪ ♫), Cartoon Clouds, Smiling Moon
// ---------------------------------------------------------------------------
function drawMusicNote(ctx, x, y, s, beamed = false, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawShape = (strokeHalo) => {
    if (beamed) {
      // Double beamed eighth note ♫
      const r = s * 0.34;
      ctx.beginPath();
      ctx.ellipse(-s * 0.42, s * 0.34, r * 1.18, r * 0.85, -0.35, 0, TAU);
      ctx.ellipse(s * 0.42, s * 0.22, r * 1.18, r * 0.85, -0.35, 0, TAU);
      if (strokeHalo) ctx.stroke();
      else ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-s * 0.14, s * 0.25);
      ctx.lineTo(-s * 0.14, -s * 0.62);
      ctx.lineTo(s * 0.7, -s * 0.76);
      ctx.lineTo(s * 0.7, s * 0.12);
      ctx.stroke();

      // Thick top beam
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, -s * 0.56);
      ctx.lineTo(s * 0.7, -s * 0.70);
      ctx.lineWidth = strokeHalo ? s * 0.44 : s * 0.22;
      ctx.stroke();
    } else {
      // Single eighth note ♪
      const r = s * 0.38;
      ctx.beginPath();
      ctx.ellipse(-s * 0.12, s * 0.34, r * 1.2, r * 0.86, -0.35, 0, TAU);
      if (strokeHalo) ctx.stroke();
      else ctx.fill();

      ctx.beginPath();
      ctx.moveTo(s * 0.18, s * 0.24);
      ctx.lineTo(s * 0.18, -s * 0.66);
      ctx.bezierCurveTo(s * 0.56, -s * 0.56, s * 0.66, -s * 0.22, s * 0.46, -s * 0.04);
      ctx.stroke();
    }
  };

  // Crisp ivory halo behind ink note so it pops over dark or light background
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = s * 0.34;
  drawShape(true);

  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = s * 0.16;
  drawShape(false);
  ctx.restore();
}

function drawVintageCloud(g, cx, cy, w, h) {
  const p = new Path2D();
  const hw = w * 0.5;
  p.moveTo(cx - hw, cy);
  p.bezierCurveTo(cx - hw - 10, cy - h * 0.68, cx - hw * 0.45, cy - h * 0.85, cx - hw * 0.28, cy - h * 0.55);
  p.bezierCurveTo(cx - hw * 0.18, cy - h * 1.22, cx + hw * 0.24, cy - h * 1.22, cx + hw * 0.32, cy - h * 0.54);
  p.bezierCurveTo(cx + hw * 0.52, cy - h * 0.84, cx + hw + 10, cy - h * 0.65, cx + hw, cy);
  p.quadraticCurveTo(cx, cy + h * 0.14, cx - hw, cy);
  p.closePath();

  g.fillStyle = IVORY;
  g.fill(p);
  // Soft grey underside cel shadow
  g.save();
  g.clip(p);
  g.fillStyle = CEL_LIGHT;
  g.fillRect(cx - hw - 20, cy - h * 0.2, w + 40, h * 0.5);
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 4.2;
  g.lineJoin = 'round';
  g.stroke(p);
}

// Cute smiling 1928 rubberhose crescent moon (drawn per-frame so it rocks to the beat!)
function drawSmilingMoon(ctx, x, y, r, t) {
  const rock = Math.sin(t * PI * 2) * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock);

  // Vintage soft halation glow behind moon
  radialGlow(ctx, 0, 0, r * 2.5, '244,239,226', 0.26, 'screen');

  // Plump crescent shape facing left (looking toward Santa!)
  const cres = new Path2D();
  cres.arc(0, 0, r, -PI * 0.62, PI * 0.68, false);
  // Inner smiling cheek/chin profile curve
  cres.bezierCurveTo(
    -r * 0.12, r * 0.56,
    -r * 0.32, r * 0.26,
    -r * 0.14, r * 0.06
  );
  // Cute upturned cartoon button nose sticking left
  cres.bezierCurveTo(
    -r * 0.44, r * 0.04,
    -r * 0.46, -r * 0.18,
    -r * 0.16, -r * 0.20
  );
  // Forehead brow curving back to upper horn
  cres.bezierCurveTo(
    -r * 0.22, -r * 0.46,
    -r * 0.04, -r * 0.68,
    Math.cos(-PI * 0.62) * r, Math.sin(-PI * 0.62) * r
  );
  cres.closePath();

  ctx.fillStyle = WHITE;
  ctx.fill(cres);
  // Subtle silver rim shadow on right side of crescent
  ctx.save();
  ctx.clip(cres);
  ctx.strokeStyle = CEL_LIGHT;
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(8, 6, r - 2, -PI * 0.5, PI * 0.6); ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke(cres);

  // Classic 1928 pie-cut eye on the moon!
  const ex = r * 0.08;
  const ey = -r * 0.22;
  ctx.fillStyle = WHITE;
  ctx.beginPath(); ctx.ellipse(ex, ey, 8.5, 12.5, -0.08, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  // Pie-cut black pupil
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(ex - 1, ey);
  ctx.arc(ex - 1, ey, 6.2, -PI * 0.65, PI * 1.05, false);
  ctx.closePath();
  ctx.fill();

  // Jolly arched cartoon smile & rosy-grey dimple
  ctx.fillStyle = 'rgba(130, 124, 114, 0.38)';
  ctx.beginPath(); ctx.ellipse(r * 0.14, r * 0.12, 10, 6.5, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.16, r * 0.18);
  ctx.quadraticCurveTo(r * 0.02, r * 0.34, r * 0.16, r * 0.18);
  ctx.stroke();
  // Cute smile corner dimple
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(r * 0.18, r * 0.16, 4, -0.6, 1.3);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Static background (cached once)
// ---------------------------------------------------------------------------
function drawCrookedHouse(g, hs, rnd) {
  const base = 1340;
  const x0 = hs.x;
  const x1 = hs.x + hs.w;
  const lean = hs.lean;

  // Quirky curved rubberhose-era tenement wall
  const body = new Path2D();
  body.moveTo(x0, base);
  body.quadraticCurveTo(x0 + lean * 0.5, (base + hs.top) * 0.5, x0 + lean, hs.top);
  body.lineTo(x1 + lean, hs.top + hs.tiltY);
  body.quadraticCurveTo(x1 + lean * 0.5, (base + hs.top) * 0.5, x1, base);
  body.closePath();
  g.fillStyle = hs.col;
  g.fill(body);

  // Subtle horizontal ink shading on shaded side
  g.save();
  g.clip(body);
  g.fillStyle = 'rgba(20, 19, 17, 0.25)';
  g.fillRect(x0 - 20, hs.top - 20, hs.w * 0.34, base - hs.top + 40);
  g.restore();

  g.strokeStyle = INK;
  g.lineWidth = 4.2;
  g.lineJoin = 'round';
  g.stroke(body);

  // Crooked steep roof with cartoon snow cap
  const peakX = (x0 + x1) * 0.5 + lean * 1.4;
  const peakY = hs.top - hs.roofH;
  const roof = new Path2D();
  roof.moveTo(x0 + lean - 16, hs.top + 8);
  roof.quadraticCurveTo(peakX - 18, peakY + 14, peakX, peakY);
  roof.quadraticCurveTo(peakX + 20, peakY + 14, x1 + lean + 16, hs.top + hs.tiltY + 8);
  roof.closePath();
  g.fillStyle = DARK;
  g.fill(roof);
  g.strokeStyle = INK; g.lineWidth = 4.2; g.stroke(roof);

  // Puffy cartoon snow cap on roof
  const sn = new Path2D();
  sn.moveTo(x0 + lean - 16, hs.top + 8);
  sn.quadraticCurveTo(peakX - 16, peakY + 10, peakX, peakY - 4);
  sn.quadraticCurveTo(peakX + 18, peakY + 10, x1 + lean + 16, hs.top + hs.tiltY + 8);
  sn.quadraticCurveTo(peakX, peakY + 34, x0 + lean - 16, hs.top + 8);
  sn.closePath();
  g.fillStyle = WHITE;
  g.fill(sn);
  g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(sn);

  // Bent cartoon stovepipe chimney on some roofs
  if (hs.pipe) {
    const px = x0 + lean + hs.w * 0.72;
    const py = hs.top - hs.roofH * 0.45;
    const pipe = new Path2D();
    pipe.moveTo(px - 9, py + 14);
    pipe.quadraticCurveTo(px - 6, py - 12, px + 6, py - 28);
    pipe.lineTo(px + 22, py - 22);
    pipe.quadraticCurveTo(px + 10, py - 6, px + 9, py + 14);
    pipe.closePath();
    g.fillStyle = CHARCOAL; g.fill(pipe);
    g.strokeStyle = INK; g.lineWidth = 3.6; g.stroke(pipe);
  }

  // Arched glowing vintage windows
  for (let wy = hs.top + 38; wy < base - 80; wy += 66) {
    for (let wx = x0 + lean * 0.7 + 22; wx < x1 + lean * 0.7 - 44; wx += 54) {
      const lit = rnd() > 0.32;
      const win = new Path2D();
      win.moveTo(wx, wy + 34);
      win.lineTo(wx, wy + 12);
      win.arc(wx + 14, wy + 12, 14, PI, 0);
      win.lineTo(wx + 28, wy + 34);
      win.closePath();
      g.fillStyle = lit ? WHITE : DARK;
      g.fill(win);
      g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(win);
      // Mullion cross
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(wx + 14, wy); g.lineTo(wx + 14, wy + 34);
      g.moveTo(wx, wy + 18); g.lineTo(wx + 28, wy + 18);
      g.stroke();
    }
  }
}

const bgCache = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // 1. Warm silver-nitrate monochrome sky gradient
  const sky = g.createLinearGradient(0, 240, 0, 1280);
  sky.addColorStop(0, '#1e1d1a');
  sky.addColorStop(0.32, '#3d3a35');
  sky.addColorStop(0.68, '#777269');
  sky.addColorStop(1, '#aea89b');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // Subtle vintage radial iris spotlight behind Santa/horizon
  const spot = g.createRadialGradient(540, 960, 60, 540, 960, 620);
  spot.addColorStop(0, 'rgba(245, 240, 227, 0.28)');
  spot.addColorStop(1, 'rgba(245, 240, 227, 0)');
  g.fillStyle = spot;
  g.fillRect(0, 240, W, 1140);

  // Puffy symmetrical 1928 vintage clouds (clear of top-center badge!)
  drawVintageCloud(g, 255, 565, 185, 58);
  drawVintageCloud(g, 895, 730, 165, 52);
  drawVintageCloud(g, 165, 760, 140, 44);

  // Distant wavy rolling hills behind town
  const hill = new Path2D();
  hill.moveTo(-20, 1160);
  hill.bezierCurveTo(180, 1085, 340, 1110, 540, 1080);
  hill.bezierCurveTo(720, 1052, 890, 1105, 1100, 1070);
  hill.lineTo(1100, 1340);
  hill.lineTo(-20, 1340);
  hill.closePath();
  g.fillStyle = '#5c5851';
  g.fill(hill);
  g.strokeStyle = INK;
  g.lineWidth = 3.8;
  g.stroke(hill);

  // Quirky crooked 1928 cartoon town skyline
  const houses = [
    { x: 40, w: 155, top: 985, roofH: 68, lean: -18, tiltY: 6, col: '#4a4741', pipe: true },
    { x: 205, w: 145, top: 1050, roofH: 54, lean: 14, tiltY: -5, col: '#625e56', pipe: false },
    { x: 360, w: 175, top: 1018, roofH: 62, lean: -12, tiltY: 4, col: '#524e48', pipe: true },
    { x: 545, w: 130, top: 1072, roofH: 48, lean: 10, tiltY: -4, col: '#66625a', pipe: false },
    { x: 878, w: 190, top: 995, roofH: 66, lean: 18, tiltY: -6, col: '#4d4a44', pipe: true },
  ];
  const hrnd = mulberry32(1928);
  for (const hs of houses) drawCrookedHouse(g, hs, hrnd);

  // Foreground bold cartoon shingled roof along roofYAt(x)
  const roofP = roofArea(-4, 40);
  g.save();
  g.clip(roofP);
  g.fillStyle = '#33312d';
  g.fillRect(-40, 1180, W + 80, H);

  for (let row = 0; row < 20; row++) {
    const off = (row % 2) * 30;
    for (let x = -60 + off; x < W + 60; x += 60) {
      const y = roofYAt(x) + 34 + row * 34;
      g.fillStyle = (row + Math.floor(x / 60)) % 3 === 0 ? '#4a4741' : '#3a3833';
      g.beginPath();
      g.moveTo(x - 30, y - 24);
      g.lineTo(x + 30, y - 24);
      g.lineTo(x + 30, y);
      g.quadraticCurveTo(x, y + 14, x - 30, y);
      g.closePath();
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 3.2;
      g.stroke();
    }
  }

  // Crooked vintage cartoon attic dormer window low on the roof
  const wx = 264;
  const wy = 1482;
  const dw = new Path2D();
  dw.moveTo(wx - 12, wy + 165);
  dw.quadraticCurveTo(wx - 18, wy + 80, wx - 4, wy);
  dw.lineTo(wx + 142, wy - 6);
  dw.quadraticCurveTo(wx + 150, wy + 80, wx + 136, wy + 160);
  dw.closePath();
  g.fillStyle = CHARCOAL; g.fill(dw);
  g.strokeStyle = INK; g.lineWidth = 4.6; g.stroke(dw);
  g.fillStyle = WHITE;
  g.beginPath(); g.roundRect(wx + 12, wy + 16, 112, 130, 12); g.fill();
  g.strokeStyle = INK; g.lineWidth = 4.2; g.stroke();
  g.beginPath();
  g.moveTo(wx + 68, wy + 16); g.lineTo(wx + 68, wy + 146);
  g.moveTo(wx + 12, wy + 80); g.lineTo(wx + 124, wy + 80);
  g.stroke();
  g.restore();

  // Thick bouncy cartoon snow blanket along roofline
  const snow = new Path2D();
  snow.moveTo(-24, roofYAt(-24) - 16);
  snow.lineTo(W + 24, roofYAt(W + 24) - 16);
  snow.lineTo(W + 24, roofYAt(W + 24) + 42);
  for (let x = W + 24; x > -24; x -= 54) {
    snow.quadraticCurveTo(x - 27, roofYAt(x - 27) + 62, x - 54, roofYAt(x - 54) + 38);
  }
  snow.closePath();
  g.fillStyle = WHITE;
  g.fill(snow);
  g.save();
  g.clip(snow);
  g.fillStyle = CEL_LIGHT;
  g.beginPath();
  g.moveTo(-24, roofYAt(-24) + 26);
  g.lineTo(W + 24, roofYAt(W + 24) + 26);
  g.lineTo(W + 24, roofYAt(W + 24) + 75);
  g.lineTo(-24, roofYAt(-24) + 75);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 4.5;
  g.lineJoin = 'round';
  g.stroke(snow);

  // Cute rounded cartoon icicles
  const irnd = mulberry32(1929);
  for (let x = 140; x < W - 40; x += 62 + irnd() * 34) {
    const y = roofYAt(x) + 44;
    const len = 18 + irnd() * 26;
    const ic = new Path2D();
    ic.moveTo(x - 7, y);
    ic.quadraticCurveTo(x - 4, y + len, x, y + len);
    ic.quadraticCurveTo(x + 4, y + len, x + 7, y);
    ic.closePath();
    g.fillStyle = WHITE; g.fill(ic);
    g.strokeStyle = INK; g.lineWidth = 3.2; g.stroke(ic);
  }

  return c;
});

// Animated swaying 1928 rubberhose telephone poles & sagging wires behind the roof
function drawSwayingPoles(ctx, t) {
  const sway = Math.sin(t * PI * 2) * 14;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const p1 = { bx: 192, by: 1295, tx: 186 + sway * 0.7, ty: 882 };
  const p2 = { bx: 904, by: 1245, tx: 912 + sway * 0.8, ty: 874 };

  // Sagging bouncy telegraph wires between poles
  ctx.lineWidth = 2.8;
  for (const dy of [16, 42]) {
    ctx.beginPath();
    ctx.moveTo(p1.tx - 38, p1.ty + dy);
    ctx.quadraticCurveTo(548, 955 + dy + Math.abs(sway) * 0.8, p2.tx + 36, p2.ty + dy);
    ctx.stroke();
  }

  for (const p of [p1, p2]) {
    // Curved pole trunk
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(p.bx, p.by);
    ctx.quadraticCurveTo((p.bx + p.tx) * 0.5 + sway * 0.5, (p.by + p.ty) * 0.5, p.tx, p.ty);
    ctx.stroke();
    ctx.strokeStyle = MID;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = INK;
    // Crossbars
    ctx.lineWidth = 6;
    for (const dy of [16, 42]) {
      ctx.beginPath();
      ctx.moveTo(p.tx - 38, p.ty + dy - sway * 0.15);
      ctx.lineTo(p.tx + 38, p.ty + dy + sway * 0.15);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1928 Cartoon Brick Chimney matching CHIM
// ---------------------------------------------------------------------------
const chimBodyCache = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  const bw = CHIM.bodyW;

  g.fillStyle = INK;
  g.fillRect(x0, 0, bw, 860);

  const bh = 34;
  const bwid = 64;
  const rnd = mulberry32(1930);
  g.save();
  g.beginPath(); g.rect(x0, 0, bw, 860); g.clip();
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid * 0.5);
    for (let x = x0 - bwid + off; x < x0 + bw + 10; x += bwid) {
      const v = rnd();
      g.fillStyle = v > 0.68 ? '#8a8478' : v > 0.34 ? '#726d64' : '#5e5a52';
      g.beginPath();
      g.roundRect(x + 3.5, row * bh + 3.5, bwid - 7, bh - 7, 5);
      g.fill();
      // Cute vintage cartoon brick specular highlight bar
      g.fillStyle = 'rgba(246, 241, 228, 0.32)';
      g.beginPath();
      g.roundRect(x + 8, row * bh + 7, bwid - 24, 4.5, 2);
      g.fill();
    }
  }
  // Left-side cartoon cel shadow strip + horizontal ink shading
  g.fillStyle = 'rgba(21, 20, 18, 0.35)';
  g.fillRect(x0, 0, bw * 0.32, 860);
  g.strokeStyle = 'rgba(21, 20, 18, 0.45)';
  g.lineWidth = 2;
  for (let y = 10; y < 860; y += 9) {
    g.beginPath(); g.moveTo(x0 + 4, y); g.lineTo(x0 + bw * 0.28, y); g.stroke();
  }
  g.restore();

  g.strokeStyle = INK;
  g.lineWidth = 4.6;
  g.beginPath();
  g.moveTo(x0, 0); g.lineTo(x0, 860);
  g.moveTo(x0 + bw, 0); g.lineTo(x0 + bw, 860);
  g.stroke();
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  ctx.fillStyle = CEL_LIGHT;
  ctx.fill(P.topFace);
  ctx.fillStyle = INK;
  ctx.fill(P.opening);

  const imp = impactK(pose, 0.5);
  const boost = imp >= 0 ? 1 - imp : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 14, 4, CHIM.cx, CHIM.cy + 14, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(246, 241, 228, ${Math.min(1, 0.72 + boost * 0.35)})`);
  og.addColorStop(1, 'rgba(180, 172, 158, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.stroke(P.opening);
  ctx.stroke(P.topFace);

  radialGlow(ctx, CHIM.cx, CHIM.cy - 8, 195, '246,241,228', 0.22 + boost * 0.45, 'screen');

  // Bouncy cartoon O-shaped smoke puffs rising to the beat
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.42 + i / 3) % 1;
    const x = CH.cx + Math.sin(t * 2.5 + i * 2.1) * 20 + age * 28;
    const y = CH.topY - 26 - age * 260;
    const rx = 18 + age * 24;
    const ry = 10 + age * 11;
    const a = 0.85 * (1 - age) * smooth(age * 7);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBodyCache(), CH.cx - 170, CHIM.faceBottom - 1);

  ctx.fillStyle = IVORY;
  ctx.fill(P.nearRing, 'evenodd');

  ctx.fillStyle = SILVER;
  ctx.fill(P.frontFace);
  ctx.save();
  ctx.clip(P.frontFace);
  ctx.fillStyle = MID;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy, CHIM.rx * 0.7, 70);
  // Crisp white cartoon highlight bar on right of crown
  ctx.fillStyle = WHITE;
  ctx.beginPath(); ctx.roundRect(CHIM.cx + 32, CHIM.cy + 20, 74, 8, 4); ctx.fill();
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.lineJoin = 'round';
  ctx.stroke(P.frontFace);

  // Plump cartoon ink-outlined snow blobs on crown shoulders
  const snow = new Path2D();
  const y0 = CHIM.cy;
  const blob = (a, b, pk) => {
    const m = (a + b) * 0.5;
    snow.moveTo(a, y0 + 10);
    snow.bezierCurveTo(a, y0 - pk * 0.8, m - 14, y0 - pk, m, y0 - pk);
    snow.bezierCurveTo(m + 14, y0 - pk, b, y0 - pk * 0.6, b, y0 + 8);
    snow.quadraticCurveTo(m, y0 + 26, a, y0 + 10);
    snow.closePath();
  };
  blob(CHIM.cx - CHIM.rx - 5, CHIM.cx - CHIM.ox - 6, 17);
  blob(CHIM.cx + CHIM.ox + 6, CHIM.cx + CHIM.rx + 5, 19);
  ctx.fillStyle = WHITE;
  ctx.fill(snow);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.stroke(snow);
}

// ---------------------------------------------------------------------------
// 1928 Rubberhose Santa (Pie-Cut Eye, White Gloves w/ 3 Cuff Lines, Bold Ink!)
// ---------------------------------------------------------------------------
const SHADE_HATCH_PARTS = new Set(['torso', 'hat', 'armFront', 'armBack', 'legFront', 'legBack']);

const SANTA_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 14,
  lightOff: 5,
  line: INK,
  lineW: 4.5,
  slots: {
    coat: { fill: CHARCOAL, shade: DARK, light: '#7d786e' },
    sleeve: { fill: CHARCOAL, shade: DARK, light: '#7d786e' },
    sleeveBack: { fill: '#33312d', shade: '#181715' },
    hat: { fill: CHARCOAL, shade: DARK, light: '#7d786e' },
    pants: { fill: '#35332f', shade: '#181715' },
    pantsBack: { fill: '#262421', shade: '#121110' },
    fur: { fill: WHITE, shade: CEL_LIGHT, lineW: 4.3 },
    furBack: { fill: '#ded8c8', shade: SILVER, lineW: 4.3 },
    beard: { fill: WHITE, shade: CEL_LIGHT, lineW: 4.3, shadeOff: 12 },
    skin: { fill: IVORY, shade: CEL_LIGHT, lineW: 4.2 },
    cheek: { fill: 'rgba(130, 124, 114, 0.34)', line: null },
    nose: { fill: '#2c2a27', shade: INK, line: INK, lineW: 4.0, shadeOff: 5 }, // classic black cartoon button nose!
    mouth: { fill: INK, line: null },
    eye: { fill: INK },
    boot: { fill: '#1b1a18', shade: INK, light: '#68645c', lineW: 4.5 },
    bootTop: { fill: WHITE, shade: CEL_LIGHT, lineW: 4.2 },
    sole: { fill: INK, line: null },
    // Classic 1928 pure-white Mickey/Cuphead gloves!
    mitten: { fill: WHITE, shade: CEL_LIGHT, lineW: 4.5 },
    mittenBack: { fill: IVORY, shade: SILVER, lineW: 4.5 },
    belt: { fill: INK, shade: INK, line: null },
    buckle: { fill: WHITE, shade: SILVER, line: INK, lineW: 3.8, shadeOff: 4 },
  },
  paintPart(ctx, name, part) {
    if (name === 'eye') {
      // ICONIC 1928 PIE-CUT VINTAGE CARTOON EYE!
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (e.open > 0.18) {
        const rx = 9.0;
        const ry = 12.6 * e.open;
        // Large crisp white cartoon sclera oval
        ctx.fillStyle = WHITE;
        ctx.beginPath();
        ctx.ellipse(-0.5, -1.2, rx, ry, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.4;
        ctx.stroke();

        // Bold oversized 1928 jet-black pie-cut pupil with wide clean white triangular wedge!
        ctx.save();
        ctx.translate(1.8, -0.8);
        ctx.scale(1, 1.32 * e.open);
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        // Wide iconic 66-degree pie-cut wedge pointing up-right
        ctx.arc(0, 0, 5.8, 0.25, TAU - 0.90, false);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        if (e.happy > 0.5) {
          // Bouncy 1928 laughing squint arch
          ctx.moveTo(-9, 3);
          ctx.quadraticCurveTo(0, -11, 10, 3);
          ctx.stroke();
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-5, 6);
          ctx.quadraticCurveTo(0, 2, 6, 6);
          ctx.stroke();
        } else {
          ctx.moveTo(-8, 1);
          ctx.quadraticCurveTo(0, 6, 9, 1);
          ctx.stroke();
        }
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    // Subtle horizontal vintage cel-ink pen lines clipped to shade side
    if (SHADE_HATCH_PARTS.has(name)) {
      ctx.save();
      clipCrescent(ctx, part.path, part.c, part.r, LIGHT.x * 16, LIGHT.y * 16);
      ctx.strokeStyle = 'rgba(21, 20, 18, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke(hatchPath(part.c.x, part.c.y, part.r * 1.4, 0, 6));
      ctx.restore();
      // Re-stroke bold cartoon outline cleanly on top
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.stroke(part.path);
      ctx.restore();
      return;
    }
    // Classic 1928 cartoon white glove 3 black knuckle/cuff lines aligned to the arm!
    if (name === 'mittenFront' || name === 'mittenBack') {
      ctx.save();
      ctx.clip(part.path);
      let ang = 0;
      if (curPose) {
        const eb = name === 'mittenFront' ? curPose.elbowFront : curPose.elbowBack;
        const hd = name === 'mittenFront' ? curPose.handFront : curPose.handBack;
        ang = Math.atan2(hd.y - eb.y, hd.x - eb.x);
      }
      ctx.translate(part.c.x, part.c.y);
      ctx.rotate(ang);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      for (const dy of [-5.5, 0, 5.5]) {
        ctx.beginPath();
        ctx.moveTo(-8, dy);
        ctx.lineTo(4, dy * 0.85);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    // Glossy white bean gleam on the black cartoon nose & boots!
    if (name === 'nose') {
      ctx.save();
      ctx.fillStyle = WHITE;
      ctx.beginPath();
      ctx.ellipse(part.c.x + 2, part.c.y - 3.5, 4.2, 2.6, -0.4, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (name === 'bootFront' || name === 'bootBack') {
      ctx.save();
      ctx.clip(part.path);
      ctx.fillStyle = WHITE;
      ctx.beginPath();
      ctx.ellipse(part.c.x + 24, part.c.y + 4, 11, 4.5, -0.25, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (name === 'beard') {
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.restore();
    }
  },
};

const GIFT_MAT = {
  mode: 'cel',
  light: LIGHT,
  line: INK,
  lineW: 4.2,
  slots: {
    box: { fill: CEL_LIGHT, shade: SILVER, light: WHITE },
    boxTop: { fill: WHITE },
    boxSide: { fill: SILVER },
    ribbon: { fill: DARK },
    bow: { fill: DARK, shade: INK, light: MID },
  },
};

const SACK_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 24,
  line: INK,
  lineW: 4.5,
  fold: { color: INK, width: 3.6 },
  slots: {
    body: { fill: '#948e82', shade: '#5e5a52', light: CEL_LIGHT },
    frill: { fill: '#a6a094', shade: '#6e6960' },
    tie: { fill: WHITE, shade: CEL_LIGHT, lineW: 4.0 },
    patch: { fill: IVORY, shade: CEL_LIGHT, lineW: 3.6 },
  },
};

// ---------------------------------------------------------------------------
// Impact FX: Classic Cartoon Starburst Puff + Bouncing Music Notes + Speed Lines
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  const k = impactK(pose, 0.62);
  if (k < 0) return;
  const cx = CH.cx;
  const cy = CH.topY + 4;

  // Classic radial cartoon speed-lines shooting up out of the chimney
  ctx.save();
  ctx.globalAlpha = (1 - k) * clamp(k * 16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = -4; i <= 4; i++) {
    const a = -PI / 2 + i * 0.24;
    const r0 = 75 + k * 90;
    const r1 = 155 + k * 230 + (Math.abs(i) % 2) * 35;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Jagged vintage white-and-black starburst flash right at chimney mouth!
  if (k < 0.48) {
    const sk = k / 0.48;
    const r = (68 + 75 * Math.sin(sk * PI)) * (1 - sk * 0.25);
    const sp = starPath(cx, cy - 26, r, 0.46, -PI / 2 + sk * 0.3, 11);
    ctx.fillStyle = WHITE;
    ctx.fill(sp);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.8;
    ctx.lineJoin = 'round';
    ctx.stroke(sp);
  }
  ctx.restore();

  // Bold cartoon ink-and-white shock rings
  shockRing(ctx, pose, INK, { rx: 270, ry: 58, width: 12 });
  shockRing(ctx, pose, WHITE, { rx: 270, ry: 58, width: 5.5 });
  shockRing(ctx, pose, INK, { rx: 195, ry: 44, width: 8, delay: 0.06 });

  // Bouncing vintage musical notes (♪ ♫) & cartoon 4-point stars bursting high out of chimney!
  burst(ctx, pose, 1931, 16, (c, x, y, s, a, i) => {
    const yy = y - 24;
    if (i % 3 === 0) {
      c.save();
      c.globalAlpha = a;
      const st = starPath(x, yy, s * 0.95, 0.34, i * 0.5, 4);
      c.fillStyle = WHITE; c.fill(st);
      c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(st);
      c.restore();
    } else {
      drawMusicNote(c, x, yy, s * 1.38, i % 2 === 0, a);
    }
  }, { speed: [330, 720], spread: 1.05, gravity: 580, size: [17, 27] });
}

// ---------------------------------------------------------------------------
// Exported Era 10: 1928 · 复古黑白卡通
// ---------------------------------------------------------------------------
export const drawRubberhose = {
  draw(ctx, pose, state) {
    const { t } = state;
    curPose = pose;
    ctx.drawImage(bgCache(), 0, 0);

    // Twinkling vintage 4-point cartoon stars
    const srnd = mulberry32(1932);
    for (let i = 0; i < 20; i++) {
      const sx = 155 + srnd() * 785;
      const sy = 335 + srnd() * 520;
      if (sx > 380 && sx < 720 && sy < 495) continue;
      if (Math.hypot(sx - 820, sy - 545) < 110) continue;
      const sc = 0.65 + 0.35 * Math.sin(t * 5 + i * 1.4);
      const r = (4 + srnd() * 6.5) * sc;
      const st = starPath(sx, sy, r, 0.32, 0, 4);
      ctx.fillStyle = WHITE;
      ctx.fill(st);
    }

    // Smiling animated 1928 crescent moon (upper-right)
    drawSmilingMoon(ctx, 822, 548, 66, t);

    // Floating dancing musical notes strictly in upper sky (well clear of Santa's face & badge!)
    drift(ctx, t, { seed: 1933, count: 6, x0: 170, x1: 900, y0: 480, y1: 815, vy: -22, vx: 12, sway: 20, size: [18, 24] }, (c, x, y, s, i) => {
      if (x > 395 && x < 700 && y < 510) return;
      if (x > 425 && x < 635 && y > 745) return;
      drawMusicNote(c, x, y + Math.sin(t * PI * 2 + i) * 8, s, i % 2 === 0, 0.88);
    });

    // Bouncy swaying telephone poles & wires behind the roof
    drawSwayingPoles(ctx, t);

    // Re-draw foreground roof area over pole bases cleanly
    ctx.save();
    ctx.clip(roofArea(-20, 40));
    ctx.drawImage(bgCache(), 0, 0);
    ctx.restore();

    drawChimneyBack(ctx, t, pose);

    // Cartoon sack with bold X-stitched patch
    const sy = roofYAt(STAGE.sack.x) + 12;
    contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 102, 18, '21,20,18', 0.45);
    const sack = buildSack(STAGE.sack.x, sy, 1);
    paintSack(ctx, sack, SACK_MAT);
    // Cute cartoon X stitches around patch edges
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    const pc = sack.patch.c;
    for (const [dx, dy] of [[-14, -10], [14, -10], [-14, 10], [14, 10]]) {
      ctx.beginPath();
      ctx.moveTo(pc.x + dx - 4, pc.y + dy - 4); ctx.lineTo(pc.x + dx + 4, pc.y + dy + 4);
      ctx.moveTo(pc.x + dx + 4, pc.y + dy - 4); ctx.lineTo(pc.x + dx - 4, pc.y + dy + 4);
      ctx.stroke();
    }
    ctx.restore();

    santaGroundShadows(ctx, pose, roofYAt, '21,20,18', 0.45);

    // Rubberhose Santa!
    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Subtle crisp silver moonlight rim on Santa
    const mask = silMask(ctx, S);
    maskRim(ctx, mask, LIGHT, 5, 'rgba(246, 241, 228, 1)', 0.45, 'screen');

    if (pose.gift.visible && !pose.gift.held) {
      paintGift(ctx, pose.gift, GIFT_MAT);
    }

    drawChimneyFront(ctx);
    drawImpact(ctx, pose);

    // Vintage drifting ink-rimmed cartoon snowflakes
    drift(ctx, t, { seed: 1934, count: 36, x0: 120, x1: 960, y0: 280, y1: 1760, vy: 76, vx: -16, sway: 24, size: [4, 9] }, (c, x, y, s) => {
      c.fillStyle = WHITE;
      c.beginPath(); c.arc(x, y, s * 0.65, 0, TAU); c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.stroke();
    });
  },

  overlay(ctx, pose, state) {
    const { t } = state;
    const tex = getTextures();
    const frame24 = Math.floor(t * 24);
    const rnd = mulberry32(192800 + frame24);

    impactFlash(ctx, pose, '246,241,228', 0.14, 0.1);

    ctx.save();
    // 1. Authentic vintage projector brightness flicker (±4%)
    const flick = (rnd() - 0.5) * 0.08;
    if (flick > 0) {
      ctx.fillStyle = `rgba(246, 241, 228, ${flick.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = `rgba(18, 16, 14, ${(-flick).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Animated vertical 35mm nitrate film scratches & dust specks
    for (let i = 0; i < 4; i++) {
      if (rnd() > 0.62) continue;
      const sx = 60 + rnd() * (W - 120);
      const isLight = rnd() > 0.45;
      ctx.strokeStyle = isLight ? 'rgba(246, 241, 228, 0.24)' : 'rgba(18, 16, 14, 0.28)';
      ctx.lineWidth = 1 + rnd() * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + (rnd() - 0.5) * 6, H);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const dx = 45 + rnd() * (W - 90);
      const dy = 45 + rnd() * (H - 90);
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(246, 241, 228, 0.35)' : 'rgba(18, 16, 14, 0.35)';
      ctx.beginPath();
      ctx.arc(dx, dy, 1.2 + rnd() * 2.4, 0, TAU);
      ctx.fill();
    }

    // 3. Film grain texture
    ctx.globalAlpha = 0.45;
    ctx.drawImage(tex.filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;

    // 4. Soft rounded 1928 cinema gate vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.26, W * 0.5, H * 0.5, H * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(14, 13, 11, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 5. Sleek 35mm film sprocket border & optical soundtrack strip on outer edges (x=0..30, W-30..W)
    const stripW = 28;
    ctx.fillStyle = '#11100e';
    ctx.fillRect(0, 0, stripW, H);
    ctx.fillRect(W - stripW, 0, stripW, H);
    ctx.fillRect(0, 0, W, 18);
    ctx.fillRect(0, H - 18, W, 18);

    // Rounded cinema gate inner corners
    ctx.strokeStyle = '#11100e';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.roundRect(stripW - 4, 14, W - stripW * 2 + 8, H - 28, 42);
    ctx.stroke();

    // Sprocket perforations scrolling subtly with film transport!
    const perfStep = 64;
    const perfOff = (t * 140) % perfStep;
    ctx.fillStyle = 'rgba(235, 229, 215, 0.28)';
    for (let y = -perfStep + perfOff; y < H + perfStep; y += perfStep) {
      ctx.beginPath(); ctx.roundRect(6, y, 16, 26, 4); ctx.fill();
      ctx.beginPath(); ctx.roundRect(W - 22, y, 16, 26, 4); ctx.fill();
    }

    // Subtle 1928 optical variable-area soundtrack waveform along inner-left margin
    ctx.strokeStyle = 'rgba(235, 229, 215, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let y = 60; y < H - 60; y += 8) {
      const amp = 2 + 4.5 * Math.abs(Math.sin(y * 0.04 + t * 18) * Math.cos(y * 0.015 - t * 7));
      ctx.moveTo(stripW + 4, y);
      ctx.lineTo(stripW + 4 + amp, y);
    }
    ctx.stroke();
    ctx.restore();
  },
};

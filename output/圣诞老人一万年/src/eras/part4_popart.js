// ERA 11: 1962 — Pop Art Comic Book (Roy Lichtenstein / Andy Warhol / Silver Age Comic style)
// Vivid sunshine-yellow Ben-Day halftone sky, starburst rays, cyan cityscape, thick 5.4px jet-black outlines,
// Ben-Day dot shading on Santa & face, turquoise/magenta brick chimney, giant POW!/HO! comic action burst!

import { W, H, STAGE, roofYAt, clamp, easeOutBack } from '../rig.js';
import { mulberry32 } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, shockRing, burst, impactK, impactFlash } from '../fx.js';
import {
  PI, TAU, CH, makeCanvas, lazy, roofArea, starPath, clipCrescent, drift,
} from './part4_common.js';

const LIGHT = { x: 0.62, y: -0.78 };
const INK = '#0d0d10';
const WHITE = '#fffdf5';
const YELLOW = '#ffe135';
const YELLOW_DEEP = '#ffce14';
const RED = '#f2222c';
const RED_SH = '#9e0a18';
const CYAN = '#00b4e6';
const CYAN_DARK = '#007cb8';
const COBALT = '#1844a8';
const NAVY = '#132058';
const MAGENTA = '#f4248a';
const MAGENTA_DARK = '#ab0c5c';

// ---------------------------------------------------------------------------
// Cached 45-degree Ben-Day Halftone Dot Screen Patterns
// ---------------------------------------------------------------------------
function makeBenDayTile(sp, r, color) {
  const c = makeCanvas(sp, sp);
  const g = c.getContext('2d');
  g.fillStyle = color;
  const pts = [
    [0, 0], [sp, 0], [0, sp], [sp, sp],
    [sp * 0.5, sp * 0.5],
  ];
  for (const [x, y] of pts) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  return c;
}

const dotTiles = lazy(() => ({
  redSky: makeBenDayTile(18, 3.8, 'rgba(242, 54, 42, 0.55)'),
  redSkin: makeBenDayTile(12, 2.3, 'rgba(242, 42, 58, 0.45)'),
  cyan: makeBenDayTile(12, 2.9, 'rgba(0, 168, 232, 0.72)'),
  black: makeBenDayTile(11, 2.8, 'rgba(13, 13, 16, 0.72)'),
  magenta: makeBenDayTile(14, 3.2, 'rgba(244, 36, 138, 0.68)'),
  yellow: makeBenDayTile(14, 3.0, 'rgba(255, 225, 53, 0.75)'),
}));

let PAT = null;
function pats(ctx) {
  if (!PAT) {
    const t = dotTiles();
    PAT = {
      redSky: ctx.createPattern(t.redSky, 'repeat'),
      redSkin: ctx.createPattern(t.redSkin, 'repeat'),
      cyan: ctx.createPattern(t.cyan, 'repeat'),
      black: ctx.createPattern(t.black, 'repeat'),
      magenta: ctx.createPattern(t.magenta, 'repeat'),
      yellow: ctx.createPattern(t.yellow, 'repeat'),
    };
  }
  return PAT;
}

// ---------------------------------------------------------------------------
// Pop-Art Clouds & 1960s Manhattan Graphic Cityscape
// ---------------------------------------------------------------------------
function drawPopCloud(g, cx, cy, w, h) {
  const hw = w * 0.5;
  const p = new Path2D();
  p.moveTo(cx - hw, cy);
  p.bezierCurveTo(cx - hw - 14, cy - h * 0.7, cx - hw * 0.42, cy - h * 0.9, cx - hw * 0.25, cy - h * 0.55);
  p.bezierCurveTo(cx - hw * 0.14, cy - h * 1.25, cx + hw * 0.24, cy - h * 1.22, cx + hw * 0.32, cy - h * 0.54);
  p.bezierCurveTo(cx + hw * 0.54, cy - h * 0.86, cx + hw + 12, cy - h * 0.66, cx + hw, cy);
  p.quadraticCurveTo(cx, cy + h * 0.16, cx - hw, cy);
  p.closePath();

  g.fillStyle = WHITE;
  g.fill(p);
  g.save();
  g.clip(p);
  // Crisp cyan Ben-Day halftone belly
  g.fillStyle = g.createPattern(dotTiles().cyan, 'repeat');
  g.fillRect(cx - hw - 20, cy - h * 0.28, w + 40, h * 0.6);
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 5.2;
  g.lineJoin = 'round';
  g.stroke(p);
}

function drawPopCity(g) {
  const towers = [
    { x: 35, w: 140, top: 960, col: COBALT, accent: YELLOW, step: true },
    { x: 165, w: 135, top: 890, col: CYAN, accent: MAGENTA, step: true },
    { x: 295, w: 125, top: 995, col: '#0c70b8', accent: YELLOW, step: false },
    { x: 425, w: 145, top: 945, col: CYAN, accent: WHITE, step: true },
    { x: 565, w: 115, top: 1030, col: COBALT, accent: YELLOW, step: false },
    { x: 870, w: 140, top: 915, col: CYAN, accent: MAGENTA, step: true },
    { x: 990, w: 110, top: 985, col: COBALT, accent: YELLOW, step: false },
  ];
  const cyanPat = g.createPattern(dotTiles().black, 'repeat');
  const rnd = mulberry32(1962);

  for (const b of towers) {
    const base = 1340;
    const p = new Path2D();
    if (b.step) {
      p.moveTo(b.x, base);
      p.lineTo(b.x, b.top + 38);
      p.lineTo(b.x + 22, b.top + 38);
      p.lineTo(b.x + 22, b.top);
      p.lineTo(b.x + b.w - 22, b.top);
      p.lineTo(b.x + b.w - 22, b.top + 38);
      p.lineTo(b.x + b.w, b.top + 38);
      p.lineTo(b.x + b.w, base);
    } else {
      p.rect(b.x, b.top, b.w, base - b.top);
    }
    p.closePath();

    g.fillStyle = b.col;
    g.fill(p);

    g.save();
    g.clip(p);
    // Bold solid comic ink shadow flank on left + halftone strip next to it
    g.fillStyle = NAVY;
    g.fillRect(b.x, b.top, b.w * 0.24, base - b.top);
    g.fillStyle = cyanPat;
    g.fillRect(b.x + b.w * 0.24, b.top, b.w * 0.26, base - b.top);
    // Pop-Art rectangular windows
    for (let wy = b.top + 56; wy < base - 50; wy += 42) {
      for (let wx = b.x + 22; wx < b.x + b.w - 26; wx += 30) {
        if (rnd() < 0.24) continue;
        g.fillStyle = rnd() > 0.35 ? b.accent : WHITE;
        g.fillRect(wx, wy, 17, 24);
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.strokeRect(wx, wy, 17, 24);
      }
    }
    g.restore();

    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.lineJoin = 'miter';
    g.stroke(p);
  }
}

// ---------------------------------------------------------------------------
// Static background (cached once)
// ---------------------------------------------------------------------------
const bgCache = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // 1. Vivid Pop-Art Sunshine Yellow Sky
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, W, H);

  // 2. Bold 18-ray Graphic Comic Starburst radiating from behind Santa/Chimney
  const ox = 580;
  const oy = 960;
  const rays = 18;
  g.fillStyle = YELLOW_DEEP;
  for (let i = 0; i < rays; i++) {
    const a0 = (i / rays) * TAU;
    const a1 = a0 + (TAU / rays) * 0.48;
    g.beginPath();
    g.moveTo(ox, oy);
    g.lineTo(ox + Math.cos(a0) * 1600, oy + Math.sin(a0) * 1600);
    g.lineTo(ox + Math.cos(a1) * 1600, oy + Math.sin(a1) * 1600);
    g.closePath();
    g.fill();
  }

  // 3. Crisp Red/Orange Ben-Day Halftone Dots across the sky (masked softer in center badge & behind Santa!)
  const dotLayer = makeCanvas(W, H);
  const dg = dotLayer.getContext('2d');
  dg.fillStyle = dg.createPattern(dotTiles().redSky, 'repeat');
  dg.fillRect(0, 0, W, 1340);
  // Punch a gentle bright yellow glow behind Santa's head & the center badge so readability is 10/10!
  dg.globalCompositeOperation = 'destination-out';
  const hole1 = dg.createRadialGradient(540, 880, 120, 540, 880, 460);
  hole1.addColorStop(0, 'rgba(0,0,0,0.82)');
  hole1.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  hole1.addColorStop(1, 'rgba(0,0,0,0)');
  dg.fillStyle = hole1;
  dg.fillRect(0, 260, W, 1080);
  g.drawImage(dotLayer, 0, 0);

  // Subtle bold comic ray accent lines
  g.strokeStyle = 'rgba(242, 34, 44, 0.25)';
  g.lineWidth = 3;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * TAU;
    g.beginPath();
    g.moveTo(ox + Math.cos(a) * 260, oy + Math.sin(a) * 260);
    g.lineTo(ox + Math.cos(a) * 1300, oy + Math.sin(a) * 1300);
    g.stroke();
  }

  // 4. Graphic Pop-Art Clouds (framing upper-left & upper-right, well clear of center badge!)
  drawPopCloud(g, 245, 550, 195, 60);
  drawPopCloud(g, 845, 525, 185, 58);

  // 5. Graphic Cyan & Cobalt Pop-Art Manhattan Cityscape
  drawPopCity(g);

  // 6. Foreground Pop-Art Comic Roof along roofYAt(x)
  const roofP = roofArea(-4, 40);
  g.save();
  g.clip(roofP);
  g.fillStyle = MAGENTA_DARK;
  g.fillRect(-40, 1180, W + 80, H);

  // Graphic angled comic roof tiles in hot magenta & deep plum
  for (let row = 0; row < 20; row++) {
    const off = (row % 2) * 32;
    for (let x = -64 + off; x < W + 64; x += 64) {
      const y = roofYAt(x) + 36 + row * 34;
      g.fillStyle = (row + Math.floor(x / 64)) % 2 === 0 ? '#d81b76' : '#b21260';
      g.beginPath();
      g.moveTo(x - 32, y - 24);
      g.lineTo(x + 32, y - 24);
      g.lineTo(x + 32, y + 6);
      g.lineTo(x - 32, y + 6);
      g.closePath();
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.stroke();
    }
  }
  // Black Ben-Day halftone gradient under snow ridge
  g.fillStyle = g.createPattern(dotTiles().black, 'repeat');
  g.globalAlpha = 0.42;
  g.fillRect(-40, 1240, W + 80, 160);
  g.globalAlpha = 1;

  // Graphic yellow comic-book dormer window low on roof
  const wx = 266;
  const wy = 1480;
  g.fillStyle = INK;
  g.fillRect(wx - 12, wy - 12, 160, 176);
  g.fillStyle = YELLOW;
  g.fillRect(wx, wy, 136, 152);
  g.fillStyle = g.createPattern(dotTiles().redSky, 'repeat');
  g.fillRect(wx, wy + 80, 136, 72);
  g.strokeStyle = INK; g.lineWidth = 6;
  g.strokeRect(wx, wy, 136, 152);
  g.beginPath();
  g.moveTo(wx + 68, wy); g.lineTo(wx + 68, wy + 152);
  g.moveTo(wx, wy + 76); g.lineTo(wx + 136, wy + 76);
  g.stroke();
  g.restore();

  // Electric-white comic snow blanket with cyan Ben-Day shadow & 5.4px black outline
  const snow = new Path2D();
  snow.moveTo(-24, roofYAt(-24) - 16);
  snow.lineTo(W + 24, roofYAt(W + 24) - 16);
  snow.lineTo(W + 24, roofYAt(W + 24) + 42);
  for (let x = W + 24; x > -24; x -= 52) {
    snow.quadraticCurveTo(x - 26, roofYAt(x - 26) + 60, x - 52, roofYAt(x - 52) + 38);
  }
  snow.closePath();
  g.fillStyle = WHITE;
  g.fill(snow);
  g.save();
  g.clip(snow);
  g.fillStyle = g.createPattern(dotTiles().cyan, 'repeat');
  g.beginPath();
  g.moveTo(-24, roofYAt(-24) + 18);
  g.lineTo(W + 24, roofYAt(W + 24) + 18);
  g.lineTo(W + 24, roofYAt(W + 24) + 76);
  g.lineTo(-24, roofYAt(-24) + 76);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 5.4;
  g.lineJoin = 'round';
  g.stroke(snow);

  return c;
});

// ---------------------------------------------------------------------------
// Turquoise & Magenta Pop-Art Brick Chimney matching CHIM
// ---------------------------------------------------------------------------
const chimBodyCache = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  const bw = CHIM.bodyW;

  g.fillStyle = INK;
  g.fillRect(x0, 0, bw, 860);

  const bh = 36;
  const bwid = 64;
  const rnd = mulberry32(1963);
  const magPat = g.createPattern(dotTiles().magenta, 'repeat');
  const blkPat = g.createPattern(dotTiles().black, 'repeat');

  g.save();
  g.beginPath(); g.rect(x0, 0, bw, 860); g.clip();
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid * 0.5);
    for (let x = x0 - bwid + off; x < x0 + bw + 10; x += bwid) {
      const v = rnd();
      g.fillStyle = v > 0.78 ? '#3ad4ff' : v > 0.18 ? CYAN : '#0096d0';
      g.fillRect(x + 4, row * bh + 4, bwid - 8, bh - 8);
      if (v > 0.82) {
        g.fillStyle = magPat;
        g.fillRect(x + 4, row * bh + 4, bwid - 8, bh - 8);
      }
      // Crisp white comic brick gleam on right bricks
      if (x > ox) {
        g.fillStyle = WHITE;
        g.fillRect(x + 10, row * bh + 8, bwid - 30, 5);
      }
    }
  }
  // Dramatic solid jet-black comic shadow wedge on left edge + halftone transition
  g.fillStyle = NAVY;
  g.fillRect(x0, 0, bw * 0.22, 860);
  g.fillStyle = blkPat;
  g.fillRect(x0 + bw * 0.22, 0, bw * 0.24, 860);
  g.restore();

  g.strokeStyle = INK;
  g.lineWidth = 5.4;
  g.beginPath();
  g.moveTo(x0, 0); g.lineTo(x0, 860);
  g.moveTo(x0 + bw, 0); g.lineTo(x0 + bw, 860);
  g.stroke();
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  ctx.fillStyle = YELLOW;
  ctx.fill(P.topFace);
  ctx.fillStyle = INK;
  ctx.fill(P.opening);

  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? 1 - imp : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 12, 4, CHIM.cx, CHIM.cy + 12, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(255, 232, 74, ${Math.min(1, 0.78 + boost * 0.3)})`);
  og.addColorStop(1, 'rgba(244, 36, 138, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.4;
  ctx.stroke(P.opening);
  ctx.stroke(P.topFace);

  // Crisp graphic Pop-Art opaque comic-book puff clouds rising above chimney (no muddy alpha circles!)
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.34 + i / 3) % 1;
    const sc = Math.sin(age * PI);
    if (sc < 0.14) continue;
    const sx = CH.cx + 12 + Math.sin(t * 2 + i * 2) * 18 + age * 34;
    const sy = CH.topY - 34 - age * 210;
    const r = (12 + age * 14) * sc;
    ctx.save();
    ctx.translate(sx, sy);
    const cp = new Path2D();
    cp.arc(-r * 0.55, 0, r * 0.65, 0, TAU);
    cp.arc(0, -r * 0.35, r * 0.8, 0, TAU);
    cp.arc(r * 0.58, 0.05 * r, r * 0.6, 0, TAU);
    ctx.fillStyle = INK;
    ctx.save();
    ctx.scale(1.18, 1.18);
    ctx.fill(cp);
    ctx.restore();
    ctx.fillStyle = WHITE;
    ctx.fill(cp);
    ctx.restore();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBodyCache(), CH.cx - 170, CHIM.faceBottom - 1);

  ctx.fillStyle = '#ff68b4';
  ctx.fill(P.nearRing, 'evenodd');

  // Hot Magenta comic chimney crown face with halftone & crisp white highlight bar!
  ctx.fillStyle = MAGENTA;
  ctx.fill(P.frontFace);
  ctx.save();
  ctx.clip(P.frontFace);
  ctx.fillStyle = MAGENTA_DARK;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy, CHIM.rx * 0.65, 75);
  ctx.fillStyle = pats(ctx).black;
  ctx.fillRect(CHIM.cx - CHIM.rx * 0.35, CHIM.cy, CHIM.rx * 0.45, 75);
  // Graphic white comic gleam
  ctx.fillStyle = WHITE;
  ctx.fillRect(CHIM.cx + 34, CHIM.cy + 20, 72, 9);
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.4;
  ctx.lineJoin = 'round';
  ctx.stroke(P.frontFace);

  // Pop-art graphic snow shoulders with cyan halftone underside
  const snow = new Path2D();
  const y0 = CHIM.cy;
  const blob = (a, b, pk) => {
    const m = (a + b) * 0.5;
    snow.moveTo(a, y0 + 10);
    snow.bezierCurveTo(a, y0 - pk * 0.8, m - 14, y0 - pk, m, y0 - pk);
    snow.bezierCurveTo(m + 14, y0 - pk, b, y0 - pk * 0.6, b, y0 + 8);
    snow.quadraticCurveTo(m, y0 + 24, a, y0 + 10);
    snow.closePath();
  };
  blob(CHIM.cx - CHIM.rx - 5, CHIM.cx - CHIM.ox - 6, 16);
  blob(CHIM.cx + CHIM.ox + 6, CHIM.cx + CHIM.rx + 5, 18);
  ctx.fillStyle = WHITE;
  ctx.fill(snow);
  ctx.save();
  ctx.clip(snow);
  ctx.fillStyle = pats(ctx).cyan;
  ctx.fillRect(CHIM.cx - CHIM.rx - 10, y0 + 4, CHIM.rx * 2 + 20, 30);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.8;
  ctx.stroke(snow);
}

// ---------------------------------------------------------------------------
// Lichtenstein / 1962 Pop-Art Comic Santa, Gift & Sack
// ---------------------------------------------------------------------------
const RED_PARTS = new Set(['torso', 'hat', 'armFront', 'armBack', 'legFront', 'legBack']);
const WHITE_PARTS = new Set(['beard', 'mustache', 'brim', 'hem', 'pompom', 'cuffFront', 'cuffBack', 'strip']);

const SANTA_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 15,
  lightOff: 6,
  line: INK,
  lineW: 5.4,
  slots: {
    coat: { fill: RED, shade: NAVY, light: '#ff5c54' },
    sleeve: { fill: RED, shade: NAVY, light: '#ff5c54' },
    sleeveBack: { fill: '#c81424', shade: NAVY },
    hat: { fill: RED, shade: NAVY, light: '#ff5c54' },
    pants: { fill: '#d81626', shade: NAVY },
    pantsBack: { fill: '#a60e1c', shade: '#0c1438' },
    fur: { fill: WHITE, shade: '#8ce2ff', lineW: 5.2 },
    furBack: { fill: '#e0f4ff', shade: CYAN, lineW: 5.2 },
    beard: { fill: WHITE, shade: '#8ce2ff', lineW: 5.2, shadeOff: 13 },
    skin: { fill: '#ffdbb8', shade: '#f2a48c', lineW: 5.0 },
    cheek: { fill: 'rgba(244, 36, 138, 0.36)', line: null },
    nose: { fill: '#ff5c5c', shade: RED_SH, light: WHITE, lineW: 4.5, shadeOff: 5 },
    mouth: { fill: INK, line: null },
    eye: { fill: INK },
    boot: { fill: NAVY, shade: INK, light: CYAN, lineW: 5.4 },
    bootTop: { fill: WHITE, shade: '#8ce2ff', lineW: 5.0 },
    sole: { fill: INK, line: null },
    mitten: { fill: CYAN, shade: NAVY, light: '#8ae8ff', lineW: 5.2 },
    mittenBack: { fill: CYAN_DARK, shade: NAVY, lineW: 5.2 },
    belt: { fill: INK, shade: INK, line: null },
    buckle: { fill: YELLOW, shade: '#e09800', light: WHITE, line: INK, lineW: 4.6, shadeOff: 5 },
  },
  paintPart(ctx, name, part) {
    if (name === 'eye') {
      // Sharp 1962 Silver Age Pop-Art comic eye (bold black lash, electric cyan iris, square glint!)
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (e.open > 0.2) {
        ctx.fillStyle = WHITE;
        ctx.beginPath();
        ctx.ellipse(1, 0, 8.8, 10.5 * e.open, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 3.8; ctx.stroke();
        // Electric process-cyan comic iris
        ctx.fillStyle = CYAN;
        ctx.beginPath(); ctx.ellipse(2.6, 0, 5.8, 7.6 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.ellipse(3.2, 0.2, 3.4, 4.8 * e.open, 0, 0, TAU); ctx.fill();
        // Crisp graphic square white glint
        ctx.fillStyle = WHITE;
        ctx.fillRect(3.5, -4.2 * e.open, 3.4, 3.4 * e.open);
        // Thick dramatic comic upper eyelid stroke
        ctx.strokeStyle = INK; ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(-9.5, -1.5);
        ctx.quadraticCurveTo(1, -12 * e.open, 10.5, -3 * e.open);
        ctx.stroke();
      } else {
        ctx.strokeStyle = INK; ctx.lineWidth = 5.2;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-9, 3); ctx.quadraticCurveTo(0, -10, 10, 3);
        } else {
          ctx.moveTo(-8, 1); ctx.quadraticCurveTo(0, 5.5, 9, 1);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    const p = pats(ctx);

    // 1. Clipped Ben-Day black halftone dot shadow crescent on red coat / hat / limbs!
    if (RED_PARTS.has(name)) {
      ctx.save();
      clipCrescent(ctx, part.path, part.c, part.r, LIGHT.x * 26, LIGHT.y * 26);
      ctx.fillStyle = p.black;
      ctx.fillRect(part.c.x - part.r * 2, part.c.y - part.r * 2, part.r * 4, part.r * 4);
      ctx.restore();

      // Crisp graphic white comic shine arc on lit side of torso & hat!
      if (name === 'torso' || name === 'hat') {
        ctx.save();
        ctx.clip(part.path);
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (name === 'torso') {
          ctx.arc(part.c.x + 28, part.c.y - 24, 52, -0.75, 0.35);
        } else {
          ctx.arc(part.c.x + 12, part.c.y - 10, 34, -1.8, -0.5);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Re-stroke bold jet-black comic ink outline cleanly on top!
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.4;
      ctx.lineJoin = 'round';
      ctx.stroke(part.path);
      ctx.restore();
      return;
    }

    // 2. Iconic Roy Lichtenstein red Ben-Day dot complexion on face!
    if (name === 'face') {
      ctx.save();
      ctx.clip(part.path);
      ctx.fillStyle = p.redSkin;
      ctx.fillRect(part.c.x - 70, part.c.y - 70, 140, 140);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = INK; ctx.lineWidth = 5.0; ctx.stroke(part.path);
      ctx.restore();
      return;
    }

    // 3. Process-cyan Ben-Day halftone dots on shadow crescent of beard & fur!
    if (WHITE_PARTS.has(name)) {
      ctx.save();
      if (part.clip) ctx.clip(S.parts[part.clip].path);
      clipCrescent(ctx, part.path, part.c, part.r, LIGHT.x * 18, LIGHT.y * 18);
      ctx.fillStyle = p.cyan;
      ctx.fillRect(part.c.x - part.r * 2, part.c.y - part.r * 2, part.r * 4, part.r * 4);
      ctx.restore();
      if (name === 'beard') {
        ctx.save();
        ctx.clip(part.path);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.stroke(S.beardCurls);
        ctx.restore();
      }
      ctx.save();
      if (part.clip) ctx.clip(S.parts[part.clip].path);
      ctx.strokeStyle = INK; ctx.lineWidth = 5.2; ctx.lineJoin = 'round'; ctx.stroke(part.path);
      ctx.restore();
      return;
    }

    // 4. Crisp white graphic shine dot on nose, cyan mittens & boot toe!
    if (name === 'nose') {
      ctx.save();
      ctx.fillStyle = WHITE;
      ctx.beginPath(); ctx.arc(part.c.x + 3.5, part.c.y - 3.5, 3.6, 0, TAU); ctx.fill();
      ctx.restore();
      return;
    }
    if (name === 'mittenFront') {
      ctx.save();
      ctx.clip(part.path);
      ctx.fillStyle = WHITE;
      ctx.beginPath(); ctx.ellipse(part.c.x + 3, part.c.y - 6, 7.5, 3.2, -0.35, 0, TAU); ctx.fill();
      ctx.restore();
      return;
    }
    if (name === 'bootFront') {
      ctx.save();
      ctx.clip(part.path);
      ctx.fillStyle = WHITE;
      ctx.beginPath(); ctx.ellipse(part.c.x + 22, part.c.y + 3, 12, 4.8, -0.25, 0, TAU); ctx.fill();
      ctx.restore();
    }
  },
};

const GIFT_MAT = {
  mode: 'cel',
  light: LIGHT,
  line: INK,
  lineW: 4.8,
  slots: {
    box: { fill: MAGENTA, shade: MAGENTA_DARK, light: '#ff66b4' },
    boxTop: { fill: YELLOW },
    boxSide: { fill: CYAN },
    ribbon: { fill: YELLOW },
    bow: { fill: YELLOW, shade: '#e09600', light: WHITE },
  },
  paintPart(ctx, name, part, spec) {
    if (name !== 'front') return false;
    paintPath(ctx, part.path, spec, GIFT_MAT, part);
    ctx.save();
    ctx.clip(part.path);
    ctx.fillStyle = pats(ctx).black;
    ctx.globalAlpha = 0.42;
    ctx.fillRect(part.c.x - 50, part.c.y, 40, 50);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.8; ctx.stroke(part.path);
    return true;
  },
};

const SACK_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 26,
  line: INK,
  lineW: 5.2,
  fold: { color: INK, width: 4.4 },
  slots: {
    body: { fill: COBALT, shade: NAVY, light: CYAN },
    frill: { fill: CYAN, shade: COBALT },
    tie: { fill: YELLOW, shade: '#db9600', lineW: 4.6 },
    patch: { fill: MAGENTA, shade: MAGENTA_DARK, lineW: 4.2 },
  },
};

// ---------------------------------------------------------------------------
// SHOWSTOPPER Impact FX: GIANT Jagged Yellow-Red Comic Action Burst ("POW!" / "HO!")
// ---------------------------------------------------------------------------
function jaggedBurstPath(cx, cy, rx, ry, spikes, innerRatio, seed) {
  const rnd = mulberry32(seed);
  const p = new Path2D();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * TAU - PI * 0.5;
    const isOut = i % 2 === 0;
    const jitter = isOut ? (0.86 + rnd() * 0.28) : (0.88 + rnd() * 0.22);
    const rrX = (isOut ? rx : rx * innerRatio) * jitter;
    const rrY = (isOut ? ry : ry * innerRatio) * jitter;
    const px = cx + Math.cos(a) * rrX;
    const py = cy + Math.sin(a) * rrY;
    if (i === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  return p;
}

function drawImpact(ctx, pose, state) {
  const k = impactK(pose, 0.64);
  if (k < 0) return;

  const cx = CH.cx;
  const cy = CH.topY + 4;

  // 1. Halftone cyan & magenta shock rings expanding at chimney mouth
  shockRing(ctx, pose, INK, { rx: 285, ry: 60, width: 14 });
  shockRing(ctx, pose, CYAN, { rx: 285, ry: 60, width: 7 });
  shockRing(ctx, pose, MAGENTA, { rx: 215, ry: 46, width: 8, delay: 0.05 });

  // 2. Bold comic-book radial black speed lines shooting out of chimney
  ctx.save();
  ctx.globalAlpha = (1 - k) * clamp(k * 18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let i = -4; i <= 5; i++) {
    const a = -PI / 2 + 0.08 + i * 0.20;
    const r0 = 115 + k * 75;
    const r1 = 235 + k * 210 + (Math.abs(i) % 2) * 34;
    ctx.beginPath();
    ctx.moveTo(cx + 22 + Math.cos(a) * r0, cy - 135 + Math.sin(a) * r0);
    ctx.lineTo(cx + 22 + Math.cos(a) * r1, cy - 135 + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Flying comic stars & Ben-Day bursts exploding high around the POW!/HO! bubble
  burst(ctx, pose, 1964, 16, (c, x, y, s, a, i) => {
    c.save();
    c.globalAlpha = a;
    const st = starPath(x, y - 34, s * 1.2, 0.44, i * 0.6, 5);
    c.fillStyle = i % 3 === 0 ? YELLOW : i % 3 === 1 ? WHITE : MAGENTA;
    c.fill(st);
    c.strokeStyle = INK;
    c.lineWidth = 3.8;
    c.lineJoin = 'round';
    c.stroke(st);
    c.restore();
  }, { speed: [350, 760], spread: 1.15, gravity: 640, size: [15, 25] });

  // 4. GIANT JAGGED YELLOW-RED COMIC ACTION BURST BUBBLE ("POW!" / "HO!")
  // Positioned up-right above the chimney mouth so it clears Santa's face completely!
  const popIn = easeOutBack(clamp(pose.impactAge / 0.052));
  const fadeOut = 1 - clamp((k - 0.68) / 0.32);
  const sc = popIn * (0.25 + 0.75 * fadeOut);
  if (sc <= 0.05) return;

  const word = Math.floor(state.t / 2.0) % 2 === 0 ? 'POW!' : 'HO!';
  const bx = CH.cx + 28;
  const by = CH.topY - 170 - k * 32;

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-0.10);
  ctx.scale(sc, sc);
  ctx.globalAlpha = fadeOut;

  // Hard offset jet-black comic drop shadow behind burst
  const outer = jaggedBurstPath(0, 0, 152, 106, 13, 0.62, 1965);
  ctx.save();
  ctx.translate(9, 10);
  ctx.fillStyle = INK;
  ctx.fill(outer);
  ctx.restore();

  // Outer electric-red spiky burst
  ctx.fillStyle = RED;
  ctx.fill(outer);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.2;
  ctx.lineJoin = 'miter';
  ctx.stroke(outer);

  // Inner vivid sunshine-yellow spiky burst with red Ben-Day halftone rim
  const inner = jaggedBurstPath(0, 0, 122, 82, 13, 0.66, 1965);
  ctx.fillStyle = YELLOW;
  ctx.fill(inner);
  ctx.save();
  ctx.clip(inner);
  ctx.fillStyle = pats(ctx).redSky;
  ctx.fillRect(-150, 16, 300, 95);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.stroke(inner);

  // Chunky 1962 italic 3D comic-book lettering!
  ctx.font = 'italic 900 76px "Impact", "Arial Black", "Helvetica Neue", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  // Solid 3D black comic block extrusion
  for (let d = 7; d >= 1; d--) {
    ctx.fillStyle = INK;
    ctx.fillText(word, d * 1.1, d * 1.15);
  }
  // Thick black outline + hot white/yellow/red gradient fill
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.strokeText(word, 0, 0);
  const tg = ctx.createLinearGradient(0, -36, 0, 34);
  tg.addColorStop(0, WHITE);
  tg.addColorStop(0.45, YELLOW);
  tg.addColorStop(1, RED);
  ctx.fillStyle = tg;
  ctx.fillText(word, 0, 0);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Exported Era 11: 1962 · 波普漫画
// ---------------------------------------------------------------------------
export const drawPopArt = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bgCache(), 0, 0);

    // Subtle graphic Ben-Day snow dots drifting across the sky
    drift(ctx, t, { seed: 1966, count: 28, x0: 120, x1: 960, y0: 290, y1: 1280, vy: 58, vx: -14, sway: 18, size: [4.5, 8.5] }, (c, x, y, s, i) => {
      c.fillStyle = i % 4 === 0 ? CYAN : WHITE;
      c.beginPath(); c.arc(x, y, s * 0.72, 0, TAU); c.fill();
      c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    });

    drawChimneyBack(ctx, t, pose);

    // Pop-Art Comic Sack with clipped black Ben-Day halftone shadow
    const sy = roofYAt(STAGE.sack.x) + 12;
    contactShadow(ctx, STAGE.sack.x + 8, sy + 2, 102, 18, '13,13,16', 0.45);
    const sack = buildSack(STAGE.sack.x, sy, 1);
    paintSack(ctx, sack, SACK_MAT);
    ctx.save();
    clipCrescent(ctx, sack.body.path, sack.body.c, sack.body.r, LIGHT.x * 28, LIGHT.y * 28);
    ctx.fillStyle = pats(ctx).black;
    ctx.fillRect(STAGE.sack.x - 140, sy - 210, 280, 240);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 5.2; ctx.stroke(sack.body.path);

    santaGroundShadows(ctx, pose, roofYAt, '13,13,16', 0.48);

    // Lichtenstein Pop-Art Comic Santa!
    paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    if (pose.gift.visible && !pose.gift.held) {
      paintGift(ctx, pose.gift, GIFT_MAT);
    }

    drawChimneyFront(ctx);
    drawImpact(ctx, pose, state);

    // Foreground bold comic snow circles & tiny pop stars
    drift(ctx, t, { seed: 1967, count: 22, x0: 110, x1: 970, y0: 280, y1: 1760, vy: 82, vx: -18, sway: 24, size: [7, 13] }, (c, x, y, s, i) => {
      if (i % 5 === 0) {
        const st = starPath(x, y, s * 0.95, 0.42, t + i, 4);
        c.fillStyle = YELLOW; c.fill(st);
        c.strokeStyle = INK; c.lineWidth = 2.8; c.stroke(st);
      } else {
        c.fillStyle = WHITE;
        c.beginPath(); c.arc(x, y, s * 0.56, 0, TAU); c.fill();
        c.strokeStyle = INK; c.lineWidth = 2.8; c.stroke();
      }
    });
  },

  overlay(ctx, pose) {
    impactFlash(ctx, pose, '255,225,53', 0.16, 0.1);

    ctx.save();
    // 1. Bold 1962 Comic-Book Page Panel Border: white outer gutter + thick jet-black panel frame
    const gutter = 24;
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 0, W, gutter);
    ctx.fillRect(0, H - gutter, W, gutter);
    ctx.fillRect(0, 0, gutter, H);
    ctx.fillRect(W - gutter, 0, gutter, H);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.strokeRect(gutter, gutter, W - gutter * 2, H - gutter * 2);

    // 2. Classic 1962 Comic-Book Price Stamp in top-left panel corner (well clear of center badge!)
    const bx = gutter + 16;
    const by = gutter + 16;
    const bw = 82;
    const bh = 96;
    ctx.fillStyle = WHITE;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = CYAN;
    ctx.fillRect(bx, by, bw, 32);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.beginPath(); ctx.moveTo(bx, by + 32); ctx.lineTo(bx + bw, by + 32); ctx.stroke();

    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 18px "Impact", "Arial Black", sans-serif';
    ctx.fillText('DEC.', bx + bw * 0.5, by + 17);
    ctx.font = '900 34px "Impact", "Arial Black", sans-serif';
    ctx.fillText('12¢', bx + bw * 0.5, by + 65);
    ctx.restore();
  },
};

// ERA 1: BC 2500 — Ancient Egyptian tomb mural (flat mineral fills, crisp outlines, lapis / malachite / ochre / gold)

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32 } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, lightWash, rimLight, impactBeam, shockRing, burst, impactK, impactFlash } from '../fx.js';
import { makeCanvas, lazy, drift, cleanSilhouette, multiplyAtop, silMask, maskTexture, maskWash, maskRim, maskedPass, CH, PI, TAU } from './part1_common.js';

const LIGHT = { x: -0.22, y: -0.97 };
const INK = '#1c1208';
const LAPIS = '#1f3f8f';
const LAPIS_D = '#142a62';
const MALA = '#2e8a6a';
const RED = '#b5301f';
const OCH = '#d9a43a';
const GOLD = '#e2b548';
const PLASTER = '#ead6a6';

// papyrus stretched once to full world size (the 270x480 source is not tileable)
const papyrusBig = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(getTextures().papyrus, 0, 0, W, H);
  // add fine fibre streaks so the 4x upscale doesn't look blurry
  const rnd = mulberry32(1199);
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const horiz = rnd() > 0.5;
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '120, 90, 50' : '255, 245, 220'}, ${0.08 + rnd() * 0.1})`;
    g.lineWidth = 1 + rnd() * 1.5;
    g.beginPath(); g.moveTo(x, y); horiz ? g.lineTo(x + 30 + rnd() * 80, y + (rnd() - 0.5) * 3) : g.lineTo(x + (rnd() - 0.5) * 3, y + 30 + rnd() * 80); g.stroke();
  }
  return c;
});
let PAT = null;
function pats(ctx) {
  if (!PAT) PAT = { papyrus: ctx.createPattern(papyrusBig(), 'repeat') };
  return PAT;
}

// ---------------------------------------------------------------------------
// Hieroglyphs (simple, readable silhouettes in local 0..1 em box ~ 40 px)
// ---------------------------------------------------------------------------
function glyph(g, type, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.scale(s / 40, s / 40);
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  switch (type) {
    case 'ankh':
      g.ellipse(0, -10, 7, 9, 0, 0, TAU); g.moveTo(0, -1); g.lineTo(0, 20); g.moveTo(-12, 2); g.lineTo(12, 2);
      g.lineWidth = 5; g.stroke(); break;
    case 'eye':
      g.moveTo(-16, 0); g.quadraticCurveTo(0, -12, 16, 0); g.quadraticCurveTo(0, 9, -16, 0); g.stroke();
      g.beginPath(); g.arc(1, -1, 4.5, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-4, 6); g.lineTo(-6, 18); g.moveTo(6, 6); g.quadraticCurveTo(10, 18, 16, 14); g.stroke(); break;
    case 'water':
      g.moveTo(-18, 0);
      for (let i = 0; i < 6; i++) g.lineTo(-18 + (i + 0.5) * 6, i % 2 ? 4 : -4);
      g.lineTo(18, 0); g.stroke(); break;
    case 'reed':
      g.moveTo(-2, 18); g.quadraticCurveTo(-4, -4, 4, -18); g.stroke();
      g.beginPath(); g.ellipse(6, -12, 4, 8, 0.5, 0, TAU); g.fill(); break;
    case 'bird':
      g.moveTo(-14, 6); g.quadraticCurveTo(-4, -8, 8, -6); g.lineTo(16, -10); g.lineTo(12, -2); g.quadraticCurveTo(6, 10, -14, 6); g.fill();
      g.beginPath(); g.moveTo(0, 6); g.lineTo(-2, 18); g.moveTo(4, 6); g.lineTo(6, 18); g.stroke(); break;
    case 'owl':
      g.ellipse(0, 2, 10, 14, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(4, -10, 7, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-4, 16); g.lineTo(-4, 20); g.moveTo(4, 16); g.lineTo(4, 20); g.stroke(); break;
    case 'loaf':
      g.moveTo(-12, 8); g.quadraticCurveTo(0, -10, 12, 8); g.closePath(); g.fill(); break;
    case 'snake':
      g.moveTo(-16, 10); g.quadraticCurveTo(-8, 0, 0, 10); g.quadraticCurveTo(8, 18, 12, 4); g.lineTo(16, -10); g.stroke(); break;
    case 'sun':
      g.arc(0, 0, 11, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill(); break;
    case 'hand':
      g.moveTo(-16, 4); g.lineTo(10, 4); g.quadraticCurveTo(16, 0, 10, -4); g.lineTo(-16, -4); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(4, -4); g.lineTo(10, -12); g.stroke(); break;
    case 'basket':
      g.moveTo(-14, -4); g.lineTo(14, -4); g.quadraticCurveTo(12, 10, 0, 10); g.quadraticCurveTo(-12, 10, -14, -4); g.fill(); break;
    case 'feather':
      g.moveTo(0, 18); g.quadraticCurveTo(-8, 0, -2, -18); g.quadraticCurveTo(8, -4, 0, 18); g.fill(); break;
    case 'gift':
      g.rect(-12, -8, 24, 20); g.stroke(); g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 12); g.moveTo(-12, 2); g.lineTo(12, 2); g.stroke();
      g.beginPath(); g.ellipse(-5, -13, 5, 4, 0.4, 0, TAU); g.ellipse(5, -13, 5, 4, -0.4, 0, TAU); g.fill(); break;
    case 'hat':
      g.moveTo(-12, 12); g.lineTo(12, 12); g.lineTo(-2, -14); g.closePath(); g.fill();
      g.beginPath(); g.arc(-6, -14, 5, 0, TAU); g.fill(); break;
    case 'star':
      for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5; const r = i % 2 ? 6 : 15; (i ? g.lineTo : g.moveTo).call(g, Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill(); break;
    default: break;
  }
  g.restore();
}

const GLYPHS = ['owl', 'reed', 'water', 'ankh', 'eye', 'bird', 'loaf', 'snake', 'sun', 'hand', 'basket', 'feather'];
const GCOL = [INK, LAPIS, MALA, RED, INK, LAPIS];

function star5(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -PI / 2 + (i * PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

// Multi-color block band (classic tomb border)
function blockBand(g, x0, x1, y, h, seed = 0) {
  const cols = [LAPIS, GOLD, RED, GOLD, MALA, GOLD];
  let i = seed;
  for (let x = x0; x < x1; x += 22, i++) {
    g.fillStyle = cols[i % cols.length];
    g.fillRect(x, y, 22, h);
  }
  g.strokeStyle = INK;
  g.lineWidth = 2;
  for (let x = x0; x < x1; x += 22) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.stroke(); }
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.moveTo(x0, y + h); g.lineTo(x1, y + h); g.stroke();
}

function winged(g, cx, cy, s) {
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  // wings: long horizontal wings with covert rows + primaries, clipped so feathers never leak
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    const wing = new Path2D();
    wing.moveTo(46, -22);
    wing.bezierCurveTo(130, -40, 230, -40, 306, -26);
    wing.quadraticCurveTo(312, -16, 300, -8);
    wing.bezierCurveTo(250, 6, 170, 22, 46, 34);
    wing.closePath();
    g.save();
    g.clip(wing);
    const rows = [[GOLD, -44, -20], [RED, -20, -8], [MALA, -8, 4], [LAPIS, 4, 40]];
    for (const [col, y0, y1] of rows) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(30, y0 + 6); g.lineTo(320, y0 - 8); g.lineTo(320, y1 - 8); g.lineTo(30, y1 + 10); g.closePath();
      g.fill();
    }
    g.strokeStyle = INK;
    g.lineWidth = 2;
    // scalloped covert row separators
    for (const [yy, step] of [[-14, 14], [-2, 12]]) {
      g.beginPath();
      for (let x = 50; x < 310; x += step) { const y = yy - (x - 50) * 0.04; g.moveTo(x, y); g.arc(x + step / 2, y, step / 2, PI, 0, true); }
      g.stroke();
    }
    // primary feathers
    for (let x = 56; x < 306; x += 10) { g.beginPath(); g.moveTo(x, 4 - (x - 50) * 0.04); g.lineTo(x + 6, 40); g.stroke(); }
    g.restore();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke(wing);
    // uraeus cobra
    g.fillStyle = GOLD;
    g.beginPath(); g.moveTo(40, 30); g.quadraticCurveTo(58, 22, 56, 0); g.quadraticCurveTo(66, -6, 64, 8); g.quadraticCurveTo(70, 34, 44, 48); g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
    g.restore();
  }
  // sun disk
  const sg = g.createRadialGradient(-10, -12, 4, 0, 0, 44);
  sg.addColorStop(0, '#f05a36');
  sg.addColorStop(1, '#b52a18');
  g.fillStyle = sg;
  g.beginPath(); g.arc(0, 0, 42, 0, TAU); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 6; g.stroke();
  g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 45, 0, TAU); g.stroke();
  g.restore();
}

function pyramid(g, cx, baseY, w, h, tone) {
  const p = new Path2D();
  p.moveTo(cx - w / 2, baseY); p.lineTo(cx, baseY - h); p.lineTo(cx + w / 2, baseY); p.closePath();
  g.fillStyle = tone[0];
  g.fill(p);
  // shaded right face
  g.fillStyle = tone[1];
  g.beginPath(); g.moveTo(cx, baseY - h); g.lineTo(cx + w / 2, baseY); g.lineTo(cx + w * 0.12, baseY); g.closePath(); g.fill();
  // course lines
  g.save(); g.clip(p);
  g.strokeStyle = 'rgba(90, 60, 20, 0.35)'; g.lineWidth = 1.5;
  for (let y = baseY - 14; y > baseY - h; y -= 14) { g.beginPath(); g.moveTo(cx - w, y); g.lineTo(cx + w, y); g.stroke(); }
  g.restore();
  // gold capstone (pyramidion)
  const ch = h * 0.12;
  g.fillStyle = GOLD;
  g.beginPath(); g.moveTo(cx - (w / 2) * (ch / h), baseY - h + ch); g.lineTo(cx, baseY - h); g.lineTo(cx + (w / 2) * (ch / h), baseY - h + ch); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineWidth = 3; g.stroke(p);
}

function palm(g, x, baseY, h, s = 1) {
  g.save();
  g.translate(x, baseY);
  g.scale(s, s);
  // trunk with diamond bark marks
  g.fillStyle = '#8a5a2a';
  g.beginPath(); g.moveTo(-8, 0); g.quadraticCurveTo(-4, -h * 0.5, 0, -h); g.lineTo(8, -h); g.quadraticCurveTo(6, -h * 0.5, 8, 0); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
  g.lineWidth = 2;
  for (let y = -10; y > -h; y -= 12) { g.beginPath(); g.moveTo(-6, y); g.lineTo(2, y - 6); g.lineTo(8, y); g.stroke(); }
  // fronds
  const fr = [[-1.0, 70], [-0.6, 80], [-0.2, 66], [0.2, 66], [0.6, 80], [1.0, 70]];
  for (const [a, L] of fr) {
    const ex = Math.sin(a) * L + 4;
    const ey = -h - Math.cos(a) * L * 0.5 + Math.abs(a) * 40;
    g.fillStyle = MALA;
    g.beginPath(); g.moveTo(4, -h); g.quadraticCurveTo((4 + ex) / 2, -h - 30 + Math.abs(a) * 10, ex, ey); g.quadraticCurveTo((4 + ex) / 2 + 4, -h - 10, 4, -h + 6); g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  }
  // dates
  g.fillStyle = RED;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-6 + i * 5, -h + 10 + (i % 2) * 5, 3.5, 0, TAU); g.fill(); }
  g.restore();
}

function lotus(g, x, y, s, open = true) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = MALA; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 40); g.stroke();
  g.fillStyle = open ? '#4a7ac8' : '#f2ecd8';
  g.beginPath();
  g.moveTo(0, 0); g.quadraticCurveTo(-14, -6, -12, -22); g.quadraticCurveTo(-4, -12, 0, -26); g.quadraticCurveTo(4, -12, 12, -22); g.quadraticCurveTo(14, -6, 0, 0); g.fill();
  g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  g.restore();
}

function papyrusPlant(g, x, y, h, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = MALA; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h); g.stroke();
  g.fillStyle = MALA;
  g.beginPath(); g.moveTo(0, -h + 4); g.lineTo(-18, -h - 26); g.quadraticCurveTo(0, -h - 36, 18, -h - 26); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  g.strokeStyle = GOLD; g.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, -h + 2); g.lineTo(i * 7, -h - 28); g.stroke(); }
  g.restore();
}

// ---------------------------------------------------------------------------
// Static background
// ---------------------------------------------------------------------------
const SUN = { x: 540, y: 590 };
const BAND_Y = 474;

const bg = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  // plaster wall
  g.fillStyle = PLASTER;
  g.fillRect(0, 0, W, H);
  // star ceiling
  const cg = g.createLinearGradient(0, 0, 0, BAND_Y);
  cg.addColorStop(0, '#13275e');
  cg.addColorStop(1, LAPIS);
  g.fillStyle = cg;
  g.fillRect(0, 0, W, BAND_Y);
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 14; col++) {
      const x = 30 + col * 80 + (row % 2) * 40;
      const y = 40 + row * 50;
      if (y > BAND_Y - 20) continue;
      if (x > 380 && x < 720 && y > 380) continue; // keep badge area calm
      star5(g, x, y, 11, '#f0c654');
    }
  }
  blockBand(g, 0, W, BAND_Y, 22, 0);
  g.fillStyle = INK; g.fillRect(0, BAND_Y + 22, W, 4);

  // warm sunlight radiance behind the winged disk + Aten rays (baked, subtle)
  const sr = g.createRadialGradient(SUN.x, SUN.y, 30, SUN.x, SUN.y, 640);
  sr.addColorStop(0, 'rgba(255, 236, 170, 0.75)');
  sr.addColorStop(0.5, 'rgba(255, 220, 140, 0.25)');
  sr.addColorStop(1, 'rgba(255, 220, 140, 0)');
  g.fillStyle = sr;
  g.fillRect(0, BAND_Y + 26, W, 900);
  g.save();
  g.beginPath(); g.rect(0, BAND_Y + 26, W, 800); g.clip();
  for (let i = 0; i < 17; i++) {
    const a = PI * 0.12 + (i / 16) * PI * 0.76;
    g.strokeStyle = 'rgba(214, 150, 40, 0.22)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(SUN.x + Math.cos(a) * 60, SUN.y + Math.sin(a) * 60);
    g.lineTo(SUN.x + Math.cos(a) * 520, SUN.y + Math.sin(a) * 520);
    g.stroke();
  }
  g.restore();
  winged(g, SUN.x, SUN.y, 1.0);

  // register line under the sky register
  const REG = 700;
  blockBand(g, 0, W, REG, 14, 3);

  // hieroglyph columns on both sides (between registers)
  const colsX = [[170, 214], [214, 258], [828, 872], [872, 916]];
  const rnd = mulberry32(1103);
  for (const [x0, x1] of colsX) {
    g.strokeStyle = LAPIS; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x0, REG + 24); g.lineTo(x0, 1180); g.moveTo(x1, REG + 24); g.lineTo(x1, 1180); g.stroke();
    for (let y = REG + 54; y < 1160; y += 46) {
      const tp = GLYPHS[Math.floor(rnd() * GLYPHS.length)];
      glyph(g, tp, (x0 + x1) / 2, y, 30, GCOL[Math.floor(rnd() * GCOL.length)]);
    }
  }
  // top-register glyph rows flanking the sun disk (below wings)
  const row1 = ['ankh', 'star', 'gift', 'hat', 'sun', 'reed', 'water', 'owl'];
  for (let i = 0; i < 8; i++) {
    const x = 130 + i * 34;
    glyph(g, row1[i], x, 668, 24, GCOL[i % GCOL.length]);
    glyph(g, row1[7 - i], W - 130 - i * 34, 668, 24, GCOL[(i + 2) % GCOL.length]);
  }

  // Landscape register: desert haze, pyramids, palms, Nile band
  const hz = g.createLinearGradient(0, REG + 14, 0, 1230);
  hz.addColorStop(0, 'rgba(255, 236, 190, 0)');
  hz.addColorStop(1, 'rgba(236, 196, 120, 0.55)');
  g.fillStyle = hz;
  g.fillRect(0, REG + 14, W, 1230 - REG);
  // far pyramids (faded) then near
  pyramid(g, 420, 1150, 240, 150, ['#ead09a', '#d4b276']);
  pyramid(g, 980, 1150, 300, 190, ['#ead09a', '#d4b276']);
  g.fillStyle = 'rgba(240, 220, 180, 0.45)';
  g.fillRect(0, 900, W, 260);
  pyramid(g, 262, 1160, 300, 250, ['#e6bf72', '#c0904a']);
  pyramid(g, 800, 1160, 380, 300, ['#e6bf72', '#c0904a']);
  // ground line of the register (sand)
  g.fillStyle = '#d9b06a';
  g.fillRect(0, 1150, W, 30);
  g.strokeStyle = INK; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 1150); g.lineTo(W, 1150); g.stroke();
  palm(g, 150, 1152, 170, 1);
  palm(g, 560, 1152, 130, 0.85);
  palm(g, 930, 1152, 190, 1.05);
  palm(g, 1030, 1152, 140, 0.8);
  // Nile band with zigzag water, lotus & fish
  const NY = 1180;
  g.fillStyle = '#3d6cc0';
  g.fillRect(0, NY, W, 90);
  g.strokeStyle = '#1b3a86'; g.lineWidth = 3;
  for (let r = 0; r < 4; r++) {
    g.beginPath();
    for (let x = -10; x <= W + 10; x += 16) g.lineTo(x, NY + 14 + r * 20 + ((x / 16) % 2 ? 6 : -2));
    g.stroke();
  }
  for (let i = 0; i < 8; i++) lotus(g, 60 + i * 140, NY + 6, 0.9, i % 2 === 0);
  for (const [fx, fy, d] of [[300, NY + 50, 1], [700, NY + 40, -1], [520, NY + 66, 1]]) {
    g.save(); g.translate(fx, fy); g.scale(d, 1);
    g.fillStyle = '#c0a060'; g.beginPath(); g.ellipse(0, 0, 20, 9, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-18, 0); g.lineTo(-30, -8); g.lineTo(-30, 8); g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 20, 9, 0, 0, TAU); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(10, -2, 2, 0, TAU); g.fill();
    g.restore();
  }
  for (const x of [40, 110, 990, 1050]) papyrusPlant(g, x, NY + 40, 70, 0.9);

  // Roof: limestone mastaba platform with painted register band at the lip
  g.save();
  const roof = new Path2D();
  roof.moveTo(-20, roofYAt(-20) - 6); roof.lineTo(W + 20, roofYAt(W + 20) - 6); roof.lineTo(W + 20, H + 50); roof.lineTo(-20, H + 50); roof.closePath();
  g.clip(roof);
  const rg = g.createLinearGradient(0, 1220, 0, 1900);
  rg.addColorStop(0, '#e9cf94');
  rg.addColorStop(1, '#b48a52');
  g.fillStyle = rg;
  g.fillRect(-20, 1100, W + 40, 900);
  // top walking surface band (lighter, sunlit)
  g.fillStyle = '#f4e0aa';
  g.beginPath();
  g.moveTo(-20, roofYAt(-20) - 6); g.lineTo(W + 20, roofYAt(W + 20) - 6); g.lineTo(W + 20, roofYAt(W + 20) + 34); g.lineTo(-20, roofYAt(-20) + 34); g.closePath(); g.fill();
  // painted band (block band following the slope)
  g.save();
  const bandT = 36;
  g.translate(0, roofYAt(0) + bandT);
  g.transform(1, (STAGE.roofRightY - STAGE.roofLeftY) / W, 0, 1, 0, 0);
  blockBand(g, -40, W + 40, 0, 20, 1);
  g.fillStyle = INK; g.fillRect(-40, 20, W + 80, 3);
  // lotus frieze under it
  for (let x = -20; x < W + 40; x += 44) {
    const flower = Math.round(x / 44) % 2 === 0;
    g.fillStyle = flower ? LAPIS : '#f2ecd8';
    g.beginPath();
    if (flower) { g.moveTo(x, 58); g.lineTo(x - 14, 30); g.lineTo(x - 6, 36); g.lineTo(x, 26); g.lineTo(x + 6, 36); g.lineTo(x + 14, 30); }
    else { g.moveTo(x, 58); g.quadraticCurveTo(x - 9, 42, x, 30); g.quadraticCurveTo(x + 9, 42, x, 58); }
    g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.fillStyle = MALA;
    g.beginPath(); g.moveTo(x, 58); g.lineTo(x - 6, 46); g.lineTo(x + 6, 46); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
  // block courses
  g.strokeStyle = 'rgba(110, 76, 30, 0.55)';
  g.lineWidth = 2.5;
  for (let r = 0; r < 12; r++) {
    const y0 = roofYAt(0) + 110 + r * 64;
    const slope = (STAGE.roofRightY - STAGE.roofLeftY) / W;
    g.beginPath(); g.moveTo(-20, y0 - 20 * slope); g.lineTo(W + 20, y0 + (W + 20) * slope); g.stroke();
    for (let x = (r % 2) * 70; x < W + 40; x += 140) {
      const y = y0 + x * slope;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke();
    }
  }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 3.5;
  g.beginPath(); g.moveTo(-20, roofYAt(-20) - 6); g.lineTo(W + 20, roofYAt(W + 20) - 6); g.stroke();

  // papyrus texture multiplied over everything (plaster/papyrus feel)
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.55;
  g.drawImage(papyrusBig(), 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return c;
});

// ---------------------------------------------------------------------------
// Chimney: limestone pylon with cavetto cornice + cartouche
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 820);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  const x1 = x0 + CHIM.bodyW;
  const lg = g.createLinearGradient(x0, 0, x1, 0);
  lg.addColorStop(0, '#f2dcaa');
  lg.addColorStop(0.7, '#e2c68e');
  lg.addColorStop(1, '#bf9a60');
  g.fillStyle = lg;
  g.fillRect(x0, 0, CHIM.bodyW, 820);
  // block lines
  g.strokeStyle = 'rgba(120, 84, 36, 0.4)'; g.lineWidth = 2;
  for (let y = 60; y < 820; y += 56) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  // torus rolls on the vertical edges (banded)
  for (const ex of [x0 + 9, x1 - 9]) {
    g.fillStyle = GOLD; g.fillRect(ex - 9, 0, 18, 820);
    g.strokeStyle = INK; g.lineWidth = 2;
    for (let y = 0; y < 820; y += 16) { g.beginPath(); g.moveTo(ex - 9, y); g.lineTo(ex + 9, y + 8); g.stroke(); }
    g.lineWidth = 2.5; g.strokeRect(ex - 9, -2, 18, 824);
  }
  // small winged disk at top
  g.save(); winged(g, ox, 34, 0.26); g.restore();
  // cartouche
  const cy0 = 70;
  const cy1 = 330;
  g.fillStyle = '#f6e6bc';
  g.beginPath(); g.roundRect(ox - 46, cy0, 92, cy1 - cy0, 46); g.fill();
  g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
  g.strokeStyle = GOLD; g.lineWidth = 2.5; g.beginPath(); g.roundRect(ox - 39, cy0 + 7, 78, cy1 - cy0 - 14, 39); g.stroke();
  g.fillStyle = INK; g.fillRect(ox - 50, cy1 + 4, 100, 7);
  const name = [['hat', RED], ['star', GOLD], ['gift', LAPIS], ['water', LAPIS], ['owl', INK]];
  name.forEach(([tp, col], i) => glyph(g, tp, ox, cy0 + 34 + i * 48, 30, col));
  // glyph columns beside
  const rnd = mulberry32(1117);
  for (const gx of [x0 + 40, x1 - 40]) {
    for (let y = 70; y < 760; y += 44) glyph(g, GLYPHS[Math.floor(rnd() * GLYPHS.length)], gx, y, 24, GCOL[Math.floor(rnd() * GCOL.length)]);
  }
  // offering figure: lotus bouquet low
  lotus(g, ox - 12, 420, 1.4, true); lotus(g, ox + 12, 424, 1.2, false);
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, 0, 0, 820);
  sh.addColorStop(0, 'rgba(60, 30, 10, 0.25)');
  sh.addColorStop(0.15, 'rgba(60, 30, 10, 0)');
  sh.addColorStop(1, 'rgba(60, 30, 10, 0.35)');
  g.fillStyle = sh;
  g.fillRect(0, 0, 340, 820);
  g.globalCompositeOperation = 'source-over';
  multiplyAtop(g, g.createPattern(papyrusBig(), 'repeat'), 0.5);
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#f6e2b0');
  tg.addColorStop(1, '#cfac70');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  ctx.fillStyle = '#1a0e06';
  ctx.fill(P.opening);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? 1 - imp : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 10, 4, CHIM.cx, CHIM.cy + 10, CHIM.ox * 1.2);
  og.addColorStop(0, `rgba(255, 226, 130, ${Math.min(1, 0.8 + boost * 0.3)})`);
  og.addColorStop(1, 'rgba(200, 120, 30, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.stroke(P.opening);
  ctx.stroke(P.topFace);
  radialGlow(ctx, CHIM.cx, CHIM.cy - 6, 220, '255,210,110', 0.3 + boost * 0.6, 'lighter');
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 1);
  ctx.fillStyle = '#ecd29c';
  ctx.fill(P.nearRing, 'evenodd');
  // cavetto cornice: vertical palm-leaf stripes, darker at the overhang
  ctx.save();
  ctx.clip(P.frontFace);
  const cols = [LAPIS, GOLD, RED, GOLD, MALA, GOLD];
  let i = 0;
  for (let x = CHIM.cx - CHIM.rx; x < CHIM.cx + CHIM.rx; x += 13, i++) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(x, CHIM.cy - 30, 13, 80);
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  for (let x = CHIM.cx - CHIM.rx; x < CHIM.cx + CHIM.rx; x += 13) { ctx.beginPath(); ctx.moveTo(x, CHIM.cy - 30); ctx.lineTo(x, CHIM.faceBottom); ctx.stroke(); }
  const cs = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  cs.addColorStop(0, 'rgba(255, 240, 200, 0.25)');
  cs.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  cs.addColorStop(0.78, 'rgba(30, 14, 4, 0.35)');
  cs.addColorStop(0.8, 'rgba(0,0,0,0)');
  ctx.fillStyle = cs;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy - 20, CHIM.rx * 2, 80);
  // torus molding at the bottom
  const ty = CHIM.faceBottom - 11;
  ctx.fillStyle = GOLD;
  ctx.fillRect(CHIM.cx - CHIM.rx, ty, CHIM.rx * 2, 11);
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  for (let x = CHIM.cx - CHIM.rx; x < CHIM.cx + CHIM.rx; x += 12) { ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + 6, ty + 11); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(CHIM.cx - CHIM.rx, ty); ctx.lineTo(CHIM.cx + CHIM.rx, ty); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
  ctx.stroke(P.frontFace);
  ctx.beginPath(); ctx.moveTo(CHIM.bodyX0, CHIM.faceBottom); ctx.lineTo(CHIM.bodyX0, H + 50); ctx.moveTo(CHIM.bodyX0 + CHIM.bodyW, CHIM.faceBottom); ctx.lineTo(CHIM.bodyX0 + CHIM.bodyW, H + 50); ctx.stroke();
  const sg0 = ctx.createLinearGradient(0, CHIM.faceBottom, 0, CHIM.faceBottom + 18);
  sg0.addColorStop(0, 'rgba(60, 30, 8, 0.45)');
  sg0.addColorStop(1, 'rgba(60, 30, 8, 0)');
  ctx.fillStyle = sg0;
  ctx.fillRect(CHIM.bodyX0, CHIM.faceBottom, CHIM.bodyW, 18);
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------
function usekh(ctx, S) {
  const m = S.torsoM;
  ctx.save();
  ctx.clip(S.parts.torso.path);
  ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  const cx = 6;
  const cy = -176;
  const bands = [GOLD, LAPIS, GOLD, RED, MALA, GOLD, LAPIS];
  let r = 30;
  for (const col of bands) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(cx, cy, r + 4.5, 0.02 * PI, 0.98 * PI); ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0.02 * PI, 0.98 * PI); ctx.stroke();
    r += 9;
  }
  // teardrop bead fringe
  for (let i = 0; i <= 18; i++) {
    const a = 0.05 * PI + (i / 18) * 0.9 * PI;
    const bx = cx + Math.cos(a) * (r + 8);
    const by = cy + Math.sin(a) * (r + 8);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a - PI / 2);
    ctx.fillStyle = i % 2 ? LAPIS : GOLD;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(7, 4, 0, 9); ctx.quadraticCurveTo(-7, 4, 0, -8); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function stripes(ctx, part, ang, gap, color, w) {
  ctx.save();
  ctx.clip(part.path);
  ctx.translate(part.c.x, part.c.y);
  ctx.rotate(ang);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  const R = part.r * 1.6;
  ctx.beginPath();
  for (let y = -R; y < R; y += gap) { ctx.moveTo(-R, y); ctx.lineTo(R, y); }
  ctx.stroke();
  ctx.restore();
}

const SANTA_MAT = {
  mode: 'flat',
  light: LIGHT,
  line: INK,
  lineW: 4,
  slots: {
    coat: { fill: RED },
    sleeve: { fill: RED },
    sleeveBack: { fill: '#8a2416' },
    hat: { fill: RED },
    pants: { fill: '#962818' },
    pantsBack: { fill: '#701c10' },
    fur: { fill: '#f7f0dc' },
    furBack: { fill: '#dccfae' },
    beard: { fill: '#fbf5e4' },
    skin: { fill: '#c46c3c' },
    cheek: { fill: 'rgba(150, 40, 20, 0.3)', line: null },
    nose: { fill: '#a84a2c', lineW: 3 },
    mouth: { fill: '#4a160c', line: null },
    eye: { fill: INK },
    boot: { fill: '#2a1e14' },
    bootTop: { fill: GOLD },
    sole: { fill: '#120c06' },
    mitten: { fill: MALA },
    mittenBack: { fill: '#22684f' },
    belt: { fill: LAPIS },
    buckle: { fill: GOLD, lineW: 3 },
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
        const o = e.open;
        const al = new Path2D();
        al.moveTo(-10, 1); al.quadraticCurveTo(0, -10 * o, 11, 0); al.quadraticCurveTo(1, 8 * o, -10, 1);
        ctx.fillStyle = '#fbf6ea';
        ctx.fill(al);
        ctx.save(); ctx.clip(al);
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(2.5, -0.5, 5.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(4, -2.6, 1.6, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.4;
        ctx.stroke(al);
        // kohl cosmetic line sweeping back toward the ear
        ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(-9, 0.5); ctx.quadraticCurveTo(-18, 0, -25, 3); ctx.stroke();
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-6, 4.5 * o); ctx.quadraticCurveTo(-14, 7, -22, 6); ctx.stroke();
      } else {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        if (e.happy > 0.5) { ctx.moveTo(-10, 3); ctx.quadraticCurveTo(0, -8, 10, 3); } else { ctx.moveTo(-10, 1); ctx.quadraticCurveTo(0, 5, 10, 0); }
        ctx.moveTo(-9, 1); ctx.quadraticCurveTo(-18, 0, -25, 3);
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    if (name === 'torso') usekh(ctx, S);
    else if (name === 'hat') stripes(ctx, part, (S.headM ? Math.atan2(S.headM.b, S.headM.a) : 0) + 0.9, 22, 'rgba(226, 181, 72, 0.75)', 3);
    else if (name === 'beard') {
      ctx.save(); ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(150, 120, 80, 0.75)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.restore();
    } else if (name === 'buckle') {
      // scarab inlay
      ctx.save();
      ctx.fillStyle = LAPIS;
      ctx.beginPath(); ctx.ellipse(part.c.x, part.c.y, 7, 10, Math.atan2(S.torsoM.b, S.torsoM.a), 0, TAU); ctx.fill();
      ctx.restore();
    }
  },
};

const GIFT_MAT = {
  mode: 'flat', light: LIGHT, line: INK, lineW: 3,
  slots: {
    box: { fill: '#3a2416' },
    boxTop: { fill: '#5a3a22' },
    boxSide: { fill: '#24160c' },
    ribbon: { fill: GOLD },
    bow: { fill: GOLD },
  },
  paintPart(ctx, name, part) {
    if (name !== 'front') return false;
    paintPath(ctx, part.path, GIFT_MAT.slots.box, GIFT_MAT, part);
    ctx.save();
    ctx.clip(part.path);
    ctx.translate(part.c.x, part.c.y);
    const sc = part.r / 34;
    ctx.scale(sc, sc);
    // faience inlay squares + ivory dots
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
      ctx.fillStyle = (r + k) % 2 ? '#3aa0c8' : '#f2e8cc';
      ctx.fillRect(-30 + k * 15, -20 + r * 30, 9, 9);
    }
    ctx.restore();
    return true;
  },
};

const SACK_MAT = {
  mode: 'flat', light: LIGHT, line: INK, lineW: 4,
  fold: { color: 'rgba(130, 100, 60, 0.55)', width: 3 },
  slots: {
    body: { fill: '#f1e6c8' },
    frill: { fill: '#e6d8b4' },
    tie: { fill: GOLD },
    patch: { fill: MALA },
  },
};

function drawSack(ctx) {
  const sy = roofYAt(STAGE.sack.x) + 12;
  contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 104, 16, '90,50,10', 0.4);
  const sack = buildSack(STAGE.sack.x, sy, 1);
  paintSack(ctx, sack, SACK_MAT);
  ctx.save();
  ctx.clip(sack.body.path);
  for (const [y, col, h] of [[-118, LAPIS, 10], [-104, RED, 5], [-40, LAPIS, 10], [-27, RED, 5]]) {
    ctx.fillStyle = col;
    ctx.fillRect(STAGE.sack.x - 120, sy + y, 240, h);
  }
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(sack.body.path);
  // eye of Horus on the patch
  glyph(ctx, 'eye', sack.patch.c.x, sack.patch.c.y, 26, GOLD);
}

// ---------------------------------------------------------------------------
// Animated bits
// ---------------------------------------------------------------------------
function drawBirds(ctx, t) {
  for (let i = 0; i < 4; i++) {
    const sp = 34 + i * 6;
    const x = ((1150 - ((t * sp + i * 260) % 1300)) + 1300) % 1300 - 100;
    const y = 760 + i * 26 + Math.sin(t * 1.5 + i) * 6;
    const flap = Math.sin(t * 7 + i * 1.3);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1.45, 1.45);
    ctx.fillStyle = i % 2 ? '#f2ecd8' : LAPIS;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 7, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(28, -8); ctx.lineTo(24, 0); ctx.closePath(); ctx.fillStyle = OCH; ctx.fill(); ctx.stroke();
    ctx.fillStyle = i % 2 ? MALA : '#f2ecd8';
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(-10, -22 * flap, -24, -26 * flap); ctx.lineTo(4, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawDust(ctx, t, layer) {
  drift(ctx, t, { seed: 1131 + layer, count: layer ? 10 : 30, x0: 100, x1: 1000, y0: 300, y1: 1800, vy: 10 + layer * 18, vx: -6, sway: 26, size: layer ? [4, 8] : [1.4, 3] }, (c, x, y, s, i) => {
    const tw = 0.5 + 0.5 * Math.sin(t * 3 + i);
    if (layer) radialGlow(c, x, y, s * 3, '255,220,140', 0.35 * tw, 'lighter');
    c.fillStyle = `rgba(255, 236, 170, ${0.5 * tw + 0.2})`;
    c.beginPath(); c.arc(x, y, s * (layer ? 0.5 : 1), 0, TAU); c.fill();
  });
}

function drawForegroundPapyrus(ctx, t) {
  ctx.save();
  ctx.filter = 'blur(4px)';
  for (let i = 0; i < 6; i++) {
    const x = 90 + i * 34;
    const sw = Math.sin(t * 1.2 + i) * 6;
    const h = 260 + (i % 3) * 60;
    ctx.strokeStyle = '#1e5a44';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(x, 1800); ctx.quadraticCurveTo(x + sw, 1800 - h * 0.5, x + sw * 2 + (i - 3) * 10, 1800 - h); ctx.stroke();
    ctx.fillStyle = '#2a7a5a';
    const tx = x + sw * 2 + (i - 3) * 10;
    const ty = 1800 - h;
    ctx.beginPath(); ctx.moveTo(tx, ty + 6); ctx.lineTo(tx - 34, ty - 44); ctx.quadraticCurveTo(tx, ty - 62, tx + 34, ty - 44); ctx.closePath(); ctx.fill();
  }
  ctx.filter = 'none';
  ctx.restore();
}

function ankhAt(c, x, y, s, a, rot) {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.globalAlpha *= a;
  c.strokeStyle = '#3a2408'; c.lineWidth = s * 0.34 + 2;
  c.lineCap = 'round';
  const d = () => { c.beginPath(); c.ellipse(0, -s * 0.35, s * 0.24, s * 0.32, 0, 0, TAU); c.moveTo(0, 0); c.lineTo(0, s * 0.75); c.moveTo(-s * 0.42, 0.05 * s); c.lineTo(s * 0.42, 0.05 * s); };
  d(); c.stroke();
  c.strokeStyle = '#ffd860'; c.lineWidth = s * 0.2;
  d(); c.stroke();
  c.restore();
}

function drawImpact(ctx, pose) {
  // Aten rays fanning up out of the pylon mouth, each ending in an ankh
  const k = impactK(pose, 0.6);
  if (k >= 0) {
    const a = Math.pow(1 - k, 1.3) * clamp(k * 14);
    const len = 120 + 360 * Math.sqrt(k);
    for (let i = 0; i < 11; i++) {
      const ang = -PI * 0.86 + (i / 10) * PI * 0.72;
      const x0 = CH.cx + Math.cos(ang) * 40;
      const y0 = CH.topY + 10 + Math.sin(ang) * 14;
      const x1 = CH.cx + Math.cos(ang) * len;
      const y1 = CH.topY + 10 + Math.sin(ang) * len;
      const gr = ctx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `rgba(255, 220, 110, ${a})`);
      gr.addColorStop(1, `rgba(255, 200, 80, ${a * 0.4})`);
      ctx.strokeStyle = gr;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (i % 2 === 0) ankhAt(ctx, x1, y1, 22, a, ang + PI / 2);
      else { ctx.fillStyle = `rgba(255, 230, 140, ${a})`; ctx.beginPath(); ctx.arc(x1, y1, 7, 0, TAU); ctx.fill(); }
    }
  }
  impactBeam(ctx, pose, '255,214,110', { width: 180, height: 520, alpha: 0.6 });
  shockRing(ctx, pose, 'rgba(31, 63, 143, 0.95)', { rx: 280, ry: 60, width: 10 });
  shockRing(ctx, pose, 'rgba(226, 181, 72, 0.95)', { rx: 210, ry: 46, width: 6, delay: 0.07 });
  burst(ctx, pose, 1141, 14, (c, x, y, s, a, i, rnd, kk) => ankhAt(c, x, y, s * 1.3, a, (rnd() - 0.5) * 1.2 + kk * 2), { speed: [200, 480], spread: 1.0, gravity: 380, size: [12, 22] });
  burst(ctx, pose, 1143, 22, (c, x, y, s, a) => {
    c.fillStyle = `rgba(255, 236, 160, ${a})`;
    c.beginPath(); c.arc(x, y, s * 0.25, 0, TAU); c.fill();
  }, { speed: [150, 420], spread: 1.3, gravity: 300, size: [8, 14] });
}

// ---------------------------------------------------------------------------
// Overlay: frieze bands, plaster texture, vignette
// ---------------------------------------------------------------------------
const frame = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  // top kheker frieze (above badge, screen y 0..70)
  g.fillStyle = '#1a1208';
  g.fillRect(0, 0, W, 74);
  const cols = [MALA, RED, LAPIS];
  for (let x = 0, i = 0; x < W; x += 30, i++) {
    g.fillStyle = cols[i % 3];
    g.beginPath();
    g.moveTo(x + 4, 66); g.lineTo(x + 4, 22); g.quadraticCurveTo(x + 15, 6, x + 26, 22); g.lineTo(x + 26, 66); g.closePath(); g.fill();
    g.fillStyle = GOLD;
    g.beginPath(); g.arc(x + 15, 30, 4.5, 0, TAU); g.fill();
    g.fillRect(x + 8, 46, 14, 4);
  }
  g.fillStyle = GOLD; g.fillRect(0, 66, W, 6);
  g.fillStyle = INK; g.fillRect(0, 72, W, 3);
  // bottom band (under captions anyway)
  blockBand(g, 0, W, H - 46, 26, 2);
  g.fillStyle = '#1a1208'; g.fillRect(0, H - 20, W, 20);
  // slim side borders
  for (const x of [0, W - 14]) {
    g.fillStyle = '#1a1208'; g.fillRect(x, 74, 14, H - 120);
    for (let y = 80, i = 0; y < H - 50; y += 26, i++) { g.fillStyle = [LAPIS, GOLD, RED, GOLD][i % 4]; g.fillRect(x + 3, y, 8, 20); }
  }
  // vignette (warm)
  const v = g.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.5, H * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(60, 30, 6, 0.45)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  return c;
});

export const EGYPT = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bg(), 0, 0);
    // shimmering sun glow
    radialGlow(ctx, SUN.x, SUN.y, 260, '255,230,150', 0.28 + 0.06 * Math.sin(t * 2.2), 'lighter');
    drawBirds(ctx, t);
    drawDust(ctx, t, 0);
    drawChimneyBack(ctx, t, pose);
    drawSack(ctx);
    santaGroundShadows(ctx, pose, roofYAt, '110,60,10', 0.38);

    const S = paintSanta(ctx, pose, SANTA_MAT, { held: () => paintGift(ctx, pose.gift, GIFT_MAT) });
    const mask = silMask(ctx, S);
    // papyrus texture through the paint + sunlit top rim + warm glow from the pylon mouth
    maskTexture(ctx, mask, pats(ctx).papyrus, 'multiply', 0.45, [200, 650, 760, 720]);
    maskRim(ctx, mask, LIGHT, 5, 'rgba(255, 236, 170, 1)', 0.45, 'screen');
    const imp = impactK(pose, 0.55);
    maskWash(ctx, mask, CH.cx - 20, CH.topY - 10, 320, '255,210,110', 0.3 + (imp >= 0 ? (1 - imp) * 0.6 : 0), 'soft-light');

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);
    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawDust(ctx, t, 1);
    drawForegroundPapyrus(ctx, t);
  },
  overlay(ctx, pose) {
    ctx.drawImage(frame(), 0, 0);
    impactFlash(ctx, pose, '255,226,150', 0.14, 0.12);
    ctx.globalAlpha = 0.4;
    ctx.drawImage(getTextures().filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
};

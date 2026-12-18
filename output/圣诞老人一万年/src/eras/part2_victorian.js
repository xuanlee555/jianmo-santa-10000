// ERA 4: AD 1880 — Victorian wood/steel engraving, hand-tinted, on cream rag paper.
// World-space scene (camera applied by app.js) + screen-space bookplate overlay.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32, drawSparkle } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { impactK } from '../fx.js';
import { makeCanvas, hatchPath, clipCrescent, ellipsePath, starPath, santaMask, rimLightMask, lightWashMask } from './part2_common.js';

const INK = '#1c1611';
const PAPER = '#f1e8d4';
const PAPER_HI = '#faf5e8';
const L = { x: 0.62, y: -0.78 };
const ch = STAGE.chimney;
const SLOPE = Math.atan2(STAGE.roofRightY - STAGE.roofLeftY, W);
const MOON = { x: 792, y: 566, r: 70 };

let curPose = null;

// ---------------------------------------------------------------------------
// Engraving primitives
// ---------------------------------------------------------------------------
function hatch(ctx, path, c, r, { ang = 0.9, sp = 5, lw = 1.2, a = 0.8, shift = 0, light = false, clip = null, color = INK } = {}) {
  ctx.save();
  if (clip) ctx.clip(clip);
  if (shift) {
    const s = light ? -shift : shift;
    clipCrescent(ctx, path, c, r, L.x * s, L.y * s);
  } else ctx.clip(path);
  ctx.strokeStyle = color;
  ctx.globalAlpha *= a;
  ctx.lineWidth = lw;
  ctx.lineCap = 'butt';
  ctx.stroke(hatchPath(c.x, c.y, r * 1.7 + 30, ang, sp));
  ctx.restore();
}

function stipple(ctx, path, c, r, shift, n, seed, size = 1.25, a = 0.85, clip = null) {
  ctx.save();
  if (clip) ctx.clip(clip);
  clipCrescent(ctx, path, c, r, L.x * shift, L.y * shift);
  ctx.fillStyle = INK;
  ctx.globalAlpha *= a;
  const rnd = mulberry32(seed);
  const p = new Path2D();
  for (let i = 0; i < n; i++) {
    const an = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * r * 1.25;
    const x = c.x + Math.cos(an) * d;
    const y = c.y + Math.sin(an) * d;
    const s = size * (0.6 + rnd() * 0.7);
    p.moveTo(x + s, y);
    p.arc(x, y, s, 0, Math.PI * 2);
  }
  ctx.fill(p);
  ctx.restore();
}

function inkShadow(ctx, x, y, rx, ry, a = 1) {
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.save();
  ctx.clip(ellipsePath(x, y, rx, ry, SLOPE));
  ctx.globalAlpha *= 0.6;
  ctx.stroke(hatchPath(x, y, rx + 6, SLOPE, 4));
  ctx.restore();
  ctx.save();
  ctx.clip(ellipsePath(x, y, rx * 0.66, ry * 0.62, SLOPE));
  ctx.globalAlpha *= 0.7;
  ctx.stroke(hatchPath(x, y, rx + 6, SLOPE + 0.75, 4));
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Santa material (hand-tinted wash + ink outline + clipped cross-hatching)
// ---------------------------------------------------------------------------
const RED = { fill: '#b8262c', wash: ['#d24a3e', '#8a1820'] };
const RED_BACK = { fill: '#8e1a21', wash: ['#a3282b', '#64111a'] };

const STRANDS_BEARD = new Path2D();
[
  [-34, 4, -38, 44, -26, 82], [-20, 26, -22, 62, -8, 100], [-4, 38, -4, 74, 8, 108],
  [14, 44, 14, 78, 24, 106], [30, 46, 36, 72, 40, 94], [48, 40, 56, 60, 54, 80], [60, 32, 66, 46, 62, 60],
  [-42, 30, -46, 56, -36, 74], [0, 60, 2, 84, -6, 110],
].forEach(([a, b, c, d, e, f]) => { STRANDS_BEARD.moveTo(a, b); STRANDS_BEARD.quadraticCurveTo(c, d, e, f); });
const STRANDS_MUST = new Path2D();
STRANDS_MUST.moveTo(32, 20); STRANDS_MUST.quadraticCurveTo(50, 15, 70, 9);
STRANDS_MUST.moveTo(34, 26); STRANDS_MUST.quadraticCurveTo(52, 27, 68, 20);
STRANDS_MUST.moveTo(0, 21); STRANDS_MUST.quadraticCurveTo(12, 20, 26, 23);
STRANDS_MUST.moveTo(4, 27); STRANDS_MUST.quadraticCurveTo(14, 28, 22, 28);
const STRANDS_BROW = new Path2D();
STRANDS_BROW.moveTo(9, -18); STRANDS_BROW.lineTo(18, -22);
STRANDS_BROW.moveTo(16, -16); STRANDS_BROW.lineTo(27, -21);
STRANDS_BROW.moveTo(24, -17); STRANDS_BROW.lineTo(34, -20);
const FACE_LINES = new Path2D();
// laugh line + engraved jaw contour on the cheek
FACE_LINES.moveTo(30, 0); FACE_LINES.quadraticCurveTo(26, 10, 28, 18);
FACE_LINES.moveTo(36, -14); FACE_LINES.quadraticCurveTo(40, -16, 44, -14);

function vicEye(ctx, eye) {
  ctx.save();
  ctx.translate(eye.c.x, eye.c.y);
  ctx.rotate(eye.ang);
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  if (eye.open > 0.15) {
    const o = eye.open;
    ctx.fillStyle = PAPER_HI;
    ctx.beginPath(); ctx.ellipse(0.5, 0.5, 6.6, 7.2 * o, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(2, 1, 4.4, 6 * o, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAPER_HI;
    ctx.beginPath(); ctx.arc(3.4, -1.6 * o, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-7, -2); ctx.quadraticCurveTo(0, -9.5 * o, 8, -4 * o); ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-5, 6 * o); ctx.quadraticCurveTo(1, 9 * o, 6, 6 * o); ctx.stroke();
  } else if (eye.happy > 0.5) {
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-7, 3); ctx.quadraticCurveTo(0, -8, 7, 3); ctx.stroke();
  } else {
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, 4, 6, 0); ctx.stroke();
  }
  // crow's feet
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, -1); ctx.lineTo(-14, -3);
  ctx.moveTo(-9, 3); ctx.lineTo(-13, 6);
  ctx.stroke();
  ctx.restore();
  return true;
}

const RED_PARTS = new Set(['torso', 'hat', 'armFront', 'armBack', 'legFront', 'legBack']);
const FUR_PARTS = { strip: 11, hem: 12, brim: 13, pompom: 14, cuffFront: 15, cuffBack: 16 };

const SANTA_MAT = {
  mode: 'flat',
  light: L,
  line: INK,
  lineW: 3.2,
  slots: {
    coat: RED, sleeve: RED, hat: RED, sleeveBack: RED_BACK,
    pants: { fill: '#9c1f26', wash: ['#b3302f', '#6e121b'] },
    pantsBack: { fill: '#7a161c', wash: ['#8c1e22', '#520c14'] },
    fur: { fill: PAPER_HI, lineW: 2.7 },
    furBack: { fill: '#e8dcc4', lineW: 2.7 },
    beard: { fill: PAPER_HI, lineW: 2.7 },
    skin: { fill: '#f3d3b5', lineW: 2.6 },
    cheek: { fill: 'rgba(214, 92, 80, 0.36)', line: null },
    nose: { fill: '#e89a86', lineW: 2.4 },
    mouth: { fill: '#5a1a16', line: null },
    eye: { fill: INK },
    boot: { fill: '#2c241d', lineW: 3 },
    bootTop: { fill: '#43372c', lineW: 2.6 },
    sole: { fill: INK, line: null },
    mitten: { fill: '#5f733e', lineW: 2.8 },
    mittenBack: { fill: '#46572e', lineW: 2.8 },
    belt: { fill: '#241c16', line: null },
    buckle: { fill: '#d8ae4e', lineW: 2.2 },
  },
  paintPart(ctx, name, part, spec, S) {
    if (name === 'eye') return vicEye(ctx, part);
    if (!spec.wash) return false;
    ctx.save();
    if (part.clip) ctx.clip(S.parts[part.clip].path);
    const r = part.r || 50;
    const g = ctx.createLinearGradient(part.c.x + L.x * r, part.c.y + L.y * r, part.c.x - L.x * r, part.c.y - L.y * r);
    g.addColorStop(0, spec.wash[0]);
    g.addColorStop(1, spec.wash[1]);
    ctx.fillStyle = g;
    ctx.fill(part.path);
    ctx.strokeStyle = INK;
    ctx.lineWidth = spec.lineW ?? 3.2;
    ctx.lineJoin = 'round';
    ctx.stroke(part.path);
    ctx.restore();
    return true;
  },
  afterPart(ctx, name, part, S) {
    const clip = part.clip ? S.parts[part.clip].path : null;
    const p = part.path;
    const c = part.c;
    const r = part.r || 40;
    if (RED_PARTS.has(name)) {
      const back = name === 'armBack' || name === 'legBack';
      hatch(ctx, p, c, r, { ang: 1.15, sp: 6, lw: 1, a: 0.22 });
      hatch(ctx, p, c, r, { ang: 0.95, sp: 4.4, lw: 1.3, a: 0.8, shift: 18 });
      hatch(ctx, p, c, r, { ang: -0.55, sp: 4.4, lw: 1.2, a: 0.75, shift: 8 });
      if (back) hatch(ctx, p, c, r, { ang: -0.55, sp: 5, lw: 1, a: 0.45 });
      if (name === 'torso') {
        // engraved fold lines on the belly
        ctx.save(); ctx.clip(p);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.7;
        const m = S.torsoM;
        const f = new Path2D();
        f.moveTo(-50, -120); f.quadraticCurveTo(-62, -70, -56, -40);
        f.moveTo(-30, 10); f.quadraticCurveTo(-10, 22, 20, 18);
        ctx.stroke(xf(f, m));
        ctx.restore();
      }
      return;
    }
    if (name in FUR_PARTS) {
      stipple(ctx, p, c, r, 9, Math.round(r * 5), 400 + FUR_PARTS[name], 1.15, 0.85, clip);
      hatch(ctx, p, c, r, { ang: 0.4, sp: 4, lw: 1, a: 0.55, shift: 5, clip });
      return;
    }
    switch (name) {
      case 'beard':
        hatch(ctx, p, c, r, { ang: 1.3, sp: 4, lw: 1, a: 0.55, shift: 14 });
        ctx.save(); ctx.clip(p);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
        ctx.stroke(xf(STRANDS_BEARD, S.headM));
        ctx.restore();
        break;
      case 'mustache':
        hatch(ctx, p, c, r, { ang: 0.2, sp: 3.6, lw: 1, a: 0.6, shift: 6 });
        ctx.save(); ctx.clip(p);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
        ctx.stroke(xf(STRANDS_MUST, S.headM));
        ctx.restore();
        break;
      case 'brow':
        ctx.save();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        ctx.stroke(xf(STRANDS_BROW, S.headM));
        ctx.restore();
        break;
      case 'face':
        hatch(ctx, p, c, r, { ang: 1.0, sp: 3.6, lw: 1, a: 0.55, shift: 12 });
        hatch(ctx, p, c, r, { ang: -0.4, sp: 3.6, lw: 0.9, a: 0.5, shift: 5 });
        ctx.save(); ctx.clip(p);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.7;
        ctx.stroke(xf(FACE_LINES, S.headM));
        ctx.restore();
        break;
      case 'ear':
        hatch(ctx, p, c, r, { ang: 1.0, sp: 3.4, lw: 1, a: 0.6, shift: 5 });
        break;
      case 'nose':
        hatch(ctx, p, c, r, { ang: 0.8, sp: 3, lw: 0.9, a: 0.6, shift: 6 });
        ctx.save(); ctx.fillStyle = PAPER_HI;
        ctx.beginPath(); ctx.arc(c.x + 3, c.y - 4, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      case 'mittenFront':
      case 'mittenBack':
        hatch(ctx, p, c, r, { ang: 1.1, sp: 4.5, lw: 1, a: 0.35 });
        hatch(ctx, p, c, r, { ang: -0.5, sp: 3.8, lw: 1.1, a: 0.75, shift: 8 });
        break;
      case 'bootFront':
      case 'bootBack':
        hatch(ctx, p, c, r, { ang: 0.25, sp: 3.2, lw: 1.1, a: 0.75, shift: 5, light: true, color: PAPER_HI });
        break;
      case 'buckle':
        hatch(ctx, p, c, r, { ang: 0.9, sp: 3, lw: 0.9, a: 0.6, shift: 4 });
        break;
      default:
        break;
    }
  },
};

// Parcel in brown paper, tied with twine, sealed with crimson wax
const TWINE = (() => {
  const p = new Path2D();
  p.moveTo(-4, -22); p.lineTo(-4, 30);
  p.moveTo(-36, 4.5); p.lineTo(28, 4.5);
  p.moveTo(-4, -22); p.lineTo(10, -36);
  p.moveTo(28, 4.5); p.lineTo(42, -9.5);
  return p;
})();
const TWINE_BOW = (() => {
  const p = new Path2D();
  p.ellipse(-6, -35, 8, 4.5, -0.45, 0, Math.PI * 2);
  p.ellipse(12, -35, 8, 4.5, 0.45, 0, Math.PI * 2);
  p.moveTo(3, -31); p.quadraticCurveTo(-2, -24, -8, -20);
  p.moveTo(3, -31); p.quadraticCurveTo(10, -24, 14, -18);
  return p;
})();
const SEAL = (() => {
  const p = new Path2D();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 9 + (i % 2) * 1.6;
    const x = -4 + Math.cos(a) * r;
    const y = 4.5 + Math.sin(a) * r;
    if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
  }
  p.closePath();
  return p;
})();

const GIFT_MAT = {
  mode: 'flat', light: L, line: INK, lineW: 2.8,
  slots: {
    box: { fill: '#cba26c' }, boxTop: { fill: '#e2c596' }, boxSide: { fill: '#a07548' },
    ribbon: { fill: '#eee2c2' }, bow: { fill: '#a8242a' },
  },
  paintPart(ctx, name, part, spec, G) {
    if (name === 'front') {
      paintPath(ctx, part.path, spec, GIFT_MAT, part);
      hatch(ctx, part.path, part.c, part.r, { ang: 0.12, sp: 6, lw: 0.9, a: 0.25 });
      hatch(ctx, part.path, part.c, part.r, { ang: 1.0, sp: 3.6, lw: 1, a: 0.7, shift: 10 });
      return true;
    }
    if (name === 'side') {
      paintPath(ctx, part.path, spec, GIFT_MAT, part);
      hatch(ctx, part.path, part.c, part.r, { ang: 1.25, sp: 3.4, lw: 1, a: 0.75 });
      return true;
    }
    if (name === 'top') {
      paintPath(ctx, part.path, spec, GIFT_MAT, part);
      hatch(ctx, part.path, part.c, part.r, { ang: -0.78, sp: 6, lw: 0.9, a: 0.3 });
      return true;
    }
    if (name === 'ribbon') {
      const tw = xf(TWINE, G.m);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = INK; ctx.lineWidth = 5.2; ctx.stroke(tw);
      ctx.strokeStyle = '#efe3c3'; ctx.lineWidth = 2.6; ctx.stroke(tw);
      ctx.restore();
      return true;
    }
    if (name === 'bow') {
      const bw = xf(TWINE_BOW, G.m);
      const seal = xf(SEAL, G.m);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke(bw);
      ctx.strokeStyle = '#efe3c3'; ctx.lineWidth = 2.2; ctx.stroke(bw);
      ctx.fillStyle = '#a3222a'; ctx.fill(seal);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(seal);
      const sc = G.m.transformPoint(new DOMPoint(-4, 4.5));
      ctx.strokeStyle = 'rgba(255, 214, 196, 0.6)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(sc.x, sc.y, 5 * Math.abs(G.m.a || 1), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return true;
    }
    return false;
  },
};

const SACK_MAT = {
  mode: 'flat', light: L, line: INK, lineW: 3,
  fold: { color: 'rgba(28, 22, 17, 0.85)', width: 1.8 },
  slots: {
    body: { fill: '#d4b98c' }, frill: { fill: '#dcc59c' }, tie: { fill: '#a8242a', lineW: 2.4 },
    patch: { fill: '#b6935f', lineW: 2 },
  },
};

// ---------------------------------------------------------------------------
// Static background (cached)
// ---------------------------------------------------------------------------
const HOUSES = [
  { x: -20, w: 200, top: 1012, roofH: 70, gable: true, stack: 0.62, pots: 3 },
  { x: 178, w: 150, top: 1092, roofH: 40, gable: false, stack: 0.3, pots: 2 },
  { x: 326, w: 230, top: 1150, roofH: 36, gable: false, stack: 0.55, pots: 4 },
  { x: 552, w: 110, top: 1110, roofH: 52, gable: true, stack: -1, pots: 0 },
  { x: 880, w: 220, top: 1030, roofH: 66, gable: true, stack: 0.28, pots: 3 },
];
const POT_TOPS = [];

function cloudPath(cx, cy, w, h, seed) {
  const rnd = mulberry32(seed);
  const p = new Path2D();
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  p.moveTo(x0, cy);
  let x = x0;
  while (x < x1 - 10) {
    const bw = Math.min(x1 - x, 34 + rnd() * 46);
    const bh = h * (0.45 + rnd() * 0.6) * Math.sin(Math.PI * clamp((x + bw / 2 - x0) / w)) + 8;
    p.bezierCurveTo(x + bw * 0.1, cy - bh, x + bw * 0.9, cy - bh, x + bw, cy);
    x += bw;
  }
  p.quadraticCurveTo(cx, cy + h * 0.35, x0, cy);
  p.closePath();
  return p;
}

function drawCloud(g, cx, cy, w, h, seed) {
  const p = cloudPath(cx, cy, w, h, seed);
  g.fillStyle = PAPER;
  g.fill(p);
  g.save();
  g.clip(p);
  g.strokeStyle = INK;
  g.lineWidth = 0.9;
  g.globalAlpha = 0.55;
  for (let y = cy - h * 0.25; y < cy + h * 0.4; y += 4.5) {
    g.beginPath(); g.moveTo(cx - w / 2, y); g.lineTo(cx + w / 2, y); g.stroke();
  }
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 1.6;
  g.stroke(p);
}

function hatchRect(g, x, y, w, h, ang, sp, lw, a) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.strokeStyle = INK; g.lineWidth = lw; g.globalAlpha = a;
  g.stroke(hatchPath(x + w / 2, y + h / 2, Math.hypot(w, h) / 2 + 4, ang, sp));
  g.restore();
}

function hatchIn(g, path, cx, cy, R, ang, sp, lw, a) {
  g.save();
  g.clip(path);
  g.strokeStyle = INK; g.lineWidth = lw; g.globalAlpha = a;
  g.stroke(hatchPath(cx, cy, R, ang, sp));
  g.restore();
}

function drawBigBen(g) {
  const cx = 252;
  // shaft
  hatchFill(g, () => { const p = new Path2D(); p.rect(cx - 30, 790, 60, 420); return p; }, cx, 1000, 260, Math.PI / 2, 3.6, 0.9, 0.55);
  g.save();
  const shadeSide = new Path2D(); shadeSide.rect(cx - 30, 790, 26, 420);
  hatchIn(g, shadeSide, cx, 1000, 260, 0.85, 3.6, 0.9, 0.6);
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 1.8; g.strokeRect(cx - 30, 790, 60, 420);
  // string courses + lancet slits
  g.lineWidth = 1.2;
  for (let y = 850; y < 1200; y += 62) {
    g.beginPath(); g.moveTo(cx - 30, y); g.lineTo(cx + 30, y); g.stroke();
    for (const dx of [-12, 8]) {
      g.fillStyle = INK;
      g.beginPath(); g.moveTo(cx + dx, y + 40); g.lineTo(cx + dx, y + 18); g.quadraticCurveTo(cx + dx + 2.5, y + 12, cx + dx + 5, y + 18); g.lineTo(cx + dx + 5, y + 40); g.closePath(); g.fill();
    }
  }
  // clock stage
  const cs = new Path2D(); cs.rect(cx - 40, 700, 80, 92);
  hatchFill(g, () => cs, cx, 746, 70, Math.PI / 2, 4, 0.9, 0.5);
  g.strokeStyle = INK; g.lineWidth = 2; g.stroke(cs);
  // gas-lit clock face (hand-tinted)
  const halo = g.createRadialGradient(cx, 746, 20, cx, 746, 90);
  halo.addColorStop(0, 'rgba(242, 196, 92, 0.55)');
  halo.addColorStop(1, 'rgba(242, 196, 92, 0)');
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = halo; g.fillRect(cx - 90, 656, 180, 180); g.restore();
  g.fillStyle = '#f6dc94';
  g.beginPath(); g.arc(cx, 746, 30, 0, Math.PI * 2); g.fill();
  g.lineWidth = 2.2; g.stroke();
  g.lineWidth = 1.2;
  g.beginPath(); g.arc(cx, 746, 25, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * 20, 746 + Math.sin(a) * 20); g.lineTo(cx + Math.cos(a) * 25, 746 + Math.sin(a) * 25); g.stroke();
  }
  // five to midnight
  g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx, 746); g.lineTo(cx - 1, 732); g.stroke();
  g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(cx, 746); g.lineTo(cx - 10, 727); g.stroke();
  // belfry with lancet openings
  const bf = new Path2D(); bf.rect(cx - 34, 650, 68, 50);
  g.fillStyle = PAPER; g.fill(bf);
  hatchIn(g, bf, cx, 675, 60, Math.PI / 2, 4, 0.9, 0.5);
  g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(bf);
  g.fillStyle = INK;
  for (const dx of [-24, -6, 12]) {
    g.beginPath(); g.moveTo(cx + dx, 694); g.lineTo(cx + dx, 668); g.quadraticCurveTo(cx + dx + 6, 656, cx + dx + 12, 668); g.lineTo(cx + dx + 12, 694); g.closePath(); g.fill();
  }
  // spire roof + pinnacles
  const sp = new Path2D(); sp.moveTo(cx - 38, 652); sp.lineTo(cx, 568); sp.lineTo(cx + 38, 652); sp.closePath();
  g.fillStyle = PAPER; g.fill(sp);
  const spL = new Path2D(); spL.moveTo(cx - 38, 652); spL.lineTo(cx, 568); spL.lineTo(cx, 652); spL.closePath();
  hatchIn(g, spL, cx, 610, 60, 1.0, 3.4, 0.9, 0.7);
  hatchIn(g, sp, cx, 610, 60, Math.PI / 2, 4.5, 0.8, 0.45);
  g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(sp);
  for (const dx of [-38, 38, -18, 18]) {
    const pn = new Path2D(); pn.moveTo(cx + dx - 5, 652); pn.lineTo(cx + dx, 618 + Math.abs(dx) * 0.2); pn.lineTo(cx + dx + 5, 652); pn.closePath();
    g.fillStyle = PAPER; g.fill(pn); g.lineWidth = 1.3; g.stroke(pn);
  }
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx, 568); g.lineTo(cx, 538); g.moveTo(cx - 6, 548); g.lineTo(cx + 6, 548); g.stroke();
}

function hatchFill(g, pathFn, cx, cy, R, ang, sp, lw, a) {
  const p = pathFn();
  g.fillStyle = PAPER;
  g.fill(p);
  hatchIn(g, p, cx, cy, R, ang, sp, lw, a);
}

function drawParliament(g) {
  // long gothic range with pinnacles, left of / behind the clock tower
  const p = new Path2D();
  p.moveTo(110, 1240); p.lineTo(110, 1100);
  for (let x = 110; x < 470; x += 30) {
    p.lineTo(x, 1100); p.lineTo(x + 4, 1078); p.lineTo(x + 8, 1100); p.lineTo(x + 30, 1100);
  }
  p.lineTo(470, 1240); p.closePath();
  hatchFill(g, () => p, 290, 1170, 220, Math.PI / 2 + 0.02, 3.4, 0.8, 0.5);
  g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke(p);
  g.fillStyle = INK;
  for (let x = 124; x < 460; x += 22) {
    for (let y = 1114; y < 1200; y += 34) g.fillRect(x, y, 5, 16);
  }
  // Victoria tower stump on the right end
  const vt = new Path2D(); vt.rect(420, 1010, 56, 230);
  hatchFill(g, () => vt, 448, 1120, 160, Math.PI / 2, 3.4, 0.8, 0.55);
  g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(vt);
  for (const dx of [420, 448, 476]) {
    g.beginPath(); g.moveTo(dx - 4, 1010); g.lineTo(dx, 990); g.lineTo(dx + 4, 1010); g.stroke();
  }
}

function drawStPauls(g) {
  const cx = 872;
  const drum = new Path2D(); drum.rect(cx - 52, 1000, 104, 70);
  hatchFill(g, () => drum, cx, 1035, 90, Math.PI / 2, 3.2, 0.7, 0.42);
  g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(drum);
  for (let x = cx - 44; x <= cx + 44; x += 11) { g.beginPath(); g.moveTo(x, 1006); g.lineTo(x, 1066); g.stroke(); }
  const dome = new Path2D(); dome.moveTo(cx - 58, 1002); dome.bezierCurveTo(cx - 58, 930, cx + 58, 930, cx + 58, 1002); dome.closePath();
  hatchFill(g, () => dome, cx, 970, 80, 0.25, 3.6, 0.7, 0.35);
  const dl = new Path2D(); dl.moveTo(cx - 58, 1002); dl.bezierCurveTo(cx - 58, 930, cx, 940, cx - 10, 1002); dl.closePath();
  hatchIn(g, dl, cx, 970, 80, 1.1, 3.2, 0.7, 0.5);
  g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke(dome);
  for (const k of [-0.6, -0.25, 0.1, 0.45]) {
    g.beginPath(); g.moveTo(cx + k * 58, 1002); g.quadraticCurveTo(cx + k * 40, 960, cx, 948); g.lineWidth = 0.8; g.stroke();
  }
  const lan = new Path2D(); lan.rect(cx - 8, 924, 16, 26);
  g.fillStyle = PAPER; g.fill(lan); g.lineWidth = 1.2; g.stroke(lan);
  g.beginPath(); g.moveTo(cx, 924); g.lineTo(cx, 902); g.moveTo(cx - 5, 910); g.lineTo(cx + 5, 910); g.stroke();
}

function drawFarSkyline(g) {
  const rnd = mulberry32(1880);
  const p = new Path2D();
  p.moveTo(-20, 1260);
  let x = -20;
  const pots = [];
  while (x < W + 20) {
    const w = 40 + rnd() * 70;
    const top = 1060 + rnd() * 50;
    if (rnd() > 0.5) {
      p.lineTo(x, top); p.lineTo(x + w / 2, top - 26 - rnd() * 16); p.lineTo(x + w, top);
    } else {
      p.lineTo(x, top); p.lineTo(x + w, top);
    }
    if (rnd() > 0.35) pots.push([x + w * (0.2 + rnd() * 0.6), top - 4]);
    x += w;
  }
  p.lineTo(W + 20, 1260); p.closePath();
  hatchFill(g, () => p, W / 2, 1160, 700, 0.02, 4, 0.7, 0.42);
  g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(p);
  for (const [px, py] of pots) {
    g.fillStyle = PAPER; g.fillRect(px - 8, py - 18, 16, 18);
    g.strokeRect(px - 8, py - 18, 16, 18);
    g.fillStyle = INK; g.fillRect(px - 6, py - 26, 4, 8); g.fillRect(px + 2, py - 24, 4, 6);
  }
}

function drawHouse(g, hs, rnd) {
  const base = 1340;
  const facade = new Path2D(); facade.rect(hs.x, hs.top, hs.w, base - hs.top);
  g.fillStyle = PAPER; g.fill(facade);
  // brick tone: horizontal engraved lines, heavier on the left (shade) side
  hatchIn(g, facade, hs.x + hs.w / 2, (hs.top + base) / 2, 400, 0, 4.6, 1, 0.55);
  const sh = new Path2D(); sh.rect(hs.x, hs.top, hs.w * 0.3, base - hs.top);
  hatchIn(g, sh, hs.x + hs.w / 2, (hs.top + base) / 2, 400, 1.2, 4.2, 0.9, 0.5);
  g.strokeStyle = INK; g.lineWidth = 2; g.stroke(facade);
  // windows
  for (let wy = hs.top + 30; wy < base - 70; wy += 70) {
    for (let wx = hs.x + 22; wx < hs.x + hs.w - 40; wx += 56) {
      const lit = rnd() > 0.4;
      const win = new Path2D(); win.rect(wx, wy, 30, 44);
      if (lit) {
        const wg = g.createRadialGradient(wx + 15, wy + 22, 4, wx + 15, wy + 22, 60);
        wg.addColorStop(0, 'rgba(240, 190, 90, 0.5)');
        wg.addColorStop(1, 'rgba(240, 190, 90, 0)');
        g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = wg; g.fillRect(wx - 45, wy - 38, 120, 120); g.restore();
        g.fillStyle = '#f4d184'; g.fill(win);
      } else {
        g.fillStyle = PAPER; g.fill(win);
        hatchIn(g, win, wx + 15, wy + 22, 40, 0.8, 2.8, 1, 0.9);
        hatchIn(g, win, wx + 15, wy + 22, 40, -0.8, 2.8, 1, 0.8);
      }
      g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(win);
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(wx + 15, wy); g.lineTo(wx + 15, wy + 44); g.moveTo(wx, wy + 20); g.lineTo(wx + 30, wy + 20); g.stroke();
      // snowy sill
      g.fillStyle = PAPER_HI;
      g.beginPath(); g.roundRect(wx - 4, wy + 44, 38, 6, 3); g.fill(); g.lineWidth = 1.2; g.stroke();
    }
  }
  // roof
  const roof = new Path2D();
  if (hs.gable) {
    roof.moveTo(hs.x - 12, hs.top + 4); roof.lineTo(hs.x + hs.w / 2, hs.top - hs.roofH); roof.lineTo(hs.x + hs.w + 12, hs.top + 4); roof.closePath();
  } else {
    roof.moveTo(hs.x - 8, hs.top + 4); roof.lineTo(hs.x + 14, hs.top - hs.roofH); roof.lineTo(hs.x + hs.w - 14, hs.top - hs.roofH); roof.lineTo(hs.x + hs.w + 8, hs.top + 4); roof.closePath();
  }
  // chimney stack (behind roof snow, in front of roof slope)
  if (hs.stack >= 0) {
    const sx = hs.x + hs.w * hs.stack;
    const sy = hs.top - hs.roofH * (hs.gable ? 0.55 : 1) - 46;
    const st = new Path2D(); st.rect(sx, sy, 22 + hs.pots * 12, 70);
    g.fillStyle = PAPER; g.fill(st);
    hatchIn(g, st, sx + 30, sy + 35, 60, 0, 4, 1, 0.7);
    g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(st);
    g.fillStyle = PAPER_HI; g.fillRect(sx - 4, sy - 6, 30 + hs.pots * 12, 8); g.strokeRect(sx - 4, sy - 6, 30 + hs.pots * 12, 8);
    for (let k = 0; k < hs.pots; k++) {
      const px = sx + 7 + k * 12;
      const pot = new Path2D(); pot.moveTo(px - 4, sy - 6); pot.lineTo(px - 3, sy - 22); pot.lineTo(px - 5, sy - 26); pot.lineTo(px + 5, sy - 26); pot.lineTo(px + 3, sy - 22); pot.lineTo(px + 4, sy - 6); pot.closePath();
      g.fillStyle = '#d09a74'; g.fill(pot); g.lineWidth = 1.2; g.stroke(pot);
      POT_TOPS.push([px, sy - 26, rnd()]);
    }
  }
  g.fillStyle = PAPER; g.fill(roof);
  hatchIn(g, roof, hs.x + hs.w / 2, hs.top - 20, 200, hs.gable ? 0.5 : 0.15, 3.6, 1, 0.75);
  g.strokeStyle = INK; g.lineWidth = 2; g.stroke(roof);
  // snow cap
  const snow = new Path2D();
  if (hs.gable) {
    snow.moveTo(hs.x - 14, hs.top + 6); snow.lineTo(hs.x + hs.w / 2, hs.top - hs.roofH - 6); snow.lineTo(hs.x + hs.w + 14, hs.top + 6);
    snow.quadraticCurveTo(hs.x + hs.w * 0.75, hs.top - hs.roofH * 0.35, hs.x + hs.w / 2, hs.top - hs.roofH + 16);
    snow.quadraticCurveTo(hs.x + hs.w * 0.25, hs.top - hs.roofH * 0.35, hs.x - 14, hs.top + 6);
  } else {
    snow.moveTo(hs.x + 10, hs.top - hs.roofH - 4); snow.lineTo(hs.x + hs.w - 10, hs.top - hs.roofH - 4);
    snow.quadraticCurveTo(hs.x + hs.w - 4, hs.top - hs.roofH + 16, hs.x + hs.w * 0.5, hs.top - hs.roofH + 12);
    snow.quadraticCurveTo(hs.x + 6, hs.top - hs.roofH + 18, hs.x + 10, hs.top - hs.roofH - 4);
  }
  snow.closePath();
  g.fillStyle = PAPER_HI; g.fill(snow); g.lineWidth = 1.6; g.stroke(snow);
}

function snowBlanketPath() {
  const p = new Path2D();
  p.moveTo(-20, roofYAt(-20) - 14);
  p.lineTo(W + 20, roofYAt(W + 20) - 14);
  p.lineTo(W + 20, roofYAt(W + 20) + 40);
  const rnd = mulberry32(4614);
  for (let x = W + 20; x > -20; x -= 46) {
    const nx = x - 46;
    p.quadraticCurveTo(x - 23, roofYAt(x - 23) + 56 + rnd() * 14, nx, roofYAt(nx) + 38 + rnd() * 8);
  }
  p.closePath();
  return p;
}

function drawRoof(g) {
  const roof = new Path2D();
  roof.moveTo(0, STAGE.roofLeftY - 2); roof.lineTo(W, STAGE.roofRightY - 2); roof.lineTo(W, H); roof.lineTo(0, H); roof.closePath();
  g.save();
  g.clip(roof);
  g.fillStyle = PAPER;
  g.fillRect(0, 1100, W, H);
  // Welsh-slate courses receding toward the eave: rows grow taller nearer the viewer; each slate
  // engraved with a shadow under the overlapping course + shade hatching on its left edge.
  g.strokeStyle = INK;
  const rr = mulberry32(4615);
  let y0 = 34;
  for (let row = 0; row < 24 && y0 < 760; row++) {
    const rh = 22 + row * 2.6;
    const sw = 46 + row * 3;
    const off = (row % 2) * sw * 0.5;
    for (let x = -sw + off; x < W + sw; x += sw) {
      const w = sw * (0.9 + rr() * 0.12);
      const top = roofYAt(x) + y0;
      // shadow band cast by the course above
      g.globalAlpha = 0.75;
      g.lineWidth = 1;
      g.beginPath();
      for (let k = 0; k < 3; k++) { g.moveTo(x + 2, top + 3 + k * 3.4); g.lineTo(x + w - 2, top + 3 + k * 3.4 + (roofYAt(x + w) - roofYAt(x))); }
      g.stroke();
      // left-edge shade hatching
      g.globalAlpha = 0.5;
      g.beginPath();
      for (let k = 0; k < 4; k++) { const xx = x + 4 + k * 4; g.moveTo(xx, top + 12); g.lineTo(xx - 3, top + rh - 3); }
      g.stroke();
      // tone lines denser further down (ambient occlusion toward the gutter)
      if (row > 6) {
        g.globalAlpha = Math.min(0.5, (row - 6) * 0.06);
        g.beginPath();
        for (let yy = top + 14; yy < top + rh - 2; yy += 4) { g.moveTo(x + 2, yy); g.lineTo(x + w - 2, yy); }
        g.stroke();
      }
      g.globalAlpha = 1;
      g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(x, top); g.lineTo(x, top + rh);
      g.stroke();
      if (rr() > 0.86) {
        // chipped corner
        g.fillStyle = INK;
        g.beginPath(); g.moveTo(x + w - 9, top + rh); g.lineTo(x + w, top + rh - 7); g.lineTo(x + w, top + rh); g.closePath(); g.fill();
      }
    }
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-10, roofYAt(-10) + y0 + rh);
    g.lineTo(W + 10, roofYAt(W + 10) + y0 + rh);
    g.stroke();
    y0 += rh;
  }
  const ao = g.createLinearGradient(0, 1250, 0, 1700);
  ao.addColorStop(0, 'rgba(28, 22, 17, 0)');
  ao.addColorStop(1, 'rgba(28, 22, 17, 0.18)');
  g.fillStyle = ao;
  g.fillRect(0, 1200, W, 700);
  g.restore();

  // snow blanket (paper white) with stippled shadow lip + icicles
  const sp = snowBlanketPath();
  g.fillStyle = PAPER_HI;
  g.fill(sp);
  g.save();
  g.clip(sp);
  const rnd = mulberry32(4620);
  g.fillStyle = INK;
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W;
    const d = Math.pow(rnd(), 1.6);
    const y = roofYAt(x) + 50 - d * 34 + rnd() * 6;
    g.globalAlpha = 0.7;
    g.beginPath(); g.arc(x, y, 0.9 + rnd() * 0.6, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 2.2;
  g.stroke(sp);
  for (let x = 30; x < W; x += 40 + rnd() * 34) {
    const y = roofYAt(x) + 46 + rnd() * 6;
    const len = 14 + rnd() * 26;
    const ic = new Path2D(); ic.moveTo(x - 5, y); ic.lineTo(x + 5, y); ic.lineTo(x + 0.5, y + len); ic.closePath();
    g.fillStyle = PAPER_HI; g.fill(ic); g.lineWidth = 1.2; g.stroke(ic);
  }
}

let bgCache = null;
function buildStatic() {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const tex = getTextures();
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.85;
  g.drawImage(tex.victorianPaper, 0, 0, W, H);
  g.globalAlpha = 1;

  // Engraved night sky: horizontal tint lines, heavy at the zenith, thinning toward the horizon & moon halo
  g.strokeStyle = INK;
  g.lineCap = 'round';
  for (let y = 0; y < 1250; y += 6.4) {
    const base = lerp(2.5, 0.5, smooth((y - 300) / 900));
    for (let x = -10; x < W + 10; x += 9) {
      const d = Math.hypot(x + 4.5 - MOON.x, y - MOON.y);
      const halo = smooth((d - MOON.r - 6) / 250);
      const wob = 0.82 + 0.18 * Math.sin(x * 0.011 + y * 0.37);
      const w = base * halo * wob;
      if (w < 0.15) continue;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 9.6, y);
      g.stroke();
    }
  }
  // knocked-out stars
  const rs = mulberry32(1881);
  for (let i = 0; i < 34; i++) {
    const x = 160 + rs() * 780;
    const y = 360 + rs() * 520;
    if (Math.hypot(x - MOON.x, y - MOON.y) < 200) continue;
    if (x > 360 && x < 720 && y < 500) continue;
    const r = 3 + rs() * 7;
    drawSparkle(g, x, y, r, PAPER_HI, 1);
    g.fillStyle = PAPER_HI;
    g.beginPath(); g.arc(x, y, r * 0.32, 0, Math.PI * 2); g.fill();
  }

  // Moon
  g.fillStyle = PAPER_HI;
  g.beginPath(); g.arc(MOON.x, MOON.y, MOON.r, 0, Math.PI * 2); g.fill();
  const mp = ellipsePath(MOON.x, MOON.y, MOON.r, MOON.r);
  g.save();
  clipCrescent(g, mp, { x: MOON.x, y: MOON.y }, MOON.r, 22, -12);
  g.strokeStyle = INK; g.lineWidth = 0.9; g.globalAlpha = 0.55;
  g.stroke(hatchPath(MOON.x, MOON.y, MOON.r + 10, 1.2, 3.6));
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 1;
  for (const [dx, dy, r] of [[-22, 12, 15], [18, -20, 10], [26, 22, 8], [-4, -30, 6], [-34, -12, 7]]) {
    const cp = ellipsePath(MOON.x + dx, MOON.y + dy, r, r * 0.86);
    g.save(); g.clip(cp); g.globalAlpha = 0.5; g.stroke(hatchPath(MOON.x + dx, MOON.y + dy, r + 4, 0.9, 2.6)); g.restore();
    g.globalAlpha = 0.8; g.stroke(cp); g.globalAlpha = 1;
  }
  g.lineWidth = 2.2;
  g.stroke(mp);

  // Clouds drifting across the sky (one crossing the moon)
  drawCloud(g, 320, 706, 250, 46, 11);
  drawCloud(g, 742, 646, 290, 40, 12);
  drawCloud(g, 940, 866, 230, 38, 13);
  drawCloud(g, 170, 920, 200, 32, 14);

  // Far London: skyline, St Paul's, Parliament and the clock tower (lighter = atmospheric depth)
  drawStPauls(g);
  drawFarSkyline(g);
  drawParliament(g);
  drawBigBen(g);

  // Mid terrace houses
  POT_TOPS.length = 0;
  const rw = mulberry32(1882);
  for (const hs of HOUSES) drawHouse(g, hs, rw);

  // Gas lamp post (glow drawn per frame)
  const lx = 196;
  g.strokeStyle = INK; g.lineWidth = 8; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(lx, 1330); g.lineTo(lx, 1070); g.stroke();
  g.strokeStyle = PAPER_HI; g.lineWidth = 2;
  g.beginPath(); g.moveTo(lx + 2, 1320); g.lineTo(lx + 2, 1076); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 3;
  g.beginPath(); g.moveTo(lx - 18, 1092); g.lineTo(lx + 18, 1092); g.stroke();
  const lan = new Path2D();
  lan.moveTo(lx - 10, 1070); lan.lineTo(lx - 16, 1034); lan.lineTo(lx + 16, 1034); lan.lineTo(lx + 10, 1070); lan.closePath();
  g.fillStyle = '#f7da84'; g.fill(lan);
  g.lineWidth = 2.2; g.stroke(lan);
  g.lineWidth = 1.2; g.beginPath(); g.moveTo(lx, 1034); g.lineTo(lx, 1070); g.stroke();
  const cap = new Path2D(); cap.moveTo(lx - 20, 1036); cap.lineTo(lx, 1014); cap.lineTo(lx + 20, 1036); cap.closePath();
  g.fillStyle = PAPER; g.fill(cap); hatchIn(g, cap, lx, 1026, 30, 1.0, 2.6, 0.9, 0.8); g.lineWidth = 2; g.stroke(cap);
  g.beginPath(); g.arc(lx, 1010, 4, 0, Math.PI * 2); g.fillStyle = INK; g.fill();

  // light haze band above the roof (engraved atmosphere: lines thinned by a paper wash)
  const hz = g.createLinearGradient(0, 1120, 0, 1290);
  hz.addColorStop(0, 'rgba(241, 232, 212, 0)');
  hz.addColorStop(1, 'rgba(241, 232, 212, 0.45)');
  g.fillStyle = hz;
  g.fillRect(0, 1120, W, 180);

  drawRoof(g);
  return c;
}

// ---------------------------------------------------------------------------
// Chimney (brick + stone coping + terracotta pots), CHIM geometry
// ---------------------------------------------------------------------------
let bodyCache = null;
function buildChimneyBody() {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const bw = ch.outerW;
  const bx0 = ox - bw / 2;
  g.fillStyle = PAPER;
  g.fillRect(bx0, 0, bw, 860);
  const rnd = mulberry32(4630);
  const bh = 28;
  const bwid = 56;
  g.save();
  g.beginPath(); g.rect(bx0, 0, bw, 860); g.clip();
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid / 2);
    for (let x = bx0 - bwid + off; x < bx0 + bw; x += bwid) {
      const v = rnd();
      g.fillStyle = `rgba(${Math.round(196 + v * 30)}, ${Math.round(112 + v * 30)}, ${Math.round(86 + v * 20)}, ${0.45 + v * 0.25})`;
      g.fillRect(x + 2, row * bh + 2, bwid - 4, bh - 4);
      // per-brick engraved tone lines
      g.strokeStyle = INK; g.lineWidth = 0.8; g.globalAlpha = 0.45;
      g.beginPath();
      for (let yy = row * bh + 7; yy < row * bh + bh - 3; yy += 4.5) { g.moveTo(x + 4, yy); g.lineTo(x + bwid - 4, yy); }
      g.stroke();
      g.globalAlpha = 1;
      if (rnd() > 0.82) { g.fillStyle = INK; g.globalAlpha = 0.6; g.fillRect(x + 10 + rnd() * 30, row * bh + 9, 5, 2); g.globalAlpha = 1; }
    }
    // mortar
    g.strokeStyle = INK; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(bx0, row * bh); g.lineTo(bx0 + bw, row * bh);
    for (let x = bx0 - bwid + off; x < bx0 + bw; x += bwid) { g.moveTo(x, row * bh); g.lineTo(x, row * bh + bh); }
    g.stroke();
  }
  // shade side cross-hatching (light from upper right)
  const sh = new Path2D(); sh.rect(bx0, 0, bw * 0.42, 860);
  hatchIn(g, sh, ox, 430, 600, 1.05, 4, 1.1, 0.75);
  const sh2 = new Path2D(); sh2.rect(bx0, 0, bw * 0.18, 860);
  hatchIn(g, sh2, ox, 430, 600, -0.6, 4, 1.1, 0.75);
  // soot under the coping
  const top = new Path2D(); top.rect(bx0, 0, bw, 60);
  hatchIn(g, top, ox, 30, 200, 0.02, 3, 1, 0.6);
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 3;
  g.strokeRect(bx0, -2, bw, 864);
  return c;
}

function drawPot(ctx, px, by) {
  const p = new Path2D();
  p.moveTo(px - 19, by); p.lineTo(px - 15, by - 50); p.lineTo(px - 19, by - 56); p.lineTo(px - 19, by - 64);
  p.lineTo(px + 19, by - 64); p.lineTo(px + 19, by - 56); p.lineTo(px + 15, by - 50); p.lineTo(px + 19, by); p.closePath();
  ctx.fillStyle = '#d29470';
  ctx.fill(p);
  const c = { x: px, y: by - 32 };
  hatch(ctx, p, c, 40, { ang: Math.PI / 2, sp: 3.6, lw: 1, a: 0.5 });
  hatch(ctx, p, c, 40, { ang: 1.0, sp: 3.4, lw: 1, a: 0.8, shift: 16 });
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(p);
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(px - 19, by - 56); ctx.lineTo(px + 19, by - 56); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(px, by - 64, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAPER_HI;
  ctx.beginPath(); ctx.ellipse(px - 4, by - 67, 14, 4.5, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
}

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  ctx.fillStyle = '#e6dcc5';
  ctx.fill(P.topFace);
  hatch(ctx, P.topFace, { x: CHIM.cx, y: CHIM.cy }, CHIM.rx, { ang: 0.02, sp: 4, lw: 0.9, a: 0.45 });
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(P.topFace);
  drawPot(ctx, CHIM.cx - 112, CHIM.cy + 2);
  drawPot(ctx, CHIM.cx + 112, CHIM.cy + 2);
  // flue mouth: ink black + hand-tinted hearth glow
  ctx.fillStyle = INK;
  ctx.fill(P.opening);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? 1 - imp : 0;
  const flick = 0.9 + 0.1 * Math.sin(t * 13) + 0.05 * Math.sin(t * 31);
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 12, 2, CHIM.cx, CHIM.cy + 12, CHIM.ox);
  og.addColorStop(0, `rgba(246, 196, 96, ${Math.min(1, (0.8 + boost * 0.4) * flick)})`);
  og.addColorStop(0.6, `rgba(206, 110, 50, ${0.5 * flick})`);
  og.addColorStop(1, 'rgba(120, 40, 20, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(P.opening);
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  if (!bodyCache) bodyCache = buildChimneyBody();
  ctx.drawImage(bodyCache, ch.cx - 170, CHIM.faceBottom);
  ctx.fillStyle = '#ece3cd';
  ctx.fill(P.nearRing, 'evenodd');
  ctx.fillStyle = '#e3d8bf';
  ctx.fill(P.frontFace);
  hatch(ctx, P.frontFace, { x: CHIM.cx, y: CHIM.cy + 24 }, CHIM.rx, { ang: 0.02, sp: 3.6, lw: 1, a: 0.6 });
  const ffl = new Path2D(); ffl.rect(CHIM.cx - CHIM.rx, CHIM.cy, CHIM.rx * 0.7, 60);
  hatch(ctx, P.frontFace, { x: CHIM.cx, y: CHIM.cy + 24 }, CHIM.rx, { ang: 1.1, sp: 3.6, lw: 1, a: 0.6, clip: ffl });
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  ctx.stroke(P.frontFace);
  ctx.beginPath(); ctx.ellipse(CHIM.cx, CHIM.cy, CHIM.rx, CHIM.ry, 0, 0, Math.PI); ctx.stroke();
  // shadow band under coping
  hatch(ctx, P.body, { x: CHIM.cx, y: CHIM.faceBottom + 10 }, 160, { ang: -0.5, sp: 3, lw: 1, a: 0.8, clip: (() => { const p = new Path2D(); p.rect(CHIM.bodyX0, CHIM.faceBottom, CHIM.bodyW, 16); return p; })() });

  // snow lumps on the coping shoulders + lip
  const snow = new Path2D();
  const L0 = CHIM.cx - CHIM.rx - 8;
  const L1 = CHIM.cx - CHIM.ox - 4;
  const R0 = CHIM.cx + CHIM.ox + 4;
  const R1 = CHIM.cx + CHIM.rx + 8;
  const y0 = CHIM.cy;
  snow.moveTo(L0, y0 + 6);
  snow.bezierCurveTo(L0 + 4, y0 - 20, L1 - 10, y0 - 22, L1, y0 - 2);
  snow.quadraticCurveTo(L1 + 4, y0 + 10, L1 - 6, y0 + 20);
  snow.quadraticCurveTo(L1 - 18, y0 + 46, L1 - 30, y0 + 24);
  snow.quadraticCurveTo(L0 + 40, y0 + 42, L0 + 26, y0 + 26);
  snow.quadraticCurveTo(L0 + 4, y0 + 28, L0, y0 + 6);
  snow.closePath();
  snow.moveTo(R0, y0 - 2);
  snow.bezierCurveTo(R0 + 10, y0 - 26, R1 - 6, y0 - 22, R1, y0 + 6);
  snow.quadraticCurveTo(R1 + 2, y0 + 32, R1 - 22, y0 + 28);
  snow.quadraticCurveTo(R1 - 36, y0 + 58, R1 - 50, y0 + 28);
  snow.quadraticCurveTo(R0 + 30, y0 + 38, R0 + 14, y0 + 22);
  snow.quadraticCurveTo(R0 - 6, y0 + 14, R0, y0 - 2);
  snow.closePath();
  ctx.fillStyle = PAPER_HI;
  ctx.fill(snow);
  stipple(ctx, snow, { x: CHIM.cx, y: y0 + 16 }, CHIM.rx, 8, 260, 4640, 1, 0.8);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(snow);
  // snow drifts banked against the base (lumpy mounds, stippled undersides)
  const bank = new Path2D();
  for (const [bx, w, h, dir] of [[ch.cx - ch.outerW * 0.5, 64, 30, -1], [ch.cx + ch.outerW * 0.5, 54, 26, 1]]) {
    const gy = roofYAt(bx) + 22;
    const far = bx + dir * w;      // outer, low end
    const near = bx - dir * 4;     // tucked against the brickwork, high end
    bank.moveTo(far, gy);
    bank.bezierCurveTo(far - dir * w * 0.2, gy - h * 0.5, bx + dir * w * 0.55, gy - h * 0.55, bx + dir * w * 0.42, gy - h * 0.62);
    bank.bezierCurveTo(bx + dir * w * 0.3, gy - h * 1.05, near + dir * 6, gy - h * 1.1, near, gy - h);
    bank.lineTo(near, gy + 6);
    bank.quadraticCurveTo((far + near) / 2, gy + 10, far, gy);
    bank.closePath();
  }
  ctx.fillStyle = PAPER_HI; ctx.fill(bank);
  stipple(ctx, bank, { x: ch.cx, y: roofYAt(ch.cx) + 10 }, 160, 7, 220, 4641, 1, 0.8);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(bank);
}

// ---------------------------------------------------------------------------
// Animated layers
// ---------------------------------------------------------------------------
function drawSmoke(ctx, t) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  // engraved smoke: a few wavy parallel strands per pot, drifting right and fading with height
  const sources = POT_TOPS.filter(([x]) => x < 320 || x > 900).map(([x, y, r]) => [x, y, r, 0.65]);
  sources.push([CHIM.cx + 112, CHIM.cy - 66, 0.8, 1]);
  for (const [x, y, r, s] of sources) {
    const len = 260 * s;
    for (let k = 0; k < 3; k++) {
      ctx.lineWidth = (1.5 - k * 0.3) * s;
      let px0 = x + (k - 1) * 4 * s;
      let py0 = y;
      for (let i = 1; i <= 16; i++) {
        const u = i / 16;
        const px1 = x + (k - 1) * (4 + u * 14) * s + u * u * 90 * s + Math.sin(u * 7 - t * 2.2 + r * 9 + k * 0.6) * (4 + u * 18) * s;
        const py1 = y - u * len;
        ctx.globalAlpha = 0.75 * (1 - u) * (1 - k * 0.2);
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(px1, py1);
        ctx.stroke();
        px0 = px1;
        py0 = py1;
      }
    }
  }
  ctx.restore();
}

function drawLampGlow(ctx, t) {
  const lx = 196;
  const ly = 1052;
  const fl = 0.85 + 0.1 * Math.sin(t * 9.3) + 0.05 * Math.sin(t * 23);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const g = ctx.createRadialGradient(lx, ly, 6, lx, ly, 170);
  g.addColorStop(0, `rgba(242, 190, 80, ${0.7 * fl})`);
  g.addColorStop(0.5, `rgba(242, 200, 110, ${0.28 * fl})`);
  g.addColorStop(1, 'rgba(242, 200, 110, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(lx - 170, ly - 170, 340, 340);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r0 = 34;
    const r1 = 46 + (i % 2) * 14;
    ctx.moveTo(lx + Math.cos(a) * r0, ly + Math.sin(a) * r0);
    ctx.lineTo(lx + Math.cos(a) * r1, ly + Math.sin(a) * r1);
  }
  ctx.stroke();
  ctx.restore();
}

function snowflakeGlyph(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(x, y);
    ctx.lineTo(x + ca * r, y + sa * r);
    const bx = x + ca * r * 0.55;
    const by = y + sa * r * 0.55;
    for (const s of [-1, 1]) {
      const b = a + s * 0.7;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(b) * r * 0.32, by + Math.sin(b) * r * 0.32);
    }
  }
  ctx.stroke();
}

function drawSnow(ctx, t, near) {
  const rnd = mulberry32(near ? 4660 : 4650);
  const n = near ? 7 : 110;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const layer = near ? 2 : Math.floor(rnd() * 2);
    const bx = rnd() * W;
    const by = rnd() * H;
    const sp = near ? 120 + rnd() * 40 : 40 + layer * 45 + rnd() * 20;
    const x = ((bx + Math.sin(t * 0.7 + i) * (14 + layer * 14)) % W + W) % W;
    const y = ((by + t * sp) % H + H) % H;
    if (near) {
      const r = 8 + rnd() * 6;
      ctx.strokeStyle = PAPER_HI;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      snowflakeGlyph(ctx, x, y, r, t * 0.6 + i);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      snowflakeGlyph(ctx, x, y, r, t * 0.6 + i);
    } else {
      const r = layer === 0 ? 1.8 + rnd() : 3 + rnd() * 1.4;
      ctx.fillStyle = PAPER_HI;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (layer === 1) {
        ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.7;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.restore();
}

function drawHolly(ctx) {
  // big engraved holly sprig, near-layer framing in the lower-left corner
  ctx.save();
  ctx.translate(150, 1600);
  ctx.rotate(-0.35);
  const leaf = (lx, ly, rot, s) => {
    const p = new Path2D();
    p.moveTo(0, 0);
    const pts = [[18, -14], [30, -6], [44, -16], [58, -4], [72, -12], [90, 0], [72, 12], [58, 6], [44, 18], [30, 8], [18, 16]];
    for (const [x, y] of pts) p.lineTo(x, y);
    p.closePath();
    const m = new DOMMatrix().translate(lx, ly).rotate(rot * 57.3).scale(s);
    const q = xf(p, m);
    ctx.fillStyle = '#5d7a45'; ctx.fill(q);
    ctx.save(); ctx.clip(q); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.7;
    ctx.stroke(hatchPath(lx, ly, 120 * s, rot + 1.0, 3.6)); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(q);
    const vein = new Path2D(); vein.moveTo(0, 0); vein.lineTo(86, 0);
    ctx.lineWidth = 1.4; ctx.stroke(xf(vein, m));
  };
  leaf(0, 0, -0.3, 1.5);
  leaf(10, 6, 0.5, 1.35);
  leaf(0, 4, -1.2, 1.25);
  for (const [bx, by] of [[6, -6], [20, 4], [4, 14]]) {
    ctx.fillStyle = '#b02a2c';
    ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PAPER_HI; ctx.beginPath(); ctx.arc(bx + 3, by - 3, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawImpact(ctx, pose) {
  const a = pose.impactAge;
  if (a < 0 || a > 0.75) return;
  const k = a / 0.7;
  const cx = CHIM.cx;
  const cy = CHIM.cy - 4;
  // warm hand-tinted flash on the paper
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const fa = clamp(1 - k) * clamp(a * 30);
  const g = ctx.createRadialGradient(cx, cy - 60, 10, cx, cy - 60, 330);
  g.addColorStop(0, `rgba(244, 186, 70, ${0.75 * fa})`);
  g.addColorStop(1, 'rgba(244, 186, 70, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - 330, cy - 390, 660, 660);
  ctx.restore();
  // engraved starburst: radiating ink rules of alternating length (upward fan, away from Santa)
  if (k < 1) {
    const e = 1 - Math.pow(1 - clamp(k * 1.6), 3);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.globalAlpha = clamp((1 - k * 1.3) * 1.6);
    const N = 22;
    for (let i = 0; i < N; i++) {
      const ang = -Math.PI * 0.72 + (i + 0.5) * (Math.PI * 0.68 / N);
      const long = i % 2 === 0;
      const r0 = 64 + e * 60;
      const r1 = r0 + (long ? 110 : 56) * e;
      ctx.lineWidth = long ? 3 : 1.7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0 * 1.15, cy + Math.sin(ang) * r0 * 0.9);
      ctx.lineTo(cx + Math.cos(ang) * r1 * 1.15, cy + Math.sin(ang) * r1 * 0.9);
      ctx.stroke();
    }
    // double-ruled shock ring
    const rx = 90 + 220 * e;
    const ry = 18 + 52 * e;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 14, rx, ry, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 14, rx * 0.9, ry * 0.86, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
    ctx.restore();
  }
  // ink splatter stars + paper sparks + blots
  const rnd = mulberry32(1880);
  ctx.save();
  for (let i = 0; i < 24; i++) {
    const ang = -Math.PI * 0.42 + (rnd() - 0.5) * Math.PI * 0.75;
    const sp = 240 + rnd() * 380;
    const sz = 6 + rnd() * 12;
    const delay = rnd() * 0.05;
    const tt = Math.max(0, a - delay);
    const x = cx + (rnd() - 0.5) * 70 + Math.cos(ang) * sp * tt;
    const y = cy + Math.sin(ang) * sp * tt + 0.5 * 700 * tt * tt;
    const al = clamp((1 - k) * 1.5) * clamp(tt * 30);
    if (al <= 0.01) continue;
    ctx.globalAlpha = al;
    const kind = i % 3;
    if (kind === 0) {
      const sp5 = starPath(x, y, sz, 0.42, tt * 6 + i);
      ctx.fillStyle = INK; ctx.fill(sp5);
    } else if (kind === 1) {
      const sp5 = starPath(x, y, sz * 1.1, 0.4, -tt * 5 + i);
      ctx.fillStyle = '#f6d58a'; ctx.fill(sp5);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(sp5);
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(x, y, sz * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + sz * 0.6, y - sz * 0.3, sz * 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x - sz * 0.5, y + sz * 0.4, sz * 0.12, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  // engraved soot puffs pushed out of the mouth
  const pk = clamp(a / 0.7);
  if (pk < 1) {
    const prnd = mulberry32(1890);
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const side = (i / 5 - 0.5) * 2;
      const x = cx + side * (60 + 130 * Math.sqrt(pk));
      const y = cy - (24 + prnd() * 40) * Math.sqrt(pk);
      const r = (20 + prnd() * 14) * (0.6 + pk);
      ctx.globalAlpha = (1 - pk) * clamp(pk * 10);
      const p = ellipsePath(x, y, r, r * 0.8);
      ctx.fillStyle = PAPER_HI; ctx.fill(p);
      hatch(ctx, p, { x, y }, r, { ang: 0.1, sp: 3.6, lw: 0.9, a: 0.6, shift: r * 0.4 });
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(p);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
export const VICTORIAN = {
  draw(ctx, pose, state) {
    const { t, epilogue } = state;
    if (!bgCache) bgCache = buildStatic();
    ctx.drawImage(bgCache, 0, 0);
    drawSmoke(ctx, t);
    drawLampGlow(ctx, t);
    drawSnow(ctx, t, false);

    drawChimneyBack(ctx, t, pose);
    // warm hand-tint of the hearth light around the chimney top
    const imp = impactK(pose, 0.55);
    const boost = imp >= 0 ? 1 - imp : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const hg = ctx.createRadialGradient(CHIM.cx, CHIM.cy - 20, 10, CHIM.cx, CHIM.cy - 20, 260);
    hg.addColorStop(0, `rgba(242, 196, 110, ${0.35 + 0.3 * boost})`);
    hg.addColorStop(1, 'rgba(242, 196, 110, 0)');
    ctx.fillStyle = hg;
    ctx.fillRect(CHIM.cx - 260, CHIM.cy - 280, 520, 520);
    ctx.restore();

    // Sack + engraved contact shadow
    const sx = STAGE.sack.x;
    const sy = roofYAt(sx) + 12;
    inkShadow(ctx, sx + 8, sy + 2, 100, 16, 1);
    const sack = buildSack(sx, sy, 1);
    paintSack(ctx, sack, SACK_MAT);
    hatch(ctx, sack.body.path, sack.body.c, sack.body.r, { ang: 0.05, sp: 5, lw: 0.8, a: 0.3 });
    hatch(ctx, sack.body.path, sack.body.c, sack.body.r, { ang: Math.PI / 2, sp: 5, lw: 0.8, a: 0.25 });
    hatch(ctx, sack.body.path, sack.body.c, sack.body.r, { ang: 1.0, sp: 4, lw: 1.2, a: 0.8, shift: 28 });
    hatch(ctx, sack.body.path, sack.body.c, sack.body.r, { ang: -0.6, sp: 4, lw: 1.1, a: 0.8, shift: 12 });
    hatch(ctx, sack.frill.path, sack.frill.c, sack.frill.r, { ang: 1.0, sp: 3.6, lw: 1, a: 0.75, shift: 10 });
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.roundRect(sx + 26, sy - 70, 26, 22, 3); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(sack.body.path);

    // Santa ground shadows (engraved)
    const fb = pose.footBack;
    const ff = pose.footFront;
    inkShadow(ctx, fb.x + 10, roofYAt(fb.x) + 12, 56, 11, 1);
    const lift = clamp((roofYAt(ff.x) + 10 - ff.y) / 18);
    inkShadow(ctx, ff.x + 12, roofYAt(ff.x) + 12, 58 - lift * 10, 11, 1 - lift * 0.4);
    inkShadow(ctx, pose.hip.x + 4, roofYAt(pose.hip.x) + 16, 110, 16, 0.55);

    curPose = pose;
    const S = paintSanta(ctx, pose, SANTA_MAT, { held: () => paintGift(ctx, pose.gift, GIFT_MAT) });
    // Moonlit paper rim on the light side, heavy engraved contour on the shade side
    const mask = santaMask(ctx, S);
    rimLightMask(ctx, mask, L, 4, PAPER_HI, 0.55, 'source-over');
    rimLightMask(ctx, mask, { x: -L.x, y: -L.y }, 3, INK, 0.9, 'source-over');
    // Hand-tinted warm hearth/lamp light
    const warm = 0.25 + epilogue * 0.2 + boost * 0.45;
    lightWashMask(ctx, mask, ch.cx - 20, ch.topY - 20, 360, '240,180,80', warm, 'multiply');

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawSnow(ctx, t, true);
    drawHolly(ctx);
  },

  overlay(ctx, pose) {
    const tex = getTextures();
    // unify everything onto the same rag paper
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.35;
    ctx.drawImage(tex.victorianPaper, 0, 0, W, H);
    ctx.globalAlpha = 1;
    const v = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.5, H * 0.78);
    v.addColorStop(0, 'rgba(150, 110, 60, 0)');
    v.addColorStop(1, 'rgba(150, 110, 60, 0.35)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // bookplate double-rule border with corner rosettes
    ctx.save();
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.rect(22, 22, W - 44, H - 44);
    ctx.fill('evenodd');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.strokeRect(25, 25, W - 50, H - 50);
    ctx.lineWidth = 1.8;
    ctx.strokeRect(38, 38, W - 76, H - 76);
    for (const [x, y] of [[31.5, 31.5], [W - 31.5, 31.5], [31.5, H - 31.5], [W - 31.5, H - 31.5]]) {
      ctx.fillStyle = PAPER;
      ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fill(starPath(x, y, 9, 0.38, -Math.PI / 2, 4));
    }
    // masthead caption on clean archival paper plate so sky lines don't cut across letters
    ctx.fillStyle = 'rgba(241, 232, 210, 0.90)';
    ctx.fillRect(W / 2 - 264, 196, 528, 32);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 600 26px "Baskerville", "Georgia", "Times New Roman", serif';
    ctx.fillText('Christmas Eve  ·  London  ·  MDCCCLXXX', W / 2, 212);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 348, 212); ctx.lineTo(W / 2 - 270, 212);
    ctx.moveTo(W / 2 + 270, 212); ctx.lineTo(W / 2 + 348, 212);
    ctx.stroke();
    ctx.restore();
    // brief warm flash on the music hit
    const k = impactK(pose, 0.12);
    if (k >= 0) {
      ctx.fillStyle = `rgba(255, 236, 190, ${0.14 * (1 - k)})`;
      ctx.fillRect(0, 0, W, H);
    }
  },
};

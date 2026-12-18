// ERA 4: AD 1100 — Song Dynasty Poetic Snow-Ink Scroll (宋代青绿水墨雪夜)
// Inspired by Fan Kuan, Ma Yuan & Wang Ximeng: aged xuan rice paper, misty ink-wash peaks
// with subtle mineral cyan-green glaze, overhanging gnarled winter plum branch, calligraphic brush Santa,
// Song grey-brick courtyard flue with upturned eaves, silk scroll mounting & vermilion artist seals.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32 } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, shiftPath, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import {
  santaGroundShadows, contactShadow, radialGlow,
  shockRing, burst, puff, impactK, impactFlash,
} from '../fx.js';
import {
  makeCanvas, lazy, fbmTile, drift, polyPath,
  silMask, maskTexture, maskWash, maskRim, multiplyAtop,
  CH, PI, TAU, SLOPE,
} from './part3_common.js';

const LIGHT = { x: 0.60, y: -0.80 };
const PAPER = '#e8e2d2';
const PAPER_HI = '#f5f0e2';
const INK_DEEP = '#17191a';
const INK = '#26292a';
const INK_MID = '#4e5556';
const INK_PALE = '#8a9290';
const CYAN_INK = '#5c8380';
const CYAN_PALE = '#95b2ab';
const CINNABAR = '#b8372b';
const CINNABAR_L = '#d45242';
const CINNABAR_D = '#731d18';
const GOLD_TEA = '#d8a248';
const JADE = '#446a62';

// ---------------------------------------------------------------------------
// Aged Xuan Rice Paper texture (100% seamless mulberry fibers + laid watermark + tea stain)
// ---------------------------------------------------------------------------
const xuanTile = lazy(() => {
  const S = 256;
  const base = fbmTile(1101, S, (x, y, n1, n2) => {
    const laid = Math.sin((y / S) * TAU * 42) * 0.009;
    const stain = (n1 - 0.5) * 0.11 + (n2 - 0.5) * 0.05 + laid;
    const v = clamp(0.935 + stain);
    return [Math.round(252 * v), Math.round(246 * v), Math.round(232 * v), 255];
  });
  const g = base.getContext('2d');
  const rnd = mulberry32(1102);
  // Seamlessly wrapped organic mulberry paper fibers (zero grid seams!)
  g.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const a = (rnd() - 0.5) * 0.7 + (rnd() > 0.78 ? PI * 0.5 : 0);
    const len = 8 + rnd() * 22;
    const mx = Math.cos(a) * len * 0.5 + (rnd() - 0.5) * 4;
    const my = Math.sin(a) * len * 0.5 + (rnd() - 0.5) * 4;
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(130, 114, 88, 0.12)' : 'rgba(255, 252, 244, 0.20)';
    g.lineWidth = 0.5 + rnd() * 0.85;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const sx = x + ox;
        const sy = y + oy;
        if (sx < -30 || sx > S + 30 || sy < -30 || sy > S + 30) continue;
        g.beginPath();
        g.moveTo(sx, sy);
        g.quadraticCurveTo(sx + mx, sy + my, sx + ex, sy + ey);
        g.stroke();
      }
    }
  }
  return base;
});

let PAT = null;
function pats(ctx) {
  if (!PAT) PAT = { xuan: ctx.createPattern(xuanTile(), 'repeat') };
  return PAT;
}

// ---------------------------------------------------------------------------
// Song Ink Brushwork Motifs: Plum Blossoms, Pine Trees, Pavilion, Mountains
// ---------------------------------------------------------------------------
function drawPlumBlossom(g, x, y, r, rot = 0, col = CINNABAR, alpha = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.globalAlpha *= alpha;
  // 5 rounded mineral cinnabar petals
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const px = Math.cos(a) * r * 0.55;
    const py = Math.sin(a) * r * 0.55;
    g.fillStyle = i % 2 ? col : CINNABAR_L;
    g.beginPath();
    g.arc(px, py, r * 0.48, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(100, 22, 18, 0.35)';
    g.lineWidth = 0.8;
    g.stroke();
  }
  // Tiny dark calyx & golden stamen dots
  g.fillStyle = '#5a1614';
  g.beginPath();
  g.arc(0, 0, r * 0.2, 0, TAU);
  g.fill();
  g.fillStyle = '#f2d074';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    g.beginPath();
    g.arc(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28, Math.max(1, r * 0.09), 0, TAU);
    g.fill();
  }
  g.restore();
}

function drawPlumPetal(c, x, y, s, rot, alpha = 1, col = CINNABAR_L) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalAlpha *= alpha;
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(0, 0, s * 0.58, s * 0.42, 0, 0, TAU);
  c.fill();
  c.fillStyle = 'rgba(255, 224, 210, 0.35)';
  c.beginPath();
  c.ellipse(-s * 0.12, -s * 0.08, s * 0.24, s * 0.16, 0, 0, TAU);
  c.fill();
  c.restore();
}

function drawPlumBranch(g) {
  // Ma Yuan one-corner overhanging winter plum branch from upper-left (stays clear of badge x > 400, y < 480)
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const branchStroke = (pts, w0, w1, col = INK_DEEP) => {
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      g.strokeStyle = col;
      g.lineWidth = lerp(w0, w1, i / n);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      // Dry-brush pale highlight / snow sitting on top edge of thick limbs
      if (w0 > 9) {
        g.strokeStyle = 'rgba(246, 242, 230, 0.85)';
        g.lineWidth = Math.max(1.8, lerp(w0, w1, i / n) * 0.26);
        g.beginPath();
        g.moveTo(x0, y0 - lerp(w0, w1, i / n) * 0.32);
        g.lineTo(x1, y1 - lerp(w0, w1, i / n) * 0.32);
        g.stroke();
      }
    }
  };

  // Main gnarled bough entering from left edge
  branchStroke([[-20, 560], [65, 550], [148, 578], [220, 552], [295, 594], [362, 622]], 22, 6, INK_DEEP);
  // Upper-reaching bony twig (stops cleanly left of badge x=385)
  branchStroke([[148, 578], [188, 522], [248, 496], [312, 474], [358, 490]], 11, 2.8, INK);
  // Lower arching flowering shoot
  branchStroke([[120, 568], [164, 646], [234, 686], [292, 670], [344, 704]], 12, 3, INK);
  // Delicate secondary twigs
  branchStroke([[220, 552], [254, 528], [284, 538]], 5, 2, INK_MID);
  branchStroke([[295, 594], [332, 562], [386, 568]], 5.5, 2, INK);
  branchStroke([[164, 646], [134, 704], [162, 742]], 5.5, 2, INK_MID);
  branchStroke([[234, 686], [254, 738], [290, 756]], 4.5, 1.8, INK_MID);

  // Vivid cinnabar plum blossoms & buds clustered artfully along the twigs
  const blossoms = [
    [186, 524, 13, 0.2], [246, 496, 15, 0.8], [308, 476, 12, 1.4], [354, 492, 10, 0.4],
    [224, 556, 14, 1.1], [286, 538, 11, 2.0], [334, 562, 15, 0.6], [384, 568, 12, 1.7],
    [358, 620, 14, 0.3], [168, 644, 15, 1.2], [236, 684, 16, 0.5], [292, 670, 13, 2.1],
    [342, 702, 11, 0.9], [160, 738, 12, 1.6], [284, 752, 10, 0.1], [102, 562, 14, 0.7],
  ];
  for (const [bx, by, br, rot] of blossoms) {
    drawPlumBlossom(g, bx, by, br, rot, CINNABAR, 0.94);
  }
  // Tiny crimson unopened plum buds
  const buds = [
    [206, 508], [276, 486], [334, 478], [368, 548], [312, 610],
    [198, 668], [268, 678], [320, 688], [142, 694], [252, 728],
  ];
  for (const [bx, by] of buds) {
    g.fillStyle = CINNABAR_D;
    g.beginPath();
    g.arc(bx, by, 4.2, 0, TAU);
    g.fill();
    g.fillStyle = CINNABAR_L;
    g.beginPath();
    g.arc(bx + 1, by - 1, 2.6, 0, TAU);
    g.fill();
  }
  g.restore();
}

function drawSongPine(g, x, baseY, scale, alpha = 0.85) {
  g.save();
  g.translate(x, baseY);
  g.scale(scale, scale);
  g.globalAlpha *= alpha;
  // Gnarled trunk
  g.strokeStyle = INK;
  g.lineWidth = 4.5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(-8, -28, 3, -58);
  g.quadraticCurveTo(8, -76, -4, -92);
  g.stroke();
  // Tiered horizontal pine-needle ink pads with snow caps
  const pads = [
    [-22, -46, 22], [18, -56, 20], [-14, -74, 24], [14, -84, 18], [0, -96, 20],
  ];
  for (const [px, py, pw] of pads) {
    g.fillStyle = '#2d3b3a';
    g.beginPath();
    g.ellipse(px, py, pw, 6.5, 0, 0, TAU);
    g.fill();
    // Pine needle radial ticks
    g.strokeStyle = INK_DEEP;
    g.lineWidth = 1.4;
    for (let k = -3; k <= 3; k++) {
      g.beginPath();
      g.moveTo(px + k * pw * 0.24, py + 2);
      g.lineTo(px + k * pw * 0.3, py - 7);
      g.stroke();
    }
    // Snow resting on pine needles
    g.fillStyle = PAPER_HI;
    g.beginPath();
    g.ellipse(px, py - 4.5, pw * 0.78, 3.2, 0, 0, TAU);
    g.fill();
  }
  g.restore();
}

function drawPavilion(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  // Stone terrace
  g.fillStyle = INK_MID;
  g.fillRect(-34, 0, 68, 12);
  // Red-tinted Song wooden columns
  g.strokeStyle = '#6c2d26';
  g.lineWidth = 3.2;
  for (const cx of [-22, -8, 8, 22]) {
    g.beginPath();
    g.moveTo(cx, 0);
    g.lineTo(cx, -28);
    g.stroke();
  }
  // Tiny warm lantern inside pavilion
  g.fillStyle = 'rgba(232, 168, 72, 0.85)';
  g.beginPath();
  g.arc(0, -14, 4.5, 0, TAU);
  g.fill();
  // Sweeping double-eave Song hexagonal roof with white snow top
  const roof = new Path2D();
  roof.moveTo(-42, -24);
  roof.quadraticCurveTo(-18, -32, 0, -48);
  roof.quadraticCurveTo(18, -32, 42, -24);
  roof.quadraticCurveTo(22, -20, 0, -24);
  roof.quadraticCurveTo(-22, -20, -42, -24);
  roof.closePath();
  g.fillStyle = INK;
  g.fill(roof);
  // Snow on pavilion roof slopes
  g.strokeStyle = PAPER_HI;
  g.lineWidth = 3.6;
  g.beginPath();
  g.moveTo(-36, -26);
  g.quadraticCurveTo(-16, -34, 0, -48);
  g.quadraticCurveTo(16, -34, 36, -26);
  g.stroke();
  g.restore();
}

function buildCragRidge(pts, seed, rough = 12) {
  // Subdivide coarse mountain anchor points into organic rocky Song mountain ridges
  const rnd = mulberry32(seed);
  const out = [pts[0]];
  const ridgePts = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    if (i === pts.length - 2) {
      ridgePts.push([x0, y0]);
      out.push([x0, y0]);
      break;
    }
    const segs = 5;
    for (let s = 0; s < segs; s++) {
      const u = s / segs;
      const arch = Math.sin(u * PI);
      const jx = (rnd() - 0.5) * rough * 0.7 * arch;
      const jy = (rnd() - 0.45) * rough * 1.45 * arch + Math.sin(u * PI * 3 + i) * rough * 0.35;
      const px = lerp(x0, x1, u) + jx;
      const py = lerp(y0, y1, u) + jy;
      ridgePts.push([px, py]);
      out.push([px, py]);
    }
  }
  out.push(pts[pts.length - 1]);
  return { poly: out, ridge: ridgePts };
}

function drawInkMountain(g, pts, topCol, botCol, snowRidge = true, seed = 1, inkAlpha = 0.22) {
  const { poly, ridge } = buildCragRidge(pts, seed, snowRidge ? 15 : 11);
  const p = new Path2D();
  p.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    const prev = poly[i - 1];
    const cur = poly[i];
    if (i > 1 && i < poly.length - 1) {
      p.quadraticCurveTo(prev[0], prev[1], (prev[0] + cur[0]) * 0.5, (prev[1] + cur[1]) * 0.5);
    } else {
      p.lineTo(cur[0], cur[1]);
    }
  }
  p.closePath();

  let minY = H;
  let maxY = 0;
  for (const [, py] of poly) {
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }

  const gr = g.createLinearGradient(0, minY, 0, maxY);
  gr.addColorStop(0, topCol);
  gr.addColorStop(0.58, botCol);
  gr.addColorStop(1, 'rgba(232, 226, 210, 0)');
  g.save();
  g.fillStyle = gr;
  g.fill(p);

  // Authentic Song wet-on-wet ink wash rock facets + tapered hemp-fiber brushstrokes (披麻皴 & 斧劈皴)
  g.clip(p);
  const rnd = mulberry32(seed + 77);
  // 1. Soft overlapping translucent ink-wash rock planes
  for (let i = 0; i < 18; i++) {
    const rIdx = Math.floor(rnd() * Math.max(1, ridge.length - 3));
    const [rx, ry] = ridge[rIdx];
    const w = 32 + rnd() * 75;
    const h = 48 + rnd() * 115;
    const fy = ry + 14 + rnd() * (maxY - ry) * 0.45;
    const fg = g.createLinearGradient(rx, fy, rx - w * 0.35, fy + h);
    fg.addColorStop(0, `rgba(34, 48, 50, ${inkAlpha * (0.45 + rnd() * 0.65)})`);
    fg.addColorStop(1, 'rgba(34, 48, 50, 0)');
    g.fillStyle = fg;
    g.beginPath();
    g.moveTo(rx, fy);
    g.quadraticCurveTo(rx + w * 0.45, fy + h * 0.3, rx + w * 0.15, fy + h);
    g.lineTo(rx - w * 0.55, fy + h * 0.85);
    g.quadraticCurveTo(rx - w * 0.4, fy + h * 0.3, rx, fy);
    g.closePath();
    g.fill();
  }
  // 2. Flowing organic hemp-fiber ink contour strokes (披麻皴) curving down mountain flanks
  g.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const rIdx = Math.floor(rnd() * ridge.length);
    const [rx, ry] = ridge[rIdx];
    const sx = rx + (rnd() - 0.5) * 44;
    const sy = ry + 8 + rnd() * Math.max(20, (maxY - ry) * 0.52);
    const len = 26 + rnd() * 68;
    const tilt = (rnd() > 0.5 ? -1 : 1) * (0.28 + rnd() * 0.35);
    g.strokeStyle = `rgba(28, 36, 38, ${inkAlpha * (0.45 + rnd() * 0.65)})`;
    g.lineWidth = 1.2 + rnd() * 2.2;
    g.beginPath();
    g.moveTo(sx, sy);
    g.quadraticCurveTo(sx + tilt * len * 0.55, sy + len * 0.42, sx + tilt * len, sy + len);
    g.stroke();
  }
  // 3. Organic hand-painted xuan-paper snow drifts clinging to upper rock shelves (留白积雪)
  if (snowRidge) {
    for (let i = 1; i < ridge.length - 1; i += 2) {
      const [rx, ry] = ridge[i];
      const [nx, ny] = ridge[Math.min(ridge.length - 1, i + 2)];
      const slope = Math.abs((ny - ry) / Math.max(6, Math.abs(nx - rx)));
      if (slope > 1.35) continue;
      const sg = g.createLinearGradient(0, ry - 4, 0, ry + 34);
      sg.addColorStop(0, 'rgba(248, 244, 232, 0.92)');
      sg.addColorStop(0.55, 'rgba(240, 236, 224, 0.42)');
      sg.addColorStop(1, 'rgba(240, 236, 224, 0)');
      g.fillStyle = sg;
      g.beginPath();
      g.moveTo(rx - 14, ry - 6);
      g.quadraticCurveTo((rx + nx) * 0.5, (ry + ny) * 0.5 - 5, nx + 14, ny - 4);
      g.quadraticCurveTo((rx + nx) * 0.5 + 8, (ry + ny) * 0.5 + 24 + rnd() * 14, rx - 14, ry + 18);
      g.closePath();
      g.fill();
    }
  }
  g.restore();

  // Delicate variable-opacity Song brushed ink contour along ridge (no harsh mechanical line!)
  g.save();
  g.strokeStyle = snowRidge ? 'rgba(34, 42, 44, 0.52)' : 'rgba(62, 88, 86, 0.34)';
  g.lineWidth = snowRidge ? 2.0 : 1.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < ridge.length; i++) {
    const [x, y] = ridge[i];
    if (i === 0) g.moveTo(x, y);
    else {
      const [px, py] = ridge[i - 1];
      g.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
    }
  }
  g.stroke();
  g.restore();
}

function drawMistBelt(g, x0, y, w, h, alpha = 0.72) {
  g.save();
  const gr = g.createRadialGradient(x0 + w * 0.5, y, h * 0.2, x0 + w * 0.5, y, w * 0.55);
  gr.addColorStop(0, `rgba(238, 233, 220, ${alpha})`);
  gr.addColorStop(0.65, `rgba(236, 230, 216, ${alpha * 0.45})`);
  gr.addColorStop(1, 'rgba(236, 230, 216, 0)');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x0 + w * 0.5, y, w * 0.55, h, 0, 0, TAU);
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// Static Xuan Paper Background (cached once)
// ---------------------------------------------------------------------------
const MOON = { x: 822, y: 518 };

const bg = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // Warm aged xuan paper base
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.drawImage(xuanTile(), 0, 0, W, H); // tile base pattern cleanly
  g.fillStyle = g.createPattern(xuanTile(), 'repeat');
  g.fillRect(0, 0, W, H);

  // Song snow-night ink wash sky (烘云托月): darker ink wash at top fading into pale mist below
  const skyWash = g.createLinearGradient(0, 0, 0, 960);
  skyWash.addColorStop(0, 'rgba(42, 54, 58, 0.34)');
  skyWash.addColorStop(0.45, 'rgba(68, 86, 88, 0.16)');
  skyWash.addColorStop(0.78, 'rgba(116, 138, 134, 0.06)');
  skyWash.addColorStop(1, 'rgba(232, 226, 210, 0)');
  g.fillStyle = skyWash;
  g.fillRect(0, 0, W, 960);

  // Soft ink cloud-halo framing the unpainted luminous xuan-paper full moon
  const moonCloud = g.createRadialGradient(MOON.x, MOON.y, 48, MOON.x, MOON.y, 210);
  moonCloud.addColorStop(0, 'rgba(44, 56, 60, 0)');
  moonCloud.addColorStop(0.32, 'rgba(44, 56, 60, 0.18)');
  moonCloud.addColorStop(1, 'rgba(44, 56, 60, 0)');
  g.fillStyle = moonCloud;
  g.fillRect(MOON.x - 210, MOON.y - 210, 420, 420);

  // Full moon reserved in pure luminous xuan paper
  const mg = g.createRadialGradient(MOON.x - 10, MOON.y - 10, 6, MOON.x, MOON.y, 58);
  mg.addColorStop(0, '#fcf9f0');
  mg.addColorStop(0.85, '#f2ecdc');
  mg.addColorStop(1, 'rgba(242, 236, 220, 0.2)');
  g.fillStyle = mg;
  g.beginPath();
  g.arc(MOON.x, MOON.y, 56, 0, TAU);
  g.fill();

  // Far ethereal Song blue-green mineral ink peaks (青绿远山)
  drawInkMountain(
    g,
    [
      [-20, 1180], [-20, 930], [115, 810], [238, 745], [358, 865],
      [488, 935], [635, 905], [782, 818], [928, 740], [1080, 825], [1100, 1180],
    ],
    'rgba(88, 126, 124, 0.44)',
    'rgba(148, 176, 170, 0.22)',
    false,
    1110,
    0.16
  );

  // Soft misty Song valley cloud ribbon weaving between far & mid peaks (云气横腰)
  drawMistBelt(g, 180, 985, 760, 74, 0.72);
  drawMistBelt(g, -40, 1020, 480, 56, 0.52);

  // Mid-distance craggy Fan Kuan snow peak on the left
  drawInkMountain(
    g,
    [
      [-20, 1230], [-20, 880], [88, 785], [176, 756], [262, 858],
      [345, 935], [418, 1085], [448, 1230],
    ],
    'rgba(48, 66, 68, 0.68)',
    'rgba(96, 124, 120, 0.30)',
    true,
    1112,
    0.26
  );

  // Mid-distance cliff on the right (keeps center x:420..820 calm pale cloud mist behind Santa!)
  drawInkMountain(
    g,
    [
      [785, 1230], [838, 1030], [922, 910], [1008, 858], [1100, 910], [1100, 1230],
    ],
    'rgba(54, 70, 72, 0.62)',
    'rgba(102, 126, 122, 0.28)',
    true,
    1115,
    0.24
  );

  // Secluded Song mountain pavilion & ink pines perched on the left ridge
  drawPavilion(g, 224, 964, 0.92);
  drawSongPine(g, 152, 976, 0.95, 0.88);
  drawSongPine(g, 294, 990, 0.78, 0.80);
  drawSongPine(g, 928, 998, 0.85, 0.76);

  // Generous Song cloud-sea mist (留白云雾) separating background mountains from foreground roof
  drawMistBelt(g, 260, 1110, 620, 86, 0.76);
  const mist = g.createLinearGradient(0, 1040, 0, 1275);
  mist.addColorStop(0, 'rgba(232, 226, 210, 0)');
  mist.addColorStop(0.55, 'rgba(236, 231, 217, 0.82)');
  mist.addColorStop(1, 'rgba(236, 231, 217, 0.96)');
  g.fillStyle = mist;
  g.fillRect(0, 1040, W, 240);

  // Overhanging winter plum blossom branch in upper-left corner (Ma Yuan composition)
  drawPlumBranch(g);

  // Foreground Roof: Song Dark Ink-Wash Grey Tiles (青瓦飞檐) + Snow Blanket
  const roof = new Path2D();
  roof.moveTo(-20, roofYAt(-20) - 6);
  roof.lineTo(W + 20, roofYAt(W + 20) - 6);
  roof.lineTo(W + 20, H + 40);
  roof.lineTo(-20, H + 40);
  roof.closePath();

  g.save();
  g.clip(roof);
  const rg = g.createLinearGradient(0, 1230, 0, H);
  rg.addColorStop(0, '#3a4244');
  rg.addColorStop(0.45, '#2b3133');
  rg.addColorStop(1, '#1d2122');
  g.fillStyle = rg;
  g.fillRect(-20, 1180, W + 40, H - 1140);

  // Ink-washed Song curved grey barrel tiles descending the slope
  const rt = mulberry32(1130);
  for (let x = -20; x < W + 40; x += 44) {
    const ty = roofYAt(x) + 34;
    const shade = 0.86 + rt() * 0.22;
    const tg = g.createLinearGradient(x - 16, 0, x + 16, 0);
    tg.addColorStop(0, `rgba(26, 30, 32, ${0.85 * shade})`);
    tg.addColorStop(0.35, `rgba(92, 102, 102, ${0.72 * shade})`);
    tg.addColorStop(0.7, `rgba(54, 62, 64, ${0.8 * shade})`);
    tg.addColorStop(1, 'rgba(20, 24, 26, 0.9)');
    g.fillStyle = tg;
    g.fillRect(x - 15, ty, 30, H - ty + 40);

    // Expressive ink tile rib strokes & overlapping curved scale lines
    g.strokeStyle = 'rgba(18, 22, 22, 0.72)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x - 15, ty); g.lineTo(x - 15, H + 40);
    g.moveTo(x + 15, ty); g.lineTo(x + 15, H + 40);
    g.stroke();
    for (let y = ty + 40; y < H + 20; y += 44) {
      g.strokeStyle = 'rgba(20, 24, 24, 0.58)';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x - 15, y);
      g.quadraticCurveTo(x, y + 9, x + 15, y);
      g.stroke();
      // Delicate snow dusting sitting on upper tile ridges
      if (y < ty + 280 && rt() > 0.55) {
        g.strokeStyle = 'rgba(244, 240, 228, 0.55)';
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(x - 10, y - 3);
        g.quadraticCurveTo(x, y + 3, x + 10, y - 3);
        g.stroke();
      }
    }
    // Round Song lotus tile-end (瓦当) along the lower eave drop
    const ey = ty + 336;
    g.fillStyle = '#333b3c';
    g.beginPath();
    g.arc(x, ey, 16, 0, TAU);
    g.fill();
    g.strokeStyle = INK_DEEP;
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = 'rgba(210, 204, 186, 0.45)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(x, ey, 9, 0, TAU);
    g.stroke();
  }

  // Dark Song timber beam & cedar rafter fascia below the eaves
  g.save();
  g.translate(0, roofYAt(0) + 382);
  g.transform(1, SLOPE, 0, 1, 0, 0);
  g.fillStyle = '#2c241e';
  g.fillRect(-30, 0, W + 60, 36);
  g.strokeStyle = INK_DEEP;
  g.lineWidth = 2.4;
  g.strokeRect(-30, 0, W + 60, 36);
  // Subtle Song timber bracket rhythm
  for (let x = -10; x < W + 20; x += 68) {
    g.fillStyle = '#4a3d32';
    g.fillRect(x, 6, 26, 22);
    g.strokeRect(x, 6, 26, 22);
  }
  g.restore();

  // Soft ink-wash shadow near bottom edge
  const botSh = g.createLinearGradient(0, 1520, 0, H);
  botSh.addColorStop(0, 'rgba(22, 24, 24, 0)');
  botSh.addColorStop(1, 'rgba(22, 24, 24, 0.55)');
  g.fillStyle = botSh;
  g.fillRect(0, 1520, W, H - 1520);
  g.restore();

  // Soft xuan-paper snow blanket draping along the roof ridge (留白雪檐)
  const snow = new Path2D();
  snow.moveTo(-20, roofYAt(-20) - 10);
  snow.lineTo(W + 20, roofYAt(W + 20) - 10);
  snow.lineTo(W + 20, roofYAt(W + 20) + 38);
  const rs = mulberry32(1140);
  for (let x = W + 20; x > -20; x -= 54) {
    const nx = x - 54;
    snow.quadraticCurveTo(x - 27, roofYAt(x - 27) + 52 + rs() * 14, nx, roofYAt(nx) + 34 + rs() * 8);
  }
  snow.closePath();
  const sgr = g.createLinearGradient(0, STAGE.roofRightY - 12, 0, STAGE.roofLeftY + 56);
  sgr.addColorStop(0, PAPER_HI);
  sgr.addColorStop(0.7, '#e2dccb');
  sgr.addColorStop(1, '#bcc2ba');
  g.fillStyle = sgr;
  g.fill(snow);
  g.strokeStyle = 'rgba(46, 54, 56, 0.62)';
  g.lineWidth = 2.4;
  g.stroke(snow);

  // Subtle xuan paper multiply over the whole painted background
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.42;
  g.fillStyle = g.createPattern(xuanTile(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return c;
});

// ---------------------------------------------------------------------------
// Chimney: Song Grey-Brick Courtyard Flue with Upturned Glazed-Eave Crown (CHIM)
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const bw = CHIM.bodyW;
  const x0 = ox - bw / 2;
  const x1 = x0 + bw;

  // Base pale ink-grey masonry wall
  const baseG = g.createLinearGradient(x0, 0, x1, 0);
  baseG.addColorStop(0, '#727978');
  baseG.addColorStop(0.45, '#a8afa8');
  baseG.addColorStop(0.85, '#c6cabf');
  baseG.addColorStop(1, '#848b89');
  g.fillStyle = baseG;
  g.fillRect(x0, 0, bw, 860);

  // Hand-brushed Song grey-brick (青砖) courses with ink-wash variation
  const rnd = mulberry32(1160);
  const bh = 28;
  const bwid = 58;
  g.save();
  g.beginPath();
  g.rect(x0, 0, bw, 860);
  g.clip();
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid / 2);
    for (let x = x0 - bwid + off; x < x1; x += bwid) {
      const v = rnd();
      const tone = Math.round(118 + v * 52);
      g.fillStyle = `rgba(${tone}, ${tone + 4}, ${tone + 2}, ${0.35 + v * 0.3})`;
      g.fillRect(x + 2, row * bh + 2, bwid - 4, bh - 4);
      if (rnd() > 0.78) {
        // Subtle mossy jade-ink patina on aged Song brick
        g.fillStyle = 'rgba(78, 114, 102, 0.24)';
        g.fillRect(x + 4, row * bh + 4, bwid - 10, bh - 10);
      }
    }
    // Expressive ink mortar lines
    g.strokeStyle = 'rgba(34, 38, 40, 0.55)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x0, row * bh);
    g.lineTo(x1, row * bh);
    for (let x = x0 - bwid + off; x < x1; x += bwid) {
      g.moveTo(x, row * bh);
      g.lineTo(x, row * bh + bh);
    }
    g.stroke();
  }

  // Carved Song circular lattice brick window (花窗砖雕) centered in the flue
  const wy = 196;
  g.fillStyle = '#2a3234';
  g.beginPath();
  g.arc(ox, wy, 52, 0, TAU);
  g.fill();
  // Warm interior lantern wash behind lattice
  const wg = g.createRadialGradient(ox, wy, 4, ox, wy, 48);
  wg.addColorStop(0, 'rgba(244, 198, 104, 0.72)');
  wg.addColorStop(1, 'rgba(180, 106, 44, 0.12)');
  g.fillStyle = wg;
  g.beginPath();
  g.arc(ox, wy, 46, 0, TAU);
  g.fill();
  // Song ice-crackle / geometric lattice mullions
  g.strokeStyle = '#d4d0c0';
  g.lineWidth = 4.2;
  g.beginPath();
  g.arc(ox, wy, 50, 0, TAU);
  g.moveTo(ox - 50, wy); g.lineTo(ox + 50, wy);
  g.moveTo(ox, wy - 50); g.lineTo(ox, wy + 50);
  g.moveTo(ox - 34, wy - 34); g.lineTo(ox + 34, wy + 34);
  g.moveTo(ox + 34, wy - 34); g.lineTo(ox - 34, wy + 34);
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(ox, wy, 54, 0, TAU);
  g.stroke();

  // Left-side ink shadow wash + eaves shadow under crown
  const sh = g.createLinearGradient(x0, 0, x1, 0);
  sh.addColorStop(0, 'rgba(20, 24, 26, 0.44)');
  sh.addColorStop(0.42, 'rgba(20, 24, 26, 0.08)');
  sh.addColorStop(1, 'rgba(248, 244, 232, 0.12)');
  g.fillStyle = sh;
  g.fillRect(x0, 0, bw, 860);
  const topSh = g.createLinearGradient(0, 0, 0, 44);
  topSh.addColorStop(0, 'rgba(18, 22, 24, 0.58)');
  topSh.addColorStop(1, 'rgba(18, 22, 24, 0)');
  g.fillStyle = topSh;
  g.fillRect(x0, 0, bw, 44);
  g.restore();

  // Brush-ink vertical borders
  g.strokeStyle = INK_DEEP;
  g.lineWidth = 3;
  g.strokeRect(x0, -2, bw, 864);
  multiplyAtop(g, g.createPattern(xuanTile(), 'repeat'), 0.48);
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  // Snow-dusted grey tile top crown surface
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#96a09e');
  tg.addColorStop(0.55, '#dcd8ca');
  tg.addColorStop(1, PAPER_HI);
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke(P.topFace);

  // Dark flue mouth + warm lantern-gold ink wash rising from inside
  ctx.fillStyle = '#1b1d1d';
  ctx.fill(P.opening);
  const flick = 0.88 + 0.12 * Math.sin(t * 9.5) + 0.05 * Math.sin(t * 21);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? (1 - imp) * 0.9 : 0;

  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 10, 4, CHIM.cx, CHIM.cy + 10, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(255, 220, 128, ${Math.min(1, (0.88 + boost) * flick)})`);
  og.addColorStop(0.55, `rgba(218, 138, 52, ${Math.min(1, (0.55 + boost * 0.45) * flick)})`);
  og.addColorStop(1, 'rgba(60, 32, 16, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  ctx.strokeStyle = INK_DEEP;
  ctx.lineWidth = 2.8;
  ctx.stroke(P.opening);

  // Warm lantern wash radiating onto the paper sky (multiply + subtle lighter core)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const hg = ctx.createRadialGradient(CHIM.cx, CHIM.cy - 18, 8, CHIM.cx, CHIM.cy - 18, 230);
  hg.addColorStop(0, `rgba(236, 178, 78, ${(0.38 + boost * 0.36) * flick})`);
  hg.addColorStop(1, 'rgba(236, 178, 78, 0)');
  ctx.fillStyle = hg;
  ctx.fillRect(CHIM.cx - 230, CHIM.cy - 248, 460, 460);
  ctx.restore();
  radialGlow(ctx, CHIM.cx, CHIM.cy - 10, 160, '255,214,124', (0.28 + boost * 0.45) * flick, 'lighter');

  // Poetic Song ink-wash smoke ribbons curling softly upward
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.22 + i / 3) % 1;
    const x = CH.cx - 10 + Math.sin(t * 0.8 + i * 2.2) * 28 + age * 44;
    const y = CH.topY - 26 - age * 310;
    const r = 20 + age * 54;
    const a = 0.14 * (1 - age) * smooth(age * 5);
    const sg = ctx.createRadialGradient(x, y, 2, x, y, r);
    sg.addColorStop(0, `rgba(72, 84, 86, ${a})`);
    sg.addColorStop(1, 'rgba(72, 84, 86, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 1);

  // Near crown ring
  const ng = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  ng.addColorStop(0, '#626c6c');
  ng.addColorStop(0.6, '#b0b8b4');
  ng.addColorStop(1, '#e0dcd0');
  ctx.fillStyle = ng;
  ctx.fill(P.nearRing, 'evenodd');

  // Crown front face: Song glazed grey-tile eave frieze + tile-end circles (瓦当)
  ctx.save();
  ctx.clip(P.frontFace);
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#5a6666');
  fg.addColorStop(0.55, '#3b4446');
  fg.addColorStop(1, '#252b2c');
  ctx.fillStyle = fg;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy - 20, CHIM.rx * 2, 85);
  // Subtle snow line perched along the top eave curve
  ctx.strokeStyle = PAPER_HI;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(CHIM.cx, CHIM.cy + 1, CHIM.rx - 2, CHIM.ry, 0, 0, PI);
  ctx.stroke();
  // Row of Song tile ends (瓦当)
  for (let x = CHIM.cx - CHIM.rx + 12; x < CHIM.cx + CHIM.rx; x += 18) {
    const uy = CHIM.cy + 20 + Math.sqrt(Math.max(0, 1 - ((x - CHIM.cx) / CHIM.rx) ** 2)) * CHIM.ry;
    ctx.fillStyle = '#4e5a5a';
    ctx.beginPath();
    ctx.arc(x, uy - 2, 7.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK_DEEP;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // Subtle dark timber lintel band at bottom of crown
  ctx.fillStyle = '#2d241d';
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.faceBottom - 12, CHIM.rx * 2, 12);
  ctx.restore();

  ctx.strokeStyle = INK_DEEP;
  ctx.lineWidth = 2.8;
  ctx.stroke(P.frontFace);

  // Graceful Song upturned flying eave tips (飞檐翘角) at both crown corners
  for (const s of [-1, 1]) {
    const ex = CHIM.cx + s * CHIM.rx;
    ctx.fillStyle = '#3c4648';
    ctx.beginPath();
    ctx.moveTo(ex - s * 22, CHIM.cy + 4);
    ctx.quadraticCurveTo(ex + s * 6, CHIM.cy + 2, ex + s * 20, CHIM.cy - 22);
    ctx.quadraticCurveTo(ex + s * 4, CHIM.cy + 16, ex - s * 22, CHIM.cy + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK_DEEP;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Snow highlight kissing the upturned tip
    ctx.strokeStyle = PAPER_HI;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - s * 14, CHIM.cy + 3);
    ctx.quadraticCurveTo(ex + s * 6, CHIM.cy + 1, ex + s * 18, CHIM.cy - 20);
    ctx.stroke();
  }

  // Organic scalloped snowdrifts banked softly against the chimney base (no flat ovals!)
  for (const [bx, w, h, dir] of [
    [CH.cx - CH.outerW * 0.5, 58, 22, -1],
    [CH.cx + CH.outerW * 0.5, 48, 19, 1],
  ]) {
    const gy = roofYAt(bx) + 18;
    const far = bx + dir * w;
    const near = bx - dir * 2;
    const driftP = new Path2D();
    driftP.moveTo(far, gy + 4);
    driftP.bezierCurveTo(far - dir * w * 0.25, gy - h * 0.55, bx + dir * w * 0.45, gy - h * 0.65, bx + dir * w * 0.34, gy - h * 0.85);
    driftP.bezierCurveTo(bx + dir * w * 0.22, gy - h * 1.15, near + dir * 4, gy - h * 1.05, near, gy - h * 0.9);
    driftP.lineTo(near, gy + 8);
    driftP.quadraticCurveTo((far + near) * 0.5, gy + 12, far, gy + 4);
    driftP.closePath();
    const dg = ctx.createLinearGradient(0, gy - h, 0, gy + 10);
    dg.addColorStop(0, PAPER_HI);
    dg.addColorStop(0.75, '#e2dccb');
    dg.addColorStop(1, 'rgba(226, 220, 203, 0)');
    ctx.fillStyle = dg;
    ctx.fill(driftP);
    ctx.strokeStyle = 'rgba(46, 54, 56, 0.52)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(far, gy + 3);
    ctx.bezierCurveTo(far - dir * w * 0.25, gy - h * 0.55, bx + dir * w * 0.45, gy - h * 0.65, bx + dir * w * 0.34, gy - h * 0.85);
    ctx.bezierCurveTo(bx + dir * w * 0.22, gy - h * 1.15, near + dir * 4, gy - h * 1.05, near, gy - h * 0.9);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// Santa Material — Song Ink Calligraphy & Pale Mineral Cinnabar Wash (朱砂淡彩)
// ---------------------------------------------------------------------------
const WISPY_BEARD = (() => {
  const p = new Path2D();
  p.moveTo(-36, 4);  p.bezierCurveTo(-40, 44, -30, 74, -14, 102);
  p.moveTo(-18, 24); p.bezierCurveTo(-20, 62, -10, 90, 4, 114);
  p.moveTo(4, 34);   p.bezierCurveTo(6, 70, 14, 94, 22, 114);
  p.moveTo(26, 36);  p.bezierCurveTo(32, 66, 38, 86, 32, 104);
  p.moveTo(48, 34);  p.bezierCurveTo(56, 54, 54, 72, 46, 86);
  return p;
})();

const INK_SKIP = new Set(['cheek', 'mouth', 'buckleHole', 'mustache', 'nose', 'brow', 'ear', 'face', 'buckle', 'soleFront', 'soleBack']);

const SANTA_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 15,
  blur: 10,
  line: INK,
  lineW: 2.6,
  slots: {
    coat: { fill: '#be463a', shade: CINNABAR_D, light: 'rgba(248, 232, 214, 0.42)' },
    sleeve: { fill: '#be463a', shade: CINNABAR_D, light: 'rgba(248, 232, 214, 0.38)' },
    sleeveBack: { fill: '#8e3028', shade: '#4e1410' },
    hat: { fill: '#be463a', shade: CINNABAR_D, light: 'rgba(248, 232, 214, 0.38)' },
    pants: { fill: '#3d4a50', shade: '#1e262a', light: 'rgba(216, 224, 222, 0.25)' },
    pantsBack: { fill: '#2c363a', shade: '#161c1e' },
    fur: { fill: PAPER_HI, shade: '#b5beb9', light: 'rgba(255, 252, 244, 0.9)' },
    furBack: { fill: '#d6d4c6', shade: '#969e9a' },
    beard: { fill: '#f8f4e8', shade: '#b6c0bc', light: 'rgba(255, 253, 248, 0.92)', shadeOff: 11 },
    skin: { fill: '#efd2b4', shade: '#c49878', light: 'rgba(252, 244, 230, 0.65)' },
    cheek: { fill: 'rgba(196, 78, 68, 0.36)', line: null },
    nose: { fill: '#df9480', shade: '#b26252', light: 'rgba(252, 234, 220, 0.78)', shadeOff: 6 },
    mouth: { fill: '#7a2822', line: null },
    eye: { fill: INK_DEEP },
    boot: { fill: '#2a2e30', shade: '#141718', light: 'rgba(210, 218, 218, 0.26)' },
    bootTop: { fill: JADE, shade: '#28423e' },
    sole: { fill: '#e6dfd0', shade: '#aeb4ac', line: INK, lineW: 2 },
    mitten: { fill: JADE, shade: '#26423d', light: 'rgba(220, 242, 234, 0.36)' },
    mittenBack: { fill: '#34564f', shade: '#1c322e' },
    belt: { fill: '#252a2c', shade: '#141718' },
    buckle: { fill: GOLD_TEA, shade: '#8d6424', light: 'rgba(252, 240, 200, 0.85)', shadeOff: 5 },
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
        // Song ink-portrait eye: graceful tapered brush lid + warm sclera + expressive dark iris
        ctx.fillStyle = PAPER_HI;
        ctx.beginPath();
        ctx.moveTo(-8.5, 1.5);
        ctx.quadraticCurveTo(0, -8 * o, 9.5, -0.5);
        ctx.quadraticCurveTo(0, 6.5 * o, -8.5, 1.5);
        ctx.fill();
        ctx.fillStyle = INK_DEEP;
        ctx.beginPath();
        ctx.ellipse(2, -0.2, 4.4, 5.8 * o, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = PAPER_HI;
        ctx.beginPath();
        ctx.arc(3.3, -2.2 * o, 1.5, 0, TAU);
        ctx.fill();
        // Tapered calligraphic upper brush stroke
        ctx.strokeStyle = INK_DEEP;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-10, 2.5);
        ctx.quadraticCurveTo(0, -9 * o, 11, -2);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-7, 3.5);
        ctx.quadraticCurveTo(0, 6.5 * o, 8, 1.5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = INK_DEEP;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-8.5, 3);
          ctx.quadraticCurveTo(0, -7.5, 9, 2.5);
        } else {
          ctx.moveTo(-8, 1);
          ctx.quadraticCurveTo(0, 4.8, 8.5, 0);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    if (INK_SKIP.has(name)) return;
    // Varying-weight calligraphic brush outline: thicker ink accent on shadow side (-LIGHT)
    if (part.r > 13) {
      ctx.save();
      if (part.clip) ctx.clip(S.parts[part.clip].path);
      ctx.strokeStyle = 'rgba(23, 25, 26, 0.88)';
      ctx.lineWidth = name === 'torso' || name === 'hat' ? 2.8 : 2.1;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(shiftPath(part.path, -LIGHT.x * 1.9, -LIGHT.y * 1.9));
      ctx.restore();
    }

    if (name === 'torso') {
      // Expressive ink drapery brush folds on the Song scholar-style cinnabar robe
      ctx.save();
      ctx.clip(part.path);
      ctx.transform(S.torsoM.a, S.torsoM.b, S.torsoM.c, S.torsoM.d, S.torsoM.e, S.torsoM.f);
      ctx.strokeStyle = 'rgba(34, 24, 24, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-48, -138); ctx.bezierCurveTo(-58, -94, -52, -52, -38, -22);
      ctx.moveTo(-18, -142); ctx.bezierCurveTo(-12, -98, -2, -62, 16, -34);
      ctx.moveTo(-46, 2);    ctx.quadraticCurveTo(-10, 18, 28, 12);
      ctx.stroke();
      ctx.restore();
    } else if (name === 'armFront' || name === 'armBack') {
      // Calligraphic sleeve wrinkle strokes
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(34, 24, 24, 0.48)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(part.c.x - 18, part.c.y - 12);
      ctx.quadraticCurveTo(part.c.x + 2, part.c.y + 8, part.c.x + 20, part.c.y - 4);
      ctx.moveTo(part.c.x - 12, part.c.y + 12);
      ctx.quadraticCurveTo(part.c.x + 6, part.c.y + 22, part.c.x + 22, part.c.y + 10);
      ctx.stroke();
      ctx.restore();
    } else if (name === 'beard') {
      // Flowing wispy calligraphy ink strokes (游丝描) across the white beard
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(42, 48, 50, 0.58)';
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.strokeStyle = 'rgba(72, 82, 84, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke(xf(WISPY_BEARD, S.headM));
      ctx.restore();
    } else if (name === 'mustache') {
      ctx.save();
      ctx.clip(part.path);
      ctx.transform(S.headM.a, S.headM.b, S.headM.c, S.headM.d, S.headM.e, S.headM.f);
      ctx.strokeStyle = 'rgba(42, 48, 50, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(30, 18); ctx.quadraticCurveTo(50, 14, 70, 9);
      ctx.moveTo(34, 25); ctx.quadraticCurveTo(52, 26, 68, 19);
      ctx.moveTo(2, 20);  ctx.quadraticCurveTo(14, 20, 26, 22);
      ctx.stroke();
      ctx.restore();
    } else if (name === 'bootFront' || name === 'bootBack') {
      // Subtle traditional Chinese cloud-toe scroll highlight (云头履)
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(232, 226, 210, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(part.c.x + 22, part.c.y + 4, 8, PI * 0.9, PI * 1.9);
      ctx.stroke();
      ctx.restore();
    }
  },
};

// ---------------------------------------------------------------------------
// Gift: Song Celadon-Brocade & Cinnabar Lacquer Parcel with Plum Motif
// ---------------------------------------------------------------------------
const GIFT_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 8,
  blur: 5,
  line: INK,
  lineW: 2.6,
  slots: {
    box: { fill: '#94afa8', shade: '#4e6c68', light: 'rgba(244, 242, 232, 0.55)' },
    boxTop: { fill: '#b5cbc4', shade: '#688680' },
    boxSide: { fill: '#5d7a76', shade: '#334846' },
    ribbon: { fill: CINNABAR, shade: CINNABAR_D },
    bow: { fill: CINNABAR, shade: CINNABAR_D, light: 'rgba(248, 188, 168, 0.55)' },
  },
  paintPart(ctx, name, part, spec, G) {
    if (name !== 'front') return false;
    paintPath(ctx, part.path, spec, GIFT_MAT, part);
    ctx.save();
    ctx.clip(part.path);
    ctx.transform(G.m.a, G.m.b, G.m.c, G.m.d, G.m.e, G.m.f);
    // Tiny painted winter plum blossom sprig on the celadon brocade gift box
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-30, 18); ctx.quadraticCurveTo(-18, 6, -12, -10);
    ctx.stroke();
    drawPlumBlossom(ctx, -20, 6, 5.5, 0.4, CINNABAR, 0.92);
    drawPlumBlossom(ctx, 16, -10, 5.2, 1.2, CINNABAR, 0.92);
    ctx.restore();
    return true;
  },
};

// ---------------------------------------------------------------------------
// Sack: Song Traditional Hemp Cloth Bundle (粗布包袱)
// ---------------------------------------------------------------------------
const SACK_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 22,
  blur: 14,
  line: INK,
  lineW: 3,
  fold: { color: 'rgba(38, 42, 42, 0.55)', width: 3.2 },
  slots: {
    body: { fill: '#c9b998', shade: '#7d725c', light: 'rgba(248, 242, 226, 0.5)' },
    frill: { fill: '#d6c8aa', shade: '#8d8169' },
    tie: { fill: '#334a58', shade: '#1b2832' },
    patch: { fill: '#6e8a84', shade: '#3c5450' },
  },
};

function drawSongSack(ctx) {
  const sx = STAGE.sack.x;
  const sy = roofYAt(sx) + 12;
  contactShadow(ctx, sx + 6, sy + 2, 102, 17, '26,32,34', 0.42);
  const sack = buildSack(sx, sy, 1.0);
  paintSack(ctx, sack, SACK_MAT);
  // Expressive brush-ink dry crease accent + trailing cloth knot & jade tassel
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.stroke(shiftPath(sack.body.path, -LIGHT.x * 1.8, -LIGHT.y * 1.8));
  // Flowing cloth sash tails hanging from the neck tie
  ctx.fillStyle = '#334a58';
  ctx.beginPath();
  ctx.moveTo(sx + 18, sy - 144);
  ctx.quadraticCurveTo(sx + 46, sy - 122, sx + 38, sy - 86);
  ctx.lineTo(sx + 24, sy - 92);
  ctx.quadraticCurveTo(sx + 28, sy - 118, sx + 10, sy - 140);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Small red-cinnabar silk tassel & jade bead on tie
  ctx.fillStyle = JADE;
  ctx.beginPath();
  ctx.arc(sx + 18, sy - 140, 6.5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Impact FX: Swirling Vermilion Plum Blossoms + Ink-Wash Halo Ring + Warm Gold Mist
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  const a = pose.impactAge;
  if (a < 0 || a > 0.8) return;
  const k = clamp(a / 0.65);

  // Warm tea-gold mist wash on xuan paper (multiply so it glows richly on light paper!)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const ga = Math.pow(1 - k, 1.4) * clamp(a * 28);
  const mg = ctx.createRadialGradient(CHIM.cx, CHIM.cy - 80, 12, CHIM.cx, CHIM.cy - 80, 320);
  mg.addColorStop(0, `rgba(232, 168, 66, ${0.72 * ga})`);
  mg.addColorStop(0.55, `rgba(210, 108, 64, ${0.28 * ga})`);
  mg.addColorStop(1, 'rgba(232, 168, 66, 0)');
  ctx.fillStyle = mg;
  ctx.fillRect(CHIM.cx - 320, CHIM.cy - 400, 640, 640);
  ctx.restore();

  // Soft ink-wash vertical rising mist veil + golden inner core
  const beamK = impactK(pose, 0.48);
  if (beamK >= 0) {
    const ba = Math.pow(1 - beamK, 1.5) * clamp(beamK * 14);
    const bh = 460 * (0.5 + 0.5 * Math.sqrt(beamK));
    const bw = 185 * (0.75 + 0.45 * beamK);
    ctx.save();
    const bg2 = ctx.createLinearGradient(0, CHIM.cy + 10, 0, CHIM.cy - bh);
    bg2.addColorStop(0, `rgba(248, 210, 122, ${0.65 * ba})`);
    bg2.addColorStop(0.45, `rgba(184, 55, 43, ${0.22 * ba})`);
    bg2.addColorStop(1, 'rgba(248, 210, 122, 0)');
    ctx.fillStyle = bg2;
    ctx.beginPath();
    ctx.moveTo(CHIM.cx - CHIM.ox, CHIM.cy + 10);
    ctx.lineTo(CHIM.cx - bw * 0.5, CHIM.cy - bh);
    ctx.lineTo(CHIM.cx + bw * 0.5, CHIM.cy - bh);
    ctx.lineTo(CHIM.cx + CHIM.ox, CHIM.cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Ink-wash halo rings (outer brushed ink ring + inner vermilion-gold ring)
  shockRing(ctx, pose, 'rgba(34, 42, 44, 0.78)', { rx: 290, ry: 64, width: 11, dur: 0.48 });
  shockRing(ctx, pose, 'rgba(184, 55, 43, 0.88)', { rx: 220, ry: 48, width: 6, delay: 0.05, dur: 0.44 });
  shockRing(ctx, pose, 'rgba(216, 162, 72, 0.90)', { rx: 160, ry: 36, width: 4, delay: 0.10, dur: 0.40 });

  // Rising poetic ink-brush circular halo (水墨飞白晕环)
  const hk = impactK(pose, 0.54);
  if (hk >= 0) {
    const e = 1 - Math.pow(1 - clamp(hk * 1.4), 3);
    const ha = Math.pow(1 - hk, 1.35) * clamp(hk * 18);
    ctx.save();
    ctx.strokeStyle = `rgba(38, 46, 48, ${0.42 * ha})`;
    ctx.lineWidth = 7 * (1 - hk * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(CHIM.cx, CHIM.cy - 34 - e * 85, 55 + 95 * e, PI * 0.92, PI * 2.08);
    ctx.stroke();
    ctx.strokeStyle = `rgba(184, 55, 43, ${0.52 * ha})`;
    ctx.lineWidth = 3 * (1 - hk * 0.4);
    ctx.beginPath();
    ctx.arc(CHIM.cx, CHIM.cy - 28 - e * 70, 38 + 68 * e, PI * 1.0, PI * 2.0);
    ctx.stroke();
    ctx.restore();
  }

  // Soft ink-and-gold smoke puff
  puff(ctx, pose, '118,128,126', { alpha: 0.34, count: 6, seed: 1170 });

  // Swirling vermilion plum blossom flowers & petals (红梅花瓣)
  burst(
    ctx,
    pose,
    1181,
    30,
    (c, x, y, s, al, i, rnd, kk) => {
      if (i % 3 === 0) {
        drawPlumBlossom(c, x, y, s * 0.85, kk * 4.5 + i, CINNABAR, al);
      } else {
        drawPlumPetal(c, x, y, s * 0.92, kk * 7.2 + i * 1.4, al, i % 2 ? CINNABAR_L : CINNABAR);
      }
    },
    { speed: [290, 620], spread: 1.15, gravity: 260, size: [12, 21], dur: 0.76 }
  );

  // Expressive flying ink-splash droplets (飞墨点) + gold specks
  burst(
    ctx,
    pose,
    1185,
    20,
    (c, x, y, s, al, i) => {
      c.fillStyle = i % 3 === 0
        ? `rgba(216, 162, 72, ${al * 0.92})`
        : `rgba(34, 38, 40, ${al * 0.82})`;
      c.beginPath();
      c.arc(x, y, s * 0.34, 0, TAU);
      c.fill();
    },
    { speed: [260, 560], spread: 1.25, gravity: 520, size: [7, 14], dur: 0.62 }
  );
}

// ---------------------------------------------------------------------------
// Soft Ink-Paper Snow & Foreground Plum Bough Depth
// ---------------------------------------------------------------------------
function drawInkSnow(ctx, t, layer) {
  drift(
    ctx,
    t,
    {
      seed: 1190 + layer,
      count: layer === 2 ? 9 : 34,
      x0: 80,
      x1: 1020,
      y0: 280,
      y1: 1850,
      vy: 30 + layer * 34,
      vx: -14 - layer * 6,
      sway: 20 + layer * 14,
      size: layer === 2 ? [9, 15] : [2.4 + layer * 1.2, 4.4 + layer * 1.6],
    },
    (c, x, y, s, i) => {
      if (layer === 2 && i % 3 === 0) {
        // Near blurred drifting red plum petal
        c.save();
        c.filter = 'blur(3px)';
        drawPlumPetal(c, x, y, s * 1.1, t * 1.4 + i, 0.85, CINNABAR_L);
        c.restore();
      } else if (layer === 2) {
        c.save();
        c.filter = 'blur(2.5px)';
        c.fillStyle = 'rgba(252, 249, 240, 0.86)';
        c.beginPath();
        c.arc(x, y, s * 0.65, 0, TAU);
        c.fill();
        c.restore();
      } else {
        // Xuan-paper white snow flake with tiny ink ring on mid layer so it reads over pale mist!
        c.fillStyle = 'rgba(252, 250, 244, 0.92)';
        c.beginPath();
        c.arc(x, y, s, 0, TAU);
        c.fill();
        if (layer === 1) {
          c.strokeStyle = 'rgba(72, 82, 84, 0.28)';
          c.lineWidth = 0.9;
          c.stroke();
        }
      }
    }
  );
}

function drawForegroundPlum(ctx, t) {
  // Soft out-of-focus dark ink plum twig with vivid red blossoms peeking into visible lower-left foreground
  ctx.save();
  ctx.filter = 'blur(4px)';
  const sw = Math.sin(t * 0.75) * 4;
  ctx.strokeStyle = INK_DEEP;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(120, 1755);
  ctx.quadraticCurveTo(230, 1655 + sw, 355, 1685 + sw * 1.3);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(228, 1676 + sw * 0.6);
  ctx.lineTo(282, 1612 + sw);
  ctx.stroke();
  drawPlumBlossom(ctx, 282, 1612 + sw, 20, 0.5, CINNABAR, 0.92);
  drawPlumBlossom(ctx, 344, 1682 + sw * 1.2, 18, 1.4, CINNABAR_L, 0.9);
  drawPlumBlossom(ctx, 204, 1692 + sw * 0.4, 16, 2.2, CINNABAR, 0.88);
  ctx.filter = 'none';
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Screen-Space Overlay: Aged Song Silk Scroll Mounting + Authentic Vermilion Seal Stamps
// ---------------------------------------------------------------------------
function drawSealStamp(g, x, y, w, h, variant = 'bing') {
  g.save();
  g.translate(x, y);
  // Hand-stamped cinnabar ink red square with subtle carved organic imperfections
  g.fillStyle = 'rgba(182, 42, 34, 0.90)';
  g.beginPath();
  g.roundRect(0, 0, w, h, 4);
  g.fill();

  // Carved seal-script strokes (白文 / 篆书 style)
  g.strokeStyle = PAPER_HI;
  g.lineWidth = 2.6;
  g.lineCap = 'square';
  g.lineJoin = 'miter';
  g.strokeRect(4, 4, w - 8, h - 8);

  g.lineWidth = 2.4;
  if (variant === 'bing') {
    // Stylized seal-script double "丙丙" stacked side-by-side in classic square chop
    const half = (w - 14) / 2;
    for (let k = 0; k < 2; k++) {
      const ox = 8 + k * (half + 2);
      const oy = 9;
      const cw = half - 4;
      const ch = h - 18;
      // Top bar
      g.beginPath();
      g.moveTo(ox, oy + 2); g.lineTo(ox + cw, oy + 2);
      // Outer arch frame
      g.moveTo(ox + 1, oy + ch); g.lineTo(ox + 1, oy + 9); g.lineTo(ox + cw - 1, oy + 9); g.lineTo(ox + cw - 1, oy + ch);
      // Center vertical stem + inner flared strokes of 丙
      g.moveTo(ox + cw * 0.5, oy + 2); g.lineTo(ox + cw * 0.5, oy + ch * 0.62);
      g.moveTo(ox + cw * 0.5, oy + ch * 0.52); g.lineTo(ox + 3.5, oy + ch - 2);
      g.moveTo(ox + cw * 0.5, oy + ch * 0.52); g.lineTo(ox + cw - 3.5, oy + ch - 2);
      g.stroke();
    }
  } else {
    // Rectangular Song leisure seal (岁朝 / 寒梅 stylized seal script)
    const ox = 8;
    const cw = w - 16;
    g.beginPath();
    // Upper glyph motif
    g.moveTo(ox, 12); g.lineTo(ox + cw, 12);
    g.moveTo(ox + cw * 0.5, 8); g.lineTo(ox + cw * 0.5, 34);
    g.moveTo(ox + 2, 22); g.lineTo(ox + cw - 2, 22);
    g.moveTo(ox + 3, 22); g.lineTo(ox + 3, 34);
    g.moveTo(ox + cw - 3, 22); g.lineTo(ox + cw - 3, 34);
    // Lower glyph motif
    g.moveTo(ox, 44); g.lineTo(ox + cw, 44);
    g.moveTo(ox + 3, 44); g.lineTo(ox + 3, h - 10); g.lineTo(ox + cw - 3, h - 10); g.lineTo(ox + cw - 3, 44);
    g.moveTo(ox + 3, 56); g.lineTo(ox + cw - 3, 56);
    g.stroke();
  }

  // Tiny authentic stone-grain paper flecks breaking the red ink slightly
  const rnd = mulberry32(variant === 'bing' ? 1198 : 1199);
  g.fillStyle = 'rgba(232, 226, 210, 0.55)';
  for (let i = 0; i < 24; i++) {
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.2, 1 + rnd() * 1.8);
  }
  g.restore();
}

const scrollOverlay = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // Aged Song silk brocade scroll border (28px left/right, 62px top — well above badge!, 62px bottom)
  const L = 28;
  const T = 62;
  const B = 62;

  const drawSilkRect = (x, y, w, h) => {
    const sg = g.createLinearGradient(x, y, x + w, y + h);
    sg.addColorStop(0, '#cfc5aa');
    sg.addColorStop(0.5, '#dfd6be');
    sg.addColorStop(1, '#c2b698');
    g.fillStyle = sg;
    g.fillRect(x, y, w, h);
    // Subtle woven silk brocade diamond sheen
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.strokeStyle = 'rgba(130, 114, 82, 0.16)';
    g.lineWidth = 1;
    const step = 18;
    for (let u = x - h; u < x + w + h; u += step) {
      g.beginPath();
      g.moveTo(u, y); g.lineTo(u + h, y + h);
      g.moveTo(u + h, y); g.lineTo(u, y + h);
      g.stroke();
    }
    g.restore();
  };

  drawSilkRect(0, 0, W, T);
  drawSilkRect(0, H - B, W, B);
  drawSilkRect(0, T, L, H - T - B);
  drawSilkRect(W - L, T, L, H - T - B);

  // Classic Song inner silk mounting fillets (金线锦边)
  g.strokeStyle = '#9a8356';
  g.lineWidth = 3;
  g.strokeRect(L, T, W - L * 2, H - T - B);
  g.strokeStyle = 'rgba(54, 48, 38, 0.65)';
  g.lineWidth = 1.5;
  g.strokeRect(L + 5, T + 5, W - (L + 5) * 2, H - T - B - 10);

  // Subtle vertical poetic title colophon in upper-right margin + authentic vermilion seal chop
  g.save();
  g.fillStyle = 'rgba(38, 42, 42, 0.76)';
  g.font = '500 28px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = ['宣', '和', '雪', '夜'];
  chars.forEach((chStr, idx) => {
    g.fillText(chStr, W - 78, 128 + idx * 34);
  });
  g.restore();

  // Primary square vermilion artist seal stamp (丙丙) right below the colophon
  drawSealStamp(g, W - 104, 266, 52, 52, 'bing');

  // Secondary lower-left leisure seal stamp (闲章)
  drawSealStamp(g, 52, H - 156, 38, 72, 'leisure');

  // Gentle scroll-edge warm patina vignette
  const vig = g.createRadialGradient(W * 0.5, H * 0.5, H * 0.30, W * 0.5, H * 0.5, H * 0.78);
  vig.addColorStop(0, 'rgba(130, 108, 72, 0)');
  vig.addColorStop(1, 'rgba(110, 88, 54, 0.24)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);

  return c;
});

// ---------------------------------------------------------------------------
// Exported Era Object
// ---------------------------------------------------------------------------
export const SONG_INK = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bg(), 0, 0);

    drawInkSnow(ctx, t, 0);
    drawChimneyBack(ctx, t, pose);
    drawSongSack(ctx);
    santaGroundShadows(ctx, pose, roofYAt, '28,34,36', 0.36);

    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Unify Santa onto the xuan rice paper + moonlit paper rim + warm lantern bounce wash
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).xuan, 'multiply', 0.38, [200, 620, 760, 760]);
    maskRim(ctx, mask, LIGHT, 5, PAPER_HI, 0.62, 'source-over');
    const imp = impactK(pose, 0.55);
    maskWash(
      ctx,
      mask,
      CH.cx - 18,
      CH.topY - 14,
      330,
      '236,176,78',
      0.26 + (imp >= 0 ? (1 - imp) * 0.5 : 0),
      'multiply'
    );

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawInkSnow(ctx, t, 1);
    drawInkSnow(ctx, t, 2);
    drawForegroundPlum(ctx, t);
  },

  overlay(ctx, pose) {
    // Subtle full-scroll xuan paper grain unification
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = pats(ctx).xuan;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.drawImage(scrollOverlay(), 0, 0);
    impactFlash(ctx, pose, '252,226,162', 0.12, 0.12);
  },
};

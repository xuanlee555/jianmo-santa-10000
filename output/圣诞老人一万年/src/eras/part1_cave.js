// ERA 0: BC 8000 — Stone Age cave painting (ochre / hematite / charcoal on firelit rock)

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32, fbm } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, shiftPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, lightWash, rimLight, impactBeam, shockRing, burst, puff, impactK, impactFlash } from '../fx.js';
import { makeCanvas, lazy, pixelTile, grainTile, charcoalTile, roofArea, roughStroke, texturePass, castSantaShadow, drift, blobPath, polyPath, cleanSilhouette, multiplyAtop, silMask, maskTexture, maskWash, maskRim, CH, PI, TAU } from './part1_common.js';

const FIRE = { x: 175, y: 1690 };            // campfire (near foreground, lower-left)
const LIGHT = { x: -0.72, y: 0.69 };         // toward the fire (below-left)

const OCHRE = '#a8381c';
const CHAR = 'rgba(28, 14, 8, 1)';

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------
const rockTex = lazy(() => {
  // relief-shaded limestone, generated at 1/3 res
  const w = 360, h = 640;
  const hm = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.016, y * 0.016, 801, 5);
      const r = fbm(x * 0.05 + 3, y * 0.05, 811, 3);
      hm[y * w + x] = n * 0.8 + r * 0.25 + Math.sin(y * 0.05 + n * 6) * 0.03;
    }
  }
  return pixelTile(w, h, (x, y) => {
    const i = y * w + x;
    const hx = hm[Math.min(w - 1, x + 1) + y * w] - hm[Math.max(0, x - 1) + y * w];
    const hy = hm[x + Math.min(h - 1, y + 1) * w] - hm[x + Math.max(0, y - 1) * w];
    const relief = (-hx * LIGHT.x - hy * LIGHT.y) * 9; // lit from below-left
    const v = clamp(0.5 + (hm[i] - 0.55) * 0.9 + relief);
    const warm = fbm(x * 0.01, y * 0.01, 829, 2);
    return [
      Math.round(70 + v * 150 + warm * 18),
      Math.round(42 + v * 104 + warm * 6),
      Math.round(26 + v * 66),
      255,
    ];
  });
});

const grain = lazy(() => grainTile(843, 256, 90));
const charTex = lazy(() => charcoalTile(857, [24, 12, 6]));
let PAT = null;
function pats(ctx) {
  if (!PAT) {
    PAT = {
      grain: ctx.createPattern(grain(), 'repeat'),
      char: ctx.createPattern(charTex(), 'repeat'),
    };
  }
  return PAT;
}

// ---------------------------------------------------------------------------
// Cave art motifs (drawn into an "art" layer, then worn + multiplied onto rock)
// ---------------------------------------------------------------------------
function handPath(x, y, s, rot) {
  const p = new Path2D();
  const m = new DOMMatrix().translate(x, y).rotate((rot * 180) / PI).scale(s);
  const h = new Path2D();
  h.ellipse(0, 14, 19, 22, 0, 0, TAU);
  const fingers = [[-17, 2, -27, -22, 6.5], [-8, -6, -11, -42, 6.5], [1, -8, 2, -48, 7], [10, -6, 14, -42, 6.5], [18, 8, 32, -10, 6.5]];
  for (const [x0, y0, x1, y1, r] of fingers) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const nx = -Math.sin(a) * r;
    const ny = Math.cos(a) * r;
    h.moveTo(x0 + nx, y0 + ny);
    h.lineTo(x1 + nx, y1 + ny);
    h.arc(x1, y1, r, a + PI / 2, a - PI / 2, true);
    h.lineTo(x0 - nx, y0 - ny);
    h.closePath();
  }
  p.addPath(h, m);
  return p;
}

function stencilHand(g, x, y, s, rot, rgb) {
  const sp = g.createRadialGradient(x, y - 6 * s, 10 * s, x, y - 6 * s, 82 * s);
  sp.addColorStop(0, `rgba(${rgb},0.95)`);
  sp.addColorStop(0.55, `rgba(${rgb},0.6)`);
  sp.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = sp;
  g.fillRect(x - 90 * s, y - 100 * s, 180 * s, 190 * s);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fill(handPath(x, y, s, rot));
  g.restore();
}

function bisonPath() {
  const p = new Path2D();
  p.moveTo(-112, -4);
  p.bezierCurveTo(-100, -46, -40, -58, 0, -70);
  p.bezierCurveTo(30, -92, 74, -78, 92, -44);
  p.bezierCurveTo(108, -24, 124, 2, 122, 24);
  p.bezierCurveTo(116, 40, 98, 40, 86, 30);
  p.bezierCurveTo(70, 46, 40, 52, 20, 48);
  p.bezierCurveTo(-20, 54, -70, 50, -96, 40);
  p.bezierCurveTo(-118, 30, -122, 14, -112, -4);
  p.closePath();
  return p;
}

function drawBison(g, x, y, s, flip, seed) {
  const rnd = mulberry32(seed);
  g.save();
  g.translate(x, y);
  g.scale(s * flip, s);
  const body = bisonPath();
  // legs
  g.strokeStyle = 'rgba(30,14,8,0.92)';
  g.lineCap = 'round';
  const legs = [[-84, 34, -92, 104], [-60, 40, -54, 108], [52, 40, 46, 104], [74, 30, 86, 98]];
  for (const [a, b, c, d] of legs) {
    g.lineWidth = 14;
    g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2 + 6, (b + d) / 2, c, d); g.stroke();
  }
  // red ochre body with soft-edged hematite shading
  g.fillStyle = 'rgba(172, 58, 28, 0.95)';
  g.fill(body);
  g.save();
  g.clip(body);
  g.fillStyle = 'rgba(110, 30, 14, 0.8)';
  g.beginPath(); g.ellipse(-30, 40, 110, 26, 0, 0, TAU); g.fill();
  // black mane / hump
  g.fillStyle = 'rgba(26, 12, 6, 0.95)';
  g.beginPath(); g.ellipse(40, -54, 70, 34, 0.2, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(100, 0, 26, 36, -0.2, 0, TAU); g.fill();
  // bare-rock highlights (unpainted)
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.beginPath(); g.ellipse(-40, -10, 30, 12, -0.2, 0, TAU); g.fill();
  g.restore();
  // charcoal outline + horns + tail
  g.strokeStyle = 'rgba(24, 12, 6, 0.95)';
  g.lineWidth = 6;
  g.stroke(body);
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(96, -40); g.quadraticCurveTo(116, -62, 104, -82); g.stroke();
  g.beginPath(); g.moveTo(-110, 0); g.quadraticCurveTo(-130, 20, -126, 50); g.stroke();
  // eye
  g.fillStyle = 'rgba(24, 12, 6, 1)';
  g.beginPath(); g.arc(106, 4, 4, 0, TAU); g.fill();
  // little hairy strokes
  g.lineWidth = 2.5;
  for (let i = 0; i < 14; i++) {
    const px = -70 + rnd() * 120;
    const py = 40 + rnd() * 8;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px - 4, py + 10 + rnd() * 6); g.stroke();
  }
  g.restore();
}

function drawReindeer(g, x, y, s, flip, fill, antlers = true) {
  g.save();
  g.translate(x, y);
  g.scale(s * flip, s);
  const b = new Path2D();
  b.moveTo(-62, 0);
  b.bezierCurveTo(-50, -26, 10, -30, 40, -22);
  b.bezierCurveTo(52, -36, 64, -58, 76, -64);
  b.bezierCurveTo(88, -66, 100, -60, 104, -52);
  b.bezierCurveTo(96, -48, 86, -46, 80, -40);
  b.bezierCurveTo(74, -24, 66, -4, 56, 8);
  b.bezierCurveTo(30, 22, -30, 22, -56, 14);
  b.closePath();
  g.strokeStyle = 'rgba(28, 13, 7, 0.95)';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // legs (running)
  g.lineWidth = 6;
  const legs = [[-46, 12, -72, 48], [-34, 16, -30, 56], [36, 14, 62, 46], [48, 10, 46, 56]];
  for (const [a, c, d, e] of legs) { g.beginPath(); g.moveTo(a, c); g.lineTo((a + d) / 2 + 4, (c + e) / 2 + 4); g.lineTo(d, e); g.stroke(); }
  if (fill) { g.fillStyle = fill; g.fill(b); }
  g.lineWidth = 5;
  g.stroke(b);
  if (antlers) {
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(80, -60); g.quadraticCurveTo(66, -96, 40, -110);
    g.moveTo(70, -84); g.lineTo(84, -104);
    g.moveTo(58, -98); g.lineTo(62, -122);
    g.moveTo(86, -60); g.quadraticCurveTo(96, -92, 84, -118);
    g.moveTo(92, -86); g.lineTo(108, -98);
    g.stroke();
  } else {
    // bristly horse mane
    g.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      const mx = lerp(44, 80, u);
      const my = lerp(-26, -62, u);
      g.beginPath(); g.moveTo(mx, my); g.lineTo(mx - 6, my - 12); g.stroke();
    }
  }
  g.restore();
}

function spiral(g, x, y, turns, gap, w, color) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  for (let a = 0; a < turns * TAU; a += 0.15) {
    const r = 4 + a * gap;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.stroke();
}

function dots(g, pts, r, color, seed) {
  const rnd = mulberry32(seed);
  g.fillStyle = color;
  for (const [x, y] of pts) {
    g.beginPath(); g.ellipse(x, y, r * (0.8 + rnd() * 0.4), r * (0.75 + rnd() * 0.4), rnd() * 3, 0, TAU); g.fill();
  }
}

function buildArt() {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const R = '168, 56, 26';
  // Bison (left), facing right toward Santa
  drawBison(g, 278, 760, 0.95, 1, 11);
  // Reindeer herd pulling a little sled with a pointy-hat figure (top right)
  drawReindeer(g, 830, 760, 0.82, 1, 'rgba(176, 72, 32, 0.85)');
  drawReindeer(g, 770, 800, 0.78, 1, 'rgba(28, 13, 7, 0.55)');
  drawReindeer(g, 880, 815, 0.7, 1, null);
  // reins + sled + figure
  g.strokeStyle = 'rgba(28,13,7,0.9)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(720, 790); g.quadraticCurveTo(690, 800, 660, 812); g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(596, 848); g.lineTo(676, 848); g.quadraticCurveTo(694, 846, 698, 828); g.stroke();
  g.fillStyle = 'rgba(168, 56, 26, 0.9)';
  g.beginPath(); g.moveTo(604, 840); g.lineTo(668, 840); g.lineTo(664, 816); g.lineTo(606, 816); g.closePath(); g.fill();
  g.beginPath(); g.arc(640, 796, 15, 0, TAU); g.fill();                    // round belly
  g.beginPath(); g.moveTo(628, 772); g.lineTo(652, 772); g.lineTo(632, 742); g.closePath(); g.fill(); // pointy hat
  g.beginPath(); g.arc(640, 775, 8, 0, TAU); g.fillStyle = 'rgba(28,13,7,0.9)'; g.fill();
  g.strokeStyle = 'rgba(28,13,7,0.9)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(650, 792); g.lineTo(668, 806); g.stroke();
  // small horses frieze on the high sides (kept clear of badge/title center)
  drawReindeer(g, 250, 395, 0.55, 1, 'rgba(28, 13, 7, 0.75)', false);
  drawReindeer(g, 330, 420, 0.45, 1, 'rgba(176, 72, 32, 0.8)', false);
  drawReindeer(g, 860, 400, 0.55, -1, 'rgba(176, 72, 32, 0.8)', false);
  // hand stencils (negative) + positive charcoal hand
  stencilHand(g, 205, 1010, 1.05, -0.3, R);
  stencilHand(g, 905, 575, 0.95, 0.35, R);
  stencilHand(g, 186, 560, 0.85, -0.15, '40, 20, 12');
  g.fillStyle = 'rgba(32, 14, 8, 0.8)';
  g.fill(handPath(895, 960, 0.9, 0.25));
  // spirals & dot rows
  spiral(g, 930, 690, 3.2, 3.2, 5, `rgba(${R},0.85)`);
  spiral(g, 165, 880, 2.6, 3, 4, 'rgba(28,13,7,0.75)');
  const row = [];
  for (let i = 0; i < 9; i++) row.push([600 + i * 34, 900 + Math.sin(i * 0.8) * 8]);
  dots(g, row, 7, `rgba(${R},0.8)`, 3);
  const row2 = [];
  for (let i = 0; i < 7; i++) row2.push([150 + i * 30, 640 + i * 6]);
  dots(g, row2, 6, 'rgba(28,13,7,0.75)', 5);
  const grid = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) grid.push([410 + i * 26, 1010 + j * 24]);
  dots(g, grid, 6, `rgba(${R},0.7)`, 9);
  // faint tally marks very calm behind the title band
  g.strokeStyle = 'rgba(120, 50, 26, 0.25)';
  g.lineWidth = 4;
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(760 + i * 16, 520); g.lineTo(756 + i * 16, 566); g.stroke(); }

  // Age the paint: erase with noisy speckle mask
  g.globalCompositeOperation = 'destination-out';
  const wear = pixelTile(256, 256, (x, y) => {
    const n = fbm(x * 0.09, y * 0.09, 871, 3);
    const s = fbm(x * 0.4, y * 0.4, 877, 2);
    return [0, 0, 0, Math.round(clamp((n - 0.5) * 2.2 + (s - 0.55) * 1.6) * 255)];
  });
  g.fillStyle = g.createPattern(wear, 'repeat');
  g.fillRect(0, 0, W, H);
  return c;
}

// ---------------------------------------------------------------------------
// Static background (rock wall + paintings + side masses + mid shelf + ledge)
// ---------------------------------------------------------------------------
function ledgeY(x) {
  return roofYAt(x) - 4 + Math.sin(x * 0.045) * 4 + Math.cos(x * 0.13) * 2.5;
}

function ledgePath(off = 0) {
  const p = new Path2D();
  p.moveTo(-20, ledgeY(-20) + off);
  for (let x = -20; x <= W + 20; x += 12) p.lineTo(x, ledgeY(x) + off);
  p.lineTo(W + 20, H + 400);
  p.lineTo(-20, H + 400);
  p.closePath();
  return p;
}

const bg = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(rockTex(), 0, 0, W, H);
  // fine grain detail
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = g.createPattern(grain(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  // calcite flow streaks + iron-oxide stains + long cracks (rock character)
  const cr = mulberry32(833);
  g.save();
  g.filter = 'blur(6px)';
  for (let i = 0; i < 7; i++) {
    const x = 120 + cr() * 860;
    const y = 300 + cr() * 500;
    const sg0 = g.createLinearGradient(0, y, 0, y + 260);
    sg0.addColorStop(0, 'rgba(255, 236, 200, 0.16)');
    sg0.addColorStop(1, 'rgba(255, 236, 200, 0)');
    g.fillStyle = sg0;
    g.fillRect(x, y, 14 + cr() * 18, 260);
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(150, 50, 20, 0.12)';
    g.beginPath(); g.ellipse(100 + cr() * 880, 300 + cr() * 900, 60 + cr() * 90, 30 + cr() * 50, cr() * 3, 0, TAU); g.fill();
  }
  g.filter = 'none';
  g.restore();
  for (let i = 0; i < 9; i++) {
    let x = 100 + cr() * 880;
    let y = 280 + cr() * 900;
    const pts = [[x, y]];
    for (let s = 0; s < 7; s++) { x += (cr() - 0.5) * 50; y += 14 + cr() * 30; pts.push([x, y]); }
    g.strokeStyle = 'rgba(30, 14, 6, 0.5)';
    g.lineWidth = 2.4;
    g.beginPath(); pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
    g.strokeStyle = 'rgba(255, 210, 160, 0.22)';
    g.lineWidth = 1.5;
    g.beginPath(); pts.forEach(([a, b], k) => (k ? g.lineTo(a - 1.5, b + 2) : g.moveTo(a - 1.5, b + 2))); g.stroke();
  }

  // Paintings multiplied into the rock
  g.globalCompositeOperation = 'multiply';
  g.drawImage(buildArt(), 0, 0);
  g.globalCompositeOperation = 'source-over';

  // Baked fire falloff (warm near lower-left, dark up-right & top)
  const fl = g.createRadialGradient(FIRE.x, FIRE.y, 80, FIRE.x + 200, FIRE.y - 400, 1500);
  fl.addColorStop(0, 'rgba(255, 170, 80, 0.30)');
  fl.addColorStop(0.35, 'rgba(255, 140, 60, 0.08)');
  fl.addColorStop(0.7, 'rgba(30, 12, 6, 0.25)');
  fl.addColorStop(1, 'rgba(14, 6, 3, 0.72)');
  g.fillStyle = fl;
  g.fillRect(0, 0, W, H);

  // Side rock masses (mid layer framing): darker, rim-lit by fire
  const side = (pts, seed) => {
    const p = polyPath(pts);
    g.save();
    g.fillStyle = '#2c1709';
    g.fill(p);
    g.clip(p);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.8;
    g.drawImage(rockTex(), 0, 0, W, H);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.restore();
    g.save();
    g.strokeStyle = 'rgba(255, 150, 70, 0.45)';
    g.lineWidth = 5;
    g.filter = 'blur(3px)';
    g.stroke(p);
    g.filter = 'none';
    g.restore();
  };
  side([[0, 280], [120, 330], [150, 520], [128, 700], [162, 880], [140, 1060], [176, 1180], [150, 1340], [0, 1340]], 1);
  side([[W, 300], [970, 360], [944, 560], [966, 760], [938, 980], [960, 1130], [930, 1260], [W, 1300]], 2);
  // Stalagmite columns at both sides
  for (const [x, top, w0] of [[168, 1080, 46], [952, 1020, 40], [205, 1170, 26]]) {
    const base = ledgeY(x) + 6;
    const p = new Path2D();
    p.moveTo(x - w0, base);
    p.quadraticCurveTo(x - w0 * 0.4, top + 60, x - 4, top);
    p.quadraticCurveTo(x + 3, top - 6, x + 6, top + 4);
    p.quadraticCurveTo(x + w0 * 0.5, top + 60, x + w0, base);
    p.closePath();
    const sg = g.createLinearGradient(x - w0, 0, x + w0, 0);
    sg.addColorStop(0, '#c08048');
    sg.addColorStop(0.45, '#6a3a1c');
    sg.addColorStop(1, '#2a140a');
    g.fillStyle = sg;
    g.fill(p);
    g.strokeStyle = 'rgba(24,12,6,0.7)';
    g.lineWidth = 3;
    g.stroke(p);
  }

  // Mid shelf silhouette behind the ledge (depth), hazy
  g.save();
  const shelf = new Path2D();
  shelf.moveTo(-20, 1300);
  const rs = mulberry32(881);
  for (let x = -20; x <= W + 20; x += 40) shelf.lineTo(x, roofYAt(x) - 60 - Math.sin(x * 0.012 + 1) * 26 - rs() * 10);
  shelf.lineTo(W + 20, 1400); shelf.lineTo(-20, 1400); shelf.closePath();
  g.fillStyle = '#4a2814';
  g.fill(shelf);
  g.clip(shelf);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(rockTex(), 0, 200, W, H);
  g.globalCompositeOperation = 'source-over';
  g.restore();
  // little stalagmites on the shelf
  g.fillStyle = '#3a1e0e';
  for (let i = 0; i < 10; i++) {
    const x = 60 + i * 104 + rs() * 30;
    const by = roofYAt(x) - 50;
    const h = 20 + rs() * 46;
    g.beginPath(); g.moveTo(x - 12, by); g.quadraticCurveTo(x - 2, by - h * 0.6, x, by - h); g.quadraticCurveTo(x + 3, by - h * 0.6, x + 12, by); g.fill();
  }
  // warm smoky haze at the base of the wall
  const hz = g.createLinearGradient(0, 1050, 0, 1300);
  hz.addColorStop(0, 'rgba(150, 80, 40, 0)');
  hz.addColorStop(1, 'rgba(170, 92, 46, 0.35)');
  g.fillStyle = hz;
  g.fillRect(0, 1050, W, 260);

  // Ledge (foreground rock shelf = roof)
  const lp = ledgePath();
  g.save();
  g.clip(lp);
  const lg = g.createRadialGradient(FIRE.x, FIRE.y - 100, 60, FIRE.x + 200, FIRE.y - 200, 1000);
  lg.addColorStop(0, '#d8884a');
  lg.addColorStop(0.5, '#9a5a30');
  lg.addColorStop(1, '#5a3218');
  g.fillStyle = lg;
  g.fillRect(-20, 1100, W + 40, H);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(rockTex(), 0, 0, 360, 300, -20, 1100, W + 40, 900);
  g.fillStyle = g.createPattern(grain(), 'repeat');
  g.fillRect(0, 1100, W, H);
  g.globalCompositeOperation = 'source-over';
  // top surface (lit) band
  const top = new Path2D();
  top.moveTo(-20, ledgeY(-20));
  for (let x = -20; x <= W + 20; x += 12) top.lineTo(x, ledgeY(x));
  for (let x = W + 20; x >= -20; x -= 12) top.lineTo(x, ledgeY(x) + 34 + Math.sin(x * 0.07) * 5);
  top.closePath();
  const tg = g.createLinearGradient(0, 0, W, 0);
  tg.addColorStop(0, 'rgba(230, 150, 80, 0.75)');
  tg.addColorStop(0.6, 'rgba(180, 104, 56, 0.55)');
  tg.addColorStop(1, 'rgba(120, 64, 34, 0.5)');
  g.fillStyle = tg;
  g.fill(top);
  // strata lines on the face
  g.strokeStyle = 'rgba(20, 9, 4, 0.5)';
  g.lineWidth = 3;
  for (let k = 0; k < 9; k++) {
    g.beginPath();
    for (let x = -20; x <= W + 20; x += 20) {
      const y = ledgeY(x) + 60 + k * 58 + Math.sin(x * 0.01 + k * 1.7) * 14 + Math.sin(x * 0.05 + k) * 4;
      if (x === -20) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // cracks
  g.strokeStyle = 'rgba(16, 7, 3, 0.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    let x = rs() * W;
    let y = ledgeY(x) + 40 + rs() * 400;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 5; s++) { x += (rs() - 0.5) * 30; y += 10 + rs() * 22; g.lineTo(x, y); }
    g.stroke();
  }
  // darkening further down (fire light falls off)
  const ao = g.createLinearGradient(0, 1250, 0, 1900);
  ao.addColorStop(0, 'rgba(10, 4, 2, 0)');
  ao.addColorStop(1, 'rgba(10, 4, 2, 0.35)');
  g.fillStyle = ao;
  g.fillRect(0, 1200, W, 720);
  g.restore();
  // lit lip line
  g.strokeStyle = 'rgba(255, 196, 120, 0.65)';
  g.lineWidth = 3;
  g.beginPath();
  for (let x = -20; x <= W + 20; x += 12) (x === -20 ? g.moveTo(x, ledgeY(x)) : g.lineTo(x, ledgeY(x)));
  g.stroke();
  // pebbles, bones, charcoal sticks, ochre shell palette on the ledge
  const pr = mulberry32(887);
  for (let i = 0; i < 26; i++) {
    const x = 20 + pr() * (W - 40);
    if (x > 620 && x < 900) continue;
    const y = ledgeY(x) + 8 + pr() * 22;
    const r = 4 + pr() * 9;
    const pg = g.createRadialGradient(x - r * 0.4, y - r * 0.5, 1, x, y, r);
    pg.addColorStop(0, '#d8a066');
    pg.addColorStop(1, '#4a2612');
    g.fillStyle = pg;
    g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, TAU); g.fill();
  }
  // bone
  g.save();
  g.translate(560, ledgeY(560) + 22); g.rotate(-0.12);
  g.fillStyle = '#e8d8b4'; g.strokeStyle = 'rgba(40,20,10,0.8)'; g.lineWidth = 2.5;
  const bone = new Path2D();
  bone.roundRect(-30, -4, 60, 8, 4);
  bone.arc(-30, -4, 6, 0, TAU); bone.moveTo(-24, 4); bone.arc(-30, 5, 6, 0, TAU);
  bone.moveTo(36, -4); bone.arc(30, -4, 6, 0, TAU); bone.moveTo(36, 5); bone.arc(30, 5, 6, 0, TAU);
  g.fill(bone); g.stroke(bone);
  g.restore();
  // charcoal sticks
  g.strokeStyle = '#1a0d06'; g.lineCap = 'round'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(110, ledgeY(110) + 22); g.lineTo(160, ledgeY(160) + 12); g.stroke();
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(130, ledgeY(130) + 30); g.lineTo(176, ledgeY(176) + 26); g.stroke();
  // ochre pigment in a shell + red crayon
  const sx = 440;
  const sy = ledgeY(sx) + 22;
  g.fillStyle = '#d6c3a0';
  g.beginPath(); g.ellipse(sx, sy, 22, 11, -0.1, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(40,20,10,0.8)'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#a8301a';
  g.beginPath(); g.ellipse(sx + 1, sy - 2, 16, 6.5, -0.1, 0, TAU); g.fill();
  g.fillStyle = '#b83c1e';
  g.save(); g.translate(sx + 40, sy + 4); g.rotate(-0.3); g.fillRect(-12, -5, 24, 10); g.restore();
  return c;
});

const wallClip = lazy(() => {
  const p = new Path2D();
  p.moveTo(-50, -50); p.lineTo(W + 50, -50);
  p.lineTo(W + 50, ledgeY(W + 50)); p.lineTo(-50, ledgeY(-50)); p.closePath();
  return p;
});

// ---------------------------------------------------------------------------
// Chimney: stacked boulders / stone hearth vent (CHIM geometry)
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 820);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  g.fillStyle = '#1e0f07';
  g.fillRect(x0, 0, CHIM.bodyW, 820);
  const rnd = mulberry32(901);
  let y = 4;
  let row = 0;
  while (y < 820) {
    const rh = 50 + rnd() * 26;
    let x = x0 - 14 - (row % 2) * 30;
    while (x < x0 + CHIM.bodyW + 10) {
      const w = 62 + rnd() * 40;
      const cx = x + w / 2;
      const cy = y + rh / 2;
      const p = blobPath(cx, cy, w / 2 + 2, rh / 2 + 1, 910 + row * 31 + Math.round(x), 9, 0.14);
      const lx = clamp((cx - x0) / CHIM.bodyW);
      const sg = g.createRadialGradient(cx - w * 0.28, cy + rh * 0.2, 2, cx, cy, w * 0.66);
      const v = 0.75 + rnd() * 0.35;
      sg.addColorStop(0, `rgb(${Math.round(196 * v - lx * 70)},${Math.round(128 * v - lx * 48)},${Math.round(78 * v - lx * 30)})`);
      sg.addColorStop(1, `rgb(${Math.round(70 - lx * 30)},${Math.round(38 - lx * 16)},${Math.round(22 - lx * 10)})`);
      g.fillStyle = sg;
      g.fill(p);
      g.strokeStyle = 'rgba(18, 8, 3, 0.85)';
      g.lineWidth = 3;
      g.stroke(p);
      x += w - 4;
    }
    y += rh - 6;
    row++;
  }
  multiplyAtop(g, g.createPattern(grain(), 'repeat'));
  // ochre handprint + dots painted on the stones
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = 'rgba(176, 60, 28, 0.85)';
  g.fill(handPath(ox - 30, 120, 0.85, 0.2));
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(ox + 40, 70 + i * 26, 6, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  // soot at top + darkening downward
  g.globalCompositeOperation = 'source-atop';
  const soot = g.createLinearGradient(0, 0, 0, 120);
  soot.addColorStop(0, 'rgba(10, 4, 2, 0.75)');
  soot.addColorStop(1, 'rgba(10, 4, 2, 0)');
  g.fillStyle = soot;
  g.fillRect(0, 0, 340, 120);
  const dn = g.createLinearGradient(0, 300, 0, 820);
  dn.addColorStop(0, 'rgba(10, 4, 2, 0)');
  dn.addColorStop(1, 'rgba(10, 4, 2, 0.6)');
  g.fillStyle = dn;
  g.fillRect(0, 300, 340, 520);
  g.globalCompositeOperation = 'source-over';
  return c;
});

function rockPatch(ctx, path, alpha, x, y, w, h) {
  ctx.save();
  ctx.clip(path);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = alpha;
  ctx.drawImage(rockTex(), 20, 40, w / 1.5, h / 1.5, x, y, w, h);
  ctx.restore();
}

function crownFill(ctx, path, y0, y1) {
  const g = ctx.createLinearGradient(CHIM.cx - CHIM.rx, y0, CHIM.cx + CHIM.rx, y1);
  g.addColorStop(0, '#d29a5e');
  g.addColorStop(0.5, '#8c5a32');
  g.addColorStop(1, '#4a2a16');
  ctx.fillStyle = g;
  ctx.fill(path);
}

function drawChimneyBack(ctx, t, pose, flick) {
  const P = chimneyPaths();
  crownFill(ctx, P.topFace, CHIM.cy - 20, CHIM.cy + 20);
  rockPatch(ctx, P.topFace, 0.6, CHIM.cx - 160, CHIM.cy - 30, 320, 60);
  ctx.fillStyle = '#100603';
  ctx.fill(P.opening);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? (1 - imp) : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 12, 4, CHIM.cx, CHIM.cy + 12, CHIM.ox * 1.2);
  og.addColorStop(0, `rgba(255, 190, 90, ${Math.min(1, 0.85 * flick + boost * 0.4)})`);
  og.addColorStop(0.6, `rgba(220, 80, 20, ${0.5 * flick})`);
  og.addColorStop(1, 'rgba(120, 30, 10, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  // embers inside
  const rnd = mulberry32(919);
  for (let i = 0; i < 9; i++) {
    const x = CHIM.cx + (rnd() - 0.5) * CHIM.ox * 1.6;
    const y = CHIM.cy + (rnd() - 0.2) * 10;
    ctx.fillStyle = `rgba(255, ${200 + Math.round(rnd() * 50)}, 120, ${0.5 + 0.5 * Math.sin(t * 7 + i)})`;
    ctx.beginPath(); ctx.arc(x, y, 2 + rnd() * 2, 0, TAU); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,9,4,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke(P.opening);
  radialGlow(ctx, CHIM.cx, CHIM.cy - 6, 230, '255,150,60', (0.32 + boost * 0.6) * flick, 'lighter');
  // smoke wisps (brown-grey woodsmoke)
  for (let i = 0; i < 5; i++) {
    const age = ((t * 0.3 + i * 0.2) % 1);
    const x = CH.cx - 10 + Math.sin(t * 0.8 + i * 2.1) * 30 + age * 50;
    const y = CH.topY - 20 - age * 380;
    const r = 30 + age * 80;
    const a = 0.2 * (1 - age) * smooth(age * 5);
    const sg = ctx.createRadialGradient(x, y, 0, x, y, r);
    sg.addColorStop(0, `rgba(70, 50, 40, ${a})`);
    sg.addColorStop(1, 'rgba(70, 50, 40, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
}

function drawChimneyFront(ctx, flick) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 2);
  // capstone ring + front face
  crownFill(ctx, P.nearRing, CHIM.cy - 10, CHIM.cy + 30);
  const fg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, CHIM.cy, CHIM.cx + CHIM.rx, CHIM.faceBottom);
  fg.addColorStop(0, '#b47a46');
  fg.addColorStop(0.55, '#6a3e20');
  fg.addColorStop(1, '#2e180a');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);
  rockPatch(ctx, P.frontFace, 0.75, CHIM.cx - 160, CHIM.cy - 20, 320, 80);
  // carved notches / cracks on the capstone
  ctx.save();
  ctx.clip(P.frontFace);
  ctx.strokeStyle = 'rgba(18,8,3,0.75)';
  ctx.lineWidth = 3;
  for (const [x, a] of [[680, 0.2], [742, -0.1], [820, 0.15], [866, -0.2]]) {
    ctx.beginPath(); ctx.moveTo(x, CHIM.cy + 14); ctx.lineTo(x + a * 30, CHIM.faceBottom); ctx.stroke();
  }
  // ochre zigzag band painted on the capstone
  ctx.strokeStyle = 'rgba(176, 56, 26, 0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const x = CHIM.cx - CHIM.rx + 10 + i * 19;
    const y = CHIM.cy + 30 + (i % 2) * 10;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
  roughStroke(ctx, P.frontFace, pats(ctx).char, 6, [[0, 0, 1, 0.95], [1.5, -1, 0.5, 0.6]]);
  roughStroke(ctx, P.topFace, pats(ctx).char, 5, [[0, 0, 1, 0.9]]);
  // firelight rim on the left edge of the crown
  ctx.save();
  ctx.clip(P.frontFace);
  const rim = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx - CHIM.rx + 90, 0);
  rim.addColorStop(0, `rgba(255, 160, 70, ${0.3 * flick})`);
  rim.addColorStop(1, 'rgba(255, 160, 70, 0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rim;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy - 20, 90, 80);
  ctx.restore();
  // shadow under capstone
  const sg0 = ctx.createLinearGradient(0, CHIM.faceBottom, 0, CHIM.faceBottom + 26);
  sg0.addColorStop(0, 'rgba(8, 3, 1, 0.7)');
  sg0.addColorStop(1, 'rgba(8, 3, 1, 0)');
  ctx.fillStyle = sg0;
  ctx.fillRect(CHIM.bodyX0 - 14, CHIM.faceBottom, CHIM.bodyW + 28, 26);
  // boulders heaped at the base
  for (const [x, r, s] of [[CH.cx - 132, 34, 931], [CH.cx + 128, 30, 937], [CH.cx - 92, 22, 941]]) {
    const y = ledgeY(x) + 18;
    const p = blobPath(x, y - r * 0.4, r, r * 0.7, s);
    const bgd = ctx.createRadialGradient(x - r * 0.4, y - r * 0.6, 2, x, y, r * 1.1);
    bgd.addColorStop(0, '#c48a52');
    bgd.addColorStop(1, '#3a1e0c');
    ctx.fillStyle = bgd;
    ctx.fill(p);
    ctx.strokeStyle = 'rgba(18,8,3,0.85)';
    ctx.lineWidth = 3;
    ctx.stroke(p);
  }
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------
const FUR_PARTS = new Set(['strip', 'hem', 'brim', 'pompom', 'cuffFront', 'cuffBack']);
const OUTLINE_SKIP = new Set(['cheek', 'mouth', 'buckleHole']);

function charcoalAfter(ctx, name, part, S) {
  if (OUTLINE_SKIP.has(name)) return;
  const P = pats(ctx);
  const big = part.r > 40;
  if (part.clip) { ctx.save(); ctx.clip(S.parts[part.clip].path); }
  roughStroke(ctx, part.path, 'rgba(30, 14, 8, 0.82)', big ? 4.6 : 3.6, [[0, 0, 1, 1]]);
  roughStroke(ctx, part.path, P.char, big ? 7 : 5.5, [[0.8, -0.6, 1, 0.75], [-1, 1.2, 0.45, 0.5]]);
  if (part.clip) ctx.restore();
  if (name === 'beard') {
    ctx.save();
    ctx.clip(part.path);
    ctx.strokeStyle = 'rgba(60, 34, 20, 0.7)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.stroke(S.beardCurls);
    ctx.restore();
  }
  if (FUR_PARTS.has(name)) {
    // soft ochre shading inside the fur edge (pigment pooled on the shade side)
    ctx.save();
    ctx.clip(part.path);
    ctx.strokeStyle = 'rgba(150, 100, 60, 0.35)';
    ctx.lineWidth = 8;
    ctx.filter = 'blur(3px)';
    ctx.stroke(shiftPath(part.path, -LIGHT.x * 5, -LIGHT.y * 5));
    ctx.filter = 'none';
    ctx.restore();
  }
  if (name === 'torso') {
    // hematite finger-dots along the coat front (decorated hide)
    ctx.save();
    ctx.clip(part.path);
    ctx.fillStyle = 'rgba(232, 200, 150, 0.55)';
    const m = S.torsoM;
    for (let i = 0; i < 6; i++) {
      const p = m.transformPoint(new DOMPoint(-40 + (i % 2) * 14, -140 + i * 22));
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

const SANTA_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 11,
  lightOff: 4,
  line: null,
  lineW: 0,
  slots: {
    coat: { fill: '#a33519', shade: '#641a0b', light: '#cc5a2a' },
    sleeve: { fill: '#a33519', shade: '#641a0b', light: '#cc5a2a' },
    sleeveBack: { fill: '#7a240f', shade: '#4a1407' },
    hat: { fill: '#a33519', shade: '#641a0b', light: '#cc5a2a' },
    pants: { fill: '#80250f', shade: '#4e1408', light: '#a43c1c' },
    pantsBack: { fill: '#5e1a0a', shade: '#3a0f05' },
    fur: { fill: '#ecdcbc', shade: '#b8966a', light: '#fff4dc' },
    furBack: { fill: '#c8b08a', shade: '#8e7050' },
    beard: { fill: '#f0e2c4', shade: '#bc9c72', light: '#fff6e2', shadeOff: 9 },
    skin: { fill: '#d6915e', shade: '#a0603a', light: '#eeb07a' },
    cheek: { fill: 'rgba(176, 56, 26, 0.45)' },
    nose: { fill: '#b8442a', shade: '#7a2614', light: '#e0703e', shadeOff: 5 },
    mouth: { fill: '#3a140a' },
    eye: { fill: '#1a0c06' },
    boot: { fill: '#3e2416', shade: '#20120a', light: '#6a4228' },
    bootTop: { fill: '#cbb088', shade: '#8a6c4a' },
    sole: { fill: '#1a0d06' },
    mitten: { fill: '#c98a2c', shade: '#8a5416', light: '#e8b050' },
    mittenBack: { fill: '#9a6620', shade: '#62400e' },
    belt: { fill: '#2a160c', shade: '#160a04' },
    buckle: { fill: '#e6d4a6', shade: '#a68c5e', light: '#fff4d8', shadeOff: 5 },
  },
  paintPart(ctx, name, part, spec, S) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      if (e.open > 0.15) {
        ctx.fillStyle = '#f2e4c4';
        ctx.beginPath(); ctx.ellipse(-0.5, 0.5, 8, 10 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1a0c06';
        ctx.beginPath(); ctx.ellipse(1.2, 0.5, 5.4, 8 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff2d6';
        ctx.beginPath(); ctx.arc(2.6, -2.6 * e.open, 1.9, 0, TAU); ctx.fill();
      } else {
        ctx.strokeStyle = '#1a0c06';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (e.happy > 0.5) { ctx.moveTo(-8, 3); ctx.quadraticCurveTo(0, -9, 8, 3); } else { ctx.moveTo(-7, 0); ctx.quadraticCurveTo(0, 4, 7, 0); }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart: charcoalAfter,
};

const GIFT_MAT = {
  mode: 'cel', light: LIGHT, shadeOff: 8, lightOff: 4, line: null, lineW: 0,
  slots: {
    box: { fill: '#9a8466', shade: '#62523e', light: '#c4ac86' },
    boxTop: { fill: '#c6b08c' },
    boxSide: { fill: '#5e4c38' },
    ribbon: { fill: '#4e6e26', shade: '#2e4614' },
    bow: { fill: '#6a9632', shade: '#3e5e1a', light: '#94c04e' },
  },
  paintPart(ctx, name, part, spec, G) {
    paintPath(ctx, part.path, spec, GIFT_MAT, part);
    if (name === 'front') {
      ctx.save();
      ctx.clip(part.path);
      ctx.translate(part.c.x, part.c.y);
      const sc = part.r / 34;
      ctx.scale(sc, sc);
      ctx.strokeStyle = 'rgba(168, 48, 22, 0.9)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      for (let a = 0; a < 2.6 * TAU; a += 0.2) { const r = 2 + a * 2; const x = 14 + Math.cos(a) * r; const y = 10 + Math.sin(a) * r; a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(30, 14, 6, 0.8)';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-26, -12 + i * 10, 2.4, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (name === 'bow') {
      // leaf veins
      ctx.save(); ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(30, 50, 10, 0.7)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(part.c.x - 16, part.c.y + 4); ctx.lineTo(part.c.x + 18, part.c.y + 2); ctx.stroke();
      ctx.restore();
    }
    roughStroke(ctx, part.path, pats(ctx).char, name === 'ribbon' ? 3 : 4.5, [[0, 0, 1, 0.95], [1, -1, 0.5, 0.6]]);
    return true;
  },
};

const SACK_MAT = {
  mode: 'cel', light: LIGHT, shadeOff: 22, lightOff: 8, line: null, lineW: 0,
  fold: { color: 'rgba(30, 14, 6, 0.55)', width: 4 },
  slots: {
    body: { fill: '#8a4f24', shade: '#4e2a10', light: '#b8763c' },
    frill: { fill: '#9c5e2e', shade: '#5a3414' },
    tie: { fill: '#dcb880', shade: '#9a7a4a' },
    patch: { fill: '#a8381c', shade: '#6a200c' },
  },
};

function drawSack(ctx) {
  const sy = roofYAt(STAGE.sack.x) + 12;
  contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 108, 18, '20,8,2', 0.6);
  const sack = buildSack(STAGE.sack.x, sy, 1);
  paintSack(ctx, sack, SACK_MAT);
  // pelt spots
  ctx.save();
  ctx.clip(sack.body.path);
  ctx.fillStyle = 'rgba(52, 28, 12, 0.55)';
  const rnd = mulberry32(951);
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.ellipse(STAGE.sack.x - 60 + rnd() * 110, sy - 130 + rnd() * 110, 6 + rnd() * 8, 4 + rnd() * 6, rnd() * 3, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = pats(ctx).grain;
  ctx.fillRect(STAGE.sack.x - 120, sy - 200, 240, 220);
  ctx.restore();
  const P = pats(ctx).char;
  roughStroke(ctx, sack.body.path, P, 7, [[0, 0, 1, 0.95], [1.5, -1, 0.5, 0.6]]);
  roughStroke(ctx, sack.frill.path, P, 5, [[0, 0, 1, 0.9]]);
  roughStroke(ctx, sack.tie.path, P, 4, [[0, 0, 1, 0.9]]);
}

// ---------------------------------------------------------------------------
// Fire, embers, FX
// ---------------------------------------------------------------------------
function flameShape(ctx, x, y, w, h, t, i) {
  const s = Math.sin(t * 9 + i * 1.7) * w * 0.2;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w * 1.1, y - h * 0.4, x - w * 0.2 + s, y - h * 0.6, x + s * 1.6, y - h);
  ctx.bezierCurveTo(x + w * 0.3 + s, y - h * 0.55, x + w * 1.1, y - h * 0.4, x + w, y);
  ctx.closePath();
}

function drawFire(ctx, t, flick) {
  radialGlow(ctx, FIRE.x + 30, FIRE.y - 90, 420, '255,140,50', 0.42 * flick, 'lighter');
  ctx.save();
  ctx.filter = 'blur(2.5px)';
  // logs
  ctx.fillStyle = '#1a0c05';
  ctx.save(); ctx.translate(FIRE.x, FIRE.y + 30); ctx.rotate(-0.25); ctx.fillRect(-90, -12, 180, 24); ctx.restore();
  ctx.save(); ctx.translate(FIRE.x + 20, FIRE.y + 34); ctx.rotate(0.3); ctx.fillRect(-80, -11, 160, 22); ctx.restore();
  const layers = [[[255, 70, 10], 1.0, 0.8], [[255, 140, 30], 0.72, 0.9], [[255, 226, 140], 0.42, 0.95]];
  ctx.globalCompositeOperation = 'lighter';
  for (const [[r, gg, b], k, a] of layers) {
    for (let i = 0; i < 6; i++) {
      const fx = FIRE.x - 90 + i * 36 + Math.sin(t * 3 + i) * 6;
      const fh = (200 + 70 * Math.sin(t * 6.3 + i * 2.2) + 40 * Math.sin(t * 13 + i * 0.7)) * k * flick * (1 - Math.abs(i - 2.5) * 0.12);
      const fgr = ctx.createLinearGradient(0, FIRE.y + 20, 0, FIRE.y + 20 - fh);
      fgr.addColorStop(0, `rgba(${r},${gg},${b},${a})`);
      fgr.addColorStop(0.7, `rgba(${r},${gg},${b},${a * 0.6})`);
      fgr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      ctx.fillStyle = fgr;
      flameShape(ctx, fx, FIRE.y + 20, 30 * k + 8, fh, t, i);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.restore();
}

function drawEmbers(ctx, t, layer) {
  const cfg = [
    { seed: 961, count: 26, size: [1.6, 3], blur: 0 },
    { seed: 967, count: 12, size: [3, 5.5], blur: 0 },
    { seed: 971, count: 6, size: [7, 12], blur: 1 },
  ][layer];
  drift(ctx, t, { seed: cfg.seed, count: cfg.count, x0: 60, x1: 1020, y0: 250, y1: 1900, vy: -(60 + layer * 50), vx: 30 + layer * 20, sway: 24 + layer * 14, size: cfg.size }, (c, x, y, s, i) => {
    const tw = 0.55 + 0.45 * Math.sin(t * 8 + i * 1.3);
    const a = tw * (0.9 - clamp((1700 - y) / 1600) * 0.4);
    if (cfg.blur) {
      const g = c.createRadialGradient(x, y, 0, x, y, s * 2.2);
      g.addColorStop(0, `rgba(255, 210, 120, ${a * 0.8})`);
      g.addColorStop(0.4, `rgba(255, 120, 40, ${a * 0.4})`);
      g.addColorStop(1, 'rgba(255, 90, 20, 0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, s * 2.2, 0, TAU); c.fill();
    } else {
      c.fillStyle = `rgba(255, ${170 + (i % 4) * 20}, 90, ${a})`;
      c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
      radialGlow(c, x, y, s * 4, '255,120,40', a * 0.35, 'lighter');
    }
  });
}

function drawAsh(ctx, t) {
  drift(ctx, t, { seed: 977, count: 30, x0: 100, x1: 1000, y0: 250, y1: 1800, vy: 26, vx: -8, sway: 30, size: [1.5, 3.4] }, (c, x, y, s, i) => {
    c.fillStyle = `rgba(200, 180, 160, ${0.35 + (i % 3) * 0.12})`;
    c.beginPath(); c.ellipse(x, y, s, s * 0.6, t + i, 0, TAU); c.fill();
  });
}

function drawImpact(ctx, pose) {
  impactBeam(ctx, pose, '255,150,60', { width: 170, height: 480, alpha: 0.6 });
  shockRing(ctx, pose, 'rgba(255, 200, 130, 0.85)', { rx: 260, ry: 56, width: 9 });
  shockRing(ctx, pose, 'rgba(176, 56, 26, 0.8)', { rx: 190, ry: 42, width: 6, delay: 0.07 });
  puff(ctx, pose, '84,62,48', { alpha: 0.75, count: 8, seed: 981 });
  burst(ctx, pose, 983, 34, (c, x, y, s, a, i) => {
    const r = s * 0.32;
    radialGlow(c, x, y, r * 4, '255,130,40', a * 0.6, 'lighter');
    c.fillStyle = i % 3 === 0 ? `rgba(255, 240, 190, ${a})` : `rgba(255, 160, 60, ${a})`;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }, { speed: [220, 560], spread: 1.0, gravity: 420, size: [8, 18], dur: 0.7 });
  burst(ctx, pose, 987, 14, (c, x, y, s, a, i, rnd, k) => {
    // drifting ash flecks
    c.fillStyle = `rgba(210, 190, 170, ${a * 0.8})`;
    c.beginPath(); c.ellipse(x, y, s * 0.25, s * 0.14, k * 6 + i, 0, TAU); c.fill();
  }, { speed: [120, 300], spread: 1.4, gravity: 160, size: [10, 16], dur: 0.7 });
}

// ---------------------------------------------------------------------------
// Overlay: stalactite framing, firelight flicker, vignette, grain
// ---------------------------------------------------------------------------
const frameOverlay = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rnd = mulberry32(991);
  const p = new Path2D();
  p.moveTo(-10, -10);
  p.lineTo(W + 10, -10);
  // right side down
  p.lineTo(W + 10, 640);
  const edge = [];
  for (let x = W; x >= 0; x -= 18) {
    const cx = Math.abs(x - W / 2) / (W / 2);       // 0 center -> 1 sides
    let y = 34 + Math.pow(cx, 3) * 300 + rnd() * 18;
    edge.push([x, y]);
  }
  for (const [x, y] of edge) p.lineTo(x, y);
  p.lineTo(-10, 640);
  p.closePath();
  g.save();
  g.fillStyle = '#1a0c05';
  g.fill(p);
  g.clip(p);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(rockTex(), 0, 0, W, H);
  g.restore();
  // stalactites hanging from the ceiling (longer at the sides, nothing over the badge)
  const tips = [[20, 330, 60], [88, 250, 46], [150, 150, 34], [196, 90, 24], [250, 60, 20], [300, 34, 16], [790, 34, 16], [846, 70, 22], [900, 120, 30], [960, 220, 44], [1040, 320, 58]];
  for (const [x, len, w] of tips) {
    const base = 34 + Math.pow(Math.abs(x - W / 2) / (W / 2), 3) * 300 - 14;
    const sp = new Path2D();
    const wob = (rnd() - 0.5) * w * 0.5;
    sp.moveTo(x - w, base);
    sp.bezierCurveTo(x - w * 0.9, base + len * 0.35, x - w * 0.25 + wob, base + len * 0.55, x - w * 0.12 + wob, base + len * 0.9);
    sp.quadraticCurveTo(x + wob, base + len * 1.04, x + w * 0.14 + wob, base + len * 0.9);
    sp.bezierCurveTo(x + w * 0.3 + wob, base + len * 0.55, x + w * 0.85, base + len * 0.3, x + w, base);
    sp.closePath();
    const sg = g.createLinearGradient(x - w, 0, x + w, 0);
    sg.addColorStop(0, '#2a1408');
    sg.addColorStop(0.35, '#4a2610');
    sg.addColorStop(1, '#140802');
    g.fillStyle = sg;
    g.fill(sp);
    g.save(); g.clip(sp); g.globalCompositeOperation = 'multiply'; g.drawImage(rockTex(), 0, 0, W, H); g.restore();
    // firelit underside rim
    g.strokeStyle = 'rgba(255, 150, 70, 0.4)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - w * 0.6, base + len * 0.3); g.quadraticCurveTo(x - w * 0.2, base + len * 0.7, x, base + len); g.stroke();
  }
  // vignette
  const v = g.createRadialGradient(W * 0.45, H * 0.52, H * 0.22, W * 0.5, H * 0.5, H * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(12, 4, 1, 0.7)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  return c;
});

// ---------------------------------------------------------------------------
export const CAVE = {
  draw(ctx, pose, state) {
    const { t } = state;
    const flick = 0.88 + 0.08 * Math.sin(t * 9.5) + 0.05 * Math.sin(t * 23.1 + 1) + 0.03 * Math.sin(t * 41);
    ctx.drawImage(bg(), 0, 0);

    // Santa + chimney cast giant flickering shadows up-right onto the painted wall
    const F = { x: 470, y: 1280 };
    const sk = 1.18 + 0.03 * Math.sin(t * 7.1);
    // skew toward up-right (x shifts right as y goes up)
    const m = new DOMMatrix().translate(F.x + 70, F.y - 40).skewX(-17).scale(sk, sk * 1.05).translate(-F.x, -F.y);
    castSantaShadow(ctx, pose, m, '40,18,8', 0.45, 12, wallClip(), 'multiply');
    ctx.save();
    ctx.clip(wallClip());
    ctx.globalCompositeOperation = 'multiply';
    ctx.filter = 'blur(16px)';
    ctx.fillStyle = 'rgba(40,18,8,0.4)';
    ctx.beginPath();
    ctx.moveTo(CHIM.bodyX0 + 40, 1260); ctx.lineTo(CHIM.bodyX0 + 40 + 110, 1010); ctx.lineTo(CHIM.bodyX0 + CHIM.bodyW + 160, 1010); ctx.lineTo(CHIM.bodyX0 + CHIM.bodyW + 40, 1260);
    ctx.closePath(); ctx.fill();
    ctx.filter = 'none';
    ctx.restore();

    // per-frame flicker over the whole wall
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const fg = ctx.createRadialGradient(FIRE.x, FIRE.y, 100, FIRE.x, FIRE.y, 1500);
    fg.addColorStop(0, `rgba(255, 170, 80, ${0.55 * flick})`);
    fg.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    drawEmbers(ctx, t, 0);
    drawChimneyBack(ctx, t, pose, flick);
    drawSack(ctx);
    santaGroundShadows(ctx, pose, roofYAt, '24,8,2', 0.55);

    const S = paintSanta(ctx, pose, SANTA_MAT, { held: () => paintGift(ctx, pose.gift, GIFT_MAT) });
    // rock texture soaked through the paint
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).grain, 'multiply', 0.9, [200, 650, 760, 720]);
    // firelight rim from below-left + hearth bounce from the vent
    maskRim(ctx, mask, LIGHT, 5, 'rgba(255, 170, 80, 1)', 0.55 * flick, 'screen');
    const imp = impactK(pose, 0.55);
    const warm = 0.4 + (imp >= 0 ? (1 - imp) * 0.6 : 0);
    maskWash(ctx, mask, CH.cx - 20, CH.topY - 10, 340, '255,150,60', warm * flick, 'soft-light');
    maskWash(ctx, mask, FIRE.x, FIRE.y - 200, 700, '255,140,60', 0.35 * flick, 'soft-light');

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);
    drawChimneyFront(ctx, flick);
    drawImpact(ctx, pose);
    drawAsh(ctx, t);
    drawEmbers(ctx, t, 1);
    drawFire(ctx, t, flick);
    drawEmbers(ctx, t, 2);
  },

  overlay(ctx, pose, state) {
    const { t } = state;
    const flick = 0.88 + 0.08 * Math.sin(t * 9.5) + 0.05 * Math.sin(t * 23.1 + 1);
    ctx.drawImage(frameOverlay(), 0, 0);
    // global flicker darkening
    ctx.fillStyle = `rgba(20, 6, 0, ${clamp((1 - flick) * 0.9)})`;
    ctx.fillRect(0, 0, W, H);
    impactFlash(ctx, pose, '255,190,110', 0.14, 0.12);
    ctx.globalAlpha = 0.5;
    ctx.drawImage(getTextures().filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
};

// ERA 2: AD 750 — Tang Mogao (Dunhuang) mural: mineral blues & greens, cinnabar, gold leaf, flowing ink lines

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32, fbm } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, shiftPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, lightWash, rimLight, impactBeam, shockRing, burst, impactK, impactFlash } from '../fx.js';
import { makeCanvas, lazy, pixelTile, seamless, drift, cleanSilhouette, multiplyAtop, silMask, maskTexture, maskWash, maskRim, maskedPass, polyPath, CH, PI, TAU } from './part1_common.js';

const LIGHT = { x: 0.6, y: -0.8 };
const INK = '#3a1f12';
const LAPIS = '#24479a';
const AZ = '#3266b4';
const MALA = '#2f9474';
const MALA_L = '#55b898';
const CINN = '#c8392a';
const OCHRE = '#d9a35a';
const GOLD = '#e8bb4a';
const WHITE = '#f6ecd8';
const PINK = '#eaa08e';
const HALO = { x: 822, y: 735 };

// ---------------------------------------------------------------------------
// Textures: aged plaster + craquelure
// ---------------------------------------------------------------------------
const plaster = lazy(() => {
  const N = seamless((x, y) => fbm(x * 0.03, y * 0.03, 2101, 4), 256, 256);
  const F = seamless((x, y) => fbm(x * 0.2, y * 0.2, 2111, 2), 256, 256);
  return pixelTile(256, 256, (x, y) => {
  const n = N(x, y);
  const f = F(x, y);
  const v = clamp(0.82 + (n - 0.5) * 0.55 + (f - 0.5) * 0.2);
  return [Math.round(255 * v), Math.round(244 * v), Math.round(222 * v), 255];
  });
});

const craq = lazy(() => {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  const rnd = mulberry32(2131);
  g.strokeStyle = 'rgba(58, 31, 18, 0.55)';
  g.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    let x = rnd() * 512;
    let y = rnd() * 512;
    let a = rnd() * TAU;
    g.lineWidth = 0.6 + rnd() * 0.9;
    g.beginPath(); g.moveTo(x, y);
    const n = 4 + Math.floor(rnd() * 8);
    for (let s = 0; s < n; s++) {
      a += (rnd() - 0.5) * 1.4;
      const L = 8 + rnd() * 26;
      x += Math.cos(a) * L; y += Math.sin(a) * L;
      g.lineTo(x, y);
      if (rnd() > 0.75) { g.moveTo(x, y); g.lineTo(x + Math.cos(a + 1.4) * 12, y + Math.sin(a + 1.4) * 12); g.moveTo(x, y); }
    }
    g.stroke();
  }
  return c;
});

let PAT = null;
function pats(ctx) {
  if (!PAT) PAT = { plaster: ctx.createPattern(plaster(), 'repeat'), craq: ctx.createPattern(craq(), 'repeat') };
  return PAT;
}

// ---------------------------------------------------------------------------
// Motifs
// ---------------------------------------------------------------------------
// Auspicious ruyi cloud 祥云
function cloud(g, x, y, s, fill, flip = 1) {
  g.save();
  g.translate(x, y);
  g.scale(s * flip, s);
  const p = new Path2D();
  p.arc(0, 0, 30, PI * 0.9, PI * 2.1);
  p.arc(44, 6, 24, PI * 1.2, PI * 2.3);
  p.arc(78, 16, 16, PI * 1.3, PI * 2.4);
  p.quadraticCurveTo(70, 40, 30, 34);
  p.quadraticCurveTo(-10, 40, -40, 30);
  p.quadraticCurveTo(-90, 26, -130, 40);   // tail
  p.quadraticCurveTo(-90, 14, -50, 16);
  p.quadraticCurveTo(-30, 14, -28, 4);
  p.closePath();
  g.fillStyle = fill;
  g.fill(p);
  g.strokeStyle = INK;
  g.lineWidth = 2.6 / s;
  g.stroke(p);
  // inner curls
  g.lineWidth = 2 / s;
  g.beginPath();
  for (const [cx, cy, r] of [[0, 4, 18], [44, 10, 13], [78, 18, 8]]) {
    for (let a = 0; a < 1.7 * TAU; a += 0.2) {
      const rr = r * (1 - a / (1.9 * TAU));
      const px = cx + Math.cos(a + PI) * rr;
      const py = cy + Math.sin(a + PI) * rr;
      if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
  }
  g.stroke();
  g.restore();
}

// Silk ribbon 飘带: centerline fn(s) -> {x,y}, width fn; two-tone twist
function ribbon(g, pts, widths, colA, colB, twistPhase) {
  const n = pts.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w = widths[i] / 2;
    L.push([pts[i].x + nx * w, pts[i].y + ny * w]);
    R.push([pts[i].x - nx * w, pts[i].y - ny * w]);
  }
  for (let i = 0; i < n - 1; i++) {
    const tw = Math.cos(i * 0.32 + twistPhase);
    g.fillStyle = tw > 0 ? colA : colB;
    g.beginPath();
    g.moveTo(L[i][0], L[i][1]); g.lineTo(L[i + 1][0], L[i + 1][1]); g.lineTo(R[i + 1][0], R[i + 1][1]); g.lineTo(R[i][0], R[i][1]);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.beginPath(); L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.beginPath(); R.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
}

function wavyPath(x0, y0, dirX, dirY, len, amp, waves, phase, n = 36) {
  const pts = [];
  const nx = -dirY;
  const ny = dirX;
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const w = Math.sin(s * waves * TAU - phase) * amp * s;
    pts.push({ x: x0 + dirX * len * s + nx * w, y: y0 + dirY * len * s + ny * w });
  }
  return pts;
}

function apsara(g, x, y, s, flip, t, seed) {
  g.save();
  g.translate(x, y);
  g.scale(s * flip, s);
  g.rotate(-0.12);
  const ph = t * 2.4 + seed;
  // trailing ribbons
  const r1 = wavyPath(10, -26, -0.97, 0.22, 230, 26, 1.3, ph);
  ribbon(g, r1, r1.map((_, i) => 12 - i * 0.22), MALA_L, '#1f6e58', ph);
  const r2 = wavyPath(-6, -10, -0.92, -0.38, 210, 22, 1.5, ph + 1.2);
  ribbon(g, r2, r2.map((_, i) => 10 - i * 0.2), PINK, CINN, ph + 1);
  // flowing skirt
  const sk = new Path2D();
  sk.moveTo(4, -6);
  sk.bezierCurveTo(-30, -2, -70, 6 + Math.sin(ph) * 4, -112, 20 + Math.sin(ph + 1) * 8);
  sk.quadraticCurveTo(-92, 26, -100, 36 + Math.sin(ph + 2) * 6);
  sk.bezierCurveTo(-60, 30, -20, 22, 8, 10);
  sk.closePath();
  g.fillStyle = CINN; g.fill(sk);
  g.save(); g.clip(sk); g.strokeStyle = LAPIS; g.lineWidth = 6;
  g.beginPath(); g.moveTo(-112, 26); g.bezierCurveTo(-70, 18, -30, 14, 10, 4); g.stroke(); g.restore();
  g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke(sk);
  // torso
  const tor = new Path2D();
  tor.moveTo(2, -4); tor.quadraticCurveTo(10, -26, 24, -34); tor.lineTo(34, -28); tor.quadraticCurveTo(22, -14, 14, 4); tor.closePath();
  g.fillStyle = '#f4d2ae'; g.fill(tor); g.stroke(tor);
  // arms (one forward holding lotus, one back)
  g.strokeStyle = '#f4d2ae'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(28, -30); g.quadraticCurveTo(44, -40, 58, -36); g.stroke();
  g.beginPath(); g.moveTo(22, -30); g.quadraticCurveTo(4, -40, -8, -32); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(28, -33); g.quadraticCurveTo(44, -43, 58, -39); g.stroke();
  // lotus in hand
  g.fillStyle = PINK;
  g.beginPath(); g.moveTo(62, -36); g.quadraticCurveTo(58, -50, 66, -54); g.quadraticCurveTo(70, -46, 74, -54); g.quadraticCurveTo(82, -48, 76, -36); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
  // necklace
  g.strokeStyle = GOLD; g.lineWidth = 2.4;
  g.beginPath(); g.arc(28, -32, 6, 0.2, PI - 0.2); g.stroke();
  // head with topknot + crown
  g.fillStyle = '#f4d2ae';
  g.beginPath(); g.arc(36, -44, 10, 0, TAU); g.fill();
  g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
  g.fillStyle = '#20140e';
  g.beginPath(); g.ellipse(32, -55, 7, 6, -0.3, 0, TAU); g.fill();
  g.beginPath(); g.arc(30, -46, 8, PI * 0.9, PI * 1.7); g.fill();
  g.fillStyle = GOLD;
  g.beginPath(); g.moveTo(30, -52); g.lineTo(36, -60); g.lineTo(42, -52); g.closePath(); g.fill();
  g.fillStyle = INK;
  g.beginPath(); g.arc(40, -45, 1.4, 0, TAU); g.fill();
  g.restore();
}

function haloDisk(g, x, y, r) {
  const bands = [[1.0, GOLD], [0.9, CINN], [0.8, MALA], [0.68, LAPIS], [0.56, '#f4e2b6'], [0.42, GOLD]];
  // flame petals border
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    g.save(); g.translate(x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.02); g.rotate(a + PI / 2);
    g.fillStyle = i % 2 ? CINN : GOLD;
    g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(-6, -18, 0, -26); g.quadraticCurveTo(6, -18, 9, 0); g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }
  for (const [k, col] of bands) {
    g.fillStyle = col;
    g.beginPath(); g.arc(x, y, r * k, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  }
  // lotus rosette center
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = i % 2 ? PINK : WHITE;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-12, -r * 0.2, 0, -r * 0.38); g.quadraticCurveTo(12, -r * 0.2, 0, 0); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
    g.restore();
  }
  g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, r * 0.1, 0, TAU); g.fill();
}

function mountains(g) {
  const ranges = [
    { base: 1180, h: 190, seed: 2141, top: '#5fae9a', bot: '#2f62a8', alpha: 0.75, step: 120 },
    { base: 1230, h: 150, seed: 2143, top: MALA, bot: LAPIS, alpha: 1, step: 100 },
  ];
  for (const R of ranges) {
    const rnd = mulberry32(R.seed);
    const p = new Path2D();
    p.moveTo(-40, R.base + 60);
    const peaks = [];
    for (let x = -40; x <= W + 80; x += R.step * (0.7 + rnd() * 0.6)) {
      const pk = R.base - R.h * (0.5 + rnd() * 0.5);
      peaks.push([x, pk]);
    }
    p.lineTo(peaks[0][0], peaks[0][1]);
    for (let i = 1; i < peaks.length; i++) {
      const [x0, y0] = peaks[i - 1];
      const [x1, y1] = peaks[i];
      const mx = (x0 + x1) / 2;
      const my = Math.max(y0, y1) + 40 + rnd() * 40;
      p.quadraticCurveTo(x0 + (mx - x0) * 0.5, y0 + 10, mx, my);
      p.quadraticCurveTo(mx + (x1 - mx) * 0.5, y1 + 10, x1, y1);
    }
    p.lineTo(W + 80, R.base + 60);
    p.closePath();
    g.save();
    g.globalAlpha = R.alpha;
    const mg = g.createLinearGradient(0, R.base - R.h, 0, R.base + 40);
    mg.addColorStop(0, R.top);
    mg.addColorStop(1, R.bot);
    g.fillStyle = mg;
    g.fill(p);
    g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke(p);
    // gold ridge highlights (泥金)
    g.clip(p);
    g.strokeStyle = 'rgba(232, 187, 74, 0.7)'; g.lineWidth = 2;
    for (const [x, y] of peaks) {
      g.beginPath(); g.moveTo(x, y + 4); g.quadraticCurveTo(x - 14, y + 40, x - 30, y + 80); g.stroke();
      g.beginPath(); g.moveTo(x + 6, y + 14); g.quadraticCurveTo(x + 10, y + 50, x + 22, y + 90); g.stroke();
    }
    g.restore();
  }
}

function niches(g) {
  // Ochre cliff with Mogao-style niches (left)
  const cliff = polyPath([[-20, 860], [80, 840], [180, 870], [270, 900], [310, 980], [300, 1260], [-20, 1260]]);
  const cg = g.createLinearGradient(0, 840, 300, 1260);
  cg.addColorStop(0, '#e2b06a');
  cg.addColorStop(1, '#a8703a');
  g.fillStyle = cg;
  g.fill(cliff);
  g.strokeStyle = INK; g.lineWidth = 3; g.stroke(cliff);
  g.save(); g.clip(cliff);
  g.strokeStyle = 'rgba(90, 50, 20, 0.45)'; g.lineWidth = 2;
  for (let y = 880; y < 1260; y += 34) { g.beginPath(); g.moveTo(-20, y); g.quadraticCurveTo(150, y + 10, 320, y - 6); g.stroke(); }
  g.restore();
  for (const [x, y] of [[90, 920], [190, 950], [130, 1040], [240, 1050]]) {
    const n = new Path2D();
    n.moveTo(x - 24, y + 50); n.lineTo(x - 24, y); n.quadraticCurveTo(x - 24, y - 30, x, y - 38); n.quadraticCurveTo(x + 24, y - 30, x + 24, y); n.lineTo(x + 24, y + 50); n.closePath();
    g.fillStyle = '#1e4a58'; g.fill(n);
    g.strokeStyle = CINN; g.lineWidth = 4; g.stroke(n);
    // seated gold buddha silhouette with nimbus
    g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 8, 12, 0, TAU); g.stroke();
    g.fillStyle = GOLD;
    g.beginPath(); g.arc(x, y - 8, 6, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x - 14, y + 30); g.quadraticCurveTo(x, y - 6, x + 14, y + 30); g.closePath(); g.fill();
  }
}

function pagoda(g, x, base) {
  const tiers = 7;
  let y = base;
  let w = 70;
  g.fillStyle = '#c9a070';
  g.fillRect(x - 30, base - 30, 60, 30);
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x - 30, base - 30, 60, 30);
  y -= 30;
  for (let i = 0; i < tiers; i++) {
    const th = 40 - i * 3;
    g.fillStyle = '#d8b07a';
    g.fillRect(x - w * 0.36, y - th, w * 0.72, th);
    g.strokeRect(x - w * 0.36, y - th, w * 0.72, th);
    g.fillStyle = '#1e4a58';
    g.fillRect(x - 5, y - th + 8, 10, th - 14);
    // flared eave
    g.fillStyle = '#2f6a5a';
    g.beginPath(); g.moveTo(x - w * 0.62, y - th + 2); g.quadraticCurveTo(x, y - th - 16, x + w * 0.62, y - th + 2); g.lineTo(x + w * 0.44, y - th - 6); g.lineTo(x - w * 0.44, y - th - 6); g.closePath(); g.fill(); g.stroke();
    y -= th + 6;
    w *= 0.9;
  }
  g.strokeStyle = GOLD; g.lineWidth = 4;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 40); g.stroke();
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x, y - 8 - i * 9, 6 - i, 0, TAU); g.stroke(); }
}

// ---------------------------------------------------------------------------
// Static background
// ---------------------------------------------------------------------------
const bg = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 1250);
  sky.addColorStop(0, '#172f74');
  sky.addColorStop(0.45, LAPIS);
  sky.addColorStop(0.75, AZ);
  sky.addColorStop(1, '#3f9a8c');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, 1300);
  // golden halo radiance
  const hr = g.createRadialGradient(HALO.x, HALO.y, 60, HALO.x, HALO.y, 560);
  hr.addColorStop(0, 'rgba(255, 220, 140, 0.55)');
  hr.addColorStop(0.5, 'rgba(255, 200, 120, 0.14)');
  hr.addColorStop(1, 'rgba(255, 200, 120, 0)');
  g.fillStyle = hr;
  g.fillRect(0, 0, W, 1300);
  // scattered heavenly flowers (static, tiny) on the sky
  const rnd = mulberry32(2161);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W;
    const y = 300 + rnd() * 700;
    if (x > 380 && x < 720 && y < 500) continue;
    const r = 4 + rnd() * 4;
    g.fillStyle = rnd() > 0.5 ? 'rgba(246, 236, 216, 0.75)' : 'rgba(234, 160, 142, 0.75)';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * PI / 2) * r * 0.6, y + Math.sin(k * PI / 2) * r * 0.6, r * 0.55, r * 0.3, k * PI / 2, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(232, 187, 74, 0.9)'; g.beginPath(); g.arc(x, y, r * 0.25, 0, TAU); g.fill();
  }
  g.globalAlpha = 0.92;
  haloDisk(g, HALO.x, HALO.y, 96);
  g.globalAlpha = 1;
  pagoda(g, 905, 1190);
  mountains(g);
  niches(g);
  // haze band at the foot of the mountains (atmospheric depth)
  const hz = g.createLinearGradient(0, 1130, 0, 1260);
  hz.addColorStop(0, 'rgba(240, 220, 180, 0)');
  hz.addColorStop(1, 'rgba(240, 220, 180, 0.45)');
  g.fillStyle = hz;
  g.fillRect(0, 1130, W, 140);

  // Roof: Tang glazed barrel tiles
  const slope = (STAGE.roofRightY - STAGE.roofLeftY) / W;
  g.save();
  const roof = new Path2D();
  roof.moveTo(-20, roofYAt(-20) - 4); roof.lineTo(W + 20, roofYAt(W + 20) - 4); roof.lineTo(W + 20, H + 40); roof.lineTo(-20, H + 40); roof.closePath();
  g.clip(roof);
  g.fillStyle = '#173c34';
  g.fillRect(-20, 1100, W + 40, 900);
  for (let x = -10; x < W + 30; x += 46) {
    // trough tile (darker) then barrel tile (lit)
    const top = roofYAt(x) + 22;
    const bgd = g.createLinearGradient(x - 18, 0, x + 18, 0);
    bgd.addColorStop(0, '#2f6e5e');
    bgd.addColorStop(0.35, '#6cb89c');
    bgd.addColorStop(0.7, '#3a8470');
    bgd.addColorStop(1, '#1d4c40');
    g.fillStyle = bgd;
    g.fillRect(x - 15, top, 30, 900);
    g.strokeStyle = 'rgba(20, 30, 24, 0.85)'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x - 15, top); g.lineTo(x - 15, top + 900); g.moveTo(x + 15, top); g.lineTo(x + 15, top + 900); g.stroke();
    for (let y = top + 40; y < top + 900; y += 44) {
      g.beginPath(); g.moveTo(x - 15, y); g.quadraticCurveTo(x, y + 8, x + 15, y); g.stroke();
    }
    // round tile end 瓦当 low on the eave
    const ey = top + 320;
    g.fillStyle = '#2a6858'; g.beginPath(); g.arc(x, ey, 17, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.strokeStyle = GOLD; g.lineWidth = 1.6; g.beginPath(); g.arc(x, ey, 11, 0, TAU); g.stroke();
    for (let k = 0; k < 6; k++) { const a = k * PI / 3; g.beginPath(); g.moveTo(x, ey); g.lineTo(x + Math.cos(a) * 10, ey + Math.sin(a) * 10); g.stroke(); }
  }
  // eave fascia under the tile ends (cinnabar beam with painted bands)
  g.save();
  g.translate(0, roofYAt(0) + 362);
  g.transform(1, slope, 0, 1, 0, 0);
  g.fillStyle = CINN; g.fillRect(-40, 0, W + 80, 40);
  for (let x = -40; x < W + 40; x += 120) { g.fillStyle = LAPIS; g.fillRect(x, 6, 40, 28); g.fillStyle = MALA; g.fillRect(x + 40, 6, 20, 28); }
  g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(-40, 0, W + 80, 40);
  g.restore();
  g.restore();
  // ridge band along the roof line
  g.save();
  g.translate(0, roofYAt(0));
  g.transform(1, slope, 0, 1, 0, 0);
  const rg = g.createLinearGradient(0, -8, 0, 26);
  rg.addColorStop(0, '#7cc4a8');
  rg.addColorStop(1, '#245a4c');
  g.fillStyle = rg;
  g.fillRect(-40, -8, W + 80, 32);
  g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(-40, -8, W + 80, 32);
  g.strokeStyle = GOLD; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-40, 18); g.lineTo(W + 40, 18); g.stroke();
  g.restore();

  // flaking paint patches (aged mural) on the sky + plaster texture + craquelure
  const fr = mulberry32(2171);
  for (let i = 0; i < 9; i++) {
    const x = 120 + fr() * 860;
    const y = 320 + fr() * 760;
    if (Math.hypot(x - HALO.x, y - HALO.y) < 160) continue;
    const p = new Path2D();
    const r0 = 5 + fr() * 9;
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; const rr = r0 * (0.6 + fr() * 0.7); k ? p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7) : p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7); }
    p.closePath();
    g.fillStyle = 'rgba(226, 200, 156, 0.5)';
    g.fill(p);
    g.strokeStyle = 'rgba(90, 60, 30, 0.35)'; g.lineWidth = 1; g.stroke(p);
  }
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = g.createPattern(plaster(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.5;
  g.fillStyle = g.createPattern(craq(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return c;
});

// ---------------------------------------------------------------------------
// Chimney: Tang pavilion with glazed tile crown + dougong bracket frieze
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 820);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  const x1 = x0 + CHIM.bodyW;
  g.fillStyle = '#f0e2c4';
  g.fillRect(x0, 0, CHIM.bodyW, 820);
  // lintel band with painted 彩画
  g.fillStyle = CINN; g.fillRect(x0, 0, CHIM.bodyW, 34);
  for (let x = x0 + 34; x < x1 - 30; x += 58) { g.fillStyle = LAPIS; g.fillRect(x, 6, 26, 22); g.fillStyle = MALA; g.fillRect(x + 26, 6, 14, 22); }
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x0, 0, CHIM.bodyW, 34);
  // cinnabar pillars
  for (const px of [x0, x1 - 30]) {
    const pg = g.createLinearGradient(px, 0, px + 30, 0);
    pg.addColorStop(0, '#e2523e');
    pg.addColorStop(1, '#8a2018');
    g.fillStyle = pg; g.fillRect(px, 34, 30, 786);
    g.strokeStyle = INK; g.strokeRect(px, 34, 30, 786);
  }
  // lattice window 直棂窗
  const wx = ox - 64;
  const wy = 70;
  g.fillStyle = '#1e3a40'; g.fillRect(wx, wy, 128, 150);
  g.fillStyle = '#f2c86a';
  for (let k = 0; k < 9; k++) g.fillRect(wx + 8 + k * 13.5, wy + 6, 6, 138);
  g.strokeStyle = CINN; g.lineWidth = 8; g.strokeRect(wx - 4, wy - 4, 136, 158);
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(wx - 8, wy - 8, 144, 166);
  // painted lotus + cloud under the window
  g.save(); g.translate(ox, 300);
  for (let i = 0; i < 7; i++) {
    const a = -PI / 2 + (i - 3) * 0.36;
    g.save(); g.rotate(a + PI / 2);
    g.fillStyle = i % 2 ? PINK : WHITE;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-14, -26, 0, -50); g.quadraticCurveTo(14, -26, 0, 0); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
    g.restore();
  }
  g.fillStyle = MALA; g.beginPath(); g.ellipse(0, 6, 44, 10, 0, 0, TAU); g.fill(); g.stroke();
  g.restore();
  cloud(g, ox - 8, 420, 0.6, '#cfe6dc');
  // shading
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(x0, 0, x1, 0);
  sh.addColorStop(0, 'rgba(255, 240, 210, 0.12)');
  sh.addColorStop(1, 'rgba(40, 20, 30, 0.35)');
  g.fillStyle = sh; g.fillRect(0, 0, 340, 820);
  const dn = g.createLinearGradient(0, 400, 0, 820);
  dn.addColorStop(0, 'rgba(30, 20, 30, 0)');
  dn.addColorStop(1, 'rgba(30, 20, 30, 0.4)');
  g.fillStyle = dn; g.fillRect(0, 400, 340, 420);
  g.globalCompositeOperation = 'source-over';
  multiplyAtop(g, g.createPattern(plaster(), 'repeat'));
  multiplyAtop(g, g.createPattern(craq(), 'repeat'), 0.5);
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  const tg = ctx.createLinearGradient(0, CHIM.cy - CHIM.ry, 0, CHIM.cy + CHIM.ry);
  tg.addColorStop(0, '#7cc4a8');
  tg.addColorStop(1, '#2f7a64');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  // radial tile ribs
  ctx.save();
  ctx.clip(P.topFace);
  ctx.strokeStyle = 'rgba(20, 50, 40, 0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    ctx.beginPath();
    ctx.moveTo(CHIM.cx + Math.cos(a) * CHIM.ox, CHIM.cy + Math.sin(a) * CHIM.oy);
    ctx.lineTo(CHIM.cx + Math.cos(a) * CHIM.rx, CHIM.cy + Math.sin(a) * CHIM.ry);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#1a0f0a';
  ctx.fill(P.opening);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? 1 - imp : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 10, 4, CHIM.cx, CHIM.cy + 10, CHIM.ox * 1.2);
  og.addColorStop(0, `rgba(255, 224, 140, ${Math.min(1, 0.85 + boost * 0.2)})`);
  og.addColorStop(1, 'rgba(200, 110, 40, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.stroke(P.opening);
  ctx.stroke(P.topFace);
  radialGlow(ctx, CHIM.cx, CHIM.cy - 6, 230, '255,214,120', 0.3 + boost * 0.65, 'lighter');
  // incense-like golden smoke curls
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.25 + i / 3) % 1;
    const x = CH.cx + Math.sin(t + i * 2) * 20;
    const y = CH.topY - 30 - age * 320;
    ctx.strokeStyle = `rgba(250, 230, 190, ${0.35 * (1 - age) * smooth(age * 5)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let a = 0; a < TAU * 1.2; a += 0.3) { const r = 6 + a * 4 + age * 20; const px = x + Math.cos(a + t) * r; const py = y + Math.sin(a + t) * r * 0.6; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 1);
  const ng = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.cy + CHIM.ry);
  ng.addColorStop(0, '#5aa88e');
  ng.addColorStop(1, '#2a6a58');
  ctx.fillStyle = ng;
  ctx.fill(P.nearRing, 'evenodd');
  // dougong bracket frieze on the crown face
  ctx.save();
  ctx.clip(P.frontFace);
  ctx.fillStyle = '#2a6a58';
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy - 20, CHIM.rx * 2, 40);
  // glazed tile drip edge (small round ends)
  for (let x = CHIM.cx - CHIM.rx + 8; x < CHIM.cx + CHIM.rx; x += 16) {
    ctx.fillStyle = '#3e8c74';
    ctx.beginPath(); ctx.arc(x, CHIM.cy + 18 + Math.sqrt(Math.max(0, 1 - ((x - CHIM.cx) / CHIM.rx) ** 2)) * CHIM.ry - 2, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // bracket sets
  const by = CHIM.faceBottom - 22;
  ctx.fillStyle = CINN;
  ctx.fillRect(CHIM.cx - CHIM.rx, by, CHIM.rx * 2, 22);
  for (let x = CHIM.cx - CHIM.rx + 20; x < CHIM.cx + CHIM.rx; x += 44) {
    ctx.fillStyle = MALA; ctx.fillRect(x - 12, by + 2, 24, 8);
    ctx.fillStyle = LAPIS; ctx.fillRect(x - 7, by + 10, 14, 10);
    ctx.fillStyle = GOLD; ctx.fillRect(x - 3, by + 12, 6, 6);
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(CHIM.cx - CHIM.rx, by); ctx.lineTo(CHIM.cx + CHIM.rx, by); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.stroke(P.frontFace);
  ctx.beginPath(); ctx.moveTo(CHIM.bodyX0, CHIM.faceBottom); ctx.lineTo(CHIM.bodyX0, H + 50); ctx.moveTo(CHIM.bodyX0 + CHIM.bodyW, CHIM.faceBottom); ctx.lineTo(CHIM.bodyX0 + CHIM.bodyW, H + 50); ctx.stroke();
  // upturned eave corners (chiwei-like) on the crown ends
  for (const s of [-1, 1]) {
    const x = CHIM.cx + s * CHIM.rx;
    ctx.fillStyle = '#3e8c74';
    ctx.beginPath(); ctx.moveTo(x - s * 26, CHIM.cy + 4); ctx.quadraticCurveTo(x + s * 4, CHIM.cy + 2, x + s * 16, CHIM.cy - 22); ctx.quadraticCurveTo(x + s * 2, CHIM.cy + 14, x - s * 26, CHIM.cy + 18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  const sg0 = ctx.createLinearGradient(0, CHIM.faceBottom, 0, CHIM.faceBottom + 20);
  sg0.addColorStop(0, 'rgba(30, 14, 10, 0.5)');
  sg0.addColorStop(1, 'rgba(30, 14, 10, 0)');
  ctx.fillStyle = sg0;
  ctx.fillRect(CHIM.bodyX0, CHIM.faceBottom, CHIM.bodyW, 20);
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------
function rosette(ctx, x, y, r, col, core) {
  ctx.fillStyle = col;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, r * 0.28, a, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fill();
}

const GOLD_PARTS = { torso: [[-30, -120], [30, -60], [-40, -40], [10, -140], [60, -130]], hat: null, armFront: null, armBack: null };
const INK_SKIP = new Set(['cheek', 'mouth', 'buckleHole']);

const SANTA_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 13,
  blur: 9,
  line: INK,
  lineW: 2.6,
  slots: {
    coat: { fill: CINN, shade: '#86201a', light: 'rgba(255, 196, 150, 0.35)' },
    sleeve: { fill: CINN, shade: '#86201a', light: 'rgba(255, 196, 150, 0.32)' },
    sleeveBack: { fill: '#9a2a20', shade: '#5e140e' },
    hat: { fill: CINN, shade: '#86201a', light: 'rgba(255, 196, 150, 0.32)' },
    pants: { fill: '#a82e22', shade: '#661810' },
    pantsBack: { fill: '#7e2018', shade: '#4a100a' },
    fur: { fill: WHITE, shade: '#c6b494', light: 'rgba(255,255,255,0.8)' },
    furBack: { fill: '#d6c6a6', shade: '#a08c6a' },
    beard: { fill: '#f8f0e0', shade: '#a9bdb4', light: 'rgba(255,255,255,0.85)', shadeOff: 10 },
    skin: { fill: '#f4cfa6', shade: '#d8987a', light: 'rgba(255, 240, 220, 0.6)' },
    cheek: { fill: 'rgba(232, 100, 96, 0.55)', line: null },
    nose: { fill: '#ea8a74', shade: '#c0584a', light: 'rgba(255, 220, 200, 0.8)', shadeOff: 6 },
    mouth: { fill: '#8a2a20', line: null },
    eye: { fill: '#22120a' },
    boot: { fill: '#2a1c1a', shade: '#140c0a', light: 'rgba(200, 220, 240, 0.3)' },
    bootTop: { fill: MALA, shade: '#1d6450' },
    sole: { fill: '#140c0a', line: null },
    mitten: { fill: MALA, shade: '#1a5c48', light: 'rgba(200, 255, 230, 0.4)' },
    mittenBack: { fill: '#22735a', shade: '#134a3a' },
    belt: { fill: LAPIS, shade: '#142c66' },
    buckle: { fill: GOLD, shade: '#a87a20', light: 'rgba(255, 250, 210, 0.9)', shadeOff: 5 },
  },
  paintPart(ctx, name, part) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      if (e.open > 0.2) {
        // phoenix eye 丹凤眼: long upper lid sweeping up at the tail, dark iris
        ctx.fillStyle = '#fbf3e4';
        ctx.beginPath(); ctx.moveTo(-9, 2); ctx.quadraticCurveTo(0, -9 * e.open, 10, -1); ctx.quadraticCurveTo(0, 7 * e.open, -9, 2); ctx.fill();
        ctx.fillStyle = '#22120a';
        ctx.beginPath(); ctx.ellipse(2, -0.5, 4.8, 6.4 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3.4, -2.6 * e.open, 1.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-11, 3); ctx.quadraticCurveTo(0, -10 * e.open, 12, -3); ctx.quadraticCurveTo(14, -5, 15, -8); ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-8, 4); ctx.quadraticCurveTo(0, 7 * e.open, 9, 2); ctx.stroke();
      } else {
        ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
        ctx.beginPath();
        if (e.happy > 0.5) { ctx.moveTo(-9, 3); ctx.quadraticCurveTo(0, -8, 10, 2); ctx.lineTo(14, -3); } else { ctx.moveTo(-9, 1); ctx.quadraticCurveTo(0, 5, 10, 0); ctx.lineTo(14, -3); }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    if (INK_SKIP.has(name)) return;
    // calligraphic line weight: extra stroke on the shade side
    if (part.r > 14) {
      ctx.save();
      if (part.clip) ctx.clip(S.parts[part.clip].path);
      ctx.strokeStyle = 'rgba(58, 31, 18, 0.85)';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke(shiftPath(part.path, -LIGHT.x * 1.6, -LIGHT.y * 1.6));
      ctx.restore();
    }
    if (name === 'torso' || name === 'hat' || name === 'armFront' || name === 'legFront') {
      // gold-leaf 團花 medallions on the cinnabar robe
      ctx.save();
      ctx.clip(part.path);
      const rnd = mulberry32(name.length * 97);
      const n = name === 'torso' ? 7 : 3;
      for (let i = 0; i < n; i++) {
        let x;
        let y;
        if (name === 'torso') {
          const lp = GOLD_PARTS.torso[i % 5];
          const p = S.torsoM.transformPoint(new DOMPoint(lp[0] + (i > 4 ? 30 : 0), lp[1] + (i > 4 ? 60 : 0)));
          x = p.x; y = p.y;
        } else {
          x = part.c.x + (rnd() - 0.5) * part.r * 0.9;
          y = part.c.y + (rnd() - 0.5) * part.r * 0.9;
        }
        rosette(ctx, x, y, 10, 'rgba(232, 187, 74, 0.9)', CINN);
      }
      ctx.restore();
    }
    if (name === 'hem' || name === 'brim' || name === 'cuffFront') {
      // gold border line inside the fur trim
      ctx.save(); ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(232, 187, 74, 0.8)'; ctx.lineWidth = 3;
      ctx.stroke(shiftPath(part.path, 0, 5));
      ctx.restore();
    }
    if (name === 'beard') {
      ctx.save(); ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(58, 31, 18, 0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.restore();
    }
  },
};

const GIFT_MAT = {
  mode: 'soft', light: LIGHT, shadeOff: 8, blur: 4, line: INK, lineW: 2.4,
  slots: {
    box: { fill: '#1c1214', shade: '#0a0606', light: 'rgba(255, 200, 160, 0.3)' },
    boxTop: { fill: CINN },
    boxSide: { fill: '#120a0a' },
    ribbon: { fill: GOLD },
    bow: { fill: GOLD, shade: '#a87a20', light: 'rgba(255, 250, 210, 0.9)', shadeOff: 5 },
  },
  paintPart(ctx, name, part) {
    if (name !== 'front') return false;
    paintPath(ctx, part.path, GIFT_MAT.slots.box, GIFT_MAT, part);
    ctx.save(); ctx.clip(part.path);
    rosette(ctx, part.c.x + part.r * 0.45, part.c.y + part.r * 0.35, part.r * 0.3, 'rgba(232, 187, 74, 0.95)', CINN);
    rosette(ctx, part.c.x - part.r * 0.55, part.c.y - part.r * 0.35, part.r * 0.22, 'rgba(232, 187, 74, 0.9)', MALA);
    ctx.restore();
    return true;
  },
};

const SACK_MAT = {
  mode: 'soft', light: LIGHT, shadeOff: 24, blur: 14, line: INK, lineW: 3,
  fold: { color: 'rgba(10, 16, 40, 0.45)', width: 4 },
  slots: {
    body: { fill: '#2c4a96', shade: '#16245a', light: 'rgba(160, 200, 255, 0.35)' },
    frill: { fill: MALA, shade: '#1a5c48' },
    tie: { fill: CINN, shade: '#86201a' },
    patch: { fill: GOLD, shade: '#a87a20' },
  },
};

function drawSack(ctx) {
  const sy = roofYAt(STAGE.sack.x) + 12;
  contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 104, 18, '10,30,26', 0.5);
  const sack = buildSack(STAGE.sack.x, sy, 1);
  paintSack(ctx, sack, SACK_MAT);
  ctx.save(); ctx.clip(sack.body.path);
  for (const [x, y] of [[-40, -100], [10, -40], [-50, -30], [30, -110]]) rosette(ctx, STAGE.sack.x + x, sy + y, 11, 'rgba(232, 187, 74, 0.85)', CINN);
  ctx.restore();
  rosette(ctx, sack.patch.c.x, sack.patch.c.y, 10, CINN, LAPIS);
}

// Santa's long silk ribbon 飘带 (behind him, anchored at the shoulders)
function santaRibbon(ctx, pose, t) {
  const A = pose.shoulderBack;
  const ph = t * 2.6;
  // shawl 帔帛: rises from the shoulders in a big S-curve, ends fluttering up-left
  const r1 = wavyPath(A.x - 10, A.y + 4, -0.8, -0.6, 330, 46, 1.25, ph, 44);
  ribbon(ctx, r1, r1.map((_, i) => 34 - i * 0.5), MALA_L, '#1f6e58', ph);
  const B = pose.hip;
  const r2 = wavyPath(B.x - 34, B.y - 80, -0.97, 0.05, 290, 34, 1.5, ph + 1.4, 40);
  ribbon(ctx, r2, r2.map((_, i) => 28 - i * 0.48), PINK, CINN, ph + 0.8);
}

// ---------------------------------------------------------------------------
// Animated sky + FX
// ---------------------------------------------------------------------------
const CLOUDS = [
  { x: 200, y: 820, s: 0.9, col: '#f6ecd8', sp: 6, flip: 1 },
  { x: 640, y: 760, s: 0.7, col: '#cfe6dc', sp: 9, flip: -1 },
  { x: 980, y: 900, s: 0.8, col: '#f2cfc2', sp: 5, flip: 1 },
  { x: 420, y: 980, s: 0.6, col: '#f6ecd8', sp: 7, flip: -1 },
  { x: 120, y: 560, s: 0.55, col: '#f2cfc2', sp: 8, flip: 1 },
];

function drawSky(ctx, t) {
  for (const c of CLOUDS) {
    const x = ((c.x + t * c.sp + 200) % (W + 400)) - 200;
    cloud(ctx, x, c.y + Math.sin(t * 0.6 + c.x) * 6, c.s, c.col, c.flip);
  }
  apsara(ctx, 330 + Math.sin(t * 0.5) * 16, 640 + Math.sin(t * 1.1) * 10, 1.3, 1, t, 0);
  apsara(ctx, 800 + Math.sin(t * 0.6 + 1) * 10, 545 + Math.sin(t * 1.3 + 2) * 8, 1.05, -1, t, 2);
}

function petal(c, x, y, s, a, rot, col) {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.globalAlpha *= a;
  c.fillStyle = col;
  c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.7, 0, 0, s * 0.8); c.quadraticCurveTo(-s * 0.7, 0, 0, -s); c.fill();
  c.strokeStyle = 'rgba(58, 31, 18, 0.8)'; c.lineWidth = 1.2; c.stroke();
  c.restore();
}

function drawPetals(ctx, t, layer) {
  drift(ctx, t, { seed: 2181 + layer, count: layer === 2 ? 6 : 16, x0: 80, x1: 1020, y0: 250, y1: 1850, vy: 34 + layer * 30, vx: 14, sway: 30 + layer * 10, size: layer === 2 ? [12, 18] : [4 + layer * 3, 7 + layer * 3] }, (c, x, y, s, i) => {
    const col = i % 3 === 0 ? '#f6ecd8' : i % 3 === 1 ? PINK : '#e6b84a';
    if (layer === 2) { c.save(); c.filter = 'blur(3px)'; petal(c, x, y, s, 0.85, t * 1.5 + i, col); c.restore(); } else petal(c, x, y, s, 0.85, t * 1.5 + i, col);
  });
}

function drawImpact(ctx, pose) {
  impactBeam(ctx, pose, '255,214,120', { width: 180, height: 520, alpha: 0.6 });
  shockRing(ctx, pose, 'rgba(232, 187, 74, 0.95)', { rx: 280, ry: 62, width: 9 });
  shockRing(ctx, pose, 'rgba(200, 57, 42, 0.85)', { rx: 220, ry: 48, width: 5, delay: 0.06 });
  shockRing(ctx, pose, 'rgba(85, 184, 152, 0.85)', { rx: 160, ry: 36, width: 4, delay: 0.12 });
  // golden nimbus rings rising
  const k = impactK(pose, 0.6);
  if (k >= 0) {
    const a = Math.pow(1 - k, 1.4) * clamp(k * 12);
    for (let i = 0; i < 2; i++) {
      const r = 40 + (110 + i * 60) * Math.sqrt(k);
      ctx.strokeStyle = `rgba(255, 220, 120, ${a * (1 - i * 0.3)})`;
      ctx.lineWidth = 5 - i;
      ctx.beginPath(); ctx.arc(CH.cx, CH.topY - 40 - k * 120, r, 0, TAU); ctx.stroke();
    }
  }
  burst(ctx, pose, 2191, 24, (c, x, y, s, a, i, rnd, kk) => petal(c, x, y, s * 0.7, a, kk * 5 + i, i % 3 === 0 ? '#f6ecd8' : i % 3 === 1 ? PINK : GOLD), { speed: [180, 460], spread: 1.1, gravity: 160, size: [12, 20], dur: 0.75 });
  burst(ctx, pose, 2193, 16, (c, x, y, s, a) => {
    c.fillStyle = `rgba(255, 236, 160, ${a})`;
    c.beginPath(); c.arc(x, y, s * 0.22, 0, TAU); c.fill();
  }, { speed: [160, 420], spread: 1.3, gravity: 260, size: [8, 14] });
}

// ---------------------------------------------------------------------------
// Overlay: 卷草纹 scroll borders, craquelure, vignette
// ---------------------------------------------------------------------------
function scrollBand(g, x, y, w, h, horiz = true) {
  g.fillStyle = OCHRE;
  g.fillRect(x, y, w, h);
  g.strokeStyle = INK; g.lineWidth = 2;
  g.strokeRect(x + 2, y + 2, w - 4, h - 4);
  const L = horiz ? w : h;
  const step = 60;
  for (let s = 0; s < L; s += step) {
    g.save();
    if (horiz) g.translate(x + s + step / 2, y + h / 2); else { g.translate(x + w / 2, y + s + step / 2); g.rotate(PI / 2); }
    const k = h < w ? Math.min(h, 60) / 60 : Math.min(w, 60) / 60;
    g.scale(k, k);
    g.strokeStyle = MALA; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-30, 0); g.bezierCurveTo(-20, -18, 0, -18, 4, -4); g.bezierCurveTo(6, 6, -6, 8, -8, 0); g.stroke();
    g.strokeStyle = CINN; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 2); g.bezierCurveTo(10, 18, 28, 16, 30, 2); g.stroke();
    g.fillStyle = LAPIS; g.beginPath(); g.ellipse(18, -10, 6, 3.5, -0.5, 0, TAU); g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.arc(-8, 0, 2.5, 0, TAU); g.fill();
    g.restore();
  }
}

const frame = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  scrollBand(g, 0, 0, W, 66, true);
  scrollBand(g, 0, H - 60, W, 60, true);
  scrollBand(g, 0, 66, 22, H - 126, false);
  scrollBand(g, W - 22, 66, 22, H - 126, false);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = g.createPattern(plaster(), 'repeat');
  g.fillRect(0, 0, W, 66); g.fillRect(0, H - 60, W, 60); g.fillRect(0, 0, 22, H); g.fillRect(W - 22, 0, 22, H);
  g.globalCompositeOperation = 'source-over';
  const v = g.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.5, H * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(40, 20, 10, 0.5)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  return c;
});

export const DUNHUANG = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bg(), 0, 0);
    radialGlow(ctx, HALO.x, HALO.y, 300, '255,226,150', 0.22 + 0.05 * Math.sin(t * 1.7), 'lighter');
    drawSky(ctx, t);
    drawPetals(ctx, t, 0);
    drawChimneyBack(ctx, t, pose);
    drawSack(ctx);
    santaGroundShadows(ctx, pose, roofYAt, '10,30,26', 0.45);
    santaRibbon(ctx, pose, t);

    const S = paintSanta(ctx, pose, SANTA_MAT, { held: () => paintGift(ctx, pose.gift, GIFT_MAT) });
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).plaster, 'multiply', 1, [200, 650, 760, 720]);
    maskTexture(ctx, mask, pats(ctx).craq, 'multiply', 0.35, [200, 650, 760, 720]);
    maskRim(ctx, mask, LIGHT, 6, 'rgba(255, 226, 150, 1)', 0.6, 'screen');
    const imp = impactK(pose, 0.55);
    maskWash(ctx, mask, CH.cx - 20, CH.topY - 10, 320, '255,214,120', 0.3 + (imp >= 0 ? (1 - imp) * 0.6 : 0), 'soft-light');

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);
    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawPetals(ctx, t, 1);
    drawPetals(ctx, t, 2);
    // big soft cloud in the near lower-right corner (depth)
    ctx.save();
    ctx.filter = 'blur(6px)';
    ctx.globalAlpha = 0.9;
    cloud(ctx, 1010 + Math.sin(t * 0.4) * 10, 1600, 1.5, '#f6ecd8', -1);
    ctx.restore();
  },
  overlay(ctx, pose) {
    ctx.drawImage(frame(), 0, 0);
    impactFlash(ctx, pose, '255,226,150', 0.14, 0.12);
    ctx.globalAlpha = 0.35;
    ctx.drawImage(getTextures().filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
};

// Deterministic seeded procedural material textures & art-history drawing helpers.
// All textures are synthesized once at startup in pure JS/Canvas (<150 ms) with zero external assets.

export function mulberry32(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm(x, y, seed = 1, octaves = 4) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * vnoise(x * freq, y * freq, seed + i * 31);
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// 1. Stone Age rough sandstone cave wall (warm mottled ochre-umber rock)
function buildCaveWall() {
  const w = 270, h = 480;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n1 = fbm(x * 0.022, y * 0.022, 11, 4);
      const n2 = fbm(x * 0.085, y * 0.085, 29, 3);
      const strata = Math.sin(y * 0.06 + n1 * 4.5) * 0.08;
      const speck = hash2(x, y, 73) * 0.10 - 0.05;
      const v = Math.max(0, Math.min(1, 0.34 + n1 * 0.38 + (n2 - 0.5) * 0.24 + strata + speck));
      const idx = (y * w + x) * 4;
      d[idx]     = Math.round(62 + v * 116);  // warm ochre red
      d[idx + 1] = Math.round(38 + v * 74);   // sandstone brown
      d[idx + 2] = Math.round(24 + v * 44);   // dark cave umber
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // Subtle mineral rock cracks
  const rnd = mulberry32(8000);
  ctx.strokeStyle = 'rgba(20, 10, 5, 0.26)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    let px = rnd() * w, py = rnd() * h;
    ctx.moveTo(px, py);
    for (let s = 0; s < 8; s++) {
      px += (rnd() - 0.5) * 34;
      py += (rnd() - 0.35) * 28;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  return c;
}

// 2. Ancient Egyptian woven papyrus & limestone plaster
function buildPapyrus() {
  const w = 270, h = 480;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const mottle = fbm(x * 0.018, y * 0.018, 101, 4);
      const fiberH = vnoise(x * 0.04, y * 0.55, 131);
      const fiberV = vnoise(x * 0.55, y * 0.04, 157);
      const weave = (fiberH * 0.55 + fiberV * 0.45 - 0.5) * 0.18;
      const v = Math.max(0, Math.min(1, 0.72 + (mottle - 0.5) * 0.24 + weave));
      const idx = (y * w + x) * 4;
      d[idx]     = Math.round(182 + v * 58);
      d[idx + 1] = Math.round(150 + v * 54);
      d[idx + 2] = Math.round(98 + v * 46);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// 3. Tang Dunhuang weathered mineral plaster patina
function buildDunhuangPlaster() {
  const w = 270, h = 480;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.028, y * 0.028, 211, 4);
      const fine = hash2(x, y, 223) * 0.12 - 0.06;
      const v = Math.max(0, Math.min(1, 0.5 + (n - 0.5) * 0.5 + fine));
      const idx = (y * w + x) * 4;
      d[idx]     = Math.round(180 + v * 55);
      d[idx + 1] = Math.round(166 + v * 50);
      d[idx + 2] = Math.round(138 + v * 44);
      d[idx + 3] = Math.round(28 + v * 36); // soft mineral overlay
    }
  }
  ctx.putImageData(img, 0, 0);
  // Subtle aged mural craquelure hairlines
  const rnd = mulberry32(750);
  ctx.strokeStyle = 'rgba(42, 26, 14, 0.18)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    let px = rnd() * w, py = rnd() * h;
    ctx.moveTo(px, py);
    for (let s = 0; s < 6; s++) {
      px += (rnd() - 0.5) * 26;
      py += (rnd() - 0.5) * 26;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  return c;
}

// 4. Victorian archival cream cotton paper
function buildVictorianPaper() {
  const w = 270, h = 480;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.03, y * 0.03, 307, 4);
      const tooth = hash2(x, y, 311) * 0.07 - 0.035;
      const edgeX = Math.abs(x / w - 0.5) * 2;
      const edgeY = Math.abs(y / h - 0.5) * 2;
      const vig = Math.max(0, (Math.max(edgeX, edgeY) - 0.72) * 0.28);
      const v = Math.max(0, Math.min(1, 0.90 + (n - 0.5) * 0.10 + tooth - vig));
      const idx = (y * w + x) * 4;
      d[idx]     = Math.round(220 * v + 22);
      d[idx + 1] = Math.round(208 * v + 19);
      d[idx + 2] = Math.round(182 * v + 14);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// 5. Fine film grain tile (for cozy 2026 picture book & stained glass patina)
function buildFilmGrain() {
  const w = 256, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const g = Math.round(hash2(x, y, 509) * 255);
      const idx = (y * w + x) * 4;
      d[idx] = g;
      d[idx + 1] = g;
      d[idx + 2] = g;
      d[idx + 3] = 16;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

let cached = null;
export function getTextures() {
  if (!cached) {
    cached = {
      caveWall: buildCaveWall(),
      papyrus: buildPapyrus(),
      dunhuang: buildDunhuangPlaster(),
      victorianPaper: buildVictorianPaper(),
      filmGrain: buildFilmGrain(),
      pixelBuf: makeCanvas(135, 240), // exact 1/8 resolution for genuine 8-bit NES rendering
    };
  }
  return cached;
}

// ---- Shared procedural art-history stroke helpers ----

// Multi-pass dry-brush jittered path (gives hand-painted charcoal/ochre cave art look)
export function dryBrushPolyline(ctx, pts, width, color, seed = 1, passes = 3, jitter = 4.2) {
  const rnd = mulberry32(seed);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  for (let p = 0; p < passes; p++) {
    ctx.globalAlpha = p === 0 ? 0.88 : 0.42;
    ctx.lineWidth = width * (p === 0 ? 1.0 : 0.6 + rnd() * 0.45);
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = (rnd() - 0.5) * jitter * (p + 0.5);
      const jy = (rnd() - 0.5) * jitter * (p + 0.5);
      if (i === 0) ctx.moveTo(x + jx, y + jy);
      else ctx.lineTo(x + jx, y + jy);
    });
    ctx.stroke();
  }
  ctx.restore();
}

// Draw procedural parallel/cross-hatching lines clipped inside the path created by `pathFn`.
// Preserves clean canvas state and NEVER leaks hatching lines into subsequent strokes!
export function fillHatching(ctx, pathFn, x, y, w, h, spacing = 10, angleDeg = -38, color = 'rgba(26,20,16,0.68)', lineWidth = 1.6, cross = false) {
  ctx.save();
  pathFn();
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const diag = Math.hypot(w, h) * 0.72;
  const angles = cross ? [angleDeg, angleDeg + 78] : [angleDeg];
  for (const deg of angles) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.beginPath();
    for (let u = -diag; u <= diag; u += spacing) {
      ctx.moveTo(u, -diag);
      ctx.lineTo(u, diag);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.beginPath(); // clear leftover hatch path cleanly
}

// Reusable tied-top plump Santa gift sack path resting solidly on the roof
export function sackPath(ctx, cx, baseY, s = 1) {
  ctx.beginPath();
  ctx.moveTo(cx - 58 * s, baseY);
  ctx.bezierCurveTo(cx - 98 * s, baseY - 22 * s, cx - 96 * s, baseY - 122 * s, cx - 28 * s, baseY - 148 * s);
  ctx.lineTo(cx - 46 * s, baseY - 182 * s);
  ctx.quadraticCurveTo(cx - 4 * s, baseY - 170 * s, cx + 26 * s, baseY - 184 * s);
  ctx.lineTo(cx + 12 * s, baseY - 148 * s);
  ctx.bezierCurveTo(cx + 88 * s, baseY - 126 * s, cx + 96 * s, baseY - 20 * s, cx + 58 * s, baseY);
  ctx.closePath();
}

// 4-point or 5-point sparkle star
export function drawSparkle(ctx, x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.24;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Helper for rounded rect path
export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

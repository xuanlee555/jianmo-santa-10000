// ERA 17: AD 9999 — Cosmic Nebula Grand Finale (宇宙星云终章)
// Deep-space Milky Way & Pillars-of-Creation nebula vista, Celestial Constellation Astral Santa,
// floating crystalline orbital asteroid ridge, luminous Wormhole Singularity portal, Tesseract gift, Supernova Burst!

import { W, H, STAGE, roofYAt, clamp, lerp } from '../rig.js';
import { mulberry32, fbm } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, shiftPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, impactBeam, shockRing, burst, puff, impactK, impactFlash } from '../fx.js';
import {
  PI, TAU, CH, makeCanvas, lazy, pixelTile, roofArea,
  drawCrossStar, drawHexStar, silMask, maskRim, maskWash, drift,
} from './part5_common.js';

const LIGHT = { x: 0.72, y: -0.69 };  // Wormhole & grand spiral galaxy starlight from right/upper-right
const LIGHT2 = { x: -0.78, y: -0.62 }; // Nebula pillar violet backlight from upper-left
const GOLD = '#ffe082';
const VIOLET = '#b97aff';
const CYAN = '#6ce2ff';
const FONT = '"Georgia", "PingFang SC", "Hiragino Sans", serif';

let curT = 0;

// ---------------------------------------------------------------------------
// Glowing stroke helper for celestial gold / nebula lines
// ---------------------------------------------------------------------------
function starStroke(ctx, path, color, w, core = '#ffffff', alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.22 * alpha;
  ctx.lineWidth = w * 3.8;
  ctx.stroke(path);
  ctx.globalAlpha = 0.55 * alpha;
  ctx.lineWidth = w * 1.8;
  ctx.stroke(path);
  ctx.globalAlpha = 0.95 * alpha;
  ctx.lineWidth = w;
  ctx.stroke(path);
  if (core) {
    ctx.strokeStyle = core;
    ctx.globalAlpha = 0.85 * alpha;
    ctx.lineWidth = Math.max(0.8, w * 0.42);
    ctx.stroke(path);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Cached Procedural Nebula Texture + Deep-Space Milky Way & Pillars Vista
// ---------------------------------------------------------------------------
const GALAXY = { x: 786, y: 562 };

// Fast 270x480 procedural fBm volumetric nebula & organic JWST Pillars-of-Creation dust clouds!
const nebulaPlate = lazy(() => {
  const pw = 270;
  const ph = 480;
  return pixelTile(pw, ph, (x, y) => {
    const nx = x / pw;
    const ny = y / ph;
    // Multi-scale domain-warped cosmic gas turbulence
    const wx = (fbm(nx * 3.4, ny * 3.4, 9991, 3) - 0.5) * 1.45;
    const wy = (fbm(nx * 3.4 + 4.1, ny * 3.4 + 1.7, 9992, 3) - 0.5) * 1.45;
    const n1 = fbm(nx * 3.6 + wx, ny * 3.6 + wy, 9993, 4);
    const n2 = fbm(nx * 7.2 - wy * 0.85, ny * 7.2 + wx * 0.85, 9994, 4);
    const n3 = fbm(nx * 13.0 + wx * 0.4, ny * 13.0 - wy * 0.4, 9998, 3);

    // Sweeping Milky Way galactic arch from lower-left (0, 0.74) up to upper-right (1, 0.22)
    const bandY = 0.74 - nx * 0.52 + Math.sin(nx * 3.8 + 0.4) * 0.055;
    const distBand = Math.abs(ny - bandY + (n2 - 0.5) * 0.09);
    const mw = Math.exp(-(distBand * distBand) / 0.018);
    // Dark cosmic dust rift carving organically down the center of the Milky Way
    const rift = Math.exp(-(distBand * distBand) / 0.0016) * clamp((n2 - 0.36) * 2.2);

    // Organic JWST Pillars-of-Creation cosmic dust columns on far left & far right flanks
    // (turbulent height profiles + billowing density + glowing ionized rim along cloud edges!)
    const leftPillarX = Math.abs(nx - (0.14 + (n1 - 0.5) * 0.14));
    const leftPillarMask = clamp(1 - leftPillarX / (0.11 + (ny - 0.36) * 0.12)) * clamp((ny - (0.37 + (n2 - 0.5) * 0.14)) * 7.5);
    const rightPillarX = Math.abs(nx - (0.89 + (n1 - 0.5) * 0.12));
    const rightPillarMask = clamp(1 - rightPillarX / (0.10 + (ny - 0.40) * 0.11)) * clamp((ny - (0.41 + (n2 - 0.5) * 0.14)) * 7.5);
    const pillarRaw = Math.max(leftPillarMask, rightPillarMask) * clamp(0.45 + n2 * 0.9 + (n3 - 0.5) * 0.55);
    const pillarCore = clamp((pillarRaw - 0.46) * 2.8);
    // Soft luminous ionized gold/cyan/magenta rim along the gaseous boundary of the JWST dust pillars!
    const pillarRim = Math.exp(-Math.pow((pillarRaw - 0.44) / 0.19, 2)) * clamp(0.45 + n3 * 0.85);

    // Keep central area behind Santa slightly deeper indigo so his golden constellation silhouette pops!
    const santaPocket = Math.exp(-(((nx - 0.45) * (nx - 0.45)) / 0.032 + ((ny - 0.57) * (ny - 0.57)) / 0.022));
    const badgeCalm = Math.exp(-(((nx - 0.50) * (nx - 0.50)) / 0.035 + ((ny - 0.22) * (ny - 0.22)) / 0.01));

    const cloud = clamp((n1 - 0.32) * 2.15) * (1 - 0.44 * santaPocket) * (1 - 0.48 * badgeCalm);
    const wisps = clamp((n2 - 0.42) * 2.5);
    const sapphire = clamp((n2 - 0.48) * 2.6) * mw;

    // Lush JWST cosmic palette: deep obsidian void + magenta + royal violet + sapphire-cyan + stardust gold
    let r = 4 + cloud * 124 + mw * 92 * n1 + wisps * 46 + pillarRim * (nx < 0.5 ? 148 : 162);
    let g = 2 + cloud * 34 + mw * 62 * n2 + sapphire * 125 + pillarRim * (nx < 0.5 ? 112 : 68);
    let b = 15 + cloud * 168 + mw * 140 * n1 + sapphire * 155 + wisps * 68 + pillarRim * (nx < 0.5 ? 92 : 168);

    // Darken dense dusty pillar interiors & Milky Way dust rift realistically
    const dustDark = clamp(pillarCore * 0.72 + rift * 0.48, 0, 0.82);
    r = r * (1 - dustDark) + 14 * dustDark;
    g = g * (1 - dustDark) + 6 * dustDark;
    b = b * (1 - dustDark) + 28 * dustDark;

    return [Math.round(clamp(r, 0, 255)), Math.round(clamp(g, 0, 255)), Math.round(clamp(b, 0, 255)), 255];
  });
});

function paintSpiralGalaxy(g, cx, cy) {
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.34);
  g.scale(1, 0.44);

  // Soft outer galactic halo
  const halo = g.createRadialGradient(0, 0, 6, 0, 0, 175);
  halo.addColorStop(0, 'rgba(255, 244, 210, 0.92)');
  halo.addColorStop(0.22, 'rgba(255, 198, 134, 0.52)');
  halo.addColorStop(0.55, 'rgba(154, 102, 255, 0.24)');
  halo.addColorStop(1, 'rgba(40, 20, 120, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, 0, 175, 0, TAU);
  g.fill();

  // Twin logarithmic spiral arms composed of luminous star clusters & dust clouds
  const rnd = mulberry32(9995);
  g.globalCompositeOperation = 'lighter';
  for (let arm = 0; arm < 2; arm++) {
    const baseA = arm * PI;
    for (let i = 0; i < 110; i++) {
      const u = i / 110;
      const theta = baseA + u * 4.4;
      const rad = 10 + Math.pow(u, 1.15) * 142;
      const jitter = (rnd() - 0.5) * (10 + u * 26);
      const px = Math.cos(theta) * rad + Math.cos(theta + PI / 2) * jitter;
      const py = Math.sin(theta) * rad + Math.sin(theta + PI / 2) * jitter;
      const sz = (1 - u * 0.65) * (5 + rnd() * 14);
      const col = u < 0.28 ? '255,228,162' : u < 0.65 ? '194,142,255' : '106,204,255';
      const a = (1 - u * 0.72) * (0.14 + rnd() * 0.2);
      const pg = g.createRadialGradient(px, py, 0, px, py, sz);
      pg.addColorStop(0, `rgba(${col},${a})`);
      pg.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = pg;
      g.beginPath();
      g.arc(px, py, sz, 0, TAU);
      g.fill();
      if (rnd() > 0.6) {
        g.fillStyle = `rgba(255, 250, 240, ${(1 - u * 0.6) * 0.85})`;
        g.beginPath();
        g.arc(px, py, 1.0 + rnd() * 1.4, 0, TAU);
        g.fill();
      }
    }
  }
  // Blazing galactic nucleus
  const nuc = g.createRadialGradient(0, 0, 0, 0, 0, 34);
  nuc.addColorStop(0, 'rgba(255, 255, 248, 1)');
  nuc.addColorStop(0.45, 'rgba(255, 224, 146, 0.82)');
  nuc.addColorStop(1, 'rgba(255, 160, 120, 0)');
  g.fillStyle = nuc;
  g.beginPath();
  g.arc(0, 0, 34, 0, TAU);
  g.fill();
  g.restore();
}

function paintCosmicAsteroidRoof(g) {
  // Sculpted 3D-faceted Obsidian-Amethyst Crystalline Asteroid Ridge + Golden Celestial Orbital Bridge along roofYAt(x)
  const rArea = roofArea(0, 40);
  g.save();
  g.clip(rArea);

  const bg = g.createLinearGradient(0, 1220, 0, H);
  bg.addColorStop(0, '#180d3a');
  bg.addColorStop(0.4, '#0c0622');
  bg.addColorStop(1, '#04020e');
  g.fillStyle = bg;
  g.fillRect(-40, 1180, W + 80, H);

  // Cohesive triangulated 3D crystal mesh (shared vertices -> sharp interlocking crystalline rock faces!)
  const rnd = mulberry32(9997);
  const cols = 13;
  const rows = 10;
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const rowPts = [];
    for (let c = 0; c <= cols; c++) {
      const bx = -60 + (c / cols) * (W + 120);
      const by = roofYAt(bx) + 16 + r * 68;
      const jx = (r === 0 ? 0 : (rnd() - 0.5) * 44);
      const jy = (r === 0 ? 0 : (rnd() - 0.5) * 28);
      rowPts.push([bx + jx, by + jy]);
    }
    grid.push(rowPts);
  }
  const triFill = (a, b, cPt, rIdx, shade) => {
    const p = new Path2D();
    p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); p.lineTo(cPt[0], cPt[1]); p.closePath();
    const fade = Math.max(0.2, 1 - rIdx * 0.085);
    // Directional lighting from upper-right wormhole/galaxy across each faceted crystal plane
    const luma = clamp(0.14 + shade * 0.34, 0.08, 0.55) * fade;
    const R = Math.round(28 + luma * 112);
    const G = Math.round(14 + luma * 58);
    const B = Math.round(62 + luma * 195);
    g.fillStyle = `rgb(${R},${G},${B})`;
    g.fill(p);
    // Subtle iridescent crystal ridge seam
    g.strokeStyle = shade > 0.65
      ? `rgba(255, 224, 138, ${0.32 * fade})`
      : `rgba(154, 126, 255, ${0.22 * fade})`;
    g.lineWidth = shade > 0.72 ? 1.8 : 1.1;
    g.stroke(p);
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p00 = grid[r][c];
      const p10 = grid[r][c + 1];
      const p01 = grid[r + 1][c];
      const p11 = grid[r + 1][c + 1];
      const flip = ((r + c) & 1) === 0;
      const s1 = rnd();
      const s2 = rnd();
      if (flip) {
        triFill(p00, p10, p11, r, s1);
        triFill(p00, p11, p01, r, s2);
      } else {
        triFill(p00, p10, p01, r, s1);
        triFill(p10, p11, p01, r, s2);
      }
    }
  }

  // Luminous golden molten stardust veins snaking gently through crystal fault lines
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let v = 0; v < 4; v++) {
    const vp = new Path2D();
    let cx = 140 + v * 210;
    let cy = roofYAt(cx) + 20;
    vp.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rnd() - 0.5) * 90;
      cy += 65 + rnd() * 40;
      vp.lineTo(cx, cy);
    }
    starStroke(g, vp, v % 2 === 0 ? '#ffd878' : '#a878ff', 1.6, '#fffbe8', 0.45);
  }
  g.restore();

  // Deep shadow vignette toward bottom edge
  const botFade = g.createLinearGradient(0, 1460, 0, H);
  botFade.addColorStop(0, 'rgba(4, 2, 14, 0)');
  botFade.addColorStop(1, 'rgba(4, 2, 14, 0.78)');
  g.fillStyle = botFade;
  g.fillRect(0, 1460, W, H - 1460);
  g.restore();

  // Radiant Golden Celestial Orbital Ring / Astrolabe Bridge crowning roofYAt(x)!
  const crest = new Path2D();
  crest.moveTo(-40, roofYAt(-40));
  crest.lineTo(W + 40, roofYAt(W + 40));
  const subCrest = new Path2D();
  subCrest.moveTo(-40, roofYAt(-40) + 16);
  subCrest.lineTo(W + 40, roofYAt(W + 40) + 16);
  starStroke(g, crest, '#ffd978', 4.2, '#fffef0', 0.95);
  starStroke(g, subCrest, '#9e70ff', 2.2, '#e8d8ff', 0.65);

  // Fine astronomical degree tick marks between the dual orbital rails!
  g.save();
  g.strokeStyle = 'rgba(255, 228, 152, 0.65)';
  g.lineWidth = 1.6;
  for (let x = 20; x < W; x += 26) {
    const y = roofYAt(x);
    const major = (x % 104 === 20);
    g.beginPath();
    g.moveTo(x, y + 2);
    g.lineTo(x, y + (major ? 15 : 9));
    g.stroke();
    if (major) {
      g.fillStyle = '#fff5cc';
      g.beginPath();
      g.arc(x, y + 1, 2.8, 0, TAU);
      g.fill();
    }
  }
  g.restore();
}

const bgCosmos = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // 1. Procedural deep-space volumetric nebula & organic Pillars-of-Creation dust clouds!
  g.imageSmoothingEnabled = true;
  g.drawImage(nebulaPlate(), 0, 0, W, H);

  // Additional luminous cosmic gas highlights (magenta, violet, sapphire, stardust gold)
  const nebSpots = [
    [200, 620, 360, '216,56,168', 0.22],
    [820, 720, 380, '110,48,228', 0.24],
    [540, 860, 440, '28,156,232', 0.14],
    [290, 960, 310, '255,196,96', 0.16],
    [762, 1080, 340, '180,92,255', 0.20],
  ];
  for (const [x, y, r, rgb, a] of nebSpots) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(0.5, `rgba(${rgb},${a * 0.42})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 2. Distant Grand Spiral Galaxy (upper-right, clear of badge & overlay text!)
  paintSpiralGalaxy(g, GALAXY.x, GALAXY.y);

  // 4. Deep Multi-Spectral Starfield (360 crisp stars + concentrated Milky Way stardust)
  const rnd = mulberry32(9999);
  const specCols = ['255,255,255', '202,232,255', '255,232,178', '255,196,242', '186,204,255'];
  for (let i = 0; i < 360; i++) {
    let sx = rnd() * W;
    let sy = rnd() * 1320;
    // Half the stars cluster gently along the sweeping Milky Way arch
    if (i < 160) {
      const nx = sx / W;
      const archY = (0.72 - nx * 0.52 + Math.sin(nx * 4.2) * 0.06) * H;
      sy = archY + (rnd() - 0.5) * (rnd() * 380);
    }
    const inBadge = sx > 400 && sx < 685 && sy > 395 && sy < 475;
    const r = (inBadge ? 0.6 : 0.7) + Math.pow(rnd(), 2.4) * 2.4;
    const col = specCols[Math.floor(rnd() * specCols.length)];
    const a = (inBadge ? 0.42 : 0.45) + rnd() * 0.55;
    g.fillStyle = `rgba(${col},${a})`;
    g.beginPath();
    g.arc(sx, sy, r, 0, TAU);
    g.fill();
    if (!inBadge && r > 2.45) {
      drawHexStar(g, sx, sy, r * 6.5, `rgb(${col})`, 0.78, rnd() * 0.5);
    }
  }

  // 5. Floating crystalline asteroid shelf & golden orbital ring roof
  paintCosmicAsteroidRoof(g);

  return c;
});

// ---------------------------------------------------------------------------
// Cached Internal Starfield Tile clipped inside Astral Santa
// ---------------------------------------------------------------------------
const astralStarTile = lazy(() => {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  const rnd = mulberry32(99991);
  // Subtle nebula swirl inside astral body
  const ng = g.createRadialGradient(128, 128, 10, 128, 128, 130);
  ng.addColorStop(0, 'rgba(255, 110, 196, 0.22)');
  ng.addColorStop(0.5, 'rgba(120, 80, 255, 0.16)');
  ng.addColorStop(1, 'rgba(40, 180, 255, 0.06)');
  g.fillStyle = ng;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 85; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 0.7 + Math.pow(rnd(), 2.2) * 1.9;
    g.fillStyle = i % 3 === 0 ? 'rgba(255, 236, 168, 0.92)' : i % 4 === 0 ? 'rgba(180, 236, 255, 0.88)' : 'rgba(255, 255, 255, 0.9)';
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  return c;
});
let astralPat = null;
function getAstralPat(ctx) {
  if (!astralPat) astralPat = ctx.createPattern(astralStarTile(), 'repeat');
  return astralPat;
}

// ---------------------------------------------------------------------------
// Celestial Constellation / Cosmic Astral Santa Material
// ---------------------------------------------------------------------------
const ASTRAL_COAT = new Set(['torso', 'hat', 'armFront', 'armBack', 'legFront', 'legBack']);
const STARLIGHT_FUR = new Set(['beard', 'mustache', 'brow', 'brim', 'pompom', 'hem', 'strip', 'cuffFront', 'cuffBack']);

const SANTA_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 12,
  blur: 6,
  line: 'rgba(255, 224, 146, 0.72)',
  lineW: 2.0,
  slots: {
    coat:       { fill: '#6c164f', shade: '#1f0836', light: 'rgba(255, 164, 214, 0.35)' },
    sleeve:     { fill: '#6a164d', shade: '#1e0834', light: 'rgba(255, 164, 214, 0.35)' },
    sleeveBack: { fill: '#420e3a', shade: '#120524' },
    hat:        { fill: '#701852', shade: '#220938', light: 'rgba(255, 174, 218, 0.38)' },
    pants:      { fill: '#481044', shade: '#16062c' },
    pantsBack:  { fill: '#2e0a32', shade: '#0e041e' },
    fur:        { fill: '#fff8e6', shade: '#b59ef2', light: 'rgba(255, 252, 230, 0.95)', line: 'rgba(255, 226, 138, 0.85)' },
    furBack:    { fill: '#dcd2fa', shade: '#7c64b8', line: 'rgba(216, 190, 255, 0.7)' },
    beard:      { fill: '#fff9ec', shade: '#bda8f6', light: 'rgba(255, 254, 240, 0.98)', line: 'rgba(255, 228, 146, 0.9)' },
    skin:       { fill: '#fae0cf', shade: '#8a62a8', light: 'rgba(255, 248, 226, 0.78)', line: 'rgba(255, 220, 160, 0.7)' },
    cheek:      { fill: 'rgba(255, 118, 174, 0.45)', line: null },
    nose:       { fill: '#ff7ca8', shade: '#aa2c6e', light: 'rgba(255, 242, 248, 0.92)', line: 'rgba(255, 210, 170, 0.75)', shadeOff: 5 },
    mouth:      { fill: '#721848', line: null },
    eye:        { fill: '#fff6c6' },
    boot:       { fill: '#181038', shade: '#070416', light: 'rgba(130, 216, 255, 0.4)', line: 'rgba(255, 218, 126, 0.8)' },
    bootTop:    { fill: '#ffd97a', shade: '#9e6c1e', light: '#fffbe6', line: '#fff0b2' },
    sole:       { fill: '#ffd97a', line: null },
    mitten:     { fill: '#1a7a8e', shade: '#0a2e4c', light: 'rgba(160, 246, 255, 0.55)', line: 'rgba(146, 236, 255, 0.85)' },
    mittenBack: { fill: '#12546c', shade: '#072038', line: 'rgba(116, 200, 235, 0.75)' },
    belt:       { fill: '#160c32', shade: '#080418', line: 'rgba(255, 220, 122, 0.8)' },
    buckle:     { fill: '#ffe484', shade: '#ba7c1c', light: '#ffffff', line: '#fff8d4', shadeOff: 5 },
  },
  paintPart(ctx, name, part, spec, S) {
    // Glowing Cosmic Starlight Eye!
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      if (e.open > 0.16) {
        // Deep sapphire celestial iris with luminous golden star pupil
        ctx.fillStyle = '#1b1140';
        ctx.beginPath();
        ctx.ellipse(0, 0.2, 7.2, 9.8 * e.open, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#ffe696';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Glowing golden-white 4-point star iris center!
        ctx.globalCompositeOperation = 'lighter';
        drawCrossStar(ctx, 1.2, -0.5, 9.5, 9.5 * e.open, '#ffe07a', 0.96, '#ffffff');
      } else {
        ctx.strokeStyle = '#fff0a6';
        ctx.lineWidth = 3.8;
        ctx.shadowColor = '#ffd866';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-8, 3);
          ctx.quadraticCurveTo(0, -8.8, 8, 3);
        } else {
          ctx.moveTo(-7, 0);
          ctx.quadraticCurveTo(0, 4.5, 7, 0);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }

    // Astral nebula body parts (crimson-violet cosmos + clipped internal twinkling stars + golden rim stroke!)
    if (ASTRAL_COAT.has(name)) {
      const clip = part.clip ? S.parts[part.clip].path : null;
      ctx.save();
      if (clip) ctx.clip(clip);
      const r = part.r || 60;
      const gr = ctx.createLinearGradient(
        part.c.x + LIGHT.x * r, part.c.y + LIGHT.y * r,
        part.c.x - LIGHT.x * r, part.c.y - LIGHT.y * r,
      );
      const back = name.endsWith('Back');
      gr.addColorStop(0, back ? '#5e1648' : '#a81e5c'); // Distinct festive cosmic crimson highlight!
      gr.addColorStop(0.45, back ? '#2c0b3a' : '#4a124e');
      gr.addColorStop(1, back ? '#100522' : '#180834');
      ctx.fillStyle = gr;
      ctx.fill(part.path);

      // Clipped living starfield inside Santa's astral body!
      ctx.save();
      ctx.clip(part.path);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = back ? 0.45 : 0.72;
      ctx.fillStyle = getAstralPat(ctx);
      ctx.fill(part.path);
      // Animated micro twinkling stars inside the torso/hat
      const rnd = mulberry32(name.length * 131 + 999);
      const count = name === 'torso' ? 18 : 8;
      for (let i = 0; i < count; i++) {
        const a = rnd() * TAU;
        const d = Math.sqrt(rnd()) * r * 0.92;
        const sx = part.c.x + Math.cos(a) * d;
        const sy = part.c.y + Math.sin(a) * d;
        const tw = 0.45 + 0.55 * Math.sin(curT * (3 + rnd() * 4) + i * 2.1);
        ctx.fillStyle = i % 3 === 0 ? `rgba(255, 232, 154, ${tw})` : `rgba(255, 255, 255, ${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.2 + rnd() * 1.4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // Delicate luminous golden-rose astral edge outline
      ctx.strokeStyle = back ? 'rgba(210, 150, 255, 0.55)' : 'rgba(255, 218, 138, 0.82)';
      ctx.lineWidth = back ? 1.8 : 2.3;
      ctx.lineJoin = 'round';
      ctx.stroke(part.path);
      ctx.restore();
      return true;
    }

    // Ethereal radiant starlight fur & beard!
    if (STARLIGHT_FUR.has(name)) {
      const clip = part.clip ? S.parts[part.clip].path : null;
      ctx.save();
      if (clip) ctx.clip(clip);
      const r = part.r || 40;
      const gr = ctx.createRadialGradient(
        part.c.x + LIGHT.x * r * 0.3, part.c.y + LIGHT.y * r * 0.3, r * 0.05,
        part.c.x, part.c.y, r * 1.25,
      );
      const back = name.endsWith('Back');
      gr.addColorStop(0, back ? '#e6deff' : '#fffdf4');
      gr.addColorStop(0.55, back ? '#aba0dc' : '#f4e6ff');
      gr.addColorStop(1, back ? '#6854a4' : '#a88de8');
      ctx.fillStyle = gr;
      ctx.fill(part.path);
      ctx.strokeStyle = back ? 'rgba(216, 198, 255, 0.65)' : 'rgba(255, 232, 158, 0.88)';
      ctx.lineWidth = 2.0;
      ctx.lineJoin = 'round';
      ctx.stroke(part.path);
      ctx.restore();
      return true;
    }

    return false;
  },
  afterPart(ctx, name, part, S) {
    if (name === 'beard') {
      // Glowing stardust curl trails inside Santa's cosmic beard!
      ctx.save();
      ctx.clip(part.path);
      starStroke(ctx, S.beardCurls, '#ffd974', 2.2, '#ffffff', 0.78);
      ctx.restore();
    } else if (name === 'nose') {
      // Tiny stardust twinkle on nose
      drawCrossStar(ctx, part.c.x + 2, part.c.y - 2, 7.5, 7.5, '#ffe8b0', 0.9, '#ffffff');
    } else if (name === 'belt') {
      // Golden celestial orbital line along Santa's belt
      ctx.save();
      ctx.clip(part.path);
      ctx.clip(S.parts.torso.path);
      ctx.strokeStyle = 'rgba(255, 224, 130, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const tm = S.torsoM;
      ctx.transform(tm.a, tm.b, tm.c, tm.d, tm.e, tm.f);
      ctx.moveTo(-120, -23);
      ctx.lineTo(120, -23);
      ctx.stroke();
      ctx.restore();
    }
  },
};

// Golden Constellation Lines & Star Nodes tracing Santa's celestial silhouette & joints (keeping face crystal-clear!)
function drawSantaConstellation(ctx, pose, t) {
  const links = [
    [pose.hatBase, pose.hatMid],
    [pose.hatMid, pose.hatTip],
    [pose.chest, pose.belly],
    [pose.belly, pose.hip],
    [pose.chest, pose.shoulderFront],
    [pose.shoulderFront, pose.elbowFront],
    [pose.elbowFront, pose.handFront],
    [pose.hip, pose.kneeFront],
    [pose.kneeFront, pose.footFront],
    [pose.beardMid, pose.beardTip],
  ];

  // Subtle glowing golden constellation line lattice
  const net = new Path2D();
  for (const [a, b] of links) {
    net.moveTo(a.x, a.y);
    net.lineTo(b.x, b.y);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255, 224, 134, 0.46)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([7, 5]);
  ctx.stroke(net);
  ctx.setLineDash([]);

  // Glowing star nodes at key celestial joints (never obscuring face/eye!)
  const nodes = [
    [pose.hatBase, 10],
    [pose.hatMid, 12],
    [pose.chest, 13],
    [pose.belly, 11],
    [pose.hip, 12],
    [pose.shoulderFront, 12],
    [pose.elbowFront, 11],
    [pose.handFront, 10],
    [pose.kneeFront, 11],
    [pose.beardTip, 11],
  ];
  nodes.forEach(([pt, r], idx) => {
    const tw = 0.72 + 0.28 * Math.sin(t * 4.5 + idx * 1.3);
    drawCrossStar(ctx, pt.x, pt.y, r * tw, r * tw, '#ffe07d', 0.85 * tw, '#ffffff', 0.12);
  });

  // Crisp blazing POLARIS NORTH STAR crowning Santa's hat pompom!
  const pol = 0.88 + 0.12 * Math.sin(t * 5.2);
  radialGlow(ctx, pose.hatTip.x, pose.hatTip.y, 44, '255,224,132', 0.38 * pol, 'lighter');
  drawHexStar(ctx, pose.hatTip.x, pose.hatTip.y, 34 * pol, '#ffe694', 0.96, t * 0.22);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Radiant Floating 4D Tesseract / Crystalline Starlight Gift Prism!
// ---------------------------------------------------------------------------
const GIFT_MAT = {
  mode: 'flat',
  line: null,
  lineW: 0,
  slots: {
    box:     { fill: '#2a1668' },
    boxTop:  { fill: '#4b2a9e' },
    boxSide: { fill: '#1a0d4a' },
    ribbon:  { fill: GOLD },
    bow:     { fill: '#fff4bc' },
  },
  paintPart(ctx, name, part, spec, G) {
    if (name === 'front' || name === 'top' || name === 'side') {
      ctx.save();
      // Translucent glowing crystal prism body
      const gr = ctx.createRadialGradient(part.c.x, part.c.y, 2, part.c.x, part.c.y, part.r * 1.3);
      gr.addColorStop(0, name === 'top' ? 'rgba(190, 232, 255, 0.88)' : 'rgba(130, 108, 255, 0.82)');
      gr.addColorStop(0.55, name === 'side' ? 'rgba(34, 18, 92, 0.86)' : 'rgba(66, 36, 156, 0.84)');
      gr.addColorStop(1, 'rgba(20, 10, 56, 0.92)');
      ctx.fillStyle = gr;
      ctx.fill(part.path);

      // Nested glowing 4D tesseract inner hypercube inside front crystal face!
      if (name === 'front') {
        ctx.save();
        ctx.clip(part.path);
        const pul = 0.78 + 0.22 * Math.sin(curT * 7.5);
        radialGlow(ctx, part.c.x, part.c.y, 34, '255,232,146', 0.65 * pul, 'lighter');
        // Inner floating tesseract square + 4 diagonal struts to outer corners
        ctx.transform(G.m.a, G.m.b, G.m.c, G.m.d, G.m.e, G.m.f);
        const tess = new Path2D();
        tess.rect(-18, -10, 30, 26);
        tess.moveTo(-36, -22); tess.lineTo(-18, -10);
        tess.moveTo(28, -22);  tess.lineTo(12, -10);
        tess.moveTo(-36, 30);  tess.lineTo(-18, 16);
        tess.moveTo(28, 30);   tess.lineTo(12, 16);
        ctx.strokeStyle = `rgba(186, 242, 255, ${0.85 * pul})`;
        ctx.lineWidth = 1.6;
        ctx.stroke(tess);
        ctx.restore();
      }
      ctx.restore();
      starStroke(ctx, part.path, CYAN, 1.8, '#ffffff', 0.85);
      return true;
    }
    if (name === 'ribbon') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255, 224, 126, 0.88)';
      ctx.fill(part.path);
      ctx.restore();
      starStroke(ctx, part.path, GOLD, 1.4, '#ffffff', 0.8);
      return true;
    }
    if (name === 'bow') {
      ctx.save();
      ctx.fillStyle = '#fff0aa';
      ctx.fill(part.path);
      ctx.restore();
      starStroke(ctx, part.path, GOLD, 2.0, '#ffffff', 0.95);
      drawCrossStar(ctx, part.c.x, part.c.y + 4, 16, 16, '#ffe484', 0.95, '#ffffff');
      return true;
    }
    return false;
  },
};

const SACK_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 22,
  blur: 12,
  line: 'rgba(255, 224, 134, 0.8)',
  lineW: 2.2,
  fold: { color: 'rgba(255, 220, 140, 0.45)', width: 2.4 },
  slots: {
    body:  { fill: '#2a1258', shade: '#0d0524', light: 'rgba(216, 146, 255, 0.35)' },
    frill: { fill: '#3c1b78', shade: '#140834' },
    tie:   { fill: '#ffe27c', shade: '#a8741c', light: '#ffffff', shadeOff: 5 },
    patch: { fill: '#882064', shade: '#360a34' },
  },
};

// ---------------------------------------------------------------------------
// Chimney: Luminous Wormhole / Black-Hole Singularity Delivery Portal (CHIM)
// ---------------------------------------------------------------------------
const wormholeBody = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const bw = CH.outerW;
  const x0 = ox - bw / 2;

  // Deep cosmic singularity conduit core (rich indigo-void masks falling gift cleanly while glowing from within!)
  const bg = g.createLinearGradient(x0, 0, x0 + bw, 0);
  bg.addColorStop(0.00, 'rgba(10, 5, 32, 0.95)');
  bg.addColorStop(0.22, 'rgba(30, 12, 74, 0.94)');
  bg.addColorStop(0.50, 'rgba(54, 22, 116, 0.92)');
  bg.addColorStop(0.78, 'rgba(30, 12, 74, 0.94)');
  bg.addColorStop(1.00, 'rgba(10, 5, 32, 0.95)');
  g.fillStyle = bg;
  g.fillRect(x0, 0, bw, 860);

  // Swirling internal cosmic nebula & starlight plasma vortex core
  const coreG = g.createLinearGradient(ox - 84, 0, ox + 84, 0);
  coreG.addColorStop(0, 'rgba(116, 68, 255, 0)');
  coreG.addColorStop(0.28, 'rgba(176, 98, 255, 0.44)');
  coreG.addColorStop(0.5, 'rgba(255, 228, 152, 0.68)');
  coreG.addColorStop(0.72, 'rgba(176, 98, 255, 0.44)');
  coreG.addColorStop(1, 'rgba(116, 68, 255, 0)');
  g.fillStyle = coreG;
  g.fillRect(ox - 84, 0, 168, 860);

  // Warped spacetime gravitational-lensing meridian curves bending inward along the wormhole shaft!
  g.save();
  g.beginPath();
  g.rect(x0, 0, bw, 860);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  for (const frac of [-0.42, -0.26, -0.11, 0.11, 0.26, 0.42]) {
    const mx = ox + frac * bw;
    g.strokeStyle = Math.abs(frac) < 0.2 ? 'rgba(255, 224, 146, 0.28)' : 'rgba(146, 206, 255, 0.22)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(mx, 0);
    g.bezierCurveTo(ox + frac * bw * 0.55, 220, ox + frac * bw * 1.15, 520, mx, 860);
    g.stroke();
  }
  // Swirling helical stardust spiral ribbon descending through the cosmic light pillar!
  const helix = new Path2D();
  for (let y = 0; y <= 840; y += 12) {
    const x = ox + Math.sin(y * 0.024) * (bw * 0.36);
    if (y === 0) helix.moveTo(x, y);
    else helix.lineTo(x, y);
  }
  starStroke(g, helix, '#e49eff', 1.8, '#fff4ff', 0.55);

  // Embedded miniature trapped stars inside the cosmic light pillar
  const rnd = mulberry32(99982);
  for (let i = 0; i < 110; i++) {
    const sx = x0 + 14 + rnd() * (bw - 28);
    const sy = 10 + rnd() * 820;
    const sr = 0.7 + rnd() * 1.9;
    g.fillStyle = i % 3 === 0 ? 'rgba(255, 236, 168, 0.88)' : i % 4 === 0 ? 'rgba(138, 226, 255, 0.82)' : 'rgba(224, 204, 255, 0.78)';
    g.beginPath();
    g.arc(sx, sy, sr, 0, TAU);
    g.fill();
  }
  g.restore();

  // Tilted ornamental golden astrolabe orbital hoops circling the wormhole conduit!
  for (let k = 0; k < 5; k++) {
    const y = 96 + k * 142;
    const tilt = (k % 2 === 0 ? 1 : -1) * 0.14;
    g.save();
    g.translate(ox, y);
    g.rotate(tilt);
    const hoop = new Path2D();
    hoop.ellipse(0, 0, bw * 0.52, 16, 0, 0, PI);
    starStroke(g, hoop, GOLD, 2.0, '#fffbe6', 0.82);
    // Tiny orbiting star bead on the ring
    const bx = Math.cos(0.4 + k * 0.8) * bw * 0.52;
    const by = Math.sin(0.4 + k * 0.8) * 16;
    drawCrossStar(g, bx, by, 9, 9, '#ffe896', 0.9, '#ffffff');
    g.restore();
  }
  // Soft ethereal glowing containment flanks (feathered instead of rigid metal rails)
  const leftRib = new Path2D(); leftRib.moveTo(x0 + 4, 0); leftRib.lineTo(x0 + 4, 860);
  const rightRib = new Path2D(); rightRib.moveTo(x0 + bw - 4, 0); rightRib.lineTo(x0 + bw - 4, 860);
  starStroke(g, leftRib, VIOLET, 2.0, '#e8d4ff', 0.65);
  starStroke(g, rightRib, GOLD, 2.0, '#fff5d4', 0.72);
  return c;
});

function drawChimneyBack(ctx, t, epilogue, pose) {
  const P = chimneyPaths();
  const imp = impactK(pose, 0.58);
  const boost = imp >= 0 ? 1 - imp : 0;

  // Smoothly feathered Relativistic Accretion Disk Halo (zero sharp elliptical boundary!)
  ctx.save();
  ctx.translate(CHIM.cx, CHIM.cy);
  ctx.scale(1, 0.28);
  radialGlow(ctx, 0, 0, CHIM.rx * 2.1, '182,96,255', 0.34 + boost * 0.36, 'lighter');
  radialGlow(ctx, 0, 0, CHIM.rx * 1.45, '255,222,138', 0.44 + boost * 0.42, 'lighter');
  ctx.restore();

  // Accretion-disk top crown face
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#3e1e7a');
  tg.addColorStop(0.5, '#f2b858');
  tg.addColorStop(1, '#5828a8');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  starStroke(ctx, P.topFace, GOLD, 2.4, '#fffbe8', 0.88);

  // Event-Horizon Singularity Mouth (deep obsidian void with inward-spiraling gravitational photon rings!)
  ctx.fillStyle = '#02010a';
  ctx.fill(P.opening);
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy, 2, CHIM.cx, CHIM.cy, CHIM.ox * 1.15);
  og.addColorStop(0, '#020108');
  og.addColorStop(0.42, `rgba(92, 34, 186, ${0.65 + boost * 0.3})`);
  og.addColorStop(0.78, `rgba(255, 214, 118, ${0.88 + boost * 0.12})`);
  og.addColorStop(1, '#ffffff');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  // Inward-spiraling starlight rings into the singularity
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const s = (t * 0.85 + i / 5) % 1;
    const k = 1 - s;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 226, 134, ${0.88 * k})` : `rgba(182, 124, 255, ${0.88 * k})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(CHIM.cx, CHIM.cy, CHIM.ox * k, CHIM.oy * k, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  starStroke(ctx, P.opening, '#fff0b2', 2.0, '#ffffff', 0.92);

  // Ethereal vertical cosmic aura rising softly from the wormhole
  radialGlow(ctx, CHIM.cx, CHIM.cy - 18, 240 + epilogue * 100, '255,212,126', 0.30 + boost * 0.52, 'lighter');
  radialGlow(ctx, CHIM.cx, CHIM.cy - 34, 300, '168,104,255', 0.20 + boost * 0.34, 'lighter');
}

function drawChimneyFront(ctx, t) {
  const P = chimneyPaths();
  ctx.drawImage(wormholeBody(), CH.cx - 170, CHIM.faceBottom - 1);

  // Animated descending starlight energy waves inside the cosmic pillar
  ctx.save();
  ctx.beginPath();
  ctx.rect(CHIM.bodyX0 + 18, CHIM.faceBottom + 10, CHIM.bodyW - 36, 720);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = -1; i < 8; i++) {
    const y = CHIM.faceBottom + 24 + i * 82 + ((t * 95) % 82);
    const a = clamp(1 - (y - CHIM.faceBottom) / 560) * 0.65;
    const wg = ctx.createRadialGradient(CHIM.cx, y, 2, CHIM.cx, y, 76);
    wg.addColorStop(0, `rgba(255, 236, 168, ${a})`);
    wg.addColorStop(0.5, `rgba(174, 108, 255, ${a * 0.5})`);
    wg.addColorStop(1, 'rgba(100, 60, 220, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(CHIM.cx, y, 76, 14, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Near crown ring & sculpted dark-indigo/gold astrolabe bezel collar
  ctx.fillStyle = '#361d68';
  ctx.fill(P.nearRing, 'evenodd');
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#361d6a');
  fg.addColorStop(0.5, '#1e0f44');
  fg.addColorStop(1, '#100828');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);
  // Illuminated gold equatorial astrolabe band + star glyphs across front bezel
  ctx.save();
  ctx.clip(P.frontFace);
  const eq = new Path2D();
  eq.ellipse(CHIM.cx, CHIM.cy + 21, CHIM.rx, CHIM.ry, 0, 0, PI);
  starStroke(ctx, eq, GOLD, 2.6, '#ffffff', 0.9);
  for (let i = -3; i <= 3; i++) {
    const gx = CHIM.cx + i * 36;
    const gy = CHIM.cy + 36 - Math.abs(i) * 1.4;
    drawCrossStar(ctx, gx, gy, 7.5, 7.5, '#ffe896', 0.9, '#ffffff');
  }
  ctx.restore();
  // Blazing golden front photon lip of the accretion crown
  const frontLip = new Path2D();
  frontLip.ellipse(CHIM.cx, CHIM.cy, CHIM.rx, CHIM.ry, 0, 0, PI);
  starStroke(ctx, frontLip, GOLD, 2.8, '#ffffff', 0.96);
}

// ---------------------------------------------------------------------------
// Animated Feathered Stardust Aurora Curtains & Twinkling Cosmic Stars
// ---------------------------------------------------------------------------
function drawCosmicAnimated(ctx, t) {
  // Softly blurred ethereal cosmic stardust aurora curtains melting organically into deep space!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(22px)';
  const ribbons = [
    { y: 650, c0: '224,78,224', c1: '96,214,255', a: 0.18, ph: 0 },
    { y: 815, c0: '255,204,112', c1: '164,96,255', a: 0.14, ph: 2.1 },
  ];
  for (const rb of ribbons) {
    const gr = ctx.createLinearGradient(80, rb.y - 60, W - 80, rb.y + 60);
    gr.addColorStop(0, `rgba(${rb.c0},0)`);
    gr.addColorStop(0.32, `rgba(${rb.c0},${rb.a})`);
    gr.addColorStop(0.68, `rgba(${rb.c1},${rb.a * 0.9})`);
    gr.addColorStop(1, `rgba(${rb.c1},0)`);
    ctx.strokeStyle = gr;
    ctx.lineWidth = 56;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(40, rb.y + 30);
    ctx.bezierCurveTo(
      320, rb.y - 105 + Math.sin(t * 0.75 + rb.ph) * 26,
      720, rb.y + 95 + Math.cos(t * 0.65 + rb.ph) * 26,
      W - 40, rb.y - 50,
    );
    ctx.stroke();
  }
  ctx.filter = 'none';

  // Animated twinkling hero diffraction stars
  const rnd = mulberry32(99985);
  for (let i = 0; i < 24; i++) {
    const sx = 80 + rnd() * (W - 160);
    const sy = 280 + rnd() * 780;
    if (sx > 395 && sx < 690 && sy > 390 && sy < 480) continue;
    const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * (2.2 + rnd() * 3.0) + i * 2.3), 2);
    const col = i % 3 === 0 ? '#ffe694' : i % 3 === 1 ? '#9ce6ff' : '#f2b8ff';
    drawCrossStar(ctx, sx, sy, 8 + rnd() * 10, 8 + rnd() * 10, col, tw * 0.72, '#ffffff');
  }

  // Gentle breathing brilliance on the distant spiral galaxy core
  const gp = 0.85 + 0.15 * Math.sin(t * 2.4);
  radialGlow(ctx, GALAXY.x, GALAXY.y, 120, '255,224,158', 0.26 * gp, 'lighter');
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Impact FX: SUPERNOVA BURST!! (Twin Gravitational Waves + Stardust Beam + JWST Stars)
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  const k = impactK(pose, 0.78);
  if (k < 0) return;

  // Blazing twin-layered vertical Supernova Beam (balanced so JWST diffraction star & twin shockwaves pop sharply!)
  impactBeam(ctx, pose, '182,110,255', { width: 240, height: 700, alpha: 0.48, dur: 0.56 });
  impactBeam(ctx, pose, '255,226,138', { width: 130, height: 600, alpha: 0.58, dur: 0.48 });

  // Twin expanding Cosmic Gravitational Wave Rings (Starlight Gold + Electric Nebula Violet + Cyan)
  shockRing(ctx, pose, 'rgba(255, 232, 134, 0.98)', { rx: 350, ry: 76, width: 10, dur: 0.48 });
  shockRing(ctx, pose, 'rgba(206, 114, 255, 0.92)', { rx: 280, ry: 62, width: 7, delay: 0.05, dur: 0.46 });
  shockRing(ctx, pose, 'rgba(116, 232, 255, 0.82)', { rx: 215, ry: 48, width: 4.5, delay: 0.11, dur: 0.42 });

  // Central Supernova 6-point JWST Diffraction Star Flash right above the singularity!
  const sk = impactK(pose, 0.58);
  if (sk >= 0) {
    const a = Math.pow(1 - sk, 1.45) * clamp(sk * 22);
    const r = (95 + 165 * Math.sin(sk * PI * 0.72));
    drawHexStar(ctx, CHIM.cx, CHIM.cy - 14, r, '#ffe284', a, sk * 0.35);
    drawHexStar(ctx, CHIM.cx, CHIM.cy - 14, r * 0.75, '#d682ff', a * 0.85, -sk * 0.25 + PI / 6);
  }

  // Glowing nebula dust clouds pushed out of the wormhole
  puff(ctx, pose, '204,136,255', { alpha: 0.45, dur: 0.74, count: 8, seed: 99988 });
  puff(ctx, pose, '255,220,136', { alpha: 0.38, dur: 0.62, count: 6, seed: 99989 });

  // Supernova star-bursts & glowing stardust comets!
  burst(ctx, pose, 99992, 28, (c, x, y, s, a, i) => {
    const cols = ['#ffe484', '#ffffff', '#d888ff', '#8ce8ff'];
    if (i % 3 === 0) {
      drawHexStar(c, x, y, s * 1.4, cols[i % cols.length], a, i * 0.4);
    } else {
      drawCrossStar(c, x, y, s * 1.25, s * 1.25, cols[i % cols.length], a, '#ffffff', i * 0.3);
    }
  }, { speed: [220, 580], spread: 1.2, gravity: 240, size: [10, 24], dur: 0.82 });

  // Fine golden stardust sparks drifting upward against low space gravity
  burst(ctx, pose, 99993, 24, (c, x, y, s, a, i) => {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = i % 2 === 0 ? `rgba(255, 234, 152, ${a})` : `rgba(202, 150, 255, ${a})`;
    c.beginPath();
    c.arc(x, y, s * 0.35, 0, TAU);
    c.fill();
    c.restore();
  }, { speed: [140, 380], spread: 1.4, gravity: 110, size: [6, 13], dur: 0.78 });
}

// Floating luminous cosmic stardust motes in deep foreground
function drawStardustMotes(ctx, t, near) {
  drift(ctx, t, {
    seed: near ? 99996 : 99995,
    count: near ? 22 : 42,
    x0: -20, x1: W + 20, y0: 220, y1: H + 20,
    vy: near ? -34 : -16, vx: near ? 18 : 8,
    sway: near ? 34 : 20,
    size: near ? [4, 10] : [1.8, 4],
  }, (c, x, y, s, i, rnd, ph) => {
    const tw = 0.45 + 0.55 * Math.sin(t * 2.8 + ph);
    const col = i % 3 === 0 ? '255,228,142' : i % 3 === 1 ? '194,142,255' : '128,228,255';
    if (near) {
      radialGlow(c, x, y, s * 2.5, col, 0.36 * tw, 'lighter');
      c.fillStyle = `rgba(255, 252, 240, ${0.75 * tw})`;
      c.beginPath();
      c.arc(x, y, s * 0.38, 0, TAU);
      c.fill();
    } else {
      c.fillStyle = `rgba(${col}, ${0.72 * tw})`;
      c.beginPath();
      c.arc(x, y, s, 0, TAU);
      c.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// Overlay: Delicate Astronomical Star-Chart Astrolabe Arcs (AD 9999) + Cosmic Bloom
// ---------------------------------------------------------------------------
const astrolabeOverlay = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // Subtle deep-space radial vignette
  const v = g.createRadialGradient(W * 0.5, H * 0.48, H * 0.28, W * 0.5, H * 0.48, H * 0.78);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, 'rgba(4, 2, 16, 0.58)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);

  // Delicate brass-gold astrolabe compass arcs & graduated degree ticks in the 4 outer corners
  // (Carefully framed outside the top-center badge & phone UI buttons!)
  g.save();
  g.strokeStyle = 'rgba(255, 220, 134, 0.48)';
  g.fillStyle = 'rgba(255, 224, 146, 0.72)';

  const cornerArc = (cx, cy, a0, a1) => {
    for (const [rad, lw, op] of [[128, 1.8, 0.52], [110, 1.0, 0.35], [88, 1.2, 0.42]]) {
      g.strokeStyle = `rgba(255, 220, 134, ${op})`;
      g.lineWidth = lw;
      g.beginPath();
      g.arc(cx, cy, rad, a0, a1);
      g.stroke();
    }
    // Graduated astronomical degree ticks
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const a = lerp(a0, a1, i / steps);
      const major = i % 4 === 0;
      const r0 = major ? 110 : 118;
      const r1 = 128;
      g.strokeStyle = `rgba(255, 224, 146, ${major ? 0.65 : 0.35})`;
      g.lineWidth = major ? 1.5 : 1.0;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    }
    // Little star compass rose near the corner pivot
    const midA = (a0 + a1) * 0.5;
    drawCrossStar(g, cx + Math.cos(midA) * 56, cy + Math.sin(midA) * 56, 12, 12, '#ffe284', 0.78, '#ffffff');
  };

  cornerArc(26, 26, 0.08, PI * 0.47);
  cornerArc(W - 26, 26, PI * 0.53, PI * 0.92);
  cornerArc(26, H - 26, -PI * 0.47, -0.08);
  cornerArc(W - 26, H - 26, -PI * 0.92, -PI * 0.53);

  // Fine celestial coordinate border hairlines along left & right outer edges
  g.strokeStyle = 'rgba(255, 220, 134, 0.24)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(26, 172); g.lineTo(26, H - 172);
  g.moveTo(W - 26, 172); g.lineTo(W - 26, H - 172);
  g.stroke();

  // Crisp subtle star-chart inscriptions tucked cleanly in extreme top corners (well above Spiral Galaxy!)
  g.font = `600 17px ${FONT}`;
  g.fillStyle = 'rgba(255, 228, 158, 0.72)';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText('EPOCH · AD 9999', 166, 42);
  g.font = `400 13px ${FONT}`;
  g.fillStyle = 'rgba(206, 186, 255, 0.58)';
  g.fillText('RA 24h · DEC +90°', 166, 65);

  g.textAlign = 'right';
  g.font = `600 17px ${FONT}`;
  g.fillStyle = 'rgba(255, 228, 158, 0.72)';
  g.fillText('MILKY WAY · IX', W - 166, 42);
  g.font = `400 13px ${FONT}`;
  g.fillStyle = 'rgba(206, 186, 255, 0.58)';
  g.fillText('WORMHOLE PORTAL', W - 166, 65);
  g.restore();

  return c;
});

// ---------------------------------------------------------------------------
// Exported Era 17 Renderer
// ---------------------------------------------------------------------------
export const drawCosmic = {
  draw(ctx, pose, state) {
    const { t, epilogue } = state;
    curT = t;

    // 1. Deep-space Milky Way, Pillars of Creation, Grand Spiral Galaxy & Orbital Asteroid Roof
    ctx.drawImage(bgCosmos(), 0, 0);

    // 2. Animated cosmic stardust aurora ribbons & twinkling hero stars
    drawCosmicAnimated(ctx, t);
    drawStardustMotes(ctx, t, false);

    // 3. Wormhole / Black-Hole Singularity back (accretion disk crown & starry event horizon)
    drawChimneyBack(ctx, t, epilogue, pose);

    // 4. Celestial Nebula Star-Bag with contact glow & clipped internal stars
    const sx = STAGE.sack.x;
    const sy = roofYAt(sx) + 12;
    contactShadow(ctx, sx + 6, sy + 4, 108, 18, '8,4,24', 0.58);
    radialGlow(ctx, sx, sy - 60, 125, '166,94,255', 0.22, 'lighter');
    const sack = buildSack(sx, sy, 1.0);
    paintSack(ctx, sack, SACK_MAT);
    ctx.save();
    ctx.clip(sack.body.path);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = getAstralPat(ctx);
    ctx.fill(sack.body.path);
    ctx.restore();
    // Blazing star emblem on the sack patch
    drawCrossStar(ctx, sack.patch.c.x, sack.patch.c.y, 14, 14, '#ffe484', 0.92, '#ffffff');

    // 5. Santa ground shadow + golden starlight foot glow on the orbital ring
    santaGroundShadows(ctx, pose, roofYAt, '4,2,18', 0.55);
    radialGlow(ctx, pose.footFront.x + 10, roofYAt(pose.footFront.x) + 6, 56, '255,220,126', 0.32, 'lighter');
    radialGlow(ctx, pose.footBack.x + 8, roofYAt(pose.footBack.x) + 6, 48, '182,126,255', 0.24, 'lighter');

    // 6. Celestial Constellation / Cosmic Astral Santa!
    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Radiant golden constellation lines & Polaris star nodes tracing Santa!
    drawSantaConstellation(ctx, pose, t);

    // Dual starlight rim lights (warm golden starlight from right + ethereal nebula violet from left; balanced so face stays crisp!)
    const mask = silMask(ctx, S);
    maskRim(ctx, mask, LIGHT, 4.8, '#ffe690', 0.68, 'screen', 0.25);
    maskRim(ctx, mask, LIGHT2, 4.2, '#c288ff', 0.52, 'screen', 0.32);
    const imp = impactK(pose, 0.56);
    const boost = imp >= 0 ? 1 - imp : 0;
    maskWash(ctx, mask, CHIM.cx - 10, CHIM.cy - 20, 350, '255,216,130', 0.14 + epilogue * 0.2 + boost * 0.34, 'soft-light');

    // 7. Falling 4D Tesseract Gift Prism
    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    // 8. Wormhole Singularity Front (cosmic light pillar + astrolabe bezel crown)
    drawChimneyFront(ctx, t);

    // 9. SUPERNOVA BURST Impact FX!
    drawImpact(ctx, pose);

    // 10. Floating near-plane cosmic stardust motes
    drawStardustMotes(ctx, t, true);
  },

  overlay(ctx, pose) {
    // Astronomical star-chart astrolabe corners & deep-space vignette
    ctx.drawImage(astrolabeOverlay(), 0, 0);
    // Supernova cosmic lens bloom flash on impact
    impactFlash(ctx, pose, '255,232,196', 0.16, 0.14);
  },
};

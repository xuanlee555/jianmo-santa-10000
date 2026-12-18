// ERA 13: 1995 — 90s Japanese Cel Animation / City Pop Winter OVA (日漫赛璐璐)
// Inspired by Sailor Moon / Tokyo Godfathers / classic hand-painted twilight gouache backgrounds + razor-sharp cel shading.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32 } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, shiftPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, impactBeam, shockRing, burst, impactK, impactFlash } from '../fx.js';
import {
  PI, TAU, CH, makeCanvas, lazy, hexRgb, roofArea,
  drawCrossStar, silMask, maskRim, maskWash, drift,
} from './part5_common.js';

const LIGHT = { x: 0.66, y: -0.75 }; // Moon & twilight sky from upper-right
const INK = '#22122a';               // Classic 90s cel dark-plum ink line

// ---------------------------------------------------------------------------
// Cel-shaded Santa, Gift, and Sack materials
// ---------------------------------------------------------------------------
const SANTA_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 15,
  lightOff: 6,
  line: INK,
  lineW: 3.1,
  slots: {
    coat:       { fill: '#ee2d48', shade: '#7b1544', light: '#ff8da0', shadeOff: 17, lightOff: 6 },
    sleeve:     { fill: '#ec2b46', shade: '#771440', light: '#ff8da0', shadeOff: 15, lightOff: 5 },
    sleeveBack: { fill: '#b41b40', shade: '#580d32', light: null, shadeOff: 14 },
    hat:        { fill: '#ee2d48', shade: '#7b1544', light: '#ff8ea2', shadeOff: 16, lightOff: 6 },
    pants:      { fill: '#c81f42', shade: '#661038', light: '#f46a82', shadeOff: 14 },
    pantsBack:  { fill: '#941536', shade: '#480a2a', light: null, shadeOff: 12 },
    fur:        { fill: '#fffcff', shade: '#adb4e0', light: '#ffffff', line: '#3b2852', shadeOff: 11, lightOff: 4 },
    furBack:    { fill: '#e2e5f6', shade: '#8d94c4', light: null, line: '#3b2852', shadeOff: 10 },
    beard:      { fill: '#fffdff', shade: '#b2b9e4', light: '#ffffff', line: '#3b2852', shadeOff: 12, lightOff: 5 },
    skin:       { fill: '#ffd9be', shade: '#d98a88', light: '#fff1e4', line: '#4e2234', shadeOff: 11, lightOff: 5 },
    cheek:      { fill: 'rgba(255, 110, 148, 0.52)', line: null },
    nose:       { fill: '#f66278', shade: '#bd3154', light: '#ffb4c2', line: '#4e1e32', shadeOff: 6, lightOff: 3 },
    mouth:      { fill: '#881c3e', line: INK, lineW: 2 },
    eye:        { fill: INK },
    boot:       { fill: '#281e3d', shade: '#130c22', light: '#6e5ca0', line: '#140a1e', shadeOff: 11, lightOff: 5 },
    bootTop:    { fill: '#42325e', shade: '#1e1532', light: '#8c7ab8', line: '#140a1e', shadeOff: 8 },
    sole:       { fill: '#150d24', line: '#0a0612', lineW: 2 },
    mitten:     { fill: '#24aa7c', shade: '#105c56', light: '#8ef0c8', line: '#142c34', shadeOff: 10, lightOff: 4 },
    mittenBack: { fill: '#197a62', shade: '#0c4042', light: null, line: '#142c34', shadeOff: 9 },
    belt:       { fill: '#2a1d3e', shade: '#130b22', light: '#5a457c', line: INK, lineW: 2.4 },
    buckle:     { fill: '#ffdc64', shade: '#cc8222', light: '#fffbe0', line: '#522814', shadeOff: 7, lightOff: 4 },
  },
  paintPart(ctx, name, part) {
    if (name !== 'eye') return false;
    const e = part;
    ctx.save();
    ctx.translate(e.c.x, e.c.y);
    ctx.rotate(e.ang);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (e.open > 0.16) {
      const rx = 7.4;
      const ry = 10.6 * e.open;
      // Crisp white anime sclera
      ctx.fillStyle = '#fffcff';
      ctx.beginPath();
      ctx.ellipse(0, 0.4, rx, ry, 0, 0, TAU);
      ctx.fill();
      // Deep sapphire-violet glossy cel iris clipped inside sclera
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0.4, rx, ry, 0, 0, TAU);
      ctx.clip();
      const ig = ctx.createLinearGradient(0, -ry, 0, ry);
      ig.addColorStop(0, '#1c1848');
      ig.addColorStop(0.55, '#3b42a6');
      ig.addColorStop(1, '#8cc8ff');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.ellipse(1.2, 0.8, rx * 0.78, ry * 0.88, 0, 0, TAU);
      ctx.fill();
      // Dark pupil
      ctx.fillStyle = '#180c28';
      ctx.beginPath();
      ctx.ellipse(1.4, 0.4, rx * 0.44, ry * 0.48, 0, 0, TAU);
      ctx.fill();
      // Luminous anime lower iris crescent reflection
      ctx.fillStyle = 'rgba(180, 236, 255, 0.88)';
      ctx.beginPath();
      ctx.ellipse(1.4, ry * 0.52, rx * 0.46, ry * 0.22, 0, 0, TAU);
      ctx.fill();
      // Iconic 90s anime dual specular catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(3.3, -ry * 0.34, 2.7, 3.3 * Math.min(1, e.open + 0.2), -0.25, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-1.8, ry * 0.32, 1.35, 0, TAU);
      ctx.fill();
      ctx.restore();
      // Thick cel-ink upper eyelash arch + subtle lower lash
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-rx - 2.2, -ry * 0.15);
      ctx.quadraticCurveTo(0, -ry * 1.25, rx + 1.8, -ry * 0.25);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0.4, rx, ry, 0, PI * 0.15, PI * 0.85);
      ctx.stroke();
    } else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      if (e.happy > 0.5) {
        // Jubilant 90s anime happy squint arc
        ctx.moveTo(-8.5, 3.2);
        ctx.quadraticCurveTo(0, -9.5, 8.5, 3.2);
      } else {
        ctx.moveTo(-7.5, 0.5);
        ctx.quadraticCurveTo(0, 5.2, 7.5, 0.5);
      }
      ctx.stroke();
    }
    ctx.restore();
    return true;
  },
  afterPart(ctx, name, part, S) {
    if (name === 'cheek') {
      // Classic 90s anime diagonal pink blush hatch lines
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(255, 84, 134, 0.72)';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      const c = part.c;
      for (let i = -2; i <= 2; i++) {
        const bx = c.x + 12 + i * 5.2;
        const by = c.y + 11;
        ctx.beginPath();
        ctx.moveTo(bx - 3, by + 4);
        ctx.lineTo(bx + 3, by - 4);
        ctx.stroke();
      }
      ctx.restore();
    } else if (name === 'nose') {
      // Crisp glossy anime specular pill dot on nose
      ctx.save();
      ctx.clip(part.path);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(part.c.x + 3.4, part.c.y - 3.6, 3.8, 2.2, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (name === 'beard') {
      // Clean cel-ink lavender shadow curl lines inside the fluffy beard
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(116, 114, 174, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.restore();
    } else if (name === 'bootFront' || name === 'bootBack') {
      // Crisp glossy anime highlight streak on the toe of the boot
      ctx.save();
      ctx.clip(part.path);
      ctx.fillStyle = 'rgba(220, 212, 255, 0.62)';
      ctx.beginPath();
      ctx.ellipse(part.c.x + 18, part.c.y + 2, 11, 3.6, 0.25, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
};

const GIFT_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 10,
  lightOff: 4,
  line: INK,
  lineW: 2.6,
  slots: {
    box:     { fill: '#ff528e', shade: '#a41e58', light: '#ff9ec2' },
    boxTop:  { fill: '#ff82ae', shade: '#d43a74', light: '#ffd4e4' },
    boxSide: { fill: '#c42464', shade: '#74103c' },
    ribbon:  { fill: '#ffe26a', shade: '#d49022', light: '#fffde0', line: '#4d2218' },
    bow:     { fill: '#ffe878', shade: '#d49022', light: '#ffffff', line: '#4d2218', shadeOff: 5 },
  },
};

const SACK_MAT = {
  mode: 'cel',
  light: LIGHT,
  shadeOff: 22,
  lightOff: 7,
  line: INK,
  lineW: 3.1,
  fold: { color: 'rgba(66, 26, 48, 0.55)', width: 3.2 },
  slots: {
    body:  { fill: '#d67848', shade: '#7e3638', light: '#f8b482' },
    frill: { fill: '#e88e5a', shade: '#924040', light: '#ffc89a' },
    tie:   { fill: '#ffde64', shade: '#c47c1e', light: '#fffbe2', line: '#482018', shadeOff: 5 },
    patch: { fill: '#ff5b8e', shade: '#a22254', light: '#ffa8c4', line: INK },
  },
};

// ---------------------------------------------------------------------------
// Cached 90s Hand-Painted Gouache Anime Background (City Pop Twilight Tokyo)
// ---------------------------------------------------------------------------
const MOON = { x: 804, y: 500, r: 76 };
const TOKYO_TOWER_X = 246;
const TOKYO_TOWER_TOP = 742;

const TOKYO_BUILDINGS = [
  { x: 64,  w: 146, top: 1018, wall: '#312b5c', wallShade: '#1d193d', roofType: 'kawara', roofH: 48, winCol: '#ffd886', sign: null },
  { x: 214, w: 158, top: 966,  wall: '#3c3168', wallShade: '#231c46', roofType: 'flat',   roofH: 14, winCol: '#ffe29a', sign: { text: '24H', bg: '#2ac4b8', fg: '#ffffff', yOff: 162 } },
  { x: 378, w: 164, top: 1030, wall: '#2e2956', wallShade: '#1a1738', roofType: 'kawara', roofH: 52, winCol: '#ffc978', sign: null },
  { x: 548, w: 130, top: 1072, wall: '#3b2e60', wallShade: '#221a40', roofType: 'flat',   roofH: 12, winCol: '#a6e8ff', sign: null },
  { x: 856, w: 186, top: 988,  wall: '#342c60', wallShade: '#1c173c', roofType: 'kawara', roofH: 54, winCol: '#ffd584', sign: { text: '聖夜', bg: '#ff5a96', fg: '#fff8fc', yOff: 120 } },
];

// Utility poles (電柱) framing left and right midground
const POLES = [
  { x: 184, topY: 792, baseY: 1340, w: 12 },
  { x: 924, topY: 770, baseY: 1310, w: 13 },
];

function paintGouacheClouds(g) {
  // Lush hand-painted 90s anime twilight clouds (Makoto Shinkai / Sailor Moon OVA gouache cumulus)
  // Tapered organic multi-puff banks with soft plum tops and luminous coral-peach undersides — zero flat ruler bottoms!
  const clusters = [
    { cx: 290, cy: 655, rx: 240, ry: 34, puffs: 9,  top: '#2e2462', mid: '#6c3f7e', bot: '#f698ae', seed: 19951 },
    { cx: 790, cy: 730, rx: 270, ry: 38, puffs: 10, top: '#3a286a', mid: '#844684', bot: '#ffa2b6', seed: 19952 },
    { cx: 480, cy: 838, rx: 390, ry: 44, puffs: 13, top: '#4a2f70', mid: '#9e508a', bot: '#ffb4c0', seed: 19953 },
    { cx: 180, cy: 912, rx: 260, ry: 30, puffs: 8,  top: '#603878', mid: '#ba5d8e', bot: '#ffc8cc', seed: 19954 },
    { cx: 880, cy: 904, rx: 250, ry: 32, puffs: 8,  top: '#5e3678', mid: '#b85c8c', bot: '#ffc4ca', seed: 19955 },
  ];
  for (const cl of clusters) {
    const rnd = mulberry32(cl.seed);
    const p = new Path2D();
    // Build organic overlapping cumulus cloud silhouette from tapered billowing ellipses
    for (let i = 0; i < cl.puffs; i++) {
      const u = i / (cl.puffs - 1); // 0..1
      const env = Math.sin(u * PI);
      const px = cl.cx + (u - 0.5) * cl.rx * 2 + (rnd() - 0.5) * 24;
      const py = cl.cy - env * cl.ry * (0.42 + rnd() * 0.55) + (rnd() - 0.5) * 10;
      const prx = (32 + rnd() * 44) * (0.45 + env * 0.72);
      const pry = (14 + rnd() * 20) * (0.38 + env * 0.75);
      p.moveTo(px + prx, py);
      p.ellipse(px, py, prx, pry, 0, 0, TAU);
    }
    // Gently curved wispy belly bridging the cloud base
    p.moveTo(cl.cx + cl.rx * 0.96, cl.cy + 4);
    p.ellipse(cl.cx, cl.cy + 4, cl.rx * 0.96, cl.ry * 0.34, 0, 0, TAU);

    const cg = g.createLinearGradient(0, cl.cy - cl.ry * 1.4, 0, cl.cy + cl.ry * 0.55);
    cg.addColorStop(0.00, cl.top);
    cg.addColorStop(0.55, cl.mid);
    cg.addColorStop(0.84, cl.bot);
    cg.addColorStop(1.00, '#ffe0dc');

    g.save();
    g.globalAlpha = 0.76;
    g.fillStyle = cg;
    g.fill(p);
    // Warm anime gouache sunlit rim-light brushed along the bottom contour
    g.clip(p);
    const rimG = g.createLinearGradient(0, cl.cy - 4, 0, cl.cy + cl.ry * 0.6);
    rimG.addColorStop(0, 'rgba(255, 224, 218, 0)');
    rimG.addColorStop(1, 'rgba(255, 232, 224, 0.58)');
    g.fillStyle = rimG;
    g.fillRect(cl.cx - cl.rx * 1.2, cl.cy - 4, cl.rx * 2.4, cl.ry);
    g.restore();
  }
}

function paintTokyoTower(g) {
  const cx = TOKYO_TOWER_X;
  const topY = TOKYO_TOWER_TOP;
  const botY = 1090;
  g.save();
  // Eiffel-like sweeping silhouette in atmospheric twilight plum-rose
  const tg = g.createLinearGradient(0, topY, 0, botY);
  tg.addColorStop(0, '#5a366e');
  tg.addColorStop(0.55, '#472c64');
  tg.addColorStop(1, '#362354');
  g.strokeStyle = tg;
  g.fillStyle = tg;
  g.lineWidth = 3.2;
  // Antenna spire
  g.beginPath();
  g.moveTo(cx, topY);
  g.lineTo(cx, topY + 62);
  g.stroke();
  // Curved outer legs
  const drawLeg = (s) => {
    g.beginPath();
    g.moveTo(cx + s * 4, topY + 58);
    g.quadraticCurveTo(cx + s * 14, topY + 210, cx + s * 56, botY);
    g.stroke();
  };
  drawLeg(-1);
  drawLeg(1);
  // Inner arch under base
  g.beginPath();
  g.arc(cx, botY + 8, 28, PI * 1.05, PI * 1.95);
  g.stroke();
  // Lattice X-bracing
  g.lineWidth = 1.6;
  const levels = [0.18, 0.34, 0.50, 0.66, 0.80, 0.92];
  const halfW = (k) => 4 + k * k * 48;
  for (let i = 0; i < levels.length - 1; i++) {
    const k0 = levels[i];
    const k1 = levels[i + 1];
    const y0 = lerp(topY + 58, botY, k0);
    const y1 = lerp(topY + 58, botY, k1);
    const w0 = halfW(k0);
    const w1 = halfW(k1);
    g.beginPath();
    g.moveTo(cx - w0, y0); g.lineTo(cx + w0, y0);
    g.moveTo(cx - w0, y0); g.lineTo(cx + w1, y1);
    g.moveTo(cx + w0, y0); g.lineTo(cx - w1, y1);
    g.stroke();
  }
  // Upper & main observation decks with warm fairy illumination
  g.fillStyle = '#4e2f68';
  g.fillRect(cx - 12, topY + 122, 24, 10);
  g.fillRect(cx - 24, topY + 204, 48, 16);
  g.fillStyle = 'rgba(255, 206, 148, 0.85)';
  g.fillRect(cx - 9, topY + 125, 18, 4);
  g.fillRect(cx - 20, topY + 209, 40, 5);
  // Subtle warm orange-pink tower illumination bands
  g.fillStyle = 'rgba(255, 134, 150, 0.45)';
  for (const k of [0.28, 0.45, 0.62, 0.78]) {
    const yy = lerp(topY + 58, botY, k);
    const ww = halfW(k) * 0.8;
    g.fillRect(cx - ww, yy - 2, ww * 2, 3);
  }
  g.restore();
}

function paintPowerLines(g) {
  g.save();
  // Concrete poles with crossarms and transformers
  for (const p of POLES) {
    const pg = g.createLinearGradient(p.x - p.w, 0, p.x + p.w, 0);
    pg.addColorStop(0, '#2e2246');
    pg.addColorStop(0.65, '#1b132e');
    pg.addColorStop(1, '#483462');
    g.fillStyle = pg;
    g.beginPath();
    g.moveTo(p.x - p.w * 0.42, p.topY);
    g.lineTo(p.x + p.w * 0.42, p.topY);
    g.lineTo(p.x + p.w * 0.68, p.baseY);
    g.lineTo(p.x - p.w * 0.68, p.baseY);
    g.closePath();
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.stroke();
    // Crossarms
    g.fillStyle = '#201634';
    for (const dy of [26, 62]) {
      g.fillRect(p.x - 38, p.topY + dy, 76, 6);
      // Porcelain insulators
      g.fillStyle = '#8b7ca8';
      for (const ix of [-32, -16, 16, 32]) {
        g.fillRect(p.x + ix - 2.5, p.topY + dy - 6, 5, 7);
      }
      g.fillStyle = '#201634';
    }
    // Cylindrical transformer bucket (柱上変圧器)
    g.fillStyle = '#2c2344';
    g.fillRect(p.x + (p.x < W / 2 ? 7 : -25), p.topY + 96, 18, 34);
    g.strokeStyle = INK;
    g.lineWidth = 1.8;
    g.strokeRect(p.x + (p.x < W / 2 ? 7 : -25), p.topY + 96, 18, 34);
    // Warm sunset rim edge on pole
    g.fillStyle = 'rgba(255, 168, 194, 0.32)';
    g.fillRect(p.x + p.w * 0.22, p.topY + 4, 2.2, p.baseY - p.topY - 4);
  }

  // Sweeping catenary power lines crisscrossing the twilight sky
  const wires = [
    [[-30, 818], [POLES[0].x - 32, POLES[0].topY + 26], 22],
    [[-30, 858], [POLES[0].x - 16, POLES[0].topY + 62], 26],
    [[POLES[0].x + 32, POLES[0].topY + 26], [POLES[1].x - 32, POLES[1].topY + 26], 62],
    [[POLES[0].x + 16, POLES[0].topY + 26], [POLES[1].x - 16, POLES[1].topY + 26], 74],
    [[POLES[0].x + 32, POLES[0].topY + 62], [POLES[1].x - 32, POLES[1].topY + 62], 66],
    [[POLES[0].x + 16, POLES[0].topY + 62], [POLES[1].x - 16, POLES[1].topY + 62], 82],
    [[POLES[1].x + 32, POLES[1].topY + 26], [W + 40, 770], 24],
    [[POLES[1].x + 16, POLES[1].topY + 62], [W + 40, 812], 28],
  ];
  for (const [a, b, sag] of wires) {
    const mx = (a[0] + b[0]) * 0.5;
    const my = (a[1] + b[1]) * 0.5 + sag;
    g.strokeStyle = 'rgba(24, 14, 38, 0.82)';
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.quadraticCurveTo(mx, my, b[0], b[1]);
    g.stroke();
    // Thin magenta-coral twilight sheen on top edge of wire
    g.strokeStyle = 'rgba(255, 160, 194, 0.25)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(a[0], a[1] - 1);
    g.quadraticCurveTo(mx, my - 1, b[0], b[1] - 1);
    g.stroke();
  }
  g.restore();
}

const bgSky = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // 1. Rich City Pop Twilight-Indigo -> Violet-Rose -> Magenta-Coral Horizon Sky
  const sky = g.createLinearGradient(0, 180, 0, 1260);
  sky.addColorStop(0.00, '#0e1233');
  sky.addColorStop(0.24, '#1b1d4e');
  sky.addColorStop(0.46, '#2d2868');
  sky.addColorStop(0.68, '#5c3b73');
  sky.addColorStop(0.86, '#c45d88');
  sky.addColorStop(1.00, '#f398a8');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // Subtle City Pop diagonal pastel aurora / twilight shimmer
  const glowH = g.createRadialGradient(540, 1140, 40, 540, 1140, 620);
  glowH.addColorStop(0, 'rgba(255, 174, 172, 0.36)');
  glowH.addColorStop(0.55, 'rgba(210, 96, 146, 0.16)');
  glowH.addColorStop(1, 'rgba(92, 59, 115, 0)');
  g.fillStyle = glowH;
  g.fillRect(0, 500, W, 860);

  // Gouache twilight clouds
  paintGouacheClouds(g);
  return c;
});

const bgMidAndRoof = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // Distant Tokyo skyline silhouettes + Tokyo Tower
  paintTokyoTower(g);
  const rf = mulberry32(19955);
  let fx = -20;
  while (fx < W + 20) {
    const bw = 42 + rf() * 58;
    const bh = 80 + rf() * 140;
    const top = 1140 - bh;
    g.fillStyle = '#36275e';
    g.fillRect(fx, top, bw, 1340 - top);
    if (rf() > 0.55) {
      // Rooftop water tank / penthouse box
      g.fillRect(fx + bw * 0.25, top - 16, bw * 0.36, 16);
    }
    // Tiny soft warm distant apartment lights
    for (let wy = top + 14; wy < 1160; wy += 16) {
      for (let wx = fx + 8; wx < fx + bw - 10; wx += 14) {
        if (rf() > 0.62) {
          g.fillStyle = rf() > 0.25 ? 'rgba(255, 214, 152, 0.52)' : 'rgba(156, 232, 255, 0.45)';
          g.fillRect(wx, wy, 5, 6);
        }
      }
    }
    fx += bw + 4 + rf() * 10;
  }

  // Soft rose-violet atmospheric haze separating distant skyline from neighborhood
  const haze = g.createLinearGradient(0, 960, 0, 1250);
  haze.addColorStop(0, 'rgba(196, 93, 136, 0)');
  haze.addColorStop(1, 'rgba(232, 124, 158, 0.34)');
  g.fillStyle = haze;
  g.fillRect(0, 960, W, 300);

  // Midground Japanese neighborhood rooftops (hand-painted 90s OVA houses & apartments)
  const rw = mulberry32(19957);
  for (const b of TOKYO_BUILDINGS) {
    const base = 1340;
    // Cel-shaded walls (lit right edge facing moon/horizon, deep indigo-plum left)
    g.fillStyle = b.wallShade;
    g.fillRect(b.x, b.top, b.w, base - b.top);
    g.fillStyle = b.wall;
    g.fillRect(b.x + b.w * 0.28, b.top, b.w * 0.72, base - b.top);
    // Warm twilight highlight edge on right face
    g.fillStyle = 'rgba(244, 154, 178, 0.28)';
    g.fillRect(b.x + b.w - 6, b.top, 6, base - b.top);
    g.strokeStyle = INK;
    g.lineWidth = 2.6;
    g.strokeRect(b.x, b.top, b.w, base - b.top);

    if (b.roofType === 'kawara') {
      // Traditional Japanese hip/gable tiled roof + crisp white snow cap
      g.fillStyle = '#1d1c3d';
      g.beginPath();
      g.moveTo(b.x - 16, b.top + 6);
      g.lineTo(b.x + b.w * 0.5, b.top - b.roofH);
      g.lineTo(b.x + b.w + 16, b.top + 6);
      g.closePath();
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 2.6;
      g.stroke();
      // Cel snow cap on pitched roof with lavender underside shadow
      g.fillStyle = '#eef1ff';
      g.beginPath();
      g.moveTo(b.x - 18, b.top + 6);
      g.lineTo(b.x + b.w * 0.5, b.top - b.roofH - 7);
      g.lineTo(b.x + b.w + 18, b.top + 6);
      g.lineTo(b.x + b.w + 4, b.top + 14);
      g.lineTo(b.x + b.w * 0.5, b.top - b.roofH + 11);
      g.lineTo(b.x - 4, b.top + 14);
      g.closePath();
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 2.2;
      g.stroke();
      // Yagi TV antenna on roof ridge
      const ax = b.x + b.w * 0.72;
      const ay = b.top - b.roofH * 0.55;
      g.strokeStyle = '#1b142e';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ax, ay); g.lineTo(ax, ay - 36);
      g.moveTo(ax - 16, ay - 26); g.lineTo(ax + 16, ay - 34);
      for (const t of [-12, -4, 4, 12]) {
        g.moveTo(ax + t, ay - 30 - t * 0.25 - 6);
        g.lineTo(ax + t, ay - 30 - t * 0.25 + 6);
      }
      g.stroke();
    } else {
      // Flat apartment rooftop parapet + snow strip + metal railing + AC box
      g.fillStyle = '#241f46';
      g.fillRect(b.x - 4, b.top - 10, b.w + 8, 12);
      g.fillStyle = '#f2f4ff';
      g.fillRect(b.x - 5, b.top - 15, b.w + 10, 7);
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.strokeRect(b.x - 5, b.top - 15, b.w + 10, 7);
      // Rooftop AC unit
      g.fillStyle = '#8b8db8';
      g.fillRect(b.x + 18, b.top - 32, 26, 17);
      g.strokeRect(b.x + 18, b.top - 32, 26, 17);
    }

    // Glowing Japanese apartment/house windows (with curtains & warm bloom)
    for (let wy = b.top + 28; wy < base - 80; wy += 52) {
      for (let wx = b.x + 18; wx < b.x + b.w - 36; wx += 44) {
        const lit = rw() > 0.26;
        if (lit) {
          const wg = g.createRadialGradient(wx + 14, wy + 16, 2, wx + 14, wy + 16, 38);
          wg.addColorStop(0, 'rgba(255, 204, 134, 0.36)');
          wg.addColorStop(1, 'rgba(255, 160, 140, 0)');
          g.fillStyle = wg;
          g.fillRect(wx - 24, wy - 22, 76, 76);
          g.fillStyle = rw() > 0.2 ? b.winCol : '#aef0ff';
        } else {
          g.fillStyle = '#1f1c42';
        }
        g.fillRect(wx, wy, 26, 30);
        // Sliding shoji/aluminum window frame
        g.strokeStyle = INK;
        g.lineWidth = 2;
        g.strokeRect(wx, wy, 26, 30);
        g.beginPath();
        g.moveTo(wx + 13, wy); g.lineTo(wx + 13, wy + 30);
        g.stroke();
        // Little pastel curtain inside lit window
        if (lit && rw() > 0.45) {
          g.fillStyle = 'rgba(255, 128, 166, 0.55)';
          g.fillRect(wx + 1, wy + 1, 7, 28);
        }
        // Crisp snow sill
        g.fillStyle = '#eef2ff';
        g.fillRect(wx - 3, wy + 29, 32, 4);
      }
    }

    // Optional cute glowing vertical 90s neighborhood sign
    if (b.sign) {
      const sx = b.x + (b.x < W / 2 ? b.w - 22 : -14);
      const sy = b.top + b.sign.yOff;
      const sg = g.createRadialGradient(sx + 16, sy + 28, 4, sx + 16, sy + 28, 56);
      sg.addColorStop(0, `rgba(${hexRgb(b.sign.bg)}, 0.42)`);
      sg.addColorStop(1, `rgba(${hexRgb(b.sign.bg)}, 0)`);
      g.fillStyle = sg;
      g.fillRect(sx - 40, sy - 30, 112, 116);
      g.fillStyle = b.sign.bg;
      g.beginPath();
      g.roundRect(sx, sy, 32, 58, 5);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 2.2;
      g.stroke();
      g.fillStyle = b.sign.fg;
      g.font = '800 15px "PingFang SC", "Hiragino Sans", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (b.sign.text === '24H') {
        g.fillText('24H', sx + 16, sy + 29);
      } else {
        g.fillText(b.sign.text[0], sx + 16, sy + 18);
        g.fillText(b.sign.text[1], sx + 16, sy + 41);
      }
    }
  }

  // Iconic utility poles & sweeping catenary power lines
  paintPowerLines(g);

  // Foreground Japanese Glazed Kawara Tiled Roof following roofYAt(x)
  const rArea = roofArea(0, 40);
  g.save();
  g.clip(rArea);
  const rg = g.createLinearGradient(0, 1230, 0, H);
  rg.addColorStop(0, '#2a2a58');
  rg.addColorStop(0.45, '#1d1c42');
  rg.addColorStop(1, '#12102c');
  g.fillStyle = rg;
  g.fillRect(-40, 1180, W + 80, H);

  // Sculpted Japanese kawara wave roof tiles (interlocking curved barrel tiles with cel highlight ribs & snow dusting)
  const tileW = 54;
  const tileH = 38;
  const rndT = mulberry32(19964);
  for (let row = 0; row < 20; row++) {
    const xOff = (row % 2) * 14;
    for (let x = -74 + xOff; x < W + 74; x += tileW) {
      const y = roofYAt(x) + 38 + row * tileH;
      const v = rndT();
      const base = v > 0.65 ? '#32366c' : v > 0.3 ? '#2b2e60' : '#242754';
      // Curved interlocking kawara barrel tile
      g.fillStyle = base;
      g.beginPath();
      g.moveTo(x, y - tileH);
      g.lineTo(x + tileW, y - tileH);
      g.lineTo(x + tileW, y - 4);
      g.bezierCurveTo(x + tileW * 0.75, y + 10, x + tileW * 0.25, y + 10, x, y - 4);
      g.closePath();
      g.fill();
      // Glossy glazed ceramic ridge specular highlight along the right wave crest
      g.fillStyle = 'rgba(182, 198, 255, 0.24)';
      g.beginPath();
      g.moveTo(x + tileW * 0.64, y - tileH + 2);
      g.lineTo(x + tileW * 0.84, y - tileH + 2);
      g.lineTo(x + tileW * 0.84, y + 2);
      g.lineTo(x + tileW * 0.64, y + 4);
      g.closePath();
      g.fill();
      // Subtle snow dusting on upper tiles
      if (row < 7 && v > 0.78) {
        g.fillStyle = 'rgba(232, 236, 255, 0.34)';
        g.beginPath();
        g.ellipse(x + tileW * 0.45, y - tileH + 6, 13, 3.5, -0.06, 0, TAU);
        g.fill();
      }
      // Crisp dark-plum cel tile outline
      g.strokeStyle = 'rgba(20, 12, 36, 0.76)';
      g.lineWidth = 2.4;
      g.stroke();
    }
  }
  // Cozy warm Japanese rooftop dormer window glowing softly in the lower-left roof slope (depth anchor!)
  const dx = 294;
  const dy = 1492;
  const dw = 152;
  const dh = 138;
  const wgD = g.createRadialGradient(dx + dw * 0.5, dy + dh * 0.5, 10, dx + dw * 0.5, dy + dh * 0.5, 220);
  wgD.addColorStop(0, 'rgba(255, 192, 126, 0.32)');
  wgD.addColorStop(1, 'rgba(255, 140, 160, 0)');
  g.fillStyle = wgD;
  g.fillRect(dx - 150, dy - 120, dw + 300, dh + 260);
  // Shoji / wooden dormer frame
  g.fillStyle = '#241a3e';
  g.beginPath();
  g.roundRect(dx - 12, dy - 12, dw + 24, dh + 24, 10);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke();
  const winG = g.createLinearGradient(0, dy, 0, dy + dh);
  winG.addColorStop(0, '#ffe69e');
  winG.addColorStop(1, '#ff9f78');
  g.fillStyle = winG;
  g.fillRect(dx, dy, dw, dh);
  // Subtle silhouette of a tiny cozy Christmas tree & warm shoji grid
  g.fillStyle = 'rgba(42, 74, 68, 0.58)';
  g.beginPath();
  g.moveTo(dx + dw * 0.68, dy + 22);
  g.lineTo(dx + dw * 0.48, dy + dh - 6);
  g.lineTo(dx + dw * 0.88, dy + dh - 6);
  g.closePath();
  g.fill();
  g.fillStyle = '#fff5b8';
  g.beginPath();
  g.arc(dx + dw * 0.68, dy + 20, 5, 0, TAU);
  g.fill();
  // Shoji window mullions
  g.strokeStyle = '#321c3c';
  g.lineWidth = 4;
  g.strokeRect(dx, dy, dw, dh);
  g.beginPath();
  g.moveTo(dx + dw * 0.5, dy); g.lineTo(dx + dw * 0.5, dy + dh);
  g.moveTo(dx, dy + dh * 0.52); g.lineTo(dx + dw, dy + dh * 0.52);
  g.stroke();
  // Cel snow cap on the dormer eaves
  g.fillStyle = '#f8f9ff';
  g.beginPath();
  g.roundRect(dx - 20, dy - 22, dw + 40, 14, 7);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 2.6;
  g.stroke();

  // Ambient occlusion shadow band right beneath the snow eaves
  const ao = g.createLinearGradient(0, 1260, 0, 1410);
  ao.addColorStop(0, 'rgba(16, 10, 34, 0.62)');
  ao.addColorStop(1, 'rgba(16, 10, 34, 0)');
  g.fillStyle = ao;
  g.fillRect(0, 1220, W, 220);
  g.restore();

  // Cel-shaded snow blanket along the roof ridge
  const snowP = new Path2D();
  snowP.moveTo(-40, roofYAt(-40) - 12);
  snowP.lineTo(W + 40, roofYAt(W + 40) - 12);
  snowP.lineTo(W + 40, roofYAt(W + 40) + 42);
  const rndS = mulberry32(19959);
  for (let x = W + 40; x > -40; x -= 52) {
    const nx = x - 52;
    snowP.quadraticCurveTo(x - 26, roofYAt(x - 26) + 56 + rndS() * 14, nx, roofYAt(nx) + 38 + rndS() * 8);
  }
  snowP.closePath();
  // Hard two-tone cel snow: bright lavender-white top, cool periwinkle cel shadow lip
  g.save();
  g.fillStyle = '#f8f9ff';
  g.fill(snowP);
  g.clip(snowP);
  g.fillStyle = '#b4bde8';
  g.beginPath();
  g.moveTo(-40, roofYAt(-40) + 22);
  g.lineTo(W + 40, roofYAt(W + 40) + 22);
  g.lineTo(W + 40, roofYAt(W + 40) + 84);
  g.lineTo(-40, roofYAt(-40) + 84);
  g.closePath();
  g.fill();
  // Pure white specular rim along top ridge
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(-40, roofYAt(-40) - 12);
  g.lineTo(W + 40, roofYAt(W + 40) - 12);
  g.lineTo(W + 40, roofYAt(W + 40) - 3);
  g.lineTo(-40, roofYAt(-40) - 3);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke(snowP);

  return c;
});

// ---------------------------------------------------------------------------
// Animated Sky Elements: Pastel Oversized Moon, Twinkling Anime Sparkles, Beacon
// ---------------------------------------------------------------------------
function drawSkyAnimated(ctx, t) {
  // Subtle twinkling pastel stars & 90s anime cross-star sparkles
  const rnd = mulberry32(19952);
  for (let i = 0; i < 82; i++) {
    const sx = rnd() * W;
    const sy = 250 + rnd() * 590;
    // Keep right behind badge area subtle
    const inBadge = sx > 400 && sx < 680 && sy > 395 && sy < 475;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (2.4 + rnd() * 3.5) + i * 1.9));
    const r = (inBadge ? 0.9 : 1.1) + rnd() * 2.1;
    ctx.fillStyle = i % 5 === 0 ? `rgba(255, 212, 236, ${tw})` : i % 4 === 0 ? `rgba(196, 234, 255, ${tw})` : `rgba(255, 252, 234, ${tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
    if (!inBadge && r > 2.75 && i % 2 === 0) {
      drawCrossStar(ctx, sx, sy, r * 4.8, r * 4.8, i % 3 === 0 ? '#ffd0ec' : '#fff5c8', tw * 0.85, '#ffffff');
    }
  }

  // Oversized Glowing 90s Anime Pastel Moon
  const { x: mx, y: my, r: mr } = MOON;
  radialGlow(ctx, mx, my, mr * 4.2, '246,162,210', 0.28, 'lighter');
  radialGlow(ctx, mx, my, mr * 2.2, '255,244,210', 0.48, 'lighter');
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, TAU);
  ctx.clip();
  const mg = ctx.createRadialGradient(mx - mr * 0.25, my - mr * 0.25, mr * 0.08, mx, my, mr * 1.05);
  mg.addColorStop(0, '#fffef4');
  mg.addColorStop(0.68, '#fff2ca');
  mg.addColorStop(1, '#f4c6d4');
  ctx.fillStyle = mg;
  ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  // Subtle anime pastel lavender-rose craters (soft cel patches)
  ctx.fillStyle = 'rgba(202, 166, 206, 0.34)';
  ctx.beginPath(); ctx.arc(mx - 24, my + 12, 22, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 22, my - 20, 15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 14, my + 30, 12, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(mx - 36, my - 22, 10, 0, TAU); ctx.fill();
  // Crisp thin anime rim glow
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(mx, my, mr - 1.5, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Signature 90s Sailor-Moon style twinkling cross-flares hovering near the moon
  const fl1 = 0.55 + 0.45 * Math.sin(t * 4.2);
  const fl2 = 0.55 + 0.45 * Math.cos(t * 3.6 + 1.4);
  drawCrossStar(ctx, mx - mr - 24, my - 34, 24 * fl1, 24 * fl1, '#ffe89c', 0.9 * fl1, '#ffffff');
  drawCrossStar(ctx, mx + mr + 16, my + 24, 18 * fl2, 18 * fl2, '#ffaae0', 0.85 * fl2, '#ffffff');
}

// ---------------------------------------------------------------------------
// Chimney (Cel-shaded Japanese Brick & Cream-Plaster Flue matching CHIM)
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const bw = CH.outerW;
  const x0 = ox - bw / 2;

  // Cel-shaded terracotta brick body (two crisp cel value bands: shadow left, warm lit right)
  g.fillStyle = '#361a34';
  g.fillRect(x0, 0, bw, 860);
  const bh = 32;
  const bwid = 60;
  const rnd = mulberry32(19958);
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid / 2);
    for (let x = x0 - bwid + off; x < x0 + bw; x += bwid) {
      const cxBrick = x + bwid * 0.5;
      const litSide = cxBrick > ox - 18;
      const v = rnd();
      g.fillStyle = litSide
        ? (v > 0.5 ? '#c65a5e' : '#b84c56')
        : (v > 0.5 ? '#76314c' : '#682844');
      g.beginPath();
      g.roundRect(x + 2.5, row * bh + 2.5, bwid - 5, bh - 5, 3);
      g.fill();
      if (litSide && v > 0.35) {
        // Hard cel highlight edge on top of brick
        g.fillStyle = 'rgba(255, 196, 186, 0.34)';
        g.fillRect(x + 5, row * bh + 4, bwid - 10, 4);
      }
    }
  }
  // Clip strictly to body width
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = '#000';
  g.fillRect(x0, 0, bw, 860);
  g.globalCompositeOperation = 'source-over';

  // Crisp cel cast shadow right beneath the crown lip
  g.fillStyle = 'rgba(34, 18, 42, 0.52)';
  g.fillRect(x0, 0, bw, 22);
  // Crisp anime cel rim highlight along right edge of chimney shaft
  g.fillStyle = 'rgba(255, 200, 214, 0.38)';
  g.fillRect(x0 + bw - 8, 0, 8, 860);
  // Crisp outer cel ink strokes
  g.strokeStyle = INK;
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(x0 + 1.5, 0); g.lineTo(x0 + 1.5, 860);
  g.moveTo(x0 + bw - 1.5, 0); g.lineTo(x0 + bw - 1.5, 860);
  g.stroke();
  return c;
});

function drawChimneyBack(ctx, t, epilogue, pose) {
  const P = chimneyPaths();
  // Cream-lavender concrete cap crown
  ctx.fillStyle = '#b4b2d8';
  ctx.fill(P.topFace);
  ctx.save();
  ctx.clip(P.topFace);
  ctx.fillStyle = '#e6e2f8';
  ctx.fillRect(CHIM.cx - 24, CHIM.cy - CHIM.ry - 4, CHIM.rx + 30, CHIM.ry * 2 + 8);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke(P.topFace);

  // Dark mouth with golden anime hearth bloom
  ctx.fillStyle = '#180c24';
  ctx.fill(P.opening);
  const flick = 0.92 + 0.08 * Math.sin(t * 10);
  const imp = impactK(pose, 0.52);
  const boost = imp >= 0 ? (1 - imp) * 0.95 : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 12, 4, CHIM.cx, CHIM.cy + 12, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(255, 232, 138, ${Math.min(1, (0.85 + boost) * flick)})`);
  og.addColorStop(0.55, `rgba(255, 136, 118, ${Math.min(1, (0.48 + boost * 0.5) * flick)})`);
  og.addColorStop(1, 'rgba(160, 44, 96, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke(P.opening);

  // Dramatic warm anime golden light bloom rising out of the flue
  radialGlow(ctx, CHIM.cx, CHIM.cy - 12, 230 + epilogue * 110, '255,204,116', (0.38 + epilogue * 0.25 + boost * 0.65) * flick, 'lighter');
  radialGlow(ctx, CHIM.cx, CHIM.cy - 4, 120, '255,148,184', (0.18 + boost * 0.42) * flick, 'lighter');
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 1);

  // Near half of the crown ring + two-tone cel-shaded crown front face
  ctx.fillStyle = '#dad7f2';
  ctx.fill(P.nearRing, 'evenodd');
  ctx.save();
  ctx.fillStyle = '#8b88b8';
  ctx.fill(P.frontFace);
  ctx.clip(P.frontFace);
  // Crisp cel lit half on the right side
  ctx.fillStyle = '#c8c4e8';
  ctx.fillRect(CHIM.cx - 20, CHIM.cy - 4, CHIM.rx + 28, CHIM.faceBottom - CHIM.cy + 10);
  // Crisp anime highlight bevel band
  ctx.fillStyle = '#f2f0ff';
  ctx.fillRect(CHIM.cx - 20, CHIM.cy + 14, CHIM.rx + 28, 7);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  ctx.stroke(P.frontFace);

  // Crisp cel-shaded anime snow pillows resting on both crown shoulders
  const snow = new Path2D();
  const L0 = CHIM.cx - CHIM.rx - 7;
  const L1 = CHIM.cx - CHIM.ox - 4;
  const R0 = CHIM.cx + CHIM.ox + 4;
  const R1 = CHIM.cx + CHIM.rx + 7;
  const y0 = CHIM.cy;
  const addMound = (a, b, peak) => {
    const m = (a + b) * 0.5;
    snow.moveTo(a, y0 + 10);
    snow.bezierCurveTo(a + 2, y0 - peak * 0.65, m - (b - a) * 0.3, y0 - peak, m, y0 - peak);
    snow.bezierCurveTo(m + (b - a) * 0.3, y0 - peak, b - 2, y0 - peak * 0.55, b, y0 + 7);
    snow.quadraticCurveTo(b + 2, y0 + 23, b - (b - a) * 0.25, y0 + 24);
    snow.quadraticCurveTo(m, y0 + 34, a + (b - a) * 0.25, y0 + 25);
    snow.quadraticCurveTo(a - 3, y0 + 25, a, y0 + 10);
    snow.closePath();
  };
  addMound(L0, L1, 17);
  addMound(R0, R1, 19);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fill(snow);
  ctx.clip(snow);
  // Hard lavender cel underside shadow on snow mounds
  ctx.fillStyle = '#b4bce6';
  ctx.fillRect(L0 - 10, y0 + 11, R1 - L0 + 20, 32);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke(snow);
}

// ---------------------------------------------------------------------------
// Impact FX: 90s Anime Cross-Star Lens Flares (十字星芒) + Sparkle Rings
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  const k = impactK(pose, 0.58);
  if (k < 0) return;

  // Blazing warm gold + pastel magenta anime beam (restrained alpha so cross-stars shine razor-crisp!)
  impactBeam(ctx, pose, '255,204,116', { width: 170, height: 560, alpha: 0.42 });
  impactBeam(ctx, pose, '255,112,184', { width: 106, height: 460, alpha: 0.34, dur: 0.38 });

  // Twin expanding magical-girl pastel sparkle shock rings
  shockRing(ctx, pose, 'rgba(255, 236, 148, 0.96)', { rx: 315, ry: 66, width: 8 });
  shockRing(ctx, pose, 'rgba(255, 118, 192, 0.94)', { rx: 245, ry: 54, width: 5.5, delay: 0.05 });
  shockRing(ctx, pose, 'rgba(136, 226, 255, 0.88)', { rx: 185, ry: 40, width: 4, delay: 0.11 });

  // Crisp cel-shaded anime impact puffs (drawn FIRST so sparkles & cross-stars pop vibrantly on top!)
  const pk = impactK(pose, 0.62);
  if (pk >= 0) {
    const rndP = mulberry32(19961);
    const pa = (1 - pk) * clamp(pk * 14);
    ctx.save();
    ctx.globalAlpha = pa * 0.82;
    for (let i = 0; i < 6; i++) {
      const side = (i / 5 - 0.5) * 2;
      const px = CHIM.cx + side * (64 + 122 * Math.sqrt(pk)) + (rndP() - 0.5) * 16;
      const py = CHIM.cy - 10 - (18 + rndP() * 38) * Math.sqrt(pk);
      const pr = (14 + rndP() * 11) * (0.65 + pk * 0.65);
      const cp = new Path2D();
      cp.arc(px, py, pr, 0, TAU);
      ctx.fillStyle = '#fffcff';
      ctx.fill(cp);
      ctx.save();
      ctx.clip(cp);
      ctx.fillStyle = '#aeb6e4';
      ctx.fillRect(px - pr, py + pr * 0.16, pr * 2, pr);
      ctx.restore();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke(cp);
    }
    ctx.restore();
  }

  // Razor-sharp 90s anime hero cross-star lens flare (十字星芒) hovering cleanly ABOVE chimney mouth!
  const heroA = Math.pow(1 - clamp(k / 0.65), 1.35) * clamp(k * 22);
  if (heroA > 0.01) {
    const scale = 0.62 + 0.78 * Math.sin(clamp(k / 0.65) * PI * 0.72);
    const fy = CHIM.cy - 54;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Razor-thin outer lens flare arms (high contrast pastel pink & lemon gold!)
    const slimCross = (rx, ry, col, a, rot = 0) => {
      ctx.save();
      ctx.translate(CHIM.cx, fy);
      ctx.rotate(rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.quadraticCurveTo(rx * 0.035, -ry * 0.035, rx, 0);
      ctx.quadraticCurveTo(rx * 0.035, ry * 0.035, 0, ry);
      ctx.quadraticCurveTo(-rx * 0.035, ry * 0.035, -rx, 0);
      ctx.quadraticCurveTo(-rx * 0.035, -ry * 0.035, 0, -ry);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    slimCross(195 * scale, 110 * scale, '#ff7ec4', heroA * 0.88, 0.03);
    slimCross(135 * scale, 145 * scale, '#ffe678', heroA * 0.94, -0.02);
    slimCross(95 * scale, 95 * scale, '#ffffff', heroA * 0.96, 0);
    slimCross(72 * scale, 72 * scale, '#9ce8ff', heroA * 0.72, PI / 4);
    ctx.restore();
  }

  // Burst of vibrant 90s anime cross-star sparkles & pastel magical-girl stars flying high into the sky!
  burst(ctx, pose, 19962, 26, (c, x, y, s, a, i) => {
    const cols = ['#ffe468', '#ff6eb8', '#7ce2ff', '#ffffff'];
    drawCrossStar(c, x, y - 24, s * 1.45, s * 1.45, cols[i % cols.length], a, '#ffffff', (i % 3) * 0.25);
  }, { speed: [280, 620], spread: 1.05, gravity: 480, size: [11, 23], dur: 0.74 });

  // Dynamic diagonal white/gold anime action flash streaks rising from chimney
  const sk = impactK(pose, 0.34);
  if (sk >= 0) {
    const rndL = mulberry32(19963);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const ang = -PI * 0.82 + (i / 9) * PI * 0.64 + (rndL() - 0.5) * 0.06;
      const r0 = 46 + 190 * sk;
      const r1 = r0 + 135 * (1 - sk * 0.4);
      ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 244, 178, ${(1 - sk) * 0.9})` : `rgba(255, 146, 208, ${(1 - sk) * 0.88})`;
      ctx.lineWidth = 3.2 * (1 - sk * 0.5);
      ctx.beginPath();
      ctx.moveTo(CHIM.cx + Math.cos(ang) * r0, CHIM.cy - 20 + Math.sin(ang) * r0);
      ctx.lineTo(CHIM.cx + Math.cos(ang) * r1, CHIM.cy - 20 + Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Winter Snowflakes (far crisp cel snow + near soft anime bokeh snow)
// ---------------------------------------------------------------------------
function drawSnow(ctx, t, near) {
  drift(ctx, t, {
    seed: near ? 19971 : 19970,
    count: near ? 26 : 56,
    x0: -40, x1: W + 40, y0: 220, y1: H + 40,
    vy: near ? 140 : 62, vx: near ? -24 : -12,
    sway: near ? 34 : 18,
    size: near ? [6, 13] : [2.2, 4.4],
  }, (c, x, y, s, i) => {
    if (near) {
      const g = c.createRadialGradient(x, y, 0, x, y, s * 1.9);
      const col = i % 4 === 0 ? '255,222,242' : '255,252,255';
      g.addColorStop(0, `rgba(${col},0.62)`);
      g.addColorStop(0.55, `rgba(${col},0.26)`);
      g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, s * 1.9, 0, TAU);
      c.fill();
    } else {
      c.fillStyle = i % 5 === 0 ? 'rgba(255, 224, 242, 0.82)' : 'rgba(255, 254, 255, 0.86)';
      c.beginPath();
      c.arc(x, y, s, 0, TAU);
      c.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// Exported Era 13 Renderer
// ---------------------------------------------------------------------------
export const drawAnime90s = {
  draw(ctx, pose, state) {
    const { t, epilogue } = state;
    // 1. Hand-painted twilight gouache sky + clouds
    ctx.drawImage(bgSky(), 0, 0);
    // 2. Animated stars & oversized pastel moon sitting seamlessly behind skyline
    drawSkyAnimated(ctx, t);
    // 3. Tokyo Tower, distant city, Japanese neighborhood rooftops, powerlines & kawara roof
    ctx.drawImage(bgMidAndRoof(), 0, 0);
    // Blinking red aviation beacon on Tokyo Tower spire
    const blink = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 4.0), 2);
    radialGlow(ctx, TOKYO_TOWER_X, TOKYO_TOWER_TOP, 24, '255,66,94', 0.88 * blink, 'lighter');
    ctx.fillStyle = `rgba(255, 196, 206, ${blink})`;
    ctx.beginPath();
    ctx.arc(TOKYO_TOWER_X, TOKYO_TOWER_TOP, 3.4, 0, TAU);
    ctx.fill();

    drawSnow(ctx, t, false);
    drawChimneyBack(ctx, t, epilogue, pose);

    // Cel-shaded anime gift sack with contact shadow & cute star charm
    const sx = STAGE.sack.x;
    const sy = roofYAt(sx) + 12;
    contactShadow(ctx, sx + 6, sy + 2, 104, 18, '30,18,54', 0.48);
    paintSack(ctx, buildSack(sx, sy, 1.0), SACK_MAT);
    drawCrossStar(ctx, sx + 30, sy - 146, 13, 13, '#ffe478', 0.95, '#ffffff', 0.2);

    santaGroundShadows(ctx, pose, roofYAt, '30,18,54', 0.45);

    // Razor-sharp cel-shaded Santa
    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Crisp 90s anime rim-light highlight (hard-edged white-rose moon rim + warm chimney impact bounce)
    const mask = silMask(ctx, S);
    maskRim(ctx, mask, LIGHT, 5.5, '#fff4fa', 0.82, 'screen', 0.08);
    const imp = impactK(pose, 0.52);
    const warm = 0.24 + epilogue * 0.22 + (imp >= 0 ? (1 - imp) * 0.62 : 0);
    maskWash(ctx, mask, CHIM.cx - 10, CHIM.cy - 20, 340, '255,192,120', warm, 'soft-light');

    // Falling gift
    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawSnow(ctx, t, true);
  },

  overlay(ctx, pose) {
    const tex = getTextures();
    // 1. Subtle 90s cel-film pastel halation bloom & warm vignette
    const v = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.28, W * 0.5, H * 0.48, H * 0.78);
    v.addColorStop(0, 'rgba(255, 190, 220, 0.04)');
    v.addColorStop(0.65, 'rgba(24, 14, 48, 0.06)');
    v.addColorStop(1, 'rgba(12, 8, 28, 0.48)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle warm 35mm anime cel film grain
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.drawImage(tex.filmGrain, 0, 0, W, H);
    ctx.restore();

    // 3. Subtle OVA cinematic top/bottom letterbox framing tint (clears top badge at y=132 cleanly!)
    ctx.fillStyle = 'rgba(10, 8, 22, 0.24)';
    ctx.fillRect(0, 0, W, 56);
    ctx.fillRect(0, H - 56, W, 56);
    ctx.fillStyle = 'rgba(255, 154, 206, 0.22)';
    ctx.fillRect(0, 56, W, 2);
    ctx.fillRect(0, H - 58, W, 2);

    // 4. Dynamic 90s anime diagonal speed-lines (集中線) around screen corners on impact!
    const sk = impactK(pose, 0.42);
    if (sk >= 0) {
      const a = Math.pow(1 - sk, 1.35) * clamp(sk * 24);
      const cx = W * 0.54;
      const cy = H * 0.52;
      const rnd = mulberry32(19995);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 44; i++) {
        const ang = (i / 44) * TAU + (rnd() - 0.5) * 0.07;
        const innerR = 470 + rnd() * 220;
        const outerR = 1280;
        const x0 = cx + Math.cos(ang) * innerR;
        const y0 = cy + Math.sin(ang) * innerR;
        const x1 = cx + Math.cos(ang) * outerR;
        const y1 = cy + Math.sin(ang) * outerR;
        const halfW = 2.5 + rnd() * 6.5;
        const nx = -Math.sin(ang) * halfW;
        const ny = Math.cos(ang) * halfW;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(255, 182, 222, ${a * 0.42})`
          : `rgba(255, 250, 236, ${a * 0.52})`;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1 + nx, y1 + ny);
        ctx.lineTo(x1 - nx, y1 - ny);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      impactFlash(ctx, pose, '255,232,246', 0.14, 0.11);
    }
  },
};

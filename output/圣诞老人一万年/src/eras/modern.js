// ERA 6: 2026 — Modern cozy winter picture book (reference implementation of the refined pipeline)
// World-space scene (camera applied by app.js) + screen-space overlay.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32, drawSparkle } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, lightWash, rimLight, impactBeam, shockRing, burst, puff, impactK } from '../fx.js';

const ch = STAGE.chimney;
const LIGHT = { x: 0.62, y: -0.78 };

const SANTA_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 14,
  blur: 8,
  line: 'rgba(58, 16, 22, 0.85)',
  lineW: 3,
  slots: {
    coat: { fill: '#d8262f', shade: '#8a1320', light: 'rgba(255, 170, 150, 0.28)' },
    sleeve: { fill: '#d42530', shade: '#86121e', light: 'rgba(255, 170, 150, 0.26)' },
    sleeveBack: { fill: '#a81a26', shade: '#5e0c16' },
    hat: { fill: '#d42530', shade: '#86121e', light: 'rgba(255, 170, 150, 0.25)' },
    pants: { fill: '#b31d29', shade: '#6e0f19' },
    pantsBack: { fill: '#8c1520', shade: '#520a12' },
    fur: { fill: '#fbf8f2', shade: '#b9c4dc', light: 'rgba(255,255,255,0.9)', line: 'rgba(96, 104, 132, 0.7)' },
    furBack: { fill: '#d9dce6', shade: '#9aa3bb', line: 'rgba(80, 86, 110, 0.7)' },
    beard: { fill: '#ffffff', shade: '#c3cce0', light: 'rgba(255,255,255,0.9)', line: 'rgba(96, 104, 132, 0.75)', shadeOff: 10 },
    skin: { fill: '#f8cfae', shade: '#d99476', light: 'rgba(255, 236, 214, 0.7)', line: 'rgba(120, 52, 36, 0.7)' },
    cheek: { fill: 'rgba(238, 104, 104, 0.45)', line: null },
    nose: { fill: '#ee7466', shade: '#c24a44', light: 'rgba(255, 220, 200, 0.9)', line: 'rgba(120, 40, 34, 0.75)', shadeOff: 6 },
    mouth: { fill: '#7a2228', line: null },
    eye: { fill: '#24170f' },
    boot: { fill: '#2a2020', shade: '#120c0c', light: 'rgba(200, 210, 240, 0.35)', line: 'rgba(10, 6, 6, 0.9)' },
    bootTop: { fill: '#3c2c28', shade: '#1e1412', line: 'rgba(10, 6, 6, 0.9)' },
    sole: { fill: '#120c0c', line: null },
    mitten: { fill: '#2b8a58', shade: '#14513a', light: 'rgba(190, 255, 220, 0.45)', line: 'rgba(10, 40, 26, 0.85)' },
    mittenBack: { fill: '#1f6844', shade: '#0e3a28', line: 'rgba(10, 40, 26, 0.85)' },
    belt: { fill: '#251a17', shade: '#120c0b', line: null },
    buckle: { fill: '#f4c552', shade: '#b8862a', light: 'rgba(255, 250, 210, 0.9)', line: 'rgba(90, 60, 10, 0.9)', shadeOff: 6 },
  },
};

const GIFT_MAT = {
  mode: 'soft', light: LIGHT, shadeOff: 10, blur: 5, line: 'rgba(70, 12, 20, 0.85)', lineW: 2.5,
  slots: {
    box: { fill: '#e8303f', shade: '#9a1424', light: 'rgba(255, 200, 190, 0.5)' },
    boxTop: { fill: '#ff5a62' },
    boxSide: { fill: '#a51a2a' },
    ribbon: { fill: '#ffd460', line: 'rgba(120, 80, 10, 0.8)' },
    bow: { fill: '#ffd460', shade: '#c9921e', light: 'rgba(255, 255, 220, 0.9)', line: 'rgba(120, 80, 10, 0.8)', shadeOff: 6 },
  },
};

const SACK_MAT = {
  mode: 'soft', light: LIGHT, shadeOff: 26, blur: 14, line: 'rgba(48, 22, 10, 0.9)', lineW: 3,
  fold: { color: 'rgba(60, 26, 12, 0.35)', width: 4 },
  slots: {
    body: { fill: '#a8603a', shade: '#5a2a16', light: 'rgba(255, 210, 160, 0.45)' },
    frill: { fill: '#c07848', shade: '#6e3820' },
    tie: { fill: '#f2c14e', shade: '#a87a1c', line: 'rgba(90, 60, 10, 0.9)', shadeOff: 5 },
    patch: { fill: '#c9493e', shade: '#7c2420', line: 'rgba(80, 20, 16, 0.8)' },
  },
};

// ---------------------------------------------------------------------------
// Static background layers (cached once; animated bits drawn per-frame)
// ---------------------------------------------------------------------------
const HOUSES = [
  { x: 30, w: 170, top: 1010, col: '#1c2849', roof: 58, lights: true },
  { x: 205, w: 150, top: 1080, col: '#232f55', roof: 46, lights: false },
  { x: 360, w: 190, top: 990, col: '#1e2a4e', roof: 64, lights: true },
  { x: 560, w: 150, top: 1060, col: '#252a50', roof: 48, lights: false },
  { x: 880, w: 200, top: 1000, col: '#1d2a4c', roof: 60, lights: true },
];

let bgCache = null;
function buildStatic() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // Sky
  const sky = g.createLinearGradient(0, 200, 0, 1300);
  sky.addColorStop(0, '#070d22');
  sky.addColorStop(0.45, '#13224a');
  sky.addColorStop(0.8, '#24406f');
  sky.addColorStop(1, '#3a5d8c');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // Distant snowy hills with tiny pines (atmospheric haze)
  g.fillStyle = '#34507e';
  g.beginPath();
  g.moveTo(0, 1080);
  for (let x = 0; x <= W; x += 30) g.lineTo(x, 1030 + Math.sin(x * 0.006 + 1.2) * 34 + Math.sin(x * 0.017) * 12);
  g.lineTo(W, 1400); g.lineTo(0, 1400); g.closePath(); g.fill();
  const rnd = mulberry32(2611);
  g.fillStyle = '#28426c';
  for (let i = 0; i < 40; i++) {
    const tx = rnd() * W;
    const ty = 1030 + Math.sin(tx * 0.006 + 1.2) * 34 + Math.sin(tx * 0.017) * 12 + 6;
    const th = 22 + rnd() * 26;
    g.beginPath(); g.moveTo(tx, ty - th); g.lineTo(tx - th * 0.32, ty); g.lineTo(tx + th * 0.32, ty); g.closePath(); g.fill();
  }
  // Distant church steeple with a lit window
  g.fillStyle = '#2a3f68';
  g.fillRect(118, 930, 46, 120);
  g.beginPath(); g.moveTo(112, 932); g.lineTo(141, 840); g.lineTo(170, 932); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255, 210, 130, 0.85)';
  g.beginPath(); g.arc(141, 960, 8, Math.PI, 0); g.lineTo(149, 978); g.lineTo(133, 978); g.closePath(); g.fill();

  // Mid town houses
  const rw = mulberry32(2612);
  for (const hs of HOUSES) {
    const base = 1330;
    // body
    const bodyG = g.createLinearGradient(hs.x, hs.top, hs.x + hs.w, hs.top);
    bodyG.addColorStop(0, hs.col);
    bodyG.addColorStop(1, '#141c36');
    g.fillStyle = bodyG;
    g.fillRect(hs.x, hs.top, hs.w, base - hs.top);
    // gable roof
    g.fillStyle = '#121a33';
    g.beginPath();
    g.moveTo(hs.x - 16, hs.top + 6); g.lineTo(hs.x + hs.w * 0.5, hs.top - hs.roof); g.lineTo(hs.x + hs.w + 16, hs.top + 6); g.closePath(); g.fill();
    // thick snow cap on roof
    g.fillStyle = '#dfe9f7';
    g.beginPath();
    g.moveTo(hs.x - 18, hs.top + 8);
    g.lineTo(hs.x + hs.w * 0.5, hs.top - hs.roof - 6);
    g.lineTo(hs.x + hs.w + 18, hs.top + 8);
    g.quadraticCurveTo(hs.x + hs.w + 4, hs.top + 16, hs.x + hs.w * 0.5, hs.top - hs.roof + 12);
    g.quadraticCurveTo(hs.x - 4, hs.top + 16, hs.x - 18, hs.top + 8);
    g.closePath(); g.fill();
    // little chimney
    g.fillStyle = '#3a2430';
    g.fillRect(hs.x + hs.w * 0.72, hs.top - hs.roof * 0.75, 20, 36);
    g.fillStyle = '#e4ecf8';
    g.fillRect(hs.x + hs.w * 0.72 - 3, hs.top - hs.roof * 0.75 - 6, 26, 8);
    // windows with interiors
    for (let wy = hs.top + 30; wy < base - 60; wy += 58) {
      for (let wx = hs.x + 22; wx < hs.x + hs.w - 40; wx += 52) {
        const lit = rw() > 0.3;
        if (lit) {
          const wg = g.createRadialGradient(wx + 14, wy + 18, 2, wx + 14, wy + 18, 46);
          wg.addColorStop(0, 'rgba(255, 196, 108, 0.35)');
          wg.addColorStop(1, 'rgba(255, 196, 108, 0)');
          g.fillStyle = wg;
          g.fillRect(wx - 34, wy - 30, 96, 96);
          g.fillStyle = rw() > 0.5 ? '#ffcf78' : '#ffb85e';
        } else {
          g.fillStyle = '#2c3a62';
        }
        g.fillRect(wx, wy, 28, 34);
        g.fillStyle = 'rgba(20, 24, 44, 0.75)';
        g.fillRect(wx + 13, wy, 2, 34);
        g.fillRect(wx, wy + 16, 28, 2);
        if (lit && rw() > 0.65) {
          // tiny Christmas tree silhouette inside
          g.fillStyle = 'rgba(30, 70, 44, 0.85)';
          g.beginPath(); g.moveTo(wx + 8, wy + 32); g.lineTo(wx + 14, wy + 14); g.lineTo(wx + 20, wy + 32); g.closePath(); g.fill();
        }
        // snow on sill
        g.fillStyle = '#dfe9f7';
        g.fillRect(wx - 3, wy + 33, 34, 4);
      }
    }
  }

  // Haze band over the town for depth
  const haze = g.createLinearGradient(0, 1150, 0, 1330);
  haze.addColorStop(0, 'rgba(90, 130, 190, 0)');
  haze.addColorStop(1, 'rgba(90, 130, 190, 0.28)');
  g.fillStyle = haze;
  g.fillRect(0, 1150, W, 200);

  // Foreground roof: slate shingle rows following the slope
  g.save();
  g.beginPath();
  g.moveTo(0, STAGE.roofLeftY); g.lineTo(W, STAGE.roofRightY); g.lineTo(W, H); g.lineTo(0, H); g.closePath();
  g.clip();
  g.fillStyle = '#1d243c';
  g.fillRect(0, 1100, W, H);
  const rs = mulberry32(2613);
  for (let row = 0; row < 24; row++) {
    const off = (row % 2) * 26;
    for (let x = -60 + off; x < W + 60; x += 52) {
      const y = roofYAt(x) + 26 + row * 30;
      const v = rs();
      g.fillStyle = v > 0.66 ? '#2a3352' : v > 0.33 ? '#252d4a' : '#202842';
      g.beginPath();
      g.moveTo(x - 26, y - 22);
      g.lineTo(x + 26, y - 22);
      g.lineTo(x + 26, y);
      g.quadraticCurveTo(x, y + 12, x - 26, y);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(8, 10, 22, 0.55)';
      g.lineWidth = 2.5;
      g.stroke();
      // snow dusting on some tiles
      if (rs() > 0.86 && row < 10) {
        g.fillStyle = 'rgba(200, 216, 240, 0.35)';
        g.beginPath(); g.ellipse(x + (rs() - 0.5) * 20, y - 19, 12 + rs() * 8, 3, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }
  // Ambient occlusion under the snow line
  const ao = g.createLinearGradient(0, 1240, 0, 1420);
  ao.addColorStop(0, 'rgba(4, 6, 16, 0.55)');
  ao.addColorStop(1, 'rgba(4, 6, 16, 0)');
  g.fillStyle = ao;
  g.fillRect(0, 1200, W, 260);
  g.restore();

  return c;
}

function snowBlanketPath() {
  const p = new Path2D();
  p.moveTo(-20, roofYAt(-20) - 14);
  p.lineTo(W + 20, roofYAt(W + 20) - 14);
  p.lineTo(W + 20, roofYAt(W + 20) + 44);
  const rnd = mulberry32(2614);
  for (let x = W + 20; x > -20; x -= 46) {
    const nx = x - 46;
    p.quadraticCurveTo(x - 23, roofYAt(x - 23) + 58 + rnd() * 14, nx, roofYAt(nx) + 40 + rnd() * 8);
  }
  p.closePath();
  return p;
}

function drawSnowBlanket(ctx) {
  const p = snowBlanketPath();
  const sg = ctx.createLinearGradient(0, STAGE.roofRightY - 20, 0, STAGE.roofLeftY + 70);
  sg.addColorStop(0, '#f7fbff');
  sg.addColorStop(0.6, '#dbe7f6');
  sg.addColorStop(1, '#a9bfdf');
  ctx.fillStyle = sg;
  ctx.fill(p);
  // Blue shadowed lower lip + bright top edge
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = 'rgba(120, 150, 200, 0.55)';
  ctx.lineWidth = 10;
  ctx.filter = 'blur(4px)';
  ctx.stroke(p);
  ctx.filter = 'none';
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, roofYAt(-20) - 13);
  ctx.lineTo(W + 20, roofYAt(W + 20) - 13);
  ctx.stroke();
  // Icicles under the snow lip
  const rnd = mulberry32(2615);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.85)';
  for (let x = 20; x < W; x += 38 + rnd() * 30) {
    const y = roofYAt(x) + 48 + rnd() * 6;
    const len = 14 + rnd() * 30;
    ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.lineTo(x + 0.5, y + len); ctx.closePath(); ctx.fill();
  }
}

function drawStringLights(ctx, t, beatIndex, epilogue) {
  const palette = ['#ff5a5a', '#ffd25a', '#58e08a', '#5ab4ff', '#ff8af0'];
  for (const hs of HOUSES) {
    if (!hs.lights) continue;
    const x0 = hs.x - 12;
    const y0 = hs.top + 10;
    const x1 = hs.x + hs.w * 0.5;
    const y1 = hs.top - hs.roof + 4;
    const x2 = hs.x + hs.w + 12;
    const segs = [[x0, y0, x1, y1], [x1, y1, x2, y0]];
    let idx = 0;
    for (const [ax, ay, bx, by] of segs) {
      ctx.strokeStyle = 'rgba(10, 14, 26, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 10, bx, by);
      ctx.stroke();
      for (let i = 1; i < 9; i++) {
        const u = i / 9;
        const x = lerp(ax, bx, u);
        const y = lerp(ay, by, u) + Math.sin(u * Math.PI) * 9;
        const col = palette[(idx + i) % palette.length];
        const on = ((idx + i + beatIndex) % 3 !== 0) || epilogue > 0.3;
        const a = on ? 1 : 0.35;
        radialGlow(ctx, x, y + 3, 14, hexRgb(col), 0.55 * a, 'lighter');
        ctx.fillStyle = col;
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.ellipse(x, y + 3, 3.2, 4.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      idx += 3;
    }
  }
}

function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

function drawDormer(ctx, epilogue, t) {
  const wx = 286;
  const wy = 1478;
  const ww = 176;
  const wh = 200;
  const glow = 0.6 + 0.4 * epilogue + 0.04 * Math.sin(t * 3.1);
  radialGlow(ctx, wx + ww / 2, wy + wh / 2, 300, '255,180,90', 0.32 * glow, 'lighter');
  // frame & interior
  ctx.fillStyle = '#3a2620';
  ctx.beginPath(); ctx.roundRect(wx - 16, wy - 16, ww + 32, wh + 32, 22); ctx.fill();
  const ig = ctx.createLinearGradient(0, wy, 0, wy + wh);
  ig.addColorStop(0, `rgba(255, 214, 140, ${0.85 + 0.15 * epilogue})`);
  ig.addColorStop(1, `rgba(255, 160, 80, ${0.85 + 0.15 * epilogue})`);
  ctx.fillStyle = ig;
  ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 14); ctx.fill();
  // interior: warm wallpaper, decorated tree with twinkling lights, curtains, stocking
  ctx.save();
  ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 14); ctx.clip();
  ctx.fillStyle = 'rgba(190, 96, 54, 0.28)';
  for (let sx = wx + 8; sx < wx + ww; sx += 22) ctx.fillRect(sx, wy, 6, wh);
  // floor
  ctx.fillStyle = 'rgba(120, 60, 30, 0.45)';
  ctx.fillRect(wx, wy + wh - 30, ww, 30);
  // tree
  const tx = wx + 116;
  const ty = wy + 34;
  const tiers = [[0, 26, 34], [26, 40, 44], [56, 54, 52], [92, 68, 58]];
  ctx.fillStyle = '#2f6b3e';
  for (const [dy, hw, hh] of tiers) {
    ctx.beginPath(); ctx.moveTo(tx, ty + dy); ctx.lineTo(tx - hw, ty + dy + hh); ctx.lineTo(tx + hw, ty + dy + hh); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#5a3420';
  ctx.fillRect(tx - 7, ty + 148, 14, 14);
  const lc = ['#ff5a5a', '#ffe070', '#6ad0ff', '#ff9af0'];
  const rr = mulberry32(31);
  for (let i = 0; i < 16; i++) {
    const u = rr();
    const yy = ty + 20 + u * 128;
    const half = 10 + u * 56;
    const xx = tx + (rr() - 0.5) * 2 * half * 0.85;
    const on = Math.sin(t * 6 + i * 1.7) > -0.3;
    ctx.fillStyle = lc[i % 4];
    ctx.globalAlpha = on ? 1 : 0.4;
    ctx.beginPath(); ctx.arc(xx, yy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawSparkle(ctx, tx, ty - 2, 11, '#fff2a0', 1);
  // presents under the tree
  ctx.fillStyle = '#c8303a'; ctx.fillRect(wx + 70, wy + wh - 40, 30, 24);
  ctx.fillStyle = '#3a7ac8'; ctx.fillRect(wx + 132, wy + wh - 34, 26, 18);
  ctx.fillStyle = '#ffd460'; ctx.fillRect(wx + 82, wy + wh - 40, 6, 24); ctx.fillRect(wx + 143, wy + wh - 34, 5, 18);
  // curtains
  ctx.fillStyle = '#8c1f2a';
  ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 34, wy); ctx.quadraticCurveTo(wx + 14, wy + 90, wx + 26, wy + wh); ctx.lineTo(wx, wy + wh); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(wx + ww, wy); ctx.lineTo(wx + ww - 34, wy); ctx.quadraticCurveTo(wx + ww - 14, wy + 90, wx + ww - 26, wy + wh); ctx.lineTo(wx + ww, wy + wh); ctx.closePath(); ctx.fill();
  ctx.restore();
  // warm glass sheen
  ctx.fillStyle = 'rgba(255, 240, 200, 0.12)';
  ctx.beginPath(); ctx.moveTo(wx + 10, wy + 10); ctx.lineTo(wx + 60, wy + 10); ctx.lineTo(wx + 10, wy + 80); ctx.closePath(); ctx.fill();
  // muntins
  ctx.fillStyle = '#3a2620';
  ctx.fillRect(wx + ww / 2 - 5, wy, 10, wh);
  ctx.fillRect(wx, wy + wh / 2 - 5, ww, 10);
  // snowy sill
  ctx.fillStyle = '#eef4fd';
  ctx.beginPath(); ctx.roundRect(wx - 26, wy + wh + 10, ww + 52, 16, 8); ctx.fill();
  // wreath with red bow
  const cx = wx + ww / 2;
  const cy = wy - 4;
  ctx.strokeStyle = '#1f5a3a';
  ctx.lineWidth = 16;
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#2f7a4e';
  ctx.lineWidth = 8;
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  const rnd = mulberry32(77);
  for (let i = 0; i < 8; i++) {
    const a = rnd() * Math.PI * 2;
    ctx.fillStyle = '#e8343c';
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#d8262f';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 28); ctx.lineTo(cx - 20, cy + 18); ctx.lineTo(cx - 20, cy + 40); ctx.closePath();
  ctx.moveTo(cx, cy + 28); ctx.lineTo(cx + 20, cy + 18); ctx.lineTo(cx + 20, cy + 40); ctx.closePath();
  ctx.fill();
}

// Chimney --------------------------------------------------------------------
let chimneyCache = null;
function buildChimneyBody() {
  // Brick body from the crown face bottom downwards (local origin = (ch.cx - 170, CHIM.faceBottom))
  const c = document.createElement('canvas');
  c.width = 340;
  c.height = 860;
  const g = c.getContext('2d');
  const ox = 170;
  const bw = ch.outerW;
  const bx0 = ox - bw / 2;
  g.fillStyle = '#2a1012';
  g.fillRect(bx0, 0, bw, 860);
  const rnd = mulberry32(2620);
  const bh = 30;
  const bwid = 60;
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid / 2);
    for (let x = bx0 - bwid + off; x < bx0 + bw; x += bwid) {
      const v = rnd();
      g.fillStyle = `rgb(${Math.round(150 + v * 40)},${Math.round(56 + v * 20)},${Math.round(44 + v * 14)})`;
      g.beginPath();
      g.roundRect(x + 2.5, row * bh + 2.5, bwid - 5, bh - 5, 4);
      g.fill();
      g.fillStyle = 'rgba(255, 190, 160, 0.16)';
      g.fillRect(x + 4, row * bh + 3, bwid - 8, 4);
      if (rnd() > 0.8) {
        g.fillStyle = 'rgba(40, 10, 10, 0.25)';
        g.fillRect(x + 8 + rnd() * 30, row * bh + 10, 6, 4);
      }
    }
  }
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = '#000';
  g.fillRect(bx0, 0, bw, 860);
  g.globalCompositeOperation = 'source-over';
  const sh = g.createLinearGradient(bx0, 0, bx0 + bw, 0);
  sh.addColorStop(0, 'rgba(10, 4, 14, 0.55)');
  sh.addColorStop(0.55, 'rgba(10, 4, 14, 0.12)');
  sh.addColorStop(1, 'rgba(160, 190, 255, 0.10)');
  g.fillStyle = sh;
  g.fillRect(bx0, 0, bw, 860);
  const soot = g.createLinearGradient(0, 0, 0, 110);
  soot.addColorStop(0, 'rgba(10, 4, 8, 0.6)');
  soot.addColorStop(1, 'rgba(20, 8, 8, 0)');
  g.fillStyle = soot;
  g.fillRect(bx0, 0, bw, 110);
  return c;
}

function drawChimneyBack(ctx, t, epilogue, pose) {
  const P = chimneyPaths();
  // Stone crown top surface (moonlit) + dark flue opening with warm hearth light inside
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#6c6e84');
  tg.addColorStop(1, '#a9adc4');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  ctx.fillStyle = '#120808';
  ctx.fill(P.opening);
  const flick = 0.9 + 0.1 * Math.sin(t * 11) + 0.05 * Math.sin(t * 27);
  const imp = impactK(pose, 0.5);
  const boost = imp >= 0 ? (1 - imp) * 0.8 : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 14, 4, CHIM.cx, CHIM.cy + 14, CHIM.ox * 1.1);
  og.addColorStop(0, `rgba(255, 196, 110, ${Math.min(1, (0.75 + boost) * flick)})`);
  og.addColorStop(1, 'rgba(160, 60, 20, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  radialGlow(ctx, CHIM.cx, CHIM.cy - 10, 220 + epilogue * 120, '255,170,80', (0.36 + epilogue * 0.35 + boost * 0.7) * flick, 'lighter');
  // Smoke wisps
  for (let i = 0; i < 4; i++) {
    const age = ((t * 0.35 + i * 0.25) % 1);
    const x = ch.cx - 20 + Math.sin(t * 0.9 + i * 2) * 26 + age * 60;
    const y = ch.topY - 30 - age * 360;
    const r = 26 + age * 70;
    const a = 0.16 * (1 - age) * smooth(age * 6);
    const sg = ctx.createRadialGradient(x, y, 0, x, y, r);
    sg.addColorStop(0, `rgba(200, 210, 235, ${a})`);
    sg.addColorStop(1, 'rgba(200, 210, 235, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  if (!chimneyCache) chimneyCache = buildChimneyBody();
  ctx.drawImage(chimneyCache, ch.cx - 170, CHIM.faceBottom);
  // Near half of the crown ring + crown front face
  ctx.fillStyle = '#8f93aa';
  ctx.fill(P.nearRing, 'evenodd');
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#7a7d94');
  fg.addColorStop(1, '#44465a');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);
  ctx.strokeStyle = 'rgba(16, 16, 28, 0.7)';
  ctx.lineWidth = 3;
  ctx.stroke(P.frontFace);
  ctx.stroke(P.topFace);
  // shadow under the crown onto the bricks
  const sg0 = ctx.createLinearGradient(0, CHIM.faceBottom, 0, CHIM.faceBottom + 22);
  sg0.addColorStop(0, 'rgba(8, 4, 10, 0.6)');
  sg0.addColorStop(1, 'rgba(8, 4, 10, 0)');
  ctx.fillStyle = sg0;
  ctx.fillRect(CHIM.bodyX0, CHIM.faceBottom, CHIM.bodyW, 22);

  // Plush snow lumps on both shoulders of the crown + drips over the front face
  const snow = new Path2D();
  const L0 = CHIM.cx - CHIM.rx - 8;
  const L1 = CHIM.cx - CHIM.ox - 4;
  const R0 = CHIM.cx + CHIM.ox + 4;
  const R1 = CHIM.cx + CHIM.rx + 8;
  const y0 = CHIM.cy;
  const mound = (a, b, peak) => {
    const m = (a + b) / 2;
    snow.moveTo(a, y0 + 10);
    snow.bezierCurveTo(a + 2, y0 - peak * 0.6, m - (b - a) * 0.3, y0 - peak, m, y0 - peak);
    snow.bezierCurveTo(m + (b - a) * 0.3, y0 - peak, b - 2, y0 - peak * 0.5, b, y0 + 6);
    // soft draped front edge with two shallow lobes
    snow.quadraticCurveTo(b + 2, y0 + 22, b - (b - a) * 0.25, y0 + 24);
    snow.quadraticCurveTo(m, y0 + 34, a + (b - a) * 0.28, y0 + 26);
    snow.quadraticCurveTo(a - 3, y0 + 26, a, y0 + 10);
    snow.closePath();
  };
  mound(L0, L1, 16);
  mound(R0, R1, 18);
  // thin snow along the near lip in front of the opening
  snow.moveTo(L1 - 4, y0 + 10);
  snow.quadraticCurveTo(CHIM.cx, y0 + 30, R0 + 4, y0 + 10);
  snow.quadraticCurveTo(CHIM.cx + 30, y0 + 36, CHIM.cx, y0 + 34);
  snow.quadraticCurveTo(CHIM.cx - 40, y0 + 34, L1 - 4, y0 + 10);
  snow.closePath();
  const sgr = ctx.createLinearGradient(0, y0 - 30, 0, y0 + 60);
  sgr.addColorStop(0, '#ffffff');
  sgr.addColorStop(1, '#bccde8');
  ctx.fillStyle = sgr;
  ctx.fill(snow);
  ctx.strokeStyle = 'rgba(110, 130, 170, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke(snow);

  // Snow banked against the chimney base
  const by = roofYAt(ch.cx) - 4;
  ctx.fillStyle = '#e8f0fb';
  ctx.beginPath();
  ctx.ellipse(ch.cx - ch.outerW * 0.5 - 6, by + 12, 40, 18, 0, 0, Math.PI * 2);
  ctx.ellipse(ch.cx + ch.outerW * 0.5 + 6, by + 6, 34, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Foreground bokeh snow (world space but large & soft = depth)
function drawSnow(ctx, t, layerMin, layerMax) {
  const rnd = mulberry32(2630);
  for (let i = 0; i < 90; i++) {
    const layer = Math.floor(rnd() * 3);
    const bx = rnd() * W;
    const by = rnd() * H;
    const sp = 40 + layer * 50 + rnd() * 30;
    if (layer < layerMin || layer > layerMax) continue;
    const x = ((bx + Math.sin(t * 0.8 + i) * (18 + layer * 16)) % W + W) % W;
    const y = ((by + t * sp) % H + H) % H;
    const r = 2 + layer * 2.6 + rnd() * 1.6;
    const a = 0.35 + layer * 0.2;
    if (layer === 2) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.5, `rgba(240,246,255,${a * 0.5})`);
      g.addColorStop(1, 'rgba(240,246,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `rgba(245,250,255,${a})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawSky(ctx, t) {
  // Aurora ribbons
  for (let k = 0; k < 2; k++) {
    const ag = ctx.createLinearGradient(100, 500, 1000, 760);
    ag.addColorStop(0, 'rgba(72, 214, 184, 0)');
    ag.addColorStop(0.4, `rgba(84, 226, 196, ${0.16 - k * 0.05})`);
    ag.addColorStop(0.75, `rgba(140, 150, 250, ${0.14 - k * 0.04})`);
    ag.addColorStop(1, 'rgba(140, 150, 250, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    const yo = 520 + k * 120;
    ctx.moveTo(0, yo);
    ctx.bezierCurveTo(320, yo - 160 + Math.sin(t * 0.9 + k) * 26, 720, yo + 110 + Math.cos(t * 0.8 + k) * 26, W, yo - 90);
    ctx.lineTo(W, yo + 60);
    ctx.bezierCurveTo(720, yo + 210, 320, yo - 20, 0, yo + 150);
    ctx.closePath();
    ctx.fill();
  }
  // Stars
  const rnd = mulberry32(2026);
  for (let i = 0; i < 110; i++) {
    const sx = rnd() * W;
    const sy = 280 + rnd() * 720;
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * (2 + rnd() * 3) + i));
    const r = 1.1 + rnd() * 2.2;
    ctx.fillStyle = `rgba(255, 250, 232, ${tw})`;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    if (r > 2.9) drawSparkle(ctx, sx, sy, r * 3.2, 'rgba(255,250,232,0.6)', tw * 0.7);
  }
  // Moon with halo and soft maria
  const mx = 806;
  const my = 470;
  radialGlow(ctx, mx, my, 300, '210,226,255', 0.38, 'lighter');
  radialGlow(ctx, mx, my, 130, '255,246,220', 0.55, 'lighter');
  const mg = ctx.createRadialGradient(mx - 20, my - 22, 10, mx, my, 70);
  mg.addColorStop(0, '#fffdf2');
  mg.addColorStop(1, '#f1e6c8');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(mx, my, 68, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200, 186, 150, 0.35)';
  ctx.beginPath(); ctx.arc(mx - 20, my + 10, 16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 18, my - 18, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 24, my + 24, 8, 0, Math.PI * 2); ctx.fill();
}

function drawImpact(ctx, pose) {
  impactBeam(ctx, pose, '255,206,110', { width: 190, height: 560, alpha: 0.55 });
  shockRing(ctx, pose, 'rgba(255, 240, 200, 0.9)', { rx: 280, ry: 60, width: 8 });
  shockRing(ctx, pose, 'rgba(255, 255, 255, 0.7)', { rx: 200, ry: 46, width: 5, delay: 0.08 });
  puff(ctx, pose, '235,242,255', { alpha: 0.7 });
  burst(ctx, pose, 2027, 26, (c, x, y, s, a, i) => {
    drawSparkle(c, x, y, s, i % 3 === 0 ? '#ffffff' : '#ffd970', a);
  }, { speed: [220, 520], spread: 0.95, gravity: 600, size: [10, 22] });
  burst(ctx, pose, 2028, 18, (c, x, y, s, a) => {
    c.fillStyle = `rgba(255,255,255,${a * 0.9})`;
    c.beginPath(); c.arc(x, y, s * 0.35, 0, Math.PI * 2); c.fill();
  }, { speed: [140, 340], spread: 1.3, gravity: 420, size: [8, 14] });
}

function drawForegroundBough(ctx, t, beatIndex) {
  // Soft out-of-focus pine bough with warm bulbs in the lower-left corner (depth framing)
  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.strokeStyle = '#0f2a1e';
  ctx.lineCap = 'round';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(60, 1860); ctx.quadraticCurveTo(220, 1700, 420, 1780);
  ctx.stroke();
  const rnd = mulberry32(2640);
  for (let i = 0; i < 46; i++) {
    const u = i / 46;
    const x = lerp(60, 420, u) + (rnd() - 0.5) * 30;
    const y = 1860 - Math.sin(u * Math.PI) * 120 + (u * 80) + (rnd() - 0.5) * 20;
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
    const len = 50 + rnd() * 40;
    ctx.strokeStyle = rnd() > 0.5 ? '#16402c' : '#1d4f36';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
  }
  ctx.filter = 'none';
  ctx.restore();
  const bulbs = [[140, 1760, '#ff6a5a'], [250, 1730, '#ffd25a'], [350, 1770, '#5ab4ff']];
  bulbs.forEach(([x, y, c], i) => {
    const on = (i + beatIndex) % 3 !== 1;
    radialGlow(ctx, x, y, 60, hexRgb(c), on ? 0.6 : 0.25, 'lighter');
    ctx.fillStyle = c;
    ctx.globalAlpha = on ? 0.95 : 0.5;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  });
}

export const MODERN = {
  draw(ctx, pose, state) {
    const { t, epilogue, beatIndex } = state;
    if (!bgCache) bgCache = buildStatic();
    ctx.drawImage(bgCache, 0, 0);

    drawSky(ctx, t);
    // repaint town over sky-glow so houses sit in front of aurora/moon halo
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 960, W, 400); ctx.clip();
    ctx.drawImage(bgCache, 0, 960, W, 400, 0, 960, W, 400);
    ctx.restore();
    // restore roof region (bgCache already contains shingles below the roofline)
    drawStringLights(ctx, t, beatIndex, epilogue);
    drawSnow(ctx, t, 0, 0);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, STAGE.roofLeftY); ctx.lineTo(W, STAGE.roofRightY); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    ctx.clip();
    ctx.drawImage(bgCache, 0, 0);
    ctx.restore();

    drawDormer(ctx, epilogue, t);
    drawSnowBlanket(ctx);
    drawChimneyBack(ctx, t, epilogue, pose);

    // Sack with contact shadow
    const sy = roofYAt(STAGE.sack.x) + 12;
    contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 104, 18, '20,30,70', 0.45);
    paintSack(ctx, buildSack(STAGE.sack.x, sy, 1.0), SACK_MAT);
    // holly sprig on the sack tie
    ctx.fillStyle = '#1f6a40';
    ctx.beginPath(); ctx.ellipse(STAGE.sack.x + 22, sy - 152, 14, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(STAGE.sack.x + 34, sy - 142, 14, 6, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8343c';
    ctx.beginPath(); ctx.arc(STAGE.sack.x + 26, sy - 146, 4.5, 0, Math.PI * 2); ctx.arc(STAGE.sack.x + 32, sy - 152, 4.5, 0, Math.PI * 2); ctx.fill();

    santaGroundShadows(ctx, pose, roofYAt, '20,30,70', 0.42);

    const S = paintSanta(ctx, pose, SANTA_MAT, { held: () => paintGift(ctx, pose.gift, GIFT_MAT) });
    // Moonlight rim (cool) + chimney warm bounce
    rimLight(ctx, S.silhouette, LIGHT, 7, 'rgba(206, 224, 255, 1)', 0.55, 'screen');
    const imp = impactK(pose, 0.5);
    const warm = 0.35 + epilogue * 0.3 + (imp >= 0 ? (1 - imp) * 0.55 : 0);
    lightWash(ctx, S.silhouette, ch.cx - 10, ch.topY - 20, 330, '255,170,90', warm, 'soft-light');

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawSnow(ctx, t, 1, 2);
    drawForegroundBough(ctx, t, beatIndex);
  },

  overlay(ctx, pose, state) {
    const tex = getTextures();
    // Vignette + gentle cool/warm grade
    const v = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.25, W / 2, H * 0.52, H * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(2, 4, 16, 0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.35;
    ctx.drawImage(tex.filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
};

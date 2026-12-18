// ERA 3: AD 1350 — Gothic stained glass: glowing glass panes, thick lead cames, grisaille painting, light shafts

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32, fbm } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintPath, shiftPath } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, contactShadow, radialGlow, lightWash, rimLight, impactBeam, shockRing, burst, impactK, impactFlash } from '../fx.js';
import { makeCanvas, lazy, pixelTile, seamless, grainTile, drift, cleanSilhouette, multiplyAtop, silMask, maskTexture, maskWash, maskRim, maskedPass, polyPath, CH, PI, TAU } from './part1_common.js';

const LIGHT = { x: -0.45, y: -0.89 };   // toward the rose window (up, slightly left)
const LEAD = '#120e16';
const RUBY = '#c8142a';
const COBALT = '#1e3cc0';
const EMER = '#169a58';
const GOLDG = '#f0b020';
const PURP = '#6a2aa0';
const PALE = '#e6e2d2';
const ROSE = { x: 540, y: 660, r: 172 };

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, k) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(A[1] + (B[1] - A[1]) * k)},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
}

// Light-through-glass gradient: bright core, saturated mid, deep edge
function glassGrad(g, cx, cy, r, base, core = 0.6, edge = 0.55) {
  const gr = g.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
  gr.addColorStop(0, mix(base, '#ffffff', core));
  gr.addColorStop(0.5, base);
  gr.addColorStop(1, mix(base, '#000000', edge));
  return gr;
}

// streaky antique-glass texture (seamless)
const glassTex = lazy(() => {
  const n = seamless((x, y) => fbm(x * 0.02, y * 0.12, 3101, 3), 256, 256);
  const m = seamless((x, y) => fbm(x * 0.15, y * 0.15, 3111, 2), 256, 256);
  return pixelTile(256, 256, (x, y) => {
    const v = clamp(0.8 + (n(x, y) - 0.5) * 0.5 + (m(x, y) - 0.5) * 0.25);
    const k = Math.round(255 * v);
    return [k, k, Math.min(255, k + 6), 255];
  });
});
const stoneGrain = lazy(() => grainTile(3121, 256, 60));

let PAT = null;
function pats(ctx) {
  if (!PAT) PAT = { glass: ctx.createPattern(glassTex(), 'repeat'), stone: ctx.createPattern(stoneGrain(), 'repeat') };
  return PAT;
}

function leadStroke(g, path, w = 6) {
  g.strokeStyle = LEAD;
  g.lineWidth = w;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke(path);
  g.strokeStyle = 'rgba(160, 160, 190, 0.22)';
  g.lineWidth = Math.max(1, w * 0.18);
  g.stroke(shiftPath(path, -0.8, -1.2));
}

function glassCell(g, path, base, cx, cy, r, lead = 5, core = 0.6) {
  g.fillStyle = glassGrad(g, cx, cy, r, base, core);
  g.fill(path);
  leadStroke(g, path, lead);
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------
function ringCell(cx, cy, r0, r1, a0, a1) {
  const p = new Path2D();
  p.arc(cx, cy, r1, a0, a1);
  p.arc(cx, cy, r0, a1, a0, true);
  p.closePath();
  return p;
}

function roseWindow(g) {
  const { x, y, r } = ROSE;
  // halo of light around the window
  const hg = g.createRadialGradient(x, y, r * 0.8, x, y, r * 2.4);
  hg.addColorStop(0, 'rgba(120, 140, 255, 0.35)');
  hg.addColorStop(1, 'rgba(120, 140, 255, 0)');
  g.fillStyle = hg;
  g.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5);
  const N = 12;
  const outer = [RUBY, COBALT];
  const mid = [EMER, PURP, GOLDG];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU - PI / 2;
    const a1 = ((i + 1) / N) * TAU - PI / 2;
    const am = (a0 + a1) / 2;
    // outer petal zone
    const p = ringCell(x, y, r * 0.62, r, a0, a1);
    glassCell(g, p, outer[i % 2], x + Math.cos(am) * r * 0.82, y + Math.sin(am) * r * 0.82, r * 0.3, 5);
    // roundel in the petal
    const rp = new Path2D();
    rp.arc(x + Math.cos(am) * r * 0.82, y + Math.sin(am) * r * 0.82, r * 0.1, 0, TAU);
    glassCell(g, rp, i % 2 ? GOLDG : PALE, x + Math.cos(am) * r * 0.82, y + Math.sin(am) * r * 0.82, r * 0.1, 4);
    // middle zone
    const q = ringCell(x, y, r * 0.3, r * 0.62, a0, a1);
    glassCell(g, q, mid[i % 3], x + Math.cos(am) * r * 0.46, y + Math.sin(am) * r * 0.46, r * 0.2, 5);
  }
  // center quatrefoil with star
  const cq = new Path2D();
  for (let k = 0; k < 4; k++) { const a = (k * PI) / 2; cq.moveTo(x + Math.cos(a) * r * 0.15 + r * 0.14, y + Math.sin(a) * r * 0.15); cq.arc(x + Math.cos(a) * r * 0.15, y + Math.sin(a) * r * 0.15, r * 0.14, 0, TAU); }
  g.fillStyle = glassGrad(g, x, y, r * 0.3, COBALT, 0.4);
  g.beginPath(); g.arc(x, y, r * 0.3, 0, TAU); g.fill();
  g.fillStyle = glassGrad(g, x, y, r * 0.28, GOLDG, 0.7);
  g.fill(cq);
  leadStroke(g, cq, 4);
  const st = new Path2D();
  for (let k = 0; k < 16; k++) { const a = -PI / 2 + (k * PI) / 8; const rr = k % 2 ? r * 0.05 : r * 0.13; k ? st.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : st.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  st.closePath();
  g.fillStyle = '#fffbe6'; g.fill(st); leadStroke(g, st, 2.5);
  // stone tracery: spokes + rings
  g.strokeStyle = '#4a4c62';
  g.lineWidth = 9;
  g.lineCap = 'butt';
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU - PI / 2;
    g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke();
  }
  g.lineWidth = 8;
  for (const k of [0.3, 0.62]) { g.beginPath(); g.arc(x, y, r * k, 0, TAU); g.stroke(); }
  // outer moulding ring
  const og = g.createLinearGradient(x - r, y - r, x + r, y + r);
  og.addColorStop(0, '#8a8ca8');
  og.addColorStop(1, '#2a2c40');
  g.strokeStyle = og;
  g.lineWidth = 22;
  g.beginPath(); g.arc(x, y, r + 11, 0, TAU); g.stroke();
  g.strokeStyle = LEAD; g.lineWidth = 2;
  g.beginPath(); g.arc(x, y, r + 22, 0, TAU); g.stroke();
  // crockets on the outer ring
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    g.fillStyle = '#5a5c76';
    g.beginPath(); g.arc(x + Math.cos(a) * (r + 24), y + Math.sin(a) * (r + 24), 6, 0, TAU); g.fill();
  }
}

function lancetPath(x0, x1, apex, bottom) {
  const w = x1 - x0;
  const spring = apex + w * 0.9;
  const p = new Path2D();
  p.moveTo(x0, bottom);
  p.lineTo(x0, spring);
  p.quadraticCurveTo(x0, apex + w * 0.18, (x0 + x1) / 2, apex);
  p.quadraticCurveTo(x1, apex + w * 0.18, x1, spring);
  p.lineTo(x1, bottom);
  p.closePath();
  return p;
}

function motif(g, type, x, y, r) {
  if (type === 'star') {
    const p = new Path2D();
    for (let k = 0; k < 10; k++) { const a = -PI / 2 + (k * PI) / 5; const rr = k % 2 ? r * 0.4 : r; k ? p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    p.closePath();
    glassCell(g, p, GOLDG, x, y, r, 3, 0.75);
  } else if (type === 'tree') {
    const p = new Path2D();
    p.moveTo(x, y - r); p.lineTo(x + r * 0.55, y - r * 0.2); p.lineTo(x + r * 0.3, y - r * 0.2); p.lineTo(x + r * 0.75, y + r * 0.55);
    p.lineTo(x - r * 0.75, y + r * 0.55); p.lineTo(x - r * 0.3, y - r * 0.2); p.lineTo(x - r * 0.55, y - r * 0.2); p.closePath();
    glassCell(g, p, EMER, x, y, r, 3, 0.55);
    const tr = new Path2D(); tr.rect(x - r * 0.12, y + r * 0.55, r * 0.24, r * 0.3);
    glassCell(g, tr, '#8a4a20', x, y + r * 0.7, r * 0.3, 3);
  } else if (type === 'bell') {
    const p = new Path2D();
    p.moveTo(x - r * 0.7, y + r * 0.5); p.quadraticCurveTo(x - r * 0.5, y + r * 0.3, x - r * 0.45, y - r * 0.2);
    p.quadraticCurveTo(x, y - r * 1.1, x + r * 0.45, y - r * 0.2); p.quadraticCurveTo(x + r * 0.5, y + r * 0.3, x + r * 0.7, y + r * 0.5); p.closePath();
    glassCell(g, p, GOLDG, x, y, r, 3, 0.7);
    const cl = new Path2D(); cl.arc(x, y + r * 0.62, r * 0.14, 0, TAU);
    glassCell(g, cl, GOLDG, x, y + r * 0.6, r * 0.2, 2.5);
  }
}

function lancet(g, x0, x1, apex, bottom, seed, motifs) {
  const p = lancetPath(x0, x1, apex, bottom);
  const cx = (x0 + x1) / 2;
  g.save();
  g.clip(p);
  // small diamond quarries in alternating blue / ruby borders
  const rnd = mulberry32(seed);
  const cw = 26;
  const chh = 34;
  for (let y = apex - 10; y < bottom; y += chh) {
    for (let x = x0 - 10; x < x1 + 10; x += cw) {
      const border = x < x0 + 20 || x > x1 - 30;
      const base = border ? (Math.floor(y / chh) % 2 ? RUBY : GOLDG) : (rnd() > 0.85 ? PURP : COBALT);
      const cell = new Path2D();
      cell.moveTo(x + cw / 2, y); cell.lineTo(x + cw, y + chh / 2); cell.lineTo(x + cw / 2, y + chh); cell.lineTo(x, y + chh / 2); cell.closePath();
      g.fillStyle = glassGrad(g, x + cw / 2, y + chh / 2, chh * 0.7, base, 0.45);
      g.fill(cell);
      g.strokeStyle = LEAD; g.lineWidth = 2.5; g.stroke(cell);
    }
  }
  // medallions
  const n = motifs.length;
  for (let i = 0; i < n; i++) {
    const my = apex + 110 + i * ((bottom - apex - 160) / Math.max(1, n - 1));
    const mr = (x1 - x0) * 0.36;
    const md = new Path2D(); md.arc(cx, my, mr, 0, TAU);
    glassCell(g, md, i % 2 ? RUBY : COBALT, cx, my, mr, 6, 0.5);
    const inner = new Path2D(); inner.arc(cx, my, mr * 0.8, 0, TAU);
    leadStroke(g, inner, 3);
    motif(g, motifs[i], cx, my, mr * 0.58);
  }
  g.restore();
  // stone frame + mullion moulding
  const fg = g.createLinearGradient(x0, 0, x1, 0);
  fg.addColorStop(0, '#8a8ca8');
  fg.addColorStop(1, '#30324a');
  g.strokeStyle = fg;
  g.lineWidth = 18;
  g.stroke(p);
  g.strokeStyle = LEAD; g.lineWidth = 2;
  g.stroke(lancetPath(x0 - 10, x1 + 10, apex - 12, bottom));
}

// ---------------------------------------------------------------------------
// Static background
// ---------------------------------------------------------------------------
const bg = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  // dark stone wall with ashlar blocks
  const wg = g.createLinearGradient(0, 0, 0, 1300);
  wg.addColorStop(0, '#0a0c1e');
  wg.addColorStop(0.6, '#161a36');
  wg.addColorStop(1, '#22264a');
  g.fillStyle = wg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  g.lineWidth = 3;
  for (let y = 0, r = 0; y < 1300; y += 56, r++) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    for (let x = (r % 2) * 60; x < W; x += 120) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 56); g.stroke(); }
  }
  g.strokeStyle = 'rgba(140, 150, 210, 0.08)';
  g.lineWidth = 2;
  for (let y = 2; y < 1300; y += 56) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = g.createPattern(stoneGrain(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';

  // lancet windows (left / right) + rose window (center)
  lancet(g, 168, 318, 610, 1210, 3131, ['star', 'tree', 'bell']);
  lancet(g, 780, 930, 560, 1160, 3137, ['bell', 'star', 'tree']);
  // small trefoil oculi high on the sides
  for (const [x, y] of [[243, 470], [855, 430]]) {
    const tf = new Path2D();
    for (let k = 0; k < 3; k++) { const a = -PI / 2 + (k * TAU) / 3; tf.moveTo(x + Math.cos(a) * 20 + 18, y + Math.sin(a) * 20); tf.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 18, 0, TAU); }
    glassCell(g, tf, RUBY, x, y, 40, 4, 0.5);
    g.strokeStyle = '#5a5c76'; g.lineWidth = 8; g.beginPath(); g.arc(x, y, 46, 0, TAU); g.stroke();
  }
  roseWindow(g);
  // glass texture over the windows (multiply keeps dark stone dark)
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.55;
  g.fillStyle = g.createPattern(glassTex(), 'repeat');
  g.fillRect(0, 0, W, 1300);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';

  // mid layer: blind arcade of pointed arches + colonnettes (stone, rim-lit)
  const AY = 1060;
  g.fillStyle = '#1e2242';
  g.fillRect(0, AY - 30, W, 300);
  for (let x = -20; x < W + 60; x += 96) {
    const p = lancetPath(x + 12, x + 84, AY + 10, 1320);
    g.fillStyle = '#0e1028';
    g.fill(p);
    g.strokeStyle = '#4a4e72'; g.lineWidth = 6; g.stroke(p);
    g.fillStyle = '#3a3e60';
    g.fillRect(x - 4, AY - 20, 14, 320);
    g.fillStyle = 'rgba(160, 170, 240, 0.25)';
    g.fillRect(x - 4, AY - 20, 4, 320);
  }
  g.fillStyle = '#3a3e60';
  g.fillRect(0, AY - 34, W, 16);
  g.fillStyle = 'rgba(170, 180, 255, 0.2)';
  g.fillRect(0, AY - 34, W, 4);
  // cool haze at the base (depth)
  const hz = g.createLinearGradient(0, 1000, 0, 1300);
  hz.addColorStop(0, 'rgba(80, 100, 200, 0)');
  hz.addColorStop(1, 'rgba(80, 100, 200, 0.28)');
  g.fillStyle = hz;
  g.fillRect(0, 1000, W, 300);

  // roof: fish-scale slate
  const slope = (STAGE.roofRightY - STAGE.roofLeftY) / W;
  g.save();
  const roof = new Path2D();
  roof.moveTo(-20, roofYAt(-20) - 2); roof.lineTo(W + 20, roofYAt(W + 20) - 2); roof.lineTo(W + 20, H + 40); roof.lineTo(-20, H + 40); roof.closePath();
  g.clip(roof);
  g.fillStyle = '#141830';
  g.fillRect(-20, 1100, W + 40, 900);
  const rs = mulberry32(3141);
  for (let row = 25; row >= 0; row--) {
    const off = (row % 2) * 22;
    for (let x = -40 + off; x < W + 40; x += 44) {
      const y = roofYAt(x) + 28 + row * 26;
      const v = rs();
      const sc = new Path2D();
      sc.moveTo(x - 22, y - 26); sc.lineTo(x + 22, y - 26); sc.lineTo(x + 22, y - 6); sc.arc(x, y - 6, 22, 0, PI); sc.closePath();
      const sg = g.createLinearGradient(x, y - 26, x, y + 16);
      const base = v > 0.66 ? '#3a4068' : v > 0.33 ? '#30365a' : '#2a2f50';
      sg.addColorStop(0, base);
      sg.addColorStop(1, '#151a32');
      g.fillStyle = sg;
      g.fill(sc);
      g.strokeStyle = 'rgba(6, 6, 14, 0.8)'; g.lineWidth = 2.5; g.stroke(sc);
    }
  }
  const ao = g.createLinearGradient(0, 1250, 0, 1500);
  ao.addColorStop(0, 'rgba(4, 4, 12, 0.5)');
  ao.addColorStop(1, 'rgba(4, 4, 12, 0)');
  g.fillStyle = ao;
  g.fillRect(0, 1220, W, 300);
  g.restore();
  // stone cresting along the ridge
  g.save();
  g.translate(0, roofYAt(0) - 2);
  g.transform(1, slope, 0, 1, 0, 0);
  const cg = g.createLinearGradient(0, -6, 0, 26);
  cg.addColorStop(0, '#9a9cb8');
  cg.addColorStop(1, '#3a3c56');
  g.fillStyle = cg;
  g.fillRect(-40, -4, W + 80, 28);
  g.strokeStyle = LEAD; g.lineWidth = 2.5; g.strokeRect(-40, -4, W + 80, 28);
  // little quatrefoil openwork
  for (let x = -20; x < W + 40; x += 36) {
    g.fillStyle = '#1a1c30';
    for (let k = 0; k < 4; k++) { const a = (k * PI) / 2; g.beginPath(); g.arc(x + Math.cos(a) * 4.5, 10 + Math.sin(a) * 4.5, 4, 0, TAU); g.fill(); }
  }
  g.restore();
  return c;
});

// ---------------------------------------------------------------------------
// Light shafts, pools, motes
// ---------------------------------------------------------------------------
const SHAFTS = [
  { x0: ROSE.x - 60, x1: ROSE.x + 40, y0: ROSE.y, bx: 300, bw: 220, rgb: '255,90,110', ph: 0 },
  { x0: ROSE.x - 30, x1: ROSE.x + 70, y0: ROSE.y + 40, bx: 520, bw: 260, rgb: '110,140,255', ph: 1.7 },
  { x0: 820, x1: 900, y0: 760, bx: 930, bw: 200, rgb: '255,210,110', ph: 3.1 },
  { x0: 200, x1: 290, y0: 820, bx: 150, bw: 180, rgb: '120,230,170', ph: 4.2 },
];

function drawShafts(ctx, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(10px)';
  for (const s of SHAFTS) {
    const a = 0.13 + 0.04 * Math.sin(t * 0.9 + s.ph);
    const by = roofYAt(s.bx) + 20;
    const g = ctx.createLinearGradient(0, s.y0, 0, by);
    g.addColorStop(0, `rgba(${s.rgb},${a * 1.4})`);
    g.addColorStop(1, `rgba(${s.rgb},${a * 0.5})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0); ctx.lineTo(s.x1, s.y0);
    ctx.lineTo(s.bx + s.bw / 2, by); ctx.lineTo(s.bx - s.bw / 2, by);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPools(ctx, t) {
  for (const s of SHAFTS) {
    const by = roofYAt(s.bx) + 34;
    const a = 0.32 + 0.06 * Math.sin(t * 0.9 + s.ph);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(s.bx, by);
    ctx.scale(1, 0.22);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.bw * 0.6);
    g.addColorStop(0, `rgba(${s.rgb},${a})`);
    g.addColorStop(1, `rgba(${s.rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, s.bw * 0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawMotes(ctx, t, layer) {
  drift(ctx, t, { seed: 3151 + layer, count: layer ? 12 : 40, x0: 120, x1: 980, y0: 560, y1: 1500, vy: 14 + layer * 16, vx: 6, sway: 22, size: layer ? [3, 6] : [1.2, 2.6] }, (c, x, y, s, i) => {
    const tw = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 1.7);
    // brighter inside a shaft
    let inShaft = 0.25;
    for (const sh of SHAFTS) {
      const by = roofYAt(sh.bx);
      const k = (y - sh.y0) / (by - sh.y0);
      if (k < 0 || k > 1) continue;
      const cx = lerp((sh.x0 + sh.x1) / 2, sh.bx, k);
      const hw = lerp((sh.x1 - sh.x0) / 2, sh.bw / 2, k);
      if (Math.abs(x - cx) < hw) inShaft = 1;
    }
    const a = tw * inShaft * (layer ? 0.7 : 0.85);
    if (layer) radialGlow(c, x, y, s * 3, '255,240,210', a * 0.4, 'lighter');
    c.fillStyle = `rgba(255, 246, 225, ${a})`;
    c.beginPath(); c.arc(x, y, s * (layer ? 0.6 : 1), 0, TAU); c.fill();
  });
}

// ---------------------------------------------------------------------------
// Chimney: gothic turret with a glowing lancet window
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 820);
  const g = c.getContext('2d');
  const ox = 170;
  const x0 = ox - CHIM.bodyW / 2;
  const x1 = x0 + CHIM.bodyW;
  const sg = g.createLinearGradient(x0, 0, x1, 0);
  sg.addColorStop(0, '#5a5e82');
  sg.addColorStop(0.5, '#3e4264');
  sg.addColorStop(1, '#22253e');
  g.fillStyle = sg;
  g.fillRect(x0, 0, CHIM.bodyW, 820);
  // ashlar
  g.strokeStyle = 'rgba(8, 8, 18, 0.7)'; g.lineWidth = 2.5;
  for (let y = 0, r = 0; y < 820; y += 40, r++) {
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    for (let x = x0 + (r % 2) * 40; x < x1; x += 80) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 40); g.stroke(); }
  }
  // buttress edges
  for (const [bx, col] of [[x0, 'rgba(180, 190, 255, 0.18)'], [x1 - 22, 'rgba(0, 0, 10, 0.35)']]) { g.fillStyle = col; g.fillRect(bx, 0, 22, 820); }
  // lancet window with glass
  const lx0 = ox - 52;
  const lx1 = ox + 52;
  const p = lancetPath(lx0, lx1, 50, 330);
  g.save(); g.clip(p);
  const cells = [RUBY, COBALT, GOLDG, COBALT, EMER, RUBY];
  let k = 0;
  for (let y = 40; y < 340; y += 46) {
    for (let x = lx0; x < lx1; x += 52, k++) {
      const cp = new Path2D(); cp.rect(x, y, 52, 46);
      g.fillStyle = glassGrad(g, x + 26, y + 23, 40, cells[k % cells.length], 0.55);
      g.fill(cp);
    }
  }
  motif(g, 'star', ox, 110, 26);
  g.restore();
  g.strokeStyle = LEAD; g.lineWidth = 4;
  g.beginPath(); g.moveTo(ox, 60); g.lineTo(ox, 330); for (let y = 132; y < 330; y += 46) { g.moveTo(lx0, y); g.lineTo(lx1, y); } g.stroke();
  g.strokeStyle = '#7a7e9e'; g.lineWidth = 12; g.stroke(p);
  g.strokeStyle = LEAD; g.lineWidth = 2; g.stroke(lancetPath(lx0 - 7, lx1 + 7, 42, 330));
  // sill
  g.fillStyle = '#6a6e90'; g.fillRect(lx0 - 16, 330, lx1 - lx0 + 32, 14);
  // blind tracery panel lower
  g.strokeStyle = 'rgba(10, 10, 24, 0.7)'; g.lineWidth = 4;
  g.stroke(lancetPath(ox - 70, ox - 6, 420, 640));
  g.stroke(lancetPath(ox + 6, ox + 70, 420, 640));
  g.globalCompositeOperation = 'source-atop';
  const dn = g.createLinearGradient(0, 300, 0, 820);
  dn.addColorStop(0, 'rgba(6, 6, 16, 0)');
  dn.addColorStop(1, 'rgba(6, 6, 16, 0.55)');
  g.fillStyle = dn; g.fillRect(0, 300, 340, 520);
  g.globalCompositeOperation = 'source-over';
  multiplyAtop(g, g.createPattern(stoneGrain(), 'repeat'));
  return c;
});

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#9a9ec0');
  tg.addColorStop(1, '#4a4e70');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  ctx.fillStyle = '#0a0812';
  ctx.fill(P.opening);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? 1 - imp : 0;
  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 10, 4, CHIM.cx, CHIM.cy + 10, CHIM.ox * 1.2);
  og.addColorStop(0, `rgba(255, 220, 140, ${Math.min(1, 0.85 + boost * 0.2)})`);
  og.addColorStop(1, 'rgba(180, 80, 160, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  ctx.strokeStyle = LEAD; ctx.lineWidth = 3;
  ctx.stroke(P.opening);
  ctx.stroke(P.topFace);
  radialGlow(ctx, CHIM.cx, CHIM.cy - 6, 230, '255,210,130', 0.3 + boost * 0.65, 'lighter');
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 1);
  ctx.fillStyle = '#7a7ea0';
  ctx.fill(P.nearRing, 'evenodd');
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#8a8eb0');
  fg.addColorStop(1, '#3a3e5e');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);
  // carved trefoil arcade frieze on the crown
  ctx.save();
  ctx.clip(P.frontFace);
  for (let x = CHIM.cx - CHIM.rx + 14; x < CHIM.cx + CHIM.rx; x += 28) {
    const ap = lancetPath(x - 9, x + 9, CHIM.cy + 18, CHIM.faceBottom - 8);
    ctx.fillStyle = '#1a1c30';
    ctx.fill(ap);
    ctx.strokeStyle = 'rgba(190, 200, 255, 0.35)'; ctx.lineWidth = 1.5; ctx.stroke(shiftPath(ap, 1, 0));
  }
  ctx.restore();
  ctx.strokeStyle = LEAD; ctx.lineWidth = 3;
  ctx.stroke(P.frontFace);
  ctx.beginPath(); ctx.moveTo(CHIM.bodyX0, CHIM.faceBottom); ctx.lineTo(CHIM.bodyX0, H + 50); ctx.moveTo(CHIM.bodyX0 + CHIM.bodyW, CHIM.faceBottom); ctx.lineTo(CHIM.bodyX0 + CHIM.bodyW, H + 50); ctx.stroke();
  // corner pinnacles with crockets
  for (const s of [-1, 1]) {
    const x = CHIM.cx + s * (CHIM.rx - 8);
    const pp = new Path2D();
    pp.moveTo(x - 11, CHIM.cy + 12); pp.lineTo(x - 11, CHIM.cy - 20); pp.lineTo(x, CHIM.cy - 74); pp.lineTo(x + 11, CHIM.cy - 20); pp.lineTo(x + 11, CHIM.cy + 12); pp.closePath();
    const pg = ctx.createLinearGradient(x - 11, 0, x + 11, 0);
    pg.addColorStop(0, '#a8acce'); pg.addColorStop(1, '#3a3e5e');
    ctx.fillStyle = pg; ctx.fill(pp);
    ctx.strokeStyle = LEAD; ctx.lineWidth = 2.5; ctx.stroke(pp);
    ctx.fillStyle = '#8a8eb0';
    for (let k = 0; k < 3; k++) { const yy = CHIM.cy - 30 - k * 14; const ww = 9 - k * 2.4; ctx.beginPath(); ctx.arc(x - ww - 2, yy, 3, 0, TAU); ctx.arc(x + ww + 2, yy, 3, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.arc(x, CHIM.cy - 78, 5, 0, TAU); ctx.fill();
  }
  const sg0 = ctx.createLinearGradient(0, CHIM.faceBottom, 0, CHIM.faceBottom + 22);
  sg0.addColorStop(0, 'rgba(4, 4, 12, 0.6)');
  sg0.addColorStop(1, 'rgba(4, 4, 12, 0)');
  ctx.fillStyle = sg0;
  ctx.fillRect(CHIM.bodyX0, CHIM.faceBottom, CHIM.bodyW, 22);
  // glow of the turret window spilling out
  radialGlow(ctx, CH.cx, CHIM.faceBottom + 190, 170, '200,150,255', 0.16, 'lighter');
}

// ---------------------------------------------------------------------------
// Glass materials for Santa / gift / sack
// ---------------------------------------------------------------------------
const GLASS = {
  coat: RUBY, sleeve: RUBY, sleeveBack: '#8a0c1e', hat: RUBY, pants: '#a8102a', pantsBack: '#700a1a',
  fur: PALE, furBack: '#b8b4c8', beard: '#f2efe2', skin: '#f4c8a4', nose: '#e8604c',
  boot: '#4a3aa8', bootTop: PALE, sole: '#1a1240', mitten: EMER, mittenBack: '#0e6a3c',
  belt: '#3a2470', buckle: GOLDG,
};
const NO_LEAD = new Set(['cheek', 'mouth', 'buckleHole']);
const SEAMS = {
  torso: [[0.4, 0.2], [-0.9, -0.1], [1.6, 0.35]],
  hat: [[1.2, 0], [0.2, 0.3]],
  legFront: [[0.3, 0]], legBack: [[0.3, 0]],
  armFront: [[1.4, 0]], armBack: [[1.4, 0]],
  beard: [[1.5, -0.2], [0.2, 0.25]],
};

function glassPart(ctx, name, part, slot, S) {
  const base = GLASS[slot] || GLASS[slot.replace('Back', '')] || PALE;
  const clip = part.clip ? S.parts[part.clip].path : null;
  ctx.save();
  if (clip) ctx.clip(clip);
  if (name === 'cheek') {
    ctx.fillStyle = 'rgba(230, 90, 90, 0.4)';
    ctx.fill(part.path);
    ctx.restore();
    return;
  }
  if (name === 'mouth') {
    ctx.fillStyle = '#5a1420';
    ctx.fill(part.path);
    ctx.restore();
    return;
  }
  const cx = part.c.x + LIGHT.x * part.r * 0.25;
  const cy = part.c.y + LIGHT.y * part.r * 0.25;
  const pale = slot === 'skin' || slot === 'beard' || slot === 'fur' || slot === 'bootTop' || slot === 'furBack';
  ctx.fillStyle = glassGrad(ctx, cx, cy, part.r * 1.15, base, pale ? 0.7 : 0.3, pale ? 0.3 : 0.66);
  ctx.fill(part.path);
  // painted matting (grisaille shading) along the inner edge
  ctx.save();
  ctx.clip(part.path);
  ctx.strokeStyle = 'rgba(30, 14, 30, 0.35)';
  ctx.lineWidth = Math.min(16, part.r * 0.5);
  ctx.stroke(part.path);
  ctx.restore();
  // lead seams across large panes
  const seams = SEAMS[name];
  if (seams) {
    ctx.save();
    ctx.clip(part.path);
    for (const [ang, off] of seams) {
      const ox = part.c.x + Math.cos(ang + PI / 2) * off * part.r;
      const oy = part.c.y + Math.sin(ang + PI / 2) * off * part.r;
      const p = new Path2D();
      const L = part.r * 1.6;
      p.moveTo(ox - Math.cos(ang) * L, oy - Math.sin(ang) * L);
      p.quadraticCurveTo(ox + Math.cos(ang + PI / 2) * 10, oy + Math.sin(ang + PI / 2) * 10, ox + Math.cos(ang) * L, oy + Math.sin(ang) * L);
      leadStroke(ctx, p, 5);
    }
    ctx.restore();
  }
  ctx.restore();
  if (!NO_LEAD.has(name)) {
    if (clip) { ctx.save(); ctx.clip(clip); }
    leadStroke(ctx, part.path, part.r > 16 ? 7 : 5);
    if (clip) ctx.restore();
  }
}

const SANTA_MAT = {
  mode: 'flat',
  light: LIGHT,
  slots: Object.fromEntries(Object.keys(GLASS).concat(['cheek', 'mouth', 'eye']).map((k) => [k, { fill: GLASS[k] || '#000' }])),
  paintPart(ctx, name, part, spec, S) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#2a1410';
      ctx.fillStyle = '#2a1410';
      if (e.open > 0.2) {
        // grisaille painted eye: white of eye, iris, heavy upper lid
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.ellipse(0, 0.5, 8.5, 9.5 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2a1410';
        ctx.beginPath(); ctx.ellipse(1.6, 0.8, 5, 7 * e.open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3, -2.4 * e.open, 1.6, 0, TAU); ctx.fill();
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0.5, 8.5, 9.5 * e.open, 0, PI * 1.05, PI * 1.95); ctx.stroke();
      } else {
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        if (e.happy > 0.5) { ctx.moveTo(-8, 3); ctx.quadraticCurveTo(0, -8, 8, 3); } else { ctx.moveTo(-7, 0); ctx.quadraticCurveTo(0, 4, 7, 0); }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    const slot = (S && SLOT_OF[name]) || 'coat';
    glassPart(ctx, name, part, slot, S);
    if (name === 'beard' || name === 'mustache' || name === 'brow') {
      // grisaille hair strokes
      ctx.save(); ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(70, 50, 60, 0.6)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      if (name === 'beard') ctx.stroke(S.beardCurls);
      else ctx.stroke(shiftPath(part.path, 0, 3));
      ctx.restore();
    }
    if (name === 'face') {
      // painted laugh line by the nose
      ctx.save(); ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(120, 60, 50, 0.5)'; ctx.lineWidth = 2;
      const n = S.parts.nose.c;
      ctx.beginPath(); ctx.arc(n.x - 6, n.y + 2, 18, PI * 0.6, PI * 1.1); ctx.stroke();
      ctx.restore();
    }
    return true;
  },
};
// part -> material slot (mirror of SANTA_ORDER)
const SLOT_OF = {
  legBack: 'pantsBack', bootBack: 'boot', soleBack: 'sole', bootTopBack: 'bootTop', armBack: 'sleeveBack', cuffBack: 'furBack', mittenBack: 'mittenBack',
  legFront: 'pants', bootFront: 'boot', soleFront: 'sole', bootTopFront: 'bootTop', torso: 'coat', strip: 'fur', belt: 'belt', buckle: 'buckle', buckleHole: 'belt', hem: 'fur',
  hat: 'hat', ear: 'skin', face: 'skin', cheek: 'cheek', mouth: 'mouth', beard: 'beard', mustache: 'beard', nose: 'nose', brow: 'beard', brim: 'fur', pompom: 'fur',
  armFront: 'sleeve', cuffFront: 'fur', mittenFront: 'mitten',
};

const GIFT_MAT = {
  mode: 'flat', light: LIGHT,
  slots: { box: { fill: GOLDG }, boxTop: { fill: '#ffd860' }, boxSide: { fill: '#a86a08' }, ribbon: { fill: RUBY }, bow: { fill: COBALT } },
  paintPart(ctx, name, part) {
    const base = { front: GOLDG, top: '#ffd860', side: '#a86a08', ribbon: RUBY, bow: COBALT }[name];
    ctx.fillStyle = glassGrad(ctx, part.c.x, part.c.y, part.r * 1.1, base, 0.6);
    ctx.fill(part.path);
    if (name === 'front') {
      // jewel cabochons
      ctx.save(); ctx.clip(part.path);
      for (const [dx, dy, col] of [[-0.6, -0.5, COBALT], [0.6, -0.5, EMER], [-0.6, 0.6, EMER], [0.6, 0.6, COBALT]]) {
        const x = part.c.x + dx * part.r * 0.8;
        const y = part.c.y + dy * part.r * 0.7;
        const j = new Path2D(); j.arc(x, y, part.r * 0.13, 0, TAU);
        glassCell(ctx, j, col, x - 1, y - 1, part.r * 0.15, 2, 0.8);
      }
      ctx.restore();
    }
    leadStroke(ctx, part.path, name === 'ribbon' ? 3.5 : 4.5);
    return true;
  },
};

function drawSack(ctx) {
  const sy = roofYAt(STAGE.sack.x) + 12;
  contactShadow(ctx, STAGE.sack.x + 6, sy + 2, 104, 18, '0,0,10', 0.6);
  const sack = buildSack(STAGE.sack.x, sy, 1);
  const parts = [['frill', EMER], ['body', '#e08a18'], ['patch', COBALT], ['tie', RUBY]];
  for (const [k, col] of parts) {
    const P = sack[k];
    ctx.save();
    if (k === 'patch') ctx.clip(sack.body.path);
    ctx.fillStyle = glassGrad(ctx, P.c.x - P.r * 0.2, P.c.y - P.r * 0.3, P.r * 1.2, col, 0.6);
    ctx.fill(P.path);
    if (k === 'body') {
      ctx.save(); ctx.clip(P.path);
      ctx.strokeStyle = 'rgba(30, 14, 10, 0.35)'; ctx.lineWidth = 16; ctx.stroke(P.path);
      ctx.restore();
      ctx.save(); ctx.clip(P.path);
      leadStroke(ctx, sack.folds, 5);
      ctx.restore();
    }
    ctx.restore();
    leadStroke(ctx, P.path, k === 'body' ? 7 : 5);
  }
}

// ---------------------------------------------------------------------------
// Impact FX: prismatic shards + colored light burst
// ---------------------------------------------------------------------------
const PRISM = [RUBY, '#ff8a20', GOLDG, EMER, COBALT, PURP];
function drawImpact(ctx, pose) {
  impactBeam(ctx, pose, '255,226,160', { width: 170, height: 540, alpha: 0.55 });
  const k = impactK(pose, 0.55);
  if (k >= 0) {
    // prismatic rays
    const a = Math.pow(1 - k, 1.5) * clamp(k * 14);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const ang = -PI + (i / 11) * PI;
      const len = 160 + 380 * Math.sqrt(k);
      const rgb = hexToRgb(PRISM[i % PRISM.length]).join(',');
      const gr = ctx.createLinearGradient(CH.cx, CH.topY, CH.cx + Math.cos(ang) * len, CH.topY + Math.sin(ang) * len);
      gr.addColorStop(0, `rgba(${rgb},${a * 0.7})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(CH.cx, CH.topY + 10);
      ctx.lineTo(CH.cx + Math.cos(ang - 0.06) * len, CH.topY + Math.sin(ang - 0.06) * len);
      ctx.lineTo(CH.cx + Math.cos(ang + 0.06) * len, CH.topY + Math.sin(ang + 0.06) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  shockRing(ctx, pose, 'rgba(255, 230, 160, 0.95)', { rx: 280, ry: 60, width: 9 });
  shockRing(ctx, pose, 'rgba(120, 150, 255, 0.85)', { rx: 210, ry: 46, width: 6, delay: 0.07 });
  burst(ctx, pose, 3161, 26, (c, x, y, s, a, i, rnd, kk) => {
    c.save();
    c.translate(x, y);
    c.rotate(kk * (6 + i % 5) + i);
    c.globalAlpha *= a;
    const p = new Path2D();
    p.moveTo(0, -s * 0.7); p.lineTo(s * 0.45, s * 0.4); p.lineTo(-s * 0.35, s * 0.3); p.closePath();
    const col = PRISM[i % PRISM.length];
    c.fillStyle = glassGrad(c, 0, 0, s * 0.7, col, 0.6);
    c.fill(p);
    c.strokeStyle = LEAD; c.lineWidth = 2.2; c.stroke(p);
    c.restore();
  }, { speed: [220, 540], spread: 1.0, gravity: 520, size: [14, 26] });
  burst(ctx, pose, 3163, 18, (c, x, y, s, a) => {
    c.fillStyle = `rgba(255, 250, 230, ${a})`;
    c.beginPath(); c.arc(x, y, s * 0.2, 0, TAU); c.fill();
  }, { speed: [160, 420], spread: 1.3, gravity: 300, size: [8, 14] });
}

// ---------------------------------------------------------------------------
// Overlay: pointed-arch stone frame with trefoil tracery (corners only), vignette
// ---------------------------------------------------------------------------
const frame = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const stone = (p) => {
    const sg = g.createLinearGradient(0, 0, W, 600);
    sg.addColorStop(0, '#3a3c58');
    sg.addColorStop(1, '#14162a');
    g.fillStyle = sg;
    g.fill(p);
    g.save(); g.clip(p);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = g.createPattern(stoneGrain(), 'repeat');
    g.fillRect(0, 0, W, H);
    g.restore();
  };
  for (const s of [1, -1]) {
    g.save();
    if (s < 0) { g.translate(W, 0); g.scale(-1, 1); }
    // spandrel: arch springing at y 620 on the edge, curving up to the top at x 330
    const p = new Path2D();
    p.moveTo(-10, -10); p.lineTo(330, -10);
    p.quadraticCurveTo(70, 30, 46, 620);
    p.lineTo(46, H + 10); p.lineTo(-10, H + 10); p.closePath();
    stone(p);
    // moulding edges
    g.strokeStyle = 'rgba(170, 180, 240, 0.4)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(330, -4); g.quadraticCurveTo(70, 30, 46, 620); g.lineTo(46, H); g.stroke();
    g.strokeStyle = LEAD; g.lineWidth = 3;
    g.beginPath(); g.moveTo(342, -4); g.quadraticCurveTo(82, 40, 58, 620); g.lineTo(58, H); g.stroke();
    // trefoil tracery cut into the spandrel, glowing glass
    const tx = 92;
    const ty = 120;
    const tf = new Path2D();
    for (let k = 0; k < 3; k++) { const a = -PI / 2 + (k * TAU) / 3; tf.moveTo(tx + Math.cos(a) * 16 + 15, ty + Math.sin(a) * 16); tf.arc(tx + Math.cos(a) * 16, ty + Math.sin(a) * 16, 15, 0, TAU); }
    glassCell(g, tf, s > 0 ? COBALT : RUBY, tx, ty, 34, 3, 0.6);
    // colonnette with capitals along the edge
    g.fillStyle = '#4a4c6a'; g.fillRect(14, 640, 22, H);
    g.fillStyle = 'rgba(180, 190, 255, 0.25)'; g.fillRect(14, 640, 5, H);
    g.fillStyle = '#5a5c7a'; g.fillRect(6, 620, 40, 20);
    g.restore();
  }
  const v = g.createRadialGradient(W / 2, H * 0.5, H * 0.28, W / 2, H * 0.5, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(2, 2, 14, 0.6)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  return c;
});

export const GOTHIC = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bg(), 0, 0);
    // living glow of the rose window
    radialGlow(ctx, ROSE.x, ROSE.y, 320, '150,160,255', 0.2 + 0.05 * Math.sin(t * 1.3), 'lighter');
    radialGlow(ctx, ROSE.x, ROSE.y, 120, '255,240,200', 0.18 + 0.04 * Math.sin(t * 2.1), 'lighter');
    drawShafts(ctx, t);
    drawPools(ctx, t);
    drawMotes(ctx, t, 0);
    drawChimneyBack(ctx, t, pose);
    drawSack(ctx);
    santaGroundShadows(ctx, pose, roofYAt, '0,0,12', 0.55);

    // soft backlight halo so the glass figure separates from the dark wall
    radialGlow(ctx, pose.chest.x, pose.chest.y + 20, 260, '130,140,255', 0.18, 'lighter');
    const S = paintSanta(ctx, pose, SANTA_MAT, { held: () => paintGift(ctx, pose.gift, GIFT_MAT) });
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).glass, 'multiply', 0.5, [200, 650, 760, 720]);
    // colored light from the rose window on top + warm turret glow
    maskRim(ctx, mask, LIGHT, 5, 'rgba(190, 200, 255, 1)', 0.5, 'screen');
    const imp = impactK(pose, 0.55);
    maskWash(ctx, mask, CH.cx - 20, CH.topY - 10, 300, '255,210,130', (imp >= 0 ? (1 - imp) * 0.45 : 0), 'lighter');

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);
    drawChimneyFront(ctx);
    drawImpact(ctx, pose);
    drawMotes(ctx, t, 1);
  },
  overlay(ctx, pose) {
    ctx.drawImage(frame(), 0, 0);
    impactFlash(ctx, pose, '230,220,255', 0.14, 0.12);
    ctx.globalAlpha = 0.35;
    ctx.drawImage(getTextures().filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
};

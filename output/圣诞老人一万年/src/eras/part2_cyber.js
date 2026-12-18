// ERA 7: AD 3026 — neon hologram megacity. Dark chrome exosuit Santa with neon edges,
// holographic beard, glowing visor; portal delivery chute; ringed synthwave planet; wet deck.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { mulberry32 } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, buildSanta, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import { santaGroundShadows, radialGlow, impactBeam, impactK } from '../fx.js';
import { makeCanvas, clipCrescent, santaMask, rimLightMask, lightWashMask, tintMask } from './part2_common.js';

const ch = STAGE.chimney;
const L = { x: 0.78, y: -0.62 };       // cyan portal / key light from the right
const L2 = { x: -0.86, y: -0.5 };      // magenta city backlight from the left
const CY = '#00f0ff';
const MG = '#ff2a9d';
const PLANET = { x: 764, y: 590, r: 100 };
const FONT = '"PingFang SC", "Hiragino Sans", "Noto Sans CJK SC", system-ui, sans-serif';

// ---------------------------------------------------------------------------
// Neon helpers
// ---------------------------------------------------------------------------
function neon(ctx, path, color, w, core = '#ffffff', glow = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.14 * glow;
  ctx.lineWidth = w * 4.5;
  ctx.stroke(path);
  ctx.globalAlpha = 0.35 * glow;
  ctx.lineWidth = w * 2.2;
  ctx.stroke(path);
  ctx.globalAlpha = 1;
  ctx.lineWidth = w;
  ctx.stroke(path);
  if (core) {
    ctx.strokeStyle = core;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(0.8, w * 0.4);
    ctx.stroke(path);
  }
  ctx.restore();
}

function lineP(pts) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  return p;
}

// ---------------------------------------------------------------------------
// Santa material
// ---------------------------------------------------------------------------
const CHROME_PARTS = {
  torso: { a: '#b0244e', b: '#3c0c26', edge: '#ff2a55', w: 3.2 },
  hat: { a: '#b0244e', b: '#3c0c26', edge: '#ff2a55', w: 3 },
  armFront: { a: '#a82248', b: '#360a22', edge: '#ff2a55', w: 3 },
  armBack: { a: '#4a1028', b: '#12040c', edge: '#c0204a', w: 2.4 },
  legFront: { a: '#7c1a3a', b: '#220716', edge: '#ff2a55', w: 2.8 },
  legBack: { a: '#3c0c22', b: '#0e030a', edge: '#b01e44', w: 2.2 },
  bootFront: { a: '#1d1a2e', b: '#040308', edge: CY, w: 2 },
  bootBack: { a: '#14121f', b: '#030206', edge: '#0098b0', w: 1.8 },
  mittenFront: { a: '#1d2436', b: '#05060c', edge: '#39ff88', w: 2.4 },
  mittenBack: { a: '#141a28', b: '#030408', edge: '#22b060', w: 2 },
  belt: { a: '#141020', b: '#05040a', edge: MG, w: 1.6 },
};
const EMISSIVE = {
  strip: [210, 252, 255], hem: [210, 252, 255], brim: [210, 252, 255], pompom: [230, 255, 255],
  cuffFront: [210, 252, 255], cuffBack: [120, 200, 220], bootTopFront: [0, 240, 255], bootTopBack: [0, 170, 200],
  soleFront: [0, 240, 255], soleBack: [0, 150, 190], buckle: [255, 224, 102], buckleHole: [40, 20, 10],
};
const HOLO = new Set(['beard', 'mustache', 'brow']);

const SEAMS = (() => {
  const p = new Path2D();
  p.moveTo(-58, -120); p.quadraticCurveTo(-30, -100, -10, -128);
  p.moveTo(-62, -60); p.lineTo(-20, -62); p.lineTo(0, -80); p.lineTo(30, -80);
  p.moveTo(-60, 10); p.lineTo(-30, 14); p.lineTo(-18, 26);
  p.moveTo(70, -100); p.quadraticCurveTo(78, -60, 84, -40);
  return p;
})();
const CORE_DOT = (() => { const p = new Path2D(); p.arc(-30, -96, 7, 0, Math.PI * 2); return p; })();

function chromeFill(ctx, part, spec, clip) {
  ctx.save();
  if (clip) ctx.clip(clip);
  const r = part.r || 50;
  const c = part.c;
  const g = ctx.createLinearGradient(c.x + L.x * r, c.y + L.y * r, c.x - L.x * r, c.y - L.y * r);
  g.addColorStop(0, spec.a);
  g.addColorStop(0.55, spec.b);
  g.addColorStop(1, '#14061e');
  ctx.fillStyle = g;
  ctx.fill(part.path);
  // specular sheen on the key-light side + magenta bounce on the back side
  ctx.save();
  clipCrescent(ctx, part.path, c, r, -L.x * 9, -L.y * 9);
  ctx.fillStyle = 'rgba(120, 230, 255, 0.28)';
  ctx.fill(part.path);
  ctx.restore();
  ctx.save();
  clipCrescent(ctx, part.path, c, r, -L.x * 3.5, -L.y * 3.5);
  ctx.fillStyle = 'rgba(230, 255, 255, 0.5)';
  ctx.fill(part.path);
  ctx.restore();
  ctx.save();
  clipCrescent(ctx, part.path, c, r, -L2.x * 7, -L2.y * 7);
  ctx.fillStyle = 'rgba(255, 60, 170, 0.22)';
  ctx.fill(part.path);
  ctx.restore();
  ctx.restore();
}

function holoEye(ctx, eye, t) {
  ctx.save();
  ctx.translate(eye.c.x, eye.c.y);
  ctx.rotate(eye.ang);
  const vis = new Path2D();
  vis.roundRect(-16, -9, 40, 15, 7);
  ctx.fillStyle = 'rgba(4, 14, 24, 0.92)';
  ctx.fill(vis);
  const g = ctx.createLinearGradient(-16, 0, 24, 0);
  g.addColorStop(0, 'rgba(0, 240, 255, 0.25)');
  g.addColorStop(1, 'rgba(0, 240, 255, 0.75)');
  ctx.fillStyle = g;
  ctx.fill(vis);
  ctx.save();
  ctx.clip(vis);
  ctx.strokeStyle = 'rgba(200, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let y = -8; y < 6; y += 2.6) { ctx.beginPath(); ctx.moveTo(-16, y); ctx.lineTo(24, y); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#e6ffff';
  ctx.strokeStyle = '#e6ffff';
  ctx.lineCap = 'round';
  if (eye.open > 0.15) {
    ctx.beginPath(); ctx.ellipse(2, -1.5, 4.2, 5.4 * eye.open, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0, 240, 255, 0.6)';
    ctx.beginPath(); ctx.ellipse(2, -1.5, 7.5, 7.5 * eye.open, 0, 0, Math.PI * 2); ctx.fill();
  } else if (eye.happy > 0.5) {
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-5, 1); ctx.lineTo(2, -5); ctx.lineTo(9, 1); ctx.stroke();
  } else {
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-5, -1); ctx.lineTo(9, -1); ctx.stroke();
  }
  ctx.restore();
  neon(ctx, vis, CY, 1.8, '#d8ffff', 0.9);
  ctx.restore();
  return true;
}

let curT = 0;
const SANTA_MAT = {
  mode: 'soft',
  light: L,
  shadeOff: 12,
  blur: 6,
  line: null,
  lineW: 0,
  slots: {
    coat: { fill: '#1a1430' }, sleeve: { fill: '#1a1430' }, sleeveBack: { fill: '#120e22' }, hat: { fill: '#1a1430' },
    pants: { fill: '#16112a' }, pantsBack: { fill: '#0e0b1c' },
    fur: { fill: '#d2fcff' }, furBack: { fill: '#78c8dc' }, beard: { fill: '#9ff6ff' },
    skin: { fill: '#e9c1b2', shade: '#6e3f86', light: 'rgba(170, 250, 255, 0.55)' },
    cheek: { fill: 'rgba(255, 90, 160, 0.35)' },
    nose: { fill: '#ff5a86', shade: '#a01650', light: 'rgba(255, 220, 235, 0.9)', shadeOff: 5 },
    mouth: { fill: '#3a0820' },
    eye: { fill: CY },
    boot: { fill: '#14121f' }, bootTop: { fill: CY }, sole: { fill: CY },
    mitten: { fill: '#1d2436' }, mittenBack: { fill: '#141a28' },
    belt: { fill: '#141020' }, buckle: { fill: '#ffe066' },
  },
  paintPart(ctx, name, part, spec, S) {
    if (name === 'eye') return holoEye(ctx, part, curT);
    const clip = part.clip ? S.parts[part.clip].path : null;
    const cp = CHROME_PARTS[name];
    if (cp) {
      chromeFill(ctx, part, cp, clip);
      if (name === 'torso') {
        ctx.save();
        ctx.clip(part.path);
        const seams = xf(SEAMS, S.torsoM);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke(seams);
        ctx.restore();
        neon(ctx, xf(CORE_DOT, S.torsoM), CY, 2, '#ffffff', 0.8);
      }
      if (name === 'belt') {
        ctx.save();
        ctx.clip(part.path);
        if (clip) ctx.clip(clip);
        const stripe = xf((() => { const p = new Path2D(); p.moveTo(-120, -23); p.lineTo(120, -23); return p; })(), S.torsoM);
        neon(ctx, stripe, MG, 3, '#ffd0ee', 0.8);
        ctx.restore();
        return true;
      }
      ctx.save();
      if (clip) ctx.clip(clip);
      neon(ctx, part.path, cp.edge, cp.w, '#ffe0ea', 0.75);
      ctx.restore();
      return true;
    }
    if (name in EMISSIVE) {
      const [r, g, b] = EMISSIVE[name];
      ctx.save();
      if (clip) ctx.clip(clip);
      const c = part.c;
      const rr = part.r || 30;
      const gr = ctx.createLinearGradient(c.x + L.x * rr, c.y + L.y * rr, c.x - L.x * rr, c.y - L.y * rr);
      gr.addColorStop(0, `rgb(${Math.min(255, r + 40)},${Math.min(255, g + 20)},${b})`);
      gr.addColorStop(1, `rgb(${r * 0.55 | 0},${g * 0.7 | 0},${b * 0.85 | 0})`);
      ctx.fillStyle = gr;
      ctx.fill(part.path);
      ctx.restore();
      if (name !== 'buckleHole') {
        ctx.save();
        if (clip) ctx.clip(clip);
        neon(ctx, part.path, `rgb(${r * 0.4 | 0},${g},${b})`, 1.6, null, 0.9);
        ctx.restore();
      }
      return true;
    }
    if (HOLO.has(name)) {
      ctx.save();
      ctx.globalAlpha = name === 'brow' ? 0.9 : name === 'mustache' ? 0.85 : 0.5;
      const gr = ctx.createLinearGradient(part.c.x, part.c.y - part.r, part.c.x, part.c.y + part.r);
      gr.addColorStop(0, 'rgba(190, 255, 255, 1)');
      gr.addColorStop(1, 'rgba(60, 160, 255, 0.7)');
      ctx.fillStyle = gr;
      ctx.fill(part.path);
      ctx.globalAlpha = 1;
      ctx.clip(part.path);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(160, 250, 255, 0.45)';
      ctx.lineWidth = 1.2;
      const y0 = part.c.y - part.r * 1.4;
      const off = (curT * 40) % 4;
      ctx.beginPath();
      for (let y = y0 + off; y < part.c.y + part.r * 1.4; y += 4) { ctx.moveTo(part.c.x - part.r * 1.5, y); ctx.lineTo(part.c.x + part.r * 1.5, y); }
      ctx.stroke();
      if (name === 'beard') {
        ctx.strokeStyle = 'rgba(220, 255, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke(S.beardCurls);
      }
      ctx.restore();
      neon(ctx, part.path, '#5ff4ff', name === 'brow' ? 1.4 : 1.8, '#eaffff', 0.8);
      return true;
    }
    return false;
  },
};

const GIFT_MAT = {
  mode: 'flat', line: null, lineW: 0,
  slots: { box: { fill: '#0a1430' }, boxTop: { fill: '#13244a' }, boxSide: { fill: '#070e22' }, ribbon: { fill: MG }, bow: { fill: MG } },
  paintPart(ctx, name, part, spec, G) {
    if (name === 'front' || name === 'top' || name === 'side') {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = spec.fill;
      ctx.fill(part.path);
      ctx.globalAlpha = 1;
      if (name === 'front') {
        // quantum core glowing through the glass
        ctx.clip(part.path);
        const pul = 0.75 + 0.25 * Math.sin(curT * 9);
        const g = ctx.createRadialGradient(part.c.x, part.c.y, 0, part.c.x, part.c.y, 34 * (G.m.a ? Math.hypot(G.m.a, G.m.b) : 1));
        g.addColorStop(0, `rgba(220, 255, 255, ${0.95 * pul})`);
        g.addColorStop(0.35, `rgba(0, 220, 255, ${0.55 * pul})`);
        g.addColorStop(1, 'rgba(0, 120, 255, 0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.fill(part.path);
      }
      ctx.restore();
      neon(ctx, part.path, CY, 2.2, '#e8ffff', 0.85);
      return true;
    }
    if (name === 'ribbon') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = MG;
      ctx.fill(part.path);
      ctx.restore();
      return true;
    }
    if (name === 'bow') {
      neon(ctx, part.path, MG, 2.4, '#ffe0f4', 0.9);
      return true;
    }
    return false;
  },
};

const SACK_MAT = {
  mode: 'soft', light: L, shadeOff: 22, blur: 12, line: null, lineW: 0,
  fold: { color: 'rgba(0, 240, 255, 0.55)', width: 2 },
  slots: {
    body: { fill: '#1d1838', shade: '#08061a', light: 'rgba(120, 230, 255, 0.25)' },
    frill: { fill: '#241e44', shade: '#0a0820' },
    tie: { fill: '#ffe066', shade: '#a07a10' },
    patch: { fill: '#0b1c33' },
  },
};

// ---------------------------------------------------------------------------
// Static background (sky, planet, megacity, deck) — cached
// ---------------------------------------------------------------------------
const SIGNS = [
  { x: 172, y: 742, w: 50, h: 128, text: '圣夜', color: MG, v: true, seed: 1 },
  { x: 876, y: 760, w: 50, h: 128, text: '礼物', color: CY, v: true, seed: 2 },
  { x: 182, y: 640, w: 230, h: 58, text: '圣诞快乐 3026', color: CY, v: false, seed: 3 },
  { x: 612, y: 770, w: 40, h: 82, text: '梦', color: '#ffd84a', v: true, seed: 4 },
];

let bgCache = null;
let signCache = null;

function buildSigns() {
  return SIGNS.map((s) => {
    const pad = 30;
    const c = makeCanvas(s.w + pad * 2, s.h + pad * 2);
    const g = c.getContext('2d');
    g.translate(pad, pad);
    g.fillStyle = 'rgba(6, 4, 16, 0.9)';
    g.fillRect(0, 0, s.w, s.h);
    const box = new Path2D(); box.rect(2, 2, s.w - 4, s.h - 4);
    neon(g, box, s.color, 2.2, '#ffffff', 0.9);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${s.v ? Math.min(s.w - 12, 38) : 30}px ${FONT}`;
    const draw = () => {
      if (s.v) {
        const chars = [...s.text];
        const step = (s.h - 16) / chars.length;
        chars.forEach((chh, i) => g.fillText(chh, s.w / 2, 8 + step * (i + 0.5)));
      } else g.fillText(s.text, s.w / 2, s.h / 2 + 1);
    };
    g.shadowColor = s.color;
    g.shadowBlur = 16;
    g.fillStyle = s.color;
    draw();
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.8;
    draw();
    return { c, pad };
  });
}

function tower(g, x, w, top, fill, rnd, winA, edgeCol) {
  g.fillStyle = fill;
  g.fillRect(x, top, w, 1400 - top);
  // stepped crown
  if (rnd() > 0.5) g.fillRect(x + w * 0.2, top - 18, w * 0.6, 18);
  if (rnd() > 0.6) { g.fillRect(x + w * 0.45, top - 60, 3, 60); TOWER_TIPS.push([x + w * 0.45 + 1.5, top - 62]); }
  // windows (dim grid)
  for (let y = top + 10; y < 1300; y += 9) {
    for (let xx = x + 5; xx < x + w - 5; xx += 7) {
      const v = rnd();
      if (v > 0.72) {
        g.fillStyle = v > 0.94 ? `rgba(255, 90, 190, ${winA})` : v > 0.85 ? `rgba(255, 220, 140, ${winA})` : `rgba(120, 220, 255, ${winA * 0.8})`;
        g.fillRect(xx, y, 3, 4);
      }
    }
  }
  if (edgeCol) {
    g.fillStyle = edgeCol;
    g.fillRect(x + w - 2, top, 2, 1400 - top);
  }
}
const TOWER_TIPS = [];

function deckPath() {
  const p = new Path2D();
  p.moveTo(-40, roofYAt(-40)); p.lineTo(W + 40, roofYAt(W + 40)); p.lineTo(W + 40, H + 40); p.lineTo(-40, H + 40); p.closePath();
  return p;
}

function buildStatic() {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 1300);
  sky.addColorStop(0, '#040210');
  sky.addColorStop(0.35, '#0c0626');
  sky.addColorStop(0.62, '#1d0a3e');
  sky.addColorStop(0.85, '#45104e');
  sky.addColorStop(1, '#6a1650');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const rs = mulberry32(3026);
  for (let i = 0; i < 160; i++) {
    const x = rs() * W;
    const y = rs() * 900;
    const r = rs() * 1.6 + 0.4;
    g.fillStyle = `rgba(${rs() > 0.5 ? '200,230,255' : '255,200,240'}, ${0.25 + rs() * 0.6})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // nebula wash
  for (const [x, y, r, col] of [[300, 520, 380, '120,40,200'], [820, 800, 420, '255,40,140'], [200, 980, 300, '0,160,255']]) {
    const ng = g.createRadialGradient(x, y, 0, x, y, r);
    ng.addColorStop(0, `rgba(${col},0.16)`);
    ng.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = ng;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Ringed synthwave planet
  const { x: px, y: py, r: pr } = PLANET;
  const ringBack = () => {
    g.save();
    g.translate(px, py); g.rotate(-0.2);
    g.beginPath(); g.ellipse(0, 0, 215, 32, 0, Math.PI, Math.PI * 2);
    g.strokeStyle = 'rgba(0, 240, 255, 0.35)'; g.lineWidth = 10; g.stroke();
    g.strokeStyle = 'rgba(160, 250, 255, 0.7)'; g.lineWidth = 2.5; g.stroke();
    g.beginPath(); g.ellipse(0, 0, 186, 26, 0, Math.PI, Math.PI * 2);
    g.strokeStyle = 'rgba(255, 60, 180, 0.45)'; g.lineWidth = 4; g.stroke();
    g.restore();
  };
  ringBack();
  const halo = g.createRadialGradient(px, py, pr * 0.8, px, py, pr * 2.1);
  halo.addColorStop(0, 'rgba(255, 70, 160, 0.4)');
  halo.addColorStop(1, 'rgba(255, 70, 160, 0)');
  g.fillStyle = halo;
  g.fillRect(px - pr * 2.2, py - pr * 2.2, pr * 4.4, pr * 4.4);
  g.save();
  g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.clip();
  const pg = g.createLinearGradient(0, py - pr, 0, py + pr);
  pg.addColorStop(0, '#ffe27a');
  pg.addColorStop(0.45, '#ff6a6a');
  pg.addColorStop(0.75, '#ff2a9d');
  pg.addColorStop(1, '#7a1fc2');
  g.fillStyle = pg;
  g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  // synthwave cut bands
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) {
    const yy = py + pr * 0.1 + i * i * 2.6 + i * 8;
    g.fillRect(px - pr, yy, pr * 2, 2 + i * 1.6);
  }
  g.globalCompositeOperation = 'source-over';
  g.restore();
  // ring front half
  g.save();
  g.translate(px, py); g.rotate(-0.2);
  g.beginPath(); g.ellipse(0, 0, 215, 32, 0, 0, Math.PI);
  g.strokeStyle = 'rgba(0, 240, 255, 0.35)'; g.lineWidth = 10; g.stroke();
  g.strokeStyle = 'rgba(190, 255, 255, 0.95)'; g.lineWidth = 2.5; g.stroke();
  g.beginPath(); g.ellipse(0, 0, 186, 26, 0, 0, Math.PI);
  g.strokeStyle = 'rgba(255, 80, 190, 0.7)'; g.lineWidth = 4; g.stroke();
  g.restore();

  // Far megacity (hazy violet)
  TOWER_TIPS.length = 0;
  const rf = mulberry32(3027);
  let x = -20;
  while (x < W + 20) {
    const w = 46 + rf() * 60;
    tower(g, x, w, 760 + rf() * 230, '#24164e', rf, 0.35, null);
    x += w + 4 + rf() * 10;
  }
  const hz1 = g.createLinearGradient(0, 800, 0, 1260);
  hz1.addColorStop(0, 'rgba(90, 30, 120, 0)');
  hz1.addColorStop(1, 'rgba(150, 40, 130, 0.55)');
  g.fillStyle = hz1;
  g.fillRect(0, 760, W, 520);
  // Mid towers (darker, with neon edge lines)
  const rm = mulberry32(3028);
  const mids = [[-30, 150, 830], [120, 110, 900], [330, 120, 980], [520, 90, 940], [640, 130, 1000], [860, 130, 860], [990, 120, 920]];
  for (const [mx, mw, mt] of mids) tower(g, mx, mw, mt, '#0e0a22', rm, 0.75, rm() > 0.5 ? 'rgba(0,240,255,0.55)' : 'rgba(255,42,157,0.55)');
  const hz2 = g.createLinearGradient(0, 1000, 0, 1280);
  hz2.addColorStop(0, 'rgba(255, 42, 157, 0)');
  hz2.addColorStop(1, 'rgba(255, 42, 157, 0.22)');
  g.fillStyle = hz2;
  g.fillRect(0, 1000, W, 300);

  // Deck: dark wet metal + perspective neon grid + reflections
  const dp = deckPath();
  g.save();
  g.clip(dp);
  const dg = g.createLinearGradient(0, 1230, 0, 1800);
  dg.addColorStop(0, '#1a0f34');
  dg.addColorStop(1, '#05030c');
  g.fillStyle = dg;
  g.fillRect(0, 1180, W, H);
  // reflections of the neon signs & city glow (vertical smears)
  g.globalCompositeOperation = 'lighter';
  for (const s of SIGNS) {
    if (s.y > 900) continue;
    const rx = s.x + s.w / 2;
    const rg = g.createLinearGradient(0, roofYAt(rx), 0, roofYAt(rx) + 420);
    const rgb = s.color === MG ? '255,42,157' : s.color === CY ? '0,240,255' : '255,216,74';
    rg.addColorStop(0, `rgba(${rgb},0.3)`);
    rg.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = rg;
    g.filter = 'blur(6px)';
    g.fillRect(rx - s.w * 0.4, roofYAt(rx), s.w * 0.8, 420);
    g.filter = 'none';
  }
  const pr2 = g.createLinearGradient(0, 1240, 0, 1600);
  pr2.addColorStop(0, 'rgba(255, 100, 170, 0.22)');
  pr2.addColorStop(1, 'rgba(255, 100, 170, 0)');
  g.fillStyle = pr2;
  g.fillRect(PLANET.x - 90, 1240, 180, 360);
  g.globalCompositeOperation = 'source-over';
  // grid
  const VP = { x: 540, y: 960 };
  const gridP = new Path2D();
  for (let k = -16; k <= 16; k++) {
    const ex = 540 + k * 95;
    const ey = roofYAt(ex);
    const dx = ex - VP.x;
    const dy = ey - VP.y;
    gridP.moveTo(ex, ey);
    gridP.lineTo(ex + dx * 6, ey + dy * 6);
  }
  for (let i = 1; i < 22; i++) {
    const d = 6 + i * i * 2.2 + i * 6;
    gridP.moveTo(-40, roofYAt(-40) + d);
    gridP.lineTo(W + 40, roofYAt(W + 40) + d);
  }
  neon(g, gridP, MG, 1.6, null, 0.7);
  const fade = g.createLinearGradient(0, 1250, 0, 1800);
  fade.addColorStop(0, 'rgba(5, 3, 12, 0)');
  fade.addColorStop(1, 'rgba(5, 3, 12, 0.6)');
  g.fillStyle = fade;
  g.fillRect(0, 1200, W, 700);
  g.restore();
  // deck edge light
  neon(g, lineP([[-40, roofYAt(-40)], [W + 40, roofYAt(W + 40)]]), CY, 3, '#e8ffff', 1);
  return c;
}

// ---------------------------------------------------------------------------
// Portal chute (CHIM geometry)
// ---------------------------------------------------------------------------
let bodyCache = null;
function buildBody() {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const bw = ch.outerW;
  const x0 = ox - bw / 2;
  const bg = g.createLinearGradient(x0, 0, x0 + bw, 0);
  bg.addColorStop(0, '#07050f');
  bg.addColorStop(0.4, '#151030');
  bg.addColorStop(0.8, '#221a44');
  bg.addColorStop(1, '#0d0a1e');
  g.fillStyle = bg;
  g.fillRect(x0, 0, bw, 860);
  // panel seams
  g.strokeStyle = 'rgba(120, 140, 220, 0.35)';
  g.lineWidth = 2;
  for (let y = 70; y < 860; y += 110) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + bw, y); g.stroke(); }
  g.beginPath(); g.moveTo(x0 + 46, 30); g.lineTo(x0 + 46, 860); g.moveTo(x0 + bw - 46, 30); g.lineTo(x0 + bw - 46, 860); g.stroke();
  // rivets
  g.fillStyle = 'rgba(160, 180, 255, 0.4)';
  for (let y = 80; y < 860; y += 110) for (const xx of [x0 + 20, x0 + bw - 20]) { g.beginPath(); g.arc(xx, y, 3, 0, Math.PI * 2); g.fill(); }
  // hazard band under the crown
  g.save();
  g.beginPath(); g.rect(x0, 8, bw, 26); g.clip();
  g.fillStyle = '#ffd400'; g.fillRect(x0, 8, bw, 26);
  g.fillStyle = '#120c00';
  for (let xx = x0 - 40; xx < x0 + bw + 40; xx += 30) { g.beginPath(); g.moveTo(xx, 34); g.lineTo(xx + 15, 34); g.lineTo(xx + 41, 8); g.lineTo(xx + 26, 8); g.closePath(); g.fill(); }
  g.restore();
  // label plate
  g.fillStyle = 'rgba(0, 240, 255, 0.12)';
  g.fillRect(x0 + 56, 50, bw - 112, 22);
  g.fillStyle = '#7ff8ff';
  g.font = `700 15px ${FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('GIFT PORT 07 · 配送口', ox, 62);
  // side light strips
  neon(g, lineP([[x0 + 12, 44], [x0 + 12, 860]]), CY, 3, '#e8ffff', 0.9);
  neon(g, lineP([[x0 + bw - 12, 44], [x0 + bw - 12, 860]]), MG, 3, '#ffe0f4', 0.9);
  return c;
}

function drawChimneyBack(ctx, t, pose, epilogue) {
  const P = chimneyPaths();
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, '#1a1434');
  tg.addColorStop(1, '#3a3266');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  neon(ctx, P.topFace, CY, 2.2, '#e8ffff', 0.8);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? 1 - imp : 0;
  ctx.fillStyle = '#030008';
  ctx.fill(P.opening);
  ctx.save();
  ctx.clip(P.opening);
  ctx.globalCompositeOperation = 'lighter';
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 4, 2, CHIM.cx, CHIM.cy + 4, CHIM.ox);
  og.addColorStop(0, `rgba(200, 255, 255, ${0.65 + boost * 0.35})`);
  og.addColorStop(0.5, `rgba(0, 200, 255, ${0.35 + boost * 0.3})`);
  og.addColorStop(1, 'rgba(120, 0, 255, 0.1)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  // inward-rushing portal rings
  for (let i = 0; i < 6; i++) {
    const s = (t * 0.9 + i / 6) % 1;
    const k = 1 - s;
    ctx.strokeStyle = i % 2 ? `rgba(255, 60, 190, ${0.8 * k})` : `rgba(0, 240, 255, ${0.9 * k})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(CHIM.cx, CHIM.cy + 2 * s, CHIM.ox * k, CHIM.oy * k, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  radialGlow(ctx, CHIM.cx, CHIM.cy - 10, 230 + epilogue * 80, '0,220,255', 0.32 + boost * 0.6, 'lighter');
  // holographic delivery beacon column (always on, faint)
  const bg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.cy - 260);
  bg.addColorStop(0, `rgba(0, 240, 255, ${0.16 + boost * 0.25})`);
  bg.addColorStop(1, 'rgba(0, 240, 255, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(CHIM.cx - CHIM.ox, CHIM.cy);
  ctx.lineTo(CHIM.cx - CHIM.ox * 0.7, CHIM.cy - 260);
  ctx.lineTo(CHIM.cx + CHIM.ox * 0.7, CHIM.cy - 260);
  ctx.lineTo(CHIM.cx + CHIM.ox, CHIM.cy);
  ctx.closePath();
  ctx.fill();
  // rising data ticks in the beacon
  ctx.fillStyle = 'rgba(160, 255, 255, 0.55)';
  const rnd = mulberry32(77);
  for (let i = 0; i < 14; i++) {
    const age = (t * 0.6 + rnd()) % 1;
    const xx = CHIM.cx + (rnd() - 0.5) * CHIM.ox * 1.3;
    const yy = CHIM.cy - age * 250;
    ctx.globalAlpha = (1 - age) * 0.8;
    ctx.fillRect(xx, yy, 3, 8);
  }
  ctx.restore();
}

function drawChimneyFront(ctx, t) {
  const P = chimneyPaths();
  if (!bodyCache) bodyCache = buildBody();
  ctx.drawImage(bodyCache, ch.cx - 170, CHIM.faceBottom);
  // animated chevrons streaming down the chute
  ctx.save();
  ctx.beginPath();
  ctx.rect(CHIM.cx - 70, CHIM.faceBottom + 84, 140, 700);
  ctx.clip();
  for (let i = -1; i < 10; i++) {
    const y = CHIM.faceBottom + 90 + i * 66 + ((t * 120) % 66);
    const a = clamp(1 - (y - CHIM.faceBottom - 90) / 520);
    const p = lineP([[CHIM.cx - 34, y], [CHIM.cx, y + 22], [CHIM.cx + 34, y]]);
    ctx.globalAlpha = a;
    neon(ctx, p, i % 2 ? MG : CY, 4, '#ffffff', 0.9);
  }
  ctx.restore();
  // crown
  ctx.fillStyle = '#2a2350';
  ctx.fill(P.nearRing, 'evenodd');
  const fg = ctx.createLinearGradient(0, CHIM.cy, 0, CHIM.faceBottom);
  fg.addColorStop(0, '#2c2654');
  fg.addColorStop(1, '#0e0b20');
  ctx.fillStyle = fg;
  ctx.fill(P.frontFace);
  ctx.save();
  ctx.clip(P.frontFace);
  const band = new Path2D();
  band.ellipse(CHIM.cx, CHIM.cy + 22, CHIM.rx, CHIM.ry, 0, 0, Math.PI);
  neon(ctx, band, CY, 4, '#ffffff', 1);
  ctx.restore();
  const rim = new Path2D();
  rim.ellipse(CHIM.cx, CHIM.cy, CHIM.rx, CHIM.ry, 0, 0, Math.PI);
  neon(ctx, rim, CY, 2.4, '#ffffff', 1);
  const bot = lineP([[CHIM.cx - CHIM.rx, CHIM.faceBottom], [CHIM.cx + CHIM.rx, CHIM.faceBottom]]);
  neon(ctx, bot, MG, 2, '#ffd0ee', 0.8);
  // status LEDs on the crown face
  for (let i = 0; i < 7; i++) {
    const on = (Math.floor(t * 6) + i) % 7 < 3;
    ctx.fillStyle = on ? '#7dff9a' : 'rgba(40, 80, 60, 0.8)';
    ctx.fillRect(CHIM.cx + 60 + i * 9, CHIM.faceBottom - 14, 5, 5);
  }
}

// ---------------------------------------------------------------------------
// Animated layers
// ---------------------------------------------------------------------------
function drawSigns(ctx, t, beatIndex) {
  if (!signCache) signCache = buildSigns();
  SIGNS.forEach((s, i) => {
    const { c, pad } = signCache[i];
    const fl = (Math.sin(t * 37 + s.seed * 5) > 0.985 && i % 2 === 0) ? 0.4 : 1;
    const beat = i === 2 ? 0.85 + 0.15 * ((beatIndex & 1) ? 1 : 0.6) : 1;
    ctx.globalAlpha = fl * beat;
    ctx.drawImage(c, s.x - pad, s.y - pad);
    ctx.globalAlpha = 1;
  });
  // tower beacons
  for (const [x, y] of TOWER_TIPS) {
    if ((beatIndex + Math.floor(x)) % 2) radialGlow(ctx, x, y, 14, '255,40,80', 0.9, 'lighter');
  }
}

function drawTraffic(ctx, t) {
  const lanes = [[720, 1, 300], [790, -1, 380], [870, 1, 260], [960, -1, 420], [1040, 1, 340]];
  const rnd = mulberry32(3030);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  lanes.forEach(([y, dir, sp], li) => {
    for (let i = 0; i < 4; i++) {
      const off = rnd() * (W + 400);
      const v = sp * (0.8 + rnd() * 0.4);
      let x = ((off + t * v) % (W + 400)) - 200;
      if (dir < 0) x = W - x;
      const yy = y + Math.sin(t * 2 + i) * 3 + i * 6;
      const col = dir > 0 ? '255,60,90' : '120,240,255';
      const len = 70 + li * 16;
      const g = ctx.createLinearGradient(x, yy, x - dir * len, yy);
      g.addColorStop(0, `rgba(${col},0.95)`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x - dir * len, yy); ctx.stroke();
      ctx.fillStyle = `rgba(${col},1)`;
      ctx.beginPath(); ctx.arc(x, yy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  });
  ctx.restore();
}

function drawRain(ctx, t, near) {
  const rnd = mulberry32(near ? 3041 : 3040);
  const n = near ? 34 : 110;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = near ? 'rgba(170, 230, 255, 0.42)' : 'rgba(140, 200, 255, 0.22)';
  ctx.lineWidth = near ? 2.2 : 1.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const bx = rnd() * (W + 200);
    const by = rnd() * H;
    const sp = near ? 1700 : 1000 + rnd() * 300;
    const len = near ? 60 + rnd() * 30 : 22 + rnd() * 14;
    const y = ((by + t * sp) % (H + 200)) - 100;
    const x = ((bx - t * sp * 0.12) % (W + 200) + W + 200) % (W + 200) - 100;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.12, y + len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMotes(ctx, t) {
  const rnd = mulberry32(3050);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const bx = rnd() * W;
    const by = rnd() * H;
    const sp = 20 + rnd() * 30;
    const x = bx + Math.sin(t * 0.7 + i) * 20;
    const y = ((by - t * sp) % H + H) % H;
    const s = 3 + rnd() * 5;
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 3 + i));
    ctx.strokeStyle = i % 3 ? `rgba(0, 240, 255, ${a})` : `rgba(255, 60, 190, ${a})`;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x, y, s, s);
  }
  ctx.restore();
}

function drawReflection(ctx, pose) {
  const S0 = buildSanta(pose);
  const axis = roofYAt(pose.hip.x) + 12;
  ctx.save();
  const dp = deckPath();
  ctx.clip(dp);
  ctx.translate(0, axis * 2);
  ctx.scale(1, -1);
  const m = santaMask(ctx, S0);
  const t0 = ctx.getTransform();
  const yA = t0.d * axis + t0.f;
  const yB = t0.d * (axis - 320) + t0.f;
  const tinted = tintMask(m, 'rgba(255, 60, 130, 1)', [yA, yB]);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 0.3;
  ctx.filter = 'blur(3px)';
  ctx.drawImage(tinted, 0, 0);
  ctx.filter = 'none';
  ctx.restore();
  // chute light pools on the wet deck
  ctx.save();
  ctx.clip(dp);
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, col] of [[CHIM.bodyX0 + 12, '0,240,255'], [CHIM.bodyX0 + CHIM.bodyW - 12, '255,42,157']]) {
    const y = roofYAt(x);
    const rg = ctx.createLinearGradient(0, y, 0, y + 300);
    rg.addColorStop(0, `rgba(${col},0.4)`);
    rg.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(x - 10, y, 20, 300);
  }
  ctx.restore();
}

function drawImpact(ctx, pose) {
  impactBeam(ctx, pose, '0,230,255', { width: 200, height: 620, alpha: 0.7 });
  const a = pose.impactAge;
  if (a < 0 || a > 0.8) return;
  // neon shockwave rings
  for (let i = 0; i < 3; i++) {
    const d = i * 0.07;
    const k = (a - d) / 0.45;
    if (k < 0 || k > 1) continue;
    const e = 1 - Math.pow(1 - k, 3);
    const p = new Path2D();
    p.ellipse(CHIM.cx, CHIM.cy, 70 + 300 * e, 16 + 70 * e, 0, 0, Math.PI * 2);
    ctx.save();
    ctx.globalAlpha = 1 - k;
    neon(ctx, p, i === 1 ? MG : CY, 4 * (1 - k * 0.5), '#ffffff', 1);
    ctx.restore();
  }
  // data cubes
  const rnd = mulberry32(3060);
  for (let i = 0; i < 16; i++) {
    const ang = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.1;
    const sp = 260 + rnd() * 380;
    const sz = 8 + rnd() * 10;
    const delay = rnd() * 0.06;
    const tt = Math.max(0, a - delay);
    const x = CHIM.cx + (rnd() - 0.5) * 80 + Math.cos(ang) * sp * tt;
    const y = CHIM.cy + Math.sin(ang) * sp * tt + 0.5 * 520 * tt * tt;
    const al = clamp((1 - a / 0.75) * 1.4) * clamp(tt * 30);
    if (al <= 0.01) continue;
    const rot = tt * 8 + i;
    const cube = new Path2D();
    const c = Math.cos(rot) * sz;
    const s = Math.sin(rot) * sz;
    const o = sz * 0.5;
    cube.moveTo(x + c, y + s); cube.lineTo(x - s, y + c); cube.lineTo(x - c, y - s); cube.lineTo(x + s, y - c); cube.closePath();
    cube.moveTo(x + c + o, y + s - o); cube.lineTo(x - s + o, y + c - o); cube.lineTo(x - c + o, y - s - o); cube.lineTo(x + s + o, y - c - o); cube.closePath();
    cube.moveTo(x + c, y + s); cube.lineTo(x + c + o, y + s - o);
    cube.moveTo(x - c, y - s); cube.lineTo(x - c + o, y - s - o);
    cube.moveTo(x + s, y - c); cube.lineTo(x + s + o, y - c - o);
    ctx.save();
    ctx.globalAlpha = al;
    neon(ctx, cube, i % 3 === 0 ? MG : i % 3 === 1 ? CY : '#ffe066', 1.6, '#ffffff', 0.8);
    ctx.restore();
  }
  // binary sparks
  const r2 = mulberry32(3061);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = 'center';
  for (let i = 0; i < 14; i++) {
    const ang = -Math.PI / 2 + (r2() - 0.5) * 2.2;
    const sp = 180 + r2() * 260;
    const x = CHIM.cx + Math.cos(ang) * sp * a;
    const y = CHIM.cy + Math.sin(ang) * sp * a + 200 * a * a;
    ctx.fillStyle = `rgba(160, 255, 255, ${clamp(1 - a / 0.6)})`;
    ctx.fillText(r2() > 0.5 ? '1' : '0', x, y);
  }
  ctx.restore();
}

function drawNearTube(ctx, t) {
  // out-of-focus neon tube + holo grid bit in the lower-left corner (near-depth framing)
  ctx.save();
  ctx.filter = 'blur(6px)';
  const p = new Path2D();
  p.moveTo(110, 1780); p.quadraticCurveTo(200, 1620, 420, 1700);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255, 42, 157, 0.5)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.stroke(p);
  ctx.strokeStyle = 'rgba(255, 200, 235, 0.7)';
  ctx.lineWidth = 8;
  ctx.stroke(p);
  ctx.filter = 'none';
  ctx.restore();
}

// ---------------------------------------------------------------------------
let chromaC = null;
export const CYBER = {
  draw(ctx, pose, state) {
    const { t, epilogue, beatIndex } = state;
    curT = t;
    if (!bgCache) bgCache = buildStatic();
    ctx.drawImage(bgCache, 0, 0);
    drawSigns(ctx, t, beatIndex);
    drawTraffic(ctx, t);
    drawRain(ctx, t, false);

    drawReflection(ctx, pose);
    drawChimneyBack(ctx, t, pose, epilogue);

    // Sack (tech cargo bag)
    const sx = STAGE.sack.x;
    const sy = roofYAt(sx) + 12;
    radialGlow(ctx, sx + 6, sy + 4, 120, '0,0,0', 0.5, 'source-over');
    const sack = buildSack(sx, sy, 1);
    paintSack(ctx, sack, SACK_MAT);
    neon(ctx, sack.body.path, CY, 2.4, '#e8ffff', 0.8);
    neon(ctx, sack.frill.path, CY, 1.8, null, 0.7);
    neon(ctx, sack.tie.path, '#ffe066', 2, '#fffbe0', 0.9);
    // glowing hex logo patch
    const hx = sack.patch.c.x;
    const hy = sack.patch.c.y;
    const hex = new Path2D();
    for (let i = 0; i < 6; i++) {
      const an = Math.PI / 6 + (i * Math.PI) / 3;
      const X = hx + Math.cos(an) * 16;
      const Y = hy + Math.sin(an) * 16;
      if (i) hex.lineTo(X, Y); else hex.moveTo(X, Y);
    }
    hex.closePath();
    neon(ctx, hex, MG, 2.2, '#ffe0f4', 0.9);

    santaGroundShadows(ctx, pose, roofYAt, '0,0,0', 0.55);
    // emissive soles light the deck
    radialGlow(ctx, pose.footFront.x + 12, roofYAt(pose.footFront.x) + 12, 60, '0,240,255', 0.35, 'lighter');
    radialGlow(ctx, pose.footBack.x + 10, roofYAt(pose.footBack.x) + 12, 50, '0,240,255', 0.25, 'lighter');

    const S = paintSanta(ctx, pose, SANTA_MAT, { held: () => paintGift(ctx, pose.gift, GIFT_MAT) });
    // red-nose LED glow
    const nc = S.parts.nose.c;
    radialGlow(ctx, nc.x, nc.y, 26, '255,60,120', 0.6, 'lighter');
    // key cyan rim from the portal + magenta backlight from the city
    const mask = santaMask(ctx, S);
    rimLightMask(ctx, mask, L, 5, 'rgba(0, 240, 255, 1)', 0.65, 'lighter');
    rimLightMask(ctx, mask, L2, 5, 'rgba(255, 42, 157, 1)', 0.6, 'lighter');
    const imp = impactK(pose, 0.5);
    const boost = imp >= 0 ? 1 - imp : 0;
    lightWashMask(ctx, mask, CHIM.cx - 10, CHIM.cy - 40, 340, '0,200,255', 0.08 + boost * 0.26, 'lighter');

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    drawChimneyFront(ctx, t);
    drawImpact(ctx, pose);
    drawMotes(ctx, t);
    drawRain(ctx, t, true);
    drawNearTube(ctx, t);
  },

  overlay(ctx, pose, state) {
    const { t } = state;
    // chromatic split flash on the hit
    const a = pose.impactAge;
    if (a >= 0 && a < 0.16) {
      const k = 1 - a / 0.16;
      const cv = ctx.canvas;
      if (!chromaC) chromaC = makeCanvas(cv.width, cv.height);
      const g = chromaC.getContext('2d');
      const off = 12 * k;
      for (const [col, dx] of [['#ff0040', off], ['#00ffff', -off]]) {
        g.globalCompositeOperation = 'copy';
        g.drawImage(cv, 0, 0);
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = col;
        g.fillRect(0, 0, cv.width, cv.height);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.45 * k;
        ctx.drawImage(chromaC, dx, 0);
        ctx.restore();
      }
      ctx.fillStyle = `rgba(0, 240, 255, ${0.1 * k})`;
      ctx.fillRect(0, 0, W, H);
    }
    // vignette + faint scanlines
    ctx.save();
    const v = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.5, H * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(4, 0, 14, 0.6)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
    // HUD corner brackets + readouts
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.75)';
    ctx.lineWidth = 3;
    const m = 36;
    const s = 60;
    ctx.beginPath();
    ctx.moveTo(m, m + 160 + s); ctx.lineTo(m, m + 160); ctx.lineTo(m + s, m + 160);
    ctx.moveTo(W - m - s, m + 160); ctx.lineTo(W - m, m + 160); ctx.lineTo(W - m, m + 160 + s);
    ctx.moveTo(m, H - 360 - s); ctx.lineTo(m, H - 360); ctx.lineTo(m + s, H - 360);
    ctx.moveTo(W - m - s, H - 360); ctx.lineTo(W - m, H - 360); ctx.lineTo(W - m, H - 360 - s);
    ctx.stroke();
    const n = Math.max(0, Math.floor((t - 1.05) / 2) + 1);
    ctx.font = `600 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(120, 250, 255, 0.85)';
    ctx.fillText(`DELIVERY // ${String(10000 * 365 + n).padStart(7, '0')}`, m + 14, m + 196);
    ctx.fillText('SANTA.OS v3026', m + 14, m + 224);
    ctx.fillStyle = 'rgba(255, 120, 200, 0.85)';
    ctx.fillText('NEO-BEIJING 39.9°N', m + 14, m + 252);
    const ok = a >= 0 && a < 0.7;
    ctx.fillStyle = ok ? 'rgba(125, 255, 154, 0.95)' : 'rgba(120, 250, 255, 0.6)';
    ctx.fillText(ok ? '▶ GIFT RECEIVED ✓' : '▶ PORT 07 ONLINE', m + 14, m + 280);
    ctx.restore();
  },
};

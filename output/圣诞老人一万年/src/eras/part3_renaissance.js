// ERA 6: AD 1510 — High Renaissance / Rembrandt Chiaroscuro Oil Painting (文艺复兴古典油画)
// Dramatic golden directional shaft from upper-right Bethlehem star cutting through deep warm umber
// shadows, Brunelleschi's Florence Duomo & Giotto's Campanile, Venetian crimson velvet & gold brocade
// Santa, weathered Italian terracotta roof, carved Renaissance limestone chimney, & gilded museum frame.

import { W, H, STAGE, roofYAt, clamp, lerp, smooth } from '../rig.js';
import { getTextures, mulberry32, drawSparkle } from '../textures.js';
import { paintSanta, paintGift, buildSack, paintSack, paintPath, shiftPath, xf } from '../santa.js';
import { CHIM, chimneyPaths } from '../stagegeo.js';
import {
  santaGroundShadows, contactShadow, radialGlow,
  impactBeam, shockRing, burst, puff, impactK, impactFlash,
} from '../fx.js';
import {
  makeCanvas, lazy, fbmTile, drift, polyPath,
  silMask, maskTexture, maskWash, maskRim, multiplyAtop,
  CH, PI, TAU, SLOPE,
} from './part3_common.js';

const LIGHT = { x: 0.65, y: -0.76 };
const UMBER_DEEP = '#140b06';
const UMBER = '#28160d';
const SIENNA = '#6e341a';
const VELVET = '#a61c22';
const VELVET_D = '#3c070b';
const VELVET_HI = '#de543e';
const GOLD = '#dfb04a';
const GOLD_HI = '#fae298';
const GOLD_D = '#7e5518';
const IVORY = '#f3e5c6';
const IVORY_D = '#8b7358';
const STONE_L = '#d4be98';
const STONE_M = '#9e8462';
const STONE_D = '#4e3c2a';

// ---------------------------------------------------------------------------
// Oil Painting Textures (cached once): Woven Linen Canvas + Aged Varnish Craquelure
// ---------------------------------------------------------------------------
const linenTile = lazy(() =>
  fbmTile(1510, 128, (x, y, n1, n2) => {
    const warp = Math.sin(x * 1.57) * 0.045;
    const weft = Math.sin(y * 1.57) * 0.045;
    const weave = ((x + y) % 2 === 0 ? 0.025 : -0.025);
    const v = clamp(0.90 + warp + weft + weave + (n1 - 0.5) * 0.10 + (n2 - 0.5) * 0.06);
    return [Math.round(255 * v), Math.round(248 * v), Math.round(234 * v), 255];
  })
);

const varnishCraq = lazy(() => {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  const rnd = mulberry32(1515);
  g.strokeStyle = 'rgba(28, 16, 8, 0.34)';
  g.lineCap = 'round';
  for (let i = 0; i < 65; i++) {
    let x = rnd() * 512;
    let y = rnd() * 512;
    let a = rnd() * TAU;
    g.lineWidth = 0.5 + rnd() * 0.7;
    g.beginPath();
    g.moveTo(x, y);
    const steps = 4 + Math.floor(rnd() * 7);
    for (let s = 0; s < steps; s++) {
      a += (rnd() - 0.5) * 1.35;
      const len = 8 + rnd() * 20;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      g.lineTo(x, y);
      if (rnd() > 0.72) {
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a + 1.3) * 9, y + Math.sin(a + 1.3) * 9);
        g.moveTo(x, y);
      }
    }
    g.stroke();
  }
  return c;
});

let PAT = null;
function pats(ctx) {
  if (!PAT) {
    PAT = {
      linen: ctx.createPattern(linenTile(), 'repeat'),
      craq: ctx.createPattern(varnishCraq(), 'repeat'),
    };
  }
  return PAT;
}

// ---------------------------------------------------------------------------
// Florence Renaissance Skyline: Brunelleschi's Duomo & Giotto's Campanile
// ---------------------------------------------------------------------------
function drawOilCloud(g, cx, cy, rx, ry, seed, litTop = true) {
  const rnd = mulberry32(seed);
  const p = new Path2D();
  const puffs = 7;
  for (let i = 0; i < puffs; i++) {
    const u = i / (puffs - 1);
    const px = lerp(cx - rx * 0.85, cx + rx * 0.85, u);
    const py = cy - Math.sin(u * PI) * ry * 0.55 + (rnd() - 0.5) * ry * 0.25;
    const pr = ry * (0.48 + Math.sin(u * PI) * 0.52 + rnd() * 0.16);
    p.moveTo(px + pr, py);
    p.arc(px, py, pr, 0, TAU);
  }
  g.save();
  const cg = g.createLinearGradient(cx + rx * 0.3, cy - ry, cx - rx * 0.4, cy + ry * 0.9);
  if (litTop) {
    cg.addColorStop(0, 'rgba(232, 178, 96, 0.46)');
    cg.addColorStop(0.32, 'rgba(136, 86, 46, 0.42)');
    cg.addColorStop(0.7, 'rgba(42, 26, 20, 0.65)');
    cg.addColorStop(1, 'rgba(16, 11, 10, 0.78)');
  } else {
    cg.addColorStop(0, 'rgba(166, 118, 66, 0.28)');
    cg.addColorStop(0.5, 'rgba(38, 26, 24, 0.58)');
    cg.addColorStop(1, 'rgba(14, 10, 12, 0.75)');
  }
  g.fillStyle = cg;
  g.filter = 'blur(8px)';
  g.fill(p);
  g.filter = 'none';
  g.restore();
}

function drawFlorenceDuomo(g, cx, baseY) {
  g.save();
  // Octagonal marble drum below the dome
  const drumW = 204;
  const drumH = 66;
  const drumY = baseY - 122;
  const dg = g.createLinearGradient(cx - drumW / 2, 0, cx + drumW / 2, 0);
  dg.addColorStop(0, '#3a2418');
  dg.addColorStop(0.55, '#7c5d42');
  dg.addColorStop(0.88, '#bfa178');
  dg.addColorStop(1, '#684c34');
  g.fillStyle = dg;
  g.fillRect(cx - drumW / 2, drumY, drumW, drumH + 62);
  // Circular Florentine drum oculi windows
  for (const dx of [-62, 0, 62]) {
    g.fillStyle = '#1b110b';
    g.beginPath();
    g.arc(cx + dx, drumY + 28, 13, 0, TAU);
    g.fill();
    g.strokeStyle = '#c8aa7e';
    g.lineWidth = 2.6;
    g.stroke();
    // Subtle warm candlelight inside nave
    g.fillStyle = 'rgba(242, 184, 92, 0.45)';
    g.beginPath();
    g.arc(cx + dx, drumY + 28, 8, 0, TAU);
    g.fill();
  }
  // Nave basilica side roof wings
  g.fillStyle = '#4c2214';
  g.beginPath();
  g.moveTo(cx - 165, baseY);
  g.lineTo(cx - 165, drumY + 52);
  g.lineTo(cx + 165, drumY + 52);
  g.lineTo(cx + 165, baseY);
  g.closePath();
  g.fill();

  // Brunelleschi's Monumental Pointed Octagonal Terracotta Dome
  const domeTopY = drumY - 132;
  const dome = new Path2D();
  dome.moveTo(cx - drumW * 0.54, drumY + 2);
  dome.bezierCurveTo(cx - drumW * 0.56, drumY - 70, cx - 54, domeTopY + 12, cx - 18, domeTopY);
  dome.lineTo(cx + 18, domeTopY);
  dome.bezierCurveTo(cx + 54, domeTopY + 12, cx + drumW * 0.56, drumY - 70, cx + drumW * 0.54, drumY + 2);
  dome.closePath();

  const dgr = g.createLinearGradient(cx - 110, domeTopY, cx + 110, drumY);
  dgr.addColorStop(0, '#3e180c');
  dgr.addColorStop(0.42, '#7d341a');
  dgr.addColorStop(0.78, '#b6542c');
  dgr.addColorStop(0.95, '#e29656');
  dgr.addColorStop(1, '#7c341a');
  g.fillStyle = dgr;
  g.fill(dome);
  g.strokeStyle = UMBER_DEEP;
  g.lineWidth = 2.2;
  g.stroke(dome);

  // Iconic White Carrara Marble Dome Ribs converging to the lantern
  const ribOffsets = [-0.96, -0.56, -0.14, 0.30, 0.68, 0.96];
  for (let i = 0; i < ribOffsets.length; i++) {
    const k = ribOffsets[i];
    const lit = k > 0;
    g.strokeStyle = lit ? 'rgba(244, 224, 186, 0.85)' : 'rgba(154, 128, 98, 0.55)';
    g.lineWidth = lit ? 4.2 : 3.0;
    g.beginPath();
    g.moveTo(cx + k * drumW * 0.52, drumY + 2);
    g.bezierCurveTo(
      cx + k * drumW * 0.48, drumY - 66,
      cx + k * 42, domeTopY + 18,
      cx + k * 14, domeTopY
    );
    g.stroke();
  }

  // Sculpted Marble Lantern (Lanterna) + Golden Ball & Cross at Apex
  const lanY = domeTopY - 46;
  const lg = g.createLinearGradient(cx - 20, 0, cx + 20, 0);
  lg.addColorStop(0, '#6a543c');
  lg.addColorStop(0.7, '#d8c096');
  lg.addColorStop(1, '#fff0c8');
  g.fillStyle = lg;
  g.fillRect(cx - 18, lanY + 12, 36, 36);
  // Arched lantern openings
  g.fillStyle = '#24140a';
  for (const dx of [-10, 0, 10]) {
    g.fillRect(cx + dx - 2.5, lanY + 18, 5, 22);
  }
  // Conical marble lantern spire
  g.fillStyle = lg;
  g.beginPath();
  g.moveTo(cx - 20, lanY + 12);
  g.lineTo(cx, lanY - 14);
  g.lineTo(cx + 20, lanY + 12);
  g.closePath();
  g.fill();
  // Verrocchio's golden copper sphere & cross
  g.fillStyle = GOLD_HI;
  g.beginPath();
  g.arc(cx, lanY - 19, 6.5, 0, TAU);
  g.fill();
  g.strokeStyle = GOLD_HI;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(cx, lanY - 25); g.lineTo(cx, lanY - 40);
  g.moveTo(cx - 6, lanY - 33); g.lineTo(cx + 6, lanY - 33);
  g.stroke();

  // Giotto's Campanile (Florentine Bell Tower) standing beside the Duomo to the left
  const tx = cx - 134;
  const tw = 56;
  const ty = baseY - 336;
  const tg = g.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0);
  tg.addColorStop(0, '#3a281c');
  tg.addColorStop(0.65, '#8a6c4e');
  tg.addColorStop(0.92, '#d8bd92');
  tg.addColorStop(1, '#7c5c40');
  g.fillStyle = tg;
  g.fillRect(tx - tw / 2, ty, tw, baseY - ty);
  // Horizontal Florentine marble cornice bands
  for (let y = ty; y < baseY - 20; y += 54) {
    g.fillStyle = 'rgba(232, 206, 162, 0.52)';
    g.fillRect(tx - tw / 2 - 3, y, tw + 6, 6);
    g.fillStyle = 'rgba(24, 14, 8, 0.55)';
    g.fillRect(tx - tw / 2, y + 6, tw, 4);
  }
  // Twin Gothic arched belfry windows with warm amber light inside
  for (const wy of [ty + 18, ty + 74, ty + 130]) {
    for (const dx of [-11, 11]) {
      g.fillStyle = wy === ty + 18 ? 'rgba(248, 198, 102, 0.72)' : '#1e120a';
      g.beginPath();
      g.moveTo(tx + dx - 6, wy + 28);
      g.lineTo(tx + dx - 6, wy + 8);
      g.quadraticCurveTo(tx + dx, wy - 2, tx + dx + 6, wy + 8);
      g.lineTo(tx + dx + 6, wy + 28);
      g.closePath();
      g.fill();
    }
  }
  // Crown parapet of Campanile
  g.fillStyle = '#c4a67a';
  g.fillRect(tx - tw / 2 - 5, ty - 10, tw + 10, 12);
  g.restore();
}

function drawTuscanPalazzi(g) {
  // Right-side distant Renaissance palazzi, arches & cypress silhouettes
  g.save();
  // Distant rolling Tuscan hills
  const hill = polyPath([
    [-20, 1270], [-20, 1130], [180, 1075], [440, 1110], [660, 1125],
    [880, 1068], [1100, 1090], [1100, 1270],
  ]);
  const hg = g.createLinearGradient(0, 1060, 0, 1260);
  hg.addColorStop(0, '#2e1d14');
  hg.addColorStop(1, '#180f0a');
  g.fillStyle = hg;
  g.fill(hill);

  // Palazzo Vecchio / Tuscan tower silhouette on right horizon
  const px = 942;
  const py = 974;
  const pg = g.createLinearGradient(px - 50, 0, px + 60, 0);
  pg.addColorStop(0, '#3a2216');
  pg.addColorStop(0.75, '#724c30');
  pg.addColorStop(1, '#9c6e46');
  g.fillStyle = pg;
  g.fillRect(px - 18, py, 34, 175);
  g.fillRect(px - 24, py - 14, 46, 18); // crenellated crown
  g.fillRect(px - 62, py + 84, 155, 160);
  // Warm Renaissance candlelit arched windows
  const rw = mulberry32(1518);
  for (let x = px - 48; x < px + 78; x += 26) {
    for (let y = py + 104; y < py + 188; y += 34) {
      if (rw() > 0.35) {
        g.fillStyle = 'rgba(246, 190, 96, 0.72)';
        g.beginPath();
        g.arc(x + 5, y + 6, 5, PI, 0);
        g.lineTo(x + 10, y + 18);
        g.lineTo(x, y + 18);
        g.closePath();
        g.fill();
      }
    }
  }

  // Tall dark Tuscan cypress trees along the ridge
  for (const [cx, cy, h] of [[494, 1138, 74], [524, 1146, 58], [860, 1136, 82], [886, 1142, 62]]) {
    g.fillStyle = '#18130d';
    g.beginPath();
    g.moveTo(cx, cy - h);
    g.quadraticCurveTo(cx - 12, cy - h * 0.35, cx - 4, cy);
    g.lineTo(cx + 4, cy);
    g.quadraticCurveTo(cx + 12, cy - h * 0.35, cx, cy - h);
    g.closePath();
    g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// Static Chiaroscuro Oil Background (cached once)
// ---------------------------------------------------------------------------
const STAR = { x: 822, y: 498 };

const bg = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // Dramatic Chiaroscuro Renaissance Night Sky (deep Prussian-umber zenith to warm sienna horizon)
  const sky = g.createLinearGradient(0, 160, 0, 1260);
  sky.addColorStop(0, '#080c16');
  sky.addColorStop(0.38, '#131722');
  sky.addColorStop(0.70, '#2a1d19');
  sky.addColorStop(0.92, '#4a2b18');
  sky.addColorStop(1, '#5e361c');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // Warm golden celestial glow radiating from Bethlehem Star (upper-right)
  const sg = g.createRadialGradient(STAR.x, STAR.y, 10, STAR.x, STAR.y, 520);
  sg.addColorStop(0, 'rgba(255, 232, 164, 0.56)');
  sg.addColorStop(0.28, 'rgba(226, 158, 72, 0.24)');
  sg.addColorStop(0.65, 'rgba(136, 74, 30, 0.08)');
  sg.addColorStop(1, 'rgba(136, 74, 30, 0)');
  g.fillStyle = sg;
  g.fillRect(0, 0, W, 1260);

  // Subtle Renaissance golden stars (keeping badge zone x:400..695, y:410..470 calm dark velvet!)
  const rnd = mulberry32(1511);
  for (let i = 0; i < 48; i++) {
    const sx = 80 + rnd() * 920;
    const sy = 330 + rnd() * 520;
    if (sx > 380 && sx < 710 && sy < 500) continue;
    if (Math.hypot(sx - STAR.x, sy - STAR.y) < 85) continue;
    const r = 1.1 + rnd() * 1.8;
    g.fillStyle = `rgba(255, 236, 188, ${0.35 + rnd() * 0.55})`;
    g.beginPath();
    g.arc(sx, sy, r, 0, TAU);
    g.fill();
  }

  // Dramatic Oil-Painted Volumetric Chiaroscuro Clouds
  drawOilCloud(g, 250, 560, 210, 68, 1521, false);
  drawOilCloud(g, 890, 650, 220, 62, 1522, true);
  drawOilCloud(g, 620, 740, 200, 56, 1523, true);
  drawOilCloud(g, 180, 780, 180, 54, 1524, false);

  // Radiant Bethlehem Star (classical golden Renaissance 8-ray sunburst star)
  drawSparkle(g, STAR.x, STAR.y, 44, GOLD_HI, 0.92);
  g.save();
  g.translate(STAR.x, STAR.y);
  g.rotate(PI / 4);
  drawSparkle(g, 0, 0, 26, '#fff7dc', 0.85);
  g.restore();
  g.fillStyle = '#fffdf0';
  g.beginPath();
  g.arc(STAR.x, STAR.y, 8, 0, TAU);
  g.fill();

  // Florence Renaissance Skyline: Brunelleschi's Duomo + Campanile + Tuscan Palazzi
  drawTuscanPalazzi(g);
  drawFlorenceDuomo(g, 336, 1185);

  // Warm atmospheric Florentine sfumato golden haze above the roof
  const haze = g.createLinearGradient(0, 1080, 0, 1280);
  haze.addColorStop(0, 'rgba(90, 52, 24, 0)');
  haze.addColorStop(1, 'rgba(90, 52, 24, 0.42)');
  g.fillStyle = haze;
  g.fillRect(0, 1080, W, 200);

  // Foreground Roof: Weathered Italian Terracotta Barrel Tiles (陶瓦) dusted with moonlight frost
  const roof = new Path2D();
  roof.moveTo(-20, roofYAt(-20) - 6);
  roof.lineTo(W + 20, roofYAt(W + 20) - 6);
  roof.lineTo(W + 20, H + 40);
  roof.lineTo(-20, H + 40);
  roof.closePath();

  g.save();
  g.clip(roof);
  g.fillStyle = '#24110a';
  g.fillRect(-20, 1180, W + 40, H - 1140);

  const rt = mulberry32(1530);
  for (let x = -24; x < W + 48; x += 48) {
    const ty = roofYAt(x) + 18;
    const tone = rt();
    // Rounded terracotta barrel tile column (coppo) with rich oil-paint cylindrical shading
    const tg = g.createLinearGradient(x - 19, 0, x + 19, 0);
    tg.addColorStop(0, '#2a1109');
    tg.addColorStop(0.28, `rgb(${Math.round(134 + tone * 28)}, ${Math.round(56 + tone * 14)}, ${Math.round(30 + tone * 10)})`);
    tg.addColorStop(0.66, `rgb(${Math.round(182 + tone * 26)}, ${Math.round(86 + tone * 18)}, ${Math.round(46 + tone * 12)})`);
    tg.addColorStop(0.86, `rgb(${Math.round(218 + tone * 20)}, ${Math.round(132 + tone * 18)}, ${Math.round(74 + tone * 14)})`);
    tg.addColorStop(1, '#1e0c06');
    g.fillStyle = tg;
    g.fillRect(x - 18, ty, 36, H - ty + 40);

    // Overlapping curved terracotta tile lip shadows
    for (let y = ty + 32; y < H + 20; y += 46) {
      g.strokeStyle = 'rgba(20, 8, 4, 0.72)';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(x - 18, y);
      g.quadraticCurveTo(x, y + 11, x + 18, y);
      g.stroke();
      // Subtle golden moonlight catch-light & frost speck on upper tile crests
      if (y < ty + 250 && rt() > 0.45) {
        g.strokeStyle = 'rgba(248, 224, 180, 0.34)';
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(x - 6, y - 4);
        g.quadraticCurveTo(x + 4, y + 1, x + 13, y - 3);
        g.stroke();
      }
    }
  }
  // Deep Rembrandt foreground shadow falloff toward bottom of painting
  const botSh = g.createLinearGradient(0, 1460, 0, H);
  botSh.addColorStop(0, 'rgba(14, 7, 4, 0)');
  botSh.addColorStop(1, 'rgba(14, 7, 4, 0.76)');
  g.fillStyle = botSh;
  g.fillRect(0, 1460, W, H - 1460);
  g.restore();

  // Sloped Carved Terracotta Ridge Coping dusted with delicate moonlit winter frost
  g.save();
  g.translate(0, roofYAt(0) - 8);
  g.transform(1, SLOPE, 0, 1, 0, 0);
  const ridgeG = g.createLinearGradient(0, 0, 0, 26);
  ridgeG.addColorStop(0, '#c87240');
  ridgeG.addColorStop(0.55, '#863c1e');
  ridgeG.addColorStop(1, '#36150a');
  g.fillStyle = ridgeG;
  g.fillRect(-30, 0, W + 60, 26);
  // Subtle moonlit frost rim kissing the terracotta ridge
  const frost = new Path2D();
  frost.moveTo(-30, 0);
  frost.lineTo(W + 30, 0);
  frost.lineTo(W + 30, 9);
  for (let x = W + 30; x > -30; x -= 42) {
    frost.quadraticCurveTo(x - 21, 14 + rt() * 7, x - 42, 7 + rt() * 4);
  }
  frost.closePath();
  const frG = g.createLinearGradient(0, 0, 0, 18);
  frG.addColorStop(0, 'rgba(252, 240, 214, 0.85)');
  frG.addColorStop(1, 'rgba(216, 186, 146, 0.25)');
  g.fillStyle = frG;
  g.fill(frost);
  g.restore();

  // Multiply oil linen texture subtly over the background painting
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.34;
  g.fillStyle = g.createPattern(linenTile(), 'repeat');
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return c;
});

// ---------------------------------------------------------------------------
// Chimney: Carved Renaissance Limestone & Sienna-Brick Chimney with Acanthus Corbels (CHIM)
// ---------------------------------------------------------------------------
const chimBody = lazy(() => {
  const c = makeCanvas(340, 860);
  const g = c.getContext('2d');
  const ox = 170;
  const bw = CHIM.bodyW;
  const x0 = ox - bw / 2;
  const x1 = x0 + bw;

  // Base deep umber mortar
  g.fillStyle = '#26120a';
  g.fillRect(x0, 0, bw, 860);

  // Weathered Florentine sienna brick masonry
  const rnd = mulberry32(1540);
  const bh = 28;
  const bwid = 54;
  g.save();
  g.beginPath();
  g.rect(x0, 0, bw, 860);
  g.clip();
  for (let row = 0; row * bh < 860; row++) {
    const off = (row % 2) * (bwid / 2);
    for (let x = x0 - bwid + off; x < x1; x += bwid) {
      const v = rnd();
      g.fillStyle = `rgb(${Math.round(124 + v * 46)}, ${Math.round(54 + v * 22)}, ${Math.round(32 + v * 14)})`;
      g.beginPath();
      g.roundRect(x + 2, row * bh + 2, bwid - 4, bh - 4, 3);
      g.fill();
      // Subtle painterly golden highlight on brick upper edge
      g.fillStyle = 'rgba(246, 200, 142, 0.14)';
      g.fillRect(x + 3, row * bh + 3, bwid - 6, 3.5);
    }
  }

  // Carved Renaissance Travertine Limestone Quoins along both vertical edges
  for (let row = 0; row < 15; row++) {
    const qy = row * 56;
    const qw = row % 2 === 0 ? 34 : 24;
    // Left quoin (in warm umber shadow)
    const ql = g.createLinearGradient(x0, 0, x0 + qw, 0);
    ql.addColorStop(0, '#5a4532');
    ql.addColorStop(1, '#8c7252');
    g.fillStyle = ql;
    g.fillRect(x0, qy + 2, qw, 52);
    g.strokeStyle = UMBER_DEEP;
    g.lineWidth = 2;
    g.strokeRect(x0, qy + 2, qw, 52);
    // Right quoin (catching golden shaft highlight!)
    const qr = g.createLinearGradient(x1 - qw, 0, x1, 0);
    qr.addColorStop(0, '#a68b66');
    qr.addColorStop(0.75, '#dcc498');
    qr.addColorStop(1, '#fff0c8');
    g.fillStyle = qr;
    g.fillRect(x1 - qw, qy + 2, qw, 52);
    g.strokeRect(x1 - qw, qy + 2, qw, 52);
  }

  // Sculpted Renaissance Stone Cartouche Medallion centered in the chimney shaft
  const my = 205;
  const frameG = g.createLinearGradient(ox - 54, my - 64, ox + 54, my + 64);
  frameG.addColorStop(0, STONE_D);
  frameG.addColorStop(0.55, STONE_M);
  frameG.addColorStop(1, STONE_L);
  g.fillStyle = frameG;
  g.beginPath();
  g.ellipse(ox, my, 52, 64, 0, 0, TAU);
  g.fill();
  g.strokeStyle = UMBER_DEEP;
  g.lineWidth = 2.6;
  g.stroke();
  // Recessed dark shield with Renaissance gilded sunburst & fleur-de-lis crest
  g.fillStyle = '#381612';
  g.beginPath();
  g.ellipse(ox, my, 38, 48, 0, 0, TAU);
  g.fill();
  g.strokeStyle = GOLD;
  g.lineWidth = 2.4;
  g.stroke();
  drawSparkle(g, ox, my, 24, GOLD_HI, 0.9);
  g.fillStyle = GOLD;
  g.beginPath();
  g.arc(ox, my, 8, 0, TAU);
  g.fill();

  // Strong Rembrandt chiaroscuro shadow across left side + overhang shadow under carved cornice
  const sh = g.createLinearGradient(x0, 0, x1, 0);
  sh.addColorStop(0, 'rgba(12, 6, 3, 0.68)');
  sh.addColorStop(0.45, 'rgba(12, 6, 3, 0.22)');
  sh.addColorStop(0.85, 'rgba(255, 220, 152, 0.08)');
  sh.addColorStop(1, 'rgba(255, 232, 176, 0.20)');
  g.fillStyle = sh;
  g.fillRect(x0, 0, bw, 860);
  const topSh = g.createLinearGradient(0, 0, 0, 48);
  topSh.addColorStop(0, 'rgba(10, 5, 2, 0.72)');
  topSh.addColorStop(1, 'rgba(10, 5, 2, 0)');
  g.fillStyle = topSh;
  g.fillRect(x0, 0, bw, 48);
  g.restore();

  g.strokeStyle = UMBER_DEEP;
  g.lineWidth = 3;
  g.strokeRect(x0, -2, bw, 864);
  multiplyAtop(g, g.createPattern(linenTile(), 'repeat'), 0.32);
  return c;
});

function drawAcanthusCorbel(ctx, x, y, dir) {
  // Sculpted classical Renaissance S-scroll acanthus corbel bracket under crown overhang
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const cg = ctx.createLinearGradient(0, 0, 26, 48);
  cg.addColorStop(0, dir > 0 ? '#e6cfa2' : '#786048');
  cg.addColorStop(1, dir > 0 ? '#987c58' : '#3a2b1e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(26, 0);
  ctx.bezierCurveTo(28, 16, 16, 22, 12, 34);
  ctx.bezierCurveTo(10, 44, 4, 48, 0, 48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = UMBER_DEEP;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Carved spiral volute scroll inside corbel
  ctx.strokeStyle = dir > 0 ? 'rgba(255, 240, 200, 0.75)' : 'rgba(20, 10, 5, 0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(16, 11, 5.5, 0, PI * 1.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(6, 36, 4, PI * 0.3, PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawChimneyBack(ctx, t, pose) {
  const P = chimneyPaths();
  // Carved travertine limestone top surface
  const tg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  tg.addColorStop(0, STONE_D);
  tg.addColorStop(0.55, STONE_M);
  tg.addColorStop(1, '#ecd9b2');
  ctx.fillStyle = tg;
  ctx.fill(P.topFace);
  ctx.strokeStyle = UMBER_DEEP;
  ctx.lineWidth = 2.8;
  ctx.stroke(P.topFace);

  // Dark flue opening + warm Rembrandt hearth-fire glow
  ctx.fillStyle = '#120704';
  ctx.fill(P.opening);
  const flick = 0.88 + 0.12 * Math.sin(t * 10.7) + 0.05 * Math.sin(t * 23.4);
  const imp = impactK(pose, 0.55);
  const boost = imp >= 0 ? (1 - imp) * 0.9 : 0;

  ctx.save();
  ctx.clip(P.opening);
  const og = ctx.createRadialGradient(CHIM.cx, CHIM.cy + 12, 4, CHIM.cx, CHIM.cy + 12, CHIM.ox * 1.15);
  og.addColorStop(0, `rgba(255, 214, 118, ${Math.min(1, (0.82 + boost) * flick)})`);
  og.addColorStop(0.55, `rgba(218, 106, 36, ${Math.min(1, (0.58 + boost * 0.45) * flick)})`);
  og.addColorStop(1, 'rgba(90, 22, 6, 0)');
  ctx.fillStyle = og;
  ctx.fill(P.opening);
  ctx.restore();
  ctx.strokeStyle = UMBER_DEEP;
  ctx.lineWidth = 2.8;
  ctx.stroke(P.opening);

  radialGlow(ctx, CHIM.cx, CHIM.cy - 10, 235, '255,180,82', (0.36 + boost * 0.65) * flick, 'lighter');

  // Warm illuminated chiaroscuro chimney smoke plumes
  for (let i = 0; i < 4; i++) {
    const age = (t * 0.30 + i * 0.25) % 1;
    const x = CH.cx - 12 + Math.sin(t * 0.85 + i * 2) * 24 + age * 42;
    const y = CH.topY - 28 - age * 330;
    const r = 24 + age * 64;
    const a = 0.16 * (1 - age) * smooth(age * 5);
    const sg = ctx.createRadialGradient(x, y, 2, x, y, r);
    sg.addColorStop(0, `rgba(232, 198, 148, ${a})`);
    sg.addColorStop(1, 'rgba(180, 130, 80, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function drawChimneyFront(ctx) {
  const P = chimneyPaths();
  ctx.drawImage(chimBody(), CH.cx - 170, CHIM.faceBottom - 1);

  // Sculpted acanthus corbels tucked right beneath the overhanging cornice corners
  drawAcanthusCorbel(ctx, CHIM.bodyX0, CHIM.faceBottom - 2, -1);
  drawAcanthusCorbel(ctx, CHIM.bodyX0 + CHIM.bodyW, CHIM.faceBottom - 2, 1);

  // Near crown ring
  const ng = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  ng.addColorStop(0, '#6a543c');
  ng.addColorStop(0.6, '#bba27a');
  ng.addColorStop(1, '#f4e2bc');
  ctx.fillStyle = ng;
  ctx.fill(P.nearRing, 'evenodd');

  // Crown front face: Carved Renaissance Limestone Cornice + Dentil Molding
  ctx.save();
  ctx.clip(P.frontFace);
  const fg = ctx.createLinearGradient(CHIM.cx - CHIM.rx, 0, CHIM.cx + CHIM.rx, 0);
  fg.addColorStop(0, '#443222');
  fg.addColorStop(0.55, '#9e8462');
  fg.addColorStop(0.92, '#e2ca9e');
  fg.addColorStop(1, '#9c8260');
  ctx.fillStyle = fg;
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.cy - 20, CHIM.rx * 2, 85);

  // Classical stone molding horizontal shadow grooves
  ctx.fillStyle = 'rgba(22, 12, 6, 0.45)';
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.faceBottom - 28, CHIM.rx * 2, 4);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.35)';
  ctx.fillRect(CHIM.cx - CHIM.rx, CHIM.faceBottom - 24, CHIM.rx * 2, 3);

  // Sculpted Renaissance Dentil blocks along lower crown molding
  for (let x = CHIM.cx - CHIM.rx + 8; x < CHIM.cx + CHIM.rx - 4; x += 18) {
    const lit = x > CHIM.cx;
    ctx.fillStyle = lit ? '#dfc79a' : '#786048';
    ctx.fillRect(x, CHIM.faceBottom - 16, 10, 12);
    ctx.fillStyle = 'rgba(18, 10, 5, 0.65)';
    ctx.fillRect(x + 10, CHIM.faceBottom - 16, 8, 12);
  }
  // Subtle frost highlight along crown top edge
  ctx.strokeStyle = 'rgba(252, 242, 218, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(CHIM.cx, CHIM.cy + 1, CHIM.rx - 2, CHIM.ry, 0, 0, PI);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = UMBER_DEEP;
  ctx.lineWidth = 3;
  ctx.stroke(P.frontFace);
}

// ---------------------------------------------------------------------------
// Santa Material — High Renaissance / Rembrandt Chiaroscuro Oil Painting
// ---------------------------------------------------------------------------
const VELVET_FOLDS = (() => {
  const p = new Path2D();
  p.moveTo(-48, -142); p.bezierCurveTo(-58, -94, -50, -52, -32, -20);
  p.moveTo(-20, -144); p.bezierCurveTo(-14, -92, -2, -56, 20, -34);
  p.moveTo(-46, 4);    p.quadraticCurveTo(-8, 18, 34, 10);
  return p;
})();

const SANTA_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 18,
  blur: 10,
  line: 'rgba(26, 12, 6, 0.86)',
  lineW: 2.5,
  slots: {
    coat: { fill: VELVET, shade: VELVET_D, light: 'rgba(255, 198, 128, 0.44)' },
    sleeve: { fill: VELVET, shade: VELVET_D, light: 'rgba(255, 198, 128, 0.42)' },
    sleeveBack: { fill: '#6c0f15', shade: '#240406' },
    hat: { fill: VELVET, shade: VELVET_D, light: 'rgba(255, 198, 128, 0.40)' },
    pants: { fill: '#7c1218', shade: '#2c0508', light: 'rgba(240, 152, 110, 0.24)' },
    pantsBack: { fill: '#520a0e', shade: '#1e0305' },
    fur: { fill: IVORY, shade: IVORY_D, light: 'rgba(255, 250, 224, 0.90)', line: 'rgba(64, 44, 28, 0.72)' },
    furBack: { fill: '#bda98a', shade: '#5e4c38', line: 'rgba(46, 32, 20, 0.75)' },
    beard: { fill: '#f6ebd2', shade: '#8d755a', light: 'rgba(255, 250, 228, 0.94)', shadeOff: 14, line: 'rgba(68, 48, 30, 0.75)' },
    skin: { fill: '#ebb88b', shade: '#8f4f32', light: 'rgba(255, 236, 196, 0.72)', line: 'rgba(68, 28, 14, 0.78)' },
    cheek: { fill: 'rgba(196, 68, 56, 0.36)', line: null },
    nose: { fill: '#d6745a', shade: '#8a3426', light: 'rgba(255, 228, 188, 0.85)', shadeOff: 7, line: 'rgba(72, 24, 16, 0.78)' },
    mouth: { fill: '#5a1414', line: null },
    eye: { fill: '#22120a' },
    boot: { fill: '#28170f', shade: '#0e0704', light: 'rgba(220, 180, 124, 0.38)' },
    bootTop: { fill: '#42281a', shade: '#1a0e08' },
    sole: { fill: '#0e0704', line: null },
    mitten: { fill: '#225438', shade: '#0b2416', light: 'rgba(218, 242, 184, 0.42)' },
    mittenBack: { fill: '#163a26', shade: '#07180e' },
    belt: { fill: '#24140c', shade: '#0d0603', line: null },
    buckle: { fill: GOLD, shade: GOLD_D, light: GOLD_HI, shadeOff: 6, line: 'rgba(54, 32, 8, 0.9)' },
  },
  paintPart(ctx, name, part) {
    if (name === 'eye') {
      const e = part;
      ctx.save();
      ctx.translate(e.c.x, e.c.y);
      ctx.rotate(e.ang);
      // Warm Rembrandt sfumato orbital shadow around the eye socket
      const orb = ctx.createRadialGradient(-1, 0, 2, -1, 0, 15);
      orb.addColorStop(0, 'rgba(68, 28, 14, 0.34)');
      orb.addColorStop(1, 'rgba(68, 28, 14, 0)');
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(-1, 0, 15, 0, TAU);
      ctx.fill();

      ctx.lineCap = 'round';
      if (e.open > 0.2) {
        const o = e.open;
        // Soft luminous ivory sclera
        ctx.fillStyle = '#f2e6cf';
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.2, 7.2 * o, 0, 0, TAU);
        ctx.fill();
        // Rich Rembrandt hazel-umber iris & dark pupil
        ctx.fillStyle = '#3a1e10';
        ctx.beginPath();
        ctx.ellipse(1.6, 0.2, 4.4, 5.8 * o, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#120804';
        ctx.beginPath();
        ctx.ellipse(2.0, 0.2, 2.6, 3.6 * o, 0, 0, TAU);
        ctx.fill();
        // Razor-sharp golden lead-white oil impasto catchlight!
        ctx.fillStyle = '#fff9e4';
        ctx.beginPath();
        ctx.arc(3.0, -2.2 * o, 1.8, 0, TAU);
        ctx.fill();
        // Deep warm umber upper lid fold
        ctx.strokeStyle = '#241008';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-7.5, -1.5);
        ctx.quadraticCurveTo(0, -9.2 * o, 8.2, -3.0 * o);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#241008';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        if (e.happy > 0.5) {
          ctx.moveTo(-7.5, 3);
          ctx.quadraticCurveTo(0, -8, 7.5, 3);
        } else {
          ctx.moveTo(-7, 0.5);
          ctx.quadraticCurveTo(0, 4.5, 7, 0.5);
        }
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }
    return false;
  },
  afterPart(ctx, name, part, S) {
    if (name === 'torso') {
      ctx.save();
      ctx.clip(part.path);
      // Painterly deep crimson velvet chiaroscuro folds + warm golden velvet sheen
      ctx.strokeStyle = 'rgba(34, 4, 6, 0.52)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke(xf(VELVET_FOLDS, S.torsoM));
      ctx.strokeStyle = 'rgba(248, 170, 112, 0.22)';
      ctx.lineWidth = 3;
      ctx.stroke(shiftPath(xf(VELVET_FOLDS, S.torsoM), 4, -3));
      ctx.restore();
    } else if (name === 'strip' || name === 'hem' || name === 'cuffFront' || name === 'brim') {
      // Venetian antique-gold embroidered trim along fur borders (gold brocade!)
      ctx.save();
      if (part.clip) ctx.clip(S.parts[part.clip].path);
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(223, 176, 74, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.stroke(shiftPath(part.path, -2, 3));
      ctx.strokeStyle = 'rgba(110, 68, 16, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.stroke(shiftPath(part.path, -2, 6));
      ctx.setLineDash([]);
      ctx.restore();
    } else if (name === 'beard') {
      // Layered Rembrandt impasto oil strokes on the beard (warm gold-ivory on right, raw umber on left)
      ctx.save();
      ctx.clip(part.path);
      ctx.strokeStyle = 'rgba(104, 78, 52, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.stroke(S.beardCurls);
      ctx.strokeStyle = 'rgba(255, 246, 212, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.stroke(shiftPath(S.beardCurls, 3.2, -2.4));
      ctx.restore();
    } else if (name === 'mustache') {
      ctx.save();
      ctx.clip(part.path);
      ctx.transform(S.headM.a, S.headM.b, S.headM.c, S.headM.d, S.headM.e, S.headM.f);
      ctx.strokeStyle = 'rgba(255, 248, 220, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(32, 16); ctx.quadraticCurveTo(50, 11, 68, 8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(116, 88, 58, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(34, 24); ctx.quadraticCurveTo(52, 25, 66, 18);
      ctx.stroke();
      ctx.restore();
    } else if (name === 'armFront' || name === 'hat') {
      // Soft painterly Titian crimson-velvet sheen catching the Bethlehem starlight
      ctx.save();
      ctx.clip(part.path);
      const r = part.r || 60;
      const vg = ctx.createRadialGradient(
        part.c.x + LIGHT.x * r * 0.48,
        part.c.y + LIGHT.y * r * 0.48,
        4,
        part.c.x + LIGHT.x * r * 0.25,
        part.c.y + LIGHT.y * r * 0.25,
        r * 0.9
      );
      vg.addColorStop(0, 'rgba(255, 214, 152, 0.24)');
      vg.addColorStop(0.55, 'rgba(222, 84, 62, 0.08)');
      vg.addColorStop(1, 'rgba(222, 84, 62, 0)');
      ctx.fillStyle = vg;
      ctx.fill(part.path);
      ctx.restore();
    } else if (name === 'buckle') {
      // Bright lead-white impasto glint on baroque gold buckle
      ctx.save();
      ctx.fillStyle = '#fffbe4';
      ctx.beginPath();
      ctx.arc(part.c.x + 7, part.c.y - 8, 2.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
};

// ---------------------------------------------------------------------------
// Gift: Venetian Velvet & Gilded Filigree Treasure Coffer
// ---------------------------------------------------------------------------
const GIFT_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 10,
  blur: 5,
  line: UMBER_DEEP,
  lineW: 2.5,
  slots: {
    box: { fill: '#223d6b', shade: '#0d1930', light: 'rgba(190, 214, 250, 0.42)' },
    boxTop: { fill: '#355a92', shade: '#182b4d' },
    boxSide: { fill: '#142442', shade: '#081020' },
    ribbon: { fill: GOLD, shade: GOLD_D, light: GOLD_HI },
    bow: { fill: GOLD, shade: GOLD_D, light: GOLD_HI, shadeOff: 5 },
  },
  paintPart(ctx, name, part, spec, G) {
    if (name !== 'front') return false;
    paintPath(ctx, part.path, spec, GIFT_MAT, part);
    ctx.save();
    ctx.clip(part.path);
    ctx.transform(G.m.a, G.m.b, G.m.c, G.m.d, G.m.e, G.m.f);
    // Embossed gold filigree border & corner dots on Venetian lapis coffer
    ctx.strokeStyle = 'rgba(246, 212, 128, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-30, -16, 52, 40);
    ctx.fillStyle = GOLD_HI;
    for (const [cx, cy] of [[-26, -12], [18, -12], [-26, 20], [18, 20]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    return true;
  },
};

// ---------------------------------------------------------------------------
// Sack: Supple Rembrandt Oil-Painted Leather Sack
// ---------------------------------------------------------------------------
const SACK_MAT = {
  mode: 'soft',
  light: LIGHT,
  shadeOff: 28,
  blur: 15,
  line: UMBER_DEEP,
  lineW: 2.8,
  fold: { color: 'rgba(26, 12, 5, 0.55)', width: 4.2 },
  slots: {
    body: { fill: '#7e4824', shade: '#2c1308', light: 'rgba(248, 198, 126, 0.48)' },
    frill: { fill: '#94562c', shade: '#3c1c0d', light: 'rgba(255, 210, 140, 0.4)' },
    tie: { fill: GOLD, shade: GOLD_D, light: GOLD_HI, shadeOff: 5 },
    patch: { fill: '#821c20', shade: '#38090c', light: 'rgba(240, 130, 100, 0.3)' },
  },
};

function drawLeatherSack(ctx) {
  const sx = STAGE.sack.x;
  const sy = roofYAt(sx) + 12;
  contactShadow(ctx, sx + 8, sy + 2, 110, 18, '10,5,2', 0.68);
  const sack = buildSack(sx, sy, 1.0);
  paintSack(ctx, sack, SACK_MAT);
  // Warm painterly oil sheen on leather right belly & gilded cord tassels
  ctx.save();
  ctx.clip(sack.body.path);
  ctx.fillStyle = 'rgba(255, 224, 160, 0.16)';
  ctx.beginPath();
  ctx.ellipse(sx + 40, sy - 86, 18, 42, -0.25, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Antique gold embroidery cross-stitches on the crimson velvet patch
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.roundRect(sx + 25, sy - 71, 28, 24, 4);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Volumetric Chiaroscuro Golden Light Shaft (cached feathered sfumato) & Floating Dust Motes
// ---------------------------------------------------------------------------
const shaftCache = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.save();
  g.filter = 'blur(26px)';
  // Main wide Rembrandt chiaroscuro golden shaft from Bethlehem star across Santa & chimney
  const g1 = g.createLinearGradient(STAR.x, STAR.y, 380, 1460);
  g1.addColorStop(0, 'rgba(255, 232, 160, 0.28)');
  g1.addColorStop(0.45, 'rgba(238, 180, 94, 0.15)');
  g1.addColorStop(1, 'rgba(218, 136, 52, 0)');
  g.fillStyle = g1;
  g.beginPath();
  g.moveTo(STAR.x - 52, STAR.y - 30);
  g.lineTo(STAR.x + 132, STAR.y + 42);
  g.lineTo(745, 1545);
  g.lineTo(235, 1425);
  g.closePath();
  g.fill();

  // Secondary focused warm candlelight beam grazing Santa's cheek, beard, & chimney crown
  const g2 = g.createLinearGradient(STAR.x, STAR.y, 495, 1200);
  g2.addColorStop(0, 'rgba(255, 244, 198, 0.24)');
  g2.addColorStop(0.6, 'rgba(246, 196, 110, 0.11)');
  g2.addColorStop(1, 'rgba(246, 196, 110, 0)');
  g.fillStyle = g2;
  g.beginPath();
  g.moveTo(STAR.x - 18, STAR.y);
  g.lineTo(STAR.x + 56, STAR.y + 22);
  g.lineTo(640, 1255);
  g.lineTo(410, 1185);
  g.closePath();
  g.fill();
  g.filter = 'none';
  g.restore();
  return c;
});

function drawChiaroscuroShaft(ctx, t, impBoost) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = clamp(0.92 + 0.08 * Math.sin(t * 1.4) + impBoost * 0.28, 0, 1);
  ctx.drawImage(shaftCache(), 0, 0);
  ctx.restore();
}

function drawGoldenMotes(ctx, t, layer) {
  drift(
    ctx,
    t,
    {
      seed: 1560 + layer,
      count: layer === 2 ? 9 : 28,
      x0: 140,
      x1: 960,
      y0: 360,
      y1: 1780,
      vy: layer === 0 ? 12 : layer === 1 ? 22 : 34,
      vx: -14 - layer * 5,
      sway: 18 + layer * 10,
      size: layer === 2 ? [5, 10] : [1.8 + layer, 3.6 + layer],
    },
    (c, x, y, s, i) => {
      const tw = 0.45 + 0.55 * Math.sin(t * 2.6 + i * 1.9);
      if (layer === 2) {
        // Keep large bokeh motes off Santa's face/beard portrait core
        if (x > 420 && x < 600 && y > 880 && y < 1090) return;
        radialGlow(c, x, y, s * 2.2, '255,212,126', 0.22 * tw, 'lighter');
      } else {
        c.fillStyle = `rgba(255, 232, 168, ${(0.35 + layer * 0.25) * tw})`;
        c.beginPath();
        c.arc(x, y, s, 0, TAU);
        c.fill();
      }
    }
  );
}

function drawForegroundLaurel(ctx, t) {
  // Deep chiaroscuro blurred Tuscan laurel bough peeking into visible lower-left corner for gallery depth
  ctx.save();
  ctx.filter = 'blur(4.5px)';
  const sw = Math.sin(t * 0.7) * 4;
  ctx.strokeStyle = '#180d07';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(120, 1755);
  ctx.quadraticCurveTo(235, 1650 + sw, 365, 1688 + sw * 1.3);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const u = 0.14 + i * 0.11;
    const lx = lerp(120, 365, u);
    const ly = 1755 - Math.sin(u * PI) * 85 - u * 58 + sw * u;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * 0.75 + u * 0.3);
      ctx.fillStyle = side > 0 ? '#2f4024' : '#182414';
      ctx.beginPath();
      ctx.ellipse(side * 20, 0, 24, 9.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.filter = 'none';
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Impact FX: Dramatic Golden Chiaroscuro Light Column + Baroque Sunburst + Golden Dust Motes
// ---------------------------------------------------------------------------
function drawImpact(ctx, pose) {
  impactBeam(ctx, pose, '255,204,104', { width: 225, height: 610, alpha: 0.76 });
  shockRing(ctx, pose, 'rgba(250, 224, 148, 0.96)', { rx: 295, ry: 66, width: 10 });
  shockRing(ctx, pose, 'rgba(218, 152, 58, 0.88)', { rx: 215, ry: 48, width: 5, delay: 0.06 });
  puff(ctx, pose, '248,214,148', { alpha: 0.48, count: 6, seed: 1570 });

  // Bernini-style Baroque gilded sunburst rays fanning up from the chimney
  const k = impactK(pose, 0.56);
  if (k >= 0) {
    const e = 1 - Math.pow(1 - clamp(k * 1.45), 3);
    const al = Math.pow(1 - k, 1.3) * clamp(k * 18);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = al * 0.88;
    const N = 19;
    for (let i = 0; i < N; i++) {
      const ang = -PI * 0.94 + (i / (N - 1)) * PI * 0.88;
      const longRay = i % 2 === 0;
      const r0 = 48 + e * 38;
      const r1 = r0 + (longRay ? 210 : 118) * (0.35 + 0.65 * e);
      const grad = ctx.createLinearGradient(
        CHIM.cx + Math.cos(ang) * r0, CHIM.cy + Math.sin(ang) * r0 * 0.72,
        CHIM.cx + Math.cos(ang) * r1, CHIM.cy + Math.sin(ang) * r1 * 0.72
      );
      grad.addColorStop(0, 'rgba(255, 240, 182, 0.95)');
      grad.addColorStop(1, 'rgba(235, 168, 66, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = longRay ? 6.2 * (1 - k * 0.45) : 3.2 * (1 - k * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(CHIM.cx + Math.cos(ang) * r0, CHIM.cy + Math.sin(ang) * r0 * 0.72);
      ctx.lineTo(CHIM.cx + Math.cos(ang) * r1, CHIM.cy + Math.sin(ang) * r1 * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cherubic golden dust motes & Renaissance gold-leaf 8-point stars
  burst(
    ctx,
    pose,
    1581,
    26,
    (c, x, y, s, a, i) => {
      if (i % 3 === 0) {
        drawSparkle(c, x, y, s * 1.1, GOLD_HI, a);
      } else {
        radialGlow(c, x, y, s * 1.7, '255,204,104', a * 0.75, 'lighter');
        c.fillStyle = `rgba(255, 246, 206, ${a})`;
        c.beginPath();
        c.arc(x, y, s * 0.3, 0, TAU);
        c.fill();
      }
    },
    { speed: [275, 600], spread: 1.08, gravity: 350, size: [10, 20], dur: 0.75 }
  );
}

// ---------------------------------------------------------------------------
// Screen-Space Overlay: Ornate Gilded Carved Baroque / Renaissance Museum Picture Frame
// ---------------------------------------------------------------------------
function drawCornerAcanthus(g, cx, cy, sx, sy) {
  // Sculpted antique gold Baroque acanthus corner cartouche
  g.save();
  g.translate(cx, cy);
  g.scale(sx, sy);

  // Sculpted corner scroll leaf silhouette
  const leaf = new Path2D();
  leaf.moveTo(0, 0);
  leaf.lineTo(82, 0);
  leaf.quadraticCurveTo(68, 18, 52, 22);
  leaf.quadraticCurveTo(44, 42, 24, 46);
  leaf.quadraticCurveTo(18, 66, 0, 82);
  leaf.closePath();

  const lg = g.createLinearGradient(0, 0, 72, 72);
  lg.addColorStop(0, '#5a3a12');
  lg.addColorStop(0.32, '#d8a642');
  lg.addColorStop(0.55, '#fce59c');
  lg.addColorStop(0.82, '#9a6a1e');
  lg.addColorStop(1, '#3c2208');
  g.fillStyle = lg;
  g.fill(leaf);
  g.strokeStyle = '#2a1606';
  g.lineWidth = 2;
  g.stroke(leaf);

  // Carved inner volute C-scrolls & central gold cabochon rosette
  g.strokeStyle = '#fff0b8';
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(14, 14); g.quadraticCurveTo(44, 10, 58, 16);
  g.moveTo(14, 14); g.quadraticCurveTo(10, 44, 16, 58);
  g.moveTo(18, 18); g.quadraticCurveTo(36, 36, 44, 24);
  g.moveTo(18, 18); g.quadraticCurveTo(36, 36, 24, 44);
  g.stroke();

  g.fillStyle = '#fae08a';
  g.beginPath();
  g.arc(20, 20, 8, 0, TAU);
  g.fill();
  g.strokeStyle = '#4e2e0c';
  g.lineWidth = 1.8;
  g.stroke();
  g.fillStyle = '#fffbe4';
  g.beginPath();
  g.arc(18, 18, 2.8, 0, TAU);
  g.fill();
  g.restore();
}

const museumFrame = lazy(() => {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');

  // Proportions keep full inner view generous (34px sides, 64px top — well above badge!, 64px bottom)
  const S = 34;
  const T = 64;
  const B = 64;

  // Inner cast shadow from gilded frame onto the oil canvas
  g.save();
  g.strokeStyle = 'rgba(8, 4, 2, 0.72)';
  g.lineWidth = 18;
  g.strokeRect(S + 5, T + 5, W - (S + 5) * 2, H - (T + 5) - (B + 5));
  g.restore();

  // Helper to paint a single gilded carved molding bar with 3D ogee gold-leaf gradient
  const drawBar = (x, y, w, h, horiz) => {
    const gr = horiz
      ? g.createLinearGradient(0, y, 0, y + h)
      : g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0.00, '#2a1808');
    gr.addColorStop(0.14, '#8d5f1c');
    gr.addColorStop(0.30, '#e8bd5c');
    gr.addColorStop(0.42, '#fff0b2');
    gr.addColorStop(0.55, '#a87424');
    gr.addColorStop(0.72, '#4e2b10');
    gr.addColorStop(0.84, '#d9a844');
    gr.addColorStop(0.94, '#fae394');
    gr.addColorStop(1.00, '#361e0a');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);

    // Carved repeating gadroon / bead relief along the gilded molding
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    if (horiz) {
      const cy = y + h * 0.42;
      for (let px = x + 12; px < x + w; px += 22) {
        g.fillStyle = 'rgba(255, 245, 198, 0.34)';
        g.beginPath();
        g.ellipse(px, cy, 7, 4, 0, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(42, 22, 6, 0.55)';
        g.lineWidth = 1.4;
        g.stroke();
      }
      // Recessed Venetian crimson-umber velvet liner stripe
      g.fillStyle = '#381210';
      g.fillRect(x, y + h * 0.68, w, h * 0.14);
    } else {
      const cx = x + w * 0.42;
      for (let py = y + 12; py < y + h; py += 22) {
        g.fillStyle = 'rgba(255, 245, 198, 0.32)';
        g.beginPath();
        g.ellipse(cx, py, 3.6, 7, 0, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(42, 22, 6, 0.55)';
        g.lineWidth = 1.2;
        g.stroke();
      }
      g.fillStyle = '#381210';
      g.fillRect(x + w * 0.68, y, w * 0.14, h);
    }
    g.restore();
  };

  // Top, Bottom, Left, Right gilded molding bars (with mitered look via corner flourishes)
  drawBar(0, 0, W, T, true);
  // Flip gradient visually on bottom & right by translating/scaling
  g.save();
  g.translate(0, H);
  g.scale(1, -1);
  drawBar(0, 0, W, B, true);
  g.restore();

  drawBar(0, T, S, H - T - B, false);
  g.save();
  g.translate(W, 0);
  g.scale(-1, 1);
  drawBar(0, T, S, H - T - B, false);
  g.restore();

  // Crisp inner gilded fillet rule framing the canvas
  g.strokeStyle = '#f2cc6e';
  g.lineWidth = 2.6;
  g.strokeRect(S, T, W - S * 2, H - T - B);
  g.strokeStyle = '#241206';
  g.lineWidth = 2;
  g.strokeRect(S - 2, T - 2, W - (S - 2) * 2, H - (T - 2) - (B - 2));

  // Four Sculpted Baroque Acanthus Corner Cartouches
  drawCornerAcanthus(g, 0, 0, 1, 1);
  drawCornerAcanthus(g, W, 0, -1, 1);
  drawCornerAcanthus(g, 0, H, 1, -1);
  drawCornerAcanthus(g, W, H, -1, -1);

  // Warm museum gallery chiaroscuro vignette inside the frame
  const vig = g.createRadialGradient(W * 0.54, H * 0.48, H * 0.24, W * 0.5, H * 0.52, H * 0.74);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.75, 'rgba(18, 9, 4, 0.22)');
  vig.addColorStop(1, 'rgba(12, 6, 3, 0.52)');
  g.fillStyle = vig;
  g.fillRect(S, T, W - S * 2, H - T - B);

  return c;
});

// ---------------------------------------------------------------------------
// Exported Era Object
// ---------------------------------------------------------------------------
export const RENAISSANCE = {
  draw(ctx, pose, state) {
    const { t } = state;
    ctx.drawImage(bg(), 0, 0);

    // Gently pulsing Bethlehem star radiance
    radialGlow(ctx, STAR.x, STAR.y, 195, '255,224,146', 0.22 + 0.05 * Math.sin(t * 2.2), 'lighter');

    drawGoldenMotes(ctx, t, 0);
    drawChimneyBack(ctx, t, pose);
    drawLeatherSack(ctx);
    santaGroundShadows(ctx, pose, roofYAt, '12,5,2', 0.62);

    const S = paintSanta(ctx, pose, SANTA_MAT, {
      held: () => paintGift(ctx, pose.gift, GIFT_MAT),
    });

    // Oil-canvas linen texture + dramatic Rembrandt golden rim light + warm hearth bounce
    const mask = silMask(ctx, S);
    maskTexture(ctx, mask, pats(ctx).linen, 'multiply', 0.28, [200, 620, 760, 760]);
    maskRim(ctx, mask, LIGHT, 8.5, 'rgba(255, 224, 150, 1)', 0.80, 'screen');
    const imp = impactK(pose, 0.55);
    const impBoost = imp >= 0 ? 1 - imp : 0;
    maskWash(
      ctx,
      mask,
      CH.cx - 18,
      CH.topY - 12,
      350,
      '255,186,92',
      0.36 + impBoost * 0.62,
      'soft-light'
    );

    if (pose.gift.visible && !pose.gift.held) paintGift(ctx, pose.gift, GIFT_MAT);

    drawChimneyFront(ctx);
    // Volumetric diagonal golden shaft sweeping gently over the whole scene
    drawChiaroscuroShaft(ctx, t, impBoost);
    drawImpact(ctx, pose);
    drawGoldenMotes(ctx, t, 1);
    drawGoldenMotes(ctx, t, 2);
    drawForegroundLaurel(ctx, t);
  },

  overlay(ctx, pose) {
    // Subtle woven oil-painting canvas weave + aged museum varnish craquelure across the painting
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = pats(ctx).linen;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = pats(ctx).craq;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.drawImage(museumFrame(), 0, 0);
    impactFlash(ctx, pose, '255,222,148', 0.14, 0.12);
    ctx.globalAlpha = 0.24;
    ctx.drawImage(getTextures().filmGrain, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },
};

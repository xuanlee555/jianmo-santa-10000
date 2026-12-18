// ERA 5: 1985 — 8-bit NES pixel art.
// screenSpace renderer: the whole scene is rasterized on a palette-locked grid where 1 grid pixel
// = 8 screen pixels at the base camera (grid = world * CAM_BASE.s / 8), then blitted through the
// shared camera with nearest-neighbour scaling so world anchors line up with every other era.
// Santa / sack / held gift are rasterized per part with alpha-threshold masks (no blended edge
// colours), integer-offset cel shading, internal contour lines and a 1-px dark outline.

import { W, H, STAGE, roofYAt, clamp } from '../rig.js';
import { CAM_BASE } from '../camera.js';
import { mulberry32 } from '../textures.js';
import { paintSanta, buildSack } from '../santa.js';
import { CHIM } from '../stagegeo.js';
import { makeCanvas } from './part2_common.js';

const G = CAM_BASE.s / 8;
const GW = Math.ceil(W * G);
const GH = Math.ceil(H * G);
const L = { x: 0.62, y: -0.78 };

// ---------------------------------------------------------------------------
// Palette (NES-like)
// ---------------------------------------------------------------------------
const C = {
  K: '#000000', W: '#fcfcfc', LG: '#bcbcbc', DG: '#7c7c7c',
  R: '#d82800', R2: '#881400', R3: '#f85838', R4: '#a81000', R5: '#581000',
  SK: '#fcc4a4', SK2: '#e09070', NO: '#f87858', NO2: '#fcd8c8',
  G1: '#00a800', G2: '#005800', G3: '#58d854', G4: '#b8f818', G5: '#003000',
  Y: '#f8b800', Y2: '#ac7c00', Y3: '#fce0a8', OR: '#fca044',
  BR: '#c84c0c', BR2: '#7c3000', BR3: '#fc9838', BN: '#503000', BN2: '#281800',
  S0: '#06061e', S1: '#0c0c3c', S2: '#141c64', S3: '#1c3090', S4: '#2c4cb8', S5: '#4068d8',
  B1: '#3cbcfc', B2: '#a4e4fc', B3: '#6888fc',
};
const SKY = [C.S0, C.S1, C.S2, C.S3, C.S4, C.S5];

function u32(hex) {
  const n = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0;
}
const U = {};
for (const k of Object.keys(C)) U[k] = u32(C[k]);
const UK = U.K;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((r) => r.map((v) => (v + 0.5) / 16));

// ---------------------------------------------------------------------------
// Grid helpers
// ---------------------------------------------------------------------------
const gx = (x) => x * G;
const gy = (y) => y * G;
const roofG = (x) => roofYAt(x / G) * G; // roof line in grid coords at grid x

function px(g, x, y, col) {
  g.fillStyle = col;
  g.fillRect(x, y, 1, 1);
}
function rect(g, x, y, w, h, col) {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
}
function disc(g, cx, cy, r, col) {
  g.fillStyle = col;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) g.fillRect(x, y, 1, 1);
    }
  }
}

// ---------------------------------------------------------------------------
// Static background (grid coords, cached)
// ---------------------------------------------------------------------------
const MOON = { x: 136, y: 110, r: 10 };
const BADGE = { x0: 66, x1: 124, y0: 66, y1: 84 };
const CITY_WIN = [];
const TOWER_LIGHTS = [];

function inBadge(x, y) {
  return x >= BADGE.x0 && x <= BADGE.x1 && y >= BADGE.y0 && y <= BADGE.y1;
}

function drawPine(g, x, base, h) {
  rect(g, x - 1, base - 3, 2, 3, C.BN);
  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const top = base - 3 - h + t * (h / tiers) * 0.8;
    const th = h / tiers + 3;
    for (let r = 0; r < th; r++) {
      const hw = Math.floor((r + 1) * (0.55 + t * 0.12));
      const y = Math.round(top + r);
      rect(g, x - hw, y, hw * 2, 1, C.G2);
      if (hw > 1) rect(g, x, y, Math.max(1, hw - 1), 1, C.G1);
      if (r === 0 || r === 1) rect(g, x - hw, y, hw * 2, 1, C.W);
      else if (r === th - 1) { px(g, x - hw, y, C.W); px(g, x + hw - 1, y, C.B2); }
    }
  }
  px(g, x - 1, Math.round(base - 4 - h), C.Y);
  px(g, x, Math.round(base - 4 - h), C.Y);
}

let bgCache = null;
function buildBg() {
  const c = makeCanvas(GW, GH);
  const g = c.getContext('2d');
  // Sky: solid bands with short ordered-dither transitions
  for (let y = 0; y < GH; y++) {
    const v = clamp((y - 56) / 150) * 5;
    const i = Math.floor(v);
    const f = clamp((v - i - 0.6) / 0.4);
    for (let x = 0; x < GW; x++) {
      const idx = Math.min(5, i + (BAYER4[y & 3][x & 3] < f ? 1 : 0));
      px(g, x, y, SKY[idx]);
    }
  }
  // dim static stars
  const rnd = mulberry32(1985);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * GW);
    const y = Math.floor(30 + rnd() * 120);
    if (inBadge(x, y) || Math.hypot(x - MOON.x, y - MOON.y) < 16) continue;
    px(g, x, y, rnd() > 0.5 ? C.DG : C.S4);
  }
  // Moon with dithered halo
  for (let y = MOON.y - 15; y <= MOON.y + 15; y++) {
    for (let x = MOON.x - 15; x <= MOON.x + 15; x++) {
      const d = Math.hypot(x + 0.5 - MOON.x, y + 0.5 - MOON.y);
      if (d < 13.5 && d > MOON.r && BAYER4[y & 3][x & 3] < (13.5 - d) / 3.5 * 0.6) px(g, x, y, C.S3);
    }
  }
  disc(g, MOON.x, MOON.y, MOON.r, C.Y3);
  disc(g, MOON.x - 3, MOON.y + 2, 2.2, '#e4c88c');
  disc(g, MOON.x + 4, MOON.y - 3, 1.6, '#e4c88c');
  disc(g, MOON.x + 3, MOON.y + 5, 1.2, '#e4c88c');
  px(g, MOON.x - 5, MOON.y - 5, C.W); px(g, MOON.x - 4, MOON.y - 6, C.W); px(g, MOON.x - 6, MOON.y - 4, C.W);

  // Far snowy mountains (hazy, lit from the moon side)
  const ridge = (x) => 174 + 10 * Math.sin(x * 0.06 + 0.6) + 5 * Math.sin(x * 0.17 + 2) + 2.5 * Math.sin(x * 0.43);
  for (let x = 0; x < GW; x++) {
    const r = Math.round(ridge(x));
    const litFace = ridge(x + 1) < ridge(x - 1) - 0.15;
    for (let y = r; y < 232; y++) {
      const d = y - r;
      let col = litFace ? (d < 10 ? C.B3 : C.S3) : C.S2;
      const cap = Math.max(0, Math.round((180 - r) * 0.7));
      if (d < cap) col = litFace ? C.W : C.B2;
      else if (d === cap && cap > 0) col = (x + y) & 1 ? C.B3 : col;
      if (d === 0 && cap === 0) col = C.S4;
      px(g, x, y, col);
    }
  }
  // Mid city skyline with lit windows & antenna lights
  const cr = mulberry32(1986);
  let x = 0;
  while (x < GW) {
    const w = 5 + Math.floor(cr() * 9);
    const top = 182 + Math.floor(cr() * 16);
    rect(g, x, top, w, 240 - top, C.S1);
    px(g, x, top, C.S2);
    for (let wy = top + 2; wy < 222; wy += 3) {
      for (let wx = x + 1; wx < x + w - 1; wx += 2) {
        if (cr() > 0.55) {
          const col = cr() > 0.3 ? C.Y : C.Y3;
          px(g, wx, wy, col);
          CITY_WIN.push([wx, wy, cr()]);
        }
      }
    }
    if (cr() > 0.75) {
      rect(g, x + Math.floor(w / 2), top - 4, 1, 4, C.S2);
      TOWER_LIGHTS.push([x + Math.floor(w / 2), top - 5]);
    }
    x += w + (cr() > 0.7 ? 1 : 0);
  }
  // Pines along the roof (sides)
  for (const [tx, h] of [[20, 20], [33, 15], [158, 18], [170, 23], [182, 16]]) {
    drawPine(g, tx, Math.round(roofG(tx)) - 1, h);
  }
  // Roof: snow cap + icicles + sheared brick blocks
  for (let x = 0; x < GW; x++) {
    const r = Math.round(roofG(x + 0.5));
    for (let y = r - 2; y < GH; y++) {
      const d = y - r;
      let col;
      if (d < 0) col = C.W;
      else if (d < 3) col = C.W;
      else if (d === 3) col = C.B2;
      else if (d === 4) col = (x + y) & 1 ? C.B2 : C.B1;
      else {
        const by = d - 5;
        const row = Math.floor(by / 8);
        const yy = by % 8;
        const off = (row & 1) * 8;
        const xx = (x + off) % 16;
        if (yy === 7 || xx === 15) col = C.K;
        else if (yy === 0 || xx === 0) col = C.BR3;
        else col = (xx === 14 || yy === 6) ? C.BR2 : C.BR;
      }
      px(g, x, y, col);
    }
    if (x % 5 === 2) {
      const len = 1 + ((x * 7) % 3);
      for (let k = 0; k < len; k++) px(g, x, r + 5 + k, k === len - 1 ? C.B1 : C.B2);
    }
    if ((x * 13) % 7 === 0) px(g, x, r - 3, C.W);
  }
  return c;
}

// ---------------------------------------------------------------------------
// Warp-pipe chimney matching CHIM
// ---------------------------------------------------------------------------
const P = {
  cx: gx(CHIM.cx), cy: gy(CHIM.cy), rx: gx(CHIM.rx), ry: Math.max(2.6, gy(CHIM.ry)),
  ox: gx(CHIM.ox), oy: Math.max(1.6, gy(CHIM.oy)), fb: Math.round(gy(CHIM.faceBottom)),
  bx0: Math.round(gx(CHIM.bodyX0)), bx1: Math.round(gx(CHIM.bodyX0 + CHIM.bodyW)),
};
P.lx0 = Math.round(P.cx - P.rx);
P.lx1 = Math.round(P.cx + P.rx);

function pipeCol(u, flash) {
  // horizontal shading across a cylinder: highlight left, dark right
  let c;
  if (u < 0.07) c = 'G3';
  else if (u < 0.17) c = 'G4';
  else if (u < 0.27) c = 'G3';
  else if (u < 0.7) c = 'G1';
  else if (u < 0.8) c = 'G1d';
  else c = 'G2';
  return flash ? FLASH[c] : c;
}
const FLASH = { G3: 'W', G4: 'W', G1: 'Y3', G1d: 'Y3', G2: 'Y', G5: 'Y2', K: 'K' };

function inEll(x, y, cx, cy, rx, ry) {
  const dx = (x + 0.5 - cx) / rx;
  const dy = (y + 0.5 - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

function pipeTop(g, flash, glow) {
  const { cx, cy, rx, ry, ox, oy } = P;
  for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry) + 1; y++) {
    for (let x = P.lx0 - 1; x <= P.lx1 + 1; x++) {
      if (!inEll(x, y, cx, cy, rx, ry)) continue;
      const edge = !inEll(x - 1, y, cx, cy, rx, ry) || !inEll(x + 1, y, cx, cy, rx, ry) || !inEll(x, y - 1, cx, cy, rx, ry) || !inEll(x, y + 1, cx, cy, rx, ry);
      let col;
      if (edge) col = C.K;
      else if (inEll(x, y, cx, cy, ox, oy)) {
        col = glow > 0 && y >= cy - 0.5 ? (glow > 0.5 ? C.Y : C.OR) : C.K;
        if (!inEll(x, y - 1, cx, cy, ox, oy)) col = flash ? C.Y : C.G5;
      } else col = flash ? C.W : (x < cx - rx * 0.4 ? C.G4 : C.G3);
      px(g, x, y, col);
    }
  }
}

function pipeFront(g, flash) {
  const { cx, cy, rx, ry, ox, oy, fb } = P;
  const col = (name) => C[name === 'G1d' ? 'G1' : name];
  // near half of the top ring (in front of a falling gift)
  for (let y = Math.floor(cy); y <= Math.ceil(cy + ry) + 1; y++) {
    for (let x = P.lx0 - 1; x <= P.lx1 + 1; x++) {
      if (y + 0.5 < cy) continue;
      if (!inEll(x, y, cx, cy, rx, ry) || inEll(x, y, cx, cy, ox, oy)) continue;
      const edge = !inEll(x, y + 1, cx, cy, rx, ry) || !inEll(x - 1, y, cx, cy, rx, ry) || !inEll(x + 1, y, cx, cy, rx, ry);
      const innerEdge = inEll(x, y - 1, cx, cy, ox, oy);
      px(g, x, y, edge || innerEdge ? C.K : (flash ? C.W : C.G3));
    }
  }
  // lip front face
  for (let x = P.lx0; x <= P.lx1; x++) {
    const dx = (x + 0.5 - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const top = Math.ceil(cy + ry * Math.sqrt(1 - dx * dx));
    const u = (x - P.lx0) / (P.lx1 - P.lx0);
    for (let y = top; y <= fb; y++) {
      let name = pipeCol(u, flash);
      if (name === 'G1d' || name === 'Y3') name = (x + y) & 1 ? (flash ? 'Y3' : 'G1') : (flash ? 'Y' : 'G2');
      let c = col(name);
      if (x === P.lx0 || x === P.lx1 || y === fb) c = C.K;
      px(g, x, y, c);
    }
  }
  // body
  for (let x = P.bx0; x <= P.bx1; x++) {
    const u = (x - P.bx0) / (P.bx1 - P.bx0);
    for (let y = fb + 1; y < GH; y++) {
      let name = pipeCol(u, flash);
      if (name === 'G1d' || name === 'Y3') name = (x + y) & 1 ? (flash ? 'Y3' : 'G1') : (flash ? 'Y' : 'G2');
      let c = col(name);
      if (x === P.bx0 || x === P.bx1) c = C.K;
      else if (y === fb + 1) c = flash ? C.Y2 : C.G5;
      px(g, x, y, c);
    }
  }
  // snow blobs on the lip shoulders
  for (const [sx, w] of [[P.lx0 + 1, 8], [P.lx1 - 8, 8]]) {
    for (let k = 0; k < w; k++) {
      const x = sx + k;
      const dx = (x + 0.5 - cx) / rx;
      const top = Math.floor(cy - ry * Math.sqrt(Math.max(0, 1 - dx * dx)));
      const hgt = k === 0 || k === w - 1 ? 1 : 2;
      for (let j = 0; j < hgt; j++) px(g, x, top - j, j === 0 ? C.B2 : C.W);
      if (k > 1 && k < w - 2) px(g, x, top - 2, C.W);
    }
  }
}

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------
function makeQBlock() {
  const s = 12;
  const m = [];
  const glyph = ['.WWWW.', 'WW..WW', '....WW', '...WW.', '..WW..', '......', '..WW..'];
  for (let y = 0; y < s; y++) {
    m.push([]);
    for (let x = 0; x < s; x++) {
      let c = 'OR';
      if (x === 0 || y === 0 || x === s - 1 || y === s - 1) c = 'K';
      else if (x === s - 2 || y === s - 2) c = 'BR2';
      else if (x === 1 || y === 1) c = 'Y3';
      m[y].push(c);
    }
  }
  for (const [x, y] of [[2, 2], [9, 2], [2, 9], [9, 9]]) m[y][x] = 'K';
  for (let gy0 = 0; gy0 < glyph.length; gy0++) {
    for (let gx0 = 0; gx0 < 6; gx0++) {
      if (glyph[gy0][gx0] !== 'W') continue;
      const x = 3 + gx0;
      const y = 2 + gy0;
      if (m[y + 1] && glyph[gy0 + 1]?.[gx0] !== 'W' && m[y + 1][x] !== 'K') m[y + 1][x] = 'BR2';
      if (glyph[gy0][gx0 + 1] !== 'W' && m[y][x + 1] !== 'K') m[y][x + 1] = 'BR2';
    }
  }
  for (let gy0 = 0; gy0 < glyph.length; gy0++) for (let gx0 = 0; gx0 < 6; gx0++) if (glyph[gy0][gx0] === 'W') m[2 + gy0][3 + gx0] = 'W';
  return m;
}
const QBLOCK = makeQBlock();

function drawSprite(g, spr, x0, y0, palMap = null) {
  for (let y = 0; y < spr.length; y++) {
    for (let x = 0; x < spr[y].length; x++) {
      const k = spr[y][x];
      if (k === '.') continue;
      px(g, x0 + x, y0 + y, C[palMap && palMap[k] ? palMap[k] : k]);
    }
  }
}

const FONT3 = {
  '+': ['...', '.W.', 'WWW', '.W.', '...'],
  '0': ['WWW', 'W.W', 'W.W', 'W.W', 'WWW'],
  '1': ['.W.', 'WW.', '.W.', '.W.', 'WWW'],
};
function text3(g, s, x0, y0, col) {
  let x = x0;
  for (const ch of s) {
    const gl = FONT3[ch];
    for (let y = 0; y < 5; y++) for (let k = 0; k < 3; k++) if (gl[y][k] === 'W') { px(g, x + k + 1, y0 + y + 1, C.K); }
    for (let y = 0; y < 5; y++) for (let k = 0; k < 3; k++) if (gl[y][k] === 'W') px(g, x + k, y0 + y, col);
    x += 4;
  }
}

function coin(g, x, y, frame) {
  const w = [5, 3, 1, 3][frame & 3];
  const x0 = Math.round(x - w / 2);
  const y0 = Math.round(y - 4);
  for (let r = 0; r < 8; r++) {
    const ww = (r === 0 || r === 7) && w > 2 ? w - 2 : w;
    const xs = x0 + (w - ww) / 2;
    for (let k = 0; k < ww; k++) {
      let c = C.Y;
      if (ww > 2 && k === 0) c = C.Y3;
      else if (ww > 2 && k === ww - 1) c = C.Y2;
      px(g, xs + k, y0 + r, c);
    }
  }
  if (w >= 3) for (let r = 2; r < 6; r++) px(g, x0 + Math.floor(w / 2), y0 + r, C.Y2);
}

function sparkle(g, x, y, s, col) {
  px(g, x, y, col);
  for (let k = 1; k <= s; k++) {
    px(g, x - k, y, col); px(g, x + k, y, col); px(g, x, y - k, col); px(g, x, y + k, col);
  }
}

// ---------------------------------------------------------------------------
// Palette-locked part rasterizer for Santa / sack
// ---------------------------------------------------------------------------
let maskC = null;
let mctx = null;
let spriteC = null;
let sctx = null;
let outImg = null;
let out32 = null;
let owner = null;
let partIdx = 0;

function ensureBuffers() {
  if (maskC) return;
  maskC = makeCanvas(GW, GH);
  mctx = maskC.getContext('2d', { willReadFrequently: true });
  spriteC = makeCanvas(GW, GH);
  sctx = spriteC.getContext('2d');
  outImg = new ImageData(GW, GH);
  out32 = new Uint32Array(outImg.data.buffer);
  owner = new Int16Array(GW * GH);
}

const SANTA_SLOTS = {
  coat: { fill: 'R', shade: 'R2', light: 'R3' },
  sleeve: { fill: 'R', shade: 'R2', light: 'R3' },
  sleeveBack: { fill: 'R4', shade: 'R5' },
  hat: { fill: 'R', shade: 'R2', light: 'R3' },
  pants: { fill: 'R4', shade: 'R5', light: 'R' },
  pantsBack: { fill: 'R2', shade: 'R5' },
  fur: { fill: 'W', shade: 'LG' },
  furBack: { fill: 'LG', shade: 'DG' },
  beard: { fill: 'W', shade: 'LG' },
  skin: { fill: 'SK', shade: 'SK2' },
  nose: { fill: 'NO', light: 'NO2', so: 1 },
  mouth: { fill: 'R2' },
  eye: { fill: 'K' },
  boot: { fill: 'BN', light: 'Y2', shade: 'BN2' },
  bootTop: { fill: 'BR2', light: 'BN' },
  sole: { fill: 'BN2' },
  mitten: { fill: 'G1', shade: 'G2', light: 'G3' },
  mittenBack: { fill: 'G2', shade: 'G5' },
  belt: { fill: 'BN2' },
  buckle: { fill: 'Y', light: 'Y3', so: 1 },
};
const OUTLINED = new Set(['legFront', 'bootFront', 'torso', 'hat', 'armFront', 'cuffFront', 'mittenFront', 'mittenBack', 'cuffBack', 'legBack']);

function rasterPart(path, clip, c, r, spec, outline) {
  partIdx++;
  const R = r * G * 1.9 + 3;
  const x0 = Math.max(0, Math.floor(c.x * G - R));
  const y0 = Math.max(0, Math.floor(c.y * G - R));
  const x1 = Math.min(GW, Math.ceil(c.x * G + R));
  const y1 = Math.min(GH, Math.ceil(c.y * G + R));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return;
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.clearRect(x0, y0, w, h);
  mctx.setTransform(G, 0, 0, G, 0, 0);
  mctx.save();
  if (clip) mctx.clip(clip);
  if (spec.stroke) {
    mctx.strokeStyle = '#000';
    mctx.lineWidth = spec.stroke;
    mctx.lineCap = 'round';
    mctx.stroke(path);
  } else {
    mctx.fillStyle = '#000';
    mctx.fill(path);
  }
  mctx.restore();
  const d = mctx.getImageData(x0, y0, w, h).data;
  const m = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] >= 110;
  const so = spec.so ?? 2;
  const sx = Math.round(L.x * so);
  const sy = Math.round(L.y * so);
  const fill = U[spec.fill];
  const shade = spec.shade ? U[spec.shade] : 0;
  const light = spec.light ? U[spec.light] : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!m(x, y)) continue;
      const gi = (y0 + y) * GW + (x0 + x);
      let col = fill;
      if (light && !m(x + 1, y - 1)) col = light;
      else if (shade && !m(x - sx, y - sy)) col = shade;
      if (outline) {
        const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
        for (const [nx, ny] of nb) {
          if (m(nx, ny)) continue;
          const X = x0 + nx;
          const Y = y0 + ny;
          if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue;
          const ni = Y * GW + X;
          if (out32[ni] !== 0 && owner[ni] !== partIdx) { col = UK; break; }
        }
      }
      out32[gi] = col;
      owner[gi] = partIdx;
    }
  }
}

function stampSprite(spr, x0, y0) {
  partIdx++;
  for (let y = 0; y < spr.length; y++) {
    for (let x = 0; x < spr[y].length; x++) {
      const X = x0 + x;
      const Y = y0 + y;
      if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue;
      const k = spr[y][x];
      if (k === '.') continue;
      out32[Y * GW + X] = U[k];
      owner[Y * GW + X] = partIdx;
    }
  }
}

const SACK_SLOTS = {
  body: { fill: 'OR', shade: 'BR', light: 'Y3', so: 3 },
  frill: { fill: 'OR', shade: 'BR', light: 'Y3' },
  tie: { fill: 'Y', light: 'Y3', shade: 'Y2', so: 1 },
  patch: { fill: 'R', shade: 'R2', so: 1 },
  folds: { fill: 'BR', stroke: 7 },
};

let eyeInfo = null;
const SANTA_MAT = {
  mode: 'flat',
  slots: SANTA_SLOTS,
  paintPart(ctx, name, part, spec, S) {
    if (name === 'eye') { eyeInfo = part; return true; }
    const clip = part.clip ? S.parts[part.clip].path : null;
    rasterPart(part.path, clip, part.c, part.r || 40, spec, OUTLINED.has(name));
    return true;
  },
};

function heldGiftSprite(pose) {
  const g = pose.gift;
  stampSprite(QBLOCK, Math.round(g.x * G - 6), Math.round((g.y - 6) * G - 6));
}

function renderSantaSprite(pose) {
  ensureBuffers();
  out32.fill(0);
  owner.fill(0);
  partIdx = 0;
  eyeInfo = null;
  // sack
  const sack = buildSack(STAGE.sack.x, roofYAt(STAGE.sack.x) + 12, 1);
  rasterPart(sack.frill.path, null, sack.frill.c, sack.frill.r, SACK_SLOTS.frill, false);
  rasterPart(sack.body.path, null, sack.body.c, sack.body.r, SACK_SLOTS.body, true);
  rasterPart(sack.folds, sack.body.path, sack.body.c, sack.body.r, SACK_SLOTS.folds, false);
  rasterPart(sack.patch.path, sack.body.path, sack.patch.c, sack.patch.r, SACK_SLOTS.patch, true);
  rasterPart(sack.tie.path, null, sack.tie.c, sack.tie.r, SACK_SLOTS.tie, true);
  // Santa (+ held ? block between body and front arm)
  const S = paintSanta(mctx, pose, SANTA_MAT, { held: () => heldGiftSprite(pose) });

  // 1-px dark outline around everything (4-neighbour dilation)
  const add = [];
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x;
      if (out32[i] !== 0) continue;
      if ((x > 0 && out32[i - 1]) || (x < GW - 1 && out32[i + 1]) || (y > 0 && out32[i - GW]) || (y < GH - 1 && out32[i + GW])) add.push(i);
    }
  }
  for (const i of add) out32[i] = UK;

  // Hand-tuned face: bushy white brow over a 1x2 eye (blink / happy ^), rosy cheek pixels
  if (eyeInfo) {
    const ex = Math.round(eyeInfo.c.x * G - 0.5);
    const ey = Math.round(eyeInfo.c.y * G - 0.5);
    const isSkin = (x, y) => { const v = out32[y * GW + x]; return v === U.SK || v === U.SK2; };
    const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < GW && y < GH) out32[y * GW + x] = col; };
    const setSkin = (x, y, col) => { if (x >= 0 && y >= 0 && x < GW && y < GH && isSkin(x, y)) out32[y * GW + x] = col; };
    setSkin(ex - 1, ey - 1, U.W); setSkin(ex, ey - 1, U.W); setSkin(ex + 1, ey - 1, U.W); setSkin(ex + 1, ey - 2, U.W);
    if (eyeInfo.open > 0.15) {
      set(ex, ey, UK); set(ex, ey + 1, UK);
    } else if (eyeInfo.happy > 0.5) {
      set(ex - 1, ey + 1, UK); set(ex, ey, UK); set(ex + 1, ey + 1, UK);
    } else {
      set(ex - 1, ey + 1, UK); set(ex, ey + 1, UK); set(ex + 1, ey + 1, UK);
    }
    setSkin(ex - 2, ey + 3, U.NO); setSkin(ex - 1, ey + 3, U.NO);
  }
  sctx.putImageData(outImg, 0, 0);
  return S;
}

// ---------------------------------------------------------------------------
// Animated layers (grid coords)
// ---------------------------------------------------------------------------
function cloud(g, x, y) {
  const shape = [
    '....WWWW......',
    '..WWWWWWWW.WW.',
    '.WWWWWWWWWWWWW',
    'WWWWWWWWWWWWWW',
    'BBBBWWWWWWBBBB',
    '.BBBBBBBBBBBB.',
  ];
  for (let r = 0; r < shape.length; r++) {
    for (let k = 0; k < shape[r].length; k++) {
      const s = shape[r][k];
      if (s === '.') continue;
      px(g, x + k, y + r, s === 'W' ? C.B3 : C.S3);
    }
  }
  for (let k = 3; k < 9; k++) px(g, x + k, y + 1, C.B2);
}

function drawSnow(g, t, layer) {
  const rnd = mulberry32(5000 + layer);
  const n = [40, 30, 14][layer];
  const sp = [7, 13, 24][layer];
  for (let i = 0; i < n; i++) {
    const bx = rnd() * GW;
    const by = rnd() * GH;
    const s = sp * (0.8 + rnd() * 0.4);
    const x = Math.floor(((bx + Math.sin(t * 0.9 + i) * (1.5 + layer)) % GW + GW) % GW);
    const y = Math.floor(((by + t * s) % GH + GH) % GH);
    if (layer === 0) px(g, x, y, C.B3);
    else if (layer === 1) px(g, x, y, C.W);
    else { rect(g, x, y, 2, 2, C.W); px(g, x + 1, y + 1, C.B2); }
  }
}

function drawAnimatedBg(g, t, beatIndex) {
  // twinkling bright stars
  const rnd = mulberry32(1987);
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(30 + rnd() * 130);
    const y = Math.floor(40 + rnd() * 110);
    if (inBadge(x, y) || Math.hypot(x - MOON.x, y - MOON.y) < 16) continue;
    const ph = (beatIndex + i) % 4;
    if (ph === 0) sparkle(g, x, y, 1, i % 3 ? C.W : C.Y3);
    else if (ph !== 2) px(g, x, y, C.W);
  }
  // drifting clouds (wrap)
  const span = GW + 20;
  cloud(g, Math.floor(((20 + t * 2.2) % span) - 16), 128);
  cloud(g, Math.floor(((120 + t * 1.4) % span) - 16), 150);
  // blinking city windows + tower beacons
  for (let i = 0; i < CITY_WIN.length; i++) {
    const [x, y, r] = CITY_WIN[i];
    if (r < 0.12 && ((beatIndex + i) & 1)) px(g, x, y, C.S1);
  }
  for (const [x, y] of TOWER_LIGHTS) if ((beatIndex & 1) === 0) px(g, x, y, C.R3);
}

function groundShadows(g, pose) {
  const ell = (cxw, cyw, rxw, ryw, dense) => {
    const cx = cxw * G;
    const cy = cyw * G;
    const rx = rxw * G;
    const ry = Math.max(1.2, ryw * G);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (!inEll(x, y, cx, cy, rx, ry)) continue;
        const r = Math.round(roofG(x + 0.5));
        if (y < r - 2 || y > r + 4) continue;
        if (dense || ((x + y) & 1) === 0) px(g, x, y, y > r + 2 ? C.B3 : C.B1);
      }
    }
  };
  const fb = pose.footBack;
  const ff = pose.footFront;
  ell(STAGE.sack.x + 8, roofYAt(STAGE.sack.x) + 12, 96, 12, false);
  ell(pose.hip.x + 4, roofYAt(pose.hip.x) + 12, 110, 12, false);
  ell(fb.x + 10, roofYAt(fb.x) + 12, 56, 9, true);
  const lift = clamp((roofYAt(ff.x) + 10 - ff.y) / 18);
  ell(ff.x + 12, roofYAt(ff.x) + 12, 56 - lift * 14, 9, lift < 0.5);
}

function drawImpact(g, pose, t) {
  const a = pose.impactAge;
  if (a < 0 || a > 0.85) return;
  const cx = P.cx;
  const top = P.cy - P.ry - 1;
  // coins
  const rnd = mulberry32(1988);
  for (let i = 0; i < 9; i++) {
    const ang = -Math.PI / 2 + (rnd() - 0.5) * 1.9;
    const sp = 55 + rnd() * 45;
    const delay = rnd() * 0.08;
    const tt = Math.max(0, a - delay);
    if (tt <= 0) continue;
    const x = cx + (rnd() - 0.5) * 10 + Math.cos(ang) * sp * tt;
    const y = top + Math.sin(ang) * sp * tt + 0.5 * 150 * tt * tt;
    if (a > 0.65 && ((Math.floor(a * 30) + i) & 1)) continue;
    coin(g, x, y, Math.floor(tt * 14 + i));
  }
  // pixel sparkles
  const sr = mulberry32(1989);
  for (let i = 0; i < 8; i++) {
    const d = sr() * 0.3;
    const life = a - d;
    if (life < 0 || life > 0.25) continue;
    const x = Math.round(cx + (sr() - 0.5) * 50);
    const y = Math.round(top - 4 - sr() * 22);
    sparkle(g, x, y, life < 0.12 ? 2 : 1, i % 2 ? C.W : C.Y3);
  }
  // +100 popup
  if (a < 0.8 && !(a > 0.6 && Math.floor(a * 20) & 1)) {
    const y = Math.round(top - 20 - Math.min(1, a / 0.5) * 12);
    text3(g, '+100', Math.round(cx + 4), y, C.W);
  }
}

// ---------------------------------------------------------------------------
// HUD font (screen space overlay)
// ---------------------------------------------------------------------------
const F5 = {
  0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110',
  2: '01110100010000100110010001000011111', 3: '11110000010000101110000010000111110',
  4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
  6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000',
  8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100',
  S: '01111100001000001110000010000111110', A: '01110100011000111111100011000110001',
  N: '10001110011010110011100011000110001', T: '11111001000010000100001000010000100',
  W: '10001100011000110101101011010101010', O: '01110100011000110001100011000101110',
  R: '11110100011000111110101001001010001', L: '10000100001000010000100001000011111',
  D: '11100100101000110001100011001011100', I: '01110001000010000100001000010001110',
  M: '10001110111010110101100011000110001', E: '11111100001000011110100001000011111',
  '-': '00000000000000011111000000000000000', x: '00000100010101000100010101000100000',
  ' ': '00000000000000000000000000000000000',
};
function hudText(ctx, s, x, y, B, col) {
  for (const pass of [0, 1]) {
    ctx.fillStyle = pass === 0 ? 'rgba(0,0,0,0.85)' : col;
    let cx = x;
    for (const ch of s) {
      const gl = F5[ch] || F5[' '];
      for (let i = 0; i < 35; i++) {
        if (gl[i] === '1') ctx.fillRect(cx + (i % 5) * B + (pass ? 0 : B * 0.6), y + Math.floor(i / 5) * B + (pass ? 0 : B * 0.6), B, B);
      }
      cx += 6 * B;
    }
  }
}

let frameC = null;
let fctx = null;
let scanPat = null;

export const PIXEL = {
  screenSpace: true,
  draw(ctx, pose, state, cam) {
    const { t, beatIndex } = state;
    if (!bgCache) bgCache = buildBg();
    if (!frameC) {
      frameC = makeCanvas(GW, GH);
      fctx = frameC.getContext('2d');
    }
    const g = fctx;
    g.imageSmoothingEnabled = false;
    g.drawImage(bgCache, 0, 0);
    drawAnimatedBg(g, t, beatIndex);
    drawSnow(g, t, 0);

    const a = pose.impactAge;
    const flash = a >= 0 && a < 0.1 && Math.floor(a * 60) % 2 === 0;
    const glow = a >= 0 && a < 0.35 ? 1 - a / 0.35 : 0;
    pipeTop(g, flash, glow);
    groundShadows(g, pose);
    renderSantaSprite(pose);
    g.drawImage(spriteC, 0, 0);
    if (pose.gift.visible && !pose.gift.held) {
      drawSprite(g, QBLOCK, Math.round(pose.gift.x * G - 6), Math.round((pose.gift.y - 6) * G - 6));
    }
    pipeFront(g, flash);
    drawImpact(g, pose, t);
    drawSnow(g, t, 1);
    drawSnow(g, t, 2);

    // Blit through the shared camera (grid px -> 8 screen px at base zoom)
    const k = (8 * cam.s) / CAM_BASE.s;
    const ox = Math.round(cam.ax + cam.dx - cam.fx * cam.s);
    const oy = Math.round(cam.ay + cam.dy - cam.fy * cam.s);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frameC, ox, oy, GW * k, GH * k);
    ctx.restore();
  },

  overlay(ctx, pose, state) {
    const { t } = state;
    // CRT scanlines + soft vignette
    if (!scanPat) {
      const pc = makeCanvas(4, 4);
      const pg = pc.getContext('2d');
      pg.fillStyle = 'rgba(0, 0, 10, 0.22)';
      pg.fillRect(0, 3, 4, 1);
      scanPat = ctx.createPattern(pc, 'repeat');
    }
    ctx.save();
    ctx.fillStyle = scanPat;
    ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,20,0.45)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // NES-style HUD
    const n = Math.max(0, Math.floor((t - 1.05) / 2) + 1);
    const score = String(n * 100).padStart(6, '0');
    const B = 5;
    const y0 = 192;
    hudText(ctx, 'SANTA', 64, y0, B, '#fcfcfc');
    hudText(ctx, score, 64, y0 + 44, B, '#fcfcfc');
    // coin icon
    ctx.fillStyle = '#f8b800';
    ctx.fillRect(330 + B, y0 + 44, B * 3, B * 7);
    ctx.fillRect(330, y0 + 44 + B, B * 5, B * 5);
    ctx.fillStyle = '#ac7c00';
    ctx.fillRect(330 + B * 2, y0 + 44 + B * 2, B, B * 3);
    hudText(ctx, 'x' + String(n % 100).padStart(2, '0'), 330 + B * 7, y0 + 44, B, '#fcfcfc');
    hudText(ctx, 'WORLD', 560, y0, B, '#fcfcfc');
    hudText(ctx, '1-985', 560, y0 + 44, B, '#fcfcfc');
    hudText(ctx, 'TIME', 836, y0, B, '#fcfcfc');
    hudText(ctx, String(Math.max(0, 400 - Math.floor(t * 2))).padStart(3, '0'), 846, y0 + 44, B, '#fcfcfc');

    const a = pose.impactAge;
    if (a >= 0 && a < 0.1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.12 * (1 - a / 0.1)})`;
      ctx.fillRect(0, 0, W, H);
    }
  },
};

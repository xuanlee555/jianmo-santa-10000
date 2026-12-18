// Shared high-detail Santa geometry + material painter.
// buildSanta(pose) -> Path2D parts in world space; paintSanta(ctx, pose, mat, opts) paints them
// with era-specific materials (flat / cel / soft shading, outlines, custom per-part hooks).

import { clamp, lerp } from './rig.js';

const PI = Math.PI;
const DEG = 180 / PI;

// ---------------------------------------------------------------------------
// Path helpers
// ---------------------------------------------------------------------------
export function mtx(tx = 0, ty = 0, ang = 0, sx = 1, sy = sx) {
  return new DOMMatrix().translate(tx, ty).rotate(ang * DEG).scale(sx, sy);
}

export function xf(path, m) {
  const p = new Path2D();
  p.addPath(path, m);
  return p;
}

export function shiftPath(path, dx, dy) {
  return xf(path, new DOMMatrix().translate(dx, dy));
}

function tp(m, x, y) {
  const r = m.transformPoint(new DOMPoint(x, y));
  return { x: r.x, y: r.y };
}

// Smooth tapered limb along a quadratic curve that passes exactly through the middle joint.
export function taperChain(a, b, c, wa, wb, wc, N = 20) {
  const qx = 2 * b.x - (a.x + c.x) / 2;
  const qy = 2 * b.y - (a.y + c.y) / 2;
  const L = [];
  const R = [];
  let n0 = 0;
  let n1 = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    const x = u * u * a.x + 2 * u * t * qx + t * t * c.x;
    const y = u * u * a.y + 2 * u * t * qy + t * t * c.y;
    let tx = 2 * u * (qx - a.x) + 2 * t * (c.x - qx);
    let ty = 2 * u * (qy - a.y) + 2 * t * (c.y - qy);
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    const nx = -ty;
    const ny = tx;
    const w = (t < 0.5 ? lerp(wa, wb, t * 2) : lerp(wb, wc, t * 2 - 1)) / 2;
    L.push([x + nx * w, y + ny * w]);
    R.push([x - nx * w, y - ny * w]);
    if (i === 0) n0 = Math.atan2(ny, nx);
    if (i === N) n1 = Math.atan2(ny, nx);
  }
  // Enforce clockwise (screen) winding so all parts union cleanly under nonzero fill
  let area = 0;
  const poly = L.concat(R.slice().reverse());
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    area += x0 * y1 - x1 * y0;
  }
  const p = new Path2D();
  if (area >= 0) {
    p.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i <= N; i++) p.lineTo(L[i][0], L[i][1]);
    p.arc(c.x, c.y, wc / 2, n1, n1 - PI, true);
    for (let i = N; i >= 0; i--) p.lineTo(R[i][0], R[i][1]);
    p.arc(a.x, a.y, wa / 2, n0 + PI, n0, true);
  } else {
    p.moveTo(R[0][0], R[0][1]);
    for (let i = 1; i <= N; i++) p.lineTo(R[i][0], R[i][1]);
    p.arc(c.x, c.y, wc / 2, n1 + PI, n1 + 2 * PI, false);
    for (let i = N; i >= 0; i--) p.lineTo(L[i][0], L[i][1]);
    p.arc(a.x, a.y, wa / 2, n0, n0 + PI, false);
  }
  p.closePath();
  return p;
}

// Append scalloped (fluffy) segments through pts. Contour should run clockwise on screen
// so the bulge (dy, -dx) points outward. `p` must already be at pts[0].
export function bumpThrough(p, pts, bulge) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const mx = (x0 + x1) / 2 + (dy / len) * bulge;
    const my = (y0 + y1) / 2 + (-dx / len) * bulge;
    p.quadraticCurveTo(mx, my, x1, y1);
  }
}

export function fluffCircle(cx, cy, r, bumps = 9, amp = 0.22, phase = 0) {
  const p = new Path2D();
  const pts = [];
  for (let i = 0; i <= bumps; i++) {
    const a = phase + (i / bumps) * PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  p.moveTo(pts[0][0], pts[0][1]);
  bumpThrough(p, pts, r * amp * 1.6);
  p.closePath();
  return p;
}

function fluffEllipse(rx, ry, bumps, bulge) {
  const p = new Path2D();
  const pts = [];
  for (let i = 0; i <= bumps; i++) {
    const a = (i / bumps) * PI * 2;
    pts.push([Math.cos(a) * rx, Math.sin(a) * ry]);
  }
  p.moveTo(pts[0][0], pts[0][1]);
  bumpThrough(p, pts, bulge);
  p.closePath();
  return p;
}

function ellipsePath(cx, cy, rx, ry, rot = 0) {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, 0, PI * 2);
  return p;
}

function rrect(x, y, w, h, r) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

// ---------------------------------------------------------------------------
// Santa geometry
// ---------------------------------------------------------------------------
const TORSO = (() => {
  const p = new Path2D();
  p.moveTo(-30, -166);
  p.bezierCurveTo(-8, -178, 22, -178, 40, -168);
  p.bezierCurveTo(64, -154, 80, -112, 80, -72);
  p.bezierCurveTo(104, -40, 102, 14, 78, 36);
  p.bezierCurveTo(30, 48, -26, 48, -68, 38);
  p.bezierCurveTo(-82, -10, -76, -80, -60, -112);
  p.bezierCurveTo(-52, -140, -46, -160, -30, -166);
  p.closePath();
  return p;
})();

const HEM = (() => {
  const p = new Path2D();
  p.moveTo(-72, 24);
  p.bezierCurveTo(-20, 38, 30, 36, 84, 20);
  p.lineTo(86, 44);
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push([lerp(86, -74, i / 8), lerp(44, 50, i / 8) + (i % 2) * 2]);
  bumpThrough(p, pts, 7);
  p.closePath();
  return p;
})();

const STRIP = (() => {
  const p = new Path2D();
  p.moveTo(28, -162);
  p.quadraticCurveTo(40, -156, 50, -152);
  p.bezierCurveTo(62, -110, 68, -40, 70, 34);
  p.lineTo(46, 38);
  p.bezierCurveTo(44, -40, 40, -110, 28, -162);
  p.closePath();
  return p;
})();

const BELT = rrect(-120, -36, 240, 26, 2);
const BUCKLE = (() => {
  const p = new Path2D();
  p.roundRect(30, -41, 32, 36, 5);
  return p;
})();
const BUCKLE_HOLE = rrect(38, -33, 16, 20, 3);

function buildHead(pose) {
  const f = pose.face || { happy: 0, blink: 0, lookX: 0.5, lookY: 0 };
  const m = mtx(pose.head.x, pose.head.y, pose.headAngle);
  const sway = clamp(pose.hatLag || 0, -0.4, 0.4) * 12;

  const face = ellipsePath(0, 0, 46, 47);
  const ear = ellipsePath(-18, 4, 10, 12);

  // Fluffy beard: smooth jaw line on top, scalloped outer edge (clockwise contour)
  const beard = new Path2D();
  beard.moveTo(-36, -24);
  beard.bezierCurveTo(-24, 4, -6, 22, 14, 24);
  beard.quadraticCurveTo(36, 27, 58, 24);
  beard.lineTo(66, 34);
  const bpts = [
    [66, 34], [67 + sway * 0.2, 58], [58 + sway * 0.5, 82], [40 + sway * 0.8, 104], [16 + sway, 118],
    [-6 + sway, 116], [-26 + sway * 0.7, 100], [-41 + sway * 0.4, 76], [-49, 46], [-48, 14], [-42, -12], [-36, -24],
  ];
  bumpThrough(beard, bpts, 7);
  beard.closePath();

  // Inner beard curl lines (for strokes / hatching)
  const beardCurls = new Path2D();
  beardCurls.moveTo(-26, 34); beardCurls.quadraticCurveTo(-18, 58, -4 + sway * 0.6, 74);
  beardCurls.moveTo(8, 44); beardCurls.quadraticCurveTo(14, 70, 12 + sway * 0.8, 96);
  beardCurls.moveTo(38, 46); beardCurls.quadraticCurveTo(44, 64, 34 + sway * 0.6, 84);

  // Mustache (two puffy lobes curling outward)
  const mustache = new Path2D();
  mustache.moveTo(26, 14);
  mustache.bezierCurveTo(40, 8, 56, 8, 66, 2);
  mustache.bezierCurveTo(76, -2, 80, 10, 74, 18);
  bumpThrough(mustache, [[74, 18], [62, 28], [46, 31], [28, 28]], 4);
  mustache.closePath();
  mustache.moveTo(-6, 14);
  mustache.bezierCurveTo(4, 12, 18, 14, 30, 16);
  bumpThrough(mustache, [[30, 16], [26, 30], [10, 32], [-4, 26]], 4);
  mustache.closePath();

  const mouth = ellipsePath(34, 36, 11, 8 * f.happy + 0.01);
  const cheek = ellipsePath(14, 12, 14, 11);
  const nose = ellipsePath(44, 6, 12.5, 11.5);

  const browLift = -3 * f.happy;
  const brow = xf(fluffEllipse(15, 6.5, 6, 2.5), mtx(21, -19 + browLift, -0.14));

  // Fur hat brim (fluffy capsule)
  const brim = new Path2D();
  {
    const pts = [];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const a = PI + (i / n) * PI * 2;
      pts.push([-2 + Math.cos(a) * 60, -40 + Math.sin(a) * 16]);
    }
    brim.moveTo(pts[0][0], pts[0][1]);
    bumpThrough(brim, pts, 5);
    brim.closePath();
  }

  // Eye
  const eyeC = { x: 22 + f.lookX * 2.4, y: -6 + f.lookY * 1.8 };
  const open = clamp(1 - Math.max(f.blink, f.happy));

  return {
    m,
    face: xf(face, m),
    ear: xf(ear, m),
    beard: xf(beard, m),
    beardCurls: xf(beardCurls, m),
    mustache: xf(mustache, m),
    mouth: xf(mouth, m),
    cheek: xf(cheek, m),
    nose: xf(nose, m),
    brow: xf(brow, m),
    brim: xf(brim, m),
    eye: { c: tp(m, eyeC.x, eyeC.y), open, happy: f.happy, ang: pose.headAngle, rx: 5.6, ry: 8.2 },
    centers: {
      face: tp(m, 0, 0), beard: tp(m, 8, 62), mustache: tp(m, 40, 20), brim: tp(m, -2, -40), nose: tp(m, 44, 6),
    },
  };
}

function buildArm(shoulder, elbow, hand, widths) {
  const dx = hand.x - elbow.x;
  const dy = hand.y - elbow.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const ang = Math.atan2(uy, ux);
  const wrist = { x: hand.x - ux * 18, y: hand.y - uy * 18 };
  const sleeve = taperChain(shoulder, elbow, wrist, widths[0], widths[1], widths[2]);
  const cuff = xf(fluffEllipse(11, 22, 8, 3), mtx(wrist.x, wrist.y, ang));
  const mitten = new Path2D();
  mitten.ellipse(5, 1, 20, 17, 0, 0, PI * 2);
  mitten.ellipse(1, -15, 8, 10.5, -0.5, 0, PI * 2);
  const mit = xf(mitten, mtx(hand.x, hand.y, ang));
  return { sleeve, cuff, mitten: mit, wrist, ang };
}

function buildLeg(hipJ, knee, foot, tilt) {
  const ankle = { x: foot.x, y: foot.y - 22 };
  const leg = taperChain(hipJ, knee, ankle, 62, 50, 42);
  const bm = mtx(foot.x, foot.y, tilt);
  const boot = new Path2D();
  boot.moveTo(-21, -42);
  boot.lineTo(19, -42);
  boot.lineTo(21, -12);
  boot.bezierCurveTo(34, -12, 50, -6, 50, 4);
  boot.quadraticCurveTo(50, 14, 38, 14);
  boot.lineTo(-22, 14);
  boot.quadraticCurveTo(-28, 14, -27, 4);
  boot.closePath();
  const bootTop = rrect(-25, -50, 50, 16, 6);
  const sole = rrect(-27, 8, 78, 7, 3);
  return {
    leg,
    boot: xf(boot, bm),
    bootTop: xf(bootTop, bm),
    sole: xf(sole, bm),
    bootC: tp(bm, 8, -8),
  };
}

export function buildSanta(pose) {
  const tm = mtx(pose.hip.x, pose.hip.y, pose.lean);
  const head = buildHead(pose);

  const armB = buildArm(pose.shoulderBack, pose.elbowBack, pose.handBack, [44, 38, 34]);
  const armF = buildArm(pose.shoulderFront, pose.elbowFront, pose.handFront, [48, 41, 36]);
  const legB = buildLeg({ x: pose.hip.x - 18, y: pose.hip.y + 8 }, pose.kneeBack, pose.footBack, 0);
  const legF = buildLeg({ x: pose.hip.x + 20, y: pose.hip.y + 8 }, pose.kneeFront, pose.footFront, -0.32 * (pose.tiptoe || 0));

  const hat = taperChain(pose.hatBase, pose.hatMid, pose.hatTip, 98, 58, 16);
  const pompom = fluffCircle(pose.hatTip.x, pose.hatTip.y, 21, 9, 0.2, (pose.hatLag || 0) * 2);

  const torso = xf(TORSO, tm);

  const parts = {
    legBack: { path: legB.leg, c: pose.kneeBack, r: 70 },
    bootBack: { path: legB.boot, c: legB.bootC, r: 34 },
    bootTopBack: { path: legB.bootTop, c: legB.bootC, r: 26 },
    soleBack: { path: legB.sole, c: legB.bootC, r: 30 },
    armBack: { path: armB.sleeve, c: pose.elbowBack, r: 70 },
    cuffBack: { path: armB.cuff, c: armB.wrist, r: 22 },
    mittenBack: { path: armB.mitten, c: pose.handBack, r: 20 },
    legFront: { path: legF.leg, c: pose.kneeFront, r: 70 },
    bootFront: { path: legF.boot, c: legF.bootC, r: 34 },
    bootTopFront: { path: legF.bootTop, c: legF.bootC, r: 26 },
    soleFront: { path: legF.sole, c: legF.bootC, r: 30 },
    torso: { path: torso, c: tp(tm, 10, -76), r: 105 },
    strip: { path: xf(STRIP, tm), c: tp(tm, 52, -70), r: 80, clip: 'torso' },
    belt: { path: xf(BELT, tm), c: tp(tm, 0, -23), r: 90, clip: 'torso' },
    buckle: { path: xf(BUCKLE, tm), c: tp(tm, 46, -23), r: 18 },
    buckleHole: { path: xf(BUCKLE_HOLE, tm), c: tp(tm, 46, -23), r: 10 },
    hem: { path: xf(HEM, tm), c: tp(tm, 5, 18), r: 80 },
    ear: { path: head.ear, c: head.centers.face, r: 12 },
    face: { path: head.face, c: head.centers.face, r: 46 },
    cheek: { path: head.cheek, c: head.centers.face, r: 14 },
    mouth: { path: head.mouth, c: head.centers.mustache, r: 10 },
    beard: { path: head.beard, c: head.centers.beard, r: 70 },
    mustache: { path: head.mustache, c: head.centers.mustache, r: 36 },
    nose: { path: head.nose, c: head.centers.nose, r: 12 },
    brow: { path: head.brow, c: head.centers.face, r: 15 },
    hat: { path: hat, c: pose.hatMid, r: 70 },
    brim: { path: head.brim, c: head.centers.brim, r: 60 },
    pompom: { path: pompom, c: pose.hatTip, r: 21 },
    armFront: { path: armF.sleeve, c: pose.elbowFront, r: 70 },
    cuffFront: { path: armF.cuff, c: armF.wrist, r: 22 },
    mittenFront: { path: armF.mitten, c: pose.handFront, r: 20 },
  };

  const silhouette = new Path2D();
  for (const k of Object.keys(parts)) if (!parts[k].clip) silhouette.addPath(parts[k].path);

  return { parts, silhouette, eye: head.eye, beardCurls: head.beardCurls, headM: head.m, torsoM: tm };
}

// Paint order: [part, material slot]
export const SANTA_ORDER = [
  ['legBack', 'pantsBack'], ['bootBack', 'boot'], ['soleBack', 'sole'], ['bootTopBack', 'bootTop'],
  ['armBack', 'sleeveBack'], ['cuffBack', 'furBack'], ['mittenBack', 'mittenBack'],
  ['legFront', 'pants'], ['bootFront', 'boot'], ['soleFront', 'sole'], ['bootTopFront', 'bootTop'],
  ['torso', 'coat'], ['strip', 'fur'], ['belt', 'belt'], ['buckle', 'buckle'], ['buckleHole', 'belt'], ['hem', 'fur'],
  ['hat', 'hat'], ['ear', 'skin'], ['face', 'skin'], ['cheek', 'cheek'], ['mouth', 'mouth'], ['beard', 'beard'], ['mustache', 'beard'],
  ['nose', 'nose'], ['EYE', 'eye'], ['brow', 'beard'], ['brim', 'fur'], ['pompom', 'fur'],
  ['HELD', null],
  ['armFront', 'sleeve'], ['cuffFront', 'fur'], ['mittenFront', 'mitten'],
];

const SLOT_FALLBACK = {
  pantsBack: 'pants', sleeveBack: 'sleeve', furBack: 'fur', mittenBack: 'mitten',
  sleeve: 'coat', hat: 'coat', beard: 'fur', sole: 'boot', bootTop: 'boot',
};

export function resolveSlot(mat, slot) {
  let s = slot;
  for (let i = 0; i < 4 && s; i++) {
    if (mat.slots[s]) return mat.slots[s];
    s = SLOT_FALLBACK[s];
  }
  return null;
}

// ---------------------------------------------------------------------------
// Generic shaded part painter
// ---------------------------------------------------------------------------
export function paintPath(ctx, path, spec, mat, info = {}, clipPath = null) {
  if (!spec) return;
  const mode = spec.mode || mat.mode || 'flat';
  const L = mat.light || { x: 0.6, y: -0.8 };
  const so = spec.shadeOff ?? mat.shadeOff ?? 12;
  const lo = spec.lightOff ?? mat.lightOff ?? 6;
  ctx.save();
  if (clipPath) ctx.clip(clipPath);
  if (spec.alpha != null) ctx.globalAlpha *= spec.alpha;

  if (spec.fill) {
    if (mode === 'cel' && (spec.shade || spec.light)) {
      ctx.save();
      ctx.clip(path);
      if (spec.light) {
        ctx.fillStyle = spec.light;
        ctx.fill(path);
        ctx.save();
        ctx.clip(shiftPath(path, -L.x * lo, -L.y * lo));
      }
      if (spec.shade) {
        ctx.fillStyle = spec.shade;
        ctx.fill(path);
        ctx.fillStyle = spec.fill;
        ctx.fill(shiftPath(path, L.x * so, L.y * so));
      } else {
        ctx.fillStyle = spec.fill;
        ctx.fill(path);
      }
      if (spec.light) ctx.restore();
      ctx.restore();
    } else if (mode === 'soft' && (spec.shade || spec.light)) {
      ctx.save();
      ctx.clip(path);
      if (spec.shade) {
        ctx.fillStyle = spec.shade;
        ctx.fill(path);
        ctx.filter = `blur(${spec.blur ?? mat.blur ?? 7}px)`;
        ctx.fillStyle = spec.fill;
        ctx.fill(shiftPath(path, L.x * so, L.y * so));
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = spec.fill;
        ctx.fill(path);
      }
      if (spec.light && info.c) {
        const r = info.r || 40;
        const g = ctx.createLinearGradient(info.c.x + L.x * r, info.c.y + L.y * r, info.c.x - L.x * r * 0.2, info.c.y - L.y * r * 0.2);
        g.addColorStop(0, spec.light);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fill(path);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = spec.fill;
      ctx.fill(path);
    }
  }

  const line = spec.line !== undefined ? spec.line : mat.line;
  const lw = spec.lineW ?? mat.lineW ?? 0;
  if (line && lw > 0) {
    ctx.strokeStyle = line;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(path);
  }
  ctx.restore();
}

function paintEye(ctx, eye, spec, mat) {
  const color = (spec && spec.fill) || '#1d1412';
  ctx.save();
  ctx.translate(eye.c.x, eye.c.y);
  ctx.rotate(eye.ang);
  if (eye.open > 0.15) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, eye.rx, eye.ry * eye.open, 0, 0, PI * 2);
    ctx.fill();
    if (spec && spec.glint !== false) {
      ctx.fillStyle = (spec && spec.glint) || '#ffffff';
      ctx.beginPath();
      ctx.arc(1.8, -2.8 * eye.open, 2.1, 0, PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = (spec && spec.lineW) || 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (eye.happy > 0.5) {
      ctx.moveTo(-7, 3); ctx.quadraticCurveTo(0, -8, 7, 3); // ^ happy squint
    } else {
      ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, 4, 6, 0); // closed blink
    }
    ctx.stroke();
  }
  ctx.restore();
}

// mat: { slots: {coat, sleeve, pants, fur, beard, skin, cheek, nose, mouth, eye, boot, sole, bootTop,
//        mitten, belt, buckle, ...}, mode, light, shadeOff, lightOff, blur, line, lineW,
//        paintPart(ctx, name, part, spec, S) -> true if handled, afterPart(ctx, name, part, S) }
// opts: { held: () => void (draws the held gift between body and front arm), skip: Set }
export function paintSanta(ctx, pose, mat, opts = {}) {
  const S = buildSanta(pose);
  for (const [name, slot] of SANTA_ORDER) {
    if (name === 'HELD') {
      if (opts.held && pose.gift && pose.gift.visible && pose.gift.held) opts.held();
      continue;
    }
    if (opts.skip && opts.skip.has(name)) continue;
    if (name === 'EYE') {
      const spec = resolveSlot(mat, 'eye');
      if (mat.paintPart && mat.paintPart(ctx, 'eye', S.eye, spec, S)) continue;
      paintEye(ctx, S.eye, spec, mat);
      continue;
    }
    if (name === 'mouth' && (!pose.face || pose.face.happy < 0.05)) continue;
    const part = S.parts[name];
    const spec = resolveSlot(mat, slot);
    if (!spec) continue;
    if (mat.paintPart && mat.paintPart(ctx, name, part, spec, S)) {
      if (mat.afterPart) mat.afterPart(ctx, name, part, S);
      continue;
    }
    const clip = part.clip ? S.parts[part.clip].path : null;
    paintPath(ctx, part.path, spec, mat, part, clip);
    if (mat.afterPart) mat.afterPart(ctx, name, part, S);
  }
  return S;
}

// ---------------------------------------------------------------------------
// Gift (3/4 view box with ribbon & bow), local coords centered on the box
// ---------------------------------------------------------------------------
const GIFT_LOCAL = (() => {
  const front = rrect(-36, -22, 64, 52, 4);
  const top = new Path2D();
  top.moveTo(-36, -22); top.lineTo(-22, -36); top.lineTo(42, -36); top.lineTo(28, -22); top.closePath();
  const side = new Path2D();
  side.moveTo(28, -22); side.lineTo(42, -36); side.lineTo(42, 16); side.lineTo(28, 30); side.closePath();
  const ribbon = new Path2D();
  ribbon.rect(-11, -22, 14, 52);           // front vertical
  ribbon.rect(-36, -2, 64, 13);            // front horizontal
  ribbon.moveTo(-11, -22); ribbon.lineTo(3, -36 + 0); ribbon.lineTo(17, -36); ribbon.lineTo(3, -22); ribbon.closePath(); // top band
  ribbon.moveTo(28, -2); ribbon.lineTo(42, -16); ribbon.lineTo(42, -3); ribbon.lineTo(28, 11); ribbon.closePath(); // side band
  const bow = new Path2D();
  bow.moveTo(4, -32);
  bow.bezierCurveTo(-14, -56, -30, -40, -12, -32);
  bow.closePath();
  bow.moveTo(6, -32);
  bow.bezierCurveTo(22, -58, 40, -44, 20, -32);
  bow.closePath();
  bow.ellipse(5, -33, 6, 5, 0, 0, PI * 2);
  return { front, top, side, ribbon, bow };
})();

export function buildGift(g) {
  const m = mtx(g.x, g.y, g.rot, g.scale);
  return {
    m,
    front: { path: xf(GIFT_LOCAL.front, m), c: tp(m, -4, 4), r: 34 },
    top: { path: xf(GIFT_LOCAL.top, m), c: tp(m, 3, -29), r: 30 },
    side: { path: xf(GIFT_LOCAL.side, m), c: tp(m, 35, -3), r: 22 },
    ribbon: { path: xf(GIFT_LOCAL.ribbon, m), c: tp(m, -4, 4), r: 34 },
    bow: { path: xf(GIFT_LOCAL.bow, m), c: tp(m, 5, -40), r: 20 },
  };
}

// gmat: { slots: { box, boxTop, boxSide, ribbon, bow }, mode, line, lineW, light, paintPart? }
export function paintGift(ctx, gift, gmat) {
  if (!gift || !gift.visible || gift.scale <= 0.01) return null;
  const G = buildGift(gift);
  const order = [['front', 'box'], ['top', 'boxTop'], ['side', 'boxSide'], ['ribbon', 'ribbon'], ['bow', 'bow']];
  for (const [name, slot] of order) {
    const spec = gmat.slots[slot] || gmat.slots.box;
    if (gmat.paintPart && gmat.paintPart(ctx, name, G[name], spec, G)) continue;
    paintPath(ctx, G[name].path, spec, gmat, G[name]);
  }
  return G;
}

// ---------------------------------------------------------------------------
// Gift sack (tied neck, frill top, soft folds)
// ---------------------------------------------------------------------------
export function buildSack(cx, baseY, s = 1) {
  const body = new Path2D();
  body.moveTo(cx - 60 * s, baseY);
  body.bezierCurveTo(cx - 104 * s, baseY - 20 * s, cx - 100 * s, baseY - 118 * s, cx - 26 * s, baseY - 144 * s);
  body.lineTo(cx + 12 * s, baseY - 144 * s);
  body.bezierCurveTo(cx + 92 * s, baseY - 124 * s, cx + 100 * s, baseY - 18 * s, cx + 60 * s, baseY);
  body.quadraticCurveTo(cx, baseY + 8 * s, cx - 60 * s, baseY);
  body.closePath();

  const frill = new Path2D();
  frill.moveTo(cx - 24 * s, baseY - 150 * s);
  bumpThrough(frill, [
    [cx - 24 * s, baseY - 150 * s], [cx - 46 * s, baseY - 178 * s], [cx - 20 * s, baseY - 190 * s],
    [cx + 2 * s, baseY - 182 * s], [cx + 28 * s, baseY - 192 * s], [cx + 30 * s, baseY - 166 * s], [cx + 12 * s, baseY - 150 * s],
  ], 5 * s);
  frill.closePath();

  const tie = new Path2D();
  tie.roundRect(cx - 34 * s, baseY - 156 * s, 54 * s, 16 * s, 6 * s);

  const folds = new Path2D();
  folds.moveTo(cx - 20 * s, baseY - 136 * s); folds.quadraticCurveTo(cx - 52 * s, baseY - 80 * s, cx - 40 * s, baseY - 18 * s);
  folds.moveTo(cx + 4 * s, baseY - 136 * s); folds.quadraticCurveTo(cx + 10 * s, baseY - 70 * s, cx + 24 * s, baseY - 22 * s);
  folds.moveTo(cx - 60 * s, baseY - 60 * s); folds.quadraticCurveTo(cx - 30 * s, baseY - 50 * s, cx - 8 * s, baseY - 62 * s);

  const patch = new Path2D();
  patch.roundRect(cx + 22 * s, baseY - 74 * s, 34 * s, 30 * s, 5 * s);

  return {
    body: { path: body, c: { x: cx, y: baseY - 70 * s }, r: 90 * s },
    frill: { path: frill, c: { x: cx, y: baseY - 170 * s }, r: 30 * s },
    tie: { path: tie, c: { x: cx - 7 * s, y: baseY - 148 * s }, r: 26 * s },
    patch: { path: patch, c: { x: cx + 39 * s, y: baseY - 59 * s }, r: 18 * s },
    folds,
  };
}

// smat: { slots: { body, frill, tie, patch }, fold: {color, width}, mode, line, lineW, light }
export function paintSack(ctx, sack, smat) {
  paintPath(ctx, sack.frill.path, smat.slots.frill || smat.slots.body, smat, sack.frill);
  paintPath(ctx, sack.body.path, smat.slots.body, smat, sack.body);
  if (smat.slots.patch) paintPath(ctx, sack.patch.path, smat.slots.patch, smat, sack.patch, sack.body.path);
  if (smat.fold) {
    ctx.save();
    ctx.clip(sack.body.path);
    ctx.strokeStyle = smat.fold.color;
    ctx.lineWidth = smat.fold.width;
    ctx.lineCap = 'round';
    ctx.stroke(sack.folds);
    ctx.restore();
  }
  paintPath(ctx, sack.tie.path, smat.slots.tie || smat.slots.body, smat, sack.tie);
}

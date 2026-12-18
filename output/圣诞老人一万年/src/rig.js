// Shared 9:16 world coordinates, 120 BPM era timeline, and articulated 2D Santa rig.
// Every era consumes the exact same pose & anchors so era transitions lock pixel-for-pixel.
// World space is 1080x1920; the camera (camera.js) frames it ~1.38x tighter on screen.

export const W = 1080;
export const H = 1920;

export const BPM = 120;
export const BEAT = 60 / BPM;       // 0.5 s
export const BAR = BEAT * 4;        // 2.0 s = one complete gift-drop cycle
export const DURATION = 47.0;       // 94 beats (18 eras + accelerating finale + epilogue)

// Gift lands in the chimney exactly here (bar time 1.05 s, music impact SFX at 1.06 s)
export const IMPACT_PHASE = 0.525;
const HITSTOP_END = 0.56;           // ~2 frames freeze on impact for punch

// Locked stage anchors (shared across all 8 eras)
export const STAGE = {
  roofLeftY: 1320,
  roofRightY: 1235,
  santaFoot: { x: 468, y: 1278 },
  sack: { x: 292, y: 1294 },
  chimney: {
    cx: 762,
    topY: 1098,
    outerW: 242,
    rimW: 284,
    rimH: 54,
    innerW: 164,
    bottomY: H,
  },
};

// World rectangle that is (at least) visible through the camera at any time.
// Keep hero background elements (moons, windows, landmarks) inside this band.
export const VIEW = { x0: 150, x1: 945, y0: 300, y1: 1760 };

export const ERAS = [
  { id: 0,  key: 'cave',        year: 'BC 8000', name: '石器岩画',     en: 'STONE AGE',      accent: '#d97b38', bg: '#22140d' },
  { id: 1,  key: 'egypt',       year: 'BC 2500', name: '古埃及壁画',   en: 'ANCIENT EGYPT',  accent: '#e2b548', bg: '#21190f' },
  { id: 2,  key: 'greece',      year: 'BC 500',  name: '古希腊陶瓶',   en: 'GREEK POTTERY',  accent: '#d66032', bg: '#16100d' },
  { id: 3,  key: 'dunhuang',    year: 'AD 750',  name: '盛唐敦煌',     en: 'TANG DUNHUANG',  accent: '#3ca396', bg: '#152534' },
  { id: 4,  key: 'songink',     year: 'AD 1100', name: '宋代水墨',     en: 'SONG INK WASH',  accent: '#b8322a', bg: '#e6e1d3', light: true },
  { id: 5,  key: 'gothic',      year: 'AD 1350', name: '哥特彩窗',     en: 'STAINED GLASS',  accent: '#d93848', bg: '#0c1026' },
  { id: 6,  key: 'renaissance', year: 'AD 1510', name: '文艺复兴油画', en: 'RENAISSANCE',    accent: '#d4a246', bg: '#1a110b' },
  { id: 7,  key: 'ukiyoe',      year: 'AD 1830', name: '江户浮世绘',   en: 'EDO UKIYO-E',    accent: '#2864a8', bg: '#e7dcc5', light: true },
  { id: 8,  key: 'victorian',   year: 'AD 1880', name: '维多利亚版画', en: 'VICTORIAN INK',  accent: '#a8282c', bg: '#ece3d0', light: true },
  { id: 9,  key: 'starry',      year: 'AD 1889', name: '印象派星夜',   en: 'IMPRESSIONISM',  accent: '#f0c846', bg: '#0d1a38' },
  { id: 10, key: 'rubberhose',  year: '1928',    name: '复古黑白卡通', en: '1928 CARTOON',   accent: '#d8d2c4', bg: '#181818', light: true },
  { id: 11, key: 'popart',      year: '1962',    name: '波普漫画',     en: 'POP ART COMIC',  accent: '#ff3b30', bg: '#ffe338', light: true },
  { id: 12, key: 'pixel',       year: '1985',    name: '8-bit 像素',   en: '8-BIT ARCADE',   accent: '#39d353', bg: '#101840' },
  { id: 13, key: 'anime90s',    year: '1995',    name: '日漫赛璐璐',   en: '90S CEL ANIME',  accent: '#ff6ba8', bg: '#12132e' },
  { id: 14, key: 'papercut',    year: '2008',    name: '立体剪纸书',   en: 'PAPER POP-UP',   accent: '#d93636', bg: '#f2eadc', light: true },
  { id: 15, key: 'modern',      year: '2026',    name: '现代绘本',     en: 'WINTER BOOK',    accent: '#e04248', bg: '#0f1c38' },
  { id: 16, key: 'cyber',       year: 'AD 3026', name: '赛博全息',     en: 'CYBER 3026',     accent: '#00f0ff', bg: '#09071a', flashRgb: '0,242,255' },
  { id: 17, key: 'cosmic',      year: 'AD 9999', name: '宇宙星云',     en: 'COSMIC NEBULA',  accent: '#b47cff', bg: '#060314', flashRgb: '180,140,255' },
];

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { const u = clamp(k); return u * u * (3 - 2 * u); };
export const smoother = (k) => { const u = clamp(k); return u * u * u * (u * (u * 6 - 15) + 10); };
export const easeOutBack = (k) => { const u = clamp(k); const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
export const easeOutCubic = (k) => 1 - Math.pow(1 - clamp(k), 3);

export function roofYAt(x) {
  return lerp(STAGE.roofLeftY, STAGE.roofRightY, x / W);
}

export function timelineAt(tRaw, forcedEra = -1) {
  const t = Math.max(0, tRaw);
  let era = 0;
  let prevEra = -1;
  let eraStart = 0;
  let isFinale = false;
  let epilogue = 0;
  let transDur = 0.2;

  if (forcedEra >= 0 && forcedEra < ERAS.length) {
    era = forcedEra;
    eraStart = 0;
  } else if (t < 4.0) {
    era = 0; eraStart = 0.0;
  } else if (t < 38.0) {
    const idx = Math.floor((t - 4.0) / 2.0);
    era = 1 + idx;
    prevEra = era - 1;
    eraStart = 4.0 + idx * 2.0;
  } else if (t < 41.0) {
    // Finale phase 1: 6 beats (0.5 s each) cycling eras 0..5
    const b = Math.min(5, Math.floor((t - 38.0) / BEAT));
    era = b;
    prevEra = b === 0 ? 17 : b - 1;
    eraStart = 38.0 + b * BEAT;
    isFinale = true;
    transDur = 0.12;
  } else if (t < 44.0) {
    // Finale phase 2: double-time 12 eighth-notes (0.25 s each) blitzing eras 6..17!
    const step = BEAT * 0.5;
    const b = Math.min(11, Math.floor((t - 41.0) / step));
    era = 6 + b;
    prevEra = 5 + b;
    eraStart = 41.0 + b * step;
    isFinale = true;
    transDur = 0.08;
  } else {
    era = 15; // Cozy 2026 Modern epilogue
    prevEra = 17;
    eraStart = 44.0;
    epilogue = clamp((t - 44.0) / 1.4);
    transDur = 0.32;
  }

  const eraAge = Math.max(0, t - eraStart);
  const transK = (forcedEra < 0 && eraStart > 0) ? clamp(eraAge / transDur) : 1;
  const switchFlash = (forcedEra < 0 && eraStart > 0) ? Math.max(0, 1 - eraAge / 0.12) : 0;
  const beatIndex = Math.floor(t / BEAT);
  const beatFrac = (t % BEAT) / BEAT;
  const cyclePhase = (t % BAR) / BAR;

  const openingTitleAlpha = forcedEra >= 0 ? 0
    : smooth((t - 0.18) / 0.55) * (1 - smooth((t - 3.10) / 0.65));
  const blackAlpha = forcedEra >= 0 ? 0 : smoother((t - 44.85) / 0.65);
  const endTextAlpha = forcedEra >= 0 ? 0
    : smooth((t - 45.45) / 0.55) * (1 - smooth((t - 46.72) / 0.28));

  return {
    t, era, prevEra, forced: forcedEra >= 0, eraMeta: ERAS[era], eraStart, eraAge, transK, transDur, switchFlash,
    beatIndex, beatFrac, cyclePhase, isFinale, epilogue,
    openingTitleAlpha, blackAlpha, endTextAlpha,
  };
}

function solveIK(ax, ay, bx, by, l1, l2, flip = 1) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.max(1e-3, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mx = ax + (a * dx) / d;
  const my = ay + (a * dy) / d;
  return { x: mx + (flip * h * -dy) / d, y: my + (flip * h * dx) / d };
}

// Compute the unified articulated Santa skeleton + gift trajectory for cyclePhase in [0, 1)
export function computePose(phaseRaw, t, epilogue = 0) {
  const ch = STAGE.chimney;
  const foot = STAGE.santaFoot;

  // Hitstop: body freezes for ~2 frames right on impact, gift/FX keep real time
  const phase = (epilogue <= 0 && phaseRaw >= IMPACT_PHASE && phaseRaw < HITSTOP_END) ? IMPACT_PHASE : phaseRaw;

  let lean = 0;
  let crouch = 0;
  let tiptoe = 0;
  let headTilt = 0;
  let nod = 0;
  let handTargetX = 650;
  let handTargetY = 1020;
  let backHandX = 600;
  let backHandY = 1035;
  let hatLag = 0;
  let lookX = 0.6;
  let lookY = 0.1;
  let held = true;

  const mouthY = ch.topY + 12;
  let gift = { x: ch.cx, y: 985, rot: 0, scale: 1, visible: true, inChimney: false, held: true };

  if (epilogue > 0) {
    // Cozy warm ending: Santa stands upright beside chimney and waves with a natural bent elbow
    const k = smoother(epilogue);
    lean = lerp(0.08, -0.04, k);
    crouch = lerp(10, 0, k);
    headTilt = lerp(0.05, -0.12, k);
    const wave = Math.sin(t * 9.5);
    handTargetX = 590 + 28 * wave;
    handTargetY = 912 + 10 * Math.cos(t * 9.5);
    backHandX = 430;
    backHandY = 1110;
    hatLag = -0.14 * wave;
    lookX = 0.25; lookY = -0.2;
    held = false;
    gift = { x: ch.cx, y: ch.topY + 180, rot: 0, scale: 0, visible: false, inChimney: true, held: false };
  } else if (phase < 0.26) {
    // 1. Reach into sack and hoist the gift up to chest height
    const k = smoother(phase / 0.26);
    lean = lerp(0.06, -0.14, Math.sin(k * Math.PI)) + lerp(0, 0.10, k);
    crouch = 20 * Math.sin(k * Math.PI);
    headTilt = lerp(0.20, -0.08, k);
    hatLag = lerp(0.22, -0.26, k);
    const arcY = -40 * Math.sin(k * Math.PI);
    handTargetX = lerp(352, 650, k);
    handTargetY = lerp(1132, 982, k) + arcY;
    backHandX = lerp(330, 610, k);
    backHandY = lerp(1146, 996, k) + arcY * 0.85;
    lookX = lerp(-0.4, 0.7, k); lookY = lerp(0.8, 0.1, k);
    gift.x = handTargetX + 28;
    gift.y = handTargetY - 10;
    gift.rot = lerp(-0.32, 0.08, k);
    gift.scale = lerp(0.84, 1.0, easeOutBack(clamp(k * 1.4)));
  } else if (phase < 0.46) {
    // 2. Lean in on tiptoe and aim over the chimney mouth (tiny hover before release)
    const k = smoother((phase - 0.26) / 0.20);
    const hover = phase > 0.40 ? Math.sin(((phase - 0.40) / 0.06) * Math.PI) * 10 : 0;
    lean = lerp(0.10, 0.34, k);
    crouch = lerp(0, 18, k);
    tiptoe = k;
    headTilt = lerp(-0.08, 0.20, k);
    hatLag = lerp(-0.26, -0.02, k);
    handTargetX = lerp(650, ch.cx - 32, k);
    handTargetY = 982 - hover;
    backHandX = lerp(610, ch.cx - 58, k);
    backHandY = lerp(996, 998, k) - hover;
    lookX = 0.8; lookY = lerp(0.1, 0.9, k);
    gift.x = lerp(678, ch.cx, k);
    gift.y = 972 - hover;
    gift.rot = lerp(0.08, -0.04, k) + hover * 0.008;
  } else if (phase < 0.74) {
    // 3. Release -> gift drops straight in -> impact on beat -> happy recoil
    const kRel = clamp((phase - 0.46) / (IMPACT_PHASE - 0.46));
    const kAfter = clamp((phase - IMPACT_PHASE) / (0.74 - IMPACT_PHASE));
    const ks = smoother(kAfter);
    const recoil = Math.sin(clamp(kAfter * 2.0) * Math.PI);
    held = false;
    lean = lerp(0.34, 0.38, smooth(kRel)) - 0.10 * recoil + 0.04 * ks;
    crouch = lerp(18, 8, ks);
    tiptoe = lerp(1.0, 0.65, ks);
    headTilt = lerp(0.20, 0.06, ks) - 0.08 * recoil;
    hatLag = lerp(-0.02, 0.30, ks);
    // Hands spring open upward on release, then settle
    const open = Math.sin(clamp(kRel * 1.0 + kAfter * 1.4) * Math.PI);
    handTargetX = ch.cx - 32 - 10 * smooth(kRel) - 30 * ks;
    handTargetY = 982 - 26 * open + 36 * ks;
    backHandX = ch.cx - 58 - 14 * smooth(kRel) - 38 * ks;
    backHandY = 998 - 20 * open + 44 * ks;
    lookX = 0.7; lookY = lerp(0.9, 0.3, ks);

    // Gift falls on real (non-hitstop) time
    const fall = clamp((phaseRaw - 0.46) / (0.60 - 0.46));
    gift.held = false;
    gift.x = ch.cx + Math.sin(fall * Math.PI) * 4;
    gift.y = 972 + 300 * fall * fall;
    gift.rot = -0.04 + 0.45 * fall;
    gift.inChimney = gift.y > mouthY - 10;
    gift.visible = fall < 0.99;
  } else {
    // 4. Satisfied nod, then return to the sack for the next present
    const k = (phase - 0.74) / 0.26;
    const ret = smoother(clamp((k - 0.52) / 0.48));
    nod = (1 - ret) * Math.sin(clamp(k / 0.55) * Math.PI * 2) * 0.16;
    lean = lerp(0.32, 0.06, ret);
    crouch = lerp(8, 0, ret);
    tiptoe = lerp(0.65, 0, ret);
    headTilt = lerp(0.06, 0.20, ret) + nod;
    hatLag = lerp(0.30, 0.22, ret) + nod * 1.4;
    handTargetX = lerp(ch.cx - 72, 352, ret);
    handTargetY = lerp(1018, 1132, ret);
    backHandX = lerp(ch.cx - 110, 330, ret);
    backHandY = lerp(1042, 1146, ret);
    lookX = lerp(0.5, -0.4, ret); lookY = lerp(0.2, 0.8, ret);
    held = false;
    gift.visible = false;
    gift.inChimney = true;
    gift.held = false;
  }

  // Impact timing (real time, unaffected by hitstop)
  let impactAge = -1;
  let burstPhase = 0;
  if (epilogue <= 0 && phaseRaw >= IMPACT_PHASE) {
    impactAge = (phaseRaw - IMPACT_PHASE) * BAR;
    if (phaseRaw <= 0.97) burstPhase = clamp((phaseRaw - IMPACT_PHASE) / (0.97 - IMPACT_PHASE));
  }

  // Facial expression
  let happy = 0;
  if (epilogue > 0) happy = smooth(epilogue * 2);
  else happy = smooth((phaseRaw - 0.53) / 0.05) * (1 - smooth((phaseRaw - 0.86) / 0.08));
  const blinkT = (t + 0.37) % 2.9;
  const blink = happy > 0.5 ? 0 : (blinkT < 0.11 ? Math.sin((blinkT / 0.11) * Math.PI) : 0);

  // Foot anchors on sloped roof
  const footBack = { x: foot.x - 46, y: roofYAt(foot.x - 46) + 10 };
  const footFront = { x: foot.x + 62, y: roofYAt(foot.x + 62) + 10 - tiptoe * 18 };

  const hip = {
    x: foot.x + 8 + lean * 74,
    y: foot.y - 140 + crouch,
  };

  const spineLen = 148;
  const chest = {
    x: hip.x + Math.sin(lean) * spineLen,
    y: hip.y - Math.cos(lean) * spineLen,
  };
  const belly = {
    x: lerp(hip.x, chest.x, 0.42) + Math.cos(lean) * 44,
    y: lerp(hip.y, chest.y, 0.42) + Math.sin(lean) * 44,
  };
  const neck = {
    x: chest.x + Math.sin(lean + 0.06) * 40,
    y: chest.y - Math.cos(lean + 0.06) * 40,
  };
  const headAngle = lean * 0.6 + headTilt;
  const head = {
    x: neck.x + Math.sin(headAngle) * 42,
    y: neck.y - Math.cos(headAngle) * 42,
  };

  // Hat: tapered cone flowing back from the brim, lagging behind head motion
  const hatBase = {
    x: head.x + Math.sin(headAngle) * 40 - Math.cos(headAngle) * 4,
    y: head.y - Math.cos(headAngle) * 40 - Math.sin(headAngle) * 4,
  };
  const hatDir = headAngle - 0.62 + hatLag;
  const hatMid = {
    x: hatBase.x + Math.sin(hatDir) * 64,
    y: hatBase.y - Math.cos(hatDir) * 64,
  };
  const hatTip = {
    x: hatMid.x + Math.sin(hatDir - 0.9 + hatLag * 1.25) * 66,
    y: hatMid.y - Math.cos(hatDir - 0.9 + hatLag * 1.25) * 66,
  };
  const beardMid = {
    x: head.x + Math.cos(headAngle) * 28 + Math.sin(headAngle) * 22,
    y: head.y + Math.sin(headAngle) * 28 + Math.cos(headAngle) * 42,
  };
  const beardTip = {
    x: beardMid.x + Math.cos(headAngle) * 14 + hatLag * 22,
    y: beardMid.y + 52,
  };

  const shoulderFront = { x: chest.x - 6, y: chest.y + 20 };
  const shoulderBack = { x: chest.x + 26, y: chest.y + 12 };
  const handFront = { x: handTargetX, y: handTargetY };
  const handBack = { x: backHandX, y: backHandY };

  const elbowFront = solveIK(shoulderFront.x, shoulderFront.y, handFront.x, handFront.y, 100, 98, 1);
  const elbowBack = solveIK(shoulderBack.x, shoulderBack.y, handBack.x, handBack.y, 96, 94, 1);

  const kneeBack = solveIK(hip.x - 18, hip.y + 8, footBack.x, footBack.y - 22, 80, 78, -1);
  const kneeFront = solveIK(hip.x + 20, hip.y + 8, footFront.x, footFront.y - 22, 82, 80, -1);

  return {
    phase, phaseRaw, lean, headAngle, tiptoe, nod, epilogue, hatLag,
    footBack, footFront, kneeBack, kneeFront,
    hip, belly, chest, neck, head,
    hatBase, hatMid, hatTip, beardMid, beardTip,
    shoulderFront, shoulderBack, elbowFront, elbowBack, handFront, handBack,
    gift, held, burstPhase, impactAge,
    face: { happy, blink, lookX, lookY },
  };
}

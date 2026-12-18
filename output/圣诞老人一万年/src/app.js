// Main entry point: renders all 8 art-history eras through a shared camera on the 1080x1920 stage,
// with era-specific beat-locked transitions, opening title, black end card, interactive dock,
// and deterministic headless frame stepping via window.__santa.

import { W, H, DURATION, ERAS, timelineAt, computePose, clamp, easeOutCubic } from './rig.js';
import { cameraAt, applyCamera, toScreen } from './camera.js';
import { getTextures, roundRectPath, mulberry32 } from './textures.js';
import { drawCave, drawEgypt, drawDunhuang, drawGothic } from './eras/part1.js';
import { drawVictorian, drawPixel, drawCyber } from './eras/part2.js';
import { drawGreece, drawSongInk, drawRenaissance } from './eras/part3.js';
import { drawUkiyoe, drawStarry, drawRubberhose, drawPopArt } from './eras/part4.js';
import { drawAnime90s, drawPapercut, drawCosmic } from './eras/part5.js';
import { MODERN } from './eras/modern.js';
import { createWebAudio } from './audio.js';

// Each renderer is either a legacy function(ctx, pose, state, cam) drawing in world space, or an object:
//   { draw(ctx, pose, state, cam), overlay?(ctx, pose, state, cam), screenSpace?: bool }
// screenSpace renderers receive an un-transformed ctx and must apply the camera themselves.
const RENDERERS = [
  drawCave,        //  0: BC 8000  石器岩画
  drawEgypt,       //  1: BC 2500  古埃及壁画
  drawGreece,      //  2: BC 500   古希腊陶瓶
  drawDunhuang,    //  3: AD 750   盛唐敦煌
  drawSongInk,     //  4: AD 1100  宋代水墨
  drawGothic,      //  5: AD 1350  哥特彩窗
  drawRenaissance, //  6: AD 1510  文艺复兴油画
  drawUkiyoe,      //  7: AD 1830  江户浮世绘
  drawVictorian,   //  8: AD 1880  维多利亚版画
  drawStarry,      //  9: AD 1889  印象派星夜
  drawRubberhose,  // 10: 1928     复古黑白卡通
  drawPopArt,      // 11: 1962     波普漫画
  drawPixel,       // 12: 1985     8-bit 像素
  drawAnime90s,    // 13: 1995     日漫赛璐璐
  drawPapercut,    // 14: 2008     立体剪纸书
  MODERN,          // 15: 2026     现代绘本
  drawCyber,       // 16: AD 3026  赛博全息
  drawCosmic,      // 17: AD 9999  宇宙星云
];

// Transition style used when cutting INTO each era (18 entries)
const TRANSITIONS = [
  'wipe', 'wipe', 'iris', 'iris-ink', 'iris-ink', 'iris',
  'wipe', 'wipe', 'iris-ink', 'iris-ink', 'iris', 'wipe',
  'pixels', 'wipe', 'iris', 'iris', 'glitch', 'iris',
];

const params = new URLSearchParams(location.search);
const CLEAN = params.has('clean');
const FILM = params.has('film');
const MANUAL = params.has('manual');
const NO_TITLE = params.has('notitle');

if (CLEAN || FILM) document.body.classList.add('clean');

const canvas = document.querySelector('#stage');
const ctx = canvas.getContext('2d');
const audio = createWebAudio();

const prevCanvas = document.createElement('canvas');
prevCanvas.width = W;
prevCanvas.height = H;
const prevCtx = prevCanvas.getContext('2d');

getTextures();

let playing = !MANUAL;
let forcedEra = params.has('era') ? Math.max(0, Math.min(ERAS.length - 1, Number(params.get('era')))) : -1;
let clock = 0;
let lastNow = performance.now();

function renderScene(c, eraIdx, state, pose, cam) {
  const R = RENDERERS[eraIdx];
  const st = { ...state, era: eraIdx, eraMeta: ERAS[eraIdx] };
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = ERAS[eraIdx].bg;
  c.fillRect(0, 0, W, H);
  if (typeof R === 'function') {
    c.save(); applyCamera(c, cam); R(c, pose, st, cam); c.restore();
  } else {
    if (R.screenSpace) R.draw(c, pose, st, cam);
    else { c.save(); applyCamera(c, cam); R.draw(c, pose, st, cam); c.restore(); }
    if (R.overlay) { c.save(); R.overlay(c, pose, st, cam); c.restore(); }
  }
  c.restore();
}

// ---- Transition masks: draw the PREVIOUS era over the new one where it has not been revealed yet ----
function noisyCirclePath(cx, cy, r, amp, seed) {
  const p = new Path2D();
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + amp * (Math.sin(a * 5 + seed) * 0.5 + Math.sin(a * 11 + seed * 2.3) * 0.3 + Math.sin(a * 23 + seed * 0.7) * 0.2));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

function compositeTransition(state, cam) {
  const type = TRANSITIONS[state.era];
  const k = easeOutCubic(state.transK);
  const mouth = toScreen(cam, 762, 1110);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  if (type === 'iris' || type === 'iris-ink') {
    const maxR = Math.hypot(Math.max(mouth.x, W - mouth.x), Math.max(mouth.y, H - mouth.y)) * 1.15;
    const r = 30 + maxR * k;
    const inner = type === 'iris-ink' ? noisyCirclePath(mouth.x, mouth.y, r, 0.12, state.era * 1.7) : (() => { const p = new Path2D(); p.arc(mouth.x, mouth.y, r, 0, Math.PI * 2); return p; })();
    const mask = new Path2D();
    mask.rect(0, 0, W, H);
    mask.addPath(inner);
    ctx.save();
    ctx.clip(mask, 'evenodd');
    ctx.drawImage(prevCanvas, 0, 0);
    ctx.restore();
    ctx.lineWidth = 10 * (1 - k) + 2;
    ctx.strokeStyle = `${ERAS[state.era].accent}`;
    ctx.globalAlpha = 0.85 * (1 - k);
    ctx.stroke(inner);
  } else if (type === 'wipe') {
    // Diagonal band sweeping smoothly left-to-right across the full transition duration
    const slant = H * 0.42;
    const edge = -slant + (W + slant + 40) * k;
    const p = new Path2D();
    p.moveTo(edge, H);
    p.lineTo(edge + slant, 0);
    p.lineTo(W + slant + 40, 0);
    p.lineTo(W + slant + 40, H);
    p.closePath();
    ctx.save();
    ctx.clip(p);
    ctx.drawImage(prevCanvas, 0, 0);
    ctx.restore();
    ctx.strokeStyle = ERAS[state.era].accent;
    ctx.globalAlpha = 0.9 * (1 - k);
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(edge, H);
    ctx.lineTo(edge + slant, 0);
    ctx.stroke();
  } else if (type === 'pixels') {
    const cell = 60;
    const cols = Math.ceil(W / cell);
    const rows = Math.ceil(H / cell);
    const rnd = mulberry32(1985);
    const p = new Path2D();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cxp = x * cell + cell / 2;
        const cyp = y * cell + cell / 2;
        const d = Math.hypot(cxp - mouth.x, cyp - mouth.y) / 1500;
        const th = d * 0.7 + rnd() * 0.3;
        if (th > k) p.rect(x * cell, y * cell, cell, cell);
      }
    }
    ctx.save();
    ctx.clip(p);
    ctx.drawImage(prevCanvas, 0, 0);
    ctx.restore();
  } else if (type === 'glitch') {
    const rnd = mulberry32(3026 + Math.floor(state.t * 60));
    let y = 0;
    while (y < H) {
      const h = 18 + Math.floor(rnd() * 90);
      const th = rnd();
      if (th > k) {
        const off = (rnd() - 0.5) * 120 * (1 - k);
        ctx.drawImage(prevCanvas, 0, y, W, h, off, y, W, h);
      } else if (rnd() < 0.25 * (1 - k)) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,242,255,0.18)' : 'rgba(255,42,133,0.18)';
        ctx.fillRect(0, y, W, h);
        ctx.globalCompositeOperation = 'source-over';
      }
      y += h;
    }
  }
  ctx.restore();
}

// Minimal era stamp at top center
function drawEraBadge(state) {
  if (state.blackAlpha > 0.85 || NO_TITLE) return;
  const meta = state.eraMeta;
  const isLightPaper = Boolean(meta.light);
  const pop = state.switchFlash > 0 ? 1 + 0.08 * state.switchFlash : 1;
  ctx.save();
  ctx.globalAlpha = 1 - state.blackAlpha;
  const bx = W * 0.5;
  const by = 132;
  ctx.translate(bx, by);
  ctx.scale(pop, pop);
  const bw = state.isFinale ? 430 : 390;
  const bh = 62;
  ctx.fillStyle = isLightPaper ? 'rgba(30, 24, 20, 0.84)' : 'rgba(10, 10, 16, 0.55)';
  ctx.strokeStyle = isLightPaper ? 'rgba(30, 24, 20, 0.35)' : `${meta.accent}99`;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 31);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 28px "PingFang SC", system-ui, sans-serif';
  ctx.fillText(`${meta.year}  ·  ${meta.name}`, 0, 1);
  ctx.restore();
}

function drawOpeningTitle(alpha) {
  if (alpha <= 0.005 || NO_TITLE) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const g = ctx.createRadialGradient(W * 0.5, 300, 20, W * 0.5, 300, 440);
  g.addColorStop(0, 'rgba(12, 6, 4, 0.6)');
  g.addColorStop(1, 'rgba(12, 6, 4, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 160, W, 300);
  ctx.font = '700 66px "PingFang SC", "Songti SC", serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillText('一万年了', W * 0.5 + 3, 262 + 3);
  ctx.fillText('圣诞老人还在送礼物', W * 0.5 + 3, 350 + 3);
  ctx.fillStyle = '#fff5e0';
  ctx.fillText('一万年了', W * 0.5, 262);
  ctx.fillStyle = '#ffd584';
  ctx.fillText('圣诞老人还在送礼物', W * 0.5, 350);
  ctx.restore();
}

function drawEndCard(blackAlpha, textAlpha) {
  if (blackAlpha <= 0.001) return;
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${blackAlpha.toFixed(4)})`;
  ctx.fillRect(0, 0, W, H);
  if (textAlpha > 0.005) {
    ctx.globalAlpha = textAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8c474';
    ctx.font = '300 48px "Georgia", "Times New Roman", serif';
    ctx.fillText('Merry Christmas', W * 0.5, H * 0.46);
    ctx.strokeStyle = 'rgba(232, 196, 116, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - 90, H * 0.505);
    ctx.lineTo(W * 0.5 + 90, H * 0.505);
    ctx.stroke();
    ctx.fillStyle = '#e8e8ee';
    ctx.font = '300 36px "PingFang SC", system-ui, sans-serif';
    ctx.fillText('制作人：@丙丙大王', W * 0.5, H * 0.555);
  }
  ctx.restore();
}

let activePill = -1;
const pillEls = [];

function renderFrame(t) {
  clock = t;
  const state = timelineAt(t, forcedEra);
  const pose = computePose(state.cyclePhase, t, state.epilogue);
  const cam = cameraAt(state, pose);

  renderScene(ctx, state.era, state, pose, cam);

  if (state.transK < 1 && state.prevEra >= 0) {
    renderScene(prevCtx, state.prevEra, state, pose, cam);
    compositeTransition(state, cam);
  }

  // Subtle warm/accent flash on the cut
  if (state.switchFlash > 0) {
    const rgb = state.eraMeta.flashRgb || '255,248,232';
    ctx.save();
    ctx.fillStyle = `rgba(${rgb}, ${(state.switchFlash * 0.11).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  drawEraBadge(state);
  drawOpeningTitle(state.openingTitleAlpha);
  drawEndCard(state.blackAlpha, state.endTextAlpha);

  if (!CLEAN && state.era !== activePill) {
    activePill = state.era;
    pillEls.forEach((el, idx) => el.classList.toggle('active', idx === activePill));
    if (pillEls[activePill] && pillEls[activePill].scrollIntoView) {
      pillEls[activePill].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }
  return state;
}

// ---- Interactive bottom Era Dock ----
const pillsWrap = document.querySelector('#era-pills');
const btnPlay = document.querySelector('#btn-play');
const btnMode = document.querySelector('#btn-mode');
const btnSound = document.querySelector('#btn-sound');

if (pillsWrap) {
  ERAS.forEach((meta, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill';
    b.innerHTML = `<span>${meta.year}</span>${meta.name}`;
    b.addEventListener('click', () => {
      forcedEra = idx;
      if (btnMode) btnMode.textContent = '锁定时代';
      renderFrame(clock);
    });
    pillsWrap.appendChild(b);
    pillEls.push(b);
  });
}

if (btnPlay) {
  btnPlay.addEventListener('click', () => {
    playing = !playing;
    btnPlay.textContent = playing ? '暂停' : '播放';
    lastNow = performance.now();
  });
}

if (btnMode) {
  btnMode.addEventListener('click', () => {
    if (forcedEra >= 0) {
      forcedEra = -1;
      clock = 0;
      btnMode.textContent = '自动穿越';
    } else {
      forcedEra = activePill >= 0 ? activePill : 0;
      btnMode.textContent = '锁定时代';
    }
    renderFrame(clock);
  });
}

if (btnSound) {
  btnSound.addEventListener('click', () => {
    const on = audio.toggle();
    btnSound.textContent = on ? '声音：开' : '声音：关';
    btnSound.classList.toggle('on', on);
  });
}

addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    playing = !playing;
    if (btnPlay) btnPlay.textContent = playing ? '暂停' : '播放';
    lastNow = performance.now();
  } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    const cur = forcedEra >= 0 ? forcedEra : Math.max(0, activePill);
    forcedEra = (cur + (e.code === 'ArrowRight' ? 1 : ERAS.length - 1)) % ERAS.length;
    if (btnMode) btnMode.textContent = '锁定时代';
    renderFrame(clock);
  }
});

function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  if (playing && !MANUAL) {
    clock = (clock + dt) % DURATION;
    renderFrame(clock);
    audio.tick(clock, forcedEra);
  }
  requestAnimationFrame(loop);
}

renderFrame(0);
document.body.classList.add('ready');
requestAnimationFrame(loop);

// Deterministic capture & QA hook
window.__santa = {
  ready: () => document.body.classList.contains('ready'),
  duration: DURATION,
  eras: ERAS,
  frame(t = 0) {
    playing = false;
    const st = renderFrame(t);
    return { t, era: st.era, year: st.eraMeta.year, name: st.eraMeta.name, cyclePhase: st.cyclePhase };
  },
  setEra(idx) {
    forcedEra = idx;
    return this.frame(clock);
  },
  state() {
    return timelineAt(clock, forcedEra);
  },
};

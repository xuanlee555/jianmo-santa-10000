// Lightweight real-time Web Audio 120 BPM 18-era-morphing Christmas music engine for the interactive HTML.
// Mirrors the public-domain Jingle Bells motif & 18-era instrumentation in scripts/make_music.py.

import { BPM, timelineAt } from './rig.js';

const MIDI = (n) => 440 * Math.pow(2, (n - 69) / 12);

const BAR_PATTERNS = [
  [64, 64, 64, 0,  64, 64, 64, 0],  // E E E - E E E -
  [64, 67, 60, 62, 64, 0,  0,  0],  // E G C D E - - -
  [65, 65, 65, 65, 65, 64, 64, 64], // F F F F F E E E
  [64, 62, 62, 64, 62, 0,  67, 0],  // E D D E D - G -
];
const BASS_NOTES = [48, 48, 53, 43]; // C3, C3, F3, G2

// Per-era timbre profile across all 18 eras (0..17)
const ERA_PROFILES = [
  { wave: 'sine',     cutoff: 1900, oct: 0,  att: 0.025 }, // 0  Cave bone flute
  { wave: 'triangle', cutoff: 2600, oct: 0,  att: 0.008 }, // 1  Egypt harp
  { wave: 'triangle', cutoff: 3400, oct: 0,  att: 0.006 }, // 2  Greece lyre
  { wave: 'triangle', cutoff: 3200, oct: 0,  att: 0.006 }, // 3  Dunhuang pipa
  { wave: 'sine',     cutoff: 2100, oct: 0,  att: 0.022 }, // 4  Song guqin/xiao
  { wave: 'sawtooth', cutoff: 1900, oct: 0,  att: 0.035 }, // 5  Gothic organ
  { wave: 'sawtooth', cutoff: 3800, oct: 0,  att: 0.004 }, // 6  Renaissance harpsichord
  { wave: 'sawtooth', cutoff: 3100, oct: 0,  att: 0.004 }, // 7  Ukiyo-e shamisen
  { wave: 'sine',     cutoff: 5200, oct: 12, att: 0.003 }, // 8  Victorian music box
  { wave: 'triangle', cutoff: 2600, oct: 0,  att: 0.025 }, // 9  Starry strings
  { wave: 'triangle', cutoff: 3400, oct: 0,  att: 0.006 }, // 10 1928 honky-tonk
  { wave: 'sawtooth', cutoff: 3500, oct: 0,  att: 0.006 }, // 11 1962 surf guitar
  { wave: 'square',   cutoff: 4800, oct: 12, att: 0.004 }, // 12 1985 8-bit NES
  { wave: 'sine',     cutoff: 4200, oct: 0,  att: 0.008 }, // 13 1995 City Pop DX7 EP
  { wave: 'sine',     cutoff: 3000, oct: 12, att: 0.004 }, // 14 2008 marimba/glock
  { wave: 'triangle', cutoff: 2700, oct: 0,  att: 0.010 }, // 15 2026 felt piano
  { wave: 'sawtooth', cutoff: 4000, oct: 12, att: 0.008 }, // 16 3026 cyber synthwave
  { wave: 'sine',     cutoff: 4800, oct: 12, att: 0.030 }, // 17 9999 cosmic shimmer
];

export function createWebAudio() {
  let ctx = null;
  let master = null;
  let enabled = false;
  let lastStep = -1;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.28;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function playNote(freq, dur, era, vol = 0.30, isBass = false) {
    if (!ctx || !enabled || freq <= 0) return;
    const now = ctx.currentTime;
    const prof = ERA_PROFILES[era] || ERA_PROFILES[15];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = isBass ? (era === 12 ? 'triangle' : 'sine') : prof.wave;
    osc.frequency.setValueAtTime(freq, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isBass ? 900 : prof.cutoff;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + (isBass ? 0.01 : prof.att));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter).connect(g).connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function playSlideWhistle() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function playDropFx(era) {
    if (!ctx || !enabled) return;
    if (era === 12) {
      playNote(MIDI(83), 0.09, 12, 0.24);
      setTimeout(() => playNote(MIDI(88), 0.22, 12, 0.24), 75);
    } else if (era === 10) {
      playSlideWhistle();
    } else if (era === 16 || era === 17) {
      playNote(MIDI(84), 0.18, era, 0.20);
      setTimeout(() => playNote(MIDI(91), 0.28, era, 0.18), 65);
    } else {
      const n = era === 0 ? 55 : era === 3 || era === 4 ? 79 : era === 11 ? 72 : 84;
      playNote(MIDI(n), 0.26, era, 0.20);
    }
  }

  return {
    get enabled() { return enabled; },
    toggle() {
      if (!ensure()) return false;
      enabled = !enabled;
      lastStep = -1;
      return enabled;
    },
    tick(t, forcedEra = -1) {
      if (!enabled || !ctx) return;
      const step = Math.floor(t / (60 / BPM / 2));
      if (step === lastStep) return;
      lastStep = step;

      const st = timelineAt(t, forcedEra);
      if (st.blackAlpha > 0.5) return;

      const bar = Math.floor(step / 8);
      const sub = step % 8;
      const pat = BAR_PATTERNS[bar % BAR_PATTERNS.length];
      const note = pat[sub];

      if (st.epilogue > 0) {
        if (sub === 0) {
          playNote(MIDI(60), 1.6, 15, 0.20);
          playNote(MIDI(64), 1.6, 15, 0.17);
          playNote(MIDI(67), 1.6, 15, 0.17);
          playNote(MIDI(72), 1.8, 15, 0.15);
        }
        return;
      }

      const prof = ERA_PROFILES[st.era] || ERA_PROFILES[15];
      if (note > 0) {
        const pitch = st.era === 1 && note === 65 ? 66 : note;
        playNote(MIDI(pitch + prof.oct), 0.24, st.era, 0.25);
      }
      if (sub === 0 || sub === 4) {
        playNote(MIDI(BASS_NOTES[bar % BASS_NOTES.length]), 0.38, st.era, 0.22, true);
      }
      if (sub === 4) playDropFx(st.era);
    },
  };
}

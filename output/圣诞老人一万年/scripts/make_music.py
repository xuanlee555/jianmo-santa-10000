"""Synthesize a 47.0-second 120 BPM 18-era-morphing Christmas score for `一万年了，圣诞老人还在送礼物` (48 kHz WAV).

Synced frame-accurately to src/rig.js (120 BPM -> 0.5 s/beat, 0.25 s/eighth, 2.0 s/bar):
   0.0 -  4.0 s (Bars 0-1) : Era  0  BC 8000  Stone Age    — Tribal hand drums + breathy bone flute
   4.0 -  6.0 s (Bar 2)    : Era  1  BC 2500  Egypt        — Desert harp (Phrygian tint) + frame drum
   6.0 -  8.0 s (Bar 3)    : Era  2  BC 500   Greece       — Bright Attic lyre/kithara + open fifth
   8.0 - 10.0 s (Bar 4)    : Era  3  AD 750   Dunhuang     — Tang pipa/guzheng + bronze chime
  10.0 - 12.0 s (Bar 5)    : Era  4  AD 1100  Song Ink     — Mellow guqin + breathy bamboo xiao
  12.0 - 14.0 s (Bar 6)    : Era  5  AD 1350  Gothic       — Cathedral pipe organ + church bell
  14.0 - 16.0 s (Bar 7)    : Era  6  AD 1510  Renaissance  — Crisp harpsichord + warm lute
  16.0 - 18.0 s (Bar 8)    : Era  7  AD 1830  Ukiyo-e      — Snappy shamisen + wooden hyoshigi clack
  18.0 - 20.0 s (Bar 9)    : Era  8  AD 1880  Victorian    — Crystalline music box + pizzicato bass
  20.0 - 22.0 s (Bar 10)   : Era  9  AD 1889  Starry Night — Shimmering romantic strings + starry harp
  22.0 - 24.0 s (Bar 11)   : Era 10  1928     Rubberhose   — Honky-tonk swing piano + cartoon slide whistle!
  24.0 - 26.0 s (Bar 12)   : Era 11  1962     Pop Art      — Surf-rock electric guitar + POW! chord hit
  26.0 - 28.0 s (Bar 13)   : Era 12  1985     8-bit NES    — 25% pulse lead + tri bass + B5->E6 coin SFX
  28.0 - 30.0 s (Bar 14)   : Era 13  1995     90s Anime    — City Pop DX7 FM electric piano + sparkle chime
  30.0 - 32.0 s (Bar 15)   : Era 14  2008     Papercut     — Warm wooden marimba + storybook glockenspiel
  32.0 - 34.0 s (Bar 16)   : Era 15  2026     Picture Book — Warm felt piano + bright stereo sleigh bells
  34.0 - 36.0 s (Bar 17)   : Era 16  AD 3026  Cyberpunk    — Synthwave saw lead + punchy kick & arp
  36.0 - 38.0 s (Bar 18)   : Era 17  AD 9999  Cosmic       — Vast shimmer space pad + starlight arpeggio
  38.0 - 41.0 s (Bars 19+) : Finale Phase 1 — 6 beats (0.5 s each) cycling Eras 0..5
  41.0 - 44.0 s (Bars 20+) : Finale Phase 2 — DOUBLE-TIME 12 eighth-notes (0.25 s each) blitzing Eras 6..17!
  44.0 - 47.0 s (Epilogue) : Resolving warm Cmaj9 piano + celesta starlight decaying cleanly over black end card

Run with Blender's bundled Python (which includes numpy):
  python3 scripts/make_music.py
"""
import math
import wave
from pathlib import Path
import numpy as np

PROJECT_DIR = Path(__file__).resolve().parents[1]
OUT_WAV = PROJECT_DIR / "audio" / "圣诞老人一万年_配乐_47s.wav"

SR = 48000
DUR = 47.0
N = int(round(DUR * SR))  # 2,256,000 samples
BPM = 120.0
BEAT = 60.0 / BPM         # 0.50 s
EIGHTH = BEAT / 2.0       # 0.25 s

rng = np.random.default_rng(20261225)


def midi_hz(n: float) -> float:
    return 440.0 * (2.0 ** ((n - 69.0) / 12.0))


def save_wav(path: Path, x: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.round(np.clip(x, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def smooth_bandpass(x: np.ndarray, lo: float | None, hi: float | None) -> np.ndarray:
    n = x.shape[0]
    X = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    g = np.ones_like(f)
    if lo is not None and lo > 0:
        u = np.clip((f - lo * 0.65) / max(lo * 0.7, 1e-6), 0.0, 1.0)
        g *= 0.5 * (1.0 - np.cos(math.pi * u))
    if hi is not None:
        u = np.clip((f - hi * 0.65) / max(hi * 0.7, 1e-6), 0.0, 1.0)
        g *= 0.5 * (1.0 + np.cos(math.pi * u))
    if x.ndim == 2:
        g = g[:, None]
    return np.fft.irfft(X * g, n=n, axis=0)


def add_stereo(buf: np.ndarray, t0: float, sig: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
    i0 = int(round(t0 * SR))
    if i0 >= N or i0 < 0:
        return
    i1 = min(N, i0 + len(sig))
    seg = sig[: i1 - i0] * gain
    gl = math.cos((pan + 1.0) * math.pi * 0.25)
    gr = math.sin((pan + 1.0) * math.pi * 0.25)
    buf[i0:i1, 0] += seg * gl
    buf[i0:i1, 1] += seg * gr


def era_at(t: float) -> int:
    if t < 4.0:
        return 0
    if t < 38.0:
        return 1 + int((t - 4.0) // 2.0)
    if t < 41.0:
        return min(5, int((t - 38.0) // BEAT))
    if t < 44.0:
        return min(17, 6 + int((t - 41.0) // EIGHTH))
    return 15


# ---- 18 Era-Specific Instrument Synthesizers ----

def synth_bone_flute(freq: float, dur: float, airy: float = 0.14) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = np.clip(tt / 0.032, 0.0, 1.0)
    rel = np.clip((dur - tt) / 0.06, 0.0, 1.0)
    vib = 1.0 + 0.006 * np.sin(2 * math.pi * 5.2 * tt)
    ph = 2 * math.pi * freq * np.cumsum(vib) / SR
    tone = 0.78 * np.sin(ph) + 0.16 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    breath = smooth_bandpass(rng.normal(0, 1.0, n), freq * 0.8, min(5500, freq * 3.5)) * airy
    return (tone + breath) * att * rel


def synth_pluck(freq: float, dur: float, bright: float = 1.0, decay_mul: float = 1.0) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.003)
    env = att * np.exp(-tt / (0.28 * decay_mul))
    ph = 2 * math.pi * freq * tt
    sig = (
        1.00 * np.sin(ph)
        + 0.48 * bright * np.sin(2 * ph) * np.exp(-tt * 3.5)
        + 0.25 * bright * np.sin(3 * ph) * np.exp(-tt * 6.0)
        + 0.14 * bright * np.sin(4 * ph) * np.exp(-tt * 9.0)
    )
    click_n = min(n, int(0.008 * SR))
    sig[:click_n] += rng.normal(0, 0.20 * bright, click_n) * np.exp(-np.arange(click_n) / (0.002 * SR))
    return sig * env


def synth_guqin(freq: float, dur: float) -> np.ndarray:
    """Warm Song-dynasty guqin silk-string pluck with gentle pitch glide."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    glide = 1.0 - 0.025 * np.exp(-tt / 0.045)
    ph = 2 * math.pi * freq * np.cumsum(glide) / SR
    env = (1.0 - np.exp(-tt / 0.008)) * np.exp(-tt / 0.62)
    sig = 1.0 * np.sin(ph) + 0.34 * np.sin(2 * ph) * np.exp(-tt * 2.5) + 0.12 * np.sin(3 * ph) * np.exp(-tt * 5.0)
    return sig * env


def synth_organ(freq: float, dur: float) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = np.clip(tt / 0.025, 0.0, 1.0)
    rel = np.clip((dur - tt) / 0.07, 0.0, 1.0)
    ph = 2 * math.pi * freq * tt
    sig = (
        0.55 * np.sin(ph * 0.5)
        + 1.00 * np.sin(ph)
        + 0.52 * np.sin(2 * ph)
        + 0.30 * np.sin(3 * ph)
        + 0.22 * np.sin(4 * ph)
        + 0.10 * np.sin(6 * ph)
    )
    return sig * att * rel * 0.55


def synth_harpsichord(freq: float, dur: float) -> np.ndarray:
    """Crisp Renaissance harpsichord metallic quill pluck."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.0018)
    env = att * np.exp(-tt / 0.34)
    ph = 2 * math.pi * freq * tt
    sig = np.zeros(n)
    for k, amp in ((1, 0.85), (2, 0.68), (3, 0.45), (4, 0.32), (5, 0.20), (6, 0.14), (7, 0.08)):
        sig += amp * np.sin(k * ph) * np.exp(-tt * (1.2 + k * 0.9))
    return smooth_bandpass(sig * env, 120.0, 6200.0) * 0.68


def synth_shamisen(freq: float, dur: float) -> np.ndarray:
    """Snappy Edo shamisen pluck with sawari buzz & crisp wooden body attack."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    env = (1.0 - np.exp(-tt / 0.0015)) * np.exp(-tt / 0.21)
    ph = 2 * math.pi * freq * tt
    raw = np.sin(ph) + 0.62 * np.sin(2 * ph) + 0.44 * np.sin(3 * ph) + 0.30 * np.sin(5 * ph)
    buzz = np.tanh(raw * 1.45)
    slap_n = min(n, int(0.010 * SR))
    buzz[:slap_n] += rng.normal(0, 0.35, slap_n) * np.exp(-np.arange(slap_n) / (0.0025 * SR))
    return smooth_bandpass(buzz * env, 160.0, 5600.0) * 0.72


def synth_hyoshigi(dur: float = 0.09) -> np.ndarray:
    """Crisp Japanese wooden hyoshigi clapper clack."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    env = (1.0 - np.exp(-tt / 0.001)) * np.exp(-tt / 0.018)
    sig = (
        np.sin(2 * math.pi * 1680 * tt)
        + 0.7 * np.sin(2 * math.pi * 2420 * tt)
        + 0.4 * np.sin(2 * math.pi * 3890 * tt)
    )
    click = smooth_bandpass(rng.normal(0, 1.0, n), 1200, 5500) * np.exp(-tt / 0.006) * 0.6
    return (sig * 0.45 + click) * env


def synth_musicbox(freq: float, dur: float) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.0015)
    sig = (
        1.00 * np.sin(2 * math.pi * freq * tt) * np.exp(-tt / 0.55)
        + 0.32 * np.sin(2 * math.pi * freq * 2.756 * tt) * np.exp(-tt / 0.14)
        + 0.12 * np.sin(2 * math.pi * freq * 5.404 * tt) * np.exp(-tt / 0.05)
    )
    return sig * att


def synth_strings(freq: float, dur: float) -> np.ndarray:
    """Lush Romantic ensemble strings with gentle vibrato for Impressionism."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = np.clip(tt / 0.055, 0.0, 1.0)
    rel = np.clip((dur - tt) / 0.08, 0.0, 1.0)
    sig = np.zeros(n)
    for det, ph0 in ((-0.004, 0.0), (0.0, 1.1), (0.004, 2.4)):
        vib = 1.0 + 0.005 * np.sin(2 * math.pi * 5.6 * tt + ph0)
        ph = 2 * math.pi * freq * (1.0 + det) * np.cumsum(vib) / SR
        saw = 2.0 * ((ph / (2 * math.pi)) % 1.0) - 1.0
        sig += saw * 0.33
    return smooth_bandpass(sig, 140.0, 2900.0) * att * rel * 0.85


def synth_honkytonk(freq: float, dur: float) -> np.ndarray:
    """1928 vintage ragtime tack piano (gently detuned upright strings)."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.003)
    env = att * np.exp(-tt / 0.40)
    sig = np.zeros(n)
    for det in (-0.0045, 0.0, 0.0050):
        f = freq * (1.0 + det)
        sig += (0.75 * np.sin(2 * math.pi * f * tt) + 0.42 * np.sin(4 * math.pi * f * tt) + 0.22 * np.sin(6 * math.pi * f * tt)) / 3.0
    return smooth_bandpass(sig * env, 240.0, 4400.0) * 1.15


def synth_slide_whistle(dur: float = 0.28) -> np.ndarray:
    """Classic 1928 rubberhose cartoon upward slide whistle swoop!"""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    u = tt / dur
    f = 480.0 * (2.0 ** (1.75 * (u ** 0.8)))
    ph = 2 * math.pi * np.cumsum(f) / SR
    env = np.clip(tt / 0.015, 0.0, 1.0) * np.clip((dur - tt) / 0.04, 0.0, 1.0)
    return (np.sin(ph) + 0.14 * np.sin(2 * ph)) * env


def synth_surf_guitar(freq: float, dur: float) -> np.ndarray:
    """Twangy 1962 Pop-Art surf-rock electric guitar with bright amp bite."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    env = (1.0 - np.exp(-tt / 0.002)) * np.exp(-tt / 0.30)
    ph = 2 * math.pi * freq * tt
    raw = np.sin(ph) + 0.55 * np.sin(2 * ph) + 0.38 * np.sin(3 * ph) + 0.22 * np.sin(4 * ph)
    crunch = np.tanh(raw * 1.85)
    return smooth_bandpass(crunch * env, 180.0, 4800.0) * 0.72


def synth_nes_pulse(freq: float, dur: float, duty: float = 0.25) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    phase = (freq * tt) % 1.0
    sq = np.where(phase < duty, 1.0, -1.0)
    env = np.clip(tt / 0.004, 0.0, 1.0) * np.exp(-tt / max(dur * 0.9, 0.15)) * np.clip((dur - tt) / 0.015, 0.0, 1.0)
    return smooth_bandpass(sq, 60.0, 6800.0) * env * 0.52


def synth_nes_tri(freq: float, dur: float) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    phase = (freq * tt) % 1.0
    tri = 4.0 * np.abs(phase - 0.5) - 1.0
    env = np.clip(tt / 0.005, 0.0, 1.0) * np.clip((dur - tt) / 0.02, 0.0, 1.0)
    return tri * env * 0.65


def synth_dx7_ep(freq: float, dur: float) -> np.ndarray:
    """Glossy 1995 Japanese City Pop FM electric piano (classic DX7 tine)."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.003)
    mod_idx = 2.4 * np.exp(-tt / 0.12) + 0.35 * np.exp(-tt / 0.45)
    mod = mod_idx * np.sin(2 * math.pi * freq * 14.0 * tt) * np.exp(-tt / 0.09)
    mod2 = 1.1 * np.exp(-tt / 0.35) * np.sin(2 * math.pi * freq * 1.0 * tt)
    sig = np.sin(2 * math.pi * freq * tt + mod + mod2) * np.exp(-tt / 0.55)
    return sig * att * 0.85


def synth_marimba(freq: float, dur: float) -> np.ndarray:
    """Warm handcrafted wooden marimba bar for 2008 Papercut diorama."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.002)
    sig = (
        1.00 * np.sin(2 * math.pi * freq * tt) * np.exp(-tt / 0.28)
        + 0.30 * np.sin(2 * math.pi * freq * 3.98 * tt) * np.exp(-tt / 0.065)
        + 0.08 * np.sin(2 * math.pi * freq * 9.8 * tt) * np.exp(-tt / 0.02)
    )
    return sig * att


def synth_piano(freq: float, dur: float) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.005)
    sig = (
        1.00 * np.sin(2 * math.pi * freq * tt) * np.exp(-tt / 0.72)
        + 0.42 * np.sin(2 * math.pi * freq * 2.001 * tt) * np.exp(-tt / 0.38)
        + 0.16 * np.sin(2 * math.pi * freq * 3.003 * tt) * np.exp(-tt / 0.18)
        + 0.06 * np.sin(2 * math.pi * freq * 4.006 * tt) * np.exp(-tt / 0.09)
    )
    return sig * att


def synth_cyber_saw(freq: float, dur: float) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    s1 = 2.0 * ((freq * 0.996 * tt) % 1.0) - 1.0
    s2 = 2.0 * ((freq * 1.004 * tt) % 1.0) - 1.0
    raw = 0.5 * (s1 + s2)
    env = np.clip(tt / 0.008, 0.0, 1.0) * np.exp(-tt / max(dur * 0.85, 0.16)) * np.clip((dur - tt) / 0.02, 0.0, 1.0)
    return smooth_bandpass(raw, 90.0, 4200.0) * env * 0.55


def synth_cosmic_bell(freq: float, dur: float) -> np.ndarray:
    """Ethereal AD 9999 cosmic nebula shimmer bell + heavenly fifth overtone."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = np.clip(tt / 0.030, 0.0, 1.0)
    env = att * np.exp(-tt / max(dur * 0.55, 0.45))
    shimmer = 1.0 + 0.006 * np.sin(2 * math.pi * 4.5 * tt)
    ph = 2 * math.pi * freq * np.cumsum(shimmer) / SR
    sig = (
        0.75 * np.sin(ph)
        + 0.42 * np.sin(2.0 * ph) * np.exp(-tt * 1.2)
        + 0.25 * np.sin(3.0 * ph) * np.exp(-tt * 2.2)
        + 0.18 * np.sin(1.5 * ph) * np.exp(-tt * 1.8)
    )
    return sig * env * 0.72


# ---- Percussion & Signature FX ----

def synth_kick(f0: float = 128.0, f1: float = 46.0, dur: float = 0.22) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-tt / 0.032)
    ph = 2 * math.pi * np.cumsum(f) / SR
    env = np.clip(tt / 0.003, 0.0, 1.0) * np.exp(-tt / 0.075)
    return np.sin(ph) * env


def synth_snare(dur: float = 0.16, brush: bool = False) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    body = np.sin(2 * math.pi * 195 * tt) * np.exp(-tt / 0.035) * (0.15 if brush else 0.45)
    nz = smooth_bandpass(rng.normal(0, 1.0, n), 1400, 9500) * np.exp(-tt / (0.065 if brush else 0.055))
    return (body + nz * 0.55) * np.clip(tt / 0.002, 0.0, 1.0)


def synth_hand_drum(f0: float = 165.0, dur: float = 0.24) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    f = f0 * (0.68 + 0.32 * np.exp(-tt / 0.025))
    ph = 2 * math.pi * np.cumsum(f) / SR
    slap = smooth_bandpass(rng.normal(0, 1.0, n), 600, 3200) * np.exp(-tt / 0.018) * 0.38
    return (np.sin(ph) * np.exp(-tt / 0.085) + slap) * np.clip(tt / 0.002, 0.0, 1.0)


def synth_sleigh_bells(dur: float = 0.16) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    env = np.clip(tt / 0.008, 0.0, 1.0) * np.exp(-tt / 0.055)
    sig = np.zeros(n)
    for f in (3120, 4290, 5410, 6820, 8150, 9640):
        sig += np.sin(2 * math.pi * f * tt + rng.uniform(0, 6.28))
    noise = smooth_bandpass(rng.normal(0, 1.0, n), 5500, 12000) * 0.35
    return (sig * 0.12 + noise) * env


def synth_bell_chime(freq: float, dur: float = 1.4) -> np.ndarray:
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    att = 1.0 - np.exp(-tt / 0.004)
    partials = [(1.0, 1.0, 0.55), (2.005, 0.45, 0.32), (2.99, 0.25, 0.18), (4.18, 0.12, 0.09)]
    sig = np.zeros(n)
    for r, a, dec in partials:
        sig += a * np.sin(2 * math.pi * freq * r * tt) * np.exp(-tt / dec)
    return sig * att


def convolve_reverb(sig: np.ndarray, decay_s: float = 2.0) -> np.ndarray:
    ir_len = int(round(decay_s * SR))
    tt = np.arange(ir_len) / SR
    ir = np.zeros((ir_len, 2))
    for ch in range(2):
        raw = rng.normal(0, 1.0, ir_len) * np.clip(tt / 0.02, 0, 1) * np.exp(-tt / 0.52)
        ir[:, ch] = smooth_bandpass(raw, 110.0, 4400.0)
    ir /= float(np.sqrt(np.sum(ir[:, 0] ** 2))) + 1e-12
    n_fft = 1 << (N + ir_len - 1).bit_length()
    out = np.empty_like(sig)
    for ch in range(2):
        out[:, ch] = np.fft.irfft(np.fft.rfft(sig[:, ch], n=n_fft) * np.fft.rfft(ir[:, ch], n=n_fft), n=n_fft)[:N]
    return out


# ---- 22-Bar Musical Score (44.0 s @ 120 BPM + 3.0 s Epilogue = 47.0 s) ----
# Full classic Jingle Bells chorus + joyful variations across 22 bars!
MELODY_BARS = [
    [64, 64, 64, 0,  64, 64, 64, 0],  # Bar  0 (0 Cave 1)       : E E E - E E E -
    [64, 67, 60, 62, 64, 0,  0,  0],  # Bar  1 (0 Cave 2)       : E G C D E
    [65, 65, 65, 65, 65, 64, 64, 64], # Bar  2 (1 Egypt)        : F F F F F E E E
    [64, 62, 62, 64, 62, 0,  67, 0],  # Bar  3 (2 Greece)       : E D D E D - G -
    [64, 64, 64, 0,  64, 64, 64, 0],  # Bar  4 (3 Dunhuang)     : E E E - E E E -
    [64, 67, 60, 62, 64, 0,  67, 0],  # Bar  5 (4 Song Ink)     : E G C D E - G -
    [65, 65, 65, 65, 65, 64, 64, 64], # Bar  6 (5 Gothic)       : F F F F F E E E
    [67, 67, 65, 62, 60, 0,  67, 0],  # Bar  7 (6 Renaissance)  : G G F D C - G -
    [64, 64, 64, 0,  64, 64, 64, 0],  # Bar  8 (7 Ukiyo-e)      : E E E - E E E -
    [64, 67, 60, 62, 64, 0,  67, 0],  # Bar  9 (8 Victorian)    : E G C D E - G -
    [65, 65, 65, 65, 65, 64, 64, 64], # Bar 10 (9 Starry Night) : F F F F F E E E
    [64, 62, 62, 64, 62, 0,  67, 0],  # Bar 11 (10 1928 Swing)  : E D D E D - G -
    [64, 64, 64, 0,  64, 64, 64, 0],  # Bar 12 (11 1962 Pop)    : E E E - E E E -
    [64, 67, 60, 62, 64, 0,  67, 0],  # Bar 13 (12 1985 8-bit)  : E G C D E - G -
    [65, 65, 65, 65, 65, 64, 64, 64], # Bar 14 (13 1995 Anime)  : F F F F F E E E
    [67, 67, 65, 62, 60, 0,  67, 0],  # Bar 15 (14 2008 Paper)  : G G F D C - G -
    [64, 64, 64, 0,  64, 64, 64, 0],  # Bar 16 (15 2026 Book)   : E E E - E E E -
    [64, 67, 60, 62, 64, 0,  67, 0],  # Bar 17 (16 3026 Cyber)  : E G C D E - G -
    [65, 65, 65, 65, 65, 64, 64, 64], # Bar 18 (17 9999 Cosmic) : F F F F F E E E
    # 6.0s Accelerating 18-Era Hyper-Cut Finale (Bars 19..21)!
    [64, 64, 64, 67, 64, 64, 64, 67], # Bar 19 (Finale 1: Eras 0..3 @ 0.5s)
    [64, 67, 60, 62, 64, 67, 72, 71], # Bar 20 (Finale 2: Eras 4..5 @ 0.5s, then 6..9 @ 0.25s!)
    [69, 67, 65, 64, 67, 69, 71, 74], # Bar 21 (Finale 3: Eras 10..17 @ 0.25s rising to C!)
]

CHORD_ROOTS = [
    48, 48, 53, 43,  48, 48, 53, 48,  48, 48, 53, 43,
    48, 48, 53, 48,  48, 48, 53,      48, 48, 55,
]
CHORD_TRIADS = [
    (60, 64, 67), (60, 64, 67), (60, 65, 69), (59, 62, 67),
    (60, 64, 67), (60, 64, 67), (60, 65, 69), (60, 64, 67),
    (60, 64, 67), (60, 64, 67), (60, 65, 69), (59, 62, 67),
    (60, 64, 67), (60, 64, 67), (60, 65, 69), (60, 64, 67),
    (60, 64, 67), (60, 64, 67), (60, 65, 69),
    (60, 64, 67), (60, 64, 67), (59, 62, 67),
]


def play_era_melody(dry, wet, t0: float, note: int, dur: float, era: int, is_finale: bool) -> None:
    b = 1.15 if is_finale else 1.0
    if era == 0:    # Stone Age bone flute
        sig = synth_bone_flute(midi_hz(note), dur * 1.15)
        add_stereo(dry, t0, sig, -0.06, 0.29 * b); add_stereo(wet, t0, sig, -0.06, 0.16 * b)
    elif era == 1:  # Egypt desert harp
        n_eg = note + (1 if note == 65 and int(round(t0 * 4)) % 2 == 1 else 0)
        sig = synth_pluck(midi_hz(n_eg), dur * 1.55, 1.1, 1.05)
        add_stereo(dry, t0, sig, 0.10, 0.22 * b); add_stereo(wet, t0, sig, 0.10, 0.13 * b)
    elif era == 2:  # Ancient Greece lyre
        sig = synth_pluck(midi_hz(note), dur * 1.85, 1.35, 1.25)
        add_stereo(dry, t0, sig, -0.10, 0.23 * b); add_stereo(wet, t0, sig, -0.10, 0.16 * b)
    elif era == 3:  # Tang Dunhuang pipa
        sig = synth_pluck(midi_hz(note), dur * 1.65, 1.18, 1.15)
        add_stereo(dry, t0, sig, 0.08, 0.22 * b); add_stereo(wet, t0, sig, 0.08, 0.15 * b)
    elif era == 4:  # Song Dynasty guqin + bamboo xiao
        q = synth_guqin(midi_hz(note), dur * 1.9)
        x = synth_bone_flute(midi_hz(note + 12), dur * 1.1, airy=0.18)
        add_stereo(dry, t0, q, -0.12, 0.22 * b); add_stereo(wet, t0, q, -0.12, 0.18 * b)
        add_stereo(wet, t0, x, 0.14, 0.12 * b)
    elif era == 5:  # Gothic cathedral pipe organ
        sig = synth_organ(midi_hz(note), dur * 1.08)
        add_stereo(dry, t0, sig, 0.0, 0.18 * b); add_stereo(wet, t0, sig, 0.0, 0.22 * b)
    elif era == 6:  # Renaissance harpsichord
        sig = synth_harpsichord(midi_hz(note), dur * 1.45)
        add_stereo(dry, t0, sig, 0.10, 0.23 * b); add_stereo(wet, t0, sig, 0.10, 0.15 * b)
    elif era == 7:  # Edo Ukiyo-e shamisen
        sig = synth_shamisen(midi_hz(note), dur * 1.25)
        add_stereo(dry, t0, sig, -0.08, 0.24 * b); add_stereo(wet, t0, sig, -0.08, 0.09 * b)
    elif era == 8:  # Victorian music box
        sig = synth_musicbox(midi_hz(note + 12), dur * 2.1)
        add_stereo(dry, t0, sig, 0.12, 0.22 * b); add_stereo(wet, t0, sig, 0.12, 0.16 * b)
    elif era == 9:  # Impressionist Starry Night strings
        sig = synth_strings(midi_hz(note), dur * 1.25)
        add_stereo(dry, t0, sig, -0.08, 0.20 * b); add_stereo(wet, t0, sig, -0.08, 0.24 * b)
    elif era == 10: # 1928 Rubberhose honky-tonk swing piano
        sig = synth_honkytonk(midi_hz(note), dur * 1.25)
        add_stereo(dry, t0, sig, 0.04, 0.27 * b); add_stereo(wet, t0, sig, 0.04, 0.07 * b)
    elif era == 11: # 1962 Pop-Art surf rock guitar
        sig = synth_surf_guitar(midi_hz(note), dur * 1.35)
        add_stereo(dry, t0, sig, -0.10, 0.23 * b); add_stereo(wet, t0, sig, 0.12, 0.17 * b)
    elif era == 12: # 1985 8-bit NES pulse
        sig = synth_nes_pulse(midi_hz(note + 12), dur * 0.92, duty=0.25)
        add_stereo(dry, t0, sig, -0.06, 0.21 * b); add_stereo(wet, t0, sig, -0.06, 0.03 * b)
    elif era == 13: # 1995 90s Anime City Pop DX7 EP
        sig = synth_dx7_ep(midi_hz(note), dur * 1.75)
        add_stereo(dry, t0, sig, 0.08, 0.24 * b); add_stereo(wet, t0, sig, -0.08, 0.17 * b)
    elif era == 14: # 2008 Papercut marimba + glockenspiel
        m = synth_marimba(midi_hz(note), dur * 1.4)
        gl = synth_musicbox(midi_hz(note + 12), dur * 1.1)
        add_stereo(dry, t0, m, -0.08, 0.26 * b); add_stereo(wet, t0, gl, 0.12, 0.11 * b)
    elif era == 15: # 2026 cozy felt piano
        sig = synth_piano(midi_hz(note), dur * 1.9)
        add_stereo(dry, t0, sig, -0.05, 0.26 * b); add_stereo(wet, t0, sig, -0.05, 0.15 * b)
    elif era == 16: # AD 3026 Cyberpunk synthwave saw
        sig = synth_cyber_saw(midi_hz(note + 12), dur * 1.15)
        add_stereo(dry, t0, sig, 0.08, 0.19 * b); add_stereo(wet, t0, sig, 0.08, 0.14 * b)
    else:           # AD 9999 Cosmic nebula shimmer bell
        sig = synth_cosmic_bell(midi_hz(note + 12), dur * 2.2)
        add_stereo(dry, t0, sig, 0.0, 0.20 * b); add_stereo(wet, t0, sig, 0.0, 0.28 * b)


def main() -> None:
    dry = np.zeros((N, 2), dtype=np.float64)
    wet = np.zeros((N, 2), dtype=np.float64)

    for bar in range(len(MELODY_BARS)):
        pat = MELODY_BARS[bar]
        root = CHORD_ROOTS[bar]
        triad = CHORD_TRIADS[bar]

        for sub in range(8):
            t0 = bar * 2.0 + sub * EIGHTH
            era = era_at(t0)
            is_finale = t0 >= 38.0
            is_double = t0 >= 41.0
            note = pat[sub]

            # 1. Melody lead (swing feel slightly on Era 10 offbeats!)
            t_note = t0 + (0.04 if (era == 10 and not is_finale and sub % 2 == 1) else 0.0)
            if note > 0:
                play_era_melody(dry, wet, t_note, note, EIGHTH * 1.05, era, is_finale)

            # 2. Era bassline
            if sub in (0, 4) or (era in (10, 11, 12, 13, 16) and sub in (2, 6)):
                b_note = root if sub in (0, 2) else (root - 5 if root >= 48 else root + 7)
                if era == 12:
                    add_stereo(dry, t0, synth_nes_tri(midi_hz(b_note), EIGHTH * 1.3), 0.0, 0.24)
                elif era == 16:
                    add_stereo(dry, t0, synth_cyber_saw(midi_hz(b_note - 12), EIGHTH * 1.15), 0.0, 0.20)
                elif era == 5:
                    add_stereo(wet, t0, synth_organ(midi_hz(b_note - 12), BEAT * 0.95), 0.0, 0.20)
                elif era == 0:
                    add_stereo(dry, t0, synth_hand_drum(midi_hz(b_note - 12), 0.32), 0.0, 0.22)
                elif era == 17:
                    add_stereo(wet, t0, synth_cosmic_bell(midi_hz(b_note - 12), BEAT * 1.6), 0.0, 0.22)
                elif era in (1, 2, 3, 4, 6, 7, 8, 9, 14):
                    add_stereo(dry, t0, synth_pluck(midi_hz(b_note), BEAT * 0.95, 0.65, 1.1), 0.0, 0.21)
                elif era in (10, 11, 13):
                    add_stereo(dry, t0, synth_pluck(midi_hz(b_note - 12), EIGHTH * 1.3, 0.85, 0.8), 0.0, 0.24)
                else:
                    bs = synth_piano(midi_hz(b_note - 12), BEAT * 1.4)
                    add_stereo(dry, t0, bs, 0.0, 0.22); add_stereo(wet, t0, bs, 0.0, 0.10)

            # 3. Harmonic pad / arpeggio accompaniment
            if sub in (0, 4) and era in (5, 9, 13, 15, 17):
                for idx, cn in enumerate(triad):
                    pan = -0.28 + idx * 0.28
                    if era == 5:
                        add_stereo(wet, t0, synth_organ(midi_hz(cn - 12), BEAT * 0.95), pan, 0.08)
                    elif era == 9:
                        add_stereo(wet, t0, synth_strings(midi_hz(cn), BEAT * 1.15), pan, 0.08)
                    elif era == 13:
                        add_stereo(wet, t0, synth_dx7_ep(midi_hz(cn), BEAT * 1.3), pan, 0.08)
                    elif era == 17:
                        add_stereo(wet, t0, synth_cosmic_bell(midi_hz(cn), BEAT * 1.8), pan, 0.09)
                    else:
                        add_stereo(wet, t0, synth_piano(midi_hz(cn), BEAT * 1.4), pan, 0.08)
            elif era in (16, 17):
                arp = triad[sub % 3]
                if era == 16:
                    add_stereo(wet, t0, synth_cyber_saw(midi_hz(arp), EIGHTH * 0.7), -0.25 if sub % 2 == 0 else 0.25, 0.09)
                else:
                    add_stereo(wet, t0, synth_cosmic_bell(midi_hz(arp + 12), EIGHTH * 1.2), -0.3 if sub % 2 == 0 else 0.3, 0.08)

            # 4. Rhythm / Percussion tailored per era + accelerating finale drive!
            if is_finale:
                if sub in (0, 2, 4, 6):
                    add_stereo(dry, t0, synth_kick(150, 46, 0.20), 0.0, 0.31)
                    add_stereo(dry, t0, synth_sleigh_bells(0.14), 0.24 if sub in (0, 4) else -0.24, 0.23)
                if is_double and sub in (1, 3, 5, 7):
                    add_stereo(dry, t0, synth_snare(0.10, brush=True), -0.18 if sub % 4 == 1 else 0.18, 0.16)
                    add_stereo(dry, t0, synth_sleigh_bells(0.10), 0.20 if sub % 4 == 1 else -0.20, 0.14)
            else:
                if sub in (0, 4):
                    if era in (0, 1):
                        add_stereo(dry, t0, synth_hand_drum(150 if sub == 0 else 195), 0.0, 0.35)
                    elif era in (11, 13, 16):
                        add_stereo(dry, t0, synth_kick(142, 46, 0.22), 0.0, 0.32)
                    elif era in (10, 12, 14, 15):
                        add_stereo(dry, t0, synth_kick(118, 48, 0.18), 0.0, 0.22)
                if sub in (2, 6):
                    if era == 0:
                        add_stereo(dry, t0, synth_hand_drum(265, 0.12), 0.16, 0.22)
                    elif era == 7:
                        add_stereo(dry, t0, synth_hyoshigi(0.08), 0.22 if sub == 2 else -0.22, 0.22)
                    elif era == 10:
                        add_stereo(dry, t0, synth_snare(0.13, brush=True), 0.18, 0.24)
                    elif era in (11, 13):
                        add_stereo(dry, t0, synth_snare(0.15, brush=False), 0.12, 0.24)
                    elif era in (14, 15, 16):
                        add_stereo(dry, t0, synth_sleigh_bells(0.16), 0.22 if sub == 2 else -0.22, 0.23)
                elif era == 15:
                    add_stereo(dry, t0, synth_sleigh_bells(0.11), -0.18 if sub % 2 else 0.18, 0.12)

            # 5. Beat 3 Drop-Into-Chimney Signature SFX (t = bar*2.0 + 1.06 s, exact gift impact!)
            if sub == 4:
                td = t0 + 0.06
                if era == 0:
                    add_stereo(dry, td, synth_hand_drum(110, 0.28), 0.18, 0.34)
                elif era == 1:
                    for k, fn in enumerate((72, 76, 79)):
                        add_stereo(wet, td + k * 0.045, synth_pluck(midi_hz(fn), 0.55, 1.15), 0.20, 0.13)
                elif era == 2:
                    for k, fn in enumerate((67, 72, 76, 79)):
                        add_stereo(wet, td + k * 0.035, synth_pluck(midi_hz(fn), 0.65, 1.4, 1.3), 0.18, 0.13)
                elif era == 3:
                    add_stereo(wet, td, synth_bell_chime(midi_hz(79), 1.1), 0.20, 0.13)
                elif era == 4:
                    add_stereo(wet, td, synth_bell_chime(midi_hz(84), 1.2), 0.22, 0.12)
                    add_stereo(wet, td + 0.05, synth_guqin(midi_hz(72), 0.9), -0.15, 0.14)
                elif era == 5:
                    add_stereo(wet, td, synth_bell_chime(midi_hz(60), 1.6), 0.15, 0.16)
                elif era == 6:
                    for k, fn in enumerate((72, 76, 79, 84)):
                        add_stereo(wet, td + k * 0.032, synth_harpsichord(midi_hz(fn), 0.55), 0.18, 0.12)
                elif era == 7:
                    add_stereo(dry, td, synth_hyoshigi(0.09), 0.18, 0.32)
                    add_stereo(dry, td + 0.09, synth_hyoshigi(0.09), 0.24, 0.26)
                elif era == 8:
                    add_stereo(wet, td, synth_musicbox(midi_hz(84), 0.9), 0.20, 0.19)
                elif era == 9:
                    for k, fn in enumerate((72, 76, 79, 83, 88)):
                        add_stereo(wet, td + k * 0.032, synth_musicbox(midi_hz(fn), 0.9), -0.1 + k * 0.08, 0.11)
                elif era == 10:
                    add_stereo(dry, td, synth_slide_whistle(0.24), 0.16, 0.24)
                elif era == 11:
                    # Punchy POW! comic surf-rock power chord + snare hit
                    add_stereo(dry, td, synth_snare(0.18, brush=False), 0.0, 0.30)
                    for fn in (60, 67, 72):
                        add_stereo(wet, td, synth_surf_guitar(midi_hz(fn), 0.45), 0.15, 0.13)
                elif era == 12:
                    # Iconic 8-bit retro coin pickup B5 -> E6!
                    add_stereo(dry, td, synth_nes_pulse(midi_hz(83), 0.08, 0.5), 0.18, 0.23)
                    add_stereo(dry, td + 0.075, synth_nes_pulse(midi_hz(88), 0.24, 0.5), 0.18, 0.23)
                elif era == 13:
                    for k, fn in enumerate((76, 79, 83, 88)):
                        add_stereo(wet, td + k * 0.035, synth_dx7_ep(midi_hz(fn), 0.7), 0.18, 0.13)
                elif era == 14:
                    add_stereo(dry, td, synth_marimba(midi_hz(79), 0.4), 0.16, 0.22)
                    add_stereo(wet, td + 0.04, synth_musicbox(midi_hz(84), 0.8), 0.20, 0.16)
                elif era == 15:
                    add_stereo(dry, td, synth_sleigh_bells(0.24), 0.18, 0.26)
                    add_stereo(wet, td, synth_bell_chime(midi_hz(84), 0.9), 0.18, 0.11)
                elif era == 16:
                    add_stereo(wet, td, synth_cyber_saw(midi_hz(84), 0.14), 0.20, 0.18)
                    add_stereo(wet, td + 0.07, synth_cyber_saw(midi_hz(91), 0.24), 0.20, 0.18)
                else:
                    for k, fn in enumerate((72, 79, 84, 88, 91)):
                        add_stereo(wet, td + k * 0.03, synth_cosmic_bell(midi_hz(fn), 1.4), -0.25 + k * 0.12, 0.12)

    # 6. Warm Resolving Christmas Epilogue (44.0 s -> 47.0 s): Cmaj9 warm piano + celesta bells
    for idx, n_end in enumerate((48, 55, 60, 64, 67, 71, 74)):
        pan = -0.35 + (idx / 6.0) * 0.70
        p_sig = synth_piano(midi_hz(n_end), 2.8)
        add_stereo(dry, 44.0 + idx * 0.032, p_sig, pan, 0.15)
        add_stereo(wet, 44.0 + idx * 0.032, p_sig, pan, 0.16)
    add_stereo(wet, 44.15, synth_bell_chime(midi_hz(84), 2.5), 0.15, 0.14)
    add_stereo(dry, 44.05, synth_sleigh_bells(0.35), -0.12, 0.18)

    # Combine dry + lush stereo hall reverb
    reverb = convolve_reverb(wet, decay_s=2.0)
    mix = dry + 0.34 * wet + 0.58 * reverb

    # Smooth fade-in (0.04 s) and clean end-card fade-out (45.65 s -> 46.92 s)
    n_in = int(round(0.04 * SR))
    mix[:n_in] *= np.linspace(0.0, 1.0, n_in)[:, None]
    i_fo0, i_fo1 = int(round(45.65 * SR)), int(round(46.92 * SR))
    u = np.linspace(0.0, 1.0, i_fo1 - i_fo0)
    mix[i_fo0:i_fo1] *= (0.5 * (1.0 + np.cos(math.pi * u)))[:, None]
    mix[i_fo1:] = 0.0

    # Calibrate energetic social-video loudness (~ -14.5 LUFS) with soft-knee limiting <= -1.5 dBTP
    active = mix[: int(round(44.5 * SR))]
    rms = float(np.sqrt(np.mean(active ** 2))) + 1e-12
    mix *= 0.142 / rms

    ceil_lin = 10.0 ** (-1.5 / 20.0)
    knee = 0.62
    mag = np.abs(mix)
    over = mag > knee
    if np.any(over):
        mix[over] = np.sign(mix[over]) * (knee + (ceil_lin - knee) * np.tanh((mag[over] - knee) / (ceil_lin - knee)))

    save_wav(OUT_WAV, mix)
    pk = 20.0 * math.log10(max(float(np.max(np.abs(mix))), 1e-12))
    print(f"wrote {OUT_WAV} ({N} samples, {DUR:.2f}s @ {SR}Hz, peak={pk:.2f} dBFS)")


if __name__ == "__main__":
    main()

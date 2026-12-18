# Design Spec: 《一万年了，圣诞老人还在送礼物》Pure-Code Web Animation

Date: 2026-12-04  
Output Directory: `output/圣诞老人一万年/`

## 1. Concept & Hook
A beat-synced, pure-code 2D web animation inspired by the viral "10,000 years later, the same habit never changed" match-cut format. Across 25 seconds (120 BPM, 50 beats), Santa Claus performs one seamlessly continuous action loop—**leaning over a chimney/opening, dropping a gift straight down, and peeking inside with a satisfied nod**—while the entire procedural rendering style, surface texture, costume, chimney architecture, gift prop, particle burst, and musical instrumentation morph across 8 eras of art history.

## 2. Locked Spatial Anchors (9:16 Logical Stage: `1080 × 1920`)
All 8 eras render into the exact same logical coordinate space so match-cuts never jump or drift:
- **Sky / Backdrop**: `y = 0..1245`
- **Roof / Cliff Line**: Gently sloped from `(0, 1285)` to `(1080, 1205)`
- **Santa Standing Anchor**: `(x = 375, y = 1252)`, facing right
- **Chimney / Opening Anchor**: Centered at `x = 740`, lip at `y = 1095`, outer width `236`, inner throat width `162`, extending to `y = 1920`
- **Drop Cycle (`1 bar = 4 beats = 2.0 s` at `120 BPM`)**:
  - `0.00–0.26` (Beat 1): Reach back into sack & hoist gift up (spring-lag hat & beard)
  - `0.26–0.50` (Beat 2): Tiptoe lean forward, hold gift poised over `(740, 1005)` with brief anticipation
  - `0.50–0.74` (Beat 3 — Strong Beat): Release gift into chimney throat (`y: 1005 → 1265`, clipped behind front rim), era-specific impact burst at `0.56`
  - `0.74–1.00` (Beat 4): Peek over rim & satisfied nod, spring smoothly into next cycle

## 3. Timeline & 8 Art-History Eras (`25.0 s`)
| Time | Era | Surface & Style | Chimney & Gift | Music Timbre |
|---|---|---|---|---|
| `0.0–4.0 s` | **BC 8000 · 石器岩画** | Sandstone fBm wall, bonfire glow, jittered charcoal/ochre dry-brush, Lascaux silhouettes | Cave roof vent + vine-tied painted stone/bone | Hand drum + bone flute |
| `4.0–6.0 s` | **BC 2500 · 古埃及壁画** | Fibrous papyrus texture, hieroglyph frieze, flat lapis/gold/terracotta, side-profile Eye of Horus | Stepped limestone pyramid shaft + golden scarab chest | Plucked harp / oud |
| `6.0–8.0 s` | **AD 750 · 盛唐敦煌** | Weathered mineral plaster, malachite/vermilion/gold leaf, flowing silk ribbons & auspicious clouds | Glazed-tile flying-eave roof chimney + crimson brocade box | Pentatonic pipa/guzheng + bronze chime |
| `8.0–10.0 s` | **AD 1350 · 哥特彩窗** | Rose window & faceted stained-glass tesserae in jewel hues, dark lead cames, volumetric beams | Pointed gothic stone turret + gilded wax-sealed coffer | Pipe organ + cathedral bell |
| `10.0–12.0 s` | **AD 1880 · 维多利亚版画** | Archival cream cotton paper, procedural cross-hatching shadows, hand-tinted crimson accent | Classic London brick chimney + ribbon parcel with holly | Music box + pizzicato strings |
| `12.0–14.0 s` | **1985 · 8-bit 像素机** | Genuine `135×240` pixel-buffer scaled 8× nearest-neighbor, NES palette, CRT scanlines & HUD | Green/brick pixel pipe + `?` block (`+100` popup) | 8-bit square/triangle chiptune + coin SFX |
| `14.0–16.0 s` | **2026 · 现代温暖绘本** | Deep winter starry sky, snow-draped rooftops, warm amber windows, bokeh snowfall & film grain | Snow-capped brick chimney + glossy satin gift box | Warm felt piano + sleigh bells |
| `16.0–18.0 s` | **AD 3026 · 赛博全息** | Neon megacity skyline, cyan/magenta bloom outlines, perspective grid, holographic scanlines | Anti-gravity portal chute + glowing quantum cube | Synthwave arpeggio + electronic beat |
| `18.0–22.0 s` | **极速卡点连切（8 拍）** | Cuts across all 8 eras every `0.5 s` (1 beat) while Santa completes 2 continuous drop cycles | Seamless mid-motion cross-era transformation | Full ensemble beat-synced finale |
| `22.0–25.0 s` | **温暖收尾 + 黑色谢幕** | Returns to 2026 cozy snow night (warm glow blooms in window) → fade to black → `Merry Christmas` & `制作人：@丙丙大王` | — | Warm resolving bell & piano chord decay |

## 4. Technical Architecture
- `package.json`, `build.mjs`: Bundles `src/` into a single zero-dependency offline HTML (`圣诞老人一万年.html`) via `esbuild`.
- `src/rig.js`: Era metadata, timeline resolver (`timelineAt(t)`), and articulated 2D skeleton kinematics (`computePose`).
- `src/textures.js`: Deterministic seeded procedural surface textures (sandstone, papyrus, Dunhuang plaster, archival etching paper, film grain).
- `src/eras/part1.js` & `src/eras/part2.js`: Dedicated bespoke art-history renderers for Eras 0–3 and Eras 4–7.
- `src/audio.js`: Matching interactive Web Audio 120 BPM multi-era synthesizer (click to unmute/toggle).
- `src/app.js`, `src/page.html`, `src/style.css`: Responsive 9:16 canvas host, minimal floating bottom era timeline dock (click/scrub/pause/audio), plus `?film&clean` deterministic capture mode (`window.__santa.frame(t)`).
- `scripts/make_music.py`: Studio-quality 48 kHz stereo WAV synthesizer matching the exact 120 BPM timeline & era timbres (run via Blender's Python + numpy).
- `scripts/capture.mjs`: Deterministic 30 fps 1080×1920 (`750` frames) Playwright + FFmpeg renderer.

## 5. Deliverables & QA Gates
- `圣诞老人一万年.html` (offline single-file interactive webpage; verified zero console/page errors, clean mobile & desktop layout).
- Visual QA contact sheets inspecting **all 8 eras at full clarity** before running the 750-frame render.
- `audio/圣诞老人一万年_配乐_25s.wav` audited via `ffmpeg ebur128` + direct listening via `read_file`.
- `圣诞老人一万年_9比16.mp4` (upload CRF 20 + 192k AAC) and `圣诞老人一万年_9比16_母版.mp4` (master CRF 15 + 256k AAC), verified for decode integrity, A/V sync (`25.00 s`), and visual contact sheet.
- `圣诞老人一万年_封面_1080x1920.png` (clean cover frame).

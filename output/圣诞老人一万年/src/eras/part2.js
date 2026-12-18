// Helper-B eras (Round 4 refined pipeline):
//   4: AD 1880 Victorian engraving        -> part2_victorian.js
//   5: 1985    8-bit NES pixel art         -> part2_pixel.js   (screenSpace renderer)
//   7: AD 3026 Cyber neon hologram         -> part2_cyber.js
// Era 6 (modern picture book) lives in modern.js.

import { VICTORIAN } from './part2_victorian.js';
import { PIXEL } from './part2_pixel.js';
import { CYBER } from './part2_cyber.js';

export const drawVictorian = VICTORIAN;
export const drawPixel = PIXEL;
export const drawCyber = CYBER;

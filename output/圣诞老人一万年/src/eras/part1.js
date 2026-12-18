// Eras 0–3 (Helper A): Stone Age cave painting, Ancient Egypt tomb mural, Tang Dunhuang mural, Gothic stained glass.
// Each export uses the object interface:
//   { draw(ctx, pose, state, cam) /* WORLD space, camera applied */, overlay(ctx, pose, state, cam) /* SCREEN space */ }
// Implementations live in part1_*.js (shared helpers in part1_common.js).
import { CAVE } from './part1_cave.js';
import { EGYPT } from './part1_egypt.js';
import { DUNHUANG } from './part1_dunhuang.js';
import { GOTHIC } from './part1_gothic.js';

export const drawCave = CAVE;
export const drawEgypt = EGYPT;
export const drawDunhuang = DUNHUANG;
export const drawGothic = GOTHIC;

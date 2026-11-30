// The ground fight's side colours and shapes, from the one set every game uses (js/core/sides.js; docs/vision/README.md,
// calls 1, 6 and 7). Ours is the livery's glow (shifted off an enemy's hue), set once when the game opens (main.js
// lookStart); the Vanguards and every troop group wear it, told apart by letter and name, not by a colour each (Ramzies,
// 30 November 2026). The enemy's is its side's. Side colours mark; they never paint a model.
import { SIDE, ownColour, rgbOf, shapePath } from '../../core/sides.js';
import { TEAM_COLOR } from './names.js';
import { SQUAD_COLOR } from '../sim/infantry.js';

export const FOE_SIDE = { bugs: 'molt', bots: 'foundry', lizards: 'talon' };
export const OWN = { col: SIDE.fed.col, rgb: rgbOf(SIDE.fed.col) };
export function setOwn(glow) {
  OWN.col = ownColour(glow); OWN.rgb = rgbOf(OWN.col);
  TEAM_COLOR.fill(OWN.col); SQUAD_COLOR.fill(OWN.col);
  try { document.documentElement.style.setProperty('--blue', OWN.col); document.documentElement.style.setProperty('--own-rgb', OWN.rgb); } catch { /* no page: the sums only */ }
}
export const foeShape = (fid) => (SIDE[FOE_SIDE[fid]] || SIDE.molt).shape;
// a side's mark on a 2D canvas: the shape filled, with a dark edge so it reads over any ground
export function sideMark(c, shape, x, y, r, col, edge = 'rgba(0,0,0,0.85)', lw = 1.2) {
  shapePath(c, shape, x, y, r); c.fillStyle = col; c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = lw; c.stroke(); }
}
export { shapePath };

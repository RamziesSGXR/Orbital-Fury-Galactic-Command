// The sides' colours and shapes, one set for every game (docs/vision/README.md, calls 1, 6 and 7).
// Side colours are for marks, rings, map icons and the interface only, never for paint on a model. Yellow (ACT) is for
// "act now", never a side. Wherever sides are marked they are told apart by shape as well as colour: a shield for the
// Federation, a blob for the Molt, a block for the Foundry, a blade for the Talon.
// (The fleet battle, js/modes/space.js, and the war map, js/warmap/panels.js, keep their own copies for now; this is the
// one to move them to.)

export const SIDE = {
  fed:     { name: 'The Federation', col: '#7fe9e0', shape: 'shield' },     // your livery's glow; this is the default
  molt:    { name: 'The Molt', col: '#ff9a3d', shape: 'blob' },
  foundry: { name: 'The Foundry', col: '#ff6a4d', shape: 'block' },
  talon:   { name: 'The Talon', col: '#b58cff', shape: 'blade' },
  none:    { name: 'Unclaimed', col: '#8b95a3', shape: 'none' },
};
export const ACT = '#f5d547';

// the shapes on a 22 x 22 box, for an SVG (viewBox="0 0 22 22")
export const SHAPE_SVG = {
  shield: '<path d="M2 2 H20 V11 C20 17 11 21 11 21 C11 21 2 17 2 11 Z"/>',
  block: '<rect x="2" y="2" width="18" height="18"/>',
  blob: '<path d="M11 2 C18 2 21 7 20 12 C19 18 14 21 9 20 C4 19 1 14 2 9 C3 4 6 2 11 2 Z"/>',
  blade: '<path d="M11 1 L20 11 L11 21 L2 11 Z"/>',
  none: '<circle cx="11" cy="11" r="8"/>',
};
export const shapeSvg = (side, cls = '') => { const s = (SIDE[side] || SIDE.none).shape; return `<svg class="side-sh ${side || 'none'} ${cls}" viewBox="0 0 22 22" aria-hidden="true">${SHAPE_SVG[s] || SHAPE_SVG.none}</svg>`; };

// The same shapes as a path on a 2D canvas, centred on x, y and r across (half the box); fill or stroke it after.
export function shapePath(c, shape, x, y, r) {
  c.beginPath();
  if (shape === 'shield') { c.moveTo(x - r, y - r); c.lineTo(x + r, y - r); c.lineTo(x + r, y); c.bezierCurveTo(x + r, y + r * 0.6, x, y + r, x, y + r); c.bezierCurveTo(x, y + r, x - r, y + r * 0.6, x - r, y); c.closePath(); }
  else if (shape === 'block') { c.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); }
  else if (shape === 'blob') { c.moveTo(x, y - r); c.bezierCurveTo(x + r * 0.8, y - r, x + r * 1.05, y - r * 0.3, x + r * 0.95, y + r * 0.15); c.bezierCurveTo(x + r * 0.85, y + r * 0.8, x + r * 0.3, y + r * 1.05, x - r * 0.2, y + r * 0.95); c.bezierCurveTo(x - r * 0.75, y + r * 0.85, x - r * 1.05, y + r * 0.3, x - r * 0.95, y - r * 0.2); c.bezierCurveTo(x - r * 0.85, y - r * 0.75, x - r * 0.5, y - r, x, y - r); c.closePath(); }
  else if (shape === 'blade') { c.moveTo(x, y - r * 1.1); c.lineTo(x + r * 0.8, y); c.lineTo(x, y + r * 1.1); c.lineTo(x - r * 0.8, y); c.closePath(); }
  else c.arc(x, y, r * 0.8, 0, Math.PI * 2);
}

const hueOf = (hex) => {
  const n = parseInt(String(hex).slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d || mx < 0.25) return -1;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360;
};
// Your side's colour is your livery's glow, unless it would read as an enemy's colour or as "act now": then the default
// cyan (the war map's rule, call 1). A grey or near-black glow cannot mark anything, so it falls back too.
export function ownColour(glow) {
  const g = /^#[0-9a-f]{6}$/i.test(String(glow || '')) ? String(glow).toLowerCase() : SIDE.fed.col;
  const h = hueOf(g); if (h < 0) return SIDE.fed.col;
  for (const c of [SIDE.molt.col, SIDE.foundry.col, SIDE.talon.col, ACT]) { const e = hueOf(c), dd = Math.min(Math.abs(h - e), 360 - Math.abs(h - e)); if (dd < 28) return SIDE.fed.col; }
  return g;
}
export const rgbOf = (hex) => { const n = parseInt(String(hex).slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

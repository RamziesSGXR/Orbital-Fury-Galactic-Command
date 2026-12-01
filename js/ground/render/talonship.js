// (the ground fight's guide; docs/ASSETS.md, "one design") THE TALON MOTHERSHIP, one of their own ships: the space battle's carrier,
// the Eyrie (direction C, "the crescent"): twin hulls riding the back of a crescent blade, horns forward, bronze in panels with old
// patches and verdigris, dull-red radiators round the blade's outer edge, the shield lit violet down its inner edge, a beam's glint
// at each horn and bow, the drives pale at the sterns. In 3D it is the model itself (units3d.js 'mom', sp_talon_carrier); these are
// its flat drawings: from above (the flat picture, and its wreck), its shadow, and side-on (the films). It took the place of the
// jellyfish of 0.53.5 when the Talon's classes were made.
const TAU = Math.PI * 2;
const hash = (n, k) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const PAL = { bronze: [122, 92, 54], hi: [179, 141, 85], dark: [77, 57, 35], verd: [75, 95, 85], patch: [85, 80, 74], rad: [150, 52, 26] };
const rgb = (c, k = 1, a = 1) => `rgba(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)},${a})`;

// The crescent in its own frame (bow to +x), as points: the outer edge forward, the inner edge back. R: half its length.
function blade(R, n = 18) {
  const g = 0.78, rr = R * 0.74, w = R * 0.32, cx = -R * 0.12, out = [], inn = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = g + (TAU - 2 * g) * t, s = Math.max(0.03, Math.sin(Math.PI * t)) ** 0.7, c = Math.cos(a), sn = Math.sin(a);
    out.push([cx + c * (rr + w * s / 2), sn * (rr + w * s / 2)]); inn.push([cx + c * (rr - w * s * 0.5), sn * (rr - w * s * 0.5)]);
  }
  return { out, inn };
}
// One of the two hulls (side: -1, 1): long, pointed at the bow, banded where its plates meet.
function hull(R, side) {
  const y = side * R * 0.21, L = [[-0.72, 0.07], [-0.45, 0.1], [0.1, 0.11], [0.6, 0.075], [0.98, 0.012]];
  return [...L.map(([x, h]) => [x * R, y + h * R]), ...L.slice().reverse().map(([x, h]) => [x * R, y - h * R])];
}
const path = (ctx, P) => { ctx.beginPath(); P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };

// From above. o: x, y (where it is drawn), R (half its length, in the picture's units), yaw (radians), t (seconds), alpha, dim (0 to 1:
// darker), cracks (hits taken: glowing cracks across it), burn (0 to 1: on fire, falling, or a wreck).
export function drawTalonTop(ctx, o) {
  const R = o.R, k = (1 - (o.dim || 0) * 0.55) * (1 - (o.burn || 0) * 0.4), B = blade(R), t = o.t || 0;
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.yaw || 0); ctx.globalAlpha *= o.alpha ?? 1;
  // the blade: panel by panel, some old patch, some gone green; radiators round its outer edge
  for (let i = 0; i < B.out.length - 1; i++) {
    const h = hash(i, 3), c = h < 0.12 ? PAL.patch : h < 0.24 ? PAL.verd : h < 0.45 ? PAL.hi : PAL.bronze;
    path(ctx, [B.out[i], B.out[i + 1], B.inn[i + 1], B.inn[i]]); ctx.fillStyle = rgb(c, k); ctx.fill();
    ctx.strokeStyle = rgb(PAL.dark, k * 0.8, 0.8); ctx.lineWidth = R * 0.006; ctx.stroke();
    if (i % 2 === 0 && i > 2 && i < B.out.length - 4) {
      const m = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      path(ctx, [B.out[i], B.out[i + 1], m(B.out[i + 1], B.inn[i + 1], 0.22), m(B.out[i], B.inn[i], 0.22)]); ctx.fillStyle = rgb(PAL.rad, k); ctx.fill();
    }
  }
  // the shield down its inner edge, violet
  ctx.save(); ctx.shadowColor = '#9a62ff'; ctx.shadowBlur = R * 0.08;
  ctx.beginPath(); B.inn.slice(1, -1).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = `rgba(170,120,255,${0.85 * k})`; ctx.lineWidth = R * 0.025; ctx.stroke(); ctx.restore();
  // the hulls on its back, their spines and bands; the drives at their sterns
  for (const s of [-1, 1]) {
    const H = hull(R, s), y = s * R * 0.21;
    path(ctx, H); ctx.fillStyle = rgb(PAL.hi, k); ctx.fill(); ctx.strokeStyle = rgb(PAL.dark, k, 0.9); ctx.lineWidth = R * 0.008; ctx.stroke();
    ctx.fillStyle = rgb(PAL.dark, k, 0.75); ctx.fillRect(-0.62 * R, y - R * 0.012, 1.3 * R, R * 0.024);
    for (const x of [-0.4, 0.05, 0.45]) { ctx.fillStyle = rgb(hash(x * 10, s + 2) < 0.4 ? PAL.verd : PAL.bronze, k); ctx.fillRect(x * R - R * 0.03, y - R * 0.1, R * 0.06, R * 0.2); }
    ctx.fillStyle = `rgba(230,220,255,${0.55 + 0.25 * Math.sin(t * 6 + s)})`; ctx.beginPath(); ctx.ellipse(-0.74 * R, y, R * 0.03, R * 0.06, 0, 0, TAU); ctx.fill();
  }
  // a beam's glint at each horn and bow
  const glint = (x, y) => { const gr = ctx.createRadialGradient(x, y, 0, x, y, R * 0.07); gr.addColorStop(0, 'rgba(240,232,255,0.95)'); gr.addColorStop(1, 'rgba(170,120,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, R * 0.07, 0, TAU); ctx.fill(); };
  glint(...B.out[0]); glint(...B.out[B.out.length - 1]); glint(0.98 * R, R * 0.21); glint(0.98 * R, -R * 0.21);
  // hits taken: cracks glowing across it
  for (let c = 0; c < (o.cracks || 0); c++) {
    const a = hash(c, 9) * TAU, d = R * (0.2 + 0.6 * hash(c, 4)), x = Math.cos(a) * d - R * 0.1, y = Math.sin(a) * d, L = R * (0.12 + 0.1 * hash(c, 5));
    ctx.strokeStyle = `rgba(255,${150 + 60 * hash(c, 6)},90,${0.55 + 0.3 * Math.sin(t * 7 + c)})`; ctx.lineWidth = R * 0.012;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + L * 0.5, y + L * 0.3 * (hash(c, 7) - 0.5)); ctx.lineTo(x + L, y + L * 0.4 * (hash(c, 8) - 0.5)); ctx.stroke();
  }
  if (o.burn) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,40,${0.18 * o.burn * (0.7 + 0.3 * Math.sin(t * 11))})`; path(ctx, B.out.concat(B.inn.slice().reverse())); ctx.fill(); }
  ctx.restore();
}
// Its shadow on the ground: its shape in black, off to the side the sun throws it. o: gx, gy (where), R, yaw, alpha.
export function drawTalonShadow(ctx, o) {
  const B = blade(o.R, 12);
  ctx.save(); ctx.translate(o.gx, o.gy); ctx.rotate(o.yaw || 0); ctx.fillStyle = `rgba(0,0,0,${o.alpha ?? 0.35})`;
  path(ctx, B.out.concat(B.inn.slice().reverse())); ctx.fill(); for (const s of [-1, 1]) { path(ctx, hull(o.R, s)); ctx.fill(); }
  ctx.restore();
}
// What it covers on the ground (to fade it while the fight is under it), and where a shot from below strikes it (its belly).
export const talonFoot = (o) => ({ x: o.x, y: o.y, r: o.R * 0.92, tip: [o.x, o.y] });

// Side-on, bow to +x, for the films: the hull long and pointed, the blade seen edge-on beneath it, its horns forward with their
// glints, the drive at the stern. (x, y) the middle of the hull; L its length; glow 0 to 1; dark: in silhouette against the light.
export function drawTalonSide(ctx, x, y, L, t, glow = 1, dark = false) {
  const h = L * 0.07, k = dark ? 0.35 : 1;
  ctx.save(); ctx.translate(x, y);
  // the blade, edge-on: a thin band a little below the hull, swept forward to the horns
  ctx.beginPath(); ctx.moveTo(-L * 0.42, h * 0.7); ctx.quadraticCurveTo(L * 0.05, h * 1.6, L * 0.46, h * 1.1); ctx.lineTo(L * 0.46, h * 1.45); ctx.quadraticCurveTo(L * 0.05, h * 2.1, -L * 0.42, h * 1.05); ctx.closePath();
  ctx.fillStyle = rgb(PAL.bronze, k * 0.85); ctx.fill();
  ctx.strokeStyle = `rgba(170,120,255,${0.75 * glow})`; ctx.lineWidth = Math.max(1, L * 0.006); ctx.beginPath(); ctx.moveTo(-L * 0.3, h * 0.95); ctx.quadraticCurveTo(L * 0.05, h * 1.75, L * 0.44, h * 1.2); ctx.stroke();
  // the hull: long, pointed at the bow, banded
  ctx.beginPath(); ctx.moveTo(-L * 0.5, -h * 0.55); ctx.lineTo(L * 0.15, -h); ctx.lineTo(L * 0.5, -h * 0.05); ctx.lineTo(L * 0.15, h * 0.7); ctx.lineTo(-L * 0.5, h * 0.55); ctx.closePath();
  ctx.fillStyle = rgb(PAL.hi, k); ctx.fill(); ctx.strokeStyle = rgb(PAL.dark, k, 0.9); ctx.lineWidth = Math.max(1, L * 0.004); ctx.stroke();
  for (const f of [-0.3, -0.05, 0.22]) { ctx.fillStyle = rgb(f > 0.1 ? PAL.verd : PAL.dark, k, 0.85); ctx.fillRect(L * f, -h * 0.9, L * 0.02, h * 1.6); }
  // the drive, pale; the glints at the bow and the horns
  ctx.fillStyle = `rgba(230,220,255,${(0.5 + 0.3 * Math.sin(t * 5)) * glow})`; ctx.beginPath(); ctx.ellipse(-L * 0.51, 0, L * 0.012, h * 0.45, 0, 0, TAU); ctx.fill();
  for (const [gx, gy] of [[L * 0.5, -h * 0.05], [L * 0.46, h * 1.25]]) { const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, L * 0.03); gr.addColorStop(0, `rgba(240,232,255,${0.95 * glow})`); gr.addColorStop(1, 'rgba(170,120,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gx, gy, L * 0.03, 0, TAU); ctx.fill(); }
  ctx.restore();
}

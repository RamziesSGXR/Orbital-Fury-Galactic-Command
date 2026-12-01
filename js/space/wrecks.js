// (GC 0.99.9) WRECKS AS COVER (docs/vision/space-battle.md section 8, question 1, left for the developer to try; tried by the
// direction: "weight and distance", the gap between fleets a place, the Expanse's solid mass). A big wreck stops what is fired
// through it:
//   - a ship WRECK.minL long or more that is killed breaks, WRECK.breakAt seconds later, into great pieces along its length (two,
//     three from 250 m) that drift apart slowly and stay; a station that falls and a ship taken by boarders stay whole
//   - each is cover: a shell, missile or torpedo that meets one stops there (a 'wreckHit' event: no damage), a beam ends on it,
//     and a gun's fire control holds fire through one (it fires on what it can see instead)
// The rules own the pieces (s.wreck, saved with the ship); the view draws them where these say. Small wrecks are no cover.
import { SHIPS, BATTLE, WRECK } from './config.js';
import { rand, norm, cross, Grid } from './util.js';
import { info } from './ships.js';
import { segHit } from './combat.js';

const BOX = [BATTLE.field / 2, BATTLE.field / 4, BATTLE.field / 2];
const big = (key) => { const D = SHIPS[key]; return D.cls === 'station' || D.L >= WRECK.minL; };

// a big ship killed: where it will break and how its pieces will go (in its frame at death); the pieces themselves start at the break
export function breakUp(b, S) {
  const D = SHIPS[S.key]; if (D.cls === 'station' || D.L < WRECK.minL) return;
  const L = D.L, n = L >= 250 ? 3 : 2, R = (lo, hi) => lo + (hi - lo) * rand(b);
  const cuts = n === 3 ? [-L / 2, R(-0.3, -0.12) * L, R(0.08, 0.26) * L, L / 2] : [-L / 2, R(-0.12, 0.15) * L, L / 2];
  const r = cross(S.fwd, S.up), pcs = [];
  for (let i = 0; i < n; i++) {
    const zc = (cuts[i] + cuts[i + 1]) / 2, dir = zc >= 0 ? 1 : -1, sep = R(WRECK.sep[0], WRECK.sep[1]), a = R(-0.3, 0.3), c = R(-0.3, 0.3);
    const d = norm([S.fwd[0] * dir + r[0] * a + S.up[0] * c, S.fwd[1] * dir + r[1] * a + S.up[1] * c, S.fwd[2] * dir + r[2] * a + S.up[2] * c]);
    pcs.push({ zc, hl: (cuts[i + 1] - cuts[i]) / 2, dv: [d[0] * sep, d[1] * sep, d[2] * sep], pos: null, vel: null });
  }
  S.wreck = { t: b.t + WRECK.breakAt, fwd: S.fwd.slice(), pcs };
}

// each step: the pieces of the wrecks that have broken move on (slowing a little, kept in the field); the cover is listed and
// put in its grid (b._cover, b._coverG: the view and the guns read them)
export function coverStep(b, dt) {
  const list = b._cover || (b._cover = []), G = b._coverG || (b._coverG = new Grid(600)); list.length = 0; G.clear();
  for (const s of b.ships) {
    if (!s.dead || s.gone || !big(s.key)) continue;
    const w = s.wreck, D = SHIPS[s.key];
    if (w && b.t >= w.t) {
      const k = 1 - WRECK.drag * dt;
      for (const p of w.pcs) {
        if (!p.pos) { p.pos = [s.pos[0] + w.fwd[0] * p.zc, s.pos[1] + w.fwd[1] * p.zc, s.pos[2] + w.fwd[2] * p.zc]; p.vel = [s.vel[0] + p.dv[0], s.vel[1] + p.dv[1], s.vel[2] + p.dv[2]]; }
        else {
          p.vel = [p.vel[0] * k, p.vel[1] * k, p.vel[2] * k];
          for (let i = 0; i < 3; i++) { p.pos[i] += p.vel[i] * dt; if (Math.abs(p.pos[i]) > BOX[i]) { p.pos[i] = Math.sign(p.pos[i]) * BOX[i]; p.vel[i] = 0; } }
        }
        const o = { s, p, c: p.pos, r: WRECK.cover * Math.max(2 * p.hl, D.W, D.H) }; list.push(o); G.add(o, o.c, o.r);
      }
    } else { const o = { s, p: null, c: s.pos, r: info(s.key).R }; list.push(o); G.add(o, s.pos, o.r); }
  }
}

// a segment p0 -> p1 against a sphere: the fraction along it where it enters, or null (also when it starts inside)
function segSphere(p0, p1, c, r) {
  const qx = p0[0] - c[0], qy = p0[1] - c[1], qz = p0[2] - c[2], dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const C = qx * qx + qy * qy + qz * qz - r * r; if (C <= 0) return null;
  const A = dx * dx + dy * dy + dz * dz; if (A < 1e-12) return null;
  const B = 2 * (qx * dx + qy * dy + qz * dz), D = B * B - 4 * A * C; if (D < 0) return null;
  const t = (-B - Math.sqrt(D)) / (2 * A);
  return t >= 0 && t <= 1 ? t : null;
}
function hitOne(o, p0, p1) { if (o.p) return segSphere(p0, p1, o.c, o.r); const t = segHit(p0, p1, o.s); return t ? t : null; }     // (a whole wreck: its own hull; 0, inside it, is no stop)
// the first cover a short segment (a shot's step) meets, from the grid cell at its end: { t, o } or null
export function coverAt(b, p0, p1) {
  if (!b._coverG || !b._cover.length) return null;
  const cell = b._coverG.at(p1); let best = null, bt = 2;
  for (let i = 0; i < cell.length; i++) { const t = hitOne(cell[i], p0, p1); if (t !== null && t < bt) { bt = t; best = cell[i]; } }
  return best ? { t: bt, o: best } : null;
}
// the first cover on a long line (a gun's line of fire, a beam): { t, o } or null
export function coverOn(b, p0, p1) {
  const L = b._cover; if (!L || !L.length) return null; let best = null, bt = 2;
  for (let i = 0; i < L.length; i++) { const t = hitOne(L[i], p0, p1); if (t !== null && t < bt) { bt = t; best = L[i]; } }
  return best ? { t: bt, o: best } : null;
}
// can a gun at gp see T past the wrecks? (blocked when a wreck comes before T's own hull on the line)
export function clearShot(b, gp, T) {
  if (!b._cover || !b._cover.length) return true;
  const cv = coverOn(b, gp, T.pos); if (!cv) return true;
  const tt = segHit(gp, T.pos, T) ?? 1;
  return cv.t >= tt;
}

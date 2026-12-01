// (0.62) Solid things: nobody walks through a boulder, a tree trunk or a building any more; they go round it.
//
// Every solid is a disc (x, y, r). After a mover's step (mission._walk), if the step ends inside one that it did not start in,
// the mover is put back on the disc's edge, a little way round it on the side it was heading: so it slides round, as it slides
// along a shore. Who is let in:
//   - whoever is already inside (enemies come out of their own bases; a drop can land on a rock): they walk out freely
//   - a trooper into the post it mans or was sent to man
//   - what flies, a Vanguard on a jump pack, bosses (they are bigger than what they would go round); the heavies walk over
//     trees and small boulders, and round the rest
//   - anyone who has been held up by solids for a second and a half without getting anywhere: let through for three seconds
//     (the way out of any corner the discs can make, and how a bug reaches the wall it wants to claw)
// The discs are kept in a grid of 16 m cells and remade when something is built, destroyed or broken.
import { CONFIG as C } from '../config.js';

const CELL = 16;
const key = (cx, cy) => cx * 4096 + cy;
// how much of each post is solid (metres); the rest of its footprint is open ground. Not listed: walked on or through (foxholes,
// wire, landing zones, bridges, bastion walls, which troopers stand between)
const POST_R = { mg: 2.0, tower: 1.5, lookout: 2.2, sam: 2.4, arty: 2.8 };

function stamp(m) {
  let n = m.posts.length * 7 + m.bases.length;
  for (const p of m.posts) if (p.dead || p.ghost || p.building) n += 3;
  for (const b of m.bases) { if (b.destroyed) n += 5; if (b.spawners) for (const s of b.spawners) if (s.dead) n += 11; if (b.turrets) for (const t of b.turrets) if (t.dead) n += 13; }
  const sc = m.scenery; if (sc) n += (sc.broken || 0) * 17 + sc.rocks.length + sc.trees.length;
  for (const p of m.pois) n += p.done ? 19 : 23;
  for (const s of m.sides) n += s.done || s.failed ? 29 : s.hidden ? 31 : 37;
  for (const q of m.loot) n += q.done ? 41 : 43;
  for (const a of m.assets) if (a.kind === 'turret') n += a.dead ? 47 : 53;
  for (const p of m.fwd || []) n += p.dead ? 59 : 61;     // (item 7) the Foundry's forward posts, walls and assembler: going up and coming down
  for (const o of m.objectives || []) if (o.type === 'heart') n += o.done ? 67 : 71;     // (item 7) the hive's heart, burned through
  return n;
}
// (GC 0.99.13, Ramzies: "enemies and allies don't seem to path around buildings") What the routes go round (terrain.js setSolids):
// everything solid NAV_R metres across or more (a building, a big rock), and the walls as lines; small things (a post, a pillar,
// a trunk) are still walked round where they stand (keepOut, below).
const NAV_R = 3;
const OUT_STEP = 0.08;     // (GC 0.99.13) how far a tick one found inside something walks out of it at least (2.4 m a second)
function build(m) {
  const grid = new Map(), circles = [], segs = [], gates = [];
  m._solidNav = { circles, segs, gates };
  // a wall: one solid line w thick (a body slides along its face on its own side, and round its ends; the routes have it too)
  const wall = (x1, y1, x2, y2, w, ref) => {
    const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.5) return;
    const o = { seg: true, x1, y1, x2, y2, w, x: (x1 + x2) / 2, y: (y1 + y2) / 2, r: w / 2, ref, soft: false }, rr = w / 2 + (C.solids.padMax || 0);
    for (let cx = ((Math.min(x1, x2) - rr) / CELL) | 0; cx <= ((Math.max(x1, x2) + rr) / CELL) | 0; cx++) for (let cy = ((Math.min(y1, y2) - rr) / CELL) | 0; cy <= ((Math.max(y1, y2) + rr) / CELL) | 0; cy++) {
      const k = key(cx, cy); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(o);
    }
    segs.push({ x1, y1, x2, y2, w });
  };
  const add = (x, y, r, ref, soft = false, part = false) => {
    if (!(r > 0.2)) return;
    if (!soft && !part && r >= NAV_R) circles.push({ x, y, r });
    const o = { x, y, r, ref, soft };     // soft: a heavy walks over it (a tree, a small boulder)
    const rr = r + (soft ? 0 : (C.solids.padMax || 0));     // (listed in every cell its padded edge reaches)
    for (let cx = ((x - rr) / CELL) | 0; cx <= ((x + rr) / CELL) | 0; cx++) for (let cy = ((y - rr) / CELL) | 0; cy <= ((y + rr) / CELL) | 0; cy++) {
      const k = key(cx, cy); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(o);
    }
  };
  const S = C.solids, sc = m.scenery;
  if (sc) {
    for (const q of sc.rocks) if (!q.broken && q.r >= S.rockMin) add(q.x, q.y, q.r * S.rock, q, !q.big);
    for (const t of sc.trees) if (!t.down) add(t.x, t.y, Math.min(S.trunkMax, Math.max(S.trunkMin, t.r * S.trunk)), t, true);
  }
  for (const p of m.posts) { if (p.dead || p.ghost) continue; const r = POST_R[p.what]; if (r) add(p.x, p.y, r, p); }
  for (const b of m.bases) {
    if (b.destroyed) continue;
    if (b.spawners && b.spawners.length) { for (const s of b.spawners) if (!s.dead) add(s.x, s.y, (s.r || 6) * (S.spawner || S.base), b); }     // (0.62.8: a spawner is solid to nearly what is drawn; a base with none keeps the half, its r is its yard)
    else add(b.x, b.y, (b.r || 8) * (b.cannon ? S.cannon : b.node ? S.node : (S.baseBy && S.baseBy[m.faction.id]) || S.base), b);     // (0.62.8: to what is drawn, by kind; measured off the art)
    if (b.turrets) for (const t of b.turrets) if (!t.dead) add(t.x, t.y, Math.max(1.2, (t.r || 2) * (S.turret || 0.8)), b);
  }
  // (0.62.8) the small buildings too: a point of interest, a side mission's tower or gun, a wreck or a strongbox. Only the
  // structure in the middle is solid; the ground round it, where whoever works it stands, stays open. Hidden Infantry are people,
  // not a building.
  for (const p of m.pois) if (!p.done) add(p.x, p.y, (p.r || 12) * ((S.poiBy && S.poiBy[p.kind]) || S.poi), p);
  for (const s of m.sides) if (!s.isPoi && !s.failed && (s.kind === 'rescue' ? !s.hidden : !s.done)) { const k = (S.sideBy && S.sideBy[s.kind]) ?? S.side; if (k > 0) add(s.x, s.y, (s.r || 9) * k, s); }     // (0.56: the redoubt's ring is solid once it is found and shown: nobody stands in it)
  for (const q of m.loot) if (!q.done) add(q.x, q.y, (q.r || 10) * ((S.lootBy && S.lootBy[q.kind]) || S.loot), q);
  for (const p of m.fwd || []) if (!p.dead) { if (p.pieces) { const a = p.pieces[0], b = p.pieces[p.pieces.length - 1]; wall(a.x, a.y, b.x, b.y, p.pr * 2, p); } else add(p.x, p.y, p.r, p); }     // (item 7) the Foundry's forward posts, walls and assembler
  // (GC 0.99.13) what the scenery stands up: the ruins' walls (each length a line of stone), the pillars (drawn in 3D; walked through until now)
  if (sc && sc.marks) for (const o of sc.marks) {
    if (o.kind === 'pillar') add(o.x, o.y, 0.7 * o.s, o);
    else if (o.kind === 'ruin' && o.segs) { let x = o.x, y = o.y; for (const g of o.segs) { const L = g.l * o.s, x2 = x + Math.cos(g.a) * L, y2 = y + Math.sin(g.a) * L; wall(x, y, x2, y2, 1.2 * o.s, o); x = x2; y = y2; } }
  }
  // (GC 0.99.13) the enemy capital's curtain walls, keep to each outer base, while both ends stand: two lengths with a gate between
  // (as renderer.js draws them)
  for (const o of m.objectives || []) {
    if (o.type !== 'fortress' || !o.parts || !o.base) continue;
    const k = o.base; if (k.destroyed) continue;
    for (const b of o.parts) {
      if (b === k || b.destroyed) continue;
      const L = Math.hypot(b.x - k.x, b.y - k.y), ux = (b.x - k.x) / L, uy = (b.y - k.y) / L, a0 = (k.r || 24) * 0.8, a1 = L - (b.r || 14) * 0.7, run = a1 - a0, gap = 4;
      if (run < 8) continue;
      const seg = (run - gap) / 2, at = (d) => [k.x + ux * d, k.y + uy * d];
      wall(...at(a0), ...at(a0 + seg), 2.0, o); wall(...at(a0 + seg + gap), ...at(a1), 2.0, o);
      const [gx, gy] = at(a0 + seg + gap / 2); gates.push({ x: gx, y: gy });
    }
  }
  // the mission's own sites: the oil pump, the launch silo, the crashed shuttle; and the Vanguards' turrets
  for (const o of m.objectives || []) {
    if (o.type === 'oil') add(o.x, o.y, o.r * S.oil, o);
    else if (o.type === 'heart' && !o.done) add(o.x, o.y, o.r * 0.8, o);     // (item 7) the hive's heart, till it is burned through
    else if (o.type === 'nuke') add(o.x, o.y, o.r * S.nuke, o);
    else if (o.type === 'vip') add(o.x, o.y, S.crash, o);
  }
  for (const a of m.assets) if (a.kind === 'turret' && !a.dead) add(a.x, a.y, S.autoturret, a);
  return grid;
}
export function solids(m) {
  const st = stamp(m);
  if (!m._solids || m._solidStamp !== st) {
    m._solids = build(m); m._solidStamp = st;
    if (m.terrain && m.terrain.setSolids) { const N = m._solidNav; m.terrain.setSolids(N.circles, N.segs, N.gates); }     // (GC 0.99.13) and the routes go round them
  }
  return m._solids;
}
// The solid at (x, y), if any (for placing things clear of them, and for the tests).
export function solidAt(m, x, y, pad = 0) {
  const l = solids(m).get(key((x / CELL) | 0, (y / CELL) | 0));
  if (l) for (const o of l) if (o.seg ? segD2(o, x, y) < (o.w / 2 + pad) ** 2 : (o.x - x) ** 2 + (o.y - y) ** 2 < (o.r + pad) ** 2) return o;
  return null;
}
// (GC 0.99.13) a wall's nearest point to (x, y), and the distance squared
export function segNear(o, x, y) { const sx = o.x2 - o.x1, sy = o.y2 - o.y1, L2 = sx * sx + sy * sy || 1, u = Math.max(0, Math.min(1, ((x - o.x1) * sx + (y - o.y1) * sy) / L2)); return { x: o.x1 + sx * u, y: o.y1 + sy * u, u }; }
export function segD2(o, x, y) { const c = segNear(o, x, y); return (x - c.x) ** 2 + (y - c.y) ** 2; }
// (GC 0.99.13) the nearest spot to (x, y) clear of anything hard that is solid (an arrival: a pod, a drop, a trooper put down), by
// pad metres: pushed out of what it is in, a few times over (one push can be into the next)
export function clearSpot(m, x, y, pad = 0.8) {
  let px = x, py = y;
  for (let k = 0; k < 6; k++) {
    const o = solidAt(m, px, py, pad); if (!o || o.soft) break;
    if (o.seg) { const c = segNear(o, px, py), dx = px - c.x, dy = py - c.y, d = Math.hypot(dx, dy) || 1; px = c.x + (dx / d) * (o.w / 2 + pad + 0.05); py = c.y + (dy / d) * (o.w / 2 + pad + 0.05); }
    else { const dx = px - o.x, dy = py - o.y, d = Math.hypot(dx, dy), ux = d > 1e-3 ? dx / d : 1, uy = d > 1e-3 ? dy / d : 0; px = o.x + ux * (o.r + pad + 0.05); py = o.y + uy * (o.r + pad + 0.05); }
  }
  return { x: px, y: py };
}
// One mover's step from (x0, y0) to R (its place after the going and the water): R is moved out of any solid it has stepped into.
// who: the mover (its hold-up is counted on it); own: a thing it may enter (its post). Returns true if it was turned.
export function keepOut(m, who, x0, y0, R, own, heavy) {
  if (x0 === undefined) return false;
  const t = m.t;
  if (!m._solids.get(key((R.x / CELL) | 0, (R.y / CELL) | 0))) { who._held = 0; return false; }
  let hit = false;
  const pad = Math.min(C.solids.padMax || 0, (who.r || 1.6) * (C.solids.pad || 0));
  // (GC 0.99.13) up to three passes: out of one solid can be into the next (a base's spawners stand close), so it is looked at again
  for (let pass = 0; pass < 3; pass++) {
  const l = m._solids.get(key((R.x / CELL) | 0, (R.y / CELL) | 0)); if (!l) break;
  let moved = false;
  for (let i = 0; i < l.length; i++) {
    const o = l[i];
    if (o.ref === own || (heavy && o.soft)) continue;
    if (o.seg) {     // (GC 0.99.13) a wall: back to its face on the side it came from (or out round its end), keeping its way along
      const hw = o.w / 2 + pad, c = segNear(o, R.x, R.y), qx = R.x - c.x, qy = R.y - c.y, q2 = qx * qx + qy * qy;
      if (q2 >= hw * hw) continue;
      const c0 = segNear(o, x0, y0); let nx = x0 - c0.x, ny = y0 - c0.y, n = Math.hypot(nx, ny);
      if (c.u > 0 && c.u < 1) { const sx = o.x2 - o.x1, sy = o.y2 - o.y1, L = Math.hypot(sx, sy) || 1, fx = -sy / L, fy = sx / L, side = n > 1e-6 ? (fx * nx + fy * ny >= 0 ? 1 : -1) : (fx * qx + fy * qy >= 0 ? 1 : -1); nx = fx * side; ny = fy * side; }
      else { const d = Math.sqrt(q2); if (d > 1e-6) { nx = qx / d; ny = qy / d; } else if (n > 1e-6) { nx /= n; ny /= n; } else { nx = 1; ny = 0; } }
      R.x = c.x + nx * (hw + 0.02); R.y = c.y + ny * (hw + 0.02); hit = moved = true;
      continue;
    }
    const dx = R.x - o.x, dy = R.y - o.y, d2 = dx * dx + dy * dy, r = o.r + (o.soft ? 0 : pad);     // (0.62.8) a mover has a body: its middle keeps that much further off, so it does not walk with half of it in the wall
    if (d2 >= r * r) continue;
    const ex = x0 - o.x, ey = y0 - o.y, e2 = ex * ex + ey * ey;
    if (e2 < r * r * 0.96) {     // (GC 0.99.13) it started inside (put there, or something went up round it): it walks out, never in
      const dR = Math.sqrt(d2), dS = Math.sqrt(e2), far = dR >= dS, k = far ? dR : dS; let ux = k > 1e-3 ? (far ? dx : ex) / k : 1, uy = k > 1e-3 ? (far ? dy : ey) / k : 0;
      const out = Math.min(r + 0.02, k + OUT_STEP);
      // (GC 0.99.13) the way straight out is water (a building on a shore): out round it to the nearest dry side instead
      if (m.terrain.blocked(o.x + ux * (r + 0.5), o.y + uy * (r + 0.5))) {
        const a0 = Math.atan2(uy, ux);
        for (let j = 1; j <= 12; j++) { const a = a0 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.5; if (!m.terrain.blocked(o.x + Math.cos(a) * (r + 0.5), o.y + Math.sin(a) * (r + 0.5))) { ux = Math.cos(a); uy = Math.sin(a); break; } }
      }
      R.x = o.x + ux * out; R.y = o.y + uy * out; hit = moved = true;
      continue;
    }
    // back to the edge, turned round it by the length of the step on the side it was heading (the left if dead on)
    const step = Math.hypot(R.x - x0, R.y - y0), cr = ex * (R.y - y0) - ey * (R.x - x0), a0 = Math.atan2(ey, ex), a = a0 + (cr >= 0 ? 1 : -1) * Math.min(0.5, (step * 0.9) / r);
    R.x = o.x + Math.cos(a) * (r + 0.02); R.y = o.y + Math.sin(a) * (r + 0.02);
    hit = moved = true;
  }
  if (!moved) break;
  }
  if (hit) {
    // held up: a second and a half of it with no ground made, and its route is planned again from where it stands, on the fine
    // grid (GC 0.99.13: it used to be let through for three seconds: walking through the building, as Ramzies saw)
    if (!(who._held > 0)) { who._held = 1; who._hx = x0; who._hy = y0; }
    else if (++who._held > C.solids.giveTicks) {
      if ((who._hx - R.x) ** 2 + (who._hy - R.y) ** 2 < C.solids.giveDist ** 2) { who.nv = null; who.nvc = null; who.dtr = null; who._replan = t; }
      who._held = 0;
    }
  } else if (who._held > 0 && (who._hx - R.x) ** 2 + (who._hy - R.y) ** 2 > 36) who._held = 0;
  return hit;
}

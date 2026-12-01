// (the ground fight's guide, item 7: "the Foundry build and push, by science ... they build forward as they come") THE FOUNDRY'S
// FORWARD POSTS. A Foundry war party hunting the squad stops now and then, out of the fight, and puts up a gun post where it stands
// (a turret on its slab, the same gun a Foundry base has: prop_turret_bots), then goes on; so the ground behind its advance fills
// with posts that shoot whatever of ours comes into reach. Ours shoot them down when nothing else is near (enemies.js), the gunner's
// strikes and the ship gun take them (combat.js damageArea), and a post being put up is half-built and weaker. Never more than
// max standing at once; each party builds one at most every everySec. Every number is in CONFIG.forward.
// (the guide: "they build forward as they come (turrets, walls, an assembler)") Each post goes up with two short walls before it,
// either side of its line of fire (kind 'wall': solid, cover, nothing to shoot; strikes take them down). And once asm.after posts
// stand, a party may put up an ASSEMBLER instead (kind 'asm', one at a time): a machine that turns out a pair of the Foundry's
// lights every asm.everySec, hunting, until it is destroyed (asm.out of its making alive at most).
import { CONFIG as C } from '../config.js';
import { t as tr } from '../i18n.js';
import { turretStep } from './eturret.js';
import { spawnGroup } from './director.js';

const K = () => C.forward;
export function initForward(m) { m.fwd = []; }
export const fwdLive = (m) => (m.fwd || []).filter((p) => !p.dead);
const gunsLive = (m) => (m.fwd || []).filter((p) => !p.dead && p.kind === 'gun').length;
const asmLive = (m) => (m.fwd || []).find((p) => !p.dead && p.kind === 'asm') || null;

export function updateForward(m, dt) {
  if (!m.fwd) m.fwd = [];
  const k = K(), t = m.t;
  for (const p of m.fwd) {
    if (p.dead) continue;
    if (p.build < 1) { p.build = Math.min(1, p.build + dt / (p.kind === 'asm' ? k.asm.buildSec : k.buildSec)); if (p.build >= 1 && p.kind === 'asm') p.makeAt = t + 3; continue; }     // going up: not working yet
    if (p.kind === 'gun') turretStep(m, p, p.x, p.y, dt, k.dmgMul, k.range);
    else if (p.kind === 'asm' && t >= p.makeAt) assemble(m, p);
  }
  if (m.faction.id !== 'bots' || m.over || gunsLive(m) >= k.max) return;
  for (const g of m.groups) {
    if (g.state !== 'hunt' || g.engaged || !g.target || (g.buildAt ?? 0) > t) continue;
    let n = 0; for (const e of g.members) if (!e.dead) n++;
    if (n < k.party) continue;
    const d = Math.hypot(g.target.x - g.cx, g.target.y - g.cy);
    if (d < k.near || d > k.far) continue;     // out of the fight, but near enough that the post will matter
    if (m.fwd.some((p) => !p.dead && (p.x - g.cx) ** 2 + (p.y - g.cy) ** 2 < k.gap * k.gap)) continue;
    if (!m.terrain.isLand(g.cx, g.cy) || m.terrain.blocked(g.cx, g.cy) || (m.inZone && !m.inZone(g.cx, g.cy, -10))) continue;
    g.buildAt = t + k.everySec;
    const face = Math.atan2(g.target.y - g.cy, g.target.x - g.cx), A = k.asm;
    if (!asmLive(m) && gunsLive(m) >= A.after && n >= k.party + 1 && t >= (m.asmAt ?? 0)) {     // an assembler, the forward base's heart
      m.asmAt = t + A.everySite;
      const p = { id: 'fwd' + m.nextId++, kind: 'asm', x: g.cx, y: g.cy, r: A.r, hp: A.hp, maxHp: A.hp, build: 0, face, hurtAt: -9, dead: false, makeAt: 0, made: [] };
      m.fwd.push(p); clearGround(m, p.x, p.y, p.r); m.emit('fwd_build', { x: p.x, y: p.y, kind: 'asm' });
      if (m.visLevel(p.x, p.y) > 0) m.notice(tr('n.asmBuild'), 'bad');
      continue;
    }
    const p = { id: 'fwd' + m.nextId++, kind: 'gun', x: g.cx, y: g.cy, r: k.r, hp: k.hp, maxHp: k.hp, build: 0, face, turret: true, hurtAt: -9, firedAt: -9, dead: false };
    m.fwd.push(p); clearGround(m, p.x, p.y, p.r); walls(m, p);
    m.emit('fwd_build', { x: p.x, y: p.y });
    if (m.visLevel(p.x, p.y) > 0) m.notice(tr('n.fwdBuild'), 'bad');
    if (gunsLive(m) >= k.max) break;
  }
}
// two short walls before a post, either side of its line of fire: each `len` long, `ahead` metres out, `gap` between them;
// solid as three blocks in a row (solids.js)
function walls(m, p) {
  const W = K().wall, fx = Math.cos(p.face), fy = Math.sin(p.face), ux = -fy, uy = fx;
  for (const s of [-1, 1]) {
    const off = W.gap / 2 + W.len / 2, x = p.x + fx * W.ahead + ux * s * off, y = p.y + fy * W.ahead + uy * s * off;
    if (!m.terrain.isLand(x, y) || m.terrain.blocked(x, y)) continue;
    const pieces = [-1, 0, 1].map((i) => ({ x: x + ux * i * W.len / 3, y: y + uy * i * W.len / 3 }));
    m.fwd.push({ id: 'fwd' + m.nextId++, kind: 'wall', x, y, r: W.len / 2, pr: W.thick, pieces, rot: Math.atan2(uy, ux), hp: W.hp, maxHp: W.hp, build: 0, hurtAt: -9, dead: false, of: p.id });
    for (const q of pieces) clearGround(m, q.x, q.y, W.thick);
  }
}
// an assembler at work: a pair of the Foundry's lights out of it, hunting (never more than asm.out of its making alive)
function assemble(m, p) {
  const A = K().asm; p.makeAt = m.t + A.everySec;
  p.made = p.made.filter((e) => !e.dead);
  if (p.made.length + A.pair > A.out) return;
  const g = spawnGroup(m, p.x + Math.cos(p.face) * (p.r + 3), p.y + Math.sin(p.face) * (p.r + 3), 'hunt', { kinds: Array(A.pair).fill('L') });
  p.made.push(...g.members); p.n = (p.n || 0) + g.members.length;     // (n: all it has made)
  m.emit('asm_make', { x: p.x, y: p.y });
}
// (GC 0.99.13) what is put up is set down clear: whoever stands on its ground (the party that builds it, anyone near) steps out to
// its edge as it is assembled, so nobody is left inside a building
function clearGround(m, x, y, r) {
  const R2 = (r + 0.6) ** 2;
  const out = (u) => {
    if (u.dead || u.fly || u.air) return;
    const dx = u.x - x, dy = u.y - y, d2 = dx * dx + dy * dy; if (d2 >= R2) return;
    const d = Math.sqrt(d2) || 1, ux = d2 > 1e-6 ? dx / d : 1, uy = d2 > 1e-6 ? dy / d : 0, nx = x + ux * (r + 0.7), ny = y + uy * (r + 0.7);
    if (!m.terrain.blocked(nx, ny)) { u.x = nx; u.y = ny; }
  };
  for (const e of m.enemies) out(e);
  for (const a of m.alive) if (!a.mounted) out(a);
  for (const c of m.civs) out(c);
}
// a hit on a post: half-built, it takes it doubled; at no health it is down, and lies there
export function hurtFwd(m, p, dmg, by) {
  if (!p || p.dead || !(dmg > 0)) return;
  p.hp -= dmg * (p.build < 1 ? 2 : 1); p.hurtAt = m.t;
  if (by in m.stats.dmg) m.stats.dmg[by] += dmg;
  if (p.hp <= 0) {
    p.dead = true; p.hp = 0; m.stats.fwdDown = (m.stats.fwdDown || 0) + 1;
    m.emit('boom', { x: p.x, y: p.y, r: p.kind === 'asm' ? 8 : p.kind === 'wall' ? 3 : 5, dmg: 0, by: 'base', big: p.kind !== 'wall' });
    if (p.kind !== 'wall') m.notice(tr(p.kind === 'asm' ? 'n.asmDown' : 'n.fwdDown'), 'good');
  }
}
// the nearest standing post within r of (x, y), for ours to shoot when nothing else is near
export function fwdNear(m, x, y, r) {
  let best = null, bd = r * r;
  for (const p of m.fwd || []) { if (p.dead || p.kind === 'wall') continue; const d2 = (p.x - x) ** 2 + (p.y - y) ** 2; if (d2 < bd) { bd = d2; best = p; } }     // (a wall: nothing to shoot)
  return best;
}

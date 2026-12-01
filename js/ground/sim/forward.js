// (the ground fight's guide, item 7: "the Foundry build and push, by science ... they build forward as they come") THE FOUNDRY'S
// FORWARD POSTS. A Foundry war party hunting the squad stops now and then, out of the fight, and puts up a gun post where it stands
// (a turret on its slab, the same gun a Foundry base has: prop_turret_bots), then goes on; so the ground behind its advance fills
// with posts that shoot whatever of ours comes into reach. Ours shoot them down when nothing else is near (enemies.js), the gunner's
// strikes and the ship gun take them (combat.js damageArea), and a post being put up is half-built and weaker. Never more than
// max standing at once; each party builds one at most every everySec. Every number is in CONFIG.forward.
import { CONFIG as C } from '../config.js';
import { t as tr } from '../i18n.js';
import { turretStep } from './eturret.js';

const K = () => C.forward;
export function initForward(m) { m.fwd = []; }
export const fwdLive = (m) => (m.fwd || []).filter((p) => !p.dead);

export function updateForward(m, dt) {
  if (!m.fwd) m.fwd = [];
  const k = K(), t = m.t;
  for (const p of m.fwd) {
    if (p.dead) continue;
    if (p.build < 1) { p.build = Math.min(1, p.build + dt / k.buildSec); continue; }     // going up: not firing yet
    turretStep(m, p, p.x, p.y, dt, k.dmgMul, k.range);
  }
  if (m.faction.id !== 'bots' || m.over || fwdLive(m).length >= k.max) return;
  for (const g of m.groups) {
    if (g.state !== 'hunt' || g.engaged || !g.target || (g.buildAt ?? 0) > t) continue;
    let n = 0; for (const e of g.members) if (!e.dead) n++;
    if (n < k.party) continue;
    const d = Math.hypot(g.target.x - g.cx, g.target.y - g.cy);
    if (d < k.near || d > k.far) continue;     // out of the fight, but near enough that the post will matter
    if (m.fwd.some((p) => !p.dead && (p.x - g.cx) ** 2 + (p.y - g.cy) ** 2 < k.gap * k.gap)) continue;
    if (!m.terrain.isLand(g.cx, g.cy) || m.terrain.blocked(g.cx, g.cy) || (m.inZone && !m.inZone(g.cx, g.cy, -10))) continue;
    g.buildAt = t + k.everySec;
    const p = { id: 'fwd' + m.nextId++, x: g.cx, y: g.cy, r: k.r, hp: k.hp, maxHp: k.hp, build: 0, face: Math.atan2(g.target.y - g.cy, g.target.x - g.cx), turret: true, hurtAt: -9, firedAt: -9, dead: false };
    m.fwd.push(p);
    m.emit('fwd_build', { x: p.x, y: p.y });
    if (m.visLevel(p.x, p.y) > 0) m.notice(tr('n.fwdBuild'), 'bad');
    if (fwdLive(m).length >= k.max) break;
  }
}
// a hit on a post: half-built, it takes it doubled; at no health it is down, and lies there
export function hurtFwd(m, p, dmg, by) {
  if (!p || p.dead || !(dmg > 0)) return;
  p.hp -= dmg * (p.build < 1 ? 2 : 1); p.hurtAt = m.t;
  if (by in m.stats.dmg) m.stats.dmg[by] += dmg;
  if (p.hp <= 0) {
    p.dead = true; p.hp = 0; m.stats.fwdDown = (m.stats.fwdDown || 0) + 1;
    m.emit('boom', { x: p.x, y: p.y, r: 5, dmg: 0, by: 'base', big: true });
    m.notice(tr('n.fwdDown'), 'good');
  }
}
// the nearest standing post within r of (x, y), for ours to shoot when nothing else is near
export function fwdNear(m, x, y, r) {
  let best = null, bd = r * r;
  for (const p of m.fwd || []) { if (p.dead) continue; const d2 = (p.x - x) ** 2 + (p.y - y) ** 2; if (d2 < bd) { bd = d2; best = p; } }
  return best;
}

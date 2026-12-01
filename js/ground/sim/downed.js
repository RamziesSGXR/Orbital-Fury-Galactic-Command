// (the ground fight's guide, piece 4; docs/vision/README.md, call 9) THE VANGUARDS ARE DOWNED, NOT DEAD.
// A Vanguard who takes the last of their health goes down where they fell: out of the fight, lying low. A teammate close by
// comes to them and gets them up (the Combat medic faster). They bleed out if nobody does (Ramzies, 30 November 2026: a slow
// bleed-out, about a minute and a half), and the enemy kills them if it reaches them or keeps hitting them; either way they
// are gone for good, a name for the memorial wall. Once the dropship is called, a teammate who reaches a downed Vanguard
// carries them instead, slower, and they go aboard together; anyone still down when the dropship leaves is left behind, and
// gone. The whole team down at once loses the mission (mission.js). There are no lives and no replacements.
//
// A downed Vanguard stays in m.alive (seen, hit, drawn lying down) but not in m.vgAlive (the squad, its call-ins and its
// guns are the Vanguards on their feet); they are in m.vgDown. Every number is in CONFIG.downed.
import { t as tr } from '../i18n.js';
import { CONFIG as C } from '../config.js';
import { COMMS } from '../data/data.js';
import { bark } from './chatter.js';

const K = () => C.downed;
const near2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const calledOut = (m) => m.phase === 'extract' && ['called', 'landing', 'boarding'].includes(m.extraction.state);

// down they go (combat.js, when a hit takes the last of a Vanguard's health)
export function goDownVg(m, a, by, src) {
  const k = K();
  a.down = { at: m.t, until: m.t + k.bleedSec, by, src, hp: a.maxHp * k.downHp, rev: 0, vg: true };
  a.hp = 1; a.engaged = false; a.vx = 0; a.vy = 0; a.retreat = false; a.helping = null;
  if (a.carrying) { drop(a); }
  if (a.mounted && a.mounted.seats) { a.mounted = null; }
  m.dirtyA = true;
  m.stats.downsH = (m.stats.downsH || 0) + 1;
  const tm = m.teams[a.team]; if (tm) tm.downs = (tm.downs || 0) + 1;
  m.notice(tr('n.vgDown', { who: m.tag(a), s: Math.round(k.bleedSec) }), 'bad');
  m.radio(COMMS.vgDown, 'downH', 1);
  m.emit('vg_down', { x: a.x, y: a.y, id: a.id, team: a.team });
}
// a hit on someone already down: it comes off what they have left (a.down.hp); none left, they are gone
export function hurtDowned(m, a, dmg, who) {
  a.down.hp -= dmg; a.hp = 1;
  if (a.down.hp <= 0) lose(m, a, who, a.lastSrc);
}
function lose(m, a, by, src, why = null) {
  const d = a.down; a.down = null; a.carriedBy = null;
  m.killAlly(a, by || (d && d.by) || 'enemy', src || (d && d.src), why);
}
function drop(h) { const c = h.carrying; h.carrying = null; if (c) c.carriedBy = null; }

// every tick, after the squad has moved (mission.js)
export function updateDowned(m, dt) {
  const k = K(), t = m.t, list = m.vgDown;
  if (!list.length) { for (const a of m.vgAlive) { a.helping = null; if (a.carrying) drop(a); } return; }
  const wounded = !!(m.order && m.order.kind === 'wounded'), out = calledOut(m) || wounded;     // (item 2) ordered to get the wounded out: carried, not got up
  const seek = k.seekR * (wounded ? C.orders.seekMul : 1);
  for (const a of list) {
    if (a.dead || !a.down) continue;
    // carried: they go where the one carrying them goes
    if (a.carriedBy) {
      const h = a.carriedBy;
      if (h.dead || h.down || h.boarded) { a.carriedBy = null; if (h.carrying === a) h.carrying = null; }
      else { a.x = h.x + Math.cos(h.face || 0) * -0.6; a.y = h.y + Math.sin(h.face || 0) * -0.6; a.down.until = Math.max(a.down.until, t + 1); continue; }
    }
    // the enemy standing over them finishes them; a bleed-out that runs its course does too
    let over = 0; m.eGrid.near(a.x, a.y, k.finishR, (e) => { if (!e.dead && !e.boss) over++; });
    if (over) { a.down.hp -= Math.min(3, over) * k.finishDps * dt; a.hurtAt = t; }
    if (a.down.hp <= 0) { lose(m, a, 'enemy', a.down.src); continue; }
    if (t >= a.down.until) { lose(m, a, a.down.by, a.down.src, 'bleed'); continue; }
  }
  // who goes to whom: each downed Vanguard gets the nearest teammate on their feet within reach who is not already busy
  const busy = new Set();
  for (const h of m.vgAlive) {
    if (h.helping && (h.helping.dead || !h.helping.down || h.helping.carriedBy || h.mounted || near2(h, h.helping) > seek * seek)) h.helping = null;
    if (h.helping) busy.add(h.helping);
  }
  for (const a of list) {
    if (a.dead || !a.down || a.carriedBy || busy.has(a)) continue;
    let best = null, bd = seek * seek;
    for (const h of m.vgAlive) { if (h.dead || h.down || h.mounted || h.helping || h.carrying || h.boarded) continue; const d2 = near2(h, a); if (d2 < bd) { bd = d2; best = h; } }
    if (best) { best.helping = a; busy.add(a); if (m.crng.next() < 0.6) bark(m, best, 'medic', '', true); }
  }
  // at their side: up they get, or, with the dropship called, up on a shoulder
  for (const h of m.vgAlive) {
    h.reviving = null;
    const a = h.helping; if (!a || near2(h, a) > k.reviveR * k.reviveR) continue;
    if (out) { h.helping = null; h.carrying = a; a.carriedBy = h; a.down.rev = 0; m.notice(tr('n.vgCarried', { who: m.tag(h), what: m.tag(a) }), 'good'); m.emit('vg_carried', { id: a.id, by: h.id }); continue; }
    a.down.rev += dt * (h.medic > 0 ? k.medicMul : 1);
    a.down.until = Math.max(a.down.until, t + 1);     // (nobody bleeds out with a teammate working on them)
    h.reviving = a;
    if (a.down.rev >= k.reviveSec) {
      a.down = null; a.hp = Math.round(a.maxHp * k.reviveHp); h.helping = null; h.reviving = null; m.dirtyA = true;
      m.stats.upsH = (m.stats.upsH || 0) + 1;
      m.emit('heal', { x: h.x, y: h.y, tx: a.x, ty: a.y, id: a.id });
      m.emit('vg_up', { id: a.id, x: a.x, y: a.y, by: h.id });
      m.notice(tr('n.vgUp', { who: m.tag(h), what: m.tag(a) }), 'good');
    }
  }
}
// the dropship has gone: whoever is still down on the ground is left behind, and gone (extract.js)
export function leaveDowned(m) {
  for (const a of [...m.vgDown]) if (!a.dead && a.down && !a.boarded) lose(m, a, 'enemy', null, 'left');
}

// (the ground fight's guide, item 3) The fleet overhead in a mission: what it does by itself, besides the strikes on the
// gunner's keys (data/fleet.js makes those). Corvettes are point defence over the squad: every few seconds each one fires on
// an enemy dropship or warp barge coming in low within reach of the squad, and can bring it down before it lands. Transports
// carry the field works: each brings works charges (a turret, a tower, a bridge: a cargo drop each; wire and foxholes are
// dug on the spot and need none), and a spent charge comes back after a while. There are no credits to spend in the ground
// fight (Ramzies, 30 November 2026: troops and works come from the transports). Every number is in CONFIG.fleet.
import { t as tr } from '../i18n.js';
import { CONFIG as C } from '../config.js';
import { countOf, ORDER } from '../data/fleet.js';
import { damageDrop } from './reinforce.js';

const K = () => C.fleet;
export function initFleet(m) {
  const n = countOf((m.kit && m.kit.fleet) || []), k = K();
  m.fleet = { n, pdAt: 0, works: { n: n.transport * k.worksPer, max: n.transport * k.worksPer, next: 0 } };
}
// a works charge for a cargo drop; false when none is left (or no transport is overhead)
export function useWork(m) {
  const w = m.fleet && m.fleet.works; if (!w) return true;
  if (w.n < 1) return false;
  w.n--; if (!w.next) w.next = m.t + K().worksSec / Math.max(1, m.fleet.n.transport);
  return true;
}
// (item 3) a threat to orbit: the Foundry's defence cannon hits a ship, and that ship's guns are down for a while
export function fleetHit(m) {
  const p = m.player; if (!p) return;
  const cand = [1, 2, 3, 4].filter((i) => p.slots[i] && p.slots[i].type === 'orb');
  if (!cand.length) return;
  const i = cand[m.rng.int(cand.length)], s = p.slots[i], sec = K().cannonSilence;
  s.readyAt = Math.max(s.readyAt, m.t) + sec;
  m.notice(tr('n.shipHit', { what: tr('fleet.' + ORDER[i - 1]), s: Math.round(sec) }), 'bad');
  m.emit('ship_hit', { slot: i });
}
export function updateFleet(m, dt) {
  const F = m.fleet; if (!F) return;
  const k = K(), t = m.t, w = F.works;
  if (w.n < w.max && w.next && t >= w.next) { w.n++; w.next = w.n < w.max ? t + k.worksSec / Math.max(1, F.n.transport) : 0; m.emit('works_back', { n: w.n }); }
  // point defence: the corvettes take turns
  if (!F.n.corvette || t < F.pdAt || !m.drops || !m.drops.length) return;
  F.pdAt = t + k.pdEvery / F.n.corvette;
  const hx = m.hx ?? m.cx, hy = m.hy ?? m.cy, R2 = k.pdReach * k.pdReach;
  let best = null, bd = R2;
  for (const d of m.drops) {
    if (d.dead || d.state === 'down' || d.hp <= 0 || d.mom) continue;
    const q = (d.x - hx) ** 2 + (d.y - hy) ** 2;
    if (q < bd) { bd = q; best = d; }
  }
  if (!best) return;
  m.emit('tracer', { x: best.x + 30, y: best.y - 260, tx: best.x, ty: best.y, s: 't', hit: true, big: true, fl: 0.25, snd: 'rocket', sam: true, pd: true });
  const hp = best.hp;
  damageDrop(m, best, k.pdDmg, 'player', true);
  if (best.hp <= 0 && hp > 0 && t - (F.saidAt || -99) > 8) { F.saidAt = t; m.notice(tr('n.pdDown'), 'good'); }
}

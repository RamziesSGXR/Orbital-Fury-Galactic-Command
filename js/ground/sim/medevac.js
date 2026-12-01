// (the ground fight's guide, item 2: the team's order "get the wounded out"; item 3: the transport overhead's medevac) THE MEDEVAC.
// Ordered to get the wounded out (mission.teamOrder('wounded')), the team picks up its downed instead of working on them where
// they lie (downed.js) and carries them back to the landing zone; the transport overhead puts a dropship down there when the
// first of them comes near, and a teammate carried to it goes aboard: out of the fight, back to the ship, wounded in the debrief.
// The one who carried them goes back to the team. When nobody is left down (lifted out, got up, or gone) the order is done, the
// dropship climbs away, and the team carries on with its own plan. Every number is in CONFIG.orders.medevac.
import { CONFIG as C } from '../config.js';
import { COMMS } from '../data/data.js';
import { t as tr } from '../i18n.js';

const K = () => C.orders.medevac;
const d2 = (a, x, y) => (a.x - x) ** 2 + (a.y - y) ** 2;

export function updateMedevac(m, dt) {
  const t = m.t, k = K();
  if (m.order && m.phase !== 'objective' && m.phase !== 'clear') m.order = null;     // pulling out: the extraction takes everyone
  const mv = m.medevac;
  if (mv && mv.state !== 'gone') fly(m, mv, t, k);
  const o = m.order;
  if (!o || o.kind !== 'wounded') return;
  const carriers = m.vgAlive.filter((h) => h.carrying);
  // the dropship is called down when the first of them comes near the landing zone
  if ((!m.medevac || m.medevac.state === 'gone' || m.medevac.state === 'up') && carriers.some((h) => d2(h, o.x, o.y) < k.callR * k.callR)) {
    m.medevac = { state: 'in', x: o.x, y: o.y, at: t, downAt: t + k.inSec, upAt: Infinity, goneAt: Infinity, n: 0 };
    m.radio(COMMS.medevacIn, 'medevac', 0); m.emit('medevac_in', { x: o.x, y: o.y });
  }
  const M = m.medevac;
  if (M && M.state === 'down') for (const h of carriers) if (d2(h, M.x, M.y) < k.r * k.r) lift(m, h, M);
  // done: nobody left down and nobody being carried
  if (!m.vgDown.length && !m.vgAlive.some((h) => h.carrying)) {
    m.order = null;
    if (M && (M.state === 'down' || M.state === 'in')) { M.state = 'up'; M.upAt = t; M.goneAt = t + k.upSec; }
    m.radio(COMMS.teamWoundedOut, 'teamorder', 1); m.emit('team_order', { kind: 'plan', done: 'wounded' });
  }
}
// a carried teammate goes aboard: out of the fight, back to the ship (mission.js counts them back, wounded)
function lift(m, h, M) {
  const a = h.carrying; h.carrying = null; if (!a) return;
  a.carriedBy = null; a.down = null; a.dead = true; a.boarded = true; a.medevac = true; m.dirtyA = true;
  const tm = m.teams[a.team]; if (tm && tm.vg === a) { tm.vg = null; tm.boarded = true; }
  M.n++; m.stats.medevac = (m.stats.medevac || 0) + 1;
  m.notice(tr('n.medevac', { who: m.tag(a) }), 'good');
  m.emit('board', { x: a.x, y: a.y, type: 'H', medevac: true });
}
// the dropship: in (coming down), down (on the ground, taking them aboard), up (climbing away), gone
function fly(m, M, t, k) {
  if (M.state === 'in' && t >= M.downAt) M.state = 'down';
  if (M.state === 'down' && (!m.order || m.order.kind !== 'wounded')) { M.state = 'up'; M.upAt = t; M.goneAt = t + k.upSec; }
  if (M.state === 'up' && t >= M.goneAt) M.state = 'gone';
}
// how high it is (0 on the ground, 1 high overhead), for the picture
export function medevacAlt(m) {
  const M = m.medevac, k = K(); if (!M || M.state === 'gone') return null;
  if (M.state === 'in') return Math.max(0, (M.downAt - m.t) / k.inSec);
  if (M.state === 'up') return Math.min(1, (m.t - M.upAt) / k.upSec);
  return 0;
}

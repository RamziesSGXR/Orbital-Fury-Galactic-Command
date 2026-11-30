// (0.18) Infantry already on the ground: now and then a squad of them is holding the site the Vanguards are heading for (a launch
// site, an evacuation site, an oil pump, the VIP's pickup point) when the mission starts. They are the player's from the start;
// the site still needs the Vanguards to get there and start the work. The briefing says so (mission.defenders).
import { CONFIG as C } from '../config.js';
import { RNG } from '../util/rng.js';
import { rollRoles, setSquadOrder } from './infantry.js';
import { infantryStats } from '../data/kit.js';

const SITE = { nuke: (o) => ({ x: o.x, y: o.y }), evac: (o) => ({ x: o.x, y: o.y }), oil: (o) => ({ x: o.x, y: o.y }), vip: (o) => ({ x: o.dx, y: o.dy }) };

export function setupDefenders(m) {
  m.defenders = null;
  const S = C.infantry, rng = new RNG((m.seed ^ 0x3d1f2a77) >>> 0);       // (a stream of its own: the rest of the map is the same)
  const o = m.objectives.find((q) => SITE[q.type]);
  let p, type;
  if (o) { if (m.noDefenders || rng.next() >= S.defendChance) return; p = SITE[o.type](o); type = o.type; }
  else if (S.garrisonLz && !m.noDefenders && m.lz) { p = { x: m.lz.x, y: m.lz.y }; type = 'lz'; }     // (GC 0.98.3) a base's garrison on an assault with no site to hold (a fortress): it holds the landing zone (it did nothing)
  else return;
  const st = infantryStats(m.kit), n = Math.min(S.defendN, st.max);
  const sq = m.infantry.squads[0];
  for (const role of rollRoles(m, n, st)) {
    let x = p.x + rng.range(-10, 10), y = p.y + rng.range(-10, 10);
    if (!m.terrain.isLand(x, y)) { const l = m.terrain.nearestLand(x, y, 40) || p; x = l.x; y = l.y; }
    const a = m.addAlly('S', x, y, { role }); a.sq = sq.i;
  }
  setSquadOrder(m, sq, 'protect', p.x, p.y);
  sq.n = n;
  m.defenders = { type, x: p.x, y: p.y, n };
}

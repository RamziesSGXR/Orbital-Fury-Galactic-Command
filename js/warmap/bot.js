// A PLAYER FOR THE TESTS (test/warmap.mjs): plays our side the plain way, so a whole war can be run headless. It builds
// a barracks, transports and warships, claims what nobody holds, strikes the nearest enemy world it can beat, and lands
// once it holds the orbit. Battles are left to whoever drives it (the test resolves them).
// (step 5) Against any of the enemies, one or several: the nearest enemy world is its target, whoever holds it.
import { build, staging } from './ai.js';

const MIX = ['frigate', 'transport', 'destroyer', 'corvette', 'cruiser', 'frigate', 'transport', 'destroyer'];
export function botThink(g, me = 'fed', o = {}) {
  if (g.over) return;
  const foe = (s) => s && s !== me, troops = (f) => g.troopsOf(f.ships), idle = (f) => f.at != null && !f.path.length;
  build(g, me, { mix: MIX, reserve: 100, stationTo: 3, ground: (w) => (!w.slots.includes('barracks') ? 'barracks' : !w.slots.includes('mine') ? 'mine' : !g.labs(me) && w.capital ? 'lab' : 'defences') });
  // (step 5) research the next clearance when there are credits to spare
  if (!g.research && g.canResearch(me).ok && g.credits[me] >= g.canResearch(me).cost + 300) g.startResearch(me);
  if (o.passive) return;
  const fleets = g.fleets.filter((f) => f.side === me && f.guard == null).sort((a, b) => g.value(b.ships) - g.value(a.ships)), main = fleets[0];
  if (!main) return;
  for (const f of fleets) {
    if (!idle(f)) continue;
    // where we hold orbit over a world of theirs with troops aboard: land
    if (foe(g.W(f.at).owner) && g.canLand(f.at, me).ok) { g.land(f.at, me); return; }
    if (f !== main) {
      // a column with troops aboard claims what nobody holds (as the enemies' do); otherwise it joins the main fleet
      const free = g.worlds.filter((w) => !w.owner && !g.hostileAt(me, w.id).length && !g.fleets.some((o) => o !== f && o.side === me && g.goal(o) === w.id)).sort((a, b) => g.routeDays(f.at, a.id) - g.routeDays(f.at, b.id));
      if (g.size !== 'small' && troops(f) > 0.05 && free.length) { if (g.W(f.at).owner || g.hostileAt(me, f.at).length) g.move(f.id, free[0].id); continue; }
      if (main.at != null && main.at !== f.at) g.move(f.id, main.at); else if (main.at === f.at) g.merge(f.id, main.id); continue;
    }
    // the main fleet: claim, then strike
    const free = g.worlds.filter((w) => !w.owner && !g.hostileAt(me, w.id).length).sort((a, b) => g.routeDays(f.at, a.id) - g.routeDays(f.at, b.id));
    if (troops(f) > 0.05 && free.length && free[0].id !== f.at) { g.move(f.id, free[0].id); continue; }
    if (free.length && free[0].id === f.at) continue;
    const t = g.worlds.filter((w) => foe(w.owner)).sort((a, b) => g.routeDays(f.at, a.id) - g.routeDays(f.at, b.id))[0];
    if (!t) continue;
    const there = g.value(g.hostileAt(me, t.id)), L = g.landingOf(me, f.ships, t), enough = L.A >= 1.15 * L.D;
    if (g.value(f.ships) >= Math.max(1500, 1.3 * there) && enough) g.move(f.id, t.id);
    else { const home = staging(g, me); if (home && home.id !== f.at && (!enough || g.W(f.at).owner !== me)) g.move(f.id, home.id); }
  }
}

// THE FOUNDRY ON THE MAP (docs/vision/war-map.md pillar 5: "the Foundry push slow and heavy"). Every AI.think days it
// builds (its capital's station up, mines and defences, heavy hulls from its yards), sends a small column out to claim
// what nobody holds, answers a fleet of ours coming at one of its worlds when it can beat it, and otherwise gathers one
// strike fleet at the world nearest our capital until it clearly outweighs what is at its target, then pushes there a
// hop at a time and lands. It never runs. It sees the whole map (it is the machine).
// (step 5) Each enemy thinks so, with its own yards' mix (AI.by): the Molt in swarms, the Talon light and fast (their own
// ways of war come on top, in sim.js). Its targets are your worlds first; another enemy's count as AI.rivalFar times
// further off, so they fight each other where they meet, but with less appetite than they have for you.
import { SHIPS } from '../space/config.js';
import { AI, STATION, CLEARANCE } from './config.js';

const cls = (key) => SHIPS[key].cls;
const val = (g, ships) => g.value(ships);
const idle = (f) => f.at != null && !f.path.length;

// an enemy's settings: AI, with its own on top
export const aiOf = (side) => ({ ...AI, ...((AI.by && AI.by[side]) || {}) });
const mem = (g, me) => (g.ai[me] ||= { t: 0, mix: 0 });
// the world of `side`'s nearest the capital it is after (an enemy's: ours; ours: the nearest enemy's): where a strike fleet waits
export function staging(g, side) {
  const caps = side === 'fed' ? g.foesOf('fed').map((s) => g.capitalOf(s)).filter(Boolean) : [g.capitalOf('fed')], own = g.holds(side);
  const home = g.capitalOf(side) || own[0]; if (!home) return null;
  const tgt = caps.sort((a, b) => g.routeDays(home.id, a.id) - g.routeDays(home.id, b.id))[0]; if (!tgt) return home;
  let best = null, bd = Infinity; for (const w of own) { const d = g.routeDays(w.id, tgt.id); if (d < bd) { bd = d; best = w; } }
  return best || g.capitalOf(side);
}

// spend: the capital's station first, then the ground, then ships in the mix's order
export function build(g, me, o = {}) {
  const A0 = aiOf(me), A = mem(g, me), mix = o.mix || A0.mix, reserve = o.reserve ?? A0.reserve, cap = g.capitalOf(me), front = staging(g, me);
  const S = (w, to) => { if (w && w.owner === me && w.station < to && !w.sBuild) { const q = g.canRaise(w.id, me); if (q.ok && g.credits[me] - q.cost >= reserve) g.raiseStation(w.id, me); } };
  S(cap, o.stationTo ?? A0.stationTo); if (front && front !== cap) S(front, 2);
  // near the fleet cap with credits to spare: more stations, for more command points
  if (g.used(me) >= g.cap(me) - 2 && g.credits[me] > reserve + 900 && (g.credits[me] > 3000 || !g.holds(me).some((w) => w.sBuild))) S(g.holds(me).filter((w) => w.station < 3 && !w.sBuild).sort((a, b) => a.station - b.station)[0], 3);
  for (const w of g.holds(me)) {
    if (w.gBuild || g.credits[me] < 700 + reserve) continue;
    const i = w.slots.indexOf(null); if (i < 0) continue;
    const near = g.neighbours(w.id).some((j) => g.W(j).owner && g.W(j).owner !== me);
    const want = (o.ground || ((ww) => (!ww.slots.includes('mine') ? 'mine' : near ? 'defences' : 'mine')))(w);
    if (want && g.canBuild(w.id, i, want, me).ok) g.buildGround(w.id, i, want, me);
  }
  const yards = g.holds(me).filter((w) => w.station >= 1).sort((a, b) => (b === cap) - (a === cap) || b.station - a.station);
  for (const w of yards) {
    if (w.yard.length >= (w === cap ? 2 : 1)) continue;
    // what it is short of first (troop hulls, when its landing would fall short), then the mix in turn
    const ok = (c) => SHIPS[`${me}_${c}`] && w.station >= (STATION.needs[c] || 9) && (CLEARANCE.ships[c] || 9) <= g.clear[me];     // (its yard can build it, at its clearance)
    const pre = (o.prefer || []).find(ok);
    if (pre) { const key = `${me}_${pre}`, q = g.canQueue(w.id, key, me); if (q.ok && g.credits[me] - q.cost >= reserve) g.queueShip(w.id, key, me); continue; }
    for (let k = 0; k < mix.length; k++) {
      const c = mix[(A.mix + k) % mix.length], key = `${me}_${c}`;
      if (!ok(c)) continue;
      const q = g.canQueue(w.id, key, me);
      if (q.ok && g.credits[me] - q.cost >= reserve) { g.queueShip(w.id, key, me); A.mix = (A.mix + k + 1) % mix.length; }
      break;
    }
  }
}

export function think(g, me) {
  if (g.over || !g.alive(me)) return;
  const A0 = aiOf(me), A = mem(g, me), mine = () => g.fleets.filter((f) => f.side === me), hostile = (s) => s && s !== me;
  // how far off a world seems to it: ours as it is, another enemy's further (less appetite), its own not at all
  const far = (from, w) => (w.owner === 'fed' ? 1 : hostile(w.owner) ? AI.rivalFar : Infinity) * g.routeDays(from, w.id);
  // the strike fleet: the one it named, while it lives; else the strongest
  let main = g.F(A.main);
  if (!main || main.side !== me) { main = mine().sort((a, b) => val(g, b.ships) - val(g, a.ships))[0] || null; A.main = main ? main.id : null; }
  // short of troops for the nearest world it is after (counting what is already coming to join): build troop hulls first
  const near = main && main.at != null ? g.worlds.filter((w) => hostile(w.owner)).sort((a, b) => far(main.at, a) - far(main.at, b))[0] : null;
  const all = mine().flatMap((f) => f.ships), L = near ? g.landingOf(me, all, near) : null;
  build(g, me, { prefer: L && L.A < A0.landOver * L.D * 1.1 ? A0.troopHulls : [] });
  if (!main) return;
  const troops = (f) => g.troopsOf(f.ships);
  // claim what nobody holds: the columns with troops that are not the strike fleet
  const free = g.worlds.filter((w) => !w.owner && !g.hostileAt(me, w.id).length);
  const aimed = new Set(mine().filter((f) => f !== main && f.path.length).map((f) => g.goal(f)));
  for (const f of mine()) {
    if (f === main || !idle(f)) continue;
    if (troops(f) > 0.05 && free.length) {
      if (!g.W(f.at).owner && !g.hostileAt(me, f.at).length) continue;     // claiming here now
      const t = free.filter((w) => !aimed.has(w.id)).sort((a, b) => g.routeDays(f.at, a.id) - g.routeDays(f.at, b.id))[0];
      if (t) { g.move(f.id, t.id); aimed.add(t.id); continue; }
    }
    // nothing to claim, or no troops: join the strike fleet
    const to = main.at != null ? main.at : g.goal(main);
    if (to !== f.at) g.move(f.id, to); else if (main.at === f.at) g.merge(f.id, main.id);
  }
  if (!idle(main)) return;
  // a fleet of ours (or a rival's) on its way to a world of its own that the strike fleet can beat: meet it there
  for (const e of g.fleets) {
    if (!hostile(e.side)) continue;     // (one coming at a world of its own, or one already sitting over it)
    const to = g.goal(e), w = g.W(to); if (w.owner !== me) continue;
    const eta = g.eta(e), d = g.routeDays(main.at, to);
    if (val(g, main.ships) >= 1.1 * val(g, e.ships) && d <= eta + 1 && to !== main.at) { g.move(main.id, to); return; }
  }
  // strike: the nearest world it can take (ours first: another enemy's seem further), if it outweighs what is there and brings enough troops
  const targets = g.worlds.filter((w) => hostile(w.owner)).map((w) => ({ w, d: far(main.at, w) })).filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d);
  for (const { w } of targets.slice(0, 3)) {
    const there = val(g, g.hostileAt(me, w.id)) + 0.5 * g.neighbours(w.id).reduce((a, j) => a + val(g, g.shipsAt(w.owner, j)), 0);
    const need = Math.max(1200, A0.strike * there), L = g.landingOf(me, main.ships, w);
    if (val(g, main.ships) >= need && L.A >= A0.landOver * L.D) { g.move(main.id, w.id); return; }
  }
  // not yet: wait at the front, where the troops come aboard (from a world not its own, once its landing could not win)
  const st = staging(g, me), here = g.W(main.at), short = here.owner !== me && (!hostile(here.owner) || g.landingOf(me, main.ships, here).A < A0.landOver * g.garrison(here));
  if (st && st.id !== main.at && (here.owner === me || short)) g.move(main.id, st.id);
}

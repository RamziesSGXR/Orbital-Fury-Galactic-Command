// THE FOUNDRY ON THE MAP (docs/vision/war-map.md pillar 5: "the Foundry push slow and heavy"). Every AI.think days it
// builds (its capital's station up, mines and defences, heavy hulls from its yards), sends a small column out to claim
// what nobody holds, answers a fleet of ours coming at one of its worlds when it can beat it, and otherwise gathers one
// strike fleet at the world nearest our capital until it clearly outweighs what is at its target, then pushes there a
// hop at a time and lands. It never runs. It sees the whole map (it is the machine).
import { SHIPS } from '../space/config.js';
import { AI, FOE, STATION, CLEARANCE } from './config.js';

const cls = (key) => SHIPS[key].cls;
const val = (g, ships) => g.value(ships);
const idle = (f) => f.at != null && !f.path.length;

// the world of `side`'s nearest the other's capital: where a strike fleet waits
export function staging(g, side) {
  const tgt = g.capitalOf(FOE[side]).id, own = g.holds(side);
  let best = null, bd = Infinity; for (const w of own) { const d = g.routeDays(w.id, tgt); if (d < bd) { bd = d; best = w; } }
  return best || g.capitalOf(side);
}

// spend: the capital's station first, then the ground, then ships in the mix's order
export function build(g, me, o = {}) {
  const mix = o.mix || AI.mix, reserve = o.reserve ?? AI.reserve, cap = g.capitalOf(me), front = staging(g, me);
  const S = (w, to) => { if (w && w.owner === me && w.station < to && !w.sBuild) { const q = g.canRaise(w.id, me); if (q.ok && g.credits[me] - q.cost >= reserve) g.raiseStation(w.id, me); } };
  S(cap, o.stationTo ?? AI.stationTo); if (front !== cap) S(front, 2);
  // near the fleet cap with credits to spare: more stations, for more command points
  if (g.used(me) >= g.cap(me) - 2 && g.credits[me] > reserve + 900 && (g.credits[me] > 3000 || !g.holds(me).some((w) => w.sBuild))) S(g.holds(me).filter((w) => w.station < 3 && !w.sBuild).sort((a, b) => a.station - b.station)[0], 3);
  for (const w of g.holds(me)) {
    if (w.gBuild || g.credits[me] < 700 + reserve) continue;
    const i = w.slots.indexOf(null); if (i < 0) continue;
    const near = g.neighbours(w.id).some((j) => g.W(j).owner === FOE[me]);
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
      const c = mix[(g.ai.mix + k) % mix.length], key = `${me}_${c}`;
      if (!ok(c)) continue;
      const q = g.canQueue(w.id, key, me);
      if (q.ok && g.credits[me] - q.cost >= reserve) { g.queueShip(w.id, key, me); g.ai.mix = (g.ai.mix + k + 1) % mix.length; }
      break;
    }
  }
}

export function think(g, me) {
  if (g.over) return;
  const foe = FOE[me], mine = () => g.fleets.filter((f) => f.side === me);
  // the strike fleet: the one it named, while it lives; else the strongest
  let main = g.F(g.ai.main);
  if (!main || main.side !== me) { main = mine().sort((a, b) => val(g, b.ships) - val(g, a.ships))[0] || null; g.ai.main = main ? main.id : null; }
  // short of troops for the nearest world of ours (counting what is already coming to join): build troop hulls first
  const near = main && main.at != null ? g.holds(foe).sort((a, b) => g.routeDays(main.at, a.id) - g.routeDays(main.at, b.id))[0] : null;
  const all = mine().flatMap((f) => f.ships), L = near ? g.landingOf(me, all, near) : null;
  build(g, me, { prefer: L && L.A < AI.landOver * L.D * 1.1 ? AI.troopHulls : [] });
  if (!main) return;
  const troops = (f) => g.troopsOf(f.ships);
  // claim what nobody holds: the columns with troops that are not the strike fleet
  const free = g.worlds.filter((w) => !w.owner && !g.shipsAt(foe, w.id).length);
  const aimed = new Set(mine().filter((f) => f !== main && f.path.length).map((f) => g.goal(f)));
  for (const f of mine()) {
    if (f === main || !idle(f)) continue;
    if (troops(f) > 0.05 && free.length) {
      if (!g.W(f.at).owner && !g.shipsAt(foe, f.at).length) continue;     // claiming here now
      const t = free.filter((w) => !aimed.has(w.id)).sort((a, b) => g.routeDays(f.at, a.id) - g.routeDays(f.at, b.id))[0];
      if (t) { g.move(f.id, t.id); aimed.add(t.id); continue; }
    }
    // nothing to claim, or no troops: join the strike fleet
    const to = main.at != null ? main.at : g.goal(main);
    if (to !== f.at) g.move(f.id, to); else if (main.at === f.at) g.merge(f.id, main.id);
  }
  if (!idle(main)) return;
  // a fleet of ours on its way to a world of theirs that the strike fleet can beat: meet it there
  for (const e of g.fleets) {
    if (e.side !== foe) continue;     // (one coming at a world of theirs, or one already sitting over it)
    const to = g.goal(e), w = g.W(to); if (w.owner !== me) continue;
    const eta = g.eta(e), d = g.routeDays(main.at, to);
    if (val(g, main.ships) >= 1.1 * val(g, e.ships) && d <= eta + 1 && to !== main.at) { g.move(main.id, to); return; }
  }
  // strike: the nearest world of ours it can take, if it outweighs what is there and brings enough troops
  const targets = g.holds(foe).map((w) => ({ w, d: g.routeDays(main.at, w.id) })).filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d);
  for (const { w } of targets.slice(0, 3)) {
    const there = val(g, g.shipsAt(foe, w.id)) + 0.5 * g.neighbours(w.id).reduce((a, j) => a + val(g, g.shipsAt(foe, j)), 0);
    const need = Math.max(1200, AI.strike * there), L = g.landingOf(me, main.ships, w);
    if (val(g, main.ships) >= need && L.A >= AI.landOver * L.D) { g.move(main.id, w.id); return; }
  }
  // not yet: wait at the front, where the troops come aboard (from a world not its own, once its landing could not win)
  const st = staging(g, me), here = g.W(main.at), short = here.owner !== me && (here.owner !== foe || g.landingOf(me, main.ships, here).A < AI.landOver * g.garrison(here));
  if (st && st.id !== main.at && (here.owner === me || short)) g.move(main.id, st.id);
}

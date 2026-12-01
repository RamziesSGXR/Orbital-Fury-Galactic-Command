// THE STATION'S DEFENCE, WEIGHED (docs/vision/station.md section 9, items 6 and 7; decided by the direction, the hub,
// 1 December 2026: what the station game and the war map let you build is what fights in the fleet battle).
// A fought battle puts the station in as built (js/space/station.js stationDef). A resolved one weighs it: the parts that
// fight (js/warmap/config.js STATION.part, counted by stationDefOf) come to so many credits of ships, and these are the
// ships of ours it is weighed as, the biggest first (a cruiser only from STATION.cruiserFrom). Each time a station was
// crippled since it was last opened takes STATION.hurt of it off. Used by the war map's resolve (js/warmap/sim.js
// stationGuns) and the station game's raids (js/orbit/story.js). No DOM, no three.js.
import { SHIPS } from '../space/config.js';
import { STATION, stationDefOf } from '../warmap/config.js';

export { stationDefOf };
// what the defences are worth, in credits of ships
export const defValue = (def) => Object.entries(def || {}).reduce((a, [k, n]) => a + (STATION.part[k] || 0) * n, 0);
// the ship classes a station's defences are weighed as (['cruiser', 'destroyer', ...])
export function defShips(def, hurt = 0) {
  let v = defValue(def) * Math.max(0.25, 1 - STATION.hurt * hurt);
  const out = [];
  for (const c of ['cruiser', 'destroyer', 'frigate', 'corvette']) { const cost = SHIPS[`fed_${c}`].cost; while (v >= (c === 'cruiser' ? STATION.cruiserFrom : cost)) { out.push(c); v -= cost; } }
  if (v >= SHIPS.fed_corvette.cost / 2) out.push('corvette');
  return out;
}

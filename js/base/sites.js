// THE WORLD'S SITES (the war map; docs/vision/fob-commander.md section 6, "the world's ground slots are sites on the land").
// In a campaign a world's ground slots are places out on the base's land, one for each point of the world's size. The game
// places them round the command post (Ramzies): on an ore field or a biofuel seep for a mine, on high ground for defences,
// on open flats for the rest. A slot building stands on its site; what stands on a site is what fills its slot on the map
// (js/modes/base.js). Only in a campaign: FOB Commander played alone has no sites.
import { GROUND } from './site.js';

export const SITE_KINDS = {
  ore:   { name: 'Ore field', short: 'ORE', col: '#e6783c' },
  seep:  { name: 'Biofuel seep', short: 'SEEP', col: '#b46cff' },
  ridge: { name: 'High ground', short: 'RIDGE', col: '#7fe9e0' },
  flat:  { name: 'Open flat', short: 'FLAT', col: '#e6eadc' },
};
const NEAR = 12, FAR = 34, FAR_DEPOSIT = 60, GAP = 10, FOOT = 2;     // tiles from the command post (a deposit may lie farther: a mine needs one); between sites; half the open ground a site needs

// n sites, as [{ i, x, z, kind }] (x, z: the tile at the site's middle), placed once when the base is founded in a campaign
export function makeSites(sim, n) {
  const N = sim.N, T = sim.terr, H = sim.hgt, M = H ? Math.round(Math.sqrt(H.length)) : 0;
  const [cx, cz] = sim.heart ? sim.heart() : [N / 2, N / 2];     // (the landing: the sites are found round the landing zone, before there is a post)
  const h = (x, z) => (H ? H[Math.max(0, Math.min(M - 1, z)) * M + Math.max(0, Math.min(M - 1, x))] : 0);
  const open = (x, z) => { for (let j = -FOOT; j <= FOOT; j++) for (let i = -FOOT; i <= FOOT; i++) { const k = (z + j) * N + x + i, t = T ? T[k] : 0; if (t === GROUND.WATER || t === GROUND.ROCK || (sim.occ && sim.occ[k])) return false; } return true; };
  const cands = [];
  for (let z = FOOT + 4; z < N - FOOT - 4; z += 2) for (let x = FOOT + 4; x < N - FOOT - 4; x += 2) {
    const d = Math.hypot(x - cx, z - cz); if (d < NEAR || d > FAR_DEPOSIT || !open(x, z)) continue;
    let ore = 0, seep = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const t = T ? T[(z + j) * N + x + i] : 0; if (t === GROUND.ORE) ore++; else if (t === GROUND.SEEP) seep++; }
    if (d > FAR && ore < 5 && seep < 5) continue;     // beyond FAR only for a deposit
    let ring = 0; for (let a = 0; a < 8; a++) ring += h(Math.round(x + Math.cos(a * 0.785) * 6), Math.round(z + Math.sin(a * 0.785) * 6)); const rise = h(x, z) - ring / 8;
    cands.push({ x, z, d, ore, seep, rise });
  }
  const out = [], far = (c) => out.every((s) => Math.hypot(s.x - c.x, s.z - c.z) >= GAP);
  const take = (list, kind) => { const c = list.find(far); if (c) out.push({ i: out.length, x: c.x, z: c.z, kind }); return !!c; };
  // a deposit first (a mine needs one), then high ground, then open flats nearest the command post
  const dep = cands.filter((c) => c.ore >= 5 || c.seep >= 5).sort((a, b) => a.d - b.d).find(far);
  if (dep && out.length < n) out.push({ i: out.length, x: dep.x, z: dep.z, kind: dep.ore >= dep.seep ? 'ore' : 'seep' });
  const near = cands.filter((c) => c.d <= FAR);
  if (out.length < n) take(near.filter((c) => c.rise > 0).sort((a, b) => b.rise - a.rise), 'ridge');
  const byNear = [...near].sort((a, b) => a.d - b.d);
  while (out.length < n && take(byNear, 'flat')) { /* the nearest open ground, spread apart */ }
  return out;
}

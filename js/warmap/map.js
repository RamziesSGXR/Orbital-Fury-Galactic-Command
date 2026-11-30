// THE SMALL MAP (docs/CAMPAIGN.md: about 12 systems, one world each, joined by lanes). Seeded: the same seed makes the
// same map. Your capital at the west end, the Foundry's at the east, two colonies by each, six unclaimed worlds between.
// Lanes never cross, so the board reads at a glance; each takes 1 to 3 days. Map units: x from -50 to 50, y from -36 to 36.
import { rand } from '../space/util.js';
import { TYPE_LIST, NAMES, FOUNDRY_CAPITAL, BONUS } from './config.js';

// where the worlds sit before the jitter: [x, y, who] (who: 'fed' | 'foundry' capital C or colony c, n unclaimed)
const PLAN = [
  [-44, 0, 'fed', 'C'], [-31, -17, 'fed', 'c'], [-31, 17, 'fed', 'c'],
  [-15, -27, null, 'n'], [-13, 1, null, 'n'], [-15, 27, null, 'n'],
  [15, -26, null, 'n'], [13, -2, null, 'n'], [15, 26, null, 'n'],
  [31, -17, 'foundry', 'c'], [31, 17, 'foundry', 'c'], [44, 0, 'foundry', 'C'],
];
const MAX_LANE = 29, MAX_DEG = 4;

function crosses(p, q, r, s) {
  const o = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  if (p === r || p === s || q === r || q === s) return false;
  return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
}
// fewest hops from a to every world
export function hops(worlds, lanes, a) {
  const d = worlds.map(() => Infinity), adj = worlds.map(() => []); for (const [i, j] of lanes) { adj[i].push(j); adj[j].push(i); }
  d[a] = 0; const q = [a]; while (q.length) { const i = q.shift(); for (const j of adj[i]) if (d[j] === Infinity) { d[j] = d[i] + 1; q.push(j); } }
  return d;
}

export function makeMap(seed, { capital = 'Solace' } = {}) {
  const R = { rs: ((seed >>> 0) ^ 0x6a09e667) | 0 }, r = () => rand(R);
  const names = NAMES.filter((n) => n !== capital); for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const worlds = PLAN.map(([x, y, owner, k], id) => {
    const cap = k === 'C', jx = cap ? 2 : 4.5, jy = cap ? 3 : 4.5;
    return { id, name: cap ? (owner === 'fed' ? capital : FOUNDRY_CAPITAL) : names.pop(), x: x + (r() - 0.5) * 2 * jx, y: y + (r() - 0.5) * 2 * jy,
      type: cap ? (owner === 'fed' ? 'highlands' : 'moon') : TYPE_LIST[Math.floor(r() * TYPE_LIST.length)],
      size: cap ? 4 : 1 + Math.floor(r() * 3), bonus: null, owner, capital: cap ? owner : null };
  });
  // a bonus on three of the worlds that are not capitals: one on our side, one on theirs, one in the middle
  const kinds = Object.keys(BONUS); for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const pick = (list) => list[Math.floor(r() * list.length)];
  pick(worlds.filter((w) => w.owner === 'fed' && !w.capital)).bonus = kinds[0];
  pick(worlds.filter((w) => w.owner === 'foundry' && !w.capital)).bonus = kinds[1];
  pick(worlds.filter((w) => !w.owner)).bonus = kinds[2];
  // (step 5) a Foundry forge: a key world; taking it raises our clearance at once
  pick(worlds.filter((w) => w.owner === 'foundry' && !w.capital)).key = true;
  // the lanes: shortest first, none crossing, no world with more than MAX_DEG
  const cand = [];
  for (let i = 0; i < worlds.length; i++) for (let j = i + 1; j < worlds.length; j++) cand.push([i, j, Math.hypot(worlds[i].x - worlds[j].x, worlds[i].y - worlds[j].y)]);
  cand.sort((a, b) => a[2] - b[2]);
  const lanes = [], deg = worlds.map(() => 0);
  const ok = ([i, j], maxLen, len) => len <= maxLen && deg[i] < MAX_DEG && deg[j] < MAX_DEG && !lanes.some(([a, b]) => crosses(worlds[i], worlds[j], worlds[a], worlds[b]));
  for (const c of cand) if (ok(c, MAX_LANE, c[2])) { lanes.push([c[0], c[1]]); deg[c[0]]++; deg[c[1]]++; }
  // join anything left apart (by the shortest lane that crosses nothing)
  for (let guard = 0; guard < 20; guard++) {
    const d = hops(worlds, lanes, 0), apart = worlds.filter((w) => d[w.id] === Infinity); if (!apart.length) break;
    const c = cand.find(([i, j]) => (d[i] === Infinity) !== (d[j] === Infinity) && !lanes.some(([a, b]) => crosses(worlds[i], worlds[j], worlds[a], worlds[b])));
    if (!c) break; lanes.push([c[0], c[1]]); deg[c[0]]++; deg[c[1]]++;
  }
  return { worlds, lanes: lanes.map(([i, j]) => [i, j, Math.max(1, Math.min(3, Math.round(Math.hypot(worlds[i].x - worlds[j].x, worlds[i].y - worlds[j].y) / 10)))]) };
}

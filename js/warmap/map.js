// THE SMALL MAP (docs/CAMPAIGN.md: about 12 systems, one world each, joined by lanes). Seeded: the same seed makes the
// same map. Your capital at the west end, the Foundry's at the east, two colonies by each, six unclaimed worlds between.
// Lanes never cross, so the board reads at a glance; each takes 1 to 3 days. Map units: x from -50 to 50, y from -36 to 36.
import { rand } from '../space/util.js';
import { TYPE_LIST, NAMES, FOUNDRY_CAPITAL, BONUS, MAPS, CLEARANCE } from './config.js';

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

export function makeMap(seed, { capital = 'Solace', size = 'small' } = {}) {
  if (size === 'medium' || size === 'large') return makeBig(seed, size, capital);
  const R = { rs: ((seed >>> 0) ^ 0x6a09e667) | 0 }, r = () => rand(R);
  const names = NAMES.slice(0, 20).filter((n) => n !== capital);     // (the first twenty: the small map draws as it always has) for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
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
  return { worlds, lanes: lanesFor(worlds, MAX_LANE), size: 'small' };
}

// the lanes: shortest first, none crossing, no world with more than MAX_DEG; then anything left apart joined by the shortest
// lane that crosses nothing. A lane takes 1 to 3 days by its length.
function lanesFor(worlds, maxLane) {
  const cand = [];
  for (let i = 0; i < worlds.length; i++) for (let j = i + 1; j < worlds.length; j++) cand.push([i, j, Math.hypot(worlds[i].x - worlds[j].x, worlds[i].y - worlds[j].y)]);
  cand.sort((a, b) => a[2] - b[2]);
  const lanes = [], deg = worlds.map(() => 0);
  const ok = ([i, j], maxLen, len) => len <= maxLen && deg[i] < MAX_DEG && deg[j] < MAX_DEG && !lanes.some(([a, b]) => crosses(worlds[i], worlds[j], worlds[a], worlds[b]));
  for (const c of cand) if (ok(c, maxLane, c[2])) { lanes.push([c[0], c[1]]); deg[c[0]]++; deg[c[1]]++; }
  for (let guard = 0; guard < 40; guard++) {
    const d = hops(worlds, lanes, 0), apart = worlds.filter((w) => d[w.id] === Infinity); if (!apart.length) break;
    const c = cand.find(([i, j]) => (d[i] === Infinity) !== (d[j] === Infinity) && !lanes.some(([a, b]) => crosses(worlds[i], worlds[j], worlds[a], worlds[b])));
    if (!c) break; lanes.push([c[0], c[1]]); deg[c[0]]++; deg[c[1]]++;
  }
  return lanes.map(([i, j]) => [i, j, Math.max(1, Math.min(3, Math.round(Math.hypot(worlds[i].x - worlds[j].x, worlds[i].y - worlds[j].y) / 10)))]);
}

// (step 5) THE MEDIUM AND LARGE MAPS: about 24 and 40 worlds spread evenly over a wider board. Our capital at the west edge,
// the Foundry's at the east; two capital-sized worlds near the rim (north-east and south-east) are kept as seats for the Molt
// and the Talon (seat: 'molt' | 'talon'), unclaimed until they come. Two colonies by each capital; bonuses spread about;
// Foundry forges (key worlds) on its side, as many as CLEARANCE.keys says.
function makeBig(seed, size, capital) {
  const S = MAPS[size], R = { rs: ((seed >>> 0) ^ 0x3c6ef372) | 0 }, r = () => rand(R);
  const names = NAMES.filter((n) => n !== capital); for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const pts = [
    { x: -S.hx + 6, y: (r() - 0.5) * 8, owner: 'fed', cap: true },
    { x: S.hx - 6, y: (r() - 0.5) * 8, owner: 'foundry', cap: true },
    { x: S.hx * 0.38 + (r() - 0.5) * 8, y: -S.hy + 6, seat: 'molt' },
    { x: S.hx * 0.38 + (r() - 0.5) * 8, y: S.hy - 6, seat: 'talon' },
  ];
  // worlds spread evenly (no two nearer than the gap), inside the board's ellipse; the gap eases if the board will not take them
  let gap = S.gap;
  for (let tries = 0; pts.length < S.n && tries < 20000; tries++) {
    if (tries % 4000 === 3999) gap *= 0.92;
    const x = (r() * 2 - 1) * S.hx, y = (r() * 2 - 1) * S.hy; if ((x / S.hx) ** 2 + (y / S.hy) ** 2 > 1.02) continue;
    if (pts.every((q) => Math.hypot(q.x - x, q.y - y) >= gap)) pts.push({ x, y });
  }
  const worlds = pts.map((q, id) => ({ id, name: q.cap ? (q.owner === 'fed' ? capital : FOUNDRY_CAPITAL) : names.pop() || `World ${id + 1}`, x: q.x, y: q.y,
    type: q.cap ? (q.owner === 'fed' ? 'highlands' : 'moon') : TYPE_LIST[Math.floor(r() * TYPE_LIST.length)],
    size: q.cap || q.seat ? 4 : 1 + Math.floor(r() * 3), bonus: null, owner: q.owner || null, capital: q.cap ? q.owner : null, ...(q.seat ? { seat: q.seat } : {}) }));
  // two colonies by each capital: the nearest worlds that are not seats
  for (const side of ['fed', 'foundry']) {
    const c = worlds.find((w) => w.capital === side);
    worlds.filter((w) => !w.owner && !w.seat).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, 2).forEach((w) => { w.owner = side; });
  }
  // bonuses: one by each side, the rest about the middle
  const kinds = Object.keys(BONUS), pick = (list) => list[Math.floor(r() * list.length)];
  const put = (list) => { const w = pick(list.filter((x) => !x.bonus)); if (w) w.bonus = kinds[Math.floor(r() * kinds.length)]; };
  put(worlds.filter((w) => w.owner === 'fed' && !w.capital)); put(worlds.filter((w) => w.owner === 'foundry' && !w.capital));
  for (let i = 2; i < S.bonuses; i++) put(worlds.filter((w) => !w.owner && !w.seat));
  // Foundry forges: its colonies first, then the unclaimed worlds nearest its capital
  const fc = worlds.find((w) => w.capital === 'foundry');
  const forge = [...worlds.filter((w) => w.owner === 'foundry' && !w.capital), ...worlds.filter((w) => !w.owner && !w.seat).sort((a, b) => Math.hypot(a.x - fc.x, a.y - fc.y) - Math.hypot(b.x - fc.x, b.y - fc.y))];
  forge.slice(0, CLEARANCE.keys[size] || 1).forEach((w) => { w.key = true; });
  return { worlds, lanes: lanesFor(worlds, S.lane), size };
}

// THE SMALL MAP (docs/CAMPAIGN.md: about 12 systems, one world each, joined by lanes). Seeded: the same seed makes the
// same map. Your capital at the west end, the enemy's at the east, two colonies by each, six unclaimed worlds between.
// Lanes never cross, so the board reads at a glance; each takes 1 to 3 days. Map units: x from -50 to 50, y from -36 to 36.
// (step 5) The enemy is whichever the war is against (foes: the Foundry, the Molt or the Talon; a small map has one); its
// capital is its own (SIDE[foe].capital). The default, the Foundry, makes the same maps as ever.
import { rand } from '../space/util.js';
import { TYPE_LIST, NAMES, SIDE, BONUS, MAPS, CLEARANCE } from './config.js';

// where the worlds sit before the jitter: [x, y, who] (who: 'fed' | 'foundry' capital C or colony c, n unclaimed; 'foundry'
// stands for the enemy)
const PLAN = [
  [-44, 0, 'fed', 'C'], [-31, -17, 'fed', 'c'], [-31, 17, 'fed', 'c'],
  [-15, -27, null, 'n'], [-13, 1, null, 'n'], [-15, 27, null, 'n'],
  [15, -26, null, 'n'], [13, -2, null, 'n'], [15, 26, null, 'n'],
  [31, -17, 'foundry', 'c'], [31, 17, 'foundry', 'c'], [44, 0, 'foundry', 'C'],
];
// (FEEDBACK.md, 1 December 2026: "The Maps limit how strategic you can be due to lane limits") more lanes a world, a longer reach, and every
// capital with at least CAP_MIN of them: a choice of route and a flank
const MAX_LANE = 29, MAX_DEG = 6, LANE_K = 1.25, CAP_MIN = 3;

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

export function makeMap(seed, { capital = 'Solace', size = 'small', foes = ['foundry'] } = {}) {
  foes = foes.filter((s) => SIDE[s] && s !== 'fed'); if (!foes.length) foes = ['foundry'];
  if (size === 'medium' || size === 'large') return makeBig(seed, size, capital, foes);
  if (foes.length > 1) return makeBig(seed, 'small', capital, foes, { ...MAPS.small, n: MAPS.small.n + MAPS.small.per * (foes.length - 1) });     // (FEEDBACK.md: all three on a small map too)
  const foe = foes[0];
  const R = { rs: ((seed >>> 0) ^ 0x6a09e667) | 0 }, r = () => rand(R);
  const names = NAMES.slice(0, 20).filter((n) => n !== capital);     // (the first twenty: the small map draws as it always has) for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const worlds = PLAN.map(([x, y, who, k], id) => {
    const cap = k === 'C', jx = cap ? 2 : 4.5, jy = cap ? 3 : 4.5, owner = who === 'foundry' ? foe : who;
    return { id, name: cap ? (owner === 'fed' ? capital : SIDE[owner].capital) : names.pop(), x: x + (r() - 0.5) * 2 * jx, y: y + (r() - 0.5) * 2 * jy,
      type: cap ? (owner === 'fed' ? 'highlands' : SIDE[owner].capType) : TYPE_LIST[Math.floor(r() * TYPE_LIST.length)],
      size: cap ? 4 : 1 + Math.floor(r() * 3), bonus: null, owner, capital: cap ? owner : null };
  });
  // a bonus on three of the worlds that are not capitals: one on our side, one on theirs, one in the middle
  const kinds = Object.keys(BONUS); for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const pick = (list) => list[Math.floor(r() * list.length)];
  pick(worlds.filter((w) => w.owner === 'fed' && !w.capital)).bonus = kinds[0];
  pick(worlds.filter((w) => w.owner === foe && !w.capital)).bonus = kinds[1];
  pick(worlds.filter((w) => !w.owner)).bonus = kinds[2];
  // (step 5) a key world (a Foundry forge, a Molt hive world, a Talon roost); taking it raises our clearance at once
  const kw = pick(worlds.filter((w) => w.owner === foe && !w.capital)); kw.key = true; kw.keyOf = foe;
  return { worlds, lanes: lanesFor(worlds, MAX_LANE), size: 'small', foes: [foe] };
}

// the lanes: shortest first, none crossing, no world with more than MAX_DEG; then every capital given CAP_MIN and every world two,
// where a lane a little longer can be laid without crossing; then anything left apart joined by the shortest lane that crosses
// nothing. A lane takes 1 to 3 days by its length.
function lanesFor(worlds, maxLane) {
  maxLane *= LANE_K;
  const cand = [];
  for (let i = 0; i < worlds.length; i++) for (let j = i + 1; j < worlds.length; j++) cand.push([i, j, Math.hypot(worlds[i].x - worlds[j].x, worlds[i].y - worlds[j].y)]);
  cand.sort((a, b) => a[2] - b[2]);
  const lanes = [], deg = worlds.map(() => 0);
  const ok = ([i, j], maxLen, len) => len <= maxLen && deg[i] < MAX_DEG && deg[j] < MAX_DEG && !lanes.some(([a, b]) => crosses(worlds[i], worlds[j], worlds[a], worlds[b]));
  for (const c of cand) if (ok(c, maxLane, c[2])) { lanes.push([c[0], c[1]]); deg[c[0]]++; deg[c[1]]++; }
  const has = (i, j) => lanes.some(([a, b]) => a === i && b === j);
  const more = (w, want) => { for (const c of cand) { if (deg[w] >= want || c[2] > maxLane * 1.6) break; if ((c[0] === w || c[1] === w) && !has(c[0], c[1]) && ok(c, maxLane * 1.6, c[2])) { lanes.push([c[0], c[1]]); deg[c[0]]++; deg[c[1]]++; } } };
  for (const w of worlds) if (w.capital) more(w.id, CAP_MIN);
  for (const w of worlds) more(w.id, 2);
  for (let guard = 0; guard < 40; guard++) {
    const d = hops(worlds, lanes, 0), apart = worlds.filter((w) => d[w.id] === Infinity); if (!apart.length) break;
    const c = cand.find(([i, j]) => (d[i] === Infinity) !== (d[j] === Infinity) && !lanes.some(([a, b]) => crosses(worlds[i], worlds[j], worlds[a], worlds[b])));
    if (!c) break; lanes.push([c[0], c[1]]); deg[c[0]]++; deg[c[1]]++;
  }
  return lanes.map(([i, j]) => [i, j, Math.max(1, Math.min(3, Math.round(Math.hypot(worlds[i].x - worlds[j].x, worlds[i].y - worlds[j].y) / 10)))]);
}

// (step 5) THE MEDIUM AND LARGE MAPS: about 24 and 40 worlds spread evenly over a wider board. Our capital at the west edge,
// the first enemy's at the east (the Foundry's, when it is in the war); two capital-sized worlds near the rim (north-east and
// south-east) are the seats of the Molt and the Talon (seat: 'molt' | 'talon'): their capitals when they are in the war
// and not the first enemy, else unclaimed. Two colonies by each capital; bonuses spread about; key worlds on each enemy's
// side, CLEARANCE.keys shared among them (one each at least).
function makeBig(seed, size, capital, foes, S = MAPS[size]) {
  const R = { rs: ((seed >>> 0) ^ 0x3c6ef372) | 0 }, r = () => rand(R);
  const names = NAMES.filter((n) => n !== capital); for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const pts = [
    { x: -S.hx + 6, y: (r() - 0.5) * 8, owner: 'fed', cap: true },
    { x: S.hx - 6, y: (r() - 0.5) * 8, owner: foes[0], cap: true },
    { x: S.hx * 0.38 + (r() - 0.5) * 8, y: -S.hy + 6, seat: 'molt' },
    { x: S.hx * 0.38 + (r() - 0.5) * 8, y: S.hy - 6, seat: 'talon' },
  ];
  for (const q of pts) if (q.seat && foes.includes(q.seat) && foes[0] !== q.seat) { q.owner = q.seat; q.cap = true; delete q.seat; }     // (an enemy's seat is its capital)
  // worlds spread evenly (no two nearer than the gap), inside the board's ellipse; the gap eases if the board will not take them
  let gap = S.gap;
  for (let tries = 0; pts.length < S.n && tries < 20000; tries++) {
    if (tries % 4000 === 3999) gap *= 0.92;
    const x = (r() * 2 - 1) * S.hx, y = (r() * 2 - 1) * S.hy; if ((x / S.hx) ** 2 + (y / S.hy) ** 2 > 1.02) continue;
    if (pts.every((q) => Math.hypot(q.x - x, q.y - y) >= gap)) pts.push({ x, y });
  }
  const worlds = pts.map((q, id) => ({ id, name: q.cap ? (q.owner === 'fed' ? capital : SIDE[q.owner].capital) : names.pop() || `World ${id + 1}`, x: q.x, y: q.y,
    type: q.cap ? (q.owner === 'fed' ? 'highlands' : SIDE[q.owner].capType) : TYPE_LIST[Math.floor(r() * TYPE_LIST.length)],
    size: q.cap || q.seat ? 4 : 1 + Math.floor(r() * 3), bonus: null, owner: q.owner || null, capital: q.cap ? q.owner : null, ...(q.seat ? { seat: q.seat } : {}) }));
  // two colonies by each capital: the nearest worlds that are not seats
  for (const side of ['fed', ...foes]) {
    const c = worlds.find((w) => w.capital === side);
    worlds.filter((w) => !w.owner && !w.seat).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, 2).forEach((w) => { w.owner = side; });
  }
  // bonuses: one by each side, the rest about the middle
  const kinds = Object.keys(BONUS), pick = (list) => list[Math.floor(r() * list.length)];
  const put = (list) => { const w = pick(list.filter((x) => !x.bonus)); if (w) w.bonus = kinds[Math.floor(r() * kinds.length)]; };
  put(worlds.filter((w) => w.owner === 'fed' && !w.capital)); for (const side of foes) put(worlds.filter((w) => w.owner === side && !w.capital));
  for (let i = 1 + foes.length; i < S.bonuses; i++) put(worlds.filter((w) => !w.owner && !w.seat));
  // key worlds: each enemy's colonies first, then the unclaimed worlds nearest its capital
  const per = Math.max(1, Math.round((CLEARANCE.keys[size] || 1) / foes.length));
  for (const side of foes) {
    const fc = worlds.find((w) => w.capital === side);
    const forge = [...worlds.filter((w) => w.owner === side && !w.capital), ...worlds.filter((w) => !w.owner && !w.seat).sort((a, b) => Math.hypot(a.x - fc.x, a.y - fc.y) - Math.hypot(b.x - fc.x, b.y - fc.y))].filter((w) => !w.key);
    forge.slice(0, per).forEach((w) => { w.key = true; w.keyOf = side; });
  }
  return { worlds, lanes: lanesFor(worlds, S.lane), size, foes };
}

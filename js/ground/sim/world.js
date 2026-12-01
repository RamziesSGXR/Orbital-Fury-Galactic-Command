// (the audit's item 1; war-map.md, "Hand-offs, round 2") THE WORLD THE MAP HOLDS, ON THE GROUND. A landing from the war map
// brings what stands on the world and who is fighting for it, and gives back what it cost. All of it optional: a landing with
// none of it is fought as before.
//   posts    [{ kind, side, slot }] the world's buildings. The enemy's stand in the fight, to be taken down:
//            a battery (turret, shield, defences): a gun at one of its bases;
//            a fortress (strongpoint): its strongest base, harder to break, with two guns more;
//            works that make troops (barracks, vbay, factory): a base of their own;
//            works that dig or study (mine, extractor, lab, and any other kind): a site to take out.
//            Ours stand round the landing zone: a battery a heavy turret nest, a fortress a ring of bastions with a nest in it,
//            works that make troops a propaganda tower (a drop point), the rest a lookout tower.
//   troops   { ours, theirs } in companies. Ours: the troopers aboard the transports are every trooper there is to drop (a company
//            is C.handoff.company of them); none aboard, none to drop. Theirs: the garrison, the enemy's numbers scaled to it.
//   station  { side, level, batteries } overhead. Ours: its batteries add to the main battery (data/fleet.js, main.js). Theirs:
//            its batteries shell the landing every so often, the first after a warning.
//   difficulty  the war's ('easy' | 'normal' | 'hard'): kept with the result; the level the map sends already counts it.
// Back (mission.result().handoff): troops { lost, enemyLost } as shares of the companies, and posts { destroyed: [slot] }.
import { CONFIG as C } from '../config.js';
import { t as tr } from '../i18n.js';
import { addSpawners } from './spawners.js';
import { makePost } from './posts.js';
import { placePoints } from './mission.js';
import { aoScale } from './ao.js';

const H = () => C.handoff;
const BATTERY = new Set(['turret', 'shield', 'defences']), FORT = new Set(['strongpoint']), MAKERS = new Set(['barracks', 'vbay', 'factory']);
export const roleOf = (kind) => (BATTERY.has(kind) ? 'battery' : FORT.has(kind) ? 'fortress' : MAKERS.has(kind) ? 'makers' : 'works');
const ours = (p) => p && p.side === 'fed';
const num = (v) => (Number.isFinite(+v) ? Math.max(0, +v) : 0);

// the hand-off as the mission keeps it (opts.world from main.js); null when the map sent none of it
export function initWorld(m, w) {
  if (!w || !(Array.isArray(w.posts) || w.troops || w.station)) { m.world = null; return; }
  const posts = (Array.isArray(w.posts) ? w.posts : []).filter((p) => p && typeof p.kind === 'string' && Number.isInteger(p.slot));
  m.world = { posts, troops: w.troops ? { ours: num(w.troops.ours), theirs: num(w.troops.theirs) } : null, station: w.station && w.station.side ? { side: w.station.side, level: num(w.station.level), batteries: num(w.station.batteries) } : null,
    difficulty: w.difficulty || null, placed: [], sent: 0, told: false, shellT: 0 };
  const T = m.world.troops;
  if (T) {
    m.troopCap = Math.round(T.ours * H().company);     // (mission.callInfantry: no more drops than there are troopers aboard)
    const k = Math.max(H().theirs.min, Math.min(H().theirs.max, H().theirs.base + H().theirs.per * T.theirs));
    m.pressure *= k; m.p0 *= k;
  }
}

// After the bases and the sites are laid out (mission.js): each of the world's buildings put on the field
export function placeWorld(m) {
  const W = m.world; if (!W || !W.posts.length) return;
  const foe = W.posts.filter((p) => !ours(p)), mine = W.posts.filter(ours), rng = m.rng;
  const far = () => m.bases.filter((b) => !b.destroyed).sort((a, b) => Math.hypot(b.x - m.lz.x, b.y - m.lz.y) - Math.hypot(a.x - m.lz.x, a.y - m.lz.y));
  const put = (p, thing, what) => { thing.slot = p.slot; W.placed.push({ slot: p.slot, kind: p.kind, side: p.side, what, thing }); };
  // works that make troops: a base each (the bases there are first, the farthest first; more if the world has more)
  let bi = 0;
  for (const p of foe.filter((q) => roleOf(q.kind) === 'makers')) {
    let b = far().find((q) => q.slot == null);
    if (!b) b = addBase(m);
    if (b) put(p, b, 'base');
    bi++;
  }
  // the fortress: the strongest base (the farthest not yet a building of the world's, else the farthest), harder and with two guns more
  for (const p of foe.filter((q) => roleOf(q.kind) === 'fortress')) {
    const L = far(), b = L.find((q) => q.slot == null) || L[0] || addBase(m); if (!b) continue;
    if (b.slot == null) put(p, b, 'base'); else W.placed.push({ slot: p.slot, kind: p.kind, side: p.side, what: 'base', thing: b });
    b.fort = true;
    for (const s of b.spawners || []) { s.hp = s.maxHp = Math.round(s.maxHp * H().fort.hp); }
    b.hp = b.maxHp = Math.round(b.maxHp * H().fort.hp);
    for (let k = 0; k < H().fort.guns; k++) addGun(m, b, null);
  }
  // a battery: a gun at a base, round them in turn from the farthest
  let gi = 0;
  for (const p of foe.filter((q) => roleOf(q.kind) === 'battery')) {
    const L = far(); if (!L.length) break;
    const g = addGun(m, L[gi++ % L.length], p.slot); if (g) W.placed.push({ slot: p.slot, kind: p.kind, side: p.side, what: 'gun', thing: g });
  }
  // works that dig or study: a site to take out each (the sites there are first)
  for (const p of foe.filter((q) => roleOf(q.kind) === 'works')) {
    const s = (m.pois || []).find((q) => q.slot == null && !q.done) || addSite(m);
    if (s) put(p, s, 'site');
  }
  // ours: round the landing zone, a ring of them facing out
  const n = mine.length, R = H().ours.r, a0 = rng.range(0, Math.PI * 2);
  mine.forEach((p, i) => {
    const role = roleOf(p.kind), a = a0 + (i / Math.max(1, n)) * Math.PI * 2;
    let x = m.lz.x + Math.cos(a) * R, y = m.lz.y + Math.sin(a) * R;
    for (let k = 0; k < 12 && (!m.terrain.isLand(x, y) || m.terrain.blocked(x, y)); k++) { const b = a + (k + 1) * 0.4; x = m.lz.x + Math.cos(b) * R; y = m.lz.y + Math.sin(b) * R; }
    if (!m.terrain.isLand(x, y)) return;
    const what = role === 'battery' ? 'mg' : role === 'fortress' ? 'bastion' : role === 'makers' ? 'tower' : 'lookout';
    const face = Math.atan2(y - m.lz.y, x - m.lz.x), post = makePost(m, what, x, y, { face, lvl: 1 });
    put(p, post, 'post');
    if (role === 'fortress') { const nest = makePost(m, 'mg', x, y, { face, lvl: 1 }); W.placed.push({ slot: p.slot, kind: p.kind, side: p.side, what: 'post', thing: nest }); }
  });
}

// a gun at a base, as the Foundry's bases have them: between its spawners and its middle
function addGun(m, b, slot) {
  const S = C.bases.spawners, F = (S.fac || {}).bots || {}, hp = F.turretHp || 650, n = (b.turrets || []).length, a = m.rng.range(0, Math.PI * 2), d = Math.max(6, (b.r || 15) * 0.38);
  const g = { id: `${b.id}.w${n}`, x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, hp, maxHp: hp, r: C.eturret.r, dead: false, face: a, turret: true };
  if (m.terrain.blocked(g.x, g.y)) { g.x = b.x + Math.cos(a + Math.PI) * d; g.y = b.y + Math.sin(a + Math.PI) * d; }
  if (slot != null) g.slot = slot;
  (b.turrets || (b.turrets = [])).push(g);
  return g;
}
// a base more, placed as the others are (clear of the landing zone, the extraction, the objectives and the other bases)
function addBase(m) {
  const B = C.bases, land = (x, y) => m.terrain.isLand(x, y);
  const avoid = [{ x: m.lz.x, y: m.lz.y, r: aoScale(m, B.lzClearance) * 0.8 }, ...(m.extraction ? [{ x: m.extraction.x, y: m.extraction.y, r: C.extract.minFromBase }] : []),
    ...m.bases.map((b) => ({ x: b.x, y: b.y, r: aoScale(m, B.spacing) * 0.6 })), ...(m.objectives || []).filter((o) => Number.isFinite(o.x)).map((o) => ({ x: o.x, y: o.y, r: 90 }))];
  const p = placePoints(m, 1, 0, avoid, 60, land)[0]; if (!p) return null;
  const b = { id: m.nextId++, x: p.x, y: p.y, hp: B.hp, maxHp: B.hp, destroyed: false, r: B.radius, garrisoned: false, nextSpawn: 0, lastHit: -99 };
  m.bases.push(b); addSpawners(m, b, m.seed || 0);
  b.nb = m.bases.filter((q) => q !== b && Math.hypot(q.x - b.x, q.y - b.y) <= B.clusterR);
  for (const q of b.nb) if (q.nb && !q.nb.includes(b)) q.nb.push(b);
  m.baseTotal = (m.baseTotal || 0) + 1;
  return b;
}
// a site to take out more, as setupPois makes them
function addSite(m) {
  const P = C.poi, kinds = Object.keys(P.kinds), A = m.ao, land = (x, y) => m.terrain.isLand(x, y);
  const avoid = [{ x: m.lz.x, y: m.lz.y, r: aoScale(m, P.minFromLz) }, ...m.bases.map((b) => ({ x: b.x, y: b.y, r: 110 })), ...(m.pois || []).map((q) => ({ x: q.x, y: q.y, r: aoScale(m, P.spacing) * 0.7 }))];
  const p = placePoints(m, 1, 0, avoid, 60, land)[0]; if (!p) return null;
  const kind = kinds[m.rng.int(kinds.length)], def = P.kinds[kind], fac = m.faction.id;
  const s = { id: m.nextId++, isPoi: true, kind, get name() { return tr(`poi.${fac}.${kind}`); }, x: p.x, y: p.y, r: P.r, hp: def.hp, maxHp: def.hp, reward: def.reward, guards: def.guards, woke: false, done: false, hurtAt: -9, by: null };
  (m.pois || (m.pois = [])).push(s);
  return s;
}

// each tick: on landing, the team is told what is on the world; an enemy station overhead shells the landing
export function updateWorld(m, dt) {
  const W = m.world; if (!W || m.over) return;
  const t = m.t, down = m.dropAt != null && t > m.dropAt + 2;
  if (!W.told && down) {
    W.told = true;
    const foe = W.placed.filter((q) => !ours(q)), mine = W.placed.filter((q) => ours(q) && q.what === 'post');
    const parts = [];
    const cnt = (r) => new Set(foe.filter((q) => roleOf(q.kind) === r).map((q) => q.slot)).size;
    if (cnt('battery')) parts.push(tr('w.batteries', { n: cnt('battery') }));
    if (cnt('fortress')) parts.push(tr('w.fortress'));
    if (cnt('makers') + cnt('works')) parts.push(tr('w.works', { n: cnt('makers') + cnt('works') }));
    if (parts.length) m.notice(tr('w.foe', { list: parts.join(', ') }), 'info');
    if (mine.length) m.notice(tr('w.ours', { n: new Set(mine.map((q) => q.slot)).size }), 'info');
    if (W.troops) m.notice(tr('w.troops', { n: m.troopCap }), 'info');
    if (W.station && W.station.side !== 'fed' && W.station.batteries > 0) m.notice(tr('w.foeStation'), 'bad');
  }
  // the enemy's station: a shell from orbit at the thick of ours, a ring where it will land (as a mortar's)
  const S = W.station;
  if (S && S.side !== 'fed' && S.batteries > 0 && down && t > m.dropAt + H().station.first && m.vgAlive.length) {
    W.shellT -= dt;
    if (W.shellT <= 0) {
      const P = H().station; W.shellT = P.every / (1 + P.perBattery * (S.batteries - 1));
      const a = m.vgAlive[m.rng.int(m.vgAlive.length)], [ox, oy] = m.rng.inDisc(P.scatter);
      m.bossShells.push({ x: a.x + ox, y: a.y + oy, at: t + P.flight, dmg: P.dmg * (1 + 0.15 * Math.max(0, S.level - 1)) * m.dmgMul, splash: P.splash, fx: a.x + ox, fy: a.y + oy - 400, mortar: true, orbit: true });
      m.emit('incoming', { x: a.x + ox, y: a.y + oy, r: P.splash, orbit: true });
    }
  }
}

// what goes back to the war map
export function worldResult(m) {
  const W = m.world; if (!W) return null;
  const gone = (q) => (q.what === 'base' ? !!q.thing.destroyed : q.what === 'gun' ? !!(q.thing.dead || (q.base && q.base.destroyed)) : q.what === 'site' ? !!q.thing.done : !!q.thing.dead);
  const bySlot = new Map();
  for (const q of W.placed) { const g = gone(q); bySlot.set(q.slot, bySlot.has(q.slot) ? bySlot.get(q.slot) || g : g); }
  const out = { posts: { destroyed: [...bySlot].filter(([, g]) => g).map(([s]) => s) } };
  if (W.troops) {
    const sent = Math.max(1, W.troops.ours * H().company), foe = Math.max(1, W.troops.theirs * H().foeCompany), k = m.stats.kills || {};
    const killed = (k.L || 0) + (k.M || 0) + (k.H || 0);
    out.troops = { lost: W.troops.ours > 0 ? Math.min(1, (m.stats.lostS || 0) / sent) : 0, enemyLost: W.troops.theirs > 0 ? Math.min(1, killed / foe) : 0 };
  }
  if (W.difficulty) out.difficulty = W.difficulty;
  return out;
}

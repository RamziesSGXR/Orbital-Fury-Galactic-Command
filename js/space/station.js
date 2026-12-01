// THE STATION IN THE FLEET BATTLE (GC 0.99.5; docs/SPACE.md "The station in the fight", docs/vision/space-battle.md section 9
// item 9, docs/vision/station.md section 6, the hub's call 12). The station is the station game's own: its parts as its save
// has them (or, for a station on paper, a stand-in of its level made of the same parts), built into the fight as one huge ship
// that cannot move. Its gun mounts, batteries and lance are its guns, its flak turrets its point defence, its hangars put out
// its squadron, its reactors and solar arrays are its power, its shield emitters its shield; those and its docks are the parts
// an enemy can aim at. Over it you command it: its guns (a target, a part of it), its power between guns and shields, its squadron.
//
//   const parts = stationParts(save) | await standIn(level, seed)     // [{ id, type, pos, quat, fault }] (station units)
//   const def = stationDef(parts, { level, name })                     // a ship's definition, as config.js SHIPS has them
//   registerStation(def)                                               // SHIPS.fed_station = def: the battle takes it like any ship
// No DOM, no three.js: the battle's rules run headless with it (test/space.mjs).
import { C as OC } from '../orbit/config.js';
import { SHIPS, STATIONS } from './config.js';
import { forget } from './ships.js';

export const STATION_KEY = 'fed_station', UNIT = OC.scale.m;     // one station unit is 9 m
// what each part of a station is in a fight: the kind of target it is (for the rules), its hit points, its guns, its wings
const FIGHT = {
  gunmount: { kind: 'turret', hp: 700, guns: ['mdHeavy'] },
  battery:  { kind: 'artillery', hp: 900, guns: ['artillery'] },
  lance:    { kind: 'artillery', hp: 1400, guns: ['artillery', 'mdHeavy'] },
  turret:   { kind: 'pd', hp: 220, guns: ['pd', 'pd'] },
  dronebay: { kind: 'hangar', hp: 600, wings: [['fed_fighter', 1]] },
  strikerhangar: { kind: 'hangar', hp: 800, wings: [['fed_bomber', 1], ['fed_fighter', 1]] },
  hangar:   { kind: 'hangar', hp: 800, wings: [['fed_fighter', 1]] },
  reactor:  { kind: 'power', hp: 1000 }, solar: { kind: 'power', hp: 320 },
  shield:   { kind: 'shieldgen', hp: 420, shield: 160 },
  dockport: { kind: 'dock', hp: 450 }, pylon: { kind: 'dock', hp: 450 }, bigring: { kind: 'dock', hp: 1600 }, drydock: { kind: 'dock', hp: 1200 },
  greatslip: { kind: 'dock', hp: 1800 }, jumpgate: { kind: 'gate', hp: 2400 },     // (GC 0.99.13) the great works' parts (the gun deck is structure, its guns its own parts')
};
// the rest is structure: it carries the hull
const STRUCT = { command: 2200, core: 900, longcore: 1500, gundeck: 2400, junction: 700, ring: 1800, drum: 1300, disc: 1000, tower: 1500, hab: 600, cargo: 600, dome: 500, refinery: 800, barracks: 700, fabshop: 700, dshipbay: 700 };
export const PART_NAME = (type) => (OC.parts[type] ? OC.parts[type].name : type);

const rot = (q, a) => {     // a vector turned by a quaternion [x, y, z, w]
  const [x, y, z, w] = q || [0, 0, 0, 1], [ax, ay, az] = a, ix = w * ax + y * az - z * ay, iy = w * ay + z * ax - x * az, iz = w * az + x * ay - y * ax, iw = -x * ax - y * ay - z * az;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
};
export const partCentre = (p) => { const d = OC.parts[p.type], c = rot(p.quat, d.center || [0, 0, 0]); return [p.pos[0] + c[0], p.pos[1] + c[1], p.pos[2] + c[2]]; };

// the parts of a station's save (Station.save(): its parts are a Map written as { __m: [[id, part], ...] }); a part still being
// built is not there yet; a dark one (a fault) is there but does not work
export function stationParts(save) {
  const m = save && save.parts, list = m && m.__m ? m.__m.map((e) => e[1]) : Array.isArray(m) ? m : m instanceof Map ? [...m.values()] : [];
  return list.filter((p) => p && OC.parts[p.type] && Array.isArray(p.pos) && p.state !== 'building').map((p) => ({ id: p.id, type: p.type, pos: p.pos, quat: p.quat || [0, 0, 0, 1], fault: !!p.fault }));
}

// a station of a level (1 to 5) on paper: the station game's own parts, put together as its builders would
export async function standIn(level = 3, seed = 7) {
  const { Station } = await import('../orbit/sim.js');
  const st = new Station(seed, 'sandbox'), L = Math.max(1, Math.min(5, Math.round(level)));
  const add = (type, host, port, rot = 0) => {
    const h = host && st.parts.get(host); if (!h || h.used.has(port) || !st.def(h).ports[port]) return 0;
    const pl = st.placement(type, h, port, rot), p = st._make(type, h.id, port, rot, pl.pos, pl.quat);
    h.used.add(port); h.kids.push(p.id); p.state = 'active'; p.prog = 1; return p.id;
  };
  const c1 = add('core', 1, 1), re = add('reactor', c1, 1), c0 = add('core', 1, 0);
  add('hab', 1, 2); const tr = add('truss', 1, 3); add('dockport', tr, 1); add('solar', c1, 2, 2); add('solar', c1, 4, 2); add('turret', c0, 5); add('gunmount', c1, 3);
  // (GC 0.99.7, the realism checklist 6) the ring turns for gravity, so its guns stand on a still core above it, and the docking
  // ring (still) on that core's top carries the last two
  if (L >= 2) { const c2 = add('longcore', re, 1), rg = add('ring', c2, 1); add('turret', c0, 3); add('shield', c1, 5); add('hangar', 1, 4);
    if (L >= 3) { const c3 = add('core', rg, 1); add('battery', c0, 2); add('strikerhangar', 1, 5); add('turret', c2, 2); add('gunmount', c2, 4); add('shield', c2, 6); add('turret', c3, 2); add('turret', c3, 4);
      if (L >= 4) { add('dronebay', c2, 8); add('gunmount', c0, 4); const br = add('bigring', c3, 1); add('reactor', c0, 1);
        if (L >= 5) { add('lance', c2, 3); add('gunmount', c2, 5); add('shield', c2, 7); add('turret', c2, 9); add('turret', br, 3); add('turret', br, 5); } } } }
  return [...st.parts.values()].map((p) => ({ id: p.id, type: p.type, pos: p.pos, quat: p.quat, fault: false }));
}

// the station as a ship of the battle: its box (metres), its targets in its frame (f along +z, r = -x, u = y, each as a share
// of its half-size), its guns on them, its squadron from its hangars, its hull from its structure, its shield from its emitters
// (GC 0.99.13) great: the station's great work (js/orbit/config.js great). 'fortress', the bastion (the war map session, war-map.md):
// every gun of it fires twice as often and its shield holds a third longer
export function stationDef(parts, { level = 3, name = 'Station', great = null } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of parts) { const c = partCentre(p), r = OC.parts[p.type].r || 1; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k] - r); hi[k] = Math.max(hi[k], c[k] + r); } }
  if (!parts.length) { lo.fill(-3); hi.fill(3); }
  const ctr = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2), W = Math.max(60, (hi[0] - lo[0]) * UNIT), H = Math.max(60, (hi[1] - lo[1]) * UNIT), L = Math.max(60, (hi[2] - lo[2]) * UNIT);
  const tparts = [], guns = [], wings = {}, partIds = [], faults = []; let shield = 0, hull = 0;
  for (const p of parts) {
    const F = FIGHT[p.type];
    if (!F) { hull += STRUCT[p.type] ?? 350; continue; }
    const c = partCentre(p), i = tparts.length, cl = (v) => Math.max(-1, Math.min(1, +v.toFixed(3)));
    tparts.push({ kind: F.kind, hp: F.hp, f: cl((c[2] - ctr[2]) * UNIT / (L / 2)), r: cl(-(c[0] - ctr[0]) * UNIT / (W / 2)), u: cl((c[1] - ctr[1]) * UNIT / (H / 2)) });
    partIds.push(p.id); if (p.fault) faults.push(i);
    for (const w of F.guns || []) guns.push([w, i]);
    for (const [k, n] of F.wings || []) wings[k] = (wings[k] || 0) + n;
    shield += F.shield || 0; hull += F.hp * 0.5;
  }
  // a squadron of at most four wings, bombers first
  const wl = []; for (const k of ['fed_bomber', 'fed_fighter']) if (wings[k]) wl.push([k, Math.min(wings[k], 4 - wl.reduce((a, w) => a + w[1], 0))]);
  hull = Math.round(Math.max(3000, hull)); const bastion = great === 'fortress'; if (bastion) shield = Math.round(shield * 4 / 3);
  return { faction: 'fed', cls: 'station', name, L: Math.round(L), W: Math.round(W), H: Math.round(H), speed: 0, accel: 0, turn: 0, hull, armour: { rating: 0.55, wear: Math.round(hull * 0.25) }, shield,
    guns, parts: tparts, wings: wl.filter((w) => w[1] > 0), cost: 2500 + 500 * level, ability: wl.length ? 'strike' : null, station: true,
    role: 'Your station: it cannot move. Its guns, its power between guns and shields, and its squadron are yours to command.' + (bastion ? ' The bastion: every gun fires twice as often.' : ''),
    reloadK: bastion ? 0.5 : 1, great,
    partIds, faults, layout: parts, centre: ctr, level };
}
export function registerStation(def, key = STATION_KEY) { SHIPS[key] = def; forget(key); return key; }
// (GC 0.99.6) the Foundry's station: a model of its own (config.js STATIONS, tools/blender/space.py), its hull by its level; its
// parts named p0, p1 ... for the map (it has no station game's save). (GC 0.99.8) The Talon's and the Molt's the same way
// (enemyStationDef(faction, ...); its key is `${faction}_station`; the Talon's shield by its level too).
export const FOUNDRY_STATION = 'foundry_station';
export const enemyStationKey = (faction) => (STATIONS[faction + '_station'] ? faction + '_station' : FOUNDRY_STATION);
export function enemyStationDef(faction = 'foundry', level = 3, name = null) {
  const key = enemyStationKey(faction), S = STATIONS[key], k = 0.55 + 0.15 * Math.max(1, Math.min(5, Math.round(level))), hull = Math.round(S.hull * k);
  return { ...S, name: name || S.name, hull, shield: Math.round((S.shield || 0) * k), armour: { ...S.armour, wear: Math.round(S.armour.wear * k) }, partIds: S.parts.map((p, i) => 'p' + i), faults: [], level };
}
export function foundryStationDef(level = 3, name = 'Foundry Station') { return enemyStationDef('foundry', level, name); }

// (GC 0.99.8) A RAID ON THE STATION, played alone (docs/vision/space-battle.md section 6: "a raid on a station played alone opens
// the space battle with just the station, its squadron and its satellites against the raiders"; docs/vision/station.md: every
// station builds its own small defence, a squadron and small ships, Ramzies, 30 November 2026). The station fights with its guard
// of small ships by its level and the squadron from its hangars; the raiders are escorts (no cruisers, no carriers). raidBudget
// is the raid a station of that level holds about half the time, AI against AI at NORMAL (fit 30 November 2026: twelve raids a
// level, the Foundry, the Talon and the Molt); the setup's HOW HARD scales it. (GC 0.99.9) Its gun platforms fight too (stationPlatforms below).
export const STATION_GUARD = { 1: [['fed_corvette', 2]], 2: [['fed_corvette', 2], ['fed_frigate', 1]], 3: [['fed_corvette', 2], ['fed_frigate', 2]], 4: [['fed_corvette', 3], ['fed_frigate', 2]], 5: [['fed_corvette', 3], ['fed_frigate', 3]] };
const lv5 = (level) => Math.max(1, Math.min(5, Math.round(level) || 3));
export const stationGuard = (level = 3) => STATION_GUARD[lv5(level)].flatMap(([k, n]) => Array(n).fill(k));
// (GC 0.99.9, the hub for Ramzies: satellites are gun platforms round the station, parts of its defence commanded with its guns,
// each one the raiders can shoot down, more of them by its level) one gun platform for each level of the station, in every battle
// it is in (the raid and a fleet battle over it). sim.js rings them round the station.
export const stationPlatforms = (level = 3) => Array(lv5(level)).fill('fed_platform');
// (GC 0.99.9, the hub: the enemy stations' defences, each side its own way) the Foundry's gun blocks (few and heavy: one, two at
// level 2, three at 4), the Talon's ward pylons inside its shield (one more than its level), the Molt's brood pods (its level).
// js/modes/space.js puts them with an enemy station in every battle it is in; sim.js rings them round it.
const DEFENCE = { foundry: ['foundry_gunblock', (lv) => 1 + Math.floor(lv / 2)], talon: ['talon_pylon', (lv) => lv + 1], molt: ['molt_pod', (lv) => lv] };
export const enemyDefences = (faction, level = 3) => { const d = DEFENCE[faction]; return d ? Array(d[1](lv5(level))).fill(d[0]) : []; };
const RAID_BUDGET = { 1: 1300, 2: 2050, 3: 3500, 4: 4300, 5: 5300 };     // (GC 0.99.9: refit with the gun platforms)
export const raidBudget = (level = 3) => RAID_BUDGET[lv5(level)];
const RAID_LISTS = [['frigate', 'corvette', 'destroyer', 'corvette', 'frigate', 'corvette'], ['destroyer', 'frigate', 'corvette', 'frigate', 'destroyer', 'corvette']];
export function raidFleet(faction, budget, seed = 1) {
  const list = RAID_LISTS[Math.abs(seed | 0) % RAID_LISTS.length], out = []; let left = budget, i = 0, miss = 0;
  while (miss < list.length) { const k = `${faction}_${list[i % list.length]}`; i++; const D = SHIPS[k]; if (D && D.cost <= left) { out.push(k); left -= D.cost; miss = 0; } else miss++; }
  if (!out.length) out.push(`${faction}_corvette`);
  return out;
}

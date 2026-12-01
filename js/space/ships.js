// The space battle's derived numbers and per-ship helpers: what each class works out to from config.js (its hit
// ellipsoid, its gun ranges and damage), where a part or a gun is in the world, what still works. Shared by the rules
// (sim.js, combat.js, craft.js, ai.js) and by resolve.js. No state of its own beyond a cache of per-class numbers.
import { WEAPONS, SHIPS, SHIELDS, FACTIONS, BATTLE, CRAFT, BOARD } from './config.js';
import { cross, DEG } from './util.js';

// The rules' own constants, not tuning for the owner: how often things are re-thought, how the small craft fly.
export const K = {
  think: 0.6,           // s between a ship's choice of what to shoot (staggered by id)
  aiThink: 1.2,         // s between the AI's orders for a ship (staggered)
  reach: 7000,          // a ship with no order engages what is within max(reach, 1.5 x its longest gun)
  lat: 0.35,            // the share of a ship's accel its manoeuvring thrusters give off the bow (and astern)
  driftTurn: 0.25,      // the share of its turn rate a ship with its engine down still has (gyros and gas)
  margin: 300,          // goals are kept this far inside the field box
  shellLife: 1.15,      // a shell flies this many times its range, then is gone
  guidedLife: 1.45,     // a missile or torpedo flies this many times its range
  pdCraft: 2.8,         // point defence's chance against a craft is this times its `kill`
  craftHit: { ship: 0.65, craft: 0.3, missile: 0.4, torpedo: 0.4 },     // a craft cannon round's chance to hit
  craftCone: 0.94,      // cos of the cone a craft's fixed cannon fires in
  launchGap: 0.5,       // s between craft out of one hangar
  rearm: 22,            // s a bomber spends in the hangar to rearm
  refuel: 4,            // s a fighter or drone spends in the hangar
  refill: 70,           // s to build a lost craft while a hangar lives
  reactorDmg: 0.2,      // a reactor going down takes this share of the hull...
  reactorBlow: 0.3,     // ...and blows the ship this often
  partNear: 0.62,       // a hit lands on a part this close (in half-sizes) to where it hits
  partDeep: 1.0,        // or on an inner part (reactor) this close, once that facing's armour is under half
  limit: 1800,          // s: the safety limit
};

const INFO = {};
export function forget(key) { delete INFO[key]; }     // (GC 0.99.5) a station's definition is made for each battle
// per class: the hit ellipsoid's semi-axes (along fwd, right, up), its radius, its gun ranges and damage a second
export function info(key) {
  let I = INFO[key]; if (I) return I;
  const d = SHIPS[key]; if (!d) throw new Error('space: no such ship ' + key);
  const ax = [BATTLE.hitR * d.L, BATTLE.hitR * d.W, BATTLE.hitR * d.H];
  let longest = 0, dps = 0, pd = 0; const byW = {};
  for (const [w] of d.guns) {
    const W = WEAPONS[w]; if (!W) throw new Error(`space: ${key} has no weapon ${w}`);
    if (W.kind === 'pd') { pd++; continue; }
    longest = Math.max(longest, W.range); const x = wdps(w); dps += x; byW[w] = (byW[w] || 0) + x;
  }
  I = INFO[key] = { d, ax, R: Math.max(ax[0], ax[1], ax[2]), longest, dps, pd, byW, cost: d.cost, big: ['destroyer', 'cruiser', 'battleship', 'carrier'].includes(d.cls) };
  return I;
}
// a weapon's damage a second, before armour, shields and misses
export function wdps(w) { const W = WEAPONS[w]; return W.kind === 'pd' || W.kind === 'craft' ? W.dmg * W.rof : W.dmg * (W.salvo || 1) / Math.max(0.5, W.reload); }
export const COSARC = {}; for (const k in WEAPONS) COSARC[k] = WEAPONS[k].arc != null ? Math.cos(Math.min(180, WEAPONS[k].arc) * DEG) : -1;

export const rightOf = (s) => cross(s.fwd, s.up);
// a part's place in the world: pos + fwd*(f*L/2) + right*(r*W/2) + up*(u*H/2)
export function partWorld(s, i) {
  const p = s.parts[i], d = SHIPS[s.key], r = rightOf(s), a = p.f * d.L / 2, b = p.r * d.W / 2, c = p.u * d.H / 2;
  return [s.pos[0] + s.fwd[0] * a + r[0] * b + s.up[0] * c, s.pos[1] + s.fwd[1] * a + r[1] * b + s.up[1] * c, s.pos[2] + s.fwd[2] * a + r[2] * b + s.up[2] * c];
}
// where a gun fires from: its part, or (fixed in the hull) a quarter of the length forward
export function gunWorld(s, g) {
  if (g.part >= 0) return partWorld(s, g.part);
  const a = SHIPS[s.key].L / 4; return [s.pos[0] + s.fwd[0] * a, s.pos[1] + s.fwd[1] * a, s.pos[2] + s.fwd[2] * a];
}
export const gunLive = (s, g) => g.part < 0 || s.parts[g.part].alive;
export function engineOK(s) { for (const p of s.parts) if (p.kind === 'engine' && !p.alive) return false; return true; }
export function hangars(s) { const out = []; s.parts.forEach((p, i) => { if (p.kind === 'hangar' && p.alive) out.push(i); }); return out; }
export const shieldDef = (s) => SHIELDS[FACTIONS[s.faction]?.shields] || null;
export function shieldUp(s) {
  if (!(s.shieldMax > 0) || !shieldDef(s)) return false;
  if (s.cls === 'station') return s.parts.some((p) => p.kind === 'shieldgen' && p.alive);     // (a station's emitters: up while any one is)
  for (const p of s.parts) if (p.kind === 'shieldgen' && !p.alive) return false;
  return true;
}
// (GC 0.99.5) a station's power between its guns and its shields (s.power 0..1, the share to the guns; 0.5 even), less as its
// reactors and arrays are knocked out: how fast its guns reload, how fast its shield comes back. Every other ship: 1.
export function powerOf(s, use) {
  if (s.cls !== 'station') return 1;
  let n = 0, left = 0; for (const p of s.parts) if (p.kind === 'power') { n++; left += p.alive ? p.hp / p.hpMax : 0; }
  const pw = n ? left / n : 1, share = use === 'guns' ? s.power : 1 - s.power;
  return (0.4 + 1.2 * share) * (0.3 + 0.7 * pw);
}
// the longest working gun (not point defence), and the distance a stance keeps from a target
export function longestLive(s) {
  let r = 0; for (const g of s.guns) { const W = WEAPONS[g.w]; if (W.kind !== 'pd' && W.range > r && gunLive(s, g)) r = W.range; }
  return r || 1500;
}
export const stanceDist = (s, st) => (BATTLE.stances[st || s.stance] ?? BATTLE.stances.range) * longestLive(s);
// the stance a class keeps by default: 'range' if most of its damage still reaches from there, else 'close';
// carriers and transports keep 'away'
export function bestStance(key) {
  const I = info(key); if (I.d.cls === 'carrier' || I.d.cls === 'transport') return 'away';
  if (FACTIONS[I.d.faction]?.smoke) return 'close';     // (GC 0.99.8) the Molt fight inside their smoke: close
  const at = BATTLE.stances.range * I.longest; let reach = 0;
  for (const w in I.byW) if (WEAPONS[w].range >= at) reach += I.byW[w];
  return reach >= 0.6 * I.dps ? 'range' : 'close';
}
// the part a wing's craft key flies from
export const isBomber = (key) => !!CRAFT[key]?.torps;
// (GC 0.99.8) a ship's crew, and what it leaves its guns: a ship fighting boarders, short of hands, fires slower
export const crewOf = (cls) => BOARD.crew[cls] || 50;
// (GC 0.99.9) a Talon pylon while its station's shield holds: hits on it fall on that shield, so nobody picks it by choice
export function shielded(b, T) {
  if (!SHIPS[T.key].underShield) return false;
  const st = b.ships.find((x) => x.side === T.side && x.cls === 'station' && !x.dead && !x.gone);
  return !!(st && st.shield > 0 && shieldUp(st));
}
export const crewK = (s) => (s.crewMax > 0 ? 0.4 + 0.6 * Math.max(0, s.crew) / s.crewMax : 1);
// what a ship is worth now: its cost times what is left of its hull
export const worth = (s) => SHIPS[s.key].cost * Math.max(0, s.hull) / s.hullMax;

// (the ground fight's guide, item 3; section 7) THE FLEET OVERHEAD IS THE ARSENAL. What the gunner can fire is the ships in
// orbit, class by class; there is no armory. The flagship's ship gun (key 1) and its UAV scan (key 6) are always there. Each
// warship class gives its own fire on its own key, a second fire on a second press; more ships of a class, more charges and
// quicker reloads (the strike's level, 1 to 5). Corvettes are point defence over the squad (sim/fleet.js); transports bring
// the troop drops and the field works. Alone, the set-up picks a small, medium or large fleet, and it grows by a ship for
// each mission won; in the war it is the fleet in orbit at the landing (js/modes/ground.js hands it over).
import { CONFIG as C } from '../config.js';

// the classes that fire, in the order of their keys (2 to 5 are strike slots 1 to 4, js/ground/keys.js)
export const FIRE = {
  frigate:   { fire: ['orb_airburst', 'orb_seeker'] },          // missiles: an airburst over a crowd; again, guided at a heavy
  destroyer: { fire: ['orb_precision'] },                       // the lance: one heavy, precise hit
  cruiser:   { fire: ['orb_main', 'orb_walk'] },                // the main battery: a barrage; again, walking fire
  carrier:   { fire: ['striker_strafe', 'striker_napalm'] },    // strike craft: the fighter's strafing run; again, the bomber's napalm
};
export const ORDER = ['frigate', 'destroyer', 'cruiser', 'carrier'];
export const CLASSES = ['flagship', 'corvette', 'frigate', 'destroyer', 'cruiser', 'carrier', 'transport'];

// alone: the set-up's three sizes (the difficulty, Ramzies: "Pick the fleet, no armory"), and what each mission won adds
export const SIZES = {
  small:  ['flagship', 'corvette', 'frigate', 'destroyer', 'transport'],
  medium: ['flagship', 'corvette', 'frigate', 'frigate', 'destroyer', 'cruiser', 'transport'],
  large:  ['flagship', 'corvette', 'corvette', 'frigate', 'frigate', 'destroyer', 'destroyer', 'cruiser', 'carrier', 'transport', 'transport'],
};
const GROW = ['cruiser', 'frigate', 'carrier', 'transport', 'destroyer', 'corvette', 'frigate', 'cruiser', 'carrier', 'destroyer'];
export const MAX_SHIPS = 18;
export const grown = (fleet) => (fleet.length >= MAX_SHIPS ? fleet : fleet.concat(GROW[(fleet.length - 5 + GROW.length * 4) % GROW.length]));

export function countOf(fleet) { const n = {}; for (const c of CLASSES) n[c] = 0; for (const c of fleet || []) if (n[c] !== undefined) n[c]++; return n; }
// the war map's ships (keys like 'fed_frigate', or { key, hull }) as classes; the flagship is the gunner's own, always there
export function fromShips(ships) {
  const out = ['flagship'];
  for (const s of ships || []) { const k = typeof s === 'string' ? s : s && s.key; const m = /^fed_([a-z]+)$/.exec(k || ''); if (m && CLASSES.includes(m[1]) && m[1] !== 'flagship') out.push(m[1]); }
  return out;
}
// a fight with no fleet named (the old war room, a test): one by its level
export const forLevel = (level) => SIZES[level >= 7 ? 'large' : level >= 4 ? 'medium' : 'small'].slice();

// The kit the mission plays with, made from the fleet: the strike slots, their levels, the hangar, the troop drops and works.
export function applyFleet(kit, fleet) {
  const n = countOf(fleet), L = C.orbital.maxLevel;
  kit.fleet = fleet.slice();
  kit.slots = ORDER.length;
  kit.loadout = Array(C.kit.slotsMax).fill('');
  ORDER.forEach((c, i) => {
    if (!n[c]) return;
    kit.loadout[i] = FIRE[c].fire[0];
    for (const id of FIRE[c].fire) kit.owned[id] = Math.max(1, Math.min(L, n[c]));
  });
  kit.hangar = Math.max(1, Math.min(C.hangar.levels, n.carrier));
  // the transports: troop drops (how many on the ground, how big a drop) and the field works' charges (sim/fleet.js)
  kit.lift = n.transport;
  kit.infantry.cap = Math.min(5, Math.max(0, 2 * (n.transport - 1)));
  kit.infantry.drop = Math.min(5, Math.max(0, 2 * (n.transport - 1)));
  return kit;
}
// a strike slot's class (slots 1 to 4), and its other fire
export const classOfSlot = (i) => ORDER[i - 1] || null;
export function otherFire(i, id) { const c = classOfSlot(i), f = c && FIRE[c].fire; if (!f || f.length < 2) return null; return f[(f.indexOf(id) + 1) % f.length]; }

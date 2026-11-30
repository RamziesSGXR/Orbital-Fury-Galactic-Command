// Ship names, callsigns and the helpers for the lines Vanguards and Infantry call out. All text here is the game's own.
// Ship names and callsigns are never translated.

// Fire-Support Ship names: plain warship names, as the fleet battle's (js/modes/space.js). (Their TV names went with
// publicity: the ground fight's guide, item 1. When the fleet overhead becomes the arsenal, the names come from its ships.)
const SHIP_NAMES = ['Resolute', 'Vigilant', 'Harrow', 'Lantern', 'Meridian', 'Tenacity', 'Halberd', 'Sentinel', 'Bulwark', 'Warden',
  'Arbiter', 'Steadfast', 'Ardent', 'Relentless', 'Constant', 'Ironside', 'Beacon', 'Gallant', 'Rampart', 'Tempest', 'Undaunted',
  'Clarion', 'Lodestar', 'Vantage'];
export function shipNames(rng, n = 4) {
  const out = [], used = new Set();
  while (out.length < n) {
    const name = `FS ${SHIP_NAMES[rng.int(SHIP_NAMES.length)]}`;
    if (used.has(name)) continue;
    used.add(name); out.push(name);
  }
  return out;
}

export const LETTERS = ['A', 'B', 'C', 'D'];
// (the ground fight's guide, piece 2) every Vanguard wears our side's colour (data/side.js setOwn fills this), told apart by
// letter and name; no colour each, and never the yellow that means "act now"
export const TEAM_COLOR = ['#7fe9e0', '#7fe9e0', '#7fe9e0', '#7fe9e0'];

const SURNAMES = ['HOLLIS', 'KESSLER', 'MARLOWE', 'OKAFOR', 'BRANDT', 'VASQUEZ', 'TANAKA', 'LINDQVIST', 'REYES', 'DURAN', 'IBARRA', 'NOVAK',
  'WHITAKER', 'CASTELLAN', 'PETROV', 'ADEYEMI', 'MOREAU', 'SATO', 'QUINN', 'BARLOW', 'FONTAINE', 'KOWALSKI', 'ABARA', 'THORNE', 'DELACROIX',
  'MBEKI', 'HARGROVE', 'ESPOSITO', 'NAKAMURA', 'OYELARAN', 'BRIGHTWELL', 'VOSS', 'CALLAHAN', 'ROSALES', 'IVANOV', 'PEMBERTON'];
export const surname = (rng) => SURNAMES[rng.int(SURNAMES.length)];
export function infantryName(rng, role) {
  const rank = role === 'leader' ? 'SGT' : role === 'spec' ? 'SPC' : role === 'medic' ? 'DOC' : rng.next() < 0.25 ? 'CPL' : 'PVT';     // (0.26) by role
  return `${rank} ${surname(rng)}`;
}

// The mottos and the lines Vanguards and Infantry call out live in the language tables (motto.vg, motto.infantry, vg.<kind>, infantry.<kind>).

// Short, readable name for a call-in call in a bark.
export const pickLine = (rng, list) => list[rng.int(list.length)];
export const fill = (s, n) => s.replace('{n}', n);

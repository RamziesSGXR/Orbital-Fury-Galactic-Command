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

// (the ground fight's guide, item 2: the frame of five) the team is five, A to E: every member the war map sends goes down
export const LETTERS = ['A', 'B', 'C', 'D', 'E'];
// (the ground fight's guide, piece 2) every Vanguard wears our side's colour (data/side.js setOwn fills this), told apart by
// letter and name; no colour each, and never the yellow that means "act now"
export const TEAM_COLOR = ['#7fe9e0', '#7fe9e0', '#7fe9e0', '#7fe9e0', '#7fe9e0'];

const SURNAMES = ['HOLLIS', 'KESSLER', 'MARLOWE', 'OKAFOR', 'BRANDT', 'VASQUEZ', 'TANAKA', 'LINDQVIST', 'REYES', 'DURAN', 'IBARRA', 'NOVAK',
  'WHITAKER', 'CASTELLAN', 'PETROV', 'ADEYEMI', 'MOREAU', 'SATO', 'QUINN', 'BARLOW', 'FONTAINE', 'KOWALSKI', 'ABARA', 'THORNE', 'DELACROIX',
  'MBEKI', 'HARGROVE', 'ESPOSITO', 'NAKAMURA', 'OYELARAN', 'BRIGHTWELL', 'VOSS', 'CALLAHAN', 'ROSALES', 'IVANOV', 'PEMBERTON'];
export const surname = (rng) => SURNAMES[rng.int(SURNAMES.length)];
// (troops only) a landing sent down with no Vanguard team: a sergeant of the line leads each group in a Vanguard's place, n of
// them, all different, the same for the same landing (seed)
export function sergeants(seed, n = 4) {
  const out = []; let h = ((seed | 0) * 2654435761) >>> 0;
  while (out.length < n) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const s = `SGT ${SURNAMES[(h >>> 8) % SURNAMES.length]}`; if (!out.includes(s)) out.push(s); }
  return out;
}
export function infantryName(rng, role) {
  const rank = role === 'leader' ? 'SGT' : role === 'spec' ? 'SPC' : role === 'medic' ? 'DOC' : rng.next() < 0.25 ? 'CPL' : 'PVT';     // (0.26) by role
  return `${rank} ${surname(rng)}`;
}

// The mottos and the lines Vanguards and Infantry call out live in the language tables (motto.vg, motto.infantry, vg.<kind>, infantry.<kind>).

// Short, readable name for a call-in call in a bark.
export const pickLine = (rng, list) => list[rng.int(list.length)];
export const fill = (s, n) => s.replace('{n}', n);

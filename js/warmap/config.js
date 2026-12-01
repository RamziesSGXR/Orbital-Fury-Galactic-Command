// THE WAR MAP'S NUMBERS (docs/CAMPAIGN.md step 2, docs/vision/war-map.md). Every number the rules use is here, to be
// tuned in play. Ships are the fleet battle's own (js/space/config.js SHIPS): their prices are the campaign's prices.
// Time is counted in days; at 1x a day is TIME.daySec seconds (Ramzies, 30 November 2026: three).

export const WM_VERSION = 1;
export const SAVE_KEY = 'ofgc.warmap';

export const TIME = { daySec: 3, step: 0.05, speeds: [1, 2, 4] };

// the sides on the map: their colours and marker shapes are the hub's (docs/vision/README.md, calls 6 and 7)
// (step 5) and the enemies a war can have, each its own way (docs/CAMPAIGN.md "The enemies"): its capital and the world
// type it stands on, what its fleets and key worlds are called, the word for one of its own ("a Foundry fleet")
export const SIDE = {
  fed: { name: 'The Federation', short: 'YOURS', colour: '#7fe9e0', shape: 'shield', faction: 'fed', adj: 'Federation' },
  foundry: { name: 'The Foundry', short: 'THE FOUNDRY', colour: '#ff6a4d', shape: 'block', faction: 'foundry', adj: 'Foundry', capital: 'Crucible', capType: 'moon',
    fleet: 'Column', key: 'Foundry forge', keyShort: 'FORGE', way: 'They build and push: slow, heavy, methodical.' },
  molt: { name: 'The Molt', short: 'THE MOLT', colour: '#ff9a3d', shape: 'blob', faction: 'molt', adj: 'Molt', capital: 'Seethe', capType: 'jungle',
    fleet: 'Swarm', key: 'Molt hive world', keyShort: 'HIVE', way: 'They spread: a world they hold infests its neighbours.' },
  talon: { name: 'The Talon', short: 'THE TALON', colour: '#b58cff', shape: 'blade', faction: 'talon', adj: 'Talon', capital: 'Scald', capType: 'desert',
    fleet: 'Raid', key: 'Talon roost', keyShort: 'ROOST', way: 'They raid: fast fleets that hit weak worlds and are gone.' },
};
export const ENEMIES = ['foundry', 'molt', 'talon'];
export const NONE = { name: 'Unclaimed', colour: '#8b95a3' };
export const ACT = '#f5d547';

// the world types: the one list (hub call 11), painted with the station's planets (js/orbit/planets.js)
export const TYPES = {
  highlands: { name: 'Grass highlands', paint: 'highlands' },
  desert:    { name: 'Desert', paint: 'desert' },
  jungle:    { name: 'Jungle', paint: 'jungle' },
  ice:       { name: 'Frozen glaciers', paint: 'ice' },
  moon:      { name: 'Rocky moon', paint: 'moon' },
  city:      { name: 'City outskirts', paint: 'mars' },
};
export const TYPE_LIST = Object.keys(TYPES);

export const WORLD = {
  income: { base: 14, perSize: 6, capital: 30 },     // credits a day
  garrison: { base: 3, perSize: 1.5, capital: 14, by: { foundry: 1.3, molt: 1.1, talon: 0.9 } },     // ground strength with no buildings; the Foundry's worlds are fortresses, the Talon's thinly held
  heal: 1,                                          // a garrison hurt in a landing mends this much a day
  baseDef: 0.25,                                    // a base's defence strength (FOB Commander's) counts this much toward the garrison
};
export const BONUS = {
  yard:     { name: 'Shipyard', text: 'Ships built here cost a fifth less.', ship: 0.8 },
  rich:     { name: 'Rich', text: 'Half as much income again.', income: 1.5 },
  fortress: { name: 'Fortress', text: 'Its garrison is twice as strong.', garrison: 2 },
};

// the station in orbit: its level (0 none, 1 to 5) decides what its yard can build. cost[i] and days[i] raise it to level i.
export const STATION = {
  cost: [0, 500, 900, 1400, 2000, 2800], days: [0, 4, 6, 8, 10, 12],
  needs: { corvette: 1, frigate: 1, transport: 1, destroyer: 2, cruiser: 3, carrier: 4 },
  // (step 3) a station is in the battle over its world (hub call 12). Until the fleet battle has the station itself, the
  // resolve counts its guns as these of its side's ships, by level: they soak that side's first losses and are never shown
  guns: [[], ['corvette'], ['corvette', 'frigate'], ['frigate', 'destroyer'], ['destroyer', 'frigate', 'frigate'], ['cruiser', 'destroyer', 'frigate']],
  // (the station's guide, section 9; the hub, 1 December 2026: what the station game lets you build is what fights) a station
  // of ours played in the station game fights a resolved battle with its own defences: each part that fights is worth these
  // credits of ships (the fleet battle's js/space/station.js FIGHT: guns, flak, hangars, shields), and the sum is weighed as
  // ships of ours, the biggest first (a cruiser only from `cruiserFrom`). The station game's stand-in of each level comes to
  // about the level's `guns` above. Each time it was crippled since it was last opened takes `hurt` of it off.
  part: { gunmount: 250, battery: 300, lance: 900, turret: 25, shield: 50, hangar: 250, strikerhangar: 200, dronebay: 100 },
  cruiserFrom: 2700, hurt: 0.25,
};
// the parts of a station that fight, counted from the station game's parts (a part still being built, dark, or lost is not)
export function stationDefOf(parts) {
  const d = {}; for (const p of parts || []) if (p && STATION.part[p.type] && p.state !== 'building' && !p.fault && !p.lost && p.hp !== 0) d[p.type] = (d[p.type] || 0) + 1;
  return d;
}
// (the station's guide, section 9 item 6, the yard; the hub, 1 December 2026: the station's defence as something you build)
// every station of ours builds its own guard of small ships (js/space/station.js STATION_GUARD, by its level), one ship every
// `every` days while its orbit is clear, free. The guard stays with its station: it cannot be sent, does not count toward
// the fleet cap, and is lost covering a retreat from its orbit (it is built again once the orbit is clear). A station
// standing when the war begins has its guard.
export const GUARD = { every: 3 };
// (the station's guide, section 9 item 2: every station built for a job; decided by the direction, the hub, 1 December 2026)
// A station of ours is a Shipyard, a Fortress or a Harbour, chosen when it is first raised and changed by a refit (`refit`:
// credits a level, and days). Fleet ships (`fleet`) are built only at a Shipyard. A Fortress's guns and guard are those of a
// station a level higher. A Harbour's world pays `income` times as much, and fleets of ours in its orbit mend `mend.harbour`
// of their hull a day (at any other station of its side's, `mend.station`). The capital starts a Shipyard, a colony a Fortress.
export const STYPE = {
  names: { shipyard: 'Shipyard', fortress: 'Fortress', harbour: 'Harbour' },
  text: { shipyard: 'The slip: the only yard that builds fleet ships, destroyers and up.', fortress: 'Its guns and guard are a level up: strongest in the fight over its world.', harbour: 'Its world pays a quarter more, and fleets in its orbit mend fastest.' },
  fleet: ['destroyer', 'cruiser', 'carrier'], income: 1.25, mend: { station: 0.03, harbour: 0.15 }, refit: { cost: 300, days: 6 },
  // (the station's guide, section 9 item 9) a station of ours at level 5 is its type's great work: the Shipyard's great slip
  // builds fleet ships in `slip` of the days (the capital ship itself waits for the fleet battle's battleship); the
  // Fortress's bastion fights with its guns twice over; the Harbour's jump gate makes the lanes from its world `gate` as long
  great: { names: { shipyard: 'the great slip', fortress: 'the bastion', harbour: 'the jump gate' }, slip: 0.6, gate: 0.5 },
};
// the fleet cap: command points
export const CAP = { capital: 10, perStation: 2, cls: { corvette: 1, frigate: 2, transport: 1, destroyer: 3, cruiser: 5, carrier: 6 } };
export const BUILD_DAYS = { corvette: 3, frigate: 4, transport: 3, destroyer: 6, cruiser: 9, carrier: 10 };
export const CLASSES = ['corvette', 'frigate', 'transport', 'destroyer', 'cruiser', 'carrier'];

// the ground: a world has one slot for each point of size. The factory and the lab come later.
export const GROUND = {
  barracks: { name: 'Barracks', short: 'BKS', cost: 300, days: 4, garrison: 2, text: 'Trains troops. Transports are built and refilled where there is one.' },
  mine:     { name: 'Mine', short: 'MINE', cost: 400, days: 5, income: 15, text: 'Fifteen credits more a day.' },
  defences: { name: 'Defences', short: 'DEF', cost: 350, days: 4, garrison: 5, text: 'Turret batteries and bunkers: a stronger garrison.' },
  factory:  { name: 'Vehicle factory', short: 'FAC', cost: 450, days: 6, garrison: 4, text: 'Vehicles for the ground: a stronger garrison.' },
  lab:      { name: 'Research lab', short: 'LAB', cost: 500, days: 6, research: 1, text: 'Researches clearance (CLEARANCE, on the top strip).' },
};
export const GROUND_LIST = ['barracks', 'mine', 'defences', 'factory', 'lab'];

// (step 5) CLEARANCE, as Empire at War's tech levels: 1 to 5 for each side. Ours is raised by research at labs (credits and
// days; more labs faster, each adding less) and at once by taking a Foundry forge (a key world). Each level opens ship
// classes, station levels, ground buildings and the ground fight's armoury. The Foundry climbs its own on its own clock.
export const CLEARANCE = {
  max: 5,
  cost: [0, 0, 1000, 2000, 3500, 5000],        // credits to research level i
  days: [0, 0, 20, 30, 45, 60],                // days to research level i at one lab
  labs: [0, 1, 1.6, 2, 2.3],                   // the speed with 0, 1, 2, 3, 4 or more labs
  ships: { corvette: 1, frigate: 1, transport: 1, destroyer: 2, cruiser: 3, carrier: 4 },
  ground: { barracks: 1, mine: 1, lab: 1, defences: 2, factory: 3 },
  stationOver: 1,                              // a station may rise to this many levels above your clearance
  armoury: [0, 0, 2, 4, 6, 9],                 // the ground fight's armoury rank each level opens (its Vanguard gear)
  foe: { at: [0, 0, 25, 55, 90, 130], level: { easy: 1.25, normal: 1, hard: 0.75 } },     // the day each enemy reaches each level
  keys: { small: 1, medium: 2, large: 3 },     // key worlds (Foundry forges, Molt hive worlds, Talon roosts) on a map of each size, shared among the enemies (one each at least)
};

// troops: a company is this strong; transports carry them for us, the enemies' heavy hulls carry their own (the Foundry's
// dropships, the Molt's brood, the Talon's boarding parties)
export const TROOPS = {
  company: 10,
  carry: { fed_transport: 1, foundry_destroyer: 0.5, foundry_cruiser: 1, foundry_carrier: 1, molt_destroyer: 0.5, molt_cruiser: 1, molt_carrier: 1.5, talon_destroyer: 0.5, talon_cruiser: 1, talon_carrier: 1 },     // (the Talon's destroyers carry boarding parties: they take worlds before clearance 3)
  refill: 0.5,               // companies a day, aboard a transport at a world of yours with a barracks
  support: { per: 400, max: 0.8 },     // the fleet overhead: a company's worth for each this many credits of warships, at most max x the troops
  odds: 3,                   // how sharply the ratio of strengths decides a landing (1 / (1 + (D/A)^odds))
  claim: 1,                  // days in orbit with troops aboard to take an unclaimed world
  aiLand: 0.5,               // days an enemy waits in orbit before it lands
};

// (step 4) THE VANGUARDS: teams of five, each member the same standard frame, the loadout making the role
// (js/warmap/vanguards.js). How many teams the war gives you follows the size of the fleet (Ramzies, 30 November 2026:
// "it should depend on the size of the fleet"): one for every perCap command points of ships in service, never fewer
// than min. A team raised is raw recruits, paid for one at a time, and takes the recruits' days to arrive at the capital.
// A member downed and brought out is repaired: days out of action and the parts (at least this, Ramzies: "that minimum
// right now"); each down after the first in the same fight adds days.
export const VG = {
  size: 5,
  teams: { min: 1, perCap: 10 },
  recruit: { cost: 150, days: 6 },
  repair: { days: 5, cost: 100, perDown: 2 },
  // a member's rank by experience: the xp each rank needs (a raised team is recruits; the war's first team privates)
  ranks: [['Recruit', 0], ['Private', 10], ['Corporal', 40], ['Sergeant', 100], ['Staff sergeant', 200], ['Lieutenant', 350]],
  firstXp: 10,
  // (piece 2) in a landing: each fit member going down (or holding) counts this much strength, as troops do (a company is
  // TROOPS.company); what a fight is worth to each member who went; and a landing resolved on the map, by its outcome
  // (won, lost): the chance each member goes down, the chance one down is not brought out, the kills each makes
  land: { per: 1.5 },
  xp: { fight: 6, won: 4, kill: 0.5 },
  resolve: { down: [0.18, 0.45], gone: [0.08, 0.4], kills: [[2, 8], [0, 4]] },
  // (piece 3) a team alone goes in its own boat, faster than any fleet (a corvette goes at 1.25), and turns back from an
  // orbit the Foundry holds; a team waiting at a world of ours helps there: its station and ground work go this much faster
  boat: { speed: 1.6 },
  help: { build: 1.5 },
};

// (step 4, piece 4) THE ARMOURY: the gear a Vanguard carries, bought with the war's credits and fitted at a world of ours
// (Ramzies handed the open questions to the direction, 30 November 2026; the look and rules as mocked up). Standard issue
// (the Federation Arsenal's, cost 0) is free; the rest opens with clearance (CLEARANCE, step 5), from the makers that sell
// to the Federation. The loadout makes the role: an item with a role makes whoever carries it that role (a tool's before
// a weapon's). fx: what it does in the ground fight, in js/core/roster.js's words (gun { dmg, every, range, acc }, hp,
// armor, speed, sight, stims (medpacks), gren, grenDmg, bld, heal, healR, nerve); a member's are their items' and their rank's,
// merged. Issue gear splits the ground fight's roles between weapon, armour and tool, so a team in standard issue fights
// as the roles always have. Something taken off goes into the war's stores, to fit again for nothing; implants stay for
// good; a member not brought out is lost with everything they carried.
export const GEAR = {
  // weapons
  rifle:     { name: 'Service rifle', maker: 'Federation Arsenal', slot: 'weapon', role: 'rifle', clear: 1, cost: 0, line: 'The standard: what every frame is issued.', fx: {} },
  carbine:   { name: 'Carbine', maker: 'Federation Arsenal', slot: 'weapon', clear: 1, cost: 0, line: 'Shorter and lighter, for hands that carry something else.', fx: { gun: { dmg: 0.9 }, speed: 1.04 } },
  mg:        { name: 'Machine gun', maker: 'Federation Arsenal', slot: 'weapon', role: 'gunner', clear: 1, cost: 0, line: 'Belt-fed. Lighter rounds, far more of them.', fx: { gun: { dmg: 0.5, every: 0.42, range: 0.9, acc: 0.9 } } },
  longrifle: { name: 'Long rifle', maker: 'Federation Arsenal', slot: 'weapon', role: 'marksman', clear: 1, cost: 0, line: 'Slow, heavy and far-reaching.', fx: { gun: { dmg: 2.3, every: 2, range: 1.4, acc: 1.08 }, sight: 1.15 } },
  m9:        { name: 'Battle rifle M9', maker: 'Kestrel Arms', slot: 'weapon', clear: 2, cost: 300, line: '"The last rifle you will ever need." Terms apply.', fx: { gun: { dmg: 1.15, range: 1.1 } } },
  coil:      { name: 'Coil carbine', maker: 'Halvorsen Defence', slot: 'weapon', clear: 3, cost: 450, line: 'No powder, no smoke, no excuses.', fx: { gun: { dmg: 1.12, acc: 1.05 }, speed: 1.04 } },
  rotary:    { name: 'Rotary gun', maker: 'Halvorsen Defence', slot: 'weapon', role: 'gunner', clear: 3, cost: 550, line: 'Halvorsen sells the ammunition too.', fx: { gun: { dmg: 0.42, every: 0.3, range: 0.9, acc: 0.88 } } },
  rail:      { name: 'Rail rifle', maker: 'Kestrel Arms', slot: 'weapon', role: 'marksman', clear: 4, cost: 700, line: 'Through the wall, and the one behind it.', fx: { gun: { dmg: 3, every: 2, range: 1.6, acc: 1.12 }, sight: 1.2 } },
  flechette: { name: 'Flechette rifle', maker: 'Orison', slot: 'weapon', clear: 5, cost: 900, line: 'Banned in four systems, none of them ours.', fx: { gun: { dmg: 1.2, every: 0.85, range: 1.05 } } },
  // armour
  field:     { name: 'Field plate', maker: 'Federation Arsenal', slot: 'armour', clear: 1, cost: 0, line: 'Stops what it is rated to stop.', fx: {} },
  heavy:     { name: 'Heavy plate', maker: 'Federation Arsenal', slot: 'armour', clear: 1, cost: 0, line: 'More of it, and slower for it.', fx: { hp: 1.25, speed: 0.92 } },
  light:     { name: 'Light plate', maker: 'Federation Arsenal', slot: 'armour', clear: 1, cost: 0, line: 'Less of it, and quicker for it.', fx: { hp: 0.94, speed: 1.06 } },
  ceramic:   { name: 'Ceramic plate', maker: 'Halvorsen Defence', slot: 'armour', clear: 2, cost: 350, line: 'It cracks so the frame does not.', fx: { armor: 0.88 } },
  reactive:  { name: 'Reactive plate', maker: 'Halvorsen Defence', slot: 'armour', clear: 4, cost: 550, line: 'Answers a hit with a hit.', fx: { armor: 0.85, hp: 1.1, speed: 0.96 } },
  bulwark:   { name: 'Bulwark frame', maker: 'Federation Arsenal', slot: 'armour', clear: 5, cost: 800, line: 'A wall with a soldier in it.', fx: { hp: 1.4, armor: 0.85, speed: 0.9 } },
  // tools
  trauma:    { name: 'Trauma kit', maker: 'Federation Arsenal', slot: 'tool', role: 'medic', clear: 1, cost: 0, line: 'Patches up whoever is worst hurt close by.', fx: { stims: 2, heal: 16, healR: 24 } },
  charges:   { name: 'Breaching charges', maker: 'Federation Arsenal', slot: 'tool', role: 'sapper', clear: 1, cost: 0, line: 'Heavier grenades, and buildings come down.', fx: { gren: 2, grenDmg: 1.3, bld: 1.5 } },
  webbing:   { name: 'Grenade webbing', maker: 'Kestrel Arms', slot: 'tool', clear: 1, cost: 150, line: 'Two more grenades, and somewhere to put them.', fx: { gren: 2 } },
  stimkit:   { name: 'Medpack pouch', maker: 'Orison', slot: 'tool', clear: 1, cost: 200, line: 'Two more medpacks, sealed and dated.', fx: { stims: 2 } },     // (GC 0.99.13: medpacks, not stims; its key kept, saves carry it)
  surgical:  { name: 'Surgical rig', maker: 'Orison', slot: 'tool', role: 'medic', clear: 3, cost: 600, line: 'A medic, and a better one.', fx: { stims: 3, heal: 24, healR: 30 } },
  shaped:    { name: 'Shaped charges', maker: 'Halvorsen Defence', slot: 'tool', role: 'sapper', clear: 4, cost: 550, line: 'Whatever it was, it was load-bearing.', fx: { gren: 3, grenDmg: 1.5, bld: 2 } },
  // implants (fitted for good)
  reflex:    { name: 'Reflex booster', maker: 'Orison', slot: 'implant', clear: 1, cost: 250, line: 'Faster hands. Faster everything.', fx: { gun: { acc: 1.06 }, speed: 1.03 } },
  mesh:      { name: 'Subdermal mesh', maker: 'Halvorsen Defence', slot: 'implant', clear: 2, cost: 350, line: 'Under the skin, where it cannot be taken off.', fx: { armor: 0.92 } },
  adrenal:   { name: 'Adrenal pump', maker: 'Orison', slot: 'implant', clear: 2, cost: 400, line: 'Stays in the fight longer than is wise.', fx: { speed: 1.06, nerve: 0.8 } },
  optic:     { name: 'Optic graft', maker: 'Kestrel Arms', slot: 'implant', clear: 3, cost: 450, line: 'Sees further. Blinks less.', fx: { sight: 1.15, gun: { range: 1.06 } } },
  lacing:    { name: 'Bone lacing', maker: 'Halvorsen Defence', slot: 'implant', clear: 4, cost: 650, line: 'Composite through the long bones.', fx: { hp: 1.15 } },
  neural:    { name: 'Neural link', maker: 'Federation Arsenal', slot: 'implant', clear: 5, cost: 900, line: 'Rifle and hand, one system. Updates are mandatory.', fx: { gun: { dmg: 1, every: 0.92, acc: 1.08 } } },
};
export const ARMOURY = {
  implants: 2,
  // ranks: a recruit fights a little worse; from corporal (rank 2) each rank adds `step` accuracy and health; a lieutenant
  // (rank 5) also makes the Infantry near them fight harder
  rank: { recruit: 0.95, from: 2, step: 0.03, lead: { at: 5, cheer: 1.1, cheerR: 30 } },
  // a landing's strength (VG.land.per a member): each bought item adds gear x its clearance / 5 of a member's; each rank
  // above private, rank
  land: { gear: 0.1, rank: 0.04 },
};

// (step 5) THE MOLT'S WAY: they spread. Every world next to one the Molt hold takes infestation, a little a day for each
// such world (counting `most` at most), unless it is garrisoned: a capital, a barracks or defences on the ground, troops of
// its owner aboard a fleet in its orbit, or (ours) a Vanguard team on the ground. A garrisoned world burns it out; one with
// no Molt world next to it lets it fade. Full, it rises: an unclaimed world is the Molt's; on a world of ours the tide
// comes up out of the ground (a landing that waits for you, fought in the ground fight), on another enemy's it is resolved.
export const MOLT = { spread: 0.035, most: 2, cleanse: 0.15, fade: 0.05, rise: 8 };     // (tuned 1 December 2026: the test bot wins about as often as against the Foundry)
// (FOB Commander's guide: the world's situation, decided by the direction) A world of ours is pacified, or not: a world
// taken in a landing starts with part of its sites (its ground slots) held by what is left of the side it was taken from
// (`share` of its size, rounded up), a Molt rising put down leaves a nest. A world not pacified pays `pays` of its income,
// and its held sites take no buildings. Its garrison clears a site every `days` days at `base` pace; a barracks there adds
// one pace, a Vanguard team on the ground one more; in the base, a strongpoint in reach of a held site takes it (a Lookout
// Tower, a Patrol Office, a bunker, a turret or a Shield Generator), and its propaganda, slower.
export const PACIFY = { share: 0.5, pays: 0.7, days: 8, base: 0.5 };
// (step 5) THE TALON'S WAY: they raid. Every `every` days (one raid out at a time, `max`) the Talon split a raid off their
// strike fleet, its lightest hulls, and send it at the richest world it can reach (`reach` days; ours first, another
// enemy's seem further off) where the warships in orbit are weak (at most `weak` of the raid, which brings that much more). A world with no station is looted at once: credits (take:
// `base` and that many days of the world's income, as far as its owner has them) and people (its garrison down `hurt`,
// mending as ever); then the raiders make for home. A station of ours is a raid you fight (the fleet battle's station raid:
// the station, its guard and its squadron against them) or resolve; sized `over` the raid a station of its level holds
// about half the time (js/space/station.js raidBudget), `small` credits of ships against a world without one. Another
// enemy's station is resolved at once. Fast (SPEED.faction), and fragile when caught: their hulls are light.
export const RAID = { every: 6, max: 1, first: 8, reach: 7, over: 1.2, small: 450, weak: 0.4, take: { base: 120, days: 6 }, hurt: 4 };

// moving: a lane takes `days` (1 to 3) at speed 1; a fleet goes at its slowest ship's pace
export const SPEED = { cls: { corvette: 1.25, frigate: 1.1, transport: 0.95, destroyer: 1, cruiser: 0.85, carrier: 0.85 }, faction: { fed: 1, foundry: 0.85, molt: 1, talon: 1.3 } };
// (step 3) a post you have played keeps running while you are away, at half its pace (Ramzies; DIRECTION rule 5): when it is
// opened again it first runs that many of its own days, up to maxDays (a day on the map is a day at the post)
export const POSTS = { away: 0.5, maxDays: 15 };
export const PULLBACK = { hit: 0.15, lostBelow: 0.16 };     // each ship loses this much of its hull; one left under lostBelow is lost

export const LEVELS = {
  easy:   { name: 'EASY', income: 0.75, text: 'The enemy earns three quarters of what its worlds pay.' },
  normal: { name: 'NORMAL', income: 1, text: 'The enemy earns what its worlds pay, as you do.' },
  hard:   { name: 'HARD', income: 1.35, text: 'The enemy earns a third more than its worlds pay.' },
};

// how the war opens (column: what each side sends out to claim on a bigger map, MAPS columns of them)
export const START = {
  credits: { fed: 1200, foundry: 1200, molt: 1200, talon: 1200 },
  fed: { capital: { station: 2, slots: ['barracks', 'mine'] }, colony: { station: 0, slots: [] }, fleets: [['fed_destroyer', 'fed_frigate', 'fed_frigate', 'fed_corvette', 'fed_corvette', 'fed_transport']], column: ['fed_corvette', 'fed_transport'] },
  foundry: { capital: { station: 3, slots: ['mine', 'defences'] }, colony: { station: 1, slots: ['mine'] }, fleets: [['foundry_cruiser', 'foundry_frigate', 'foundry_frigate', 'foundry_corvette'], ['foundry_destroyer', 'foundry_corvette']], column: ['foundry_destroyer', 'foundry_corvette'] },
  molt: { capital: { station: 2, slots: ['mine', 'defences'] }, colony: { station: 1, slots: ['mine'] }, fleets: [['molt_cruiser', 'molt_frigate', 'molt_corvette', 'molt_corvette', 'molt_corvette', 'molt_corvette'], ['molt_destroyer', 'molt_corvette', 'molt_corvette']], column: ['molt_destroyer', 'molt_corvette'] },
  talon: { capital: { station: 2, slots: ['mine', 'defences'] }, colony: { station: 1, slots: ['mine'] }, fleets: [['talon_cruiser', 'talon_frigate', 'talon_frigate', 'talon_corvette', 'talon_corvette'], ['talon_destroyer', 'talon_corvette', 'talon_corvette']], column: ['talon_cruiser', 'talon_corvette'] },
};

// the Foundry: slow, heavy, methodical. It builds heavy hulls, gathers a strike fleet until it clearly outweighs what is
// at its target, then pushes a hop at a time. It never runs.
export const AI = {
  think: 0.5,                 // days between its decisions
  mix: ['destroyer', 'frigate', 'cruiser', 'corvette', 'destroyer', 'carrier', 'cruiser', 'frigate'],
  troopHulls: ['cruiser', 'carrier', 'destroyer'],     // what it builds first when its landing would fall short
  strike: 1.5,                // the strength it wants over what is at the target (ships, and the garrison's worth)
  garrisonWorth: 90,          // credits of ships a point of garrison is weighed as, for that
  landOver: 1.2,              // the landing's strength it wants over the garrison it must beat
  reserve: 250,               // credits it keeps back
  stationTo: 5,               // how far it raises its capital's station
  claimers: 1,                // fleets out claiming at once
  firstMove: 2,               // days before its first claim goes out
  // (step 5) each enemy builds its own way: what its yards turn out in turn, and the hulls it builds first for troops. They
  // fight each other too where their fleets meet (always resolved), but with less appetite than they have for you: a world
  // of another enemy's counts as rivalFar times further off when they choose where to strike
  by: {
    foundry: {},
    molt: { mix: ['corvette', 'corvette', 'frigate', 'destroyer', 'corvette', 'frigate', 'cruiser', 'corvette', 'carrier'], troopHulls: ['cruiser', 'carrier', 'destroyer'], stationTo: 4 },
    talon: { mix: ['corvette', 'frigate', 'destroyer', 'corvette', 'frigate', 'cruiser', 'carrier'], troopHulls: ['destroyer', 'cruiser', 'carrier'], stationTo: 4, raids: true },
  },
  rivalFar: 3,
  // against several enemies, each earns this much less for each other enemy in the war (two: 0.7 each; three: 0.49 each):
  // picking more is the harder war, not three wars at once
  many: 0.7,
};

// names for the worlds; the Foundry's capital is its own
export const NAMES = ['Kessa', 'Varo', 'Halden', 'Merrow', 'Tessaly', 'Corran', 'Ostra', 'Vel', 'Brann', 'Ilium Reach', 'Sabe', 'Nadir', 'Thule', 'Arvin', 'Caddo', 'Perdue', 'Lusk', 'Orrin', 'Calder', 'Mirren',
  // (step 5) more, for the medium and large maps
  'Dunmore', 'Hask', 'Liro', 'Pellam', 'Quint', 'Rhee', 'Sorrel', 'Tamsin', 'Ulver', 'Wend', 'Yarrow', 'Zell', 'Abernath', 'Brisk', 'Coll', 'Drask',
  'Emberly', 'Fenn', 'Gorse', 'Hollin', 'Isk', 'Jarrow', 'Kell', 'Marrick', 'Nolle', 'Osric', 'Penhale', 'Ruskin', 'Sallow', 'Tarn'];
// (step 5) the map sizes: worlds, the half-width and half-depth of the board, the gap kept between worlds, the longest lane;
// the Foundry's extra claiming columns; bonuses on the map
export const MAPS = {
  // (FEEDBACK.md, 1 December 2026: "the goal is all 3") a small war against one enemy is the classic twelve worlds; against two or three
  // it is spread like the larger maps on a board of its own, `per` more worlds for each enemy past the first
  small: { name: 'SMALL', n: 12, per: 4, hx: 64, hy: 44, gap: 14, lane: 28, bonuses: 4, text: 'Twelve worlds against one enemy, twenty against all three: an evening.' },
  medium: { name: 'MEDIUM', n: 24, hx: 74, hy: 50, gap: 15, lane: 30, columns: 1, bonuses: 5, text: 'About twenty-four worlds: a few evenings.' },
  large: { name: 'LARGE', n: 40, hx: 98, hy: 66, gap: 15, lane: 30, columns: 2, bonuses: 8, text: 'About forty worlds: a long campaign.' },
};
export const FOUNDRY_CAPITAL = 'Crucible';

// (FEEDBACK.md, 1 December 2026: "the realistic scale for the campagin map can be done away with for visual ease") the board's
// sizes, not to scale: a world's ball, and its orbit round it (a ring with room between: the world's station and its guard on
// its top, the fleets there on its sides, ours to the west and the enemy's to the east), in map units; two near worlds' orbits
// still clear each other (the map's gap eases to about 11)
export const radiusOf = (w) => 2.0 + 0.4 * w.size;
export const orbitOf = (w) => radiusOf(w) * 1.3 + 0.5;

// THE WAR MAP'S NUMBERS (docs/CAMPAIGN.md step 2, docs/vision/war-map.md). Every number the rules use is here, to be
// tuned in play. Ships are the fleet battle's own (js/space/config.js SHIPS): their prices are the campaign's prices.
// Time is counted in days; at 1x a day is TIME.daySec seconds (Ramzies, 30 November 2026: three).

export const WM_VERSION = 1;
export const SAVE_KEY = 'ofgc.warmap';

export const TIME = { daySec: 3, step: 0.05, speeds: [1, 2, 4] };

// the sides on the map: their colours and marker shapes are the hub's (docs/vision/README.md, calls 6 and 7)
export const SIDE = {
  fed: { name: 'The Federation', short: 'YOURS', colour: '#7fe9e0', shape: 'shield', faction: 'fed' },
  foundry: { name: 'The Foundry', short: 'THE FOUNDRY', colour: '#ff6a4d', shape: 'block', faction: 'foundry' },
};
export const NONE = { name: 'Unclaimed', colour: '#8b95a3' };
export const ACT = '#f5d547';
export const FOE = { fed: 'foundry', foundry: 'fed' };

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
  garrison: { base: 3, perSize: 1.5, capital: 14, foundry: 1.3 },     // ground strength with no buildings; the Foundry's worlds are fortresses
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
  foundry: { at: [0, 0, 25, 55, 90, 130], level: { easy: 1.25, normal: 1, hard: 0.75 } },     // the day the Foundry reaches each level
  keys: { small: 1, medium: 2, large: 3 },     // Foundry forges on a map of each size
};

// troops: a company is this strong; transports carry them for us, the Foundry's heavy hulls carry dropships
export const TROOPS = {
  company: 10,
  carry: { fed_transport: 1, foundry_destroyer: 0.5, foundry_cruiser: 1, foundry_carrier: 1 },
  refill: 0.5,               // companies a day, aboard a transport at a world of yours with a barracks
  support: { per: 400, max: 0.8 },     // the fleet overhead: a company's worth for each this many credits of warships, at most max x the troops
  odds: 3,                   // how sharply the ratio of strengths decides a landing (1 / (1 + (D/A)^odds))
  claim: 1,                  // days in orbit with troops aboard to take an unclaimed world
  aiLand: 0.5,               // days the Foundry waits in orbit before it lands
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

// moving: a lane takes `days` (1 to 3) at speed 1; a fleet goes at its slowest ship's pace
export const SPEED = { cls: { corvette: 1.25, frigate: 1.1, transport: 0.95, destroyer: 1, cruiser: 0.85, carrier: 0.85 }, faction: { fed: 1, foundry: 0.85 } };
// (step 3) a post you have played keeps running while you are away, at half its pace (Ramzies; DIRECTION rule 5): when it is
// opened again it first runs that many of its own days, up to maxDays (a day on the map is a day at the post)
export const POSTS = { away: 0.5, maxDays: 15 };
export const PULLBACK = { hit: 0.15, lostBelow: 0.16 };     // each ship loses this much of its hull; one left under lostBelow is lost

export const LEVELS = {
  easy:   { name: 'EASY', income: 0.75, text: 'The Foundry earns three quarters of what its worlds pay.' },
  normal: { name: 'NORMAL', income: 1, text: 'The Foundry earns what its worlds pay, as you do.' },
  hard:   { name: 'HARD', income: 1.35, text: 'The Foundry earns a third more than its worlds pay.' },
};

// how the war opens
export const START = {
  credits: { fed: 1200, foundry: 1200 },
  fed: { capital: { station: 2, slots: ['barracks', 'mine'] }, colony: { station: 0, slots: [] }, fleets: [['fed_destroyer', 'fed_frigate', 'fed_frigate', 'fed_corvette', 'fed_corvette', 'fed_transport']] },
  foundry: { capital: { station: 3, slots: ['mine', 'defences'] }, colony: { station: 1, slots: ['mine'] }, fleets: [['foundry_cruiser', 'foundry_frigate', 'foundry_frigate', 'foundry_corvette'], ['foundry_destroyer', 'foundry_corvette']] },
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
};

// names for the worlds; the Foundry's capital is its own
export const NAMES = ['Kessa', 'Varo', 'Halden', 'Merrow', 'Tessaly', 'Corran', 'Ostra', 'Vel', 'Brann', 'Ilium Reach', 'Sabe', 'Nadir', 'Thule', 'Arvin', 'Caddo', 'Perdue', 'Lusk', 'Orrin', 'Calder', 'Mirren',
  // (step 5) more, for the medium and large maps
  'Dunmore', 'Hask', 'Liro', 'Pellam', 'Quint', 'Rhee', 'Sorrel', 'Tamsin', 'Ulver', 'Wend', 'Yarrow', 'Zell', 'Abernath', 'Brisk', 'Coll', 'Drask',
  'Emberly', 'Fenn', 'Gorse', 'Hollin', 'Isk', 'Jarrow', 'Kell', 'Marrick', 'Nolle', 'Osric', 'Penhale', 'Ruskin', 'Sallow', 'Tarn'];
// (step 5) the map sizes: worlds, the half-width and half-depth of the board, the gap kept between worlds, the longest lane;
// the Foundry's extra claiming columns; bonuses on the map
export const MAPS = {
  small: { name: 'SMALL', n: 12, text: 'Twelve worlds: an evening.' },
  medium: { name: 'MEDIUM', n: 24, hx: 74, hy: 50, gap: 15, lane: 30, columns: 1, bonuses: 5, text: 'About twenty-four worlds: a few evenings.' },
  large: { name: 'LARGE', n: 40, hx: 98, hy: 66, gap: 15, lane: 30, columns: 2, bonuses: 8, text: 'About forty worlds: a long campaign.' },
};
export const FOUNDRY_CAPITAL = 'Crucible';

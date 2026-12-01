// Every tuning number for Super Orbital Simulator lives here. Change them here, never in game logic.
// THE HEAD OFFICE STANDARD PATTERN. One station unit is 9 m (C.scale.m) and a person is 1.8 m (C.scale.person). Rooms are furnished
// in metres from real things at real sizes (rooms.js): a bed is 2 m, a door 1.2 m by 2.1 m, a wall 2.5 m, a worktop 0.9 m.
// Decks are about 9 m apart: the space between is tanks, ducts and services. (the station's guide, section 9 item 3: zero g is
// the rule, only what spins has gravity) The decks are laid out level, toward the keel (−Y), where the planet is; rooms that
// need gravity (spin: quarters, the mess, the lounges, the gym, the bar, the medbay) go only in a part that turns (C.joins.turn)
// or rides one's rim; elsewhere people float, and sleep in bunks.
// Only LOOSE parts (arrays, dishes, guns, racks: nothing to stand on) may be turned any way round.
// Distances are in station units. Money is in credits (CR); rates are per minute of game time.
//
// PARTS snap together at PORTS. A port is [x, y, z, dx, dy, dz, kind] in the part's own frame: where it is and which way it faces.
// Port 0 is the part's BASE, the port it attaches with. Spine parts ('S' base) stack along their own axis (local Y); arm parts
// ('L' base) stick out along their local +X. Most parts go on most free ports; `joins`, below, lists the few that do not.
// Parts sit in GROUPS (like a corvette builder's categories) and unlock by TIER on the upgrade path.
// Many parts have SLOTS inside: rooms you build out in the cutaway. A part's job comes from its rooms, not from the part.
// THE STANDARD SILL. Every side port opens onto a deck exactly 0.4 below the port's centre (3.6 m), on both sides of the join, so
// floors meet level wherever two parts are joined and an airlock is all that stands between them. A port in a roof or a floor
// is reached by a lift tube instead. WALK (below, C.ways) says how people move through each part.
const ring4 = (r, y = 0, a0 = 0) => [0, 1, 2, 3].map((i) => { const a = a0 + i * Math.PI / 2; return [Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), 'L']; });
const ring6 = (r, y = 0) => [0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 3; return [Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), 'L']; });
const spine = (h) => [[0, -h / 2, 0, 0, -1, 0, 'S'], [0, h / 2, 0, 0, 1, 0, 'S']];
const arm = (len) => [[0, 0, 0, -1, 0, 0, 'L'], [len, 0, 0, 1, 0, 0, 'L']];
const fill = (n, room) => Array(n).fill(room);
const deg = (xs) => xs.map((x) => x * Math.PI / 180);

export const C = {
  version: '0.11.7',

  groups: [
    { id: 'structure', name: 'STRUCTURE' }, { id: 'platform', name: 'FIRE SUPPORT' }, { id: 'habitation', name: 'HABITATION' }, { id: 'docking', name: 'DOCKING' },
    { id: 'industry', name: 'INDUSTRY' }, { id: 'power', name: 'POWER' }, { id: 'defence', name: 'DEFENCE' }, { id: 'comms', name: 'COMMS' },
  ],

  parts: {
    command:  { name: 'Station Command', group: 'structure', cost: 0, up: 0, pw: -6, build: 0, fixed: true, homes: { hauler: 3 }, center: [0, 0, 0], r: 2,
      about: 'The heart of the station. Everything connects back to it.', rooms: ['ops', 'quarters', 'workshop'],
      ports: [[0, -1.7, 0, 0, -1, 0, 'S'], [0, 1.7, 0, 0, 1, 0, 'S'], ...ring4(1.2, -0.58)] },
    // ---- structure
    core:     { name: 'Core Segment', group: 'structure', tier: 0, cost: 60, up: 1, pw: 1, build: 3, center: [0, 0, 0], r: 1.6, rooms: fill(2, 'empty'),
      about: 'A section of spine with four side ports and two decks inside.', ports: [...spine(3), ...ring4(1.2, -0.33)] },
    longcore: { name: 'Long Spine', group: 'structure', tier: 1, cost: 110, up: 2, pw: 1, build: 5, center: [0, 0, 0], r: 3.2, rooms: fill(4, 'empty'),
      about: 'A tall spine with eight side ports and four decks.', ports: [...spine(6), ...ring4(1.2, -1.83), ...ring4(1.2, 1.17, Math.PI / 4)] },
    junction: { name: 'Hub Junction', group: 'structure', tier: 0, cost: 70, up: 1, pw: 1, build: 3, center: [0, 0, 0], r: 1.8, rooms: fill(1, 'empty'),
      about: 'A short, wide spine piece with six side ports, for stars of arms.', ports: [...spine(1.6), ...ring6(1.6)] },
    truss:    { name: 'Truss', group: 'structure', tier: 0, cost: 25, up: 0, pw: 0, build: 2, center: [2.5, 0, 0], r: 2.6,
      about: 'A lattice beam with a crawlway. Cheap reach for arrays and modules.', ports: [...arm(5), [2.5, 0, 0.5, 0, 0, 1, 'L'], [2.5, 0, -0.5, 0, 0, -1, 'L']] },
    node:     { name: 'Node', group: 'structure', tier: 0, cost: 50, up: 1, pw: 0, build: 3, center: [0.9, 0, 0], r: 1,
      about: 'A docking adapter with five more ports, for branching arms.',
      ports: [[0, 0, 0, -1, 0, 0, 'L'], [1.8, 0, 0, 1, 0, 0, 'L'], [0.9, 0.9, 0, 0, 1, 0, 'L'], [0.9, -0.9, 0, 0, -1, 0, 'L'], [0.9, 0, 0.9, 0, 0, 1, 'L'], [0.9, 0, -0.9, 0, 0, -1, 'L']] },
    tube:     { name: 'Connector Tube', group: 'structure', tier: 0, cost: 20, up: 0, pw: 0, build: 2, center: [2, 0, 0], r: 2,
      about: 'A slim pressurised walkway between two parts.', ports: arm(4) },
    // ---- the fire support platform: the decks that face the planet. Each belongs to one SYSTEM of the Orbital Fury armory.
    // keel: its guns point down at the planet, so it cannot go on a port that faces up.
    gunmount: { name: 'Ship Gun', group: 'platform', tier: 0, cost: 220, up: 3, pw: 3, build: 6, sys: 'gun', keel: true, center: [1.7, 0, 0], r: 2.4, rooms: ['guncrew', 'magazine'],
      about: 'The ship gun on its mount, with its crew room and ammo bay. Answers calls for gun fire.', ports: [[0, 0, 0, -1, 0, 0, 'L'], [1.7, 0.8, 0.35, 0, 1, 0, 'L']] },
    battery:  { name: 'Orbital Battery', group: 'platform', tier: 0, cost: 280, up: 4, pw: 4, build: 8, sys: 'orbital', keel: true, center: [2.3, 0, 0], r: 3, rooms: ['guncrew', 'magazine', 'magazine'],
      about: 'One orbital cannon and its magazines. Each battery is one strike slot, up to five.', ports: [[0, 0, 0, -1, 0, 0, 'L'], [1.5, 0.8, 0.35, 0, 1, 0, 'L'], [1.725, 0, 1, 0, 0, 1, 'L'], [1.725, 0, -1, 0, 0, -1, 'L']] },
    dronebay: { name: 'Drone Bay', group: 'platform', tier: 1, cost: 200, up: 2, pw: 2, build: 5, sys: 'uav', keel: true, center: [1.5, 0, 0], r: 2, rooms: ['dronerack', 'ops'],
      about: 'Launches the UAV that scans the ground for the gunner.', ports: [[0, 0, 0, -1, 0, 0, 'L'], [1.5, 0.8, 0.35, 0, 1, 0, 'L']] },
    relay:    { name: 'Target Relay', group: 'platform', tier: 1, cost: 150, up: 2, pw: 2, build: 4, sys: 'uav', keel: true, center: [1, -0.6, 0], r: 1.8,
      about: 'A dish aimed at the ground. Widens the strike zone: the UAV system counts as better equipped.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    barracks: { name: 'Infantry Barracks', group: 'platform', tier: 1, cost: 320, up: 4, pw: 2, build: 7, sys: 'infantry', center: [2.6, 0, 0], r: 2.8, rooms: ['barrack', 'barrack', 'armoury'],
      about: 'Bunks and an armoury for the Infantry troopers who drop to the surface.', ports: [...arm(5.2), [1.85, 0, 1.1, 0, 0, 1, 'L'], [1.85, 0, -1.1, 0, 0, -1, 'L']] },
    strikerhangar: { name: 'Striker Hangar', group: 'platform', tier: 2, cost: 440, up: 6, pw: 3, build: 9, sys: 'striker', bay: true, center: [3.5, 0, 0], r: 4.2, rooms: ['strikerpad', 'strikerpad', 'ordnance'],
      about: 'Two rearming pads for Strikers, and the ordnance store that feeds them.', ports: [[0, -0.98, 0, -1, 0, 0, 'L'], [3.5, 1.5, 1.73, 0, 1, 0, 'L'], [2.65, -0.98, 2.4, 0, 0, 1, 'L'], [2.65, -0.98, -2.4, 0, 0, -1, 'L']] },
    dshipbay: { name: 'Dropship Bay', group: 'platform', tier: 2, cost: 400, up: 5, pw: 3, build: 9, sys: 'infantry', bay: true, center: [4, 0, 0], r: 4.6, rooms: ['dshippad', 'armoury', 'barrack'],
      about: 'A launch bay for the Dropships that carry Infantry down and bring them home.', ports: [[0, -1.18, 0, -1, 0, 0, 'L'], [4, 1.7, 1.88, 0, 1, 0, 'L'], [2.85, -1.18, 2.7, 0, 0, 1, 'L'], [2.85, -1.18, -2.7, 0, 0, -1, 'L']] },
    fabshop:  { name: 'Fabrication Shop', group: 'platform', tier: 2, cost: 300, up: 4, pw: 4, build: 7, sys: 'fab', center: [2.2, 0, 0], r: 2.6, rooms: ['fab', 'cargostore'],
      about: 'Packs the crates of wire, bastions and turrets that drop to the troops.', ports: [...arm(4.4), [2.2, 0.9, 0.45, 0, 1, 0, 'L']] },
    lance:    { name: 'Brand Lance', group: 'platform', tier: 3, cost: 1500, up: 12, pw: 12, build: 16, sys: 'classified', keel: true, center: [3, -1.5, 0], r: 5, rooms: ['guncrew', 'magazine', 'magazine'],
      about: 'CLASSIFIED. One great weapon, by permission of the Head Office.', ports: [[0, 0, 0, -1, 0, 0, 'L'], [2, 0.9, 0.53, 0, 1, 0, 'L']] },
    // ---- habitation
    hab:      { name: 'Hab Module', group: 'habitation', tier: 0, cost: 90, up: 2, pw: 1, build: 4, center: [2.4, 0, 0], r: 2.6, rooms: fill(3, 'quarters'),
      about: 'A pressurised module with three rooms, quarters to start.', ports: [...arm(4.8), [1.8, 0, 1, 0, 0, 1, 'L'], [1.8, 0, -1, 0, 0, -1, 'L']] },
    ring:     { name: 'Habitat Ring', group: 'habitation', tier: 1, cost: 420, up: 8, pw: 4, build: 10, center: [0, 0, 0], r: 8, rooms: fill(12, 'quarters'),
      about: 'A torus on four spokes with twelve rooms round it. Its rim takes more parts.', ports: [...spine(1.4), ...ring4(7.95)] },
    drum:     { name: 'Habitat Drum', group: 'habitation', tier: 1, cost: 340, up: 6, pw: 3, build: 8, center: [0, 0, 0], r: 4.8, rooms: fill(8, 'quarters'),
      about: 'A deep drum round the spine: two decks of four rooms.', ports: [...spine(2.6), ...ring4(4.7, -0.33)] },
    disc:     { name: 'Promenade Disc', group: 'habitation', tier: 1, cost: 300, up: 6, pw: 3, build: 8, center: [0, 0, 0], r: 5.6,
      rooms: ['market', 'mess', 'market', 'bar', 'market', 'mess', 'market', 'bar'],
      about: 'Shops, mess halls and a lounge round the spine: eight rooms.', ports: [...spine(1.6), ...ring6(5.6)] },
    tower:    { name: 'Hab Tower', group: 'habitation', tier: 1, cost: 300, up: 5, pw: 3, build: 8, center: [0, 0, 0], r: 3.6, rooms: fill(6, 'quarters'),
      about: 'A hexagonal tower of six decks, with a port on every face.', ports: [...spine(7), ...ring6(1.56, -0.18)] },
    dome:     { name: 'Arboretum Dome', group: 'habitation', tier: 0, cost: 120, up: 2, pw: 1, build: 5, center: [0, 0.8, 0], r: 2.3, rooms: ['hydro'],
      about: 'Trees under glass. Caps a spine or an arm.', ports: [[0, -0.2, 0, 0, -1, 0, 'S']] },
    blister:  { name: 'Observation Blister', group: 'habitation', tier: 0, cost: 80, up: 1, pw: 1, build: 3, center: [1.4, 0, 0], r: 1.5, rooms: ['lounge'],
      about: 'A glass bubble on an arm, with a room to watch the war go by.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    // ---- docking
    dockport: { name: 'Docking Port', group: 'docking', tier: 0, cost: 100, up: 3, pw: 2, build: 4, berth: [2.7, 0, 0, 1, 0, 0], ships: ['freighter', 'shuttle'], crates: 6, center: [1.1, 0, 0], r: 1.6,
      about: 'A berth for one ship: freighters (6 crates) and colonist shuttles.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    pylon:    { name: 'Docking Pylon', group: 'docking', tier: 1, cost: 150, up: 4, pw: 2, build: 6, berth: [5, 4.9, 0, 0, 1, 0], ships: ['freighter', 'shuttle'], crates: 8, center: [2.5, 0, 0], r: 4,
      about: 'A tall arm with a berth at its tip for heavy freighters (8 crates).', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    bigring:  { name: 'Docking Ring', group: 'docking', tier: 1, cost: 380, up: 6, pw: 3, build: 10, center: [0, 0, 0], r: 12.5, rooms: ['quarters', 'cargostore', 'quarters', 'cargostore', 'quarters', 'cargostore', 'quarters', 'cargostore', 'quarters', 'cargostore', 'quarters', 'cargostore'],
      about: 'A wide outer ring on six spokes: quarters and cargo stores, and six rim ports for docks.', ports: [...spine(1.2), ...ring6(13.0)] },
    hangar:   { name: 'Hangar', group: 'docking', tier: 2, cost: 360, up: 6, pw: 3, build: 9, bay: true, center: [4, 0, 0], r: 4.6, rooms: ['shuttlebay', 'workshop', 'cargostore'],
      berth: [8.2, 0, 0, 1, 0, 0], ships: ['shuttle'], berthRoom: 'shuttlebay',
      about: 'A big bay with a door at the end. Build a Shuttle Bay inside and shuttles land in it.', ports: [[0, -1.18, 0, -1, 0, 0, 'L'], [4, 1.7, 1.88, 0, 1, 0, 'L'], [2.85, -1.18, 2.7, 0, 0, 1, 'L'], [2.85, -1.18, -2.7, 0, 0, -1, 'L']] },
    drydock:  { name: 'Drydock', group: 'docking', tier: 2, cost: 420, up: 6, pw: 4, build: 10, bay: true, center: [1, 0, 0], r: 8, rooms: ['workshop', 'workshop'],
      berth: [6, 0, 0, 1, 0, 0], ships: ['warship'], berthRoom: 'workshop',
      about: 'An open frame where damaged warships come in for repairs, by engineers on EVA. Needs a Workshop inside.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    // ---- industry
    cargo:    { name: 'Cargo Module', group: 'industry', tier: 0, cost: 90, up: 2, pw: 1, build: 4, center: [2.4, 0, 0], r: 2.6, rooms: fill(3, 'cargostore'),
      about: 'A module of cargo stores: haulers bring crates here.', ports: [...arm(4.8), [1.8, 0, 1, 0, 0, 1, 'L'], [1.8, 0, -1, 0, 0, -1, 'L']] },
    rack:     { loose: true, name: 'Cargo Rack', group: 'industry', tier: 0, cost: 60, up: 1, pw: 0, build: 3, cargo: true, homes: { hauler: 1 }, center: [2, 0, 0], r: 2.2,
      about: 'An open frame of containers. Takes crates, and houses one hauler.', ports: [...arm(4), [2, 1.1, 0, 0, 1, 0, 'L'], [2, -1.1, 0, 0, -1, 0, 'L']] },
    tanks:    { loose: true, name: 'Fuel Tanks', group: 'industry', tier: 1, cost: 140, up: 2, pw: 0, build: 5, fuel: 5, center: [2, 0, 0], r: 2.2,
      about: 'Three tanks of fuel. Every ship that docks buys some: +5 CR a ship (up to 3).', ports: arm(4.2) },
    refinery: { name: 'Refinery', group: 'industry', tier: 2, cost: 300, up: 5, pw: 4, build: 8, refine: 4, center: [2, 0, 0], r: 2.6, rooms: ['workshop', 'cargostore'],
      about: 'Processes cargo: +4 CR on every crate delivered (up to 2 refineries).', ports: [...arm(4), [2, 1.2, 0.35, 0, 1, 0, 'L']] },
    // ---- power
    reactor:  { name: 'Reactor Core', group: 'power', tier: 0, cost: 160, up: 6, pw: -16, build: 6, center: [0, 0, 0], r: 2.4, rooms: ['workshop'],
      about: 'Supplies 16 power. Goes in the spine.', ports: [[0, -1.75, 0, 0, -1, 0, 'S'], [0, 1.75, 0, 0, 1, 0, 'S'], ...ring4(2.2)] },
    solar:    { loose: true, name: 'Solar Array', group: 'power', tier: 0, cost: 70, up: 1, pw: -6, build: 3, center: [0.6, 0, 0], r: 6,
      about: 'Two wings of cells: supplies 6 power. R turns the wings.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    radiator: { loose: true, name: 'Radiator', group: 'power', tier: 1, cost: 90, up: 1, pw: -4, build: 3, center: [1.6, 0, 0], r: 4,
      about: 'Heat fins that let the reactors run harder: +4 power.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    // ---- defence
    turret:   { loose: true, name: 'Flak Turret', group: 'defence', tier: 1, cost: 200, up: 3, pw: 2, build: 5, defence: 4, center: [0.6, 0, 0], r: 1.4,
      about: 'Twin guns on a turning mount. Defence +4.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    shield:   { loose: true, name: 'Shield Emitter', group: 'defence', tier: 2, cost: 260, up: 4, pw: 4, build: 6, defence: 6, center: [1.2, 0, 0], r: 1.8,
      about: 'Projects a shield over the station. Defence +6.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    // ---- comms
    spire:    { name: 'Comms Spire', group: 'comms', tier: 0, cost: 50, up: 1, pw: 1, build: 3, traffic: 0.2, center: [0, 0, 0], r: 2.5,
      about: 'Caps the spine. Ships come 20% more often (up to 2).', ports: [[0, -2, 0, 0, -1, 0, 'S']] },
    dish:     { loose: true, name: 'Dish Antenna', group: 'comms', tier: 1, cost: 110, up: 2, pw: 1, build: 4, traffic: 0.15, center: [1, 0, 0], r: 2,
      about: 'A long-range dish. Ships come 15% more often (up to 2).', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
    billboard:{ loose: true, name: 'Propaganda Screen', group: 'comms', tier: 1, cost: 90, up: 1, pw: 1, build: 3, leisure: 3, center: [0.8, 0, 0], r: 2.4,
      about: 'A giant screen of Head Office slogans, for passing ships and residents. Morale +3.', ports: [[0, 0, 0, -1, 0, 0, 'L']] },
  },

  // WAYS: how people move through each part (parts.js calls this table WALK).
  //   shaft: a lift up the middle, one stop on every deck, and a gallery round each deck at radius g, just inside the hull.
  //   hall:  a hallway along the part at floor height y, to one side at z. fx: how far in from an end port its entry lies.
  //   ring:  a hallway round the part at radius R; spokes are the angles of the hallways in to the lift at the hub.
  // hw: half the hallway's width, where it is not the standard 0.19 (1.7 m either side of the centre line). h0: where the hull is
  // full width, if the hallway would otherwise start in the narrow collar before it.
  ways: {
    command: { k: 'shaft', g: 1.06 }, core: { k: 'shaft', g: 1.06 }, longcore: { k: 'shaft', g: 1.06 }, junction: { k: 'shaft', g: 1.42 }, tower: { k: 'shaft', g: 1.4 }, dome: { k: 'shaft' },
    reactor: { k: 'ring', R: 0.86, y: -0.4, spokes: deg([225]), hub: 0.56, hw: 0.12 },
    hab: { k: 'hall', y: -0.4, z: 0.6, fx: 0.65 }, cargo: { k: 'hall', y: -0.4, z: 0.6, fx: 0.65 },
    ring: { k: 'ring', R: 6.45, y: -0.4, spokes: deg([0, 90, 180, 270]) }, bigring: { k: 'ring', R: 11.72, y: -0.4, spokes: deg([30, 90, 150, 210, 270, 330]), hw: 0.15 },
    drum: { k: 'ring', R: 3.38, spokes: deg([0, 90, 180, 270]) }, disc: { k: 'ring', R: 4.55, y: -0.4, spokes: deg([0, 45, 90, 135, 180, 225, 270, 315]) },
    blister: { k: 'hall', y: -0.4, z: 0 }, dockport: { k: 'hall', y: -0.4, z: 0 }, tube: { k: 'hall', y: -0.4, z: 0 }, truss: { k: 'hall', y: -0.4, z: 0 }, node: { k: 'hall', y: -0.4, z: 0, tz: -0.3 },
    hangar: { k: 'hall', y: -1.58, z: 2.15, fx: 0.22 }, dshipbay: { k: 'hall', y: -1.58, z: 2.15, fx: 0.22 }, strikerhangar: { k: 'hall', y: -1.38, z: 2.0, fx: 0.22 },
    drydock: { k: 'hall', y: -0.4, z: 0.75, fx: 0.12, hw: 0.15 }, refinery: { k: 'hall', y: -0.4, z: 0.62, fx: 0.4 },
    gunmount: { k: 'hall', y: -0.4, z: 0.62, fx: 0.34, h0: 0.24 }, battery: { k: 'hall', y: -0.4, z: 0.62, fx: 0.34, h0: 0.24 }, dronebay: { k: 'hall', y: -0.4, z: 0.62, fx: 0.34, h0: 0.24 },
    barracks: { k: 'hall', y: -0.4, z: 0.72, fx: 0.28 }, fabshop: { k: 'hall', y: -0.4, z: 0.72, fx: 0.27 }, lance: { k: 'hall', y: -0.4, z: 0.8, fx: 0.36, h0: 0.24 },
  },

  // Rooms: what a slot inside a part does. bay: only in a Hangar or Drydock. tier: when it unlocks.
  rooms: {
    empty:      { name: 'Empty', short: '', cost: 0, up: 0, col: '#1d2a22' },
    quarters:   { name: 'Quarters', short: 'QTRS', tier: 0, spin: true, cost: 20, up: 1, beds: 2, col: '#8a6a44', about: 'Beds for 2, in gravity: only in a part that turns.' },
    bunks:      { name: 'Bunk Room', short: 'BUNK', tier: 0, cost: 30, up: 1, beds: 4, leisure: -1, col: '#7a5a3a', about: 'Beds for 4, cramped. Morale −1.' },
    mess:       { name: 'Mess Hall', short: 'MESS', tier: 0, spin: true, cost: 30, up: 1, leisure: 2, col: '#9a7a3a', about: 'Hot meals. Morale +2.' },
    lounge:     { name: 'Observation Lounge', short: 'VIEW', tier: 0, spin: true, cost: 40, up: 1, leisure: 2, col: '#4a7a8a', about: 'A view of the war. Morale +2.' },
    gym:        { name: 'Recreation Deck', short: 'REC', tier: 0, spin: true, cost: 40, up: 1, leisure: 2, col: '#5a8a6a', about: 'Weights, games and somewhere to sit. Morale +2.' },
    hydro:      { name: 'Hydroponics', short: 'HYDRO', tier: 0, cost: 40, up: 0, leisure: 1, food: 1, col: '#3a8a4a', about: 'Grows food: upkeep −1, morale +1.' },
    workshop:   { name: 'Workshop', short: 'SHOP', tier: 0, cost: 40, up: 1, homes: { engineer: 2 }, col: '#a08a2a', about: 'Places for 2 engineers.' },
    cargostore: { name: 'Cargo Store', short: 'CRGO', tier: 0, cost: 30, up: 1, cargo: true, homes: { hauler: 1 }, col: '#a06a2a', about: 'Haulers bring crates here. Places for 1 hauler.' },
    ops:        { name: 'Ops Center', short: 'OPS', tier: 0, cost: 60, up: 1, traffic: 0.1, col: '#2a6a9a', about: 'Traffic control consoles: ships 10% more often (up to 3).' },
    market:     { name: 'Market', short: 'MKT', tier: 1, cost: 60, up: 1, income: 6, leisure: 1, col: '#9a5a7a', about: '+6 CR a minute while anyone lives aboard. Morale +1.' },
    bar:        { name: 'Victory Lounge', short: 'BAR', tier: 1, spin: true, cost: 60, up: 1, income: 4, leisure: 3, col: '#8a4a9a', about: '+4 CR a minute. Morale +3.' },
    medbay:     { name: 'Medbay', short: 'MED', tier: 1, spin: true, cost: 60, up: 1, homes: { medic: 2 }, leisure: 1, col: '#3a9a8a', about: 'Places for 2 medics. Morale +1.' },
    customs:    { name: 'Customs Scanner', short: 'SCAN', tier: 0, cost: 50, up: 1, col: '#7a5a3a', about: 'Scans the cargo of every freighter docking within reach and stops 6 smuggled loads in 10. No staff needed.' },
    secoffice:  { name: 'Security Office', short: 'SEC', tier: 1, cost: 60, up: 1, homes: { officer: 2 }, col: '#9a3a3a', about: 'Places for 2 security officers, who inspect ships nearby.' },
    shuttlebay: { name: 'Shuttle Bay', short: 'BAY', tier: 2, cost: 80, up: 2, bay: true, col: '#5a6a8a', about: 'Shuttles land inside the hangar.' },
    brass:      { name: 'Brass Suite', short: 'BRASS', tier: 1, cost: 90, up: 2, homes: { aide: 1 }, col: '#b89a3a', about: 'A suite for visiting top brass, kept spotless. Places for 1 aide.' },
    lab:        { name: 'Laboratory', short: 'LAB', tier: 1, cost: 80, up: 1, homes: { scientist: 2 }, col: '#3a6a9a', about: 'Places for 2 scientists, whose research adds to capability.' },
    guncrew:    { name: 'Gun Crew Room', short: 'GUN', tier: 0, cost: 50, up: 1, homes: { gunner: 2 }, col: '#6a4a3a', about: 'Fire control consoles. Places for 2 gunners.' },
    magazine:   { name: 'Magazine', short: 'MAG', tier: 0, cost: 40, up: 1, mag: 6, col: '#5a4a2a', about: 'Shells in racks behind blast doors. Holds a reserve of 6 shells. Nobody likes to sleep next to one.' },
    barrack:    { name: 'Barrack Room', short: 'Infantry', tier: 1, cost: 40, up: 1, homes: { gunner: 3 }, col: '#4a5a3a', about: 'Bunks and lockers for 3 Infantry troopers.' },
    armoury:    { name: 'Armoury', short: 'ARMS', tier: 1, cost: 50, up: 1, col: '#5a5a4a', about: 'Rifles in racks, for the Infantry.' },
    dronerack:  { name: 'Drone Rack', short: 'UAV', tier: 1, cost: 60, up: 1, homes: { gunner: 1 }, col: '#3a5a6a', about: 'UAVs on their launch rails. A place for 1 operator.' },
    strikerpad:   { name: 'Striker Pad', short: 'STRIKER', tier: 2, cost: 120, up: 2, bay: true, homes: { gunner: 2 }, col: '#4a5a6a', about: 'One Striker and its deck crew: a pilot and a loader.' },
    ordnance:   { name: 'Ordnance Store', short: 'ORD', tier: 2, cost: 60, up: 1, mag: 6, col: '#6a5a2a', about: 'Bombs on trolleys for the Strikers. Holds a reserve of 6 shells.' },
    dshippad: { name: 'Dropship Pad', short: 'PELI', tier: 2, cost: 100, up: 2, bay: true, homes: { gunner: 2 }, col: '#4a6a5a', about: 'One Dropship on its pad, with its two pilots.' },
    fab:        { name: 'Assembler', short: 'FAB', tier: 2, cost: 90, up: 2, homes: { gunner: 1 }, col: '#6a6a3a', about: 'Prints and packs drop crates. A place for 1 packer.' },
    fighterbay: { name: 'Fighter Bay', short: 'FTR', tier: 2, cost: 120, up: 3, bay: true, defence: 5, col: '#6a4a4a', about: 'A flight of patrol fighters. Defence +5.' },
  },
  roomOrder: ['quarters', 'bunks', 'mess', 'lounge', 'gym', 'hydro', 'workshop', 'cargostore', 'ops', 'market', 'bar', 'medbay', 'customs', 'secoffice', 'brass', 'lab', 'guncrew', 'magazine', 'barrack', 'armoury', 'dronerack', 'strikerpad', 'ordnance', 'dshippad', 'fab', 'shuttlebay', 'fighterbay', 'empty'],

  // The divisions you fund and give standing orders to, from the Commander's comms panel.
  div: {
    supply:      { name: 'Logistics Office', short: 'SUPPLY', staff: 'hauler', uses: 'rations', per: 2, allot: 10, col: '#4db8ff',
      orders: { shift: [['normal', 'Normal shifts'], ['double', 'Double shifts: haulers 40% faster, morale −5']],
        rations: [['normal', 'Standard rations'], ['double', 'Double rations: morale +6, rations go twice as fast'], ['short', 'Short rations: half the rations, morale −8']] } },
    maintenance: { name: 'Maintenance Department', short: 'MAINT', staff: 'engineer', uses: 'parts', per: 3, allot: 6, col: '#ffc340',
      orders: { plan: [['reactive', 'Fix what breaks'], ['preventive', 'Preventive: half the faults, upkeep +20%']] } },
    security:    { name: 'Station Security', short: 'SECURITY', staff: 'officer', uses: 'ammo', per: 3, allot: 6, col: '#ff5a4a',
      orders: { checks: [['spot', 'Spot checks: catch half the smugglers'], ['every', 'Inspect every ship: catch them all, unloading waits 4 s']] } },
    medical:     { name: 'Medical Corps', short: 'MEDICAL', staff: 'medic', uses: 'parts', per: 3, allot: 6, col: '#9dffb8',
      orders: { care: [['free', 'Free care: morale +4, costs 10 CR/min'], ['fees', 'Fees: +2 CR/min per medic, morale −2']] } },
    command:     { name: 'Command Staff', short: 'COMMAND', staff: 'aide', uses: 'rations', per: 4, allot: 4, col: '#f5d547', orders: {} },
    science:     { name: 'Science Directorate', short: 'SCIENCE', staff: 'scientist', uses: 'parts', per: 3, allot: 6, col: '#b48cff', orders: {} },
    gunnery:     { name: 'Fire Support Command', short: 'GUNNERY', staff: 'gunner', uses: 'ammo', per: 2, allot: 6, col: '#ff9a3a', orders: {} },
    traffic:     { name: 'Traffic Control', short: 'TRAFFIC', col: '#e6e6e6',
      orders: { mix: [['all', 'All traffic'], ['freight', 'Freighters only'], ['colonists', 'Liberty shuttles only']], rate: [['low', 'Light'], ['normal', 'Normal'], ['high', 'Heavy']] } },
  },
  divOrder: ['supply', 'maintenance', 'security', 'medical', 'command', 'science', 'gunnery', 'traffic'],
  // (the station's guide, section 9 item 5: four departments, folded from the seven divisions; decided by the direction, the
  // hub, 1 December 2026) the Yard (engineers: building, repairs, research), the Docks (dockhands: cargo, traffic), the Guns
  // (gunners, pilots, security), the Crew (medics, the mess, quarters, the office). Each is its divisions on the Commander's
  // channel; its mood is theirs; its wants are a lens on the hull.
  depts: {
    yard: { name: 'THE YARD', short: 'YARD', divs: ['maintenance', 'science'], col: '#ffc340' },
    docks: { name: 'THE DOCKS', short: 'DOCKS', divs: ['supply', 'traffic'], col: '#4db8ff' },
    guns: { name: 'THE GUNS', short: 'GUNS', divs: ['gunnery', 'security'], col: '#ff6a4d' },
    crew: { name: 'THE CREW', short: 'CREW', divs: ['medical', 'command'], col: '#9dffb8' },
  },
  deptOrder: ['yard', 'docks', 'guns', 'crew'],     // (the station's guide, section 9 item 1: the Publicity Office and its Studio are gone)
  // (the station's guide, section 9 item 2: decided by the direction, the hub, 1 December 2026) EVERY STATION IS BUILT FOR A
  // JOB, chosen when it is placed (alone, on its setup; in the war, when it is raised on the map) and changed only by a long,
  // costly refit. Any type builds any part; the parts that are another type's own cost `typeOff` times as much. A Harbour's
  // crates pay `trade` times as much. `refit`: credits a level of the station, and station days.
  types: {
    shipyard: { name: 'Shipyard', own: ['drydock', 'fabshop', 'dshipbay', 'cargo', 'rack', 'tanks', 'refinery', 'longcore'],
      text: 'The slip: the only place fleet ships (destroyers and up) are built. Its drydock, fabrication shops and industry come cheaper.' },
    fortress: { name: 'Fortress', own: ['gunmount', 'battery', 'lance', 'dronebay', 'relay', 'barracks', 'strikerhangar', 'turret', 'shield', 'reactor'],
      text: 'Guns, shields, point defence and hangars come cheaper: strongest in the fight over its world, and the fire support for the troops below.' },
    harbour: { name: 'Harbour', own: ['dockport', 'pylon', 'bigring', 'hangar', 'drydock', 'cargo', 'rack', 'tanks', 'refinery'], trade: 1.25,
      text: 'Docks, drydocks, fuel and cargo come cheaper: its trade pays the most, and fleets docked here are mended fastest.' },
  },
  typeOff: 1.4, typeDefault: 'harbour', refit: { cost: 1200, days: 3 },
  // (the station's guide, section 9 item 4: power, air and heat through the joins, as FOB Commander's utilities) power runs
  // through any working join from a working source; air only through the sealed parts (`sealed`, and anything with rooms)
  // from Station Command or a hydroponics bay; a reactor with no radiator joined to it runs hot, at `hot` of its output.
  // A part cut off is dark: it draws nothing, and its rooms and places do not work until it is joined again.
  nets: { sealed: ['command', 'core', 'longcore', 'junction', 'node', 'tube'], airFrom: ['hydro'], hot: 0.5 },
  // (the station's guide, section 9 item 5: wounds and the medbay; the dead named) a raid that gets through wounds one of the
  // crew for each part it hits, and the station shot to pieces kills `killed`; the wounded are off work for `days` station
  // days, half that in a Medbay with a medic on duty, and the dead are named in the log and on the station's roll
  wounds: { days: 3, medbay: 0.5, killed: 2 },
  // (the station's guide, section 9 item 5: the crew's day) THREE WATCHES round the clock: every place is crewed by three, one
  // on watch at a time (so the work done is as one a place), one off (the mess, the bar, the lounges, the gym: in spin), one
  // asleep (quarters or bunks). Everyone aboard eats (`ration` a week each, by the rations order). New hands come aboard by
  // the next ship to dock (a liberty shuttle or a freighter); with no berth, the Head Office's own runabout brings them.
  watches: 3, ration: 0.2, offTo: ['mess', 'bar', 'lounge', 'gym'],
  // (the station's guide, section 9 item 9) LEVEL 5 AND THE GREAT WORKS: at CITADEL, each type's own, for credits and station
  // days. Done, the station is level 5; alone, it is the game won, and play carries on. In the war (js/warmap/sim.js): the
  // Shipyard's slip builds fleet ships faster, the bastion's guns are doubled, the jump gate halves the lanes from its world.
  great: {
    shipyard: { name: 'The capital ship', cost: 24000, days: 12, cap: 400, text: 'Lay down the battleship on the slip and launch it: the largest hull the Federation has, built here.', done: 'The capital ship is launched. The station has done what it was built for.' },
    fortress: { name: 'The bastion', cost: 22000, days: 10, cap: 400, text: 'Arm the station to hold its world\'s sky alone: no fleet need stand over it.', done: 'The bastion stands. No fleet needs to stand over this world again.' },
    harbour: { name: 'The jump gate', cost: 26000, days: 12, cap: 400, text: 'Build the gate: the lanes from this world become short ones.', done: 'The jump gate is open. The lanes from this world are short ones now.' },
  },
  // (the station's guide, section 9 item 6: the yard; decided by the direction, the hub, 1 December 2026) EVERY STATION builds
  // its own guard of small ships (js/space/station.js STATION_GUARD by its level), a ship every `guardDays` while no raid is on,
  // free; they fight its raids, and what a raid costs it is built again. AT A SHIPYARD, the slip: fleet ships laid down one at a
  // time, each needing a level of the station, so many of its crew on duty, credits (the war's own prices) and days. Done, a
  // ship joins the station's own fleet: alone it fights the raids with the guard; in the war it goes to the map.
  yard: { guardDays: 1, slip: { destroyer: { level: 2, crew: 6, days: 6 }, cruiser: { level: 3, crew: 10, days: 9 }, carrier: { level: 4, crew: 12, days: 10 } } },
  // Supplies come in on freighters, one unit a crate. (the station's guide, section 9 item 1: a few supplies as bars, no weekly
  // allotments) Three: rations, spare parts and ammunition. Everyone in a place is on duty, and each draws `per` of its
  // division's supply a week, a day at a time; the crew eat rations besides. `fold`: an old save's supplies, into these.
  supplies: { rations: { name: 'Rations', unit: 'packs' }, parts: { name: 'Spare parts', unit: 'crates' }, ammo: { name: 'Ammunition', unit: 'boxes' } },
  fold: { coffee: 'rations', luxuries: 'rations', medkits: 'parts', instruments: 'parts', shells: 'ammo' },
  supply: { start: 20, allotMax: 40, rationPerResident: 0.5, rationPerCrew: 0.5, repairParts: 1 },
  // A station day and week, in seconds of play at 1× speed.
  time: { daySec: 40, week: 7 },
  allotMax: 40,

  // The four staffed divisions are also the station's factions. Each one wants the station laid out its way, and how well it is
  // (plus what you approve) decides how happy it is. Happy factions work faster; unhappy ones work slower and complain.
  // `room` is what they ask you to build, `need` says what they judge the layout by.
  factions: {
    gunnery:     { who: 'Gunnery', room: 'guncrew', wants: 'A ready platform: every gun crewed and fed with shells, magazines close by, and nothing in repair.', ask: 'a Gun Crew Room' },
    supply:      { who: 'Supply', room: 'cargostore', wants: 'Cargo Stores close to the docking ports, so crates do not walk far.', ask: 'a Cargo Store' },
    maintenance: { who: 'Maintenance', room: 'workshop', wants: 'Workshops near everything that can break, and few open faults.', ask: 'a Workshop' },
    security:    { who: 'Security', room: 'secoffice', wants: 'A Security Office close to every docking bay, guns on the hull, and few smugglers getting through.', ask: 'a Security Office' },
    medical:     { who: 'Medical', room: 'medbay', wants: 'A Medbay close to where people sleep.', ask: 'a Medbay' },
    command:     { who: 'Command', room: 'brass', wants: 'A Brass Suite close to Station Command, everything clean and working, and full stores.', ask: 'a Brass Suite' },
    science:     { who: 'Science', room: 'lab', wants: 'Laboratories close to the antennas, domes and observation rooms.', ask: 'a Laboratory' },
  },
  faction: { start: 60, easeSec: 0.9, evalSec: 1.5, low: 35, high: 85, speedMin: 0.75, speedMax: 1.25, requestSec: [70, 120], ttl: 100,
    farUnits: 10, approve: 12, deny: -8, ignore: -4, favorDecay: 0.05, cooldown: 140, praiseCooldown: 400, pending: 3,
    autoCost: 60, autoShare: 0.25, meddle: -6, short: 25, dilemmaSec: [150, 240] },
  // Raiders come now and then, from Garrison on (base and perTier: the advice's yardstick for an under-gunned hull).
  // (the station's guide, item 7: raids are fleet battles) k: the raid's share of js/space/station.js raidBudget for the station's level, kStep more for each one driven off, up to kMax
  raid: { firstSec: 420, everySec: [380, 560], warnSec: 25, base: 3, perTier: 5, maxHits: 4, k: 0.8, kStep: 0.05, kMax: 1.3 },
  // The fire support platform. Each SYSTEM is one line of the Orbital Fury armory; `w` is its weight in the readiness figure and
  // `max` is how many parts of it count. Calls come up from the war below: a ready system answers them, and each answer is capability.
  platform: {
    sys: {
      gun:        { name: 'Ship gun', w: 2, max: 1, call: 'gun fire', shells: 1, weight: 3 },
      orbital:    { name: 'Orbital strikes', w: 3, max: 5, call: 'an orbital strike', shells: 1, weight: 4 },
      uav:        { name: 'UAV scan', w: 1, max: 2, call: 'a UAV scan', shells: 0, weight: 2 },
      striker:      { name: 'Strikers', w: 2, max: 2, call: 'a Striker run', shells: 1, weight: 2 },
      infantry:       { name: 'Infantry drops', w: 2, max: 3, call: 'an Infantry drop', shells: 0, weight: 2 },
      fab:        { name: 'Buildables', w: 1, max: 1, call: 'a crate of defences', shells: 0, weight: 1 },
      classified: { name: 'Classified', w: 3, max: 1, call: 'the Brand Lance', shells: 2, weight: 1 },
    },
    order: ['gun', 'orbital', 'uav', 'striker', 'infantry', 'fab', 'classified'],
    callSec: [24, 44], firstSec: 50, missSayGap: 90, shortReady: 0.35, bedsNear: 7,
    squads: ['Tibit Tigers', 'Victory Hounds', 'Box Office Boxers', 'Midnight Knights', 'Phantom Nine', 'Night Shift Four', 'Iron Viewers', 'Quiet Resolve'],
  },
  // Capability is what the station adds to the war effort. It is the score, and it opens the upgrade path.
  capability: { crate: 0.5, ship: 1.5, resident: 2, defence: 3, repair: 12, staff: 1, research: 1, raid: 15, call: 2, platform: 12 },
  researchPerMin: 1.5,

  // Ship sizes against the standard (a Dropship is about 25 m, a Striker 15 m, a freighter 45 m, a frigate 115 m), and how far off the berth each sits.
  shipScale: { shuttle: 1.1, freighter: 1.2, warship: 1.6, striker: 0.68 }, shipOff: { shuttle: 1.7, freighter: 3.1, warship: 3 },
  // THE SCALE. One station unit is `m` metres and a person is `person` metres tall. Rooms are furnished in metres (rooms.js), so
  // changing these two numbers rescales the people and every fitting against the station; the hull itself does not change.
  scale: { m: 9, person: 1.8 },
  // Propaganda Screens: what each one shows. Picked per screen on its card. `own` shows the commander's own lines (st.screenLines).
  screens: {
    programs: [['slogans', 'SLOGANS'], ['news', 'WAR NEWS'], ['recruit', 'RECRUITMENT'], ['station', 'THIS STATION'], ['own', 'YOUR OWN']],
    slogans: ['VICTORY', 'HEAD OFFICE', 'REPORT FOR GRATITUDE', 'A HAPPY STATION IS A COMPLIANT STATION', 'BRAND NEVER SLEEPS', 'HAVE YOU PAID YOUR VICTORY CONTRIBUTION?', 'FREEDOM IS EARNED IN ORBIT', 'EVERY CRATE A BULLET FOR VICTORY'],
    recruit: ['THE VANGUARDS NEED YOU', 'ENLIST TODAY', 'SERVE WITH THE INFANTRY', 'BE A HERO OF HEAD OFFICE', 'YOUR BRAND NEEDS DEFENDING', 'ASK A BRAND OFFICER HOW TO ENLIST'],
    news: ['ENEMY OFFENSIVE REPELLED ON THE SOUTHERN FRONT', 'NEW ORBITAL BATTERIES COME ONLINE', 'VANGUARDS SECURE ANOTHER COLONY', 'GROUND FORCES REPORT RECORD MORALE', 'HEAD OFFICE: VICTORY IS IMMINENT', 'SUPPLY LINES SECURE ACROSS THE SECTOR'],
    own: ['WELCOME ABOARD', 'KEEP THE STATION CLEAN', 'GLORY TO HEAD OFFICE'],
    maxLines: 8, maxChars: 110,
  },

  // Station livery: the colours, hull plating, interior fit-out and emblem the commander picks.
  livery: {
    schemes: {
      office: { name: 'Head Office Grey', hull: '#8c9690', trim: '#f5d547', accent: '#22262a' },
      black:    { name: 'Fleet Black', hull: '#2b2e33', trim: '#f5d547', accent: '#8a8f96' },
      arctic:   { name: 'Arctic White', hull: '#dfe5e6', trim: '#3d7fc4', accent: '#8a959c' },
      fleet:    { name: 'Fleet Blue', hull: '#3a4f6a', trim: '#7fe9e0', accent: '#1c2636' },
      rust:     { name: 'Frontier Rust', hull: '#8a5a44', trim: '#e8d9b0', accent: '#3a2a24' },
      olive:    { name: 'Infantry Olive', hull: '#5d6a4a', trim: '#e0a83a', accent: '#2a3024' },
    },
    plating: { panels: 'Panelled', plates: 'Armour plate', smooth: 'Smooth', worn: 'Weathered', hazard: 'Hazard stripes' },
    interior: { office: { name: 'Head Office', wall: '#b9ab8e', floor: '#8a7a62', lane: '#ffe9a0' }, naval: { name: 'Naval', wall: '#8f9aa6', floor: '#5c6670', lane: '#9fe8ff' }, civic: { name: 'Civic', wall: '#e6e8e2', floor: '#9aa79a', lane: '#b8ffd0' }, brass: { name: 'Brass', wall: '#6a4a3a', floor: '#3c2e28', lane: '#ffc66a' } },
    lights: { warm: '#fff1b0', cool: '#cfeaff', amber: '#ffb648', green: '#b8ffca' },
    emblems: { crest: 'Your crest', wings: 'Wings', star: 'Star', shield: 'Shield', laurel: 'Laurel', none: 'None' },
    def: { name: '', scheme: 'office', hull: '#8c9690', trim: '#f5d547', accent: '#22262a', plating: 'panels', interior: 'office', lights: 'warm', emblem: 'crest' },
  },

  // YOUR FACTION, founded with the station as in FOB Super Commander: its name, the station's name, a motto, two colours, a crest
  // and how its troopers dress. The primary colour paints the nameplate and the dark bands of the hull, the accent its trim.
  // (C.faction is the factions aboard.)
  founding: {
    def: {
      name: 'The Command', station: 'Orbital Station', motto: 'Victory, delivered.', primary: '#22262a', secondary: '#ffe600',
      logo: { shape: 'shield', symbol: 'striker', bg: '#1b2a1a', fg: '#ffe600', rim: '#ffe600', text: '', pattern: 'none', pc: '#ffe600' },
      look: { uniform: '#5d6a4a', helmet: '#4c5a3c', armband: '#ffe600', crest: true },
    },
    stations: ['Victory', 'Vigil', 'Resolve', 'Anvil', 'Dawn', 'Mercy', 'Byline', 'Granite', 'Providence', 'Steadfast', 'Meridian', 'Equity'],
    kinds: ['Station', 'Outpost', 'Platform', 'Bastion', 'Spire', 'Haven'],
  },

  // A new part may not run through another. Two things are counted, each way round: the cells deep inside one part that lie in
  // the other's solid, and the points on one part's surface (thin pieces too: wings, dishes, masts) that lie deep inside the
  // other. More than `cells` of them is a clash. Right at the port the two join by, within joinR, nothing counts: that is where
  // a collar sits into a hull. Parts that only touch never clash.
  clash: { cells: 3, joinR: 0.9 },

  // WHAT GOES WHERE. Any part still goes on most ports, but a few joins made no sense and are refused, each with its reason:
  //   round    goes round the spine, so only on a spine port (the top or bottom of a spine part)
  //   cap      'up': only on a port that faces up; 'vertical': up or down
  //   side     faces outward (a bay's door, a dock's berth), so only on a side port
  //   open     an open frame with nobody inside: only fittings (the loose parts) hang on it
  //   mounts   a roof or belly mount on a module (a port there that faces up or down): fittings and caps only.
  //            Spine parts and the Node keep their upright ports for stacking.
  //   turn     (GC 0.99.7, the realism checklist 6: only what spins has gravity) these turn about the spine for about one g, so
  //            their quarters have weight; the Docking Ring stays still, so ships can berth on its rim
  //   rim      what may ride a turning rim (it turns with it): modules people live in or store things in, and blisters.
  //            Guns, docks, bays, arrays and emitters go on the still spine and its arms
  joins: {
    round: ['ring', 'drum', 'disc', 'bigring'],
    turn: ['ring', 'drum', 'disc'],
    rim: ['hab', 'blister', 'cargo'],
    cap: { dome: 'up', spire: 'vertical' },
    side: ['hangar', 'strikerhangar', 'dshipbay', 'drydock', 'dockport', 'pylon'],
    open: ['rack', 'tanks'],
    stack: ['node'],
  },

  start: { credits: 2500, tax: 0 },     // (the station's guide, section 9 item 1: no colonist tax)
  sandbox: { credits: 999999 },
  demolish: { sec: 3, refund: 0.5 },

  walk: { speed: 2.4, pickSec: 1.0, dropSec: 0.5, repairSec: 6, inspectSec: 4 },
  // (the station's guide, section 9 item 1: no colonists) `leave`: spacers ashore from each ship that docks, for its stay (a
  // liberty shuttle's for `leaveSec`); they spend in the mess, the bars and the lounges. Below shuttleMorale none come.
  ships: { freighterSec: 38, shuttleSec: 42, warshipSec: 95, shuttleMorale: 35, colonists: 4, leave: { freighter: 1, shuttle: 4, warship: 3 }, leaveSec: 120, approachSec: 14, departSec: 11,
    waitSec: 60, queueMax: 3, smuggler: 0.15, repairSec: 30, repairFee: 150, rate: { low: 0.6, normal: 1, high: 1.5 } },
  econ: { crateFee: 8, dockFee: 6, fine: 80, taxPerPct: 0.6 },
  // The market (market.js). base: crates a minute the sector wants moved through a station of each tier, at middling reputation.
  // rep: reputation 0 to 1 (rep0 at the start); it scales demand from repLo to repHi. served/lost/turned: what each ship does to it.
  // runs: supply runs the Head Office adds, per kind of supply the station is short of. elastic: how hard the price answers supply
  // against demand, between priceLo and priceHi. occSec: how long the average of busy berths runs over.
  market: { base: [9, 16, 26, 38], rep0: 0.5, repLo: 0.6, repHi: 1.4, served: 0.006, lost: -0.06, turned: -0.04, runPer: 3, runsMax: 9,
    cratesPerShip: 6.5, windowSec: 240, elastic: 0.6, priceLo: 0.55, priceHi: 1.6, occSec: 240 },
  // ration: what the rations order does to morale and to how fast rations go. festival: a Victory Day, a one-off lift that fades.
  morale: { ration: { normal: [0, 1], double: [6, 2], short: [-8, 0.5] }, festival: { cost: 150, gain: 12, days: 3, every: 7 }, magazine: 4, base: 70, taxFree: 10, taxPenalty: 2.5, taxBonus: 1, power: 25, leaveBelow: 30, leaveSec: 10, leisureMax: 25, contraband: 10, unrestDecaySec: 60, unrestMax: 30, amnesty: { cost: 80, every: 3 }, scanner: 0.6, faulty: 3 },
  faults: { meanSec: 480 },
  securityReach: 16,

  // The upgrade path: each tier grows the build zone and unlocks parts and rooms of its tier. Nothing is forced.
  tiers: [
    { id: 'outpost', name: 'OUTPOST', radius: 16, about: 'A command module, a ship gun and a permit to grow. Trade, keep the crew fed and the gun ready.' },
    { id: 'garrison', name: 'GARRISON', radius: 40, needs: { crew: 8, cap: 80, power: 20, ready: 30 },
      about: 'Recognised by the Head Office. Rings, drums, pylons and the promenade; drone bays and Infantry barracks; with markets, bars, medbays and security offices inside.' },
    { id: 'fortress', name: 'FORTRESS', radius: 70, needs: { crew: 24, cap: 300, power: 60, ready: 50, rooms: ['secoffice', 'medbay'] },
      about: 'A fortified waypoint for the fleet. Striker hangars, Dropship bays and fabrication shops; hangars and shuttle bays, drydocks for warships, refineries, flak and shields.' },
    { id: 'citadel', name: 'CITADEL', radius: 120, needs: { crew: 50, cap: 1000, morale: 70, ready: 65 },
      about: 'A beacon of brand standards, with the largest build zone the Head Office grants and its Classified weapons.' },
  ],
};

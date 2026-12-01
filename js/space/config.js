// THE SPACE BATTLE'S NUMBERS (GC 0.99, docs/SPACE.md). One file for the rules, the models and the view to agree on.
// Units: metres, seconds, radians unless a name says degrees. No DOM, no three.js: the simulation runs headless.
//
// A SHIP'S FRAME: every position on a ship (its parts, its guns) is given in its own frame as fractions of its half-size:
//   f  forward   (+1 the bow, -1 the stern)        times L / 2
//   r  right     (+1 starboard, -1 port)           times W / 2
//   u  up        (+1 the top deck, -1 the keel)    times H / 2
// The models are made to the same frame (tools/blender/space.py): in Blender the bow is to -Y and up is +Z, as every model
// in this game; L, W and H below are the size each is built to.

export const SPACE_VERSION = 1;

// ---------------------------------------------------------------- the weapons
// range: how far it fires; speed: of the shot (m/s); reload: seconds between shots (a salvo fires `salvo` at once);
// dmg: per hit; pen: how well it gets through armour (0 none, 1 all); spread: aiming error (radians);
// arc: how far off the bow it can fire (degrees; 180 is a turret that turns all round, the hull permitting);
// hp: a missile or torpedo's hit points (point defence must hit it this many times); turn: a guided shot's turn rate.
export const WEAPONS = {
  mdLight:  { name: 'Light mass driver', kind: 'shell',   range: 2600, speed: 950,  reload: 1.4, dmg: 14,  pen: 0.3,  spread: 0.004, arc: 180 },
  mdHeavy:  { name: 'Heavy mass driver', kind: 'shell',   range: 4200, speed: 1150, reload: 3.2, dmg: 62,  pen: 0.7,  spread: 0.003, arc: 160 },
  // (GC 0.99.13) the battleship's main battery: a heavy mass driver at its greatest, in its six turrets (tuned headless: the battleship
  // and its escorts against each enemy's 7000 CR, as good as two cruisers and two frigates for its price)
  mdBattery: { name: 'Main battery gun', kind: 'shell', range: 4800, speed: 1200, reload: 3.6, dmg: 170, pen: 0.8, spread: 0.003, arc: 160 },
  spinal:   { name: 'Spinal driver',     kind: 'shell',   range: 6200, speed: 1450, reload: 8,   dmg: 170, pen: 0.9,  spread: 0.002, arc: 8 },
  // (GC 0.99.9) the corvette's and the frigate's keel gun: a light spinal driver fixed in the keel, firing only where the bow points
  spinalLight: { name: 'Light spinal driver', kind: 'shell', range: 3000, speed: 1250, reload: 1.6, dmg: 16, pen: 0.4, spread: 0.003, arc: 10 },
  artillery:{ name: 'Siege driver',      kind: 'shell',   range: 7200, speed: 720,  reload: 6,   dmg: 95,  pen: 0.5,  spread: 0.006, arc: 140, splash: 60 },
  missile:  { name: 'Missile cells',     kind: 'missile', range: 7000, speed: 380,  reload: 7,   dmg: 36,  pen: 0.4,  salvo: 4, hp: 1, turn: 1.3, arc: 180 },
  torpedo:  { name: 'Torpedo tube',      kind: 'torpedo', range: 5200, speed: 210,  reload: 16,  dmg: 280, pen: 0.9,  salvo: 1, hp: 3, turn: 0.45, arc: 30 },
  pd:       { name: 'Point defence',     kind: 'pd',      range: 950,  rof: 8,      dmg: 2,    pen: 0.05, kill: 0.06, arc: 180 },     // rof: rounds a second; kill: the chance one round downs a missile
  // the small craft's own guns
  gunCraft: { name: 'Cannon',            kind: 'craft',   range: 650,  rof: 3,      dmg: 1.6,  pen: 0.08 },
  torpCraft:{ name: 'Light torpedo',     kind: 'torpedo', range: 1800, speed: 260,  reload: 0,   dmg: 120, pen: 0.85, salvo: 1, hp: 2, turn: 0.8, arc: 25 },
  // (GC 0.99.8) the Talon's: beams, light that strikes as it fires (no shot to dodge or shoot down; hit: the chance it holds
  // on its target long enough), seen for `dur` seconds. The lance is fixed down the hull: the ship must face what it kills.
  beam:     { name: 'Relic beam',        kind: 'beam',    range: 3400, reload: 3.6, dmg: 58,  pen: 0.8,  arc: 160, hit: 0.9, dur: 0.3 },
  lance:    { name: 'Beam lance',        kind: 'beam',    range: 4600, reload: 7,   dmg: 150, pen: 0.95, arc: 12,  hit: 0.85, dur: 0.6 },
  // the Molt's: spines grown in the hull and spat, short and many
  spines:   { name: 'Spine launcher',    kind: 'shell',   range: 2200, speed: 700,  reload: 1.1, dmg: 24,  pen: 0.35, spread: 0.01, arc: 150 },
};

// ---------------------------------------------------------------- protection
// Armour is thickest at the bow: a hit's facing scales the armour it meets. A hit takes off
//   dmg x (1 - rating x FACING[face] x left x (1 - pen))   from the hull,
// and wears that facing's armour (left, 0..1) by dmg / wear. Shields come first: see SHIELDS.
export const FACING = { front: 1, side: 0.72, top: 0.62, belly: 0.5, rear: 0.4 };
// (Ramzies, 29 November 2026) each side protects itself its own way:
//   light:  the Federation's: stops what has less than `stops` pen (point defence, craft cannon, splinters), recharges
//   strong: the Talon's (later): stops everything until it is down, recharges; its generator is a part to aim at
//   none:   the Foundry (all armour) and the Molt (nothing; they hide in spore smoke and board)
export const SHIELDS = { light: { stops: 0.25, delay: 4, rate: 0.1 }, strong: { stops: 1.01, delay: 6, rate: 0.06 }, none: null };     // rate: of its max, a second

// ---------------------------------------------------------------- the factions
export const FACTIONS = {
  fed:     { name: 'Federation', shields: 'light', look: 'gunmetal plates, pale panels, cyan running lights', retreatAt: 0.25 },
  foundry: { name: 'The Foundry', shields: 'none', look: 'red iron slabs, furnace-orange vents', retreatAt: 0 },      // they never run
  // (GC 0.99.8) the Talon run when they are losing; the Molt never do
  talon:   { name: 'The Talon', shields: 'strong', look: 'bronze and old patched plate, violet shields and beams', retreatAt: 0.45 },
  molt:    { name: 'The Molt', shields: 'none', smoke: true, look: 'chitin and bone, sickly green light, spore smoke', retreatAt: 0 },
};
// (GC 0.99.8) the Molt's spore smoke: every ship of theirs breathes out a cloud every `every` seconds (and a burst on its
// ability), which drifts on with `drift` of the ship's way, slowing, and spreads; it lasts `life` seconds (a ship going hard
// outruns its smoke; one that stops to fight sits in it). Guns fire into a cloud only from within `see` metres (docs/SPACE.md:
// "guns can only fire into close up"; those inside may fire out), and a missile or torpedo loses its lock on a ship hidden in
// one. r: a cloud's radius by the class that breathed it.
export const SMOKE = { every: 5, life: 24, see: 1500, grow: 0.5, drift: 0.35, r: { corvette: 260, frigate: 360, destroyer: 460, cruiser: 620, battleship: 760, carrier: 700, station: 950 } };
// (GC 0.99.8) boarding: a boarder (a Molt tick that reaches a hull) fights the crew. Each second a boarder kills `bite` of
// the crew, and the crew kills `repel` of a boarder for each of its own; a ship whose crew is gone is taken (lost, dark,
// drifting). crew: by class (the transport's troops fight too; a station's are many).
export const BOARD = { bite: 0.8, repel: 0.006, crew: { corvette: 30, frigate: 45, destroyer: 70, cruiser: 120, battleship: 210, carrier: 100, transport: 170, station: 320, platform: 6 } };     // (a platform: a watch of six)

// ---------------------------------------------------------------- the ships
// L W H: size in metres. speed (m/s), accel (m/s2), turn (degrees a second). hull: hit points. armour: rating 0..1 and wear
// (armour points per facing). shield: max (0 none). guns: [weapon, part index or -1 if fixed in the hull]. parts: what can be
// aimed at: kind, hp, and where (f r u). wings: craft carried. cost: credits (the skirmish budget, the campaign's price).
// ability: its one ability (ABILITIES). role: one line for the cards.
const P = (kind, hp, f, r, u) => ({ kind, hp, f, r, u });
export const SHIPS = {
  // ---- the Federation
  fed_corvette:  { faction: 'fed', cls: 'corvette', name: 'Corvette', L: 70, W: 22, H: 14, speed: 165, accel: 40, turn: 42, hull: 960, armour: { rating: 0.25, wear: 420 }, shield: 60,
                   guns: [['spinalLight', 4], ['pd', 1], ['pd', 2], ['pd', 3]], parts: [P('engine', 180, -0.9, 0, 0), P('pd', 100, 0.3, 0, 0.9), P('pd', 100, -0.3, 0.9, 0), P('pd', 100, -0.3, -0.9, 0),
                           P('spinal', 120, 1.0, 0, -0.85)],     /* (GC 0.99.9, the hub for Ramzies: forward only) the keel gun, its muzzle at the bow under the hull */
                   cost: 300, ability: 'pdBoost', role: 'Fast escort. Its point defence shoots down missiles, torpedoes, fighters and drones; its keel gun fires where the bow points.' },
  fed_frigate:   { faction: 'fed', cls: 'frigate', name: 'Frigate', L: 120, W: 30, H: 22, speed: 115, accel: 26, turn: 26, hull: 1860, armour: { rating: 0.35, wear: 660 }, shield: 90,
                   guns: [['missile', 1], ['missile', 2], ['spinalLight', 4], ['pd', 3]], parts: [P('engine', 280, -0.9, 0, 0), P('launcher', 180, 0.3, -0.75, 0.6), P('launcher', 180, 0.3, 0.75, 0.6), P('pd', 100, -0.2, 0, 0.95),
                           P('spinal', 160, 1.0, 0, -0.72)],     /* (GC 0.99.3) the missile cells in boxes on its flanks; (GC 0.99.9) the keel gun forward only, its muzzle at the bow */
                   cost: 450, ability: 'salvo', role: 'The line. Missiles at long range, many of them.' },
  fed_destroyer: { faction: 'fed', cls: 'destroyer', name: 'Destroyer', L: 180, W: 34, H: 30, speed: 98, accel: 20, turn: 19, hull: 3150, armour: { rating: 0.45, wear: 960 }, shield: 130,
                   guns: [['torpedo', 1], ['mdHeavy', 2], ['pd', 3], ['pd', 4]], parts: [P('engine', 440, -0.92, 0, 0), P('tube', 320, 0.95, 0, 0), P('turret', 360, 0.25, 0, 0.95), P('pd', 120, -0.3, 0.9, 0.3), P('pd', 120, -0.3, -0.9, 0.3), P('reactor', 520, -0.35, 0, 0), P('shieldgen', 240, -0.55, 0, 0.9)],
                   cost: 800, ability: 'torpSpread', role: 'The ship-killer. Torpedoes and a heavy gun; fast enough to reach the flank.' },
  fed_cruiser:   { faction: 'fed', cls: 'cruiser', name: 'Cruiser', L: 300, W: 60, H: 50, speed: 62, accel: 12, turn: 10, hull: 8100, armour: { rating: 0.6, wear: 1950 }, shield: 220,
                   guns: [['mdHeavy', 1], ['mdHeavy', 2], ['mdHeavy', 3], ['spinal', 4], ['missile', 5], ['pd', 6], ['pd', 7], ['pd', 8], ['pd', 9]],
                   parts: [P('engine', 760, -0.93, 0, 0), P('turret', 520, 0.4, 0.6, 0.85), P('turret', 520, 0.4, -0.6, 0.85), P('turret', 520, -0.45, 0, 0.95), P('spinal', 600, 1.0, 0, -0.82), P('launcher', 300, 0.05, 0, 0.95),     /* (GC 0.99.3) not in a row: two on the upper corners, one aft. (GC 0.99.8, Ramzies: yes to D's keel gun) the belly turret is now the keel gun, fixed under the fore block, its muzzle at the bow: it fires where the bow points */
                           P('pd', 140, 0.7, 0.8, 0.3), P('pd', 140, 0.7, -0.8, 0.3), P('pd', 140, -0.6, 0.85, 0.2), P('pd', 140, -0.6, -0.85, 0.2), P('reactor', 1040, -0.25, 0, 0), P('shieldgen', 400, -0.65, 0, 0.9)],
                   cost: 1800, ability: 'flank', role: 'The backbone. Heavy turrets, a keel gun that fires where the bow points, thick armour; build the fleet round it.' },
  // (GC 0.99.13) the capital ship, a Shipyard's great work (the war map session, war-map.md: "the largest hull the Federation has,
  // heavy guns along a long keel, slow, and the fleet's flagship when it is in one"): keel and frame at its greatest. Six heavy
  // turrets round its fore block (its upper and lower corners and its flanks, each its own way), the keel's spinal driver
  // under it, missile cells over it, point defence all round on arms; its main battery fires every heavy gun at once.
  fed_battleship: { faction: 'fed', cls: 'battleship', name: 'Battleship', L: 420, W: 80, H: 70, speed: 44, accel: 8, turn: 6, hull: 24000, armour: { rating: 0.75, wear: 3800 }, shield: 450,
                   guns: [['spinal', 1], ['mdBattery', 2], ['mdBattery', 3], ['mdBattery', 4], ['mdBattery', 5], ['mdBattery', 6], ['mdBattery', 7], ['missile', 8], ['missile', 9], ['pd', 10], ['pd', 11], ['pd', 12], ['pd', 13], ['pd', 14], ['pd', 15]],
                   parts: [P('engine', 1100, -0.94, 0, 0), P('spinal', 900, 1.0, 0, -0.8), P('turret', 640, 0.6, 0.6, 0.85), P('turret', 640, 0.6, -0.6, 0.85), P('turret', 640, 0.55, 0.62, -0.78), P('turret', 640, 0.55, -0.62, -0.78),
                           P('turret', 640, 0.15, 0.7, 0.85), P('turret', 640, 0.15, -0.7, 0.85), P('launcher', 360, 0.02, 0.32, 0.95), P('launcher', 360, 0.02, -0.32, 0.95),
                           P('pd', 160, 0.85, 0.85, 0.3), P('pd', 160, 0.85, -0.85, 0.3), P('pd', 160, -0.55, 0.9, 0.3), P('pd', 160, -0.55, -0.9, 0.3), P('pd', 160, 0.35, 0.9, -0.6), P('pd', 160, 0.35, -0.9, -0.6),
                           P('reactor', 1500, -0.25, 0, 0), P('shieldgen', 560, -0.75, 0, 0.9)],
                   cost: 4500, ability: 'mainBattery', flagship: true, role: 'The flagship: the heaviest guns and armour in the fleet, slow to turn. Its main battery outranges every other gun and fires all at once on its order. Keep it alive.' },
  fed_carrier:   { faction: 'fed', cls: 'carrier', name: 'Carrier', L: 340, W: 90, H: 50, speed: 52, accel: 10, turn: 8, hull: 7500, armour: { rating: 0.45, wear: 1560 }, shield: 200,
                   guns: [['mdLight', 1], ['pd', 4], ['pd', 5], ['pd', 6], ['pd', 7]],
                   parts: [P('engine', 720, -0.93, 0, 0), P('turret', 320, 0.6, 0, 0.95), P('hangar', 600, 0.1, 0.95, 0), P('hangar', 600, 0.1, -0.95, 0),
                           P('pd', 140, 0.75, 0.8, 0.3), P('pd', 140, 0.75, -0.8, 0.3), P('pd', 140, -0.6, 0.85, 0.3), P('pd', 140, -0.6, -0.85, 0.3), P('reactor', 960, -0.3, 0, 0), P('shieldgen', 400, -0.7, 0, 0.9)],
                   wings: [['fed_fighter', 2], ['fed_bomber', 2]], cost: 2000, ability: 'strike', role: 'Launches fighter and bomber wings. Weak guns of its own: keep it back.' },
  fed_transport: { faction: 'fed', cls: 'transport', name: 'Transport', L: 160, W: 40, H: 34, speed: 72, accel: 14, turn: 12, hull: 2100, armour: { rating: 0.3, wear: 720 }, shield: 80,
                   guns: [['pd', 1]], parts: [P('engine', 360, -0.92, 0, 0), P('pd', 120, 0.2, 0, 0.95)], cost: 400, ability: null, campaign: true, role: 'Carries the troops and the Vanguards. It has to live for the landing.' },
  // (GC 0.99.9, the hub for Ramzies: satellites are gun platforms) a gun platform in orbit round our station: an armoured block with a
  // heavy mass-driver turret on top, point defence on top and under it, its reactor aft; no drive, only thrusters to turn it. It
  // fires with the station's guns (sim.js), cannot jump, and does not hold a battle open by itself. One for each station level.
  fed_platform:  { faction: 'fed', cls: 'platform', name: 'Gun platform', L: 44, W: 22, H: 14, speed: 0, accel: 0, turn: 8, hull: 1100, armour: { rating: 0.45, wear: 440 }, shield: 50,
                   guns: [['mdHeavy', 0], ['pd', 1], ['pd', 2]], parts: [P('turret', 300, 0.25, 0, 0.9), P('pd', 100, -0.45, 0, 0.9), P('pd', 100, 0, 0, -0.9), P('reactor', 260, -0.6, 0, 0)],
                   cost: 300, ability: null, platform: true, role: "A gun platform round the station: a heavy mass driver and point defence, no drive. It fires with the station's guns." },
  // ---- the Foundry: slower, heavier, all armour, never runs
  foundry_corvette:  { faction: 'foundry', cls: 'corvette', name: 'Picket', L: 80, W: 26, H: 18, speed: 125, accel: 30, turn: 30, hull: 1200, armour: { rating: 0.45, wear: 600 }, shield: 0,
                       guns: [['mdLight', -1], ['pd', 1], ['pd', 2]], parts: [P('engine', 220, -0.9, 0, 0), P('pd', 120, 0.2, 0.9, 0.4), P('pd', 120, 0.2, -0.9, 0.4)],
                       cost: 320, ability: 'brace', role: 'An armoured picket with point defence.' },
  foundry_frigate:   { faction: 'foundry', cls: 'frigate', name: 'Lancer', L: 140, W: 30, H: 26, speed: 85, accel: 18, turn: 17, hull: 2280, armour: { rating: 0.55, wear: 900 }, shield: 0,
                       guns: [['spinal', 1], ['pd', 2]], parts: [P('engine', 340, -0.9, 0, 0), P('spinal', 400, 0.9, 0, 0), P('pd', 120, -0.1, 0, 0.95)],
                       cost: 480, ability: 'overcharge', role: 'One long spinal gun down its length: it must face what it kills.' },
  foundry_destroyer: { faction: 'foundry', cls: 'destroyer', name: 'Breaker', L: 200, W: 40, H: 36, speed: 72, accel: 14, turn: 13, hull: 3900, armour: { rating: 0.62, wear: 1260 }, shield: 0,
                       guns: [['mdHeavy', 1], ['mdHeavy', 2], ['pd', 3], ['pd', 4]], parts: [P('engine', 520, -0.92, 0, 0), P('turret', 440, 0.35, 0, 0.95), P('turret', 440, 0.1, 0, -0.95),     /* (GC 0.99.1, Ramzies: guns one after another are a bad idea in space) top and belly */ P('pd', 140, 0.6, 0.9, 0.3), P('pd', 140, 0.6, -0.9, 0.3), P('reactor', 640, -0.4, 0, 0)],
                       cost: 820, ability: 'brace', role: 'Two heavy turrets behind a slab of armour.' },
  foundry_cruiser:   { faction: 'foundry', cls: 'cruiser', name: 'Bastion', L: 320, W: 70, H: 60, speed: 46, accel: 8, turn: 7, hull: 10200, armour: { rating: 0.75, wear: 2700 }, shield: 0,
                       guns: [['artillery', 1], ['artillery', 2], ['mdHeavy', 3], ['mdHeavy', 4], ['mdHeavy', 5], ['pd', 6], ['pd', 7], ['pd', 8]],
                       parts: [P('engine', 920, -0.93, 0, 0), P('artillery', 600, 0.4, 0, 0.95), P('artillery', 600, 0.4, 0, -0.95), P('turret', 520, -0.4, 0.7, 0.7), P('turret', 520, 0.35, 0.9, 0), P('turret', 520, 0.35, -0.9, 0),     /* (GC 0.99.1) round the hull: top, belly, an upper corner, both flanks */
                               P('pd', 160, 0.75, 0, 0.6), P('pd', 160, -0.5, 0.9, 0.3), P('pd', 160, -0.5, -0.9, 0.3), P('reactor', 1280, -0.3, 0, 0)],
                       cost: 1900, ability: 'brace', role: 'A fortress that moves: siege drivers at long range, armour everywhere.' },
  foundry_carrier:   { faction: 'foundry', cls: 'carrier', name: 'Drone Tender', L: 300, W: 80, H: 56, speed: 44, accel: 8, turn: 7, hull: 8700, armour: { rating: 0.6, wear: 2100 }, shield: 0,
                       guns: [['mdHeavy', 1], ['pd', 4], ['pd', 5], ['pd', 6]],
                       parts: [P('engine', 840, -0.93, 0, 0), P('turret', 480, 0.6, 0, 0.95), P('hangar', 640, 0, 0.95, 0), P('hangar', 640, 0, -0.95, 0), P('pd', 160, 0.7, 0.8, 0.3), P('pd', 160, -0.6, 0.85, 0.3), P('pd', 160, -0.6, -0.85, 0.3), P('reactor', 1120, -0.3, 0, 0)],
                       wings: [['foundry_drone', 4]], cost: 2000, ability: 'swarm', role: 'Puts out drone swarms that hunt fighters, missiles and anything soft.' },
  // (GC 0.99.9, the hub: the enemy stations' defences, each side its own way; StarCraft's rule, enemies that play nothing alike)
  // The Foundry's: gun blocks, slabs of armour round a siege driver, fixed in orbit before its station (few and heavy).
  foundry_gunblock:  { faction: 'foundry', cls: 'platform', name: 'Gun Block', L: 64, W: 40, H: 32, speed: 0, accel: 0, turn: 4, hull: 3200, armour: { rating: 0.72, wear: 1100 }, shield: 0,
                       guns: [['artillery', 1], ['pd', 2]], parts: [P('power', 420, -0.55, 0, 0), P('artillery', 600, 0.15, 0, 0.95), P('pd', 140, -0.3, 0, -0.95)],
                       cost: 650, ability: null, platform: true, role: 'A slab of armour round a siege driver, fixed before its station.' },
  // ---- (GC 0.99.7) the Talon: relic raiders in the crescent (Ramzies' pick from the design board, direction C). Fast, strong
  // shields over thin armour, a beam lance forward; they hit and run (GC 0.99.8: in the fight; their shield generator is a part
  // to aim at, and a ship whose shield runs low breaks off until it is back).
  talon_corvette:  { faction: 'talon', cls: 'corvette', name: 'Shard', L: 61, W: 50, H: 12, speed: 190, accel: 48, turn: 50, hull: 600, armour: { rating: 0.12, wear: 260 }, shield: 320,
                     guns: [['beam', -1], ['pd', 2]], parts: [P('engine', 160, -0.91, 0, -0.26), P('shieldgen', 140, -0.05, 0, 0.41), P('pd', 90, -0.46, 0, 0.41)],
                     cost: 340, ability: null, role: 'A fast raider: a beam forward and a shield that soaks a great deal.' },
  talon_frigate:   { faction: 'talon', cls: 'frigate', name: 'Sickle', L: 110, W: 88, H: 16, speed: 150, accel: 34, turn: 36, hull: 1300, armour: { rating: 0.15, wear: 420 }, shield: 640,
                     guns: [['lance', -1], ['beam', 2], ['pd', 3], ['pd', 4]], parts: [P('engine', 260, -0.93, 0, -0.21), P('shieldgen', 220, -0.38, 0, 0.57), P('turret', 200, 0.12, 0, 0.49), P('pd', 100, 0.16, 0.85, -0.05), P('pd', 100, 0.16, -0.85, -0.05)],
                     cost: 520, ability: null, role: 'The beam lance down its hull, a beam turret, two point-defence nodes on the blade.' },
  talon_destroyer: { faction: 'talon', cls: 'destroyer', name: 'Scythe', L: 176, W: 134, H: 30, speed: 125, accel: 26, turn: 26, hull: 2500, armour: { rating: 0.2, wear: 620 }, shield: 1100,
                     guns: [['lance', -1], ['beam', 3], ['beam', 4], ['pd', 5], ['pd', 6]],
                     parts: [P('engine', 420, -0.94, 0, -0.14), P('shieldgen', 320, -0.32, 0, 0.69), P('reactor', 420, -0.46, 0, -0.14), P('turret', 300, 0.11, 0, 0.62), P('turret', 300, 0.11, 0, -0.9), P('pd', 120, 0.27, 0.86, 0.51), P('pd', 120, 0.16, -0.74, -0.78)],
                     cost: 880, ability: null, role: 'Two crescents, one over the other, round a heavy lance; beam turrets top and belly.' },
  talon_cruiser:   { faction: 'talon', cls: 'cruiser', name: 'Glaive', L: 204, W: 186, H: 31, speed: 92, accel: 18, turn: 17, hull: 5600, armour: { rating: 0.25, wear: 1100 }, shield: 2200,
                     guns: [['lance', -1], ['beam', 3], ['beam', 4], ['beam', 5], ['beam', 6], ['pd', 7], ['pd', 8], ['pd', 9], ['pd', 10]],
                     parts: [P('engine', 700, -0.92, 0, -0.14), P('shieldgen', 520, -0.19, 0, 0.64), P('reactor', 760, -0.53, 0, -0.14), P('turret', 420, 0.15, 0, 0.55), P('turret', 420, 0.15, 0, -0.83), P('turret', 420, -0.08, 0.66, 0.12), P('turret', 420, -0.08, -0.66, 0.12),
                             P('pd', 140, 0.57, 0.84, -0.07), P('pd', 140, 0.57, -0.84, -0.07), P('pd', 140, -0.23, 0.48, -0.7), P('pd', 140, -0.23, -0.48, -0.7)],
                     cost: 1800, ability: null, role: 'The great crescent: the heaviest lance, beam turrets all round, a shield that takes a fleet to break.' },
  talon_carrier:   { faction: 'talon', cls: 'carrier', name: 'Eyrie', L: 200, W: 192, H: 33, speed: 84, accel: 16, turn: 15, hull: 5000, armour: { rating: 0.2, wear: 1000 }, shield: 2000,
                     guns: [['beam', 5], ['pd', 6], ['pd', 7], ['pd', 8]],
                     parts: [P('engine', 640, -0.94, -0.25, -0.01), P('shieldgen', 480, -0.21, 0, 0.54), P('reactor', 700, -0.31, 0, 0.29), P('hangar', 520, -0.11, -0.35, -0.01), P('hangar', 520, -0.11, 0.35, -0.01), P('turret', 380, 0.07, 0, 0.54),
                             P('pd', 140, 0.55, 0.87, 0), P('pd', 140, 0.55, -0.87, 0), P('pd', 140, -0.39, 0, -0.62)],
                     wings: [['talon_raider', 3]], cost: 1900, ability: null, role: 'Twin hulls on a crescent, raider wings from their hangars.' },
  // (GC 0.99.9) the Talon's station defence: ward pylons, beam emplacements inside the spire's shield. While its shield holds,
  // what hits a pylon falls on the shield (combat.js): break the shield first.
  talon_pylon:     { faction: 'talon', cls: 'platform', name: 'Ward Pylon', L: 47, W: 48, H: 10, speed: 0, accel: 0, turn: 10, hull: 900, armour: { rating: 0.2, wear: 300 }, shield: 0,
                     guns: [['beam', 1], ['pd', 2]], parts: [P('power', 220, 0.3, 0, -0.02), P('turret', 260, -0.14, 0, 0.89), P('pd', 100, -0.14, 0, -0.93)],
                     cost: 420, ability: null, platform: true, underShield: true, role: "A beam pylon inside the spire's shield: untouchable while that holds." },
  // ---- (GC 0.99.7) the Molt: grown, not built, in the thorn (Ramzies' pick, direction E). No armour, no shields: they hide in
  // spore smoke and board. Their guns grow from the hull (spine launchers, no turrets); they move by jet, a siphon astern.
  // (GC 0.99.8: in the fight: SMOKE and BOARD below; their ability, a burst of spores.)
  molt_corvette:   { faction: 'molt', cls: 'corvette', name: 'Burr', L: 57, W: 22, H: 20, speed: 170, accel: 44, turn: 46, hull: 820, armour: { rating: 0, wear: 1 }, shield: 0,
                     guns: [['spines', -1], ['pd', 1]], parts: [P('engine', 200, -1.05, 0.03, -0.15), P('pd', 90, -0.08, -0.01, 0.89)],
                     cost: 220, ability: 'spores', role: 'A ball of thorns that runs at what it hunts.' },
  molt_frigate:    { faction: 'molt', cls: 'frigate', name: 'Thorn', L: 146, W: 25, H: 22, speed: 120, accel: 28, turn: 28, hull: 1900, armour: { rating: 0, wear: 1 }, shield: 0,
                     guns: [['spines', 1], ['spines', 2], ['pd', 3]], parts: [P('engine', 320, -1, -0.05, -0.1), P('launcher', 180, 0.1, 0.82, -0.03), P('launcher', 180, 0.07, -0.92, -0.02), P('pd', 100, -0.3, 0.03, 0.75)],
                     cost: 360, ability: 'spores', role: 'A twisted spindle of thorns, spine launchers on its flanks.' },
  molt_destroyer:  { faction: 'molt', cls: 'destroyer', name: 'Bramble', L: 221, W: 46, H: 46, speed: 100, accel: 22, turn: 21, hull: 3600, armour: { rating: 0, wear: 1 }, shield: 0,
                     guns: [['spines', 2], ['spines', 3], ['pd', 4], ['pd', 5]],
                     parts: [P('engine', 480, -1.01, -0.02, -0.01), P('reactor', 520, -0.07, -0.02, -0.01), P('launcher', 260, 0.04, 0.89, 0.02), P('launcher', 260, 0.05, -0.99, -0.02), P('pd', 120, -0.37, 0.18, -0.18), P('pd', 120, -0.37, -0.19, 0.21)],
                     cost: 650, ability: 'spores', role: 'Two thorny stalks grown round each other behind one great ram.' },
  molt_cruiser:    { faction: 'molt', cls: 'cruiser', name: 'Briar', L: 337, W: 60, H: 50, speed: 64, accel: 13, turn: 11, hull: 9000, armour: { rating: 0, wear: 1 }, shield: 0,
                     guns: [['spines', 2], ['spines', 3], ['spines', 4], ['spines', 5], ['pd', 6], ['pd', 7], ['pd', 8]],
                     parts: [P('engine', 820, -1, -0.04, -0.09), P('reactor', 1000, -0.11, -0.04, -0.09), P('launcher', 360, 0.2, -0.07, 0.81), P('launcher', 360, 0.21, -0.08, -0.66), P('launcher', 360, 0.01, 0.91, -0.04), P('launcher', 360, 0.19, -0.77, 0.02),
                             P('pd', 140, 0.36, 0.26, 0.42), P('pd', 140, -0.48, 0.49, -0.75), P('pd', 140, -0.47, -0.59, 0.37), P('hangar', 520, -0.21, -0.86, -0.1)],
                     wings: [['molt_tick', 2]], cost: 1450, ability: 'spores', role: 'The great thorn: launchers all round, boarders from the growth on its flank.' },
  // (GC 0.99.9) the Molt's station defence: brood pods grown round the hive, each breeding boarders and spitting spines, wrapped
  // in their own smoke (no drive, but they breathe it)
  molt_pod:        { faction: 'molt', cls: 'platform', name: 'Brood Pod', L: 49, W: 41, H: 36, speed: 0, accel: 0, turn: 0, hull: 2400, armour: { rating: 0, wear: 1 }, shield: 0,
                     guns: [['spines', 1], ['pd', 2]], parts: [P('hangar', 500, -0.34, 0.05, 0.92), P('launcher', 260, 0.19, 0.98, 0.04), P('pd', 90, 0.11, -0.01, -1.01)],
                     wings: [['molt_tick', 1]], cost: 380, ability: null, platform: true, role: 'A brood pod grown round the hive: it breeds boarders and spits spines.' },
  molt_carrier:    { faction: 'molt', cls: 'carrier', name: 'Brood Mother', L: 319, W: 111, H: 92, speed: 52, accel: 10, turn: 9, hull: 9800, armour: { rating: 0, wear: 1 }, shield: 0,
                     guns: [['spines', 4], ['pd', 5], ['pd', 6], ['pd', 7]],
                     parts: [P('engine', 820, -1, -0.01, -0.08), P('hangar', 560, 0.16, -0.01, -0.77), P('hangar', 560, -0.25, -0.72, -0.49), P('hangar', 560, -0.25, 0.7, -0.49), P('launcher', 360, 0.43, -0.01, 0.6),
                             P('pd', 140, 0.32, 0.54, 0.34), P('pd', 140, -0.27, -0.43, 0.68), P('pd', 140, -0.27, 0.4, 0.66), P('reactor', 1100, -0.05, -0.01, -0.08)],
                     wings: [['molt_tick', 5]], cost: 1700, ability: 'spores', role: 'Swollen with brood sacs; boarding swarms pour out of them.' },
};

// ---------------------------------------------------------------- the small craft
// Flown in wings of `n`; they fight from their carrier and go back to it to rearm (a carrier with no hangar left can't
// take them back or put out more). torps: what a bomber carries before it must rearm.
export const CRAFT = {
  fed_fighter:   { faction: 'fed', name: 'Fighter wing', n: 6, L: 14, speed: 310, turn: 130, hp: 22, gun: 'gunCraft', hunts: ['craft', 'missile', 'torpedo'], role: 'Hunts bombers, drones and missiles.' },
  fed_bomber:    { faction: 'fed', name: 'Bomber wing', n: 6, L: 20, speed: 230, turn: 85, hp: 34, gun: 'gunCraft', torps: 1, torp: 'torpCraft', hunts: ['ship'], role: 'Carries torpedoes to big ships.' },
  foundry_drone: { faction: 'foundry', name: 'Drone swarm', n: 8, L: 8, speed: 290, turn: 150, hp: 14, gun: 'gunCraft', hunts: ['craft', 'missile', 'ship'], role: 'Cheap and many; they go for what is softest.' },
  // (GC 0.99.8) in the fight. A Molt tick does not shoot: it boards (BOARD); a brood ship breeds a lost one in `refill` seconds.
  talon_raider:  { faction: 'talon', name: 'Raider wing', n: 4, L: 16, speed: 340, turn: 140, hp: 20, gun: 'gunCraft', hunts: ['craft', 'ship'], role: 'Little crescents that strike and are gone.' },
  molt_tick:     { faction: 'molt', name: 'Boarding swarm', n: 8, L: 10, speed: 290, turn: 120, hp: 18, gun: 'gunCraft', hunts: ['ship'], board: true, refill: 24, role: 'They latch on and eat their way in.' },
};

// ---------------------------------------------------------------- abilities: one a class, on a cooldown
export const ABILITIES = {
  pdBoost:    { name: 'Point defence overdrive', for: 10, cool: 40, desc: 'Point defence fires twice as fast.' },
  salvo:      { name: 'Full salvo',              for: 0,  cool: 45, desc: 'Every missile cell fires now, whatever its reload.' },
  torpSpread: { name: 'Torpedo spread',          for: 0,  cool: 50, desc: 'Three torpedoes at once, fanned so point defence cannot take them all.' },
  flank:      { name: 'Flank speed',             for: 12, cool: 50, desc: 'Engines past their limit: half again as fast and quicker to turn.' },
  strike:     { name: 'Strike',                  for: 0,  cool: 30, desc: 'Every wing goes at one target.' },
  brace:      { name: 'Brace',                   for: 10, cool: 45, desc: 'Damage control at the plates: the armour wears half as fast.' },
  mainBattery: { name: 'Main battery',          for: 0,  cool: 45, desc: 'Every heavy gun and the keel driver fire now, whatever their reload.' },     // (GC 0.99.13) the battleship's
  overcharge: { name: 'Overcharge',              for: 0,  cool: 40, desc: 'The spinal driver fires now, at double damage.' },
  swarm:      { name: 'Swarm',                   for: 0,  cool: 35, desc: 'Every drone swarm goes at one target.' },
  spores:     { name: 'Spore burst',             for: 0,  cool: 30, desc: 'A great cloud of spore smoke round the ship, at once.' },     // (GC 0.99.8) the Molt's
};

// ---------------------------------------------------------------- the battle
export const BATTLE = {
  dt: 1 / 30,             // the simulation's fixed step
  field: 14000,           // the field's width; the fight is fought in a box this wide, half as tall
  start: 9000,            // how far apart the fleets jump in (a little outside missile range: the approach is quick at 2x or 4x)
  jump: 15,               // seconds to spin up the jump drives and pull back
  quiet: 90,              // (GC 0.99.9) s: an AI side that has hurt no hull this long (after it first did) and has no station there pulls back
  raidStall: 20,          // (GC 0.99.9) s: a raid where nothing of the raiders' can still reach or hurt us this long, and they jump out
  raidTime: 360,          // (GC 0.99.9) s: a raid is a quick strike; by this the system's patrols are coming, and they jump out
  // (DIRECTION.md: "battles stay short (today's two to six minutes is the right length)") s: the length a battle is made for,
  // min to max (test/space.mjs fails a battle past max); past press every AI side closes in to finish it (js/space/ai.js)
  length: { min: 120, max: 360, press: 240 },
  decided: 2.5,           // a side worth this many times the other has the fight won: it closes in to finish it (and a side that never runs, beaten so, closes for one last blow)
  hitR: 0.42,             // a shell hits inside an ellipsoid this fraction of the ship's size
  partShare: 0.6,         // aimed at a part: this share of hits land on it
  stances: { close: 0.35, range: 0.75, away: 1.05 },      // the distance kept, as a fraction of the ship's longest gun
  formations: ['wall', 'wedge', 'sphere', 'screen'],
};

// (GC 0.99.9) wrecks as cover (js/space/wrecks.js): a ship this long or more breaks, breakAt seconds after it is killed, into great
// pieces drifting apart at sep metres a second (slowing by drag a second); each piece stops what is fired through it inside a sphere
// of `cover` times its biggest size (a whole wreck: its own hull)
export const WRECK = { minL: 150, breakAt: 1.32, sep: [2.5, 6], drag: 0.025, cover: 0.42 };

// ---------------------------------------------------------------- (GC 0.99.6) stations with a model of their own
// A station of ours is built from the station game's own parts (js/space/station.js). The Foundry's has a model, made like the
// ships' (tools/blender/space.py, to these sizes and part positions): a cross of girders round a bare reactor, a heavy armour
// block toward the enemy, gun citadels above and below, drone hives under its arms, radiators, thrusters that keep it in place,
// a docking cradle astern. It cannot move. Its hull is scaled by its level when the battle is made (0.55 + 0.15 a level).
export const STATIONS = {
  foundry_station: { faction: 'foundry', cls: 'station', name: 'Foundry Station', L: 280, W: 200, H: 200, speed: 0, accel: 0, turn: 0, hull: 26000, armour: { rating: 0.72, wear: 6500 }, shield: 0,
                     guns: [['artillery', 1], ['artillery', 2], ['mdHeavy', 3], ['mdHeavy', 4], ['mdHeavy', 5], ['mdHeavy', 6], ['mdHeavy', 7], ['pd', 8], ['pd', 9], ['pd', 10], ['pd', 11]],
                     parts: [P('power', 1400, 0, 0, 0), P('artillery', 900, 0.82, 0, 0.5), P('artillery', 900, 0.82, 0, -0.5), P('turret', 700, 0.25, 0, 0.85), P('turret', 700, 0.25, 0, -0.85), P('turret', 700, 0, 0.95, 0), P('turret', 700, 0, -0.95, 0), P('turret', 700, -0.45, 0, 0.8),
                             P('pd', 220, 0.6, 0.55, 0.55), P('pd', 220, 0.6, -0.55, 0.55), P('pd', 220, -0.6, 0.55, -0.55), P('pd', 220, -0.6, -0.55, -0.55), P('hangar', 900, 0, 0.5, -0.4), P('hangar', 900, 0, -0.5, -0.4), P('dock', 700, -0.85, 0, 0), P('power', 1000, -0.3, 0, 0)],
                     wings: [['foundry_drone', 4]], cost: 4000, ability: 'swarm', station: true, role: 'A Foundry station: a fortress of slab and girder. It cannot move; it can be broken.' },
  // (GC 0.99.7) the Talon's and the Molt's, in their ships' styles (GC 0.99.8: in the fight, as the Foundry's: their hull by level).
  // The Talon's: an old empire's spire with three crescents round it, horns out; a shield crown on each (a strong shield: knock
  // the crowns out), beam turrets and nodes all round, a raider bay, thrusters that hold it in place.
  talon_station: { faction: 'talon', cls: 'station', name: 'Talon Spire', L: 196, W: 222, H: 222, speed: 0, accel: 0, turn: 0, hull: 16000, armour: { rating: 0.25, wear: 3000 }, shield: 9000,
                   guns: [['beam', 4], ['beam', 5], ['beam', 6], ['beam', 7], ['beam', 8], ['beam', 9], ['pd', 10], ['pd', 11], ['pd', 12], ['pd', 13]],
                   parts: [P('power', 1100, -0.07, 0, 0.11), P('shieldgen', 800, 0.1, 0, -0.06), P('shieldgen', 800, -0.47, -0.07, -0.06), P('shieldgen', 800, 0.06, 0.34, -0.06),
                           P('turret', 600, 0.36, 0.4, -0.07), P('turret', 600, 0.36, -0.4, -0.16), P('turret', 600, 0.11, -0.53, -0.07), P('turret', 600, -0.67, -0.13, -0.16), P('turret', 600, -0.67, 0.13, -0.07), P('turret', 600, 0.11, 0.53, -0.16),
                           P('pd', 200, 0.78, 0.45, -0.1), P('pd', 200, 0.78, -0.45, -0.1), P('pd', 200, -0.93, -0.42, -0.1), P('pd', 200, -0.93, 0.42, -0.1), P('hangar', 800, 0.07, 0, 0.26), P('power', 900, -0.07, 0, -0.39)],
                   wings: [['talon_raider', 3]], cost: 3800, ability: null, station: true, role: 'A Talon spire: crescents round an old tower, behind a shield that takes a fleet to break.' },
  // The Molt's: a hive grown from a great thorny heart, four twisted stalks round it like a crown, brood sacs at its base, spine
  // launchers and spine clusters all over, siphons that hold it where it is, tendrils hanging below.
  molt_station: { faction: 'molt', cls: 'station', name: 'Molt Hive', L: 135, W: 135, H: 230, speed: 0, accel: 0, turn: 0, hull: 30000, armour: { rating: 0, wear: 1 }, shield: 0,
                  guns: [['spines', 1], ['spines', 2], ['spines', 3], ['spines', 4], ['spines', 5], ['spines', 6], ['spines', 7], ['pd', 8], ['pd', 9], ['pd', 10], ['pd', 11]],
                  parts: [P('power', 1600, 0, 0, 0.11), P('launcher', 600, -0.57, 0.34, -0.04), P('launcher', 600, 0.35, 0.54, -0.09), P('launcher', 600, -0.36, -0.54, 0.01), P('launcher', 600, 0.64, -0.45, -0.04), P('launcher', 600, -0.1, 0.62, 0.36), P('launcher', 600, 0.14, -0.45, 0.36), P('launcher', 600, -0.2, 0.14, 0.76),
                          P('pd', 200, -0.11, 0.61, 0.21), P('pd', 200, 0.67, 0.16, 0.21), P('pd', 200, 0.15, -0.5, 0.24), P('pd', 200, -0.55, -0.06, 0.24), P('hangar', 900, -0.41, 0.23, -0.51), P('hangar', 900, 0.42, 0.2, -0.49), P('hangar', 900, -0.02, -0.46, -0.52), P('power', 1100, 0, 0, -0.84)],
                  wings: [['molt_tick', 6]], cost: 3600, ability: null, station: true, role: 'A Molt hive: a heart of thorns that breeds boarders. Nothing on it is armour; all of it is alive.' },
};

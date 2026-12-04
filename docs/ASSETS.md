# Assets: one model for one thing

The register of every model in the game: what makes it, and which games use it. Started 30 November 2026, because the
games were starting to grow models of their own for the same thing (Ramzies: "my main worry is creating assets that
aren't shared"). The rule is the vision hub's call 8 (docs/vision/README.md): **one model for one thing, across all five
games**. Each ship is one model on the map, in the space battle and in the station's yard; the ground fight's dropship,
pod, trooper and field kit are FOB Commander's.

## The rules

1. **Look here before making a model.** If the thing exists, use it (or improve it, for every game at once). If it
   doesn't, add its row here in the same change that adds the model.
2. **Every model is made by a script in tools/blender/** (headless Blender, never by hand in the open scene), exported
   to assets/models/ in the game's own format, so it can be rebuilt and restyled in one place.
3. **Materials are named so the renderer knows them** (js/surface.js kindOf; lights named to glow, js/space/view.js).
4. **A model serves a thing, not a game.** Name it for what it is (a Foundry cruiser, a trooper), not for where it is
   used first.

## The realism checklist (every model in space, before it lands)

From the agreed vision guides (docs/vision/space-battle.md section 4, station.md pillar 3, the hub's calls 2 and 10):
"think the Expanse series", hard realistic science fiction, **no gravity magic**. Ramzies, 30 November 2026: "I have a bad
feeling we're working on things that don't match the new direction, especially when it comes to the Expanse style
realism in the models." So no space model lands on main until its renders have been checked against this list and shown
to Ramzies.

1. **Built round a real drive.** The drive at the stern, its bell and tanks visible; thrust runs the length of the ship.
2. **Crewed ships are thrust towers.** The drive is the floor: decks stacked across the ship toward it, like a tower lying
   on its side (rows of windows run across the hull, not along a "deck"). No deck that is "up", no bridge on top, no naval
   superstructure. Big ships tall and long, not flat. (The Foundry has no crew: no decks, no windows at all, and no grid
   of lights that reads as windows.)
3. **Heat has to go somewhere.** Radiator panels or fins, glowing dull red when hot.
4. **Guns all round the hull**, top, belly, flanks and corners, each mount facing its own way; point defence at the
   corners. Never a row of guns down a centre line.
5. **No wings, fins or tails on anything that only flies in space.** A craft that also flies in air (the strike craft) may
   have a lifting body, but its space role must still read: thrusters, not control surfaces.
6. **No spin rings on warships.** Stations: zero g is the rule, only what spins has gravity: rings or drums turning on
   bearings where they meet the still spine; quarters in spin, work anywhere.
7. **Matte, functional, worn, believable at size.** Painted plate over darker seams, hatches, thruster blocks, warning
   stencils, windows a person could stand behind; emission only where there is light. The Federation in realistic
   greys with your livery as bands, names and emblem only; the Foundry in red iron, black slab and furnace orange.

**Where today's space models stand (30 November 2026):** the Federation's ships pass, rebuilt as "keel and frame" from
Ramzies' picks D and E on their redesign board (tools/blender/space_fed.py; renders to Ramzies first); the fighter and
bomber fail 5 (wings and tail fins; to be remade as lifting bodies with thrusters, as they now fly the ground strikes too); the Foundry
in direction E passes, except the Drone Tender's launch tubes, whose grid of lights reads as windows (2); the station
passes 6 (its rings and drums turn, 0.99.7) and, from 0.99.12, wears the look below on its parts (7).

## Each side's design language, everywhere

Ramzies, 30 November 2026: "we should make sure that buildings, space stations and ground troops match the new design
language." A side's look is one look in every game: its ships, its stations, its buildings and posts, its ground troops,
its vehicles and its props are built from the same shapes, materials, palette and lights, so a side reads the same on
the map, in orbit, on the ground and at the base.

- **The Federation (you):** the Expanse's hardware with Cyberpunk 2077's people (call 14). Hulls and hardware as "keel and
  frame" (Ramzies' D and E, 30 November 2026: "Number d and number e look best. Remember to keep in the expanse style
  mechanics"): an armoured bow cap and a plated fore block banded by armour rings with the keel (gun or magazine) under it,
  an open girder frame carrying tanks, reactor and radiators, the crew in round pale drums that do not spin; realistic
  greys, worn plate, darker seams, your livery as lit bands, numbers and emblem; on the ground and in the base, full Cyberpunk 2077 where people live (neon, holo-adverts, corporate branding, chrome cyberware on the
  Vanguards). FOB Commander's buildings are "cyberpunk military prefab" (call 2).
- **The Foundry:** direction E, "spine and blocks": exposed girder spines with red-iron and black slab blocks hung on
  them, the heaviest at the front, bare reactors, furnace-orange radiators and vents, amber lamps, rust only as
  weathering; no windows, no crew, sensor-heavy and precise.
- **The Talon:** relic predators (call 4), direction C, "Crescent" (Ramzies' pick from their board: a swept crescent blade, horns forward, the hull riding on its back): bronze, verdigris and old patched plate,
  worn stone and old leather on the ground; violet only for shields, beams and relic tech.
- **The Molt:** grown, not built (call 10), direction E, "Thorn" (Ramzies' pick from their board: a twisted spindle, spiral ridges lit in the grooves, raked thorns, a bone ram, frayed tendrils): wet chitin, bone, dark green-brown,
  sickly green bioluminescence, sacs and spines, spore smoke; no two alike.

**Where it doesn't match yet (30 November 2026, after 0.99.9):**
- *The Foundry:* matches everywhere: ships, station, ground troops, buildings, posts, jammer and dropship (direction E).
- *The Molt:* matches everywhere: ships, station, its six ground troops, its ten buildings and posts, and its loose props
  (the spore towers' fallback, the growths on a world it holds, the capital's walls) (the thorn). It has no dropship: it
  comes up through its burrows.
- *The Talon:* matches on the ground: its six ground troops, its buildings, posts, jammer, ruins and dropship (the
  crescent), as its ships and station; its mothership in the ground fight is its carrier (below).
- *The Federation:* the fleet is "keel and frame" and the station has its real paints and turning rims. The troops
  (`soldier`, `vanguard`) are made over for call 14 (1 December 2026, people.py): the soldier a corporate security trooper
  (a wraparound visor with a lit slit, a respirator with lit filters, a high collar, a lit ID strip, the company's patch on
  both shoulders, a power pack with lit cells), the Vanguard with its chrome (a chrome jaw, a chrome right arm with a lit
  seam, lit ports in the neck, lit seams down the chest and back, a lit visor slit); both rifles with lit sights. FOB's
  buildings are still to be checked against call 14's Cyberpunk on the ground. Lit parts are bright colour, not light: they
  do not glow at night yet (js/surface.js has no kind for a light that shines).
- *The Federation's station, its look (0.99.12, `tools/blender/station.py`; station.md section 4 and item 10):* the parts
  keep the station game's own shapes (every join and size as it builds them) and wear the fleet's hardware over them, each
  surface a material of its own so a game can dress it: bare aluminium armour rings round the modules and along the spine
  (the keel and frame's banded blocks), rails on the box modules' edges and frames round the wings (`s_alu`); gold foil
  on the modules people live in, silver on stores, tanks and works (`s_foil`, `s_foil2`); rows of windows where the
  game has not lit its own (`s_window`); red and green running lights (`s_light`, `s_light2`); hazard yellow and black
  round docks, airlocks, hangar mouths, the drydock's slip and the reactor (`s_hazard`, its stripes the texture's); solar
  cells (`s_solar`, a cell a texture repeat); ribbed radiator panels (`s_radiator`); girder bracing on the trusses, racks, drydock and pylon
  (`s_truss`); seams across the big boxes and the hangars' walls (`s_seam`). The livery stays on its bands (`s_trim`).
  Every outside surface has its own texture coordinates for scanned plate, foil and glass (`uv`, `uvmin`, `uvsize` in each
  model: round things wrapped, boxes face by face, one repeat every 2 units as the game's own skin; the hazard paint a yellow
  and a black stripe every 0.4 units; a solar cell a repeat; windows and lights 0..1; js/model3d.js roleGeos gives every
  role's geometry its `uv`). Every part has a far form (`lod`); the pack has no colour a triangle (its games dress each
  role). 3.0 MB, with the coordinates and far forms (1.4 before the look). The fleet battle draws all of it; the station
  game draws its roles as before until it dresses the new ones (the war map session; what it needs is in
  tools/blender/station.py's head). The types' new parts (the war map session's names): the Shipyard's slip is the
  `drydock`, now with a gantry over its bay (a hazard-painted crane beam), hazard paint at its mouth and base, floodlight
  masts (`s_flood`) and a cradle down its floor, and the cradle's place in the model (`nodes.slip_cradle`: the bay's centre,
  +x along it, and the room a hull has there, 14 x 3.6 x 4.2 units); `greatslip`, its level-5 great slip, the same twice as
  long (29 units of hull); `gundeck`, the Fortress's gun deck, an armoured octagon with longcore's length and spine joins,
  armour rings and seams, four gun ports on its flats (ring4(1.2, 1.6)) with a pad and hazard paint round each.
  `jumpgate`, the Harbour's jump gate (0.99.13): a join block and a braced pylon out along +x (the pylon's one port), a great
  ring past it about the docking ring's size and twice its depth, its axis across the pylon's line, sixteen emitter clamps
  round it and its inner face lit (`s_gate`, cyan while open). The
  station game adds `greatslip` and `gundeck` to its parts when it draws them (they have no code shapes: all their roles
  come from the model).

**Who does it:** the enemies' ground troops, buildings and posts, the ground fight session (its guide's item 7); ships
and stations, the fleet battle session; the Federation's troops and buildings, after those. Pictures of every model go
in the notes folder; a session decides by this file and the direction (DIRECTION.md, "How questions are settled").

## To merge (the duplicates found on 30 November 2026)

- **Warships: done for the Federation where the old ship was drawn** (one-model branch, 30 November 2026). The fleet's
  classes are read by class name through one loader, `js/fleet3d.js` (`fleetGeo('fed_cruiser')`: the hull with its turrets
  where `sp_parts.json` puts them), so a remade class comes into every game with no further change. The menu's war room
  shows the cruiser going by; the station's drydock takes whichever Federation classes fit its frame (by each class's
  size in `js/space/config.js`), at true size (today the corvette and the frigate). The menu's line-art picture of the
  war (`tools/lineart.js`, `assets/menu/art-war.png`) is drawn from a cruiser, a destroyer and a frigate; when the hulls
  are remade, redraw it with `python test/lineart.py war`. The ground fight draws no ship model (its gunship is the
  camera). Still to do: the old
  war room (`js/galaxy`) is the last thing that draws `ship_fed` and `ship_foundry`; they go when the new war map
  replaces it. **The Molt and the Talon have no space-battle ships yet: `ship_molt` and `ship_talon` stay until
  CAMPAIGN.md step 5.** The station's freighter has no model: it is the station's own container ship, built in code.
- **Strike craft: decided and done** (Ramzies, 30 November 2026: the carrier's two wings, by job). The ground fight's
  strafe, rockets and air call fly `sp_fed_fighter`; smoke, cluster, napalm, the heavy strike and the squadron fly
  `sp_fed_bomber` (`craft` in `js/ground/data/callin.js`); the station's Striker Hangar keeps bombers on its pads and
  launches one, and its Fighter Bay holds two fighters. `veh_striker` is retired (file removed, no longer built by
  vehicles.py).
- **The station in the space battle** (hub call 12): it must be the station game's own model (`station`, station.py),
  not a new one.
- **Transports and landers: each job has its one model** (done where no shape has to change, one-model branch).
  `veh_dropship` is the troop dropship everywhere: the ground fight's Infantry drops, FOB Commander's, the station's
  Dropship Bay (on its pad and leaving it). `veh_shuttle` is the shuttle that carries people: the ground fight's
  evacuation, and now the station's shuttles (they wore the dropship's model). `veh_uav` is the UAV in the ground fight
  and now from the station's Drone Bay. `sp_fed_transport` is the space battle's. **Still to do, with the remakes**
  (shapes are the builders' to change, tools/blender/):
  - *One look.* The dropship and the shuttle in the fleet's realistic greys with the livery as bands (today the
    dropship wears the uniform's colour and the shuttle is white and orange).
  - *The transport carries the dropships it lands.* Its builder (space.py) should place the berths and write them to
    `sp_parts.json`, so `js/fleet3d.js` can hang `veh_dropship` there by name in every game; nothing is to be placed by
    hand on a hull.
  - *The dropship in orbit.* It flies on ducted fans: dropped from a transport it needs thrusters that read
    (the realism checklist, 5).
  - *Sizes.* The station draws its shuttle and dropship about 25 m long, fitted to its berths; the ground fight draws
    them 16 m and 13 m. One true size each, when the station's docks are remade to its guide's scale.
- **The Talon's ships: one design** (settled 30 November 2026, decided by the direction). The ground fight's mothership (over the
  map, over the defence gun, its wreck, and the Talon host in its films) is their carrier, `sp_talon_carrier`, read by name
  (`js/ground/render/units3d.js` 'mom'; flat and in the films `js/ground/render/talonship.js`); the jellyfish is retired. Left:
  the old war room's `ship_talon` (a pale blade between two horns), until CAMPAIGN.md step 5.
- **Turrets: checked, nothing to merge** (one-model branch). Hull turrets (`sp_fed_turret`, `sp_foundry_turret`,
  `sp_foundry_artillery`, `sp_pd`, ...) are only ever on hulls, set from `sp_parts.json` by the one loader. The ground
  fight's Heavy Turret Nest and FOB Commander's Defence Turret are one model (`prop_post_mg` with its gun,
  `prop_post_mggun`); the ground fight's dropped sentry (`prop_aturret`) is a thing of its own; each enemy has its own
  turret (`prop_turret_bugs`, `_bots`, `_lizards`). One leftover: `prop_turret` (world.py), the enemy's turret from
  before each enemy had its own, drawn only for the moment before the enemy's own has loaded; it can be retired. The
  station's guns are parts of the station's own model (with the station in the space battle, later).

## The register

Generated from the code on 30 November 2026 (who names each file), then kept by hand. "space battle" models are loaded
by class name (`sp_<key>`, through `js/fleet3d.js` outside the space battle), so a scan cannot see them; COLLECTION
shows models on the menu. A shape built in code (js/orbit/parts.js `buildShip`, js/base/models.js, the ground fight's
stand-ins) is not a model: it shows only until the model's file has loaded, or where there is no model yet.


### People, buildings and the station

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `buildings` | base.py (packed) | ground fight, FOB Commander, COLLECTION |
| `citizen_a` | people.py | ground fight, FOB Commander, station |
| `citizen_b` | people.py | ground fight, FOB Commander, station |
| `citizen_c` | people.py | ground fight, FOB Commander, station |
| `crew` | people.py | ground fight, FOB Commander, station, war room |
| `engineer` | people.py | ground fight, FOB Commander, station |
| `inspector` | people.py | ground fight, FOB Commander, station, war room |
| `medic` | people.py | ground fight, station, war room |
| `pilot` | people.py | ground fight, station, war room |
| `soldier` | people.py | ground fight, FOB Commander, station, war room |
| `station` | station.py (the look, 0.99.12) | ground fight, station, war room, COLLECTION, the fleet battle (our station) |
| `vanguard` | people.py | ground fight, FOB Commander, war room |

### Warships (old)

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `ship_fed` | world.py | the old war room (js/galaxy); to go with it |
| `ship_foundry` | world.py | the old war room (js/galaxy); to go with it |
| `ship_molt` | world.py | the old war room (js/galaxy); kept until CAMPAIGN.md step 5 |
| `ship_talon` | world.py | the old war room (js/galaxy); kept until CAMPAIGN.md step 5 |

### Space battle

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `sp_fed_bomber` | space.py | space battle, ground fight (strikes), station (Striker Hangar) |
| `sp_fed_battleship` | space.py (space_fed.py; 0.99.13, the capital ship: keel and frame at its greatest, 420 m) | space battle; the war map's and the station's great slip, once their sessions draw it |
| `sp_fed_carrier` | space.py (space_fed.py) | space battle, war map (small, the fleet's biggest ship) |
| `sp_fed_corvette` | space.py (space_fed.py) | space battle, station (drydock), war map (small, the fleet's biggest ship) |
| `sp_fed_cruiser` | space.py (space_fed.py) | space battle, menu (the war room, the war's line art), war map (small, the fleet's biggest ship) |
| `sp_fed_destroyer` | space.py (space_fed.py) | space battle, menu (the war's line art), war map (small, the fleet's biggest ship) |
| `sp_fed_fighter` | space.py | space battle, ground fight (strikes), station (Fighter Bay) |
| `sp_fed_frigate` | space.py (space_fed.py) | space battle, station (drydock), menu (the war's line art), war map (small, the fleet's biggest ship) |
| `sp_fed_platform` | space.py (space_fed.py) | space battle (the station's gun platforms, 0.99.9) |
| `sp_fed_vanguard_boat` | space.py (space_fed.py) | war map (the Vanguard team's own boat, 0.99.9: `fleetGeo('fed_vanguard_boat')`, js/fleet3d.js; not in the space battle) |
| `sp_foundry_gunblock` | space.py | space battle (the Foundry station's gun blocks, 0.99.9) |
| `sp_talon_pylon` | space.py (space_enemies.py) | space battle (the Talon spire's ward pylons, 0.99.9) |
| `sp_molt_pod` | space.py (space_enemies.py) | space battle (the Molt hive's brood pods, 0.99.9) |
| `sp_fed_transport` | space.py (space_fed.py) | space battle, war map (small, the fleet's biggest ship) |
| `sp_fed_turret` | space.py | space battle |
| `sp_fed_turret_light` | space.py | space battle |
| `sp_foundry_artillery` | space.py | space battle |
| `sp_foundry_carrier` | space.py | space battle, war map (small, the fleet's biggest ship) |
| `sp_foundry_corvette` | space.py | space battle, war map (small, the fleet's biggest ship) |
| `sp_foundry_cruiser` | space.py | space battle, war map (small, the fleet's biggest ship) |
| `sp_foundry_station` | space.py (config.js STATIONS) | space battle: the Foundry's station, fixed, its parts as targets (0.99.6; renders to Ramzies first) |
| `sp_foundry_destroyer` | space.py | space battle, war map (small, the fleet's biggest ship) |
| `sp_foundry_drone` | space.py | space battle |
| `sp_foundry_frigate` | space.py | space battle, war map (small, the fleet's biggest ship) |
| `sp_foundry_turret` | space.py | space battle |
| `sp_molt_carrier` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_molt_corvette` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_molt_cruiser` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_molt_destroyer` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_molt_frigate` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_molt_station` | space.py (space_enemies.py, config.js STATIONS) | space battle: the Molt's hive, fixed, its parts as targets; models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_molt_tick` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_pd` | space.py | space battle |
| `sp_talon_carrier` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_corvette` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_cruiser` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_destroyer` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_frigate` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_pd` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_raider` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_station` | space.py (space_enemies.py, config.js STATIONS) | space battle: the Talon's spire, fixed, its parts as targets; models first, not in the fight yet (0.99.7; renders to Ramzies first) |
| `sp_talon_turret` | space.py (space_enemies.py) | space battle: models first, not in the fight yet (0.99.7; renders to Ramzies first) |

### Vehicles and craft

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `veh_drone` | vehicles.py | ground fight |
| `veh_dropship` | vehicles.py | ground fight, FOB Commander, station |
| `veh_lrv` | vehicles.py | ground fight, FOB Commander |
| `veh_mech` | vehicles.py | ground fight |
| `veh_shuttle` | vehicles.py | ground fight, station, COLLECTION |
| `veh_uav` | vehicles.py | ground fight, station |

### Enemy dropships

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `drop_foundry` | craft.py | ground fight, FOB Commander |
| `drop_talon` | craft.py | ground fight, FOB Commander |

### The Molt

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `molt_H` | molt.py | ground fight, COLLECTION |
| `molt_L` | molt.py | ground fight, COLLECTION |
| `molt_M` | molt.py | ground fight, COLLECTION |
| `molt_elder` | molt_more.py | ground fight, COLLECTION |
| `molt_flier` | molt_flier.py (0.99.13, to the ground session's spec: the thorn on two pairs of membrane wings, a 1.6 m body, 2.8 m across; stand (hovering), w0..w7 (a wing beat), atk (the dive), dead, perch; fit 2.826) | ground fight (the Molt's fliers, `'bugs:fly'`) |
| `molt_leaper` | molt_more.py | ground fight, FOB Commander, COLLECTION |
| `molt_shellback` | molt_more.py | ground fight, COLLECTION |

### The Foundry

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `foundry_H` | foundry.py | ground fight, COLLECTION |
| `foundry_L` | foundry.py | ground fight, COLLECTION |
| `foundry_M` | foundry.py | ground fight, COLLECTION |
| `foundry_foreman` | foundry_more.py | ground fight, COLLECTION |
| `foundry_rocketeer` | foundry_more.py | ground fight, FOB Commander, COLLECTION |
| `foundry_siege` | foundry_more.py | ground fight, COLLECTION |

### The Talon

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `talon_H` | talon.py | ground fight, COLLECTION |
| `talon_L` | talon.py | ground fight, COLLECTION |
| `talon_M` | talon.py | ground fight, COLLECTION |
| `talon_bombardier` | talon_more.py | ground fight, FOB Commander, COLLECTION |
| `talon_herd` | talon_more.py | ground fight, COLLECTION |
| `talon_thunder` | talon_more.py | ground fight, COLLECTION |

### Props and field kit

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `prop_aturret` | world.py | ground fight |
| `prop_banner` | world.py | ground fight |
| `prop_bridge` | vehicles.py | ground fight |
| `prop_bughole` | world.py | ground fight |
| `prop_camp` | enemy.py, world.py | ground fight |
| `prop_cannon` | enemy.py, world.py | ground fight, COLLECTION |
| `prop_cover0` | vehicles.py | ground fight, FOB Commander |
| `prop_cover1` | vehicles.py | ground fight, FOB Commander |
| `prop_cover2` | vehicles.py | ground fight, FOB Commander |
| `prop_crate` | world.py | ground fight |
| `prop_crater` | world.py | ground fight |
| `prop_fab` | enemy.py, world.py | ground fight, COLLECTION |
| `prop_flag` | world.py | ground fight |
| `prop_fortwall` | world.py | ground fight, FOB Commander |
| `prop_hesco` | works.py | ground fight, FOB Commander |
| `prop_hive` | enemy.py, world.py | ground fight |
| `prop_lz` | vehicles.py | ground fight |
| `prop_mine` | vehicles.py | ground fight |
| `prop_node` | enemy.py, world.py | ground fight |
| `prop_pillar` | world.py | ground fight, COLLECTION |
| `prop_post_arty` | fleet.py, world.py | ground fight, COLLECTION |
| `prop_post_lookout` | fleet.py, world.py | ground fight, FOB Commander, COLLECTION |
| `prop_post_mg` | fleet.py, world.py | ground fight, FOB Commander, COLLECTION |
| `prop_post_mggun` | fleet.py, world.py | ground fight, FOB Commander |
| `prop_post_sam` | fleet.py, world.py | ground fight |
| `prop_post_tower` | fleet.py, world.py | ground fight |
| `prop_ramp` | works.py | ground fight, FOB Commander |
| `prop_rock` | world.py | ground fight, COLLECTION |
| `prop_rock_b` | world.py | ground fight |
| `prop_rock_spire` | world.py | ground fight, COLLECTION |
| `prop_ruin_bugs` | world.py | ground fight |
| `prop_ruin_lizards` | world.py | ground fight |
| `prop_shieldgen` | vehicles.py | ground fight, FOB Commander, COLLECTION |
| `prop_shroom` | world.py | ground fight |
| `prop_shroom_glow` | world.py | ground fight |
| `prop_slab_corner` | works.py | ground fight, FOB Commander |
| `prop_slab_side` | works.py | ground fight, FOB Commander |
| `prop_slab_top_a` | works.py | ground fight, FOB Commander |
| `prop_slab_top_b` | works.py | ground fight, FOB Commander |
| `prop_slab_top_c` | works.py | ground fight, FOB Commander |
| `prop_slab_top_d` | works.py | ground fight, FOB Commander |
| `prop_spire` | world.py | ground fight |
| `prop_totem` | world.py | ground fight |
| `prop_tree_cactus` | world.py | ground fight, COLLECTION |
| `prop_tree_dead` | world.py | ground fight |
| `prop_tree_jungle` | world.py | ground fight, COLLECTION |
| `prop_tree_leaf` | world.py | ground fight, COLLECTION |
| `prop_tree_pine` | world.py | ground fight, COLLECTION |
| `prop_trench` | vehicles.py | ground fight, FOB Commander |
| `prop_turret` | world.py | ground fight (only until the enemy's own turret has loaded; can be retired) |
| `prop_turret_bots` | enemy.py | ground fight |
| `prop_turret_bugs` | enemy.py | ground fight |
| `prop_turret_lizards` | enemy.py | ground fight |
| `prop_up_bags` | world.py | ground fight |
| `prop_up_flag` | world.py | ground fight |
| `prop_up_kit` | world.py | ground fight |
| `prop_up_plates` | world.py | ground fight |
| `prop_wire` | fleet.py, vehicles.py | ground fight, FOB Commander |
| `prop_worksite` | vehicles.py | ground fight |

### Sites (ground fight)

| Model | Made by (tools/blender/) | Used by |
|---|---|---|
| `poi_battery_bots` | enemy.py | ground fight |
| `poi_battery_bugs` | enemy.py | ground fight |
| `poi_battery_lizards` | enemy.py | ground fight |
| `poi_broadcast` | sites.py | ground fight |
| `poi_broadcast_bots` | enemy.py | ground fight |
| `poi_broadcast_bugs` | enemy.py | ground fight |
| `poi_broadcast_lizards` | enemy.py | ground fight |
| `poi_cache` | sites.py | ground fight |
| `poi_cache_bots` | enemy.py | ground fight |
| `poi_cache_bugs` | enemy.py | ground fight |
| `poi_cache_lizards` | enemy.py | ground fight |
| `poi_relay` | sites.py | ground fight |
| `poi_relay_bots` | enemy.py | ground fight |
| `poi_relay_bugs` | enemy.py | ground fight |
| `poi_relay_lizards` | enemy.py | ground fight |
| `poi_spore` | sites.py | ground fight |
| `side_jam_bots` | sites.py | ground fight |
| `side_jam_bugs` | sites.py | ground fight |
| `side_jam_lizards` | sites.py | ground fight |
| `side_radio` | sites.py | ground fight |
| `side_redoubt` | sites.py | ground fight |
| `site_charge` | sites.py | ground fight |
| `site_crash` | sites.py | ground fight, COLLECTION |
| `site_derrick` | sites.py | ground fight, COLLECTION |
| `site_pad` | fleet.py, sites.py | ground fight, FOB Commander, COLLECTION |
| `site_silo` | sites.py | ground fight, FOB Commander, COLLECTION |
| `site_uplink` | fleet.py | ground fight |
| `site_wreck` | sites.py | ground fight |

Also: `index.json` (the list the ground fight preloads) and `sp_parts.json` (each space-battle ship's parts as built, from space.py).

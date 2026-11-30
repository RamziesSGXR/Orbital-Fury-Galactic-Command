# FOB Commander: vision guide

Status: agreed 30 November 2026 · Chat: the FOB Commander vision chat · Checked against DIRECTION.md, CAMPAIGN.md on 30 November 2026

Worked out with Ramzies on 29 and 30 November 2026. Where something is still a proposal it says **(proposal)**; the
cross-game calls in section 6 wait on the other guides and the hub.

## 1. In one breath
- **Alone, from PLAY:** found a forward base on a hostile world, claim the sites on its land, build the base out to
  work and guard them, and hold it, wall by wall, against what the world throws at it.
- **In the war:** your base on one of your worlds, and the moment the enemy lands there: the wave is their landing, and
  whether the base holds decides whether the world's ground holds.
- **The feeling:** claim it, build it, hold it. How hard that is depends on the world: one that is pacified (only its
  wildlife and the land against you), one that isn't (an enemy still out on the land), or one under attack (landings).

## 2. Pillars

1. **Build it to hold it.** Running the base is how you make it hold. Everything it makes ends up at the wall:
   troopers on the walkway, power for the turrets and the dome, ammunition, supplies to patch a breach. *In play:* in a
   wave, every weak part of the base shows (a power cut drops the dome, a turret out of ammunition falls silent), and so
   does every strong one.
2. **Hardpoints that matter.** The land decides the base: its sites (an ore deposit, a biofuel seep, a ridge, a
   crossing, a ruin) are claimed, or taken from whoever holds them, and the strongpoints you place (bunkers,
   emplacements, towers at the choke points and on the high ground) decide the wave. In the war a world's sites are its
   ground slots. *In play:* a base's layout is a map of choices about the land, and losing a site hurts.
3. **Buildings with a job, shown not told.** The Age of Empires feel without driving units: nobody is commanded
   directly; every building does one clear thing you can see, and you command by what you build and where. The base
   itself is the picture (lenses, marks, money rising off where it is made, troopers running to their posts), not
   pages of text. *In play:* you can tell what a building is for by looking at it, and what the base is short of by
   looking at the base.
4. **The world sets the fight.** Pacified, not pacified, under attack: the world's situation is the difficulty and the
   mood. Wildlife and the land press on a pacified world; an enemy holds sites and raids from the land on one that
   isn't; landings come from orbit on one under attack. *In play:* two bases on two worlds feel like two different
   games.
5. **A neon fortress on real ground.** "Think if Cyberpunk 2077 went to war on a planetary scale" (Ramzies), in
   sci-fi realism: military prefab built hard and fast, worn by a corporate army, lit like a city at night, on
   photoscanned ground under a real sky. *In play:* a screenshot of the base at night could be a still from a film.

## 3. What it is not
- **Not an RTS you micro.** No selecting soldiers or workers; people take their posts and do their jobs themselves.
- **Not a city builder for its own sake.** No growth by itself; no mess halls, latrines or daily reviews (30 November):
  housing and the walk to work are the only daily life kept.
- **Not a trading game.** No market, offers from other bases, loans or debt.
- **Not a publicity game.** No footage, show buildings, ratings, inspections or rank among rival bases (DIRECTION.md,
  the pivot). The satire stays in the writing and the look: the commanding officer's voice, the propaganda screens,
  the burger chains, the Bureau.
- **Not tower defence on rails.** No fixed paths or mazes; the enemy comes from the side warned of (or out of the land)
  and takes the cheapest way to the command post, each enemy its own way.
- **Not another game's job.** Taking a world is the ground fight's; fleets are the space battle's; research and
  clearance are the war map's.
- **Not a cartoon, not an old war.** No toy colours or blocky boxes; no timber towers or tripod guns (0.64).

## 4. The look
- **Camera and framing.** A high three-quarter view, close enough to see people at work, far enough to see a whole
  wall; turning and zooming freely; the flat map view for planning. The land past the wall matters now (sites,
  wildlife, the enemy's ground), so the view pulls back further than today's base needs. In a wave, a key jumps to the
  side under attack.
- **Light and time of day.** A day is twelve minutes at 1×, lit from a real sky (0.92.3) with contact shadows (0.95).
  Day is grit: hard sun on dust and concrete, the neon off or faint. Night is the base's own light, and its best look:
  cyan light strips, lit screens and signs, sodium floodlights, wall lamps, searchlights sweeping the ground outside,
  alarms in red. Night is also when it is hardest to hold.
- **Palette** (shown 30 November; hex as drawn, to be matched in Blender):
  - *The land:* the world's own scanned ground (sand, steppe, snow, jungle, burnt).
  - *The base, by day:* weathered concrete `#9a958b`, olive drab `#5e6150`, gunmetal plate `#3b4045`, hazard yellow
    `#e8b923` on edges, rails and markings; dust `#b59c7c` over everything low.
  - *The base, by night:* cyan light strips `#5ad6e8`, screens and signs in the livery's colours (teal `#2fb3a6` for the
    default livery), sodium lamps `#ffb35c`, alarm red `#e04a3a`; the shield dome in the cyan.
  - *The enemies:* their own (DIRECTION.md, 0.67): the Molt's banded chitin and glowing sacs, the Foundry's rust-red
    riveted iron, the Talon's violet hide on bone and crystal. Our rust stays a weathering, never a colour, so the base
    never reads as the Foundry's.
- **Materials and detail (the realism order).** Scanned concrete for foundations and walls first; then painted steel
  with chips and rust, canvas, gravel, cable runs; dirt and wear where people and trucks go. Every building its own
  texture layout and a far form (DIRECTION.md item 17). The cyberpunk is added on hard things, not painted on: light
  strips set into the plate, screens bolted to prefab, signs on masts, cables strung between.
- **Scale and silhouette.** Low and spread out, one or two storeys, with the tall things telling you where you are:
  the command post, the comms mast, lookouts, floodlight towers, the signs. The slot buildings on their sites are the
  biggest and most lit things in their part of the base; defences read at a glance (darker plate, hazard edges).
- **Effects.** Welding sparks on what is going up (0.86); tracers from the wall, muzzle flashes, impacts rippling the
  dome; dust kicked up by dropships; smoke from what burns; breaches left as rubble; screens that flicker when the power
  drops; later, weather and fog (DIRECTION.md item 22).
- **Interface: leaner** (30 November). The base fills the screen. A slim top bar (the base, its stocks, the next
  landing's clock); one feed line at a time; the task board appears only when something is waiting; the lenses open
  from keys (and the top bar), one at a time on the right; the build bar is a few words that open small cards, not
  thirteen tabs of cards (a first cut: BUILD, DEFEND, LIVE, MAKE, POWER, PACIFY). In a wave the build bar folds into
  the strikes and quick fixes (repair, wall, turret, power to the dome), with the wave bar across the top and the
  hardpoints listed. Laid out for a laptop at 1280 x 720 and up; mouse and keyboard first, touch as well, nothing only
  on hover, the main actions on keys. Type: today's condensed capitals for labels and big numbers.
- **References, in words:** *Cyberpunk 2077* gone to war on a planetary scale (Ramzies): its corporate armies, neon on
  hard surfaces, screens and signage everywhere, by night. A modern forward operating base a century and a half on:
  barrier baskets, concrete T-walls, containers, prefab huts, gravel, floodlights. *Aliens*: the prefab colony and the
  marines' worn, practical kit. *Starship Troopers*: the outpost on the bug world, the wall against the swarm. The
  night-time citadel builder of Ramzies' clip: the blueprints and the light (0.86). Never their names in the game.
- **Today against the target:**
  - *On vision:* the scanned land and rocks (0.92), the real sky and contact shadows (0.95), the field kit's dark plate,
    hazard stripes and cyan strips (0.64), the walls with walkways, lamps, banners and searchlights
    ([0.96](../../test/shots/0.96-walls.png)), the waves ([0.97](../../test/shots/0.97-waves.png)) and the dome
    ([0.98](../../test/shots/0.98-shields.png)), the blueprints and sparks (0.86, 0.87), the lenses and marks (0.85).
  - *Off:* the buildings themselves are still plain boxes in flat colour
    ([Blender line-up](img/fob-commander/today-buildings-blender.png)), and they are most of what a grown base shows
    ([PLAY picture](../../assets/menu/play-base.jpg)); no neon on them, no screens or signs. The land outside the wall
    is empty: no sites, no wildlife. The first minute is a bare plain with four paragraphs of feed over it and thirteen
    build tabs below ([today](img/fob-commander/today-first-minute.jpg)); the build bar is a long row of cards
    ([defence](img/fob-commander/today-defence-bar.jpg)); the lenses are good but busy
    ([efficiency](img/fob-commander/today-efficiency-lens.jpg)); the top bar still shows OWED, the allocation and the
    rank among rival bases.

## 5. Sound and pace
- **The rhythm:** calm, the warning, the storm, the clean-up. Days of claiming and building at 1×, 2× or 4×, paused
  whenever you like; then the warning, the hours to get ready, the wave, the repairs.
- **A minute of building:** every building and vehicle makes its sound where it stands (js/base/audio.js): generators,
  trucks, drills, pumps; the PA with its cheerful announcements; the commanding officer on the feed; the world's
  wildlife out past the wall.
- **The warning:** a siren and the CO's call; the clock starts to matter.
- **A minute of a wave:** gunfire from the wall and the thump of turrets, the dome's hum and its cracks as it is hit,
  troopers calling out, each enemy its own sound (the Molt's skitter, the Foundry's servos, the Talon's calls), strikes
  coming down from orbit. Pause still works, to build, repair or call a strike.
- **Feedback for good play:** money rising off what earns; a site taken; troopers in place before the enemy reaches the
  wire; short walks from the bunks; a hold with no breach named as such in the report, and paid for.

## 6. How it connects
- **Its list in DIRECTION.md: agreed, with these changes.**
  - *Takes, also:* the world's situation (pacified, not pacified, under attack) and its sites, which are the world's
    ground slots on the map.
  - *Gives, made concrete:* the slot buildings on its sites (the world's ground slots), the troopers it trains as the
    war's troops, its credits into the one purse, the result of each wave, and the people evacuated from a lost base.
  - *Not played* (30 November): it builds by itself round its sites to a standard plan, more slowly than played (rule
    5); a base you have laid out keeps your layout. A wave left mid-way is resolved from where it stands, not from the
    start (DIRECTION.md, the check: a losing wave can be escaped today).
- **The world's ground slots are sites on the land** (30 November; CAMPAIGN.md's open question). The world's size is
  how many sites it has. Each is a place out on the base's land (a deposit, a ridge, a crossing, a ruin); it is claimed,
  or taken from the enemy by an operation sent out or a strongpoint built in reach, then a slot building goes on it:
  Barracks (troops), Vehicle Bay (the vehicle factory), Ore Mine or Biofuel Extractor (credits, supplies, fuel), the
  lab (clearance; cross-game, below), turret battery and Shield Generator (defences). A deposit makes a mine pay more;
  high ground makes a defence stronger. What is built in a slot from the map stands on its site when the base is
  opened, and what is built on a site in the base fills the slot on the map: the same building, the same model.
  Everything else (walls, roads, housing, utilities, field works, strongpoints) lives only in the base and counts as its
  defence strength when an attack is resolved.
- **Arriving: the landing as the wave** (30 November). The map warns days ahead (*a Foundry fleet heading for Varo,
  landing in three days*). When it lands, the map pauses: **LANDING AT VARO: hold it, or resolve it.** Hold it, and the
  base opens at the map's hour with a one-card briefing over it: who, how many, which side, the strikes overhead (a
  station's platform, a fleet's guns), the Vanguards on the world. Then a countdown to build, repair and switch power,
  and the wave comes from the side named, with dropships if the enemy has them.
- **Leaving: the result.** One card: *Held* (the landing thrown back) or *Lost* (the world's ground falls, and the base
  with it); the enemy killed, which comes off their army on the map; troopers and Vanguards lost, which come off the
  war's; what is left as ruins to repair. A lost base **evacuates from the pad** (30 November): when the command post
  falls, a last dropship lifts off with whoever reaches the landing pad, and they go back to the war. Then TO THE MAP,
  where the world shows what changed.
- **The shared things here:**
  - *The Federation:* the livery on the command post, banners, screens, signs, uniforms and vehicles; the field kit and
    people are the ground fight's own models (one model for one thing). **Cross-game:** the "cyberpunk military prefab"
    look and "Cyberpunk 2077 gone to war on a planetary scale" were said for the base. The hub (call 2) keeps it as
    the look of the base's buildings; the Federation as a whole is sci-fi realism with cyberpunk accents.
  - *The Molt, the Foundry, the Talon:* the ground fight's models, each fighting its own way at the wall: the Molt a
    tide that vaults the wall and bites, the Foundry slow and heavy with dropships and shells from range, the Talon fast,
    with war barges, coming for supplies. On a world not yet pacified, one of them holds sites on the land and raids
    from it. **Cross-game (proposal):** each enemy's way at the base is its way on the map (the Molt swarm and spread,
    the Foundry besiege, the Talon raid and steal), for the enemy pass (DIRECTION.md item 11).
  - *The Vanguards:* a team on the world stands on the wall: the same people and models, their lives and wounds carried
    back (DIRECTION.md list item 7, CAMPAIGN.md). How many, and how they are shown, is the Vanguards' shared call.
  - **Cross-game: the world's situation.** Pacified, not pacified, under attack: proposed as a state the war map keeps
    for each world (a world just taken in a ground fight might start not pacified; the Molt's spread might un-pacify a
    neighbour), and the civic and propaganda buildings as how a base pacifies its world.
  - **Cross-game: wildlife.** A world's own creatures, hostile on a pacified world: new; the ground fight's biomes could
    share them.
  - **Cross-game: the lab.** The base gave up research at 0.84, but CAMPAIGN.md puts a research lab (clearance) in a
    world's slots. Proposal: in a campaign the lab is a slot building that raises clearance; alone it is not offered.
  - **Cross-game: one purse.** In a campaign the base's credits are the war's credits (DIRECTION.md item 7).
- **Alone from PLAY** (30 November): the world's situation (pacified, not pacified, under attack: the difficulty), the
  world (its biome and size, so how many sites), and the enemy (one of the three, or all). The charters stay the
  ladder of goals.

## 7. Decisions
- **30 November 2026, the heart: build to hold.** Running the base is how you make it hold. Ramzies: "We're making
  hardpoints that matter. Lean on a more Age of Empires style RTS mixed with SimCity, to create a FOB that matters.
  Much of the fun comes from defending a location and exploiting the local area for resources and defense."
- **30 November 2026, management kept:** the utility networks and the desk. Not kept: the market, loans and debt; daily
  life and the efficiency review (below).
- **30 November 2026, the feeling depends on the world.** Ramzies: it "depends on where you choose to build, like a
  planet that isn't fully subjected, or comes under attack, or has native population that doesn't want it there. All of
  those would work. Like difficulty settings." The words: "Claim it, build it, hold it."
- **30 November 2026, hardpoints are two things:** strongpoints you place (bunkers, emplacements, towers at the choke
  points and high ground) and sites you capture out on the land beyond the wall.
- **30 November 2026, no direct command of people.** Ramzies: "Nobody directly, but similar buildings that matter": the
  Age of Empires feel is in buildings that each have a clear job and matter, not in selecting units.
- **30 November 2026, the land gives deposits to claim:** a few kinds of site on each world (ore, biofuel, water,
  salvage, high ground); build on them to get what they give.
- **30 November 2026, who is out there:** "either one of the faction enemies, or wildlife and the land; enemies only if
  the planet hasn't been pacified."
- **30 November 2026, the look:** "a cyberpunk military prefab look" (of three directions shown: military prefab,
  corporate colony, heavy industrial). How much neon: "think if Cyberpunk 2077 went to war on a planetary scale."
  (Shown: a barracks by day, grit first, and by night, its own light.)
- **30 November 2026, the publicity parts:** the beauty and propaganda buildings "help pacify" the world round the base,
  in place of footage, show buildings, the Publicity Office's inspection and the rank among rival bases.
- **30 November 2026, daily life: housing and walks only.** Bunks set how many troopers the base can keep, and the walk
  from the bunks to work still rewards a good layout; the mess, latrines and the daily efficiency review go. This changes
  DIRECTION.md's "Skill should pay" for FOB Commander (section 9).
- **30 November 2026, the resources: today's set, minus trade:** supplies, credits, rations, fuel and ammunition, with
  power, water and sewage on the networks; no market, offers, loans or debt.
- **30 November 2026, one voice on the desk:** one commanding officer for every call and request, in place of the
  Operations, Growth and Publicity Offices.
- **30 November 2026, the ground slots are sites on the land:** each slot of a world on the campaign map is a site out
  on the base's land, claimed, or captured if the enemy holds it, then built on. The world's size is how many sites it
  has.
- **30 November 2026, taking a site the enemy holds:** send an operation (a squad from the Barracks or Patrol Office, the
  odds shown, watched as it goes), or build up to it (a strongpoint in reach whose guns clear it).
- **30 November 2026, remade first: the slot buildings** (DIRECTION.md item 17): Barracks, Vehicle Bay, Ore Mine and
  Biofuel Extractor, Shield Generator, the turret battery.
- **30 November 2026, the interface: leaner still** than the layout shown (slim top bar, task board, six build words,
  a lens on the right; in a wave the wave bar, hardpoints, strikes and quick fixes): the task board only when something
  is waiting, the lenses from a key.
- **30 November 2026, the landing: a briefing, then a countdown** to build, repair and switch power before they come.
- **30 November 2026, a lost base evacuates from the pad:** when the command post falls, a last dropship lifts off with
  whoever reaches the landing pad, and they are saved back to the war.
- **30 November 2026, alone from PLAY:** the set-up offers the world's situation, the world and the enemy.
- **30 November 2026, a base never opened builds itself, slowly,** round its sites to a standard plan; one you have
  laid out keeps your layout.
- **30 November 2026, morale kept, light:** from housing, wounds and losses, shown on the troopers; rations are still
  eaten, from the depots, with no mess hall.
- **30 November 2026, agreed:** the five pillars as written ("Yes, these five") and the look as written ("Yes, that's
  the look").

## 8. Open questions
For Ramzies, most important first. None blocks section 9's first steps.
1. **Pacification in the war:** what a pacified world gives the war (more income, no raids from the land, safe from the
   Molt's spread?), and whether the war map keeps each world's situation. (cross-game, the war map)
2. **Wildlife:** what kind of creatures, and are they the ground fight's too? (cross-game, the ground fight)
3. ~~The lab and one purse~~ *settled in the hub (calls 3 and 13): the lab is a campaign slot building; in a campaign
   the base's credits are the war's.*
4. ~~The Federation's look everywhere~~ *settled in the hub (call 2): sci-fi realism with cyberpunk accents; the
   prefab look is the base's buildings.*
5. **The shops and burger chains** that hang off the mess hall: kept as civic buildings that pacify, or gone with it?

## 9. Brief for the main developer
Build to section 2's pillars and section 4's look. In DIRECTION.md's priority order; each tagged.

**Do, in this order:**
1. **Publicity out of the base** (item 3). Remove ON AIR and footage (`SHOWS` in js/modes/base.js, the meter in
   js/modes/base-offices.js), the Publicity Office with its inspection and standing, the rival bases with the rank and
   the allocation by rank (alone: a flat allocation by charter; in a campaign: the war's purse), the market, offers,
   loans and OWED (js/base/market.js). The satire stays in the words. Beauty and propaganda buildings stay, for step 4.
2. **Daily life to housing and walks; one voice on the desk** (item 3; new: to add to DIRECTION.md, it changes "Skill
   should pay" for FOB Commander). The mess hall, latrines and the daily efficiency review go (`Sim.review`, `C.TIDY`);
   bunks and the walk to work stay; rations are eaten from the depots; morale is kept, light (housing, wounds,
   losses). One commanding officer speaks every call and request in place of the three Offices.
3. **The leaner interface** (list item 18; new: to add to DIRECTION.md for the rest). A few build words opening small
   cards in place of thirteen tabs; a slim top bar with the next landing's clock; one feed line; the task board only
   when something is waiting; the lenses on keys, one at a time (proposal: POPULATION with morale, SUPPLY, SERVICES,
   DEFENCE, LAND with the sites and pacification); in a wave, the wave bar, the hardpoints, the strikes and quick fixes.
4. **The land** (new: to add to DIRECTION.md). Sites on every world (deposits of ore, biofuel, water, salvage; high
   ground; crossings; ruins), as many as its size; the slot buildings built on them; a site the enemy holds taken by an
   operation sent out or a strongpoint built in reach; strongpoints (bunkers, emplacements, towers) as hardpoints. The
   world's situation as the difficulty: pacified (wildlife and the land), not pacified (an enemy holds sites and raids
   from the land), under attack (landings). Civic and propaganda buildings pacify.
5. **The set-up alone** (rule 1; the check: FOB's difficulties cannot be chosen): the world's situation, the world
   (biome, size), the enemy.
6. **The join with the war map** (item 4; CAMPAIGN.md step 3). Sites are the world's ground slots, both ways. The
   landing is the wave: hold it or resolve it; a one-card briefing (who, how many, which side, strikes, Vanguards), a
   countdown, then the wave; strikes from a station or fleet overhead; one result card; a lost base evacuates from the
   pad. Leaving mid-wave resolves from where it stands. A base never opened builds itself slowly round its sites.
7. **The buildings remade** (item 17) in cyberpunk military prefab, section 4: the slot buildings first (Barracks,
   Vehicle Bay, Ore Mine, Biofuel Extractor, Shield Generator, the turret battery), then the command post and what every
   base has, then the rest. Scanned concrete, painted steel, canvas; neon set into the plate; screens and signs in the
   livery.
8. **The waves, the rest** (item 19), as listed there.

**Don't:** select or drive units; bring back a market, loans, rival bases or anything "on air"; put a research tree in
the base alone; give our buildings an enemy's colour (rust is weathering, never a colour); paint the neon on; show a
paragraph where a mark or a bar would do; use any other game's or film's name in the game (section 4's references are
for us only).

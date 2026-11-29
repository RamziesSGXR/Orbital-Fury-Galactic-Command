# Direction

Where the game is going, as set by Ramzies on 22 November 2026. This is the record of intent; the README says what is built.
Items marked **(built)** exist; everything else is to come.

## How the games fit together (Ramzies, 29 November 2026: this comes first, and every feature is checked against it)

Each mini-game is a game of its own, played alone from PLAY. The Galactic Campaign plays all three together as one war.
Ramzies: "the dream is to have all 3 mini-games be a part of one cohesive whole", "while allowing players the freedom to
play how they would like". Goals had been drifting (0.96 to 0.98 built walls, waves and shields that the war never saw),
because nothing said where a feature belongs. This section does.

**The model is Star Wars: Empire at War**, the closest of the games looked at (Total War, Dark Crusade, Anno 1800, Pirates!,
Mass Effect 3 were the others): a galaxy map over battles that can each be played alone as a skirmish; every fight is
played or resolved; and the layers hand each other concrete things: orbit is won before the landing, ships in orbit
bombard the ground, what is built on a world is on the field when it is invaded, heroes move between the fights.
Ramzies, 29 November 2026: "I suppose we can model much of the combined games as Empire at War, with our twists be built
out and the factions we have." So it is the model for the whole campaign, not only its fights; our twists on it are the
Vanguards and publicity (the network, sponsors, ratings, fame and insurance), and the enemies are our own three, the
Molt, the Foundry and the Talon, each fighting its own way in space and on the ground.
How it maps here:
- **The galaxy map is the war room**: fronts, fleets, the three products, the rounds. Fleet battles are settled there.
- **Orbit is the station's**: a station over a system is that system's defence in space and its shipyard.
- **The ground, attacking, is the ground fight**: the landing on a system you are taking, covered by the fleet's guns.
- **The ground, defending, is FOB Commander**: when the enemy lands where you have a base, the fight is at the base, as a
  wave, against the walls, turrets, shields and troopers you built there. A station or fleet overhead gives it strikes
  from orbit. (No base there: the ground fight's defence and evacuation, as now.)
- **The heroes are the Vanguards**: the same people in every game.

**The rules.**
1. A feature belongs to a game if it makes that game better played alone.
2. It reaches the war only through that game's list below (what it takes from the war, what it gives back). What is not
   on the list does not change the war until it is put on the list, here, on purpose.
3. Anything the war asks of a game can be resolved without playing it, by that game's own numbers, and playing it well
   beats the resolve. Nothing in one game is needed to win another: a game helps the war, it is never required.
4. One of each system: where the war and a game both have one (a market, a currency, troops), the campaign uses one, or
   the two are joined.
5. Freedom: stay on the war room and let the posts run and the fights resolve; or live in one post; or play everything.
   In a campaign the posts run between visits, more slowly than when they are played.

**Each game's list** (the target, after the check of 29 November 2026 below; *(built)* marks what is there today):
- **The war room.** Alone it is the campaign: fronts, fleets, the three products, rounds; won by taking the three enemy
  homes *(built)*. Every fight it settles can be played in a post, and every one can be settled without it. It earns for
  the STORE and CAREER like every other game.
- **The ground fight.** Alone: an operation of missions, each with its own world, enemy and objective *(built)*. Takes:
  the system's world *(built, but the jungle and the city never come up)*, the enemy there *(built)*, attack or defence
  *(built: the objective)*, the armoury and the war chest *(built)*, posts near *(built: a base's garrison, a station's
  lives)*, the fleet overhead (its ships and fire as the guns, strikes and dropships), the station's fire-support
  platform (its batteries as strike slots), the enemy's own posts on the world (as the fortress and the bases to burn).
  Gives: damage to the fleet overhead, more for playing well than the cards would do *(built, but a win does less today)*,
  the front's material *(built)*, ratings when aired *(built)*, troops out of an evacuation by the civilians saved,
  infantry lost off the war's troops, Vanguard deaths to publicity, damage to the enemy's posts. Not played: the cards
  settle it *(built)*.
- **FOB Commander.** Alone: its own raids and waves, its economy, its charters *(built)*. Takes: the enemy's landings on
  its system as the wave (that front's enemy, at the war's strength), the system's world, the war's difficulty, strikes
  from a station or fleet overhead, the roster's Vanguards. Gives: the troopers it trains as the war's troops, its goods
  and credits into the war's, ratings for its publicity *(built in part: troops, credits and ratings as a formula on the
  charter)*; the wave decides whether the system's ground holds. Not played: grows on paper each round by its own rates;
  an attack is resolved on paper with what is built, and costs what a lost wave costs.
- **The station.** Alone: its own goals, tiers and raids *(built)*. Takes: the enemy's attacks on its system in orbit as
  its raid (a real fight: guns, shields, hull damage), the fleets at its system docking to be mended, the roster's
  Vanguards. Gives: the ships its yard builds *(built: ships can only be laid down over a station)*, the system's hit
  points by how its fight goes *(built: by tier)*, ammunition from its shells *(built: by tier)*, its platform to the
  ground fight and to FOB's waves as strikes, ratings for its studios. Not played: grows on paper; its fight is
  resolved on its defence.

**The check (29 November 2026)**: every game read against the rules; what breaks them today.
- **Rule 3, playing beats the resolve.** A ground win deals 0.7 of an engagement against the "full engagement and half
  again" its comment promises, so the cards often do more (js/galaxy/config.js groundWin). A base raid settled on paper
  never hurts anything ("a raid is weather"), and leaving mid-wave settles it that way, so a losing wave can be escaped
  (js/base/raids.js). A first visit to a starting post reports it out of profit (it has no days yet) and stops its pay.
- **Rule 5, freedom.** Nothing runs between visits: a post founded and never opened stays at level 1, out of profit, for
  good, and the ground's armoury opens only with posts played into profit. test/sim.mjs balances the war on posts that
  grow by themselves, which the game does not do.
- **Rule 2, the lists.** A landing on a base's system goes to the ground fight's evacuation, never to the base; in a
  campaign the base's raids come from its own threat meter and its wave's enemy from its seed, not the front; the
  station's raids run on a timer and know nothing of the fleets; no fleet, platform or enemy post reaches the ground
  fight. Of the base, only the charter, a profit flag fixed when you leave and the show buildings reach the war: walls,
  shields, morale, efficiency, the troopers shipped "to the front" (deleted) and the Silo's warheads never do.
- **Rule 4, one of each.** Three markets (the war's, the base's, the station's); four kinds of troops (the war's, FOB's
  troopers, the station's crews, the Vanguards); credits in each post apart from the war chest, which pays a formula; the
  base's "other bases" are made-up rivals; grants twice over (the STORE's seed money and docking grant, the armoury's
  founding stores and grant), and "war chest" names two things; the war room earns nothing for the STORE or CAREER.
- **Rule 1, alone.** A solo post can pick up the last campaign's grants and its "gives the war" strip (the war room's game
  is not cleared on leaving); every new solo base and station has the same seed; FOB's three difficulties cannot be
  chosen; the ground fight's viewers mean nothing alone, and its challenge coins and commendation rolls reach campaign
  fights.
- **The station is furthest behind.** Its raid is a dice roll the player watches; power is one sum over the station;
  its people have no day, needs or wounds; its panels are 0.76's; no contact shadows, PBR, real sky or scanned materials,
  and shadows are off; nothing comes after CITADEL; few tests.
- **Leftovers.** FOB's research (the Vault's "research faster", the Science Lab) and zones; the station's unreachable
  sandbox and Broken Station modes and js/orbit/saves.js; the ground's unreachable last stand and its Discord controls;
  the README's "win and the system is yours" and stale "Not in this version"; "ORBITAL COMMANDER" on the menus.

## One game, one menu

- One main menu for the whole game, with a tab bar: **HOME, PLAY, COLLECTION, CAREER, STORE, OPTIONS**. The bar stays
  at the top of every tab. **(built, 0.60)**
- The mini-games are reached from PLAY, not from menus of their own. The ground game no longer shows its own title. **(built)**
- Each game keeps three saves of its own, and has its tutorial beside them. **(built)**
- HOME: the campaign, NEWS (the latest update), JUMP IN (the last game played), LEARN MORE (the credits), and daily
  challenges (a placeholder for now). **(built; the challenges are a placeholder)**
- COLLECTION: everything the player has met in their career (enemies, objectives, buildings, parts, people), each to be
  opened and read about. **(built, 0.62: enemies, worlds, objectives, buildings and station parts; people to come)**
- CAREER: progress across the campaign and every mini-game in one place. **(built, 0.62: totals from every game, the saves, the
  collection; milestones to come)**
- STORE: command credits, earned in every game, spent on upgrades that carry into the mini-games and the campaign, and on
  the Vanguard roster. **(built, 0.69: the roster, six roles, seven personalities and six upgrades)**
- OPTIONS: common settings first, then each game's own (controls above all). **(built; controls are listed, not yet rebindable)**
- Desktop only for now. Controller support may come; upright phones will not.

## The game's icon

An officer's bust on a pennant, black and gold. It stands for the game wherever the player's own crest does not belong:
the browser tab, the menu bar, the credits. The player's crest is for their command. **(built)**

## The Vanguards

The twist on the usual war game: **publicity matters**. The Vanguards are not super soldiers. They are soldiers who got
famous in the war and play up to it, live, for money and fame: influencers who also fight. That is the satire, and it is
also why they are so capable and so well equipped: a great deal has been spent on them.

- They are the elite in **every** mini-game, not only on the ground.
- A **roster** the player builds: specialist roles (a sniper, say) and public personalities (traits and stereotypes),
  unlocked in the STORE. **(built on the ground, 0.69: four Vanguards, one for each group; the other games to come with
  item 7)**
- **Their lives matter.** Losing them is how a fight is lost, and difficulty is partly how many lives you are given.
  **(built on the ground, 0.62: 30 lives at level 1 down to 12 at level 10)**
- **Insurance.** A Vanguard who dies pays out. It costs a lot to train one and more to make one a star; the payout,
  the cost of a replacement and the publicity of a death are all game mechanics to build. **(the payout and the replacement's
  contract built on the ground, 0.62; the publicity of a death to come)**

## Skill should pay

- Combos, speed and good play earn bonuses.
- In FOB Commander that means good design: enough latrines, a layout the ground crews can work fast in, day-to-day efficiency.
  **(built, 0.62: the daily efficiency review; 0.68: the layout's walking distances, bunks to work, mess and latrine, in the review and the base report)**
- Quick-time events get depth: the order matters, and it is **not random**, so players can learn it and get faster.
  The same events are to be used in the other mini-games. **(built for the demolition charge, 0.62: a set order for each
  objective, a bonus for a clean and a fast one; the other games to come)**

## Look and feel

- Buildings, on the ground and in space, reworked with a cyberpunk science-fiction flair; floating parts fixed.
  **(0.64: your side's field kit remade in one look (artillery, heavy turret, SAM site, lookout, propaganda tower, landing
  pad, wire); not every building is to be redone, only what looks like an old war. test/floating.py finds loose pieces.
  To come: the enemy's posts, the base's own buildings where they look dated, the station)**
- One model for one thing across the mini-games, and no doubles: what the ground fight and FOB Commander both have looks
  the same in both. **(0.64: the field gun is the artillery; FOB's Defence Turret, Lookout and Landing Pad are the ground
  fight's)** FOB Commander builds what the ground fight has: **(0.64: barbed wire; the Missile Silo, which makes nukes)**
  To come: sandbags and trenches, the comms mast and the radio mast as one. The ground fight uses FOB Commander's buildings
  too: **(0.64: the evacuation's shelter and hangar are the base's bunker and vehicle bay)** To come: the work site's
  warehouse and hangar, the oil pump (the base's extractor), the capital's city blocks (hab blocks), the radio mast.
- Weapons that look and fire with more character; explosions that look and behave better; more detail in textures.
- Ground fog that reacts; maps that change as you play (flooding, weather); buildings and objects that can be destroyed
  and change the land.

## Still open

- The galactic campaign's style of play (a different one may be tried).
- Story reasons for the war.
- The credits still name SESF and the old prototypes; the tutorial planet is still `mars` inside the code.

## Priority: the order to work in (set 29 November 2026, after the check above; each item one version; tick each off as it ships)

Done from the order of 28 November: the black rocks (0.93.1), water in the ground fight (0.94), the jungle tree (0.94.1),
FOB Commander's light (0.95), walls (0.96), defensive waves (0.97: a raid comes as a wave in 3D from the side warned of,
fought by turrets and troopers at posts on the wall; breaches, wounds, wrecking and a report) and base shields (0.98:
dropships, artillery and Leapers from above, the Shield Generator's dome against them). Ramzies, 29 November: "the dream
is to have all 3 mini-games be a part of one cohesive whole", so the games are joined up first.

**First: the games fit together** (the model and rules 1 to 5 above):
1. **The rule-breakers** (0.98.1, small): a ground win does more than the cards would (as config.js's own comment says),
   by how well it went; a starting post's first visit no longer stops its pay; solo posts no longer see the last campaign
   (its grants, its strip); a fresh seed for each new solo base and station; challenge coins and commendation rolls kept
   out of campaign fights, an aborted landing not counted as a fight; the jungle and the city as worlds in the campaign.
2. **Posts run between visits** (rule 5): each round an unopened base or station moves on by its own numbers, more
   slowly than when played, and its charter or tier on the map with it; profit judged over days, not the moment of
   leaving. test/sim.mjs's balance then holds in the game.
3. **The base's defence is FOB Commander's wave**: the war's landing on a base's system is offered at the base (play
   it, or resolve it), the front's enemy at the war's strength; the base's own raids only when it is played alone; the
   paper resolve costs what a lost wave costs, and leaving mid-wave is a resolve, not an escape; the result goes back
   to the battle for the system: held, the landing is thrown back; lost, the system's ground falls, and the system with
   it (Ramzies, 29 November 2026).
4. **The station's defence is its fight in orbit**: its raid made a real fight (guns firing, shield domes, hull damage,
   the wounded, a report, as FOB's waves), and in a campaign the war's attacks on its system are that raid, played or
   resolved, the system's hit points set by how it goes.
5. **Orbit supports the ground**: the station's fire-support platform (already one line for each line of the ground
   fight's armoury) sets the ground fight's strike slots, the fleet overhead its guns and dropships; a station or fleet
   overhead gives FOB's waves strikes from orbit (the waves' "strikes mid-wave"); the platform's calls come from real
   fights.
6. **One of each** (rule 4): in a campaign one purse (the posts' credits are the war chest's), one market (the posts'
   markets trade at the war's; their "other bases" are your own), one kind of troops (FOB's troopers shipped out are
   the war's troops, the garrison is real troopers, infantry lost comes off), one set of grants (the STORE's and the
   armoury's merged), the war room earning for the STORE and CAREER, command credits named apart from the war chest.
7. **Every fight played or resolved** (rule 3), **orbit before the landing** (Ramzies, 29 November 2026: yes, as in the
   model): the fleet battle first, played with the cards or RESOLVEd, and the landing offered once orbit is won or held,
   not one instead of the other as now; the ground fight reports more (civilians
   saved, infantry and Vanguards lost) and the war uses it; the enemy's posts on the world are the ground fight's
   fortress and bases, and burning them hurts the post.
8. **The Vanguards across the games** (list item 7): the roster's four in FOB Commander (on the wall in a wave) and on
   the station, with lives and insurance there; assigned to a front on the map.
9. **The war's difficulty passed to the posts**; FOB Commander's and the station's own chosen when played alone.

**Then: the station brought up to date** (Ramzies, 29 November: "make sure the orbital station sim is up to date as well"):
10. **The station's simulation**: power and life support carried through the joins (as FOB's utilities), people with a
    day, needs and wounds, a shipyard and drydock in its simulation (ships built go to the war, the war's fleets dock to
    be mended), a goal past CITADEL, its interface in lenses and a task board as FOB's; tests to match FOB's.
11. **The station's realism**: contact shadows, PBR, the real sky's light, scanned materials and hulls, shadows on.

**Then the passes** (Ramzies, 29 November: "that all the games are fun, using principles of fun", "that everything runs
smoothly and we met the previously stated ideals when it comes to graphics and style"):
12. **Fun**: every game, alone and in the campaign, against the r/gamedesign post's principles (its text still to be
    pasted in; Reddit cannot be fetched from here), an end or a goal past the last charter and tier among them.
13. **Smoothness**: 30 to 144 frames a second, always; loading; hitches.
14. **Graphics, style and our own names**: the audit against the realism order and "GTA V, not PlayStation 2"; the
    leftovers in the check cleared; the names (the credits' SESF, the menus' "ORBITAL COMMANDER", list item 23); the
    README brought up to date.

**Then realism, continued**:
15. **FOB Commander's buildings remade** in Blender with scanned materials, their own texture layouts and far forms; the
    foundations and walls in scanned concrete (list items 22 and 25).
16. **The war room** in the same realism pass.

**Then each game, alone** (rule 1; the list below, in its order):
17. FOB's waves, the rest: breaches left as ruins to repair, wire and our own artillery in the fight, supplies stolen,
    the Leapers timed into the fight rather than ahead of it.
18. Quick-time events in FOB Commander and the station (list item 8).
19. Daily challenges (list item 9).
20. Weapon fire, explosions, fog and weather (list item 10).
21. FOB Commander's buildings destructible (list item 12).

## The list: what is left to do (kept up to date as things are built; the priority above sets the order)

Models and sharing (the 0.64 rework, continued):
1. ~~The ground fight uses FOB Commander's buildings: the work site, the radio mast, the capital's city blocks.~~ **(0.65)**
   ~~The oil pump as the base's Biofuel Extractor.~~ **(0.66)**
2. ~~Sandbags and trenches buildable in FOB Commander.~~ **(0.65)**
3. ~~Loose pieces in the ground fight's models.~~ **(0.65: none left)** ~~FOB buildings and station parts, looked at in
   place.~~ **(0.66: test/floating_built.py finds none in the buildings as built; the station's frames are held by their
   lines, the pylon's ring by struts)**
4. ~~The enemy's posts and buildings in the same spirit (each enemy its own look), and FOB buildings that look dated.~~
   **(0.67: tools/blender/enemy.py, with ruins; the barracks, armoury, mess hall, patrol post, HQ, shelter and PA mast
   redone, barriers for sandbags everywhere)**
5. ~~fleet.py copied into the Blender scripts folder.~~ **(0.65: with sites.py, world.py and vehicles.py; the old ones kept
   as *.before-0.64)**

The livery:
11. ~~One livery above every game, edited on the main menu: five ready-made styles, an emblem editor in layers, colours,
    finish and uniform.~~ **(0.66)**

Next, in this order (agreed after 0.65):
6. ~~The Store: spending campaign credits on upgrades; the Vanguard roster (roles and personality traits to unlock).~~
   **(0.69: command credits from the career; the roster, roles and personalities on the ground; six upgrades)**
7. Vanguards in FOB Commander (and the station), with lives and insurance there too; troopers and recruits managed one by
   one at the base. **(a first step, 0.78: CREW FIRST and SWITCH OFF on a building's card, from players' feedback)**
8. Quick-time events like the demolition charge in FOB Commander and the station: set orders that can be learned, with
   skill bonuses.
9. Daily challenges (a placeholder on HOME today).
10. Weapon fire and explosions with more character; ground fog that reacts; weather and flooding.
12. Destructible buildings: ~~the enemy's, on the ground~~ **(0.67: each falls into its ruin)**; FOB Commander's next.
13. Later: controller support (desktop first); another style for the campaign; story reasons for the war.

FOB Commander's goals (agreed at 0.83 and 0.84, from Ramzies):
14. ~~The Offices round the base's goals, measured with bars: population milestones, budget and trade, efficiency (how fast
    people get in and out, roads and layout), happiness (defence, housing, how good the base looks).~~ **(0.83)**
15. ~~No research: upgrades come with milestones (head counts and charters); placement rules are the rest. Beauty to
    build: trees, planters, gardens, fountains, parks.~~ **(0.84)**
17. ~~Show, don't tell: the Offices as lenses on the base itself, marks over buildings, money rising off where it is made,
    a short task board; paragraphs into tips.~~ **(0.85)**
18. More like Ramzies' clip (a night-time citadel builder): ~~blueprint holograms for the ghost and for what is going up,
    construction sparks, a label at the pointer, domes over reach and beams off what is served, glow~~ **(0.86)**; still
    to do: raised foundations, ramps and terraces with sizes shown; ~~banners, wall turrets and lamps along the walls~~ (0.96); a
    leaner bottom bar (category words that open into small cards); people about at night.
    (0.87, Ramzies: not holograms but blueprints that get built: done.)
19. ~~Foundations instead of zones: typed slabs, raised in steps, ramps where roads meet them, roads joining them up;
    anything permanent on one; no growth by itself.~~ **(0.87)**
20. ~~Utilities through the foundations and the paved roads between them, up to what the sources put out: no circles.~~ **(0.88)**
21. ~~(0.89: four kinds of wall, the fortified one only on a foundation.) Still to do on walls: taller and stronger than on bare ground, with a walkway, and turrets, lamps, banners and
    searchlights mounted on them.~~ **(0.96)** Then the defensive waves (16) come at them.
25. (0.92.6: the scanned ground hex-tiled in the ground fight and FOB Commander, at one size, no repeat; the ground fight's land
    one mesh past the map picture, its fog worked out on the land. ~~Next there: water in the ground fight~~ (0.94: rivers and lakes as water, ice in the snow).)
    (0.92.2: every model in every mode wears real scanned cloth, paint, concrete, wood, rock and bark as its detail; ground
    cover in the ground fight. Next in Blender: the base's buildings remade with their own texture layouts, scanned
    materials and a far form each (0.92.3: light from a real sky done); then the station and the war room.)
    Realism (Ramzies, 0.91: "we're shooting for GTA V, not PlayStation 2"; CC0 photoscans welcome), in this order: the ground
    fight, FOB Commander, the station, the galactic campaign. (0.91: the ground fight's land, trees and rocks from scans.)
    (0.91 too: a far form of each, the pine built from cards, all off on the low setting; Ramzies: 30 to 144 frames a
    second, always.) Still to do there: ~~a lusher jungle tree~~ (0.94.1; 0.92.1: ground cover near the camera done), light from a real sky (HDRI),
    ~~contact shadows~~ (0.93: in the ground fight, with its units and props on the real sky's light, PBR by material); FOB Commander (0.92: its land and rocks scanned; still: the buildings remade with scanned materials, the
    foundations and walls in scanned concrete), the station, the war room.
22. A grittier, less cartoonish look for the buildings, in Blender. (0.90: detail textures on every model in every mode
    and on the land; Blender pieces for the foundations, their ramps, and the barrier-basket wall.) Still to do: the
    buildings themselves, remodelled grittier.
23. Our own names everywhere (Ramzies, 0.87): no Helldivers references left in any mode, the campaign, the code or the
    files: the base's Office codes (DEF, PRO, TRU on the feed; Defence and Expansion standing) go first, with 0.88;
    the rest in a sweep of its own later.
24. Roads (Ramzies, 0.87): dirt roads carry nothing; paved roads are laid on a foundation of their own and carry power,
    water and sewage between foundations. More than one kind of wall.
16. Active defences and DEFENSIVE WAVES. Watch and act: the enemy comes in from a side in 3D; turrets, artillery, wire and
    troopers fight; you prepare during the warning and, mid-wave, can pause, build, repair or call a strike. Losing costs
    damage and wounds (wrecked buildings left as repairable ruins, troopers wounded, supplies stolen); the base survives.
    In the campaign a wave comes when the base's system is attacked, offered like the ground fight (play it, or it
    resolves by itself); in a quick game, raids at random and invasions. (0.97: the wave itself, fought at the wall; see 6 above.)
(Dropped: recolouring the enemies; each already has its own colours.)

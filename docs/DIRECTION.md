# Direction

Where the game is going, as set by Ramzies on 22 November 2026. This is the record of intent; the README says what is built.
Items marked **(built)** exist; everything else is to come.

**The game's identity** (Ramzies, 30 November 2026): "Empire at War but not Star Wars", "more mixed with StarCraft with
our own Cyberpunk 2077 style"; "Cyberpunk 2077 meets the Expanse". In one line: *Empire at War's campaign, the
Expanse's hardware, Cyberpunk 2077's people, StarCraft's enemies and punch.*
- **Empire at War:** the shape of the campaign (the map in real time, every battle fought or resolved, orbit then the
  ground).
- **The Expanse:** how things work: ships built round their drives, no gravity magic, real light, slugs, point defence,
  torpedoes. The hardware is realistic in proportion and materials (not StarCraft's chunky units).
- **Cyberpunk 2077:** the people and the culture: neon and holo-adverts, corporate branding, chrome cyberware (the
  Vanguards), grime, a war sold like a product (the satire). Full strength on the ground, in the base, the station's
  living spaces, the menus and the news; on the hardware in space as lit livery, signage and screens.
- **StarCraft:** bold enemies who play nothing alike (the Molt a swarm, the Foundry machines, the Talon an old relic
  race); a gritty grunt tone (worn kit, dark humour in the barks, as the babbled voice with the line on screen); fast,
  punchy fights: more happening a minute and quicker kills. Big ships keep their weight, but battles stay short (today's
  two to six minutes is the right length, not the space battle guide's ten to fifteen).
- **Not Star Wars:** no space opera, no Star Wars look, names or sounds.

**The other docs** (30 November 2026):
- **docs/vision/** (start at its README.md): one vision guide per game, agreed with Ramzies, and the calls made between
  them. They are the authority on **how each game looks and feels**; this file stays the authority on **what each game
  does in the war and the order of work**. Before working on a game, read its guide's section 9 and the hub's calls; if
  a priority below would break a guide, ask Ramzies first.
- **docs/CAMPAIGN.md** and **docs/SPACE.md**: the designs of the new campaign and the space battle.
- **docs/ASSETS.md**: every model, what makes it and which games use it. One model for one thing: look there before
  making a model.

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
Vanguards (below) and the satire, and the enemies are our own three, the Molt, the Foundry and the Talon, each fighting
its own way in space and on the ground.

**The pivot (Ramzies, 29 November 2026): our own Empire at War, built from the games we have.** His words, in short: "a very
vigorous round of bug fixing" first; then:
- **The galaxy map reworked as Empire at War's**, in **real time with pause** (fleets move along lanes, income and building
  tick over time, time stops in a fight that is played), with **small, medium and large** maps, and **mission menus like
  Empire at War's** (the world's panel, the battle waiting: fight it, resolve it or pull back). Orbit before the landing.
- **Unlocks as a war of this kind has them**, not the armoury rank from posts in profit.
- **Publicity goes, all of it**: ratings and the loss by ratings, sponsors and stunts, footage, viewers and overnights, the
  network, galas and parades. **The satire stays**, in the writing and the look: the news, the propaganda, the adverts, the
  way the war is sold.
- **The Vanguards matter more**: five-person teams of special cyborg soldiers, "super soldiers without being super heroes";
  more generic and more the player's to customise; lives that matter more. **The STORE becomes their custom loadouts**
  (chosen, not handed out at random), mattering at each stage of the war.
- **Naming matters less**: naming your command or capital is minor (optional, good defaults), and plain, familiar terms
  are fine where they read better (still no other game's names).
- **The look**: sci-fi realism; the main menu gritty and sardonic, not a cartoon; the PLAY tab's pictures made to make
  you want to play; COLLECTION folded into CAREER, its models brought up to date; the three enemies worked harder for
  sci-fi realism.
How it maps here:
- **The galaxy map is the war map** (it was the war room: fronts, fleets, the three products, the rounds, with fleet
  battles settled there; retired in 0.99.9).
  (Players, 29 November 2026: a new map in real time, credits only, no rounds; fleet battles are **the space battle, a
  fourth game**, or resolved. See docs/CAMPAIGN.md.)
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
- **The war map** (it replaced the war room in 0.99.9). Alone it is the campaign: worlds on lanes in real time with
  pause, credits and the fleet cap, fleets and Vanguard teams, clearance; won by taking the enemies' capitals, lost with
  your own *(built)*. Takes each game's result; gives every fight to the game that owns it, or a resolve. Earns for
  CAREER.
- **The ground fight.** Alone: an operation of missions, each with its own world, enemy and objective *(built)*. Takes:
  the system's world *(built, but the jungle and the city never come up)*, the enemy there *(built)*, attack or defence
  *(built: the objective)*, the armoury and the war chest *(built)*, posts near *(built: a base's garrison, a station's
  lives)*, the fleet overhead (its ships and fire as the guns, strikes and dropships), the station's fire-support
  platform (its batteries as strike slots), the enemy's own posts on the world (as the fortress and the bases to burn).
  Gives: damage to the fleet overhead, more for playing well than the cards would do *(built, but a win does less today)*,
  the front's material *(built)*, troops out of an evacuation by the civilians saved,
  infantry lost off the war's troops, Vanguards lost, damage to the enemy's posts. Not played: the cards
  settle it *(built)*.
- **FOB Commander.** Alone: its own raids and waves, its economy, its charters *(built)*. Takes: the enemy's landings on
  its system as the wave (that front's enemy, at the war's strength), the system's world, the war's difficulty, strikes
  from a station or fleet overhead, the roster's Vanguards. Gives: the troopers it trains as the war's troops, its goods
  and credits into the war's *(built in part: troops and credits as a formula on the
  charter)*; the wave decides whether the system's ground holds. Not played: grows on paper each round by its own rates;
  an attack is resolved on paper with what is built, and costs what a lost wave costs.
- **The station.** Alone: its own goals, tiers and raids *(built)*. Takes: the enemy's attacks on its system in orbit as
  its raid (a real fight: guns, shields, hull damage), the fleets at its system docking to be mended, the roster's
  Vanguards. Gives: the ships its yard builds *(built: ships can only be laid down over a station)*, the system's hit
  points by how its fight goes *(built: by tier)*, ammunition from its shells *(built: by tier)*, its platform to the
  ground fight and to FOB's waves as strikes. Not played: grows on paper; its fight is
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
  at the top of every tab. **(built, 0.60)** (29 November 2026: COLLECTION is to go inside CAREER; the STORE is to become
  the Vanguards' loadouts; the menu's look gritty and sardonic, not a cartoon.)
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

(29 November 2026, Ramzies: the publicity twist is dropped. The Vanguards are now **five-person teams of special cyborg
soldiers**: "super soldiers without being super heroes", generic enough for the player to make their own, with loadouts
chosen in the STORE, lives that matter more, and a part at each stage of the war. What follows is the old record.)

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
- One look across the games: fleets on the war map are the fleet battle's own ships scaled down, stations the
  station's model, worlds the ground fight's biomes; sides told apart by shape as well as colour; your livery's glow
  moved to a safe colour when it falls near an enemy's. **(built, 0.99.9)**
- Weapons that look and fire with more character; explosions that look and behave better; more detail in textures.
- Ground fog that reacts; maps that change as you play (flooding, weather); buildings and objects that can be destroyed
  and change the land.

## Still open

- The galactic campaign's style of play (a different one may be tried).
- Story reasons for the war.
- The credits still name SESF and the old prototypes; the tutorial planet is still `mars` inside the code.

## Now, next, later (30 November 2026: this is the working order; the longer list below is the detail behind it)

Ramzies, 30 November 2026: "we're changing much so we'll have to do plenty more bug fixes later"; his worries: "creating
assets that aren't shared, and also doing so much that we've lost track of the new direction". So: one short list, the
vision guides for the look, docs/ASSETS.md for the models.

**The order of work** (Ramzies, 1 December 2026: "we should be working on fixes and fun first content second"):
1. **Fixes.** Merge the fixes already built; one full test run; then play each game through as a player and fix what
   breaks, stutters, confuses or gets in the way, with a test for each fix. Known: the flaky tests (base_offices,
   warmap_posts, the large map's speed check) made sure.
2. **Fun.** Make what is there feel good to play: fights short and punchy (two to six minutes, pinned in each game),
   the controls and menu the same everywhere, clear feedback for every order, effects and sound with weight, a first
   few minutes that are easy to get into, nothing that drags.
3. **Content, after that.** New systems, buildings, models and modes (bombardment, the Vanguards in every game, the
   STORE as their loadouts, clearance in every game, the Cyberpunk signs, COLLECTION in CAREER, and the rest of the
   direction audit) wait until the games that exist play well. A new piece of content is started only when the hub
   says so.

**First, before anything below: player feedback on 0.99.12** (Ramzies, 1 December 2026; every item in his words, with its
owner, in docs/FEEDBACK.md). Feedback outranks the guides where they differ.
- **FOB Commander changes its focus.** "The goal is to build a defensive fortification, that can be expanded when not
  under threat. It should go from a foothold to a type of planetary defense." "You land with nothing but a few guys and
  some supplies and you make a base. Very StarCraft, Age of Empires like ... but it's a wave as enemies try to push in."
  No roads, no zones, no power grid: four foundations (dirt, gravel, concrete, reinforced concrete) that carry power to
  what stands on them; free placement with rotation; far fewer buildings, unlocked in an order, the locked ones greyed;
  morale, propaganda and happiness as one thing; nothing placed for you at the start, the flag included. Its own
  session (branch `fob-fortress`). docs/vision/fob-commander.md is rewritten to this.
- **One menu and one set of controls in every game**: the menu in the middle of the screen, the same everywhere; W A S D
  moves the view everywhere (the standard is in FEEDBACK.md).
- **The campaign**: all three enemies as the war to play; clear from the first minute; fleets on the same lane meet;
  more ways across the map; marks you can see and pick, not true scale.
- **The fleet battle**: the view easy to move, no hum, an order to go and attack a place.
- **The ground fight**: medpacks, not stims; explosions that look real; effects in 3D, not flat; everyone walks round
  buildings and walls; the helmet camera steady.
- **The livery** back where it can be found.
- **"There is so much in the new direction as well that seems to have been missed"**: the direction is being checked
  against the build, line by line, and what is missing is added to FEEDBACK.md.

**Now**
1. **The fleet battle to its guide** (docs/vision/space-battle.md section 9). *Done:* 0.99 (the battle, built); the HUD as
   drawn, the marks in the sides' shapes and colours, the paused briefing (0.99.1); the Foundry remodelled
   in direction E, "spine and blocks" (Ramzies' pick from the design board), with the guns round the hull, not in a row
   ("the gun right after each other seems like a bad idea in space"). *Then:* the Federation as thrust towers (renders to
   Ramzies first), sound, effects, the light touch of thrust, light by the orbit, arriving and leaving. **No spoken words
   in any game** (Ramzies, 30 November 2026: "like simlish with a text if it has to be called out"): callouts are the
   ground fight's babbled radio voice with the line on screen, one shared voice for every game.
2. **One model for one thing** (docs/ASSETS.md, "To merge"): the space battle's ships become the ships everywhere (the
   map, the ground fight's ship overhead, the station's yard); the strike craft: the carrier's two wings by job
   (Ramzies, 30 November 2026: the fighter strafes and fires rockets, the bomber drops smoke, cluster, napalm and the
   heavy strike, the station's hangar launches bombers; the old Striker retired); the station's own model in the battle.
3. **The new war map**, CAMPAIGN.md step 2, to docs/vision/war-map.md. *Done* (30 November 2026, as a preview on PLAY beside the
   old campaign): the map in real time, fleets on lanes, fight or resolve, landings in the ground fight, one purse.
4. **Bases and stations on the map**, CAMPAIGN.md step 3. *Done* (30 November 2026): posts opened from a world's panel on
   the war's purse, a Foundry landing on a base as its wave, the station counted in battles over its world (fought, once
   the fleet battle has the station: done), posts at half pace while away. FOB Commander joined to the map (done): one
   purse (no loans, market or rivals inside the war), the base on its world's own ground with a site for each ground
   slot, the map's slots and its buildings as one. Left for FOB's own guide: enemy-held sites and pacification, the
   lab, publicity out of FOB played alone. The Foundry's station: built and in the battle (Ramzies: "as is").
5. **Clearance and bigger maps**, CAMPAIGN.md step 5's map side. *Done* (30 November 2026): clearance 1 to 5 for each side
   (labs, forges; ships, stations, buildings and armoury ranks by level); small, medium and large maps with seats for
   the Molt and the Talon. The Molt's and the Talon's fleets and stations are built as models (Ramzies, 30 November 2026:
   "good to go"; Talon C the crescent, Molt E the thorn), and both fight in the fleet battle, each its own way (the
   Talon's strong shields, beams and breaking off; the Molt's smoke and boarding). Both are sides on the war map
   (0.99.10): a war is against one, two or all three; the Molt spread, the Talon raid, the Foundry build and push, and
   they fight each other where they meet (resolved, never played).
6. **The ground fight to its guide** (docs/vision/ground-fight.md section 9). *Done:* publicity out, the side colours and
   shapes, the six world types, the Vanguards downed not dead, the gunner's console, the fleet overhead as the gunner's
   arsenal, the drop from orbit and the debrief back to the map, a landing's Vanguard team in and out. Each enemy in its
   side's design language on the ground: the Foundry's troops, buildings, jammer and dropship; the Talon's six troops;
   the Molt's six troops and its ten buildings and posts; the Talon's buildings, posts, jammer, ruins and dropship
   (0.99.10). A landing with troops only is fought with sergeants of the line. *Left:* the whole team of five in the
   fight (it has four places), the Talon mothership as a real ship class, the Federation's troops against call 14.
7. **The Vanguard teams**, CAMPAIGN.md step 4. *Done* (30 November 2026): the team of five in the war and the VANGUARDS
   screen, landings with the team, repair, scars, the memorial wall and recruits, teams on the map (aboard a fleet, on
   the ground at a world, in their own boat; more teams as the fleet grows); the armoury, the loadout making the role,
   and ranks (0.99.10).
8. **The old campaign retired and the menu's new look**, CAMPAIGN.md step 6. *Done:* the war map is the Galactic
   Campaign, js/galaxy is gone, publicity is out of what the war reads, the STORE's war chest is retired; the menu is
   "the contractor's terminal" over the fleet in orbit.
9. **The Federation fleet as "keel and frame"** (Ramzies' D and E), the cruiser's keel gun, the Federation station's
   real paints and turning rims, a raid on your station played alone. *Done.* In 0.99.10: gun platforms round a
   station, wrecks as cover, every keel gun firing only where the bow points, a raid that ends, a raid sent from the
   map. The fleet battle's guide (section 9) is fully built.

**How questions are settled** (Ramzies, 30 November 2026): "use our direction as the guide and as best you can just
answer the questions and build it out, we'll do tons of changes based on player feedback, but we need to be able to
test our ideas". A session decides by this file's identity block, CAMPAIGN.md, ASSETS.md and its guide, builds, and
writes the decision in its notes under "Decided by the direction". He is asked only when two readings of the direction
would give very different games.

**Pushing** (Ramzies, 30 November 2026): 0.99.9 goes to GitHub at his word ("update the git"), with screenshots first.

**Also in 0.99.10** (decided by the direction): a guided opening for a first war; the fleet battle's four set battles;
the enemy stations' defences, each its own way; enemy ships that use wrecks as cover; the Vanguards' boat as a model;
the whole team of five in the ground fight; the lab as a slot building in FOB Commander; a taken world's enemy-held
sites and pacification.

**In 0.99.11** (decided by the direction): each game played through as a new player and its rough edges fixed (the war
map's guide to the first fight, the fleet battle's callouts, Escape, F and hulks); FOB Commander to its guide (played
alone on the lean economy with a setup, the Publicity Office out, daily life simpler, six build words, a wave's
briefing card); the enemies balanced; the Talon mothership as the Eyrie; the team's orders on keys in the ground fight.

**In 0.99.12** (decided by the direction): High Orbit to its guide (a station built for a job, the joins carrying power,
air and heat, zero g, three watches, four departments, its leaner screen, publicity and the market out); stations that
defend themselves with what is built; FOB Commander's Mortar Pit, waves' list and twelve buildings remade; each enemy's
own way on the ground, the helmet camera, the troops' three orders; the Federation's troops in call 14; the fleet battle
by touch, GRAPHICS LOW, set battles won at a learning pace. On Windows the game is its own app, with no browser.

**Next** (decided by the direction, after 0.99.12):
- *The war map session:* the rest of FOB Commander's buildings; people floating in the station's still parts; dressing
  the station's new surfaces (its materials, sky, earthshine and the orbital night).
- *The fleet battle:* the station's parts in the Federation's hardware (built, to be checked and merged), their UV
  layouts, the Shipyard's slip and the Fortress's gun deck.
- *The ground fight:* lit parts that hold their light at night in every game; the other two cut-ins; a repeatable
  Blender build; what is left of its guide.

**Later:** bug rounds across every game, as many as it takes; then the passes (fun, smoothness, graphics and style).

**Agreed in the vision guides, to be built where they fall** (each guide's section 9 holds the detail; not copied here):
- **Every game** (docs/vision/README.md, calls 1 to 13): your side's colour is your livery's glow; one set of side
  colours and shapes; two currencies, never both in one place; the Talon as relic predators; each game's own debrief,
  then the paused map; one model for one thing; the Vanguards downed, not dead; one list of world types; the station
  in the space battle; the lab as a slot building.
- **The war room's list** (above, in "Each game's list") is replaced by docs/vision/war-map.md section 6, and its "one
  look across the games" (section 9, item 9) joins Look and feel.
- **The space battle**: its list (docs/vision/space-battle.md section 6); the Federation as thrust towers; the light touch
  of thrust (also for SPACE.md).
- **The ground fight**: publicity out of it, the gunner's console, the six world types (docs/vision/ground-fight.md
  section 9).
- **FOB Commander**: daily life to housing and walks, one voice on the desk, the leaner interface, the land and its
  sites (docs/vision/fob-commander.md section 9).
- **The station**: the three kinds (Shipyard, Fortress, Harbour), its placement in place of the gravity plates, its list
  (section 6), the station in the space battle (docs/vision/station.md section 9).

## Priority: the order to work in (set 29 November 2026, after the check above; each item one version; tick each off as it ships)

Done from the order of 28 November: the black rocks (0.93.1), water in the ground fight (0.94), the jungle tree (0.94.1),
FOB Commander's light (0.95), walls (0.96), defensive waves (0.97: a raid comes as a wave in 3D from the side warned of,
fought by turrets and troopers at posts on the wall; breaches, wounds, wrecking and a report) and base shields (0.98:
dropships, artillery and Leapers from above, the Shield Generator's dome against them). Ramzies, 29 November: "the dream
is to have all 3 mini-games be a part of one cohesive whole", so the games are joined up first.

**First: bug fixing** (Ramzies, 29 November 2026: "a very vigorous round of bug fixing"):
1. **0.98.1, the rule-breakers** from the check: a ground win does more than the cards would; a starting post's first
   visit no longer stops its pay; a post alone no longer sees the last campaign; a fresh site for each new post alone;
   challenge coins and commendations kept out of campaign fights, an aborted landing not counted; the jungle and the
   city as campaign worlds.
2. **Bug rounds**, as many as it takes: what Ramzies finds (a quick game shown on the menu as the Galactic Campaign, to be
   loaded), what a bug hunt through each game finds, what playing every game from the menu and back finds.
   **(0.98.2: the first round: his find (a campaign left in memory, written again by every quick game) and what a bug hunt
   through the menu and each of the four games found; test/menu_saves.py. Left for later rounds: the Offices' troop and
   transport figures, turrets in a wave ignoring ammo and power, the utilities cache, a freighter that cannot unload
   holding its berth, the station's dilemmas out of sight on a phone, the base's garrison on a fortress assault.)**
   **(0.98.3: the second round: those left over, and what playing every game from the menu and back, the campaign through
   its rounds and every screen on a phone found. After it, no more bug rounds on the old war room, which is being
   replaced; the games that stay keep being fixed.)**

**Players, 29 November 2026** (Ramzies): they don't want to play the full campaign, "it's not very fun"; told the Empire at
War idea, "they seem to really like that idea, but the current vision isn't what they want". What puts them off: too slow,
turn by turn; unclear what to do; battles that aren't fights; too much satire machinery. So the pivot comes next, as a
new campaign built beside the old one, and fleet battles become **a playable space battle, a fourth game** (Ramzies). The
design is **docs/CAMPAIGN.md**, to be agreed before it is built; its build order replaces items 3 to 8 below, which it
takes in (publicity goes with the old campaign, rather than being stripped out of it first).
**(0.99: step 1, the space battle alone, built: FLEET BATTLE on PLAY, the Federation against the Foundry, docs/SPACE.md.)**
**Where it is played** (Ramzies, 29 November 2026): PCs and laptops, with mouse and keyboard, touch screens (laptops,
the Surface) and maybe a controller later; not phones. Nothing new is laid out for a phone, and phone-only layout work
stops; touch stays. The bug hunts stopped too, as the scope changed with the new plan: a new game (the space battle) and a
campaign made more our own.

**Then: the pivot, designed first and agreed before it is built** (the pivot above; each item one version or more; now
in the order of docs/CAMPAIGN.md):
3. **Publicity out**: ratings, the loss by ratings, sponsors, stunts, footage, viewers, the network, galas and parades;
   the satire kept in the writing. (First, because the rest is simpler without it.)
4. **The galaxy map as Empire at War's**: real time with pause; lanes; worlds with build slots and a station's level;
   small, medium and large maps; the battle waiting (fight it, resolve it, pull back), orbit before the landing.
   It takes in what the check asked of the war: the posts run in the same time (rule 5); a landing on a base's system is
   FOB Commander's wave (held, the landing is thrown back; lost, the system's ground falls, and the system with it); an
   attack on a station's system is the station's fight in orbit, made a real fight; the fleet and the station overhead
   give the ground fight and the waves their strikes; the enemy's posts on a world are the ground fight's fortress and
   bases; every fight played or resolved, playing it well beating the resolve.
5. **Unlocks** as a war of this kind has them, in place of the armoury rank from posts in profit.
6. **The Vanguards**: five-person cyborg teams, customised by the player, lives that matter; the STORE as their
   loadouts, mattering at each stage of the war; in every game (old list item 7).
7. **One of each** (rule 4): one purse, one market, one kind of troops in a campaign; one set of grants; the war's
   difficulty passed to the posts.
8. **Mission menus as Empire at War's**: the world's panel, the battle waiting, the briefing, the result.

**Then: the look** (Ramzies, 29 November 2026: "sci-fi realism"):
9. **The main menu**, gritty and sardonic, not a cartoon; **the PLAY tab's pictures** made to make you want to play.
10. **COLLECTION inside CAREER**, its models brought up to date.
11. **The three enemies** worked harder for sci-fi realism, in space and on the ground.

**Then: the station brought up to date** (Ramzies, 29 November: "make sure the orbital station sim is up to date as well"):
12. **The station's simulation**: power and life support carried through the joins (as FOB's utilities), people with a
    day, needs and wounds, a shipyard and drydock in its simulation (ships built go to the war, the war's fleets dock to
    be mended), a goal past CITADEL, its interface in lenses and a task board as FOB's; tests to match FOB's.
13. **The station's realism**: contact shadows, PBR, the real sky's light, scanned materials and hulls, shadows on.

**Then the passes** (Ramzies, 29 November: "that all the games are fun, using principles of fun", "that everything runs
smoothly and we met the previously stated ideals when it comes to graphics and style"):
14. **Fun**: every game, alone and in the campaign, against the r/gamedesign post's principles (its text still to be
    pasted in; Reddit cannot be fetched from here), an end or a goal past the last charter and tier among them.
15. **Smoothness**: 30 to 144 frames a second, always; loading; hitches.
16. **Graphics, style and our own names**: the audit against the realism order and "GTA V, not PlayStation 2"; the
    leftovers in the check cleared; the names (the credits' SESF, the menus' "ORBITAL COMMANDER", list item 23); the
    README brought up to date.

**Then realism, continued**:
17. **FOB Commander's buildings remade** in Blender with scanned materials, their own texture layouts and far forms; the
    foundations and walls in scanned concrete (list items 22 and 25).
18. **The war room** in the same realism pass.

**Then each game, alone** (rule 1; the list below, in its order):
19. FOB's waves, the rest: breaches left as ruins to repair, wire and our own artillery in the fight, supplies stolen,
    the Leapers timed into the fight rather than ahead of it.
20. Quick-time events in FOB Commander and the station (list item 8).
21. Daily challenges (list item 9).
22. Weapon fire, explosions, fog and weather (list item 10).
23. FOB Commander's buildings destructible (list item 12).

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

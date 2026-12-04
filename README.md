# Orbital Fury: Galactic Command

**Prototype 0.99.14.** One war, five games, in one.

You found a command (a name, a livery: emblem and colours) and take worlds back from the enemy. The **Galactic Campaign**
joins five games into one war, and each of them can also be played on its own from the PLAY tab:

| Game | What you do there | What it is in the war |
|---|---|---|
| **The Galactic Campaign** (the war map) | Worlds on lanes, in real time with pause: build, send your fleets, take worlds. | The war itself. Every battle stops the map: fight it or resolve it. |
| **Fleet Battle** | Command a fleet in orbit, in full 3D, against the Foundry, the Talon or the Molt. | Every fight in orbit. |
| **Orbital Fury** (the ground) | Cover your Vanguards' landing from orbit with the guns of the fleet overhead. | Every landing you make. |
| **FOB Commander** (the base) | Roads, zones and buildings on a world's own ground; hold the wall when a wave comes. | Your bases. An enemy landing on one is its wave. |
| **High Orbit** (the station) | Build a station for a job, part by part: a Shipyard, a Fortress or a Harbour. | Your stations. A battle over one has the station in the fight. |

Everything can be played or resolved, and nothing has to be played to win. A war is against the Foundry, the Molt or
the Talon, or two or all three of them at once, each with its own way of war on the map, in orbit and on the ground.

## Play it on Windows (a desktop, a laptop, a Surface)

Download the game (on GitHub: **Code**, then **Download ZIP**), unzip it, and double-click **INSTALL.bat**: it copies the
game into your user folder (no admin needed) and puts **Galactic Command** on the desktop and in the Start menu. Or just
double-click **PLAY.bat** in the unzipped folder to play without installing. Either opens the game **as its own app, in
its own window**: no browser opens, and it runs on the same engine every time (WebView2, which comes with Windows 11),
whichever browsers you have and whichever is your default. It is served from your own computer only (nothing goes
online); closing the window stops it; F11 is full screen and back. The app is built on your computer the first time, in a
second or two, with the C# compiler that comes with Windows: nothing is downloaded. Saves made in the old Microsoft Edge
window are brought over. Touch screens work: tap, drag and pinch. `INSTALL.bat -Remove` takes it away again.

**To play the latest version as it is being made**: run `tools\app\latest\build.ps1` once. It builds
`dist\GalacticCommandLatest.exe` (with the C# compiler that comes with Windows) and puts **Galactic Command (latest)** on
the desktop. That plays whatever is in this folder when you open it, in its own window, with nothing cached, so every
change is there the next time (F5 reads the files again without closing); it keeps its own saves (port 8775), apart from
the installed game's.

## What's new in 0.99.14: quick to the fun, harder hits in every game, recorded sound ready

Everything here answers the first players' word on 0.99.13 (docs/FEEDBACK.md, 3 December): hard to get into, too much
at once, flat, and wanting real sound. The research behind it is docs/BEST-PRACTICES.md.

- **PLAY NOW.** HOME leads a first-time player with one button: an easy war on a small map against one enemy, with the
  guide. CUSTOM WAR keeps every choice. No founding screen before any game: a command is made for you in the livery you
  wear, to name and paint on LIVERY. The war's setup is down to a line a choice.
- **The war map.** Fleets meeting flash and ring in both colours, a world changing hands washes into its new owner's
  colour, an invasion comes down with a ring closing on the world. A battle arriving slams its panel in; its result
  comes back as a VICTORY or DEFEAT card with what it changed. The guide is one short line a step, the war at half pace
  while it teaches; alerts jump to their place with J; the world panel is slimmer.
- **The fleet battle.** A first fight for a newcomer: no setup, the fleets close, the first shot within a second, a guide
  that teaches three things by doing them (TUTORIAL on its card). Trauma shake scaled to the moment and the distance, a
  brief slow-down and shockwave when a capital ship's reactor goes, and a line from each enemy to the ship it means to hit.
- **FOB Commander.** The waves on a clock you can see, the first 75 seconds after the Command Post and small; the turret
  from the landing, loaded; building four times faster; where the next wave comes from marked on the ground. Shake on big
  hits, kills bursting in each side's colour, a wave heard as well as seen.
- **The ground fight.** NEW OPERATION folded to a name and DROP IN; first contact seconds after the landing; what a
  newcomer does not need one hover away; the enemy's shells shown before they land; shake that moves the camera, a
  hit-stop on big kills; training cards in a line or two.
- **High Orbit.** A first station opens with a Core Segment in hand and the rings showing; parts build with weight and sound.
- **The sound bank.** js/core/soundbank.js plays recorded effects and music where assets/audio/manifest.json lists a
  file, and the made-in-code sound where it does not: every game routes its big sounds and its music moods through it.
  How to add files, the ids, and which licences are safe: assets/audio/README.md.

## What's new in 0.99.13: FOB Commander as a defence game, one menu and one set of controls, the campaign's five fixes

Everything here answers Ramzies' feedback on 0.99.12 (docs/FEEDBACK.md).

- **FOB Commander, from a foothold to a planetary defence.** A base begins with a landing: a few troopers, crates and
  the Command Post in hand, nothing placed. Foundations are four kinds (dirt, gravel, concrete, reinforced concrete)
  dragged out anywhere; buildings go anywhere on a good enough one, and R turns them. No roads, zone types, power grids
  or green cells: what stands on a foundation draws on the one supply. The base climbs four standings (Foothold,
  Outpost, Fortress, Planetary Defence) with RAISE on the Command Post; what is not open yet is greyed with what opens
  it. Every defence shows its reach as a ring, a gun that cannot fire says why, and in a wave troopers stand to at the
  wall while everyone else takes cover. Morale is the one mood. One screen: a top strip, five build words on 1 to 5, an
  ORDERS list of only what needs you. Photo mode is back (F4). The supply craft is one model.
- **One menu in every game**, in the middle of the screen, the same order everywhere; PAUSED on an amber frame in every
  game. LIVERY is a main-menu tab again, and the war map wears it.
- **One set of controls**: W A S D and the arrows move the view in every game, Space pauses, Esc steps back, 1 to 9
  are the game's tools.
- **The campaign**: a new war is against all three enemies; it opens paused on a briefing card; fleets on one lane meet
  and fight; more lanes, no dead ends; no true scale, bigger worlds, the pick framed in amber.
- **The fleet battle**: models that failed to load are asked for again (no more plain wedges); attack-move; the
  high-pitched hum is gone; the view moves well at any frame rate; battles last two to six minutes.
- **The ground fight**: medpacks, not stims; everyone walks round buildings and walls; the helmet camera holds steady;
  smoke and fire stand in 3D; explosions look like explosions. The Molt's strains and fliers, the Foundry's walls and
  assembler, and the Talon raid that takes what it came for.

## What's new in 0.99.12: High Orbit rebuilt, stations that defend themselves, each enemy its own way on the ground

- **High Orbit, the station game, is built for a job.** Each station is a Shipyard, a Fortress or a Harbour. A Shipyard's
  slip lays down destroyers and up (in the war, they go to the map); a Fortress fights hardest; a Harbour trades most and
  mends fleets fastest. Each has a great work at level 5 (the capital ship, the bastion, the jump gate), and finishing
  it wins a station played alone. The Publicity Office, the tax, colonists, the weekly allotments and the market are
  gone: the people who come aboard are spacers on leave, and the stores are three bars.
- **Every join matters.** Power, air and heat run through the joins: a hab hung on a truss has power but no air, a
  reactor with no radiator runs hot, and a broken core darkens everything beyond it. Zero g is the rule: quarters, the
  mess, the bar and the medbay go only where the station turns.
- **The crew's day.** Three watches round the clock (one at work, one in the mess and bars, one asleep), four
  departments in place of seven divisions (the Yard, the Docks, the Guns, the Crew), and new hands off the next ship.
- **Its screen reads like FOB Commander's**: a slim top bar, a task board of three goals for the station's type, one
  feed line, a build bar of six words that open small cards, lenses drawn on the hull (L), and a click on a part to
  step inside it (Esc steps back out).
- **Stations defend themselves with what you build.** Every station of yours builds its own guard of small ships, and
  it fights any enemy that reaches it. A station built in High Orbit fights with the guns, shields and hangars you put
  on it. Played alone, a raid on your station is a fleet battle (fight it or resolve it), and what the raiders hit comes
  back as repairs; raids that get through wound the crew, and the dead are named on the station's roll.
- **FOB Commander.** Its own artillery, the Mortar Pit, shells the thickest knot of an attack over the wall. The wire
  cuts the enemy, raiders who get through steal supplies, and breaches stay open until they are repaired. Twelve
  buildings are remade as cyberpunk military prefab: the command post, barracks, vehicle bay, ore mine, biofuel
  extractor, Floodlight Tower, Underground Bunker, Supply Depot, Solar Array, Biofuel Generator, Comms Tower and Medical
  Bay (now with the green aid cross). DEFEND has its own GUNS group, the top bar is slimmer with a clock for the next
  landing, and the lenses are on keys 1 to 5. Fixed: the trucks have their headlights back, and an idle generator no
  longer dims every lamp in the base.
- **The ground fight: each enemy its own way.** The Molt's operation is burning a hive's heart while the creep closes
  in. The Foundry build forward as they come: a war party that is not fighting puts up a gun post. The Talon raid: they
  go for the weak point, pull back, and come again. A downed Vanguard's helmet camera cuts in at the top of the screen.
  The troops take three orders (go here, hold, follow the team) and are three squads.
- **The Federation's troops in their new look**, in every game: the soldier a corporate security trooper with a lit
  visor, the Vanguard with a chrome jaw and arm and lit seams.
- **The fleet battle.** The set battles can be won at a learning player's pace. Attacking an enemy station takes a
  large fleet. When a fight goes quiet, a callout says what is left and what to do. It plays by touch, every control a
  finger's size. On a weak laptop, OPTIONS > GRAPHICS > LOW holds 30 frames a second in a large battle, and AUTO learns
  your machine after one battle.

## What's new in 0.99.11: a leaner FOB Commander, and each game played through as a new player

- **FOB Commander on its own is leaner.** No market, no loans and no rival bases ranked against you: Head Office pays a
  daily allocation by the charter you hold, and supplies are bought at their plain price. The Publicity Office is gone;
  banners and monuments are the PROPAGANDA tab, and in a campaign propaganda helps pacify the world.
- **A base alone starts with a setup**: the world, how many sites it has, the enemy, and how settled it is (pacified and
  quiet, not pacified with enemy-held ground to take back, or under attack).
- **Its daily life is simpler**: no mess hall, no latrines and no daily review; your people eat from the depots, and one
  voice, COMMAND, speaks for the Offices. The build bar is six words (BUILD, LIVE, MAKE, POWER, DEFEND, PACIFY) where
  there were thirteen tabs.
- **An enemy landing on your base opens with a briefing card**: who is coming, from which side, and how long you have;
  it waits for READY. Leave before the wave ends and the map settles it from where it stood. The cards name whoever
  landed (they said the Foundry every time).
- **The war map, played as a new player**: your fleet's SEND button sits at the top of its card; the guide's box no
  longer covers worlds; once your first world is claimed the guide points at the enemy and makes their world glow; an
  enemy claiming a world shows in its own colour and in WHAT'S COMING. A Vanguard team travelling alone shows as its
  boat on the lane.
- **The enemies are balanced** against each other: the Talon carry troops on their destroyers, and the Molt spread more
  slowly, so each is about as hard as the Foundry.
- **The fleet battle, played as a new player**: callouts no longer scroll past unread (the same news close together
  is one line); Escape cancels an order or clears the selection before it opens the menu; F frames the whole fight;
  ship marks pass under the panels; a fleet reduced to drifting hulks has lost. The first set battle's lesson is
  plainer, and the station raid is against the Foundry.
- **On Windows the game is its own app.** PLAY.bat, the installed shortcut and the "latest" build open the game in a
  window of its own, with no browser: it used to open in a Microsoft Edge window, and now and then in Chrome or Opera.
  One copy at a time (opening it again brings the open game to the front), F11 for full screen.
- **The ground fight: orders for the team, on keys.** V go here, Z hold here, X fall back, C get the wounded out (the
  team carries the downed to the landing zone and a dropship lifts them out), N carry on. The troops' orders are the same
  keys with Shift. The Talon mothership overhead is their real carrier, the Eyrie.

## What's new in 0.99.10: three enemies on the map, and the armoury

- **A first war has a guide.** One short prompt at a time on the map, and whatever it points at glows: your capital's
  panel, a ship, your fleet, claiming a world, clearance, and the first battle and the first landing whenever they
  come. Each prompt goes once it is done; SKIP THE GUIDE switches it off.
- **The fleet battle opens on four set battles**, each teaching one enemy with one plain line: the Foundry, the Talon,
  the Molt, then a raid on your station. Giving no orders loses; doing what the line says wins.
- **Pick your war.** A new campaign is against the Foundry, the Molt or the Talon, or (on a medium or large map) two or
  all three. Each has its own capital, its own fleets and its own way of war, and they fight each other where they
  meet. An enemy whose capital falls is out of the war; take the last capital and the war is won.
- **The Molt spread.** A world next to one of theirs fills with infestation unless it is garrisoned, and then the Molt
  rise out of the ground.
- **The Talon raid.** Fast fleets loot a weak world and are gone before your fleet arrives. A raid on one of your
  stations can be fought in the fleet battle.
- **A taken world has to be pacified.** Some of its sites are held by what is left of the enemy: it pays less and those
  sites take no buildings until they are cleared. A barracks or a Vanguard team clears them on the map; in the base, a
  strongpoint in reach takes one. On the board you can see the Molt's infestation creep along the lanes.
- **The Science Lab** is back in FOB Commander, in a campaign, as one of the war's research labs.
- **The Vanguards' armoury.** 27 items of gear from four makers. Standard issue is free; the rest is bought with the
  war's credits and opens with clearance. Gear is fitted at a world of yours, and the loadout makes the role (a machine
  gun makes heavy weapons, a trauma kit a medic). Implants stay for good; a member not brought out is lost with what
  they carried. Ranks count: a recruit shoots a little worse, each rank from corporal up adds accuracy and health, and
  a lieutenant lifts the infantry near them.
- **Fleet battle.** A station fights with gun platforms round it, one for each level. Big wrecks are cover: they break
  into great pieces that stop shells, missiles and beams. The corvette's and frigate's keel guns fire only where the bow
  points, like the cruiser's. A raid ends: raiders who can no longer fight jump out, and after six minutes your patrols
  arrive. The first ship to break up no longer freezes the picture for a moment.
- **Enemy stations defend themselves, each its own way**: the Foundry with heavy gun blocks, the Talon with beam pylons
  inside the spire's shield (break the shield first), the Molt with brood pods that breed boarders. Talon ships hide
  behind wrecks to recharge.
- **The ground fight.** The Talon's buildings, posts, jammer, ruins and dropship are rebuilt in their crescent look
  (worn stone, old bronze gone green, red cloth, violet only for relic tech), and the last of the Molt's old pieces in
  the thorn look. A landing with troops only can be fought: a sergeant of the line leads each group. **The whole team
  of five goes down**: five places in the fight, where there were four (each Vanguard carries three call-ins, not four).
- **The menu** names the war by its enemies.
- Decided by the direction, to be changed by what players say: every call made while building this is written in the
  sessions' notes.

## What's new in 0.99.9: the new campaign

The campaign is rebuilt as players asked for it (docs/CAMPAIGN.md): one war on a map in real time, where every battle
is a real fight you can play. The old campaign (its rounds, card battles, ratings and network) is retired, and saves of
it are deleted.

- **The Galactic Campaign is the war map.** Worlds joined by lanes, in real time with pause. Worlds pay credits, the one
  currency; ships, posts and stations are built from a world's panel; fleets travel the lanes. When fleets meet, or you
  land, the map stops: FIGHT IT (the fleet battle, the ground fight) or RESOLVE it. Small, medium and large maps;
  clearance levels 1 to 5 open ships, buildings and gear.
- **Bases and stations on the map.** A base is FOB Commander on that world's own ground, paid from the war's purse (no
  loans, market or rivals inside a war); a Foundry landing on it is a wave to hold. A station over a world is in the
  fleet battle fought there. Posts you have played run at half pace while you are away.
- **The Vanguards.** Every war starts with a team of five aboard your first fleet: a rifleman, heavy weapons, a medic,
  an engineer and a marksman, each with a name you can change. V opens their screen: a card for each member, and the
  memorial wall. A landing takes the team down with the troops: fight it and they are your squad on the ground. Downed
  and brought out, a member comes back scarred and spends days in repair; not brought out, they are gone, and the wall
  keeps their name. Empty places are filled with raw recruits. A team can go aboard another fleet, onto the ground at
  a world of yours (building there goes half again as fast), or off in its own fast boat; a bigger fleet lets you
  raise more teams. Their armoury comes next.
- **Fleet battle: three enemies that fight nothing alike.** The Talon hide behind strong violet shields that take
  everything until they are down, strike with beams, and break off to recharge: run them down, and knock out their
  shield generators. The Molt come wrapped in spore smoke that guns can only fire into close up and missiles cannot
  lock through, and their swarms board your ships: a ship whose crew loses is lost. The Foundry stays all armour.
  Each has a station you can attack, and there is a new way to play: **a raid on your station**, with only the station,
  its squadron and a small guard against raiders sized to it.
- **Fleet battle, the rest**: sound; radio calls as babble with the line on screen (no spoken words in any game); the
  light by where in the orbit you fight (day side, terminator, the world's shadow); fleets that arrive and jump out; a
  briefing and a debrief.
- **A new Federation fleet, "keel and frame"**: an armoured gunship forward, an open girder frame behind it carrying
  tanks, reactor and radiators, the crew in a drum aft. The cruiser's belly turret is now a keel gun: it hits hard but
  fires only where the bow points.
- **One model for one thing, one look for each side.** A ship is the same model in the fleet battle, on the war map,
  behind the menu, at the station's yard and in the ground fight's drop. The Foundry's troops, buildings, jammer and
  dropship are rebuilt as its ships are (girder frames, black slabs, bolted red iron); the Talon's troops in patched
  bronze with their crescent; the Molt's troops and buildings in dark chitin, bone and a sickly green glow.
- **The ground fight**: the fleet overhead is the gunner's arsenal; the drop from orbit and a debrief that goes back to
  the map; a gunner's console with only what the gunner needs; Vanguards who go down are got up by a teammate or carried
  out, not replaced from a pool of lives; six world types from one list; each side's colour and shape on every mark.
  The WATCHING meter and the rest of publicity are gone.
- **The station**: the hull paint is a choice of five real paints, with your colours on the bands, nameplate and
  emblem; rings and drums turn for one g, and the docking ring stays still.
- **The menu's new look, "the contractor's terminal"**: glass panels over your fleet holding station above a world,
  live in 3D in your livery. HOME is the campaign as the contract in hand, with the FRONT ticker running your war's
  own news.
- **The STORE**: the war chest, the Network deal and the reserve contracts are retired, each paid back once.
- **Play the latest build on Windows**: `tools\app\latest\build.ps1` puts **Galactic Command (latest)** on the desktop.
- **Fixed**: in FOB Commander, a 3D view the browser dropped and gave back came back a third darker (the sky's light
  was not made again).
- (The Vanguards' armoury, the Molt and the Talon as sides on the map and the platforms round a station, still to come
  then, are in 0.99.10.)

## What's new in 0.99: the fleet battle

The first step of the new campaign (docs/CAMPAIGN.md): a fourth game, **FLEET BATTLE**, on the PLAY tab. A battle in orbit,
in real time with pause and full 3D movement, the Federation against the Foundry (docs/SPACE.md is the design).

- **The setup**: how big a battle (small, medium, large), your fleet (a ready-made one or your own, ship by ship within the
  budget), how hard (the enemy's fleet at 80%, 100% or 125% of yours) and the world over which it is fought.
- **Five classes a side**, each with one job: corvettes (point defence), frigates (missiles), destroyers (torpedoes and a
  heavy gun), cruisers (heavy mass drivers, thick armour) and carriers (fighter and bomber wings; the Foundry's put out
  drone swarms). New models for all of them, their turrets and their craft, made in Blender to the battle's own numbers.
- **Sci-fi realism**: shells you can see crossing the gap (far, fast, turning targets are missed), guided missiles and
  torpedoes that point defence shoots down, armour thickest at the bow and worn through where it is hit (flank them), and
  the parts of a big ship to aim at: engines, turrets, launchers, hangars, point defence, the reactor, the shield generator.
  The Federation has light shields that stop point defence and craft cannon; the Foundry is all armour.
- **Orders**: move (with the move disc, for height, as Homeworld does it), attack, aim at a part, escort, hold; three
  stances, four formations, one ability a class, pull back. Ships with no orders fight on their own.
- **Kept readable in 3D**: a grid at the height of the selected ships, a line from every ship down to it, range rings, and
  marks over ships too small to see.
- **Mouse and keyboard, and touch**: left click and drag to select, right click to act, the right or middle button to
  turn the camera; by touch, tap, hold and drag to box select, MOVE and the height slider. Space pauses; 1x to 4x.
- **The end**: who won, what each side lost, and the news's view of it. The rules run headless and are tested
  (test/space.mjs: battles to the end, the counters, a save in the middle, the resolve against play); the game from the
  menu is test/space_ui.py.
- (All of what was still to come in it then, the Molt and the Talon, sound, the station in the fight and the campaign
  map that sends fleets here, is in 0.99.9.)

## What's new in 0.98.3: the second round of fixes

What the first round's hunt left for later. Next comes the new campaign (docs/CAMPAIGN.md): players want the Empire at War
idea, not the campaign as it is, so it is rebuilt in real time, with a playable space battle.

- **FOB Commander's turrets fire on ammunition.** A turret with none no longer fires in a wave; one that fires spends its
  stock (15 rounds is about 75 seconds of fire) and the trucks bring more. The base says when one runs dry. With no power
  a turret still runs at 30% on its own cells.
- **The Offices count who really ships.** TRANSPORT, READY TO SHIP and the HUD's READY count the troopers the next
  transport takes: trained and idle, not on guard, wounded or crewing, and not the Patrol Office's reserve (they showed 23
  when 16 would go). Transports leave once a watch, and the Offices give the clock times (00:40, 04:40, 08:40...), where
  they said 16:00.
- **The base's figures.** The DAY tooltip's allocation counts the charter's share; water and morale no longer run on a
  stale power cut; troopers shipped or sent on patrol in a wave come off the wall (they kept firing, and being shot).
- **The station.** A freighter nobody can unload (no Cargo Store, or Supply at nothing) gives up the berth after two
  minutes and says why, where it held it for good. A matter of people comes first on the desk, ahead of requests, so it
  is never hidden behind one; "+N MORE ON THE DESK" says what is waiting.
- **The ground.** A base's garrison on a fortress assault holds the landing zone (it did nothing: there was no site for
  it); the Enemy setting kicks in from the next mission, as it says, not the one after; a campaign fight's armoury no
  longer shows a bar to the next rank by missions, which the war does not use.
- **The README** said a fence on a foundation gets no bonus; it does, as the code and its test always had it.

## What's new in 0.98.2: a round of fixes

The first bug round of the new direction (docs/DIRECTION.md): Ramzies' own find, then a hunt through each game.

- **The main menu.** A campaign left in memory was written again by every quick game played after it ("saved just now",
  CONTINUE lit), and even brought back after it was deleted. The menu now lets it go, and only the campaign saves the
  campaign. JUMP IN names the campaign only once one is founded. test/menu_saves.py plays it through.
- **Saves.** Closing the browser mid-battle can no longer keep a round's income and replay the round; a save switch that
  fails puts everything back; a base or station save that will not load is set aside (`.bad`), not written over; a full
  browser says so; errors after the first are shown again.
- **The war.** A post lost with its system no longer comes back whole when the system is retaken (its layout is dropped
  when the campaign is next kept); a new war starts without the last war's posts; the war stops when the board sacks
  you; a ground fight lost never takes or holds the system by itself; propaganda is used up when played; a stock over
  the cap is not cut back at the end of a round; fleets that merge blend their wear; a tutorial step skipped no longer
  breaks the action bar.
- **The ground.** A campaign fight lost no longer deletes the operation played alone (same storage); the last payment
  toward a Classified item buys it; a retried mission keeps its objective, and a mission held at the briefing keeps
  attack or defence; leaving a campaign fight after the drop retires it, as ABORT MISSION does; two settings that did
  nothing are gone.
- **FOB Commander.** A Motor Pool demolished mid-delivery gives its trucks' jobs back (the building they were bringing to
  starved for good); loading no longer hands out a new deployment order; Head Office calls take from the stores and pads
  only; a warhead in the Missile Silo meets the wave as it forms, on its biggest group; a Shield Generator switched off
  or pulled down mid-wave drops its dome; condition stops at nothing and the HQ can be repaired; reading the BUDGET page
  no longer changes the rank; a wall with something mounted on it, or the foundation under a Fortified Wall, cannot be
  taken out from under it; the Vehicle Bay card shows its rover.
- **The station.** A part demolished with someone in it gives back what their task held (a freighter stayed docked and
  a fault unmended for good; saves already stuck are freed on loading); the checkpoint dilemma waits for a freighter
  berth (it stopped the station's step); a full fire-support platform reaches full readiness (it stopped at 49%).

## What's new in 0.98.1: the games, fairer together

The first step of the new direction (docs/DIRECTION.md, "How the games fit together"): each game is a game of its own, and
the campaign plays all three together, after the model of Star Wars: Empire at War. Every game was checked against its
rules; these are the places where the joins worked against the player.

- **A ground fight won beats the cards.** It does 0.9 of a full engagement to the fleet overhead and up to 0.6 more for
  the share of the squad still standing, so a clean win is a full engagement and half again (it had been 0.7, less than
  leaving it to the cards). The war's bot, playing everything, now wins in 80 rounds instead of 88.
- **A starting post opened and left at once keeps paying.** A post that has not run long enough to tell (a base before its
  first day closes, a station before a minute) keeps the profit the map had.
- **A post played alone answers to no war.** It no longer picks up the last campaign's founding grants or its "gives the
  war" strip, and a new base or station alone is a new site each time (`?seed=` keeps the old one, for the checks).
- **Campaign fights are one mission.** They no longer spend the operation's challenge coins or roll commendations and
  offers, and a landing called off is not counted as a fight.
- **More of the ground fight's worlds in the campaign.** The capital is fought in its city blocks, and the colonies of the
  eastern front, the Molt's biomass worlds, are jungle.

## What's new in 0.98: base shields, and attacks from above

- **The enemy comes from above too.** The Foundry's dropships and the Talon's war barges fly in over the wall and put
  troops down inside it, past every wall and gate. Their Rocketeers and Bombardiers stand off beyond the troopers' reach
  and shell the base. The Molt's Leapers vault the wall.
- **The Shield Generator** (DEFENCE, on an Operations foundation) throws a dome ten tiles round it in a wave. A dropship
  coming at it is turned away to land outside the wall; shells burst on it; a Leaper bounces off.
- **Every hit drains it.** It recharges from the base's power (it draws a lot); knocked down, it is off for a few seconds
  and comes back weak. Where you put it, and how many, matters: one dome covers part of a big base.
- **Walls stop the ground, shields the air.** Against the machines and the lizards, a good wall alone now holds; a wall
  and a shield together break the wave.
- A gun out there carries eight shells, then comes on with the rest; anything left after three minutes withdraws.
- The wave bar shows the shield's charge and any dropship inbound.

## What's new in 0.97: defensive waves

- **A raid comes as a wave.** At its hour the enemy walks in from the side the warning named: the Molt, the Foundry or
  the Talon (the ground fight's own models, in three sizes), up to thirty of them, in a few groups.
- **The wall is what they have to get through.** They make for the command post the cheapest way: round by an open gate
  if one is near, or straight at the wall, which they batter tile by tile. A fence goes down fast, concrete slowly,
  a fortified wall slowest; on a foundation it holds half as long again. A tile battered down is a breach.
- **Your troopers stand to.** Every trooper fit to fight runs to a post at the wall facing the attack: up on the walkway
  of a wall on a foundation (reaching farther, behind a parapet) or behind it (a tall wall is cover, but they see less
  over it; a fence they see through). With no wall they form a line before the command post.
- **Turrets fire**, farther from the top of a wall. **The enemy fights back**: the bugs bite whoever they reach, the
  machines and the lizards shoot. A trooper hit too often is wounded and carried off.
- **At night the base hits what it can see**: under the searchlights, the floodlights and the wall lamps.
- **What gets in wrecks buildings.** The wave ends when the last of them is down or gone, with the Office's report:
  broken, beaten off or overrun. The engineers patch the wall for supplies.
- A bar across the top shows who is coming, how many are left, the breaches and the wounded.

## What's new in 0.96: walls, finished

- **On a foundation a wall stands taller and stronger.** Any wall, a fence too, laid along a finished foundation, rises
  about a third higher and thicker and counts 1.4 times as strong when the base's defence is scored.
- **A walkway along its inside**: a steel deck a little under the top, so a trooper on it looks over, with a yellow rail and
  legs down to the foundation.
- **Lamps along every wall**, lit at night with a soft pool at its foot, and **banners** in the base's colours down the
  outer face of a wall on a foundation.
- **Searchlights** on every corner tower and every Floodlight Tower sweep the ground outside after dark.
- **Lookouts, Floodlight Towers and Defence Turrets mount on the wall itself**: put one on a tile of wall and it stands
  on the top, with no road or foundation needed under it. They watch and arm the wall as they do from the ground.

## What's new in 0.95: FOB Commander's light

- **Contact shadows in the base.** As in the ground fight since 0.93: the ground darkens round the foot of a building, under
  a tent's eaves, between a tower's legs, under a truck and round the boots of the people, where the sky's light cannot get
  in. Worked out from the picture's own depth at half size, in the same pass as the lamps' glow; off on the lowest graphics
  level and in the flat map view; `?ao=0` turns them off to compare. The ground fight and the base now share one copy of it
  (js/ssao.js), with its distances in metres in each.
- **The base's Blender pieces lit by what they are made of**: its ramps, wall kits and props, and its people, take their
  roughness and metal triangle by triangle from their materials (cloth dull, paint satin with bare metal where it is chipped,
  concrete and wood matt), as the ground fight's have since 0.93. The buildings made in code keep the roughness and metal
  each of their materials is given (concrete, paint, steel, glass, gold) until they are remade in Blender.
- No change to the frame rate worth the name (measured on an RTX 4070 SUPER).

## What's new in 0.94.1: a lusher jungle tree

- **The jungle's trees have their leaves.** The photoscanned jungle tree carries 700,000 triangles of real leaves; cut down
  to what a browser can draw, the cut took the leaves, and from the game's camera it stood bare as a dead tree. Now clumps
  of the scan's own leaves and twigs are photographed from above (in Blender, tools/blender/jungle.py) and hung as cards
  where the scan's leaves grow, a few crossed at each clump, round the scan's own trunk: a full, deep green crown, darker
  inside, from the same photographs, in about 3,000 triangles (the far form 380, and lighter to download than before).
- Night, the fog of war and the infrared sights take the new crowns as they took the old trees: cool through the sights,
  so the enemy shows hot through the gaps. No change to the frame rate.

## What's new in 0.94: water in the ground fight

- **Rivers and lakes are water.** They were the map picture's dark blue laid on the cut bed. Now a surface stands over the
  bed where the ground was before the river cut it (the map keeps that height for it), on the same fine grid as the land:
  see-through in the shallows, where the bed shows, and darker as it deepens; a broken pale edge where it laps the bank;
  ripples drifting over it, which catch the sun by day; the photographed sky's light in it. Murky green in the jungle,
  clear blue-green in the desert's oases.
- **Ice in the snow.** A frozen river or lake is ice, not a dark band: pale and greyed where it is thin by the bank, bluer
  where it is thick over deep water, cracked across, with a soft sheen.
- The fog of war, the night and the dark outside the area of operations lie on the water as they do on the land beside it
  (and the sun puts no glitter where the land is dark); through the infrared sights water is cold and dark; the height view
  shows the bed, without the water.
- Measured on an RTX 4070 SUPER: no change to the frame rate worth the name.

## Fixed in 0.93.1

- **Rocks drew black.** Every biome's second scanned rock (all but the moon's) was black but for its highlights: its model
  carries colours in its corners, which the game drops when it loads a scan, and the material still asked for them. It now
  shows its own scanned stone.

## What's new in 0.93: finish the light (the ground fight)

- **Contact shadows.** Where things meet, less of the sky's light gets in: the ground darkens under a trooper's boots, round
  the foot of a rock, a post or a building, under a vehicle, and in the folds of a plant, and a figure's own creases (an arm
  against the body, the pack on the back) are darker too. The sun's shadow map is far too coarse to show that, so it is
  worked out from the picture's own depth (screen-space ambient occlusion, in js/ground/render/ground3d.js): at half size,
  each point looks round itself within two metres, the speckle is blurred out without crossing from a thing onto what lies
  behind it, and it is laid on before the film curve. In the plain colour sight only (not the infrared ones), off on the low
  setting, and `?ao=0` turns it off to compare (`?ao=1.5` darker, `?aor=3` wider, for tuning).
- **Real materials on the units and props.** Troopers, the enemy, vehicles, craft and every prop in the ground fight were lit
  the old simple way (Lambert), so the photographed sky's light (0.92.3) never reached them. They are now physically based
  (MeshStandardMaterial), and each triangle is as rough and as metallic as what it is made of (js/surface.js `pbr`): cloth
  dull, painted metal satin with bare metal where the paint is worn through (on its edges and the worn patches), chitin and
  shell glossy, glass and lenses smooth, wood, stone and bark matt. The night still darkens them where the ground is dark,
  lamps and torches still light them, and the infrared sights still show them white-hot. (Every lit material in the fight is
  now dimmed by the night, the base's buildings in it among them.)
- Measured on an RTX 4070 SUPER at 1600 x 900: the contact shadows cost about a tenth of a millisecond of the graphics
  card's time a frame (1.0 to 1.4 ms in all), and the fight ran at 190 to 230 frames a second unthrottled.
- The tests run on Windows too: `bash test/all.sh ground` from Git Bash uses the installed Chrome (or `CHROME=<path>`).

## Fixed in 0.92.6

- **The fog of war broke into hard-edged blocks** at the edge of the view, worse as the camera zoomed. The land past the
  map picture was a second, coarse mesh laid a little under the first, and its long flat facets stood through the fine
  land in places, lit and fogged differently. The land is now one mesh: the fine grid under the map picture carries straight
  on past it, its lines further apart as they go. Past the picture the fog of war, the night and the dark outside the area
  of operations are worked out on the land itself (with the circles of sight that reach that far), and the two blend over
  the picture's last few hundredths, so its edge is never seen.
- **The scanned ground repeated** in a lattice you could see from any height, and its size changed as you zoomed (0.92.4
  laid each scan at two sizes and blended between them by zoom). Each scan is now laid as a field of hexagons, every one
  with the picture turned and shifted at random and the three nearest blended (after Mikkelsen's hex tiling), at one fixed
  size on the land, with a slow lighter-and-darker over tens of metres. Each hexagon's patch is evened out to the picture's
  mean, and the normal maps' own lean taken out (the snow's leaned 12 degrees one way, which showed as a honeycomb), so no
  cell shows. FOB Commander's scanned ground is laid the same way.

## Fixed in 0.92.5

- **The fog of war showed bright patches of land** far off, tilted: the land past the map picture's patch (0.92.4) was
  not under the fog. It now is, as dark as the rest of the unseen ground.
- **The web version kept old pictures and models** after an update (its offline store never changed). Each version now
  has its own store and the old ones are thrown away.

## Fixed in 0.92.4 (from playing on a Surface)

- **Tilted low and close in, the ground fight showed black past the land.** The land now carries on round the patch under
  the map's picture as a coarse ring of the same ground, fading into the haze, and past the map's own edge it carries the
  edge on instead of going black.
- **The interface was cut off at the screen's edges** when the installed game opened. Edge is now opened maximized, and the
  game goes full screen itself at the first tap, click or key, the browser's own way, which fits the screen exactly (Esc
  stays the game's menu; hold Esc to leave full screen).
- **The ground's texture keeps its size on the screen and no longer repeats.** Each scanned ground is laid small close in
  and large, turned, pulled back, so its grain stays about the same size as the camera zooms, and the ground under it is
  warped slowly so no two repeats line up; the fine grit shows only close in (pulled back it looked like carpet). Both the
  ground fight and the base.
- **The fog of war is dark again**, by day as by night (Ramzies: "move the fog of war back to dark fog").
- **F3 now shows the debug readout everywhere** (the menu, the war room, the base, the station; the ground fight has its
  own): version, where you are, frames a second, what was drawn, the graphics card, and the screen, window and page sizes,
  with COPY REPORT. Ctrl+Shift+D does the same.

## What's new in 0.92: FOB Commander's land in photoscans

- **The base's ground is photoscanned**, as the ground fight's is: its biome's main scanned material and a second one on
  dry ground and dirt (desert sand and stony ground, steppe earth, snow and rock, jungle litter and mud, burnt ground),
  each laid at two sizes turned across each other, with the scans' own relief lit by the sun. The painted ground, the
  roads, the water's edge and the cliffs stay as they were; the height view and the grid still draw over it.
- **The rocks and the spires round the base are scanned boulders and cliffs** (their light far forms: the base is seen
  from afar).
- **Ground cover in the ground fight (0.92.1).** Close in, the ground round the camera is set with scanned grass tufts,
  ferns, bushes and shrubs (cut down in Blender to a few hundred triangles each, with a lighter far form), the biome's own
  mix: lush in the jungle, a little scrub in the desert and on Mars, none on snow or the moon. They sit on firm or soft dry
  land only, each always in the same place, and go when the view pulls back or on the low setting.
- **Real materials on every model, in every mode (0.92.2).** The detail every lit model wears is now photoscanned where it
  matters: canvas and cloth are real hessian, painted metal is real worn and rusting paint, concrete is real weathered
  concrete, wood is real planking, rock is real lichened rock and bark real bark (Poly Haven CC0, made into the detail
  layers by tools/textures/detail.py), with their own relief, rust and dirt. Buildings, vehicles, walls, troopers and
  props in all four modes, at no extra cost per pixel.
- **Light from a real sky (0.92.3).** A photographed overcast sky (Poly Haven CC0) lights every surface softly from all round
  and is what shiny ones reflect, on the base (its buildings and ground) and on the ground fight's photoscans; the game's
  own sun still sets the direction and the shadows, and the sky's light follows the time of day. `?sky=0` turns it off.
- On the lowest quality setting (which the base drops to by itself on a slow computer) the scans give way to the drawn
  ground and the old rocks, for the frame rate (Ramzies: 30 to 144 frames a second).

## What's new in 0.91: the ground fight in photoscans, an installer, and touch

Ramzies: "we're shooting for GTA V, not PlayStation 2"; "use CC0 scans"; "make a quick download and installer, also make it
work with a touch screen ... I might want to play it on my Surface".

- **The ground fight's land is photoscanned.** Each biome has two real scanned ground materials (Poly Haven, CC0): grass
  and rock from the air with mud and leaves, forest litter and mud, desert sand with tyre tracks and stony dry ground,
  snow and rock, moon dust and a meteor-pitted field, red sand and laterite, asphalt and gravel. Each is laid at two sizes
  turned across each other so its repeat never shows, the second in patches and where the map is worn, with its real
  surface relief lit by the sun; the map's own tracks, scorches and hollows stay on it.
- **Scanned trees and rocks.** The broadleaf, jungle and desert trees and the dead tree are real scanned trees (a quiver
  tree in the desert), and the rocks and rock spires are scanned boulders and cliffs (moon rocks on the moon), cut down in
  Blender to what a browser draws well (tools/blender/scans.py, assets/scans). The pine is built in the game from cards:
  a scanned fir's bark and tiers of fir fronds (tools/textures/frond.py), about 300 triangles. The broadleaf is a fuller
  scanned tree (Poly Haven's island_tree_01), and leaves are lit the same from either side. `?scans=0` shows the old ones.
- **Still 30 to 144 frames a second** (Ramzies). Every scanned tree and rock has a far form of about a fifth of its
  triangles, drawn unless the view is close in; a tree's leaves are thinned card by card (no cut can merge them) and the
  rest grown to keep the crown full. On the low setting, or when the game drops to it by itself on a slow computer, the
  scans give way to the old models and the drawn ground.
- **INSTALL.bat and PLAY.bat** (above), and the game can be installed from the browser as an app when it is served from the
  web (manifest.webmanifest, sw.js).
- **Touch.** A pinch or double tap no longer zooms the page itself, and a long press no longer opens the browser's menu over
  the game. The war map, the base, the station and the ground fight already took taps, drags and pinches.
- Next: pines, ground cover and grass, light from a real sky, then the same for FOB Commander, the station and the war room
  (Ramzies' order).

## What's new in 0.90 (shipped with 0.91): texture on everything, and Blender pieces for the foundations and the barrier wall

Ramzies: "texture updates in general for all the games", and the grittier look, in Blender, now that it is open.

- **Surface detail from a picture.** Every lit model in every mode (the war room, the ground fight, the station, the base)
  now wears a small detail picture (assets/textures/detail.png, made by tools/textures/detail.py) laid on from three
  sides, a layer for what it is made of: concrete and stone are pitted, cracked and spalled; painted metal has orange
  peel, dents, scratches and chips to bare metal (a little shinier); cloth has a weave and creases and is rubbed pale
  where it folds; hide and chitin are in scales; wood is grained. The bumps catch the light, so a wall reads as concrete
  under a low sun and not as grey paint. Far off it fades to the plain colour, with no shimmer.
- **The land too.** The base's ground and the ground fight's land have grit, pebbles, clods and a few dry cracks close
  up (not on cliffs, under water or in the height views).
- More material names are understood (canvas and tents are cloth, rubber neither scratches nor chips, water and glass
  are left alone, asphalt and the barrier baskets are earth and stone).
- **Blender pieces for the foundations.** A foundation is now laid from Blender-made pieces: concrete deck tiles (plain,
  with a drain grate, with a tie-down ring, with anchor bolts), its sides stretched to its height and its corners, and
  the ramps where a road meets a raised one. Every building and foundation now comes from the models.
- **The barrier wall is a Blender model**: steel mesh baskets lined with sacking and filled with earth.
- `?surf=0` still shows everything without the detail, to compare.

## What's new in 0.89: four kinds of wall

Ramzies: "we should make sure that we have more than one type of wall", and bigger, stronger walls on foundations.

- The walls use the ground fight's own models wherever it has one (Ramzies: the models shared between the games):
- **Timber Barricade**: the ground fight's barricade, 1.5 supplies a tile. It closes the base like any wall, but is worth
  only 0.45 of a barrier wall against a raid.
- **Barrier Wall**: the filled barrier baskets there were before, 4 a tile.
- **Concrete Wall**: the ground fight's concrete barriers with their hazard-yellow tops, taller, worth half as much
  again, 8 a tile. Needs the Concrete Batch Plant.
- **Fortified Wall**: only along a finished foundation (any kind), every tile of it. The enemy capitals' curtain wall
  from the ground fight, in our concrete, worth 2.2 barrier walls, 14 a tile; on a raised foundation it stands a storey higher.
  Needs the Batch Plant. Turrets, lamps and banners on its walkway come next.
- What a wall is made of now counts in the defence score: a fence ring closes the base but scores low; concrete and
  fortified walls lift it.
- Every building still comes from the Blender-made models (test/buildings.py); a foundation, drawn to whatever size it
  is laid, is the one exception until it gets Blender pieces of its own.
- The DEFENCE tab fits all eleven cards (narrower cards when a tab is that full); Bulldoze is on ROADS and takes walls
  up too.

## What's new in 0.88: power runs through the foundations

Ramzies: "dirt roads don't carry power but more advanced roads do, and they should have a foundation"; and our own
names, not the reference game's.

- **Networks, not circles.** Power, water, sewage and fuel run through the finished foundations and the paved roads
  (and bridges) between them. A building is on a network when it stands on one of its tiles or one runs right beside it.
  A generator, solar array, well, purifier, lagoon, treatment plant or fuel farm serves every building on its network,
  and each network shares out only what its own sources make. Dirt roads and footpaths carry nothing.
- **Paved roads are laid on a concrete bed** of their own, a little wider than the road: the foundation the services run
  in.
- **Substations and Water Towers join networks** within their reach (a ring on the ground when selected or placed), so
  a foundation across open ground can be served without a road to it.
- The command post's own plant still covers the tents round it, so a new base has power and water before it has a
  network.
- Selecting a source washes its network in its colour, with a thin beam off everything on it that draws from it; the
  placing label says how many it would serve on its network. The EFFICIENCY lens shows every network: green with
  power, water and sewage, amber with some, grey with none.
- **Our own names.** The feed says OPERATIONS, GROWTH and PUBLICITY (not DEF, PRO and TRU), and the Offices' standings
  are Operations, Growth and Publicity standing. The rest of the reference game's names come out of every mode in a
  sweep of their own later.

## What's new in 0.87: foundations

Ramzies, on 0.86: not a hologram, a blueprint that gets built; a fine line between sci-fi and realism. And from the
clip: "you build a foundation and then you build the things on top of the foundation", with some verticality, roads that
connect things, foundation types instead of zoning, utilities carried by the foundations, and walls that matter.
Agreed: foundation kinds replace zones outright (no growth by itself), anything permanent needs one, they can be raised
in steps, and foundations come first.

- **Blueprints, not holograms.** What you place and what is going up are pale drafting lines over a faint wash, filled
  in from the ground up as the work goes on, with welding sparks. The glow is kept for lamps and windows at night.
- **FOUNDATIONS replace ZONES.** Pick a kind (Living, Logistics, Civic, Training, Operations, Industry, Utilities) and
  a height, and drag on the ground: the blueprint shows its sizes along its edges in metres, and a label its kind,
  size, cost and whether it can go there. It levels the ground under it and the engineers build it before anything
  goes up on it. Lay more beside it to grow the foundation. Nothing grows by itself any more: you place every
  building, and anything better than a tent goes on a foundation of its kind. Tents, the landing pad, field works,
  flags, trees, lookouts and turrets can go on bare ground; gardens and monuments on any foundation (not Industry).
- **Height.** GROUND (0.4 m), RAISED (3.2 m) or HIGH (6.4 m, with an FOB charter). What stands on a raised foundation
  stands on its top; where a road meets its edge the road ramps up onto it, and nobody walks off the edge anywhere
  else. Nothing goes on the bare ground right against one.
- **Roads join it up.** A foundation needs a road to its edge before anything with a door goes on it; on it, doors open
  onto the slab. People and vehicles cross a foundation as they would a paved road.
- Tap a foundation for its card: kind, size, height, the foundation it is part of, what stands on it. It can only be
  taken up once it is clear.
- Old bases: everything that needs a foundation gets one under it, of its kind; the zones go.
- Next: utilities carried by the foundations and the roads between them (no more circles), then walls on foundations
  with turrets, lamps and banners on them, then the defensive waves.

## What's new in 0.86: FOB Commander after dark

Ramzies sent a clip of a city builder (a night-time citadel, planned buildings as glowing blueprints that turn solid,
construction sparks, a dome over a turbine's reach): "Do you think we can make FOB Commander more like this?" The look,
yes; this is the first pass.

- **Blueprints.** The build ghost is a hologram: see-through, scan-lined and outlined, cyan where it can go and red where
  it can't. Beside the pointer, a label: the building's name, its cost and upkeep, how far its service reaches from
  there and how many buildings it would serve, and CAN BUILD HERE or why not.
- **Buildings rise out of their holograms.** Below a burning line that climbs with the work, the real building; above
  it, its blueprint in light. Sparks fly off the line while the crews are at it; stalled work dims it. Done, a last
  shower and the hologram is gone. Upgrades keep their scaffolding, with sparks along the top.
- **Reach you can see.** Select a generator, substation, well, tower, lagoon, fuel farm or the command post: a dome over
  how far it reaches and a beam of light off every building it serves. Placing one shows the dome too.
- **Glow.** Lit windows, lamps, holograms and sparks bloom, more at night. The lowest graphics level goes without.
- Next: the defensive waves (DIRECTION 16), then more of the clip's look (raised foundations and terraces, banners,
  wall turrets, the leaner bar).

## What's new in 0.85: FOB Commander shows instead of tells

Ramzies: "everything is a lot of text, and feels more like a spreadsheet than a game that can show and not just tell."

- **The Offices are lenses.** POPULATION, BUDGET, EFFICIENCY, HAPPINESS and OPERATIONS (the dock, or O) now open a slim
  panel on the right and turn the base itself into the picture: where people live, train and work (crewed, short or
  empty); green buildings earn and red ones cost; served or dark, with every utility's reach drawn on the ground and the
  supply routes; bunks blue or red by their surroundings, beauty bright where the bunks can see it and green rings where
  it counts; the defences and the training grounds. The build cards fold away while a lens is open.
- **The panel is big numbers, bars and pictures**: what the next milestone unlocks as pictures of the buildings, the
  charter's buildings with a tick, made against lost in one row a currency, the six review checks as icons, defence,
  housing and looks as three tiles. Every paragraph that was on a page is in a tip: hover it.
- **Marks over buildings**: an icon over anything that is dark, unmanned, out of a good, dry, without sewage, falling
  apart, noisy or switched off. Click one for its card.
- **Money rises off where it was made**: the daily allocation off the command post, troopers' pay off the pad, sales off
  each shop at 20:00, an operation's reward, the efficiency review; a building's cost where it goes down and the refund
  where it comes up; trades and loans off the button.
- **A short task board**: the next order in a line (the whole of it in the tip) with a progress bar; calls, requests,
  offers and files to grade without their paragraphs; what needs fixing as red chips with an icon, each opening the lens
  that shows it.

## What's new in 0.84: milestones instead of research, and beauty

Ramzies: science shouldn't really play a part; milestones and where things can and can't be placed should; and beauty
and active defences to build, with defensive waves to come. This is the first half (the waves are next, as agreed: see
item 16 in `docs/DIRECTION.md`):

- **No research.** The Science Lab, the research tree and the SCIENCE page are gone. Every upgrade it gave comes with a
  milestone instead: a head count on the base (the most it has had) or a charter. Recruit Drill at 10 on the base,
  Fortification Doctrine (turrets, floodlights) at 15, Reinforced Shelving at 20; Long-Range Radio, Scout Rovers and the
  Hab Block with the FOB charter; better solar, a third truck and cheap asphalt at 45; Heavy-Lift Dropships, the
  Broadcast Mast, BRAND-MART, the archives and State Industry with the Fort; Unified Command and armour with the Fort and
  80; the War Room with the Major Base (which now wants a Command Tower where it wanted a lab). Each is announced when it
  comes; a locked card says which milestone it waits for; POPULATION shows the ladder on its track and what unlocks next.
  An old save keeps whatever it researched.
- **BEAUTY**, a new build tab: Planted Tree, Flower Planters, Garden, Fountain (needs a Water Well) and Park (from the FOB
  charter). How good the base looks lifts morale where people can see it: in full within ten tiles of the bunks, half
  further off, and none of it goes in an Industry zone. Gardens, fountains and parks are on air, for the war's ratings.
  Their models were made in Blender with the base's kit (`tools/blender/README.md`). HAPPINESS shows the beauty score.
- **Where it can't go, and why**: while placing a building or drawing a road, the reason it can't go where the pointer
  is shows beside the pointer.

## What's new in 0.83: the Offices, round the base's goals

0.82 brought back every page the standalone game had, and it was a lot of reading. Ramzies: is it all useful, and does
it fit? The goals of a base are now the window, each measured with bars rather than tables: "bars that measure,
population milestones, budget & trade, efficiency, citizen happiness". Six pages instead of eight
(`js/modes/base-offices.js`), each with a thin measure under its button on the dock:

- **POPULATION**: the milestones, as one track: the charters at 30, 60 and 110 on the base. The next one's other terms
  as bars (Growth standing, the fee, the works, storage) and its buildings; who is here (trained, recruits, out, wounded,
  engineers); bunks and mess seats; the Growth Office's daily audit; and, in a campaign, what the charter gives the war.
- **BUDGET & TRADE**: what the base makes and what it loses, a watch, in supplies and in credits, every source and cost
  as a bar; the allocation by rank, the three standings that set it, and the commitment that buys each (− and +).
  TRADE & LOANS: the market, offers from the other bases, debt, borrowing.
- **EFFICIENCY**: how fast people and goods get in, round and out: the daily efficiency review's six checks, the walks
  from the bunks against the 80 m mark, paved road, goods waiting on the pad, trucks out, troopers ready for the
  transport, engineer crews, crewing, power, water, sewage, troops to a latrine.
- **HAPPINESS**: morale and where it is heading, and everything that moves it in three: defence (the wall, the perimeter
  review, raids), housing (bunks, comfort, hunger, noise, water) and looks (propaganda, condition, what is on air, the
  inspection).
- **OPERATIONS** (orders, training, special operations and SEND, squads out, the last results) and **SCIENCE** stay.
- Gone: the Bureau's ledger, the production table, medals and the fallen, full after-action reports (hover a result),
  supply lines and vehicles, the market's indices. The calls and requests were already on the task board; the roster
  review's files to grade are there now too, one at a time.

## What's new in 0.82: the Offices' windows

Part two of bringing back the standalone game's interface (part one was 0.81, below). Everything the base's
simulation keeps track of now has a page: one window over the base, opened from the dock along the bottom (one button an
Office, with how it is doing underneath), from the big numbers at the top, or with O (Esc closes it). Unlike the
standalone game's, it is laid out in columns, so every page fits a 1280 x 720 screen without scrolling
(`js/modes/base-offices.js`):

- **ECONOMY**: the budget (every source of supplies and credits and every cost, a watch, as two stacked bars and the
  accounts beside them); the planet market (the three Office indices with their last 14 days, every good's buy and sell
  price, BUY and SELL in lots of 10 to 250, offers from the other outfits' bases); commitments (what the base gives each
  Office a watch, NONE to ALL OUT, what it costs and the standing it buys); loans (the Founding Charter, REPAY, BORROW a
  development loan or emergency credit); production (what every kind of building earns or costs a watch, and the goods).
- **DESK**: the Offices' calls, the base's requests, and the roster review: read a trooper's file and give the grade.
- **DEFENCE**: deployment orders, training, the base's defences, standing patrols, after-action reports (READ),
  special operations with their odds (take the rover or the tank along, SEND), squads in the field, medals and the fallen.
- **EXPANSION**: the charter and every term of the next one, supply lines, the dropship's last bill, vehicles, food, the
  Growth Office's last audit and how far troops walk.
- **PUBLICITY**: the inspection: morale piece by piece, propaganda, condition and the likely score.
- **SCIENCE**: the research tree in three tiers, and the labs. **INTELLIGENCE**: what to do next, what is going wrong,
  what is owed and what is coming, and the threat of a raid. **STANDING**: the outfits ranked, each one's share of the
  allocation, and the Bureau's ledger.
- SUPPLIES and CREDITS open the budget, OWED the loans, the day STANDING; TROOPS and the goods open EXPANSION, MORALE
  PUBLICITY and READY DEFENCE. The base report that STANDING, CHARTER and DEFENCE used to open is spread over these pages.
- Next: the minimap and the map views, the comms log, and the road bar's land, clearing and bridge tools.

## What's new in 0.81: FOB Commander gets the standalone game's interface back

Ramzies: the Galactic Command FOB Commander "UI just isn't as good as the Helldivers themed one". Its simulation and 3D
came over from FOB Super Commander whole; its interface (about 2,000 lines) had been replaced by a thin wrapper, so a
player could build and answer the desk but could not see what the base earned, what it was short of or what the Offices
wanted. The first part of that interface is back, in this game's look and words (`js/modes/base-hud.js`):

- **The top bar**: SUPPLIES, CREDITS and OWED in big numbers with their change a watch; troops (home, in all, bunks),
  morale and where it is heading, power, rations, fuel, ammo and READY; BUY SUPPLIES; the day, with the allocation bar,
  the inspection mark and your rank. Hover any of them for where it comes from.
- **The task board** (ORDERS & DESK, top left): the next three of 21 orders that teach the base, then everything
  waiting: the Offices' calls (set aside what they ask for, or decline), requests, offers from the other bases, and what
  needs fixing (short of power, water, bunks or a good; a raid coming). The calls and offers were never shown before.
- **The build bar**: tabs by purpose with icons and their zone's colour; a card for everything, with a picture, what it
  is for, its cost, upkeep and power; BUILD AS a standard; the zones with the base's demand, the franchise and GROW AS;
  the engineer crews at work; SNAP for road ends (G). Click a tab again to fold the bar away.
- **The building card** (right): how it is doing in a line, its upkeep and what it earns a watch, standard, services,
  condition, crew, power, stocks and needs as bars, who is on duty; REPAIR, CREW FIRST, SWITCH OFF, UPGRADE to the next
  standard, DEMOLISH with the refund. The command post's card keeps the dropship's orders; the silo's, its warheads.
- **The status bar**: the clock (slower, pause, faster; [ and ]), the day, the time and what the base is doing at that
  hour, the next charter's term, and STANDING, CHARTER and DEFENCE.
- Outside the tutorial, the task board's orders replace the five-card guide. Next: the Offices' windows (the economy
  with the market and loans, the ledger, research, intelligence), then the minimap and the map views.

## What's new in 0.80.1: the F3 readout tells where a frame's time goes

Ramzies' screenshots of 24 November held the first readout from a real graphics card (an RTX 4070 SUPER): 60 frames a
second throughout, the game's own working-out 0.2 to 0.3 ms a frame, the drawing 5.4 to 6.3 ms, of which the 3D part 4.3 to
4.7 ms, nearly the same with 32 enemies as with 86. The readout could not say more than that, so it now does:

- **The 3D part in its parts**: build (the land, the blocks, the models), send (the pictures handed to the graphics card,
  the sheet every frame), draw (the scene, its shadow and the sight), copy (the finished picture onto the screen's canvas).
- **The card's own time** where the browser offers a timer (`EXT_disjoint_timer_query_webgl2`); "card time n/a" where not.
  Everything else in the readout is the processor's time.
- **The real draw calls and triangles** over the whole frame. three.js counts each render on its own, so the readout only
  ever saw the last one, the copy to the screen: "calls 1".
- **The frame-rate cap beside the fps**: under the cap, the screen's refresh rate is what holds it.

## What's new in 0.80: the ground fight's look, from a play of it

- **Shadows**: the ground's picture no longer has terraces painted on it in 3D (they drew stripes of shade across every
  slope) and its painted slope light is softer, since the land is lit in 3D. The land takes the shadows of what stands on it
  but throws none of its own (its facets striped the slopes).
- **Craters** are dug into the land itself, on the slope where they are, with a lip of thrown-up earth; everything stands in
  them. A blast in an old crater deepens it instead of putting a new one on top. (They were ring models, level, half buried.)
- **The supply canister**: the supply pod has our own name. LOAD CANISTER answers a supply request.
- **Strategic intel** in place of the VIP: pull the data core out of a courier's wreck, carry it to the **uplink tower**
  (`site_uplink`, a new model) and hold it while the intel goes up. The objective's id is still `vip`.
- **The dropship** is made over so every part is fixed to another: the wing runs into the lift fans, the boom and fins, the
  skids on struts, the ramp hanging from the sill, the chin gun in its ball.
- **Infantry parachute in**: an Infantry drop holds about 50 m up and its troopers jump and come down under canopies (a
  new `hang` pose); they are on the ground and in the fight when they land.
- **The war beast** lumbers in on what it fights between beams (to 16 m) and gores whoever gets close; its beam, its aim
  line and its crystal are drawn in 3D; its model's frill sits off its shoulders so its legs no longer pass through it.
- **Down from the ship, in 3D**: the ship gun's rounds, the lance and the precision strike, the targeting laser, the ship's
  beam, the airburst, the smoke columns, the nuke's flight, flares and the extraction beacon come out of the sky. They were
  drawn on the ground's own picture and lay flat along it.

## What's new in 0.79: fixes from a play test

- **FOB Commander, the zone card.** Click open ground in a zone: how many tiles are painted, what is going up, or why nothing
  is (no room for the building it wants, waiting for supplies, or what that building still needs), and what the base is
  short of. js/base/zones.js `growNote` now gives the reason the player can act on first.
- **FOB Commander, the desk.** Answering the only request on the desk clears its card (the empty desk's signature matched
  the reset one). The welcome back line gives the day the top bar shows.
- **A post played on its own keeps its world's name** when a new war gives the command a new capital (`ofgc.solo.meta`
  keeps `home`).
- **War.** A defence on the ground is briefed as a defence (`sit.1def`, `sit.1atk`; the war sends `side` and `place`). A
  fight's material stops at the stores' cap like other income (`_addLoot`). A hint that rings a system brings it into
  view. "Expected next round" instead of "1 round(s)".
- **Orbital Commander.** The NEXT line keeps clear of the comms panel; the commander channel's list is sticky.
- "a challenge coin", not "an".

## What's new in 0.78: FOB Commander, from players' feedback

- **Walls and field works**: barbed wire drawn along a wall now runs along its top. Sandbags and trenches go in front of a
  wall, not inside it, and a wall can't be drawn through them; ones laid inside a wall before are no longer drawn.
- **The numbers at the top right** stay after going to the main menu and back. They were drawn only when they changed, so
  a base reopened just as it was left showed none (js/main.js `frameUi.reset`).
- **A black screen after switching tabs**: when the graphics driver drops the 3D view (most often while the tab is in the
  background), the base says so and asks for it back; if the browser doesn't give it back in three seconds, the view is
  built again on a fresh canvas, where it was looking. Coming back to the tab, the view is sized and checked again.
- **Crews**: the Water Purification Unit, the Treatment Plant, the Concrete Batch Plant and the Missile Silo were never
  crewed (missing from the crew order), so they made no water, treated no sewage and built no warheads. They are now,
  and anything crewed that the order leaves out is crewed last. A building short of hands takes them from the least
  needed when nobody is free.
- **Your say in who works where**, a first step: on a building's card, **CREW FIRST** staffs it before the rest, and
  **SWITCH OFF** stops it so its crew and power go elsewhere. The card says when every trooper is busy.
- **Condition, explained**: every building's card shows its condition and what it costs (below 70% it works at 85%,
  below 40% at half and it lowers morale), with how it wears and mends on hover, and **REPAIR** puts it back to 100% for
  supplies. The base report has a CONDITION section.

## What's new in 0.77: our own names, everywhere

- **The enemies' own names** on the ground: the Molt, the Foundry and the Talon (they were BUGS, BOTS and LIZARDS there).
  Molt breaches dig out of burrows, Foundry dropships bring fresh troops; the jammers are a howler nest, a call-in jammer
  and a cognitive disruptor, and the Molt's side objective is an acid nest.
- **The ship** is called the ship everywhere. Call-ins renamed: Scout Rover, Sprint Boosters, Scatter
  Mines, Fire Mines, Tank Traps; the support weapons and orbitals have new ids in the code (`lmg`, `oneshot`, `guided`,
  `atl`, `coil`, `drone`, `orb_main`, `orb_seeker`, `orb_beam`, `striker_heavy`, `shield_proj`). js/ground/data/kit.js
  `fixKit` maps the old ids, so a save keeps what it owned.
- **The old story campaign is gone** from the ground game (its chapters, cast, screen and cinematic). The Galactic
  Campaign is the one campaign; a run of the old one carries on as an ordinary operation (session.js `dropStory`).
- **In the code**: the Vanguards are `vg` (they were `hd`), the station's Head Office channel is `office`, FOB Commander's
  patrols are Burrow closures and Foundry outpost raids, and its Vehicle Bay keeps a rover. Old saves are mapped.

## What's new in 0.75: your crest opens your livery, and OPTIONS in four parts

- **Your crest opens your livery**, from anywhere: at the right of the main menu's bar, in the war room's bar, in a post's
  bar and on the menu inside a game. The main menu has no LIVERY tab now. Before a livery is made the crest is an empty
  shield to fill in. A post's bar has a MENU button beside the pause for the menu itself.
- **OPTIONS** is GAMEPLAY, DISPLAY, AUDIO and CONTROLS, each a page of its own. DISPLAY: full screen, graphics, frame rate,
  screen shake, flashing, colour-safe colours, the ground's lighting. AUDIO: master, effects, ambience, voices, interface
  (music when the score is ready), and quiet in the background. CONTROLS: every game's keys. The ground game takes these
  from the main menu, and a change on its own SETTINGS comes back (window.gcOptions).
- **PLAY** shows a 16:9 picture from inside each game (assets/menu/play-*.jpg).
- **People hold what they hold**: the far models keep their hands and feet, so a rifle or a slate no longer floats, and
  shoes and boots are shaped (toe, heel and sole) in place of blocks.

## What's new in 0.69: the STORE, and a roster of Vanguards

- **Command credits**, earned in every game and spent in the STORE: 100 a fight won on the ground (30 for one lost), 15 an
  objective, 1 for every twenty kills, 15 a day at the base (50 for one ranked first), 25 a week on the station, 4 a
  building or a station part, and 500 to start with. They are worked out from the career, so everything played before
  counts (js/core/roster.js).
- **The roster**: the four Vanguards who lead your groups on the ground (A to D), each given a name, a **role** and a
  **personality** on the STORE's ROSTER tab. A replacement takes over the same ones. The names are the ground fight's own:
  change one in either place.
- **Six roles**, bought once and given to any of the four: the Rifleman (the standard kit), the Marksman (a long rifle:
  slower, harder hitting, farther, and sees further), the Machine gunner (a belt-fed gun and heavier plate, a step slower),
  the Combat medic (patches up whoever is worst hurt close by, Vanguard or Infantry, and carries two more stims), the Sapper
  (more and heavier grenades, and buildings come down faster) and the Scout (faster and far-sighted, but less tough).
- **Seven personalities**, the act each puts on for the cameras: none, the Showboat (stays in longer, hits a little
  harder, draws viewers), the Stoic (shrugs off damage, dull to watch), the Heartthrob (millions tune in; the policy pays
  more on a death, but the next face costs more to sign), the Prepper (a stim and a grenade more), the Comedian (Infantry
  close by fight harder) and the True Believer (takes the enemy's buildings personally). The viewers follow the acts, and
  the ratings the war is given follow the viewers.
- **Upgrades**, a level at a time, each carrying into one game: a war chest for a new campaign, reserve contracts (a
  Vanguard life more in every fight), a better insurance policy, a network deal (more viewers from the first minute),
  seed money for a new base and a docking grant for a new station.
- On the ground, each Vanguard's row shows their role (MRK, MG, MED, SAP, SCT), and a medic's healing shows as it lands.

## What's new in 0.67: the enemy builds its own way, and what you destroy falls down

- **Each enemy its own buildings** (made in Blender, tools/blender/enemy.py), from the look of its own creatures:
  - **The Molt** grow theirs: a banded chitin nest with a toothed maw between two tusks and chimneys breathing spores; a
    spitter on three claws; a scent relay on a feelered stalk; a larder of silk cocoons under bone ribs; a glowing brood
    heart in a cradle of bones; a chorus of resonating horns.
  - **The Foundry** cast and bolt theirs: a riveted works under a lit sawtooth roof, with stacks and a furnace door; an iron
    turret with a muzzle brake; a lattice transmitter; a stockpile under a lean-to; a bank of brass-wound capacitors; a
    loudspeaker trestle; and a new great gun in an iron pit.
  - **The Talon** raise theirs: a hide pavilion on great curved ribs with a living crystal crown; a crystal lance cradled in
    bone; a drum tower; a hoard of baskets and crystals; a geode in a ring of standing stones; a war-horn tower; and the
    shield node, a pale crystal held up by bone tines.
- **Each enemy has its own turret** now, where all three shared one grey gun. The places worth taking out (relay, cache,
  battery, broadcast) are each enemy's own too.
- **FOB Commander's buildings out of an old war, brought up to date:** the barracks (a modular block with an upper
  module and a lit entrance, where it was a timber hut under a gable), the armoury (an armoured vault with a blast door),
  the mess hall (a glazed canteen under a canopy, where it was a Quonset hut), the shelter (a concrete berm capped in
  armour, where it was a mound of sand), the PA mast (line-array cabinets, where it was an air-raid siren), the patrol
  post and the HQ. Concrete barriers instead of sandbags everywhere, the early tent and prefab forms too. All 266 rebuilt
  in Blender from their plans (tools/blender/base.py now packs assets/models/buildings.json itself).
- **What you destroy falls down.** A nest, turret, gun or site that is destroyed collapses over a second and a half and
  stays as a scorched ruin: towers topple, shells and halls sag, lights go out, rubble lies about. Every ruin is made with
  the model, so nothing hangs in the air (test/floating.py checks the standing frame; each ruin's pieces rest on what is
  under them).

## What's new in 0.66: the livery, one look over every game

- **A LIVERY tab on the main menu**, and one livery worn by every game: the war room, the ground fight, the station and
  FOB Commander all take your command's name, motto, emblem, colours and troopers' dress from it as they open
  (js/core/livery.js; the editor is js/core/livery-ui.js).
- **Five ready-made styles** in place of the random crests: Helix Dynamics, Crimson Meridian, Aurora Media Group, Sable &
  Lantern and Nova Prime Expeditionary, each with its own emblem, colours, hull finish and uniform. Or design your own;
  trying a style keeps your own design aside to come back to.
- **An emblem editor in layers**, as in a shooter's: up to 16 layers from 54 shapes (frames, marks, the old crest
  symbols, stripes and fields, letters), each with its colour, size, turn, place, opacity, mirror, outline only and
  "keep inside the layers below" (a stripe across a shield and not past its edge). Drag a layer on the big emblem, wheel
  to size it, Shift and wheel to turn it, the arrow keys to nudge it; Ctrl+Z undoes.
- **Colours**: hulls and roofs, trim, accent and lights; the hull's finish (panelled, armour, smooth, weathered, hazard);
  the troopers' uniform, helmet and armband; and a button that paints the emblem in the livery's colours. The station
  now wears the accent, the finish and the lights too.
- **Founding a command** starts from the five styles (or the livery you wear) with a name, capital and motto; a command
  founded before keeps its crest, which becomes its livery. With a livery made, FOB Commander and Orbital Commander start
  without founding first.
- The ground fight's oil pump is FOB Commander's **Biofuel Extractor**, in your colours.
- **Nothing floats at the base or the station.** test/floating_built.py checks FOB Commander's buildings whole, as the game
  builds them (the structure file and the parts made in code together), and what it found is held up now: the fuel
  tanks' domes, the batching plant's and the factory's conveyors, the diner signs and awnings, the benches and tables,
  the parade stand's canopy, the masts' tops and antennas, the lab's and HQ's dishes, the statue's torch, the vehicle
  bay's extinguisher (HOLD in js/base/models.js). On the station the pylon's beacon ring has struts and the dry dock's
  trim is pinned to its frames. test/bldsheet.html and test/partsheet.html show buildings and station parts whole.

## What's new in 0.65: FOB Commander's buildings on the ground, field works at the base

- **The ground fight stands FOB Commander's buildings** wherever it has the same thing, whole and in your command's
  colours: the work site's warehouse and hangar (a Fuel Depot or Supply Depot and a Vehicle Bay, a Science Lab for a lab
  site), the radio mast (the Comms Tower), and every lot of the capital's outskirts (hab blocks, the BRAND-MART, the
  casino, the war room, factories and more, each fitted to its lot and kept low so the streets stay in view).
- **Field works in FOB Commander**: Sandbags and Trench join Barbed Wire on the ROADS tab, each the ground fight's own
  model. Sandbags 3 supplies a tile, the most raid strength; trench 2, the least; wire 2. Together they add up to 20
  (C.WORKS, C.WORKS_MAX). Fixed: in 0.64 the wire was drawn as a road and its model stood in the air on high ground.
- **Nothing floats.** In FOB Commander the field works lie on the ground like everything else (the height shader seats
  every corner). In the ground fight every model stands at the low point of its footprint. And the loose pieces the
  check found are fixed: the Talon jammer's hides and shards, the broadcast tower's screen and horns, the Foundry
  jammer's lights, the Molt jammer's sacs, the wreck's door, the Talon camp's crystal and rack, the sandbags, the work
  site's sign. test/floating.py now finds none in the ground fight's models.
- docs/DIRECTION.md keeps **the list** of what is left to do.

## What's new in 0.64: one kit for both games, wire and warheads at the base

- **The fleet's field kit** (tools/blender/fleet.py): your side's military pieces remade in one look (dark armour plate,
  hazard stripes, cyan light strips) with nothing left from an old war: no towed guns on wheels, no timber towers, no
  tripod machine guns in sandbags. The Artillery Cannon is a mass driver on an armoured plinth; the Heavy Turret Nest is a
  twin autocannon behind a ring of blast barriers; the SAM Site a six-cell box launcher with a flat radar; the Lookout and
  the Propaganda Tower steel masts (the Propaganda Tower with a lit screen and loudspeakers); the landing pad and the
  barbed wire new too.
- **Shared, not doubled.** The ground fight's abandoned field gun is the Artillery Cannon's own model (side_howitzer is
  gone). FOB Commander draws its Defence Turret, Lookout Tower and Landing Pad with the ground fight's models (SHARED in
  js/base/models.js), so each thing looks the same in both games. And the other way: the ground fight can stand FOB
  Commander's own buildings, whole and in your command's colours ('bld:<type>' in js/ground/render/props3d.js, drawn by the
  base's maker). The evacuation's shelter is now the base's Emergency Operations Bunker, and its hangar the Vehicle Bay.
- **Barbed Wire in FOB Commander**: a line tool (ROADS), laid with the ground fight's wire model. Two supplies a tile;
  every tile adds to the base's strength against a raid (up to 14). Nobody walks through it; a road through it leaves a
  gap. It does not close the base: that is still the wall's job.
- **The Missile Silo in FOB Commander**: the ground fight's launch site, as a building (Fortification Doctrine and an
  Engineer Yard). Crewed, powered and fuelled, it assembles a mini-nuke over three days and holds two. A warhead is fired
  at the next raid before it reaches the wire (and doubles its salvage), or ship one to the front from the silo's bar for
  450 credits and Defence standing.
- **test/floating.py** finds pieces of a model that touch nothing; **test/sheet.html** shows models side by side through
  the game's loader.

## What's new in 0.62: a career, a collection, and stars who cost money

- **A career** (js/core/career.js): one record on this browser, kept apart from the saves, that every game writes to. The
  ground fight writes at its debrief (fights, kills, objectives, Vanguards and Infantry lost, insurance, contracts, skill
  bonuses, credits, time); the base as buildings go up and days close; the station as parts are built, weeks pass and tiers
  are granted. Tutorials count for what was met, not for the totals; the bot's test runs do not count.
- **COLLECTION** shows everything the career has met, by kind: 18 enemies (each faction's light, medium, heavy, special,
  variant and super heavy), 7 worlds, 8 objectives, every base building and every station part (read from their games' own
  tables, js/core/collection.js). An entry opens with its model turning beside it as line art (js/core/lineart.js, loaded
  when first needed), what it is, how it fights or what it does, when it was first met and how many.
- **CAREER** shows the totals in boxes, the saves of every game, and how much of the collection is filled.
- **Vanguards are stars.** The squad's lives now depend on the difficulty: 30 at level 1, two fewer a level to 12 at level
  10, then one fewer a level to no fewer than 6 (C.stars, difficulty.js livesAt); a station's or the ratings' reinforcements
  add to that. Each Vanguard lost is an insurance claim (+120 credits) and a new star's contract to sign (180 credits, as far
  as the wallet goes), both on the debrief.
- **A demolition charge has a set order** for each kind of objective, the same every time (C.democharge.orders), so it can
  be learnt. Tapped with no mistakes it pays a skill bonus (60 credits), and more if it is quick (160 inside 3.5 seconds).
- **The base's efficiency review** at each day's close (from day 2): enough clean latrines (no more than ten users each), a
  mess seat and a bunk for everyone, every crewed building fully crewed, and enough power. 12 supplies for each in order,
  30 more for all five; the report says what was marked down (C.TIDY, Sim.review).
- The **how it fits** card, the credits and the ground tutorial's first card say who the Vanguards are: elite soldiers and
  stars of the broadcast, insured like film stars.

## What's new in 0.61: pictures, and the same menu inside the games

- **PLAY** shows a picture card for each game: its own models drawn as glowing line art (tools/lineart.html draws them;
  test/lineart.py writes assets/menu/art-*.png). A game with nothing saved starts at once; one with a save asks which save.
- **HOME**'s tiles and panels have pictures behind them and solid backing, so they read over the moving war room. The
  campaign panel shows the map table, rendered in Blender (assets/menu/table.jpg).
- **The menu inside a game** is the main menu's own: the bar with its tabs (GAME, OPTIONS, CONTROLS) over a panel. The
  ground game's pause box wears the same bar (GAME, SETTINGS, HELP).

## What's new in 0.60: one menu for the whole game

- **One main menu**, with a bar of tabs along the top: HOME, PLAY, COLLECTION, CAREER, STORE and OPTIONS (Q and E step
  along them). js/main.js draws each tab's page (TABS, PAGES).
- **HOME**: the campaign, NEWS (this update), JUMP IN (the last game and save played) and LEARN MORE (the credits). The daily
  challenges are a placeholder.
- **PLAY**: the campaign and the three mini-games, each with **three saves** and its tutorial. One save of the three is in
  hand and lives where the game has always kept it; choosing another sets it aside whole (`ofgc.slot.<game>.<n>`) and brings
  the chosen one out, so nothing else in the game knows about slots.
- **Orbital Fury has no menu of its own** when opened from here: it starts on the operation saved or on a new one's setup,
  and leaving comes back to this menu.
- **OPTIONS**: the common settings, then each game's controls. **COLLECTION** and **STORE** are placeholders; **CAREER**
  shows what the saves hold.
- **The game's icon** (assets/icon.svg): an officer's bust on a pennant. It stands for the game in the menu bar and the
  browser tab; the player's crest is for their command.
- docs/DIRECTION.md records where the game is going: the Vanguards as famous elites, insurance, skill bonuses, and the rest.

## What's new in 0.56: one campaign, and endless play

- **The main menu** puts the Galactic Campaign first. Below it are the three posts as **endless play**: Orbital Fury (the
  ground), FOB Commander (the base) and Orbital Commander (the station), each one row. Behind the whole menu is the
  war room, drawn live by the game with its own people in the player's colours (js/core/warroom.js, 0.72): the galaxy turning
  on the holo-table in the enemies' colours, officers, a Vanguard and crew round it, consoles with live screens, a fleet ship
  crossing the window. It draws only while the menu shows. (It was a film rendered in Blender, 0.56 to 0.71.)
- **One campaign.** The ground game's own story campaign is gone (0.77); its Quick Play is now Endless Play.
- **Tutorials with no story.** Each post has a TUTORIAL on the menu: a practice post that is not saved, with a short run of
  cards that are done by doing them, and it ends back at the menu. The base and the station use js/modes/guide.js (the same
  cards show once, by themselves, the first time a post is played). The ground game's is its training ground: the practice
  base and its fifteen lessons (js/ground/tutorial.js, TRAIN; the texts are trn.* in the language table), with no film, no
  radio cast and no evacuation.
- **The menu is for a desktop** and fits one without scrolling (from 1280x720 and 1366x650 up).
- Comments in the code use the game's own names for the weapons and the enemy.

## What's new in 0.54.2: Publicity and colonists

Two words change across the whole game. What was Truth is Publicity (the Publicity Studio, +1 Publicity a day, the PUBLICITY
tab), and the people of the fleet are colonists, not citizens (the Colonists' Casino, the Orientation Hall). Saves are unaffected.

## What's new in 0.54.1: the station's raiders are the war's enemies

Raids on a station now come from the enemy of that system's front (the Molt in the east, the Foundry in the west, the Talon in
the south), named in the warning and flying that enemy's colour. An enemy the war has destroyed raids no more.

## What's new in 0.54: the base after its first playtest

- **Roads keep to the tiles.** A road starts on a tile and runs straight or diagonal in whole tiles; it meets another road
  where it runs into it. Hold Shift to draw free. Two roads drawn across each other make a junction (bases already saved are
  repaired when they load), so their surfaces no longer lie on top of each other.
- **Dragging the ground** up and down is no longer inverted: the ground stays under the pointer.
- **Requests on the desk** fold down to their title after 20 seconds, say how long is left to answer, and open when tapped.
- **The sewage lagoon is used.** Whoever scrubs a latrine carries the waste to the nearest lagoon or treatment plant.
- **A building's card** shows its crew, whether it has power, water and sewage, contamination, and what it holds. A utility
  says how many buildings it serves. Every tool says what it is, when the mouse rests on it and when it is picked.
- **A guide on a first base**: five steps (a road, a zone, utilities, a building's card, the controls), done by doing them.
- **Wording.** The last names borrowed from elsewhere are replaced with the game's own.

## What's new in 0.53: building the station

- **Build mode.** Choose a part and every free port is marked at once: a green ring where the part fits, a small red dot where
  it does not. Point at a ring (or tap it) and the part is drawn there before anything is built. A card above the tool bar says
  whether it fits and, if not, why; TURN (or R) tries the next way round that fits, BUILD (or a click, or a second tap) builds.
- **The pointer lands where it points.** Ports used to be picked about a header's height below where they were drawn (75 px on
  a desk, 170 px on a phone). They are now picked where they are, from further away, and near-side ports before far-side ones.
- **What goes where** (`joins` in `js/orbit/config.js`). Rings, drums and discs only go round the spine. A dome needs a port
  that faces up; a spire, up or down. Bays and docks only go on side ports. Only fittings hang on Cargo Racks and Fuel Tanks.
  The mounts on top of guns, bays and shops take fittings, a dome or a spire, not whole modules.
- **Nothing is built through anything else.** The check now counts thin pieces (wings, dishes, masts), treats the inside of a
  bay as solid, and allows much less overlap at the join. A part that rests on a roof sits on it by its own lowest point, so a
  tube no longer floats and a bubble no longer sinks in. Stations already built are left as they are.

## Play

Open `index.html` through any web server (`npm start`, then http://localhost:8080). There is nothing to build.
On GitHub Pages, serve the repository root from `main`. It is made for a desktop or a laptop, with a mouse and keyboard
or a touch screen; phones are not supported.

## How it is put together

One application, one faction and one interface: five games that hand each other what they need.

- `js/main.js` is the spine: the title, founding a command, the menu, the saves, and the passage between games.
  `window.gc.openGame(kind, o)` opens any game directly (the tests use it).
- `js/core/` is what every game shares: `game.js` (the version, the sides' colours, names), `sides.js` (each side's
  colour and shape), `worlds.js` (the six world types), `livery.js` and `logo.js` (your colours and crest), `voice.js`
  (the babbled radio voice), `roster.js` and `store-ui.js` (the STORE), `career.js` (the career and the memorial wall),
  `fleetbg.js` and `front.js` (the fleet behind the menu and its news ticker).
- `js/warmap/` is the Galactic Campaign: `sim.js` the rules, `ai.js` the enemy, `vanguards.js` the teams, `view.js`,
  `panels.js` and `vgscreen.js` what you see. `js/modes/warmap.js` runs it and opens the other games for its battles.
- `js/space/` is the fleet battle: `sim.js` and `combat.js` the rules, `config.js` every ship and weapon, `enemies.js`
  the Molt's and the Talon's own ways, `station.js` stations in the fight, `resolve.js` a battle settled without playing
  it, `view.js` and `sound.js`. `js/modes/space.js` is its screen.
- `js/fleet3d.js` reads a ship by its class name for any game: one model for one thing (docs/ASSETS.md).
- `js/modes/ground.js` hosts Orbital Fury (`ground.html`, `js/ground/`, `css/fury.css`); `js/modes/orbit.js` runs the
  station (`js/orbit/`); `js/modes/base.js` runs FOB Commander (`js/base/`).
- The models are made in Blender by the scripts in `tools/blender/` and kept in `assets/models/`.
- Each game is loaded the first time it is entered, so the menu opens quickly. `css/gc.css` is the one stylesheet.

The design is in `docs/`: DIRECTION.md (the working order), CAMPAIGN.md (the campaign), SPACE.md (the fleet battle),
ASSETS.md (every model, and each side's design language) and `docs/vision/` (a guide for each game).

## What the war runs on

- **Credits, and only credits.** Worlds pay them; ships, troops, buildings, research and Vanguard gear cost them.
- **Fleets** move along the lanes; ships are built at the station over a world, and its level decides which classes.
- **Clearance**, 1 to 5, raised by research at a lab: each level opens ship classes, buildings and gear.
- **Vanguard teams**: five to a team, one team for every 10 points of ships in service; their gear from the armoury.
- **The enemies**: the Foundry build and push, the Molt spread, the Talon raid; they fight each other too.

## Saving

Everything is kept in the browser. The campaign is `ofgc.warmap`, and each base and station in it keeps its own state
under `ofgc.warmap.site.*`. The games played alone keep their own saves, apart from the campaign's. The desktop
"latest" build keeps its saves apart from the installed game's.

## Checks

With the game served on :8080: `bash test/all.sh` runs every check, one line each, or one group at a time:
`bash test/all.sh menu|warmap|ground|base|station|space|whole`.

- **menu**: the menu and its tabs, HOME and the FRONT ticker, the fleet behind the menu, the saves, the STORE.
- **warmap**: the campaign's rules headless (whole wars played by a bot), then from the menu: the map, posts, map sizes,
  the Vanguards' screen and armoury, a landing fought through the ground fight and back, teams on the map, the enemies.
- **ground**: whole missions won and lost, the field, each enemy, allies, the air, the views, the six worlds, Vanguards
  downed and got up, a team sent from the map, a landing with troops only.
- **base** and **station**: FOB Commander's waves, buildings, walls, offices and controls; the station's sites, people,
  joins and its screen.
- **space** and **whole**: the fleet battle from the menu; its rules headless (battles to the end against each enemy,
  every mechanic, saves, the resolve against play); every game opened in turn; the station's turning rims.

## Not in this version

- The station's parts in their new look inside High Orbit (they are built; the game does not dress them yet), and
  people floating in its still parts.
- The rest of FOB Commander's buildings in their new look.
- Lit parts that hold their light at night, in every game.
- FOB Commander's own rework: enemy-held sites, the lab as a building, publicity out of the base played alone.
- Music, a tutorial for the new campaign, controller support, French and Spanish.

## Credits

Design and direction: Ramzies. Built with Claude (Anthropic) as a coding assistant. 3D is drawn with three.js (MIT,
`js/vendor/THREE-LICENSE`). Thanks to the SESF community for testing, ideas and feedback. An original setting, not affiliated with or endorsed by any game studio or publisher.

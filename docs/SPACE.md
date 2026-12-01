# The space battle

Step 1 of the new campaign (docs/CAMPAIGN.md): the fourth game. A design to agree before it is built (29 November 2026).

**The look and feel** are docs/vision/space-battle.md's (agreed with Ramzies, 30 November 2026): "think the Expanse
series", no gravity magic; a light touch of thrust in how ships move (flip and burn to brake, drift after a hard turn,
thruster puffs); the light set by where in the orbit the fleets meet; sound through the hull and the captains'
callouts (the ground fight's babbled radio voice with the line on screen, no spoken words: Ramzies, 30 November 2026);
the arrival on a burn; the station commanded in the fight, and a station raid played alone as this battle.

## What it is

A fleet battle in real time, with pause, in orbit over a world. **Alone**, from PLAY: pick a fleet and an enemy and fight.
**In the campaign**, every fight in orbit: when a fleet arrives where the enemy has ships or a station, you fight it here,
or resolve it, or pull back.

The model is Empire at War's space battles: a fleet you command as a fleet, not one ship you fly; a few kinds of ship that
each do one job; aiming at the parts of big ships. Our twist is sci-fi realism: weapons and damage that work the way
they would, read at a glance.

## What a battle looks like

You come out of the jump at the edge of orbit, the world turning below, its sun to one side. The enemy is ahead: a
Foundry line, three heavy ships and their drone screen. You pause, pick your cruiser, and order it to hold at long range
and fire on the lead ship's engines. You send your frigates wide to flank, and launch the carrier's bombers behind the
corvettes, whose guns will thin the drones. Unpause. Shells you can see crawl across the gap; missiles streak out and
most are shot down; the bombers get through and the lead ship's engines go dark, so it drifts out of the line. Four
minutes later the last Foundry ship breaks up, venting, and what is left of your fleet goes back to the map.

## The field

- **A slice of orbit**: the world below and behind as the backdrop, its sun, its moons and stars (the station game's sky
  and planets, reused). Debris from older fights here and there. The station, if there is one.
- **Full 3D movement** (Ramzies, 29 November 2026): ships climb and dive as well as turn, as in Homeworld. Above, below
  and behind are real places to be: a fleet can be flanked from under its keel.
- **Kept readable in 3D**: a faint grid at the height of the selected ships, a line from every ship down to it with a
  tick for its height, and range rings drawn on it; ships that are above the grid and below it shown differently.
- **Camera**: it orbits round whatever it looks at; zoom from the whole field down to one ship; focus on the selected
  ships; follow one; a key for the tactical view (the whole field as icons, heights and ranges, the way Homeworld's
  sensors view works), where orders can be given too.
- **Size**: 5 to 25 ships a side, and fighter wings on top. Two to six minutes a battle (DIRECTION.md; `BATTLE.length`, below).

## The ships

Each side has its own versions; the Federation's, small to big:
- **Fighters and bombers**, in wings of six, from carriers (and from a station's hangars). Fighters hunt bombers, drones
  and missiles; bombers carry torpedoes to big ships.
- **Corvette**: fast and light; point-defence guns that shoot down missiles, fighters and drones. The escort. (GC 0.99.9)
  Its one gun is a light keel gun (the light spinal driver) fixed under the hull, its muzzle at the bow: it fires only where
  the bow points, so the corvette turns to face what it fights; its point defence covers all round.
- **Frigate**: the line; missiles at long range. Cheap, so there are many. (GC 0.99.9) Close in it has the same light keel
  gun, forward only.
- **Destroyer**: the ship-killer: torpedoes and a heavy gun, fast enough to get to the flank.
- **Cruiser**: the backbone: heavy mass-driver turrets, thick armour, and (GC 0.99.8) a keel gun, the spinal driver fixed under
  its fore block, that fires only where the bow points. The ship you build a fleet round.
- **Carrier**: launches and recovers wings; weak guns of its own; keep it back.
- **Transport** (campaign only): carries the troops and the Vanguards; it has to survive for the landing.
- **Battleship** (built, 0.99.13; a Shipyard's great work on the war map, at most one in a free battle's own fleet): the
  flagship, the largest hull the Federation has (420 m), keel and frame at its greatest: six main-battery turrets round its
  fore block (upper and lower corners and flanks, each its own way; a heavier mass driver than the cruiser's, outranging
  every other gun), the keel's spinal driver, missile cells, point defence all round; slow to turn. Its ability, MAIN
  BATTERY, fires every gun of it that bears at once, whatever their reload. It heads the fleet list as FLAGSHIP and holds
  the line just behind the cruisers. Tuned headless: with a destroyer, two frigates and two corvettes against each enemy's
  7000 CR it wins as often as two cruisers and two frigates in its place (the Foundry 3 of 6, the Talon 4 of 6, the Molt
  every time), and it is the ship most likely to come home.

## Weapons and damage

Real, then readable:
- **Mass drivers** fire shells you can see. They take time to arrive, so a far, fast, turning target is hard to hit; a
  slow big one is not. Best against armour. A turret turns to its target; a keel gun (a spinal driver, on the corvette,
  the frigate and the cruiser) is fixed down the hull and fires only where the bow points, the Expanse's way: longer
  rails, so faster shells that go deeper, for the ship that keeps its bow on its target.
- **Missiles** are guided and reach far, but point defence and fighters can shoot them down. Many missiles beat a little
  point defence; a lot of point defence beats a few missiles.
- **Torpedoes** are big, slow and deadly; they need escorts, bombers or a gap in the point defence to get through.
- **Point defence**: automatic guns that shoot at missiles, torpedoes, fighters and drones near the ship.
- **Armour**, thicker at the front than at the sides, back and belly, worn through where it is hit. Flanking, from any
  side or from below, matters.
- **Wrecks as cover (0.99.9**; the vision guide's open question, tried by the direction: weight and distance, solid mass): a
  ship 150 m long or more that is killed breaks a moment later into great pieces along its length (two; three from 250 m)
  that drift apart slowly and stay; a station that falls and a ship taken by boarders stay whole. Each is cover: a shell,
  missile or torpedo that meets one stops there, a beam ends on it, and a gun's fire control holds fire through one and
  fires on what it can see instead. Small wrecks are no cover. The pieces are the rules' (`js/space/wrecks.js`, saved with
  the battle); the view draws them where they are. AI against AI it stops one to five shots in a hundred, mostly missiles
  crossing the field, and changes neither who wins nor how long it takes. (0.99.9) Enemy ships use it: a Talon breaking off
  goes behind the nearest big wreck to recharge, and a badly hurt ship of a side that retreats takes cover there; the
  Foundry and the Molt never do. The first time one does, a callout says so ("come round it, or keep at the ones in the
  open"). AI against AI a few times a battle, changing neither who wins nor how long it takes.
- **Each side protects itself its own way** (Ramzies, 29 November 2026):
  - **The Federation**: armour, with **light shields** that stop the small fast stuff (point-defence rounds, fighters'
    guns, splinters) and recharge; heavy shells and torpedoes go through them to the armour.
  - **The Foundry**: **all armour**, the thickest there is, and nothing else.
  - **The Talon**: **shields are their thing**: strong ones that soak a great deal and recharge, over thin armour. Each
    ship's shield generator is a part you can aim at; knock it out and the ship is soft.
  - **The Molt**: **nothing**, no armour or shields to speak of. They hide in clouds of spore smoke that missiles cannot
    lock through and guns can only fire into close up, and swarm in with small, light craft that board ships and take
    them.
- **Parts.** The big ships (destroyer and up) have parts you can aim at: engines (it stops moving), gun turrets (that gun
  stops), hangars (no more launches), point defence (missiles get through), the reactor (hit it hard enough and the ship
  blows). Crippling a ship can be better than killing it.
- **Ships do not mend in the battle.** Damage goes back to the map, to be repaired at a station.

## Orders

Select ships, or a group, and give them:
- **Move** (to a point in space, with its height, and a facing), **attack** a ship, **aim at a part**, **escort** a
  ship, **hold position**.
- **Attack-move** (0.99.13, Ramzies: "Can't seem to send ships to attack a place"): ATTACK, then a place (a click, or a
  right click while ATTACK is armed): they go there and fight what they meet on the way and there, then are free. A right
  click on an enemy attacks it; with ships picked the cursor is a crosshair over an enemy; the picked ships' orders are drawn
  as lines (red to what they attack, amber to where they attack-move, teal to where they move); the first time ships are
  picked a callout says how.
- **Stance**: close in, keep at their best range, or keep away.
- **Formation** for a group, in 3D: wall, wedge, sphere (round what it guards), screen.
- **Abilities**: one or two a class, on a cooldown, for example the corvette's point defence overdrive, the frigate's
  full missile salvo, the destroyer's torpedo spread, the cruiser's flank speed, the carrier's strike (every wing at one
  target).
- **Pull back**: the fleet spins up its jump drives and, after a count, jumps out, with whatever is still alive.
- **Pause** any time, and give orders while paused.

## Controls

- **Moving in 3D**, as Homeworld does it: a move order puts a disc at the selected ships' height; point where on it to
  go, then raise or lower the point for height, and confirm.
- **Mouse and keyboard** (0.99.13: the controls every game shares, docs/FEEDBACK.md): left click to select (drag a box for
  several); right click to move (hold shift while moving the mouse to set the height) or attack; W A S D or the arrows move
  the view (as fast as it is far, easing in and out), the wheel zooms, the right or middle button held turns it; 1 2 3 4 the
  abilities; ctrl and a number makes a group, shift and the number picks it; space pauses; Esc cancels, then clears the
  selection, then opens the menu; F focuses on the selection and what it fights, and follows it till the view is moved (a
  double click on a ship in the list, or Tab, too); the tactical view on T.
- **Touch** (laptops, the Surface): tap to select; one finger dragged on empty space turns the camera, two fingers pan,
  pinch to zoom; press and drag to box select. With ships selected, tap an enemy to attack; for a move, tap MOVE, tap a
  point on the disc, then drag the height slider beside it and tap GO. The orders, abilities, stance, pause and pull
  back are big buttons on screen. Nothing needs a hover.
- **A controller, later**: every action is already a button, so it can map to one: a stick for the point on the disc,
  the triggers for height, cycling for ships and targets, a wheel for orders.

## The station in the fight

When the battle is over a station, the station is in it: a huge ship that cannot move, with the guns, hangars, point
defence and hull built on it in the station game, each a part the enemy can aim at. In the campaign, what happens to it
here happens to the station. (This comes with step 3 of the campaign, bases and stations on the map.)

**Built (0.99.5; `js/space/station.js`), a station of ours.** It is the station game's own: its parts as its save has them
(the war map passes the save's key), or for a station on paper a stand-in of its level made of the same parts, built in
the station game's own shapes, its rings and drums turning. (0.99.12) Its parts wear the station's look from the model (tools/blender/station.py): aluminium rings and rails, gold and silver foil, windows, running lights, hazard paint, solar cells, radiators, girder bracing and seams, each in a material of its own (js/space/view.js _stLook); a knocked-out part's windows and lights go dark. (0.99.13) A Fortress that has built its great work, the bastion, fights with every gun of it twice as often and a third more shield (from the station's save, or the war map's hand-off `station.great`). It stands behind its fleet and never moves or jumps. Its
gun mounts, batteries and lance are its guns, its flak turrets its point defence, its hangars its squadron (up to four
wings), its reactors and arrays its power, its emitters its shield (a light one, as our ships'); those and its docks are
the parts an enemy aims at, and a part dark in the station game is dark here. Its hull is its structure. Selected, its card
commands it: its guns (a target, a part, or at will), its power (shields, even, guns: the share to the guns sets how fast
they reload, the rest how fast the shield comes back, both less as its power parts are knocked out), its squadron (launch,
recall) and its strike. The Foundry's big ships lay siege to it. Alone from PLAY: a small or large one of ours, or your
own saved station. The result carries it for the map: `station: { hull, parts: [{ id, hp 0..1 }], lost: [ids], destroyed }`.
**The Foundry's station (0.99.6)** has a model of its own (`sp_foundry_station`, config.js `STATIONS`, tools/blender/space.py,
style E: a cross of girders round a bare reactor, the heaviest blocks toward the enemy, gun citadels above and below, drone
hives under its arms, radiators, station-keeping thrusters, a docking cradle; no windows). Attacked (the map's side 'b'):
behind the Foundry's line, its hull by its level, 16 targets, 11 guns, four drone wings, all armour; it breaks like a big
ship when it dies. Its result names its side, its parts p0, p1 ... Alone from PLAY: "the Foundry's: attack it".
**A raid on the station (0.99.8)**, played alone (PLAY, THE BATTLE: A RAID ON YOUR STATION): no fleet of yours, only the
station (a small one, level 2; a large one, level 4; or your own saved station) with its own defence: its squadron from its
hangars and its guard of small ships by its level (`stationGuard`: two corvettes at level 1, up to three corvettes and three
frigates at level 5; the station guide's "every station builds its own small defence"). The raiders are escorts (no
cruisers, no carriers), sized to the station (`raidBudget`: the raid a station of its level holds about half the time, AI
against AI at NORMAL), times HOW HARD. The guard does not arrive on a burn: it is there. The raid is lost when the station
falls, whatever of the guard is left (`new Battle({ ..., raid: true })`); pulled back, the guard jumps and the station stays.
(0.99.9) A raid is a quick strike: the top strip's clock counts down to our patrols coming (`BATTLE.raidTime`, six minutes),
and then the raiders that are left jump out and the raid is held. Nor is a raid held open by raiders that can no longer
fight: with none of theirs able to (a working gun and either its engines or one of ours in its reach, a hangar with a wing,
or craft out) for `BATTLE.raidStall` seconds (20), they jump out. AI against AI, the station holds 45 of 75 raids at NORMAL,
half over in under four minutes, none past six and a quarter (0.99.9: with the gun platforms, below, 41 of 75).
**Gun platforms (0.99.9)**, the station's satellites (the hub for Ramzies, 30 November 2026: gun platforms round the station,
commanded with its guns, each one the raiders can shoot down, more by its level). One for each level of the station
(`stationPlatforms`), in every battle our station is in (the raid, and a fleet battle with the station over it). Each is
a small armoured frame with a heavy mass-driver turret, point defence over and under it and its reactor aft; no drive,
only thrusters to turn it (`SHIPS.fed_platform`, 44 by 22 by 14 m; its model `sp_fed_platform`, space_fed.py). They ring the station across the way the enemy comes, a little ahead
of it. They fire with the station's guns: on the station's target (and the part aimed at) while it is in their reach,
otherwise at will; you do not order them yourself (clicking one picks the station; its card and its line in the fleet
list count them). They cannot jump, and they alone do not hold a battle open. The raids are refit with them (the
station holds 41 of 75, AI against AI at NORMAL, half over in three and a half minutes).

**The enemy stations' defences (0.99.9**; the hub, decided by the direction: each side its own way, StarCraft's rule of
enemies that play nothing alike). With an enemy station in a battle (THEIRS: ATTACK IT, or the war map's), round it, by its
level (`enemyDefences`):
- **The Foundry: gun blocks** (`foundry_gunblock`, `sp_foundry_gunblock`): slab fortresses with no drive, a sloped plough of
  plate toward you, a siege driver on top, point defence under it, radiator fins astern. Few and heavy: one, two from level
  2, three from level 4. Break them like any armour: from the side.
- **The Talon: ward pylons** (`talon_pylon`, `sp_talon_pylon`): little crescents with a beam turret, close round the spire
  inside its shield (drawn as one great bubble round them all). While the spire's shield can take it, what hits a pylon
  falls on the shield instead: break the shield (its crowns) first. One more than its level. Nobody picks one by choice
  while it is covered (fire control, free ships and the AI).
- **The Molt: brood pods** (`molt_pod`, `sp_molt_pod`): grown pods of thorns and brood sacs that breed boarders, spit spines
  and breathe their own smoke. As many as its level.
They are platforms like our station's: fixed, they cannot jump, and they alone do not hold a battle open.
**A fight gone quiet (0.99.9):** an AI side that has hurt no hull for `BATTLE.quiet` seconds (90) after it first did, and has
no station there, pulls back, unless it never runs (the Foundry and the Molt) (a station it cannot hurt, an enemy that will not come out; a shield that soaks it all is no
progress). Attacking a Talon spire no longer ends in a draw at the safety limit.
**Two to six minutes (0.99.13**, DIRECTION.md: "battles stay short (today's two to six minutes is the right length)"):
`BATTLE.length` (min 120 s, max 360 s, press 240 s). The end game: past four minutes, or once a side is worth `BATTLE.decided`
(2.5) times the other, an AI side's line closes in to finish it and its hurt ships stop hiding behind wrecks; a side that never
runs (the Foundry, the Molt), beaten so, closes for one last blow. And as six minutes come, an AI side that can jump and has not
finished it goes home with what it has, its jump done by six (a side with a station there stays). Before, AI against AI, 2 of
the test's 10 battles ran past six (526 s against the Foundry, 401 s against the Molt: the last of two fleets trading shots at long range,
or unable to reach each other); now none of 42 does (half over by 202 s against the Foundry, 128 s the Talon, 129 s the Molt).
test/space.mjs fails a battle past six.
**Attacking their station (0.99.9**, played through): a station is a fortress. A small or medium fleet never broke a Foundry
station or a Molt hive, even one of level 1; a large one against a level 3 station did, five and six times in six. So in the
setup, THEIRS: ATTACK IT takes a large fleet (the size is set to LARGE, the others say why), and their own fleet there is half
yours (the station and its defences are the rest): a player putting every gun on the nearest of theirs (and the station's
guns once it is the nearest) wins 5 or 6 of 6 against each, half over by about three and a half minutes.
**A fight gone quiet, called (0.99.9)**: with nothing fired or hit for half a minute, a callout says what is left of them,
how far, and what to do ("Their station is all that is left of them, 6.2 km off: select your ships, ATTACK, and click it";
or the nearest of their ships). With no orders given, a battle at their station had sat for twenty minutes with nothing in
reach. The game does not move your ships for you.
**Hulks are out of the fight (0.99.9**, found playing it through: the last of a Foundry fleet hunted down for minutes,
crippled ships drifting kilometres apart): a ship with its engines out, no working gun and no hangar still making craft can
neither move nor fight, and does not hold a battle open. A side left with only hulks has lost ("crippled": the debrief says
what is left of them drifts dead in space); its hulks drift on in the field and count as lost. One that can still fire, or
still move, is still in it.

## The enemies

Each fights its own way, so each wants a different fleet:
- **The Foundry** (machines): heavy armour, slow to turn, long-range guns, drone swarms instead of fighters, repair drones
  between battles. They advance in lines and never run. Beat them by flanking, where the armour is thin, and by killing
  engines.
- **The Molt** (bugs): living ships with no armour or shields. They come inside clouds of spore smoke, where missiles
  lose their lock and guns only work close in; swarms of small, light craft latch on and board, and a ship whose crew
  loses is taken; big brood ships spawn more. Beat them at range before they reach you, with point defence and a
  screen, and keep out of the smoke.
- **The Talon** (lizards): fast raiders behind strong shields over thin armour; hit and run; they leave when they are
  losing. Beat them by pinning them (corvettes, fighters) and knocking out shield generators, then anything gets
  through.

**As built (GC 0.99.8):** all three can be fought from PLAY, with their stations ("THEIRS: ATTACK IT").
- *The Talon:* their shield is strong (config.js SHIELDS.strong): it takes every hit, whatever it is, until it is down, and
  comes back after six quiet seconds; its generator is a part, and with it out the shield is gone. Their beams strike as
  they fire (no shot to dodge or shoot down); the lance is fixed down the hull. A ship whose shield falls under a third
  breaks off, away from the enemy, until it is nearly full again: keep after it and it never recharges. They jump out when
  their fleet is under 45% of what it came with and losing.
- *The Molt:* no armour, no shields. Every ship breathes out spore smoke through its siphon (the engine part: knock it out
  and the smoke stops); guns fire into a cloud only from within 1.5 km, missiles and torpedoes lose their lock on a ship in
  it, and those inside can still fire out. Their spines are short. Their ticks fly straight in and board: aboard, they and
  the crew wear each other down (config.js BOARD); a ship whose crew is gone is taken, dark and drifting, lost. Point
  defence kills ticks on the way in; brood ships breed lost ones fast. They never run.
- Against one, what wins (AI against AI at equal budgets): the battle line breaks the Talon's shields; destroyers and
  corvettes, close and with their point defence, beat the Molt; carrier groups do badly against all three.

## Alone, from PLAY

A skirmish: pick your fleet from a budget (or a ready-made one), the enemy, the world over which you fight, and the
difficulty. Win and it pays into the STORE and CAREER like the other games. Or a raid on your station (0.99.8, above).

**The set battles (0.99.9**, `js/space/ladder.js`; the hub, decided by the direction): the first thing the fleet battle
shows a newcomer, a short ladder that teaches each enemy in turn and gives playing alone a reason to go on. Four battles in
order, each the same battle every time (its fleets, world, light and seed set, at NORMAL), each opening when the one before
it is won (kept in this browser):
1. **First contact**, the Foundry: "put every gun on the nearest of them and knock out its engines first (click ENGINES on
   the target), then the next".
2. **Shields**, the Talon: "keep your fleet together, put every gun on the nearest of them, and let the ones that run go".
3. **Into the smoke**, the Molt: "close in with destroyers and corvettes, and turn point defence up (PD+) when the swarms
   come".
4. **Hold the station**, a Foundry raid: "put its guns, its squadron and its guard on the raider nearest it, one at a time,
   and hold until the patrols come".
Each step's one plain line is said in the setup, the briefing and the first callout as it begins; lost, the debrief says it
again with TRY AGAIN; won, NEXT opens the next. The battles are set so that an admiral who gives no orders loses and one who
does what the line says wins, as the screen lets a player do it, whatever the player's pace (0.99.9, played through and
then fitted for slack: each step's own battle played by its line at thirty paces, orders every 6 to 15 s: won 25 to 30 times
of 30; test/space.mjs plays eight and asks six; with no orders each step's own battle is lost). Playing them through changed:
the Foundry's line was "come at them from the side", which is no one order on the screen (going after the weakest lost
too); the first battle is now against two Bastions and a Breaker, few and tough, where putting every gun on one tells; the
Talon and the Molt each have a ship fewer; the raid was a Talon raid, where sending the guard after the raiders lost to
them, and is now Foundry raiders, who teach the station plainly. Fitting
them showed the Talon's runners are better let go than chased (the whole fleet chasing splits it): the callout for one
breaking off says so.

## Resolving it

In the campaign a battle can be resolved: the numbers weigh each side's ships, what beats what (point defence against
missiles, fighters against bombers, and so on) and a little luck, and say who wins and what each side loses. Playing it
well should do better than the resolve.

## The look and sound

Sci-fi realism: the world lit by its sun; ships in proper materials (the realism order of DIRECTION), with engine light
and running lights; shells, missile trails and point-defence tracers that read; a ship that dies breaks up and vents,
with a short flash, not a long fireball. Sound, though space is silent, as the ship's sensors would play it: the game
needs to be heard. 30 to 144 frames a second with 50 ships and hundreds of shots.

**Sound (built, 0.99.2; `js/space/sound.js`)**, through the hull as the vision guide's section 5 has it, all of it made in
the browser on the game's one sound engine, so the AUDIO options apply. Heard from where the camera looks, as far off as
the camera is, so zooming out quietens the guns; in the tactical view the sensor room's quiet takes over. (0.99.13, Ramzies: "high pitched audio hum": the sensor room's quiet was two steady tones, 620 and 931 Hz, and a high hiss, loudest zoomed out; it is a low air bed and a soft deep note now, nothing steady above a few hundred hertz, and point defence's buzz is a low thud.) The hull: a
low hum, and a drive rumble when our ships near the camera burn hard; our heavy guns as a deep thud, light guns a
smaller one, missile cells and torpedo tubes as a thump and a hiss; our point defence as a fast buzz; hits on our plating
as dull clangs, on our shields as a fizz; a part knocked out as a clunk with the sensors' two notes (up for theirs, down
for ours); a torpedo through as a deep blow; a reactor as a long low boom with crackle (far off, muffled, with the
sensors' report). The sensors: a rising hiss for an enemy shell passing close, a lock tone when a torpedo is fired at one
of ours and a warning chirp that quickens as it nears; the jump drives' whine climbing through the count. Only our own
guns are felt; theirs are heard by what they do. The captains' callouts: a short burst of the ground fight's radio voice
(`js/core/voice.js`, the sound of someone talking, not words), a click either side, each captain their own pitch and the
flagship's for what the whole fleet sees, only while still fresh; the line itself is in the feed on screen: "Engines down
on the Kite", "Torpedoes away", "Torpedoes inbound on the Kite", "The Picket 3-45 is breaking up", "The Kite is lost".
The score: a low drone, a pulse as the fleets close, drums and ticking metal as they meet (with a swell the first time),
a bass figure when it is thick; easing off when one side is nearly gone, and falling away after.

**Built in 0.99.3 to 0.99.4** (docs/vision/space-battle.md section 9, items 4 to 8; drawn only, the rules unchanged):
- *The ships:* the Federation as thrust towers (tools/blender/space.py), worn realistic greys, the livery as lit bands, hull
  numbers and an emblem, painted in the player's livery in the game; the fighter and bomber as lifting bodies; the Drone
  Tender's launch tubes. The cruiser's two forward turrets on its upper corners, the frigate's missile cells on its flanks.
- *Effects* (`js/space/fx.js`): muzzle flashes and recoil; missiles and torpedoes on drive plumes; the torpedo warning ring;
  our shield a skin flaring where hit; holes, scorch, dark parts, flicker and venting on the hull; big ships dying in stages
  and breaking into pieces that drift on and stay; small ships flash and scatter; shards, not boxes. Punchy: a white core
  in every hit, a heavy hit's light on the hulls near it, a ring out of a reactor going.
- *Movement:* the flip and burn to brake at the end of a move, thruster puffs as a ship turns, the drive flaring as it pushes,
  and burning hard under the jump count.
- *Light and field:* where in the orbit (a setup choice: day side, terminator, the world's shadow), the sun by the world,
  the world's cities on its night face, a few satellites and a blinking beacon.
- *Arriving and leaving:* the fleets arrive flipped on a hard burn (five seconds; space or a click ends it), then the paused
  briefing; at the end the camera holds on the field a few seconds, then the debrief: lost, hurt (and what is down), what you
  did well (ships crippled before they were killed, their parts knocked out, not a ship lost).

**GRAPHICS (built, 0.99.12; `js/space/view.js`)**, the game's own OPTIONS setting, so the battle holds 30 frames a second
on a weaker laptop. Measured with a large battle (23 ships of ours against the Foundry's, both sides played by the AI,
the camera on the nearest fight, three windows 30 s apart) on two stand-ins for a laptop with integrated graphics:
Windows' software renderer (WARP, the drawing done on the processor: below any graphics chip, a floor) and the real card
with the processor slowed four times (a weak laptop's processor).
- *HIGH*: full resolution and every effect. *LOW*: 0.6 resolution; the edges not smoothed (on the software renderer that
  was over half the busiest frame); the hulls lit plainly (the same paint and the same damage, no shine or reflection); no
  light thrown on the hulls by blasts; a third of the effects; the marks every other frame. In between, levels 1 and 2:
  lower resolution, fewer effects, no reflections from level 2.
- *AUTO* steps down a level when frames average over 30 ms for two and a half seconds; it starts each battle at the level
  it settled at last time on this machine, and tries a level up the next battle after twenty seconds of fast frames.
- The edges' smoothing is fixed when the view's drawing context is made, so the view is made anew at the start of a
  battle when it changes; the rest applies at once.
- Large battle, frames a second at 30, 60 and 90 s, software renderer: HIGH 18, 8, 8; LOW 60, 41, 41 (before this, the
  first LOW was 26, 11, 10); AUTO's first battle on a machine 32, 17, 20, its next 59, 41, 39.
  With the processor slowed four times on the real card, every setting held 35 or more: a weak processor keeps up, a weak
  graphics chip is what LOW is for.

## The first version

1. **The Federation against the Foundry**: corvette, frigate, destroyer, cruiser and carrier, with fighter and bomber
   wings for us and drones for them; parts on the destroyer and up; our light shields over armour against their armour
   alone.
2. Full 3D movement with the move disc and the height grid; orders, stances, one ability a class, pause and pull back;
   mouse and keyboard, and touch.
3. A skirmish screen on PLAY; the numbers that resolve a battle; tests (a battle played by the computer on both sides to
   the end, the resolve against played results, a save in the middle).
4. New ship models made in Blender (five classes for each side and the craft), in the realism order.
Then the Molt and the Talon, and the station in the fight, in the campaign's later steps.

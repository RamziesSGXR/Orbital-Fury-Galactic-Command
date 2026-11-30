# The ground fight (Orbital Fury): vision guide

Status: agreed 30 November 2026 · Chat: vision-ground · Checked against DIRECTION.md, CAMPAIGN.md on 30 November 2026

Marks used below: **(agreed)** the user has said so; **(proposed)** this chat's suggestion, not settled (the cross-game
ones are for the hub); *today* is what the build does now (0.99). Code: `ground.html`, `js/ground`, `js/modes/ground.js`.

## 1. In one breath

- **Alone, from PLAY:** an operation of missions on hostile worlds, each with its own enemy and objective; you are the
  gunner in the ship above, and your Vanguard team on the ground lives or dies by your fire.
- **In the war:** the landing. Orbit is won; you choose who goes down; the fleet overhead is your arsenal; the world is
  taken or the landing is thrown back, and the result goes back to the map.
- **The feeling (agreed):** watching over them. Protective and tense: their guardian with the fleet's guns. The fire is
  thunderous, but the point is bringing them home.

## 2. Pillars

Agreed, all five (30 November 2026).

1. **The gunner above.** You are the eye and the guns in the sky, not a soldier on the ground: you scan, strike, send in
   troops and give the Vanguard team a few broad orders; they fight on their own. *In play:* your hands are always on a
   weapon or a scan; you never have to walk a Vanguard round a rock.
2. **Danger close.** Fire from orbit is huge, slow to arrive and real for everyone under it. The skill is putting it
   close to your own people at the right moment. *In play:* you hesitate before a big strike near the squad, and the best
   shots of a mission are the near ones.
3. **They are someone.** Five cyborg soldiers with names, scars and gear you chose. Losing one is a blow you remember, not
   a counter going down. *In play:* you know who is hurt and where; a downed Vanguard is a crisis you can turn round.
4. **The fleet is the arsenal.** What is overhead is what you can fire. More and bigger ships, more and bigger guns; an
   enemy that threatens the ships threatens your fire. *In play:* two landings with different fleets play differently.
5. **A real world, under fire.** Each world looks like a real place filmed from above, and the fight marks it: craters,
   smoke, burning trees, broken ice. *In play:* a still from the game could pass for footage.

## 3. What it is not

- **Not a shooter on the ground.** You never run a Vanguard with the keys; the fight is seen and fought from above.
- **Not an RTS of the squad.** The Vanguards are not five units to click about, and the troops are two or three groups,
  not nine squads with drawn routes. Both take a few broad orders and do the fighting themselves.
- **Not a TV show.** Publicity goes: no viewers, no ratings, no acts for the cameras, no meter of any kind in their place.
  The satire stays in the writing: High Command on the radio, the news line on the debrief.
- **Not a shop.** No armory between missions and no strikes bought one by one: what you can fire is the fleet overhead.
- **Not a base builder.** Field works (sandbags, a turret, wire) for the fight in hand; building to keep is FOB
  Commander's.
- **Not a fleet battle.** The ships overhead are not flown or fought here; their fight is the space battle's, and it is
  over before the landing.
- **Not a cartoon.** No toy bugs, no bright plastic, no oversized heads; sci-fi realism, "GTA V, not PlayStation 2".
- **Not a menu of forty call-ins.** One clear arsenal you can read at a glance beats every strike on screen at once.

## 4. The look

**Camera and framing (agreed).** The gunner's view: high, looking down at a slant (today 56°, between 30° and 86°),
turning slowly as the ship circles (today a full turn in about 26 minutes), following the squad unless you pull away.
Close in, the true scale of a two-metre soldier; pulled back, the whole area of operations. The sights are the gunner's
optics: colour, white-hot and black-hot. The ground is never played at eye level. **Brief cut-ins** of a few seconds in a
frame over a corner of the view, never taking control away: a Vanguard downed (their helmet camera), the demolition
charge, the extraction.

**Light and time of day.** Each mission has its hour: dawn, day, dusk or night, with the real sky's light (0.92.3) and
sun shadows. Night is dark (the fog of war "back to dark fog", Ramzies, 0.92.4), and the infrared sights are how you see
in it. Weather to come (DIRECTION.md, Look and feel): snow, rain, sandstorms, dust.

**Palette, by side (agreed).** The models wear real materials and colours; the side colours are for marks, rings, map
icons and the interface only, never for paint.

| Side | Mark colour | On the ground |
|---|---|---|
| The Federation (you) | your livery's glow (default `#7fe9e0`), shifted near an enemy's (hub call 1) | the player's livery (`js/core/livery.js`) on armour, pods, craft and troops |
| The Molt | amber-orange `#ff9a3d` (hub call 6) | chitin in ochre, rust and wet black, glossy; growths and scars of mutation |
| The Foundry | red `#ff6a4d` | engineered metal and ceramic, precise seams, sensors and red optics |
| The Talon | violet `#b58cff` | scaled hide, bronze, worn stone and old leather; violet light from relic shields and beams |
| The interface | amber `#f5d547` on near-black, thin lines | |

**The worlds (agreed: one list of fewer, stronger types, shared with the map and the base; cross-game).** Six:

| World | Look | What it does to the fight |
|---|---|---|
| Grass highlands (`grass`, steppe folded in) | green and gold, tall grass, broadleaf trees, rivers; dry plains on its edges | cover in the grass, shorter sight; fire spreads in dry grass |
| Desert (`desert`, Mars folded in) | ochre to rust sand, stony flats, quiver trees, oases; a red variant for the Mars look | open, long sight; heat haze, sandstorms |
| Jungle (`jungle`) | deep greens, murky water, crowns overhead | short sight; the thermal sight shows through the canopy |
| Frozen glaciers (`ice`) | white and blue-grey, ice over rivers, pines, blown snow | slower going; tracks and craters show dark; ice breaks |
| Rocky moon (`moon`) | grey dust, black sky, hard light, pits | the airless world: low gravity, faster, bigger blasts, no weather |
| City outskirts (`city`) | asphalt, concrete, hab blocks, lit at night | streets channel the fight; strikes wreck buildings |

The moon is a campaign world (agreed); Mars is not a world of its own (agreed: folded into the desert), and burnt ground
(ash) is not a world type (agreed): scorch and ash are what the fight leaves.

**Materials and detail, the realism order.** On: photoscanned land, trees, rocks and ground cover (0.91, 0.92.1); real
scanned detail on every model (0.92.2); light from a real sky (0.92.3); PBR by material and contact shadows (0.93); water
and ice (0.94); the jungle's crowns (0.94.1). Next: the people and creatures themselves (DIRECTION.md item 11), then
fire, smoke and weather (item 22).

**Scale and silhouette.** True scale (0.51). From the gunner's height a soldier is a few pixels, so what must read at a
glance is **who is who** (by mark colour and outline), **who is down**, **where the fire will fall** (the ring and the
delay) and **the objective**. Each enemy reads by its outline: the Molt low, many-legged and many; the Foundry square,
upright and in lines; the Talon long, fast and mounted.

**Effects.** Fire comes down from the sky in 3D (0.80): the shells' trails, the lance, the beam, strike craft on their
runs. Craters are dug into the land (0.80). To come: smoke that drifts and blinds, fires that spread through grass and
jungle, ice that breaks, buildings falling into ruins (the enemy's since 0.67), dust and debris thrown by heavy strikes.

**Interface (agreed): the gunner's console.** A frame round the view like a weapons display, and only five things on it:
the team of five with their orders (left); the arsenal on keys 1 to 5 (bottom); the objective and time, and under them
the fleet overhead with which guns are ready (top right); the map (bottom right). The radio runs as subtitles; the sights
are on keys. Troops and field works open from the team panel when wanted. Everything on keys and on a tap; nothing only
on hover. Type: the thin capital mono already used.

**References, in words** (never named in the game):
- the gunship sequence of a modern military shooter: the thermal sight, the slow orbit, the delay before the round lands;
- the war film of a downed helicopter in a city: "danger close", the rescue under fire;
- the film of troopers against a bug planet: the swarm, the drop, the satire;
- the XCOM games: soldiers you name and lose, the memorial wall;
- Empire at War's ground battles: the fleet in orbit as the strikes you can call;
- the cyborg look of a grim near-future film: worn, machined, practical, not a shiny hero suit.

**Today against the target.**

On vision:
- The gunner's view: high, slanted, circling slowly, with colour and infrared sights (white-hot is the default).
- The land: photoscanned, lit by a real sky, with water, ice and the jungle's crowns (`test/shots/0.94-water-compare.png`,
  `test/shots/0.94.1-jungle-compare.png`).
- Fire from the sky in 3D, craters in the land, enemy buildings that fall into ruins.
- Each enemy its own speed and its own operation (the Molt fast and many, the Foundry slow and far-sighted, the Talon's
  shield dome; the Foundry's cannon already fires at the ship).

Off:
- **Publicity everywhere:** the WATCHING meter, the Vanguards' acts and TV names ("F5 Sweeps Week", "F5 Late Edition"),
  the network deal, viewers sent to the war's ratings (`js/ground/main.js`, THE VIEWERS).
  ![The briefing today: TV names, four Vanguards, 26 lives](img/ground-fight/today-briefing.jpg)
- **Four Vanguards sharing 26 lives** that come back after each death, not five people whose lives matter; they never
  take orders.
- **The fleet is not there:** one Fire-Support Ship with strikes bought in the ARMORY; in the war, nothing of the fleet
  overhead reaches the fight (DIRECTION.md, the check, rule 2).
- **The interface is crowded:** about a dozen panels at once (credits, lives, infantry, alert, drop timer, speed, info,
  menu, mission card, objective, feed, the meter, sights and views, the team, five call-ins, troops, build, armory, map).
  ![The drop on a glacier today](img/ground-fight/today-drop-ice.jpg)
- **The people and creatures** are blocky (`assets/menu/art-fury.png`) and the Molt read as big ants
  (`assets/menu/play-fury.jpg`): far off the realism the land now has.
- **The landing has no arrival:** a briefing card, the armory, then the map from above; no fleet, no fall from orbit.
- **The Molt's own operation** is holding an oil pump, which says nothing of their way (they spread, they mutate).
- **The troops** are nine numbered squads with seven kinds of standing order, drawn routes and formations among them:
  more to manage than the gunner's console allows.

## 5. Sound and pace

**A minute of play.** The drop: pods streak down, the ground shakes, "boots down". The approach: quiet, scanning, the
ship's hum, wind. Contact: the radio fills, the first strike is called, a breath of delay, then the ground lifts. The
objective: holding or working while the enemy comes harder. Extraction: a run for the craft with the wounded carried,
the ship's guns walking behind them. The pace swings between watchful and frantic, and the player sets the frantic parts
by when they open fire.

**What the player hears.** The Vanguards on the radio by name, short and dry; High Command's messages (the satire); the
ship's guns heard from above (a deep thud, then the far crump), the delay audible; each enemy its own sound (the Molt's
chittering tide, the Foundry's servos and clean electronic tones, the Talon's calls and the war beasts' bellows).

**Feedback for good play.** A strike that lands close without touching the squad gets a word on the radio; a downed
Vanguard brought out is a moment; a clean, fast objective pays more (the demolition charge's set order, 0.62). The score
counts the fight, never an audience.

## 6. How it connects

**Its list in DIRECTION.md.** Agree, with these changes (new: to add to DIRECTION.md):
- *Takes:* **the team that goes down** (one of the roster's teams, with its gear), **the troops the fleet's transports
  carry**, and **the fleet overhead by class** (each class its own fire, section 7). "Posts near: a station's lives"
  goes with the shared lives; a station overhead gives its platform's batteries, a base near gives its garrison as troops.
- *Gives:* "Vanguards lost" becomes **the team's state**: who came back, who is wounded and for how many days, who is
  gone (to the memorial wall), and what each gained.

**Arriving (agreed): the drop from orbit.** The war map owns the **LANDING AT <world>** panel (who goes down, the fleet
overhead listed as the gunner's guns, the enemy and its posts on the world) and dives into the world on FIGHT IT. Then
this game: the camera starts at the fleet in orbit (the space battle's ship models, the world below), the pods go away
in streaks into the cloud, the land opens out, and it settles into the gunner's view as the pods hit: dust, "boots down".
Six to eight seconds, skippable. A one-line briefing over the area (*LANDING AT KESSA. Foundry. Take the assembler.*),
the objective marked, then play. The same drop opens each mission alone from PLAY.

**Leaving (agreed): a short debrief, then the map.** One screen over the battlefield: the objective done or not; each
Vanguard by name and face (back, wounded for so many days, gone); troops lost; the enemy's posts destroyed; one news line
spinning it as a triumph whatever happened. One key: **BACK TO THE MAP**, where the map shows what changed (no card there: hub call 5).
Alone: the next mission, or the operation's end.

**The shared things here.**
- *The Federation:* the player's livery on armour, pods, dropships and the troops; the same dropship, pod and trooper as
  FOB Commander's (one model for one thing).
- *The Vanguards (cross-game):* five people in the same standard frame, the loadout making the role (rifleman, heavy
  weapons, medic, engineer, marksman); the same model and names in every game. On the ground (agreed): a member is
  **downed, not dead**: a teammate or the medic gets them up, or they are carried to the extraction; killed while down or
  left behind, gone for good, the name on the memorial wall; the mission fails if the whole team is down. Proposed for
  every game, so the Vanguards keep one rule everywhere.
- *The enemies (cross-game):* how they fight on the ground (agreed), and who they are (Ramzies, 30 November 2026: "the
  Talon are an old fallen race hence their ability to compete. The Molt upgrade through mutation, and the Foundry are
  highly scientific giving up biology for silicon"). How that shows on the ground (proposed; their look in every game is
  the hub's to settle):
  - **The Molt spread, and mutate.** A tide out of the ground and from every side; creep spreads from their burrows,
    which must be burned; numbers over armour. The longer they hold a world, the more its strains have changed (grown
    plates, acid, spitters, fliers), and the bodies show it: chitin half-grown over old wounds, no two quite alike.
    Their own operation becomes burning a hive's heart while the creep closes in (agreed), in place of the oil pump.
  - **The Foundry build and push, by science.** Slow armoured lines, walkers and drones behind long guns; they build
    forward as they come (turrets, walls, an assembler) and shell from afar; their cannon fires at your ships (their
    operation, kept). Flesh once, silicon by choice: precise, engineered, sensor-heavy machines, clean where it matters,
    nothing alive inside.
  - **The Talon raid, the last of an old empire.** Fast riders and war beasts that hit the weak point (troops,
    civilians, a lone Vanguard), take what they came for and pull back under shields. Few, so they raid rather than hold.
    Their shields, warp ships and beams are relics of what they were: old, beautiful, patched; bronze and worn stone, the
    ruins of their own past on their worlds. Their shield dome over the warp ships stays their operation.
- *The fleet (cross-game):* the ships overhead are the space battle's ships and classes, and each class gives its own
  fire (agreed; the list is in section 7). Ships lost or hurt in the space battle are missing from the arsenal; a Foundry
  cannon or a Talon raider threatening orbit takes guns away until it is dealt with.
- *The worlds (cross-game):* one list of six world types for the map, the ground and the base (agreed here; FOB
  Commander's steppe and burnt ground fold into the grass highlands and the fight's own scorch).

**What replaces the WATCHING meter and the viewers (agreed): nothing.** The meter is removed and no other meter takes its
place. The viewers, the acts for the cameras, the TV names and the network deal go; the roles stay, as loadouts. The
fleet overhead shows on the console as the arsenal, not as a score.

**Alone, from PLAY.** The operation's set-up as today (callsign, operation, difficulty, enemy), plus **the fleet
overhead**: small, medium or large (agreed), and (proposed) the world and the team you take, from the roster with its
gear. **No armory** (agreed): each mission's fleet is set at the start and grows by itself from mission to mission
through the operation; the operation's credits and ranks for buying strikes go. **Difficulty** (agreed) sets the enemy's
numbers and strains and, alone, the fleet you get; in the war the fleet is what you brought.

## 7. Decisions

30 November 2026, in this chat:
- **Who the player is:** "Gunner, Vanguards take few orders": still the gunner above first; troops take orders as
  today, and the Vanguard team takes a few broad ones, so a loss is never out of your hands. This ends today's rule that
  the Vanguards never take orders.
- **The orders:** go here, hold here, fall back, get the wounded out.
- **The feeling:** "Watching over them": protective and tense, their guardian with the fleet's guns.
- **The pillars:** all five as written.
- **The camera:** the gunner's high view stays the game, with brief cut-ins (a downed Vanguard's helmet camera, the
  demolition charge, the extraction).
- **The palette:** side colours on marks, rings, map icons and the interface only; the models in realistic colours.
- **The interface:** the gunner's console: the team and their orders, the arsenal on keys 1 to 5, the objective and time
  with the fleet overhead, the map; troops and field works open from the team panel.
- **The WATCHING meter:** "Nothing: just remove it." No meter replaces it; the satire only in the writing.
- **The Vanguards' lives:** downed, and can be brought out (a teammate, the medic, or carried to the extraction); killed
  while down or left behind, gone for good, the name on the memorial wall; the mission fails if the whole team is down.
- **The fleet as the arsenal:** each class its own fire. Always: your ship gun, on the flagship. Corvette: point
  defence, shooting down enemy drops and fliers over the squad. Frigate: missiles (airburst, guided strikes). Destroyer:
  the lance, one heavy precise hit. Cruiser: the main battery (barrages, walking fire). Carrier: strike craft (strafing,
  bombs, napalm, a drone escort). Transport: troop drops, supply, field works, the medevac for a downed Vanguard.
  Station: its platform's batteries. More of a class: more charges, faster reloads.
- **Alone from PLAY:** "Pick the fleet, no armory": the set-up picks the fleet overhead; each mission's fleet is set at
  the start or grows by itself mission to mission; no shopping between missions.
- **The arrival:** the drop from orbit: the fleet in orbit, pods away, through the cloud, into the gunner's view as the
  team lands; six to eight seconds, skippable; a one-line briefing over the area.
- **The result:** a short debrief over the battlefield (objective, each Vanguard by name and face, troops lost, enemy
  posts destroyed, the news line), then BACK TO THE MAP.
- **The enemies on the ground:** the Molt a tide that spreads, the Foundry building forward and shelling, the Talon
  raiding the weak point; "Yes as written, but the talon are an old fallen race hence their ability to compete. The
  Molt upgrade though mutation, and the Foundry are highly scitrific giving up boilagy for sillion." (cross-game)
- **The worlds:** "One list, fewer types": one list for every game, the near ones merged (steppe into grass, Mars into
  desert, ash dropped). The moon is a campaign world; Mars is not (cross-game).
- **The look as a whole:** "Yes, mark it agreed."
- **Difficulty without lives:** the enemy's numbers and strains, and alone the fleet you get. Not how long a downed
  member lasts, not friendly fire.
- **The troops:** "Two or three groups, simple orders": each takes broad orders like the Vanguards' (go here, hold,
  follow the team); drawn routes and formations go.
- **The enemies' own operations:** "Change the Molt's only": burning a hive's heart while the creep closes in, in place
  of the oil pump; the Foundry's cannon and the Talon's shield dome stay.

Ramzies' earlier calls that bind this game (22 to 29 November 2026): the player is the gunner in the ship above; the
Vanguards are five-person cyborg teams; publicity goes, the satire stays; sci-fi realism, "GTA V, not PlayStation 2";
30 to 144 frames a second; PCs and laptops, mouse and keyboard first, touch, controller-ready, not phones.

## 8. Open questions

1. **Alone: the world and the team.** Choose the world and which roster team goes in the set-up, or keep both rolled as
   today? (Proposed: both chosen, rolled by default.)
2. **How many troops** a transport carries, and how many groups at most (two or three agreed).
3. **The other objectives** (the nuke's launch site, the intel uplink, the citadel, the evacuation) against the lore and
   the war: which an enemy's posts on a world become (DIRECTION.md: "the enemy's own posts on the world, as the fortress
   and the bases to burn").
4. **Cross-game, for the hub:** the Vanguards' downed rule in every game; the enemies' look and lore everywhere; one list
   of six world types (FOB Commander's steppe and burnt ground); the ships' fire by class with the space battle's guide.
   *Settled in the hub, 30 November 2026: calls 1, 4, 6, 9, 10 and 11.*

## 9. Brief for the main developer

Build to the pillars and the look above. In this order:

1. **Publicity out of the ground fight** (DIRECTION.md item 3): the WATCHING meter and the viewers (`js/ground/main.js`,
   THE VIEWERS, `res.aud`), the acts' effects and the TV names, the network deal. Nothing takes the meter's place.
2. **The Vanguard team of five** (item 6): five members in one frame, roles as loadouts; the shared lives go; downed and
   brought out (teammate, medic, carried to the extraction), gone if left or killed while down, the memorial wall; the
   mission fails when all five are down; the four orders (go here, hold here, fall back, get the wounded out) on keys.
   The troops as two or three groups with broad orders (go here, hold, follow the team); drawn routes and formations
   go. Difficulty sets the enemy's numbers and strains (and alone, the fleet), no longer lives.
3. **The fleet overhead as the arsenal** (item 4): the classes' fire as listed in section 7, the ship gun always; the
   war's fleet at the landing decides it; alone, the set-up's small, medium or large fleet, growing mission to mission;
   the armory between missions goes; threats to orbit take guns away.
4. **The gunner's console** (new: to add to DIRECTION.md): only the team and orders, the arsenal on 1 to 5, objective,
   time and the fleet, the map; the radio as subtitles; sights on keys; troops and field works from the team panel;
   nothing only on hover, everything by touch too.
5. **The drop from orbit and the debrief** (item 8): the arrival from the fleet with the space battle's ship models,
   skippable, the one-line briefing; the debrief by name and face, then BACK TO THE MAP. Brief cut-ins (a downed
   Vanguard's helmet camera, the charge, the extraction) with it (new: to add to DIRECTION.md).
6. **Six world types, one list** (new: to add to DIRECTION.md, cross-game): grass (steppe folded in), desert (Mars
   folded in, a red variant), jungle, ice, moon, city; the moon a campaign world; ash not a world type. Each with its
   hour of day; weather later (item 22).
7. **The three enemies worked for realism** (item 11), each its way and its lore: the Molt's tide, creep and mutated
   strains, and their operation made burning a hive's heart (in place of the oil pump); the Foundry's engineered
   machines that build forward; the Talon's raiders with relic shields and bronze.

Don't: add any meter in the viewers' place; paint models in side colours; take control away in a cut-in; play at eye
level; put another game's names in the game; drop below 30 frames a second (the low setting keeps it there).

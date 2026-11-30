# The space battle (FLEET BATTLE): vision guide

Status: agreed 30 November 2026 · Chat: Vision guide: the space battle · Checked against DIRECTION.md, CAMPAIGN.md, SPACE.md on 29 November 2026; against the agreed war map and station guides on 30 November 2026

Built in 0.99 as FLEET BATTLE (the Federation against the Foundry, `js/space`, `js/modes/space.js`, docs/SPACE.md). SPACE.md
says *what* the battle does; this guide says how it should feel and look. The touchstone, in the user's words: "think
the Expanse series": hard, realistic science fiction, "no gravity magic".

## 1. In one breath

- **Alone, from PLAY:** pick a fleet and an enemy and fight a fleet battle in orbit over a world, in full 3D, in real time
  with pause.
- **In the war:** the fight for the sky: every time fleets meet over a world, or a fleet comes at a station. Win it and
  you can land.
- **The feeling:** *calm command, heavy iron.*

## 2. Pillars

1. **An admiral, not a pilot.** You command a fleet: orders, stances, formations, the pause. You never fly a ship.
   *You know it is there* when a battle is won by a few good orders given at the right moments, most of them paused.
2. **Weight and distance.** Big ships are slow and heavy and turn like it; the gap between fleets is a place; a shell
   takes seconds to cross it. *You know it is there* when you can watch a salvo crawl toward a turning destroyer and see
   it will miss, and when a cruiser's turn is something you plan for.
3. **Read at a glance, in 3D.** At any zoom you can tell whose a ship is, what it is, how hurt, which way it faces and how
   high it is. *You know it is there* when a paused screenshot reads to someone who has never played.
4. **Cripple, then kill.** Ships wear their damage: holed armour, dark turrets, dead engines, venting. Aiming at parts is
   the clever play, and you can see it worked. *You know it is there* when players aim at engines on purpose, and a lead
   ship drifting out of the line is the picture they remember.
5. **Every enemy wants a different fleet.** The Foundry's wall, the Molt's smoke and boarders, the Talon's shields and
   running. *You know it is there* when the fleet that beat the Foundry loses to the Molt.

## 3. What it is not

- **Not a flight game.** No cockpit, no flying one ship, no dogfight camera. The fighters are the carrier's, not yours.
- **Not space opera.** No gravity magic: no ships shaped like boats with a deck that is "up", no naval bridges or wings,
  no neon beams, no explosions that hang in space, no roar from a ship dying a hundred kilometres away.
- **Not a light show.** Restraint: a short flash, then wreckage. Busy in a battle's thick, never blinding.
- **Not full flight physics.** Ships are seen to fly by thrust, but orders work simply; you are not plotting burns.
- **Not sea battle in 2D.** Height is real: above, below and behind are places to be. But it is not a puzzle of axes: the
  world below is always "down".
- **Not a builder.** Nothing is built or mended in the battle; the station game builds stations, its yard the ships.
- **Not long.** Ten to fifteen minutes. A small battle in five.
- **Not the war map.** No economy, no clearance, no story inside it: it takes a fleet in and gives a fleet back.
- **Not publicity.** No viewers, no ratings, no footage. The satire stays in the writing: the news's one line at the end,
  never in the fight itself.

## 4. The look

- **Camera and framing** (agreed: ships close, icons far). An orbit camera, as SPACE.md has it, in three bands:
  - *Close* (one ship to a few fills the screen): the models, their turrets turning, damage, thruster puffs, lit
    windows. Marks only on what is selected or targeted. This is where the game is beautiful.
  - *Middle* (a squadron, **the default**): models still read as ships, with a small mark over each. The grid and drop
    lines at the selection's height.
  - *Far / tactical* (the whole field, or T): the marks take over, with heights and ranges, as a sensor view; orders
    still given here.
  The marks fade in with distance rather than being always on. The world below is always "down" and the camera never
  rolls, so 3D never loses its floor. The opening shot frames ships, not icons: behind and above our line, close enough
  to see our cruiser, the enemy as shapes against the world. F to focus, double click to follow; the camera eases, never
  snaps, and never moves by itself except at the arrival.
- **Light** (agreed: "whatever is more realistic"). One hard sun and nothing else: deep black shadows on the far side of
  every hull, light bounced up from the world below in its own colour (rust off a desert, white off ice), stars faint or
  gone when the sun or the world is in view. No fog, no ambient haze, no coloured fill. Where the fleets meet in the orbit
  decides the light: over the day side; at the terminator (the world half lit, the sun low and hard); or in the world's
  shadow, where hulls are lit only by the world's faint glow, city lights below, their own lights, drives and fire.
  Alone, the setup picks it (or "any"); in the campaign it falls where it falls. The sun's size and strength follow the
  world: big and white over a hot desert world, small and cold over an ice world. In shadow the marks and running lights
  carry readability; nothing is lit that the sun would not light.
- **Palette.** The models wear real materials; side colours are for marks, the interface, lights and shots.

  | Side | Hull | Lights, drive, radiators | Mark and interface | Note |
  |---|---|---|---|---|
  | The Federation (you) | realistic paint, light and mid greys (`#8a929a` to `#c9ced1`), darker seams, worn edges; **your livery as markings only**: bands, the ship's name and number, your emblem on the flanks | your livery's glow on running lights (default `#7fe9e0`); drive cyan-white | your glow, shifted when it falls near an enemy's colour (the war map's call) | today `#59e6d8` and gunmetal-black hulls |
  | The Foundry | red iron `#6e2a1e` to `#a53a26`, black slabs, rust as weathering | furnace orange `#ff7a3d`, amber lamps | `#ff6a4d` (the map's) | today `#ff7a3d` in the HUD |
  | The Talon *(to come)* | bronze and old patched plate: relic hulls (hub call 4) | violet shield glow `#b58cff` | `#b58cff` (the map's) | |
  | The Molt *(to come)* | chitin, bone, wet dark green-brown | sickly bioluminescence | `#ff9a3d` (the map's); told from the Foundry by shape | |
  | Interface, "act now" | | | yellow `#f5d547` | buttons and warnings only, never a side |

  Shots pale in their side's colour: ours cyan-white `#bff6ff`, the Foundry's amber `#ffb36b`. Radiators, any side, glow
  dull red as they heat after hard firing.
- **Materials and detail (the realism order).** Hard-surface PBR: painted plate over darker seams, panel lines, scanned
  metal and paint as detail, wear and scorch where ships work; emission only where there is light (windows, running
  lights, drives, vents, hot radiators). Matte, functional, believable at size: a 300 m cruiser has rows of windows a
  person could stand behind, hatches, thruster blocks, warning stencils. The far form (LOD) keeps the silhouette, the
  colour blocks and the running lights.
- **Scale and silhouette: what reads at a glance** (agreed). Side by shape as well as colour; class by one feature you
  can see from far. **No gravity magic**: every ship is built round a real drive.
  ![The shape language, agreed](img/space-battle/shape-language.svg)
  - *The Federation:* **thrust towers.** The drive at the stern is the floor: crew decks stacked across the ship toward
    it, like a tower lying on its side. An armoured bow; a long spine of tanks and machinery; guns all round the hull
    (top, belly, flanks), point-defence turrets at the corners; radiator panels that fold out; thruster blocks at bow
    and stern. No spin rings on warships, no bridge on top, no wings. Big ships tall and long, not flat.
  - *The Foundry:* **brutalist slabs with a real drive.** Flat-faced armour blocks, the thickest plate at the bow (the
    shape says where the armour is); no bridge, no windows, no crew; the drive and radiators glow furnace orange, vents
    along the flanks; blocks bolted on, rams and ploughs.
  - *The Talon (to come; hub call 4):* relic predators. Narrow, swept, forward prongs, shield fins glowing violet;
    small and fast; built in bronze and old patched plate, an old empire's ships still flying.
  - *The Molt (to come; hub call 10):* grown, not built. Ribbed, asymmetric, sacs and spines, trailing spore
    smoke.
  - *Each class:* corvette a short tower with a keel gun and point defence at its corners; frigate a longer tower with
    missile boxes on its flanks; destroyer long and lean, torpedo tubes in its armoured bow; cruiser the tallest tower,
    heavy turrets round its waist; carrier broad, hangar mouths along its flanks with wings leaving them; transport a
    stack of cargo and troop modules on a spine. The Foundry's to the same jobs in its own slabs (its spinal-gun Lancer
    and ploughed Breaker already have shapes of their own).
  - *Moving* (agreed: "a light touch"): orders work as today, but ships are seen to fly by thrust: they flip and burn to
    brake, drift a little after a hard turn, swing on thruster puffs, and the drive flares with acceleration.
- **The marks** (agreed). Each ship's mark is framed in its side's shape from the war map (a shield for you, a block for
  the Foundry, a blob for the Molt, a blade for the Talon), in the side's colour, with the class glyph inside and a health
  tick under it; the selected and the targeted brighter. Wings of craft: one mark with a count.
- **Effects** (agreed).
  - *Shells:* a small hot slug with a short streak, slow enough to follow across the gap; a bright muzzle flash and the
    gun's recoil. A miss flies on past; a hit sparks and leaves a glowing pit.
  - *Missiles:* each a hot point with a long thin drive plume; a salvo is a fan of light lines curving in. *Torpedoes:*
    bigger, brighter plumes, slower; a warning ring on the ship they are aimed at.
  - *Point defence:* streams of tracer reaching out; a missile it kills pops in a small flash.
  - *Shields:* ours a clear pale skin that flares across the hull section that was hit, so you see it work and see it
    drop; the Talon's a full violet bubble that ripples and thins as it drains; its generator's part going dark drops it.
  - *Damage:* armour scorched, holed and glowing at the edges where it is worn through; a part knocked out goes dark (a
    turret stops turning, a drive's glow dies and the ship drifts); breaches vent white jets that freeze and fade; lights
    flicker on a ship badly hurt; fire only where there is air, brief, behind holes.
  - *Death:* big ships die in stages: blasts along the hull, a short white flash at the reactor, then the hull breaks
    along its seams into two or three great pieces that keep the way they were going, tumbling slowly, venting. Small
    ships flash and scatter. No long fireball.
  - *Craft:* fighters and bombers as tiny ships with drive points and short trails.
- **The field** (agreed: "whatever is most realistic"). Orbit is mostly empty: no asteroid fields, no nebulae. The world
  below, its moons where it has them (far off, lit by the same sun), and the traffic of a world that is lived on: a few
  satellites, a navigation beacon, the station if there is one. Today's wrecks stay for the rest of the fight; their
  small debris spreads and fades. Older wrecks only where a world has been fought over (in a campaign, what its last
  battles left).
- **Interface** (agreed, as drawn). Laptop first (1366 × 768 up), touch as well, nothing only on hover; the menu's type
  (Chakra Petch, Share Tech Mono).
  ![The HUD, agreed](img/space-battle/hud-layout.svg)
  - Top strip: the battle's name (BATTLE AT KESSA), both sides' strength as bars, the clock, pause and speed, MENU.
  - Left: your fleet, one row per ship (class glyph, name, hull and shield bars, a part down as an icon); click to select,
    double click to focus. Under it, a short feed of callouts: "Engines down on the Bastion", "Torpedoes away".
  - Right, when an enemy is targeted: **its schematic**, the ship from the side with its parts lit, each part a button
    (aim at the engines). The station's own panel here when it is yours and selected (below).
  - Bottom: the selection card, grouped: ORDERS (move, attack, hold, escort), STANCE, FORMATION, then the class
    **abilities as big round buttons with a cooldown ring** and their key.
  - PAUSED is unmistakable: the frame tints, the clock blinks.
- **References, in words** (never their names in the game): the realist space TV series (the touchstone: ships built
  round their drives, flip-and-burn, slow slugs, point-defence streams, torpedoes on long plumes, venting, sound through
  the hull, no fireballs); the 3D fleet battles of the space strategy game with the sensors view and the move disc, for
  calm, scale and slow giants; Empire at War's space battles, for hardpoints to aim at, a few classes with jobs and the
  station in the fight.
- **Today against the target.**
  ![The battle today](../../test/shots/space-battle.png)
  ![The PLAY picture: a Foundry cruiser](../../assets/menu/play-space.jpg)
  ![Today's ships in silhouette, side and top, to scale](img/space-battle/today-silhouettes.png)
  ![Today's Federation](img/space-battle/today-federation.png) ![Today's Foundry](img/space-battle/today-foundry.png)
  ![Today's craft](img/space-battle/today-craft.png)
  - *On vision:* the world below and its sun; PBR hulls with lit windows and engine glow; turrets that turn to aim;
    shells you can see crossing the gap; missile trails and point-defence tracers; shields that flare when hit; ships
    that break up; the grid, drop lines, range rings and the move disc; parts to aim at; pause; the Foundry's red iron
    and furnace orange; the Lancer's spinal gun and the Breaker's plough.
  - *Off:* the Federation's ships are naval lozenges (a deck that is "up"), and both sides' big ships share one
    eight-cornered hull, so from afar only colour tells them apart; the Federation's hulls are near-black with cyan
    lights, not painted grey with livery markings, and ignore the livery; at the opening zoom ships are a few pixels and
    the square marks are the picture; ships slide along their facing with no flip, drift or thrusters; missiles have
    short trails, not plumes; damage is a darkening of the hull, not holes, dark parts or venting; debris is grey boxes;
    no sound beyond clicks; the orders are one long row of identical buttons; the start is a text line and the end a
    plain modal; the light is one fixed set-up, not where in the orbit the fight is; the PLAY picture's Foundry cruiser
    reads as a patchwork of red boxes more than brutalist armour.

## 5. Sound and pace

- **A minute of play.** The first minute is the approach: the gap closes, you pause, set stances, send the flank. Then
  the lines meet and it is busy: salvos, interceptions, wings launching; you pause to aim at parts and use abilities.
  The last minutes are the break: a crippled ship drifts, the line folds, you finish it or pull back. 1× to 4×; the
  approach is where 4× is for.
- **What you hear** (agreed: through the hull). Space is silent, so you hear what the flagship feels and its sensors
  report: a low hum under everything; our heavy guns as a deep thud through the hull, felt more than heard; shells
  passing close as a sensor's rising hiss; point defence as a fast buzz; a lock tone and a warning chirp for torpedoes
  coming; hull hits as dull metal clangs; a reactor going as a long low boom with crackle. Nothing a camera could not
  have "felt": a ship dying far off is a sensor report, not a roar. Music low and percussive, rising as the lines meet,
  falling away after. In the tactical view the guns fade and the sensor room's quiet takes over.
- **Voices** (agreed): short, plain callouts from your captains: "Engines hit", "Torpedoes away", "Shields down",
  "Target destroyed". Not chatter.
- **Feedback for good play.** A part destroyed: a distinct clunk, its glow dying, a callout naming it. Hits on thin armour
  (flank, rear, belly) spark brighter than hits on the bow. A torpedo through the point defence: a deep blow you feel.
  The debrief says what you did well ("You crippled 2 ships before killing them").

## 6. How it connects

- **Its list in DIRECTION.md.** It has none yet: DIRECTION's lists stop at the war room, the ground fight, FOB Commander
  and the station. Proposed (new: to add to DIRECTION.md): *The space battle. Alone: a skirmish, fleet against fleet,
  over a world of your choosing (built, 0.99). Takes: both fleets as they are on the map (their ships and the damage
  they carry), the world, the station there (its guns, hangars, point defence, shields, squadron and hull, as built in
  the station game), the transports with the troops and Vanguards aboard, the war's difficulty, the classes clearance
  allows. Gives: what is left of each fleet, each ship's damage (mended at a station), orbit held or lost (orbit held
  lets the landing), what the fight did to the station, the transports alive (who can land). Not played: resolved by
  its numbers (js/space/resolve.js).*
- **Arriving** (this guide's; agreed: on a hard burn). From the war map's battle panel, FIGHT IT (the map's moment):
  the battle opens with both fleets arriving flipped, decelerating into orbit on long drive plumes pointed at the enemy,
  then swinging round to face it: four or five seconds that show every ship's drive and shape. The camera behind our
  line, the same world below that was on the map. Then paused, with a one-line briefing over the field: *BATTLE AT
  KESSA. A Foundry picket: 3 ships. No station. Hold orbit to land.* Unpause to fight. Alone, the same over the world
  chosen.
- **Leaving** (agreed: hold, then a debrief). When it ends, the camera holds on the field a few seconds (the last wreck
  turning), then this game's short debrief: who won, ships lost each side by class, ships hurt and which parts, the
  transports and who was aboard, what you did well, the news's one line. In a campaign: BACK TO THE MAP, straight to the
  paused map with the changes shown on it (the war map's agreed return: no card there). Alone: FIGHT AGAIN, a new setup,
  MAIN MENU. Pulling back: the ships turn away and burn hard while the jump drives spin up with a count; each jumps with
  a short flash when its drive is ready; what is still there when the count ends is left behind.
- **The shared things here.**
  - *The Federation:* your livery as markings on realistic grey hulls (bands, names and numbers, the emblem), your glow
    on running lights and marks, as the station's guide has it for the station. One model for one ship: the same ships
    on the war map (small) and in the station's yard and drydock.
  - *The Foundry:* the same red iron and furnace orange as its posts on the ground (`tools/blender/enemy.py`).
  - *The Molt and the Talon* (to come): this game's proposals are in section 4; their looks are settled once for every
    game in the hub.
  - *The station* (agreed seam with the station's guide). The station's guide owns what the station is (shapes and
    materials as built, rings turning, zero g except what spins), the warning before and the mending after. This guide
    owns the fight and how any hull is hit (scorch, holes, dark parts, venting, breaking up), so a station hit here looks
    hit as a ship does, and the station game opens on that damage. In the fight the station is a huge ship that cannot
    move, and **you command it** (agreed): aim its guns at targets and their parts, move its power between guns and
    shields, launch its squadron; its parts are what was built, each one the enemy can aim at. A raid on a station played
    alone opens the space battle with just the station, its squadron and its satellites against the raiders. Its type
    shows in the fight as the station's guide builds it (a Fortress's gun decks and shield, a Shipyard's slip, a
    Harbour's docking ring). The capital ship ("a battleship later" in SPACE.md) is a Shipyard's level-5 work, in this
    guide's language: the biggest thrust tower.
  - *The Vanguards:* aboard the transports; the transport carries the team's badge, and the debrief names them if it is
    hurt or lost. Cross-game proposal: a transport lost loses its troops, but the Vanguards get a chance in pods (their
    lives matter more); later, a Vanguard team aboard a ship fights off Molt boarders.
  - *Settled in the hub* (call 1): your side's mark is your livery's glow in every game, the ground fight included.
- **Alone from PLAY.** Today: the enemy, how big, your fleet (ready-made or your own within a budget), how hard, the world
  below. To add: where in the orbit (day side, terminator, shadow, any); the station (none, yours, theirs) once the
  station is in the fight; a station raid; set battles later, as SPACE.md says.

## 7. Decisions

From the docs, already settled (29 November 2026):
- A playable space battle, the fourth game; real time with pause; Empire at War's space battles as the model.
- Full 3D movement, as in Homeworld; the move disc and height grid.
- Each side protects itself its own way: our light shields over armour, the Foundry all armour, the Talon strong
  shields, the Molt nothing but spore smoke and boarders.
- PCs and laptops, mouse and keyboard first, touch as well, a controller later; not phones.

In this chat:
- **29 November 2026, the feeling:** *calm command, heavy iron*: an admiral over slow giants, a few good orders, heavy
  ships grinding it out.
- **29 November 2026, the pillars:** the five in section 2, as written.
- **29 November 2026, the camera:** ships close, icons far. The game opens close enough to see ships as ships, with small
  marks over them; icons take over only zoomed right out or in the tactical view.
- **30 November 2026, the Federation's ships:** "a more realistic style that doesn't have gravity magic"; "think the
  Expanse series". Thrust towers built round the drive, decks stacked toward it, guns all round, radiators; no spin
  rings, no naval bridge.
- **30 November 2026, how ships move:** "a light touch of both": orders as today, but ships flip and burn to brake, drift
  a little after a hard turn and puff thrusters.
- **30 November 2026, the Foundry's ships:** brutalist slabs, the thickest plate at the bow, built round a real drive,
  radiators and vents in furnace orange; no bridge, no windows.
- **30 November 2026, the Talon and the Molt:** the proposals in section 4 stand as this game's proposal to the hub.
- **30 November 2026, weapons and damage:** slugs you can follow; missiles and torpedoes with long bright drive plumes;
  damage and death in realist restraint (holes, dark parts, venting, a short flash, wrecks that stay); our light shields
  as a clear skin that flares where hit.
- **30 November 2026, the HUD:** the layout in section 4 (top strip; fleet and callouts left; the target's schematic with
  its parts as buttons right; orders, stance and formation grouped along the bottom; abilities as big round buttons
  with a cooldown ring and their key).
- **30 November 2026, the light and the field:** "how the expanse series might do it, whatever is more realistic";
  "whatever is most realistic". One hard sun, the light set by where in the orbit the fleets meet (day side, terminator
  or the world's shadow); an empty orbit with moons, satellites and beacons; wrecks that keep drifting.
- **30 November 2026, sound:** through the hull, as the flagship feels it and its sensors report it; short plain
  callouts from your captains.
- **30 November 2026, arriving and leaving:** fleets arrive on a hard burn, flipped and decelerating, then a paused
  one-line briefing; at the end the camera holds on the field, then this game's short debrief, then straight to the map.
- **30 November 2026, the livery:** markings only, as on the station: realistic grey hulls with your bands, names and
  emblem; your glow on running lights.
- **30 November 2026, the station in the fight:** "yes, all of it": you command its guns, its power between guns and
  shields, and its squadron; a raid on a station alone is a space battle of the station against the raiders.
- **30 November 2026, the marks:** framed in the war map's side shapes (shield, block, blob, blade), class glyph inside.
- **30 November 2026, the brief's order:** camera and marks, the HUD and sound first; then the ships, effects, movement,
  light, arrival and debrief; then the station and the other enemies with the campaign.
- **30 November 2026, wrecks as cover:** left open for now; a look only until the rules try it.
- **30 November 2026, the pillars and the look are right; the guide is agreed** (the user: "Yes, mark it agreed").

## 8. Open questions

1. **Wrecks as cover.** Should big wrecks stop shells and block missiles? A rule for SPACE.md, not a look; left open
   (30 November) for the main developer chat to try later.
2. **The classes' final forms.** The shape language is agreed; each ship's exact form is to be reviewed from Blender
   renders before the models are final.
3. *Settled in the hub, 30 November 2026:* your side's mark colour (call 1: the livery's glow), the Vanguards' pods
   (call 9: adopted), the Talon's and the Molt's looks (calls 4 and 10). Still open there: satellites.

## 9. Brief for the main developer

Agreed 30 November 2026. In order; each tagged with its place in DIRECTION.md or CAMPAIGN.md.

**Do, first:**
1. **Camera and marks** (new: to add to DIRECTION.md, the space battle's polish after CAMPAIGN.md step 1): open at the
   middle band, ships readable as ships; marks that fade in with distance; marks framed in the side shapes (shield,
   block, blob, blade) with the class glyph and a health tick; your side's colour from the livery's glow, shifted when
   near an enemy's (the war map's rule).
2. **The HUD as drawn** (`img/space-battle/hud-layout.svg`; new): orders, stance, formation and abilities in groups;
   abilities as round buttons with cooldown rings and keys; the target's schematic with its parts as buttons; the
   callout feed; PAUSED unmistakable. The start's text line becomes the paused one-line briefing.
3. **Sound** (CAMPAIGN.md step 1, "still to do: sound"): through the hull, as section 5; the captains' callouts; music
   that rises as the lines meet.
4. **The ships remodelled** in `tools/blender/space.py`, to the same frames and part positions in `js/space/config.js`
   (`img/space-battle/shape-language.svg`; renders reviewed with the user before they are final): the Federation as
   thrust towers (new: to add to DIRECTION.md), realistic grey paint with the livery as bands, names and emblem; the
   Foundry as brutalist slabs with a real drive and furnace-orange radiators (DIRECTION 11, the enemies worked harder
   for sci-fi realism).
5. **Effects** (DIRECTION 22, list item 10, weapon fire and explosions): slugs with a muzzle flash and recoil; missiles
   and torpedoes on long drive plumes; the torpedo warning ring; our shield as a skin on the section hit; damage as
   holes, dark parts and venting; big ships dying in stages and breaking into great pieces that drift on (no boxes).
6. **Movement, a light touch** (new: to add to SPACE.md): the flip and burn to brake, drift after a hard turn, thruster
   puffs, the drive flaring with thrust. Orders and the rules' numbers unchanged.
7. **Light and field** (DIRECTION 16, the graphics audit): the light by where in the orbit (day side, terminator,
   shadow; a setup choice alone), the sun by the world, moons, a few satellites and a beacon, today's wrecks staying.
8. **Arriving and leaving** (DIRECTION 8, mission menus; CAMPAIGN.md step 2's hand-off): the arrival on a hard burn and
   the paused briefing; the hold on the field and the debrief; the pull-back burn and jumps.

**Then, with the campaign's steps:**
9. **The station in the fight** (CAMPAIGN.md step 3; DIRECTION 4): the station's own model, fixed, huge, its parts as
   targets; its guns, power and squadron commanded from a panel; a station raid alone.
10. **The Molt and the Talon** (CAMPAIGN.md step 5; DIRECTION 11): to the hub's agreed looks.

**Throughout:** 30 to 144 frames a second with 50 ships, their plumes and hundreds of shots (DIRECTION 15).

**Don't:** fly a ship or move the camera by itself after the arrival; neon beams, long fireballs or sound a camera could
not feel; naval bridges, wings, decks that are "up" or spin rings on warships; whole hulls in the livery; marks covering
ships at close zoom; full flight physics that makes orders hard; satire inside the fight (the news's one line at the end
only); asteroid fields or nebulae.

**To add to SPACE.md** (new): the look's touchstone ("think the Expanse series", no gravity magic); the light
touch of thrust in how ships move; the light by orbit position; sound through the hull and the callouts; the arrival on a burn; the station
commanded in the fight; the station raid alone.

# The war map (the Galactic Campaign): vision guide

Status: agreed 30 November 2026 · Chat: Vision guide: the war map · Checked against DIRECTION.md, CAMPAIGN.md on 29 November 2026

The new map (CAMPAIGN.md) is not built; the old turn-based war room in `js/galaxy` is being replaced beside it. This guide
is for the new map. Where it says "today" it means the old war room, which is what the new one replaces.

## 1. In one breath

- **Alone, from PLAY:** the campaign itself: a galaxy that moves while you watch, where you build up worlds, send fleets
  down the lanes and take the enemy capitals.
- **In the war:** the whole of it. Every other game is a door off this map, and every one leads back to it.
- **The feeling:** *in command of a moving war.*

## 2. Pillars

Agreed 30 November 2026 (1 to 3 as drafted; 4 and 5 the user's).

1. **The war moves while you watch.** Real time with pause: fleets visibly travel the lanes, days tick, money comes in.
   *You know it is there* when, half a minute after the map opens, something has moved and something is coming.
2. **Always an obvious next move.** The map says what is coming and when: every threat has a countdown and a target,
   every finished build and waiting battle is in one list. *You know it is there* when a new player can say what to do
   next without opening a panel.
3. **Every battle is a door.** A fight on the map is a real game you can walk into, or a resolve you trust; the choice is
   one clear panel; you come back to the map and see what your fight changed. *You know it is there* when players pick
   "fight it" because they want to, not because the resolve is bad.
4. **Yours to lose.** What you built and who you sent are yours, and you can see them. Every world you hold is a place
   you made: its station, its base, its yard, on the map (the station in orbit, the base's lights on the surface) and in
   its panel. Every Vanguard is someone: each team a badge you can follow, names and faces in the panels, wounds with
   days to mend, the dead on the memorial wall. Losing either hurts because you can see what was there. *You know it is
   there* when a player can say what each of their worlds is for, and sends a fleet to bring a team out rather than let
   the fight resolve.
5. **Each enemy plays its own way.** The Molt spread along the lanes, the Foundry push slow and heavy, the Talon strike
   and vanish: you can tell which enemy it is from how it moves before you read a name. *You know it is there* when a
   player plans differently against each.

**Two rules that are not pillars** (the user, 30 November 2026):
- **A game board first.** Owner, fleets, threats and fog read in three seconds; the room and the hologram give the mood
  and never get in the way. Where they clash, readability wins.
- **Two voices.** Your staff tells you the plain truth; the news ticker and High Command tell everyone a story. Every fact
  in the spin is also somewhere plain; nothing on screen is a rating, a sponsor or a viewer count.

## 3. What it is not

- **Not a board game.** No rounds, no one action a front, no END ROUND. Time runs; you pause to think.
- **Not a spreadsheet.** No offices, no three products, no market. A number is on screen only if it changes a choice.
- **Not a 4X.** No tech tree screen, diplomacy or population: clearance is a five-step ladder, credits the only money.
- **Not where the fights happen.** No card battles or watched dice on the map; the map shows a clash as a marker and
  hands it to the game that owns it, or resolves it.
- **Not the posts' own screens.** The world panel shows a base's slots and a station's level, not their editors; laying
  out a base is FOB Commander's, fitting a station is the station's.
- **Not satire machinery, not a cartoon.** Gritty and sardonic, sci-fi realism: no bouncing icons, no mascot.
- **Not too big to finish.** A small map in an evening; the map is sized so you can hold it in your head.

## 4. The look

**The blend (agreed):** the map is the hologram on the war room's table, zoomed until it fills the screen. Zoomed all the
way out you are standing at the table (its lit rim at the edge of the view, the dark room beyond, no officers in view);
zoomed in it is all star chart, and a single world is a real, lit planet with its station and fleets in orbit. The
realism is in what is projected (planets, ships, the galaxy's light); the hologram is the frame (its edge, its scan of
the fog, its glow). **A game board first:** where the mood and the reading clash, the reading wins.

- **Camera and framing.** Tilted, from above and behind your lines (as today, about 45 to 50 degrees), turnable;
  zoom from the whole galaxy down to one system. The whole small map fits one laptop screen at the widest zoom.
  Double-click a world to swoop to it; the camera never cuts on its own except to a battle that is waiting.
- **Light and time of day.** The war room's dark. The map lit from within: the galaxy's glow, each system's sun lighting
  its world, the hologram's soft emission. No day and night. **Red alert:** while a world of yours is under attack, the
  room's light and the table's rim dim to red, like a ship's alert (agreed).
- **Palette by side** (today's values, from `js/galaxy/config.js` and the war room that stood behind the menu until 0.99):

  | | Colour | Hex | Note |
  |---|---|---|---|
  | You (the Federation) | your livery's glow | default `#7fe9e0` | shifted on the map when near an enemy's (below) |
  | The Molt | amber-orange | `#ff9a3d` | near the Foundry's red: told apart by shape |
  | The Foundry | red | `#ff6a4d` | |
  | The Talon | violet | `#b58cff` | |
  | Unclaimed | dim grey | `#8b95a3` (today's lanes) | |
  | Fog | unlit, near black, faint static | | |
  | Interface, "act now" | yellow | `#f5d547` | buttons and warnings only, never a side |

  Two clashes, settled for the map: the Molt and the Foundry are near each other on a small marker, so **each side has
  its own marker shape** (a shield for you, a blob for the Molt, a block for the Foundry, a blade for the Talon; the
  colours stay). And two of the five ready-made liveries glow in an enemy's colour (Crimson Meridian `#ff6a4a` is the
  Foundry's red; Sable & Lantern `#ffb020` is nearly the Molt's), so **the map shifts your glow to the nearest safe
  colour when it falls too near an enemy's**. Both proposed to the other games in section 6.
- **Materials and detail (the realism order).** Worlds as lit spheres with their biome's surface (the ground fight's
  worlds: jungle, city, desert, snow and the rest), cloud and an atmosphere's rim. Fleets as small copies of the space
  battle's own ships; stations as the station's model; a base as a lit patch on the world's surface. Lanes as thin light.
  The hologram's frame (rim, scanlines, flicker) is light and subtle.
- **Scale and silhouette: what reads at a glance.** A world's owner (a ring in their colour); what is in orbit (a station
  pip with its level, a fleet's ship with a count); what is on the ground (a base pip); fleets moving (a ship on the lane
  with a short trail); **incoming threats** (the enemy's line drawn ahead of its fleet along the lane to the target, a
  countdown chip "3d" in the enemy's colour, the target's ring pulsing); **a battle waiting** (a crossed marker at the
  world, the only thing on the map that throbs); **fog** (worlds you cannot see drawn as dim outlines with what you
  last saw, faded; an intel warning as a dashed line with a question mark). The Vanguards: a five-pip team badge on the
  fleet or ship that carries them.
- **Each enemy's way of war, seen on the map.** The Molt creep: infestation spreading along the lanes from their worlds.
  The Foundry push: slow, heavy fleet markers and fortress worlds. The Talon strike: fast streaks that hit and are gone.
- **Effects.** A world changing hands: its ring's colour washes round it. Bombardment from orbit: flicker on the
  surface. Arrival: a small flash at the lane's end. Fleets lost: a mark left on the lane for a few days (to try).
- **Interface** (layout agreed; sketch: `img/war-map/layout.svg`). Laptop first (1366 × 768 up), touch as well,
  nothing only on hover.

  ![The map screen and the battle panel](img/war-map/layout.svg)
  - Top strip: your crest, credits and income a day, fleet cap, clearance, the date, and the clock: pause, 1×, 2×, 4×.
  - Left: **what's coming**, one list in time order (threats with countdowns, battles waiting, builds done, a team ready);
    click to fly there.
  - Right: **the world panel** when a world is selected (below).
  - Bottom: **the news ticker** (the story) along the edge; never the only place a fact appears.
  - Centre, with the map paused and dimmed: **the battle panel** when a fight waits (below).
  - Type: the menu's (Chakra Petch for heads, Share Tech Mono for figures).
- **The world panel.** Header: name, owner's crest, type, size, bonus, income. A live view of the world turning, its
  station and fleets in orbit. Two halves: **ORBIT** (the station's level, its yard's queue, OPEN THE STATION) and
  **GROUND** (the slots as a row of tiles, what is building with days left, OPEN THE BASE). Below: fleets and Vanguards
  here. Every action on a key. The map slides so the panel never covers the world.
- **The battle panel** (agreed). The map paused and dimmed, and behind the panel **the world itself, turning, with both
  fleets in orbit**, so the battle feels about to start there. One line from High Command at the top (the story); then
  the facts: **BATTLE AT KESSA**, both sides' forces as their ships with counts, the station if there is one, the odds
  if resolved as a plain bar ("likely win, heavy losses"). Three buttons: **FIGHT IT** (the primary, yellow), **RESOLVE**, **PULL BACK** with its cost shown. A landing
  is the same panel: **LANDING AT KESSA**, who goes down (troops, a Vanguard team), the fleet overhead listed as the
  gunner's guns. A base attacked: **HOLD THE BASE**, RESOLVE.
- **References, in words** (never their names in the game): Empire at War's galaxy map (planets on lanes, the planet's
  panel, the battle waiting to be fought or resolved); the briefing table of a film's command deck, a dark room round a
  lit galaxy; the calm of pause-and-order space games (a sensor view that is clean lines on black); a grand strategy
  map's owner colours; the old wartime newsreel, spun cheerfully, for the ticker.
- **Today against the target.**
  ![Today's war room](img/war-map/today-war-room.jpg)
  ![A system selected today](img/war-map/today-system-panel.jpg)
  - *On vision:* the tilted 3D disc with lit worlds, lanes and the galaxy's glow (`js/galaxy/view_gl.js`); each side's
    colour and its own little ship; a board you can turn and zoom; the live war room behind the menu
    (`js/core/warroom.js` until 0.99), a dark command deck round a holo-table, which is the atmosphere this guide builds on.
  - *Off:* rounds and END ROUND; eight offices along the bottom, two of them publicity and ratings; three products and
    a market; well over a hundred systems in rings with lanes crossing everywhere, so nothing reads; worlds as tiny dots;
    three fronts as slices of a pie; the selected world drawn flat in 2D; card battles; a hint bar that takes a third
    of the screen; the opening text sells the war as a show ("look good doing it", the Vanguards as "the stars of the
    evening broadcast"): the contractor is right, the publicity is not.

## 5. Sound and pace

- **A minute of play.** Calm with pressure building. At 1× a day passes every few seconds (CAMPAIGN.md); a hop down a
  lane is one to three days. Most of a minute is reading and ordering: queue a frigate, send a fleet, glance at the
  countdowns. Then something forces a choice: a warning, a battle. **The map pauses by itself only for a battle
  waiting**; everything else (a fleet sighted, a world lost, a Vanguard downed) goes into the list and the ticker. **The
  clock keeps running while a world's panel is open**, as in Empire at War: you pause when you want to think.
- **What you hear.** The war room: a low hum, consoles, distant radio chatter. Music that sits back and rises as threats
  close in. A soft tick for each day (switchable). A clear sting for a warning; a heavy alarm for a battle waiting.
  A short chime with the ticker's headline (a voice to try later).
- **Feedback for good play.** A world taken: the colour wash and a chord; the ticker crowing. A battle played and won
  better than the resolve would have: its entry in the list says so ("resolved, this would have cost 4 ships; you lost
  1").

## 6. How it connects

- **Its list in DIRECTION.md.** Out of date: it still says "fronts, fleets, the three products, rounds". Proposed in its
  place (new: to add to DIRECTION.md): *Alone it is the campaign: worlds on lanes in real time with pause, credits and
  the fleet cap, fleets and Vanguard teams, clearance; won by taking the enemy capitals, lost with your own. Takes: from
  each game, its result (fleets and stations from the space battle, the ground's owner from the ground fight and FOB
  Commander's wave, ships from the station's yard, troops from the base). Gives: every fight to the game that owns it,
  or a resolve. Earns for CAREER.* **Cross-game, for the hub** (the user, 30 November 2026: leave it to the hub):
  DIRECTION says every game earns command credits for the STORE; CAMPAIGN.md says the STORE becomes the Vanguards'
  armoury, bought with the war's credits. One currency or two? *(Settled, hub call 3: inside a campaign, the war's
  credits only; command credits live outside campaigns.)*
- **Arriving and leaving.** The doorways out are each owned by the game you arrive in; this map owns the moment before
  (the battle panel) and the return.
  - *Going in:* the map pauses; the camera swoops to the world; the battle panel, with the world turning behind it; on
    FIGHT IT the other game's own briefing takes over.
  - *Coming back (this guide's; agreed):* **straight back to the map, the changes shown on it**, still paused. No result
    card: the world's ring washes to its new owner if it changed, a station's level or a base's state changes on the
    world, ships lost come off the fleet's count, and the result goes into the what's-coming list in plain words (who
    won, what each side lost, Vanguards hurt or lost by name, how it went against the resolve) while the ticker spins it.
  - *A post opened from a world's panel* (the station, the base) goes and comes back the same way; the map is paused
    while you are in it, and the post keeps running at its slower rate when you are not (rule 5).
- **The main menu** (agreed: kept apart). The menu's war room is mood only; the map is its own screen, reached from
  CONTINUE without a camera move into the table. They share a world (a dark command deck round a lit galaxy), not a
  shot.
- **The shared things here.** *The Federation:* your crest on your capital, your glow on your worlds and lanes, your
  ships the space battle's. *The Molt, the Foundry, the Talon:* each one's way of war shown on the map (section 4); their
  markers and ships the same models as in the space battle. *The Vanguards:* a team badge on the map; names and faces in
  the world panel, the landing panel and the list's results; the dead on the memorial wall.
  *High Command and the news* (agreed, layered): your command is a contractor (the livery's company: Helix Dynamics and
  the rest); High Command is the Federation's brass you report to; the news sells the whole war to the public.
  **Cross-game proposals** (adopted by the hub, 30 November 2026: calls 6 to 8): one ship model for one ship, map and space battle alike;
  each side told apart by shape as well as colour wherever sides are marked (the user chose shapes over recolouring the
  Molt); a livery whose glow falls near an enemy's colour is shifted wherever it marks your side in a fight.
- **Alone from PLAY.** It is the campaign: map size (small, medium, large), which enemies (one, two or three), the
  difficulty, how strong your posts start; your command's name and capital optional, with good defaults.

## 7. Decisions

- **29 November 2026: the look is the blend.** The war room's table zoomed until it fills the screen: real lit planets,
  ships and nebulae inside the hologram; the table's rim and the dark room at the edge when zoomed out; fog as dim
  outlines. (Chosen over a pure holo-table and a pure star chart.)
- **29 November 2026: the feeling is "in command of a moving war."**
- **29 November 2026: pillars 1 to 3 agreed as they stand** (the war moves while you watch; always an obvious next move;
  every battle is a door).
- **30 November 2026: "read at a glance" and "two voices" are rules, not pillars.** Readability first is a rule of the
  look; the plain fact beside the spin is a rule of the satire.
- **30 November 2026: two pillars added:** "your worlds are yours" and "every life counts", merged into one (*yours to
  lose*); and *each enemy plays its own way*. Five pillars in all.
- **30 November 2026: sides are told apart by shape, colours kept.** Each side its own marker shape on the map (proposed:
  a shield for you, a blob for the Molt, a block for the Foundry, a blade for the Talon); the enemies' colours stay as
  they are. (A move of the Molt to green was offered and not taken.)
- **30 November 2026: your colour shifts when it clashes.** The map uses your livery's glow unless it is too near an
  enemy's colour; then it nudges it to the nearest safe colour.
- **30 November 2026: the room shows only when zoomed out.** Zoomed all the way out: the table's lit rim and the dark
  room past it. Zoomed in: all star chart. No officers in view on the map.
- **30 November 2026: the map screen as sketched** (`img/war-map/layout.svg`): what's coming on the left, the world
  panel on the right, the ticker along the bottom, the clock at the top.
- **30 November 2026: the battle panel as sketched, with the world shown too**: the world turning behind the panel with
  both fleets in orbit.
- **30 November 2026: the clock keeps running while a panel is open**; only pausing, or a battle waiting, stops it.
- **30 November 2026: only a battle waiting pauses the map by itself.** Fleets sighted, worlds lost and Vanguards downed
  go to the list and the ticker.
- **30 November 2026: High Command is layered.** Your command is a contractor; High Command is the Federation's brass you
  report to; the news sells the war to the public.
- **30 November 2026: the main menu and the map are kept apart.** The menu's war room is mood only; no camera dive into
  the table.
- **30 November 2026: coming back is straight to the map, changes shown.** No result card or debrief screen: the map
  shows what changed, the list says it plainly, the ticker spins it.
- **30 November 2026: one currency or two is left to the hub** (cross-game).
- **30 November 2026: pillars 4 and 5 worded as they stand** ("both right").
- **30 November 2026: red alert.** The room's light and the table's rim dim to red while a world of yours is under
  attack.
- **30 November 2026: the pillars and the look are right; the guide is agreed** (the user: "Yes, mark it agreed").

## 8. Open questions

For the user, most important first.

1. ~~One currency or two~~ *settled in the hub (call 3): inside a campaign, the war's credits only, the Vanguards'
   gear included; command credits live outside campaigns.*
2. ~~The marker shapes and the livery shift~~ *adopted for every game (hub calls 1, 6 and 7).*
3. Small things to try in play rather than decide now: a mark left on a lane where a fleet died; a voice with the
   ticker's headline.

## 9. Brief for the main developer

Build to the five pillars and the two rules (a game board first; the plain fact beside the spin). In order:

1. **The board** (item 4): the war room's table zoomed to fill the screen. Tilted, turnable 3D, small map first (about
   12 systems); worlds as lit planets in their biome, lanes as thin light, owner rings plus each side's marker shape
   (shield, blob, block, blade); fog as dim outlines of what was last seen; the table's rim and the dark room only at
   the widest zoom. Start from `js/galaxy/view_gl.js`'s camera and light; leave behind the rings of systems, the fronts
   as slices, the offices.
2. **The clock and what's coming** (item 4): pause, 1×, 2×, 4× on the top strip and on keys; the clock runs while
   panels are open and stops by itself only for a battle waiting. Every enemy fleet bound for a world drawn ahead along
   its lane with a countdown; one list on the left in time order, click to fly there.
3. **The battle panel** (items 4 and 8; `img/war-map/layout.svg`): pause, swoop, the world turning behind with both
   fleets in orbit; High Command's line, both forces, the odds if resolved, FIGHT IT / RESOLVE / PULL BACK with the cost
   in plain words. The landing and the base attacked use the same panel.
4. **Coming back** (item 4): straight to the paused map with the changes shown on the world; the result in plain words
   in the list (who won, losses, Vanguards by name, against the resolve); the ticker spins it. No result card.
5. **The world panel** (item 8): ORBIT and GROUND halves, the live world, every action on a key, never covering the
   world.
6. **Yours to lose** (item 6): the Vanguard team badge on the map, their names and wounds in the panels and the list,
   the memorial wall.
7. **Each enemy's way of war on the map** (item 4 for the first enemy, CAMPAIGN.md step 5 for all three): the Molt creep
   along the lanes, the Foundry slow and heavy, the Talon fast streaks that hit and go.
8. **The satire** (item 3): the ticker and High Command's lines, layered (your command a contractor, High Command the
   Federation's brass, the news selling the war); the plain fact always somewhere else on screen. Rewrite the opening
   text: keep the contractor, lose the show.
9. **One look across the games** (new: to add to DIRECTION.md, Look and feel): fleets on the map are the space battle's
   own ships scaled down, stations the station's model, worlds the ground fight's biomes; sides told apart by shape as
   well as colour; your livery's glow nudged to a safe colour when it falls near an enemy's.
10. **The war room's list in DIRECTION.md** (new: to add to DIRECTION.md): replace it with the text in section 6.
11. **Don't:** bring back rounds, products, offices, ratings or a market; add a second currency on the map (hub call 3); put a fact only in the ticker; let a panel cover its world; put a result screen between a fight and the
    map; dive the camera from the main menu into the table; lay anything out for a phone.

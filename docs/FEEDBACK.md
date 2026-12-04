# Player feedback, and what is done about it

Feedback from play goes here in the player's own words, newest first, each item with who has it and where it stands.
It outranks the vision guides where they differ: a guide is a plan, this is what happened when someone played it.
(DIRECTION.md, "How questions are settled": decide by the direction and build; this file is how the direction is corrected.)

**The order of work** (Ramzies, 1 December 2026): "we should be working on fixes and fun first content second". So the feedback lines below that fix or improve what exists come before the direction audit's new content further down; see DIRECTION.md, "The order of work".

## 3 December 2026, players, on 0.99.13 (the website)

| What they said | Who | Where it stands |
|---|---|---|
| "so far it's rather difficult to get into" (Ramzies, passing on the first players' word) | hub | in hand (4 Dec): HOME leads with PLAY NOW (easy, a small map, one enemy, the guide's briefing; no founding, no setup); CUSTOM WAR keeps the choices; the founding screen is gone from every game's first play (a command is founded in the livery you wear; name it on LIVERY); the war's setup down to a line a choice. Each game's fork (fleet-fun, ground-fun, fob-fun, warmap-fun) makes its own first minutes quick |
| "Mostly that there's so much to do. It's so information dense that it can be confusing. How to navigate get started and actually play and have fun." | hub | open: less on the screen at once, one clear first thing to do, a short way into playing |
| "some of it might come down to how boring things feel and disconnected" | hub, each game | in hand (4 Dec): a fun and impact pass in each game's fork; the war map fork makes battles events whose results show on the map |
| "depth that needs to be added in the sense of effects and audio and such" | hub, each game | in hand (4 Dec): shake, wrecks, hit-stop and the like in each game's fork; the sound bank (below) under all of them |
| "It seems we may have sacrificed some of the rule of cool and fun for being specific." | hub, every session | open: a standing rule from here on. Cool and fun first, precision second: when a detail (a number, a rule, a paragraph, a realistic limit) makes a moment less exciting or slower to reach, cut it or hide it; when a choice is between accurate and spectacular, take spectacular |
| "I'm trying to find more realistic audio than just computer generated chirps and some more Grand style music" | Ramzies sourcing, hub fits it | ready for files (4 Dec): `js/core/soundbank.js` plays a recording where `assets/audio/manifest.json` lists one and the made-in-code sound where not; ids, formats and licences in `assets/audio/README.md`; each game's fork routes its big sounds and its music states through it |

## 1 December 2026, Ramzies, on 0.99.12 (the desktop app)

### Every game

| What he said | Who | Where it stands |
|---|---|---|
| "The custom livery system somehow got dropped - don't like that" | hub | on main, eca77e3: LIVERY a main-menu tab again and in every game's menu; the war map wears it |
| "can you move menus to be more center and have them all match we seem to have tons of menus when they could be the same everywhere or at least nearly the same" (picture: the ground fight's pause menu at the top left) | war map session (the menu is its work), each game adopts | on main, 2e4dd3c and dd9e809: one centred menu (RESUME, the game's page, SETTINGS, HELP, LIVERY, SAVE, MAIN MENU, the way out) in the war map, the base, the station, the fleet battle and the ground fight; PAUSED on the frame for all |
| "we need simlar controls no matter what your doing as well, like moving the camera with wasd" | hub sets the standard (below), each session applies it | on main for the war map (6ec4489), the fleet battle (8b272fd) and the ground fight (dd9e809); the station already had it (js/core/binds.js `orbit`, js/modes/orbit.js: W A S D, Space, Esc one step back at a time, 1 to 9 the parts); FOB, 66a72a1 (1 to 5 the build words, the land view on L) |

**The controls, the same in every game** (the standard each game is brought to):
- **W A S D** and the arrow keys move the view. The mouse wheel zooms. Holding the right or middle button turns it.
- **Space** pauses and resumes. **Esc** cancels what is in hand, then clears the selection, then opens the menu.
- **Left click** selects, a drag selects several; **right click** orders or acts.
- **1 to 9** are the tools, abilities or build groups of the game in hand. No game puts an ability on W, A, S or D.
- **F11** full screen, **F3** the readout. **F5** and **F11** belong to the app's window: no game binds them.
- A paused game says PAUSED in the same place and the same way in every game.

**The menu, the same in every game**: one panel in the middle of the screen, the same look and the same order
(RESUME, the game's own page, SETTINGS, HELP, SAVE, MAIN MENU, and the one way out of what is being played).

### The campaign (the war map)

| What he said | Who | Where it stands |
|---|---|---|
| "The campaign only lets you choose one enemy to fight, the goal is all 3" | war map | on main, a7aeb0a: a new war opens on all three at every map size; one or two is the smaller war |
| "During initial campaign play it's unclear what is going on." | war map | on main, 83645d9: a new war opens paused on one card (who you are, what you hold, the three enemies, what wins, the first order) with SEND THE FLEET to give it |
| "Moving ships from planet to planet works as expect but enemies somehow bypass allies in space, if they're moving along the same supply line that shouldn't happen." | war map | on main, 6d8c2d5: fleets at war on one lane meet, head-on or one catching the other, and fight |
| "The Maps limit how strategic you can can be do to lane limits." | war map | on main, cc2752f: more lanes a world, every capital with at least three, no dead ends (three routes from our capital to an enemy's, where there was one) |
| "It's hard to see what your selecting for orbits or planet or ship, the realistic scale for the campagin map can be done away with for visual ease" | war map | on main, 060dbe3: no true scale; bigger worlds with their orbit drawn round them, the station on top, fleets on its sides, the pick framed in amber |

### FOB Commander

His verdict on what it is: "We have many things that you just don't need in a mini defense game. I get there are hold
over buildings, but we should real change the focus. The goal is to build a defensive fortification, that can be expanded
when not under threat. It should go from a foothold to a type of planarty defense." And: "YOu land with nothing but a few
guys and some supplies and you make a base. Very star craft age of empires like. and that's how I want it to play after
the start. At lease when it comes to resource gathering rts, but it's a wave as enemies try to push in."

| What he said | Who | Where it stands |
|---|---|---|
| "We still start with everything including the flag. I hate that. YOu even put it back to where I can't move it." | FOB session | on main, 17e780a: a base begins with a landing, nothing placed; the Command Post in hand, R turns it, MOVE takes it elsewhere; the flag gone |
| "Let's remove the roads mechanic it isn't helping and let's make the foundations 4 types, dirt, gravel, concrete, and let's say reinforced concrete, you build them out and then can place the right buildings on them, no need for the zone types, like living and logigistics and such." | FOB session | on main, 1aaeef8: no roads or zone types; four foundations (dirt, gravel, concrete, reinforced), dragged anywhere, each building with a least kind |
| "for some reason transformers and power grids are back, we don't need those. Let's just use the \"logic\" that the foundations transfer power to whaterver is on them." | FOB session | on main, 1aaeef8: no networks; whatever stands on a foundation draws on the one supply |
| "I think it might be best to move to more free form placement" / "We lost the manual abilty to rotate buildings." | FOB session | on main, e608ff4: anywhere on a foundation, R turns what is in hand |
| "We still have green highlights where to place things and it's messing with the foundations." | FOB session | on main, 1aaeef8: no green cells |
| "When starting a new FOB base, the UI has too many parts to it, and information is scatted across the screen. We should also gray out things that can't be built yet, and allow for things to be unlocked in an order." | FOB session | greyed out and unlocked in order: on main, 732ae4a (four standings, Foothold to Planetary Defence, RAISE on the Command Post). One screen: on main, 66a72a1 (the Offices window gone; one top strip; ORDERS shows only the next order and what needs you) |
| "THere are these werid suggested locations for things when you start and it doens't make visual sense and can't get rid of them." (the SITE 1, 2, 3 marks) | FOB session | on main, e608ff4: no SITE marks alone; in a campaign only on the LAND view or with a slot building in hand |
| "Roads don't link to each other when built next to each other." | FOB session | gone with the roads, 1aaeef8 |
| "Moral and Propaganda and happiness should be all one thing" | FOB session | on main, a06b7ea: morale the only number; comforts, flags, banners, the anthem and the base's looks lift it together as spirit |
| "Turrets walls and towers are unclear how they're placed and work." / "Turrents seem to break" | FOB session | on main, f0ced55: every defence shows its reach as a ring (placing, selected, all guns while DEFEND is open; bigger on the wall; the Mortar Pit's too-close ring); a gun that cannot fire is marked Silent with why. Models not read: fixed, b95e3ec |
| "The cargo ship pelican thing that flys in, it's model breaks,l kinf of looks like the old model and the new model are there at the same time overlapping." | FOB session | on main, e608ff4: the new model alone |
| "I can't tell when it's paused as things freeze" | FOB session, to the standard above | on main, 2e4dd3c: PAUSED on an amber frame in every game, the base included |
| "Citizens and everyone acts like normal rather then attacking enemies or taking cover." | FOB session | on main, f0ced55: in a wave troopers stand to at the wall, everyone else takes cover in the Underground Bunker or under the nearest roof |
| "Photo mode is gone I'd like it back" | FOB session | on main, 8ac2c05: F4 or PHOTO; the base stops, the interface goes, the camera is yours |

### The fleet battle

| What he said | Who | Where it stands |
|---|---|---|
| "Models don't load" (picture: our ships as plain wedges in a battle from the war map) | hub, fleet battle | fixed, b95e3ec and a8e8af5: a model file that could not be read once stayed missing for the whole sitting; it is asked for again, and a ship drawn as a stand-in gets its hull inside the same battle. A check now fails if any hull in a battle is a stand-in |
| "Moving my view around doesn't seem to work well." | fleet battle | on main, 8b272fd and 78d08cf: W A S D and the arrows move the view, abilities on 1 to 4, the pan by distance, no lurch after F; the view moves as far at a low frame rate as at a high one (its own real-time clock) |
| "There is some high piched audio hum that is increably annyoying" | fleet battle | on main, 78d08cf (0141b66 with d61712f): the high-pitched hum out |
| "Can't seem to send ships to attack a place" | fleet battle | on main, 78d08cf (8e9744d): attack-move (ATTACK then a place, or a right click while it is armed), order lines, a crosshair, a first-time callout |

### The ground fight

| What he said | Who | Where it stands |
|---|---|---|
| "Units still refier to stims which are a helldivers thing we should have medpacks" | ground fight | on main, bc27c27 |
| "Would love more realistic explsions" | ground fight | on main, cf0c2fc |
| "Helmet cam is cloo but glitches out all the time" | ground fight | on main, 747c7fe |
| "Ground fight still has lots of 2d effects like smoke with the bots that look odd" | ground fight | on main, 068e0a5 |
| "enemies and allies don't seem to path around buildings, they just walk through them and walls and objects somtimes" | ground fight | on main, ef7910a |

## 1 December 2026: the direction checked against the build

Ramzies: "There is so much in the new direction as well that seems to have been missed". The direction's documents were
read line by line against the code of 0.99.12 (a read-only audit; what needs the game running, how things look and
sound, was not checked). What it found, most important first in each group. The five that matter most are marked ★.

### Every game

| What the direction says | What the game does | Who | Where it stands |
|---|---|---|---|
| ★ "The heroes are the Vanguards: the same people in every game" (DIRECTION.md); the transport "carries the team's badge, and the debrief names them"; "a team on the world stands on the wall"; "quartered aboard, to rest and be repaired" (the guides) | The team exists on the war map and in the ground fight only. A base's wave, the fleet battle and the station know nothing of it | war map hands the team over; FOB, fleet battle and station each show and use it | open |
| "Each level opens ship classes, ground units, buildings and Vanguard gear" (CAMPAIGN.md) | Clearance opens things on the map and sets the ground fight's armoury tier. A base or station opened from the map is not told the clearance | war map passes it; FOB and the station grey out what is above it | open |
| "battles stay short (today's two to six minutes is the right length)" (DIRECTION.md) | No game pins it: the fleet battle's test allows 8 minutes, the ground fight's clock is 30 minutes, SPACE.md still says "Ten to fifteen minutes a battle" | each game: a target length in its config and a test that fails past it | open |
| Cyberpunk 2077 "full strength on the ground, in the base, the station's living spaces": neon, holo-adverts, corporate branding | On the troops only. No signs, adverts or neon in the ground fight's places | ground fight (city worlds), FOB, station | open |
| One set of side colours and shapes "wherever sides are marked (map, space battle, ground, base)" | Only the ground fight uses js/core/sides.js; the others keep their own copies, and FOB and the station draw no side shapes | fleet battle, war map, FOB, station | open |
| "Not phones ... phone-only layout work stops; touch stays" | The ground fight still has a Phone layout setting, phone-width styles, and two tests at phone size | ground fight; hub for the two tests | open |
| The quick-time event "to be used in the other mini-games" | Only the ground fight's demolition charge | later | noted |
| "maybe a controller later" | None | later | noted |

### The campaign (the war map)

| What the direction says | What the game does | Who | Where it stands |
|---|---|---|---|
| ★ "Holding orbit lets you land troops, and bombard a world from orbit (slowly, wrecking its buildings)" | No bombardment | war map | open |
| ★ A played landing gives back "damage to the fleet overhead ... infantry lost off the war's troops ... damage to the enemy's posts"; "playing it well beats the resolve" | It gives back won or lost and the team; every troop aboard is set to nothing either way | war map with the ground fight | open |
| ★ "The enemy's buildings on that world are what you fight through"; the landing takes "the troops the fleet's transports carry"; "a station overhead gives its platform's batteries" | The landing is not told the world's buildings, the troop count or the station | war map with the ground fight | open |
| "ground forces at a world's barracks and factory, then picked up by transports" | Troops are one number; the factory only adds garrison | war map | open |
| The set-up: "how strong your posts start; your command's name and capital optional" | Map, enemy, how hard, the guide | war map | open |
| A ship takes "the damage they carry" into a battle and brings back "each ship's damage" | Only a hull number each way: engines or guns knocked out are forgotten | war map with the fleet battle | open |
| The map's small effects (a ring's colour washing round, a flash on arrival, the target's ring pulsing) | Not found | war map | open |

### The fleet battle

| What the direction says | What the game does | Who | Where it stands |
|---|---|---|---|
| "Win and it pays into the STORE and CAREER like the other games" | It pays nothing and CAREER has no fleet battle | fleet battle | open |
| Each game "has its tutorial beside" its saves; its keys in OPTIONS | No FLEET page in OPTIONS > CONTROLS; the set battles are not named as its tutorial | fleet battle | open |

### The ground fight

| What the direction says | What the game does | Who | Where it stands |
|---|---|---|---|
| "No armory ... the operation's credits and ranks for buying strikes go" | The armory still opens in the tutorial, whose text says credits and rank carry over; challenge coins and commendations are still in the code | ground fight | open |

### FOB Commander (beyond the rebuild)

| What the direction says | What the game does | Who | Where it stands |
|---|---|---|---|
| ★ "A station or fleet overhead gives it strikes from orbit"; the briefing names "the strikes overhead ... the Vanguards on the world" | A wave is told its size, side, countdown and enemy only. No strikes | FOB session; war map passes the fleet and station | open |
| A base lost: "a last dropship lifts off with whoever reaches the landing pad, and they go back to the war" | HELD or LOST and a line of text | FOB session | open |
| A post takes "the war's difficulty" | Neither a base nor a station is told it | war map passes it; FOB and the station use it | open |

### The station

| What the direction says | What the game does | Who | Where it stands |
|---|---|---|---|
| "the market ... go" | The trading screen is gone but the moving market price is still in the accounts | war map session (station) | open |
| The station's own look and the orbital night (its guide, item 10) | The new parts are built; the station game does not dress them yet, and has no night | war map session (station) | open, behind the feedback |

### Menus and the rest

| What the direction says | What the game does | Who | Where it stands |
|---|---|---|---|
| ★ "The STORE becomes their custom loadouts": weapons, armour and implants fitted by you; five roles; every member "the same standard frame" | The STORE is still the old roster shop: six roles, personalities from the publicity days (The Showboat, The Comedian), credits for "a day ranked first". The armoury exists only inside a war | war map session | open |
| "COLLECTION is to go inside CAREER ... its models brought up to date" | Still its own tab; no ships or people in it; a building group still called Publicity | war map session (menus) | open |
| CAREER: "progress across the campaign and every mini-game in one place" | Panels for the ground, the base and the station; the war map writes only the wall, the fleet battle nothing; old labels ("ranked first", "in profit") | war map session (menus), fleet battle | open |
| "the adverts on the loading screens, the recruiting posters, the descriptions of the gear" | Adverts on HOME only | war map session (menus) | open |
| Old models and code "to go" | Four old warship models, the old turret prop, the station's old saves file and an unused spoken announcer are still in the folder | hub; FOB session for the announcer | the station's old saves file is deleted. The five old models are still listed in assets/models/index.json and built by tools/blender/world.py, so they go together with those entries, in a quiet moment |

Confirmed built, so the list above is not everything: the old campaign gone; real time with pause; credits only with a
fleet cap; every fight played or resolved; the Vanguards' gear, rank, scars, repair and wall between the map and the
ground; clearance 1 to 5; the three enemies each its own way on the map; keel guns forward only; no spoken words;
the livery's glow as your colour; the satire as writing; each game alone from PLAY.

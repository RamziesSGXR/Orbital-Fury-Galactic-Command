# Player feedback, and what is done about it

Feedback from play goes here in the player's own words, newest first, each item with who has it and where it stands.
It outranks the vision guides where they differ: a guide is a plan, this is what happened when someone played it.
(DIRECTION.md, "How questions are settled": decide by the direction and build; this file is how the direction is corrected.)

## 1 December 2026, Ramzies, on 0.99.12 (the desktop app)

### Every game

| What he said | Who | Where it stands |
|---|---|---|
| "The custom livery system somehow got dropped - don't like that" | hub | open |
| "can you move menus to be more center and have them all match we seem to have tons of menus when they could be the same everywhere or at least nearly the same" (picture: the ground fight's pause menu at the top left) | war map session (the menu is its work), each game adopts | open |
| "we need simlar controls no matter what your doing as well, like moving the camera with wasd" | hub sets the standard (below), each session applies it | open |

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
| "The campaign only lets you choose one enemy to fight, the goal is all 3" | war map | open |
| "During initial campaign play it's unclear what is going on." | war map | open |
| "Moving ships from planet to planet works as expect but enemies somehow bypass allies in space, if they're moving along the same supply line that shouldn't happen." | war map | open |
| "The Maps limit how strategic you can can be do to lane limits." | war map | open |
| "It's hard to see what your selecting for orbits or planet or ship, the realistic scale for the campagin map can be done away with for visual ease" | war map | open |

### FOB Commander

His verdict on what it is: "We have many things that you just don't need in a mini defense game. I get there are hold
over buildings, but we should real change the focus. The goal is to build a defensive fortification, that can be expanded
when not under threat. It should go from a foothold to a type of planarty defense." And: "YOu land with nothing but a few
guys and some supplies and you make a base. Very star craft age of empires like. and that's how I want it to play after
the start. At lease when it comes to resource gathering rts, but it's a wave as enemies try to push in."

| What he said | Who | Where it stands |
|---|---|---|
| "We still start with everything including the flag. I hate that. YOu even put it back to where I can't move it." | FOB session | open |
| "Let's remove the roads mechanic it isn't helping and let's make the foundations 4 types, dirt, gravel, concrete, and let's say reinforced concrete, you build them out and then can place the right buildings on them, no need for the zone types, like living and logigistics and such." | FOB session | open |
| "for some reason transformers and power grids are back, we don't need those. Let's just use the \"logic\" that the foundations transfer power to whaterver is on them." | FOB session | open |
| "I think it might be best to move to more free form placement" / "We lost the manual abilty to rotate buildings." | FOB session | open |
| "We still have green highlights where to place things and it's messing with the foundations." | FOB session | open |
| "When starting a new FOB base, the UI has too many parts to it, and information is scatted across the screen. We should also gray out things that can't be built yet, and allow for things to be unlocked in an order." | FOB session | open |
| "THere are these werid suggested locations for things when you start and it doens't make visual sense and can't get rid of them." (the SITE 1, 2, 3 marks) | FOB session | open |
| "Roads don't link to each other when built next to each other." | FOB session | goes with the roads |
| "Moral and Propaganda and happiness should be all one thing" | FOB session | open |
| "Turrets walls and towers are unclear how they're placed and work." / "Turrents seem to break" | FOB session | open (some of the breaking was models not read: fixed, b95e3ec) |
| "The cargo ship pelican thing that flys in, it's model breaks,l kinf of looks like the old model and the new model are there at the same time overlapping." | FOB session | open |
| "I can't tell when it's paused as things freeze" | FOB session, to the standard above | open |
| "Citizens and everyone acts like normal rather then attacking enemies or taking cover." | FOB session | open |
| "Photo mode is gone I'd like it back" | FOB session | open |

### The fleet battle

| What he said | Who | Where it stands |
|---|---|---|
| "Models don't load" (picture: our ships as plain wedges in a battle from the war map) | hub, fleet battle | fixed, b95e3ec and a8e8af5: a model file that could not be read once stayed missing for the whole sitting; it is asked for again, and a ship drawn as a stand-in gets its hull inside the same battle. A check now fails if any hull in a battle is a stand-in |
| "Moving my view around doesn't seem to work well." | fleet battle | on main, 8b272fd: W A S D and the arrows move the view, abilities on 1 to 4, the pan by distance, no lurch after F. Still open: the pan runs slower at a low frame rate |
| "There is some high piched audio hum that is increably annyoying" | fleet battle | open |
| "Can't seem to send ships to attack a place" | fleet battle | open |

### The ground fight

| What he said | Who | Where it stands |
|---|---|---|
| "Units still refier to stims which are a helldivers thing we should have medpacks" | ground fight | open |
| "Would love more realistic explsions" | ground fight | open |
| "Helmet cam is cloo but glitches out all the time" | ground fight | open |
| "Ground fight still has lots of 2d effects like smoke with the bots that look odd" | ground fight | open |
| "enemies and allies don't seem to path around buildings, they just walk through them and walls and objects somtimes" | ground fight | open |

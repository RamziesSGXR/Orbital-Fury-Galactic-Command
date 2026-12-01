# Vision guides

One guide per game: what it should **feel** and **look** like, and how it joins the others. Each is worked out in its
own chat with the user, then handed to the main developer chat to build from. Started 29 November 2026.

## How the docs divide the work

- **DIRECTION.md** sets the rules and the order of work: how the games fit together (the five rules, each game's list of
  what it takes from the war and gives back), the priority list. It wins on *what* a game does in the war.
- **CAMPAIGN.md** and **SPACE.md** are the designs of the new campaign and the space battle.
- **These guides** set the *vision* of each game: its pillars, its look, its sound and pace, its screens, and what the
  player sees at the moments it hands over to another game. They win on *how it should look and feel*.
- Where a guide wants something DIRECTION.md does not have, or disagrees with it, the guide says so under **Decisions**
  and the user settles it. A guide never quietly overrides DIRECTION.md.

## For the main developer chat

Before working on a game, read its guide, at least section 9, **Brief for the main developer**. Build to the guide's look
and pillars; if a task in DIRECTION.md's priority list would break one, stop and ask the user. A guide marked **draft**
is not agreed yet: use it as a direction, not as a spec.

## The guides

| Game | Guide | Code | Status |
|---|---|---|---|
| The war map (the Galactic Campaign) | [war-map.md](war-map.md) | `js/galaxy`, `js/main.js` (the passage to the games) | agreed 30 November 2026 |
| The space battle (FLEET BATTLE) | [space-battle.md](space-battle.md) | `js/space`, `js/modes/space.js` | agreed 30 November 2026 |
| The ground fight (Orbital Fury) | [ground-fight.md](ground-fight.md) | `ground.html`, `js/ground`, `js/modes/ground.js` | agreed 30 November 2026 |
| FOB Commander (the base) | [fob-commander.md](fob-commander.md) | `js/base`, `js/modes/base*.js` | rewritten 1 December 2026 to the feedback on 0.99.12: a defence game, from a foothold to a planetary defence |
| The station | [station.md](station.md) | `js/orbit`, `js/modes/orbit*.js` | agreed 30 November 2026 |

Pictures for a guide go in `docs/vision/img/<game>/` (the guide's file name without `.md`).

## What every game shares

These appear in more than one game and must read as the same thing everywhere. Each guide says how they appear in its
game (section 6); where two guides disagree, the call is recorded here.

- **Sci-fi realism** (DIRECTION.md, Look and feel): proper materials and light, "GTA V, not PlayStation 2"; the satire in
  the writing and the look, not in systems.
- **Your side, the Federation**, worn in the player's livery (`js/core/livery.js`): name, emblem, colours, hull finish,
  uniforms.
- **The three enemies**, each fighting its own way in every game: the **Molt** (bugs: they spread), the **Foundry**
  (machines: they build and push), the **Talon** (lizards: they raid).
- **The Vanguards**: five-person teams of cyborg soldiers, "super soldiers without being super heroes", the same people
  in every game.
- **One model for one thing**: what two games both have looks the same in both.
- **Where it is played**: PCs and laptops, mouse and keyboard first, touch as well, controller-ready (nothing only on
  hover, main actions on keys). Not phones.

## Calls made between guides (30 November 2026)

Where the five agreed guides disagreed, or left a question for the hub. These win over any guide; the guides have been
brought into line.

**Settled by the user:**
1. **Your side's colour is your livery's glow, in every game**, shifted to a safe colour only where it falls near an
   enemy's (the war map's rule). The ground fight's fixed ally blue goes. The livery is still worn as markings, banners
   and uniforms everywhere.
2. **The Federation's look: sci-fi realism with cyberpunk accents.** Grey military hardware in proper materials in every
   game; the cyberpunk is in the lit signs, screens, glows and the livery. FOB Commander's "cyberpunk military prefab" is
   the look of the base's buildings, not of the whole side: prefab buildings at the base, plain realistic hulls in space.
3. **Two currencies, never both in one place.** Inside a campaign only the war's credits exist: worlds pay them, and
   ships, troops, buildings, research and the Vanguards' gear cost them (so a base's or station's credits are the war's
   purse). Command credits live outside campaigns: earned in the games played alone, spent in the STORE on unlocks that
   carry over and on gear for games played alone.
4. **The Talon are relic predators.** "An old fallen race" (the user): swept, forward-pronged hit-and-run shapes, built
   in bronze and old patched plate, worn stone and old leather on the ground; the violet shields and beams are the relic
   tech they still have. Fast and few, so they raid rather than hold.

14. **The game's identity** (settled by the user later on 30 November 2026; it wins over any guide where they differ):
    "Cyberpunk 2077 meets the Expanse", with StarCraft's bold enemies, gritty grunt tone and fast, punchy fights; Empire
    at War's campaign but not Star Wars. Cyberpunk at full strength where people live (the ground, the base, the
    station's living spaces, the menus, the news), and as lit livery, signage and screens on the hardware in space; the
    hardware realistic in proportion (not chunky). Battles stay short and punchy (this overrides the space battle
    guide's "ten to fifteen minutes"). The full text is in DIRECTION.md, at the top.

**Taken from the guides** (no guide disagreed; the user can overturn any):
5. **Coming back to the map.** Each game ends on its own short debrief (the space battle's, the ground fight's, FOB
   Commander's Held or Lost card); then the map, still paused, shows what changed, with no result card of its own (the
   war map's guide owns the return).
6. **One set of side colours**, the war map's: the Federation your glow (default `#7fe9e0`), the Molt `#ff9a3d`, the
   Foundry `#ff6a4d`, the Talon `#b58cff`, unclaimed `#8b95a3`; yellow `#f5d547` for "act now" only, never a side. The
   ground fight's older marks (`#FF7A1A`, `#FF3B3B`, `#B05CFF`, `#5fa8ff`) move to these.
7. **Sides told apart by shape as well as colour** wherever sides are marked (map, space battle, ground, base): a shield
   for the Federation, a blob for the Molt, a block for the Foundry, a blade for the Talon.
8. **One model for one thing, across all five.** Each ship is one model on the map (small), in the space battle and in
   the station's yard and drydock; the station is one model in its own game, in the fight and on the map, rings turning;
   the ground fight's dropship, pod, trooper and field kit are FOB Commander's.
9. **The Vanguards are downed, not dead, in every game** (the ground fight's rule): a teammate or the medic gets them up,
   or they are carried out; killed while down or left behind, they are gone for good and go on the memorial wall. A
   transport lost in space loses its troops, but its Vanguards get a chance in pods.
10. **The enemies, everywhere** (with 4 above). Each fights the same way on the map, in space, on the ground and at the
    base: the Molt swarm and spread, the Foundry besiege, the Talon raid and steal.
    - **The Molt** upgrade by mutation: grown, not built; chitin, bone, wet dark green-brown and sickly
      bioluminescence; the longer they hold a world the more its strains have changed, no two alike.
    - **The Foundry** gave up biology for silicon: brutalist slabs and riveted works in red iron with furnace-orange
      heat, built round real drives; precise, engineered and sensor-heavy, nothing alive inside; rust only as weathering.
11. **One list of world types** for the map, the ground fight and the base, the ground fight's: grass highlands (steppe
    folded in), desert (Mars folded in), jungle, frozen glaciers, rocky moon, city outskirts. Burnt ground is the fight's
    scorch, not a world.
12. **The station in the space battle.** Every fight in space is the space battle. Over a station you command its guns,
    its power between guns and shields, and its squadron; a raid on a station played alone opens the space battle with
    the station, its squadron and its satellites. The station's guide owns how it looks; the space battle's owns how any
    hull is hit.
13. **The lab.** In a campaign the research lab is a slot building on a world's base that raises clearance; FOB Commander
    played alone keeps no research.

**Still open between games** (none blocks the first work in any guide):
- Pacification: should the war map keep each world's situation (pacified, not pacified, under attack), and what does a
  pacified world give the war? (FOB Commander, the war map)
- Wildlife: a world's own creatures at the base, and in the ground fight too? (FOB Commander, the ground fight)
- The Harbour's jump gate, a station's level-5 work: what it does on the war map. (The station, the war map)
- Satellites: parts of the station in the space battle, or small craft? (The station, the space battle)
- Does a finished campaign pay command credits for the STORE? (After call 3)

## The hand-offs

The moments one game passes to another, from CAMPAIGN.md. Each is owned by the guide of the game the player arrives in.

- War map → space battle: a fleet meets the enemy; the map pauses; *fight it, resolve it, pull back*.
- Space battle → war map: what is left of each fleet goes back to the map.
- War map (orbit held) → ground fight: the landing; choose who goes down; the fleet overhead is the gunner's arsenal.
- War map → FOB Commander: the enemy lands where you have a base; the fight is the base's wave.
- War map → station: a battle over a world with a station has it in the fight; open a world's panel to play the station.
- Any game → the war map: the result, and what it changed on the map.

## The template

Every guide has these sections, in this order. Keep each short; a guide is read before work starts, not studied.

```
# <Game>: vision guide

Status: draft | agreed <date> · Chat: <session name> · Checked against DIRECTION.md, CAMPAIGN.md on <date>

## 1. In one breath
- Alone, from PLAY: one sentence.
- In the war: one sentence (which moment of the campaign this game is).
- The feeling: three to five words.

## 2. Pillars
Three to five. Each: a name, what it means in one line, and how you would know in play that it is there.

## 3. What it is not
The pulls to resist: wrong tone, wrong genre, scope that belongs to another game.

## 4. The look
- Camera and framing
- Light and time of day
- Palette: by side, named, hex where settled
- Materials and detail (the realism order)
- Scale and silhouette: what reads at a glance
- Effects: fire, damage, explosions, weather
- Interface: layout, how much is on screen, type; laptop and touch
- References, in words: what to take from which game or film (never their names in the game itself)
- Today against the target: what in the current build is on vision and what is off, with pictures

## 5. Sound and pace
How a minute of play feels; what the player hears; feedback for good play.

## 6. How it connects
- Its list in DIRECTION.md: agree, or say what should change (do not restate it)
- Arriving and leaving: what the player sees when this game starts from the map and when it hands back (briefing,
  transition, result)
- The shared things here: the Federation, the Molt, the Foundry, the Talon, the Vanguards; what must match other games
- Alone from PLAY: what the skirmish set-up offers

## 7. Decisions
Dated, in the user's words where they gave them.

## 8. Open questions
For the user, most important first.

## 9. Brief for the main developer
Short and ordered: do, don't, and the first changes to make. Tag each with its DIRECTION.md priority item, or
"new: to add to DIRECTION.md".
```

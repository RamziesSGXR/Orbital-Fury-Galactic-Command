# Cut, connect and amplify your strategy game

The evidence points to one diagnosis behind all four player complaints. The game shows too much at once, explains too much in text, and lets too little of what the player does carry over or land with weight. The best-documented strategy games fix this with the same few moves. They put the player into one small, fully visible fight that uses the mode's core verb within seconds. They keep only the macro state, one selection panel and alerts on screen, and move the rest one hover away. They cut any mechanic that cannot be shown clearly ("sacrifice cool ideas for the sake of clarity every time", Into the Breach). They make the same named ships, squads and commanders exist on the war map and in every mini-game, with results written back. And they make every hit, kill and loss land with a scaled ladder of visual and audio feedback. "Rule of cool" and clarity work together here. Sid Meier, Soren Johnson and id Software all keep accuracy in the flavour layer (names, codex, UI chrome) and make the mechanics bold, decisive and few. For audio, the legally clean path for a public GitHub repo is CC0 sound effects (Kenney, Freesound CC0, OpenGameArt CC0) and credited CC-BY orchestral music (Scott Buckley, Kevin MacLeod), with a CREDITS file. Sonniss and Zapsplat sounds can ship inside builds, but their raw files should stay out of the public tree. Throughout this report, **[S]** marks a claim backed by a cited source and **[I]** marks the researchers' own inference or recommendation.

## The four complaints trace to five fixable causes

Each complaint maps onto a failure the sources document in other games, which means each has a known remedy.

| Player complaint | Documented cause in comparable games | Primary remedy (section) |
|---|---|---|
| "Rather difficult to get into" | Full complexity dropped on new players with little guidance (They Are Billions, older Total War, Northgard); camera and control friction (Homeworld 3) | One-verb first fights, defaults over choices (1) |
| "So information dense it can be confusing" | Information scattered across the screen, or long front-loaded text (Planetary Annihilation, the original Crusader Kings III tutorial) | Three-zone HUD, nested tooltips, intent previews (2) |
| "Boring" | Combat that feels "like hitting air"; decline and upkeep mechanics with no visible progress | Feedback ladder (4), Meier's progress rule (3) |
| "Disconnected" | Spore-style shallow stages with jarring shifts in camera and rules; one-way consequences | Shared roster, two-way results, one control language (5) |
| "Computer generated chirps" | Synthesized placeholder audio with no layering or mix hierarchy | Recorded CC0/CC-BY assets, voice caps, mix priority (6) |
| Owner: "sacrificed rule of cool for being specific" | Realism in mechanics instead of in theme | Theme as skin, fantasy filter (3) |

## 1. The first minutes should teach one verb in one visible fight

### Principles

The best-regarded strategy onboarding puts the player straight into the core action on a small battlefield they can read whole. **Kingdom Rush level 1 opens with three goblins stopped by the three soldiers from one Barracks**, which shows the signature block-and-shoot mechanic before anything else, then adds the four towers and two spells ([Game Developer](https://www.gamedeveloper.com/design/kingdom-rush---the-wonderful-campaign-level-design)) **[S]**. In Into the Breach, "every map fits on the screen", so there is no scrolling or hidden information in the first encounter ([PC Gamer](https://pcgamer.com/into-the-breach-preview)) **[S]**. Total War: Warhammer III's prologue was praised as "a careful drip feed of bite-size explanations" that made players want to improve, while earlier Total War tutorials were called "half-hearted" and left players "to figure out the campaign on their own" ([PC Gamer via PressReader](https://www.pressreader.com/usa/pc-gamer-us/20220322/282943863743351); [God is a Geek](https://godisageek.com/reviews/thrones-of-britannia-review/)) **[S]**.

Celia Hodent's onboarding rules, from her GDC 2016 talk, give the cognitive basis. Teach mechanics when players can practise them, because tutorial text and loading tips are rarely remembered. **Limit new information to about three items at a time.** Don't have an NPC talk while the player learns a control. Repeat lessons in varied contexts and pin reminders on the HUD. "Show the locks before the keys." Don't punish failure early. And test understanding by asking players to state the objective, not whether it was "clear" ([Hodent](https://celiahodent.com/gamers-brain-ux-onboarding/)) **[S]**. Into the Breach found that **testers still didn't understand a weapon after reading three sentences of tooltip text**, so it switched to short animations of the weapon firing ([Game Developer](https://www.gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-)) **[S]**. An A/B study of more than 45,000 players found that **tutorials raised play time by up to 29% in the most complex game tested** but had a "surprisingly negligible" effect in simpler ones ([UW GRAIL, Andersen et al., CHI 2012](https://grail.cs.washington.edu/projects/game-abtesting/chi2012/)) **[S]**. A five-mode strategy game sits firmly at the complex end, so the investment pays.

Defaults matter as much as tutorials. After players complained about the They Are Billions campaign, **Numantian lowered the first missions' difficulty and made "Accessible" the default instead of "Challenging"** ([PC Gamer](https://pcgamer.com/they-are-billions-campaign-patch-alters-difficulty-time-limits)) **[S]**. Homeworld 3, the closest analogue to a 3D fleet RTS, drew its harshest criticism for camera, controls and pathfinding. Blackbird responded with a simpler "modern" control scheme ([The Nerd Stash](https://thenerdstash.com/homeworld-3-review-problems-in-deep-space); [Windows Central](https://www.windowscentral.com/gaming/pc-gaming/homeworld-3-review-a-strong-character-driven-return-to-space-strategy)) **[S]**.

Multi-mode games have a further trap. Frost Giant, the former StarCraft II leads, report that player data showed SC2's modes were **"highly segmented"**. Players did not move from Campaign to Co-op to Versus as Blizzard intended, and Co-op "was never designed with onboarding in mind" despite being a common entry point. They also list the barriers RTS newcomers face: no avatar, panning the screen, sub-selecting units, building and producing at once, and "the concept of a map" ([Frost Giant](https://devtrackers.gg/stormgate/p/fc6e43fd-our-thoughts-on-onboarding)) **[S]**. Each mini-game therefore needs its own on-ramp **[I]**. Too much scaffolding also backfires: one thesis found that "too low of a cognitive load negatively impacts players' ability to learn" ([UWSpace](https://libuwspaceprd02.uwaterloo.ca/handle/10012/20444)) **[S]**. No source gives timed "seconds to first action" benchmarks for strategy games. That remains a gap.

### Checklist

| # | Action | Basis |
|---|---|---|
| 1.1 | Launch a new player straight into a short guided first mission. No faction, difficulty or mode selection screen before first play; unlock those choices afterwards. | [I] from They Are Billions defaults and Hodent's three-item limit |
| 1.2 | Default to the easiest difficulty, labelled positively ("Accessible" or "Story"), with a pre-picked loadout. | [S] They Are Billions |
| 1.3 | Write a "must-know list" per mode and cap each lesson at about three new items. | [S] Hodent |
| 1.4 | For each of the five modes, build a first session on one small, fully visible map where the player does the signature verb within seconds: order the fleet to attack, move one squad, place one tower, place one station module, send one fleet on the war map. | [I] from Kingdom Rush, Into the Breach and Bad North |
| 1.5 | Give each mini-game its own self-contained first session; don't assume players arrive from the campaign. | [S] SC2 segmentation data; [I] application |
| 1.6 | Fleet RTS: ship a simplified default control scheme and a fixed or assisted camera for the first fight; keep advanced 3D controls optional. | [S] Homeworld 3 criticism; [I] remedy |
| 1.7 | Replace text tooltips for weapons and abilities with short looping animations of the effect. | [S] Into the Breach |
| 1.8 | No story narration or advisor dialogue while a control is being taught. Deliver lore through the first mission's action, not an opening crawl. | [S] Hodent on multitasking; [I] on lore (no source tests lore directly) |
| 1.9 | Pause by default, or run a slow clock, in the first session of the war map and the station builder. | [I] from RimWorld/Kotaku advice and Hodent |
| 1.10 | Introduce one new unit or mechanic per campaign step, Kingdom Rush style, with breather missions between spikes. | [S] Kingdom Rush curriculum |
| 1.11 | Show locked slots and future unlocks from the start, and make early rewards things the player can use at once. | [S] Hodent |
| 1.12 | Don't punish early failure: no permadeath or lost campaign nodes in the first missions. | [S] Hodent |
| 1.13 | Leave one or two real decisions in the first mission so learning still happens. | [S] Waterloo thesis |
| 1.14 | Playtest with fresh players and ask them to state the objective, why it matters and how to achieve it. | [S] Hodent |

## 2. Keep three things on screen and put everything else one hover away

### Principles

Strategy UI has to show "huge amounts of information" (Anno 1800's team) without overloading a newcomer's working memory ([Anno Union](https://www.anno-union.com/?p=9862)) **[S]**. Hodent's rule is "Don't rely on the memory of the players" ([Fortnite UX slides](https://interaction19.ixda.org/download/talk-the-ux-of-fortnite-celia-hodent.pdf)) **[S]**. The three-layers-of-control analysis says the macro layer (whole map, economy, production) needs the most UI support so players can "read the shape" of a battle. It faults Brutal Legend for hiding unit counts and resources on a secondary screen so armies shrank without warning ([Game Developer](https://www.gamedeveloper.com/design/the-three-layers-of-control-in-strategy-games-)) **[S]**. A companion piece recommends **one unified context pane for the selection**, faults Planetary Annihilation for scattering build, resource and order areas, and warns against both hiding minimalism and dumping everything at once ([Game Developer](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts)) **[S]**.

Paradox's answer to density is layered disclosure. **Crusader Kings III's tutorial began as 67 sequential text boxes and was cut to about a third.** Interface panels were revealed only when needed, and the linear tutorial gave way to events that introduce mechanics over time ([Game Developer](https://gamedeveloper.com/design/deep-dive-refreshing-the-crusader-kings-iii-tutorial-mode-through-optimized-ux)) **[S]**. Its **nested tooltips** keep detail "a mouse move away whenever you see blue highlighted text" ([CK3 Dev Diary 16](https://admin-forum.paradoxplaza.com/forum/developer-diary/ck3-dev-diary-16-tutorials-and-tooltips-and-encyclopedias-oh-my.1345581)) **[S]**. Stellaris shows the cost of skipping this: reviewers describe severe information density and players relying on wikis for their first hours ([GameBanshee](https://gamebanshee.com/kxru8)) **[S]**.

The most powerful clarity tool is showing consequences in the world instead of numbers in panels. **Into the Breach shows what every enemy will do before it acts**, and its testers needed clear attribution of "who was doing what" ([Game Developer](https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-)) **[S]**. Its Power Grid is the one stable element each turn that tells players what is "genuinely bad" ([Giant Bomb user review](https://giantbomb.com/user-reviews/uid/8831/into-the-breach-a-gem-of-constrained-design)) **[S]**. Off-screen events need specific, located alerts. Sound alone gets missed ([0 A.D. trac](https://trac.wildfiregames.com/ticket/1719)). Minimap-only markers get missed too, while big alerts become "just overwhelming mid to late game" ([AoE forums](https://forums.ageofempires.com/t/where-am-i-being-attacked/67923)) **[S]**. Specific wording such as "Power node is under attack" beats "Base is under attack" ([Unknown Worlds forum](https://forums.unknownworlds.com/discussion/129069/commander-khammander-interface-polishing)) **[S]**. Readability is usually fixed late, from feedback. Company of Heroes 3, Total War: Warhammer III's "freaking horrible" unit cards and Homeworld 3 were all patched for it ([Steam developer thread](https://steamcommunity.com/sharedfiles/filedetails/comments/2790774407)) **[S]**, so budget for it early **[I]**.

### Checklist

| # | Action | Basis |
|---|---|---|
| 2.1 | In every mode, keep exactly three zones on screen: (a) macro state (resources, forces left, objective, threat), (b) one fixed context panel for the selection, (c) alerts. Everything else goes in tooltips, hover cards or toggled overlays. | [S] three layers and Dos and Don'ts; [I] the three-zone rule |
| 2.2 | Use the same screen positions for these zones across all five modes. | [I] from "don't scatter" |
| 2.3 | Give each mode one persistent "core stake" gauge as the visual anchor: front-line control on the war map, fleet strength in the battle, squad HP in the ground fight, FOB core HP in base defence, station integrity in the builder. | [S] Into the Breach grid; [I] mapping |
| 2.4 | Show one active objective line ("Next: build 2 turrets at the north gate"), not a list. | [I] from CK3 just-in-time prompts |
| 2.5 | Hide panels (research, diplomacy, ship design) until their system is introduced. | [S] CK3 |
| 2.6 | Make keyword terms (Shield, Morale, Supply) nested or linked tooltips. | [S] CK3 and Victoria 3 |
| 2.7 | Fleet and squad modes: show enemy intent (target lines, firing arcs) and a predicted-outcome overlay when hovering an order. | [S] Into the Breach; [I] application |
| 2.8 | Draw spatial state in the world (range rings, placement previews, bars over units). Keep numbers to hover or the context panel; use bars, icons and colour for glanceable state. | [I] from Into the Breach and Anno |
| 2.9 | Alert recipe: minimap ping, a specific text or voice line naming the asset, an edge-of-screen arrow when off-camera, a jump-to-last-alert key, a scrollable alert log, and a per-type cooldown. | [S] components from 0 A.D., Warzone 2100, AoE, NS2 and Foxhole; [I] combination |
| 2.10 | Fix team colours for every mode (friendly cyan/blue, hostile red/orange) and keep those hues off neutral and environment art. | [I] |
| 2.11 | Check every unit with a silhouette test; at far zoom, switch to strategic icons. | [S] community silhouette analysis; [I] icon swap (Supreme Commander style, general knowledge) |
| 2.12 | Show hotkeys inside buttons and mirror every hotkey with a clickable control. | [S] Dos and Don'ts |
| 2.13 | Offer a hide-HUD key, a UI scale option and a tactical pause or slow-time. | [S] Homeworld 3 and They Are Billions |
| 2.14 | Apply the cut test: if a feature can't be shown clearly in the mode's existing UI language, simplify or cut it rather than add UI. | [S] Into the Breach and Beastieball |

## 3. Keep the gritty detail in the skin and make the mechanics bold

### Principles

The owner's instinct, that specificity cost fun, matches what designers with long track records say. Sid Meier calls gameplay "a psychological experience" in which the player is "the star" and should "feel like they're above average". He kept real-world decline out of Civilization because players want constant progress: "You cannot reward and reflect progress too much in a game" ([Game Developer](https://www.gamedeveloper.com/game-platforms/gdc-sid-meier-s-lessons-on-gamer-psychology)) **[S]**. He also observed that **players felt more like observers in real-time play than in turn-based play**, which is a direct warning for a real-time war map (same source) **[S]**. His test for a good decision: it involves a trade-off, is situational, lets players express a style, persists for a while, and is well informed ([Game Developer](https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions)) **[S]**.

Soren Johnson's "Theme is Not Meaning" calls theme "essentially the skin of the game": meaning comes from the mechanics the player actually uses ([Destructoid](https://vip-develop.destructoid.com/?p=62987)) **[S]**. That resolves the tension. A Cyberpunk-meets-Expanse tone can stay specific in names, codex entries and UI chrome while the mechanics underneath are exaggerated and few **[I]**. id Software used "push forward combat" as a one-line filter for every Doom mechanic, and dropped regenerating health because it made players stop. Its glory kills are spectacle that also pays out health and ammo ([GDC Vault](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in); [Bethesda](https://bethesda.net/en-AU/news/the-guts-and-gore-of-doom-glory-kills)) **[S]**. Into the Breach accepted that clarity "restricted our game design options considerably" ([Game Developer](https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-)) **[S]**. The rule of cool and clarity point the same way: fewer, louder, more readable mechanics.

Sci-fi strategy sells scale through deliberate exaggeration. Blizzard's Samwise Didier describes strong silhouettes, exaggerated proportions and "bold, saturated colors", with StarCraft II units designed to read as "very distinct and iconic" from the RTS camera ([GameSpot](https://www.gamespot.com/articles/blizzard-talks-starcraft-ii-art-design/1100-6171176/)) **[S]**. Homeworld 3 treats cinematic combat as a franchise pillar and invites players to "find the coolest camera angle" with a focus camera ([GamesBeat](https://gamesbeat.com/after-20-years-get-ready-for-homeworld-3s-massive-sci-fi-fleet-battles/)) **[S]**. To be fair to the other side, some writers defend photorealism as a valid goal ([Game Developer](https://www.gamedeveloper.com/design/photorealism-in-video-games-a-worthy-goal)) **[S]**. Their case is about visuals, though. For mechanics, the consensus is that realism comes second to gameplay ([Game Developer](https://gamedeveloper.com/design/between-realism-and-abstraction-the-boundaries-of-playability)) **[S]**.

### Checklist

| # | Action | Basis |
|---|---|---|
| 3.1 | Write a one-line fantasy filter (for example, "a frontier commander making bold calls in a gritty war") and judge every mechanic against it. | [S] Doom method; [I] wording |
| 3.2 | Run each "specific" detail through three tests: does it create a Meier-style interesting decision, does it pass the fantasy filter, does it make the player feel above average? If it fails all three, cut it, automate it, or move it into a tooltip or codex. | [S] Meier and id; [I] combined test |
| 3.3 | Keep accuracy in the flavour layer (names, codex, UI chrome, briefings). Make the underlying numbers fewer and more decisive. | [S] Johnson; [I] application |
| 3.4 | Audit upkeep, attrition and logistics on the war map. Any mechanic that mostly shows decline must also produce visible progress, or be cut. | [S] Meier progress rule; [I] audit |
| 3.5 | Pause or sharply slow the war map at decision points so the player acts rather than watches. | [S] Meier on real-time; [I] remedy |
| 3.6 | Exaggerate enemy silhouettes and colours (StarCraft style) so threats read as menacing at a glance. | [S] Blizzard art direction |
| 3.7 | Add a focus or cinematic camera for capital-ship kills and hero actions. | [S] Homeworld 3 |
| 3.8 | Make every spectacle pay off in play: orbital strikes, boarding actions and finishers grant resources, morale or a campaign effect. | [S] Doom glory kills; [I] application |
| 3.9 | Handle randomness carefully (visible odds, bad-luck protection), because players read bad rolls as the computer cheating. | [S] Meier; [I] remedies |

## 4. Make every hit land with a feedback ladder scaled to the camera

### Principles

Steve Swink defines polish as the audiovisual layer whose removal leaves the game working but less convincing ([Wikipedia: Game feel](https://www.wikipedia.org/wiki/Game_feel)) **[S]**. In Vlambeer's "Art of Screenshake" talk, Jan Willem Nijman makes a dull shooter compelling with about 30 small tweaks: impact effects, knockback, permanence, screen shake, hit pause, random enemy explosions ([Game Developer](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)) **[S]**. Strategy players complain in exactly these terms when it is missing. Age of Empires combat "feels floaty and lacks weight", like hitting air ([AoE forum](https://forums.ageofempires.com/t/the-combat-feels-floaty-and-lacks-weight/283790)) **[S]**, and a Homeworld Remastered modder found capital ships that "went boom and just disappeared" lacking ([Steam workshop](https://steamcommunity.com/workshop/filedetails/discussion/430491982/1742229167201143867)) **[S]**.

The best-documented numeric recipe is Squirrel Eiserloh's trauma-based shake, as implemented in Bevy's official example. **Trauma lives in 0..1 and decays at 0.5 per second. Shake equals trauma squared, driven by smooth noise, with a maximum of 10 degrees and 20 px** ([Bevy](https://bevy.org/examples/camera/2d-screen-shake/)) **[S]**. Squaring means small hits barely register and big ones are violent. Clamping at 1 means "300 enemies dying in one frame" don't add up ([Godot forum](https://forum.godotengine.org/t/game-feel-effects-that-stack-without-fighting-your-code-trauma-shake-real-time-hit-stop-and-apply-the-difference/146379)) **[S]**. A three.js demo of the same talk exists ([three.js discourse](https://discourse.threejs.org/t/camera-shake-or-much-damage-such-wow/8963)) **[S]**. Masahiro Sakurai's hit-stop method scales freeze length with attack strength, caps it, shakes the target in a shrinking pattern during the freeze, and **scales shake intensity with camera distance**. He limits hitstop where many fighters act at once ([Source Gaming](https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/)) **[S]**. That caution translates directly to an RTS **[I]**.

At strategy distances, the model to copy is Homeworld 3's staged damage. Large ships progress through light, heavy and critical stages, from thickening smoke to fire, hull breaches and sparks. Four damage types each have distinct visuals, and procedurally broken wrecks persist, so battle "scars" are readable at any distance without health bars ([GamingTrend](https://gamingtrend.com/news/homeworld-3-devs-release-new-blog-post-discussing-weapon-and-unit-damage)) **[S]**. In tower defence, deaths are so frequent that players struggle to tell whose unit died, which argues for faction-specific death visuals ([Ironhide forum](https://forums.ironhidegames.com/viewtopic.php?p=119837)) **[S]**. Accessibility caps the juice. Xbox guidelines treat flashes above about **3 per second covering about 20% or more of the screen** as a failure, and cite Halo Infinite's 0–100% sliders for shake, blur and full-screen effects ([XAG 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118); [XAG 117](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/117)) **[S]**. No source gives hit-stop frame counts, motion-sickness thresholds or three.js particle budgets. The numbers below are starting points to tune.

### Checklist

| # | Action | Basis |
|---|---|---|
| 4.1 | Implement trauma shake: 0..1, exponent 2, decay 0.5–1.0 per second, smooth noise sampled at separate offsets per axis, applied as a delta on top of camera motion. | [S] Bevy and Godot write-up |
| 4.2 | Tune for an RTS camera: max roll about 2–5 degrees; max offset about 0.5–1.5% of camera-to-target distance so shake looks the same at every zoom. | [I] adapted from Bevy and Sakurai |
| 4.3 | Starting trauma per event: about 0.1 small hit, 0.3 frigate kill, 0.6–1.0 capital ship death or base destroyed. Trigger shake only for events the player cares about (own losses, big kills, own base hit). | [I] |
| 4.4 | Build a feedback ladder: small hit = flash plus spark; small death = debris, a lasting scorch decal, a brief light; frigate death = shockwave ring plus small trauma; capital death = staged breakup over seconds, big flash, low sound hit, larger trauma, optional brief slow motion, persistent wreck; core loss = maximum plus UI alert. | [S] Homeworld 3 and Vlambeer elements; [I] ladder |
| 4.5 | Add staged damage states (smoke, fire, breaches) to large ships and FOB/station structures, with distinct visuals per damage type. | [S] Homeworld 3 |
| 4.6 | Keep wrecks, debris and scorch marks within a budget so the battlefield builds a visible history. | [S] Vlambeer permanence and Homeworld 3 wrecks; [I] budget |
| 4.7 | Hit stop: freeze only the attacker and victim (or slow their VFX), not the whole simulation. Reserve a short global freeze (about 50–100 ms) for rare set pieces. Time it on a real-time clock and let the lowest time scale win when stops overlap. | [S] Sakurai and Godot method; [I] durations |
| 4.8 | Give friendly and enemy deaths distinct visuals and sounds. | [S] Ironhide forum |
| 4.9 | Scale explosions, flashes and decals in screen space, with a minimum on-screen size, so they read when zoomed out. | [I] from Sakurai distance scaling |
| 4.10 | Juice the UI too: tween buttons, panel entries and resource counters with easing, and pop placements and upgrades with squash and stretch. | [S] Jonasson and Purho; MDN tween tutorial |
| 4.11 | Cap effect starts per frame (about 1 shake or hit-stop, 2–3 sounds). | [S] Godot write-up |
| 4.12 | Add sliders for screen shake (0–100%) and flash intensity, plus a reduce-motion toggle seeded from `prefers-reduced-motion`. Save all accessibility settings. | [S] XAG, Unity and MDN; [I] defaults |
| 4.13 | Keep full-screen flashes to 3 per second or fewer. | [S] XAG 118, GAG, WCAG |
| 4.14 | Performance: pool particles, use one short-lived light per explosion or fake it with additive sprites (three.js forward rendering pays per light), and tie particle counts to a quality setting. | [I] unsourced |

## 5. One roster across five modes, with results written back

### Principles

Games that join a strategic layer to tactical battles successfully use the same objects on both layers, with consequences flowing both ways. In XCOM, surviving soldiers "slowly become more badass" and losing one means losing "all the tactics they brought". Meanwhile strategic threats push back into missions ([Game Developer](https://www.gamedeveloper.com/design/a-deep-dive-into-xcom-and-xcom-2)) **[S]**. In **Total War: Three Kingdoms, every building on the campaign map appears in the settlement during battle, and battle damage carries back to the campaign** ([Wccftech](https://wccftech.com/total-war-three-kingdoms-interview/)) **[S]**. Dawn of War II's Chaos Rising gives each persistent hero a corruption meter moved by optional mission objectives ([Dawn of War II wiki](https://dawnofwar2.wiki.gg/wiki/Campaign_basics_(Chaos_Rising))) **[S]**. Into the Breach uses time travel to explain why one pilot carries over between timelines ([Kotaku](https://kotaku.com/into-the-breach-the-kotaku-review-1823365331)) **[S]**. Empire at War, the stated campaign model here, pauses galactic time during battles, and a reviewer said the interplay "makes every battle feel like part of a larger war" ([GameRevolution](https://www.gamerevolution.com/?p=36565)) **[S]**.

Spore is the cautionary tale. Critics called its early stages "prolonged tutorials", called the Tribe and Civ stages "breathtakingly simple", and named the shifts in camera, controls and rules "a major problem". **The part they praised was the creator: the player's own creations, the one thread running through every stage** ([Macworld](https://www.macworld.com/article/1136116/spore.html); [TechRaptor](https://techraptor.net/content/10-years-of-spore-a-reputation-well-deserved); [Destructoid](https://www.destructoid.com/destructoid-review-spore/)) **[S]**. Empire at War shows the milder version: its land battles were "clunky and drawn out" next to the space battles and dragged the loop down ([VideoGamer](https://www.videogamer.com/reviews/star-wars-empire-at-war-review)) **[S]**. Two-way consequences also carry a risk. In XCOM, when losses compound, "it's better to restart the game than keep playing" ([Game Developer](https://www.gamedeveloper.com/design/a-deep-dive-into-xcom-and-xcom-2)) **[S]**. Battle Brothers shows persistence alone is not enough; reviewers still flagged repetitive contracts ([RPG Codex](https://rpgcodex.net/content.php?id=10629)) **[S]**. No formal postmortem lists "disconnected modes" failures. The failure list behind the checklist is the researchers' synthesis **[I]**.

### Checklist

| # | Action | Basis |
|---|---|---|
| 5.1 | Use one shared roster of named commanders, squads and ships that exist on the war map and are the actual units in each mini-game. | [S] XCOM, Dawn of War II; [I] application |
| 5.2 | Write results back in detail, not just win or lose: losses, veterancy, visible scars and kill tallies, captured tech, morale, territory and supply. | [S] Three Kingdoms, XCOM, Homeworld 3 "laser scarring" |
| 5.3 | Make each mini-game feed another. The station builder sets base-defence turrets and fleet repair speed; a fleet win grants orbital support to the ground squad; losing base defence costs a war-map node. | [S] Three Kingdoms buildings rule; [I] mapping |
| 5.4 | Give each mini-game one optional objective with a campaign consequence. | [S] Chaos Rising |
| 5.5 | Explain carry-over in the fiction (a commander's neural log, squad chrome upgrades). | [S] Into the Breach; [I] example |
| 5.6 | Pause the war map while a mini-game runs. | [S] Empire at War |
| 5.7 | Transition with a camera zoom from the war-map node into the battle and back, not a menu jump. | [I] from Spore critique and the Homeworld sensors manager |
| 5.8 | Use one control scheme and HUD language across all modes (same select, move, attack and camera inputs; same zones from 2.1–2.2). | [I] from Spore critique |
| 5.9 | Playtest each mini-game alone for fun before linking it. Pick a "star" mode, keep the others short and punchy, and cut or merge any mode that stays thin. | [S] Empire at War, Spore; [I] remedy |
| 5.10 | Add comeback mechanics (reinforcement drafts, catch-up income, a mercy mission) so two-way consequences don't snowball. | [S] XCOM risk; [I] remedies |
| 5.11 | Show the campaign consequence on the result screen of every mini-game ("Cruiser *Kestrel* survived, veteran rank 2; Sector 4 supply +20%"). | [I] |

## 6. Recorded, capped and prioritised audio from CC0 and CC-BY sources

### Principles

The most cited audio problem in RTS games is **too many overlapping sounds, not the quality of each one**. Guy Somberg's GDC talk (in a secondhand summary) recommends capping instances of each sound type within a radius, plus a global cap and per-sound cooldowns ([GitHub PR summary](https://github.com/nick-vas/Godot_TestSuite/pull/59)) **[S]**. StarCraft II players reported that unit response sounds during rapid control-group switching cut frame rate ([Blizzard forum](https://eu.forums.blizzard.com/en/sc2/t/unit-response-sounds-lower-fps-ingame/923)) **[S]**. GameSpot's main complaint about Company of Heroes' praised audio was that units cut themselves off while acknowledging orders during fast micro ([GameSpot](https://www.gamespot.com/reviews/company-of-heroes-review/1900-6157430/)) **[S]**. For CoH3, Relic's audio designer described the goal as supporting readability while keeping an epic, cinematic mix ([Splashgames](https://www.splashgames.de/php/aktuelles/news/53745/company_of_heroes_3_pc___entwickler_tagebuch_zur_audio_kulisse_des_strategiespiels)) **[S]**. For loudness, Audiokinetic and Sony's guideline recommend **-24 LUFS integrated (±2 LU) and a true peak at or below -1 dBTP** for home titles. Sources disagree on mobile (-18 or -16 LUFS) ([Audiokinetic](https://audiokinetic.com/en/mastering-a-game-with-wwise-part1); [GANG IESD](https://www.audiogang.org/wp-content/uploads/2015/04/IESD-Mix-Ref-Levels-v03.02.pdf)) **[S]**. Layering (transient, body, tail), 3–5 variant takes with pitch and volume randomisation, and ducking are standard practice, but this research found no citable source for them. Treat them as convention **[I]**.

Adaptive music comes in two forms: horizontal re-sequencing (switching segments at musical boundaries) and vertical layering (fading stems over a continuous bed). Most shipped games mix the two ([Game Developer](https://www.gamedeveloper.com/audio/horizontal-resequencing-and-dynamic-transitions-for-game-music-composers)) **[S]**. Stingers are short one-shots in the current key, with several variants to avoid repetition ([Berklee Online](https://online.berklee.edu/takenote/?p=14985)) **[S]**. Stock music comes as stereo mixdowns, so a horizontal system is the realistic choice **[I]**. On the web, the AudioContext must be resumed from a user gesture, and Firefox blocks Web Audio until the user interacts ([MDN Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)) **[S]**. MDN says AAC in MP4 "is supported by all major browsers" and Vorbis does not play in Safari. Opus has the lowest latency but only "partial" Safari support on macOS ([MDN codecs](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Audio_codecs); [caniuse](https://caniuse.com/opus)) **[S]**. The WebView2 desktop build is Chromium, so Opus is safe there **[I]**.

### Where to source sounds and music legally

| Source | Licence | Attribution | Commercial use | Raw files in a public GitHub repo? |
|---|---|---|---|---|
| **Kenney** audio packs | CC0 | Not required | Yes | **Yes** ([Kenney](https://kenney.nl/support)) [S] |
| **Freesound** CC0 sounds | CC0 | Not required | Yes | **Yes**, but check each file ([Freesound FAQ](https://freesound.org/help/faq/)) [S] |
| **Freesound** CC BY 4.0 sounds | CC BY 4.0 | Required: title, username, link, licence | Yes | **Yes**, with credits [S] |
| Freesound CC BY-NC / Sampling+ | Non-commercial | Required | **No** money from the work | Avoid for any monetised project [S] |
| **OpenGameArt** | Per asset (CC0, CC-BY, CC-BY-SA, GPL...) | Depends | Depends | CC0 and CC-BY yes; check SA and GPL obligations ([OpenGameArt](https://opengameart.org/content/secret-lake)) [S]; FAQ not fetched |
| **Sonniss GDC bundles** | Royalty-free, licence v2.0 (27 Aug 2026) | Not required | Yes, unlimited projects | **No.** It bars supplying the sounds "as sound effects" to others, and bars AI training ([Sonniss](https://sonniss.com/gdc-bundle-license/)) [S]. Committing raw files very likely counts as publishing them [I] |
| **Zapsplat** | Free tier credits "ZapSplat"; premium needs no credit | Free tier: yes | Yes, inside an end product | **No.** Standalone redistribution is barred ([Zapsplat](https://www.zapsplat.com/license-agreement)) [S, from search excerpts; verify by hand] |
| **Pixabay** SFX and music | Pixabay Content Licence | Not required | Yes | **Grey area.** No standalone distribution in substantially the same form ([Pixabay](https://pixabay.com/service/license-summary/)) [S]; treat like Sonniss [I] |
| BBC Sound Effects (RemArc) | Personal, educational, research | Required | **No** | **Avoid** ([TechRadar](https://www.techradar.com/news/the-bbc-is-letting-you-download-more-than-16000-free-sound-effect-samples)) [S, secondary] |
| **Scott Buckley** (cinematic orchestral) | CC-BY (version not stated) | Required | Yes | **Yes**, with credit. Registered with a Content ID-style system, so streamers may get claims; a claims-release page exists ([FAQ](https://www.scottbuckley.com.au/library/faq/)) [S] |
| **Kevin MacLeod / Incompetech** | Creative Commons, or a paid Standard Licence | CC: required; paid: not | Yes | **Yes**, with credit ([Incompetech](https://incompetech.com/music/royalty-free/licenses/)) [S]; exact CC version not confirmed |
| **Alexander Nakarada** (Serpent Sound Studios) | Commonly credited as CC BY 4.0 | Required | Yes | Likely yes ([itch.io example](https://itch.io/post/6602338)) [S, secondary; verify on serpentsoundstudios.com] |
| **Musopen** recordings | Public-domain dedication | Courtesy only | Yes | **Yes**, but mostly chamber and solo classical, not "epic"; non-US and user uploads may not be PD ([Musopen FAQ](https://musopen.org/faq/)) [S] |

For "grand orchestral sci-fi" at no cost, Scott Buckley and Kevin MacLeod fit best. Both need credit, and Buckley's Content ID registration should go in the streamer notes **[I]**.

### Checklist

| # | Action | Basis |
|---|---|---|
| 6.1 | Replace synthesized chirps with recorded assets: Kenney and Freesound CC0 first, then Freesound CC-BY and OpenGameArt CC0/CC-BY. | [S] licences |
| 6.2 | Add `CREDITS.md` (or `assets/audio/LICENSES`) listing every file's title, author, URL and licence; show the same credits in-game. | [S] Freesound credit format; [I] file |
| 6.3 | Keep Sonniss, Zapsplat and (conservatively) Pixabay files out of the public tree: a git-ignored folder packed only into release builds. | [S] licence terms; [I] method |
| 6.4 | Never use NC-licensed or BBC RemArc audio. | [S] |
| 6.5 | Music: Scott Buckley or Kevin MacLeod tracks for explore, tension, combat, victory and defeat; credit them; tell streamers about possible Content ID claims. | [S] FAQs; [I] track set |
| 6.6 | Horizontal music system: crossfade between tracks on a bar line or over 2–4 s, keep combat music 10–20 s after fighting stops, add short victory, defeat and "enemy sighted" stingers, optionally lay a percussion-only loop over explore music for tension. | [S] technique; [I] timings |
| 6.7 | Cap instances per sound type within a radius, add a global voice cap and per-sound cooldowns, and allow at most 2–3 new sounds per frame. | [S] Somberg summary and Godot write-up |
| 6.8 | Play one acknowledgement bark per command (not per unit), and never let a unit's new bark cut off its previous one mid-line. | [S] CoH and SC2 evidence; [I] rule |
| 6.9 | Mix priority: (1) critical alerts and advisor voice, (2) the player's command and UI feedback, (3) on-screen combat near camera centre, (4) distant combat collapsed into a "battle bed", (5) ambience. Duck music under (1). | [I] |
| 6.10 | Build each important SFX from layers (transient, body, tail), use 3–5 takes, and randomise about ±2 semitones and ±2 dB. Base distance attenuation on the camera's look-at point. | [I] unsourced convention |
| 6.11 | Match audio weight to the feedback ladder in 4.4: low-frequency hits for capital deaths, distinct faction death sounds. | [I] |
| 6.12 | Master to about -24 LUFS integrated with a -1 dBTP ceiling; offer a louder (-16 to -18 LUFS) laptop or mobile profile if needed. | [S] Audiokinetic, ITU, GANG |
| 6.13 | Start or resume the AudioContext on the first click or keypress (the title screen's "Start" works). | [S] MDN |
| 6.14 | Formats: Opus for the WebView2 build; add AAC (.m4a) fallbacks chosen with `canPlayType()` for browser builds; avoid Vorbis for Safari. Avoid MP3 for loops because of encoder padding. | [S] MDN and caniuse; [I] pairing and loop note |
| 6.15 | Decode short SFX into AudioBuffers up front; stream music through `<audio>` via MediaElementAudioSourceNode. | [S] MDN pattern; [I] split |
| 6.16 | Give separate volume sliders for music, SFX, voice and UI. | [I] |

## What remains uncertain

Several gaps limit precision. No source gives timed first-action benchmarks, retention figures for strategy tutorials, hit-stop durations, motion-sickness thresholds for shake, or alert cooldown timings, so all numbers marked [I] are starting points for playtests. The Zapsplat, BBC, Nakarada and Musopen terms came from secondary sources or search excerpts, and the Incompetech and Scott Buckley CC versions were not confirmed. Check those pages by hand before committing files. Primary developer sources on StarCraft II's HUD, death system and voice limiting were not retrievable, so those points rest on community analysis.

## Conclusion

The research reframes the owner's worry. Specificity is not the enemy of fun; specificity in the wrong layer is. The precise, gritty Expanse texture belongs in names, codex and UI chrome, where it costs the player nothing. In the mechanics and HUD, every specific number the player must read and remember costs attention a newcomer doesn't have. The same discipline answers "information dense" and "rule of cool" at once. Into the Breach's habit of cutting whatever cannot be shown is what made it both clear and exciting.

The highest-leverage change is probably not any single mode but the connective tissue. A shared roster of named ships and squads with visible scars, two-way results and one control and HUD language turns five thin games into one war. It also gives the juice and audio work something to land on: a capital ship's staged breakup matters far more when it is the *Kestrel* the player has kept alive for six missions. A sensible order of work is to cut and unify first (sections 2, 3 and 5), then rebuild the first session of each mode (section 1), then add feel and recorded audio (sections 4 and 6). Each mode should be playtested alone before being linked, because one weak mode drags the whole loop down.

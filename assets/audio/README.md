# The sound bank: recorded sounds and music

Every game plays its sounds through `js/core/soundbank.js`. A sound listed in `manifest.json` with a file here plays
the recording; a sound with no file plays the game's own made-in-code voice as before. So files can be added one at a
time, and nothing breaks while the bank is empty.

## Adding a sound

1. Put the file in `sfx/` (effects) or `music/` (tracks). Use `.ogg` (Opus or Vorbis) or `.mp3`, mono for effects,
   about -24 LUFS for music and no louder than the others for effects. Keep effects short and trimmed.
2. List it in `manifest.json` under its id (the ids are below). Several files for one id: one is picked at random.

```json
{
  "sfx": {
    "explosion_big": { "files": ["sfx/explosion_big_1.ogg", "sfx/explosion_big_2.ogg"], "vol": 0.9, "max": 3 }
  },
  "music": {
    "combat": { "files": ["music/combat_theme.ogg"], "vol": 0.7 }
  }
}
```

`vol` is its level (0 to 1), `max` how many copies may play at once (default 4), `rate` how far each copy's pitch may
wander (default 0.05).

3. Add a line to `CREDITS.md`: the file, its author, where it came from and its licence.

## Licences (docs/BEST-PRACTICES.md, section 6)

- **Fine here, in the public repo:** CC0 (Kenney, CC0 files on Freesound and OpenGameArt) and CC-BY with a credit in
  `CREDITS.md` (Scott Buckley, Kevin MacLeod and other CC-BY music).
- **Not in the public repo:** Sonniss GDC bundles, Zapsplat and Pixabay files may go in builds you ship, but not as loose
  files in this public folder.
- **Never:** anything marked non-commercial (NC), and BBC Sound Effects.

## The ids

Music states: `menu`, `calm`, `tension`, `combat`, `victory`, `defeat`.

Shared effect ids (each game adds its own below as it wires them):

| id | what |
|---|---|
| `ui_click` | a button pressed |
| `ui_confirm` | a choice made, a game started |
| `ui_alert` | something needs you (an alert, an attack coming) |
| `explosion_small` | a grenade, a small blast |
| `explosion_big` | a vehicle or building destroyed |
| `explosion_huge` | a capital ship's reactor going, a big building falling |
| `gun_rifle` | a rifle shot |
| `gun_heavy` | a heavy gun, a turret |
| `cannon_ship` | a warship's main gun, through the hull |
| `missile_launch` | a missile or torpedo away |
| `impact_metal` | a hit on armour or a hull |
| `build_place` | something placed |
| `build_done` | something finished building |
| `dropship` | a dropship or shuttle passing, landing |

### Where the fleet battle uses them (js/space/sound.js, `BANK`)

`cannon_ship` our heavy guns and main batteries (through the hull: low-passed and ringing); `impact_metal` hits on our
plating, and theirs felt far off; `explosion_big` a torpedo through our armour, a small ship blowing apart;
`explosion_huge` a capital ship's reactor; `missile_launch` missile cells and torpedo tubes (a torpedo a shade lower);
`ui_alert` a torpedo locking on one of ours. Music: `tension` on the approach, `combat` once the lines meet (held about
14 s after the fighting cools), `victory`, `defeat`, and `calm` for a draw.

### Where FOB Commander uses them (js/base/wavesound.js)

FOB Commander (js/base/wavesound.js) plays `gun_heavy` (the turrets), `gun_rifle` (the troopers), `explosion_small`,
`explosion_big` and `explosion_huge` (kills, shells, breaches, the silo), `dropship`, `build_place`, `build_done`, and
these of its own; and the music states `calm` (building), `tension` (a wave close), `combat` (a wave), `victory` and
`defeat` (as one ends):

| id | what |
|---|---|
| `siren` | the base's attack siren: a wave coming, the shield down |
| `wave_cleared` | a wave broken: a short victory sting |
| `wave_lost` | the base overrun: a short sting the other way |

### Where the ground fight uses them (js/ground/audio.js, js/ground/music.js)

**The ground fight** (`js/ground/audio.js`, `js/ground/music.js`) plays these shared ids: `gun_rifle` (rifles, SMGs),
`gun_heavy` (machine guns, autocannons, mech guns), `missile_launch` (rockets), `cannon_ship` (the gunner's ship gun),
`explosion_small` / `_big` / `_huge` (by the blast's size; a grenade is small, a base or a nuke huge), `impact_metal`
(a dropship's cargo hitting the ground), `dropship`, `pod_land`, `ally_down`, `ui_click`, `ui_confirm`, `ui_alert`; and the
music states `menu`, `calm` (on the march), `tension` (the enemy near; the briefing), `combat` (a firefight, a swarm),
`victory`, `defeat`. The enemy's own guns and voices stay synth: each faction sounds like itself.

Its own ids:

| id | what |
|---|---|
| `pod_land` | a drop pod or supply canister slamming into the ground (the ground fight) |
| `ally_down` | one of ours goes down: a Vanguard or a trooper (the ground fight; not an enemy's death) |

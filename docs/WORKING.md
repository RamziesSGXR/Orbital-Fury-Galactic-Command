# How the work is done (for every session)

Orbital Fury: Galactic Command is Ramzies' game. One **hub** session merges, tests, writes the version notes and
pushes. **Fork** sessions each own one game, in their own git worktree and branch. This file is what a fork needs;
read it first, then your brief.

## What to read, in this order
1. `docs/FEEDBACK.md`: what Ramzies said when he played, in his words, each item with an owner. **It comes first and
   outranks every guide.** The second half is the direction checked against the build: gaps, each with an owner.
2. `docs/BEST-PRACTICES.md` (3 December 2026): the research behind "rule of cool and fun first": the first minutes,
   a clear screen, game feel, connected modes, audio and its licences. Each section ends in a checklist; use it.
3. `docs/DIRECTION.md`: the identity block at the top ("Cyberpunk 2077 meets the Expanse"; Empire at War's campaign,
   StarCraft's enemies and punch), then "Now, next, later".
4. Your game's guide in `docs/vision/`, and `docs/ASSETS.md` if you touch models (one model for one thing; each side's
   design language; the realism checklist).
5. Your hand-over note in the notes folder (below), if your game had a session before you.

## How questions are settled
Ramzies: "use our direction as the guide and as best you can just answer the questions and build it out, we'll do
tons of changes based on player feedback, but we need to be able to test our ideas". Decide by FEEDBACK.md, then the
direction, then your guide; build; write each call under "Decided by the direction" in your notes file. Ask him only
when two readings would make very different games, and then send the picture in the same message as the question.

## Your worktree and branch
- Work only in your worktree (`C:\Users\rober\Documents\ofgc-<name>`), on your branch. Never commit to main, never
  merge into main, never push: the hub does that. Merge main into your branch when the hub says main has moved.
- Commit as `RamziesSGXR <RamziesSGXR@users.noreply.github.com>`: pass
  `-c user.name=RamziesSGXR -c user.email=RamziesSGXR@users.noreply.github.com` on every commit and merge.
  End every commit message with the Co-Authored-By line your session was given. Never put his real name or email
  anywhere.
- One piece of work, one commit, that leaves the game playable. Say in the message which FEEDBACK.md line it answers.
- **Never put a comment in the middle of a line that has more code after it.** It has swallowed code four times.
  Comments go on their own line or at the very end. Run `node --check` on every file you change.
- Don't bump VERSION, the README or NEWS. Send the hub a paragraph "for the notes" with each piece.

## Testing
- Serve your worktree on your own port (`python -m http.server <port>` from the worktree) and run tests with
  `BASE=http://localhost:<port>`. Node is at `/c/Program Files/nodejs`; `CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe'`;
  `PYTHONUTF8=1`. `bash test/all.sh <group>` runs a group: menu, warmap, ground, base, station, space, whole.
- Every test browser starts with `--mute-audio`. Run one browser at a time.
- Run your game's group before you report a piece ready, and the group of any other game your change touches.
- In Playwright, `wait_for_function` calls an expression that evaluates to a function: wait on a true/false value.
- The hub runs every suite once at the end of a round. When it says its run is on, keep your browser closed.

## Models
Blender only headless: `E:\SteamLibrary\steamapps\common\Blender\blender.exe -b --factory-startup --python <script>`.
Never touch his open Blender scene. Scripts in `tools/blender/` build `assets/models/`. `test/floating.py` checks for
loose pieces (scipy is not installed: a numpy stand-in is in the notes folder under `scipy-standin/`; put it on
PYTHONPATH). Pictures of every model you change go in the notes folder, before and after.

## The game on his computer
He plays main from the desktop shortcut "Galactic Command (latest)": the game in its own window (WebView2, built from
`tools/app/Game.cs`), not a browser. Never open the game for him in a browser or give him a URL to play. F5 and F11
belong to that window: no game binds them.

## The controls and the menu, the same in every game
W A S D and the arrows move the view; the wheel zooms; the right or middle button turns it; Space pauses; Esc cancels
what is in hand, then clears the selection, then opens the menu; left click selects, right click orders; 1 to 9 are
the game's tools or abilities (never on W A S D). PAUSED shows the same way everywhere. One menu panel in the middle of
the screen, the same in every game.

## Notes and messages
- The notes folder: `C:\Users\rober\AppData\Roaming\Claude\side-session-notes\local_29d8c5a5-cf0e-46a3-8df4-9897f0258874\`.
  Keep your notes in your game's file there (war-map.md, fleet-battle.md, ground.md, fob.md, station.md) with a short
  "Hand-over" at the top that a new session could start from.
- Hand-offs between games (what one game passes to another and gets back) are written in war-map.md under
  "Hand-offs, round 2". New fields only; every game must work with any of them missing.
- Tell the hub when a piece is ready: one short message with the commit id, the tests you ran, which FEEDBACK.md line
  it answers, and the paragraph for the notes. The hub's messages are your working order.

#!/bin/bash
# Every check, one line each: bash test/all.sh [menu|warmap|ground|base|station|space|whole]  (needs the game served on :8080)
cd "$(dirname "$0")/.."
# (GC 0.93) on Windows (Git Bash) the tests use the installed Chrome; elsewhere CHROME, or /usr/bin/google-chrome
[ -z "$CHROME" ] && [ -f "/c/Program Files/Google/Chrome/Application/chrome.exe" ] && export CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe'
export PYTHONUTF8=1     # (and the scripts' prints in UTF-8: Windows' console code page cannot show every character)
(curl -s -o /dev/null http://localhost:8080/ || pgrep -f "http.server 8080" >/dev/null 2>&1 || (python3 -m http.server 8080 >/dev/null 2>&1 &)); sleep 1
run() { local out; out=$(timeout "${T:-280}" "$@" 2>&1); local c=$?; printf '%-5s %-28s %s\n' "$([ $c -eq 0 ] && echo PASS || echo FAIL)" "${*:2}" "$(echo "$out" | grep -v '^no page errors' | tail -1 | cut -c1-110)"; }
case "${1:-all}" in
  menu)    for t in roster.py menu_saves.py menu_front.py fleetbg.py; do run python3 test/$t; done; T=420 run python3 test/menu.py ;;     # (step 6: the old war room's own tests retired with it; the campaign is the warmap group)
  ground)  run python3 test/mission.py victory; run python3 test/mission.py defeat; for t in field.py enemies.py props.py air.py view.py sites3d.py; do run python3 test/$t; done; run python3 test/enemies.py grass bots; run python3 test/enemies.py grass lizards; run python3 test/allies.py grass bots; run python3 test/allies.py grass lizards; run python3 test/downed.py; run python3 test/team.py; run python3 test/troops.py; run python3 test/mother.py; run python3 test/orders.py; run python3 test/heart.py; run python3 test/forward.py; run python3 test/raid.py; run python3 test/cutin.py; run node test/strains.mjs; run node test/forward.mjs; run node test/raid.mjs; run node test/paths.mjs quick; T=600 run python3 test/worlds.py ;;
  base)    run python3 test/base_landing.py; run python3 test/base_waves.py; run python3 test/sites.py base; run python3 test/people.py base; run python3 test/buildings.py; run python3 test/base_ui.py; run python3 test/base_fixes.py; run python3 test/base_offices.py; run python3 test/base_fx.py; run python3 test/base_found.py; run python3 test/base_walls.py; run python3 test/base_setup.py; run python3 test/surface.py ;;
  station) run python3 test/sites.py orbit; run python3 test/people.py orbit; run python3 test/joins.py; run python3 test/station_ui.py; T=420 run python3 test/station_raid.py ;;
  whole)   T=560 run node test/games.mjs; T=560 run node test/space.mjs; run node test/station_spin.mjs; run node test/station_raid.mjs; run node test/station_types.mjs ;;     # (GC 0.99.7) the station's turning rims; its raids as fleet battles
  space)   T=420 run python3 test/space_ui.py; T=600 run python3 test/space_touch.py; T=420 run python3 test/space_controls.py ;;     # (GC 0.99) the fleet battle from the menu; its rules are test/space.mjs, in whole
  warmap)  run node test/warmap.mjs; T=420 run python3 test/warmap_ui.py; T=420 run python3 test/warmap_posts.py; T=420 run python3 test/warmap_maps.py; T=420 run python3 test/warmap_vg.py; T=480 run python3 test/warmap_vg_land.py; T=420 run python3 test/warmap_vg_map.py; T=420 run python3 test/warmap_vg_arm.py; T=420 run python3 test/warmap_foes.py; T=420 run python3 test/warmap_guide.py; T=480 run python3 test/warmap_pacify.py ;;     # (the war map, CAMPAIGN.md step 2) its rules headless, then from the menu
  all)     for g in menu warmap ground base station space whole; do echo "== $g"; bash "$0" $g; done ;;
esac

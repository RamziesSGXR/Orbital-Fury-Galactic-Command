# (step 4, piece 3) The Vanguard teams on the map (js/warmap/vanguards.js, vgscreen.js, panels.js marks, js/modes/warmap.js):
#   python3 test/warmap_vg_map.py [out]   a new war: the team's orders on the Vanguards screen; ONTO THE GROUND at the
#                                         capital (its badge by the world); SEND IN ITS OWN BOAT, then a colony clicked on
#                                         the map: the badge goes along the lane, the trip in WHAT'S COMING, and it arrives
#                                         on the ground there (the world panel says it helps, and a ground building there goes
#                                         faster); sent back to the capital it goes aboard the 1st Fleet resting there; with a
#                                         bigger fleet, RAISE TEAM 2 (five recruits at the capital, arriving), the team chooser
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
def war(pg): pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1000)
paused = lambda pg: pg.evaluate("document.getElementById('th-pause').classList.contains('on')")
def run_days(pg, n):     # the map runs n days, then pauses again
    if paused(pg): pg.click('#th-pause')
    pg.wait_for_function(f"gc.mode.war.day >= {pg.evaluate('gc.mode.war.day') + n}", timeout=120000)
    if not paused(pg): pg.click('#th-pause')
    pg.wait_for_timeout(300)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#b-new'); pg.wait_for_selector('.wm-setup', timeout=10000)
    pg.click('.wm-setup [data-g=guide][data-k=off]')     # (a guided war stops at its first threat: this test runs days unattended)
    pg.click('.wm-setup [data-g=new]'); war(pg)
    # the Foundry kept out of it (its fleets gone), so nothing interrupts; a colony of ours to go to
    W = pg.evaluate("""(() => { const g = gc.mode.war; for (const f of g.fleets.filter((f) => f.side === 'foundry')) g.drop(f); g.ai.foundry.t = 1e9;
      const cap = g.capitalOf('fed'), col = g.worlds.filter((w) => w.owner === 'fed' && !w.capital).sort((a, b) => g.routeDays(cap.id, a.id) - g.routeDays(cap.id, b.id))[0];
      return { cap: cap.id, capName: cap.name, col: col.id, colName: col.name, fleet: g.teams[0].fleet }; })()""")
    pg.keyboard.press('v'); pg.wait_for_selector('#wm-vg .vg-move', timeout=5000)
    mv = pg.inner_text('#wm-vg .vg-move'); print('orders:', mv.replace('\n', ' '))
    assert 'ONTO THE GROUND AT' in mv.upper() and 'SEND IN ITS OWN BOAT' in mv.upper(), 'the team has no orders aboard its fleet'
    pg.click('#wm-vg [data-vg=disembark]'); pg.wait_for_timeout(300)
    assert pg.evaluate("gc.mode.war.teams[0].fleet === null && gc.mode.war.teams[0].world === %d" % W['cap']), 'the team did not go onto the ground'
    assert 'On the ground at' in pg.inner_text('#wm-vg .vg-where'), 'the screen does not say the team is on the ground'
    assert 'BOARD THE 1ST FLEET' in pg.inner_text('#wm-vg .vg-move').upper(), 'on the ground, the team cannot board the fleet there'
    pg.screenshot(path=f'{out}/vgm-orders.png')
    # off in its own boat to the colony: the order, then the world clicked on the map
    pg.click('#wm-vg [data-vg=send]'); pg.wait_for_timeout(300)
    assert pg.evaluate("!gc.mode.vg") and 'Click the world to send' in pg.inner_text('#wm-tip'), 'SEND did not ask for a world'
    pg.evaluate(f"document.querySelector('#wm-marks [data-world=\"{W['col']}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}))"); pg.wait_for_timeout(300)
    trip = pg.evaluate("gc.mode.war.teams[0].trip"); print('trip:', trip)
    assert trip and trip['goal'] == W['col'], 'the team did not set off for the colony'
    assert pg.evaluate("!!document.querySelector('#wm-marks .wm-tm.boat')"), 'no badge for the team in its boat'
    assert f"Team 1" in pg.inner_text('#wm-list') and W['colName'] in pg.inner_text('#wm-list'), "the trip is not in WHAT'S COMING"
    run_days(pg, trip['days'] * 0.5); pg.screenshot(path=f'{out}/vgm-boat.png')
    run_days(pg, trip['days'] * 0.6 + 0.2)
    st = pg.evaluate("(() => { const t = gc.mode.war.teams[0]; return { world: t.world, fleet: t.fleet, trip: t.trip }; })()"); print('arrived:', st)
    assert st['world'] == W['col'] and st['fleet'] is None and not st['trip'], 'the team is not on the ground at the colony'
    assert pg.evaluate("!!document.querySelector('#wm-marks .wm-tm:not(.boat)')"), 'no badge by the world where the team waits'
    # it helps there: the world panel says so, and a ground building goes faster
    pg.evaluate(f"document.querySelector('#wm-marks [data-world=\"{W['col']}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}))"); pg.wait_for_timeout(500)
    assert 'build 50% faster' in pg.inner_text('#wm-world'), 'the world panel does not say the team helps'
    pg.screenshot(path=f'{out}/vgm-help.png')
    b = pg.evaluate(f"""(() => {{ const g = gc.mode.war, w = g.W({W['col']}); g.credits.fed = 5000; const i = w.slots.indexOf(null); return i >= 0 && g.buildGround(w.id, i, 'mine') ? w.gBuild.left : null; }})()""")
    d0 = pg.evaluate("gc.mode.war.day"); run_days(pg, 2); left = pg.evaluate(f"gc.mode.war.W({W['col']}).gBuild && gc.mode.war.W({W['col']}).gBuild.left"); d1 = pg.evaluate("gc.mode.war.day")
    print('mine: days', b, '->', left, 'in', round(d1 - d0, 2))
    assert b and (left is None or b - left > (d1 - d0) * 1.3), 'the building did not go faster with the team there'
    # sent back to the capital: aboard the 1st Fleet resting there
    pg.keyboard.press('v'); pg.wait_for_selector('#wm-vg [data-vg=send]', timeout=5000); pg.click('#wm-vg [data-vg=send]'); pg.wait_for_timeout(200)
    pg.evaluate(f"document.querySelector('#wm-marks [data-world=\"{W['cap']}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}))"); pg.wait_for_timeout(200)
    run_days(pg, pg.evaluate("gc.mode.war.teams[0].trip ? gc.mode.war.teams[0].trip.days + 0.3 : 0.3"))
    assert pg.evaluate("gc.mode.war.teams[0].fleet") == W['fleet'], 'sent to the capital, the team did not go aboard the fleet resting there'
    # a bigger fleet: room for a second team; RAISE TEAM 2
    pg.evaluate("(() => { const g = gc.mode.war, cap = g.capitalOf('fed'); cap.station = 5; for (let i = 0; i < 2; i++) g.shipDone(cap, { key: 'fed_cruiser' }); g.credits.fed = 5000; })()")
    pg.keyboard.press('v'); pg.wait_for_selector('#wm-vg [data-vg=raise]', timeout=5000)
    print('raise:', pg.inner_text('#wm-vg [data-vg=raise]'))
    pg.click('#wm-vg [data-vg=raise]'); pg.wait_for_timeout(300)
    two = pg.evaluate("(() => { const t = gc.mode.war.teams[1]; return t && { n: t.n, world: t.world, due: t.members.map((m) => m.due) }; })()"); print('team 2:', two)
    assert two and two['world'] == W['cap'] and all(d == 6 for d in two['due']), 'the second team was not raised at the capital, on its way'
    assert pg.evaluate("document.querySelectorAll('#wm-vg .vg-tsel [data-vg=team]').length") == 2, 'no chooser for two teams'
    assert pg.inner_text('#wm-vg .vg-mem .st').startswith('ARRIVES'), 'the new team is not shown arriving'
    pg.screenshot(path=f'{out}/vgm-raise.png')
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

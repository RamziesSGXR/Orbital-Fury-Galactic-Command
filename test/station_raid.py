# The station's raids are fleet battles (docs/vision/station.md section 9, item 7): python3 test/station_raid.py [out]
#   - a raid on the station played alone, arrived: its card (yours, theirs, the odds) and the station paused; RESOLVE settles it
#   - another: FIGHT IT opens the fleet battle with the station as built, its gun platforms and its guard against the raiders;
#     won, BACK TO THE STATION comes back to the station with the raid settled and the parts it hit as faults (repair tasks)
#   - a third, left waiting: the station opened again asks again
# BASE: the served game (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768}); pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/'); pg.evaluate("localStorage.clear(); localStorage.setItem('ofgc.guide.orbit','1')"); pg.reload(); pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(500)
    def open_station():
        pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(300); pg.click('#t-page .gcard[data-g=orbit]'); pg.wait_for_timeout(800)
        for sel in ['#f-go', '#modal [data-x=close]', '.or-setup [data-g=go]', '[data-act=slot][data-g=orbit][data-n="0"]']:
            if pg.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); return !!e && e.offsetParent !== null; }})()"): pg.click(sel); pg.wait_for_timeout(500)
        pg.wait_for_function("gc.state === 'orbit' && document.getElementById('trans').hidden && gc.mode.station", timeout=120000); pg.wait_for_timeout(1500)
    open_station()
    S = lambda js: pg.evaluate(f"(() => {{ const st = gc.mode.station; return {js}; }})()")
    paused = lambda: pg.evaluate("document.getElementById('th-pause').classList.contains('on')")
    def raid():     # a raid of a level 3 station, brought to the door
        if paused(): pg.click('#th-pause')
        S("(st.tier = Math.max(st.tier, 2), st.guard = st.guardWant(), st.raid = null, st.callRaid(), st.raid.t = 9999, 1)")     # (its guard as built by a station that has been running: the yard)
        pg.wait_for_selector('.or-raid', timeout=20000); pg.wait_for_timeout(300)
    # a station of a few parts, built (under three, the fleet battle puts a stand-in of its level in the fight, whose parts are not these)
    S("(st.credits += 5000, [['core', 1, 1], ['gunmount', 1, 0], ['dockport', 1, 2], ['solar', 1, 5]].forEach(([t, h, q]) => { const r = st.build(t, h, q, 0); const p = r.ok && st.parts.get(r.id); if (p) { p.state = 'active'; p.prog = 1; } }), st._refresh(), gc.mode.store(), 1)")
    print('parts:', S("[...st.parts.values()].map((p) => p.type).join(' ')"))
    # 1. arrived: the card; RESOLVE
    raid()
    card = pg.inner_text('.or-raid'); print('card:', card.replace('\n', ' | ')[:300])
    assert 'RAID ON' in card and 'YOURS' in card and 'Its guard' in card and 'gun platform' in card and 'RESOLVE' in card and 'FIGHT IT' in card, 'the raid card is not as it should be'
    assert paused() and S("st.raid.state") == 'wait', 'the station is not paused with the raid waiting'
    pg.screenshot(path=f'{out}/station-raid-card.png')
    pg.click('.or-raid [data-r=resolve]'); pg.wait_for_timeout(600)
    assert S("st.raid") is None and not paused(), 'resolved, the raid is still there or the station still paused'
    print('resolved:', S("{ won: st.stats.raidsWon, lost: st.stats.raidsLost, dark: [...st.parts.values()].filter((p) => p.fault).length }"))
    # 2. FIGHT IT: the fleet battle, the station as built, its platforms and its guard
    raid(); pg.click('.or-raid [data-r=fight]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle", timeout=120000); pg.wait_for_timeout(2500)
    B = lambda js: pg.evaluate(f"(() => {{ const b = gc.mode.battle; {js} }})()")
    sides = B("const a = b.ships.filter((s) => s.side === 'a').map((s) => s.cls === 'station' ? 'station' : s.key), o = b.ships.filter((s) => s.side === 'b').map((s) => s.key); return { a, b: o, raid: b.raid, leave: document.getElementById('th-leave').textContent, kind: document.getElementById('th-kind').textContent };")
    print('battle:', sides)
    a = sides['a']
    assert 'station' in a and a.count('fed_platform') == 3 and a.count('fed_corvette') == 2 and a.count('fed_frigate') == 2 and sides['raid'] and sides['leave'] == 'TO THE STATION', 'the fleet battle does not have the station, its platforms and its guard'
    pg.screenshot(path=f'{out}/station-raid-battle.png')
    # one of the station's parts shot to a fifth, then the raiders gone: won
    # (GC 0.99.12: the raid resolved before it is random and can leave every part that can be hit down; then one is brought back to be hit)
    hit = B("const s = b.ships.find((x) => x.cls === 'station'); let i = s.parts.findIndex((p) => p.alive); if (i < 0) { i = 0; s.parts[0].alive = true; } s.parts[i].hp = s.parts[i].hpMax * 0.2; for (const x of b.ships) if (x.side === 'b') x.dead = true; for (let k = 0; k < 60 && !b.over; k++) b.step(1 / 30); return { over: b.over, part: i };")
    pg.wait_for_selector('#modal [data-x=map]', timeout=20000); btn = pg.inner_text('#modal [data-x=map]'); print('result button:', btn)
    assert btn == 'BACK TO THE STATION', 'the result does not go back to the station'
    pg.click('#modal [data-x=map]')
    pg.wait_for_function("gc.state === 'orbit' && document.getElementById('trans').hidden && gc.mode.station", timeout=120000); pg.wait_for_timeout(1500)
    after = S("{ raid: st.raid, won: st.stats.raidsWon, dark: [...st.parts.values()].filter((p) => p.fault).map((p) => p.type) }"); print('back:', after)
    assert after['raid'] is None and after['won'] >= 1 and len(after['dark']) >= 1, 'back at the station, the raid is not settled or the part hit is not a fault'
    pg.screenshot(path=f'{out}/station-raid-back.png')
    # 3. a raid left waiting: the station opened again asks again
    raid(); pg.evaluate("gc.app.leavePost()")
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(400)
    assert not pg.evaluate("!document.getElementById('modal').hidden && !!document.querySelector('.or-raid')"), 'the raid card is left over the menu'
    open_station(); pg.wait_for_selector('.or-raid', timeout=20000)
    assert S("st.raid && st.raid.state") == 'wait', 'the raid left waiting did not ask again'
    pg.click('.or-raid [data-r=resolve]'); pg.wait_for_timeout(500)
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

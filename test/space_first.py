# (December 2026) The fleet battle's first fight: python3 test/space_first.py [out]   (BASE=http://localhost:port)
#   - a newcomer clicking the FLEET BATTLE card is put straight into the first fight: no setup, no briefing, not paused
#   - the first shot within seconds of the battle starting
#   - the guide's three steps, each done by doing it: attack (a right click on an enemy), aim (ENGINES), an ability (1)
#   - the card a second time opens the setup, with FIRST FIGHT in it; TUTORIAL on the card opens the first fight again
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
BASE = os.environ.get('BASE', 'http://localhost:8080')
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=' + os.environ.get('ANGLE', 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and '404' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250)
    pg.click('#t-page .gcard[data-g=space]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle && !!gc.mode.guide && document.getElementById('sp-guide').innerText.includes('FIRST FIGHT')", timeout=120000)
    st = pg.evaluate("({ setup: !!document.querySelector('.sp-setup:not([hidden])') && !document.getElementById('modal').hidden, brief: !document.getElementById('sp-brief').classList.contains('hidden'), guide: document.getElementById('sp-guide').innerText, title: document.getElementById('th-where').textContent })")
    print('opened:', st)
    assert not st['setup'] and not st['brief'] and 'FIRST FIGHT' in st['guide'], f'a newcomer was not put straight into the first fight: {st}'
    pg.wait_for_function("gc.mode.firstShot != null", timeout=60000)
    fs = pg.evaluate("gc.mode.firstShot"); print('first shot at', fs, 's')
    assert fs < 5, f'the first shot came late: {fs} s'
    pg.screenshot(path=f'{out}/space-first.png')
    # 1. attack: a right click on an enemy
    pg.evaluate("gc.mode.battle.ships.filter((s) => s.side === 'b').forEach((s) => { s.hull = s.hullMax * 50; s.hullMax *= 50; })")     # (they outlast the test)
    foe = pg.evaluate("(() => { const b = gc.mode.battle, v = gc.mode.view, t = b.ships.find((s) => s.side === 'b' && !s.dead); const p = v.project(t.pos); return [p.x, p.y, p.in]; })()")
    box = pg.locator('#v-space').bounding_box()
    if foe[2]: pg.mouse.click(box['x'] + foe[0], box['y'] + foe[1], button='right')
    else: pg.evaluate("(() => { const b = gc.mode.battle; b.order(b.ships.filter((s) => s.side === 'a').map((s) => s.id), { k: 'attack', target: b.ships.find((s) => s.side === 'b' && !s.dead).id }); })()")
    pg.wait_for_function("gc.mode.guide && gc.mode.guide.step >= 1", timeout=30000)
    # 2. aim: ENGINES on the target panel (it pulses)
    pg.wait_for_selector('#sp-target [data-kind=engine].sp-pulse', timeout=30000)
    pg.click('#sp-target [data-kind=engine]')
    pg.wait_for_function("gc.mode.guide && gc.mode.guide.step >= 2", timeout=30000)
    # 3. an ability: 1
    pg.keyboard.press('1')
    pg.wait_for_function("gc.mode.guide && gc.mode.guide.step >= 3", timeout=30000)
    print('guide:', pg.evaluate("document.getElementById('sp-guide').innerText"))
    # again from PLAY: the setup, with FIRST FIGHT in it
    pg.evaluate("gc.app.leavePost()"); pg.wait_for_function("gc.state === 'title'", timeout=30000); pg.wait_for_timeout(300)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=space]'); pg.wait_for_selector('.sp-setup', timeout=20000)
    assert pg.locator('.sp-setup [data-g=first]').count() == 1, 'the setup has no FIRST FIGHT'
    pg.click('.sp-setup [data-g=back]'); pg.wait_for_timeout(200)
    assert pg.locator('#t-page .gcard[data-g=space] [data-act=tut]').count() == 1, 'the fleet battle card has no TUTORIAL'
    br.close()
errs = [e for e in errs if 'AudioContext' not in e]
print('\n'.join(errs) if errs else 'no page errors')
assert not errs, 'page errors'
print('first fight OK')

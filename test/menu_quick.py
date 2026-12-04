# PLAY NOW (0.99.14, FEEDBACK.md 3 December: "difficult to get into"): a first-time player, nothing stored, presses PLAY NOW on
# HOME and is in a first war with no screen between: no founding, no setup; easy, a small map, one enemy, the guide's briefing up.
#   python3 test/menu_quick.py [out]     A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    assert pg.evaluate("!document.getElementById('b-continue') && document.getElementById('b-quick').classList.contains('go')"), 'a first-time HOME does not lead with PLAY NOW'
    pg.screenshot(path=f'{out}/quick-0-home.png')
    pg.click('#b-quick')
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.wait_for_timeout(1000)
    w = pg.evaluate("(() => { const g = gc.mode.war; return { foes: g.foes, level: g.level, size: g.size, brief: !document.getElementById('wm-brief').hidden }; })()")
    print('PLAY NOW:', w)
    assert w['foes'] == ['foundry'] and w['brief'], 'PLAY NOW is not a one-enemy war with the briefing up'
    pg.screenshot(path=f'{out}/quick-1-war.png')
    br.close()
assert not errs, errs
print('ok')

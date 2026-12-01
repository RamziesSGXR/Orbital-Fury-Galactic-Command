# The guided opening of a first war (js/warmap/guide.js, js/modes/warmap.js, js/warmap/setup.js THE GUIDE):
#   python3 test/warmap_guide.py [out]   a first war (nothing stored) starts with the guide on: its first prompt, the capital
#                                         glowing; the capital clicked, the next (CORVETTE glowing); a corvette queued, the next
#                                         (the fleet glowing); the fleet sent to a grey world, the next; SKIP THE GUIDE: gone,
#                                         and the war's setup shows THE GUIDE off for the next war
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
def war(pg): pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.wait_for_timeout(1000)
def guide(pg, want=None):     # the prompt's text; with want, waits (up to 10 s) for that prompt and what it makes glow
    if want: pg.wait_for_function("([n, sel]) => { const el = document.getElementById('wm-guide'); return !el.classList.contains('hidden') && el.innerText.includes(n) && (!sel || [...document.querySelectorAll(sel)].some((x) => x.classList.contains('wm-hl'))); }", arg=list(want), timeout=10000)
    else: pg.wait_for_timeout(600)
    return pg.evaluate("(() => { const el = document.getElementById('wm-guide'); return el.classList.contains('hidden') ? '' : el.innerText; })()")
def mark(pg, sel): pg.evaluate(f"document.querySelector('{sel}').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}))")

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    assert pg.evaluate("document.querySelector('.wm-setup [data-g=guide][data-k=on]').classList.contains('on')"), 'a first war does not have the guide on'
    pg.click('.wm-setup [data-g=size][data-k=small]'); pg.click('.wm-setup [data-g=new]'); war(pg)
    pg.click('#th-pause'); pg.wait_for_timeout(200)     # (paused, so the test reads at its own pace)
    cap = pg.evaluate("gc.mode.war.capitalOf('fed').id")
    t = guide(pg, ('GUIDE 1 OF 5', f'#wm-marks .wm-wl[data-world="{cap}"]')); print('1:', t.replace('\n', ' '))     # (each waits for its prompt and glow)
    assert 'SPACE pauses' in t, 'no first prompt'
    pg.screenshot(path=f'{out}/guide-1.png')
    mark(pg, f'#wm-marks [data-world="{cap}"]'); t = guide(pg, ('GUIDE 2 OF 5', '#wm-world [data-key="fed_corvette"]')); print('2:', t.replace('\n', ' '))
    pg.screenshot(path=f'{out}/guide-2.png')
    fl = pg.evaluate("(() => { const g = gc.mode.war; return g.fleets.filter((f) => f.side === 'fed').sort((a, b) => g.value(b.ships) - g.value(a.ships))[0].id; })()")
    pg.click('#wm-world [data-key="fed_corvette"]'); t = guide(pg, ('GUIDE 3 OF 5', f'#wm-marks .wm-fc[data-fleet="{fl}"]')); print('3:', t.replace('\n', ' '))
    pg.screenshot(path=f'{out}/guide-3.png')
    # the fleet sent to the nearest grey world
    free = pg.evaluate("(() => { const g = gc.mode.war, c = g.capitalOf('fed'); return g.worlds.filter((w) => !w.owner).sort((a, b) => g.routeDays(c.id, a.id) - g.routeDays(c.id, b.id))[0].id; })()")
    mark(pg, f'#wm-marks [data-fleet="{fl}"]'); pg.wait_for_timeout(300); pg.click('#wm-world [data-act=send]'); pg.wait_for_timeout(200); mark(pg, f'#wm-marks [data-world="{free}"]')
    t = guide(pg, ('GUIDE 4 OF 5', None)); print('4:', t.replace('\n', ' '))
    assert 'Grey worlds' in t, 'the fourth prompt'
    pg.screenshot(path=f'{out}/guide-4.png')
    # SKIP THE GUIDE: gone, and off for the next war
    pg.click('#wm-guide [data-act=guide-off]'); assert guide(pg) == '', 'the guide did not go'
    assert pg.evaluate("localStorage.getItem('ofgc.warmap.guide')") == 'off', 'skipping is not remembered'
    pg.evaluate("gc.mode.store && gc.mode.store()")
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

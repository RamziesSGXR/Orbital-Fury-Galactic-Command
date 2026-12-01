# The guided opening of a first war (js/warmap/guide.js, js/modes/warmap.js, js/warmap/setup.js THE GUIDE):
#   python3 test/warmap_guide.py [out]   a first war (nothing stored) opens on its briefing, the war paused under it (who you are,
#                                         what you hold, the three enemies and their capitals, what wins, the first order); SEND THE
#                                         FLEET sends it and starts the clock; then the claim, home (the capital glowing), CORVETTE
#                                         glowing; SKIP THE GUIDE: gone, and the war's setup shows THE GUIDE off for the next war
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
    # (FEEDBACK.md: "During initial campaign play it's unclear what is going on") THE BRIEFING: the war waits under it, paused, and it
    # says who you are, what you hold, who is against you and what wins; its button gives the first order and starts the clock
    pg.wait_for_selector('#wm-brief:not([hidden])', timeout=10000); d0 = pg.evaluate("gc.mode.war.day"); pg.wait_for_timeout(1500)
    b = pg.evaluate("(() => { const g = gc.mode.war, el = document.getElementById('wm-brief'); return { text: el.innerText, day: g.day, caps: g.foes.map((s) => g.capitalOf(s).name), mine: g.capitalOf('fed').name, list: getComputedStyle(document.getElementById('wm-list')).visibility, guide: document.getElementById('wm-guide').classList.contains('hidden') }; })()")
    print('briefing:', b['text'].replace(chr(10), ' | ')[:400])
    assert b['day'] == d0 == 0, 'the war runs under the briefing'
    assert all(c in b['text'] for c in b['caps']) and b['mine'] in b['text'] and 'TO WIN' in b['text'] and 'YOUR FIRST ORDER' in b['text'], 'the briefing does not say the war'
    assert b['list'] == 'hidden' and b['guide'], 'more than the briefing on screen at the start'
    pg.screenshot(path=f'{out}/guide-0-briefing.png')
    fl = pg.evaluate("(() => { const g = gc.mode.war; return g.fleets.filter((f) => f.side === 'fed' && f.guard == null).sort((a, b) => g.value(b.ships) - g.value(a.ships))[0].id; })()")
    pg.click('#wm-brief [data-b=go]'); pg.wait_for_timeout(1200)
    st = pg.evaluate(f"(() => {{ const g = gc.mode.war, f = g.F({fl}); return {{ moving: !!(f.lane || f.path.length), goal: g.W(g.goal(f)).name, day: g.day, brief: document.getElementById('wm-brief').hidden }}; }})()")
    print('the first order:', st)
    assert st['moving'] and st['brief'] and st['day'] > 0, 'SEND THE FLEET did not send it and start the war'
    pg.click('#th-pause'); pg.wait_for_timeout(200)     # (paused, so the test reads at its own pace)
    t = guide(pg, ('GUIDE 2 OF 6', None)); print('2:', t.replace(chr(10), ' ')); assert 'claim' in t.lower(), 'the second prompt is not the claim'
    pg.screenshot(path=f'{out}/guide-2.png')
    cap = pg.evaluate("gc.mode.war.capitalOf('fed').id")
    pg.evaluate("(() => { const g = gc.mode.war; for (let i = 0; i < 60 && g.holds('fed').length <= g.guide.held; i++) g.step(0.25); })()")     # (the claim, in a few days)
    t = guide(pg, ('GUIDE 3 OF 6', f'#wm-marks .wm-wl[data-world="{cap}"]')); print('3:', t.replace(chr(10), ' '))
    pg.screenshot(path=f'{out}/guide-3.png')
    mark(pg, f'#wm-marks [data-world="{cap}"]'); t = guide(pg, ('GUIDE 4 OF 6', '#wm-world [data-key="fed_corvette"]')); print('4:', t.replace(chr(10), ' '))
    pg.screenshot(path=f'{out}/guide-4.png')
    # SKIP THE GUIDE: gone, and off for the next war
    pg.click('#wm-guide [data-act=guide-off]'); assert guide(pg) == '', 'the guide did not go'
    assert pg.evaluate("localStorage.getItem('ofgc.warmap.guide')") == 'off', 'skipping is not remembered'
    pg.evaluate("gc.mode.store && gc.mode.store()")
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

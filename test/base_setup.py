# FOB Commander played alone, set up (js/base/setup.js; FOB Commander's guide, items 4 and 5): python3 test/base_setup.py [out]
#   - a new base alone opens its setup: the world, its size, the enemy, its situation; the choices are remembered
#   - desert, four sites, the Molt, not pacified: the base stands on the desert with four sites on its land, two of them held
#     by the Molt's remnants (marked), its raids the Molt's; left and opened again, the same
#   - a second base, pacified: no raids, no site held, and no site marked (played alone only a site an enemy holds is ever
#     marked: feedback on 0.99.12, "these weird suggested locations ... can't get rid of them")
# BASE: the served game (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768}); pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(500)
    # (the landing: a new base opens with the Command Post in hand, and Esc puts that down before it opens the menu)
    def to_menu():
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        if pg.evaluate("document.getElementById('menu').hidden"): pg.keyboard.press('Escape')
        pg.wait_for_selector('#m-title', timeout=20000)
    def open_base():
        pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=base]'); pg.wait_for_timeout(600)
        if pg.evaluate("gc.state") == 'found': pg.click('#f-go'); pg.wait_for_timeout(500)
    open_base()
    pg.wait_for_selector('.fob-setup', timeout=10000); print('setup:', pg.inner_text('.fob-setup').replace('\n', ' | ')[:300])
    for g, k in [('biome', 'desert'), ('size', '4'), ('foe', 'molt'), ('situation', 'unrest')]: pg.click(f'.fob-setup [data-g={g}][data-k="{k}"]'); pg.wait_for_timeout(120)
    assert 'Half its sites are held' in pg.inner_text('.fob-setup'), 'the situation is not explained'
    pg.screenshot(path=f'{out}/base-setup.png'); pg.click('.fob-setup [data-g=go]')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=120000); pg.wait_for_timeout(2500)
    S = lambda: pg.evaluate("(() => { const s = gc.mode.sim; return { alone: s.alone, sites: (s.sites || []).length, held: (s.sites || []).filter((q) => q.held).map((q) => q.held), foe: s.foe(), noRaids: !!s.noRaids, biome: s.site && s.site.biome, marks: !!gc.mode.view.siteG && gc.mode.view.siteG.children.length }; })()")
    a = S(); print('base:', a)
    assert a['sites'] == 4 and a['held'] == ['molt', 'molt'] and a['foe'] == 'bugs' and not a['noRaids'] and a['biome'] == 'desert' and a['marks'], 'the base is not set up as chosen'
    assert pg.evaluate("gc.mode.view.siteG.children.filter((o) => o.isSprite).length") == 2, 'the marks are not the two held sites alone: a free site is marked on a base played alone'
    pg.evaluate("(() => { gc.mode.view.zoomT = 46; })()"); pg.wait_for_timeout(2500); pg.screenshot(path=f'{out}/base-setup-sites.png')
    # left and opened again: the same base, the same sites held
    to_menu(); pg.click('#m-title'); pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(400)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=base]'); pg.wait_for_timeout(400)
    if pg.query_selector('[data-act=slot][data-g=base][data-n="0"]'): pg.click('[data-act=slot][data-g=base][data-n="0"]')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=120000); pg.wait_for_timeout(1500)
    b = S(); print('again:', b)
    assert b['sites'] == 4 and b['held'] == ['molt', 'molt'] and b['foe'] == 'bugs' and not pg.evaluate("!document.getElementById('modal').hidden && !!document.querySelector('.fob-setup')"), 'the base did not come back as it was'
    # a second base, pacified: the setup remembers the last choices; no raids, nothing held
    to_menu(); pg.click('#m-title'); pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(400)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=base]'); pg.wait_for_timeout(400)
    pg.click('[data-act=slot][data-g=base][data-n="1"]'); pg.wait_for_selector('.fob-setup', timeout=10000)
    rem = pg.evaluate("[...document.querySelectorAll('.fob-setup .btn.on')].map((b) => b.dataset.g + ':' + b.dataset.k)"); print('remembered:', rem)
    assert 'biome:desert' in rem and 'foe:molt' in rem, 'the setup did not remember the last choices'
    pg.click('.fob-setup [data-g=situation][data-k=pacified]'); pg.click('.fob-setup [data-g=go]')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=120000); pg.wait_for_timeout(1500)
    c = S(); print('pacified:', c)
    assert c['noRaids'] and not c['held'] and c['sites'] == 4, 'a pacified world still raids or holds sites'
    assert not c['marks'], 'a base played alone marks its free sites'
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

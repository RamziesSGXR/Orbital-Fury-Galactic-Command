# The war map's sizes (docs/CAMPAIGN.md step 5): python3 test/warmap_maps.py [out]   (BASE: the served game, default :8080)
#   - the setup offers SMALL, MEDIUM and LARGE; a new war is against all three (FEEDBACK.md): a small one starts with 20 worlds,
#     a medium and a large with 24 and 40, every enemy's capital its own (the seats the Molt and the Talon take as theirs)
#   - the whole map is on screen at the start (beside the list), the table grown to it
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=' + os.environ.get('ANGLE', 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': int(os.environ.get('W', 1366)), 'height': int(os.environ.get('H', 768))})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and '404' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(600)
    for slot, (size, n) in enumerate((('small', 20), ('medium', 24), ('large', 40))):
        pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(300)
        pg.click('#t-page .gcard[data-g=war]'); pg.wait_for_timeout(400)
        if slot: pg.click(f'#t-page [data-act=slot][data-g=war][data-n="{slot}"]')     # (a campaign is saved already: a new one in the next save slot)
        pg.wait_for_function("gc.state === 'found' || !!document.querySelector('.wm-setup')", timeout=10000); pg.evaluate("gc.state") == 'found' and pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
        assert pg.locator('.wm-setup [data-g=size]').count() == 3, 'the setup does not offer three map sizes'
        pg.click(f'.wm-setup [data-g=size][data-k={size}]'); pg.wait_for_timeout(200); pg.click('.wm-setup [data-g=new]')
        pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=90000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1500)
        pg.click('#th-pause'); pg.wait_for_timeout(300)
        r = pg.evaluate("""(() => { const g = gc.mode.war, v = gc.mode.view, list = document.getElementById('wm-list').getBoundingClientRect();
          const on = g.worlds.filter((w) => { const p = v.worldScreen(g, w.id); return p.in && p.x > list.right - 10 && p.x < v.w && p.y > 0 && p.y < v.h; }).length;
          return { size: g.size, worlds: g.worlds.length, foes: g.foes, caps: g.foes.filter((s) => g.capitalOf(s)).length, seats: g.worlds.filter((w) => w.seat).map((w) => w.seat), forges: g.worlds.filter((w) => w.key).length, k: +v.k.toFixed(2), onScreen: on, marks: document.querySelectorAll('#wm-marks .wm-wl').length }; })()""")
        print(size + ':', r)
        assert r['size'] == size and r['worlds'] == n and r['foes'] == ['foundry', 'molt', 'talon'] and r['caps'] == 3 and r['seats'] == [] and r['k'] > 1, f'the {size} war is not the {size} map against all three'
        assert r['onScreen'] >= n - 1, f"only {r['onScreen']} of {n} worlds are on screen at the start"
        pg.screenshot(path=f'{out}/warmap-{size}.png')
        pg.click('#th-leave'); pg.wait_for_function("gc.state === 'title'", timeout=30000); pg.wait_for_timeout(300)
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('war map sizes OK')

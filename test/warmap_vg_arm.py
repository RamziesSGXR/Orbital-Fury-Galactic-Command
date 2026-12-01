# (step 4, piece 4) The Vanguards' armoury (js/warmap/vgscreen.js ARMOURY, js/warmap/vanguards.js, GEAR in config.js):
#   python3 test/warmap_vg_arm.py [out]   a new war: the ARMOURY tab of the Vanguards screen (V), the team aboard the 1st Fleet
#                                         at the capital, fitting there; an implant bought (BUY · FIT), for good; B given the
#                                         service rifle (the row says it makes a rifleman, and B is one), then the machine gun
#                                         back; clearance 2: the battle rifle bought for A and taken off again (into the
#                                         stores, free to fit); the team sent off in its own boat: nothing can be fitted.
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
def war(pg): pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1000)
txt = lambda pg, sel: pg.inner_text(sel)
def tab(pg): pg.click('#wm-vg [data-vg=tab][data-k=armoury]'); pg.wait_for_selector('#wm-vg .am-shelf', timeout=5000); pg.wait_for_timeout(200)
def row(pg, name): return pg.locator('#wm-vg .am-item', has_text=name).first
credits = lambda pg: pg.evaluate("gc.mode.war.credits.fed")

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    pg.click('.wm-setup [data-g=new]'); war(pg)
    pg.evaluate("(() => { const g = gc.mode.war; for (const f of g.fleets.filter((f) => f.side === 'foundry')) g.drop(f); g.ai.foundry.t = 1e9; })()")     # (nothing interrupts)
    pg.keyboard.press('v'); pg.wait_for_selector('#wm-vg .vg-row', timeout=5000); tab(pg)
    ctx = txt(pg, '#wm-vg .am-ctx'); print('context:', ctx.replace('\n', ' '))
    assert 'fitting here' in ctx and 'CLEARANCE' in ctx, 'the armoury does not say the team can be fitted at the capital'
    assert pg.evaluate("document.querySelectorAll('#wm-vg .am-mem > button').length") == 5, 'not five members to pick'
    assert pg.evaluate("document.querySelectorAll('#wm-vg .am-slot').length") == 5, 'not five slots'
    assert 'FITTED' in row(pg, 'Service rifle').inner_text(), 'A is not shown with the service rifle fitted'
    assert 'LOCKED' in row(pg, 'Battle rifle M9').inner_text(), 'the M9 is not locked at clearance 1'
    pg.wait_for_function("!!document.querySelector('#wm-vg .am-who img')", timeout=15000); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/vga-weapons.png')
    # an implant, bought and fitted for good
    pg.click('#wm-vg .am-cats [data-s=implant]'); pg.wait_for_timeout(200)
    c0 = credits(pg); row(pg, 'Reflex booster').locator('[data-vg=fit]').click(); pg.wait_for_timeout(300)
    kit = pg.evaluate("gc.mode.war.teams[0].members[0].kit"); print('A:', kit, 'paid', c0 - credits(pg))
    assert kit['implants'] == ['reflex'] and c0 - credits(pg) == 250, 'the implant was not bought and fitted'
    assert 'Reflex booster' in txt(pg, '#wm-vg .am-slots') and 'FOR GOOD' in txt(pg, '#wm-vg .am-slots'), 'the slot does not show the implant, for good'
    assert '+6% accuracy' in txt(pg, '#wm-vg .am-adds'), "what it adds up to does not count the implant"
    pg.screenshot(path=f'{out}/vga-implants.png')
    # B: the service rifle makes a rifleman, then the machine gun back
    pg.click('#wm-vg .am-mem > button:nth-child(2)'); pg.click('#wm-vg .am-cats [data-s=weapon]'); pg.wait_for_timeout(200)
    r = row(pg, 'Service rifle').inner_text(); assert 'MAKES A RIFLEMAN' in r, 'the rifle row does not say it makes a rifleman: ' + r
    row(pg, 'Service rifle').locator('[data-vg=fit]').click(); pg.wait_for_timeout(200)
    assert 'RIFLEMAN' in txt(pg, '#wm-vg .am-who .role') and 'RIFLEMAN' in txt(pg, '#wm-vg .am-mem > button:nth-child(2)'), 'B with the rifle is not a rifleman'
    row(pg, 'Machine gun').locator('[data-vg=fit]').click(); pg.wait_for_timeout(200)
    assert 'HEAVY WEAPONS' in txt(pg, '#wm-vg .am-who .role'), 'B with the machine gun again is not heavy weapons'
    # clearance 2: the M9 bought for A, then taken off into the stores
    pg.evaluate("gc.mode.war.clear.fed = 2"); pg.click('#wm-vg .am-mem > button:nth-child(1)'); pg.wait_for_timeout(200)
    c1 = credits(pg); row(pg, 'Battle rifle M9').locator('[data-vg=fit]').click(); pg.wait_for_timeout(200)
    assert pg.evaluate("gc.mode.war.teams[0].members[0].kit.weapon") == 'm9' and c1 - credits(pg) == 300, 'the M9 was not bought'
    row(pg, 'Service rifle').locator('[data-vg=fit]').click(); pg.wait_for_timeout(200)
    assert 'IN THE STORES ×1' in row(pg, 'Battle rifle M9').inner_text() and 'IN THE STORES' in txt(pg, '#wm-vg .vg-tabs'), 'taken off, the M9 is not in the stores'
    assert row(pg, 'Battle rifle M9').locator('[data-vg=fit]').inner_text().strip() == 'FIT', 'an item in the stores is not free to fit'
    pg.screenshot(path=f'{out}/vga-stores.png')
    # the TEAMS tab shows the new gear on the card
    pg.click('#wm-vg [data-vg=tab][data-k=teams]'); pg.wait_for_timeout(200)
    assert 'Reflex booster' in txt(pg, '#wm-vg .vg-mem.on'), "A's card does not show the implant"
    # off in its own boat: nothing can be fitted
    pg.evaluate("""(async () => { const V = await import('/js/warmap/vanguards.js'), g = gc.mode.war, cap = g.capitalOf('fed');
      const col = g.worlds.filter((w) => w.owner === 'fed' && !w.capital).sort((a, b) => g.routeDays(cap.id, a.id) - g.routeDays(cap.id, b.id))[0]; return V.send(g, g.teams[0].id, col.id); })()""")
    tab(pg); ctx = txt(pg, '#wm-vg .am-ctx'); print('away:', ctx.replace('\n', ' '))
    assert 'own boat' in ctx and pg.evaluate("[...document.querySelectorAll('#wm-vg .am-item button.act')].every((b) => b.disabled)"), 'a team in its own boat can be fitted'
    pg.screenshot(path=f'{out}/vga-away.png')
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

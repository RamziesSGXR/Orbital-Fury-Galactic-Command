# (GC 0.99) The menu's new look, "the contractor's terminal": HOME as the campaign's contract, the Federation advert and the
# FRONT ticker (js/main.js pageHome, js/core/front.js, css/gc.css).
#   python3 test/menu_front.py [out]   with no campaign: OPEN FOR TENDER, the tender line on the ticker; the advert's four
#                                      adverts; nothing on HOME overlapping (at 1366 x 768 and 1280 x 720); then a campaign
#                                      begun and a world lost in it: ACTIVE CONTRACT, CONTINUE, and the ticker carrying the
#                                      day, the worlds held and the loss with the Board's spin; the ticker and the advert on
#                                      HOME only
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
BOXES = """(() => { const r = (s) => { const e = document.querySelector(s); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  return { con: r('#t-page .hcon'), tiles: r('#t-page .htiles'), adv: r('.hadv'), tick: r('.htick'), ver: r('#t-ver'), bar: r('#t-bar'), w: innerWidth, h: innerHeight }; })()"""

def clear(a, b):     # two boxes that do not overlap (a little slack for hairlines)
    return a is None or b is None or a[2] <= b[0] + 1 or b[2] <= a[0] + 1 or a[3] <= b[1] + 1 or b[3] <= a[1] + 1

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(800)
    tag = pg.inner_text('#t-page .hcon > h3'); print('no campaign:', tag)
    assert 'OPEN FOR TENDER' in tag.upper(), 'HOME without a campaign is not the open tender'
    ads = pg.evaluate("[...document.querySelectorAll('.hadv .ad b')].map((b) => b.innerText.replace(/\\s+/g, ' '))"); print('adverts:', ads)
    assert len(ads) == 4 and any('CARRIER' in a for a in ads), 'the advert does not carry its four adverts'
    tick = pg.inner_text('.htick'); print('ticker:', tick[:160].replace('\n', ' '))
    assert 'open for tender' in tick and 'breach of contract' in tick, 'the ticker does not run the tender and the wire'
    for size in [(1366, 768), (1280, 720)]:
        pg.set_viewport_size({'width': size[0], 'height': size[1]}); pg.wait_for_timeout(400)
        b = pg.evaluate(BOXES); print(size, {k: [round(x) for x in v] if isinstance(v, list) else v for k, v in b.items()})
        for x, y in [('con', 'adv'), ('tiles', 'adv'), ('tiles', 'tick'), ('ver', 'tick'), ('con', 'tick'), ('adv', 'tick'), ('bar', 'con')]:
            assert clear(b[x], b[y]), f'{x} and {y} overlap at {size}'
        assert b['tiles'][3] <= b['tick'][1], f'the tiles run under the ticker at {size}'
        pg.screenshot(path=f'{out}/front-home-{size[0]}.png')
    pg.set_viewport_size({'width': 1366, 'height': 768})
    # the ticker and the advert are HOME's: not on PLAY
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(500)
    assert pg.evaluate("!document.querySelector('.htick') && !document.querySelector('.hadv')"), 'the ticker or the advert stayed on PLAY'
    pg.click('#t-tabs [data-tab=home]'); pg.wait_for_timeout(300)
    # a campaign begun, and a world of ours lost in it
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    pg.click('.wm-setup [data-g=new]'); pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1000)
    pg.evaluate("gc.mode.war.note('Vel has fallen to the Foundry.', { tone: 'bad', kind: 'lost' }); 1")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.click('#menu [data-act=title]'); pg.wait_for_function("gc.state === 'title'", timeout=30000); pg.wait_for_timeout(800)
    tag = pg.inner_text('#t-page .hcon > h3'); print('a campaign:', tag)
    assert 'ACTIVE CONTRACT' in tag.upper() and pg.is_visible('#b-continue'), 'HOME with a campaign is not the active contract'
    tick = pg.inner_text('.htick'); print('ticker:', tick[:260].replace('\n', ' '))
    assert 'Day 1 of the Foundry, Molt and Talon contract' in tick and 'worlds under Federation management' in tick, 'the ticker does not carry the war'
    assert 'Vel has fallen to the Foundry. The Board calls it a strategic consolidation' in tick, 'the loss is not on the ticker, spun'
    pg.screenshot(path=f'{out}/front-home-campaign.png')
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

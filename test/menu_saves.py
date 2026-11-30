# (GC 0.98.2) The main menu's saves: python3 test/menu_saves.py [out]   (needs the server on 8080)
#   - a quick game played after the campaign leaves the campaign's save alone (it was written again, "saved just now", and
#     HOME offered to CONTINUE it as if the quick game had been the campaign)
#   - a campaign deleted stays deleted when a quick game is played after it (it came back)
#   - JUMP IN names the game last played; starting a new campaign and backing out does not point it at the campaign
import sys, os, json
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto('http://localhost:8080/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    camp = lambda: pg.evaluate("JSON.parse(localStorage.getItem('ofgc.campaign') || 'null')")
    last = lambda: pg.evaluate("JSON.parse(localStorage.getItem('ofgc.last') || 'null')")
    def to_title():
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        pg.click('#menu [data-act=title]'); pg.wait_for_function("gc.state === 'title'", timeout=30000); pg.wait_for_timeout(300)
    def play_base():
        pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250)
        pg.click('#t-page .gcard[data-g=base]'); pg.wait_for_timeout(400)
        if pg.evaluate("gc.state") == 'title': pg.click('#t-page .slot button[data-act=load], #t-page .slot [data-act=play], #t-page .slot .go'); pg.wait_for_timeout(300)
        pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=90000); pg.wait_for_timeout(1200)
        pg.evaluate("gc.app.keep(); document.dispatchEvent(new Event('visibilitychange'))")     # every way the campaign used to be written from here
    # a campaign, then back to the menu
    pg.click('#b-new'); pg.click('#f-go'); pg.click('#modal [data-x=close]'); pg.wait_for_function("gc.state === 'war'", timeout=30000); pg.wait_for_timeout(800)
    assert last() and last()['g'] == 'war', f'JUMP IN does not name the new campaign: {last()}'
    to_title(); c1 = camp(); assert c1, 'the campaign was not saved on the way to the menu'
    pg.wait_for_timeout(1500)
    # a quick game after it
    play_base(); to_title()
    c2 = camp(); print('campaign saved at', c1['at'], '->', c2 and c2['at'], '| last', last())
    assert c2 and c2['at'] == c1['at'], 'a quick game wrote the campaign again'
    assert last()['g'] == 'base', 'JUMP IN does not name the quick game played last'
    home = pg.evaluate("document.getElementById('t-page').innerText")
    # the campaign deleted, then a quick game: it stays deleted
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=war]'); pg.wait_for_timeout(300)
    pg.click('#t-page [data-act=del][data-g=war][data-n="0"]'); pg.wait_for_timeout(200); pg.click('#modal [data-x=yes]'); pg.wait_for_timeout(300)
    assert camp() is None, 'the campaign was not deleted'
    play_base(); to_title()
    assert camp() is None, 'a deleted campaign came back after a quick game'
    # NEW CAMPAIGN and back out: JUMP IN still names the base
    pg.click('#t-tabs [data-tab=home]'); pg.wait_for_timeout(250); pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-back'); pg.wait_for_timeout(300)
    assert last()['g'] == 'base', f'backing out of a new campaign pointed JUMP IN at it: {last()}'
    pg.screenshot(path=f'{out}/menu-saves.png')
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('menu saves OK')

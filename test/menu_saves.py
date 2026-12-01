# The main menu's saves, the campaign being the war map (step 6): python3 test/menu_saves.py [out]   (BASE: default :8080)
#   - an old turn-based campaign save is deleted when the game starts (Ramzies), in hand and parked in a slot
#   - NEW CAMPAIGN founds a command, then the war map's setup starts the war; JUMP IN names it
#   - a quick game played after the campaign leaves the campaign's save alone; JUMP IN names the quick game
#   - HOME's CONTINUE carries on the same war; two campaigns live in two save slots, each loading its own; a deleted one stays deleted
import sys, os, json
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=' + os.environ.get('ANGLE', 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and '404' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(400)
    # an old campaign in hand, its posts, and one parked in save 2
    pg.evaluate("""(() => { localStorage.clear(); localStorage.setItem('ofgc.campaign', JSON.stringify({ v: 2, faction: { name: 'Old' }, war: { round: 9 } })); localStorage.setItem('ofgc.site.base.3', '{}');
      localStorage.setItem('ofgc.slot.war.1', JSON.stringify({ 'ofgc.campaign': '{"v":2}' })); })()""")
    pg.reload(); pg.wait_for_timeout(800)
    old = pg.evaluate("[localStorage.getItem('ofgc.campaign'), localStorage.getItem('ofgc.site.base.3'), localStorage.getItem('ofgc.slot.war.1'), localStorage.getItem('ofgc.oldCampaignGone')]")
    print('old campaign:', old)
    assert old[0] is None and old[1] is None and old[2] is None and old[3] == '1', 'the old campaign\'s saves were not deleted'
    war = lambda: pg.evaluate("JSON.parse(localStorage.getItem('ofgc.warmap') || 'null')")
    last = lambda: pg.evaluate("JSON.parse(localStorage.getItem('ofgc.last') || 'null')")
    def to_title():
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        if pg.evaluate("document.getElementById('menu').hidden"): pg.keyboard.press('Escape'); pg.wait_for_timeout(300)     # (a base's landing has the Command Post in hand: Esc puts that down first, then opens the menu)
        pg.click('#menu [data-act=title]'); pg.wait_for_function("gc.state === 'title'", timeout=30000); pg.wait_for_timeout(300)
    def in_war(): pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=90000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(800)
    # NEW CAMPAIGN: founding, then the war map's setup
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    pg.screenshot(path=f'{out}/campaign-setup.png')
    pg.click('.wm-setup [data-g=new]'); in_war()
    assert last() and last()['g'] == 'war', f'JUMP IN does not name the new campaign: {last()}'
    seed1 = pg.evaluate('gc.mode.war.seed'); to_title(); w1 = war(); assert w1 and w1['seed'] == seed1, 'the campaign was not saved on the way to the menu'
    home = pg.evaluate("document.getElementById('t-page').innerText"); print('HOME:', ' | '.join(l for l in home.split('\n') if 'MAP' in l or 'Day' in l)[:200])
    assert pg.locator('#b-continue').count() == 1, 'HOME does not offer to CONTINUE the campaign'
    pg.screenshot(path=f'{out}/campaign-home.png')
    # a quick game after it: the campaign's save is left alone
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=base]')
    pg.wait_for_timeout(400); pg.evaluate("!document.getElementById('modal').hidden && !!document.querySelector('.fob-setup [data-g=go]')") and pg.click('.fob-setup [data-g=go]')     # (a new base alone is set up first)
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=90000); pg.wait_for_timeout(1200)
    to_title(); w2 = war()
    assert w2 and w2.get('savedAt') == w1.get('savedAt'), 'a quick game wrote the campaign again'
    assert last()['g'] == 'base', 'JUMP IN does not name the quick game played last'
    # CONTINUE: the same war
    pg.click('#t-tabs [data-tab=home]'); pg.wait_for_timeout(250); pg.click('#b-continue'); in_war()
    assert pg.evaluate('gc.mode.war.seed') == seed1, 'CONTINUE did not bring the same war'
    to_title()
    # a second campaign in save 2, then save 1 loaded again
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=war]'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{out}/campaign-slots.png')
    pg.click('#t-page [data-act=slot][data-g=war][data-n="1"]'); pg.wait_for_selector('.wm-setup', timeout=10000); pg.click('.wm-setup [data-g=new]'); in_war()
    seed2 = pg.evaluate('gc.mode.war.seed'); to_title()
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=war]'); pg.wait_for_timeout(400)
    n_saves = pg.locator('#t-page .slot [data-act=del][data-g=war]').count(); print('campaign saves:', n_saves, 'seeds', seed1, seed2)
    assert n_saves == 2, f'{n_saves} campaign saves, not two'
    pg.click('#t-page [data-act=slot][data-g=war][data-n="0"]'); in_war()
    assert pg.evaluate('gc.mode.war.seed') == seed1, 'save 1 did not load its own war'
    to_title()
    # save 2 deleted: it stays deleted
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=war]'); pg.wait_for_timeout(400)
    pg.click('#t-page [data-act=del][data-g=war][data-n="1"]'); pg.wait_for_timeout(200); pg.click('#modal [data-x=yes]'); pg.wait_for_timeout(300)
    assert pg.locator('#t-page .slot [data-act=del][data-g=war]').count() == 1, 'the deleted campaign is still there'
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('menu saves OK')

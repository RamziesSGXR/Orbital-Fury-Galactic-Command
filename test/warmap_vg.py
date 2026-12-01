# (step 4) The Vanguards on the war map (js/warmap/vanguards.js, js/warmap/vgscreen.js, js/modes/warmap.js):
#   python3 test/warmap_vg.py [out]   a new war: the VANGUARDS readout on the top strip (five of five fit); V opens the
#                                     screen over the paused map: one team of five, a rifleman, heavy weapons, a medic, an
#                                     engineer and a marksman, their figures drawn; a member picked shows in full; the team
#                                     and a member renamed, kept through a save and CONTINUE; a member in repair shown so;
#                                     the memorial wall, empty and then with a name; Escape closes it (not the menu) and the
#                                     map runs again; the team on its fleet's card and mark, which opens the screen
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
def war(pg): pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1000)
paused = lambda pg: pg.evaluate("document.getElementById('th-pause').classList.contains('on')")

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    pg.click('.wm-setup [data-g=new]'); war(pg)
    stat = pg.inner_text('#th-stats [data-act=vanguards]'); print('readout:', stat.replace('\n', ' '))
    assert '5/5' in stat and 'VANGUARDS' in stat, 'the top strip does not carry the Vanguards'
    assert not paused(pg), 'a new war is not running'
    # V: the screen, over the paused map
    pg.keyboard.press('v'); pg.wait_for_selector('#wm-vg .vg-pan', timeout=5000)
    assert paused(pg), 'the map runs under the Vanguards screen'
    cards = pg.evaluate("[...document.querySelectorAll('#wm-vg .vg-mem')].map((c) => [c.querySelector('.l').innerText, c.querySelector('.n').innerText, c.querySelector('.r').innerText, c.querySelector('.st').innerText])"); print('cards:', cards)
    assert [c[0] for c in cards] == ['A', 'B', 'C', 'D', 'E'], 'not five members, A to E'
    assert [c[2] for c in cards] == ['RIFLEMAN', 'HEAVY WEAPONS', 'MEDIC', 'ENGINEER', 'MARKSMAN'], 'the five roles are not the standard team'
    assert all(c[3] == 'FIT' for c in cards), 'a new team is not all fit'
    assert '1 / 1' in pg.inner_text('#wm-vg .vg-tabs'), 'the team count is not one of one'
    assert 'Aboard the 1st Fleet at' in pg.inner_text('#wm-vg .vg-where'), 'the team is not said to be aboard the 1st Fleet'
    pg.wait_for_function("document.querySelectorAll('#wm-vg .vg-mem .fig img').length === 5", timeout=20000)
    assert pg.evaluate("[...document.querySelectorAll('#wm-vg .vg-mem .fig img')].every((i) => i.src.startsWith('data:image/png') && i.naturalWidth > 0)"), 'the figures were not drawn'
    # pick C: shown in full
    pg.click('#wm-vg .vg-mem:nth-child(3)'); pg.wait_for_timeout(200)
    assert pg.input_value('#wm-vg input[data-vg=mname]').upper() == cards[2][1], 'the member picked is not the one shown in full'
    assert 'Trauma kit' in pg.inner_text('#wm-vg .vg-det'), 'the medic is not shown with a trauma kit'
    # names: the team's, and the member's, as they are typed; kept in the save
    pg.click('#wm-vg [data-vg=rename]'); pg.keyboard.type('Nightshade'); pg.keyboard.press('Enter')
    pg.fill('#wm-vg input[data-vg=mname]', 'Ana Reyes'); pg.wait_for_timeout(200)
    names = pg.evaluate("[gc.mode.war.teams[0].name, gc.mode.war.teams[0].members[2].name]"); print('renamed:', names)
    assert names == ['Nightshade', 'Ana Reyes'], 'the names were not kept'
    assert pg.inner_text('#wm-vg .vg-mem:nth-child(3) .n') == 'ANA REYES', 'the card did not follow the new name'
    pg.screenshot(path=f'{out}/vg-teams.png')
    # a member in repair: amber, counting down, the readout amber too
    pg.evaluate("(() => { gc.mode.war.teams[0].members[3].repair = 3.4; })()"); pg.click('#wm-vg .vg-mem:nth-child(4)'); pg.wait_for_timeout(200)
    assert pg.inner_text('#wm-vg .vg-mem:nth-child(4) .st') == 'REPAIR 3D', 'a member in repair is not shown so'
    assert 'In repair' in pg.inner_text('#wm-vg .vg-det'), 'the member in repair is not said to be in full'
    # the memorial wall: empty, then a name
    pg.click('#wm-vg [data-vg=tab][data-k=wall]'); pg.wait_for_timeout(200)
    assert 'No names yet' in pg.inner_text('#wm-vg .vg-wall'), 'the empty wall says nothing'
    pg.evaluate("gc.mode.war.wall.push({ name: 'Priya Natarajan', team: 1, role: 'Medic', rank: 'Sergeant', world: 'Lusk', day: 21, cause: 'Left behind' })")
    pg.click('#wm-vg [data-vg=tab][data-k=teams]'); pg.click('#wm-vg [data-vg=tab][data-k=wall]'); pg.wait_for_timeout(200)
    wall = pg.inner_text('#wm-vg .vg-wall'); print('wall:', wall[:120].replace('\n', ' | '))
    assert 'PRIYA NATARAJAN' in wall and 'THEY WERE NOT BROUGHT OUT' in wall and 'Lusk' in wall, 'the wall does not carry the name'
    pg.screenshot(path=f'{out}/vg-wall.png')
    # Escape: the screen closes, the menu does not open, the map runs again
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    assert pg.evaluate("document.getElementById('wm-vg').classList.contains('hidden') && document.getElementById('menu').hidden"), 'Escape did not close the screen, or opened the menu'
    assert not paused(pg), 'the map did not run again after the screen'
    stat = pg.inner_text('#th-stats [data-act=vanguards]'); assert '4/5' in stat, f'the readout did not count the member in repair: {stat}'
    # V opens and V closes
    pg.keyboard.press('v'); pg.wait_for_timeout(200); assert pg.is_visible('#wm-vg .vg-pan'), 'V did not open the screen'
    pg.keyboard.press('v'); pg.wait_for_timeout(200); assert not pg.is_visible('#wm-vg .vg-pan'), 'V did not close the screen'
    # the team on its fleet: the V on its mark, its line on the fleet's card, which opens the screen
    fid = pg.evaluate("gc.mode.war.teams[0].fleet")
    assert pg.evaluate(f"!!document.querySelector('#wm-marks [data-fleet=\"{fid}\"] em')"), 'the fleet carrying the team has no V on its mark'
    pg.evaluate(f"document.querySelector('#wm-marks [data-fleet=\"{fid}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}))"); pg.wait_for_timeout(500)
    line = pg.inner_text('#wm-world .wm-vgl'); print('fleet card:', line.replace('\n', ' '))
    assert 'Team 1 Nightshade aboard' in line, 'the fleet card does not carry the team'
    pg.screenshot(path=f'{out}/vg-fleet.png')
    pg.click('#wm-world .wm-vgl'); pg.wait_for_timeout(300); assert pg.is_visible('#wm-vg .vg-pan'), 'the team line did not open the screen'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # kept: to the menu and back, CONTINUE
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.evaluate("document.getElementById('menu').hidden") and pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.click('#menu [data-act=title]'); pg.wait_for_function("gc.state === 'title'", timeout=30000); pg.wait_for_timeout(600)
    pg.click('#b-continue'); war(pg)
    kept = pg.evaluate("[gc.mode.war.teams[0].name, gc.mode.war.teams[0].members[2].name, gc.mode.war.wall.length]"); print('after CONTINUE:', kept)
    assert kept == ['Nightshade', 'Ana Reyes', 1], 'the names or the wall were not kept in the save'
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

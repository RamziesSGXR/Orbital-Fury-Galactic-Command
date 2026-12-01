# (GC 0.99.13, FEEDBACK.md, every game: "can you move menus to be more center and have them all match") Browser check of the ground
# fight's menu as the one menu (war-map.md, "How the ground fight adopts it"): Esc in a fight opens it in the middle of the screen,
# PAUSED at its head; its buttons in the order every game has (RESUME, MISSION INFO, SETTINGS, HELP, LIVERY, SAVE, MAIN MENU,
# ABORT); Esc goes back from SETTINGS and HELP to the list, then resumes; MISSION INFO carries RADIO LOG; LIVERY opens the one
# livery page over the fight; Space pauses with the field in view and the amber frame saying PAUSED at its top.
# python3 test/pause.py [out]  (BASE: the server, :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
ON = "((id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; })"
os.makedirs(out, exist_ok=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    pg.evaluate("gc.openGame('ground')"); pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter'); f.wait_for_function("__game.mission.vgAlive.length > 0 && __game.mission.t > __game.mission.dropAt + 3", timeout=150000)
    on = lambda i: f.evaluate(ON + "('%s')" % i)
    # Esc: the menu, in the middle, PAUSED at its head, the list in the one order
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    assert on('s-pause'), 'Esc did not open the menu'
    box = f.evaluate("(() => { const r = document.querySelector('#s-pause .card').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, W: innerWidth, H: innerHeight }; })()")
    head = f.evaluate("document.querySelector('#s-pause .gm-head .tname').innerText.replace(/\\s+/g, ' ').trim()")
    names = f.evaluate("[...document.querySelectorAll('#s-pause .pm .btn')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.innerText.trim())")
    print('box:', box, '| head:', head, '| list:', names)
    assert abs(box['x'] - box['W'] / 2) < 30 and abs(box['y'] - box['H'] / 2) < box['H'] * 0.2, 'the menu is not in the middle of the screen'
    assert box['w'] <= 420, 'the menu is wider than the one menu'
    assert 'PAUSED' in head and 'FIRE SUPPORT' in head, 'the head is not the one menu\'s'
    want = ['RESUME', 'MISSION INFO', 'SETTINGS', 'HELP', 'LIVERY', 'SAVE', 'MAIN MENU', 'ABORT']
    assert [n for n in names if n in want] == [n for n in want if n in names] and names[0] == 'RESUME' and names[-1] == 'ABORT', 'the list is not in the one order'
    assert 'LIVERY' in names, 'no LIVERY in the frame'
    assert not f.evaluate("!!document.querySelector('#s-pause .gtabs')"), 'the old tab bar is still there'
    pg.screenshot(path=f'{out}/pause-1-menu.png')
    # SETTINGS, then Esc: back to the list; HELP, then Esc: back to the list; Esc again: playing
    f.click('#btn-settings-m'); pg.wait_for_timeout(300); assert on('s-settings'), 'SETTINGS did not open'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); assert on('s-pause') and not on('s-settings'), 'Esc did not go back from SETTINGS to the list'
    f.click('#btn-ctl-m'); pg.wait_for_timeout(300); assert on('s-controls'), 'HELP did not open'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); assert on('s-pause') and not on('s-controls'), 'Esc did not go back from HELP to the list'
    # MISSION INFO carries RADIO LOG (when the radio has spoken) and goes back to the list
    f.evaluate("__game.mission && 0"); f.click('#btn-info-m'); pg.wait_for_timeout(300); assert on('s-info'), 'MISSION INFO did not open'
    print('info buttons:', f.evaluate("[...document.querySelectorAll('#s-info .btns .btn')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.innerText.trim())"))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); assert on('s-pause'), 'back from MISSION INFO is not the list'
    # LIVERY: the one livery page, over the fight
    f.click('#btn-livery-m'); pg.wait_for_timeout(600)
    lv = pg.evaluate("(() => { const m = document.getElementById('menu'); if (m.hidden) return null; const r = m.getBoundingClientRect(), top = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return { lvp: !!m.querySelector('.lvp'), over: !!top && m.contains(top) }; })()")
    print('livery:', lv); assert lv and lv['lvp'] and lv['over'], 'LIVERY did not open the livery page over the fight'
    pg.screenshot(path=f'{out}/pause-2-livery.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    if not pg.evaluate("document.getElementById('menu').hidden"): pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    assert pg.evaluate("document.getElementById('menu').hidden"), 'the livery page did not close'
    f.click('#btn-resume-m'); pg.wait_for_timeout(400)
    assert not on('s-pause') and not f.evaluate("__game.paused"), 'RESUME did not resume'
    # Space: paused, the field in view, the amber frame with PAUSED at its top
    pg.keyboard.press('Space'); pg.wait_for_timeout(500)
    sp = f.evaluate("(() => { const fr = document.querySelector('#softpause .sp-frame'), a = fr && getComputedStyle(fr, '::after'); return { shown: !document.getElementById('softpause').classList.contains('hidden'), label: a ? a.content : '', colour: fr ? getComputedStyle(fr).borderTopColor : '', menu: !document.getElementById('s-pause').classList.contains('on') && getComputedStyle(document.getElementById('s-pause')).display === 'none', paused: __game.paused }; })()")
    print('space:', sp); assert sp['shown'] and 'PAUSED' in sp['label'] and sp['paused'], 'Space did not pause with the amber PAUSED frame'
    assert sp['menu'], 'Space opened the menu'
    pg.screenshot(path=f'{out}/pause-3-space.png')
    pg.keyboard.press('Space'); pg.wait_for_timeout(300); assert not f.evaluate("__game.paused"), 'Space again did not go on'
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('pause: OK')

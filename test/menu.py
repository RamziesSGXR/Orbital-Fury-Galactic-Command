# Browser check of the main menu and the four ways to play (0.39): python3 test/menu.py [out]  (needs the server on 8080)
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1440, 'height': 900})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(__import__('os').environ.get('BASE', 'http://localhost:8080').rstrip('/') + '/'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(700)
    title = lambda: pg.wait_for_function("gc.state === 'title'", timeout=20000)
    tab = lambda t: (pg.click(f'#t-tabs [data-tab={t}]'), pg.wait_for_timeout(250))
    def leave():     # out of a post by its pause menu
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        if pg.evaluate("document.getElementById('menu').hidden && gc.state !== 'title'"): pg.keyboard.press('Escape')     # (a base's landing has the Command Post in hand: Esc puts that down first, then opens the menu)
        try: pg.wait_for_selector('#m-title', timeout=20000)
        except Exception:
            print('  no menu after Escape:', pg.evaluate("[gc.state, document.getElementById('menu').hidden, document.getElementById('modal').hidden, document.activeElement.tagName + '#' + document.activeElement.id, document.getElementById('menu').innerHTML.slice(0, 1400), document.getElementById('menu').innerHTML.length]")); pg.screenshot(path=f'{out}/menu-fail.png'); raise
        pg.click('#m-title'); title(); pg.wait_for_timeout(400)
    slot = lambda g, n: pg.inner_text(f'#t-page .slot:has([data-g={g}][data-n="{n}"]) div')
    # (0.60) one menu: HOME first, the game's icon in the bar and in the browser tab. (FEEDBACK.md, 1 December 2026) seven tabs:
    # LIVERY is one again, and the crest at the right of the bar still opens it
    assert [b.get_attribute('data-tab') for b in pg.query_selector_all('#t-tabs [data-tab]')] == ['home', 'play', 'collection', 'career', 'store', 'livery', 'options'], 'the seven tabs'
    tab = lambda t: (pg.click('#t-me') if t == 'livery' else pg.click(f'#t-tabs [data-tab={t}]'), pg.wait_for_timeout(250))
    assert pg.evaluate("document.querySelector('.tlogo').naturalWidth > 0 && document.querySelector('link[rel=icon]').href.endsWith('assets/icon.svg')"), "the game's icon is not shown"
    assert pg.is_visible('#b-new') and not pg.is_visible('#b-continue'), 'HOME offers a new campaign when there is none'
    assert pg.evaluate("(() => { const v = document.getElementById('tbg'); return v.tagName === 'CANVAS' && v.getBoundingClientRect().width >= innerWidth - 1; })()"), 'the live backdrop is not behind the menu'   # (0.72) drawn live; test/warroom.py checks it further
    pg.screenshot(path=f'{out}/menu-1-home.png')
    # (0.62) COLLECTION: five kinds, nothing met on a new browser; a ground enemy met opens with its model drawn
    tab('collection'); assert pg.evaluate("[document.querySelectorAll('#t-page .ckinds button').length, document.querySelectorAll('#t-page .chip.lock').length]") == [5, 18], 'the collection: five kinds, all eighteen enemies not yet met'
    pg.evaluate("localStorage.setItem('ofgc.career', JSON.stringify({ v: 1, n: { missions: 2, won: 1 }, met: { foe: { 'bots.H': { at: Date.now(), n: 3 } } } }))")
    tab('home'); tab('collection'); pg.wait_for_function("document.querySelector('#c-art canvas') || document.querySelector('#c-art.empty')", timeout=20000)
    assert pg.evaluate("[document.querySelector('#t-page .chip.on b').textContent, !!document.querySelector('#c-art canvas')]") == ['Crusher', True], 'an enemy met opens with its model'
    pg.screenshot(path=f'{out}/menu-1b-collection.png')
    tab('career'); assert pg.evaluate("document.querySelector('#t-page .cstat b').textContent") == '2', 'the career counts the fights'
    pg.evaluate("localStorage.removeItem('ofgc.career')"); tab('home')
    # (0.66) LIVERY: five styles and your own; the emblem in layers; the colours; the name. Nothing is kept until it is changed.
    assert not pg.evaluate("localStorage.getItem('ofgc.livery')") and pg.inner_text('#t-who') == 'NO LIVERY YET' and pg.is_visible('#t-crest'), 'before a livery is chosen, the crest is an empty shield to fill in'
    tab('livery'); assert pg.evaluate("document.getElementById('t-me').classList.contains('on') && document.querySelector('#t-tabs .on').dataset.tab === 'livery'"), 'the crest opens the livery, its tab lit'
    tab('home'); pg.click('#t-tabs [data-tab=livery]'); pg.wait_for_timeout(250); assert pg.evaluate("document.querySelectorAll('#t-page .lvcard[data-lv=preset]').length") == 5, 'the LIVERY tab does not open the livery'
    pg.screenshot(path=f'{out}/menu-1c-livery-tab.png')
    assert pg.evaluate("document.querySelectorAll('#t-page .lvcard[data-lv=preset]').length") == 5, 'five ready-made styles'
    pg.click('[data-lv=preset][data-id=nova]'); pg.wait_for_timeout(150)
    lv = lambda: pg.evaluate("JSON.parse(localStorage.getItem('ofgc.livery'))")
    assert lv()['preset'] == 'nova' and pg.inner_text('#t-who') == 'NOVA PRIME EXPEDITIONARY', 'a style is worn, and shows in the bar'
    pg.click('[data-lv=sub][data-k=emblem]'); n0 = len(lv()['emblem']['layers'])
    pg.click('[data-lv=group][data-g=MARKS]'); pg.click('[data-lv=add]'); pg.click('[data-lv=shape][data-k=crown]'); pg.wait_for_timeout(150)
    bb = pg.query_selector('#lv-big').bounding_box(); pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2 - 40, steps=3); pg.mouse.up(); pg.wait_for_timeout(150)
    L = lv(); crown = [x for x in L['emblem']['layers'] if x['k'] == 'crown']
    assert len(L['emblem']['layers']) == n0 + 1 and crown and crown[0]['y'] < 50 and L.get('edited'), f'a layer added, shaped and dragged: {crown}'
    pg.keyboard.press('Control+z'); pg.wait_for_timeout(150); assert [x for x in lv()['emblem']['layers'] if x['k'] == 'crown'][0]['y'] == 50, 'undo takes the drag back'
    pg.screenshot(path=f'{out}/menu-1c-livery.png')
    pg.click('[data-lv=sub][data-k=styles]'); assert pg.evaluate("document.querySelector('.lvcard.own').classList.contains('on')"), 'an edited style is your own'
    pg.click('[data-lv=preset][data-id=helix]'); pg.click('[data-lv=own]'); pg.wait_for_timeout(150)
    assert any(x['k'] == 'crown' for x in lv()['emblem']['layers']), 'your own design comes back after a style was tried'
    pg.click('[data-lv=sub][data-k=name]'); pg.fill('#lv-n', 'Kestrel Group'); pg.press('#lv-n', 'Tab'); pg.wait_for_timeout(150)
    assert lv()['name'] == 'Kestrel Group' and pg.evaluate("gc.app.faction.name") == 'Kestrel Group' and pg.evaluate("!!gc.app.faction.logo.layers"), 'the name is the command\'s everywhere'
    tab('home')
    pg.keyboard.press('e'); pg.wait_for_timeout(200); assert pg.evaluate("document.querySelector('#t-tabs .on').dataset.tab") == 'play', 'E steps to the next tab'
    pg.keyboard.press('q'); pg.keyboard.press('q'); pg.wait_for_timeout(200); assert pg.evaluate("document.querySelector('#t-tabs .on').dataset.tab") == 'options', 'Q steps back, and round'
    tab('livery'); pg.keyboard.press('e'); pg.wait_for_timeout(200); assert pg.evaluate("document.querySelector('#t-tabs .on').dataset.tab") == 'options', 'E from the livery: to the next tab'
    tab('play'); assert pg.evaluate("[document.querySelectorAll('#t-page .gcard[data-act=game]').length, document.querySelectorAll('#t-page .gcard .gart img').length, document.querySelectorAll('#t-page .slot').length]") == [5, 5, 0], 'PLAY: five picture cards (the campaign is the war map), and no saves to choose while there are none'
    game = lambda g: (tab('play'), pg.click(f'#t-page .gcard[data-g={g}]'), pg.wait_for_timeout(300))
    found_base = lambda: (pg.wait_for_timeout(300), pg.evaluate("!document.getElementById('modal').hidden && !!document.querySelector('.fob-setup [data-g=go]')") and pg.click('.fob-setup [data-g=go]'))     # (a new base alone is set up first: js/base/setup.js)
    pg.screenshot(path=f'{out}/menu-2-play.png')
    # FOB Commander with nothing saved: its card starts a game straight away, and it is in save 1. (0.66) With a livery made
    # there is no command to found first: the livery is the command
    game('base'); found_base(); pg.wait_for_function("gc.state !== 'title'", timeout=20000)
    assert pg.evaluate("gc.state") != 'found', 'with a livery made, a single post starts without founding a command'
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1500)
    assert pg.evaluate("gc.mode.sim.faction.name") == 'Kestrel Group', 'the base wears the livery'
    leave(); game('base'); assert pg.evaluate("gc.state") == 'title' and pg.evaluate("document.querySelectorAll('#t-page .slot').length") == 3, 'a game with a save asks which save'
    print('base save 1:', slot('base', 0)); assert 'Empty' not in slot('base', 0) and 'Empty' in slot('base', 1)
    pg.screenshot(path=f'{out}/menu-2b-saves.png')
    # save 2 is a second base of its own; save 1 is set aside whole and comes back when it is loaded
    one = pg.evaluate("localStorage.getItem('ofgc.solo.base')")
    pg.click('[data-act=slot][data-g=base][data-n="1"]'); found_base(); pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1500)
    assert pg.evaluate("JSON.parse(localStorage.getItem('ofgc.slot.base.0'))['ofgc.solo.base']") == one, 'save 1 was not set aside whole'
    leave(); game('base'); print('base saves:', slot('base', 0), '|', slot('base', 1)); assert 'Empty' not in slot('base', 0) and 'Empty' not in slot('base', 1)
    pg.click('[data-act=slot][data-g=base][data-n="0"]'); pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(800)
    assert pg.evaluate("localStorage.getItem('ofgc.solo.base')") == one or pg.evaluate("JSON.parse(localStorage.getItem('ofgc.slots')).cur.base") == 0, 'loading save 1 did not bring it back'
    leave(); game('base')
    pg.click('[data-act=del][data-g=base][data-n="1"]'); pg.click('#modal [data-x=yes]'); pg.wait_for_timeout(300); assert 'Empty' in slot('base', 1) and 'Empty' not in slot('base', 0), 'deleting save 2 should leave save 1'
    # the station: nothing saved, so its card starts it. (FEEDBACK.md, 1 December 2026) Its menu inside the game is the one panel
    # every game has, in the middle of the screen: RESUME, SETTINGS, HELP, LIVERY, SAVE, MAIN MENU (the station alone: its way out
    # is the main menu); its head says PAUSED; its pages open in it, and Esc goes back from them, then resumes
    game('orbit'); pg.wait_for_timeout(300); pg.evaluate("!document.getElementById('modal').hidden && !!document.querySelector('.or-setup [data-g=go]')") and pg.click('.or-setup [data-g=go]')     # (a new station alone is set up first: js/orbit/setup.js)
    pg.wait_for_function("gc.state === 'orbit' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1500)
    for _ in range(3):     # (a first station starts with a part in hand: Esc puts it down first, then opens the menu)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(250)
        if pg.is_visible('#menu .gm-list'): break
    pg.wait_for_selector('#menu .gm-list'); items = [b.inner_text() for b in pg.query_selector_all('#menu .gm-list button')]; print('the menu:', items)
    assert items == ['RESUME', 'SETTINGS', 'HELP', 'LIVERY', 'SAVE', 'MAIN MENU'], 'the menu inside a game is not the one panel'
    box = pg.evaluate("(() => { const r = document.querySelector('#menu .gm-box').getBoundingClientRect(); return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2]; })()")
    assert abs(box[0]) < 4 and abs(box[1]) < 24 and 'PAUSED' in pg.inner_text('#menu .gm-head'), 'the menu is not in the middle of the screen, or does not say PAUSED'
    pg.click('#menu [data-mtab=controls]'); assert 'green ring' in pg.inner_text('#menu'), "the station's controls are not on its menu's HELP"
    pg.keyboard.press('Escape'); pg.wait_for_selector('#m-resume'); pg.click('#menu [data-mtab=options]'); pg.click('#menu [data-act=o-set][data-k=hints][data-v=false]'); assert not pg.evaluate("gc.app.settings.hints"), 'HINTS OFF on the menu inside a game'
    pg.click('#menu [data-act=o-set][data-k=hints][data-v=true]'); pg.screenshot(path=f'{out}/menu-3-ingame.png')
    pg.click('#menu [data-mtab=game]'); pg.click('#m-save'); pg.wait_for_timeout(200); assert pg.is_visible('#m-resume'), 'SAVE closed the menu'
    pg.screenshot(path=f'{out}/menu-3b-panel.png')
    # LIVERY on the menu; the crest in the post's own bar opens it too
    pg.click('#menu .gm-list [data-mtab=livery]'); pg.wait_for_selector('#menu .lvp')
    pg.keyboard.press('Escape'); pg.wait_for_selector('#m-resume'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); assert pg.evaluate("document.getElementById('menu').hidden"), 'Esc on the menu does not resume'
    pg.click('#th-livery'); pg.wait_for_selector('#menu .lvp')
    pg.click('#menu [data-lv=sub][data-k=name]'); pg.fill('#lv-n', 'Kestrel Wing'); pg.press('#lv-n', 'Tab'); pg.wait_for_timeout(150)
    assert lv()['name'] == 'Kestrel Wing' and 'KESTREL WING' in pg.inner_text('#m-me'), 'the livery changed inside a game is kept, and the menu says so'
    pg.click('#menu [data-lv=sub][data-k=styles]'); pg.keyboard.press('Escape'); pg.wait_for_selector('#m-resume')
    pg.click('#m-resume'); pg.wait_for_timeout(200); assert pg.evaluate("document.getElementById('menu').hidden"), 'RESUME closes the menu'
    # PAUSED, the same in every game: the frame says it
    pg.click('#th-pause'); pg.wait_for_timeout(200); assert pg.evaluate("getComputedStyle(document.getElementById('th-stage'), '::after').content") == '"PAUSED"', 'the paused station does not say PAUSED on its frame'
    pg.click('#th-pause'); pg.wait_for_timeout(200); assert pg.evaluate("getComputedStyle(document.getElementById('th-stage'), '::after').content") in ('none', 'normal', ''), 'PAUSED stays on the frame of a running station'
    leave()
    # HOME: JUMP IN goes back to the last game played; NEWS and LEARN MORE open
    tab('home'); assert 'HIGH ORBIT' in pg.inner_text('[data-act=jump]'), 'JUMP IN should name the last game played'
    pg.click('[data-act=news]'); assert 'update' in pg.inner_text('#modal').lower(); pg.click('#modal [data-x=close]')
    pg.click('[data-act=credits]'); assert 'credits' in pg.inner_text('#modal').lower(); pg.click('#modal [data-x=close]')
    pg.click('[data-act=jump]'); pg.wait_for_function("gc.state === 'orbit' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(600); leave()
    # Orbital Fury has no menu of its own: PLAY opens its operation's setup, and leaving that comes back here
    game('fury'); pg.wait_for_timeout(3000)
    f = pg.frame_locator('#g-frame'); fr = next(x for x in pg.frames if 'ground.html' in x.url)
    print('fury:', fr.evaluate("({ title: getComputedStyle(document.getElementById('s-title')).visibility, lock: !document.getElementById('s-lock').classList.contains('hidden') || !document.getElementById('s-notice').classList.contains('hidden') })"))
    assert fr.evaluate("getComputedStyle(document.getElementById('s-title')).visibility") == 'hidden', "the ground game's own title is showing"
    pg.screenshot(path=f'{out}/menu-4-fury.png')
    fr.evaluate("(() => { const n = document.getElementById('btn-notice'); if (n && n.offsetParent) n.click(); })()"); pg.wait_for_timeout(400)
    fr.evaluate("closeLock()") if fr.evaluate("typeof closeLock === 'function'") else fr.evaluate("window.parent.gcFury.onExit()")
    title(); assert not [x for x in pg.frames if 'ground.html' in x.url], 'leaving the ground game should come back to the main menu'
    # OPTIONS (GC 0.75): GAMEPLAY, DISPLAY, AUDIO and CONTROLS, each its own page; CONTROLS has each game's keys
    tab('options'); assert [b.inner_text() for b in pg.query_selector_all('#t-page .osec button')] == ['GAMEPLAY', 'DISPLAY', 'AUDIO', 'CONTROLS'], 'the four pages of OPTIONS'
    pg.click('[data-act=o-set][data-k=hints][data-v=false]'); pg.wait_for_timeout(150); assert not pg.evaluate("JSON.parse(localStorage.getItem('ofgc.settings')).hints"), 'HINTS OFF is kept'; pg.click('[data-act=o-set][data-k=hints][data-v=true]')
    pg.click('[data-act=o-tab][data-k=audio]'); pg.fill('input[data-vol=voice]', '35'); pg.dispatch_event('input[data-vol=voice]', 'change'); pg.wait_for_timeout(100)
    assert pg.evaluate("[JSON.parse(localStorage.getItem('ofgc.settings')).voice, gc.app.audio.voice]") == [0.35, 0.35], 'VOICES is kept and heard'
    pg.click('[data-act=o-tab][data-k=display]'); pg.click('[data-act=o-set][data-k=shake][data-v="0.5"]'); assert pg.evaluate("gc.app.settings.shake") == 0.5, 'SCREEN SHAKE: HALF'
    pg.click('[data-act=o-tab][data-k=controls]'); pg.click('[data-act=o-ctl][data-k=fury]'); assert 'Infantry drop' in pg.inner_text('#t-page'), "the ground game's controls are not listed"
    assert pg.evaluate("document.querySelectorAll('#t-page [data-kb][data-kg=fury]').length") > 20, "the ground game's keys can't be changed here"     # (GC 0.73: every key is a button to change it)
    pg.screenshot(path=f'{out}/menu-5-options.png')
    # the tutorials: a practice post with no story, not saved, and back to the menu
    tab('play'); pg.click('[data-act=tut][data-g=fury]'); f = pg.frame_locator('#g-frame'); f.locator('#tut:not(.hidden)').wait_for(timeout=90000); pg.wait_for_timeout(1500)
    card = f.locator('#tut').inner_text(); print('ground tutorial:', card.replace('\n', ' | ')[:120])
    assert 'TUTORIAL · 1 OF' in card and 'YOU ARE THE SHIP' in card and 'trn.' not in card, 'the ground tutorial did not open on its first card, in words'
    seen = set()
    for _ in range(140):     # (GC 0.90: the textured ground draws slower in software; the lessons wait on the game)
        if pg.evaluate("gc.state") == 'title': break
        fr = next((x for x in pg.frames if 'ground.html' in x.url), None)
        if not fr: break
        try:
            seen.add(fr.evaluate("document.getElementById('tut-h').textContent"))
            fr.evaluate("(() => { const c = document.getElementById('tut'); if (c.classList.contains('fold')) document.getElementById('tut-x').click(); for (const id of ['tut-next', 'tut-skip', 'tut-ok']) { const b = document.getElementById(id); if (b && !b.classList.contains('hidden') && b.offsetParent) { b.click(); return id; } } })()")
        except Exception: pass
        pg.wait_for_timeout(450)
    print('ground lessons:', len(seen)); assert len(seen) >= 12 and 'TUTORIAL COMPLETE' in seen, f'the ground tutorial did not run to its end: {sorted(seen)}'
    title(); pg.wait_for_timeout(400)
    for kind in ['base', 'orbit']:
        tab('play'); before = pg.evaluate(f"localStorage.getItem('ofgc.solo.{kind}')")
        pg.click(f'[data-act=tut][data-g={kind}]'); pg.wait_for_function(f"gc.state === '{kind}' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(2500)
        card = pg.inner_text('#th-coach'); assert 'TUTORIAL · 1 OF' in card, f'the {kind} tutorial did not open on its first card'
        pg.click('#th-coach [data-gc=next]'); pg.wait_for_timeout(300); pg.click('#th-coach [data-gc=skip]'); title(); pg.wait_for_timeout(500)
        assert pg.evaluate(f"localStorage.getItem('ofgc.solo.{kind}')") == before, f'the {kind} tutorial wrote over the saved {kind}'
    # every tab fits a desktop screen with nothing to scroll to
    for name, vw, vh in [('laptop', 1280, 720), ('small', 1366, 650), ('vg', 1920, 1080)]:
        pg.set_viewport_size({'width': vw, 'height': vh})
        for t in ['home', 'play', 'livery', 'livery:emblem', 'livery:colours', 'livery:name', 'collection', 'career', 'store', 'options', 'options:display', 'options:audio', 'options:controls']:
            if t.startswith('livery:'): pg.click(f"[data-lv=sub][data-k={t.split(':')[1]}]"); pg.wait_for_timeout(200)
            elif t.startswith('options:'): pg.click(f"[data-act=o-tab][data-k={t.split(':')[1]}]"); pg.wait_for_timeout(200)
            else: tab(t)
            if t == 'options': pg.click("[data-act=o-tab][data-k=play]"); pg.wait_for_timeout(200)
            if t == 'livery': pg.click("[data-lv=sub][data-k=styles]"); pg.wait_for_timeout(200)
            # (GC 0.73: the key buttons scroll inside their own list, .kbind: only the list itself has to fit)
            sh, bottom, right = pg.evaluate("[document.getElementById('s-title').scrollHeight, Math.max(...[...document.querySelectorAll('#t-page .tpan, #t-page .btn:not(.kb-key), #t-ver')].map(e => e.getBoundingClientRect().bottom)), Math.max(...[...document.querySelectorAll('#t-bar > *, #t-page .tpan')].map(e => e.getBoundingClientRect().right))]")
            assert sh <= vh + 1 and bottom <= vh and right <= vw, f'the {t} tab does not fit a {vw}x{vh} screen (bottom {bottom}, right {right})'
            if name == 'laptop': pg.screenshot(path=f'{out}/menu-8-{t.replace(":", "-")}.png')
    br.close()
print('ERRORS:' if errs else 'no page errors'); [print(' ', e[:300]) for e in errs[:20]]
sys.exit(1 if errs else 0)

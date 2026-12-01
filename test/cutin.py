# (the ground fight's guide, item 5) Browser check of the cut-ins: a Vanguard goes down and for a few seconds a frame at the top
# left shows their helmet camera (a second, small 3D picture from where they lie, towards the nearest enemy), with their call sign
# and how long they have; it takes no clicks, the game goes on under it, it closes by itself; if they die while it plays the feed
# goes to static; without the 3D view, their face. The demolition charge's last seconds and its blast; the extraction's door camera,
# which a downed Vanguard does not take the frame from. python3 test/cutin.py [out]  (BASE: the server, :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
CI = "(() => { const el = document.getElementById('cutin'); if (!el) return null; const r = el.getBoundingClientRect(), cv = el.querySelector('.ci-cv');" \
     " let spread = -1; if (cv && cv.width) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4 * 97) { const v = d[i] + d[i + 1] + d[i + 2]; lo = Math.min(lo, v); hi = Math.max(hi, v); } spread = hi - lo; }" \
     " return { shown: !el.classList.contains('hidden') && r.width > 0, lost: el.classList.contains('lost'), tag: el.querySelector('.ci-tag').textContent, sub: el.querySelector('.ci-sub').textContent, w: el.offsetWidth, h: el.offsetHeight, x: r.left, y: r.top, spread, pe: getComputedStyle(el).pointerEvents }; })()"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type in ('error', 'warning') and 'cut-in' in m.text or (m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text) else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = 'grass'; x.faction = 'bugs'; x.sight = 'day'; x.orbit = 0; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground')"); pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter'); f.wait_for_function("__game.mission.vgAlive.length === 5 && __game.mission.t > __game.mission.dropAt + 3", timeout=120000)
    pg.wait_for_timeout(1500)
    assert f.evaluate(CI) is None or not f.evaluate(CI)['shown'], 'a cut-in before anyone went down'
    # 1. B goes down with a few of the enemy 25 m off: the helmet camera, towards them
    r = f.evaluate("""(async () => { const D = await import('./js/ground/sim/downed.js'), m = __game.mission, a = m.vgAlive.find((q) => q.team === 1);
      const live = m.enemies.filter((e) => !e.dead).slice(0, 3); live.forEach((e, i) => { e.x = a.x + 25 + i * 2; e.y = a.y - 4 + i * 3; e.stunUntil = m.t + 60; });
      D.goDownVg(m, a, 'enemy', 'enemy'); return { id: a.id, tag: m.tag(a), foes: live.length }; })()""")
    print('down:', r)
    f.wait_for_function("(() => { const el = document.getElementById('cutin'); return el && !el.classList.contains('hidden'); })()", timeout=10000); pg.wait_for_timeout(1500)
    c1 = f.evaluate(CI); print('cut-in:', c1)
    assert c1 and c1['shown'], 'no cut-in when a Vanguard went down'
    assert r['tag'] in c1['tag'] and 'HELMET' in c1['tag'], c1
    assert c1['pe'] == 'none', 'the cut-in takes clicks'
    assert c1['spread'] > 40, 'the helmet camera drew nothing'
    pg.screenshot(path=f'{out}/cutin-1-helmet.png')
    pg.screenshot(path=f'{out}/cutin-1-close.png', clip={'x': 0, 'y': 0, 'width': 420, 'height': 280})
    # (the game goes on under it: in a test browser drawing in software that can be two frames a second, so waited for, not timed)
    t0 = f.evaluate("__game.mission.t"); f.wait_for_function("__game.mission.t > %f" % (t0 + 0.6), timeout=20000)
    # 2. it closes by itself
    f.wait_for_function("document.getElementById('cutin').classList.contains('hidden')", timeout=40000)
    print('closed by itself')
    # 3. another goes down and dies while it plays: static, SIGNAL LOST, then closed
    r2 = f.evaluate("""(async () => { const D = await import('./js/ground/sim/downed.js'), m = __game.mission, a = m.vgAlive.find((q) => q.team === 3 && !q.down);
      D.goDownVg(m, a, 'enemy', 'enemy'); window.__ci = a; return { id: a.id }; })()""")
    pg.wait_for_timeout(1200)
    f.evaluate("(async () => { const D = await import('./js/ground/sim/downed.js'), m = __game.mission, a = window.__ci; D.hurtDowned(m, a, 1e6, 'enemy'); })()")
    f.wait_for_function("document.getElementById('cutin').classList.contains('lost')", timeout=10000)
    c3 = f.evaluate(CI); print('after the death:', {k: c3[k] for k in ('shown', 'lost', 'tag')}, f.evaluate("document.querySelector('#cutin .ci-lost').textContent"))
    f.evaluate("(() => { const c = __game.renderer.cut.cur; if (c) c.until += 4; })()")     # (held up a little longer for the picture: a test browser can be slower than its 1.8 s)
    pg.screenshot(path=f'{out}/cutin-2-lost.png', clip={'x': 0, 'y': 0, 'width': 420, 'height': 280})
    assert c3['shown'] and c3['lost'], 'the feed did not go to static when they died'
    f.wait_for_function("document.getElementById('cutin').classList.contains('hidden')", timeout=30000)
    # 4. without the 3D view: their face under the feed's static
    f.evaluate("(async () => { const D = await import('./js/ground/sim/downed.js'), m = __game.mission; __game.cam.g3d = false; const a = m.vgAlive.find((q) => q.team === 4 && !q.down); D.goDownVg(m, a, 'enemy', 'enemy'); })()")
    f.wait_for_function("(() => { const el = document.getElementById('cutin'), im = el.querySelector('.ci-face'); return el.classList.contains('flat') && im.naturalWidth > 0; })()", timeout=15000)
    c4 = f.evaluate("(() => { const el = document.getElementById('cutin'), im = el.querySelector('.ci-face'); return { shown: !el.classList.contains('hidden'), flat: el.classList.contains('flat'), face: !!im.getAttribute('src') && im.naturalWidth > 0, tag: el.querySelector('.ci-tag').textContent, sub: el.querySelector('.ci-sub').textContent }; })()")
    print('flat view:', c4); pg.screenshot(path=f'{out}/cutin-3-flat.png', clip={'x': 0, 'y': 0, 'width': 420, 'height': 280})
    assert c4['shown'] and c4['flat'] and c4['face'], 'no face in the flat view'
    f.evaluate("__game.cam.g3d = true")
    f.wait_for_function("document.getElementById('cutin').classList.contains('hidden')", timeout=30000)
    # 5. the demolition charge: armed with 5 s to go, the frame opens 4 s before it blows, through the nearest Vanguard's helmet,
    #    counting down; at the blast a flash, then it closes (the charge's own events, as ops.js sends them)
    f.evaluate("(() => { const m = __game.mission, a = m.vgAlive.find((q) => !q.down && !q.dead); window.__hb = { x: a.x + 30, y: a.y + 6 }; m.emit('democharge_armed', { x: window.__hb.x, y: window.__hb.y, sec: 5 }); window.__hbAt = m.t + 5; })()")
    f.wait_for_function("(() => { const el = document.getElementById('cutin'); return el && !el.classList.contains('hidden'); })()", timeout=20000)
    c5 = f.evaluate(CI); print('charge:', {k: c5[k] for k in ('shown', 'tag', 'sub', 'spread')})
    assert 'HELMET' in c5['tag'] and 'CHARGE' in c5['sub'] and c5['spread'] > 40, c5
    pg.screenshot(path=f'{out}/cutin-4-charge.png', clip={'x': 0, 'y': 0, 'width': 420, 'height': 280})
    f.wait_for_function("__game.mission.t >= window.__hbAt", timeout=30000)
    f.evaluate("(() => { const m = __game.mission, h = window.__hb; m.emit('boom', { x: h.x, y: h.y, r: 48, dmg: 0, by: 'callin', nuke: true }); m.emit('democharge_boom', { x: h.x, y: h.y, r: 48, kind: '' }); })()")
    f.wait_for_function("document.getElementById('cutin').classList.contains('boom')", timeout=10000)
    f.evaluate("(() => { const c = __game.renderer.cut.cur; if (c) c.until += 4; })()")     # (held up a little longer for the picture)
    pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/cutin-4-blast.png', clip={'x': 0, 'y': 0, 'width': 420, 'height': 280})
    print('the blast:', f.evaluate(CI)['sub'] == '')
    f.wait_for_function("document.getElementById('cutin').classList.contains('hidden')", timeout=30000)
    # 6. the extraction: the dropship's door camera as it lifts, how many are aboard; a downed Vanguard meanwhile does not take it
    f.evaluate("(() => { const m = __game.mission, a = m.vgAlive[0]; m.emit('extract_away', { x: a.x, y: a.y, n: 4 }); })()")
    f.wait_for_function("(() => { const el = document.getElementById('cutin'); return el && !el.classList.contains('hidden'); })()", timeout=20000)
    f.evaluate("(async () => { const D = await import('./js/ground/sim/downed.js'), m = __game.mission, a = m.vgAlive.find((q) => !q.down && !q.dead); if (a) D.goDownVg(m, a, 'enemy', 'enemy'); })()")
    pg.wait_for_timeout(1500)
    c6 = f.evaluate(CI); print('door:', {k: c6[k] for k in ('shown', 'tag', 'sub', 'spread')})
    assert c6['shown'] and 'DOOR' in c6['tag'] and '4' in c6['sub'] and c6['spread'] > 40, c6
    pg.screenshot(path=f'{out}/cutin-5-door.png', clip={'x': 0, 'y': 0, 'width': 420, 'height': 280})
    f.wait_for_function("document.getElementById('cutin').classList.contains('hidden')", timeout=40000)
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('cutin: OK')

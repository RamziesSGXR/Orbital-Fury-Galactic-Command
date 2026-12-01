# (the ground fight's guide, item 2) Browser check of the team's four orders on keys, and back to its own plan: V go here (to the
# aim, and hold it), Z hold here, X fall back (to the landing zone), C get the wounded out (the downed carried to the landing zone
# and lifted out by the transport's dropship: sim/medevac.js), N carry on; with Shift the same keys give the troops their orders
# (Shift+V: go here). The team panel shows the order the team is on. The troops: three groups, the guide's three broad orders (go
# here, hold, follow the team), no drawn plays or formations; a fresh drop holds where it lands. python3 test/orders.py [out]  (BASE: the server, :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
MODS = "const C = (await import('./js/ground/config.js')).CONFIG, K = await import('./js/ground/sim/combat.js'), m = __game.mission;"
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
ON = "[...document.querySelectorAll('#team-ord .btn.on')].map((b) => b.dataset.team).join()"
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
    pg.keyboard.press('Enter')
    f.wait_for_function("__game.mission.vgAlive.length === 5 && __game.mission.t > __game.mission.dropAt + 3", timeout=120000)
    assert f.evaluate("document.querySelectorAll('#team-ord [data-team]').length") == 5, 'the team panel has its five order buttons'
    # 1. V: go here, at the aim; the team goes there and holds it
    p = f.evaluate("(() => { const m = __game.mission, sq = m.squad; for (const a of [0, 1.6, 3.2, 4.8]) { const x = sq.ax + Math.cos(a) * 60, y = sq.ay + Math.sin(a) * 60; if (m.terrain.isLand(x, y) && !m.terrain.blocked(x, y)) { const c = __game.cam; c.follow = false; c.x = x; c.y = y; return { x, y }; } } return null; })()")
    assert p, 'no dry ground near the team'
    pg.wait_for_timeout(600)     # (the aim: the mouse over the marked ground, where the key gives the order)
    sp = f.evaluate("(() => { const g = __game.renderer, cv = document.getElementById('view'); const s = g.worldToScreen(%f, %f, cv); return s ? { x: s.x, y: s.y } : null; })()" % (p['x'], p['y']))
    print('aim on screen:', sp); pg.mouse.move(sp['x'], sp['y']); pg.wait_for_timeout(200)
    pg.keyboard.press('v'); pg.wait_for_timeout(300)
    o = f.evaluate("__game.mission.order")
    print('go:', o); assert o and o['kind'] == 'go', 'V gave no go-here order'
    f.wait_for_function("(() => { const m = __game.mission, o = m.order; return o && Math.hypot(m.squad.ax - o.x, m.squad.ay - o.y) < 12; })()", timeout=60000)
    pg.wait_for_timeout(4000)
    st = f.evaluate("(() => { const m = __game.mission, o = m.order; return { d: Math.hypot(m.squad.ax - o.x, m.squad.ay - o.y), on: %s }; })()" % ON)
    print('there, holding:', st); assert st['d'] < 14 and st['on'] == 'go', 'the team did not hold the marked ground'
    pg.screenshot(path=f'{out}/orders-1-go.png')
    # 2. Z: hold here; N: carry on (the plan again)
    pg.keyboard.press('z'); pg.wait_for_timeout(200)
    assert f.evaluate("__game.mission.order && __game.mission.order.kind") == 'hold' and f.evaluate(ON) == 'hold', 'Z: hold here'
    pg.keyboard.press('n'); pg.wait_for_timeout(200)
    assert f.evaluate("__game.mission.order") is None and f.evaluate(ON) == '', 'N: carry on'
    # 3. X: fall back to the landing zone
    pg.keyboard.press('x'); pg.wait_for_timeout(200)
    assert f.evaluate("__game.mission.order && __game.mission.order.kind") == 'back', 'X: fall back'
    f.wait_for_function("(() => { const m = __game.mission; return Math.hypot(m.squad.ax - m.lz.x, m.squad.ay - m.lz.y) < 12; })()", timeout=60000)
    print('fell back to the landing zone')
    # 4. Shift+V: the troops' order (go here), not the team's
    f.evaluate("(() => { const m = __game.mission; window.__io = null; const f0 = m.infantryOrder.bind(m); m.infantryOrder = (k, x, y) => { window.__io = k; return f0(k, x, y); }; })()")
    pg.keyboard.press('Shift+v'); pg.wait_for_timeout(300)
    io = f.evaluate("window.__io"); print('Shift+V gave the troops:', io)
    assert io == 'move' and f.evaluate("__game.mission.order.kind") == 'back', 'Shift+V is the troops\' go-here, and leaves the team\'s order'
    # 5. C: get the wounded out. B goes down; the team carries them to the landing zone and the medevac lifts them out
    pg.keyboard.press('n'); pg.wait_for_timeout(200)
    f.evaluate("(async () => { %s const b = m.vgAlive.find((x) => x.team === 1); K.hurtAlly(m, b, 1e6, 'player', true); })()" % MODS)
    pg.wait_for_timeout(300); assert f.evaluate("__game.mission.vgDown.length") == 1, 'B should be down'
    pg.keyboard.press('c'); pg.wait_for_timeout(300)
    assert f.evaluate("__game.mission.order && __game.mission.order.kind") == 'wounded', 'C: get the wounded out'
    f.wait_for_function("__game.mission.medevac && __game.mission.medevac.state !== 'gone'", timeout=90000)
    print('medevac called:', f.evaluate("__game.mission.medevac.state"))
    pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/orders-2-medevac.png')
    f.wait_for_function("(__game.mission.stats.medevac || 0) >= 1", timeout=90000)
    f.wait_for_function("!__game.mission.order", timeout=30000)
    r = f.evaluate("(() => { const m = __game.mission, t = m.teams[1]; return { state: m._teamState(t), boarded: !!t.boarded, gone: !!t.gone, up: m.vgAlive.length }; })()")
    print('lifted out:', r); assert r['state'] == 'wounded' and r['boarded'] and not r['gone'] and r['up'] == 4, r
    # 6. with nobody down, C is refused
    pg.keyboard.press('c'); pg.wait_for_timeout(200)
    assert f.evaluate("__game.mission.order") is None, 'nobody down: no wounded to get out'
    # 7. the troops: three groups with the guide's three broad orders (go here, hold, follow the team), no drawn plays, no
    # formations; a fresh drop holds where it lands
    tr = f.evaluate("""(() => { const m = __game.mission; return { squads: m.infantry.squads.length, tco: [...document.querySelectorAll('#tactical .tco')].map((b) => b.dataset.o),
      ord: [...document.querySelectorAll('.ord[data-o]')].map((b) => b.dataset.o), draw: !!document.querySelector('[data-a=draw]'), form: !!document.querySelector('.tac-form'),
      keys: [...document.querySelectorAll('.ord[data-o] .k')].map((k) => k.textContent) }; })()""")
    print('troops:', tr)
    assert tr['squads'] == 3 and tr['tco'] == ['infantry', 'pickup', 'move', 'protect', 'escort'] and tr['ord'] == ['infantry', 'pickup', 'move', 'protect', 'escort'], tr
    assert not tr['draw'] and not tr['form'] and tr['keys'][2:] == ['⇧V', '⇧Z', '⇧C'], tr
    f.evaluate("(() => { const m = __game.mission; m.callInfantry(m.lz.x + 12, m.lz.y + 6); })()")
    f.wait_for_function("__game.mission.infantryAlive.length > 0", timeout=90000)
    k = f.evaluate("(() => { const m = __game.mission, q = m.infantry.squads.find((s) => s.n > 0 || m.infantryAlive.some((a) => a.sq === s.i)); return q ? q.order.kind : null; })()")
    print('a fresh drop:', k); assert k == 'protect', 'a fresh drop holds where it lands (the drop is where the gunner put it)'
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('orders: OK')

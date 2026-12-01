# (the ground fight's guide, item 7) Browser check of the Molt's own operation, burning a hive's heart while the creep closes in (in
# place of the oil pump): the heart is the Molt's operation; the squad gets there, sets its charges, and the heart burns while they
# hold the ground round it; the creep closes in from every side, and anyone of ours out on it is burned; the Molt on the heart
# smother the fire; burned through, the objective is done and the heart falls in. In 3D the heart is the brood heart grown huge,
# with fire and smoke going up. python3 test/heart.py [out]  (BASE: the server, :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
LOOK = "((x, y, v) => { const c = __game.cam; c.follow = false; c.x = x; c.y = y; c.view = v; })"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = 'grass'; x.faction = 'bugs'; x.obj = 'heart'; x.sight = 'day'; x.orbit = 0; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground')"); pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter'); f.wait_for_function("__game.mission.vgAlive.length > 0", timeout=90000)
    # the Molt's own operation is the heart now
    assert f.evaluate("(async () => (await import('./js/ground/sim/ops.js')).OP_OF.bugs)()") == 'heart', 'the Molt\'s operation is not the heart'
    o = f.evaluate("(() => { const o = __game.mission.objectives.find((q) => q.type === 'heart'); return o ? { x: o.x, y: o.y, r: o.r, state: o.state, creep: o.creepR } : null; })()")
    print('heart:', o); assert o and o['state'] == 'travel', 'no hive\'s heart in this landing'
    # a short burn for the check, and the squad set down beside it
    f.evaluate("(async () => { const C = (await import('./js/ground/config.js')).CONFIG; C.objective.heart.burnSec = 30; C.objective.heart.closeSec = 40; })()")
    f.evaluate("(() => { const m = __game.mission, o = m.objectives.find((q) => q.type === 'heart'), sq = m.squad; sq.ax = o.x + o.r + 6; sq.ay = o.y; for (const [i, a] of m.vgAlive.entries()) { a.x = o.x + o.r + 6 + (i % 3) * 2; a.y = o.y + (i - 2) * 2; } })()")
    f.wait_for_function("(() => { const o = __game.mission.objectives.find((q) => q.type === 'heart'); return o.state === 'burn'; })()", timeout=90000)
    f.evaluate("%s(%f, %f, 160)" % (LOOK, o['x'], o['y'] + 30)); pg.wait_for_timeout(8000)
    st = f.evaluate("(() => { const m = __game.mission, o = m.objectives.find((q) => q.type === 'heart'); return { burn: o.burn, creep: o.creepR, status: document.getElementById('obj') ? document.getElementById('obj').textContent : '' }; })()")
    print('burning:', st); assert st['burn'] > 0 and st['creep'] < o['creep'], 'the heart is not burning, or the creep is not closing in'
    drawn = f.evaluate("(() => { const g = __game.renderer._g3; return g && g.props && g.props.loaded ? g.props.loaded : null; })()")
    pg.screenshot(path=f'{out}/heart-1-burning.png')
    # the creep burns whoever of ours is out on it
    hurt = f.evaluate("""(() => { const m = __game.mission, o = m.objectives.find((q) => q.type === 'heart'), a = m.vgAlive[0]; a.x = o.x + o.creepR + 25; a.y = o.y; window.__hp0 = a.hp; window.__ca = a.id; return a.hp; })()""")
    pg.wait_for_timeout(2500)
    hp = f.evaluate("(() => { const a = __game.mission.allies.find((x) => x.id === window.__ca); return a ? a.hp : null; })()")
    print('out on the creep:', hurt, '->', hp); assert hp is not None and hp < hurt, 'the creep does not burn anyone of ours out on it'
    f.evaluate("(() => { const m = __game.mission, o = m.objectives.find((q) => q.type === 'heart'), a = m.allies.find((x) => x.id === window.__ca); if (a) { a.x = o.x + o.r + 5; a.y = o.y + 3; } })()")
    # burned through: done, and the heart falls in
    f.wait_for_function("__game.mission.objectives.find((q) => q.type === 'heart').done", timeout=90000)
    pg.wait_for_timeout(2500); pg.screenshot(path=f'{out}/heart-2-burned.png')
    print('burned through')
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('heart: OK')

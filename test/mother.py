# (the ground fight's guide; docs/ASSETS.md "one design") Browser check of the Talon mothership as one of their own ships, their
# carrier (sp_talon_carrier, render/talonship.js), in place of 0.53.5's jellyfish: over the defence gun, where a shot is a beam of
# light up into its belly; and over the map bringing in its waves, where shot down it comes down and lies as a wreck. In 3D it is the
# model itself in the air, fading back while our side is under it. python3 test/mother.py [out]  (BASE: the server, :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
LOOK = "((x, y, v) => { const c = __game.cam; c.follow = false; c.x = x; c.y = y; c.view = v; })"
MOMS = "(() => { const g = __game.renderer._g3, k = g && g.units.kinds.get('mom'); if (!k) return 0; return k.frames ? Object.values(k.frames).reduce((s, im) => s + im.count, 0) : k.count; })()"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    # a Talon world whose landing is the defence gun's (the operation lizards can be offered)
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = 'grass'; x.faction = 'lizards'; x.obj = 'gun'; x.sight = 'day'; x.orbit = 0; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground')"); pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    (f.click('#shop-go') if f.evaluate("__game.state") == 'shop' else None); f.wait_for_function("__game.state === 'brief'", timeout=30000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter'); f.wait_for_function("__game.mission.alive.length > 0", timeout=90000); pg.wait_for_timeout(4000)
    f.wait_for_function("__game.renderer._g3 && __game.renderer._g3.units && __game.renderer._g3.units.loaded.mom > 0", timeout=60000)
    print('the carrier model in (triangles):', f.evaluate("__game.renderer._g3.units.loaded.mom"))
    # 1. over the defence gun: the carrier in the air over it, a shot a beam up into its belly
    g = f.evaluate("(() => { const o = __game.mission.objectives.find((x) => x.type === 'gun'); return o && o.ship ? { x: o.ship.x, y: o.ship.y, gx: o.gun.x, gy: o.gun.y } : null; })()")
    assert g, 'no defence gun in this landing'
    f.evaluate("%s(%f, %f, 420)" % (LOOK, g['gx'], g['gy'] + 40)); pg.wait_for_timeout(1500)     # (the gun, looked at from its south: the ship over it shows above it)
    assert f.evaluate(MOMS) >= 1, 'the carrier is not drawn over the gun'
    pg.screenshot(path=f'{out}/mother-1-gun.png')
    f.evaluate("(() => { const o = __game.mission.objectives.find((x) => x.type === 'gun'); o.gun.firedAt = __game.mission.t; })()"); pg.wait_for_timeout(250)
    b = f.evaluate("__game.renderer._g3.fx.n.bolts")
    pg.screenshot(path=f'{out}/mother-2-shot.png')
    print('gun shot, 3D bolts drawn:', b); assert b >= 2, 'the shot is not a beam in the air'
    # 2. the mothership over the map: it comes when enough war barges are down, hangs, and brings in its waves
    f.evaluate("(async () => { const C = (await import('./js/ground/config.js')).CONFIG; C.mother.minT = 0; __game.mission.mom.kills = 99; })()")
    f.wait_for_function("__game.mission.drops.some((d) => d.mom && !d.dead)", timeout=30000)
    d = f.evaluate("(() => { const d = __game.mission.drops.find((q) => q.mom && !q.dead); d.x = d.tx; d.y = d.ty; return { x: d.x, y: d.y }; })()")
    f.evaluate("%s(%f, %f, 420)" % (LOOK, d['x'], d['y'] + 90)); pg.wait_for_timeout(1500)
    n = f.evaluate(MOMS); print('carriers drawn:', n); assert n >= 1, 'the mothership is not drawn'
    pg.screenshot(path=f'{out}/mother-3-over-map.png')
    # 3. shot down: it comes down, and lies where it fell as a wreck, still drawn
    f.evaluate("(async () => { const R = await import('./js/ground/sim/reinforce.js'), m = __game.mission, d = m.drops.find((q) => q.mom && !q.dead); d.shield = 0; R.damageDrop(m, d, 1e9, 'player', true); })()")
    f.wait_for_function("__game.mission.motherWrecks.length > 0", timeout=60000); pg.wait_for_timeout(1500)
    w = f.evaluate("(() => { const w = __game.mission.motherWrecks[0]; return { x: w.x, y: w.y }; })()")
    f.evaluate("%s(%f, %f, 240)" % (LOOK, w['x'], w['y'])); pg.wait_for_timeout(1200)
    assert f.evaluate(MOMS) >= 1, 'the wreck is not drawn'
    pg.screenshot(path=f'{out}/mother-4-wreck.png')
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('mother: OK')

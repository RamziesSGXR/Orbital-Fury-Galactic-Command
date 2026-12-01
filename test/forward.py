# (the ground fight's guide, item 7) Browser check of the Foundry building forward as they come: a Foundry war party hunting the squad,
# out of the fight, puts up a gun post where it stands (sim/forward.js); the post goes up, then fires at ours in reach as a base's turret
# does; ours shoot it when nothing else is near, and a strike takes it down; in 3D it is the Foundry's turret model. Its two
# walls go up with it; an assembler, as it looks (its making: test/forward.mjs).
# python3 test/forward.py [out]  (BASE: the server, :8080 by default)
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
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = 'grass'; x.faction = 'bots'; x.sight = 'day'; x.orbit = 0; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground')"); pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter'); f.wait_for_function("__game.mission.vgAlive.length > 0", timeout=90000); pg.wait_for_timeout(2000)
    # a Foundry party set hunting the squad from 150 m off, with nobody in its way
    p0 = f.evaluate("""(async () => { const E = await import('./js/ground/sim/enemies.js'), m = __game.mission, sq = m.squad;
      const g = m.groups.find((q) => q.members.filter((e) => !e.dead).length >= 3);
      for (const a of [0.5, 2.1, 3.7, 5.3]) { const x = sq.ax + Math.cos(a) * 150, y = sq.ay + Math.sin(a) * 150; if (m.terrain.isLand(x, y) && !m.terrain.blocked(x, y)) {
        g.cx = x; g.cy = y; for (const e of g.members) { e.x = x + (Math.random() - 0.5) * 6; e.y = y + (Math.random() - 0.5) * 6; } E.alertGroup(m, g); g.buildAt = 0; return { x, y, n: g.members.length }; } }
      return null; })()""")
    print('party:', p0); assert p0, 'no ground for the party'
    f.wait_for_function("__game.mission.fwd.length > 0", timeout=60000)
    p = f.evaluate("(() => { const p = __game.mission.fwd[0]; return { x: p.x, y: p.y, build: p.build, hp: p.hp }; })()")
    print('a post going up:', p)
    f.evaluate("%s(%f, %f, 120)" % (LOOK, p['x'], p['y'] + 25))
    # (the team held well clear while it goes up: close by, ours shoot a half-built post down, as they should)
    f.evaluate("(() => { const m = __game.mission, p = m.fwd[0]; m.order = { kind: 'hold', x: m.squad.ax, y: m.squad.ay, t: m.t }; const dx = m.squad.ax - p.x, dy = m.squad.ay - p.y, d = Math.hypot(dx, dy) || 1, k = 200 / d; for (const a of m.vgAlive) { a.x = p.x + dx * k; a.y = p.y + dy * k; } m.squad.ax = p.x + dx * k; m.squad.ay = p.y + dy * k; m.order.x = m.squad.ax; m.order.y = m.squad.ay; })()")
    f.wait_for_function("__game.mission.fwd[0].build >= 1 || __game.mission.fwd[0].dead", timeout=60000)
    q = f.evaluate("(() => { const p = __game.mission.fwd[0]; return { build: p.build, dead: p.dead }; })()")
    print('post up:', q); assert q['build'] >= 1 and not q['dead'], 'the post did not go up'
    w = f.evaluate("(() => { const m = __game.mission, p = m.fwd.find((q) => q.kind === 'gun'); return m.fwd.filter((q) => q.kind === 'wall' && q.of === p.id && q.build >= 1).length; })()")
    print('its walls up:', w); assert w == 2, 'the post has not its two walls'
    # it fires at ours in reach; ours shoot it when nothing else is near
    f.evaluate("""(() => { const m = __game.mission, p = m.fwd[0], a = m.vgAlive[0]; a.x = p.x + 30; a.y = p.y + 4; for (const e of m.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 90) { e.hp = 0; m.killEnemy(e, 'player'); } })()""")
    f.wait_for_function("__game.mission.fwd[0].firedAt > 0", timeout=30000)
    pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/forward-1-post.png')
    drawn = f.evaluate("(() => { const P = __game.renderer._g3 && __game.renderer._g3.props; return P ? !!P.files && P.files.has('prop_turret_bots') : null; })()")
    print('the Foundry turret model in:', drawn)
    # an assembler beside the post (its making is test/forward.mjs's): how it looks, with the post and its walls
    f.evaluate("(() => { const m = __game.mission, p = m.fwd.find((q) => q.kind === 'gun'), K = __game.mission && 1; m.fwd.push({ id: 'fwdA', kind: 'asm', x: p.x - Math.cos(p.face) * 14, y: p.y - Math.sin(p.face) * 14, r: 4.2, hp: 1600, maxHp: 1600, build: 1, face: p.face, hurtAt: -9, dead: false, makeAt: m.t + 999, made: [], n: 0 }); })()")
    f.evaluate("%s(%f, %f, 90)" % (LOOK, p['x'], p['y'] + 10)); pg.wait_for_timeout(2500); pg.screenshot(path=f'{out}/forward-2-walls-assembler.png')
    st = f.evaluate("(() => { const p = __game.mission.fwd[0]; return { hp: p.hp, max: p.maxHp, fired: p.firedAt > 0 }; })()")
    print('after a while:', st); assert st['fired'], 'the post does not fire'
    # a strike takes it down
    f.evaluate("(async () => { const K = await import('./js/ground/sim/combat.js'), m = __game.mission, p = m.fwd[0]; K.damageArea(m, p.x, p.y, 8, 5000, { L: 1, M: 1, H: 1, B: 1 }, 'player', true); })()")
    pg.wait_for_timeout(300)
    assert f.evaluate("__game.mission.fwd[0].dead"), 'a strike did not take the post down'
    print('struck down')
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('forward: OK')

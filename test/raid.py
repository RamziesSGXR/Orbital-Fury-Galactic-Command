# (the ground fight's guide, item 7) Browser check of the Talon raiding: a Talon party hunting goes for the weak point (a Vanguard with
# nobody of the team close, the troops, civilians) before the team together, and after its charges it pulls back, not fighting, its
# shields coming back, then comes again (sim/enemies.js, CONFIG.enemies.tactics.raid). python3 test/raid.py [out]  (BASE: :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = 'grass'; x.faction = 'lizards'; x.sight = 'day'; x.orbit = 0; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground')"); pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter'); f.wait_for_function("__game.mission.vgAlive.length === 5 && __game.mission.t > __game.mission.dropAt + 3", timeout=120000)
    # 1. the weak point first: the team together 45 m one way, A alone 70 m the other way; the party goes for A
    r = f.evaluate("""(async () => { const E = await import('./js/ground/sim/enemies.js'), m = __game.mission, sq = m.squad;
      const g = m.groups.find((q) => q.members.filter((e) => !e.dead).length >= 3); if (!g) return null;
      const cx = sq.ax + 120, cy = sq.ay; const ok = (x, y) => m.terrain.isLand(x, y) && !m.terrain.blocked(x, y);
      let px = cx, py = cy; for (const a of [0, 1.6, 3.2, 4.7]) { const x = sq.ax + Math.cos(a) * 120, y = sq.ay + Math.sin(a) * 120; if (ok(x, y)) { px = x; py = y; break; } }
      g.cx = px; g.cy = py; for (const e of g.members) { e.x = px + (Math.random() - 0.5) * 6; e.y = py + (Math.random() - 0.5) * 6; }
      const ux = (sq.ax - px) / 120, uy = (sq.ay - py) / 120, A = m.vgAlive.find((a) => a.team === 0);
      for (const a of m.vgAlive) { if (a === A) continue; a.x = px + ux * 45 + (a.team - 2) * 2; a.y = py + uy * 45; }
      A.x = px - ux * 70; A.y = py - uy * 70;
      m.order = { kind: 'hold', x: px + ux * 45, y: py + uy * 45, t: m.t }; sq.ax = m.order.x; sq.ay = m.order.y;
      E.alertGroup(m, g); g.targetT = 0; window.__g = m.groups.indexOf(g); return { A: A.id, n: g.members.length }; })()""")
    print('set up:', r); assert r, 'no Talon party to raid with'
    pg.wait_for_timeout(1200)
    tg = f.evaluate("(() => { const g = __game.mission.groups[window.__g]; return g.target ? { id: g.target.id, type: g.target.type, team: g.target.team } : null; })()")
    print('the party goes for:', tg); assert tg and tg['id'] == r['A'], 'the Talon did not go for the lone Vanguard'
    # 2. struck twice: it pulls back, not fighting, then comes again
    f.evaluate("(() => { const g = __game.mission.groups[window.__g]; g.cav = 'wheel'; g.cavN = 2; g.cavT = 0; })()")
    f.wait_for_function("(() => { const m = __game.mission, g = m.groups[window.__g]; return g && g.pull > m.t; })()", timeout=10000)
    p = f.evaluate("(() => { const m = __game.mission, g = m.groups[window.__g]; return { left: g.pull - m.t, to: g.pullTo, raids: g.raids }; })()")
    print('pulling back:', p); assert p['raids'] == 1 and p['left'] > 5, p
    print('told on screen (when in sight):', f.evaluate("!!__game.mission.raidSeen"))
    pg.wait_for_timeout(2500)
    fire = f.evaluate("__game.mission.groups[window.__g].members.filter((e) => !e.dead && e.tgt).length")
    print('members fighting while pulling back:', fire); assert fire == 0, 'a party pulling back still fights'
    f.wait_for_function("(() => { const m = __game.mission, g = m.groups[window.__g]; return !g || !(g.pull > m.t); })()", timeout=30000)
    st = f.evaluate("(() => { const m = __game.mission, g = m.groups[window.__g]; return g ? g.state : 'gone'; })()")
    print('after:', st); assert st in ('hunt', 'gone', 'patrol'), st
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('raid: OK')

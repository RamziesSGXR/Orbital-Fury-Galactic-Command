# (the ground fight's guide, item 7) Browser check of the Molt's strains, how they look: a Molt world blighted through (the war
# map's blight 1): the team told on landing what has changed; a pack of Molt each a little apart in size and cast, fliers among
# them drawn up in the air; a Molt with acid in it bursts green. The rules are test/strains.mjs.
# python3 test/strains.py [out]  (BASE: the server, :8080 by default)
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
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = 'grass'; x.faction = 'bugs'; x.sight = 'day'; x.orbit = 0; x.blight = 1; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground')"); pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    told = []
    f.evaluate("(() => { window.__told = []; const m = __game.mission, emit = m.emit.bind(m); m.emit = (type, ev) => { if (type === 'notice' && /CHANGED/.test(ev.text)) window.__told.push(ev.text); return emit(type, ev); }; })()")
    pg.keyboard.press('Enter'); f.wait_for_function("__game.mission.vgAlive.length > 0 && __game.mission.t > __game.mission.dropAt + 5", timeout=150000)
    print('strain:', f.evaluate("__game.mission.strain"), '| told:', f.evaluate("window.__told"))
    assert f.evaluate("window.__told.length") == 1, 'the team was not told on landing'
    # a pack brought in 30 m from the team, fliers among it; the camera on it
    p = f.evaluate("""(() => { const m = __game.mission, a = m.vgAlive[0]; let g = m.groups.filter((q) => q.members.some((e) => !e.dead && e.fly)).sort((x, y) => y.members.length - x.members.length)[0] || m.groups.find((q) => q.members.length >= 4);
      const x = a.x + 30, y = a.y + 8; g.cx = x; g.cy = y; for (const e of g.members) { e.x = x + (Math.random() - 0.5) * 12; e.y = y + (Math.random() - 0.5) * 12; e.stunUntil = m.t + 30; }
      for (const q of m.vgAlive) q.hp = q.maxHp * 50;
      window.__ids = g.members.map((e) => e.id); window.__deaths = [];
      { const keep = new Set(window.__ids), ke = m.killEnemy.bind(m); m.killEnemy = (e, by) => { if (keep.has(e.id) && !window.__letDie) { window.__deaths.push(by); e.hp = e.maxHp; return; } return ke(e, by); }; }     // (kept for the picture: the team fires on them) const c = __game.cam; c.follow = false; c.view = 42; c.x = x; c.y = y;
      return { n: g.members.length, fly: g.members.filter((e) => e.fly).length, plated: g.members.filter((e) => e.plated).length, sizes: [...new Set(g.members.map((e) => e.look ? Math.round(e.look.s * 100) : 100))].length }; })()""")
    print('the pack:', p)
    for k in range(3):     # (centre the camera on the pack, by the 3D view's own ground under the middle of the screen)
        f.evaluate("(() => { const g3 = __game.renderer._g3, c = __game.cam, P = __game.mission.enemies.filter((e) => window.__ids.includes(e.id) && !e.dead); if (!g3 || !g3.W || !P.length) return; const mx = P.reduce((a, e) => a + e.x, 0) / P.length, my = P.reduce((a, e) => a + e.y, 0) / P.length; const w = g3.toWorld(g3.W / 2, g3.H / 2); if (w) { c.x += mx - w.x; c.y += my - w.y; } })()")
        pg.wait_for_timeout(1500)
    pg.wait_for_timeout(2500)
    u = f.evaluate("""(() => { const L = __game.renderer._u3 || []; const fl = L.filter((q) => q.k === 'bugs:fly'), tinted = L.filter((q) => /^bugs:/.test(q.k) && q.tint), rs = new Set(L.filter((q) => /^bugs:L/.test(q.k)).map((q) => Math.round(q.r * 100)));
      return { drawn: L.length, fliers: fl.length, fliersUp: fl.filter((q) => q.up > 4).length, tinted: tinted.length, lightSizes: rs.size }; })()""")
    u['pack'] = f.evaluate("(() => { const P = __game.mission.enemies.filter((e) => window.__ids.includes(e.id)); return { saved: window.__deaths.length, alive: P.filter((e) => !e.dead).length, fliers: P.filter((e) => e.fly && !e.dead).length, seen: P.filter((e) => !e.dead && e.vis > 0).length }; })()")
    print('drawn:', u); pg.screenshot(path=f'{out}/strains-1-pack.png')
    assert u['fliers'] == 0 or u['fliersUp'] == u['fliers'], 'a flier drawn on the ground'
    if p['fly']: assert u['fliers'] > 0, 'the pack has fliers but none is drawn as one'
    assert u['tinted'] > 0 and u['lightSizes'] > 2, 'the Molt all look alike'
    # an acid burst, in view
    f.evaluate("(() => { window.__letDie = true; const m = __game.mission, e = m.enemies.find((q) => window.__ids.includes(q.id) && !q.dead); e.acid = true; e.hp = 0; m.killEnemy(e, 'squad'); })()")
    pg.wait_for_timeout(500); pg.screenshot(path=f'{out}/strains-2-acid.png')
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('strains look: OK')

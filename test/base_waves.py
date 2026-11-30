# (GC 0.97) Browser check of FOB Commander's defensive waves: python3 test/base_waves.py [out]   (needs the server on 8080)
#   - a raid at its hour comes as a wave: the enemy on the ground in 3D (the ground fight's models), the bar across the top
#   - every trooper fit to fight takes a post at the wall facing it, up on the walkway of a wall on a foundation
#   - turrets and troopers fire (tracers drawn); the enemy is killed, or batters the wall, or gets in
#   - it ends with the Office's report and the bar goes; the wall it battered is patched
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto('http://localhost:8080/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pg.click('#b-new'); pg.click('#f-go'); pg.click('#modal [data-x=close]'); pg.wait_for_timeout(700)
    pid = pg.evaluate('sgs.g.P.find(p => p.owner === "fed" && p.ring === 1).id')
    pg.evaluate(f'gc.app.theatre("base", {{ system: sgs.g.P[{pid}] }})')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=120000)
    pg.wait_for_timeout(1000)
    S = lambda js: pg.evaluate('(() => { const s = gc.mode.sim, v = gc.mode.view; ' + js + ' })()')
    # a concrete ring, its south side on a foundation with two turrets on it, and trained troopers
    r = S("""v.setQuality('low'); s.foundedF = true; s.supplies += 90000; s.equipFree = true; s.noRaids = true; for (let i = 0; i < 600; i++) s.step(0.1);
      const hq = s.b.find(b => b.type === 'hq'), [dx, dz] = s.door(hq);
      const line = (x0, z0, x1, z1, k) => { const a = s.snapLine({ x: x0 + 0.5, z: z0 + 0.5 }, 'free', k), b = s.snapLine({ x: x1 + 0.5, z: z1 + 0.5 }, 'free', k, a); const c = s.checkLine(a, b, k); return c.ok ? !!s.drawLine(a, b, k) : c.why; };
      const x0 = dx - 10, x1 = dx + 10, z0 = dz - 8, z1 = dz + 12;
      const slab = !!s.lay(x0 - 1, z1 - 1, x1 + 1, z1 + 1, 'ops', 0, true);
      const ring = [line(x0, z0, x1, z0, 'cwall'), line(x1, z0, x1, z1, 'cwall'), line(x1, z1, x0, z1, 'cwall'), line(x0, z1, x0, z0, 'cwall')].every(x => x === true);
      s.recalc(); let tur = 0;
      for (const x of [dx - 4, dx + 4]) { const b = s.mountAt('turret', x, z1) ? s.place('turret', x, z1, 0, true) : null; if (b) { b.done = true; b.prog = 1; b.stock.ammo = 15; tur++; } }     // (GC 0.98.3: stocked, as the trucks would: a dry turret does not fire)
      for (const t of s.troops) { t.train = 100; t.hurt = 0; }
      const ss = !!s.lay(dx + 2, dz + 3, dx + 5, dz + 6, 'ops', 0, true), sg = s.place('shield', dx + 2, dz + 3, 0, true); if (sg) { sg.done = true; sg.prog = 1; } const w0 = s.work.bind(s); s.work = b => b.type === 'shield' ? 1 : w0(b);     // (GC 0.98) a Shield Generator
      v.target.set(v.wx(dx), 0, v.wx(z1 + 3)); v.zoomT = 12;
      s.raid = { k: 'raiders', size: 3, week: s.week, wt: s.wt, dir: 2 };
      return { slab, ring, tur, closed: s.fortify().closed, troops: s.troops.length, shield: ss && !!sg };""")
    print('base', r)
    assert r['slab'] and r['ring'] and r['tur'] == 2 and r['closed'] and r['shield'], 'the walled base did not go up'
    pg.wait_for_function('!!gc.mode.sim.wave', timeout=20000)
    w = S("const w = s.wave; return { shields: w.shields.length, n: w.foes.length, posts: w.posts.size, walk: [...w.posts.values()].filter(p => p.onWalk).length, foe: s.foe(), bar: !document.getElementById('wavebar')?.hidden && document.getElementById('wavebar')?.textContent };")
    print('wave', w)
    assert w['n'] >= 6, 'too few came'
    assert w['posts'] == r['troops'], 'not every trooper fit to fight took a post'
    assert w['walk'] > 0, 'nobody went up on the walkway of the wall on a foundation'
    assert w['bar'] and 'WAVE' in w['bar'], 'no wave bar'
    assert w['shields'] == 1 and 'SHIELD' in w['bar'], 'the Shield Generator is not up in the wave'
    # run it on faster than this software renderer draws, watching for the enemy drawn, troopers up on the walkway and tracers
    seen = {'drawn': 0, 'up': 0, 'tracers': 0, 'shots': 0, 'domes': 0}
    for k in range(60):
        o = S("""for (let i = 0; i < 20 && s.wave; i++) s.waveStep(0.05);
          const L = gc.mode.view.life || null, W = v.wave3d; let up = 0; if (L) for (const a of L.actors.values()) if (a.up > 0.3) up++;
          return { live: !!s.wave, domes: W ? [...W.domes.values()].filter(d => d.visible).length : 0, drawn: W?.crowd?.n || 0, up, tracers: W ? W.lines.geometry.drawRange.count : 0, shots: s.wave ? s.wave.shots.length : 0 };""")
        for key in seen: seen[key] = max(seen[key], o[key])
        if k == 12: pg.screenshot(path=f'{out}/waves-fight.png')
        pg.wait_for_timeout(150)
        if not o['live']: break
    print('seen', seen)
    assert seen['drawn'] > 0, 'the enemy was not drawn'
    assert seen['domes'] > 0, 'no shield dome drawn'
    assert seen['shots'] > 0 and seen['tracers'] > 0, 'nobody fired, or the fire was not drawn'
    end = S("return { live: !!s.wave, last: s.lastRaid, bar: !!document.getElementById('wavebar') && !document.getElementById('wavebar').hidden };")
    print('end', end)
    assert not end['live'] and end['last'] and end['last']['out'] in ('repelled', 'held', 'overrun'), 'the wave did not end with a report'
    pg.wait_for_timeout(500)
    assert not S("return !!document.getElementById('wavebar') && !document.getElementById('wavebar').hidden;"), 'the wave bar stayed up'
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('waves OK')

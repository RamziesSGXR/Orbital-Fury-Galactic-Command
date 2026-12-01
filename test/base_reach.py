# FOB Commander, piece 5: defences that read, people who react (Ramzies, 1 December 2026: "Turrets walls and towers are
# unclear how they're placed and work"; "Citizens and everyone acts like normal rather then attacking enemies or taking cover")
#   python3 test/base_reach.py [out]   (BASE: the server, default http://localhost:8080)
#   - a turret in hand shows its reach on the ground, further on the wall; selected, the same; DEFEND shows every defence's
#   - a gun that cannot fire says why: on its card, and as a mark over it
#   - in a wave, whoever is not at the wall runs for cover (the Underground Bunker, or the nearest roof)
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; errs = []
os.makedirs(out, exist_ok=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(os.environ.get('BASE', 'http://localhost:8080').rstrip('/') + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("!!(window.gc && typeof window.gc.openGame === 'function')", timeout=60000)
    pg.evaluate('gc.openGame("base")')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=120000)
    pg.wait_for_timeout(1000)
    print(pg.evaluate('JSON.stringify(gc.mode.fast())'))
    S = lambda e: pg.evaluate(f'(() => {{ const s = gc.mode.sim, v = gc.mode.view; {e} }})()')
    # a turret on gravel by the post, dry; a mortar pit beside it; troopers trained
    r = S("""v.setQuality('low'); s.supplies += 90000; s.equipFree = true; s.noRaids = true;
      const hq = s.post(); let tur = null, mor = null;
      for (let k = 0; k < 3600 && !(tur && mor); k++) { const x = hq.x - 30 + (k % 60), z = hq.z + 8 + Math.floor(k / 60); if (!s.layCheck(x, z, x + 3, z + 3, 'concrete').ok) continue; s.lay(x, z, x + 3, z + 3, 'concrete', true); for (const q of s.slabs()) { q.done = true; q.prog = 1; } s.recalc();
        if (!tur && s.canPlace('turret', x, z, 0).ok) { tur = s.place('turret', x, z, 0, true); continue; } if (!mor && s.canPlace('mortar', x, z, 0).ok) mor = s.place('mortar', x, z, 0, true); }
      for (const b of [tur, mor]) if (b) { b.done = true; b.prog = 1; b.stock.ammo = 0; }
      for (const t of s.troops) { t.train = 100; t.hurt = 0; } s.recalc();
      v.target.set(v.wx(tur.x), 0, v.wx(tur.z)); v.zoomT = v.zoom = 14;
      return { tur: tur && tur.id, mor: mor && mor.id, why: tur && s.silentWhy(tur), reach: s.reachOf('turret', tur.x + 0.5, tur.z + 0.5, tur).map(r => r.r) };""")
    print('defences', r); assert r['tur'] and r['mor'] and 'ammunition' in r['why'] and r['reach'][0] >= 7, r
    # selected: its reach on the ground; its card says why it is silent
    pg.evaluate(f"gc.mode.select({r['tur']})"); pg.wait_for_timeout(500)
    sel = S("return { rings: v.reachG ? v.reachG.children.length : 0, status: document.querySelector('#fb-selp .sp-status')?.textContent || '' };")
    print('selected', sel); assert sel["rings"] >= 1 and 'Silent' in sel['status'] and 'ammunition' in sel['status'], 'a selected turret shows no reach, or does not say why it is silent'
    try: pg.wait_for_function(f"!!document.querySelector('#fb-marks .mk[data-mk=\"{r['tur']}\"]')", timeout=15000)
    except Exception: pass
    mk = pg.evaluate(f"(() => {{ const m = document.querySelector('#fb-marks .mk[data-mk=\"{r['tur']}\"]'); return m ? (m.title || m.textContent) : null; }})()")
    print('mark', mk); assert mk and 'Silent' in mk, 'no mark over the silent turret'
    pg.screenshot(path=f'{out}/p5-turret-selected.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # DEFEND open: every defence's reach
    pg.evaluate("document.querySelector('#fb-groups [data-w=defend]').click()"); pg.wait_for_timeout(300)
    if pg.evaluate("document.getElementById('fb-items').hidden"): pg.evaluate("document.querySelector('#fb-groups [data-w=defend]').click()"); pg.wait_for_timeout(300)
    al = S("return v.reachAllG ? v.reachAllG.children.length : 0;"); print('DEFEND rings', al); assert al >= 2, 'DEFEND does not show the reach of every defence'
    pg.screenshot(path=f'{out}/p5-defend-reach.png')
    # a turret in hand: its reach where it would go
    pg.evaluate("document.querySelector('#fb-items .bi-chips [data-g=guns]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#fb-items [data-b=turret]').click()"); pg.wait_for_timeout(200)
    for x, y in [(640, 360), (650, 370), (660, 365)]: pg.mouse.move(x, y); pg.wait_for_timeout(150)
    gh = S("return v.reachG ? v.reachG.children.length : 0;"); print('in hand', gh); assert gh >= 1, 'a turret in hand shows no reach'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # a wave: who is not at the wall takes cover
    S("v.life.flights = []; v.life.hold.clear(); s.raid = { k: 'raiders', size: 3, week: s.week, wt: s.wt, dir: 2, live: true }; s.waveStart(s.raid); return 0;")     # (the tests' quick start leaves the landing party aboard: let them off)
    pg.wait_for_function('!!gc.mode.sim.wave', timeout=30000)
    S('for (let i = 0; i < 40; i++) v.life.update(0.1); return 0;'); pg.wait_for_timeout(1500)     # (software rendering draws a frame or two a second: the people are moved on by hand)
    cv = S("""const L = v.life; if (!L) return null; const w = s.wave; let cover = 0, post = 0, other = 0;
      for (const t of s.troops) { const a = L.actors.get(t.id); if (!a) continue; if (w.posts.has(t.id)) post++; else if (a.task === 'cover') cover++; else other++; }
      return { cover, post, other };""")
    civ = S("return [...v.life.actors.values()].filter(a => a.extra === 'civ').map(a => a.task);")
    print('in the wave', cv, 'the staff:', civ)
    assert cv and cv['cover'] + cv['post'] > 0 and cv['other'] == 0 and all(t == 'cover' for t in civ), 'people carry on as normal in a wave'
    pg.screenshot(path=f'{out}/p5-wave-cover.png')
    br.close()
assert not errs, errs
print('no page errors · the defences read')

# (GC 0.89) Browser check of FOB Commander's walls: python3 test/base_walls.py [out]   (needs the server on 8080)
#   - WALLS (under DEFEND) has four kinds of wall (fence, barrier, concrete, fortified), a gate and TAKE DOWN, fitting without a scroll
#   - each draws and closes the base like a wall; a gate is put into a wall with a click (there are no roads)
#   - concrete and fortified walls need the Concrete Batch Plant; a fortified wall only goes along finished concrete (or
#     reinforced concrete), not along dirt
#   - what the wall is made of counts in a raid: a fence for less, concrete for more, fortified most
#   - (0.96) on a foundation a wall is taller and stronger, with a walkway, lamps, banners; lookouts mount on it; searchlights
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(__import__('os').environ.get('BASE', 'http://localhost:8080').rstrip('/') + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pid = 1     # (step 6: a test world of its own)
    pg.evaluate(f'gc.openGame("base")')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=120000)
    pg.evaluate('gc.mode.settle()')     # (the landing: the Command Post and a pad set down for the check)
    pg.wait_for_timeout(1000)
    S = lambda js: pg.evaluate('(() => { const s = gc.mode.sim, v = gc.mode.view; ' + js + ' })()')
    # --- the bar
    pg.evaluate("document.querySelector('#fb-groups [data-w=defend]').click()"); pg.wait_for_timeout(400)
    bar = pg.evaluate("""(() => { const it = document.getElementById('fb-items'), row = it.querySelector('.bi-row'), cs = [...it.querySelectorAll('[data-b]')], last = cs[cs.length - 1].getBoundingClientRect(), r = row.getBoundingClientRect(); return { cards: cs.map(b => b.dataset.b), sh: it.scrollHeight, ch: it.clientHeight, sw: row.scrollWidth, cw: row.clientWidth, lastRight: last.right, rowRight: r.right }; })()""")
    print('bar', bar)
    assert all(k in bar['cards'] for k in ['wall', 'cwall', 'rampart', 'gate', 'unroad']) and 'fence' not in bar['cards'], 'WALLS does not have the three walls, the gate and TAKE DOWN (FOB piece 4: no timber barricade)'
    assert not [k for k in bar['cards'] if k.startswith('road') or k == 'path'], 'a road is still on the bar'
    assert bar['sh'] <= bar['ch'] + 1 and bar['sw'] <= bar['cw'] + 1 and bar['lastRight'] <= bar['rowRight'] + 1, 'the WALLS bar scrolls, or a card falls off its end'
    pg.screenshot(path=f'{out}/walls-bar.png')
    pg.evaluate("document.querySelector('#fb-groups [data-w=defend]').click()"); pg.wait_for_timeout(200)     # the bar folds
    # --- one of each, side by side, south of the command post
    r = S("""v.setQuality('low'); s.foundedF = true; s.supplies += 9000; for (let i = 0; i < 600; i++) s.step(0.1);
      const hq = s.b.find(b => b.type === 'hq'), [dx, dz] = s.door(hq), N = s.N;
      const line = (x0, z0, x1, z1, k) => { const a = s.snapLine({ x: x0 + 0.5, z: z0 + 0.5 }, 'free', k), b = s.snapLine({ x: x1 + 0.5, z: z1 + 0.5 }, 'free', k, a); const c = s.checkLine(a, b, k); return c.ok ? !!s.drawLine(a, b, k) : c.why; };
      const out = { noBatch: line(dx - 8, dz + 8, dx + 8, dz + 8, 'cwall') };
      s.equipFree = true;
      out.fence = line(dx - 8, dz + 6, dx + 8, dz + 6, 'fence'); out.wall = line(dx - 8, dz + 8, dx + 8, dz + 8, 'wall');
      out.cwall = line(dx - 8, dz + 10, dx + 8, dz + 10, 'cwall'); out.bare = line(dx - 8, dz + 13, dx + 8, dz + 13, 'rampart');
      s.lay(dx - 9, dz + 16, dx + 9, dz + 18, 'dirt', true); out.dirt = line(dx - 8, dz + 17, dx + 8, dz + 17, 'rampart');
      const sl = s.lay(dx - 9, dz + 12, dx + 9, dz + 14, 'concrete', true); out.rampart = line(dx - 8, dz + 13, dx + 8, dz + 13, 'rampart');
      out.str = ['fence', 'wall', 'cwall', 'rampart'].map((k, i) => s.wallStr.get((dz + [6, 8, 10, 13][i]) * N + dx));
      out.lift = s.surfAt(dx + 0.5, dz + 13.5) - s.hAt(dx + 0.5, dz + 13.5);
      v.target.set(v.wx(dx), 0, v.wx(dz + 9)); v.zoomT = 6.5;
      return out;""")
    print('walls', r)
    assert 'Batch Plant' in r['noBatch'], 'a concrete wall went up without a batch plant'
    assert r['fence'] is True and r['wall'] is True and r['cwall'] is True and r['rampart'] is True, 'a wall would not draw'
    assert r['bare'] is not True and 'concrete' in r['bare'] and r['dirt'] is not True and 'concrete' in r['dirt'], 'a fortified wall went up on bare ground or on dirt'
    assert r['str'] == sorted(r['str']) and r['str'][0] < 1 < r['str'][2] < r['str'][3], 'the walls are not worth more as they get stronger'
    assert r['lift'] > 0.02, 'the fortified wall does not stand on its foundation'
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f'{out}/walls-four.png')
    # --- closing the base: a fence ring, then the same ring in concrete scores higher
    f = S("""const hq = s.b.find(b => b.type === 'hq'), [dx, dz] = s.door(hq);
      const ring = (k, R) => { const pts = [[dx - R, dz - R], [dx + R, dz - R], [dx + R, dz + R + 6], [dx - R, dz + R + 6]]; let ok = true; for (let i = 0; i < 4; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % 4]; const a = s.snapLine({ x: x0 + 0.5, z: z0 + 0.5 }, 'free', k), b = s.snapLine({ x: x1 + 0.5, z: z1 + 0.5 }, 'free', k, a); const c = s.checkLine(a, b, k); ok = ok && c.ok && !!s.drawLine(a, b, k); } return ok; };
      const a = ring('fence', 24); s.recalc(); const f1 = s.fortify(), g0 = s.gates.length, b0 = s.wallBonus().closed;
      const off = s.checkGate(dx, dz + 2), gt = s.openGate(dx + 3.5, dz - 23.5), b1 = s.wallBonus().closed, out = s.pathTo(dx + 0.5, dz + 1.5, dx + 3.5, dz - 40).length;
      return { ring: a, closed: f1.closed, str: f1.str, g0, b0, off: off.ok || off.why, gate: !!gt, gates: s.gates.length, tiles: s.gates.map((g) => g.tiles.length), b1, stillClosed: !s.open, out };""")
    print('fence ring', f)
    assert f['ring'] and f['closed'], 'a fence all the way round did not close the base'
    assert f['g0'] == 0 and not f['b0'], 'a wall has a gate nobody put in it'
    assert f['off'] is not True and 'wall' in f['off'], 'a gate may be opened where there is no wall'
    assert f['gate'] and f['gates'] == 1 and 2 <= f['tiles'][0] <= 3 and f['b1'] and f['stillClosed'] and f['out'] > 3, 'a gate put into the wall does not open it to your own people and keep the base closed'
    # --- (GC 0.96) walls finished: on a finished foundation a wall stands taller and counts stronger; a lookout (or a floodlight,
    # or a turret) mounts on a wall's top; walkways, lamps, banners and searchlights are fitted along the walls
    m = S("""const hq = s.b.find(b => b.type === 'hq'), [dx, dz] = s.door(hq), N = s.N;
      const line = (x0, z0, x1, z1, k) => { const a = s.snapLine({ x: x0 + 0.5, z: z0 + 0.5 }, 'free', k), b = s.snapLine({ x: x1 + 0.5, z: z1 + 0.5 }, 'free', k, a); const c = s.checkLine(a, b, k); return c.ok ? !!s.drawLine(a, b, k) : c.why; };
      const before = s.fortify().str;
      const lay = s.lay(dx - 10, dz + 29, dx + 10, dz + 31, 'concrete', true); s.recalc();
      const after = s.fortify().str;
      const look = s.canPlace('lookout', dx, dz + 30, 0), bare = s.canPlace('lookout', dx, dz + 10, 0), big = s.canPlace('barracks', dx - 1, dz + 10, 0);
      const lb = look.ok ? s.place('lookout', dx, dz + 30, 0) : null;
      if (lb) { lb.done = true; lb.prog = 1; }
      window.__lb = lb && lb.id; v.target.set(v.wx(dx), 0, v.wx(dz + 30)); v.zoomT = 8;
      return { lay: !!lay, before, after, onSlab: s.wallOnSlab(dx, dz + 30), look: look.ok ? 'mount' + !!look.mount : look.why, bare: bare.ok ? 'mount' + !!bare.mount : bare.why, big: big.ok || big.why, lb: !!lb };""")
    print('finished walls', m)
    assert m['lay'] and m['onSlab'], 'no foundation under the wall'
    assert m['after'] > m['before'] + 0.005, 'a wall on a foundation does not count stronger'
    assert m['look'] == 'mounttrue' and m['bare'] == 'mounttrue', 'a lookout does not mount on the wall'
    assert m['big'] is not True, 'a barracks went onto the wall'
    pg.wait_for_timeout(2000)
    d = S("""const g = v.bm.get(window.__lb), mats = new Set(); v.roadG.traverse(o => { if (o.isInstancedMesh) mats.add(o.material); });
      return { lifted: g ? +g.userData.model.position.y.toFixed(2) : -1, lights: (v.searchlights || []).length, walk: mats.has(v.walkMats?.grate), lamps: mats.has(v.lampHead), flags: !!v.bannerMat && mats.has(v.bannerMat) };""")
    print('fittings', d)
    assert d['lifted'] > 0.9, 'the mounted lookout is not on the wall top'
    assert d['lights'] >= 4, 'no searchlights on the corner towers'
    assert d['walk'] and d['lamps'] and d['flags'], 'walkway, lamps or banners missing on the wall on a foundation'
    pg.screenshot(path=f'{out}/walls-finished.png')
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('walls OK')

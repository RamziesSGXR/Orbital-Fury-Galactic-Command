# Browser check of the base's controls (0.53): python3 test/base_ui.py [out]  (needs `npm start` running)
#   - dragging the ground moves it with the pointer, up and down as well as left and right
#   - a wall drawn with the mouse, sloppily, keeps to the tiles (there are no roads: Ramzies, 1 December 2026)
#   - (GC 0.81, the standalone game's interface) the task board's orders; the build bar's cards; the building card on the
#     right; a request answered from the task board; the readouts with a breakdown on hover; the clock
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(__import__('os').environ.get('BASE', 'http://localhost:8080').rstrip('/') + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pid = 1     # (step 6: a test world of its own)
    pg.evaluate(f'gc.openGame("base")')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=120000)
    pg.evaluate('gc.mode.settle()')     # (the landing: the Command Post and a pad set down for the check)
    pg.wait_for_timeout(3000)
    # the task board's orders on a first base, and the readouts at the top
    # (4 December 2026, quick to the fun) a gun first: a turret by the Command Post, then the ground
    assert pg.evaluate("document.querySelector('#fb-body .tb-next').textContent.includes('A turret by the Command Post')"), 'no first order on the task board'
    pg.evaluate("(() => { const s = gc.mode.sim, hq = s.post(); for (const [dx, dz] of [[-1, 1], [3, 1], [1, -1], [1, 3]]) if (s.canPlace('turret', hq.x + dx, hq.z + dz, 0).ok) { s.place('turret', hq.x + dx, hq.z + dz, 0, true); return; } })()")
    pg.wait_for_function("document.querySelector('#fb-body .tb-next').textContent.includes('Lay a patch of dirt')", timeout=20000)
    assert pg.evaluate("document.getElementById('fr-sup').textContent.replace(',', '') === String(Math.round(gc.mode.sim.supplies))"), 'the supplies readout is wrong'
    assert pg.evaluate("document.querySelectorAll('#fb-groups .bg').length") == 5 and pg.evaluate("document.querySelectorAll('#fb-items .bi').length") >= 4, 'the build bar has no tabs or cards'
    pg.hover('.fbig.sup'); pg.wait_for_timeout(300)
    assert pg.evaluate("!document.getElementById('fb-tip').hidden && document.getElementById('fb-tip').textContent.includes('A WATCH')"), 'hovering SUPPLIES shows no breakdown'
    pg.mouse.move(700, 400); pg.screenshot(path=f'{out}/ui-1-board.png')

    # --- dragging: the ground under the pointer stays under the pointer
    box = pg.evaluate("(() => { const r = document.getElementById('v-base').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
    cx, cy = box[0] + box[2] / 2, box[1] + box[3] / 2
    pick = lambda x, y: pg.evaluate(f"(() => {{ const p = gc.mode.view.pick({x}, {y}); return [p.x, p.z]; }})()")
    for name, dx, dy in [('down', 0, 120), ('up', 0, -120), ('right', 150, 0), ('left', -150, 0)]:
        g0 = pick(cx, cy)
        pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + dx / 2, cy + dy / 2, steps=4); pg.mouse.move(cx + dx, cy + dy, steps=4); pg.mouse.up(); pg.wait_for_timeout(250)
        g1 = pick(cx + dx, cy + dy); err = ((g1[0] - g0[0]) ** 2 + (g1[1] - g0[1]) ** 2) ** 0.5
        print(f'drag {name}: the ground that was under the pointer is now {err:.2f} tiles from it')
        assert err < 1.5, f'dragging {name} does not carry the ground with the pointer ({err:.1f} tiles off)'
    pg.evaluate("(() => { const s = gc.mode.sim, v = gc.mode.view, hq = s.b.find(b => b.type === 'hq'); v.lookAt(hq.x + 1.5, hq.z + 1.5); v.zoom = v.zoomT = 14; })()"); pg.wait_for_timeout(500)

    # --- a wall with the mouse, drawn sloppily: it lands on the tiles
    scr = lambda x, z: pg.evaluate(f"gc.mode.view.toScreen({x}, {z})")
    def drag_line(a, b):
        p, q = scr(*a), scr(*b)
        pg.mouse.move(*p); pg.mouse.down(); pg.mouse.move((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, steps=5); pg.mouse.move(*q, steps=5); pg.mouse.up(); pg.wait_for_timeout(300)
    hq = pg.evaluate("(() => { const h = gc.mode.sim.post(); return [h.x, h.z]; })()"); dx, dz = hq[0] - 4, hq[1] - 6
    pg.evaluate("document.querySelector('#fb-groups [data-w=defend]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('#fb-items .bi-chips [data-g=walls]').click()"); pg.wait_for_timeout(300)
    pg.click('#fb-items [data-b=wall]'); pg.wait_for_timeout(200)
    assert pg.evaluate("document.querySelector('#fb-items .bi.on[data-b=wall]') && gc.mode.sim && true"), 'the tool in hand is not marked'
    drag_line((dx + 0.3, dz + 0.8), (dx + 11.7, dz + 0.4))
    net = pg.evaluate("(() => { const n = gc.mode.sim.net; return { segs: n.segs.map(q => q.k), nodes: n.nodes.map(o => [o.x, o.z]) }; })()")
    print('a wall drawn by hand:', net)
    assert net['segs'] == ['wall'] and len(net['nodes']) == 2, 'the wall was not drawn'
    assert all(x % 1 == 0.5 and z % 1 == 0.5 for x, z in net['nodes']) and net['nodes'][0][1] == net['nodes'][1][1], 'a wall end is not on a tile centre, or the wall is not straight along the tiles'
    pg.click('#fb-items [data-b=wall]'); pg.wait_for_timeout(600)
    pg.evaluate("(() => { const s = gc.mode.sim, h = s.post(); s.lay(h.x + 5, h.z - 9, h.x + 9, h.z - 6, 'dirt', true); })()"); pg.wait_for_timeout(1500)
    pg.screenshot(path=f'{out}/ui-2-wall.png')
    assert pg.evaluate("document.querySelector('#fb-body .tb-next').textContent.includes('Bunks and stores')"), 'the orders did not move on after the first foundation'

    # --- a building's card
    pg.evaluate("(() => { const s = gc.mode.sim, v = gc.mode.view, hq = s.b.find(b => b.type === 'hq'); v.lookAt(hq.x + 1.5, hq.z + 1.5); v.zoom = v.zoomT = 10; })()"); pg.wait_for_timeout(800)
    hqs = pg.evaluate("(() => { const s = gc.mode.sim, hq = s.b.find(b => b.type === 'hq'); return gc.mode.view.toScreen(hq.x + 1.5, hq.z + 1.5, 0.5); })()")
    pg.mouse.click(*hqs); pg.wait_for_timeout(500)
    card = pg.evaluate("document.getElementById('fb-selp').innerText"); print('HQ card:', card.replace('\n', ' | ')[:300])
    assert 'POWER' in card and 'DROPSHIP BUYS' in card and 'UPKEEP' in card, 'the command post\'s card is not right'
    jsclick = lambda sel: pg.evaluate(f"document.querySelector('{sel}').click()")     # the card's numbers move as the base runs: click it where it is
    jsclick('#fb-selp [data-so=stock]'); pg.wait_for_timeout(200)
    assert pg.evaluate("gc.mode.sim.supplyPlan.mode") == 'stock', 'the supply order cannot be set from the card'
    pg.screenshot(path=f'{out}/ui-3-status.png')
    jsclick('#fb-selp [data-fb=close]'); pg.wait_for_timeout(200)
    assert pg.evaluate("document.getElementById('fb-selp').hidden"), 'the card does not close'

    # --- (FOB piece 4) no desk: a request left in an old save is not put on the board; the clock
    pg.evaluate("(() => { const s = gc.mode.sim; s.desk.push({ id: s.nid++, k: 2, name: 'A. Test', due: s.t + 240 }); })()"); pg.wait_for_timeout(1500)
    assert not pg.query_selector('#fb-body [data-dec]'), 'a request is on the board'
    pg.screenshot(path=f'{out}/ui-4-board.png')
    pg.click('#fb-clock [data-fb=fast]'); pg.wait_for_timeout(200)
    assert pg.evaluate('gc.ui ? true : true') and pg.inner_text('#fb-speed') == '2×', 'the clock does not speed up'
    pg.click('#fb-clock [data-fb=pause]'); pg.wait_for_timeout(200); assert pg.inner_text('#fb-pause') == '▶', 'the clock does not pause'
    pg.click('#fb-clock [data-fb=pause]'); pg.click('#fb-clock [data-fb=slow]'); pg.wait_for_timeout(200)
    br.close()
print('ERRORS:' if errs else 'no page errors'); [print(' ', e[:300]) for e in errs[:20]]
sys.exit(1 if errs else 0)

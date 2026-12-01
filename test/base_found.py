# FOB Commander's foundations (js/base/slabs.js; docs/vision/fob-commander.md section 3a; feedback on 0.99.12: "let's make the
# foundations 4 types, dirt, gravel, concrete, and let's say reinforced concrete ... no need for the zone types"; "Let's remove
# the roads mechanic"; "the foundations transfer power to whatever is on them"): python3 test/base_found.py [out]
#   - GROUND on the build bar: a card for each of the four kinds; dirt and gravel open, concrete and reinforced concrete greyed
#     with what opens them; no heights, no kinds of use; nothing on the bar draws a road
#   - dragging on the ground shows the blueprint with its sizes along its edges and a label (kind, size, cost, CAN LAY HERE);
#     letting go lays it, anywhere, touching nothing; the engineers lay it
#   - a building goes where the pointer is, turned by hand (R, or the TURN button), on ground good enough for it: a tent on dirt, a prefab on
#     gravel; too heavy for its ground, or on bare ground, it is refused with the reason; no green cells are painted
#   - power needs no wiring: a Solar Array anywhere on a foundation powers what stands on any other
#   - a foundation's card: its kind, what it carries, what stands on it; RELAY makes it the next kind up where it lies, and a
#     tent on it can then be upgraded to a prefab
#   - a gate is put into a wall with a click; taken down again
#   - saved and loaded
# BASE: the served game (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(os.environ.get('BASE', 'http://localhost:8080').rstrip('/') + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pg.evaluate('gc.openGame("base")')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=120000)
    pg.evaluate('gc.mode.settle()'); pg.wait_for_timeout(800)
    S = lambda js: pg.evaluate('(() => { const s = gc.mode.sim, v = gc.mode.view; ' + js + ' })()')
    run = lambda n: S(f"for (let i = 0; i < {n}; i++) {{ s.step(0.1); }} s.drain(); return 1;")
    hq = S("v.setQuality('low'); s.supplies += 6000; s.foundedF = true; const h = s.post(); v.lookAt(h.x + 9, h.z + 7); v.zoomT = v.zoom = 9; return [h.x, h.z];"); pg.wait_for_timeout(1200)
    hx, hz = hq
    at = lambda x, z: pg.evaluate(f"(() => {{ const p = gc.mode.view.toScreen({x}, {z}, 0.05); return [p[0], p[1]]; }})()")
    word = lambda w, g=None: (pg.evaluate(f"document.querySelector('#fb-groups [data-w={w}]').click()"), pg.wait_for_timeout(200), g and pg.evaluate(f"document.querySelector('#fb-items [data-g={g}]') && document.querySelector('#fb-items [data-g={g}]').click()"), pg.wait_for_timeout(300))

    # --- the bar: four kinds, two of them open; nothing draws a road
    if not pg.query_selector('#fb-items [data-b="slab:dirt"]'): word('build')
    bar = pg.evaluate("""(() => { const it = document.getElementById('fb-items'), c = (k) => it.querySelector(`[data-b="slab:${k}"]`); return { kinds: [...it.querySelectorAll('[data-b^="slab:"]')].map((e) => e.dataset.b.slice(5)), locked: ['dirt', 'gravel', 'concrete', 'rcon'].filter((k) => c(k) && c(k).classList.contains('lock')), why: ['concrete', 'rcon'].map((k) => c(k) ? c(k).querySelector('.why').textContent : ''), heights: it.querySelectorAll('[data-slv]').length, sh: it.scrollHeight, ch: it.clientHeight }; })()""")
    print('bar', bar)
    assert bar['kinds'] == ['dirt', 'gravel', 'concrete', 'rcon'] and bar['heights'] == 0, 'GROUND does not have its four kinds and nothing else'
    assert bar['locked'] == ['concrete', 'rcon'] and 'Batch Plant' in bar['why'][0] and 'Fort' in bar['why'][1], 'concrete and reinforced concrete are not greyed with what opens them'
    assert bar['sh'] <= bar['ch'] + 1, 'the GROUND bar scrolls'
    n0 = S("return s.slabs().length;"); pg.click('#fb-items [data-b="slab:concrete"]'); pg.wait_for_timeout(300)
    assert not pg.query_selector('#fb-items [data-b="slab:concrete"].on') and S("return s.slabs().length;") == n0 and 'Batch Plant' in pg.inner_text('#fb-tip'), 'a locked kind can be picked, or does not say what opens it'
    roads = pg.evaluate("""(() => { const out = [], it = document.getElementById('fb-items'), take = () => out.push(...[...it.querySelectorAll('[data-b]')].map((e) => e.dataset.b));
      for (const w of [...document.querySelectorAll('#fb-groups [data-w]')].map((e) => e.dataset.w)) { const btn = () => document.querySelector(`#fb-groups [data-w=${w}]`); btn().click(); if (it.hidden) btn().click(); take();
        for (const g of [...it.querySelectorAll('.bi-chips [data-g]')].map((e) => e.dataset.g)) { it.querySelector(`.bi-chips [data-g=${g}]`).click(); take(); } }
      return [...new Set(out)]; })()""")
    print('every card:', len(roads))
    assert not [k for k in roads if k in ('road1', 'road2', 'path', 'substation', 'well', 'tower', 'rowpu', 'lagoon', 'treatment', 'fuelfarm')], 'a road, or a piece of the grid, is still on the bar'
    assert 'gate' in roads and 'wall' in roads, 'the walls or the gate are not on the bar'
    word('build')
    if not pg.query_selector('#fb-items [data-b="slab:dirt"]'): word('build')
    pg.mouse.move(700, 300); pg.wait_for_timeout(200); pg.screenshot(path=f'{out}/found-bar.png')

    # --- laid with the mouse: the blueprint, its label and sizes; anywhere, touching nothing
    pg.click('#fb-items [data-b="slab:dirt"]'); pg.wait_for_timeout(200)
    x0, z0, x1, z1 = hx + 12, hz - 3, hx + 18, hz + 2     # (clear of the post's own dirt and the pad's gravel)
    a, b = at(x0 + 0.5, z0 + 0.5), at(x1 + 0.5, z1 + 0.5)
    pg.mouse.move(a[0], a[1]); pg.mouse.down(); pg.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, steps=4); pg.mouse.move(b[0], b[1], steps=4); pg.wait_for_timeout(400)
    lab = pg.evaluate("({ tip: document.getElementById('fb-tip').innerText, dims: [...document.querySelectorAll('#fb-dims span')].filter((e) => !e.hidden).map((e) => e.textContent), ghost: !!(gc.mode.view.slabG && gc.mode.view.slabG.visible) })")
    print('laying', lab)
    assert lab['ghost'] and 'DIRT' in lab['tip'] and 'CAN LAY HERE' in lab['tip'] and '7 × 6' in lab['tip'] and lab['dims'] == ['56 m', '48 m'], 'no blueprint, label or sizes while a foundation is dragged out'
    pg.screenshot(path=f'{out}/found-laying.png'); pg.mouse.up(); pg.wait_for_timeout(400)
    sl = S(f"const q = s.slabs().find((x) => x.x === {x0} && x.z === {z0}); return q && {{ k: q.k, w: q.w, d: q.d, done: q.done, cost: q.cost, touches: s.slabs().some((o) => o !== q && o.x <= q.x + q.w && q.x <= o.x + o.w && o.z <= q.z + q.d && q.z <= o.z + o.d), roads: s.net.segs.length }};")
    print('laid', sl)
    assert sl and sl['k'] == 'dirt' and [sl['w'], sl['d']] == [7, 6] and not sl['done'] and sl['cost'] == 42 and not sl['touches'] and sl['roads'] == 0, 'the foundation was not laid where it was dragged, touching nothing, with no road to it'
    pg.keyboard.press('Escape'); run(2500)
    assert S(f"return s.slabAt({x0}, {z0}).done;"), 'the engineers did not lay the foundation'

    # --- a building where the pointer is, turned by hand, in the form its ground gives it
    word('live', 'living'); pg.click('#fb-items [data-b=barracks]'); pg.wait_for_timeout(200)
    p = at(x0 + 3, z0 + 3); pg.mouse.move(p[0] - 20, p[1]); pg.mouse.move(p[0], p[1]); pg.wait_for_timeout(300)
    # turned by hand: the key, and the TURN button on the bar ("We lost the manual ability to rotate buildings")
    assert pg.query_selector('#fb-items [data-fb=turn]'), 'no TURN button on the bar while a building is in hand'
    g0 = S("return v.ghostG.rotation.y;"); pg.keyboard.press('r'); pg.wait_for_timeout(200); g1 = S("return v.ghostG.rotation.y;")
    pg.evaluate("document.querySelector('#fb-items [data-fb=turn]').click()"); pg.wait_for_timeout(200); g2 = S("return v.ghostG.rotation.y;")
    assert abs(g1 - g0 - 1.5708) < 0.01 and abs(g2 - g1 - 1.5708) < 0.01, 'the blueprint does not turn where it is, by the key and by the button'
    for _ in range(3): pg.keyboard.press('r')     # (four more quarter turns in all: once round, and one)
    pg.mouse.move(p[0] + 1, p[1]); pg.wait_for_timeout(300); t1 = pg.inner_text('#fb-tip')
    print('in hand:', t1.replace('\n', ' | '))
    assert 'CAN BUILD HERE' in t1 and 'tent' in t1.lower(), 'the label does not say it can go here, as a tent'
    assert not S("return !!v.plotG;") and not S("return !!v.zoneM;"), 'green cells are still painted where things may go'
    pg.screenshot(path=f'{out}/found-placing.png'); pg.mouse.click(p[0] + 1, p[1]); pg.wait_for_timeout(400)
    bk = S("const b = s.b.find((x) => x.type === 'barracks'); return b && { x: b.x, z: b.z, rot: b.rot, std: b.std, w: b.w, d: b.d };")
    print('barracks', bk)
    assert bk and bk['rot'] == 1 and bk['std'] == 0 and [bk['w'], bk['d']] == [2, 3], 'the barracks did not go down turned once, as a tent'
    assert abs(bk['x'] + 1 - (x0 + 3)) <= 1 and abs(bk['z'] + 1.5 - (z0 + 3)) <= 1, 'the barracks is not where the pointer was'
    run(2500)
    why = S(f"return {{ bare: s.canPlace('depot', {hx} + 30, {hz} + 30, 0).why, heavy: s.canPlace('range', {x0}, {z0} + 4, 0).why, half: s.canPlace('depot', {x0} - 1, {z0}, 0).why }};")
    print('refused:', why)
    assert 'dirt' in why['bare'] and 'gravel' in why['heavy'] and 'Half on' in why['half'], 'a building on bare ground, or too heavy for its ground, is not refused with the reason'
    g = S(f"const g = s.lay({hx} - 12, {hz} + 8, {hx} - 5, {hz} + 12, 'gravel', true), r = s.place('range', g.x, g.z, 0), so = s.place('solar', {x0} + 5, {z0}, 0); return {{ range: r && r.std, solar: !!so }};")
    print('on gravel:', g); assert g['range'] == 1 and g['solar'], 'a Firing Range on gravel is not a prefab, or the Solar Array did not go on dirt'
    run(4000)
    pw_ = S("return { made: s.power.made, used: s.power.used, dark: s.b.filter((b) => b.done && b.dark).map((b) => b.type), segs: s.net.segs.length };")
    print('power, no wires:', pw_)
    assert pw_['made'] > 0 and not pw_['dark'] and pw_['segs'] == 0, 'what stands on a foundation is not on the power'

    # --- a foundation's card, and RELAY
    S(f"v.lookAt({x0} + 3, {z0} + 3); return 1;"); pg.wait_for_timeout(700)
    p = at(x0 + 0.5, z0 + 0.5); pg.mouse.click(p[0], p[1]); pg.wait_for_timeout(500)     # (an empty corner of the dirt, clear of the build drawer)
    card = pg.inner_text('#fb-selp').replace('\n', ' | '); print('card:', card[:230])
    assert 'DIRT' in card and 'Barracks' in card and 'RELAY AS GRAVEL' in card and 'HEIGHT' not in card and 'ROAD' not in card, 'the foundation\'s card does not say its kind, what stands on it and RELAY'
    pg.screenshot(path=f'{out}/found-card.png')
    assert 'gravel' in S("return s.upgradeInfo(s.b.find((x) => x.type === 'barracks')).why;"), 'a tent can be made a prefab on dirt'
    pg.click('#fb-selp [data-fb=relay]'); pg.wait_for_timeout(300); run(3000)
    rl = S(f"const q = s.slabAt({x0}, {z0}), b = s.b.find((x) => x.type === 'barracks'), u = s.upgradeInfo(b); if (u.ok) s.upgrade(b.id); return {{ k: q.k, up: u.ok }};"); run(3000)
    rl['std'] = S("return s.b.find((x) => x.type === 'barracks').std;"); print('relaid:', rl)
    assert rl['k'] == 'gravel' and rl['up'] and rl['std'] == 1, 'RELAY did not make the dirt gravel, or the tent on it did not become a prefab'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)

    # --- a gate: a click on a wall
    wz = hz + 16.5
    S(f"const a = s.snapLine({{ x: {hx} - 6.5, z: {wz} }}, 'grid', 'wall'), b = s.snapLine({{ x: {hx} + 12.5, z: {wz} }}, 'grid', 'wall', a); s.drawLine(a, b, 'wall'); v.lookAt({hx} + 3, {wz} + 6); return 1;"); pg.wait_for_timeout(900)
    word('defend', 'walls'); pg.click('#fb-items [data-b=gate]'); pg.wait_for_timeout(200)
    p = at(hx + 3.5, wz); pg.mouse.move(p[0] - 30, p[1] - 110); pg.wait_for_timeout(200); off = pg.inner_text('#fb-tip')     # (the wall is drawn above the build drawer)
    pg.mouse.move(p[0], p[1]); pg.wait_for_timeout(300); on = pg.inner_text('#fb-tip'); pg.mouse.click(p[0], p[1]); pg.wait_for_timeout(500)
    gt = S("return { gates: s.gates.length, tiles: s.gates.map((g) => g.tiles.length), segs: s.net.segs.map((q) => q.k) };")
    print('gate:', off.replace('\n', ' '), '|', on.replace('\n', ' '), '|', gt)
    assert 'wall' in off.lower() and 'gate here' in on.lower() and gt['gates'] == 1 and 2 <= gt['tiles'][0] <= 3, 'a click on a wall did not open a gate in it'
    pg.wait_for_timeout(700); pg.screenshot(path=f'{out}/found-gate.png')
    pg.click('#fb-items [data-b=unroad]'); pg.mouse.click(p[0], p[1]); pg.wait_for_timeout(400)
    assert S("return s.gates.length === 0 && s.net.segs.some((q) => q.k === 'wall');"), 'taking the gate down took the wall, or left the gate'
    pg.keyboard.press('Escape')

    # --- saved and loaded
    sv = S("const d = JSON.parse(JSON.stringify(s.save())), t = new s.constructor({ state: d }); return { v: d.v, same: t.slabs().map((x) => x.k).join() === s.slabs().map((x) => x.k).join(), b: t.b.length === s.b.length, power: t.power.made === s.power.made, zone: 'zoneS' in d };")
    print('saved:', sv); assert sv['v'] == 14 and sv['same'] and sv['b'] and sv['power'] and not sv['zone'], 'a base with foundations does not save and load the same'
    S(f"v.lookAt({hx} + 4, {hz} + 4); v.zoomT = v.zoom = 11; return 1;"); pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/found-base.png')
    br.close()
print('foundations OK' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

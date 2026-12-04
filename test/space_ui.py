# (GC 0.99) The fleet battle from the menu: python3 test/space_ui.py [out]   (needs the server on 8080, or BASE=http://localhost:port)
#   - PLAY has its card; the setup builds a fleet within the budget; FIGHT opens the battle
#   - the battle runs: ships drawn, shots flying, the HUD's fleet list and orders
#   - orders by the HUD and by the mouse: select, move (with the disc), attack, a part aimed at, a stance, the ability
#   - the sound runs (the hull's hum, the score) on the game's buses
#   - played out at speed it ends: a hold on the field, then the debrief, and MAIN MENU goes back to the menu
#   - (GC 0.99.12) GRAPHICS LOW: the next battle drawn with its edges unsmoothed, the hulls lit plainly, the mouse still working
#   - (GC 0.99.13) attack-move: ATTACK then a place, or a right click while it is armed; the order lines; the crosshair
#   - (GC 0.99.13) every hull in the battle is its model, not a stand-in, and a stand-in gets its model within the battle
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=' + os.environ.get('ANGLE', 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and '404' not in m.text else None)
    pg.goto(os.environ.get('BASE', 'http://localhost:8080') + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate("localStorage.clear(); localStorage.setItem('ofgc.space.first', '1')"); pg.reload(); pg.wait_for_timeout(500)     # (the first fight seen: test/space_first.py has it)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250)
    assert pg.locator('#t-page .gcard[data-g=space]').count() == 1, 'PLAY has no fleet battle'
    pg.click('#t-page .gcard[data-g=space]'); pg.wait_for_selector('.sp-setup', timeout=10000)
    # (GC 0.99.9) a newcomer sees the set battles first: four steps, only the first open, its lesson said plainly
    r = pg.evaluate("(() => { const m = document.querySelector('.sp-setup'), st = [...m.querySelectorAll('[data-g=step]')]; return { kind: (m.querySelector('[data-g=kind].on') || {}).dataset?.k, steps: st.length, open: st.filter((x) => !x.disabled).length, on: (m.querySelector('[data-g=step].on') || {}).dataset?.k, lesson: (m.querySelector('.sp-lesson') || {}).innerText || '', go: !m.querySelector('[data-g=go]').disabled }; })()")
    print('set battles:', r)
    assert r['kind'] == 'ladder' and r['steps'] == 4 and r['open'] == 1 and r['on'] == '0' and 'Foundry' in r['lesson'] and r['go'], f'the set battles are wrong: {r}'
    # (GC 0.99.8) a raid on your station: no fleet to build, the station's guard and the raid sized to it; then back to a fleet
    pg.click('.sp-setup [data-g=kind][data-k=raid]'); pg.wait_for_timeout(150)
    r = pg.evaluate("(() => { const m = document.querySelector('.sp-setup'); return { build: m.querySelectorAll('.sp-build').length, stations: m.querySelectorAll('[data-g=rstation]').length, go: !m.querySelector('[data-g=go]').disabled, text: m.innerText }; })()")
    print('raid setup:', {k: v for k, v in r.items() if k != 'text'})
    assert r['build'] == 0 and r['stations'] == 3 and r['go'] and 'its guard of' in r['text'] and 'Their raid' in r['text'], f'the raid setup is wrong: {r}'
    pg.click('.sp-setup [data-g=kind][data-k=fleet]'); pg.wait_for_timeout(150)
    assert pg.locator('.sp-setup .sp-build').count() == 1, 'back to a fleet: no fleet to build'
    pg.click('.sp-setup [data-g=size][data-k=small]'); pg.click('.sp-setup [data-g=mix][data-k=balanced]')
    spent = pg.evaluate("document.querySelector('.sp-setup p.dim, .sp-setup p.warn').innerText")
    print('setup:', spent)
    pg.click('.sp-setup [data-g=go]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle", timeout=90000); pg.wait_for_timeout(1500)
    B = lambda js: pg.evaluate('(() => { const b = gc.mode.battle, v = gc.mode.view; ' + js + ' })()')
    s0 = B("return { a: b.ships.filter(s => s.side === 'a').length, b: b.ships.filter(s => s.side === 'b').length, drawn: v.ships.size, fleet: document.querySelectorAll('#sp-fleet .sp-row').length, orders: document.querySelectorAll('#sp-orders button').length };")
    print('start:', s0)
    assert s0['a'] > 0 and s0['b'] > 0 and s0['drawn'] == s0['a'] + s0['b'], 'the fleets are not drawn'
    assert s0['fleet'] >= s0['a'] and s0['orders'] > 4, 'the HUD has no fleet list or orders'
    # (GC 0.99.13, Ramzies: "Models don't load") every hull in the battle is its model, not a stand-in wedge; and a hull made a
    # stand-in on purpose (its model gone from the view) gets its model again within the same battle
    st = B("return { stand: [...v.ships.values()].filter((x) => x.standin).map((x) => x.key), n: v.ships.size, missing: [...v.missing] };")
    print('models:', st)
    assert not st['stand'] and not st['missing'], f'ships drawn as stand-ins, not their models: {st}'
    B("const s = b.ships.find((x) => x.side === 'a' && !x.dead && x.cls !== 'station'); const o = v.ships.get(s.id); v.geos.delete(s.key); v.world.remove(o.g); v.ships.delete(s.id); window.__sw = { id: s.id, old: v._shipObj(s) }; v._retryAt = 0; return 1;")
    pg.wait_for_timeout(3000)
    sw = B("const n = v.ships.get(__sw.id); return { was: __sw.old.standin === true, now: !!n && !n.standin && n !== __sw.old && n.hull.geometry === v.geos.get(n.key) };")
    print('stand-in swapped:', sw)
    assert sw['was'] and sw['now'], f'a hull drawn as a stand-in did not get its model in the battle: {sw}'
    # orders by the HUD: a stance, then hold
    pg.click('#sp-orders [data-st=close]'); pg.wait_for_timeout(200)
    st = B("return b.ships.filter(s => s.side === 'a').map(s => s.stance);")
    assert all(x == 'close' for x in st), f'the stance did not reach the ships: {st}'
    # by the mouse: a right click on empty space moves at the same height
    box = pg.locator('#v-space').bounding_box(); cx, cy = box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.62
    pg.mouse.click(cx, cy, button='right'); pg.wait_for_timeout(200)
    o = B("return b.ships.filter(s => s.side === 'a' && !s.dead).map(s => s.order && s.order.k);")
    assert 'move' in o, f'a right click on space gave no move: {o}'
    # the move disc: M, a point, shift for height, a click
    pg.keyboard.press('m'); pg.wait_for_timeout(150); pg.mouse.move(cx + 120, cy - 40); pg.wait_for_timeout(100)
    disc = B("return v.disc.visible;"); pg.mouse.click(cx + 120, cy - 40); pg.wait_for_timeout(200)
    assert disc, 'the move disc did not show'
    # attack an enemy, aimed at a part: through the target panel
    tid = B("const t = b.ships.find(s => s.side === 'b' && !s.dead && s.parts && s.parts.length > 2); return t ? t.id : null;")
    if tid:
        B(f"gc.mode.view.sel = new Set(b.ships.filter(s => s.side === 'a' && !s.dead).map(s => s.id)); return 1;")
        pg.evaluate(f"(() => {{ const b = gc.mode.battle; b.order(b.ships.filter(s => s.side === 'a' && !s.dead).map(s => s.id), {{ k: 'attack', target: {tid}, part: 0 }}); }})()")
        o2 = B(f"return b.ships.filter(s => s.side === 'a' && !s.dead).map(s => s.order && s.order.k + ':' + s.order.target + ':' + s.order.part);")
        assert any(x and x.startswith(f'attack:{tid}:0') for x in o2), f'the part attack did not reach the ships: {o2}'
    # (GC 0.99.13, feedback: "Can't seem to send ships to attack a place") ATTACK, then a place: they go and fight what is there
    # (attack-move), drawn as lines from them; a right click while ATTACK is armed does the same; over an enemy the cursor is a crosshair
    B("gc.mode.view.sel.clear(); return 1;"); pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    B("const ids = b.ships.filter((s) => s.side === 'a' && !s.dead && s.cls !== 'station').map((s) => s.id); document.querySelector(`#sp-fleet [data-ship='${ids[0]}']`).click(); return ids.length;"); pg.wait_for_timeout(150)
    pg.click('#sp-orders [data-sp=attack]'); pg.wait_for_timeout(150)
    spot = B("const s = b.ships.find((x) => x.side === 'a' && !x.dead && v.sel.has(x.id)); const p = v.project([s.pos[0] + 600, s.pos[1], s.pos[2] + 600]); return [p.x, p.y, p.in];")
    box = pg.locator('#v-space').bounding_box()
    pg.mouse.click(box['x'] + spot[0], box['y'] + spot[1]); pg.wait_for_timeout(250)
    am = B("return { k: b.ships.filter((s) => v.sel.has(s.id)).map((s) => s.order && s.order.k), lines: v.ordGeo.drawRange.count };")
    print('attack-move:', am)
    assert am['k'] and all(k == 'amove' for k in am['k']) and am['lines'] >= 2, f'ATTACK then a place did not attack-move (or no order line): {am}'
    pg.click('#sp-orders [data-sp=attack]'); pg.wait_for_timeout(100); pg.mouse.click(box['x'] + spot[0] + 30, box['y'] + spot[1] + 20, button='right'); pg.wait_for_timeout(250)
    am2 = B("return b.ships.filter((s) => v.sel.has(s.id)).map((s) => s.order && s.order.k);")
    assert am2 and all(k == 'amove' for k in am2), f'a right click with ATTACK armed did not attack-move: {am2}'
    foe = B("const t = b.ships.find((x) => x.side === 'b' && !x.dead); const p = v.project(t.pos); return [p.x, p.y, p.in];")
    if foe[2]:
        pg.mouse.move(box['x'] + foe[0], box['y'] + foe[1]); pg.wait_for_timeout(150)
        cur = pg.evaluate("document.getElementById('v-space').style.cursor"); print('cursor over an enemy:', cur)
        assert cur == 'crosshair', f'the cursor over an enemy with ships picked is not a crosshair: {cur!r}'
    pg.wait_for_timeout(6000)
    mid = B("return { t: Math.round(b.t), shots: b.shots.filter(s => !s.dead).length, drawnShells: v.shellMesh.count, missiles: v.missMesh.count, craft: b.craft.filter(c => !c.dead && c.state !== 'docked').length };")
    print('fighting:', mid)
    # (GC 0.99.2) the sound: the hull's hum and the score running, through the game's own buses
    snd = B("return gc.mode.sound.info();")
    print('sound:', snd)
    assert snd['built'] and snd['loops'] and snd['music']['on'], f'the fleet battle has no sound: {snd}'
    pg.screenshot(path=f'{out}/space-battle.png')
    # played out at speed: it ends with a result
    pg.evaluate("(() => { const b = gc.mode.battle; for (const s of b.ships.filter(s => s.side === 'a')) s.order = null; for (let i = 0; i < 30 * 60 * 25 && !b.over; i++) b.step(1 / 30); })()")
    pg.wait_for_function("!document.getElementById('modal').hidden", timeout=15000)     # (GC 0.99.4: the camera holds on the field a few seconds, then the debrief)
    end = B("return { over: b.over, modal: !document.getElementById('modal').hidden && document.getElementById('modal').innerText.slice(0, 60) };")
    print('end:', end)
    assert end['over'] and end['modal'], 'the battle did not end with a result'
    pg.screenshot(path=f'{out}/space-end.png')
    pg.click('#modal [data-x=menu]'); pg.wait_for_function("gc.state === 'title'", timeout=20000)
    # (GC 0.99.12) GRAPHICS LOW: the next battle's view is made anew, its edges unsmoothed (a weak machine's biggest cost), at the
    # lowest level, on one canvas that still takes the mouse
    pg.evaluate("gc.app.settings.quality = 'low'")
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=space]'); pg.wait_for_selector('.sp-setup', timeout=10000)
    pg.click('.sp-setup [data-g=kind][data-k=fleet]'); pg.wait_for_timeout(150); pg.click('.sp-setup [data-g=size][data-k=small]'); pg.click('.sp-setup [data-g=go]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle", timeout=90000); pg.wait_for_timeout(1500)
    low = B("return { aa: v.aa, ctxAA: v.renderer.getContext().getContextAttributes().antialias, q: v.q, canvases: document.querySelectorAll('#v-space').length, same: v.renderer.domElement === document.getElementById('v-space'), shown: v.renderer.domElement.classList.contains('on'), plain: (() => { let n = 0, bad = 0; v.world.traverse((o) => { const m = o.material; if (o.isMesh && m && m.userData && m.userData.holes) { n++; if (!m.isMeshLambertMaterial) bad++; } }); return n > 0 && bad === 0; })() };")
    print('low:', low)
    assert low == {'aa': False, 'ctxAA': False, 'q': 3, 'canvases': 1, 'same': True, 'shown': True, 'plain': True}, f'GRAPHICS LOW is wrong: {low}'
    box = pg.locator('#v-space').bounding_box(); pg.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.62, button='right'); pg.wait_for_timeout(200)
    o = B("return b.ships.filter(s => s.side === 'a' && !s.dead).map(s => s.order && s.order.k);")
    assert 'move' in o, f'GRAPHICS LOW: a right click on space gave no move (the new canvas takes no mouse): {o}'
    pg.screenshot(path=f'{out}/space-low.png')
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('space ui OK')

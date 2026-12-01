# FOB Commander's start, the landing (docs/vision/fob-commander.md section 3a; feedback on 0.99.12: "We still start with
# everything including the flag"): python3 test/base_landing.py [out]
#   - a new base has nothing placed: no Command Post, no flag, no pad, no roads; the landing party and its crates are set
#     down by a dropship; the clock waits
#   - nothing else can be built yet, and the bar offers only the Command Post, which is already in hand
#   - a base left during the landing opens again in the landing
#   - R turns it; a click sets it down where the pointer is, turned that way, on a patch of dirt it brings; the clock starts
#   - it is never fixed: MOVE on its card takes it somewhere else, turned again
# BASE: the served game (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768}); pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    opened = "gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim"
    pg.evaluate('gc.openGame("base")'); pg.wait_for_function(opened, timeout=120000); pg.wait_for_timeout(800)
    S = lambda js: pg.evaluate('(() => { const s = gc.mode.sim, v = gc.mode.view, L = v.life; ' + js + ' })()')
    S("v.setQuality('low');")

    # --- nothing placed
    a = S("return { callIn: s.callIn, b: s.b.map((b) => b.type), roads: s.net.segs.length, people: s.heads(), sup: s.supplies, lz: s.lzAt, t: s.t };")
    print('landing', a)
    assert a['callIn'] == 'post' and a['b'] == [] and a['roads'] == 0, 'a new base does not start as a bare landing'
    assert a['people'] >= 6 and a['sup'] > 0, 'no landing party or no stock'
    pg.wait_for_function("gc.mode.view.life.lzCrates && gc.mode.view.life.lzCrates.length > 0", timeout=90000)
    b = S("return { crates: L.lzCrates.length, bodies: [...L.actors.values()].filter((p) => !p.hidden).length, t: s.t, tool: document.querySelector('#fb-items [data-b=hq]') ? document.querySelector('#fb-items [data-b=hq]').className : null, cards: document.querySelectorAll('#fb-items [data-b]').length };")
    print('down', b)
    assert b['crates'] >= 8 and b['bodies'] >= 6, 'the party and its crates are not on the ground'
    assert b['t'] == 0, 'the clock ran before the Command Post was down'
    assert b['cards'] == 1 and ' on' in (b['tool'] or ''), 'the bar does not offer the Command Post alone, in hand'
    assert not S("return s.canPlace('depot', s.lzAt[0] + 8, s.lzAt[1] + 8, 0).ok;"), 'something else can be built before the Command Post'
    assert 'Command Post' in pg.inner_text('#fb-body'), 'the board does not say what to do first'
    pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/landing-1-down.png')

    # --- left during the landing and opened again: still the landing, the party and its crates on the ground, no second dropship,
    # the Command Post in hand again (Esc puts down what is in hand first, then opens the menu)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); assert pg.evaluate("document.getElementById('menu').hidden"), 'Esc opened the menu with the Command Post still in hand'
    pg.keyboard.press('Escape'); pg.wait_for_selector('#m-title', timeout=20000); pg.click('#m-title'); pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(400)
    pg.evaluate('gc.openGame("base")'); pg.wait_for_function(opened, timeout=120000); pg.wait_for_timeout(1500)
    e = S("return { callIn: s.callIn, b: s.b.length, crates: (L.lzCrates || []).length, bodies: [...L.actors.values()].filter((p) => !p.hidden).length, flights: L.flights.length + L.queue.length, hand: !!document.querySelector('#fb-items [data-b=hq].on'), t: s.t };")
    print('again', e)
    assert e['callIn'] == 'post' and e['b'] == 0 and e['crates'] >= 8 and e['bodies'] >= 6 and e['t'] == 0, 'a base left in the landing did not come back in the landing'
    assert e['flights'] == 0, 'the dropship lands a second time'
    assert e['hand'], 'the Command Post is not in hand again'
    S("v.setQuality('low');")

    # --- the post in hand: the ghost at the pointer, R turns it, a click sets it down there
    lx, lz = a['lz']
    at = S(f"v.lookAt({lx} + 6, {lz} + 2); v.zoomT = v.zoom = 9; return 1;"); pg.wait_for_timeout(900)
    box = pg.evaluate("(() => { const r = document.getElementById('v-base').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
    px, py = box[0] + box[2] * 0.62, box[1] + box[3] * 0.42
    pg.mouse.move(px - 30, py - 10); pg.mouse.move(px, py); pg.wait_for_timeout(500)
    g0 = S("return { ghost: !!(v.ghostG && v.ghostG.visible), tip: document.getElementById('fb-tip').innerText };")
    print('in hand', g0)
    assert g0['ghost'] and 'COMMAND POST' in g0['tip'].upper() and 'BEGINS HERE' in g0['tip'].upper(), 'no blueprint of the Command Post at the pointer'
    pg.keyboard.press('r'); pg.mouse.move(px + 2, py + 1); pg.wait_for_timeout(400); pg.screenshot(path=f'{out}/landing-2-in-hand.png')
    want = pg.evaluate(f"(() => {{ const p = gc.mode.view.pick({px + 2}, {py + 1}); return [Math.round(p.x - 1.5), Math.round(p.z - 1.5)]; }})()")
    pg.mouse.click(px + 2, py + 1); pg.wait_for_timeout(600)
    c = S("const hq = s.post(); return { callIn: s.callIn, hq: hq && [hq.x, hq.z, hq.rot, hq.done], b: s.b.map((b) => b.type === 'slab' ? 'slab:' + b.k + (b.done ? '' : '?') : b.type), flag: s.b.some((b) => b.type === 'seflag'), dark: !!(hq && hq.dark), cards: document.querySelectorAll('#fb-items [data-b]').length };")
    print('set down', c, 'wanted', want)
    assert c['callIn'] is False and c['hq'] and c['hq'][3], 'the click did not set the Command Post down'
    assert c['hq'][:2] == want and c['hq'][2] == 1, 'the Command Post is not where the pointer was, turned once'
    assert c['b'] == ['slab:dirt', 'hq'] and not c['flag'] and not c['dark'], 'something was placed with the Command Post (beyond the patch of dirt it brings), or it has no power'
    pg.wait_for_function("gc.mode.sim.t > 0.5", timeout=60000); print('the clock runs:', S("return +s.t.toFixed(1);"))
    pg.wait_for_timeout(800); pg.screenshot(path=f'{out}/landing-3-post.png')

    # --- never fixed: MOVE on its card
    S("const hq = s.post(); gc.mode.view.select(hq); return 1;")
    pg.mouse.click(px + 2, py + 1); pg.wait_for_timeout(500)     # its card
    assert pg.query_selector('#fb-selp [data-b=hq]'), 'the Command Post has no MOVE on its card'
    assert not pg.query_selector('#fb-selp [data-fb=del]'), 'the Command Post can be demolished'
    pg.click('#fb-selp [data-b=hq]'); pg.wait_for_timeout(300)
    qx, qy = box[0] + box[2] * 0.4, box[1] + box[3] * 0.3     # (clear of the build drawer and the board)
    pg.mouse.move(qx - 20, qy); pg.mouse.move(qx, qy); pg.keyboard.press('r'); pg.mouse.move(qx + 1, qy); pg.wait_for_timeout(400)
    want2 = pg.evaluate(f"(() => {{ const p = gc.mode.view.pick({qx + 1}, {qy}); return [Math.round(p.x - 1.5), Math.round(p.z - 1.5)]; }})()")
    pg.screenshot(path=f'{out}/landing-4-moving.png'); pg.mouse.click(qx + 1, qy); pg.wait_for_timeout(600)
    d = S("const hq = s.post(); return { hq: [hq.x, hq.z, hq.rot], n: s.b.filter((b) => b.type === 'hq').length };")
    print('moved', d, 'wanted', want2)
    assert d['n'] == 1 and d['hq'][:2] == want2 and d['hq'][2] == 2, 'MOVE did not take the Command Post to the new spot, turned again'
    assert S("const h = s.post(); return s.groundGrade(h.x, h.z, h.w, h.d) >= 0 && !h.dark;"), 'the moved Command Post has no ground under it'

    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

# (the ground fight's guide, piece 3) Browser check of the six world types on the ground: the city outskirts and the red
# desert (the Mars look), which used to be fought for one objective only, now come up in any operation, so each objective
# is fought on them for a while with no page errors. python3 test/worlds.py [out]  (BASE: the server, :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
RUNS = [('city', 'nuke', 'bugs'), ('city', 'vip', 'bots'), ('city', 'fortress', 'lizards'), ('city', 'evac', 'bugs'), ('city', 'heart', 'bugs'),
        ('mars', 'nuke', 'bots'), ('mars', 'vip', 'lizards'), ('mars', 'fortress', 'bugs'), ('mars', 'evac', 'bots'), ('mars', 'dome', 'lizards')]
if len(sys.argv) > 2: RUNS = RUNS[:int(sys.argv[2])]
bad = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    for bio, obj, foe in RUNS:
        errs = []
        pg = br.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
        # the page's own test mission (js/ground/selftest.js), on this ground, against this enemy, for this objective
        pg.add_init_script("(() => { let v = null; Object.defineProperty(window, 'gcGroundSelf', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = '%s'; x.obj = '%s'; x.faction = '%s'; x.onResult = x.onAbort = () => {}; } v = x; } }); })()" % (bio, obj, foe))
        pg.goto(BASE + '/ground.html#scale-fortress'); pg.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
        if pg.evaluate("__game.state") == 'shop': pg.click('#shop-go')
        pg.wait_for_function("__game.state === 'brief'", timeout=30000)
        go = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
        for i in range(80):
            pg.evaluate(go)
            if pg.evaluate("__game.state") == 'play': break
            pg.wait_for_timeout(500)
        pg.keyboard.press('Enter'); pg.wait_for_timeout(14000)
        st = pg.evaluate("(() => { const m = __game.mission; return { state: __game.state, biome: m.biome.id, type: m.biome.type, name: m.biome.name, obj: m.objectives.map(o => o.type), foe: m.faction.id, alive: m.alive.length, t: Math.round(m.t) }; })()")
        ok = st['state'] == 'play' and st['biome'] == bio and obj in st['obj'] and not errs
        print('PASS' if ok else 'FAIL', bio, obj, foe, st, '; '.join(errs[:2]))
        if not ok: bad.append((bio, obj, foe))
        pg.screenshot(path=f'{out}/worlds-{bio}-{obj}.png'); pg.close()
    br.close()
assert not bad, f'failed on: {bad}'
print('no page errors')

# (GC 0.99) The fleet in orbit behind the main menu (js/core/fleetbg.js; it replaces the war room of 0.72).
#   python3 test/fleetbg.py            checks it draws its eight ships and the wing of fighters, that a new livery repaints our
#                                      hulls, that it stops while a game is open and starts again at the menu, and how many
#                                      frames it draws in ten seconds
#   python3 test/fleetbg.py stills     takes the still shown until it draws, or if it cannot: assets/menu/fleet.jpg
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser. GL=d3d11 (or another
# ANGLE back end) draws with the graphics card, as the still wants; software otherwise.
import sys, io, os, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
GL = os.environ.get('GL')
ARGS = ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist'] + (['--use-gl=angle', f'--use-angle={GL}'] if GL else ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
MOD = "import('/js/core/fleetbg.js')"
STILL = {'sway': 0, 'world': 'ice'}     # the still: the camera at rest over an ice world

def bare(pg):
    pg.evaluate("for (const s of ['#s-title .tmain', '#tscrim']) document.querySelector(s).style.visibility = 'hidden'")

def drawn(pg, timeout=60000):     # the world painted, the fleet read, a frame drawn (the module held on the page: a wait polls in step)
    pg.evaluate(MOD + ".then(m => { window.__fb = m; })")
    pg.wait_for_function("(() => { const m = window.__fb, d = m && m._debug(); return !!d && m.running() && d.ships.length === 8 && !!d.planet; })()", timeout=timeout)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=ARGS)
    errs = []
    if len(sys.argv) > 1 and sys.argv[1] == 'stills':
        from PIL import Image
        pg = br.new_page(viewport={'width': 1600, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script('window.__fleetShot = ' + json.dumps(STILL))
        pg.goto(BASE + '/'); pg.evaluate("localStorage.clear()"); pg.reload(); drawn(pg); bare(pg); pg.wait_for_timeout(2500)     # (before the wing's first pass)
        im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
        im.save('assets/menu/fleet.jpg', quality=84, optimize=True, progressive=True); print('fleet', im.size)
    else:
        pg = br.new_page(viewport={'width': 1600, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + '/'); pg.evaluate("localStorage.clear()"); pg.reload(); drawn(pg, 120000)
        st = pg.evaluate(MOD + ".then(m => { const d = m._debug(); return { running: m.running(), ships: d.ships.map((s) => s.userData.key), wing: d.wing.length, world: d.world }; })")
        print('menu:', st)
        assert st['running'] and len(st['ships']) == 8 and st['ships'][0] == 'fed_carrier' and st['wing'] == 3, 'the fleet did not draw'
        f0 = pg.evaluate("new Promise((r) => { let n = 0; const t = performance.now(); (function f() { n++; if (performance.now() - t < 10000) requestAnimationFrame(f); else r(n); })(); })")
        print('page frames in 10 s:', f0)
        # a new livery: our hulls take its trim colour (the carrier's geometry is made again, with the new colour on its bands)
        pg.evaluate("""Promise.all([import('/js/core/livery.js'), """ + MOD + """]).then(([L, m]) => { const l = L.livery(); window.__g0 = m._debug().ships[0].children[0].geometry;
          l.colours.secondary = '#ff00ff'; L.setLivery(l); m.restyle(); })""")
        pg.wait_for_function("(() => { const d = window.__fb._debug(); return d.ships.length === 8 && d.ships[0].children[0].geometry !== window.__g0; })()", timeout=60000)
        magenta = pg.evaluate(MOD + ".then(m => { const c = m._debug().ships[0].children[0].geometry.attributes.color.array; for (let i = 0; i < c.length; i += 3) if (c[i] > 0.99 && c[i + 1] < 0.01 && c[i + 2] > 0.99) return true; return false; })")
        print('a new livery on the hulls:', magenta)
        assert magenta, 'the livery did not reach the hulls'
        # a game opened: the backdrop stops; back at the menu it draws again
        pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(300); pg.click('#t-page .gcard[data-g=base]'); pg.wait_for_timeout(800)
        for sel in ['#f-go', '.fob-setup [data-g=go]', '#modal [data-x=close]']:
            if pg.evaluate(f"!!document.querySelector('{sel}') && document.querySelector('{sel}').offsetParent !== null"): pg.click(sel); pg.wait_for_timeout(500)
        pg.wait_for_function("gc.state === 'base'", timeout=120000); pg.wait_for_timeout(1000)
        away = pg.evaluate(MOD + ".then(m => m.running())"); print('in the base, still drawing:', away)
        assert not away, 'the backdrop kept drawing behind a game'
        pg.click('#th-leave'); pg.wait_for_timeout(2000)
        back = pg.evaluate(MOD + ".then(m => m.running())"); print('back at the menu, drawing:', back)
        assert back, 'the backdrop did not start again at the menu'
        # the ground game opens in a frame over the menu: the backdrop rests under it, and wakes when it closes
        pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(300); pg.click('#t-page .gcard[data-g=fury]'); pg.wait_for_timeout(800)
        for sel in ['#t-page .pfoot .btn.go', '#t-page [data-act=new]', '#modal [data-x=close]']:
            if not pg.evaluate("!!document.getElementById('g-frame')") and pg.evaluate(f"!!document.querySelector('{sel}') && document.querySelector('{sel}').offsetParent !== null"): pg.click(sel); pg.wait_for_timeout(800)
        pg.wait_for_function("!!document.getElementById('g-frame')", timeout=30000); pg.wait_for_timeout(1500)
        under = pg.evaluate(MOD + ".then(m => m.running())"); print('under Orbital Fury, drawing:', under)
        assert not under, 'the backdrop kept drawing under the ground game'
        pg.evaluate("window.gcFury.onExit()"); pg.wait_for_timeout(1500)
        woke = pg.evaluate(MOD + ".then(m => m.running())"); print('Orbital Fury closed, drawing:', woke)
        assert woke, 'the backdrop did not wake when the ground game closed'
    print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
    sys.exit(1 if errs else 0)

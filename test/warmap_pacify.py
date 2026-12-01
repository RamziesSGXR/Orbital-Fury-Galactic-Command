# The world's situation, both ways (js/warmap/sim.js PACIFY, panels.js; js/modes/base.js HOLD; FOB Commander's guide):
#   python3 test/warmap_pacify.py [out]   a world taken from the Foundry in a landing is not pacified: part of its sites held by
#                                          the Foundry's remnants (the world panel says so, its held slots take nothing, its
#                                          label shows ⚑); FOUND A BASE there: the same sites held on the base's land, marked;
#                                          a Lookout Tower in reach of one takes it in half a day; back on the map, one held
#                                          site fewer, and the log says the base cleared it
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate("localStorage.clear(); localStorage.setItem('ofgc.warmap.guide', 'off')"); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    pg.click('.wm-setup [data-g=size][data-k=small]'); pg.click('.wm-setup [data-g=new]')
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.wait_for_timeout(1000)
    pg.click('#th-pause'); pg.wait_for_timeout(200)
    # a Foundry colony taken in a landing (its size made 4, so it has room for a held site and a free one)
    W = pg.evaluate("""(() => { const g = gc.mode.war; g.ai.foundry.t = 1e9; for (const f of g.fleets.filter((x) => x.side === 'foundry')) g.drop(f);
      const w = g.worlds.find((x) => x.owner === 'foundry' && !x.capital); w.size = 4; w.slots = [null, null, null, null]; g.take(w, 'fed', 'landing'); g.see();
      return { id: w.id, name: w.name, held: w.held, heldBy: w.heldBy, free: g.freeSlots(w), can: g.canBuild(w.id, 3, 'mine').why || 'ok' }; })()""")
    print('taken:', W)
    assert W['held'] == 2 and W['heldBy'] == 'foundry' and W['free'] == 2 and 'Held by' in W['can'], 'a world taken in a landing is not left with sites held'
    pg.evaluate(f"document.querySelector('#wm-marks [data-world=\"{W['id']}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}))"); pg.wait_for_timeout(600)
    wp = pg.inner_text('#wm-world'); print('panel:', wp.replace('\n', ' ')[:220])
    assert 'Not pacified: 2 of its 4 sites held by the Foundry' in wp and pg.evaluate("document.querySelectorAll('#wm-world .wm-slot.held').length") == 2, 'the world panel does not show it not pacified'
    assert '⚑2' in pg.inner_text(f"#wm-marks .wm-wl[data-world=\"{W['id']}\"]"), 'no ⚑ on the label'
    pg.screenshot(path=f'{out}/pacify-map.png')
    # the base there: the same two sites held, marked; a Lookout Tower in reach of one takes it in half a day
    pg.click('#wm-world [data-act=post][data-kind=base]')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=120000); pg.wait_for_timeout(2500)
    b = pg.evaluate("(() => { const s = gc.mode.sim; return { sites: s.sites.length, held: s.sites.filter((q) => q.held).map((q) => q.held) }; })()"); print('base:', b)
    assert b['sites'] == 4 and b['held'] == ['foundry', 'foundry'], 'the base does not have the held sites'
    pg.evaluate("(() => { gc.mode.view.zoomT = 46; })()"); pg.wait_for_timeout(2500); pg.screenshot(path=f'{out}/pacify-base.png'); pg.evaluate("(() => { gc.mode.view.zoomT = 16; })()")
    put = pg.evaluate("""(() => { const s = gc.mode.sim, q = s.sites.find((x) => x.held);
      for (let r = 3; r <= 12; r++) for (let a = 0; a < 16; a++) { const x = Math.round(q.x + Math.cos(a * 0.39) * r), z = Math.round(q.z + Math.sin(a * 0.39) * r);
        if (s.fits('lookout', x, z, 0).ok) { const b = s.place('lookout', x, z, 0, true); if (b) { b.done = true; b.prog = 1; return { x, z }; } } }
      return null; })()""")
    print('lookout:', put); assert put, 'no room for a Lookout Tower by the held site'
    pg.evaluate("(() => { const s = gc.mode.sim; for (let i = 0; i < 420; i++) s.step(1); })()")
    try: pg.wait_for_function("gc.mode.sim.sites.filter((q) => q.held).length === 1", timeout=15000)     # (taken on the next frame)
    except Exception: pass
    left = pg.evaluate("gc.mode.sim.sites.filter((q) => q.held).length"); print('held after half a day:', left)
    assert left == 1, 'a strongpoint in reach did not take the site'
    pg.screenshot(path=f'{out}/pacify-taken.png')
    pg.click('#th-leave'); pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1000)
    back = pg.evaluate(f"(() => {{ const g = gc.mode.war, w = g.W({W['id']}); return {{ held: w.held, log: g.log.slice(-4).map((l) => l.text).join(' | ') }}; }})()"); print('back:', back)
    assert back['held'] == 1 and 'by the base' in back['log'], 'the site taken in the base did not come back to the map'
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

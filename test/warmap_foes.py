# (step 5) The Molt and the Talon on the war map (js/warmap/setup.js THE ENEMY, sim.js, panels.js, view.js):
#   python3 test/warmap_foes.py [out]   the setup: a new war opens on all three at every size (FEEDBACK.md: "the goal is all 3"), one or two the smaller war; a war against all
#                                        three: three enemy capitals on the board in their own shapes, the clearance panel's
#                                        intelligence on each; the Molt's infestation and its rising on a colony of ours;
#                                        a Molt fleet over a world of ours (the battle panel names THE MOLT); the Talon
#                                        raiding a station of ours (RAID AT, its guard), and FIGHT IT: the fleet battle's
#                                        station raid against the Talon
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
def war(pg): pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1200)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    # the setup: all three to begin with, at every size; one taken off makes the smaller war (a small map takes two)
    on = lambda: pg.evaluate("[...document.querySelectorAll('.wm-setup [data-g=foe].on')].map((b) => b.dataset.k)")
    pg.click('.wm-setup [data-g=size][data-k=small]'); pg.wait_for_timeout(200)
    assert on() == ['foundry', 'molt', 'talon'], 'a new small war does not open on all three: %s' % on()
    pg.click('.wm-setup [data-g=foe][data-k=foundry]'); pg.wait_for_timeout(200)
    assert on() == ['molt', 'talon'], 'a small map did not take two enemies: %s' % on()
    pg.click('.wm-setup [data-g=size][data-k=medium]'); pg.click('.wm-setup [data-g=foe][data-k=foundry]'); pg.wait_for_timeout(200)
    assert on() == ['foundry', 'molt', 'talon'], 'a medium map did not take all three: %s' % on()
    txt = pg.inner_text('.wm-setup'); assert 'Crucible' in txt and 'Seethe' in txt and 'Scald' in txt, 'the setup does not name the three capitals'
    pg.screenshot(path=f'{out}/foes-setup.png')
    pg.click('.wm-setup [data-g=new]'); war(pg)
    st = pg.evaluate("(() => { const g = gc.mode.war; return { foes: g.foes, caps: g.foes.map((s) => g.capitalOf(s).name) }; })()"); print('war:', st)
    assert st['foes'] == ['foundry', 'molt', 'talon'], 'the war is not against all three'
    # their capitals on the board, each in its own shape (seen: the map shows them as last seen, so look at them)
    pg.evaluate("(() => { const g = gc.mode.war; for (const s of g.foes) { const w = g.capitalOf(s); w.seen = { day: 0, owner: s, station: w.station, foe: 0 }; } })()"); pg.wait_for_timeout(600)
    for s in ['foundry', 'molt', 'talon']:
        assert pg.evaluate(f"!!document.querySelector('#wm-marks .wm-wl.{s} .wm-sh.{s}')"), f'no {s} world on the board'
    pg.screenshot(path=f'{out}/foes-board.png')
    pg.keyboard.press('c'); pg.wait_for_timeout(400)
    cl = pg.inner_text('#wm-world'); print('clearance:', cl.replace('\n', ' ')[:300])
    assert 'the Molt is at clearance' in cl and 'the Talon is at clearance' in cl and 'Molt hive world' in cl, 'the clearance panel does not cover each enemy'
    pg.keyboard.press('c'); pg.wait_for_timeout(200)
    # the Molt's spread: a colony of ours next to a world of theirs, not garrisoned: infested (on its label, in WHAT'S
    # COMING, in its panel); full, the Molt rise on it (a landing of theirs that waits for us), resolved
    if not pg.evaluate("document.getElementById('th-pause').classList.contains('on')"): pg.click('#th-pause')     # (the map waits while we look)
    col = pg.evaluate("""(() => { const g = gc.mode.war; for (const s of g.foes) g.ai[s].t = 1e9;
      const w = g.worlds.find((x) => x.owner === 'fed' && !x.capital && g.neighbours(x.id).some((j) => !g.W(j).owner && !g.W(j).capital));
      const n = g.neighbours(w.id).find((j) => !g.W(j).owner && !g.W(j).capital); g.take(g.W(n), 'molt', 'spread');
      w.slots = w.slots.map(() => null); for (const f of g.fleetsAt('fed', w.id)) for (const s of f.ships) s.troops = 0; for (const t of g.teams) if (t.world === w.id) t.world = g.capitalOf('fed').id;
      w.blight = 0.4; g.see(); return { id: w.id, name: w.name }; })()""")
    pg.evaluate(f"document.querySelector('#wm-marks [data-world=\"{col['id']}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}))"); pg.wait_for_timeout(600)
    assert '◍ 40%' in pg.inner_text(f"#wm-marks .wm-wl[data-world=\"{col['id']}\"]"), 'no infestation on the label'
    assert 'The Molt → ' + col['name'] in pg.inner_text('#wm-list'), "the infestation is not in WHAT'S COMING"
    assert 'Infested by the Molt: 40%' in pg.inner_text('#wm-world') and 'Garrison it' in pg.inner_text('#wm-world'), 'the world panel does not say it is infested'
    pg.screenshot(path=f'{out}/foes-molt-infested.png')
    pg.evaluate(f"(() => {{ const g = gc.mode.war, w = g.W({col['id']}); w.blight = 0.999; }})()")
    if pg.evaluate("document.getElementById('th-pause').classList.contains('on')"): pg.click('#th-pause')
    pg.wait_for_selector('#wm-battle .wm-bp', timeout=20000); pg.wait_for_timeout(600)
    bp = pg.inner_text('#wm-battle'); print('rising:', bp.replace('\n', ' ')[:160])
    assert 'THE MOLT RISING' in bp and 'RISING' in bp, 'the battle panel does not show the Molt rising'
    pg.screenshot(path=f'{out}/foes-molt-rising.png')
    pg.click('#wm-battle [data-act=resolve]'); pg.wait_for_timeout(1200)
    if not pg.evaluate("document.getElementById('th-pause').classList.contains('on')"): pg.click('#th-pause')
    # a Molt fleet over a world of ours: the battle panel names the Molt; resolved
    pg.evaluate("""(() => { const g = gc.mode.war, cap = g.capitalOf('fed'); for (const s of g.foes) g.ai[s].t = 1e9;
      g.mkFleet('molt', cap.id, [{ key: 'molt_frigate', hull: 1, troops: 0 }, { key: 'molt_corvette', hull: 1, troops: 0 }]); g.startBattle('space', cap.id, 'molt', 'molt'); })()""")
    pg.wait_for_selector('#wm-battle .wm-bp', timeout=10000); pg.wait_for_timeout(600)
    bp = pg.inner_text('#wm-battle'); print('battle:', bp.replace('\n', ' ')[:200])
    assert 'THE MOLT' in bp, 'the battle panel does not name the Molt'
    pg.screenshot(path=f'{out}/foes-battle.png')
    pg.click('#wm-battle [data-act=resolve]'); pg.wait_for_timeout(1200)
    if not pg.evaluate("document.getElementById('th-pause').classList.contains('on')"): pg.click('#th-pause')
    # the Talon raiding a station of ours with no fleet there: RAID AT, the station's guard; FIGHT IT is the fleet battle's
    # station raid against the Talon (the station and its guard on our side)
    rw = pg.evaluate("""(() => { const g = gc.mode.war, w = g.worlds.find((x) => x.owner === 'fed' && !x.capital); w.station = 2;
      for (const f of g.fleetsAt('fed', w.id)) g.drop(f); for (const f of g.fleets.filter((x) => x.side !== 'fed' && x.at === w.id)) g.drop(f); for (const b of [...g.battles]) g.callOff(b.id) || (g.battles = g.battles.filter((x) => x !== b));
      g.mkGuard(w, g.guardWant(w));     /* (the station's own guard, js/warmap/sim.js) */
      const f = g.mkFleet('talon', w.id, [{ key: 'talon_frigate', hull: 1, troops: 0 }, { key: 'talon_corvette', hull: 1, troops: 0 }, { key: 'talon_corvette', hull: 1, troops: 0 }]); f.raid = { to: w.id, stage: 'out' }; g.raidAt(f, w); return w.name; })()""")
    pg.wait_for_selector('#wm-battle .wm-bp', timeout=10000); pg.wait_for_timeout(600)
    bp = pg.inner_text('#wm-battle'); print('raid:', bp.replace('\n', ' ')[:220])
    assert 'RAID AT ' + rw.upper() in bp and 'THE TALON' in bp and "station's guard" in bp, 'the raid panel'
    pg.screenshot(path=f'{out}/foes-talon-raid.png')
    pg.click('#wm-battle [data-act=fight]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle", timeout=90000); pg.wait_for_timeout(1500)
    fb = pg.evaluate("(() => { const b = gc.mode.battle; return { raid: !!b.raid, them: [...new Set(b.ships.filter((x) => x.side === 'b').map((x) => x.faction))], station: b.ships.some((x) => x.side === 'a' && x.cls === 'station'), ours: b.ships.filter((x) => x.side === 'a' && x.cls !== 'station').length }; })()"); print('fleet battle:', fb)
    assert fb['raid'] and fb['them'] == ['talon'] and fb['station'] and fb['ours'] >= 3, 'the fleet battle is not the station raid against the Talon: %s' % fb
    pg.screenshot(path=f'{out}/foes-fleetbattle-raid.png')
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

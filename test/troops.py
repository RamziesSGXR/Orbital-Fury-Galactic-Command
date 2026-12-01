# (the ground fight's guide; DIRECTION.md "Next") Browser check of a landing with troops only: the war map sends a landing down
# with no Vanguard team (warmap troopsOnly), and the fight is played as ever with a sergeant of the line leading each group in a
# Vanguard's place: five drop, in the Infantry's kit and no more (less to them, two grenades and a stim fewer), named as the
# Infantry's sergeants, drawn as the Infantry; one killed goes on no memorial wall, and none of them is anyone's on a team.
# python3 test/troops.py [out]  (BASE: the server, :8080 by default)
import json, os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    # the landing as the war map sends it with no team (js/modes/warmap.js fightGround: troopsOnly), and what goes back
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { x.troopsOnly = true; const k = x.onResult; x.onResult = (r) => { window.__res = r; return k(r); }; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground')")
    pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    (f.click('#shop-go') if f.evaluate("__game.state") == 'shop' else None); f.wait_for_function("__game.state === 'brief'", timeout=30000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter')
    f.wait_for_function("__game.mission.vgAlive.length === 5 && __game.mission.t > __game.mission.dropAt + 3", timeout=120000)
    # 1. five sergeants drop, one for each group (the frame of five), in the Infantry's kit
    st = f.evaluate("""(async () => { const m = __game.mission, C = (await import('./js/ground/config.js')).CONFIG;
      return { vg: m.teams.map((t) => t.vg ? { name: t.vg.name, trooper: !!t.vg.trooper, hp: t.vg.maxHp, gren: t.vg.grenMax, stims: t.vg.stimMax } : null),
        absent: m.teams.map((t) => !!t.absent), troopers: !!(m.roster && m.roster.troopers), gren: C.vg.grenades, stims: C.vg.stims,
        rows: [...document.querySelectorAll('#hdrows .hr')].map((r) => r.textContent) }; })()""")
    print('in:', json.dumps(st))
    assert st['troopers'] and all(v and v['trooper'] for v in st['vg']) and st['absent'] == [False] * 5, 'five sergeants of the line, one for each group'
    assert all(v['name'].startswith('SGT ') for v in st['vg']) and len({v['name'] for v in st['vg']}) == 5, 'named as the Infantry\'s sergeants, all different'
    assert all(v['gren'] == st['gren'] - 2 and v['stims'] == st['stims'] - 1 for v in st['vg']), 'two grenades and a stim fewer than a Vanguard'
    assert all('SGT' in r for r in st['rows'][:5]), 'the team panel shows the sergeants'
    # drawn as the Infantry: what the 3D figures are asked for, for the sergeants
    figs = f.evaluate("__game.mission.vgAlive.map((a) => a.trooper)")
    assert all(figs), 'every one on the ground is a trooper'
    pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/troops-1-in.png')
    # 2. one is killed; the landing is won
    f.evaluate("(() => { const m = __game.mission; m.killAlly(m.teams[1].vg, 'enemy', 'L'); m.finish('victory'); })()")
    for i in range(80):
        if f.evaluate("__game.state") == 'debrief': break
        pg.wait_for_timeout(500); pg.keyboard.press('Enter')
    assert f.evaluate("__game.state") == 'debrief', 'the debrief did not open'
    pg.wait_for_timeout(1200); pg.screenshot(path=f'{out}/troops-2-debrief.png')
    f.evaluate("(() => { const b = document.getElementById('btn-continue'); if (b) b.click(); })()")
    pg.wait_for_function("window.__res", timeout=20000)
    res = pg.evaluate("({ team: window.__res.team, outcome: window.__res.outcome, wall: (JSON.parse(localStorage.getItem('ofgc.career') || '{}').wall || []).map((w) => w.name) })")
    print('out:', json.dumps(res))
    assert res['team'] and all(q['trooper'] and q['id'] is None for q in res['team']), 'the fight marks them troopers, nobody of a team (js/modes/ground.js sends the map no team)'
    assert any(q['state'] == 'gone' for q in res['team']), 'the one killed is gone'
    assert not any(n.startswith('SGT') for n in res['wall']), 'a sergeant of the line goes on no memorial wall'
    pg.wait_for_function("gc.state === 'title'", timeout=20000)
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('troops: OK')

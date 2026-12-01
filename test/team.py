# (CAMPAIGN.md step 4, agreed with the war map) Browser check of a landing's Vanguard team, in and out. The war map sends the
# members fit to fight (id, letter, name, role, tag, fx, rank); the fight makes one group for each, in the order of their letters,
# with their names and what their gear adds up to, and a slot nobody was sent for stays aboard. Back come the members sent, each
# with their id and letter echoed: 'back', 'wounded' (went down and was got up or brought out) or 'gone', how often they went
# down, the cause, and their own kills. python3 test/team.py [out]  (BASE: the server, :8080 by default)
import json, os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
TEAM = {'id': 't7', 'name': 'Hammer', 'members': [     # A is in repair: three go down
    {'id': 'm-b', 'letter': 'B', 'name': 'Okafor', 'role': 'medic', 'tag': 'MED', 'fx': {'gun': {'dmg': 0.9}, 'stims': 2, 'heal': 16, 'healR': 24}, 'rank': 2},
    {'id': 'm-e', 'letter': 'E', 'name': 'Vasquez', 'role': 'gunner', 'tag': 'MG', 'fx': {'gun': {'dmg': 0.5, 'every': 0.42, 'range': 0.9, 'acc': 0.9}, 'hp': 1.35, 'speed': 0.92}, 'rank': 1},
    {'id': 'm-c', 'letter': 'C', 'name': 'Lindqvist', 'role': 'rifle', 'tag': 'RFL', 'fx': {'hp': 1.1}, 'rank': 0},
]}
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(500)
    # what the fight hands back to the war map: the result, as js/modes/ground.js's onResult gets it
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { const k = x.onResult; x.onResult = (r) => { window.__res = r; return k(r); }; } v = x; } }); })()")
    pg.evaluate("gc.openGame('ground', { team: %s })" % json.dumps(TEAM))
    pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=90000)
    assert pg.evaluate("window.gcGround.team && window.gcGround.team.members.length === 3"), 'the team does not reach the fight'
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    (f.click('#shop-go') if f.evaluate("__game.state") == 'shop' else None); f.wait_for_function("__game.state === 'brief'", timeout=30000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter')
    f.wait_for_function("__game.mission.vgAlive.length === 3 && __game.mission.t > __game.mission.dropAt + 3", timeout=120000)
    # 1. three groups for three members, in the order of their letters (B, C, E), with their names and their roles; the other two stay aboard
    st = f.evaluate("""(() => { const m = __game.mission; return { vg: m.teams.map((t) => t.vg ? { name: t.vg.name, role: t.vg.vr, hp: t.vg.maxHp, medic: t.vg.medic } : null),
      absent: m.teams.map((t) => !!t.absent), pods: m.pods.filter((p) => p.type === 'H').length, rows: [...document.querySelectorAll('#hdrows .hr')].map((r) => r.textContent) }; })()""")
    print('in:', json.dumps(st))
    assert [v and v['name'] for v in st['vg']] == ['Okafor', 'Lindqvist', 'Vasquez', None, None], 'the members by letter, their own names'
    assert [v and v['role'] for v in st['vg'][:3]] == ['medic', 'rifle', 'gunner'] and st['vg'][0]['medic'] == 16, 'their roles and gear'
    assert st['absent'] == [False, False, False, True, True] and st['pods'] == 0, 'the empty slots stay aboard; nobody drops in for them'
    assert 'ABOARD' in st['rows'][3] and 'ABOARD' in st['rows'][4], 'the team panel shows the empty slots aboard'
    pg.screenshot(path=f'{out}/team-1-in.png')
    # 2. the fight: Vasquez (E) kills two with her own fire; Okafor (B) goes down; Lindqvist (C) is killed
    k = f.evaluate("""(async () => { const m = __game.mission, K = await import('./js/ground/sim/combat.js');
      const E = m.teams[2].vg, B = m.teams[0].vg, Cc = m.teams[1].vg, foes = m.enemies.filter((e) => !e.dead && !e.boss).slice(0, 3);
      m.shooter = E; m.killEnemy(foes[0], 'squad'); m.killEnemy(foes[1], 'squad'); m.shooter = null; m.killEnemy(foes[2], 'player');     // (the gunner's own kill is no one's)
      K.hurtAlly(m, B, 1e6, 'enemy', true); m.killAlly(Cc, 'enemy', 'L');
      return { bDown: !!B.down, cDead: Cc.dead, kills: m.teams.map((t) => t.kills || 0) }; })()""")
    print('fight:', k)
    assert k['bDown'] and k['cDead'] and k['kills'][:3] == [0, 0, 2], 'a member is credited with their own kills only'
    # 3. the end: back to the map, and what goes back
    f.evaluate("__game.mission.finish('victory')")
    for i in range(80):
        if f.evaluate("__game.state") == 'debrief': break
        pg.wait_for_timeout(500); pg.keyboard.press('Enter')
    assert f.evaluate("__game.state") == 'debrief', 'the debrief did not open'
    pg.wait_for_timeout(1200); pg.screenshot(path=f'{out}/team-2-debrief.png')
    deb = f.evaluate("document.getElementById('s-debrief').innerText")
    assert all(n in deb for n in ('Okafor', 'Lindqvist', 'Vasquez')), 'the debrief names the three who went down'
    f.evaluate("(() => { const b = document.getElementById('btn-continue'); if (b) b.click(); })()")
    pg.wait_for_function("window.__res", timeout=20000)
    team = pg.evaluate("window.__res.team")
    print('out:', json.dumps(team))
    by = {t['id']: t for t in team}
    assert sorted(by) == ['m-b', 'm-c', 'm-e'], 'every member sent comes back, by id, and nobody else'
    assert by['m-b']['letter'] == 'B' and by['m-c']['letter'] == 'C' and by['m-e']['letter'] == 'E', 'their own letters echoed'
    assert by['m-e']['state'] == 'back' and by['m-e']['kills'] == 2 and by['m-e']['downs'] == 0, 'Vasquez came back with her kills'
    assert by['m-b']['downs'] == 1 and by['m-b']['state'] in ('wounded', 'gone'), 'Okafor went down'
    assert by['m-c']['state'] == 'gone' and by['m-c']['cause'], 'Lindqvist is gone, with the cause'
    assert pg.evaluate("window.__res.livesMax") == 3, 'the team counts the members sent'
    pg.wait_for_function("gc.state === 'title'", timeout=20000)
    print('\n'.join(errs[:8]) if errs else 'no page errors'); br.close()
    assert not errs, 'page errors'
    print('team: OK')

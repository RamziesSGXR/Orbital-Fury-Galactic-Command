# (step 4, piece 2) A landing fought with the Vanguard team, from the war map and back (js/modes/warmap.js fightGround and
# back; js/warmap/vanguards.js; the ground fight's side is test/team.py):
#   python3 test/warmap_vg_land.py [out]   our fleet over a Foundry world; the landing panel names the team going down and
#                                          what it adds, V (CHANGE) takes it out and puts it back; FIGHT IT: the ground fight
#                                          gets the team (the fit members, their names and roles); in the fight C is killed
#                                          and B goes down; won, back on the map: the world is ours, C is on the memorial wall
#                                          with the cause, B in repair with a scar (or on the wall, if not brought out), A and
#                                          D and E back with a fight to their name (the fight takes all five: 0.99.10); the
#                                          log says it; the Vanguards screen shows it; a recruit for C's letter
# A server serving the repo is expected at BASE (default http://localhost:8080). CHROME: the browser.
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True)
errs = []
def war(pg): pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=120000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1000)
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = br.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(500); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(600)
    pg.click('#b-new'); pg.wait_for_function("gc.state === 'found'", timeout=10000); pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    pg.click('.wm-setup [data-g=new]'); war(pg)
    # our 1st Fleet (the team aboard, a transport's company) over a Foundry colony whose own ships are gone; land
    W = pg.evaluate("""(() => { const g = gc.mode.war, t = g.teams[0], f = g.F(t.fleet), w = g.worlds.find((x) => x.owner === 'foundry' && !x.capital);
      for (const o of g.fleetsAt('foundry', w.id)) g.drop(o); f.at = w.id; f.lane = null; f.path = []; g.see(); g.land(w.id);
      return { world: w.name, members: t.members.map((m) => ({ id: m.id, letter: m.letter, name: m.name, xp: m.xp })) }; })()""")
    pg.wait_for_selector('#wm-battle .wm-bp', timeout=10000); pg.wait_for_timeout(300)
    li = pg.inner_text('#wm-battle .wm-vgli'); print('landing panel:', li.replace('\n', ' '))
    assert 'Team 1' in li and '5' in li and W['members'][0]['name'] in li, 'the landing panel does not name the team going down'
    pg.keyboard.press('v'); pg.wait_for_timeout(300)
    assert 'troops only' in pg.inner_text('#wm-battle .wm-vgli'), 'V did not take the team out of the landing'
    pg.click('#wm-battle [data-act=team]'); pg.wait_for_timeout(300)
    assert 'Team 1' in pg.inner_text('#wm-battle .wm-vgli'), 'SEND A TEAM did not put it back'
    pg.screenshot(path=f'{out}/vgl-panel.png')
    # FIGHT IT: the ground fight, with the team
    pg.evaluate("(() => { let v = null; Object.defineProperty(window, 'gcGround', { configurable: true, get: () => v, set: (x) => { if (x) { const k = x.onResult; x.onResult = (r) => { window.__res = r; return k(r); }; } v = x; } }); })()")
    pg.click('#wm-battle [data-act=fight]')
    pg.wait_for_function("gc.state === 'ground' && document.getElementById('trans').hidden", timeout=120000)
    sent = pg.evaluate("window.gcGround.team"); print('sent:', json.dumps(sent)[:240])
    assert sent and sent['id'] == 1 and [m['letter'] for m in sent['members']] == ['A', 'B', 'C', 'D', 'E'], 'the ground fight did not get the team'
    assert [m['role'] for m in sent['members']] == ['rifle', 'gunner', 'medic', 'sapper', 'marksman'] and all(m['fx'] is not None and m['tag'] for m in sent['members']), 'the team went without its roles'
    f = [x for x in pg.frames if 'ground.html' in x.url][0]
    f.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    (f.click('#shop-go') if f.evaluate("__game.state") == 'shop' else None); f.wait_for_function("__game.state === 'brief'", timeout=30000)
    for i in range(80):
        f.evaluate(GO)
        if f.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    assert f.evaluate("__game.state") == 'play', 'the mission did not start'
    pg.keyboard.press('Enter')
    f.wait_for_function("__game.mission.vgAlive.length >= 4 && __game.mission.t > __game.mission.dropAt + 3", timeout=120000)
    names = f.evaluate("__game.mission.teams.map((t) => t.vg ? t.vg.name : null)"); print('on the ground:', names)
    assert names[:4] == [m['name'] for m in W['members'][:4]], 'the groups are not the team by letter, by name'
    f.evaluate("""(async () => { const m = __game.mission, K = await import('./js/ground/sim/combat.js'); const B = m.teams[1].vg, Cc = m.teams[2].vg;
      K.hurtAlly(m, B, 1e6, 'enemy', true); m.killAlly(Cc, 'enemy', 'L'); m.finish('victory'); })()""")
    for i in range(80):
        if f.evaluate("__game.state") == 'debrief': break
        pg.wait_for_timeout(500); pg.keyboard.press('Enter')
    pg.wait_for_timeout(1200); f.evaluate("(() => { const b = document.getElementById('btn-continue'); if (b) b.click(); })()")
    pg.wait_for_function("window.__res", timeout=30000); res = pg.evaluate("window.__res.team"); print('came back:', json.dumps(res))
    war(pg)
    # back on the map: what became of each of them
    st = pg.evaluate("""(() => { const g = gc.mode.war, t = g.teams[0]; return { owner: g.worlds.find((w) => w.name === %s).owner, battles: g.battles.length,
      members: t.members.map((m) => ({ id: m.id, letter: m.letter, fights: m.fights, repair: m.repair, scars: m.scars.length, xp: m.xp })), wall: g.wall, log: g.log.slice(-4).map((l) => l.text) }; })()""" % json.dumps(W['world']))
    print('after:', json.dumps(st)[:600])
    ids = {m['letter']: m['id'] for m in W['members']}; by = {m['letter']: m for m in st['members']}; rb = {r['letter']: r for r in res}
    assert st['owner'] == 'fed' and st['battles'] == 0, 'the landing won did not take the world'
    assert 'C' not in by and any(x['name'] == W['members'][2]['name'] and x['world'] == W['world'] and x['cause'] for x in st['wall']), 'C is not on the wall'
    if rb['B']['state'] == 'gone': assert 'B' not in by and any(x['name'] == W['members'][1]['name'] for x in st['wall']), 'B, not brought out, is not on the wall'
    else: assert by['B']['repair'] >= 5 and by['B']['scars'] == 1, 'B, brought out, is not in repair with a scar'
    assert by['A']['fights'] == 1 and by['D']['fights'] == 1 and by['A']['repair'] == 0, 'A and D came back without the fight to their name'
    assert by['E']['fights'] == 1 and by['E']['repair'] == 0, 'E went down with the team (the frame of five: 0.99.10) and came back without the fight to their name'
    assert any('Team 1' in l and 'not brought out' in l for l in st['log']), 'the log does not say what became of the team'
    # the Vanguards screen: the vacant letter, and a recruit for it
    pg.evaluate("document.getElementById('th-pause').classList.contains('on') || document.getElementById('th-pause').click()"); pg.keyboard.press('v'); pg.wait_for_selector('#wm-vg .vg-pan', timeout=5000)
    assert pg.is_visible('#wm-vg .vg-mem.vac'), 'no vacant card for C'
    pg.wait_for_timeout(600); pg.screenshot(path=f'{out}/vgl-team.png')
    pg.evaluate("gc.mode.war.credits.fed = Math.max(gc.mode.war.credits.fed, 1000)"); pg.keyboard.press('v'); pg.keyboard.press('v'); pg.wait_for_selector('#wm-vg [data-vg=recruit][data-l=C]', timeout=5000)
    pg.click('#wm-vg [data-vg=recruit][data-l=C]'); pg.wait_for_timeout(300)
    assert 'ARRIVES' in pg.inner_text('#wm-vg .vg-row'), 'the recruit is not on the way'
    pg.click('#wm-vg [data-vg=tab][data-k=wall]'); pg.wait_for_timeout(300)
    assert W['members'][2]['name'].upper() in pg.inner_text('#wm-vg .vg-wall'), 'the wall on the screen does not carry C'
    pg.screenshot(path=f'{out}/vgl-wall.png')
    br.close()
print('no page errors' if not errs else 'page errors: ' + '; '.join(errs[:3]))
sys.exit(1 if errs else 0)

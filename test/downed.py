# (the ground fight's guide, piece 4; docs/vision/README.md call 9) Browser check of the Vanguards downed, not dead: a
# Vanguard who falls goes down; a teammate gets them up; nobody reaching them, they bleed out and are gone; the enemy on
# them finishes them; with the dropship called a teammate carries them aboard; the whole team down loses the mission; the
# result names each one. python3 test/downed.py [out]  (BASE: the server, :8080 by default)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
GO = "(() => { const b = [...document.querySelectorAll('#s-brief button')].find(x => /DEPLOY|DROP|CONTINUE|LAUNCH/i.test(x.textContent) && !x.disabled && x.offsetParent); if (b) b.click(); })()"
MODS = "const C = (await import('./js/ground/config.js')).CONFIG, K = await import('./js/ground/sim/combat.js'), m = __game.mission;"

def start(br):
    pg = br.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.add_init_script("(() => { let v = null; Object.defineProperty(window, 'gcGroundSelf', { configurable: true, get: () => v, set: (x) => { if (x) { x.biome = 'grass'; x.faction = 'bots'; x.seed = 4242; x.onResult = x.onAbort = () => {}; } v = x; } }); })()")
    pg.goto(BASE + '/ground.html?fast=3#scale-fortress'); pg.wait_for_function("window.__game && (__game.state === 'shop' || __game.state === 'brief')", timeout=60000)
    if pg.evaluate("__game.state") == 'shop': pg.click('#shop-go')
    pg.wait_for_function("__game.state === 'brief'", timeout=30000)
    for i in range(80):
        pg.evaluate(GO)
        if pg.evaluate("__game.state") == 'play': break
        pg.wait_for_timeout(500)
    pg.keyboard.press('Enter')
    pg.wait_for_function("__game.mission.vgAlive.length === 5 && __game.mission.t > __game.mission.dropAt + 2", timeout=120000)     # (the frame of five)
    return pg

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = start(br)
    assert pg.evaluate("__game.mission.vg.lives === 0 && !document.getElementById('hud').innerText.includes('LIVES')"), 'there are no lives any more'
    # 1. down, not dead: a hit that takes the last of A's health puts them down; the squad goes on with four
    a = pg.evaluate("(async () => { %s const a = m.vgAlive.find((x) => x.team === 0); K.hurtAlly(m, a, 1e6, 'player', true); return { id: a.id, down: !!a.down, dead: a.dead, hp: a.hp }; })()" % MODS)
    pg.wait_for_timeout(300)
    st = pg.evaluate("(() => { const m = __game.mission; return { up: m.vgAlive.length, down: m.vgDown.map((x) => x.team), row: document.querySelector('#hdrows .hr').textContent, bar: document.getElementById('lives').textContent }; })()")
    print('down:', a, st)
    assert a['down'] and not a['dead'] and st['up'] == 4 and st['down'] == [0], 'A should be down, not dead'
    assert 'DOWN' in st['row'] and '4/5' in st['bar'].replace(' ', ''), 'the HUD shows A down, and four of five standing'
    pg.screenshot(path=f'{out}/downed-1-down.png')
    # 2. a teammate gets them up: B is put beside A, and works on them
    pg.evaluate("(() => { const m = __game.mission, a = m.vgDown[0], b = m.vgAlive.find((x) => x.team === 1); b.x = a.x + 4; b.y = a.y; })()")
    pg.wait_for_function("(() => { const m = __game.mission; return !m.vgDown.length && (m.stats.upsH || 0) >= 1; })()", timeout=90000)
    up = pg.evaluate("(() => { const m = __game.mission, a = m.allies.find((x) => x.team === 0 && x.type === 'H' && !x.dead); return { hp: a.hp, max: a.maxHp, ups: m.stats.upsH, downs: m.stats.downsH }; })()")
    print('got up:', up); assert up['hp'] > 1 and up['ups'] == 1, up
    # 3. nobody comes: C bleeds out and is gone for good
    pg.evaluate("(async () => { %s C.downed.seekR = 0; C.downed.bleedSec = 4; const c = m.vgAlive.find((x) => x.team === 2); K.hurtAlly(m, c, 1e6, 'player', true); })()" % MODS)
    pg.wait_for_function("__game.mission.teams[2].gone", timeout=60000)
    c = pg.evaluate("(() => { const m = __game.mission, d = m.deaths.find((x) => x.type === 'H' && x.team === 2); return { gone: m.teams[2].gone, cause: d && d.cause, up: m.vgAlive.length }; })()")
    print('bled out:', c); assert c['gone'] and 'NOBODY' in c['cause'] and c['up'] == 4, c
    # 4. the enemy on a downed Vanguard finishes them: D down, then hit where they lie
    pg.evaluate("(async () => { %s C.downed.bleedSec = 90; const d = m.vgAlive.find((x) => x.team === 3); K.hurtAlly(m, d, 1e6, 'player', true); })()" % MODS)
    pg.wait_for_timeout(200)
    pg.evaluate("(async () => { %s const d = m.vgDown.find((x) => x.team === 3); K.hurtAlly(m, d, 1e6, 'enemy', true); })()" % MODS)
    pg.wait_for_function("__game.mission.teams[3].gone", timeout=30000)
    # 5. the whole team down at once: the mission is lost, and whoever is down is left behind
    pg.evaluate("(async () => { %s for (const a of [...m.vgAlive]) K.hurtAlly(m, a, 1e6, 'player', true); })()" % MODS)
    pg.wait_for_function("__game.mission.over", timeout=30000)
    r = pg.evaluate("(() => { const m = __game.mission, r = m.result(); return { outcome: r.outcome, left: r.livesLeft, max: r.livesMax, team: r.team.map((q) => q.state + ':' + q.downs) }; })()")
    print('all down:', r)
    assert r['outcome'] in ('defeat', 'complete') and r['left'] == 0 and r['max'] == 5 and r['team'] == ['gone:2', 'gone:1', 'gone:1', 'gone:1', 'gone:1'], r
    pg.wait_for_timeout(2500); pg.screenshot(path=f'{out}/downed-2-lost.png'); pg.close()
    # 6. carried out: the dropship called, a teammate picks a downed Vanguard up and they board together
    pg = start(br)
    pg.evaluate("(async () => { %s const ex = m.extraction, a = m.vgAlive.find((x) => x.team === 0), b = m.vgAlive.find((x) => x.team === 1); K.hurtAlly(m, a, 1e6, 'player', true); b.x = a.x + 3; b.y = a.y; m.phase = 'extract'; ex.revealed = true; ex.boardedH = 0; ex.boardedS = 0; ex.state = 'called'; ex.landAt = m.t + 999; ex.touchAt = m.t + 999; })()" % MODS)
    pg.wait_for_function("(() => { const m = __game.mission, a = m.allies.find((x) => x.team === 0 && x.type === 'H'); return a && a.carriedBy; })()", timeout=60000)
    car = pg.evaluate("(() => { const m = __game.mission, a = m.allies.find((x) => x.team === 0 && x.type === 'H'), b = a.carriedBy; return { by: b.team, d: Math.hypot(a.x - b.x, a.y - b.y), row: document.querySelector('#hdrows .hr').textContent }; })()")
    print('carried:', car); assert car['by'] == 1 and car['d'] < 2 and 'CARRIED' in car['row'], car
    pg.screenshot(path=f'{out}/downed-3-carried.png')
    pg.evaluate("(() => { const m = __game.mission, ex = m.extraction, b = m.vgAlive.find((x) => x.team === 1); ex.x = b.x; ex.y = b.y; ex.state = 'boarding'; ex.leaveBy = m.t + 30; })()")
    pg.wait_for_function("__game.mission.extraction.boardedH >= 2", timeout=30000)
    q = pg.evaluate("(() => { const m = __game.mission; return m.teams.slice(0, 2).map((t) => m._teamState(t)); })()")
    print('aboard:', q); assert q == ['wounded', 'back'], q
    pg.close(); br.close()
assert not errs, '\n'.join(errs[:8])
print('no page errors')

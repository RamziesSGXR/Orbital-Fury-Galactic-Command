# The war map from the menu (docs/CAMPAIGN.md step 2): python3 test/warmap_ui.py [out]   (BASE: the served game, default :8080)
#   - PLAY has its card; its setup starts a war; the board draws twelve worlds, their marks, the list and the capital's panel
#   - time runs; a fleet is picked by its mark and sent with SEND and a world; a frigate is queued at the capital
#   - a battle waiting stops the map and opens the battle panel; RESOLVE settles it and the map stays paused, the result
#     written in the list
#   - MAIN MENU and back: CONTINUE brings the same war; played out at speed it ends, and MAIN MENU goes back to the menu
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(out, exist_ok=True); errs = []
BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/')
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=' + os.environ.get('ANGLE', 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': int(os.environ.get('W', 1366)), 'height': int(os.environ.get('H', 768))})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and '404' not in m.text else None)
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(600)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(300)
    assert pg.locator('#t-page .gcard[data-g=war]').count() == 1, 'PLAY has no campaign'
    pg.screenshot(path=f'{out}/warmap-play.png')
    pg.click('#t-page .gcard[data-g=war]'); pg.wait_for_function("gc.state === 'found' || !!document.querySelector('.wm-setup')", timeout=10000); pg.evaluate("gc.state") == 'found' and pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000)
    assert pg.locator('.wm-setup [data-g=continue]').count() == 0, 'CONTINUE with no war saved'
    for f in ('molt', 'talon'): pg.click(f'.wm-setup [data-g=foe][data-k={f}]')     # (a new war is against all three: this test's is against the Foundry alone, the classic twelve worlds)
    pg.click('.wm-setup [data-g=guide][data-k=off]')     # (the guided opening runs at half pace: this test times the war at full)
    pg.click('.wm-setup [data-g=new]')
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=90000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1500)
    G = lambda js: pg.evaluate('(() => { const g = gc.mode.war, v = gc.mode.view; ' + js + ' })()')
    s0 = G("return { worlds: v.worlds.length, marks: document.querySelectorAll('#wm-marks .wm-wl').length, fleets: document.querySelectorAll('#wm-marks .wm-fc').length, list: document.querySelectorAll('#wm-list .wm-li, #wm-list .wm-lg').length, panel: document.querySelector('#wm-world h2') && document.querySelector('#wm-world h2').innerText, day: g.day, models: [...v.fleets.values()].filter(o => o.mesh).length };")
    print('start:', s0)
    assert s0['worlds'] == 12 and s0['marks'] >= 10, 'the board is not drawn'
    assert s0['fleets'] >= 1 and s0['list'] >= 1, 'no fleet marks or list'
    pg.wait_for_timeout(3500)
    d1 = G('return g.day;'); print('day after 3.5 s:', round(d1, 2))
    assert d1 > s0['day'] + 0.6, 'time does not run'
    pg.screenshot(path=f'{out}/warmap-start.png')
    # zoomed all the way out: the war room's table, its lit rim and the dark room past it
    G("v.zoom = 0.55; v.fly = null; v.place(); return 1;"); pg.wait_for_timeout(500)
    rim = G("return +v.rim.material.opacity.toFixed(2);"); print('rim at the widest zoom:', rim)
    assert rim > 0.8, "the table's rim does not show at the widest zoom"
    pg.screenshot(path=f'{out}/warmap-table.png'); G("v.fit(v.left); return 1;")
    # a frigate at the capital, from its panel
    cap = G("return g.capitalOf('fed').id;")
    # (FEEDBACK.md: the controls the same in every game) W A S D and the arrows move the view, Q and E turn it, ] and [ the
    # speed; Esc puts down the selection, then opens the menu, then resumes
    at = lambda: G("return [+v.tx.toFixed(2), +v.tz.toFixed(2), +v.az.toFixed(2)];")
    k0 = at(); pg.keyboard.down('d'); pg.wait_for_timeout(400); pg.keyboard.up('d'); k1 = at()
    pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(400); pg.keyboard.up('ArrowUp'); k2 = at()
    pg.keyboard.down('q'); pg.wait_for_timeout(400); pg.keyboard.up('q'); k3 = at(); print('the view by the keys:', k0, k1, k2, k3)
    assert k1[0] > k0[0] + 1 and k2[1] < k1[1] - 1 and abs(k3[2] - k2[2]) > 0.2, 'W A S D, the arrows or Q E do not move the view'
    pg.keyboard.press(']'); sp = [pg.inner_text('#th-speed')]; pg.keyboard.press('['); sp.append(pg.inner_text('#th-speed')); print('speed by the keys:', sp)
    assert sp == ['2×', '1×'], '] and [ do not change the speed'
    G("v.az = -Math.PI / 2; v.fit(v.left); return 1;"); pg.wait_for_timeout(400)
    G(f"document.querySelector('#wm-marks [data-world=\"{cap}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true, button: 0 }})); return 1;"); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(250); e1 = pg.evaluate("[document.getElementById('wm-world').classList.contains('hidden'), document.getElementById('menu').hidden]")
    pg.keyboard.press('Escape'); pg.wait_for_selector('#m-resume'); pg.keyboard.press('Escape'); pg.wait_for_timeout(250); print('Esc:', e1)
    assert e1 == [True, True] and pg.evaluate("document.getElementById('menu').hidden"), 'Esc does not put down the selection, then open the menu, then resume'
    G(f"document.querySelector('#wm-marks [data-world=\"{cap}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true, button: 0 }})); return 1;"); pg.wait_for_timeout(400)
    y0 = G(f"return g.W({cap}).yard.length;")
    pg.click('#wm-world [data-act=queue][data-key=fed_frigate]'); pg.wait_for_timeout(300)
    y1 = G(f"return g.W({cap}).yard.length;")
    assert y1 == y0 + 1, f'the frigate was not queued ({y0} -> {y1})'
    # (step 5) clearance: the chip on the top strip opens its panel; with no lab research is refused; a lab built from the
    # panel lets it start; it shows in the list; the Foundry's forge is marked on the map
    assert G("return document.querySelectorAll('#th-stats [data-act=clearance]').length;") == 1, 'no CLEARANCE on the top strip'
    pg.click('#th-stats [data-act=clearance]'); pg.wait_for_timeout(300)
    c1 = G("return { head: (document.querySelector('#wm-world h4') || {}).innerText, can: !document.querySelector('#wm-world [data-act=research]').disabled };")
    print('clearance panel:', c1)
    assert c1['head'] == 'CLEARANCE 1 OF 5' and not c1['can'], 'the clearance panel is wrong, or research starts with no lab'
    G(f"const w = g.W({cap}); g.credits.fed += 3000; g.buildGround(w.id, w.slots.indexOf(null), 'lab'); w.gBuild.left = 0.01; g.tick(0.05); return 1;"); pg.wait_for_timeout(400)
    pg.click('#th-stats [data-act=clearance]'); pg.wait_for_timeout(300)
    pg.click('#wm-world [data-act=research]'); pg.wait_for_timeout(400)
    c2 = G("return { research: g.research && g.research.to, listed: [...document.querySelectorAll('#wm-list .wm-li b')].some(b => b.innerText === 'Clearance 2'), forge: document.querySelectorAll('#wm-marks .forge').length };")
    print('research:', c2)
    assert c2['research'] == 2 and c2['listed'] and c2['forge'] >= 1, 'research did not start, or is not in the list, or the forge is not marked'
    pg.screenshot(path=f'{out}/warmap-clearance.png')
    pg.click('#wm-world [data-act=close-clear]'); pg.wait_for_timeout(200)
    # our fleet: picked by its mark, sent with SEND and a world
    fid = G("return g.fleets.find(f => f.side === 'fed').id;")
    pg.locator(f'#wm-marks [data-fleet="{fid}"]').dispatch_event('pointerdown'); pg.wait_for_timeout(400)
    assert G('return document.querySelectorAll("#wm-world [data-act=send]").length;') == 1, 'the fleet card has no SEND'
    to = G(f"const f = g.F({fid}); const w = g.worlds.filter(w => !w.owner).sort((a, b) => g.routeDays(f.at ?? f.lane.to, a.id) - g.routeDays(f.at ?? f.lane.to, b.id))[0]; return w.id;")
    pg.click('#wm-world [data-act=send]'); pg.wait_for_timeout(200)
    pg.locator(f'#wm-marks [data-world="{to}"]').dispatch_event('pointerdown'); pg.wait_for_timeout(500)
    goal = G(f"const f = g.F({fid}); return f ? g.goal(f) : null;")
    print('sent to', to, 'going to', goal)
    assert goal == to, 'the fleet was not sent'
    pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/warmap-sent.png')
    # on at speed (our side played by the test bot) till a battle waits: the map stops on the battle panel
    pg.evaluate("""(async () => { const { botThink } = await import('./js/warmap/bot.js'); window.__bot = botThink; })()""")
    G("for (let q = 0; q < 2400 && !g.over && !g.waiting(); q++) { g.step(0.25); if (q % 2 === 0) window.__bot(g, 'fed'); } return 1;")
    pg.wait_for_selector('#wm-battle:not(.hidden) .wm-bp', timeout=15000); pg.wait_for_timeout(1500)
    b = G("return { paused: gc.state === 'warmap' && document.getElementById('th-stage').classList.contains('paused'), title: document.querySelector('.wm-bp h2').innerText, day: g.day };")
    print('battle:', b)
    assert b['paused'], 'the map did not pause for the battle'
    d2 = G('return g.day;'); pg.wait_for_timeout(1000); assert abs(G('return g.day;') - d2) < 1e-6, 'time ran with a battle waiting'
    pg.screenshot(path=f'{out}/warmap-battle.png')
    n0 = G('return g.log.length;')
    pg.click('#wm-battle [data-act=resolve]'); pg.wait_for_timeout(1200)
    after = G("return { open: !document.getElementById('wm-battle').classList.contains('hidden'), paused: document.getElementById('th-stage').classList.contains('paused'), last: g.log[g.log.length - 1].text, logged: g.log.length };")
    print('after:', after)
    assert after['paused'] and after['logged'] > n0, 'the result was not written, or the map ran on'
    pg.screenshot(path=f'{out}/warmap-after.png')
    while G('return !!g.waiting();'): pg.click('#wm-battle [data-act=resolve]'); pg.wait_for_timeout(1100)
    # FIGHT IT: on till a battle in orbit waits, then the fleet battle with those fleets, played out, and back to the map
    G("for (let q = 0; q < 2400 && !g.over; q++) { const w = g.waiting(); if (w && w.kind === 'space') break; if (w) { g.resolveBattle(w.id); continue; } g.step(0.25); if (q % 2 === 0) window.__bot(g, 'fed'); } return 1;")
    pg.wait_for_selector('#wm-battle:not(.hidden) [data-act=fight]:not([disabled])', timeout=15000); pg.wait_for_timeout(600)
    want = G("const b = g.waiting(), S = g.sides(b); g.F(S.fed[0].fleet).ships[S.fed[0].i].hull = 0.6; S.fed[0].hull = 0.6; return { fed: S.fed.length, foundry: S.foe.length, hull: +(S.fed.reduce((a, s) => a + s.hull, 0)).toFixed(3), world: g.W(b.world).name };")
    pg.click('#wm-battle [data-act=fight]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle", timeout=90000)
    # (the hub, 1 December 2026: a fixed wait was too short on a busy machine) wait for the fleets themselves, not a time
    try: pg.wait_for_function(f"(() => {{ const b = gc.mode.battle, ship = (s) => s.cls !== 'station' && s.cls !== 'platform'; return b && b.ships.filter(s => s.side === 'a' && ship(s)).length === {want['fed']} && b.ships.filter(s => s.side === 'b' && ship(s)).length === {want['foundry']}; }})()", timeout=30000)
    except Exception: pass     # (the assert below says what came in)
    pg.wait_for_timeout(300)
    got = pg.evaluate("(() => { const b = gc.mode.battle; const ship = (s) => s.cls !== 'station' && s.cls !== 'platform', a = b.ships.filter(s => s.side === 'a' && ship(s)); return { fed: a.length, foundry: b.ships.filter(s => s.side === 'b' && ship(s)).length, hull: +(a.reduce((x, s) => x + s.hull / s.hullMax, 0)).toFixed(3), title: document.getElementById('th-where').innerText, leave: document.getElementById('th-leave').innerText }; })()")
    print('fight:', want, '->', got)
    assert got['fed'] == want['fed'] and got['foundry'] == want['foundry'], 'the fleet battle does not have the map\'s fleets'
    assert abs(got['hull'] - want['hull']) < 0.01, 'the ships\' damage did not come into the fleet battle'
    pg.keyboard.press(' '); pg.wait_for_timeout(2500); pg.screenshot(path=f'{out}/warmap-fight.png')
    pg.evaluate("(() => { const b = gc.mode.battle; for (let i = 0; i < 30 * 60 * 25 && !b.over; i++) b.step(1 / 30); })()")
    pg.wait_for_selector('#modal [data-x=map]', timeout=15000); pg.click('#modal [data-x=map]')
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1500)
    back = G("return { paused: document.getElementById('th-stage').classList.contains('paused'), last: g.log[g.log.length - 1].text, waiting: !!g.waiting() };")
    print('back:', back)
    assert back['paused'] and '(fought)' in back['last'] and 'Resolved, it would have cost' in back['last'], 'the fought battle did not come back to the map'
    pg.screenshot(path=f'{out}/warmap-fought.png')
    while G('return !!g.waiting();'): pg.click('#wm-battle [data-act=resolve]'); pg.wait_for_timeout(1100)
    # a landing, fought: the ground fight opens with the map's enemy, ground and side; its result comes back and decides the world
    G("for (let q = 0; q < 2400 && !g.over; q++) { const w = g.waiting(); if (w && w.kind === 'land') break; if (w) { g.resolveBattle(w.id); continue; } g.step(0.25); if (q % 2 === 0) window.__bot(g, 'fed'); } return 1;")
    pg.wait_for_selector('#wm-battle:not(.hidden) [data-act=fight]:not([disabled])', timeout=15000); pg.wait_for_timeout(600)
    # (the ground fight's item 3) a squadron of ours in orbit over the world for the landing (taken off again after it), so the
    # hand-over of the fleet overhead is checked with ships in it
    G("const w = g.W(g.waiting().world); window.__testFleet = g.mkFleet('fed', w.id, [{ key: 'fed_frigate', hull: 1, troops: 0 }, { key: 'fed_destroyer', hull: 1, troops: 0 }]).id; return 1;")
    land = G("const b = g.waiting(), w = g.W(b.world); return { world: w.id, name: w.name, type: w.type, attacker: b.attacker, owner: w.owner, credits: Math.floor(g.credits.fed), fleet: g.shipsAt('fed', w.id).map((s) => s.key).sort() };")
    pg.screenshot(path=f'{out}/warmap-landing.png')
    pg.click('#wm-battle [data-act=fight]')
    pg.wait_for_function("gc.state === 'ground' && !!document.getElementById('g-frame') && !!window.gcGround", timeout=90000); pg.wait_for_timeout(2500)
    gx = pg.evaluate("(() => { const x = window.gcGround; return { faction: x.faction, biome: x.biome, side: x.side, place: x.place, level: x.level, op: x.op, wallet: x.wallet.bal, fleet: x.fleet ? x.fleet.slice().sort() : null }; })()")
    print('landing:', land, '->', gx)
    assert gx['faction'] == 'bots' and gx['place'] == land['name'] and gx['side'] == ('atk' if land['attacker'] == 'fed' else 'def'), 'the ground fight did not get the landing'
    # (the ground fight's item 3) the fleet over the world goes down with the landing: the gunner's arsenal
    assert gx['fleet'] == land['fleet'] and 'fed_frigate' in gx['fleet'] and 'fed_destroyer' in gx['fleet'], f'the ground fight did not get the fleet in orbit: {gx["fleet"]} for {land["fleet"]}'
    assert gx['wallet'] == land['credits'], f"the ground fight's armoury has its own purse ({gx['wallet']}), not the war's ({land['credits']})"
    pg.screenshot(path=f'{out}/warmap-ground.png')
    pg.evaluate("window.gcGround.onResult({ outcome: 'victory', livesLeft: 6, livesMax: 10, minutes: 9, kills: 40 })")
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1500)
    G("g.fleets = g.fleets.filter((f) => f.id !== window.__testFleet); return 1;")
    lb = G(f"return {{ owner: g.W({land['world']}).owner, paused: document.getElementById('th-stage').classList.contains('paused'), last: g.log.slice(-2).map(l => l.text).join(' | ') }};")
    print('after the landing:', lb)
    assert lb['owner'] == 'fed' and lb['paused'] and 'Resolved, the odds were' in lb['last'], 'the ground fight\'s win did not decide the world'
    pg.screenshot(path=f'{out}/warmap-landed.png')
    while G('return !!g.waiting();'): pg.click('#wm-battle [data-act=resolve]'); pg.wait_for_timeout(1100)
    # out to the menu and back: CONTINUE brings the same war
    day = G('return g.day;')
    pg.click('#th-leave'); pg.wait_for_function("gc.state === 'title'", timeout=20000); pg.wait_for_timeout(300)
    pg.click('#t-tabs [data-tab=home]'); pg.wait_for_timeout(250); pg.click('#b-continue');     # (step 6: HOME's CONTINUE carries on the campaign)
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=60000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(500)
    d3 = G('return g.day;'); print('continued at day', round(d3, 2), 'left at', round(day, 2))
    assert abs(d3 - day) < 1.5, 'CONTINUE did not bring the same war'
    # played out at speed: it ends, with VICTORY or DEFEAT, and MAIN MENU goes back
    G("for (let q = 0; q < 4 * 900 && !g.over; q++) { g.step(0.25); while (g.waiting() && !g.over) g.resolveBattle(g.waiting().id); if (q % 2 === 0) window.__bot(g, 'fed'); } return 1;")
    pg.wait_for_selector('.wm-end', timeout=15000); end = pg.inner_text('.wm-end h2'); print('end:', end, G('return g.over;'))
    pg.screenshot(path=f'{out}/warmap-end.png')
    pg.click('.wm-end [data-x=menu]'); pg.wait_for_function("gc.state === 'title'", timeout=20000)
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('war map ui OK')

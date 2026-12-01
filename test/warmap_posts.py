# The war map's posts (docs/CAMPAIGN.md step 3): python3 test/warmap_posts.py [out]   (BASE: the served game, default :8080)
#   - from the capital's panel, FOUND A BASE opens FOB Commander on that world, with the war's credits (one purse) and no
#     raids of its own; TO THE MAP comes back to the map, paused, with the base's report on the world and its credits the war's
#   - OPEN THE STATION opens the station game on that world the same way; back, the station's level follows the station game
#     and the map's RAISE is gone
#   - neither touches FOB Commander's or the station's own saves played alone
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
    pg.evaluate("localStorage.setItem('ofgc.solo.base', JSON.stringify({ mark: 'alone' })); localStorage.setItem('ofgc.solo.orbit', JSON.stringify({ mark: 'alone' }))")
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(300)
    pg.click('#t-page .gcard[data-g=war]'); pg.wait_for_function("gc.state === 'found' || !!document.querySelector('.wm-setup')", timeout=10000); pg.evaluate("gc.state") == 'found' and pg.click('#f-go'); pg.wait_for_selector('.wm-setup', timeout=10000); pg.click('.wm-setup [data-g=new]')
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden && gc.mode.war", timeout=90000); pg.evaluate("(() => { const b = document.querySelector('#wm-brief:not([hidden]) [data-b=own]'); if (b) b.click(); })()"); pg.wait_for_timeout(1200)
    G = lambda js: pg.evaluate('(() => { const g = gc.mode.war; ' + js + ' })()')
    cap = G("return g.capitalOf('fed').id;")
    pg.click('#th-pause'); pg.wait_for_timeout(200)     # paused, so the purse is read and passed at the same figure
    def pick_capital():
        G(f"document.querySelector('#wm-marks [data-world=\"{cap}\"]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true, button: 0 }})); return 1;"); pg.wait_for_timeout(400)
    # the base
    pick_capital(); cr = G('return Math.floor(g.credits.fed);')
    wd = G(f"const w = g.W({cap}); return {{ name: w.name, type: w.type, size: w.size }};")
    pg.click('#wm-world [data-act=post][data-kind=base]')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=90000); pg.wait_for_timeout(2500)
    # (the landing) a base founded from the map begins as every base does: nothing placed, the Command Post in hand
    ld = pg.evaluate("(() => { const s = gc.mode.sim; return { callIn: s.callIn, placed: s.b.filter(b => b.done && b.type !== 'slab').map(b => b.type), ground: s.slabs().map(x => x.k) }; })()"); print('the landing, from the map:', ld)     # (the map's blueprints bring their own foundations)
    assert ld['callIn'] == 'post' and not ld['placed'], 'a base founded from the map does not begin as a landing'
    pg.evaluate('gc.mode.settle()')     # (the landing: the Command Post and a pad set down, as a player would on a first visit)
    b = pg.evaluate("(() => { const s = gc.mode.sim; return { credits: Math.floor(s.credits), noRaids: !!s.noRaids, raid: !!s.raid, leave: document.getElementById('th-leave').innerText, where: document.getElementById('th-where').innerText }; })()")
    print('base:', b, 'war credits', cr)
    assert abs(b['credits'] - cr) <= 1 and b['noRaids'] and not b['raid'], 'the base did not open on the war\'s purse, or keeps its own raids'
    assert b['leave'] == 'TO THE MAP', 'the base does not lead back to the map'
    # one purse: no loan, no OWED, no borrowing, nothing sold, no overdraft; supplies bought with the war's credits
    p1 = pg.evaluate("(() => { const s = gc.mode.sim; return { campaign: !!s.campaign, loans: s.loans.length, owedShown: getComputedStyle(document.getElementById('fr-debt').parentElement).display !== 'none', borrow: s.canBorrow('dev'), sell: s.trade('rations', 10, false).ok, od: s.OD, rank: document.getElementById('fw-rank').innerText }; })()")
    print('one purse:', p1)
    assert p1['campaign'] and p1['loans'] == 0 and not p1['owedShown'] and not p1['borrow'] and not p1['sell'] and p1['od'] == 0, 'the base in a campaign still has a loan, OWED, borrowing, selling or an overdraft'
    bought = pg.evaluate("(() => { const s = gc.mode.sim, c0 = s.credits, s0 = s.supplies; const ok = s.buySupplies(); return { ok, paid: Math.round(c0 - s.credits), got: Math.round(s.supplies - s0) }; })()")
    print('buy supplies:', bought)
    assert bought['ok'] and bought['got'] == 100 and bought['paid'] > 0, "supplies cannot be bought with the war's credits"
    pg.screenshot(path=f'{out}/warmap-base.png')
    # the world's ground: the base stands on the map's world, its type as FOB Commander's ground, one site a point of its size
    gr = pg.evaluate("(() => { const s = gc.mode.sim, v = gc.mode.view; return { planet: s.planet, biome: s.site && s.site.biome, sites: (s.sites || []).map(q => q.kind), drawn: !!v.siteG && v.siteG.children.length }; })()")
    print('ground:', wd, '->', gr)
    want = {'highlands': 'steppe', 'desert': 'desert', 'jungle': 'jungle', 'ice': 'ice', 'moon': 'ash', 'city': 'steppe'}[wd['type']]
    assert gr['planet'] == wd['name'] and gr['biome'] == want and len(gr['sites']) == wd['size'], "the base does not stand on the world's ground with its sites"
    # (the SITE marks are put away until they matter: the LAND view, key L, or a slot building in hand)
    assert not gr['drawn'], 'the free sites are marked with nothing asking for them'
    marks = lambda: pg.evaluate("(() => { const v = gc.mode.view; return v.siteG ? v.siteG.children.filter((o) => o.isSprite).length : 0; })()")
    pg.keyboard.press('l'); pg.wait_for_timeout(400); on = marks(); pg.keyboard.press('l'); pg.wait_for_timeout(400); off = marks()
    pg.evaluate("(() => { document.querySelector('#fb-groups [data-w=house]').click(); if (document.getElementById('fb-items').hidden) document.querySelector('#fb-groups [data-w=house]').click(); const c = document.querySelector('#fb-items .bi-chips [data-g=living]'); if (c) c.click(); document.querySelector('#fb-items [data-b=barracks]').click(); })()"); pg.wait_for_timeout(300); hand = marks()
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); away = marks()
    print('site marks: LAND view', on, 'then', off, '| a slot building in hand', hand, 'then', away)
    assert on == wd['size'] and off == 0 and hand == wd['size'] and away == 0, 'the SITE marks do not come with the LAND view or a slot building, or cannot be put away'
    pg.evaluate("(() => { const v = gc.mode.view; v.zoomT = 46; })()"); pg.wait_for_timeout(2500)
    pg.screenshot(path=f'{out}/warmap-sites.png'); pg.evaluate("(() => { gc.mode.view.zoomT = 16; })()")
    # one thing, both ways: the map's slots (the capital starts with a barracks and a mine) came in as blueprints on sites;
    # a turret raised on a free site in the base becomes a defences slot on the map
    bp = pg.evaluate("(() => { const s = gc.mode.sim; return s.b.filter(b => ['barracks', 'mine', 'extractor'].includes(b.type) && !b.done && b.paid).map(b => b.type); })()")
    print('blueprints from the map:', bp)
    assert 'barracks' in bp and ('mine' in bp or 'extractor' in bp), "the map's slots did not come into the base as blueprints"
    pg.evaluate("(() => { const s = gc.mode.sim, held = (q) => s.b.some(b => Math.hypot(b.x + b.w / 2 - q.x - 0.5, b.z + b.d / 2 - q.z - 0.5) <= 5 && ['barracks','mine','extractor','turret','shield','vbay'].includes(b.type)); const q = s.sites.find(x => !held(x)); s.place('turret', q.x, q.z, 0, true); })()")
    spent = bought['paid'] + 100; pg.evaluate("gc.mode.sim.credits -= 100")     # spent at the base
    pg.click('#th-leave'); pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1200)
    back = G(f"const w = g.W({cap}); return {{ post: w.post.base, credits: Math.floor(g.credits.fed), paused: document.getElementById('th-stage').classList.contains('paused'), garrison: g.garrison(w) }};")
    print('back from the base:', back)
    sl = G(f"return g.W({cap}).slots;"); print('slots on the map:', sl)
    assert 'defences' in sl and 'barracks' in sl and 'mine' in sl, "the base's buildings on its sites did not become the map's slots"
    assert back['post'] and back['paused'] and abs(back['credits'] - (b['credits'] - spent)) <= 2, 'the base\'s report and purse did not come back to the map'
    pg.screenshot(path=f'{out}/warmap-base-back.png')
    # away twenty days on the map: opened again, the base first runs ten of its own (half pace)
    wk0 = pg.evaluate("(() => { const k = Object.keys(localStorage).find(k => k.startsWith('ofgc.warmap.site.base.')); return JSON.parse(localStorage.getItem(k)).week; })()")
    G(f"g.W({cap}).post.base.day -= 20; return 1;")
    # and a slot built from the map's panel while the base is shut comes in as a blueprint when it is opened again: a research
    # lab (the lab is a slot building in a campaign, both ways)
    G(f"const w = g.W({cap}), i = w.slots.indexOf(null); g.credits.fed += 1000; g.buildGround(w.id, i, 'lab'); w.gBuild.left = 0.01; g.tick(0.05); return w.slots;")
    pick_capital(); pg.click('#wm-world [data-act=post][data-kind=base]')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=120000); pg.wait_for_timeout(1200)
    wk1 = pg.evaluate("gc.mode.sim.week"); feed = pg.evaluate("document.getElementById('th-feed').innerText")
    print('away: base day', wk0, '->', wk1, '|', feed.replace('\n', ' ')[:160])
    assert wk1 - wk0 >= 9, 'the base did not keep working while away'
    tur = pg.evaluate("gc.mode.sim.b.filter(b => b.type === 'lab').map(b => b.done ? 'built' : 'blueprint')"); print('labs in the base:', tur)
    assert len(tur) >= 1, "a slot built from the map (a lab) did not come into the base (as a blueprint, built by its crews in the days it ran)"
    ind = pg.evaluate("(() => { document.querySelector('#fb-groups [data-w=works]').click(); if (document.getElementById('fb-items').hidden) document.querySelector('#fb-groups [data-w=works]').click(); return [...document.querySelectorAll('#fb-items [data-b]')].map((b) => b.dataset.b); })()"); print('BUILD:', ind)
    assert 'lab' in ind, 'the Science Lab is not offered in a campaign'
    pg.screenshot(path=f'{out}/warmap-blueprint.png')
    pg.click('#th-leave'); pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(800)
    assert 'lab' in G(f"return g.W({cap}).slots;"), 'the lab did not come back to the map as a slot'
    # the station
    pick_capital(); lv0 = G(f"return g.W({cap}).station;"); cr = G('return Math.floor(g.credits.fed);')
    pg.click('#wm-world [data-act=post][data-kind=orbit]')
    pg.wait_for_function("gc.state === 'orbit' && document.getElementById('trans').hidden && gc.mode.station", timeout=90000); pg.wait_for_timeout(2500)
    s = pg.evaluate("(() => { const s = gc.mode.station; return { credits: Math.floor(s.credits), noRaids: !!s.noRaids, foe: s.foe && (s.foe.id || s.foe), tier: s.tier }; })()")
    print('station:', s, 'war credits', cr)
    assert abs(s['credits'] - cr) <= 1 and s['noRaids'] and s['foe'] == 'foundry', 'the station did not open on the war\'s purse, its enemy or without its own raids'
    pg.screenshot(path=f'{out}/warmap-station.png')
    pg.click('#th-leave'); pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1200)
    sb = G(f"const w = g.W({cap}); return {{ post: w.post.orbit, station: w.station, raise: !!document.querySelector('#wm-world [data-act=raise]'), open: !!document.querySelector('#wm-world [data-act=post][data-kind=orbit]'), can: g.canRaise(w.id).why }};")
    print('back from the station:', sb, 'map level before', lv0)
    assert sb['post'] and sb['open'] and not sb['raise'], 'the station\'s level does not follow the station game'
    assert sb['station'] == lv0, f"the station's level fell from {lv0} to {sb['station']} when it was first opened"
    pg.screenshot(path=f'{out}/warmap-station-back.png')
    # away twenty days on the map: opened again, the station first runs ten of its own days
    t0 = pg.evaluate("(() => { const k = Object.keys(localStorage).find(k => k.startsWith('ofgc.warmap.site.orbit.')); return JSON.parse(localStorage.getItem(k)).t; })()")
    G(f"g.W({cap}).post.orbit.day -= 20; return 1;")
    pick_capital(); pg.click('#wm-world [data-act=post][data-kind=orbit]')
    pg.wait_for_function("gc.state === 'orbit' && document.getElementById('trans').hidden && gc.mode.station", timeout=120000); pg.wait_for_timeout(1000)
    t1 = pg.evaluate("gc.mode.station.t"); print('away: station seconds', round(t0 or 0), '->', round(t1))
    assert t1 - (t0 or 0) >= 9 * 40, 'the station did not keep working while away'
    pg.click('#th-leave'); pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(800)
    # a battle in orbit over the capital, its station played: FIGHT IT puts the station in the fleet battle, and what the
    # fight did to its parts comes back into its save (each part's hp a share of its hit points)
    G(f"g.mkFleet('foundry', {cap}, [{{ key: 'foundry_frigate', hull: 1, troops: 0 }}, {{ key: 'foundry_frigate', hull: 1, troops: 0 }}]); g.startBattle('space', {cap}, 'foundry'); return 1;")
    if not pg.evaluate("document.getElementById('th-stage').classList.contains('paused')"): pg.click('#th-pause')
    pg.wait_for_selector('#wm-battle:not(.hidden) [data-act=fight]', timeout=15000); pg.wait_for_timeout(800)
    note = pg.inner_text('#wm-battle [data-act=fight]'); print('fight over our station:', note.replace('\n', ' '))
    assert 'not in the fleet battle' not in note, 'the panel still says our station is not in the fleet battle'
    pg.click('#wm-battle [data-act=fight]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle", timeout=90000); pg.wait_for_timeout(1500)
    stn = pg.evaluate("(() => { const b = gc.mode.battle, s = b.ships.find(x => x.cls === 'station'); return s ? { side: s.side, parts: (s.parts || []).length } : null; })()")
    print('station in the battle:', stn)
    assert stn and stn['side'] == 'a', 'our station is not in the fleet battle'
    pg.evaluate("(() => { const b = gc.mode.battle; for (let i = 0; i < 30 * 60 * 25 && !b.over; i++) b.step(1 / 30); })()")
    pg.wait_for_selector('#modal [data-x=map]', timeout=20000); pg.click('#modal [data-x=map]')
    pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1200)
    wb = pg.evaluate("(() => { const k = Object.keys(localStorage).find(k => k.startsWith('ofgc.warmap.site.orbit.')); const d = JSON.parse(localStorage.getItem(k)); const hp = d.parts.__m.map(e => e[1].hp).filter(v => v != null); return { withHp: hp.length, allShares: hp.every(v => v >= 0 && v <= 1) }; })()")
    so = G(f"const w = g.W({cap}); return {{ station: w.station, hull: w.post.orbit && w.post.orbit.hull, last: g.log.slice(-2).map(l => l.text).join(' | ') }};")
    print('the station after the fight:', wb, so)
    assert so['station'] > 0 and (wb['withHp'] > 0 or so['hull'] is not None) and wb['allShares'], "the fight's damage to the station did not come back into its save"
    pg.screenshot(path=f'{out}/warmap-station-fought.png')
    while G('return !!g.waiting();'): pg.click('#wm-battle [data-act=resolve]'); pg.wait_for_timeout(1100)
    # a Foundry landing on the capital, where the base is: HOLD THE BASE opens FOB Commander with the map's wave coming
    G(f"""for (const f of g.fleetsAt('fed', {cap})) {{ f.at = g.neighbours({cap})[0]; }}
      g.mkFleet('foundry', {cap}, [{{ key: 'foundry_cruiser', hull: 1, troops: 1 }}, {{ key: 'foundry_cruiser', hull: 1, troops: 1 }}]);
      g.startBattle('land', {cap}, 'foundry'); return 1;""")
    pg.click('#th-pause'); pg.wait_for_selector('#wm-battle:not(.hidden) [data-act=fight]', timeout=15000); pg.wait_for_timeout(800)
    label = pg.inner_text('#wm-battle [data-act=fight]'); print('landing on the base:', label.replace('\n', ' '))
    assert 'HOLD THE BASE' in label, 'a landing on a world with a base does not offer to hold it'
    pg.screenshot(path=f'{out}/warmap-hold.png')
    pg.click('#wm-battle [data-act=fight]')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden && gc.mode.sim", timeout=90000); pg.wait_for_timeout(1500)
    r = pg.evaluate("(() => { const s = gc.mode.sim; return { raid: s.raid && { map: s.raid.map, size: s.raid.size, k: s.raid.k }, foe: s.foe() }; })()")
    print('the wave:', r)
    assert r['raid'] and r['raid']['map'] and r['foe'] == 'bots', 'the base did not get the map\'s wave'
    # (FOB Commander's guide, section 6) the landing's briefing, one card: who, how many, which side; READY and the base runs
    pg.wait_for_selector('#modal [data-x=ready]', timeout=15000); brief = pg.inner_text('#modal').replace('\n', ' '); print('briefing:', brief[:200])
    assert 'LANDING AT' in brief and 'The Foundry is coming down' in brief and 'from the' in brief, 'no briefing card for the landing'
    pg.screenshot(path=f'{out}/warmap-brief.png'); pg.click('#modal [data-x=ready]'); pg.wait_for_timeout(300)
    # the countdown, then the wave (stepped here at speed), then it is beaten off at once (no one through): HELD
    pg.evaluate("(() => { const s = gc.mode.sim; for (let i = 0; i < 4000 && !s.wave; i++) s.step(0.1); })()"); pg.wait_for_timeout(2500)
    pg.screenshot(path=f'{out}/warmap-wave.png')
    pg.evaluate("gc.mode.sim.waveEnd()")
    pg.wait_for_selector('#modal [data-x=map]', timeout=15000); card = pg.inner_text('#modal h2'); print('card:', card)
    pg.screenshot(path=f'{out}/warmap-held.png')
    pg.click('#modal [data-x=map]'); pg.wait_for_function("gc.state === 'warmap' && document.getElementById('trans').hidden", timeout=60000); pg.wait_for_timeout(1200)
    h = G(f"return {{ owner: g.W({cap}).owner, waiting: !!g.waiting(), last: g.log.slice(-2).map(l => l.text).join(' | ') }};")
    print('after the wave:', h)
    assert card == 'HELD' and h['owner'] == 'fed' and not h['waiting'] and 'The wave at Fort' in h['last'], 'the base\'s wave did not decide the landing'
    # the posts alone are untouched; the war map's posts have their own saves
    keys = pg.evaluate("[localStorage.getItem('ofgc.solo.base'), localStorage.getItem('ofgc.solo.orbit'), Object.keys(localStorage).filter(k => k.startsWith('ofgc.warmap.site.')).sort()]")
    print('saves:', keys)
    assert keys[0] == '{"mark":"alone"}' and keys[1] == '{"mark":"alone"}', 'a post opened from the war map wrote over a post played alone'
    assert any(k.startswith('ofgc.warmap.site.base.') for k in keys[2]) and any(k.startswith('ofgc.warmap.site.orbit.') for k in keys[2]), 'the war map\'s posts were not saved'
    br.close()
bad = [e for e in errs if 'GPU stall' not in e and 'GL Driver' not in e]
if bad: print('\n'.join(bad[:10])); raise SystemExit('errors in the page')
print('war map posts OK')

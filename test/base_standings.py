# FOB Commander, piece 4: the buildings and the unlock order (docs/vision/fob-commander.md section 3a; Ramzies,
# 1 December 2026: "gray out things that can't be built yet, and allow for things to be unlocked in an order").
#   python3 test/base_standings.py [out]   (BASE: the server, default http://localhost:8080)
#   - the build bar's five words: GROUND, GATHER, BUILD, HOUSE, DEFEND; a building above the standing is greyed, and says
#     what opens it; a hold-over of the base-management game is not offered at all
#   - alone, nothing is paid in credits: no CREDITS and no BUY SUPPLIES on the top
#   - an ore field and a Biofuel seep lie within reach of the landing
#   - the Command Post's card says what the next standing asks; RAISE is greyed until it is met, then raises the base to
#     an Outpost: the supplies are spent, the Landing Pad opens, the base's ground grows
#   - the supply flight comes in only on a Landing Pad
import sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; errs = []
os.makedirs(out, exist_ok=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
    pg.goto(os.environ.get('BASE', 'http://localhost:8080').rstrip('/') + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function("!!(window.gc && typeof window.gc.openGame === 'function')", timeout=60000)
    pg.evaluate('gc.openGame("base")')
    pg.wait_for_function("gc.state === 'base' && document.getElementById('trans').hidden", timeout=120000)
    pg.wait_for_timeout(1000)
    S = lambda e: pg.evaluate(f'(() => {{ const s = gc.mode.sim, v = gc.mode.view; {e} }})()')
    # --- the landing: an ore field and a seep in reach
    dep = S("const [x, z] = s.lzAt; let ore = 0, seep = 0; for (let j = -30; j <= 30; j++) for (let i = -30; i <= 30; i++) { const t = s.terr[(z + j) * s.N + x + i]; if (t === 4) ore++; if (t === 3) seep++; } return { ore, seep };")
    print('deposits near the landing', dep); assert dep['ore'] >= 4 and dep['seep'] >= 4, 'no ore or no seep within reach of the landing'
    print(pg.evaluate('JSON.stringify(gc.mode.fast())'))
    S("v.setQuality('low'); return 0;")
    # --- alone: no credits on the top
    top = S("const vis = (id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e.id === 'fr-cr' ? e.parentElement : e).display !== 'none'; }; return { cr: vis('fr-cr'), buy: vis('fr-buy') };")
    print('top', top); assert not top['cr'] and not top['buy'], 'credits or BUY SUPPLIES on the top of a base alone'
    # --- the words, and greyed cards
    words = pg.evaluate("[...document.querySelectorAll('#fb-groups [data-w]')].map(b => b.textContent.trim())")
    print('words', words); assert words == ['GROUND', 'GATHER', 'BUILD', 'HOUSE', 'DEFEND'], words
    # (piece 7: one screen) keys 1 to 5 are the build words; no Offices dock, no OWED
    pg.mouse.move(640, 300); pg.keyboard.press('Digit5'); pg.wait_for_timeout(300)
    assert pg.evaluate("document.querySelector('#fb-groups [data-w=defend]').classList.contains('on')"), '5 does not open DEFEND'
    pg.keyboard.press('Digit2'); pg.wait_for_timeout(300)
    assert pg.evaluate("document.querySelector('#fb-groups [data-w=gather]').classList.contains('on') && !document.getElementById('fb-items').hidden"), '2 does not open GATHER'
    assert pg.evaluate("!document.querySelector('#fb-dock [data-mt]') && getComputedStyle(document.getElementById('fr-debt').parentElement).display === 'none'"), 'the Offices dock or OWED is still on the screen'
    pg.screenshot(path=f'{out}/p7-screen.png')
    pad = pg.evaluate("(() => { const b = document.querySelector('#fb-items [data-b=pad]'); return b ? { lock: b.classList.contains('lock'), why: b.querySelector('.why').textContent } : null; })()")
    print('pad card at a Foothold', pad); assert pad and pad['lock'] and 'Outpost' in pad['why'], 'the Landing Pad is not greyed with what opens it'
    assert not pg.evaluate("!!document.querySelector('#fb-items [data-b=casino], #fb-items [data-b=vend], #fb-items [data-b=patrol]')"), 'a hold-over building is offered'
    pg.screenshot(path=f'{out}/p4-gather-foothold.png')
    lk = S("return { pad: s.locked('pad'), casino: s.locked('casino'), mine: s.locked('mine'), silo: s.locked('silo') };"); print('locks', lk)
    assert lk['mine'] is None and 'an Outpost' in lk['pad'] and 'Planetary Defence' in lk['silo'] and 'not built any more' in lk['casino'][0], lk
    # --- the Command Post's card: RAISE greyed, then met
    S("const h = s.post(); gc.mode.select ? gc.mode.select(h.id) : null; return 0;")
    ck = S("return s.stageCheck().map(c => c.ok);"); print('to an Outpost', S("return s.stageCheck().map(c => c.text);"), ck)
    assert not all(ck), 'an Outpost is met before anything is built'
    put = S("""const hq = s.post(), got = [];
      for (const t of ['barracks', 'depot', 'mine']) { let b = null; for (let k = 0; k < 6400 && !b; k++) { const x = hq.x - 40 + (k % 80), z = hq.z - 40 + Math.floor(k / 80); if (t === 'mine' && s.terr[z * s.N + x] !== 4) continue; if (!s.layCheck(x, z, x + 4, z + 4, 'dirt').ok) continue; s.lay(x, z, x + 4, z + 4, 'dirt', true); for (const q of s.slabs()) { q.done = true; q.prog = 1; } s.recalc();
        const c = s.canPlace(t, x, z, 0); if (c.ok) b = s.place(t, x, z, 0, true); }
        if (b) { b.done = true; b.prog = 1; got.push(t); } }
      for (const x of s.slabs()) { x.done = true; x.prog = 1; } s.supplies += 600; s.recalc(); return got;""")
    print('put up', put); assert put == ['barracks', 'depot', 'mine'], put
    assert S("return s.stageCheck().every(c => c.ok);"), S("return s.stageCheck();")
    held0 = S("return s.own.reduce((a, v) => a + v, 0);"); sup0 = S("return s.supplies;")
    sel = S("const h = s.post(); return h.id;")
    f0 = S("return s.flightOf();"); assert f0 == 0, 'a supply flight at a Foothold'
    pg.evaluate(f"gc.mode.select({sel})"); pg.wait_for_timeout(400)
    rb = pg.evaluate("(() => { const b = document.querySelector('#fb-selp [data-fb=raise]'); return b ? { dis: b.disabled, t: b.textContent } : null; })()")
    print('RAISE', rb); assert rb and not rb['dis'] and 'OUTPOST' in rb['t'], 'no RAISE on the Command Post card, or greyed when met'
    pg.screenshot(path=f'{out}/p4-raise-card.png')
    pg.evaluate("document.querySelector('#fb-selp [data-fb=raise]').click()"); pg.wait_for_timeout(400)
    after = S("return { stage: s.stage, held: s.own.reduce((a, v) => a + v, 0), sup: s.supplies, pad: s.locked('pad') };"); print('raised', after)
    assert after['stage'] == 1 and after['held'] > held0 and after['sup'] <= sup0 - 399 and 'an Outpost' not in (after['pad'] or []), 'RAISE did not make an Outpost'
    # --- the supply flight: an Outpost's, on the pad (the tests' start puts one down); none once the pad is gone
    fp = S("const n = s.log.length; const f = s.flightOf(); s.endWeek(); const said = s.log.slice(n).map(l => l.text || l).join(' | '); const pad = s.b.find(b => b.type === 'pad'); s.b = s.b.filter(b => b !== pad); return { f, said, none: s.flightOf() };")
    print('the flight', fp); assert fp['f'] > 0 and 'supply flight' in fp['said'] and fp['none'] == 0, 'the supply flight does not come in on a pad'
    # --- (piece 6) one mood: no propaganda, beauty or comfort apart from morale; a flag lifts it
    md = S("""const k0 = Object.keys(s.mor), m0 = s.mor.spirit, hq = s.post(); let f = null;
      for (let k = 0; k < 900 && !f; k++) { const x = hq.x - 15 + (k % 30), z = hq.z - 15 + Math.floor(k / 30); if (s.canPlace('flag', x, z, 0).ok) f = s.place('flag', x, z, 0, true); }
      if (f) { f.done = true; f.prog = 1; } s.recalc(); return { keys: k0, m0, m1: s.mor.spirit, tip: document.querySelector('[data-info=morale]') ? 1 : 0 };""")
    print('one mood', md)
    assert 'spirit' in md['keys'] and not [k for k in ('prop', 'beauty', 'comfort', 'food') if k in md['keys']] and md['m1'] > md['m0'], 'morale is not one mood, or a flag does not lift it'
    # --- (piece 8) photo mode: F4, the interface away, the base stopped, the camera free; F4 again puts it all back
    pg.mouse.move(640, 300); pg.keyboard.press('F4'); pg.wait_for_timeout(500)
    ph = S("return { on: v.photo, hud: getComputedStyle(document.getElementById('fob')).visibility, paused: document.getElementById('th-pause').textContent, bar: !!document.getElementById('fb-photo') && !document.getElementById('fb-photo').hidden };")
    print('photo mode', ph); assert ph['on'] and ph['hud'] == 'hidden' and ph['paused'] != 'II' and ph['bar'], 'F4 does not open photo mode'
    t0 = S("return v.tiltT;"); pg.mouse.move(640, 300); pg.mouse.down(); pg.mouse.move(700, 200, steps=6); pg.mouse.up(); pg.wait_for_timeout(800)
    assert S("return v.tiltT;") != t0, 'a drag does not tilt the photo camera'
    pg.screenshot(path=f'{out}/p8-photo.png')
    pg.keyboard.press('F4'); pg.wait_for_timeout(400)
    back = S("return { on: v.photo, hud: getComputedStyle(document.getElementById('fob')).visibility, paused: document.getElementById('th-pause').textContent };")
    print('back', back); assert not back['on'] and back['hud'] == 'visible' and back['paused'] == 'II', 'photo mode does not put everything back'
    br.close()
assert not errs, errs
print('no page errors · the standings ok')

# (0.76) Orbital Commander's panels and cards, brought over from Super Orbital Simulator (js/modes/orbit-panels.js, orbit.js):
# ACCOUNTS (a page of their own), COMMANDER (a department's page and order; no tax or allotments since the station's guide), UPGRADES, COMMS, the readouts' tips, the build
# words, stepping inside a part and fitting out its rooms, a person's card, the lenses (the views folded in), the keys, and Esc stepping back one thing at a time.
# Opens the station on its own.
#   python3 test/station_ui.py [shots-dir]       (a server on localhost:8080 serving the repo)
import sys
from playwright.sync_api import sync_playwright

ARGS = ['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
OUT = sys.argv[1] if len(sys.argv) > 1 else None
errs, fails = [], []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME', '/usr/bin/google-chrome'), args=ARGS)
    pg = br.new_page(viewport={'width': 1600, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(__import__('os').environ.get('BASE', 'http://localhost:8080').rstrip('/') + '/'); pg.evaluate("localStorage.clear(); localStorage.setItem('ofgc.guide.orbit','1')"); pg.reload(); pg.wait_for_timeout(1500)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(300); pg.click('#t-page .gcard[data-g=orbit]'); pg.wait_for_timeout(800)
    for sel in ['#f-go', '#modal [data-x=close]', '.or-setup [data-g=go]']:     # (a new station alone is set up first: js/orbit/setup.js)
        if pg.evaluate(f"!!document.querySelector('{sel}') && document.querySelector('{sel}').offsetParent !== null"): pg.click(sel); pg.wait_for_timeout(500)
    pg.wait_for_function("gc.state === 'orbit' && document.getElementById('trans').hidden", timeout=120000); pg.wait_for_timeout(2500)
    S = lambda js: pg.evaluate(f"(() => {{ const st = gc.mode.station; return {js}; }})()")
    vis = lambda sel: pg.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }})()")

    check(not S("/station station$/i.test(st.faction.station.replace(/ station$/i, ''))"), 'the station is not named "... Station Station"')
    check(vis('#op-dock'), 'the dock shows: COMMANDER, UPGRADES, COMMS')
    check(pg.evaluate("document.querySelectorAll('#op-list .cm').length") >= 1, 'the comms log has the Head Office\'s welcome')
    check('STATION OVERVIEW' in pg.evaluate("document.getElementById('th-sel').textContent"), 'with nothing chosen, the card is the station overview')
    check(pg.evaluate("[...document.querySelectorAll('#th-stats [data-act]')].length") >= 7, 'the readouts on the top bar can be opened')

    # ACCOUNTS: a page of their own (the station's guide, section 9 item 8; no tax: item 1)
    pg.click('#op-dock [data-pk=acc]'); pg.wait_for_timeout(600)
    check(vis('#op-float') and vis('#op-lg') and 'THE ACCOUNTS' in pg.evaluate("document.getElementById('op-fh').textContent"), 'ACCOUNTS opens the accounts, a page of their own')
    check(pg.evaluate("document.querySelectorAll('#op-lg section').length") >= 6, 'the accounts have their sections')
    check(not vis('#op-tax'), 'no colonist tax')
    # COMMANDER: a department, a division and an order
    pg.keyboard.press('KeyO'); pg.wait_for_timeout(600)
    check(vis('#op-float') and not vis('#op-lg') and pg.evaluate("document.querySelectorAll('#op .cm-tabs .dt').length") == 4, 'O opens the Commander\'s channel on the four departments, not the accounts')
    pg.click('#op [data-dv=supply]'); pg.wait_for_timeout(500)
    check(not vis('#op-allot') and vis('#op-bn') and vis('#op-stores') and pg.evaluate("document.querySelectorAll('#op-stores .sbar').length") == 3, 'a division\'s page: who is on duty, and the stores as three bars')
    pg.click('#op [data-o=rations][data-v=double]'); pg.wait_for_timeout(200)
    check(S("st.div.supply.order.rations") == 'double', 'an order given there is given to the station')
    if OUT: pg.screenshot(path=f'{OUT}/station-cmdr.png')
    pg.keyboard.press('KeyU'); pg.wait_for_timeout(500)
    check(pg.evaluate("document.querySelectorAll('#op .tier').length") >= 3, 'U opens the upgrade path, every tier')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check(not vis('#op-float') and pg.evaluate("gc.state") == 'orbit', 'Esc closes the panel, not the game')

    # a readout: hover tip, click for the accounts at its section
    b = pg.evaluate("(() => { const r = document.querySelector('#th-stats [data-act=acc-power]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
    pg.mouse.move(b[0], b[1]); pg.wait_for_timeout(400)
    check(vis('#op-tip') and 'POWER' in pg.evaluate("document.getElementById('op-tip').textContent"), 'hovering POWER says where it comes from')
    pg.mouse.click(b[0], b[1]); pg.wait_for_timeout(500)
    check(vis('#op-float') and vis('#lg-power'), 'clicking it opens the accounts at power')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)

    # COMMS: shut and open
    # (the station's guide, item 8: one feed line) the comms log starts shut; C opens it and shuts it
    check(not vis('#op-comms'), 'the comms log starts shut: one feed line'); pg.keyboard.press('KeyC'); pg.wait_for_timeout(200); check(vis('#op-comms'), 'C opens the comms'); pg.keyboard.press('KeyC'); pg.wait_for_timeout(200); check(not vis('#op-comms'), 'C shuts them')

    # the build bar as words opening small cards (the station's guide, section 9 item 8)
    check(pg.evaluate("document.querySelectorAll('#th-tabs [data-ow]').length") == 6 and vis('#th-bar [data-op=core]'), 'six build words; BUILD is open on its cards')
    pg.click('#th-tabs [data-ow=build]'); pg.wait_for_timeout(300); check(not vis('#th-bar'), 'BUILD again folds the cards away: the station has the screen')
    pg.click('#th-tabs [data-ow=live]'); pg.wait_for_timeout(300); check(vis('#th-bar [data-op=hab]') and not vis('#th-bar [data-op=core]'), 'LIVE opens the habitation cards')
    pg.click('#th-tabs [data-ow=defend]'); pg.wait_for_timeout(300); check(pg.evaluate("document.querySelectorAll('#th-bar .bw-g [data-og]').length") == 2, 'DEFEND has two groups, as chips')
    pg.click('#th-tabs [data-ow=build]'); pg.wait_for_timeout(300); check(vis('#th-bar [data-op=core]'), 'BUILD opens again')

    # picking a part steps inside it (the station's guide, section 4), fitting out its rooms
    t0 = pg.evaluate("gc.mode.view.controls.target.toArray()")
    pg.mouse.move(10, 400); pg.mouse.click(800, 450); pg.wait_for_timeout(600)
    card = pg.evaluate("document.getElementById('th-sel').textContent")
    check('INSIDE · STATION COMMAND' in card and pg.evaluate("!!gc.mode.view.edit") and pg.evaluate("document.querySelectorAll('#th-bar [data-or]').length") > 5, 'clicking Station Command steps inside it: its rooms, and the rooms to fit in the bar')
    cr0, rooms0 = S('st.credits'), S('[...st.parts.values()].find(p => p.type === "command").rooms.slice()')
    target = pg.evaluate("(() => { const p = [...gc.mode.station.parts.values()].find(p => p.type === 'command'); const R = ['mess', 'hydro', 'quarters', 'cargostore', 'workshop'].find(r => !p.rooms.includes(r) && gc.mode.station.canRoom(p.id, 0, r).ok); return R; })()")     # (zero g: Station Command is still, so not a mess)
    check(not S("st.canRoom([...st.parts.values()].find(p => p.type === 'command').id, 0, 'mess').ok"), 'zero g: no mess in Station Command, which does not turn')
    pg.click(f'#th-bar [data-or={target}]'); pg.wait_for_timeout(200); pg.click('#th-sel [data-os="0"]'); pg.wait_for_timeout(400)
    rooms1 = S('[...st.parts.values()].find(p => p.type === "command").rooms.slice()')
    check(rooms1[0] == target and S('st.credits') < cr0, f'picking a {target} and room 1 fits it, and it is paid for')
    if OUT: pg.screenshot(path=f'{OUT}/station-rooms.png')
    pg.keyboard.press('Escape'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    t1 = pg.evaluate("gc.mode.view.controls.target.toArray()")
    check('INSIDE ·' not in pg.evaluate("document.getElementById('th-sel').textContent") and not pg.evaluate("!!gc.mode.view.edit") and max(abs(a - b) for a, b in zip(t0, t1)) < 0.01, 'Esc, Esc: the room put down, then back out to the hull where we were')

    # a person's card
    pg.evaluate("(() => { const a = gc.mode.station.agents[0]; document.dispatchEvent(new CustomEvent('noop')); window.__a = a.id; })()")
    pid = pg.evaluate("window.__a")
    xy = pg.evaluate("(() => { const st = gc.mode.station, v = gc.mode.view, a = st.agents.find(x => x.id === window.__a); v.setOpen(true); const s = v.agentScreen(a, performance.now() / 1000); return s ? [s.x, s.y] : null; })()")
    if xy:
        pg.wait_for_timeout(300); xy = pg.evaluate("(() => { const st = gc.mode.station, v = gc.mode.view, a = st.agents.find(x => x.id === window.__a); const s = v.agentScreen(a, performance.now() / 1000); return s ? [s.x, s.y] : null; })()")
        pg.mouse.click(xy[0], xy[1] + 4); pg.wait_for_timeout(500)
        t = pg.evaluate("document.getElementById('th-sel').textContent")
        check('DOING' in t and 'FOLLOW' in t, 'clicking a person opens their card: what they are doing, FOLLOW')
    else: check(False, 'a person could be found on screen')

    # the lenses, the views folded in (the station's guide, section 4)
    pg.click('#th-tabs [data-ov=view]'); pg.wait_for_timeout(300); check(vis('#op-views') and pg.evaluate("document.querySelectorAll('#op-views [data-vw]').length") >= 11, 'LENS opens the lenses: eight, OFF, INSIDE and PORT DOTS')
    pg.click('#op-views [data-vw=blueprint]'); pg.wait_for_timeout(300); check('BLUEPRINT' in pg.evaluate("document.querySelector('#th-tabs [data-ov=view]').textContent"), 'BLUEPRINT is the view now')
    pg.keyboard.press('KeyV'); pg.wait_for_timeout(300); check('LIFE SIGNS' in pg.evaluate("document.querySelector('#th-tabs [data-ov=view]').textContent"), 'V steps on to LIFE SIGNS')
    pg.keyboard.press('KeyG'); pg.wait_for_timeout(200); check(pg.evaluate("gc.mode.view.cutaway") is True and pg.evaluate("gc.mode.view.mode") == 'hull' and 'CUTAWAY' in pg.evaluate("document.getElementById('or-lens').textContent"), 'G cuts the station open, a lens like the rest')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.keyboard.press('KeyL'); pg.wait_for_timeout(200); check(pg.evaluate("gc.mode.view.cutaway") is False and pg.evaluate("getComputedStyle(document.getElementById('or-lens')).display") == 'none' and 'OFF' in pg.evaluate("document.querySelector('#th-tabs [data-ov=view]').textContent"), 'L after the last lens takes the lenses off')

    # keys: a part by number, Tab to the next group, speed
    pg.keyboard.press('Digit1'); pg.wait_for_timeout(300); check('BUILD ·' in pg.evaluate("document.getElementById('th-sel').textContent"), '1 takes the first part of the group in hand')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.keyboard.press('Tab'); pg.wait_for_timeout(200); check(pg.evaluate("(document.querySelector('#th-bar .bw-g .on') || {dataset: {}}).dataset.og") == 'comms', 'Tab opens the next group (BUILD\'s second: COMMS)')
    pg.keyboard.press('BracketRight'); pg.keyboard.press('BracketRight'); pg.wait_for_timeout(200); check(pg.evaluate("gc.frame ? gc.frame.speed : +document.getElementById('th-speed').textContent.replace('×', '')") in (4, 4.0), '] ] goes to 4×')
    pg.keyboard.press('BracketLeft'); pg.keyboard.press('BracketLeft'); pg.keyboard.press('BracketLeft'); pg.wait_for_timeout(200); check(pg.evaluate("document.getElementById('th-speed').textContent") == '½×', '[ [ [ goes down to half speed')

    # leaving: nothing of the station's is left on another game's screen
    pg.click('#th-leave'); pg.wait_for_timeout(1500)
    check(not vis('#op'), 'leaving the station takes its panels with it')
    if OUT: pg.screenshot(path=f'{OUT}/station-left.png')
    print('page errors:', errs[:3] if errs else 'none')
    sys.exit(1 if fails or errs else 0)

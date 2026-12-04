# (GC 0.99.9) The fleet battle by touch alone (the platform is PCs and laptops with touch screens): emulated touch (taps, a hold
# then a drag, one-finger and two-finger drags; no mouse, no keys) at 1366 x 768 (a set battle) and 1920 x 1080 (a medium fleet
# battle), from PLAY to the debrief: select, box select, stance, formation, an ability, attack, aim at a part, close the target,
# move with height, turn and zoom the camera, pause, speed, the briefing and the debrief. Every control on screen at least 40 px
# a side. Real GPU, muted.  BASE=http://localhost:8080 python test/space_touch.py [out]
import os, sys, json
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '_space_touch'); BASE = os.environ.get('BASE', 'http://localhost:8080'); os.makedirs(OUT, exist_ok=True)
CH = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
ARGS = ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] + ([f"--use-angle={os.environ['ANGLE']}"] if os.environ.get('ANGLE') else [])
READY = "gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle"
SHIPXY = """((side, cls) => { const m = gc.mode, v = m.view, r = v.renderer.domElement.getBoundingClientRect();
  return m.battle.ships.filter((s) => s.side === side && !s.dead && !s.gone && s.cls !== 'platform' && (!cls || s.cls === cls)).map((s) => { const p = v.project(s.pos); return p.in ? { id: s.id, x: p.x + r.left, y: p.y + r.top, cls: s.cls } : null; }).filter(Boolean)
    .filter((q) => q.x > 270 && q.x < innerWidth - 300 && q.y > 70 && q.y < innerHeight - 180); })"""
SEL = "((document.querySelector('.sp-sum b') || {}).innerText || '')"
CAM = "(() => { const v = gc.mode.view; return { d: +v.camera.position.distanceTo(v.controls.target).toFixed(2), p: v.camera.position.toArray().map((x) => +x.toFixed(2)) }; })()"
# every control a finger has to hit, measured
SIZES = """(() => { const out = []; for (const e of document.querySelectorAll('#sp-hud button, #sp-hud .sp-row, #sp-hud input, .thb button, #modal button, #sp-brief button')) {
  if (e.offsetParent === null) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
  const label = (e.innerText || e.getAttribute('aria-label') || e.id || e.className || '').trim().replace(/\\s+/g, ' ').slice(0, 28); out.push({ label, w: Math.round(r.width), h: Math.round(r.height), where: (e.closest('[id]') || {}).id || '' }); } return out; })()"""


def run(pw, W, H, which):
    br = pw.chromium.launch(executable_path=CH, args=ARGS, headless=True)
    ctx = br.new_context(viewport={'width': W, 'height': H}, has_touch=True)
    pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg); errs = []; R = {}; small = {}
    pg.on('pageerror', lambda e: errs.append(str(e)))
    def tap(x, y): pg.touchscreen.tap(x, y); pg.wait_for_timeout(180)
    def tapsel(sel):
        L = pg.locator(sel).first
        if not L.count(): return False
        b = L.bounding_box();
        if not b: return False
        tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); return True
    def touchpath(pts, hold=0):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': pts[0][0], 'y': pts[0][1]}]})
        if hold: pg.wait_for_timeout(hold)
        for x, y in pts[1:]: cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y}]}); pg.wait_for_timeout(16)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(200)
    def line(x0, y0, x1, y1, n=14): return [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n + 1)]
    def pinch(cx, cy, d0, d1, n=14):
        P = lambda d: [{'x': cx - d / 2, 'y': cy, 'id': 1}, {'x': cx + d / 2, 'y': cy, 'id': 2}]
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': P(d0)})
        for k in range(1, n + 1): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': P(d0 + (d1 - d0) * k / n)}); pg.wait_for_timeout(16)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(250)
    def note(key, ok, extra=''): R[key] = ('yes' if ok else 'NO') + (f' ({extra})' if extra else '') + '  [sel: ' + pg.evaluate(SEL) + ']'
    def measure(stage):
        for s in pg.evaluate(SIZES):
            if min(s['w'], s['h']) < 40: small[f"{s['where']}: {s['label']}"] = f"{s['w']}x{s['h']} ({stage})"
    pg.goto(BASE + '/?seed=13'); pg.wait_for_timeout(400); pg.evaluate("localStorage.clear(); localStorage.setItem('ofgc.space.first', '1')"); pg.reload(); pg.wait_for_timeout(700)     # (the first fight seen: test/space_first.py has it)
    R['a touch screen (any-pointer: coarse)'] = str(pg.evaluate("matchMedia('(any-pointer: coarse)').matches"))
    note('PLAY tab', tapsel('#t-tabs [data-tab=play]')); pg.wait_for_timeout(250)
    note('fleet battle card', tapsel('#t-page .gcard[data-g=space]')); pg.wait_for_selector('.sp-setup', timeout=10000); pg.wait_for_timeout(300)
    for s in pg.evaluate("[...document.querySelectorAll('.sp-setup button')].map((e) => { const r = e.getBoundingClientRect(); return { label: e.innerText.trim().split('\\n')[0].slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; })"):
        if min(s['w'], s['h']) < 40: small[f"setup: {s['label']}"] = f"{s['w']}x{s['h']}"
    if which == 'medium':
        tapsel('.sp-setup [data-g=kind][data-k=fleet]'); tapsel('.sp-setup [data-g=enemy][data-k=foundry]'); tapsel('.sp-setup [data-g=size][data-k=medium]'); tapsel('.sp-setup [data-g=mix][data-k=balanced]')
    note('setup choices and FIGHT', tapsel('.sp-setup [data-g=go]'))
    pg.wait_for_function(READY, timeout=120000)
    pg.wait_for_function("!document.getElementById('sp-brief').classList.contains('hidden')", timeout=90000); pg.wait_for_timeout(500)     # (GC 0.99.13: the briefing once the fleets are in, however slow the machine)
    measure('briefing'); pg.screenshot(path=os.path.join(OUT, f'{which}_{W}_1_briefing.png'))
    note('BEGIN (the briefing)', tapsel('#sp-brief [data-sp=begin]')); pg.wait_for_timeout(300)
    note('pause (top bar)', tapsel('#th-pause') and pg.evaluate("document.getElementById('th-stage').classList.contains('paused')"))
    # select one, then a box
    ours = pg.evaluate(SHIPXY + "('a')")
    if not ours: tapsel('#sp-orders [data-sp=all]'); pg.evaluate("gc.mode.view.focus(gc.mode.battle.ships.filter((s) => s.side === 'a').map((s) => s.id), true)"); pg.wait_for_timeout(600); ours = pg.evaluate(SHIPXY + "('a')")
    if ours:
        tap(ours[0]['x'], ours[0]['y']); note('select one ship (tap)', pg.evaluate(SEL).startswith(('1 SELECTED',)) or 'SELECTED' not in pg.evaluate(SEL) and pg.evaluate(SEL) != 'NO SHIPS SELECTED', pg.evaluate(SEL))
        xs = [q['x'] for q in ours]; ys = [q['y'] for q in ours]
        touchpath(line(min(xs) - 40, min(ys) - 40, max(xs) + 40, max(ys) + 40), hold=480)
        sel = pg.evaluate(SEL); note('box select (hold, then drag)', 'SELECTED' in sel and not sel.startswith('1 '), sel)
    else: note('select one ship (tap)', False, 'none of ours on screen'); note('box select (hold, then drag)', False)
    measure('ships selected'); pg.screenshot(path=os.path.join(OUT, f'{which}_{W}_2_selected.png'))
    # stance, formation, ability
    note('stance (CLOSE)', tapsel('#sp-orders [data-st=close]') and pg.evaluate("gc.mode.battle.ships.filter((s) => s.side === 'a' && !s.dead).some((s) => s.stance === 'close')"))
    note('formation (WEDGE)', tapsel('#sp-orders [data-fm=wedge]'))
    ab = pg.evaluate("(document.querySelector('#sp-orders [data-ab]:not([disabled])') || {}).dataset?.ab")
    note('ability (round button)', bool(ab) and tapsel(f'#sp-orders [data-ab={ab}]') and pg.evaluate(f"gc.mode.battle.ships.some((s) => s.side === 'a' && s.ability.key === '{ab}' && (s.ability.cd > 0 || s.ability.on > 0))"), ab or 'none ready')
    # attack, then a part
    foes = pg.evaluate(SHIPXY + "('b')")
    if not foes: pg.evaluate("gc.mode.view.focus(gc.mode.battle.ships.filter((s) => s.side === 'b').map((s) => s.id), true)"); pg.wait_for_timeout(700); foes = pg.evaluate(SHIPXY + "('b')")
    if foes:
        tapsel('#sp-orders [data-sp=all]') if pg.evaluate(SEL) == 'NO SHIPS SELECTED' else None
        tap(foes[0]['x'], foes[0]['y'])
        note('attack (tap an enemy)', pg.evaluate(f"gc.mode.battle.ships.some((s) => s.side === 'a' && s.order && s.order.k === 'attack' && s.order.target === {foes[0]['id']})"))
        pg.wait_for_timeout(400)
        kinds = pg.evaluate("[...document.querySelectorAll('#sp-target [data-kind]:not([disabled])')].map((e) => e.dataset.kind)")
        measure('target panel'); pg.screenshot(path=os.path.join(OUT, f'{which}_{W}_4_target.png'))
        if kinds:
            tapsel(f'#sp-target [data-kind={kinds[0]}]')
            note('aim at a part (the target panel)', pg.evaluate(f"gc.mode.battle.ships.some((s) => s.side === 'a' && s.order && s.order.k === 'attack' && s.order.part != null && s.order.part >= 0)"), kinds[0])
        else: note('aim at a part (the target panel)', False, 'no part buttons')
        note('close the target panel (x)', tapsel('#sp-target [data-sp=untarget]') and pg.evaluate("document.getElementById('sp-target').classList.contains('hidden')"))
    else: note('attack (tap an enemy)', False, 'none on screen')
    # move with height
    note('MOVE', tapsel('#sp-orders [data-sp=move]') and pg.evaluate("!document.getElementById('sp-height').classList.contains('hidden')"))
    tap(W * 0.5, H * 0.45)
    hv = pg.locator('#sp-hval').bounding_box()
    if hv: touchpath(line(hv['x'] + hv['width'] / 2, hv['y'] + hv['height'] / 2, hv['x'] + hv['width'] / 2, hv['y'] + hv['height'] * 0.12, 12))     # (the slider stands upright: up is higher)
    hval = pg.evaluate("document.getElementById('sp-hval').value"); measure('move tool')
    pg.screenshot(path=os.path.join(OUT, f'{which}_{W}_3_move.png'))
    note('GO', tapsel('#sp-height [data-sp=go]'))
    mv = pg.evaluate("gc.mode.battle.ships.filter((s) => s.side === 'a' && !s.dead && s.order && s.order.k === 'move').map((s) => Math.round(s.order.to[1]))")
    note('move with height (the slider, then GO)', len(mv) > 0 and any(abs(y) > 100 for y in mv), f'height {hval}, orders {mv[:3]}')
    # the camera: a finger turns it, two zoom
    c0 = pg.evaluate(CAM); touchpath(line(W * 0.62, H * 0.3, W * 0.75, H * 0.36)); c1 = pg.evaluate(CAM)
    note('turn the camera (one finger)', c0['p'] != c1['p'] and pg.evaluate(SEL) != 'NO SHIPS SELECTED', f"{c0['p']} -> {c1['p']}")
    pinch(W * 0.6, H * 0.4, 120, 360); c2 = pg.evaluate(CAM)
    note('zoom (two fingers)', abs(c2['d'] - c1['d']) > 0.5, f"{c1['d']} -> {c2['d']}")
    note('unpause', tapsel('#th-pause') and not pg.evaluate("document.getElementById('th-stage').classList.contains('paused')"))
    note('speed', tapsel('#th-speed'))
    pg.wait_for_timeout(1500); measure('in play'); pg.screenshot(path=os.path.join(OUT, f'{which}_{W}_5_play.png'))
    # to the end: the debrief, by touch
    pg.evaluate("(() => { const b = gc.mode.battle; for (const s of b.ships) if (s.side === 'b' && !s.dead) { s.hull = 0; s.dead = true; } b.step(1/30); })()")
    pg.wait_for_timeout(5500); measure('debrief'); pg.screenshot(path=os.path.join(OUT, f'{which}_{W}_6_debrief.png'))
    btn = 'next' if which == 'set' else 'again'
    note('debrief button (NEXT / FIGHT AGAIN)', tapsel(f'#modal [data-x={btn}]'))
    if btn == 'next': pg.wait_for_function(READY + " && gc.mode.battle.t < 1 && !gc.mode.battle.over", timeout=120000); pg.wait_for_timeout(1500); note('the next battle opens', True)
    br.close()
    return R, small, errs


with sync_playwright() as pw:
    bad = []
    for (W, H), which in (((1366, 768), 'set'), ((1920, 1080), 'medium')):
        R, small, errs = run(pw, W, H, which)
        print(f'== {which} {W}x{H}'); [print('  ', k, ':', v) for k, v in R.items()]
        bad += [f'{which} {W}x{H}: {k}: {v}' for k, v in R.items() if v.startswith('NO')] + [f'{which} {W}x{H}: too small: {k} {v}' for k, v in small.items()] + [f'{which} {W}x{H}: page error {e}' for e in errs]
    assert not bad, 'the fleet battle by touch: ' + '; '.join(bad[:8])
    print('space touch OK')

# (GC 0.99.13) The fleet battle's controls, the standard every game shares (docs/FEEDBACK.md), played: python3 test/space_controls.py
# (needs the game served: BASE, default http://localhost:8080; CHROME: the browser). W A S D move the view (easing in and out, as fast as it is far), the arrows too; 1 uses
# the first ability, ctrl+2 / shift+2 a group; F focuses (no lurch: the camera's steps rise and fall smoothly) and follows the
# ships as they move until a key moves the view. Real GPU, muted.
import os, sys, json, math
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080').rstrip('/'); CH = os.environ.get('CHROME', '/usr/bin/google-chrome')
SETUP = {'enemy': 'foundry', 'size': 'medium', 'level': 'normal', 'mix': 'balanced', 'world': 'random', 'orbit': 'day', 'station': 'large', 'kind': 'fleet'}
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok: bad.append(what)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CH, args=['--mute-audio', '--no-sandbox', '--use-gl=angle', '--use-angle=' + os.environ.get('ANGLE', 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], headless=True); errs = []
    pg = br.new_page(viewport={'width': 1600, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '/?seed=7'); pg.wait_for_timeout(400); pg.evaluate('localStorage.clear()')
    pg.evaluate(f"localStorage.setItem('ofgc.space.setup', {json.dumps(json.dumps(SETUP))})"); pg.reload(); pg.wait_for_timeout(800)
    pg.click('#t-tabs [data-tab=play]'); pg.wait_for_timeout(250); pg.click('#t-page .gcard[data-g=space]'); pg.wait_for_selector('.sp-setup', timeout=20000); pg.wait_for_timeout(300)
    pg.click('.sp-setup [data-g=kind][data-k=fleet]'); pg.wait_for_timeout(100); pg.click('.sp-setup [data-g=go]')
    pg.wait_for_function("gc.state === 'space' && document.getElementById('trans').hidden && gc.mode.battle", timeout=240000); pg.wait_for_timeout(6500)
    T = lambda: pg.evaluate("(() => { const t = gc.mode.view.controls.target; return [t.x, t.y, t.z, gc.mode.view.camera.position.distanceTo(t)]; })()")
    pg.mouse.move(800, 300)
    # W A S D, at two zooms: the view moves, and as fast as it is far
    for zoom in (1.0, 3.0):
        pg.evaluate(f"(() => {{ const v = gc.mode.view, t = v.controls.target, d = v.camera.position.clone().sub(t).normalize().multiplyScalar({zoom} * 400); v.camera.position.copy(t).add(d); v.controls.update(); }})()")
        pg.wait_for_timeout(300); a = T(); pg.keyboard.down('d'); pg.wait_for_timeout(1000); pg.keyboard.up('d'); b0 = T(); pg.wait_for_timeout(600); b = T()
        moved = math.dist(a[:3], b0[:3]); coast = math.dist(b0[:3], b[:3])
        print(f'zoom {zoom}: D held 1 s moved {moved:.1f} at {a[3]:.0f} away; after letting go it coasted {coast:.1f}')
        check(moved > 0.4 * a[3] * 0.9 and moved < 1.2 * a[3] * 0.9, f'D moves the view about as far as it is away a second (zoom {zoom})')
        check(coast < 0.3 * moved, f'letting go stops it soon, no lurch on (zoom {zoom})')     # (at a few frames a second the easing is done in one)
    for key in ('w', 's', 'a', 'ArrowLeft', 'ArrowUp'):
        a = T(); pg.keyboard.down(key); pg.wait_for_timeout(400); pg.keyboard.up(key); pg.wait_for_timeout(400); b = T()
        check(math.dist(a[:3], b[:3]) > 5, f'{key} moves the view')
    # the first ability on 1 (a ship with one selected), groups on ctrl / shift and a number
    pg.evaluate("(() => { const b = gc.mode.battle; const s = b.ships.find((x) => x.side === 'a' && !x.dead && x.ability && x.ability.key); window.__ab = s.id; })()")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    pg.evaluate("document.querySelector(`#sp-fleet [data-ship='${__ab}']`).click()"); pg.wait_for_timeout(200)
    if pg.evaluate("!!document.getElementById('th-stage').classList.contains('paused')"): pg.keyboard.press('Space'); pg.wait_for_timeout(400)
    pg.keyboard.press('1'); pg.wait_for_timeout(300)
    check(pg.evaluate("(() => { const s = gc.mode.battle.get(__ab); return s.ability.cd > 0 || s.ability.on > 0; })()"), '1 uses the selected ship\'s first ability')
    pg.keyboard.press('Control+2'); pg.wait_for_timeout(150); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check(pg.evaluate("document.querySelectorAll('#sp-fleet .sp-row.on').length") == 0, 'Esc clears the selection')
    pg.keyboard.press('Shift+2'); pg.wait_for_timeout(200)
    check(pg.evaluate("document.querySelectorAll('#sp-fleet .sp-row.on').length") >= 1, 'shift and 2 picks group 2 again')
    # F: focus, no lurch (the camera's steps through the move rise and fall), then it follows the ships
    pg.evaluate("(() => { const v = gc.mode.view, st = (window.__st = []); let n = 0; const tick = () => { const t = v.controls.target; st.push([t.x, t.y, t.z]); if (n++ < 40) requestAnimationFrame(tick); }; requestAnimationFrame(tick); })()")
    pg.keyboard.press('f'); pg.wait_for_timeout(1200)
    st = pg.evaluate('__st'); steps = [math.dist(st[i], st[i + 1]) for i in range(len(st) - 1)]; big = max(steps) if steps else 0
    tail = [s for s in steps[-8:]]
    print('focus steps:', [round(x, 1) for x in steps[:28]])
    rem = [math.dist(p, st[-1]) for p in st]     # (how far each frame is from where the focus ends: it only ever gets nearer)
    check(big > 0 and all(rem[i + 1] <= rem[i] + 0.5 for i in range(len(rem) - 1)), 'the focus closes in on its point every frame, never back (no lurch)')
    check(pg.evaluate("!!gc.mode.view.follow"), 'F follows the ships')
    c0 = T(); pg.wait_for_timeout(3000); c1 = T()
    gap = pg.evaluate("(() => { const v = gc.mode.view, l = gc.mode.battle.ships.filter((s) => v.follow && v.follow.includes(s.id) && !s.dead); const c = v._centre(l); return c.distanceTo(v.controls.target); })()")
    print(f'following: the view moved {math.dist(c0[:3], c1[:3]):.1f} in 3 s, {gap:.1f} from the ships\' middle')
    check(gap < 25, 'the view keeps the followed ships in the middle as they move')
    pg.keyboard.down('w'); pg.wait_for_timeout(200); pg.keyboard.up('w'); pg.wait_for_timeout(100)
    check(not pg.evaluate("!!gc.mode.view.follow"), 'moving the view by a key stops following')
    print('page errors:', errs[:3]); check(not errs, 'no page errors')
    br.close()
if bad: raise SystemExit('controls: ' + '; '.join(bad))
print('space controls OK')

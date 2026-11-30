# (GC 0.99.7) Puts the Talon's and the Molt's sizes and part positions, as built (tools/blender/space_enemies.py writes them to
# <root>/renders/space/_cfg_enemies.json), into js/space/config.js: each ship's L, W, H and the f r u of each of its parts, in
# order, keeping everything else. Run after a build:  python tools/blender/enemy_cfg.py <root>
import json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.expanduser('~'), 'Documents', 'GalacticCommandAssets')
cfg = json.load(open(os.path.join(root, 'renders', 'space', '_cfg_enemies.json')))
p = os.path.join(REPO, 'js', 'space', 'config.js'); src = open(p, encoding='utf-8').read()
num = lambda v: ('%g' % v) if v != 0 else '0'
for key, c in cfg.items():
    m = re.search(r"\n  %s:\s*\{" % key, src); assert m, key
    end = src.index('role:', m.end()); body = src[m.end():end]
    body = re.sub(r"\bL: [\d.]+, W: [\d.]+, H: [\d.]+", 'L: %d, W: %d, H: %d' % (c['L'], c['W'], c['H']), body, count=1)
    parts = iter(c['parts'])
    def one(mm):
        f, r, u = next(parts); return "P('%s', %s, %s, %s, %s)" % (mm.group(1), mm.group(2), num(f), num(r), num(u))
    body = re.sub(r"P\('(\w+)',\s*([\d.]+),\s*-?[\d.]+,\s*-?[\d.]+,\s*-?[\d.]+\)", one, body)
    src = src[:m.end()] + body + src[end:]
    print('%-16s L %d W %d H %d  %d parts' % (key, c['L'], c['W'], c['H'], len(c['parts'])))
open(p, 'w', encoding='utf-8').write(src)

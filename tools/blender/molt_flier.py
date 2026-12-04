# THE MOLT'S FLIER (GC 0.99.13): the ground fight's Molt strains had no flier for want of a model (the hub, 1 December 2026). Run
# straight after molt.py in the same session (it uses its colours and helpers), or headless (it never touches a scene of yours):
#   "E:\SteamLibrary\steamapps\common\Blender\blender.exe" -b --factory-startup --python tools/blender/molt_flier.py -- --root <folder>
#   (it execs gc_kit.py and molt.py first, building there; --copy also writes assets/models/molt_flier.json)
# Direction E, "the thorn", as the rest of the Molt: grown, not built. A twisted spindle of wet dark chitin, spiral grooves with the
# sickly light down them, thorns raked back, a growth of sacs on one flank only, bone at the business end (a ram of a stinger under
# its skull, bone hooks at its wrists), frayed tendrils trailing from a long tail. It flies on two pairs of membrane wings strung on
# lit chitin spars, thorns along their leading edges: StarCraft's flying swarm, the Molt's way.
# To the ground session's spec (ground.md, "the Molt flier the ground fight will load"): a light Molt that flies, in metres: a body
# about 1.6 m from stinger to tail, about 3 m across its wings; fit is its longest side. THE FRAMES:
#   stand    hovering: wings level, legs tucked (its lowest point at z = 0, the body's middle over the origin: the game lifts it)
#   w0..w7   one wing beat, down and up, looping (the fore pair leading the hind, the tail swaying)
#   atk      the dive: nose down, wings swept back, its jaws open, the stinger thrust forward
#   dead     fallen on its side, wings crumpled (the kit's dead())
#   perch    (more) landed on its four legs, wings folded back along its body
# Faces -Y, Z up, as every creature. Built at 1.46 times its size and scaled down at the root (the same shapes as drawn first).
import bpy, math, os, sys, shutil
try: HERE = os.path.dirname(os.path.abspath(__file__))
except NameError: HERE = None
if not HERE or not os.path.exists(os.path.join(HERE, 'gc_kit.py')):
    for _i, _a in enumerate(sys.argv):
        if _a == '--python' and _i + 1 < len(sys.argv): HERE = os.path.dirname(os.path.abspath(sys.argv[_i + 1]))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def _arg(name, default=None): return ARGS[ARGS.index(name) + 1] if name in ARGS and ARGS.index(name) + 1 < len(ARGS) else default
if HERE and os.path.exists(os.path.join(HERE, 'gc_kit.py')) and 'thorns_on' not in globals():      # headless: the kit, then molt.py
    exec(open(os.path.join(HERE, 'gc_kit.py'), encoding='utf-8').read())
    if _arg('--root'): ROOT = _arg('--root')
    for _d in ('export', 'renders'): os.makedirs(os.path.join(ROOT, _d), exist_ok=True)
    exec(open(os.path.join(HERE, 'molt.py'), encoding='utf-8').read())
membrane = mat('molt_membrane', '#5e4a2e', rough=0.45); membrane_d = mat('molt_membrane_dark', '#3a2c1c', rough=0.45)

PRE = 'fl_'; CUR = coll('molt_flier'); SCALE = 0.687
root = joint('root'); body = joint('body', (0, 0, 0.6), root)
# the thorax: a twisted spindle, a dark plate over its back, its grooves lit
TH = [((0, -0.42, 0.0), 0.07, 0.06), ((0, -0.3, 0.02), 0.15, 0.12), ((0, -0.1, 0.04), 0.19, 0.15), ((0, 0.1, 0.03), 0.16, 0.13), ((0, 0.22, 0.01), 0.09, 0.08)]
loft('fl_thorax', TH, sides=12, m=chitin, parent=body, rough=0.05, seed=7)
loft('fl_plate', [((0, -0.3, 0.1), 0.1, 0.04), ((0, -0.08, 0.17), 0.14, 0.05), ((0, 0.14, 0.12), 0.08, 0.03)], sides=8, m=chitin_d, parent=body)
for k in range(3): groove('fl_tg%d' % k, TH, 0.1, 0.9, 0.3 + k * 2.09, 0.6, body, n=14, r=0.004)
thorns_on('fl_t', TH, body, ((0.35, 1.57), (0.55, 1.2), (0.55, 1.95), (0.75, 1.57)), 0.11, 0.016, seed=21)
blob('fl_waist', 0.06, (1, 1.2, 0.9), (0, 0.22, 0.01), sub=1, m=flesh_d, parent=body)
# the head: a narrow skull, eyes in clusters, a bone stinger thrust forward under it (the ram), bone mandibles, feelers raked back
head = joint('head', (0, -0.42, 0.0), body)
SK = [((0, 0.04, 0.0), 0.07, 0.06), ((0, -0.08, 0.01), 0.11, 0.09), ((0, -0.2, -0.02), 0.07, 0.05), ((0, -0.27, -0.04), 0.02, 0.02)]
loft('fl_skull', SK, sides=9, m=chitin_d, parent=head)
groove('fl_sg', SK, 0.1, 0.8, 1.2, 0.4, head, n=8, r=0.003)
eyes('fl_', (0.07, -0.1, 0.05), 0.75, head)
loft('fl_stinger', [((0, -0.16, -0.06), 0.035, 0.03), ((0, -0.34, -0.09), 0.022, 0.02), ((0, -0.52, -0.1), 0.004, 0.004)], sides=6, m=bone, parent=head)
loft('fl_stingglow', [((0, -0.2, -0.04), 0.006, 0.006), ((0, -0.36, -0.07), 0.005, 0.005)], sides=4, m=groove_m, parent=head)
jaw = joint('jaw', (0, -0.16, -0.03), head)      # the mandibles, opened in the dive
for s in (1, -1):
    spike('fl_mand', (s * 0.05, -0.01, 0.0), (s * 0.035, -0.14, -0.04), 0.02, sides=4, m=bone_d, parent=jaw)
for s in (1, -1):
    spike('fl_feeler', (s * 0.035, -0.12, 0.07), (s * 0.22, 0.18, 0.3), 0.009, sides=4, m=brown, parent=head)
# the tail: a long abdomen in two joints, spiral grooves round it, thorns raked down it, the sacs on its left flank, tendrils trailing
tail0 = joint('tail0', (0, 0.22, 0.01), body)
AB = [((0, 0.0, 0.0), 0.09, 0.08), ((0, 0.18, 0.03), 0.14, 0.12), ((0, 0.42, 0.04), 0.12, 0.1), ((0, 0.62, 0.02), 0.08, 0.07)]
loft('fl_abdomen', AB, sides=10, m=chitin, parent=tail0, rough=0.06, seed=8)
for k in range(2): groove('fl_ag%d' % k, AB, 0.05, 0.95, 0.4 + k * 3.14, 1.1, tail0, n=18, r=0.004)
thorns_on('fl_a', AB, tail0, ((0.3, 1.57), (0.5, 2.2), (0.5, 0.9), (0.72, 1.57)), 0.1, 0.016, seed=22)
sacs('fl_', AB, tail0, 0.38, 0.15, 2, 0.06, seed=23)     # on its left flank
tail1 = joint('tail1', (0, 0.62, 0.02), tail0)
TL = [((0, 0.0, 0.0), 0.07, 0.06), ((0, 0.2, 0.02), 0.05, 0.045), ((0, 0.4, 0.03), 0.03, 0.028), ((0, 0.55, 0.02), 0.012, 0.012)]
loft('fl_tail', TL, sides=8, m=chitin_d, parent=tail1, rough=0.05, seed=9)
groove('fl_lg', TL, 0.05, 0.9, 1.0, 0.9, tail1, n=12, r=0.003)
for k, u in enumerate((0.25, 0.55)): thorn('fl_tailthorn%d' % k, surf(TL, u, 1.57), (0, 0, 1), 0.08, 0.012, tail1, m=bone_d)
tendrils('fl_', (0, 0.55, 0.02), tail1, 4, 0.32, 0.01, seed=24, droop=0.15, spread=2.0)
# four slender legs under the thorax, bone claws to perch on
for i, (y, rz) in enumerate(((-0.22, -0.5), (0.0, 0.3))):
    mleg(str(i), body, (0.11, y, -0.06), rz, 0.18, 0.06, 0.62 - 0.06 + 0.06, 0.026, reach2=0.7, tk=0.7)
# the wings: two pairs, each a membrane strung behind a lit chitin spar, ribs fanning back from it, thorns along its leading edge
def wing(tag, at, span, chord, sweep, lift, m_web):
    w = joint('wing%s.L' % tag, at, body)
    tip = (span, sweep, lift)
    loft('fl_spar%s.L' % tag, [((0, 0, 0), 0.03, 0.03), ((span * 0.35, sweep * 0.2, lift * 0.5), 0.024, 0.024), ((span * 0.75, sweep * 0.6, lift * 0.9), 0.014, 0.014), (tip, 0.004, 0.004)], sides=6, m=[chitin_d, chitin], seg_mats=[0, 1, 0], parent=w)
    loft('fl_sparglow%s.L' % tag, [((0, 0.0, 0.026), 0.004, 0.004), ((span * 0.35, sweep * 0.2, lift * 0.5 + 0.02), 0.005, 0.005), ((span * 0.7, sweep * 0.55, lift * 0.85 + 0.012), 0.003, 0.003)], sides=4, m=groove_m, parent=w)
    # the web: a blade behind the spar, widest a third of the way out, frayed to a point at the tip
    secs = []
    for t, c in ((0.0, 0.85), (0.2, 1.0), (0.45, 0.9), (0.7, 0.62), (0.9, 0.3), (1.0, 0.04)):
        secs.append(((span * t, sweep * t + chord * c * 0.5, lift * t - 0.01), chord * c * 0.5, 0.006))
    loft('fl_web%s.L' % tag, secs, sides=4, m=m_web, parent=w)
    for k, t in enumerate((0.25, 0.5, 0.75)):      # ribs fanning back across the web
        p = (span * t, sweep * t, lift * t); q = (span * t * 0.92, sweep * t + chord * (0.95 - 0.5 * t), lift * t - 0.012)
        loft('fl_rib%s%d.L' % (tag, k), [(p, 0.009, 0.009), (q, 0.003, 0.003)], sides=4, m=chitin_d, parent=w)
    for k, t in enumerate((0.2, 0.45, 0.7)):      # thorns raked back off the leading edge
        thorn('fl_wingthorn%s%d.L' % (tag, k), (span * t, sweep * t - 0.015, lift * t + 0.01), (0.2, -0.3, 1), 0.07, 0.01, w, m=bone_d if k == 1 else chitin_d)
    spike('fl_hook%s.L' % tag, (span * 0.33, sweep * 0.33 - 0.02, lift * 0.33), (span * 0.33 + 0.03, sweep * 0.33 - 0.12, lift * 0.33 + 0.02), 0.012, sides=4, m=bone, parent=w)
    mirror_x(w); return w
wing('', (0.12, -0.16, 0.12), 2.0, 0.7, 0.3, 0.16, membrane)         # the fore pair, the bigger
wing('2', (0.1, 0.08, 0.1), 1.45, 0.52, 0.55, 0.05, membrane_d)       # the hind pair
root.scale = (SCALE, SCALE, SCALE)
rest(root)

def legs_up():      # in the air: the legs folded up under the body
    for i in range(2):
        for s, sd in ((1, 'L'), (-1, 'R')): turn('hip%d.%s' % (i, sd), y=-s * 1.0, z=s * 0.3 * (1 if i else -1)); turn('knee%d.%s' % (i, sd), x=0.9)
def wings(a, b, sweep=0.0, sweep2=0.0):     # a, b: the fore and hind pairs' beat (+ up); sweep: back
    for s, sd in ((1, 'L'), (-1, 'R')):
        turn('wing.' + sd, y=-s * a, z=s * sweep); turn('wing2.' + sd, y=-s * b, z=s * sweep2)
def fl_fly(ph):
    zero(J('root')); legs_up(); wings(0.75 * math.sin(ph), 0.65 * math.sin(ph - 0.7))
    shift('body', z=-0.03 * math.sin(ph)); turn('tail0', z=0.07 * math.sin(ph * 0.5), x=0.05 * math.sin(ph)); turn('tail1', z=0.12 * math.sin(ph * 0.5 - 0.6), x=0.08 * math.sin(ph - 0.5))
def fl_stand():
    zero(J('root')); wings(-0.25, -0.3, 1.15, 1.35); turn('tail0', x=-0.08); turn('tail1', x=-0.12)
def fl_atk():
    zero(J('root')); legs_up(); turn('body', x=-0.35); wings(0.35, 0.3, 0.75, 0.9); turn('head', x=0.15); turn('tail0', x=0.25); turn('tail1', x=0.3)
    turn('jaw', x=0.45)
def fl_hover(): zero(J('root')); legs_up(); wings(0.1, 0.05, 0.1, 0.18); turn('tail1', x=0.05)
def low():
    bpy.context.view_layer.update(); return min((o.matrix_world @ v.co).z for o in CUR.all_objects if o.type == 'MESH' for v in o.data.vertices)
fl_hover(); LIFT = low()      # (the hover's lowest point goes to z = 0; every frame keeps the body at that height)
def lifted(f):
    def g(): f(); J('root').location.z = -LIFT
    return g
F = {'stand': lifted(fl_hover), 'atk': lifted(fl_atk)}
for i in range(8): F['w%d' % i] = lifted(lambda i=i: fl_fly(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=13); F['perch'] = fl_stand      # (perched: its claws on the ground as built)
F['stand'](); FIT = 0.0
pts = [o.matrix_world @ v.co for o in CUR.all_objects if o.type == 'MESH' for v in o.data.vertices]
FIT = round(max(max(p[k] for p in pts) - min(p[k] for p in pts) for k in range(3)), 3)      # its longest side, hovering, in metres
OUT['molt_flier'] = export('molt_flier', CUR, F, {'fit': FIT}); print('MOLT_FLIER', OUT['molt_flier'], 'fit', FIT)
if '--copy' in ARGS and HERE:
    shutil.copy(OUT['molt_flier']['path'], os.path.join(os.path.dirname(os.path.dirname(HERE)), 'assets', 'models', 'molt_flier.json'))

# pictures: in the air (a beat's top and its bottom), perched, from above, and beside the Skitter for its size
if '--norender' not in ARGS:
    for o in bpy.data.objects:
        if o.parent is None and o.type == 'EMPTY' and o is not root: o.location = (0, 80, 0)      # (molt.py's own, out of the way)
    root.location = (0, 0, 0)
    PICS = []
    for nm, pose, kw in (('molt_flier_front', F['stand'], dict(dist=5.0, target=(0, 0.0, 0.35), az=180, el=8)),
                         ('molt_flier_above', F['w2'], dict(dist=5.5, target=(0, 0.1, 0.3), az=20, el=55)),
                         ('molt_flier_beat', F['w6'], dict(dist=5.0, target=(0, 0.2, 0.4), az=35, el=18)),
                         ('molt_flier_dive', F['atk'], dict(dist=4.6, target=(0, 0.1, 0.4), az=70, el=10)),
                         ('molt_flier_perched', fl_stand, dict(dist=4.0, target=(0, 0.2, 0.35), az=30, el=18))):
        pose(); bpy.context.view_layer.update(); PICS.append(shot(nm, res=(900, 620), **kw))
    F['w1'](); R1.location = (2.2, 0, 0); root.location = (-0.6, 0, 0)
    PICS.append(lineup('molt_flier_scale', [root, R1], [3.2, 0], [SCALE, 1.0], dist=9.0, target=(1.3, 0.3, 0.6), az=20, el=12, res=(1100, 600)))
    print('MOLT_FLIER pictures', PICS)

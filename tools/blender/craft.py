# THE ENEMY'S CRAFT (GC 0.50): what brings their reinforcements down. Run in Blender after gc_kit.py:
#   exec(open(ROOT + r'\gc_kit.py').read()); exec(open(ROOT + r'\scripts\craft.py').read())
#   drop_foundry   the Foundry's dropship: black slab blocks on a girder spine, a sensor block for a nose, the reactor bare
#                  at the back under radiator banks, four engines on girder arms, the troop bay hung under it
#   drop_talon     the Talon's warp barge: a little ship of theirs, a bronze hull riding on the back of a crescent blade, horns
#                  forward, the beam lance down its bow, and the relic core that sends its riders down slung under its keel
# Both face -Y (the game's forward) and are sized by the game (fitted to their longest side). They wear their faction's
# own colours (the same material names as its creatures). Two frames each:
#   stand   under way: the Foundry's engines swung back to push, its doors shut; the barge's claws closed on its core
#   hover   over the drop: engines straight down and the bay doors lifted; the claws spread and the core bared
import math
from mathutils import Vector
R = math.radians; TAU = math.pi * 2
wipe()
# the Foundry in direction E (the same materials as its troops, tools/blender/foundry.py)
slab = mat('fd_slab', '#19140f', metal=0.25, rough=0.7); slab_hi = mat('fd_slab_hi', '#2b231d', metal=0.25, rough=0.68); girder = mat('fd_girder', '#2f2a28', metal=0.5, rough=0.6)
plate = mat('fd_iron_plate', '#86321f', metal=0.3, rough=0.6); seam = mat('fd_seam', '#0b0807', rough=0.9); rust = mat('fd_rust', '#4c2716', rough=0.95); rivet_m = mat('fd_rivet', '#bb7352', metal=0.5, rough=0.5)
vent = mat('fd_vent_hot', '#ff7a3d', emit=4.0); rad = mat('fd_radiator_glow', '#e0561f', emit=2.4); amber = mat('fd_amber_lamp', '#ffb040', emit=3.5); black = mat('fd_black', '#17171b', metal=0.3)
Q = math.pi / 4
# the Talon in direction C, "the crescent" (the same materials as its troops, tools/blender/talon.py)
bronze = mat('tk_bronze', '#7a5c36', rough=0.46, metal=0.35); bronze_hi = mat('tk_bronze_hi', '#b38d55', rough=0.36, metal=0.4); bronze_d = mat('tk_bronze_d', '#4d3923', rough=0.52, metal=0.35)
verd = mat('tk_verdigris', '#4b5f55', rough=0.88, metal=0.1); tpatch = mat('tk_patch', '#55504a', rough=0.6, metal=0.35); tpatch_d = mat('tk_patch_d', '#302c28', rough=0.65, metal=0.3)
tseam = mat('tk_seam', '#15110d', rough=0.85, metal=0.2); cloth_r = mat('tk_cloth_red', '#5a2a1f', rough=0.95)
tshield = mat('tk_shield_glow', '#9a62ff', emit=1.7); tbeam = mat('tk_beam_glow', '#dcc8ff', emit=7.0); tvane = mat('tk_vane_glow', '#7d4fd8', emit=1.1)
trad = mat('tk_radiator_glow', '#5a2010', emit=1.0); tdrive = mat('tk_drive_glow', '#e6dcff', emit=4.0)
T_MATS = [bronze, bronze_hi, bronze_d, tpatch, verd, trad, tpatch_d]; T_SHIELD, T_BEAM = tshield, tbeam

MADE = []
def start(name, pre):
    global CUR, PRE
    CUR = coll(name); PRE = pre; MADE.append(name); return joint('root')
def yl(name, secs, sides=8, m=None, parent=None):
    """A hull skinned along Y (nose at the low end). secs: [(y, half-width, half-height, z)]."""
    return loft(name, [((0, s[0], s[3]), s[1], s[2]) for s in secs], sides=sides, m=m, parent=parent)

# ---------------------------------------------------------------- the Foundry's dropship
# (direction E, as its ships and troops: docs/ASSETS.md) A girder spine nose to tail with black slab blocks hung on it, the
# heaviest at the front and red iron only as plates; a sensor block for a nose, its lenses amber (no windows, no crew); the
# reactor bare at the back, glowing through its vent rings, with radiator banks standing over it where the stacks were; the
# troop bay a slab hung under the spine, its doors red plates; four engines on girder arms. Seams, rivets, rust as streaks.
def drop_foundry():
    root = start('drop_foundry', 'df_')
    RIB = (-1.95, -1.25, -0.4, 0.5, 1.45, 2.1)
    for s in (-1, 1):     # the spine: two longerons over, two under, ribbed
        cyl('spine', (s * 0.3, -2.3, 2.0), (s * 0.3, 2.3, 2.0), 0.05, m=girder, parent=root, sides=4)
        cyl('keel', (s * 0.55, -2.0, 1.3), (s * 0.55, 2.1, 1.3), 0.05, m=girder, parent=root, sides=4)
        for y in RIB: cyl('rib', (s * 0.3, y, 2.0), (s * 0.55, y, 1.3), 0.035, m=girder, parent=root, sides=4)
    for y in RIB: cyl('ribtop', (-0.3, y, 2.0), (0.3, y, 2.0), 0.035, m=girder, parent=root, sides=4); cyl('ribfoot', (-0.55, y, 1.3), (0.55, y, 1.3), 0.035, m=girder, parent=root, sides=4)
    # the nose: a sensor block, two rows of amber lenses
    box('brow', (0.9, 0.7, 0.55), (0, -2.3, 1.65), m=slab, parent=root, bevel=0.03); box('browplate', (0.7, 0.5, 0.05), (0, -2.3, 1.94), m=plate, parent=root)
    for k in range(4): box('lens', (0.09, 0.02, 0.09), (-0.18 + k * 0.12, -2.66, 1.72), m=amber, parent=root)
    for k in range(2): box('lens', (0.06, 0.02, 0.06), (-0.12 + k * 0.24, -2.66, 1.52), m=amber, parent=root)
    # the front block, the heaviest, a red plate on its face and its back
    box('block_a', (1.7, 1.1, 0.7), (0, -1.35, 1.62), m=slab, parent=root, bevel=0.03)
    box('plate_a', (1.3, 0.05, 0.4), (0, -1.92, 1.62), m=plate, parent=root); box('plate_top', (1.4, 0.9, 0.05), (0, -1.35, 1.99), m=plate, parent=root)
    for z in (1.79, 1.45):
        for k in range(9): box('rv', (0.024, 0.024, 0.024), (-0.6 + k * 0.15, -1.95, z), m=rivet_m, parent=root)
    for k in range(3): box('seam', (0.01, 0.01, 0.66), (-0.425 + k * 0.425, -1.902, 1.62), m=seam, parent=root)
    box('streak', (0.04, 0.005, 0.2), (0.45, -1.902, 1.4), m=rust, parent=root)
    for s in (-1, 1): box('pannier', (0.3, 1.4, 0.5), (s * 0.72, 0.3, 1.6), m=slab_hi, parent=root, bevel=0.02); box('pplate', (0.03, 0.9, 0.24), (s * 0.875, 0.3, 1.64), m=plate, parent=root)
    box('deck', (0.9, 1.4, 0.3), (0, 0.3, 2.06), m=slab_hi, parent=root, bevel=0.02)
    # the reactor, bare at the back: vent rings glowing, the burn behind
    cyl('reactor', (0, 1.4, 1.65), (0, 2.3, 1.65), 0.38, m=slab_hi, parent=root, sides=10)
    for k in range(3): cyl('ventring', (0, 1.6 + k * 0.25, 1.65), (0, 1.66 + k * 0.25, 1.65), 0.4, m=vent, parent=root, sides=10)
    cyl('burn', (0, 2.3, 1.65), (0, 2.42, 1.65), 0.3, m=vent, parent=root, sides=10)
    # radiator banks standing over it, where the stacks were, each in a girder frame
    for s in (-1, 1):
        for k in range(4): box('rad', (0.025, 0.7, 0.5), (s * (0.12 + k * 0.08), 1.75, 2.28), m=rad, parent=root)
        for y in (1.4, 2.1):
            cyl('radpost', (s * 0.1, y, 2.0), (s * 0.1, y, 2.53), 0.015, m=girder, parent=root, sides=4); cyl('radpost', (s * 0.38, y, 2.0), (s * 0.38, y, 2.53), 0.015, m=girder, parent=root, sides=4)
            cyl('radrail', (s * 0.1, y, 2.53), (s * 0.38, y, 2.53), 0.015, m=girder, parent=root, sides=4)
        cyl('radtop', (s * 0.24, 1.4, 2.53), (s * 0.24, 2.1, 2.53), 0.015, m=girder, parent=root, sides=4)
    # the troop bay, hung under the spine
    box('bay', (1.5, 2.7, 0.8), (0, 0.2, 0.86), m=slab, parent=root, bevel=0.04); box('bayfloor', (1.3, 2.5, 0.06), (0, 0.2, 0.46), m=black, parent=root)
    box('baylight', (1.1, 2.2, 0.04), (0, 0.2, 1.22), m=amber, parent=root)
    cyl('gun', (0, -2.1, 1.16), (0, -3.0, 1.08), 0.07, m=girder, parent=root, sides=6); box('gunbox', (0.36, 0.5, 0.26), (0, -2.0, 1.16), m=slab_hi, parent=root, bevel=0.03)
    box('gunlens', (0.06, 0.02, 0.06), (0.12, -2.255, 1.2), m=amber, parent=root)
    for s in (-1, 1):
        for y in (-0.4, 0.5): box('lamp', (0.05, 0.05, 0.05), (s * 0.58, y, 1.3), m=amber, parent=root)
        for y in (-0.85, 1.25): spike('claw', (s * 0.6, y, 0.5), (s * 0.72, y - 0.12, 0.0), 0.07, m=girder, parent=root)
        # the bay door: hung from its top edge, lifted out and up to let them jump
        d = joint('door.' + ('L' if s > 0 else 'R'), (s * 0.77, 0.2, 1.24), root)
        box('door', (0.07, 2.4, 0.74), (0, 0, -0.38), m=plate, parent=d, bevel=0.02)
        for z in (-0.1, -0.66):
            for k in range(8): box('doorrv', (0.024, 0.024, 0.024), (s * 0.04, -1.05 + k * 0.3, z), m=rivet_m, parent=d)
        box('doorseam', (0.01, 0.01, 0.7), (s * 0.04, 0, -0.38), m=seam, parent=d); box('doorlamp', (0.03, 0.08, 0.08), (s * 0.045, -1.1, -0.38), m=amber, parent=d)
        # four engines on girder arms: each swings about its arm
        for tag, y in (('F', -1.25), ('B', 1.45)):
            cyl('arm', (s * 0.5, y, 1.33), (s * 1.75, y, 1.6), 0.07, m=girder, parent=root, sides=4); cyl('brace', (s * 0.3, y, 1.98), (s * 1.7, y, 1.68), 0.04, m=girder, parent=root, sides=4)
            p = joint('pod.' + tag + ('L' if s > 0 else 'R'), (s * 2.02, y, 1.6), root)
            cyl('nacelle', (0, 0, 0.46), (0, 0, -0.42), 0.42, m=slab, parent=p, sides=10, r2=0.35); cyl('band', (0, 0, 0.12), (0, 0, -0.04), 0.44, m=plate, parent=p, sides=10)
            cyl('intake', (0, 0, 0.46), (0, 0, 0.5), 0.34, m=girder, parent=p, sides=10); cyl('fire', (0, 0, -0.42), (0, 0, -0.47), 0.29, m=vent, parent=p, sides=10)
            for k in range(4): a = k / 4 * TAU + Q; box('pv', (0.024, 0.024, 0.024), (math.cos(a) * 0.43, math.sin(a) * 0.43, 0.04), m=rivet_m, parent=p)
    rest(root); return root
def df_pose(hover):
    zero(J('root'))
    for sd, s in (('L', 1), ('R', -1)):
        turn('door.' + sd, y=s * (-1.25 if hover else 0.0))
        for tag in 'FB': turn('pod.' + tag + sd, x=0.0 if hover else R(62))

def t_orient(loc, fwd=(0, -1, 0), up=(0, 0, 1)):
    """A matrix that sets a part built facing -Y (its Z up) at loc, facing fwd, its up toward up."""
    from mathutils import Matrix
    f = Vector(fwd).normalized(); x = Vector(up).cross(f)
    if x.length < 1e-6: x = Vector((1, 0, 0))
    x.normalize(); y = -f; z = x.cross(y)
    m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = Vector(loc); return m
def t_hsh(*a):
    h = math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719, 4.581)))) * 43758.5453; return h - math.floor(h)
T_CRES = [(-0.5, 0.0), (-0.2, 0.5), (0.26, 0.42), (0.5, 0.16), (0.5, -0.16), (0.26, -0.42), (-0.2, -0.5)]
def t_cres(name, M, rr, wr, hz, gap=0.8, n=16, rx=None, lift=0.0, seed=0, edge=True, rads=True, horns=False, parent=None):
    """The Talon's sign, as on their ships, troops and buildings (tools/blender/enemy.py's crescent): a blade bent round into a
    crescent, horns forward, built in its own plane (local XY, -Y forward) and set by M (t_orient). Bronze in panels, old patches
    and verdigris among them; dull-red radiator panels round its outer edge (rads); the shield lit violet down its inner edge
    (edge); a beam's glint at each horn (horns). rr: the blade's middle from the centre (rx across); wr: its width; hz: its thickness."""
    rx = rx or rr; a0, a1 = -math.pi / 2 + gap, 3 * math.pi / 2 - gap
    bm = bmesh.new(); rings = []; inner = []; tips = []; Z = Vector((0, 0, 1))
    for i in range(n + 1):
        t = i / n; a = a0 + (a1 - a0) * t; s = max(0.02, math.sin(math.pi * t)) ** 0.7
        w = wr * s; h = hz * max(0.25, s)
        c = Vector((rx * math.cos(a), rr * math.sin(a), lift * (1 - math.sin(math.pi * t)) ** 2))
        u = Vector((math.cos(a) / rx, math.sin(a) / rr, 0)).normalized()
        rings.append([bm.verts.new(M @ (c + u * (w * px) + Z * (h * pz))) for px, pz in T_CRES])
        if 0.06 < t < 0.94: inner.append(M @ (c - u * (w * 0.47)))
        if i in (0, n): tips.append(M @ c)
    for i in range(n):
        t = (i + 0.5) / n; r = t_hsh(i, seed, 1.3)
        top = 3 if r < 0.12 else 4 if r < 0.2 else 1 if r < 0.38 else 0
        for k in range(7):
            f = bm.faces.new((rings[i][k], rings[i][(k + 1) % 7], rings[i + 1][(k + 1) % 7], rings[i + 1][k]))
            f.material_index = 1 if k in (0, 6) else top if k == 1 else (5 if rads and i % 2 == 0 and 0.14 < t < 0.86 else 2) if k == 3 else (6 if t_hsh(i, seed, 7.1) < 0.3 else 2) if k == 5 else 2
    for rg in (rings[0], rings[-1]):
        try: bm.faces.new(rg).material_index = 2
        except ValueError: pass
    o = _obj(name, bm, T_MATS, parent)
    if edge and len(inner) > 1: loft(name + 'edge', [(tuple(p), hz * 0.2, hz * 0.2) for p in inner], sides=4, m=T_SHIELD, parent=parent)
    if horns:
        for k, p in enumerate(tips): blob(name + 'beam%d' % k, max(0.006, hz * 0.45), (1, 1, 1), tuple(p), sub=1, m=T_BEAM, parent=parent)
    return o

# ---------------------------------------------------------------- the Talon's warp barge
# (direction C, "the crescent", as its ships: tools/blender/space_enemies.py) A little ship of theirs: a crescent blade, horns
# forward, its face bronze in panels with old patches and verdigris, dull-red radiators round its outer edge and the shield lit
# violet down its inner edge; the hull riding on its back, long and pointed, banded in bronze of different ages, the beam lance
# lit down its bow and the drive pale at its stern; a standard with a red banner on its back; and slung under its keel in four
# claws the relic core, violet, that sends its riders down.
def drop_talon():
    root = start('drop_talon', 'dt_')
    t_cres('blade', t_orient((0, 0.7, 1.45)), 2.5, 0.95, 0.24, gap=0.78, rx=2.85, lift=0.35, horns=True, seed=4, parent=root)
    H = [(-4.0, 0.04, 0.04, 1.95), (-3.2, 0.3, 0.24, 1.9), (-1.8, 0.58, 0.46, 1.86), (0.0, 0.78, 0.62, 1.86), (1.8, 0.74, 0.6, 1.9), (3.2, 0.5, 0.42, 1.95), (3.8, 0.36, 0.3, 1.98)]
    loft('hull', [((0, y, z), w, h) for y, w, h, z in H], sides=10, m=[bronze, bronze_hi, tpatch, verd, bronze_d], seg_mats=[4, 0, 1, 2, 0, 3], parent=root)
    for k, (y, w, h, z) in enumerate(H[1:-1]):     # the bands where its plates meet
        loft('hullband%d' % k, [((0, y - 0.05, z), w * 1.03 + 0.012, h * 1.03 + 0.012), ((0, y + 0.05, z), w * 1.03 + 0.012, h * 1.03 + 0.012)], sides=10, m=bronze_d, parent=root, cap=False)
    loft('spine', [((0, -2.6, 2.3), 0.12, 0.05), ((0, 0.0, 2.5), 0.2, 0.06), ((0, 2.6, 2.35), 0.12, 0.05)], sides=6, m=bronze_hi, parent=root)
    loft('lance', [((0, -3.95, 1.9), 0.012, 0.012), ((0, -3.0, 1.62), 0.03, 0.03), ((0, -1.6, 1.37), 0.03, 0.03)], sides=4, m=tshield, parent=root)
    blob('lancetip', 0.07, (1, 1, 1), (0, -4.02, 1.95), sub=1, m=tbeam, parent=root)
    cyl('nozzle', (0, 3.7, 1.98), (0, 4.08, 1.98), 0.3, m=bronze_d, parent=root, sides=10, r2=0.36)
    cyl('drive', (0, 4.07, 1.98), (0, 4.11, 1.98), 0.27, m=tdrive, parent=root, sides=10)
    for s in (-1, 1):     # the riders' ports along its flanks, shut
        for y, w in ((-0.9, 0.68), (0.3, 0.773), (1.5, 0.747)):     # (set on its skin at its widest)
            box('port', (0.04, 0.5, 0.26), (s * (w - 0.005), y, 1.86 if y < 1 else 1.88), m=tseam, parent=root)
    cyl('mast', (0, 1.4, 2.4), (0, 1.4, 3.2), 0.03, m=bronze_d, parent=root, sides=6)
    t_cres('mastcres', t_orient((0, 1.4, 3.3), (0, 0, 1), (0, -1, 0)), 0.12, 0.05, 0.022, gap=0.95, n=10, rads=False, edge=False, seed=6, parent=root)
    box('mastbar', (0.04, 0.6, 0.04), (0, 1.62, 3.08), m=bronze_d, parent=root)
    box('banner', (0.02, 0.5, 0.62), (0, 1.66, 2.76), m=cloth_r, parent=root, taper=0.7)
    # the core that sends its riders down, slung under the keel in four claws
    cyl('socket', (0, 0.1, 1.3), (0, 0.1, 1.04), 0.62, m=bronze_d, parent=root, sides=10, r2=0.5); blob('core', r=0.48, scale=(1, 1, 0.9), loc=(0, 0.1, 0.78), sub=1, m=tshield, parent=root)
    for i in range(4):     # they hold it shut under way, and spread to let it work
        a = i * TAU / 4 + TAU / 8; c = joint('claw%d' % i, (math.sin(a) * 0.6, 0.1 - math.cos(a) * 0.6, 1.12), root); c.rotation_euler = (0, 0, a)
        spike('clawp', (0, 0, 0), (0, 0.44, -0.78), 0.13, m=bronze if i % 2 else bronze_hi, parent=c, flat=0.6)
    rest(root); return root
def dt_pose(hover):
    zero(J('root'))
    for i in range(4): turn('claw%d' % i, x=-1.0 if hover else 0.0)

OUT = {}; ROOTS = []
for name, make, pose in (('drop_foundry', drop_foundry, df_pose), ('drop_talon', drop_talon, dt_pose)):
    r = make(); bpy.context.view_layer.update()
    OUT[name] = export(name, CUR, {'stand': (lambda p=pose: p(False)), 'hover': (lambda p=pose: p(True))}, lod=0)
    ROOTS.append((PRE, r, pose))
# side by side for the picture: the dropship hovering, the barge under way
for i, (pre, r, pose) in enumerate(ROOTS): PRE = pre; pose(i == 0); r.location = (i * 8.4 - 4.2, 0, 0)
PIC = [shot('craft', dist=27, target=(0, 0, 1.4), az=30, el=26, res=(1700, 800)), shot('craft_back', dist=27, target=(0, 0, 1.4), az=150, el=34, res=(1700, 800))]
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'craft.blend'))

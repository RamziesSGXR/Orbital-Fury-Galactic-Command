# THE ENEMY'S CRAFT (GC 0.50): what brings their reinforcements down. Run in Blender after gc_kit.py:
#   exec(open(ROOT + r'\gc_kit.py').read()); exec(open(ROOT + r'\scripts\craft.py').read())
#   drop_foundry   the Foundry's dropship: black slab blocks on a girder spine, a sensor block for a nose, the reactor bare
#                  at the back under radiator banks, four engines on girder arms, the troop bay hung under it
#   drop_talon     the Talon's war barge: a hull of bone with horns at the prow, shields and lanterns along its sides, fins
#                  to ride the air on, and the crystal that sends its riders down slung under the keel
# Both face -Y (the game's forward) and are sized by the game (fitted to their longest side). They wear their faction's
# own colours (the same material names as its creatures). Two frames each:
#   stand   under way: the Foundry's engines swung back to push, its doors shut; the barge's claws closed on its crystal
#   hover   over the drop: engines straight down and the bay doors lifted; the claws spread and the crystal bared
import math
from mathutils import Vector
R = math.radians; TAU = math.pi * 2
wipe()
# the Foundry in direction E (the same materials as its troops, tools/blender/foundry.py)
slab = mat('fd_slab', '#19140f', metal=0.25, rough=0.7); slab_hi = mat('fd_slab_hi', '#2b231d', metal=0.25, rough=0.68); girder = mat('fd_girder', '#2f2a28', metal=0.5, rough=0.6)
plate = mat('fd_iron_plate', '#86321f', metal=0.3, rough=0.6); seam = mat('fd_seam', '#0b0807', rough=0.9); rust = mat('fd_rust', '#4c2716', rough=0.95); rivet_m = mat('fd_rivet', '#bb7352', metal=0.5, rough=0.5)
vent = mat('fd_vent_hot', '#ff7a3d', emit=4.0); rad = mat('fd_radiator_glow', '#e0561f', emit=2.4); amber = mat('fd_amber_lamp', '#ffb040', emit=3.5); black = mat('fd_black', '#17171b', metal=0.3)
Q = math.pi / 4
hide = mat('tl_hide', '#8a52c8'); hide2 = mat('tl_hide_lit', '#a878dc'); tdark = mat('tl_dark', '#3a2060'); bone = mat('tl_bone', '#efe6cf'); belly = mat('tl_belly', '#c9b4e6')
lime = mat('tl_crystal', '#c8ff6a', emit=2.5); cyan = mat('tl_cyan', '#7af6ff', emit=2.5); leather = mat('tl_leather', '#6a4630'); wood = mat('tl_wood', '#4a3424'); scale = mat('tl_scale', '#3f8a72'); tblack = mat('tl_black', '#1c1226')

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

# ---------------------------------------------------------------- the Talon's war barge
def drop_talon():
    root = start('drop_talon', 'dt_')
    # a hull of bone, sharp at the prow and high at the stern, decked in hide
    yl('hull', [(-3.1, 0.06, 0.06, 1.74), (-2.3, 0.72, 0.3, 1.52), (-0.9, 1.5, 0.5, 1.36), (0.9, 1.62, 0.55, 1.36), (2.2, 1.12, 0.46, 1.52), (3.0, 0.42, 0.26, 1.84)], 10, bone, root)
    yl('deck', [(-2.5, 0.4, 0.07, 1.78), (-0.9, 1.22, 0.1, 1.8), (0.9, 1.32, 0.1, 1.84), (2.3, 0.8, 0.09, 1.94), (2.9, 0.3, 0.06, 2.06)], 8, hide, root)
    yl('keel', [(-2.6, 0.1, 0.12, 1.26), (-0.6, 0.3, 0.22, 0.98), (1.2, 0.3, 0.22, 0.98), (2.6, 0.1, 0.12, 1.34)], 6, tdark, root)
    box('howdah', (1.1, 1.3, 0.5), (0, 0.6, 2.14), m=leather, parent=root, bevel=0.04, taper=0.8); box('roof', (1.4, 1.6, 0.09), (0, 0.6, 2.46), m=wood, parent=root, bevel=0.02); box('roofcap', (0.7, 0.8, 0.1), (0, 0.6, 2.56), m=hide2, parent=root, bevel=0.03, taper=0.6)
    cyl('pole', (0, 1.2, 2.5), (0, 1.2, 3.5), 0.035, m=wood, parent=root, sides=4); box('pennant', (0.03, 0.7, 0.4), (0, 1.58, 3.26), m=lime, parent=root, taper=0.3)
    spike('stern', (0, 2.6, 1.9), (0, 3.9, 2.9), 0.26, m=tdark, parent=root, flat=0.5); spike('ram', (0, -2.6, 1.5), (0, -4.0, 1.34), 0.2, m=bone, parent=root, flat=0.7)
    for s in (-1, 1):
        # the horns: out from the bows, forward and up
        loft('horn', [((s * 0.75, -2.0, 1.66), 0.22, 0.2), ((s * 1.25, -2.8, 1.9), 0.17, 0.15), ((s * 1.15, -3.6, 2.3), 0.1, 0.09), ((s * 0.8, -4.1, 2.75), 0.01, 0.01)], sides=6, m=bone, parent=root)
        # the fins it rides the air on: out from the sides and swept back
        spike('sail', (s * 1.5, 0.2, 1.5), (s * 3.3, 1.7, 1.86), 0.42, m=hide2, parent=root, flat=0.16); spike('sailb', (s * 1.4, 1.3, 1.5), (s * 2.5, 2.7, 1.74), 0.3, m=tdark, parent=root, flat=0.18)
        spike('sternfin', (s * 0.4, 2.5, 1.9), (s * 1.1, 3.5, 2.3), 0.14, m=bone, parent=root, flat=0.3)
        for i, y in enumerate((-1.5, -0.7, 0.1, 0.9, 1.7)):     # shields hung along the gunwale, a lantern under every other one
            x = s * (1.62 - 0.36 * abs(y - 0.2) ** 1.6 / 2.2)
            box('shield', (0.08, 0.66, 0.56), (x, y, 1.72), m=scale, parent=root, bevel=0.03, taper=0.7, rot=(0, s * R(-16), 0)); box('boss', (0.06, 0.2, 0.2), (x + s * 0.05, y, 1.74), m=bone, parent=root, bevel=0.03)
            if i % 2 == 0: cyl('chain', (x, y, 1.46), (x, y, 1.16), 0.02, m=tblack, parent=root, sides=4); blob('lantern', r=0.15, loc=(x, y, 1.06), sub=1, m=lime, parent=root)
    blob('lantern', r=0.17, loc=(0, -2.9, 1.42), sub=1, m=lime, parent=root); blob('lantern', r=0.17, loc=(0, 2.9, 1.62), sub=1, m=lime, parent=root)
    # the crystal that sends its riders down, slung under the keel in four claws
    cyl('socket', (0, 0.1, 1.02), (0, 0.1, 0.8), 0.66, m=tblack, parent=root, sides=10, r2=0.52); blob('core', r=0.5, scale=(1, 1, 0.9), loc=(0, 0.1, 0.62), sub=1, m=cyan, parent=root)
    for i in range(4):     # they hold it shut under way, and spread to let it work
        a = i * TAU / 4 + TAU / 8; c = joint('claw%d' % i, (math.sin(a) * 0.62, 0.1 - math.cos(a) * 0.62, 0.9), root); c.rotation_euler = (0, 0, a)
        spike('clawp', (0, 0, 0), (0, 0.44, -0.78), 0.13, m=bone, parent=c, flat=0.6)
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

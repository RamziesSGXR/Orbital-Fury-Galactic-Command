
# THE FOUNDRY: Drudge (light), Enforcer (medium), Crusher (heavy). Run in Blender after gc_kit.py.
# (the ground fight's guide, item 7; docs/ASSETS.md, "Each side's design language, everywhere") Direction E, "spine and blocks",
# as the Foundry's ships (tools/blender/space.py, chosen by Ramzies 30 November 2026): machines that gave up biology for silicon,
# built like their hulls. An exposed girder frame with red-iron and black slab blocks hung on it, the heaviest at the front; a bare
# reactor glowing through the vents between its rings; furnace-orange radiator fins to shed its heat; sensor heads with clusters of
# amber lenses (no face, no windows, nobody inside), masts and dishes; rust only as weathering. Same joints and moves as before, so
# every frame the game asks for is still there.
import math
wipe()
# the ships' palette (space.py's D)
iron_d = mat('fd_iron_d', '#6e2a1e', metal=0.3, rough=0.62); iron = mat('fd_iron', '#86321f', metal=0.3, rough=0.6); iron_hi = mat('fd_iron_hi', '#a53a26', metal=0.3, rough=0.58)
slab = mat('fd_slab', '#19140f', metal=0.25, rough=0.7); slab_hi = mat('fd_slab_hi', '#2b231d', metal=0.25, rough=0.68); seam = mat('fd_seam', '#0b0807', rough=0.9)
steel = mat('fd_steel', '#57524f', metal=0.6, rough=0.45); girder = mat('fd_girder', '#2f2a28', metal=0.5, rough=0.6); rust = mat('fd_rust', '#4c2716', rough=0.95)
vent = mat('fd_vent_hot', '#ff7a3d', emit=4.0); rad = mat('fd_radiator_glow', '#e0561f', emit=2.4); amber = mat('fd_amber_lamp', '#ffb040', emit=3.5); hot = mat('fd_furnace_hot', '#ff4a2a', emit=4.0)
rivet_m = mat('fd_rivet', '#bb7352', metal=0.5, rough=0.5); chrome = mat('fd_steel_rod', '#b7b4b0', metal=0.9, rough=0.25); hose = mat('fd_hose_rubber', '#141210', rough=0.85)
dark, iron2, steel2, black = slab, iron_hi, chrome, slab     # (the older names foundry_more.py and enemy.py's Foundry half may still use)
OUT = {}; Q = math.pi / 4

def lenses(pre, c, w, n, parent, face=-1):
    """A row of amber lenses across a sensor head's face (y = face side)."""
    for k in range(n): box(pre + 'lens%d' % k, (w * 0.16, 0.02, w * 0.16), (c[0] + (k - (n - 1) / 2) * w * 0.26, c[1], c[2]), m=amber, parent=parent)
def reactor(pre, c, r, h, parent, axis='z'):
    """A bare reactor drum, glowing through vent bands between dark rings."""
    x, y, z = c
    a, b = ((x, y, z - h / 2), (x, y, z + h / 2)) if axis == 'z' else ((x, y - h / 2, z), (x, y + h / 2, z))
    cyl(pre + 'core', a, b, r, m=steel, parent=parent, sides=10)
    for k in range(3):
        t = -0.3 + 0.3 * k
        if axis == 'z': cyl(pre + 'vent%d' % k, (x, y, z + t * h - h * 0.07), (x, y, z + t * h + h * 0.07), r * 1.04, m=vent, parent=parent, sides=10)
        else: cyl(pre + 'vent%d' % k, (x, y + t * h - h * 0.07, z), (x, y + t * h + h * 0.07, z), r * 1.04, m=vent, parent=parent, sides=10)
    for e in (a, b): cyl(pre + 'ring', e, (e[0], e[1], e[2] + 0.001) if axis == 'z' else (e[0], e[1] + 0.001, e[2]), r * 1.2, m=iron_d, parent=parent, sides=10)
def fins(pre, c, span, h, parent, n=2, spread=0.5):
    """Radiator fins out of the back, glowing furnace orange between dark frames."""
    for k in range(n):
        s = (k - (n - 1) / 2) * 2
        box(pre + 'fin%d' % k, (0.025, span, h), (c[0] + s * spread * 0.5, c[1] + span * 0.5, c[2]), m=rad, parent=parent, rot=(0, 0, s * 0.35))
        box(pre + 'finf%d' % k, (0.04, span * 1.05, 0.03), (c[0] + s * spread * 0.5, c[1] + span * 0.5, c[2] + h / 2), m=girder, parent=parent, rot=(0, 0, s * 0.35))
# ---------------- the detail pass (Ramzies: "it needs more detail and texture... it still looks like a cartoon"): what makes a
# machine read as engineered close up. Seams between panels, rivet rows along plate edges, bolted brackets, hydraulic pistons
# across the joints, cable runs along the frame, grilles over the vents, and rust only as streaks from the seams.
def seams(pre, c, size, parent, n=2, face=-1, axis='x', m=None):
    """Dark seam lines across a plate's face (c, size: the plate's centre and size; face -1: the front, +1: the back)."""
    x, y, z = c; sx, sy, sz = size
    for k in range(n):
        t = (k + 1) / (n + 1) - 0.5
        if axis == 'x': box(pre + 'seam%d' % k, (0.008, 0.006, sz * 0.92), (x + t * sx, y + face * (sy / 2 + 0.002), z), m=m or seam, parent=parent)
        else: box(pre + 'seam%d' % k, (sx * 0.92, 0.006, 0.008), (x, y + face * (sy / 2 + 0.002), z + t * sz), m=m or seam, parent=parent)
def rivets(pre, a, b, n, r, parent, m=None):
    """A row of n rivet heads from a to b."""
    for k in range(n):
        t = k / max(1, n - 1); box(pre + 'rv%d' % k, (r, r, r), tuple(a[i] + (b[i] - a[i]) * t for i in range(3)), m=m or rivet_m, parent=parent, bevel=r * 0.3)
def piston(pre, a, b, r, parent):
    """A hydraulic piston: a dark barrel, a bright rod, a collar."""
    mid = tuple((a[i] + b[i]) / 2 for i in range(3))
    cyl(pre + 'barrel', a, mid, r, m=girder, parent=parent, sides=6); cyl(pre + 'rod', mid, b, r * 0.5, m=chrome, parent=parent, sides=6)
    cyl(pre + 'collar', mid, tuple(mid[i] + (b[i] - a[i]) * 0.04 for i in range(3)), r * 1.25, m=steel, parent=parent, sides=6)
def cable(pre, pts, r, parent, m=None):
    """A cable run along the frame, through its points."""
    for k in range(len(pts) - 1): cyl(pre + 'cb%d' % k, pts[k], pts[k + 1], r, m=m or hose, parent=parent, sides=5)
def grille(pre, c, w, h, parent, n=5, face=-1):
    """Slats over a vent, the glow showing between them."""
    x, y, z = c
    box(pre + 'grille_back', (w, 0.01, h), (x, y, z), m=vent, parent=parent)
    for k in range(n): box(pre + 'slat%d' % k, (w * 1.04, 0.018, h / (n * 2.2)), (x, y + face * 0.012, z - h / 2 + h * (k + 0.5) / n), m=girder, parent=parent)
def streak(pre, top, w, length, parent, face=-1, y=0.0):
    box(pre + 'streak', (w, 0.004, length), (top[0], top[1] + face * 0.003, top[2] - length / 2), m=rust, parent=parent)
def mast(pre, base, top, parent, dish_r=0.0):
    cyl(pre + 'mast', base, top, 0.018, m=girder, parent=parent, sides=4)
    box(pre + 'mast_head', (0.06, 0.06, 0.04), top, m=slab_hi, parent=parent); box(pre + 'mast_lamp', (0.03, 0.03, 0.03), (top[0], top[1], top[2] + 0.035), m=amber, parent=parent)
    if dish_r: cyl(pre + 'dish', (top[0], top[1], top[2] - 0.08), (top[0], top[1] - dish_r * 0.3, top[2] - 0.08), dish_r, m=steel, parent=parent, sides=10, r2=dish_r * 0.6)

# ---------------- Drudge: a gaunt frame put in the line, a sensor head where a face would be, a rifle where a hand was
PRE = 'dr_'; CUR = coll('foundry_L_drudge')
root = joint('root'); pel = joint('pelvis', (0, 0, 0.98), root)
box('dr_pelvis', (0.3, 0.18, 0.14), (0, 0, 0), m=girder, parent=pel, bevel=0.02)
bleg(pel, (0.13, 0, -0.05), 0.44, 0.42, 0.045, girder, girder, (0.12, 0.26, 0.06), slab, sides=4, roll=Q, kneecap=(0.08, 0.05, 0.08), m_knee=steel)
for sd in ('L', 'R'): box('dr_shin_plate', (0.07, 0.03, 0.2), (0, -0.055, -0.18), m=slab, parent=J('knee.' + sd), bevel=0.008)
for s in (1, -1): cyl('dr_longeron', (s * 0.05, 0.02, 0.06), (s * 0.05, 0.02, 0.3), 0.02, m=girder, parent=pel, sides=4)     # the spine: two bare longerons
tor = joint('torso', (0, 0, 0.27), pel)
for sx in (1, -1):
    for sy in (1, -1): cyl('dr_truss', (sx * 0.15, sy * 0.08, 0.06), (sx * 0.15, sy * 0.08, 0.44), 0.018, m=girder, parent=tor, sides=4)     # ("more machine", Ramzies: the torso an open girder frame)
for z in (0.08, 0.26, 0.42): box('dr_ring%d' % int(z * 100), (0.32, 0.18, 0.02), (0, 0, z), m=girder, parent=tor)
box('dr_chest', (0.26, 0.05, 0.2), (0, -0.1, 0.32), m=slab, parent=tor, bevel=0.012)     # a black slab hung on the frame in front
box('dr_plate', (0.12, 0.03, 0.08), (0, -0.13, 0.35), m=iron, parent=tor, bevel=0.008)
box('dr_backslab', (0.22, 0.05, 0.22), (0, 0.11, 0.28), m=slab_hi, parent=tor, bevel=0.012)
reactor('dr_r', (0, 0.03, 0.24), 0.07, 0.18, tor)     # bare between the slabs
fins('dr_', (0, 0.17, 0.3), 0.18, 0.22, tor, n=2, spread=0.22)
head = joint('head', (0, -0.01, 0.48), tor)
cyl('dr_neck', (0, 0, -0.05), (0, 0, 0.04), 0.03, m=girder, parent=head, sides=4)
box('dr_skull', (0.2, 0.17, 0.13), (0, 0, 0.09), m=slab_hi, parent=head, bevel=0.02)     # a sensor head: no face
lenses('dr_', (0, -0.088, 0.1), 0.2, 3, head)
mast('dr_', (0.07, 0.05, 0.15), (0.09, 0.07, 0.42), head)
sho = joint('sho.L', (0.27, 0, 0.38), tor)
box('dr_cap.L', (0.1, 0.12, 0.08), (0.02, 0, 0.02), m=girder, parent=sho, bevel=0.01)
loft('dr_upper.L', [((0, 0, 0), 0.035, 0.035, Q), ((0, 0, -0.32), 0.03, 0.03, Q)], sides=4, m=girder, parent=sho)
elb = joint('elbow.L', (0, 0, -0.32), sho)
loft('dr_fore.L', [((0, 0, 0), 0.04, 0.04, Q), ((0, 0, -0.28), 0.035, 0.035, Q)], sides=4, m=steel, parent=elb)
mirror_x(sho)
box('dr_hand', (0.08, 0.08, 0.11), (0, 0, -0.32), m=steel, parent=J('elbow.L'), bevel=0.015)
cyl('dr_gun', (0, 0, -0.24), (0, 0, -0.68), 0.035, m=slab, parent=J('elbow.R'), sides=6); cyl('dr_muzzle', (0, 0, -0.68), (0, 0, -0.71), 0.04, m=hot, parent=J('elbow.R'), sides=6)
box('dr_receiver', (0.1, 0.14, 0.16), (0, 0.03, -0.3), m=slab_hi, parent=J('elbow.R'), bevel=0.015); box('dr_sight', (0.03, 0.03, 0.03), (0, -0.05, -0.36), m=amber, parent=J('elbow.R'))
J('elbow.R').rotation_euler = (-1.35, 0, 0); J('sho.R').rotation_euler = (-0.12, 0, 0); J('elbow.L').rotation_euler = (-0.25, 0, 0); J('torso').rotation_euler = (0.08, 0, 0)
# the Drudge's detail: seams and rivets on its slabs, pistons at the knees, a cable from the reactor up the frame
seams('dr_ch', (0, -0.1, 0.32), (0.26, 0.05, 0.2), tor, n=2); rivets('dr_chr', (-0.11, -0.128, 0.41), (0.11, -0.128, 0.41), 6, 0.012, tor)
rivets('dr_chr2', (-0.11, -0.128, 0.23), (0.11, -0.128, 0.23), 6, 0.012, tor); seams('dr_bk', (0, 0.11, 0.28), (0.22, 0.05, 0.22), tor, n=2, face=1)
grille('dr_g', (0, -0.08, 0.17), 0.12, 0.06, tor, n=3)
for sd in ('L', 'R'): piston('dr_pk' + sd, (0, 0.05, 0.12), (0, 0.06, -0.14), 0.016, J('knee.' + sd))
cable('dr_c', [(0.05, 0.03, 0.18), (0.11, -0.02, 0.3), (0.1, 0.02, 0.46)], 0.009, tor); cable('dr_c2', [(-0.05, 0.03, 0.18), (-0.12, 0.05, 0.34), (-0.08, 0.06, 0.47)], 0.009, tor)
streak('dr_s', (0.05, -0.128, 0.31), 0.012, 0.09, tor)
rest(root)
def dr_walk(ph):
    zero(J('root')); stride(ph, 0.5, 0.75, 0.0); turn('sho.L', x=0.45 * math.sin(ph)); turn('sho.R', x=0.06 * math.sin(ph + math.pi))
    shift('pelvis', z=0.02 * abs(math.sin(ph)) - 0.02); turn('torso', z=0.07 * math.sin(ph)); turn('head', z=-0.07 * math.sin(ph))
def dr_atk(): zero(J('root')); turn('sho.R', x=-0.2); turn('elbow.R', x=-0.12); turn('torso', x=-0.06, z=0.12); turn('sho.L', x=0.3)
F = {'stand': lambda: zero(J('root')), 'atk': dr_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: dr_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('pelvis', seed=9); OUT['foundry_L'] = export('foundry_L', CUR, F); zero(root); R1 = root

# ---------------- Enforcer: a wall on two legs, the heaviest blocks at the front, a slab shield on one arm and a cannon for the other
PRE = 'en_'; CUR = coll('foundry_M_enforcer')
root = joint('root'); pel = joint('pelvis', (0, 0, 1.2), root)
box('en_pelvis', (0.56, 0.36, 0.22), (0, 0, 0), m=girder, parent=pel, bevel=0.03)
bleg(pel, (0.25, 0, -0.08), 0.5, 0.5, 0.08, girder, girder, (0.26, 0.44, 0.11), slab, sides=4, roll=Q, kneecap=(0.16, 0.08, 0.14), m_knee=iron_d)
for sd in ('L', 'R'): box('en_shin_plate', (0.14, 0.05, 0.32), (0, -0.1, -0.26), m=slab, parent=J('knee.' + sd), bevel=0.01)
for s in (1, -1):
    for t in (1, -1): cyl('en_longeron', (s * 0.09, t * 0.07, 0.08), (s * 0.09, t * 0.07, 0.32), 0.025, m=girder, parent=pel, sides=4)
tor = joint('torso', (0, 0, 0.28), pel)
for sx in (1, -1):
    for sy in (1, -1): cyl('en_truss', (sx * 0.3, sy * 0.16, 0.06), (sx * 0.3, sy * 0.16, 0.74), 0.03, m=girder, parent=tor, sides=4)     # ("more machine", Ramzies: the torso an open girder frame)
for z in (0.08, 0.4, 0.72): box('en_ring%d' % int(z * 100), (0.64, 0.36, 0.035), (0, 0, z), m=girder, parent=tor)
box('en_block_a', (0.62, 0.16, 0.34), (0, -0.24, 0.3), m=slab, parent=tor, bevel=0.025)     # the heaviest blocks in front
box('en_block_b', (0.4, 0.08, 0.18), (0, -0.33, 0.36), m=iron, parent=tor, bevel=0.015)
box('en_block_c', (0.56, 0.1, 0.12), (0, -0.3, 0.1), m=slab_hi, parent=tor, bevel=0.015)
for s in (1, -1): box('en_shoulder_slab', (0.18, 0.36, 0.2), (s * 0.42, -0.02, 0.6), m=slab, parent=tor, bevel=0.02)
box('en_back', (0.4, 0.1, 0.36), (0, 0.2, 0.36), m=slab_hi, parent=tor, bevel=0.02)
reactor('en_r', (0, 0.0, 0.62), 0.12, 0.22, tor)     # bare above the blocks
fins('en_', (0, 0.3, 0.42), 0.34, 0.44, tor, n=4, spread=0.4)
for k in range(3): box('en_rust%d' % k, (0.03, 0.005, 0.1), (-0.12 + 0.12 * k, -0.375, 0.32), m=rust, parent=tor)
head = joint('head', (0, -0.14, 0.8), tor)
box('en_skull', (0.3, 0.24, 0.16), (0, 0, 0.06), m=slab_hi, parent=head, bevel=0.03)
lenses('en_', (0, -0.122, 0.07), 0.3, 4, head)
box('en_brow', (0.32, 0.06, 0.04), (0, -0.1, 0.15), m=iron_d, parent=head)
mast('en_', (0.12, 0.08, 0.14), (0.15, 0.12, 0.55), head, dish_r=0.08)
sho = joint('sho.L', (0.6, 0, 0.58), tor)
box('en_cap.L', (0.18, 0.24, 0.14), (0.04, 0, 0.04), m=slab_hi, parent=sho, bevel=0.015)
loft('en_upper.L', [((0, 0, 0), 0.07, 0.07, Q), ((0, 0, -0.42), 0.06, 0.06, Q)], sides=4, m=girder, parent=sho)
elb = joint('elbow.L', (0, 0, -0.42), sho)
loft('en_fore.L', [((0, 0, 0), 0.08, 0.08, Q), ((0, 0, -0.36), 0.07, 0.07, Q)], sides=4, m=steel, parent=elb)
mirror_x(sho)
box('en_fist', (0.16, 0.16, 0.16), (0, 0, -0.42), m=steel, parent=J('elbow.L'), bevel=0.02)
box('en_shield', (0.07, 0.6, 0.9), (0.14, -0.05, -0.3), m=slab, parent=J('elbow.L'), bevel=0.02)
box('en_shield_rim', (0.08, 0.64, 0.06), (0.14, -0.05, 0.13), m=iron, parent=J('elbow.L')); box('en_shield_rim2', (0.08, 0.64, 0.06), (0.14, -0.05, -0.73), m=iron, parent=J('elbow.L'))
box('en_shield_lamp', (0.02, 0.06, 0.06), (0.185, -0.25, 0.05), m=amber, parent=J('elbow.L'))
cyl('en_cannon', (0, 0, -0.2), (0, 0, -0.95), 0.09, m=slab, parent=J('elbow.R'), sides=8)
for k in range(3): cyl('en_cannon_ring%d' % k, (0, 0, -0.4 - k * 0.18), (0, 0, -0.45 - k * 0.18), 0.11, m=iron_d, parent=J('elbow.R'), sides=8)
cyl('en_muzzle', (0, 0, -0.95), (0, 0, -0.99), 0.1, m=hot, parent=J('elbow.R'), sides=8)
box('en_breech', (0.24, 0.26, 0.22), (0, 0.02, -0.3), m=slab_hi, parent=J('elbow.R'), bevel=0.02)
J('elbow.R').rotation_euler = (-1.3, 0, 0); J('sho.R').rotation_euler = (-0.1, 0, 0); J('elbow.L').rotation_euler = (-0.5, 0, 0); J('sho.L').rotation_euler = (-0.15, 0, 0); J('torso').rotation_euler = (0.13, 0, 0)
# the Enforcer's detail: seamed and riveted slabs, grilles, pistons at knees and elbows, cable runs, the shield's bolts
seams('en_a', (0, -0.24, 0.3), (0.62, 0.16, 0.34), tor, n=3); rivets('en_ar', (-0.28, -0.322, 0.46), (0.28, -0.322, 0.46), 9, 0.016, tor)
rivets('en_ar2', (-0.28, -0.322, 0.14), (0.28, -0.322, 0.14), 9, 0.016, tor); seams('en_bk', (0, 0.2, 0.36), (0.4, 0.1, 0.36), tor, n=2, face=1)
grille('en_g', (0, -0.36, 0.2), 0.3, 0.08, tor, n=4)
for s2 in (1, -1): seams('en_sh%d' % s2, (s2 * 0.42, -0.02, 0.6), (0.18, 0.36, 0.2), tor, n=2, axis='z'); rivets('en_shr%d' % s2, (s2 * 0.42 - 0.07, -0.205, 0.69), (s2 * 0.42 + 0.07, -0.205, 0.69), 4, 0.014, tor)
for sd in ('L', 'R'): piston('en_pk' + sd, (0, 0.08, 0.16), (0, 0.1, -0.2), 0.025, J('knee.' + sd)); piston('en_pe' + sd, (0, 0.08, 0.14), (0, 0.06, -0.24), 0.02, J('elbow.' + sd))
cable('en_c', [(0.1, 0.0, 0.5), (0.24, -0.1, 0.66), (0.4, -0.1, 0.62)], 0.014, tor); cable('en_c2', [(-0.1, 0.0, 0.5), (-0.24, -0.1, 0.66), (-0.4, -0.1, 0.62)], 0.014, tor)
cable('en_c3', [(0.12, 0.12, 0.66), (0.14, 0.14, 0.2), (0.1, 0.1, 0.06)], 0.012, tor)
for k in range(4): box('en_shield_bolt%d' % k, (0.02, 0.03, 0.03), (0.185, -0.05 + (k % 2 - 0.5) * 0.44, -0.3 + (k // 2 - 0.5) * 0.7), m=rivet_m, parent=J('elbow.L'))
seams('en_shs', (0.14, -0.05, -0.3), (0.07, 0.6, 0.9), J('elbow.L'), n=2, axis='z')
streak('en_s', (-0.2, -0.322, 0.36), 0.016, 0.14, tor); streak('en_s2', (0.18, -0.322, 0.3), 0.014, 0.1, tor)
rest(root)
def en_walk(ph):
    zero(J('root')); stride(ph, 0.4, 0.6, 0.0); turn('sho.L', x=0.14 * math.sin(ph)); turn('sho.R', x=0.05 * math.sin(ph + math.pi))
    shift('pelvis', z=0.03 * abs(math.sin(ph)) - 0.03); turn('pelvis', y=0.04 * math.sin(ph)); turn('torso', z=0.06 * math.sin(ph)); turn('head', z=-0.06 * math.sin(ph))
def en_atk(): zero(J('root')); turn('sho.R', x=-0.22); turn('elbow.R', x=-0.1); turn('torso', x=-0.08, z=0.1); turn('sho.L', x=-0.5)
F = {'stand': lambda: zero(J('root')), 'atk': en_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: en_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('pelvis', seed=9); OUT['foundry_M'] = export('foundry_M', CUR, F); zero(root); R2 = root

# ---------------- Crusher: a walking hull, spine and blocks like the Foundry's ships: the heaviest blocks and the gun at the front,
# the reactor bare amidships, radiator fins in a cross at the back, sensor heads with amber lenses, clamp arms and four girder legs
PRE = 'cr_'; CUR = coll('foundry_H_crusher')
root = joint('root'); body = joint('body', (0, 0, 1.3), root)
for s in (1, -1):
    for t in (1, -1): cyl('cr_longeron', (s * 0.32, -1.0, t * 0.22), (s * 0.32, 1.0, t * 0.22), 0.05, m=girder, parent=body, sides=4)     # the spine: a box girder
for k in range(5):
    y = -0.9 + 0.45 * k
    for s in (1, -1): cyl('cr_frame', (s * 0.32, y, -0.22), (s * 0.32, y, 0.22), 0.035, m=girder, parent=body, sides=4)
    cyl('cr_frame_top', (-0.32, y, 0.22), (0.32, y, 0.22), 0.035, m=girder, parent=body, sides=4)
box('cr_block_a', (1.1, 0.5, 0.66), (0, -0.95, 0.02), m=slab, parent=body, bevel=0.04)     # the heaviest blocks at the front
box('cr_block_b', (0.7, 0.1, 0.34), (0, -1.22, 0.08), m=iron, parent=body, bevel=0.02)
box('cr_block_c', (0.9, 0.22, 0.2), (0, -1.12, -0.3), m=slab_hi, parent=body, bevel=0.02)
for s in (1, -1):
    box('cr_side_slab', (0.08, 0.5, 0.36), (s * 0.4, -0.25, -0.02), m=slab, parent=body, bevel=0.02)
reactor('cr_r', (0, 0.15, 0.45), 0.24, 0.5, body)
fins('cr_v', (0, 0.75, 0.55), 0.6, 0.6, body, n=2, spread=0.5)
box('cr_fin_h', (1.5, 0.5, 0.025), (0, 1.0, 0.2), m=rad, parent=body); box('cr_fin_hf', (1.52, 0.52, 0.04), (0, 1.0, 0.2), m=girder, parent=body)
box('cr_drive', (0.6, 0.3, 0.5), (0, 1.05, -0.1), m=slab_hi, parent=body, bevel=0.03)
for k in range(3): box('cr_rust%d' % k, (0.05, 0.005, 0.2), (-0.25 + 0.25 * k, -1.205, 0.0), m=rust, parent=body)
for s in (1, -1):
    box('cr_eye_head', (0.26, 0.2, 0.18), (s * 0.42, -1.25, 0.32), m=slab_hi, parent=body, bevel=0.02); lenses('cr_%s' % ('a' if s > 0 else 'b'), (s * 0.42, -1.351, 0.33), 0.26, 3, body)
mast('cr_', (0.3, 0.3, 0.5), (0.36, 0.4, 1.35), body, dish_r=0.14)
tur = joint('turret', (0, -0.72, 0.56), body)
box('cr_mantlet', (0.56, 0.4, 0.3), (0, -0.2, 0.1), m=slab, parent=tur, bevel=0.03)
cyl('cr_cannon', (0, -0.3, 0.16), (0, -1.6, 0.2), 0.11, m=slab, parent=tur, sides=8)
for k in range(3): cyl('cr_cannon_ring%d' % k, (0, -0.7 - 0.28 * k, 0.17), (0, -0.78 - 0.28 * k, 0.18), 0.135, m=iron_d, parent=tur, sides=8)
cyl('cr_cannon_muzzle', (0, -1.6, 0.2), (0, -1.66, 0.2), 0.12, m=hot, parent=tur, sides=8)
arm = joint('claw.L', (0.52, -1.0, -0.2), body)
loft('cr_arm.L', [((0, 0, 0), 0.08, 0.08, Q), ((0.1, -0.7, -0.1), 0.065, 0.065, Q)], sides=4, m=girder, parent=arm)
wr = joint('wrist.L', (0.1, -0.7, -0.1), arm)
box('cr_knuckle.L', (0.22, 0.2, 0.2), (0, -0.05, 0), m=slab_hi, parent=wr, bevel=0.02)
box('cr_jaw_a.L', (0.06, 0.6, 0.12), (0.1, -0.4, 0), m=steel, parent=wr, bevel=0.01, rot=(0, 0, -0.18)); box('cr_jaw_b.L', (0.06, 0.6, 0.12), (-0.1, -0.4, 0), m=steel, parent=wr, bevel=0.01, rot=(0, 0, 0.18))
mirror_x(arm)
for i, (y, rz) in enumerate(((-0.72, -0.35), (0.74, 0.35))):
    leg(str(i), body, (0.72, y, -0.2), rz, 0.62, 0.3, 1.3 - 0.2 + 0.3, 0.11, girder, steel, sides=4, roll=Q, reach2=0.45, tip=0.7, foot=(0.46, 0.56, 0.14), m_foot=slab)
for sd in ('L', 'R'):
    for i in range(2): box('cr_kneeblock', (0.2, 0.2, 0.2), (0, 0, 0), m=girder, parent=J('knee%d.%s' % (i, sd)), bevel=0.02)
# the Crusher's detail: seams and rivet rows on the front blocks, grilles, pistons on the legs and clamp arms, cable runs
# along the spine, bolted brackets where the blocks hang
seams('cr_a', (0, -0.95, 0.02), (1.1, 0.5, 0.66), body, n=4); rivets('cr_ar', (-0.5, -1.204, 0.3), (0.5, -1.204, 0.3), 12, 0.022, body)
rivets('cr_ar2', (-0.5, -1.204, -0.26), (0.5, -1.204, -0.26), 12, 0.022, body)
grille('cr_g', (0, -1.215, -0.1), 0.5, 0.12, body, n=5)
for s2 in (1, -1):
    seams('cr_sd%d' % s2, (s2 * 0.4, -0.25, -0.02), (0.08, 0.5, 0.36), body, n=3, axis='z')
    cable('cr_c%d' % s2, [(s2 * 0.28, -0.7, 0.2), (s2 * 0.28, 0.0, 0.24), (s2 * 0.2, 0.15, 0.3)], 0.022, body)
    for k in range(3): box('cr_bracket%d' % k, (0.06, 0.06, 0.14), (s2 * 0.34, -0.7 + 0.25 * k, 0.28), m=steel, parent=body)
for sd in ('L', 'R'):
    piston('cr_pa' + sd, (0, -0.1, 0.12), (0.08, -0.55, 0.02), 0.03, J('claw.' + sd))
    for i in range(2): piston('cr_pl%d%s' % (i, sd), (0, 0, 0.1), (0, 0, -0.45), 0.03, J('knee%d.%s' % (i, sd)))
streak('cr_s', (-0.3, -1.204, 0.2), 0.03, 0.25, body); streak('cr_s2', (0.25, -1.204, 0.18), 0.025, 0.2, body)
rest(root)
def cr_walk(ph):
    zero(J('root'))
    for i in range(2):
        for s, sd in ((1, 'L'), (-1, 'R')):
            a = ph + (0 if (i + (0 if s > 0 else 1)) % 2 == 0 else math.pi)
            turn('hip%d.%s' % (i, sd), y=-s * 0.14 * max(0.0, math.cos(a)), z=-s * 0.2 * math.sin(a))
    shift('body', z=0.03 * math.sin(2 * ph)); turn('body', y=0.025 * math.sin(ph)); turn('turret', z=0.25 * math.sin(ph * 0.5 + 0.4))
    turn('claw.L', z=0.1 * math.sin(ph)); turn('claw.R', z=0.1 * math.sin(ph))
def cr_atk(): zero(J('root')); turn('claw.L', z=0.2); turn('claw.R', z=-0.2); turn('body', x=-0.05); shift('body', y=0.14); shift('turret', y=0.12)     # the gun has just fired: the hull rocks back
F = {'stand': lambda: zero(J('root')), 'atk': cr_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: cr_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=9); OUT['foundry_H'] = export('foundry_H', CUR, F); zero(root); R3 = root

PRE = 'dr_'; dr_walk(1.0); PRE = 'en_'; en_walk(2.4); PRE = 'cr_'; cr_walk(0.7)
sc = [5.5 / max(OUT['foundry_L']['size']), 10 / max(OUT['foundry_M']['size']), 17.5 / max(OUT['foundry_H']['size'])]
PIC = [lineup('foundry_lineup', [R1, R2, R3], [8, 16, 0], sc, dist=62, target=(12, 0.0, 4.0), az=24, el=18, res=(1280, 640)),
       shot('foundry_top', dist=70, target=(12, 0.0, 2.0), az=0, el=62, res=(1280, 640))]

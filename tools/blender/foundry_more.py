# MORE OF THE FOUNDRY: the Rocketeer, the Foreman (special: it jams) and the Siege Walker (boss: it drops fresh machines). Run straight after foundry.py.
# (the ground fight's guide, item 7) Direction E as foundry.py: open girder frames, black slabs, red iron only as plates, bare
# reactors glowing through vents, furnace-orange radiator fins, amber sensor lenses, and the detail pass (seams, rivets, pistons,
# cables, grilles, rust streaks). The same joints and moves as before.
# ---------------- Rocketeer: two racks of rockets on its shoulders; it stands and fires a barrage
PRE = 'rk_'; CUR = coll('foundry_rocketeer')
root = joint('root'); pel = joint('pelvis', (0, 0, 1.12), root)
box('rk_pelvis', (0.5, 0.34, 0.2), (0, 0, 0), m=girder, parent=pel, bevel=0.03)
bleg(pel, (0.22, 0, -0.07), 0.47, 0.47, 0.075, girder, girder, (0.28, 0.48, 0.11), slab, sides=4, roll=Q, kneecap=(0.16, 0.08, 0.14), m_knee=iron_d)
for sd in ('L', 'R'): box('rk_shin_plate', (0.13, 0.05, 0.3), (0, -0.1, -0.24), m=slab, parent=J('knee.' + sd), bevel=0.01); piston('rk_pk' + sd, (0, 0.08, 0.14), (0, 0.1, -0.2), 0.024, J('knee.' + sd))
for sx in (1, -1):
    for sy in (1, -1): cyl('rk_longeron', (sx * 0.1, sy * 0.08, 0.08), (sx * 0.1, sy * 0.08, 0.3), 0.024, m=girder, parent=pel, sides=4)
tor = joint('torso', (0, 0, 0.26), pel)
for sx in (1, -1):
    for sy in (1, -1): cyl('rk_truss', (sx * 0.28, sy * 0.15, 0.04), (sx * 0.28, sy * 0.15, 0.6), 0.028, m=girder, parent=tor, sides=4)
for z in (0.06, 0.34, 0.6): box('rk_ring%d' % int(z * 100), (0.6, 0.34, 0.03), (0, 0, z), m=girder, parent=tor)
box('rk_front', (0.5, 0.12, 0.3), (0, -0.2, 0.3), m=slab, parent=tor, bevel=0.02); box('rk_plate', (0.3, 0.06, 0.14), (0, -0.27, 0.36), m=iron, parent=tor, bevel=0.012)
seams('rk_f', (0, -0.2, 0.3), (0.5, 0.12, 0.3), tor, n=2); rivets('rk_fr', (-0.22, -0.262, 0.43), (0.22, -0.262, 0.43), 8, 0.014, tor)
box('rk_magazine', (0.44, 0.24, 0.4), (0, 0.3, 0.3), m=slab_hi, parent=tor, bevel=0.025); seams('rk_m', (0, 0.3, 0.3), (0.44, 0.24, 0.4), tor, n=3, face=1)
reactor('rk_r', (0, 0.02, 0.34), 0.1, 0.2, tor); grille('rk_g', (0, -0.27, 0.18), 0.22, 0.07, tor, n=3)
cable('rk_c', [(0.12, 0.2, 0.5), (0.3, 0.05, 0.62), (0.44, 0.02, 0.62)], 0.014, tor); cable('rk_c2', [(-0.12, 0.2, 0.5), (-0.3, 0.05, 0.62), (-0.44, 0.02, 0.62)], 0.014, tor)
head = joint('head', (0, -0.1, 0.64), tor)
box('rk_skull', (0.24, 0.2, 0.14), (0, 0, 0.08), m=slab_hi, parent=head, bevel=0.02); lenses('rk_', (0, -0.102, 0.09), 0.24, 3, head)
cyl('rk_scope', (0.1, -0.05, 0.16), (0.1, -0.26, 0.16), 0.03, m=steel, parent=head, sides=6); box('rk_scope_lens', (0.04, 0.01, 0.04), (0.1, -0.265, 0.16), m=amber, parent=head)
pod = joint('pod.L', (0.5, 0.02, 0.62), tor); pod.rotation_euler = (0.38, 0, 0)
box('rk_rack.L', (0.4, 0.66, 0.3), (0.06, 0, 0.14), m=slab, parent=pod, bevel=0.025)
for i in range(3):
    for k in range(2):
        cyl('rk_tube', (-0.07 + i * 0.13, -0.3, 0.07 + k * 0.14), (-0.07 + i * 0.13, -0.34, 0.07 + k * 0.14), 0.05, m=girder, parent=pod, sides=6)
        cyl('rk_tip', (-0.07 + i * 0.13, -0.34, 0.07 + k * 0.14), (-0.07 + i * 0.13, -0.345, 0.07 + k * 0.14), 0.04, m=hot, parent=pod, sides=6)
seams('rk_rk', (0.06, 0, 0.14), (0.4, 0.66, 0.3), pod, n=3, face=1, axis='z'); box('rk_rack_plate.L', (0.18, 0.4, 0.04), (0.06, 0.02, 0.3), m=iron, parent=pod)
box('rk_bracket.L', (0.14, 0.18, 0.18), (0.0, 0.0, -0.04), m=steel, parent=pod, bevel=0.02); piston('rk_pp.L', (-0.1, 0.1, -0.1), (-0.1, -0.12, 0.0), 0.02, pod)
mirror_x(pod)
sho = joint('sho.L', (0.48, 0, 0.42), tor)
loft('rk_upper.L', [((0, 0, 0), 0.055, 0.055, Q), ((0.04, 0, -0.36), 0.05, 0.05, Q)], sides=4, m=girder, parent=sho)
elb = joint('elbow.L', (0.04, 0, -0.36), sho)
loft('rk_fore.L', [((0, 0, 0), 0.06, 0.06, Q), ((0, 0, -0.3), 0.055, 0.055, Q)], sides=4, m=steel, parent=elb)
for k in (-1, 1): box('rk_claw.L%d' % (k + 1), (0.03, 0.05, 0.2), (k * 0.05, -0.01, -0.4), m=chrome, parent=elb, rot=(0, k * 0.2, 0))
mirror_x(sho)
J('torso').rotation_euler = (0.1, 0, 0); J('elbow.L').rotation_euler = (-0.5, 0, 0); J('elbow.R').rotation_euler = (-0.5, 0, 0)
rest(root)
def rk_walk(ph): zero(J('root')); stride(ph, 0.4, 0.6, 0.2); shift('pelvis', z=0.03 * abs(math.sin(ph)) - 0.03); turn('torso', z=0.05 * math.sin(ph)); turn('head', z=-0.05 * math.sin(ph))
def rk_atk(): zero(J('root')); turn('torso', x=-0.18); turn('pod.L', x=0.2); turn('pod.R', x=0.2); turn('hip.L', x=0.15); turn('hip.R', x=-0.2); turn('knee.R', x=0.3)
F = {'stand': lambda: zero(J('root')), 'atk': rk_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: rk_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('pelvis', seed=17); OUT['foundry_rocketeer'] = export('foundry_rocketeer', CUR, F); zero(root); R4 = root

# ---------------- Foreman: stands behind the line under a mast and a dish, sensor-heavy; nothing can be called down near it
PRE = 'fm_'; CUR = coll('foundry_foreman')
root = joint('root'); pel = joint('pelvis', (0, 0, 1.22), root)
box('fm_pelvis', (0.42, 0.3, 0.18), (0, 0, 0), m=girder, parent=pel, bevel=0.025)
bleg(pel, (0.16, 0, -0.06), 0.52, 0.52, 0.055, girder, girder, (0.16, 0.34, 0.09), slab, sides=4, roll=Q, kneecap=(0.12, 0.06, 0.12), m_knee=steel)
for sd in ('L', 'R'): box('fm_shin_plate', (0.1, 0.04, 0.3), (0, -0.07, -0.24), m=slab, parent=J('knee.' + sd), bevel=0.01); piston('fm_pk' + sd, (0, 0.06, 0.14), (0, 0.07, -0.2), 0.018, J('knee.' + sd))
for s in (1, -1): box('fm_skirt%d' % (s + 1), (0.04, 0.3, 0.5), (s * 0.24, 0.02, -0.3), m=slab_hi, parent=pel, bevel=0.01); seams('fm_sk%d' % (s + 1), (s * 0.24, 0.02, -0.3), (0.04, 0.3, 0.5), pel, n=2, axis='z')
tor = joint('torso', (0, 0, 0.1), pel)
for sx in (1, -1):
    for sy in (1, -1): cyl('fm_truss', (sx * 0.22, sy * 0.13, 0.06), (sx * 0.22, sy * 0.13, 0.66), 0.024, m=girder, parent=tor, sides=4)
for z in (0.08, 0.36, 0.64): box('fm_ring%d' % int(z * 100), (0.48, 0.3, 0.03), (0, 0, z), m=girder, parent=tor)
box('fm_chest', (0.4, 0.1, 0.32), (0, -0.16, 0.4), m=slab, parent=tor, bevel=0.015); box('fm_plate', (0.16, 0.04, 0.1), (0, -0.215, 0.48), m=iron, parent=tor, bevel=0.01)
seams('fm_c', (0, -0.16, 0.4), (0.4, 0.1, 0.32), tor, n=2); rivets('fm_cr', (-0.17, -0.212, 0.55), (0.17, -0.212, 0.55), 7, 0.012, tor)
reactor('fm_r', (0, 0.02, 0.3), 0.09, 0.18, tor); grille('fm_g', (0, -0.215, 0.27), 0.2, 0.06, tor, n=3)
for s in (1, -1):
    box('fm_board', (0.24, 0.24, 0.05), (s * 0.36, 0, 0.66), m=slab_hi, parent=tor, bevel=0.012)     # sensor boards on the shoulders
    for k in range(3): box('fm_board_lens%d' % k, (0.035, 0.01, 0.035), (s * 0.36 + (k - 1) * 0.06, -0.122, 0.66), m=amber, parent=tor)
head = joint('head', (0, -0.02, 0.7), tor)
cyl('fm_neck', (0, 0, -0.04), (0, 0, 0.05), 0.04, m=girder, parent=head, sides=4)
box('fm_skull', (0.24, 0.2, 0.16), (0, 0, 0.12), m=slab_hi, parent=head, bevel=0.02); lenses('fm_', (0, -0.102, 0.14), 0.24, 4, head)
box('fm_lens_big', (0.06, 0.01, 0.06), (0, -0.103, 0.06), m=amber, parent=head)
mst = joint('mast', (0, 0.24, 0.5), tor)
box('fm_pack', (0.4, 0.18, 0.46), (0, 0, -0.1), m=slab, parent=mst, bevel=0.02); seams('fm_pk', (0, 0, -0.1), (0.4, 0.18, 0.46), mst, n=2, face=1)
fins('fm_', (0, 0.06, -0.06), 0.2, 0.36, mst, n=2, spread=0.26)
for sx in (1, -1): cyl('fm_pole%d' % (sx + 1), (sx * 0.04, 0, 0.1), (sx * 0.02, 0.06, 1.5), 0.016, m=girder, parent=mst, sides=4)
for z in (0.4, 0.75, 1.1): box('fm_pole_rung%d' % int(z * 100), (0.1, 0.02, 0.02), (0, 0.03, z), m=girder, parent=mst)
dish = joint('dish', (0, 0.06, 1.2), mst); dish.rotation_euler = (0.9, 0, 0)
loft('fm_dish', [((0, 0, 0), 0.05, 0.05), ((0, 0, 0.1), 0.34, 0.34), ((0, 0, 0.14), 0.42, 0.42)], sides=12, m=steel, parent=dish, cap=False)
spike('fm_feed', (0, 0, 0.02), (0, 0, 0.36), 0.025, sides=4, m=girder, parent=dish); box('fm_feed_lamp', (0.04, 0.04, 0.04), (0, 0, 0.37), m=amber, parent=dish)
for i, (x, hh) in enumerate(((-0.16, 1.1), (0.16, 1.3), (0.0, 1.75))): spike('fm_aerial%d' % i, (x, 0.02, 0.1), (x * 1.6, 0.1, hh), 0.012, sides=4, m=girder, parent=mst)
box('fm_beacon', (0.06, 0.06, 0.06), (0, 0.06, 1.55), m=amber, parent=mst)
sho = joint('sho.L', (0.34, 0, 0.56), tor)
box('fm_cap.L', (0.1, 0.12, 0.08), (0, 0, 0), m=slab_hi, parent=sho, bevel=0.01)
loft('fm_upper.L', [((0, 0, 0), 0.04, 0.04, Q), ((0, 0, -0.36), 0.035, 0.035, Q)], sides=4, m=girder, parent=sho)
elb = joint('elbow.L', (0, 0, -0.36), sho); loft('fm_fore.L', [((0, 0, 0), 0.045, 0.045, Q), ((0, 0, -0.32), 0.04, 0.04, Q)], sides=4, m=steel, parent=elb)
box('fm_hand.L', (0.08, 0.08, 0.1), (0, 0, -0.36), m=steel, parent=elb, bevel=0.01)
mirror_x(sho)
cyl('fm_baton', (0, -0.02, -0.36), (0, -0.5, -0.4), 0.022, m=girder, parent=J('elbow.R'), sides=5); box('fm_baton_tip', (0.06, 0.06, 0.06), (0, -0.52, -0.4), m=amber, parent=J('elbow.R'))
J('sho.R').rotation_euler = (-0.5, 0, 0); J('elbow.R').rotation_euler = (-0.6, 0, 0); J('elbow.L').rotation_euler = (-0.2, 0, 0); J('sho.L').rotation_euler = (0.25, 0, 0)
rest(root)
def fm_walk(ph): zero(J('root')); stride(ph, 0.36, 0.55, 0.0); shift('pelvis', z=0.02 * abs(math.sin(ph)) - 0.02); turn('torso', z=0.04 * math.sin(ph)); turn('dish', z=ph * 0.5); turn('sho.R', x=0.06 * math.sin(ph))
def fm_atk(): zero(J('root')); turn('sho.R', x=-1.2); turn('elbow.R', x=0.5); turn('torso', x=-0.05, z=0.15); turn('dish', x=-0.4)
F = {'stand': lambda: zero(J('root')), 'atk': fm_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: fm_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('pelvis', seed=15); OUT['foundry_foreman'] = export('foundry_foreman', CUR, F, {'fit': 2.6}); zero(root); R5 = root

# ---------------- Siege Walker: a works on four legs, spine and blocks like the ships, a fabrication bay under it that opens on
# fresh machines, the reactor bare on its back, radiator fins in a cross, a sensor bridge, two guns and a crane
PRE = 'sw_'; CUR = coll('foundry_siege')
root = joint('root'); body = joint('body', (0, 0, 4.4), root)
for sx in (1, -1):
    for sz in (1, -1): cyl('sw_longeron', (sx * 0.9, -2.1, sz * 0.55), (sx * 0.9, 2.1, sz * 0.55), 0.12, m=girder, parent=body, sides=4)
for k in range(6):
    y = -2.0 + 0.8 * k
    for sx in (1, -1): cyl('sw_frame', (sx * 0.9, y, -0.55), (sx * 0.9, y, 0.55), 0.08, m=girder, parent=body, sides=4)
    cyl('sw_frame_top', (-0.9, y, 0.55), (0.9, y, 0.55), 0.08, m=girder, parent=body, sides=4); cyl('sw_frame_bot', (-0.9, y, -0.55), (0.9, y, -0.55), 0.08, m=girder, parent=body, sides=4)
box('sw_block_a', (2.6, 1.2, 1.6), (0, -1.6, 0), m=slab, parent=body, bevel=0.1)     # the heaviest blocks at the front
box('sw_block_b', (1.8, 0.2, 0.7), (0, -2.24, 0.2), m=iron, parent=body, bevel=0.05); seams('sw_a', (0, -1.6, 0), (2.6, 1.2, 1.6), body, n=5)
rivets('sw_ar', (-1.2, -2.21, 0.72), (1.2, -2.21, 0.72), 16, 0.05, body); rivets('sw_ar2', (-1.2, -2.21, -0.72), (1.2, -2.21, -0.72), 16, 0.05, body)
grille('sw_g', (0, -2.22, -0.3), 1.4, 0.4, body, n=6)
for sx in (1, -1):
    box('sw_side_slab', (0.2, 1.6, 1.0), (sx * 1.1, 0.2, 0.0), m=slab_hi, parent=body, bevel=0.05); seams('sw_sd%d' % (sx + 1), (sx * 1.1, 0.2, 0.0), (0.2, 1.6, 1.0), body, n=4, axis='z')
    box('sw_side_plate', (0.12, 0.8, 0.4), (sx * 1.22, -0.2, 0.2), m=iron_d, parent=body, bevel=0.03)
    cable('sw_c%d' % (sx + 1), [(sx * 0.8, -1.0, 0.65), (sx * 0.8, 0.4, 0.7), (sx * 0.5, 0.9, 0.9)], 0.06, body)
    streak('sw_s%d' % (sx + 1), (sx * 0.6, -2.21, 0.5), 0.06, 0.5, body)
box('sw_bay', (2.0, 2.4, 0.6), (0, 0.3, -1.0), m=slab, parent=body, bevel=0.05); box('sw_hatch', (1.4, 1.8, 0.06), (0, 0.3, -1.32), m=hot, parent=body)
for i in range(4): box('sw_hatchbar', (1.5, 0.1, 0.1), (0, -0.4 + i * 0.46, -1.34), m=girder, parent=body)
reactor('sw_r', (0, 0.4, 1.0), 0.6, 1.2, body)
fins('sw_v', (0, 1.6, 1.0), 1.4, 1.5, body, n=2, spread=1.4); box('sw_fin_h', (3.6, 1.2, 0.05), (0, 2.1, 0.4), m=rad, parent=body); box('sw_fin_hf', (3.64, 1.24, 0.08), (0, 2.1, 0.4), m=girder, parent=body)
bridge = joint('bridge', (0, -1.2, 0.9), body)
box('sw_tower', (1.2, 1.0, 0.7), (0, 0, 0.35), m=slab_hi, parent=bridge, bevel=0.06); seams('sw_tw', (0, 0, 0.35), (1.2, 1.0, 0.7), bridge, n=3)
lenses('sw_t', (0, -0.502, 0.45), 1.2, 6, bridge)
for sx in (1, -1): box('sw_eye_head%d' % (sx + 1), (0.3, 0.26, 0.22), (sx * 0.5, -0.45, 0.85), m=slab_hi, parent=bridge, bevel=0.02); lenses('sw_e%d' % (sx + 1), (sx * 0.5, -0.582, 0.86), 0.3, 3, bridge)
mast('sw_', (0.4, 0.3, 0.7), (0.5, 0.4, 2.3), bridge, dish_r=0.35)
gun = joint('gun.L', (1.75, -1.1, -0.1), body)
box('sw_mount.L', (0.6, 0.8, 0.7), (0, 0, 0), m=slab, parent=gun, bevel=0.06); box('sw_mount_plate.L', (0.62, 0.5, 0.2), (0, 0, 0.3), m=iron, parent=gun, bevel=0.03)
cyl('sw_barrel.L', (0.05, -0.3, 0), (0.05, -2.3, 0.05), 0.2, m=slab, parent=gun, sides=8)
for k in range(3): cyl('sw_barrel_ring%d.L' % k, (0.05, -0.8 - 0.45 * k, 0.01), (0.05, -0.9 - 0.45 * k, 0.02), 0.25, m=iron_d, parent=gun, sides=8)
cyl('sw_muzzle.L', (0.05, -2.3, 0.05), (0.05, -2.4, 0.05), 0.22, m=hot, parent=gun, sides=8); piston('sw_gp.L', (0, 0.3, -0.3), (0, -0.4, -0.1), 0.06, gun)
mirror_x(gun)
crane = joint('crane', (0, 0.6, 0.9), body)
cyl('sw_jib', (0, 0, 0), (0, -1.6, 1.9), 0.1, m=girder, parent=crane, sides=4); cyl('sw_jib2', (0, -1.6, 1.9), (0, -3.4, 1.5), 0.08, m=girder, parent=crane, sides=4)
cyl('sw_cable', (0, -3.4, 1.5), (0, -3.4, 0.4), 0.02, m=hose, parent=crane, sides=4); box('sw_hook', (0.2, 0.2, 0.24), (0, -3.4, 0.3), m=steel, parent=crane); piston('sw_cp', (0, 0.1, 0.2), (0, -0.8, 1.1), 0.06, crane)
for i, (y, rz) in enumerate(((-1.5, -0.4), (1.5, 0.4))):
    leg(str(i), body, (1.45, y, -0.45), rz, 1.7, 0.9, 4.4 - 0.45 + 0.9, 0.26, girder, girder, sides=4, roll=Q, reach2=0.35, tip=0.75, foot=(1.2, 1.4, 0.32), m_foot=slab)
for sd in ('L', 'R'):
    for i in range(2):
        box('sw_kneeplate', (0.6, 0.6, 0.6), (0, 0, 0), m=slab_hi, parent=J('knee%d.%s' % (i, sd)), bevel=0.06); box('sw_hipplate', (0.5, 0.5, 0.5), (0, 0, 0), m=iron_d, parent=J('hip%d.%s' % (i, sd)), bevel=0.05)
        piston('sw_pl%d%s' % (i, sd), (0, 0, 0.3), (0, 0, -1.2), 0.08, J('knee%d.%s' % (i, sd)))
rest(root)
def sw_walk(ph):
    zero(J('root'))
    for i in range(2):
        for s, sd in ((1, 'L'), (-1, 'R')):
            a = ph + (0 if (i + (0 if s > 0 else 1)) % 2 == 0 else math.pi)
            turn('hip%d.%s' % (i, sd), y=-s * 0.1 * max(0.0, math.cos(a)), z=-s * 0.16 * math.sin(a))
    shift('body', z=0.06 * math.sin(2 * ph)); turn('body', y=0.02 * math.sin(ph)); turn('bridge', z=0.2 * math.sin(ph * 0.5)); turn('crane', z=0.12 * math.sin(ph * 0.5 + 1))
def sw_atk(): zero(J('root')); shift('gun.L', y=0.35); shift('gun.R', y=0.35); turn('body', x=-0.03); shift('body', y=0.1)
F = {'stand': lambda: zero(J('root')), 'atk': sw_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: sw_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=13); OUT['foundry_siege'] = export('foundry_siege', CUR, F, {'fit': 8.0}); zero(root); R6 = root

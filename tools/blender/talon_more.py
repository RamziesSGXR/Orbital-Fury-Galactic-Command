
# MORE OF THE TALON: the Bombardier (a mortar), the Herd Beast (special: it soaks up fire) and the Thunder Lizard (boss: shielded, a great beam).
# Run after talon.py, in its direction C, "the crescent" (the ground fight's guide, item 7): patched bronze and verdigris on scaled
# hide, worn leather and red cloth; violet only where the relic tech still works (a shield's edge, a beam's point); the crescent,
# horns forward, the side's mark. Same joints and frames as before, the same sizes in the game.

# ---------------- Bombardier: a heavy-set lizard with an old bronze mortar on its shoulder, a crescent at its mouth, shells on its back
PRE = 'bm_'; CUR = coll('talon_bombardier')
root = joint('root'); pel = joint('pelvis', (0, 0, 0.8), root)
loft('bm_hips', [((0, -0.1, 0.02), 0.17, 0.14), ((0, 0.12, 0.0), 0.18, 0.15)], sides=8, m=hide, parent=pel)
loft('bm_belt', [((0, 0.01, 0.04), 0.196, 0.162), ((0, 0.01, 0.1), 0.192, 0.158)], sides=12, m=leather_d, parent=pel)
box('bm_buckle', (0.06, 0.014, 0.05), (0, -0.155, 0.07), m=bronze_hi, parent=pel, bevel=0.006)
for k, ang in enumerate((-90, -60, -120, 90, 60, 120)):     # the kilt: old leather and cloth from the belt, bronze-studded
    a = math.radians(ang); x, y = 0.196 * math.cos(a), 0.01 + 0.162 * math.sin(a); L = 0.24 if ang == -90 else 0.19
    box('bm_kilt%d' % k, (0.075 if ang != -90 else 0.1, 0.014, L), (x, y, 0.07 - L / 2), m=cloth_r if ang == -90 else (leather if k % 2 else leather_d), parent=pel, rot=(0, 0, a - math.pi / 2))
    if ang != -90: box('bm_stud%d' % k, (0.02, 0.02, 0.02), (x * 1.06, 0.01 + (y - 0.01) * 1.06, 0.07 - L + 0.025), m=bronze_hi, parent=pel, bevel=0.005)
bleg(pel, (0.14, 0, -0.02), 0.38, 0.4, 0.085, hide, hide_d, (0.14, 0.34, 0.07), hide_d)
for sd in ('L', 'R'):
    J('hip.' + sd).rotation_euler = (-0.5, 0, 0); J('knee.' + sd).rotation_euler = (0.95, 0, 0); kn = J('knee.' + sd)
    loft('bm_greave.' + sd, [((0, -0.01, -0.06), 0.086, 0.084), ((0, -0.01, -0.32), 0.07, 0.068)], sides=9, m=verd if sd == 'L' else bronze, parent=kn, cap=False)
    for i in (-1, 0, 1): spike('bm_toeclaw.' + sd, (i * 0.045, -0.2, -0.43), (i * 0.054, -0.3, -0.45), 0.017, sides=4, m=horn, parent=kn)
tj = tail(pel, (0, 0.12, 0.02), (0.32, 0.32, 0.3), (0.13, 0.1, 0.06, 0.004), [hide, hide_d], droop=0.06); J('tail0').rotation_euler = (-0.2, 0, 0)
for i, (j, r) in enumerate(zip(tj, (0.13, 0.1, 0.06))): spike('bm_tscute%d' % i, (0, 0.08, r * 0.8), (0, 0.17, r * 0.8 + 0.04), 0.025, sides=4, m=horn, parent=j, flat=0.4)
band('bm_tailring', (0, 0.13, 0), (0, 0.19, 0), 0.118, tj[0], m=bronze_d)
tor = joint('torso', (0, -0.02, 0.1), pel); tor.rotation_euler = (0.4, 0, 0)
loft('bm_chest', [((0, 0, 0), 0.18, 0.15), ((0, 0, 0.24), 0.26, 0.19), ((0, 0, 0.46), 0.22, 0.16), ((0, 0, 0.53), 0.1, 0.09)], sides=10, m=hide, parent=tor)
cuirass('bm_', tor, 0.08, 0.24, 0.44, (0.211, 0.168), (0.264, 0.194), (0.228, 0.167), 0.32)
shell('bm_backleather', (0, 0), (0.266, 0.196), (0.23, 0.168), (0.2, 0.44), (math.pi / 2 - 1.1, math.pi / 2 + 1.1), 8, 0.012, leather_d, tor)
crescent('bm_gorget', orient((0, 0.01, 0.49)), 0.16, 0.085, 0.026, tor, gap=0.65, n=12, lift=0.04, seed=4, edge=False, rads=False)
# the shell rack on its back: a bronze frame on leather straps, three old bronze shells, their charges a dim violet
box('bm_rack', (0.3, 0.05, 0.3), (0, 0.235, 0.3), m=bronze_d, parent=tor, bevel=0.012)
for s in (1, -1): box('bm_strap', (0.04, 0.014, 0.4), (s * 0.12, 0.2, 0.28), m=leather, parent=tor, rot=(0.1, 0, s * 0.3))
for i in range(3):
    x = (i - 1) * 0.09; cyl('bm_shell%d' % i, (x, 0.29, 0.16), (x, 0.29, 0.42), 0.036, m=bronze if i != 1 else patch, parent=tor, sides=6)
    loft('bm_charge%d' % i, [((x, 0.29, 0.42), 0.03, 0.03), ((x, 0.29, 0.47), 0.02, 0.02), ((x, 0.29, 0.5), 0.004, 0.004)], sides=6, m=vane, parent=tor)
    band('bm_shellband%d' % i, (x, 0.29, 0.22), (x, 0.29, 0.25), 0.039, tor, m=bronze_hi, sides=6)
box('bm_satchel', (0.12, 0.2, 0.22), (-0.27, 0.0, 0.04), m=leather, parent=tor, bevel=0.025); box('bm_flap', (0.125, 0.205, 0.08), (-0.272, 0.0, 0.13), m=leather_d, parent=tor, bevel=0.012)
box('bm_satchelbuckle', (0.012, 0.04, 0.04), (-0.336, 0.0, 0.1), m=bronze_hi, parent=tor, bevel=0.004)
neck = joint('neck', (0, -0.02, 0.53), tor); neck.rotation_euler = (-0.35, 0, 0)
loft('bm_neck', [((0, 0, -0.03), 0.09, 0.09), ((0, -0.02, 0.1), 0.085, 0.085)], sides=8, m=hide, parent=neck)
hd = lizard_head(neck, (0, -0.03, 0.14), 1.15, crest=4)
# the mortar: an old bronze tube, ringed and patched, a crescent round its mouth with the beam's glint at each horn; the relic's
# cell at the breech a violet crystal in a bezel
tube = joint('tube', (0.3, 0.05, 0.5), tor); tube.rotation_euler = (-0.95, 0, 0)
cyl('bm_mortar', (0, 0.42, 0), (0, -0.64, 0), 0.09, m=bronze, parent=tube, sides=10, r2=0.08)
loft('bm_muzzle', [((0, -0.62, 0), 0.088, 0.088), ((0, -0.7, 0), 0.106, 0.106), ((0, -0.76, 0), 0.1, 0.1)], sides=10, m=bronze_hi, parent=tube)
cyl('bm_bore', (0, -0.755, 0), (0, -0.765, 0), 0.072, m=seam, parent=tube, sides=10)
for k, (y, m) in enumerate(((-0.5, bronze_d), (-0.08, verd), (0.24, bronze_d))): band('bm_ring%d' % k, (0, y, 0), (0, y - 0.06, 0), 0.094, tube, m=m)
box('bm_tubepatch', (0.09, 0.2, 0.012), (0, -0.28, 0.098), m=patch, parent=tube)
rivets('bm_tp', [(sx * 0.035, y, 0.106) for sx in (1, -1) for y in (-0.36, -0.2)], 0.012, tube)
blob('bm_breech', 0.112, (1, 0.9, 1), (0, 0.44, 0), sub=1, m=bronze_d, parent=tube)
cyl('bm_cellbezel', (0, 0.44, 0.1), (0, 0.44, 0.135), 0.04, m=bronze_hi, parent=tube, sides=8)
blob('bm_cell', 0.028, (1, 1, 0.6), (0, 0.44, 0.14), sub=1, m=shield, parent=tube)
crescent('bm_cres', orient((0, -0.56, 0)), 0.3, 0.13, 0.04, tube, gap=0.7, n=16, seed=11, rads=True, horns=True)
sho = joint('sho.L', (0.27, 0, 0.42), tor); elb = joint('elbow.L', (0, 0, -0.28), sho)
arm_kit('bm_', sho, elb, 0.28, 0.25, 0.058)
mirror_x(sho)
J('sho.L').rotation_euler = (-1.5, 0, -0.1); J('elbow.L').rotation_euler = (-1.1, 0, 0); J('sho.R').rotation_euler = (-0.3, 0, 0); J('elbow.R').rotation_euler = (-0.5, 0, 0)
bpy.data.objects['bm_vambrace.R'].data.materials[0] = patch
rest(root)
def bm_walk(ph): zero(J('root')); stride(ph, 0.45, 0.5, 0.0); wag(3, ph, 0.18); shift('pelvis', z=0.02 * abs(math.sin(ph)) - 0.02); turn('torso', z=0.06 * math.sin(ph)); turn('neck', z=-0.06 * math.sin(ph)); turn('sho.R', x=0.3 * math.sin(ph))
def bm_atk(): zero(J('root')); turn('torso', x=0.2); turn('tube', x=0.25); shift('pelvis', z=-0.1); turn('hip.L', x=-0.25); turn('hip.R', x=-0.25); turn('knee.L', x=0.4); turn('knee.R', x=0.4); turn('jaw', x=0.4)
F = {'stand': lambda: zero(J('root')), 'atk': bm_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: bm_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('pelvis', seed=16); OUT['talon_bombardier'] = export('talon_bombardier', CUR, F, {'fit': 2.2}); zero(root); R4 = root

# ---------------- Herd Beast: a slow mass of hide under old bronze barding, a crescent yoke on its brow whose edge is a shield
PRE = 'hb_'; CUR = coll('talon_herd')
root = joint('root'); body = joint('body', (0, 0, 1.12), root)
loft('hb_barrel', [((0, -0.9, 0.0), 0.36, 0.4), ((0, -0.55, 0.22), 0.66, 0.78), ((0, 0.0, 0.12), 0.7, 0.72), ((0, 0.6, 0.0), 0.56, 0.56), ((0, 1.0, -0.06), 0.28, 0.28)], sides=12, m=[beast, beast, beast_d], seg_mats=[0, 1, 0, 2], parent=body, rough=0.08, seed=5)
loft('hb_belly', [((0, -0.6, -0.42), 0.36, 0.18), ((0, 0.1, -0.5), 0.46, 0.2), ((0, 0.8, -0.38), 0.3, 0.14)], sides=8, m=belly, parent=body)
# the barding: bronze plates bent over its back from the spine to the flanks, each a different age: one patched, one gone green
for i, (y, m) in enumerate(((-0.62, bronze), (-0.36, patch), (-0.1, bronze), (0.16, verd), (0.42, bronze_d))):
    zt = 0.98 - max(0.0, y + 0.55) * 0.26
    for s in (1, -1):
        loft('hb_bard%d' % i, [((s * 0.02, y, zt), 0.13, 0.035), ((s * 0.4, y + 0.02, zt - 0.12), 0.13, 0.035), ((s * 0.66, y + 0.04, zt - 0.46), 0.12, 0.03), ((s * 0.72, y + 0.05, zt - 0.72), 0.1, 0.025)], sides=4, m=m, parent=body)
        rivets('hb_b%d' % i, [(s * 0.75, y + 0.05, zt - 0.7), (s * 0.7, y + 0.04, zt - 0.5)], 0.03, body)
    spike('hb_hump%d' % i, (0, y + 0.02, zt + 0.0), (0, y + 0.12, zt + 0.22 - i * 0.02), 0.07, sides=4, m=horn, parent=body, flat=0.5)
for s in (1, -1):     # a red cloth caparison under the barding and a leather girth
    box('hb_drape', (0.03, 1.0, 0.42), (s * 0.71, -0.06, -0.17), m=cloth_r, parent=body, rot=(0, -s * 0.12, 0), taper=0.88)
    box('hb_hem', (0.036, 0.9, 0.05), (s * 0.685, -0.06, -0.37), m=bronze_d, parent=body, rot=(0, -s * 0.12, 0))
box('hb_girth', (1.5, 0.12, 0.08), (0, 0.28, -0.52), m=leather_d, parent=body)
for tg, hp in (('F', (0.42, -0.52, -0.3)), ('B', (0.4, 0.62, -0.28))):
    bleg(body, hp, 0.36, 0.36, 0.17, beast, beast_d, (0.32, 0.36, 0.1), beast_d, sides=8, tag=tg)
    for sd in ('L', 'R'):
        kn = J('knee%s.%s' % (tg, sd))
        for i in range(3): spike('hb_toe', ((i - 1) * 0.1, -0.18, -0.42), ((i - 1) * 0.11, -0.3, -0.45), 0.04, sides=4, m=horn, parent=kn)
        band('hb_anklet', (0, 0, -0.2), (0, 0, -0.26), 0.17 * 0.78 + 0.014, kn, m=bronze if tg == 'F' else verd, sides=10)
tj = tail(body, (0, 0.96, -0.05), (0.34, 0.3), (0.22, 0.13, 0.03), [beast, beast_d], sides=8, droop=0.25)
band('hb_tailring', (0, 0.12, 0), (0, 0.18, 0), 0.2, tj[0], m=bronze_d)
head = joint('head', (0, -0.9, -0.1), body); head.rotation_euler = (0.25, 0, 0)
loft('hb_skull', [((0, 0.1, 0.02), 0.34, 0.34), ((0, -0.2, 0.0), 0.36, 0.3), ((0, -0.5, -0.08), 0.26, 0.2), ((0, -0.72, -0.14), 0.14, 0.11)], sides=10, m=[beast, beast, beast_d], seg_mats=[0, 1, 2], parent=head)
loft('hb_skulltop', [((0, 0.1, 0.3), 0.14, 0.06), ((0, -0.2, 0.25), 0.16, 0.06), ((0, -0.5, 0.08), 0.1, 0.04), ((0, -0.7, -0.04), 0.04, 0.02)], sides=6, m=beast_d, parent=head)
loft('hb_jowl', [((0, 0.0, -0.22), 0.3, 0.1), ((0, -0.45, -0.24), 0.18, 0.06)], sides=8, m=belly, parent=head)
# the chamfron down its face, riveted, the shield's crystal in a bezel at its top; over it the yoke: a broad crescent, horns forward
loft('hb_chamfron', [((0, -0.06, 0.33), 0.2, 0.05), ((0, -0.32, 0.24), 0.17, 0.05), ((0, -0.58, 0.06), 0.1, 0.04)], sides=6, m=bronze, parent=head)
rivets('hb_ch', [(sx * 0.12, -0.2, 0.33) for sx in (1, -1)] + [(sx * 0.1, -0.44, 0.2) for sx in (1, -1)], 0.026, head)
cyl('hb_bezel', (0, -0.2, 0.34), (0, -0.23, 0.38), 0.07, m=bronze_hi, parent=head, sides=8)
blob('hb_gem', 0.05, (1, 1, 0.6), (0, -0.235, 0.39), sub=1, m=shield, parent=head)
crescent('hb_yoke', orient((0, -0.06, 0.42)), 0.5, 0.3, 0.09, head, gap=0.7, rx=0.86, n=22, lift=0.22, seed=21, horns=True)
for s in (1, -1):
    blob('hb_eye', 0.04, (1, 1.2, 1), (s * 0.3, -0.36, 0.06), sub=1, m=eye, parent=head)
    loft('hb_eyeridge', [((s * 0.24, -0.26, 0.16), 0.06, 0.035), ((s * 0.29, -0.42, 0.1), 0.045, 0.03)], sides=5, m=beast_d, parent=head)
spike('hb_nose', (0, -0.62, 0.0), (0, -0.82, 0.18), 0.07, sides=5, m=horn, parent=head)
rest(root)
def hb_walk(ph):
    zero(J('root'))
    for tg, off in (('F', 0.0), ('B', math.pi)):
        for s, sd in ((1, 'L'), (-1, 'R')):
            a = ph + off + (0 if s > 0 else math.pi); turn('hip%s.%s' % (tg, sd), x=-0.36 * math.sin(a)); turn('knee%s.%s' % (tg, sd), x=0.45 * max(0.0, math.cos(a)) + 0.05)
    shift('body', z=0.025 * math.sin(2 * ph)); turn('body', y=0.04 * math.sin(ph)); wag(2, ph, 0.2, 0.7); turn('head', z=-0.07 * math.sin(ph), x=0.05 * math.sin(2 * ph))
def hb_atk(): zero(J('root')); turn('head', x=0.35); shift('body', y=-0.2); turn('body', x=0.1)
F = {'stand': lambda: zero(J('root')), 'atk': hb_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: hb_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=10); OUT['talon_herd'] = export('talon_herd', CUR, F, {'fit': 3.276}); zero(root); R5 = root

# ---------------- Thunder Lizard: a living hill in a war helm; on its back a fortress whose wall is the crescent, horns forward, the
# great beam lance in its mouth; four standards at its corners hold the shield, a violet crescent atop each
PRE = 'th_'; CUR = coll('talon_thunder')
root = joint('root'); body = joint('body', (0, 0, 4.0), root)
loft('th_barrel', [((0, -2.6, 0.2), 0.8, 0.9), ((0, -1.6, 0.25), 1.6, 1.7), ((0, 0.0, 0.3), 1.9, 1.95), ((0, 1.8, 0.1), 1.5, 1.5), ((0, 3.0, -0.2), 0.8, 0.8)], sides=14, m=[hide, hide, hide_d], seg_mats=[0, 1, 0, 2], parent=body, rough=0.05, seed=3)
loft('th_belly', [((0, -2.0, -1.0), 0.8, 0.4), ((0, 0.0, -1.25), 1.2, 0.5), ((0, 2.2, -0.9), 0.7, 0.3)], sides=8, m=belly, parent=body)
for tg, hp in (('F', (1.1, -1.5, -0.9)), ('B', (1.15, 1.7, -0.8))):
    bleg(body, hp, 1.4, 1.4, 0.46, hide, hide_d, (0.9, 1.0, 0.3), hide_d, sides=9, tag=tg, kneecap=(0.6, 0.2, 0.6), m_knee=bronze)
    for sd in ('L', 'R'):
        kn = J('knee%s.%s' % (tg, sd))
        for i in range(3): spike('th_toe', ((i - 1) * 0.28, -0.5, -1.6), ((i - 1) * 0.3, -0.85, -1.68), 0.11, sides=4, m=horn, parent=kn)
        band('th_anklet', (0, 0, -1.08), (0, 0, -1.22), 0.46 * 0.76 + 0.03, kn, m=bronze if tg == 'F' else verd, sides=12)
tj = tail(body, (0, 2.9, -0.2), (1.3, 1.3, 1.3, 1.2), (0.75, 0.52, 0.34, 0.2, 0.05), [hide, hide_d], sides=9, droop=0.08)
for i in range(3): spike('th_tailspike%d' % i, (0, 0.5, (0.75, 0.52, 0.34)[i] * 0.6), (0, 0.9, (0.75, 0.52, 0.34)[i] * 0.6 + 0.5), 0.1, sides=4, m=horn, parent=J('tail%d' % i), flat=0.5)
band('th_tailring', (0, 0.3, 0), (0, 0.45, 0), 0.72, tj[0], m=bronze_d, sides=12)
neck = joint('neck', (0, -2.5, 0.4), body)
loft('th_neck0', [((0, 0.2, -0.1), 0.85, 0.9), ((0, -0.9, 0.7), 0.6, 0.62)], sides=10, m=hide, parent=neck)
n1 = joint('neck1', (0, -0.9, 0.7), neck); loft('th_neck1', [((0, 0.0, 0.0), 0.6, 0.62), ((0, -0.9, 0.9), 0.46, 0.46)], sides=10, m=hide, parent=n1)
n2 = joint('neck2', (0, -0.9, 0.9), n1); loft('th_neck2', [((0, 0.0, 0.0), 0.46, 0.46), ((0, -0.9, 0.6), 0.36, 0.36)], sides=10, m=hide, parent=n2)
for i, j in enumerate((neck, n1, n2)):
    spike('th_neckplate%d' % i, (0, -0.4, 0.75 - i * 0.12), (0, -0.2, 1.3 - i * 0.2), 0.14, sides=4, m=horn, parent=j, flat=0.45)
    band('th_collar%d' % i, (0, -0.1, 0.05), (0, -0.3, 0.12), (0.62, 0.48, 0.38)[i], j, m=(bronze, verd, bronze)[i], sides=10)
hd = lizard_head(n2, (0, -0.95, 0.62), 2.6, pre='t', crest=4)
loft('th_frill', [((0, 0.42, 0.1), 0.2, 0.2), ((0, 0.36, 0.3), 0.66, 0.6), ((0, 0.26, 0.36), 0.2, 0.2)], sides=8, m=hide_d, parent=hd)
# the fortress: a timber house sat into its back on leather girths, red cloth hung down its flanks; over it on bronze struts the
# crescent, horns forward and rising, radiators round its outer edge, merlons along its back; the great lance lies in its mouth
CY, CZ, RW, RX, GAP, LIFT, HZ, WR = 0.3, 2.86, 1.26, 1.36, 0.9, 0.5, 0.28, 0.72
loft('th_deck', [((0, CY, 1.7), 0.8, 0.9), ((0, CY, 2.12), 1.0, 1.1), ((0, CY, 2.42), 0.96, 1.06)], sides=16, m=[leather_d, wood], seg_mats=[0, 1], parent=body)
band('th_deckrim', (0, CY, 2.34), (0, CY, 2.44), 0.99, body, m=bronze_d, sides=16)
for s in (1, -1):
    box('th_girth', (0.2, 0.34, 3.6), (s * 1.75, -0.4, 0.5), m=leather_d, parent=body); box('th_girth2', (0.2, 0.34, 3.4), (s * 1.6, 1.2, 0.5), m=leather_d, parent=body)
    box('th_drape', (0.06, 2.0, 1.3), (s * 1.92, 0.4, 1.2), m=cloth_r, parent=body, taper=0.7)
crescent('th_rampart', orient((0, CY, CZ)), RW, WR, HZ, body, gap=GAP, rx=RX, n=32, lift=LIFT, seed=31, edge=True, horns=False)
a0, a1 = -math.pi / 2 + GAP, 3 * math.pi / 2 - GAP
def wall_at(a):
    """Where the crescent runs at angle a: its middle (x, y), its top's height there, how broad it is there."""
    t = (a - a0) / (a1 - a0); sn = max(0.02, math.sin(math.pi * t)); h = HZ * max(0.25, sn ** 0.7); w = WR * sn ** 0.7
    return RX * math.cos(a), CY + RW * math.sin(a), CZ + LIFT * (1 - math.sin(math.pi * t)) ** 2 + h * 0.46, w
for a in (math.radians(20), math.radians(90), math.radians(160), math.radians(-25), math.radians(205)):     # the struts from the house's rim
    x, y, zt, w = wall_at(a); cyl('th_strut', (0.86 * math.cos(a), CY + 0.95 * math.sin(a), 2.4), (x, y, zt - 0.03), 0.09, m=bronze_d, parent=body, sides=6)     # (up into the crescent)
for i in range(11):     # merlons along the wall's outer edge, on the back half where it stands broadest
    a = a0 + (a1 - a0) * (0.14 + i * 0.072); x, y, zt, w = wall_at(a); u = Vector((math.cos(a) / RX, math.sin(a) / RW, 0)).normalized(); x += u.x * w * 0.36; y += u.y * w * 0.36
    box('th_merlon%d' % i, (0.24, 0.14, 0.26), (x, y, zt - 0.02 + 0.13 - 0.045), m=bronze_d if i % 3 else patch, parent=body, rot=(0, 0, a + math.pi / 2), bevel=0.03)
for k, a in enumerate((a0, a1)):     # the beam's glint at each horn
    x, y, zt, w = wall_at(a); blob('th_hornbeam%d' % k, 0.07, (1, 1, 1), (x, y, zt - HZ * 0.25 * 0.46), sub=1, m=beam, parent=body)
for k, a in enumerate((math.radians(40), math.radians(140), math.radians(-8), math.radians(188))):     # the standards that hold the shield, stood on the wall
    x, y, zt, w = wall_at(a)
    cyl('th_mast%d' % k, (x, y, zt - 0.1), (x, y, 5.1), 0.09, m=bronze_d, parent=body, sides=6)
    cyl('th_mastfoot%d' % k, (x, y, zt - 0.04), (x, y, zt + 0.1), 0.16, m=bronze_hi, parent=body, sides=6)
    band('th_mastring%d' % k, (x, y, 4.3), (x, y, 4.4), 0.105, body, m=bronze_hi, sides=6)
    crescent('th_std%d' % k, orient((x, y, 5.42), (0, 0, 1), (0, -1, 0)), 0.42, 0.18, 0.06, body, gap=0.62, n=16, seed=40 + k, rads=False, horns=True)
    box('th_banner%d' % k, (0.03, 0.5, 0.95), (x + (0.07 if x > 0 else -0.07), y + 0.25, 4.62), m=cloth_r, parent=body)
emit = joint('emitter', (0, CY, 3.0), body); emit.rotation_euler = (-0.08, 0, 0)
cyl('th_lance', (0, 1.0, 0.0), (0, -2.7, 0.0), 0.3, m=bronze, parent=emit, sides=12, r2=0.23)
for k, y in enumerate((0.7, 0.1, -0.5, -1.1, -1.7, -2.3)): band('th_lancering%d' % k, (0, y, 0), (0, y - 0.14, 0), 0.31 - 0.013 * k, emit, m=bronze_hi if k % 2 == 0 else bronze_d, sides=12)
box('th_lancepatch', (0.28, 0.6, 0.03), (0, -1.4, 0.26), m=patch, parent=emit)
rivets('th_lp', [(sx * 0.11, y, 0.28) for sx in (1, -1) for y in (-1.6, -1.2)], 0.04, emit)
for s in (1, -1): box('th_lancefin', (0.035, 1.4, 0.3), (s * 0.18, 0.2, 0.28), m=rad, parent=emit, rot=(0, s * 0.5, 0))
for y in (0.6, -0.9): cyl('th_lancepost', (0, y, -0.66), (0, y, -0.12), 0.12, m=bronze_d, parent=emit, sides=8)
loft('th_muzzle', [((0, -2.62, 0), 0.25, 0.25), ((0, -2.78, 0), 0.32, 0.32), ((0, -2.9, 0), 0.3, 0.3)], sides=12, m=bronze_hi, parent=emit)
loft('th_crystal', [((0, -2.84, 0), 0.2, 0.2), ((0, -3.1, 0), 0.16, 0.16), ((0, -3.42, 0), 0.008, 0.008)], sides=6, m=shield, parent=emit)
blob('th_beamcore', 0.1, (1, 1, 1), (0, -3.42, 0), sub=1, m=beam, parent=emit)
for i, y in enumerate((-2.0, 2.3)): spike('th_backplate%d' % i, (0, y, 1.9 - i * 0.3), (0, y + 0.4, 2.9 - i * 0.5), 0.3, sides=4, m=horn, parent=body, flat=0.4)
rest(root)
def th_walk(ph):
    zero(J('root'))
    for tg, off in (('F', 0.0), ('B', math.pi)):
        for s, sd in ((1, 'L'), (-1, 'R')):
            a = ph + off + (0 if s > 0 else math.pi); turn('hip%s.%s' % (tg, sd), x=-0.26 * math.sin(a)); turn('knee%s.%s' % (tg, sd), x=0.36 * max(0.0, math.cos(a)) + 0.04)
    shift('body', z=0.06 * math.sin(2 * ph)); turn('body', y=0.02 * math.sin(ph)); wag(4, ph, 0.12, 0.6)
    turn('neck', z=-0.05 * math.sin(ph)); turn('neck1', z=-0.06 * math.sin(ph - 0.5), x=0.03 * math.sin(2 * ph)); turn('neck2', z=-0.06 * math.sin(ph - 1.0)); turn('emitter', z=0.05 * math.sin(ph))
def th_atk(): zero(J('root')); turn('neck', x=-0.2); turn('neck1', x=-0.2); turn('neck2', x=0.3); turn('tjaw', x=0.5); shift('emitter', y=0.18); turn('body', x=-0.03)     # (the lance kicks back as it fires)
F = {'stand': lambda: zero(J('root')), 'atk': th_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: th_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=13); OUT['talon_thunder'] = export('talon_thunder', CUR, F, {'fit': 9.0}); zero(root); R6 = root

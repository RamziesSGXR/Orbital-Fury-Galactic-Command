# MORE OF THE MOLT: the Leaper, the Shellback (special) and the Elder Husk (boss). Run straight after molt.py, in the same session.
# Its direction E, "the thorn" (the ground fight's guide, item 7): wet dark chitin, spiral grooves with the sickly light down them,
# thorns raked back, a growth of sacs on one flank only, bone at the business end, tendrils trailing. Same joints and frames as
# before, the same sizes in the game.
membrane = mat('molt_membrane', '#5e4a2e', rough=0.45)

# ---------------- Leaper: long hind legs, wing cases; it jumps the last stretch
PRE = 'lp_'; CUR = coll('molt_leaper')
root = joint('root'); body = joint('body', (0, 0, 0.5), root)
TH = [((0, -0.28, 0.0), 0.08, 0.07), ((0, -0.14, 0.03), 0.17, 0.13), ((0, 0.06, 0.04), 0.19, 0.15), ((0, 0.24, 0.02), 0.11, 0.1)]
loft('lp_thorax', TH, sides=12, m=chitin, parent=body, rough=0.05, seed=3)
loft('lp_plate', [((0, -0.16, 0.115), 0.1, 0.04), ((0, 0.04, 0.165), 0.13, 0.05), ((0, 0.2, 0.1), 0.08, 0.03)], sides=8, m=chitin_d, parent=body)
for k in range(2): groove('lp_tg%d' % k, TH, 0.2, 0.8, 0.6 + k * 1.9, 0.3, body, n=10, r=0.004)
thorns_on('lp_t', TH, body, ((0.5, 2.3), (0.65, 0.8)), 0.09, 0.016, seed=2)
blob('lp_waist', 0.06, (1, 1.2, 0.9), (0, 0.23, 0.02), sub=1, m=flesh_d, parent=body)
abd = joint('abd', (0, 0.22, 0.02), body)
AB = [((0, 0.0, 0.0), 0.1, 0.09), ((0, 0.2, 0.02), 0.17, 0.15), ((0, 0.5, 0.0), 0.15, 0.13), ((0, 0.8, -0.03), 0.08, 0.07), ((0, 0.98, -0.02), 0.02, 0.02)]
loft('lp_abdomen', AB, sides=12, m=chitin, parent=abd, rough=0.08, seed=4)
for k in range(3): groove('lp_ag%d' % k, AB, 0.08, 0.9, 0.4 + k * 2.09, 1.2, abd, n=22, r=0.004)
thorns_on('lp_a', AB, abd, ((0.3, 1.6), (0.45, 2.3), (0.58, 1.2), (0.72, 1.9)), 0.12, 0.02, seed=3)
sacs('lp_', AB, abd, 0.42, 0.1, 2, 0.06, seed=5)     # on its left flank
tendrils('lp_', (0, 0.95, -0.02), abd, 3, 0.2, 0.01, seed=6)
head = joint('head', (0, -0.28, 0.0), body)
loft('lp_skull', [((0, 0.04, 0.0), 0.09, 0.08), ((0, -0.08, 0.0), 0.14, 0.11), ((0, -0.2, -0.04), 0.08, 0.06)], sides=9, m=chitin_d, parent=head)
eyes('lp_', (0.1, -0.08, 0.06), 0.9, head)
for s in (1, -1):
    spike('lp_feeler', (s * 0.04, -0.1, 0.08), (s * 0.3, -0.5, 0.42), 0.012, sides=4, m=brown, parent=head)
    spike('lp_fang', (s * 0.05, -0.2, -0.05), (s * 0.02, -0.34, -0.1), 0.025, sides=4, m=bone, parent=head)
for i, (y, rz) in enumerate(((-0.16, -0.6), (0.0, 0.1))):
    mleg(str(i), body, (0.13, y, -0.03), rz, 0.3, 0.16, 0.5 - 0.03 + 0.16, 0.035, reach2=0.75, tk=0.8)
# the jumping legs: a great thigh with a thorn raked off it, a fleshy knee, a long shin spurred with bone
hop = joint('hop.L', (0.14, 0.16, 0.0), body)
FM = [((0, 0, 0), 0.085, 0.085), ((0.06, 0.14, 0.24), 0.09, 0.08), ((0.1, 0.3, 0.46), 0.045, 0.045)]
loft('lp_femur.L', FM, sides=8, m=[chitin, chitin_hi], seg_mats=[0, 1], parent=hop)
thorn('lp_femthorn.L', (0.07, 0.14, 0.31), (0.5, 0.2, 1), 0.16, 0.022, hop, m=chitin_d)
hk = joint('hopk.L', (0.1, 0.3, 0.46), hop)
blob('lp_hopknee.L', 0.05, (1, 1, 1), (0, 0, 0), sub=1, m=flesh_d, parent=hk)
loft('lp_tibia.L', [((0, 0, 0), 0.045, 0.045), ((0.05, 0.06, -0.5), 0.03, 0.03), ((0.08, -0.02, -0.96), 0.004, 0.004)], sides=6, m=chitin_d, parent=hk)
for k, t in enumerate((0.45, 0.85)): spike('lp_spur%d.L' % k, (0.05 * t, 0.06 * t + 0.02, -0.5 * t), (0.05 * t, 0.06 * t + 0.1, -0.5 * t - 0.03), 0.012, sides=4, m=bone, parent=hk)     # bone spurs down the back of the shin
loft('lp_footclaw.L', [((0.074, 0.0, -0.84), 0.016, 0.016), ((0.08, -0.02, -0.96), 0.003, 0.003)], sides=5, m=bone, parent=hk)
mirror_x(hop)
# the wing cases: dark glossy chitin, a lit groove down each, the membrane folded beneath
wg = joint('wing.L', (0.05, 0.02, 0.17), body)
loft('lp_case.L', [((0, 0, 0), 0.05, 0.022), ((0.09, 0.3, 0.03), 0.13, 0.028), ((0.07, 0.72, 0.0), 0.06, 0.018), ((0.04, 0.9, -0.02), 0.004, 0.004)], sides=6, m=[chitin_d, chitin], seg_mats=[0, 1, 0], parent=wg)
loft('lp_caseline.L', [((0.03, 0.06, 0.02), 0.004, 0.004), ((0.1, 0.3, 0.056), 0.005, 0.005), ((0.075, 0.6, 0.026), 0.004, 0.004), ((0.05, 0.82, -0.004), 0.003, 0.003)], sides=4, m=groove_m, parent=wg)
loft('lp_veil.L', [((0.02, 0.06, -0.03), 0.04, 0.008), ((0.1, 0.4, -0.03), 0.12, 0.008), ((0.06, 0.84, -0.04), 0.004, 0.004)], sides=4, m=membrane, parent=wg)
mirror_x(wg)
rest(root)
def lp_walk(ph):
    zero(J('root')); walk(ph, 2, 0.34, 0.2); turn('hop.L', x=0.14 * math.sin(ph)); turn('hop.R', x=0.14 * math.sin(ph + math.pi)); turn('abd', z=0.08 * math.sin(ph)); turn('head', z=-0.06 * math.sin(ph))
def lp_jump():
    zero(J('root')); turn('body', x=0.3); turn('hop.L', x=1.1); turn('hop.R', x=1.1); turn('hopk.L', x=0.5); turn('hopk.R', x=0.5); turn('wing.L', z=0.8, y=-0.5); turn('wing.R', z=-0.8, y=0.5)
    for i in range(2):
        for s, sd in ((1, 'L'), (-1, 'R')): turn('hip%d.%s' % (i, sd), y=-s * 0.5, z=-s * 0.4)
def lp_atk(): zero(J('root')); turn('head', x=-0.3); turn('body', x=-0.12); shift('body', y=-0.08); turn('wing.L', z=0.3); turn('wing.R', z=-0.3)
F = {'stand': lambda: zero(J('root')), 'atk': lp_atk, 'jump': lp_jump}
for i in range(8): F['w%d' % i] = (lambda i=i: lp_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=11); OUT['molt_leaper'] = export('molt_leaper', CUR, F, {'fit': 1.9}); zero(root); R4 = root

# ---------------- Shellback: a low bug behind a wall of thick plates, their tops edged in bone so its front reads from above
PRE = 'sh_'; CUR = coll('molt_shellback')
root = joint('root'); body = joint('body', (0, 0, 0.5), root)
TR = [((0, -0.3, 0.0), 0.3, 0.2), ((0, 0.1, 0.08), 0.5, 0.34), ((0, 0.6, 0.06), 0.46, 0.3), ((0, 0.95, 0.0), 0.2, 0.14), ((0, 1.04, -0.02), 0.06, 0.05)]
loft('sh_trunk', TR, sides=14, m=chitin, parent=body, rough=0.07, seed=6)
for k in range(4): groove('sh_g%d' % k, TR, 0.12, 0.9, 0.3 + k * 1.57, 0.7, body, n=22, r=0.008, lift=0.006)
thorns_on('sh_t', TR, body, ((0.35, 1.5), (0.45, 2.0), (0.55, 1.3), (0.65, 1.75), (0.75, 1.5), (0.5, 2.5)), 0.24, 0.04, seed=7)
sacs('sh_', TR, body, 0.55, 0.15, 4, 0.1, seed=8)     # on its left flank
for k, y in enumerate((0.25, 0.6)): thorn('sh_flank%d' % k, surf(TR, u_at(TR, y), math.pi - 0.2), (-1, 0, 0.2), 0.24, 0.045, body, m=chitin_d)     # thorns on the right where the left has its sacs
tendrils('sh_', (0, 1.0, -0.01), body, 4, 0.34, 0.018, seed=9)
shd = joint('shield', (0, -0.25, 0.0), body)
def arc(R, a0, a1, n, z, y0=0.0): return [(math.sin(a0 + (a1 - a0) * i / (n - 1)) * R, y0 - math.cos(a0 + (a1 - a0) * i / (n - 1)) * R + R * 0.45, z) for i in range(n)]
for k, (R, z, hh, mm) in enumerate(((0.95, -0.12, 0.3, chitin), (0.86, 0.3, 0.26, chitin_hi), (0.7, 0.66, 0.2, chitin))):
    A = [-1.25 + 2.5 * i / 6 for i in range(7)]; pts = arc(R, -1.25, 1.25, 7, z, -0.02 * k)
    loft('sh_plate%d' % k, [(p, 0.07, hh * (0.55 if i in (0, 6) else 1.0)) for i, p in enumerate(pts)], sides=6, m=mm, parent=shd)
    loft('sh_edge%d' % k, [((p[0], p[1], p[2] + hh * (0.55 if i in (0, 6) else 1.0)), 0.075, 0.035) for i, p in enumerate(pts)], sides=4, m=bone, parent=shd)
    loft('sh_seam%d' % k, [((p[0] + math.sin(a) * 0.072, p[1] - math.cos(a) * 0.072, p[2] - hh * 0.15), 0.008, 0.008) for a, p in zip(A[1:-1], pts[1:-1])], sides=4, m=groove_m, parent=shd)     # the lit groove along each plate
    for i in (1, 3, 5): thorn('sh_pthorn%d_%d' % (k, i), (pts[i][0], pts[i][1] + 0.02, pts[i][2] + hh * 0.9), (0, 0.15, 1), 0.2 - 0.03 * k, 0.03, shd, m=chitin_d)
for a in (-0.7, 0.0, 0.7): spike('sh_boss', (math.sin(a) * 0.9, -math.cos(a) * 0.9 + 0.4, 0.0), (math.sin(a) * 1.3, -math.cos(a) * 1.3 + 0.4, 0.1), 0.08, sides=5, m=bone, parent=shd)
head = joint('head', (0, -0.3, -0.08), body)
loft('sh_skull', [((0, 0.06, 0.0), 0.16, 0.12), ((0, -0.1, 0.0), 0.2, 0.13), ((0, -0.24, -0.04), 0.1, 0.07)], sides=9, m=chitin_d, parent=head)
eyes('sh_', (0.15, -0.12, 0.08), 1.1, head)
for s in (1, -1): loft('sh_mandible', [((s * 0.08, -0.2, -0.04), 0.04, 0.03), ((s * 0.12, -0.32, -0.05), 0.03, 0.022), ((s * 0.04, -0.42, -0.06), 0.003, 0.003)], sides=5, m=bone, parent=head)
for i, (y, rz) in enumerate(((-0.05, -0.4), (0.3, 0.1), (0.65, 0.55))):
    mleg(str(i), body, (0.4, y, -0.12), rz, 0.34, 0.12, 0.5 - 0.12 + 0.12, 0.075, sides=6, reach2=0.6, tk=0.7)
rest(root)
def sh_walk(ph): zero(J('root')); walk(ph, 3, 0.26, 0.16, 0.015); turn('shield', z=0.04 * math.sin(ph)); turn('body', y=0.03 * math.sin(ph))
def sh_atk(): zero(J('root')); shift('body', y=-0.2); turn('body', x=0.08); turn('shield', x=0.12)
F = {'stand': lambda: zero(J('root')), 'atk': sh_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: sh_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=14); OUT['molt_shellback'] = export('molt_shellback', CUR, F, {'fit': 2.124}); zero(root); R5 = root

# ---------------- Elder Husk: old, towering, thorned like a dead tree; the great sac of acid swinging under it lit through its veins;
# it spits from far off and stamps on what comes close
PRE = 'eh_'; CUR = coll('molt_elder')
root = joint('root'); body = joint('body', (0, 0, 2.5), root)
TX = [((0, -1.0, -0.05), 0.4, 0.36), ((0, -0.5, 0.15), 0.75, 0.6), ((0, 0.2, 0.25), 0.85, 0.66), ((0, 0.9, 0.12), 0.6, 0.46), ((0, 1.3, 0.0), 0.3, 0.24), ((0, 1.42, -0.02), 0.12, 0.1)]
loft('eh_thorax', TX, sides=16, m=chitin, parent=body, rough=0.08, seed=11)
for k in range(5): groove('eh_g%d' % k, TX, 0.1, 0.88, 0.2 + k * 1.26, 0.6, body, n=30, r=0.016, lift=0.012)
for i, y in enumerate((-0.6, -0.2, 0.25, 0.7, 1.05)):     # a crest of great thorns down its back, raked toward the tail
    thorn('eh_spine%d' % i, surf(TX, u_at(TX, y), math.pi / 2, -0.04), (0, -0.25, 1), 1.0 - abs(i - 2) * 0.16, 0.12, body, m=bone_d if i % 2 else chitin_d)
thorns_on('eh_t', TX, body, ((0.25, 2.2), (0.4, 1.0), (0.5, 2.5), (0.62, 0.9), (0.7, 2.2), (0.3, 0.55), (0.82, 1.3)), 0.6, 0.08, seed=12)
for i, y in enumerate((-0.3, 0.35)): loft('eh_plate%d' % i, [((0.6, y - 0.3, 0.32), 0.12, 0.3), ((0.84, y, 0.3), 0.14, 0.34), ((0.62, y + 0.34, 0.26), 0.1, 0.24)], sides=6, m=chitin_hi, parent=body)     # old plates on its left; sacs grow round them
sacs('eh_', TX, body, 0.55, 0.45, 5, 0.2, seed=13)     # the growth on its left flank
for k, y in enumerate((-0.3, 0.3, 0.8)): thorn('eh_flank%d' % k, surf(TX, u_at(TX, y), math.pi - 0.3), (-1, 0, 0.3), 0.7, 0.1, body, m=chitin_d)     # thorns on the right
siphon('eh_', (0, 1.38, -0.02), 0.3, 0.12, body)
tendrils('eh_', (0, 1.44, -0.02), body, 7, 1.1, 0.05, seed=14, spread=5.0)
sac_j = joint('sac', (0, 0.75, -0.25), body)
SC, SA = (0, 0.5, -0.5), (0.95, 1.09, 1.0)
blob('eh_sac', 0.95, (1, 1.15, 1.05), SC, sub=2, m=sac, parent=sac_j, rough=0.04, seed=8)
for k, lam in enumerate((0.3, 1.25, 2.2, 3.4, 4.4, 5.4)):     # its veins, the light inside showing through them
    pts = [(SC[0] + SA[0] * 1.02 * math.sin(th) * math.cos(lam), SC[1] + SA[1] * 1.02 * math.sin(th) * math.sin(lam), SC[2] + SA[2] * 1.02 * math.cos(th)) for th in (0.35, 0.8, 1.3, 1.8, 2.3, 2.7)]
    loft('eh_vein%d' % k, [(p, 0.03, 0.03) for p in pts], sides=4, m=groove_m, parent=sac_j)
for k, (th, lam, r) in enumerate(((1.4, 0.7, 0.22), (1.9, 2.8, 0.18), (1.2, 4.0, 0.2), (2.2, 5.0, 0.15))):     # smaller sacs budding on it
    blob('eh_bud%d' % k, r, (1, 1, 0.9), (SC[0] + SA[0] * 0.95 * math.sin(th) * math.cos(lam), SC[1] + SA[1] * 0.95 * math.sin(th) * math.sin(lam), SC[2] + SA[2] * 0.95 * math.cos(th)), sub=1, m=sac_d, parent=sac_j)
loft('eh_stalk', [((0, 0.0, 0.1), 0.34, 0.3), ((0, 0.25, -0.1), 0.4, 0.36)], sides=10, m=flesh, parent=sac_j, cap=False)
neck = joint('neck', (0, -0.95, -0.05), body)
NK = [((0, 0.1, 0.0), 0.36, 0.32), ((0, -0.4, -0.2), 0.3, 0.27), ((0, -0.8, -0.55), 0.24, 0.22)]
loft('eh_neck', NK, sides=12, m=chitin, parent=neck, rough=0.06, seed=2)
loft('eh_neckband', [((0, -0.32, -0.16), 0.305, 0.275), ((0, -0.46, -0.25), 0.29, 0.262)], sides=12, m=flesh_d, parent=neck)
for i in range(2): thorn('eh_neckthorn%d' % i, (0, 0.0 - i * 0.4, 0.28 - i * 0.2), (0, -0.2, 1), 0.5 - i * 0.12, 0.07, neck, m=chitin_d)
head = joint('head', (0, -0.8, -0.55), neck)
loft('eh_skull', [((0, 0.1, 0.0), 0.26, 0.24), ((0, -0.2, -0.02), 0.34, 0.26), ((0, -0.5, -0.1), 0.22, 0.16)], sides=10, m=chitin_d, parent=head)
thorn('eh_horn', (0, -0.12, 0.22), (0, 0.3, 1), 0.7, 0.08, head, m=bone, rake=0.9)
blob('eh_maw', 0.09, (1, 0.6, 1), (0, -0.5, -0.12), sub=1, m=bio, parent=head)
eyes('eh_', (0.22, -0.26, 0.15), 2.2, head)
jaw = joint('jaw.L', (0.16, -0.48, -0.12), head)
loft('eh_mandible.L', [((0, 0, 0), 0.08, 0.06), ((0.14, -0.26, -0.04), 0.07, 0.05), ((0.05, -0.56, -0.08), 0.004, 0.004)], sides=6, m=bone, parent=jaw)
blob('eh_mandroot.L', 0.07, (1, 1, 0.8), (0, 0, 0), sub=1, m=flesh_d, parent=jaw); mirror_x(jaw)
jw2 = joint('fang.L', (0.08, -0.46, -0.22), head)
loft('eh_fang.L', [((0, 0, 0), 0.05, 0.05), ((0.04, -0.18, -0.12), 0.04, 0.04), ((0.0, -0.3, -0.3), 0.004, 0.004)], sides=5, m=bone, parent=jw2); mirror_x(jw2)
for i, (y, rz) in enumerate(((-0.6, -0.5), (0.1, 0.05), (0.85, 0.6))):
    mleg(str(i), body, (0.62, y, -0.2), rz, 1.0, 0.75, 2.5 - 0.2 + 0.75, 0.15, sides=7, reach2=0.45, tip=0.3, tk=0.9)
rest(root)
def eh_walk(ph):
    zero(J('root')); walk(ph, 3, 0.2, 0.14, 0.04); turn('sac', x=0.08 * math.sin(2 * ph), y=0.07 * math.sin(ph)); turn('neck', z=-0.07 * math.sin(ph), x=0.05 * math.sin(2 * ph)); turn('body', y=0.03 * math.sin(ph))
    turn('jaw.L', z=0.15 + 0.1 * math.sin(2 * ph)); turn('jaw.R', z=-0.15 - 0.1 * math.sin(2 * ph))
def eh_atk(): zero(J('root')); turn('neck', x=-0.5); turn('head', x=-0.25); turn('jaw.L', z=0.7); turn('jaw.R', z=-0.7); turn('fang.L', x=0.5); turn('fang.R', x=0.5); turn('body', x=-0.08); turn('sac', x=-0.15)
F = {'stand': lambda: zero(J('root')), 'atk': eh_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: eh_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=10); OUT['molt_elder'] = export('molt_elder', CUR, F, {'fit': 5.171}); zero(root); R6 = root

PRE = 'lp_'; lp_jump(); PRE = 'sh_'; sh_walk(1.0); PRE = 'eh_'; eh_walk(0.8)
for r in (R1, R2, R3): r.location = (0, 60, 0)
PIC2 = [lineup('molt_more', [R4, R5, R6], [5, 12, 0], [5.5 / 1.9, 12 / max(OUT['molt_shellback']['size']), 30 / max(OUT['molt_elder']['size'])], dist=75, target=(11, 0, 6), az=28, el=16, res=(1280, 640))]

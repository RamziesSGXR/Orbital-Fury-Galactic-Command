
# THE MOLT: Skitter (light), Mauler (medium), Rammer (heavy). Run in Blender after gc_kit.py. (molt_more.py adds the Leaper, the Shellback and the Elder Husk.)
# (the ground fight's guide, item 7; docs/ASSETS.md, "Each side's design language, everywhere") Direction E, "the thorn", as the
# Molt's ships (tools/blender/space_enemies.py, Ramzies' pick, 30 November 2026): grown, not built. Wet chitin in dark green-brown,
# glossy; spiral ridges twisting round each body with a sickly light down their grooves; thorns raked back all over; a growth of
# sacs on one flank, never both (no two alike); bone at the business end (rams, mandibles, claws, blades); frayed tendrils trailing
# from the tail, a siphon among them on the big ones. The side's colour is for marks, never paint. Same joints and moves as before,
# and each keeps its size in the game (fit: the old body's measure), so every frame the game asks for is still there.
import math
wipe()
# the ships' palette (space_enemies.py's ML); molt_ names: the game reads them as chitin and hide
chitin = mat('molt_chitin', '#2f3321', rough=0.32); chitin_d = mat('molt_chitin_dark', '#1b1d13', rough=0.32); chitin_hi = mat('molt_chitin_pale', '#4a4a2c', rough=0.3)
brown = mat('molt_brown', '#3a2c1c', rough=0.34); bone = mat('molt_bone', '#837862', rough=0.7); bone_d = mat('molt_bone_dark', '#5a5140', rough=0.72)
flesh = mat('molt_flesh', '#432a1f', rough=0.3); flesh_d = mat('molt_flesh_dark', '#22140e', rough=0.35)
sac = mat('molt_sac', '#3e4a1e', rough=0.2); sac_d = mat('molt_sac_dark', '#2a3214', rough=0.2); gland = mat('molt_gland_glow', '#6f8a2a', emit=1.0, rough=0.25)
groove_m = mat('molt_seam_glow', '#86b03a', emit=1.3); bio = mat('molt_bio_glow', '#b8e84e', emit=3.0); eye = mat('molt_eye', '#e0f29a', emit=2.5)
vent = mat('molt_vent_hot', '#a8d040', emit=2.4)
shell, shell2, dark, pale, hot, deep, black = chitin, chitin_hi, chitin_d, bone, bio, brown, chitin_d     # (older names molt_more.py and the sites may still use)
OUT = {}

def walk(ph, pairs, amp, lift, body_bob=0.012):
    for i in range(pairs):
        for s, sd in ((1, 'L'), (-1, 'R')):
            a = ph + (0 if (i + (0 if s > 0 else 1)) % 2 == 0 else math.pi)
            turn('hip%d.%s' % (i, sd), y=-s * lift * max(0.0, math.cos(a)), z=-s * amp * math.sin(a))
    shift('body', z=body_bob * math.sin(2 * ph))
def lerp(p, q, t): return tuple(p[i] + (q[i] - p[i]) * t for i in range(3))
def hsh(*a):
    h = math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719, 4.581)))) * 43758.5453; return h - math.floor(h)
def sec_at(secs, u):
    """Along a body lofted down Y (u 0..1, by its sections): the centre and the two radii there."""
    n = len(secs) - 1; f = min(n - 1e-6, max(0.0, u * n)); i = int(f); t = f - i; a, b = secs[i], secs[i + 1]
    return lerp(a[0], b[0], t), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t
def u_at(secs, y):
    """How far along a body's sections (u) a given Y falls."""
    n = len(secs) - 1
    for i in range(n):
        y0, y1 = secs[i][0][1], secs[i + 1][0][1]
        if (y0 - y) * (y1 - y) <= 0: return (i + (y - y0) / ((y1 - y0) or 1)) / n
    return 0.0 if y < secs[0][0][1] else 1.0
def surf(secs, u, th, lift=0.0):
    """A point on such a body: u along it, th round it (0 the +X flank, pi/2 the top), lift out from its skin."""
    c, rx, rz = sec_at(secs, u); return (c[0] + math.cos(th) * (rx + lift), c[1], c[2] + math.sin(th) * (rz + lift))
def groove(name, secs, u0, u1, th0, turns, parent, n=18, r=0.008, lift=0.004):
    """A spiral ridge twisting round a body, the sickly light down the groove beside it (the ships' lit grooves)."""
    P = [surf(secs, u0 + (u1 - u0) * k / n, th0 + turns * 2 * math.pi * k / n, lift) for k in range(n + 1)]
    loft(name, [(p, r, r) for p in P], sides=4, m=groove_m, parent=parent)
    Q = [surf(secs, u0 + (u1 - u0) * k / n, th0 + 0.2 + turns * 2 * math.pi * k / n, lift) for k in range(n + 1)]
    loft(name + '_ridge', [(p, r * 3.2, r * 3.2) for p in Q], sides=5, m=chitin_hi, parent=parent)
def thorn(name, base, out, L, r, parent, m=None, rake=0.8):
    """A thorn raked back: out from its root, sweeping toward the tail (+Y), thinning to a point."""
    o = Vector(out).normalized(); b = Vector((0, 1, 0)); p0 = Vector(base)
    p1 = p0 + o * L * 0.45 + b * L * 0.15 * rake; p2 = p0 + o * L * 0.8 + b * L * 0.65 * rake
    return loft(name, [(p0 - o * r, r, r), (p1, r * 0.55, r * 0.55), (p2, 0.003, 0.003)], sides=5, m=m or chitin_d, parent=parent)
def thorns_on(pre, secs, parent, spots, L, r, seed=0):
    for k, (u, th) in enumerate(spots):
        thorn(pre + 'thorn%d' % k, surf(secs, u, th), (math.cos(th), 0, math.sin(th)), L * (0.75 + 0.5 * hsh(k, seed)), r, parent, m=bone_d if hsh(k, seed, 3) < 0.3 else chitin_d)
def sacs(pre, secs, parent, u, th, n, r, seed=0):
    """A growth of sacs on one flank, glowing dimly from inside, flesh at their roots."""
    for k in range(n):
        uu = u + (hsh(k, seed) - 0.5) * 0.2; tt = th + (hsh(k, seed, 2) - 0.5) * 0.9; rr = r * (0.6 + 0.6 * hsh(k, seed, 5))
        c = Vector(surf(secs, uu, tt, rr * 0.25)); nrm = Vector((math.cos(tt), 0, math.sin(tt)))
        blob(pre + 'sac%d' % k, rr, (1, 1.2, 0.9), tuple(c), sub=2, m=sac if k % 3 else sac_d, parent=parent)
        blob(pre + 'sacroot%d' % k, rr * 0.75, (1, 1, 0.7), surf(secs, uu, tt, -rr * 0.15), sub=1, m=flesh, parent=parent)
        for v in (-0.35, 0.3):     # the light inside shows through its veins
            side = Vector((0, 1, 0)).cross(nrm).normalized()
            pts = [c + (nrm * math.cos(f) + Vector((0, 1.2, 0)) * math.sin(f) * 0.95 + side * v * 0.6) * rr * 0.97 for f in (-1.1, -0.55, 0.0, 0.55, 1.1)]
            loft(pre + 'vein%d' % k, [(tuple(q), rr * 0.07, rr * 0.07) for q in pts], sides=4, m=groove_m, parent=parent)
def tendrils(pre, at, parent, n, L, r, seed=0, droop=0.3, spread=3.0):
    """Frayed tendrils trailing from the tail, thin and curling, each its own way."""
    for k in range(n):
        a = 2 * math.pi * k / n + hsh(k, seed); sx, sz = math.cos(a), math.sin(a); Lk = L * (0.7 + 0.6 * hsh(k, seed, 4)); pts = []
        for j in range(4):
            t = j / 3; pts.append((at[0] + sx * r * spread * t + math.sin(t * 3 + k) * Lk * 0.08, at[1] + Lk * t, at[2] + sz * r * spread * t - droop * Lk * t * t))
        loft(pre + 'tendril%d' % k, [(pts[j], max(0.003, r * (1 - j / 3.3)), max(0.003, r * (1 - j / 3.3))) for j in range(4)], sides=4, m=flesh if k % 2 else brown, parent=parent)
def siphon(pre, at, L, r, parent):
    """The siphon they move by in space; on the ground it breathes spore smoke: a ring of flesh, the glow down its throat."""
    loft(pre + 'siphon', [(at, r, r), ((at[0], at[1] + L * 0.6, at[2]), r * 1.15, r * 1.15), ((at[0], at[1] + L, at[2]), r * 1.35, r * 1.35)], sides=10, m=flesh, parent=parent, cap=False)
    cyl(pre + 'throat', (at[0], at[1] + L * 0.3, at[2]), (at[0], at[1] + L * 0.32, at[2]), r * 1.05, m=vent, parent=parent, sides=10)
def eyes(pre, at, k, parent):
    """A cluster of small lit eyes each side: one big, two lesser."""
    x, y, z = at
    for s in (1, -1):
        blob(pre + 'eye', 0.045 * k, (1, 1, 1), (s * x, y, z), sub=1, m=eye, parent=parent)
        for dx, dy, dz, r in ((-0.03, -0.06, -0.01, 0.022), (0.02, 0.06, 0.012, 0.018)): blob(pre + 'eye_s', r * k, (1, 1, 1), (s * (x + dx * k), y + dy * k, z + dz * k), sub=1, m=eye, parent=parent)
def mleg(tag, parent, hip, rz, out, rise, drop, r, sides=6, reach2=0.75, tip=0.12, tk=1.0):
    """A Molt's leg (as gc_kit's leg(), on the +X side, mirrored): a chitin thigh with a thorn raked off it, a fleshy knee, a dark
    shin ending in a bone claw."""
    h = joint('hip%s.L' % tag, hip, parent); h.rotation_euler = (0, 0, rz)
    loft(PRE + 'thigh%s.L' % tag, [((0, 0, 0), r * 1.25, r * 1.25), ((out * 0.5, 0, rise * 0.62), r, r), ((out, 0, rise), r * 0.8, r * 0.8)], sides=sides, m=chitin, parent=h)
    k = joint('knee%s.L' % tag, (out, 0, rise), h)
    blob(PRE + 'kneejoint%s.L' % tag, r * 0.95, (1, 1, 1), (0, 0, 0), sub=1, m=flesh_d, parent=k)
    mid = (out * reach2 * 0.55, 0, -drop * 0.42); end = (out * reach2, 0, -drop)
    loft(PRE + 'shin%s.L' % tag, [((0, 0, 0), r, r), (mid, r * 0.7, r * 0.7), (end, max(0.004, r * tip), max(0.004, r * tip))], sides=sides, m=chitin_d, parent=k)
    loft(PRE + 'claw%s.L' % tag, [(lerp(mid, end, 0.7), r * 0.38, r * 0.38), (lerp(mid, end, 0.86), r * 0.25, r * 0.25), (end, 0.004, 0.004)], sides=sides, m=bone, parent=k)
    thorn(PRE + 'legthorn%s.L' % tag, (out * 0.8, 0, rise * 0.9 + r * 0.6), (0.35, 0, 1), r * 3.0 * tk, r * 0.5, h)
    mirror_x(h); return h

# ---------------- Skitter: small, fast, all legs and jaws
PRE = 'sk_'; CUR = coll('molt_L_skitter')
root = joint('root'); body = joint('body', (0, 0, 0.42), root)
TH = [((0, -0.30, 0.00), 0.09, 0.07), ((0, -0.18, 0.03), 0.20, 0.13), ((0, 0.02, 0.05), 0.23, 0.16), ((0, 0.20, 0.03), 0.15, 0.11), ((0, 0.28, 0.02), 0.09, 0.08)]
loft('sk_thorax', TH, sides=12, m=chitin, parent=body, rough=0.05, seed=2)
loft('sk_plate', [((0, -0.2, 0.1), 0.12, 0.05), ((0, 0.02, 0.155), 0.16, 0.065), ((0, 0.22, 0.09), 0.1, 0.04)], sides=8, m=chitin_d, parent=body)
for k in range(2): groove('sk_tg%d' % k, TH, 0.2, 0.8, 0.5 + k * 1.9, 0.3, body, n=10, r=0.004)
thorns_on('sk_t', TH, body, ((0.45, 2.2), (0.55, 0.9), (0.7, 2.4)), 0.1, 0.018, seed=1)
blob('sk_waist', 0.07, (1, 1.2, 0.9), (0, 0.27, 0.03), sub=1, m=flesh_d, parent=body)
abd = joint('abd', (0, 0.26, 0.03), body)
AB = [((0, 0.00, 0.00), 0.09, 0.08), ((0, 0.14, 0.05), 0.22, 0.18), ((0, 0.32, 0.09), 0.27, 0.22), ((0, 0.50, 0.10), 0.24, 0.20), ((0, 0.66, 0.08), 0.17, 0.14), ((0, 0.78, 0.05), 0.09, 0.08), ((0, 0.88, 0.06), 0.03, 0.03)]
loft('sk_abdomen', AB, sides=12, m=chitin, parent=abd, rough=0.1, seed=3)
for k in range(3): groove('sk_ag%d' % k, AB, 0.1, 0.88, 0.3 + k * 2.09, 1.3, abd, n=24, r=0.0045)
thorns_on('sk_a', AB, abd, ((0.3, 1.5), (0.42, 2.1), (0.5, 1.1), (0.6, 1.7), (0.7, 2.3), (0.38, 0.6)), 0.16, 0.026, seed=2)
sacs('sk_', AB, abd, 0.45, 0.15, 3, 0.07, seed=4)     # on its left flank
tendrils('sk_', (0, 0.84, 0.06), abd, 3, 0.22, 0.012, seed=5)
head = joint('head', (0, -0.30, 0.0), body)
loft('sk_skull', [((0, 0.04, 0.0), 0.10, 0.08), ((0, -0.08, 0.01), 0.16, 0.11), ((0, -0.20, -0.01), 0.13, 0.08), ((0, -0.28, -0.03), 0.06, 0.04)], sides=9, m=chitin_d, parent=head)
spike('sk_ram', (0, -0.08, 0.08), (0, -0.33, 0.05), 0.04, sides=5, m=bone, parent=head, flat=0.55)     # a bone ram on the brow
eyes('sk_', (0.11, -0.14, 0.07), 1.0, head)
for s in (1, -1): spike('sk_feeler', (s * 0.05, -0.10, 0.09), (s * 0.22, -0.42, 0.30), 0.014, sides=4, m=brown, parent=head)
jaw = joint('jaw.L', (0.07, -0.24, -0.04), head)
loft('sk_mandible.L', [((0, 0, 0), 0.045, 0.03), ((0.07, -0.12, 0), 0.04, 0.025), ((0.06, -0.24, 0), 0.028, 0.02), ((-0.02, -0.33, 0), 0.004, 0.004)], sides=5, m=bone, parent=jaw)
blob('sk_mandroot.L', 0.04, (1, 1, 0.8), (0, 0, 0), sub=1, m=flesh_d, parent=jaw)
mirror_x(jaw)
for i, (y, rz, reach) in enumerate(((-0.17, -0.62, 1.0), (0.0, 0.05, 1.08), (0.17, 0.66, 1.15))):
    mleg(str(i), body, (0.15, y, -0.03), rz, 0.32 * reach, 0.22, 0.61, 0.04, reach2=0.75)
rest(root)
def sk_walk(ph):
    zero(J('root')); walk(ph, 3, 0.34, 0.22)
    turn('abd', z=0.09 * math.sin(ph), x=0.04 * math.sin(2 * ph)); turn('head', z=-0.06 * math.sin(ph)); turn('jaw.L', z=0.12 + 0.1 * math.sin(2 * ph)); turn('jaw.R', z=-0.12 - 0.1 * math.sin(2 * ph))
def sk_atk(): zero(J('root')); turn('jaw.L', z=0.55); turn('jaw.R', z=-0.55); turn('head', x=-0.25); turn('abd', x=0.3); shift('body', y=-0.06)
F = {'stand': lambda: zero(J('root')), 'atk': sk_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: sk_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=6); OUT['molt_L'] = export('molt_L', CUR, F, {'fit': 2.054}); zero(root); R1 = root

# ---------------- Mauler: reared up, two great scythes of bone, four legs
PRE = 'ma_'; CUR = coll('molt_M_mauler')
root = joint('root'); body = joint('body', (0, 0, 0.66), root)
TH = [((0, -0.24, 0.02), 0.15, 0.13), ((0, -0.08, 0.03), 0.26, 0.21), ((0, 0.12, 0.02), 0.25, 0.2), ((0, 0.26, 0.0), 0.14, 0.12)]
loft('ma_thorax', TH, sides=12, m=chitin, parent=body, rough=0.08, seed=5)
for k in range(2): groove('ma_tg%d' % k, TH, 0.15, 0.85, 0.6 + k * 1.6, 0.35, body, n=10, r=0.005)
thorns_on('ma_t', TH, body, ((0.4, 2.0), (0.6, 0.7), (0.75, 2.5)), 0.14, 0.026, seed=3)
blob('ma_waist', 0.1, (1, 1.2, 0.9), (0, 0.25, 0.0), sub=1, m=flesh_d, parent=body)
abd = joint('abd', (0, 0.24, 0.0), body)
AB = [((0, 0.0, 0.0), 0.13, 0.11), ((0, 0.18, 0.02), 0.27, 0.22), ((0, 0.42, 0.03), 0.33, 0.26), ((0, 0.68, 0.0), 0.28, 0.22), ((0, 0.9, -0.05), 0.17, 0.14), ((0, 1.08, -0.1), 0.07, 0.06), ((0, 1.18, -0.08), 0.03, 0.03)]
loft('ma_abdomen', AB, sides=12, m=chitin, parent=abd, rough=0.1, seed=9)
loft('ma_abdband', [((0, 0.5, 0.021), 0.322, 0.256), ((0, 0.62, 0.007), 0.3, 0.239)], sides=12, m=brown, parent=abd)     # a soft band of wet brown between two plates
for k in range(4): groove('ma_ag%d' % k, AB, 0.08, 0.9, 0.2 + k * 1.57, 1.2, abd, n=26, r=0.006)
thorns_on('ma_a', AB, abd, ((0.25, 1.6), (0.38, 2.2), (0.48, 1.2), (0.58, 1.8), (0.68, 2.4), (0.78, 1.5), (0.4, 2.9)), 0.24, 0.035, seed=4)
sacs('ma_', AB, abd, 0.42, 0.2, 4, 0.1, seed=6)     # on its left flank
tendrils('ma_', (0, 1.13, -0.08), abd, 4, 0.32, 0.016, seed=7)
chest = joint('chest', (0, -0.2, 0.04), body)
CH = [((0, 0.06, -0.03), 0.17, 0.15), ((0, -0.12, 0.14), 0.2, 0.17), ((0, -0.3, 0.34), 0.17, 0.14), ((0, -0.42, 0.5), 0.11, 0.1)]
loft('ma_chest', CH, sides=12, m=chitin, parent=chest, rough=0.05, seed=2)
for i in range(2): thorn('ma_ridge%d' % i, (0, -0.06 - i * 0.16, 0.26 + i * 0.17), (0, 0.3, 1), 0.24, 0.035, chest, m=bone_d)
groove('ma_cg', CH, 0.1, 0.9, -0.5, 0.4, chest, n=10, r=0.005)
head = joint('head', (0, -0.42, 0.5), chest)
loft('ma_skull', [((0, 0.06, 0.02), 0.1, 0.09), ((0, -0.06, 0.02), 0.19, 0.12), ((0, -0.2, -0.04), 0.13, 0.08), ((0, -0.3, -0.1), 0.05, 0.04)], sides=9, m=chitin_d, parent=head)
thorn('ma_horn', (0, -0.02, 0.1), (0, 0.3, 1), 0.36, 0.05, head, m=bone, rake=0.9)
spike('ma_ram', (0, -0.14, 0.06), (0, -0.4, 0.0), 0.05, sides=5, m=bone, parent=head, flat=0.55)
blob('ma_gland', 0.12, (1, 1.2, 1), (0, -0.2, 0.22), sub=2, m=gland, parent=chest); blob('ma_maw', 0.05, (1, 1, 0.7), (0, -0.27, -0.09), sub=1, m=bio, parent=head)
eyes('ma_', (0.15, -0.1, 0.07), 1.3, head)
for s in (1, -1): spike('ma_fang', (s * 0.06, -0.26, -0.1), (s * 0.02, -0.4, -0.2), 0.03, sides=4, m=bone, parent=head)
# the scythes: an upper arm, then a long flat blade of bone from the elbow, serrated along its inner edge
arm = joint('arm.L', (0.17, -0.3, 0.3), chest)
loft('ma_upper.L', [((0, 0, 0), 0.07, 0.07), ((0.1, -0.12, 0.12), 0.06, 0.06), ((0.16, -0.2, 0.3), 0.055, 0.055)], sides=6, m=chitin, parent=arm)
elb = joint('elbow.L', (0.16, -0.2, 0.3), arm)
blob('ma_elbowjoint.L', 0.06, (1, 1, 1), (0, 0, 0), sub=1, m=flesh_d, parent=elb)
BL = [((0, 0, 0), 0.07, 0.05), ((0.0, -0.2, 0.06), 0.085, 0.03), ((-0.02, -0.5, -0.02), 0.06, 0.022), ((-0.05, -0.78, -0.22), 0.004, 0.004)]
loft('ma_blade.L', BL, sides=6, m=[chitin_d, bone], seg_mats=[0, 1, 1], parent=elb)
for k, t in enumerate((1.2, 1.45, 1.7, 1.95)):
    q = int(t); u = t - q; p = lerp(BL[q][0], BL[q + 1][0], u); w = BL[q][1] + (BL[q + 1][1] - BL[q][1]) * u
    spike('ma_serr.L', (p[0] - w * 0.6, p[1], p[2]), (p[0] - w * 0.6 - 0.05, p[1] + 0.03, p[2]), 0.016, sides=4, m=bone, parent=elb, flat=0.5)
mirror_x(arm)
for i, (y, rz) in enumerate(((-0.06, -0.3), (0.14, 0.75))):
    mleg(str(i), body, (0.2, y, -0.05), rz, 0.46, 0.3, 0.66 - 0.05 + 0.3, 0.055, reach2=0.7)
rest(root)
def ma_walk(ph):
    zero(J('root')); walk(ph, 2, 0.36, 0.22, 0.02)
    turn('abd', z=0.1 * math.sin(ph)); turn('chest', z=-0.05 * math.sin(ph), x=0.03 * math.sin(2 * ph)); turn('head', z=-0.08 * math.sin(ph))
    turn('arm.L', x=0.12 * math.sin(ph)); turn('arm.R', x=-0.12 * math.sin(ph))
def ma_atk():     # it spits: reared back, head thrown forward, scythes spread
    zero(J('root')); turn('chest', x=-0.22); turn('head', x=0.5); turn('arm.L', z=0.5, x=-0.2); turn('arm.R', z=-0.5, x=-0.2); turn('abd', x=-0.2); shift('body', y=0.05)
F = {'stand': lambda: zero(J('root')), 'atk': ma_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: ma_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=6); OUT['molt_M'] = export('molt_M', CUR, F, {'fit': 2.984}); zero(root); R2 = root

# ---------------- Rammer: a charging fortress under a domed shell, a bone ram out front between two horns
PRE = 'sb_'; CUR = coll('molt_H_rammer')
root = joint('root'); body = joint('body', (0, 0, 0.78), root)
SH = [((0, -0.98, -0.06), 0.24, 0.16), ((0, -0.7, 0.1), 0.66, 0.42), ((0, -0.2, 0.24), 0.95, 0.62), ((0, 0.4, 0.26), 1.0, 0.66), ((0, 0.9, 0.16), 0.8, 0.5), ((0, 1.2, 0.02), 0.42, 0.26), ((0, 1.36, -0.04), 0.12, 0.08)]
loft('sb_shell', SH, sides=16, m=chitin, parent=body, rough=0.07, seed=4)
loft('sb_belly', [((0, -0.8, -0.2), 0.3, 0.14), ((0, -0.2, -0.3), 0.6, 0.2), ((0, 0.6, -0.3), 0.6, 0.2), ((0, 1.1, -0.2), 0.3, 0.12)], sides=10, m=brown, parent=body)
loft('sb_rim', [((0, -0.65, 0.02), 0.68, 0.3), ((0, -0.2, 0.06), 0.98, 0.38), ((0, 0.4, 0.08), 1.03, 0.4), ((0, 0.9, 0.0), 0.83, 0.3), ((0, 1.15, -0.06), 0.46, 0.18)], sides=16, m=chitin_d, parent=body)     # the dark lip where the shell meets the body
for k in range(5): groove('sb_g%d' % k, SH, 0.1, 0.9, 0.2 + k * 0.75, 0.55, body, n=28, r=0.014, lift=0.01)
thorns_on('sb_t', SH, body, ((0.22, 1.4), (0.3, 2.2), (0.38, 1.6), (0.46, 1.05), (0.5, 2.0), (0.58, 1.5), (0.64, 2.5), (0.7, 1.15), (0.76, 1.8), (0.4, 2.7), (0.56, 0.75), (0.82, 1.4), (0.3, 0.6), (0.62, 2.85)), 0.5, 0.075, seed=8)
for i, y in enumerate((-0.45, -0.05, 0.4, 0.82)): thorn('sb_ridge%d' % i, (0, y, 0.78 - abs(i - 1.5) * 0.08), (0, -0.2, 1), 0.48 - abs(i - 1.5) * 0.06, 0.09, body, m=bone_d)
sacs('sb_', SH, body, 0.48, -0.15, 6, 0.2, seed=9)     # the growth on its left flank
for k, y in enumerate((-0.35, 0.15, 0.6)): thorn('sb_flank%d' % k, surf(SH, u_at(SH, y), math.pi - 0.15), (-1, 0, 0.25), 0.42, 0.08, body, m=chitin_d)     # thorns on the right where the left has its sacs
siphon('sb_', (0, 1.3, -0.04), 0.22, 0.13, body)
tendrils('sb_', (0, 1.36, -0.04), body, 6, 0.6, 0.035, seed=10, spread=5.0)
head = joint('head', (0, -0.95, -0.12), body)
loft('sb_skull', [((0, 0.12, 0.02), 0.26, 0.2), ((0, -0.1, 0.0), 0.3, 0.2), ((0, -0.32, -0.06), 0.2, 0.13), ((0, -0.44, -0.1), 0.08, 0.06)], sides=10, m=chitin_d, parent=head)
loft('sb_ram', [((0, -0.05, 0.16), 0.16, 0.08), ((0, -0.4, 0.12), 0.12, 0.07), ((0, -0.72, 0.05), 0.06, 0.04), ((0, -0.86, 0.0), 0.004, 0.004)], sides=6, m=bone, parent=head)     # the bone ram
for k in range(3): box('sb_ramridge', (0.012, 0.1, 0.05), (0, -0.15 - k * 0.17, 0.2 - k * 0.04), m=bone_d, parent=head)
eyes('sb_', (0.22, -0.2, 0.1), 1.2, head)
for s in (1, -1):
    loft('sb_horn', [((s * 0.08, -0.16, 0.12), 0.1, 0.09), ((s * 0.16, -0.5, 0.32), 0.075, 0.065), ((s * 0.3, -0.85, 0.42), 0.05, 0.045), ((s * 0.34, -1.08, 0.7), 0.004, 0.004)], sides=6, m=bone, parent=head)
    for k in range(3): blob('sb_hornring', 0.06 - k * 0.008, (1, 1, 0.5), lerp((s * 0.12, -0.33, 0.22), (s * 0.3, -0.85, 0.42), 0.15 + k * 0.28), sub=1, m=bone_d, parent=head)
jaw = joint('jaw.L', (0.12, -0.38, -0.12), head)
loft('sb_mandible.L', [((0, 0, 0), 0.07, 0.05), ((0.08, -0.16, 0), 0.06, 0.04), ((0.02, -0.34, 0), 0.004, 0.004)], sides=6, m=bone, parent=jaw)
mirror_x(jaw)
for i, (y, rz) in enumerate(((-0.55, -0.45), (0.05, 0.05), (0.65, 0.5))):
    mleg(str(i), body, (0.62, y, -0.26), rz, 0.52, 0.16, 0.78 - 0.26 + 0.16, 0.12, sides=7, reach2=0.55, tk=0.7)
rest(root)
def sb_walk(ph):
    zero(J('root')); walk(ph, 3, 0.2, 0.16, 0.02)
    turn('body', y=0.03 * math.sin(ph)); turn('head', z=-0.05 * math.sin(ph), x=0.04 * math.sin(2 * ph))
def sb_atk(): zero(J('root')); turn('body', x=-0.16); turn('head', x=-0.35); turn('jaw.L', z=0.5); turn('jaw.R', z=-0.5)
F = {'stand': lambda: zero(J('root')), 'atk': sb_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: sb_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=6); OUT['molt_H'] = export('molt_H', CUR, F, {'fit': 3.438}); zero(root); R3 = root

PRE = 'sk_'; sk_walk(0.9); PRE = 'ma_'; ma_walk(2.2); PRE = 'sb_'; sb_walk(0.6)
PIC = [lineup('molt_lineup', [R1, R2, R3], [2.6, 4.6, 0], [0.9, 1.5, 2.3], dist=17, target=(3.6, 0.6, 1.0), az=28, el=24, res=(1280, 640)),
       shot('molt_top', dist=19, target=(3.6, 0.6, 0.5), az=0, el=62, res=(1280, 640))]

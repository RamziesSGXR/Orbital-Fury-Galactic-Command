# THE TALON: Skirmisher (light), Raptor Rider (medium), War Beast (heavy). Run in Blender after gc_kit.py.
# (the ground fight's guide, item 7; docs/ASSETS.md, "Each side's design language, everywhere") Direction C, "the crescent", as the
# Talon's ships (tools/blender/space_enemies.py, Ramzies' pick, 30 November 2026): relic predators, the last of an old empire. Long,
# fast lizards in scaled hide, darker down the back and pale beneath, gold eyes under a heavy brow; their war gear what is left of
# what they were: old bronze gone green in its creases and patched with odd plate, worn leather and cloth. Their sign is the
# crescent, horns forward: the crests of their helms, their shields, the guards of their spears, the War Beast's great blade with
# the beam lance in its mouth. Violet only where the relic tech still works: a shield's edge, a beam's point. The side's colour is
# for marks, never paint. Same joints and moves as before, so every frame the game asks for is still there.
import math
wipe()
# the ships' palette (space_enemies.py's TL) for what they made; names the game's surface detail reads as metal, leather, wood
bronze = mat('tk_bronze', '#7a5c36', rough=0.46, metal=0.35); bronze_hi = mat('tk_bronze_hi', '#b38d55', rough=0.36, metal=0.4)
bronze_d = mat('tk_bronze_d', '#4d3923', rough=0.52, metal=0.35); verd = mat('tk_verdigris', '#4b5f55', rough=0.88, metal=0.1)
patch = mat('tk_patch', '#55504a', rough=0.6, metal=0.35); patch_d = mat('tk_patch_d', '#302c28', rough=0.65, metal=0.3)
seam = mat('tk_seam', '#15110d', rough=0.85, metal=0.2); rivet_m = mat('tk_rivet', '#a48c64', rough=0.5, metal=0.4)
stone = mat('tk_stone', '#6f675c', rough=0.92)
shield = mat('tk_shield_glow', '#9a62ff', emit=1.7); beam = mat('tk_beam_glow', '#dcc8ff', emit=7.0); vane = mat('tk_vane_glow', '#7d4fd8', emit=1.1)
rad = mat('tk_radiator_glow', '#5a2010', emit=1.0)
leather = mat('tk_leather', '#4a3424', rough=0.8); leather_d = mat('tk_leather_d', '#2c1f16', rough=0.85); wood = mat('tk_wood', '#3b2c20')
cloth = mat('tk_cloth', '#54463a', rough=0.95); cloth_r = mat('tk_cloth_red', '#5a2a1f', rough=0.95)
# the living (tl_: the game reads them as scaled hide)
hide = mat('tl_hide', '#4f5240', rough=0.7); hide_d = mat('tl_hide_dark', '#2f3127', rough=0.7); belly = mat('tl_belly', '#8d8166', rough=0.75)
mount = mat('tl_scale', '#6a573c', rough=0.7); mount_d = mat('tl_scale_dark', '#3a2e21', rough=0.7)
beast = mat('tl_beast_hide', '#504a40', rough=0.8); beast_d = mat('tl_beast_dark', '#2e2a25', rough=0.8)
bone = mat('tl_bone', '#b3a78b', rough=0.7); horn = mat('tl_horn', '#2d261f', rough=0.5); eye = mat('tl_eye', '#e8b040', emit=1.4)
hide2, dark, scale, scale2, black, lime, cyan = hide, hide_d, mount, mount_d, horn, shield, shield     # (older names talon_more.py and the sites may still use)
OUT = {}

def orient(loc, fwd=(0, -1, 0), up=(0, 0, 1)):
    """A matrix that sets a part built facing -Y (its Z up) at loc, facing fwd, its up toward up."""
    f = Vector(fwd).normalized(); x = Vector(up).cross(f)
    if x.length < 1e-6: x = Vector((1, 0, 0))
    x.normalize(); y = -f; z = x.cross(y)
    m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = Vector(loc); return m
def hsh(*a):
    h = math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719, 4.581)))) * 43758.5453; return h - math.floor(h)
CRES = [(-0.5, 0.0), (-0.2, 0.5), (0.26, 0.42), (0.5, 0.16), (0.5, -0.16), (0.26, -0.42), (-0.2, -0.5)]
def crescent(name, M, R, wr, hz, parent, gap=0.8, span=None, n=16, rx=None, lift=0.0, seed=0, edge=True, rads=True, horns=False):
    """The Talon's sign, as on their ships: a blade bent round into a crescent, horns forward, built in its own plane (local XY,
    -Y forward) and set by M (orient). Its face bronze in panels, old patches and verdigris among them; the outer edge a band of
    dull-red radiator panels (rads); the inner edge a blade lit violet, the shield (edge); a beam's glint at each horn (horns).
    R: the blade's middle from the centre (rx across, if not round); wr: its width at the widest; hz: its thickness; gap: how far
    each horn stands from straight ahead (radians), or span (a0, a1) for part of the ring; lift: the horns rise by it."""
    rx = rx or R; a0, a1 = span or (-math.pi / 2 + gap, 3 * math.pi / 2 - gap)
    bm = bmesh.new(); rings = []; inner = []; tips = []; Z = Vector((0, 0, 1))
    for i in range(n + 1):
        t = i / n; a = a0 + (a1 - a0) * t; s = max(0.02, math.sin(math.pi * t)) ** 0.7
        w = wr * s; h = hz * max(0.25, s)
        c = Vector((rx * math.cos(a), R * math.sin(a), lift * (1 - math.sin(math.pi * t)) ** 2))
        u = Vector((math.cos(a) / rx, math.sin(a) / R, 0)).normalized()
        rings.append([bm.verts.new(M @ (c + u * (w * px) + Z * (h * pz))) for px, pz in CRES])
        if 0.06 < t < 0.94: inner.append(M @ (c - u * (w * 0.47)))
        if i in (0, n): tips.append(M @ c)
    for i in range(n):
        t = (i + 0.5) / n; r = hsh(i, seed, 1.3)
        top = 3 if r < 0.12 else 4 if r < 0.2 else 1 if r < 0.38 else 0
        for k in range(7):
            f = bm.faces.new((rings[i][k], rings[i][(k + 1) % 7], rings[i + 1][(k + 1) % 7], rings[i + 1][k]))
            f.material_index = 1 if k in (0, 6) else top if k == 1 else (5 if rads and i % 2 == 0 and 0.14 < t < 0.86 else 2) if k == 3 else (6 if hsh(i, seed, 7.1) < 0.3 else 2) if k == 5 else 2
    for rg in (rings[0], rings[-1]):
        try: bm.faces.new(rg).material_index = 2
        except ValueError: pass
    o = _obj(name, bm, [bronze, bronze_hi, bronze_d, patch, verd, rad, patch_d], parent)
    if edge and len(inner) > 1: loft(name + '_edge', [(p, hz * 0.2, hz * 0.2) for p in inner], sides=4, m=shield, parent=parent)
    if horns:
        for k, p in enumerate(tips): blob(name + '_beam%d' % k, max(0.006, hz * 0.5), (1, 1, 1), tuple(p), sub=1, m=beam, parent=parent)
    return o
def rivets(pre, pts, r, parent, m=None):
    for k, p in enumerate(pts): box(pre + 'rv%d' % k, (r, r, r), p, m=m or rivet_m, parent=parent, bevel=r * 0.3)
def band(name, a, b, r, parent, m=None, sides=10):
    """A ring of bronze round a limb or a shaft, from a to b."""
    return loft(name, [(a, r, r), (b, r, r)], sides=sides, m=m or bronze, parent=parent, cap=False)
def lerp(p, q, t): return tuple(p[i] + (q[i] - p[i]) * t for i in range(3))

def lizard_head(parent, at, k=1.0, pre='', crest=3, skin=None, helm='crest'):
    """A long-snouted head: scaled skin darker down the top, a heavy brow over each gold eye, nostrils, a jaw that opens with a
    row of teeth; helm 'crest': an old bronze helm with a crescent round its crown, horns forward over the brow; 'chamfron': a
    mount's bronze plate down the snout. Returns its joint."""
    sk, skd, skb = skin or (hide, hide_d, belly)
    K = lambda *v: tuple(x * k for x in v)
    h = joint(pre + 'head', at, parent)
    loft(PRE + pre + 'skull', [(K(0, 0.09, 0.03), 0.08 * k, 0.08 * k), (K(0, -0.03, 0.05), 0.12 * k, 0.1 * k), (K(0, -0.2, 0.03), 0.09 * k, 0.065 * k), (K(0, -0.38, 0.0), 0.05 * k, 0.035 * k)], sides=8, m=sk, parent=h)
    loft(PRE + pre + 'skulltop', [(K(0, 0.1, 0.09), 0.035 * k, 0.03 * k), (K(0, -0.03, 0.125), 0.05 * k, 0.035 * k), (K(0, -0.2, 0.072), 0.04 * k, 0.03 * k), (K(0, -0.36, 0.02), 0.02 * k, 0.018 * k)], sides=6, m=skd, parent=h)
    j = joint(pre + 'jaw', K(0, -0.04, -0.03), h)
    loft(PRE + pre + 'jawbone', [(K(0, 0.02, 0), 0.085 * k, 0.035 * k), (K(0, -0.16, -0.02), 0.07 * k, 0.03 * k), (K(0, -0.32, -0.02), 0.035 * k, 0.02 * k)], sides=6, m=skb, parent=j)
    loft(PRE + pre + 'throat', [(K(0, 0.04, -0.01), 0.07 * k, 0.03 * k), (K(0, -0.1, -0.035), 0.05 * k, 0.02 * k)], sides=6, m=skd, parent=j)
    for s in (1, -1):
        blob(PRE + pre + 'eye', 0.022 * k, (1, 1.3, 1), K(s * 0.1, -0.09, 0.08), sub=1, m=eye, parent=h)
        loft(PRE + pre + 'brow', [(K(s * 0.07, 0.0, 0.125), 0.03 * k, 0.018 * k), (K(s * 0.1, -0.09, 0.11), 0.026 * k, 0.016 * k), (K(s * 0.085, -0.16, 0.085), 0.01 * k, 0.01 * k)], sides=5, m=skd, parent=h)
        for i in range(3): spike(PRE + pre + 'tooth', K(s * 0.048, -0.16 - i * 0.07, 0.0), K(s * 0.048, -0.17 - i * 0.07, -0.05), 0.011 * k, sides=4, m=bone, parent=h)
        box(PRE + pre + 'nostril', K(0.018, 0.02, 0.012), K(s * 0.026, -0.35, 0.042), m=seam, parent=h)
    if helm == 'crest':
        loft(PRE + pre + 'helm', [(K(0, 0.1, 0.065), 0.086 * k, 0.06 * k), (K(0, -0.04, 0.095), 0.125 * k, 0.07 * k)], sides=10, m=bronze, parent=h)
        loft(PRE + pre + 'nasal', [(K(0, -0.04, 0.13), 0.045 * k, 0.025 * k), (K(0, -0.2, 0.085), 0.03 * k, 0.02 * k)], sides=6, m=bronze_hi, parent=h)
        for s in (1, -1): box(PRE + pre + 'cheek', K(0.012, 0.07, 0.055), K(s * 0.112, 0.01, 0.04), m=bronze_d, parent=h, bevel=0.004 * k)
        if crest: crescent(PRE + pre + 'crest', orient(K(0, 0.025, 0.12)), 0.11 * k, 0.05 * k, 0.016 * k, h, gap=0.8, rx=0.12 * k, n=12, lift=0.05 * k, edge=False, rads=False, seed=crest)
    elif helm == 'chamfron':
        loft(PRE + pre + 'chamfron', [(K(0, 0.02, 0.135), 0.07 * k, 0.03 * k), (K(0, -0.12, 0.105), 0.07 * k, 0.03 * k), (K(0, -0.28, 0.05), 0.04 * k, 0.02 * k)], sides=8, m=bronze, parent=h)
    return h

def arm_kit(pre, sho, elb, L1, L2, r, patched=False):
    """A Talon's arm under its war gear: a bronze pauldron in two lames, a vambrace, a cloth wrap at the wrist, a clawed hand."""
    blob(pre + 'shoulder.L', r * 1.4, (1, 1, 1), (0, 0, 0), sub=1, m=hide, parent=sho)
    blob(pre + 'pauldron.L', r * 1.8, (1.0, 1.05, 0.62), (r * 0.3, 0, r * 0.5), sub=2, m=bronze, parent=sho)
    blob(pre + 'lame.L', r * 1.7, (1.0, 1.05, 0.34), (r * 0.6, 0, -r * 0.7), sub=2, m=bronze_d, parent=sho)
    loft(pre + 'upper.L', [((0, 0, 0), r, r), ((0, 0, -L1), r * 0.8, r * 0.8)], sides=7, m=hide, parent=sho)
    loft(pre + 'fore.L', [((0, 0, 0), r * 0.9, r * 0.9), ((0, 0, -L2), r * 0.7, r * 0.7)], sides=7, m=hide, parent=elb)
    loft(pre + 'vambrace.L', [((0, 0, -L2 * 0.2), r * 1.08, r * 1.08), ((0, 0, -L2 * 0.68), r * 0.98, r * 0.98)], sides=8, m=bronze, parent=elb, cap=False)
    loft(pre + 'wrap.L', [((0, 0, -L2 * 0.72), r * 0.9, r * 0.9), ((0, 0, -L2 * 0.92), r * 0.82, r * 0.82)], sides=7, m=cloth, parent=elb, cap=False)
    blob(pre + 'hand.L', r * 0.95, (1, 1, 1), (0, 0, -L2 - r * 0.2), sub=1, m=hide_d, parent=elb)
    for dx in (-0.4, 0, 0.4): spike(pre + 'claw.L', (dx * r, -r * 0.5, -L2 - r * 0.6), (dx * r * 1.1, -r * 1.1, -L2 - r * 1.5), r * 0.22, sides=4, m=horn, parent=elb)
def cuirass(pre, tor, z0, zm, z1, r0, rm, r1, emit_z, parent=None):
    """A bronze breastplate in two shells over the chest's front (radii (x, y) at each height, a little out from the hide), an odd
    plate patched onto it, a rim gone green, rivets along its top, and the shield's emitter at its heart: a violet crystal in a bezel."""
    a = (-math.pi / 2 - 1.25, -math.pi / 2 + 1.25)
    shell(pre + 'cuirass', (0, 0), r0, rm, (z0, zm), a, 10, 0.012, bronze, tor); shell(pre + 'cuirass2', (0, 0), rm, r1, (zm, z1), a, 10, 0.012, bronze, tor)
    pz = (zm + z1) / 2; pr = lerp((*rm, 0), (*r1, 0), 0.5)
    shell(pre + 'patch', (0, 0), (pr[0] + 0.012, pr[1] + 0.012), (r1[0] + 0.012, r1[1] + 0.012), (pz - 0.04, z1 - 0.03), (-math.pi / 2 + 0.25, -math.pi / 2 + 0.85), 4, 0.007, patch, tor)
    shell(pre + 'rim', (0, 0), (r0[0] + 0.004, r0[1] + 0.004), (r0[0] + 0.006, r0[1] + 0.006), (z0, z0 + 0.025), a, 10, 0.012, verd, tor)
    rivets(pre + 'top', [((r1[0] + 0.012) * math.cos(b), (r1[1] + 0.012) * math.sin(b), z1 - 0.012) for b in (-math.pi / 2 - 0.9, -math.pi / 2 - 0.45, -math.pi / 2 + 0.45, -math.pi / 2 + 0.9)], 0.011, tor)
    ey = -(lerp((*rm, 0), (*r1, 0), (emit_z - zm) / (z1 - zm))[1] + 0.012)
    cyl(pre + 'bezel', (0, ey + 0.012, emit_z), (0, ey - 0.016, emit_z), 0.036, m=bronze_hi, parent=tor, sides=8)
    blob(pre + 'emitter', 0.024, (1, 0.55, 1), (0, ey - 0.018, emit_z), sub=1, m=shield, parent=tor)
def pelta(pre, el, at, R, sd=1):
    """The crescent shield: a bronze boss on a leather grip, the crescent round it, horns forward, its inner edge the shield's light."""
    x, y, z = at
    cyl(pre + 'grip', (0.02 * sd, y, z), (x - 0.01 * sd, y, z), R * 0.15, m=leather_d, parent=el, sides=6)
    cyl(pre + 'boss', (x - 0.02 * sd, y, z), (x + 0.012 * sd, y, z), R * 0.56, m=bronze_d, parent=el, sides=12)
    blob(pre + 'bosscap', R * 0.26, (0.5, 1, 1), (x + 0.014 * sd, y, z), sub=1, m=bronze_hi, parent=el)
    crescent(pre + 'shield', orient(at, (0, -1, 0), (sd, 0, 0)), R, R * 0.95, R * 0.17, el, gap=0.75, n=16, seed=5, rads=False, horns=True)

# ---------------- Skirmisher: on foot, a glaive and a crescent shield
PRE = 'sm_'; CUR = coll('talon_L_skirmisher')
root = joint('root'); pel = joint('pelvis', (0, 0, 0.76), root)
loft('sm_hips', [((0, -0.08, 0.02), 0.13, 0.11), ((0, 0.1, 0.0), 0.14, 0.12)], sides=8, m=hide, parent=pel)
loft('sm_belt', [((0, 0.01, 0.045), 0.152, 0.112), ((0, 0.01, 0.095), 0.15, 0.11)], sides=12, m=leather_d, parent=pel)
box('sm_buckle', (0.05, 0.012, 0.045), (0, -0.106, 0.07), m=bronze_hi, parent=pel, bevel=0.005)
for k, ang in enumerate((-90, -62, -118, 90, 62, 118)):     # the kilt: strips of old leather and cloth from the belt, bronze-studded
    a = math.radians(ang); x, y = 0.15 * math.cos(a), 0.01 + 0.112 * math.sin(a); L = 0.2 if ang == -90 else 0.16
    box('sm_kilt%d' % k, (0.06 if ang != -90 else 0.08, 0.012, L), (x, y, 0.07 - L / 2), m=cloth_r if ang == -90 else (leather if k % 2 else leather_d), parent=pel, rot=(0, 0, a - math.pi / 2))
    if ang != -90: box('sm_stud%d' % k, (0.016, 0.016, 0.016), (x * 1.06, 0.01 + (y - 0.01) * 1.06, 0.07 - L + 0.02), m=bronze_hi, parent=pel, bevel=0.004)
bleg(pel, (0.11, 0, -0.02), 0.36, 0.38, 0.065, hide, hide_d, (0.11, 0.26, 0.05), hide_d)
for sd in ('L', 'R'):
    J('hip.' + sd).rotation_euler = (-0.5, 0, 0); J('knee.' + sd).rotation_euler = (0.95, 0, 0)
    kn = J('knee.' + sd)
    loft('sm_greave.' + sd, [((0, -0.008, -0.05), 0.066, 0.064), ((0, -0.008, -0.3), 0.054, 0.052)], sides=9, m=bronze if sd == 'L' else patch, parent=kn, cap=False)
    for i in (-1, 0, 1): spike('sm_toeclaw.' + sd, (i * 0.035, -0.16, -0.41), (i * 0.042, -0.25, -0.43), 0.014, sides=4, m=horn, parent=kn)
tj = tail(pel, (0, 0.1, 0.02), (0.3, 0.3, 0.34), (0.1, 0.075, 0.045, 0.004), hide, droop=0.06)
J('tail0').rotation_euler = (-0.25, 0, 0)
for i, (j, r0, r1, L) in enumerate(zip(tj, (0.1, 0.075, 0.045), (0.075, 0.045, 0.004), (0.3, 0.3, 0.34))):     # a dark ridge of scutes down the tail
    for yy in (0.06, 0.18):
        r = r0 + (r1 - r0) * yy / L; spike('sm_tscute%d' % i, (0, yy, r * 0.8), (0, yy + 0.07, r * 0.8 + 0.035 * (1 - i * 0.3)), 0.02, sides=4, m=horn, parent=j, flat=0.4)
band('sm_tailring', (0, 0.12, 0), (0, 0.17, 0), 0.094, tj[0], m=bronze)
tor = joint('torso', (0, -0.02, 0.08), pel); tor.rotation_euler = (0.45, 0, 0)
loft('sm_chest', [((0, 0, 0), 0.14, 0.12), ((0, 0, 0.22), 0.2, 0.15), ((0, 0, 0.44), 0.17, 0.12), ((0, 0, 0.5), 0.09, 0.08)], sides=10, m=hide, parent=tor)
cuirass('sm_', tor, 0.08, 0.22, 0.42, (0.166, 0.135), (0.204, 0.154), (0.177, 0.127), 0.3)
shell('sm_backleather', (0, 0), (0.206, 0.156), (0.178, 0.128), (0.2, 0.42), (math.pi / 2 - 1.1, math.pi / 2 + 1.1), 8, 0.01, leather_d, tor)
for i, z in enumerate((0.1, 0.2, 0.3, 0.39)): spike('sm_back%d' % i, (0, 0.13 + 0.01 * (i < 2), z), (0, 0.2, z + 0.06), 0.026, sides=4, m=horn, parent=tor, flat=0.45)
for s in (1, -1): box('sm_strap', (0.035, 0.012, 0.34), (s * 0.09, 0.166, 0.27), m=leather, parent=tor, rot=(0.1, 0, s * 0.35))
crescent('sm_gorget', orient((0, 0.01, 0.465)), 0.135, 0.075, 0.024, tor, gap=0.65, n=12, lift=0.04, seed=3, edge=False, rads=False)
neck = joint('neck', (0, -0.02, 0.5), tor); neck.rotation_euler = (-0.4, 0, 0)
loft('sm_neck', [((0, 0, -0.03), 0.075, 0.075), ((0, -0.02, 0.1), 0.07, 0.07)], sides=8, m=hide, parent=neck)
lizard_head(neck, (0, -0.03, 0.14), 1.0)
sho = joint('sho.L', (0.2, 0, 0.4), tor); elb = joint('elbow.L', (0, 0, -0.27), sho)
arm_kit('sm_', sho, elb, 0.27, 0.24, 0.05)
mirror_x(sho)
J('sho.R').rotation_euler = (-1.0, 0, 0); J('elbow.R').rotation_euler = (-0.75, 0, 0); J('sho.L').rotation_euler = (-0.2, 0, 0.25); J('elbow.L').rotation_euler = (-0.7, 0, 0)     # (the spear arm is up: the spear rides level at the shoulder)
bpy.data.objects['sm_vambrace.R'].data.materials[0] = patch
pelta('sm_', J('elbow.L'), (0.1, 0, -0.15), 0.15)
d = (0, -0.85, -0.52); H = (0, 0, -0.27); P = lambda t: (H[0] + d[0] * t, H[1] + d[1] * t, H[2] + d[2] * t); er = J('elbow.R')
cyl('sm_spear', P(-0.7), P(1.12), 0.016, m=wood, parent=er, sides=6)
for k, t0 in enumerate((-0.72, -0.12, 0.98)): band('sm_ferrule%d' % k, P(t0), P(t0 + 0.05), 0.02, er, m=bronze_hi, sides=6)
band('sm_spearwrap', P(0.32), P(0.5), 0.019, er, m=cloth_r, sides=6)
spike('sm_spearhead', P(1.08), P(1.5), 0.045, sides=4, m=bronze_hi, parent=er, flat=0.35)
crescent('sm_guard', orient(P(1.1), d, (1, 0, 0)), 0.075, 0.032, 0.012, er, gap=0.6, n=10, seed=9, rads=False, horns=True)
blob('sm_spearbeam', 0.013, (1, 1, 1), P(1.5), sub=1, m=beam, parent=er)
rest(root)
def sm_walk(ph):
    zero(J('root')); stride(ph, 0.55, 0.55, 0.0); wag(3, ph, 0.2); shift('pelvis', z=0.025 * abs(math.sin(ph)) - 0.02)
    turn('torso', z=0.08 * math.sin(ph), x=0.03 * math.sin(2 * ph)); turn('neck', z=-0.08 * math.sin(ph)); turn('sho.L', x=0.3 * math.sin(ph)); turn('sho.R', x=0.08 * math.sin(ph + math.pi))
def sm_atk(): zero(J('root')); turn('sho.R', x=-0.85); turn('elbow.R', x=0.45); turn('torso', x=0.18, z=0.2); turn('jaw', x=0.4); turn('sho.L', x=-0.5); wag(3, 1.0, 0.3)
F = {'stand': lambda: zero(J('root')), 'atk': sm_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: sm_walk(i / 8 * 2 * math.pi))
# fit: the measure that is sized to the unit in the game; without it a long spear would shrink the one who carries it
F['dead'] = dead('pelvis', seed=7); OUT['talon_L'] = export('talon_L', CUR, F, {'fit': 2.0}); zero(root); R1 = root

# ---------------- Raptor Rider: a lancer on a running lizard
PRE = 'rr_'; CUR = coll('talon_M_raptor_rider')
root = joint('root'); body = joint('body', (0, 0, 1.05), root)
loft('rr_trunk', [((0, -0.52, 0.1), 0.13, 0.16), ((0, -0.3, 0.06), 0.24, 0.28), ((0, 0.05, 0.0), 0.27, 0.3), ((0, 0.4, 0.0), 0.2, 0.22), ((0, 0.55, 0.02), 0.14, 0.15)], sides=10, m=mount, parent=body, rough=0.05, seed=2)
loft('rr_dorsal', [((0, -0.52, 0.22), 0.05, 0.04), ((0, -0.3, 0.3), 0.09, 0.05), ((0, 0.05, 0.25), 0.1, 0.06), ((0, 0.4, 0.17), 0.08, 0.05), ((0, 0.56, 0.12), 0.05, 0.03)], sides=6, m=mount_d, parent=body)
loft('rr_belly', [((0, -0.4, -0.12), 0.12, 0.06), ((0, 0.05, -0.27), 0.16, 0.06), ((0, 0.45, -0.17), 0.1, 0.05)], sides=6, m=belly, parent=body)
bleg(body, (0.21, 0.2, -0.1), 0.5, 0.5, 0.11, mount, mount_d, (0.16, 0.44, 0.08), mount_d)
for sd in ('L', 'R'):
    J('hip.' + sd).rotation_euler = (-0.55, 0, 0); J('knee.' + sd).rotation_euler = (1.05, 0, 0)
    for i in range(3): spike('rr_claw', ((i - 1) * 0.05, -0.2, -0.52), ((i - 1) * 0.06, -0.36, -0.56), 0.025, sides=4, m=horn, parent=J('knee.' + sd))
    spike('rr_sickle', (0.0, -0.08, -0.5), (0.0, -0.2, -0.4), 0.03, sides=4, m=horn, parent=J('knee.' + sd), flat=0.5)     # the raised killing claw
tj = tail(body, (0, 0.52, 0.02), (0.45, 0.45, 0.5), (0.15, 0.11, 0.065, 0.004), mount, droop=-0.05)
J('tail0').rotation_euler = (0.12, 0, 0)
for i, (j, r0, r1, L) in enumerate(zip(tj, (0.15, 0.11, 0.065), (0.11, 0.065, 0.004), (0.45, 0.45, 0.5))):
    loft('rr_tailstripe%d' % i, [((0, 0.0, r0 * 0.85), r0 * 0.4, r0 * 0.25), ((0, L, max(0.004, r1 * 0.85)), max(0.003, r1 * 0.4), max(0.003, r1 * 0.25))], sides=6, m=mount_d, parent=j)
    for yy in (0.1, 0.28): r = r0 + (r1 - r0) * yy / L; spike('rr_tscute%d' % i, (0, yy, r * 0.9), (0, yy + 0.08, r * 0.9 + 0.04 * (1 - i * 0.3)), 0.022, sides=4, m=horn, parent=j, flat=0.4)
for s in (1, -1):
    spike('rr_forearm', (s * 0.18, -0.42, -0.02), (s * 0.2, -0.62, -0.26), 0.035, sides=5, m=mount_d, parent=body)
    for i in (-1, 1): spike('rr_handclaw', (s * 0.2 + i * 0.012, -0.6, -0.24), (s * 0.2 + i * 0.015, -0.66, -0.31), 0.01, sides=4, m=horn, parent=body)
neck = joint('neck', (0, -0.5, 0.12), body)
loft('rr_neck', [((0, 0.04, -0.04), 0.14, 0.16), ((0, -0.12, 0.22), 0.11, 0.12), ((0, -0.16, 0.48), 0.09, 0.09)], sides=8, m=mount, parent=neck)
NK = [((0, 0.04, -0.04), 0.14), ((0, -0.12, 0.22), 0.11), ((0, -0.16, 0.48), 0.09)]
for i, t in enumerate((0.25, 0.62, 1.3)):     # bronze bands down the neck, the lowest the oldest
    q = int(t); u = t - q; p0 = lerp(NK[q][0], NK[q + 1][0], u); p1 = lerp(NK[q][0], NK[q + 1][0], min(1.0, u + 0.14)); rr0 = NK[q][1] + (NK[q + 1][1] - NK[q][1]) * u
    band('rr_neckband%d' % i, p0, p1, rr0 * 1.12 + 0.01, neck, m=(verd, bronze, bronze_hi)[i])
lizard_head(neck, (0, -0.18, 0.52), 1.5, pre='r', crest=0, skin=(mount, mount_d, belly), helm='chamfron')
# the harness and the saddle
loft('rr_drape', [((0, -0.28, 0.13), 0.25, 0.16), ((0, 0.05, 0.1), 0.285, 0.22), ((0, 0.34, 0.1), 0.22, 0.14)], sides=12, m=cloth_r, parent=body)
box('rr_saddle', (0.42, 0.5, 0.1), (0, 0.02, 0.32), m=leather, parent=body, bevel=0.03)
box('rr_cantle', (0.3, 0.06, 0.14), (0, 0.25, 0.4), m=leather_d, parent=body, bevel=0.02); box('rr_pommel', (0.12, 0.06, 0.1), (0, -0.2, 0.39), m=bronze, parent=body, bevel=0.02)
box('rr_girth', (0.6, 0.1, 0.5), (0, -0.05, 0.05), m=leather_d, parent=body, bevel=0.02)
for s in (1, -1):
    box('rr_bag', (0.08, 0.18, 0.16), (s * 0.27, 0.32, 0.12), m=leather, parent=body, bevel=0.02); box('rr_bagbuckle', (0.012, 0.04, 0.04), (s * 0.315, 0.32, 0.15), m=bronze_hi, parent=body)
    cyl('rr_rein', (s * 0.05, -0.1, 0.5), (s * 0.08, -0.62, 0.62), 0.008, m=leather_d, parent=body, sides=4)
# the rider: the Skirmisher's kin in the same old bronze, legs down the mount's flanks into bronze stirrups
rider = joint('rider', (0, 0.04, 0.36), body); rider.rotation_euler = (0.3, 0, 0)
loft('rr_rchest', [((0, 0, 0), 0.13, 0.11), ((0, 0, 0.2), 0.17, 0.13), ((0, 0, 0.4), 0.14, 0.1), ((0, 0, 0.45), 0.08, 0.07)], sides=10, m=hide, parent=rider)
cuirass('rr_r', rider, 0.06, 0.2, 0.38, (0.146, 0.12), (0.174, 0.134), (0.147, 0.107), 0.27)
crescent('rr_rgorget', orient((0, 0.0, 0.41)), 0.115, 0.065, 0.022, rider, gap=0.65, n=12, lift=0.035, seed=4, edge=False, rads=False)
for s in (1, -1):
    hip, kn, ft = (s * 0.1, 0.05, 0.38), (s * 0.29, -0.08, 0.22), (s * 0.3, 0.02, -0.08)
    loft('rr_rleg', [(hip, 0.065, 0.065), (kn, 0.055, 0.055), (ft, 0.04, 0.04)], sides=7, m=hide, parent=body)
    band('rr_rgreave', lerp(kn, ft, 0.15), lerp(kn, ft, 0.8), 0.054, body, m=bronze if s > 0 else patch, sides=8)
    blob('rr_rfoot', 0.045, (1, 1.6, 0.7), (s * 0.3, -0.02, -0.11), sub=1, m=hide_d, parent=body)
    box('rr_stirrup', (0.07, 0.11, 0.015), (s * 0.3, -0.02, -0.145), m=bronze_d, parent=body); cyl('rr_stirrupstrap', (s * 0.27, 0.0, 0.3), (s * 0.3, -0.02, -0.14), 0.01, m=leather_d, parent=body, sides=4)
rn = joint('rneck', (0, -0.02, 0.45), rider); rn.rotation_euler = (-0.3, 0, 0)
loft('rr_rneckpiece', [((0, 0, -0.04), 0.065, 0.065), ((0, -0.01, 0.09), 0.06, 0.06)], sides=8, m=hide, parent=rn)
lizard_head(rn, (0, -0.02, 0.1), 0.85, pre='m')
arm = joint('sho.L', (0.17, 0, 0.36), rider); el = joint('elbow.L', (0, 0, -0.24), arm)
arm_kit('rr_r', arm, el, 0.24, 0.22, 0.045)
mirror_x(arm)
J('sho.L').rotation_euler = (-0.9, 0, 0.2); J('elbow.L').rotation_euler = (-0.5, 0, 0); J('sho.R').rotation_euler = (-0.5, 0, 0); J('elbow.R').rotation_euler = (-0.9, 0, 0)
pelta('rr_r', J('elbow.L'), (0.09, 0, -0.12), 0.12)
lance = joint('lance', (-0.27, -0.1, 0.52), body); lance.rotation_euler = (0.1, 0, 0)
cyl('rr_lance', (0, 0.7, 0), (0, -1.5, 0), 0.022, m=wood, parent=lance, sides=6)
for k, y0 in enumerate((0.66, -0.22, -1.4)): band('rr_ferrule%d' % k, (0, y0, 0), (0, y0 - 0.06, 0), 0.027, lance, m=bronze_hi, sides=6)
spike('rr_lancehead', (0, -1.44, 0), (0, -1.95, 0), 0.055, sides=4, m=bronze_hi, parent=lance, flat=0.35)
crescent('rr_guard', orient((0, -1.46, 0), (0, -1, 0), (1, 0, 0)), 0.1, 0.045, 0.016, lance, gap=0.6, n=10, seed=11, rads=False, horns=True)
blob('rr_lancebeam', 0.016, (1, 1, 1), (0, -1.95, 0), sub=1, m=beam, parent=lance)
box('rr_pennon', (0.008, 0.36, 0.2), (0, -1.12, -0.12), m=cloth_r, parent=lance, taper=0.5)
rest(root)
def rr_walk(ph):
    zero(J('root')); stride(ph, 0.6, 0.6, 0.0); wag(3, ph, 0.16, up=0.05); shift('body', z=0.04 * abs(math.sin(ph)) - 0.03); turn('body', x=0.04 * math.sin(2 * ph), y=0.03 * math.sin(ph))
    turn('neck', x=0.07 * math.sin(2 * ph + 0.6), z=-0.06 * math.sin(ph)); turn('rider', x=0.05 * math.sin(2 * ph + 1)); turn('lance', x=0.03 * math.sin(2 * ph)); turn('rjaw', x=0.1 + 0.1 * math.sin(2 * ph))
def rr_atk(): zero(J('root')); turn('lance', x=0.16); shift('lance', y=-0.35); turn('neck', x=0.45); turn('rjaw', x=0.5); turn('rider', x=0.22); wag(3, 1.2, 0.25)
F = {'stand': lambda: zero(J('root')), 'atk': rr_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: rr_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=7); OUT['talon_M'] = export('talon_M', CUR, F, {'fit': 3.0}); zero(root); R2 = root

# ---------------- War Beast: horns sheathed in bronze, a bone frill, and on its back the crescent with the beam lance in its mouth
PRE = 'wb_'; CUR = coll('talon_H_war_beast')
root = joint('root'); body = joint('body', (0, 0, 1.56), root)
loft('wb_barrel', [((0, -1.15, 0.0), 0.42, 0.46), ((0, -0.7, 0.05), 0.78, 0.82), ((0, 0.1, 0.08), 0.88, 0.9), ((0, 0.9, 0.02), 0.68, 0.7), ((0, 1.35, -0.05), 0.34, 0.34)], sides=12, m=beast, parent=body, rough=0.06, seed=7)
loft('wb_spine', [((0, -1.1, 0.42), 0.14, 0.06), ((0, -0.7, 0.81), 0.3, 0.08), ((0, 0.1, 0.92), 0.34, 0.1), ((0, 0.9, 0.66), 0.26, 0.08), ((0, 1.3, 0.27), 0.12, 0.05)], sides=8, m=beast_d, parent=body)
loft('wb_underside', [((0, -0.9, -0.5), 0.4, 0.2), ((0, 0.1, -0.6), 0.55, 0.26), ((0, 1.0, -0.45), 0.36, 0.18)], sides=8, m=belly, parent=body)
# (GC 0.80, Ramzies: "warbeast model clips through itself when moving") the front legs set a little back and the frill raised off
# the shoulders, so a leg swinging forward no longer passes through the frill; the frill's studs sit on it (they floated in front)
for tg, hp in (('F', (0.5, -0.6, -0.42)), ('B', (0.52, 0.82, -0.4))):
    bleg(body, hp, 0.5, 0.5, 0.2, beast, beast_d, (0.38, 0.44, 0.14), beast_d, sides=8, tag=tg)
    for sd in ('L', 'R'):
        kn = J('knee%s.%s' % (tg, sd))
        for i in range(3): spike('wb_toe', ((i - 1) * 0.12, -0.22, -0.6), ((i - 1) * 0.13, -0.36, -0.63), 0.05, sides=4, m=horn, parent=kn)
        band('wb_anklet', (0, 0, -0.3), (0, 0, -0.37), 0.2 * 0.8 + 0.016, kn, m=bronze if tg == 'F' else verd, sides=10)
tj = tail(body, (0, 1.3, -0.04), (0.5, 0.5, 0.45), (0.3, 0.2, 0.12, 0.07), beast, sides=8, droop=0.1)
for i, (j, r) in enumerate(zip(tj, (0.3, 0.2, 0.12))): spike('wb_tscute%d' % i, (0, 0.15, r * 0.85), (0, 0.3, r * 0.85 + 0.12), 0.06, sides=4, m=beast_d, parent=j, flat=0.45)
blob('wb_club', 0.2, (1, 1.2, 0.9), (0, 0.5, 0), sub=2, m=horn, parent=J('tail2'))
for s in (1, -1): spike('wb_clubspike', (s * 0.12, 0.5, 0.02), (s * 0.44, 0.58, 0.06), 0.07, sides=4, m=horn, parent=J('tail2'))
band('wb_clubring', (0, 0.22, 0), (0, 0.3, 0), 0.1, J('tail2'), m=bronze_d)
for i, y, zb, ht in ((0, -0.78, 0.72, 0.34), (4, 0.95, 0.6, 0.3), (5, 1.18, 0.4, 0.26)): loft('wb_plate%d' % i, [((0, y, zb), 0.08, 0.14), ((0, y + 0.07, zb + ht * 0.55), 0.05, 0.08), ((0, y + 0.13, zb + ht), 0.004, 0.004)], sides=4, m=beast_d, parent=body)
# barding: old bronze plates hung down its flanks, one patched, one gone green
for s in (1, -1):
    for y, rx, m in ((-0.55, 0.8, bronze), (-0.2, 0.84, patch), (0.15, 0.875, bronze), (0.5, 0.78, verd)):
        x = rx * 0.975 + 0.012
        box('wb_barding', (0.03, 0.3, 0.34), (s * x, y, 0.2), m=m, parent=body, rot=(0, -s * 0.2, 0), bevel=0.008)
        rivets('wb_bard', [(s * (x + 0.012), y + dy, 0.33) for dy in (-0.1, 0.1)], 0.022, body)
    box('wb_strap', (0.08, 0.1, 1.5), (s * 0.5, 0.15, 0.25), m=leather_d, parent=body)
# the crescent on its back, on struts from a leather deck; the beam lance in its mouth, a violet crystal at the lance's point
box('wb_deck', (0.9, 0.9, 0.1), (0, 0.15, 0.98), m=leather, parent=body, bevel=0.03)
crescent('wb_crescent', orient((0, 0.2, 1.2)), 0.82, 0.42, 0.12, body, gap=0.62, rx=0.86, n=24, lift=0.22, seed=17, horns=True)
for a, b in (((0.4, -0.2, 1.02), (0.7, -0.15, 1.2)), ((0.4, 0.5, 1.02), (0.72, 0.5, 1.2))):
    for s in (1, -1): cyl('wb_strut', (s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), 0.04, m=bronze_d, parent=body, sides=6)
cyl('wb_strut_back', (0, 0.58, 1.02), (0, 0.95, 1.2), 0.045, m=bronze_d, parent=body, sides=6)
emit = joint('emitter', (0, 0.2, 1.3), body)
cyl('wb_lance', (0, 0.8, 0.0), (0, -1.22, 0.03), 0.09, m=bronze, parent=emit, sides=10, r2=0.07)
for k, y in enumerate((0.6, 0.2, -0.2, -0.6, -1.0)): band('wb_lancering%d' % k, (0, y, 0.0), (0, y - 0.06, 0.002), 0.1 - 0.004 * k, emit, m=bronze_hi if k % 2 == 0 else bronze_d)
box('wb_lancepatch', (0.1, 0.26, 0.014), (0, -0.4, 0.092), m=patch, parent=emit)
for s in (1, -1): box('wb_lancefin', (0.012, 0.6, 0.1), (s * 0.05, 0.2, 0.1), m=rad, parent=emit, rot=(0, s * 0.5, 0))
cyl('wb_lancepost', (0, -0.4, -0.3), (0, -0.4, -0.04), 0.045, m=bronze_d, parent=emit, sides=6)
cyl('wb_muzzle', (0, -1.2, 0.03), (0, -1.3, 0.03), 0.09, m=bronze_hi, parent=emit, sides=10)
loft('wb_crystal', [((0, -1.25, 0.03), 0.06, 0.06), ((0, -1.34, 0.03), 0.05, 0.05), ((0, -1.42, 0.03), 0.004, 0.004)], sides=6, m=shield, parent=emit)
blob('wb_beamcore', 0.026, (1, 1, 1), (0, -1.42, 0.03), sub=1, m=beam, parent=emit)
head = joint('head', (0, -1.1, 0.02), body)
loft('wb_skull', [((0, 0.12, 0.02), 0.4, 0.4), ((0, -0.2, 0.0), 0.38, 0.34), ((0, -0.6, -0.1), 0.24, 0.2), ((0, -0.92, -0.2), 0.1, 0.1), ((0, -1.04, -0.3), 0.01, 0.01)], sides=10, m=beast, parent=head)
loft('wb_skulltop', [((0, 0.1, 0.36), 0.16, 0.06), ((0, -0.2, 0.28), 0.16, 0.06), ((0, -0.6, 0.06), 0.1, 0.04), ((0, -0.88, -0.11), 0.04, 0.02)], sides=6, m=beast_d, parent=head)
loft('wb_frill', [((0, 0.26, 0.22), 0.3, 0.2), ((0, 0.22, 0.5), 0.84, 0.48), ((0, 0.12, 0.64), 0.9, 0.54), ((0, 0.06, 0.66), 0.3, 0.2)], sides=10, m=beast_d, parent=head)
for i in range(7):     # bone spikes round the frill's rim (its widest ring: X across, (0, -0.81, -0.58) its other axis)
    th = math.radians(-160 + i * 23.3); dv = Vector((math.cos(th), -0.81 * math.sin(th), -0.58 * math.sin(th))); pc = Vector((0.9 * math.cos(th), 0.12 - 0.81 * 0.54 * math.sin(th), 0.64 - 0.58 * 0.54 * math.sin(th)))
    spike('wb_frillspike%d' % i, tuple(pc - dv * 0.06), tuple(pc + dv * (0.2 + 0.06 * (i % 2))), 0.06, sides=4, m=bone, parent=head, flat=0.5)
for i in range(5):     # bronze studs on the frill's face (its widest ring's plane: X across, (0, -0.707, -0.707) its other axis)
    th = math.radians(-150 + i * 30); blob('wb_stud%d' % i, 0.08, (1, 1, 0.6), (0.675 * math.cos(th), 0.1 - 0.405 * 0.707 * math.sin(th), 0.647 - 0.405 * 0.707 * math.sin(th)), sub=1, m=bronze_hi, parent=head)
for s in (1, -1):
    loft('wb_brow', [((s * 0.22, -0.2, 0.26), 0.09, 0.09), ((s * 0.3, -0.6, 0.5), 0.07, 0.07), ((s * 0.34, -1.05, 0.62), 0.04, 0.04), ((s * 0.32, -1.3, 0.8), 0.004, 0.004)], sides=6, m=horn, parent=head)
    loft('wb_horncap', [((s * 0.34, -1.02, 0.6), 0.048, 0.048), ((s * 0.33, -1.18, 0.71), 0.03, 0.03), ((s * 0.32, -1.31, 0.81), 0.005, 0.005)], sides=6, m=bronze_hi, parent=head)
    band('wb_hornring', (s * 0.31, -0.62, 0.5), (s * 0.315, -0.7, 0.52), 0.078, head, m=bronze_d, sides=8)
    blob('wb_eye', 0.035, (1, 1.2, 1), (s * 0.3, -0.36, 0.1), sub=1, m=eye, parent=head)
    loft('wb_eyeridge', [((s * 0.25, -0.26, 0.2), 0.05, 0.03), ((s * 0.3, -0.4, 0.13), 0.04, 0.025)], sides=5, m=beast_d, parent=head)
spike('wb_nose', (0, -0.78, -0.06), (0, -0.98, 0.26), 0.08, sides=5, m=horn, parent=head)
jaw = joint('jaw', (0, -0.1, -0.26), head)
loft('wb_jawbone', [((0, 0.05, 0), 0.26, 0.1), ((0, -0.45, -0.02), 0.18, 0.08), ((0, -0.8, 0.0), 0.06, 0.05)], sides=8, m=belly, parent=jaw)
rest(root)
def wb_walk(ph):
    zero(J('root'))
    for tg, off in (('F', 0.0), ('B', math.pi)):
        for s, sd in ((1, 'L'), (-1, 'R')):
            a = ph + off + (0 if s > 0 else math.pi)
            turn('hip%s.%s' % (tg, sd), x=-(0.3 if tg == 'F' else 0.36) * math.sin(a)); turn('knee%s.%s' % (tg, sd), x=0.5 * max(0.0, math.cos(a)) + 0.05)
    shift('body', z=0.03 * math.sin(2 * ph)); turn('body', y=0.03 * math.sin(ph)); wag(3, ph, 0.14, 0.7); turn('head', z=-0.06 * math.sin(ph), x=0.05 * math.sin(2 * ph))
def wb_atk(): zero(J('root')); turn('head', x=0.24); turn('jaw', x=0.3); shift('body', y=-0.15); turn('body', x=0.06); wag(3, 1.4, 0.3); shift('emitter', y=0.05)     # (GC 0.80: a smaller nod: the horns and the frill went into the legs; the lance kicks back as it fires)
F = {'stand': lambda: zero(J('root')), 'atk': wb_atk}
for i in range(8): F['w%d' % i] = (lambda i=i: wb_walk(i / 8 * 2 * math.pi))
F['dead'] = dead('body', seed=7); OUT['talon_H'] = export('talon_H', CUR, F, {'fit': 4.7}); zero(root); R3 = root

PRE = 'sm_'; sm_walk(1.0); PRE = 'rr_'; rr_walk(2.4); PRE = 'wb_'; wb_walk(0.7)
sc = [5.5 / 2.0, 10 / 3.0, 17.5 / 4.7]
PIC = [lineup('talon_lineup', [R1, R2, R3], [8, 17, 0], sc, dist=66, target=(13, 0.0, 4.0), az=26, el=16, res=(1280, 640))]

# THE ENEMY'S POSTS AND BUILDINGS (GC 0.67): each enemy its own look, and each building's ruin. Run after gc_kit.py:
#   exec(open(ROOT + r'\scripts\gc_kit.py').read()); exec(open(ROOT + r'\scripts\enemy.py').read())
# Three enemies, three ways of building, each from its own creatures:
#   the Molt     (bugs)     the thorn (direction E): wet dark chitin twisted like a spindle, lit spiral grooves, raked thorns, sacs on one side
#   the Foundry  (bots)     spine and blocks (direction E): girder frames hung with black slab, red iron plates, radiator fins, amber lamps
#   the Talon    (lizards)  the crescent (direction C): old bronze gone green on worn stone, crescents horns forward, violet only for relic tech
# For each: its nest (where its troops come from), its turret, and its four places worth taking out (a relay, a cache, a
# battery, a broadcast); the Foundry's great gun and the Talon's shield node besides.
# Each stands on the ground at the origin with a footprint radius of about one (the game sizes it), Z up, front to -Y.
# Two frames: `stand`, and `dead`: the same building fallen in (tall parts toppled one way, roofs and shells slumped onto
# the pile, lit parts gone out, rubble that was hidden under it scattered round). The game lets it fall from one to the
# other when it is destroyed, and leaves the ruin standing. Every piece touches another or the ground (test/floating.py).
# ONLY (a tuple of names, e.g. ('hive',)) builds just those.
import math, os, shutil, random
from mathutils import Vector, Matrix
R = math.radians; TAU = math.pi * 2
wipe()
# the Molt
ch = mat('e_m_chitin', '#2f3321', rough=0.35); ch_l = mat('e_m_chitin_l', '#4a4a2c', rough=0.32); ch_d = mat('e_m_chitin_d', '#1b1d13', rough=0.35)
mbone = mat('e_m_bone', '#837862', rough=0.7); memb = mat('e_m_memb', '#432a1f', rough=0.4); maw = mat('e_m_maw', '#0c0704', rough=1.0)
silk = mat('e_m_silk', '#6b6551', rough=0.9); ichor = mat('e_m_ichor', '#9cc43a', emit=1.6)
# the Foundry
iron = mat('e_f_iron', '#7a2c22', rough=0.55, metal=0.5); iron_d = mat('e_f_iron_d', '#2a1512', rough=0.6, metal=0.4); steel = mat('e_f_steel', '#6e6a68', rough=0.45, metal=0.7)
brass = mat('e_f_brass', '#b08a3a', rough=0.4, metal=0.8); soot = mat('e_f_soot', '#1c1918', rough=0.9); fhot = mat('e_f_hot', '#ff7a2a', emit=3.0)
# the enemy's own colour, laid on by the game (bugs orange, bots red, lizards violet)
accent = mat('accent', '#ff7a1a'); accent_lit = mat('accent_lit', '#ff7a1a', emit=2.5)
OUTDIR = os.path.join(ROOT, 'renders', 'export'); os.makedirs(OUTDIR, exist_ok=True)

MADE = []
def start(name):
    global CUR
    CUR = coll(name); MADE.append(name); return CUR
def disc(name, r, h, z, m, sides=12, r2=None, at=(0, 0)): return cyl(name, (at[0], at[1], z), (at[0], at[1], z + h), r, m=m, sides=sides, r2=r2)
def ball(name, loc, m, r=0.05, sub=1, scale=(1, 1, 1)): return blob(name, r=r, loc=loc, sub=sub, m=m, scale=scale)
def V(*a): return Vector(a)
def bez(p0, p1, p2, n):
    """Points along a curve from p0 to p2, pulled toward p1."""
    p0, p1, p2 = V(*p0), V(*p1), V(*p2)
    return [(1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t * t * p2 for t in (i / (n - 1) for i in range(n))]
def bone(name, p0, p1, p2, r, m, n=6, sides=6, knob=1.35, r_end=None):
    """A long bone along a curve, thicker at its two knuckles."""
    P = bez(p0, p1, p2, n); re = r if r_end is None else r_end; secs = []
    for i, p in enumerate(P):
        t = i / (n - 1); k = knob if i in (0, n - 1) else 1.0; rr = (r * (1 - t) + re * t) * k * (0.85 if 0 < i < n - 1 else 1.0)
        secs.append((tuple(p), rr, rr))
    return loft(name, secs, sides=sides, m=m)
def banded(name, secs, a, b, sides=10, rough=0.0, seed=0):
    """A loft whose spans alternate between two materials: the Molt's striped chitin."""
    return loft(name, secs, sides=sides, m=[a, b], seg_mats=[i % 2 for i in range(len(secs) - 1)], rough=rough, seed=seed)
def rivets(name, a, b, n, r, m):
    """A row of rivet heads from a to b."""
    a, b = V(*a), V(*b)
    for i in range(n): ball('%s%d' % (name, i), tuple(a.lerp(b, (i + 0.5) / n)), m, r, sub=1)
def rubble(n, r, mats, seed=3, size=(0.08, 0.22), at=(0, 0), squat=0.55):
    """Chunks that lie about the ruin. Standing, each is hidden on the ground under the building's middle (`hide_at`)."""
    rnd = random.Random(seed)
    for i in range(n):
        a = rnd.uniform(0, TAU); d = r * math.sqrt(rnd.uniform(0.08, 1.0)); s = rnd.uniform(*size)
        o = box('rub%d' % i, (s * rnd.uniform(0.8, 1.5), s * rnd.uniform(0.7, 1.3), s * squat), (at[0] + math.cos(a) * d, at[1] + math.sin(a) * d, s * squat * 0.4),
                m=mats[i % len(mats)], rot=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0, TAU)), bevel=s * 0.12)

# ---------------------------------------------------------------- the ruin: how a building falls in
UNIT = {}     # a part's name -> the assembly it falls with (a stack with its cap and bands, a tower with its horns)
from contextlib import contextmanager
@contextmanager
def unit(name):
    """Everything made inside this falls together, as one piece."""
    before = set(o.name for o in CUR.all_objects); yield
    for o in CUR.all_objects:
        if o.name not in before: UNIT[o.name] = name
def ruin(seed=1, fall=None, slump=(), stay=(), flat=(), hide_at=(0, 0), keep_z=0.16, k=None, sink=0.04):
    """Make the `dead` pose, piece by piece from the lowest up (a piece: a part, or an assembly made with `unit`). Pieces named in
    `stay` (or no higher than keep_z of the whole) do not move; those in `slump` sag where they stand, squashed toward the ground
    (a shell, a hall, a tent); a piece all lit goes out (shrinks into the heap), and a lit part of a piece goes out where it
    is; everything else topples (tall ones and those in `flat` lie down, the way the building falls: `fall`, radians, else at
    random) and comes to rest on whatever is under its middle by then: a ray cast down onto all that has been laid, so nothing
    is left in the air. Rubble (pieces named rub*) is hidden under the middle standing, and lies on the heap fallen."""
    from mathutils.bvhtree import BVHTree
    rnd = random.Random(seed); objs = [o for o in CUR.all_objects if o.type == 'MESH']
    M0 = {o.name: o.matrix_world.copy() for o in objs}
    wv = lambda o, M: [M @ v.co for v in o.data.vertices]
    lit = lambda o: all(m is not None and m.get('emit', 0) > 0 for m in o.data.materials)
    H = max(max(p.z for p in wv(o, M0[o.name])) for o in objs)
    a0 = rnd.uniform(0, TAU) if fall is None else fall; kk = k or rnd.uniform(0.36, 0.48)
    PV, PF = [], []
    def add(ms, T):
        for o in ms:
            if T.get(o.name) is None: continue
            base = len(PV); PV.extend(wv(o, T[o.name])); PF.extend([tuple(base + i for i in p.vertices) for p in o.data.polygons])
    def support(x, y):
        if not PF: return 0.0
        hit = BVHTree.FromPolygons(PV, PF).ray_cast(V(x, y, 60.0), V(0, 0, -1))
        return max(0.0, hit[0].z) if hit[0] is not None else 0.0
    def verts(ms, D): return [p for o in ms for p in wv(o, D @ M0[o.name])]
    def ext(W):
        xs = [p.x for p in W]; ys = [p.y for p in W]; zs = [p.z for p in W]
        return V((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2), max(max(xs) - min(xs), max(ys) - min(ys)), min(zs), max(zs)
    def out(o, D):     # a lit part goes out where it is: small, into the middle of what it was on
        c, _, _, _ = ext(wv(o, M0[o.name])); return D @ Matrix.Translation(c) @ Matrix.Scale(0.06, 4) @ Matrix.Translation(-c) @ M0[o.name]
    DEAD = {}; pieces = {}
    for o in objs: pieces.setdefault(UNIT.get(o.name, o.name), []).append(o)
    rubs = [k_ for k_ in pieces if k_.startswith('rub')]
    order = sorted([k_ for k_ in pieces if k_ not in rubs], key=lambda k_: min(p.z for o in pieces[k_] for p in wv(o, M0[o.name])))
    I = Matrix.Identity(4)
    for key in order:
        ms = pieces[key]; c, w, z0, z1 = ext(verts(ms, I)); h = z1 - z0
        named = lambda L: any(key.startswith(t) for t in L)
        if named(stay) or (z1 <= keep_z * H and not all(lit(o) for o in ms)):
            for o in ms: DEAD[o.name] = out(o, I) if lit(o) and len(ms) > 1 else M0[o.name]
            add(ms, DEAD); continue
        if all(lit(o) for o in ms):     # it goes out: down into the heap, small
            for o in ms: DEAD[o.name] = Matrix.Translation(V(c.x * 0.6, c.y * 0.6, 0.0)) @ Matrix.Scale(0.06, 4) @ Matrix.Translation(-c) @ M0[o.name]
            continue
        if named(slump):
            d = a0 + rnd.uniform(-1, 1); ax = V(-math.sin(d), math.cos(d), 0); piv = V(c.x, c.y, 0)
            D = Matrix.Translation(piv) @ Matrix.Rotation(R(rnd.uniform(3, 8)), 4, ax) @ Matrix.Diagonal((1.05, 1.05, kk, 1.0)) @ Matrix.Translation(-piv)
            lo = min(p.z for p in verts(ms, D)); D = Matrix.Translation(V(0, 0, max(0.0, -lo - 0.02))) @ D
        elif named(flat):     # it lies down on its flat side: its thinnest way turned up, then turned about at random
            import numpy as np
            P = np.array([tuple(p) for p in verts(ms, I)]); ev, evec = np.linalg.eigh(np.cov((P - P.mean(0)).T)); n = V(*evec[:, 0])
            if n.z < 0: n = -n
            Rm = n.rotation_difference(V(0, 0, 1)).to_matrix().to_4x4(); sp = Matrix.Rotation(rnd.uniform(0, TAU), 4, 'Z')
            out_ = V(math.cos(a0), math.sin(a0), 0) * (z0 * 0.3 + 0.1); piv = V(c.x, c.y, c.z)
            D = Matrix.Translation(out_) @ Matrix.Translation(piv) @ sp @ Rm @ Matrix.Translation(-piv)
            c2, _, lo, hi = ext(verts(ms, D)); D = Matrix.Translation(V(0, 0, support(c2.x, c2.y) - lo - min(sink, 0.25 * (hi - lo)))) @ D
        else:
            d = a0 + rnd.uniform(-0.75, 0.75); ax = V(-math.sin(d), math.cos(d), 0); piv = V(c.x, c.y, z0)
            th = R(rnd.uniform(70, 92)) if h > 1.4 * w or (h > 0.42 * H and h > 0.9 * w) else R(rnd.uniform(28, 55)) if h > 0.6 * w else R(rnd.uniform(6, 20))
            D = Matrix.Translation(piv) @ Matrix.Rotation(th, 4, ax) @ Matrix.Translation(-piv)
            c2, _, lo, hi = ext(verts(ms, D)); D = Matrix.Translation(V(0, 0, support(c2.x, c2.y) - lo - min(sink, 0.25 * (hi - lo)))) @ D
        for o in ms: DEAD[o.name] = out(o, D) if lit(o) else D @ M0[o.name]
        add(ms, DEAD)
    hide = Matrix.Translation(V(hide_at[0], hide_at[1], 0.0)); STAND = dict(M0)
    for key in rubs:     # standing: small, on the ground under the middle; fallen: where it was made, on the heap
        for o in pieces[key]:
            M = M0[o.name]; W = wv(o, M); x = sum(p.x for p in W) / len(W); y = sum(p.y for p in W) / len(W); lo = min(p.z for p in W); hi = max(p.z for p in W)
            STAND[o.name] = hide @ Matrix.Scale(0.05, 4) @ Matrix.Translation(-V(x, y, lo)) @ M
            DEAD[o.name] = Matrix.Translation(V(0, 0, support(x, y) - lo - min(sink, 0.25 * (hi - lo)))) @ M; add([o], DEAD)
    def pose(T):
        def f():
            for o in objs: o.matrix_world = T[o.name]
        return f
    return {'stand': pose(STAND), 'dead': pose(DEAD)}

def ship(fn, **kw):
    fn(); bpy.context.view_layer.update()
    rk = {**getattr(fn, 'ruin', {}), **kw}; fit = rk.pop('fit', None)     # fit: the model's own say on its size in the game (model3d.js)
    fr = ruin(**rk)
    o = export(MADE[-1], CUR, fr, {'fit': fit} if fit else None, lod=0)
    fr['stand'](); bpy.context.view_layer.update()
    if not o.get('skipped'): shutil.copy(o['path'], os.path.join(OUTDIR, MADE[-1] + '.json'))     # (GC_ONLY: the kit wrote nothing)
    return o
def how(**kw):
    def wrap(fn): fn.ruin = kw; return fn
    return wrap

# ================================================================ THE MOLT: grown
# (item 7 of the ground fight's guide; docs/ASSETS.md, "Each side's design language, everywhere": direction E, "the thorn", as its
# ships and its troops) The Molt grows its nests as it grows its hulls and its brood: wet dark chitin twisted like a spindle, spiral
# ridges round each stalk and dome with the sickly light down their grooves, thorns raked upward, a growth of sacs on one side only
# (lit dimly from inside, through their veins), bone at the business end (maws, tusks, ribs, fangs), frayed roots of flesh gripping
# the ground; no two alike. Each wears one small mark in the side's colour (`accent`, laid on by the game): it marks, never paints.
mglow = mat('e_m_seam_glow', '#86b03a', emit=1.3); mbio = mat('e_m_bio_glow', '#b8e84e', emit=3.0); meye = mat('e_m_eye', '#e0f29a', emit=2.5)
msac = mat('e_m_sac', '#3e4a1e', rough=0.2); msac_d = mat('e_m_sac_dark', '#2a3214', rough=0.2)
mflesh = mat('e_m_flesh', '#432a1f', rough=0.3); mflesh_d = mat('e_m_flesh_dark', '#22140e', rough=0.35); mbone_d = mat('e_m_bone_dark', '#5a5140', rough=0.72)
def zsec(secs, u):
    """Up a loft built along Z (u 0..1, by its sections): the centre and the two radii there."""
    n = len(secs) - 1; f = min(n - 1e-6, max(0.0, u * n)); i = int(f); t = f - i; a, b = secs[i], secs[i + 1]
    return tuple(a[0][k] + (b[0][k] - a[0][k]) * t for k in range(3)), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t
def zsurf(secs, u, th, lift=0.0):
    """A point on such a loft: u up it, th round it (0 the +X side, the Molt's left), lift out from its skin."""
    c, rx, ry = zsec(secs, u); return (c[0] + math.cos(th) * (rx + lift), c[1] + math.sin(th) * (ry + lift), c[2])
def spiral(name, secs, u0, u1, th0, turns, n=20, r=0.012, lift=-0.004):
    """A spiral ridge twisting up a stalk or a dome, the sickly light down the groove beside it (the ships' lit grooves)."""
    P = [zsurf(secs, u0 + (u1 - u0) * k / n, th0 + turns * TAU * k / n, lift) for k in range(n + 1)]
    loft(name, [(p, r, r) for p in P], sides=4, m=mglow)
    Q = [zsurf(secs, u0 + (u1 - u0) * k / n, th0 + 0.24 + turns * TAU * k / n, lift) for k in range(n + 1)]
    loft(name + 'r', [(p, r * 2.6, r * 2.6) for p in Q], sides=5, m=ch_l)
def thornz(name, base, out, L, r, m=None, rake=0.8):
    """A thorn raked upward: out from its root, sweeping up, thinning to a point."""
    o = V(*out).normalized(); up = V(0, 0, 1); p0 = V(*base)
    p1 = p0 + o * L * 0.45 + up * L * 0.18 * rake; p2 = p0 + o * L * 0.8 + up * L * 0.62 * rake
    return loft(name, [(tuple(p0 - o * r), r, r), (tuple(p1), r * 0.55, r * 0.55), (tuple(p2), 0.003, 0.003)], sides=5, m=m or ch_d)
def hsh(*a):
    h = math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719)))) * 43758.5453; return h - math.floor(h)
def thorns_up(name, secs, spots, L, r, seed=0):
    for k, (u, th) in enumerate(spots):
        h = hsh(k, seed); thornz('%s%d' % (name, k), zsurf(secs, u, th, -0.01), (math.cos(th), math.sin(th), 0.25), L * (0.75 + 0.5 * h), r, m=mbone_d if h < 0.3 else ch_d)
def gsac(name, c, rr, nrm, m=None):
    """A sac grown on one side, its flesh root under it, the light inside showing through two veins."""
    c = V(*c); n = V(*nrm).normalized(); up = V(0, 0, 1); side = up.cross(n)
    side = side.normalized() if side.length > 1e-6 else V(1, 0, 0)
    blob(name, r=rr, scale=(1, 1, 1.15), loc=tuple(c), sub=2, m=m or msac)
    blob(name + 'root', r=rr * 0.7, scale=(1, 1, 0.7), loc=tuple(c - n * rr * 0.5), sub=1, m=mflesh)
    for j, v in enumerate((-0.35, 0.3)):
        pts = [c + (n * math.cos(f) + up * math.sin(f) * 1.12 + side * v * 0.6) * rr * 0.97 for f in (-1.1, -0.55, 0.0, 0.55, 1.1)]
        loft('%sv%d' % (name, j), [(tuple(q), rr * 0.07, rr * 0.07) for q in pts], sides=4, m=mglow)
def froots(name, n, r0, r1, z0, seed=0, a0=0.0):
    """Frayed roots of flesh and chitin from the foot of a thing, curling down into the ground."""
    for i in range(n):
        h = hsh(i, seed, 3); a = a0 + i / n * TAU + (h - 0.5) * 0.5; c, s = math.cos(a), math.sin(a); rr = r0 * (0.9 + 0.2 * h); mid = rr + (r1 - rr) * 0.5
        P = [(c * rr, s * rr, z0), (c * mid - s * 0.07, s * mid + c * 0.07, z0 * 0.55 + 0.03), (c * r1, s * r1, 0.0)]
        loft('%s%d' % (name, i), [(P[0], 0.075, 0.075), (P[1], 0.05, 0.05), (P[2], 0.012, 0.012)], sides=5, m=mflesh if i % 2 else ch_d)
def mark(name, at, nrm, r=0.075):
    """The side's mark: a small blot of its colour (laid on by the game) on the surface at `at`, facing nrm."""
    n = V(*nrm).normalized(); o = blob(name, r=r, scale=(1, 1, 0.32), loc=(0, 0, 0), sub=1, m=accent)
    o.rotation_euler = n.to_track_quat('Z', 'Y').to_euler(); o.location = at; return o
def veined(name, c, ax, lams, th=(0.3, 0.75, 1.25, 1.75, 2.25, 2.65), r=0.02):
    """Veins over a sac (centre c, semi-axes ax), the light inside showing through them: one down each of lams (round it)."""
    for k, lam in enumerate(lams):
        pts = [(c[0] + ax[0] * 1.02 * math.sin(t) * math.cos(lam), c[1] + ax[1] * 1.02 * math.sin(t) * math.sin(lam), c[2] + ax[2] * 1.02 * math.cos(t)) for t in th]
        loft('%s%d' % (name, k), [(p, r, r) for p in pts], sides=4, m=mglow)

@how(seed=4, slump=('dome', 'skirt'), stay=('root',), flat=('rib',))
def hive():
    # the nest: a dome of chitin twisted like a spindle over a skirt of it, lit grooves winding up it, thorns raked up its right
    # side and down its back, a bone-toothed maw at the front between two tusks, three chimneys breathing spores from glowing
    # throats, a growth of sacs at its left foot, roots of flesh gripping the ground
    start('prop_hive')
    blob('skirt', r=1.0, scale=(1, 1, 0.26), loc=(0, 0, 0.04), sub=2, m=ch_d, rough=0.18, seed=2)
    DOME = [((0, 0, 0.05), 0.9, 0.9, 0.0), ((0, 0, 0.42), 0.88, 0.86, 0.3), ((0, 0.02, 0.76), 0.76, 0.74, 0.6), ((0, 0.04, 1.04), 0.58, 0.56, 0.9), ((0, 0.06, 1.24), 0.36, 0.35, 1.2), ((0, 0.06, 1.36), 0.12, 0.12, 1.5)]
    with unit('dome'):
        loft('dome', DOME, sides=16, m=ch)
        for k in range(5): spiral('domeg%d' % k, DOME, 0.04, 0.86, k * TAU / 5 + 0.4, 0.55, n=26, r=0.014, lift=-0.006)
        thorns_up('rthorn', DOME, [(0.22, R(180)), (0.38, R(204)), (0.5, R(165)), (0.3, R(148)), (0.58, R(220)), (0.66, R(186))], 0.34, 0.055, seed=3)
        mark('mark', zsurf(DOME, 0.62, R(-58), -0.004), (0.45, -0.75, 0.5))
    o = disc('mawring', 0.34, 0.12, 0, mflesh, 10, r2=0.3); o.location = (0, -0.8, 0.38); o.rotation_euler = (R(78), 0, 0)
    o = disc('maw', 0.27, 0.14, 0, maw, 10); o.location = (0, -0.8, 0.38); o.rotation_euler = (R(78), 0, 0)
    for i in range(8):     # teeth round the maw
        a = i / 8 * TAU; c, s = math.cos(a), math.sin(a)
        spike('tooth%d' % i, (c * 0.3, -0.84, 0.38 + s * 0.3), (c * 0.2, -0.98, 0.38 + s * 0.2), 0.04, m=mbone)
    ball('mawglow', (0, -0.82, 0.38), mbio, 0.07)
    for s in (-1, 1):     # the tusks, and two ribs of bone over the dome
        spike('tusk%d' % (s > 0), (s * 0.42, -0.72, 0.3), (s * 0.16, -1.22, 0.06), 0.1, m=mbone, flat=0.8)
        bone('rib%d' % (s > 0), (s * 0.78, -0.3, 0.08), (s * 1.02, 0.1, 0.95), (s * 0.28, 0.36, 1.2), 0.055, mbone, n=7)
    for i, (x, y, h, r) in enumerate([(0.0, 0.18, 0.55, 0.13), (0.34, 0.3, 0.42, 0.1), (-0.3, 0.36, 0.36, 0.09)]):
        z = 1.3 - math.hypot(x, y - 0.06) * 0.9
        with unit('chim%d' % i):
            C = [((x, y, z - 0.1), r * 1.3, r * 1.3, 0.0), ((x, y, z + h * 0.45), r, r, 0.7), ((x + 0.02, y, z + h * 0.8), r * 0.8, r * 0.8, 1.4), ((x + 0.03, y, z + h), r * 1.1, r * 1.1, 2.0)]
            loft('chim%d' % i, C, sides=8, m=ch if i else ch_l)
            spiral('chimg%d' % i, C, 0.12, 0.88, i * 2.1, 0.8, n=12, r=0.008, lift=-0.004)
            disc('puff%d' % i, r * 0.88, 0.04, z + h - 0.025, mbio, 8, at=(x + 0.03, y))
            thornz('chimt%d' % i, zsurf(C, 0.4, R(200 + 40 * i), -0.01), (math.cos(R(200 + 40 * i)), math.sin(R(200 + 40 * i)), 0.3), 0.14, 0.025)
    for i in range(6):     # thorns down its back, raked up
        t = i / 5; y = -0.1 + t * 0.85; z = 1.32 - t * 0.95
        thornz('spine%d' % i, (0, y, z - 0.07), (0, 0.55, 1), 0.36 - t * 0.12, 0.055, m=mbone_d if i % 2 else ch_d)
    for i, (a, r, z, s) in enumerate([(-0.38, 0.84, 0.14, 0.17), (0.0, 0.9, 0.13, 0.15), (0.34, 0.86, 0.16, 0.15), (-0.12, 0.8, 0.36, 0.12), (0.56, 0.8, 0.13, 0.12)]):
        with unit('sac%d' % i): gsac('sac%d' % i, (math.cos(a) * r, math.sin(a) * r, z), s, (math.cos(a), math.sin(a), 0.35), m=msac if i % 3 else msac_d)
    froots('root', 6, 0.82, 1.2, 0.14, seed=3, a0=0.6)
    rubble(14, 1.15, [ch, ch_d, ch_l, mbone], seed=4)

@how(seed=7, slump=('bulb', 'base'), stay=('claw',))
def turret_bugs():
    # the spitter: a twisted bulb of chitin on three legs tipped with bone, its neck reaching forward to a fanged head with acid in
    # its mouth; a growth of sacs on its left, thorns on its right and down its back
    start('prop_turret_bugs')
    blob('base', r=0.62, scale=(1, 1, 0.42), loc=(0, 0.08, 0.1), sub=2, m=ch_d, rough=0.14, seed=3)
    BU = [((0, 0.12, 0.18), 0.5, 0.5, 0.0), ((0, 0.12, 0.42), 0.55, 0.54, 0.45), ((0, 0.1, 0.66), 0.48, 0.46, 0.9), ((0, 0.06, 0.84), 0.32, 0.3, 1.35), ((0, 0.02, 0.94), 0.16, 0.16, 1.8)]
    with unit('bulb'):
        loft('bulb', BU, sides=14, m=ch)
        for k in range(3): spiral('bulbg%d' % k, BU, 0.06, 0.86, k * TAU / 3, 0.6, n=20, r=0.012)
        thorns_up('bthorn', BU, [(0.32, R(172)), (0.48, R(198)), (0.6, R(152)), (0.4, R(222))], 0.28, 0.045, seed=2)
        mark('mark', zsurf(BU, 0.5, R(-125), -0.004), (-0.55, -0.8, 0.3))
    U = unit('neck'); U.__enter__()
    NK = [((0, -0.05, 0.82), 0.2, 0.2), ((0, -0.3, 0.98), 0.17, 0.17), ((0, -0.56, 1.0), 0.15, 0.15), ((0, -0.8, 0.92), 0.14, 0.14), ((0, -0.96, 0.82), 0.17, 0.17)]
    loft('neck', NK, sides=9, m=ch_l)
    for k in (1, 2, 3): ball('neckjoint%d' % k, NK[k][0], mflesh_d, NK[k][1] * 1.06, sub=1)
    for k, (y, z) in enumerate(((-0.3, 1.14), (-0.56, 1.14))): thornz('neckt%d' % k, (0, y, z - 0.04), (0, 0.6, 1), 0.2, 0.035)
    loft('head', [((0, -0.9, 0.85), 0.2, 0.2), ((0, -1.08, 0.76), 0.22, 0.19), ((0, -1.2, 0.7), 0.17, 0.14)], sides=9, m=ch_d)
    ball('spit', (0, -1.17, 0.71), mbio, 0.1, sub=2)
    for s in (-1, 1): ball('eye%d' % (s > 0), (s * 0.13, -1.04, 0.9), meye, 0.032); ball('eyes%d' % (s > 0), (s * 0.17, -0.98, 0.86), meye, 0.02)
    for i, (x, z) in enumerate([(-0.1, 0.8), (0.1, 0.8), (-0.13, 0.62), (0.13, 0.62)]):
        spike('fang%d' % i, (x, -1.12, z), (x * 0.6, -1.32, z - 0.08 if z > 0.7 else z + 0.06), 0.035, m=mbone)
    U.__exit__(None, None, None)
    for i in range(3):
        a = R(90) + i * R(120) + R(60); c, s = math.cos(a), math.sin(a)
        bone('claw%d' % i, (c * 0.4, 0.08 + s * 0.4, 0.22), (c * 0.85, 0.08 + s * 0.85, 0.42), (c * 0.98, 0.08 + s * 0.98, 0.04), 0.05, ch_d, n=6, r_end=0.03, knob=1.2)
        spike('claw%dt' % i, (c * 0.97, 0.08 + s * 0.97, 0.07), (c * 1.04, 0.08 + s * 1.04, 0.0), 0.03, m=mbone)
    for i, (x, y, z, s) in enumerate([(0.36, 0.3, 0.6, 0.15), (0.46, 0.06, 0.46, 0.13), (0.3, 0.48, 0.38, 0.13)]):
        with unit('sac%d' % i): gsac('sac%d' % i, (x, y, z), s, (x, y - 0.12, 0.3))
    for i in range(4): t = i / 3; thornz('spine%d' % i, (0, 0.24 + t * 0.32, 0.88 - t * 0.38), (0, 0.6, 1), 0.24, 0.04, m=mbone_d if i % 2 else ch_d)
    rubble(8, 0.8, [ch, ch_d, mbone], seed=7, size=(0.06, 0.16))

@how(seed=11, slump=('mound',), stay=('root',))
def relay_bugs():
    # the scent relay: a stalk twisted up from a mound, lit grooves winding round it, a sac at its top lit through its veins and
    # a bright bud above it, two long feelers barbed with bone arching off it; three lesser stalks budding round its foot
    start('poi_relay_bugs')
    blob('mound', r=0.92, scale=(1, 1, 0.3), loc=(0, 0, 0.02), sub=2, m=ch_d, rough=0.2, seed=5)
    ST = [((0, 0, 0.1), 0.26, 0.26, 0.0), ((0.02, 0, 0.55), 0.19, 0.19, 0.6), ((0.05, 0.02, 1.0), 0.16, 0.16, 1.2), ((0.04, 0.03, 1.4), 0.14, 0.14, 1.8), ((0, 0.02, 1.72), 0.16, 0.16, 2.4)]
    U = unit('stalk'); U.__enter__()
    loft('stalk', ST, sides=10, m=ch)
    for k in range(2): spiral('stalkg%d' % k, ST, 0.04, 0.95, k * math.pi, 1.4, n=28, r=0.01)
    thorns_up('sthorn', ST, [(0.3, R(200)), (0.55, R(160)), (0.75, R(195)), (0.45, R(230))], 0.2, 0.032, seed=4)
    mark('mark', zsurf(ST, 0.16, R(-90), -0.004), (0, -1, 0.15), r=0.06)
    disc('cup', 0.2, 0.08, 1.68, mflesh, 10, r2=0.24, at=(0, 0.02))
    NC, NA = (0, 0.02, 1.86), (0.2, 0.2, 0.24)
    blob('node', r=0.2, scale=(1, 1, 1.2), loc=NC, sub=2, m=msac)
    veined('nodevein', NC, NA, (0.4, 2.0, 3.5, 5.0))
    ball('nodebud', (0, 0.02, 2.09), mbio, 0.06)
    for s in (-1, 1):
        P = bez((s * 0.08, 0.02, 1.98), (s * 0.55, -0.2, 2.35), (s * 0.95, -0.45, 1.95), 8)
        loft('feeler%d' % (s > 0), [(tuple(p), 0.035 * (1 - i / 9), 0.035 * (1 - i / 9)) for i, p in enumerate(P)], sides=5, m=ch_d)
        for k in range(2, 7):
            p = P[k]; spike('barb%d_%d' % (s > 0, k), tuple(p), (p.x + s * 0.02, p.y - 0.14, p.z - 0.1), 0.014, m=mbone, sides=3)
    U.__exit__(None, None, None)
    for i, (x, y, h) in enumerate([(0.5, 0.3, 0.7), (-0.46, 0.36, 0.55), (0.18, -0.55, 0.45)]):
        with unit('sub%d' % i):
            S = [((x, y, 0.06), 0.12, 0.12, 0.0), ((x, y, h * 0.6), 0.09, 0.09, 0.8), ((x, y, h), 0.1, 0.1, 1.6)]
            loft('sub%d' % i, S, sides=7, m=ch_l)
            spiral('subg%d' % i, S, 0.1, 0.9, i * 1.7, 0.9, n=10, r=0.006, lift=-0.003)
            ball('subnode%d' % i, (x, y, h + 0.04), mglow, 0.07)
    froots('root', 5, 0.66, 1.08, 0.14, seed=11, a0=0.3)
    rubble(10, 1.05, [ch, ch_d, ch_l], seed=11)

@how(seed=13, stay=('floor', 'pod'), flat=('rib',))
def cache_bugs():
    # the larder: great bone ribs arched over a heap of silk cocoons and lumps of resin lit from within, a roof plate of chitin on
    # the ribs with two lit grooves along it and thorns raked up its ridge
    start('poi_cache_bugs')
    blob('floor', r=0.95, scale=(1, 1, 0.12), loc=(0, 0, 0.0), sub=2, m=ch_d, rough=0.2, seed=8)
    for i, x in enumerate((-0.55, 0.0, 0.55)):
        bone('rib%d' % i, (x, -0.78, 0.04), (x, -0.1, 1.6), (x, 0.78, 0.04), 0.06, mbone, n=9, knob=1.4)
    P = bez((0, -0.78, 0.04), (0, -0.1, 1.6), (0, 0.78, 0.04), 11)
    with unit('roof'):
        loft('roof', [(tuple(p + V(0, 0, 0.075)), 0.74, 0.035) for p in P[2:9]], sides=4, m=ch)
        for g, xx in enumerate((-0.34, 0.34)):     # two lit grooves along it, on its outward face (square to the arch)
            pts = []
            for k in range(2, 9):
                t = (P[min(k + 1, 10)] - P[max(k - 1, 0)]).normalized(); nrm = V(0, -t.z, t.y)
                if nrm.z < 0: nrm = -nrm
                pts.append((tuple(P[k] + V(xx, 0, 0.075) + nrm * 0.03), 0.009, 0.009))
            loft('roofg%d' % g, pts, sides=4, m=mglow)
        for i, p in enumerate(P[3:8]): thornz('ridge%d' % i, tuple(p + V(0, 0, 0.09)), (0, 0.25, 1), 0.26, 0.042, m=mbone_d if i % 2 else ch_d)
        mark('mark', tuple(P[4] + V(0.5, 0, 0.11)), (0.1, -0.5, 1))
    for i, (x, y, s) in enumerate([(-0.3, -0.1, 0.24), (0.15, 0.1, 0.27), (0.42, -0.25, 0.2), (-0.1, 0.35, 0.22), (0.4, 0.38, 0.18), (-0.5, 0.3, 0.19), (0.0, -0.4, 0.2)]):
        o = ball('pod%d' % i, (x, y, s * 0.85), silk, s, sub=2, scale=(1, 0.8, 1.35)); o.rotation_euler = (R(20 * (i % 3 - 1)), R(30 * ((i * 7) % 3 - 1)), 0)
    for i, (x, y, s) in enumerate([(-0.15, -0.55, 0.12), (0.62, 0.0, 0.11), (-0.62, -0.25, 0.1), (0.25, 0.6, 0.1)]):
        o = box('amber%d' % i, (s, s * 0.8, s * 1.6), (x, y, s * 0.7), m=ichor, rot=(R(12 * i), R(-10 * i), R(37 * i)), taper=0.4)
    rubble(10, 1.05, [mbone, ch, silk], seed=13)

@how(seed=17, slump=('ring',), stay=('vein',), flat=('rib',))
def battery_bugs():
    # the brood heart: a great sac lit from within through its veins, held up in a cradle of twisted chitin and ribs of bone, its
    # bright core bulging at the front; veins of flesh running from it into the ground, the light along them
    start('poi_battery_bugs')
    blob('ring', r=0.9, scale=(1, 1, 0.28), loc=(0, 0, 0.04), sub=2, m=ch_d, rough=0.16, seed=9)
    CR = [((0, 0, 0.12), 0.5, 0.5, 0.0), ((0, 0, 0.42), 0.36, 0.36, 0.6), ((0, 0, 0.62), 0.42, 0.42, 1.2)]
    with unit('cradle'):
        loft('cradle', CR, sides=12, m=ch)
        for k in range(3): spiral('cradleg%d' % k, CR, 0.05, 0.92, k * TAU / 3, 0.45, n=12, r=0.01)
        mark('mark', zsurf(CR, 0.5, R(-90), -0.004), (0, -1, 0.1), r=0.065)
    HC, HA = (0, 0, 1.12), (0.5, 0.5, 0.575)
    with unit('heart'):
        blob('heart', r=0.5, scale=(1, 1, 1.15), loc=HC, sub=3, m=msac)
        veined('heartvein', HC, HA, (0.2, 1.1, 2.0, 2.9, 3.7, 4.6, 5.5), r=0.022)
        for k, (t, lam, r) in enumerate(((1.3, 0.6, 0.12), (1.9, 2.5, 0.1), (1.1, 3.9, 0.11), (2.1, 5.2, 0.09))):
            blob('heartbud%d' % k, r=r, loc=(HA[0] * 0.95 * math.sin(t) * math.cos(lam), HA[1] * 0.95 * math.sin(t) * math.sin(lam), HC[2] + HA[2] * 0.95 * math.cos(t)), sub=1, m=msac_d)
        ball('core', (0.0, -0.4, 1.16), mbio, 0.16, sub=2)     # (bulging from the heart's front)
    for i in range(6):
        a = i / 6 * TAU + 0.25; c, s = math.cos(a), math.sin(a)
        bone('rib%d' % i, (c * 0.38, s * 0.38, 0.55), (c * 0.92, s * 0.92, 1.05), (c * 0.3, s * 0.3, 1.7), 0.045, mbone, n=8, r_end=0.02)
    for i in range(5):
        a = i / 5 * TAU + 0.7; c, s = math.cos(a), math.sin(a)
        P = bez((c * 0.4, s * 0.4, 0.7), (c * 0.75, s * 0.75, 0.55), (c * 1.05, s * 1.05, 0.0), 6)
        loft('vein%d' % i, [(tuple(p), 0.05 - k * 0.005, 0.05 - k * 0.005) for k, p in enumerate(P)], sides=6, m=mflesh)
        loft('vein%dg' % i, [(tuple(p + V(0, 0, 0.044 - k * 0.005)), 0.009, 0.009) for k, p in enumerate(P[:-1])], sides=4, m=mglow)
    rubble(10, 1.05, [ch, mbone, mflesh], seed=17)

@how(seed=19, slump=('base',), stay=('root',))
def broadcast_bugs():
    # the chorus: a twisted column, lit grooves winding up it, horns of chitin opening round it each with a lip of bone and a
    # glowing throat, thorns raked up between them
    start('poi_broadcast_bugs')
    blob('base', r=0.9, scale=(1, 1, 0.3), loc=(0, 0, 0.02), sub=2, m=ch_d, rough=0.2, seed=10)
    CO = [((0, 0, 0.1), 0.34, 0.34, 0.0), ((0, 0, 0.6), 0.24, 0.24, 0.6), ((0, 0, 1.1), 0.2, 0.2, 1.2), ((0, 0, 1.6), 0.18, 0.18, 1.8), ((0, 0, 1.95), 0.24, 0.24, 2.4), ((0, 0, 2.05), 0.06, 0.06, 2.6)]
    U = unit('column'); U.__enter__()
    loft('column', CO, sides=10, m=ch)
    for k in range(2): spiral('columng%d' % k, CO, 0.03, 0.92, k * math.pi + 0.3, 1.5, n=30, r=0.011)
    mark('mark', zsurf(CO, 0.12, R(-90), -0.004), (0, -1, 0.2), r=0.07)
    for i, (a, z, L) in enumerate([(R(-90), 1.55, 0.7), (R(30), 1.35, 0.62), (R(150), 1.15, 0.6), (R(-30), 0.85, 0.5), (R(210), 0.65, 0.45)]):
        c, s = math.cos(a), math.sin(a); end = V(c * L, s * L, z + 0.18); mid = V(c * L * 0.5, s * L * 0.5, z + 0.02); d = (end - mid).normalized()
        loft('horn%d' % i, [((c * 0.12, s * 0.12, z - 0.1), 0.08, 0.08), (tuple(mid), 0.11, 0.11), (tuple(end), 0.24, 0.24)], sides=10, m=ch_l if i % 2 else ch, cap=False)
        loft('hornlip%d' % i, [(tuple(end - d * 0.03), 0.242, 0.242), (tuple(end + d * 0.012), 0.256, 0.256)], sides=10, m=mbone, cap=False)
        cyl('hornin%d' % i, tuple(mid + d * 0.04), tuple(mid + d * 0.07), 0.12, m=mflesh_d, sides=10)     # (the membrane at the back of its throat)
        ball('throat%d' % i, (c * L * 0.62, s * L * 0.62, z + 0.06), mglow, 0.1, sub=2)
        thornz('hornt%d' % i, tuple(mid + V(0, 0, 0.08)), (c, s, 0.6), 0.2, 0.03, m=mbone_d if i % 2 else ch_d)
    U.__exit__(None, None, None)
    froots('root', 5, 0.62, 1.06, 0.12, seed=19, a0=0.8)
    rubble(10, 1.05, [ch, ch_d, ch_l], seed=19)

# ================================================================ THE FOUNDRY: spine and blocks
# (item 7 of the ground fight's guide; docs/ASSETS.md, "Each side's design language, everywhere": direction E, as its ships and
# its troops) The Foundry builds its works as it builds its hulls: girder frames with black slab panels hung on them and red
# iron only as plates, the heaviest at the front; bare vents glowing furnace orange; radiator fins where the old works had
# smokestacks; amber lamps and sensor heads with rows of lenses (no windows, no crew); seams, rivet rows and rust only as
# streaks. Each wears one small mark in the side's colour (`accent`, laid on by the game): the side's colour marks, it never paints.
fslab = mat('e_f_slab', '#19140f', rough=0.7, metal=0.25); fslab_hi = mat('e_f_slab_hi', '#2b231d', rough=0.68, metal=0.25)
fgird = mat('e_f_girder', '#2f2a28', rough=0.6, metal=0.5); fplate = mat('e_f_iron_plate', '#86321f', rough=0.6, metal=0.3)
fseam = mat('e_f_seam', '#0b0807', rough=0.9); frust = mat('e_f_rust', '#4c2716', rough=0.95); friv = mat('e_f_rivet', '#bb7352', rough=0.5, metal=0.5)
fhaz = mat('e_f_hazard', '#b9802a', rough=0.6, metal=0.2)
famber = mat('e_f_amber_lamp', '#ffb040', emit=3.5); fvent = mat('e_f_vent_hot', '#ff7a3d', emit=4.0); frad = mat('e_f_radiator_glow', '#e0561f', emit=2.4)
def fins_at(name, x, y, z0, w, h, n=3, gap=0.09, axis='x'):
    """A bank of radiator fins standing from z0, glowing, in a girder frame; spaced along `axis`."""
    for k in range(n):
        o = (k - (n - 1) / 2) * gap; p = (x + o, y, z0 + h / 2) if axis == 'x' else (x, y + o, z0 + h / 2)
        box('%s%d' % (name, k), (0.02, w, h) if axis == 'x' else (w, 0.02, h), p, m=frad)
    span = (n - 1) * gap + 0.05     # (a frame round the bank, so what is left of it stands when the glow goes out)
    frame_box(name + 'fr', (x, y, z0 + h / 2), (span, w, h) if axis == 'x' else (w, span, h), t=0.012)
def lenses(name, c, w, n):
    """A row of n amber lenses across a sensor head's face (c: the face's middle, w: its width)."""
    for k in range(n): box('%s%d' % (name, k), (w * 0.18, 0.016, w * 0.18), (c[0] + (k - (n - 1) / 2) * w * 0.26, c[1], c[2]), m=famber)
def frame_box(name, c, size, t=0.025):
    """The twelve girders of a box frame round a block (c: its centre)."""
    x, y, z = c; a, b, h = size[0] / 2, size[1] / 2, size[2] / 2
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('%sv%d%d' % (name, sx > 0, sy > 0), (x + sx * a, y + sy * b, z - h), (x + sx * a, y + sy * b, z + h), t, m=fgird, sides=4)
    for sz in (-1, 1):
        for sy in (-1, 1): cyl('%sx%d%d' % (name, sz > 0, sy > 0), (x - a, y + sy * b, z + sz * h), (x + a, y + sy * b, z + sz * h), t, m=fgird, sides=4)
        for sx in (-1, 1): cyl('%sy%d%d' % (name, sz > 0, sx > 0), (x + sx * a, y - b, z + sz * h), (x + sx * a, y + b, z + sz * h), t, m=fgird, sides=4)
def sensor(name, at, w=0.14, n=3):
    """A sensor head: a slab box with a row of amber lenses to the front (-Y)."""
    box(name, (w, w * 0.85, w * 0.7), at, m=fslab_hi, bevel=0.008); lenses(name + 'lens', (at[0], at[1] - w * 0.425 - 0.006, at[2]), w, n)

@how(seed=23, slump=('hall', 'roof'), stay=('apron', 'pad'), fit=2.38)     # (fit: the size the old works had in the game, its stacks the tallest)
def fab():
    # the works: a hall of black slab hung on a girder frame, red plates bolted to its front and back, a sawtooth roof lit amber
    # along its teeth, the furnace door glowing behind bars, banks of radiator fins on the roof where the stacks were, a conveyor
    # up from an ore bin, a gantry crane over the yard, a sensor mast
    start('prop_fab')
    box('apron', (1.9, 1.6, 0.06), (0, 0, 0.03), m=fslab_hi)
    with unit('hall'):     # x -0.73..0.63, y -0.48..0.58 (front to -Y), z 0.06..0.76
        box('hall', (1.36, 1.06, 0.7), (-0.05, 0.05, 0.41), m=fslab, bevel=0.015)
        frame_box('hallframe', (-0.05, 0.05, 0.41), (1.42, 1.12, 0.72), t=0.03)
        for i, x in enumerate((-0.52, 0.42)):
            box('hallplate%d' % i, (0.32, 0.04, 0.34), (x, -0.5, 0.42), m=fplate)
            for j, z in enumerate((0.56, 0.28)): rivets('hallrv%d%d' % (i, j), (x - 0.13, -0.522, z), (x + 0.13, -0.522, z), 5, 0.012, friv)
        box('hallback', (0.9, 0.04, 0.3), (-0.1, 0.6, 0.45), m=fplate)
        for j, z in enumerate((0.58, 0.32)): rivets('hallbrv%d' % j, (-0.5, 0.622, z), (0.3, 0.622, z), 10, 0.012, friv)
        for s, xf in ((1, 0.632), (-1, -0.732)):
            for k, y in enumerate((-0.2, 0.12, 0.38)): box('hallseam%d%d' % (s > 0, k), (0.01, 0.01, 0.62), (xf, y, 0.41), m=fseam)
        box('door', (0.5, 0.06, 0.46), (-0.05, -0.51, 0.31), m=fvent); box('doorframe', (0.62, 0.08, 0.56), (-0.05, -0.49, 0.34), m=fgird)
        for k in range(4): box('doorbar%d' % k, (0.035, 0.03, 0.46), (-0.23 + k * 0.12, -0.55, 0.31), m=fgird)
        box('lintel', (0.7, 0.12, 0.08), (-0.05, -0.52, 0.62), m=fslab_hi)
        box('mark', (0.12, 0.02, 0.12), (0.42, -0.528, 0.42), m=accent)
        for k, (x, l) in enumerate([(0.24, 0.2), (-0.38, 0.15), (0.55, 0.12)]): box('streak%d' % k, (0.026, 0.005, l), (x, -0.481, 0.74 - l / 2), m=frust)
    for i in range(3):     # the sawtooth roof: a steep face lit amber to the front, a long slope behind
        x = -0.52 + i * 0.47
        box('roof%d' % i, (0.47, 1.14, 0.06), (x, 0.05, 0.86), m=fslab_hi, rot=(0, R(-24), 0))
        box('tooth%d' % i, (0.04, 1.1, 0.19), (x + 0.215, 0.05, 0.86), m=famber)
    for i, (x, y, h) in enumerate([(-0.5, 0.36, 0.5), (-0.03, 0.36, 0.42), (0.44, 0.36, 0.34)]):
        with unit('stack%d' % i):     # (the old stacks' places, and their ruin: radiator banks now, standing on the roof)
            box('stack%d' % i, (0.26, 0.3, 0.1), (x, y, 0.84), m=fgird)
            fins_at('fin%d_' % i, x, y, 0.88, 0.26, h, n=3, gap=0.08)
    box('bin', (0.42, 0.46, 0.36), (0.88, -0.38, 0.24), m=fslab, bevel=0.02, taper=1.18); box('ore', (0.38, 0.4, 0.08), (0.88, -0.38, 0.44), m=fvent)
    box('binplate', (0.3, 0.02, 0.16), (0.88, -0.618, 0.26), m=fplate)
    with unit('belt'):
        box('belt', (0.16, 0.86, 0.05), (0.88, 0.05, 0.62), m=fslab_hi, rot=(R(28), 0, 0))
        for k, y in enumerate((-0.12, 0.22)): cyl('beltleg%d' % k, (0.88, y, 0.0), (0.88, y, 0.52 + (y + 0.12) * 0.55), 0.025, m=fgird, sides=4)
    with unit('gantry'):
        for k, (x, y) in enumerate([(0.6, -0.72), (-0.7, -0.72)]): cyl('gleg%d' % k, (x, y, 0.0), (x, y, 1.05), 0.03, m=fgird, sides=4)
        box('gantry', (1.42, 0.07, 0.07), (-0.05, -0.72, 1.06), m=fgird); box('trolley', (0.14, 0.12, 0.08), (0.3, -0.72, 1.0), m=fplate)
        cyl('hook', (0.3, -0.72, 0.97), (0.3, -0.72, 0.7), 0.01, m=fseam, sides=3); box('load', (0.16, 0.16, 0.12), (0.3, -0.72, 0.64), m=fslab_hi)
        box('glamp', (0.045, 0.045, 0.045), (-0.7, -0.72, 1.1), m=famber)
    with unit('mast'):
        cyl('mastpole', (0.72, 0.5, 0.06), (0.72, 0.5, 1.55), 0.022, m=fgird, sides=4)
        for k, z in enumerate((0.5, 1.0)): cyl('maststay%d' % k, (0.72, 0.5, z), (0.62, 0.5, z - 0.06), 0.012, m=fgird, sides=4)
        sensor('masthead', (0.72, 0.5, 1.6)); box('masttip', (0.04, 0.04, 0.12), (0.72, 0.5, 1.7), m=fgird); box('mastlamp', (0.04, 0.04, 0.04), (0.72, 0.5, 1.78), m=famber)
    for i, z in enumerate((0.18, 0.3)): cyl('pipe%d' % i, (-0.77, -0.4, z), (-0.77, 0.55, z), 0.04, m=fgird, sides=6)
    rubble(14, 1.15, [fslab, fslab_hi, fgird, fplate], seed=23)

@how(seed=29, stay=('base', 'ring', 'rv'))
def turret_bots():
    # the turret: an eight-sided slab base on a girder ring, a black slab housing with a red glacis plate riveted on, one heavy
    # gun banded red with a muzzle brake and a lighter one beside it, a sensor head with amber lenses, radiator fins on the back
    start('prop_turret_bots')
    disc('base', 0.62, 0.22, 0, fslab, 8, r2=0.56); disc('ring', 0.5, 0.06, 0.22, fgird, 8)
    for i in range(8): a = (i + 0.5) / 8 * TAU; box('rv%d' % i, (0.045, 0.045, 0.045), (math.cos(a) * 0.585, math.sin(a) * 0.585, 0.16), m=friv, bevel=0.01)
    U = unit('housing'); U.__enter__()
    box('housing', (0.7, 0.8, 0.36), (0, 0.08, 0.46), m=fslab, bevel=0.02, taper=0.86)
    box('glacis', (0.66, 0.3, 0.08), (0, -0.38, 0.5), m=fplate, rot=(R(-38), 0, 0))
    rivets('glrv', (-0.27, -0.44, 0.565), (0.27, -0.44, 0.565), 7, 0.012, friv)
    box('roof', (0.6, 0.66, 0.06), (0, 0.08, 0.66), m=fslab_hi)
    for k in range(2): box('roofseam%d' % k, (0.008, 0.62, 0.008), (-0.1 + k * 0.2, 0.08, 0.692), m=fseam)
    cyl('mantlet', (0, -0.38, 0.5), (0, -0.5, 0.5), 0.12, m=fslab_hi, sides=8)
    cyl('gun', (0, -0.42, 0.5), (0, -1.42, 0.52), 0.06, m=fgird, sides=8)
    for k in range(2): cyl('gband%d' % k, (0, -0.65 - k * 0.3, 0.505), (0, -0.7 - k * 0.3, 0.505), 0.075, m=fplate, sides=8)
    box('brake', (0.2, 0.18, 0.11), (0, -1.42, 0.52), m=fslab_hi, bevel=0.02); box('brakeslot', (0.22, 0.04, 0.05), (0, -1.38, 0.52), m=fseam)
    cyl('coax', (0.22, -0.4, 0.44), (0.22, -0.92, 0.44), 0.03, m=fgird, sides=6)
    box('scope', (0.16, 0.14, 0.16), (-0.18, -0.12, 0.76), m=fslab_hi); lenses('lens', (-0.18, -0.196, 0.78), 0.16, 3)
    fins_at('exfin', 0.0, 0.3, 0.69, 0.22, 0.24, n=4, gap=0.09)
    for s in (-1, 1): box('skirt%d' % (s > 0), (0.05, 0.74, 0.24), (s * 0.38, 0.08, 0.38), m=fslab_hi)
    box('mark', (0.02, 0.12, 0.12), (0.41, 0.2, 0.4), m=accent)
    box('streak', (0.022, 0.005, 0.12), (-0.2, -0.282, 0.58), m=frust, rot=(R(-38), 0, 0))
    U.__exit__(None, None, None)
    rubble(8, 0.8, [fslab, fslab_hi, fgird], seed=29, size=(0.06, 0.15))

@how(seed=31, stay=('pit', 'floor', 'plate', 'race'))
def cannon():
    # the great gun: an eight-sided slab pit hung with red plates, a girder cradle on recoil rams, a long barrel banded red at the
    # sky with a muzzle brake, the breech glowing through its vent rings, a shell hoist, radiator fins for its reactor
    start('prop_cannon')
    disc('pit', 0.98, 0.3, 0, fslab, 8, r2=0.9); disc('floor', 0.82, 0.04, 0.3, fslab_hi, 8)
    for i in range(8): a = (i + 0.5) / 8 * TAU; box('plate%d' % i, (0.62, 0.05, 0.26), (math.cos(a) * 0.93, math.sin(a) * 0.93, 0.14), m=fplate if i % 2 else fslab_hi, rot=(R(-8), 0, a + math.pi / 2))
    disc('race', 0.56, 0.12, 0.34, fgird, 12)
    U = unit('gun'); U.__enter__()
    box('cradle', (0.78, 0.9, 0.5), (0, 0.1, 0.7), m=fslab, bevel=0.03, taper=0.82)
    for s in (-1, 1): box('cheek%d' % (s > 0), (0.08, 0.86, 0.7), (s * 0.42, 0.08, 0.82), m=fslab_hi, taper=0.7)
    for s in (-1, 1): rivets('cheekrv%d' % (s > 0), (s * 0.465, -0.28, 0.62), (s * 0.465, 0.44, 0.62), 7, 0.014, friv)
    box('mark', (0.02, 0.14, 0.14), (0.47, 0.2, 0.8), m=accent)
    cyl('breech', (0, 0.42, 0.78), (0, 0.06, 1.08), 0.27, m=fslab_hi, sides=10)
    for k in range(3): cyl('breechvent%d' % k, (0, 0.36 - k * 0.1, 0.83 + k * 0.083), (0, 0.33 - k * 0.1, 0.855 + k * 0.083), 0.285, m=fvent, sides=10)
    cyl('barrel', (0, 0.1, 1.0), (0, -1.25, 2.25), 0.17, m=fslab, sides=10, r2=0.13)
    for k in range(4): t = 0.15 + k * 0.22; p = V(0, 0.1, 1.0).lerp(V(0, -1.25, 2.25), t); cyl('band%d' % k, tuple(p - V(0, -0.04, 0.037)), tuple(p + V(0, -0.04, 0.037)), 0.2 - t * 0.05, m=fplate, sides=10)
    cyl('brake', (0, -1.18, 2.19), (0, -1.38, 2.37), 0.19, m=fslab_hi, sides=8); ball('bore', (0, -1.37, 2.36), fvent, 0.1)
    for s in (-1, 1): cyl('ram%d' % (s > 0), (s * 0.3, 0.32, 0.62), (s * 0.24, -0.3, 1.3), 0.06, m=fgird, sides=7)
    U.__exit__(None, None, None)
    box('hoist', (0.3, 0.3, 0.9), (0.56, 0.55, 0.75), m=fslab_hi, bevel=0.02); box('shell', (0.12, 0.12, 0.3), (0.56, 0.36, 0.5), m=brass)
    frame_box('hoistframe', (0.56, 0.55, 0.75), (0.34, 0.34, 0.9), t=0.02)
    with unit('stack'):     # (the old stack's place: the reactor's radiator bank)
        box('stack', (0.36, 0.38, 0.06), (-0.55, 0.55, 0.365), m=fgird)
        fins_at('stackfin', -0.55, 0.55, 0.39, 0.32, 0.9, n=3, gap=0.11)
        box('stacklamp', (0.05, 0.05, 0.05), (-0.55, 0.55, 1.33), m=famber)
    rubble(12, 1.1, [fslab, fslab_hi, fgird, fplate], seed=31)

@how(seed=37, stay=('hut', 'base', 'spool'))
def relay_bots():
    # the transmitter: a tapering girder pylon with crossbars, a dish on an arm near its top, amber lamps up it, a slab
    # generator hut at its foot shedding heat through radiator fins, cable spools
    start('poi_relay_bots')
    box('base', (0.7, 0.7, 0.16), (0, 0, 0.08), m=fslab, bevel=0.02)
    U = unit('tower'); U.__enter__()
    for i in range(4):
        sx, sy = (1 if i in (0, 1) else -1), (1 if i in (0, 3) else -1)
        cyl('leg%d' % i, (sx * 0.28, sy * 0.28, 0.14), (sx * 0.08, sy * 0.08, 2.05), 0.035, m=fgird, sides=4)
    for k, z in enumerate((0.55, 1.0, 1.45, 1.85)):
        w = 0.28 - (z - 0.14) / 1.91 * 0.2
        for j, (a, b) in enumerate([((-w, -w), (w, -w)), ((w, -w), (w, w)), ((w, w), (-w, w)), ((-w, w), (-w, -w))]):
            cyl('bar%d_%d' % (k, j), (a[0], a[1], z), (b[0], b[1], z), 0.018, m=fgird, sides=4)
        box('lamp%d' % k, (0.05, 0.05, 0.05), (w + 0.03, -w - 0.03, z), m=famber)
    disc('top', 0.12, 0.1, 2.02, fslab_hi, 8); box('beacon', (0.1, 0.1, 0.1), (0, 0, 2.17), m=famber)
    cyl('arm', (0, -0.1, 1.85), (0, -0.44, 1.85), 0.03, m=fgird, sides=4)
    o = blob('dish', r=0.34, scale=(1, 0.22, 1), sub=2, m=steel); o.location = (0, -0.5, 1.86); o.rotation_euler = (R(-20), 0, 0)
    cyl('feed', (0, -0.52, 1.86), (0, -0.78, 1.92), 0.015, m=fgird, sides=4); box('feedtip', (0.04, 0.04, 0.04), (0, -0.78, 1.92), m=famber)
    sensor('eye', (0.0, -0.13, 1.45), w=0.12)
    U.__exit__(None, None, None)
    box('hut', (0.5, 0.42, 0.38), (0.62, 0.5, 0.19), m=fslab, bevel=0.02); box('hutroof', (0.56, 0.48, 0.05), (0.62, 0.5, 0.4), m=fslab_hi)
    box('hutvent', (0.18, 0.02, 0.12), (0.62, 0.28, 0.24), m=fvent); box('hutplate', (0.24, 0.02, 0.14), (0.62, 0.71, 0.22), m=fplate)
    box('hutmark', (0.02, 0.1, 0.1), (0.36, 0.5, 0.24), m=accent)
    with unit('hutfin'): fins_at('hutfin', 0.75, 0.6, 0.42, 0.16, 0.22, n=2, gap=0.08)
    for i, (x, y) in enumerate([(-0.6, 0.45), (-0.62, -0.35)]):
        o = disc('spool%d' % i, 0.18, 0.12, 0, fslab_hi, 10); o.location = (x, y, 0.18); o.rotation_euler = (R(90), 0, R(30 * i))
    cyl('cable', (-0.5, 0.42, 0.04), (-0.2, 0.18, 0.04), 0.02, m=fseam, sides=4)
    rubble(10, 1.0, [fslab, fslab_hi, fgird], seed=37)

@how(seed=41, stay=('pad', 'crate', 'barrel'))
def cache_bots():
    # the stockpile: slab crates banded red stacked two high, fuel drums banded in hazard yellow, a slab lean-to on girder posts,
    # a jib crane with an amber lamp
    start('poi_cache_bots')
    box('pad', (1.8, 1.5, 0.06), (0, 0, 0.03), m=fslab_hi)
    for i, (x, y, z, s) in enumerate([(-0.45, 0.25, 0.06, 0.42), (0.02, 0.25, 0.06, 0.42), (-0.22, 0.25, 0.455, 0.4), (0.5, 0.3, 0.06, 0.36), (-0.5, -0.3, 0.06, 0.34)]):
        box('crate%d' % i, (s, s * 0.9, s * 0.95), (x, y, z + s * 0.475), m=fslab if i % 2 == 0 else fslab_hi, bevel=0.015)
        box('crateband%d' % i, (s * 1.02, s * 0.12, s * 0.97), (x, y, z + s * 0.475), m=fplate)
    box('cratemark', (0.1, 0.02, 0.1), (-0.5, -0.462, 0.28), m=accent)
    for i, (x, y) in enumerate([(0.15, -0.35), (0.38, -0.42), (0.27, -0.16), (0.62, -0.2)]):
        disc('barrel%d' % i, 0.11, 0.34, 0.06, fslab, 9, at=(x, y)); disc('barrelband%d' % i, 0.115, 0.05, 0.28, fhaz, 9, at=(x, y))
    for i, (x, y) in enumerate([(-0.8, 0.62), (0.8, 0.62), (-0.8, 0.0), (0.8, 0.0)]): cyl('post%d' % i, (x, y, 0.06), (x, y, 0.88 + (0.62 - y) * 0.25), 0.03, m=fgird, sides=4)
    box('lean', (1.72, 0.8, 0.04), (0, 0.31, 0.96), m=fslab_hi, rot=(R(-12), 0, 0))
    for k in range(6): box('rib%d' % k, (0.03, 0.82, 0.025), (-0.75 + k * 0.3, 0.31, 0.99), m=fgird, rot=(R(-12), 0, 0))
    cyl('jibpost', (0.75, -0.6, 0.06), (0.75, -0.6, 1.2), 0.04, m=fgird, sides=4); cyl('jib', (0.75, -0.6, 1.18), (0.15, -0.6, 1.22), 0.03, m=fgird, sides=4)
    cyl('jibline', (0.22, -0.6, 1.2), (0.22, -0.6, 0.8), 0.008, m=fseam, sides=3); box('jibload', (0.2, 0.2, 0.16), (0.22, -0.6, 0.72), m=fplate)
    box('jiblamp', (0.045, 0.045, 0.045), (0.75, -0.6, 1.22), m=famber)
    rubble(10, 1.0, [fslab, fslab_hi, fgird, fplate], seed=41)

@how(seed=43, stay=('plinth', 'xfmr'))
def battery_bots():
    # the capacitor bank: three tall slab cells wound with coils and glowing at their caps, on a slab plinth; insulator stacks,
    # a transformer shedding its heat through radiator fins, heavy cables to it
    start('poi_battery_bots')
    box('plinth', (1.5, 0.9, 0.2), (0, 0.1, 0.1), m=fslab, bevel=0.02)
    rivets('plinthrv', (-0.68, -0.354, 0.15), (0.68, -0.354, 0.15), 14, 0.012, friv)
    box('plinthmark', (0.12, 0.02, 0.1), (-0.6, -0.352, 0.08), m=accent)
    for i, x in enumerate((-0.48, 0.0, 0.48)):
        with unit('cell%d' % i):
            disc('cell%d' % i, 0.2, 1.3, 0.2, fslab_hi, 12, at=(x, 0.12))
            for k in range(4): disc('coil%d_%d' % (i, k), 0.225, 0.08, 0.42 + k * 0.24, brass, 12, at=(x, 0.12))
            disc('cap%d' % i, 0.23, 0.08, 1.5, fslab, 12, at=(x, 0.12)); disc('glow%d' % i, 0.15, 0.05, 1.58, fvent, 12, at=(x, 0.12))
            for k in range(3): disc('ins%d_%d' % (i, k), 0.06 - k * 0.008, 0.05, 1.63 + k * 0.05, fgird, 8, at=(x, 0.12))
    box('xfmr', (0.5, 0.4, 0.48), (0.45, -0.6, 0.24), m=fslab, bevel=0.02)
    for k in range(4): box('fin%d' % k, (0.04, 0.44, 0.4), (0.24 + k * 0.14, -0.6, 0.24), m=frad)
    box('warn', (0.2, 0.02, 0.12), (0.45, -0.81, 0.35), m=famber)
    for i, x in enumerate((-0.48, 0.0)):
        P = bez((x, -0.06, 0.24), (x * 0.5 + 0.1, -0.55, 0.0), (0.22, -0.6, 0.12), 6); loft('cable%d' % i, [(tuple(p), 0.03, 0.03) for p in P], sides=5, m=fseam)
    rubble(10, 1.0, [fslab, fgird, brass], seed=43)

@how(seed=47, stay=('foot',))
def broadcast_bots():
    # the jamming tower: a girder trestle, an emitter panel glowing behind its slats, three horns at the top facing out, a sensor
    # head and a beacon
    start('poi_broadcast_bots')
    for i, (x, y) in enumerate([(-0.5, -0.4), (0.5, -0.4), (-0.5, 0.4), (0.5, 0.4)]):
        box('foot%d' % i, (0.2, 0.2, 0.12), (x, y, 0.06), m=fslab)
    U = unit('tower'); U.__enter__()
    for i, (x, y) in enumerate([(-0.5, -0.4), (0.5, -0.4), (-0.5, 0.4), (0.5, 0.4)]): cyl('leg%d' % i, (x, y, 0.12), (x * 0.45, y * 0.45, 1.9), 0.04, m=fgird, sides=4)
    for k, z in enumerate((0.55, 1.05, 1.5)):
        f = 1 - (z - 0.12) / 1.78 * 0.55
        for j, (a, b) in enumerate([((-0.5, -0.4), (0.5, -0.4)), ((0.5, -0.4), (0.5, 0.4)), ((0.5, 0.4), (-0.5, 0.4)), ((-0.5, 0.4), (-0.5, -0.4))]):
            cyl('bar%d_%d' % (k, j), (a[0] * f, a[1] * f, z), (b[0] * f, b[1] * f, z), 0.02, m=fgird, sides=4)
    box('screenback', (0.92, 0.1, 0.62), (0, -0.33, 1.15), m=fslab, bevel=0.015)
    box('screen', (0.8, 0.02, 0.5), (0, -0.385, 1.15), m=fvent)
    for k in range(7): box('slat%d' % k, (0.84, 0.03, 0.03), (0, -0.4, 0.93 + k * 0.073), m=fgird)
    box('screenplate', (0.2, 0.02, 0.1), (0.32, -0.39, 1.5), m=fplate); box('screenmark', (0.08, 0.02, 0.08), (-0.36, -0.39, 1.5), m=accent)
    disc('deck', 0.36, 0.08, 1.9, fslab_hi, 8)
    for i, a in enumerate((R(-90), R(30), R(150))):
        c, s = math.cos(a), math.sin(a)
        loft('horn%d' % i, [((c * 0.1, s * 0.1, 2.08), 0.07, 0.07), ((c * 0.38, s * 0.38, 2.12), 0.1, 0.1), ((c * 0.62, s * 0.62, 2.18), 0.24, 0.2)], sides=8, m=fslab_hi, cap=False)
        cyl('hornback%d' % i, (c * 0.06, s * 0.06, 1.98), (c * 0.14, s * 0.14, 2.1), 0.09, m=fplate, sides=8)
    disc('mast', 0.04, 0.4, 1.98, fgird, 6); box('beacon', (0.09, 0.09, 0.09), (0, 0, 2.42), m=famber)
    box('eyepost', (0.03, 0.06, 0.12), (0.0, -0.06, 2.0), m=fgird); sensor('eye', (0.0, -0.1, 2.08), w=0.12)
    U.__exit__(None, None, None)
    rubble(10, 1.0, [fslab, fslab_hi, fgird], seed=47)

# ================================================================ THE TALON: the crescent
# (item 7 of the ground fight's guide; docs/ASSETS.md, "Each side's design language, everywhere": direction C, "the crescent", as
# its ships, its spire and its troops) Relic predators camped in what is left of an old empire: footings of worn stone, and on them
# old bronze gone green in its creases, patched with odd plate and riveted; old leather and red cloth. Their sign is the crescent,
# horns forward: round their towers, on their crowns, yokes and standards. Violet only where the relic tech still works (a
# shield's edge, a beam's point, a cell's core); dull red where it sheds its heat. Each wears one small crescent in the side's
# colour (`accent`, laid on by the game): it marks, never paints.
tbz = mat('e_t_bronze', '#7a5c36', rough=0.46, metal=0.35); tbz_hi = mat('e_t_bronze_hi', '#b38d55', rough=0.36, metal=0.4); tbz_d = mat('e_t_bronze_d', '#4d3923', rough=0.52, metal=0.35)
tverd = mat('e_t_verdigris', '#4b5f55', rough=0.88, metal=0.1); tpat = mat('e_t_patch', '#55504a', rough=0.6, metal=0.35); tpat_d = mat('e_t_patch_d', '#302c28', rough=0.65, metal=0.3)
tseam = mat('e_t_seam', '#15110d', rough=0.85, metal=0.2); triv = mat('e_t_rivet', '#a48c64', rough=0.5, metal=0.4)
tst = mat('e_t_stone', '#6f675c', rough=0.92); tst_d = mat('e_t_stone_d', '#4a443c', rough=0.95)
tlea = mat('e_t_leather', '#4a3424', rough=0.8); tlea_d = mat('e_t_leather_d', '#2c1f16', rough=0.85); tred = mat('e_t_cloth_red', '#5a2a1f', rough=0.95)
tshd = mat('e_t_shield_glow', '#9a62ff', emit=1.7); tbeam = mat('e_t_beam_glow', '#dcc8ff', emit=5.0); tvane = mat('e_t_vane_glow', '#7d4fd8', emit=1.1)
trad = mat('e_t_radiator_glow', '#5a2010', emit=1.0)
def orient(loc, fwd=(0, -1, 0), up=(0, 0, 1)):
    """A matrix that sets a part built facing -Y (its Z up) at loc, facing fwd, its up toward up."""
    f = V(*fwd).normalized(); x = V(*up).cross(f)
    if x.length < 1e-6: x = V(1, 0, 0)
    x.normalize(); y = -f; z = x.cross(y)
    m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = V(*loc); return m
def upright(loc, out):
    """For a crescent standing up, horns to the sky, its face turned toward out."""
    return orient(loc, (0, 0, 1), out)
CRES = [(-0.5, 0.0), (-0.2, 0.5), (0.26, 0.42), (0.5, 0.16), (0.5, -0.16), (0.26, -0.42), (-0.2, -0.5)]
def crescent(name, M, rr, wr, hz, gap=0.8, n=16, rx=None, lift=0.0, seed=0, edge=True, rads=True, horns=False):
    """The Talon's sign, as on their ships and troops (tools/blender/talon.py): a blade bent round into a crescent, horns forward,
    built in its own plane (local XY, -Y forward) and set by M (orient). Bronze in panels, old patches and verdigris among them;
    dull-red radiator panels round its outer edge (rads); the shield lit violet down its inner edge (edge); a beam's glint at each
    horn (horns). rr: the blade's middle from the centre (rx across, if not round); wr: its width; hz: its thickness; gap: how
    far each horn stands from straight ahead (radians); lift: the horns rise by it."""
    rx = rx or rr; a0, a1 = -math.pi / 2 + gap, 3 * math.pi / 2 - gap
    bm = bmesh.new(); rings = []; inner = []; tips = []; Z = V(0, 0, 1)
    for i in range(n + 1):
        t = i / n; a = a0 + (a1 - a0) * t; s = max(0.02, math.sin(math.pi * t)) ** 0.7
        w = wr * s; h = hz * max(0.25, s)
        c = V(rx * math.cos(a), rr * math.sin(a), lift * (1 - math.sin(math.pi * t)) ** 2)
        u = V(math.cos(a) / rx, math.sin(a) / rr, 0).normalized()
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
    o = _obj(name, bm, [tbz, tbz_hi, tbz_d, tpat, tverd, trad, tpat_d], None)
    if edge and len(inner) > 1: loft(name + 'edge', [(tuple(p), hz * 0.2, hz * 0.2) for p in inner], sides=4, m=tshd)
    if horns:
        for k, p in enumerate(tips): blob(name + 'beam%d' % k, max(0.006, hz * 0.45), (1, 1, 1), tuple(p), sub=1, m=tbeam)
    return o
def tmark(name, M, r=0.08):
    """The side's mark: a small crescent raised on a face (M: orient, its Z out of the face), in its colour (`accent`)."""
    secs = []
    for k in range(11):
        t = k / 10; a = -math.pi / 2 + 0.95 + t * (TAU - 1.9); s = max(0.18, math.sin(math.pi * t)) ** 0.8
        secs.append((tuple(M @ V(r * math.cos(a), r * math.sin(a) + r * 0.2, 0)), r * 0.2 * s, r * 0.2 * s))
    return loft(name, secs, sides=4, m=accent)
def tier(name, z0, z1, r0, r1, m, S=8, at=(0, 0)):
    """A course of a tower: S faces, one of them to the front (face k looks along k * TAU / S)."""
    return loft(name, [((at[0], at[1], z0), r0, r0, math.pi / S), ((at[0], at[1], z1), r1, r1, math.pi / S)], sides=S, m=m)
def facet(name, k, z0, z1, r0, r1, zz, h, w, m, S=8, t=0.022, at=(0, 0)):
    """A plate on face k of a tier (z0..z1, r0..r1): from zz up h, w across. Old patch, new bronze, or gone green."""
    a = k * TAU / S; ap = math.cos(math.pi / S); zc = zz + h / 2; rz = r0 + (r1 - r0) * (zc - z0) / (z1 - z0)
    lean = math.atan2((r0 - r1) * ap, z1 - z0); d = rz * ap + t * 0.3
    return box(name, (w, t, h), (at[0] + math.cos(a) * d, at[1] + math.sin(a) * d, zc), m=m, rot=(lean, 0, a - math.pi / 2), bevel=0.004)
def faceat(k, z, z0, z1, r0, r1, S=8, out=0.0, at=(0, 0)):
    """The point on face k of a tier at height z (out: off its face), and the way the face looks."""
    a = k * TAU / S; rz = (r0 + (r1 - r0) * (z - z0) / (z1 - z0)) * math.cos(math.pi / S) + out
    return (at[0] + math.cos(a) * rz, at[1] + math.sin(a) * rz, z), (math.cos(a), math.sin(a), 0)
def studs(name, a, b, n, r=0.018, m=None):
    """A row of rivet heads from a to b."""
    a, b = V(*a), V(*b)
    for i in range(n): box('%s%d' % (name, i), (r, r, r), tuple(a.lerp(b, (i + 0.5) / n)), m=m or triv, bevel=r * 0.25)
def standard(name, x, y, z0, h, face):
    """A standard: a bronze pole, a little crescent at its head (horns up), a red banner on a crossbar with the mark on it."""
    cyl(name, (x, y, z0), (x, y, z0 + h), 0.022, m=tbz_d, sides=6)
    crescent(name + 'cres', upright((x, y, z0 + h + 0.07), face), 0.08, 0.034, 0.016, gap=0.95, n=10, rads=False, edge=False, seed=int(x * 10) + 3)
    c, s = face[0], face[1]; tx, ty = -s, c
    box(name + 'bar', (0.32, 0.03, 0.03), (x + c * 0.03, y + s * 0.03, z0 + h - 0.12), m=tbz_d, rot=(0, 0, math.atan2(ty, tx)))
    box(name + 'flag', (0.24, 0.016, 0.46), (x + c * 0.045, y + s * 0.045, z0 + h - 0.36), m=tred, rot=(0, 0, math.atan2(ty, tx)), taper=0.85)
    tmark(name + 'mark', upright((x + c * 0.055, y + s * 0.055, z0 + h - 0.36), face), 0.06)

@how(seed=53, slump=('keep',), stay=('plinth', 'step'), flat=('cres', 'pole', 'awn'))
def camp():
    # the keep, as their spire in orbit: an old stepped tower of the empire on a stone footing; a great crescent on struts round it,
    # horns forward, the shield violet down its inner edge and its outer edge shedding heat dull red; the beam spire at its top that
    # calls the warp barges down; a leather awning over its door; standards with red banners by the horns
    start('prop_camp')
    disc('plinth', 0.98, 0.12, 0, tst_d, 9); tier('step', 0.12, 0.22, 0.8, 0.76, tst, S=9)
    box('stepfront', (0.44, 0.3, 0.12), (0, -0.84, 0.1), m=tst, bevel=0.01)
    K0 = (0.22, 0.86, 0.5, 0.44); K1 = (0.86, 1.38, 0.36, 0.3); K2 = (1.38, 1.68, 0.23, 0.19)
    with unit('keep'):
        tier('keep', *K0, tbz); tier('keepband0', 0.22, 0.3, 0.53, 0.52, tbz_d); tier('keepband1', 0.78, 0.88, 0.47, 0.46, tbz_d)
        PL = {0: (0.34, 0.3, tpat), 1: (0.4, 0.34, tverd), 2: (0.32, 0.24, tbz_hi), 3: (0.46, 0.26, tpat_d), 4: (0.36, 0.36, tverd), 5: (0.38, 0.28, tpat), 7: (0.34, 0.3, tbz_hi)}
        for k, (zz, h, m_) in PL.items():
            facet('keepplate%d' % k, k, *K0, zz, h, 0.26 if k % 2 else 0.2, m_)
            if k in (1, 4): p, n = faceat(k, zz + h - 0.03, *K0, out=0.02); studs('keepstud%d' % k, (p[0] - n[1] * 0.09, p[1] + n[0] * 0.09, p[2]), (p[0] + n[1] * 0.09, p[1] - n[0] * 0.09, p[2]), 4)
        p, n = faceat(6, 0.5, *K0, out=0.0)
        box('keepdoor', (0.24, 0.06, 0.42), (p[0], p[1], 0.52), m=tseam); box('keeplintel', (0.34, 0.07, 0.07), (p[0], p[1] - 0.01, 0.76), m=tbz_hi, bevel=0.01)
    with unit('top'):
        tier('keep1', *K1, tbz); tier('keep1band', 1.32, 1.4, 0.33, 0.32, tbz_d)
        for k, m_ in ((1, tverd), (3, tpat), (5, tverd), (7, tpat_d)): facet('keep1plate%d' % k, k, *K1, 0.96 + 0.04 * (k % 3), 0.24, 0.16, m_)
        tmark('keepmark', upright(faceat(6, 1.12, *K1, out=0.003)[0], (0, -1, 0)), 0.05)
        tier('keep2', *K2, tbz_hi); tier('spire', 1.68, 2.04, 0.17, 0.012, tbz)
        for k in (2, 6):     # the beam up the spire, as on their spire in orbit
            a, b = faceat(k, 1.7, 1.68, 2.04, 0.17, 0.012, out=0.004)[0], faceat(k, 2.0, 1.68, 2.04, 0.17, 0.012, out=0.002)[0]
            loft('spirebeam%d' % k, [(a, 0.008, 0.008), (b, 0.004, 0.004)], sides=4, m=tshd)
        blob('spiretip', 0.03, (1, 1, 1.3), (0, 0, 2.04), sub=1, m=tbeam)
    with unit('cres'):
        crescent('cres', orient((0, 0.04, 0.98)), 0.72, 0.26, 0.07, gap=0.72, lift=0.12, horns=True, seed=3)
        for i, a in enumerate((R(-20), R(30), R(90), R(150), R(200))):     # (each meets the blade where its horns have lifted it)
            t = (a - (-math.pi / 2 + 0.72)) / (2 * math.pi - 1.44); zb = 0.98 + 0.12 * (1 - math.sin(math.pi * t)) ** 2
            cyl('cresstrut%d' % i, (math.cos(a) * 0.28, 0.04 + math.sin(a) * 0.28, 1.06), (math.cos(a) * 0.7, 0.04 + math.sin(a) * 0.7, zb), 0.028, m=tbz_d, sides=6)
    with unit('awn'):
        for s in (-1, 1): cyl('awnpole%d' % (s > 0), (s * 0.2, -0.7, 0.22), (s * 0.2, -0.7, 0.66), 0.018, m=tbz_d, sides=5)
        box('awning', (0.52, 0.36, 0.025), (0, -0.56, 0.7), m=tlea, rot=(R(12), 0, 0))
    for i, s in enumerate((-1, 1)):
        with unit('pole%d' % i): standard('pole%d' % i, s * 0.62, -0.66, 0.12, 1.36, (0, -1, 0))
    rubble(14, 1.1, [tst, tbz, tlea, tst_d], seed=53)

@how(seed=59, stay=('drum', 'lip', 'foot'))
def turret_lizards():
    # the beam lance, as their ships' beam turrets: a worn stone drum, a domed bronze mantlet on a turning ring, and the lance a
    # crescent drawn out long, its two horns the prongs reaching forward, the beam lit violet down between them, a glint at the points
    start('prop_turret_lizards')
    tier('drum', 0, 0.26, 0.62, 0.56, tst, S=9); tier('lip', 0.26, 0.32, 0.5, 0.48, tst_d, S=9)
    for i in range(3): a = R(30) + i * R(120); box('foot%d' % i, (0.16, 0.24, 0.3), (math.cos(a) * 0.6, math.sin(a) * 0.6, 0.12), m=tbz_d, rot=(0, 0, a - math.pi / 2), bevel=0.02, taper=0.7)
    with unit('lance'):
        tier('ring', 0.32, 0.4, 0.46, 0.46, tbz_d, S=12); tier('skirt', 0.32, 0.44, 0.44, 0.4, tlea_d, S=10)
        MC, MR = V(0, 0.05, 0.38), (0.38, 0.42, 0.26)
        blob('mantle', 1.0, MR, tuple(MC), sub=2, m=tbz)
        for i, (d, m_, sz) in enumerate([((0.6, 0.2, 0.75), tpat, (0.18, 0.14)), ((-0.5, 0.45, 0.7), tverd, (0.2, 0.16)), ((-0.2, -0.5, 0.8), tbz_hi, (0.14, 0.12)), ((0.3, 0.7, 0.6), tpat_d, (0.16, 0.12))]):
            d = V(*d).normalized(); k = 1.0 / math.sqrt((d.x / MR[0]) ** 2 + (d.y / MR[1]) ** 2 + (d.z / MR[2]) ** 2); p = MC + d * k
            nrm = V(p.x - MC.x, (p.y - MC.y) * (MR[0] / MR[1]) ** 2, (p.z - MC.z) * (MR[0] / MR[2]) ** 2).normalized()
            o = box('mantleplate%d' % i, (sz[0], sz[1], 0.02), (0, 0, 0), m=m_, bevel=0.004); o.rotation_euler = nrm.to_track_quat('Z', 'Y').to_euler(); o.location = tuple(p - nrm * 0.004)
        crescent('yoke', orient((0, -0.42, 0.56), (0, -1, 0.1)), 0.86, 0.13, 0.08, gap=0.2, rx=0.2, horns=True, seed=5)
        d = V(0.8, -0.1, 0.6).normalized(); k = 1.0 / math.sqrt((d.x / MR[0]) ** 2 + (d.y / MR[1]) ** 2 + (d.z / MR[2]) ** 2); p = MC + d * k
        tmark('lancemark', upright(tuple(p), (d.x, d.y, 0)), 0.05)
        box('sight', (0.08, 0.16, 0.08), (-0.2, -0.12, 0.58), m=tbz_d, bevel=0.01)
    rubble(8, 0.8, [tst, tbz, tlea_d], seed=59, size=(0.06, 0.15))

@how(seed=61, stay=('plinth', 'drum'))
def node():
    # the shield node, as the shield crowns of their spire: a stone plinth, a bronze drum, a crescent collar about its top, horns
    # forward, and three bronze tines curving in to hold a shard of the old relic tech, lit violet with the shield it feeds
    start('prop_node')
    tier('plinth', 0, 0.26, 0.6, 0.54, tst, S=6); tier('plinth2', 0.26, 0.38, 0.46, 0.42, tst_d, S=6)
    D = (0.38, 0.72, 0.34, 0.3)
    tier('drum', *D, tbz); tier('drumband0', 0.38, 0.44, 0.36, 0.355, tbz_d); tier('drumband1', 0.66, 0.72, 0.33, 0.32, tbz_d)
    for k, m_ in ((0, tpat), (2, tverd), (4, tpat_d), (7, tverd)): facet('drumplate%d' % k, k, *D, 0.46, 0.18, 0.14, m_)
    tmark('drummark', upright(faceat(6, 0.56, *D, out=0.003)[0], (0, -1, 0)), 0.05)
    with unit('crown'):
        tier('seat', 0.72, 0.8, 0.36, 0.34, tbz_d, S=10)
        crescent('collar', orient((0, 0.02, 0.76)), 0.42, 0.2, 0.06, gap=0.75, horns=True, seed=5)
        for i in range(3):
            a = i / 3 * TAU + R(90); c, s = math.cos(a), math.sin(a)
            bone('tine%d' % i, (c * 0.24, s * 0.24, 0.8), (c * 0.52, s * 0.52, 1.3), (c * 0.13, s * 0.13, 2.0), 0.045, tbz, n=8, r_end=0.018)
            loft('tinewrap%d' % i, [((c * 0.33, s * 0.33, 0.95), 0.06, 0.06), ((c * 0.4, s * 0.4, 1.12), 0.058, 0.058)], sides=6, m=tverd if i else tlea)
        box('crystal', (0.28, 0.28, 0.86), (0, 0, 1.42), m=tshd, taper=0.3, rot=(0, 0, R(15)))
        box('crystalb', (0.14, 0.14, 0.34), (0, 0, 0.87), m=tshd, taper=0.28 / 0.14, rot=(0, 0, R(15)))
        disc('crystalseat', 0.13, 0.1, 0.78, tbz_hi, 8)
    rubble(8, 0.85, [tst, tbz], seed=61)

@how(seed=67, stay=('stone',))
def relay_lizards():
    # the signal mast: a bronze mast on a stone footing, held up by three raking legs; at its head a crescent standing up, horns to
    # the sky, the relic signal glinting at its points; leather wound round its foot, red banners on a crossbar
    start('poi_relay_lizards')
    tier('stone', 0, 0.12, 0.5, 0.46, tst_d, S=7)
    for i in range(3): a = i / 3 * TAU + R(30); box('stonefoot%d' % i, (0.2, 0.2, 0.08), (math.cos(a) * 0.86, math.sin(a) * 0.86, 0.04), m=tst, bevel=0.015, rot=(0, 0, a))
    with unit('mast'):
        for i in range(3):
            a = i / 3 * TAU + R(30); c, s = math.cos(a), math.sin(a)
            cyl('leg%d' % i, (c * 0.86, s * 0.86, 0.06), (c * 0.08, s * 0.08, 1.92), 0.036, m=tbz_d, sides=6)
            loft('legband%d' % i, [((c * 0.62, s * 0.62, 0.62), 0.05, 0.05), ((c * 0.58, s * 0.58, 0.72), 0.05, 0.05)], sides=6, m=tverd)
        tier('mast', 0.12, 2.12, 0.07, 0.045, tbz, S=6)
        for k, z in enumerate((0.5, 1.0, 1.5)): tier('mastband%d' % k, z, z + 0.06, 0.08 - z * 0.012, 0.078 - z * 0.012, tbz_d, S=6)
        tier('mastwrap', 0.3, 0.9, 0.1, 0.085, tlea, S=7)
        crescent('mastcres', upright((0, 0, 2.2), (0, -1, 0)), 0.3, 0.12, 0.05, gap=0.75, horns=True, seed=7)
        blob('mastcore', 0.05, (1, 1, 1), (0, 0, 2.15), sub=1, m=tvane)
        box('mastbar', (0.62, 0.04, 0.04), (0, -0.05, 1.76), m=tbz_d, bevel=0.006)
        for s in (-1, 1):
            box('mastflag%d' % (s > 0), (0.16, 0.014, 0.44), (s * 0.22, -0.075, 1.535), m=tred, taper=0.8)
        tmark('mastmark', upright((0.22, -0.084, 1.54), (0, -1, 0)), 0.045)
    rubble(10, 1.0, [tbz, tlea, tst], seed=67)

@how(seed=71, stay=('ground', 'wall', 'chest', 'shell', 'rack'), flat=('awn', 'shield'))
def cache_lizards():
    # the hoard, behind a low crescent of worn stone, horns forward: bronze-bound chests, a rack of shells for the mortars with their
    # violet charges, crescent shields leant on the wall, a leather awning on two poles
    start('poi_cache_lizards')
    tier('ground', 0, 0.06, 0.95, 0.93, tst_d, S=9)
    for i in range(9):
        a = R(-30) + i * R(30); c, s = math.cos(a), math.sin(a); h = 0.3 - 0.05 * (i % 3)
        box('wall%d' % i, (0.26, 0.18, h), (c * 0.8, s * 0.8, 0.06 + h / 2), m=tst if i % 2 else tst_d, rot=(0, 0, a + math.pi / 2), bevel=0.015)
    for i, (x, y, z, w, d, h, rz) in enumerate([(-0.42, 0.22, 0.06, 0.4, 0.28, 0.24, 8), (-0.4, 0.24, 0.3, 0.3, 0.22, 0.18, 2), (-0.02, 0.4, 0.06, 0.34, 0.24, 0.22, -6)]):
        with unit('chest%d' % i):
            box('chest%d' % i, (w, d, h), (x, y, z + h / 2), m=tlea_d if i != 1 else tbz_d, rot=(0, 0, R(rz)), bevel=0.012)
            for j, f in enumerate((-0.32, 0.32)):
                box('chestband%d_%d' % (i, j), (w * 0.12, d * 1.04, h * 1.03), (x + math.cos(R(rz)) * w * f, y + math.sin(R(rz)) * w * f, z + h / 2), m=tbz_hi if i != 1 else tverd, rot=(0, 0, R(rz)))
            if i == 0: tmark('chestmark', upright((x - math.sin(R(rz)) * 0.0 + math.sin(R(rz)) * d * 0.52, y - math.cos(R(rz)) * d * 0.52, z + h * 0.55), (math.sin(R(rz)), -math.cos(R(rz)), 0)), 0.05)
    with unit('rack'):
        for j, y in enumerate((-0.42, -0.06)): box('rack%d' % j, (0.4, 0.05, 0.14), (0.34, y, 0.13), m=tbz_d, bevel=0.008)
    for i in range(3):
        x = 0.22 + i * 0.12; z = 0.245
        with unit('shell%d' % i):
            cyl('shell%d' % i, (x, 0.0, z), (x, -0.4, z), 0.05, m=tbz if i % 2 else tbz_hi, sides=8)
            spike('shellnose%d' % i, (x, -0.4, z), (x, -0.52, z), 0.05, m=tbz_hi, sides=8)
            loft('shellcharge%d' % i, [((x, -0.08, z), 0.053, 0.053), ((x, -0.12, z), 0.053, 0.053)], sides=8, m=tvane)
    for i, x in enumerate((-0.3, 0.2)):
        with unit('shield%d' % i): crescent('shield%d' % i, orient((x, 0.66, 0.22), (0, 0.3, 1), (0, -1, 0.3)), 0.19, 0.08, 0.03, gap=0.8, n=12, rads=False, seed=11 + i)
    with unit('awn'):
        for j, (x, y) in enumerate(((0.68, -0.52), (0.68, 0.06))): cyl('awnpole%d' % j, (x, y, 0.06), (x, y, 0.74), 0.018, m=tbz_d, sides=5)
        box('awning', (0.42, 0.7, 0.022), (0.5, -0.23, 0.74), m=tlea, rot=(0, R(14), 0))
    rubble(10, 1.0, [tbz, tlea, tst], seed=71)

@how(seed=73, stay=('base', 'menhir'))
def battery_lizards():
    # the relic cell: a ring of worn standing stones round an old bronze cell of the empire, its core showing violet through its
    # slots, dull-red radiator fins shedding its heat, a crescent clasped about its shoulders, cables run out to the stones
    start('poi_battery_lizards')
    tier('base', 0, 0.08, 0.98, 0.96, tst_d, S=10)
    for i in range(6):
        a = i / 6 * TAU + 0.3; c, s = math.cos(a), math.sin(a); h = 0.62 + 0.22 * ((i * 7) % 3) / 2
        box('menhir%d' % i, (0.2, 0.15, h), (c * 0.8, s * 0.8, 0.08 + h / 2), m=tst, taper=0.72, rot=(0, R(-5), a))
        box('menhirband%d' % i, (0.205, 0.155, 0.06), (c * 0.8, s * 0.8, 0.08 + h * 0.62), m=tbz_d, rot=(0, R(-5), a))
    C = [((0, 0, 0.28), 0.3, 0.3, math.pi / 8), ((0, 0, 0.5), 0.36, 0.36, math.pi / 8), ((0, 0, 1.08), 0.34, 0.34, math.pi / 8), ((0, 0, 1.4), 0.2, 0.2, math.pi / 8), ((0, 0, 1.56), 0.05, 0.05, math.pi / 8)]
    with unit('cell'):
        tier('cradle', 0.08, 0.3, 0.42, 0.38, tbz_d)
        loft('cell', C, sides=8, m=tbz)
        tier('cellheat', 0.36, 0.64, 0.33, 0.33, trad)     # its heat, dull red between the radiator rings
        for k in range(5): z = 0.38 + k * 0.06; tier('cellfin%d' % k, z, z + 0.022, 0.46, 0.46, tbz_d)
        for k in (0, 2, 4):
            p, n = faceat(k, 0.86, 0.5, 1.08, 0.36, 0.34, out=-0.006)
            box('cellslot%d' % k, (0.07, 0.03, 0.3), p, m=tvane, rot=(R(2), 0, k * TAU / 8 - math.pi / 2))
        for k, m_ in ((1, tpat), (3, tverd), (5, tpat_d), (7, tverd)): facet('cellplate%d' % k, k, 0.5, 1.08, 0.36, 0.34, 0.7 + 0.04 * (k % 3), 0.26, 0.16, m_)
        tier('cellband', 1.08, 1.18, 0.36, 0.34, tbz_hi)
        crescent('cellcres', orient((0, 0.02, 1.12)), 0.4, 0.18, 0.06, gap=0.72, horns=True, seed=9)
        blob('celltip', 0.035, (1, 1, 1.2), (0, 0, 1.58), sub=1, m=tbeam)
        tmark('cellmark', upright(faceat(6, 0.84, 0.5, 1.08, 0.36, 0.34, out=0.003)[0], (0, -1, 0)), 0.05)
    for i in range(3):
        a = i / 3 * TAU + 0.3; c, s = math.cos(a), math.sin(a)     # out to every other stone
        with unit('cable%d' % i): cyl('cable%d' % i, (c * 0.28, s * 0.28, 0.2), (c * 0.73, s * 0.73, 0.32), 0.025, m=tseam, sides=5)
    rubble(10, 1.05, [tst, tst_d, tbz], seed=73)

@how(seed=79, stay=('base', 'plinth'))
def broadcast_lizards():
    # the war-horn tower: a squat tower of worn stone banded in bronze, three great bronze horns curling out from its top to sound
    # their cries over the field, a crescent crown at its peak with the relic signal at its points, red banners down its sides
    start('poi_broadcast_lizards')
    tier('base', 0, 0.12, 0.8, 0.78, tst_d, S=8)
    tier('plinth', 0.12, 0.32, 0.5, 0.46, tst_d, S=8)
    with unit('tower'):
        tier('tower', 0.32, 1.42, 0.42, 0.32, tst, S=8)
        for k in range(3): z = 0.5 + k * 0.32; f = (z - 0.32) / 1.1; r = 0.42 - 0.1 * f + 0.02; tier('band%d' % k, z, z + 0.06, r, r - 0.006, tbz_d if k % 2 else tbz)
        tier('top', 1.42, 1.52, 0.4, 0.4, tbz, S=8)
        for i, a in enumerate((R(-90), R(30), R(150))):
            c, s = math.cos(a), math.sin(a); n = V(-s, c, 0)
            P = [V(c * 0.15, s * 0.15, 1.5) + V(c, s, 0) * (0.62 * t) + V(0, 0, 0.42 * math.sin(t * 2.6)) + n * (0.12 * math.sin(t * 3.4)) for t in (k / 7 for k in range(8))]
            loft('horn%d' % i, [(tuple(p), 0.06 + 0.15 * (k / 7) ** 1.6, 0.06 + 0.15 * (k / 7) ** 1.6) for k, p in enumerate(P)], sides=8, m=tbz if i != 1 else tbz_d, cap=False)
            loft('hornband%d' % i, [(tuple(P[2] + (P[3] - P[2]) * 0.1), 0.085, 0.085), (tuple(P[2] + (P[3] - P[2]) * 0.4), 0.085, 0.085)], sides=8, m=tbz_hi)
            disc('bell%d' % i, 0.2, 0.02, 0, tseam, 8).matrix_world = Matrix.Translation(P[-1] + (P[-1] - P[-2]).normalized() * -0.02) @ (P[-1] - P[-2]).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        cyl('mast', (0, 0, 1.52), (0, 0, 1.96), 0.03, m=tbz_d, sides=6)
        crescent('crown', upright((0, 0, 2.12), (0, -1, 0)), 0.2, 0.08, 0.04, gap=0.8, n=12, horns=True, seed=13)
        for i, k in enumerate((7, 2, 5)):     # (on the faces between the horns)
            facet('banner%d' % i, k, 0.32, 1.42, 0.42, 0.32, 0.66, 0.6, 0.24, tred, t=0.02)
            if i == 0: tmark('bmark', upright(*faceat(7, 1.02, 0.32, 1.42, 0.42, 0.32, out=0.02)), 0.055)
    rubble(10, 1.0, [tst, tbz, tlea_d], seed=79)

# ---------------------------------------------------------------- make them, and a picture of each standing and fallen
ALL = (hive, turret_bugs, relay_bugs, cache_bugs, battery_bugs, broadcast_bugs,
       fab, turret_bots, cannon, relay_bots, cache_bots, battery_bots, broadcast_bots,
       camp, turret_lizards, node, relay_lizards, cache_lizards, battery_lizards, broadcast_lizards)
try: ONLY
except NameError: ONLY = None
OUT = {}
for fn in ALL:
    if ONLY and fn.__name__ not in ONLY: continue
    OUT[fn.__name__] = ship(fn)

# the picture: every one made, standing in the front row and fallen behind it (after the export, which wants each at the origin)
def lineup(names, pic, cols=7):
    for i, name in enumerate(names):
        objs = [o for o in bpy.data.collections[name].objects]
        for o in objs: o.location = Vector(o.location) + Vector(((i % cols) * 3.0, -(i // cols) * 3.2, 0))
    return shot(pic, dist=24, target=((min(len(names), cols) - 1) * 1.5, -(len(names) - 1) // cols * 1.6, 0.6), res=(1800, 900), az=20, el=32)

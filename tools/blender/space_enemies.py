# THE TALON AND THE MOLT IN SPACE (GC 0.99.7). Ramzies' picks from the design boards, 30 November 2026: the Talon's crescent
# (direction C) and the Molt's thorn (direction E). Exec'd by space.py after the Foundry's station: it uses that kit (MB, Ship,
# mat, decal, octa, nozzle, ocyl, band, disc, rivets, frame_of ...) and adds what swept and grown shapes need: a sweep (rings
# along a path, sharing their vertices so grown shapes shade smooth), panel seams cut by insetting, edge lines, noise.
# Each ship is built where it is easiest, then moved so the middle of its hull's box is at the origin (config.js's frame); its
# parts go where the model has them, and the build writes their f r u (and L W H) to renders/space/_cfg_enemies.json for
# config.js (tools/blender/enemy_cfg.py puts them in).
# The realism checklist where it applies (docs/ASSETS.md):
#   THE TALON  a real drive astern (a bronze bell, white-hot, verniers round it); the blade's outer edge a radiator, its inner
#              edge the shield (no wings: nothing on it is an aero surface); beam turrets and point-defence nodes all round, the
#              shield generator a violet crystal crown on the hull (a part to aim at); bronze, verdigris and old patched plate.
#   THE MOLT   grown, no armour, no shields; it moves by jet, a siphon astern pushing out spore-laden gas (the smoke in the game
#              is its exhaust); its guns grow from the hull (spine launchers in pits ringed with spines, clusters of spines for
#              point defence); boarders from brood sacs; wet chitin, bone, lit grooves down spiral ridges, raked thorns.
# No windows on either. The mottling of the bronze and the hide is the pictures' (the export keeps one colour a material).

import random
from mathutils import noise
# ================================================================ THE SWEEP KIT (from the design boards)
def wet(m, coat=0.6, cr=0.12):
    b = m.node_tree.nodes.get('Principled BSDF')
    for nm, v in (('Coat Weight', coat), ('Coat Roughness', cr)):
        try: b.inputs[nm].default_value = v
        except Exception: pass
    return m
def _lin(hexc):
    h = hexc.lstrip('#'); rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return [((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92 for c in rgb] + [1.0]
def emit_col(m, hexc, strength):
    """A glow of its own colour over a darker base (a dull radiator, a lit seam)."""
    b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Emission Color'].default_value = _lin(hexc); b.inputs['Emission Strength'].default_value = strength
    m['emit'] = strength; m['emit_hex'] = hexc; return m
def mottled(m, cols, scale=0.05, bump=0.25, bscale=0.4, detail=4.0):
    """For the pictures: the material's colour mottled in patches by noise, and a little bump (the export keeps its one colour)."""
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF'); tc = nt.nodes.new('ShaderNodeTexCoord')
    nzn = nt.nodes.new('ShaderNodeTexNoise'); nzn.inputs['Scale'].default_value = scale; nzn.inputs['Detail'].default_value = detail
    try: nzn.inputs['Distortion'].default_value = 0.6
    except Exception: pass
    ramp = nt.nodes.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
    while len(el) > 1: el.remove(el[-1])
    el[0].position = cols[0][0]; el[0].color = _lin(cols[0][1])
    for pos, hc in cols[1:]:
        e = el.new(pos); e.color = _lin(hc)
    nt.links.new(tc.outputs['Object'], nzn.inputs['Vector']); nt.links.new(nzn.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    if bump:
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = bscale; n2.inputs['Detail'].default_value = 6
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
        nt.links.new(tc.outputs['Object'], n2.inputs['Vector']); nt.links.new(n2.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
def frames(pts, up=V(0, 0, 1)):
    n = len(pts); T = []
    for i in range(n):
        a = pts[max(0, i - 1)]; b = pts[min(n - 1, i + 1)]; d = b - a
        T.append(d.normalized() if d.length > 1e-9 else (T[-1] if T else V(0, 1, 0)))
    u0 = Vector(up) - T[0] * Vector(up).dot(T[0])
    if u0.length < 1e-4: u0 = V(1, 0, 0) - T[0] * T[0].x
    U = [u0.normalized()]
    for i in range(1, n):
        q = T[i - 1].rotation_difference(T[i]); u = q @ U[-1]; u = u - T[i] * u.dot(T[i])
        U.append(u.normalized() if u.length > 1e-6 else U[-1])
    return T, U
class Sweep:
    """Rings of points along a path, faces between them sharing their vertices. sec(i, t) -> [(x, z)] in the ring's frame
    (S = U x T across, U up); matf(i, j, t) -> the face's material; disp(p, off, i, j, t) -> the point moved. A ring of radius ~0
    closes to a point. Kept: .rings, .faces, .centres, .T, .U, .ts."""
    def __init__(self, mb, pts, sec, matf, caps=(True, True), up=V(0, 0, 1), disp=None, cap_m=None, ts=None):
        self.mb = mb; pts = [Vector(p) for p in pts]; n = len(pts); T, U = frames(pts, up)
        self.ts = ts = ts or [i / (n - 1) for i in range(n)]; self.T, self.U, self.centres = T, U, pts; self.rings = []; vr = []
        for i in range(n):
            t = ts[i]; S = U[i].cross(T[i]); ring = []
            for j, (x, z) in enumerate(sec(i, t)):
                off = S * x + U[i] * z; p = pts[i] + off
                if disp: p = disp(p, off, i, j, t)
                ring.append(p)
            self.rings.append(ring)
            vr.append([mb.vert(pts[i])] if max((p - pts[i]).length for p in ring) < 1e-3 else [mb.vert(p) for p in ring])
        self.faces = []
        for i in range(n - 1):
            c = (pts[i] + pts[i + 1]) / 2; A, B = vr[i], vr[i + 1]; row = []; m = max(len(A), len(B))
            for j in range(m):
                k = (j + 1) % m; mt = matf(i, j, ts[i])
                q = [A[0], B[k], B[j]] if len(A) == 1 else [A[j], A[k], B[0]] if len(B) == 1 else [A[j], A[k], B[k], B[j]]
                row.append(mb.face(q, mt, inside=c))
            self.faces.append(row)
        self.caps = []
        for e, (cp, vv, tt) in enumerate(((caps[0], vr[0], -T[0]), (caps[-1], vr[-1], T[-1]))):
            if cp and len(vv) > 2: self.caps.append(mb.face(vv, cap_m or matf(0 if e == 0 else n - 2, 0, ts[0] if e == 0 else ts[-1]), out=tt))
    def at(self, i, j, lift=0.0):
        """A point on ring i at section point j (fractional between points), pushed out by lift; and the way out there."""
        ring = self.rings[i]; m = len(ring); j0 = int(math.floor(j)) % m; f = j - math.floor(j)
        p = ring[j0].lerp(ring[(j0 + 1) % m], f); out = p - self.centres[i]
        out = out.normalized() if out.length > 1e-6 else self.U[i]
        return p + out * lift, out
    def facet(self, i, j, u=0.5, v=0.5, lift=0.0):
        A = self.rings[i]; B = self.rings[i + 1]; m = len(A); k = (j + 1) % m
        p0 = A[j].lerp(A[k], v); p1 = B[j].lerp(B[k], v); p = p0.lerp(p1, u)
        n = (A[k] - A[j]).cross(B[j] - A[j])
        if n.length < 1e-9: n = (B[k] - B[j]).cross(B[j] - A[j])
        if n.length < 1e-9: return p, self.U[i], self.T[i]
        n.normalize(); c = self.centres[i].lerp(self.centres[i + 1], u)
        if n.dot(p - c) < 0: n = -n
        al = p1 - p0; al = al.normalized() if al.length > 1e-9 else self.T[i]
        return p + n * lift, n, al
    def row(self, j, i0, i1, lift=0.0): return [self.at(i, j, lift)[0] for i in range(i0, i1 + 1)]
    def ring_at(self, t): return min(range(len(self.ts)), key=lambda q: abs(self.ts[q] - t))
    def all_faces(self): return [f for r in self.faces for f in r if f] + [f for f in self.caps if f]
def seams(mb, faces, th, depth, m_seam):
    """Panel seams: every face big enough inset, the rim it leaves in m_seam (a groove when depth < 0)."""
    faces = [f for f in faces if f and f.is_valid and len(f.verts) == 4 and f.calc_area() > (th * 7) ** 2 and min(e.calc_length() for e in f.edges) > th * 5]
    if not faces: return
    r = bmesh.ops.inset_individual(mb.bm, faces=faces, thickness=th, depth=depth, use_even_offset=True, use_relative_offset=False)
    k = mb.mi(m_seam)
    for f in r.get('faces', []): f.material_index = k
def circle(r, n, rz=None, ph=0.0): rz = r if rz is None else rz; return [(r * math.cos(TAU * k / n + ph), rz * math.sin(TAU * k / n + ph)) for k in range(n)]
def line(mb, pts, r, m, sides=4, caps=True):
    """A thin rod along points (an edge line, a lit seam, a vein)."""
    pts = [Vector(p) for p in pts]
    if len(pts) < 2: return None
    return Sweep(mb, pts, lambda i, t: circle(r, sides, ph=TAU / sides / 2), lambda i, j, t: m, caps=(caps, caps))
def pw(t, pts):
    """A value along t by straight pieces between (t, v) points."""
    if t <= pts[0][0]: return pts[0][1]
    for (t0, v0), (t1, v1) in zip(pts, pts[1:]):
        if t <= t1: return v0 + (v1 - v0) * (t - t0) / max(1e-9, t1 - t0)
    return pts[-1][1]
def frange(a, b, n): return [a + (b - a) * k / (n - 1) for k in range(n)]
def tube(mb, pts, radii, m, sides=8, caps=(True, True), up=V(0, 0, 1), matf=None, disp=None):
    """A round tube along pts, its radius by radii(t) (a number, a function or a list); a radius of 0 ends it in a point."""
    pts = [Vector(p) for p in pts]
    if isinstance(radii, (int, float)): rf = lambda t, _r=float(radii): _r
    elif callable(radii): rf = radii
    else: rf = lambda t, _r=radii: pw(t, [(k / (len(_r) - 1), v) for k, v in enumerate(_r)])
    return Sweep(mb, pts, lambda i, t: circle(rf(t), sides), matf or (lambda i, j, t: m), caps=caps, up=up, disp=disp)
def ellipsoid(mb, c, a, b, h, m, axis=V(0, 1, 0), up=V(0, 0, 1), nl=10, nr=12, matf=None, disp=None):
    """An ellipsoid (a sac, a bulb): a long along axis, b across, h up."""
    c = Vector(c); ax = Vector(axis).normalized(); pts = [c + ax * (a * -math.cos(math.pi * k / nl)) for k in range(nl + 1)]
    return Sweep(mb, pts, lambda i, t: circle(b * math.sin(math.pi * t), nr, h * math.sin(math.pi * t)), matf or (lambda i, j, t: m), caps=(False, False), up=up, disp=disp)
def curve(ctrl, n):
    P_ = [Vector(p) for p in ctrl]; out = []
    for k in range(n):
        u = k / (n - 1) * (len(P_) - 1); i = min(int(u), len(P_) - 2); t = u - i
        p0, p1, p2, p3 = P_[max(0, i - 1)], P_[i], P_[i + 1], P_[min(len(P_) - 1, i + 2)]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    return out
def along(ctrl, ts, dense=240):
    """Points at parameters ts (0..1) along a Catmull-Rom curve through ctrl, spaced by length."""
    P_ = curve(ctrl, dense); acc = [0.0]
    for a, b in zip(P_, P_[1:]): acc.append(acc[-1] + (b - a).length)
    out = []
    for t in ts:
        d = t * acc[-1]; k = 0
        while k < len(acc) - 2 and acc[k + 1] < d: k += 1
        f = (d - acc[k]) / max(1e-9, acc[k + 1] - acc[k]); out.append(P_[k].lerp(P_[k + 1], max(0.0, min(1.0, f))))
    return out
def loop(mb, ring, centre, lift, r, m, sides=4):
    """A rod round a ring (a collar, a lit rim), pushed out from its centre by lift."""
    pts = [p + (p - centre).normalized() * lift for p in ring]; pts.append(pts[0]); pts.append(pts[1])
    return line(mb, pts[:-1], r, m, sides=sides, caps=False)
def nz(p, f, seed=0.0, oct=1):
    q = Vector(p) * f + V(seed * 13.1, seed * 7.7, seed * 3.3)
    return noise.noise(q) if oct == 1 else noise.fractal(q, 0.5, 2.0, oct)
def hsh2(*a):
    h = 0
    for x in a: h = (h * 1000003 + int(x * 1000) + 7919) & 0xffffffff
    h ^= h >> 13; h = (h * 0x5bd1e995) & 0xffffffff; h ^= h >> 15
    return (h & 0xffff) / 65535.0
def quad_on(mb, a, b, c, d, n, m, lift=0.05):
    n = Vector(n).normalized(); mb.face([Vector(p) + n * lift for p in (a, b, c, d)], m, out=n)
def axis_up(n):
    """The axis nearest to n (a mount's up: deck, keel or a side)."""
    n = Vector(n); q = max(range(3), key=lambda k: abs(n[k])); v = V(0, 0, 0); v[q] = 1.0 if n[q] > 0 else -1.0; return v
def centre_ship(sh, extra=(), core=None):
    """Moves the model so the middle of its box is at the origin (config.js's frame), its mounts with it; returns the box size.
    core: (lo, hi) to use instead of every vertex (the Molt: the body and its ram, not the thorns and tendrils)."""
    lo = V(1e9, 1e9, 1e9); hi = V(-1e9, -1e9, -1e9)
    if core: lo, hi = Vector(core[0]), Vector(core[1])
    else:
        for mb in (sh.sb, sh.pl, sh.dt, sh.lt):
            for v in mb.bm.verts:
                for q in range(3): lo[q] = min(lo[q], v.co[q]); hi[q] = max(hi[q], v.co[q])
    c = (lo + hi) / 2
    for mb in (sh.sb, sh.pl, sh.dt, sh.lt, sh.fr) + tuple(extra):
        for v in mb.bm.verts: v.co -= c
    for m in sh.mounts:
        if m: m['pos'] = m['pos'] - c
    return hi - lo
ENEMY_CFG = {}
def finish(sh, core=None):
    """Centres the ship, notes its size and parts for config.js, and closes it."""
    box = centre_ship(sh, core=core); L, W, H = round(box.y), round(box.x), round(box.z); parts = []
    for i, m in enumerate(sh.mounts):
        p = m['pos'] if m else V(0, 0, 0)
        parts.append([round(-p.y / (L / 2), 2) + 0.0, round(-p.x / (W / 2), 2) + 0.0, round(p.z / (H / 2), 2) + 0.0])
    ENEMY_CFG[sh.S['key']] = {'L': L, 'W': W, 'H': H, 'parts': parts}
    return sh.done()
class _Craft:
    """A craft's builders, like a ship's (structure, detail, lights) without a spec."""
    def __init__(self, name, s, centre=True):
        start(name); self.s = s; self.centre = centre; self.sb = MB('structure'); self.pl = MB('plates', detail=True); self.dt = MB('detail', detail=True); self.lt = MB('lights', detail=True); self.fr = MB('far', only='lod'); self.mounts = []
    def done(self):
        if self.centre: centre_ship(self)     # (a turret keeps its pivot, the middle of its foot, at the origin)
        for mb in (self.sb, self.pl, self.dt, self.lt, self.fr): mb.done()

# ================================================================ THE TALON: the crescent
TL = dict(
    bronze=mat('sp_tl_bronze', '#7a5c36', rough=0.46, metal=0.35), bronze_hi=mat('sp_tl_bronze_hi', '#b38d55', rough=0.36, metal=0.4),
    bronze_d=mat('sp_tl_bronze_d', '#4d3923', rough=0.52, metal=0.35), verd=mat('sp_tl_verdigris', '#4b5f55', rough=0.88, metal=0.1),
    patch=mat('sp_tl_patch', '#55504a', rough=0.6, metal=0.35), patch2=mat('sp_tl_patch_d', '#302c28', rough=0.65, metal=0.3),
    seam=mat('sp_tl_seam', '#15110d', rough=0.85, metal=0.2), stone=mat('sp_tl_stone', '#6f675c', rough=0.92), bay=mat('sp_tl_bay', '#0c0a08', rough=0.9),
    rivet=mat('sp_tl_rivet', '#a48c64', rough=0.5, metal=0.4),
    shield=mat('sp_tl_shield_glow', '#9a62ff', emit=1.7), beam=mat('sp_tl_beam_glow', '#dcc8ff', emit=7.0), vane=mat('sp_tl_vane_glow', '#7d4fd8', emit=1.1),
    eng=mat('sp_tl_engine_hot', '#f1e8ff', emit=7.0), rad=mat('sp_tl_radiator_glow', '#5a2010', emit=1.0), lamp=mat('sp_tl_lamp', '#ece0ff', emit=3.5))
for _k, _c in (('bronze', [(0.35, '#5e4729'), (0.55, '#7a5c36'), (0.75, '#8a6c40')]), ('bronze_d', [(0.4, '#3c2d1c'), (0.65, '#4d3923')]),
               ('verd', [(0.4, '#3d5047'), (0.7, '#4b5f55')]), ('patch', [(0.4, '#45413b'), (0.7, '#55504a')])):
    mottled(TL[_k], _c, scale=0.09, bump=0.12, bscale=0.8, detail=3.0)
def lozenge(w, h, k=0.55, kz=0.62):
    """A blade's section: edges at +-w, ridges at +-h (point 0 the +S edge, 2 the top ridge, 4 the -S edge, 6 the keel)."""
    return [(w, 0), (w * k, h * kz), (0, h), (-w * k, h * kz), (-w, 0), (-w * k, -h * kz), (0, -h), (w * k, -h * kz)]
def tl_faces(seed, top='bronze', bot='bronze_d', patch=0.10, verd=0.04):
    def f(i, j, t):
        h = hsh2(seed, i, j)
        if h < patch * 0.6: return TL['patch']
        if h < patch: return TL['patch2']
        if h < patch + verd: return TL['verd']
        if j in (0, 1, 2, 3): return TL[top] if hsh2(seed + 3, i, j) > 0.22 else TL[bot]
        return TL[bot]
    return f
def tl_hull(sh, pts, wf, hf, seed, k=0.55, kz=0.62, caps=(True, True), matf=None, seam=True):
    sw = Sweep(sh.sb, pts, lambda i, t: lozenge(wf(t), hf(t), k, kz), matf or tl_faces(seed), caps=caps)
    if seam: seams(sh.sb, sw.all_faces(), 0.28 * sh.s, -0.18 * sh.s, TL['seam'])
    return sw
def tl_edge(sh, sw, j, i0, i1, m=None, r=None):
    s = sh.s; return line(sh.lt, sw.row(j, i0, i1, 0.25 * s), r or 0.45 * s, m or TL['shield'])
def tl_collar(sh, sw, i, r=None):
    s = sh.s; return loop(sh.dt, sw.rings[i], sw.centres[i], 0.35 * s, r or 0.55 * s, TL['bronze_hi'])
def tl_repairs(sh, sw, count, seed, i_rng=None):
    """Old plate patched on: raised plates over the seams, a row of rivets down each side."""
    s = sh.s; rnd = random.Random(seed); n = len(sw.rings); m = len(sw.rings[0]); lo, hi = i_rng or (1, n - 3)
    for _ in range(count):
        i = rnd.randint(lo, hi); j = rnd.randrange(m); p, nn, al = sw.facet(i, j, rnd.uniform(0.3, 0.7), rnd.uniform(0.3, 0.7))
        a, b = rnd.uniform(2.0, 5.0) * s, rnd.uniform(1.4, 3.0) * s; mt = TL['patch'] if rnd.random() < 0.6 else (TL['patch2'] if rnd.random() < 0.6 else TL['stone'])
        decal(sh.dt, p, nn, al, a, b, mt, lift=0.22 * s); _, t_, s_ = frame_of(nn, al)
        for sg in (1, -1): rivets(sh.dt, p + s_ * sg * b * 0.8 - t_ * a * 0.85, p + s_ * sg * b * 0.8 + t_ * a * 0.85, nn, max(3, int(a / s)), 0.18 * s, TL['rivet'], 0.3 * s)
def tl_drive(sh, c, r, L):
    s = sh.s; c = Vector(c); ax = V(0, 1, 0)
    band(sh.dt, c - ax * 1.5 * s, ax, r * 0.95, 2.5 * s, 16, [TL['bronze_hi']])
    nozzle(sh.sb, c, ax, r * 0.62, r, L, TL['bronze_d'], TL['bronze_hi'], TL['eng'], sides=16)
    for k in range(4):
        a = TAU * k / 4 + TAU / 8; p = c + V(math.cos(a), 0, math.sin(a)) * r * 0.9 - ax * 3 * s
        nozzle(sh.dt, p, ax, 0.5 * s, 0.8 * s, 1.6 * s, TL['bronze_d'], TL['bronze_hi'], TL['eng'], sides=6)
def tl_crescent(sh, R_, Yc, th, w, h, z, n, seed):
    """The blade: an arc, horns forward; its outer edge a radiator (dull red), its inner edge the shield (violet), beams at its horns."""
    pts = [V(R_ * math.sin(a), Yc + R_ * math.cos(a), z) for a in frange(-th, th, n)]
    base = tl_faces(seed)
    def cmat(i, j, t): return TL['rad'] if j in (0, 7) and 0.14 < t < 0.86 and i % 2 == 0 else base(i, j, t)
    cr = tl_hull(sh, pts, lambda t: w * math.sin(math.pi * t) ** 0.75 + 0.05 * sh.s, lambda t: h * math.sin(math.pi * t) ** 0.85 + 0.05 * sh.s, seed, k=0.5, kz=0.75, matf=cmat)
    m = len(cr.rings); tl_edge(sh, cr, 4, 2, m - 3)
    for e in (0, m - 1): octa(sh.lt, cr.centres[e] - cr.T[e] * (1.0 if e == 0 else -1.0) * sh.s, 1.8 * sh.s, TL['beam'])
    for f in (0.3, 0.5, 0.7): tl_collar(sh, cr, int((m - 1) * f))
    return cr
def tl_socket(sh, p, n, r):
    p, n = Vector(p), Vector(n).normalized()
    ocyl(sh.sb, p - n * r * 0.45, p + n * r * 0.06, r, TL['bronze_d'], sides=16)
    band(sh.dt, p - n * r * 0.02, n, r * 1.03, r * 0.06, 16, [TL['bronze_hi']])
def tl_crown(sh, p, n, r):
    """The shield generator: a violet crystal held up by three bronze tines on a bronze plinth."""
    p, n = Vector(p), Vector(n).normalized(); _, t1, t2 = frame_of(n)
    ocyl(sh.sb, p - n * r * 0.4, p + n * r * 0.3, r, TL['bronze_d'], sides=8, r2=r * 0.78)
    for k in range(3):
        a = TAU * k / 3; d = t1 * math.cos(a) + t2 * math.sin(a)
        line(sh.dt, [p + d * r * 0.7 + n * r * 0.25, p + d * r * 0.62 + n * r * 1.0, p + d * r * 0.25 + n * r * 1.55], r * 0.09, TL['bronze_hi'])
    tube(sh.lt, [p + n * r * 0.3, p + n * r * 0.95, p + n * r * 1.75], lambda t: r * 0.4 * math.sin(math.pi * t) + 0.0, TL['shield'], sides=4, caps=(False, False))
def tl_hangar(sh, p, n, al, a, b):
    """A hangar mouth on a flank: a dark bay, a violet-lit frame, lamps along its sill."""
    s = sh.s; n = Vector(n).normalized(); _, t_, s_ = frame_of(n, al)
    decal(sh.dt, p, n, al, a, b, TL['bay'], lift=0.25 * s)
    for sg in (1, -1):
        line(sh.lt, [p + n * 0.4 * s + s_ * sg * b - t_ * a, p + n * 0.4 * s + s_ * sg * b + t_ * a], 0.35 * s, TL['shield'])
    for k in range(6): octa(sh.lt, p + n * 0.5 * s - s_ * b * 1.15 + t_ * (-a + 2 * a * (k + 0.5) / 6), 0.35 * s, TL['lamp'])
def talon_ship(key, s, spec):
    """A Talon ship from its spec: crescents (R, Yc, th, w, h, z), hulls (x, y0, y1, w, h, z, n), drives (x, y, z, r, L), its parts
    (in config.js's order) placed on them, a deck between twin hulls if it has one."""
    sh = Ship(key); sh.s = s; sd = hsh2(len(key), sum(map(ord, key))) * 1000
    cres = [tl_crescent(sh, *c[:6], n=c[6] if len(c) > 6 else 31, seed=sd + 7 * k) for k, c in enumerate(spec['cres'])]
    hulls = []
    for k, H in enumerate(spec['hulls']):
        pts = [V(H['x'], y, H['z']) for y in frange(H['y0'], H['y1'], H.get('n', 14))]
        hs = tl_hull(sh, pts, lambda t, H=H: pw(t, H['w']), lambda t, H=H: pw(t, H['h']), sd + 3 + k)
        kk = len(hs.rings); tl_edge(sh, hs, 2, int(kk * 0.35), kk - 2, m=TL['bronze_hi'], r=0.5 * s)
        octa(sh.lt, hs.centres[-1] + hs.T[-1] * 1.2 * s, 2.2 * s, TL['beam']); tl_collar(sh, hs, 2)
        if kk > 9: tl_collar(sh, hs, 5)
        tl_repairs(sh, hs, spec.get('rep', 5), sd + 11 + k); hulls.append(hs)
    for c in cres: tl_repairs(sh, c, spec.get('rep', 5) * 2, sd + 17, (3, len(c.rings) - 5))
    for x, y, z, r, L in spec['drives']: tl_drive(sh, V(x, y, z), r, L)
    if spec.get('deck'):
        x0, x1, y0, y1, z0, z1 = spec['deck']; obox(sh.sb, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), TL['bronze_d'], mtop=TL['bronze'])
        for xx in (x0 + 1.5 * s, x1 - 1.5 * s): line(sh.dt, [V(xx, y0, z1 + 0.2 * s), V(xx, y1, z1 + 0.2 * s)], 0.4 * s, TL['bronze_hi'])
    J = {'top': 2, 'bot': 6, 'port': 0, 'stbd': 4}
    for i, P_ in enumerate(spec['parts']):
        kind = sh.S['parts'][i]['kind']
        if P_[0] == 'drive':
            x, y, z, r, L = spec['drives'][P_[1]]; sh.put(i, V(x, y + L * 0.4, z), V(0, 0, 1)); continue
        if P_[0] == 'at': p, n = Vector(P_[1]), Vector(P_[2])
        else:
            sw = (hulls if P_[0] == 'hull' else cres)[P_[1]]; i_ = sw.ring_at(P_[2])
            if P_[3] == 'c': sh.put(i, sw.centres[i_], V(0, 0, 1)); continue
            p, n = sw.at(i_, J[P_[3]])
        if kind == 'turret': tl_socket(sh, p, n, 4.6 * max(0.75, s)); sh.put(i, p, axis_up(n))
        elif kind == 'pd': tl_socket(sh, p, n, 1.9 * max(0.8, s)); sh.put(i, p, axis_up(n))
        elif kind == 'shieldgen': tl_crown(sh, p, n, 3.2 * max(0.6, s)); sh.put(i, p, axis_up(n))
        elif kind == 'hangar':
            _, nn, al = sw.facet(i_, J[P_[3]]); tl_hangar(sh, p, nn, al, 14 * s, 4.5 * s); sh.put(i, p, axis_up(n))
        else: sh.put(i, p, axis_up(n))
    return finish(sh)
def tl_corvette():
    return talon_ship('talon_corvette', 0.42, dict(cres=[(21, -11, 2.25, 6.6, 2.4, 0, 21)], drives=[(0, 25, 0.6, 2.6, 4.2)], rep=2,
        hulls=[dict(x=0, y0=25, y1=-30, z=0.6, n=10, w=[(0, 2.0), (0.3, 3.0), (0.75, 2.4), (1, 0.05)], h=[(0, 2.8), (0.3, 4.4), (0.75, 3.2), (1, 0.05)])],
        parts=[('drive', 0), ('hull', 0, 0.45, 'top'), ('hull', 0, 0.22, 'top')]))
def tl_frigate():
    return talon_ship('talon_frigate', 0.55, dict(cres=[(38, -20, 2.4, 9.5, 3.4, 0, 25)], drives=[(0, 44, 1.0, 3.6, 6.2)], rep=3,
        hulls=[dict(x=0, y0=44, y1=-58, z=1.0, n=12, w=[(0, 3.0), (0.3, 4.4), (0.7, 3.8), (0.9, 1.6), (1, 0.05)], h=[(0, 4.0), (0.3, 6.4), (0.75, 4.8), (0.9, 2.0), (1, 0.05)])],
        parts=[('drive', 0), ('hull', 0, 0.3, 'top'), ('hull', 0, 0.58, 'top'), ('cres', 0, 0.2, 'top'), ('cres', 0, 0.8, 'top')]))
def tl_destroyer():
    return talon_ship('talon_destroyer', 0.8, dict(cres=[(58, -30, 2.3, 14.5, 4.6, 7.5, 29), (50, -20, 2.4, 12, 4.0, -7.5, 27)], drives=[(0, 68, 0, 5.6, 9.6)], rep=4,
        hulls=[dict(x=0, y0=68, y1=-96, z=0, n=14, w=[(0, 4.4), (0.3, 6.6), (0.7, 6.0), (0.88, 2.2), (1, 0.05)], h=[(0, 8), (0.3, 12.5), (0.72, 10.5), (0.88, 3.0), (1, 0.05)])],
        parts=[('drive', 0), ('hull', 0, 0.3, 'top'), ('hull', 0, 0.2, 'c'), ('hull', 0, 0.55, 'top'), ('hull', 0, 0.55, 'bot'), ('cres', 0, 0.15, 'top'), ('cres', 1, 0.85, 'bot')]))
def tl_cruiser():
    return talon_ship('talon_cruiser', 1.0, dict(cres=[(80, -40, 2.35, 21, 7, 0, 33)], drives=[(0, 92, 2, 7.5, 13)], rep=5,
        hulls=[dict(x=0, y0=92, y1=-70, z=2, n=15, w=[(0, 6), (0.3, 9), (0.7, 8), (0.9, 3), (1, 0.05)], h=[(0, 8), (0.3, 13), (0.75, 10), (0.9, 4), (1, 0.05)])],
        parts=[('drive', 0), ('hull', 0, 0.4, 'top'), ('hull', 0, 0.2, 'c'), ('hull', 0, 0.62, 'top'), ('hull', 0, 0.62, 'bot'), ('cres', 0, 0.3, 'top'), ('cres', 0, 0.7, 'top'),
               ('cres', 0, 0.12, 'top'), ('cres', 0, 0.88, 'top'), ('cres', 0, 0.38, 'bot'), ('cres', 0, 0.62, 'bot')]))
def tl_carrier():
    return talon_ship('talon_carrier', 1.0, dict(cres=[(84, -36, 2.25, 21, 7, 0, 33)], drives=[(24, 98, 3, 6.6, 11), (-24, 98, 3, 6.6, 11)], rep=4,
        hulls=[dict(x=24, y0=98, y1=-72, z=3, n=14, w=[(0, 7), (0.3, 10), (0.8, 9), (0.93, 4), (1, 0.05)], h=[(0, 10), (0.3, 16), (0.8, 13), (0.93, 5), (1, 0.05)]),
               dict(x=-24, y0=98, y1=-72, z=3, n=14, w=[(0, 7), (0.3, 10), (0.8, 9), (0.93, 4), (1, 0.05)], h=[(0, 10), (0.3, 16), (0.8, 13), (0.93, 5), (1, 0.05)])],
        deck=(-17, 17, -12, 52, 4, 12),
        parts=[('drive', 0), ('at', V(0, 30, 12), V(0, 0, 1)), ('at', V(0, 40, 8), V(0, 0, 1)), ('hull', 0, 0.45, 'port'), ('hull', 1, 0.45, 'stbd'), ('at', V(0, 2, 12), V(0, 0, 1)),
               ('cres', 0, 0.12, 'top'), ('cres', 0, 0.88, 'top'), ('cres', 0, 0.5, 'bot')]))
def tl_pylon():
    """(GC 0.99.9) the Talon's ward pylon, a spire's defence inside its shield: a little bronze crescent on a stub of hull, a beam
    turret on top and a point-defence node under it, no drive (it is held where it is)."""
    return talon_ship('talon_pylon', 0.4, dict(cres=[(20, -8, 2.3, 6.4, 2.4, 0, 21)], drives=[], rep=2,
        hulls=[dict(x=0, y0=20, y1=-26, z=0.4, n=10, w=[(0, 2.6), (0.3, 3.4), (0.75, 2.6), (1, 0.05)], h=[(0, 3.6), (0.3, 5.0), (0.75, 3.6), (1, 0.05)])],
        parts=[('hull', 0, 0.62, 'c'), ('hull', 0, 0.42, 'top'), ('hull', 0, 0.42, 'bot')]))
def t_tl_beam():
    """The Talon's beam turret: a bronze dome on a collar, two crystal prongs forward with violet tips, a lens between them."""
    sh = _Craft('sp_talon_turret', 0.5, centre=False); b, d, l = sh.sb, sh.dt, sh.lt
    ocyl(b, (0, 0, 0), (0, 0, 0.7), 5.0, TL['bronze_d'], sides=18); band(d, (0, 0, 0.5), (0, 0, 1), 5.05, 0.3, 18, [TL['bronze_hi']])
    ocyl(b, (0, 0, 0.7), (0, 0, 2.4), 4.2, TL['bronze'], sides=14, r2=3.0)
    for sx in (1, -1):
        pts = [V(sx * 1.6, -1.6, 2.0), V(sx * 1.4, -6, 2.0), V(sx * 1.0, -10.5, 1.95), V(sx * 0.7, -13.0, 1.9)]
        pr = Sweep(b, pts, lambda i, t: lozenge(pw(t, [(0, 1.1), (1, 0.15)]), pw(t, [(0, 1.2), (1, 0.15)])), lambda i, j, t: TL['bronze_hi'] if j in (1, 2) else TL['bronze_d'])
        line(l, pr.row(4 if sx > 0 else 0, 1, 3, 0.1), 0.14, TL['shield']); octa(l, V(sx * 0.65, -13.4, 1.9), 0.45, TL['beam'])
    disc(l, (0, -3.0, 1.55), (0, -1, 0), 0.9, 8, TL['shield'])
    sh.done(); TURRET_INFO['sp_talon_turret'] = {'bore': 1.95, 'reach': 13.4, 'r': 5.0}
def t_tl_pd():
    """The Talon's point-defence node: a bronze cup on a foot, a violet crystal in it, a needle emitter forward."""
    sh = _Craft('sp_talon_pd', 0.2, centre=False); b, d, l = sh.sb, sh.dt, sh.lt
    ocyl(b, (0, 0, 0), (0, 0, 0.3), 1.7, TL['bronze_d'], sides=14); ocyl(b, (0, 0, 0.3), (0, 0, 1.1), 1.35, TL['bronze_hi'], sides=10, r2=1.05)
    octa(l, (0, -0.2, 1.55), 0.7, TL['shield']); ocyl(d, (0, -0.6, 1.45), (0, -2.8, 1.45), 0.14, TL['bronze_hi'], sides=5)
    sh.done(); TURRET_INFO['sp_talon_pd'] = {'bore': 1.45, 'reach': 2.8, 'r': 1.7}
def c_tl_raider():
    """The Talon's raider: a little crescent with a dart of a hull, its drive glowing, the shield edge violet."""
    sh = _Craft('sp_talon_raider', 0.12)
    pts = [V(5.6 * math.sin(a), -1.5 + 5.6 * math.cos(a), 0) for a in frange(-2.3, 2.3, 15)]
    cr = Sweep(sh.sb, pts, lambda i, t: lozenge(2.3 * math.sin(math.pi * t) ** 0.75 + 0.02, 0.8 * math.sin(math.pi * t) ** 0.85 + 0.02, 0.5, 0.75), tl_faces(5))
    line(sh.lt, cr.row(4, 1, 13, 0.04), 0.1, TL['shield'])
    hl = Sweep(sh.sb, [V(0, y, 0.25) for y in frange(6.5, -8, 7)], lambda i, t: lozenge(pw(t, [(0, 0.8), (0.4, 1.1), (1, 0.03)]), pw(t, [(0, 1.0), (0.4, 1.5), (1, 0.03)])), tl_faces(6))
    nozzle(sh.sb, V(0, 6.5, 0.25), V(0, 1, 0), 0.5, 0.7, 1.0, TL['bronze_d'], TL['bronze_hi'], TL['eng'], sides=8)
    octa(sh.lt, V(0, -8.3, 0.25), 0.3, TL['beam'])
    sh.done()

# ================================================================ THE MOLT: the thorn
ML = dict(
    chitin=wet(mat('sp_ml_chitin', '#2f3321', rough=0.45), 0.22, 0.28), chitin_d=wet(mat('sp_ml_chitin_d', '#1b1d13', rough=0.45), 0.22, 0.28),
    chitin_hi=wet(mat('sp_ml_chitin_hi', '#4a4a2c', rough=0.45), 0.22, 0.28), brown=wet(mat('sp_ml_brown', '#3a2c1c', rough=0.45), 0.22, 0.28),
    bone=mat('sp_ml_bone', '#837862', rough=0.72), bone_d=mat('sp_ml_bone_d', '#5a5140', rough=0.75),
    flesh=wet(mat('sp_ml_flesh', '#432a1f', rough=0.32), 0.4, 0.15), flesh_d=wet(mat('sp_ml_flesh_d', '#22140e', rough=0.35), 0.4, 0.15),
    sac=wet(mat('sp_ml_sac_glow', '#4a5e22', emit=0.4, rough=0.25), 0.4, 0.12), seam=mat('sp_ml_seam_glow', '#86b03a', emit=1.3, rough=0.5),
    bio=mat('sp_ml_bio_glow', '#b8e84e', emit=3.0), bio2=mat('sp_ml_bio_lamp', '#e0f29a', emit=4.0), vent=mat('sp_ml_vent_hot', '#a8d040', emit=2.4))
for _k, _c in (('chitin', [(0.3, '#1d2014'), (0.5, '#2f3321'), (0.68, '#3a3a24'), (0.8, '#3d2c1b')]), ('chitin_d', [(0.35, '#121409'), (0.6, '#1d2014'), (0.8, '#2b2216')]),
               ('chitin_hi', [(0.35, '#3a3a24'), (0.6, '#4a4a2c'), (0.8, '#55482c')]), ('brown', [(0.35, '#2a2014'), (0.6, '#3d2c1b'), (0.8, '#343520')]),
               ('flesh', [(0.35, '#2d1a13'), (0.55, '#432a1f'), (0.75, '#3c3020')]), ('bone', [(0.3, '#4a4234'), (0.5, '#73694f'), (0.72, '#8f8467')]),
               ('bone_d', [(0.4, '#4a4234'), (0.7, '#675d48')])):
    mottled(ML[_k], _c, scale=0.06, bump=0.3, bscale=0.5)
try:
    _b = ML['sac'].node_tree.nodes.get('Principled BSDF'); _b.inputs['Subsurface Weight'].default_value = 0.22; _b.inputs['Subsurface Radius'].default_value = (3.0, 2.0, 0.8)
except Exception as _e: print('sss', _e)
def ml_sec(W, H, n=14, belly=0.9):
    return [(W * math.cos(TAU * k / n), H * math.sin(TAU * k / n) * (1.0 if math.sin(TAU * k / n) > 0 else belly)) for k in range(n)]
def ml_disp(s, seed, amp=0.05, f=0.035, extra=None):
    def d(p, off, i, j, t):
        k = 1.0 + nz(p, f / s, seed, 3) * amp
        if extra: k += extra(p, off, i, j, t)
        return p - off + off * k
    return d
def ml_spine(sh, base, d, length, r, back=V(0, 1, 0), bend=0.35, sides=5, rings=5, seed=0, m=None):
    """A thorn grown out of the hide: from base along d, bending back, tapering to a point."""
    base, d, back = Vector(base), Vector(d).normalized(), Vector(back).normalized(); rnd = random.Random(seed)
    w = (d + back * bend + V(rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)) * 0.12).normalized()
    pts = along([base - d * r * 0.6, base + d * length * 0.35, base + (d * 0.4 + w * 0.6).normalized() * length * 0.7, base + w * length], frange(0, 1, rings))
    mt = m or ML['bone']
    return tube(sh.dt if length < 8 * sh.s else sh.sb, pts, lambda t: r * (1 - t) ** 1.1, None, sides=sides if length > 12 * sh.s else 4, caps=(True, False), matf=lambda i, j, t: ML['bone_d'] if t < 0.18 else mt)
def ml_sac(sh, c, n, a, b, h, seed, glow=True, axis=None):
    """A sac half sunk in the hide: glowing (the bioluminescence inside, dark veins over it) or dark."""
    c, n = Vector(c), Vector(n).normalized(); axis = Vector(axis) if axis is not None else (n.cross(V(0, 0, 1)) if abs(n.z) < 0.9 else V(0, 1, 0))
    e = ellipsoid(sh.sb, c + n * h * 0.05, a, b, h, ML['sac'] if glow else ML['chitin_hi'], axis=axis, up=n, nl=7, nr=9, disp=ml_disp(sh.s, seed, 0.1, 0.12))
    if glow and a > 8 * sh.s:
        rnd = random.Random(seed)
        for k in range(3):
            j = rnd.uniform(0, 10); line(sh.dt, [e.at(i, j + 0.4 * (i - 4) / 4, 0.12 * sh.s)[0] for i in range(1, 8)], 0.3 * sh.s, ML['flesh_d'])
    return e
def ml_siphon(sh, c, ax, r):
    """The jet: a ring of muscle round a glowing throat."""
    c, ax = Vector(c), Vector(ax).normalized(); u = ax.cross(V(0, 0, 1)); u = u.normalized() if u.length > 1e-3 else V(1, 0, 0); w = ax.cross(u)
    ring = [c + (u * math.cos(TAU * k / 14) + w * math.sin(TAU * k / 14)) * r for k in range(15)]
    tube(sh.sb, ring + [ring[1]], r * 0.28, ML['flesh'], sides=8, caps=(False, False), matf=lambda i, j, t: ML['flesh'] if j % 3 else ML['flesh_d'])
    disc(sh.lt, c - ax * r * 0.3, ax, r * 0.82, 12, ML['vent'])
def ml_pore(sh, p, n, r, seed):
    """A spine launcher: a dark pit with a lit rim, ringed with short spines leaning out."""
    p, n = Vector(p), Vector(n).normalized(); _, t1, t2 = frame_of(n)
    disc(sh.dt, p, n, r * 0.8, 10, ML['flesh_d'], lift=0.15 * sh.s)
    loop(sh.lt, [p + (t1 * math.cos(TAU * k / 10) + t2 * math.sin(TAU * k / 10)) * r * 0.85 for k in range(10)], p, 0.0, 0.3 * sh.s, ML['bio'])
    for k in range(5):
        a = TAU * k / 5; d = t1 * math.cos(a) + t2 * math.sin(a)
        ml_spine(sh, p + d * r * 1.1, (n + d * 0.6).normalized(), r * 1.4, r * 0.22, back=d, bend=0.2, rings=4, seed=seed + k)
def ml_flak(sh, p, n, r, seed):
    """Point defence: a cluster of thin spines that fire into anything small coming close, a light at its heart."""
    p, n = Vector(p), Vector(n).normalized(); rnd = random.Random(seed); _, t1, t2 = frame_of(n)
    for k in range(5):
        d = (n * 1.4 + t1 * rnd.uniform(-1, 1) + t2 * rnd.uniform(-1, 1)).normalized(); ml_spine(sh, p, d, r * rnd.uniform(1.4, 2.2), r * 0.16, back=d, bend=0.05, rings=3, seed=seed + k)
    octa(sh.lt, p + n * r * 0.3, r * 0.3, ML['bio2'])
def ml_brood(sh, p, n, r, seed, count=6):
    """A brood: glowing sacs clustered on the hide, dark mouths among them where the boarders come out."""
    p, n = Vector(p), Vector(n).normalized(); rnd = random.Random(seed); _, t1, t2 = frame_of(n)
    for k in range(count):
        a = TAU * k / count + rnd.uniform(-0.3, 0.3); d = t1 * math.cos(a) + t2 * math.sin(a); q = p + d * r * rnd.uniform(0.35, 0.8)
        rr = r * rnd.uniform(0.3, 0.45); ml_sac(sh, q, (n + d * 0.3).normalized(), rr * 1.2, rr, rr * 0.85, seed + k, glow=True, axis=d)
    for k in range(3):
        a = TAU * k / 3 + 0.5; d = t1 * math.cos(a) + t2 * math.sin(a); disc(sh.dt, p + d * r * 0.25 + n * r * 0.18, n, r * 0.12, 8, ML['flesh_d'])
def ml_strand(sh, pts, Wf, Hk, n, tw, seed):
    """One stalk of a thorn: a twisted spindle, spiral ridges, lit grooves."""
    s = sh.s
    def ridge(p, off, i, j, t): a = TAU * j / n; return 0.14 * max(0.0, math.sin(5 * a + tw * TAU * t)) ** 3
    def mf(i, j, t): a = TAU * (j + 0.5) / n; return ML['chitin_hi'] if math.sin(5 * a + tw * TAU * t) > 0.8 else ML['chitin']
    body = Sweep(sh.sb, pts, lambda i, t: ml_sec(Wf(t), Wf(t) * Hk, n, 0.9), mf, disp=ml_disp(s, seed, 0.05, 0.03, ridge), caps=(False, True))
    m = len(pts)
    for q in range(5):
        lp = []
        for i in range(2, m - 3):
            a = (-math.pi / 2 - tw * TAU * body.ts[i] + TAU * q) / 5; lp.append(body.at(i, (a / TAU * n) % n, 0.3 * s)[0])
        line(sh.lt, lp[::2] + lp[-1:], 0.5 * s, ML['seam'], sides=3)
        for p in lp[::5]: octa(sh.lt, p, 1.1 * s, ML['bio'])
    return body
def molt_ship(key, s, spec):
    """A Molt ship from its spec: strands (ctrl points, width along it, height to width, ring count, twist), thorns, a growth of sacs,
    a ram, tendrils, the siphon, and its parts (in config.js's order) placed on the strands as (strand, t, angle)."""
    sh = Ship(key); sh.s = s; rnd = random.Random(sum(map(ord, key))); bodies = []
    for k, St in enumerate(spec['strands']):
        pts = along(St['ctrl'], frange(0, 1, St.get('rings', 30)))
        bodies.append(ml_strand(sh, pts, lambda t, St=St: pw(t, St['W']), St.get('Hk', 0.9), St.get('n', 16), St.get('tw', 6), rnd.randint(1, 999)))
    cnt, l0, l1, r0 = spec['thorns']
    for k in range(cnt):
        b = bodies[k % len(bodies)]; m = len(b.rings); n = len(b.rings[0])
        i = rnd.randint(int(m * 0.1), int(m * 0.88)); j = rnd.randrange(n); p, nn, al = b.facet(i, j)
        ml_spine(sh, p, nn, rnd.uniform(l0, l1), rnd.uniform(0.75, 1.25) * r0, back=V(0, 1, 0), bend=0.5, seed=rnd.randint(1, 99999))
    def place(bi, t, ang):
        b = bodies[bi]; n = len(b.rings[0]); i = b.ring_at(t); return b.at(i, (ang / 360.0 * n) % n)
    for bi, t0, t1, ang, count in spec.get('growth', ()):
        for k in range(count):
            p, nn = place(bi, rnd.uniform(t0, t1), ang + rnd.uniform(-25, 25))
            ml_sac(sh, p, nn, rnd.uniform(10, 16) * s, rnd.uniform(7, 10) * s, rnd.uniform(6, 9) * s, rnd.randint(1, 999), glow=True, axis=V(0, 1, 0))
    a_, b_, r_ = spec['ram']; tube(sh.sb, [a_, a_.lerp(b_, 0.45), b_], [r_, r_ * 0.56, 0.0], ML['bone'], sides=7)
    lo = V(1e9, 1e9, 1e9); hi = V(-1e9, -1e9, -1e9)
    for p in [q for b in bodies for ring in b.rings for q in ring] + [Vector(a_), Vector(b_)]:
        for q in range(3): lo[q] = min(lo[q], p[q]); hi[q] = max(hi[q], p[q])
    c, ax, rs = spec['siphon']; c = Vector(c)
    tc, tl0, tl1, tr = spec['tendrils']
    for k in range(tc):
        a = TAU * k / tc + rnd.uniform(-0.3, 0.3); d = V(math.cos(a), 0, math.sin(a)); b = c + d * rs * 1.1 - V(0, 2, 0) * s; ln = rnd.uniform(tl0, tl1)
        pts = along([b, b + d * 5 * s + V(0, ln * 0.4, 0), b + d * 12 * s + V(rnd.uniform(-6, 6) * s, ln * 0.75, rnd.uniform(-6, 6) * s), b + d * 9 * s + V(rnd.uniform(-9, 9) * s, ln, rnd.uniform(-9, 9) * s)], frange(0, 1, 10))
        tube(sh.sb, pts, lambda t: tr * (1 - t * 0.9), None, sides=6, matf=lambda i, j, t: ML['flesh'] if j % 6 else ML['flesh_d'])
    ml_siphon(sh, c, ax, rs)
    for i, P_ in enumerate(spec['parts']):
        kind = sh.S['parts'][i]['kind']
        if P_[0] == 'siphon': sh.put(i, c, V(0, 0, 1)); continue
        if P_[0] == 'at': sh.put(i, Vector(P_[1]), V(0, 0, 1)); continue
        p, nn = place(*P_)
        if kind == 'launcher': ml_pore(sh, p, nn, 3.6 * max(0.5, s), rnd.randint(1, 999))
        elif kind == 'pd': ml_flak(sh, p, nn, 2.4 * max(0.55, s), rnd.randint(1, 999))
        elif kind == 'hangar': ml_brood(sh, p, nn, 16 * max(0.5, s), rnd.randint(1, 999))
        sh.put(i, p, axis_up(nn))
    return finish(sh, core=(lo, hi))
def ml_corvette():
    S = lambda x, y, z: V(x, y, z)
    return molt_ship('molt_corvette', 0.34, dict(strands=[dict(ctrl=[S(0, -26, 0), S(1, -8, 1), S(-1, 10, 0), S(0, 24, 0)], W=[(0, 0.05), (0.15, 6.5), (0.45, 10.5), (0.8, 7.5), (1, 3.6)], Hk=0.95, n=14, rings=18, tw=3)],
        thorns=(34, 4, 13, 1.1), ram=(S(0, -25, 0), S(0, -33, 0), 2.2), siphon=(S(0, 25.5, 0), V(0, 1, 0), 2.4), tendrils=(3, 9, 15, 0.9),
        parts=[('siphon',), (0, 0.5, 90)]))
def ml_frigate():
    k = 130 / 300.0; S = lambda x, y, z: V(x * k, y * k, z * k)
    return molt_ship('molt_frigate', 0.5, dict(strands=[dict(ctrl=[S(0, -150, 0), S(2, -80, 3), S(-3, 0, 0), S(2, 70, -3), S(0, 140, 0)], W=[(0, 0.05 * k), (0.07, 7 * k), (0.4, 27 * k), (0.75, 21 * k), (0.95, 10 * k), (1, 8 * k)], Hk=0.9, n=18, rings=28, tw=7)],
        thorns=(26, 6 * k, 30 * k, 2.2 * k), growth=[(0, 0.45, 0.65, 160, 2)], ram=(S(0, -148, 0), S(0, -196, 0), 6 * k), siphon=(S(0, 141.5, 0), V(0, 1, 0), 6.5 * k), tendrils=(4, 28 * k, 48 * k, 2.8 * k),
        parts=[('siphon',), (0, 0.38, 0), (0, 0.38, 180), (0, 0.6, 90)]))
def ml_destroyer():
    ctrls = []
    for q in (0, 1):
        ctrls.append([V((12 * math.sin(math.pi * t) ** 0.6 + 0.8) * math.cos(q * math.pi + 2.5 * math.pi * t), -84 + 176 * t, (12 * math.sin(math.pi * t) ** 0.6 + 0.8) * math.sin(q * math.pi + 2.5 * math.pi * t)) for t in frange(0, 1, 11)])
    W = [(0, 2.5), (0.1, 7), (0.5, 12), (0.9, 7), (1, 4)]
    return molt_ship('molt_destroyer', 0.8, dict(strands=[dict(ctrl=ctrls[0], W=W, Hk=0.92, n=14, rings=34, tw=5), dict(ctrl=ctrls[1], W=W, Hk=0.92, n=14, rings=34, tw=5)],
        thorns=(32, 5, 22, 1.8), ram=(V(0, -84, 0), V(0, -128, 0), 8.5), siphon=(V(0, 94, 0), V(0, 1, 0), 5), tendrils=(4, 22, 36, 2.2),
        parts=[('siphon',), ('at', V(0, -10, 0)), (0, 0.35, 0), (1, 0.35, 180), (0, 0.62, 90), (1, 0.62, 270)]))
def ml_cruiser():
    S = lambda x, y, z: V(x, y, z)
    return molt_ship('molt_cruiser', 1.0, dict(strands=[dict(ctrl=[S(0, -150, 0), S(2, -80, 3), S(-3, 0, 0), S(2, 70, -3), S(0, 140, 0)], W=[(0, 0.05), (0.07, 7), (0.4, 27), (0.75, 21), (0.95, 10), (1, 8)], Hk=0.9, n=18, rings=34, tw=7)],
        thorns=(44, 6, 30, 2.2), growth=[(0, 0.45, 0.68, 180, 4)], ram=(S(0, -148, 0), S(0, -196, 0), 6), siphon=(S(0, 141.5, 0), V(0, 1, 0), 6.5), tendrils=(5, 28, 48, 2.8),
        parts=[('siphon',), ('at', S(0, -10, 0)), (0, 0.3, 90), (0, 0.3, 270), (0, 0.42, 0), (0, 0.3, 180), (0, 0.22, 45), (0, 0.7, 315), (0, 0.7, 135), (0, 0.56, 180)]))
def ml_pod():
    """(GC 0.99.9) the Molt's brood pod, a hive's defence: a fat grown pod wrapped in thorns, brood sacs swelling on it, a brood
    mouth on top that lets out boarders, a spine pit on its flank, a spine cluster under it, tendrils hanging; it breathes smoke
    from a siphon that only holds it where it is."""
    S = lambda x, y, z: V(x, y, z)
    return molt_ship('molt_pod', 0.42, dict(strands=[dict(ctrl=[S(0, -22, 0), S(1, -8, 2), S(-1, 8, -2), S(0, 22, 0)], W=[(0, 0.05), (0.15, 12), (0.5, 20), (0.85, 14), (1, 4)], Hk=0.95, n=16, rings=20, tw=3)],
        thorns=(30, 4, 12, 1.2), growth=[(0, 0.35, 0.7, 200, 2)], ram=(S(0, -21, 0), S(0, -26, 0), 2.0), siphon=(S(0, 22.5, 0), V(0, 1, 0), 2.6), tendrils=(4, 10, 18, 1.0),
        parts=[(0, 0.5, 90), (0, 0.4, 0), (0, 0.55, 270)]))
def ml_carrier():
    S = lambda x, y, z: V(x, y, z)
    return molt_ship('molt_carrier', 1.0, dict(strands=[dict(ctrl=[S(0, -150, 0), S(0, -70, 4), S(0, 20, 0), S(0, 100, -4), S(0, 150, 0)], W=[(0, 0.05), (0.08, 14), (0.45, 50), (0.8, 42), (0.96, 16), (1, 12)], Hk=0.88, n=18, rings=34, tw=5)],
        thorns=(26, 5, 18, 2.0), ram=(S(0, -148, 0), S(0, -168, 0), 6), siphon=(S(0, 151.5, 0), V(0, 1, 0), 10), tendrils=(6, 30, 50, 3.2),
        parts=[('siphon',), (0, 0.38, 270), (0, 0.6, 210), (0, 0.6, 330), (0, 0.25, 90), (0, 0.3, 30), (0, 0.62, 120), (0, 0.62, 60), ('at', S(0, 0, 0))]))
def c_ml_tick():
    """The Molt's boarder: a lumpy pod, four hooked legs to latch on, a few spines, a little siphon."""
    sh = _Craft('sp_molt_tick', 0.12)
    ellipsoid(sh.sb, V(0, 0, 0), 4.2, 3.0, 2.4, ML['chitin'], nl=8, nr=10, disp=ml_disp(0.12, 3, 0.12, 0.3), matf=lambda i, j, t: ML['flesh'] if math.sin(TAU * (j + 0.5) / 10) < -0.4 else ML['chitin'])
    for sx in (1, -1):
        for fy in (-1.6, 1.2):
            b = V(sx * 2.2, fy, -1.0); tube(sh.sb, along([b, b + V(sx * 2.2, -1.2, -1.2), b + V(sx * 2.4, -3.4, -2.4), b + V(sx * 1.4, -4.6, -2.8)], frange(0, 1, 6)), lambda t: 0.45 * (1 - 0.8 * t), ML['bone'], sides=5)
    for k in range(4): ml_spine(sh, V(-1.2 + k * 0.8, -0.8 + k * 0.9, 2.0), V(0, 0.3, 1), 2.4, 0.35, rings=4, seed=k)
    for sx in (1, -1): octa(sh.lt, V(sx * 1.5, -3.4, 0.7), 0.35, ML['bio2'])
    disc(sh.lt, V(0, 4.25, 0), V(0, 1, 0), 0.9, 8, ML['vent'])
    sh.done()

# ================================================================ THE STATIONS (config.js STATIONS)
def octagon(r, rz=None): rz = r if rz is None else rz; return [(r * math.cos(TAU * k / 8 + TAU / 16), rz * math.sin(TAU * k / 8 + TAU / 16)) for k in range(8)]
def tl_arc(sh, C, d, e, R_, th, w, h, n, seed):
    """A crescent round C, its back toward the station's middle, horns out along d; the concave edge the shield, the other a radiator."""
    C, d, e = Vector(C), Vector(d), Vector(e); s = sh.s
    pts = [C - d * R_ * math.cos(a) + e * R_ * math.sin(a) for a in frange(-th, th, n)]
    T, U = frames(pts); mi = len(pts) // 2; conc_plus = U[mi].cross(T[mi]).dot(d) > 0
    rad_j = (3, 4) if conc_plus else (0, 7); sh_j = 0 if conc_plus else 4; base = tl_faces(seed)
    def cmat(i, j, t): return TL['rad'] if j in rad_j and 0.14 < t < 0.86 and i % 2 == 0 else base(i, j, t)
    cr = tl_hull(sh, pts, lambda t: w * math.sin(math.pi * t) ** 0.75 + 0.05 * s, lambda t: h * math.sin(math.pi * t) ** 0.85 + 0.05 * s, seed, k=0.5, kz=0.75, matf=cmat)
    m = len(cr.rings); tl_edge(sh, cr, sh_j, 2, m - 3)
    for e_ in (0, m - 1): octa(sh.lt, cr.centres[e_] - cr.T[e_] * (1.0 if e_ == 0 else -1.0) * 1.2 * s, 2.0 * s, TL['beam'])
    for f in (0.3, 0.7): tl_collar(sh, cr, int((m - 1) * f))
    return cr
def tl_station():
    """The Talon's spire: an old empire's octagonal tower standing up through three crescents, horns out; a shield crown on each
    crescent, beam turrets above and below them, point-defence nodes at their horns, a raider bay in the tower, thrusters that
    hold it where it is (no drive: it goes nowhere)."""
    sh = Ship('talon_station'); s = 1.0; sh.s = s; sd = 41
    rf = lambda t: pw(t, [(0, 7), (0.08, 15), (0.5, 19), (0.92, 13), (1, 6)])
    sp = Sweep(sh.sb, [V(0, 0, z) for z in frange(-72, 72, 13)], lambda i, t: octagon(rf(t)), lambda i, j, t: tl_faces(sd)(i, j, t) if j % 2 else TL['bronze_d'])
    seams(sh.sb, sp.all_faces(), 0.28, -0.18, TL['seam']); tl_repairs(sh, sp, 10, sd + 1)
    for zc in (-54, -27, 0, 27, 54):
        r0 = rf((zc + 72) / 144.0)
        Sweep(sh.sb, [V(0, 0, zc - 3.2), V(0, 0, zc - 1.5), V(0, 0, zc + 1.5), V(0, 0, zc + 3.2)], lambda i, t, r0=r0: octagon(r0 * (1.0 if i in (0, 3) else 1.28)),
              lambda i, j, t: TL['bronze_hi'] if i == 1 else TL['bronze_d'], caps=(False, False))
    nd = Sweep(sh.sb, [V(0, 0, z) for z in frange(72, 120, 8)], lambda i, t: octagon(pw(t, [(0, 6), (0.2, 4.5), (1, 0.05)])), tl_faces(sd + 2))
    for j in (0, 2, 4, 6): tl_edge(sh, nd, j, 1, 6, r=0.35)
    octa(sh.lt, V(0, 0, 121.5), 2.6, TL['beam'])
    Sweep(sh.sb, [V(0, 0, z) for z in frange(-72, -98, 6)], lambda i, t: octagon(pw(t, [(0, 6), (1, 0.05)])), tl_faces(sd + 3))
    for zc in (-62, 62):     # station-keeping thrusters, four a ring
        for k in range(4):
            a = TAU * k / 4; dd = V(math.cos(a), math.sin(a), 0); p = V(0, 0, zc) + dd * (rf((zc + 72) / 144.0) * 0.92)
            nozzle(sh.dt, p, dd, 1.0, 1.6, 2.6, TL['bronze_d'], TL['bronze_hi'], TL['eng'], sides=8)
    cres = []
    for k in range(3):
        f_ = TAU * k / 3; d = V(math.sin(f_), -math.cos(f_), 0); e = V(-d.y, d.x, 0)
        cres.append(tl_arc(sh, d * (52 + 17), d, e, 52, 2.25, 17, 6.5, 23, sd + 10 * k))
        tl_hull(sh, [d * 6, d * 15, d * 24], lambda t: 7.0, lambda t: 9.0, sd + 50 + k, seam=False)
        tl_repairs(sh, cres[-1], 6, sd + 60 + k, (3, 19))
    sh.put(0, V(0, 0, 25), V(0, 0, 1))
    for k in range(3):
        p, n = cres[k].at(cres[k].ring_at(0.5 + (0.12 if k else 0.0)), 2); tl_crown(sh, p, n, 6.0); sh.put(1 + k, p, V(0, 0, 1))
    for k in range(3):
        for q, (t, side) in enumerate(((0.28, 2), (0.72, 6))):
            p, n = cres[k].at(cres[k].ring_at(t), side); tl_socket(sh, p, n, 4.6); sh.put(4 + k * 2 + q, p, axis_up(n))
    for q, (k, t) in enumerate(((0, 0.1), (0, 0.9), (1, 0.9), (2, 0.1))):
        p, n = cres[k].at(cres[k].ring_at(t), 2); tl_socket(sh, p, n, 1.9); sh.put(10 + q, p, axis_up(n))
    i_ = sp.ring_at((40 + 72) / 144.0); p, n, al = sp.facet(i_, 7); tl_hangar(sh, p, n, al, 9, 6); sh.put(14, p, axis_up(n))
    sh.put(15, V(0, 0, -30), V(0, 0, 1))
    return finish(sh)
def ml_station():
    """The Molt's hive: a great thorny heart standing up, four twisted stalks round it like a crown, brood sacs at its base, spine
    launchers and spine clusters all over, siphons round its base that hold it where it is, a second heart below, tendrils hanging."""
    sh = Ship('molt_station'); s = 1.0; sh.s = s; rnd = random.Random(77)
    heart = ml_strand(sh, along([V(0, 0, -92), V(3, 2, -30), V(-2, -1, 30), V(0, 0, 100)], frange(0, 1, 26)), lambda t: pw(t, [(0, 5), (0.12, 30), (0.45, 46), (0.8, 32), (1, 6)]), 1.0, 16, 4, 311)
    bodies = [heart]
    for k in range(4):
        f_ = TAU * k / 4 + TAU / 8; dd = V(math.cos(f_), math.sin(f_), 0)
        ctrl = [dd * 26 + V(0, 0, -34), dd * 58 + V(0, 0, -6), dd * 80 + V(0, 0, 34), dd * 86 + V(0, 0, 80), dd * 80 + V(0, 0, 112)]
        bodies.append(ml_strand(sh, along(ctrl, frange(0, 1, 16)), lambda t: pw(t, [(0, 13), (0.4, 11), (0.85, 5), (1, 0.05)]), 1.0, 10, 3, 400 + k))
    for k in range(40):
        b = bodies[0] if k % 5 < 3 else bodies[1 + k % 4]; m = len(b.rings); n = len(b.rings[0])
        p, nn, al = b.facet(rnd.randint(int(m * 0.12), int(m * 0.86)), rnd.randrange(n))
        ml_spine(sh, p, nn, rnd.uniform(8, 34), rnd.uniform(1.8, 3.0), back=V(0, 0, -1), bend=0.4, seed=rnd.randint(1, 99999))
    def place(b, t, ang): n = len(b.rings[0]); return b.at(b.ring_at(t), (ang / 360.0 * n) % n)
    sh.put(0, V(0, 0, 10), V(0, 0, 1))
    for q, (t, ang) in enumerate(((0.45, 0), (0.45, 90), (0.45, 270), (0.45, 180), (0.7, 45), (0.7, 225), (0.92, 0))):
        p, nn = place(heart, t, ang); ml_pore(sh, p, nn, 5.0, 900 + q); sh.put(1 + q, p, axis_up(nn))
    for q, ang in enumerate((45, 135, 225, 315)):
        p, nn = place(heart, 0.62, ang); ml_flak(sh, p, nn, 3.4, 950 + q); sh.put(8 + q, p, axis_up(nn))
    for q, ang in enumerate((0, 120, 240)):
        p, nn = place(heart, 0.17, ang); ml_brood(sh, p, nn, 22, 970 + q, count=5); sh.put(12 + q, p, axis_up(nn))
    base = V(0, 0, -100); ml_sac(sh, base, V(0, 0, -1), 22, 20, 18, 990, glow=True, axis=V(1, 0, 0)); sh.put(15, base, V(0, 0, -1))
    for ang in (45, 135, 225, 315):
        p, nn = place(heart, 0.07, ang); ml_siphon(sh, p + nn * 2.0, nn, 5.0)
    for k in range(8):
        a = TAU * k / 8 + rnd.uniform(-0.2, 0.2); dd = V(math.cos(a), math.sin(a), 0); b0 = base + dd * 14 - V(0, 0, 6); ln = rnd.uniform(40, 75)
        pts = along([b0, b0 + dd * 6 + V(0, 0, -ln * 0.35), b0 + dd * rnd.uniform(4, 14) + V(rnd.uniform(-6, 6), rnd.uniform(-6, 6), -ln * 0.7), b0 + dd * rnd.uniform(0, 12) + V(rnd.uniform(-9, 9), rnd.uniform(-9, 9), -ln)], frange(0, 1, 10))
        tube(sh.sb, pts, lambda t: 3.0 * (1 - t * 0.9), None, sides=6, matf=lambda i, j, t: ML['flesh'] if j % 6 else ML['flesh_d'])
    lo = V(1e9, 1e9, 1e9); hi = V(-1e9, -1e9, -1e9)
    for p in [q for b in bodies for ring in b.rings for q in ring] + [base - V(0, 0, 18)]:
        for q in range(3): lo[q] = min(lo[q], p[q]); hi[q] = max(hi[q], p[q])
    return finish(sh, core=(lo, hi))

ENEMY_TURRETS = [('sp_talon_turret', t_tl_beam), ('sp_talon_pd', t_tl_pd)]
ENEMY_CRAFTS = [('sp_talon_raider', c_tl_raider), ('sp_molt_tick', c_ml_tick)]
ENEMY_SHIPS = [('talon_corvette', tl_corvette), ('talon_frigate', tl_frigate), ('talon_destroyer', tl_destroyer), ('talon_cruiser', tl_cruiser), ('talon_carrier', tl_carrier),
               ('molt_corvette', ml_corvette), ('molt_frigate', ml_frigate), ('molt_destroyer', ml_destroyer), ('molt_cruiser', ml_cruiser), ('molt_carrier', ml_carrier),
               ('talon_pylon', tl_pylon), ('molt_pod', ml_pod)]     # (GC 0.99.9) the stations' defences
ENEMY_STATIONS = [('talon_station', tl_station), ('molt_station', ml_station)]

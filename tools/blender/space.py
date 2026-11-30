# THE SPACE BATTLE'S SHIPS (GC 0.99, docs/SPACE.md): every ship, craft and turret of the fleet battle, built to the sizes and
# part positions in js/space/config.js. Run headless (it never opens or touches a scene of yours):
#   "E:\SteamLibrary\steamapps\common\Blender\blender.exe" -b --factory-startup --python tools/blender/space.py
#   after a  --  :  --renders <folder>  where the review pictures go (default ROOT/renders/space);  --only a,b  just those models
#                   (sp_ names; the others keep their entries in sp_parts.json);  --norender  no pictures;  --markers  a dot on every part
# It execs the kit next to it (tools/blender/gc_kit.py, whose ROOT, ~/Documents/GalacticCommandAssets, holds export/ and renders/;
# if that folder is missing the script works in tools/blender/_space_build instead), reads config.js for each ship's L, W, H, parts
# and guns, builds every model, writes ROOT/export/sp_<key>.json, copies each into assets/models/ and writes assets/models/sp_parts.json,
# then saves ROOT/space.blend (all of them side by side, for work by hand). The models are not listed in assets/models/index.json:
# the space battle loads its own.
#
# THE FRAME (config.js): Blender metres, bow to -Y, up +Z, the origin in the middle of the ship's L x W x H box. A part at (f, r, u)
# is at x = -r W/2, y = -f L/2, z = u H/2 (starboard, r = +1, is -X: the ship's right as it faces -Y). The export turns it for the
# game (x, z, -y): Y up and the bow to +Z, starboard still -X. sp_parts.json gives every part in both.
# TURRETS are separate models, one frame each: the pivot at the origin (the middle of the turret's foot, where it sits on its
# barbette), barrels to -Y, up +Z. The hulls carry only the barbette. sp_parts.json says, for every turret and point-defence part,
# which model sits there, where its origin goes and which way its up points (a belly turret hangs upside down, a casemate one lies
# on its side; at rest its barrels point to the bow).
#
# THE LOOK: sci-fi realism, hard surface, believable at their size. The Federation: dark gunmetal hulls in angular plates over darker
# seams, pale panels, cyan running lights, windows as rows of small lights, docking and navigation lights, a little hazard yellow,
# engines glowing cyan-white. The Foundry: red-iron brutalist slabs, rivet rows, furnace-orange vents and engines, amber lamps.
# Every light's material name matches both js/surface.js kindOf (glow, _lit, hot, lamp: no surface detail) and js/space/view.js
# GLOW_RE (glow, lamp, window, engine, vent, furnace: drawn glowing): sp_*_glow, *_window_lit, *_engine_hot, *_lamp*, *_vent_hot,
# *_furnace_hot. Glass (the shield dome, canopies) is *_glass: no surface detail, lit as it is. Every other name is painted metal.
# LOD: every file carries `lod`, the same model without its plating, windows, lights and small detail, its hull in the plates' own
# colours so it reads the same from afar.
import bpy, bmesh, math, os, sys, json, shutil, re, time
from mathutils import Vector, Matrix

# ---------------------------------------------------------------- where things are
try: HERE = os.path.dirname(os.path.abspath(__file__))
except NameError: HERE = None
if not HERE or not os.path.exists(os.path.join(HERE, 'gc_kit.py')):
    for _i, _a in enumerate(sys.argv):
        if _a == '--python' and _i + 1 < len(sys.argv): HERE = os.path.dirname(os.path.abspath(sys.argv[_i + 1]))
if not HERE or not os.path.exists(os.path.join(HERE, 'gc_kit.py')):
    HERE = os.path.join(os.path.expanduser('~'), 'Documents', 'orbital-fury-galactic-command', 'tools', 'blender')
REPO = os.path.dirname(os.path.dirname(HERE))
exec(open(os.path.join(HERE, 'gc_kit.py')).read())     # the kit: wipe, coll, mat, _pack, _full, ROOT ...
if not os.path.isdir(ROOT): ROOT = os.path.join(HERE, '_space_build')
OUT_DIR = os.path.join(ROOT, 'export'); MODELS = os.path.join(REPO, 'assets', 'models'); CONFIG = os.path.join(REPO, 'js', 'space', 'config.js')
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def _arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS and ARGS.index(name) + 1 < len(ARGS) else default
RENDERS = _arg('--renders', os.path.join(ROOT, 'renders', 'space'))
ONLY = set(filter(None, (_arg('--only', '') or '').split(',')))
NORENDER = '--norender' in ARGS; MARKERS = '--markers' in ARGS; LODVIEW = '--lodview' in ARGS
for _d in (OUT_DIR, RENDERS): os.makedirs(_d, exist_ok=True)
R = math.radians; TAU = math.pi * 2
def V(*a): return Vector(a)

# ---------------------------------------------------------------- config.js: sizes, parts, guns
def read_config(path):
    src = open(path, encoding='utf-8').read()
    ships_src = src[src.index('export const SHIPS'):src.index('export const CRAFT')]
    craft_src = src[src.index('export const CRAFT'):src.index('export const ABILITIES')]
    ships = {}
    heads = list(re.finditer(r"(\w+):\s*\{\s*faction:\s*'(\w+)',\s*cls:\s*'(\w+)'", ships_src))
    for j, m in enumerate(heads):
        body = ships_src[m.end():heads[j + 1].start() if j + 1 < len(heads) else len(ships_src)]
        L, W, H = (float(re.search(r'\b%s:\s*([\d.]+)' % k, body).group(1)) for k in ('L', 'W', 'H'))
        guns = [(g, int(i)) for g, i in re.findall(r"\['(\w+)',\s*(-?\d+)\]", body[body.index('guns:'):body.index('parts:')])]
        parts = [dict(kind=k, f=float(f), r=float(r), u=float(u)) for k, _hp, f, r, u in
                 re.findall(r"P\('(\w+)',\s*([\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\)", body)]
        ships[m.group(1)] = dict(key=m.group(1), faction=m.group(2), cls=m.group(3), L=L, W=W, H=H, guns=guns, parts=parts)
    craft = {k: dict(key=k, faction=fa, L=float(l)) for k, fa, l in re.findall(r"(\w+):\s*\{\s*faction:\s*'(\w+)',\s*name:\s*'[^']*',\s*n:\s*\d+,\s*L:\s*([\d.]+)", craft_src)}
    return ships, craft
SHIPS, CRAFT = read_config(CONFIG)
assert len(SHIPS) == 11 and len(CRAFT) == 3, (len(SHIPS), len(CRAFT))
def P(S, f, r, u): return V(-r * S['W'] / 2, -f * S['L'] / 2, u * S['H'] / 2)
def PP(S, i): p = S['parts'][i]; return P(S, p['f'], p['r'], p['u'])

# ---------------------------------------------------------------- materials (the kit's mat(): name, colour, emission, roughness, metal)
wipe()
F = dict(     # the Federation (fleet.py's field kit, at ship scale)
    armor=mat('sp_fed_armor', '#434b53', rough=0.5, metal=0.55), armor_m=mat('sp_fed_armor_m', '#57606a', rough=0.5, metal=0.5),
    armor_d=mat('sp_fed_armor_d', '#2c3238', rough=0.55, metal=0.5), seam=mat('sp_fed_seam', '#17191c', rough=0.7, metal=0.3),
    plate=mat('sp_fed_plate', '#6e777f', rough=0.5, metal=0.4), pale=mat('sp_fed_pale', '#a1aab0', rough=0.55, metal=0.2),
    black=mat('sp_fed_black', '#121518', rough=0.7, metal=0.2), steel=mat('sp_fed_steel', '#878f96', rough=0.4, metal=0.7),
    hazard=mat('sp_fed_hazard', '#e8b72a', rough=0.6), bay=mat('sp_fed_bay', '#1b2024', rough=0.8, metal=0.2),
    glow=mat('sp_fed_glow', '#7fe9e0', emit=3.0), win=mat('sp_fed_window_lit', '#c4eefa', emit=2.0), eng=mat('sp_fed_engine_hot', '#b4f6ff', emit=6.0),
    red=mat('sp_fed_lamp_red', '#ff4a3a', emit=4.0), green=mat('sp_fed_lamp_green', '#4aff8a', emit=4.0), lamp=mat('sp_fed_lamp', '#fff4dc', emit=4.0),
    baylit=mat('sp_fed_bay_lamp', '#ffe2a8', emit=2.5), shield=mat('sp_fed_shield_glass', '#58c8d8', emit=0.8, rough=0.15, metal=0.1),
    canopy=mat('sp_fed_canopy_glass', '#1d3c4c', emit=0.3, rough=0.1))
D = dict(     # the Foundry (craft.py's drop_foundry, at ship scale)
    iron=mat('sp_fd_iron', '#6e2921', rough=0.6, metal=0.35), iron_hi=mat('sp_fd_iron_hi', '#87352a', rough=0.6, metal=0.35),
    iron_d=mat('sp_fd_iron_d', '#50201b', rough=0.65, metal=0.35), dark=mat('sp_fd_dark', '#2a1512', rough=0.7, metal=0.4),
    seam=mat('sp_fd_seam', '#1c0f0d', rough=0.8, metal=0.3), steel=mat('sp_fd_steel', '#6e6e74', rough=0.45, metal=0.6),
    black=mat('sp_fd_black', '#17171b', rough=0.7, metal=0.3), rivet=mat('sp_fd_rivet', '#b56a52', rough=0.5, metal=0.5),
    grille=mat('sp_fd_grille', '#0e0807', rough=0.9), bay=mat('sp_fd_bay', '#160b09', rough=0.9),
    vent=mat('sp_fd_vent_hot', '#ff6a1e', emit=4.0), amber=mat('sp_fd_amber_lamp', '#ffb040', emit=3.0), eng=mat('sp_fd_engine_hot', '#ffa040', emit=6.0),
    hot=mat('sp_fd_furnace_hot', '#ff4a2a', emit=4.0), lamp=mat('sp_fd_lamp', '#ffe0b0', emit=4.0))
PDM = dict(   # the shared point-defence mount (neutral steel: the game may remap sp_pd_armor to a side's colour)
    armor=mat('sp_pd_armor', '#4a4f55', rough=0.5, metal=0.55), dark=mat('sp_pd_dark', '#25292d', rough=0.55, metal=0.5),
    black=mat('sp_pd_black', '#121416', rough=0.7, metal=0.3), steel=mat('sp_pd_steel', '#8a9097', rough=0.4, metal=0.7),
    lens=mat('sp_pd_lens_lamp', '#ff5040', emit=3.0), hazard=mat('sp_pd_hazard', '#e8b72a', rough=0.6))
MARK = mat('zz_marker_lit', '#ff00ff', emit=5.0)

# ---------------------------------------------------------------- building faces one by one, each turned outward
CUR = None
class MB:
    """A mesh built face by face. Every face is turned outward explicitly (out: the way it faces; inside: a point behind it; toward:
    a point in front of it), so open pieces (plates, decals, bays) face the right way: the game draws one side only and lights each
    triangle by its winding."""
    def __init__(self, name, detail=False, only=None):
        self.name = name; self.bm = bmesh.new(); self.mats = []; self.detail = detail; self.only = only
    def mi(self, m):
        if m not in self.mats: self.mats.append(m)
        return self.mats.index(m)
    def vert(self, p): return self.bm.verts.new(Vector(p))
    def face(self, pts, m, out=None, inside=None, toward=None):
        vs = [p if isinstance(p, bmesh.types.BMVert) else self.bm.verts.new(Vector(p)) for p in pts]
        try: f = self.bm.faces.new(vs)
        except ValueError: return None
        f.material_index = self.mi(m); f.normal_update()
        if f.normal.length < 1e-9: return f
        c = f.calc_center_median()
        if out is not None:
            if f.normal.dot(Vector(out)) < 0: f.normal_flip()
        elif inside is not None:
            if (c - Vector(inside)).dot(f.normal) < 0: f.normal_flip()
        elif toward is not None:
            if (Vector(toward) - c).dot(f.normal) < 0: f.normal_flip()
        return f
    def done(self):
        if not self.bm.faces: self.bm.free(); return None
        me = bpy.data.meshes.new(self.name); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(m)
        o = bpy.data.objects.new(self.name, me); CUR.objects.link(o)
        if self.detail: o['detail'] = 1
        if self.only: o['only'] = self.only
        return o
def frame_of(n, t=None):
    """Two directions square to n: t (as near the given one as can be) and s = n x t."""
    n = Vector(n).normalized()
    if t is None: t = V(0, 1, 0) if abs(n.y) < 0.9 else V(1, 0, 0)
    t = Vector(t); t = t - n * t.dot(n)
    if t.length < 1e-6: t = V(1, 0, 0) - n * n.x
    t.normalize(); return n, t, n.cross(t)
def decal(mb, c, n, t, a, b, m, lift=0.04):
    """A flat quad 2a by 2b on a surface facing n (a along t), a little proud of it."""
    n, t, s = frame_of(n, t); c = Vector(c) + n * lift
    mb.face([c - t * a - s * b, c + t * a - s * b, c + t * a + s * b, c - t * a + s * b], m, out=n)
def stripes(mb, c, n, t, a, b, count, mats, lift=0.04):
    """A band 2a long (along t) and 2b wide, in count slanted stripes by turns (hazard yellow and black)."""
    n, t, s = frame_of(n, t); c = Vector(c) + n * lift; w = 2 * a / count; k = min(b, w) * 0.8
    for i in range(count):
        x0 = -a + w * i; x1 = x0 + w
        mb.face([c + t * x0 - s * b, c + t * x1 - s * b, c + t * min(a, x1 + k) + s * b, c + t * min(a, x0 + k) + s * b], mats[i % len(mats)], out=n)
def prism(mb, base, n, h, m, m_side=None, bottom=False):
    """A plate: the convex polygon base (on a surface) raised h along n; its sides, and its underside if bottom."""
    n = Vector(n).normalized(); B = [Vector(p) for p in base]; T = [p + n * h for p in B]
    c = sum(B, Vector()) / len(B) + n * (h / 2)
    mb.face(T, m, out=n)
    if bottom: mb.face(B, m_side or m, out=-n)
    for i in range(len(B)):
        j = (i + 1) % len(B); mb.face([B[i], B[j], T[j], T[i]], m_side or m, inside=c)
def ext_xz(mb, poly, y0, y1, m, mcap=None):
    """A convex section in X, Z (a list of (x, z)) run along Y from y0 to y1: a slab, a pod, a wall."""
    prism(mb, [V(x, y0, z) for x, z in poly], (0, 1, 0), y1 - y0, mcap or m, m_side=m, bottom=True)
def ext_yz(mb, poly, x0, x1, m, mcap=None):
    """A convex section in Y, Z run along X from x0 to x1."""
    prism(mb, [V(x0, y, z) for y, z in poly], (1, 0, 0), x1 - x0, mcap or m, m_side=m, bottom=True)
def obox(mb, c, size, m, rot=None, mtop=None, taper=1.0, axes=None):
    """A box (12 triangles) centred at c; rot (x, y, z radians) or axes (three unit vectors); taper narrows its top; mtop: its top's material."""
    if axes is None:
        M = (Matrix.Rotation(rot[2], 3, 'Z') @ Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X')) if rot else Matrix.Identity(3)
        ax, ay, az = M.col[0], M.col[1], M.col[2]
    else: ax, ay, az = (Vector(a) for a in axes)
    c = Vector(c); hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2; P_ = {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                k = taper if sz > 0 else 1.0
                P_[(sx, sy, sz)] = mb.vert(c + ax * sx * hx * k + ay * sy * hy * k + az * sz * hz)
    q = lambda a, b, cc, d: [P_[a], P_[b], P_[cc], P_[d]]
    mb.face(q((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)), mtop or m, inside=c)
    mb.face(q((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1)), m, inside=c)
    mb.face(q((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)), m, inside=c)
    mb.face(q((-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1)), m, inside=c)
    mb.face(q((-1, -1, -1), (-1, 1, -1), (-1, 1, 1), (-1, -1, 1)), m, inside=c)
    mb.face(q((1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)), m, inside=c)
def bar(mb, a, b, w, h, m, up=V(0, 0, 1)):
    """A thin box from a to b, w wide and h deep (along up)."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; ay = d / L
    az = Vector(up); az = az - ay * az.dot(ay)
    if az.length < 1e-6: az = V(1, 0, 0) - ay * ay.x
    az.normalize(); ax = ay.cross(az)
    obox(mb, (a + b) / 2, (w, L, h), m, axes=(ax, ay, az))
def ring_pts(c, axis, r, n, roll=0.0):
    axis = Vector(axis).normalized(); u = axis.cross(V(0, 0, 1))
    if u.length < 1e-3: u = axis.cross(V(1, 0, 0))
    u.normalize(); w = axis.cross(u)
    return [Vector(c) + (u * math.cos(roll + TAU * k / n) + w * math.sin(roll + TAU * k / n)) * r for k in range(n)]
def ocyl(mb, a, b, r, m, sides=12, r2=None, caps=(True, True), mcap=None, roll=None):
    """A round bar from a to b (radius r, r2 at b); caps at a and b."""
    a, b = Vector(a), Vector(b); ax = (b - a).normalized(); roll = math.pi / sides if roll is None else roll
    A = [mb.vert(p) for p in ring_pts(a, ax, r, sides, roll)]; B = [mb.vert(p) for p in ring_pts(b, ax, r if r2 is None else r2, sides, roll)]
    for k in range(sides):
        k2 = (k + 1) % sides; fc = (A[k].co + A[k2].co + B[k].co + B[k2].co) / 4
        mb.face([A[k], A[k2], B[k2], B[k]], m, inside=a + ax * (fc - a).dot(ax))
    if caps[0]: mb.face(A, mcap or m, out=-ax)
    if caps[1]: mb.face(B, mcap or m, out=ax)
def band(mb, c, axis, r, h, n, mats, roll=0.0, r2=None):
    """A ring of n quads round an axis (no caps): a painted band; mats by turns (hazard stripes)."""
    axis = Vector(axis).normalized(); A = ring_pts(c, axis, r, n, roll); B = ring_pts(Vector(c) + axis * h, axis, r2 or r, n, roll)
    for k in range(n):
        k2 = (k + 1) % n; mb.face([A[k], A[k2], B[k2], B[k]], mats[k % len(mats)], inside=Vector(c) + axis * (h / 2))
def annulus(mb, c, axis, r0, r1, n, mats, lift=0.03):
    """A flat ring facing along axis, in n pieces (mats by turns)."""
    axis = Vector(axis).normalized(); c = Vector(c) + axis * lift; A = ring_pts(c, axis, r0, n); B = ring_pts(c, axis, r1, n)
    for k in range(n):
        k2 = (k + 1) % n; mb.face([A[k], A[k2], B[k2], B[k]], mats[k % len(mats)], out=axis)
def disc(mb, c, axis, r, n, m, lift=0.03):
    axis = Vector(axis).normalized(); mb.face(ring_pts(Vector(c) + axis * lift, axis, r, n), m, out=axis)
def octa(mb, c, r, m):
    """A small light: an octahedron (8 triangles)."""
    c = Vector(c); X, Y, Z = V(r, 0, 0), V(0, r, 0), V(0, 0, r)
    for sx in (X, -X):
        for sy in (Y, -Y):
            for sz in (Z, -Z): mb.face([c + sx, c + sy, c + sz], m, inside=c)
def nozzle(mb, c, axis, r0, r1, L, m_out, m_lip, m_glow, sides=12, square=False):
    """An engine bell from c (where it meets the hull) out along axis: its outside, a lip, the inside wall and the glowing throat."""
    axis = Vector(axis).normalized(); c = Vector(c); e = c + axis * L; dep = c + axis * (L * 0.3)
    roll = math.pi / 4 if square else math.pi / sides
    R0 = ring_pts(c, axis, r0, sides, roll); R1 = ring_pts(e, axis, r1, sides, roll); R2 = ring_pts(e, axis, r1 * 0.84, sides, roll); R3 = ring_pts(dep, axis, r1 * 0.72, sides, roll)
    for k in range(sides):
        k2 = (k + 1) % sides
        mb.face([R0[k], R0[k2], R1[k2], R1[k]], m_out, inside=c + axis * (L / 2))
        mb.face([R1[k], R1[k2], R2[k2], R2[k]], m_lip, out=axis)
        fc = (R2[k] + R2[k2] + R3[k] + R3[k2]) / 4; mb.face([R2[k], R2[k2], R3[k2], R3[k]], m_out, toward=c + axis * (fc - c).dot(axis))
    mb.face(R3, m_glow, out=axis)
def barbette(mb, top, up, r, depth, m, rim=None, sides=16, rim_h=None, mtop=None):
    """The ring a turret sits on: a drum from inside the hull out to top (its outer face is where the turret's foot goes)."""
    up = Vector(up).normalized(); top = Vector(top)
    ocyl(mb, top - up * depth, top, r, m, sides=sides, caps=(False, True), mcap=mtop)
    if rim: band(mb, top - up * (rim_h or min(0.8, depth * 0.3)), up, r * 1.012, rim_h or min(0.8, depth * 0.3), sides, rim)
def rivets(mb, a, b, n, count, size, m, lift=0.05):
    a, b = Vector(a), Vector(b)
    for i in range(count): decal(mb, a.lerp(b, (i + 0.5) / count), n, b - a, size, size, m, lift)
def vent(mb, c, n, t, a, b, slats, m_frame, m_glow, lift=0.05):
    """A grille: a dark panel 2a by 2b with glowing slats across it."""
    decal(mb, c, n, t, a, b, m_frame, lift); n_, t_, s_ = frame_of(n, t)
    for i in range(slats): decal(mb, Vector(c) + s_ * (-b + 2 * b * (i + 0.5) / slats), n, t, a * 0.86, b / slats * 0.38, m_glow, lift + 0.03)
def windows(mb, a, b, n_, count, w, h, m, lift=0.05, skip=None):
    """A row of count lit windows from a to b on a face looking along n_ (each w along the row, h high)."""
    a, b = Vector(a), Vector(b)
    for i in range(count):
        c = a.lerp(b, (i + 0.5) / count)
        if skip and skip(c): continue
        decal(mb, c, n_, b - a, w / 2, h / 2, m, lift)

# ---------------------------------------------------------------- hulls: eight-cornered sections at stations along Y
def prof8(wd, zt, wm, zu, zl, wk, zb):
    """A hull's section: deck edge (wd, zt), the side from zu down to zl at wm, keel edge (wk, zb). Its edges, in order:
    0 upper chine (+X, port), 1 side +X, 2 lower chine +X, 3 keel, 4 lower chine -X, 5 side -X, 6 upper chine -X, 7 deck."""
    return [(wd, zt), (wm, zu), (wm, zl), (wk, zb), (-wk, zb), (-wm, zl), (-wm, zu), (-wd, zt)]
def ringY(y, pts, x0=0.0, z0=0.0): return [V(x0 + x, y, z0 + z) for (x, z) in pts]
def hull_rings(st, x0=0.0, z0=0.0): return [ringY(s[0], prof8(*s[1:]), x0, z0) for s in st]
def hull(mb, rings, emats, caps=(None, None)):
    """A closed hull over rings (each quad faces away from the middle of its two rings; the caps face out of the ends)."""
    VV = [[mb.vert(p) for p in rg] for rg in rings]; n = len(rings[0]); cen = [sum(rg, Vector()) / n for rg in rings]
    for i in range(len(rings) - 1):
        ci = (cen[i] + cen[i + 1]) / 2
        for k in range(n):
            k2 = (k + 1) % n; mb.face([VV[i][k], VV[i][k2], VV[i + 1][k2], VV[i + 1][k]], emats[k % len(emats)], inside=ci)
    if caps[0] is not None: mb.face(VV[0], caps[0], out=cen[0] - cen[1])
    if caps[1] is not None: mb.face(VV[-1], caps[1], out=cen[-1] - cen[-2])
def interp_st(st, y):
    """A hull's section at y (wd, zt, wm, zu, zl, wk, zb), from its stations."""
    if y <= st[0][0]: return st[0][1:]
    for a, b in zip(st, st[1:]):
        if a[0] <= y <= b[0]:
            t = (y - a[0]) / (b[0] - a[0]); return tuple(a[k] + (b[k] - a[k]) * t for k in range(1, 8))
    return st[-1][1:]
def sec(st, y, x0=0.0, z0=0.0): return [V(x0 + x, y, z0 + z) for (x, z) in prof8(*interp_st(st, y))]
def on_edge(st, k, u, y, x0=0.0, z0=0.0):
    """A point on hull edge k at y (u 0..1 across the edge) and the hull's outward normal there."""
    def pt(yy): s = sec(st, yy, x0, z0); return s[k].lerp(s[(k + 1) % 8], u), s
    p, s = pt(y); c = sum(s, Vector()) / 8; E = s[(k + 1) % 8] - s[k]
    pa, _ = pt(y - 0.5); pb, _ = pt(y + 0.5); T = pb - pa
    if T.length < 1e-6: T = V(0, 1, 0)
    n = E.cross(T)
    if n.length < 1e-9: n = p - c
    n.normalize()
    if n.dot(p - c) < 0: n = -n
    return p, n
def edge_windows(mb, st, k, u, y0, y1, step, w, h, m, lift=0.06, skip=None, x0=0.0, z0=0.0):
    """A row of lit windows along hull edge k at u, from y0 to y1, one every step."""
    cnt = max(1, int(round((y1 - y0) / step)))
    for i in range(cnt):
        y = y0 + (y1 - y0) * (i + 0.5) / cnt; p, n = on_edge(st, k, u, y, x0, z0)
        if skip and skip(p): continue
        decal(mb, p, n, (0, 1, 0), w / 2, h / 2, m, lift)
def edge_strip(mb, st, k, u, y0, y1, w, h, m, x0=0.0, z0=0.0, lift=0.0):
    """A light strip (or a rail) lying along hull edge k at u from y0 to y1, bent at the stations."""
    ys = [y0] + [s[0] for s in st if y0 < s[0] < y1] + [y1]
    for a, b in zip(ys, ys[1:]):
        pa, na = on_edge(st, k, u, a, x0, z0); pb, nb = on_edge(st, k, u, b, x0, z0); n = (na + nb).normalized()
        t = pb - pa; s_ = n.cross(t).normalized() * (w / 2); o = n * (h * 3 + lift)
        mb.face([pa - s_ + o, pb - s_ + o, pb + s_ + o, pa + s_ + o], m, out=n)
def quad_of(rings, i, k):
    n = len(rings[0]); A, B, C, D = rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]
    cen = (sum(rings[i], Vector()) + sum(rings[i + 1], Vector())) / (2 * n)
    nn = (B - A).cross(D - A)
    if nn.length < 1e-9: nn = (C - B).cross(A - B)
    nn.normalize()
    if nn.dot((A + B + C + D) / 4 - cen) < 0: nn = -nn
    return A, B, C, D, nn
def bil(A, B, C, D, u, v): return A * (1 - u) * (1 - v) + B * u * (1 - v) + C * u * v + D * (1 - u) * v
def plate4(mb, pts, n, h, m, sides=2):
    """One plate on a hull face: its top, and its two long sides (the ones along the hull; sides=4 for all four)."""
    T = [p + n * h for p in pts]; c = sum(pts, Vector()) / 4 + n * (h / 2)
    mb.face(T, m, out=n)
    for i, j in (((0, 3), (1, 2)) if sides == 2 else ((0, 1), (1, 2), (2, 3), (3, 0))):
        mb.face([pts[i], pts[j], T[j], T[i]], m, inside=c)
def plating(mb, rings, k, spans, pw, plen, gap, h, pick, inset=(0.0, 0.0, 0.0, 0.0), skip=None, riv=None, out=None, sides=2, jitter=0.4, hvar=0.5, holes=0.04):
    """Raised plates over hull edge k for the spans given, about pw across and plen along, gap (metres) between them, h proud (each a
    little more or less), their rows staggered. pick(i, a, b, nu, nv) gives each plate's material (None: none). inset (u0, u1, v0, v1):
    shares of the face left bare at its edges. skip(centre) -> True leaves a plate out; holes: the share left out anyway (a bare panel).
    riv (count, size, material): rivets along one long edge. out: the way the face looks, where the rings cannot tell (two-point rings)."""
    for i in spans:
        A, B, C, D, n = quad_of(rings, i, k)
        if out is not None and n.dot(Vector(out)) < 0: n = -n
        lu = max((B - A).length, (C - D).length, 1e-3); lv = max((D - A).length, (C - B).length, 1e-3)
        u0, u1, v0, v1 = inset[0], 1 - inset[1], inset[2], 1 - inset[3]
        nu = max(1, int(round(lu * (u1 - u0) / pw))); nv = max(1, int(round(lv * (v1 - v0) / plen))); gu, gv = gap / lu / 2, gap / lv / 2
        vs = [v0 + (v1 - v0) * b / nv for b in range(nv + 1)]
        for a in range(nu):
            vv = list(vs)
            for b in range(1, nv): vv[b] += (hsh(i, k, a % 2, b, 7) - 0.5) * jitter * (v1 - v0) / nv
            for b in range(nv):
                ua, ub = u0 + (u1 - u0) * a / nu + gu, u0 + (u1 - u0) * (a + 1) / nu - gu
                va, vb = vv[b] + gv, vv[b + 1] - gv
                if ub <= ua or vb <= va: continue
                pts = [bil(A, B, C, D, ua, va), bil(A, B, C, D, ub, va), bil(A, B, C, D, ub, vb), bil(A, B, C, D, ua, vb)]
                cc = sum(pts, Vector()) / 4
                if skip and skip(cc): continue
                if holes and hsh(i, k, a, b, 99) < holes: continue
                m = pick(i, a, b, nu, nv)
                if m is None: continue
                hh = h * (1 - hvar / 2 + hvar * hsh(i, a, b, k, 5)); plate4(mb, pts, n, hh, m, sides)
                if riv:
                    cnt, sz, rm = riv; p0, p1 = pts[0], pts[3]
                    q0, q1 = p0 + n * hh, p1 + n * hh; inw = (cc + n * hh - (q0 + q1) / 2).normalized()
                    for j in range(cnt): decal(mb, q0.lerp(q1, (j + 0.5) / cnt) + inw * sz * 2.5, n, q1 - q0, sz, sz, rm, 0.03)
def hsh(*a):
    x = 2166136261
    for v in a: x = ((x ^ (int(v) & 0xffffffff)) * 16777619) & 0xffffffff
    return x % 1000 / 1000.0
def chooser(main, accents=(), seed=0):
    """A plate's material: main, or now and then an accent ((material, share), ...), the same plate the same every run."""
    def pick(i, a, b, *_):
        x = hsh(i, a, b, seed); acc = 0.0
        for m, sh in accents:
            acc += sh
            if x < acc: return m
        return main
    return pick
def band_pick(centre, edge, accents=(), seed=0):
    """A deck's plates: the middle third of the columns in centre (a pale band down the deck, where it is wide enough), the rest in edge."""
    def pick(i, a, b, nu=1, nv=1):
        x = hsh(i, a, b, seed); acc = 0.0
        for m, sh in accents:
            acc += sh
            if x < acc: return m
        return centre if nu >= 3 and nu // 3 <= a < nu - nu // 3 else edge
    return pick
def far_box(c, half): c = Vector(c); return lambda p: all(abs(p[q] - c[q]) < half[q] for q in range(3))
def any_of(*fs): return lambda p: any(f(p) for f in fs if f)

# ---------------------------------------------------------------- one model: its collection, its parts, its export
BUILT = {}     # name -> {'coll', 'mounts', 'spec'}
def start(name):
    global CUR
    CUR = coll(name); return CUR
def bbox_of(colls):
    lo = V(1e9, 1e9, 1e9); hi = V(-1e9, -1e9, -1e9)
    for c in colls:
        for o in c.all_objects:
            if o.type != 'MESH' or o.get('only') == 'lod' or o.name.startswith('zz_'): continue
            M = o.matrix_world
            for v in o.data.vertices:
                p = M @ v.co
                for q in range(3): lo[q] = min(lo[q], p[q]); hi[q] = max(hi[q], p[q])
    return lo, hi
def sp_export(name, c):
    """Writes ROOT/export/<name>.json in the kit's format (version 2, one frame `stand`) and copies it to assets/models. The model
    leaves out objects marked only='lod'; its `lod` leaves out the detail and objects marked only='full'."""
    objs = [o for o in c.all_objects if o.type == 'MESH' and not o.name.startswith('zz_')]
    bpy.context.view_layer.update()
    mats_at = {'stand': {o.name: o.matrix_world.copy() for o in objs}}
    full = [o for o in objs if o.get('only') != 'lod']; light = [o for o in objs if o.get('only') != 'full' and not o.get('detail')]
    pal = []; out = {'v': 2, 'name': name}; out.update(_pack(_full(full), mats_at, pal))
    out['lod'] = _pack(_full(light), mats_at, pal); out['pal'] = pal
    p = os.path.join(OUT_DIR, name + '.json')
    with open(p, 'w') as fh: json.dump(out, fh, separators=(',', ':'))
    shutil.copy(p, os.path.join(MODELS, name + '.json'))
    per = {}
    for o in full: o.data.calc_loop_triangles(); per[o.name] = len(o.data.loop_triangles)
    return {'tris': out['nt'], 'lod_tris': out['lod']['nt'], 'verts': out['nv'], 'bytes': os.path.getsize(p), 'pal': pal, 'objs': per}
def mount(kind, pos, up=V(0, 0, 1), model=None):
    return {'kind': kind, 'pos': Vector(pos), 'up': Vector(up).normalized(), 'model': model}
GUN_MODEL = {'fed': {'mdHeavy': 'sp_fed_turret', 'mdLight': 'sp_fed_turret_light', 'pd': 'sp_pd'},
             'foundry': {'mdHeavy': 'sp_foundry_turret', 'mdLight': 'sp_fed_turret_light', 'artillery': 'sp_foundry_artillery', 'pd': 'sp_pd'}}
def mount_models(S):
    """Which turret model sits at each part, from the ship's guns list (a weapon on a part index)."""
    out = {}
    for w, i in S['guns']:
        if i >= 0 and w in GUN_MODEL[S['faction']]: out[i] = GUN_MODEL[S['faction']][w]
    return out
class Ship:
    """The shared start of every ship: its spec, its collection, its mesh builders (structure, plates, detail, lights) and its mounts."""
    def __init__(self, key):
        self.S = S = SHIPS[key]; self.name = 'sp_' + key; start(self.name)
        self.L, self.W, self.H = S['L'], S['W'], S['H']; self.mm = mount_models(S); self.mounts = [None] * len(S['parts'])
        self.sb = MB('structure'); self.pl = MB('plates', detail=True); self.dt = MB('detail', detail=True); self.lt = MB('lights', detail=True)
    def p(self, i): return PP(self.S, i)
    def idx(self, kind): return [i for i, p in enumerate(self.S['parts']) if p['kind'] == kind]
    def put(self, i, pos=None, up=V(0, 0, 1)):
        self.mounts[i] = mount(self.S['parts'][i]['kind'], self.p(i) if pos is None else pos, up, self.mm.get(i))
    def done(self):
        for i in range(len(self.mounts)):
            if self.mounts[i] is None: self.put(i)
        for mb in (self.sb, self.pl, self.dt, self.lt): mb.done()
        if MARKERS:
            mk = MB('zz_markers')
            for m in self.mounts: octa(mk, m['pos'], max(0.6, self.L * 0.008), MARK)
            mk.done()
        return self.mounts

# ================================================================ TURRETS (pivot at the origin, the foot on z = 0, barrels to -Y)
TURRET_INFO = {}     # name -> {'bore': the barrels' axis over the pivot, 'reach': the muzzles ahead of it, 'r': foot radius}
def gunhouse(mb, st, em, caps):
    rg = hull_rings(st); hull(mb, rg, em, caps=caps); return rg
def t_pd():
    # point defence: a hazard-ringed foot, a turntable, an angular head with its tracking radar and red lens, a rotary cannon of
    # three barrels in a shroud, an ammunition box on its right. About 3.5 m across; one model for both sides.
    start('sp_pd'); M = PDM; b = MB('pd_body'); d = MB('pd_detail', detail=True)
    ocyl(b, (0, 0, 0), (0, 0, 0.32), 1.75, M['dark'], sides=16)
    band(d, (0, 0, 0.1), (0, 0, 1), 1.77, 0.16, 16, [M['hazard'], M['black']])
    ocyl(b, (0, 0, 0.32), (0, 0, 0.62), 1.45, M['armor'], sides=12, caps=(False, True))
    gunhouse(b, [(-1.3, 0.55, 1.5, 0.9, 1.22, 0.75, 0.9, 0.55), (-0.7, 0.85, 1.85, 1.2, 1.5, 0.75, 1.15, 0.55), (0.85, 0.85, 1.85, 1.2, 1.5, 0.75, 1.15, 0.55),
                 (1.35, 0.6, 1.7, 0.95, 1.38, 0.75, 0.92, 0.55)], [M['armor'], M['armor'], M['dark'], M['dark'], M['dark'], M['armor'], M['armor'], M['armor']], (M['dark'], M['dark']))
    z = 1.15
    ocyl(b, (0, -1.1, z), (0, -2.1, z), 0.4, M['dark'], sides=8)
    for k in range(3):
        a = TAU * k / 3 + 0.5; x, zz = math.cos(a) * 0.17, z + math.sin(a) * 0.17
        ocyl(b, (x, -2.1, zz), (x, -3.5, zz), 0.075, M['black'], sides=5, caps=(False, True))
    ocyl(d, (0, -3.05, z), (0, -3.25, z), 0.3, M['steel'], sides=8)
    obox(b, (-1.35, 0.25, 1.15), (0.5, 1.2, 0.7), M['dark'])
    obox(d, (0.35, 0.35, 2.0), (0.7, 0.7, 0.32), M['dark']); decal(d, (0.35, 0.0, 2.0), (0, -1, 0), (1, 0, 0), 0.22, 0.1, M['lens'], 0.01)
    decal(d, (0.0, 0.45, 1.87), (0, 0, 1), (1, 0, 0), 0.7, 0.06, M['hazard'], 0.01)
    b.done(); d.done(); TURRET_INFO['sp_pd'] = {'bore': z, 'reach': 3.5, 'r': 1.75}

def t_fed_heavy():
    # the Federation's heavy mass driver: a faceted gunhouse with pale roof panels, twin rail barrels ringed with field coils and
    # lit along their tops, a mantlet, a rangefinder and sensors on the roof, hazard marks. 14 m across, the muzzles 22 m ahead.
    start('sp_fed_turret'); b = MB('ft_body'); d = MB('ft_detail', detail=True)
    ocyl(b, (0, 0, 0), (0, 0, 0.7), 7.0, F['armor_d'], sides=20)
    band(d, (0, 0, 0.15), (0, 0, 1), 7.02, 0.35, 20, [F['hazard'], F['black']])
    rg = gunhouse(b, [(-6.6, 3.0, 3.0, 4.6, 2.1, 0.8, 4.6, 0.6), (-4.6, 4.3, 4.3, 6.0, 3.3, 0.8, 5.7, 0.6), (4.3, 4.5, 4.4, 6.2, 3.4, 0.8, 5.9, 0.6), (6.8, 3.7, 4.0, 5.3, 3.1, 0.8, 5.0, 0.6)],
                  [F['armor'], F['armor'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor'], F['armor'], F['seam']], (F['armor_d'], F['armor_d']))
    plating(d, rg, 7, [1], 3.0, 3.0, 0.25, 0.1, chooser(F['armor_m'], ((F['pale'], 0.35), (F['plate'], 0.2)), 3))
    for k in (0, 6): plating(d, rg, k, [1], 4, 3.0, 0.25, 0.1, chooser(F['armor_m'], ((F['armor'], 0.3),), 4 + k))
    bore = 2.4
    obox(b, (0, -6.6, bore), (6.4, 1.6, 2.8), F['armor_d'])
    for sx in (-1, 1):
        x = sx * 1.85
        bar(b, (x, -6.0, bore), (x, -11.0, bore), 1.5, 1.6, F['armor_m'])
        bar(b, (x, -11.0, bore), (x, -21.2, bore), 1.05, 1.2, F['armor'])
        for y in (-12.5, -15.5, -18.5): ocyl(b, (x, y, bore), (x, y - 0.7, bore), 0.85, F['armor_d'], sides=8)
        obox(b, (x, -21.7, bore), (1.5, 1.4, 1.5), F['black'])
        decal(d, (x, -16.0, bore + 0.61), (0, 0, 1), (0, 1, 0), 5.0, 0.13, F['glow'], 0.01)
        decal(d, (sx * 6.22, 0.0, 2.3), (sx, 0, 0), (0, 1, 0), 3.2, 0.12, F['glow'], 0.03)
    obox(d, (2.6, 2.0, 4.75), (1.2, 2.6, 0.8), F['armor_d']); decal(d, (2.6, 0.7, 4.75), (0, -1, 0), (1, 0, 0), 0.4, 0.2, F['glow'], 0.01)
    obox(d, (-2.4, 3.2, 4.65), (2.2, 1.6, 0.5), F['armor_m'])
    ocyl(d, (-1.0, -1.5, 4.4), (-1.0, -1.5, 4.9), 0.7, F['armor_d'], sides=8)
    stripes(d, (0, 6.86, 2.4), (0, 1, 0), (1, 0, 0), 2.4, 0.45, 8, [F['hazard'], F['black']], 0.02)
    b.done(); d.done(); TURRET_INFO['sp_fed_turret'] = {'bore': bore, 'reach': 22.4, 'r': 7.0}

def t_fed_light():
    # the Federation's light mass driver (the carrier's): a low faceted house, twin short rail barrels, a sensor box. 8.4 m across.
    start('sp_fed_turret_light'); b = MB('fl_body'); d = MB('fl_detail', detail=True)
    ocyl(b, (0, 0, 0), (0, 0, 0.5), 4.2, F['armor_d'], sides=16)
    band(d, (0, 0, 0.1), (0, 0, 1), 4.22, 0.25, 32, [F['hazard'], F['black']])
    rg = gunhouse(b, [(-3.8, 1.8, 2.0, 2.8, 1.4, 0.55, 2.8, 0.4), (-2.6, 2.6, 2.7, 3.6, 2.1, 0.55, 3.4, 0.4), (2.6, 2.7, 2.8, 3.7, 2.2, 0.55, 3.5, 0.4), (4.0, 2.2, 2.5, 3.2, 2.0, 0.55, 3.0, 0.4)],
                  [F['armor'], F['armor'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor'], F['armor'], F['armor_m']], (F['armor_d'], F['armor_d']))
    plating(d, rg, 7, [1], 2.0, 2.4, 0.18, 0.07, chooser(F['pale'], ((F['plate'], 0.4),), 7))
    bore = 1.5
    obox(b, (0, -3.9, bore), (3.6, 1.0, 1.6), F['armor_d'])
    for sx in (-1, 1):
        x = sx * 1.05
        bar(b, (x, -4.0, bore), (x, -12.0, bore), 0.6, 0.7, F['armor'])
        ocyl(b, (x, -7.5, bore), (x, -8.0, bore), 0.5, F['armor_d'], sides=8)
        obox(b, (x, -12.2, bore), (0.8, 0.6, 0.85), F['black'])
        decal(d, (x, -8.5, bore + 0.36), (0, 0, 1), (0, 1, 0), 3.0, 0.08, F['glow'], 0.01)
    obox(d, (1.5, 1.4, 2.95), (0.9, 1.6, 0.5), F['armor_d']); decal(d, (1.5, 0.6, 2.95), (0, -1, 0), (1, 0, 0), 0.3, 0.14, F['glow'], 0.01)
    stripes(d, (0, 4.02, 1.5), (0, 1, 0), (1, 0, 0), 1.6, 0.3, 6, [F['hazard'], F['black']], 0.02)
    b.done(); d.done(); TURRET_INFO['sp_fed_turret_light'] = {'bore': bore, 'reach': 12.5, 'r': 4.2}

def t_fd_heavy():
    # the Foundry's heavy mass driver: a cast block of a gunhouse on a riveted ring, its face sloped, twin barrels in square jackets
    # with slotted muzzle brakes, an amber sight, a furnace vent at the back. 16 m across, the muzzles 23 m ahead.
    start('sp_foundry_turret'); b = MB('fh_body'); d = MB('fh_detail', detail=True)
    ocyl(b, (0, 0, 0), (0, 0, 0.8), 8.0, D['iron_d'], sides=16)
    for k in range(16):
        a = TAU * (k + 0.5) / 16; decal(d, (math.cos(a) * 8.0, math.sin(a) * 8.0, 0.4), (math.cos(a), math.sin(a), 0), (0, 0, 1), 0.18, 0.18, D['rivet'], 0.05)
    rg = gunhouse(b, [(-7.6, 4.2, 3.6, 6.0, 2.8, 0.8, 6.0, 0.6), (-5.4, 5.4, 5.6, 6.9, 4.8, 0.8, 6.9, 0.6), (5.6, 5.6, 5.8, 7.1, 5.0, 0.8, 7.1, 0.6), (7.9, 5.0, 5.2, 6.5, 4.5, 0.8, 6.5, 0.6)],
                  [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['seam']], (D['iron_d'], D['iron_d']))
    plating(d, rg, 7, [1], 4.0, 3.8, 0.35, 0.18, chooser(D['iron_hi'], ((D['iron'], 0.3),), 8), riv=(4, 0.13, D['rivet']))
    for k in (1, 5): plating(d, rg, k, [1], 4.4, 3.8, 0.35, 0.18, chooser(D['iron'], ((D['iron_d'], 0.3),), 9 + k), riv=(4, 0.13, D['rivet']))
    bore = 2.7
    obox(b, (0, -7.4, bore), (7.6, 1.6, 3.6), D['dark'])
    for sx in (-1, 1):
        x = sx * 2.2
        bar(b, (x, -7.0, bore), (x, -14.0, bore), 1.9, 1.9, D['iron_d'])
        bar(b, (x, -14.0, bore), (x, -21.8, bore), 1.25, 1.25, D['steel'])
        obox(b, (x, -22.4, bore), (2.0, 1.6, 2.0), D['dark'])
        for sz in (-1, 1): decal(d, (x, -22.4, bore + sz * 1.0), (0, 0, sz), (0, 1, 0), 0.55, 0.3, D['black'], 0.02)
        rivets(d, (x - 0.96, -7.5, bore + 0.3), (x - 0.96, -13.5, bore + 0.3), (-1, 0, 0), 5, 0.12, D['rivet'])
    vent(d, (0, 7.92, 2.8), (0, 1, 0), (1, 0, 0), 3.4, 1.0, 4, D['grille'], D['vent'])
    obox(d, (-3.0, 0.5, 6.1), (1.4, 2.4, 0.8), D['dark']); decal(d, (-3.0, -0.72, 6.1), (0, -1, 0), (1, 0, 0), 0.5, 0.18, D['amber'], 0.01)
    b.done(); d.done(); TURRET_INFO['sp_foundry_turret'] = {'bore': bore, 'reach': 23.2, 'r': 8.0}

def t_fd_artillery():
    # the Foundry's siege driver: a casemate on a broad riveted ring, one long barrel in a stepped jacket with recoil cylinders, field
    # coils down its length and a heavy muzzle; a counterweight and furnace vents at the back. 20 m across, the muzzle 42 m ahead.
    start('sp_foundry_artillery'); b = MB('fa_body'); d = MB('fa_detail', detail=True)
    ocyl(b, (0, 0, 0), (0, 0, 1.0), 10.0, D['iron_d'], sides=20)
    for k in range(12):
        a = TAU * (k + 0.5) / 12; decal(d, (math.cos(a) * 10.0, math.sin(a) * 10.0, 0.5), (math.cos(a), math.sin(a), 0), (0, 0, 1), 0.2, 0.2, D['rivet'], 0.05)
    rg = gunhouse(b, [(-9.0, 5.0, 5.0, 7.4, 3.6, 1.0, 7.4, 0.8), (-6.4, 6.4, 7.4, 8.6, 6.4, 1.0, 8.6, 0.8), (6.0, 6.6, 7.6, 8.8, 6.6, 1.0, 8.8, 0.8), (9.4, 5.6, 6.8, 7.8, 5.8, 1.0, 7.8, 0.8)],
                  [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['seam']], (D['iron_d'], D['iron_d']))
    plating(d, rg, 7, [1], 4.4, 4.2, 0.4, 0.2, chooser(D['iron_hi'], ((D['iron'], 0.3),), 18), riv=(4, 0.15, D['rivet']))
    for k in (1, 5): plating(d, rg, k, [1], 5.0, 4.2, 0.4, 0.2, chooser(D['iron'], ((D['iron_d'], 0.3),), 19 + k), riv=(4, 0.15, D['rivet']))
    bore = 4.0
    obox(b, (0, -8.8, bore), (5.6, 2.0, 5.2), D['dark'])
    bar(b, (0, -8.0, bore), (0, -19.0, bore), 3.4, 3.4, D['iron_d'])
    bar(b, (0, -19.0, bore), (0, -24.0, bore), 2.6, 2.6, D['iron'])
    ocyl(b, (0, -24.0, bore), (0, -40.6, bore), 1.15, D['steel'], sides=8)
    for y in (-27.0, -31.5, -36.0): ocyl(b, (0, y, bore), (0, y - 1.2, bore), 1.6, D['iron_d'], sides=8)
    obox(b, (0, -41.2, bore), (3.0, 2.4, 3.0), D['dark'])
    for sx in (-1, 1):
        decal(d, (sx * 1.51, -41.2, bore), (sx, 0, 0), (0, 1, 0), 0.8, 0.5, D['black'], 0.02)
        ocyl(b, (sx * 1.0, -9.0, bore + 2.1), (sx * 1.0, -17.5, bore + 2.1), 0.42, D['steel'], sides=6)
        vent(d, (sx * 1.71, -13.5, bore), (sx, 0, 0), (0, 1, 0), 3.5, 0.9, 3, D['grille'], D['vent'])
    obox(b, (0, 10.0, 4.0), (10.0, 2.4, 5.0), D['iron_d'])
    vent(d, (0, 11.22, 4.2), (0, 1, 0), (1, 0, 0), 3.8, 1.6, 5, D['grille'], D['vent'])
    obox(d, (4.0, 0.0, 7.85), (1.6, 3.0, 1.0), D['dark']); decal(d, (4.0, -1.52, 7.85), (0, -1, 0), (1, 0, 0), 0.55, 0.2, D['amber'], 0.01)
    b.done(); d.done(); TURRET_INFO['sp_foundry_artillery'] = {'bore': bore, 'reach': 42.4, 'r': 10.0}

# ================================================================ CRAFT (the bow to -Y, the middle of the box at the origin)
def c_fed_fighter():
    # a 14 m strike fighter: a faceted dart, a canopy, swept wings with cyan leading-edge lights, canted twin fins, twin engines.
    start('sp_fed_fighter'); b = MB('ff_body'); d = MB('ff_detail', detail=True)
    hull(b, hull_rings([(-7.0, 0.1, 0.22, 0.16, 0.08, -0.12, 0.1, -0.22), (-4.0, 0.45, 0.72, 0.8, 0.28, -0.28, 0.5, -0.58), (0.0, 0.6, 0.95, 1.1, 0.32, -0.34, 0.7, -0.72),
                              (4.6, 0.6, 0.9, 1.2, 0.28, -0.34, 0.72, -0.7), (6.2, 0.5, 0.78, 1.0, 0.24, -0.3, 0.62, -0.6)]),
         [F['armor'], F['armor_m'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_m'], F['armor'], F['armor_m']], caps=(None, F['armor_d']))
    hull(b, hull_rings([(-3.6, 0.1, 0.78, 0.3, 0.72, 0.6, 0.35, 0.5), (-2.4, 0.3, 1.22, 0.5, 1.08, 0.6, 0.55, 0.5), (-0.6, 0.3, 1.28, 0.5, 1.12, 0.6, 0.55, 0.5), (0.5, 0.15, 0.98, 0.35, 0.9, 0.6, 0.4, 0.5)]),
         [F['canopy']] * 8, caps=(F['canopy'], F['armor_d']))
    for sx in (-1, 1):
        prism(b, [V(sx * 0.9, -0.6, -0.12), V(sx * 0.9, 4.2, -0.12), V(sx * 4.5, 5.3, -0.12), V(sx * 4.5, 3.2, -0.12)], (0, 0, 1), 0.2, F['armor'], m_side=F['armor_d'], bottom=True)
        bar(d, (sx * 1.0, -0.62, -0.02), (sx * 4.45, 3.14, -0.02), 0.12, 0.08, F['glow'])
        decal(d, (sx * 3.6, 4.25, 0.1), (0, 0, 1), (0, 1, 0), 0.6, 0.35, F['hazard'], 0.01)
        prism(b, [V(sx * 0.62, 3.6, 0.7), V(sx * 0.62, 6.1, 0.7), V(sx * 1.25, 6.4, 1.85), V(sx * 1.2, 5.3, 1.85)], (sx, 0, 0), 0.12, F['armor_d'], bottom=True)
        nozzle(b, (sx * 0.55, 6.2, 0.04), (0, 1, 0), 0.42, 0.48, 0.8, F['steel'], F['armor_d'], F['eng'], sides=8)
        octa(d, (sx * 4.45, 4.4, -0.02), 0.1, F['red'] if sx > 0 else F['green'])
    ocyl(b, (0, -5.0, -0.35), (0, -7.0, -0.35), 0.07, F['black'], sides=5)
    decal(d, (0, 2.4, 0.925), (0, 0, 1), (0, 1, 0), 1.7, 0.32, F['pale'], 0.02)
    b.done(); d.done()

def c_fed_bomber():
    # a 20 m torpedo bomber: a deep faceted fuselage, a stepped cockpit, broad swept wings with engine pods at their roots, twin
    # fins, and its torpedo slung under the belly (hazard-banded, the warhead pale).
    start('sp_fed_bomber'); b = MB('fb_body'); d = MB('fb_detail', detail=True)
    hull(b, hull_rings([(-10.0, 0.2, 0.35, 0.3, 0.15, -0.25, 0.2, -0.45), (-7.0, 0.9, 1.25, 1.55, 0.55, -0.55, 1.0, -1.05), (-2.0, 1.2, 1.65, 2.15, 0.65, -0.75, 1.35, -1.45),
                              (5.0, 1.2, 1.55, 2.15, 0.6, -0.75, 1.35, -1.45), (8.4, 1.0, 1.35, 1.8, 0.5, -0.65, 1.15, -1.25)]),
         [F['armor'], F['armor_m'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_m'], F['armor'], F['armor_m']], caps=(None, F['armor_d']))
    hull(b, hull_rings([(-7.6, 0.2, 1.1, 0.5, 1.0, 0.8, 0.6, 0.7), (-5.6, 0.55, 1.8, 0.85, 1.55, 0.8, 0.9, 0.7), (-2.6, 0.4, 1.7, 0.7, 1.5, 0.8, 0.75, 0.7)]),
         [F['canopy']] * 8, caps=(F['canopy'], F['armor_d']))
    for sx in (-1, 1):
        prism(b, [V(sx * 1.9, -2.2, -0.45), V(sx * 1.9, 6.2, -0.45), V(sx * 7.0, 7.4, -0.45), V(sx * 7.0, 4.0, -0.45)], (0, 0, 1), 0.32, F['armor'], m_side=F['armor_d'], bottom=True)
        bar(d, (sx * 2.0, -2.24, -0.29), (sx * 6.95, 3.94, -0.29), 0.14, 0.1, F['glow'])
        x = sx * 2.75
        ocyl(b, (x, 1.0, -0.2), (x, 8.6, -0.2), 0.95, F['armor_d'], sides=6, r2=0.9, caps=(True, False))
        nozzle(b, (x, 8.6, -0.2), (0, 1, 0), 0.9, 0.95, 1.3, F['steel'], F['armor_d'], F['eng'], sides=6)
        decal(d, (x, 0.6, -0.2), (0, -1, 0), (1, 0, 0), 0.7, 0.7, F['black'], 0.42)
        prism(b, [V(sx * 0.9, 5.4, 1.4), V(sx * 0.9, 8.4, 1.3), V(sx * 1.7, 9.2, 2.85), V(sx * 1.6, 7.6, 2.85)], (sx, 0, 0), 0.14, F['armor_d'], bottom=True)
        octa(d, (sx * 6.95, 5.6, -0.29), 0.12, F['red'] if sx > 0 else F['green'])
        stripes(d, (sx * 5.2, 5.6, -0.12), (0, 0, 1), (0, 1, 0), 0.9, 0.35, 4, [F['hazard'], F['black']], 0.01)
    decal(d, (0, 1.6, 1.6), (0, 0, 1), (0, 1, 0), 3.2, 0.6, F['pale'], 0.02)
    # the torpedo under the belly, on its rack
    obox(b, (0, 0.0, -1.62), (1.0, 6.0, 0.4), F['armor_d'])
    ocyl(b, (0, -4.0, -2.25), (0, 4.2, -2.25), 0.62, F['plate'], sides=8)
    ocyl(b, (0, -4.0, -2.25), (0, -5.4, -2.25), 0.62, F['pale'], sides=8, r2=0.1, caps=(False, True))
    band(d, (0, -2.6, -2.25), (0, 1, 0), 0.64, 0.5, 8, [F['hazard'], F['black']])
    for a in (0.0, 1.571): bar(b, (math.cos(a) * -1.05, 3.6, -2.25 + math.sin(a) * -1.05), (math.cos(a) * 1.05, 3.6, -2.25 + math.sin(a) * 1.05), 0.08, 1.0, F['armor_d'], up=V(0, 1, 0))
    b.done(); d.done()

def c_fd_drone():
    # an 8 m Foundry drone: a riveted iron box with one amber eye, a cannon under its chin, four square thrusters on stub arms.
    start('sp_foundry_drone'); b = MB('fd_body'); d = MB('fd_detail', detail=True)
    hull(b, hull_rings([(-3.0, 0.9, 0.7, 1.3, 0.4, -0.5, 0.9, -0.85), (-2.2, 1.15, 1.05, 1.5, 0.7, -0.75, 1.15, -1.1), (2.0, 1.15, 1.05, 1.5, 0.7, -0.75, 1.15, -1.1), (2.8, 0.95, 0.85, 1.3, 0.55, -0.6, 0.95, -0.9)]),
         [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['iron_hi']], caps=(D['dark'], D['iron_d']))
    decal(d, (0, -3.0, 0.15), (0, -1, 0), (1, 0, 0), 0.55, 0.16, D['amber'], 0.03)
    obox(b, (0, 0.2, 1.22), (1.4, 2.6, 0.4), D['iron_d'], taper=0.8)
    rivets(d, (-1.5, -1.8, 0.25), (-1.5, 1.8, 0.25), (-1, 0, 0), 4, 0.08, D['rivet']); rivets(d, (1.5, -1.8, 0.25), (1.5, 1.8, 0.25), (1, 0, 0), 4, 0.08, D['rivet'])
    ocyl(b, (0, -2.0, -1.0), (0, -4.0, -1.0), 0.16, D['black'], sides=6)
    obox(b, (0, -1.6, -1.05), (0.7, 1.2, 0.5), D['dark'])
    for sx in (-1, 1):
        for sz in (-1, 1):
            bar(b, (sx * 1.3, 1.0, sz * 0.45), (sx * 2.15, 1.0, sz * 0.9), 0.5, 0.5, D['dark'], up=V(0, 1, 0))
            obox(b, (sx * 2.2, 1.6, sz * 0.95), (0.95, 1.9, 0.95), D['iron_d'])
            nozzle(b, (sx * 2.2, 2.55, sz * 0.95), (0, 1, 0), 0.62, 0.66, 0.6, D['dark'], D['black'], D['eng'], sides=4, square=True)
    b.done(); d.done()

# ================================================================ THE FEDERATION
def fed_pick():
    return dict(deck=band_pick(F['pale'], F['armor_m'], ((F['plate'], 0.06), (F['armor'], 0.06)), 11), chine=chooser(F['armor'], ((F['armor_m'], 0.25),), 12),
                side=chooser(F['armor'], ((F['armor_m'], 0.2), (F['armor_d'], 0.1)), 13), low=chooser(F['armor_d'], ((F['armor'], 0.3),), 14),
                pale=chooser(F['pale'], ((F['plate'], 0.25),), 15))
FED_EM = [F['armor'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor'], F['seam']]     # the hull under its plates: the seams
FED_EM_LOD = [F['armor'], F['armor'], F['armor'], F['armor_d'], F['armor'], F['armor'], F['armor'], F['armor_m']]   # the same hull far off, in its plates' colours
def fed_hull(name, st, caps=(True, True), x0=0.0, z0=0.0, em=None, em_lod=None):
    """A Federation hull from stations: the seam-dark hull (the model) and its twin in the plates' colours (its far copy)."""
    rg = hull_rings(st, x0, z0); cp = (F['armor_d'] if caps[0] else None, F['armor_d'] if caps[1] else None)
    a = MB(name, only='full'); hull(a, rg, em or FED_EM, caps=cp); a.done()
    b = MB(name + '_far', only='lod'); hull(b, rg, em_lod or FED_EM_LOD, caps=cp); b.done()
    return rg
def fed_plate_all(pl, rg, spans, size, h, skip=None, sides=True, low=True, deck=True, PK=None):
    """Plates over a Federation hull: deck, chines, sides and lower chines. size: (across, along) in metres."""
    PK = PK or fed_pick(); pw, plen = size; g = max(0.25, min(pw, plen) * 0.07)
    if deck: plating(pl, rg, 7, spans, pw, plen, g, h, PK['deck'], skip=skip)
    for k in (0, 6): plating(pl, rg, k, spans, pw * 1.1, plen, g, h, PK['chine'], skip=skip)
    if sides:
        for k in (1, 5): plating(pl, rg, k, spans, pw * 1.2, plen * 1.2, g, h, PK['side'], skip=skip)
    if low:
        for k in (2, 4): plating(pl, rg, k, spans, pw * 1.4, plen * 1.5, g, h * 0.8, PK['low'], skip=skip)
def fed_barbettes(sh, st, r_heavy=7.4, r_pd=1.8, r_light=4.6, x0=0.0):
    """A barbette at every turret and point-defence part: on the deck (u > 0.5), under the keel (u < -0.5) or on a side."""
    for i, p in enumerate(sh.S['parts']):
        if p['kind'] not in ('pd', 'turret'): continue
        q = sh.p(i); s = interp_st(st, q.y); model = sh.mm.get(i)
        r = r_pd if p['kind'] == 'pd' else (r_light if model == 'sp_fed_turret_light' else r_heavy)
        if p['u'] > 0.5: up = V(0, 0, 1); depth = q.z - s[1] + 1.0
        elif p['u'] < -0.5: up = V(0, 0, -1); depth = s[6] - q.z + 1.0
        else: up = V(1 if q.x > 0 else -1, 0, 0); depth = abs(q.x) - s[2] + 0.8
        barbette(sh.sb, q, up, r, max(depth, 0.8), F['armor_d'], rim=[F['hazard'], F['black']], sides=12 if r < 3 else 24, rim_h=min(0.8, r * 0.12), mtop=F['armor'])
        sh.put(i, q, up)
def fed_dome(sh, i, base_z, r):
    """The shield generator: a glassy dome on a collar ringed with emitters."""
    q = sh.p(i); c = V(q.x, q.y, base_z)
    ocyl(sh.sb, c - V(0, 0, 1.5), c + V(0, 0, r * 0.18), r * 1.18, F['armor_d'], sides=20, caps=(False, True))
    rings = []
    for j in range(5):
        a = j / 4 * math.pi / 2 * 0.98; rings.append(ring_pts(c + V(0, 0, r * 0.18 + math.sin(a) * r * 0.82), V(0, 0, 1), r * math.cos(a), 20))
    for j in range(4):
        for k in range(20):
            k2 = (k + 1) % 20; sh.sb.face([rings[j][k], rings[j][k2], rings[j + 1][k2], rings[j + 1][k]], F['shield'], inside=c)
    sh.sb.face(rings[-1], F['shield'], out=(0, 0, 1))
    for k in range(10):
        a = TAU * k / 10; octa(sh.lt, c + V(math.cos(a) * r * 1.12, math.sin(a) * r * 1.12, r * 0.2), max(0.25, r * 0.05), F['glow'])
    sh.put(i, q)
def fed_reactor(sh, st, i, half=4.5, grow=0.8):
    """The reactor's housing: an armoured collar round the hull at its station, with lit coolant vents down its sides and keel."""
    q = sh.p(i); y0, y1 = q.y - half, q.y + half; rg = []
    for y in (y0 - 1.0, y0, y1, y1 + 1.0):
        s = interp_st(st, y); g = grow if y0 <= y <= y1 else grow * 0.3
        rg.append(ringY(y, prof8(s[0] + g * 0.6, s[1] + g, s[2] + g, s[3] + g * 0.4, s[4] - g * 0.4, s[5] + g * 0.6, s[6] - g)))
    hull(sh.sb, rg, [F['armor_m'], F['armor'], F['armor'], F['armor_d'], F['armor'], F['armor'], F['armor_m'], F['armor_m']])
    for k, u in ((1, 0.5), (5, 0.5), (3, 0.5), (2, 0.5), (4, 0.5)):
        p, n = on_edge(st, k, u, q.y); p = p + n * (grow + 0.02)
        vent(sh.dt, p, n, (0, 1, 0), half * 0.8, max(0.6, half * 0.22), 3, F['black'], F['glow'], 0.02)
    sh.put(i, q)
def housing(mb, c, size, taper, em, cap, ch=0.24):
    """An engine housing: a chamfered block from the hull's stern to the bells, narrowing a little toward them. Its rings, for plates."""
    c = Vector(c); w, l, h = size[0] / 2, size[1] / 2, size[2] / 2
    def s(k): ww, hh = w * k, h * k; cc = min(ww, hh) * ch; return prof8(ww - cc, c.z + hh, ww, c.z + hh - cc, c.z - hh + cc, ww - cc, c.z - hh)
    rg = [ringY(c.y - l, s(1.0), c.x), ringY(c.y + l, s(taper), c.x)]; hull(mb, rg, em, caps=(cap, cap)); return rg
def fed_engines(sh, y_face, nozzles, block, glow_ring=True):
    """The engine housing at the stern (block: centre, size) and its bells (x, z, r0, r1, length)."""
    c, size = block; c = Vector(c)
    rg = housing(sh.sb, c, size, 0.93, [F['armor'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor'], F['armor_m']], F['armor_d'])
    plating(sh.pl, rg, 7, [0], max(2.5, size[0] / 4), size[1] / 2, max(0.2, size[0] * 0.012), max(0.1, size[2] * 0.008), fed_pick()['deck'])
    for k in (0, 6, 1, 5): plating(sh.pl, rg, k, [0], max(2.5, size[2] / 3), size[1] / 2, max(0.2, size[0] * 0.012), max(0.1, size[2] * 0.008), fed_pick()['side'])
    for sx in (-1, 1):
        hl = max(0.1, size[2] * 0.008) * 1.3 + 0.04; xs = sx * size[0] / 2 * (1 + 0.93) / 2
        stripes(sh.dt, c + V(xs, 0, size[2] * 0.1), (sx, 0, 0), (0, 1, 0), size[1] * 0.35, size[2] * 0.06, 6, [F['hazard'], F['black']], hl)
        decal(sh.lt, c + V(xs, 0, -size[2] * 0.2), (sx, 0, 0), (0, 1, 0), size[1] * 0.4, size[2] * 0.015, F['glow'], hl)
    for x, z, r0, r1, L in nozzles:
        nozzle(sh.sb, (x, y_face, z), (0, 1, 0), r0, r1, L, F['steel'], F['armor_d'], F['eng'], sides=12 if r1 > 2 else 10)
        if glow_ring: annulus(sh.lt, (x, y_face, z), (0, 1, 0), r0 * 1.04, r0 * 1.13, 12, [F['glow']], 0.01)

def fed_corvette():
    # small and sharp: an arrowhead hull, its upper sides raked in broad facets to a narrow deck, a chin gun, sponsons on the flanks
    # carrying the side point defence and swept radiator fins, a low armoured bridge, a keel blade, three engines at the stern.
    sh = Ship('fed_corvette'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-35.0, 0.2, 0.9, 0.35, 0.3, -0.4, 0.2, -1.0), (-24, 1.4, 3.4, 3.4, 1.0, -1.0, 1.2, -3.2), (-12, 2.4, 5.2, 5.4, 1.4, -1.4, 1.8, -4.8),
          (0, 2.8, 5.8, 6.4, 1.6, -1.6, 2.2, -5.6), (12, 3.0, 5.9, 6.6, 1.6, -1.8, 2.4, -5.8), (24, 3.0, 5.6, 6.4, 1.5, -1.8, 2.4, -5.4), (29, 2.9, 5.2, 6.0, 1.4, -1.6, 2.3, -5.0)]
    rg = fed_hull('hull', st)
    pd1 = sh.p(1); bridge = far_box((0, 9, 6), (3.4, 9.0, 2))
    fed_plate_all(pl, rg, range(1, 6), (3.8, 6.5), 0.13, skip=any_of(lambda c: (c - pd1).length < 2.3, bridge, far_box((0, 11, 0), (10, 13.5, 2.3))))
    for sx in (-1, 1):
        srg = fed_hull('sponson%d' % sx, [(-4, 0.5, 1.0, 0.7, 0.6, -1.4, 0.5, -1.8), (1, 1.5, 1.8, 1.9, 1.1, -1.9, 1.6, -2.3), (20, 1.5, 1.8, 1.9, 1.1, -1.9, 1.6, -2.3), (25, 1.0, 1.4, 1.4, 0.8, -1.5, 1.1, -1.9)], x0=sx * 7.4)
        plating(pl, srg, 7, [1], 3, 6.5, 0.25, 0.12, fed_pick()['chine']); plating(pl, srg, 0 if sx > 0 else 6, [1], 3, 6.5, 0.25, 0.12, fed_pick()['side'])
        plating(pl, srg, 1 if sx > 0 else 5, [1], 4.0, 6.5, 0.25, 0.12, chooser(F['armor_m'], ((F['pale'], 0.25),), 20 + sx), skip=lambda c: abs(c.y - 10.5) < 2.2)
        prism(sb, [V(sx * 9.1, 13, 0.25), V(sx * 9.1, 25, 0.25), V(sx * 10.7, 28.0, 0.25), V(sx * 10.7, 22.5, 0.25)], (0, 0, 1), 0.35, F['armor_d'], bottom=True)
        bar(lt, (sx * 10.6, 22.8, 0.62), (sx * 10.6, 27.6, 0.62), 0.12, 0.08, F['glow'])
        octa(lt, (sx * 10.74, 28.0, 0.42), 0.26, F['red'] if sx > 0 else F['green'])
        windows(lt, (sx * 9.32, 0.5, 0.9), (sx * 9.32, 20.0, 0.9), (sx, 0, 0), 16, 0.45, 0.28, F['win'], 0.16, skip=lambda c: abs(c.y - 10.5) < 2.4)
        stripes(dt, (sx * 7.4, -3.2, 0.1), V(0, -1, 0.3), (1, 0, 0), 1.2, 0.5, 5, [F['hazard'], F['black']], 0.04)
        edge_windows(lt, st, 1 if sx > 0 else 5, 0.35, -16, -5, 1.5, 0.45, 0.28, F['win'], 0.16)
        edge_strip(lt, st, 0 if sx > 0 else 6, 0.04, -26, 2, 0.14, 0.1, F['glow'])
        p_, n_ = on_edge(st, 1 if sx > 0 else 5, 0.5, -20); octa(lt, p_ + n_ * 0.1, 0.18, F['lamp'])
    fed_barbettes(sh, st, r_pd=1.8)
    brg = fed_hull('bridge', [(1.0, 1.0, 6.05, 2.0, 5.8, 5.3, 2.4, 5.0), (4.0, 1.6, 6.6, 2.6, 6.1, 5.3, 2.8, 5.0), (14.5, 1.6, 6.6, 2.6, 6.1, 5.3, 2.8, 5.0), (17.0, 1.2, 6.35, 2.0, 5.9, 5.3, 2.2, 5.0)])
    plating(pl, brg, 7, [1], 3.2, 3.4, 0.2, 0.1, fed_pick()['pale'])
    A, B_, C, D_, n = quad_of(brg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 0.9, 0.3, F['win'], 0.03)
    for k in (0, 6):
        A, B_, C, D_, n = quad_of(brg, 1, k); windows(lt, bil(A, B_, C, D_, 0.5, 0.05), bil(A, B_, C, D_, 0.5, 0.95), n, 9, 0.4, 0.22, F['win'], 0.03)
    bar(dt, (0, 13.5, 6.6), (0, 13.5, 7.0), 0.18, 0.18, F['steel'], up=V(1, 0, 0)); octa(lt, (0, 13.5, 6.86), 0.13, F['lamp'])
    obox(dt, (1.0, 10.0, 6.72), (1.1, 1.6, 0.22), F['armor_m'])
    prism(sb, [V(-0.3, 8, -5.6), V(-0.3, 26, -5.2), V(-0.3, 27.2, -7.0), V(-0.3, 17, -7.0)], (1, 0, 0), 0.6, F['armor_d'], bottom=True)
    octa(lt, (0, 26.2, -6.7), 0.24, F['red']); bar(lt, (0.32, 17.5, -6.6), (0.32, 25.8, -6.6), 0.1, 0.12, F['glow'], up=V(1, 0, 0))
    # the chin gun (the fixed light mass driver)
    obox(sb, (0, -18.5, -4.1), (2.6, 11.0, 1.6), F['armor_d'])
    ocyl(sb, (0, -24.0, -3.95), (0, -34.6, -3.95), 0.36, F['black'], sides=8)
    obox(dt, (0, -34.0, -3.95), (0.95, 1.0, 0.95), F['armor'])
    decal(lt, (0, -18.5, -4.9), (0, 0, -1), (0, 1, 0), 4.5, 0.1, F['glow'], 0.01)
    stripes(dt, (0, -30.0, 1.0), V(0, -0.35, 1), (1, 0, 0), 1.1, 0.35, 5, [F['hazard'], F['black']], 0.05)
    fed_engines(sh, 33.0, [(0, 0.9, 1.75, 2.05, 2.0), (-3.0, -1.5, 1.25, 1.5, 1.85), (3.0, -1.5, 1.25, 1.5, 1.85)], ((0, 30.8, 0.0), (9.4, 4.4, 7.4)))
    return sh.done()

def fed_frigate():
    # the line: slim and long, two armoured missile-cell boxes raised on the forward deck, a bridge and its mast amidships, the point
    # defence on its back, a chin gun, a keel fin, the main engines and two outboard engine nacelles on pylons.
    sh = Ship('fed_frigate'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-60, 0.3, 2.2, 0.6, 1.2, -1.0, 0.3, -2.2), (-48, 2.4, 6.4, 4.4, 3.0, -2.6, 2.0, -5.2), (-32, 4.4, 8.8, 7.6, 4.4, -3.8, 3.4, -7.8),
          (-12, 5.0, 9.4, 8.8, 5.0, -4.2, 4.0, -8.8), (12, 5.0, 9.4, 9.0, 5.0, -4.4, 4.2, -8.8), (34, 4.6, 8.8, 8.4, 4.6, -4.2, 3.9, -8.4), (47, 4.2, 8.0, 7.6, 4.2, -3.8, 3.6, -7.6)]
    rg = fed_hull('hull', st)
    launch = [far_box(sh.p(i), (3.0, 8.8, 6)) for i in sh.idx('launcher')]; sup = far_box((0, 9.5, 9.5), (4.8, 19.5, 1.6))
    fed_plate_all(pl, rg, range(1, 6), (4.6, 8.5), 0.16, skip=any_of(sup, *launch))
    # the missile cells: an armoured box over each, a grid of hatches on top
    for i in sh.idx('launcher'):
        q = sh.p(i); sx = 1 if q.x > 0 else -1
        obox(sb, (q.x, q.y, q.z - 2.95), (5.4, 17.0, 5.9), F['armor'], mtop=F['armor_d'])
        for c_ in range(2):
            for r_ in range(5):
                cc = V(q.x + (c_ - 0.5) * 2.5, q.y + (r_ - 2) * 3.1, q.z)
                decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.3, 1.08, F['plate'], 0.02); decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.08, 0.86, F['black'], 0.05)
        stripes(dt, (q.x, q.y - 8.52, q.z - 0.7), (0, -1, 0), (1, 0, 0), 2.6, 0.45, 9, [F['hazard'], F['black']], 0.02)
        bar(lt, (q.x + sx * 2.72, q.y - 7.5, q.z - 1.4), (q.x + sx * 2.72, q.y + 7.5, q.z - 1.4), 0.12, 0.12, F['glow'], up=V(sx, 0, 0))
        plating(pl, [ringY(q.y - 8.5, [(q.x + sx * 2.7, q.z - 5.9), (q.x + sx * 2.7, q.z)]), ringY(q.y + 8.5, [(q.x + sx * 2.7, q.z - 5.9), (q.x + sx * 2.7, q.z)])], 0, [0], 2.8, 4.2, 0.22, 0.12, fed_pick()['side'], out=(sx, 0, 0))
        sh.put(i, q)
    # superstructure: the bridge forward, a long low deckhouse behind carrying the point defence
    sst = [(-9, 2.0, 9.9, 3.0, 9.6, 8.8, 3.2, 8.6), (-5, 3.0, 10.4, 4.2, 10.0, 8.8, 4.4, 8.6), (2, 3.0, 10.4, 4.2, 10.0, 8.8, 4.4, 8.6), (4.5, 3.2, 9.95, 4.4, 9.7, 8.8, 4.6, 8.6),
           (24, 3.0, 9.95, 4.2, 9.7, 8.8, 4.4, 8.6), (28, 2.0, 9.7, 3.0, 9.5, 8.8, 3.2, 8.6)]
    srg = fed_hull('deckhouse', sst)
    plating(pl, srg, 7, [3], 2.6, 4.0, 0.2, 0.1, fed_pick()['pale'], skip=lambda c: (c - sh.p(3)).length < 2.4)
    A, B_, C, D_, n = quad_of(srg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 1.9, 0.4, F['win'], 0.03)
    for k in (0, 6):
        A, B_, C, D_, n = quad_of(srg, 0, k); decal(lt, (A + B_ + C + D_) / 4, n, (0, 1, 0), 1.2, 0.25, F['win'], 0.03)
    for sx in (1, -1):
        edge_windows(lt, sst, 1 if sx > 0 else 5, 0.5, -4, 1.5, 0.9, 0.42, 0.26, F['win'], 0.04)
        edge_windows(lt, sst, 1 if sx > 0 else 5, 0.45, 5, 23, 1.5, 0.42, 0.26, F['win'], 0.04)
    bar(dt, (0, -1.0, 10.4), (0, -1.0, 11.0), 0.25, 0.25, F['steel'], up=V(1, 0, 0)); obox(dt, (0, -1.0, 10.82), (2.4, 0.3, 0.2), F['armor_m'])
    octa(lt, (1.1, -1.0, 10.82), 0.12, F['red']); octa(lt, (-1.1, -1.0, 10.82), 0.12, F['green'])
    fed_barbettes(sh, sst)
    # hull windows, running lights, docking lights
    for sx in (1, -1):
        e = 1 if sx > 0 else 5
        edge_windows(lt, st, e, 0.25, -42, 40, 2.4, 0.5, 0.3, F['win'], 0.2)
        edge_windows(lt, st, e, 0.62, -30, 30, 3.2, 0.5, 0.3, F['win'], 0.2)
        edge_strip(lt, st, 0 if sx > 0 else 6, 0.03, -46, -32, 0.16, 0.12, F['glow']); edge_strip(lt, st, 0 if sx > 0 else 6, 0.03, -11, 44, 0.16, 0.12, F['glow'])
        p_, n_ = on_edge(st, e, 0.5, -44); octa(lt, p_ + n_ * 0.12, 0.25, F['lamp'])
        stripes(dt, *on_edge(st, 0 if sx > 0 else 6, 0.5, -52), (0, 1, 0), 2.2, 0.5, 7, [F['hazard'], F['black']], 0.18)
    # keel fin
    prism(sb, [V(-0.35, 4, -9.0), V(-0.35, 34, -8.6), V(-0.35, 36, -11.0), V(-0.35, 14, -11.0)], (1, 0, 0), 0.7, F['armor_d'], bottom=True)
    octa(lt, (0, 35.2, -10.6), 0.3, F['red']); bar(lt, (0.37, 15, -10.6), (0.37, 34, -10.6), 0.12, 0.14, F['glow'], up=V(1, 0, 0))
    # chin gun
    obox(sb, (0, -40, -5.6), (3.2, 14, 2.2), F['armor_d']); ocyl(sb, (0, -46, -5.4), (0, -59.5, -5.4), 0.5, F['black'], sides=8)
    obox(dt, (0, -58.6, -5.4), (1.3, 1.6, 1.3), F['armor']); decal(lt, (0, -40, -6.72), (0, 0, -1), (0, 1, 0), 5.5, 0.12, F['glow'], 0.01)
    # nacelles on pylons
    for sx in (-1, 1):
        x = sx * 12.4; nst = [(28, 0.6, 1.4, 1.4, 0.6, -0.6, 0.6, -1.4), (33, 1.1, 2.55, 2.55, 1.1, -1.1, 1.1, -2.55), (52, 1.1, 2.55, 2.55, 1.1, -1.1, 1.1, -2.55), (55.4, 0.95, 2.25, 2.25, 0.95, -0.95, 0.95, -2.25)]
        nrg = fed_hull('nacelle%d' % sx, nst, x0=x, z0=-1.5)
        plating(pl, nrg, 7, [1], 2.5, 4.0, 0.2, 0.1, fed_pick()['chine']); plating(pl, nrg, 0 if sx > 0 else 6, [1], 2.5, 4.0, 0.2, 0.1, fed_pick()['side'])
        annulus(lt, (x, 28.6, -1.5), (0, -1, 0), 1.0, 1.25, 8, [F['glow']], 0.02)
        nozzle(sb, (x, 55.4, -1.5), (0, 1, 0), 2.1, 2.25, 4.0, F['steel'], F['armor_d'], F['eng'], sides=10)
        prism(sb, [V(sx * 7.6, 34, -1.9), V(sx * 7.6, 47, -1.9), V(sx * 10.6, 49, -1.9), V(sx * 10.6, 37, -1.9)], (0, 0, 1), 0.8, F['armor_d'], bottom=True)
        bar(lt, (x, 33.5, -1.5 + 2.62), (x, 51.5, -1.5 + 2.62), 0.15, 0.1, F['glow'])
        octa(lt, (sx * 14.75, 44, -1.5), 0.24, F['red'] if sx > 0 else F['green'])
    fed_engines(sh, 56.0, [(-2.8, 0.8, 2.3, 2.7, 4.0), (2.8, 0.8, 2.3, 2.7, 4.0), (0, -3.6, 1.4, 1.6, 3.0)], ((0, 51.6, 0.0), (12.0, 8.8, 11.0)))
    return sh.done()

def fed_destroyer():
    # the ship-killer: long and lean, the torpedo tube in a heavy armoured snout at the bow, the heavy turret on the forward deck, a
    # stepped bridge, the reactor's collar amidships with the point defence on sponsons before it, the shield dome on the low after
    # deck, stabiliser wings and a keel fin, four engines.
    sh = Ship('fed_destroyer'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-89.95, 3.4, 4.0, 4.6, 2.2, -2.2, 3.4, -4.0), (-76, 4.2, 5.2, 5.6, 2.8, -2.8, 4.2, -5.2), (-52, 5.4, 8.8, 8.4, 4.6, -4.6, 5.2, -8.4), (-36, 7.0, 12.2, 12.0, 6.6, -6.0, 7.0, -11.0),
          (-12, 7.8, 13.0, 13.6, 7.0, -6.4, 7.8, -12.0), (38, 7.8, 13.0, 13.6, 7.0, -6.4, 7.8, -12.0), (46, 7.4, 11.0, 13.4, 6.6, -6.4, 7.6, -11.8), (64, 7.2, 10.8, 13.0, 6.4, -6.2, 7.4, -11.4),
          (78, 6.6, 10.2, 12.0, 6.0, -5.8, 6.8, -10.4)]
    rg = fed_hull('hull', st)
    tur = sh.p(2); bridge = far_box((0, 12.5, 14), (7.2, 15, 2.2)); collar = far_box((0, 31.5, 0), (20, 5.6, 20)); dome = far_box(sh.p(6), (5.5, 5.5, 6))
    fed_plate_all(pl, rg, range(1, 8), (5.0, 8.5), 0.2, skip=any_of(lambda c: (c - tur).length < 7.8, bridge, collar, dome, far_box((0, 23, 4.5), (20, 7, 3.5))))
    # the torpedo tube: its armoured fairing along the snout, its mouth in the bow face
    q = sh.p(1)
    obox(sb, (0, -78, 5.2), (5.0, 22, 2.4), F['armor'], mtop=F['armor_m'])
    for y in (-86, -80, -74, -70): decal(dt, (0, y, 6.42), (0, 0, 1), (1, 0, 0), 1.6, 0.9, F['black'], 0.02)
    disc(dt, (0, -89.95, 0), (0, -1, 0), 2.7, 12, F['black'], 0.02)
    annulus(dt, (0, -89.95, 0), (0, -1, 0), 2.75, 3.3, 16, [F['hazard'], F['black']], 0.02)
    annulus(lt, (0, -89.95, 0), (0, -1, 0), 2.2, 2.45, 12, [F['glow']], 0.04)
    for sx in (-1, 1):
        p_, n_ = on_edge(st, 1 if sx > 0 else 5, 0.5, -84); octa(lt, p_ + n_ * 0.15, 0.3, F['lamp'])
        stripes(dt, *on_edge(st, 0 if sx > 0 else 6, 0.5, -70), (0, 1, 0), 3.0, 0.6, 8, [F['hazard'], F['black']], 0.22)
    # bridge
    bst = [(-2, 3.6, 13.9, 5.4, 13.5, 12.6, 5.6, 12.4), (3, 5.0, 14.4, 6.6, 14.0, 12.6, 6.8, 12.4), (24, 5.0, 14.4, 6.6, 14.0, 12.6, 6.8, 12.4), (27, 3.4, 14.0, 5.0, 13.7, 12.6, 5.2, 12.4)]
    brg = fed_hull('bridge', bst)
    plating(pl, brg, 7, [1], 3.2, 4.2, 0.22, 0.12, fed_pick()['pale'])
    A, B_, C, D_, n = quad_of(brg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 2.6, 0.4, F['win'], 0.03)
    for k in (0, 6):
        A, B_, C, D_, n = quad_of(brg, 0, k); decal(lt, (A + B_ + C + D_) / 4, n, (0, 1, 0), 1.6, 0.25, F['win'], 0.03)
    for sx in (1, -1): edge_windows(lt, bst, 1 if sx > 0 else 5, 0.45, 3, 24, 1.3, 0.45, 0.28, F['win'], 0.04)
    bar(dt, (0, 8, 14.4), (0, 8, 15.0), 0.3, 0.3, F['steel'], up=V(1, 0, 0)); obox(dt, (0, 8, 14.85), (3.6, 0.4, 0.3), F['armor_m']); octa(lt, (0, 8, 14.75), 0.15, F['lamp'])
    obox(dt, (2.6, 18, 14.65), (2.0, 3.0, 0.5), F['armor_m']); ocyl(dt, (-2.4, 16, 14.4), (-2.4, 16, 14.95), 1.0, F['armor_d'], sides=10)
    # point defence sponsons, the reactor collar, the dome
    for i in sh.idx('pd'):
        q = sh.p(i); sx = 1 if q.x > 0 else -1
        obox(sb, (sx * 13.7, q.y - 4.0, q.z), (1.8, 13.0, 5.2), F['armor_d'], mtop=F['armor'])
        plating(pl, [ringY(q.y - 10.4, [(sx * 14.6, q.z + 2.6), (sx * 14.6, q.z - 2.6)]), ringY(q.y + 2.4, [(sx * 14.6, q.z + 2.6), (sx * 14.6, q.z - 2.6)])], 0, [0], 2.6, 3.2, 0.2, 0.1, fed_pick()['side'], skip=lambda c, q=q: (c - q).length < 2.4, out=(sx, 0, 0))
        barbette(sb, q, (sx, 0, 0), 1.8, 1.6, F['armor_d'], rim=[F['hazard'], F['black']], sides=12, mtop=F['armor']); sh.put(i, q, V(sx, 0, 0))
    fed_barbettes(sh, st)
    fed_reactor(sh, st, 5, half=2.8, grow=0.7)
    fed_dome(sh, 6, 11.0, 3.8)
    for sx in (1, -1):
        e = 1 if sx > 0 else 5
        edge_windows(lt, st, e, 0.25, -50, 14, 2.6, 0.55, 0.32, F['win'], 0.25)
        edge_windows(lt, st, e, 0.6, -40, 70, 3.0, 0.55, 0.32, F['win'], 0.25, skip=lambda c: abs(c.y - 31.5) < 4 or abs(c.y - 23) < 7.5)
        edge_strip(lt, st, 0 if sx > 0 else 6, 0.03, -74, -36, 0.18, 0.14, F['glow']); edge_strip(lt, st, 0 if sx > 0 else 6, 0.03, 40, 76, 0.18, 0.14, F['glow'])
        prism(sb, [V(sx * 12.2, 50, -5.5), V(sx * 12.2, 74, -5.5), V(sx * 17.0, 80, -5.5), V(sx * 17.0, 64, -5.5)], (0, 0, 1), 0.8, F['armor_d'], bottom=True)
        bar(lt, (sx * 16.85, 64.5, -4.6), (sx * 16.85, 79.5, -4.6), 0.15, 0.1, F['glow'])
        octa(lt, (sx * 16.7, 80.0, -5.1), 0.3, F['red'] if sx > 0 else F['green'])
    prism(sb, [V(-0.4, 40, -11.8), V(-0.4, 72, -10.8), V(-0.4, 76, -15.0), V(-0.4, 52, -15.0)], (1, 0, 0), 0.8, F['armor_d'], bottom=True)
    octa(lt, (0, 75, -14.6), 0.35, F['red']); bar(lt, (0.42, 53, -14.6), (0.42, 74, -14.6), 0.14, 0.16, F['glow'], up=V(1, 0, 0))
    fed_engines(sh, 86.0, [(-4.2, 3.6, 3.0, 3.4, 4.0), (4.2, 3.6, 3.0, 3.4, 4.0), (-4.2, -3.6, 3.0, 3.4, 4.0), (4.2, -3.6, 3.0, 3.4, 4.0)], ((0, 82.0, 0.0), (18.0, 8.0, 16.0)))
    return sh.done()

def fed_cruiser():
    # the backbone: a long hull with broad armoured shoulders and heavy belt plates, two turrets forward (the second raised to fire
    # over the first), the missile cells, a stepped citadel and bridge with its masts, a third turret aft and a fourth under the keel,
    # the reactor's collar, the shield dome on the after deck, point defence fore and aft on both sides, a keel fin, five engines.
    sh = Ship('fed_cruiser'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-150, 1.0, 5.0, 1.8, 2.0, -2.0, 1.0, -4.0), (-132, 6.0, 11.5, 11.0, 5.0, -4.0, 5.0, -9.0), (-110, 11.0, 16.0, 21.0, 9.5, 2.0, 9.0, -13.0),
          (-92, 13.5, 18.0, 24.0, 10.5, 1.0, 11.0, -16.0), (-64, 15.0, 18.0, 29.0, 6.0, -4.0, 12.0, -18.0), (62, 15.0, 18.0, 29.0, 6.0, -4.0, 12.0, -18.0),
          (84, 14.0, 18.0, 24.2, 10.0, 0.0, 11.0, -17.0), (112, 13.0, 17.0, 22.0, 9.0, -1.0, 10.0, -15.0), (128, 12.0, 16.0, 20.0, 8.0, -2.0, 9.0, -14.0)]
    rg = fed_hull('hull', st)
    tur = [sh.p(i) for i in sh.idx('turret')]; cit = far_box((0, 29.5, 20), (13, 26, 3.5)); launch = far_box(sh.p(5), (8.5, 8.5, 6))
    collar = far_box((0, 37.5, 0), (40, 5.6, 40)); dome = far_box(sh.p(11), (8, 8, 8)); pds = [sh.p(i) for i in sh.idx('pd')]
    skip = any_of(lambda c: any((c - t).length < 8.2 for t in tur), lambda c: any((c - p_).length < 2.6 for p_ in pds), cit, launch, collar, dome)
    PK = fed_pick()
    plating(pl, rg, 7, range(1, 8), 7.5, 13, 0.6, 0.35, PK['deck'], skip=skip)
    for k in (0, 6): plating(pl, rg, k, range(1, 8), 7.0, 13, 0.6, 0.35, PK['chine'], skip=skip)
    for k in (1, 5):
        plating(pl, rg, k, [4], 5.0, 11.5, 0.5, 0.95, chooser(F['armor'], ((F['armor_m'], 0.35),), 30 + k), skip=skip, sides=4, hvar=0.1)     # the belt: plates a metre thick
        plating(pl, rg, k, [1, 2, 3, 5, 6, 7], 6.0, 12, 0.5, 0.3, PK['side'], skip=skip)
    for k in (2, 4): plating(pl, rg, k, range(1, 8), 10, 18, 0.6, 0.3, PK['low'], skip=skip)
    plating(pl, rg, 3, range(2, 7), 12, 20, 0.6, 0.25, PK['low'], skip=lambda c: (c - tur[3]).length < 8.4)
    # the missile cells
    q = sh.p(5); obox(sb, (0, q.y, q.z - 2.9), (16, 16, 5.8), F['armor'], mtop=F['armor_d'])
    for c_ in range(4):
        for r_ in range(4):
            cc = V((c_ - 1.5) * 3.6, q.y + (r_ - 1.5) * 3.6, q.z)
            decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.6, 1.6, F['plate'], 0.02); decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.32, 1.32, F['black'], 0.05)
    for sx in (-1, 1): stripes(dt, (sx * 8.02, q.y, q.z - 1.2), (sx, 0, 0), (0, 1, 0), 7.5, 0.6, 14, [F['hazard'], F['black']], 0.02)
    sh.put(5, q)
    # the citadel and the bridge
    cst = [(4, 8.0, 19.8, 10.5, 19.4, 17.5, 10.7, 17.0), (9, 10.5, 21.6, 12.5, 21.2, 17.5, 12.7, 17.0), (50, 10.5, 21.6, 12.5, 21.2, 17.5, 12.7, 17.0), (55, 8.0, 20.6, 10.5, 20.2, 17.5, 10.7, 17.0)]
    crg = fed_hull('citadel', cst)
    plating(pl, crg, 7, [1], 5.0, 6.5, 0.4, 0.2, PK['pale'], skip=far_box((0, 27, 22), (8.6, 15, 2)))
    for k in (0, 6): plating(pl, crg, k, [1], 4.0, 6.5, 0.4, 0.2, PK['chine'])
    bst = [(12, 4.0, 23.0, 6.5, 22.6, 21.0, 6.7, 20.8), (16, 6.0, 24.2, 8.0, 23.8, 21.0, 8.2, 20.8), (38, 6.0, 24.2, 8.0, 23.8, 21.0, 8.2, 20.8), (42, 4.5, 23.5, 6.5, 23.1, 21.0, 6.7, 20.8)]
    brg = fed_hull('bridge', bst)
    plating(pl, brg, 7, [1], 4.0, 5.5, 0.35, 0.15, PK['pale'])
    A, B_, C, D_, n = quad_of(brg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 3.6, 0.55, F['win'], 0.03)
    for k in (0, 6):
        A, B_, C, D_, n = quad_of(brg, 0, k); decal(lt, (A + B_ + C + D_) / 4, n, (0, 1, 0), 2.0, 0.3, F['win'], 0.03)
    for sx in (1, -1):
        edge_windows(lt, bst, 1 if sx > 0 else 5, 0.5, 16, 38, 1.4, 0.55, 0.32, F['win'], 0.04)
        edge_windows(lt, cst, 1 if sx > 0 else 5, 0.35, 9, 50, 1.8, 0.6, 0.35, F['win'], 0.04)
        edge_windows(lt, cst, 1 if sx > 0 else 5, 0.75, 9, 50, 2.6, 0.6, 0.35, F['win'], 0.04)
        edge_strip(lt, cst, 0 if sx > 0 else 6, 0.04, 9, 50, 0.2, 0.15, F['glow'])
    for x, y, h in ((0, 30, 25.0), (3.6, 21, 24.9), (-3.6, 21, 24.9)):
        bar(dt, (x, y, 24.0), (x, y, h), 0.35, 0.35, F['steel'], up=V(1, 0, 0)); octa(lt, (x, y, h - 0.2), 0.18, F['lamp'] if x == 0 else (F['red'] if x > 0 else F['green']))
    obox(dt, (0, 30, 24.62), (5.2, 0.5, 0.36), F['armor_m']); ocyl(dt, (4.0, 33, 24.2), (4.0, 33, 24.7), 1.3, F['armor_d'], sides=10)
    obox(dt, (-4.4, 34, 24.45), (2.6, 3.4, 0.5), F['armor_m'])
    fed_barbettes(sh, st, r_heavy=7.6)
    fed_reactor(sh, st, 10, half=4.0, grow=0.75)
    fed_dome(sh, 11, 17.5, 6.0)
    # windows down the hull, running and docking lights, hazard marks
    for sx in (1, -1):
        e = 1 if sx > 0 else 5; ch = 0 if sx > 0 else 6
        for u in (0.28, 0.68): edge_windows(lt, st, e, u, -60, 58, 3.0, 0.7, 0.4, F['win'], 0.99, skip=lambda c: abs(c.y - 37.5) < 5)
        for u in (0.35, 0.65): edge_windows(lt, st, ch, u, -60, 58, 3.6, 0.7, 0.4, F['win'], 0.4, skip=lambda c: abs(c.y - 37.5) < 5 or (c.z > 15 and abs(c.y - 29.5) < 27))
        edge_windows(lt, st, e, 0.5, -128, -95, 3.2, 0.7, 0.4, F['win'], 0.35, skip=lambda c: abs(c.y + 105) < 4)
        edge_windows(lt, st, e, 0.5, 88, 124, 3.2, 0.7, 0.4, F['win'], 0.35, skip=lambda c: abs(c.y - 90) < 4)
        edge_strip(lt, st, ch, 0.03, -128, -66, 0.3, 0.2, F['glow']); edge_strip(lt, st, ch, 0.03, 64, 126, 0.3, 0.2, F['glow'])
        edge_strip(lt, st, e, 0.97, -60, 58, 0.3, 0.2, F['glow'], lift=0.38)
        for y in (-140, -75, 75, 120):
            p_, n_ = on_edge(st, e, 0.15, y); octa(lt, p_ + n_ * 0.4, 0.45, F['lamp'])
        stripes(dt, *on_edge(st, ch, 0.5, -125), (0, 1, 0), 4.5, 1.0, 9, [F['hazard'], F['black']], 0.4)
        # a docking port on each side under the citadel
        p_, n_ = on_edge(st, e, 0.5, 18); decal(dt, p_, n_, (0, 1, 0), 3.2, 2.2, F['armor_d'], 0.97); decal(dt, p_, n_, (0, 1, 0), 2.6, 1.6, F['black'], 0.99)
        stripes(dt, p_ + V(0, 0, -2.5), n_, (0, 1, 0), 3.2, 0.3, 8, [F['hazard'], F['black']], 0.98)
    prism(sb, [V(-0.6, 72, -16.6), V(-0.6, 120, -14.4), V(-0.6, 126, -25.0), V(-0.6, 92, -25.0)], (1, 0, 0), 1.2, F['armor_d'], bottom=True)
    octa(lt, (0, 124.5, -24.4), 0.5, F['red']); bar(lt, (0.62, 93, -24.4), (0.62, 123, -24.4), 0.2, 0.25, F['glow'], up=V(1, 0, 0))
    fed_engines(sh, 145.0, [(0, 1.0, 5.4, 6.0, 5.0), (-10.2, 6.4, 3.9, 4.4, 4.6), (10.2, 6.4, 3.9, 4.4, 4.6), (-10.2, -5.6, 3.9, 4.4, 4.6), (10.2, -5.6, 3.9, 4.4, 4.6)],
                ((0, 136.5, 0.5), (34.0, 17.0, 26.0)))
    return sh.done()

def fed_carrier():
    # the carrier: a broad arrowhead hull, its middle flanked by two long hangar wings whose open bays face out to port and starboard
    # (lit inside, guide lights on their decks, hazard-striped lips, bulkheads between the launch bays); a light turret on the bow,
    # the island amidships, the reactor's collar, the shield dome aft, point defence at the four corners, a keel fin, six engines.
    sh = Ship('fed_carrier'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-170, 2.0, 5.0, 3.0, 2.0, -2.0, 2.0, -4.0), (-150, 10.0, 12.0, 20.0, 7.0, 1.0, 10.0, -7.0), (-127, 16.0, 16.0, 34.3, 9.6, 2.2, 15.0, -10.0),
          (-100, 18.0, 19.0, 34.0, 10.0, 0.0, 17.0, -14.0), (-60, 18.0, 19.0, 34.0, 10.0, 0.0, 16.0, -21.0), (80, 18.0, 19.0, 34.0, 10.0, 0.0, 16.0, -21.0),
          (101, 17.0, 19.0, 36.6, 9.6, 2.0, 15.0, -16.0), (128, 15.0, 18.0, 33.0, 9.0, 1.0, 14.0, -13.0), (150, 13.0, 17.0, 27.0, 8.0, 0.0, 12.0, -12.0)]
    rg = fed_hull('hull', st)
    hy0, hy1 = -100.0, 66.0     # the hangar wings, centred on the hangars' y
    tur = sh.p(1); isl = far_box((0, 35, 21), (11.5, 27.5, 3)); dome = far_box(sh.p(9), (8, 8, 8)); collar = far_box((0, 51, 0), (40, 5.6, 40)); pds = [sh.p(i) for i in sh.idx('pd')]
    wings = lambda c: abs(c.x) > 29.5 and hy0 - 1 < c.y < hy1 + 1 and abs(c.z) < 13
    skip = any_of(lambda c: (c - tur).length < 5.2, lambda c: any((c - p_).length < 2.6 for p_ in pds), isl, dome, collar, wings)
    PK = fed_pick()
    plating(pl, rg, 7, range(1, 8), 8.0, 14, 0.6, 0.35, PK['deck'], skip=skip)
    for k in (0, 6): plating(pl, rg, k, range(1, 8), 6.5, 14, 0.6, 0.35, PK['chine'], skip=skip)
    for k in (1, 5): plating(pl, rg, k, [1, 2, 3, 5, 6, 7], 5.0, 13, 0.5, 0.35, PK['side'], skip=skip)
    for k in (2, 4): plating(pl, rg, k, range(1, 8), 9, 18, 0.6, 0.3, PK['low'], skip=skip)
    plating(pl, rg, 3, range(2, 7), 11, 20, 0.6, 0.25, PK['low'])
    # the hangar wings: a roof slab, a floor slab, the back wall, solid ends; the bay between, open to the side
    for sx in (-1, 1):
        X = lambda x: sx * x
        roof = [(X(29.5), 12.0), (X(45.0), 12.0), (X(45.0), 7.0), (X(33.0), 7.0), (X(29.5), 9.5)]
        floor_ = [(X(45.0), -7.0), (X(45.0), -12.0), (X(36.0), -14.0), (X(27.0), -10.5), (X(27.0), -7.0)]
        full = [(X(29.5), 12.0), (X(45.0), 12.0), (X(45.0), -12.0), (X(36.0), -14.0), (X(27.0), -10.5), (X(27.0), 9.5)]
        if sx < 0: roof, floor_, full = roof[::-1], floor_[::-1], full[::-1]
        ext_xz(sb, roof, hy0 + 8, hy1 - 8, F['armor'], mcap=F['armor_d']); ext_xz(sb, floor_, hy0 + 8, hy1 - 8, F['armor'], mcap=F['armor_d'])
        ext_xz(sb, [(X(33.0), 7.0), (X(36.5), 7.0), (X(36.5), -7.0), (X(33.0), -7.0)][::sx], hy0 + 8, hy1 - 8, F['bay'])
        ext_xz(sb, full, hy0, hy0 + 8, F['armor'], mcap=F['armor_d']); ext_xz(sb, full, hy1 - 8, hy1, F['armor'], mcap=F['armor_d'])
        # plates on the roof and the floor's underside, the bay's lights and bulkheads
        wr = [ringY(hy0, [(X(30.5), 12.0), (X(44.5), 12.0)]), ringY(hy1, [(X(30.5), 12.0), (X(44.5), 12.0)])]
        plating(pl, wr, 0, [0], 7.0, 11, 0.5, 0.3, band_pick(F['pale'], F['armor_m'], ((F['plate'], 0.08),), 41), out=(0, 0, 1))
        wf = [ringY(hy0, [(X(44.5), -12.0), (X(36.5), -13.8)]), ringY(hy1, [(X(44.5), -12.0), (X(36.5), -13.8)])]
        plating(pl, wf, 0, [0], 8.0, 12, 0.5, 0.25, PK['low'], out=(0, 0, -1))
        nb = 5; by0, by1 = hy0 + 8, hy1 - 8; bw = (by1 - by0) / nb
        for j in range(nb + 1):
            y = by0 + bw * j
            if 0 < j < nb: obox(sb, (X(41.0), y, 0), (8.0, 1.6, 14.2), F['armor_d'])
        for j in range(nb):
            yc = by0 + bw * (j + 0.5)
            decal(sb, (X(36.5), yc, 4.0), (sx, 0, 0), (0, 1, 0), bw * 0.4, 0.3, F['baylit'], 0.02)     # (in the structure: the far copy keeps its bays lit)
            decal(sb, (X(36.5), yc, -2.5), (sx, 0, 0), (0, 1, 0), bw * 0.4, 0.2, F['baylit'], 0.02)
            decal(dt, (X(36.5), yc, 1.0), (sx, 0, 0), (0, 1, 0), bw * 0.3, 1.6, F['black'], 0.02)
            decal(lt, (X(40.5), yc, 6.95), (0, 0, -1), (0, 1, 0), bw * 0.38, 0.25, F['baylit'], 0.02)
            for lane in (-1, 1):
                for m_ in range(5):
                    decal(lt, (X(37.3 + m_ * 1.75), yc + lane * bw * 0.22, -6.98), (0, 0, 1), (1, 0, 0), 0.35, 0.22, F['glow'] if m_ < 4 else F['hazard'], 0.02)
            stripes(dt, (X(44.97), yc, -7.6), (sx, 0, 0), (0, 1, 0), bw * 0.46, 0.45, 12, [F['hazard'], F['black']], 0.02)
            stripes(dt, (X(44.97), yc, 7.6), (sx, 0, 0), (0, 1, 0), bw * 0.46, 0.45, 12, [F['hazard'], F['black']], 0.02)
        bar(lt, (X(44.8), by0 + 1, -7.1), (X(44.8), by1 - 1, -7.1), 0.25, 0.2, F['glow']); bar(lt, (X(44.8), by0 + 1, 7.1), (X(44.8), by1 - 1, 7.1), 0.25, 0.2, F['glow'], up=V(0, 0, -1))
        for y in (hy0 + 2, hy1 - 2): octa(lt, (X(44.5), y, 11.4), 0.45, F['red'] if sx > 0 else F['green'])
        for y in (hy0 + 4, hy1 - 4): windows(lt, (X(44.97), y - 2.5, 2.0), (X(44.97), y + 2.5, 2.0), (sx, 0, 0), 3, 0.7, 0.4, F['win'], 0.02)
        windows(lt, (X(44.97), hy0 + 1, -3.0), (X(44.97), hy0 + 7, -3.0), (sx, 0, 0), 3, 0.7, 0.4, F['win'], 0.02)
    for i in sh.idx('hangar'): q = sh.p(i); sh.put(i, V(q.x, q.y, q.z))
    # the island
    ist = [(8, 6.0, 22.6, 9.0, 22.1, 18.5, 9.2, 18.2), (14, 8.5, 24.3, 11.0, 23.8, 18.5, 11.2, 18.2), (56, 8.5, 24.3, 11.0, 23.8, 18.5, 11.2, 18.2), (62, 6.0, 23.4, 9.0, 23.0, 18.5, 9.2, 18.2)]
    irg = fed_hull('island', ist)
    plating(pl, irg, 7, [1], 4.5, 6.0, 0.35, 0.15, PK['pale'], skip=far_box((0, 36, 24), (3, 7, 2)))
    A, B_, C, D_, n = quad_of(irg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 5.0, 0.6, F['win'], 0.03)
    for k in (0, 6):
        A, B_, C, D_, n = quad_of(irg, 0, k); decal(lt, (A + B_ + C + D_) / 4, n, (0, 1, 0), 2.0, 0.3, F['win'], 0.03)
    for sx in (1, -1):
        edge_windows(lt, ist, 1 if sx > 0 else 5, 0.4, 14, 56, 1.6, 0.6, 0.35, F['win'], 0.04)
        edge_windows(lt, ist, 1 if sx > 0 else 5, 0.8, 14, 56, 2.4, 0.6, 0.35, F['win'], 0.04)
        edge_strip(lt, ist, 0 if sx > 0 else 6, 0.04, 14, 56, 0.2, 0.15, F['glow'])
    for x, y in ((0, 36), (4.0, 24), (-4.0, 24)):
        bar(dt, (x, y, 24.2), (x, y, 25.0), 0.35, 0.35, F['steel'], up=V(1, 0, 0)); octa(lt, (x, y, 24.8), 0.18, F['lamp'] if x == 0 else (F['red'] if x > 0 else F['green']))
    obox(dt, (0, 36, 24.65), (6.0, 0.5, 0.3), F['armor_m']); ocyl(dt, (5.2, 46, 24.2), (5.2, 46, 24.75), 1.6, F['armor_d'], sides=10)
    fed_barbettes(sh, st, r_light=4.6)
    fed_reactor(sh, st, 8, half=4.0, grow=0.75)
    fed_dome(sh, 9, 18.3, 5.8)
    # the bow: the deck's landing lights, hull windows, running and docking lights
    for sx in (1, -1):
        e = 1 if sx > 0 else 5; ch = 0 if sx > 0 else 6
        edge_windows(lt, st, e, 0.5, -146, -104, 3.2, 0.7, 0.4, F['win'], 0.4, skip=lambda c: abs(c.y + 127.5) < 4)
        edge_windows(lt, st, e, 0.5, 70, 146, 3.2, 0.7, 0.4, F['win'], 0.4, skip=lambda c: abs(c.y - 102) < 4)
        for u in (0.3, 0.6): edge_windows(lt, st, ch, u, -140, 146, 4.0, 0.7, 0.4, F['win'], 0.4, skip=lambda c: (hy0 - 2 < c.y < hy1 + 2 and abs(c.x) > 28) or abs(c.y - 51) < 5)
        edge_strip(lt, st, ch, 0.03, -165, -102, 0.3, 0.2, F['glow']); edge_strip(lt, st, ch, 0.03, 70, 148, 0.3, 0.2, F['glow'])
        for y in (-150, 120, 140):
            p_, n_ = on_edge(st, e, 0.2, y); octa(lt, p_ + n_ * 0.4, 0.45, F['lamp'])
        stripes(dt, *on_edge(st, ch, 0.5, -140), (0, 1, 0), 5.0, 1.0, 10, [F['hazard'], F['black']], 0.4)
    for j in range(9): decal(lt, (0, -160 + j * 5.5, interp_st(st, -160 + j * 5.5)[1]), (0, 0, 1), (1, 0, 0), 0.6, 0.6, F['glow'] if j % 3 else F['hazard'], 0.4)
    prism(sb, [V(-0.6, 84, -19.5), V(-0.6, 140, -12.6), V(-0.6, 146, -25.0), V(-0.6, 108, -25.0)], (1, 0, 0), 1.2, F['armor_d'], bottom=True)
    octa(lt, (0, 144.5, -24.4), 0.5, F['red']); bar(lt, (0.62, 109, -24.4), (0.62, 143, -24.4), 0.2, 0.25, F['glow'], up=V(1, 0, 0))
    fed_engines(sh, 166.0, [(x, z, 4.4, 5.0, 4.0) for x in (-13.0, 0.0, 13.0) for z in (6.6, -5.4)], ((0, 158.0, 0.6), (44.0, 16.0, 26.0)))
    return sh.done()

def fed_transport():
    # the troop transport: bulky. A blunt armoured command section at the bow, a spine carrying three great troop modules, each
    # ribbed, hatched and marked, the point defence on the middle one, the engine section at the stern with four big bells.
    sh = Ship('fed_transport'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    cst = [(-80, 2.0, 4.0, 3.0, 2.0, -3.0, 2.0, -5.0), (-72, 6.5, 9.0, 10.0, 5.0, -6.0, 7.0, -9.0), (-58, 8.5, 11.5, 13.0, 6.0, -8.0, 9.0, -11.5), (-46, 8.5, 11.5, 13.0, 6.0, -8.0, 9.0, -11.5)]
    crg = fed_hull('command', cst); PK = fed_pick()
    fed_plate_all(pl, crg, [1, 2], (5.0, 7.0), 0.2)
    A, B_, C, D_, n = quad_of(crg, 0, 7); decal(lt, bil(A, B_, C, D_, 0.5, 0.7), n, (1, 0, 0), 4.0, 0.5, F['win'], 0.25)
    for sx in (1, -1):
        edge_windows(lt, cst, 1 if sx > 0 else 5, 0.3, -70, -48, 1.6, 0.6, 0.35, F['win'], 0.25)
        edge_windows(lt, cst, 0 if sx > 0 else 6, 0.5, -68, -48, 2.0, 0.6, 0.35, F['win'], 0.25)
        p_, n_ = on_edge(cst, 1 if sx > 0 else 5, 0.5, -76); octa(lt, p_ + n_ * 0.2, 0.3, F['lamp'])
    bar(dt, (0, -52, 11.5), (0, -52, 17.0), 0.3, 0.3, F['steel'], up=V(1, 0, 0)); obox(dt, (0, -52, 15.6), (4.0, 0.4, 0.3), F['armor_m']); octa(lt, (0, -52, 16.75), 0.2, F['red'])
    obox(sb, (0, 0, -1.0), (10, 104, 10), F['armor_d'], mtop=F['armor'])
    mods = [(-48.0, -21.0), (-19.0, 8.0), (10.0, 37.0)]
    for j, (y0, y1) in enumerate(mods):
        mst = [(y0, 15.45, 14.0, 18.55, 11.0, -11.6, 15.45, -14.8), (y0 + 1.5, 16.45, 15.0, 19.55, 12.0, -12.6, 16.45, -15.8), (y1 - 1.5, 16.45, 15.0, 19.55, 12.0, -12.6, 16.45, -15.8), (y1, 15.45, 14.0, 18.55, 11.0, -11.6, 15.45, -14.8)]
        mrg = fed_hull('module%d' % j, mst, em=[F['armor'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor_d'], F['armor'], F['seam']])
        pdq = sh.p(1)
        plating(pl, mrg, 7, [1], 7.0, 8.0, 0.4, 0.25, PK['deck'], skip=lambda c: (c - pdq).length < 2.6)
        for k in (0, 6): plating(pl, mrg, k, [1], 4.0, 8.0, 0.4, 0.25, PK['chine'])
        for k in (1, 5): plating(pl, mrg, k, [1], 8.0, 7.5, 0.4, 0.4, PK['side'], hvar=0.1, skip=lambda c: abs(c.y - (y0 + y1) / 2) < 3.4 and c.z < 6)
        for k in (2, 4): plating(pl, mrg, k, [1], 5.0, 9.0, 0.4, 0.25, PK['low'])
        plating(pl, mrg, 3, [1], 11.0, 9.0, 0.4, 0.25, PK['low'])
        for sx in (1, -1):
            yc = (y0 + y1) / 2; x = sx * 19.55
            decal(dt, (x, yc, -1.5), (sx, 0, 0), (0, 1, 0), 3.2, 5.0, F['armor_d'], 0.0); decal(dt, (x, yc, -1.5), (sx, 0, 0), (0, 1, 0), 2.6, 4.4, F['black'], 0.03)
            stripes(dt, (x, yc, 3.9), (sx, 0, 0), (0, 1, 0), 3.2, 0.35, 8, [F['hazard'], F['black']], 0.03)
            octa(lt, (sx * 19.75, yc - 3.6, 4.4), 0.22, F['lamp']); octa(lt, (sx * 19.75, yc + 3.6, 4.4), 0.22, F['lamp'])
            windows(lt, (sx * 19.55, y0 + 2.5, 8.6), (sx * 19.55, y1 - 2.5, 8.6), (sx, 0, 0), 10, 0.55, 0.32, F['win'], 0.44)
            decal(lt, (sx * 19.0, yc, 13.8), V(sx, 0, 1), (0, 1, 0), (y1 - y0) * 0.38, 0.12, F['glow'], 0.3)
        for sx in (-1, 1):
            obox(sb, (sx * 12.0, (y0 + y1) / 2, -16.4), (3.0, 6.0, 1.2), F['armor_d'])
    fed_barbettes(sh, [(-19.0, 16.3, 15.0, 19.4, 12.0, -12.6, 16.3, -15.8), (8.0, 16.3, 15.0, 19.4, 12.0, -12.6, 16.3, -15.8)])
    est = [(39, 8.0, 10.0, 12.0, 6.0, -6.0, 8.0, -10.0), (48, 10.0, 12.0, 15.0, 7.0, -8.0, 10.0, -12.0), (66, 10.0, 12.0, 15.0, 7.0, -8.0, 10.0, -12.0), (70, 9.0, 11.0, 14.0, 6.0, -7.0, 9.0, -11.0)]
    erg = fed_hull('engines', est)
    fed_plate_all(pl, erg, [1, 2], (5.0, 7.0), 0.22)
    for sx in (1, -1):
        edge_strip(lt, est, 0 if sx > 0 else 6, 0.03, 48, 66, 0.2, 0.15, F['glow'])
        p_, n_ = on_edge(est, 1 if sx > 0 else 5, 0.5, 57); octa(lt, p_ + n_ * 0.3, 0.32, F['red'] if sx > 0 else F['green'])
        edge_strip(lt, cst, 0 if sx > 0 else 6, 0.03, -72, -47, 0.2, 0.15, F['glow'])
    fed_engines(sh, 77.6, [(x, z, 3.0, 3.4, 2.4) for x in (-5.0, 5.0) for z in (4.2, -4.2)], ((0, 73.8, 0.0), (22.0, 7.6, 18.0)))
    return sh.done()

# ================================================================ THE FOUNDRY
def fd_pick():
    return dict(top=chooser(D['iron_hi'], ((D['iron'], 0.35), (D['iron_d'], 0.1)), 21), side=chooser(D['iron'], ((D['iron_hi'], 0.25), (D['iron_d'], 0.2)), 22),
                low=chooser(D['iron_d'], ((D['iron'], 0.3),), 23), dark=chooser(D['iron_d'], ((D['dark'], 0.3),), 24))
FD_EM = [D['iron_d'], D['iron_d'], D['dark'], D['dark'], D['dark'], D['iron_d'], D['iron_d'], D['seam']]
FD_EM_LOD = [D['iron'], D['iron'], D['iron_d'], D['iron_d'], D['iron_d'], D['iron'], D['iron'], D['iron_hi']]
def fd_hull(name, st, caps=(True, True), x0=0.0, z0=0.0, em=None, em_lod=None):
    rg = hull_rings(st, x0, z0); cp = (D['iron_d'] if caps[0] else None, D['iron_d'] if caps[1] else None)
    a = MB(name, only='full'); hull(a, rg, em or FD_EM, caps=cp); a.done()
    b = MB(name + '_far', only='lod'); hull(b, rg, em_lod or FD_EM_LOD, caps=cp); b.done()
    return rg
def fd_plate_all(pl, rg, spans, size, h, skip=None, riv=None, low=True, PK=None):
    """Heavy plates over a Foundry hull, rivets down the sides' plates."""
    PK = PK or fd_pick(); pw, plen = size; g = max(0.3, min(pw, plen) * 0.08)
    plating(pl, rg, 7, spans, pw, plen, g, h, PK['top'], skip=skip)
    for k in (0, 6): plating(pl, rg, k, spans, pw, plen, g, h, PK['top'], skip=skip)
    for k in (1, 5): plating(pl, rg, k, spans, pw * 1.2, plen, g, h, PK['side'], skip=skip, riv=riv)
    if low:
        for k in (2, 4): plating(pl, rg, k, spans, pw * 1.5, plen * 1.4, g, h * 0.8, PK['low'], skip=skip)
def fd_barbettes(sh, st, r_heavy=8.4, r_art=10.4, r_pd=1.8):
    for i, p in enumerate(sh.S['parts']):
        if p['kind'] not in ('pd', 'turret', 'artillery'): continue
        if sh.mounts[i] is not None: continue
        q = sh.p(i); s = interp_st(st, q.y)
        r = r_pd if p['kind'] == 'pd' else (r_art if p['kind'] == 'artillery' else r_heavy)
        if p['u'] > 0.5: up = V(0, 0, 1); depth = q.z - s[1] + 1.0
        elif p['u'] < -0.5: up = V(0, 0, -1); depth = s[6] - q.z + 1.0
        else: up = V(1 if q.x > 0 else -1, 0, 0); depth = abs(q.x) - s[2] + 1.0
        barbette(sh.sb, q, up, r, max(depth, 1.0), D['iron_d'], sides=12 if r < 3 else 20, mtop=D['iron'])
        n = 12 if r > 3 else 6
        for k in range(n):
            a = TAU * (k + 0.5) / n; _, t1, t2 = frame_of(up)
            rad = t1 * math.cos(a) + t2 * math.sin(a); decal(sh.dt, q - up * min(0.6, depth * 0.4) + rad * r, rad, up, r * 0.06, r * 0.06, D['rivet'], 0.04)
        sh.put(i, q, up)
def fd_reactor(sh, st, i, half=5.0, grow=1.0):
    """The reactor's housing: a riveted iron collar round the hull, furnace vents glowing down its sides and keel."""
    q = sh.p(i); y0, y1 = q.y - half, q.y + half; rg = []
    for y in (y0, y1):
        s = interp_st(st, y); g = grow
        rg.append(ringY(y, prof8(s[0] + g * 0.7, s[1] + g, s[2] + g, s[3] + g * 0.5, s[4] - g * 0.5, s[5] + g * 0.7, s[6] - g)))
    hull(sh.sb, rg, [D['iron_d'], D['iron'], D['iron'], D['dark'], D['iron'], D['iron'], D['iron_d'], D['iron_d']], caps=(D['dark'], D['dark']))
    for k in (1, 5, 3, 2, 4):
        for jj in (-1, 1):
            p, n = on_edge(st, k, 0.5, q.y + jj * half * 0.45); p = p + n * (grow + 0.02)
            vent(sh.dt, p, n, (0, 1, 0), half * 0.36, max(0.7, half * 0.28), 4, D['grille'], D['vent'], 0.02)
        p, n = on_edge(st, k, 0.0, q.y)
        rivets(sh.dt, on_edge(st, k, 0.05, y0 + 0.3)[0] + n * grow, on_edge(st, k, 0.95, y0 + 0.3)[0] + n * grow, n, 6, 0.14 * half / 4, D['rivet'], 0.05)
    sh.put(i, q)
def fd_engines(sh, y_face, nozzles, block):
    c, size = block; c = Vector(c)
    rg = housing(sh.sb, c, size, 0.96, [D['iron'], D['iron_d'], D['dark'], D['dark'], D['dark'], D['iron_d'], D['iron'], D['iron_hi']], D['dark'], ch=0.12)
    plating(sh.pl, rg, 7, [0], max(3.0, size[0] / 3), size[1] / 2, max(0.3, size[0] * 0.015), max(0.15, size[2] * 0.01), fd_pick()['top'])
    for sx in (-1, 1):
        vent(sh.dt, c + V(sx * size[0] / 2 * 0.98, 0, size[2] * 0.15), (sx, 0, 0), (0, 1, 0), size[1] * 0.3, size[2] * 0.14, 4, D['grille'], D['vent'], 0.03)
        rivets(sh.dt, c + V(sx * size[0] / 2 * 0.998, -size[1] * 0.45, -size[2] * 0.25), c + V(sx * size[0] / 2 * 0.962, size[1] * 0.45, -size[2] * 0.25), (sx, 0, 0), 8, size[2] * 0.012, D['rivet'], 0.03)
    for x, z, r0, r1, L in nozzles:
        nozzle(sh.sb, (x, y_face, z), (0, 1, 0), r0, r1, L, D['dark'], D['black'], D['eng'], sides=4, square=True)
def fd_lamps(lt, st, k, u, y0, y1, step, size, x0=0.0, z0=0.0, lift=0.1, skip=None):
    """A row of small amber lamps along a hull edge (the Foundry's machines have sensor ports, not windows)."""
    edge_windows(lt, st, k, u, y0, y1, step, size, size, D['amber'], lift, skip=skip, x0=x0, z0=z0)

def fd_corvette():
    # the Picket: a short slab of armour behind a broad sloped ram, a heavy gun in the ram's face, point defence on raked shoulder
    # blisters, a brow block with its sensor slits, a keel slab, four square engines at the stern.
    sh = Ship('foundry_corvette'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-40, 4.0, 1.5, 5.0, 0.5, -3.0, 4.0, -4.0), (-34, 6.0, 4.5, 8.0, 2.5, -4.5, 6.0, -6.0), (-22, 7.0, 6.0, 9.2, 3.6, -5.2, 7.0, -7.0), (20, 7.0, 6.0, 9.2, 3.6, -5.2, 7.0, -7.0), (30, 6.6, 5.6, 8.8, 3.2, -5.0, 6.6, -6.6)]
    rg = fd_hull('hull', st)
    blist = lambda c: abs(c.x) > 7.0 and -17 < c.y < 1 and c.z > -3.6
    fd_plate_all(pl, rg, range(0, 4), (4.6, 7.5), 0.22, skip=any_of(blist, far_box((0, 8, 6), (4.4, 8.6, 3))), riv=(3, 0.1, D['rivet']))
    for i in sh.idx('pd'):
        q = sh.p(i); sx = 1 if q.x > 0 else -1; up = V(sx, 0, 1).normalized()
        poly = [(7.2, 5.85), (9.8, 4.8), (12.94, 1.6), (12.94, -1.4), (9.0, -3.5)]
        poly = [(sx * x, z) for x, z in poly][::sx]
        ext_xz(sb, poly, q.y - 8, q.y + 8, D['iron'], mcap=D['iron_d'])
        barbette(sb, q, up, 1.8, 0.9, D['iron_d'], sides=12, mtop=D['iron'])
        rivets(dt, (sx * 12.94, q.y - 7.5, 0.1), (sx * 12.94, q.y + 7.5, 0.1), (sx, 0, 0), 8, 0.1, D['rivet'], 0.04)
        decal(lt, (sx * 12.94, q.y + 4.0, -0.4), (sx, 0, 0), (0, 1, 0), 0.25, 0.25, D['amber'], 0.04)
        sh.put(i, q, up)
    # the brow block, the keel slab
    hull(sb, hull_rings([(0, 2.6, 8.4, 4.0, 7.9, 5.6, 4.0, 5.4), (2.0, 3.4, 9.0, 4.4, 8.4, 5.6, 4.4, 5.4), (16.0, 3.4, 9.0, 4.4, 8.4, 5.6, 4.4, 5.4), (17.0, 2.8, 8.6, 3.8, 8.1, 5.6, 3.8, 5.4)]),
         [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['iron_hi']], caps=(D['iron_d'], D['iron_d']))
    for x in (-2.2, 0, 2.2): decal(lt, (x, 0.95, 8.1), V(0, -1, 0.6), (1, 0, 0), 0.6, 0.12, D['amber'], 0.03)
    vent(dt, (0, 17.0, 6.9), (0, 1, 0), (1, 0, 0), 2.8, 0.9, 3, D['grille'], D['vent'], 0.03)
    obox(sb, (0, 0, -7.8), (5.0, 36, 2.4), D['iron_d'], mtop=D['dark'])
    rivets(dt, (2.5, -17, -7.8), (2.5, 17, -7.8), (1, 0, 0), 12, 0.1, D['rivet']); rivets(dt, (-2.5, -17, -7.8), (-2.5, 17, -7.8), (-1, 0, 0), 12, 0.1, D['rivet'])
    # the fixed light mass driver in the ram
    bar(sb, (0, -30, -1.4), (0, -39.9, -1.4), 2.0, 2.0, D['dark']); obox(dt, (0, -39.4, -1.4), (2.6, 1.0, 2.6), D['steel'])
    disc(dt, (0, -39.9, -1.4), (0, -1, 0), 0.65, 8, D['black'], 0.02)
    for sx in (1, -1):
        fd_lamps(lt, st, 1 if sx > 0 else 5, 0.35, -20, 20, 4.0, 0.32, lift=0.3, skip=lambda c: -17 < c.y < 1)
        vent(dt, *on_edge(st, 1 if sx > 0 else 5, 0.55, 12), (0, 1, 0), 4.0, 1.0, 4, D['grille'], D['vent'], 0.3)
        p_, n_ = on_edge(st, 0 if sx > 0 else 6, 0.5, -37); octa(lt, p_ + n_ * 0.2, 0.25, D['lamp'])
    fd_engines(sh, 37.4, [(x, z, 2.2, 2.5, 2.6) for x in (-3.3, 3.3) for z in (2.3, -2.6)], ((0, 34.0, -0.3), (14.0, 8.0, 10.6)))
    return sh.done()

def fd_frigate():
    # the Lancer: the spinal driver is the ship. A square barrel in a riveted jacket runs from the muzzle brake at the bow back into a
    # blocky body, ringed every few metres by field coils with furnace light between them; capacitor banks on the flanks, a radiator
    # block on the back, the point defence on top, three square engines.
    sh = Ship('foundry_frigate'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-14, 6.0, 6.0, 9.0, 4.0, -5.0, 6.0, -7.0), (-6, 9.0, 10.0, 12.0, 7.0, -8.0, 9.0, -10.0), (40, 9.0, 10.8, 12.0, 8.0, -8.5, 9.0, -11.0), (56, 8.0, 10.0, 11.0, 7.0, -7.5, 8.0, -10.0)]
    rg = fd_hull('body', st)
    pdq = sh.p(2)
    fd_plate_all(pl, rg, range(0, 3), (4.0, 6.0), 0.3, skip=any_of(lambda c: (c - pdq).length < 2.6, far_box((0, 28, 11), (3.6, 8.6, 2)), lambda c: abs(c.x) > 10.5 and abs(c.z + 2) < 3.2), riv=(3, 0.12, D['rivet']))
    # the barrel
    bst = [(-69.9, 3.0, 4.0, 4.0, 3.0, -3.0, 3.0, -4.0), (-14, 3.4, 4.4, 4.4, 3.4, -3.4, 3.4, -4.4)]
    brg = hull_rings(bst); hull(sb, brg, [D['iron_d'], D['steel'], D['iron_d'], D['dark'], D['iron_d'], D['steel'], D['iron_d'], D['iron']], caps=(D['dark'], None))
    plating(pl, brg, 7, [0], 6.0, 5.0, 0.3, 0.25, chooser(D['iron_hi'], ((D['iron'], 0.3),), 31), riv=(4, 0.12, D['rivet']))
    for k in (1, 5): plating(pl, brg, k, [0], 6.0, 5.0, 0.3, 0.25, chooser(D['iron'], ((D['iron_d'], 0.25),), 32 + k), riv=(4, 0.12, D['rivet']))
    for j, y in enumerate(range(-58, -14, 7)):
        s = interp_st(bst, y)
        cst = [(y, s[0] + 0.9, s[1] + 0.9, s[2] + 0.9, s[3] + 0.6, s[4] - 0.6, s[5] + 0.9, s[6] - 0.9), (y + 2.4, s[0] + 0.9, s[1] + 0.9, s[2] + 0.9, s[3] + 0.6, s[4] - 0.6, s[5] + 0.9, s[6] - 0.9)]
        hull(sb, hull_rings(cst), [D['dark'], D['iron_d'], D['dark'], D['dark'], D['dark'], D['iron_d'], D['dark'], D['dark']], caps=(D['dark'], D['dark']))
        for sx in (-1, 1): decal(lt, (sx * (s[2] + 0.02), y + 3.6, 0), (sx, 0, 0), (0, 0, 1), 2.0, 0.22, D['vent'], 0.3)
        decal(lt, (0, y + 3.6, s[1] + 0.02), (0, 0, 1), (1, 0, 0), 2.0, 0.22, D['vent'], 0.3)
    # the muzzle brake (the spinal part)
    mst = [(-69.95, 4.0, 5.2, 5.2, 4.0, -4.0, 4.0, -5.2), (-62, 4.0, 5.2, 5.2, 4.0, -4.0, 4.0, -5.2)]
    hull(sb, hull_rings(mst), [D['iron_d'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron_d'], D['iron_hi']], caps=(D['dark'], D['iron_d']))
    disc(dt, (0, -69.95, 0), (0, -1, 0), 2.4, 8, D['black'], 0.02); annulus(lt, (0, -69.95, 0), (0, -1, 0), 2.45, 2.8, 8, [D['hot']], 0.03)
    for sx in (-1, 1):
        for z in (-2.4, 0, 2.4): decal(dt, (sx * 5.2, -66, z), (sx, 0, 0), (0, 1, 0), 2.6, 0.5, D['black'], 0.03)
    sh.put(1, V(0, -63, 0))
    # capacitor banks on the flanks
    for sx in (-1, 1):
        x = sx * 12.7
        ocyl(sb, (x, -6, -2), (x, 38, -2), 2.25, D['steel'], sides=10)
        for y in (-4, 6, 16, 26, 36): ocyl(sb, (x, y, -2), (x, y + 1.5, -2), 2.42, D['iron_d'], sides=10)
        for y in (1, 11, 21, 31): decal(lt, (x + sx * 2.14, y, -2), (sx, 0, 0), (0, 1, 0), 2.4, 0.3, D['amber'], 0.03)
        fd_lamps(lt, st, 0 if sx > 0 else 6, 0.5, -4, 52, 5.0, 0.34, lift=0.4)
        p_, n_ = on_edge(st, 1 if sx > 0 else 5, 0.2, 47); vent(dt, p_, n_, (0, 1, 0), 4.0, 1.0, 4, D['grille'], D['vent'], 0.35)
    # radiator block, the point defence
    hull(sb, hull_rings([(19.0, 2.4, 12.6, 3.2, 12.2, 10.0, 3.2, 9.8), (21.0, 2.8, 13.0, 3.6, 12.6, 10.0, 3.6, 9.8), (35.0, 2.8, 13.0, 3.6, 12.6, 10.0, 3.6, 9.8), (37.0, 2.4, 12.6, 3.2, 12.2, 10.0, 3.2, 9.8)]),
         [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['iron_hi']], caps=(D['iron_d'], D['iron_d']))
    for sx in (-1, 1): vent(dt, (sx * 3.6, 28, 11.3), (sx, 0, 0), (0, 1, 0), 6.0, 0.9, 3, D['grille'], D['vent'], 0.03)
    fd_barbettes(sh, st)
    obox(sb, (0, 22, -11.5), (4.0, 56, 3.0), D['iron_d'], mtop=D['dark'])
    fd_engines(sh, 68.0, [(-5.6, 0.0, 3.0, 3.3, 2.0), (5.6, 0.0, 3.0, 3.3, 2.0), (0.0, 0.0, 2.6, 2.9, 2.0)], ((0, 62.0, 0.0), (18.0, 12.0, 16.0)))
    return sh.done()

def fd_destroyer():
    # the Breaker: a great sloped slab of armour across the whole bow, wider and taller than the hull behind it; two heavy turrets on
    # the deck behind its shelter, point defence on blisters in its lee, the reactor's furnace collar, a blocky command tower aft,
    # a keel slab, four square engines.
    sh = Ship('foundry_destroyer'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-80, 9.0, 12.0, 13.0, 8.0, -8.0, 9.0, -12.0), (-60, 10.0, 14.0, 14.0, 9.0, -9.0, 10.0, -14.0), (60, 10.0, 14.0, 14.0, 9.0, -9.0, 10.0, -14.0), (78, 9.0, 13.0, 13.0, 8.0, -8.0, 9.0, -13.0)]
    rg = fd_hull('hull', st)
    tur = [sh.p(i) for i in sh.idx('turret')]; tower = far_box((0, 62, 15), (7.6, 15.6, 3.5)); collar = far_box((0, 40, 0), (20, 5.6, 20))
    fd_plate_all(pl, rg, range(0, 3), (5.0, 8.0), 0.4, skip=any_of(lambda c: any((c - t).length < 8.8 for t in tur), tower, collar, lambda c: abs(c.x) > 12.5 and -69 < c.y < -51 and c.z > 1), riv=(4, 0.15, D['rivet']))
    # the slab
    slab = [(-99.5, -12.0), (-97.5, -16.0), (-80, -16.0), (-80, 16.0), (-89.5, 16.0)]
    ext_yz(sb, slab, -19.95, 19.95, D['iron'], mcap=D['iron_d'])
    face_n = V(0, -28.0, 10.0).normalized()     # the sloped face looks forward and up
    for j in range(4):
        for k_ in range(5):
            u0, u1 = j / 4, (j + 1) / 4; x0, x1 = -19.4 + k_ * 7.8 + 0.3, -19.4 + (k_ + 1) * 7.8 - 0.3
            a = V(0, -99.5, -12).lerp(V(0, -89.5, 16), u0 + 0.01); b = V(0, -99.5, -12).lerp(V(0, -89.5, 16), u1 - 0.01)
            prism(pl, [V(x0, a.y, a.z), V(x1, a.y, a.z), V(x1, b.y, b.z), V(x0, b.y, b.z)], face_n, 0.5, (D['iron_hi'] if (j + k_) % 3 else D['iron']))
            rivets(pl, V(x0 + 0.4, a.y, a.z) + face_n * 0.5, V(x0 + 0.4, b.y, b.z) + face_n * 0.5, face_n, 4, 0.16, D['rivet'], 0.03)
    for sx in (-1, 1):
        rivets(dt, (sx * 19.95, -96.5, -14), (sx * 19.95, -82, -14), (sx, 0, 0), 7, 0.16, D['rivet'], 0.04); rivets(dt, (sx * 19.95, -82, -13), (sx * 19.95, -82, 13), (sx, 0, 0), 9, 0.16, D['rivet'], 0.04)
        for x in (sx * 6, sx * 14): decal(lt, (x, -99.5 + 15.0 / 28 * 10, 3.0), face_n, (1, 0, 0), 1.6, 0.25, D['amber'], 0.62)
        octa(lt, (sx * 19.5, -89.0, 15.55), 0.4, D['lamp'])
    vent(dt, (0, -80.0, 9.0), (0, 1, 0), (1, 0, 0), 5.0, 2.0, 4, D['grille'], D['vent'], 0.03)
    # point defence blisters in the slab's lee
    for i in sh.idx('pd'):
        q = sh.p(i); sx = 1 if q.x > 0 else -1
        obox(sb, (sx * 15.5, q.y, q.z), (3.4, 14.0, 6.4), D['iron'], mtop=D['iron_hi'])
        rivets(dt, (sx * 17.2, q.y - 6.5, q.z - 2.6), (sx * 17.2, q.y + 6.5, q.z - 2.6), (sx, 0, 0), 8, 0.12, D['rivet'])
        barbette(sb, q, (sx, 0, 0), 1.8, 1.0, D['iron_d'], sides=12, mtop=D['iron']); sh.put(i, q, V(sx, 0, 0))
    fd_barbettes(sh, st)
    fd_reactor(sh, st, 5, half=4.5, grow=1.0)
    # command tower
    tst = [(48, 5.0, 16.6, 7.0, 16.0, 13.5, 7.0, 13.2), (51, 6.0, 17.6, 7.6, 17.0, 13.5, 7.6, 13.2), (74, 6.0, 17.6, 7.6, 17.0, 13.5, 7.6, 13.2), (77, 5.0, 17.0, 7.0, 16.4, 13.5, 7.0, 13.2)]
    trg = hull_rings(tst); hull(sb, trg, [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['iron_hi']], caps=(D['iron_d'], D['iron_d']))
    plating(pl, trg, 7, [1], 4.0, 5.5, 0.35, 0.25, fd_pick()['top'], riv=(3, 0.12, D['rivet']))
    A, B_, C, D_, n = quad_of(trg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 4.0, 0.35, D['amber'], 0.03)
    for sx in (-1, 1): fd_lamps(lt, tst, 1 if sx > 0 else 5, 0.5, 52, 73, 3.0, 0.32, lift=0.05)
    bar(dt, (3.0, 66, 17.6), (3.0, 66, 18.0), 0.4, 0.4, D['steel'], up=V(1, 0, 0)); obox(dt, (-2.6, 68, 17.8), (2.4, 3.0, 0.4), D['dark'])
    for sx in (1, -1):
        fd_lamps(lt, st, 1 if sx > 0 else 5, 0.3, -76, 76, 5.0, 0.4, lift=0.45, skip=lambda c: -70 < c.y < -50 or abs(c.y - 40) < 6)
        for y in (-30, 0, 66): vent(dt, *on_edge(st, 1 if sx > 0 else 5, 0.6, y), (0, 1, 0), 4.5, 1.2, 4, D['grille'], D['vent'], 0.45)
    obox(sb, (0, 10, -15.0), (5.0, 100, 6.0), D['iron_d'], mtop=D['dark'])
    for sx in (-1, 1): rivets(dt, (sx * 2.5, -38, -16.5), (sx * 2.5, 58, -16.5), (sx, 0, 0), 24, 0.14, D['rivet'])
    octa(lt, (0, 58.5, -17.6), 0.35, D['hot'])
    fd_engines(sh, 98.0, [(x, z, 3.4, 3.7, 2.0) for x in (-6.0, 6.0) for z in (5.0, -5.0)], ((0, 88.0, 0.0), (24.0, 20.0, 22.0)))
    return sh.done()

def fd_cruiser():
    # the Bastion: a fortress that moves. A wedge prow climbing to a broad tiered hull, two siege drivers on the forward deck (the second
    # raised), a turret aft on the reactor's collar, casemate turrets low on both flanks behind four-metre belt armour, a squat command
    # tower with its sensor slits, point defence on the prow and the after quarters, a deep keel, six square engines.
    sh = Ship('foundry_cruiser'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-159.92, 6.0, 4.0, 9.0, 0.0, -6.0, 6.0, -10.0), (-142, 14.0, 12.0, 20.0, 6.0, -10.0, 14.0, -16.0), (-122, 20.0, 16.8, 27.0, 10.0, -14.0, 20.0, -21.0),
          (-100, 24.0, 22.0, 31.0, 16.0, -17.0, 24.0, -24.0), (-86, 25.0, 25.0, 31.0, 18.0, -18.0, 25.0, -25.0), (110, 25.0, 25.0, 31.0, 18.0, -18.0, 25.0, -25.0),
          (126, 23.0, 23.0, 29.0, 16.0, -16.0, 23.0, -23.0)]
    rg = fd_hull('hull', st)
    tops = [sh.p(i) for i, p in enumerate(sh.S['parts']) if p['kind'] in ('turret', 'artillery') and p['u'] > 0.5]; sides = [sh.p(i) for i, p in enumerate(sh.S['parts']) if p['kind'] == 'turret' and abs(p['u']) < 0.5]
    tower = far_box((0, 14, 27.5), (16.5, 22.5, 3)); collar = far_box((0, 48, 0), (40, 5.6, 40)); belt = lambda c: abs(c.x) > 30 and -42 < c.y < 102 and -11 < c.z < 7
    pds = [sh.p(i) for i in sh.idx('pd')]
    skip = any_of(lambda c: any((c - t).length < 11 for t in tops), lambda c: any((c - t).length < 9.4 for t in sides), lambda c: any((c - t).length < 2.6 for t in pds), tower, collar, belt)
    fd_plate_all(pl, rg, range(0, 6), (8.0, 12.0), 0.6, skip=skip, riv=(4, 0.25, D['rivet']))
    plating(pl, rg, 3, range(1, 6), 10, 16, 0.8, 0.4, fd_pick()['dark'], skip=lambda c: abs(c.x) < 4.5)
    # the belt: four metres of armour along both flanks
    for sx in (-1, 1):
        poly = [(sx * 30.5, 6.0), (sx * 34.5, 4.0), (sx * 34.5, -8.0), (sx * 30.5, -10.0)][::sx]
        ext_xz(sb, poly, -40.0, 100.0, D['iron_d'], mcap=D['dark'])
        brg = [ringY(-40, [(sx * 34.5, 3.8), (sx * 34.5, -7.8)]), ringY(100, [(sx * 34.5, 3.8), (sx * 34.5, -7.8)])]
        plating(pl, brg, 0, [0], 6.0, 10.0, 0.6, 0.45, chooser(D['iron'], ((D['iron_hi'], 0.3), (D['iron_d'], 0.2)), 50 + sx), riv=(4, 0.22, D['rivet']), out=(sx, 0, 0), sides=4, hvar=0.1)
        tr = [ringY(-40, [(sx * 30.6, 6.05), (sx * 34.4, 4.05)]), ringY(100, [(sx * 30.6, 6.05), (sx * 34.4, 4.05)])]
        plating(pl, tr, 0, [0], 6.0, 10.0, 0.5, 0.3, fd_pick()['top'], out=(0, 0, 1))
        for y in range(-33, 100, 14): decal(lt, (sx * 34.98, y, -2.0), (sx, 0, 0), (0, 1, 0), 0.35, 0.35, D['amber'], 0.0)
    # casemates for the side turrets: an armoured hood over and under each
    for i in sh.idx('turret'):
        p = sh.S['parts'][i]
        if abs(p['u']) > 0.5: continue
        q = sh.p(i); sx = 1 if q.x > 0 else -1
        for sz in (-1, 1): ext_xz(sb, [(sx * 30.5, sz * 9.6), (sx * 34.2, sz * 9.0), (sx * 34.2, sz * 11.0), (sx * 30.5, sz * 12.5)][::sx * sz], q.y - 11, q.y + 11, D['iron_d'], mcap=D['dark'])
        barbette(sb, q, (sx, 0, 0), 8.6, 1.4, D['iron_d'], sides=20, mtop=D['iron']); sh.put(i, q, V(sx, 0, 0))
    fd_barbettes(sh, st)
    fd_reactor(sh, st, 9, half=5.0, grow=1.2)
    # the command tower
    tst = [(-8, 10.0, 28.2, 13.0, 27.2, 24.5, 13.2, 24.2), (-2, 13.0, 29.6, 16.0, 28.6, 24.5, 16.2, 24.2), (30, 13.0, 29.6, 16.0, 28.6, 24.5, 16.2, 24.2), (36, 10.0, 28.3, 13.0, 27.3, 24.5, 13.2, 24.2)]
    trg = hull_rings(tst); hull(sb, trg, [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['iron_hi']], caps=(D['iron_d'], D['iron_d']))
    plating(pl, trg, 7, [1], 6.0, 8.0, 0.5, 0.3, fd_pick()['top'], riv=(4, 0.2, D['rivet']))
    for k in (1, 5): plating(pl, trg, k, [1], 4.0, 8.0, 0.5, 0.3, fd_pick()['side'])
    A, B_, C, D_, n = quad_of(trg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 8.0, 0.4, D['amber'], 0.03)
    for sx in (-1, 1):
        fd_lamps(lt, tst, 0 if sx > 0 else 6, 0.5, 0, 28, 2.4, 0.45, lift=0.05)
        vent(dt, (sx * 16.0, 33.0, 26.7), (sx, 0, 0), (0, 1, 0), 2.6, 1.4, 4, D['grille'], D['vent'], 0.33)
    for x, y in ((6, 10), (-6, 22)):
        bar(dt, (x, y, 29.5), (x, y, 30.0), 1.4, 1.4, D['steel'], up=V(1, 0, 0))
    # hull lamps, vents
    for sx in (1, -1):
        e = 1 if sx > 0 else 5; ch = 0 if sx > 0 else 6
        fd_lamps(lt, st, e, 0.15, -95, 120, 6.0, 0.55, lift=0.7, skip=lambda c: abs(c.y + 64) < 12 or abs(c.y - 48) < 6 or abs(c.y - 80) < 3)
        fd_lamps(lt, st, ch, 0.4, -120, 120, 7.0, 0.55, lift=0.7, skip=lambda c: any(abs(c.y - t.y) < 11 for t in tops) or abs(c.y - 48) < 6)
        for y in (-120, 10, 70, 115): vent(dt, *on_edge(st, e, 0.82 if y != -120 else 0.6, y), (0, 1, 0), 5.0, 1.4, 4, D['grille'], D['vent'], 0.7)
        p_, n_ = on_edge(st, ch, 0.5, -150); octa(lt, p_ + n_ * 0.3, 0.5, D['lamp'])
    obox(sb, (0, 20, -26.9), (8.0, 160, 6.2), D['iron_d'], mtop=D['dark'])
    for sx in (-1, 1): rivets(dt, (sx * 4.0, -58, -28.5), (sx * 4.0, 98, -28.5), (sx, 0, 0), 30, 0.25, D['rivet'])
    octa(lt, (0, 99.5, -29.4), 0.5, D['hot'])
    fd_engines(sh, 154.0, [(x, z, 4.6, 5.0, 6.0) for x in (-15.0, 0.0, 15.0) for z in (9.0, -9.0)], ((0, 140.0, 0.0), (50.0, 28.0, 40.0)))
    return sh.done()

def fd_carrier():
    # the Drone Tender: a broad iron hull carrying two great hive blocks on its flanks, their outer faces a grid of drone launch tubes
    # glowing furnace-orange between heavy ribs; a heavy turret on the bow, point defence at three corners, the reactor collar, the
    # command tower aft, a deep keel, six square engines.
    sh = Ship('foundry_carrier'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt
    st = [(-149.92, 5.0, 6.0, 8.0, 2.0, -4.0, 5.0, -8.0), (-130, 14.0, 14.0, 22.0, 8.0, -8.0, 14.0, -14.0), (-108, 20.0, 20.0, 30.6, 12.0, -10.0, 20.0, -18.0),
          (-84, 22.0, 23.0, 30.0, 14.0, -14.0, 22.0, -22.0), (84, 22.0, 23.0, 30.0, 14.0, -14.0, 22.0, -22.0), (90, 22.0, 23.0, 32.4, 13.5, -13.0, 22.0, -22.0),
          (104, 21.0, 22.5, 32.4, 13.0, -12.0, 21.0, -21.0), (124, 19.0, 21.0, 29.0, 12.0, -12.0, 19.0, -20.0)]
    rg = fd_hull('hull', st)
    hy0, hy1 = -76.0, 76.0
    tur = sh.p(1); tower = far_box((0, 74, 25), (13.6, 26.5, 3.5)); collar = far_box((0, 45, 0), (40, 5.6, 40)); pds = [sh.p(i) for i in sh.idx('pd')]
    hive = lambda c: abs(c.x) > 25 and hy0 - 1 < c.y < hy1 + 1 and abs(c.z) < 19
    skip = any_of(lambda c: (c - tur).length < 9.2, lambda c: any((c - t).length < 2.6 for t in pds), tower, collar, hive)
    fd_plate_all(pl, rg, range(0, 7), (8.0, 12.0), 0.55, skip=skip, riv=(4, 0.22, D['rivet']))
    plating(pl, rg, 3, range(1, 7), 10, 16, 0.8, 0.4, fd_pick()['dark'], skip=lambda c: abs(c.x) < 4.5)
    for sx in (-1, 1):
        X = lambda x: sx * x
        body = [(X(26.0), 18.0), (X(38.0), 14.0), (X(38.0), -14.0), (X(26.0), -18.0)]
        if sx < 0: body = body[::-1]
        ext_xz(sb, body, hy0, hy1, D['iron_d'], mcap=D['dark'])
        for y0_, y1_, d_ in ((hy0 - 8, hy0, -1), (hy1, hy1 + 8, 1)):
            yy = (y0_, y1_)
            ext_yz(sb, [(yy[0] if d_ > 0 else yy[1], 16.0), (yy[1] if d_ > 0 else yy[0], 10.0), (yy[1] if d_ > 0 else yy[0], -10.0), (yy[0] if d_ > 0 else yy[1], -16.0)][::d_], X(26.0) if sx > 0 else X(37.5), X(37.5) if sx > 0 else X(26.0), D['iron'], mcap=D['iron_d'])
        tp = [ringY(hy0, [(X(26.4), 17.9), (X(37.6), 14.1)]), ringY(hy1, [(X(26.4), 17.9), (X(37.6), 14.1)])]
        plating(pl, tp, 0, [0], 6.0, 10.0, 0.6, 0.4, fd_pick()['top'], riv=(3, 0.2, D['rivet']), out=(0, 0, 1))
        nb = 10; bw = (hy1 - hy0) / nb
        for j in range(nb + 1):
            y = hy0 + bw * j
            obox(sb, (X(38.98), y, 0), (2.0, 2.2, 28.4), D['iron'], mtop=D['iron_hi'])
            rivets(dt, (X(39.98), y, -13.5), (X(39.98), y, 13.5), (sx, 0, 0), 9, 0.2, D['rivet'], 0.01)
        for j in range(nb):
            yc = hy0 + bw * (j + 0.5)
            for r_ in range(3):
                zc = (r_ - 1) * 9.0
                decal(dt, (X(38.0), yc, zc), (sx, 0, 0), (0, 1, 0), bw * 0.36, 3.6, D['dark'], 0.03)
                decal(dt, (X(38.0), yc, zc), (sx, 0, 0), (0, 1, 0), bw * 0.3, 3.0, D['bay'], 0.06)
                decal(sb, (X(38.0), yc, zc), (sx, 0, 0), (0, 1, 0), bw * 0.2, 2.0, D['vent'] if (j + r_) % 3 else D['hot'], 0.09)     # (the far copy keeps its launch tubes lit)
            decal(lt, (X(37.9), yc, 13.3), V(sx, 0, 0.3), (0, 1, 0), bw * 0.3, 0.2, D['amber'], 0.05)
        octa(lt, (X(37.0), hy0 - 4, 14.6), 0.5, D['lamp']); octa(lt, (X(37.0), hy1 + 4, 14.6), 0.5, D['lamp'])
    for i in sh.idx('hangar'): q = sh.p(i); sh.put(i, q)
    fd_barbettes(sh, st)
    fd_reactor(sh, st, 7, half=5.0, grow=1.2)
    tst = [(48, 8.0, 25.8, 11.0, 25.3, 22.5, 11.2, 22.2), (54, 10.0, 27.6, 13.0, 27.1, 22.5, 13.2, 22.2), (94, 10.0, 27.6, 13.0, 27.1, 22.5, 13.2, 22.2), (100, 8.0, 26.2, 11.0, 25.7, 22.5, 11.2, 22.2)]
    trg = hull_rings(tst); hull(sb, trg, [D['iron'], D['iron'], D['iron_d'], D['dark'], D['iron_d'], D['iron'], D['iron'], D['iron_hi']], caps=(D['iron_d'], D['iron_d']))
    plating(pl, trg, 7, [1], 6.0, 8.0, 0.5, 0.3, fd_pick()['top'], riv=(4, 0.2, D['rivet']))
    A, B_, C, D_, n = quad_of(trg, 0, 7); decal(lt, (A + B_ + C + D_) / 4, n, (1, 0, 0), 7.0, 0.4, D['amber'], 0.03)
    for sx in (-1, 1):
        fd_lamps(lt, tst, 1 if sx > 0 else 5, 0.5, 56, 92, 2.6, 0.45, lift=0.05)
        vent(dt, (sx * 13.0, 74, 25.0), (sx, 0, 0), (0, 1, 0), 6.0, 1.0, 3, D['grille'], D['vent'], 0.03)
    for x, y in ((5, 66), (-5, 82)): bar(dt, (x, y, 27.5), (x, y, 28.0), 1.2, 1.2, D['steel'], up=V(1, 0, 0))
    for sx in (1, -1):
        e = 1 if sx > 0 else 5; ch = 0 if sx > 0 else 6
        fd_lamps(lt, st, ch, 0.45, -140, 120, 7.0, 0.55, lift=0.65, skip=lambda c: (c - tur).length < 10 or abs(c.y - 45) < 6 or abs(c.x) > 24 and hy0 - 9 < c.y < hy1 + 9)
        fd_lamps(lt, st, e, 0.5, -130, -86, 6.0, 0.55, lift=0.65, skip=lambda c: (c - pds[0]).length < 4)
        for y in (-120, 100, 118): vent(dt, *on_edge(st, e, 0.75, y), (0, 1, 0), 4.5, 1.3, 4, D['grille'], D['vent'], 0.6)
        p_, n_ = on_edge(st, ch, 0.5, -142); octa(lt, p_ + n_ * 0.3, 0.5, D['lamp'])
    # the port bow carries a sensor array where the starboard bow has its point defence
    p_, n_ = on_edge(st, 1, 0.55, -105); obox(sb, p_ + n_ * 0.9, (1.8, 8.0, 5.0), D['iron_d'], mtop=D['iron']); decal(lt, p_ + n_ * 1.8, n_, (0, 1, 0), 3.0, 0.3, D['amber'], 0.02)
    obox(sb, (0, 10, -24.9), (8.0, 140, 6.2), D['iron_d'], mtop=D['dark'])
    for sx in (-1, 1): rivets(dt, (sx * 4.0, -58, -26.0), (sx * 4.0, 78, -26.0), (sx, 0, 0), 26, 0.25, D['rivet'])
    octa(lt, (0, 79.5, -27.5), 0.5, D['hot'])
    fd_engines(sh, 148.0, [(x, z, 4.2, 4.6, 2.0) for x in (-12.0, 0.0, 12.0) for z in (8.0, -8.0)], ((0, 136.0, 0.0), (40.0, 24.0, 36.0)))
    return sh.done()

# ================================================================ REVIEW PICTURES
LIGHTS = {}
def look_setup():
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'
    try: sc.eevee.taa_render_samples = 48
    except Exception: pass
    w = sc.world or bpy.data.worlds.new('W'); sc.world = w
    try: w.use_nodes = True
    except Exception: pass
    bg = w.node_tree.nodes.get('Background')
    if bg: bg.inputs[0].default_value = (0.04, 0.05, 0.066, 1); bg.inputs[1].default_value = 1.0
    for m in bpy.data.materials:     # (the pictures only: less metal, so dark paint reads under a sun and a dark sky)
        b_ = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
        if b_: b_.inputs['Metallic'].default_value = min(b_.inputs['Metallic'].default_value, 0.2)
    for nm, en, col in (('key', 5.5, (1.0, 0.97, 0.92)), ('fill', 1.5, (0.6, 0.72, 1.0)), ('rim', 2.2, (0.85, 0.92, 1.0))):
        Lt = bpy.data.objects.new('L_' + nm, bpy.data.lights.new('L_' + nm, 'SUN')); Lt.data.energy = en; Lt.data.color = col
        try: Lt.data.angle = R(1.0)
        except Exception: pass
        sc.collection.objects.link(Lt); LIGHTS[nm] = Lt
    cam = bpy.data.objects.new('REV_cam', bpy.data.cameras.new('REV_cam')); sc.collection.objects.link(cam)
    sc.camera = cam; sc.render.image_settings.file_format = 'PNG'; sc.render.film_transparent = False
    for o in bpy.data.objects:
        if o.type == 'MESH':
            try: o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=R(40))
            except Exception: pass
    return cam
def light_from(az, el):
    """Light the scene from the camera's side: the key above and to the left of the camera, a cool fill opposite, a rim behind."""
    for nm, da, de in (('key', 55, 32), ('fill', -125, -10), ('rim', 165, 25)):
        a, e = R(az + da), R(max(-60, min(80, el + de)))
        d = V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
        LIGHTS[nm].rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
def show_only(names):
    for lc in bpy.context.view_layer.layer_collection.children: lc.exclude = lc.name not in names
def aim_camera(cam, lo, hi, az, el, res, lens=55, margin=1.06, ortho=False):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    T = (lo + hi) / 2; a, e = R(az), R(el)
    d = V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
    q = (-d).to_track_quat('-Z', 'Y'); cam.rotation_euler = q.to_euler()
    M = q.to_matrix(); xc, yc, zc = M.col[0], M.col[1], M.col[2]
    corners = [V(x, y, z) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    asp = res[0] / res[1]; light_from(az, el)
    if ortho:
        cam.data.type = 'ORTHO'
        wx = max(abs((c - T).dot(xc)) for c in corners) * 2; wy = max(abs((c - T).dot(yc)) for c in corners) * 2
        cam.data.ortho_scale = max(wx, wy * asp) * margin; cam.location = T + d * (max((c - T).length for c in corners) * 3)
        cam.data.clip_start = 1.0; cam.data.clip_end = 1e5; return
    cam.data.type = 'PERSP'; cam.data.lens = lens; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36
    kx = 18 / lens / margin; ky = kx / asp
    dist = max((c - T).dot(zc) + max(abs((c - T).dot(xc)) / kx, abs((c - T).dot(yc)) / ky) for c in corners)
    cam.location = T + d * dist; cam.data.clip_start = max(0.05, dist * 0.002); cam.data.clip_end = dist * 10
def render_to(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True); return path
def side_by_side(paths, out):
    import numpy as np
    imgs = [bpy.data.images.load(p) for p in paths]; h = max(i.size[1] for i in imgs); W_ = sum(i.size[0] for i in imgs)
    canvas = np.zeros((h, W_, 4), dtype=np.float32); canvas[..., 3] = 1; x = 0
    for i in imgs:
        w_, hh = i.size; px = np.empty(w_ * hh * 4, dtype=np.float32); i.pixels.foreach_get(px)
        canvas[h - hh:, x:x + w_] = px.reshape(hh, w_, 4); x += w_
    o = bpy.data.images.new('combo', W_, h, alpha=False); o.pixels.foreach_set(canvas.ravel())
    o.filepath_raw = out; o.file_format = 'PNG'; o.save()
    for i in imgs + [o]: bpy.data.images.remove(i)
    for p in paths:
        try: os.remove(p)
        except OSError: pass
    return out
def mount_matrix(m):
    z = m['up']; y = V(0, 1, 0) - z * z.y; y = y.normalized() if y.length > 1e-6 else V(1, 0, 0); x = y.cross(z)
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = m['pos']; return M
def copy_model(name, M, c, tag=''):
    """Linked copies of a model's objects (the full model, not its far copy) under the matrix M, in collection c."""
    for o in BUILT[name]['coll'].all_objects:
        if o.type != 'MESH' or o.get('only') == 'lod': continue
        d_ = bpy.data.objects.new(o.name + tag, o.data); d_.matrix_world = M @ o.matrix_world; c.objects.link(d_)
def place_turrets(mounts, c, M0=Matrix.Identity(4), tag='_at'):
    """Copies of the turret models at a ship's mounts (for the pictures only): the turret's +Z on the mount's up, its barrels to the bow."""
    for m in mounts:
        if m and m.get('model') in BUILT: copy_model(m['model'], M0 @ mount_matrix(m), c, tag)
    return c
def label(text, loc, size, c, rot=(R(90), 0, 0), align='LEFT'):
    cu = bpy.data.curves.new('lbl', 'FONT'); cu.body = text; cu.size = size; cu.align_x = align
    o = bpy.data.objects.new('lbl_' + text[:20], cu); o.location = loc; o.rotation_euler = rot
    o.data.materials.append(mat('zz_label_lit', '#dfe8ee', emit=1.2)); c.objects.link(o); return o
def lineup(path):
    """Every model at its true size, side on (bows to the left), the Federation's column on the left, the Foundry's on the right,
    craft and turrets along the bottom; a 100 m bar for scale."""
    c = coll('LINEUP'); Rz = Matrix.Rotation(R(-90), 4, 'Z')
    cols = [['sp_fed_carrier', 'sp_fed_cruiser', 'sp_fed_destroyer', 'sp_fed_transport', 'sp_fed_frigate', 'sp_fed_corvette'],
            ['sp_foundry_cruiser', 'sp_foundry_carrier', 'sp_foundry_destroyer', 'sp_foundry_frigate', 'sp_foundry_corvette']]
    x0s = [0.0, 420.0]; pitch = 78.0
    for ci, names in enumerate(cols):
        z = 0.0
        for n in names:
            if n not in BUILT: continue
            S = BUILT[n]['spec']; M = Matrix.Translation(V(x0s[ci] + S['L'] / 2, 0, z)) @ Rz
            copy_model(n, M, c, '_lu'); place_turrets(BUILT[n]['mounts'], c, M, '_lut')
            label('%s  %d m' % (n, S['L']), V(x0s[ci], -60, z - S['H'] / 2 - 9), 7.0, c)
            z -= pitch
    small = ['sp_fed_fighter', 'sp_fed_bomber', 'sp_foundry_drone', 'sp_pd', 'sp_fed_turret_light', 'sp_fed_turret', 'sp_foundry_turret', 'sp_foundry_artillery']
    x = 0.0; zrow = -pitch * 6 + 10
    for n in small:
        if n not in BUILT: continue
        lo, hi = bbox_of([BUILT[n]['coll']]); L_ = hi.y - lo.y
        M = Matrix.Translation(V(x - lo.y, 0, zrow)) @ Rz
        copy_model(n, M, c, '_lu'); label(n.replace('sp_', ''), V(x, -60, zrow - 12), 4.5, c); x += L_ + 26
    bm_ = MB('scalebar'); obox(bm_, (480 + 50, 0, zrow), (100, 1.0, 1.5), mat('zz_bar_lit', '#dfe8ee', emit=1.2)); CUR_ = CUR
    globals()['CUR'] = c; bm_.done(); globals()['CUR'] = CUR_
    label('100 m', V(480, -60, zrow - 9), 5.0, c)
    show_only(['LINEUP']); lo, hi = bbox_of([c]); lo.z -= 14
    cam = bpy.data.objects['REV_cam']; aim_camera(cam, lo, hi, 0, 8, (2600, 1700), ortho=True, margin=1.03)
    LIGHTS['key'].rotation_euler = V(0.45, -0.75, 0.5).normalized().to_track_quat('Z', 'Y').to_euler()
    return render_to(path)

# ================================================================ BUILD, EXPORT, PICTURES
TURRETS = [('sp_pd', t_pd), ('sp_fed_turret', t_fed_heavy), ('sp_fed_turret_light', t_fed_light), ('sp_foundry_turret', t_fd_heavy), ('sp_foundry_artillery', t_fd_artillery)]
CRAFTS = [('sp_fed_fighter', c_fed_fighter), ('sp_fed_bomber', c_fed_bomber), ('sp_foundry_drone', c_fd_drone)]
SHIPLIST = [('fed_corvette', fed_corvette), ('fed_frigate', fed_frigate), ('fed_destroyer', fed_destroyer), ('fed_cruiser', fed_cruiser), ('fed_carrier', fed_carrier),
            ('fed_transport', fed_transport), ('foundry_corvette', fd_corvette), ('foundry_frigate', fd_frigate), ('foundry_destroyer', fd_destroyer),
            ('foundry_cruiser', fd_cruiser), ('foundry_carrier', fd_carrier)]
assert set(k for k, _ in SHIPLIST) == set(SHIPS), 'config.js and space.py name different ships'
def g3(v): return [round(v.x, 3) + 0.0, round(v.z, 3) + 0.0, round(-v.y, 3) + 0.0]     # Blender (x, y, z) -> the game's model frame (x, y up, z to the bow)
def b3(v): return [round(v.x, 3) + 0.0, round(v.y, 3) + 0.0, round(v.z, 3) + 0.0]
REPORT = {}; T0 = time.time()
want = lambda n: not ONLY or n in ONLY
for name, fn in TURRETS + CRAFTS:
    fn(); BUILT[name] = {'coll': CUR}
    if want(name): REPORT[name] = sp_export(name, CUR)
for key, fn in SHIPLIST:
    name = 'sp_' + key
    if not want(name): continue
    mounts = fn(); BUILT[name] = {'coll': CUR, 'mounts': mounts, 'spec': SHIPS[key]}
    REPORT[name] = sp_export(name, CUR)
# the parts, as built
pp = os.path.join(MODELS, 'sp_parts.json'); old = {}
if ONLY and os.path.exists(pp):
    try: old = json.load(open(pp))
    except Exception: old = {}
doc = {k: v for k, v in old.items() if not k.startswith('_')}
doc['_about'] = ('The space battle\'s ship models (tools/blender/space.py), part by part as built. Each ship (its key in js/space/config.js SHIPS) '
                 'is a list of [x, y, z], one for each part in the order of its parts list: where the part is on the model, in metres from the model\'s '
                 'origin (the middle of its L x W x H box), in the model\'s frame as the file is read (x, y up, z to the bow; starboard, r > 0, is -x). '
                 'For a turret or point-defence part that point is where the turret model\'s origin (its pivot) goes. _parts gives, for each ship and '
                 'part, its kind, its f r u, the same point in Blender (bow -Y, up +Z), and for a turret or point-defence part mount (the model that sits '
                 'there) and up (the way its +y points: [0,1,0] on the deck, [0,-1,0] under the keel, [+-1,0,0] on a side; its barrels point to the bow, +z, '
                 'at rest). _turrets: each turret model\'s pivot (its origin, the middle of its foot), bore (the height of its barrels\' axis over the pivot), '
                 'reach (how far its muzzles stand ahead of the pivot) and r (its foot\'s radius), in metres; they are built at their true size for these hulls.')
doc['_parts'] = dict(old.get('_parts', {})); doc['_turrets'] = dict(old.get('_turrets', {}))
for name, b in BUILT.items():
    if 'mounts' not in b: continue
    S = b['spec']; pos = []; det = []
    for i, p in enumerate(S['parts']):
        m = b['mounts'][i]; pos.append(g3(m['pos']))
        e = {'kind': p['kind'], 'f': p['f'], 'r': p['r'], 'u': p['u'], 'blender': b3(m['pos'])}
        if m.get('model'): e['mount'] = m['model']; e['up'] = g3(m['up'])
        det.append(e)
    doc[S['key']] = pos; doc['_parts'][S['key']] = det
for name, inf in TURRET_INFO.items(): doc['_turrets'][name] = {'pivot': [0, 0, 0], 'bore': inf['bore'], 'reach': inf['reach'], 'r': inf['r']}
keys = sorted(k for k in doc if not k.startswith('_')) + ['_about', '_parts', '_turrets']
with open(pp, 'w') as fh:
    fh.write('{\n' + ',\n'.join('%s: %s' % (json.dumps(k), json.dumps(doc[k], separators=(', ', ': '))) for k in keys) + '\n}\n')
# sizes against config.js, and how far each part's position is from where config.js puts it
for name, b in BUILT.items():
    if name not in REPORT: continue
    lo, hi = bbox_of([b['coll']]); REPORT[name]['box'] = [round(hi[q] - lo[q], 2) for q in range(3)]; REPORT[name]['centre'] = [round((hi[q] + lo[q]) / 2, 2) for q in range(3)]
    if 'spec' in b:
        S = b['spec']; REPORT[name]['want'] = [S['W'], S['L'], S['H']]
        REPORT[name]['moved'] = [(i, p['kind'], round((b['mounts'][i]['pos'] - PP(S, i)).length, 2)) for i, p in enumerate(S['parts']) if (b['mounts'][i]['pos'] - PP(S, i)).length > 0.05]
print('SPACE BUILD', round(time.time() - T0, 1), 's')
for n, r in REPORT.items():
    print('  %-24s tris %5d  lod %5d  %8d bytes  box %s  centre %s  want %s  moved %s' % (n, r['tris'], r['lod_tris'], r['bytes'], r.get('box'), r.get('centre'), r.get('want', ''), r.get('moved', '')))
    print('      pal', ' '.join(r['pal']))
    print('      objs', ' '.join('%s:%d' % kv for kv in sorted(r['objs'].items(), key=lambda kv: -kv[1])[:8]))
with open(os.path.join(RENDERS, '_report.json'), 'w') as fh: json.dump(REPORT, fh, indent=1)
if not NORENDER:
    cam = look_setup()
    for name, b in BUILT.items():
        if name not in REPORT: continue
        names = [b['coll'].name]
        if 'mounts' in b: rc = coll('REV_' + name); place_turrets(b['mounts'], rc); names.append(rc.name)
        for o in b['coll'].all_objects:
            far = o.get('only') == 'lod'; near = o.get('only') == 'full' or bool(o.get('detail'))
            o.hide_render = near if LODVIEW else far
        show_only(names); lo, hi = bbox_of([bpy.data.collections[n] for n in names])
        views = ((38, 24), (218, -18)) if 'mounts' in b else ((35, 26), (210, 30))
        shots = []
        for k, (az, el) in enumerate(views):
            aim_camera(cam, lo, hi, az, el, (1100, 760)); shots.append(render_to(os.path.join(RENDERS, '_%s_%d.png' % (name, k))))
        side_by_side(shots, os.path.join(RENDERS, name + ('_lod' if LODVIEW else '') + '.png'))
    if not ONLY and not LODVIEW: lineup(os.path.join(RENDERS, 'lineup.png'))
    show_only([c.name for c in bpy.data.collections])
if not ONLY:
    # side by side for work by hand (the export wanted each at the origin; this only moves the saved copies)
    for c in [c for c in bpy.data.collections if c.name.startswith(('REV_', 'LINEUP'))]:
        for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(c)
    x = 0.0
    for name, b in BUILT.items():
        lo, hi = bbox_of([b['coll']])
        for o in b['coll'].objects: o.location.x += x - lo.x
        x += (hi.x - lo.x) + 40
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'space.blend'))
print('SPACE DONE', round(time.time() - T0, 1), 's')

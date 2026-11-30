# THE SPACE BATTLE'S SHIPS (GC 0.99, docs/SPACE.md): every ship, craft and turret of the fleet battle, built to the sizes and
# part positions in js/space/config.js. Run headless (it never opens or touches a scene of yours):
#   "E:\SteamLibrary\steamapps\common\Blender\blender.exe" -b --factory-startup --python tools/blender/space.py
#   after a  --  :  --root <folder>  build there instead of ROOT (export/, renders/, space.blend: a worktree's own);
#                   --renders <folder>  where the review pictures go (default ROOT/renders/space);  --only a,b  just those models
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
# THE LOOK: sci-fi realism, hard surface, believable at their size (docs/ASSETS.md's realism checklist). The Federation (GC 0.99.3):
# thrust towers built round the drive, decks stacked across the ship toward it (see THE FEDERATION below), realistic light and mid
# greys over dark seams, the livery only as bands, hull numbers and the emblem, running lights in the livery's glow, warm windows. The Foundry (direction E, "spine and blocks", chosen 30 November 2026): an exposed girder spine with
# red-iron and black armour blocks hung on it like plates, the heaviest cluster at the bow, the reactor bare amidships, a bare drive
# (tanks, one great bell, radiator fins glowing furnace orange), sensor masts and amber lamps, guns round the hull, not in a row.
# Every light's material name matches both js/surface.js kindOf (glow, _lit, hot, lamp: no surface detail) and js/space/view.js
# GLOW_RE (glow, lamp, window, engine, vent, furnace: drawn glowing): sp_*_glow, *_window_lit, *_engine_hot, *_lamp*, *_vent_hot,
# *_furnace_hot. Glass (the shield dome, canopies) is *_glass: no surface detail, lit as it is. Every other name is painted metal.
# LOD: every file carries `lod`, the same model without its plating, windows, lights and small detail, its hull in the plates' own
# colours so it reads the same from afar.
# The Foundry's far copies keep their blocks, girder longerons, radiators and glows, with coarse twins of their round things.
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
if _arg('--root'): ROOT = _arg('--root'); OUT_DIR = os.path.join(ROOT, 'export')     # (GC 0.99.3) a build folder of its own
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
def read_stations(path):
    """(GC 0.99.6) config.js STATIONS: stations with a model of their own, read as the ships are."""
    src = open(path, encoding='utf-8').read()
    if 'export const STATIONS' not in src: return {}
    st_src = src[src.index('export const STATIONS'):]; out = {}
    heads = list(re.finditer(r"(\w+):\s*\{\s*faction:\s*'(\w+)',\s*cls:\s*'(\w+)'", st_src))
    for j, m in enumerate(heads):
        body = st_src[m.end():heads[j + 1].start() if j + 1 < len(heads) else len(st_src)]
        L, W, H = (float(re.search(r'\b%s:\s*([\d.]+)' % k, body).group(1)) for k in ('L', 'W', 'H'))
        guns = [(g, int(i)) for g, i in re.findall(r"\['(\w+)',\s*(-?\d+)\]", body[body.index('guns:'):body.index('parts:')])]
        parts = [dict(kind=k, f=float(f), r=float(r), u=float(u)) for k, _hp, f, r, u in re.findall(r"P\('(\w+)',\s*([\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\)", body)]
        out[m.group(1)] = dict(key=m.group(1), faction=m.group(2), cls=m.group(3), L=L, W=W, H=H, guns=guns, parts=parts)
    return out
SHIPS, CRAFT = read_config(CONFIG)
STATIONS = read_stations(CONFIG)
assert len(SHIPS) == 21 and len(CRAFT) == 5, (len(SHIPS), len(CRAFT))     # (GC 0.99.7) the Talon's and the Molt's too
def P(S, f, r, u): return V(-r * S['W'] / 2, -f * S['L'] / 2, u * S['H'] / 2)
def PP(S, i): p = S['parts'][i]; return P(S, p['f'], p['r'], p['u'])

# ---------------------------------------------------------------- materials (the kit's mat(): name, colour, emission, roughness, metal)
wipe()
F = dict(     # the Federation (GC 0.99.3: realistic light and mid greys over dark seams, as docs/vision/space-battle.md section 4 has it)
    armor=mat('sp_fed_armor', '#8f979e', rough=0.55, metal=0.45), armor_m=mat('sp_fed_armor_m', '#a9b0b5', rough=0.55, metal=0.4),
    armor_d=mat('sp_fed_armor_d', '#6c747b', rough=0.6, metal=0.45), seam=mat('sp_fed_seam', '#1a1e22', rough=0.8, metal=0.3),
    plate=mat('sp_fed_plate', '#bcc2c6', rough=0.55, metal=0.35), pale=mat('sp_fed_pale', '#c9ced1', rough=0.6, metal=0.2),
    black=mat('sp_fed_black', '#15181b', rough=0.7, metal=0.2), steel=mat('sp_fed_steel', '#7d858c', rough=0.4, metal=0.7),
    hazard=mat('sp_fed_hazard', '#e8b72a', rough=0.6), bay=mat('sp_fed_bay', '#1c2125', rough=0.8, metal=0.2),
    glow=mat('sp_fed_glow', '#7fe9e0', emit=3.0), win=mat('sp_fed_window_lit', '#f3ead2', emit=2.0), eng=mat('sp_fed_engine_hot', '#c8f4ff', emit=6.0),
    red=mat('sp_fed_lamp_red', '#ff4a3a', emit=4.0), green=mat('sp_fed_lamp_green', '#4aff8a', emit=4.0), lamp=mat('sp_fed_lamp', '#fff4dc', emit=4.0),
    baylit=mat('sp_fed_bay_lamp', '#ffe2a8', emit=2.5), shield=mat('sp_fed_shield_glass', '#58c8d8', emit=0.8, rough=0.15, metal=0.1),
    canopy=mat('sp_fed_canopy_glass', '#1d3c4c', emit=0.3, rough=0.1),
    # the livery (the game paints these in the player's colours: its secondary and its accent), white stencils, radiators, tanks
    livery=mat('sp_fed_livery', '#7fe9e0', rough=0.6, metal=0.2), livery2=mat('sp_fed_livery_accent', '#e8eef0', rough=0.6, metal=0.2),
    stencil=mat('sp_fed_stencil', '#e6e9eb', rough=0.6, metal=0.1), radiator=mat('sp_fed_radiator', '#3a3f44', rough=0.6, metal=0.5),
    rad=mat('sp_fed_radiator_glow', '#5e2216', emit=1.2), tank=mat('sp_fed_tank', '#cfd1cc', rough=0.65, metal=0.15),
    truss=mat('sp_fed_truss', '#4b5258', rough=0.55, metal=0.6),
    # (wear, Ramzies 30 November 2026: "Yes, with more wear") weathered plates, paint worn to the metal, grime
    plate_w=mat('sp_fed_plate_w', '#a2a8ac', rough=0.65, metal=0.35), scuff=mat('sp_fed_scuff', '#62696f', rough=0.45, metal=0.75),
    grime=mat('sp_fed_grime', '#50555a', rough=0.85, metal=0.2),
    # (Cyberpunk on the hardware, Ramzies 30 November 2026: lit livery, signage and screens, not neon all over)
    sign=mat('sp_fed_sign_glow', '#e4eef1', emit=2.2), warn=mat('sp_fed_warn_glow', '#ffb03a', emit=2.6), screen=mat('sp_fed_screen_glow', '#8fe4ff', emit=2.4))
D = dict(     # the Foundry: direction E, "spine and blocks" (chosen 30 November 2026): red iron #6e2a1e to #a53a26, black slabs, furnace orange
    iron_d=mat('sp_fd_iron_d', '#6e2a1e', rough=0.62, metal=0.3), iron=mat('sp_fd_iron', '#86321f', rough=0.6, metal=0.3),
    iron_hi=mat('sp_fd_iron_hi', '#a53a26', rough=0.58, metal=0.3), slab=mat('sp_fd_slab', '#19140f', rough=0.7, metal=0.25),
    slab_hi=mat('sp_fd_slab_hi', '#2b231d', rough=0.68, metal=0.25), seam=mat('sp_fd_seam', '#0b0807', rough=0.9),
    steel=mat('sp_fd_steel', '#57524f', rough=0.45, metal=0.6), girder=mat('sp_fd_girder', '#2f2a28', rough=0.6, metal=0.5),
    rivet=mat('sp_fd_rivet', '#bb7352', rough=0.5, metal=0.5), rust=mat('sp_fd_rust', '#4c2716', rough=0.95), grille=mat('sp_fd_grille', '#0a0605', rough=0.9),
    bay=mat('sp_fd_bay', '#120a08', rough=0.9),
    eng=mat('sp_fd_engine_hot', '#ff8a45', emit=6.0), vent=mat('sp_fd_vent_hot', '#ff7a3d', emit=4.0), rad=mat('sp_fd_radiator_glow', '#e0561f', emit=2.4),
    amber=mat('sp_fd_amber_lamp', '#ffb040', emit=3.5), hot=mat('sp_fd_furnace_hot', '#ff4a2a', emit=4.0))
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
             'foundry': {'mdHeavy': 'sp_foundry_turret', 'mdLight': 'sp_fed_turret_light', 'artillery': 'sp_foundry_artillery', 'pd': 'sp_pd'},
             'talon': {'beam': 'sp_talon_turret', 'pd': 'sp_talon_pd'}, 'molt': {}}     # (GC 0.99.7) the Molt's guns grow from the hull: no turrets
def mount_models(S):
    """Which turret model sits at each part, from the ship's guns list (a weapon on a part index)."""
    out = {}
    for w, i in S['guns']:
        if i >= 0 and w in GUN_MODEL[S['faction']]: out[i] = GUN_MODEL[S['faction']][w]
    return out
class Ship:
    """The shared start of every ship: its spec, its collection, its mesh builders (structure, plates, detail, lights) and its mounts."""
    def __init__(self, key):
        self.S = S = SHIPS[key] if key in SHIPS else STATIONS[key]; self.name = 'sp_' + key; start(self.name)
        self.L, self.W, self.H = S['L'], S['W'], S['H']; self.mm = mount_models(S); self.mounts = [None] * len(S['parts'])
        self.sb = MB('structure'); self.pl = MB('plates', detail=True); self.dt = MB('detail', detail=True); self.lt = MB('lights', detail=True)
        self.fr = MB('far', only='lod')     # coarse twins of round things, for the far copy only
    def p(self, i): return PP(self.S, i)
    def idx(self, kind): return [i for i, p in enumerate(self.S['parts']) if p['kind'] == kind]
    def put(self, i, pos=None, up=V(0, 0, 1)):
        self.mounts[i] = mount(self.S['parts'][i]['kind'], self.p(i) if pos is None else pos, up, self.mm.get(i))
    def done(self):
        for i in range(len(self.mounts)):
            if self.mounts[i] is None: self.put(i)
        for mb in (self.sb, self.pl, self.dt, self.lt, self.fr): mb.done()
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
    # the Foundry's heavy mass driver, in the spine-and-blocks language: a black core block on a riveted foot, armour plates hung
    # on its face and flanks (the thickest in front), twin square barrels ringed with coil collars, a sensor head with amber lenses,
    # a radiator fin glowing at its back. 16 m across, the muzzles 23 m ahead.
    start('sp_foundry_turret'); b = MB('fh_body'); d = MB('fh_detail', detail=True)
    ocyl(b, (0, 0, 0), (0, 0, 0.8), 8.0, D['slab'], sides=16)
    for k in range(12):
        a = TAU * (k + 0.5) / 12; decal(d, (math.cos(a) * 8.0, math.sin(a) * 8.0, 0.4), (math.cos(a), math.sin(a), 0), (0, 0, 1), 0.18, 0.18, D['rivet'], 0.05)
    blk(b, -5.2, 5.2, -5.4, 6.6, 0.8, 5.0, D['slab'], ch=0.5)
    blk(b, -6.4, 6.4, -7.6, -5.2, 0.9, 5.7, EM(D['iron_hi'], D['iron_hi'], D['iron_d']), ch=0.4)
    for sx in (-1, 1):
        blk(b, sx * 5.2, sx * 6.7, -4.6, 5.6, 1.2, 5.4, EM(D['iron'], D['iron'] if sx > 0 else D['iron_d']), ch=0.3)
        rband(d, (sx * 6.7, -4.2, 4.9), (sx * 6.7, 5.2, 4.9), (sx, 0, 0), 1.6, 0.13)
    blk(b, -4.6, 4.6, -4.4, 5.2, 5.0, 5.9, EM(D['iron'], D['iron_d']), ch=0.3)
    rband(d, (-6.0, -7.6, 5.2), (6.0, -7.6, 5.2), (0, -1, 0), 1.5, 0.15); rband(d, (-6.0, -7.6, 1.4), (6.0, -7.6, 1.4), (0, -1, 0), 1.5, 0.15)
    bore = 2.7
    for sx in (-1, 1):
        x = sx * 2.2
        bar(b, (x, -7.6, bore), (x, -22.2, bore), 1.1, 1.1, D['steel'])
        for y in (-11.0, -15.0, -19.0): obox(b, (x, y, bore), (1.7, 1.2, 1.7), D['iron_d'])
        obox(b, (x, -22.6, bore), (2.0, 1.2, 2.0), D['slab'])
    radiator(b, d, (0, 4.2, 7.2), (1, 0, 0), (0, 1, 0), 2.6, 1.3, 0.3, ribs=4)
    sensor_head(d, d, (-3.0, 0.6, 6.45), 1.2)
    b.done(); d.done(); TURRET_INFO['sp_foundry_turret'] = {'bore': bore, 'reach': 23.2, 'r': 8.0}

def t_fd_artillery():
    # the Foundry's siege driver: a black core behind a thick front block on a broad riveted foot, plates hung on its flanks, one
    # long barrel carried in an open girder cradle with coil collars and a heavy muzzle, recoil cylinders over it, a counterweight
    # and two radiator fins at its back, a sensor head. 20 m across, the muzzle 42 m ahead.
    start('sp_foundry_artillery'); b = MB('fa_body'); d = MB('fa_detail', detail=True)
    ocyl(b, (0, 0, 0), (0, 0, 1.0), 10.0, D['slab'], sides=16)
    for k in range(10):
        a = TAU * (k + 0.5) / 10; decal(d, (math.cos(a) * 10.0, math.sin(a) * 10.0, 0.5), (math.cos(a), math.sin(a), 0), (0, 0, 1), 0.2, 0.2, D['rivet'], 0.05)
    blk(b, -6.5, 6.5, -7.0, 8.0, 1.0, 7.6, D['slab'], ch=0.6)
    blk(b, -8.0, 8.0, -10.2, -7.0, 1.0, 8.3, EM(D['iron_hi'], D['iron_hi'], D['iron_d']), ch=0.5)
    rband(d, (-7.4, -10.2, 7.6), (7.4, -10.2, 7.6), (0, -1, 0), 1.8, 0.18); rband(d, (-7.4, -10.2, 1.7), (7.4, -10.2, 1.7), (0, -1, 0), 1.8, 0.18)
    for sx in (-1, 1):
        blk(b, sx * 6.5, sx * 8.4, -5.5, 7.0, 1.5, 7.2, EM(D['iron'], D['iron'] if sx > 0 else D['iron_d']), ch=0.35)
    blk(b, -5.6, 5.6, -6.5, 7.0, 7.6, 8.4, EM(D['iron'], D['iron_d']), ch=0.3)
    bore = 4.0
    for sx in (-1, 1):
        for sz in (-1, 1): bar(b, (sx * 2.0, -10.2, bore + sz * 2.0), (sx * 2.0, -27.0, bore + sz * 2.0), 0.45, 0.45, D['girder'], up=V(0, 0, 1))
    for y in (-27.0,):
        for (ax, az), (bx, bz) in (((-2, -2), (2, -2)), ((2, -2), (2, 2)), ((2, 2), (-2, 2)), ((-2, 2), (-2, -2))):
            bar(d, (ax, y, bore + az), (bx, y, bore + bz), 0.35, 0.35, D['girder'], up=V(0, 1, 0))
    ocyl(b, (0, -10.2, bore), (0, -41.2, bore), 1.15, D['steel'], sides=8)
    for y in (-16.0, -22.0, -31.0, -36.5): obox(b, (0, y, bore), (2.8, 1.4, 2.8), D['iron_d'])
    obox(b, (0, -41.6, bore), (3.2, 1.6, 3.2), D['slab'])
    for sx in (-1, 1): ocyl(b, (sx * 1.0, -9.0, bore + 2.6), (sx * 1.0, -17.0, bore + 2.6), 0.42, D['steel'], sides=4)
    obox(b, (0, 9.6, 4.3), (9.0, 3.2, 5.0), D['iron_d'])
    for sx in (-1, 1): radiator(b, d, (sx * 3.2, 9.0, 9.8), (1, 0, 0), (0, 1, 0), 2.8, 1.6, 0.3, ribs=3)
    sensor_head(d, d, (4.0, -2.0, 8.95), 1.4)
    b.done(); d.done(); TURRET_INFO['sp_foundry_artillery'] = {'bore': bore, 'reach': 42.4, 'r': 10.0}

# ================================================================ CRAFT (the bow to -Y, the middle of the box at the origin)
def craft_rcs(d, c, n, s_):
    """A thruster on a craft's skin: a steel ring and its dark nozzle."""
    decal(d, c, n, (0, 1, 0), s_, s_, F['steel'], 0.02); decal(d, c, n, (0, 1, 0), s_ * 0.6, s_ * 0.6, F['black'], 0.035)
def craft_seams(d, st, ys, lift=0.02):
    """Panel seams across a craft's back and its upper chines at the stations ys, and one down the middle."""
    for y in ys:
        s_ = sec(st, y)
        for k in (7, 0, 6, 1, 5):
            E = s_[(k + 1) % 8] - s_[k]
            if E.length < 0.3: continue
            p, n = on_edge(st, k, 0.5, y); decal(d, p, n, E, E.length * 0.48, 0.025, F['seam'], lift)
    p0, n0 = on_edge(st, 7, 0.5, ys[0]); p1, n1 = on_edge(st, 7, 0.5, ys[-1]); decal(d, (p0 + p1) / 2, n0, p1 - p0, (p1 - p0).length / 2, 0.025, F['seam'], lift)
def c_fed_fighter():
    # (GC 0.99.3: docs/ASSETS.md's realism checklist, 5) a 14 m strike fighter that flies in orbit and over the ground: a lifting body,
    # no wings and no fins. A flat chined wedge, wider aft, its canopy forward on the back; twin drive bells in the stern; thruster
    # blocks at the four corners, fore and aft; a chin cannon and two rocket pods under the body (it strafes and fires rockets);
    # running lights along the chines in the livery's glow, red and green at the chine tips.
    start('sp_fed_fighter'); b = MB('ff_body'); d = MB('ff_detail', detail=True)
    st = [(-7.0, 0.1, 0.15, 0.25, 0.05, -0.05, 0.2, -0.15), (-4.5, 0.9, 0.75, 1.9, 0.15, 0.0, 1.5, -0.45), (-1.0, 1.6, 1.15, 3.3, 0.2, 0.0, 2.7, -0.6),
          (3.0, 1.9, 1.1, 4.0, 0.18, -0.02, 3.4, -0.6), (6.0, 1.8, 0.95, 4.1, 0.15, -0.05, 3.5, -0.55), (7.0, 1.6, 0.85, 3.8, 0.1, -0.05, 3.2, -0.5)]
    hull(b, hull_rings(st), [F['plate'], F['armor_m'], F['armor_d'], F['armor'], F['armor_d'], F['armor_m'], F['plate'], F['pale']], caps=(None, F['armor_d']))
    hull(b, hull_rings([(-4.0, 0.1, 0.72, 0.3, 0.68, 0.6, 0.35, 0.5), (-2.8, 0.3, 1.25, 0.5, 1.12, 0.6, 0.55, 0.5), (-0.8, 0.3, 1.32, 0.5, 1.18, 0.6, 0.55, 0.5), (0.4, 0.15, 1.08, 0.35, 1.0, 0.6, 0.4, 0.5)]),
         [F['canopy']] * 8, caps=(F['canopy'], F['armor_d']))
    for sx in (-1, 1):
        nozzle(b, (sx * 1.5, 7.0, 0.15), (0, 1, 0), 0.5, 0.62, 0.9, F['steel'], F['armor_d'], F['eng'], sides=8)
        for y, w in ((-4.2, 1.85), (5.4, 4.05)):
            craft_rcs(d, (sx * w, y, 0.08), (sx, 0, 0), 0.12)
            craft_rcs(d, (sx * w * 0.75, y, 0.95 if y > 0 else 0.62), (0, 0, 1), 0.11); craft_rcs(d, (sx * w * 0.75, y, -0.58 if y > 0 else -0.45), (0, 0, -1), 0.11)
        p0, n0 = on_edge(st, 0 if sx > 0 else 6, 0.85, -4.5); p1, n1 = on_edge(st, 0 if sx > 0 else 6, 0.85, 5.8)
        bar(d, p0 + n0 * 0.05, p1 + n1 * 0.05, 0.08, 0.06, F['glow'])
        octa(d, (sx * 4.12, 6.1, 0.05), 0.09, F['red'] if sx > 0 else F['green'])
        # a rocket pod under the body
        obox(b, (sx * 2.1, 0.8, -0.95), (0.8, 4.2, 0.62), F['armor_d'], mtop=F['armor'])
        for c_ in range(2):
            for r_ in range(2): decal(d, (sx * 2.1 + (c_ - 0.5) * 0.36, -1.31, -0.95 + (r_ - 0.5) * 0.28), (0, -1, 0), (1, 0, 0), 0.11, 0.11, F['black'], 0.02)
        stripes(d, (sx * 2.1, 0.8, -1.27), (0, 0, -1), (0, 1, 0), 1.6, 0.25, 5, [F['hazard'], F['black']], 0.01)
    ocyl(b, (0, -4.4, -0.62), (0, -7.4, -0.62), 0.08, F['black'], sides=6); obox(b, (0, -3.4, -0.58), (0.5, 2.0, 0.35), F['armor_d'])
    decal(d, (0, 3.6, 1.12), (0, 0, 1), (0, 1, 0), 1.6, 0.3, F['livery'], 0.02); octa(d, (0, 7.0, 0.9), 0.08, F['lamp'])
    craft_seams(d, st, (-3.0, 1.0, 4.6)); decal(d, (0, 2.2, 1.14), (0, 0, 1), (1, 0, 0), 1.2, 0.9, F['armor'], 0.015)
    for sx in (-1, 1): stencil(d, (sx * 2.4, 2.0, 0.95), V(sx * 0.25, 0, 1), 1.0, 0.4, 2, 0.02)
    b.done(); d.done()

def c_fed_bomber():
    # (GC 0.99.3) a 20 m bomber that flies in orbit and over the ground: a deeper lifting body, no wings and no fins. Its canopy forward;
    # the heavy ordnance (in orbit a torpedo) slung in a cradle in its belly; two drive bells and two smaller ones in the stern;
    # thruster blocks at the corners; running lights along the chines.
    start('sp_fed_bomber'); b = MB('fb_body'); d = MB('fb_detail', detail=True)
    st = [(-10.0, 0.2, 0.3, 0.4, 0.1, -0.1, 0.3, -0.3), (-7.0, 1.4, 1.3, 2.8, 0.35, 0.05, 2.2, -0.9), (-2.0, 2.2, 1.75, 4.8, 0.4, 0.0, 3.9, -1.2),
          (4.0, 2.4, 1.7, 5.4, 0.35, -0.05, 4.4, -1.2), (8.5, 2.2, 1.5, 5.4, 0.3, -0.1, 4.4, -1.1), (10.0, 2.0, 1.35, 5.0, 0.25, -0.1, 4.0, -1.0)]
    hull(b, hull_rings(st), [F['plate'], F['armor_m'], F['armor_d'], F['armor'], F['armor_d'], F['armor_m'], F['plate'], F['pale']], caps=(None, F['armor_d']))
    hull(b, hull_rings([(-7.8, 0.2, 1.2, 0.5, 1.1, 0.9, 0.6, 0.8), (-6.0, 0.55, 1.95, 0.85, 1.7, 0.9, 0.9, 0.8), (-3.2, 0.4, 1.9, 0.7, 1.7, 0.9, 0.75, 0.8)]),
         [F['canopy']] * 8, caps=(F['canopy'], F['armor_d']))
    for sx in (-1, 1):
        nozzle(b, (sx * 2.0, 10.0, 0.35), (0, 1, 0), 0.8, 0.95, 1.3, F['steel'], F['armor_d'], F['eng'], sides=10)
        nozzle(b, (sx * 3.9, 10.0, 0.05), (0, 1, 0), 0.42, 0.5, 0.8, F['steel'], F['armor_d'], F['eng'], sides=8)
        for y, w in ((-6.6, 2.85), (8.2, 5.42)):
            craft_rcs(d, (sx * w, y, 0.15), (sx, 0, 0), 0.16)
            craft_rcs(d, (sx * w * 0.7, y, 1.45 if y > 0 else 1.15), (0, 0, 1), 0.15); craft_rcs(d, (sx * w * 0.7, y, -1.12 if y > 0 else -0.85), (0, 0, -1), 0.15)
        p0, n0 = on_edge(st, 0 if sx > 0 else 6, 0.85, -7.0); p1, n1 = on_edge(st, 0 if sx > 0 else 6, 0.85, 9.0)
        bar(d, p0 + n0 * 0.05, p1 + n1 * 0.05, 0.1, 0.07, F['glow'])
        octa(d, (sx * 5.45, 8.8, 0.1), 0.12, F['red'] if sx > 0 else F['green'])
        stripes(d, (sx * 3.6, 6.0, -1.22), (0, 0, -1), (0, 1, 0), 0.9, 0.3, 4, [F['hazard'], F['black']], 0.01)
    decal(d, (0, 4.0, 1.72), (0, 0, 1), (0, 1, 0), 2.6, 0.45, F['livery'], 0.02); octa(d, (0, 10.0, 1.3), 0.1, F['lamp'])
    craft_seams(d, st, (-4.6, 0.0, 5.0, 8.6)); decal(d, (0, -0.8, 1.76), (0, 0, 1), (1, 0, 0), 1.8, 1.6, F['armor'], 0.015)
    for sx in (-1, 1): stencil(d, (sx * 3.4, 1.0, 1.4), V(sx * 0.2, 0, 1), 1.4, 0.5, 3, 0.02)
    # the ordnance cradle in the belly, and in it the torpedo (hazard-banded, the warhead pale)
    decal(d, (0, 0.6, -1.2), (0, 0, -1), (0, 1, 0), 4.8, 1.0, F['black'], 0.02)
    obox(b, (0, 0.6, -1.36), (1.1, 7.0, 0.32), F['armor_d'])
    ocyl(b, (0, -3.6, -1.98), (0, 4.6, -1.98), 0.62, F['plate'], sides=8)
    ocyl(b, (0, -3.6, -1.98), (0, -5.0, -1.98), 0.62, F['pale'], sides=8, r2=0.1, caps=(False, True))
    band(d, (0, -2.2, -1.98), (0, 1, 0), 0.64, 0.5, 8, [F['hazard'], F['black']])
    nozzle(d, (0, 4.6, -1.98), (0, 1, 0), 0.35, 0.45, 0.5, F['steel'], F['armor_d'], F['black'], sides=8)
    b.done(); d.done()

def c_fd_drone():
    # an 8 m Foundry drone, in the spine-and-blocks language: a black core with a thick red block on its nose and its one amber
    # eye, plates hung on its flanks, two girders back to a bare drive (a tank and a bell), two radiator fins, a cannon under the chin.
    start('sp_foundry_drone'); b = MB('fd_body'); d = MB('fd_detail', detail=True); f = MB('fd_far', only='lod')
    blk(b, -1.15, 1.15, -2.3, 1.2, -0.85, 0.85, D['slab'], ch=0.2)
    blk(b, -1.5, 1.5, -3.4, -2.2, -1.1, 1.1, EM(D['iron_hi'], D['iron_hi'], D['iron_d']), ch=0.2)
    decal(b, (0, -3.4, 0.25), (0, -1, 0), (1, 0, 0), 0.62, 0.15, D['amber'], 0.03)
    rivets(d, (-1.2, -3.4, 0.85), (1.2, -3.4, 0.85), (0, -1, 0), 4, 0.07, D['rivet'], 0.03)
    for sx in (-1, 1):
        blk(b, sx * 1.15, sx * 1.6, -1.9, 0.9, -0.75, 0.8, EM(D['iron'], D['iron'] if sx > 0 else D['iron_d']), ch=0.1)
        bar(d, (sx * 0.6, 1.1, 0.55), (sx * 0.6, 2.9, 0.55), 0.18, 0.18, D['girder']); bar(d, (sx * 0.6, 1.1, -0.55), (sx * 0.6, 2.9, -0.55), 0.18, 0.18, D['girder'])
        radiator(b, d, (sx * 2.0, 2.2, 0.0), (0, 0, 1), (0, 1, 0), 0.9, 0.75, 0.1, ribs=3)
    blk(b, -0.9, 0.9, -1.6, 0.9, 0.85, 1.25, EM(D['iron'], D['iron_d']), ch=0.1)
    ocyl(b, (0, 1.4, 0), (0, 2.9, 0), 0.62, D['iron_d'], sides=6)
    nozzle(d, (0, 2.9, 0), (0, 1, 0), 0.55, 0.85, 1.1, D['slab'], D['steel'], D['eng'], sides=8); nozzle(f, (0, 2.9, 0), (0, 1, 0), 0.55, 0.85, 1.1, D['slab'], D['steel'], D['eng'], sides=5)
    ocyl(d, (0, -2.6, -1.0), (0, -4.0, -1.0), 0.14, D['steel'], sides=6); obox(b, (0, -2.0, -0.98), (0.6, 0.9, 0.4), D['slab'])
    bar(d, (0.5, 0.4, 1.25), (0.5, 0.4, 1.45), 0.08, 0.08, D['girder'], up=V(1, 0, 0))
    b.done(); d.done(); f.done()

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

# ---------------------------------------------------------------- thrust towers (GC 0.99.3; docs/vision/space-battle.md section 4,
# docs/ASSETS.md's realism checklist, img/space-battle/shape-language.svg). Every Federation ship is built round its drive, which is
# the floor. From the bow: an armoured bow (a wedge of heavy plate laid in overlapping rows), a forward block with the guns and the
# sensors, a long spine of tanks and machinery carrying the radiators (panels standing out from it above and below, glowing dull red)
# and the thruster blocks, an after block where the crew live (decks stacked across the ship toward the drive: rows of windows run
# round the hull, a frame between every few decks), then the thrust plate and one great bell. The sections are eight-cornered and the
# same above as below: no deck that is "up", no bridge, no wings. Guns all round the hull, each barbette facing the way its mount faces;
# point defence at the corners, on short outriggers where it stands out from the hull. Realistic light and mid greys over dark seams;
# the livery only as bands, the hull number and the emblem on the flanks (sp_fed_livery, sp_fed_livery_accent: the game paints them in
# the player's colours), the running lights in the livery's glow (sp_fed_glow).
def OCT(y, hw, hh, ch, cz=None):
    """A tower's section at y (a station for prof8): half-width hw, half-height hh, its corners cut by ch across and cz up and down."""
    cz = ch if cz is None else cz
    return (y, hw - ch, hh, hw, hh - cz, -hh + cz, hw - ch, -hh)
TOW_EM = [F['seam']] * 8     # the hull under its plates: the seams between them
TOW_EM_LOD = [F['armor_m'], F['armor'], F['armor_m'], F['armor_d'], F['armor_m'], F['armor'], F['armor_m'], F['armor']]
def tw_hull(name, st, caps=(True, True)): return fed_hull(name, st, caps, em=TOW_EM, em_lod=TOW_EM_LOD)
def tw_pick(seed): return chooser(F['plate'], ((F['armor_m'], 0.2), (F['plate_w'], 0.17), (F['pale'], 0.07), (F['armor'], 0.1), (F['grime'], 0.03)), seed)
def tw_plates(pl, rg, spans, pw, plen, h, skip=None, seed=0, sides=2, hvar=0.5, faces=range(8)):
    """Plates on every face of a tower's hull (the corners' narrower), pw across and plen along, h proud."""
    g = max(0.25, min(pw, plen) * 0.085)     # (wide dark seams)
    for k in faces:     # each face its own plate sizes, the rows staggered, now and then a plate missing (the seam-dark hull under it)
        f, f2 = 0.7 + 0.75 * hsh(seed, k, 5), 0.75 + 0.6 * hsh(seed, k, 6)
        plating(pl, rg, k, spans, pw * f * (0.75 if k % 2 == 0 else 1.0), plen * f2, g, h, tw_pick(seed * 8 + k), skip=skip, sides=sides, hvar=hvar, jitter=0.75, holes=0.06)
def grow8(s, g): return (s[0] + g * 0.6, s[1] + g, s[2] + g, s[3] + g * 0.4, s[4] - g * 0.4, s[5] + g * 0.6, s[6] - g)
def tw_sleeve(mb, st, y, w, g, m):
    """A sleeve round the hull at y, w long and g proud of it: a frame between decks, or a band of the livery."""
    a, b = y - w / 2, y + w / 2
    rg = [ringY(a, prof8(*grow8(interp_st(st, a), g))), ringY(b, prof8(*grow8(interp_st(st, b), g)))]
    hull(mb, rg, [m] * 8, caps=(m, m))
def tw_decks(sh, st, y0, y1, step, lift, every=2.6, w=0.9, ht=0.55, skip=None, frame=3, faces=range(8), dark=0.14, slot=1.9, rows=1):
    """Decks stacked across the ship from y0 to y1, one every step: at each a row of lit windows round the hull (one every `every`
    metres across each face, a few dark), and a frame round the hull every `frame` decks."""
    n = max(1, int(round((y1 - y0) / step))); step = (y1 - y0) / n
    w = w * slot; every = every * slot * 0.75     # (slots, close: a deck reads as a line across the face, not a scatter of dots)
    for i in range(n):
        y = y0 + step * (i + 0.5); s = sec(st, y)
        if i % rows: continue
        for k in faces:
            E = s[(k + 1) % 8] - s[k]; L_ = E.length
            if L_ < every * 0.7: continue
            cnt = max(1, int(L_ / every))
            for j in range(cnt):
                p, nn = on_edge(st, k, (j + 0.5) / cnt, y)
                if (skip and skip(p)) or hsh(i, j, k, int(y0) & 0xff) < dark: continue
                decal(sh.lt, p, nn, E, w / 2, ht / 2, F['win'], lift)
        if frame and i % frame == frame - 1 and i < n - 1: tw_sleeve(sh.sb, st, y0 + step * (i + 1), max(0.5, step * 0.16), lift + 0.08, F['armor_d'])
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
SEGXY = {'a': ((0, 1), (1, 1)), 'b': ((1, 0.5), (1, 1)), 'c': ((1, 0), (1, 0.5)), 'd': ((0, 0), (1, 0)), 'e': ((0, 0), (0, 0.5)), 'f': ((0, 0.5), (0, 1)), 'g': ((0, 0.5), (1, 0.5))}
def face_axes(n):
    """On a face looking along n: the way text reads seen from outside (t) and its up (s)."""
    n = Vector(n).normalized(); up = V(0, 0, 1) if abs(n.z) < 0.9 else V(0, -1, 0)
    t = (-n).cross(up).normalized(); return n, t, n.cross(t).normalized()
def hull_number(mb, text, c, n, h, m, lift):
    """The hull number in seven-segment stencil, h tall, centred at c on a face looking along n."""
    n, t, s = face_axes(n); w = h * 0.55; sp = w + h * 0.3; k = h * 0.13; x0 = -(len(text) * sp - h * 0.3) / 2; c = Vector(c)
    for i, ch in enumerate(text):
        for sg in SEG.get(ch, ''):
            (ax, ay), (bx, by) = SEGXY[sg]; mx = x0 + i * sp + (ax + bx) / 2 * w; my = ((ay + by) / 2 - 0.5) * h; horiz = ay == by
            decal(mb, c + t * mx + s * my, n, t if horiz else s, (w if horiz else h / 2) / 2 + k / 2, k / 2, m, lift)
def emblem(mb, c, n, r, lift):
    """The emblem on a flank: the side's shield in the livery's accent, a chevron in its colour on it."""
    n, t, s = face_axes(n); c = Vector(c)
    P = lambda x, y, l: c + n * l + t * x * r + s * y * r
    mb.face([P(-0.8, 0.85, lift), P(0.8, 0.85, lift), P(0.8, 0.05, lift), P(0.0, -0.95, lift), P(-0.8, 0.05, lift)], F['livery2'], out=n)
    l2 = lift + 0.03
    mb.face([P(-0.5, 0.5, l2), P(0.0, 0.1, l2), P(0.5, 0.5, l2), P(0.5, 0.18, l2), P(0.0, -0.28, l2), P(-0.5, 0.18, l2)], F['livery'], out=n)
def stencil(mb, c, n, w, h, lines, lift):
    """Warning stencils: a few short white lines of 'text' (w by h in all), the way markings read at size."""
    n, t, s = face_axes(n); c = Vector(c)
    for i in range(lines):
        ln = w * (0.55 + 0.45 * hsh(int(c.x * 7), int(c.y * 3), i, 41))
        decal(mb, c + s * (h / 2 - h * (i + 0.5) / lines) + t * (ln - w) / 2, n, t, ln / 2, h / lines * 0.28, F['stencil'], lift)
def tw_radiator(sh, c, n, t, a, b, th=0.5):
    """A radiator panel standing out on its hinge, 2a along t by 2b, th thick: its faces glow dull red (in the far copy too) between
    dark ribs; the hinge along its root."""
    n, t, s = frame_of(n, t); c = Vector(c)
    obox(sh.sb, c, (2 * a, 2 * b, th), F['radiator'], axes=(t, s, n))
    ribs = max(5, int(a / 1.2)); bay = 1.9 * a / ribs
    for sg in (1, -1):
        for k in range(ribs): decal(sh.sb, c + n * sg * th / 2 + t * (-a * 0.95 + bay * (k + 0.5)), n * sg, t, bay * 0.16, b * 0.86, F['rad'], 0.02)
        decal(sh.dt, c + n * sg * th / 2 + s * (b * 0.9), n * sg, t, a * 0.97, max(0.08, b * 0.04), F['steel'], 0.03)
    root = c - s * b
    ocyl(sh.dt, root - t * a, root + t * a, max(0.3, th * 0.9), F['steel'], sides=8)
    for sg in (1, -1): decal(sh.dt, root + s * (b * 0.14) + n * sg * th / 2, n * sg, t, a * 0.97, b * 0.13, F['grime'], 0.06)
def tank(sh, a, b, r, sides=14):
    """A long tank from a to b with domed ends and two bands (a coarse twin in the far copy)."""
    a, b = Vector(a), Vector(b); ax = (b - a).normalized(); d = min(r * 0.5, (b - a).length * 0.2)
    for mb, sd in ((sh.dt, sides), (sh.fr, max(6, sides // 2))):
        ocyl(mb, a, a + ax * d, r * 0.55, F['tank'], sides=sd, r2=r, caps=(True, False))
        ocyl(mb, a + ax * d, b - ax * d, r, F['tank'], sides=sd, caps=(False, False))
        ocyl(mb, b - ax * d, b, r, F['tank'], sides=sd, r2=r * 0.55, caps=(False, True))
    for f in (0.18, 0.82): band(sh.dt, a.lerp(b, f), ax, r * 1.025, max(0.3, r * 0.14), sides, [F['armor_d']])
def rcs(sh, c, s_, outs):
    """A thruster block: a small housing, a nozzle on each face it fires from."""
    c = Vector(c); obox(sh.sb, c, (s_, s_, s_), F['armor_d'], mtop=F['armor'])
    for o in outs:
        o = Vector(o).normalized(); tt = V(0, 0, 1) if abs(o.z) < 0.9 else V(1, 0, 0)
        decal(sh.dt, c + o * s_ / 2, o, tt, s_ * 0.46, s_ * 0.46, F['grime'], 0.008)
        decal(sh.dt, c + o * s_ / 2, o, tt, s_ * 0.32, s_ * 0.32, F['steel'], 0.015); decal(sh.dt, c + o * s_ / 2, o, tt, s_ * 0.2, s_ * 0.2, F['black'], 0.03)
def rcs_on(sh, st, y, s_, fore):
    """Thruster blocks on the four corners of a block at y, firing out of the corner and along the ship."""
    for k in (0, 2, 4, 6):
        p, n = on_edge(st, k, 0.5, y); rcs(sh, p + n * (s_ * 0.45), s_, [n, V(0, -1 if fore else 1, 0)])
        decal(sh.dt, p + V(0, (1 if fore else -1) * s_ * 2.2, 0), n, (0, 1, 0), s_ * 1.8, s_ * 0.55, F['grime'], 0.5)     # soot down the hull from it
def tw_finish(sh, lift):
    """Wear on every block of a tower: paint worn to the metal along its corners here and there, and grime streaking along it."""
    for bi, (st, y0, y1) in enumerate(getattr(sh, 'tw_blocks', [])):
        n = max(1, int((y1 - y0) / 3.5))
        for k in range(8):
            for j in range(n):
                hv = hsh(bi, k, j, 71)
                if hv > 0.42: continue
                y = y0 + (j + 0.5) * (y1 - y0) / n; u = 0.04 if hsh(bi, k, j, 73) < 0.5 else 0.96
                p, nn = on_edge(st, k, u, y); L_ = 0.6 + 2.6 * hsh(bi, k, j, 74)
                decal(sh.dt, p, nn, (0, 1, 0), L_, 0.1 + 0.16 * hsh(bi, k, j, 75), F['scuff'], lift + 0.02)
                if hv < 0.07: p2, n2 = on_edge(st, k, 0.3 + 0.4 * hsh(bi, k, j, 76), y); decal(sh.dt, p2, n2, (0, 1, 0), 1.5 + 3.0 * hsh(bi, k, j, 77), 0.25 + 0.4 * hsh(bi, k, j, 78), F['grime'], lift + 0.015)
def lit_band(sh, st, y, w, lift):
    """The livery band edged in light: a thin lit strip in the livery's glow round each of its edges."""
    for yy in (y - w / 2 - 0.12, y + w / 2 + 0.12): tw_sleeve(sh.lt, st, yy, 0.14, lift + 0.03, F['glow'])
def warn_sign(sh, c, n, w, h, lift):
    """A lit warning sign: an amber frame round a dark panel, a few lit lines of text on it."""
    n_, t, s_ = face_axes(n); c = Vector(c)
    decal(sh.dt, c, n_, t, w / 2, h / 2, F['black'], lift)
    for sg in (1, -1): decal(sh.lt, c + s_ * sg * (h / 2 - h * 0.06), n_, t, w / 2, h * 0.05, F['warn'], lift + 0.02); decal(sh.lt, c + t * sg * (w / 2 - h * 0.06), n_, s_, h / 2, h * 0.05, F['warn'], lift + 0.02)
    for i in range(3):
        ln = w * (0.45 + 0.35 * hsh(int(c.y), i, 43))
        decal(sh.lt, c + s_ * (h * 0.22 - h * 0.22 * i) + t * (ln - w * 0.8) / 2, n_, t, ln / 2, h * 0.045, F['warn'] if i == 0 else F['sign'], lift + 0.02)
def screen_hatch(sh, c, n, w, h, lift):
    """A hatch with a lit screen beside it (the door's panel), hazard-striped below."""
    n_, t, s_ = face_axes(n); c = Vector(c)
    decal(sh.dt, c, n_, t, w / 2, h / 2, F['armor_d'], lift); decal(sh.dt, c, n_, t, w * 0.4, h * 0.42, F['black'], lift + 0.02)
    stripes(sh.dt, c - s_ * (h / 2 + h * 0.08), n_, t, w / 2, h * 0.06, 8, [F['hazard'], F['black']], lift + 0.02)
    decal(sh.lt, c + t * (w / 2 + w * 0.22), n_, t, w * 0.12, h * 0.16, F['screen'], lift + 0.03)
def tw_up(p, q):
    """The way a mount faces: out of a corner (both r and u large), off the top or the belly, or out of a flank."""
    sx = 1 if q.x > 0 else -1; sz = 1 if q.z > 0 else -1
    if abs(p['r']) >= 0.45 and abs(p['u']) >= 0.45: return V(sx, 0, sz).normalized()
    if abs(p['u']) >= abs(p['r']): return V(0, 0, sz)
    return V(sx, 0, 0)
def in_sec(st, p):
    s = sec(st, p.y); sg = 0
    for i in range(8):
        a, b = s[i], s[(i + 1) % 8]; cr = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)
        if abs(cr) < 1e-9: continue
        if sg == 0: sg = 1 if cr > 0 else -1
        elif (cr > 0) != (sg > 0): return False
    return True
def tw_mount(sh, i, st=None, depth=None, up=None):
    """A barbette at a gun or point-defence part, facing the way its mount faces, reaching down to the hull under it (st's section) or
    depth; a point-defence mount that stands well out from the hull is carried on an outrigger arm."""
    p = sh.S['parts'][i]; q = sh.p(i); up = up or tw_up(p, q)
    if depth is None:
        depth = 1.5
        if st is not None:
            for k in range(1, 260):
                if in_sec(st, q - up * (k * 0.25)): depth = k * 0.25 + 0.8; break
    model = sh.mm.get(i); r = 1.8 if p['kind'] == 'pd' else (4.6 if model == 'sp_fed_turret_light' else 7.6)
    if p['kind'] == 'pd' and depth > 3.5:
        a = q - up * (depth - 0.6); bar(sh.sb, q - up * 0.9, a, 2.8, 2.4, F['armor_d'], up=V(0, 1, 0) if abs(up.y) < 0.9 else V(0, 0, 1))
        if abs(up.z) < 0.1: decal(sh.lt, (q - up * 0.9).lerp(a, 0.5) + V(0, 0, 1.4), V(0, 0, 1), up, (depth - 1.5) / 2 * 0.8, 0.12, F['glow'], 0.02)
        depth = 1.4
    barbette(sh.sb, q, up, r, depth, F['armor_d'], rim=[F['hazard'], F['black']], sides=12 if r < 3 else 24, rim_h=min(0.8, r * 0.12), mtop=F['armor'])
    sh.put(i, q, up)
def tw_bow(sh, y0, y1, hw, hh, ch, tip=0.5, ph=0.6, seed=0):
    """The armoured bow: a wedge of heavy plate from the hull's full section (y1) to a blunt armoured face (y0), its plates thick and
    laid in overlapping rows, an armour plate over the face itself."""
    ym = y0 + (y1 - y0) * 0.4
    st = [OCT(y0, hw * tip, hh * tip, ch * tip), OCT(ym, hw * 0.9, hh * 0.9, ch * 0.95), OCT(y1, hw, hh, ch)]
    rg = tw_hull('bow', st)
    tw_plates(sh.pl, rg, [0, 1], max(2.0, hw * 0.55), max(3.0, (y1 - y0) * 0.32), ph * 1.5, sides=4, hvar=0.25, seed=seed)
    for k in (0, 2, 4, 6): plating(sh.pl, rg, k, [0, 1], max(1.6, hw * 0.42), max(2.6, (y1 - y0) * 0.26), max(0.3, ph * 0.5), ph * 2.6, chooser(F['armor_m'], ((F['plate_w'], 0.3), (F['armor'], 0.2)), seed + 90), sides=4, hvar=0.2, inset=(0.1, 0.1, 0.05, 0.05), holes=0)
    tw_sleeve(sh.sb, st, y1 - (y1 - y0) * 0.06, (y1 - y0) * 0.1, ph * 3.0, F['armor_d'])
    s0 = sec(st, y0); c0 = sum(s0, Vector()) / 8
    prism(sh.sb, [c0 + (v - c0) * 0.86 for v in s0], (0, -1, 0), ph * 2.6, F['armor_m'], F['armor_d'])
    sh.__dict__.setdefault('tw_blocks', []).append((st, y0, y1))
    return st
def tw_block(sh, name, y0, y1, hw, hh, ch, taper=1.0, caps=(True, True)):
    """A block of the tower from y0 to y1 (narrowing by taper toward y0)."""
    st = [OCT(y0, hw * taper, hh * taper, ch * taper), OCT(y1, hw, hh, ch)]
    sh.__dict__.setdefault('tw_blocks', []).append((st, y0, y1))
    return st, tw_hull(name, st, caps)
def tw_drive(sh, y_face, r_plate, bell, verniers=()):
    """The drive on the after block's stern face: the thrust plate, one great bell (r0, r1, length) and any verniers (x, z, r, length)."""
    yb = y_face + r_plate * 0.18
    ocyl(sh.sb, (0, y_face - 0.5, 0), (0, yb, 0), r_plate, F['armor_d'], sides=24, caps=(False, True), mcap=F['steel'])
    annulus(sh.dt, (0, yb, 0), (0, 1, 0), r_plate * 0.86, r_plate * 0.92, 24, [F['hazard'], F['black']], 0.02)
    annulus(sh.dt, (0, yb, 0), (0, 1, 0), bell[0] * 1.02, r_plate * 0.8, 24, [F['grime']], 0.012)
    r0, r1, L = bell
    nozzle(sh.sb, (0, yb, 0), (0, 1, 0), r0, r1, L, F['steel'], F['armor_d'], F['eng'], sides=20)
    band(sh.dt, (0, yb + L * 0.25, 0), (0, 1, 0), r0 + (r1 - r0) * 0.25 + 0.08, max(0.3, L * 0.05), 20, [F['armor_d']], r2=r0 + (r1 - r0) * 0.3 + 0.08)
    annulus(sh.lt, (0, yb, 0), (0, 1, 0), r0 * 1.04, r0 * 1.12, 16, [F['glow']], 0.01)
    for x, z, rr, LL in verniers: nozzle(sh.sb, (x, yb, z), (0, 1, 0), rr * 0.75, rr, LL, F['steel'], F['armor_d'], F['eng'], sides=10)
def spine(sh, y0, y1, k, t):
    """The spine: a square girder k from its axis, the tanks and machinery hung round it."""
    truss(sh.sb, sh.dt, k, k, y0, y1, max(4.0, k * 1.6), t, F['truss'])
def nav(sh, y, hw, z=0.0, r=0.3):
    """Navigation lights on the flanks: red to port (+X), green to starboard."""
    octa(sh.lt, (hw, y, z), r, F['red']); octa(sh.lt, (-hw, y, z), r, F['green'])
def chine_strip(sh, st, y0, y1, lift):
    """Running lights in the livery's glow along the four corners."""
    for k in (0, 2, 4, 6): edge_strip(sh.lt, st, k, 0.5, y0, y1, 0.16, 0.08, F['glow'], lift=lift)
def reactor_ring(sh, i, hw, hh, ch, half, lift):
    """The reactor's housing round the spine: an armoured drum (eight-cornered) with glowing vents round it."""
    q = sh.p(i); st, rg = tw_block(sh, 'reactor', q.y - half, q.y + half, hw, hh, ch)
    tw_plates(sh.pl, rg, [0], max(2.0, hw * 0.5), half * 0.6, lift * 0.6, seed=77)
    for k in range(8):
        p, n = on_edge(st, k, 0.5, q.y); vent(sh.dt, p, n, (0, 1, 0), half * 0.55, max(0.5, hw * 0.08), 3, F['black'], F['glow'], lift + 0.05)
    sh.put(i, q); return st

def fed_corvette():
    # a short tower: the armoured bow, the forward block with the point defence on top and the keel gun under it, a short spine (four
    # tanks, a radiator above and below, the side point defence out on arms from the machinery block), the crew block, the bell.
    sh = Ship('fed_corvette'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt; H_ = 0.12; LIFT = H_ * 1.3 + 0.05
    st_b = tw_bow(sh, -35, -26, 5.2, 5.6, 1.8, tip=0.5, ph=0.28, seed=1)
    st_f, rg = tw_block(sh, 'fore', -26, -6, 5.2, 5.6, 1.8)
    tw_plates(pl, rg, [0], 4.05, 5.88, H_, seed=2, skip=lambda c: (c - sh.p(1)).length < 2.4 or (c.z < -4 and abs(c.x) < 1.5))
    tw_decks(sh, st_f, -24, -8, 2.9, LIFT, every=2.0, w=0.6, ht=0.4, faces=(1, 5), frame=0, rows=2)
    tw_mount(sh, 1, st_f)
    # the keel gun (the fixed light mass driver): its housing under the forward block, its barrel out under the bow
    obox(sb, (0, -16, -6.2), (2.4, 22, 1.4), F['armor_d'], mtop=F['armor']); ocyl(sb, (0, -27, -6.2), (0, -34.8, -6.2), 0.4, F['black'], sides=8)
    obox(dt, (0, -34.2, -6.2), (0.9, 1.1, 0.9), F['armor']); stripes(dt, (0, -16, -6.92), (0, 0, -1), (0, 1, 0), 3.0, 0.5, 6, [F['hazard'], F['black']], 0.02)
    # the spine
    spine(sh, -6, 17, 2.0, 0.5)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 2.95, -4, sz * 2.95), (sx * 2.95, 8.5, sz * 2.95), 1.45, 12)
    mst, mrg = tw_block(sh, 'machinery', 9, 16, 3.6, 3.6, 1.0)
    tw_plates(pl, mrg, [0], 2.97, 4.76, 0.08, seed=3)
    for i in (2, 3): tw_mount(sh, i, depth=abs(sh.p(i).x) - 3.6 + 0.8)
    tw_radiator(sh, (0, 2.5, 2.4 + 2.0), (1, 0, 0), (0, 1, 0), 5.5, 2.0, 0.3); tw_radiator(sh, (0, 2.5, -2.4 - 2.0), (1, 0, 0), (0, 1, 0), 5.5, 2.0, 0.3)
    for y in (-4.6, 15.4):
        for sx in (-1, 1): rcs(sh, (sx * 3.2, y, 3.2), 0.9, [(sx, 0, 0), (0, 0, 1)]); rcs(sh, (sx * 3.2, y, -3.2), 0.9, [(sx, 0, 0), (0, 0, -1)])
    # the crew block
    st_a, rg = tw_block(sh, 'aft', 17, 30.4, 5.6, 6.0, 2.0)
    tw_plates(pl, rg, [0], 4.05, 5.6, H_, seed=4, skip=lambda c: abs(c.y - 18.0) < 0.9)
    tw_decks(sh, st_a, 19, 30, 2.6, LIFT, every=1.9, w=0.6, ht=0.4, frame=2)
    tw_sleeve(sb, st_a, 18.0, 1.2, LIFT * 0.6, F['livery']); lit_band(sh, st_a, 18.0, 1.2, LIFT)
    for sx in (-1, 1):
        hull_number(lt, '14', (sx * 5.6, 24.5, 1.4), (sx, 0, 0), 1.5, F['sign'], LIFT + 0.02)
        emblem(dt, (sx * 5.2, -17, 0.6), (sx, 0, 0), 1.3, LIFT + 0.02)
        stencil(dt, (sx * 5.2, -21.5, -2.6), (sx, 0, 0), 2.2, 0.8, 3, LIFT + 0.02)
    nav(sh, 28.5, 5.85); chine_strip(sh, st_a, 19, 29, LIFT)
    octa(lt, (0, -35.3, 2.4), 0.22, F['lamp']); octa(lt, (0, 30.0, 6.2), 0.22, F['lamp'])
    tw_drive(sh, 30.4, 4.2, (2.2, 3.8, 3.8))
    for sx in (-1, 1): warn_sign(sh, (sx * 5.6, 21.5, -2.6), (sx, 0, 0), 2.0, 0.9, LIFT + 0.02); screen_hatch(sh, (sx * 5.2, -12, -2.0), (sx, 0, 0), 1.3, 1.8, LIFT + 0.02)
    tw_finish(sh, LIFT)
    return sh.done()

def fed_frigate():
    # a longer tower: the missile cells in armoured boxes on its flanks (hatches on top), the point defence on a pedestal over the spine,
    # four tanks and three radiators, the crew block, the bell.
    sh = Ship('fed_frigate'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt; H_ = 0.16; LIFT = H_ * 1.3 + 0.05
    tw_bow(sh, -60, -46, 7.5, 8.5, 2.6, tip=0.5, ph=0.36, seed=11)
    st_f, rg = tw_block(sh, 'fore', -46, -4, 7.5, 8.5, 2.6)
    boxes = lambda c: abs(c.x) > 6.0 and -31.0 < c.y < -5.0 and c.z > -7
    tw_plates(pl, rg, [0], 4.86, 7, H_, seed=12, skip=lambda c: boxes(c) or (c.z < -7 and abs(c.x) < 1.6))
    tw_decks(sh, st_f, -44, -6, 3.0, LIFT, every=2.2, w=0.7, ht=0.45, skip=boxes, frame=4, faces=(1, 5, 0, 6), rows=2)
    for i in sh.idx('launcher'):
        q = sh.p(i); sx = 1 if q.x > 0 else -1; xc = sx * 11.1
        obox(sb, (xc, q.y, q.z - 6.3), (7.2, 24, 12.6), F['armor'], mtop=F['armor_d'])
        plating(pl, [ringY(q.y - 12, [(sx * 14.7, q.z - 12.4), (sx * 14.7, q.z - 0.2)]), ringY(q.y + 12, [(sx * 14.7, q.z - 12.4), (sx * 14.7, q.z - 0.2)])], 0, [0], 3.0, 5.0, 0.24, H_, tw_pick(13 + sx), out=(sx, 0, 0))
        for c_ in range(2):
            for r_ in range(6):
                cc = V(xc + (c_ - 0.5) * 3.0, q.y + (r_ - 2.5) * 3.6, q.z)
                decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.6, 1.3, F['plate'], 0.02); decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.35, 1.05, F['black'], 0.05)
        stripes(dt, (xc, q.y - 12.02, q.z - 1.0), (0, -1, 0), (1, 0, 0), 3.4, 0.5, 9, [F['hazard'], F['black']], 0.02)
        stencil(dt, (sx * 14.75, q.y + 4, q.z - 4.0), (sx, 0, 0), 4.0, 1.4, 3, H_ + 0.05)
        decal(lt, (sx * 14.75, q.y, q.z - 10.6), (sx, 0, 0), (0, 1, 0), 11.0, 0.12, F['glow'], H_ + 0.05)
        sh.put(i, q)
    # the keel gun
    obox(sb, (0, -26, -9.2), (3.0, 32, 1.6), F['armor_d'], mtop=F['armor']); ocyl(sb, (0, -42, -9.2), (0, -59.8, -9.2), 0.5, F['black'], sides=8)
    obox(dt, (0, -59.2, -9.2), (1.2, 1.4, 1.2), F['armor'])
    # the spine
    spine(sh, -4, 32, 3.0, 0.7)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 4.6, -2, sz * 4.6), (sx * 4.6, 19, sz * 4.6), 2.3, 14)
    mst, mrg = tw_block(sh, 'machinery', 22, 31.6, 5.6, 5.6, 1.6)
    tw_plates(pl, mrg, [0], 3.78, 5.6, 0.1, seed=14)
    pq = sh.p(3); obox(sb, (0, pq.y, 6.4), (3.4, 3.4, 6.6), F['armor_d'], mtop=F['armor']); tw_mount(sh, 3, depth=1.2)
    tw_radiator(sh, (0, 3.5, 3.2 + 3.4), (1, 0, 0), (0, 1, 0), 5.0, 3.4, 0.35); tw_radiator(sh, (0, 17.5, 3.2 + 2.2), (1, 0, 0), (0, 1, 0), 3.0, 2.2, 0.35)
    tw_radiator(sh, (0, 8.5, -3.2 - 3.6), (1, 0, 0), (0, 1, 0), 10.0, 3.6, 0.35)
    for y in (-2.5, 30.6):
        for sx in (-1, 1): rcs(sh, (sx * 4.6, y, 4.6), 1.2, [(sx, 0, 0), (0, 0, 1)]); rcs(sh, (sx * 4.6, y, -4.6), 1.2, [(sx, 0, 0), (0, 0, -1)])
    # the crew block
    st_a, rg = tw_block(sh, 'aft', 32, 50.4, 8.0, 9.2, 2.8)
    tw_plates(pl, rg, [0], 4.86, 6.44, H_, seed=15, skip=lambda c: abs(c.y - 33.2) < 1.0)
    tw_decks(sh, st_a, 34.5, 50, 2.6, LIFT, every=2.0, w=0.7, ht=0.45, frame=2)
    tw_sleeve(sb, st_a, 33.2, 1.6, LIFT * 0.6, F['livery']); lit_band(sh, st_a, 33.2, 1.6, LIFT)
    for sx in (-1, 1):
        hull_number(lt, '22', (sx * 8.0, 42, 2.0), (sx, 0, 0), 2.2, F['sign'], LIFT + 0.02)
        emblem(dt, (sx * 7.5, -39, 1.0), (sx, 0, 0), 1.9, LIFT + 0.02)
    nav(sh, 48.5, 8.25); chine_strip(sh, st_a, 35, 49, LIFT)
    octa(lt, (0, -60.3, 3.6), 0.3, F['lamp']); octa(lt, (0, 50.4, 9.6), 0.3, F['lamp'])
    tw_drive(sh, 50.4, 6.0, (3.2, 5.6, 8.5))
    for sx in (-1, 1): warn_sign(sh, (sx * 8.0, 38, -4.8), (sx, 0, 0), 3.0, 1.2, LIFT + 0.02); screen_hatch(sh, (sx * 7.5, -40, -3.2), (sx, 0, 0), 1.8, 2.2, LIFT + 0.02)
    tw_finish(sh, LIFT)
    return sh.done()

def fed_destroyer():
    # long and lean: the torpedo tube's mouth in a heavy armoured snout, the heavy turret on top of the forward block, the reactor's
    # housing on the spine with the point defence out on arms from it, the shield generator on a pedestal over the after spine, tanks
    # and radiators, the crew block, the bell.
    sh = Ship('fed_destroyer'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt; H_ = 0.2; LIFT = H_ * 1.3 + 0.05
    tw_bow(sh, -90, -62, 10.5, 11.5, 3.2, tip=0.6, ph=0.55, seed=21)
    disc(dt, (0, -90.9, 0), (0, -1, 0), 2.7, 16, F['black'], 0.02); annulus(dt, (0, -90.9, 0), (0, -1, 0), 2.75, 3.4, 16, [F['hazard'], F['black']], 0.02)
    annulus(lt, (0, -90.9, 0), (0, -1, 0), 2.2, 2.45, 12, [F['glow']], 0.04); sh.put(1, V(0, -85.5, 0))
    st_f, rg = tw_block(sh, 'fore', -62, 2, 10.5, 11.5, 3.2)
    tur = sh.p(2)
    tw_plates(pl, rg, [0], 5.94, 8.4, H_, seed=22, skip=lambda c: (c - tur).length < 8.2)
    tw_decks(sh, st_f, -60, 0, 3.2, LIFT, every=2.4, w=0.8, ht=0.5, skip=lambda c: (c - tur).length < 8.6, frame=4, faces=(1, 5, 0, 6), rows=2)
    tw_mount(sh, 2, st_f)
    spine(sh, 2, 62, 4.0, 0.9)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 6.3, 4, sz * 6.3), (sx * 6.3, 22, sz * 6.3), 2.6, 14)
        tank(sh, (sx * 6.3, 41, -6.3), (sx * 6.3, 60, -6.3), 2.6, 14)
    rst = reactor_ring(sh, 5, 9.0, 9.0, 2.6, 7.5, LIFT)
    for i in (3, 4): tw_mount(sh, i, depth=abs(sh.p(i).x) - 9.0 + 0.8)
    obox(sb, (0, 49.5, 6.75), (8, 10, 6.5), F['armor_d'], mtop=F['armor']); fed_dome(sh, 6, 10.0, 3.5)
    tw_radiator(sh, (0, 13, 4.4 + 5.0), (1, 0, 0), (0, 1, 0), 8.0, 5.0, 0.4); tw_radiator(sh, (0, 13, -4.4 - 5.0), (1, 0, 0), (0, 1, 0), 8.0, 5.0, 0.4)
    for y in (3.5, 60.5):
        for sx in (-1, 1): rcs(sh, (sx * 5.0, y, 5.0), 1.4, [(sx, 0, 0), (0, 0, 1)]); rcs(sh, (sx * 5.0, y, -5.0), 1.4, [(sx, 0, 0), (0, 0, -1)])
    st_a, rg = tw_block(sh, 'aft', 62, 80, 11.5, 12.5, 3.5)
    tw_plates(pl, rg, [0], 5.94, 7, H_, seed=23, skip=lambda c: abs(c.y - 63.4) < 1.2)
    tw_decks(sh, st_a, 65, 80, 2.8, LIFT, every=2.2, w=0.8, ht=0.5, frame=2)
    tw_sleeve(sb, st_a, 63.4, 2.0, LIFT * 0.6, F['livery']); lit_band(sh, st_a, 63.4, 2.0, LIFT)
    for sx in (-1, 1):
        hull_number(lt, '31', (sx * 11.5, 71.5, 3.0), (sx, 0, 0), 3.0, F['sign'], LIFT + 0.02)
        emblem(dt, (sx * 10.5, -44, 1.5), (sx, 0, 0), 2.6, LIFT + 0.02)
        stencil(dt, (sx * 10.5, -50, -5.5), (sx, 0, 0), 4.5, 1.6, 4, LIFT + 0.02)
        p_, n_ = on_edge(st_f, 1 if sx > 0 else 5, 0.5, -30); decal(dt, p_, n_, (0, 1, 0), 2.6, 2.0, F['armor_d'], LIFT); decal(dt, p_, n_, (0, 1, 0), 2.1, 1.5, F['black'], LIFT + 0.02)
        stripes(dt, p_ + V(0, 0, -2.4), n_, (0, 1, 0), 2.6, 0.3, 8, [F['hazard'], F['black']], LIFT + 0.02)
    nav(sh, 77, 11.75); chine_strip(sh, st_a, 65, 79, LIFT)
    octa(lt, (0, -90.5, 6.5), 0.35, F['lamp']); octa(lt, (0, 80, 12.8), 0.35, F['lamp'])
    tw_drive(sh, 80, 8.0, (4.4, 7.6, 8.4))
    for sx in (-1, 1): warn_sign(sh, (sx * 11.5, 66, -7.0), (sx, 0, 0), 4.0, 1.6, LIFT + 0.02); screen_hatch(sh, (sx * 11.5, 77, -4.0), (sx, 0, 0), 2.2, 2.8, LIFT + 0.02)
    tw_finish(sh, LIFT)
    return sh.done()

def fed_cruiser():
    # the tallest tower: the armoured bow, the forward block with its guns round it (two heavy turrets on the upper corners, one under
    # the belly, the missile cells on top, point defence out on arms), the spine (tanks, the reactor's housing, the gun block with the
    # after turret on top, radiators above and below), the crew block with the shield generator and the after point defence, the bell.
    sh = Ship('fed_cruiser'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt; H_ = 0.34; LIFT = H_ * 1.3 + 0.05
    tw_bow(sh, -150, -116, 19.5, 20.5, 6.0, tip=0.5, ph=0.95, seed=31)
    st_f, rg = tw_block(sh, 'fore', -116, 0, 19.5, 20.5, 6.0)
    tur = [sh.p(i) for i in (1, 2, 4)]; cells = far_box((0, -8, 22), (8.6, 8.6, 3)); pdf = [sh.p(6), sh.p(7)]
    keep = lambda c: any((c - t).length < 8.4 for t in tur) or cells(c) or any((c - p_).length < 2.6 for p_ in pdf)
    tw_plates(pl, rg, [0], 9.45, 14, H_, seed=32, skip=keep)
    tw_decks(sh, st_f, -113, -2, 3.4, LIFT, every=3.0, w=1.0, ht=0.6, skip=keep, frame=4, faces=(1, 5, 0, 6), rows=2)
    for i in (1, 2, 4): tw_mount(sh, i, st_f)
    for i in (6, 7): tw_mount(sh, i, st_f)
    q = sh.p(5); obox(sb, (0, q.y, q.z - 1.65), (16, 15, 3.3), F['armor'], mtop=F['armor_d'])
    for c_ in range(4):
        for r_ in range(4):
            cc = V((c_ - 1.5) * 3.5, q.y + (r_ - 1.5) * 3.4, q.z)
            decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.6, 1.5, F['plate'], 0.02); decal(dt, cc, (0, 0, 1), (0, 1, 0), 1.32, 1.22, F['black'], 0.05)
    for sx in (-1, 1): stripes(dt, (sx * 8.02, q.y, q.z - 1.2), (sx, 0, 0), (0, 1, 0), 7.0, 0.6, 14, [F['hazard'], F['black']], 0.02)
    sh.put(5, q)
    # the spine
    spine(sh, 0, 84, 7.5, 1.4)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 11.2, 2.5, sz * 11.2), (sx * 11.2, 26.5, sz * 11.2), 4.8, 16)
    reactor_ring(sh, 10, 15.0, 15.0, 4.5, 9.5, LIFT)
    st_g, rg = tw_block(sh, 'gunblock', 57, 79, 14.0, 20.5, 4.5)
    tw_plates(pl, rg, [0], 8.1, 11.2, H_, seed=33, skip=lambda c: (c - sh.p(3)).length < 8.4)
    tw_mount(sh, 3, st_g)
    for sx in (-1, 1): tank(sh, (sx * 11.2, 81, -11.2), (sx * 11.2, 83.6, -11.2), 4.0, 12)
    tw_radiator(sh, (0, 14.5, 8.2 + 8.0), (1, 0, 0), (0, 1, 0), 11.5, 8.0, 0.6); tw_radiator(sh, (0, 14.5, -8.2 - 8.0), (1, 0, 0), (0, 1, 0), 11.5, 8.0, 0.6)
    tw_radiator(sh, (0, 52.5, 15.5 + 4.2), (1, 0, 0), (0, 1, 0), 3.8, 4.2, 0.5); tw_radiator(sh, (0, 52.5, -15.5 - 4.2), (1, 0, 0), (0, 1, 0), 3.8, 4.2, 0.5)
    for y, k in ((1.5, 8.6), (82.0, 8.6)):
        for sx in (-1, 1): rcs(sh, (sx * k, y, k), 2.2, [(sx, 0, 0), (0, 0, 1)]); rcs(sh, (sx * k, y, -k), 2.2, [(sx, 0, 0), (0, 0, -1)])
    rcs_on(sh, st_f, -112.5, 2.4, True)
    # the crew block
    st_a, rg = tw_block(sh, 'aft', 84, 136, 21.0, 22.0, 6.5)
    aft_keep = lambda c: abs(c.y - 86.5) < 1.8 or (c - sh.p(11)).length < 7.5 or any((c - sh.p(i)).length < 2.6 for i in (8, 9))
    tw_plates(pl, rg, [0], 9.45, 12.6, H_, seed=34, skip=aft_keep)
    tw_decks(sh, st_a, 89, 135, 3.4, LIFT, every=3.0, w=1.0, ht=0.6, skip=lambda c: (c - sh.p(11)).length < 7.5, frame=3)
    tw_sleeve(sb, st_a, 86.5, 3.2, LIFT * 0.6, F['livery']); lit_band(sh, st_a, 86.5, 3.2, LIFT)
    for i in (8, 9): tw_mount(sh, i, st_a)
    obox(sb, (0, sh.p(11).y, 21.0), (13, 13, 2.6), F['armor_d'], mtop=F['armor']); fed_dome(sh, 11, 22.3, 5.0)
    for sx in (-1, 1):
        hull_number(lt, '07', (sx * 21.0, 116, 4.0), (sx, 0, 0), 6.0, F['sign'], LIFT + 0.02)
        emblem(dt, (sx * 19.5, -86, 3.0), (sx, 0, 0), 5.0, LIFT + 0.02)
        stencil(dt, (sx * 19.5, -96, -9.0), (sx, 0, 0), 8.0, 2.6, 4, LIFT + 0.02)
        for y in (-30, 104):
            p_, n_ = on_edge(st_f if y < 0 else st_a, 1 if sx > 0 else 5, 0.5, y); decal(dt, p_, n_, (0, 1, 0), 3.4, 2.4, F['armor_d'], LIFT); decal(dt, p_, n_, (0, 1, 0), 2.8, 1.8, F['black'], LIFT + 0.02)
            stripes(dt, p_ + V(0, 0, -2.9), n_, (0, 1, 0), 3.4, 0.35, 8, [F['hazard'], F['black']], LIFT + 0.02)
    rcs_on(sh, st_a, 132.5, 2.4, False)
    nav(sh, 132, 21.4, r=0.5); chine_strip(sh, st_a, 89, 134, LIFT); chine_strip(sh, st_f, -112, -4, LIFT)
    octa(lt, (0, -150.5, 9.0), 0.5, F['lamp']); octa(lt, (0, 136, 22.5), 0.5, F['lamp']); octa(lt, (0, 136, -22.5), 0.5, F['lamp'])
    tw_drive(sh, 136, 15.0, (7.5, 12.5, 11.2))
    for sx in (-1, 1): warn_sign(sh, (sx * 21.0, 100, -10.0), (sx, 0, 0), 6.0, 2.4, LIFT + 0.02); screen_hatch(sh, (sx * 19.5, -20, -9.0), (sx, 0, 0), 3.0, 4.0, LIFT + 0.02)
    tw_finish(sh, LIFT)
    return sh.done()

def fed_carrier():
    # broad: the armoured bow, a wide forward block with a light turret on a raised gun deck and point defence on arms, the hangar
    # section (a core between two long hangar modules whose bays open to port and starboard: wings leave them), the spine (the
    # reactor's housing, tanks, radiators in a cross), the crew block with the shield generator and the after point defence, the bell.
    sh = Ship('fed_carrier'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt; H_ = 0.34; LIFT = H_ * 1.3 + 0.05
    tw_bow(sh, -170, -140, 30.0, 19.0, 6.0, tip=0.5, ph=0.95, seed=41)
    st_f, rg = tw_block(sh, 'fore', -140, -82, 30.0, 19.0, 6.0)
    tq = sh.p(1); keep_f = lambda c: far_box((0, tq.y, 20), (7.5, 7.5, 3))(c) or any((c - sh.p(i)).length < 2.6 for i in (4, 5))
    tw_plates(pl, rg, [0], 9.45, 14, H_, seed=42, skip=keep_f)
    tw_decks(sh, st_f, -138, -84, 3.4, LIFT, every=3.0, w=1.0, ht=0.6, skip=keep_f, frame=4, faces=(1, 5, 0, 6), rows=2)
    obox(sb, (0, tq.y, 20.0), (12, 12, 2.2), F['armor_d'], mtop=F['armor']); tw_mount(sh, 1, depth=2.0)
    for i in (4, 5): tw_mount(sh, i, st_f)
    # the hangar section: the core, and a hangar module on each flank
    hy0, hy1 = -82.0, 48.0
    st_h, rg = tw_block(sh, 'core', hy0, hy1, 20.0, 21.0, 6.0)
    tw_plates(pl, rg, [0], 9.45, 14, H_, seed=43, faces=(0, 6, 7, 2, 3, 4))
    tw_decks(sh, st_h, hy0 + 3, hy1 - 3, 3.4, LIFT, every=3.0, w=1.0, ht=0.6, faces=(0, 6, 2, 4), frame=5, rows=2)
    for sx in (-1, 1):
        X = lambda x: sx * x
        roof = [(X(20.0), 16.0), (X(45.0), 16.0), (X(45.0), 11.0), (X(20.0), 11.0)]
        floor_ = [(X(45.0), -11.0), (X(45.0), -16.0), (X(20.0), -16.0), (X(20.0), -11.0)]
        if sx < 0: roof, floor_ = roof[::-1], floor_[::-1]
        ext_xz(sb, roof, hy0, hy1, F['armor'], mcap=F['armor_d']); ext_xz(sb, floor_, hy0, hy1, F['armor'], mcap=F['armor_d'])
        ext_xz(sb, [(X(20.0), 11.0), (X(25.0), 11.0), (X(25.0), -11.0), (X(20.0), -11.0)][::sx], hy0, hy1, F['bay'])
        for y0_, y1_ in ((hy0, hy0 + 6), (hy1 - 6, hy1)): ext_xz(sb, [(X(25.0), 11.0), (X(45.0), 11.0), (X(45.0), -11.0), (X(25.0), -11.0)][::sx], y0_, y1_, F['armor'], mcap=F['armor_d'])
        wr = [ringY(hy0, [(X(20.5), 16.0), (X(44.5), 16.0)]), ringY(hy1, [(X(20.5), 16.0), (X(44.5), 16.0)])]
        plating(pl, wr, 0, [0], 7.0, 10, 0.5, H_, tw_pick(44 + sx), out=(0, 0, 1))
        wf = [ringY(hy0, [(X(44.5), -16.0), (X(20.5), -16.0)]), ringY(hy1, [(X(44.5), -16.0), (X(20.5), -16.0)])]
        plating(pl, wf, 0, [0], 7.0, 10, 0.5, H_, tw_pick(46 + sx), out=(0, 0, -1))
        nb = 5; by0, by1 = hy0 + 6, hy1 - 6; bw = (by1 - by0) / nb
        for j in range(1, nb): obox(sb, (X(35.0), by0 + bw * j, 0), (20.0, 1.6, 22.0), F['armor_d'])
        for j in range(nb):
            yc = by0 + bw * (j + 0.5)
            decal(sb, (X(25.0), yc, 6.0), (sx, 0, 0), (0, 1, 0), bw * 0.4, 0.3, F['baylit'], 0.02); decal(sb, (X(25.0), yc, -5.0), (sx, 0, 0), (0, 1, 0), bw * 0.4, 0.25, F['baylit'], 0.02)
            decal(dt, (X(25.0), yc, 0.5), (sx, 0, 0), (0, 1, 0), bw * 0.3, 2.4, F['black'], 0.02)
            decal(lt, (X(34.0), yc, 10.95), (0, 0, -1), (0, 1, 0), bw * 0.38, 0.3, F['baylit'], 0.02)
            for lane in (-1, 1):
                for m_ in range(6): decal(lt, (X(26.5 + m_ * 3.0), yc + lane * bw * 0.22, -10.95), (0, 0, 1), (1, 0, 0), 0.45, 0.28, F['glow'] if m_ < 5 else F['hazard'], 0.02)
            stripes(dt, (X(44.97), yc, -11.6), (sx, 0, 0), (0, 1, 0), bw * 0.46, 0.45, 12, [F['hazard'], F['black']], 0.02)
            stripes(dt, (X(44.97), yc, 11.6), (sx, 0, 0), (0, 1, 0), bw * 0.46, 0.45, 12, [F['hazard'], F['black']], 0.02)
            hull_number(lt, str(j + 1), (X(45.0), yc, 13.5), (sx, 0, 0), 2.6, F['stencil'], 0.04)
        bar(lt, (X(44.8), by0 + 1, -11.1), (X(44.8), by1 - 1, -11.1), 0.25, 0.2, F['glow']); bar(lt, (X(44.8), by0 + 1, 11.1), (X(44.8), by1 - 1, 11.1), 0.25, 0.2, F['glow'], up=V(0, 0, -1))
        for y in (hy0 + 2, hy1 - 2): octa(lt, (X(45.2), y, 15.0), 0.55, F['red'] if sx > 0 else F['green'])
        emblem(dt, (X(45.0), hy0 + 3.0, 0.0), (sx, 0, 0), 2.4, 0.04)
    for i in sh.idx('hangar'): sh.put(i, sh.p(i))
    # the spine
    spine(sh, hy1, 98, 8.0, 1.5)
    reactor_ring(sh, 8, 16.0, 16.0, 4.8, 6.5, LIFT)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 12.0, 61, sz * 12.0), (sx * 12.0, 96, sz * 12.0), 4.4, 16)
    tw_radiator(sh, (0, 78, 8.6 + 8.0), (1, 0, 0), (0, 1, 0), 15.0, 8.0, 0.6); tw_radiator(sh, (0, 78, -8.6 - 8.0), (1, 0, 0), (0, 1, 0), 15.0, 8.0, 0.6)
    for sx in (-1, 1): tw_radiator(sh, (sx * (8.6 + 17.5), 78, 0), (0, 0, 1), (0, 1, 0), 15.0, 17.5, 0.6)
    for sx in (-1, 1):
        for sz in (-1, 1): rcs(sh, (sx * 9.2, 96.5, sz * 9.2), 2.2, [(sx, 0, 0), (0, 0, sz)])
    rcs_on(sh, st_f, -137.0, 2.4, True)
    # the crew block
    st_a, rg = tw_block(sh, 'aft', 98, 150.6, 30.0, 21.0, 6.5)
    keep_a = lambda c: abs(c.y - 100.5) < 1.8 or (c - sh.p(9)).length < 7.5 or any((c - sh.p(i)).length < 2.6 for i in (6, 7))
    tw_plates(pl, rg, [0], 9.45, 12.6, H_, seed=47, skip=keep_a)
    tw_decks(sh, st_a, 103, 150, 3.4, LIFT, every=3.0, w=1.0, ht=0.6, skip=lambda c: (c - sh.p(9)).length < 7.5, frame=3)
    tw_sleeve(sb, st_a, 100.5, 3.2, LIFT * 0.6, F['livery']); lit_band(sh, st_a, 100.5, 3.2, LIFT)
    for i in (6, 7): tw_mount(sh, i, st_a)
    obox(sb, (0, sh.p(9).y, 19.6), (13, 13, 2.6), F['armor_d'], mtop=F['armor']); fed_dome(sh, 9, 20.9, 5.0)
    for sx in (-1, 1):
        hull_number(lt, '02', (sx * 30.0, 128, 4.0), (sx, 0, 0), 6.0, F['sign'], LIFT + 0.02)
        emblem(dt, (sx * 30.0, -112, 2.5), (sx, 0, 0), 5.0, LIFT + 0.02)
    nav(sh, 146, 30.4, r=0.5); chine_strip(sh, st_a, 103, 149, LIFT); chine_strip(sh, st_f, -138, -84, LIFT)
    octa(lt, (0, -170.5, 7.0), 0.5, F['lamp']); octa(lt, (0, 150.6, 21.5), 0.5, F['lamp'])
    tw_drive(sh, 150.6, 16.0, (8.0, 13.0, 16.4))
    for sx in (-1, 1): warn_sign(sh, (sx * 30.0, 112, -9.0), (sx, 0, 0), 6.0, 2.4, LIFT + 0.02); screen_hatch(sh, (sx * 30.0, -100, -6.0), (sx, 0, 0), 3.0, 4.0, LIFT + 0.02)
    tw_finish(sh, LIFT)
    return sh.done()

def fed_transport():
    # a stack of modules on a spine: the command module at the bow (armoured nose, decks of windows), three rings of troop and cargo
    # modules round the girder (the after ring carries two landers, the dropships it lands, clamped to its flanks), the point
    # defence on the middle ring's top module, the drive block, the bell.
    sh = Ship('fed_transport'); sb, pl, dt, lt = sh.sb, sh.pl, sh.dt, sh.lt; H_ = 0.2; LIFT = H_ * 1.3 + 0.05
    tw_bow(sh, -80, -68, 9.0, 9.5, 3.0, tip=0.55, ph=0.5, seed=51)
    st_c, rg = tw_block(sh, 'command', -68, -50, 9.0, 9.5, 3.0)
    tw_plates(pl, rg, [0], 5.4, 7, H_, seed=52)
    tw_decks(sh, st_c, -66, -51, 2.8, LIFT, every=2.2, w=0.8, ht=0.5, frame=0)
    spine(sh, -50, 38, 4.0, 1.0)
    pq = sh.p(1)
    for j, (y0, y1) in enumerate(((-48, -22), (-20, 6), (8, 34))):
        for name, (cx, cz) in (('top', (0, 10.6 if j != 1 else 9.9)), ('bot', (0, -10.6)), ('port', (13.6, 0)), ('stbd', (-13.6, 0))):
            if j == 2 and name in ('port', 'stbd'): continue
            mst = [(y0, 6.2 - 2.0, cz + 6.2, 6.2, cz + 4.2, cz - 4.2, 6.2 - 2.0, cz - 6.2), (y1, 6.2 - 2.0, cz + 6.2, 6.2, cz + 4.2, cz - 4.2, 6.2 - 2.0, cz - 6.2)]
            rg_ = hull_rings(mst, cx, 0.0); a = MB('mod%d%s' % (j, name), only='full'); hull(a, rg_, TOW_EM, caps=(F['armor_d'], F['armor_d'])); a.done()
            b = MB('mod%d%s_far' % (j, name), only='lod'); hull(b, rg_, TOW_EM_LOD, caps=(F['armor_d'], F['armor_d'])); b.done()
            tw_plates(pl, rg_, [0], 4.86, 7, H_, seed=53 + j * 4 + len(name), skip=lambda c: (c - pq).length < 2.6)
            # each module's hatch, a ring of windows (troops) or none (cargo), clamps to the girder
            out = V(1 if cx > 0 else -1 if cx < 0 else 0, 0, 1 if cz > 3 else -1 if cz < -3 else 0)
            hc = V(cx, (y0 + y1) / 2, cz) + out * 6.2
            decal(dt, hc, out, (0, 1, 0), 2.6, 2.0, F['armor_d'], LIFT); decal(dt, hc, out, (0, 1, 0), 2.1, 1.5, F['black'], LIFT + 0.02)
            stripes(dt, hc + (V(0, 0, -2.4) if abs(out.z) < 0.5 else V(-2.4, 0, 0)), out, (0, 1, 0), 2.6, 0.3, 8, [F['hazard'], F['black']], LIFT + 0.02)
            if (j + len(name)) % 2 == 0:
                for yy in (y0 + 3.5, y1 - 3.5): windows(lt, V(cx, yy, cz) + out * 6.25 + (V(0, 0, 3) if abs(out.z) < 0.5 else V(3, 0, 0)), V(cx, yy, cz) + out * 6.25 - (V(0, 0, 3) if abs(out.z) < 0.5 else V(3, 0, 0)), out, 4, 0.8, 0.5, F['win'], LIFT)
            else: stencil(dt, hc + V(0, 6.5, 0), out, 4.0, 1.6, 3, LIFT + 0.02)
            for yy in (y0 + 2, y1 - 2): bar(dt, V(0, yy, 0) + (out * 3.2), V(cx, yy, cz) - out * 5.8, 1.0, 1.0, F['truss'], up=V(0, 1, 0))
    # the landers on the after ring: lifting bodies with a canopy strip and their own thrusters, clamped by the belly
    for sx in (-1, 1):
        x = sx * 13.6; lst = [(9.0, 1.2, 1.2, 2.2, 0.4, -0.8, 1.6, -1.6), (13.0, 3.0, 2.8, 4.8, 1.6, -1.8, 4.0, -3.0), (28.0, 3.4, 3.0, 5.0, 1.8, -2.0, 4.4, -3.2), (33.0, 3.0, 2.6, 4.4, 1.4, -1.6, 3.8, -2.8)]
        rg_ = hull_rings(lst, x, 0.0); a = MB('lander%d' % sx, only='full'); hull(a, rg_, [F['armor'], F['armor_m'], F['armor_m'], F['armor_d'], F['armor_m'], F['armor_m'], F['armor'], F['plate']], caps=(F['armor_d'], F['armor_d'])); a.done()
        b = MB('lander%d_far' % sx, only='lod'); hull(b, rg_, [F['armor_m']] * 8, caps=(F['armor_d'], F['armor_d'])); b.done()
        decal(lt, (x, 13.5, 2.95), V(0, -0.35, 1), (1, 0, 0), 1.8, 0.35, F['win'], 0.05)
        for xx in (-1.8, 1.8): nozzle(sb, (x + xx, 33.0, -0.5), (0, 1, 0), 0.9, 1.1, 1.2, F['steel'], F['armor_d'], F['eng'], sides=8)
        bar(dt, (sx * 4.2, 20, 0), (x - sx * 4.4, 20, 0), 1.2, 1.2, F['truss'], up=V(0, 1, 0)); bar(dt, (sx * 4.2, 28, 0), (x - sx * 4.4, 28, 0), 1.2, 1.2, F['truss'], up=V(0, 1, 0))
        hull_number(lt, '1' if sx > 0 else '2', (x + sx * 5.0, 20.5, 0.0), (sx, 0, 0), 1.8, F['stencil'], 0.05)
    tw_mount(sh, 1, depth=1.2)
    for sx in (-1, 1):
        for sz in (-1, 1): rcs(sh, (sx * 5.0, -49, sz * 5.0), 1.6, [(sx, 0, 0), (0, 0, sz)]); rcs(sh, (sx * 5.0, 37, sz * 5.0), 1.6, [(sx, 0, 0), (0, 0, sz)])
    st_a, rg = tw_block(sh, 'aft', 38, 70.6, 9.5, 10.0, 3.0)
    tw_plates(pl, rg, [0], 5.4, 7, H_, seed=59, skip=lambda c: abs(c.y - 39.4) < 1.2)
    tw_decks(sh, st_a, 41, 70, 2.8, LIFT, every=2.2, w=0.8, ht=0.5, frame=3)
    tw_sleeve(sb, st_a, 39.4, 2.0, LIFT * 0.6, F['livery']); lit_band(sh, st_a, 39.4, 2.0, LIFT)
    for sx in (-1, 1):
        hull_number(lt, '48', (sx * 9.5, 55, 2.5), (sx, 0, 0), 3.0, F['sign'], LIFT + 0.02)
        emblem(dt, (sx * 9.0, -59, 1.0), (sx, 0, 0), 2.4, LIFT + 0.02)
    nav(sh, 68, 9.75); chine_strip(sh, st_a, 41, 69, LIFT)
    octa(lt, (0, -80.5, 3.0), 0.35, F['lamp']); octa(lt, (0, 70.6, 10.3), 0.35, F['lamp'])
    tw_drive(sh, 70.6, 7.0, (4.0, 6.6, 8.1))
    for sx in (-1, 1): warn_sign(sh, (sx * 9.5, 47, -5.0), (sx, 0, 0), 3.5, 1.4, LIFT + 0.02); screen_hatch(sh, (sx * 9.0, -58, -4.5), (sx, 0, 0), 2.0, 2.6, LIFT + 0.02)
    tw_finish(sh, LIFT)
    return sh.done()

# ================================================================ THE FOUNDRY: SPINE AND BLOCKS (direction E, chosen 30 November 2026)
# Machines that gave up biology for silicon: no bridge, no windows, no crew. Every ship is an exposed girder spine with armour blocks
# hung on it like plates (the girder showing between them), the heaviest block cluster at the bow, the reactor bare amidships, and a
# bare drive section at the stern: tanks in a frame, one great bell, a cross of radiator fins glowing furnace orange. Sensor masts and
# heads with amber lenses (sensor-heavy, precise); rivet bands on the plates; rust only as streaks. The guns stand round the hull, not
# in a row: deck, belly, flanks and corners, each barbette facing the way its mount faces (config.js).
# The far copy (LOD) keeps the blocks, the four longerons of each girder, the radiators and every glow; the girders' frames and braces,
# brackets, rivets, masts and small sensors are near only; round things (barbettes, bells, tanks, the reactor) have a coarse far twin.
def EM(top, side, bottom=None, chine=None):
    b = bottom or side; c = chine or side
    return [c, side, side, b, side, side, c, top]
def blk(mb, x0, x1, y0, y1, z0, z1, em, ch=0.6, cap=None):
    """A block x0..x1, y0..y1, z0..z1, its long edges chamfered by ch (skinned along Y: 28 triangles)."""
    if not isinstance(em, list): em = EM(em, em)
    xc = (x0 + x1) / 2; w = abs(x1 - x0) / 2; c = max(0.03, min(ch, w * 0.45, (z1 - z0) * 0.45))
    pr = prof8(w - c, z1, w, z1 - c, z0 + c, w - c, z0)
    hull(mb, [ringY(min(y0, y1), pr, xc), ringY(max(y0, y1), pr, xc)], em, caps=(cap or em[1], cap or em[1]))
def radiator(sb, dt, c, n, t, a, b, th, ribs=6, frame=None):
    """A radiator panel 2a (along t) by 2b, th thick, glowing on both faces (in the far copy too) between dark ribs (near only)."""
    n, t, s = frame_of(n, t); c = Vector(c)
    obox(sb, c, (2 * a, 2 * b, th), frame or D['girder'], axes=(t, s, n))
    for sg in (1, -1):
        decal(sb, c + n * sg * th / 2, n * sg, t, a * 0.95, b * 0.86, D['rad'], 0.02)
        for k in range(ribs + 1): decal(dt, c + n * sg * th / 2 + t * (-a * 0.95 + 1.9 * a * k / ribs), n * sg, t, max(0.05, a * 0.012), b * 0.88, D['girder'], 0.05)
def sensor_head(mb, lt, c, size, facing=V(0, -1, 0)):
    c = Vector(c); obox(mb, c, (size, size, size * 0.7), D['slab_hi'])
    for k in (-1, 0, 1): decal(lt, c + facing * (size / 2) + V(k * size * 0.28, 0, 0), facing, (1, 0, 0), size * 0.09, size * 0.09, D['amber'], 0.02)
def fmast(mb, lt, base, top, size):
    base, top = Vector(base), Vector(top); bar(mb, base, top, size * 0.14, size * 0.14, D['girder'], up=V(1, 0, 0))
    sensor_head(mb, lt, top - V(0, 0, size * 0.35), size)
def dish(mb, c, n, r):
    c = Vector(c); n = Vector(n).normalized(); ocyl(mb, c, c + n * r * 0.25, r, D['steel'], sides=10, r2=r * 0.7); ocyl(mb, c, c + n * r * 0.9, r * 0.08, D['girder'], sides=4)
def streak(dt, top, n, w, length): decal(dt, Vector(top) - V(0, 0, length / 2), n, (0, 0, 1), length / 2, w / 2, D['rust'], 0.03)
def rband(dt, a, b, n, step, size, lift=0.04):
    a, b = Vector(a), Vector(b); rivets(dt, a, b, n, max(2, int((b - a).length / step)), size, D['rivet'], lift)
def lamp(lt, c, r): octa(lt, c, r, D['amber'])
def truss(sb, dt, x, z, y0, y1, step, t, m, zc=0.0):
    """A square girder round the Y axis: its four longerons (both copies), a frame every step and a brace in each bay of its two
    side faces (near only)."""
    C = [(x, z), (-x, z), (-x, -z), (x, -z)]
    for cx, cz in C: bar(sb, (cx, y0, zc + cz), (cx, y1, zc + cz), t, t, m, up=V(0, 0, 1))
    n = max(1, int(round((y1 - y0) / step))); ys = [y0 + (y1 - y0) * k / n for k in range(n + 1)]
    for y in ys:
        for k in range(4):
            a, b = C[k], C[(k + 1) % 4]; bar(dt, (a[0], y, zc + a[1]), (b[0], y, zc + b[1]), t * 0.8, t * 0.8, m, up=V(0, 1, 0))
    for j in range(n):
        for k in range(4):
            a, b = C[k], C[(k + 1) % 4]; pa, pb = (a, b) if j % 2 == 0 else (b, a)
            out = V(a[0] + b[0], 0, a[1] + b[1]).normalized()
            if abs(out.x) > 0.5: bar(dt, (pa[0], ys[j], zc + pa[1]), (pb[0], ys[j + 1], zc + pb[1]), t * 0.6, t * 0.6, m, up=out)
def hang(sh, x0, x1, y0, y1, z0, z1, em, brackets, ch=0.8):
    """An armour block hung on the spine: the block (both copies) and the brackets that carry it (near only)."""
    blk(sh.sb, x0, x1, y0, y1, z0, z1, em, ch=ch)
    for a, b in brackets: bar(sh.dt, a, b, 1.0 if abs(x1 - x0) > 3 else 0.4, 1.0 if abs(x1 - x0) > 3 else 0.4, D['girder'], up=V(0, 1, 0))
def cyl2(sh, a, b, r, m, sides=12, caps=(True, True)):
    ocyl(sh.dt, a, b, r, m, sides=sides, caps=caps); ocyl(sh.fr, a, b, r, m, sides=max(5, sides // 2), caps=caps)
def bell2(sh, c, r0, r1, L, sides=16):
    nozzle(sh.dt, c, (0, 1, 0), r0, r1, L, D['slab'], D['steel'], D['eng'], sides=sides)
    nozzle(sh.fr, c, (0, 1, 0), r0, r1, L, D['slab'], D['steel'], D['eng'], sides=8)
def reactor2(sh, i, r, half):
    """The reactor, bare amidships: a drum glowing through vents between its rings."""
    q = sh.p(i); a, b = V(q.x, q.y - half, q.z), V(q.x, q.y + half, q.z)
    ocyl(sh.dt, a, b, r, D['steel'], sides=14)
    for k in range(3): band(sh.dt, V(q.x, q.y - half * 0.6 + half * 0.6 * k, q.z), (0, 1, 0), r * 1.01, half * 0.22, 14, [D['vent'], D['grille']])
    for y in (q.y - half - 1.5, q.y + half): ocyl(sh.dt, (q.x, y, q.z), (q.x, y + 1.5, q.z), r * 1.18, D['iron_d'], sides=14)
    ocyl(sh.fr, a, b, r, D['steel'], sides=7); band(sh.fr, V(q.x, q.y - half * 0.3, q.z), (0, 1, 0), r * 1.01, half * 0.6, 7, [D['vent']])
    sh.put(i, q)
def fd_up(p, q):
    """The way a gun's mount faces: on the deck or under the keel (|u| >= 0.5), out of a flank, or out of a corner (both)."""
    sx = 1 if q.x > 0 else -1; sz = 1 if q.z > 0 else -1
    if abs(p['r']) >= 0.5 and abs(p['u']) >= 0.5: return V(sx, 0, sz).normalized()
    if abs(p['u']) >= 0.5: return V(0, 0, sz)
    return V(sx, 0, 0)
def fd_mounts(sh, depths):
    """A barbette at every turret, siege-driver and point-defence part, facing the way its mount faces, riveted round its rim."""
    for i, p in enumerate(sh.S['parts']):
        if p['kind'] not in ('pd', 'turret', 'artillery'): continue
        q = sh.p(i); up = fd_up(p, q); d = depths.get(i, 1.5)
        r = 1.8 if p['kind'] == 'pd' else 10.4 if p['kind'] == 'artillery' else (8.6 if abs(p['u']) < 0.5 else 8.4)
        barbette(sh.dt, q, up, r, d, D['slab'], sides=12 if r < 3 else 20, mtop=D['iron_d'])
        barbette(sh.fr, q, up, r, d, D['slab'], sides=6 if r < 3 else 10, mtop=D['iron_d'])
        if r > 3:
            _, t1, t2 = frame_of(up)
            for k in range(14):
                a = TAU * (k + 0.5) / 14; rad = t1 * math.cos(a) + t2 * math.sin(a)
                decal(sh.dt, q - up * min(0.6, d * 0.4) + rad * r, rad, up, r * 0.05, r * 0.05, D['rivet'], 0.04)
        sh.put(i, q, up)
def drive(sh, y0, y1, frame, tanks, thrust, bell, rads):
    """The bare drive section: a heavier girder frame (x, z, step, t), tanks [(x, z, r)], a thrust plate (y0, y1, r), the bell
    (y, r0, r1, L) and the radiators [(centre, normal, a, b, th)]."""
    fx, fz, fs, ft = frame; truss(sh.sb, sh.dt, fx, fz, y0, y1, fs, ft, D['girder'])
    for x, z, r in tanks:
        cyl2(sh, (x, y0 + 2, z), (x, y1 - 4, z), r, D['iron_d'], 12)
        for f in (0.25, 0.6): ocyl(sh.dt, (x, y0 + 2 + (y1 - y0 - 6) * f, z), (x, y0 + 3 + (y1 - y0 - 6) * f, z), r * 1.05, D['steel'], sides=12)
    cyl2(sh, (0, thrust[0], 0), (0, thrust[1], 0), thrust[2], D['slab'], 16)
    bell2(sh, (0, bell[0], 0), bell[1], bell[2], bell[3], 16)
    for c, n, a, b, th in rads: radiator(sh.sb, sh.dt, c, n, (0, 1, 0), a, b, th, ribs=max(4, int(a / 2.2)))

def fd_corvette():
    # the Picket: a short girder from a heavy riveted bow block (the light mass driver run out through it) back to a bare drive; plates
    # hung on it, the point defence on the flank plates, a sensor head on the bow, radiators to its full beam.
    sh = Ship('foundry_corvette'); sb, dt, lt = sh.sb, sh.dt, sh.lt
    truss(sb, dt, 3.5, 3.5, -24, 20, 22, 0.6, D['girder'])
    blk(sb, -9, 9, -38, -22, -6.5, 6, EM(D['iron_hi'], D['iron'], D['slab']), ch=1.2)
    blk(sb, -7.5, 7.5, -39.6, -38, -5, 4.5, D['iron_d'], ch=0.4)
    blk(sb, -6, 6, -34, -22, 6, 8, EM(D['iron'], D['iron_d']), ch=0.5)
    for sx in (-1, 1):
        blk(sb, sx * 9, sx * 11.5, -36, -24, -5, 4, EM(D['iron'], D['iron_d']), ch=0.4)
        rband(dt, (sx * 11.5, -35, 3.4), (sx * 11.5, -25, 3.4), (sx, 0, 0), 1.4, 0.14); lamp(lt, (sx * 11.6, -36.2, 3.6), 0.25)
    rband(dt, (-7, -39.6, 3.9), (7, -39.6, 3.9), (0, -1, 0), 1.3, 0.15); rband(dt, (-7, -39.6, -4.4), (7, -39.6, -4.4), (0, -1, 0), 1.3, 0.15)
    bar(sb, (0, -30, -1.2), (0, -39.9, -1.2), 1.5, 1.5, D['steel']); obox(sb, (0, -39.3, -1.2), (2.4, 1.2, 2.4), D['slab'])
    decal(dt, (0, -39.9, -1.2), (0, -1, 0), (1, 0, 0), 0.5, 0.5, D['seam'], 0.03)
    sensor_head(dt, lt, (0, -30, 8.5), 1.3)
    for y0, y1 in ((-20, -6), (-2, 16)):
        hang(sh, -7, 7, y0, y1, 5, 7.5, EM(D['iron_hi'], D['iron']), [((s * 3.5, y, 3.5), (s * 3.5, y, 5)) for s in (-1, 1) for y in (y0 + 1, y1 - 1)], ch=0.4)
        hang(sh, -7, 7, y0, y1, -7.5, -5, EM(D['slab'], D['iron_d'], D['slab']), [((s * 3.5, y, -3.5), (s * 3.5, y, -5)) for s in (-1, 1) for y in (y0 + 1, y1 - 1)], ch=0.4)
    for sx in (-1, 1):
        for y0, y1 in ((-17, 1), (5, 18)):
            hang(sh, sx * 8, sx * 11, y0, y1, -5, 7, EM(D['iron'], D['iron'] if y0 < 0 else D['iron_d'], D['slab']), [((sx * 3.5, (y0 + y1) / 2, z), (sx * 8, (y0 + y1) / 2, z)) for z in (-2.5, 2.5)], ch=0.4)
            rband(dt, (sx * 11, y0 + 0.6, 6.4), (sx * 11, y1 - 0.6, 6.4), (sx, 0, 0), 1.5, 0.13)
        streak(dt, (sx * 11, 12, -1), (sx, 0, 0), 0.6, 3.5)
    drive(sh, 18, 31, (5.5, 5.5, 13, 0.6), [(0, 0, 3.4)], (28.5, 31, 4.6), (31, 3.8, 5.2, 9),
          [((sx * 9.25, 24.5, 0), (0, 0, 1), 5.0, 3.7, 0.4) for sx in (-1, 1)] + [((0, 24.5, sz * 7.25), (1, 0, 0), 5.0, 1.7, 0.4) for sz in (-1, 1)])
    fd_mounts(sh, {1: 1.3, 2: 1.3})
    return sh.done()

def fd_frigate():
    # the Lancer: the spinal gun bare in an open girder frame, field coils down its length, a heavy block round it behind the bare run; plates
    # hung on the frame, the point defence on the top plate; the bare drive, two tanks and one bell, a cross of radiator fins; a
    # sensor mast above, a dish below.
    sh = Ship('foundry_frigate'); sb, dt, lt = sh.sb, sh.dt, sh.lt
    truss(sb, dt, 4.5, 4.5, -56, 50, 10, 0.6, D['girder'])
    cyl2(sh, (0, -69.9, 0), (0, 30, 0), 2.0, D['steel'], 12)
    for y in range(-62, -36, 6): cyl2(sh, (0, y, 0), (0, y + 1.8, 0), 3.4, D['iron_d'], 12)
    blk(sb, -9, 9, -34, -22, -9, 9, EM(D['iron_hi'], D['iron']), ch=0.8); blk(sb, -8, 8, -36, -34, -8, 8, D['iron_d'], ch=0.3)
    rband(dt, (-7.5, -36, 7.2), (7.5, -36, 7.2), (0, -1, 0), 1.4, 0.18); rband(dt, (-7.5, -36, -7.2), (7.5, -36, -7.2), (0, -1, 0), 1.4, 0.18)
    blk(sb, -3.6, 3.6, -69.9, -64, -3.6, 3.6, D['slab'], ch=0.3); decal(dt, (0, -69.9, 0), (0, -1, 0), (1, 0, 0), 1.9, 1.9, D['seam'], 0.03)
    for y0, y1 in ((-18, 20),):
        hang(sh, -7, 7, y0, y1, 7, 10, EM(D['iron_hi'], D['iron']), [((s * 4.5, y, 4.5), (s * 4.5, y, 7)) for s in (-1, 1) for y in (y0 + 1.5, y1 - 1.5)], ch=0.4)
    for y0, y1 in ((-18, 14),):
        hang(sh, -7, 7, y0, y1, -10, -7, EM(D['slab'], D['iron_d'], D['slab']), [((s * 4.5, y, -4.5), (s * 4.5, y, -7)) for s in (-1, 1) for y in (y0 + 1.5, y1 - 1.5)], ch=0.4)
    for sx in (-1, 1):
        for y0, y1 in ((-20, 0), (6, 24)):
            hang(sh, sx * 7.5, sx * 10.5, y0, y1, -6, 6, EM(D['iron'], D['iron'] if y0 % 3 else D['iron_d']), [((sx * 4.5, (y0 + y1) / 2, z), (sx * 7.5, (y0 + y1) / 2, z)) for z in (-3, 3)], ch=0.4)
            rband(dt, (sx * 10.5, y0 + 0.8, 5.4), (sx * 10.5, y1 - 0.8, 5.4), (sx, 0, 0), 1.6, 0.14)
        lamp(lt, (sx * 9.2, -36.4, 8.4), 0.3); streak(dt, (sx * 10.5, -10, -2), (sx, 0, 0), 0.6, 3.5)
    drive(sh, 22, 52, (7.5, 7.5, 15, 0.7), [(-4.0, 0, 3.4), (4.0, 0, 3.4)], (48, 56, 5.6), (56, 4.8, 6.6, 14),
          [((sx * 11.3, 40, 0), (0, 0, 1), 11, 3.7, 0.5) for sx in (-1, 1)] + [((0, 41, sz * 10.45), (1, 0, 0), 10, 2.55, 0.5) for sz in (-1, 1)])
    fmast(dt, lt, (0, -28, 9), (0, -28, 12.9), 1.6)
    bar(dt, (0, -28, -9), (0, -28, -11.0), 0.3, 0.3, D['girder'], up=V(1, 0, 0)); dish(dt, (0, -28, -11.0), (0, 0, -1), 1.8)
    for x in (-4, 4): sensor_head(dt, lt, (x, -30, 9.9), 1.6)
    sh.put(1, V(0, -63, 0))
    fd_mounts(sh, {2: 3.35})
    return sh.done()

def fd_destroyer():
    # the Breaker: behind a great sloped plough of plate (wider and taller than the hull, riveted, its sensor slits amber) a block
    # cluster and the girder spine; one heavy turret on the deck, one under the keel, point defence on the flank plates; the reactor
    # bare amidships; the bare drive with its tanks, bell and radiator cross.
    sh = Ship('foundry_destroyer'); sb, dt, lt = sh.sb, sh.dt, sh.lt
    truss(sb, dt, 6, 6, -80, 72, 15.2, 1.0, D['girder'])
    slab = [(-99.5, -12.0), (-97.5, -16.0), (-80, -16.0), (-80, 16.0), (-89.5, 16.0)]
    ext_yz(sb, slab, -19.95, 19.95, D['iron'], mcap=D['iron_d'])
    face_n = V(0, -28.0, 10.0).normalized()
    for j in range(4):
        for k_ in range(5):
            u0, u1 = j / 4, (j + 1) / 4; x0, x1 = -19.4 + k_ * 7.8 + 0.3, -19.4 + (k_ + 1) * 7.8 - 0.3
            a = V(0, -99.5, -12).lerp(V(0, -89.5, 16), u0 + 0.01); b_ = V(0, -99.5, -12).lerp(V(0, -89.5, 16), u1 - 0.01)
            prism(dt, [V(x0, a.y, a.z), V(x1, a.y, a.z), V(x1, b_.y, b_.z), V(x0, b_.y, b_.z)], face_n, 0.45, (D['iron_hi'] if (j + k_) % 3 else D['iron_d']))
            rivets(dt, V(x0 + 0.4, a.y, a.z) + face_n * 0.45, V(x0 + 0.4, b_.y, b_.z) + face_n * 0.45, face_n, 4, 0.16, D['rivet'], 0.03)
    for x in (-14, -6, 6, 14): decal(lt, (x, -99.5 + 15.0 / 28 * 10, 3.0), face_n, (1, 0, 0), 1.6, 0.25, D['amber'], 0.55)
    for sx in (-1, 1):
        rband(dt, (sx * 19.95, -96.5, -14), (sx * 19.95, -82, -14), (sx, 0, 0), 2.0, 0.16); rband(dt, (sx * 19.95, -82, -13), (sx * 19.95, -82, 13), (sx, 0, 0), 2.6, 0.16)
        lamp(lt, (sx * 19.5, -89.0, 15.55), 0.4)
    blk(sb, -14, 14, -80, -66, -12, 12, EM(D['iron_hi'], D['iron'], D['slab']), ch=1.0)
    blk(sb, -7, 7, -66, -58, -7, 7, D['slab'], ch=0.5)
    for y0, y1 in ((-64, -50), (-47, -23), (-18, 10), (14, 28)):
        hang(sh, -11, 11, y0, y1, 12, 16, EM(D['iron_hi'], D['iron']), [((s * 6, y, 6), (s * 6, y, 12)) for s in (-1, 1) for y in (y0 + 2, y1 - 2)])
        for sx in (-1, 1): rband(dt, (sx * 11, y0 + 1, 15.3), (sx * 11, y1 - 1, 15.3), (sx, 0, 0), 2.4, 0.2)
    for y0, y1 in ((-64, -36), (-25, 5), (12, 28), (52, 68)):
        hang(sh, -11, 11, y0, y1, -16, -12, EM(D['slab'], D['iron_d'], D['slab']), [((s * 6, y, -6), (s * 6, y, -12)) for s in (-1, 1) for y in (y0 + 2, y1 - 2)])
    for sx in (-1, 1):
        for y0, y1 in ((-70, -50), (-46, -24), (-20, 2), (6, 28), (52, 68)):
            hang(sh, sx * 12, sx * 17, y0, y1, -10, 10, EM(D['iron'], D['iron'] if (y0 // 5) % 2 else D['iron_d'], D['slab']), [((sx * 6, (y0 + y1) / 2, z), (sx * 12, (y0 + y1) / 2, z)) for z in (-4, 4)])
            rband(dt, (sx * 17, y0 + 0.8, 9.3), (sx * 17, y1 - 0.8, 9.3), (sx, 0, 0), 2.2, 0.18)
            if hsh(y0, sx) < 0.5: streak(dt, (sx * 17, (y0 + y1) / 2, -6), (sx, 0, 0), 0.8, 3.5)
    reactor2(sh, 5, 5.0, 8.0)
    drive(sh, 68, 90, (9, 9, 11, 1.1), [(-4.5, 0, 3.8), (4.5, 0, 3.8)], (86, 90, 7.0), (90, 6.0, 8.0, 10),
          [((sx * 14.5, 79, 0), (0, 0, 1), 8, 5.5, 0.8) for sx in (-1, 1)] + [((0, 79, sz * 13.5), (1, 0, 0), 8, 4.5, 0.8) for sz in (-1, 1)])
    fmast(dt, lt, (0, 40, 6), (0, 40, 17.9), 2.0)
    bar(dt, (0, 40, -6), (0, 40, -14.5), 0.4, 0.4, D['girder'], up=V(1, 0, 0)); dish(dt, (0, 40, -14.5), (0, 0, -1), 2.5)
    fd_mounts(sh, {1: 2.1, 2: 2.1, 3: 1.5, 4: 1.5})
    return sh.done()

def fd_cruiser():
    # the Bastion: the girder spine from a heavy bow cluster to the drive, armour blocks hung on it; the siege drivers one on the deck
    # and one under the keel, a heavy turret on each flank in its casemate plate and one on the chamfer of a great corner block high
    # on the starboard quarter (the port one carries a sensor array); point defence on the bow and the after flanks; the reactor bare
    # amidships; the bare drive: two tanks in a frame, one great bell, a cross of radiator fins; sensor masts above and below.
    sh = Ship('foundry_cruiser'); sb, dt, lt = sh.sb, sh.dt, sh.lt
    truss(sb, dt, 9, 9, -104, 124, 19, 1.4, D['girder'])
    blk(sb, -26, 26, -158, -122, -18, 12, EM(D['iron_hi'], D['iron'], D['slab']), ch=2.0)
    blk(sb, -22, 22, -160, -158, -14, 9, D['iron_d'], ch=0.5)
    blk(sb, -20, 20, -150, -104, 12, 17, EM(D['iron'], D['iron_d']), ch=0.9)
    blk(sb, -18, 18, -150, -110, -26, -18, D['slab'], ch=0.9)
    blk(sb, -9.5, 9.5, -122, -104, -9.5, 9.5, D['slab'], ch=0.5)
    for sx in (-1, 1):
        blk(sb, sx * 26, sx * 33, -150, -110, -14, 10, EM(D['iron'], D['iron_d']), ch=0.9)
        rband(dt, (sx * 33, -148, 9.2), (sx * 33, -112, 9.2), (sx, 0, 0), 2.6, 0.3); rband(dt, (sx * 33, -148, -13.2), (sx * 33, -112, -13.2), (sx, 0, 0), 2.6, 0.3)
        lamp(lt, (sx * 33.2, -151, 9.5), 0.6)
    rband(dt, (-21, -160, 8.2), (21, -160, 8.2), (0, -1, 0), 2.4, 0.3); rband(dt, (-21, -160, -13.2), (21, -160, -13.2), (0, -1, 0), 2.4, 0.3)
    decal(lt, (0, -160, -3), (0, -1, 0), (1, 0, 0), 12, 0.3, D['amber'], 0.03)
    # deck and keel plates (the siege drivers on the pair at y -80..-48)
    for y0, y1 in ((-100, -84), (-80, -48), (-44, -14), (-10, 24)):
        hang(sh, -16, 16, y0, y1, 21, 25, EM(D['iron_hi'], D['iron']), [((s * 9, y, 9), (s * 9, y, 21)) for s in (-1, 1) for y in (y0 + 2.5, y1 - 2.5)])
        for sx in (-1, 1): rband(dt, (sx * 16, y0 + 1, 24.2), (sx * 16, y1 - 1, 24.2), (sx, 0, 0), 3.0, 0.25)
    for y0, y1 in ((-100, -84), (-80, -48), (-44, -14), (-10, 24), (64, 94)):
        hang(sh, -16, 16, y0, y1, -25, -21, EM(D['slab'], D['iron_d'], D['slab']), [((s * 9, y, -9), (s * 9, y, -21)) for s in (-1, 1) for y in (y0 + 2.5, y1 - 2.5)])
    # flank plates (the casemates at y -70..-42, the after point defence at 76..92)
    for sx in (-1, 1):
        for y0, y1 in ((-100, -74), (-70, -42), (-38, -14), (-10, 14), (18, 34), (76, 92)):
            hang(sh, sx * 26, sx * 31, y0, y1, -16, 16, EM(D['iron'], D['iron'] if (y0 // 7) % 2 else D['iron_d'], D['slab']), [((sx * 9, (y0 + y1) / 2, z), (sx * 26, (y0 + y1) / 2, z)) for z in (-7, 7)])
            rband(dt, (sx * 31, y0 + 1, 15.2), (sx * 31, y1 - 1, 15.2), (sx, 0, 0), 3.0, 0.25)
            if hsh(y0, sx) < 0.4: streak(dt, (sx * 31, (y0 + y1) / 2, -12), (sx, 0, 0), 1.0, 4)
    # the corner blocks on the after quarters: a 45-degree chamfer high on each, the corner turret on the starboard one
    tq = sh.p(3); up = fd_up(sh.S['parts'][3], tq); m0 = tq - up * 1.0     # the chamfer's face passes a metre under the turret's foot
    for sx in (-1, 1):
        hi_ = (abs(m0.x) - 9.5 * 0.7071, m0.z + 9.5 * 0.7071); lo_ = (abs(m0.x) + 9.5 * 0.7071, m0.z - 9.5 * 0.7071)
        poly = [(hi_[0], hi_[1]), (lo_[0], lo_[1]), (lo_[0], -16.0), (9.0, -16.0), (9.0, hi_[1])]
        poly = [(sx * x, z) for x, z in poly]
        if sx > 0: poly = poly[::-1]
        ext_xz(sb, poly, 53.0, 75.0, D['iron'], mcap=D['iron_d'])
        rband(dt, (sx * hi_[0], 54, hi_[1] - 0.3), (sx * hi_[0], 74, hi_[1] - 0.3), (0, 0, 1), 2.4, 0.25)
        rband(dt, (sx * lo_[0], 54, -15.2), (sx * lo_[0], 74, -15.2), (sx, 0, 0), 2.4, 0.25)
        lamp(lt, (sx * (lo_[0] + 0.1), 52.6, lo_[1] - 0.5), 0.5)
        if sx > 0:     # port: the sensor array on the chamfer
            cn = V(0.7071, 0, 0.7071); cp = V(abs(m0.x), 64, m0.z)
            dish(dt, cp + cn * 0.2, cn, 5.0); sensor_head(dt, lt, cp + V(0, -8, 0) + cn * 1.0, 2.4, facing=V(0, -1, 0)); sensor_head(dt, lt, cp + V(0, 8, 0) + cn * 1.0, 2.4)
            fmast(dt, lt, cp + V(-4, 0, 3.5), V(cp.x - 4, 64, 29.4), 2.0)
    reactor2(sh, 9, 7.0, 10.0)
    drive(sh, 96, 146, (14, 14, 22, 1.6), [(-7.5, 0, 6.2), (7.5, 0, 6.2)], (136, 146, 11.0), (146, 9.5, 12.5, 14),
          [((sx * 24.5, 120, 0), (0, 0, 1), 19, 10.5, 1.0) for sx in (-1, 1)] + [((0, 121, sz * 22), (1, 0, 0), 17, 8.0, 1.0) for sz in (-1, 1)])
    fmast(dt, lt, (0, 31, 9), (0, 31, 29.4), 3.0); dish(dt, (4, 31, 22), (1, -0.3, 0.6), 3.0)
    fmast(dt, lt, (12, -145, 17), (12, -145, 29.4), 2.6)
    bar(dt, (0, 30, -9), (0, 30, -26), 0.5, 0.5, D['girder'], up=V(1, 0, 0)); dish(dt, (0, 30, -26), (0, 0, -1), 3.5); sensor_head(dt, lt, (0, 22, -26.2), 2.6)
    fd_mounts(sh, {1: 4.5, 2: 4.5, 3: 1.8, 4: 1.5, 5: 1.5, 6: 2.0, 7: 1.5, 8: 1.5})
    return sh.done()

def fd_carrier():
    # the Drone Tender: the girder spine with six great hive blocks hung along its flanks, their outer faces grids of drone launch
    # tubes (round dark mouths, a dull glow deep in some) between heavy ribs; a heavy bow cluster, the turret on the deck plate behind it, point defence on
    # a starboard bow plate and the after flanks (a sensor block on the port bow); the reactor bare amidships; the bare drive.
    sh = Ship('foundry_carrier'); sb, dt, lt = sh.sb, sh.dt, sh.lt
    truss(sb, dt, 10, 10, -114, 112, 22.6, 1.5, D['girder'])
    blk(sb, -24, 24, -148, -118, -16, 14, EM(D['iron_hi'], D['iron'], D['slab']), ch=2.0)
    blk(sb, -20, 20, -150, -148, -12, 10, D['iron_d'], ch=0.5)
    blk(sb, -18, 18, -140, -112, 14, 19, EM(D['iron'], D['iron_d']), ch=0.9)
    blk(sb, -16, 16, -140, -116, -24, -16, D['slab'], ch=0.9)
    blk(sb, -10.5, 10.5, -118, -110, -10.5, 10.5, D['slab'], ch=0.5)
    for sx in (-1, 1):
        blk(sb, sx * 24, sx * 30, -146, -118, -12, 10, EM(D['iron'], D['iron_d']), ch=0.8)
        rband(dt, (sx * 30, -144, 9.2), (sx * 30, -120, 9.2), (sx, 0, 0), 2.4, 0.28); lamp(lt, (sx * 30.2, -147, 9.5), 0.6)
    rband(dt, (-19, -150, 9.2), (19, -150, 9.2), (0, -1, 0), 2.4, 0.28); decal(lt, (0, -150, -2), (0, -1, 0), (1, 0, 0), 10, 0.3, D['amber'], 0.03)
    for y0, y1 in ((-104, -76), (-72, -36), (-32, 20), (60, 96)):
        hang(sh, -16, 16, y0, y1, 21, 25, EM(D['iron_hi'], D['iron']), [((s * 10, y, 10), (s * 10, y, 21)) for s in (-1, 1) for y in (y0 + 2.5, y1 - 2.5)])
        for sx in (-1, 1): rband(dt, (sx * 16, y0 + 1, 24.2), (sx * 16, y1 - 1, 24.2), (sx, 0, 0), 3.0, 0.25)
        hang(sh, -16, 16, y0, y1, -25, -21, EM(D['slab'], D['iron_d'], D['slab']), [((s * 10, y, -10), (s * 10, y, -21)) for s in (-1, 1) for y in (y0 + 2.5, y1 - 2.5)])
    # the bow flanks: the starboard point defence on its plate, a sensor block to port
    hang(sh, -26, -31, -112, -96, -12, 14, EM(D['iron'], D['iron']), [((-10, -104, z), (-26, -104, z)) for z in (-6, 6)])
    hang(sh, 26, 30, -112, -98, -8, 10, EM(D['iron'], D['iron_d']), [((10, -105, z), (26, -105, z)) for z in (-5, 5)])
    sensor_head(dt, lt, (31.2, -108, 3), 2.2, facing=V(1, 0, 0)); sensor_head(dt, lt, (31.2, -102, 3), 2.2, facing=V(1, 0, 0)); dish(dt, (30, -105, 7.5), (1, 0, 0.4), 2.8)
    # the hive blocks: three a side
    for sx in (-1, 1):
        for y0, y1 in ((-80, -30), (-25, 25), (30, 80)):
            hang(sh, sx * 24, sx * 38, y0, y1, -18, 18, EM(D['iron'], D['iron_d'], D['slab']), [((sx * 10, (y0 + y1) / 2, z), (sx * 24, (y0 + y1) / 2, z)) for z in (-8, 8)], ch=1.0)
            for y in (y0 + 1.2, (y0 + y1) / 2, y1 - 1.2): obox(sb, (sx * 39, y, 0), (2.0, 2.0, 35.0), D['iron_hi'])
            for c_ in range(4):
                yc = y0 + 3 + (y1 - y0 - 6) * (c_ + 0.5) / 4
                if abs(yc - (y0 + y1) / 2) < 3: continue
                for r_ in range(3):     # (GC 0.99.3) round launch tubes, dark mouths in raised collars, a dull glow deep in some: not a grid of lit windows
                    p_ = V(sx * 38, yc, (r_ - 1) * 11.0 + (2.0 if c_ % 2 else -2.0)); ax = V(sx, 0, 0)
                    band(dt, p_, ax, 3.6, 0.7, 12, [D['iron_d']]); annulus(dt, p_ + ax * 0.7, ax, 3.0, 3.6, 12, [D['slab']], 0.0)
                    disc(sb, p_, ax, 3.1, 12, D['grille'], 0.05)
                    if (c_ + r_) % 3 == 0: annulus(sb, p_, ax, 1.0, 1.35, 12, [D['vent']], 0.08)
            rband(dt, (sx * 38, y0 + 1, 17.2), (sx * 38, y1 - 1, 17.2), (sx, 0, 0), 3.0, 0.28)
            lamp(lt, (sx * 38.2, y0 + 2.5, -17), 0.5)
    for i in sh.idx('hangar'): sh.put(i, sh.p(i))
    # the after point defence on flank plates
    for sx in (-1, 1): hang(sh, sx * 24, sx * 33, 84, 98, -10, 14, EM(D['iron'], D['iron'] if sx > 0 else D['iron_d']), [((sx * 10, 91, z), (sx * 24, 91, z)) for z in (-5, 5)])
    reactor2(sh, 7, 7.5, 10.0)
    drive(sh, 100, 137, (15, 15, 18.5, 1.6), [(-8, 0, 6.5), (8, 0, 6.5)], (130, 137, 12.0), (137, 10.0, 13.0, 13),
          [((sx * 27.5, 119, 0), (0, 0, 1), 15, 12.5, 1.0) for sx in (-1, 1)] + [((0, 119, sz * 21.5), (1, 0, 0), 15, 6.5, 1.0) for sz in (-1, 1)])
    fmast(dt, lt, (0, 40, 10), (0, 40, 27.4), 2.6)
    bar(dt, (0, 40, -10), (0, 40, -24), 0.5, 0.5, D['girder'], up=V(1, 0, 0)); dish(dt, (0, 40, -24), (0, 0, -1), 3.2)
    fd_mounts(sh, {1: 2.6, 4: 1.5, 5: 1.5, 6: 1.5})
    return sh.done()

# ================================================================ (GC 0.99.6) THE FOUNDRY'S STATION (js/space/config.js STATIONS)
# Spine and blocks, as its ships (direction E): a cross of girders round a bare reactor; the heaviest block cluster toward the
# enemy (the bow, -Y) carrying a siege driver above and below; gun citadels of hung blocks rising above and below the hub; the
# cross arm's ends heavy blocks with a turret on each flank; drone hives hung under the arms, their round launch tubes dark with
# a dull glow deep in some; point defence on brackets at the corners; radiator fins glowing furnace orange; clusters of small
# thrusters that keep it in place (no main drive: it does not go anywhere); a docking cradle astern; sensor masts and amber lamps.
# No windows, no crew.
def xgirder(sb, dt, x0, x1, k, step, t, m, y0=0.0, z0=0.0):
    """A square girder along X: its four longerons (both copies), a frame every step and braces in its side bays (near only)."""
    C = [(k, k), (-k, k), (-k, -k), (k, -k)]
    for cy, cz in C: bar(sb, (x0, y0 + cy, z0 + cz), (x1, y0 + cy, z0 + cz), t, t, m, up=V(0, 0, 1))
    n = max(1, int(round(abs(x1 - x0) / step))); xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    for x in xs:
        for i in range(4):
            a, b = C[i], C[(i + 1) % 4]; bar(dt, (x, y0 + a[0], z0 + a[1]), (x, y0 + b[0], z0 + b[1]), t * 0.8, t * 0.8, m, up=V(1, 0, 0))
    for j in range(n):
        for i in (0, 2):
            a, b = C[i], C[(i + 1) % 4]; pa, pb = (a, b) if j % 2 == 0 else (b, a)
            bar(dt, (xs[j], y0 + pa[0], z0 + pa[1]), (xs[j + 1], y0 + pb[0], z0 + pb[1]), t * 0.6, t * 0.6, m, up=V(0, 1, 0))
def thrusters(sh, c, dirs, r=1.2):
    """A cluster of small station-keeping thrusters: a block, a bell out of each face it fires from."""
    c = Vector(c); obox(sh.sb, c, (r * 4, r * 4, r * 4), D['slab'], mtop=D['iron_d'])
    for d in dirs:
        d = Vector(d).normalized(); nozzle(sh.dt, c + d * (r * 2), d, r * 0.8, r * 1.1, r * 1.6, D['slab'], D['steel'], D['eng'], sides=8)
    lamp(sh.lt, c + V(0, 0, r * 2.2), r * 0.3)
def fd_station():
    sh = Ship('foundry_station'); sb, dt, lt = sh.sb, sh.dt, sh.lt
    # the cross: the spine fore and aft, the arm athwart
    truss(sb, dt, 11, 11, -100, 112, 20, 1.6, D['girder'])
    xgirder(sb, dt, -72, 72, 8, 18, 1.4, D['girder'])
    # the bow: the heaviest cluster, toward the enemy, a siege driver above and below
    blk(sb, -40, 40, -140, -100, -46, 46, EM(D['iron_hi'], D['iron'], D['slab']), ch=3.0)
    blk(sb, -34, 34, -142, -140, -38, 38, D['iron_d'], ch=0.6)
    for sz in (1, -1):
        blk(sb, -22, 22, -132, -100, sz * 46, sz * 50, EM(D['iron'], D['iron_d']), ch=0.8)
        rband(dt, (-21, -131, sz * 50.2), (21, -131, sz * 50.2), (0, 0, sz), 2.6, 0.3)
    for sx in (-1, 1):
        blk(sb, sx * 40, sx * 47, -136, -104, -30, 30, EM(D['iron'], D['iron_d'], D['slab']), ch=0.8)
        rband(dt, (sx * 47, -134, 29), (sx * 47, -106, 29), (sx, 0, 0), 2.6, 0.3); lamp(lt, (sx * 47.2, -137, 31), 0.7)
        if hsh(sx, 3) < 0.6: streak(dt, (sx * 47, -120, 24), (sx, 0, 0), 1.2, 9)
    rband(dt, (-33, -142, 36), (33, -142, 36), (0, -1, 0), 2.6, 0.3); rband(dt, (-33, -142, -36), (33, -142, -36), (0, -1, 0), 2.6, 0.3)
    decal(lt, (0, -142.1, 0), (0, -1, 0), (1, 0, 0), 14, 0.35, D['amber'], 0.03)
    # the gun citadels: blocks hung above and below the hub, fore and aft
    for sz in (1, -1):
        hang(sh, -16, 16, -52, -18, sz * 11, sz * 80, EM(D['iron_hi'] if sz > 0 else D['slab'], D['iron'], D['slab']), [((s * 11, y, sz * 11), (s * 11, y, sz * 20)) for s in (-1, 1) for y in (-48, -22)], ch=1.4)
        for sx in (-1, 1): rband(dt, (sx * 16, -50, sz * 30), (sx * 16, -50, sz * 76), (sx, 0, 0), 3.0, 0.3)
    hang(sh, -14, 14, 50, 76, 11, 74, EM(D['iron_hi'], D['iron_d']), [((s * 11, y, 11), (s * 11, y, 20)) for s in (-1, 1) for y in (54, 72)], ch=1.2)
    hang(sh, -12, 12, 50, 72, -60, -11, EM(D['slab'], D['iron_d'], D['slab']), [((s * 11, y, -11), (s * 11, y, -20)) for s in (-1, 1) for y in (54, 68)], ch=1.0)
    fmast(dt, lt, (9, -40, 80), (9, -40, 96), 2.6); dish(dt, (-8, -28, 80), (0, -0.3, 1), 3.4)
    fmast(dt, lt, (0, 62, -60), (0, 62, -88), 2.2)
    # the hub: the reactor bare in the girders, armour plates on its flanks between the arm's longerons
    reactor2(sh, 0, 8.5, 13.0)
    for sz in (1, -1): hang(sh, -20, 20, -14, 14, sz * 12, sz * 17, EM(D['iron'], D['iron_d']), [((s * 9, y, sz * 11), (s * 9, y, sz * 12)) for s in (-1, 1) for y in (-10, 10)], ch=0.8)
    # the arm's ends: heavy blocks, a turret on each flank, thrusters fore, aft, up and down
    for sx in (-1, 1):
        blk(sb, sx * 72, sx * 92, -22, 22, -26, 26, EM(D['iron_hi'], D['iron'], D['slab']), ch=2.0)
        rband(dt, (sx * 92, -20, 25), (sx * 92, 20, 25), (sx, 0, 0), 2.6, 0.3); rband(dt, (sx * 92, -20, -25), (sx * 92, 20, -25), (sx, 0, 0), 2.6, 0.3)
        thrusters(sh, (sx * 82, -24.5, 18), [(0, -1, 0), (0, 0, 1)]); thrusters(sh, (sx * 82, 24.5, -18), [(0, 1, 0), (0, 0, -1)])
        lamp(lt, (sx * 92.4, 0, 27), 0.8); lamp(lt, (sx * 92.4, 0, -27), 0.8)
    # the drone hives under the arms: round launch tubes, dark, a dull glow deep in some
    for sx in (-1, 1):
        hang(sh, sx * 36, sx * 64, -24, 24, -46, -10, EM(D['iron'], D['iron_d'], D['slab']), [((sx * 40, y, -8), (sx * 40, y, -10)) for y in (-16, 16)] + [((sx * 60, y, -8), (sx * 60, y, -10)) for y in (-16, 16)], ch=1.0)
        for c_ in range(3):
            for r_ in range(2):
                p_ = V(sx * (42 + c_ * 8), -10 + r_ * 20, -46); ax = V(0, 0, -1)
                band(dt, p_, ax, 3.0, 0.6, 12, [D['iron_d']]); disc(sb, p_, ax, 2.6, 12, D['grille'], 0.05)
                if (c_ + r_) % 2 == 0: annulus(sb, p_, ax, 0.8, 1.1, 12, [D['vent']], 0.08)
        for k in range(3):
            p_ = V(sx * 64, -14 + k * 14, -28); ax = V(sx, 0, 0)
            band(dt, p_, ax, 3.0, 0.6, 12, [D['iron_d']]); disc(sb, p_, ax, 2.6, 12, D['grille'], 0.05)
            if k == 1: annulus(sb, p_, ax, 0.8, 1.1, 12, [D['vent']], 0.08)
        lamp(lt, (sx * 64.3, -22, -12), 0.6)
    for i in sh.idx('hangar'): sh.put(i, sh.p(i))
    # radiators: fins standing on the arms, and two great fins under the aft spine
    for sx in (-1, 1): radiator(sb, dt, (sx * 44, 0, 38), (0, 1, 0), (1, 0, 0), 16, 24, 1.0, ribs=7)
    radiator(sb, dt, (0, 96, -48), (1, 0, 0), (0, 1, 0), 15, 34, 1.0, ribs=7)
    # the aft power plant: tanks round the spine, the second power part
    for sx in (-1, 1):
        for sz in (-1, 1): cyl2(sh, (sx * 6.5, 30, sz * 6.5), (sx * 6.5, 56, sz * 6.5), 4.2, D['iron_d'], 12)
    sh.put(15, sh.p(15))
    # the docking cradle astern: a frame of girders open aft, amber guide lamps, thrusters at its corners
    for sx in (-1, 1):
        for sz in (-1, 1):
            bar(sb, (sx * 11, 112, sz * 11), (sx * 32, 124, sz * 32), 1.8, 1.8, D['girder'], up=V(0, 1, 0))
            bar(sb, (sx * 32, 124, sz * 32), (sx * 32, 140, sz * 32), 1.8, 1.8, D['girder'], up=V(1, 0, 0))
            lamp(lt, (sx * 32, 140.5, sz * 32), 0.7)
        bar(sb, (sx * 32, 140, 32), (sx * 32, 140, -32), 1.4, 1.4, D['girder'], up=V(0, 1, 0))
    for sz in (1, -1): bar(sb, (-32, 140, sz * 32), (32, 140, sz * 32), 1.4, 1.4, D['girder'], up=V(0, 0, 1))
    for k in range(5): lamp(lt, (0, 116 + k * 5, -14), 0.45)
    thrusters(sh, (0, 113, 18), [(0, 0, 1), (1, 0, 0), (-1, 0, 0)]); thrusters(sh, (0, -100, -50), [(0, 0, -1), (0, -1, 0)])
    sh.put(14, sh.p(14))
    # point defence on brackets at the corners
    for i in sh.idx('pd'):
        q = sh.p(i); sx = 1 if q.x > 0 else -1; sz = 1 if q.z > 0 else -1
        blk(sb, q.x - sx * 1.0 - 3.5, q.x - sx * 1.0 + 3.5, q.y - 4, q.y + 4, q.z - sz * 1.8 - 2.5, q.z - sz * 1.8 + 2.5, EM(D['iron'], D['iron_d']), ch=0.5)
        bar(sb, (sx * 11, q.y, sz * 11), (q.x - sx * 3, q.y, q.z - sz * 3), 1.6, 1.6, D['girder'], up=V(0, 1, 0))
    fd_mounts(sh, {1: 4.5, 2: 4.5, 3: 5.5, 4: 5.5, 5: 3.5, 6: 3.5, 7: 6.5, 8: 2.2, 9: 2.2, 10: 2.2, 11: 2.2})
    return sh.done()

exec(open(os.path.join(HERE, 'space_enemies.py'), encoding='utf-8').read())     # (GC 0.99.7) the Talon and the Molt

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
            ['sp_foundry_station', 'sp_foundry_cruiser', 'sp_foundry_carrier', 'sp_foundry_destroyer', 'sp_foundry_frigate', 'sp_foundry_corvette'],
            ['sp_talon_station', 'sp_talon_carrier', 'sp_talon_cruiser', 'sp_talon_destroyer', 'sp_talon_frigate', 'sp_talon_corvette'],     # (GC 0.99.7)
            ['sp_molt_station', 'sp_molt_cruiser', 'sp_molt_carrier', 'sp_molt_destroyer', 'sp_molt_frigate', 'sp_molt_corvette']]
    x0s = [0.0, 420.0, 840.0, 1180.0]; pitch = 78.0; zlow = 0.0
    for ci, names in enumerate(cols):
        z = 0.0
        for n in names:
            if n not in BUILT: continue
            S = BUILT[n]['spec']; M = Matrix.Translation(V(x0s[ci] + S['L'] / 2, 0, z)) @ Rz
            copy_model(n, M, c, '_lu'); place_turrets(BUILT[n]['mounts'], c, M, '_lut')
            lo_, hi_ = bbox_of([BUILT[n]['coll']]); Hm = max(S['H'], hi_.z - lo_.z)     # (GC 0.99.7: the Molt's thorns stand out of their box)
            label('%s  %d m' % (n, S['L']), V(x0s[ci], -60, z + lo_.z - 9), 7.0, c)
            z -= max(pitch, Hm + 28)     # (a tall one, the station, takes the room it needs)
        zlow = min(zlow, z)
    small = ['sp_fed_fighter', 'sp_fed_bomber', 'sp_foundry_drone', 'sp_talon_raider', 'sp_molt_tick', 'sp_pd', 'sp_talon_pd', 'sp_fed_turret_light', 'sp_fed_turret', 'sp_foundry_turret', 'sp_talon_turret', 'sp_foundry_artillery']
    x = 0.0; zrow = zlow - 12     # (under the longest column)
    for n in small:
        if n not in BUILT: continue
        lo, hi = bbox_of([BUILT[n]['coll']]); L_ = hi.y - lo.y
        M = Matrix.Translation(V(x - lo.y, 0, zrow)) @ Rz
        copy_model(n, M, c, '_lu'); label(n.replace('sp_', ''), V(x, -60, zrow - 12), 4.5, c); x += L_ + 26
    xb = max(480.0, x + 40)     # (the bar after the last of them)
    bm_ = MB('scalebar'); obox(bm_, (xb + 50, 0, zrow), (100, 1.0, 1.5), mat('zz_bar_lit', '#dfe8ee', emit=1.2)); CUR_ = CUR
    globals()['CUR'] = c; bm_.done(); globals()['CUR'] = CUR_
    label('100 m', V(xb, -60, zrow - 9), 5.0, c)
    show_only(['LINEUP']); lo, hi = bbox_of([c]); lo.z -= 14
    cam = bpy.data.objects['REV_cam']; aim_camera(cam, lo, hi, 0, 8, (2600, 1700), ortho=True, margin=1.03)
    LIGHTS['key'].rotation_euler = V(0.45, -0.75, 0.5).normalized().to_track_quat('Z', 'Y').to_euler()
    return render_to(path)

# ================================================================ BUILD, EXPORT, PICTURES
TURRETS = [('sp_pd', t_pd), ('sp_fed_turret', t_fed_heavy), ('sp_fed_turret_light', t_fed_light), ('sp_foundry_turret', t_fd_heavy), ('sp_foundry_artillery', t_fd_artillery)] + ENEMY_TURRETS
CRAFTS = [('sp_fed_fighter', c_fed_fighter), ('sp_fed_bomber', c_fed_bomber), ('sp_foundry_drone', c_fd_drone)] + ENEMY_CRAFTS
SHIPLIST = [('fed_corvette', fed_corvette), ('fed_frigate', fed_frigate), ('fed_destroyer', fed_destroyer), ('fed_cruiser', fed_cruiser), ('fed_carrier', fed_carrier),
            ('fed_transport', fed_transport), ('foundry_corvette', fd_corvette), ('foundry_frigate', fd_frigate), ('foundry_destroyer', fd_destroyer),
            ('foundry_cruiser', fd_cruiser), ('foundry_carrier', fd_carrier)] + ENEMY_SHIPS
assert set(k for k, _ in SHIPLIST) == set(SHIPS), 'config.js and space.py name different ships'
def g3(v): return [round(v.x, 3) + 0.0, round(v.z, 3) + 0.0, round(-v.y, 3) + 0.0]     # Blender (x, y, z) -> the game's model frame (x, y up, z to the bow)
def b3(v): return [round(v.x, 3) + 0.0, round(v.y, 3) + 0.0, round(v.z, 3) + 0.0]
REPORT = {}; T0 = time.time()
want = lambda n: not ONLY or n in ONLY
for name, fn in TURRETS + CRAFTS:
    fn(); BUILT[name] = {'coll': CUR}
    if want(name): REPORT[name] = sp_export(name, CUR)
STATIONLIST = [('foundry_station', fd_station)] + ENEMY_STATIONS
assert set(k for k, _ in STATIONLIST) == set(STATIONS), 'config.js STATIONS and space.py name different stations'
for key, fn in SHIPLIST + STATIONLIST:
    name = 'sp_' + key
    if not want(name): continue
    mounts = fn(); BUILT[name] = {'coll': CUR, 'mounts': mounts, 'spec': SHIPS.get(key) or STATIONS[key]}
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
if ENEMY_CFG:
    with open(os.path.join(RENDERS, '_cfg_enemies.json'), 'w') as fh: json.dump(ENEMY_CFG, fh, indent=1)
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

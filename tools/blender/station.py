# THE STATION'S PARTS, MADE IN BLENDER FROM THEIR PLANS (GC 0.45; the look, GC 0.99.12). scripts/station_plans.json (written by
# tools/blender/dump_station.py) has every part's structural pieces as triangles, each with its role. Every closed piece is cleaned
# (flat faces joined) and its hard edges cut, and the part is written out as one model whose materials are named s_<role>, so the game
# lays its own skins and materials (hull, blueprint, x-ray, cutaway) on each role. Those pieces are the game's own shapes: every join
# and every size stays as the station game builds it.
#
# THE LOOK (GC 0.99.12; docs/vision/station.md section 4 and item 10; docs/ASSETS.md, the Federation's "keel and frame" and the realism
# checklist): the Expanse's hardware, real paints and materials, worn and believable at size. It goes on as surfaces of their own over
# the game's shapes, never on a face where a part joins another, each a role of its own so the game can dress it:
#   s_alu      bare aluminium: armour rings round the modules and along the spine (keel and frame's banded blocks), rails on the
#              edges of the box modules, frames round the solar wings and the radiators, a band round the spheres and discs
#   s_foil     gold foil blankets on the pressurised modules people live in;  s_foil2  silver foil on stores, tanks and works
#   s_window   rows of windows a person could stand behind, round the modules people live and work in (lit warm at night), only
#              on a hull the game has not lit windows on itself (its 'glow' pieces, in the plans as refs)
#   s_light    red running lights, s_light2 green ones (port and starboard, a pair at a module's end)
#   s_hazard   hazard paint round docks, airlocks, hangar mouths, the drydock's slip and the reactor: its yellow and black stripes
#              are the texture's (one of each every 0.4 units along its coordinates)
#   s_solar    solar cells, both faces of each wing (a cell a texture repeat);  s_radiator  ribbed radiator panels, both faces
#   s_truss    open girder bracing between the longerons of trusses, racks, the drydock and the pylon
#   s_seam     panel seams across the big boxes and the hangars' walls
# The hull itself (s_hull) is the guide's painted panel, the livery's bands (s_trim) stay where they were. Every surface has its own
# texture coordinates (uv, see TEXTURE COORDINATES below) for scanned plate, foil and glass. Each model carries `lod`, a far form:
# the bigger shapes cut down and the big surfaces (foil, wings, radiators), without rings, windows, lights, seams, paint and bracing.
# A view that does not know a role leaves it out, so the station game draws as before until it dresses them; the fleet battle does
# (js/space/view.js _stLook: the roles only the model has, read from HULLS.data with model3d.js roleGeos, each a mesh added to the
# part with a material of its own; the station game's parts.js bake() can do the same for the roles its code does not build).
#
# Run headless (it never opens or touches a scene of yours):
#   "E:\SteamLibrary\steamapps\common\Blender\blender.exe" -b --factory-startup --python tools/blender/station.py -- --root <folder>
#   after the --:  --root <folder>  build there (export/, renders/, station.blend);  --plans <json>  the plans (default
#   <root>/scripts/station_plans.json);  --pack <json>  write the game's pack there (assets/models/station.json);  --plain  the
#   shapes alone, as before the look;  --only a,b  just those parts;  --norender  no pictures
# or in Blender's console after gc_kit.py, with ROOT set, as before.
import bpy, bmesh, math, os, sys, json, base64, struct
from mathutils import Vector, Matrix

try: HERE = os.path.dirname(os.path.abspath(__file__))
except NameError: HERE = None
if not HERE or not os.path.exists(os.path.join(HERE, 'gc_kit.py')):
    for _i, _a in enumerate(sys.argv):
        if _a == '--python' and _i + 1 < len(sys.argv): HERE = os.path.dirname(os.path.abspath(sys.argv[_i + 1]))
if HERE and os.path.exists(os.path.join(HERE, 'gc_kit.py')) and 'export' not in globals():
    exec(open(os.path.join(HERE, 'gc_kit.py'), encoding='utf-8').read())
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def _arg(name, default=None): return ARGS[ARGS.index(name) + 1] if name in ARGS and ARGS.index(name) + 1 < len(ARGS) else default
if _arg('--root'): ROOT = _arg('--root')
PLAIN = '--plain' in ARGS; NORENDER = '--norender' in ARGS; ONLY = set(filter(None, (_arg('--only', '') or '').split(',')))
for _d in ('export', 'renders'): os.makedirs(os.path.join(ROOT, _d), exist_ok=True)
wipe()
PLANS = json.load(open(_arg('--plans', os.path.join(ROOT, 'scripts', 'station_plans.json'))))
# (GC 0.99.12) THE TYPES' NEW PARTS (the war map session's names, 1 December 2026; it adds them to js/orbit/config.js when these land):
#   greatslip  the Shipyard's level-5 great slip: the drydock (its join block kept, x 0..2) with its bay twice as long (x 2..32);
#              the battleship is drawn in it at a share of its size, as the slip's ships are in the drydock
#   jumpgate   the Harbour's level-5 jump gate: a join block and an armoured pylon out along +x (one port at the origin facing -x,
#              as the pylon's), a great ring at its end (about the docking ring's size, twice its depth) standing across the
#              pylon's line, its axis along z: ships go through it. Its inner face (s_gate) the game lights cyan while it is open
#   gundeck    the Fortress's gun deck: an armoured spine segment with longcore's length and joins (spine ports at y = +-3) and
#              four gun ports on its armour flats, ring4(1.2, 1.6) (a gunmount or a battery seats there and hangs down the deck)
# Their plans are made here in the game's frame (x, y up, z), as dump_station.py writes the others.
def _prism(n, r, y0, y1, ph):
    pts = [(r * math.cos(ph + i * TAU / n), r * math.sin(ph + i * TAU / n)) for i in range(n)]; v = []
    for i in range(n):
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % n]
        v += [x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0, 0, y0, 0, x1, y0, z1, x0, y0, z0, 0, y1, 0, x0, y1, z0, x1, y1, z1]
    return v
TAU = math.pi * 2
SLIP = {'drydock': 17.0, 'greatslip': 32.0}      # the bay's far end (x); it runs from x = 2, 4.6 units across
if 'drydock' in PLANS and 'greatslip' not in PLANS:
    _k = (SLIP['greatslip'] - 2.0) / (SLIP['drydock'] - 2.0)
    PLANS['greatslip'] = [dict(p, v=[(x if i % 3 or x <= 2.0 else 2.0 + (x - 2.0) * _k) for i, x in enumerate(p['v'])]) for p in PLANS['drydock']]
def _box(x0, x1, y0, y1, z0, z1):
    P = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; v = []
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        a, b, c, d = (P[i] for i in f); v += [*a, *b, *c, *a, *c, *d]
    return v
def _torus(cx, R, rr, rz, n=48, m=8):
    """A ring round an axis along z through (cx, 0, 0): its tube's section an ellipse rr across (radial) and rz deep (along z)."""
    def pt(i, j):
        a = TAU * i / n; b = TAU * j / m; r = R + rr * math.cos(b); return (cx + r * math.cos(a), r * math.sin(a), rz * math.sin(b))
    v = []
    for i in range(n):
        for j in range(m): a, b, c, d = pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1); v += [*a, *b, *c, *a, *c, *d]
    return v
GATE = {'R': 12.0, 'rr': 1.0, 'rz': 2.0, 'cx': 7.4 + 1.0 + 12.0}      # the ring: its middle 12 out from its centre, which is past the pylon
if 'jumpgate' not in PLANS:
    PLANS['jumpgate'] = [{'r': 'hull', 'v': _box(0.0, 1.4, -0.7, 0.7, -0.7, 0.7)}, {'r': 'hull', 'v': _box(1.4, 7.6, -0.7, 0.7, -0.7, 0.7)},
                         {'r': 'hull', 'v': _torus(GATE['cx'], GATE['R'], GATE['rr'], GATE['rz'])}]
if 'gundeck' not in PLANS:
    PLANS['gundeck'] = [{'r': 'hull', 'v': _prism(8, 1.3, -2.7, 2.7, math.pi / 8)}, {'r': 'hull', 'v': _prism(24, 1.2, 2.7, 3.0, 0.0)}, {'r': 'hull', 'v': _prism(24, 1.2, -3.0, -2.7, 0.0)}]
NODES = {}      # named places in a part, in the game's frame (written in the model as `nodes`)
TAU = math.pi * 2
def V(*a): return Vector(a)
def G(x, y, z): return V(x, -z, y)      # the game's (x, y up, z) in Blender's frame (z up)

# The colours in Blender and in the pack (the game dresses each role its own way): the guide's palette (station.md section 4)
TONE = {'hull': '#c8ccc6', 'trim': '#3f6f9e', 'inner': '#59636b', 'hall': '#6b757d', 'wall': '#7b858c', 'dark': '#2a2e33', 'pod': '#a8b0b4',
        'alu': '#a7abad', 'foil': '#c8a24a', 'foil2': '#b9bcbf', 'solar': '#1b2433', 'radiator': '#e4e6e2', 'truss': '#4a4f55',
        'hazard': '#e8b923', 'seam': '#3a3f45', 'window': '#ffcf8a', 'light': '#ff3b30', 'light2': '#34c759', 'flood': '#fff1d6', 'gate': '#5ad6e8'}
if PLAIN: TONE.update({'hull': '#8c9690', 'trim': '#f5d547'})     # (as the parts were before the look)
FINISH = {'alu': (0.35, 0.85), 'foil': (0.28, 1.0), 'foil2': (0.3, 1.0), 'solar': (0.18, 0.5), 'radiator': (0.55, 0.1), 'truss': (0.6, 0.7),
          'hazard': (0.6, 0.0), 'seam': (0.7, 0.3), 'dark': (0.7, 0.2), 'hull': (0.62, 0.15), 'trim': (0.5, 0.2)}
EMIT = {'window': 2.5, 'light': 6.0, 'light2': 6.0, 'flood': 8.0, 'gate': 4.0}
def smat(role):
    rough, metal = FINISH.get(role, (0.75, 0.0)); fresh = bpy.data.materials.get('s_' + role) is None
    m = mat('s_' + role, TONE.get(role, '#7a848a'), emit=EMIT.get(role, 0.0), rough=rough, metal=metal)
    if fresh and role in ('hazard', 'solar'): uv_paint(m, role)
    return m
def uv_paint(m, role):
    """(the pictures only) the stripes and cells the game's textures will draw, by the model's texture coordinates"""
    nt = m.node_tree; N = nt.nodes; b = N.get('Principled BSDF'); tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['UV'], sep.inputs[0]); mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    if role == 'hazard':      # a yellow and a black stripe a repeat, slanted
        add = N.new('ShaderNodeMath'); add.operation = 'ADD'; nt.links.new(sep.outputs[0], add.inputs[0]); nt.links.new(sep.outputs[1], add.inputs[1])
        fr = N.new('ShaderNodeMath'); fr.operation = 'FRACT'; nt.links.new(add.outputs[0], fr.inputs[0]); key = fr
        mix.inputs['A'].default_value = (0.8, 0.5, 0.02, 1); mix.inputs['B'].default_value = (0.012, 0.013, 0.015, 1)
    else:      # a cell a repeat: dark blue inside a silver grid
        fx = N.new('ShaderNodeMath'); fx.operation = 'PINGPONG'; fx.inputs[1].default_value = 0.5; nt.links.new(sep.outputs[0], fx.inputs[0])
        fy = N.new('ShaderNodeMath'); fy.operation = 'PINGPONG'; fy.inputs[1].default_value = 0.5; nt.links.new(sep.outputs[1], fy.inputs[0])
        mn = N.new('ShaderNodeMath'); mn.operation = 'MINIMUM'; nt.links.new(fx.outputs[0], mn.inputs[0]); nt.links.new(fy.outputs[0], mn.inputs[1])
        key = N.new('ShaderNodeMath'); key.operation = 'LESS_THAN'; key.inputs[1].default_value = 0.05; nt.links.new(mn.outputs[0], key.inputs[0])
        mix.inputs['A'].default_value = (0.011, 0.017, 0.033, 1); mix.inputs['B'].default_value = (0.5, 0.52, 0.53, 1)
    gt = N.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.5 if role == 'hazard' else 0.5
    nt.links.new(key.outputs[0], gt.inputs[0]); nt.links.new(gt.outputs[0], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])

# which parts are which (docs/vision/station.md: people live in spin and in the habs; stores and works; docks)
CREW = {'command', 'hab', 'ring', 'drum', 'disc', 'tower', 'dome', 'blister', 'barracks', 'bigring', 'node', 'junction', 'core', 'longcore'}
LIVE = {'hab', 'ring', 'drum', 'disc', 'tower', 'command', 'barracks', 'blister', 'node'}      # gold foil: pressurised, lived in
STORE = {'cargo', 'tanks', 'refinery', 'fabshop', 'rack', 'reactor'}                                # silver foil
SPINE = {'core', 'longcore', 'junction', 'tube'}                                                    # armour rings along it
DOCK = {'dockport', 'pylon', 'bigring', 'hangar', 'drydock', 'greatslip', 'strikerhangar', 'dshipbay', 'dronebay'}
GIRDER = {'truss', 'rack', 'drydock', 'greatslip', 'pylon', 'billboard', 'tanks', 'refinery', 'relay'}

# ---------------------------------------------------------------- texture coordinates (GC 0.99.12: the model's own UV layouts)
# Every surface carries texture coordinates for scanned plate, foil and glass, in world units at the game's own scale (one
# repeat every 2 units, 18 m, as js/orbit/parts.js skin()): round things wrapped (u round the circumference by arc length, v
# along the axis, their caps flat), boxes projected face by face; the hazard paint one repeat (a yellow and a black stripe)
# every 0.4 units; solar cells one repeat a cell; windows and lights 0..1 on each face (a pane, a lamp). The insides have none (the
# station game maps its walls and halls itself), so their corners are not split.
UVK = 0.5; HAZK = 1 / 0.4; TILE = {'window', 'light', 'light2'}
def uvl(b): return b.loops.layers.uv.verify()
def uv_box(b, faces, k=(UVK, UVK, UVK)):
    L = uvl(b)
    for f in faces:
        f.normal_update(); ax = max(range(3), key=lambda q: abs(f.normal[q])); o0, o1 = [q for q in range(3) if q != ax]
        for lp in f.loops: co = lp.vert.co; lp[L].uv = (co[o0] * k[o0], co[o1] * k[o1])
def uv_tile(b, faces):
    L = uvl(b)
    for f in faces:
        f.normal_update(); ax = max(range(3), key=lambda q: abs(f.normal[q])); o0, o1 = [q for q in range(3) if q != ax]
        cs = [lp.vert.co for lp in f.loops]; lo0, lo1 = min(c[o0] for c in cs), min(c[o1] for c in cs)
        s0, s1 = max(1e-6, max(c[o0] for c in cs) - lo0), max(1e-6, max(c[o1] for c in cs) - lo1)
        for lp in f.loops: lp[L].uv = ((lp.vert.co[o0] - lo0) / s0, (lp.vert.co[o1] - lo1) / s1)
def uv_cyl(b, faces, c, ax, k=UVK):
    u_, e1, e2 = frame(ax); L = uvl(b)
    for f in faces:
        f.normal_update(); cen = f.calc_center_median() - c
        if abs(f.normal.dot(u_)) > 0.7:      # a cap, or a band's edge: flat
            for lp in f.loops: p = lp.vert.co - c; lp[L].uv = (p.dot(e1) * k, p.dot(e2) * k)
            continue
        t0 = math.atan2(cen.dot(e2), cen.dot(e1)); rc = max(1e-6, math.hypot(cen.dot(e1), cen.dot(e2)))
        for lp in f.loops:
            p = lp.vert.co - c; t = math.atan2(p.dot(e2), p.dot(e1))
            while t - t0 > math.pi: t -= TAU
            while t0 - t > math.pi: t += TAU
            lp[L].uv = (t * rc * k, p.dot(u_) * k)

# ---------------------------------------------------------------- the game's shapes
def piece(name, v, m):
    bm = bmesh.new(); vs = [bm.verts.new((v[i], -v[i + 2], v[i + 1])) for i in range(0, len(v), 3)]
    for i in range(0, len(vs) - 2, 3):
        if len({vs[i].co.to_tuple(4), vs[i + 1].co.to_tuple(4), vs[i + 2].co.to_tuple(4)}) == 3:
            try: bm.faces.new((vs[i], vs[i + 1], vs[i + 2]))
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.6), verts=bm.verts, edges=bm.edges)
    bm.edges.ensure_lookup_table(); closed = len(bm.edges) > 0 and all(len(e.link_faces) == 2 for e in bm.edges)
    pts = [w.co.copy() for w in bm.verts]
    if closed and len(bm.verts) <= 400:
        xs = pts; dims = [max(c[k] for c in xs) - min(c[k] for c in xs) for k in range(3)]; off = min(0.035, 0.1 * min(dims))
        sharp = [e for e in bm.edges if e.calc_face_angle(0.0) > math.radians(35)]
        if off > 0.004 and sharp:
            try: bmesh.ops.bevel(bm, geom=sharp, offset=off, segments=1, affect='EDGES')
            except Exception: pass
    if len(pts) >= 3 and m.name in ('s_hull', 's_trim'):      # (the outside; the insides are mapped by the game, js/orbit/parts.js skin())
        S = shape_of(pts)
        if S['kind'] == 'round': uv_cyl(bm, list(bm.faces), S['c'], S['ax'])
        else: uv_box(bm, list(bm.faces))
    return _obj(name, bm, [m], None), pts

# ---------------------------------------------------------------- the look: surfaces over the shapes
ACC = {}      # role -> bmesh for the part being made; 'role@near' only in the full model, 'role@far' only in the far form
def acc(role): return ACC.setdefault(role, bmesh.new())
def frame(ax):
    """Two directions square to axis ax (0, 1, 2) and the axis itself."""
    u = V(*[1.0 if k == ax else 0.0 for k in range(3)]); e1 = V(*[1.0 if k == (ax + 1) % 3 else 0.0 for k in range(3)]); return u, e1, u.cross(e1)
def obox(role, c, ax, ay, az, hx, hy, hz, k=None):
    """A box: centre c, its three directions (unit vectors) and half sizes. k: its texture's repeats a unit along x, y, z."""
    b = acc(role); vs = [b.verts.new(c + ax * (sx * hx) + ay * (sy * hy) + az * (sz * hz)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    fs = [b.faces.new([vs[i] for i in f]) for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    role = role.split('@')[0]
    if role in TILE: uv_tile(b, fs)
    else: uv_box(b, fs, k or ((HAZK,) * 3 if role == 'hazard' else (UVK,) * 3))
def shell(role, c, ax, ra, rb, a0, a1, n, ph=0.0, ang0=0.0, ang1=None):
    """A solid band round axis ax through c: from radius ra (inside) to rb (outside), along the axis a0..a1 (relative to c), n sides
    at phase ph (radii are to the corners, matching an n-sided hull), whole or from ang0 to ang1."""
    u, e1, e2 = frame(ax); b = acc(role); whole = ang1 is None
    k = n if whole else max(1, int(round(n * (ang1 - ang0) / TAU))); ring = []
    for i in range(k + (0 if whole else 1)):
        t = ph + (i * TAU / n if whole else ang0 + (ang1 - ang0) * i / k); d = e1 * math.cos(t) + e2 * math.sin(t)
        ring.append([b.verts.new(c + u * a + d * r) for a, r in ((a0, ra), (a0, rb), (a1, rb), (a1, ra))])
    m = len(ring); fs = []
    for i in range(m if whole else m - 1):
        A, B = ring[i], ring[(i + 1) % m]
        for q in range(4): fs.append(b.faces.new((A[q], B[q], B[(q + 1) % 4], A[(q + 1) % 4])))
    if not whole: fs += [b.faces.new(list(reversed(ring[0]))), b.faces.new(ring[-1])]
    uv_cyl(b, fs, c, ax, HAZK if role == 'hazard' else UVK)
def rod(role, p, q, r, n=6):
    d = q - p; L = d.length
    if L < 1e-4: return
    u = d / L; e1 = u.cross(V(0, 0, 1)) if abs(u.z) < 0.9 else u.cross(V(1, 0, 0)); e1.normalize(); e2 = u.cross(e1); b = acc(role)
    A = [b.verts.new(p + (e1 * math.cos(i * TAU / n) + e2 * math.sin(i * TAU / n)) * r) for i in range(n)]
    B = [b.verts.new(q + (e1 * math.cos(i * TAU / n) + e2 * math.sin(i * TAU / n)) * r) for i in range(n)]
    fs = [b.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])) for i in range(n)] + [b.faces.new(list(reversed(A))), b.faces.new(B)]
    uv_box(b, fs)

def shape_of(pts):
    """What a piece is: round about an axis (with its sides, phase, radius, inner radius and length), a box, or other."""
    lo = V(*[min(p[k] for p in pts) for k in range(3)]); hi = V(*[max(p[k] for p in pts) for k in range(3)]); d = hi - lo; c = (lo + hi) / 2
    out = {'lo': lo, 'hi': hi, 'd': d, 'c': c, 'kind': 'box' if len(pts) == 8 else 'other'}
    best = None
    for ax in range(3):
        o0, o1 = [k for k in range(3) if k != ax]
        if d[o0] < 1e-3 or abs(d[o0] - d[o1]) > 0.06 * max(d[o0], d[o1]): continue
        rs = [math.hypot(p[o0] - c[o0], p[o1] - c[o1]) for p in pts]; R = max(rs)
        if R < 1e-3 or abs(R - d[o0] / 2) > 0.09 * R or len(pts) < 12: continue
        rim = [math.atan2(p[o1] - c[o1], p[o0] - c[o0]) for p, r in zip(pts, rs) if r > 0.97 * R]
        angs = sorted({round(math.degrees(a)) % 360 for a in rim}); n = len(angs)
        if n < 6: continue
        score = abs(d[ax] - d[o0])
        if best is None or score > best[0]: best = (score, ax, R, min(rs), n, math.radians(angs[0]))
    if best:
        _, ax, R, rin, n, ph = best
        # (the band's frame is (axis, e1, e2) = frame(ax); turn the measured phase into it)
        u, e1, e2 = frame(ax); o0, o1 = [k for k in range(3) if k != ax]
        t0 = V(*[0.0] * 3); t0[o0] = math.cos(ph); t0[o1] = math.sin(ph); ph = math.atan2(t0.dot(e2), t0.dot(e1))
        out.update(kind='round', ax=ax, R=R, rin=rin, n=min(n, 48), ph=ph, a0=lo[ax] - c[ax], a1=hi[ax] - c[ax])
        if n > 48: out['ph'] = 0.0
        o0, o1 = [k for k in range(3) if k != ax]; rr = [(math.hypot(p[o0] - c[o0], p[o1] - c[o1]), p[ax] - c[ax]) for p in pts]
        outer = [a for r, a in rr if r > 0.97 * R]
        out['f0'], out['f1'] = min(outer), max(outer)      # the straight section: where the hull is at its full radius
        L = out['a1'] - out['a0']      # a taper (a cap, a cone: full radius only at one end); a ring's rim (open in the middle); solid
        out['sub'] = 'taper' if out['f1'] - out['f0'] < 0.3 * L else 'ring' if 0.6 * R < rin < 0.97 * R else 'solid'
    return out

def windows(c, ax, R, n, ph, a, size=0.11, every=1):
    """A row of windows round a round hull at a (along the axis from c), one on every few faces, standing just proud of the plate."""
    u, e1, e2 = frame(ax); apo = R * math.cos(math.pi / n); w = min(size * 1.25, 2 * apo * math.tan(math.pi / n) * 0.45)
    for i in range(0, n, every):
        t = ph + (i + 0.5) * TAU / n; d = e1 * math.cos(t) + e2 * math.sin(t); s = u.cross(d)
        obox('window', c + u * a + d * (apo + 0.006), d, s, u, 0.008, w / 2, size / 2)

def dress_round(typ, role, S):
    """Rings, foil, windows and lights on a round piece (a module, the spine, a ring's rim, a sphere, a disc)."""
    c, ax, R, n, ph = S['c'], S['ax'], S['R'], S['n'], S['ph']; rin = S['rin']
    if R < 0.3 or S['sub'] == 'taper': return
    a0, a1 = S['f0'], S['f1']; L = a1 - a0      # (the straight section only: never round a taper or a cap)
    k = 1.0 / math.cos(math.pi / n)      # (radii to the corners: a band k * t proud stands t off every face)
    u = frame(ax)[0]
    def livery(a, h):      # a livery band (the part's own trim) already round the hull here
        p = c + u * a
        for T in TRIMS:
            if T['ax'] == ax and abs((T['c'] - p).dot(u)) < h / 2 + (T['a1'] - T['a0']) / 2 + 0.05 and ((T['c'] - p) - u * (T['c'] - p).dot(u)).length < 0.25 * R: return True
        return False
    def band(a, h, t=0.03, rl='alu'):
        if not livery(a, h): shell(rl, c, ax, R * 0.985, R + t * k, a - h / 2, a + h / 2, n, ph)
    def row(a, size, every):
        if lit(S, R): return None      # (the game lights its own windows on this hull)
        for da in (0.0, 0.22, -0.22, 0.4, -0.4):
            if a0 + 0.1 < a + da < a1 - 0.1 and not livery(a + da, size + 0.04): windows(c, ax, R, n, ph, a + da, size, every); return a + da
    if S['d'][ax] > 0.9 * 2 * R and abs(S['d'][(ax + 1) % 3] - S['d'][ax]) < 0.08 * S['d'][ax]:      # a sphere: a belt and a blanket
        band(0.0, 0.12 * R)
        if typ in STORE:      # a tank: wrapped in silver foil (under its belt)
            b_ = acc('foil2'); bmesh.ops.create_uvsphere(b_, u_segments=24, v_segments=12, radius=R * 1.012, matrix=Matrix.Translation(c))
        return
    if S['sub'] == 'ring':      # a ring's rim (the turning rings, the docking ring, a collar): bands at its edges, windows round it
        if L > 0.4:
            for a in (a0 + 0.07, a1 - 0.07): band(a, 0.1)
            if typ in CREW and typ not in DOCK or typ == 'bigring': row((a0 + a1) / 2, 0.11, 1)
        return
    if L < 0.75 * R:      # a disc, a dome's base, a hub: one band round it (the reactor's: hazard paint, for what is inside)
        if L > 0.15 and typ == 'reactor': hazard_round(dict(S, a0=-0.08, a1=0.08), 0.16)
        elif L > 0.15: band((a0 + a1) / 2, min(0.12, L * 0.4))
        return
    m = max(0.1, min(0.22, 0.07 * L)); w = max(0.08, min(0.16, 0.05 * L))      # (inset from the joins at the ends)
    ends = (a0 + m + w / 2, a1 - m - w / 2); band(ends[0], w, 0.04); band(ends[1], w, 0.04)
    if typ in SPINE:      # the spine: armour rings along it, a row of windows between each pair (people work in the core)
        k_ = max(1, int(L / 1.4)); ys = [ends[0] + (ends[1] - ends[0]) * i / k_ for i in range(1, k_)]
        for a in ys: band(a, 0.12, 0.04)
        marks = [ends[0]] + ys + [ends[1]]
        for i in range(len(marks) - 1): row((marks[i] + marks[i + 1]) / 2, 0.1, 2)
    else:
        foil = 'foil' if typ in LIVE else 'foil2' if typ in STORE else None; mid = (ends[0] + ends[1]) / 2; gap = 0.16
        at = row(mid, 0.11, 1 if n <= 24 else 2) if typ in CREW else None      # (the windows first: the foil leaves them clear)
        if foil and ends[1] - ends[0] > 0.6:
            cuts = sorted([(T['c'] - c).dot(u) for T in TRIMS if T['ax'] == ax and ((T['c'] - c) - u * (T['c'] - c).dot(u)).length < 0.25 * R] + [at if at is not None else mid])
            spans = [(ends[0] + w / 2 + 0.05, ends[1] - w / 2 - 0.05)]
            for x in cuts:      # (split round each livery band and the windows' row)
                spans = [q for sp in spans for q in (((sp[0], x - gap), (x + gap, sp[1])) if sp[0] < x < sp[1] else (sp,))]
            for p0, p1 in spans:
                if p1 - p0 > 0.12: shell(foil, c, ax, R * 0.99, R + 0.018 * k, p0, p1, n, ph)
    if typ in CREW or typ in STORE:      # running lights: red to port, green to starboard, at the far end's ring
        u, e1, e2 = frame(ax)
        for t, rl in ((0.5 * math.pi, 'light'), (1.5 * math.pi, 'light2')):
            d = e1 * math.cos(t) + e2 * math.sin(t); s = u.cross(d)
            obox(rl, c + u * ends[1] + d * (R + 0.05 * k + 0.03), d, s, u, 0.03, 0.03, 0.03)

def dress_box(typ, role, S):
    """Aluminium rails on the edges of a box module, seams across its long faces; windows on the ones people work in."""
    lo, hi, d, c = S['lo'], S['hi'], S['d'], S['c']
    if min(d) < 0.25 and sorted(d)[1] > 1.5: return slab_seams(S)      # a wall or a roof: seams across its faces
    if min(d) < 0.25 or max(d) < 0.6: return
    t = 0.035; E = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)]
    for k in range(3):      # the 12 edges: along each axis, at the 4 corners of the other two
        o0, o1 = [q for q in range(3) if q != k]
        for s0 in (-1, 1):
            for s1 in (-1, 1):
                p = c.copy(); p[o0] += s0 * (d[o0] / 2 - t * 0.2); p[o1] += s1 * (d[o1] / 2 - t * 0.2)
                h = [0, 0, 0]; h[k] = d[k] / 2; h[o0] = t; h[o1] = t
                obox('alu', p, E[0], E[1], E[2], *h)
    k = max(range(3), key=lambda q: d[q]); o0, o1 = [q for q in range(3) if q != k]      # seams across the long faces, every ~1.1
    nseam = int(d[k] / 1.1)
    for i in range(1, nseam + 1):
        a = lo[k] + d[k] * i / (nseam + 1)
        for q, s in ((o0, -1), (o0, 1), (o1, -1), (o1, 1)):
            r = [q2 for q2 in (o0, o1) if q2 != q][0]
            p = c.copy(); p[k] = a; p[q] = c[q] + s * (d[q] / 2 + 0.004)
            h = [0, 0, 0]; h[k] = 0.012; h[q] = 0.008; h[r] = d[r] / 2 - t
            obox('seam', p, E[0], E[1], E[2], *h)
    if typ in ('barracks', 'command', 'fabshop', 'gunmount', 'battery', 'lance', 'dronebay') and d[k] > 1.5 and min(d[o0], d[o1]) > 0.8 and not lit(S):
        up = o1 if d[o1] >= d[o0] else o0; side = o0 if up == o1 else o1      # a row of windows along both long sides, near the top
        nw = int(d[k] / 0.45)
        for s in (-1, 1):
            for i in range(nw):
                p = c.copy(); p[k] = lo[k] + d[k] * (i + 0.5) / nw; p[side] = c[side] + s * (d[side] / 2 + 0.006); p[up] = c[up] + d[up] * 0.22
                h = [0, 0, 0]; h[k] = 0.07; h[side] = 0.008; h[up] = 0.05
                obox('window', p, E[0], E[1], E[2], *h)

def slab_seams(S):
    """Seams across a big thin slab's two broad faces, every ~1.1 along its length."""
    lo, d, c = S['lo'], S['d'], S['c']; E = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)]
    th = min(range(3), key=lambda q: d[q]); k = max([q for q in range(3) if q != th], key=lambda q: d[q]); r = 3 - th - k
    nseam = int(d[k] / 1.1)
    for i in range(1, nseam + 1):
        for s in (-1, 1):
            p = c.copy(); p[k] = lo[k] + d[k] * i / (nseam + 1); p[th] = c[th] + s * (d[th] / 2 + 0.004)
            h = [0, 0, 0]; h[k] = 0.012; h[th] = 0.008; h[r] = d[r] / 2 - 0.02
            obox('seam', p, E[0], E[1], E[2], *h)

def hazard_round(S, w=None):
    """Hazard paint round a collar or mouth, just proud of it: one band, its stripes the texture's (a yellow and a black every 0.4)."""
    c, ax, R, n, ph, a0, a1 = S['c'], S['ax'], S['R'], S['n'], S['ph'], S['a0'], S['a1']; k = 1.0 / math.cos(math.pi / n)
    w = w or (a1 - a0); shell('hazard', c, ax, R * 0.99, R + 0.02 * k, -w / 2, w / 2, n, ph)
def hazard_box(S):
    """Hazard paint along a door post or a frame: one sleeve, its stripes the texture's."""
    d, c = S['d'], S['c']; E = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)]
    obox('hazard', c, E[0], E[1], E[2], *[d[q] / 2 + 0.012 for q in range(3)])

def bracing(typ, longs):
    """Open girder bracing: a zig-zag of thin bars between neighbouring parallel longerons (the long thin boxes), on the faces only:
    never across a truss's middle, where its corridor runs."""
    def sep(A, B):
        k = max(range(3), key=lambda q: A['d'][q]); g = A['c'] - B['c']; g[k] = 0.0; return g.length
    near = {}
    for A in longs:
        ka = max(range(3), key=lambda q: A['d'][q]); ds = [sep(A, B) for B in longs if B is not A and max(range(3), key=lambda q: B['d'][q]) == ka and sep(A, B) > 0.2]
        near[id(A)] = min(ds) if ds else 0
    for i, A in enumerate(longs):
        for B in longs[i + 1:]:
            ka = max(range(3), key=lambda q: A['d'][q]); kb = max(range(3), key=lambda q: B['d'][q])
            if ka != kb: continue
            k = ka; gap = (A['c'] - B['c']); gap[k] = 0.0; D = gap.length
            if D < 0.25 or D > 2.2 or D > 1.15 * min(near[id(A)], near[id(B)]): continue
            a0 = max(A['lo'][k], B['lo'][k]) + 0.05; a1 = min(A['hi'][k], B['hi'][k]) - 0.05
            if a1 - a0 < D: continue
            nz = max(1, int(round((a1 - a0) / D))); r = max(0.02, min(0.045, min(A['d'][q] for q in range(3) if q != k) * 0.35))
            for j in range(nz):
                p = A['c'].copy(); q = B['c'].copy(); p[k] = a0 + (a1 - a0) * j / nz; q[k] = a0 + (a1 - a0) * (j + 0.5) / nz
                p2 = B['c'].copy(); p2[k] = q[k]; q2 = A['c'].copy(); q2[k] = a0 + (a1 - a0) * (j + 1) / nz
                rod('truss', p, q, r); rod('truss', p2, q2, r)

def slip(typ):
    """The Shipyard's slip in the drydock's bay: a gantry over it (a hazard-painted crane beam on girder legs riding the top rails),
    hazard paint at the bay's mouth and its base, floodlight masts at the four top corners, and a cradle down the bay's floor
    (a keel beam and saddles) where the hull being built lies: `slip_cradle` at the bay's centre, +x along it."""
    x1 = SLIP[typ]; L = x1 - 2.0; h = 2.3; X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
    # the frame's girders: a square every 3 units joining the four rails (the game draws them as lines; in the model they hold the
    # rails up), and struts from the join block's corners to the rails, so nothing of the slip floats
    xs = [2.0 + 3.0 * i for i in range(int(L / 3.0) + 1)] + ([x1] if (L / 3.0) % 1 else [])
    for x in xs:
        for (y0, z0), (y1, z1) in (((h, h), (h, -h)), ((h, -h), (-h, -h)), ((-h, -h), (-h, h)), ((-h, h), (h, h))): rod('truss', G(x, y0, z0), G(x, y1, z1), 0.06, 6)
    for y in (h, -h):
        for z in (h, -h): rod('truss', G(2.0, y * 0.39, z * 0.52), G(2.0, y, z), 0.07, 6)
    for gx in ([2.0 + L * 0.35] if typ == 'drydock' else [2.0 + L * 0.25, 2.0 + L * 0.62]):      # the gantries
        for z in (h, -h): rod('truss', G(gx, h, z), G(gx, h + 0.75, z), 0.07, 6)
        obox('hazard', G(gx, h + 0.82, 0), X, Y, Z, 0.16, h + 0.25, 0.1)      # (the beam, across the bay: game z is Blender -y)
        obox('alu', G(gx, h + 0.6, 0.4), X, Y, Z, 0.3, 0.35, 0.16)            # the trolley, its hoist over the bay
    for xa, w in ((x1 - 0.9, 0.9), (2.5, 0.5)):      # hazard paint round the four rails at the mouth and the base
        for y in (h, -h):
            for z in (h, -h): obox('hazard', G(xa, y, z), X, Y, Z, w, 0.115, 0.115)
    for xm in (2.4, x1 - 0.4):      # floodlight masts at the top corners, their lamps turned in over the bay
        for z in (h, -h):
            rod('truss', G(xm, h, z), G(xm, h + 1.3, z), 0.05, 6)
            obox('flood', G(xm, h + 1.3, z * 0.93), X, Y, Z, 0.14, 0.12, 0.08)
    obox('truss', G(2.0 + L / 2, -2.12, 0), X, Y, Z, (L - 1.2) / 2, 0.14, 0.1)      # the cradle: a keel beam on cross members between the
    for i in range(int(L / 2.4) + 1):                                                   # bottom rails, saddle arms where the hull lies
        x = 2.8 + (L - 1.6) * i / max(1, int(L / 2.4))
        obox('alu', G(x, -2.3, 0), X, Y, Z, 0.09, 2.3, 0.08)
        for z in (1.25, -1.25): obox('alu', G(x, -1.75, z), X, Y, Z, 0.09, 0.08, 0.4)
    # the cradle's place for the station game (the hull's middle, +x along the bay) and the room a hull has there: length, height, width
    NODES[typ] = {'slip_cradle': {'p': [2.0 + L / 2, 0.0, 0.0], 'x': [1.0, 0.0, 0.0], 'up': [0.0, 1.0, 0.0], 'fits': [L - 1.0, 3.6, 4.2]}}
def gundeck():
    """The Fortress's gun deck: armour rings banding the plated octagon (keel and frame's armoured block), seams between them, an
    armour pad at each gun port with hazard paint round it, running lights at the top end."""
    X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1); k = 1.0 / math.cos(math.pi / 8)
    for y, w in ((-2.45, 0.22), (-1.0, 0.18), (0.4, 0.18), (2.5, 0.22)): shell('alu', G(0, y, 0), 2, 1.3 * 0.985, 1.3 + 0.045 * k, -w / 2, w / 2, 8, math.pi / 8)
    for y in (-1.75, -0.3, 0.95): shell('seam', G(0, y, 0), 2, 1.3 * 0.99, 1.3 + 0.012 * k, -0.012, 0.012, 8, math.pi / 8)
    for a in (0, 90, 180, 270):      # the gun ports (ring4(1.2, 1.6)): a pad, and hazard paint round it
        t = math.radians(a); d = G(math.cos(t), 0, math.sin(t)); up = G(0, 1, 0); sd = d.cross(up); c = G(1.2 * math.cos(t), 1.6, 1.2 * math.sin(t))
        obox('alu', c + d * 0.03, d, sd, up, 0.03, 0.42, 0.42)
        for o, hs, hu in ((sd * 0.5, 0.07, 0.57), (-sd * 0.5, 0.07, 0.57), (up * 0.5, 0.43, 0.07), (-up * 0.5, 0.43, 0.07)): obox('hazard', c + d * 0.035 + o, d, sd, up, 0.035, hs, hu)
    for z, rl in ((1.0, 'light'), (-1.0, 'light2')): obox(rl, G(0, 2.5, z * (1.3 * 1.0 + 0.09)), X, Y, Z, 0.04, 0.04, 0.04)
def jumpgate():
    """The gate's look: armour clamps round the ring (its field emitters), its inner face lit (s_gate), hazard paint where the pylon
    meets the block and the ring, running lights round the ring's outer face."""
    X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1); R, rr, rz, cx = GATE['R'], GATE['rr'], GATE['rz'], GATE['cx']
    for i in range(16):      # the emitters: an armour clamp round the tube, sixteen of them
        a = TAU * (i + 0.5) / 16; d = G(math.cos(a), math.sin(a), 0); t = G(-math.sin(a), math.cos(a), 0)
        obox('alu', G(cx + R * math.cos(a), R * math.sin(a), 0), d, t, d.cross(t), rr + 0.18, 0.45, rz * 0.62)
    shell('gate', G(cx, 0, 0), 1, R - rr - 0.02, R - rr + 0.06, -rz * 0.45, rz * 0.45, 48, 0.0)      # (game z is Blender -y: axis 1)
    for x, w in ((1.55, 0.15), (7.3, 0.3)): obox('hazard', G(x, 0, 0), X, Y, Z, w, 0.72, 0.72)
    for sy in (1, -1):      # two struts bracing the ring to the pylon
        rod('alu', G(4.2, sy * 0.6, 0), G(cx + R * math.cos(math.radians(150)), sy * R * math.sin(math.radians(150)), 0), 0.28, 8)
    for k, rl in ((0, 'light'), (1, 'light2'), (2, 'light'), (3, 'light2')):
        a = TAU * (k + 0.25) / 4; obox(rl, G(cx + (R + rr + 0.06) * math.cos(a), (R + rr + 0.06) * math.sin(a), 0), X, Y, Z, 0.08, 0.08, 0.08)
def special(typ):
    if typ in SLIP: slip(typ)
    if typ == 'pylon':      # the beacon ring held to the mast by four struts (the game lights its own over them)
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)): rod('alu', G(5 + dx * 0.26, 4.7, dz * 0.26), G(5 + dx * 0.66, 4.7, dz * 0.66), 0.04, 6)
    """The parts the game draws a wing or a panel on by itself (js/orbit/parts.js): the look over its own sizes."""
    if typ == 'solar':      # two wings 2.2 x 5.2 at x 0.1..2.3, z = +-(0.8..6.0), 0.06 thick: cells on both faces, an aluminium frame
        for s in (1, -1):
            z0, z1 = s * 0.8, s * 6.0; cw, cl = 2.2 / 8, 5.2 / 19      # (8 x 19 cells: the texture's, one repeat a cell)
            for f in (1, -1): obox('solar', G(1.2, f * 0.036, (z0 + z1) / 2), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), 1.1, 2.6, 0.007, k=(1 / cw, 1 / cl, 1 / cl))
            for p, q in ((G(0.08, 0, z0), G(2.32, 0, z0)), (G(0.08, 0, z1), G(2.32, 0, z1)), (G(0.08, 0, z0), G(0.08, 0, z1)), (G(2.32, 0, z0), G(2.32, 0, z1)), (G(1.2, 0, z0), G(1.2, 0, z1))):
                rod('alu', p, q, 0.045, 6)
    if typ == 'radiator':      # two panels 1.8 x 3.4 x 0.05 at x 1.0..2.8, y = +-(0.25..3.65): white ribbed panels, an aluminium frame
        for s in (1, -1):
            y0, y1 = s * 0.25, s * 3.65
            for f in (1, -1): obox('radiator', G(1.9, s * 1.95, f * 0.031), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), 0.88, 0.006, 1.68)
            for i in range(17):
                y = y0 + (y1 - y0) * (i + 0.5) / 17
                for f in (1, -1): obox('radiator@near', G(1.9, y, f * 0.045), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), 0.86, 0.012, 0.035)
            for p, q in ((G(1.0, y0, 0), G(2.8, y0, 0)), (G(1.0, y1, 0), G(2.8, y1, 0)), (G(1.0, y0, 0), G(1.0, y1, 0)), (G(2.8, y0, 0), G(2.8, y1, 0))):
                rod('alu', p, q, 0.04, 6)

TRIMS = []      # the part's livery bands (round trim pieces): nothing new goes on top of them
GLOWS = []      # the game's own lit windows on the part (their centres)
def lit(S, R=None):
    """Has the game lit windows on this piece's surface already?"""
    lo, hi = S['lo'], S['hi']; m = 0.2
    return any(all(lo[k] - m <= p[k] <= hi[k] + m for k in range(3)) and (R is None or abs(((p - S['c']) - frame(S['ax'])[0] * (p - S['c']).dot(frame(S['ax'])[0])).length - R) < 0.25) for p in GLOWS)
def dress(typ, infos):
    if typ == 'gundeck': return gundeck()      # (its own: an armoured block, no rooms, no windows)
    if typ == 'jumpgate': return jumpgate()
    longs = []; TRIMS.clear(); GLOWS.clear()
    for role, pts in infos:
        if role == 'glow': GLOWS.append(sum(pts, V(0, 0, 0)) / len(pts))
        if role == 'trim':
            S = shape_of(pts)
            if S['kind'] == 'round': TRIMS.append(S)
    for role, pts in infos:
        if role not in ('hull', 'trim'): continue
        S = shape_of(pts); d = S['d']
        if role == 'trim':
            if typ in DOCK or typ in ('drydock',):      # the docks' collars and door posts: hazard paint, not the livery
                if S['kind'] == 'round' and S['R'] > 0.4: hazard_round(S)
                elif S['kind'] == 'box' and max(d) > 0.5: hazard_box(S)
            continue
        if S['kind'] == 'box' and max(d) > 5.5 * sorted(d)[1] and max(d) > 1.0: longs.append(S); continue
        if S['kind'] == 'round': dress_round(typ, role, S)
        elif S['kind'] == 'box': dress_box(typ, role, S)
    if typ in GIRDER and len(longs) >= 2: bracing(typ, longs)
    special(typ)

# ---------------------------------------------------------------- each part: shapes, the look, the model and its far form
FAR = {'foil', 'foil2', 'solar', 'radiator'}       # (what the far form keeps of the look: the big surfaces)
def _full_uv(objs):
    """As gc_kit's _full, with each corner's texture coordinates: a vertex is split where its faces' coordinates differ."""
    parts, uvs = [], []
    for o in objs:
        me = o.data; me.calc_loop_triangles(); L = me.uv_layers.active; idx = {}; vs = []; ts = []
        for lt in me.loop_triangles:
            tri = []
            for li, vi in zip(lt.loops, lt.vertices):
                uv = (round(L.data[li].uv[0], 4), round(L.data[li].uv[1], 4)) if L else (0.0, 0.0); key = (vi, uv); j = idx.get(key)
                if j is None: j = idx[key] = len(vs); vs.append(me.vertices[vi].co.copy()); uvs.append(uv)
                tri.append(j)
            ts.append((tuple(tri), lt.material_index))
        parts.append((o, vs, ts, list(me.materials)))
    return parts, uvs
def _far(objs, size, ratio=0.3):
    """The far form's shapes: the small ones left out (under an eighth of the part), the rest cut down."""
    out = []
    for o in objs:
        bb = [Vector(c) for c in o.bound_box]
        if (bb[6] - bb[0]).length < 0.125 * size: continue
        me = o.data; me.calc_loop_triangles()
        if len(me.loop_triangles) <= 14: out += _full([o]); continue
        md = o.modifiers.new('gc_lod', 'DECIMATE'); md.ratio = ratio
        ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m2 = ev.to_mesh(); m2.calc_loop_triangles()
        out.append((o, [v.co.copy() for v in m2.vertices], [(tuple(lt.vertices), lt.material_index) for lt in m2.loop_triangles], list(me.materials)))
        ev.to_mesh_clear(); o.modifiers.remove(md)
    return out
def write_model(typ, objs, shapes, far):
    """The model with its texture coordinates (uv: two per vertex, packed as the places are: uvmin + q / 65535 * uvsize), and its
    far form: the shapes cut down with the look's big surfaces."""
    allo = objs + [o for o in far if o not in objs]; pal = []; out = {'v': 2, 'name': 'stn_' + typ}; mats_at = {'stand': {o.name: o.matrix_world.copy() for o in allo}}
    parts, uvs = _full_uv(objs); out.update(_pack(parts, mats_at, pal)); size = max(out['size'])
    lo = [min(u[q] for u in uvs) for q in (0, 1)]; sz = [max(1e-6, max(u[q] for u in uvs) - lo[q]) for q in (0, 1)]
    out['uvmin'] = lo; out['uvsize'] = sz
    out['uv'] = base64.b64encode(struct.pack('<%dH' % (len(uvs) * 2), *[int(round((u[q] - lo[q]) / sz[q] * 65535)) for u in uvs for q in (0, 1)])).decode()
    out['lod'] = _pack(_far(shapes, size) + _full(far), mats_at, pal); out['pal'] = pal
    if typ in NODES: out['nodes'] = NODES[typ]      # (named places: the slip's cradle)
    out['cols'] = out['lod']['cols'] = ''      # (no colour a triangle: the station's games dress every role their own way; half a megabyte)
    if out['nv'] > 65535: raise ValueError('too many corners for one model')
    p = os.path.join(ROOT, 'export', 'stn_' + typ + '.json')
    with open(p, 'w') as fh: json.dump(out, fh, separators=(',', ':'))
    return out

OUT = {}; FAIL = {}; COUNT = {}; COLS = 8; GAP = 16.0
for bi, (typ, pieces) in enumerate(PLANS.items()):
    if ONLY and typ not in ONLY: continue
    CUR = coll('stn_' + typ); ACC.clear(); infos = []
    for n, p in enumerate(pieces):
        if p.get('ref'): infos.append((p['r'], [V(p['v'][i], -p['v'][i + 2], p['v'][i + 1]) for i in range(0, len(p['v']), 3)])); continue     # (the game's own: not built)
        o, pts = piece('%s_%03d' % (typ, n), p['v'], smat(p['r'])); infos.append((p['r'], pts))
    shapes = [o for o in CUR.objects]
    if not PLAIN: dress(typ, infos)
    near, far = [], []
    for key, b in ACC.items():
        role, _, only = key.partition('@'); bmesh.ops.remove_doubles(b, verts=b.verts, dist=0.0002)
        o = _obj('%s_look_%s' % (typ, key.replace('@', '_')), b, [smat(role)], None)
        if only != 'far': near.append(o)
        if only == 'far' or (only == '' and role in FAR): far.append(o)
        if only == 'far': o.hide_render = True
    ACC.clear(); bpy.context.view_layer.update()
    try: OUT[typ] = write_model(typ, shapes + near, shapes, far); COUNT[typ] = (OUT[typ]['nv'], OUT[typ]['nt'], OUT[typ]['lod']['nt'])
    except (ValueError, Exception) as e: FAIL[typ] = str(e)
    root = bpy.data.objects.new('stn_' + typ, None); CUR.objects.link(root)
    for o in list(CUR.objects):
        if o is not root and o.parent is None: o.parent = root
    root.location = ((bi % COLS) * GAP - (COLS - 1) * GAP / 2, -(bi // COLS) * GAP, 0)
bpy.context.view_layer.update()
print('STATION parts', len(OUT), 'failed', FAIL)
for k, v in COUNT.items(): print('  %-14s verts %6d  tris %6d  far tris %6d' % (k, *v))

# the game's pack: every part's model under its type (assets/models/station.json)
if _arg('--pack') and OUT:
    pack = {}
    if os.path.exists(_arg('--pack')) and ONLY: pack = json.load(open(_arg('--pack')))
    pack.update(OUT)
    with open(_arg('--pack'), 'w') as fh: json.dump(pack, fh, separators=(',', ':'))
    print('STATION pack', _arg('--pack'), os.path.getsize(_arg('--pack')), 'bytes')

# ---------------------------------------------------------------- pictures: every part in a row under a hard sun, and a few close
def look_setup():
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'
    try: sc.eevee.taa_render_samples = 48
    except Exception: pass
    w = sc.world or bpy.data.worlds.new('W'); sc.world = w
    try: w.use_nodes = True
    except Exception: pass
    bg = w.node_tree.nodes.get('Background')
    if bg: bg.inputs[0].default_value = (0.02, 0.025, 0.035, 1); bg.inputs[1].default_value = 1.0
    for nm, en, col, rot in (('sun', 4.5, (1.0, 0.957, 0.88), (52, 0, 35)), ('earth', 0.9, (0.55, 0.68, 0.95), (-120, 0, -150))):
        Lt = bpy.data.objects.new('L_' + nm, bpy.data.lights.new('L_' + nm, 'SUN')); Lt.data.energy = en; Lt.data.color = col
        Lt.rotation_euler = tuple(math.radians(a) for a in rot); sc.collection.objects.link(Lt)
    for m in bpy.data.materials:     # (the pictures only: less metal, so the paint and the foil read under one sun and a dark sky)
        b_ = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
        if b_: b_.inputs['Metallic'].default_value = min(b_.inputs['Metallic'].default_value, 0.35)
    cam = bpy.data.objects.new('ST_cam', bpy.data.cameras.new('ST_cam')); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format = 'PNG'
    return cam
def aim(cam, lo, hi, az, el, res, lens=50):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    T = (lo + hi) / 2; a, e = math.radians(az), math.radians(el); d = V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
    r = (hi - lo).length / 2; dist = r / math.tan(math.atan(18 / lens)) * 1.05
    cam.location = T + d * dist; cam.data.clip_start = 0.05; cam.data.clip_end = dist * 10
def bounds(objs):
    pts = [o.matrix_world @ V(*c) for o in objs for c in o.bound_box]
    return V(*[min(p[k] for p in pts) for k in range(3)]), V(*[max(p[k] for p in pts) for k in range(3)])
if not NORENDER and OUT:
    cam = look_setup(); tag = 'plain' if PLAIN else 'look'; RD = os.path.join(ROOT, 'renders', 'station'); os.makedirs(RD, exist_ok=True)
    allp = [o for o in bpy.data.objects if o.type == 'MESH']
    lo, hi = bounds(allp); aim(cam, lo, hi, 30, 32, (1800, 1100), 50); bpy.context.scene.render.filepath = os.path.join(RD, '%s_all.png' % tag); bpy.ops.render.render(write_still=True)
    for typ in [t for t in ('core', 'hab', 'ring', 'solar', 'radiator', 'truss', 'dockport', 'hangar', 'reactor', 'cargo', 'tanks', 'command', 'drum', 'gunmount', 'bigring', 'drydock', 'greatslip', 'gundeck', 'jumpgate') if t in OUT]:
        objs = [o for o in bpy.data.collections['stn_' + typ].all_objects if o.type == 'MESH']
        for c_ in bpy.data.collections:
            if c_.name.startswith('stn_'): c_.hide_render = c_.name != 'stn_' + typ
        lo, hi = bounds(objs); aim(cam, lo, hi, 35, 26, (900, 640), 50)
        bpy.context.scene.render.filepath = os.path.join(RD, '%s_%s.png' % (tag, typ)); bpy.ops.render.render(write_still=True)
    for c_ in bpy.data.collections: c_.hide_render = False
try: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'station.blend'))
except Exception as e: print('STATION could not save the .blend:', e)

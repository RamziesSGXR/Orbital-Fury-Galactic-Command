# THE JUNGLE TREE (GC 0.94.1, the last of the ground fight's scans). Poly Haven's island_tree_02 carries 700,000 triangles of
# real leaves; cut to a browser's budget the cut took the leaves, and from the game's camera it stood bare as a dead tree.
# Here the leaves are kept as pictures instead: clumps of the scan's own leaves (and the twigs they hang on) photographed from
# above onto a 2x2 sheet with a clear background, then cards of that sheet hung where the scan's leaves grow, a few crossed at
# each clump, round the scan's own trunk cut down. A full crown from the same photos, about 3,000 triangles; the far form the
# same crown in fewer, bigger cards on a plainer trunk, wearing the near one's pictures (so its materials come in the same order).
# Run headless, so an open scene is never touched:
#   blender -b --factory-startup --python tools/blender/jungle.py -- <out dir>
# writes <out>/tree_jungle.glb, tree_jungle_far.glb and jungle_leaf_check_*.png (renders to judge it by).
import bpy, bmesh, mathutils, random, math, os, sys, json
V = mathutils.Vector
ROOT = os.path.join(os.path.expanduser('~'), 'Documents', 'GalacticCommandAssets')
SRC = os.path.join(ROOT, 'scans_cache', 'island_tree_02', 'island_tree_02_1k.gltf')
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(ROOT, 'renders', 'export', 'scans')
os.makedirs(OUT, exist_ok=True)
rnd = random.Random(7)

def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)

clear()
bpy.ops.import_scene.gltf(filepath=SRC, merge_vertices=False)
src = [o for o in bpy.data.objects if o.type == 'MESH'][0]
src.matrix_world = mathutils.Matrix.Identity(4) @ src.matrix_world
bpy.context.view_layer.objects.active = src; src.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = src.data
MI = {m.name: i for i, m in enumerate(me.materials)}
LEAF, TWIG, BARK = MI['island_tree_02_leaves'], MI['island_tree_02_branches'], MI['island_tree_02']
bb = [V(c) for c in src.bound_box]; lo = V((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb))); hi = V((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
axis = V(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0))

# ---- where the leaves grow: a sample of leaf face centres, gathered into clumps (k-means)
cent = [p.center.copy() for p in me.polygons if p.material_index == LEAF]
samp = rnd.sample(cent, min(24000, len(cent)))
def kmeans(pts, k, it=14):
    c = rnd.sample(pts, k)
    for _ in range(it):
        acc = [[V((0, 0, 0)), 0] for _ in range(k)]
        for p in pts:
            j = min(range(k), key=lambda i: (p - c[i]).length_squared); acc[j][0] += p; acc[j][1] += 1
        c = [a[0] / a[1] if a[1] else c[i] for i, a in enumerate(acc)]
    n = [0] * k
    for p in pts: n[min(range(k), key=lambda i: (p - c[i]).length_squared)] += 1
    return [(c[i], n[i]) for i in range(k) if n[i] > 8]
near_cl = kmeans(samp[:9000], 110)
far_cl = kmeans(samp[:4000], 30)
print('clumps', len(near_cl), len(far_cl))

# ---- the sheet: four clumps of the scan's leaves and twigs, each from above, into a 2x2 sheet with a clear background
SHEET = os.path.join(OUT, 'jungle_leaf.png'); RHO = 0.42
def clump_obj(c, r):
    bm = bmesh.new(); bm.from_mesh(me)
    kill = [f for f in bm.faces if f.material_index not in (LEAF, TWIG) or (f.calc_center_median() - c).length > r]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    m2 = bpy.data.meshes.new('clump'); bm.to_mesh(m2); bm.free()
    for m in FLAT: m2.materials.append(m)
    o = bpy.data.objects.new('clump', m2); bpy.context.scene.collection.objects.link(o); return o
scn = bpy.context.scene
scn.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
scn.render.film_transparent = True; scn.render.resolution_x = scn.render.resolution_y = 512; scn.render.image_settings.file_format = 'PNG'; scn.render.image_settings.color_mode = 'RGBA'
scn.view_settings.view_transform = 'Standard'
# flat albedo: copies of the materials, each its own colour picture straight out (no light), so the game lights the card; the
# leaves' picture is black round each leaf, which is cut away (the scan's own leaves are cards cut by it)
FLAT = []
for m0 in me.materials:
    m = m0.copy(); m.name = m0.name + '_flat'; FLAT.append(m); nt = m.node_tree
    tex = next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and 'diff' in n.image.name), None)
    if not tex: continue
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(tex.outputs['Color'], em.inputs['Color'])
    if m0.name.endswith('_leaves'):
        bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(tex.outputs['Color'], bw.inputs['Color'])
        ramp = nt.nodes.new('ShaderNodeMapRange'); nt.links.new(bw.outputs['Val'], ramp.inputs['Value']); ramp.inputs['From Min'].default_value = 0.03; ramp.inputs['From Max'].default_value = 0.07
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(ramp.outputs['Result'], mx.inputs['Fac']); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
        try: m.surface_render_method = 'DITHERED'
        except Exception: pass
    else: nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
world = bpy.data.worlds.new('w'); scn.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.9, 0.9, 0.9, 1)     # (plain light for the check renders; the sheet is emission and takes none)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scn.collection.objects.link(cam); scn.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = RHO * 2
src.hide_render = True
# the clumps photographed: the fullest ones, spread round the crown
pick = sorted(near_cl, key=lambda t: -t[1])[:16]; rnd.shuffle(pick); tiles = []
for c, n in pick:
    if len(tiles) == 4: break
    if any((c - t).length < 0.8 for t in tiles): continue
    tiles.append(c)
import numpy as np
sheet = np.zeros((1024, 1024, 4), np.float32)
for i, c in enumerate(tiles):
    o = clump_obj(c, RHO * 0.97)
    cam.location = c + V((0, 0, 3)); cam.rotation_euler = (0, 0, 0)
    scn.render.filepath = os.path.join(OUT, f'_tile{i}.png'); bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(scn.render.filepath); px = np.array(img.pixels[:], np.float32).reshape(512, 512, 4); bpy.data.images.remove(img)
    y0, x0 = (i // 2) * 512, (i % 2) * 512; sheet[y0:y0 + 512, x0:x0 + 512] = px
    bpy.data.objects.remove(o, do_unlink=True); os.remove(scn.render.filepath)
# the clear edges take the colour of the leaves next to them (no black fringe where the card is cut by its alpha)
a = sheet[..., 3:4]; rgb = sheet[..., :3].copy(); grow = rgb * (a > 0.5); m = (a > 0.5).astype(np.float32)
for _ in range(10):
    s = np.zeros_like(grow); w = np.zeros_like(m)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): s += np.roll(np.roll(grow, dy, 0), dx, 1); w += np.roll(np.roll(m, dy, 0), dx, 1)
    fill = (m < 0.5) & (w > 0); grow = np.where(fill, s / np.maximum(w, 1), grow); m = np.where(fill, 1.0, m)
sheet[..., :3] = np.where(a > 0.5, rgb, grow)
# (by eye in the game) the scan's leaves are a dry olive in its photos: a deeper, wetter jungle green, darker toward each clump's
# rim (the inside of a crown is shade), the grey twigs taken down with them
yy, xx = np.mgrid[0:1024, 0:1024]; d = np.hypot((xx % 512) - 256, (yy % 512) - 256) / 256.0
shade = (1.0 - 0.38 * np.clip(d, 0, 1) ** 1.6)[..., None]
c = np.clip(sheet[..., :3], 0, 1); lum = c.mean(-1, keepdims=True)
c = lum + (c - lum) * 1.25     # (a little more colour)
sheet[..., :3] = np.clip((c ** 1.18) * np.array([0.74, 0.9, 0.62]) * shade, 0, 1)
im = bpy.data.images.new('jungle_leaf', 1024, 1024, alpha=True); im.pixels = sheet.ravel().tolist(); im.filepath_raw = SHEET; im.file_format = 'PNG'; im.save()

# ---- the trunk: the scan's bark only (its limbs reach the crown), cut down
def trunk(tris):
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != BARK], context='FACES')
    m2 = bpy.data.meshes.new('trunk'); bm.to_mesh(m2); bm.free(); m2.materials.append(me.materials[BARK])
    o = bpy.data.objects.new('trunk', m2); scn.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.002); bpy.ops.object.mode_set(mode='OBJECT')
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: md = o.modifiers.new('cut', 'DECIMATE'); md.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='cut')
    return o

# ---- the leaf material (an alpha-cut card, both sides) and the cards
def leaf_mat():
    m = bpy.data.materials.get('jungle_leaves')
    if m: return m
    m = bpy.data.materials.new('jungle_leaves'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(SHEET); t.image.alpha_mode = 'STRAIGHT'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = 0.7
    try: m.blend_method = 'CLIP'
    except Exception: pass
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass
    m.use_backface_culling = False; return m
def cards(clumps, size, per):
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); up = V((0, 0, 1))
    for c, n in clumps:
        out = V((c.x - axis.x, c.y - axis.y, 0)); r = out.length; out = out.normalized() if r > 1e-3 else V((1, 0, 0))
        s = size * (0.85 + 0.3 * rnd.random()) * (1 + 0.25 * min(1, n / 120))
        for k in range(per):
            # the first lies nearly flat (full from above), facing up and out; the rest lean more, crossed, for the side
            tilt = (0.18 + 0.12 * rnd.random()) if k == 0 else (0.5 + 0.3 * rnd.random())
            nrm = (up * math.cos(tilt) + out * math.sin(tilt)).normalized()
            if k: nrm = mathutils.Matrix.Rotation(k * 2.1 + rnd.random() * 0.6, 3, up) @ nrm
            a = nrm.orthogonal().normalized(); a = mathutils.Matrix.Rotation(rnd.random() * 6.283, 3, nrm) @ a; b = nrm.cross(a)
            cc = c + V(((rnd.random() - 0.5) * 0.15, (rnd.random() - 0.5) * 0.15, (rnd.random() - 0.5) * 0.1))
            vs = [bm.verts.new(cc + (a * sx + b * sy) * s / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            f = bm.faces.new(vs); t = rnd.randrange(4); u0, v0 = (t % 2) * 0.5, 0.5 - (t // 2) * 0.5     # (Blender's image rows run upward)
            for l, (du, dv) in zip(f.loops, ((0, 0), (0.5, 0), (0.5, 0.5), (0, 0.5))): l[uvl].uv = (u0 + du, v0 + dv)
    m2 = bpy.data.meshes.new('leaves'); bm.to_mesh(m2); bm.free(); m2.materials.append(leaf_mat())
    for p in m2.polygons: p.use_smooth = True
    o = bpy.data.objects.new('leaves', m2); scn.collection.objects.link(o)
    # leaf normals lean up and out from the crown's middle (lit softly as one crown, not card by card)
    mid = V((axis.x, axis.y, (lo.z + hi.z) * 0.55))
    m2.normals_split_custom_set_from_vertices([((v.co - mid).normalized() * 0.5 + V((0, 0, 1))).normalized() for v in m2.vertices]) if hasattr(m2, 'normals_split_custom_set_from_vertices') else None
    return o

def build(name, ttris, clumps, size, per, mats='EXPORT'):
    for o in list(scn.objects):
        if o.name.startswith(('trunk', 'leaves', 'tree_jungle')): bpy.data.objects.remove(o, do_unlink=True)
    t = trunk(ttris); l = cards(clumps, size, per)
    bpy.ops.object.select_all(action='DESELECT'); t.select_set(True); l.select_set(True); bpy.context.view_layer.objects.active = t; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name
    # stand it on its base, centred
    b2 = [V(c) for c in o.bound_box]; l2 = V((min(v.x for v in b2), min(v.y for v in b2), min(v.z for v in b2))); h2 = V((max(v.x for v in b2), max(v.y for v in b2), max(v.z for v in b2)))
    o.data.transform(mathutils.Matrix.Translation((-axis.x, -axis.y, -l2.z)))
    for x in scn.objects: x.select_set(x == o)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_image_format='AUTO',
                              export_jpeg_quality=82, export_texcoords=True, export_normals=True, export_tangents=False, export_materials=mats, export_animations=False)
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    return {'name': name, 'tris': n, 'size': [round(h2.x - l2.x, 3), round(h2.z - l2.z, 3), round(h2.y - l2.y, 3)], 'bytes': os.path.getsize(path), 'materials': [m.name for m in o.data.materials]}, o

res = {}
# images no bigger than the sheet (the bark at 1k as it came)
r, near = build('tree_jungle', 2400, near_cl, RHO * 2.0, 3); res['near'] = r
# renders to judge it by: from above and from the side, lit plainly
for m in bpy.data.materials:
    if m.node_tree and m.name != 'jungle_leaves':
        pass
near.hide_render = False
def check(tag, loc, rot, scale):
    cam.location = loc; cam.rotation_euler = rot; cam.data.ortho_scale = scale
    scn.render.resolution_x = scn.render.resolution_y = 640; scn.render.filepath = os.path.join(OUT, f'jungle_leaf_check_{tag}.png'); bpy.ops.render.render(write_still=True)
H = r['size'][1]
check('top', V((0, 0, 20)), (0, 0, 0), max(r['size'][0], r['size'][2]) * 1.15)
check('side', V((0, -20, H / 2)), (math.pi / 2, 0, 0), max(r['size'][0], H) * 1.15)
check('three', V((14, -14, H / 2 + 14)), (math.radians(55), 0, math.radians(45)), max(r['size'][0], H) * 1.4)
r2, far = build('tree_jungle_far', 260, far_cl, RHO * 3.4, 2, 'PLACEHOLDER'); res['far'] = r2     # (no pictures of its own: it wears the near one's)
print('RESULT', json.dumps(res))

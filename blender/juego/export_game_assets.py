# Exporta modelos de Blender optimizados para el juego (Three.js): pocos polígonos + texturas horneadas.
# Uso: blender -b --factory-startup --python export_game_assets.py -- CARPETA_SALIDA [solo=roca,toro,...]
import bpy, bmesh, math, os, sys, random
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
OUT = argv[0]
ONLY = set(argv[1].split(",")) if len(argv) > 1 else None
A = os.environ.get("NAC_ASSETS", "/home/claude/assets")
os.makedirs(OUT, exist_ok=True)
rng = random.Random(3)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 4
sc.cycles.use_denoising = False


def want(k):
    return ONLY is None or k in ONLY


def import_gltf(aid):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f"{A}/{aid}/{aid}.gltf")
    return {o.name: o for o in bpy.data.objects if o not in before and o.type == 'MESH'}


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def only_select(objs, active):
    bpy.context.view_layer.update()
    for o in list(bpy.context.view_layer.objects):
        if o is not None:
            o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


def apply_mods(o):
    only_select([o], o)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def smart_uv(o, margin=0.02):
    only_select([o], o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


def new_image(name, res, noncolor=False, alpha=False):
    im = bpy.data.images.new(name, res, res, alpha=alpha, float_buffer=False)
    if noncolor:
        im.colorspace_settings.name = 'Non-Color'
    return im


def bake_target_material(o, images):
    """Material de destino con un nodo de imagen activo por pasada."""
    m = bpy.data.materials.new(o.name + "_bake")
    m.use_nodes = True
    o.data.materials.clear()
    o.data.materials.append(m)
    nodes = m.node_tree.nodes
    tex = {}
    for k, im in images.items():
        n = nodes.new('ShaderNodeTexImage')
        n.image = im
        tex[k] = n
    return m, tex


def bake(pass_type, target_obj, node, sources=None, extrusion=0.03, ray=0.12):
    for n in target_obj.active_material.node_tree.nodes:
        n.select = False
    target_obj.active_material.node_tree.nodes.active = node
    node.select = True
    sel = (sources or []) + [target_obj]
    only_select(sel, target_obj)
    b = sc.render.bake
    b.use_selected_to_active = bool(sources)
    b.cage_extrusion = extrusion
    b.max_ray_distance = ray
    b.margin = 8
    if pass_type == 'DIFFUSE':
        b.use_pass_direct = False
        b.use_pass_indirect = False
        b.use_pass_color = True
    kw = {"type": pass_type}
    if pass_type == 'NORMAL':
        b.normal_space = 'TANGENT'
    bpy.ops.object.bake(**kw)


def final_material(name, diff, nrm=None, rough=None, rough_value=0.85, alpha_clip=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    td = nt.nodes.new('ShaderNodeTexImage'); td.image = diff
    nt.links.new(td.outputs['Color'], bs.inputs['Base Color'])
    if alpha_clip:
        nt.links.new(td.outputs['Alpha'], bs.inputs['Alpha'])
        m.blend_method = 'CLIP' if hasattr(m, 'blend_method') else None
    if nrm is not None:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    if rough is not None:
        tr = nt.nodes.new('ShaderNodeTexImage'); tr.image = rough
        nt.links.new(tr.outputs['Color'], bs.inputs['Roughness'])
    else:
        bs.inputs['Roughness'].default_value = rough_value
    bs.inputs['Metallic'].default_value = 0.0
    return m


def normalize(o, size, axis='xy', base=True):
    """Escala uniforme para que el ancho (o la altura) mida `size` y origen en la base."""
    apply_mods(o)
    only_select([o], o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    co = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    mn, mx = co.min(0), co.max(0)
    ext = max(mx[0] - mn[0], mx[1] - mn[1]) if axis == 'xy' else (mx[2] - mn[2])
    s = size / ext
    c = np.array([(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2] if base else (mn[2] + mx[2]) / 2])
    co = (co - c) * s
    o.data.vertices.foreach_set("co", co.ravel())
    o.data.update()
    o.location = (0, 0, 0)
    return s


def export_glb(o, path):
    only_select([o], o)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_image_format='AUTO', export_texcoords=True,
                              export_normals=True, export_tangents=False, export_materials='EXPORT',
                              export_animations=False, export_extras=False, export_cameras=False, export_lights=False)
    print(f"EXPORT {os.path.basename(path)} tris={tris(o)} {os.path.getsize(path)/1024:.0f} KB", flush=True)


def save_jpeg(im, path, q=88):
    im.filepath_raw = path
    im.file_format = 'JPEG'
    sc.render.image_settings.quality = q
    im.save()


# ------------------------------------------------------------------ rocas con musgo
if want("roca"):
    src = {}
    src.update(import_gltf("rock_moss_set_01"))
    src.update(import_gltf("rock_moss_set_02"))
    picks = [("rock_moss_set_01_rock03", 0.6), ("rock_moss_set_01_rock04", 0.6), ("rock_moss_set_02_rock10", 0.62), ("rock_moss_set_02_rock11", 0.6)]
    for i, (nm, keep_h) in enumerate(picks, 1):
        hi = src[nm]
        lo = hi.copy(); lo.data = hi.data.copy(); lo.name = f"roca_{i}"
        sc.collection.objects.link(lo)
        if not hi.users_collection:
            sc.collection.objects.link(hi)
        dec = lo.modifiers.new("dec", 'DECIMATE'); dec.ratio = min(1.0, 950 / tris(hi))
        apply_mods(lo)
        smart_uv(lo, 0.015)
        R = 1024
        imd, imn, imr = new_image(f"roca_{i}_diff", R), new_image(f"roca_{i}_nrm", R, True), new_image(f"roca_{i}_rough", R, True)
        m, tex = bake_target_material(lo, {"d": imd, "n": imn, "r": imr})
        ext = 0.02 * max(hi.dimensions)
        bake('DIFFUSE', lo, tex["d"], [hi], ext, ext * 4)
        bake('NORMAL', lo, tex["n"], [hi], ext, ext * 4)
        bake('ROUGHNESS', lo, tex["r"], [hi], ext, ext * 4)
        for im in (imd, imn, imr):
            save_jpeg(im, f"/tmp/{im.name}.jpg")
        lo.data.materials.clear()
        lo.data.materials.append(final_material(f"roca_{i}", imd, imn, imr))
        normalize(lo, 2.4)
        export_glb(lo, f"{OUT}/roca_{i}.glb")
        bpy.data.objects.remove(lo)

# ------------------------------------------------------------------ tōrō (linterna de piedra)
if want("toro"):
    parts = []
    def prism(r1, r2, h, z, verts=6):
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r1, depth=h, location=(0, 0, z + h / 2))
        o = bpy.context.object
        if r2 != r1:
            for v in o.data.vertices:
                if v.co.z > 0:
                    v.co.x *= r2 / r1; v.co.y *= r2 / r1
        parts.append(o)
        return o
    prism(0.24, 0.21, 0.10, 0.00)
    prism(0.075, 0.065, 0.62, 0.10, 12)
    prism(0.20, 0.23, 0.09, 0.72)
    box = prism(0.165, 0.165, 0.24, 0.81)
    roof = prism(0.36, 0.07, 0.17, 1.05)
    # esquinas del tejado levantadas (warabite)
    for v in roof.data.vertices:
        if v.co.z < 0 and Vector((v.co.x, v.co.y)).length > 0.3:
            v.co.z += 0.035
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.065, location=(0, 0, 1.27), segments=12, ring_count=8)
    parts.append(bpy.context.object)
    bpy.ops.mesh.primitive_cone_add(radius1=0.035, radius2=0.0, depth=0.07, location=(0, 0, 1.36), vertices=10)
    parts.append(bpy.context.object)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.93))
    cut = bpy.context.object
    cut.scale = (0.11, 0.6, 0.13)
    bm_ = box.modifiers.new("ventanas", 'BOOLEAN'); bm_.operation = 'DIFFERENCE'; bm_.object = cut; bm_.solver = 'EXACT'
    apply_mods(box)
    bpy.data.objects.remove(cut)
    for p in parts:
        bev = p.modifiers.new("bisel", 'BEVEL'); bev.width = 0.008; bev.segments = 1; bev.limit_method = 'ANGLE'
        apply_mods(p)
    only_select(parts, parts[0])
    bpy.ops.object.join()
    t = parts[0]; t.name = "toro"
    # material procedural de piedra con musgo (proyección en caja) para hornear
    m = bpy.data.materials.new("toro_src"); m.use_nodes = True; nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.6, 1.6, 1.6)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    def boxtex(path, noncolor=False):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True)
        if noncolor: n.image.colorspace_settings.name = 'Non-Color'
        n.projection = 'BOX'; n.projection_blend = 0.3
        nt.links.new(mp.outputs[0], n.inputs['Vector']); return n
    d = boxtex(f"{A}/mossy_rock/mossy_rock_Diffuse_2k.jpg")
    r = boxtex(f"{A}/mossy_rock/mossy_rock_Rough_2k.jpg", True)
    h = boxtex(f"{A}/mossy_rock/mossy_rock_Displacement_2k.jpg", True)
    hsv = nt.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = 0.35; hsv.inputs['Value'].default_value = 1.25
    nt.links.new(d.outputs['Color'], hsv.inputs['Color'])
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], sep.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9.0; nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    add = nt.nodes.new('ShaderNodeMath'); add.operation = 'ADD'
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 0.6
    nt.links.new(nz.outputs['Fac'], mul.inputs[0]); nt.links.new(sep.outputs['Z'], add.inputs[0]); nt.links.new(mul.outputs[0], add.inputs[1])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.95; mr.inputs['From Max'].default_value = 1.25
    nt.links.new(add.outputs[0], mr.inputs['Value'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    nt.links.new(mr.outputs[0], mix.inputs[0]); nt.links.new(hsv.outputs[0], mix.inputs[6]); nt.links.new(d.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bs.inputs['Base Color'])
    nt.links.new(r.outputs['Color'], bs.inputs['Roughness'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.7; bump.inputs['Distance'].default_value = 0.02
    nt.links.new(h.outputs['Color'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], bs.inputs['Normal'])
    t.data.materials.clear(); t.data.materials.append(m)
    # copia con UV nuevas que recibe el horneado de la original
    lo = t.copy(); lo.data = t.data.copy(); lo.name = "toro_lo"; sc.collection.objects.link(lo)
    smart_uv(lo, 0.02)
    R = 1024
    imd, imn = new_image("toro_diff", R), new_image("toro_nrm", R, True)
    mt, tex = bake_target_material(lo, {"d": imd, "n": imn})
    bake('DIFFUSE', lo, tex["d"], [t], 0.004, 0.02)
    bake('NORMAL', lo, tex["n"], [t], 0.004, 0.02)
    for im in (imd, imn):
        save_jpeg(im, f"/tmp/{im.name}.jpg")
    lo.data.materials.clear(); lo.data.materials.append(final_material("toro", imd, imn, None, 0.85))
    bpy.data.objects.remove(t)
    normalize(lo, 2.35, axis='z')
    lo.name = "toro"
    export_glb(lo, f"{OUT}/toro.glb")
    bpy.data.objects.remove(lo)

# ------------------------------------------------------------------ helechos (arbustos)
if want("helecho"):
    ferns = import_gltf("fern_02")
    rgba = bpy.data.images.load(f"{A}/fern_02/textures/fern_02_diff_1k.jpg")
    alpha = bpy.data.images.load(f"{A}/fern_02/textures/fern_02_alpha_1k.png")
    W = rgba.size[0]
    px = np.array(rgba.pixels[:], dtype=np.float32).reshape(-1, 4)
    al = np.array(alpha.pixels[:], dtype=np.float32).reshape(-1, 4)
    out_im = bpy.data.images.new("helecho_diff", W, W, alpha=True)
    px[:, 3] = al[:, 0]
    out_im.pixels.foreach_set(px.ravel())
    out_im.filepath_raw = "/tmp/helecho_diff.png"; out_im.file_format = 'PNG'; out_im.save()
    nrm = bpy.data.images.load(f"{A}/fern_02/textures/fern_02_nor_gl_1k.jpg"); nrm.colorspace_settings.name = 'Non-Color'
    for o in ferns.values():
        if not o.users_collection:
            sc.collection.objects.link(o)
        if tris(o) > 1500:
            dm = o.modifiers.new("dec", 'DECIMATE'); dm.ratio = 1100 / tris(o)
            apply_mods(o)
    combos = {"helecho_1": [("fern_02_b", 0, 0, 0), ("fern_02_a", 0.30, 0.18, 140), ("fern_02_d", -0.28, -0.15, 250)],
              "helecho_2": [("fern_02_c", 0, 0, 30), ("fern_02_d", 0.32, -0.12, 190), ("fern_02_a", -0.25, 0.22, 300)]}
    fmat = final_material("helecho", out_im, nrm, None, 0.7, alpha_clip=True)
    for name, parts_ in combos.items():
        objs = []
        for (nm, x, y, rz) in parts_:
            c = ferns[nm].copy(); c.data = ferns[nm].data.copy(); sc.collection.objects.link(c)
            c.location = (x, y, 0); c.rotation_euler = (0, 0, math.radians(rz))
            c.data.materials.clear(); c.data.materials.append(fmat)
            objs.append(c)
        only_select(objs, objs[0])
        bpy.ops.object.join()
        b = objs[0]; b.name = name
        normalize(b, 2.3)
        export_glb(b, f"{OUT}/{name}.glb")
        bpy.data.objects.remove(b)

# ------------------------------------------------------------------ carpa koi
if want("koi"):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=1.0)
    o = bpy.context.object; o.name = "koi"
    for v in o.data.vertices:
        t = v.co.y
        w = 0.085 * (1.0 - 0.72 * max(0.0, -t) ** 1.3) * (1.0 - 0.25 * max(0.0, t) ** 2)
        v.co.x *= w; v.co.z *= w * 0.85; v.co.y *= 0.26
    bm = bmesh.new(); bm.from_mesh(o.data)
    vs = [bm.verts.new(c) for c in ((0, -0.24, 0), (0, -0.36, 0.06), (0, -0.33, 0.0), (0, -0.36, -0.06))]
    bm.faces.new(vs)
    for side in (-1, 1):
        vs = [bm.verts.new(c) for c in ((side * 0.06, 0.08, -0.03), (side * 0.13, 0.02, -0.05), (side * 0.06, 0.0, -0.03))]
        bm.faces.new(vs)
    bm.to_mesh(o.data); bm.free()
    o.data.polygons.foreach_set("use_smooth", np.ones(len(o.data.polygons), dtype=bool))
    m = bpy.data.materials.new("koi_src"); m.use_nodes = True; nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5.0; nz.inputs['Detail'].default_value = 2.0
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
    el[0].position = 0.46; el[0].color = (0.95, 0.93, 0.88, 1); el[1].position = 0.50; el[1].color = (0.92, 0.30, 0.04, 1)
    e = el.new(0.68); e.color = (0.04, 0.04, 0.045, 1)
    nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bs.inputs['Base Color'])
    o.data.materials.append(m)
    smart_uv(o, 0.03)
    imd = new_image("koi_diff", 512)
    mt, tex = bake_target_material(o, {"d": imd})
    # hornear desde una copia con el material procedural (misma geometría)
    src_o = o.copy(); src_o.data = o.data.copy(); sc.collection.objects.link(src_o)
    src_o.data.materials.clear(); src_o.data.materials.append(m)
    bake('DIFFUSE', o, tex["d"], [src_o], 0.005, 0.02)
    save_jpeg(imd, "/tmp/koi_diff.jpg")
    bpy.data.objects.remove(src_o)
    o.data.materials.clear(); o.data.materials.append(final_material("koi", imd, None, None, 0.35))
    o.rotation_euler = (0, 0, math.pi)          # cabeza hacia -Y en Blender = +Z en glTF (hacia donde avanza en el juego)
    normalize(o, 1.25, axis='xy', base=False)
    export_glb(o, f"{OUT}/koi.glb")

print("ASSETS_DONE", flush=True)

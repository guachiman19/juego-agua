# Vegetación del juego hecha en Blender: tarjetas de follaje con atlas (recorte alfa) + cascos interiores opacos.
# Normales "esféricas" (desde el centro de cada copa) para que el follaje se ilumine como un volumen.
# Uso: blender -b --factory-startup --python build_vegetation.py -- ATLAS.png RECTS.json CARPETA_SALIDA [solo=a,b]
import bpy, sys, json, math, random, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:]
ATLAS, RECTS, OUT = argv[0], argv[1], argv[2]
ONLY = set(argv[3].split(",")) if len(argv) > 3 else None
R = json.load(open(RECTS))
bpy.ops.wm.read_factory_settings(use_empty=True)


class MB:
    """Constructor de malla por listas: posiciones, caras, y datos por esquina (UV, color, normal)."""
    def __init__(s):
        s.V, s.F, s.UV, s.C, s.N = [], [], [], [], []

    def face(s, pts, uvs, cols, nrms):
        i = len(s.V)
        s.V += [tuple(p) for p in pts]
        s.F.append(tuple(range(i, i + len(pts))))
        s.UV += uvs; s.C += cols; s.N += [tuple(Vector(n).normalized()) for n in nrms]

    def build(s, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(s.V, [], s.F)
        me.update()
        uv = me.uv_layers.new(name="UVMap")
        ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER')
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                uv.data[li].uv = s.UV[vi]
                ca.data[li].color = s.C[vi]
        me.normals_split_custom_set([s.N[me.loops[li].vertex_index] for li in range(len(me.loops))])
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def uvr(name, u, v):
    """u,v en 0..1 dentro del rectángulo del atlas (v=0 abajo del sprite) -> UV de Blender."""
    x0, y0, x1, y1 = R[name]
    return (x0 + (x1 - x0) * u, 1 - (y1 - (y1 - y0) * v))


def uvc(name):
    x0, y0, x1, y1 = R[name]
    return ((x0 + x1) / 2, 1 - (y0 + y1) / 2)


def card(mb, c, n, up, w, h, sprite, col, nfun, base_at_c=False, rng=None, flipu=False):
    """Tarjeta de follaje. c = centro (o base si base_at_c), n = normal del plano, up = eje largo del sprite."""
    n = Vector(n).normalized(); up = (Vector(up) - n * Vector(up).dot(n)).normalized()
    r = up.cross(n).normalized()
    c = Vector(c)
    o = c if base_at_c else c - up * h / 2
    pts = [o - r * w / 2, o + r * w / 2, o + r * w / 2 + up * h, o - r * w / 2 + up * h]
    us = [(1, 0), (0, 0), (0, 1), (1, 1)] if flipu else [(0, 0), (1, 0), (1, 1), (0, 1)]
    uvs = [uvr(sprite, a, b) for a, b in us]
    cols = [col(p) for p in pts]
    nrms = [nfun(p, n) for p in pts]
    mb.face(pts, uvs, cols, nrms)


def ellipsoid(mb, c, rad, fill, col, nfun, seg=10, rings=6):
    c = Vector(c)
    P = []
    for j in range(rings + 1):
        th = math.pi * j / rings
        row = []
        for i in range(seg):
            ph = 2 * math.pi * i / seg
            row.append(c + Vector((math.sin(th) * math.cos(ph) * rad[0], math.sin(th) * math.sin(ph) * rad[1], math.cos(th) * rad[2])))
        P.append(row)
    u = uvc(fill)
    for j in range(rings):
        for i in range(seg):
            a, b, cc, d = P[j][i], P[j][(i + 1) % seg], P[j + 1][(i + 1) % seg], P[j + 1][i]
            if j == 0:
                pts = [a, cc, d]
            elif j == rings - 1:
                pts = [a, b, cc]
            else:
                pts = [a, b, cc, d]
            pts = pts[::-1]  # caras hacia afuera
            mb.face(pts, [u] * len(pts), [col(p) for p in pts], [nfun(p, (p - c).normalized()) for p in pts])


def tube(mb, path, radii, sprite, col, k=8, vspan=1.0):
    """Cilindro a lo largo de una polilínea (corteza o caña), UV: u alrededor, v a lo largo."""
    L = [0.0]
    for a, b in zip(path, path[1:]):
        L.append(L[-1] + (Vector(b) - Vector(a)).length)
    rings = []
    for idx, (p, rr) in enumerate(zip(path, radii)):
        p = Vector(p)
        t = (Vector(path[min(idx + 1, len(path) - 1)]) - Vector(path[max(idx - 1, 0)])).normalized()
        a = Vector((1, 0, 0)) if abs(t.x) < .9 else Vector((0, 1, 0))
        n1 = t.cross(a).normalized(); n2 = t.cross(n1).normalized()
        rings.append([(p + (n1 * math.cos(2 * math.pi * i / k) + n2 * math.sin(2 * math.pi * i / k)) * rr, (n1 * math.cos(2 * math.pi * i / k) + n2 * math.sin(2 * math.pi * i / k))) for i in range(k + 1)])
    tot = L[-1] or 1
    for j in range(len(path) - 1):
        for i in range(k):
            q = [rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i]]
            vv = [L[j] / tot * vspan, L[j] / tot * vspan, L[j + 1] / tot * vspan, L[j + 1] / tot * vspan]
            uu = [i / k, (i + 1) / k, (i + 1) / k, i / k]
            mb.face([x[0] for x in q], [uvr(sprite, uu[m], min(.999, vv[m])) for m in range(4)], [col(x[0]) for x in q], [x[1] for x in q])


def rand_unit(rng):
    while True:
        v = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
        if .05 < v.length <= 1:
            return v.normalized()


def make_material():
    m = bpy.data.materials.new("vegetacion")
    m.use_nodes = True
    nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(ATLAS, check_existing=True)
    va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = "Col"
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
    nt.links.new(tx.outputs['Color'], mx.inputs[6]); nt.links.new(va.outputs['Color'], mx.inputs[7])
    nt.links.new(mx.outputs[2], bs.inputs['Base Color'])
    rd = nt.nodes.new('ShaderNodeMath'); rd.operation = 'ROUND'
    nt.links.new(tx.outputs['Alpha'], rd.inputs[0]); nt.links.new(rd.outputs[0], bs.inputs['Alpha'])
    bs.inputs['Roughness'].default_value = .82
    return m


MAT = make_material()


def export(ob, name):
    ob.data.materials.append(MAT)
    bpy.context.view_layer.update()
    for o in list(bpy.context.view_layer.objects):
        if o is not None:
            o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{name}.glb", export_format='GLB', use_selection=True, export_yup=True,
                              export_image_format='NONE', export_texcoords=True, export_normals=True, export_tangents=False,
                              export_vertex_color='ACTIVE', export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)
    tri = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    print(f"EXPORT {name}.glb tris={tri} {os.path.getsize(f'{OUT}/{name}.glb') / 1024:.0f} KB", flush=True)
    bpy.data.objects.remove(ob)


def ao_col(zmin, zmax, lo=.62, tint=(1, 1, 1), rng=None, var=.0):
    def f(p):
        t = max(0., min(1., (p.z - zmin) / max(1e-3, zmax - zmin)))
        k = lo + (1 - lo) * t
        return (tint[0] * k, tint[1] * k, tint[2] * k, 1.0)
    return f


def radial(center, blend=.72):
    center = Vector(center)
    def f(p, n):
        d = (Vector(p) - center)
        d = d.normalized() if d.length > 1e-4 else Vector((0, 0, 1))
        return (d * blend + Vector(n) * (1 - blend)).normalized()
    return f


def want(k):
    return ONLY is None or k in ONLY


# ------------------------------------------------------------ pasto (mata de tarjetas cruzadas)
if want("pasto"):
    mb = MB(); rng = random.Random(1)
    for i in range(3):
        a = math.pi * i / 3 + rng.uniform(-.2, .2)
        n = Vector((math.cos(a), math.sin(a), 0))
        spr = f"pasto{rng.randrange(4)}"
        col = ao_col(0, .55, .55, (1, 1, 1))
        card(mb, (0, 0, -.02), n, (0, 0, 1), 1.05, .55, spr, col, lambda p, nn: (Vector((0, 0, 1)) * .75 + Vector(nn) * .25).normalized(), base_at_c=True)
    export(mb.build("pasto"), "pasto")

# ------------------------------------------------------------ arbustos podados (karikomi)
if want("arbusto"):
    for var in (1, 2):
        mb = MB(); rng = random.Random(10 + var)
        if var == 1:
            blobs = [((0, 0, .85), (1.25, 1.25, .82)), ((.95, .3, .62), (.85, .85, .6)), ((-.75, -.35, .6), (.72, .72, .55))]
        else:
            blobs = [((0, 0, .72), (1.0, 1.0, .7)), ((.55, -.55, .9), (.8, .8, .65)), ((-.6, .45, .55), (.75, .7, .5)), ((.1, .2, 1.25), (.6, .6, .45))]
        center = Vector((0, 0, .7))
        nf = radial(center, .75)
        for c, rad in blobs:
            ellipsoid(mb, c, tuple(r * .84 for r in rad), "relleno_hoja", ao_col(0, 1.6, .55), nf)

        def inside(p, skip):
            for k, (c, rad) in enumerate(blobs):
                if k == skip:
                    continue
                q = Vector(p) - Vector(c)
                if (q.x / rad[0]) ** 2 + (q.y / rad[1]) ** 2 + (q.z / rad[2]) ** 2 < .9:
                    return True
            return False
        tot = 0
        while tot < 150:
            k = rng.randrange(len(blobs)); c, rad = blobs[k]
            d = rand_unit(rng)
            if d.z < -.25:
                continue
            p = Vector(c) + Vector((d.x * rad[0], d.y * rad[1], d.z * rad[2]))
            if inside(p, k) or p.z < .08:
                continue
            sn = Vector((d.x / rad[0], d.y / rad[1], d.z / rad[2])).normalized()
            n = (sn + rand_unit(rng) * .55).normalized()
            up = rand_unit(rng)
            g = rng.uniform(.78, 1.08)
            tint = (g * rng.uniform(.92, 1.04), g, g * rng.uniform(.85, 1.0))
            card(mb, p, n, up, .62, .78, "ramita", ao_col(0, 1.7, .58, tint), nf)
            tot += 1
        export(mb.build(f"arbusto_{var}"), f"arbusto_{var}")

# ------------------------------------------------------------ cerezos
if want("cerezo"):
    for var in (1, 2):
        mb = MB(); rng = random.Random(20 + var)
        lean = Vector((rng.uniform(-.25, .25), rng.uniform(-.25, .25), 0))
        trunk = [Vector((0, 0, -.2)), Vector((0, 0, .8)) + lean * .3, Vector((0, 0, 1.7)) + lean * .8, Vector((0, 0, 2.35)) + lean]
        bark = ao_col(-.2, 2.4, .7, (.78, .7, .66))
        tube(mb, trunk, [.27, .22, .17, .13], "corteza", bark, k=8)
        top = trunk[-1]
        if var == 1:
            blobs = [((0, 0, 3.1), (1.75, 1.75, 1.3)), ((1.05, .45, 2.65), (1.15, 1.1, .85)), ((-.95, -.35, 2.85), (.95, 1.0, .8))]
        else:
            blobs = [((.2, 0, 3.2), (1.5, 1.6, 1.15)), ((-.9, .6, 2.7), (1.1, 1.0, .85)), ((.9, -.7, 2.6), (1.0, .95, .75)), ((0, 0, 3.9), (.9, .9, .6))]
        for c, rad in blobs:
            cc = Vector(c) + lean
            path = [top, top + (cc - top) * .5 + Vector((0, 0, .15)), cc - (cc - top).normalized() * .4]
            tube(mb, path, [.11, .08, .05], "corteza", bark, k=6)
        center = Vector((0, 0, 3.0)) + lean
        nf = radial(center, .7)
        blobs = [(tuple(Vector(c) + lean), rad) for c, rad in blobs]
        for c, rad in blobs:
            ellipsoid(mb, c, tuple(r * .78 for r in rad), "relleno_flor", ao_col(1.8, 4.4, .72), nf)

        def inside(p, skip):
            for k, (c, rad) in enumerate(blobs):
                if k == skip:
                    continue
                q = Vector(p) - Vector(c)
                if (q.x / rad[0]) ** 2 + (q.y / rad[1]) ** 2 + (q.z / rad[2]) ** 2 < .85:
                    return True
            return False
        tot = 0
        while tot < 210:
            k = rng.randrange(len(blobs)); c, rad = blobs[k]
            d = rand_unit(rng)
            p = Vector(c) + Vector((d.x * rad[0], d.y * rad[1], d.z * rad[2])) * rng.uniform(.86, 1.0)
            if inside(p, k):
                continue
            sn = Vector((d.x / rad[0], d.y / rad[1], d.z / rad[2])).normalized()
            n = (sn + rand_unit(rng) * .6).normalized()
            g = rng.uniform(.9, 1.06)
            card(mb, p, n, rand_unit(rng), .95, .95, "flores", ao_col(1.6, 4.6, .66, (g, g * rng.uniform(.95, 1.02), g)), nf)
            tot += 1
        export(mb.build(f"cerezo_{var}"), f"cerezo_{var}")

# ------------------------------------------------------------ pinos
if want("pino"):
    # 1: conífera de pisos (tipo abeto) / 2: pino negro japonés con nubes podadas
    mb = MB(); rng = random.Random(31)
    bark = ao_col(0, 6, .7, (.72, .62, .55))
    tube(mb, [(0, 0, -.2), (0, 0, 2.5), (0, 0, 5.6)], [.26, .17, .05], "corteza", bark, k=8)
    nf = radial((0, 0, 2.8), .55)
    # casco cónico interior
    seg = 10
    for j in range(5):
        z0, z1 = 1.0 + j * 1.0, 1.0 + (j + 1) * 1.0
        r0, r1 = 1.35 * (1 - j / 5.2), 1.35 * (1 - (j + 1) / 5.2)
        for i in range(seg):
            a0, a1 = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
            pts = [Vector((math.cos(a0) * r0, math.sin(a0) * r0, z0)), Vector((math.cos(a1) * r0, math.sin(a1) * r0, z0)),
                   Vector((math.cos(a1) * r1, math.sin(a1) * r1, z1)), Vector((math.cos(a0) * r1, math.sin(a0) * r1, z1))]
            mb.face(pts, [uvc("relleno_pino")] * 4, [ao_col(.8, 6, .55)(p) for p in pts], [nf(p, Vector((p.x, p.y, .6)).normalized()) for p in pts])
    tiers = 9
    for t in range(tiers):
        tt = t / (tiers - 1)
        z = 1.0 + 4.7 * tt
        L = 2.0 * (1 - tt * .78) + .25
        nfr = 9 - int(tt * 4)
        for f in range(nfr):
            a = 2 * math.pi * f / nfr + t * .7 + rng.uniform(-.2, .2)
            out = Vector((math.cos(a), math.sin(a), 0))
            droop = math.radians(rng.uniform(12, 30) + 10 * (1 - tt))
            up = (out * math.cos(droop) - Vector((0, 0, 1)) * math.sin(droop)).normalized()
            side = Vector((0, 0, 1)).cross(out).normalized()
            n = up.cross(side).normalized()
            if n.z < 0:
                n = -n
            n = (n + rand_unit(rng) * .25).normalized()
            g = rng.uniform(.62, .82)
            card(mb, out * .1 + Vector((0, 0, z)), n, up, .42 + .2 * (1 - tt), L, f"fronda{rng.randrange(2)}", ao_col(.6, 6, .55, (g * .85, g, g * .8)), nf, base_at_c=True)
    export(mb.build("pino_1"), "pino_1")

    mb = MB(); rng = random.Random(32)
    trunk = [Vector((0, 0, -.2)), Vector((.25, 0, 1.2)), Vector((-.1, .2, 2.4)), Vector((.3, .1, 3.6)), Vector((.05, -.1, 4.6))]
    tube(mb, trunk, [.3, .24, .19, .14, .08], "corteza", bark, k=8)
    pads = [((1.3, .4, 2.3), (1.25, 1.0, .42)), ((-1.2, -.3, 3.0), (1.15, .95, .4)), ((.9, -.9, 3.7), (1.0, .85, .36)),
            ((-.6, .8, 4.2), (.9, .8, .34)), ((.1, 0, 4.85), (.95, .9, .42))]
    for c, rad in pads:
        c = Vector(c)
        nearest = min(trunk, key=lambda q: (Vector((q.x, q.y, q.z)) - c).length)
        tube(mb, [nearest, (nearest + c) / 2 + Vector((0, 0, .15)), c], [.1, .07, .05], "corteza", bark, k=6)
        nfp = radial(c - Vector((0, 0, .5)), .6)
        ellipsoid(mb, c, tuple(r * .7 for r in rad), "relleno_pino", ao_col(c.z - .4, c.z + .4, .6), nfp, seg=10, rings=5)
        for f in range(24):
            a = 2 * math.pi * f / 24 + rng.uniform(-.15, .15)
            out = Vector((math.cos(a), math.sin(a), 0))
            rr = rng.uniform(.15, .55)
            base = c + Vector((out.x * rad[0] * rr, out.y * rad[1] * rr, rng.uniform(-.1, .2) * rad[2]))
            tilt = math.radians(rng.uniform(-15, 25))
            up = (out * math.cos(tilt) + Vector((0, 0, 1)) * math.sin(tilt)).normalized()
            side = Vector((0, 0, 1)).cross(out).normalized()
            n = side.cross(up).normalized()
            if n.z < 0:
                n = -n
            L = max(rad[0], rad[1]) * rng.uniform(.75, 1.05)
            g = rng.uniform(.55, .75)
            card(mb, base, (n + rand_unit(rng) * .3).normalized(), up, .45, L, f"fronda{rng.randrange(2)}", ao_col(c.z - .45, c.z + .45, .6, (g * .8, g, g * .75)), nfp, base_at_c=True)
    export(mb.build("pino_2"), "pino_2")

# ------------------------------------------------------------ bambú
if want("bambu"):
    mb = MB(); rng = random.Random(41)
    culms = [((0, 0), 5.0), ((.7, .3), 4.2), ((-.55, -.25), 3.6), ((.2, -.6), 4.6)]
    for (x, y), h in culms:
        lean = Vector((rng.uniform(-.12, .12), rng.uniform(-.12, .12), 0))
        path = [Vector((x, y, -.2)), Vector((x, y, h * .5)) + lean * .5, Vector((x, y, h)) + lean]
        tube(mb, path, [.11, .1, .07], "bambu_cana", ao_col(-.2, h, .8), k=7)
        nf = radial(Vector((x, y, h * .75)) + lean, .6)
        for q in range(9):
            t = rng.uniform(.45, .98)
            p = Vector((x, y, h * t)) + lean * t
            a = rng.uniform(0, 2 * math.pi)
            out = Vector((math.cos(a), math.sin(a), 0))
            droop = math.radians(rng.uniform(10, 50))
            up = (out * math.cos(droop) + Vector((0, 0, 1)) * math.sin(droop) * .4).normalized()
            n = Vector((0, 0, 1)).cross(out).normalized()
            n = (n + rand_unit(rng) * .3).normalized()
            g = rng.uniform(.82, 1.05)
            card(mb, p, n, up, .42, 1.25, "bambu_hojas", ao_col(1, h, .7, (g, g, g)), nf, base_at_c=True)
    export(mb.build("bambu_1"), "bambu_1")

print("VEG_DONE", flush=True)

# Atlas de vegetación (1024x1024 RGBA) para tarjetas de follaje: ramitas con hojas, flores de cerezo,
# matas de pasto, frondas (agujas de pino), hojas de bambú, caña de bambú, corteza y rellenos opacos.
# Uso: python3 -I build_veg_atlas.py SALIDA.png SALIDA_rects.json
import sys, json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT, OUTJ = sys.argv[1], sys.argv[2]
A = "/home/claude/assets"
rng = random.Random(7)
W = 1024
atlas = np.zeros((W, W, 4), np.float32)
rects = {}


def load_rgba(diff, alpha):
    d = np.asarray(Image.open(diff).convert("RGB"), np.float32) / 255.
    a = np.asarray(Image.open(alpha), np.float32)
    a = a / max(1., a.max())
    if a.ndim == 3:
        a = a[..., 0]
    return np.dstack([d, a])


def paste(name, img, box, keep_aspect=True, pad=6):
    """img: float RGBA HxWx4; box: (x0,y0,x1,y1) destino. Guarda el rectángulo UV real usado."""
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0 - 2 * pad, y1 - y0 - 2 * pad
    h, w = img.shape[:2]
    s = min(bw / w, bh / h) if keep_aspect else None
    nw, nh = (max(1, int(w * s)), max(1, int(h * s))) if keep_aspect else (bw, bh)
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "RGBA").resize((nw, nh), Image.LANCZOS)
    arr = np.asarray(im, np.float32) / 255.
    ox, oy = x0 + pad + (bw - nw) // 2, y0 + pad + (bh - nh) // 2
    atlas[oy:oy + nh, ox:ox + nw] = arr
    # UV de glTF: u = x/W, v = y/W con origen arriba-izquierda
    rects[name] = [ox / W, oy / W, (ox + nw) / W, (oy + nh) / W]


# 1) ramita con hojas (tree_small_02)
lv = load_rgba(f"{A}/tree_small_02/textures/tree_small_02_leaves_diff_1k.jpg", f"{A}/tree_small_02/textures/tree_small_02_leaves_alpha_1k.png")
twig = lv[30:560, 420:835].copy()
paste("ramita", twig, (0, 0, 512, 512))
# hoja suelta para el relleno del casco
leaf_fill = lv[300:330, 640:690, :3].mean((0, 1))

# 2) flores de cerezo (procedural, sobremuestreado x4)
S = 4
SZ = 512 * S
im = Image.new("RGBA", (SZ, SZ), (0, 0, 0, 0))
dr = ImageDraw.Draw(im)
# ramitas oscuras
for _ in range(9):
    x, y = SZ * (.2 + .6 * rng.random()), SZ * (.25 + .5 * rng.random())
    ang = rng.uniform(0, 2 * math.pi)
    L = SZ * rng.uniform(.18, .32)
    dr.line([(x, y), (x + math.cos(ang) * L, y + math.sin(ang) * L)], fill=(70, 45, 38, 255), width=int(4 * S))
flowers = []
for _ in range(150):
    r = SZ * .40 * math.sqrt(rng.random())
    a = rng.uniform(0, 2 * math.pi)
    flowers.append((SZ / 2 + r * math.cos(a), SZ / 2 + r * math.sin(a) * .92, SZ * rng.uniform(.030, .048)))
flowers.sort(key=lambda f: f[1])
for (cx, cy, fr) in flowers:
    base = rng.choice([(255, 226, 234), (250, 205, 220), (244, 184, 205), (255, 240, 244), (238, 170, 195)])
    rot = rng.uniform(0, 2 * math.pi)
    for k in range(5):
        pa = rot + k * 2 * math.pi / 5
        px, py = cx + math.cos(pa) * fr * .55, cy + math.sin(pa) * fr * .55
        pr = fr * .52
        shade = rng.uniform(.88, 1.0)
        col = tuple(int(c * shade) for c in base) + (255,)
        dr.ellipse([px - pr, py - pr, px + pr, py + pr], fill=col)
    dr.ellipse([cx - fr * .22, cy - fr * .22, cx + fr * .22, cy + fr * .22], fill=(214, 120, 140, 255))
    for k in range(6):
        pa = rng.uniform(0, 2 * math.pi)
        dr.ellipse([cx + math.cos(pa) * fr * .3 - S * 2, cy + math.sin(pa) * fr * .3 - S * 2, cx + math.cos(pa) * fr * .3 + S * 2, cy + math.sin(pa) * fr * .3 + S * 2], fill=(150, 60, 70, 255))
blos = np.asarray(im.resize((512, 512), Image.LANCZOS), np.float32) / 255.
paste("flores", blos, (512, 0, 1024, 512), pad=0)

# 3) matas de pasto (grass_medium_01, fila inferior)
gr = load_rgba(f"{A}/grass_medium_01/textures/grass_medium_01_diff_1k.jpg", f"{A}/grass_medium_01/textures/grass_medium_01_alpha_1k.png")
clumps = [(200, 767, 507, 887), (607, 773, 813, 880), (253, 907, 493, 1020), (587, 887, 807, 1020)]
for i, (x0, y0, x1, y1) in enumerate(clumps):
    sx, sy = (i % 2) * 256, 512 + (i // 2) * 128
    paste(f"pasto{i}", gr[y0:y1, x0:x1], (sx, sy, sx + 256, sy + 128), pad=3)

# 4) frondas de helecho = agujas de pino (fern_02)
fe = load_rgba(f"{A}/fern_02/textures/fern_02_diff_1k.jpg", f"{A}/fern_02/textures/fern_02_alpha_1k.png")
paste("fronda0", fe[108:977, 85:246], (512, 512, 640, 1024), pad=4)
paste("fronda1", fe[106:923, 725:863], (640, 512, 768, 1024), pad=4)

# 5) hojas de bambú (procedural): abanico de hojas lanceoladas (elipses rotadas sobre un tallo)
S = 4
im = Image.new("RGBA", (128 * S, 512 * S), (0, 0, 0, 0))
dr = ImageDraw.Draw(im)
stem_x = 64 * S
dr.line([(stem_x, 512 * S), (stem_x + 6 * S, 30 * S)], fill=(98, 120, 52, 255), width=int(3 * S))
for k in range(22):
    t = .06 + .88 * k / 21
    bx, by = stem_x + 6 * S * t, 512 * S * (1 - t) + 20 * S * t
    side = -1 if k % 2 else 1
    L = rng.uniform(55, 80) * S
    Wd = rng.uniform(9, 13) * S
    lf = Image.new("RGBA", (int(L), int(Wd)), (0, 0, 0, 0))
    g = rng.uniform(.82, 1.12)
    ImageDraw.Draw(lf).ellipse([0, 0, L - 1, Wd - 1], fill=(int(86 * g), int(134 * g), int(46 * g), 255))
    ImageDraw.Draw(lf).line([(2, Wd / 2), (L - 2, Wd / 2)], fill=(int(70 * g), int(108 * g), int(38 * g), 255), width=S)
    ang = rng.uniform(20, 55)
    rot = lf.rotate(ang if side > 0 else 180 - ang, expand=True, resample=Image.BICUBIC)
    ox = int(bx) if side > 0 else int(bx - rot.width)
    oy = int(by - rot.height * .85)
    im.alpha_composite(rot, (max(0, min(im.width - rot.width, ox)), max(0, min(im.height - rot.height, oy))))
bam = np.asarray(im.resize((128, 512), Image.LANCZOS), np.float32) / 255.
paste("bambu_hojas", bam, (768, 512, 896, 1024), keep_aspect=False, pad=2)

# 6) caña de bambú (opaca): verde con nudos
culm = np.zeros((512, 64, 4), np.float32)
yy = np.arange(512)[:, None] / 512.
xx = (np.arange(64)[None, :] + .5) / 64.
shade = .75 + .25 * np.sin(xx * math.pi)
base = np.array([.48, .62, .26])
culm[..., :3] = base[None, None, :] * shade[..., None] * (1 + .05 * np.sin(yy * 70)[..., None])
for ny in range(0, 512, 128):
    for d in range(-3, 4):
        r = ny + 64 + d
        if 0 <= r < 512:
            culm[r, :, :3] *= (.62 + .08 * abs(d))
culm[..., 3] = 1
paste("bambu_cana", culm, (896, 512, 960, 1024), keep_aspect=False, pad=0)

# 7) corteza (tree_small_02, opaca) en franja vertical
bk = np.asarray(Image.open(f"{A}/tree_small_02/textures/tree_small_02_diff_1k.jpg").convert("RGB"), np.float32) / 255.
strip = np.dstack([bk[:, 384:640], np.ones((1024, 256))])
paste("corteza", strip, (960, 512, 1024, 1024), keep_aspect=False, pad=0)

# 8) rellenos opacos para cascos internos (con algo de ruido)
def fill(name, col, box, amp=.18):
    x0, y0, x1, y1 = box
    n = np.asarray(Image.effect_noise((x1 - x0, y1 - y0), 60).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255.
    v = (1 - amp) + amp * 2 * (n - .5) + amp
    atlas[y0:y1, x0:x1, :3] = np.clip(np.array(col)[None, None, :] * v[..., None], 0, 1)
    atlas[y0:y1, x0:x1, 3] = 1
    m = 8
    rects[name] = [(x0 + m) / W, (y0 + m) / W, (x1 - m) / W, (y1 - m) / W]
fill("relleno_hoja", leaf_fill * .55, (0, 768, 128, 896))
fill("relleno_flor", (.93, .70, .78), (128, 768, 256, 896))
fill("relleno_pino", (.16, .26, .12), (256, 768, 384, 896))

# sangrado de color: los texeles transparentes toman el color de sus vecinos opacos (sin halos al filtrar)
rgb, a = atlas[..., :3], atlas[..., 3:]
acc, wacc = rgb * a, a.copy()
for r in (2, 6, 16, 40):
    k = Image.fromarray((np.clip(acc, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))
    kw = Image.fromarray((np.clip(wacc[..., 0], 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))
    kk = np.asarray(k, np.float32) / 255.
    kw = np.asarray(kw, np.float32)[..., None] / 255.
    est = kk / np.maximum(kw, 1e-3)
    sel = (wacc < .5) & (kw > .01)
    acc = np.where(sel, est * 1.0, acc)
    wacc = np.where(sel, 1.0, wacc)
out_rgb = np.where(a > .5, rgb, acc)
final = np.dstack([out_rgb, a[..., 0]])
Image.fromarray((np.clip(final, 0, 1) * 255 + .5).astype(np.uint8), "RGBA").save(OUT)
json.dump(rects, open(OUTJ, "w"), indent=1)
print("ATLAS_OK", len(rects))

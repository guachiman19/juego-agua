# Atlas de texturas del terreno (Poly Haven CC0): color 1024 por capa (con oclusion horneada) y normal+altura 512 por capa.
# Uso: python3 -I build_terrain_atlas.py CARPETA_ASSETS CARPETA_SALIDA
import sys
import numpy as np
from PIL import Image
A, OUT = sys.argv[1], sys.argv[2]
L = [("pasto", "rocky_terrain_02", "1k"), ("arena", "coast_sand_01", "1k"), ("nieve", "snow_02", "1k"),
     ("grava", "gravel_floor_02", "1k"), ("roca", "mossy_rock", "2k"), ("guijarros", "ganges_river_pebbles", "2k")]
DS, NS = 1024, 512
col = np.zeros((DS * len(L), DS, 3), np.uint8); nrm = np.zeros((NS * len(L), NS, 3), np.uint8)
def load(p, size, mode="RGB"):
    return np.asarray(Image.open(p).convert(mode).resize((size, size), Image.LANCZOS), np.float32) / 255.
for i, (name, aid, r) in enumerate(L):
    d = load(f"{A}/{aid}/{aid}_Diffuse_{r}.jpg", DS); ao = load(f"{A}/{aid}/{aid}_AO_{r}.jpg", DS, "L")[..., None]
    d = d * (0.35 + 0.65 * ao)
    col[i * DS:(i + 1) * DS] = np.clip(d * 255 + .5, 0, 255)
    n = load(f"{A}/{aid}/{aid}_nor_gl_{r}.jpg", NS); h = load(f"{A}/{aid}/{aid}_Displacement_{r}.jpg", NS, "L")
    h = (h - h.min()) / max(1e-4, h.max() - h.min())
    nrm[i * NS:(i + 1) * NS, :, 0] = np.clip(n[..., 0] * 255 + .5, 0, 255)
    nrm[i * NS:(i + 1) * NS, :, 1] = np.clip(n[..., 1] * 255 + .5, 0, 255)
    nrm[i * NS:(i + 1) * NS, :, 2] = np.clip(h * 255 + .5, 0, 255)
    print(name, [round(float(x), 4) for x in d.reshape(-1, 3).mean(0)], "(promedio para TER_AVG)")
Image.fromarray(col, "RGB").save(f"{OUT}/terreno_color.webp", quality=82, method=6)
Image.fromarray(nrm, "RGB").save(f"{OUT}/terreno_normal.webp", quality=88, method=6)

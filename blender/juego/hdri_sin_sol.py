import bpy, numpy as np, sys
im = bpy.data.images.load("/home/claude/assets/ninomaru_teien/ninomaru_teien_4k.exr")
im.scale(512, 256)
w, h = im.size
px = np.empty(w*h*4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
lum = px[..., :3] @ np.array([.2126, .7152, .0722], np.float32)
# cielo sin el disco solar: el sol lo pone la luz direccional del juego
sky = lum[int(h*.62):, :]
cap = float(np.percentile(sky, 99.0)) * 1.2
sc = np.minimum(1.0, cap / np.maximum(lum, 1e-6))
px[..., :3] *= sc[..., None]
# irradiancia coseno para normal hacia arriba (fila 0 = abajo en Blender)
v = (np.arange(h) + .5) / h; el = (v - .5) * np.pi
cosw = np.clip(np.sin(el), 0, None) * np.cos(el)            # cos(theta) * dOmega(lat)
L2 = px[..., :3] @ np.array([.2126, .7152, .0722], np.float32)
E_up = float((L2 * cosw[:, None]).sum() / (np.cos(el)[:, None] * np.ones((1, w))).sum() * 4)  # aprox: 2*sum(L cos dw)/ (sum dw) ... ver abajo
# integración explícita: E = sum L*cos(theta)*dw / pi  (radiancia media ponderada)
dw = (np.pi / h) * (2 * np.pi / w) * np.cos(el)
E = float((L2 * (np.clip(np.sin(el), 0, None))[:, None] * dw[:, None]).sum())
Lavg_up = E / np.pi
avg_rgb = (px[..., :3] * ((np.clip(np.sin(el), 0, None)) * dw)[:, None, None]).sum((0, 1)) / np.pi
print("CAP %.2f  Lavg_up(cos-weighted)=%.3f rgb=%s  maxAfter=%.2f" % (cap, Lavg_up, np.round(avg_rgb, 3), float((px[..., :3] @ np.array([.2126, .7152, .0722], np.float32)).max())), flush=True)
im.pixels.foreach_set(px.ravel())
im.filepath_raw = "/home/claude/juego-agua/assets/hdri/jardin_512.hdr"; im.file_format = 'HDR'; im.save()
print("SAVED", flush=True)

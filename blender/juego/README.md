# Gráficas del juego hechas con Blender (v15)

Blender es el taller: aquí se fabrican los modelos y texturas que el juego (Three.js, en el navegador) carga desde `assets/`.
Blender 5.2 LTS (binario oficial), Cycles en CPU. Fuentes CC0 de Poly Haven (descargadas con `ph_dl.py` de la versión de video).

| Script | Qué produce |
|---|---|
| `export_game_assets.py` | `assets/modelos/roca_1..4.glb` (rocas con musgo, 950 triángulos, color/normal/rugosidad horneados desde los originales de 5k-16k), `toro.glb` (linterna de piedra), `helecho_1.glb`, `koi.glb` |
| `build_veg_atlas.py` | atlas de vegetación 1024 RGBA (ramitas con hojas, flores de cerezo procedurales, matas de pasto, frondas, hojas y caña de bambú, corteza, rellenos) |
| `build_vegetation.py` | `pino_1` (conífera), `pino_2` (pino negro japonés podado en nubes), `cerezo_1/2`, `arbusto_1/2` (karikomi), `bambu_1`, `pasto`: tarjetas con recorte alfa + cascos opacos y normales esféricas. Sin imagen embebida: el juego usa un solo `vegetacion.webp` |
| `build_terrain_atlas.py` | `assets/texturas/terreno_color.webp` y `terreno_normal.webp` (6 capas: pasto/musgo, arena, nieve, grava, roca con liquen, guijarros) |
| `hdri_sin_sol.py` | `assets/hdri/jardin_512.hdr` (ninomaru_teien sin el disco solar: el sol lo pone la luz del juego) |

Después de exportar, las texturas de los GLB se pasan a WebP con `npx gltf-transform webp in.glb out.glb --quality 84`.

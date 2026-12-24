# 💧 Nacimiento · Juego de agua 3D

Simulador interactivo de flujos de agua en 3D. Un manantial nace en la cima de una montaña y la corriente cae por gravedad, erosionando el terreno y formando ríos, cascadas, lagos o jardines japoneses en miniatura.

## Jugar

Abrir `index.html` en cualquier navegador moderno. Sin dependencias de build. El nivel, los modelos y las texturas necesitan un servidor web (por ejemplo `python -m http.server`).

## Nivel 1 · El molino dormido (v16, rama `nivel-1`)

Abre la compuerta, cava un canal hasta la noria y lleva el agua que sube la rueda a tres jardines secos. Se entra con el botón "Jugar nivel 1" o con `?nivel=1`. Arrastra para cavar; con el botón derecho o dos dedos giras la vista. La noria y la compuerta están modeladas en 3D Builds.

## Jardín 8-bit

Versión retro del jardín japonés en `8bit/`: toca el agua de arriba para lanzar barquitos de papel que bajan por 27 rutas de arroyos, cascadas, puentes, túnel, tobogán de bambú y remolino hasta los estanques. Compuertas tocables, pala para cavar canales, modo noche con farolillos, música chiptune y misiones. Staging: https://guachiman19.github.io/juego-agua/8bit/

## Gráficas hechas en Blender (v15, rama `graficos-blender`)

Modelos y texturas fabricados en Blender (`blender/juego/`) y cargados por el juego desde `assets/`: rocas con musgo horneadas, linterna de piedra (tōrō), pinos, cerezos en flor, arbustos podados, helechos, bambú, matas de pasto y carpas koi; terreno con texturas reales (pasto y musgo, arena, nieve, grava rastrillada con surcos, roca con liquen, guijarros en el lecho del río) y luz ambiental de un jardín japonés (HDRI). Casilla "Gráficas Blender" en el panel (o `?graficos=clasico`) para comparar con el aspecto anterior. Prueba: https://raw.githack.com/guachiman19/juego-agua/graficos-blender/index.html

## Características

- Simulación de agua en tiempo real (modelo de tuberías / shallow water) sobre malla de 256x256
- Erosión hidráulica: el agua transporta sedimento y transforma la montaña en valles y mesetas
- Herramientas de esculpido: elevar, excavar, aplanar (mesetas), suavizar
- Manantiales colocables con caudal ajustable
- Objetos que alteran el flujo: rocas (desvían la corriente), pinos, cerezos, faroles de piedra
- 3 escenarios: Montaña, Valle y Jardín zen
- Zoom continuo desde vista aérea hasta microambientes (arroyos y jardines diminutos)
- Lluvia, sonido de agua procedural, espuma en cascadas, nieve en cumbres

## Controles

- Clic izquierdo: aplicar herramienta seleccionada
- Clic derecho: orbitar cámara
- Rueda: zoom
- Shift + arrastrar: desplazar
- Doble clic: centrar y acercar

## Stack

Three.js r186 (módulo ES desde jsDelivr), JavaScript vanilla, un solo archivo. Sin backend. Agua con mapa de normales procedural, cascadas con vetas y bruma, y modo opcional "Luz física (beta)" (`?color=fisico`).

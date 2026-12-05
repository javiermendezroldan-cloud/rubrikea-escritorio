# Versiones del programa de escritorio

## 1.0.3 · 05-12-2026

- La versión se ve siempre en la barra de la ventana («Rubrikea · versión 1.0.3»).
- «Buscar actualizaciones…» también en el menú Ayuda, además del menú Rubrikea.
- En Windows, el menú se ve siempre (antes solo aparecía al pulsar Alt).
- Probado en un Mac con una copia empaquetada como 1.0.1: avisa «Hay una versión nueva de Rubrikea».

## 1.0.2 · 05-12-2026

- Arreglo: la 1.0.1 no arrancaba (ni en Mac ni en Windows) y salía «A JavaScript error occurred in the main process».
  Leía unos datos de configuración que desaparecen al empaquetar la app. Ahora van escritos en el propio programa.
- Nueva prueba automática para que no vuelva a pasar. La app empaquetada se ha abierto en un Mac con chip Apple antes
  de publicar: llega a «Entrar en Rubrikea».

## 1.0.1 · 04-12-2026

- Mac: la app va con firma básica (sin cuenta de Apple) y sin protección reforzada. Sin esa firma, los Mac con chip Apple
  decían «está dañado» y no la dejaban abrir; ahora sale el aviso normal de app de internet con «Abrir igualmente».
- Los instaladores de Mac se fabrican en las máquinas Intel de GitHub (las de chip Apple no tenían hueco).

## 1.0.0 · 04-12-2026

- Primera versión: Rubrikea en su ventana, entrada con Google por el navegador, menú en español, pantalla sin conexión y aviso de versiones nuevas.

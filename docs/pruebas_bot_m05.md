# Pruebas con bot: Rastro Axion II, rescate de la cápsula (27-12-2026)

Céfiro sin mejoras, bot inmortal. **Pasivo:** acompaña al Obregon sin disparar, sin vants. **Activo:** cañones, misiles y 1 vant.
Datos de 20 partidas por modo (sin navegador) en `pruebas_bot_m05_datos.md`.

## Resultado
El Obregon **no sobrevive en ningún modo** (0 de 20 cada uno). No se ha subido la dificultad.

## En Chrome (una partida por modo, ventana 768×695, x3)
| Modo | Llega a la cápsula | Casco al llegar | Resultado | Bajas |
|---|---|---|---|---|
| Pasivo | 0:54 | 5 % | destruido a los 0:56 | 34 |
| Activo | 0:43 | 43 % | destruido a los 0:52 | 20 |

Sin errores en la consola (comprobado en la partida pasiva).

## Lectura
- El activo llega mejor que el pasivo (media 52 % frente a 34 %), pero los dos caen pocos segundos después de empezar el minuto de recogida.
- En 6 partidas medidas, los proyectiles hacen unas 3/4 partes del daño (≈2200–2700 de 3200) y los choques el resto.
- El pasivo ayuda sin querer: es inmortal y los Strains que chocan con él mueren.
- El bot juega bastante peor que una persona (no esquiva, no elige bien el blanco, no usa el boost ni el escaneo).

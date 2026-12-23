# Pruebas con bot: misión 3, escolta del Obregon (22-12-2026)

Solo desarrollo. Tablas completas en `pruebas_bot_m03_datos.md`; cómo repetirlo en `dev/README.md`.
10 partidas por caso, naves Vigía y Lanza, dificultad normal, sin mejoras. No se ha tocado el balance.

## Respuesta corta
- **El Obregon no sobrevive sí o sí.** Cayó en las 40 partidas de combate.
- **Pasivo** (0 de 20 ganadas): correcto, el nivel no se gana sin disparar.
- **Activo** (0 de 20 ganadas): el bot no lo salva. Lo habitual es perderlo en el **tramo 2, oleada 4**, hacia el minuto 3;
  en 4 de 20 aguanta hasta el tramo 3.
- **No hay una diferencia clara entre activo y pasivo** en este bot: llega a la estación Alfa con ~68 % en ambos casos
  y a Beta con ~32 % (activo) frente a 23–28 % (pasivo).

## Cuánto vale este resultado
El bot activo juega bastante peor que una persona: apunta regular, no usa el escaneo ni busca botiquines y no elige
bien a quién defender. Que él pierda **no demuestra** que el nivel sea demasiado difícil para un jugador hábil.
El pasivo, además, parte con ayuda: es inmortal, así que los enemigos que chocan con él mueren, y sus bajas
(59–78 en las partidas medidas) superan a las del activo (46–48, antes de corregir su puntería).

## Tiempos de vuelo (modo ruta, Vigía)
| Tramo | Tiempo |
|---|---|
| Salida → Obregon | 28 s |
| Obregon → Alfa | 37 s |
| Alfa → Beta | 38 s |
| Beta → Gamma | 32 s |
| Regreso y salida | ~40 s |
| Misión completa sin combate | 4:24 |

Todos los diálogos suenan enteros y en orden. La introducción termina (0:21) antes de llegar al Obregon (0:28).
Para ello la salida pasó de (1200, 10800) a (11400, 10900): es el único cambio en el juego.

## Hallazgos
1. **Los parásitos pegados bloquean las estaciones.** Cuentan como hostiles cercanos y los cañones y misiles no les dan.
   Se sueltan con impulso, boost, salto o escudo, pero el objetivo solo dice «Destruye a los hostiles cercanos».
2. **Giovanni cae casi siempre** (34 de 40, casi todas en el tramo 2, oleadas 3–4). Liza no cae nunca.
3. En pasivo, a veces quedan rezagados que las escoltas no matan y el Obregon no puede seguir (7 paradas).
   El bot los retiraba a los 30 s para poder medir los tramos siguientes.

## Posibles cambios (ninguno aplicado)
- Primero, jugar el nivel a mano en modo activo y anotar el casco al llegar a cada estación, para comparar.
- Parásitos: no contarlos en la condición de «zona despejada», o avisar «usa el impulso para soltarlos».
- Si una persona también sufre en el tramo 2: aligerar las oleadas 3–4 de `m03b`, subir `stopHeal` (hoy 25 %)
  o el casco del Obregon (hoy 1800). Cambiar una cosa cada vez y repetir el bot: el pasivo debe seguir perdiendo.
- Mejorar el bot activo (prioridades y puntería) antes de usarlo para balancear.

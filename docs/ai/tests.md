# Pruebas (`tests/`)
Sin navegador: `node tests/run_all.js` (cada `faseN.test.js` carga los scripts de `index.html` salvo dibujo/entrada y simula partidas).
- Ejecútalas solo cuando se pida verificar o tras cambios de lógica; no ejecutes el juego.
- `fase1_2` nave/mundo · `fase3` sistemas jugador · `fase4` enemigos/oleadas · `fase5` hangar/guardado · `fase6` misiones (revisa que todos los pasos/diálogos/POIs existan).
- Lee solo el test de la fase afectada.

## Fases 7–10
`fase7` nodrizas, legionarios y misiones del Acto II · `fase8` jefes (Leviatán, Behemot, misiones 6/9/11, dibujo con contexto falso) · `fase9` Asil, oscuridad, Progenitoras, hielo y misiones D3/10/12–17, créditos y Supervivencia · `fase10` sonido, herramientas `?dev`, dificultad, campaña completa, guardado y rendimiento.
- `ui.test.js`: iconos (que cada arma, nave, sistema, mejora y vant de los datos tenga el suyo) y todas las pantallas, pestañas y HUD en 800×360 (también táctil), 1024×600, 1280×720 y 1920×1080: nada fuera de la pantalla, solapado, cortado ni encimado.
- `faros.test.js`: Cirial, Arpón y Réplica (nivel 8). El guion de la misión está en `fase7`.
- `node tests/balance.js [segundos] [repeticiones]`: bot de balance (informe, no es una prueba).
- Para saltarse las dependencias entre misiones en una prueba: `progress.completeMission(id)` en orden (la lista de `G.data.campaign` es la cadena).

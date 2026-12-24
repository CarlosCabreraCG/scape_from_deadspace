# Herramientas de desarrollo (NO publicar)

Al subir el juego a una plataforma, envía solo `index.html`, `css/` y `js/`. Deja fuera `dev/`, `tests/` y `docs/`.

- `node dev/run_bot.js [n]`: el bot juega la misión 3 (modos ruta, activo y pasivo) y guarda `docs/pruebas_bot_m03_datos.md`.
- `node dev/run_bot.js --html` y abrir `dev/bot.html?modo=pasivo&nave=vigia&vel=4`: ver al bot (no toca la partida guardada).

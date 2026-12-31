# Módulo: jefes (`js/bosses/`, `js/data/bosses.js`)
Alcance: Leviatán, Behemot y todo lo que sea "jefe con partes destruibles". **No tocar** enemigos normales ni misiones sin preguntar.

| Archivo | Contenido |
|---|---|
| `js/bosses/bossbase.js` | `G.Boss`: `init`, `update` (fases, núcleos, movimiento), `attackLeviatan`, `attackBehemot`, `draw` (avisos); habilidad `bossFx` |
| `js/bosses/shapes.js` | Formas: `leviatan`, `behemot`, `placa`, `nucleo` |
| `js/data/bosses.js` | Cuerpos (`leviatan`, `behemot`), partes (placas, núcleos, torretas) y su configuración `def.boss` |

## Cómo funciona
- El **cuerpo** es un `G.Enemy` con `ai: 'boss'`, `noHit` (campo `e.ghost`: los proyectiles lo atraviesan) y `def.boss`. Sus **partes** son enemigos normales pegados (`parent`, `offX/offY`, ver enemigos): `role` = `plate` | `core` | `turret`. `Game.spawnEnemy` llama a `G.Boss.init`.
- **Caparazón** (`role: 'shell'`, `def.boss.shell.count`): rocas alrededor de cada núcleo; `core.shells` + `G.Boss.covered` (lo consultan proyectiles, rayo y enlace) impiden que un impacto se cuele. Los **misiles lo atraviesan** (`missileThrough` en `caparazon`; también ignoran el cuerpo `ghost`: ni chocan ni lo eligen como objetivo) y llegan al núcleo, que sigue sujeto a su `coreRule`. El jugador vuela por encima del jefe (todas las partes son `noContact` y la nave se dibuja después).
- **Anillos** (`role: 'orbit'`, `def.boss.orbit = { type, regen, layers: [{ count, dist, spin }] }`, Leviatán): dos capas de `rocaLeviatan` que giran en sentidos opuestos alrededor de todo el cuerpo; cada roca rota vuelve a los `regen` s (`G.Boss.updateOrbit`). Los misiles las atraviesan. Se crean en el primer paso, así que `bossOpts: { orbit: null }` los quita (nivel 6, contrarreloj).
- **Ejército** (`def.boss.army = { every, first, max, units }`, Leviatán): Strains y Strains de élite en dos columnas desde sus costados (`bs.army`), sin créditos; caen con el jefe. No actúa con `passive`.
- La vida del jefe (`e.hp/maxHp`, la que lee la barra de `HUD.bossBar` por `tag`) es la **suma de sus núcleos**. Sin núcleos vivos, el jefe cae y arrastra a sus partes y crías.
- Reglas del núcleo (`coreRule`): `window` (Leviatán: abierto 4 s cada 12 s; cada placa viva reduce un 11 % el daño, mínimo ×0,35) y `plates` (Behemot: protegido mientras viva una placa suya; las placas vuelven a los 20 s si su núcleo sigue vivo).
- Fases por vida de los núcleos (`phases: [0.6, 0.25]`): 2 = Vórtices, 3 = enfurecido ×1,5 y pulso disruptor.
- Ajustes de misión: `spawn` con `bossOpts: { passive }` (nivel 6).
- Campos de `G.Enemy` que usan los jefes: `bs`, `bsOpts`, `immune`, `open`, `damageMult`, `ghost` (declarados en el constructor por rendimiento).

## Misiones que los usan
`m06` (paso `boss` con `time`: contrarreloj; oleadas continuas `waveSets.m06` y compañeros `G.data.m06Escorts`), `m09` (cerco `m09cerco` → 2 Leviatanes con oleadas sin fin `m09uno`/`m09dos` y visita de Asil → contraataque `m09final`), `m11` (Behemot + Réplica).
Los jefes **no** van en `G.data.enemyOrder` (lo usan el selector de pruebas y la prueba de rendimiento): el códice usa `G.data.codexOrder`.

## Fase 9
Progenitoras (Alfa, Beta) y Corazón Oscuro usan `kind: 'progenitora'` (ataques opcionales según su cfg). Extras de cfg: `hatch`, `stalkers`, `absorb`; partes con `phase`, `regen`, `untilPhase`.

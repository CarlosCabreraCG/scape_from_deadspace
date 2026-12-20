# Módulo: jefes (`js/bosses/`, `js/data/bosses.js`)
Alcance: Leviatán, Behemot y todo lo que sea "jefe con partes destruibles". **No tocar** enemigos normales ni misiones sin preguntar.

| Archivo | Contenido |
|---|---|
| `js/bosses/bossbase.js` | `G.Boss`: `init`, `update` (fases, núcleos, movimiento), `attackLeviatan`, `attackBehemot`, `draw` (avisos); habilidad `bossFx` |
| `js/bosses/shapes.js` | Formas: `leviatan`, `behemot`, `placa`, `nucleo` |
| `js/data/bosses.js` | Cuerpos (`leviatan`, `behemot`), partes (placas, núcleos, torretas) y su configuración `def.boss` |

## Cómo funciona
- El **cuerpo** es un `G.Enemy` con `ai: 'boss'`, `noHit` (campo `e.ghost`: los proyectiles lo atraviesan) y `def.boss`. Sus **partes** son enemigos normales pegados (`parent`, `offX/offY`, ver enemigos): `role` = `plate` | `core` | `turret`. `Game.spawnEnemy` llama a `G.Boss.init`.
- La vida del jefe (`e.hp/maxHp`, la que lee la barra de `HUD.bossBar` por `tag`) es la **suma de sus núcleos**. Sin núcleos vivos, el jefe cae y arrastra a sus partes y crías.
- Reglas del núcleo (`coreRule`): `window` (Leviatán: abierto 4 s cada 12 s; cada placa viva reduce un 11 % el daño, mínimo ×0,35) y `plates` (Behemot: protegido mientras viva una placa suya; las placas vuelven a los 20 s si su núcleo sigue vivo).
- Fases por vida de los núcleos (`phases: [0.6, 0.25]`): 2 = Vórtices, 3 = enfurecido ×1,5 y pulso disruptor.
- Ajustes de misión: `spawn` con `bossOpts: { passive, torpedoOnly }` (nivel 6).
- Campos de `G.Enemy` que usan los jefes: `bs`, `bsOpts`, `immune`, `open`, `damageMult`, `ghost` (declarados en el constructor por rendimiento).

## Misiones que los usan
`m06` (Torpedo de Túnel: paso `torpedoRun`, aliado `torpedo`), `m09` (2 Leviatanes + Asil guionizada, paso `waitBoss`), `m11` (Behemot + Réplica).
Los jefes **no** van en `G.data.enemyOrder` (lo usan el selector de pruebas y la prueba de rendimiento): el códice usa `G.data.codexOrder`.

## Fase 9
Progenitoras (Alfa, Beta) y Corazón Oscuro usan `kind: 'progenitora'` (ataques opcionales según su cfg). Extras de cfg: `hatch`, `stalkers`, `absorb`, `finalTorpedo`; partes con `phase`, `regen`, `untilPhase`.

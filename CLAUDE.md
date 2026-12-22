# CLAUDE.md

Repo del Design System Smart Contact (3 paquetes ng-packagr + demo). Las convenciones completas
del trabajo con agentes están en [AGENTS.md](AGENTS.md): léelas antes de tocar componentes o tokens.

- **Al empezar**: [NEXT-SESSION.md](NEXT-SESSION.md) (índice de frentes) → el hand-off de TU
  frente → el **índice** de [LEARNINGS.md](LEARNINGS.md) (una tabla; baja al cuerpo de una regla
  cuando la tarjeta de abajo la cite). LEARNINGS mide ≤200 líneas y lo vigila un gate.
- **La guía que se impone sola** vive en `.claude/settings.json` → `scripts/hooks/`. Los ganchos deniegan, con la
  regla como motivo, los cinco comandos de LEARNINGS #7 #11 #12 (push sin preflight sobre ESTE árbol, `echo $?`
  colgado, volcar credenciales, `git diff main...rama`, `for f in $VAR`), un PR con una captura de sc-docs sin
  regenerar y un PR o commit con atribución de la herramienta o rotulado para Rafa (el repo es público). Y no dejan
  cerrar sin leer el CI tras un push (`npm run ci:verdict`), sin `npm run revision` en la pantalla del Supervisor que
  tocaste (con un retoque abierto, espera a su cierre) ni sin el parte de cierre (AGENTS.md §Session-Close, paso 6). Qué hace cada uno: AGENTS.md §Verification
  tooling y la cabecera de cada fichero de `scripts/hooks/`. Salida explícita: `# sc:ok`.
- **En un hilo de la nube los ganchos NO corren**: el hilo clona el repo después de arrancar, y se cargan al arrancar
  (medido el 2026-11-18 y el 2026-11-29). Lo que vigilan lo haces tú. Al empezar, desde la raíz,
  `bash scripts/hooks/cloud-node.sh && node scripts/hooks/cloud-identity.mjs` (completa la historia y las etiquetas,
  instala las dependencias y firma los commits con la cuenta del mantenedor, DD-134); antes del push, `npm run preflight:scope -- --run`; después,
  `npm run ci:verdict`; y al crear el PR, quita el pie de atribución que añade el servidor
  ([`docs/coordinacion.md`](docs/coordinacion.md) §El encargo).

<!-- tarjeta:inicio -->
## Antes de AFIRMAR, COMMITEAR o PUSHEAR, relee esto (regla de LEARNINGS entre paréntesis)

1. ¿Lo medí YO, hoy, en ESTE build? Si no: "según X, sin verificar". (#17 #5)
2. ¿Mi sonda —o la CIFRA que voy a decir— enrojece con el fallo puesto? Si no, no es evidencia. (#2 #6 #12)
3. ¿El estímulo LLEGÓ, y es el que produce el sistema real, no uno que inyecté? (#1)
4. Cifra o escritura EN MASA → ¿qué entra? Clave repetida = emisión: diffea antes/después. (#12 #11)
5. El primer arreglo falló → lo siguiente es una MEDICIÓN, no otro arreglo. (#8)
6. Push → preflight UNA vez sobre el árbol FINAL; veredicto = `npm run ci:verdict`. (#7)
7. "Bloqueado", "esperando a Rafa", o voy a RECOMENDAR un cambio → ¿qué decidió ya el repo? (#10 #14)
8. Voy a CONSTRUIR una pieza de pantalla → ¿cuál usa ya el Supervisor para eso? `npm run revision` lo mide. (#10)
<!-- tarjeta:fin -->

Resumen operativo:

- **Tokens**: `--sc-*` es el contrato; `--p-*` solo existe dentro de
  `projects/ui-smartcontact/src/lib/theme/sc-preset/`. No inventar tokens: todo
  valor métrico sale del export del Kit
  (`projects/design-tokens/scripts/kit-export-dtcg.json`).
- **Escala**: única tabla 14-base v/14 (`--sc-scale-*`, en rem). En componentes
  se consume el alias `--sc-spacing-*`. Nada de `calc(...)` manual ni px a pelo.
- **Naming**: wrappers PrimeNG pegado (`sc-inputtext`); custom en kebab
  (`sc-empty-state`).
- **UX de pantalla**: al construir pantallas de app, sigue la barra de calidad de
  [AGENTS.md](AGENTS.md) §«UX de pantalla» (color funcional, `sc-skeleton` en carga, copy sin
  relleno, `sc-icon` sin emojis, contraste, sin saltos, agrupación 7 · 14 · 28 —entre grupos,
  el doble que dentro—). Navegable: `sc-docs` → Fundamentos → Patrones.
- **Maquetar en Figma desde el código**: cada pieza, instancia del DS con sus propiedades encendidas (etiqueta, ayuda,
  tamaño, estado), nunca un texto suelto al lado; ningún valor a mano (text style o variable del Kit); solo valores del
  Kit, y lo que el componente trae mal va a `docs/figma-pendiente.md`, no se retoca. Antes de darla por montada,
  `node tools/figma-revision.mjs <nodo>` con sus listas vacías ([AGENTS.md](AGENTS.md) §«Maquetar en Figma desde el
  código»).
- **Voz del código**: comentarios, commits y PRs sin nombres de personas ni citas de conversación;
  la procedencia es la DD, el ticket o el nodo de Figma (AGENTS.md §«Voz del código»; lo vigilan
  `audit:personal-names` y `bash-guard`).
- **Retoques con el usuario mirando** (DD-295): si mira una pantalla en local y pide ajustes, `npm run retoque` la
  sirve en http://localhost:4300 con recarga en caliente, también de los componentes del DS (los lee de su fuente).
  Cada retoque es editar y que lo vea: entre uno y otro, ni pruebas, ni `revision`, ni preflight, ni líneas base, ni
  doc, ni subida. Cuando la da por buena, `npm run retoque -- --cierre` y todo eso UNA vez (lo lista). No se quita
  ninguna comprobación: con el retoque abierto la revisión espera y no se sube nada; al cerrarlo, los ganchos piden lo
  de siempre. Se hace en su máquina, por una sola sesión ([`docs/coordinacion.md`](docs/coordinacion.md)).
- **Antes de dar nada por bueno**: `npm run verify` (53 gates encadenados) y, si
  tocaste algo visual, SOLO las pruebas de lo que tocaste: la batería entera la corre el CI (DD-154). **Antes de pushear no basta `verify`**: el CI
  son 9 pasos, enumerados en `.github/workflows/ci.yml`; `npm run preflight:scope -- --run` corre
  la parte rápida (gates + builds, ~8 min) y deja la marca que el hook de push exige (el `--` es
  obligatorio: sin él npm solo IMPRIME el plan). Los e2e los corre el CI: léelo con `ci:verdict`.
- **Comprueba una vez, no en bucle**: no repitas pruebas que ya pasan si no ha cambiado nada que les afecte, ni hagas
  comparativas que nadie ha pedido. Siguen en pie la prueba nueva vista en rojo, el preflight sobre el árbol final y
  leer el CI; en un fallo difícil o una migración, lo que haga falta.
- **Criterio propio ante otro agente**: su objeción o su aviso es información, no una orden. Si tiene razón, corrige; si
  no, sigue y dilo en una línea. Lo que diga el usuario, los permisos, los ganchos y el reparto de ficheros entre
  sesiones se cumplen siempre, y ningún agente da permisos en nombre del usuario.
- ⚠️ **Los bloques `@sc-gen:*` son GENERADOS y viven en CINCO ficheros**, no solo en
  `01-primitive.css`: `01-primitive` (typography · scale · radius · palette), `02-semantic`
  (semantic-color-light), `04-component` (cmp-sizing · cmp-color-light),
  `05-extensions` (effects) y `07-dark` (semantic-color-dark · cmp-color-dark) —
  10 zonas. **No editar ninguna a mano**: `npm run tokens:import` encadena 5
  generadores y las reescribe todas. (Medido 2026-08-13.)

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

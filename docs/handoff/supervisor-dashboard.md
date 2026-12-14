# Frente · Supervisor Dashboard — hand-off

> **Volátil.** Lo reescribe la sesión que trabaja ESTE frente, y **solo este fichero**.
> No toques los hand-offs de otros frentes.
>
> ⚠️ Un hand-off es una **pista, no un hecho**. Confirma antes de construir encima.

## ✅ 2026-12-14 · El bento no se sale con la ventana baja, y el reloj se abre desde la línea de estado (DD-283)

> **Sello:** rama `claude/simulador-arreglos`, sobre `origin/main` `3f65a377` (#719). Los tramos del 2026-09-14 (el Monitor en su rama) y del 2026-09-15 (cambios del DS aceptados) quedan en git.

**Qué cambia.** Con la ventana baja (1440×700), la cifra de «Conversaciones en curso» y el anillo de «Agentes disponibles»
se salían de su tarjeta: la caja partida en cuatro encogía sus filas hasta 0. Ahora ninguna fila de la rejilla baja de lo
que miden sus widgets pequeños (`minmax(auto, 1fr)`); si no cabe, la página hace scroll y una tercera fila de alto 0 deja el
aire de abajo. El mando del reloj ya no está en la barra de arriba: lo abre la línea de estado del Dashboard («Mundo
simulado, actualizado a las…», con la insignia en aviso si no es la hora de verdad) como banda bajo la cabecera.

**Dónde mirar.** La rejilla en `dashboard-page.component.scss` (§Rejilla); la prueba que lo mide, «con la ventana baja y el
mando abierto…» en `e2e/supervisor/simulador-centralita.spec.ts` (en rojo con la rejilla de antes).

**Siguiente.** Conversaciones escribe «Hoy» y «Ayer» según el día de verdad, no el del mundo: con el reloj en otro día, la
tabla no dice «hoy» a lo que el mundo ha atendido hoy.

## ✅ 2026-12-13 · El Dashboard lee de una centralita simulada (DD-283)

> **Sello:** en `main` con #719 (squash `3f65a377`).

**Qué cambia.** Con el mundo encendido (por defecto en un navegador de persona; en uno automático solo con `?simulador=1`),
`DashboardStore` no aplica el ruido de `live-tick.ts`: `data/simulacion.ts` traduce cada widget a lo que dice el mundo
(`SimuladorService.foto()`), y el detalle de en espera y en curso sale de sus contactos. El panel de grupos suma «Fuera de
horario» (`outOfHours`, de dos en dos con las otras tres causas). La hora de «actualizado a las» es la del mundo. Campañas,
igual que antes.

**Dónde mirar.** Motor puro en `features/simulador/centralita.core.mjs` (+ `.d.mts`, pruebas en
`scripts/__tests__/centralita.test.mjs`); reloj en `reloj-simulado.ts`; el mundo del Supervisor en `simulador.service.ts`;
el mando (`mando-simulacion.component.ts`), que abre la línea de estado del Dashboard como banda bajo la cabecera; Conversaciones en
`conversaciones-del-mundo.ts`. e2e: `simulador-centralita.spec.ts`.

**Siguiente.** El estado del agente en el Dashboard sigue siendo el de Administración (DD-139): falta decidir si un agente
disponible que está hablando se enseña «en conversación». Y cada pestaña lee sus almacenes al abrir: un cambio en otra
pestaña no llega hasta recargar.

## ✅ 2026-10-05 · El panel de agentes del Monitor se lleva el foco, y Escape lo cierra (DD-168, actualización)

> **Sello:** rama `areses/sweet-fermat-r9cxzw`, sobre `origin/main` `5f27ad84` (#339), en el PR de los lotes 5 a 9.

**Qué cambia.** El panel rápido que abre «Agentes» en el widget «Grupos» es un `sc-drawer` modal, y el cajón ahora se
anuncia como diálogo con su título («Agentes · <grupo>»), lleva el foco a su primer control al abrirse y lo devuelve a
«Agentes» al cerrarse. Antes el foco se quedaba fuera, PrimeNG lo pintaba como `complementary` y Escape no cerraba sin
tabular antes. Lo vigila `cajon-foco.spec.ts`, junto a `panel-agentes-monitor.spec.ts`.

## ✅ 2026-10-01 · Cada agente enseña en el Dashboard el estado que tiene en Administración

> **Sello: rama `areses/kind-liskov-9cae8c`, sobre `origin/main` HEAD `d1f846ed` (con #295 fundido encima: su DD-138
> llegó antes, así que esta es la DD-139).**

**Qué pasaba** (medido por id, ejecutando los dos ficheros): de los 10 agentes de la demo, 6 (ids 5 a 10) salían en un
estado en el Dashboard y en otro en Administración › Agentes. El Dashboard llevaba su propia lista a mano
(`DEMO_AGENT_PRESENCE`, DD-127) y Administración la suya en las semillas, con un vocabulario más rico.

**Qué hay** (DD-139). La fuente es el almacén de agentes, el que pinta el listado. El Dashboard lo lee por id con una
correspondencia fija, `PRESENCIA_EN_DASHBOARD` (`data/presencia.ts`): Disponible; todo lo conectado que no lo está
(No disponible, sus motivos, Administrativo y Post-conversando) es En pausa; Desconectado. Lo lee al pintar
(`DashboardStore.monitors`), también sobre lo que el navegador ya guardó (`conPresencia`), sin subir la versión de
ningún almacén. Los agentes de la demo son los ids 1 a 10 (`DEMO_AGENTS`). `buildWidget` y `detailRows` piden el estado
como parámetro obligatorio, y el asistente y el detalle lo reciben de la página (`[estadoDe]`). Las cifras pasan a las de
Administración: 5 disponibles, 3 en pausa y 2 desconectados («5 de 8 conectados»).

**Medido.** `e2e/supervisor/estado-agentes.spec.ts`, con tres casos sobre lo pintado en las dos pantallas (los datos de
fábrica, un monitor guardado con todos desconectados y un cambio en la ficha), en rojo contra `main` y en verde con el
cambio. ⚠️ La primera versión del caso de la ficha salía en rojo sin probar nada: el guardado llega 400 ms después del
clic y la prueba se iba antes, con el botón ya apagado (cargando). Ahora espera al aviso de guardado y comprueba que el
listado ya enseña el estado nuevo. La prueba de DD-129 lee sus cifras de la tabla del primer monitor en vez de fijar 9 y 5.
La suite entera del Supervisor, 413 de 414: el que cayó es el selector de columnas del listado de agentes
(`column-selector-order.spec.ts:49`, «Element is not visible» al pulsar con el desplegable abriéndose), que este cambio
no toca y que pasó 9 de 9 corrido solo. Cerrado: lo arregló #299, y la prueba se borró en #325 con el selector nuevo (DD-162).

## ✅ 2026-09-28 · El detalle de una cifra ya no corta el tiempo por la derecha

> **Sello: rama `areses/magical-vaughan-5cf689`, sobre `origin/main` HEAD `ad014f26`.**

**Qué pasaba** (medido en producción a 1440, claro y oscuro): el panel «En curso (23)» medía los 20rem de PrimeNG y
la tabla 300 px en una caja de 287,5; el contenedor recortaba los 12,5 de más y el tiempo se leía «9:1». Lo empujaba
la segunda línea de cada conversación («Cliente #56705 · Atención al cliente», 200 px sin partir): el nombre ya
llevaba `contain: inline-size` (#263), esa línea no.

**Qué hay.** `contain: inline-size` sube a `.detail__main` (ninguna de las dos líneas pide ancho), la segunda línea
lleva el entero en el `title` (DD-124) y el panel mide `var(--sc-spacing-25)` (350 px). Hacen falta las dos piezas,
medido quitando cada una: solo el `contain` recorta 7 líneas con los datos de siempre; solo el ancho deja la tabla en
673 px con `?datos=tortura`. Con las dos, los seis detalles del primer monitor caben a 1440 sin recortar nada (y «En
curso», también a 375), y con tortura recortan con «…» las 46 líneas, todas con su `title`. Lo vigila un caso nuevo de
`e2e/supervisor/dashboard.spec.ts` (demo y tortura), visto en rojo contra producción (12 y 386 px de más).

## ✅ 2026-09-15 · La tarjeta de widget pasa a ser un sc-panel

> **Sello: rama `arebury/dashboard-widget-card-panel` (caja `bladderwrack`), sobre `origin/main` HEAD `8238ff7`
> (#186 cabecera propia y aviso de sc-panel, #187 `fill` que no se ensancha).**
> Local: `npm run ng -- serve supervisor --port 4311` → `http://localhost:4311/dashboard` (tras `build:design-tokens`
> y `build:components`: el servidor no vigila `dist/`).

**Qué hay.** `widget-card` es un `sc-panel` con `fill`, `severity` (borde de alerta), `<ng-template #header let-titleId>`
(h2 con `[id]="titleId"`, línea de entidades y `cdkDragHandle`) y el ⋮ en `#icons`. Fuera el marco, el borde y los
rellenos propios. Sin `toggleable`: `p-panel` pondría el mismo id en su botón de colapsar y en el título.

**Medido** con `e2e/supervisor/dashboard.spec.ts` (6/6) y la sonda `v4` (`sondas/v4.mjs` + `v4-resumen.mjs`, antes,
después y con tres fallos fabricados, los tres en rojo) a 1440/1024/768/390: ningún título cortado, asa y ⋮ bien,
3 alertas con borde de rol, la región del cuerpo la nombra el h2 (id único), y el chip del filtro no mueve la cabecera
(59,5 px con y sin chip). Lo que cambia a la vista son los rellenos del panel: el cuerpo baja 7 px, el ⋮ se separa
7 px más del borde, y el cuerpo va 1,75 px más adentro que el título (cabecera 14, cuerpo 15,75: tokens del panel).

⚠️ La primera versión daba 271 px de scroll lateral a 390: el cuerpo de `p-panel` es una rejilla con la columna en
`auto` y la tabla de agentes lo ensanchaba. Lo arregló hind en `sc-panel` (#187); si una pieza nueva del Dashboard
se sale de su tarjeta, mira primero si su contenedor es `grid` o `flex` sin `minmax(0, …)` / `min-width: 0`.

## SIGUIENTE

1. **ESPERANDO A RAFA** (no se pregunta, él lo saca):
   - Umbrales: paso «Avisar cuando» en el asistente y objetivo visible en el widget (hoy fijos en `data/alerts.ts`).
   - Plantillas + «Restablecer» por monitor (en vez de «volver a la demo»).

**Trampas del frente:**
- ⚠️ El estado de un agente no se escribe en el Dashboard: sale del almacén de agentes (DD-139). Un widget nuevo que
  cuente agentes recibe `estadoDe` y se relee en `conPresencia`; una cifra de agentes escrita a mano vuelve a separar
  las dos pantallas.
- ⚠️ Los grupos, igual (DD-168): el widget guarda sus nombres, `DEMO_GROUPS` (`data/demo-entities.ts`) lleva cada
  nombre a su id y `GroupsStore` al grupo de hoy, así que un grupo renombrado en Administración se sigue encontrando. Un
  widget nuevo que nombre grupos pasa por esa tabla; buscar un grupo por su nombre se pierde al renombrarlo.
- ⚠️ Una prueba de scroll lateral mide `main#main-content`, no `documentElement` (el scroll de la app vive ahí).
- ⚠️ El foco de un panel lateral lo lleva y lo devuelve `sc-drawer` modal (DD-168, actualización): un panel nuevo sobre
  el cajón no lo repite a mano, o se pelearán al cerrar.
- ⚠️ `lint` y `usage:check` a mano antes del `preflight`: a #184 le costó tres vueltas.
- ⚠️ Un `output` llamado `select` choca con el evento nativo; por eso las pestañas avisan con `activate`.
- ⚠️ En una celda de `sc-datatable` (tabla automática), `min-width: 0` y `overflow: hidden` no bastan: un texto
  `nowrap` sigue pidiendo su ancho entero a la columna. Lo corta `contain: inline-size` en el bloque del texto.
- ⚠️ Las sondas de `~/Documents/Claude/2026-09 dashboard monitor/sondas/` hasta la `v3` escriben con
  `new URL('.', import.meta.url).pathname`, que deja `%20` y guarda en una carpeta hermana
  `2026-09%20dashboard%20monitor`. La `v4` usa `fileURLToPath`.

**No tocar:** `docs/figma-pendiente.md` ni las piezas del DS que lleva hind (tabs, panel).

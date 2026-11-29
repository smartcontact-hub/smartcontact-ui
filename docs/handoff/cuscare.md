# Frente · CusCare — hand-off

> **Volátil.** Lo reescribe la sesión que trabaja ESTE frente, y **solo este fichero**.
> No toques los hand-offs de otros frentes. Lo durable vive en `docs/`.
> **Sello: 2026-10-02 — versión validada para integrar en main; la rama histórica `v3-tipo-solicitud` se conserva.**

`projects/cuscare` replica `cuscare.smart-contact.com/aed`. **Las 9 vistas montadas**, con
valores extraídos del sitio real (no estimados) y sus tests e2e (`npm run e2e:cuscare`, en CI).

Funciona de verdad, no es maqueta: filtros, paginación sobre 3280 filas, **ordenación por
cabecera**, selección de filas, gestor de columnas con arrastre, las 4 acciones en bloque con
sus paneles y su modal, el paso 2 de "+ New ticket", el panel Summary, los tooltips ⓘ y los
avisos de acción.

Contexto completo: [`projects/cuscare/README.md`](../../projects/cuscare/README.md).

## 💤 2026-11-29 · En reposo

**Sello:** medido en `main` (HEAD `1902dd66`). El último cambio propio de la réplica es del 2026-10-07
(`6de031aa` y `40afaa20`, la regla del filtro «Tipo de solicitud»). Lo único que ha tocado `projects/cuscare` después es un
barrido de todo el repo, del 2026-10-15, y la app se reconstruye con cada fusión. El frente pasa a «en reposo»
en [`NEXT-SESSION.md`](../../NEXT-SESSION.md): está publicado y nadie trabaja en él.

**Qué significa.** De «SIGUIENTE» no se coge nada sin que se pida: sus dos puntos están hechos y no hay un
tercero. Para retomarlo, mueve su fila a «Frentes abiertos» en el mismo PR que lo toque. Todo lo de abajo se
conserva como estaba.

## 2026-10-07 · La regla del filtro «Tipo de solicitud»: O dentro de cada origen, Y entre orígenes

**Sello:** fundido en `main` desde la rama `arebury/cuscare-filtro-tipo-solicitud`, para que
desarrollo lo vea en sc-cuscare.pages.dev.

Sale de la reunión de producto y desarrollo del 2026-10-06 y de su pizarra. La regla pasa de
«parejas» (IA y Agente con el MISMO tipo) a «IA (alguno) Y Agente (alguno)»: IA Devolución con
Agente Baja ahora sale. Sin origen la lista de tipos está desactivada. Se retira el «Match» de
las opciones; la marca de coincidencia de la tabla se queda como avance de fase 2. Contrato:
[`docs/cuscare-request-type-match.md`](../cuscare-request-type-match.md). La semilla repartía
las discrepancias entre solo dos tipos, así que el caso de la pizarra no existía en los datos;
ahora recorren todos (IA y Agente con Baja y Devolución: 157 → 172 tickets).

**Figma, al día el 2026-10-07** (fichero «Landing page»): la especificación para desarrollo de la
página V3 (`2404:35544`) y su copia del Playground (`2395:3473`) llevan la regla nueva, la
restricción lógica que pidió desarrollo (`ianatureofdemand IN (…) AND natureofdemand IN (…)`),
la fila «Apagar el último origen» y la lista desactivada sin origen; el «Match» de las opciones
está oculto, no borrado. El comentario de la V3 (`1736:13285`) dice lo mismo. Los maestros
(`2395:4125`) ya no usan `Estado=Match`, que se queda en el componente marcado como fuera de uso.
El botón «Abrir el prototipo» llevaba al pulsarlo la versión por filas (`v3-tipo-solicitud`);
ahora va a sc-cuscare.pages.dev.

**Abierto a revisión:** sin origen, la lista sale desactivada (lectura literal de
«obligatoriamente uno de los dos»); la alternativa es abrir el panel con IA encendida.

## ✅ 2026-10-05 · Summary: las cuatro filas de «Customer info» y «Show more», con lo de este hand-off

Hecho con la descripción de abajo («Lo que se vio al hacerlo y NO se hizo»), **sin verificar contra el
original**, que solo está en el portátil (`.cache/original-bundle/`). Lo vigilan tres pruebas del bloque
Summary de `e2e/cuscare/navigation.spec.ts`.

- Bajo Contact salen `Alias`, `AccountId`, `ExternalId` y `OperationId`, cada una solo si tiene valor. Los
  valores son inventados, con forma de identificador.
- Cada valor de Subs Info que no cabe en su línea lleva su «Show more», que abre solo ese valor; con
  «Expand all» no sale. El componente mide el alto natural del texto contra su línea al pintarse y cuando
  han llegado las fuentes.
- La caja sigue enseñando el rótulo y una línea del valor, como antes, pero el recorte va en el valor:
  en la caja entera, la línea siguiente asomaba por el relleno.

**Por comprobar en el portátil:** rótulos y orden de las cuatro filas, y su castellano (hoy salen igual,
como «Msisdn»); el rótulo de cerrar («Show less»), el sitio del botón (arriba a la derecha, como «Expand
all») y su castellano («Ver más» y «Ver menos», propios); y cuántas líneas enseña plegado.

## 2026-10-02 · Filtro y tabla validados para producción

La versión actual sustituye la selección por origen en cada fila por una lista común
con toggles IA/Agente independientes y AND entre orígenes. Match aparece solo en tipos
seleccionados. Cerrar sin tipos restablece el estado neutral; una selección activa
se conserva al cerrar. La tabla acota anchos y expone el scroll por teclado.

Contrato vigente: [filtro Match](../cuscare-request-type-match.md) y
[handoff de filtros y tabla](../cuscare-filters-table-handoff.md). Validación local:
verify y 27 pruebas Playwright. Se autoriza PR, integración en main y producción,
con preflight y CI completos. Se conserva la rama histórica de la sección siguiente
para mantener sus enlaces; esa sección documenta el prototipo anterior.

## ✅ 2026-09-25 · Prototipo del filtro «Tipo de solicitud» (V3) y la app en inglés o castellano

**Sello:** HEAD `043b3930` en la rama `v3-tipo-solicitud`, **no en `main` a propósito**. El CI no
ha corrido (no corre en push de rama) y se publicó sin preflight, como excepción acordada para
un prototipo de apoyo.

**Qué hay.** La columna «Request type» de la V3 (SCC 2081) con su filtro: una lista de tipos y, en
cada fila, un grupo IA | Agente (`p-selectbutton` múltiple); «All types» enciende una columna;
en el campo cerrado, un chip por origen y una x. Colores: IA = etiqueta «Primary» e Info =
Agente del DS de ui.smart-contact.com (`--cc-origin-*` en `main.scss`). La lógica, en
`features/tickets/request-type.ts`; el panel, en `request-type-filter.component.ts`. Y la app
entera en inglés o castellano: engranaje › Language, o `?lang=es` en el enlace. Los textos
salen del diccionario real (`.cache/cuscare-es.json` y `cuscare-core-es.json`, bajados del
sitio vivo: son estáticos). Pipe `tr` y servicio `I18n` en `core/i18n/`, un fichero de
diccionario por bloque de vistas en `core/i18n/es/`.

**Dónde se ve.** Prototipo: https://v3-tipo-solicitud.sc-cuscare.pages.dev/#/private/cuscare/tickets?lang=es.
Especificación en Figma, fichero «Landing page», página «🛝 Playground», sección
`2138:4057`, marco `2138:28318` (cómo funciona, paso a paso, componentes del DS con
instancias, anatomía con anotaciones de Dev Mode, reglas) y piezas locales `2180:1155`. El
comentario de SCC 2081 en la página V3 (`1736:13284`) es solo un resumen con enlace.

**⚠️ No fundas `v3-tipo-solicitud` a lo loco.** Fundirla borra la rama y mata el enlace que está
en Figma y en Jira. Si esto tiene que llegar a `main`: PR con el CI entero (no se han corrido ni
`e2e:cuscare` ni el gate de inglés, y la columna nueva mueve anchos), y después
`npm run proto` con el ticket para un enlace congelado; entonces se cambian Figma y Jira.

**Huecos del DS que salieron:** el `multiselect` con chips solo existe en tamaño Normal; el
`popover` no admite contenido propio en Figma; ui.smart-contact.com no tiene ToggleButton,
SelectButton ni Popover. Overrides marcados en Figma como candidatos a variante: togglebutton
de texto con severidad y chip con severidad.

## ✅ Lo que se cerró el 2026-08-30 (las 4 tareas que dejaba este hand-off)

Todo medido contra las FUENTES del original, no contra su descripción. La palanca fue el bundle
sin minificar cacheado en `.cache/original-bundle/` (26-ago) + su diccionario real, bajado a
`.cache/cuscare-en.json` (1454 claves, gitignored).

1. **Copy** — cruzados literal a literal el panel Summary (43) y el detalle (16) contra el
   diccionario. La sospecha de partida (copy inventado) era **falsa en casi todo**: los
   placeholders y `<h2>Subscriptions</h2>` están hardcoded en el original también. Lo que sí
   estaba mal: castellano en una UI inglesa. Y al mirar el conjunto salió lo gordo: **66 nombres
   accesibles en castellano** (Cerrar, Buscar, Página N…) por toda la app — lo que oye un lector
   de pantalla estaba en otro idioma. Todos a inglés, con la palabra del diccionario. Lo gatea
   `scripts/__tests__/cuscare-english-ui.test.mjs` (en `test:unit`).
2. **Ordenación por cabecera** — las **7** columnas que ordenan en el original (leído de su
   bundle: `sortable` ×7, 0 con `false`), ciclo asc → desc → sin orden, reset a página 1. Ordena
   las 3280 en memoria (entre `filtered()` y `rows()`), NO con `pSortableColumn`.
3. **Iconos** — 17 SVG reales bajados del original (bytes mágicos, no HTTP 200). Cuatro símbolos
   Material van EN LÍNEA porque con `fill="none"` son invisibles como `<img>` y no valen como
   máscara CSS (medido). La bandera de prioridad la elige el ticket.
4. **"Show details"** — despliega el cuerpo de TODOS los eventos del timeline a la vez (como su
   `showDetailsHistory`). Separado del botón "Detail" de suscripciones, con el que compartía señal.

**Bug destapado al verificar (3):** el detalle enseñaba SIEMPRE el ticket 2050567 fuera cual
fuera la URL — el `id` era un `input()` que nadie enlazaba. Ahora se lee del `paramMap` por
observable (no snapshot: el router reutiliza el componente) y se busca en las 3280 filas.

## ▶︎ SIGUIENTE — sin preguntar

1. ~~**"Subs Info" del panel Summary muestra 2 campos**~~ → **HECHO el 2026-09-12.** Son **DIEZ**,
   no once: la ficha decía 11 y el bundle sin minificar lleva el orden escrito en un comentario
   (User Agent → IP → Placement → URL → Carrier → Device → Device OS → Connection → Banner →
   Campaign) y exactamente diez bloques `subInfo-container`. Contado en su fuente, no deducido.
   De paso, «Expand all» era un botón MUERTO: estaba pintado y no conmutaba nada.
2. ~~**El conmutador de periodo pinta "1 Week" fijo**~~ → **HECHO.** Sale del dato, como en el
   original (un número y un código de UNA letra), con las doce periodicidades.
   ⚠️ **Los seis rótulos de días ya llevan su número dentro** («30 Days»), así que anteponer el de
   la oferta daba «30 30 Days». Lo cazó el e2e por comprobar DOS suscripciones: con una sola, un
   literal disfrazado de dato habría pasado igual. En el original ese caso no se ve nunca porque
   su plantilla pide `SERVICE.DAY30` y el diccionario define `DAYS30`: los seis salen como la ruta
   cruda de la clave. Bug suyo, no se replica.

**Lo que se vio al hacerlo y NO se hizo** (→ hecho el 2026-10-05, arriba): el bloque «Customer info»,
encima de Subs Info, tiene en el original cuatro filas más (`Alias`, `AccountId`, `ExternalId`,
`OperationId`, cada una con su `*ngIf`) que la réplica no pinta. Y cada valor largo de Subs Info lleva
su propio botón «Show more» que aparece SOLO si el texto desborda: eso pide medir el desbordamiento en
runtime.

## ⏸️ Sin resolver (no bloquea)

- El disparador real de **"Right to be forgotten"** y del diálogo de motivo de no reembolso:
  cuelgan de celdas de la barra de metadatos como SUPOSICIÓN anotada en el código.
- El diccionario describe funcionalidad no vista, quizá de otro rol: acción en bloque
  **"Quick response"**, estados **On-hold**, substatus con comentario, y nav **"Statistics"** y
  **"Data Analyzer"**.

## ⚠️ Trampas de este frente

- **Abrir el detalle de un ticket en la app real CAMBIA su estado.** Navegar a
  `…/tickets/ticket/336458` lo pasó de `new` a **OPEN** y lo asignó a Rafa sin pulsar nada. Para
  medir dentro de una ficha, usa una que YA esté `open`/`resolved` (2050567 no deja rastro) o
  pídeselo a él. **El `en.json` y los SVG son assets estáticos por URL: bajarlos NO toca sesión.**
- **El bundle cacheado es `/sismac/`, no `/aed/`, y es POSTERIOR a las mediciones (26-ago).** Es
  el mismo código multi-tenant, pero contrasta lo visible contra la app viva antes de replicar.
- **Al leer el DOM tras un gesto en e2e, usa `expect(...)`, no `getAttribute`/`innerText` a
  secas.** Estos últimos leen de una pasada, sin reintento; medido el 30-ago, 5 de 6 leían el
  estado anterior y parecía que la tabla perdía el primer clic. Con `expect`, 6 de 6. Fallaba el
  instrumento, no la app.
- **No replicar sus bugs**: la clave i18n sin traducir del dashboard
  (`PAGES.DASHBOARD.DASHBOARD_TICKETS.TABLE.NONE`) y la errata `QEUE` se dejaron fuera a
  propósito. En cambio SÍ se replican sus erratas de contenido: `Reccuring` (dos C) y
  `Unsubsribed` (sin la segunda c) son del diccionario original.
- **Los dos loaders de la app duran 380 ms y NO se miran en la pantalla.** Paginar y buscar
  encienden y apagan su overlay con `setTimeout(…, 380)`. Un `expect(locator).toBeVisible()`
  justo tras el clic es una CARRERA. Se afirman con `watchTransient()` (`e2e/cuscare/helpers.ts`),
  que instala un `MutationObserver` ANTES de la acción. No subas el timeout: el problema es
  llegar tarde, no esperar poco.
- **El motion de los overlays está APAGADO, y tiene que seguir apagado.** Los overlays de
  PrimeNG 21 entran escalando y `getBoundingClientRect()` arrastra el transform del ancestro, así
  que la caja de cada `<li>` cambia frame a frame y Playwright no puede clicar. Se apaga con
  `contextOptions: { reducedMotion: 'reduce' }` en `playwright.cuscare.config.ts`. **Va DENTRO de
  `contextOptions`; suelto en `use` no llega** (Playwright 1.60). Lo vigilan `npm run typecheck` y
  `e2e/cuscare/harness.spec.ts`.
- **Mezcla PrimeNG y Angular Material según la pantalla**, con métrica distinta (fila Tickets
  47.5 vs ajustes Material 32.7px); los rótulos **no predicen las rutas** ("Groups" →
  `/settings/entities`); y el botón azul "SC" de abajo a la derecha **es de terceros** — hay un
  test que falla si alguien lo añade.

## Cómo se retoma

```bash
export PATH=/usr/local/bin:$PATH
npx ng build cuscare --configuration production          # una vez
python3 -m http.server 4416 --directory dist/cuscare/browser &
SC_CUSCARE_URL=http://localhost:4416 npx playwright test --config=playwright.cuscare.config.ts
```

Servir el build estático + `SC_CUSCARE_URL` es MÁS RÁPIDO que `ng serve` y no lo bloquea el
guard de reutilización. Para tocar código, reconstruye (el server sirve `dist/`, no el fuente).

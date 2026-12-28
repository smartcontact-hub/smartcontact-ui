# SmartContact UI - Agents

## Purpose
This project is a design system built with Angular 22, PrimeNG 22, standalone components, and CSS design tokens.

Before making version-sensitive changes, verify the real baseline in:
- `package.json`
- `projects/ui-smartcontact/package.json`
- `angular.json`

Current workspace baseline:
- Angular `22.x`
- PrimeNG `22.x`
- `@primeuix/themes` `3.x`
- `ng-packagr` `22.x`
- TypeScript `6.0.x`

Agents must generate code that is:
- consistent with existing components
- strictly based on real tokens
- aligned with repository structure
- production-ready without manual fixes

---

## Scope
This configuration applies to:
- `projects/ui-smartcontact`
- `projects/ui-smartcontact-icons`
- `projects/sc-docs`
- `projects/design-tokens`
- `projects/supervisor` — the real app (Supervisor), brought in-repo 2026-06-15 (**DD-17**).
  It **consumes the DS locally** by tsconfig paths → `./dist/*` (like `sc-docs`), so a token
  change is reflected instantly. It is a **vehicle** (free to evolve); the DS lib/tokens/preset stay
  sacred.
- The replicas (`projects/agent`, `projects/agent-mini`, `projects/cuscare`) are **not** tokenised on
  purpose: a replica must look like its ORIGINAL, not like our DS (**DD-35**). `projects/cuscare-ds` is the
  same tool built with the DS. Inside the Supervisor, `projects/supervisor/public/nvoice/` (the VUI designer,
  served in an iframe) is a replica too (**DD-305**).

**The public contract is stable since 1.0.0 (DD-58).** What DD-17 parked is the **daily**
publish-and-install cycle, not the packages: each GitHub release publishes the three
`@smartcontact-hub/*` packages (versions in [`CHANGELOG.md`](CHANGELOG.md)), and the public API `sc-*` and the
`--sc-*` token contract break **only in a major**. So a public token, selector, export or input is never
removed or renamed in place: it goes through deprecation first (its alias in the «en desuso» block of
`05-extensions.css`, `@deprecated` in the API) and is listed under *Deprecated* in the CHANGELOG; the
policy lives in [`docs/migration-safety.md`](docs/migration-safety.md) → *¿Qué se puede tocar?*. Two clean-ups
skipped it and a later PR had to bring everything back: 31 tokens (#417), then 11 more and a narrowed input
type (#648).

Agents must NOT invent new architecture.
They must extend the current repository.

---

## Core Principles

### 1. Never invent tokens
Only use tokens defined in the layered token source:
- `projects/design-tokens/src/lib/styles/tokens/layers/01-primitive.css`
- `projects/design-tokens/src/lib/styles/tokens/layers/02-semantic.css`
- `projects/design-tokens/src/lib/styles/tokens/layers/03-palette.css`
- `projects/design-tokens/src/lib/styles/tokens/layers/04-component.css`
- `projects/design-tokens/src/lib/styles/tokens/layers/05-extensions.css`
- `projects/design-tokens/src/lib/styles/tokens/layers/07-dark.css`

Layer 6 is the PrimeNG preset and lives in TypeScript:
- `projects/ui-smartcontact/src/lib/theme/sc-preset/`

Do not:
- guess token names
- create aliases
- hardcode values

---

### 2. Always inspect before generating
Before any component or style change, analyze:

- `sc-button`
- `sc-toggleswitch`
- `sc-inputtext`
- existing tokens (the layer files above)
- demo implementation in `projects/sc-docs`

If repo and instructions conflict → repo wins.

---

### 3. Follow naming conventions (DD-12)

Two naming families, by component type:

- **PrimeNG wrappers**: selector is `sc-` + the PrimeNG component name,
  lowercase, joined with no hyphen.
  Examples: `sc-button`, `sc-inputtext`, `sc-toggleswitch`, `sc-select`,
  `sc-radiobutton`, `sc-progressbar`, `sc-progressspinner`.
- **Custom components** (no PrimeNG equivalent): descriptive kebab-case.
  Examples: `sc-section-card`, `sc-empty-state`.

Internal CSS class names keep BEM modifiers:
- `sc-button`
- `sc-button--primary`
- `sc-button--md`

---

### 4. Prefer consistency over creativity
Reuse:
- structure
- API patterns
- styling strategy

Avoid introducing new abstractions.

---

## Component Strategy

### Use PrimeNG wrapper when:
- behavior already exists in PrimeNG
- component is a styled primitive

Examples:
- `sc-button`
- `sc-inputtext`
- basic controls

---

### Use custom component when:
- composite UI
- layout-specific
- not supported by PrimeNG

Examples:
- `sc-section-card`
- `sc-empty-state`
- alerts / banners

---

### Componentes de primeng.dev: el nativo tal cual, adaptado con tokens (DD-113)

Regla de Rafa (2026-09-15): el punto de partida es que se implementa tal cual sale en la documentación. Cuando pide un
componente de primeng.dev (lo pase con enlace o no):

1. **Lee la documentación ENTERA antes de escribir**: `node tools/primeng-doc.mjs <componente>`. Junta las
   secciones con su código (la web las pinta con JavaScript y un fetch no las trae), la API de la versión
   INSTALADA con lo obsoleto marcado, el movimiento de su hoja y nuestra capa sobre Aura. Con un enlace en el
   mensaje, `scripts/hooks/primeng-doc-guard.mjs` lo recuerda.
2. **Mételo tal cual**: la plantilla, las props y el comportamiento y el movimiento del ejemplo que toque. La
   capa nuestra va en tokens (`sc-preset`), no en CSS que cambie cómo se comporta. Nada que el ejemplo no tenga
   (contadores, iconos, envoltorios) sin decir para qué sirve: lo que repite lo que ya se ve, sobra.
3. **Mídelo contra primeng.dev** en el navegador: espaciado, estados y movimiento, antes de enseñarlo.
4. **Un desvío se propone, no se cuela.** Si el nativo falla en nuestro contexto (un nombre accesible que no
   llega, una medida que no casa), primero lo mínimo que lo arregle sin tocar su comportamiento (su propia API:
   una entrada, `pt`). Ocultar, animar o transformar una pieza de PrimeNG lo para `audit:primeng-coupling` §F:
   si de verdad hace falta, va a su lista con su porqué y se le dice a Rafa con la medida delante.

Lo que la documentación NO dice y se ha medido aquí vive en DD-113 (el `aria-label` de la tira de `p-tabs` va
por `[pt]`, el `aria-labelledby` de `p-selectbutton` por su entrada, un icono de fuente dentro de `p-tab`
descoloca la raya, la línea del Stepper vertical se despegaba al plegar si su envoltura se estiraba (las altas ya no
lo usan, DD-143), y el nombre de un
`p-dialog` sin cabecera va por `pt.root`, porque un atributo en su host no llega a su raíz: DD-140).

---

## UX de pantalla (al construir pantallas de app)

Aplica al construir **pantallas** de las apps que consumen el DS (supervisor/agent/cuscare),
no a la librería. Dos de estas reglas ya son infraestructura del sistema (aquí solo se recuerda
"úsalo"); las demás no viven en ningún componente. Versión navegable, con ejemplo vivo:
**Fundamentos → Patrones** en `sc-docs` (`projects/sc-docs/src/app/pages/patrones/`).

1. **Color funcional.** Todo color sale de un token `--sc-*` (§Token Strategy) y significa
   estado, jerarquía o feedback. Cero hex a mano, cero color decorativo. Nunca uses un
   `--sc-color-*` de paleta como `background`/`color` de página: no voltea en oscuro y queda
   ilegible (↔ `LEARNINGS.md` #2).
2. **Estados de carga.** Cuando una pantalla espera datos, pinta `sc-skeleton` con la FORMA del
   contenido (filas, tarjetas) y reserva su hueco. Nunca un spinner centrado ni inyectar datos
   que recolocan la página (layout shift). El componente ya existe (demo en `/components/skeleton`).
   **Por tiempos** (Primer, DD-188): por debajo de 1 s no se pinta nada, porque un indicador que
   parpadea hace la app más lenta; de 1 a 3 s, esqueleto; de 3 a 10 s, progreso con cifra; más de
   10 s, en segundo plano sin bloquear. Un indicador por bloque, no por pieza. **La forma es la de
   lo que viene** (DD-201): el círculo del avatar, la píldora de la etiqueta, el hueco del botón, barras
   al ancho de un texto. En una tabla, `[skeleton]` de `sc-datatable` con `ScColumnDef.skeleton` en cada
   columna; el ejemplo «DataTable» de primeng.dev tal cual (barras a todo el ancho) hace que al llegar
   los datos cambie todo. Ejemplos en sc-docs → Skeleton, cada uno con «Recargar».
3. **Copy sin relleno.** Un título que se explica solo NO lleva un subtítulo explicándolo. Un
   lead o descripción solo donde aporta algo no obvio (un catálogo, una regla no evidente). Si al
   quitar el texto no se pierde nada, quítalo. **El punto final, al unísono** (DD-217): la ayuda bajo
   un campo, una casilla o una opción acaba en punto, siempre; el subtítulo bajo un título es una frase
   sin punto (si pide dos, la segunda va con «;» o baja a la ayuda de un campo); lo que nombra (títulos,
   rótulos, botones, chips, tooltips, toasts, errores bajo el campo), sin punto. Lo vigila `i18n:check`.
   **Una confirmación pregunta qué y a quién o a cuántos, y su botón repite el verbo** (DD-218): «¿Eliminar el grupo
   «Ventas»?» con «Eliminar», «¿Quitar Chat a 5 agentes?» con «Quitar»; el cuerpo solo añade lo que no se sabe («Esta
   acción no se puede deshacer.»), y nunca «Confirmar» ni «Aceptar», que no dicen qué pasa. Un aviso, una línea con el
   nombre entre «»: «Grupo «Ventas» creado», sin «correctamente».
4. **Iconografía consistente.** Una sola librería, siempre vía `<sc-icon>` (Material Symbols).
   Nunca emojis en la interfaz ni un segundo juego de iconos. **Un icono que acompaña a un texto
   sigue a su estilo** (DD-130 §6, DD-189): su tamaño es el del texto (`size="inherit"` con el
   `font-size` del texto, o su token) y su peso el del texto (`weight` 600 junto a semibold); el trazo
   ya viene igualado a la letra en la fuente. **Cada icono viene construido para su caja** (DD-286,
   DD-287): la fuente del DS lo trae ajustado, así que en una pantalla no se retoca (ni `scale`, ni
   desplazamientos, ni márgenes negativos) y uno nuevo entra con `npm run icons:subset`; lo vigila
   `icons:subset:check`. Un icono suelto o de control (chevron, cerrar) no sigue a
   ningún texto y se queda en su talla. **Un icono dice una sola cosa** (DD-200): el de cada concepto
   sale de `SC_ICONS` y los reservados (`SC_ICON_RESERVADOS`: la X cierra o quita, la papelera elimina,
   la hamburguesa abre la navegación) no se usan para otra cosa. **Solo icono si se entiende en cinco
   segundos sin texto**; si no, icono y texto; si ningún icono lo dice, solo texto. El botón de solo icono
   lleva `ariaLabel` y el tooltip lo pone `sc-button`, también con teclado. Lo vigila `audit:icons`;
   navegable en `sc-docs` → Fundamentos → Iconos.
5. **Densidad y jerarquía.** Layout compacto. Acciones secundarias en un kebab/overflow, métricas
   alineadas, chips a icono cuando el color ya comunica el estado. No repitas en cada vista los
   KPIs que ya están en el dashboard, y fuera las tarjetas sin dato ni acción.
6. **Accesibilidad (barra mínima, no opcional).** Contraste ≥ 4.5:1 en texto y ≥ 3:1 en texto
   grande e iconos (↔ `LEARNINGS.md` #2). Todo control alcanzable por teclado, con foco visible y
   etiqueta (`aria-label`/`<label>`). No comuniques un estado solo con color.
7. **Estabilidad visual.** Anima solo `transform`/`opacity` (nunca `top`/`left`/`width`/`height`).
   Imágenes con `width`+`height` o `aspect-ratio`. Banners y toasts en un hueco reservado, no
   insertados encima del contenido al cargar. **El resultado de una acción del usuario, en un toast**
   (DD-211 §5, que sustituye a DD-191): crear, guardar, duplicar, eliminar, importar o exportar lo dice
   `ResultadoAccionService.contar`, el mismo toast de éxito abajo a la derecha en toda la app (el lector lo
   anuncia por su `role="status"`). Ninguna página llama a `messages.add` por su cuenta: lo vigila
   `audit:screen-hygiene`, con su lista de los que pueden (el servicio, el «Deshacer» del inicio y las tareas en
   segundo plano de Conversaciones). Lo que es de un control (copiar, probar una conexión) sigue en un
   `sc-message` junto a él. Un error no se cierra solo. Un cambio en lote suma a su toast la barra de lote con
   «Deshacer» pegado al texto, que no se va sola (`contarLote` de `sc-list-page`, DD-196).
8. **Tipografía por clase, y solo fuera de los componentes.** El texto de la PÁGINA lleva una de
   las 14 clases `.sc-text-*` (los text styles del Figma del DS: display · h1 · h2 · h3 · body ·
   caption, en regular y semibold, más `title` y `subtitle` en semibold). El título de la página es
   `title` (20) y el de una sección o tarjeta, `subtitle` (16) (DD-188). Un `<sc-*>` **nunca** lleva `.sc-text-*` en su etiqueta: su
   tipografía la publica el tema, y una clase encima —que va sin capa, y sin capa gana siempre—
   lo desconecta del canal por el que un cambio de token llega solo a todos los componentes. Si
   el texto de un componente tiene que verse distinto, se mueve su TOKEN (DD-55, gateado por
   `audit:text-styles`). Muestrario y regla: **Fundamentos → Tipografía** en `sc-docs`.
9. **Agrupación por espacio.** Lo que va junto se separa MENOS que lo que no, con una sola
   escalera: **7 · 14 · 28** (`--sc-spacing-0-5` · `-1` · `-2`). 7 entre una etiqueta y lo que
   etiqueta (son una pieza); 14 entre hermanos (campos, filas, opciones, celdas); 28 entre grupos
   y secciones, y entre el último campo y el botón que lo envía. Entre grupos, al menos el doble
   que dentro: por debajo, una etiqueta se lee a medio camino entre su control y el de arriba, y
   un botón, como un campo más. Si la maqueta trae otro valor (12.25, 24.5), manda la escalera y
   el cambio del Kit va a `docs/figma-pendiente.md` (DD-123). Lo mide
   `e2e/supervisor/agrupacion.spec.ts` en el build, pantalla a pantalla. **Densidad:** compacto donde
   se escanea (el monitor, las listas) y más aire donde se lee y se rellena (fichas, formularios), sin
   aire que no separe nada: el relleno de una caja que ya delimitan su borde y su fondo sobra (DD-125). La misma
   prueba avisa del aire que se suma dentro de una caja (R4): márgenes y rellenos de dentro que llegan a 7.
   **La cabecera de página, en la misma escalera** (DD-192): de la barra al título 28, del título a lo que titula 14
   (y de unas pestañas a su buscador), del buscador o los filtros a su tabla 7. El borde de la página, 28 por los
   cuatro lados, lo pone el molde (`.page__inner`): una pantalla no lo repite. Lo mide `cabecera-escalera.spec.ts`.
10. **Una tabla dentro de una sección llega al pie de la pantalla** (DD-160). Si necesita más sitio que el que
   tiene, aprovecha el resto de la pantalla: desplaza por dentro, con la cabecera fija, y su tope es lo que queda
   hasta el pie, MEDIDO desde donde empieza (`scLlegaAlPie`, en `core/directives`), con un suelo (`scale/18`) para
   pantallas bajas. Nunca un `100dvh` menos una constante: no sabe dónde empieza la tabla, y deja hueco vacío debajo
   mientras esconde filas. Lo prueba `e2e/supervisor/tabla-al-pie.spec.ts`: 2 px más de tabla y la página desplaza.
   **En estrecho, el nombre se queda** (DD-193): la columna que nombra la fila va fija a la izquierda y la tabla
   desplaza de lado; su mínimo sale de las columnas y no baja de 15rem para el nombre. Prueba cada lista a 1024.
   Esa columna es la cabecera de su fila (`rowHeader` en `ScColumnDef`, DD-194): una tabla nueva con nombre la marca.
11. **Lo que falta, en gris y en el resumen; en rojo al dejarlo vacío** (DD-219, que enmienda DD-217 §1 y §4). Un
   obligatorio vacío no es un error, es algo por rellenar: su aviso sale bajo el campo desde el principio, en gris, como
   ayuda («El nombre es obligatorio»), y pasa a rojo cuando se deja el campo vacío. «Crear …» y «Guardar» están
   apagados mientras falte algo; arriba del resumen, «Falta: nombre, teléfono saliente», con cada cosa llevando a su
   campo, y «Listo para crear» cuando ya no falta nada. El tooltip del botón apagado dice lo mismo. El índice no se
   pone en rojo por lo que se toca: solo por lo guardado que ya venía sin algo, que se dice al abrir, y por un error de
   contenido (repetido, mal escrito), que va en vivo. El ✓ del índice es de la sección que se dejó tal como está: si
   otra le cambia el contenido, se va sin rojo. Sin puertas entre secciones y sin avisos amarillos de lo que no bloquea
   nada. En una ficha lo decide `ocasionDeAvisar` (`shared/utils/alta-secciones.ts`); lo vigilan
   `audit:screen-hygiene` (regla 7), `indice-errores.spec.ts` y `sin-acusar-de-primeras.spec.ts`.

**Antes de enseñar una pantalla, revísala tú** (DD-123): `npm run revision -- <ruta>` la abre a 1440,
recorre sus pestañas, guarda las capturas en `.cache/revision/` y mide la agrupación. Mira las capturas
con la skill `better-layout`: lo medible se arregla antes de enseñarlo y lo que sea gusto se le lista al
usuario, no se decide solo. La IA construye; esta pasada es la que critica, y el primer filtro visual no
puede ser el usuario. Si escribes plantillas u hojas del Supervisor y cierras sin revisarlas, el hook de
Stop te lo para una vez.

**En una pantalla nueva o rehecha, además, un crítico que no la haya visto** (decisión de producto, 2026-12-22): un
subagente nuevo, que no edita, recibe las capturas de `.cache/revision/`, qué viene a hacer el usuario en esa pantalla
y preguntas concretas (qué no se entiende, qué se corta o se amontona, qué pieza no se parece a sus hermanas), nunca
«mejórala» ni tu opinión. Contrasta cada hallazgo con esta guía y con las DD antes de tocar nada. Dos rondas como
máximo; lo que quede, al usuario en una lista. Un retoque suelto no lo lleva.

**Mapa de composición** — punteros, no prosa: la razón vive donde apunta cada línea. Nace de
medir que ninguno de estos nombres aparecía en AGENTS ni en CLAUDE, así que la regla existía en
el código y el agente no la leía nunca (DD-53).

- **Shell**: `projects/supervisor/src/app/core/layout/app-shell/` → `aside.sidebar` +
  `header.top-bar` + `main#main-content` (con skip-link). Medidas en la capa 5:
  `--sc-sidebar-width-collapsed` (canal) y `--sc-sidebar-width-expanded` (se superpone al hover,
  no recoloca), `--sc-topbar-height`, y la escala `--sc-z-sticky` y hermanos.
- **Título de pantalla con rail**: va DENTRO de su sección, no suelto encima
  (`<sc-section-card icon="…" [headingLevel]="1" surface="card" titleKey="…">`, DD-57). Contenido,
  acota su caja y arranca en la misma línea que el rail. `sc-section-card` es la ÚNICA caja de
  sección del repo: `surface="subtle"` (gris) dentro de un formulario, `surface="card"` (blanca
  con borde) sola sobre el lienzo. Los formularios de admin quedan fuera: su `<h1>` está oculto a
  propósito porque la identidad la pinta la ficha de su rail. Lo vigila `audit:titulo-contenido`.
- **Barra**: la identidad la da el breadcrumb, SIEMPRE (DD-33). Las acciones primarias de la
  página suben por `TopBarSlotService` (`core/layout/top-bar/top-bar-slot.service.ts`) con el
  helper `use-topbar-actions.ts`. No hay banda de cabecera de página: se retiró.
- **Página**: `projects/supervisor/src/styles/_page.scss` → `.page__inner` + su arquetipo
  (`--list` 1600 · editor 1200 · `--hub` 960 · `--reading` 832 · `--with-panel` rail 240 +
  `.page__form` 1100) y `.page__heading`. Declararlo es obligatorio y lo vigila
  `audit:page-anatomy`; las excepciones viven en su `EXENTAS` con el motivo escrito.
- **Formularios**: `projects/supervisor/src/styles/_forms.scss` (`.field`, `.ficha`, `.ipanel`;
  DD-44) + `sc-form-section-nav` (UN índice en toda la app: cada fila es un enlace a su sección, `?seccion=` o una
  ruta, y solo la de la dirección está en el DOM; DD-122) +
  `sc-section-card`. Config tiene su propio shell: `features/config/layout/`.
- **Lienzo**: `--sc-bg-canvas` (DD-45). `--sc-bg-default` es el suelo del shell y el relleno de
  campo, nunca una superficie de contenido (DD-34). El `:host` de una página pinta su lienzo, o
  por debajo del contenido asoma el shell.
- **Divergencias DELIBERADAS**, que no se uniforman: DD-36 (siete, con su porqué) y DD-53 (la
  barra de acciones sticky solo en las tres listas con gestor de columnas).
- **Escritorio primero, sin colapso móvil** (DD-53): mínimo soportado 1024. Los cortes que hay
  (640 en la barra, 1024 en el rail) son locales, no una política de breakpoints. No inventes.
- ⚠️ **`DD#nn` no es `DD-nn`.** Con almohadilla, en comentarios de código, apunta al ledger de la
  PLATAFORMA (`smart-contact-platform/apps/supervisor/docs/DECISIONS.md`); con guion, a
  `docs/DECISIONS.md` de este repo. Misma cifra, tema distinto: `DD#43` es la barra sticky y
  `DD-43` es por qué no se extrae una base común admin.

**Bifurcaciones al componer** — cuando dos piezas parecen valer, esta tabla dice cuál y por qué
no la otra. Cada fila apunta a la decisión o al gate que la sostiene; no hay filas sin dueño.
(Molde: la tabla «you want / reach for / don't use» del style guide de `stablyai/orca`, 2026-09-11.)

| Quieres… | Usa | No uses | Lo sostiene |
|---|---|---|---|
| El lienzo de una página | `--sc-bg-canvas` en el `:host` de la página | `--sc-bg-default` (es el suelo del shell y el relleno de campo) | DD-34, DD-45 |
| Un color que signifique algo (estado, jerarquía, feedback) | El token semántico de ese significado (`--sc-bg-danger-subtle`, `--sc-text-*`…) | Un `--sc-color-*` de paleta como fondo o color de página (no voltea en oscuro) | UX 1, `LEARNINGS.md` #2, `tokens:guard` |
| Una caja de sección en la pantalla | `sc-section-card`: `surface="card"` sola sobre el lienzo, `surface="subtle"` dentro de un formulario | `sc-card`, `sc-panel`, un `div` con borde | DD-57, DD-61, `audit:titulo-contenido` |
| El título de una pantalla con rail | Dentro de su `sc-section-card`, `[headingLevel]="1"` | Un `<h1>` suelto encima, o una banda de cabecera | DD-57, DD-33 |
| Identidad y acciones primarias de la página | El breadcrumb + `TopBarSlotService` (`use-topbar-actions.ts`) | Una cabecera de página propia (se retiró) | DD-33 |
| El ancho y el molde de una página | `.page__inner` con su arquetipo (`--list`, `--hub`, `--reading`…) | Anchos y márgenes a mano | DD-53, `audit:page-anatomy` |
| Un campo de formulario | `.field` de `_forms.scss`; los wrappers ya traen `sc-field-label` y `sc-field-msg` | Label, ayuda o error pintados a mano | DD-44 |
| Texto de la página (título, lead, celda, caption) | Una de las 14 clases `.sc-text-*` | `font-size`/`font-weight` sueltos; el peso 500 no existe | DD-55, DD-67, `audit:text-styles` |
| Que el texto de un `<sc-*>` se vea distinto | Mover su token | Una `.sc-text-*` encima del componente (lo desconecta del tema) | DD-55 |
| Una etiqueta de solo lectura (estado, severidad) | `sc-tag` | `sc-chip` (eso es lo que el usuario puede quitar: outline + ×) | `customs-catalog.md` §5 |
| Pedir una contraseña | `sc-password` (ojo con teclado y nombre accesible) | `sc-inputtext type="password"`; un ojo pintado a mano | DD-110 |
| Buscar dentro de una lista | `sc-search` | `sc-inputgroup` o `sc-inputtext` con un icono a mano | `customs-catalog.md` §5 |
| Cambiar de colección en la misma pantalla (se vacían búsqueda y selección) | Pestañas `p-tabs` de primeng.dev con texto, como su ejemplo básico; el nombre de la tira por `[pt]="{ content: { 'aria-label': … } }"` | Botones con `role="tab"` a mano; `sc-selectbutton`; contador o icono que repiten lo que ya se ve | DD-113 |
| Filtrar la misma lista o elegir un valor de un grupo corto que se ve entero | `sc-selectbutton` con `ariaLabelledBy` y opciones traducidas | Un `radiogroup` o botones con estado a mano; `p-tabs` | DD-113 |
| Elegir columnas o mantener acciones visibles en una tabla ancha | El globo de columnas de las listas (`sc-column-toggle`, el «Column Toggle» de primeng.dev: botón `view_column`, Popover, casilla nativa, asa para ordenar y «Restablecer» al pie); `ScColumnDef.frozen` / `alignFrozen` nativos | Un `sc-multiselect` o un Listbox para las columnas; otro globo hecho en la página; offsets sticky calculados en la página | DD-153 · DD-176 · DD-257 |
| La ayuda de un campo | Debajo de su control, con el `helperText` del campo (también `sc-selectbutton` y `sc-textarea`): rótulo y control, juntos · lo que abre la opción elegida, después de la ayuda · solo una lista que crece la lleva bajo su título · lo que se lee y se copia, `sc-textarea copyable` | La ayuda entre el rótulo y el control (alarga cada campo y desalinea la rejilla); un botón «Copiar» con texto debajo del campo | DD-198, DD-133, `audit:screen-hygiene` |
| Una celda sin dato | `<sc-celda-vacia />`: «—» en gris suave, oculto al lector, que oye «Sin dato» (`[texto]` si tiene su porqué: «No aplica») · si el vacío significa algo («Nunca», «Sin asignar») o es una cifra (0), se escribe | La celda en blanco (parece que no ha cargado); un «—» escrito a mano (el lector lo lee «guion») | DD-197, `audit:screen-hygiene` |
| El estado de una persona en una tabla | Su propia columna, «Estado», con la `sc-tag` del listado de agentes y el ancho de su etiqueta más larga en los cuatro idiomas | La etiqueta pegada al nombre: no se alinea de una fila a otra y le quita sitio al email | DD-156 |
| Separar dos bloques con una línea | `sc-divider` | `<hr>`, un `div` de 1 px o un `border-top` entre hermanos | DD-113 |
| El alta de una ficha con secciones | El índice de la edición (`sc-form-section-nav`) con `sectionsDone` de `seccionesDeAlta()`: ✓ en la sección vista y completa, que se va sin rojo si otra le cambia el contenido; al pie, `sc-alta-pie` («Atrás» / «Siguiente»), que lleva al principio de la sección nueva con `llegarASeccion` | Un Stepper o un asistente (DD-138, revertida); la sección del alta en la dirección; puertas entre secciones; el punto rojo al dejar una sección | DD-143, DD-217 |
| Decir lo que le falta a un alta o a una edición | El aviso bajo el campo en gris desde el principio (`ayudaDeObligatorio`) y en rojo al dejarlo vacío (`ocasionDeAvisar().tocar`, `dejoElCampo`); «Crear …» y «Guardar» apagados mientras falte algo, con su motivo en el tooltip; «Falta: …» o «Listo para crear» arriba del resumen (`sc-summary-status`), cada cosa a su campo (`llegarAAncla`) | El rojo antes de tocar el campo; el punto rojo del índice por lo que se toca; «Crear …» siempre activo con lo que falta dicho al pulsar; un porcentaje o una barra de progreso | DD-136, DD-217, DD-219 |
| Con qué nace un grupo o un agente nuevo | Contact Center › Grupos o › Agentes, que guardan en `GroupDefaultsStore` o `AgentDefaultsStore`, y el alta los lee | Valores fijos en el alta, una página de valores junto al listado o una réplica de maqueta que no guarda | DD-135 |
| Editar tiempos y capacidad de cola de un grupo | Catálogos compartidos de `groups-data.ts` en ficha y Contact Center; conservar el valor anterior fuera del catálogo | Redondear datos al abrir, resembrar o recrear el control de número y unidad superado | DD-152 |
| Cambiar el nombre o la forma de un valor que ya se guarda (una estrategia, un canal) | `normalize` en la configuración del almacén (`createVersionedStorage`): lo pone al día al leerlo, y lo siguiente que se guarde ya va al día | Subir `currentVersion`, que borra lo guardado y re-siembra; traducir el nombre al pintarlo en cada pantalla | DD-141 |
| El estado de un agente en una pantalla (su etiqueta, un punto, un anillo que lo cuenta) | El `presenceStatus` del almacén de agentes (`AgentsStore`), el que pinta el listado; el Dashboard lo traduce con `PRESENCIA_EN_DASHBOARD` | Una lista de estados propia de la pantalla, o leer las semillas en vez del almacén | DD-139 |
| Una cifra con su proporción en un resumen («8 de 11») | `sc-summary-kpi` del Supervisor: la cifra con «/total» y el `p-progress-spinner` nativo, que cuenta y se llena al abrir y al cambiar | `sc-gauge` (no se mueve y empieza en 96 px); un porcentaje; un anillo SVG a mano | DD-126 |
| Una pantalla que espera datos | `sc-skeleton` con la FORMA del contenido, en su hueco; en una tabla, `[skeleton]` de `sc-datatable` y la forma de cada columna (`ScColumnDef.skeleton`) | Spinner centrado; datos que recolocan la página al llegar; barras a todo el ancho de cada celda | UX 2 · DD-201 |
| Un icono | `<sc-icon>` (Material Symbols) | Emojis; una segunda librería | UX 4 |
| El icono de un concepto (Agentes, Eliminar, Columnas…) | `SC_ICONS.<concepto>` del paquete de iconos | Otro icono para lo mismo; un icono reservado con otro significado | DD-200 |
| Un botón de solo icono | `sc-button` con `ariaLabel` (el tooltip sale solo, con ratón y teclado) | `pTooltip` que repite el nombre; `title`; un `<button>` con un `sc-icon` dentro | DD-200 |
| Algo que se lee al pasar el ratón (un icono con significado, un texto cortado, por qué un botón está apagado) | `pTooltip` de PrimeNG, el tooltip del Kit: con `showOnEllipsis` si repite un texto cortado (solo sale con «…») y `tooltipEvent="both"` si va en algo que se enfoca | `title`, que el navegador enseña con su globo del sistema | DD-212 · `audit:screen-hygiene` (9) |
| Dónde sale un tooltip y qué dice | `tooltipPosition` siempre declarado: `top`; `bottom` en la barra superior (el «Guardar» de `#topbarActions`); `right` solo junto a una lista lateral. Una frase sin punto final; si no cabe en una línea, parte en dos iguales (lo hace el DS, `text-wrap: balance`) | El `right` por defecto de PrimeNG; `left`, que tapa lo recién leído; `top` en la barra, que PrimeNG gira solo; dos frases con punto | DD-254 · `audit:tooltips` |
| Un control con su teclado (deslizador, menú, grupo de opciones, pestañas, capa) o dudar entre dos parecidos | El nativo de su familia en la sección 6 de `docs/AUDIT-PRIMENG-CATALOGO.md`: la pregunta que abre la familia decide entre hermanos, y su «Elígelo cuando…» dice cuál | Un `role="slider"`, `role="menuitem"`, `role="radio"` o `aria-modal` puestos a mano en un `div` o un `button`: prometen un teclado que no traen | `audit:screen-hygiene` (8) |
| Un diálogo modal con contenido propio (un alta sin salir de la ficha, un reproductor, una tabla) | `sc-custom-modal` con su `title`, que es su nombre para el lector: por `ScDynamicDialogService` como los devs, o con `[(visible)]` si el formulario se ata a la pantalla; lo de dentro, sin rol propio | `sc-dialog` (retirado); un `role="dialog"` en lo que va dentro; un `p-dialog` a pelo sin nombre | DD-140, DD-241 |
| Un aviso o una pregunta con una acción (borrar, descartar cambios, sesión caducada) | `sc-alert-modal` por `ScDynamicDialogService` (en el Supervisor, `injectAlertModal()`): `error` borra o bloquea, `warning` pide atención, `info` informa; superficie blanca (`plain`, el confirm de antes) si decide el usuario (borrar, descartar), teñida (`tinted`) si es un error del sistema | El diálogo centrado de `ScConfirmService` (retirado); un `sc-custom-modal` con dos botones a mano; teñir de rojo una pregunta que decide el usuario | DD-241, DD-242 |
| Borrar una entidad, desde su listado o desde su ficha | `injectConfirmarBorrado` o `injectBorradoSimple` (`features/admin/services/confirmar-borrado.ts`): `sc-alert-modal` en `error` con la superficie blanca (`surface: 'plain'`), el título con el nombre y «Esta acción no se puede deshacer.» | Teclear el nombre (`sc-delete-entity-dialog`, aparcado: solo lo usa Emails de Repositorios); `sc-form-danger-zone`; la superficie teñida, que es de los errores del sistema; borrar sin confirmar | DD-215, DD-233, DD-242 |
| Confirmar con una frase lo que se acaba de pulsar (marcar una columna entera, «Expirar contraseña») | `ScConfirmService.request({ …, target })` con lo pulsado: un `p-confirmpopup` pegado a ello, y el foco vuelve ahí al cerrar (no lo apagues mientras pregunta) | El diálogo centrado para una frase; un globo propio | DD-205 |
| Confirmar algo cuya consecuencia hay que explicar (una rama con sus hijas) o sin un botón al que pegarse (al guardar, al salir) | `sc-alert-modal` (la fila de arriba) | El globo: tapa poco y explica poco; `ScConfirmService.request` sin `target` (retirado) | DD-205, DD-241 |
| Un menú de acciones con un segundo nivel (los filtros de un widget) | `p-tieredmenu` con `popup`; lo que quita o borra, con `styleClass: 'sc-menu-item--danger'` | `p-menu` con los grupos planos | DD-205 |
| Filtrar por un par que reparte todo (tipo, canal, dirección) | `sc-selectbutton multiple [allowEmpty]="false"`: no se queda vacío | Dos casillas sueltas, que dejan la tabla en 0 | DD-205 |
| Dos flujos que se ven distintos y parece un bug | Mira DD-36 y DD-53 antes de uniformar | Igualarlos «para que cuadren» | DD-36, DD-53 |

**Modales: los de ui.smart-contact.com, sin variaciones (DD-241).**

Los devs usan `sc-custom-modal` y `sc-alert-modal` en toda la plataforma; los nuestros se llaman igual, tienen su misma
API y se abren igual. Para no abrir un tercer camino:

- **Aviso o pregunta con una acción** → `sc-alert-modal`. En el Supervisor, `injectAlertModal()` de `@core/services`;
  fuera, `ScDynamicDialogService.open(ScAlertModalComponent, { inputValues })`. La `variant` dice la intención y no se
  elige por gusto: **borrar o bloquear `error`**, **descartar cambios `warning`**, **informar `info`**, **neutro `default`**.
  La `surface` dice quién lo provoca (DD-242): **`plain`** (el confirm centrado de antes, calcado: blanca, el icono en gris junto
  al mensaje y sus botones) cuando decide el usuario, como borrar o descartar; **`tinted`** (teñida, la de siempre) solo para un error del
  sistema, como «No se detecta el micrófono», que además puede pedir `closeOnEscape: false` (SISMAC-4292).
- **Contenido propio** (formulario, tabla, reproductor) → `sc-custom-modal`: por servicio como los devs, o con
  `[(visible)]` si se ata a la pantalla. La carcasa **no tiene tono**: un modal teñido es siempre un `sc-alert-modal`.
- **Una frase junto a lo pulsado** → `ScConfirmService.request({ …, target })`. Sin `target` no se usa.
- **Extensiones nuestras** (`[(visible)]`, `width`, `dismissableMask`, `closeVariant`, `shown`, `tertiaryActionLabel`, `surface`, `closeOnEscape`, `closeIconSize`): solo esas, y marcadas
  así en el JSDoc. Una entrada nueva que los devs no tienen se pregunta antes: rompe el «se llama igual».
- **Figma calca lo mismo**: «❖ Custom modal» es solo la carcasa (Default); «❖ Alert modal» lleva las cuatro variantes.
  No se añaden tipos de color a Custom modal.

Lo vigila `audit:modales` (en `verify`, tope 0): `sc-dialog`, un `p-dialog` o `ConfirmationService` a pelo en el
Supervisor, `<sc-confirmdialog>` fuera de `app.component.html` y un `request()` sin `target` ponen rojo.

---

## Mandatory Workflow

Agents MUST follow this order:

1. **Inspect before generating** — read the existing token layers and a reference
   component before writing anything (see *Core Principles §2* and *Token Strategy*).
2. **Reuse before creating** — a PrimeNG wrapper if the Kit has the component, a custom
   only when it does not (see *Component Strategy*).
3. If you touched tokens/theme → follow [`docs/guia-tokens.md`](docs/guia-tokens.md)
   §2.bis / §2.ter (the two sync paths).
4. Document the change in `docs/` and map it in `docs/DOCS-INDEX.md` (enforced by `docs:guard`).
5. Run verification: `npm run verify` — and before pushing, the **steps of `ci.yml`**.

Do not skip steps.

> **Historia, para que no se repita**: hasta el 2026-08-13 estos pasos decían "Run
> `token-inspector` / `component-generator` / `primeng-wrapper` / `sync-theme`" — cuatro
> pasos **obligatorios e inejecutables**. Vivían en `.agents/skills/` (886 líneas) y no
> los cargaba nada: ni `package.json`, ni `.github/`, ni `.claude/`, ni un `.mcp.json`
> (grep verificado, salida vacía). Su contenido era en su mayor parte esta misma guía
> reescrita, así que se borraron; lo único que no estaba en ningún otro sitio —las dos
> rutas de sync— se movió a `guia-tokens.md`. **Si vuelves a escribir un paso
> obligatorio, comprueba que algo lo ejecuta.**

### Verification tooling (mandatory)
Before considering any token/theme/component change done, run:

- `npm run tokens:parity` — cross-checks the Kit DTCG export ↔ `--sc-*` tokens ↔ preset
- `npm run tokens:guard` — token guardrails (`--p-*` only in the preset, semantic spacing alias, no 8-point names, `font-size` via token)
- `npm run tokens:type-parity` — typography parity
- `npm run audit:theme-scale` — zero `px` in the preset, central `css.ts`
- `npm run verify` — runs the full guardrail chain (canonical list: the table in README.md); also includes test:unit, docs:guard, docs:coherence, build, typecheck, lint. It opens with a loud, non-blocking warning when the machine is saturated (load ≥ 4 per CPU; `preverify` → `scripts/preflight-puerta-barata.mjs`): it names the top CPU consumers and the two clock-bound tests that can go red regardless of your change, and a run that passes under load is still valid
- `npm run preflight:scope -- --run` before a push (gates + AOT builds, ~8 min; the e2e suites run only in CI since DD-60, so run by hand ONLY the tests of the block you touched (the spec files you added or changed and the ones for that screen, plus the sweeps of those screens with `npm run e2e:barridos -- --grep "<route>|<route>"`; never the whole suite: CI runs it, DD-154, DD-155); it writes the `.preflight-ok` mark the push hook requires; the `--` is required, without it npm swallows the flag and the script only PRINTS the lane), then `npm run ci:verdict` after it. Its cheap gate stops it in the first second when a generated file is stale (`audit:components`, `audit:doc-snippets`, `usage:check`) and names the fix; and if it ends warning about sc-docs captures the change moves, push, run the `visual-baselines` workflow with `rama=<branch>` and look at each PNG BEFORE opening the PR (a bot commit on an open PR leaves its CI without jobs). The warning prints even when the chain dies early, and `bash-guard` denies `gh pr create` while a capture is still pending (#494: a red unrelated to the change stopped the chain, the push skipped it, and the PR opened with a stale `sectioncard-linux.png`). The hooks in `.claude/settings.json` (`scripts/hooks/`) enforce this and deny the exact commands LEARNINGS #7, #11 and #12 were written about; `# sc:ok` on a command is the explicit exit, and you say so in the message. `correction-capture` (UserPromptSubmit) logs every message of Rafa's that sounds like a correction to `correcciones.jsonl` and asks you to name the rule that already covered it (`npm run correcciones` counts that log by type —spacing and alignment, color, copy, behaviour, process— on the machine where it lives), and on a closing message ("cerramos") tells you to invoke `reflect`; `/reflect` reads that log first and routes each correction with `--enrutar <id> <destino> "<motivo>"` — the Stop hook blocks the close while any is unrouted, y también si el mensaje final no lleva el parte de cierre (§Session-Close Protocol, paso 6); and `docs:coherence` escalates any LEARNINGS rule broken in ≥3 sessions that is still prose (CHECK K), caps the agent memory (CHECK N) and demands a red test per `verify` script (CHECK O). En una sesión cloud, `cloud-node.sh` (SessionStart) pone el Node del `.nvmrc` —el contenedor trae uno más viejo que el que pide Angular—, hace `npm ci` si el clon llega sin `node_modules`, completa el clon superficial con sus etiquetas (las piden `audit:commit-attribution` y `explorations:check`) y define `SC_CHROMIUM` con el Chromium del contenedor, que las configs de Playwright lanzan en vez de la build que no viene (`scripts/playwright-navegador.mjs`); y `cloud-identity.mjs` (SessionStart), si el clon firmaría como la herramienta, firma con la cuenta del mantenedor y sin la firma de su clave (DD-134).

### Pull requests y commits (el repo es público)

Decisión de Rafa, 2026-09-14. La portada de un PR y un mensaje de commit son documentos del
proyecto, y los lee cualquiera:

- **El resumen llano de arriba va sin destinatario**: `**En resumen:**`, nunca un rótulo con el
  nombre de Rafa. El parte dirigido a él es el del CHAT al cerrar (§Session-Close Protocol,
  paso 6); llevarlo al PR fue un desliz que se repitió en 9 PRs (#146-#167).
- **Sin atribución de la herramienta**: ni «Generated with Claude Code», ni `Co-Authored-By: Claude`,
  ni el enlace `claude.ai/code/session_…`. Los apaga `attribution` en `.claude/settings.json`
  (y en el `~/.claude/settings.json` de Rafa), y `bash-guard` deniega un `git commit` o
  `gh pr create|edit` que los lleve escritos a mano. En una sesión cloud el PR se crea por MCP y el
  servidor añade el pie igual (#256, #262, #265): `pr-footer-guard` pide quitarlo en cuanto se crea.
- **Los commits firman con la cuenta del mantenedor (DD-134), y así el squash no suma coautores.** Al fundir por
  squash con el mensaje por defecto, GitHub añade como coautor a cada autor de commit que no es quien funde; la
  nube firmaba como la herramienta, y cinco fusiones de `main` salieron con ella de coautora (#223, #224, #266,
  #267, #270) sin que la línea estuviera en su rama. En la nube la identidad la fija `cloud-identity.mjs` al
  arrancar; en local, la config de git del repo. `audit:commit-attribution` (en `verify`) pone rojo un commit
  de la rama con el correo de la herramienta o con una línea de atribución. Quien funde sin mirar el mensaje
  lo escribe: el robot de la auditoría con `--subject` y `--body` (`scripts/mensaje-squash.mjs`), una sesión por
  MCP con título y cuerpo. La autofusión de GitHub no deja escribirlo, así que no se usa (#268).
- **Un lote planificado, un PR (DD-154).** Varios bloques de un mismo frente van en una rama, un commit por
  bloque con su prueba roja y su DD, y un solo PR al final: `preflight:scope` una vez sobre el árbol final y
  las CI del PR y de `main` una vez por lote. Cada PR paga su CI y la de `main` sea cual sea su tamaño: unos
  30 minutos cuando se decidió (medido el 2026-10-02) y unos 16 por pasada hoy (mediana de las 21 pasadas
  completas y en verde entre las 30 últimas, 2026-11-29), y seis bloques en seis PR son seis veces ese peaje. El PR conserva el commit de cada
  bloque, que es por donde se revisa y se deshace uno. El mensaje del squash de un lote lleva la salida de
  `npm run tiempos -- <PR> --desde <HH:MM del feedback>`: así la serie de tiempos queda en `git log` y los
  lotes se comparan entre sí (2026-10-04).
  Un cambio que solo toca documentación puede ir en su propio PR, un tema por PR, aunque sea parte de un
  lote: su CI se salta las pruebas largas y tarda uno o dos minutos (DD-270).
- **Cada commit lleva su «Por qué»**, no solo su qué. El título dice el cambio; el cuerpo dice qué
  problema resuelve y qué se descartó. Norma de Rafa del 2026-09-16: el título envejece bien, pero
  el motivo solo lo sabe quien estuvo ahí, y dentro de un mes el `git log` es lo único que queda.

### Voz del código (el repo es público)

Norma del 2026-09-24 (DD-120). Un comentario, un commit o una portada de PR explican el **criterio** que
sostiene el cambio, no quién lo pidió. Se escriben como los escribiría un UX engineer o alguien de
DesignOps en un repo que lee cualquiera:

- **Sin nombres de personas**: ni «(Nombre, 2026-09-18)», ni «X pidió / decidió / detectó», ni
  «decisión de X». Tampoco de colegas: por su rol («diseño del Kit»).
- **La procedencia es la fuente**: DD-NN, el ticket (SISMAC-NNNN) o el nodo de Figma. Si no la hay y
  la línea registra una DECISIÓN, «decisión de producto (fecha)»: es lo que le dice a un agente que
  no la deshaga a la ligera, la señal que antes daba el nombre. La fecha sola solo data un hecho.
- **Sin citas literales de conversación, tampoco en la documentación**: la cita pasa al criterio
  que expresaba, con su misma fuerza y alcance. «esto se ve torcido» → «alineación óptica (QA
  visual, 2026-09-24)»; «no sé qué se puede pulsar» → «sin affordance de clic». En los `.md`, quien
  decide puede quedar nombrado; sus palabras tal cual, no, salvo que sean DATO de un detector (las
  frases que prueba `correction-capture`) o la frase que la propia regla usa tal cual como
  disparador o pregunta de control. Vocabulario: revisión visual, QA visual, decisión de producto, criterio del
  sistema, jerarquía, densidad, affordance, consistencia entre pantallas.
- **Figma se trabaja como design engineering, no como ilustración**: una pantalla se maqueta, se compone o se monta
  con componentes; no se «dibuja». Vale para el chat, la documentación y las notas del fichero («la maqueta», no «el
  dibujo»).
- **Las notas de Figma las lee desarrollo, que no ve nuestro código**: nombran piezas del DS de desarrollo
  (ui.smart-contact.com), de PrimeNG o del Kit, nunca componentes, ficheros, variables o DD que solo existen en este
  repo (`sc-list-page`, «SCSS del hub», `--sc-label-*`, «DD-239»). Y cuentan solo lo que el dev hace: cómo se montó el
  Figma (limitaciones del Kit, «componente local», «Por decidir») no va en la entrega, se comprueba y se apunta en
  `figma-pendiente` (ficha 53). **Antes de dar por entregada una página del Supervisor**, `node tools/figma-revision.mjs
  "<página>"` y se ejecuta lo que imprime: costuras, textos sin text style y filas de menú apretadas tienen que salir
  vacíos (se limpiaron el 2026-11-04; tres de las cinco limitaciones anotadas ya eran falsas). Desde el 2026-11-24 la
  misma revisión mira también cómo está montada cada pantalla: §«Maquetar en Figma desde el código».
- **Los hooks, al hablarle al agente**, dicen «el usuario».
- **La excepción es el nombre como DATO**, nunca como firma: el agente de demo con el nombre del
  autor está puesto a propósito (`audit-seed-pii.mjs`). Cada caso va declarado con su motivo en
  `DATO_PERMITIDO`.
- **Todo sigue ubicable.** Para volver a una decisión, en este orden: su DD en `docs/DECISIONS.md` (entera, en
  `docs/DECISIONS-HISTORIAL.md`);
  `git grep -n -i "de producto"` lista las que solo viven en el código; `git blame` lleva al commit
  y al PR (GitHub salta solo los barridos de `.git-blame-ignore-revs`; en local, añade
  `--ignore-revs-file .git-blame-ignore-revs`); el hand-off del frente, por la fecha; y
  `git log -S'<texto>'` recupera la redacción original, citas incluidas. Un barrido masivo de
  comentarios entra en `.git-blame-ignore-revs`, o el `blame` apunta al barrido y no a la decisión.

⚙️ `audit:personal-names` (en `verify`) lo mira en todo fichero de código, y `bash-guard` deniega
un `git commit` o `gh pr create|edit` con el nombre. La documentación de proceso (`.md`) queda
fuera del gate. Nació con 197 menciones en código y el «Por qué» de 28 de los últimos 60 commits
contando quién lo había pedido.

---

## Token Strategy

Priority order:
1. component tokens (layer 4, e.g. `--sc-dialog-bg`)
2. semantic tokens (layer 2, e.g. `--sc-text-primary`, `--sc-bg-surface`)
3. foundation/primitive tokens (layer 1) only through their semantic aliases

### Scale (single source: 14-base v/14)
- The metric scale is generated from the Kit export as `--sc-scale-*`
  primitives, emitted in rem (design px / 16, design px kept in a comment).
- Components consume the semantic alias `--sc-spacing-*`, never `--sc-scale-*`
  directly. Examples: `--sc-spacing-0-5` (7px design), `--sc-spacing-0-75`
  (10.5px), `--sc-spacing-1` (14px), `--sc-spacing-1-5` (21px).
- No manual arithmetic in SCSS: use `var(--sc-spacing-*)` directly. Never
  write `calc(var(--token)/16*1rem)` — tokens are already rem.
- `font-size` ALWAYS comes from a `--sc-font-size-*` token (rounded ramp
  12/14/16/18/20/24/32/48).
- The retired 8-point unitless tokens (`--sc-spacing-50/100/200`,
  `--sc-space-*`) do not exist in this DS. Do not reintroduce them
  (`tokens:guard` blocks them).

### Architecture boundary
- `--sc-*` tokens are the public SmartContact design-system contract.
- `--p-*` PrimeNG variables belong exclusively to the preset
  (`projects/ui-smartcontact/src/lib/theme/sc-preset/`). Components and apps
  never consume `--p-*`.
- PrimeNG palette alignment happens through
  `projects/ui-smartcontact/src/lib/theme/sc-preset/base.ts`, which points
  each PrimeNG color family to `var(--sc-color-*)` (no hex in the preset).
  Do not copy palette values into component SCSS or preset files.
- The default dark mode selector is `.sc-dark` (configured by
  `provideSmartContactUi()`).

---

## Output Requirements

Every generated component MUST include:

- standalone Angular component
- TS (typed inputs/outputs)
- HTML (clean structure)
- SCSS using tokens
- its own entry point: `src/lib/components/<name>/index.ts`, `projects/ui-smartcontact/<name>/ng-package.json`
  pointing to it, and one `export * from '@smartcontact-hub/components/<name>'` line in `public-api.ts`; other
  components are imported by their entry name, never by relative path (DD-266, package README «Trozos»)
- documentation page in `sc-docs`, with its route registered and the navigation updated
- `npm run verify` passing: no broken imports, no dead routes

---

## Documentation Rules

Docs MUST:
- match the existing `projects/sc-docs` page style (see `src/app/pages/`)
- use real API
- include variants, states, usage, API
- not invent features

**Para LEER un componente entero, sin abrir cinco ficheros** (DD-202): `npm run docs:ia` escribe en
`projects/sc-docs/public/ia/<ficha>.md` su ficha en texto (cuándo, estado, importar, propiedades, cada story con su código
y su enlace, anatomía, dónde se usa) y el índice en `projects/sc-docs/public/llms.txt`. No se versionan: se generan en cada
build, y publicadas viven en `sc-doc.pages.dev/llms.txt` y `/ia/<ficha>.md`. Para ENSEÑAR o capturar una story concreta,
su dirección: `/#/components/<ficha>?historia=<nombre>` (`&args=clave:valor;otra:!true` siembra el Playground, `&solo=1`
la pinta sin el marco). El lienzo trae ancho (iframe con el viewport real), medir, contornos, accesibilidad (axe, el
mismo tope que `e2e/sc-docs-a11y.spec.ts`) y «Todas las combinaciones», y los controles van en un panel a la derecha
(`story-panel.component.ts`) que marca lo tocado; una ficha nueva lo tiene todo sin hacer nada.

---

## Reference Components

Primary references:
- `sc-button`
- `sc-toggleswitch`
- `sc-inputtext`
- `sc-dynamic-dialog`

These define:
- API shape
- styling
- state handling
- wrapper patterns

**API era — signals, always (DD-38).** Declare inputs with `input()` /
`input.required()` / `model()`, outputs with `output()`, queries with
`viewChild()/contentChild()`, and derived state with `computed()` — never a
getter. Booleans take `{ transform: booleanAttribute }`. `@Input()/@Output()`
is frozen: no library component declares it any more, and `LEGACY_PENDIENTES`
(`scripts/audit-api-era.mjs`), the list of the ones that were allowed to, has been
empty since 2026-08-30 and never grows — `npm run audit:api-era` fails if anything
declares the old API. Until
2026-08-14 the references above straddled both eras, so the pattern an agent
copied depended on which file it opened first; `sc-button` is now the canonical
example of the target era.

---

## Anti-Patterns

❌ Hardcoded values  
❌ Inline styles  
❌ Fake tokens  
❌ `calc(var(--token)/16*1rem)` conversions (tokens are already rem)  
❌ 8-point names (`--sc-space-*`, `--sc-spacing-200`)  
❌ `--p-*` outside the preset  
❌ `@Input()/@Output()` in anything new (signals era — DD-38)  
❌ Ignoring reference components  
❌ Duplicating logic  
❌ Breaking PrimeNG behavior  

---

## Failure Conditions

Stop or limit output if:
- tokens do not exist (do not invent them: limit the implementation)
- API is unclear
- repo structure is inconsistent

Do NOT invent solutions.

---

## Session-Close Protocol

When the user signals the end of a session — **"cerramos"**, **"lo dejamos"**,
**"paramos aquí"**, **"hasta mañana"**, **"nos vemos"**, or any equivalent cue — run
this wrap-up routine **without asking permission first**:

1. `git status` → if there are uncommitted changes, commit them per lote with a
   Conventional-Commits message summarising what landed (`git add -A`: `.claude/worktrees` and
   `settings.local.json` are already ignored; `.claude/settings.json` and `.claude/skills` ARE
   versioned, they carry the hooks and skills everyone runs).
2. `git push` your branch, open or update its PR and confirm CI is green by READING it
   (`npm run ci:verdict`; the gate — see Mandatory Workflow). Nothing is pushed to `main`: it is protected
   and everything lands through a PR, merged as *Pull requests y commits* says.
3. **Rewrite the hand-off of YOUR frente — `docs/handoff/<frente>.md` — and ONLY that file.**
   It is volatile: it gets overwritten, not appended (current state + ordered next steps + its
   own `HEAD <sha>` seal). **Never touch another frente's hand-off**, and leave
   `NEXT-SESSION.md` alone unless a frente is born or retired (it is just the index).
   *Why one file per frente:* the user keeps several sessions open on this repo at once. One
   shared file means whoever closes second overwrites the other's hand-off — the old protocol
   literally instructed it. Separate files cannot clobber each other and git merges them without
   a conflict, so this holds without anyone having to remember it.
4. If the session locked in a **load-bearing decision** (changes architecture, discards
   an alternative, sets a project-wide rule), add the full entry at the top of
   [`docs/DECISIONS-HISTORIAL.md`](docs/DECISIONS-HISTORIAL.md) in DD-N format with **WHY** and
   **WHAT-WAS-DISCARDED-AND-WHY**, and its one line in [`docs/DECISIONS.md`](docs/DECISIONS.md) (by topic if it
   changes how a screen is composed, otherwise in «El resto»; DD-288, `docs:coherence` checks every DD has its line).
5. **Work that is RETIRED gets archived with a tag, never just deleted.** If the session drops
   a branch that will not be merged, tag it first and push the tag:
   `git tag -a archive/<nombre> <sha>` with a message saying **what it is, why it existed, and
   why it is being retired**, then delete the branch. Deleting alone leaves the commits
   unreachable: the local reflog prunes them in ~30-90 days, and GitHub serving them by SHA is
   observed behaviour, not a written guarantee. A tag is a permanent ref — the work stays
   recoverable for good (`git tag -l 'archive/*'`, then
   `git switch -c <rama> archive/<nombre>`) without cluttering the branch list.
   *First use (2026-08-13):* `archive/informes-datareports` — the native Informes replica,
   built because the real screen lives in a cross-origin iframe that `html.to.design` cannot
   capture; retired once it had served that purpose. Never merged to `main`.
6. **El parte de cierre: es lo único que Rafa lee.** No abre el diff ni el PR; lo que le llega es
   este mensaje. Tres líneas fijas, cortas y en su idioma, en este orden (lo exige el hook de Stop,
   `scripts/hooks/stop-guard.mjs`, que bloquea el cierre si falta alguna):

   ```
   **Cierre**
   - Qué cambia: <qué pasa a partir de ahora, en una frase>
   - En qué te ayuda: <el problema concreto que ya no vuelve; sin jerga: ni «hook», ni «gate», ni «commit»>
   - Tú tienes que: <decisión suya o paso fuera del repo (Cloudflare, Jira, Figma); borra la línea si no hay nada>
   - Rastro: <PR/sha · veredicto del CI LEÍDO · docs/handoff/<frente>.md>
   - Seguro cerrar: <«sí» o «no» y por qué, en una frase: qué queda colgando o quién lo recoge>
   ```

   «Tú tienes que» es opcional y desaparece si no hay nada; las otras cuatro no. Tope de 200
   caracteres por línea, y el porqué se dice en efecto, no en pieza: si solo sabes explicarlo
   nombrando el hook, todavía no lo has entendido tú.

   **«Seguro cerrar» no te la crees tú: la mide el hook.** Antes de dejar pasar el cierre lee el
   árbol (ficheros sin commitear, commits sin pushear, rama que no está en el remoto) y, si has
   escrito «sí» con algo colgando, bloquea y te enseña QUÉ cuelga. Es la pregunta que Rafa se hace
   de verdad al cerrar la ventana: *¿se pierde algo, o está todo donde otro agente pueda
   recogerlo?* Un «todo subido» afirmado sin mirar es la regla #17 en su versión más cara, porque
   el contexto de la sesión no vuelve. Si es «no», la frase dice qué falta y quién lo recoge (el
   hand-off del frente, el PR abierto). Lo que main ya lleva no cuelga: tras fundir por squash
   GitHub borra la rama, y antes de contarla como «sin subir» el hook mira si fundirla en
   `origin/main` cambiaría algo (sin `fetch`: con el `origin/main` que tengas). Si no cambia nada,
   es «sí».
   *Por qué existe:* el coste de Rafa no son mis vueltas, son los defectos que le llegan. Un cierre
   de trámite («pusheado, CI verde») cuenta el trámite y esconde lo único que decide algo: si esto
   le sirve, si le va a estorbar y si le toca hacer algo a él. (Petición suya, 2026-09-10.)

**Cuando se FUNDE un PR, limpia sin preguntar.** Borra la rama remota
(`gh pr merge --delete-branch`; en la nube se funde por MCP y GitHub la borra), las ramas locales que queden y el worktree, en el mismo turno
y sin pedir permiso: el trabajo vive en `main`, no en la carpeta ni en la rama, y pedir
autorización para la limpieza de algo ya fundido es fricción pura. En Orca, el worktree activo
se borra desde dentro con `orca worktree rm --worktree active --force --json`, y es lo ÚLTIMO
del turno porque se lleva la sesión por delante. (Norma de Rafa, 2026-09-09.)

⚠️ **Excepción absoluta: las ramas `proto/*` no se borran NUNCA.** Son las versiones congeladas
que se pegan en Jira y Confluence (ver [`docs/PROTOTIPOS.md`](docs/PROTOTIPOS.md)). No se
mergean, así que no casan con «rama de PR fundido», pero queda escrito por si acaso: borrar una
tumba la URL que un desarrollador tiene abierta en su ticket. La etiqueta git sobreviviría; la
URL, no.

**Why this exists.** Every session must leave the repo with both the code *and* a written
trail of how we got there, so the next session — and any future contributor — never has to
re-derive context from `git log` alone. See [`docs/DOCS-INDEX.md`](docs/DOCS-INDEX.md) for
which doc owns what.

---

## Known Traps — do not repeat

A self-improving repo writes down each trap the moment it bites, so it is paid for once.
Each entry: **what bites → the rule → why**. Append here when a new one is found.

- **Wrong Figma bridge.** *Bites:* reaching for `mcp__ClaudeTalkToFigma__*` (channel-based,
  not running) gives endless "Not connected". *Rule:* the live write-bridge is
  **`mcp__figma-console__*`** (Figma Console MCP, WebSocket on `localhost:9223`) — see *Figma MCP
  Bridge* below. *Why:* two sessions lost asking for a "channel" that does not exist in this setup.
- **"The Figma MCP" is three servers, and they fail independently.** *Bites:* on 2026-08-13
  `whoami` on the cloud server returned "connection invalidated", and that was reported as
  *the official MCP is down* — but `mcp__Figma__get_metadata` was reading the file fine the
  whole time. *Rule:* probe the half you actually need; never generalise one server's failure
  to the others. *Why:* they are genuinely different services — see the table below.
  ↔ *La regla de proceso, con su evidencia: `LEARNINGS.md` **#1** (corolario s27).*
- **A Playwright locator with no action timeout does not reject: it WAITS, and a `.catch()`
  never saves you.** *Bites:* `screenshotBaseline()` opened with
  `page.locator('.sb-shell__side').evaluate(...).catch(() => undefined)`. That class stopped
  being rendered by the sc-docs shell (it survives only in `storybook.scss`), so the locator
  waited forever, the `.catch` never fired, and **all 25 visual baselines hung for their full
  60 s without ever capturing** — for weeks. The symptom looks nothing like the cause:
  `Test timeout exceeded` + `screencast.hideOverlays: Target page … closed`, and **no
  `-actual.png` / `-diff.png`**, because the comparison never happened. *Rule:* any locator
  used as best-effort cleanup needs an explicit `{ timeout: N }`, or must not be a locator at
  all — prefer `page.evaluate` over the document when the step is DOM housekeeping and not an
  assertion. *Why:* `.catch()` on a promise that never settles is not a fallback, it is a
  silent deadlock; and the local net was dead while nobody could tell, because
  `screenshotBaseline` returns early under `CI` so the CI never sees these at all. Cazado con un
  control, no adivinado (2026-09-06): `sc-badge`, untouched, failed identically, and the same
  `toHaveScreenshot` on the same page WITHOUT that preamble passed in 2.3 s.
- **An e2e test depends on `.sc-inputtext__msg--error` as a public contract.** *Bites:* renaming
  or restructuring that class inside `sc-inputtext` breaks `e2e/supervisor/category-modal.spec.ts:52`
  (verified 2026-08-13), and the failure looks like a modal bug rather than a CSS rename. *Rule:*
  treat intra-component classes that a spec asserts on as API — grep `e2e/` for the class before
  touching it. *Why:* rescued from the convergence plan before deleting it; it was the kind of
  detail whose loss makes a refactor fail for no visible reason.
- **`columns` in a datatable must be a `computed()` reading the `viewChild<TemplateRef>`.** *Bites:*
  those refs resolve LATE; assigning `columns` eagerly can block the render until they resolve.
  *Rule:* wrap in `computed()`. Reference implementation:
  `projects/agent/src/app/components/call-table/call-table.component.ts`.
- **Rasters can't be imported into Figma by code.** *Bites:* the plugin sandbox blocks
  `createImageAsync`/`fetch` to localhost, `set_image_fill` is unimplemented, and a
  hand-transcribed base64 corrupts ("Invalid base64 string"). *Rule:* leave an auto-layout
  **drop-zone** and let the user drag the PNG in. Native vectors/swatches *do* render fine
  from code. *Why:* burned time brute-forcing every import path before accepting it.
- **The Theme Designer plugin pushes 2 commits** (token export + `.theme-designer/`).
  *Rule:* the `tokens-sync` workflow works **off `main`** and resets its own branch — it never
  races the plugin's branch. *Why:* a non-fast-forward push race the first time.
- **Never delete the `design-tokens-sync` branch.** *Bites:* deleting it "to clean up" leaves the
  Theme Designer plugin with **no target** — its push silently no-ops (no branch → no run → no PR)
  and the operator's token change just vanishes. *Rule:* the branch is **long-lived**; the
  `tokens-sync` workflow self-heals it (force-reset to `main + cambio`). Leave it. If it ever needs
  resetting, push main onto it (`git push origin main:design-tokens-sync`), **never** delete it.
  *Why:* deleted it after a loop test → the operator's next plugin push left zero trace, looked like
  the plugin broke. [[integration-glue-full-loop]]: don't touch what an external actor depends on.
- **Two-strikes rule.** *Bites:* insisting on a blocked approach. *Rule:* if two distinct
  attempts at the same sub-goal fail, **stop** — state the blocker, then pivot or ask. Do not
  keep grinding. *Why:* stubbornness, not lack of skill, is what wastes a session.
- **Check the docs before calling something "new architecture".** *Rule:* grep `docs/` +
  [`docs/DOCS-INDEX.md`](docs/DOCS-INDEX.md) first — most flows (token pipeline, Theme Designer
  round-trip) are already designed. *Why:* over-architecting a documented flow twice.
- **Verify live external state before an operator action — don't trust the hand-off doc.**
  *Bites:* told the user to publish 0.2.0 when all 3 packages were already at 0.2.0, trusting
  NEXT-SESSION/memory's "pending publish" instead of checking the registry. *Rule:* before
  asking the user to run an operator action (publish, deploy, install), VERIFY the real state
  (`gh api …/versions`, `npm view`, etc.). The hand-off can be stale. *Why:* the mechanism
  (authed `gh`) was available and unused — cost the user a needless command.
- **`[skip ci]` on the `tokens-sync` reset commit freezes the Cloudflare preview.** *Bites:* the
  workflow's canonical reset commit carried `[skip ci]` "to avoid re-triggering" — but a `GITHUB_TOKEN`
  push **already can't** re-trigger a workflow (GitHub's own non-recursion rule), so it was redundant,
  and **Cloudflare Pages also honors `[skip ci]`** → it skipped the branch build → the per-branch
  preview stayed frozen on the OLD value (prod — built from `main`'s no-skip merge commit — showed the
  change; the preview did not). *Rule:* **never** put `[skip ci]`/`[ci skip]`/`[skip-ci]` on the
  `design-tokens-sync` reset commit. The loop is protected by the `GITHUB_TOKEN` non-recursion rule, not
  by skip tokens. The per-branch preview is exactly what the designer reviews — its build must not be
  skipped. *Why:* an operator pushed a radius change, saw it live in prod but frozen in the preview
  link — looked broken (fixed in `ce49d16`). [[integration-glue-full-loop]]: green pieces ≠ working
  loop — verify the actual served output, not just the run status.
- **Theme Designer plugin: `"… does not match <sha>"` = stale cached SHA, not a repo problem.** *Bites:*
  the plugin caches the file blob SHA of `kit-export-dtcg.json`; the workflow rewrites the branch after
  every push, and rapid back-to-back pushes (or a cancelled/failed run that didn't reset) leave the
  plugin's cached SHA pointing at a version that's gone → GitHub's contents API rejects with `does not
  match`. *Rule:* the operator **re-opens the plugin** (close + re-run from Figma's plugin menu) so it
  re-fetches the current SHA, then pushes. If it persists, reset the branch to a clean state
  (`git push --force origin main:design-tokens-sync`) so the plugin re-reads a stable target. *Why:*
  rapid token-testing churned the branch; the operator hit an opaque error mid-iteration.
  [[integration-glue-full-loop]]. **Diagnostic for "I pushed but nothing happened":** a real change
  triggers a `tokens-sync` run within seconds — no new run = the push carried no diff (Figma == branch),
  GitHub accepts it as a no-op.

### Trampas de CSS / medición / testing (destiladas de las sesiones de componentes)

- **Geometría ≠ color.** `main.bottom - page.bottom` dice cuántos px quedan bajo el
  contenido, NO de qué color son (si el `:host` de la página se estira, los pinta él).
  Para «¿qué ve el usuario ahí?»: `elementFromPoint` + subir al primer ancestro con alfa 1.
  ↔ `LEARNINGS.md` **#2** (corolario A).*
- **`color-mix` computa a `color(srgb …)`, no a `rgb()`.** Cualquier parser de `rgb()`/hex
  devuelve basura ahí. No lo escribas: `e2e/shared/color.ts` convierte en el canvas, compone
  las capas translúcidas y se niega a una `var()`, que el canvas no resuelve.
  ↔ `LEARNINGS.md` **#2** (+ corolario B).*
- **Cambiar solo el hash no recarga sc-docs.** Tras `page.goto('/#/ruta')` sigue pintada la página
  anterior, con su `main h1`, hasta que llega el trozo diferido de la nueva: esperar a `main h1` no
  espera a nada, y se mide la vieja con el nombre de la nueva. Para recorrer rutas, `irARuta` de
  `e2e/shared/navegar.ts`. ↔ `LEARNINGS.md` **#1**.*
- **Una regla encapsulada de componente le gana a una global.** Antes de bautizar una clase
  compartida, `grep` el nombre en los `.scss` de componente (hubo `.page__title` muerto en
  ~9 hojas con tamaños distintos).
- **Un `:host` de página sin `height: 100%` deja ver el shell por debajo.** Defecto LATENTE
  mientras el contenido llegue abajo: mira la regla, no fíes en «se ve bien».
- **Las baselines visuales son `-linux.png` y las compara el CI** (job `e2e-smoke` de
  `ci.yml`); en un Mac `screenshotBaseline()` se salta sola. Un cambio visual de sc-docs, si es
  deliberado, se regenera con el workflow `visual-baselines` (Actions → `workflow_dispatch`) y
  se MIRA el diff de imagen en su PR; el robot `tokens-sync` las apaga
  (`SC_SKIP_VISUAL_BASELINES=1`) porque no sabe regenerarlas. Antes eran `-darwin` y no las
  corría nadie: se pudrieron 213 commits.
  ↔ `LEARNINGS.md` **#5**.*
- **La paleta `--sc-color-*` NO se remapea en oscuro** (cero definiciones en `07-dark.css`).
  Usarla en un `background`/`color` de página es escribir un valor fijo → ilegible en un tema.
- **Un token de FONDO no es de texto, ni al revés.** `--sc-bg-primary` como `color:` → 3.39:1;
  `--sc-text-info` como `background:` → 3.15. Cuelan en claro y rompen en oscuro.
- **`npm run verify` reescribe `dist/` bajo un `ng serve` vivo** y lo deja con `Cannot find
  module '@smartcontact-hub/components'`; el server sigue sirviendo el bundle ANTERIOR. Tras un
  `verify`, reinicia el dev server antes de volver a medir. ↔ `LEARNINGS.md` **#5**.*
- **El `pTooltip` de PrimeNG, por defecto, NO sale al enfocar con teclado** (`tooltipEvent: 'hover'`;
  medido en PrimeNG 22.1). Si el tooltip dice algo que el teclado necesita, `tooltipEvent="both"`;
  el de un botón de solo icono ya lo pone `sc-button` (DD-200). Lo vigila `audit:icons`.
- **Los iconos Material son LIGATURAS** (llegan al DOM como texto): umbral de contraste 1.4.11
  (3:1), no 4.5. Y salen en `innerText` aunque estén bien pintados → para comprobar que la
  fuente cargó, mira la imagen, no el texto.
- **`waitForLoadState('networkidle')` sin acotar puede tumbar el CI sin fallar ninguna
  aserción** (agota el timeout del `goto`). Acótalo a ~10s sin `throw`. sc-docs baja 3,9 MB de
  fuente + chunks perezosos.
- **`table-layout`:** `main.scss` fuerza `fixed` en `table.table`; `sc-datatable` es `auto` →
  columnas recolocadas al migrar (la piel `.list-table` lo corrige). Y **PrimeNG pinta SIEMPRE
  la banda de `caption`** → franja vacía sobre la cabecera. ↔ `LEARNINGS.md` **#2**.*
- **Los `<td>` los pinta el DS**: reglas encapsuladas de página a `.table__td-*` dejan de
  aplicar; usa un `cellTemplate` con su `<span>`. **La casilla de PrimeNG mide 17,5px** (nativa
  15,75): con `table-layout: auto` ensancha la columna 2px.
- **`sc-docs` enruta por HASH** (`/#/components/x`): sin la almohadilla el deep-link rompe los
  assets y la app no arranca. **`http-server` no hace fallback SPA**: para rutas profundas,
  `ng serve`.
- **El tema oscuro se activa con `.sc-dark` en `<html>`** vía `localStorage sc-theme`
  (ThemeService); ponerlo a mano no vale (el servicio lo revierte).
- **`borderBottomColor` existe aunque el ancho sea 0** (vale `currentColor`): mide también
  `borderBottomWidth`. **La fuente de iconos pesa 3,9 MB**: espera `document.fonts.ready` +
  `document.fonts.load(...)` antes de medir/capturar.
- **El dev server sirve el DS COMPILADO**: tocar `projects/ui-smartcontact*/src` no se ve hasta
  `build:components` + **reiniciar** (una recarga dura no basta). **`export-clean` se salta con
  `CI=1`.** ↔ `LEARNINGS.md` **#5**.*
- **Sin backticks en mensajes de commit**; usa `-F -` con heredoc. **Nada de `page.reload()`**
  en journeys de memory (stores en RAM).
- **`npm run e2e` pisa `public/usage/*.png`** y `usage:capture` reescribe `_usage-raw.json`:
  para capturar, script aislado con la API de Playwright.
- **Añadir o quitar un `<sc-*>` desfasa `audit:components`** → `node
  scripts/component-audit.mjs --write` + commitea `docs/inventory.md` y `docs/_component-status.json`. ↔ `LEARNINGS.md` **#7**.*

---

## Maquetar en Figma desde el código

Vale para cada pantalla que un agente pasa del prototipo a un fichero de Figma (el del Supervisor,
`Hjyy41SYKqcRuIzCGggfYH`, o cualquier otro), con `figma_execute` o `use_figma`. La maqueta la lee desarrollo, que
construye lo que ve: montada a mano, enseña valores que el Kit no tiene y que luego no cuadran con la app. Nace de la
página Equipos (SISMAC-4453), medida el 2026-11-24: las etiquetas iban en textos sueltos con la propiedad del input
apagada, el estado inválido se pintaba a mano y el input traía letra que el Kit no tiene (ficha 72 de
`docs/figma-pendiente.md`).

1. **Una pieza del DS es una instancia con sus propiedades, nunca un marco al lado.** Antes de montar un campo, lee
   `componentProperties` de la instancia y enciende lo que la app enseña: la etiqueta en `Show Label` + `Label`, la ayuda
   o el error en `Show Helper` + `Helper Text`, el tamaño en `Size`, el estado en su variante (`Invalid`, `Disabled`,
   `Filled`, `State`). Un texto suelto encima o debajo de un campo con su etiqueta o su ayuda apagada es un fallo.
   Antes de cambiar cualquier valor de una instancia, se busca la variante o la propiedad que ya lo hace: para eso
   están. Retocar la instancia es el último recurso y lleva ficha en `figma-pendiente`.
2. **Nada a mano: todo valor sale de un estilo o de una variable.** Cada texto lleva uno de los 14 text styles. Color,
   padding, separación y radio van atados a una variable del Kit (`setBoundVariable`, `setBoundVariableForPaint`). No se
   escribe `fontSize`, un `fills` con hex ni un `paddingLeft` sin variable, tampoco «para que se parezca».
3. **Solo valores del Kit**, y el Kit es `projects/design-tokens/scripts/kit-export-dtcg.json`, no lo que trae un
   componente ni otra maqueta: letra 12 · 14 · 16 (la base es 14; en `sm`, 12: `form.field.sm.font.size`,
   `inputtext.sm.font.size`, `iftalabel.font.size`), interlineado 18 · 20 · 24, espacios de la escala 14-base.
4. **El componente manda sobre la maqueta, y lo que está mal en el componente lo corrige diseño en el Kit.** Si una
   instancia trae un valor fuera del Kit (hoy, el `inputtext`: etiqueta 15/21, placeholder 13,25 en `Small`), no se
   retoca la instancia: se deja como viene y se apunta en `docs/figma-pendiente.md`, con la capa, el valor de hoy, el del
   Kit y la variable a la que atarlo.
5. **El estado lo pone la variante, no un color.** Un campo inválido es `Invalid=True`. No se pinta a mano el
   placeholder ni la ayuda de rojo, ni se añade un texto rojo debajo. Si la variante no pinta lo que pinta la app (hoy la
   ayuda no se pone roja con `Invalid=True`), se usa tal cual y va a `figma-pendiente`.
6. **Una captura de la web no es una pantalla.** Lo que sale de `generate_figma_design` sirve de referencia al lado; la
   pantalla se monta con instancias del DS publicadas en la librería.
7. **Antes de dar la pantalla por montada**, `node tools/figma-revision.mjs <nodo>` (o `"<página>"`) y se ejecuta lo que
   imprime (con `figma_execute` y el `fileKey` del fichero, o con `use_figma`). Con el nodo no cambia de página; con la
   página, las listas de montaje miran solo las pantallas (los marcos que llevan la `sidebar`), no los tableros. Tienen
   que salir vacías `costuras`, `sinEstilo`, `menusApretados`, `camposAMano`, `sinVariable` y `fueraDelKit`;
   `retoques`, vacía o cada línea con su ficha en `figma-pendiente`. `componentesFueraDelKit` no se arregla en la
   pantalla: cada línea nueva va a `figma-pendiente` para diseño. El resultado va en el parte de cierre.

---

## Figma MCP Bridge (recorded)

The Figma source-of-truth file is **"Smart-Contact Design System"** (file key
`khNq9dJKNi13pNllrqm6dx`; it used to be called *"Smart-Contact Prime"* — same key).

**There is no single "Figma MCP". There are three servers, and each one can be down on its
own** — check the one you need before concluding anything (state verified 2026-08-13):

| Server | What it talks to | Gives you | Needs |
|---|---|---|---|
| `mcp__figma-console__*` | Desktop Bridge plugin, WebSocket `localhost:9223` | Everything: read **and write** (`figma_execute` runs JS with the `figma` global), screenshots, variables, comments | Figma Desktop open with the plugin running |
| `mcp__Figma__*` | The Figma **desktop app** | Read only: `get_metadata`, `get_design_context`, `get_screenshot`, `get_variable_defs` | Figma Desktop open |
| `mcp__acb3d14c-…__*` / `plugin:figma:figma` | `https://mcp.figma.com/mcp` (**cloud**) | `use_figma` (write), **remote library search** (`get_libraries`, `search_design_system`), Code Connect, FigJam diagrams | OAuth, and it is the **only one that works headless/cron** |

- **Default to `mcp__figma-console__*`.** It covers read and write on any Figma plan, and it is
  the one that is reliably up. `figma_get_status` with `probe:true` is the health check.
- **The cloud server is worth having for two things only:** searching *remote/published*
  libraries (icons that are not local, e.g. `more_vert`), and any run without Figma Desktop
  open. Before EVERY `use_figma` call, load the `figma-use` skill and pass `skillNames`.
- **The cloud server is registered TWICE, independently**: as a claude.ai connector
  (`mcp__acb3d14c-…__*`, reconnected from claude.ai connector settings) and as a Claude Code
  plugin (`plugin:figma:figma`, authenticated with `/mcp` in an interactive terminal).
  **Authenticating one does NOT authenticate the other** — measured 2026-08-13: the terminal
  plugin went to `✔ connected · 32 tools` while the app session's `whoami` still returned
  "connection invalidated".
- **Do NOT use `mcp__ClaudeTalkToFigma__*`** — a different, channel-based plugin that is not running.
- **`get_metadata` with no `nodeId` only lists the pages Figma has LOADED** (in s22: just
  `🖼 Cover`). That is not "the file has one page" — the file has **111 pages** (counted
  2026-08-13). To enumerate them all without switching page, run
  `await figma.loadAllPagesAsync()` then read `figma.root.children` inside `figma_execute`.
- **Node ids in docs go stale — resolve them before building on them.** DD-34 cited
  `Main Content 1:12381`; that node does not exist. Verify with `get_metadata` first.
- **Reconnect:** if the MCP server restarts, the panel still shows "MCP ready" but the socket is
  dead (`transport: none`, "No active file connected"). Re-run the plugin: Figma → *Plugins →
  Development → Figma Desktop Bridge*. (Via computer-use, Figma Desktop's bundle id is
  `com.figma.Desktop`; the name "Figma" does not resolve.)

**Figma is the source of truth — never write to it without leaving a record.** Every change to
the Figma file is logged in [`docs/guia-tokens.md`](docs/guia-tokens.md) → *Figma change-log*
(fecha · nodo/página · qué cambió · por qué · quién).

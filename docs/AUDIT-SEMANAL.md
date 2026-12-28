# Auditoría semanal — Smart Contact DS (backlog vivo)

> **Autogenerado** por la rutina cloud "Auditoría semanal"
> (`.claude/skills/auditoria-semanal/SKILL.md`). Es la versión de **juicio**, en
> cadencia, de `AUDIT-DEUDA-2026-06.md`: caza lo que los gates de `verify` no
> pueden ver (deuda de diseño + deriva semántica de docs). Cada run añade una
> sección fechada **arriba**; `[x]` = cerrado. Semana sin hallazgos reales → no
> hay sección nueva (la rutina no abre PR).
>
> ⚠️ **Este doc lo escanea `docs:coherence` en cada `verify`.** No cita nunca un
> `npm run …` ni un `scripts/….mjs` que no exista (rompería el CI). Los gates
> _propuestos_ se describen en prosa, sin su path. Ver §3 del skill.

---

## 2026-12-28

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la pasada del 2026-12-21 (#754 a #766 en `main`: Diseñador VUI, DD-303 y
> DD-305; Ley SAC, DD-304; ficha de agente, DD-306; Email, DD-307; el Lab); las claves i18n cambiadas en la
> semana (`vui.*`, tres de la cuenta de Email, el tope de franjas), leídas en los cuatro idiomas y las de `vui`
> buscadas en `projects/` (ninguna sin uso); el build de producción del Supervisor abierto con Chromium para los
> dos primeros hallazgos; R-34 de `handoff-ley-sac-bi.md` contra DD-304 (cuadra); la fila de Tree de
> `AUDIT-PRIMENG-CATALOGO.md` contra DD-303 (cuadra); las plantillas de `code-connect/` contra su doc; el
> script `verify` de `package.json` partido por `&&` (53, como dice `CLAUDE.md`); los hand-offs de
> `docs/handoff/` contra `NEXT-SESSION.md` (10 y 10); PRs abiertos por la API de GitHub;
> `npm run audit:cf-config` (los seis proyectos). No se marca que el último canal de un agente se quite en su
> ficha y no en la del grupo: es a propósito (DD-306). Las tres casillas de código del 2026-12-21 siguen
> abiertas, con las líneas movidas (medido hoy: `email-cuenta-editor-page.component.ts:426`,
> `agent-form-page.component.ts:597`; `horario-semana-vista.component.ts:639`, `:954` y `:1062`), y la de
> «données/dados» crece con los dos textos nuevos de la prueba de conexión (`fr.json:1285-1286` y
> `pt.json:1285-1286`: «Vérifiez les quatre champs», «Verifique os quatro campos»). También siguen las dos del
> `sc-datepicker` del 2026-12-14 y la de DD-283 (`DECISIONS-HISTORIAL.md:1230`).

### Deuda de código

- [ ] **P2** Un horario creado en el nodo con «Añadir horario» (en `/vui`) sale con el nombre vacío en la versión
      del DS (`/vui-designer`), que lee los mismos servicios: «Partió de «» y se cambió aquí: lo que cambie en
      Repositorios ya no le llega.», y en la fase 2 «…a partir de «»». Ese horario trae `propio.nombre` y no
      `origen` ni `horarioId` (`vui.model.ts`, `HorasPropias`), y `vui-horario.component.ts:106` (`claveDelOrigen`)
      y `:114` (`origen`) solo miran los otros dos. → un tercer caso con su frase («Creado en este nodo: no está
      en Repositorios.», en los cuatro idiomas), también en el aviso de la fase 2
      (`vui-horario.component.html:84`), y `propio.nombre` como nombre en el desplegable. [arréglalo]
- [ ] **P3** `/vui-designer/:id` abre por el primer nodo con horario, «lo que se viene a ver»
      (`vui-disenador-page.component.ts:74`), pero desde DD-305 `nodosConHorario` (`vui.model.ts:156`) cuenta
      nodos de cualquier tipo y esta pantalla solo enseña el horario en los marcadores. Con un horario puesto en
      la locución «Bienvenida», la lista dice «Horario general», el servicio se abre en esa locución y no hay ni
      etiqueta en el árbol ni panel de horario. → que `primeroConHorario` elija entre los marcadores y que la
      lista de esta versión cuente solo esos. [arréglalo]
- [ ] **P3** La ayuda nueva de la contraseña no lleva punto final en ninguno de los cuatro idiomas
      (`es.json:1287`, «Hay una guardada. Escribe otra solo para cambiarla»; `en.json`, `fr.json` y `pt.json`, la
      misma línea), y la ayuda bajo un campo lo lleva siempre (DD-217). La comprobación del punto final no la ve
      porque la clave no está en la plantilla: sale de un método (`email-cuenta-editor-page.component.ts:373`).
      → el punto en los cuatro, y que la comprobación siga también las claves que devuelve el método enlazado a
      `[helperText]`. [arréglalo · gate-able]
- [ ] **P3** Los comentarios del Diseñador VUI cuentan un estado que ya no es. «En la fase 2 llega la cuarta»
      (`vui-horario.component.ts:36`), «con zonas y cuatro franjas» (`:58`) y «aquí el repositorio aún tiene zonas
      y cuatro» (`:135`), cuando DD-302 dejó el repositorio en tres franjas y hora peninsular
      (`horarios.core.mjs:318`, `horarios.store.ts:21`); y nueve ficheros de `projects/` dicen «rama
      experimental» de algo que está en `main` (p. ej. `supervision.routes.ts:47` y `:54`, `vui.model.ts:4`).
      Además, el comentario de `ZONA_DE_LOS_NODOS` quedó encima de otra constante (`vui-horario.component.ts:31`).
      → la DD como única procedencia, sin rama ni cifra, y el comentario junto a su constante. [arréglalo]

### Deriva de docs

- [x] La lista de réplicas que no se tokenizan no nombraba la cuarta, el Diseñador VUI de
      `projects/supervisor/public/nvoice/` (DD-305, exenta en `scripts/token-guard.mjs:63`): `AGENTS.md` (§Scope)
      y `.impeccable.md` (§Contexto y §Alcance) la dejaban dentro de `projects/supervisor/**`, «consume el DS», y
      quien la puliera la pasaría al DS. → añadida en los tres sitios en este PR.
- [x] `docs/code-connect.md:10` decía 46 componentes mapeados y en `code-connect/` hay 47 plantillas.
      → corregido en este PR. [gate-able: comparar la cifra con los ficheros de la carpeta]

### Trabajo sin mergear

- [ ] PR #679 «Entrega a desarrollo sacada del prototipo, sin maqueta de Figma (piloto: editor de
      Horarios)» — borrador, abierto hace 28 d, mergeable, CI verde → decidir: conservarlo como versión,
      archivarlo (`archive/<nombre>` y cerrar) o cerrarlo.

### Panel de Cloudflare

Sin hallazgos: los seis proyectos están como el repo espera.

---

## 2026-12-21

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la pasada del 2026-12-14 (#720 a #751 en `main`: Email, DD-291,
> DD-292, DD-298, DD-300 y DD-301; Horarios, DD-289, DD-293, DD-294 y DD-302; Ley SAC, DD-290, DD-297 y
> DD-299; entregas, DD-296; retoque, DD-295; el reparto de decisiones, DD-288); las claves i18n cambiadas
> en la semana (Email, Horarios, zonas), leídas en los cuatro idiomas; las dos fichas nuevas de Email
> comparadas línea a línea entre sí y con las demás fichas; `FRANJAS_POR_DIA` contra los comentarios del
> editor de la semana; `docs/DECISIONS.md` contra su promesa de orden («de la más nueva a la más vieja»,
> cuadra); el script `verify` de `package.json` partido por `&&` (53, como dice `CLAUDE.md`); los
> hand-offs de `docs/handoff/` contra `NEXT-SESSION.md` (10 y 10); PRs abiertos por la API de GitHub;
> `npm run audit:cf-config` con token (los seis proyectos, como el repo espera). La cifra de componentes
> del README no se mira: la vigila `docs:coherence`. «Cuatro franjas» en el Lab (`horarios.data.ts:158`)
> no se marca: describe la entrega congelada para la fase 2. Las casillas abiertas del 2026-12-14 siguen
> abiertas, con las líneas movidas (medido hoy: `sc-datepicker.component.ts:350`, `en.json:1631`,
> `sc-datepicker.translations.ts:15` y `:33`); la de DD-283 se queda a medias: su fila de `DECISIONS.md`
> ya no habla de la rama, pero `DECISIONS-HISTORIAL.md:1057` aún dice que no se funde a `main`.

### Deuda de código

- [ ] **P2** El índice de una ficha junta lo que falta por sección con el mismo bloque copiado en seis
      fichas: `items.join(', ').replace(/^./, …)` tras agrupar `obligatorios()` por `seccion`
      (`email-cuenta-editor-page.component.ts:404`, `email-trigger-editor-page.component.ts:363`,
      `group-form-page.component.ts:481`, `agent-form-page.component.ts:600`, `user-form-page.component.ts:316`,
      `tipificacion-ficha-page.component.ts:284`); las dos de Email, nuevas esta semana, lo vuelven a copiar
      aunque `shared/utils/alta-secciones.ts:179` (`avisosDelIndice`) ya es la pieza del índice. → una función
      junto a `avisosDelIndice` que reciba los obligatorios y el traductor y devuelva el texto por sección
      (con un hueco para los extras, como la cola de Grupos), y que las seis la llamen. [arréglalo]
- [ ] **P3** El francés y el portugués de la cuenta de Email calcan «datos» del castellano donde el inglés
      ya dice «fields»: `fr.json:1284` («Remplissez les quatre données…»), `fr.json:1296-1297`
      («…les quatre données du courrier entrant ou aucune»), `pt.json:1284` y `pt.json:1296-1297` («Preencha
      os quatro dados…»). → fr «Remplissez les quatre champs pour tester la connexion» y «Remplissez les
      quatre champs du courrier entrant, ou aucun» (y saliente); pt «Preencha os quatro campos para testar a
      ligação» y «Preencha os quatro campos do correio de entrada, ou nenhum» (y de saída). [arréglalo]
- [ ] **P3** Dos comentarios del editor de la semana de Horarios siguen en cuatro franjas por día
      (`horario-semana-vista.component.ts:628`, «Con el día lleno (cuatro franjas), partir haría una quinta»,
      y `:1051`, «si el día ya tiene sus cuatro franjas»), cuando DD-302 lo bajó a tres y el código lee
      `FRANJAS_POR_DIA = 3` (`horarios.core.mjs:318`). → que digan «lleno (`FRANJAS_POR_DIA`)» sin la cifra,
      para que no vuelvan a envejecer. [arréglalo]

### Deriva de docs

Sin hallazgos nuevos (la de DD-283 del 2026-12-14 sigue abierta, ver la cabecera).

### Trabajo sin mergear

- [ ] PR #679 «Entrega a desarrollo sacada del prototipo, sin maqueta de Figma (piloto: editor de
      Horarios)» — borrador, abierto hace 21 d, mergeable, CI verde → decidir: fundirlo, archivarlo
      (`archive/<nombre>` y cerrar) o cerrarlo.

### Panel de Cloudflare

Sin hallazgos: los seis proyectos están como el repo espera.

---

## 2026-12-14

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la pasada del 2026-12-07 (#702 a #719 en `main`, 16 commits:
> DD-276 a DD-283, el MCP del Design System, la centralita simulada); las claves i18n cambiadas en la
> semana (cuatro por idioma: `out_of_hours`, `sv.fix_or_escape`, `sv.time_format` y el `levels` de la
> ficha de grupo; fuera las `period_*`), leídas en los cuatro idiomas y buscadas en `projects/`; el
> diccionario propio de `sc-datepicker` y sus siete usos en el Supervisor; `workers/ds-mcp/README.md`
> contra `wrangler.jsonc` y `src/` (siete herramientas, los dos frenos y la vida de los tokens cuadran);
> DD-280 contra las cuatro fichas (ya no queda ninguna copia de la navegación); DD-283 y su hand-off
> contra el PR #719; el script `verify` de `package.json` partido por `&&` (53, como dicen los docs);
> los hand-offs de `docs/handoff/` contra `NEXT-SESSION.md` (10 y 10); PRs abiertos por la API de
> GitHub; `npm run audit:cf-config` con token (los seis proyectos, como el repo espera). El mando de la
> centralita en castellano no se marca: es la herramienta de quien enseña la demo, como la barra del
> modo prueba (DD-256), que tampoco se traduce. Las casillas abiertas del 2026-12-07 siguen abiertas
> (medido hoy: `es.json:1487`, `:1517` y `:1573`, `ley-sac-page.component.ts:34` y `:70`,
> `pt.json:1552` y `:1708`).

### Deuda de código

- [ ] **P2** `sc-datepicker` pone su texto de ejemplo por defecto en castellano en los cuatro idiomas:
      `dd/mm/aaaa` (`projects/ui-smartcontact/src/lib/components/datepicker/sc-datepicker.component.ts:298`),
      aunque el componente ya trae su propio diccionario por idioma para el resto de su copy
      (`i18n/sc-datepicker.translations.ts:9`). En el Supervisor lo ve, en inglés, francés y portugués,
      la fecha de un día especial de Horarios (`horario-especial-modal.component.html:11`, sin
      `placeholder`). En el mismo editor, además, la hora vacía se enseña de dos formas: `hh:mm` en la
      semana (`horario-semana-vista.component.html:146`, el defecto) y `--:--` en las franjas de un día
      especial (`horario-franjas.component.ts:38`, `repositories.horarios.time_placeholder`).
      → llevar los dos defectos al diccionario del componente (en `dd/mm/yyyy`, fr `jj/mm/aaaa`,
      pt `dd/mm/aaaa`) y que las franjas usen el mismo `hh:mm` que la semana. [arréglalo]
- [ ] **P3** La frase de DD-278 para una hora mal escrita es un calco en inglés y en francés, y vive
      copiada en dos diccionarios: `sc-datepicker.translations.ts:14` y `projects/supervisor/src/assets/i18n/en.json:1551`
      («Type the time like 08:30»), `sc-datepicker.translations.ts:30` y `fr.json:1551` («Saisissez l'heure
      comme 08:30»). → «Enter the time as 08:30» y «Saisissez l'heure au format 08:30», y que
      `horario-semana-vista.component.ts:526` lea `sc.datepicker.time_format` en vez de su copia
      `repositories.horarios.sv.time_format`, para que no diverjan. [arréglalo]

### Deriva de docs

- [ ] DD-283 dice que la centralita simulada vive «en la rama experimental `claude/simulador-centralita`»
      (`docs/DECISIONS.md:202-203`) y que «no se funde a `main` sin un sí expreso» (`:241`), y su hand-off
      lo repite con el sello de la rama y su preview (`docs/handoff/supervisor-dashboard.md:8-11`), pero el
      PR #719 se fundió en `main` el 2026-12-13 y `features/simulador/` ya está ahí. → una línea en las
      Consecuencias de DD-283 que diga que entró en `main` (como la nota de DD-272 en `DECISIONS.md:619`) y
      el sello del hand-off sobre `main`; si no debía entrar, revertir #719. [arréglalo]
- [x] El README del MCP decía que `SITIO` apunta a la preview de su rama hasta llevarlo a main
      (`workers/ds-mcp/README.md:61`), cuando ya está en `main` y `wrangler.jsonc:18` apunta a
      `https://sc-doc.pages.dev`. → corregido en este PR.

### Trabajo sin mergear

- [x] PR #698 (fundido el 2026-12-14) «Grupos: cola Variable capada a 2–10 sin error y cola Fija con punto de miles» — abierto
      hace 11 d, no es borrador, mergeable, CI verde → fundir o cerrar.
- [ ] PR #679 «Entrega a desarrollo sacada del prototipo, sin maqueta de Figma (piloto: editor de
      Horarios)» — borrador, abierto hace 14 d, mergeable, CI verde → decidir: fundirlo, archivarlo
      (`archive/<nombre>` y cerrar) o cerrarlo.

---

## 2026-12-07

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la pasada del 2026-11-30 (#655 a #701 en `main`, 40 commits:
> DD-260 a DD-275, Horarios para producción, la Ley SAC, sc-docs); claves i18n añadidas o cambiadas
> en la semana (unas 175 líneas por idioma, casi todas de `repositories.horarios` y `ley_sac`),
> leídas en los cuatro idiomas y buscadas en `projects/` por su ruta, su hoja y su composición
> dinámica (`sv.${clave}`, `usage_${…}`, `errors.week_…`); la página y el monitor de la Ley SAC; los
> doce editores contra DD-273 (`common.discard_changes` en los doce); el script `verify` de
> `package.json` partido por `&&` (53, como dicen los docs); los hand-offs de `docs/handoff/` contra
> `NEXT-SESSION.md` (10 y 10); los textos de «Deshacer» y «Cambios sin guardar» de las guías contra
> DD-196 y DD-267; PRs abiertos por la API de GitHub; `npm run audit:cf-config` con token. El monitor
> embebido de la Ley SAC (`/embed/ley-sac`) en castellano no se marca: es la maqueta de lo que servirá
> BI y su formato es el español (`handoff-ley-sac-bi.md`, R-23). Las casillas abiertas del
> 2026-11-30, 2026-11-23 y 2026-11-16 siguen abiertas (medido hoy: `sc-column-selector.component.ts:239`
> y `:252`, `sc-datatable.component.ts:1093-1094`, `customs-catalog.md:529-532`, las tres claves de
> DD-250 ahora en `es.json:2304`, `:2305` y `:2781`, `agents-list-page.component.ts:184`); las de PRs
> parados se tachan: los siete borradores de Horarios se cerraron el 2026-12-01.

### Deuda de código

- [ ] **P2** Unas treinta claves de Horarios que entraron esta semana con la solución de producción
      (`ceaca028`, DD-271 y DD-272) no las lee nada, en los cuatro idiomas: las de las versiones del
      editor que no se quedaron. Entre `projects/supervisor/src/assets/i18n/es.json:1485` y `:1588`:
      `usage_new`, `usage_none`, `usage_intro(_one)`, `see_uses(_one|_none)`, `section_week_view(_hint)`,
      `days_open`, `no_days_open`, `sv.repeat_all`, `sv.copy_down`, `sv.mark_closed`, `sv.reopen`,
      `sv.day_closed`, `sv.prev`, `uses.vui`, `section_schedule`, `view_label`, `view_slots_hint`,
      `precise_title`, `uses_none(_groups|_vui|_calendars)`, `col_availability`, `col_use`,
      `section_uses` y `section_identity`. Una de ellas además se contradice con el resto del editor:
      `section_week_view_hint` (`es.json:1516`) llama «tramo» a lo que todo el editor llama «franja»
      (y en el Supervisor «tramo» es un trozo de grabación, `es.json:381`). Las que sí se componen en
      código (`usage_groups`, `usage_calendars`, `usage_search_*`, `errors.week_*`) quedan fuera.
      → borrarlas de los cuatro ficheros. [arréglalo; gate-able en parte, como la casilla de DD-250
      del 2026-11-23: un guard que busque cada clave nueva por su ruta y su hoja, con la lista de
      prefijos que se componen en código]
- [x] **P2** La página de la Ley SAC, la parte que es del Supervisor y no de BI, deja dos textos en
      castellano en una app de cuatro idiomas, en el mismo fichero que traduce los `aria-label`:
      «Descargar informe» (`projects/supervisor/src/app/features/ley-sac/page/ley-sac-page.component.ts:36`)
      y `closeAriaLabel="Cerrar"` (`:72`), donde el resto del Supervisor usa `common.close`
      (`tipificacion-arbol.component.ts:27`). Y `ley_sac.definitions` (`es.json:3283`) no lo lee nadie:
      el título del modal llega del monitor escrito a mano
      (`projects/supervisor/src/app/features/ley-sac/embed/ley-sac-monitor.component.ts:305`).
      → una clave `ley_sac.download` en los cuatro idiomas, `'common.close' | translate` en el modal,
      y o se usa `ley_sac.definitions` o se borra. [arréglalo] · Cerrado con DD-290: la página ya no tiene
      botón ni modal (exportar y las definiciones viven dentro del monitor) y `ley_sac.definitions` se borró.
- [ ] **P3** El portugués de Horarios vuelve a tutear en dos textos de la semana, junto a otros del
      mismo editor que tratan de usted (`pt.json:1569` «Escreva», `:1619` «adicione»): `pt.json:1549`
      («Arrasta sobre um dia para adicionar uma faixa e clica nela…», la ayuda bajo la semana) y
      `pt.json:1713` («Escolhe primeiro em que dias repetir», el tooltip de «Repetir»).
      → «Arraste sobre um dia para adicionar uma faixa e clique nela para escrever o horário.» y
      «Escolha primeiro em que dias repetir». [arréglalo; es la misma casilla del 2026-11-16, que
      sigue abierta: el guard que propuso la habría cazado]

### Deriva de docs

sin hallazgos: las cifras de `verify` (53), de los pasos del CI y de los hand-offs cuadran; la barra de
guardar de DD-273 está en el hand-off y en `figma-pendiente.md` §74, y los «Deshacer» que quedan en las
guías son los de la barra de lote (DD-196), que DD-267 no retiró (`contarLote` sigue en
`list-page.component.ts:724`). La deriva del toast del 2026-11-30 sigue abierta.

### Trabajo sin mergear

sin hallazgos: quedan tres PRs abiertos y ninguno pasa de 7 días (#679, el borrador de la entrega sin
Figma, cumple 7 d hoy a las 03:14 UTC; #698 y #702 son de esta semana).

### Panel de Cloudflare

sin hallazgos: `npm run audit:cf-config`, con token, da ✓ en los seis proyectos (medido hoy).

---

## 2026-11-30

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la pasada del 2026-11-23 (#640 a #667 en `main`, 23 commits:
> DD-258, el toast al Kit, la release 1.1.0, DD-259, el CI); claves i18n: una nueva
> (`sidebar.ley_sac`, «Ley SAC» en los cuatro idiomas: nombre propio de la ley, se queda); los
> accesos a `localStorage`/`sessionStorage` de la librería y de sc-docs contra la puerta de DD-259;
> `.sc-toast__icon` del Supervisor contra `customs-catalog.md` §1.2 y §2.2 y los tokens
> `--sc-toast-*-icon-bg` buscados en todo `projects/`, `e2e/` y `scripts/`; el script `verify` de
> `package.json` partido por `&&` (52, como dicen los docs); la release `v1.1.0` publicada contra el
> comando de instalación del README; Angular 22.3.0 y PrimeNG 22.1.5 instalados contra lo que citan
> los docs; los hand-offs de `docs/handoff/` contra `NEXT-SESSION.md` (10 y 10); PRs abiertos por la
> API de GitHub; `npm run audit:cf-config` con token. Las casillas abiertas del 2026-11-23 y del
> 2026-11-16 siguen abiertas (medido hoy: `es.json:2192`, `:2193`, `:2668` y
> `agents-list-page.component.ts:184` sin cambios).

### Deuda de código

- [ ] **P1** La librería publicada tiene el mismo fallo que DD-259 arregló en el Supervisor, y la
      regla de lint de DD-259 no la cubre (`eslint.config.js:67`, solo `projects/supervisor/src`).
      `sc-column-selector` pregunta `typeof localStorage` FUERA de su `try`
      (`projects/ui-smartcontact/src/lib/components/column-selector/sc-column-selector.component.ts:239`
      y `:252`), que es justo la guarda que DD-259 midió lanzando `SecurityError` con las cookies
      bloqueadas; y `sc-datatable` escribe en el almacén sin `try` ninguno
      (`projects/ui-smartcontact/src/lib/components/datatable/sc-datatable.component.ts:1093-1094`,
      con `stateKey` y un filtro de fila apartado). DD-259 deja fuera las réplicas y sc-docs, pero no
      nombra la librería, que va en la release a equipos de fuera. Según DD-259, sin medir en estos
      dos componentes. → meter las dos guardas dentro de su `try` (o una puerta como la del
      Supervisor dentro de la librería). [gate-able: la misma regla de lint de DD-259, extendida a
      `projects/ui-smartcontact/src`]

### Deriva de docs

- [ ] `customs-catalog.md:495-500` (§2.2) declara como divergencia vigente el icono del toast dentro
      de un cuadrado de color con glifo blanco, y `:73` y `:106-108` se apoyan en él. Desde el
      2026-11-25 (`36ea50d7`) el icono es solo el glifo con el color de su severidad, como el Kit
      (`projects/supervisor/src/styles/_sc-toast.scss:64`). Los seis `--sc-toast-*-icon-bg`
      (`projects/design-tokens/src/lib/styles/tokens/layers/04-component.css:190-218`, fuera de la zona
      `@sc-gen`) se quedaron sin consumidor: no los usa nada en `projects/`, `e2e/` ni `scripts/`.
      → marcar §2.2 como RETIRADA (como §1.3), ajustar la fila de `:73` y el párrafo de `:106`, y
      retirar los seis tokens o decir para qué se quedan. [arréglalo; gate-able en parte: un guard
      que liste los `--sc-*` de la capa de componente escritos a mano sin ningún consumidor]

### Trabajo sin mergear

Todos son borradores de ramas experimentales de Horarios, con el CI verde. No se funden sin un sí
para esa rama (`docs/coordinacion.md`, paso 5). Los cinco primeros siguen de la pasada anterior.

- [x] PR #614 «Lab de Horarios: estado en una columna, semana por tramos, calendario fijo y festivos
      precargados» — abierto hace 17 d, con conflictos, CI verde → archivar o cerrar: lo decide el usuario.
- [x] PR #616 «Horarios, la presentación: la propuesta de referencia y el rediseño lado a lado» —
      abierto hace 17 d, mergeable, CI verde → conservar como versión, archivar o cerrar: lo decide el usuario.
- [x] PR #617 «feat(lab): Calendarios, la propuesta de referencia acoplada al DS» — abierto hace 17 d,
      con conflictos, CI verde → archivar o cerrar: lo decide el usuario.
- [x] PR #618 «Lab Tiempo premium: horarios y festivos con aspecto propio, en una pantalla» —
      abierto hace 17 d, mergeable, CI verde → conservar como versión, archivar o cerrar: lo decide el usuario.
- [x] PR #619 «Lab de Horarios: la tabla de la versión premium, hecha con sc-datatable y el DS» —
      abierto hace 16 d, mergeable, CI verde → conservar como versión, archivar o cerrar: lo decide el usuario.
- [x] PR #626 «Discovery de Horarios: prototipos A y B con modo prueba (experimental)» — abierto
      hace 14 d, con conflictos, CI verde → archivar o cerrar: lo decide el usuario.
- [x] PR #635 «Horarios, para cerrar: solo la semana, dónde se aplica y aviso al guardar» — abierto
      hace 11 d, con conflictos, CI verde → archivar o cerrar: lo decide el usuario.

### Panel de Cloudflare

sin hallazgos: `npm run audit:cf-config`, con token, da ✓ en los seis proyectos (medido hoy).

---

## 2026-11-23

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la pasada del 2026-11-16 (#620 a #637, 15 commits: el modo
> prueba común, el globo de columnas, el Lab de Horarios, la página de Conexión, la mascota);
> claves i18n: ninguna nueva en la semana; las claves del `es.json` del Supervisor buscadas en
> sus plantillas y su código; `sc-column-toggle` del Supervisor contra `sc-column-selector` de la
> librería; la tabla de bifurcaciones de `AGENTS.md` contra DD-153, DD-162, DD-176 y DD-257; el
> script `verify` de `package.json` partido por `&&` (52, como dicen los docs); los hand-offs de
> `docs/handoff/` contra `NEXT-SESSION.md` (10 y 10); PRs abiertos por la API de GitHub;
> `npm run audit:cf-config` con token. El códec repetido entre `prueba.core.mjs` (sc-docs) y
> `prueba-enlace.core.mjs` (Supervisor) no se marca: está escrito a propósito y una prueba los cruza.
> Las casillas abiertas del 2026-11-16 siguen abiertas (medido hoy: `pt.json:1538`, `en.json:1646`,
> `inventory.md:109`, `traspaso.md:56-62` sin cambios).

### Deuda de código

- [ ] **P2** Dos globos de columnas y solo uno se mantiene. Las listas del Supervisor usan el suyo,
      `sc-column-toggle` (`projects/supervisor/src/app/shared/components/column-toggle/column-toggle.component.ts`,
      en `list-page.component.html:61` y `agenda-contacts-table.component.html:13`), y DD-257 lo
      cambió solo a él; la librería publica `sc-column-selector`
      (`projects/ui-smartcontact/src/lib/components/column-selector/sc-column-selector.component.ts`),
      que es el que enseña sc-docs y usan CusCare DS y el laboratorio de tablas. Ninguno de los dos
      docs que llevan los huecos lo apunta: `docs/inventory.md:109` cuenta 2 copias locales y esta no
      está. Y el listado de agentes aún habla del de la librería en dos comentarios
      (`projects/supervisor/src/app/features/admin/agents/pages/agents-list-page.component.ts:49`, `:184`).
      → decidir si el globo del Supervisor sube al DS (y `sc-column-selector` se retira) o se apunta
      como hueco con su disparador en el roadmap; y quitar la mención de los dos comentarios. [arréglalo]
- [ ] **P3** Tres textos sin uso en los cuatro idiomas que DD-250 dejó por retirar
      (`docs/DECISIONS.md:601`, «Pendiente: retirar de `i18n` las claves…»):
      `groups.form.assigned.not_allowed_hint` y `groups.form.assigned.permissions_link`
      (`projects/supervisor/src/assets/i18n/es.json:2191`, `:2192`) y
      `agents.form.assigned.not_allowed_hint` (`es.json:2667`), y sus pares en `en.json`, `fr.json`
      y `pt.json`. Ninguna plantilla ni fichero `.ts` del Supervisor los nombra.
      → borrarlos de los cuatro ficheros. [arréglalo; gate-able solo en parte: buscar las claves
      sin uso da hoy 107 candidatas, casi todas compuestas en código (el catálogo del panel, los
      fallos de Conversaciones), así que un guard necesitaría su lista de prefijos dinámicos]

### Deriva de docs

- [x] La tabla de bifurcaciones de `AGENTS.md:326` mandaba elegir columnas con `sc-multiselect
      iconOnly` (DD-153) y ponía «un selector propio» como lo que no se hace. Desde DD-162 y DD-176
      es el globo «Column Toggle» de primeng.dev (`sc-column-toggle`: botón, Popover, casilla nativa
      y asa), y DD-257 lo rehízo esta semana; ninguna lista usa ya un multiselect para las columnas.
      Quien construyera una lista nueva siguiendo la guía haría la versión retirada. Corregido en
      esta pasada (fila con DD-153 · DD-176 · DD-257).

### Trabajo sin mergear

Los cinco son borradores del Lab de Horarios, con el CI verde. Otras versiones del Lab de Horarios
ya entraron en `main` (#621, #625, #630, #636); no comprobado si estos las repiten.
Son ramas experimentales: no se funden sin un sí para esa rama (`docs/coordinacion.md`, paso 5), así que
«mergear» no es su fix (corregido el 2026-11-29; la pasada C del skill ya lo distingue).

- [x] PR #614 «Lab de Horarios: estado en una columna, semana por tramos, calendario fijo y festivos
      precargados» — abierto hace 9 d, con conflictos, CI verde → archivar o cerrar: lo decide el usuario.
- [x] PR #616 «Horarios, la presentación: la propuesta de referencia y el rediseño lado a lado» —
      abierto hace 9 d, mergeable, CI verde → conservar como versión, archivar o cerrar: lo decide el usuario.
- [x] PR #617 «feat(lab): Calendarios, la propuesta de referencia acoplada al DS» — abierto hace 9 d,
      con conflictos, CI verde → archivar o cerrar: lo decide el usuario.
- [x] PR #618 «Lab Tiempo premium: horarios y festivos con aspecto propio, en una pantalla» —
      abierto hace 9 d, mergeable, CI verde → conservar como versión, archivar o cerrar: lo decide el usuario.
- [x] PR #619 «Lab de Horarios: la tabla de la versión premium, hecha con sc-datatable y el DS» —
      abierto hace 8 d, mergeable, CI verde → conservar como versión, archivar o cerrar: lo decide el usuario.

### Panel de Cloudflare

sin hallazgos: `npm run audit:cf-config`, con token, da ✓ en los seis proyectos (medido hoy).

---

## 2026-11-16

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la pasada del 2026-11-02 (57 commits: Horarios y Festivos,
> el campo de audio, «Pregunta a la IA» y las fichas de sc-docs, la retirada de `azure`); las
> 191 claves nuevas de `es.json`, `en.json`, `fr.json` y `pt.json` (bloques `horarios`,
> `festivos` y el calendario), leídas enteras; los dos diálogos y los dos editores de Horarios
> comparados entre sí; el script `verify` de `package.json` partido por `&&` (52, como dicen los
> docs); `SITIOS` de `scripts/cf-sites.mjs` (6); las zonas `@sc-gen` de las capas de tokens (10
> en 5 ficheros); las clases `.sc-text-*` (14) y los tokens `--sc-label-*` (36) contados en las
> hojas; `LEGACY_PENDIENTES` de `scripts/audit-api-era.mjs` (vacía); PRs abiertos por la API de
> GitHub; `npm run audit:cf-config` con token. La repetición del esqueleto de los editores
> (Ctrl+S, miga con nombre, aviso de obligatorio) no se marca: es DD-43.
> Además, esta pasada tacha cuatro casillas antiguas ya resueltas: las tres de los «38 colores»
> del catálogo (corregido el 2026-11-02) y la de «los 4 gaps» de `DOCS-INDEX.md` (corregida hoy).

### Deuda de código

- [ ] **P2** El portugués de Horarios y Festivos tutea y el resto de `pt.json` trata de usted.
      Nueve de las once frases en imperativo de «tu» del fichero están en este bloque
      (`projects/supervisor/src/assets/i18n/pt.json:1538`, `:1563`, `:1580`, `:1618`, `:1622`,
      `:1623`, `:1624`, `:1651`, `:1699`), contra 23 líneas en imperativo formal en el resto; y
      la misma pantalla se contesta a sí misma en `pt.json:1661` («salve antes o horário»).
      → «Escolha um dia para ver as horas e de onde vêm», «Escolha os dias», «Marque todos os dias
      que levam o mesmo.», «Escolha as datas do período», «Marque pelo menos um dia», «…: edite-a
      na lista», «Adicione pelo menos uma faixa», «Escolha primeiro para que dias copiar», «Os que
      adicionar ficarão fechados…». [arréglalo; gate-able en parte: un guard podría avisar de un
      imperativo de segunda persona informal en `pt.json`, con su lista de verbos]
- [ ] **P2** El formulario de grupo tiene dos campos distintos para adjuntar un audio y el
      criterio solo vive en un comentario de la plantilla (`:896-898`) y en su commit: `sc-audio-picker` en música de espera y audio
      saliente (`projects/supervisor/src/app/features/admin/groups/pages/group-form-page.component.html:899`)
      y `sc-fileupload` en los demás audios (`:495`, `:919`), «hasta que se decida el evolutivo». El componente se declara
      a sí mismo un hueco del DS que se rehará
      (`projects/supervisor/src/app/shared/components/audio-picker/audio-picker.component.ts:15-17`),
      pero `docs/inventory.md:109` sigue diciendo «Quedan **2**» y `.impeccable.md:78-80`,
      «2 componentes locales». → apuntarlo como tercer hueco en el inventario, con su disparador
      en el roadmap (el evolutivo de la subida de archivos), y una fila en las bifurcaciones de
      `AGENTS.md` que diga cuál de los dos se usa para un audio. [arréglalo]
- [ ] **P3** Inglés de los avisos de uso de un horario: «they will be always open» no se dice
      así (`projects/supervisor/src/assets/i18n/en.json:1646`, `:1647`, `:1657`, `:1658`)
      → «they will always be open» / «it will always be open». Y `en.json:1570` escribe
      «Colour» cuando el resto del fichero usa «Color» (`:1113`, `:1146`, `:1377`)
      → «Color in the calendar». [arréglalo]

### Deriva de docs

- [x] `AGENTS.md:319` decía «una de las 12 clases `.sc-text-*`» y `AGENTS.md:222`, «una de las 14»:
      el mismo doc con dos cifras. Contadas hoy en las hojas de tokens: **14**. Corregido en esta
      pasada. [gate-able: un guard debería contar las clases `.sc-text-*` de la hoja y compararlas
      con las cifras que citan `AGENTS.md` y sc-docs]
- [x] `AGENTS.md:613` afirmaba que «16 library components still use» `@Input()/@Output()` y que
      eran los únicos permitidos; `LEGACY_PENDIENTES` está **vacía** desde el 2026-08-30
      (`scripts/audit-api-era.mjs:58`, con su comentario en `:48-52`). Quien leyera la guía
      buscaría 16 excepciones que no existen. Corregido en esta pasada.
- [x] `docs/DOCS-INDEX.md:62` describía la tarjeta de `CLAUDE.md` con «7 preguntas» y «las 9 zonas
      `@sc-gen`»; la tarjeta tiene **8** (`CLAUDE.md:26-33`) y las zonas son **10** (`CLAUDE.md:58-62`,
      contadas hoy en las capas). Corregido en esta pasada. [gate-able: las dos cifras salen de
      contar líneas de la tarjeta y marcas `@sc-gen`]
- [x] `.impeccable.md:91-93` situaba los bloques `@sc-gen` en dos ficheros (`01-primitive` y
      `04-component`); viven en **cinco** (`01`, `02`, `04`, `05`, `07`), como ya avisa
      `CLAUDE.md:58`. Es el doc que dice qué es sagrado, y dejaba tres ficheros generados sin
      nombrar. Y `.impeccable.md:114-115` mandaba correr la batería entera de e2e tras un cambio
      visual, contra DD-154 y `CLAUDE.md:53-54` (solo las pruebas de lo tocado; la batería la corre
      el CI). Corregidos los dos en esta pasada.
- [x] `docs/customs-catalog.md:217` decía «Los 32 tokens `--sc-label-*` (8 colores × …)»; hoy son
      **36** (9 colores: se sumó `brown`, también en oscuro,
      `projects/design-tokens/src/lib/styles/tokens/layers/07-dark.css:447`). Corregido en esta
      pasada.
- [x] `docs/traspaso.md:24` decía «5 apps en producción», `:40` «los 4 deploys» y `:60` listaba
      cinco proyectos: tres cifras en el mismo doc y ninguna la buena. `SITIOS` tiene **6**
      (faltaba `sc-cuscare-ds`). Corregido en esta pasada. [gate-able: es la tercera vez que una
      app nueva no llega a este doc; un guard debería comparar las cifras de apps y deploys de
      `traspaso.md` y `.impeccable.md` con el tamaño de `SITIOS`]
- [ ] El Worker de «Pregunta a la IA» no está en el inventario de servicios externos de
      `docs/traspaso.md:56-62`, que es su fuente única. Se publica a mano
      (`docs/handoff/design-system.md:189`), fuera de los seis sitios (`scripts/cf-sites.mjs:35`),
      y sc-docs lo llama en un subdominio personal de `workers.dev`
      (`projects/sc-docs/src/app/shared/ask-ai/ask-ai.service.ts:9`): si esa cuenta cambia, el chat
      de la doc publicada deja de contestar y ningún gate lo ve. → añadir su fila (para qué, dónde
      vive la config, dueño, quién más tiene acceso); los datos de acceso solo los sabe Rafa.
      [arréglalo]

### Trabajo sin mergear

sin hallazgos: los cinco PRs abiertos (#614, #616, #617, #618 y #619, borradores del lab de
Horarios) tienen entre 2 y 3 días.

### Panel de Cloudflare

sin hallazgos: `npm run audit:cf-config`, con token, da ✓ en los seis proyectos (medido hoy).

---

## 2026-11-02 (segunda pasada, tras los cambios del día)

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados >7d) +
> pasada D (panel de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Fuentes comparadas: `git log` desde la primera pasada de hoy (un único commit ajeno, tooling del
> preflight, más #570 y #571, que son de esta misma rutina); `scripts/audit-cf-config.mjs` contra
> `SITIOS` de `scripts/cf-sites.mjs`; PRs abiertos por la API de GitHub. Claves i18n: ninguna nueva
> salvo las de #571, ya revisadas. Pasada D: esta ejecución no alcanza `api.cloudflare.com`
> (el proxy del entorno devuelve 403), así que no la comprobó. En la sesión de prueba del entorno
> nuevo, el propio script dio ✓ en los seis proyectos (dato de esa sesión, no medido aquí).

### Deuda de código

sin hallazgos.

### Deriva de docs

- [x] `scripts/audit-cf-config.mjs:141` decía «Los 5 proyectos», el comentario de `:3` «cinco» y
      `.github/workflows/deploy-record.yml:54` «los 5 proyectos»; `SITIOS` en `scripts/cf-sites.mjs`
      tiene **6** (la salida lista seis ✓ y cierra con «5»). Corregido en esta pasada: el mensaje
      usa `PROYECTOS.length` y los otros dos textos no llevan cifra. **Gate-able**: un guard
      debería buscar cifras sueltas de «N proyectos» en el script y el workflow y compararlas con
      el tamaño de `SITIOS`.

### Trabajo sin mergear

sin hallazgos: #573, #574 y #575 están abiertos desde hoy (menos de 1 h), no cualifican.

### Panel de Cloudflare

no comprobado en esta ejecución (sin salida de red a `api.cloudflare.com`). Ver nota del método.

---

## 2026-11-02

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Dos semanas
> desde la última pasada (2026-10-19), 181 commits: barra de asignar, Equipos, Agendas,
> Plantillas, Tipificaciones y el hub de Repositorios. Pasada C: ningún PR abierto. Pasada D: sin
> `CLOUDFLARE_API_TOKEN` en este entorno → no comprobado.

### Deuda de código

- [x] **P2** Copy en español con barras de género en los avisos de Repositorios
      (`projects/supervisor/src/assets/i18n/es.json:1333`, `:1337-1340`): «Nuevo/a {{entity}}»,
      «{{entity}} «{{name}}» creado/a», «actualizado/a», «eliminado/a», «eliminados/as». El
      sustantivo ya llega en una clave aparte, y el editor de cuentas de correo lo alimenta con
      «cuenta de correo» (femenino, `es.json:1267`) y el de triggers con «trigger» (masculino,
      `es.json:1269`), así que el aviso real es «cuenta de correo «x» creado/a». Se dice mal en
      pantalla y `pt.json:1340` arrastra «eliminados/as». → dar al sustantivo su género en una
      clave (p. ej. un sufijo `a`/`o` o dos plantillas) y escribir «creada»/«creado» sin barra.
      [arréglalo]

### Deriva de docs

- [x] `docs/customs-catalog.md:753` sigue diciendo «**38 colores**» y «**10 filas**» en la lista
      `diverge` de `scripts/color-map.mjs`. Medido hoy importando ese módulo: `ENFORCE` 76,
      `DIVERGE` 1, `COLOR` 77. Cuarta semana seguida con el mismo desfase (secciones 2026-09-21,
      2026-10-12 y 2026-10-19) → actualizar las dos cifras y listar solo la divergencia real.
      [gate-able: un guard debería contar las filas por tipo del mapa de color y compararlas con
      las cifras que cita el catálogo]
- [x] `docs/AUDIT-SEMANAL.md:5` dice «48 gates» y `.claude/skills/auditoria-semanal/SKILL.md:23`
      dice «25 pasos»; el mismo skill dice 51 en `SKILL.md:112`, y `CLAUDE.md:52` y
      `docs/DOCS-INDEX.md:45` también. Medido partiendo el script `verify` de `package.json` por
      `&&`: **51** pasos. → poner 51 en esas dos líneas. [gate-able: la cifra ya se ha quedado
      atrás cuatro veces; un guard debería contar los pasos de `verify` y compararlos con las
      cifras de gates que citan los docs]

### Trabajo sin mergear

sin hallazgos (ningún PR abierto).

### Panel de Cloudflare

no comprobado (sin `CLOUDFLARE_API_TOKEN` en este entorno).

---

## 2026-10-19

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Una semana
> desde la última pasada (2026-10-12), 169 commits: revisiones de producto (DD-206 a DD-211),
> plantillas, agendas y tablas. Pasada A: muestra de las claves nuevas de `es.json` revisada sin
> nada que valga un hallazgo. Pasada C: ningún PR abierto. Pasada D: sin `CLOUDFLARE_API_TOKEN`
> en este entorno → no comprobado.

### Deuda de código

sin hallazgos.

### Deriva de docs

- [x] `docs/customs-catalog.md:753` sigue afirmando que el gate de paridad cruza «**38 colores**»
      y que la lista `diverge` de `scripts/color-map.mjs` tiene «**10 filas**». Medido hoy
      importando ese módulo: `ENFORCE` tiene **76** filas y `DIVERGE` **1** (77 en `COLOR`). Es
      el mismo desfase de las secciones 2026-09-21 y 2026-10-12 (entonces `:680` y `:721`; la
      línea se sigue moviendo y la cifra no se corrige) → actualizar las dos cifras y listar solo
      la divergencia real. **Gate-able**: un guard debería contar las filas por tipo en el mapa
      de color y compararlas con las cifras que cita el catálogo.

### Trabajo sin mergear

sin hallazgos (ningún PR abierto).

### Panel de Cloudflare

no comprobado (sin `CLOUDFLARE_API_TOKEN` en este entorno).

---

## 2026-10-12

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Dos semanas
> desde la última pasada (2026-09-28), 106 commits: fichas de grupo/agente, bloque nuevo de
> email (cuentas y disparadores) y columnas configurables en las listas. Pasada A: copy de las
> claves nuevas revisado en en/es/fr/pt (bloque `emails`, `bulk_applied`, `columns_*`,
> `empty_cell`) sin hallazgos; la clave `skills_unavailable` de la sección anterior ya no existe.
> Pasada C: 1 PR abierto (#370), creado hace menos de 24h — no cualifica. Pasada D: sin
> `CLOUDFLARE_API_TOKEN` en este entorno → no comprobado.

### Deuda de código

sin hallazgos.

### Deriva de docs

- [x] `docs/customs-catalog.md:721` afirma que el gate de paridad cruza «**38 colores**» y que la
      lista `diverge` de `scripts/color-map.mjs` tiene «**10 filas**». Medido hoy importando ese
      módulo: **73** filas `enforce` y **4** `diverge` (77 en total). Es el mismo desfase de la
      sección 2026-09-21, que sigue sin corregirse (entonces citaba `:680`; la línea se ha
      movido) → actualizar las dos cifras y listar solo las 4 divergencias reales. **Gate-able**:
      un guard debería contar las filas por tipo en el mapa de color y comparar con las cifras que
      cita el catálogo.
- [x] La cabecera de este doc (`docs/AUDIT-SEMANAL.md:5`) decía «44 gates» y `verify` encadena
      hoy **47** (la cifra que ya dicen `CLAUDE.md:52` y `docs/DOCS-INDEX.md:43`). Corregido en
      esta pasada. **Gate-able**: es la segunda vez que esta cifra se queda atrás; un guard debería
      contar los pasos de `verify` y compararlos con las cifras de gates que citan los docs.

### Trabajo sin mergear

sin hallazgos (1 PR abierto, #370, con menos de 24h).

### Panel de Cloudflare

no comprobado (sin `CLOUDFLARE_API_TOKEN` en este entorno).

---

## 2026-09-28

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Semana con 40
> commits desde la última pasada (2026-09-21): las tres fichas de admin (agente/grupo/usuario)
> convergen a "una página + índice lateral" con `sc-summary-kpi` reutilizado en las tres (DD-126),
> el sidebar deja de cerrar otras categorías al abrir una (DD-118) y el monitor pasa a un solo
> estado por agente (DD-127). Los dos hallazgos de la sección 2026-09-21 siguen sin tocar — no se
> repiten aquí, salvo para notar que el segundo (`customs-catalog.md:680`) se ha desfasado más
> esta semana: medido hoy sobre `scripts/color-map.mjs`, son **73** filas `enforce` y **4**
> `diverge` (el texto sigue en 38/10). Pasada C: 2 PRs abiertos (#264, #265), ambos creados hace
> menos de 24h — no cualifican. Pasada D: sin `CLOUDFLARE_API_TOKEN` en este entorno → no
> comprobado.

### Deuda de código

- [x] **P2** La clave `skills_unavailable` (grupos → ficha → distribución, nueva esta semana)
      deja «skills» sin traducir en ES y PT mientras FR sí tradujo el mismo concepto —prueba de
      que no es jerga de dominio fijada en el repo, es una traducción a medias—:
      `projects/supervisor/src/assets/i18n/es.json:1540` ("Necesita skills en los agentes") y
      `pt.json:1537` ("Precisa de skills nos agentes") vs `fr.json:1537` ("Nécessite des
      compétences par agent") → es: `'Necesita habilidades en los agentes'`, pt: `'Precisa de
      habilidades nos agentes'`. [arréglalo] — **cerrado** (medido 2026-11-29): la clave ya no existe (`skills_unavailable` en `projects/`: 0 resultados).

### Deriva de docs

- [x] Este mismo doc (`docs/AUDIT-SEMANAL.md:5`) decía que la rutina caza "lo que los 27 gates de
      `verify` no pueden ver", pero `verify` tiene hoy **42** pasos (contando `package.json` por
      `&&`) — la cifra que ya acertaban `CLAUDE.md:52` y `docs/DOCS-INDEX.md:43` ("42 gates"); solo
      la cabecera de este doc se había quedado atrás. Corregido en esta misma pasada.

### Trabajo sin mergear

sin hallazgos (2 PRs abiertos, #264 y #265, ambos con menos de 24h).

### Panel de Cloudflare

no comprobado (sin `CLOUDFLARE_API_TOKEN` en este entorno).

---

## 2026-09-21

> Método: pasada A (deuda de código, ≤5, incluye calidad de copy i18n de las claves nuevas en
> los cuatro idiomas) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel
> de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Semana con 50
> commits desde la última pasada (2026-09-14): sidebar (DD-112), dashboard completo con modo
> pared (DD-114), login/SSO, componentes de primeng.dev nativos (DD-113), el preset reescrito en
> 88 ficheros para leer variables del Kit (`395824f`, #193) y 14 componentes nuevos con i18n
> propio (`bulk-*`, `command-palette`, `delete-entity-dialog`…). Los cuatro hallazgos de la
> sección 2026-09-14 y los tres de 2026-09-07 siguen sin tocar esta semana — no se repiten aquí.
> `LEGACY_PENDIENTES` de `scripts/audit-api-era.mjs` sigue vacía: sin declaraciones nuevas de
> `@Input()/@Output()`.

### Deuda de código

- [ ] **P1** El helper `useBulkEntityI18n()` (nacido del bug S49 de `bulkEntity` sin traducir en
      EN/FR/PT, hoy con 7 consumers) se reinventó a mano al arreglar el MISMO bug esta semana en
      la página CRUD genérica de Repositorios — que alimenta las 9 instancias de Repositorios —
      construyendo el mismo objeto `{singular, plural, suffixSingular, suffixPlural}` con
      `injectLangChange()` en vez de llamar al helper ya promovido para exactamente este caso:
      reinventado en `projects/supervisor/src/app/features/admin/repositories/components/repo-list-page.component.ts:127-135`,
      patrón canónico en `projects/ui-smartcontact/src/lib/components/bulk-action-bar/use-bulk-entity-i18n.ts:52-73`
      (uso real en `projects/supervisor/src/app/features/admin/agents/pages/agents-list-page.component.ts:349`)
      → sustituir el `computed()` manual por `useBulkEntityI18n({ singular, plural, selectedOne, selectedOther })`.
      [arréglalo]

- [ ] **P2** El bloque `<ng-template #topbarActions>` (aviso de guardado bloqueado + «Deshacer»
      condicional + «Guardar») se copió verbatim en las tres fichas de admin, las tres reescritas
      a fondo esta misma semana — la misma clase de duplicación que `use-topbar-actions.ts:8-19`
      ya documentó haber roto una vez (17 páginas con el mismo bloque, causó un bug real de
      limpieza olvidada en un refactor): `projects/supervisor/src/app/features/admin/agents/pages/agent-form-page.component.html:6-29`,
      `projects/supervisor/src/app/features/admin/groups/pages/group-form-page.component.html:9-32`,
      `projects/supervisor/src/app/features/admin/users/pages/user-form-page.component.html:6-32`
      (de propina, `discard()` es idéntico en los tres `.ts`) → extraer un componente compartido
      (p. ej. `sc-form-topbar-actions`, inputs `saveBlockedReason/formDirty/canSave/saving/saveDisabledReason`,
      outputs `discard/save`) usado por las tres páginas. [gate-able — un detector de bloques
      duplicados ≥15 líneas entre ficheros hermanos lo cazaría para siempre]

- [ ] **P2** El ES de `partialSegmentConversations` flexiona mal «tramo/tramos»: ata la flexión al
      `{{count}}` de CONVERSACIONES cuando el campo cuenta conversaciones que tienen VARIOS tramos
      cada una — EN y FR dejan «segments»/«segments» invariante en las dos formas
      (`projects/ui-smartcontact/src/lib/components/bulk-transcription-modal/i18n/sc-bulk-transcription-modal.translations.ts:40-41`
      ES vs `:85-86` EN), así que para `count=1` el ES dice «1 con **tramo** ya iniciado» (uno) en
      vez de «1 [conversación] con **tramos** ya iniciados» (varios, que es lo que cuenta el
      negocio) → unificar las dos formas ES en `'{{count}} con tramos ya iniciados'`. [arréglalo]

- [ ] **P3** `tooLarge` de `sc-photo-upload` solo constata el error sin decir qué hacer, rompiendo
      el patrón que su propio vecino `invalidType` establece una línea antes en el mismo fichero
      (`projects/ui-smartcontact/src/lib/components/photo-upload/i18n/sc-photo-upload.translations.ts:16-17`
      en, `:28-29` es) → en: `'Image too large. Choose a file under 800 KB.'` / es: `'La imagen
      pesa demasiado. Elige un archivo de menos de 800 KB.'`. [arréglalo]

### Deriva de docs

- [x] `docs/customs-catalog.md:680` sigue citando conteos de `scripts/color-map.mjs` fechados
      2026-08-13 (38 filas `enforce`, 10 `diverge`) que la migración de esta semana (`395824f`,
      #193 — «el guard ya no deja escribir un color a mano») dejó atrás: contado hoy sobre el
      propio array, hay **51** filas `enforce` y **4** `diverge` (`form.field.icon.color:59`,
      `navigation.item.icon.color:62`, `form.field.placeholder.color:98`,
      `overlay.select.background:99`) — ninguna de las otras divergencias que el párrafo lista de
      memoria (`form.field.border.color`, `form.field.disabled.color`, `text.muted.color`, «las de
      superficie/contraste en oscuro») es `diverge` hoy, todas son `enforce` → reescribir el
      párrafo sin cifra fija (remitir solo al nombre del array) o derivarla del propio array en vez
      de teclearla a mano. [gate-able — el mismo tratamiento que ya recibieron los hex de esta
      sección el 2026-08-24]

### Trabajo sin mergear

sin hallazgos (0 PRs abiertos en el repo).

### Panel de Cloudflare

no comprobado (sin `CLOUDFLARE_API_TOKEN` en este entorno).

---

## 2026-09-14

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados >7d)
> + pasada D (panel de Cloudflare). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md.
> Semana con ~50 commits desde la última pasada — la migración "Aura pasa a ser la base del tema"
> (DD-78 a DD-81): tabla, colores oscuros a zinc, hub de Repositorios al `Menu` del DS y primario
> oscuro a `sky`, todo medido y documentado en su propio DD. Pasada A no encontró deuda nueva que
> añadir al backlog ya abierto (los tres items de la sección 2026-09-07 siguen igual: `renamingId`
> muerto, `buildMenuItems`/`confirmDelete` duplicados, los dos sistemas de toast — ninguno se tocó
> esta semana). Pasada C: 1 PR abierto (#142, `arebury/fichas-aura`, creado 2026-09-13, <24h, y su
> propio título dice "Borrador, no fundir") — no cualifica. Pasada D: sin `CLOUDFLARE_API_TOKEN` en
> este entorno → no comprobado.

### Deuda de código

sin hallazgos nuevos.

### Deriva de docs

- [ ] Tres docs afirman, con la misma medición citada ("verificado 2026-08-13: `definePreset`
      tiene 0 apariciones en `projects/`"), que el preset de SmartContact **no** envuelve Aura:
      `docs/guia-tokens.md:485` ("Nuestro preset **NO** hace `definePreset(Aura, …)` — es un objeto
      **autónomo**"), `projects/design-tokens/README.md:47-48` (mismo texto en inglés) y
      `projects/ui-smartcontact/README.md:24`. La propia `docs/AUDIT-SEMANAL.md` (sección
      2026-08-13, más abajo) documenta que esa cifra ya se verificó una vez. Pero el commit
      `d245918` ("Config habla con una sola voz, y Aura pasa a ser la base del tema", #136,
      2026-09-13) reescribió `projects/ui-smartcontact/src/lib/theme/sc-preset/index.ts:101` a
      `const preset = definePreset(Aura, normalizeDesignRem({...}))` — es la decisión load-bearing
      de **DD-78** ("Aura es la base del tema... encima va todo lo nuestro"), documentada y medida,
      pero las tres afirmaciones "0 apariciones / objeto autónomo" no se tocaron y hoy son falsas:
      hay exactamente 1 aparición y es justo la del preset raíz → reescribir los tres párrafos para
      que digan que el preset SÍ envuelve Aura (`definePreset(Aura, …)`) desde DD-78, y que lo que
      no se overridea hereda de Aura a propósito (que es, de hecho, la razón de la decisión). No es
      intencional dejarlo así: ninguno de los tres ficheros es *dormant-by-design* y los tres se
      citan entre sí como la misma prueba. [arréglalo]

### Trabajo sin mergear

sin hallazgos (el único PR abierto, #142, tiene menos de 24h y su título ya avisa "no fundir").

### Panel de Cloudflare

no comprobado (sin `CLOUDFLARE_API_TOKEN` en este entorno).

---

## 2026-09-07

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados
> >7d). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Pasada C: 1 PR abierto
> (#50, `areses/video-transcription-5eeb2b`, creado 2026-09-06) — no cualifica, tiene <24h.

### Deuda de código

- [ ] **P2** `renamingId` es una señal muerta en las 3 list-pages admin: se declara
      (`agents-list-page.component.ts:188`, mismo patrón en `groups-list-page.component.ts:148` y
      `users-list-page.component.ts:129`) y se lee como guarda (`:531`, `:484`, `:416`), pero
      **nunca** se le asigna un id real — los únicos `.set(...)` de cada fichero son `.set(null)`
      en `onRenameCommit`/`onRenameCancel` (`:619-627`, `groups:573-581`, `users:500-508`), así que
      la rama `@if (renamingId() === agent.id)` de `agents-list-page.component.html:96` (y sus dos
      equivalentes) es inalcanzable. Vestigio del flujo "duplicar → borrador renombrable en sitio"
      retirado en S47 (comentario propio en `agents-list-page.component.ts:609`): la clave i18n que
      dispara el toast sigue en pie (`agents.toasts.duplicated`/`groups.toasts.duplicated`/
      `users.toasts.duplicated` = *"… duplicado como borrador"*, `es.json:1456,1255,1140`) aunque
      `onRowDuplicate` ya navega a un formulario de creación y no deja ningún borrador que renombrar
      → borrar `renamingId`, la rama de plantilla y las 3 claves i18n en las 3 páginas. [arréglalo]

- [ ] **P2** `buildMenuItems`/`confirmDelete` son bloques de 25-35 líneas casi verbatim entre
      agents/groups/users (`agents-list-page.component.ts:571-598,697-732` vs
      `groups-list-page.component.ts:523-550,627-660` vs `users-list-page.component.ts:455-478,
      518-548`), divergiendo solo en el tipo de entidad, la llamada al store y, en `users`, la
      ausencia de las llamadas a `linksStore`. **DD-43** (`docs/DECISIONS.md:468`) midió hace una
      semana que la duplicación entre estas páginas "no es verbatim" salvo *one-liners*, y rechazó
      por eso una base común — pero esa medición fue a nivel de fichero completo (77% de líneas
      divergentes) y no examinó estos dos métodos, que sí rondan el 90% idénticos línea a línea. No
      pide reabrir DD-43 en general: solo remedir estos dos bloques contra su propio criterio DD-4
      (`docs/DECISIONS.md:2431`: 2+ consumidores + duplicación genuina → consolidar) → extraer un
      `buildRowMenuItems(entity, handlers)` y un `confirmEntityDelete(...)` compartidos, o dejar
      escrito por qué estos dos quedan fuera del criterio de DD-43. [arréglalo]

- [x] **P1** Dos formas de emitir toasts sin criterio escrito de cuál es la vigente: el DS expone
      `ScToastService` (`projects/ui-smartcontact/src/lib/components/toast/sc-toast.service.ts`,
      exportado en `public-api.ts:31`, con `.success()/.info()/.warn()/.error()` +
      `provideScToast()`) pero **0 ficheros de `projects/supervisor`** lo importan — solo lo usa la
      demo de `sc-docs` (`toast-demo.component.ts`). Los **25 ficheros** de supervisor que
      notifican (incluidos los dos `confirmDelete` de arriba) inyectan `MessageService` de
      `primeng/api` directamente y arman `{ severity, summary, life }` a mano en cada sitio. Ni
      `docs/customs-catalog.md` ni `docs/DECISIONS.md` explican por qué la app real bypasea el
      wrapper que el propio DS construyó para ella → o se documenta como decisión consciente de no
      adoptarlo, o se migra supervisor a `ScToastService` y se borran ~25 repeticiones de
      `severity`/`life`. [arréglalo] — **cerrado** (medido 2026-11-29): el criterio está escrito en DD-211 §5 y vive en `ResultadoAccionService` (`core/services/resultado-accion.service.ts`), que usan 32 ficheros. Queda `conversations-page.component.ts` armando 7 toasts a mano: hallazgo aparte del frente del Supervisor.

### Deriva de docs

- [x] El propio skill de esta rutina se contradice sobre cuántos gates tiene `verify`:
      `.claude/skills/auditoria-semanal/SKILL.md:23` dice "25 pasos" y el mismo fichero,
      `SKILL.md:92`, dice "26 gates" — dos cifras distintas en el mismo doc. `docs/AUDIT-SEMANAL.md:5`
      y `docs/DOCS-INDEX.md:38` dicen 27; solo `CLAUDE.md:41` acierta con **29** (medido partiendo
      el script `verify` de `package.json` por `&&`: 29 pasos exactos, hoy). El propio
      `docs/handoff/design-system.md:1252-1254` ya avisó que esta cifra "vive en 4 sitios y
      ninguno la gatea" — la predicción se cumplió, siguió divergiendo → actualizar las 3 cifras
      atrasadas a 29. [gate-able — un guard que cuente los pasos de `verify` en `package.json` y
      compare esa cifra contra la que citan estos ficheros cerraría la clase entera, como ya hace
      CHECK J con los pasos con nombre de `ci.yml`] — **cerrado** (medido 2026-11-29): el skill ya no da cifra (`SKILL.md:23`: «los pasos de su script en `package.json`, sin cifra aquí»).

- [x] `docs/DOCS-INDEX.md:31` describe `docs/inventory.md` como "cada componente + wrapper/pure +
      **los 4 gaps abiertos**", pero `docs/inventory.md:86` dice explícitamente "Quedan **2**" (con
      una sección "Cerrados (verificado 2026-08-13)" para los otros dos), y `.impeccable.md:76` ya
      se corrigió a "2" ese mismo día. El puntero de `DOCS-INDEX.md` es el único que se quedó en 4,
      casi un mes después → cambiar "4" por "2". [arréglalo]

- [x] `agent-mini` (5º sitio en producción, `NEXT-SESSION.md:59`, `agent-mini.pages.dev`) no
      existe para los dos docs que gobiernan alcance/continuidad: `.impeccable.md:11` sigue
      diciendo "cuatro apps" y su tabla de qué se puede pulir (líneas 73-78) no lo lista, y
      `docs/traspaso.md:24` dice "las 4 apps en producción siguen vivas". Tampoco está en la cadena
      `typecheck` de `package.json` pese a tener su propio `tsconfig.app.json`
      (`projects/agent-mini/tsconfig.app.json`). Ya tiene handoff propio
      (`docs/handoff/agent-mini.md`, listado en `docs/DOCS-INDEX.md:40`), así que no es un frente
      dormant-by-design que deba quedar fuera — es un 5º sitio real sin cobertura en el
      guardarraíl de alcance ni en `verify` → añadir su fila a `.impeccable.md`, corregir "4" a "5"
      en `traspaso.md`, y valorar sumarlo a `typecheck`. [arréglalo] — **cerrado** (medido 2026-11-29): `.impeccable.md` y `docs/traspaso.md:24` ya cuentan seis apps, y `typecheck` incluye `projects/agent-mini/tsconfig.app.json`.

### Trabajo sin mergear

sin hallazgos (el único PR abierto, #50, tiene menos de 24h).

---

## 2026-08-31

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados
>
> > 7d). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Pasada C: MCP de
> > GitHub confirma **0 PRs abiertos** — sin hallazgos. Semana con 56 commits desde la última
> > pasada (DD-42 Angular 22/PrimeNG 22, DD-44 retirada del CVA en los 6 campos del
> > field-pattern, DD-45 lienzo blanco + peso del breadcrumb) — los dos hallazgos de código
> > salen de comparar ese salto con lo que quedó sin tocar alrededor.

### Deuda de código

- [x] ~~**P1** `projects/ui-smartcontact/package.json:24,27,30` fija las `peerDependencies` en
      Angular `^21.0.0` / `@primeuix/themes ^2.0.0` / `primeng ^21.0.0`, pero **DD-42**
      (`docs/DECISIONS.md:184`, 2026-08-25) subió el workspace raíz a Angular 22.1.3 /
      `@primeuix/themes` 3.0.0 / PrimeNG 22.1.0 (`package.json:90,99,101`) hace 6 días y el
      paquete de la librería nunca se realineó → si `publish:packages` vuelve a correr (hoy
      PARKED por DD-17, `AGENTS.md:34-36`), un consumidor instalaría un paquete que declara
      compatibilidad con Angular 21 mientras el código ya asume comportamiento de v22 (los
      selectores kebab-case y los slots `#x` que trajo DD-42) → subir los tres rangos a
      `^22.0.0` en el mismo commit que reactive `publish:packages`, o dejar la deuda anotada a
      propósito en DD-42.~~ **HECHO 2026-08-31** — `@angular/common`/`core`/`forms` a `^22.0.0`,
      `@primeuix/themes` a `^3.0.0`, `primeng` a `^22.0.0`. Mismo hallazgo, mismo día, en
      `projects/ui-smartcontact-icons/package.json` (`@angular/common`/`core` en `^21.0.0`) —
      no citado en el hallazgo original porque el grep de la auditoría solo miró el paquete de
      componentes; alineado también.
- [x] ~~**P2** `projects/ui-smartcontact/src/lib/components/textarea/sc-textarea.component.ts:24`
      afirma "Los campos que SÍ llevan CVA son los cinco del field-pattern" — falso desde
      **DD-44** (`docs/DECISIONS.md:75`, 2026-08-30), que retiró el `ControlValueAccessor` de
      los 6 componentes del field-pattern (inputtext, select, multiselect, datepicker,
      inputnumber, search). El propio refactor sí actualizó la referencia gemela en
      `sc-inputtext.component.ts:25-26` ("se retiró") pero dejó esta cross-reference de
      textarea sin tocar → corregir el comentario.~~ **HECHO 2026-08-31**.

### Deriva de docs

- [x] ~~`AGENTS.md:11-16` ("Current workspace baseline": Angular 21.x / PrimeNG 21.x /
      `@primeuix/themes` 2.x / ng-packagr 21.x / TypeScript 5.9.x) y `.impeccable.md:106`
      ("Angular 21 standalone + PrimeNG 21 + `@primeuix/themes` 2 + ng-packagr") citan una
      línea base que **DD-42** (`docs/DECISIONS.md:184`, 2026-08-25) dejó atrás hace 6 días: la
      real, por `package.json:90,99,101,123,126`, es Angular 22.1.3 / PrimeNG 22.1.0 /
      `@primeuix/themes` 3.0.0 / ng-packagr 22.1.1 / TypeScript 6.0.3. `AGENTS.md` es el
      documento que todo agente lee PRIMERO (`docs/DOCS-INDEX.md:19`) y el que manda "verificar
      el baseline real" en estos mismos tres ficheros (`AGENTS.md:6-9`) — quien se fíe del
      bloque en vez de mirar `package.json` arranca de un número con 6 días de retraso →
      actualizar los dos bloques a las cifras de DD-42.~~ **HECHO 2026-08-31** — los dos
      bloques a Angular 22.x / PrimeNG 22.x / `@primeuix/themes` 3.x / ng-packagr 22.x /
      TypeScript 6.0.x.

### Trabajo sin mergear

sin hallazgos.

---

## 2026-08-24

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados
>
> > 7d). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Pasada C: MCP de
> > GitHub confirma **0 PRs abiertos** — sin hallazgos. Pasada A: sin hallazgos nuevos (revisado
> > RxJS vs signals — los 3 `.subscribe()` del supervisor son legítimos, sin alternativa signal —,
> > `audit:api-era` en 77 señales/16 decoradores sin regresión, CVA de los wrappers de formulario,
> > `canonicalize()` más allá del ya trackeado, y los stores de `repositories/instances/`; todo
> > limpio o ya cubierto por el backlog abierto de sesiones previas).

### Deuda de código

sin hallazgos.

### Deriva de docs

- [x] `docs/customs-catalog.md:459` (§2.9 IftaLabel) cita el color del label como
      `iftalabel/color #8f97a3`, atado explícitamente a `--sc-text-subtle`, pero ese token resuelve
      hoy a `--sc-color-slate-600` = `#6f7784` (`02-semantic.css:84` → `01-primitive.css:58`);
      `#8f97a3` es slate-500 (`01-primitive.css:57`), el valor previo al cambio de contraste AA del
      2026-07-19 (el propio §1.7 de este catálogo, "AA por delante de la jerarquía"). El pie del
      documento marca la última actualización en 2026-08-13 — posterior al cambio real — así que
      esta fila quedó fuera de ese barrido → corregir el hex a `#6f7784`, o mejor, quitar el hex fijo
      y remitir solo al nombre del token para que no vuelva a desincronizarse. [arréglalo]
      **CERRADO 2026-08-24** por la segunda vía, la de quitar el hex. Y al ir a arreglarlo apareció
      el MISMO fallo una fila más arriba: §1.1 citaba el primary como `#344a70` (blue-500) cuando
      `--sc-bg-primary` resuelve a blue-700 `#1b273d`. Los dos se cierran igual —remitiendo al
      nombre del token— y el pie del catálogo lo deja escrito como criterio, porque el patrón se
      va a repetir mientras queden hexes a mano en ese documento.

### Trabajo sin mergear

sin hallazgos.

---

## 2026-08-17

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados
>
> > 7d). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Pasada C: MCP de
> > GitHub confirma **0 PRs abiertos** — sin hallazgos. Pasada B: verificados a mano contra el
> > código conteo de componentes (51), hex de marca (`sky-500`/`amber-500`), el par 104 de
> > `audit:border-surfaces`, los 2 gaps abiertos de `.impeccable.md`/`inventory.md`, las 16 reglas
> > de `LEARNINGS.md`, los 8 pasos con nombre de `ci.yml` y el orden de `DECISIONS.md` — todo
> > cuadra con el código, **sin hallazgos**. Al verificar sí salió un ítem del backlog de abajo
> > (2026-08-04) que ya estaba resuelto sin marcar — cerrado en esta pasada, ver más abajo.

### Deuda de código

- [x] **P1** El wiring de `TopBarSlotService` (viewChild del `TemplateRef` + `afterNextRender` +
      `setActions` + limpieza) se repite carácter a carácter en **16 páginas** —
      `projects/supervisor/src/app/features/admin/users/pages/users-list-page.component.ts:93-101`
      y, con el mismo cuerpo, `agents-list-page.component.ts:121-129`,
      `repo-list-page.component.ts:75-83`, `labels-page.component.ts:80-88`,
      `templates-page.component.ts:69-77`, `groups-list-page.component.ts:110-118`,
      `entities-page.component.ts:68-76`, más las 6 páginas de alta/edición y `categories-page`/
      `rules-page`/`rule-builder-page` — y la limpieza sale en **dos idiomas** sin criterio escrito:
      `destroyRef.onDestroy(() => this.topBarSlot.clearActions())` inline en las list-pages
      (`users-list-page.component.ts:100`) vs `ngOnDestroy(): void { …; this.topBarSlot.clearActions(); }`
      explícito en las páginas de alta/edición (`agent-form-page.component.ts:677`); el propio
      docstring del servicio (`top-bar-slot.service.ts:19-20`: "la página registra en
      `ngOnInit`/`afterNextRender` y limpia en `ngOnDestroy`") solo documenta uno de los dos →
      extraer un helper (`useTopbarActions(tplRef)`) que encapsule el wiring + un único idioma de
      limpieza, y hacer que las 16 páginas lo consuman. [arréglalo] — **cerrado** (medido 2026-11-29): el wiring vive en `core/layout/top-bar/use-topbar-actions.ts`; lo usan 24 ficheros y ninguna página llama a `setActions` a mano.
- [x] **P2** `isNameTaken()` está duplicado carácter a carácter entre los dos stores de Memory:
      `categories.store.ts:50-54` (`this._categories().some(c => c.id !== exceptId && c.name...)`) y
      `entities.store.ts:69-73` (idéntico salvo el nombre del signal). Es distinto del hallazgo ya
      trackeado sobre "criterio de nombre-duplicado inconsistente en los form panels" (ese mira el
      lado consumidor; este es la implementación clonada en los stores) → extraer un
      `isNameTaken<T extends { id: string; name: string }>(list, name, exceptId?)` genérico y hacer
      que ambos stores lo consuman. [arréglalo] — **cerrado** (medido 2026-11-29): `isNameTaken` genérico en `core/utils/store-helpers.ts:21`, y los dos stores lo consumen.
- [x] **P2** `onSearchKey()` (vaciar el buscador con Escape, o `blur()` si ya está vacío) se
      repite en 6 list-pages admin con una variante que diverge en forma sin motivo documentado:
      guard clause `if (event.key !== 'Escape') return;` en
      `users-list-page.component.ts:569-575`, `agents-list-page.component.ts:746-752`,
      `repo-list-page.component.ts:355-361`, `templates-page.component.ts:355-361`,
      `groups-list-page.component.ts:674-680`, frente al mismo cuerpo anidado en
      `if (event.key === 'Escape') { … }` en `labels-page.component.ts:331-338` → mover a un util/
      directiva de búsqueda compartido que las 6 páginas consuman igual. [arréglalo] — **cerrado** (medido 2026-11-29): `escapeSearch` compartido (`core/utils/escape-search.ts`); las tres `onSearchKey` que quedan delegan en él.

### Deriva de docs

sin hallazgos.

### Trabajo sin mergear

sin hallazgos.

---

## 2026-08-13

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados
>
> > 7d). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. Pasada C: `gh`/MCP
> > de GitHub confirma **0 PRs abiertos** en el repo — sin hallazgos.

### Deuda de código

- [x] ~~**P1** Los 4 componentes de referencia que `AGENTS.md:267-282` manda inspeccionar antes de
      generar nada conviven en dos eras de API sin criterio escrito: `sc-button.component.ts:31-61`
      (el más citado y copiado del set) sigue en `@Input()`/`@Output()` puro, mientras
      `sc-toggleswitch.component.ts:37-40` e `sc-inputtext.component.ts` ya usan `input()`/`output()`
      de signals — confirmado también a nivel de librería: 16 ficheros con `@Input()` vs 19 con
      `= input(` en `projects/ui-smartcontact/src/lib/components`, sin ninguna nota en `AGENTS.md`,
      `docs/DECISIONS.md` ni `docs/migration-safety.md` sobre cuál es la era objetivo → decidir y
      documentar (DD-N) la era objetivo; si es signals, migrar `sc-button` primero por ser la
      referencia más citada.~~ **HECHO 2026-08-14** — **DD-38**: la era objetivo es señales,
      `sc-button` migrado (15 `input()` + 1 `output()`, getters → `computed()`), nota de era en
      `AGENTS.md` → _Reference Components_ + anti-patrón, y **gate nuevo `audit:api-era`** (el 26 de
      `verify`) que es un trinquete: la lista de pendientes solo mengua, y también se pone rojo si
      dejas dentro uno ya migrado. Tres matices que el hallazgo no veía, todos medidos: (a) el
      **19** era un `grep '= input('` literal — con `input.required(` y `model()` la librería estaba
      en **34 señales / 16 decoradores**, o sea que la era mayoritaria ya era señales por más de 2:1;
      (b) **las apps ya están al 100%** — el único `@Input()` del supervisor es un _comentario_ de
      `sidebar-nav-item.component.ts` que explica por qué NO lo usa, así que la deuda es solo de la
      librería; (c) el guard cazó un decimoséptimo que el grep del hallazgo no miraba, **`sc-icon`**
      del paquete de iconos. Lo que hace la migración barata: de los 17, **0** usan `@Input() set` y
      **0** son CVA. Quedan 16 en el trinquete, por lotes.
- [x] ~~**P1** `createFormDirtyState()` se documenta como "patrón único plataforma-wide" pero solo
      lo usaban las 3 páginas admin; AED y el rule-builder reimplementaban el par pristine/dirty con
      `JSON.stringify` crudo.~~ **HECHO 2026-08-13**, con un matiz que el hallazgo no veía: las 3
      páginas de AED usan `pristine` **también para restaurar** el formulario al descartar
      (`form.set(structuredClone(pristine()))`), y `createFormDirtyState` guarda el pristine
      _serializado_ — migrarlas enteras habría roto "descartar cambios". Así que se partió en dos:
      el **rule-builder** migra completo (su pristine solo comparaba) y las **3 de AED** conservan su
      signal y comparten solo la comparación, vía `stableStringify` ya re-exportado.
      Lo que se arregla de verdad no es la duplicación, es un defecto: con `JSON.stringify` crudo
      `{x:1,y:2}` y `{y:2,x:1}` salen **distintos** → falso SUCIO (Guardar se activa sin tocar nada),
      y dos `Set` distintos salen **iguales** → falso LIMPIO (un cambio real se pierde). Verificado en
      consola antes de tocar nada. Gate: `e2e:supervisor` 125/125 + AOT + typecheck + lint.

- [x] ~~**P1** El port presentacional `sc-bulk-transcription-modal` del DS
      (`sc-bulk-transcription-modal.component.ts:41-51`: "recibe los contadores YA calculados...
      Animaciones 1:1 con el molde: hero count-up, delta flotante, pulse del caption, nudge del
      toggle") se exporta en `public-api.ts` y no lo consume nadie fuera de `sc-docs`; la app
      (Memory) reimplementó el mismo modal desde cero con las mismas animaciones bajo otros nombres
      (`bulk-transcription-modal.component.ts:87-93` `isPulsing`/`deltaGhost`/`isShaking`, `:302-331`
      `firePulseAndFlash`) → adoptar `<sc-bulk-transcription-modal>` en Memory (aportando solo los
      contadores, que es justo lo que el componente del DS espera) o, si quedó desfasado del caso
      real, retirarlo del DS.~~
      **RESUELTO 2026-08-14 — ninguna de las dos ramas: es [intencional].** Las dos se descartaron
      con medición, y en este orden:
      · **Adoptarlo en Memory, NO**: comparados fichero a fichero, ya no son el mismo modal. El port
      se quedó en la v26 de junio (`git log`: última edición funcional el 2026-06-13) y la app
      siguió con el redesign S58. La app tiene y el port no: **badges iconográficos**
      include/warn/exclude en el hero —que sustituyeron al texto denso (`heroHint`) que el port
      sigue pintando—, **franja de error** `role="alert"`, **estado de carga** en el botón de
      procesar, y el shell delegado en `<sc-dialog>` (el port renderiza su propio `role="dialog"`).
      Adoptarlo sería una regresión visible en producción, no una consolidación.
      · **Retirarlo del DS, TAMPOCO** — y esto es lo que el hallazgo no podía ver, porque solo miró
      consumidores: **el modal está en el Kit**. `kit-export-dtcg.json` lo modela con tokens
      propios (borde, header, subheader, título, footer) bajo `aura/custom`, cuya única otra rama
      es `typography`: es decir, es **el único componente custom que el Kit modela**. Retirar su
      implementación dejaría sin implementar la única pieza custom del sistema de diseño. Que "no
      lo use nadie" no significa que sobre — significa que **la app se adelantó al Kit**, que es
      otra conversación (y es de Rafa y Marta, en Figma, no del código).
      Se cierra como **[intencional]**, mismo criterio con el que se reclasificó `sc-illustrated-avatar`
      el 2026-08-13, y queda avisado en el docstring del propio componente para que la próxima
      pasada no lo vuelva a levantar. **Sin DD**: es un triaje, no una decisión de arquitectura
      nueva — el criterio ("el DS implementa el Kit, no la app") ya vive en el diseño del repo.

  **Hallazgo NUEVO que salió tirando de este hilo** (más pequeño, pero real y verificable): la
  rama `aura/custom` del export del Kit **no la clasifica ningún coverage-map**, así que ni se
  genera su familia `--sc-cmp-*` ni salta nada si el Kit añade mañana otro custom; y la SCSS del
  componente tira de tokens semánticos (`--sc-text-secondary`, `--sc-spacing-*`) en vez de los de
  su propia familia. Es la clase de agujero que `tokens:parity` ya cubre para `semantic/common`,
  `app` y `effects`. [gate-able]

- [x] ~~**P2** Los 9 stores de `projects/supervisor/src/app/features/admin/repositories/instances/`
      (`entidades.ts:74-95`, `agendas.ts:74-95`, y 7 más) son la misma clase boilerplate carácter a
      carácter — `@Injectable` + `addItem`/`updateItem`/`deleteItem`/`deleteItems` como pass-through
      1:1 a `createLocalStore` — y solo cambia el nombre del tipo → `createRepoStore<T>(opts)` en
      `local-store.factory.ts` que devuelva directamente un `RepoStore<T>`, sin clase por entidad.~~
      **HECHO 2026-08-14**: `createRepoStore<T>(nombre, config)` en `local-store.factory.ts`; las 9
      clases pasan a una constante de 6 líneas (**−144 líneas netas**). Devuelve un `InjectionToken`
      con factory `providedIn: 'root'`, no un objeto suelto, y eso es lo que hace que el cambio sea
      de verdad no-invasivo: conserva el singleton **perezoso** (el `localStorage` se lee en la
      primera inyección, no al importar el módulo) y **`inject(XStore)` no cambia en ningún
      consumidor** — ni en las 9 páginas ni en `agent-form-page.component.ts:154`. Lo que permitió
      borrar la clase entera: el `LocalStore<T>` que ya devolvía el factory **cumple `RepoStore<T>`**,
      que es un subconjunto suyo. Verificado: 9 claves de `localStorage` distintas y preservadas una a
      una (un error ahí habría vaciado un repositorio), 0 usos de esos símbolos en posición de tipo o
      en `providers:`, typecheck + AOT del supervisor + `e2e:supervisor`.

### Deriva de docs

- [x] ~~El comentario del CHECK E en `scripts/docs-coherence.mjs:25-27` dice que el gate "nace de
      dos derivas reales: el README raíz decía 49 y el del paquete '~55'" citando
      `projects/ui-smartcontact/README.md` como motivo — pero el alcance del propio check
      (`scripts/docs-coherence.mjs:63-64`: "checks A-E siguen con el alcance de docs:guard", que no
      escanea `projects/**`) excluye exactamente ese fichero: `projects/ui-smartcontact/README.md:25`
      sigue en "~55 componentes" (ítem ya abierto en la sección 2026-08-04 de este doc) y CHECK E
      nunca podrá cazarlo → matizar el comentario: el caso real que originó el gate queda fuera de su
      alcance hasta que se amplíe como CHECK F (que sí camina `projects/**` vía `mdDeProyectos()`).~~
      **HECHO 2026-08-14, pero al revés**: en vez de matizar el comentario para que dijera la verdad
      sobre un agujero, se tapó el agujero — **CHECK E ya camina `projects/**`** vía `mdDeProyectos()`,
igual que CHECK F. Nada más ampliarlo se puso rojo él solo con el caso real que llevaba abierto
desde el 2026-08-04 (`projects/ui-smartcontact/README.md:25`, "~55" contra 51), que es la mejor
      validación posible de un guardián: no hizo falta fabricarle un caso malo. Cerrado también, por
      tanto, el ítem gemelo de la sección 2026-08-04.

## 2026-08-10

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs). Contra AGENTS.md/.impeccable.md/customs-catalog.md/DOCS-INDEX.md. La deriva de `docs/DECISIONS.md` (newest-first) ya está capturada en la sección 2026-08-04 de abajo, sin resolver — no se repite aquí.

### Deuda de código

- [x] ~~**P1** `sc-illustrated-avatar` local del supervisor duplica un componente que el propio DS ya retiró y consolidó en `sc-avatar`~~ → **reclasificado 2026-08-13, no es deuda**: `.impeccable.md:75-76` y `docs/inventory.md:93` (actualizados ese mismo día) documentan que es uno de los **2 gaps abiertos** del DS — `sc-avatar` solo expone buckets de tamaño (`illustrationName`/`illustrationPool`/`illustrationBase`), no **píxeles exactos**, que es justo lo que `illustrated-avatar` necesita. El hallazgo original no distinguió "expone el mismo contenido" de "expone el mismo control de tamaño". Es override **intencional** hasta que el DS resuelva el gap de tamaño; no reemplazar sin eso. [intencional]
- [ ] **P1** `AgentChannelTableComponent` y `GroupAssignmentTableComponent` se documentan a sí mismos como "contraparte simétrica" (comentario en `group-assignment-table.component.ts:25`) pero divergen en UX (selección múltiple + bulk pause/unassign vs picker simple) sobre el mismo modelo `GroupAgentLink[]`, y comparten un helper `canonicalize()` copiado verbatim (`agent-channel-table.component.ts:269` = `group-assignment-table.component.ts:168`, idéntico carácter a carácter) → extraer un editor compartido de links agente↔canal/grupo (o al menos mover `canonicalize()` a un util común) y decidir una única UX para añadir/quitar un link. [arréglalo]
- [ ] **P1** El patrón "form panel de alta/edición" se reimplementa 5 veces (signal por campo, sync `initial`→signals, autofocus vía `ViewChild`+`queueMicrotask`, `onSave` create-vs-update) con **dos criterios distintos** de nombre-duplicado sin documentar: `existingNames`/`.some()` en `label-form-panel.component.ts:56,127` y `template-form-panel.component.ts:40` vs `store.isNameTaken()` en `category-form-modal.component.ts:155` y `entity-form-modal.component.ts:122` — mientras `repo-form-panel.component.ts:46` ya es genérico (`RepoFormPanelComponent<T>`, sirve 7 tipos de entidad) y no se reusa → generalizar `RepoFormPanelComponent` (o extraer el estado a un helper compartido) y unificar el criterio de nombre-duplicado. [arréglalo]
- [x] **P2** `ClipboardService` del supervisor es una copia carácter-a-carácter de `ScClipboardService` del DS (`projects/supervisor/src/app/core/services/clipboard.service.ts:12` vs `projects/ui-smartcontact/src/lib/core/services/sc-clipboard.service.ts:14`) y no la inyecta nadie (0 usos fuera de su propio fichero y del barrel `core/services/index.ts:4`) → borrar el fichero y su export; usar `ScClipboardService` del DS si hace falta. [gate-able — un guard que barra exports sin ningún import en el resto del árbol (dead-export sweep) habría cazado esto solo] — **cerrado** (medido 2026-11-29): `clipboard.service.ts` ya no existe en `core/services/`.
- [x] **P2** Dos utils de `supervisor/shared/utils/` bifurcan (fork) su equivalente ya publicado por el DS en vez de importarlo, y una de las dos copias está además muerta: `icon-size.ts:24-38` es copia byte-a-byte de `sc-icon-sizes.ts` del paquete `@smartcontact-hub/icons` (usado solo en `label-chip.component.ts`) y `is-typing-target.ts:7` es copia byte-a-byte de `projects/ui-smartcontact/src/lib/core/utils/is-typing-target.ts` (0 usos en supervisor) → borrar `is-typing-target.ts` local; en `icon-size.ts`, importar de `@smartcontact-hub/icons` en vez de re-declarar. [gate-able — mismo dead-export sweep que el punto anterior] — **cerrado** (medido 2026-11-29): `icon-size.ts` e `is-typing-target.ts` ya no existen en `shared/utils/`.

### Deriva de docs

- [x] ~~`README.md:19` (raíz del repo) dice "**49** wrappers/customs `sc-*`" pero `docs/inventory.md:28` (auto-generado por `component-audit`) dice "**51 componentes**"~~ — **cerrado**: `README.md:19` ya dice 51 (arreglado en `1674bf1`, "feat(gates): la doc ya no puede mentir sobre cifras..."), cuadra con `docs/inventory.md:28` y con `node scripts/component-audit.mjs check` (verificado 2026-08-13).
- [x] `docs/customs-catalog.md:52` documenta el primary de marca como `#344a70` ("navy-500") vía `semantic.primary.color = var(--sc-bg-primary)`, pero `--sc-bg-primary` resuelve hoy a `--sc-color-blue-700` = `#1b273d` (`02-semantic.css:22`, `01-primitive.css:24`) — el código está bien y pasa `tokens:parity` (`sc-bg-primary` es `enforce` contra `primary.color` del export en `scripts/color-map.mjs:42`), pero el hex de ejemplo del catálogo quedó desactualizado (distinto del pie de página ya señalado en la sección 2026-08-04: aquí el valor en sí es incorrecto, no solo la fecha) → actualizar el hex de la fila a `#1b273d`/blue-700. [arréglalo] — **cerrado** (medido 2026-11-29): `customs-catalog.md:52` ya dice `blue-700` (`#1b273d`).

## 2026-08-04

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs). Contra
> `AGENTS.md` / `.impeccable.md` / `docs/customs-catalog.md` / `docs/DOCS-INDEX.md`.

### Deuda de código

- [x] **P1** Patrón de selección fragmentado en 3 formas sin decisión escrita:
      la clase `SelectionState` (`groups-list-page.component.ts:144`,
      `users-list-page.component.ts:131`) vs un `selectedIds` signal nativo con
      opt-out ya documentado (`agents-list-page.component.ts:175-186`: migró fuera
      de `SelectionState` a favor de `p-tableHeaderCheckbox`/`p-tableCheckbox`) vs
      el mismo `selectedIds` signal sin documentar el porqué
      (`templates-page.component.ts:94`, `labels-page.component.ts:103`,
      `repo-list-page.component.ts:94`). El docstring de
      `selection-state.ts:7-8` sigue listando agents/labels/repositories como si
      compartieran el patrón que resuelve, y ya no es así → escribir la decisión
      (retirar `SelectionState` a favor del patrón de agents, o al revés) y migrar
      los rezagados, o corregir el docstring. [arréglalo] — **cerrado** (medido 2026-11-29): `selection-state.ts` ya no existe y `SelectionState` tiene 0 usos.
- [ ] **P1** `labels` monta un 4º diálogo de confirmación desde cero
      (`delete-labels-dialog.component.ts:18-24`: stack de chips + conteo de
      agentes afectados) en vez de componer `sc-impact-preview-dialog`, que ya
      resuelve exactamente ese patrón (impacto de una operación masiva con chips
      removibles) y está en uso en agents/groups/users para el bulk-edit → extender
      `sc-impact-preview-dialog` (o `sc-delete-entity-dialog`) para cubrir borrado
      con conteo de impacto en vez de un componente nuevo. [arréglalo]
- [x] **P2** `GroupAgentLinksStore.readFromStorage`/`writeToStorage`
      (`group-agent-links.store.ts:152-176`) duplican casi verbatim —mismos
      comentarios incluidos— la lógica de storage versionado de `createLocalStore`
      (`local-store.factory.ts:51-75`); no puede reusar el factory tal cual porque
      su entidad tiene clave compuesta (`agentId`+`groupId`), pero el storage no
      depende de la clave → extraer un `createVersionedStorage` que no asuma
      `id: number` y que ambos lo consuman. [arréglalo] — **cerrado** (medido 2026-11-29): el store usa `createVersionedStorage` de `local-store.factory.ts`.
- [x] **P2** `bulkUpdate` repite la misma forma exacta (guard de vacío + `Set`
  - `for...of` + `switch`→`patch` + `updateItem`) en tres stores admin
    (`agents.store.ts:69-93`, `groups.store.ts:48-68`, `users.store.ts:62-73`)
    → `bulkUpdatePatch<T>(store, ids, patchFn)` genérico en
    `local-store.factory.ts` que reciba el `switch` como callback. [arréglalo] — **cerrado** (medido 2026-11-29): `bulkUpdatePatch` en `core/utils/store-helpers.ts`. Y desde DD-267 los tres `bulkUpdate` ya no existen: nadie los llamaba desde DD-215 y DD-227.

### Deriva de docs

- [x] ~~`docs/DECISIONS.md:9` promete "Formato DD-N, newest first", pero
      DD-21..DD-34 se anexaron en orden ASCENDENTE al final~~ — **cerrado**: el
      fichero se reordenó 37→1 el 2026-08-13 (commit `7fff4e7`, "docs: arregla los
      estados falsos de DECISIONS..."), verificado con
      `grep -n '^## DD-' docs/DECISIONS.md` (DD-37 primero, DD-1 último) y ahora
      gateado por CHECK I de `docs:coherence` (falla si un DD queda por debajo de
      uno más antiguo).
- [x] ~~`docs/customs-catalog.md:905` dice "Última actualización: 2026-06-14",
      pero el cuerpo tiene secciones fechadas hasta el 2026-07-22 (§1.9,
      `docs/customs-catalog.md:321`) — el pie lleva más de un mes de contenido
      nuevo sin tocarse → actualizar la fecha al último cambio real, o quitar el
      pie fijo y remitir a las fechas inline de cada sección. [arréglalo]~~
      **CERRADO, verificado 2026-08-17**: el pie (hoy `docs/customs-catalog.md:917`)
      dice "Última actualización: 2026-08-13 (auditoría de documentación; antes decía
      2026-06-14...)" — ya se corrigió en una sesión intermedia sin marcar la casilla.
- [x] ~~`projects/ui-smartcontact/README.md:25` afirma "~55 componentes
      `sc-*`"; el conteo real (`docs/inventory.md:28`, mantenido al día por
      `npm run audit:components` dentro de `verify`) da 51. Fuera del alcance de
      `docs:guard`, que no escanea `projects/**` (nota en
      `docs/DOCS-INDEX.md:90`) → cambiar la cifra a 51 (o a "más de 50" para no
      requerir mantenimiento exacto); un guard nuevo que compare la cifra citada
      en los README de paquete contra el conteo real de componentes cerraría esta
      clase de deriva para siempre.~~ **HECHO 2026-08-14**: cifra a **51** y, como
      pedía el `[gate-able]`, **la clase entera queda cerrada** — CHECK E de
      `docs:coherence` ahora escanea también los `.md` de `projects/**`, así que
      la próxima cifra a mano que se desfase falla en su propio commit. De paso,
      ese mismo README repetía la claim que la auditoría de agosto ya había
      desmentido en `guia-tokens` (que el preset hace `definePreset(Aura, …)`,
      cuando `definePreset` tiene **0 apariciones** en `projects/`): corregida
      ahí también.

<!-- Las secciones fechadas se insertan aquí, la más nueva primero. -->

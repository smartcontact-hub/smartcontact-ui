import { NgClass, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  DestroyRef,
  Injector,
  effect,
  ElementRef,
  inject,
  signal,
  TemplateRef,
  contentChild,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import type { FilterMetadata, SortMeta, TableState } from 'primeng/api';
import {
  Table,
  TableModule,
  type ExportCSVOptions,
  type TableEditCancelEvent,
  type TableEditCompleteEvent,
  type TableEditInitEvent,
  type TableFilterEvent,
  type TableRowCollapseEvent,
  type TableRowExpandEvent,
  type TableRowReorderEvent,
  type TableLazyLoadEvent,
  type TablePageEvent,
  type TableRowSelectEvent,
  type TableRowUnSelectEvent,
} from 'primeng/table';
import { ScIconComponent } from '@smartcontact-hub/icons';

import {
  ScColumnDef,
  ScDatatableRowEditEvent,
  ScDatatableRowEvent,
  ScDatatableRowKeyEvent,
  ScDatatableRowReorderEvent,
  ScRowAriaLabelFn,
  ScRowEditLabels,
  ScRowExpandLabels,
  ScRowTemplateContext,
  ScRowStyleClassFn,
} from '@smartcontact-hub/components/core';
import { ScComponentSize } from '@smartcontact-hub/components/core';
import { ScButtonComponent } from '@smartcontact-hub/components/button';
import { ScSkeletonComponent } from '@smartcontact-hub/components/skeleton';

/**
 * Piel de la tabla. `list` es la GRAMÁTICA DE TABLA-LISTA de administración
 * (cabecera silenciosa sin fondo, fila alta, hairline `border-default`,
 * `table-layout: fixed`). La publica el TEMA —`sc-preset/css.ts`—, así que
 * viaja con él: un consumidor nuevo pide `variant="list"` y le sale la misma
 * tabla sin copiar una línea de CSS.
 *
 * Es opt-in a propósito: `default` deja la tabla del preset tal cual, que es lo
 * que quiere una tabla que NO es una lista de administración (la de llamadas
 * del Comunicador, por ejemplo).
 */
export type ScDatatableVariant = 'default' | 'list';

/**
 * Con qué se marca una fila, los cuatro casos de primeng.dev/table «Selection»:
 *   - `checkbox`: una casilla por fila y la de «todas» en la cabecera; la fila no selecciona al clicarla, abre
 *     (`Checkbox`). Es lo de siempre en `multiple`.
 *   - `radio`: un botón de opción por fila; la fila no selecciona al clicarla (`Radio`). Solo con `single`.
 *   - `none`: sin columna; selecciona el clic en la fila y el teclado de PrimeNG (↑ ↓ Inicio Fin Espacio Intro)
 *     (`Single`, `Multiple`, `Keyboard`). Es lo de siempre en `single`.
 */
export type ScDatatableSelectionColumn = 'checkbox' | 'radio' | 'none';

/** Mapa de filtros de p-table (por campo + `global`). */
export type ScDatatableFilters = Record<string, FilterMetadata | FilterMetadata[]>;

/**
 * Payload de `sortChange`. En `sortMode` `single`, la columna y su sentido; sin `field` (y `order` 0), la tabla se ha
 * quedado sin orden (el tercer clic de `removableSort`). En `multiple`, `multiSortMeta` trae todas, por prioridad.
 */
export interface ScDatatableSortEvent {
  readonly field: string | undefined;
  readonly order: number;
  readonly multiSortMeta?: readonly SortMeta[];
}

/**
 * Tabla de datos sobre PrimeNG `<p-table>`. El theming lo resuelve el preset
 * `datatable.ts` (ya tokenizado a `--sc-scale-*`); el wrapper aporta solo la
 * superficie de API data-driven (column-defs + template de celda por columna) y
 * la proyección de slots.
 *
 * MVP no-lazy (lote 8-2): `value`/`columns`/`sortable`/`paginator`/`selección`.
 * El orden y la paginación los resuelve p-table client-side; lazy/filter llegan
 * en 8-3 como output `(lazyLoad)`.
 *
 * Slots de proyección:
 *   - `[scTableCaption]` → cabecera de la tabla (toolbar: search, column-selector…).
 *   - `[scTableEmpty]`   → fila sin-datos (envuelve `sc-empty-state`).
 * Celdas custom: `ScColumnDef.cellTemplate` (contexto `{ $implicit: row, rowIndex }`).
 *
 * B4 añade las 4 capacidades que las tablas del supervisor traían a mano y que
 * eran justo lo que impedía migrarlas:
 *   - `[rowStyleClass]`     → clases por fila (seleccionada, clicable, leída…).
 *   - `(rowClick)`          → la fila abre; la casilla de selección no.
 *   - `(rowContextMenu)`    → click derecho, para el `<p-menu>` compartido.
 *   - `[visibleColumns]`    → visibilidad y ORDEN, cableable a `sc-column-selector`.
 */
@Component({
  selector: 'sc-datatable',
  imports: [TableModule, NgClass, NgTemplateOutlet, ScButtonComponent, ScIconComponent, ScSkeletonComponent],
  templateUrl: './sc-datatable.component.html',
  styleUrl: './sc-datatable.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.sc-datatable--list]': "variant() === 'list'",
    '[class.sc-datatable--overflow-right]': 'overflowRight()',
    '[class.sc-datatable--overflow-left]': 'overflowLeft()',
    // `scrollHeight="flex"`: con lista virtual la tabla LLENA el alto (la lista virtual lo necesita);
    // sin ella, se AJUSTA a sus filas y solo hace scroll si no caben (DD-95).
    '[class.sc-datatable--fill]': 'visualFill()',
    // Con scroll propio: el tema estiliza su barra sin preguntar a `p-table` por `.p-datatable-scrollable`.
    '[class.sc-datatable--scroll]': 'scrollable()',
    '[class.sc-datatable--fit]': "scrollable() && scrollHeight() === 'flex' && !visualFill()",
    // Sin la clase si también es `scrollable`: ahí la cabecera ya la fija PrimeNG
    // dentro de la tabla, y el tema no tiene que preguntar a `p-table` por ello.
    '[class.sc-datatable--sticky-header]': 'stickyHeader() && !scrollable()',
    // Lo que la cabecera de fila (DD-194) necesita saber para pintar como la `td`, sin preguntar a `p-table`
    // por `.p-datatable-sm`, `-lg`, `-gridlines` ni `-resizable-table`.
    '[class.sc-datatable--sm]': "size() === 'sm'",
    '[class.sc-datatable--lg]': "size() === 'lg'",
    '[class.sc-datatable--gridlines]': 'showGridlines()',
    '[class.sc-datatable--resizable]': 'resizableColumns()',
    // Con el esqueleto puesto, la tabla se anuncia ocupada: cada `p-skeleton` ya es `aria-hidden` (primeng.dev/skeleton,
    // «Accessibility»).
    '[attr.aria-busy]': 'skeleton() || null',
  },
})
export class ScDatatableComponent<T = unknown> {
  /** Las filas a pintar. */
  readonly value = input<readonly T[]>([]);
  /**
   * Definición de las columnas: qué campo muestra cada una, cómo se titula y cómo se ordena. Es el
   * modelo que usan las 16 tablas de hoy.
   */
  readonly columns = input<readonly ScColumnDef<T>[]>([]);
  readonly dataKey = input<string | undefined>(undefined);

  /**
   * Columnas visibles, por `field` y **en orden de pintado**. Es el formato que
   * emite `sc-column-selector` en `(orderedVisibleChange)` (su `key` = nuestro
   * `field`), así que cablear las dos es pasar el array tal cual.
   *
   * Sin informar, se pintan todas las de `columns()` en su orden declarado. Un
   * `field` del array que no exista en `columns()` se ignora.
   */
  readonly visibleColumns = input<readonly string[] | undefined>(undefined);

  readonly paginator = input(false, { transform: booleanAttribute });
  readonly rows = input<number | undefined>(undefined);
  readonly rowsPerPageOptions = input<number[] | undefined>(undefined);
  /**
   * La primera fila de la página abierta, en las dos direcciones como en `p-table` (`[(first)]`). Quien filtra las filas
   * fuera de la tabla la vuelve a `0` al cambiar la búsqueda: si no, la página abierta puede quedar fuera de rango, y el
   * paginador de PrimeNG solo retrocede una (desde la tercera, la tabla se quedaba en blanco).
   */
  readonly first = model<number>(0);

  /** `'single'` (click en la fila) · `'multiple'` (checkboxes) · `null` (sin selección). */
  readonly selectionMode = input<'single' | 'multiple' | null>(null);
  /** Selección two-way: la fila (single) o el array de filas (multiple). */
  readonly selection = model<T | readonly T[] | null>(null);
  /**
   * Con qué se marca la fila (`ScDatatableSelectionColumn`). Sin informar: casilla en `multiple`, clic en la fila en
   * `single`, que es lo que hacían las tablas antes de existir este input. `radio` solo vale con `single` y `checkbox`
   * solo con `multiple`; otra combinación se queda en el valor por defecto de su modo.
   */
  readonly selectionColumn = input<ScDatatableSelectionColumn | undefined>(undefined);
  /**
   * El de p-table tal cual: con él, un clic en la fila sustituye la selección y Cmd/Ctrl+clic añade o quita. Solo
   * cuenta cuando selecciona la fila (`selectionColumn` `none`); en pantallas táctiles PrimeNG lo ignora.
   */
  readonly metaKeySelection = input(false, { transform: booleanAttribute });

  /** Orden inicial (client-side; p-table reordena `value`). */
  readonly sortField = input<string | undefined>(undefined);
  /** Sentido de la ordenación inicial: `1` ascendente, `-1` descendente. */
  readonly sortOrder = input<number>(1);
  /**
   * El orden lo pone QUIEN USA la tabla: pinta el indicador y emite `(sortChange)`, pero no toca las filas
   * (`customSort` de p-table, sin manejador). Sin esto p-table reordena `value` por el valor crudo del campo
   * ENCIMA del orden que recibe, y un orden propio (una prioridad por rango, nombres con locale) no se ve.
   */
  readonly externalSort = input(false, { transform: booleanAttribute });
  /**
   * `multiple`: varias columnas a la vez, el `sortMode` de p-table tal cual (primeng.dev/table «Multiple Columns»).
   * Un clic ordena por esa columna sola; Cmd/Ctrl+clic la añade detrás de las que ya había.
   */
  readonly sortMode = input<'single' | 'multiple'>('single');
  /** Orden inicial en `multiple`, por prioridad (primeng.dev/table «Presort»): `[{ field, order }, …]`. */
  readonly multiSortMeta = input<readonly SortMeta[] | undefined>(undefined);
  /**
   * El tercer clic en la misma columna quita el orden y las filas vuelven al de `value` (primeng.dev/table
   * «Removable Sort»: allí es una receta con `customSort`; aquí, un input). Solo en `sortMode` `single`.
   */
  readonly removableSort = input(false, { transform: booleanAttribute });

  readonly size = input<ScComponentSize>('md');

  /**
   * Piel de la tabla (`default` | `list`). Ver `ScDatatableVariant`: `list`
   * enciende la clase de host `sc-datatable--list`, que es el gancho que el
   * TEMA usa para pintar la gramática de tabla-lista.
   */
  readonly variant = input<ScDatatableVariant>('default');
  readonly scrollable = input(false, { transform: booleanAttribute });
  readonly scrollHeight = input<string | undefined>(undefined);
  /**
   * Lista virtual: con `scrollable`, solo se pintan las filas que se ven, así que la tabla carga
   * igual con 50 filas que con 5.000 (medido el 2026-09-14: 0,27 s y 26 MB contra 3 min 36 s y
   * 1,37 GB pintándolas todas). Sin `scrollable` no hace nada.
   *
   * Pide filas del MISMO alto: el alto lo mide la tabla en su primera fila (la pinta sola un
   * instante), sin número a mano. Una lista con filas que se despliegan o texto que parte en dos
   * líneas no debe activarla. Y el buscador del navegador (Ctrl+F) solo encuentra las filas que
   * se ven: la pantalla necesita su propio buscador.
   */
  readonly virtualScroll = input(false, { transform: booleanAttribute });
  /**
   * Llega al pie aunque no haga falta lista virtual: `sc-datatable--fill` nació atado 1:1 a
   * `virtualScroll` (la ventana necesita un alto en firme), pero eso deja a una tabla corta
   * —por debajo de las 100 filas de DD-176— con su tarjeta ajustada al contenido mientras el
   * resto de la pantalla queda en blanco. Este input pide el mismo CSS de siempre (DD-160, sin
   * reflow: mide `scLlegaAlPie` y lo aplica con `min`/`max-block-size`) sin forzar el gasto de la
   * ventana virtual. (Medido 2026-10-12.) */
  readonly fill = input(false, { transform: booleanAttribute });
  /**
   * Ancho de columna ajustable arrastrando el borde de su cabecera: el nativo de `p-table`
   * (`resizableColumns` + `pResizableColumn`, primeng.dev/table «Column Resize»), tal cual
   * (DD-113). La casilla de selección no se ajusta.
   */
  readonly resizableColumns = input(false, { transform: booleanAttribute });
  /**
   * `fit` (el de PrimeNG por defecto): la tabla no cambia de ancho, lo que gana una columna lo
   * pierde la de al lado. `expand`: la tabla crece con la columna.
   */
  readonly columnResizeMode = input<'fit' | 'expand'>('fit');
  /**
   * Orden de columnas arrastrando su cabecera: el nativo de `p-table` (`reorderableColumns` +
   * `pReorderableColumn`, primeng.dev/table «Reorder»), tal cual (DD-113). La casilla de selección
   * no se mueve, ni las columnas con `reorderable: false`. La tabla NO reordena sola: avisa con
   * `(columnOrderChange)` y el consumidor decide y lo devuelve por `columns`/`visibleColumns`.
   */
  readonly reorderableColumns = input(false, { transform: booleanAttribute });
  /**
   * Ancho mínimo de la tabla (p. ej. `'66rem'`). Con `scrollable`, por debajo de ese ancho la tabla
   * se desplaza de lado dentro de su contenedor en lugar de estrechar columnas y recortar texto
   * (2026-09-14). Va por `tableStyle` de `p-table`, no por una regla de la app sobre `.p-*`, para
   * que viaje con el componente.
   */
  readonly tableMinWidth = input<string | undefined>(undefined);
  protected readonly pTableStyle = computed(() => {
    const min = this.tableMinWidth();
    return min ? { 'min-width': min } : undefined;
  });

  /**
   * Cabecera fija al scroll de la PÁGINA: se queda arriba mientras se desplaza
   * el antepasado que hace scroll (en el Supervisor, `main.app-shell__content`).
   * Para una tabla que hace scroll DENTRO de sí misma usa `scrollable` +
   * `scrollHeight`, que ya fija la cabecera; si llegan las dos, manda `scrollable`.
   *
   * La publica el TEMA (`sc-preset/css.ts`, `stickyHeaderCss`), porque los nodos
   * que toca los pinta `p-table`. Dos condiciones, medidas el 2026-09-13:
   *   - El contenedor de `p-table` deja de hacer scroll, así que una tabla más
   *     ancha que su caja desborda hacia la página en vez de desplazarse dentro.
   *   - Ningún antepasado entre la tabla y el que hace scroll puede tener
   *     `overflow` distinto de `visible` o `clip`: `hidden` o `auto` crean su
   *     propio contenedor de scroll y la cabecera se fija a ESE, que no se mueve.
   */
  readonly stickyHeader = input(false, { transform: booleanAttribute });
  readonly stripedRows = input(false, { transform: booleanAttribute });
  readonly showGridlines = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  /**
   * Esqueleto de carga (regla 2 de «UX de pantalla», DD-188): la cabecera se queda y el cuerpo son `skeletonRows` filas
   * con la forma de cada columna (`ScColumnDef.skeleton`). El ejemplo «DataTable» de primeng.dev/skeleton, una barra a
   * todo el ancho por celda, hacía que al llegar los datos cambiara todo (filas de 33 contra 45, medido el 2026-10-13).
   * Mientras dura, ninguna fila se marca ni se abre. No es `loading`: ese pinta encima de la tabla el spinner de
   * `p-table`, el que la regla 2 descarta.
   */
  readonly skeleton = input(false, { transform: booleanAttribute });
  /** Cuántas filas pinta el esqueleto. */
  readonly skeletonRows = input(10);

  /**
   * Clases extra por fila — el equivalente a los `[class.table__row--x]` que
   * cada tabla del supervisor escribe a mano. Se aplica con `ngClass`, que
   * convive con las clases que p-table pone por su cuenta (`p-highlight` al
   * seleccionar) en vez de pisarlas como haría un `[class]` a pelo.
   */
  readonly rowStyleClass = input<ScRowStyleClassFn<T> | undefined>(undefined);

  /**
   * Hace las filas alcanzables con el tabulador (`tabindex="0"`).
   *
   * Si consumes `(rowClick)`, esto NO es opcional: una fila que abre algo al
   * clicar y no se puede enfocar es un fallo de WCAG 2.1.1 — la acción existe
   * solo para quien usa ratón. Va como input y no automático porque el
   * componente no puede saber si alguien escucha el output, y meter 50 paradas
   * de tabulador en una tabla que no las necesita también es un defecto.
   *
   * Emparéjalo con `(rowKeydown)` para decidir qué hace cada tecla.
   */
  readonly rowsFocusable = input(false, { transform: booleanAttribute });

  /** Nombre accesible de la casilla de cada fila. Ver `ScRowAriaLabelFn`: sin
   *  esto PrimeNG anuncia `'Row Selected'` en inglés y sin identidad de fila. */
  readonly rowSelectionAriaLabel = input<ScRowAriaLabelFn<T> | undefined>(undefined);

  /** Nombre accesible de la casilla de CABECERA (seleccionar todo). Lo pone el componente desde que se pinta: PrimeNG
   *  22.1 solo lo calcula cuando la tabla recibe filas después de pintarse la cabecera. */
  readonly selectAllAriaLabel = input<string | undefined>(undefined);

  /**
   * Modo lazy (server-driven): p-table deja de ordenar/paginar/filtrar en cliente
   * y emite `(lazyLoad)` con los metadatos (page/sort/filter). El consumidor
   * busca los datos y actualiza `value` + `totalRecords`.
   */
  readonly lazy = input(false, { transform: booleanAttribute });
  /** Total de registros del lado servidor (paginador en modo lazy). */
  readonly totalRecords = input<number | undefined>(undefined);
  /** Mapa de filtros (controlado por el consumidor; en lazy viaja en el evento). */
  readonly filters = input<ScDatatableFilters | undefined>(undefined);
  /** Campos sobre los que aplica el filtro `global`. */
  readonly globalFilterFields = input<readonly string[] | undefined>(undefined);
  /**
   * Dónde van los filtros de las columnas con `ScColumnDef.filter` (primeng.dev/table «Filter»): `row`, una fila bajo
   * la cabecera con un control por columna (el «Basic»); `menu`, un botón junto al título que abre sus reglas (el
   * «Advanced»).
   */
  readonly filterDisplay = input<'row' | 'menu'>('row');
  /**
   * Cómo se editan las columnas con `ScColumnDef.editTemplate` (primeng.dev/table «Cell Edit» y «Row Edit»): `cell`,
   * cada celda se abre al pulsarla y se cierra con Intro, Tab, Escape o clic fuera; `row`, una columna al final con
   * un lápiz que abre la fila entera, y guardar o cancelar.
   */
  readonly editMode = input<'cell' | 'row'>('cell');
  /** Los nombres de los botones de editar, guardar y cancelar la fila (`editMode: 'row'`), traducidos. */
  readonly rowEditLabels = input<ScRowEditLabels>({ edit: 'Editar', save: 'Guardar', cancel: 'Cancelar' });

  /**
   * El detalle de una fila (primeng.dev/table «Row Expansion»): con él, una columna al principio lleva la flecha que
   * despliega, debajo de la fila, una celda a todo lo ancho con esta plantilla. Necesita `dataKey`. No se combina con
   * `rowGroupMode: 'subheader'`: ahí PrimeNG usa el mismo mecanismo para plegar grupos.
   */
  readonly expansionTemplate = input<TemplateRef<ScRowTemplateContext<T>> | undefined>(undefined);
  /** Las filas (o los grupos) que salen desplegados, por su clave: `{ [dataKey]: true }`. La tabla trabaja sobre una copia. */
  readonly expandedRowKeys = input<Readonly<Record<string, boolean>>>({});
  /** Los nombres del botón de desplegar y plegar, traducidos. */
  readonly rowExpandLabels = input<ScRowExpandLabels>({ expand: 'Expandir', collapse: 'Contraer' });

  /**
   * Filas agrupadas por el valor de `groupRowsBy` (primeng.dev/table «Row Group»): `subheader`, una fila de título
   * antes de cada grupo (y un pie si hay `groupFooterTemplate`); `rowspan`, la celda de esa columna ocupa todo su
   * grupo. Las filas tienen que llegar ordenadas por ese campo (`sortField`).
   */
  readonly rowGroupMode = input<'subheader' | 'rowspan' | undefined>(undefined);
  /** El campo por el que se agrupa. */
  readonly groupRowsBy = input<string | undefined>(undefined);
  /** El título de cada grupo (`subheader`). Sin él, el valor del campo. */
  readonly groupHeaderTemplate = input<TemplateRef<ScRowTemplateContext<T>> | undefined>(undefined);
  /** El pie de cada grupo (`subheader`): totales, por ejemplo. */
  readonly groupFooterTemplate = input<TemplateRef<ScRowTemplateContext<T>> | undefined>(undefined);
  /**
   * Los grupos se pliegan y despliegan con una flecha en su título (primeng.dev/table «Expandable Row Groups»). Lo
   * desplegado se guarda por el valor del grupo: `expandedRowKeys` es `{ 'Facturación': true }`.
   */
  readonly expandableRowGroups = input(false, { transform: booleanAttribute });

  /**
   * Filas que se ordenan arrastrándolas por su asa (primeng.dev/table «Reorder»). La tabla no cambia el orden de
   * `value`: avisa con `rowReorder` y quien la usa lo aplica.
   */
  readonly reorderableRows = input(false, { transform: booleanAttribute });

  /**
   * Filas fijas arriba mientras el resto hace scroll (primeng.dev/table «Frozen Rows»): se pintan como las demás y
   * no salen en `value`. Con `scrollable`.
   */
  readonly frozenValue = input<readonly T[] | undefined>(undefined);

  /**
   * Recordar el estado (primeng.dev/table «Stateful»): con una clave, la tabla guarda página, orden, filtros, anchos,
   * selección y lo desplegado, y lo repone al volver. `stateStorage`: `session` dura hasta cerrar el navegador;
   * `local`, hasta que se borre.
   */
  readonly stateKey = input<string | undefined>(undefined);
  readonly stateStorage = input<'session' | 'local'>('session');

  /**
   * El texto del paginador (primeng.dev/table «Paginator»): con `showCurrentPageReport`, `currentPageReportTemplate`
   * con `{first}`, `{last}`, `{totalRecords}`, `{currentPage}` y `{totalPages}`, ya traducido (el de por defecto es el
   * de PrimeNG, en inglés).
   */
  readonly showCurrentPageReport = input(false, { transform: booleanAttribute });
  readonly currentPageReportTemplate = input<string>('{currentPage} of {totalPages}');
  /** Dónde va el paginador: abajo (por defecto), arriba o en los dos sitios. */
  readonly paginatorPosition = input<'bottom' | 'top' | 'both'>('bottom');

  /** Nombre del fichero de `exportCSV()`, sin el `.csv`. */
  readonly exportFilename = input<string>('download');
  /** Separador de columnas del CSV. */
  readonly csvSeparator = input<string>(',');
  /** Para exportar otro texto que el dato crudo: recibe `{ data, field }` y devuelve lo que va en la celda del CSV. */
  readonly exportFunction = input<((cell: { data: unknown; field: string }) => unknown) | undefined>(undefined);
  /** p-table escapa las comillas del dato crudo, pero no las de lo que devuelve `exportFunction`: una comilla rompía la fila. */
  protected readonly pExportFunction = computed(() => {
    const fn = this.exportFunction();
    return fn ? (cell: { data: unknown; field: string }) => String(fn(cell) ?? '').replace(/"/g, '""') : undefined;
  });

  /* ════════════════════════════════════════════════════════════════════════
   * LAS 38 RANURAS DE PLANTILLA DE p-table, REENVIADAS
   * ════════════════════════════════════════════════════════════════════════
   *
   * PARA QUÉ. Para que un ejemplo de primeng.dev se pueda PEGAR dentro de un
   * `<sc-datatable>` y funcione, ya tokenizado, sin salirse del DS.
   *
   * POR QUÉ HAY QUE REENVIARLAS UNA A UNA, y no basta con dejar hueco: medido
   * el 2026-09-11 con una sonda (control positivo incluido) — una plantilla
   * `#header` que el consumidor declara NO atraviesa un `<ng-content/>` hasta
   * p-table. Sus queries son `contentChild('header')` y solo ven SU propio
   * contenido; lo que proyectamos no cuenta. Lo que SÍ funciona es esto:
   * capturamos la plantilla del consumidor aquí y la volvemos a emitir dentro
   * de una ranura declarada en NUESTRA vista, con su contexto.
   *
   * POR QUÉ CADA UNA VA DENTRO DE UN `@if` en la plantilla: declarar la ranura
   * siempre haría que p-table pintara el elemento aunque nadie la use (un
   * `<tfoot>` vacío, por ejemplo). Con el `@if` solo existe si el consumidor la
   * trae — también medido, con su control.
   *
   * LAS CUATRO QUE YA IMPLEMENTA EL COMPONENTE (`caption`, `header`, `body`,
   * `emptymessage`) no se declaran dos veces: dentro de su ranura, la del
   * consumidor GANA y si no la hay se pinta el modelo de column-defs. */
  protected readonly userBody = contentChild<TemplateRef<unknown>>('body');
  protected readonly userLoadingbody = contentChild<TemplateRef<unknown>>('loadingbody');
  protected readonly userExpandedrow = contentChild<TemplateRef<unknown>>('expandedrow');
  protected readonly userGroupheader = contentChild<TemplateRef<unknown>>('groupheader');
  protected readonly userGroupfooter = contentChild<TemplateRef<unknown>>('groupfooter');
  protected readonly userFrozenbody = contentChild<TemplateRef<unknown>>('frozenbody');
  protected readonly userFrozenexpandedrow = contentChild<TemplateRef<unknown>>('frozenexpandedrow');
  protected readonly userHeader = contentChild<TemplateRef<unknown>>('header');
  protected readonly userHeadergrouped = contentChild<TemplateRef<unknown>>('headergrouped');
  protected readonly userFooter = contentChild<TemplateRef<unknown>>('footer');
  protected readonly userFootergrouped = contentChild<TemplateRef<unknown>>('footergrouped');
  protected readonly userColgroup = contentChild<TemplateRef<unknown>>('colgroup');
  protected readonly userFrozenheader = contentChild<TemplateRef<unknown>>('frozenheader');
  protected readonly userFrozenfooter = contentChild<TemplateRef<unknown>>('frozenfooter');
  protected readonly userFrozencolgroup = contentChild<TemplateRef<unknown>>('frozencolgroup');
  protected readonly userEmptymessage = contentChild<TemplateRef<unknown>>('emptymessage');
  protected readonly userSorticon = contentChild<TemplateRef<unknown>>('sorticon');
  protected readonly userCheckboxicon = contentChild<TemplateRef<unknown>>('checkboxicon');
  protected readonly userHeadercheckboxicon = contentChild<TemplateRef<unknown>>('headercheckboxicon');
  protected readonly userFiltericon = contentChild<TemplateRef<unknown>>('filtericon');
  protected readonly userLoadingicon = contentChild<TemplateRef<unknown>>('loadingicon');
  protected readonly userFilter = contentChild<TemplateRef<unknown>>('filter');
  protected readonly userInput = contentChild<TemplateRef<unknown>>('input');
  protected readonly userOutput = contentChild<TemplateRef<unknown>>('output');
  protected readonly userPaginatordropdownitem = contentChild<TemplateRef<unknown>>('paginatordropdownitem');
  protected readonly userPaginatorfirstpagelinkicon = contentChild<TemplateRef<unknown>>('paginatorfirstpagelinkicon');
  protected readonly userPaginatorlastpagelinkicon = contentChild<TemplateRef<unknown>>('paginatorlastpagelinkicon');
  protected readonly userPaginatornextpagelinkicon = contentChild<TemplateRef<unknown>>('paginatornextpagelinkicon');
  protected readonly userPaginatorpreviouspagelinkicon = contentChild<TemplateRef<unknown>>('paginatorpreviouspagelinkicon');
  protected readonly userPaginatordropdownicon = contentChild<TemplateRef<unknown>>('paginatordropdownicon');
  protected readonly userReorderindicatordownicon = contentChild<TemplateRef<unknown>>('reorderindicatordownicon');
  protected readonly userReorderindicatorupicon = contentChild<TemplateRef<unknown>>('reorderindicatorupicon');
  protected readonly userAddruleicon = contentChild<TemplateRef<unknown>>('addruleicon');
  protected readonly userRemoveruleicon = contentChild<TemplateRef<unknown>>('removeruleicon');
  protected readonly userCaption = contentChild<TemplateRef<unknown>>('caption');
  protected readonly userSummary = contentChild<TemplateRef<unknown>>('summary');
  protected readonly userPaginatorleft = contentChild<TemplateRef<unknown>>('paginatorleft');
  protected readonly userPaginatorright = contentChild<TemplateRef<unknown>>('paginatorright');

  /** El usuario ha cambiado la ordenación. */
  readonly sortChange = output<ScDatatableSortEvent>();
  /** El usuario ha cambiado de página. */
  readonly page = output<TablePageEvent>();
  /**
   * La tabla pide datos al servidor. Solo se emite en modo `lazy`, y es donde el consumidor
   * engancha su consulta.
   */
  readonly lazyLoad = output<TableLazyLoadEvent>();
  /** Han cambiado los filtros de la tabla. */
  readonly filterChange = output<TableFilterEvent>();

  /**
   * Se ha abierto una celda para editarla (`editMode: 'cell'`): el `onEditInit` de p-table, con `field`, `index` y en
   * `data` la fila entera. Va la fila y no el valor porque con el valor PrimeNG busca la fila por su índice en `value`,
   * y con un filtro puesto ese índice es de otra.
   */
  readonly editInit = output<TableEditInitEvent>();
  /** Se ha cerrado una celda con Intro, Tab o clic fuera: el `onEditComplete` de p-table, con el valor ya escrito. */
  readonly editComplete = output<TableEditCompleteEvent>();
  /** Se ha cerrado una celda con Escape: el `onEditCancel` de p-table. PrimeNG repone el valor que tenía al abrirla. */
  readonly editCancel = output<TableEditCancelEvent>();
  /** Se ha pulsado el lápiz de una fila (`editMode: 'row'`): es el momento de guardar una copia para poder cancelar. */
  readonly rowEditInit = output<ScDatatableRowEditEvent<T>>();
  /** Se ha pulsado guardar en una fila en edición. */
  readonly rowEditSave = output<ScDatatableRowEditEvent<T>>();
  /** Se ha pulsado cancelar en una fila en edición: quien usa la tabla repone los valores de su copia. */
  readonly rowEditCancel = output<ScDatatableRowEditEvent<T>>();
  /** Se ha desplegado una fila o un grupo: el `onRowExpand` de p-table. */
  readonly rowExpand = output<TableRowExpandEvent>();
  /** Se ha plegado una fila o un grupo: el `onRowCollapse` de p-table. */
  readonly rowCollapse = output<TableRowCollapseEvent>();
  /** Se ha soltado una fila arrastrada (`reorderableRows`): con las filas en su orden nuevo, para aplicarlo. */
  readonly rowReorder = output<ScDatatableRowReorderEvent<T>>();
  /** La tabla ha guardado su estado (`stateKey`): el `onStateSave` de p-table. */
  readonly stateSave = output<TableState>();
  /** La tabla ha repuesto su estado guardado: el `onStateRestore` de p-table. */
  readonly stateRestore = output<TableState>();

  /**
   * Se ha marcado una fila: el `onRowSelect` de p-table tal cual (`data`, `index`, `type`: `row`, `checkbox` o
   * `radiobutton`). Las filas que suma el rango con Mayús sobre la casilla no lo emiten una a una: las lleva
   * `selectionChange`.
   */
  readonly rowSelect = output<TableRowSelectEvent<T>>();
  /** Se ha desmarcado una fila: el `onRowUnselect` de p-table tal cual. */
  readonly rowUnselect = output<TableRowUnSelectEvent<T>>();

  /**
   * Click en la fila. **No se emite desde la celda de selección**: esa celda
   * corta la propagación, porque el reparto canónico es «la fila abre, la
   * casilla selecciona» y si el click de la casilla también abriera, marcar
   * cinco filas abriría cinco veces el detalle.
   */
  readonly rowClick = output<ScDatatableRowEvent<T>>();

  /**
   * Click derecho en la fila, con el menú nativo ya cancelado.
   *
   * Emite un evento en vez de montar un `<p-contextmenu>` dentro: la app tiene
   * UN `<p-menu popup>` por tabla que sirven a la vez el kebab y el click
   * derecho (Ola 2 mató justo el segundo motor de menú). Un menú propio del DS
   * volvería a poner dos modelos donde ahora hay uno.
   */
  readonly rowContextMenu = output<ScDatatableRowEvent<T>>();

  /**
   * Tecla pulsada sobre la fila. El DS **no interpreta ninguna**: el reparto
   * canónico (Enter abre · Espacio selecciona) es del consumidor, porque solo
   * él sabe qué significa "abrir" en su tabla. El DS solo garantiza que el
   * evento llega — que es lo que no se podía hacer antes.
   */
  readonly rowKeydown = output<ScDatatableRowKeyEvent<T>>();

  /**
   * Se ha arrastrado una columna a otro sitio: los `field` visibles en su orden nuevo (sin la
   * casilla). Solo con `reorderableColumns`.
   */
  readonly columnOrderChange = output<readonly string[]>();

  /**
   * Se ha cambiado el ancho de una columna: el ancho en píxeles de cada columna visible, por su
   * `field`, medido al soltar. Solo con `resizableColumns`; sirve para recordarlo.
   */
  readonly columnWidthsChange = output<Readonly<Record<string, number>>>();

  /** Mapea sm/md/lg a la prop `size` de p-table (md = sin atributo → padding base del preset). */
  protected readonly pSize = computed<'small' | 'large' | undefined>(() => {
    const s = this.size();
    return s === 'sm' ? 'small' : s === 'lg' ? 'large' : undefined;
  });

  /**
   * Las columnas que se pintan de verdad: `columns()` filtrada y REORDENADA por
   * `visibleColumns()`. El orden lo manda el array de visibles, no el declarado,
   * porque `sc-column-selector` deja arrastrar para reordenar y esa es la única
   * forma de que la tabla obedezca al arrastre.
   */
  protected readonly visibleCols = computed<readonly ScColumnDef<T>[]>(() => {
    const declared = this.columns();
    const visible = this.visibleColumns();
    if (!visible) return declared;
    const byField = new Map(declared.map((col) => [col.field, col] as const));
    return visible
      .map((field) => byField.get(field))
      .filter((col): col is ScColumnDef<T> => col !== undefined);
  });

  /**
   * Con columna de selección (casilla o radio), `pSelectableRow` de PrimeNG se apaga: seleccionar al clicar la
   * fila choca con el modelo canónico que fijó la Ola 6, **la fila abre, la casilla selecciona**. Con los dos
   * activos, un click hacía las dos cosas.
   *
   * Sin columna (`selectionColumn` `none`) se queda encendido: ahí seleccionar ES clicar la fila, y con él llega el
   * teclado de PrimeNG (↑ ↓ Inicio Fin Espacio Intro), que vive en esa misma directiva.
   */
  protected readonly rowSelectDisabled = computed<boolean>(
    () => !this.selectionMode() || this.selectionControl() !== null,
  );

  /** La columna de selección que se pinta de verdad, o `null` si selecciona la fila (ver `selectionColumn`). */
  protected readonly selectionControl = computed<'checkbox' | 'radio' | null>(() => {
    const mode = this.selectionMode();
    const column = this.selectionColumn();
    if (mode === 'multiple') return column === 'none' ? null : 'checkbox';
    if (mode === 'single') return column === 'radio' ? 'radio' : null;
    return null;
  });

  /**
   * SELECCIÓN DE RANGO CON ANCLA (shift+click sobre la casilla).
   *
   * PrimeNG YA sabe hacer rangos, pero su ancla la fija **solo** su camino de
   * click-de-fila (`handleRowClick`), y en el modelo canónico de la Ola 6 el
   * click de fila NO selecciona: abre. Su `toggleRowWithCheckbox` —el camino de
   * la casilla— ni mira `shiftKey` ni el ancla. Así que por la casilla no hay
   * rango: hay que ponerlo.
   *
   * POR QUÉ NO EN EL CLICK DE LA CELDA (como estaba, y no funcionaba en
   * navegador — lo destapó Playwright, no el test unitario que llamaba al método
   * a pelo): la casilla de PrimeNG togglea en su evento `change`, que se dispara
   * como acción por defecto DESPUÉS del `click`. Un handler de rango en el
   * `click` corre ANTES del toggle, fija la selección… y acto seguido el toggle
   * de p-table emite su propio `selectionChange` sobre su estado interno aún sin
   * sincronizar y la PISA. Medido: shift+click de la 2ª a la 5ª dejaba [2,5], no
   * [2,3,4,5].
   *
   * CÓMO SÍ: el `shiftKey` se captura en `mousedown` (que sí llega a la celda y
   * conserva el modificador), y el rango se aplica en `onSelectionChange`, que
   * corre DESPUÉS del toggle de p-table y sobre su array ya togglado —sin
   * lecturas rancias ni pisotones—. Es también el sitio natural: p-table nos
   * está entregando la selección nueva; solo la ampliamos al rango.
   *
   * SEMÁNTICA: el rango SUMA, no reemplaza (arrastrar sobre filas ya marcadas no
   * las desmarca) y el ancla SE MUEVE con shift. Copiado de `conversation-table`
   * —la tabla que trae este gesto a mano— para que su migración no cambie nada
   * bajo los pies del usuario.
   *
   * LÍMITE MEDIDO de p-table: la SELECCIÓN queda correcta (el modelo y lo que
   * emitimos llevan el rango entero; la barra masiva cuenta bien), pero p-table
   * solo re-pinta su clase `.p-datatable-row-selected` en las filas que togló
   * ÉL — las que añade el rango por el input no se re-resaltan. Por eso la fila
   * seleccionada lleva además `sc-row--selected`, que sale de la selección (ver
   * `rowClass`). Hasta el 2026-10-05 se dejaba a cada pantalla pintarlo desde
   * `[rowStyleClass]`, y solo lo hacía Conversaciones: en las ocho listas sobre
   * `sc-list-page` un tramo de cuatro pintaba dos.
   */
  private anclaRango: number | null = null;
  /** `shiftKey` del último `mousedown` sobre una casilla (no lo lleva el
   *  `change` que togglea). Se consume en el siguiente `onSelectionChange`. */
  private shiftAlPulsar = false;
  /** Fila del último `mousedown` sobre una casilla; `null` fuera de ese gesto,
   *  para que un cambio ajeno (la casilla de cabecera) no herede un rango. */
  private indicePendiente: number | null = null;

  /** La selección actual, siempre como array (el modelo admite T | T[] | null). */
  private selectionComoArray(sel: T | readonly T[] | null = this.selection()): readonly T[] {
    if (sel === null || sel === undefined) return [];
    return Array.isArray(sel) ? (sel as readonly T[]) : [sel as T];
  }

  /** Identidad de fila: por `dataKey` si lo hay, por referencia si no. */
  private idDe(row: T): unknown {
    const clave = this.dataKey();
    return clave ? (row as Record<string, unknown>)[clave] : row;
  }

  /** Sin esto, `p-table` compara filas por REFERENCIA (su propio valor por defecto) y, en una tabla
   *  cuyo `[value]` sale de un `computed()` que arma un objeto nuevo por fila en cada recálculo (p. ej.
   *  `visibleRows` de `group-assignment-table`), CADA fila se destruye y se vuelve a montar al tocar
   *  UNA sola celda — toda la tabla parpadea como si se hubiera reseteado entera (medido 2026-10-12,
   *  12 interruptores recreados por un solo checkbox). Con `dataKey`, la identidad es el dato, no el
   *  objeto que lo envuelve; soporta rutas con punto (`"group.id"`) como el propio `dataKey` de PrimeNG. */
  protected readonly rowTrackBy = computed<(index: number, item: T) => unknown>(() => {
    const clave = this.dataKey();
    if (!clave) return (index, item) => item ?? index;
    const pasos = clave.split('.');
    return (index, item) => {
      const valor = pasos.reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], item);
      return valor ?? index;
    };
  });

  /**
   * `mousedown` sobre la celda de la casilla. Solo cuenta si empieza SOBRE la
   * casilla: un `mousedown` en el hueco de la celda no va a togglear nada, y
   * dejar ahí un shift pendiente contaminaría el siguiente cambio (p. ej. el de
   * la casilla de cabecera).
   *
   * El ancla es `.sc-datatable__check-box` —una clase NUESTRA, puesta en la
   * plantilla— y no el nombre del elemento que renderiza PrimeNG.
   *
   * ⚠️ **Por qué, medido el 2026-08-25 en la migración a v22.** Antes esto era
   * `closest('p-tablecheckbox')`. En la migración la plantilla pasó a escribir
   * `<p-table-checkbox>` (kebab), así que el tag RENDERIZADO cambió, `closest`
   * pasó a devolver `null` siempre, el guard cortaba en su primera línea y la
   * selección por rango con Mayús quedó MUERTA sin lanzar un solo error.
   *
   * Y el detalle que lo vuelve instructivo: PrimeNG NO nos rompió. Declara
   * `selector: "p-table-checkbox, p-tablecheckbox"` —acepta los dos nombres a
   * propósito, para que una subida no rompa a nadie—. Lo que rompió fue que
   * NUESTRO JavaScript dependía en secreto del tag que NUESTRA plantilla
   * escribe, y esos dos ficheros no se leen juntos nunca.
   *
   * De ahí el gancho propio: la plantilla y el guard comparten ahora un
   * contrato que sí es nuestro, y `audit:primeng-coupling` vigila que no
   * vuelvan a desincronizarse.
   */
  protected onCheckMousedown(event: MouseEvent, index: number): void {
    if (this.selectionControl() !== 'checkbox') return;
    if (!(event.target as HTMLElement | null)?.closest('.sc-datatable__check-box')) return;
    this.shiftAlPulsar = event.shiftKey;
    this.indicePendiente = index;
  }

  /**
   * p-table emite la selección nueva tras togglear una casilla. Si el gesto
   * empezó con Mayús sobre una casilla y hay ancla, la ampliamos al RANGO
   * [ancla … fila]; si no, se pasa tal cual. En ambos casos el ancla se mueve a
   * la fila tocada y el gesto pendiente se consume.
   */
  protected onSelectionChange(nueva: T | readonly T[] | null): void {
    const idx = this.indicePendiente;
    const ancla = this.anclaRango;

    if (this.selectionControl() === 'checkbox' && this.shiftAlPulsar && ancla !== null && idx !== null) {
      const [ini, fin] = ancla <= idx ? [ancla, idx] : [idx, ancla];
      const conRango = [...this.selectionComoArray(nueva)];
      const vistos = new Set(conRango.map((r) => this.idDe(r)));
      // Los índices son los de la fila PINTADA: el tramo sale de lo que enseña la tabla (ordenado y filtrado), no de
      // `value`, que ya no se reordena (ver `pValue`).
      const t = this.table();
      const pintadas = (t.filteredValue ?? t.value ?? this.value()) as readonly T[];
      for (const fila of pintadas.slice(ini, fin + 1)) {
        const id = this.idDe(fila);
        if (!vistos.has(id)) {
          vistos.add(id);
          conRango.push(fila);
        }
      }
      this.selection.set(conRango);
    } else {
      this.selection.set(nueva);
    }

    if (idx !== null) this.anclaRango = idx;
    this.shiftAlPulsar = false;
    this.indicePendiente = null;
  }

  /**
   * Los tramos de la cabecera agrupada (`ScColumnDef.group`): columnas seguidas con el mismo grupo van juntas, y una
   * sin grupo es un tramo de una. `null` si ninguna columna lleva grupo, que es la cabecera de una sola fila.
   */
  protected readonly headerSegments = computed<readonly { group: string | null; cols: ScColumnDef<T>[] }[] | null>(() => {
    const cols = this.visibleCols();
    if (!cols.some((c) => c.group)) return null;
    const tramos: { group: string | null; cols: ScColumnDef<T>[] }[] = [];
    for (const col of cols) {
      const ultimo = tramos.at(-1);
      if (col.group && ultimo?.group === col.group) ultimo.cols.push(col);
      else tramos.push({ group: col.group ?? null, cols: [col] });
    }
    return tramos;
  });
  /** Las columnas de la segunda fila de una cabecera agrupada: las que están debajo de un grupo. */
  protected readonly groupedCols = computed(() => this.headerSegments()?.filter((t) => t.group).flatMap((t) => t.cols) ?? []);
  /** La fila de filtros se pinta si alguna columna visible filtra y los filtros van en fila. */
  protected readonly filterRow = computed(() => this.filterDisplay() === 'row' && this.visibleCols().some((c) => c.filter));

  /**
   * Con la cabecera agrupada, ninguna columna se arrastra: p-table cuenta la posición de la columna entre las cabeceras
   * con `pReorderableColumn` de su fila, y repartidas en dos filas la cuenta sale mal.
   */
  protected columnReorderable(col: ScColumnDef<T>): boolean {
    return this.reorderableColumns() && col.reorderable !== false && !col.frozen && !this.headerSegments();
  }

  /** colspan de la fila vacía: columnas VISIBLES + la de selección si se pinta. */
  /** La columna del lápiz, al final: con `editMode: 'row'` y alguna columna que se pueda editar. */
  protected readonly rowEditor = computed(() => this.editMode() === 'row' && this.visibleCols().some((c) => c.editTemplate));

  /** Agrupar por subcabecera, con su campo. */
  protected readonly subheaderGroups = computed(() => this.rowGroupMode() === 'subheader' && !!this.groupRowsBy());
  /** La columna que ocupa todo su grupo con `rowGroupMode: 'rowspan'`. */
  protected readonly rowspanField = computed(() => (this.rowGroupMode() === 'rowspan' ? this.groupRowsBy() : undefined));
  /** Grupos plegables: solo con subcabecera. */
  protected readonly foldingGroups = computed(() => this.expandableRowGroups() && this.subheaderGroups());
  /** La columna de la flecha que despliega el detalle de la fila. */
  protected readonly expander = computed(() => !!this.expansionTemplate() && !this.subheaderGroups());
  /**
   * `groupRowsBy` solo llega a p-table si se agrupa: con él puesto, PrimeNG ordena por ese campo y guarda lo desplegado
   * por su valor, así que «Detalle de fila» desplegaba a la vez todas las filas del mismo equipo (medido el 2026-10-14).
   */
  protected readonly pGroupRowsBy = computed(() => (this.rowGroupMode() ? this.groupRowsBy() : undefined));
  /** Copias: p-table añade y quita claves en el objeto al desplegar, y no debe tocar el de quien usa la tabla. */
  protected readonly pExpandedRowKeys = computed(() => ({ ...this.expandedRowKeys() }));
  protected readonly pFrozenValue = computed(() => (this.frozenValue() ? [...this.frozenValue()!] : undefined));

  protected readonly colspan = computed<number>(
    () =>
      this.visibleCols().length +
      (this.selectionControl() ? 1 : 0) +
      (this.reorderableRows() ? 1 : 0) +
      (this.expander() ? 1 : 0) +
      (this.rowEditor() ? 1 : 0),
  );

  /** Filtros para p-table: referencia estable `{}` cuando el consumidor no informa. */
  protected readonly pFilters = computed<ScDatatableFilters>(() => this.filters() ?? {});

  /** totalRecords efectivo: el del servidor (lazy) o el largo del array (cliente). */
  protected readonly pTotalRecords = computed<number>(() => this.totalRecords() ?? this.value().length);

  private readonly table = viewChild.required(Table);

  /** Alto medido de una fila (px) para la lista virtual; 0 hasta medirlo. */
  private readonly rowHeight = signal(0);
  /* Por debajo de este número de filas la lista virtual no compensa: pintarlas todas es rápido
   * (60 filas, 0,35 s; 500, 2,5 s; medido el 2026-09-14) y así la tabla puede ajustarse a sus filas
   * en vez de llenar el alto. Es un umbral de rendimiento, no una medida de diseño. */
  private static readonly VIRTUAL_MIN_ROWS = 100;
  private readonly virtualWanted = computed(
    () =>
      !this.skeleton() &&
      this.virtualScroll() &&
      this.scrollable() &&
      this.value().length > ScDatatableComponent.VIRTUAL_MIN_ROWS,
  );
  protected readonly pVirtualScroll = computed(() => this.virtualWanted() && this.rowHeight() > 0);
  protected readonly pVirtualScrollItemSize = computed(() => this.rowHeight() || undefined);
  /** El CSS de «llega al pie» (DD-160): por lista virtual (la ventana lo necesita) o porque lo pide `fill`. */
  protected readonly visualFill = computed(() => this.pVirtualScroll() || this.fill());
  /**
   * Sin pedir llegar al pie, `flex` no pasa a PrimeNG: su modo flexible estira la tabla aunque tenga 3 filas.
   * Antes miraba solo `pVirtualScroll()` —la única vía que existía para llegar al pie—, así que con `fill`
   * sin lista virtual la tabla pedía la clase `--fill` (`flex:1 1 auto` sobre `p-table`) pero PrimeNG seguía sin
   * `scrollHeight`, sin su clase `p-datatable-flex-scrollable` y sin dar alto a `.p-datatable-table-container`:
   * el contenedor de scroll quedaba más bajo que la caja (hueco vacío) o la desbordaba, según las filas
   * (medido el 2026-10-13: 398px de contenedor en una caja de 574, y 591 en otra de 574). Ahora sigue la misma
   * condición que `--fit`.
   */
  protected readonly pScrollHeight = computed(() =>
    this.scrollHeight() === 'flex' && !this.visualFill() ? undefined : this.scrollHeight(),
  );
  /** Anchos de las barras del esqueleto: varían por fila y por columna, como un texto de verdad. */
  private static readonly SKELETON_WIDTHS = ['60%', '40%', '55%', '45%', '50%'] as const;
  protected skeletonWidth(rowIndex: number, colIndex: number): string {
    const anchos = ScDatatableComponent.SKELETON_WIDTHS;
    return anchos[(rowIndex + colIndex) % anchos.length];
  }
  /** Las filas del esqueleto: vacías, solo cuentan cuántas son. */
  private readonly skeletonValue = computed(() => Array.from({ length: this.skeletonRows() }, () => ({})));
  /**
   * A p-table le llega una COPIA de `value`, no el array de quien usa la tabla: p-table ordena en sitio
   * (`this.value.sort(...)`, primeng-table.mjs `sortSingle`), así que cada clic de orden reordenaba el array de la
   * pantalla, y sin el orden de partida no hay a dónde volver al quitarlo (`removableSort`). `sortReset` pide una copia
   * nueva, en el orden de `value`. Mientras no se ha medido la fila, se pinta solo la primera: medir no cuesta pintar
   * 5.000.
   */
  private readonly sortReset = signal(0);
  protected readonly pValue = computed(() => {
    if (this.skeleton()) return this.skeletonValue();
    this.sortReset();
    const rows = this.value();
    return this.virtualWanted() && !this.rowHeight() ? rows.slice(0, 1) : [...rows];
  });
  /** También una copia: p-table guarda el array que recibe y le hace `push` al añadir una columna con Cmd/Ctrl. */
  protected readonly pMultiSortMeta = computed(() => this.multiSortMeta()?.map((meta) => ({ ...meta })));

  protected readonly rightFrozenEdge = computed(() =>
    this.visibleCols().find(c => c.frozen && c.alignFrozen === 'right')?.field,
  );
  protected readonly leftFrozenEdge = computed(() =>
    this.visibleCols().filter(c => c.frozen && c.alignFrozen !== 'right').at(-1)?.field,
  );
  protected readonly overflowRight = signal(false);
  protected readonly overflowLeft = signal(false);
  private readonly hostEl = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly injector = inject(Injector);

  constructor() {
    /* Con scroll propio, la barra de scroll empieza DEBAJO de la cabecera de columnas: el tema
     * coloca la pista con `--sc-datatable-thead-height`. Se mide porque el alto de la cabecera
     * cambia con la talla y con el texto de las columnas. */
    const destroyRef = inject(DestroyRef);
    this.hostEl.addEventListener('click', this.apuntarCabecera, true);
    this.hostEl.addEventListener('keydown', this.apuntarCabecera, true);
    destroyRef.onDestroy(() => {
      this.hostEl.removeEventListener('click', this.apuntarCabecera, true);
      this.hostEl.removeEventListener('keydown', this.apuntarCabecera, true);
    });
    // La sombra cuenta contenido oculto, no la existencia de una columna fija (DD-153).
    // Se observan ambos contenedores: PrimeNG cambia el dueño del scroll al virtualizar filas.
    afterRenderEffect(onCleanup => {
      const frozen = this.visibleCols().some(c => c.frozen);
      this.pVirtualScroll();
      if (!frozen || !this.scrollable() || typeof ResizeObserver === 'undefined') {
        this.overflowRight.set(false);
        this.overflowLeft.set(false);
        return;
      }
      const containers = Array.from(this.hostEl.querySelectorAll<HTMLElement>(
        '.p-datatable-table-container, .p-virtualscroller',
      ));
      const measure = () => {
        this.overflowLeft.set(containers.some(el => el.scrollLeft > 1));
        this.overflowRight.set(containers.some(el => el.scrollWidth - el.clientWidth - el.scrollLeft > 1));
      };
      const observer = new ResizeObserver(measure);
      for (const el of containers) observer.observe(el);
      const table = this.hostEl.querySelector('table');
      if (table) observer.observe(table);
      this.hostEl.addEventListener('scroll', measure, { capture: true, passive: true });
      measure();
      onCleanup(() => {
        observer.disconnect();
        this.hostEl.removeEventListener('scroll', measure, true);
      });
    });
    let observedThead: HTMLElement | null = null;
    let ro: ResizeObserver | null = null;
    destroyRef.onDestroy(() => ro?.disconnect());
    /* PrimeNG vuelve a pintar la cabecera al entrar o salir la lista virtual: se re-observa la que haya.
     * El observador se crea solo con scroll propio y si el entorno lo tiene (las pruebas unitarias no). */
    afterRenderEffect(() => {
      this.pVirtualScroll();
      if (!this.scrollable() || typeof ResizeObserver === 'undefined') return;
      const thead = this.hostEl.querySelector<HTMLElement>('thead');
      if (!thead || thead === observedThead) return;
      ro ??= new ResizeObserver(() => {
        if (observedThead?.isConnected) {
          this.hostEl.style.setProperty('--sc-datatable-thead-height', `${observedThead.offsetHeight}px`);
        }
      });
      ro.disconnect();
      observedThead = thead;
      ro.observe(thead, { box: 'border-box' });
    });
    /* El nombre de la casilla de «todas» (WCAG 4.1.2). PrimeNG 22.1 lo calcula solo cuando la tabla recibe filas
     * DESPUÉS de pintarse la cabecera (`valueSource$`), así que al cargar se quedaba sin él aunque llegara
     * `selectAllAriaLabel`: medido el 2026-10-05 en Usuarios, Agentes, Grupos y Conversaciones. Se escribe aquí,
     * desde su señal; cuando PrimeNG lo recalcula, pone el mismo. Se lee la lista virtual porque al entrar o salir
     * vuelve a pintar la cabecera. */
    afterRenderEffect(() => {
      const nombre = this.selectAllAriaLabel();
      this.selectionMode();
      this.value();
      this.pVirtualScroll();
      const casilla = this.hostEl.querySelector<HTMLInputElement>('.sc-datatable__check-all input[type="checkbox"]');
      if (nombre && casilla) casilla.setAttribute('aria-label', nombre);
    });
    afterRenderEffect(() => {
      if (!this.virtualWanted() || this.rowHeight() || !this.value().length) return;
      const row = this.hostEl.querySelector<HTMLElement>('tbody > tr:has(> td:not([colspan]))');
      if (row?.offsetHeight) this.rowHeight.set(row.offsetHeight);
    });
    /* La lista virtual de PrimeNG cuenta las filas que le caben al nacer, y después solo vuelve a contar si
     * cambia la VENTANA. Nace a la vez que la tabla pide el alto que queda (`sc-datatable--fill`), y la tarjeta
     * que la contiene se estira con un selector `:has()` que puede aplicarse un fotograma tarde. Si cuenta en
     * ese fotograma, la caja mide 0, le caben 0 filas y la tabla se queda sin ninguna. Medido el 2026-10-04:
     * con `prefers-reduced-motion: reduce`, el listado de agentes salía siempre así. Por eso se observa su
     * caja y cada cambio entra por la misma puerta que el de la ventana: `onWindowResize` solo rehace las
     * cuentas si el tamaño difiere del que midió, así que el caso de siempre no cuesta nada. */
    afterRenderEffect(onCleanup => {
      if (!this.pVirtualScroll() || typeof ResizeObserver === 'undefined') return;
      const scroller = this.table().scroller();
      const box = this.hostEl.querySelector<HTMLElement>('.p-virtualscroller');
      if (!scroller || !box) return;
      const observer = new ResizeObserver(() => scroller.onWindowResize());
      observer.observe(box);
      onCleanup(() => observer.disconnect());
    });
    /* p-table guarda el filtro de una columna como un valor en `row` y como una lista de reglas en `menu`, y cada
     * `p-column-filter` lo crea solo si no existe: al pasar de fila a menú en vivo el menú heredaba el valor suelto y
     * no se abría (`newCollection[Symbol.iterator] is not a function`, medido el 2026-10-14). Al cambiar de sitio, los
     * filtros de columna se vacían; el global se queda. Corre antes de pintar la cabecera nueva. */
    let filterDisplayAnterior: 'row' | 'menu' | undefined;
    effect(() => {
      const display = this.filterDisplay();
      const cambia = filterDisplayAnterior !== undefined && display !== filterDisplayAnterior;
      filterDisplayAnterior = display;
      if (!cambia) return;
      untracked(() => {
        const table = this.table();
        const global = table.filters['global'];
        table.filters = global ? { global } : {};
        table._filter();
      });
    });
  }

  /**
   * Filtra por el término global (imperativo — p-table no reacciona a cambios del
   * input `[filters]`, que es solo estado inicial). En cliente re-filtra `value`
   * por `globalFilterFields`; en lazy dispara `(lazyLoad)` con el filtro en el
   * evento. El consumidor lo cablea desde su input de búsqueda.
   */
  filterGlobal(value: string, matchMode = 'contains'): void {
    this.table().filterGlobal(value, matchMode);
  }

  /**
   * Al quitar el último filtro, p-table vuelve a pintar todas las filas pero deja en el paginador la cuenta del filtrado
   * anterior (`_filter` solo la recalcula si queda algún filtro): filtrar «Marta» y borrarlo dejaba 1 página para 150
   * filas (medido el 2026-10-14). En cliente, sin filtrado, la cuenta vuelve a ser la de `value`.
   */
  protected onFilter(event: TableFilterEvent): void {
    const table = this.table();
    if (!this.lazy() && !table.filteredValue) table.totalRecords.set(this.pTotalRecords());
    this.filterChange.emit(event);
  }

  /**
   * Quita filtros, orden y página: el `clear()` de p-table, el botón «Clear» del ejemplo «Filter» de primeng.dev. Las
   * filas vuelven al orden de `value`. El texto del buscador global es de quien lo pinta: lo vacía él.
   */
  clear(): void {
    this.table().clear();
    this.ultimoOrdenPulsado = null;
    this.sortReset.update((n) => n + 1);
  }

  /** Lee `row[field]` sin indexar `unknown` directo en plantilla. */
  protected cellValue(row: T, field: string): unknown {
    return (row as Record<string, unknown>)[field];
  }

  /** Ids de la selección: de ellos sale `sc-row--selected`, y no de la clase de p-table (ver el rango con ancla). */
  private readonly idsSeleccionados = computed(() => new Set(this.selectionComoArray().map((fila) => this.idDe(fila))));

  /** Clases de la fila: las de la pantalla y, si está seleccionada, `sc-row--selected`. `ngClass` acepta `undefined`. */
  protected rowClass(row: T, index: number): string | undefined {
    const propias = this.rowStyleClass()?.(row, index);
    if (!this.idsSeleccionados().has(this.idDe(row))) return propias;
    return propias ? `${propias} sc-row--selected` : 'sc-row--selected';
  }

  protected onRowClick(event: MouseEvent, row: T, index: number): void {
    // Pulsar una celda para editarla, o dentro de la fila que se está editando, es editar, no abrir la fila.
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('.p-editable-column') || (this.editMode() === 'row' && this.table().isRowEditing(row))) return;
    this.rowClick.emit({ row, index, originalEvent: event });
  }

  /**
   * Descarga las filas como CSV (primeng.dev/table «Export»): las filtradas y en su orden, con las fijas delante; con
   * `{ selectionOnly: true }`, solo las marcadas. Va por columnas visibles con `exportable` distinto de `false`, con el
   * título de cada una. p-table exporta desde su `columns`, que esta tabla no le pasa (lo reordenaría en sitio): se las
   * presta durante la llamada.
   */
  exportCSV(options?: ExportCSVOptions): void {
    const table = this.table();
    const previas = table.columns;
    table.columns = this.visibleCols()
      .filter((col) => col.exportable !== false)
      .map((col) => ({ field: col.field, header: col.header || col.headerAriaLabel || col.field }));
    try {
      table.exportCSV(options);
    } finally {
      table.columns = previas;
    }
  }

  /**
   * p-table no sabe reponer un filtro en fila con valor falso (vacío, 0, `false`): lo lee como uno de menú, busca su `[0]`
   * y la tabla se rompe al volver (medido con un filtro en fila sin escribir). Al guardar, esos se apartan en
   * `scRowFilters` y se deja `filters` como objeto, aunque vacío: así p-table lo adopta tal cual y `onStateRestore` le
   * devuelve los apartados antes de que filtre.
   */
  protected onStateSave(state: TableState): void {
    const filtros: Record<string, FilterMetadata | FilterMetadata[]> = { ...(state.filters ?? {}) };
    const apartados: Record<string, FilterMetadata> = {};
    for (const [campo, filtro] of Object.entries(filtros)) {
      if (!Array.isArray(filtro) && !filtro.value) {
        apartados[campo] = filtro;
        delete filtros[campo];
      }
    }
    const key = this.stateKey();
    if (key && Object.keys(apartados).length) {
      const storage = this.stateStorage() === 'local' ? localStorage : sessionStorage;
      storage.setItem(key, JSON.stringify({ ...state, filters: filtros, scRowFilters: apartados }));
    }
    this.stateSave.emit(state);
  }

  protected onStateRestore(state: TableState & { scRowFilters?: Record<string, FilterMetadata> }): void {
    if (state.scRowFilters && state.filters) {
      Object.assign(state.filters, state.scRowFilters);
      delete state.scRowFilters;
    }
    afterNextRender(() => this.reponerEstado(state), { injector: this.injector });
    this.stateRestore.emit(state);
  }

  /**
   * p-table repone el estado al recibir `value`, pero en ese mismo arranque corren después sus efectos de entrada y lo
   * pisan: `filters` y `expandedRowKeys` vuelven a lo que traen las entradas, `sortOrder` a 1, y el de `groupRowsBy`
   * reordena, filtra otra vez y devuelve la página a la primera (medido en PrimeNG 22). Tras pintar se le devuelve lo
   * repuesto; la página, la última, porque filtrar la pone a cero.
   */
  private reponerEstado(state: TableState): void {
    const table = this.table();
    if (state.filters) table.filters = state.filters;
    if (state.expandedRowKeys) table.expandedRowKeys = state.expandedRowKeys;
    if (this.sortMode() === 'multiple' && state.multiSortMeta) {
      table.multiSortMeta = state.multiSortMeta;
      table.sortMultiple();
    } else if (state.sortField) {
      table.sortField = state.sortField;
      table.sortOrder = state.sortOrder ?? 1;
      table.sortSingle();
    } else if (table.hasFilter()) {
      table._filter();
    }
    if (this.paginator() && state.first !== undefined) table.first.set(state.first);
    table.saveState();
    table.cd.markForCheck();
  }

  /** p-table ya ha movido la fila en su copia de `value`: se avisa con ese orden para que la pantalla lo aplique. */
  protected onRowReorder(event: TableRowReorderEvent): void {
    this.rowReorder.emit({
      dragIndex: event.dragIndex ?? -1,
      dropIndex: event.dropIndex ?? -1,
      rows: [...(this.table().value as T[])],
    });
  }

  /**
   * Las teclas que nacen dentro de una celda con editor son del editor. La fila lleva el teclado de selección de
   * PrimeNG, que atiende Inicio, Fin, flechas, Espacio, Intro y Cmd/Ctrl+A vengan de donde vengan: con Fin en el campo,
   * la fila se llevaba el foco y lo siguiente que se escribía se perdía, y Cmd+A marcaba todas las filas (medido el
   * 2026-10-14). Intro, Escape y Tab los sigue atendiendo `pEditableColumn`, que escucha en la misma celda.
   */
  protected onEditorKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) event.stopPropagation();
  }

  protected onRowKeydown(event: KeyboardEvent, row: T, index: number): void {
    this.rowKeydown.emit({ row, index, originalEvent: event });
  }

  protected onRowContextMenu(event: MouseEvent, row: T, index: number): void {
    // El menú nativo del navegador tapa el nuestro y no ofrece ninguna de las
    // acciones de la fila: cancelarlo es la única lectura útil del gesto.
    event.preventDefault();
    /* El menú sale DONDE SE HACE CLIC (DD-96, el patrón habitual en SaaS). Las pantallas abren su
     * `<p-menu>` compartido con `menu.toggle(event.originalEvent)`, y `p-menu` se coloca junto a
     * `event.currentTarget`, que era la fila entera: salía pegado a su borde izquierdo. Aquí se relanza el
     * gesto desde un punto de 0 px en el puntero, así que `currentTarget` es ese punto y el menú (el mismo,
     * con sus recolocaciones si no cabe) abre ahí, en todas las tablas y sin tocar ninguna pantalla. */
    /* Un segundo clic derecho con el menú abierto lo MUEVE al nuevo punto, no lo cierra: primero se cierra
     * lo que haya abierto, como haría un clic fuera, y se abre en el SIGUIENTE turno. Seguido no vale
     * (medido): `p-menu` no se recoloca hasta terminar de cerrarse y reabría en el sitio viejo. */
    document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    setTimeout(() => this.openAtPointer(event, row, index));
  }

  private openAtPointer(event: MouseEvent, row: T, index: number): void {
    const anchor = this.pointerAnchor(event.clientX, event.clientY);
    const atPointer = new MouseEvent('contextmenu', {
      clientX: event.clientX,
      clientY: event.clientY,
      screenX: event.screenX,
      screenY: event.screenY,
      button: event.button,
      buttons: event.buttons,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
    });
    anchor.addEventListener('contextmenu', () => this.rowContextMenu.emit({ row, index, originalEvent: atPointer }), {
      once: true,
    });
    anchor.dispatchEvent(atPointer);
  }

  private pointerAnchorEl: HTMLElement | null = null;
  private readonly anchorDestroyRef = inject(DestroyRef);

  private pointerAnchor(x: number, y: number): HTMLElement {
    if (!this.pointerAnchorEl) {
      const el = document.createElement('span');
      el.setAttribute('aria-hidden', 'true');
      el.style.position = 'fixed';
      el.style.width = '0';
      el.style.height = '0';
      el.style.pointerEvents = 'none';
      document.body.appendChild(el);
      this.anchorDestroyRef.onDestroy(() => el.remove());
      this.pointerAnchorEl = el;
    }
    this.pointerAnchorEl.style.left = `${x}px`;
    this.pointerAnchorEl.style.top = `${y}px`;
    return this.pointerAnchorEl;
  }

  /**
   * `p-table` da los índices DENTRO del grupo de cabeceras con `pReorderableColumn`, que son todas
   * las de datos en el orden en que se pintan (la casilla no lleva la directiva). Sin `[columns]`
   * no reordena nada por su cuenta: aquí se traduce a `field` y se avisa.
   */
  protected onColReorder(event: { dragIndex?: number; dropIndex?: number }): void {
    const fields = this.visibleCols().map((c) => c.field);
    const from = event.dragIndex ?? -1;
    const to = event.dropIndex ?? -1;
    if (from < 0 || to < 0 || from >= fields.length || to >= fields.length || from === to) return;
    const [moved] = fields.splice(from, 1);
    fields.splice(to, 0, moved!);
    this.columnOrderChange.emit(fields);
  }

  /** Al soltar el borde: el ancho que ha quedado en cada cabecera de datos, por su `field`. */
  protected onColResize(): void {
    const widths: Record<string, number> = {};
    for (const th of Array.from(this.hostEl.querySelectorAll<HTMLElement>('thead th[data-field]'))) {
      widths[th.dataset['field']!] = Math.round(th.getBoundingClientRect().width);
    }
    this.columnWidthsChange.emit(widths);
  }

  /**
   * La cabecera que se acaba de pulsar (clic, Intro o Espacio): `onSort` sale igual de un clic que de un cambio de
   * `sortField`/`sortOrder` o de filas, y solo el clic cuenta para el tercer clic de `removableSort`. Se apunta en la
   * fase de captura, antes de que `pSortableColumn` ordene, y se olvida al acabar el gesto.
   */
  private cabeceraPulsada: string | null = null;
  private ultimoOrdenPulsado: { readonly field: string; readonly order: number } | null = null;
  /** La columna del último orden que salió (`sortChange`): pulsar otra es su primer clic (`defaultSortOrder`). */
  private campoOrdenado: string | null = null;

  private apuntarCabecera = (event: Event): void => {
    if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
    const th = (event.target as HTMLElement | null)?.closest<HTMLElement>('thead th[data-field]');
    if (!th) return;
    this.cabeceraPulsada = th.dataset['field'] ?? null;
    setTimeout(() => (this.cabeceraPulsada = null));
  };

  protected onSortEvent(event: { field?: string; order?: number; multisortmeta?: SortMeta[] }): void {
    if (this.sortMode() === 'multiple') {
      const metas = event.multisortmeta ?? [];
      this.sortChange.emit({ field: metas[0]?.field, order: metas[0]?.order ?? 1, multiSortMeta: metas.map((m) => ({ ...m })) });
      return;
    }
    const order = event.order ?? 1;
    const pulsada = !!event.field && this.cabeceraPulsada === event.field;
    // El primer clic de una columna que empieza de mayor a menor: p-table lo calcula con el `defaultSortOrder` de toda la
    // tabla ANTES de avisar, así que se le da la vuelta aquí y ordena otra vez (vuelve a entrar con -1 y sale una vez).
    const primero = this.columns().find((c) => c.field === event.field)?.defaultSortOrder ?? 1;
    if (pulsada && primero === -1 && order === 1 && event.field !== this.campoOrdenado) {
      const t = this.table();
      t.sortOrder = -1;
      t.sortSingle();
      return;
    }
    if (this.removableSort() && pulsada && event.field) {
      const antes = this.ultimoOrdenPulsado;
      // PrimeNG alterna el sentido: el tercer clic, de vuelta al primero desde el contrario, es el que quita el orden.
      if (antes?.field === event.field && antes.order === -primero && order === primero) {
        this.ultimoOrdenPulsado = null;
        this.quitarOrden();
        return;
      }
      this.ultimoOrdenPulsado = { field: event.field, order };
    }
    this.campoOrdenado = event.field ?? null;
    this.sortChange.emit({ field: event.field, order });
  }

  /** Sin orden: ninguna flecha y las filas en el orden de `value` (una copia nueva, la de antes ya está ordenada). */
  private quitarOrden(): void {
    const t = this.table();
    t.sortField = null;
    t.sortOrder = 1;
    t.tableService.onSort(null);
    this.campoOrdenado = null;
    this.sortReset.update((n) => n + 1);
    this.sortChange.emit({ field: undefined, order: 0 });
  }
}

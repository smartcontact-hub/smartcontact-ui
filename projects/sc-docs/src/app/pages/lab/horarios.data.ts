/**
 * HORARIOS Y CALENDARIOS · todas sus versiones en un sitio.
 *
 * Se han probado en varias ramas a la vez, y cada una ponía su tarjeta en el Lab de SU rama: en `sc-doc.pages.dev/#/lab`,
 * que se sirve desde `main`, no salía ninguna. Este fichero vive en `main` y las junta por lo que son —el horario de una
 * semana o el calendario del año—, sin decir de quién es cada una.
 *
 * Cada rama pone además su tarjeta en «Laboratorios» (`explorations.data.ts`). Mientras vive en su rama no se ve aquí;
 * cuando se funde, llegaría a `main` y saldría dos veces. `tarjeta` dice cuál es la suya, y la galería la quita sola
 * (`HORARIOS_YA_ESTA`): nadie tiene que acordarse al fundir.
 *
 * Los enlaces son el preview de cada rama (`<rama>.sc-supervisor.pages.dev`): se actualizan con cada push y dejan de
 * hacerlo si la rama se funde o se borra.
 */
import type { ExplorationLink, ExplorationStatus } from './explorations.data';

export interface HorariosVersion {
  readonly id: string;
  readonly tema: 'horarios' | 'calendarios';
  readonly title: string;
  /** Qué es, en una frase corta: la que se lee en la tarjeta. */
  readonly summary: string;
  /** El resto, para el detalle. */
  readonly note?: string;
  readonly status: ExplorationStatus;
  /** Fecha ISO de su último cambio. */
  readonly date: string;
  /** De dónde sale, si no es una versión por sí misma («Sale del Lab»). */
  readonly origin?: string;
  /** Su PR o, si no tiene, su rama. */
  readonly source: ExplorationLink;
  /** Lo que se abre, con su captura. Más de uno cuando la versión tiene varias pantallas. */
  readonly links: readonly ExplorationLink[];
  /** El plan de `pruebas.data.ts` que la desempata con personas (DD-256). */
  readonly prueba?: string;
  /** El `id` de la tarjeta que su rama añade a «Laboratorios», que sobra cuando la rama se funde. */
  readonly tarjeta?: string;
}

const REPO = 'https://github.com/smartcontact-hub/smartcontact-ui';
const pr = (n: number): ExplorationLink => ({ label: `PR #${n}`, href: `${REPO}/pull/${n}` });
const rama = (nombre: string): ExplorationLink => ({ label: 'Su rama', href: `${REPO}/tree/${nombre}` });
export const preview = (sitio: string, ruta: string): string => `https://${sitio}.sc-supervisor.pages.dev${ruta}`;

export const HORARIOS: readonly HorariosVersion[] = [
  {
    id: 'hibrido',
    tema: 'horarios',
    title: 'Horarios, la solución',
    summary: 'La semana dibujada en un mapa de 24 horas, con tres franjas por día como mucho.',
    note: 'Es la que está en el Supervisor, en su fase 1: todas las horas son de la España peninsular.',
    status: 'oficial',
    date: '2026-12-18',
    origin: 'Sale de la tabla y del cierre',
    source: pr(689),
    links: [
      { label: 'Editor', href: 'https://sc-supervisor.pages.dev/admin/horarios/editar/1', captura: 'horarios-solucion-editor' },
      { label: 'Lista', href: 'https://sc-supervisor.pages.dev/admin/horarios', captura: 'horarios-solucion-lista' },
    ],
  },
  {
    // DD-302: desarrollo construye antes la fase 1 (la de producción); esta es la entrega entera, congelada para después.
    id: 'fase-2',
    tema: 'horarios',
    title: 'Horarios, fase 2',
    summary: 'La entrega entera, guardada para después: cuatro franjas por día y zona horaria.',
    note: 'Añade «Ahora allí» cuando el horario es de otra zona y «Guardar como copia» al guardar uno en uso.',
    status: 'en-espera',
    date: '2026-12-17',
    origin: 'Sale de la solución',
    source: rama('proto/sismac-4455-fase-2'),
    links: [
      { label: 'Editor', href: preview('proto-sismac-4455-fase-2', '/admin/horarios/editar/9'), captura: 'horarios-fase-2-editor' },
      { label: 'Lista', href: preview('proto-sismac-4455-fase-2', '/admin/horarios'), captura: 'horarios-fase-2-lista' },
    ],
  },
  {
    id: 'cierre',
    tema: 'horarios',
    title: 'Horarios, para cerrar',
    summary: 'Solo la semana, en verde y con bordes que se arrastran.',
    note: 'La lista dice dónde se aplica cada uno.',
    status: 'archivada',
    date: '2026-11-26',
    origin: 'Sale de la premium',
    source: pr(635),
    links: [
      { label: 'Editor', href: preview('claude-horarios-cierre', '/lab/tiempo/horario/1'), captura: 'horarios-cierre-editor' },
      { label: 'Lista', href: preview('claude-horarios-cierre', '/lab/tiempo'), captura: 'horarios-cierre-lista' },
    ],
    prueba: 'horarios-cierre',
    tarjeta: 'lab-horarios-cierre',
  },
  {
    id: 'tabla',
    tema: 'horarios',
    title: 'Horarios, el mapa de arrastre',
    summary: 'Arrastras en el mapa para crear una franja y las horas se escriben al lado.',
    status: 'archivada',
    date: '2026-11-30',
    source: rama('claude/horarios-tabla'),
    links: [
      { label: 'Editor', href: preview('claude-horarios-tabla', '/admin/horarios/editar/1'), captura: 'horarios-tabla-editor' },
      { label: 'Lista', href: preview('claude-horarios-tabla', '/admin/horarios'), captura: 'horarios-tabla-lista' },
    ],
  },
  {
    id: 'premium',
    tema: 'horarios',
    title: 'Tiempo, versión premium',
    summary: 'Horarios y festivos con aspecto propio, en una sola pantalla y sin atarse al sistema de diseño.',
    status: 'archivada',
    date: '2026-11-13',
    origin: 'Sale del Lab',
    source: pr(618),
    links: [{ label: 'Abrir', href: preview('claude-lab-horarios-premium', '/lab/tiempo'), captura: 'horarios-premium' }],
    tarjeta: 'lab-tiempo-premium',
  },
  {
    id: 'horarios-lab-tabla',
    tema: 'horarios',
    title: 'Lab de Horarios, con la tabla del sistema',
    summary: 'La semana dibujada en cada fila y, en el editor, el año con lo que abre cada día.',
    note: 'La tabla de la premium, hecha con sc-datatable.',
    status: 'archivada',
    date: '2026-11-14',
    origin: 'Sale del Lab',
    source: pr(619),
    links: [
      { label: 'Lista', href: preview('claude-lab-horarios-tabla', '/lab/horarios'), captura: 'horarios-lab-tabla' },
      { label: 'Editor', href: preview('claude-lab-horarios-tabla', '/lab/horarios/editar/1'), captura: 'horarios-lab-tabla-editor' },
    ],
  },
  {
    id: 'lab',
    tema: 'horarios',
    title: 'Lab de Horarios',
    summary: 'La primera: el estado en una columna, la semana por tramos y los festivos precargados.',
    status: 'archivada',
    date: '2026-11-13',
    source: pr(614),
    links: [{ label: 'Abrir', href: preview('claude-lab-horarios', '/lab/horarios'), captura: 'horarios-lab' }],
    tarjeta: 'lab-horarios',
  },
  {
    id: 'discovery-ab',
    tema: 'calendarios',
    title: 'Calendarios A y B',
    summary: 'El calendario de un servicio de dos maneras: por piezas, o con el año como sitio de trabajo.',
    note: 'Lleva modo prueba, para desempatarlas con personas de posventa.',
    status: 'en-espera',
    date: '2026-11-18',
    source: pr(626),
    links: [
      { label: 'B, el año', href: preview('claude-discovery-horarios', '/admin/calendarios/editar/1?variante=B'), captura: 'discovery-b' },
      { label: 'A, por piezas', href: preview('claude-discovery-horarios', '/admin/calendarios/editar/1?variante=A'), captura: 'discovery-a' },
      { label: 'A, lista', href: preview('claude-discovery-horarios', '/admin/calendarios?variante=A'), captura: 'discovery-lista' },
    ],
    prueba: 'horarios',
  },
  {
    id: 'discovery-b-visual',
    tema: 'calendarios',
    title: 'Calendarios B, con días especiales',
    summary: 'La semana dibujada en la tabla y los días especiales en un repositorio propio.',
    status: 'en-espera',
    date: '2026-11-17',
    origin: 'Sale de A y B',
    source: rama('claude/discovery-horarios-visual'),
    links: [
      { label: 'Días especiales', href: preview('claude-discovery-horarios-vi', '/admin/dias-especiales'), captura: 'discovery-visual-dias' },
      { label: 'Calendarios', href: preview('claude-discovery-horarios-vi', '/admin/calendarios'), captura: 'discovery-visual-calendarios' },
    ],
  },
  {
    id: 'calendario-manda',
    tema: 'calendarios',
    title: 'El calendario manda',
    summary: 'El calendario delante y las reglas en segundo plano.',
    note: 'El listado dice la atención, los grupos y el estado.',
    status: 'en-espera',
    date: '2026-11-19',
    source: rama('claude/fervent-ride-qlsmzs'),
    links: [
      { label: 'Calendario', href: preview('claude-fervent-ride-qlsmzs', '/admin/horarios/editar/1'), captura: 'calendario-manda' },
      { label: 'Lista', href: preview('claude-fervent-ride-qlsmzs', '/admin/horarios'), captura: 'calendario-manda-lista' },
    ],
  },
  {
    id: 'referencia',
    tema: 'calendarios',
    title: 'Propuesta de referencia',
    summary: 'Calendarios montado tal cual con las piezas del sistema. Una versión con tres pantallas.',
    status: 'en-espera',
    date: '2026-11-13',
    source: pr(617),
    links: [
      { label: 'Periodos', href: preview('claude-proto-referencia', '/lab/calendarios/periodos'), captura: 'referencia-periodos' },
      { label: 'Horarios', href: preview('claude-proto-referencia', '/lab/calendarios/horarios'), captura: 'referencia-horarios' },
      { label: 'IVR', href: preview('claude-proto-referencia', '/lab/calendarios/ivr'), captura: 'referencia-ivr' },
    ],
    tarjeta: 'lab-calendarios-referencia',
  },
  {
    id: 'presentacion',
    tema: 'calendarios',
    title: 'Horarios, lado a lado',
    summary: 'La propuesta de referencia y el Lab, lado a lado y paso a paso.',
    status: 'archivada',
    date: '2026-11-13',
    source: pr(616),
    links: [
      {
        label: 'Abrir',
        href: 'https://claude-presentacion-horarios.sc-doc.pages.dev/explorations/horarios-presentacion/index.html',
        captura: 'presentacion-horarios',
      },
    ],
    tarjeta: 'lab-horarios-presentacion',
  },
];

/**
 * Lo que Horarios ya enseña: el `id` de la tarjeta de cada rama y cada enlace. Una tarjeta de «Laboratorios» que
 * coincida en cualquiera de los dos sobra. El `id` la reconoce aunque al fundir su enlace pase a ser el de producción.
 */
export const HORARIOS_YA_ESTA: ReadonlySet<string> = new Set([
  ...HORARIOS.flatMap((v) => (v.tarjeta ? [v.tarjeta] : [])),
  ...HORARIOS.flatMap((v) => v.links.map((l) => l.href)),
]);

/**
 * LA GALERÍA DEL LAB · todo lo que se abre desde `/lab`, con la misma forma.
 *
 * Los datos siguen viviendo donde los apunta cada rama —`explorations.data.ts` (versiones que se comparan y
 * laboratorios) y `horarios.data.ts`— y aquí se pasan a una sola ficha, `Pieza`, que es lo que pintan la tarjeta y el
 * detalle. Lo que no es una versión ni un laboratorio (lo entregado a desarrollo, las presentaciones, los bocetos) se
 * apunta aquí mismo.
 *
 * Se agrupa por TEMA y no por cómo se hizo: quien viene busca «horarios» o «el menú», no «laboratorio» o «exploración».
 */
import {
  EXPLORATION_STATUS_LABEL,
  EXPLORATIONS,
  LABS,
  type Exploration,
  type ExplorationLink,
  type ExplorationStatus,
  type ExplorationVersion,
  type Lab,
  type LabTema,
} from './explorations.data';
import { HORARIOS, HORARIOS_YA_ESTA, preview, type HorariosVersion } from './horarios.data';

/** `laboratorio`: una pantalla para trastear, que no compite con ninguna y no se decide. */
export type PiezaEstado = ExplorationStatus | 'entregada' | 'laboratorio';

export const ESTADO: Readonly<Record<PiezaEstado, string>> = { ...EXPLORATION_STATUS_LABEL, entregada: 'Entregada', laboratorio: 'Siempre abierta' };

export interface Pieza {
  readonly id: string;
  readonly tema: LabTema;
  readonly titulo: string;
  /** La línea de la tarjeta: la pregunta que responde o lo que la distingue. */
  readonly linea: string;
  readonly estado?: PiezaEstado;
  /** Fecha ISO de su último cambio. */
  readonly fecha?: string;
  /** Lo que se abre. La primera es la que sale en la tarjeta. */
  readonly pantallas: readonly PiezaPantalla[];
  /** El resto, para el detalle. */
  readonly nota?: string;
  readonly mandos?: readonly string[];
  readonly donde?: string;
  readonly origen?: string;
  readonly fuente?: ExplorationLink;
  readonly historial?: readonly ExplorationVersion[];
  readonly figma?: readonly ExplorationLink[];
  /** El plan de `pruebas.data.ts` que la prueba con personas (DD-256). */
  readonly prueba?: string;
  /** Abre su tema, a lo grande. */
  readonly abre?: boolean;
}

export interface PiezaPantalla extends ExplorationLink {
  /** Qué la distingue, cuando las pantallas son versiones que compiten. */
  readonly behavior?: string;
}

export interface Tema {
  readonly id: LabTema;
  readonly titulo: string;
  /** Para la barra, si el título es largo. */
  readonly corto?: string;
}

/** Los temas, en el orden en que se ven. */
export const TEMAS: readonly Tema[] = [
  { id: 'supervisor', titulo: 'Supervisor' },
  { id: 'horarios', titulo: 'Horarios' },
  { id: 'calendarios', titulo: 'Calendarios' },
  { id: 'voice-email', titulo: 'Voice y Email' },
  { id: 'academy', titulo: 'Academy' },
  { id: 'entregas', titulo: 'Entregado a desarrollo', corto: 'Entregado' },
  { id: 'sistema', titulo: 'Sistema de diseño', corto: 'Sistema' },
  { id: 'presentaciones', titulo: 'Presentaciones y juegos', corto: 'Presentaciones' },
];

const congelada = (ticket: number, ruta: string): string => preview(`proto-sismac-${ticket}`, ruta);

/** Lo entregado a desarrollo: una copia congelada por ticket. La lista que manda es `docs/PROTOTIPOS.md`. */
const ENTREGAS: readonly Pieza[] = [
  {
    id: 'entrega-4457',
    tema: 'entregas',
    titulo: 'Email',
    linea: 'Las cuentas de correo y los triggers, con sus dos editores.',
    estado: 'entregada',
    fecha: '2026-12-22',
    origen: 'SISMAC-4457',
    pantallas: [
      { label: 'Cuenta', href: congelada(4457, '/admin/emails/cuentas/editar/1?seccion=correo'), captura: 'entrega-4457-cuenta' },
      { label: 'Lista', href: congelada(4457, '/admin/emails'), captura: 'entrega-4457' },
    ],
  },
  {
    id: 'entrega-4455',
    tema: 'entregas',
    titulo: 'Horarios',
    linea: 'La lista y el editor de la semana, en su fase 1.',
    estado: 'entregada',
    fecha: '2026-12-22',
    origen: 'SISMAC-4455',
    pantallas: [
      { label: 'Editor', href: congelada(4455, '/admin/horarios/editar/1'), captura: 'entrega-4455' },
      { label: 'Lista', href: congelada(4455, '/admin/horarios'), captura: 'entrega-4455-lista' },
    ],
  },
  {
    id: 'entrega-4058',
    tema: 'entregas',
    titulo: 'Grupos',
    linea: 'La lista, el alta y la edición de un grupo.',
    estado: 'entregada',
    fecha: '2026-11-23',
    origen: 'SISMAC-4058',
    pantallas: [
      { label: 'Ficha', href: congelada(4058, '/admin/grupos/editar/1'), captura: 'entrega-4058-ficha' },
      { label: 'Lista', href: congelada(4058, '/admin/grupos'), captura: 'entrega-4058' },
    ],
  },
  {
    id: 'entrega-4062',
    tema: 'entregas',
    titulo: 'Agentes',
    linea: 'La lista, el alta y la edición de un agente.',
    estado: 'entregada',
    fecha: '2026-11-23',
    origen: 'SISMAC-4062',
    abre: true,
    pantallas: [
      { label: 'Lista', href: congelada(4062, '/admin/agentes'), captura: 'entrega-4062' },
      { label: 'Ficha', href: congelada(4062, '/admin/agentes/editar/1'), captura: 'entrega-4062-ficha' },
    ],
  },
  {
    id: 'entrega-4064',
    tema: 'entregas',
    titulo: 'Repositorios',
    linea: 'La portada de Repositorios y las tablas comunes.',
    estado: 'entregada',
    fecha: '2026-11-23',
    origen: 'SISMAC-4064',
    pantallas: [{ label: 'Abrir', href: congelada(4064, '/admin/repositorios'), captura: 'entrega-4064' }],
  },
];

/** Páginas sueltas de `public/explorations/`, con dirección de arte propia: no son el sistema. */
const SUELTAS: readonly Pieza[] = [
  {
    id: 'mcp',
    tema: 'presentaciones',
    titulo: 'El sistema de diseño, dentro del chat',
    linea: 'Un recorrido en 3D: qué es el MCP, qué sabe y cómo se conecta en ChatGPT o Claude.',
    pantallas: [{ label: 'Abrir', href: '/explorations/mcp-design-system/index.html', captura: 'mcp-3d' }],
  },
  {
    id: 'flujo-producto',
    tema: 'presentaciones',
    titulo: 'Cómo trabajamos',
    linea: 'Las tres propuestas de flujo de producto del 22 de septiembre, cruzadas.',
    pantallas: [{ label: 'Abrir', href: '/explorations/flujo-producto/index.html', captura: 'flujo-producto' }],
  },
  {
    id: 'esqueleto',
    tema: 'sistema',
    titulo: 'Pantalla de carga',
    linea: 'El esqueleto de una lista mientras llegan los datos. Un boceto de julio de 2026, sin tokens.',
    estado: 'archivada',
    pantallas: [{ label: 'Abrir', href: '/explorations/skeleton-screen/index.html', captura: 'guardado-esqueleto' }],
  },
  {
    id: 'icono-carga',
    tema: 'sistema',
    titulo: 'Icono de carga',
    linea: 'Una lupa que busca. Un boceto de julio de 2026, en Lottie y GIF.',
    estado: 'archivada',
    pantallas: [
      { label: 'Abrir', href: '/explorations/search-loading/search_loading_icon.gif', captura: 'guardado-lupa' },
    ],
  },
];

const deExploracion = (e: Exploration): Pieza => ({
  id: e.id,
  tema: e.tema,
  titulo: e.title,
  linea: e.objective,
  estado: e.status,
  fecha: e.version.date,
  pantallas: e.options ?? e.pantallas ?? [{ ...e.live, label: 'Abrir' }],
  nota: e.statusNote,
  origen: e.ticket,
  historial: e.history,
  figma: e.figma,
});

const deLaboratorio = (l: Lab): Pieza => ({
  id: l.id,
  tema: l.tema,
  titulo: l.title,
  linea: l.question,
  // Las presentaciones y los juegos tampoco: ya lo dice su tema.
  estado: l.tema === 'presentaciones' ? undefined : 'laboratorio',
  pantallas: l.pantallas ?? [{ label: 'Abrir', href: l.href, captura: l.captura }],
  mandos: l.controls,
  donde: l.where,
  abre: l.abre,
});

const deHorarios = (h: HorariosVersion): Pieza => ({
  id: h.id,
  tema: h.tema,
  titulo: h.title,
  linea: h.summary,
  estado: h.status,
  fecha: h.date,
  pantallas: h.links,
  nota: h.note,
  origen: h.origin,
  fuente: h.source,
  prueba: h.prueba,
});

/** Lo que abre su tema; luego lo decidido, lo que se prueba, lo que espera, los laboratorios y lo archivado. */
const PESO: Readonly<Record<PiezaEstado, number>> = { oficial: 0, entregada: 0, 'en-revision': 1, 'en-espera': 2, laboratorio: 3, archivada: 4 };
const peso = (p: Pieza): number => (p.abre ? -1 : p.estado ? PESO[p.estado] : 3);

/** Todo, por estado y, a igual estado, en el orden en que se apuntó. El tema lo reparte la página. */
export const GALERIA: readonly Pieza[] = [
  ...EXPLORATIONS.map(deExploracion),
  // Las ramas de Horarios ponen su tarjeta en «Laboratorios»: al fundirse saldrían dos veces.
  ...LABS.filter((l) => !HORARIOS_YA_ESTA.has(l.id) && !HORARIOS_YA_ESTA.has(l.href)).map(deLaboratorio),
  ...HORARIOS.map(deHorarios),
  ...ENTREGAS,
  ...SUELTAS,
].sort((a, b) => peso(a) - peso(b));

/** Lo que está sin decidir, de lo más nuevo a lo más viejo: abre la página. */
export const EN_PRUEBA: readonly Pieza[] = GALERIA.filter((p) => p.estado === 'en-revision').sort((a, b) =>
  (b.fecha ?? '').localeCompare(a.fecha ?? ''),
);

/** Minúsculas y sin tildes: «boton» encuentra «botón». */
export const sinTildes = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

const TEXTO = new Map(
  GALERIA.map((p) => [
    p.id,
    sinTildes(
      [
        p.titulo,
        p.linea,
        p.nota,
        p.origen,
        p.estado && ESTADO[p.estado],
        TEMAS.find((t) => t.id === p.tema)?.titulo,
        ...p.pantallas.map((s) => s.label),
      ].join(' '),
    ),
  ]),
);

/** ¿Sale esta pieza al buscar? Todas las palabras tienen que estar, en el orden que sea. */
export const casa = (p: Pieza, busqueda: string): boolean => {
  const texto = TEXTO.get(p.id) ?? '';
  return sinTildes(busqueda)
    .split(/\s+/)
    .every((palabra) => texto.includes(palabra));
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «2026-09-16» → «16 sep 2026». */
export const fechaCorta = (iso: string): string => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MESES[m - 1]} ${y}`;
};

/** El hueco de cada tarjeta en la rejilla de doce columnas. */
export type Hueco = 'entera' | 'grande' | 'media' | 'tercio' | 'cuarto';

/** Filas siempre llenas y cada vez más pequeñas: lo del final es lo archivado, y no puede pesar más que lo vivo. */
const filas = (n: number): readonly Hueco[] => {
  const de = (cuantas: number, hueco: Hueco): readonly Hueco[] => Array.from({ length: cuantas }, () => hueco);
  if (n === 1) return ['entera'];
  if (n % 3 === 1) return [...de(n - 4, 'tercio'), ...de(4, 'cuarto')];
  return n % 3 === 2 ? [...de(2, 'media'), ...de(n - 2, 'tercio')] : de(n, 'tercio');
};

/** Reparte `n` tarjetas sin dejar huecos. Con `primera`, la que abre el tema ocupa dos filas y lleva dos al lado. */
export const reparto = (n: number, primera: boolean): readonly Hueco[] => {
  if (n === 4) return ['media', 'media', 'media', 'media'];
  return primera && n >= 3 ? ['grande', 'tercio', 'tercio', ...(n > 3 ? filas(n - 3) : [])] : filas(n);
};

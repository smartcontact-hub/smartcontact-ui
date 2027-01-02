/**
 * Exploraciones con versiones: ramas de comparación que no se funden y sus puntos de control. Viven aquí, en `main`,
 * para que el índice no muera con la rama. Cada etiqueta `archive/comparar-*` y `archive/lab-*` del repo tiene que
 * salir en este fichero: lo vigila `explorations:check` (en `verify`).
 *
 * Un enlace fijo (`<hash>.sc-supervisor.pages.dev`) sirve ese build y solo ese; el de la rama cambia con cada push.
 */

export type ExplorationStatus = 'oficial' | 'en-revision' | 'en-espera' | 'archivada';

export interface ExplorationLink {
  readonly label: string;
  readonly href: string;
  /** Su pantalla, tal cual se ve al abrirla: `public/lab/<captura>.webp`. La hace `npm run lab:captura`. */
  readonly captura?: string;
}

/** De qué va: la galería del Lab agrupa y filtra por esto, no por cómo se hizo cada cosa. */
export type LabTema =
  | 'supervisor'
  | 'horarios'
  | 'calendarios'
  | 'voice-email'
  | 'academy'
  | 'entregas'
  | 'sistema'
  | 'presentaciones';

export interface ExplorationVersion {
  /** Fecha ISO del despliegue. */
  readonly date: string;
  /** Cómo se comporta esa versión, en una línea. */
  readonly behavior: string;
  /** Enlace fijo a ese build. */
  readonly href: string;
  readonly tag?: string;
  readonly commit?: string;
}

/** Una versión que aún compite: su nombre, su enlace y qué la distingue, en una línea. */
export interface ExplorationOption extends ExplorationLink {
  readonly behavior: string;
}

/**
 * Versión, Objetivo y Estado son obligatorios (decisión de producto, 2026-09-16): se enseñan arriba de cada tarjeta, y así ninguna
 * exploración puede publicarse sin decir cuál es la vigente, qué pregunta responde y en qué quedó.
 */
export interface Exploration {
  readonly id: string;
  readonly tema: LabTema;
  readonly title: string;
  readonly ticket?: string;
  /** La versión vigente: la que hay que abrir hoy. */
  readonly version: ExplorationVersion;
  /** Qué pregunta responde, en una frase. */
  readonly objective: string;
  readonly status: ExplorationStatus;
  /** Matiz del estado, si hace falta. */
  readonly statusNote?: string;
  /** El enlace de la rama, que cambia con cada push. */
  readonly live: ExplorationLink;
  /**
   * Las versiones entre las que se elige, a la vista y con el mismo peso: sustituyen al «Abrir» de `live`. Solo mientras
   * no hay decisión; al decidir, la elegida pasa a `version` y las demás, a `history`.
   */
  readonly options?: readonly ExplorationOption[];
  /** Las pantallas de la vigente que se enseñan en la tarjeta. Sin ellas, la de `live`. */
  readonly pantallas?: readonly ExplorationLink[];
  /** Las versiones anteriores, de la más nueva a la más vieja. */
  readonly history: readonly ExplorationVersion[];
  readonly figma?: readonly ExplorationLink[];
}

export const EXPLORATION_STATUS_LABEL: Readonly<Record<ExplorationStatus, string>> = {
  oficial: 'Decidida',
  'en-revision': 'En prueba',
  'en-espera': 'En espera',
  archivada: 'Archivada',
};

const REVAMP = 'https://claude-revamp-ui.sc-supervisor.pages.dev';
const SUPERVISOR = 'https://sc-supervisor.pages.dev';

export const EXPLORATIONS: readonly Exploration[] = [
  {
    /* Rama claude/revamp-ui: una app aparte con los mismos datos. No se funde. */
    id: 'revamp-ui',
    tema: 'supervisor',
    title: 'Revamp UI',
    version: {
      date: '2027-01-02',
      behavior: 'La plataforma entera, hecha desde cero en ocho secciones.',
      href: REVAMP,
    },
    objective: '¿Cómo haría el Supervisor alguien que nunca lo ha visto?',
    status: 'en-revision',
    statusNote:
      'Es un experimento para ver lo que se nos escapa. Los datos son de ejemplo y lo que cambies se queda en tu navegador.',
    live: { label: 'claude-revamp-ui.sc-supervisor.pages.dev', href: REVAMP },
    pantallas: [
      { label: 'Ahora', href: REVAMP, captura: 'revamp-ui-ahora' },
      { label: 'Conversaciones', href: `${REVAMP}/conversaciones`, captura: 'revamp-ui-conversaciones' },
      { label: 'Recorridos', href: `${REVAMP}/recorridos`, captura: 'revamp-ui-recorridos' },
      { label: 'Equipo', href: `${REVAMP}/equipo`, captura: 'revamp-ui-equipo' },
      { label: 'Horarios', href: `${REVAMP}/repositorios/horarios`, captura: 'revamp-ui-horarios' },
      { label: 'Design system', href: `${REVAMP}/ajustes/design-system`, captura: 'revamp-ui-design-system' },
      // El tema no tiene dirección propia: se elige en Apariencia.
      { label: 'Frutiger Aero', href: `${REVAMP}/ajustes/apariencia`, captura: 'revamp-ui-aero' },
    ],
    history: [],
  },
  {
    /* Fuera de este repo: la Academy es una web aparte, y cada versión tiene su propia dirección en Cloudflare Pages. */
    id: 'academy',
    tema: 'academy',
    title: 'SmartContact Academy, dos versiones',
    version: {
      date: '2026-12-24',
      behavior: 'Lecciones con voz: once vídeos, con la guía escrita debajo.',
      href: 'https://386ac54f.smartcontact-academy.pages.dev',
    },
    objective: '¿Con qué aprende antes un cliente a usar el Supervisor: con lecciones en vídeo o con una pantalla por tarea?',
    status: 'en-revision',
    statusNote:
      'En smartcontact-academy.pages.dev está la de lecciones; la de una pantalla por tarea se queda aquí, en prueba. Las dos llevan las mismas tres prácticas dentro del Supervisor.',
    live: {
      label: 'smartcontact-academy.pages.dev',
      href: 'https://smartcontact-academy.pages.dev',
    },
    options: [
      {
        label: 'Lecciones con voz',
        href: 'https://lecciones-con-voz.smartcontact-academy.pages.dev',
        captura: 'academy-lecciones',
        behavior: 'Once lecciones en vídeo, doce minutos en total. La voz, en español; los subtítulos y la guía, en cuatro idiomas.',
      },
      {
        label: 'Una tarea, una pantalla',
        href: 'https://una-tarea-una-pantalla.smartcontact-academy.pages.dev',
        captura: 'academy-tareas',
        behavior: 'Buscas lo que quieres hacer y ves los pasos junto a un vídeo corto, sin voz y también en cuatro idiomas.',
      },
    ],
    history: [],
  },
  {
    id: 'sidebar',
    tema: 'supervisor',
    title: 'Sidebar del Supervisor',
    ticket: 'SISMAC-4340',
    version: {
      date: '2026-09-16',
      behavior: 'No se cierra nada y recuerda lo abierto, también plegado y al recargar.',
      href: 'https://b360eb07.sc-supervisor.pages.dev/solo-sidebar',
      commit: '3c3e76c1',
    },
    objective: '¿Qué se abre y qué se cierra al moverse por el menú?',
    status: 'oficial',
    statusNote:
      'En producción va «abrir una categoría no cierra las demás» (DD-118). «No se cierra nada» es la favorita y espera a hacerse con el Sidebar de primeng.dev.',
    live: {
      label: 'comparar-sidebar.sc-supervisor.pages.dev/solo-sidebar',
      href: 'https://comparar-sidebar.sc-supervisor.pages.dev/solo-sidebar',
      captura: 'sidebar-solo',
    },
    history: [
      {
        date: '2026-09-16',
        behavior: 'Abrir una categoría no cierra otras, pero navegar y plegar sí.',
        href: 'https://c1ae0539.sc-supervisor.pages.dev/solo-sidebar',
        tag: 'archive/comparar-sidebar-sin-cerrar-al-abrir-2026-09-16',
        commit: '65185e3b',
      },
      {
        date: '2026-09-16',
        behavior: 'Tipo Apollo: abrir una categoría cierra las demás.',
        href: 'https://dbf5db2a.sc-supervisor.pages.dev/solo-sidebar',
        tag: 'archive/comparar-sidebar-apollo-2026-09-16',
        commit: '2d96a46e',
      },
      {
        date: '2026-09-15',
        behavior: 'Laboratorio del Sidebar de primeng.dev con sus variantes, el tema y las pantallas reales.',
        href: 'https://704e9f33.sc-supervisor.pages.dev/config/aed/servicio',
        tag: 'archive/lab-sidebar-2026-09-16',
        commit: 'eae86e78',
      },
    ],
    figma: [
      {
        label: 'Tablero del sidebar',
        href: 'https://www.figma.com/design/khNq9dJKNi13pNllrqm6dx/Smart-Contact-Design-System?node-id=14912-6324',
      },
      {
        label: 'Archivo de versiones anteriores',
        href: 'https://www.figma.com/design/khNq9dJKNi13pNllrqm6dx/Smart-Contact-Design-System?node-id=14930-1011',
      },
    ],
  },
  {
    id: 'fichas',
    tema: 'supervisor',
    title: 'Fichas de agente, grupo y usuario',
    version: {
      date: '2026-09-16',
      behavior: 'Configuración del AED habla como la ficha de grupo y las estrategias siguen al COA.',
      href: 'https://4994b228.sc-supervisor.pages.dev/admin/grupos/editar/9',
      commit: '6e183821',
    },
    objective: '¿Qué forma de ficha deja editar más rápido sin perder de vista el resto?',
    status: 'oficial',
    statusNote:
      'Decidido y en el Supervisor: las tres fichas llevan el índice lateral y el resumen en una columna a la derecha. Grupo, desde DD-121; agente y usuario dejaron las pestañas en DD-122. Las tres formas de la rama quedan de referencia.',
    live: {
      label: 'comparar-fichas.sc-supervisor.pages.dev',
      href: 'https://comparar-fichas.sc-supervisor.pages.dev/admin/agentes?variante=e',
      captura: 'fichas-grupo',
    },
    history: [
      {
        date: '2026-09-16',
        behavior: 'La ficha de grupo sigue al manual de Voice y guardar se queda en la ficha, como Contact Center.',
        href: 'https://3332127b.sc-supervisor.pages.dev/admin/grupos/editar/3',
        commit: 'de40e9c0',
      },
      {
        date: '2026-09-16',
        behavior: '«Activo» solo significa sesión abierta, estados de solo lectura e iconos Rounded.',
        href: 'https://ce21eafb.sc-supervisor.pages.dev/admin/agentes',
        commit: '78c8cda2',
      },
      {
        date: '2026-09-16',
        behavior: 'Listas con Servicios, WhatsApp, Email y Grabación; exportar solo lo seleccionado.',
        href: 'https://158ce908.sc-supervisor.pages.dev/admin/agentes',
        commit: '90b99c0e',
      },
      {
        date: '2026-09-16',
        behavior: 'Las tarjetas del resumen miden igual en agente, grupo y usuario.',
        href: 'https://bd162959.sc-supervisor.pages.dev/admin/grupos/editar/1?variante=e',
        commit: '3e9f6288',
      },
      {
        date: '2026-09-15',
        behavior: 'Tres formas a elegir; el panel lateral se pone encima sin mover la ficha.',
        href: 'https://da89b761.sc-supervisor.pages.dev/admin/agentes/editar/1?variante=e',
        commit: '4b0aa6b1',
      },
    ],
  },
  {
    id: 'tablas',
    tema: 'supervisor',
    title: 'Tablas con scroll',
    version: {
      date: '2026-09-14',
      behavior: 'B, la elegida: la tabla hace scroll dentro, con cabecera fija y lista virtual.',
      href: 'https://e2aadce5.sc-supervisor.pages.dev/admin/agentes',
      commit: '1f8f2d54',
    },
    objective: '¿Hace scroll la página con la cabecera fija, o la tabla por dentro?',
    status: 'oficial',
    statusNote: 'Decidido en DD-95: la tabla hace scroll por dentro. La cabecera fija queda archivada.',
    live: {
      label: 'comparar-tabla-scroll.sc-supervisor.pages.dev',
      href: 'https://comparar-tabla-scroll.sc-supervisor.pages.dev/admin/agentes',
      captura: 'tablas-scroll',
    },
    history: [
      {
        date: '2026-09-14',
        behavior: 'A, archivada: hace scroll la página, con buscador y cabecera fijos arriba.',
        href: 'https://2ba0c0f8.sc-supervisor.pages.dev/admin/agentes',
        commit: 'f939ac4c',
      },
    ],
  },
  {
    /* Era un laboratorio hasta el 2026-10-05 (DD-132, actualización): se retiró del Supervisor y queda aquí con el
     * último build que lo tenía. Sin etiqueta de archivo: desde la nube no se puede subir, y una que solo exista en
     * una copia rompe `explorations:check` en las demás. El `commit` es de `main`, que no se reescribe. */
    id: 'lab-admin',
    tema: 'supervisor',
    title: 'Administración, tras la revisión',
    version: {
      date: '2026-10-05',
      behavior: 'Cuatro pantallas de Administración rehechas con el teardown; el botón flotante apaga las reglas nuevas.',
      href: 'https://b26ebfb5.sc-supervisor.pages.dev/lab/admin/grupos',
      commit: 'f41d3ce6',
    },
    objective: '¿Las 20 decisiones de la revisión mejoran el alta y la edición de grupos y usuarios?',
    status: 'archivada',
    statusNote:
      'Superada por los tipos de usuario con su plantilla (DD-132) y por las fichas de grupo, agente y usuario (DD-121, DD-122). El enlace abre el último build que la tenía.',
    live: {
      label: 'b26ebfb5.sc-supervisor.pages.dev/lab/admin',
      href: 'https://b26ebfb5.sc-supervisor.pages.dev/lab/admin/grupos',
      captura: 'administracion',
    },
    history: [],
  },
  {
    id: 'email-voice',
    tema: 'voice-email',
    title: 'Email, calcado de Voice y con índice',
    version: {
      date: '2026-12-17',
      behavior:
        'La cuenta en General, Datos de correo (entrante y saliente juntos) y Triggers (con la acción por defecto); el trigger en General y Configuración, con las opciones, los obligatorios y la relación con las cuentas de Voice.',
      href: 'https://sc-supervisor.pages.dev/admin/emails/cuentas/editar/1?seccion=correo',
    },
    objective: '¿Quedan las cuentas de correo y los triggers como en Voice, con el índice que se acordó con el equipo?',
    status: 'oficial',
    statusNote:
      'En el Supervisor desde DD-298. Las otras formas del mismo día (en una pantalla, y la relación marcada solo en la cuenta) quedan de referencia.',
    live: {
      label: 'sc-supervisor.pages.dev/admin/emails',
      href: 'https://sc-supervisor.pages.dev/admin/emails/cuentas/editar/1?seccion=correo',
    },
    pantallas: [
      { label: 'Cuenta', href: `${SUPERVISOR}/admin/emails/cuentas/editar/1?seccion=correo`, captura: 'email-cuenta' },
      { label: 'Lista', href: `${SUPERVISOR}/admin/emails`, captura: 'email-cuentas' },
    ],
    history: [
      {
        date: '2026-12-17',
        behavior: 'Sobre la de una pantalla: la relación se marca solo en la cuenta y el trigger enseña, para leer, las cuentas que lo usan.',
        href: 'https://57c1df83.sc-supervisor.pages.dev/admin/emails/cuentas/editar/1',
        commit: '37556126',
      },
      {
        date: '2026-12-17',
        behavior: 'Con índice: cinco secciones en la cuenta y cuatro en el trigger, con las opciones que había antes de leer Voice.',
        href: 'https://c21c7048.sc-supervisor.pages.dev/admin/emails/cuentas/editar/1',
        commit: '7a8860f0',
      },
      {
        date: '2026-12-17',
        behavior: 'En una pantalla, sin índice: las secciones en dos columnas, entrante y saliente lado a lado.',
        href: 'https://4dad971a.sc-supervisor.pages.dev/admin/emails/cuentas/editar/1',
        commit: '88cd8b88',
      },
      {
        date: '2026-12-16',
        behavior: 'Lo que había en main: los dos editores en una página, con el molde de Agendas (DD-292).',
        href: 'https://23af0aa3.sc-supervisor.pages.dev/admin/emails/cuentas/editar/1',
        commit: 'd5fbba67',
      },
    ],
  },
  {
    id: 'salir-tres-botones',
    tema: 'supervisor',
    title: 'Salir sin guardar, con tres botones',
    version: {
      date: '2026-12-17',
      behavior:
        'Un solo aviso para cualquier salida con cambios: «Guardar y salir», «Seguir editando» y, aparte a la izquierda, «Salir sin guardar».',
      href: 'https://claude-salir-tres-botones.sc-supervisor.pages.dev/admin/horarios/editar/1',
    },
    objective: '¿Se guarda desde el propio aviso al salir de un editor con cambios, en los doce editores?',
    status: 'en-revision',
    statusNote: 'Experimento en la rama claude/salir-tres-botones: el Supervisor de main no lo lleva.',
    live: {
      label: 'claude-salir-tres-botones.sc-supervisor.pages.dev',
      href: 'https://claude-salir-tres-botones.sc-supervisor.pages.dev/admin/horarios/editar/1',
      captura: 'salir-aviso',
    },
    history: [
      {
        date: '2026-12-17',
        behavior: 'Lo de main: «¿Descartar cambios?» al salir, y «¿Guardar los cambios?» solo desde Repositorios y Festivos.',
        href: 'https://sc-supervisor.pages.dev/admin/horarios/editar/1',
      },
    ],
  },
  {
    id: 'enlace-academy',
    tema: 'academy',
    title: 'Cada pantalla, con su lección',
    version: {
      date: '2026-12-23',
      behavior: 'Un «?» junto al nombre de la pantalla abre su lección de la Academy en otra pestaña.',
      href: 'https://claude-enlace-academy.sc-supervisor.pages.dev/admin/grupos',
    },
    objective: '¿Ayuda tener la lección a mano, justo en la pantalla donde surge la duda?',
    status: 'en-revision',
    statusNote: 'Experimento en la rama claude/enlace-academy: el Supervisor de main no lo lleva.',
    live: {
      label: 'claude-enlace-academy.sc-supervisor.pages.dev',
      href: 'https://claude-enlace-academy.sc-supervisor.pages.dev/admin/grupos',
      captura: 'academy-enlace',
    },
    history: [],
  },
];

/* ── LABORATORIOS ───────────────────────────────────────────────────────────────────────────────
 *
 * Un laboratorio no es una exploración. Una exploración son VERSIONES que se comparan abriendo
 * enlaces distintos; un laboratorio es UNA página con su propio conmutador dentro, donde el mismo
 * ojo ve las dos respuestas sin cambiar de pestaña. Por eso aquí no hay historial: la comparación
 * ocurre dentro, y la agenda no se llena de enlaces casi iguales (decisión de producto, 2026-09-22).
 */
export interface Lab {
  readonly id: string;
  readonly tema: LabTema;
  readonly title: string;
  /** La pregunta que se contesta tocando, no leyendo. */
  readonly question: string;
  /** Qué se acciona dentro. Dos o tres, cortos: son pistas, no documentación. */
  readonly controls: readonly string[];
  /** Dónde está el mando, para no buscarlo. */
  readonly where: string;
  readonly href: string;
  /** El dominio que se ve bajo el título. */
  readonly label: string;
  /** Su pantalla (ver `ExplorationLink.captura`). Sin ella, la tarjeta sale con el nombre y sin imagen. */
  readonly captura?: string;
  /** Más de una pantalla, cada una con su captura. Sustituyen a la de `href`. */
  readonly pantallas?: readonly ExplorationLink[];
  /** Abre su tema, a lo grande, por delante de lo decidido. */
  readonly abre?: boolean;
}

export const LABS: readonly Lab[] = [
  {
    /* Página suelta en `public/explorations/ola-grande/`: WebGL2 y JavaScript, sin librerías. */
    id: 'lab-ola-grande',
    tema: 'presentaciones',
    title: 'Ola grande, el juego',
    question: '¿Hasta dónde llega un navegador en 3D, sin motor ni librerías?',
    controls: ['Girar y entrar en el tubo', 'Saltos y mortales'],
    where: 'Las flechas del teclado o, en el móvil, el dedo.',
    href: '/explorations/ola-grande/index.html',
    label: 'sc-doc.pages.dev/explorations/ola-grande',
    captura: 'ola-grande',
  },
  {
    id: 'lab-simulador',
    tema: 'supervisor',
    abre: true,
    title: 'Centralita simulada',
    question: 'Si cambio un horario, un grupo o un agente, ¿qué les pasa al Dashboard y a Conversaciones?',
    controls: ['Velocidad del reloj', 'Ir a un lunes por la tarde o a un sábado', 'Cambiar algo en Administración'],
    where: 'La hora del mundo, arriba a la derecha, junto al avatar.',
    href: 'https://sc-supervisor.pages.dev/dashboard',
    label: 'sc-supervisor.pages.dev/dashboard',
    pantallas: [
      { label: 'Dashboard', href: `${SUPERVISOR}/dashboard`, captura: 'simulador-dashboard' },
      { label: 'Conversaciones', href: `${SUPERVISOR}/conversaciones`, captura: 'simulador-conversaciones' },
    ],
  },
  {
    /* La versión del DS (DD-303): en main con el clon (DD-305). */
    id: 'lab-vui-horarios',
    tema: 'voice-email',
    title: 'Diseñador VUI con horarios',
    question: '¿Cómo entra un horario de Repositorios en un nodo del VUI, y qué pasa si se cambia allí?',
    controls: ['Fase 1 o fase 2', 'Cambiar las horas de un nodo', 'Aplicado en, en Repositorios › Horarios'],
    where: 'Fase 1 y Fase 2, arriba a la derecha del servicio.',
    href: 'https://sc-supervisor.pages.dev/vui-designer/2',
    label: 'sc-supervisor.pages.dev',
    captura: 'vui-designer',
  },
  {
    /* El clon del diseñador de producción (DD-305), en main. */
    id: 'lab-vui-clon',
    tema: 'voice-email',
    title: 'Diseñador VUI como el de hoy, con horarios',
    question: '¿Cómo se ve la fase 1 de horarios en el Diseñador VUI que ya se usa, con su mismo aspecto?',
    controls: ['Condiciones › Horarios de cualquier nodo', 'Editar cualquier pestaña y guardar', 'Clic derecho en un nodo: añadir o eliminar'],
    where: 'Clic en un nodo y, en su panel, Condiciones › Horarios.',
    href: 'https://sc-supervisor.pages.dev/vui',
    label: 'sc-supervisor.pages.dev',
    captura: 'vui-clon',
  },
  {
    id: 'lab-color-atencion',
    tema: 'sistema',
    title: 'Color de atención',
    question: '¿Qué color lleva el botón principal, cómo queda en el resto de la interfaz y qué implica en los tokens?',
    controls: ['Ocho colores', 'Solo el botón o toda la variable', 'Tema'],
    where: 'Los mandos encima de la muestra y de las capturas.',
    href: '/#/color-de-atencion',
    label: 'sc-doc.pages.dev/#/color-de-atencion',
    captura: 'color-atencion',
  },
  {
    id: 'lab-sidebar',
    tema: 'supervisor',
    title: 'Sidebar, el de PrimeNG',
    question: '¿Cómo se comporta el menú lateral en cada modo, y cuál queremos?',
    controls: ['Inset', 'Responsive', 'Drawer o Slim'],
    where: 'La barra de mandos, arriba de la página.',
    href: 'https://sc-supervisor.pages.dev/lab/sidebar',
    label: 'sc-supervisor.pages.dev/lab/sidebar',
    captura: 'lab-sidebar',
  },
  {
    id: 'lab-tabla',
    tema: 'supervisor',
    title: 'Tabla, dentro del Supervisor',
    question: '¿Cómo se ve una tabla real dentro de la app, no aislada en un lienzo?',
    controls: ['Tema', 'Sidebar desplegado', 'Densidad', 'Viewport'],
    where: 'El botón flotante, abajo a la derecha.',
    href: 'https://sc-supervisor.pages.dev/lab/tabla',
    label: 'sc-supervisor.pages.dev/lab/tabla',
    captura: 'lab-tabla',
  },
];

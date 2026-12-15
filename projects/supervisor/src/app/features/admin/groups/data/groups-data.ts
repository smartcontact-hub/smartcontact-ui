export type GroupPriority = 'Baja' | 'Media' | 'Alta' | 'Máxima';
export type GroupChannel = 'phone' | 'chat' | 'whatsapp' | 'email';

export const GROUP_PRIORITIES: readonly GroupPriority[] = ['Baja', 'Media', 'Alta', 'Máxima'];
export const GROUP_CHANNELS: readonly GroupChannel[] = ['phone', 'chat', 'whatsapp', 'email'];

/** Los números asignados a la cuenta con call blending: los únicos que un grupo puede enseñar a sus clientes como
 *  teléfono saliente, que con Teléfono es obligatorio (DD-142). En la demo, los de los grupos de ejemplo. */
export const OUTBOUND_NUMBERS: readonly string[] = ['917945449', '918371548'];

export const PRIORITY_LABEL_KEYS: Readonly<Record<GroupPriority, string>> = {
  Baja: 'groups.priority.low',
  Media: 'groups.priority.medium',
  Alta: 'groups.priority.high',
  Máxima: 'groups.priority.max',
};

export const CHANNEL_LABEL_KEYS: Readonly<Record<GroupChannel, string>> = {
  phone: 'groups.channel.phone',
  chat: 'groups.channel.chat',
  whatsapp: 'groups.channel.whatsapp',
  email: 'groups.channel.email',
};

/** El nombre de cada número de salida, el del campo real en Distribución y colas («Teléfono saliente»,
 *  «Número WhatsApp»): el genérico del canal («Teléfono», «WhatsApp») no es el que lee quien llega ahí. */
export const OUTBOUND_LABEL_KEYS: Readonly<Record<'phone' | 'whatsapp', string>> = {
  phone: 'groups.form.fields.phone',
  whatsapp: 'groups.form.advanced.whatsapp_number',
};

/** Por dónde atiende un agente en un grupo: Teléfono, Chat (Web Chat y WhatsApp juntos) o Email, como en el AED en
 *  vivo (DD-147). El grupo ofrece sus cuatro canales; el enlace de cada agente guarda familias. */
export type ChannelFamily = 'phone' | 'chat' | 'email';
export const CHANNEL_FAMILIES: readonly ChannelFamily[] = ['phone', 'chat', 'email'];
export const FAMILY_LABEL_KEYS: Readonly<Record<ChannelFamily, string>> = {
  phone: 'groups.channel.phone',
  chat: 'groups.channel.chat_family',
  email: 'groups.channel.email',
};

/** El orden de la columna Canales en los listados: por cuántos tiene, y a igual número, por cuáles, en el orden de
 *  `order` (el de los iconos de la celda). Devuelve el ascendente: de menos canales a más. */
export function compareChannels<C extends string>(a: readonly C[], b: readonly C[], order: readonly C[]): number {
  if (a.length !== b.length) return a.length - b.length;
  const key = (channels: readonly C[]) => order.map((c) => (channels.includes(c) ? '0' : '1')).join('');
  return key(a).localeCompare(key(b));
}

/* Las de SISMAC-1975 en COA (decisión de producto, 2026-09-16: las estrategias siguen al COA): quita Aleatoria y Lineal, y
 * añade Niveles y Ring All. «Agente exclusivo» se queda: el COA no la quita, y el manual de Voice (p. 12) y el Figma de
 * la migración la traen. Skills salió en la revisión de grupos del equipo (2026-10-06): las skills de cada agente no
 * existen, y una opción apagada con su motivo solo enseña lo que no hay. */
export const PHONE_STRATEGIES: readonly string[] = [
  'Balanceada',
  'Menos conversaciones atendidas',
  'Más tiempo inactivo',
  'Niveles',
  'Ring All',
  'Agente exclusivo',
];

/** Las que sirven de valor por defecto en Contact Center › Grupos: las que no piden nada más en cada grupo. Niveles,
 *  Ring All, Skills y Agente exclusivo necesitan niveles, un número de agentes, skills o el IVR (SISMAC-1975). */
export const DEFAULT_STRATEGY_OPTIONS: readonly string[] = ['Balanceada', 'Menos conversaciones atendidas', 'Más tiempo inactivo'];

/** Qué hace cada estrategia de teléfono, en una línea (DD-133): sale del manual de usuario de Voice, que describe
 *  seis; Skills sale apagada con su motivo y no lleva ayuda. La usan el campo de Distribución y colas y el
 *  selector rápido del resumen (DD-146): la misma frase en los dos sitios. */
export const PHONE_STRATEGY_HELP_KEYS: Readonly<Record<string, string>> = {
  Balanceada: 'groups.form.strategy_help.balanced',
  'Menos conversaciones atendidas': 'groups.form.strategy_help.fewest_conversations',
  'Más tiempo inactivo': 'groups.form.strategy_help.longest_idle',
  Niveles: 'groups.form.strategy_help.levels',
  'Ring All': 'groups.form.strategy_help.ring_all',
  'Agente exclusivo': 'groups.form.strategy_help.exclusive',
};

/** Desempata entre agentes del mismo nivel. No puede ser Niveles (manual de Voice, p. 12). */
export const SUB_STRATEGIES: readonly string[] = ['Balanceada', 'Más tiempo inactivo', 'Menos conversaciones atendidas'];

/** Ring All suena a la vez en 2 a 10 agentes; por defecto 2 (SISMAC-1975). */
export const RING_ALL_OPTIONS: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Lo que Ring All deja a cualquiera: dos a la vez. De tres en adelante lo activa el administrador (revisión del
 *  2026-10-15), y esta demo no lo tiene activado. */
export const RING_ALL_ALLOWED_MAX = 2;

/** Sin nivel: el «—» del desplegable, que se guarda como 11 y recibe después del nivel 10, como en Voice (DD-276). */
export const NO_LEVEL = 11;

/** Niveles de reparto por familia: enteros de 1 a 10 y, al final, «—» (`NO_LEVEL`). */
export const LEVEL_OPTIONS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, NO_LEVEL];

/* ── Anuncios y avanzado: los campos del grupo en el manual de Voice (p. 10 y 13-14) ── */

/** Tamaño de cola: un máximo fijo, o tantas conversaciones por agente conectado. */
export type QueueSizeType = 'fixed' | 'per_agent';
/** De dónde sale una locución: ninguna, texto a voz o un archivo .wav. */
export type AudioSource = 'none' | 'tts' | 'file';
export type CardOpening = 'new_window' | 'embedded';

/** Las voces sintéticas, con el nombre y el idioma con que las lista Voice. */
export const VOICE_OPTIONS: readonly string[] = [
  'Jorge (masculino, Español)',
  'Monica (femenino, Español)',
  'Thomas (masculino, Francés)',
  'Audrey (femenino, Francés)',
  'Ethan (masculino, Inglés)',
  'Allison (femenino, Inglés)',
];

/** Cómo se llamaban las cuatro voces de antes: lo guardado con ellas se lee con la voz de su idioma. */
const LEGACY_VOICES: Readonly<Record<string, string>> = {
  'Femenina, español': 'Monica (femenino, Español)',
  'Masculina, español': 'Jorge (masculino, Español)',
  'Femenina, inglés': 'Allison (femenino, Inglés)',
  'Masculina, inglés': 'Ethan (masculino, Inglés)',
};
/** El punto medio de antes (DD-183) se lee como la coma de ahora. */
export function voiceOf(stored: string): string {
  const sinPuntoMedio = stored.replace(' \u00b7 ', ', ');
  return LEGACY_VOICES[sinPuntoMedio] ?? sinPuntoMedio;
}

/** Un anuncio periódico: su .wav y cada cuánto suena. Postventa, 2026-09-18: «posibilidad de meter más de uno». */
export interface PeriodicAnnouncement {
  readonly file: string;
  readonly everySec: number;
}

/** Un audio guardado: su nombre y su tamaño, lo que enseña la fila del uploader de primeng.dev (revisión del
 *  2026-10-15). Admite .wav y .mp3 (desarrollo lo confirmó el mismo día). */
export interface AudioFile {
  readonly name: string;
  /** En bytes. */
  readonly size: number;
}

/** Lo guardado antes del 2026-10-15 era solo el nombre: se lee con tamaño 0. */
export function audioFileOf(stored: AudioFile | string | null | undefined): AudioFile | null {
  if (!stored) return null;
  return typeof stored === 'string' ? { name: stored, size: 0 } : stored;
}

export interface GroupAnnouncements {
  /** El audio; null = la música por defecto. La misma música sirve para espera y transferencia
   *  (postventa, 2026-09-18: «debería de ser la misma»), así que es un solo campo. */
  readonly holdMusicFile: AudioFile | null;
  readonly queueIdSource: AudioSource;
  readonly queueIdFile: AudioFile | null;
  /** Lo que lee la voz cuando la fuente es «Texto a voz». */
  readonly queueIdText: string;
  readonly nextInLineSource: AudioSource;
  readonly nextInLineFile: AudioFile | null;
  readonly nextInLineText: string;
  readonly voice: string;
  readonly periodicAnnouncements: readonly PeriodicAnnouncement[];
  /** «Audio saliente»: lo que suena en las llamadas que hace el grupo (el aviso legal que el agente pone al cliente).
   *  Solo lo ve quien lo tiene habilitado en backoffice (revisión del 2026-10-15). */
  readonly outboundAudioFile: AudioFile | null;
  /** «Anuncio periódico»: un audio que se repite durante la espera, cada «Frecuencia de anuncio» segundos (DD-275). */
  readonly periodicFile: AudioFile | null;
  readonly announceFrequencySec: number;
  readonly announceAvgWait: boolean;
  readonly avgWaitSec: number;
  readonly announcePosition: boolean;
  readonly announceWaitToAgent: boolean;
}

export interface GroupAdvanced {
  readonly queueSizeType: QueueSizeType;
  readonly queueSize: number;
  readonly transferSec: number;
  readonly maxQueueWaitSec: number;
  /** Tiempo administrativo entre llamadas (solo teléfono). */
  readonly wrapUpSec: number;
  /** Tiempo para medir el % de servicio. */
  readonly serviceLevelSec: number;
  /** Desbordar llamadas al siguiente nodo si no hay agentes activos (solo teléfono). */
  readonly overflowWhenNoAgents: boolean;
  /** «Desbordar sesión» del Figma de la migración («Redirige sesiones activas al superar el límite de…»). Sin pantalla
   *  desde DD-141: era de Chat, y lo cubre «Caducar sesión». Se sigue leyendo y guardando tal cual, para
   *  no perder lo que alguien guardó. */
  readonly overflowSession: boolean;
  readonly cardOpening: CardOpening;
  readonly cardUrl: string;
  readonly cardHeight: number;
  /**
   * Número al que llegan los mensajes de WhatsApp de este grupo.
   *
   * Desde la visión de producto de grupos (2026-09-25) WhatsApp es un SUBCANAL de Chat, con Web Chat:
   * comparten estrategia y cola, y el número se pide en el bloque de Chat en cuanto el grupo tiene
   * WhatsApp, con o sin Web Chat. (Hasta el 2026-09-26 solo se pintaba con Web Chat marcado, y un grupo
   * con WhatsApp y sin Web Chat se quedaba sin sitio donde ponerlo: medido el 2026-09-21.)
   *
   * **Sigue abierto con desarrollo, y es de modelo, no de pantalla:** la tabla de agentes da WhatsApp y
   * Web Chat POR SEPARADO a cada agente, pero en el AED en vivo el permiso del agente solo tiene
   * Tlf / Chat / Email (quien atiende Chat atiende los dos). ¿El backend nuevo tendrá un permiso de
   * WhatsApp propio por (agente, grupo), o WhatsApp es un ajuste dentro de Chat como en Voice?
   */
  readonly whatsappNumber: string;
  /** Al cerrar la conversación de chat, pedir al cliente que valore la atención. */
  readonly chatRatingEnabled: boolean;
  /** Webs donde se puede insertar el script del widget de chat (`chatScript`). Vacío = cualquiera. */
  readonly allowedDomains: readonly string[];
}

/** Los anuncios de fábrica. Un grupo nuevo nace con la voz guardada en Contact Center › Grupos (`GroupDefaultsStore`),
 *  que arranca con esta. */
export const DEFAULT_ANNOUNCEMENTS: GroupAnnouncements = {
  holdMusicFile: null,
  queueIdSource: 'none',
  queueIdFile: null,
  queueIdText: '',
  nextInLineSource: 'none',
  nextInLineFile: null,
  nextInLineText: '',
  voice: 'Monica (femenino, Español)',
  periodicAnnouncements: [],
  outboundAudioFile: null,
  periodicFile: null,
  announceFrequencySec: 20,
  announceAvgWait: false,
  avgWaitSec: 60,
  announcePosition: false,
  announceWaitToAgent: false,
};

/** Lo que no guardó un grupo de EJEMPLO: `resolveGroup` rellena con esto los 14 del seed. Un grupo NUEVO nace con
 *  lo de Contact Center › Grupos (`GroupDefaultsStore`), y de fábrica con `NEW_GROUP_ADVANCED` (DD-135). */
export const DEFAULT_ADVANCED: GroupAdvanced = {
  queueSizeType: 'fixed',
  queueSize: 50,
  transferSec: 30,
  maxQueueWaitSec: 120,
  wrapUpSec: 5,
  serviceLevelSec: 20,
  overflowWhenNoAgents: false,
  overflowSession: false,
  cardOpening: 'embedded',
  cardUrl: '',
  cardHeight: 400,
  whatsappNumber: '',
  chatRatingEnabled: false,
  allowedDomains: [],
};

export const CHAT_STRATEGIES: readonly string[] = [
  'Menos conversaciones atendidas',
  'Balanceada',
  'Niveles',
];

/** Contact Center no fija niveles por agente; dentro de un nivel tampoco se anidan niveles. */
export const DEFAULT_CHAT_STRATEGY_OPTIONS = CHAT_STRATEGIES.filter((strategy) => strategy !== 'Niveles');
export const CHAT_SUB_STRATEGIES = DEFAULT_CHAT_STRATEGY_OPTIONS;

/** Con la que reparte un grupo de ejemplo con Chat que no ha elegido otra. Uno nuevo nace con la de Contact Center. */
export const DEFAULT_CHAT_STRATEGY = CHAT_STRATEGIES[0]!;

/** Email reparte con las seis de Voice, como Teléfono (revisión del 2026-10-15, calcado de la ficha de grupo de Voice):
 *  Niveles lleva el nivel de cada agente para Email y su «Dentro de cada nivel»; Ring All, sin cifra, como allí. Nace
 *  con la que Voice trae marcada, «Agente con menos llamadas atendidas». */
export const EMAIL_STRATEGIES: readonly string[] = PHONE_STRATEGIES;
export const DEFAULT_EMAIL_STRATEGY = 'Menos conversaciones atendidas';

/** Las estrategias que cambiaron de nombre, con el de ahora: reparten conversaciones, no llamadas ni chats (DD-141). Y las
 *  que salieron en la revisión de grupos del 2026-10-06 (Rotativa no existe en Voice; Skills, sin skills por agente), con
 *  la que las sustituye: lo guardado con ellas no abre el campo en blanco. */
const RENAMED_STRATEGIES: Readonly<Record<string, string>> = {
  'Menos llamadas atendidas': 'Menos conversaciones atendidas',
  'Menos chats activos': 'Menos conversaciones atendidas',
  'Menos conversaciones activas': 'Menos conversaciones atendidas',
  'Rotativa (por turnos)': 'Menos conversaciones atendidas',
  Skills: 'Balanceada',
};

/** El nombre de ahora de una estrategia guardada. El nombre ES el valor que se guarda: lo guardado con el de antes se
 *  lee con el de ahora (en `GroupsStore` y en `GroupDefaultsStore`), sin subir la versión de ningún almacén. */
export function currentStrategyName(name: string): string {
  return RENAMED_STRATEGIES[name] ?? name;
}

/** Un grupo guardado, con sus tres estrategias por su nombre de ahora; el mismo objeto si no había nada que cambiar. */
export function groupWithCurrentStrategies(group: Group): Group {
  const strategy = currentStrategyName(group.strategy);
  const subStrategy = group.subStrategy === undefined ? undefined : currentStrategyName(group.subStrategy);
  const chatSubStrategy = group.chatSubStrategy === undefined ? undefined : currentStrategyName(group.chatSubStrategy);
  const chatStrategy = group.chatStrategy === undefined ? undefined : currentStrategyName(group.chatStrategy);
  if (strategy === group.strategy && subStrategy === group.subStrategy && chatStrategy === group.chatStrategy && chatSubStrategy === group.chatSubStrategy) return group;
  return {
    ...group,
    strategy,
    ...(subStrategy === undefined ? {} : { subStrategy }),
    ...(chatStrategy === undefined ? {} : { chatStrategy }),
    ...(chatSubStrategy === undefined ? {} : { chatSubStrategy }),
  };
}

/** Con lo que nace un grupo nuevo mientras nadie cambie Contact Center › Grupos: los parámetros por defecto del
 *  documento de producto de usuarios y grupos (DD-135). Transferencia 10 s, espera en cola 15 s, % de servicio 60 s,
 *  tiempo administrativo casi nulo y desbordar si todos los agentes están inactivos. «Desbordar sesión» se queda
 *  apagado, y sin pantalla desde DD-141. */
export const NEW_GROUP_ADVANCED: GroupAdvanced = {
  ...DEFAULT_ADVANCED,
  transferSec: 10,
  maxQueueWaitSec: 15,
  serviceLevelSec: 60,
  wrapUpSec: 5,
  overflowWhenNoAgents: true,
};

/* ── Por canal: la cola, los tiempos y lo propio de Chat (visión de producto de grupos, 2026-09-25) ──
 *
 * «Dentro de cada canal, distribución y colas»: Teléfono y Chat tienen cada uno su cola y sus tiempos.
 * Hasta el 2026-09-26 había UN juego para todo el grupo, en `GroupAdvanced`. El cambio es ADITIVO: los
 * campos nuevos son opcionales y, mientras un grupo no guarde los suyos, se leen del juego de antes
 * (`resolveGroup`). Los stores del repo no migran —subir su versión borra lo guardado y re-siembra—, así
 * que esta es la vía que no pierde nada de lo que alguien haya creado en la demo. */

/** La cola y los tiempos de UN canal. Mismos nombres que en `GroupAdvanced`, de donde salen al leer. */
export interface ChannelQueue {
  readonly queueSizeType: QueueSizeType;
  readonly queueSize: number;
  readonly maxQueueWaitSec: number;
  /** Tiempo para medir el % de servicio. */
  readonly serviceLevelSec: number;
  readonly transferSec: number;
}

/**
 * Catálogo de D3, el de SISMAC-4058: 5 a 30 s de cinco en cinco, y 1, 2, 3, 4, 5, 10, 15 y 30 min (el 1,5 min se fue el
 * 2026-10-20). Los valores guardados fuera de él siguen siendo legibles, sin migrarlos, en su sitio de la lista. La
 * inactividad de chat ya no tiene catálogo: sus minutos se escriben, en la ficha y en Contact Center (DD-184 §3).
 */
export const GROUP_TIME_SECONDS = [5, 10, 15, 20, 25, 30, 60, 120, 180, 240, 300, 600, 900, 1800] as const;

/** Los números de WhatsApp de la cuenta, de los que se elige el del grupo. */
export const WHATSAPP_NUMBERS: readonly string[] = ['+34 900 100 200', '+34 900 100 201'];

export function groupDurationOptions(current: number, locale: string): readonly { label: string; value: number }[] {
  const catalog: readonly number[] = GROUP_TIME_SECONDS;
  const values = catalog.includes(current) ? catalog : [...catalog, current].sort((a, b) => a - b);
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 10 });
  return values.map(value => ({ value, label: value >= 60 && value % 30 === 0
    ? `${format.format(value / 60)} min` : `${format.format(value)} s` }));
}

/** Las colas cuentan conversaciones enteras; solo Variable limita la cifra a diez. */
/** «Frecuencia de anuncio»: un entero desde 1, como en la app (DD-275). Un grupo guardado sin ella vale. */
export function validAnnounceFrequency(announcements: { readonly announceFrequencySec?: number } | undefined): boolean {
  const n = announcements?.announceFrequencySec;
  return n === undefined || (Number.isInteger(n) && n >= 1);
}

/** Fija: un entero mayor que cero. Variable: de 1 a 10 por agente, con un decimal como mucho (2,5), como en la app
 *  (DD-275). */
export function validQueueSize(queue: ChannelQueue): boolean {
  const n = queue.queueSize;
  if (queue.queueSizeType === 'fixed') return Number.isInteger(n) && n >= 1;
  return Number.isFinite(n) && n >= 1 && n <= 10 && Math.abs(n * 10 - Math.round(n * 10)) < 1e-9;
}

/** `1000000` → `1.000.000`: la cifra de la cola Fija, en la frase que la lee, con los miles con punto. */
export function formatQueueCount(n: number): string {
  return Number.isFinite(n) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(n);
}

/** Los subcanales de Chat. `chat` es Web Chat. */
export type ChatSubchannel = 'chat' | 'whatsapp';

/** Lo que se le escribe al cliente de chat (manual de Voice): el mensaje inicial y el final, y los dos que dependen del
 *  horario de atención, que solo se envían si hay uno. Vacío = no se envía nada. */
export interface ChatQueueMessages {
  readonly initial: string;
  readonly final: string;
  /** Al escribir fuera del horario de atención. */
  readonly outOfSchedule: string;
  /** El día no laborable: el que el horario no cubre. */
  readonly nonWorkingDay: string;
}

/** Lo propio de Chat: cerrar por inactividad (visible, no en un «avanzado») y los mensajes de cola de cada
 *  subcanal, que se escriben por separado porque Web Chat y WhatsApp no hablan igual. */
export interface ChatSettings {
  /** Horarios de atención por subcanal; ausente o null = siempre. No son las agendas de Group.schedules. */
  readonly attendanceScheduleIds?: Readonly<Partial<Record<ChatSubchannel, number | null>>>;
  readonly closeOnInactivity: boolean;
  readonly inactivityMinutes: number;
  readonly queueMessages: Readonly<Record<ChatSubchannel, ChatQueueMessages>>;
}

export const EMPTY_CHAT_MESSAGES: ChatQueueMessages = { initial: '', final: '', outOfSchedule: '', nonWorkingDay: '' };

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  closeOnInactivity: false,
  inactivityMinutes: 10,
  queueMessages: { chat: EMPTY_CHAT_MESSAGES, whatsapp: EMPTY_CHAT_MESSAGES },
};

/** La cola de un canal, tal como la dejaba el juego único de antes. */
export function queueFrom(advanced: GroupAdvanced): ChannelQueue {
  const { queueSizeType, queueSize, maxQueueWaitSec, serviceLevelSec, transferSec } = advanced;
  return { queueSizeType, queueSize, maxQueueWaitSec, serviceLevelSec, transferSec };
}

/* ── La tipificación del grupo (revisión de tipificaciones del 2026-10-09) ──
 *
 * Lo que el grupo pide al agente al acabar cada conversación: un comentario, clasificarla con UNA tipificación, o las
 * dos cosas, y en cuáles (todas, solo las entrantes o solo las salientes). Es del grupo y no de la tipificación, que
 * se queda en su árbol: la misma tipificación sirve a un grupo para las entrantes y a otro para todas. Hasta ese día
 * la tipificación llevaba su dirección, su comentario y sus grupos por canal, y un grupo podía tener varias (DD-173). */

/** En qué conversaciones se clasifica: todas, solo las entrantes o solo las salientes. */
export type WrapUpScope = 'all' | 'inbound' | 'outbound';
export const WRAP_UP_SCOPES: readonly WrapUpScope[] = ['all', 'inbound', 'outbound'];

export interface GroupWrapUp {
  /** «Permitir comentarios»: el agente puede dejar una nota al acabar. */
  readonly comments: boolean;
  /** «Clasificar llamadas»: el agente elige del árbol de `typificationId`. */
  readonly classify: boolean;
  readonly typificationId: number | null;
  readonly scope: WrapUpScope;
}

export const DEFAULT_WRAP_UP: GroupWrapUp = { comments: false, classify: false, typificationId: null, scope: 'all' };

/** La de los grupos de EJEMPLO, por id: la que llevaban las tipificaciones de la semilla hasta el 2026-10-09, una por
 *  grupo (la de entrantes, si tenía dos). */
const SEED_WRAP_UP: Readonly<Record<number, GroupWrapUp>> = {
  2: { comments: true, classify: true, typificationId: 1, scope: 'inbound' },
  3: { comments: true, classify: true, typificationId: 2, scope: 'outbound' },
  4: { comments: true, classify: true, typificationId: 2, scope: 'outbound' },
  9: { comments: true, classify: true, typificationId: 1, scope: 'inbound' },
  10: { comments: true, classify: true, typificationId: 3, scope: 'all' },
  11: { comments: true, classify: true, typificationId: 1, scope: 'all' },
  12: { comments: true, classify: true, typificationId: 1, scope: 'all' },
  13: { comments: true, classify: true, typificationId: 3, scope: 'all' },
  14: { comments: true, classify: true, typificationId: 2, scope: 'outbound' },
};

/** Un grupo con TODO resuelto: lo que guardó, y lo que no, de su juego de antes o de fábrica. */
export interface ResolvedGroup extends Group {
  readonly announcements: GroupAnnouncements;
  readonly advanced: GroupAdvanced;
  readonly phoneQueue: ChannelQueue;
  readonly chatQueue: ChannelQueue;
  readonly emailQueue: ChannelQueue;
  readonly chat: ChatSettings;
  readonly wrapUp: GroupWrapUp;
}

/**
 * LA ÚNICA VÍA DE LECTURA de un grupo guardado: lo nuevo, si no lo de antes, si no el valor de fábrica.
 * Cada objeto anidado se completa campo a campo, así que un grupo guardado ayer (sin colas por canal ni
 * ajustes de chat) abre con las colas que tenía, y uno de mañana con un campo más no pierde los demás.
 */
export function resolveGroup(group: Group): ResolvedGroup {
  const advanced: GroupAdvanced = { ...DEFAULT_ADVANCED, ...group.advanced };
  const legacyQueue = queueFrom(advanced);
  const messages = group.chat?.queueMessages;
  const announcements = { ...DEFAULT_ANNOUNCEMENTS, ...group.announcements };
  return {
    ...group,
    announcements: { ...announcements, voice: voiceOf(announcements.voice) },
    advanced,
    phoneQueue: { ...legacyQueue, ...group.phoneQueue },
    chatQueue: { ...legacyQueue, ...group.chatQueue },
    emailQueue: { ...legacyQueue, ...group.emailQueue },
    wrapUp: { ...DEFAULT_WRAP_UP, ...(group.wrapUp ?? SEED_WRAP_UP[group.id]) },
    chat: {
      ...DEFAULT_CHAT_SETTINGS,
      ...group.chat,
      queueMessages: {
        chat: { ...EMPTY_CHAT_MESSAGES, ...messages?.chat },
        whatsapp: { ...EMPTY_CHAT_MESSAGES, ...messages?.whatsapp },
      },
    },
  };
}

/**
 * La estrategia con la que reparte cada familia de canales que el grupo OFRECE; `null` si no la ofrece.
 * Una sola lectura para el listado (celda, orden, búsqueda, lote y exportación): un grupo sin Teléfono
 * guarda una estrategia de teléfono que no se aplica, y uno con Chat que no guardó la suya reparte con
 * la primera del catálogo, que es con la que abre su ficha.
 */
export function phoneStrategyOf(group: Pick<Group, 'channels' | 'strategy'>): string | null {
  return group.channels.includes('phone') ? group.strategy : null;
}

export function chatStrategyOf(group: Pick<Group, 'channels' | 'chatStrategy'>): string | null {
  const hasChat = group.channels.includes('chat') || group.channels.includes('whatsapp');
  return hasChat ? (group.chatStrategy ?? DEFAULT_CHAT_STRATEGY) : null;
}

/** Orden de la prioridad: de Baja a Máxima, no alfabético (Alta < Baja < Máxima < Media). */
export function priorityRank(priority: GroupPriority): number {
  return GROUP_PRIORITIES.indexOf(priority);
}

export interface Group {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly phone: string;
  readonly priority: GroupPriority;
  readonly channels: readonly GroupChannel[];
  readonly strategy: string;
  readonly chatStrategy?: string;
  /** Con la que reparte Email. Sin ella, `DEFAULT_EMAIL_STRATEGY`. */
  readonly emailStrategy?: string;
  /** «Dentro de cada nivel» de Email, si reparte por Niveles. */
  readonly emailSubStrategy?: string;
  readonly labels?: readonly number[];
  /** Plantillas del grupo: la ficha ya no las asigna (solo a agentes, DD-239); se conservan al guardar por si vuelve. */
  readonly templates?: readonly number[];
  readonly subStrategy?: string;
  readonly chatSubStrategy?: string;
  readonly ringAllAgents?: number;
  readonly services?: readonly string[];
  /** De antes de las tipificaciones con su árbol (DD-173): ya no se lee. Lo de ahora va en `wrapUp`. */
  readonly typification?: string;
  /** Comentario y clasificación al acabar cada conversación. Sin ella, la de su semilla o ninguna (`resolveGroup`). */
  readonly wrapUp?: GroupWrapUp;
  readonly announcements?: GroupAnnouncements;
  readonly advanced?: GroupAdvanced;
  /** La cola y los tiempos de Teléfono. Sin ella, los de `advanced` (se lee con `resolveGroup`). */
  readonly phoneQueue?: ChannelQueue;
  /** La cola y los tiempos de Chat (Web Chat y WhatsApp). Sin ella, los de `advanced`. */
  readonly chatQueue?: ChannelQueue;
  /** La cola y los tiempos de Email, como en Voice. Sin ella, los de `advanced`. */
  readonly emailQueue?: ChannelQueue;
  readonly chat?: ChatSettings;
  /** Agendas del grupo: como `templates`, ya no se asignan desde la ficha (DD-239) y se conservan al guardar. */
  readonly schedules?: readonly number[];
  /** Draft flag — set on duplicated entities until the user saves (DD#294 in the React prototype). */
}

export const GROUPS_SEED: readonly Group[] = [
  {
    id: 1,
    code: '20001',
    name: 'ACD Demo C2CB',
    phone: '918371548',
    priority: 'Media',
    channels: ['phone'],
    strategy: 'Balanceada',
    labels: [1, 5],
    templates: [1, 3, 6],
    services: ['Atención general', 'Soporte técnico'],
    schedules: [1, 2],
  },
  {
    id: 2,
    code: '20002',
    name: 'ACD demo cuscare',
    phone: '918371548',
    priority: 'Baja',
    channels: ['phone', 'email'],
    strategy: 'Balanceada',
    services: ['Atención general'],
  },
  {
    id: 3,
    code: '20003',
    name: 'ACD outbound',
    phone: '918371548',
    priority: 'Baja',
    typification: 'Consulta',
    channels: ['phone'],
    strategy: 'Balanceada',
    services: ['Campañas salientes'],
    schedules: [1],
  },
  {
    id: 4,
    code: '20004',
    name: 'Campaigns',
    phone: '917945449',
    priority: 'Baja',
    channels: ['phone'],
    strategy: 'Más tiempo inactivo',
    services: ['Campañas salientes', 'Telemarketing VUI'],
  },
  {
    id: 5,
    code: '20005',
    name: 'Exclusivo',
    phone: '918371548',
    priority: 'Máxima',
    channels: ['phone'],
    strategy: 'Agente exclusivo',
    services: ['VIP Empresas'],
    schedules: [6],
  },
  {
    id: 6,
    code: '20006',
    name: 'Grupo de prueba 1',
    phone: '917945449',
    priority: 'Baja',
    channels: ['phone'],
    strategy: 'Balanceada',
  },
  {
    id: 7,
    code: '20007',
    name: 'Grupo de prueba 2',
    phone: '917945449',
    priority: 'Baja',
    channels: ['phone'],
    strategy: 'Ring All',
    ringAllAgents: 2,
  },
  {
    id: 8,
    code: '20008',
    name: 'Grupo demo',
    phone: '917945449',
    priority: 'Baja',
    typification: 'Consulta',
    channels: ['phone'],
    strategy: 'Balanceada',
    services: ['Demo interno'],
  },
  {
    id: 9,
    code: '20009',
    name: 'Grupo pedidos',
    phone: '917945449',
    priority: 'Baja',
    typification: 'Consulta',
    channels: ['phone'],
    strategy: 'Niveles',
    subStrategy: 'Balanceada',
    services: ['Pedidos online', 'Seguimiento envíos'],
    schedules: [1, 4, 5],
  },
  {
    id: 10,
    code: '20010',
    name: 'Nodo AED 1',
    phone: '917945449',
    priority: 'Baja',
    channels: ['phone', 'chat'],
    strategy: 'Balanceada',
    chatStrategy: 'Menos conversaciones atendidas',
    services: ['Atención general', 'Soporte técnico', 'Consultas facturación'],
  },
  {
    id: 11,
    code: '20011',
    name: 'Online Support',
    phone: '918371548',
    priority: 'Máxima',
    channels: ['phone', 'chat', 'whatsapp', 'email'],
    strategy: 'Balanceada',
    chatStrategy: 'Menos conversaciones atendidas',
    labels: [3, 6],
    templates: [1, 2, 3, 4, 5, 11],
    services: ['Soporte técnico', 'Soporte web'],
    schedules: [1, 2, 3],
    // Con WhatsApp el número es obligatorio (DD-222): los grupos de ejemplo ya lo llevan.
    advanced: { ...DEFAULT_ADVANCED, whatsappNumber: WHATSAPP_NUMBERS[0] ?? '' },
  },
  {
    id: 12,
    code: '20012',
    name: 'Reclamaciones',
    phone: '918371548',
    priority: 'Alta',
    typification: 'Consulta',
    channels: ['phone', 'chat', 'whatsapp'],
    strategy: 'Balanceada',
    chatStrategy: 'Menos conversaciones atendidas',
    labels: [4, 10],
    templates: [7, 8, 10],
    services: ['Reclamaciones', 'Atención general'],
    schedules: [1, 2],
    // Con WhatsApp el número es obligatorio (DD-222): los grupos de ejemplo ya lo llevan.
    advanced: { ...DEFAULT_ADVANCED, whatsappNumber: WHATSAPP_NUMBERS[0] ?? '' },
    // Atiende Web Chat y WhatsApp con el horario «Postventa» (DD-252): la demo enseña la conexión, y sus dos mensajes.
    chat: {
      ...DEFAULT_CHAT_SETTINGS,
      attendanceScheduleIds: { chat: 9, whatsapp: 9 },
      queueMessages: {
        chat: { ...EMPTY_CHAT_MESSAGES, outOfSchedule: 'Ahora estamos fuera de horario. Te respondemos en cuanto abramos.', nonWorkingDay: 'Hoy no atendemos. Te respondemos el próximo día laborable.' },
        whatsapp: { ...EMPTY_CHAT_MESSAGES, outOfSchedule: 'Ahora estamos fuera de horario. Te respondemos en cuanto abramos.', nonWorkingDay: 'Hoy no atendemos. Te respondemos el próximo día laborable.' },
      },
    },
  },
  {
    id: 13,
    code: '20013',
    name: 'Soporte Taller',
    phone: '917945449',
    priority: 'Máxima',
    channels: ['phone', 'chat', 'whatsapp'],
    strategy: 'Más tiempo inactivo',
    chatStrategy: 'Menos conversaciones atendidas',
    services: ['Soporte taller', 'Averías'],
    // Con WhatsApp el número es obligatorio (DD-222): los grupos de ejemplo ya lo llevan.
    advanced: { ...DEFAULT_ADVANCED, whatsappNumber: WHATSAPP_NUMBERS[0] ?? '' },
  },
  {
    id: 14,
    code: '20014',
    name: 'Telemarketing',
    phone: '918371548',
    priority: 'Baja',
    channels: ['phone'],
    strategy: 'Balanceada',
    services: ['Telemarketing VUI'],
  },
];

/** Lo que Contact Center › Grupos fija para los grupos nuevos (DD-135). Mismos campos y mismas palabras que la ficha
 *  de grupo: la réplica de la maqueta tenía sus propias listas (códecs como «voz», FIFO/LIFO, «Urgente») que no
 *  casaban con nada. */
export interface GroupDefaults {
  /** La de Teléfono. */
  readonly strategy: string;
  readonly priority: GroupPriority;
  readonly voice: string;
  readonly advanced: GroupAdvanced;
  /* Por canal, como la ficha desde el 2026-09-26 (visión de producto de grupos, 2026-09-25). Lo guardado antes no
   * los trae: `GroupDefaultsStore` los resuelve al leer, con la cola única de antes en las dos colas. */
  readonly chatStrategy: string;
  readonly phoneQueue: ChannelQueue;
  readonly chatQueue: ChannelQueue;
  readonly chat: Pick<ChatSettings, 'closeOnInactivity' | 'inactivityMinutes'>;
}

/** Prioridad baja y estrategia balanceada en los dos canales, como pide el documento de producto de usuarios y grupos. */
export const FACTORY_GROUP_DEFAULTS: GroupDefaults = {
  strategy: 'Balanceada',
  priority: 'Baja',
  voice: DEFAULT_ANNOUNCEMENTS.voice,
  advanced: NEW_GROUP_ADVANCED,
  chatStrategy: 'Balanceada',
  phoneQueue: queueFrom(NEW_GROUP_ADVANCED),
  chatQueue: queueFrom(NEW_GROUP_ADVANCED),
  /* Cerrar por inactividad, a los 5 minutos si se enciende (DD-141). Las semillas guardan los 10 de
   * `DEFAULT_CHAT_SETTINGS`: es lo que ya tenían, y un grupo de ejemplo no cambia al abrirlo. */
  chat: {
    closeOnInactivity: DEFAULT_CHAT_SETTINGS.closeOnInactivity,
    inactivityMinutes: 5,
  },
};

/**
 * Duplicado (revisión de producto del 2026-10-20, DD-217): TODO lo del original, canales, ajustes y teléfono saliente
 * incluidos, salvo lo que el funcional dice que no se copia: los servicios, los dominios del script de chat (el script
 * cambia con el grupo) y el número de WhatsApp, que se elige otra vez. Sin diálogo: se crea en el acto con
 * `nombreDeCopia` y se abre su edición.
 */
export function duplicateGroupDraft(source: Group, name: string): Omit<Group, 'id' | 'code'> {
  const { id: _id, code: _code, services: _services, ...rest } = source;
  const advanced = rest.advanced ? { ...rest.advanced, allowedDomains: [], whatsappNumber: '' } : rest.advanced;
  // La postconversación de los grupos de la demo vive aparte, por id (`SEED_WRAP_UP`): la copia, con otro id, la
  // perdía. Se copia la que se ve.
  return { ...rest, name, advanced, wrapUp: resolveGroup(source).wrapUp };
}

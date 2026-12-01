import type { GroupAgentLink } from '@features/admin/services/group-agent-links.types';

import type {
  ChannelQueue,
  ChatSettings,
  GroupAdvanced,
  GroupAnnouncements,
  GroupChannel,
  GroupPriority,
  GroupWrapUp,
} from '../data/groups-data';

/**
 * LO QUE SE EDITA EN LA FICHA DE GRUPO, entero: la ficha (`group-form-page`) lo guarda y cada sección que vive en su
 * propio componente (Distribución y colas, `sc-group-distribution`) lo recibe y le devuelve sus cambios.
 */
export interface GroupFormState {
  name: string;
  phone: string;
  priority: GroupPriority;
  /** Lo que pide al agente al acabar: comentario y clasificación (revisión de tipificaciones del 2026-10-09). */
  wrapUp: GroupWrapUp;
  scheduleIds: ReadonlySet<number>;
  templateIds: ReadonlySet<number>;
  labelIds: ReadonlySet<number>;
  announcements: GroupAnnouncements;
  advanced: GroupAdvanced;
  /** La cola y los tiempos de cada canal (visión de producto de grupos, 2026-09-25). */
  phoneQueue: ChannelQueue;
  chatQueue: ChannelQueue;
  emailQueue: ChannelQueue;
  chat: ChatSettings;
  channels: ReadonlySet<GroupChannel>;
  strategy: string;
  subStrategy: string;
  ringAllAgents: number;
  chatStrategy: string;
  chatSubStrategy: string;
  emailStrategy: string;
  emailSubStrategy: string;
  links: readonly GroupAgentLink[];
}

/**
 * Un cambio de una sección, como función del estado y no como trozo suelto: la ficha lo aplica sobre su estado de ese
 * momento (`form.update`), así que dos cambios seguidos no se pisan aunque la sección aún no haya recibido el primero.
 */
export type CambioDeFicha = (f: GroupFormState) => GroupFormState;

/** Los canales con cola propia, y el campo de la ficha que la guarda. */
export type QueueChannel = 'phone' | 'chat' | 'email';
export const QUEUE_FIELD = { phone: 'phoneQueue', chat: 'chatQueue', email: 'emailQueue' } as const satisfies Record<
  QueueChannel,
  keyof GroupFormState
>;

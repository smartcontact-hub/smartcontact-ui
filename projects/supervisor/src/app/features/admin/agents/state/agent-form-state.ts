import type { Channel, GroupAgentLink } from '@features/admin/services/group-agent-links.types';

import type {
  AgentPermissions,
  AgentType,
  ExtensionType,
  IframeMode,
  PickupType,
  PresenceStatus,
} from '../data/agents-data';

/**
 * LO QUE SE EDITA EN LA FICHA DE AGENTE, entero: la ficha (`agent-form-page`) lo guarda y cada sección que vive en su
 * propio componente (Configuración, `sc-agent-config`) lo recibe y le devuelve sus cambios.
 *
 * Sin «Cuenta activa» en pantalla (revisión de agentes del 2026-10-09): se guarda como estaba. Tampoco las Etiquetas ni
 * las Plantillas de email, que salen de Recursos. El PIN, de solo lectura: lo asigna el store al crear (DD-211 §2).
 */
export interface AgentFormState {
  name: string;
  extension: string;
  extensionType: ExtensionType;
  agentType: AgentType;
  status: 'active' | 'inactive';
  presenceStatus: PresenceStatus;
  phone: string;
  email: string;
  pin: string;
  pickupType: PickupType;
  randomOrder: boolean;
  maxChats: number;
  iframeMode: IframeMode;
  iframeUrl: string;
  iframeTitle: string;
  links: readonly GroupAgentLink[];
  defaultOutboundGroupId: number | null;
  permissions: AgentPermissions;
  allowedChannels: readonly Channel[];
  photo: string | null;
  languages: readonly string[];
  labelIds: ReadonlySet<number>;
  scheduleIds: ReadonlySet<number>;
  templateIds: ReadonlySet<number>;
  teamIds: ReadonlySet<number>;
}

/**
 * Un cambio de una sección, como función del estado y no como trozo suelto: la ficha lo aplica sobre su estado de ese
 * momento (`form.update`), así que dos cambios seguidos no se pisan aunque la sección aún no haya recibido el primero.
 */
export type CambioDeAgente = (f: AgentFormState) => AgentFormState;

/** ¿Son la misma selección, sin importar el orden? */
export function sameValues<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(b);
  return a.every((v) => set.has(v));
}

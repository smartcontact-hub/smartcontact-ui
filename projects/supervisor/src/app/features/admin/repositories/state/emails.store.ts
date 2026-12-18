import { createRepoStore } from '@core/services/local-store.factory';

/** Los datos de un servidor de correo: el entrante (IMAP/POP) o el saliente (SMTP). */
export interface MailServer {
  readonly host: string;
  readonly port: string;
  readonly user: string;
  readonly password: string;
}

/** La acción por defecto de una cuenta, para el correo que no casa con ningún trigger: transferirlo a un grupo o dejarlo
 *  en su cola. En el orden de Voice. */
export type EmailAction = 'transfer' | 'queue';
export const MAILBOX_ACTIONS: readonly EmailAction[] = ['transfer', 'queue'];

/**
 * Una cuenta de correo: el buzón del que el grupo recibe los emails (repositorio de Email, DD-185). Como en Voice,
 * lleva los datos del servidor entrante y del saliente, los triggers que se le aplican y la acción por defecto.
 * `name` es la dirección del buzón.
 */
export interface Mailbox {
  readonly id: number;
  readonly name: string;
  readonly createdAt: string;
  readonly modifiedAt: string;
  /** Los emails que ha recibido. */
  readonly totalEmails: number;
  readonly incoming: MailServer;
  readonly outgoing: MailServer;
  /**
   * Los triggers que aplica, EN SU ORDEN, que es el de ejecución: de arriba abajo, gana el primero que se cumple (DD-301).
   * Voice los lista arriba en el orden guardado, se arrastran y manda ese orden al guardar. Es el único sitio donde vive
   * la relación entre cuentas y triggers: el editor del trigger marca la misma, desde su lado.
   */
  readonly triggerIds: readonly number[];
  readonly defaultAction: EmailAction;
  /** El grupo al que va por defecto (su nombre). Obligatorio, como en Voice; vacío solo mientras se rellena el alta. */
  readonly defaultTarget: string;
}

/** El campo del correo sobre el que mira una condición, en el orden de Voice. */
export type TriggerField = 'body' | 'date' | 'from' | 'subject' | 'time' | 'to';
export const TRIGGER_FIELDS: readonly TriggerField[] = ['body', 'date', 'from', 'subject', 'time', 'to'];

/** Qué se escribe en el valor: texto, una fecha o una hora. Voice cambia el tipo del campo con el del correo. */
export type TriggerValueKind = 'text' | 'date' | 'time';
export function kindOfField(field: TriggerField): TriggerValueKind {
  return field === 'date' ? 'date' : field === 'time' ? 'time' : 'text';
}

/**
 * Los operadores de Voice, en su orden: «Menor que», «Igual que» y «Mayor que» comparan una fecha o una hora, y
 * «Contenga» busca en un texto. Cada campo ofrece solo los suyos (`operatorsFor`).
 */
export type TriggerOperator = 'lt' | 'eq' | 'gt' | 'contains';
export const TRIGGER_OPERATORS: readonly TriggerOperator[] = ['lt', 'eq', 'gt', 'contains'];
export function operatorsFor(field: TriggerField): readonly TriggerOperator[] {
  return kindOfField(field) === 'text' ? ['contains'] : ['lt', 'eq', 'gt'];
}

/** Lo que hace un trigger cuando se cumple su condición, con las cuatro acciones de Voice y en su orden. */
export type TriggerAction = 'queue' | 'self_reply' | 'send_copy' | 'transfer';
export const TRIGGER_ACTIONS: readonly TriggerAction[] = ['queue', 'self_reply', 'send_copy', 'transfer'];

/**
 * Un trigger: una condición sobre un correo y qué hacer cuando se cumple. Las cuentas que lo aplican no van aquí: son
 * las que lo tienen en su `triggerIds`.
 */
export interface EmailTrigger {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly label: string;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly field: TriggerField;
  readonly operator: TriggerOperator;
  /** Lo que se busca o con qué se compara: un texto, una fecha `AAAA-MM-DD` o una hora `HH:mm`. */
  readonly value: string;
  readonly action: TriggerAction;
  /** «Cola» y «Transferir»: el grupo (su nombre). En la cola, vacío es «Ningún grupo»; al transferir siempre hay uno. */
  readonly target: string;
  /** «Autorespuesta»: la plantilla de correo que se contesta (repositorio de Plantillas, las de tipo Email). */
  readonly templateId: number | null;
  /** «Enviar copia»: la dirección a la que se manda. */
  readonly copyTo: string;
}

const SIN_SERVIDOR: MailServer = { host: '', port: '', user: '', password: '' };

const MAILBOX_SEED: readonly Mailbox[] = [
  {
    id: 1,
    name: 'soporte@example.com',
    createdAt: '2026-04-08T09:53:53',
    modifiedAt: '2026-10-05T16:33:12',
    totalEmails: 1284,
    incoming: { host: 'imap.example.com', port: '993', user: 'soporte@example.com', password: 'Marea-7410' },
    outgoing: { host: 'smtp.example.com', port: '587', user: 'soporte@example.com', password: 'Marea-7410' },
    triggerIds: [3, 1],
    defaultAction: 'queue',
    defaultTarget: 'Online Support',
  },
];

const TRIGGER_SEED: readonly EmailTrigger[] = [
  {
    id: 1,
    name: 'Facturas',
    description: 'Correos que hablan de facturación',
    label: 'facturación',
    createdAt: '2026-06-08T08:29:04',
    modifiedAt: '2026-06-08T13:51:53',
    field: 'subject',
    operator: 'contains',
    value: 'factura',
    action: 'transfer',
    target: 'Grupo pedidos',
    templateId: null,
    copyTo: '',
  },
  {
    id: 2,
    name: 'Urgentes',
    description: '',
    label: '',
    createdAt: '2026-10-05T15:52:23',
    modifiedAt: '2026-10-05T16:33:05',
    field: 'body',
    operator: 'contains',
    value: 'urgente',
    action: 'queue',
    target: '',
    templateId: null,
    copyTo: '',
  },
  {
    id: 3,
    name: 'Acuse de recibo',
    description: 'Contesta al momento a quien abre una reclamación',
    label: 'reclamaciones',
    createdAt: '2026-11-03T10:12:40',
    modifiedAt: '2026-11-21T17:05:18',
    field: 'subject',
    operator: 'contains',
    value: 'reclamación',
    action: 'self_reply',
    target: '',
    templateId: 7,
    copyTo: '',
  },
];

export const MailboxesStore = createRepoStore<Mailbox>('MailboxesStore', {
  storageKey: 'sc-mailboxes-repo',
  versionKey: 'sc-mailboxes-repo-v',
  // 2: los triggers en su orden, el grupo por defecto obligatorio y las contraseñas guardadas (la cuenta de Voice).
  currentVersion: 2,
  defaults: MAILBOX_SEED,
});

export const EmailTriggersStore = createRepoStore<EmailTrigger>('EmailTriggersStore', {
  storageKey: 'sc-email-triggers-repo',
  versionKey: 'sc-email-triggers-repo-v',
  // 2: el segundo trigger de fábrica se llama como un caso de verdad, «Urgentes» (DD-291), ahora que sale en el hub.
  // 3: las acciones y los operadores de Voice, y sin `mailboxId`: las cuentas que lo aplican son las que lo marcan.
  currentVersion: 3,
  defaults: TRIGGER_SEED,
});

export const SERVIDOR_VACIO = SIN_SERVIDOR;

/** La fecha de un buzón o un trigger, tal como se guarda: ISO sin zona, hasta el segundo. */
export function ahora(): string {
  return new Date().toISOString().slice(0, 19);
}

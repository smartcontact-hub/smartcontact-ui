import type { CanalSim } from '@features/simulador/centralita.core.mjs';

export type Canal = CanalSim;
export const CANALES: Readonly<Record<Canal, { nombre: string; icono: string; texto: string; fondo: string; variable: string }>> = {
  phone: { nombre: 'Teléfono', icono: 'lucidePhone', texto: 'text-canal-telefono', fondo: 'bg-canal-telefono', variable: 'var(--canal-telefono)' },
  chat: { nombre: 'Chat', icono: 'lucideMessageSquare', texto: 'text-canal-chat', fondo: 'bg-canal-chat', variable: 'var(--canal-chat)' },
  whatsapp: { nombre: 'WhatsApp', icono: 'lucideMessageCircle', texto: 'text-canal-whatsapp', fondo: 'bg-canal-whatsapp', variable: 'var(--canal-whatsapp)' },
  email: { nombre: 'Email', icono: 'lucideMail', texto: 'text-canal-email', fondo: 'bg-canal-email', variable: 'var(--canal-email)' },
};
export const ORDEN_DE_CANALES: readonly Canal[] = ['phone', 'chat', 'whatsapp', 'email'];

export type Presencia = 'disponible' | 'hablando' | 'comida' | 'bano' | 'formacion' | 'administrativo' | 'no_disponible' | 'desconectado';
export const PRESENCIAS: Readonly<Record<Presencia, { nombre: string; punto: string; pausa: boolean }>> = {
  disponible: { nombre: 'Libre', punto: 'bg-success', pausa: false },
  hablando: { nombre: 'En conversación', punto: 'bg-info', pausa: false },
  comida: { nombre: 'Comiendo', punto: 'bg-warning', pausa: true },
  bano: { nombre: 'Descanso', punto: 'bg-warning', pausa: true },
  formacion: { nombre: 'Formación', punto: 'bg-warning', pausa: true },
  administrativo: { nombre: 'Otras tareas', punto: 'bg-warning', pausa: true },
  no_disponible: { nombre: 'No disponible', punto: 'bg-warning', pausa: true },
  desconectado: { nombre: 'Fuera de turno', punto: 'bg-muted-foreground/40', pausa: false },
};

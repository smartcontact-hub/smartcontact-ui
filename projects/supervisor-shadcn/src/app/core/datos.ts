import { AGENTS_SEED, type Agent, type PresenceStatus } from '@features/admin/agents/data/agents-data';
import { type Group, GROUPS_SEED } from '@features/admin/groups/data/groups-data';
import { type Label, LABELS_SEED } from '@features/admin/labels/data/labels-data';
import { GROUP_AGENT_LINKS_SEED } from '@features/admin/services/group-agent-links.seed';
import type { GroupAgentLink } from '@features/admin/services/group-agent-links.types';
import { HORARIOS_SEMILLA } from '@features/admin/repositories/state/horarios.semilla.mjs';
import { type User, USERS_SEED } from '@features/admin/users/data/users-data';
import { VOLUMEN_POR_PRIORIDAD } from '@features/simulador/centralita.core.mjs';
import { guardarReloj, instanteEnMadrid, momentoDe } from '@features/simulador/reloj-simulado';
import { AGENTES_EN_SALA } from '@features/simulador/simulador.service';

/**
 * El mundo de ejemplo: una operadora de fibra y móvil con nueve colas y cuarenta y seis personas. Se escribe sobre los
 * datos de partida antes de arrancar, y de ahí bebe todo: lo que se ve en Ahora es lo mismo que se revisa en
 * Conversaciones, se cuenta en Análisis y se configura en Equipo y Recorridos.
 */
type Cola = Pick<Group, 'id' | 'name' | 'priority' | 'channels' | 'strategy' | 'schedules'> & { espera: number; objetivo: number };
export const COLAS: readonly Cola[] = [
  { id: 1, name: 'Atención al cliente', priority: 'Máxima', channels: ['phone', 'chat', 'whatsapp'], strategy: 'Balanceada', schedules: [1], espera: 300, objetivo: 20 },
  { id: 2, name: 'Facturación', priority: 'Alta', channels: ['phone', 'email'], strategy: 'Más tiempo inactivo', schedules: [1], espera: 300, objetivo: 20 },
  { id: 3, name: 'Soporte técnico', priority: 'Máxima', channels: ['phone', 'chat', 'whatsapp'], strategy: 'Balanceada', schedules: [7], espera: 420, objetivo: 30 },
  { id: 4, name: 'Ventas', priority: 'Media', channels: ['phone', 'chat'], strategy: 'Más tiempo inactivo', schedules: [1], espera: 120, objetivo: 20 },
  { id: 5, name: 'Citas', priority: 'Alta', channels: ['phone', 'whatsapp'], strategy: 'Balanceada', schedules: [6], espera: 240, objetivo: 20 },
  { id: 6, name: 'Bajas', priority: 'Media', channels: ['phone'], strategy: 'Más tiempo inactivo', schedules: [1], espera: 240, objetivo: 20 },
  { id: 7, name: 'Reclamaciones', priority: 'Media', channels: ['phone', 'email'], strategy: 'Menos conversaciones atendidas', schedules: [1], espera: 300, objetivo: 30 },
  { id: 8, name: 'Pedidos', priority: 'Media', channels: ['phone', 'chat', 'email'], strategy: 'Balanceada', schedules: [1], espera: 300, objetivo: 20 },
  { id: 9, name: 'Seguimiento, llamadas salientes', priority: 'Baja', channels: ['phone'], strategy: 'Más tiempo inactivo', schedules: [1], espera: 120, objetivo: 20 },
];

const PLANTILLA = [
  'Óscar Fernández', 'María García', 'Carlos López', 'Ana Martínez', 'Luis Sánchez', 'Elena Rodríguez', 'Javier Gómez', 'Laura Díaz', 'Sergio Ruiz', 'Lucía Ortega',
  'Noelia Campos', 'Iván Prieto', 'Carmen Rivas', 'Hugo Salas', 'Irene Molina', 'Pablo Cano', 'Rocío Vega', 'Andrés Lozano', 'Nuria Pastor', 'Adrián Soler',
  'Beatriz Crespo', 'David Marín', 'Esther Calvo', 'Fernando Lara', 'Gloria Benítez', 'Héctor Navarro', 'Inés Ferrer', 'Jaime Otero', 'Julia Torres', 'Jorge Peña',
  'Lorena Delgado', 'Manuel Herrera', 'Marina Serrano', 'Marcos Gallego', 'Natalia Ibáñez', 'Nicolás Romero', 'Olga Quintana', 'Raúl Esteban', 'Sara Jurado', 'Tomás Aguilar',
  'Valeria Zamora', 'Víctor Blanco', 'Yolanda Reyes', 'Gonzalo Parra', 'Celia Montes', 'Bruno Vidal',
];
/** Los que están en el turno de ahora; el resto entra por la tarde o libra. */
export const EN_TURNO = 24;
const PRESENCIA: Readonly<Record<number, PresenceStatus>> = { 3: 'comida', 8: 'formacion', 13: 'bano', 17: 'comida', 21: 'administrativo' };
/** Qué colas atiende cada uno: la principal y las que cubre si hace falta. */
const REPARTO: readonly (readonly number[])[] = [
  [1, 8], [1, 2], [3, 1], [2, 7], [3], [1, 5], [3, 8], [4, 6], [2, 1], [5, 1], [3], [4, 1], [1, 8], [3, 5], [6, 7], [1, 3], [2, 7], [4, 9], [5, 1], [3], [1, 7], [8, 1], [3, 1], [9, 4],
];

const sinAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const correoDe = (nombre: string) => `${sinAcentos(nombre).replace(/[^a-z0-9]+/g, '.')}@example.com`;

const FESTIVOS = new Set(['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25', '12-26']);
export const esLaborable = (ms: number) => {
  const m = momentoDe(ms);
  return m.diaDeLaSemana < 5 && !FESTIVOS.has(m.dia.slice(5));
};

/** La última mañana laborable a las 11:42, o ahora mismo si ya estamos en horario de oficina. */
function buenMomento(): number {
  const ahora = momentoDe(Date.now());
  if (esLaborable(ahora.ms) && ahora.segundo >= 9.5 * 3600 && ahora.segundo <= 19 * 3600) return ahora.ms;
  let dia = Date.now();
  if (ahora.segundo < 9.5 * 3600) dia -= 86_400_000;
  while (!esLaborable(dia)) dia -= 86_400_000;
  return instanteEnMadrid(momentoDe(dia).dia, 11 * 60 + 42);
}

/** Fuera del horario de oficina no habría nada que ver: el reloj de ejemplo arranca en la última mañana laborable. */
function ponerElRelojEnHorario(): void {
  try {
    if (sessionStorage.getItem('sc-simulador-reloj')) return;
  } catch {
    return;
  }
  const momento = buenMomento();
  if (Math.abs(momento - Date.now()) > 60_000) guardarReloj({ anclaMundo: momento, anclaReal: Date.now(), velocidad: 1 });
}

const ETIQUETAS: readonly Label[] = [
  { id: 1, name: 'Turno de mañana', color: 'amber', description: 'De 8:00 a 15:00' },
  { id: 2, name: 'Turno de tarde', color: 'blue', description: 'De 15:00 a 22:00' },
  { id: 3, name: 'Habla inglés', color: 'teal', description: 'Puede atender en inglés' },
  { id: 4, name: 'Habla francés', color: 'purple', description: 'Puede atender en francés' },
  { id: 5, name: 'En formación', color: 'orange', description: 'Lleva menos de tres meses' },
  { id: 6, name: 'Referente', color: 'green', description: 'Ayuda al resto con las dudas' },
];

/** Con qué tipificación cierra cada grupo; el que falta no clasifica. */
const TIPIFICAN: Readonly<Record<number, number>> = { 1: 1, 2: 1, 3: 3, 4: 2, 6: 1, 7: 1, 8: 1, 9: 2 };

export function prepararDatos(): void {
  Object.assign(VOLUMEN_POR_PRIORIDAD as Record<string, number>, { Máxima: 250, Alta: 150, Media: 92, Baja: 70 });

  const sala = AGENTES_EN_SALA as number[];
  sala.length = 0;
  for (let id = 1; id <= EN_TURNO; id++) sala.push(id);

  const modelo = GROUPS_SEED[0];
  const colas = COLAS.map((c): Group => {
    const cola = { queueSizeType: 'fixed' as const, queueSize: 25, maxQueueWaitSec: c.espera, serviceLevelSec: c.objetivo };
    return {
      ...modelo,
      id: c.id,
      code: String(20000 + c.id),
      name: c.name,
      priority: c.priority,
      channels: c.channels,
      strategy: c.strategy,
      schedules: c.schedules,
      labels: [],
      templates: [1, 3],
      wrapUp: { comments: true, classify: c.id in TIPIFICAN, typificationId: TIPIFICAN[c.id] ?? null, scope: 'all' },
      advanced: { ...modelo.advanced, ...cola, whatsappNumber: '917945449' } as Group['advanced'],
      phoneQueue: cola as Group['phoneQueue'],
      chatQueue: { ...cola, serviceLevelSec: 60, maxQueueWaitSec: 900 } as Group['chatQueue'],
      emailQueue: { ...cola, serviceLevelSec: 14400, maxQueueWaitSec: 0 } as Group['emailQueue'],
    };
  });
  (GROUPS_SEED as Group[]).splice(0, GROUPS_SEED.length, ...colas);

  const agentes = AGENTS_SEED as Agent[];
  agentes.splice(PLANTILLA.length);
  PLANTILLA.forEach((name, i) => {
    const id = i + 1;
    const deTurno = id <= EN_TURNO;
    agentes[i] = {
      ...agentes[i],
      id,
      code: String(10000 + id),
      name,
      email: correoDe(name),
      extension: String(200 + id),
      status: id === 46 ? 'inactive' : 'active',
      presenceStatus: deTurno ? (PRESENCIA[id] ?? 'disponible') : 'desconectado',
      labels: [deTurno ? 1 : 2, ...(id % 7 === 0 ? [3] : []), ...(id % 11 === 0 ? [4] : []), ...(id % 13 === 0 ? [5] : []), ...(id % 9 === 0 ? [6] : [])],
      teams: [...(id % 5 === 0 ? [1] : []), ...(id % 8 === 0 ? [2] : []), ...(id % 9 === 5 ? [3] : []), ...(id % 9 === 0 ? [4] : [])],
    };
  });

  const enlaces = PLANTILLA.flatMap((_, i) =>
    REPARTO[i % REPARTO.length].map((groupId): GroupAgentLink => ({
      agentId: i + 1,
      groupId,
      channels: (['phone', 'chat', 'email'] as const).filter((f) => colas.find((c) => c.id === groupId)?.channels.includes(f)),
      active: true,
    })),
  );
  (GROUP_AGENT_LINKS_SEED as GroupAgentLink[]).splice(0, GROUP_AGENT_LINKS_SEED.length, ...enlaces);

  // Los dos turnos del equipo, de 8 a 15 y de 15 a 22, y el sábado por la mañana.
  const general = HORARIOS_SEMILLA.find((h) => h.id === 1);
  if (general) (general as { week: unknown }).week = [[[480, 1320]], [[480, 1320]], [[480, 1320]], [[480, 1320]], [[480, 1320]], [[540, 840]], []];

  (LABELS_SEED as Label[]).splice(0, LABELS_SEED.length, ...ETIQUETAS);

  const PANEL = ['Mario Vidal', 'Laura Martínez', 'Carlos García', 'Patricia Nieto', 'Alberto Cruz', 'Silvia Ramos'];
  const usuarios = USERS_SEED as User[];
  usuarios.forEach((u, i) => {
    const name = PANEL[i % PANEL.length];
    usuarios[i] = { ...u, name, email: correoDe(name) };
  });

  ponerElRelojEnHorario();
}

import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

import { AgentsStore } from '@features/admin/agents/state/agents.store';
import { type Group, resolveGroup } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { subcanalesConHorario } from '@features/admin/repositories/state/horario-uso.service';
import { type CalendarioDeFestivos, estadoEnInstante, ahoraEn, resolverDia, type Horario } from '@features/admin/repositories/state/horarios.core.mjs';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { GroupAgentLinksStore } from '@features/admin/services/group-agent-links.store';

import {
  type Apertura,
  type CanalSim,
  type ColaSim,
  type FotoDelDia,
  type GrupoSim,
  type MundoSim,
  simularDia,
  type VersionDelMundo,
} from './centralita.core.mjs';
import {
  enElMundo,
  type EstadoDelReloj,
  guardarReloj,
  instanteDelMundo,
  instanteEnMadrid,
  momentoDe,
  relojInicial,
  simuladorEncendido,
  type Velocidad,
  ZONA_DEL_MUNDO,
} from './reloj-simulado';

/** Cada cuánto (tiempo real) se vuelve a mirar el mundo. */
const LATIDO_MS = 2000;

/** La semilla del mundo: la misma para todo el mundo, así que dos personas ven el mismo día. */
const SEMILLA = 2026;

/**
 * La SALA: los agentes que atienden en el mundo, los diez de la demo del Dashboard (DD-129, DD-139). Con todos los de
 * Administración (46) las colas no se llenarían nunca, y el Dashboard pinta estos diez.
 */
export const AGENTES_EN_SALA: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Lo que se pregunta al llamar o escribir, con cuánto pesa cada cosa (las intenciones del Dashboard, en su orden). */
export const INTENCIONES_DEL_MUNDO: readonly (readonly [string, number])[] = [
  ['Pedir cita', 64],
  ['Estado del pedido', 51],
  ['Hablar con un agente', 38],
  ['Consultar factura', 27],
  ['Incidencia técnica', 19],
  ['Cambiar datos de contacto', 11],
  ['Baja del servicio', 6],
];

/** Cómo se cierra lo atendido (las tipificaciones del Dashboard, en su orden). */
export const TIPIFICACIONES_DEL_MUNDO: readonly (readonly [string, number])[] = [
  ['Venta cerrada', 22],
  ['Consulta de factura', 30],
  ['Incidencia técnica', 18],
  ['Reclamación', 12],
  ['Cita confirmada', 26],
  ['Baja', 5],
];

/** El servicio por el que entra cada contacto, según lo que pide (los servicios del Dashboard). */
const SERVICIO_DE_LA_INTENCION = ['Citas', 'Atención al cliente', 'Atención al cliente', 'Facturación', 'Soporte técnico', 'Atención al cliente', 'Bajas y retención'];

export function servicioDelContacto(c: { intencion: number; direccion: 'in' | 'out' }): string {
  if (c.direccion === 'out') return 'Ventas';
  return SERVICIO_DE_LA_INTENCION[c.intencion] ?? 'Atención al cliente';
}

/** El mundo del Supervisor: el del simulador más lo que hace falta para saber si un chat llega en hora. */
export interface MundoDelSupervisor extends MundoSim {
  readonly horarios: ReadonlyMap<number, Horario>;
  readonly calendarios: readonly CalendarioDeFestivos[];
}

const colaDe = (q: { queueSizeType: string; queueSize: number; maxQueueWaitSec: number; serviceLevelSec: number }): ColaSim => ({
  tamano: q.queueSize,
  porAgente: q.queueSizeType !== 'fixed',
  esperaMaxima: q.maxQueueWaitSec,
  nivelDeServicio: q.serviceLevelSec,
});

function grupoDelMundo(g: Group): GrupoSim {
  const r = resolveGroup(g);
  const horarioDe = { chat: null as number | null, whatsapp: null as number | null };
  for (const { sub, id } of subcanalesConHorario(g)) horarioDe[sub] = id;
  return {
    id: g.id,
    nombre: g.name,
    prioridad: g.priority,
    // WhatsApp sin número no recibe nada (DD-222): no es un canal del grupo de verdad.
    canales: g.channels.filter((c) => c !== 'whatsapp' || !!r.advanced.whatsappNumber),
    colas: { phone: colaDe(r.phoneQueue), chat: colaDe(r.chatQueue), email: colaDe(r.emailQueue) },
    horarioDe,
  };
}

/**
 * Si un horario atiende en un instante: abierto, cerrado a esa hora, o cerrado todo el día. Se pregunta por el instante, no por
 * la hora de reloj: la noche en que se atrasa la hora, lo que cerró no vuelve a abrir en la hora repetida (DD-289).
 */
export function aperturaDe(horario: Horario, calendarios: readonly CalendarioDeFestivos[], ms: number): Apertura {
  const { fecha } = ahoraEn(horario.timezone, new Date(ms));
  const delHorario = calendarios.filter((c) => horario.holidayCalendarIds.includes(c.id));
  if (estadoEnInstante(horario, ms, delHorario).abierto) return 'abierto';
  return resolverDia(horario, fecha, delHorario).minutosAbiertos === 0 ? 'dia_no_laborable' : 'fuera_de_horario';
}

/**
 * EL MUNDO DEL SUPERVISOR (DD-283). Lee la configuración de Administración y Repositorios (grupos, agentes y sus
 * enlaces, horarios y festivos), la apunta en una línea de tiempo cada vez que cambia y simula el día hasta la hora del
 * reloj. Las pantallas de operación leen `foto()`.
 */
@Injectable({ providedIn: 'root' })
export class SimuladorService {
  private readonly groupsStore = inject(GroupsStore);
  private readonly agentsStore = inject(AgentsStore);
  private readonly linksStore = inject(GroupAgentLinksStore);
  private readonly horariosStore = inject(HorariosStore);
  private readonly festivosStore = inject(FestivosStore);

  /** Si esta pestaña tiene mundo. Se decide al arrancar (`?simulador=`). */
  readonly activo = simuladorEncendido();

  private readonly reloj = signal<EstadoDelReloj>(relojInicial());
  private readonly latido = signal(0);
  readonly velocidad = computed(() => this.reloj().velocidad);
  /** La hora del mundo, al día cada latido. */
  readonly ahora = computed(() => {
    this.latido();
    return momentoDe(instanteDelMundo(this.reloj()));
  });

  /** Si lo que se ve es un momento elegido y no el de ahora: el reloj parado o acelerado, o más de un minuto desfasado. */
  readonly elegido = computed(() => this.velocidad() !== 1 || Math.abs(this.ahora().ms - Date.now()) > 60_000);
  /** «lun 14 dic, 10:42», en la hora de Madrid del mundo: la dicen la línea de estado del Dashboard y el mando. */
  readonly horaCorta = computed(() =>
    new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: ZONA_DEL_MUNDO })
      .format(new Date(this.ahora().ms))
      .replace(/\./g, ''),
  );
  /** «Parado» o «×10». */
  readonly ritmo = computed(() => (this.velocidad() === 0 ? 'Parado' : `×${this.velocidad()}`));

  /** La configuración de ahora, como la entiende el simulador. */
  readonly mundo = computed<MundoDelSupervisor>(() => {
    const sala = new Set(AGENTES_EN_SALA);
    const agentes = this.agentsStore
      .agents()
      .filter((a) => sala.has(a.id))
      .map((a) => ({ id: a.id, disponible: a.presenceStatus === 'disponible', conectado: !!a.presenceStatus && a.presenceStatus !== 'desconectado' }));
    return {
      grupos: this.groupsStore.groups().map(grupoDelMundo),
      agentes,
      enlaces: this.linksStore
        .links()
        .filter((l) => sala.has(l.agentId))
        .map((l) => ({ agenteId: l.agentId, grupoId: l.groupId, familias: l.channels, activo: l.active })),
      horarios: new Map(this.horariosStore.items().map((h) => [h.id, h])),
      calendarios: this.festivosStore.items(),
    };
  });

  /** La línea de tiempo del día: lo que mandaba desde cada segundo. Se apunta al leer la foto, no con un efecto. */
  private versiones: { dia: string; lista: VersionDelMundo[] } | null = null;

  /** El día del mundo hasta ahora. */
  readonly foto = computed<FotoDelDia | null>(() => {
    if (!this.activo) return null;
    const ahora = this.ahora();
    const mundo = this.mundo();
    if (!this.versiones || this.versiones.dia !== ahora.dia) this.versiones = { dia: ahora.dia, lista: [{ desde: 0, mundo }] };
    const lista = this.versiones.lista;
    const ultima = lista[lista.length - 1];
    if (ultima.mundo !== mundo) {
      // Dos cambios en el mismo segundo: manda el último.
      if (ultima.desde >= ahora.segundo) lista[lista.length - 1] = { desde: ultima.desde, mundo };
      else lista.push({ desde: ahora.segundo, mundo });
    }
    const pesos = (cat: readonly (readonly [string, number])[]) => cat.map(([, p]) => p);
    const medianoche = instanteEnMadrid(ahora.dia, 0);
    // Un horario se mira por minuto: los chats que llegan en el mismo minuto no lo recalculan.
    const vistos = new WeakMap<Horario, WeakMap<readonly CalendarioDeFestivos[], Map<number, Apertura>>>();
    const apertura = (horario: Horario, calendarios: readonly CalendarioDeFestivos[], segundo: number): Apertura => {
      const minuto = Math.floor(segundo / 60);
      let porCalendarios = vistos.get(horario);
      if (!porCalendarios) vistos.set(horario, (porCalendarios = new WeakMap()));
      let porMinuto = porCalendarios.get(calendarios);
      if (!porMinuto) porCalendarios.set(calendarios, (porMinuto = new Map()));
      let a = porMinuto.get(minuto);
      if (!a) porMinuto.set(minuto, (a = aperturaDe(horario, calendarios, medianoche + minuto * 60000)));
      return a;
    };
    return simularDia({
      semilla: SEMILLA,
      dia: ahora.dia,
      diaDeLaSemana: ahora.diaDeLaSemana,
      versiones: lista,
      hasta: ahora.segundo,
      horario: (grupoId, canal, segundo, m) => {
        const delMundo = m as MundoDelSupervisor;
        const id = delMundo.grupos.find((g) => g.id === grupoId)?.horarioDe[canal];
        const horario = id == null ? undefined : delMundo.horarios.get(id);
        return horario ? apertura(horario, delMundo.calendarios, segundo) : 'abierto';
      },
      catalogos: { intenciones: pesos(INTENCIONES_DEL_MUNDO), tipificaciones: pesos(TIPIFICACIONES_DEL_MUNDO) },
    });
  });

  /** Los segundos del nivel de servicio de cada grupo por canal (para medirlo con su propia cola). */
  readonly nivelDeServicio = computed(() => {
    const porGrupo = new Map(this.mundo().grupos.map((g) => [g.id, g.colas]));
    return (grupoId: number, canal: CanalSim): number => {
      const colas = porGrupo.get(grupoId);
      if (!colas) return 20;
      return (canal === 'phone' ? colas.phone : canal === 'email' ? colas.email : colas.chat).nivelDeServicio;
    };
  });

  constructor() {
    if (!this.activo) return;
    const id = setInterval(() => this.latido.update((n) => n + 1), LATIDO_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  // ─── El mando ───

  /** Cambia la velocidad sin que el mundo salte. */
  cambiarVelocidad(velocidad: Velocidad): void {
    this.fijar({ ...enElMundo(this.reloj()), velocidad });
  }

  /** Lleva el mundo a ese día a esos minutos (hora de Madrid). El día se recalcula con la configuración de ahora. */
  irA(dia: string, minutos: number): void {
    this.versiones = null;
    this.fijar({ ...this.reloj(), anclaMundo: instanteEnMadrid(dia, minutos), anclaReal: Date.now() });
  }

  /** Vuelve a la hora de verdad, a su ritmo. */
  volverAlAhora(): void {
    this.versiones = null;
    this.fijar({ anclaMundo: Date.now(), anclaReal: Date.now(), velocidad: 1 });
  }

  private fijar(r: EstadoDelReloj): void {
    this.reloj.set(r);
    guardarReloj(r);
    this.latido.update((n) => n + 1);
  }
}

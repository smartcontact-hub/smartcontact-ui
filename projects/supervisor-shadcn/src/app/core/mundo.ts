import { computed, inject, Injectable, signal, untracked } from '@angular/core';
import type { Agent, PresenceStatus } from '@features/admin/agents/data/agents-data';
import { AgentsStore } from '@features/admin/agents/state/agents.store';
import type { Group } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { diaDeLaSemana, type Horario } from '@features/admin/repositories/state/horarios.core.mjs';
import { GroupAgentLinksStore } from '@features/admin/services/group-agent-links.store';
import { type Apertura, type ContactoSim, enVivo, type FiltroSim, type FotoDelDia, hash, resumen, simularDia } from '@features/simulador/centralita.core.mjs';
import { instanteEnMadrid, momentoDe } from '@features/simulador/reloj-simulado';
import { aperturaDe, INTENCIONES_DEL_MUNDO, type MundoDelSupervisor, SimuladorService, TIPIFICACIONES_DEL_MUNDO } from '@features/simulador/simulador.service';

import { recordada } from './almacen';
import type { Canal, Presencia } from './canales';
import { type Cliente, clienteDe } from './clientes';
import { COLAS, EN_TURNO } from './datos';
import { sumarDias } from './formato';
import { type Motivo, motivosDe } from './motivos';

/** Lo que se le da a una persona en un grupo: el permiso de chat incluye WhatsApp. */
export type Familia = 'phone' | 'chat' | 'email';
export type Animo = 'bien' | 'normal' | 'mal';
export type Senal = 'enfado' | 'repite' | 'espera' | 'baja' | 'larga';
export const SENALES: Readonly<Record<Senal, string>> = {
  enfado: 'Cliente enfadado',
  repite: 'Varias veces esta semana',
  espera: 'Esperó demasiado',
  baja: 'Quiere irse',
  larga: 'Se alargó mucho',
};

export interface Conversacion {
  readonly id: string;
  readonly dia: string;
  readonly segundo: number;
  readonly cliente: Cliente;
  readonly colaId: number;
  readonly canal: Canal;
  readonly saliente: boolean;
  readonly agenteId: number | null;
  readonly perdida: boolean;
  readonly porque: string;
  readonly espera: number;
  readonly duracion: number;
  readonly motivo: Motivo;
  readonly animo: Animo;
  readonly senales: readonly Senal[];
  /** Cuántas veces ha contactado ese cliente en los siete días anteriores, contando esta. */
  readonly veces: number;
}

export interface Apunte {
  readonly t: number;
  readonly texto: string;
}

const DIAS_RECIENTES = 7;
export const OBJETIVO = 80;
const FUERA_DE_COLA: readonly string[] = ['abandonada', 'desbordada', 'colgada', 'fuera_de_horario'];
export const FUERA_DE_HORARIO = 'Llamó fuera de horario';
const PORQUE: Readonly<Record<string, string>> = {
  abandonada: 'Colgó mientras esperaba',
  desbordada: 'Nadie la cogió a tiempo',
  colgada: 'Colgó enseguida',
  fuera_de_horario: FUERA_DE_HORARIO,
};

export function motivoDelContacto(c: ContactoSim): Motivo {
  const lista = motivosDe(c.grupoId);
  const total = lista.reduce((a, x) => a + x.peso, 0);
  let x = hash(`motivo ${c.id}`) % total;
  for (const m of lista) {
    x -= m.peso;
    if (x < 0) return m;
  }
  return lista[0];
}

/** La centralita las da cola por grupo; aquí, según fueron entrando. */
const enOrden = (xs: Conversacion[]) => xs.sort((a, b) => a.segundo - b.segundo);
const terminada = (c: ContactoSim) => c.estado === 'atendida' || FUERA_DE_COLA.includes(c.estado);

@Injectable({ providedIn: 'root' })
export class Mundo {
  readonly sim = inject(SimuladorService);
  private readonly grupos = inject(GroupsStore);
  private readonly agentes = inject(AgentsStore);
  private readonly enlaces = inject(GroupAgentLinksStore);

  /** El mundo tal como estaba al abrir: los días pasados no cambian porque hoy muevas a alguien de cola. */
  private readonly deOrigen = untracked(this.sim.mundo);
  private readonly dias = new Map<string, FotoDelDia>();

  readonly colas = computed(() => this.grupos.groups());
  readonly personas = computed(() => this.agentes.agents());
  readonly hoy = computed(() => this.sim.ahora().dia);
  readonly segundo = computed(() => this.sim.ahora().segundo);
  readonly foto = this.sim.foto;

  cola = (id: number): Group | undefined => this.colas().find((g) => g.id === id);
  nombreDeCola = (id: number): string => this.cola(id)?.name ?? 'Grupo eliminado';
  persona = (id: number | null): Agent | undefined => (id == null ? undefined : this.personas().find((a) => a.id === id));
  nombreDe = (id: number | null): string => this.persona(id)?.name ?? 'Nadie';

  // ─── Conversaciones terminadas ───

  /** Un día ya cerrado, entero. Se calcula una vez. */
  fotoDe(dia: string): FotoDelDia {
    let foto = this.dias.get(dia);
    if (!foto) {
      const mundo: MundoDelSupervisor = this.deOrigen;
      const pesos = (cat: readonly (readonly [string, number])[]) => cat.map(([, p]) => p);
      foto = simularDia({
        semilla: 2026,
        dia,
        diaDeLaSemana: momentoDe(Date.parse(`${dia}T12:00:00Z`)).diaDeLaSemana,
        versiones: [{ desde: 0, mundo }],
        hasta: 86_399,
        horario: (grupoId, canal, segundo) => {
          const id = mundo.grupos.find((g) => g.id === grupoId)?.horarioDe[canal];
          const horario = id == null ? undefined : mundo.horarios.get(id);
          if (!horario) return 'abierto';
          return this.aperturaEn(horario, dia, segundo);
        },
        catalogos: { intenciones: pesos(INTENCIONES_DEL_MUNDO), tipificaciones: pesos(TIPIFICACIONES_DEL_MUNDO) },
      });
      this.dias.set(dia, foto);
    }
    return foto;
  }

  private readonly cortes = new Map<number, readonly number[]>();
  private readonly aperturas = new Map<string, Apertura>();
  /** Un día sin nada propio (ni temporada, ni festivo, ni día distinto, ni cambio de hora, ni la noche de antes) es como cualquier otro igual de la semana. */
  private readonly corrientes = new Map<string, boolean>();
  private corriente(horario: Horario, dia: string): boolean {
    const clave = `${horario.id} ${dia}`;
    let si = this.corrientes.get(clave);
    if (si == null) {
      const suyos = [...horario.specials, ...this.deOrigen.calendarios.filter((c) => horario.holidayCalendarIds.includes(c.id)).flatMap((c) => c.days)];
      const propio = (d: string) => /-(03|10)-(2[4-9]|3[01])$/.test(d) || suyos.some((x) => (x.yearly ? x.date.slice(-5) === d.slice(-5) : x.date === d));
      si = !horario.periods.length && !propio(dia) && !propio(sumarDias(dia, -1));
      this.corrientes.set(clave, si);
    }
    return si;
  }
  /** Un horario solo cambia en sus propias horas: se pregunta una vez por cada tramo del día, no por cada llamada. */
  private aperturaEn(horario: Horario, dia: string, segundo: number): Apertura {
    let cortes = this.cortes.get(horario.id);
    if (!cortes) {
      const franjas = [...horario.week.flat(), ...horario.periods.flatMap((p) => p.week.flat()), ...horario.specials.flatMap((s) => s.slots)];
      const suyos = horario.timezone === 'Europe/Madrid' ? franjas.flat() : Array.from({ length: 96 }, (_, i) => i * 15);
      this.cortes.set(horario.id, (cortes = [...new Set([0, ...suyos.map((m) => m % 1440)])].sort((a, b) => b - a)));
    }
    const minuto = Math.min(1439, Math.floor(segundo / 60));
    const desde = cortes.find((m) => m <= minuto) ?? 0;
    const clave = `${horario.id} ${this.corriente(horario, dia) ? diaDeLaSemana(dia) : dia} ${desde}`;
    let a = this.aperturas.get(clave);
    if (!a) this.aperturas.set(clave, (a = aperturaDe(horario, this.deOrigen.calendarios, instanteEnMadrid(dia, desde))));
    return a;
  }
  /** La centralita de ejemplo coge el teléfono a cualquier hora; aquí manda el horario del grupo, como en Recorridos. */
  private cerrado(c: ContactoSim, dia: string): boolean {
    if (c.canal !== 'phone' || c.direccion === 'out') return false;
    const horario = this.deOrigen.horarios.get(COLAS.find((x) => x.id === c.grupoId)?.schedules?.[0] ?? 0);
    return !!horario && this.aperturaEn(horario, dia, c.llegada) !== 'abierto';
  }
  private convertir(c: ContactoSim, dia: string): Conversacion {
    const motivo = motivoDelContacto(c);
    const cerrado = this.cerrado(c, dia);
    const perdida = cerrado || c.estado !== 'atendida';
    const espera = cerrado ? 0 : Math.max(0, (c.inicio ?? c.fin ?? c.llegada) - c.llegada);
    const dado = hash(`animo ${c.id}`) % 100;
    const enfado = motivo.enfado + (espera > 120 && c.canal === 'phone' ? 18 : 0);
    const animo: Animo = c.direccion === 'out' && dado > 6 ? 'normal' : dado < enfado * 0.55 ? 'mal' : dado > 62 ? 'bien' : 'normal';
    return {
      id: c.id,
      dia,
      segundo: c.llegada,
      cliente: clienteDe(`${c.cliente}`),
      colaId: c.grupoId,
      canal: c.canal,
      saliente: c.direccion === 'out',
      agenteId: cerrado ? null : c.agenteId,
      perdida,
      porque: PORQUE[cerrado ? 'fuera_de_horario' : c.estado] ?? '',
      espera,
      duracion: perdida ? 0 : c.duracion,
      motivo,
      animo,
      senales: [],
      veces: 1,
    };
  }

  private readonly deDias = new Map<string, readonly Conversacion[]>();
  diaEntero = (dia: string): readonly Conversacion[] => this.delDia(dia);
  private delDia(dia: string): readonly Conversacion[] {
    let lista = this.deDias.get(dia);
    if (!lista) {
      lista = enOrden(this.fotoDe(dia).contactos.filter(terminada).map((c) => this.convertir(c, dia)));
      this.deDias.set(dia, lista);
    }
    return lista;
  }

  /** Lo de hoy, que crece según pasa el día. Solo avisa cuando termina alguna más. */
  private readonly deHoy = computed(
    () => {
      const foto = this.foto();
      return foto ? enOrden(foto.contactos.filter(terminada).map((c) => this.convertir(c, foto.dia))) : [];
    },
    { equal: (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i].id) },
  );

  /** Los últimos siete días, de la más reciente a la más antigua, con lo que llama la atención de cada una. */
  readonly conversaciones = computed<readonly Conversacion[]>(() => {
    const hoy = this.hoy();
    const todas: Conversacion[] = [];
    for (let i = DIAS_RECIENTES - 1; i > 0; i--) todas.push(...this.delDia(sumarDias(hoy, -i)));
    todas.push(...this.deHoy());
    const veces = new Map<number, number>();
    const marcadas = todas.map((c): Conversacion => {
      const n = c.saliente ? 1 : (veces.get(c.cliente.id) ?? 0) + 1;
      if (!c.saliente) veces.set(c.cliente.id, n);
      const senales: Senal[] = [];
      if (c.animo === 'mal' && !c.perdida && !c.saliente) senales.push('enfado');
      if (c.colaId === 6 && !c.perdida) senales.push('baja');
      if (n >= 3) senales.push('repite');
      if (c.espera > 180 && c.canal === 'phone' && !c.saliente) senales.push('espera');
      if (c.duracion > 900 && c.canal === 'phone') senales.push('larga');
      return { ...c, veces: n, senales };
    });
    return marcadas.reverse();
  });
  conversacion = (id: string): Conversacion | undefined => this.conversaciones().find((c) => c.id === id);

  readonly revisadas = recordada<readonly string[]>('revisadas', []);
  readonly devueltas = recordada<readonly string[]>('devueltas', []);
  readonly notas = recordada<Readonly<Record<string, string>>>('notas', {});
  /** Notas clavadas en un segundo de la conversación. */
  readonly apuntes = recordada<Readonly<Record<string, readonly Apunte[]>>>('apuntes', {});

  /** Las de hoy que se quedaron sin atender, por cualquier canal en directo. */
  readonly perdidasHoy = computed(() => this.deHoy().filter((c) => c.perdida && !c.saliente && c.canal !== 'email').length);

  /** Llamadas de hoy que colgaron esperando y que nadie ha devuelto, la más antigua primero. Si volvió a llamar y se le atendió, no está. */
  readonly porDevolver = computed(() => {
    const devueltas = new Set(this.devueltas());
    const atendidoDespues = new Map<number, number>();
    const lista: Conversacion[] = [];
    for (const c of this.deHoy().toReversed()) {
      if (!c.perdida) atendidoDespues.set(c.cliente.id, c.segundo);
      else if (c.canal === 'phone' && !c.saliente && !devueltas.has(c.id) && !atendidoDespues.has(c.cliente.id) && c.porque !== PORQUE['colgada'] && c.porque !== PORQUE['fuera_de_horario']) lista.push(c);
    }
    return lista.reverse();
  });

  // ─── Lo que pasa ahora ───

  resumen(filtro: FiltroSim = {}) {
    const foto = this.foto();
    return foto ? resumen(foto, { direccion: 'in', ...filtro }, undefined, this.sim.nivelDeServicio()) : null;
  }
  readonly esperando = computed(() => {
    const foto = this.foto();
    return foto ? [...enVivo(foto, { canales: ['phone', 'chat', 'whatsapp'] }, 'esperando')].sort((a, b) => b.segundos - a.segundos) : [];
  });
  readonly hablando = computed(() => {
    const foto = this.foto();
    return foto ? enVivo(foto, {}, 'en_curso') : [];
  });

  private readonly cambios = signal<ReadonlyMap<number, number>>(new Map());
  /** Cómo está cada persona del turno ahora mismo y desde cuándo. */
  readonly equipo = computed(() => {
    const enCurso = new Map<number, (typeof hablando)[number][]>();
    const hablando = this.hablando();
    for (const c of hablando) if (c.agenteId != null) enCurso.set(c.agenteId, [...(enCurso.get(c.agenteId) ?? []), c]);
    const ahora = this.sim.ahora();
    const cambios = this.cambios();
    return this.personas()
      .filter((a) => a.id <= EN_TURNO)
      .map((a) => {
        const suyas = enCurso.get(a.id) ?? [];
        const presencia = (suyas.length ? 'hablando' : (a.presenceStatus ?? 'desconectado')) as Presencia;
        const desde = cambios.get(a.id);
        const segundos = suyas.length
          ? Math.max(...suyas.map((c) => c.segundos))
          : desde != null
            ? (ahora.ms - desde) / 1000
            : presencia === 'disponible'
              ? (hash(`${a.id} ${Math.floor(ahora.segundo / 600)}`) % 240) + (ahora.segundo % 600)
              : (14 + (hash(`pausa ${a.id}`) % 38)) * 60 + (ahora.segundo % 60);
        return { persona: a, presencia, segundos, suyas };
      });
  });

  cambiarPresencia(id: number, presencia: PresenceStatus): void {
    this.agentes.updateAgent(id, { presenceStatus: presencia });
    this.cambios.update((m) => new Map(m).set(id, this.sim.ahora().ms));
  }

  // ─── Quién atiende qué ───

  colasDe = (agenteId: number): readonly number[] => this.enlaces.linksForAgent(agenteId).filter((l) => l.active).map((l) => l.groupId);
  personasDe = (colaId: number): readonly number[] => this.enlaces.linksForGroup(colaId).filter((l) => l.active).map((l) => l.agentId);

  ponerColas(agenteId: number, colas: readonly number[], canales?: Readonly<Record<number, readonly Familia[]>>): void {
    const antes = new Map(this.enlaces.linksForAgent(agenteId).map((l) => [l.groupId, l]));
    this.enlaces.replaceLinksForAgent(
      agenteId,
      colas.map((groupId) => {
        const enlace = antes.get(groupId) ?? { agentId: agenteId, groupId, channels: this.familiasDe(groupId), active: true };
        return canales?.[groupId] ? { ...enlace, channels: canales[groupId] } : enlace;
      }),
    );
  }
  nivelesDe = (colaId: number): Readonly<Record<number, number>> => Object.fromEntries(this.enlaces.linksForGroup(colaId).flatMap((l) => (l.levels?.phone ? [[l.agentId, l.levels.phone]] : [])));
  canalesDe = (agenteId: number): Readonly<Record<number, readonly Familia[]>> => Object.fromEntries(this.enlaces.linksForAgent(agenteId).filter((l) => l.active).map((l) => [l.groupId, l.channels]));
  ponerPersonas(colaId: number, personas: readonly number[], niveles?: Readonly<Record<number, number>>): void {
    const antes = new Map(this.enlaces.linksForGroup(colaId).map((l) => [l.agentId, l]));
    this.enlaces.replaceLinksForGroup(
      colaId,
      personas.map((agentId) => {
        const enlace = antes.get(agentId) ?? { agentId, groupId: colaId, channels: this.familiasDe(colaId), active: true };
        return niveles ? { ...enlace, levels: niveles[agentId] ? { phone: niveles[agentId], chat: niveles[agentId] } : undefined } : enlace;
      }),
    );
  }
  familiasDe(colaId: number): readonly Familia[] {
    const canales = this.cola(colaId)?.channels ?? [];
    return (['phone', 'chat', 'email'] as const).filter((f) => canales.includes(f) || (f === 'chat' && canales.includes('whatsapp')));
  }

  /** El estado de cada grupo ahora mismo. */
  readonly estadoDeColas = computed(() => {
    const equipo = new Map(this.equipo().map((e) => [e.persona.id, e]));
    const esperando = this.esperando();
    const hablando = this.hablando();
    return this.colas().map((cola) => {
      const enEspera = esperando.filter((c) => c.grupoId === cola.id);
      const suyos = this.personasDe(cola.id).map((id) => equipo.get(id)).filter((e) => !!e);
      const r = this.resumen({ grupos: [cola.id], canales: ['phone', 'chat', 'whatsapp'] });
      const salientes = cola.id === 9;
      return {
        cola,
        enEspera,
        masLarga: enEspera[0]?.segundos ?? 0,
        enCurso: hablando.filter((c) => c.grupoId === cola.id).length,
        nivel: salientes ? null : (r?.nivelDeServicio ?? null),
        total: r?.total ?? 0,
        perdidas: r?.noAtendidas ?? 0,
        enTurno: suyos.length,
        libres: suyos.filter((e) => e.presencia === 'disponible').length,
        enPausa: suyos.filter((e) => e.presencia !== 'disponible' && e.presencia !== 'hablando' && e.presencia !== 'desconectado').length,
      };
    });
  });
}
export type EstadoDeCola = ReturnType<Mundo['estadoDeColas']>[number];
export type EnEquipo = ReturnType<Mundo['equipo']>[number];

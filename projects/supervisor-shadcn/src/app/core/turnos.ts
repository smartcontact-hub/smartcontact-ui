import { computed, inject, Injectable, linkedSignal } from '@angular/core';

import { recordada } from './almacen';
import { EN_TURNO } from './datos';
import { cuantos, minutosAHora, sumarDias } from './formato';
import { Historial } from './historial';
import { Mundo } from './mundo';

/** El turno de una persona, en minutos del día. */
export interface Turno {
  readonly id: number;
  readonly nombre: string;
  readonly de: number;
  readonly a: number;
  readonly descanso: number;
  readonly ausente?: boolean;
}
export interface Cuarto {
  readonly min: number;
  readonly hay: number;
  readonly hacen: number;
}

export const ABRE = 8 * 60;
export const CIERRA = 22 * 60;
export const DESCANSO = 30;
export const PASO = 15;
/** De cada hora, lo que una persona puede pasar hablando sin que se forme cola, atendiendo solo dos o tres colas. */
const OCUPACION = 0.6;
const DE_MANANA = [750, 780, 690, 780, 795, 765, 780, 720];
const DE_TARDE = [1110, 1125, 1080, 1110, 1140, 1110, 1050, 1095];

/** Quién está, a qué hora descansa y si con eso llega. Los cambios se preparan aquí y nadie se entera hasta que se avisa. */
@Injectable({ providedIn: 'root' })
export class Turnos {
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly avisados = recordada<{ dia: string; turnos: Readonly<Record<number, Partial<Turno>>> }>('turnos', { dia: '', turnos: {} });

  readonly ahora = computed(() => Math.floor(this.mundo.segundo() / 60));
  /** El turno tal como lo sabe el equipo. */
  readonly sabido = computed<readonly Turno[]>(
    () => {
      const { dia, turnos } = this.avisados();
      return this.mundo
        .personas()
        .filter((p) => p.status === 'active')
        .map((p) => {
          const manana = p.id <= EN_TURNO;
          const de = manana ? (p.id % 5 === 0 ? 9 : 8) * 60 : (p.id % 4 === 0 ? 14 : 15) * 60;
          const base = { id: p.id, nombre: p.name, de, a: de + (p.id % 9 === 0 ? 6 : 7) * 60, descanso: (manana ? DE_MANANA : DE_TARDE)[p.id % 8] };
          return dia === this.mundo.hoy() ? { ...base, ...turnos[p.id] } : base;
        });
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
  readonly turnos = linkedSignal<readonly Turno[]>(() => this.sabido());
  readonly cambiados = computed(() => {
    const antes = new Map(this.sabido().map((t) => [t.id, t]));
    return this.turnos().filter((t) => JSON.stringify(t) !== JSON.stringify(antes.get(t.id)));
  });

  /** La gente que hace falta, cada cuarto de hora: el trabajo que dio el mismo día de la semana pasada. */
  private readonly hacen = computed(() => {
    const contactos = this.mundo.fotoDe(sumarDias(this.mundo.hoy(), -7)).contactos.filter((c) => c.estado !== 'fuera_de_horario' && c.estado !== 'colgada');
    return Array.from({ length: (CIERRA - ABRE) / 30 }, (_, i) => {
      const de = (ABRE + i * 30) * 60;
      const trabajo = contactos.reduce((a, c) => {
        const empieza = c.inicio ?? c.llegada;
        return a + Math.max(0, Math.min(de + 1800, empieza + c.duracion + c.post) - Math.max(de, empieza));
      }, 0);
      return Math.ceil(trabajo / 1800 / OCUPACION);
    });
  });
  readonly cuartos = computed<readonly Cuarto[]>(() => {
    const turnos = this.turnos().filter((t) => !t.ausente);
    return Array.from({ length: (CIERRA - ABRE) / PASO }, (_, i) => {
      const min = ABRE + i * PASO;
      return { min, hay: turnos.filter((t) => t.de <= min && min < t.a && !(t.descanso <= min && min < t.descanso + DESCANSO)).length, hacen: this.hacen()[Math.floor(i / 2)] };
    });
  });
  /** Los ratos que quedan de hoy en los que falta gente, seguidos. */
  readonly huecos = computed(() => {
    const ratos: { de: number; a: number; faltan: number }[] = [];
    for (const c of this.cuartos()) {
      const faltan = c.hacen - c.hay;
      if (faltan <= 0 || c.min + PASO <= this.ahora()) continue;
      const u = ratos.at(-1);
      if (u && u.a === c.min) Object.assign(u, { a: c.min + PASO, faltan: Math.max(u.faltan, faltan) });
      else ratos.push({ de: c.min, a: c.min + PASO, faltan });
    }
    return ratos;
  });

  cambia(id: number, c: Partial<Turno>): void {
    this.turnos.update((ts) => ts.map((t) => (t.id === id ? { ...t, ...c } : t)));
  }
  descarta(): void {
    this.turnos.set(this.sabido());
  }

  /** Los descansos justos que hay que mover para tapar los huecos: los menos posibles y lo más cerca de su hora. */
  readonly arreglo = computed<ReadonlyMap<number, number>>(() => {
    const ahora = this.ahora();
    const primero = Math.ceil((ahora + 15) / PASO) * PASO;
    const sobran = new Map(this.cuartos().map((c) => [c.min, c.min + PASO <= ahora ? 0 : c.hay - c.hacen]));
    const suyos = (de: number) => Array.from({ length: DESCANSO / PASO }, (_, i) => de + i * PASO);
    const falta = (m: number) => (sobran.get(m) ?? 0) < 0;
    const nuevos = new Map<number, number>();
    for (const t of this.turnos()) {
      if (t.ausente || t.descanso <= ahora || !suyos(t.descanso).some(falta)) continue;
      const sitios = [];
      for (let de = Math.max(primero, t.de + 90); de + DESCANSO <= t.a - 30; de += PASO) if (suyos(de).every((m) => (sobran.get(m) ?? 0) > 0)) sitios.push(de);
      const [mejor] = sitios.sort((a, b) => Math.abs(a - t.descanso) - Math.abs(b - t.descanso));
      if (mejor == null) continue;
      for (const m of suyos(t.descanso)) sobran.set(m, (sobran.get(m) ?? 0) + 1);
      for (const m of suyos(mejor)) sobran.set(m, (sobran.get(m) ?? 0) - 1);
      nuevos.set(t.id, mejor);
    }
    return nuevos;
  });
  arregla(): void {
    const nuevos = this.arreglo();
    this.turnos.update((ts) => ts.map((t) => (nuevos.has(t.id) ? { ...t, descanso: nuevos.get(t.id) ?? t.descanso } : t)));
  }

  avisa(): void {
    const antes = this.avisados();
    const cambiados = this.cambiados();
    const base = antes.dia === this.mundo.hoy() ? antes.turnos : {};
    this.avisados.set({ dia: this.mundo.hoy(), turnos: { ...base, ...Object.fromEntries(cambiados.map((t) => [t.id, { de: t.de, a: t.a, descanso: t.descanso, ausente: t.ausente }])) } });
    const [uno] = cambiados;
    this.historial.registra('Equipo', cambiados.length === 1 ? `Cambió el turno de ${uno.nombre}` : `Cambió el turno de ${cuantos(cambiados.length, 'persona', 'personas')}`, () => this.avisados.set(antes), cambiados.length === 1 ? (uno.ausente ? 'Hoy no viene' : `De ${minutosAHora(uno.de)} a ${minutosAHora(uno.a)}, descanso a las ${minutosAHora(uno.descanso)}`) : undefined);
  }
}

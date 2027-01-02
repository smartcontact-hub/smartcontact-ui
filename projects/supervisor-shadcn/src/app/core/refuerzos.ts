import { computed, effect, inject, Injectable, untracked } from '@angular/core';

import { recordada } from './almacen';
import { hora, lista } from './formato';
import { Historial } from './historial';
import { Mundo } from './mundo';

/** Hasta que no espere nadie, hasta que acabe el turno o hasta que alguien lo quite a mano. */
export type Hasta = 'calma' | 'turno' | 'siempre';
export interface Refuerzo {
  readonly personaId: number;
  readonly colaId: number;
  readonly hasta: Hasta;
  /** El día y el segundo en que acaba, si es hasta el fin del turno. */
  readonly dia: string;
  readonly fin: number;
}
/** Lo que un grupo tiene que llevar vacía para que quien ayuda vuelva a lo suyo. */
const CALMA = 180;

/** Quién está echando una mano en otro grupo. Un refuerzo se acaba solo: si no, se queda puesto para siempre sin querer. */
@Injectable({ providedIn: 'root' })
export class Refuerzos {
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  readonly activos = recordada<readonly Refuerzo[]>('refuerzos', []);
  private readonly vacias = new Map<number, number>();

  readonly finDelTurno = computed(() => (this.mundo.segundo() < 15 * 3600 ? 15 : 22) * 3600);
  deCola = (personaId: number, colaId: number): Refuerzo | undefined => this.activos().find((r) => r.personaId === personaId && r.colaId === colaId);
  dura = (r: Refuerzo): string => (r.hasta === 'calma' ? 'hasta que no espere nadie' : `hasta las ${hora(r.fin)}`);

  constructor() {
    effect(() => {
      const estado = this.mundo.estadoDeColas();
      const { hoy, segundo, activos } = { hoy: this.mundo.hoy(), segundo: this.mundo.segundo(), activos: this.activos() };
      for (const e of estado) {
        if (e.enEspera.length) this.vacias.delete(e.cola.id);
        else if (!this.vacias.has(e.cola.id)) this.vacias.set(e.cola.id, segundo);
      }
      const acaban = activos.filter((r) => (r.hasta === 'turno' ? r.dia !== hoy || segundo >= r.fin : segundo - (this.vacias.get(r.colaId) ?? segundo) >= CALMA));
      if (acaban.length) untracked(() => this.vuelven(acaban));
    });
  }

  suma(colaId: number, personas: readonly number[], hasta: Hasta): void {
    const antes = this.mundo.personasDe(colaId);
    const nuevas = personas.filter((p) => !antes.includes(p));
    if (!nuevas.length) return;
    const activos = this.activos();
    this.vacias.delete(colaId);
    this.mundo.ponerPersonas(colaId, [...antes, ...nuevas]);
    const puestos = hasta === 'siempre' ? [] : nuevas.map((personaId): Refuerzo => ({ personaId, colaId, hasta, dia: this.mundo.hoy(), fin: this.finDelTurno() }));
    this.activos.set([...activos, ...puestos]);
    const nombres = lista(nuevas.map(this.mundo.nombreDe));
    const cuando = puestos[0] ? this.dura(puestos[0]) : '';
    this.historial.registra('Grupos', `${nombres} ${nuevas.length === 1 ? 'atiende' : 'atienden'} también ${this.mundo.nombreDeCola(colaId)}`, () => {
      this.activos.set(activos);
      this.mundo.ponerPersonas(colaId, antes);
    }, cuando && cuando[0].toUpperCase() + cuando.slice(1));
  }

  private vuelven(acaban: readonly Refuerzo[]): void {
    this.activos.update((xs) => xs.filter((r) => !acaban.includes(r)));
    for (const colaId of new Set(acaban.map((r) => r.colaId))) {
      const suyos = acaban.filter((r) => r.colaId === colaId);
      const ids = suyos.map((r) => r.personaId);
      this.mundo.ponerPersonas(colaId, this.mundo.personasDe(colaId).filter((p) => !ids.includes(p)));
      const nombres = lista(ids.map(this.mundo.nombreDe));
      const nombre = this.mundo.nombreDeCola(colaId);
      this.historial.registra('Grupos', `${nombres} ${ids.length === 1 ? 'deja' : 'dejan'} de reforzar ${nombre}`, undefined, suyos[0].hasta === 'calma' ? 'Ya no espera nadie' : 'Fin del turno', 'Automático');
    }
  }
}

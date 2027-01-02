import { inject, Injectable, signal } from '@angular/core';
import { hash } from '@features/simulador/centralita.core.mjs';

import { esLaborable } from './datos';
import { sumarDias } from './formato';
import { type Conversacion, Mundo } from './mundo';

export interface Semana {
  readonly lunes: string;
  readonly conversaciones: readonly Conversacion[];
}

export const SEMANAS = 8;

/** Ocho semanas enteras para Análisis: cuatro que se miran y cuatro para comparar. Se calculan de día en día,
 * sin dejar la página parada, y de la más reciente hacia atrás: con las dos primeras ya hay qué enseñar. */
@Injectable({ providedIn: 'root' })
export class Historico {
  private readonly mundo = inject(Mundo);
  readonly semanas = signal<readonly Semana[] | null>(null);
  private empezado = false;

  async prepara(): Promise<void> {
    if (this.empezado) return;
    this.empezado = true;
    const hoy = this.mundo.hoy();
    let lunes = hoy;
    while (new Date(`${lunes}T12:00:00Z`).getUTCDay() !== 1) lunes = sumarDias(lunes, -1);
    for (let s = 1; s <= SEMANAS; s++) {
      const inicio = sumarDias(lunes, -7 * s);
      const conversaciones: Conversacion[] = [];
      for (let d = 0; d < 7; d++) {
        conversaciones.push(...this.mundo.diaEntero(sumarDias(inicio, d)));
        await new Promise((r) => setTimeout(r));
      }
      this.semanas.update((xs) => [{ lunes: inicio, conversaciones }, ...(xs ?? [])]);
    }
  }
}

/**
 * Los tres minutos de la Ley de Servicios de Atención a la Clientela: por mes, qué parte de quienes pidieron una persona
 * la tuvieron antes de tres minutos. Son cifras de ejemplo.
 */
export interface MesDeLey {
  readonly mes: string;
  readonly largo: string;
  readonly llamadas: number;
  readonly aTiempo: number;
}
export function mesesDeLey(hasta: string): readonly MesDeLey[] {
  const [y, m] = hasta.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 12 + i, 1));
    const clave = d.toISOString().slice(0, 7);
    const h = hash(`ley ${clave}`);
    const verano = [6, 7].includes(d.getUTCMonth());
    return {
      mes: new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' }).format(d),
      largo: new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d),
      llamadas: 13200 + (h % 4200),
      aTiempo: Math.round((verano ? 90.2 : 94.3) * 10 + (h % 38)) / 10 + (i > 8 ? 0.6 : 0),
    };
  });
}
export const laborable = (dia: string) => esLaborable(Date.parse(`${dia}T12:00:00Z`));

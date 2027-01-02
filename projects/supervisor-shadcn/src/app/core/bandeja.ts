import { computed, inject, Injectable } from '@angular/core';

import { sumarDias } from './formato';
import { type Conversacion, Mundo, type Senal } from './mundo';
import { ReglasStore } from './reglas';

const PESO: Readonly<Record<Senal, number>> = { enfado: 3, baja: 1, repite: 2, espera: 1, larga: 1 };

/** Las conversaciones como se leen: el enfado solo se sabe si alguna automatización las ha resumido. */
@Injectable({ providedIn: 'root' })
export class Bandeja {
  private readonly mundo = inject(Mundo);
  private readonly reglas = inject(ReglasStore);

  readonly todas = computed<readonly Conversacion[]>(() =>
    this.mundo.conversaciones().map((c) => (c.senales.includes('enfado') && !this.reglas.analizada(c) ? { ...c, senales: c.senales.filter((s) => s !== 'enfado') } : c)),
  );
  private readonly porId = computed(() => new Map(this.todas().map((c) => [c.id, c])));
  una = (id: string): Conversacion | undefined => this.porId().get(id);

  /** Las que merecen una escucha: las de hoy y ayer con más de un motivo para preocuparse. Primero quien quiere irse; luego, lo último. */
  readonly porRevisar = computed(() => {
    const revisadas = new Set(this.mundo.revisadas());
    const desde = sumarDias(this.mundo.hoy(), -1);
    return this.todas()
      .filter((c) => c.dia >= desde && !c.perdida && !revisadas.has(c.id))
      .map((c) => ({ c, peso: c.senales.reduce((a, s) => a + PESO[s], 0) }))
      .filter((x) => x.peso >= 5)
      .sort((a, b) => Number(b.c.senales.includes('baja')) - Number(a.c.senales.includes('baja')) || b.c.dia.localeCompare(a.c.dia) || b.c.segundo - a.c.segundo)
      .map((x) => x.c);
  });
}

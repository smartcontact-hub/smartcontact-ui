import { computed, inject, Injectable } from '@angular/core';

import { PRESENCIAS } from '@app/core/canales';
import { cuantos, duracion, reloj } from '@app/core/formato';
import { Mundo, OBJETIVO } from '@app/core/mundo';

export interface Aviso {
  readonly id: string;
  readonly tono: 'urgente' | 'ojo';
  readonly icono: string;
  readonly titulo: string;
  readonly detalle: string;
  readonly accion: string;
  readonly hacer: { tipo: 'reforzar'; colaId: number } | { tipo: 'perdidas' } | { tipo: 'volver'; personaId: number };
}

/** Lo que va mal ahora y qué se puede hacer. De lo más urgente a lo menos, y nunca más de cuatro cosas. */
@Injectable({ providedIn: 'root' })
export class Atencion {
  private readonly mundo = inject(Mundo);

  readonly avisos = computed<readonly Aviso[]>(() => {
    const avisos: (Aviso & { peso: number })[] = [];
    for (const e of this.mundo.estadoDeColas()) {
      if (e.cola.id === 9) continue;
      const libres = e.libres ? `${cuantos(e.libres, 'libre', 'libres')}` : 'nadie libre';
      if (e.enEspera.length && e.masLarga >= 45) {
        avisos.push({
          id: `cola${e.cola.id}`, tono: 'urgente', icono: 'lucideUsers', peso: 1000 + e.masLarga * e.enEspera.length,
          titulo: `${cuantos(e.enEspera.length, 'cliente espera', 'clientes esperan')} en ${e.cola.name}`,
          detalle: `El que más, ${reloj(e.masLarga)}. Atienden ${e.enTurno}, ${libres}.`,
          accion: 'Reforzar', hacer: { tipo: 'reforzar', colaId: e.cola.id },
        });
      } else if (e.nivel != null && e.nivel < OBJETIVO - 8 && e.total >= 12) {
        avisos.push({
          id: `nivel${e.cola.id}`, tono: 'ojo', icono: 'lucideTrendingDown', peso: 100 + (OBJETIVO - e.nivel),
          titulo: `${e.cola.name} llega tarde hoy`,
          detalle: `Contesta a tiempo al ${Math.round(e.nivel)}\u00a0%. El objetivo es el ${OBJETIVO}\u00a0%.`,
          accion: 'Reforzar', hacer: { tipo: 'reforzar', colaId: e.cola.id },
        });
      }
    }
    const perdidas = this.mundo.porDevolver();
    if (perdidas.length) {
      avisos.push({
        id: 'perdidas', tono: perdidas.length > 15 ? 'urgente' : 'ojo', icono: 'lucidePhoneMissed', peso: 400,
        titulo: `${cuantos(perdidas.length, 'llamada perdida', 'llamadas perdidas')} sin devolver`,
        detalle: `La más antigua, de hace ${duracion(this.mundo.segundo() - (perdidas[0]?.segundo ?? 0))}`,
        accion: 'Ver y repartir', hacer: { tipo: 'perdidas' },
      });
    }
    for (const e of this.mundo.equipo()) {
      if (PRESENCIAS[e.presencia].pausa && e.presencia !== 'formacion' && e.segundos > 40 * 60) {
        avisos.push({
          id: `pausa${e.persona.id}`, tono: 'ojo', icono: 'lucideCoffee', peso: 50 + e.segundos / 600,
          titulo: `${e.persona.name} lleva ${duracion(e.segundos)} en pausa`,
          detalle: `${PRESENCIAS[e.presencia].nombre}. Atiende ${this.mundo.nombreDeCola(this.mundo.colasDe(e.persona.id)[0])}.`,
          accion: 'Poner libre', hacer: { tipo: 'volver', personaId: e.persona.id },
        });
      }
    }
    return avisos.sort((a, b) => b.peso - a.peso).slice(0, 4);
  });
}

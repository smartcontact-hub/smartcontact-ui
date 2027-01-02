import { createLocalStore } from '@core/services/local-store.factory';
import { computed, inject, Injectable } from '@angular/core';

import { recordada } from './almacen';
import { type Canal, CANALES } from './canales';
import { lista } from './formato';
import { type Conversacion, Mundo } from './mundo';
import { motivo } from './motivos';

export type Campo = 'cola' | 'canal' | 'persona' | 'motivo' | 'duracion' | 'espera';
export interface Condicion {
  readonly id: string;
  readonly campo: Campo;
  /** En colas, canales, personas y motivos, si tiene que ser uno de estos o ninguno. En tiempos, más o menos de. */
  readonly no: boolean;
  readonly valores: readonly (string | number)[];
  readonly segundos: number;
}
export interface Regla {
  readonly id: number;
  readonly nombre: string;
  readonly activa: boolean;
  readonly alguna: boolean;
  readonly condiciones: readonly Condicion[];
  readonly transcribir: boolean;
  readonly analizar: boolean;
  readonly avisar: string;
}
export const CAMPOS: Readonly<Record<Campo, { nombre: string; icono: string; tiempo?: boolean }>> = {
  cola: { nombre: 'El grupo', icono: 'lucideLayers' },
  canal: { nombre: 'El canal', icono: 'lucidePhone' },
  persona: { nombre: 'Quien atiende', icono: 'lucideUser' },
  motivo: { nombre: 'El motivo', icono: 'lucideTag' },
  duracion: { nombre: 'La duración', icono: 'lucideClock', tiempo: true },
  espera: { nombre: 'La espera', icono: 'lucideClock', tiempo: true },
};
/** Precios de ejemplo. */
export const PRECIO_MINUTO = 0.012;
export const PRECIO_ANALISIS = 0.02;

const c = (id: string, campo: Campo, valores: readonly (string | number)[], segundos = 60, no = false): Condicion => ({ id, campo, no, valores, segundos });
const SEMILLA: readonly Regla[] = [
  { id: 1, nombre: 'Atención y soporte', activa: true, alguna: false, condiciones: [c('a', 'cola', [1, 3]), c('b', 'duracion', [], 60)], transcribir: true, analizar: true, avisar: '' },
  { id: 2, nombre: 'Clientes que se van', activa: true, alguna: false, condiciones: [c('a', 'cola', [6])], transcribir: true, analizar: true, avisar: 'Laura Martínez' },
  { id: 3, nombre: 'Cobros y reclamaciones', activa: true, alguna: false, condiciones: [c('a', 'cola', [2, 7])], transcribir: true, analizar: true, avisar: '' },
  { id: 4, nombre: 'Lo que llega por escrito', activa: true, alguna: false, condiciones: [c('a', 'canal', ['chat', 'whatsapp'])], transcribir: false, analizar: true, avisar: '' },
  { id: 5, nombre: 'Ventas', activa: false, alguna: false, condiciones: [c('a', 'cola', [4]), c('b', 'duracion', [], 120)], transcribir: true, analizar: false, avisar: '' },
];

export function cumple(r: Pick<Regla, 'condiciones' | 'alguna'>, x: Conversacion): boolean {
  if (x.perdida) return false;
  if (!r.condiciones.length) return true;
  const una = (k: Condicion): boolean => {
    if (CAMPOS[k.campo].tiempo) {
      const t = k.campo === 'duracion' ? x.duracion : x.espera;
      return k.no ? t < k.segundos : t > k.segundos;
    }
    if (!k.valores.length) return true;
    const v = k.campo === 'cola' ? x.colaId : k.campo === 'canal' ? x.canal : k.campo === 'persona' ? (x.agenteId ?? 0) : x.motivo.id;
    return k.valores.includes(v) !== k.no;
  };
  return r.alguna ? r.condiciones.some(una) : r.condiciones.every(una);
}
/** Lo que cuesta aplicar la regla a una conversación. */
export const coste = (r: Pick<Regla, 'transcribir' | 'analizar'>, x: Conversacion) =>
  (r.transcribir && x.canal === 'phone' ? (x.duracion / 60) * PRECIO_MINUTO : 0) + (r.analizar ? PRECIO_ANALISIS : 0);

@Injectable({ providedIn: 'root' })
export class ReglasStore {
  private readonly mundo = inject(Mundo);
  private readonly store = createLocalStore<Regla>({ storageKey: 'shadcn-reglas', versionKey: 'shadcn-reglas-v', currentVersion: 1, defaults: SEMILLA });
  readonly items = this.store.items;
  cambia = (id: number, r: Partial<Regla>) => this.store.updateItem(id, r);
  anade = (r: Omit<Regla, 'id'>) => this.store.addItem(r);
  borra = (id: number) => this.store.deleteItem(id);
  repone = (r: Regla) => this.store.setItems((xs) => [...xs.filter((x) => x.id !== r.id), r].sort((a, b) => a.id - b.id));

  readonly aMano = recordada<readonly string[]>('transcritas', []);
  private readonly activas = computed(() => this.items().filter((r) => r.activa));
  reglaDe = (x: Conversacion): Regla | undefined => this.activas().find((r) => r.transcribir && cumple(r, x));
  /** Lo escrito ya es texto; lo hablado, solo si una regla o una persona lo pidió. */
  transcrita = (x: Conversacion): boolean => !x.perdida && (x.canal !== 'phone' || this.aMano().includes(x.id) || !!this.reglaDe(x));
  analizada = (x: Conversacion): boolean => !x.perdida && (this.aMano().includes(x.id) || this.activas().some((r) => r.analizar && cumple(r, x)));

  valor(campo: Campo, v: string | number): string {
    switch (campo) {
      case 'cola': return this.mundo.nombreDeCola(Number(v)).split(',')[0];
      case 'canal': return CANALES[v as Canal].nombre;
      case 'persona': return this.mundo.nombreDe(Number(v));
      default: return motivo(String(v)).nombre;
    }
  }
  /** «el grupo es Bajas y la duración pasa de 2 minutos» */
  frase(r: Pick<Regla, 'condiciones' | 'alguna'>): string {
    if (!r.condiciones.length) return 'siempre';
    return r.condiciones
      .map((k) => {
        const campo = CAMPOS[k.campo].nombre.toLowerCase();
        if (CAMPOS[k.campo].tiempo) return `${campo} ${k.no ? 'no llega a' : 'pasa de'} ${k.segundos >= 60 ? `${Math.round((k.segundos / 60) * 10) / 10} min` : `${k.segundos} s`}`.replace('.', ',');
        const nombres = k.valores.map((v) => this.valor(k.campo, v));
        return nombres.length ? `${campo} ${k.no ? 'no es' : 'es'} ${new Intl.ListFormat('es', { type: 'disjunction' }).format(nombres)}` : `${campo} es cualquiera`;
      })
      .join(r.alguna ? ' o ' : ' y ');
  }
  hace(r: Regla): string {
    return lista([...(r.transcribir ? ['transcribir'] : []), ...(r.analizar ? ['resumir', 'clasificar'] : []), ...(r.avisar ? [`avisar a ${r.avisar}`] : [])]) || 'nada todavía';
  }
}

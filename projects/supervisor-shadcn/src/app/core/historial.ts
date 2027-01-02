import { inject, Injectable, signal } from '@angular/core';
import { toast } from '@spartan-ng/brain/sonner';

import { recordada } from './almacen';
import { Mundo } from './mundo';

export type Area = 'Equipo' | 'Grupos' | 'Recorridos' | 'Automatizaciones' | 'Repositorios' | 'Ajustes' | 'Conversaciones';
export interface Cambio {
  readonly id: number;
  readonly ms: number;
  readonly quien: string;
  readonly area: Area;
  readonly texto: string;
  readonly detalle?: string;
  readonly deshecho?: boolean;
}

const HORA = 3_600_000;
const EJEMPLO: readonly (readonly [number, string, Area, string, string?])[] = [
  [2.2, 'Laura Martínez', 'Grupos', 'Subió la espera máxima de Soporte técnico', 'De 5 a 7 minutos'],
  [18.5, 'Carlos García', 'Recorridos', 'Publicó «Línea principal»', 'Opción nueva: 3, averías'],
  [22, 'Laura Martínez', 'Equipo', 'Dio de alta a Celia Montes', 'Turno de tarde, Pedidos'],
  [46, 'Patricia Nieto', 'Repositorios', 'Cambió el horario «Citas»', 'Los viernes también abre por la tarde'],
  [70, 'Mario Vidal', 'Ajustes', 'Dio acceso a Alberto Cruz', 'Solo lectura'],
];

const HECHO: Readonly<Record<string, string>> = {
  Publicó: 'publicado', Creó: 'creado', Cambió: 'cambiado', Eliminó: 'eliminado', Duplicó: 'duplicado', Encendió: 'encendido', Apagó: 'apagado', Puso: 'puesto', Paró: 'parado', Dio: 'dado', Pidió: 'pedido',
};
const enSegunda = (texto: string) => texto.replace(/^\p{Lu}\p{L}+/u, (v) => (HECHO[v] ? `Has ${HECHO[v]}` : v));

/** Lo que se ha tocado, quién y cuándo. Cada cambio se puede deshacer desde el aviso o desde Ajustes › Historial. */
@Injectable({ providedIn: 'root' })
export class Historial {
  private readonly mundo = inject(Mundo);
  readonly cambios = recordada<readonly Cambio[]>(
    'historial',
    EJEMPLO.map(([horas, quien, area, texto, detalle], i) => ({ id: -i - 1, ms: this.mundo.sim.ahora().ms - horas * HORA, quien, area, texto, detalle })),
  );
  private readonly vueltas = signal<ReadonlyMap<number, () => void>>(new Map());
  readonly reversibles = this.vueltas.asReadonly();

  /** El historial cuenta quién lo hizo; el aviso se lo dice a quien lo acaba de hacer. */
  registra(area: Area, texto: string, deshacer?: () => void, detalle?: string, quien = 'Mario Vidal'): void {
    const id = Math.max(0, ...this.cambios().map((c) => c.id)) + 1;
    this.cambios.update((xs) => [{ id, ms: this.mundo.sim.ahora().ms, quien, area, texto, detalle }, ...xs].slice(0, 200));
    if (deshacer) this.vueltas.update((m) => new Map(m).set(id, deshacer));
    toast(enSegunda(texto), { description: detalle, action: deshacer ? { label: 'Deshacer', onClick: () => this.deshace(id) } : undefined });
  }

  deshace(id: number): void {
    const vuelta = this.vueltas().get(id);
    if (!vuelta) return;
    vuelta();
    this.vueltas.update((m) => {
      const n = new Map(m);
      n.delete(id);
      return n;
    });
    this.cambios.update((xs) => xs.map((c) => (c.id === id ? { ...c, deshecho: true } : c)));
    toast('Cambio deshecho');
  }
}

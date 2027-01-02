import { DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';

export type Modo = 'claro' | 'oscuro' | 'sistema';
export const COLORES = [
  { id: 'petroleo', nombre: 'Petróleo', marco: 'oklch(0.27 0.042 196)', punto: 'oklch(0.82 0.13 78)' },
  { id: 'cobalto', nombre: 'Cobalto', marco: 'oklch(0.262 0.075 266)', punto: 'oklch(0.86 0.16 95)' },
  { id: 'ciruela', nombre: 'Ciruela', marco: 'oklch(0.255 0.065 345)', punto: 'oklch(0.83 0.11 20)' },
  { id: 'girasol', nombre: 'Girasol', marco: 'oklch(0.885 0.155 93)', punto: 'oklch(0.25 0.03 90)' },
  { id: 'grafito', nombre: 'Grafito', marco: 'oklch(0.97 0 0)', punto: 'oklch(0.205 0 0)' },
  {
    id: 'aero',
    nombre: 'Frutiger Aero',
    marco: "url('/aero/pompa.svg') 76% 30% / 1.5rem no-repeat, url('/aero/pradera.svg') left bottom / auto 1.9rem no-repeat, linear-gradient(#7cc1ee, #dff1fd)",
    punto: 'radial-gradient(circle at 35% 25%, #fff, #37a0e6 45%, #0b5ea8)',
  },
] as const;
export type Color = (typeof COLORES)[number]['id'];

const leer = (clave: string): string | null => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};
const escribir = (clave: string, valor: string): void => {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // almacenamiento bloqueado: el tema dura lo que la página
  }
};

@Injectable({ providedIn: 'root' })
export class Tema {
  private readonly documento = inject(DOCUMENT);
  private readonly sistemaOscuro = this.documento.defaultView?.matchMedia('(prefers-color-scheme: dark)');
  private readonly delSistema = signal(this.sistemaOscuro?.matches ?? false);

  readonly modo = signal<Modo>((leer('shadcn-modo') as Modo | null) ?? 'sistema');
  readonly color = signal<Color>((leer('shadcn-color') as Color | null) ?? 'petroleo');
  readonly oscuro = signal(false);

  constructor() {
    this.sistemaOscuro?.addEventListener('change', (e) => this.delSistema.set(e.matches));
    effect(() => {
      const oscuro = this.modo() === 'oscuro' || (this.modo() === 'sistema' && this.delSistema());
      const raiz = this.documento.documentElement;
      raiz.classList.add('sin-transiciones');
      raiz.classList.toggle('dark', oscuro);
      raiz.dataset['color'] = this.color();
      void raiz.offsetHeight;
      requestAnimationFrame(() => raiz.classList.remove('sin-transiciones'));
      this.oscuro.set(oscuro);
      escribir('shadcn-modo', this.modo());
      escribir('shadcn-color', this.color());
    });
  }
}

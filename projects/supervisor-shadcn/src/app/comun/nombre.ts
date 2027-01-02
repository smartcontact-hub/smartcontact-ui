import { booleanAttribute, Component, computed, input, model, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { Texto } from './piezas';

const CAMPO = 'hover:bg-muted/70 focus:bg-muted/70 focus-visible:ring-ring/50 -ms-2 field-sizing-content max-w-full rounded-lg bg-transparent px-2 text-ellipsis outline-none transition-[background-color] duration-100 focus-visible:ring-3';

/** El nombre y la descripción de lo que está abierto: se escriben ahí mismo, en todas las fichas igual. */
@Component({
  selector: 'app-nombre',
  imports: [NgIcon, Texto],
  host: { class: 'flex items-start gap-4' },
  template: `
    <ng-content select="[cara]" />
    <div class="min-w-0 flex-1 in-data-[apila]:@max-xl:basis-full">
      <h1 [class]="fijo() ? 'titulo truncate font-medium ' + letra() : 'sr-only'">{{ nombre() || 'Sin nombre' }}</h1>
      @if (!fijo()) {
        <div class="group/nombre flex items-center gap-1.5">
          <input [class]="campo + ' titulo font-medium ' + letra()" [(appTexto)]="nombre" [attr.aria-label]="etiqueta()" [placeholder]="ejemplo()" [size]="largo()" autocomplete="off" (focus)="antes = nombre()" (blur)="nombre() !== antes && deja.emit(nombre())" (keydown.enter)="suelta($event)" (keydown.escape)="nombre.set(antes); suelta($event)" />
          <ng-icon name="lucidePencil" class="text-muted-foreground/60 shrink-0 text-sm transition-opacity duration-100 group-focus-within/nombre:opacity-0" aria-hidden="true" />
        </div>
      }
      @if (descripcion() !== null) {
        <textarea rows="1" [class]="campo + ' text-muted-foreground focus:text-foreground placeholder:text-muted-foreground/70 mt-0.5 min-w-52 resize-none py-1 text-sm block'" [appTexto]="descripcion() ?? ''" (appTextoChange)="descripcion.set($event)" aria-label="Descripción" placeholder="Añade una descripción" autocomplete="off" (focus)="antes = descripcion() ?? ''" (keydown.enter)="suelta($event)" (keydown.escape)="descripcion.set(antes); suelta($event)"></textarea>
      }
      <div class="text-muted-foreground mt-1 flex items-baseline gap-x-2 text-sm empty:hidden"><ng-content select="[estado]" /></div>
    </div>
    <ng-content />
  `,
})
export class Nombre {
  readonly nombre = model.required<string>();
  /** Si es null, esto no lleva descripción. */
  readonly descripcion = model<string | null>(null);
  readonly fijo = input(false);
  readonly etiqueta = input('Nombre');
  readonly ejemplo = input('Ponle un nombre');
  /** Dentro de la barra de arriba, del tamaño de la barra. */
  readonly corto = input(false, { transform: booleanAttribute });
  /** Al salir del campo con otro nombre. */
  readonly deja = output<string>();
  protected readonly letra = computed(() => (this.corto() ? 'min-w-20 h-8 text-sm' : 'titulo-escrito min-w-32 text-2xl tracking-tight'));
  protected readonly campo = CAMPO;
  protected antes = '';
  protected readonly largo = computed(() => Math.min(40, Math.max(12, this.nombre().length + 1)));
  /** Enter deja lo escrito; Escape vuelve a lo que había. */
  protected suelta(e: Event): void {
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).blur();
  }
}

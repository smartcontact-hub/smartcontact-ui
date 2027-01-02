import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { signal } from '@angular/core';

import { alternar } from '@app/core/almacen';
import { plano } from '@app/core/formato';

import { type Opcion, Texto } from './piezas';

/** Elegir varias cosas de una lista larga: un botón que enseña lo elegido y se abre para marcar. */
@Component({
  selector: 'app-filtro',
  imports: [HlmPopoverImports, HlmButton, HlmCheckboxImports, HlmInputImports, NgIcon, Texto],
  host: { class: 'inline-flex' },
  template: `
    <hlm-popover align="start" sideOffset="6">
      <button hlmBtn hlmPopoverTrigger variant="outline" [class]="accion() || !valores().length ? '' : 'font-normal'" [attr.aria-label]="accion() || !valores().length ? null : nombre() + ': ' + elegido()">
        @if (accion() || !valores().length) { <ng-icon name="lucidePlus" />{{ nombre() }} }
        @else { <span class="max-w-56 truncate">{{ elegido() }}</span><ng-icon name="lucideChevronDown" class="text-muted-foreground" /> }
      </button>
      <hlm-popover-content [nombre]="nombre()" *hlmPopoverPortal="let ctx" class="w-60 gap-1 p-1.5">
        @if (opciones().length > 8) { <input hlmInput [(appTexto)]="busca" class="mb-1 h-8" [placeholder]="'Buscar'" [attr.aria-label]="'Buscar en ' + nombre()" /> }
        <div class="relative max-h-64 overflow-y-auto" role="group" [attr.aria-label]="nombre()">
          @for (o of visibles(); track o.valor) {
            <label class="hover:bg-muted flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm">
              <hlm-checkbox [checked]="valores().includes(o.valor)" (checkedChange)="toca(o.valor)" [aria-label]="o.texto" />
              <span class="min-w-0 flex-1 truncate">{{ o.texto }}</span>
              @if (cuentas()?.get(o.valor); as n) { <span class="text-muted-foreground text-xs tabular-nums">{{ n }}</span> }
            </label>
          } @empty { <p class="text-muted-foreground p-2 text-sm">Nada con ese nombre</p> }
        </div>
        @if (valores().length) { <button hlmBtn variant="ghost" size="sm" class="w-full" (click)="valores.set([])">Quitar todos</button> }
      </hlm-popover-content>
    </hlm-popover>
  `,
})
export class Filtro {
  readonly nombre = input.required<string>();
  /** Lo elegido ya se ve al lado: el botón solo dice lo que hace. */
  readonly accion = input(false, { transform: booleanAttribute });
  readonly opciones = input.required<readonly Opcion<string | number>[]>();
  readonly cuentas = input<ReadonlyMap<string | number, number> | null>(null);
  readonly valores = model<readonly (string | number)[]>([]);
  protected readonly busca = signal('');
  protected readonly visibles = computed(() => this.opciones().filter((o) => plano(o.texto).includes(plano(this.busca()))));
  protected readonly elegido = computed(() => {
    const [primero, segundo, ...mas] = this.valores().map((v) => this.opciones().find((o) => o.valor === v)?.texto.split(',')[0] ?? '');
    return mas.length ? `${primero} y ${mas.length + 1} más` : segundo ? `${primero} y ${segundo}` : primero;
  });
  protected toca(v: string | number): void {
    this.valores.update((xs) => alternar(xs, v));
  }
}

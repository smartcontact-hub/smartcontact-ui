import { booleanAttribute, Component, input, model, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';

import { Texto } from './piezas';

/** La cabeza de una ficha: volver, su nombre (que se escribe ahí mismo), una línea de estado y sus acciones. */
@Component({
  selector: 'app-cabeza',
  imports: [RouterLink, NgIcon, HlmButton, HlmDropdownMenuImports, Texto],
  host: { class: 'flex items-start gap-2' },
  template: `
    <a hlmBtn variant="ghost" size="icon-sm" class="mt-0.5 -ms-2" [routerLink]="volver()" [attr.aria-label]="'Volver a ' + volverA()"><ng-icon name="lucideArrowLeft" /></a>
    <div class="min-w-0 flex-1">
      <h1 [class]="fijo() ? 'truncate text-2xl font-medium tracking-tight' : 'sr-only'">{{ nombre() || 'Sin nombre' }}</h1>
      @if (!fijo()) {
        <div class="group/nombre flex items-center gap-1">
          <input class="hover:bg-muted/70 focus:bg-muted/70 focus-visible:ring-ring/50 -ms-2 field-sizing-content max-w-full min-w-40 rounded-lg bg-transparent px-2 text-2xl font-medium tracking-tight text-ellipsis outline-none focus-visible:ring-3" [(appTexto)]="nombre" aria-label="Nombre" placeholder="Ponle un nombre" autocomplete="off" />
          <ng-icon name="lucidePencil" class="text-muted-foreground/70 shrink-0 text-sm group-focus-within/nombre:opacity-0" aria-hidden="true" />
        </div>
      }
      <div class="text-muted-foreground mt-1 flex items-center gap-x-2 text-sm"><ng-content select="[estado]" /></div>
    </div>
    <div class="flex shrink-0 items-center gap-2"><ng-content /><button hlmBtn variant="ghost" size="icon" [hlmDropdownMenuTrigger]="mas" align="end" aria-label="Más acciones"><ng-icon name="lucideEllipsis" /></button></div>
    <ng-template #mas>
      <hlm-dropdown-menu class="w-44"><button hlmDropdownMenuItem variant="destructive" (triggered)="elimina.emit()"><ng-icon name="lucideTrash2" />Eliminar</button></hlm-dropdown-menu>
    </ng-template>
  `,
})
export class Cabeza {
  readonly nombre = model.required<string>();
  readonly volver = input.required<string>();
  readonly volverA = input.required<string>();
  readonly fijo = input(false, { transform: booleanAttribute });
  readonly elimina = output<void>();
}

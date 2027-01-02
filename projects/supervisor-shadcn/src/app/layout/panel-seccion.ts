import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';

import { Aqui, type Sitio } from '@app/core/mapa';

/** Lo que hay dentro de una sección de configurar, al lado del menú y siempre a la vista mientras se edita. */
@Component({
  selector: 'app-panel-seccion',
  imports: [RouterLink, NgIcon, HlmSeparatorImports, HlmSidebarImports],
  host: { class: 'bg-muted/35 flex w-54 shrink-0 flex-col border-e' },
  template: `
    @if (aqui.seccion(); as s) {
      <div class="flex h-13 shrink-0 items-center gap-2 border-b px-4">
        <button hlmSidebarTrigger class="text-muted-foreground -ms-1.5" aria-label="Mostrar u ocultar el menú"></button>
        <hlm-separator orientation="vertical" class="me-1.5 h-4! self-center!" />
        <span class="truncate text-sm font-medium tracking-tight">{{ s.nombre }}</span>
      </div>
      <nav [attr.aria-label]="s.nombre" class="sin-barra min-h-0 flex-1 overflow-y-auto p-2.5">
        <div class="desliza desliza-panel space-y-4">
          @for (g of grupos(); track g.nombre) {
            <div>
              @if (g.nombre) { <h2 class="text-muted-foreground px-2.5 pt-1 pb-1.5 text-xs">{{ g.nombre }}</h2> }
              <ul class="grid gap-px">
                @for (x of g.sitios; track x.ruta) {
                  <li><a [routerLink]="x.ruta" [attr.aria-current]="aqui.pagina() === x ? 'page' : null" class="hover:bg-foreground/5 focus-visible:ring-ring/50 aria-[current=page]:bg-foreground/8 flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none focus-visible:ring-3 aria-[current=page]:font-medium"><ng-icon [name]="x.icono" class="shrink-0 text-base" [class]="aqui.pagina() === x ? 'text-primary' : 'text-muted-foreground'" /><span class="truncate">{{ x.nombre }}</span></a></li>
                }
              </ul>
            </div>
          }
        </div>
      </nav>
    }
  `,
})
export class PanelSeccion {
  protected readonly aqui = inject(Aqui);
  protected readonly grupos = computed(() => {
    const dentro: readonly Sitio[] = this.aqui.seccion()?.dentro ?? [];
    return [...new Set(dentro.map((x) => x.grupo ?? ''))].map((nombre) => ({ nombre, sitios: dentro.filter((x) => (x.grupo ?? '') === nombre) }));
  });
}

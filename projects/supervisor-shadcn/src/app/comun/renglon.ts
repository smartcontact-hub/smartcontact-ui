import { booleanAttribute, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmItemImports } from '@spartan-ng/helm/item';

import { Viaje } from '@app/core/viaje';

/**
 * Una fila de lista, la misma en todas las pantallas: delante la cara o el icono, el nombre con una línea debajo
 * y a la derecha los datos. Se abre pulsando en cualquier parte; los botones de dentro van en `[acciones]`.
 */
@Component({
  selector: 'app-renglon',
  imports: [RouterLink, NgIcon, HlmItemImports],
  host: { class: 'border-border/60 block border-b last:border-b-0', role: 'listitem' },
  template: `
    <div hlmItem size="sm" class="group/fila -mx-3 w-auto flex-nowrap gap-3 border-0 py-3" [class]="abrible() ? 'hover:bg-muted/60 relative' : ''">
      <ng-content select="[delante]" />
      <ng-content select="[cara]" />
      <div hlmItemContent class="min-w-0 gap-0.5">
        <h2 class="truncate leading-snug" [class]="apagado() ? 'text-muted-foreground font-normal' : 'font-medium'">
          @if (ruta(); as r) { <a [routerLink]="r" [class]="enlace + (viaja() ? ' titulo' : '')" (click)="viaje.a.set(clave())">{{ titulo() }}</a> }
          @else if (abrible()) { <button type="button" [class]="enlace" (click)="abre.emit()">{{ titulo() }}</button> }
          @else { {{ titulo() }} }
          <ng-content select="[junto]" />
        </h2>
        @if (detalle()) { <p class="text-muted-foreground @max-xl:line-clamp-2 @xl:truncate">{{ detalle() }}</p> }
        <ng-content select="[debajo]" />
      </div>
      <ng-content />
      <div class="peer relative z-10 flex shrink-0 items-center gap-1 empty:hidden"><ng-content select="[acciones]" /></div>
      @if (abrible()) { <span class="text-muted-foreground/60 -me-1 flex shrink-0 text-base peer-[:not(:empty)]:hidden @2xl:hidden" aria-hidden="true"><ng-icon name="lucideChevronRight" /></span> }
    </div>
  `,
})
export class Renglon {
  protected readonly viaje = inject(Viaje);
  readonly titulo = input.required<string>();
  readonly detalle = input<string | null | undefined>('');
  /** A dónde lleva. Si no lleva a ninguna página pero se abre, se escucha `abre`. */
  readonly ruta = input<readonly (string | number)[] | null>(null);
  readonly pulsable = input(false, { transform: booleanAttribute });
  readonly apagado = input<boolean | undefined>(false);
  readonly abre = output<void>();
  protected readonly enlace = 'focus-visible:after:ring-ring/50 rounded-sm text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3';
  protected readonly abrible = computed(() => !!this.ruta() || this.pulsable());
  protected readonly clave = computed(() => (this.ruta() ?? []).join('/'));
  protected readonly viaja = computed(() => !!this.clave() && this.viaje.a() === this.clave());
}

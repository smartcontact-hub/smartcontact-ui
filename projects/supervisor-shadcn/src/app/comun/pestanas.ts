import { afterNextRender, Component, ElementRef, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Pestañas que son páginas: el aspecto de Tabs con enlaces de verdad. */
@Component({
  selector: 'app-pestanas',
  imports: [RouterLink, RouterLinkActive],
  host: { class: 'sin-barra -mx-4 block overflow-x-auto px-4' },
  template: `
    <nav class="bg-muted text-muted-foreground inline-flex h-8 items-center rounded-lg p-[3px]" [attr.aria-label]="nombre()">
      @for (e of enlaces(); track e.ruta) {
        <a [routerLink]="e.ruta" routerLinkActive="bg-background text-foreground shadow-sm dark:bg-input/30" [routerLinkActiveOptions]="exacta" ariaCurrentWhenActive="page"
          class="hover:text-foreground focus-visible:ring-ring/50 inline-flex h-full items-center rounded-md px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3">{{ e.nombre }}</a>
      }
    </nav>
  `,
})
export class Pestanas {
  constructor() {
    // En el móvil la pestaña elegida puede quedar fuera por la derecha.
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => setTimeout(() => el.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })));
  }
  protected readonly exacta = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' } as const;
  readonly nombre = input('');
  readonly enlaces = input.required<readonly { ruta: string; nombre: string }[]>();
}

import { computed, Directive, inject, Injectable } from '@angular/core';
import { HlmSidebarService } from '@spartan-ng/helm/sidebar';

/** Por dónde salen los paneles: por la derecha en el escritorio; en el móvil desde abajo, y se cierran arrastrándolos. */
@Injectable({ providedIn: 'root' })
export class Panel {
  readonly movil = inject(HlmSidebarService).isMobile;
  readonly lado = computed(() => (this.movil() ? 'bottom' : 'right'));
  readonly clase = 'data-[vaul-drawer-direction=bottom]:max-h-[88svh] data-[vaul-drawer-direction=bottom]:rounded-t-2xl data-[vaul-drawer-direction=right]:w-full data-[vaul-drawer-direction=right]:shadow-xl ';
}

/** Con ratón un panel no se arrastra: seleccionar texto dentro lo cerraría. */
@Directive({ selector: '[appPanelFijo]', host: { class: 'contents', '(pointerdown)': 'quieto($event)' } })
export class PanelFijo {
  private readonly panel = inject(Panel);
  protected quieto(e: Event): void {
    if (!this.panel.movil()) e.stopPropagation();
  }
}

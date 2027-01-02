import { Component, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';

/** Aparece solo cuando hay algo que guardar. ⌘S también guarda. */
@Component({
  selector: 'app-guardar',
  imports: [HlmButton],
  host: { class: 'pointer-events-none sticky bottom-0 z-20 mt-auto block', '(document:keydown)': 'tecla($event)' },
  template: `
    @if (cambiado()) {
      <div class="bg-popover pointer-events-auto mx-auto mb-4 flex w-[calc(100%-2rem)] max-w-xl items-center gap-2 rounded-xl border p-2 ps-4 shadow-lg entra" role="region" aria-label="Cambios sin guardar">
        <span class="flex-1 truncate text-sm">{{ texto() }}</span>
        <button hlmBtn variant="ghost" (click)="descarta.emit()">Descartar</button>
        <button hlmBtn [disabled]="!valido()" (click)="guarda.emit()">Guardar</button>
      </div>
    }
  `,
})
export class BarraGuardar {
  readonly cambiado = input.required<boolean>();
  readonly valido = input(true);
  readonly texto = input('Cambios sin guardar');
  readonly guarda = output<void>();
  readonly descarta = output<void>();
  protected tecla(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (this.cambiado() && this.valido()) this.guarda.emit();
    }
  }
}

import { booleanAttribute, Component, computed, input } from '@angular/core';
import { partirMedianoche, type Semana } from '@features/admin/repositories/state/horarios.core.mjs';

export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;

/** Una semana de un vistazo: siete líneas de veinticuatro horas con lo abierto pintado. */
@Component({
  selector: 'app-semana',
  host: { class: 'block', role: 'img', '[attr.aria-label]': 'texto()' },
  template: `
    <div class="grid" [class]="corta() ? 'gap-0.5' : 'gap-1'">
      @for (d of dias(); track $index) {
        <div class="bg-muted relative overflow-hidden rounded-full" [class]="corta() ? 'h-[3px]' : 'h-1.5'">
          @for (f of d; track $index) { <span class="bg-primary/75 absolute inset-y-0 rounded-full" [style.left.%]="f.x" [style.width.%]="f.w"></span> }
        </div>
      }
    </div>
  `,
})
export class SemanaMini {
  readonly semana = input.required<Semana>();
  readonly texto = input('');
  /** En una fila de lista, más baja. */
  readonly corta = input(false, { transform: booleanAttribute });
  protected readonly dias = computed(() => partirMedianoche(this.semana()).map((d) => d.map(([a, b]) => ({ x: (a / 1440) * 100, w: ((b - a) / 1440) * 100 }))));
}

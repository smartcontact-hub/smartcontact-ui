import { Component, computed, inject, input } from '@angular/core';

import { cuantos, duracion, num, pct } from '@app/core/formato';
import { FUERA_DE_HORARIO, Mundo } from '@app/core/mundo';

const CORTES = [10, 20, 30, 60, 120, 180, 240, 300, 420, 600, Infinity];
export const OBJETIVOS = [10, 20, 30, 60, 120].map((s) => ({ valor: s, texto: duracion(s) }));
export const MAXIMOS = [60, 120, 180, 240, 300, 420, 600].map((s) => ({ valor: s, texto: duracion(s) }));

/** Cuánto esperó de verdad cada llamada de la semana, partido por lo que se está configurando. Cambia al mover el objetivo o el máximo. */
@Component({
  selector: 'app-esperas',
  host: { class: 'block' },
  template: `
    @if (total()) {
      <p class="text-sm">{{ frase() }}</p>
      @if (barras().length) {
      <h3 class="mt-6 text-sm font-medium">Solo las que esperaron más de 10 segundos</h3>
      <div class="mt-3 flex h-36 items-end gap-0.5" role="img" aria-label="Las que esperaron más de 10 segundos, según cuánto">
        @for (b of barras(); track b.hasta) {
          <div class="group relative flex h-full flex-1 flex-col justify-end gap-0.5" [class.opacity-40]="b.fuera" [title]="b.titulo">
            <span class="text-muted-foreground mb-0.5 text-center text-xs tabular-nums @max-xl:hidden">{{ b.n ? num(b.n) : '' }}</span>
            @if (b.altoPerdidas) { <span class="bg-destructive/80 w-full rounded-t-[4px]" [style.height.%]="b.altoPerdidas"></span> }
            @if (b.altoAtendidas) { <span class="w-full" [class]="(b.aTiempo ? 'bg-primary ' : 'bg-primary/35 ') + (b.altoPerdidas ? '' : 'rounded-t-[4px]')" [style.height.%]="b.altoAtendidas"></span> }
          </div>
        }
      </div>
      <div class="text-muted-foreground flex gap-0.5 border-t pt-1.5 text-xs tabular-nums" aria-hidden="true">
        @for (b of barras(); track b.hasta) { <span class="flex-1 text-right" [class]="(b.esObjetivo || b.esMaximo ? 'text-foreground font-medium ' : '@max-xl:invisible ') + 'whitespace-nowrap'">{{ b.etiqueta }}</span> }
      </div>
      <ul class="text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <li class="flex items-center gap-1.5"><span class="bg-primary size-2.5 rounded-[3px]"></span>Contestada a tiempo</li>
        <li class="flex items-center gap-1.5"><span class="bg-primary/35 size-2.5 rounded-[3px]"></span>Contestada tarde</li>
        <li class="flex items-center gap-1.5"><span class="bg-destructive/80 size-2.5 rounded-[3px]"></span>Se perdió</li>
      </ul>
      }
    } @else { <p class="text-muted-foreground text-sm">Aún no ha entrado ninguna llamada en este grupo</p> }
  `,
})
export class Esperas {
  readonly cola = input.required<number>();
  readonly objetivo = input.required<number>();
  readonly maximo = input.required<number>();
  private readonly mundo = inject(Mundo);
  protected readonly num = num;
  private readonly suyas = computed(() => this.mundo.conversaciones().filter((c) => c.colaId === this.cola() && c.canal === 'phone' && !c.saliente && c.porque !== FUERA_DE_HORARIO));
  protected readonly total = computed(() => this.suyas().length);
  protected readonly barras = computed(() => {
    const xs = CORTES.slice(1).map((hasta, i) => {
      const suyas = this.suyas().filter((c) => c.espera >= CORTES[i] && c.espera < hasta);
      return { desde: CORTES[i], hasta, n: suyas.length, perdidas: suyas.filter((c) => c.perdida).length };
    });
    const ultima = xs.findLastIndex((x) => x.n > 0);
    if (ultima < 0) return [];
    const tope = Math.max(1, ...xs.map((x) => x.n));
    return xs
      .filter((x, i) => i <= ultima || x.desde < this.maximo())
      .map((x) => ({
        ...x,
        aTiempo: x.hasta <= this.objetivo(),
        fuera: x.desde >= this.maximo(),
        esObjetivo: x.hasta === this.objetivo(),
        esMaximo: x.hasta === this.maximo(),
        etiqueta: Number.isFinite(x.hasta) ? duracion(x.hasta) : 'más',
        altoPerdidas: (x.perdidas / tope) * 80,
        altoAtendidas: ((x.n - x.perdidas) / tope) * 80,
        titulo: `${Number.isFinite(x.hasta) ? `Entre ${duracion(x.desde)} y ${duracion(x.hasta)}` : `Más de ${duracion(x.desde)}`}: ${cuantos(x.n, 'llamada', 'llamadas')}, ${x.perdidas} perdidas`,
      }));
  });
  protected readonly frase = computed(() => {
    const xs = this.suyas();
    const aTiempo = xs.filter((c) => !c.perdida && c.espera < this.objetivo()).length;
    const llegan = xs.filter((c) => c.espera >= this.maximo()).length;
    const esperaron = xs.filter((c) => c.espera >= 10).length;
    return `De ${cuantos(xs.length, 'llamada', 'llamadas')} en siete días, el ${pct(aTiempo < xs.length ? Math.min(99, (aTiempo / Math.max(1, xs.length)) * 100) : 100)} se contestó antes de ${duracion(this.objetivo())}. ${esperaron && esperaron < xs.length ? `Casi todas al momento: solo ${esperaron === 1 ? 'una esperó' : `${num(esperaron)} esperaron`} más de 10 s. ` : ''}${llegan ? `Con este máximo, ${cuantos(llegan, 'habría salido', 'habrían salido')} del grupo sin que nadie contestase.` : 'Ninguna llegó al máximo.'}`;
  });
}

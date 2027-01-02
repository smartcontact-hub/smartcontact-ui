import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmHoverCardImports } from '@spartan-ng/helm/hover-card';
import type { Horario } from '@features/admin/repositories/state/horarios.core.mjs';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';

import { comoEsta, diasQueVienen } from '@app/core/abre';
import { diaCorto, lista } from '@app/core/formato';
import { Mundo } from '@app/core/mundo';

export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;
export const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

/** Los siete días que vienen, en pequeño: hoy es el primero, cada columna es un día, las horas van de arriba abajo y la raya es ahora. */
@Component({
  selector: 'app-semana',
  host: { class: 'block w-20 @xl:w-28', 'aria-hidden': 'true' },
  template: `
    @let parado = horario().status === 'inactive';
    <div class="grid grid-cols-7 gap-0.5 @xl:gap-[3px]">
      @for (d of dias(); track d.iso) {
        <div class="text-center">
          <div class="relative h-7">
            <div class="absolute inset-0 overflow-hidden rounded-[3px]" [class]="d.motivo ? 'rayado bg-warning/25' : 'bg-muted'">
              <span class="bg-foreground/10 absolute inset-x-0 top-1/2 h-px"></span>
              @for (f of d.tramos; track $index) { <span class="absolute inset-x-0 min-h-[3px] rounded-[2px]" [class]="parado ? 'bg-muted-foreground/40' : 'bg-primary/70'" [style.top.%]="f.desde" [style.height.%]="f.alto"></span> }
            </div>
            @if ($first && !parado) { <span class="bg-foreground absolute -inset-x-0.5 h-0.5 rounded-full" [style.top.%]="ahora()"></span> }
          </div>
          <div class="mt-1 text-[0.6875rem] leading-none" [class]="$first ? 'text-foreground font-semibold' : 'text-muted-foreground'">{{ letras[d.dia] }}</div>
        </div>
      }
    </div>
  `,
})
export class SemanaMini {
  private readonly mundo = inject(Mundo);
  private readonly festivos = inject(FestivosStore);
  readonly horario = input.required<Horario>();
  protected readonly letras = LETRAS;
  protected readonly ahora = computed(() => Math.floor((this.mundo.segundo() / 86400) * 50) * 2);
  protected readonly dias = computed(() => diasQueVienen(this.horario(), this.mundo.hoy(), 7, this.festivos.items()));
}

/** Los próximos siete días tal como van a ser, con festivos, días sueltos y temporadas ya aplicados. */
@Component({
  selector: 'app-siete-dias',
  host: { class: 'block' },
  template: `
    <p class="flex items-center gap-2 text-sm"><span class="size-2 shrink-0 rounded-full" [class]="estado().abierto ? 'bg-success' : 'bg-muted-foreground/40'"></span>{{ estado().texto }}</p>
    <div class="text-muted-foreground mt-3 grid grid-cols-[1.125rem_repeat(7,minmax(0,1fr))] gap-x-[3px] text-[0.6875rem] leading-none tabular-nums" aria-hidden="true">
      <span></span>
      @for (d of dias(); track d.iso) { <span class="pb-1.5 text-center" [class]="$first ? 'text-foreground font-semibold' : ''">{{ $first ? 'Hoy' : letras[d.dia] + ' ' + d.n }}</span> }
      <div class="relative h-44">@for (h of horas; track h) { <span class="absolute end-0.5 -translate-y-1/2 first:translate-y-0 last:-translate-y-full" [style.top.%]="(h / 24) * 100">{{ h }}</span> }</div>
      @for (d of dias(); track d.iso; let hoy = $first) {
        <div class="relative h-44 overflow-hidden rounded-md" [class]="d.motivo ? 'rayado bg-warning/15' : 'bg-muted'">
          @for (h of horas.slice(1, -1); track h) { <span class="bg-background absolute inset-x-0 h-px" [style.top.%]="(h / 24) * 100"></span> }
          @for (f of d.tramos; track $index) {
            <span class="bg-primary text-primary-foreground absolute inset-x-0 flex flex-col items-center rounded-[5px]" [class]="f.alto > 24 ? 'justify-between py-1.5' : 'justify-center'" [style.top.%]="f.desde" [style.height.%]="f.alto">@if (f.alto > 24) { <span>{{ f.de }}</span><span>{{ f.a }}</span> } @else if (f.alto > 8 && !(f.de + f.a).includes(':') && !(hoy && ahora() > f.desde && ahora() < f.desde + f.alto)) { <span>{{ f.de }}–{{ f.a }}</span> }</span>
          }
          @if (d.motivo && !d.tramos.length) { <span class="text-warning-ink absolute inset-0 flex items-center justify-center truncate [writing-mode:vertical-rl] rotate-180 py-1.5">{{ d.motivo }}</span> }
          @else if (!d.tramos.length) { <span class="absolute inset-0 flex items-center justify-center [writing-mode:vertical-rl] rotate-180">Cerrado</span> }
          @if ($first) { <span class="bg-foreground ring-background absolute inset-x-0 h-0.5 ring-1" [style.top.%]="ahora()"></span> }
        </div>
      }
    </div>
    <p class="text-muted-foreground mt-3 text-xs">{{ distintos() }}</p>
    <ul class="sr-only">@for (d of dias(); track d.iso) { <li>{{ d.titulo }}</li> }</ul>
  `,
})
export class SieteDias {
  private readonly mundo = inject(Mundo);
  private readonly festivos = inject(FestivosStore);
  readonly horario = input.required<Horario>();
  protected readonly letras = LETRAS;
  protected readonly horas = [0, 6, 12, 18, 24];
  private readonly minuto = computed(() => Math.floor(this.mundo.segundo() / 60));
  protected readonly ahora = computed(() => (this.minuto() / 1440) * 100);
  protected readonly estado = computed(() => comoEsta(this.horario(), this.mundo.hoy(), this.minuto(), this.festivos.items()));
  protected readonly dias = computed(() => diasQueVienen(this.horario(), this.mundo.hoy(), 7, this.festivos.items()));
  protected readonly distintos = computed(() => {
    if (!this.horario().holidayCalendarIds.length && !this.horario().specials.length) return 'No tiene festivos puestos';
    const xs = this.dias().filter((d) => d.motivo);
    const dichos = (ys: typeof xs) => lista(ys.map((d) => `el ${diaCorto(d.iso).split(' ').slice(0, 2).join(' ')} (${d.motivo})`));
    const [cerrados, otros] = [xs.filter((d) => !d.tramos.length), xs.filter((d) => d.tramos.length)];
    return [cerrados.length ? `Cerrado ${dichos(cerrados)}` : '', otros.length ? `Otras horas ${dichos(otros)}` : ''].filter(Boolean).join('. ') || 'Ningún festivo en los próximos siete días';
  });
}

/** Un horario en una fila: la semana en pequeño y, al pararse encima, los siete días que vienen. */
@Component({
  selector: 'app-horario-vista',
  imports: [RouterLink, SemanaMini, SieteDias, HlmHoverCardImports],
  host: { class: 'relative z-10 flex shrink-0 items-center gap-4' },
  template: `
    @if (texto(); as t) {
      <span class="text-muted-foreground flex w-36 min-w-0 items-center gap-2 @max-3xl:hidden">@if (horario().status === 'inactive') { <span class="size-2 shrink-0"></span>Inactivo } @else { <span class="size-2 shrink-0 rounded-full" [class]="estado().abierto ? 'bg-success' : 'bg-muted-foreground/40'"></span><span class="sr-only">{{ estado().abierto ? 'Abierto.' : 'Cerrado.' }}</span><span class="truncate">{{ t === 'estado' ? estado().breve : horario().name }}</span> }</span>
    }
    <hlm-hover-card>
      <a hlmHoverCardTrigger class="block" tabindex="-1" aria-hidden="true" showDelay="180" [routerLink]="['/repositorios/horarios', horario().id]"><app-semana [horario]="horario()" /></a>
      <ng-template hlmHoverCardPortal>
        <hlm-hover-card-content class="bg-popover text-popover-foreground ring-foreground/10 mx-3 block w-84 rounded-xl p-4 shadow-lg ring-1">
          <div class="mb-1 truncate text-sm font-medium">{{ horario().name }}</div>
          <app-siete-dias [horario]="horario()" />
          @if (pie()) { <p class="text-muted-foreground mt-3 text-xs">{{ pie() }}</p> }
        </hlm-hover-card-content>
      </ng-template>
    </hlm-hover-card>
  `,
})
export class HorarioVista {
  private readonly mundo = inject(Mundo);
  private readonly festivos = inject(FestivosStore);
  readonly horario = input.required<Horario>();
  readonly pie = input('');
  /** Qué se dice al lado: cómo está ahora, o cómo se llama si la fila es de otra cosa. */
  readonly texto = input<'estado' | 'nombre' | ''>('');
  protected readonly estado = computed(() => comoEsta(this.horario(), this.mundo.hoy(), Math.floor(this.mundo.segundo() / 60), this.festivos.items()));
}

/** Cómo está ahora un horario, en una línea. */
@Component({
  selector: 'app-horario-estado',
  host: { class: 'text-muted-foreground flex items-center gap-1.5' },
  template: `@if (horario().status === 'inactive') { Inactivo } @else { <span class="size-2 shrink-0 rounded-full" [class]="estado().abierto ? 'bg-success' : 'bg-muted-foreground/40'"></span>{{ estado().abierto ? 'Abierto' : 'Cerrado' }}. {{ estado().breve }} }`,
})
export class HorarioEstado {
  private readonly mundo = inject(Mundo);
  private readonly festivos = inject(FestivosStore);
  readonly horario = input.required<Horario>();
  protected readonly estado = computed(() => comoEsta(this.horario(), this.mundo.hoy(), Math.floor(this.mundo.segundo() / 60), this.festivos.items()));
}

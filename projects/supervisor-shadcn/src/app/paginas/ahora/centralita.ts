import { Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

import { CanalEtiqueta, Cara } from '@app/comun/piezas';
import { Recoloca } from '@app/comun/recoloca';
import { CANALES, PRESENCIAS } from '@app/core/canales';
import { clienteDe } from '@app/core/clientes';
import { pct, reloj } from '@app/core/formato';
import { type EstadoDeCola, Mundo, OBJETIVO } from '@app/core/mundo';
import { Refuerzos } from '@app/core/refuerzos';

/**
 * La centralita, dibujada: cada grupo es una regleta. A la izquierda, quien espera; a la derecha, quien atiende. Si a la
 * izquierda hay gente y a la derecha no queda nadie libre, se ve sin leer un número. Las que tienen gente esperando van
 * primero y más grandes. Una persona se puede arrastrar hasta otro grupo para reforzarla.
 */
@Component({
  selector: 'app-centralita',
  imports: [NgIcon, HlmButton, HlmTooltipImports, Cara, CanalEtiqueta, Recoloca, RouterLink],
  host: { class: 'block', '(pointerenter)': 'quieta.set(true)', '(pointerleave)': 'quieta.set(false)' },
  template: `
    <div class="text-muted-foreground hidden items-center gap-4 pb-1 text-xs @2xl:grid @2xl:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,17rem)_6.5rem]">
      <span>Grupo</span><span>Esperan</span><span>Atienden</span><span></span>
    </div>
    <ul appRecoloca>
      @for (e of filas(); track e.cola.id) {
        <li class="group/grupo bg-background relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-border/60 border-b transition-[background-color] duration-150 last:border-0 @2xl:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,17rem)_6.5rem]"
          [class]="(e.enEspera.length ? 'py-4' : todos() ? 'py-2' : 'py-2 @max-2xl:hidden') + (encima() === e.cola.id ? ' bg-accent -mx-2 rounded-lg px-2' : '')" (dragover)="sobre($event, e)" (dragleave)="encima.set(null)" (drop)="suelta(e)">
          <div class="col-span-2 flex min-w-0 items-baseline justify-between gap-3 @2xl:col-span-1 @2xl:block">
            <a [routerLink]="['/equipo/grupos', e.cola.id]" class="focus-visible:ring-ring/50 block truncate rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3" [class]="e.enEspera.length ? 'font-medium' : 'text-sm'">{{ nombre(e.cola.name) }}</a>
            <span class="text-muted-foreground text-xs whitespace-nowrap">
              @if (e.nivel === null) { Llamadas salientes }
              @else { <span [class]="e.nivel < objetivo - 8 && e.total >= 12 ? 'text-foreground font-medium' : ''">{{ pct(e.nivel) }}</span> a tiempo }
            </span>
          </div>

          <div class="flex min-w-0 flex-wrap items-center gap-1.5 @max-2xl:col-span-2" [class]="!e.enEspera.length ? '@max-2xl:hidden' : ''">
            @for (c of e.enEspera.slice(0, 5); track c.id; let primera = $first) {
              <span class="entra inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm tabular-nums" [class]="c.segundos >= (c.canal === 'phone' ? 60 : 600) ? 'bg-destructive/10 text-destructive font-medium [&_ng-icon]:text-destructive' : 'bg-muted'" [hlmTooltip]="cliente(c.cliente) + ', ' + canal(c.canal)">
                <app-canal [canal]="c.canal" [solo]="true" />{{ reloj(c.segundos) }}
              </span>
            } @empty {
              <span class="text-muted-foreground text-sm">Nadie</span>
            }
            @if (e.enEspera.length > 5) { <span class="text-muted-foreground text-xs">+{{ e.enEspera.length - 5 }}</span> }
          </div>

          <div class="flex min-w-0 flex-wrap items-center gap-1">
            @for (p of e.gente.slice(0, 4); track p.persona.id) {
              <button type="button" draggable="true" class="focus-visible:ring-ring/50 relative grid size-9 cursor-grab @max-xl:nth-4:hidden place-items-center rounded-full outline-none transition-[scale] duration-150 focus-visible:ring-3 active:scale-[0.96]" [class]="p.refuerzo ? 'outline-primary outline-2 -outline-offset-1 outline-dashed' : ''" [hlmTooltip]="p.rotulo" [attr.aria-label]="p.rotulo" (click)="persona.emit(p.persona.id)" (dragstart)="coge($event, p.persona.id)" (dragend)="encima.set(null)">
                <app-cara [nombre]="p.persona.name" [presencia]="p.presencia" [class.opacity-45]="p.presencia !== 'disponible' && !p.refuerzo" />
              </button>
            }
            @if (e.enTurno) { <span class="text-xs whitespace-nowrap" [class]="(e.gente.length ? 'ms-1.5 ' : '') + (e.enEspera.length && !e.libres ? 'text-destructive' : 'text-muted-foreground')">{{ e.libres || 'Nadie' }} {{ e.libres > 1 ? 'libres' : 'libre' }} de {{ e.enTurno }}</span> }
            @else { <span class="text-destructive text-xs">Nadie en el turno</span> }
          </div>

          <button hlmBtn size="sm" class="justify-self-end transition-opacity duration-150" [class]="hacenFalta(e) ? '' : '@max-2xl:hidden @2xl:opacity-0 @2xl:group-hover/grupo:opacity-100 @2xl:focus-visible:opacity-100'" [variant]="hacenFalta(e) && $first ? 'default' : hacenFalta(e) ? 'outline' : 'ghost'" [attr.aria-label]="'Reforzar ' + e.cola.name" (click)="reforzar.emit(e.cola.id)"><ng-icon name="lucideUserPlus" />Reforzar</button>
        </li>
      }
    </ul>
    @if (tranquilos(); as n) { <button hlmBtn variant="ghost" class="mt-1 -ms-2.5 @2xl:hidden" (click)="todos.set(!todos())">{{ todos() ? 'Ver solo donde esperan' : 'Ver los otros ' + n + ' grupos' }}<ng-icon [name]="todos() ? 'lucideChevronUp' : 'lucideChevronDown'" /></button> }
  `,
})
export class Centralita {
  readonly persona = output<number>();
  readonly reforzar = output<number>();
  readonly mover = output<{ personaId: number; colaId: number }>();
  private readonly mundo = inject(Mundo);
  private readonly refuerzos = inject(Refuerzos);
  protected readonly reloj = reloj;
  protected readonly pct = pct;
  protected readonly objetivo = OBJETIVO;
  protected readonly encima = signal<number | null>(null);
  /** En el móvil, de entrada solo los grupos donde espera alguien. */
  protected readonly todos = signal(false);
  protected readonly tranquilos = computed(() => this.filas().filter((e) => !e.enEspera.length).length);
  private cogida: number | null = null;
  protected canal = (c: keyof typeof CANALES) => CANALES[c].nombre;
  protected cliente = (clave: string) => clienteDe(clave).nombre;
  /** Hay alguien esperando y nadie libre: el botón sale solo. En las demás aparece al pasar por encima. */
  protected hacenFalta = (e: EstadoDeCola) => e.enEspera.length > 0 && !e.libres;
  protected nombre = (n: string) => n.split(',')[0];

  /** Con el ratón encima, las filas no se mueven de sitio; si no, se ordenan cada quince segundos. */
  protected readonly quieta = signal(false);
  private readonly turno = computed(() => Math.floor(this.mundo.segundo() / 15));
  private readonly orden = linkedSignal<{ turno: number; quieta: boolean }, readonly number[]>({
    source: () => ({ turno: this.turno(), quieta: this.quieta() }),
    computation: (ahora, antes) => {
      if (antes && (ahora.quieta || ahora.turno === antes.source.turno)) return antes.value;
      return [...this.mundo.estadoDeColas()].sort((a, b) => Number(b.enEspera.length > 0) - Number(a.enEspera.length > 0) || b.masLarga * b.enEspera.length - a.masLarga * a.enEspera.length || a.cola.id - b.cola.id).map((e) => e.cola.id);
    },
  });

  protected readonly filas = computed(() => {
    const orden = new Map(this.orden().map((id, i) => [id, i]));
    const equipo = new Map(this.mundo.equipo().map((e) => [e.persona.id, e]));
    return [...this.mundo.estadoDeColas()].sort((a, b) => (orden.get(a.cola.id) ?? 99) - (orden.get(b.cola.id) ?? 99)).map((e) => {
      const gente = this.mundo
        .personasDe(e.cola.id)
        .map((id) => equipo.get(id))
        .filter((p) => !!p)
        .map((p) => {
          const aqui = p.suyas.some((c) => c.grupoId === e.cola.id);
          const refuerzo = this.refuerzos.deCola(p.persona.id, e.cola.id);
          const como =
            p.presencia === 'disponible' ? `${p.persona.name}, libre`
            : aqui ? `${p.persona.name}, hablando ${reloj(p.segundos)}`
            : `${p.persona.name}, ${PRESENCIAS[p.presencia].pausa ? PRESENCIAS[p.presencia].nombre.toLowerCase() : 'con otro grupo'}`;
          const rotulo = refuerzo ? `${como}. De refuerzo ${this.refuerzos.dura(refuerzo)}` : como;
          return { ...p, aqui, refuerzo, rotulo, orden: p.presencia === 'disponible' ? 0 : aqui ? 1 : 2 };
        })
        .sort((a, b) => a.orden - b.orden || a.persona.id - b.persona.id);
      return { ...e, gente };
    });
  });

  protected coge(e: DragEvent, id: number): void {
    this.cogida = id;
    e.dataTransfer?.setData('text/plain', String(id));
  }
  protected sobre(e: DragEvent, fila: EstadoDeCola): void {
    if (this.cogida == null || this.mundo.personasDe(fila.cola.id).includes(this.cogida)) return;
    e.preventDefault();
    this.encima.set(fila.cola.id);
  }
  protected suelta(fila: EstadoDeCola): void {
    if (this.cogida != null) this.mover.emit({ personaId: this.cogida, colaId: fila.cola.id });
    this.cogida = null;
    this.encima.set(null);
  }
}

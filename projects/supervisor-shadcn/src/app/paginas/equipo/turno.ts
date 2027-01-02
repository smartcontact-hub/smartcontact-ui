import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDrawerImports } from '@spartan-ng/helm/drawer';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSidebarService } from '@spartan-ng/helm/sidebar';

import { Barra } from '@app/comun/barra';
import { Cara } from '@app/comun/piezas';
import { cuantos, diaLargo, minutosAHora } from '@app/core/formato';
import { Mundo } from '@app/core/mundo';
import { ABRE, CIERRA, DESCANSO, PASO, type Turno, Turnos } from '@app/core/turnos';

type Asa = 'descanso' | 'de' | 'a';
const LARGO = CIERRA - ABRE;
const ALTO = 104;
const pinza = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** El día entero de un vistazo: arriba, si llega la gente; abajo, cada turno, que se mueve con la mano. */
@Component({
  selector: 'app-turno',
  imports: [NgIcon, RouterLink, HlmButton, HlmDrawerImports, HlmDropdownMenuImports, Barra, Cara],
  host: { class: 'flex flex-col md:h-full md:min-h-[32rem]' },
  template: `
    <app-barra [texto]="'Hoy, ' + diaLargo(mundo.hoy())" [cambiado]="turnos.cambiados().length > 0" [aviso]="cuantos(turnos.cambiados().length, 'cambio que nadie sabe', 'cambios que nadie sabe')" [accion]="turnos.cambiados().length === 1 ? 'Avisarle' : 'Avisar a los ' + turnos.cambiados().length" alHacerlo="Avisado" (guarda)="turnos.avisa()" (descarta)="turnos.descarta()" />
    <div class="flex w-full flex-1 flex-col px-4 pt-6 md:min-h-0 md:max-w-[96rem] md:px-6">
      <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div class="max-w-xl">
          <h2 class="text-lg font-medium tracking-tight">{{ frase() }}</h2>
          <p class="text-muted-foreground mt-1 text-sm">{{ consejo() }}</p>
        </div>
        @if (tarda(); as x) { <button hlmBtn variant="outline" (click)="turnos.pideQueVuelva(x.persona.id)"><ng-icon name="lucideHeadphones" />Pedir a {{ x.persona.name.split(' ')[0] }} que vuelva</button> }
        @else if (!moviendo() && turnos.arreglo().size; as n) { <button hlmBtn variant="outline" (click)="turnos.arregla()"><ng-icon name="lucideSparkles" />{{ (n === 1 ? 'Mover un descanso' : 'Mover ' + n + ' descansos') + (luego() ? ' y tapar las ' + minutosAHora(luego()) : ' y arreglarlo') }}</button> }
      </div>

      <div class="relative -mx-1.5 mt-5 min-h-0 flex-1 px-1.5 md:overflow-auto">
        <div class="relative pb-8 md:min-w-[46rem]">
          <div class="bg-background sticky top-14 z-20 grid grid-cols-[3rem_minmax(0,1fr)] md:top-0 md:grid-cols-[13rem_minmax(0,1fr)]">
            <div class="text-muted-foreground flex flex-col justify-end gap-1.5 pb-7 text-xs max-md:hidden">
              <span class="flex items-center gap-2"><span class="bg-chart-1 size-2.5 rounded-[3px]"></span>Gente atendiendo</span>
              <span class="flex items-center gap-2"><span class="border-foreground w-2.5 border-t-2"></span>La que suele hacer falta</span>
              <span class="flex items-center gap-2"><span class="bg-destructive size-2.5 rounded-[3px]"></span>La que falta</span>
            </div>
            <div class="col-start-2">
              <div class="relative" [style.height.px]="alto" role="img" [attr.aria-label]="frase()" (pointermove)="mira($event)" (pointerleave)="mirando.set(-1)">
                <svg class="absolute inset-0 size-full" viewBox="0 0 1000 104" preserveAspectRatio="none" aria-hidden="true">
                  @for (b of barras(); track b.min) {
                    <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" fill="var(--chart-1)" [attr.opacity]="b.pasado ? 0.35 : mirando() === b.i ? 1 : 0.85" />
                    @if (b.falta) { <rect [attr.x]="b.x - 1" y="0" [attr.width]="b.w + 2" height="104" fill="var(--destructive)" [attr.opacity]="b.pasado ? 0.05 : 0.14" /><rect [attr.x]="b.x" [attr.y]="b.yf" [attr.width]="b.w" [attr.height]="b.falta" fill="var(--destructive)" [attr.opacity]="b.pasado ? 0.35 : 1" /> }
                  }
                  <path [attr.d]="linea()" fill="none" stroke="var(--foreground)" stroke-width="1.5" vector-effect="non-scaling-stroke" />
                </svg>
                @if (globo(); as g) {
                  <div class="bg-popover text-popover-foreground pointer-events-none absolute top-0 z-20 rounded-lg border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg" [style.left.%]="g.x" [class.-translate-x-full]="g.x > 60"><span class="font-medium">{{ g.hora }}</span><br />{{ g.hay }} atendiendo, hacen falta {{ g.hacen }}</div>
                }
              </div>
              <div class="text-muted-foreground relative h-7 border-b text-xs tabular-nums">@for (h of horas; track h) { <span class="bg-background absolute top-1.5 z-30 -translate-x-1/2 px-0.5 max-md:nth-[even]:hidden first:translate-x-0 last:-translate-x-full" [style.left.%]="en(h)">{{ minutosAHora(h) }}</span> }</div>
            </div>
          </div>

          @for (g of grupos(); track g.nombre) {
            <h3 class="text-muted-foreground flex h-10 items-end pb-1.5 text-sm">{{ g.nombre }}<span class="ms-2 tabular-nums">{{ g.turnos.length }}</span></h3>
            @for (t of g.turnos; track t.id) {
              <div class="group/fila relative grid h-11 grid-cols-[3rem_minmax(0,1fr)] items-center md:h-9 md:grid-cols-[13rem_minmax(0,1fr)]">
                <button type="button" class="focus-visible:ring-ring/50 absolute -inset-x-1.5 inset-y-0 z-10 rounded-lg outline-none focus-visible:ring-3 md:hidden" (click)="tocando.set(t.id)" [attr.aria-label]="t.nombre + (t.ausente ? ', hoy no viene' : ', de ' + minutosAHora(t.de) + ' a ' + minutosAHora(t.a) + ', descansa a las ' + minutosAHora(t.descanso))"></button>
                <button type="button" [attr.tabindex]="movil() ? -1 : null" [hlmDropdownMenuTrigger]="menu" [hlmDropdownMenuTriggerData]="{ $implicit: t }" align="start" class="hover:bg-muted focus-visible:ring-ring/50 -ms-1.5 me-3 flex relative min-w-0 items-center gap-2.5 rounded-lg p-1 ps-1.5 text-left text-sm outline-none focus-visible:ring-3">
                  <app-cara [nombre]="t.nombre" tamano="size-7 text-[11px]" /><span class="truncate max-md:sr-only" [class]="t.ausente ? 'text-muted-foreground line-through' : ''">{{ t.nombre }}</span>
                  @if (tocados().has(t.id)) { <span class="bg-ring ring-background size-1.5 shrink-0 rounded-full max-md:absolute max-md:end-0 max-md:top-0.5 max-md:size-2.5 max-md:ring-2" title="Cambiado, sin avisar"></span> }
                </button>
                <div class="carril relative h-full" [style.--hora.%]="100 / 14">
                  @if (t.ausente) {
                    <span class="text-muted-foreground absolute inset-y-1.5 flex items-center rounded-md border border-dashed px-2.5 text-xs" [style.left.%]="en(t.de)" [style.width.%]="(t.a - t.de) / largo * 100">Hoy no viene</span>
                  } @else {
                    <div class="bg-primary/15 dark:bg-primary/25 absolute inset-y-1.5 rounded-md" [style.left.%]="en(t.de)" [style.width.%]="(t.a - t.de) / largo * 100">
                      <span class="text-muted-foreground pointer-events-none absolute inset-y-0 flex items-center text-xs tabular-nums transition-opacity duration-150" [class]="(t.descanso - t.de < 105 ? 'end-3' : 'start-3') + (moviendo()?.id === t.id ? '' : ' opacity-0 group-hover/fila:opacity-100')">{{ minutosAHora(t.de) }} a {{ minutosAHora(t.a) }}</span>
                      @for (asa of ['de', 'a']; track asa) {
                        @if ($any(t)[asa] > turnos.ahora()) {
                          <button type="button" class="asa focus-visible:ring-ring/50 absolute inset-y-0 w-3 cursor-ew-resize touch-none rounded-md outline-none focus-visible:ring-3" [class]="asa === 'de' ? '-start-1' : '-end-1'" role="slider" [attr.aria-label]="(asa === 'de' ? 'Entrada de ' : 'Salida de ') + t.nombre" [attr.aria-valuenow]="$any(t)[asa]" [attr.aria-valuemin]="abre" [attr.aria-valuemax]="cierra" [attr.aria-valuetext]="minutosAHora($any(t)[asa])"
                            (pointerdown)="coge($event, t, $any(asa))" (pointermove)="lleva($event)" (pointerup)="moviendo.set(null)" (pointercancel)="moviendo.set(null)" (keydown.arrowleft)="$event.preventDefault(); pon(t, $any(asa), -30)" (keydown.arrowright)="$event.preventDefault(); pon(t, $any(asa), 30)"></button>
                        }
                      }
                    </div>
                    @let fijo = t.descanso <= turnos.ahora();
                    <button type="button" class="descanso focus-visible:ring-ring/50 bg-background absolute inset-y-1.5 grid touch-none place-items-center rounded-[5px] text-xs outline-none focus-visible:z-10 focus-visible:ring-3" [class]="fijo ? 'text-muted-foreground cursor-default' : moviendo()?.id === t.id && moviendo()?.asa === 'descanso' ? 'activo text-warning-ink z-10 cursor-grabbing' : 'text-warning-ink cursor-grab'" [style.left.%]="en(t.descanso)" [style.width.%]="(t.dura ?? descanso) / largo * 100" role="slider" [attr.aria-disabled]="fijo" [attr.aria-label]="'Descanso de ' + t.nombre" [attr.aria-valuenow]="t.descanso" [attr.aria-valuemin]="t.de" [attr.aria-valuemax]="t.a" [attr.aria-valuetext]="minutosAHora(t.descanso)" [title]="'Descansa a las ' + minutosAHora(t.descanso)"
                      (pointerdown)="!fijo && coge($event, t, 'descanso')" (pointermove)="lleva($event)" (pointerup)="moviendo.set(null)" (pointercancel)="moviendo.set(null)" (keydown.arrowleft)="$event.preventDefault(); !fijo && pon(t, 'descanso', -15)" (keydown.arrowright)="$event.preventDefault(); !fijo && pon(t, 'descanso', 15)">
                      <ng-icon name="lucideCoffee" />
                      @if (moviendo()?.id === t.id && moviendo()?.asa === 'descanso') { <span class="bg-foreground text-background absolute bottom-full mb-1 rounded-md px-1.5 py-0.5 tabular-nums">{{ minutosAHora(t.descanso) }}</span> }
                    </button>
                  }
                </div>
              </div>
            }
          }
          <div class="pointer-events-none absolute inset-y-0 start-12 end-0 z-20 md:start-52"><span class="bg-foreground absolute inset-y-0 w-px" [style.left.%]="en(turnos.ahora())"></span></div>
        </div>
      </div>
    </div>

    <!-- En el móvil no se arrastra en una franja de un dedo: se toca a la persona y se ajusta aquí. -->
    <hlm-drawer [state]="tocado() ? 'open' : 'closed'" (stateChanged)="$event === 'closed' && tocando.set(null)">
      <hlm-drawer-content *hlmDrawerPortal="let ctx">
        @if (tocado(); as t) {
          <hlm-drawer-header><div class="flex items-center gap-3 text-left"><app-cara [nombre]="t.nombre" /><div><h2 hlmDrawerTitle>{{ t.nombre }}</h2><p hlmDrawerDescription>{{ t.ausente ? 'Hoy no viene' : 'De ' + minutosAHora(t.de) + ' a ' + minutosAHora(t.a) }}</p></div></div></hlm-drawer-header>
          @if (!t.ausente) {
            <ul class="divide-border/60 divide-y px-4">
              @for (x of ajustes; track x.asa) {
                <li class="flex min-h-14 items-center gap-2 text-sm"><span class="flex-1">{{ x.nombre }}</span>
                  @let yaFue = t[x.asa] <= turnos.ahora();
                  @if (!yaFue) { <button hlmBtn variant="outline" size="icon-lg" (click)="pon(t, x.asa, -x.paso)" [attr.aria-label]="x.nombre + ', antes'"><ng-icon name="lucideMinus" /></button> }
                  <span class="w-14 text-center text-base tabular-nums" [class]="yaFue ? 'text-muted-foreground me-11' : 'font-medium'">{{ minutosAHora(t[x.asa]) }}</span>
                  @if (!yaFue) { <button hlmBtn variant="outline" size="icon-lg" (click)="pon(t, x.asa, x.paso)" [attr.aria-label]="x.nombre + ', después'"><ng-icon name="lucidePlus" /></button> }</li>
              }
            </ul>
          }
          <hlm-drawer-footer class="flex-row"><button hlmBtn variant="outline" size="lg" class="flex-1" (click)="turnos.cambia(t.id, { ausente: !t.ausente })">{{ t.ausente ? 'Sí viene' : 'Hoy no viene' }}</button><a hlmBtn variant="outline" size="lg" class="flex-1" [routerLink]="['/equipo', t.id]">Abrir la ficha</a></hlm-drawer-footer>
        }
      </hlm-drawer-content>
    </hlm-drawer>

    <ng-template #menu let-t>
      <hlm-dropdown-menu class="w-52">
        <button hlmDropdownMenuItem (triggered)="turnos.cambia(t.id, { ausente: !t.ausente })"><ng-icon [name]="t.ausente ? 'lucideUserPlus' : 'lucideBan'" />{{ t.ausente ? 'Sí viene' : 'Hoy no viene' }}</button>
        <a hlmDropdownMenuItem [routerLink]="['/equipo', t.id]"><ng-icon name="lucideUser" />Abrir la ficha</a>
      </hlm-dropdown-menu>
    </ng-template>
  `,
  styles: `
    .carril { background: repeating-linear-gradient(to right, color-mix(in oklab, var(--border) 60%, transparent) 0 1px, transparent 1px var(--hora)); }
    .asa::after { content: ''; position: absolute; inset-block: 5px; inset-inline: 5px; border-radius: 9px; background: var(--primary); opacity: 0; transition: opacity 150ms; }
    :host .group\\/fila:hover .asa::after, .asa:focus-visible::after { opacity: 0.55; }
    .descanso { box-shadow: 0 0 0 1px color-mix(in oklab, var(--warning) 70%, transparent); background: color-mix(in oklab, var(--warning) 24%, var(--background)); }
    .descanso[aria-disabled='true'] { box-shadow: 0 0 0 1px var(--border); background: color-mix(in oklab, var(--muted-foreground) 14%, var(--background)); }
    .descanso.activo { box-shadow: 0 0 0 2px var(--warning), 0 6px 14px -4px rgb(0 0 0 / 0.25); }
  `,
})
export class TurnoPagina {
  protected readonly mundo = inject(Mundo);
  protected readonly turnos = inject(Turnos);
  protected readonly movil = inject(HlmSidebarService).isMobile;
  protected readonly ajustes = [{ asa: 'de', nombre: 'Entra', paso: 30 }, { asa: 'descanso', nombre: 'Descansa', paso: 15 }, { asa: 'a', nombre: 'Sale', paso: 30 }] as const;
  /** A quién se ha tocado en el móvil. */
  protected readonly tocando = signal<number | null>(null);
  protected readonly tocado = computed(() => this.turnos.turnos().find((t) => t.id === this.tocando()) ?? null);
  protected readonly diaLargo = diaLargo;
  protected readonly minutosAHora = minutosAHora;
  protected readonly cuantos = cuantos;
  protected readonly alto = ALTO;
  protected readonly largo = LARGO;
  protected readonly abre = ABRE;
  protected readonly cierra = CIERRA;
  protected readonly descanso = DESCANSO;
  protected readonly horas = Array.from({ length: 8 }, (_, i) => ABRE + i * 120);
  protected en = (min: number) => ((min - ABRE) / LARGO) * 100;

  protected readonly tocados = computed(() => new Set(this.turnos.cambiados().map((t) => t.id)));
  /** El orden no cambia mientras se mueven cosas: una fila que salta bajo el dedo se pierde. */
  protected readonly grupos = computed(() => {
    const orden = new Map([...this.turnos.sabido()].sort((a, b) => a.de - b.de || a.descanso - b.descanso).map((t, i) => [t.id, i]));
    const ts = [...this.turnos.turnos()].sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
    const deManana = new Set(this.turnos.sabido().filter((t) => t.de < 12 * 60).map((t) => t.id));
    return [
      { nombre: 'Mañana', turnos: ts.filter((t) => deManana.has(t.id)) },
      { nombre: 'Tarde', turnos: ts.filter((t) => !deManana.has(t.id)) },
    ];
  });

  // ─── La gráfica ───
  private readonly techo = computed(() => Math.max(...this.turnos.cuartos().map((c) => Math.max(c.hay, c.hacen))) + 1);
  protected readonly barras = computed(() => {
    const cs = this.turnos.cuartos();
    const paso = 1000 / cs.length;
    const u = ALTO / this.techo();
    return cs.map((c, i) => {
      const falta = Math.max(0, c.hacen - c.hay) * u;
      return { i, min: c.min, x: i * paso, w: paso - 2, y: ALTO - c.hay * u, h: c.hay * u, falta: falta ? falta - 1.5 : 0, yf: ALTO - c.hacen * u, pasado: c.min + PASO <= this.turnos.ahora() };
    });
  });
  protected readonly linea = computed(() => {
    const cs = this.turnos.cuartos();
    const paso = 1000 / cs.length;
    const u = ALTO / this.techo();
    return cs.map((c, i) => `${i ? 'L' : 'M'}${i * paso},${ALTO - c.hacen * u} L${(i + 1) * paso},${ALTO - c.hacen * u}`).join(' ');
  });
  protected readonly mirando = signal(-1);
  protected mira(e: PointerEvent): void {
    const caja = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.mirando.set(pinza(Math.floor(((e.clientX - caja.left) / caja.width) * this.turnos.cuartos().length), 0, this.turnos.cuartos().length - 1));
  }
  protected readonly globo = computed(() => {
    const c = this.turnos.cuartos()[this.mirando()];
    return c ? { ...c, x: this.en(c.min + PASO / 2), hora: minutosAHora(c.min) } : null;
  });

  /** Primero lo de ahora; si ahora hay gente, el rato que peor pinta. */
  private readonly peor = computed(() => {
    const ahora = this.turnos.ahora();
    return [...this.turnos.huecos()].sort((a, b) => Number(b.de <= ahora) - Number(a.de <= ahora) || b.faltan - a.faltan || b.a - b.de - (a.a - a.de))[0] ?? null;
  });
  /** El primer rato por llegar en el que falta gente: lo único que se arregla moviendo descansos. */
  protected readonly luego = computed(() => this.turnos.huecos().find((h) => h.de > this.turnos.ahora())?.de ?? 0);
  /** Si ahora falta gente, quien se está pasando con el descanso. */
  protected readonly tarda = computed(() => { const p = this.peor(); return p && p.de <= this.turnos.ahora() ? (this.turnos.pasados()[0] ?? null) : null; });
  protected readonly frase = computed(() => {
    const p = this.peor();
    if (!p) return 'Hay gente suficiente para lo que queda de día';
    const falta = p.faltan === 1 ? 'falta una persona' : `faltan ${p.faltan} personas`;
    return p.de <= this.turnos.ahora() ? `Ahora mismo ${falta}, hasta las ${minutosAHora(p.a)}` : `De ${minutosAHora(p.de)} a ${minutosAHora(p.a)} ${falta}`;
  });
  protected readonly consejo = computed(() => {
    const p = this.peor();
    if (!p) return 'Según lo que entró el mismo día de la semana pasada.';
    const ahora = this.turnos.ahora();
    const fuera = this.turnos.turnos().filter((t) => !t.ausente && t.descanso < p.a && t.descanso + (t.dura ?? DESCANSO) > Math.max(p.de, ahora));
    const descansan = fuera.length;
    if (p.de <= ahora) {
      const otros = this.turnos.huecos().find((h) => h.de > ahora);
      const x = this.tarda();
      const min = Math.floor((x?.segundos ?? 0) / 60);
      const ya = fuera.filter((t) => t.descanso <= ahora).length;
      const ahoraMismo = x ? `${x.persona.name} lleva ${min} min descansando, ${min - DESCANSO} más de la cuenta.` : ya ? `${ya === 1 ? 'Hay una persona descansando' : `Hay ${ya} personas descansando`}.` : 'Retrasa un descanso o alarga un turno.';
      return `${ahoraMismo}${otros ? ` A las ${minutosAHora(otros.de)} también ${otros.faltan === 1 ? 'falta una' : `faltan ${otros.faltan}`}.` : ''}`;
    }
    return `${descansan > 2 ? `A esa hora descansan ${descansan}. ` : ''}Arrastra un descanso o alarga un turno y mira cómo cambia.`;
  });

  // ─── Mover ───
  protected readonly moviendo = signal<{ id: number; asa: Asa } | null>(null);
  private desde = { x: 0, valor: 0, porPx: 0 };
  protected coge(e: PointerEvent, t: Turno, asa: Asa): void {
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    this.desde = { x: e.clientX, valor: t[asa], porPx: LARGO / (el.closest('.carril')?.clientWidth ?? 1) };
    this.moviendo.set({ id: t.id, asa });
  }
  protected lleva(e: PointerEvent): void {
    const m = this.moviendo();
    const t = m && this.turnos.turnos().find((x) => x.id === m.id);
    if (!m || !t) return;
    const paso = m.asa === 'descanso' ? PASO : 30;
    const valor = Math.round((this.desde.valor + (e.clientX - this.desde.x) * this.desde.porPx) / paso) * paso;
    this.pon(t, m.asa, valor - t[m.asa]);
  }
  /** Nada se mueve al pasado, ni un descanso fuera de su turno, ni un turno de más de nueve horas. */
  protected pon(t: Turno, asa: Asa, mas: number): void {
    const ahora = Math.ceil(this.turnos.ahora() / PASO) * PASO;
    const v = t[asa] + mas;
    const valor =
      asa === 'descanso' ? pinza(v, Math.max(ahora, t.de + 30), t.a - 30 - DESCANSO)
      : asa === 'de' ? pinza(v, Math.max(ABRE, ahora, t.a - 540), t.descanso - 30)
      : pinza(v, Math.max(ahora, t.descanso + DESCANSO + 30), Math.min(CIERRA, t.de + 540));
    if (valor !== t[asa]) this.turnos.cambia(t.id, { [asa]: valor });
  }
}

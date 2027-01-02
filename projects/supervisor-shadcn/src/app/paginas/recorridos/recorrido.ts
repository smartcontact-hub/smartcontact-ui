import { afterNextRender, Component, computed, effect, ElementRef, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmDrawerImports } from '@spartan-ng/helm/drawer';
import { HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';

import { Barra } from '@app/comun/barra';
import { Nombre } from '@app/comun/nombre';
import { CanalEtiqueta, Vacio } from '@app/comun/piezas';
import { Confirmar, type ConCambios } from '@app/core/confirmar';
import { cuantos } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { buscar, cambiar, fallos, type Nodo, nuevoNodo, recorrer, RecorridosStore, type Salida, type TipoDeNodo, TIPOS, TIPOS_QUE_ACABAN, TIPOS_QUE_SIGUEN } from '@app/core/recorridos';

import { Paso } from './paso';
import { Prueba } from './prueba';
import { claveDeHueco, seAbre, trazar } from './trazado';

interface Hueco {
  readonly padre: Nodo;
  readonly salida: Salida;
}

@Component({
  selector: 'app-recorrido',
  imports: [NgTemplateOutlet, NgIcon, RouterLink, HlmButton, HlmDropdownMenuImports, HlmPopoverImports, HlmDrawerImports, HlmToggleGroupImports, Barra, Nombre, CanalEtiqueta, Vacio, Paso, Prueba],
  host: { class: 'flex h-[calc(100svh-3.75rem)] min-h-0 flex-col md:h-full', '(document:keydown.escape)': 'escapa()', '(document:keydown)': 'atajo($event)' },
  template: `
    @if (recorrido(); as r) {
      <app-barra corta [cambiado]="cambiado()" accion="Publicar" alHacerlo="Publicado" aviso="Los clientes siguen oyendo lo de antes" (guarda)="guarda()" (descarta)="descarta()">
        <div titulo class="flex min-w-0 items-center gap-2 lg:gap-3"><span class="text-muted-foreground flex text-sm max-md:hidden" aria-hidden="true"><ng-icon name="lucideChevronRight" /></span><app-nombre corto class="min-w-0" [nombre]="nombreNuevo()" (nombreChange)="nombreNuevo.set($event)" (deja)="renombra($event)" ejemplo="Ponle un nombre" /><span class="text-muted-foreground flex shrink-0 items-center gap-1.5 text-sm max-lg:hidden"><app-canal [canal]="r.canal" [solo]="true" />{{ r.entrada }}</span></div>
        @if (avisos().length) {
          <hlm-popover align="end" sideOffset="6">
            <button hlmBtn hlmPopoverTrigger variant="ghost" class="text-warning-ink"><ng-icon name="lucideTriangleAlert" /><span class="max-sm:sr-only">{{ cuantos(avisos().length, 'aviso', 'avisos') }}</span></button>
            <hlm-popover-content *hlmPopoverPortal="let ctx" class="w-72 gap-0 p-1.5">
              @for (f of avisos(); track f.nodoId + f.texto) { <button type="button" class="hover:bg-muted rounded-md p-2 text-left text-sm" (click)="elige(f.nodoId)">{{ f.texto }}</button> }
            </hlm-popover-content>
          </hlm-popover>
        }
        <hlm-toggle-group type="single" class="desliza max-lg:hidden" [value]="vista()" (valueChange)="$event && vista.set($any($event))" aria-label="Cómo verlo">
          <button hlmToggleGroupItem value="dibujo">Dibujo</button><button hlmToggleGroupItem value="lista">Lista</button>
        </hlm-toggle-group>
        <button hlmBtn [variant]="probando() ? 'secondary' : 'outline'" (click)="prueba()"><ng-icon [name]="probando() ? 'lucideX' : 'lucidePhoneCall'" /><span class="max-sm:sr-only">{{ probando() ? 'Cerrar la prueba' : 'Probar' }}</span></button>
      </app-barra>

      <div class="flex min-h-0 flex-1">
        <div class="@container relative min-w-0 flex-1">
          @if (vista() === 'dibujo') {
            <div #lienzo class="absolute inset-0 cursor-grab touch-none overflow-hidden active:cursor-grabbing [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px]"
              (pointerdown)="agarra($event)" (pointermove)="arrastra($event)" (pointerup)="deja($event)" (pointercancel)="deja($event)" (wheel)="rueda($event)">
              <div class="absolute top-0 left-0 origin-top-left" [class.movido]="suave()" [style.transform]="'translate(' + x() + 'px,' + y() + 'px) scale(' + k() + ')'" [style.width.px]="dibujo().ancho" [style.height.px]="dibujo().alto">
                <svg class="pointer-events-none absolute inset-0 overflow-visible" [attr.width]="dibujo().ancho" [attr.height]="dibujo().alto" aria-hidden="true">
                  @for (c of dibujo().cables; track c.clave) {
                    <path [attr.d]="c.d" fill="none" stroke-linecap="round" class="transition-[stroke,opacity] duration-300" [attr.stroke-width]="c.grosor" [attr.stroke]="camino().includes(c.hasta) ? 'var(--ring)' : 'color-mix(in oklch, var(--muted-foreground) 30%, var(--background))'" [attr.opacity]="camino().length && !camino().includes(c.hasta) ? 0.4 : 1" />
                  }
                </svg>
                @for (p of dibujo().puestos; track p.clave) {
                  <div class="absolute" [style.left.px]="p.x" [style.top.px]="p.y" [style.width.px]="p.ancho">
                    @if (p.nodo; as n) {
                      <button type="button" data-paso (click)="toca(n)" [attr.data-hueco]="poniendo() && cambiable(n) ? '=' + n.id : null" class="bg-card focus-visible:ring-ring/50 block w-full rounded-xl text-left outline-none transition-[box-shadow,opacity] duration-200 focus-visible:ring-3" [style.height.px]="p.alto"
                        [class]="(elegido() === n.id || camino().at(-1) === n.id ? 'ring-ring shadow-lg ring-2' : encima() === '=' + n.id ? 'ring-ring ring-2' : 'ficha') + ((camino().length && !camino().includes(n.id)) || (poniendo() && !cambiable(n)) ? ' opacity-45' : '')">
                        <span class="flex items-center gap-2.5 px-3" [style.height.px]="seAbre(n) ? 72 : p.alto">
                          <span class="grid size-9 shrink-0 place-items-center rounded-lg text-lg" [class]="tipos[n.tipo].tono"><ng-icon [name]="tipos[n.tipo].icono" /></span>
                          <span class="min-w-0 flex-1">
                            <span class="block truncate text-sm font-medium">{{ nombre(n) }}</span>
                            <span class="text-muted-foreground line-clamp-2 text-xs">{{ detalle(n) }}</span>
                            @if (esperan(n); as e) { <span class="text-destructive block text-xs font-medium">{{ e }}</span> }
                          </span>
                          @if (conAviso().has(n.id)) { <ng-icon name="lucideTriangleAlert" class="text-warning-ink shrink-0 text-base" aria-label="Tiene un aviso" /> }
                        </span>
                        @if (seAbre(n)) {
                          @for (s of n.salidas; track s.id) {
                            <span class="border-border/70 flex h-8.5 items-center gap-2 border-t px-3 text-[13px]" [class.bg-accent]="camino().length && camino().includes(s.nodo?.id ?? '')">
                              @if (r.canal === 'phone' && n.tipo === 'opciones' && !sola(n)) { <span class="bg-secondary text-secondary-foreground grid size-5 shrink-0 place-items-center rounded text-xs tabular-nums">{{ s.tecla || '–' }}</span> }
                              <span class="min-w-0 flex-1 truncate">{{ s.nombre }}</span>
                              <span class="text-muted-foreground text-xs tabular-nums">{{ parte(n, s) }}&nbsp;%</span>
                            </span>
                          }
                        }
                      </button>
                    } @else if (p.padre && p.salida) {
                      @let h = { padre: p.padre, salida: p.salida };
                      @if (poniendo(); as t) {
                        <button type="button" data-paso [attr.data-hueco]="p.clave" (click)="pone(t, h)" class="bg-background text-primary focus-visible:ring-ring/50 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-sm font-medium outline-none focus-visible:ring-3" [class]="encima() === p.clave ? 'border-ring bg-accent' : 'border-ring/50'" [style.height.px]="p.alto"><ng-icon name="lucidePlus" />Ponerlo aquí</button>
                      } @else {
                        <button type="button" data-paso [hlmDropdownMenuTrigger]="nuevo" [hlmDropdownMenuTriggerData]="{ $implicit: h }" align="start" class="bg-background border-destructive/50 text-destructive hover:bg-destructive/5 focus-visible:ring-ring/50 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed text-sm outline-none focus-visible:ring-3" [style.height.px]="p.alto"><ng-icon name="lucidePlus" />Añadir un paso</button>
                      }
                    }
                  </div>
                }
                @if (!probando()) {
                  @for (c of dibujo().cables; track c.clave) {
                    @if (c.salida.nodo) {
                      @let h = { padre: c.padre, salida: c.salida };
                      <span class="absolute -translate-x-1/2 -translate-y-1/2" [style.left.px]="c.x" [style.top.px]="c.y">
                        @if (poniendo(); as t) {
                          @if (sigue(t)) { <button type="button" data-paso [attr.data-hueco]="c.clave" (click)="pone(t, h)" class="focus-visible:ring-ring/50 grid size-9 place-items-center rounded-full text-base shadow-sm outline-none transition-[scale,background-color] duration-150 focus-visible:ring-3" [class]="encima() === c.clave ? 'bg-primary text-primary-foreground scale-125' : 'bg-accent text-primary ring-ring ring-1'" [attr.aria-label]="'Ponerlo antes de ' + nombre(c.salida.nodo)"><ng-icon name="lucidePlus" /></button> }
                        } @else {
                          <button type="button" data-paso [hlmDropdownMenuTrigger]="nuevo" [hlmDropdownMenuTriggerData]="{ $implicit: h }" align="center" class="bg-background text-muted-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary focus-visible:ring-ring/50 relative grid size-5.5 place-items-center rounded-full border text-xs outline-none transition-[background-color,color,border-color] duration-150 after:absolute after:-inset-2 focus-visible:ring-3" [attr.aria-label]="'Añadir un paso antes de ' + nombre(c.salida.nodo)"><ng-icon name="lucidePlus" /></button>
                        }
                      </span>
                    }
                  }
                }
              </div>
            </div>

            @if (poniendo(); as t) {
              <p class="bg-foreground text-background absolute top-3 left-1/2 flex w-max max-w-[90%] -translate-x-1/2 items-center gap-3 rounded-full py-1.5 ps-4 pe-1.5 text-sm shadow-lg" role="status">
                {{ sigue(t) ? 'Elige en qué punto del camino va' : 'Elige el hueco o el final que quieres cambiar' }}
                <button type="button" class="bg-background/15 hover:bg-background/25 rounded-full px-3 py-1" (click)="poniendo.set(null)">Cancelar</button>
              </p>
            }

            <div class="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 *:pointer-events-auto">
              <div class="grid gap-2">
                @if (grande()) {
                  <svg class="mapa bg-background/90 hidden cursor-pointer rounded-lg @3xl:block" [attr.viewBox]="'-40 -40 ' + (dibujo().ancho + 80) + ' ' + (dibujo().alto + 80)" width="168" height="76" preserveAspectRatio="xMidYMid meet" aria-hidden="true" (click)="salta($event)">
                    @for (p of dibujo().puestos; track p.clave) { <rect [attr.x]="p.x" [attr.y]="p.y" [attr.width]="p.ancho" [attr.height]="p.alto" rx="20" [attr.fill]="p.clave === elegido() || camino().includes(p.clave) ? 'var(--ring)' : 'color-mix(in oklch, var(--muted-foreground) 38%, var(--background))'" /> }
                    <rect [attr.x]="-x() / k()" [attr.y]="-y() / k()" [attr.width]="tamano().w / k()" [attr.height]="tamano().h / k()" rx="24" fill="var(--ring)" fill-opacity=".08" stroke="var(--ring)" stroke-width="10" />
                  </svg>
                }
                <div class="barra">
                  <button hlmBtn variant="ghost" size="icon-sm" (click)="zoom(0.8)" aria-label="Alejar"><ng-icon name="lucideMinus" /></button>
                  <button hlmBtn variant="ghost" size="sm" class="w-13 px-0 tabular-nums" (click)="enteros()" aria-label="Ver entero">{{ (k() * 100).toFixed(0) }}&nbsp;%</button>
                  <button hlmBtn variant="ghost" size="icon-sm" (click)="zoom(1.25)" aria-label="Acercar"><ng-icon name="lucidePlus" /></button>
                  @if (pasado().length || futuro().length) {
                    <span class="bg-border mx-1 h-4 w-px"></span>
                    <button hlmBtn variant="ghost" size="icon-sm" [disabled]="!pasado().length" (click)="atras()" aria-label="Deshacer"><ng-icon name="lucideUndo2" /></button>
                    <button hlmBtn variant="ghost" size="icon-sm" [disabled]="!futuro().length" (click)="adelante()" aria-label="Rehacer"><ng-icon name="lucideRedo2" /></button>
                  }
                </div>
              </div>
              @if (!probando()) {
                <div class="barra gap-0.5 p-1! max-md:hidden" role="toolbar" aria-label="Pasos para añadir">
                  @for (t of siguen; track t) { <ng-container [ngTemplateOutlet]="pieza" [ngTemplateOutletContext]="{ $implicit: t }" /> }
                  <span class="bg-border mx-1 h-8 w-px"></span>
                  @for (t of acaban; track t) { <ng-container [ngTemplateOutlet]="pieza" [ngTemplateOutletContext]="{ $implicit: t }" /> }
                </div>
                <span class="w-0 @6xl:w-40"></span>
              }
            </div>
            @if (fantasma(); as f) {
              <span class="bg-card pointer-events-none fixed z-50 flex translate-x-4 translate-y-3 items-center gap-2 rounded-xl p-2 pe-4 text-sm font-medium shadow-xl" [style.left.px]="f.x" [style.top.px]="f.y"><span class="grid size-8 place-items-center rounded-lg text-base" [class]="tipos[f.tipo].tono"><ng-icon [name]="tipos[f.tipo].icono" /></span>{{ tipos[f.tipo].corto }}</span>
            }
          } @else {
            <div class="absolute inset-0 overflow-y-auto p-4"><ul class="mx-auto max-w-xl pb-16"><ng-container [ngTemplateOutlet]="rama" [ngTemplateOutletContext]="{ $implicit: raiz() }" /></ul></div>
          }
          @if (movil()) {
            <div class="absolute right-3 bottom-3 rounded-lg shadow-md sm:hidden"><hlm-toggle-group type="single" class="desliza" [value]="vista()" (valueChange)="$event && vista.set($any($event))" aria-label="Cómo verlo">
              <button hlmToggleGroupItem value="dibujo">Dibujo</button><button hlmToggleGroupItem value="lista">Lista</button>
            </hlm-toggle-group></div>
          }
        </div>

        @if (!movil() && (probando() || actual())) {
          <aside class="flex w-84 shrink-0 flex-col border-l" aria-label="Detalle"><ng-container [ngTemplateOutlet]="panel" /></aside>
        }
      </div>

      @if (movil()) {
        <hlm-drawer [state]="probando() || actual() ? 'open' : 'closed'" (stateChanged)="$event === 'closed' && suelta()">
          <hlm-drawer-content *hlmDrawerPortal="let ctx" class="h-[78svh] data-[vaul-drawer-direction=bottom]:rounded-t-2xl">
            <h2 hlmDrawerTitle class="sr-only">{{ probando() ? 'Probar la llamada' : 'Editar el paso' }}</h2>
            <ng-container [ngTemplateOutlet]="panel" />
          </hlm-drawer-content>
        </hlm-drawer>
      }

      <ng-template #pieza let-t>
        <button type="button" class="hover:bg-muted focus-visible:ring-ring/50 flex cursor-grab touch-none flex-col items-center gap-1 rounded-lg px-1.5 py-1.5 text-xs outline-none transition-[background-color,scale] duration-150 select-none focus-visible:ring-3 active:scale-[0.96] @4xl:min-w-17" [class.bg-accent]="poniendo() === t" [attr.aria-pressed]="poniendo() === t" [attr.aria-label]="tipo2(t).nombre + '. ' + tipo2(t).ayuda" [title]="tipo2(t).ayuda"
          (pointerdown)="coge($event, t)" (pointermove)="lleva($event)" (pointerup)="suelta2($event)" (pointercancel)="fantasma.set(null)" (click)="marca(t)">
          <span class="grid size-8 place-items-center rounded-lg text-base" [class]="tipo2(t).tono"><ng-icon [name]="tipo2(t).icono" /></span><span class="hidden @4xl:block">{{ tipo2(t).corto }}</span>
        </button>
      </ng-template>

      <ng-template #panel>
        @if (probando()) {
          <app-prueba [recorrido]="r" [raiz]="raiz()" (camino)="avanza($event)" />
        } @else if (actual(); as n) {
          <div class="flex items-center gap-3 border-b px-4 py-3">
            <span class="grid size-8 shrink-0 place-items-center rounded-lg text-base" [class]="tipos[n.tipo].tono"><ng-icon [name]="tipos[n.tipo].icono" /></span>
            <div class="min-w-0 flex-1"><h2 class="truncate text-sm font-medium">{{ tipos[n.tipo].nombre }}</h2><p class="text-muted-foreground truncate text-xs">{{ tipos[n.tipo].ayuda }}</p></div>
            <button hlmBtn variant="ghost" size="icon-sm" (click)="suelta()" aria-label="Cerrar"><ng-icon name="lucideX" /></button>
          </div>
          <div class="relative min-h-0 flex-1 overflow-y-auto"><app-paso [nodo]="n" [raiz]="n.id === raiz().id" [escrito]="r.canal !== 'phone'" [fallos]="delPaso(n.id)" (cambia)="cambia($event)" (borra)="borra(n)" /></div>
        }
      </ng-template>

      <ng-template #rama let-n>
        <li>
          <button type="button" (click)="elige(n.id)" class="hover:bg-muted/60 focus-visible:ring-ring/50 flex min-h-12 w-full items-center gap-3 rounded-lg p-2 text-left outline-none focus-visible:ring-3" [class.bg-accent]="elegido() === n.id || camino().at(-1) === n.id">
            <span class="grid size-9 shrink-0 place-items-center rounded-lg text-lg" [class]="tipo(n).tono"><ng-icon [name]="tipo(n).icono" /></span>
            <span class="min-w-0 flex-1"><span class="block truncate text-sm font-medium">{{ nombre(n) }}</span><span class="text-muted-foreground block truncate text-xs">{{ detalle(n) }}</span></span>
            @if (conAviso().has(n.id)) { <ng-icon name="lucideTriangleAlert" class="text-warning-ink text-base" /> }
          </button>
          @if (n.salidas.length === 1 && n.salidas[0].nodo) {
            <ul><ng-container [ngTemplateOutlet]="rama" [ngTemplateOutletContext]="{ $implicit: n.salidas[0].nodo }" /></ul>
          } @else {
            <ul class="ms-6 border-l ps-3">
              @for (s of n.salidas; track s.id) {
                <li class="pt-2"><span class="text-muted-foreground px-2 text-xs">{{ s.nombre }}</span>
                  <ul>@if (s.nodo) { <ng-container [ngTemplateOutlet]="rama" [ngTemplateOutletContext]="{ $implicit: s.nodo }" /> } @else { <li class="p-2"><button hlmBtn variant="outline" size="sm" class="border-dashed" [hlmDropdownMenuTrigger]="nuevo" [hlmDropdownMenuTriggerData]="{ $implicit: { padre: n, salida: s } }" align="start"><ng-icon name="lucidePlus" />Añadir un paso</button></li> }</ul>
                </li>
              }
            </ul>
          }
        </li>
      </ng-template>

      <ng-template #nuevo let-h>
        <hlm-dropdown-menu class="w-64">
          @for (t of caben(h); track t) { <button hlmDropdownMenuItem (triggered)="pone(t, h)"><ng-icon [name]="tipos[t].icono" /><span class="grid text-left"><span>{{ tipos[t].nombre }}</span><span class="text-muted-foreground text-xs">{{ tipos[t].ayuda }}</span></span></button> }
        </hlm-dropdown-menu>
      </ng-template>
    } @else {
      <app-vacio class="my-auto" icono="lucideWorkflow" titulo="Este recorrido ya no existe"><a hlmBtn variant="outline" routerLink="/recorridos">Ver los recorridos</a></app-vacio>
    }
  `,
  styles: `
    @reference "../../../styles.css";
    .movido { transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1); }
    .ficha { box-shadow: 0 0 0 1px color-mix(in oklch, var(--foreground) 9%, transparent), 0 1px 2px -1px color-mix(in oklch, var(--foreground) 12%, transparent), 0 4px 10px -4px color-mix(in oklch, var(--foreground) 10%, transparent); }
    .ficha:hover { box-shadow: 0 0 0 1px color-mix(in oklch, var(--foreground) 18%, transparent), 0 2px 4px -1px color-mix(in oklch, var(--foreground) 12%, transparent), 0 10px 18px -8px color-mix(in oklch, var(--foreground) 18%, transparent); }
    .barra, .mapa { box-shadow: 0 0 0 1px color-mix(in oklch, var(--foreground) 9%, transparent), 0 6px 16px -6px color-mix(in oklch, var(--foreground) 18%, transparent); }
    .barra { @apply bg-background flex w-max items-center rounded-xl p-0.5; }
  `,
})
export class RecorridoPagina implements ConCambios {
  readonly id = input.required<string>();
  readonly probar = input<string>();
  private readonly store = inject(RecorridosStore);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly confirmar = inject(Confirmar);
  protected readonly movil = inject(HlmSidebarService).isMobile;
  protected readonly tipos = TIPOS;
  protected tipo = (n: Nodo) => TIPOS[n.tipo];
  protected tipo2 = (t: TipoDeNodo) => TIPOS[t];
  protected readonly siguen = TIPOS_QUE_SIGUEN;
  protected readonly acaban = TIPOS_QUE_ACABAN;
  protected readonly cuantos = cuantos;
  protected readonly seAbre = seAbre;

  protected readonly recorrido = computed(() => this.store.recorrido(Number(this.id())) ?? null);
  protected readonly raiz = linkedSignal<Nodo>(() => this.recorrido()?.raiz ?? nuevoNodo('fin'));
  protected readonly nombreNuevo = linkedSignal(() => this.recorrido()?.nombre ?? '');
  /** El nombre no lo oye ningún cliente: se guarda al salir del campo, sin esperar a publicar. */
  protected renombra(nombre: string): void {
    const r = this.recorrido();
    const nuevo = nombre.trim();
    if (!r || !nuevo) return this.nombreNuevo.set(r?.nombre ?? '');
    this.store.cambia(r.id, { nombre: nuevo });
    this.historial.registra('Recorridos', `Cambió el nombre de «${r.nombre}»`, () => this.store.cambia(r.id, { nombre: r.nombre }), `Ahora se llama «${nuevo}»`);
  }
  readonly valida = () => true;
  readonly salir = 'Publicar y salir';
  readonly cambiado = computed(() => !!this.recorrido() && this.raiz() !== this.recorrido()?.raiz);
  protected readonly dibujo = computed(() => trazar(this.raiz()));
  protected readonly avisos = computed(() => fallos(this.raiz(), this.mundo.nombreDeCola, (id) => this.mundo.personasDe(id).length));
  protected readonly conAviso = computed(() => new Set(this.avisos().map((f) => f.nodoId)));
  protected delPaso = (id: string) => this.avisos().filter((f) => f.nodoId === id);

  protected readonly vista = signal<'dibujo' | 'lista'>(innerWidth < 768 ? 'lista' : 'dibujo');
  protected readonly probando = signal(false);
  protected readonly camino = signal<readonly string[]>([]);
  protected readonly elegido = signal<string | null>(null);
  protected readonly actual = computed(() => (this.elegido() ? buscar(this.raiz(), this.elegido() ?? '') : null));

  constructor() {
    afterNextRender(() => {
      this.encaja();
      if (this.probar()) this.prueba();
    });
    effect(() => {
      if (this.vista() === 'dibujo') requestAnimationFrame(() => untracked(() => this.encaja()));
    });
    effect((alSalir) => {
      const el = this.lienzo()?.nativeElement;
      if (!el) return;
      const mira = new ResizeObserver(() => this.tamano.set({ w: el.clientWidth, h: el.clientHeight }));
      mira.observe(el);
      alSalir(() => mira.disconnect());
    });
  }

  protected nombre = (n: Nodo) => (n.tipo === 'cola' ? this.mundo.nombreDeCola(n.colaId ?? 0).split(',')[0] : n.nombre || TIPOS[n.tipo].nombre);
  /** Las opciones que no se preguntan a nadie: la centralita lo comprueba sola. */
  protected sola = (n: Nodo) => n.tipo === 'opciones' && !n.texto && !n.id.startsWith('x');
  protected detalle(n: Nodo): string {
    if (n.tipo === 'cola') return cuantos(this.mundo.personasDe(n.colaId ?? 0).length, 'persona', 'personas');
    if (this.sola(n)) return 'Se comprueba solo';
    if (n.tipo === 'opciones' && !n.texto) return 'Falta la pregunta';
    if (n.tipo === 'horario') return 'Según la hora';
    if (n.tipo === 'fin') return n.texto || 'Aquí acaba';
    return n.texto || n.telefono || (n.tipo === 'desvio' ? 'Sin teléfono todavía' : 'Sin texto todavía');
  }
  protected esperan(n: Nodo): string {
    const e = n.tipo === 'cola' ? (this.mundo.estadoDeColas().find((x) => x.cola.id === n.colaId)?.enEspera.length ?? 0) : 0;
    return e ? `${cuantos(e, 'cliente', 'clientes')} esperando` : '';
  }
  protected parte = (n: Nodo, s: Salida) => Math.round((s.peso / (n.salidas.reduce((a, x) => a + x.peso, 0) || 1)) * 100);

  // ─── El lienzo ───
  private readonly lienzo = viewChild<ElementRef<HTMLElement>>('lienzo');
  protected readonly tamano = signal({ w: 1, h: 1 });
  protected readonly x = signal(24);
  protected readonly y = signal(40);
  protected readonly k = signal(1);
  protected readonly suave = signal(false);
  protected readonly grande = computed(() => this.dibujo().ancho * this.k() > this.tamano().w + 8 || this.dibujo().alto * this.k() > this.tamano().h + 8);
  private readonly dedos = new Map<number, { x: number; y: number }>();

  /** Entero si se puede leer; si no, a un tamaño legible y desde el principio. */
  protected encaja(minimo = 0.8): void {
    const el = this.lienzo()?.nativeElement;
    if (!el) return;
    const { ancho, alto, puestos } = this.dibujo();
    const k = Math.max(minimo, Math.min(1, (el.clientWidth - 56) / ancho, (el.clientHeight - 150) / alto));
    const entrada = puestos[0].y * k;
    this.suave.set(true);
    this.k.set(k);
    this.x.set(Math.max(28, (el.clientWidth - ancho * k) / 2));
    this.y.set(alto * k < el.clientHeight - 130 ? (el.clientHeight - 100 - alto * k) / 2 : Math.min(28, el.clientHeight / 2 - entrada));
  }
  protected enteros(): void {
    this.encaja(0.3);
  }
  protected zoom(f: number, cx?: number, cy?: number): void {
    const el = this.lienzo()?.nativeElement;
    if (!el) return;
    const k = Math.max(0.3, Math.min(1.6, this.k() * f));
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    this.suave.set(cx == null);
    this.x.set(px - ((px - this.x()) * k) / this.k());
    this.y.set(py - ((py - this.y()) * k) / this.k());
    this.k.set(k);
  }
  protected rueda(e: WheelEvent): void {
    e.preventDefault();
    this.suave.set(false);
    const caja = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) this.zoom(Math.exp(-e.deltaY * 0.008), e.clientX - caja.left, e.clientY - caja.top);
    else {
      this.x.update((v) => v - e.deltaX);
      this.y.update((v) => v - e.deltaY);
    }
  }
  protected agarra(e: PointerEvent): void {
    if ((e.target as HTMLElement).closest('[data-paso]')) return;
    this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.suave.set(false);
  }
  protected arrastra(e: PointerEvent): void {
    const antes = this.dedos.get(e.pointerId);
    if (!antes) return;
    const otro = [...this.dedos].find(([id]) => id !== e.pointerId)?.[1];
    if (otro) {
      const caja = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const d = (p: { x: number; y: number }) => Math.hypot(p.x - otro.x, p.y - otro.y) || 1;
      this.zoom(d({ x: e.clientX, y: e.clientY }) / d(antes), (e.clientX + otro.x) / 2 - caja.left, (e.clientY + otro.y) / 2 - caja.top);
    } else {
      this.x.update((v) => v + e.clientX - antes.x);
      this.y.update((v) => v + e.clientY - antes.y);
    }
    this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  protected deja(e: PointerEvent): void {
    this.dedos.delete(e.pointerId);
  }
  /** Tocar el mapa lleva allí. */
  protected salta(e: MouseEvent): void {
    const svg = e.currentTarget as SVGSVGElement;
    const m = svg.getScreenCTM()?.inverse();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    this.suave.set(true);
    this.x.set(this.tamano().w / 2 - p.x * this.k());
    this.y.set(this.tamano().h / 2 - p.y * this.k());
  }
  private centra(id: string): void {
    const el = this.lienzo()?.nativeElement;
    const p = this.dibujo().puestos.find((q) => q.clave === id);
    if (!el || !p) return;
    const sx = this.x() + p.x * this.k();
    const sy = this.y() + p.y * this.k();
    if (sx > 40 && sx + p.ancho * this.k() < el.clientWidth - 40 && sy > 40 && sy + p.alto * this.k() < el.clientHeight - 90) return;
    this.suave.set(true);
    this.x.set(el.clientWidth / 2 - (p.x + p.ancho / 2) * this.k());
    this.y.set((el.clientHeight - 60) / 2 - (p.y + p.alto / 2) * this.k());
  }

  // ─── Los pasos de la barra: se arrastran a su sitio, o se tocan y luego se toca dónde van ───
  protected readonly poniendo = signal<TipoDeNodo | null>(null);
  protected readonly fantasma = signal<{ tipo: TipoDeNodo; x: number; y: number } | null>(null);
  protected readonly encima = signal<string | null>(null);
  private cogido: { tipo: TipoDeNodo; x: number; y: number } | null = null;
  private recienSoltado = false;

  protected sigue = (t: TipoDeNodo) => TIPOS_QUE_SIGUEN.includes(t);
  protected cambiable(n: Nodo): boolean {
    const t = this.poniendo();
    return !!t && !this.sigue(t) && !this.sigue(n.tipo) && n.id !== this.raiz().id;
  }
  protected caben = (h: Hueco) => (h.salida.nodo ? TIPOS_QUE_SIGUEN : [...TIPOS_QUE_SIGUEN, ...TIPOS_QUE_ACABAN]);
  protected coge(e: PointerEvent, tipo: TipoDeNodo): void {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.cogido = { tipo, x: e.clientX, y: e.clientY };
    this.recienSoltado = false;
  }
  protected lleva(e: PointerEvent): void {
    const c = this.cogido;
    if (!c || (!this.fantasma() && Math.hypot(e.clientX - c.x, e.clientY - c.y) < 6)) return;
    if (!this.fantasma()) {
      this.suelta();
      this.poniendo.set(c.tipo);
    }
    this.fantasma.set({ tipo: c.tipo, x: e.clientX, y: e.clientY });
    this.encima.set(document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hueco]')?.getAttribute('data-hueco') ?? null);
  }
  protected suelta2(e: PointerEvent): void {
    this.cogido = null;
    const f = this.fantasma();
    if (!f) return;
    this.lleva(e);
    const donde = this.encima();
    this.fantasma.set(null);
    this.encima.set(null);
    this.poniendo.set(null);
    this.recienSoltado = true;
    if (!donde) return;
    if (donde.startsWith('=')) {
      const n = buscar(this.raiz(), donde.slice(1));
      if (n) this.sustituye(n, f.tipo);
      return;
    }
    for (const padre of recorrer(this.raiz())) {
      const salida = padre.salidas.find((s) => claveDeHueco(padre, s) === donde);
      if (salida) return this.pone(f.tipo, { padre, salida });
    }
  }
  protected marca(t: TipoDeNodo): void {
    if (this.recienSoltado) {
      this.recienSoltado = false;
      return;
    }
    const ya = this.poniendo() === t;
    this.suelta();
    this.poniendo.set(ya ? null : t);
  }
  protected toca(n: Nodo): void {
    const t = this.poniendo();
    if (t && this.cambiable(n)) this.sustituye(n, t);
    else this.elige(n.id);
  }
  /** El paso nuevo se queda con lo que venía detrás. */
  protected pone(t: TipoDeNodo, { padre, salida }: Hueco): void {
    if (salida.nodo && !this.sigue(t)) return;
    const base = nuevoNodo(t);
    const nodo = salida.nodo ? { ...base, salidas: base.salidas.map((s, i) => (i === 0 ? { ...s, nodo: salida.nodo } : s)) } : base;
    this.apunta(cambiar(this.raiz(), padre.id, (x) => ({ ...x, salidas: x.salidas.map((s) => (s.id === salida.id ? { ...s, nodo } : s)) })));
    this.poniendo.set(null);
    this.elige(nodo.id);
  }
  private sustituye(n: Nodo, t: TipoDeNodo): void {
    const nodo = nuevoNodo(t);
    this.apunta(cambiar(this.raiz(), n.id, () => nodo));
    this.poniendo.set(null);
    this.elige(nodo.id);
  }

  // ─── Editar, deshacer y probar ───
  protected readonly pasado = signal<readonly Nodo[]>([]);
  protected readonly futuro = signal<readonly Nodo[]>([]);
  private ultima = { clave: '', ms: 0 };

  /** Escribir seguido en el mismo paso cuenta como un solo cambio. */
  private apunta(nueva: Nodo | null, clave = ''): void {
    if (!nueva) return;
    const ms = Date.now();
    if (!clave || clave !== this.ultima.clave || ms - this.ultima.ms > 1500) this.pasado.update((xs) => [...xs.slice(-49), this.raiz()]);
    this.ultima = { clave, ms };
    this.futuro.set([]);
    this.raiz.set(nueva);
  }
  protected atras(): void {
    const antes = this.pasado().at(-1);
    if (!antes) return;
    this.futuro.update((xs) => [...xs, this.raiz()]);
    this.pasado.update((xs) => xs.slice(0, -1));
    this.ultima = { clave: '', ms: 0 };
    this.raiz.set(antes);
  }
  protected adelante(): void {
    const luego = this.futuro().at(-1);
    if (!luego) return;
    this.pasado.update((xs) => [...xs, this.raiz()]);
    this.futuro.update((xs) => xs.slice(0, -1));
    this.raiz.set(luego);
  }
  protected atajo(e: KeyboardEvent): void {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || (e.target as HTMLElement).closest?.('input, textarea')) return;
    e.preventDefault();
    if (e.shiftKey) this.adelante();
    else this.atras();
  }
  protected elige(id: string): void {
    this.probando.set(false);
    this.camino.set([]);
    this.poniendo.set(null);
    this.elegido.set(id);
    setTimeout(() => this.centra(id));
  }
  protected suelta(): void {
    this.elegido.set(null);
    this.probando.set(false);
    this.camino.set([]);
  }
  protected escapa(): void {
    if (this.poniendo()) this.poniendo.set(null);
    else this.suelta();
  }
  protected prueba(): void {
    const si = !this.probando();
    this.suelta();
    this.poniendo.set(null);
    this.probando.set(si);
  }
  protected avanza(ids: readonly string[]): void {
    this.camino.set(ids);
    setTimeout(() => this.centra(ids[ids.length - 1]));
  }
  protected cambia(n: Nodo): void {
    this.apunta(cambiar(this.raiz(), n.id, () => n), n.id);
  }
  /** Al quitar un paso con una sola salida, lo de detrás sube; si se abría en varias, se va con él. Nada llega a los clientes hasta publicar. */
  protected borra(n: Nodo): void {
    const sigue = n.salidas.length === 1 ? n.salidas[0].nodo : null;
    const antes = this.raiz();
    const conEl = sigue ? 0 : recorrer(n).length - 1;
    const padre = this.dibujo().puestos.find((p) => p.clave === n.id)?.padre;
    if (padre) this.apunta(cambiar(this.raiz(), padre.id, (x) => ({ ...x, salidas: x.salidas.map((s) => (s.nodo?.id === n.id ? { ...s, nodo: sigue } : s)) })));
    this.elegido.set(null);
    toast(conEl ? `Quitado «${this.nombre(n)}» y ${cuantos(conEl, 'paso que salía', 'pasos que salían')} de él` : `Quitado «${this.nombre(n)}»`, { action: { label: 'Deshacer', onClick: () => this.apunta(antes) } });
  }
  protected descarta(): void {
    const r = this.recorrido();
    if (r) this.apunta(r.raiz);
  }
  async guarda(): Promise<void> {
    const r = this.recorrido();
    if (!r) return;
    const n = this.avisos().length;
    if (n && !(await this.confirmar.pide({ titulo: 'Publicar con avisos', texto: `${this.avisos()[0].texto}${n > 1 ? ` y ${cuantos(n - 1, 'aviso más', 'avisos más')}` : ''}. Los clientes lo notarán.`, accion: 'Publicar igualmente' }))) return;
    const antes = r.raiz;
    this.store.cambia(r.id, { raiz: this.raiz() });
    this.historial.registra('Recorridos', `Publicó «${r.nombre}»`, () => this.store.cambia(r.id, { raiz: antes }));
  }
}

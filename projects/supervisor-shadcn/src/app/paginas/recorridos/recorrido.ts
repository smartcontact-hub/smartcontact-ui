import { afterNextRender, Component, computed, effect, ElementRef, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';

import { CanalEtiqueta, Vacio } from '@app/comun/piezas';
import { Confirmar, type ConCambios } from '@app/core/confirmar';
import { cuantos } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { buscar, cambiar, fallos, hijos, type Nodo, nuevoNodo, RecorridosStore, type TipoDeNodo, TIPOS, TIPOS_QUE_SE_ANADEN } from '@app/core/recorridos';

import { Paso } from './paso';
import { Prueba } from './prueba';
import { ALTO, ANCHO, type Puesto, trazar } from './trazado';

@Component({
  selector: 'app-recorrido',
  imports: [NgTemplateOutlet, NgIcon, RouterLink, HlmButton, HlmDropdownMenuImports, HlmPopoverImports, HlmSheetImports, HlmToggleGroupImports, CanalEtiqueta, Vacio, Paso, Prueba],
  host: { class: 'flex h-[calc(100svh-3.5rem)] min-h-0 flex-col border-t md:h-[calc(100svh-4rem-2px)]', '(document:keydown.escape)': 'suelta()' },
  template: `
    @if (recorrido(); as r) {
      <header class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-3 md:px-4">
        <a hlmBtn variant="ghost" size="icon" routerLink="/recorridos" aria-label="Volver a Recorridos"><ng-icon name="lucideArrowLeft" /></a>
        <div class="min-w-0 flex-1">
          <h1 class="truncate font-medium">{{ r.nombre }}</h1>
          <p class="text-muted-foreground flex items-center gap-1.5 truncate text-sm"><app-canal [canal]="r.canal" [solo]="true" />{{ r.entrada }}</p>
        </div>
        @if (avisos().length) {
          <hlm-popover align="end" sideOffset="6">
            <button hlmBtn hlmPopoverTrigger variant="ghost" class="text-warning-ink"><ng-icon name="lucideTriangleAlert" /><span class="max-sm:sr-only">{{ cuantos(avisos().length, 'aviso', 'avisos') }}</span></button>
            <hlm-popover-content *hlmPopoverPortal="let ctx" class="w-72 gap-0 p-1.5">
              @for (f of avisos(); track f.nodoId + f.texto) { <button type="button" class="hover:bg-muted rounded-md p-2 text-left text-sm" (click)="elige(f.nodoId)">{{ f.texto }}</button> }
            </hlm-popover-content>
          </hlm-popover>
        }
        <button hlmBtn [variant]="probando() ? 'secondary' : 'outline'" (click)="prueba()"><ng-icon [name]="probando() ? 'lucideX' : 'lucidePhoneCall'" />{{ probando() ? 'Cerrar la prueba' : 'Probar' }}</button>
        @if (cambiado()) {
          <button hlmBtn variant="ghost" (click)="raiz.set(r.raiz)">Descartar</button>
          <button hlmBtn (click)="publica()">Publicar</button>
        }
      </header>

      <div class="flex min-h-0 flex-1">
        <div class="relative min-w-0 flex-1">
          @if (vista() === 'dibujo') {
            <div #lienzo class="absolute inset-0 cursor-grab touch-none overflow-hidden active:cursor-grabbing [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px]"
              (pointerdown)="agarra($event)" (pointermove)="arrastra($event)" (pointerup)="deja($event)" (pointercancel)="deja($event)" (wheel)="rueda($event)">
              <div class="absolute top-0 left-0 origin-top-left" [class.movido]="suave()" [style.transform]="'translate(' + x() + 'px,' + y() + 'px) scale(' + k() + ')'" [style.width.px]="dibujo().ancho" [style.height.px]="dibujo().alto">
                <svg class="pointer-events-none absolute inset-0 overflow-visible" [attr.width]="dibujo().ancho" [attr.height]="dibujo().alto" aria-hidden="true">
                  @for (c of dibujo().cables; track c.clave) {
                    <path [attr.d]="c.d" fill="none" stroke-linecap="round" class="transition-[stroke,opacity] duration-300" [attr.stroke-width]="c.grosor" [attr.stroke]="camino().includes(c.hasta) ? 'var(--ring)' : 'color-mix(in oklch, var(--muted-foreground) 32%, var(--background))'" [attr.opacity]="camino().length && !camino().includes(c.hasta) ? 0.4 : 1" />
                  }
                </svg>
                @for (p of dibujo().puestos; track p.clave) {
                  <div class="absolute" [style.left.px]="p.x" [style.top.px]="p.y" [style.width.px]="ancho">
                    @if (rotulo(p); as t) { <span class="text-muted-foreground absolute -top-5 left-1 flex max-w-full items-center gap-1 truncate text-xs">@if (p.salida?.tecla && r.canal === 'phone') { <span class="bg-secondary text-secondary-foreground grid size-4 place-items-center rounded-sm text-[11px] tabular-nums">{{ p.salida?.tecla }}</span> }<span class="truncate">{{ t }}</span></span> }
                    @if (p.nodo; as n) {
                      <button type="button" data-paso (click)="elige(n.id)" class="bg-card focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-xl border px-2.5 text-left shadow-xs outline-none transition-[border-color,box-shadow,opacity] duration-200 focus-visible:ring-3" [style.height.px]="alto"
                        [class]="(elegido() === n.id ? 'border-ring ring-ring/30 ring-3' : camino().at(-1) === n.id ? 'border-ring ring-ring/30 ring-3' : 'hover:border-foreground/25') + (camino().length && !camino().includes(n.id) ? ' opacity-45' : '')">
                        <span class="grid size-9 shrink-0 place-items-center rounded-lg text-lg" [class]="tipos[n.tipo].tono"><ng-icon [name]="tipos[n.tipo].icono" /></span>
                        <span class="min-w-0 flex-1"><span class="block truncate text-sm font-medium">{{ nombre(n) }}</span><span class="text-muted-foreground block truncate text-xs">{{ detalle(n) }}</span></span>
                        @if (conAviso().has(n.id)) { <ng-icon name="lucideTriangleAlert" class="text-warning-ink shrink-0 text-base" aria-label="Tiene un aviso" /> }
                        @else if (p.trafico < 99.5) { <span class="text-muted-foreground shrink-0 self-start pt-2 text-xs tabular-nums">{{ p.trafico < 1 ? '<1' : p.trafico.toFixed(0) }}&nbsp;%</span> }
                      </button>
                    } @else {
                      <button type="button" data-paso [hlmDropdownMenuTrigger]="nuevo" [hlmDropdownMenuTriggerData]="{ $implicit: p }" align="start" class="border-destructive/50 text-destructive hover:bg-destructive/5 focus-visible:ring-ring/50 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed text-sm outline-none focus-visible:ring-3" [style.height.px]="alto"><ng-icon name="lucidePlus" />Añadir un paso</button>
                    }
                  </div>
                }
              </div>
            </div>
            <div class="bg-background absolute bottom-3 left-3 flex items-center rounded-lg border p-0.5 shadow-xs">
              <button hlmBtn variant="ghost" size="icon-sm" (click)="zoom(0.8)" aria-label="Alejar"><ng-icon name="lucideMinus" /></button>
              <button hlmBtn variant="ghost" size="sm" class="w-14 tabular-nums" (click)="encaja()" aria-label="Ver entero">{{ (k() * 100).toFixed(0) }}&nbsp;%</button>
              <button hlmBtn variant="ghost" size="icon-sm" (click)="zoom(1.25)" aria-label="Acercar"><ng-icon name="lucidePlus" /></button>
            </div>
          } @else {
            <div class="absolute inset-0 overflow-y-auto p-4"><ul class="mx-auto max-w-xl pb-16"><ng-container [ngTemplateOutlet]="rama" [ngTemplateOutletContext]="{ $implicit: raiz() }" /></ul></div>
          }
          <hlm-toggle-group type="single" variant="outline" size="sm" class="bg-background absolute right-3 bottom-3 shadow-xs" [value]="vista()" (valueChange)="$event && vista.set($any($event))" aria-label="Cómo verlo">
            <button hlmToggleGroupItem value="dibujo">Dibujo</button><button hlmToggleGroupItem value="lista">Lista</button>
          </hlm-toggle-group>
        </div>

        @if (!movil() && (probando() || actual())) {
          <aside class="flex w-84 shrink-0 flex-col border-l" aria-label="Detalle"><ng-container [ngTemplateOutlet]="panel" /></aside>
        }
      </div>

      @if (movil()) {
        <hlm-sheet side="bottom" [state]="probando() || actual() ? 'open' : 'closed'" (stateChanged)="$event === 'closed' && suelta()">
          <hlm-sheet-content *hlmSheetPortal="let ctx" class="h-[78svh] gap-0 rounded-t-2xl" [showCloseButton]="false">
            <h2 hlmSheetTitle class="sr-only">{{ probando() ? 'Probar la llamada' : 'Editar el paso' }}</h2>
            <ng-container [ngTemplateOutlet]="panel" />
          </hlm-sheet-content>
        </hlm-sheet>
      }

      <ng-template #panel>
        @if (probando()) {
          <app-prueba [recorrido]="r" [raiz]="raiz()" (camino)="sigue($event)" />
        } @else if (actual(); as n) {
          <div class="flex items-center gap-3 border-b px-4 py-3">
            <span class="grid size-8 shrink-0 place-items-center rounded-lg text-base" [class]="tipos[n.tipo].tono"><ng-icon [name]="tipos[n.tipo].icono" /></span>
            <div class="min-w-0 flex-1"><h2 class="truncate text-sm font-medium">{{ tipos[n.tipo].nombre }}</h2><p class="text-muted-foreground truncate text-xs">{{ tipos[n.tipo].ayuda }}</p></div>
            <button hlmBtn variant="ghost" size="icon-sm" (click)="suelta()" aria-label="Cerrar"><ng-icon name="lucideX" /></button>
          </div>
          <div class="min-h-0 flex-1 overflow-y-auto"><app-paso [nodo]="n" [raiz]="n.id === raiz().id" [escrito]="r.canal !== 'phone'" [fallos]="delPaso(n.id)" (cambia)="cambia($event)" (borra)="borra(n)" /></div>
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

      <ng-template #nuevo let-p>
        <hlm-dropdown-menu class="w-64">
          @for (t of anadibles; track t) { <button hlmDropdownMenuItem (triggered)="anade(p, t)"><ng-icon [name]="tipos[t].icono" /><span class="grid text-left"><span>{{ tipos[t].nombre }}</span><span class="text-muted-foreground text-xs">{{ tipos[t].ayuda }}</span></span></button> }
        </hlm-dropdown-menu>
      </ng-template>
    } @else {
      <app-vacio class="my-auto" icono="lucideWorkflow" titulo="Este recorrido ya no existe"><a hlmBtn variant="outline" routerLink="/recorridos">Ver los recorridos</a></app-vacio>
    }
  `,
  styles: `.movido { transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1); }`,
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
  protected readonly anadibles = TIPOS_QUE_SE_ANADEN;
  protected readonly ancho = ANCHO;
  protected readonly alto = ALTO;
  protected readonly cuantos = cuantos;

  protected readonly recorrido = computed(() => this.store.recorrido(Number(this.id())) ?? null);
  protected readonly raiz = linkedSignal<Nodo>(() => this.recorrido()?.raiz ?? nuevoNodo('fin'));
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
  }

  protected nombre = (n: Nodo) => (n.tipo === 'cola' ? this.mundo.nombreDeCola(n.colaId ?? 0).split(',')[0] : n.nombre || TIPOS[n.tipo].nombre);
  protected detalle(n: Nodo): string {
    if (n.tipo === 'cola') return cuantos(this.mundo.personasDe(n.colaId ?? 0).length, 'persona', 'personas');
    if (n.tipo === 'opciones' && !n.texto) return 'Se comprueba solo';
    if (n.tipo === 'pregunta') return `Pide ${(n.datos ?? []).map((d) => (d === d.toUpperCase() ? d : d.toLowerCase())).join(' y ') || 'un dato'}`;
    if (n.tipo === 'horario') return 'Según la hora';
    return n.texto || n.telefono || TIPOS[n.tipo].nombre;
  }
  protected rotulo = (p: Puesto) => (p.padre && p.padre.salidas.length > 1 ? (p.salida?.nombre ?? '') : '');

  // ─── El lienzo ───
  private readonly lienzo = viewChild<ElementRef<HTMLElement>>('lienzo');
  protected readonly x = signal(24);
  protected readonly y = signal(40);
  protected readonly k = signal(1);
  protected readonly suave = signal(false);
  private readonly dedos = new Map<number, { x: number; y: number }>();

  protected encaja(): void {
    const el = this.lienzo()?.nativeElement;
    if (!el) return;
    const { ancho, alto } = this.dibujo();
    // Entero si se puede leer; si no, a un tamaño legible y desde el principio.
    const k = Math.max(0.8, Math.min(1, (el.clientWidth - 56) / ancho, (el.clientHeight - 110) / alto));
    const entrada = this.dibujo().puestos[0].y * k;
    this.suave.set(true);
    this.k.set(k);
    this.x.set(Math.max(28, (el.clientWidth - ancho * k) / 2));
    this.y.set(alto * k < el.clientHeight - 80 ? (el.clientHeight - alto * k) / 2 : Math.min(44, el.clientHeight / 2 - entrada));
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
  private centra(id: string): void {
    const el = this.lienzo()?.nativeElement;
    const p = this.dibujo().puestos.find((q) => q.clave === id);
    if (!el || !p) return;
    const sx = this.x() + p.x * this.k();
    const sy = this.y() + p.y * this.k();
    if (sx > 40 && sx + ANCHO * this.k() < el.clientWidth - 40 && sy > 40 && sy + ALTO * this.k() < el.clientHeight - 60) return;
    this.suave.set(true);
    this.x.set(el.clientWidth / 2 - (p.x + ANCHO / 2) * this.k());
    this.y.set(el.clientHeight / 2 - (p.y + ALTO / 2) * this.k());
  }

  // ─── Editar y probar ───
  protected elige(id: string): void {
    this.probando.set(false);
    this.camino.set([]);
    this.elegido.set(id);
    setTimeout(() => this.centra(id));
  }
  protected suelta(): void {
    this.elegido.set(null);
    this.probando.set(false);
    this.camino.set([]);
  }
  protected prueba(): void {
    const si = !this.probando();
    this.suelta();
    this.probando.set(si);
    if (si && this.k() < 0.85) setTimeout(() => this.zoom(0.9 / this.k()));
  }
  protected sigue(ids: readonly string[]): void {
    this.camino.set(ids);
    setTimeout(() => this.centra(ids[ids.length - 1]));
  }
  protected cambia(n: Nodo): void {
    this.raiz.update((r) => cambiar(r, n.id, () => n) ?? r);
  }
  protected anade(p: Puesto, t: TipoDeNodo): void {
    const { padre, salida } = p;
    if (!padre || !salida) return;
    const nodo = nuevoNodo(t);
    this.raiz.update((r) => cambiar(r, padre.id, (x) => ({ ...x, salidas: x.salidas.map((s) => (s.id === salida.id ? { ...s, nodo } : s)) })) ?? r);
    this.elige(nodo.id);
  }
  /** Al quitar un paso con una sola salida, lo de detrás sube; si se abría en varias, se pregunta. */
  protected async borra(n: Nodo): Promise<void> {
    const sigue = n.salidas.length === 1 ? n.salidas[0].nodo : null;
    if (n.salidas.length > 1 && hijos(n).length && !(await this.confirmar.pide({ titulo: `Quitar «${this.nombre(n)}»`, texto: 'También se quita todo lo que sale de este paso.', accion: 'Quitar', destructiva: true }))) return;
    this.raiz.update((r) => {
      const padre = this.dibujo().puestos.find((p) => p.clave === n.id)?.padre;
      return padre ? (cambiar(r, padre.id, (x) => ({ ...x, salidas: x.salidas.map((s) => (s.nodo?.id === n.id ? { ...s, nodo: sigue } : s)) })) ?? r) : r;
    });
    this.elegido.set(null);
  }
  protected async publica(): Promise<void> {
    const r = this.recorrido();
    if (!r) return;
    const n = this.avisos().length;
    if (n && !(await this.confirmar.pide({ titulo: 'Publicar con avisos', texto: `${this.avisos()[0].texto}${n > 1 ? ` y ${cuantos(n - 1, 'aviso más', 'avisos más')}` : ''}. Los clientes lo notarán.`, accion: 'Publicar igualmente' }))) return;
    const antes = r.raiz;
    this.store.cambia(r.id, { raiz: this.raiz() });
    this.historial.registra('Recorridos', `Publicó «${r.nombre}»`, () => this.store.cambia(r.id, { raiz: antes }));
  }
}

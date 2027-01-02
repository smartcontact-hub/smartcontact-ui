import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, Component, computed, contentChildren, DestroyRef, Directive, ElementRef, inject, input, signal, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { annotate } from 'rough-notation';
import type { RoughAnnotation } from 'rough-notation/lib/model';

type Trazo = 'underline' | 'circle' | 'box' | 'bracket' | 'crossed-off' | 'highlight';
/** Un hueco no lleva trazo: va pintado, con el número dentro. */
type Marcado = Trazo | 'hueco';
/** Cuánto se separa el trazo de lo que marca: el círculo, lo bastante para no pisar las letras. */
const HUECO: Readonly<Record<Trazo, number | [number, number]>> = { underline: 2, highlight: [0, 3], circle: [5, 11], bracket: [2, 8], box: 6, 'crossed-off': 1 };
/** Y a cuánto queda su número. */
const LEJOS: Readonly<Record<Trazo, number>> = { bracket: 18, circle: 17, box: 12, underline: 7, highlight: 9, 'crossed-off': 0 };
type Lado = 'antes' | 'ahora';
interface Caja { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/** Lo que se marca a lápiz en un ejemplo, con la nota que lo explica. */
@Directive({ selector: '[appTrazo]', host: { '[attr.data-trazo]': 'tipo()' } })
export class LoMarcado {
  readonly tipo = input.required<Marcado>({ alias: 'appTrazo' });
  readonly nota = input.required<string>();
  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

/**
 * Una decisión de diseño contada con dos ejemplos vivos: cómo se suele hacer y cómo está aquí. Lo importante va subrayado a
 * mano (rough-notation, MIT) y numerado; al pasar por una nota, lo demás se apaga y queda a la vista solo de lo que habla.
 */
@Component({
  selector: 'app-leccion',
  imports: [NgTemplateOutlet, RouterLink, NgIcon, HlmButton],
  host: { class: 'block scroll-mt-20', '[id]': "practica() ? 'practica' : 'leccion-' + numero()" },
  template: `
    @if (practica()) {
      <div class="max-w-2xl"><ng-container [ngTemplateOutlet]="lado" [ngTemplateOutletContext]="{ $implicit: 'antes' }" /></div>
    } @else {
    <h3 class="flex gap-3 text-lg font-medium tracking-tight"><span class="text-muted-foreground min-w-6 tabular-nums">{{ numero() }}</span>{{ titulo() }}</h3>
    <p class="text-muted-foreground mt-1 max-w-[68ch] ps-9 text-sm leading-relaxed"><ng-content /></p>

    <div class="mt-5 grid items-start gap-x-6 gap-y-8 @3xl:grid-cols-2">
      <ng-container [ngTemplateOutlet]="lado" [ngTemplateOutletContext]="{ $implicit: 'antes' }" />
      <ng-container [ngTemplateOutlet]="lado" [ngTemplateOutletContext]="{ $implicit: 'ahora' }" />
    </div>

    <p class="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-s-2 border-primary ps-4">
      <span class="max-w-[66ch]"><span class="text-[0.9375rem] font-medium text-pretty">{{ regla() }}</span><span class="text-muted-foreground mt-1 block text-sm">Cuándo no: {{ salvo() }}</span></span>
      <a [routerLink]="ruta()" class="text-primary focus-visible:ring-ring/50 inline-flex items-center gap-1 rounded-sm text-sm whitespace-nowrap underline-offset-4 outline-none hover:underline focus-visible:ring-3">Míralo en {{ donde() }}<ng-icon name="lucideArrowRight" class="text-base" /></a>
    </p>

    }

    <ng-template #lado let-l>
      <figure class="min-w-0">
        @if (!practica()) { <figcaption class="mb-2 flex items-center gap-2 text-sm font-medium"><span class="size-2 rounded-full" [class]="l === 'antes' ? 'bg-destructive' : 'bg-success'" aria-hidden="true"></span>{{ l === 'antes' ? (real() ? 'Antes' : 'Lo habitual') : (real() ? 'Ahora' : 'Aquí') }}</figcaption> }
        <!-- El ejemplo es un dibujo: se mira, no se toca. Lo que enseña está escrito en las notas de debajo. -->
        <div #caja class="ejemplo bg-background relative isolate flex min-h-60 items-center justify-center overflow-hidden rounded-xl border p-5 @lg:p-7" [attr.data-lado]="l" inert>
          <div class="mirada w-full transition-[filter] duration-200">
            @if (l === 'antes') { <ng-content select="[antes]" /> } @else { <ng-content select="[ahora]" /> }
          </div>
          @let f = foco();
          <span class="foco pointer-events-none absolute z-10 rounded-lg transition-[left,top,width,height,opacity] duration-200" [class.opacity-0]="f?.lado !== l" [style.left.px]="f?.x" [style.top.px]="f?.y" [style.width.px]="f?.w" [style.height.px]="f?.h"></span>
          @for (n of notas()[l === 'antes' ? 'antes' : 'ahora']; track n.i) {
            @if (sitios()[n.i]; as s) { <span class="numero absolute z-20 grid size-4.5 place-items-center rounded-full text-[0.6875rem] leading-none font-semibold tabular-nums transition-opacity" [class.opacity-0]="!visto() || (practica() && !resuelta())" [style.left.px]="s.x" [style.top.px]="s.y">{{ n.n }}</span> }
          }
        </div>
        @if (practica()) { <button hlmBtn class="my-4" [attr.aria-expanded]="resuelta()" (click)="resuelve()">{{ resuelta() ? 'Esconder los fallos' : 'Ver los fallos' }}</button> }
        <ol class="mt-2 grid gap-px" [hidden]="practica() && !resuelta()">
          @for (n of notas()[l === 'antes' ? 'antes' : 'ahora']; track n.i) {
            <li><button type="button" class="hover:bg-muted focus-visible:ring-ring/50 aria-pressed:bg-muted -mx-2 flex w-[calc(100%+1rem)] gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-3" [attr.data-lado]="l" [attr.aria-pressed]="fijo() === n.i" (mouseenter)="mira(n.i)" (mouseleave)="mira(fijo())" (focus)="mira(n.i)" (blur)="suelta()" (click)="fija(n.i)">
              <span class="numero mt-px grid size-4.5 shrink-0 place-items-center rounded-full text-[0.6875rem] leading-none font-semibold tabular-nums" aria-hidden="true">{{ n.n }}</span>{{ n.nota }}
            </button></li>
          }
        </ol>
      </figure>
    </ng-template>
  `,
})
export class Leccion {
  readonly numero = input(0);
  readonly titulo = input('');
  readonly regla = input('');
  /** Cuándo no aplicarla: una regla sin límite se usa mal. */
  readonly salvo = input('');
  readonly donde = input('');
  readonly ruta = input('/');
  /** La versión de la izquierda existió de verdad en esta herramienta. */
  readonly real = input(false);

  /** Un solo ejemplo, sin marcas hasta que se piden: para buscar los fallos uno mismo. */
  readonly practica = input(false);
  protected readonly resuelta = signal(false);
  private trazos: readonly RoughAnnotation[] = [];

  private readonly marcados = contentChildren(LoMarcado, { descendants: true });
  private readonly cajas = viewChildren<ElementRef<HTMLElement>>('caja');
  private readonly ladoDe = (m: LoMarcado): Lado => (m.el.closest('[antes]') ? 'antes' : 'ahora');
  protected readonly notas = computed(() => {
    const sale: Record<Lado, { i: number; n: number; nota: string }[]> = { antes: [], ahora: [] };
    this.marcados().forEach((m, i) => {
      const suyas = sale[this.ladoDe(m)];
      suyas.push({ i, n: suyas.length + 1, nota: m.nota() });
    });
    return sale;
  });
  protected readonly visto = signal(false);
  /** Dónde va el número de cada marca: en su esquina, sin salirse del ejemplo. */
  protected readonly sitios = signal<readonly { x: number; y: number }[]>([]);
  protected readonly fijo = signal<number | null>(null);
  protected readonly foco = signal<(Caja & { lado: Lado }) | null>(null);

  constructor() {
    const yo = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruye = inject(DestroyRef);
    afterNextRender(() => {
      const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const trazos = (this.trazos = this.marcados().flatMap((m) => { const tipo = m.tipo(); return tipo === 'hueco' ? [] : annotate(m.el, { type: tipo, color: 'currentColor', strokeWidth: tipo === 'highlight' ? 1 : 2, padding: HUECO[tipo], iterations: 2, multiline: tipo === 'highlight', brackets: 'right', animate: !quieto, animationDuration: 500 }); }));
      // Se dibujan cuando el ejemplo llega a la vista, y se vuelven a trazar si la hoja cambia de ancho.
      const llega = new IntersectionObserver((x) => {
        if (!x.some((e) => e.isIntersecting)) return;
        llega.disconnect();
        this.mide();
        this.visto.set(true);
        if (!this.practica()) trazos.forEach((t) => t.show());
      }, { threshold: 0.25 });
      llega.observe(yo);
      const cambia = new ResizeObserver(() => {
        this.mide();
        this.mira(this.fijo());
        if (!this.visto() || (this.practica() && !this.resuelta())) return;
        trazos.forEach((t) => {
          t.animate = false;
          t.hide();
          t.show();
        });
      });
      cambia.observe(yo);
      destruye.onDestroy(() => {
        llega.disconnect();
        cambia.disconnect();
        trazos.forEach((t) => t.remove());
      });
    });
  }

  private cajaDe(m: LoMarcado): Caja & { ancho: number } {
    const fuera = this.cajas().find((c) => c.nativeElement.contains(m.el))?.nativeElement.getBoundingClientRect();
    const d = m.el.getBoundingClientRect();
    return { x: d.left - (fuera?.left ?? 0) - 1, y: d.top - (fuera?.top ?? 0) - 1, w: d.width, h: d.height, ancho: fuera?.width ?? 0 };
  }
  private mide(): void {
    // Al lado de lo marcado, a media altura. Lo tachado lleva detrás más texto de su línea: su número va delante.
    this.sitios.set(this.marcados().map((m) => {
      const c = this.cajaDe(m);
      const tipo = m.tipo();
      const x = tipo === 'crossed-off' ? c.x - 34 : tipo === 'hueco' ? c.x + c.w / 2 - 9 : c.x + c.w + LEJOS[tipo];
      return { x: Math.max(3, Math.min(x, c.ancho - 23)), y: c.y + c.h / 2 - 9 };
    }));
  }
  protected mira(i: number | null): void {
    const m = i === null ? undefined : this.marcados()[i];
    if (!m) return this.foco.set(null);
    const c = this.cajaDe(m);
    this.foco.set({ lado: this.ladoDe(m), x: c.x - 10, y: c.y - 8, w: c.w + 20, h: c.h + 16 });
  }
  protected resuelve(): void {
    this.resuelta.update((x) => !x);
    this.suelta();
    this.trazos.forEach((t) => (this.resuelta() ? t.show() : t.hide()));
  }
  protected fija(i: number): void {
    this.fijo.update((x) => (x === i ? null : i));
    this.mira(this.fijo());
  }
  protected suelta(): void {
    this.fijo.set(null);
    this.mira(null);
  }
}

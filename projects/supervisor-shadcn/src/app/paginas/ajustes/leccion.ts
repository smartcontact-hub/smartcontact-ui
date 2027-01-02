import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, Component, computed, contentChildren, DestroyRef, ElementRef, inject, input, signal, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import type { RoughAnnotation } from 'rough-notation/lib/model';

import { Apunte, type Caja, cajaDe, flecha, LoMarcado, traza } from './trazos';

type Lado = 'antes' | 'ahora';
interface Dibujo { readonly flechas: readonly string[]; readonly velo: string }
/** Lo que se puede hacer con los ejemplos sin salir de la lección. */
const PRUEBAS = {
  ojos: { icono: 'lucideEye', nombre: 'Entorna los ojos', pregunta: '¿Qué sigues viendo en cada una?' },
  color: { icono: 'lucideContrast', nombre: 'Quítale el color', pregunta: '¿En cuál ves antes la que va mal?' },
  huecos: { icono: 'lucidePalette', nombre: 'Pinta los huecos', pregunta: '¿Cuánto hay entre cada cosa?' },
} as const;
const NADA: Dibujo = { flechas: [], velo: '' };
const hueco = ({ x, y, w, h }: Caja, alto: number): string => `M${x - 14} ${y - alto}h${w + 28}v${h + alto * 2}h${-w - 28}z`;

/**
 * Una decisión de diseño en su caja, siempre con las mismas partes y en el mismo orden: qué hacer, cuánto cambia, los dos
 * ejemplos con lo importante marcado a mano, por qué y cuándo no. Quien pasa deprisa se queda con el título, la cifra y los
 * rótulos de los ejemplos; quien se para tiene lo demás.
 */
@Component({
  selector: 'app-leccion',
  imports: [NgTemplateOutlet, RouterLink, NgIcon, HlmButton],
  host: { class: 'bg-card block scroll-mt-28 rounded-2xl border p-4 @xl:p-6 @3xl:p-8', '[id]': "'leccion-' + numero()" },
  template: `
    <div class="grid gap-x-10 gap-y-4 @3xl:grid-cols-[1fr_auto]">
      <div class="flex gap-4">
        <span class="apunte text-primary! shrink-0 text-[2.75rem]! leading-8!" aria-hidden="true">{{ numero() }}</span>
        <div class="min-w-0">
          <h3 class="text-2xl leading-8 font-semibold tracking-tight text-balance">{{ titulo() }}</h3>
          <p class="mt-2 max-w-[54ch] text-lg leading-7 text-pretty">{{ regla() }}</p>
        </div>
      </div>
      <p class="bg-muted flex h-fit w-fit items-center gap-3 rounded-xl px-4 py-3 text-lg whitespace-nowrap tabular-nums">
        <span class="sr-only">Pasa de </span><span class="text-muted-foreground relative" data-lado="antes">{{ cuenta()[0] }}<svg viewBox="0 0 100 20" preserveAspectRatio="none" class="absolute inset-y-0 -inset-x-1.5 h-full w-[calc(100%+0.75rem)]" aria-hidden="true"><path class="flecha" [class.puesta]="visto()" pathLength="1" vector-effect="non-scaling-stroke" d="M0 12C22 8 60 13 100 9" /></svg></span>
        <ng-icon name="lucideArrowRight" class="text-muted-foreground text-base" aria-hidden="true" /><span class="sr-only"> a </span>
        <span class="font-semibold">{{ cuenta()[1] }}</span>
      </p>
    </div>

    <div class="mt-6 flex flex-col gap-4">
    <div class="grid gap-4 @3xl:grid-cols-2 @3xl:gap-5">
      <ng-container [ngTemplateOutlet]="lado" [ngTemplateOutletContext]="{ $implicit: 'antes' }" />
      <ng-container [ngTemplateOutlet]="lado" [ngTemplateOutletContext]="{ $implicit: 'ahora' }" />
    </div>
    @if (prueba(); as p) {
      <!-- Con los ejemplos uno encima de otro, el botón va antes: si no, al pulsarlo el primero ya no se ve. -->
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 @max-3xl:order-first">
        <button hlmBtn variant="outline" class="aria-pressed:bg-primary/10! aria-pressed:border-primary/40!" [attr.aria-pressed]="probando()" (click)="probando.set(!probando())"><ng-icon [name]="pruebas[p].icono" />{{ pruebas[p].nombre }}</button>
        <p class="min-w-0 flex-1 basis-60 text-base text-pretty" role="status">@if (probando()) { <span class="entra block">{{ seVe() }}</span> } @else { <span class="text-muted-foreground">{{ pruebas[p].pregunta }}</span> }</p>
      </div>
    }
    </div>

    <div class="mt-5 grid gap-x-10 gap-y-6 border-t pt-5 @3xl:grid-cols-[1.25fr_1fr]">
      <section>
        <h4 class="text-sm font-medium">Por qué</h4>
        <p class="text-foreground/80 mt-1.5 max-w-[58ch] text-base leading-relaxed text-pretty"><ng-content /> <a [routerLink]="ruta()" class="text-primary focus-visible:ring-ring/50 rounded-sm font-medium whitespace-nowrap underline-offset-4 outline-none hover:underline focus-visible:ring-3">Míralo en {{ donde() }} <ng-icon name="lucideArrowRight" class="align-[-0.15em]" aria-hidden="true" /></a></p>
      </section>
      <section>
        <h4 class="text-sm font-medium">Cuándo no</h4>
        <p class="text-foreground/80 mt-1.5 max-w-[48ch] text-base leading-relaxed text-pretty">{{ salvo() }}</p>
      </section>
    </div>

    <ng-template #lado let-l>
      <figure class="flex min-w-0 flex-col overflow-hidden rounded-xl border" [attr.data-lado]="l" (mouseenter)="mirando.set(l)" (mouseleave)="mirando.set(null)">
        <figcaption class="rotulo flex items-center gap-2.5 px-4 py-2.5">
          <span class="chapa grid size-5 shrink-0 place-items-center rounded-full text-xs"><ng-icon [name]="l === 'antes' ? 'lucideX' : 'lucideCheck'" aria-hidden="true" /></span>
          <span class="min-w-0 flex-1 text-base font-medium">{{ l === 'antes' ? malo() : bueno() }}</span>
          <span class="text-sm opacity-80">{{ l === 'antes' ? (real() ? 'Antes' : 'Lo habitual') : (real() ? 'Ahora' : 'Aquí') }}</span>
        </figcaption>
        <!-- El ejemplo es un dibujo: se mira, no se toca. Las notas van repetidas fuera para quien no lo ve. -->
        <div class="bg-background relative isolate flex flex-1 overflow-hidden" inert>
          <div #mirada class="mirada flex w-full flex-col justify-center px-5 py-7 transition-[filter] duration-200 @xl:px-6 @3xl:min-h-64" [class.borroso]="probando() && prueba() === 'ojos'" [class.gris]="probando() && prueba() === 'color'" [class.pintado]="probando() && prueba() === 'huecos'">
            @if (l === 'antes') { <ng-content select="[antes]" /> } @else { <ng-content select="[ahora]" /> }
            @let d = dibujos()[l === 'antes' ? 'antes' : 'ahora'];
            <svg class="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
              <path class="velo" [attr.d]="d.velo" fill-rule="evenodd" [class.opacity-0]="mirando() !== l || probando()" />
              @for (f of d.flechas; track $index) { <path class="flecha" [class.puesta]="visto()" [attr.d]="f" pathLength="1" /> }
            </svg>
          </div>
        </div>
        <p class="sr-only">{{ dicho()[l === 'antes' ? 'antes' : 'ahora'] }}</p>
      </figure>
    </ng-template>
  `,
})
export class Leccion {
  readonly numero = input.required<number>();
  readonly titulo = input.required<string>();
  /** Lo que hay que hacer, para llevárselo a otra pantalla. */
  readonly regla = input.required<string>();
  /** Cuándo no aplicarla: una regla sin límite se usa mal. */
  readonly salvo = input.required<string>();
  /** Lo que se puede contar en los dos ejemplos, antes y después. */
  readonly cuenta = input.required<readonly [string, string]>();
  /** El rótulo de cada ejemplo: se entiende sin leer nada más. */
  readonly malo = input.required<string>();
  readonly bueno = input.required<string>();
  readonly donde = input.required<string>();
  readonly ruta = input.required<string>();
  /** La versión de la izquierda existió de verdad en esta herramienta. */
  readonly real = input(false);
  /** Una comprobación que se hace aquí mismo, y lo que se ve al hacerla. */
  readonly prueba = input<keyof typeof PRUEBAS | null>(null);
  readonly seVe = input('');

  private readonly marcados = contentChildren(LoMarcado, { descendants: true });
  private readonly apuntes = contentChildren(Apunte, { descendants: true });
  private readonly miradas = viewChildren<ElementRef<HTMLElement>>('mirada');
  protected readonly pruebas = PRUEBAS;
  protected readonly visto = signal(false);
  protected readonly probando = signal(false);
  /** El ejemplo que se está mirando: en él se apaga todo menos lo marcado. */
  protected readonly mirando = signal<Lado | null>(null);
  protected readonly dibujos = signal<Record<Lado, Dibujo>>({ antes: NADA, ahora: NADA });
  protected readonly dicho = computed(() => {
    const de = (l: Lado): string => this.apuntes().filter((a) => a.el.closest('[antes]') ? l === 'antes' : l === 'ahora').map((a) => a.texto()).join('. ');
    return { antes: de('antes'), ahora: de('ahora') };
  });

  constructor() {
    const yo = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruye = inject(DestroyRef);
    afterNextRender(() => {
      const animado = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const trazos = this.marcados().map((m) => traza(m.el, m.tipo(), animado)).filter((t): t is RoughAnnotation => t !== null);
      // Se dibujan cuando la lección llega a la vista, y se vuelven a trazar si la hoja cambia de ancho.
      const llega = new IntersectionObserver((x) => {
        if (!x.some((e) => e.isIntersecting)) return;
        llega.disconnect();
        this.mide();
        this.visto.set(true);
        trazos.forEach((t) => t.show());
      }, { rootMargin: '0px 0px -30% 0px' });
      llega.observe(yo);
      const repite = (): void => {
        this.mide();
        if (!this.visto()) return;
        trazos.forEach((t) => {
          t.animate = false;
          t.hide();
          t.show();
        });
      };
      const cambia = new ResizeObserver(repite);
      cambia.observe(yo);
      // La letra a mano llega después que el texto, y cambia lo que ocupa cada nota.
      void document.fonts.load('600 24px Caveat').then(() => this.mide());
      destruye.onDestroy(() => {
        llega.disconnect();
        cambia.disconnect();
        trazos.forEach((t) => t.remove());
      });
    });
  }

  private mide(): void {
    const de = (l: Lado): Dibujo => {
      const hoja = this.miradas()[l === 'antes' ? 0 : 1]?.nativeElement;
      if (!hoja) return NADA;
      const suyos = this.marcados().filter((m) => hoja.contains(m.el));
      const flechas = this.apuntes().filter((a) => hoja.contains(a.el)).flatMap((a) => a.de().split(' ').flatMap((k) => suyos.filter((m) => m.clave() === k).map((m) => flecha(cajaDe(a.el, hoja), cajaDe(m.el, hoja), m.tipo()))));
      return { flechas, velo: `M0 0h${hoja.offsetWidth}v${hoja.offsetHeight}h${-hoja.offsetWidth}z` + suyos.map((m) => hueco(cajaDe(m.el, hoja), m.tipo() === 'bracket' ? 2 : 12)).join('') };
    };
    this.dibujos.set({ antes: de('antes'), ahora: de('ahora') });
  }
}

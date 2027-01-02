import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';

import { num } from '@app/core/formato';

export interface PuntoDeLinea {
  readonly etiqueta: string;
  readonly larga: string;
  /** Sin dato suficiente ese día: la línea se corta, no baja a cero. */
  readonly ahora: number | null;
  readonly antes: number | null;
}
type Punto = { x: number; y: number };

/** Dos líneas sobre el mismo eje: lo de ahora, que se mira, y lo de antes, que solo acompaña. */
@Component({
  selector: 'app-lineas',
  host: { class: 'block' },
  template: `
    <div class="text-muted-foreground mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <span class="inline-flex items-center gap-1.5"><span class="bg-chart-1 h-0.5 w-4 rounded-full"></span>{{ nombres()[0] }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="bg-chart-3 h-0.5 w-4 rounded-full"></span>{{ nombres()[1] }}</span>
      <button type="button" class="hover:text-foreground focus-visible:ring-ring/50 ms-auto rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3" (click)="tabla.set(!tabla())">{{ tabla() ? 'Ver como gráfica' : 'Ver como tabla' }}</button>
    </div>
    @if (tabla()) {
      <div class="relative max-h-80 overflow-auto rounded-lg border">
        <table class="w-full text-sm">
          <thead class="bg-background sticky top-0"><tr class="text-muted-foreground border-b text-left"><th class="px-3 py-2 font-medium">Día</th><th class="px-3 py-2 text-right font-medium">{{ nombres()[0] }}</th><th class="px-3 py-2 text-right font-medium">{{ nombres()[1] }}</th></tr></thead>
          <tbody>@for (p of puntos(); track $index) { <tr class="border-b last:border-0"><td class="px-3 py-1.5">{{ p.larga }}</td><td class="px-3 py-1.5 text-right tabular-nums">{{ dice(p.ahora) }}</td><td class="text-muted-foreground px-3 py-1.5 text-right tabular-nums">{{ dice(p.antes) }}</td></tr> }</tbody>
        </table>
      </div>
    } @else {
      <div class="relative touch-pan-y" (pointermove)="mira($event)" (pointerdown)="mira($event)" (pointerleave)="activa.set(-1)">
        <svg [attr.width]="ancho()" [attr.height]="alto()" class="block" role="img" [attr.aria-label]="descripcion()">
          @for (t of marcas(); track $index) {
            <line [attr.x1]="izq()" [attr.x2]="ancho()" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="var(--border)" shape-rendering="crispEdges" />
            <text [attr.x]="izq() - 8" [attr.y]="y(t) + 4" text-anchor="end" class="fill-muted-foreground text-[11px]">{{ formato()(t) }}</text>
          }
          @for (p of puntos(); track $index) { @if ($index % cada() === 0) { <text [attr.x]="x($index)" [attr.y]="alto() - 4" text-anchor="middle" class="fill-muted-foreground text-[11px]">{{ p.etiqueta }}</text> } }
          @if (activa() >= 0) { <line [attr.x1]="x(activa())" [attr.x2]="x(activa())" y1="0" [attr.y2]="base()" stroke="var(--foreground)" stroke-opacity=".25" /> }
          <path [attr.d]="trazo('antes')" fill="none" stroke="var(--chart-3)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />
          <path [attr.d]="relleno()" fill="var(--chart-1)" fill-opacity=".08" />
          <path [attr.d]="trazo('ahora')" fill="none" stroke="var(--chart-1)" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" />
          @for (p of sueltos(); track $index) { <circle [attr.cx]="p.x" [attr.cy]="p.y" r="4" fill="var(--chart-1)" stroke="var(--background)" stroke-width="2" /> }
        </svg>
        @if (globo(); as g) {
          <div class="bg-popover text-popover-foreground pointer-events-none absolute top-1 z-10 min-w-40 rounded-lg border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-xl" [style.left.px]="g.x" [class.-translate-x-full]="g.izquierda">
            <div class="mb-1 font-medium">{{ g.p.larga }}</div>
            <div class="flex items-center gap-2"><span class="bg-chart-1 h-0.5 w-3 rounded-full"></span><span class="text-muted-foreground">{{ nombres()[0] }}</span><span class="ms-auto ps-3 font-medium tabular-nums">{{ dice(g.p.ahora) }}</span></div>
            <div class="flex items-center gap-2"><span class="bg-chart-3 h-0.5 w-3 rounded-full"></span><span class="text-muted-foreground">{{ nombres()[1] }}</span><span class="ms-auto ps-3 font-medium tabular-nums">{{ dice(g.p.antes) }}</span></div>
          </div>
        }
      </div>
    }
  `,
})
export class Lineas {
  readonly puntos = input.required<readonly PuntoDeLinea[]>();
  readonly nombres = input.required<readonly [string, string]>();
  readonly alto = input(260);
  readonly formato = input<(n: number) => string>(num);
  readonly descripcion = input('');
  protected readonly tabla = signal(false);
  protected readonly activa = signal(-1);
  protected readonly ancho = signal(600);
  protected readonly base = computed(() => this.alto() - 22);
  protected dice = (v: number | null) => (v == null ? 'Sin llamadas' : this.formato()(v));

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const fin = inject(DestroyRef);
    afterNextRender(() => {
      const mira = new ResizeObserver(([e]) => this.ancho.set(Math.max(240, Math.floor(e.contentRect.width))));
      mira.observe(el);
      fin.onDestroy(() => mira.disconnect());
    });
  }

  private readonly techo = computed(() => {
    const m = Math.max(1, ...this.puntos().flatMap((p) => [p.ahora ?? 0, p.antes ?? 0]));
    const paso = 10 ** Math.floor(Math.log10(m));
    return [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].map((f) => f * paso).find((v) => v >= m * 1.04) ?? m;
  });
  protected readonly marcas = computed(() => Array.from({ length: 5 }, (_, i) => (this.techo() * i) / 4));
  protected readonly izq = computed(() => Math.max(28, 14 + 7 * Math.max(...this.marcas().map((t) => this.formato()(t).length))));
  protected readonly cada = computed(() => (this.puntos().length > 7 ? 7 : this.ancho() < 420 ? 2 : 1));
  protected x = (i: number) => {
    const margen = 22;
    return this.izq() + margen + (i * (this.ancho() - this.izq() - margen * 2)) / Math.max(1, this.puntos().length - 1);
  };
  protected y = (v: number) => this.base() - (v / this.techo()) * (this.base() - 8);

  private tramos(cual: 'ahora' | 'antes'): readonly (readonly Punto[])[] {
    const tramos: Punto[][] = [[]];
    this.puntos().forEach((p, i) => {
      const v = p[cual];
      if (v == null) tramos.push([]);
      else tramos.at(-1)?.push({ x: this.x(i), y: this.y(v) });
    });
    return tramos.filter((t) => t.length);
  }
  protected trazo = (cual: 'ahora' | 'antes') => this.tramos(cual).map((t) => `M${t.map((p) => `${p.x},${p.y}`).join(' L')}`).join(' ');
  protected readonly relleno = computed(() => this.tramos('ahora').filter((t) => t.length > 1).map((t) => `M${t[0].x},${this.base()} L${t.map((p) => `${p.x},${p.y}`).join(' L')} L${t[t.length - 1].x},${this.base()} Z`).join(' '));
  /** Un punto donde se está mirando; si no, donde acaba la línea y en los días que se quedan solos. */
  protected readonly sueltos = computed<readonly Punto[]>(() => {
    const v = this.puntos()[this.activa()]?.ahora;
    if (this.activa() >= 0) return v == null ? [] : [{ x: this.x(this.activa()), y: this.y(v) }];
    const tramos = this.tramos('ahora');
    return tramos.flatMap((t, i) => (t.length === 1 || i === tramos.length - 1 ? [t[t.length - 1]] : []));
  });
  protected mira(e: PointerEvent): void {
    const caja = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const px = e.clientX - caja.left;
    const xs = this.puntos().map((_, i) => Math.abs(this.x(i) - px));
    this.activa.set(xs.indexOf(Math.min(...xs)));
  }
  protected readonly globo = computed(() => {
    const p = this.puntos()[this.activa()];
    if (!p) return null;
    const x = this.x(this.activa());
    const izquierda = x > this.ancho() * 0.6;
    return { p, izquierda, x: izquierda ? x - 12 : x + 12 };
  });
}

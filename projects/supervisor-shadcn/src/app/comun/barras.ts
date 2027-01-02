import { Component, computed, ElementRef, inject, input, signal, afterNextRender, DestroyRef } from '@angular/core';

import { num } from '@app/core/formato';

export interface SerieDeBarras {
  readonly nombre: string;
  readonly color: string;
}
export interface BarraDeDatos {
  readonly etiqueta: string;
  readonly larga?: string;
  readonly valores: readonly number[];
  readonly futura?: boolean;
  readonly marca?: boolean;
}

/** Barras apiladas de un solo eje, con línea de objetivo si la hay. El globo dice los valores; la tabla, todo. */
@Component({
  selector: 'app-barras',
  host: { class: 'block' },
  template: `
    <div class="text-muted-foreground mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      @if (series().length > 1) {
        @for (s of series(); track s.nombre) {
          <span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-[3px]" [style.background]="s.color"></span>{{ s.nombre }}</span>
        }
      }
      @if (desde(); as o) {
        <span class="inline-flex items-center gap-1.5"><span class="border-foreground w-4 border-t-[1.5px] border-dashed"></span>{{ o.nombre }}</span>
      }
      <button type="button" class="hover:text-foreground focus-visible:ring-ring/50 ms-auto rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3" (click)="tabla.set(!tabla())">
        {{ tabla() ? 'Ver como gráfica' : 'Ver como tabla' }}
      </button>
    </div>
    @if (tabla()) {
      <div class="relative max-h-80 overflow-auto rounded-lg border">
        <table class="w-full text-sm">
          <thead class="bg-background sticky top-0"><tr class="text-muted-foreground border-b text-left">
            <th class="px-3 py-2 font-medium">{{ eje() }}</th>
            @for (s of series(); track s.nombre) { <th class="px-3 py-2 text-right font-medium">{{ s.nombre }}</th> }
          </tr></thead>
          <tbody>
            @for (d of datos(); track d.etiqueta) {
              @if (!d.futura) {
                <tr class="border-b last:border-0"><td class="px-3 py-1.5">{{ d.larga ?? d.etiqueta }}</td>
                  @for (v of d.valores; track $index) { <td class="px-3 py-1.5 text-right tabular-nums">{{ formato()(v) }}</td> }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="relative" (pointerleave)="activa.set(-1)">
        <svg [attr.width]="ancho()" [attr.height]="alto()" class="block" role="img" [attr.aria-label]="descripcion()">
          @for (t of marcas(); track t) {
            <line [attr.x1]="izq()" [attr.x2]="ancho()" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="var(--border)" shape-rendering="crispEdges" />
            <text [attr.x]="izq() - 8" [attr.y]="y(t) + 4" text-anchor="end" class="fill-muted-foreground text-[11px]">{{ formato()(t) }}</text>
          }
          @for (b of barras(); track b.i) {
            @if (activa() === b.i) {
              <rect [attr.x]="b.hueco" y="0" [attr.width]="b.paso" [attr.height]="base()" fill="var(--muted)" />
            }
            @for (r of b.trozos; track $index) {
              <path [attr.d]="r.d" [attr.fill]="r.color" />
            }
            @if (b.futura) {
              <rect [attr.x]="b.x" [attr.y]="base() - 2" [attr.width]="b.w" height="2" fill="var(--border)" />
            }
            @if (b.rotulo) {
              <text [attr.x]="b.hueco + b.paso / 2" [attr.y]="alto() - 4" text-anchor="middle" class="fill-muted-foreground text-[11px]">{{ b.etiqueta }}</text>
            }
            <rect [attr.x]="b.hueco" y="0" [attr.width]="b.paso" [attr.height]="alto()" fill="transparent" (pointerenter)="activa.set(b.i)" (pointerdown)="activa.set(b.i)" />
          }
          @if (desde(); as o) {
            <line [attr.x1]="izq()" [attr.x2]="ancho()" [attr.y1]="y(o.valor)" [attr.y2]="y(o.valor)" stroke="var(--foreground)" stroke-width="1.5" stroke-dasharray="4 4" pointer-events="none" />
          }
        </svg>
        @if (globo(); as g) {
          <div class="bg-popover text-popover-foreground pointer-events-none absolute top-1 z-10 min-w-32 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl" [style.left.px]="g.x" [class.-translate-x-full]="g.izquierda">
            <div class="mb-1 font-medium">{{ g.titulo }}</div>
            @for (v of g.valores; track v.nombre) {
              <div class="flex items-center gap-2"><span class="size-2.5 shrink-0 rounded-[2px]" [style.background]="v.color"></span><span class="text-muted-foreground">{{ v.nombre }}</span><span class="ms-auto ps-3 font-medium tabular-nums">{{ formato()(v.valor) }}</span></div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class Barras {
  readonly datos = input.required<readonly BarraDeDatos[]>();
  readonly series = input.required<readonly SerieDeBarras[]>();
  readonly alto = input(280);
  readonly eje = input('Hora');
  readonly maximo = input<number | null>(null);
  readonly minimo = input(0);
  /** Con una línea de partida, cada barra sale de ella: hacia arriba si la cumple, hacia abajo (en rojo) si no. */
  readonly desde = input<{ valor: number; nombre: string } | null>(null);
  readonly formato = input<(n: number) => string>(num);
  readonly descripcion = input('');
  /** Lo que ocupa el eje: depende de lo largas que sean sus cifras. */
  protected readonly izq = computed(() => Math.max(28, 14 + 7 * Math.max(...this.marcas().map((t) => this.formato()(t).length))));
  protected readonly tabla = signal(false);
  protected readonly activa = signal(-1);
  protected readonly ancho = signal(600);
  protected readonly base = computed(() => this.alto() - 22);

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
    const fijo = this.maximo();
    if (fijo != null) return fijo;
    const m = Math.max(1, ...this.datos().map((d) => d.valores.reduce((a, b) => a + b, 0)));
    const paso = 10 ** Math.floor(Math.log10(m));
    return Math.ceil((m / paso) * 2) / 2 * paso;
  });
  protected readonly marcas = computed(() => {
    const min = this.minimo();
    const n = 4;
    return Array.from({ length: n + 1 }, (_, i) => min + ((this.techo() - min) * i) / n);
  });
  protected y = (v: number) => {
    const min = this.minimo();
    const arriba = 8;
    return this.base() - ((Math.max(v, min) - min) / (this.techo() - min)) * (this.base() - arriba);
  };
  protected readonly barras = computed(() => {
    const datos = this.datos();
    const paso = (this.ancho() - this.izq()) / Math.max(1, datos.length);
    const w = Math.max(3, Math.min(24, paso * 0.66));
    const cada = Math.ceil(44 / paso);
    return datos.map((d, i) => {
      const hueco = this.izq() + i * paso;
      const x = hueco + (paso - w) / 2;
      let acumulado = 0;
      const ultimo = d.valores.reduce((a, v, k) => (v > 0 ? k : a), -1);
      const trozos = d.futura
        ? []
        : d.valores.flatMap((v, k) => {
            if (v <= 0) return [];
            const linea = this.desde()?.valor;
            if (linea != null) {
              const [de, a] = [this.y(linea), this.y(v)];
              const r = Math.min(4, w / 2, Math.abs(de - a));
              const s = a < de ? 1 : -1;
              return [{ d: `M${x},${de} V${a + s * r} Q${x},${a} ${x + r},${a} H${x + w - r} Q${x + w},${a} ${x + w},${a + s * r} V${de} Z`, color: v >= linea ? this.series()[k].color : 'var(--destructive)' }];
            }
            const abajo = this.y(acumulado) - (k && acumulado ? 2 : 0);
            acumulado += v;
            const arriba = Math.min(this.y(acumulado), abajo - 1);
            const r = k === ultimo ? Math.min(4, w / 2, abajo - arriba) : 0;
            const d2 = `M${x},${abajo} V${arriba + r} Q${x},${arriba} ${x + r},${arriba} H${x + w - r} Q${x + w},${arriba} ${x + w},${arriba + r} V${abajo} Z`;
            return [{ d: d2, color: this.series()[k].color }];
          });
      return { i, x, w, hueco, paso, trozos, etiqueta: d.etiqueta, futura: d.futura, rotulo: i % cada === 0 };
    });
  });
  protected readonly globo = computed(() => {
    const i = this.activa();
    const d = this.datos()[i];
    const b = this.barras()[i];
    if (!d || !b || d.futura) return null;
    const izquierda = b.hueco > this.ancho() * 0.6;
    return {
      x: izquierda ? b.hueco - 6 : b.hueco + b.paso + 6,
      izquierda,
      titulo: d.larga ?? d.etiqueta,
      valores: this.series().map((s, k) => ({ ...s, valor: d.valores[k] ?? 0 })).filter((v) => v.valor > 0),
    };
  });
}

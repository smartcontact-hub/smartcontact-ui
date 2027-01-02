import { Component, computed, input, model, output, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { type Franja, FRANJAS_POR_DIA, horaDe, minutosDe, type Semana } from '@features/admin/repositories/state/horarios.core.mjs';
import { toast } from '@spartan-ng/brain/sonner';

import { DIAS } from '@app/comun/semana';

const PASO = 15;
const MINIMO = 30;
const redondea = (m: number) => Math.max(0, Math.min(1440, Math.round(m / PASO) * PASO));
type Gesto = { dia: number; i: number; modo: 'mueve' | 'inicio' | 'fin'; desde: number; de: Franja; nueva: boolean };

/** La semana dibujada: se arrastra para abrir, se estira por los bordes y se afina al minuto en la línea del propio día. */
@Component({
  selector: 'app-editor-semana',
  imports: [NgIcon, HlmButton],
  host: { class: 'block select-none' },
  template: `
    <div class="text-muted-foreground grid grid-cols-[2.25rem_minmax(0,1fr)_2rem] gap-x-2 pb-1.5 text-xs tabular-nums @xl:grid-cols-[6rem_minmax(0,1fr)_2rem]" aria-hidden="true">
      <span></span>
      <div class="relative h-4">@for (h of horas; track h) { <span class="absolute -translate-x-1/2 @max-xl:odd:hidden" [style.left.%]="(h / 24) * 100">{{ h }}</span> }</div>
    </div>
    <ul class="grid gap-1.5">
      @for (franjas of semana(); track $index; let d = $index) {
        <li>
          <div class="grid grid-cols-[2.25rem_minmax(0,1fr)_2rem] items-center gap-x-2 @xl:grid-cols-[6rem_minmax(0,1fr)_2rem]">
            <button class="focus-visible:ring-ring/50 rounded-sm text-left text-sm outline-none focus-visible:ring-3" [class.text-muted-foreground]="!franjas.length" [class.font-medium]="abierto() === d" (click)="abierto.set(abierto() === d ? null : d)" [attr.aria-expanded]="abierto() === d">
              <span class="hidden first-letter:uppercase @xl:inline-block">{{ dias[d] }}</span><span class="uppercase @xl:hidden" aria-hidden="true">{{ dias[d][0] === 'm' && d === 2 ? 'x' : dias[d][0] }}</span><span class="sr-only @xl:hidden">{{ dias[d] }}</span>
            </button>
            <div class="bg-muted/70 relative h-11 touch-pan-y overflow-hidden rounded-md" (pointerdown)="empieza($event, d)" (pointermove)="sigue($event)" (pointerup)="acaba()" (pointercancel)="acaba()">
              @for (h of rejilla; track h) { <span class="bg-background absolute inset-y-0 w-px" [style.left.%]="(h / 24) * 100"></span> }
              @for (n of llamadas()[d]; track $index; let h = $index) { @if (n) { <span class="bg-foreground/20 absolute bottom-0 rounded-t-[2px]" [style.left.%]="(h / 24) * 100 + 0.4" [style.width.%]="100 / 24 - 0.8" [style.height.%]="(n / tope()) * 80"></span> } }
              @for (f of franjas; track $index; let i = $index) {
                <button class="bg-primary/85 text-primary-foreground focus-visible:ring-ring absolute inset-y-1 flex cursor-grab items-center justify-center overflow-hidden rounded-md text-xs font-medium whitespace-nowrap tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-offset-1 active:cursor-grabbing"
                  [style.left.%]="(f[0] / 1440) * 100" [style.width.%]="((f[1] - f[0]) / 1440) * 100" [attr.data-i]="i" (keydown)="tecla($event, d, i)" (click)="abierto.set(d)"
                  [attr.aria-label]="dias[d] + ', de ' + hora(f[0]) + ' a ' + hora(f[1]) + '. Flechas para mover, mayúsculas y flechas para alargar, Supr para quitar'">
                  <span data-borde="inicio" class="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize"></span>
                  @if (f[1] - f[0] >= 150) { @if (f[1] - f[0] < 420) { <span class="pointer-events-none @xl:hidden">{{ corta(f[0]) }}–{{ corta(f[1]) }}</span> }<span class="pointer-events-none" [class]="f[1] - f[0] < 420 ? '@max-xl:hidden' : ''">{{ hora(f[0]) }} a {{ hora(f[1]) }}</span> }
                  <span data-borde="fin" class="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize"></span>
                </button>
              }
              @if (ahora()?.dia === d) { <span class="from-foreground to-foreground pointer-events-none absolute inset-y-0 w-0.5 bg-linear-to-b from-24% via-transparent via-24% to-76%" [style.left.%]="((ahora()?.minuto ?? 0) / 1440) * 100"></span> }
            </div>
            <button hlmBtn variant="ghost" size="icon-sm" [disabled]="franjas.length >= maximo" (click)="anade(d)" [attr.aria-label]="'Añadir horas el ' + dias[d]"><ng-icon name="lucidePlus" /></button>
          </div>
          @if (abierto() === d) {
            <div class="entra bg-muted/40 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg p-3 @xl:ms-[6.5rem] @xl:me-10">
              @for (f of franjas; track $index; let i = $index) {
                <div class="flex items-center gap-1.5 text-sm">
                  <input type="time" step="900" class="bg-background focus-visible:ring-ring/50 h-8 rounded-md border px-2 tabular-nums outline-none focus-visible:ring-3" [value]="campo(f[0])" (change)="escribe(d, i, 0, $any($event.target))" [attr.aria-label]="'Abre el ' + dias[d]" />
                  <span class="text-muted-foreground">a</span>
                  <input type="time" step="900" class="bg-background focus-visible:ring-ring/50 h-8 rounded-md border px-2 tabular-nums outline-none focus-visible:ring-3" [value]="campo(f[1])" (change)="escribe(d, i, 1, $any($event.target))" [attr.aria-label]="'Cierra el ' + dias[d]" />
                  <button hlmBtn variant="ghost" size="icon-sm" (click)="quita(d, i)" aria-label="Quitar estas horas"><ng-icon name="lucideX" /></button>
                </div>
              } @empty { <span class="text-muted-foreground text-sm">Cerrado todo el día</span> }
              <div class="ms-auto flex items-center gap-1 text-sm">
                <span class="text-muted-foreground me-1">Copiar a</span>
                @for (x of dias; track x; let j = $index) { @if (j !== d) { <button hlmBtn variant="outline" size="icon-sm" class="uppercase" (click)="copia(d, j)" [attr.aria-label]="'Copiar al ' + x">{{ j === 2 ? 'x' : x[0] }}</button> } }
              </div>
            </div>
          }
        </li>
      }
    </ul>
  `,
})
export class EditorSemana {
  readonly semana = model.required<Semana>();
  readonly llamadas = input<readonly (readonly number[])[]>([]);
  readonly ahora = input<{ dia: number; minuto: number } | null>(null);
  readonly toca = output<void>();
  protected readonly dias = DIAS;
  protected readonly maximo = FRANJAS_POR_DIA;
  protected readonly horas = [0, 3, 6, 9, 12, 15, 18, 21, 24];
  protected readonly rejilla = [3, 6, 9, 12, 15, 18, 21];
  protected readonly abierto = signal<number | null>(null);
  protected readonly tope = computed(() => Math.max(1, ...this.llamadas().flat()));
  protected hora = (m: number) => horaDe(m).replace(/^0/, '');
  protected corta = (m: number) => this.hora(m).replace(':00', '');
  protected campo = (m: number) => (m === 1440 ? '00:00' : horaDe(m));
  private gesto: Gesto | null = null;

  private ponDia(d: number, franjas: readonly Franja[]): void {
    this.semana.update((s) => s.map((x, i) => (i === d ? franjas : x)));
  }
  /** Entre qué horas puede moverse una franja sin pisar a las otras del día. */
  private limites(d: number, i: number): Franja {
    const [a, b] = this.semana()[d][i];
    const otras = this.semana()[d].filter((_, j) => j !== i);
    return [Math.max(0, ...otras.filter((f) => f[1] <= a).map((f) => f[1])), Math.min(1440, ...otras.filter((f) => f[0] >= b).map((f) => f[0]))];
  }
  private pon(d: number, i: number, f: Franja): void {
    this.ponDia(d, this.semana()[d].map((x, j) => (j === i ? f : x)));
  }
  private ordena(d: number): void {
    this.ponDia(d, [...this.semana()[d]].sort((a, b) => a[0] - b[0]));
  }

  private minutoDe(e: PointerEvent): number {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * 1440;
  }
  protected empieza(e: PointerEvent, dia: number): void {
    if (e.button !== 0) return;
    const bloque = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    const m = this.minutoDe(e);
    if (bloque) {
      const i = Number(bloque.dataset['i']);
      const borde = (e.target as HTMLElement).dataset['borde'] as 'inicio' | 'fin' | undefined;
      this.gesto = { dia, i, modo: borde ?? 'mueve', desde: m, de: this.semana()[dia][i], nueva: false };
    } else {
      if (this.semana()[dia].length >= FRANJAS_POR_DIA) {
        toast(`Como mucho, ${FRANJAS_POR_DIA} tramos al día`);
        return;
      }
      const inicio = Math.floor(m / PASO) * PASO;
      if (this.semana()[dia].some((f) => inicio < f[1] && inicio + PASO > f[0])) return;
      const i = this.semana()[dia].length;
      const de: Franja = [inicio, inicio + PASO];
      this.ponDia(dia, [...this.semana()[dia], de]);
      this.gesto = { dia, i, modo: 'fin', desde: m, de, nueva: true };
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  protected sigue(e: PointerEvent): void {
    const g = this.gesto;
    if (!g) return;
    const [min, max] = this.limites(g.dia, g.i);
    const d = this.minutoDe(e) - g.desde;
    const [a, b] = g.de;
    if (g.modo === 'mueve') {
      const inicio = Math.max(min, Math.min(max - (b - a), redondea(a + d)));
      this.pon(g.dia, g.i, [inicio, inicio + b - a]);
    } else if (g.modo === 'inicio') this.pon(g.dia, g.i, [Math.max(min, Math.min(b - MINIMO, redondea(a + d))), b]);
    else this.pon(g.dia, g.i, [a, Math.min(max, Math.max(a + (g.nueva ? PASO : MINIMO), redondea(b + d)))]);
  }
  protected acaba(): void {
    const g = this.gesto;
    this.gesto = null;
    if (!g) return;
    const f = this.semana()[g.dia][g.i];
    if (f && f[1] - f[0] < MINIMO) {
      // Un toque sin arrastrar abre una hora.
      const [, max] = this.limites(g.dia, g.i);
      const fin = Math.min(max, f[0] + 60);
      if (fin - f[0] >= MINIMO) this.pon(g.dia, g.i, [f[0], fin]);
      else this.quita(g.dia, g.i);
    }
    this.ordena(g.dia);
    if (g.nueva) this.abierto.set(g.dia);
    this.toca.emit();
  }
  protected tecla(e: KeyboardEvent, d: number, i: number): void {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      return this.quita(d, i);
    }
    const s = e.key === 'ArrowRight' ? PASO : e.key === 'ArrowLeft' ? -PASO : 0;
    if (!s) return;
    e.preventDefault();
    const [min, max] = this.limites(d, i);
    const [a, b] = this.semana()[d][i];
    if (e.shiftKey) this.pon(d, i, [a, Math.min(max, Math.max(a + MINIMO, b + s))]);
    else if (a + s >= min && b + s <= max) this.pon(d, i, [a + s, b + s]);
    this.toca.emit();
  }
  protected escribe(d: number, i: number, lado: 0 | 1, campo: HTMLInputElement): void {
    const m = minutosDe(campo.value);
    const [min, max] = this.limites(d, i);
    const [a, b] = this.semana()[d][i];
    const v = m === 0 && lado === 1 ? 1440 : m;
    if (v != null && (lado === 0 ? v >= min && v <= b - MINIMO : v <= max && v >= a + MINIMO)) this.pon(d, i, lado === 0 ? [v, b] : [a, v]);
    else {
      campo.value = this.campo(lado === 0 ? a : b);
      toast('Esa hora no cabe', { description: v != null && (lado === 0 ? v < min : v > max) ? 'Pisa otro tramo del mismo día.' : 'Un tramo dura al menos media hora.' });
    }
    this.toca.emit();
  }
  protected quita(d: number, i: number): void {
    this.ponDia(d, this.semana()[d].filter((_, j) => j !== i));
    this.toca.emit();
  }
  protected anade(d: number): void {
    const fs = this.semana()[d];
    const huecos = [...fs.map((f) => f[1]), 0].map((a) => [a, Math.min(1440, ...fs.filter((f) => f[0] >= a).map((f) => f[0]))] as const).filter(([a, b]) => b - a >= 60);
    const hueco = fs.length ? huecos.sort((x, y) => y[1] - y[0] - (x[1] - x[0]))[0] : ([540, 1440] as const);
    if (!hueco) return;
    const a = fs.length && hueco[0] > 0 ? Math.min(hueco[0] + 60, hueco[1] - 60) : fs.length ? Math.max(hueco[0], hueco[1] - 180) : 540;
    this.ponDia(d, [...fs, [a, Math.min(hueco[1], a + (fs.length ? 120 : 540))] as Franja]);
    this.ordena(d);
    this.abierto.set(d);
    this.toca.emit();
  }
  protected copia(de: number, a: number): void {
    this.ponDia(a, this.semana()[de].map((f) => [f[0], f[1]] as Franja));
    this.toca.emit();
  }
}

import { afterNextRender, Component, computed, contentChildren, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import type { RoughAnnotation } from 'rough-notation/lib/model';

import { cajaDe, LoMarcado, traza } from './trazos';

/** Una pantalla con fallos para cazarlos: se toca donde se cree que hay uno y, si lo hay, queda marcado a mano y explicado. */
@Component({
  selector: 'app-practica',
  imports: [RouterLink, NgIcon, HlmButton],
  host: { id: 'practica', class: 'bg-card block scroll-mt-28 rounded-2xl border p-4 @xl:p-6 @3xl:p-8' },
  template: `
    <div class="grid gap-5 @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @4xl:grid-rows-[auto_1fr] @4xl:gap-x-10">
      <div class="@4xl:col-start-2">
        <p class="flex items-baseline gap-2.5" role="status"><span class="apunte text-primary! text-[2.75rem]! leading-8!">{{ vistos().length }}</span><span class="text-lg">de {{ marcados().length }}{{ acabada() ? '. Los tienes todos.' : '' }}</span></p>
        @if (!acabada()) { <p class="text-foreground/80 mt-2 max-w-[40ch] text-base leading-relaxed">Toca en la ficha lo que cambiarías.</p> }
      </div>
      <div class="grid content-start gap-4 @4xl:col-start-1 @4xl:row-span-2 @4xl:row-start-1">
        <!-- Con teclado está «Enséñame los que faltan»: los fallos no son botones, para no delatarlos. -->
        <div #hoja class="bg-background relative isolate cursor-crosshair overflow-hidden rounded-xl border px-5 py-6 select-none @xl:px-6" data-lado="antes" (click)="busca($event)">
          <div inert><ng-content select="[fallos]" /></div>
          @for (s of sitios(); track $index) { <span class="numero" [style.left.px]="s.x" [style.top.px]="s.y" aria-hidden="true">{{ $index + 1 }}</span> }
          @if (fallido(); as f) { <span class="no-es entra" [style.left.px]="f.x" [style.top.px]="f.y">aquí no</span> }
        </div>
        @if (acabada()) {
          <figure class="entra overflow-hidden rounded-xl border" data-lado="ahora">
            <figcaption class="rotulo flex items-center gap-2.5 px-4 py-2.5 text-base font-medium"><span class="chapa grid size-5 shrink-0 place-items-center rounded-full text-xs"><ng-icon name="lucideCheck" aria-hidden="true" /></span>Y así quedaría</figcaption>
            <div class="bg-background px-5 py-6 @xl:px-6" inert><ng-content select="[arreglada]" /></div>
          </figure>
        }
      </div>
      <div class="@4xl:col-start-2">
        <ol class="grid gap-3 empty:hidden" data-lado="antes">
          @for (m of vistos(); track m) { <li class="entra flex gap-3 text-base"><span class="numero static! mt-0.5 shrink-0" aria-hidden="true">{{ $index + 1 }}</span><span>{{ m.nota() }} <a routerLink="." [fragment]="'leccion-' + m.leccion()" class="text-primary whitespace-nowrap underline-offset-4 hover:underline">Lección {{ m.leccion() }}</a></span></li> }
        </ol>
        <div class="mt-5 first:mt-0">
          @if (acabada()) { <button hlmBtn variant="outline" (click)="otraVez()">Empezar otra vez</button> }
          @else { <button hlmBtn variant="outline" (click)="todos()">Enséñame los que faltan</button> }
        </div>
      </div>
    </div>
  `,
})
export class Practica {
  protected readonly marcados = contentChildren(LoMarcado, { descendants: true });
  private readonly hoja = viewChild.required<ElementRef<HTMLElement>>('hoja');
  private readonly trazos = new Map<LoMarcado, RoughAnnotation>();
  protected readonly vistos = signal<readonly LoMarcado[]>([]);
  protected readonly acabada = computed(() => this.vistos().length > 0 && this.vistos().length === this.marcados().length);
  /** El número de cada fallo encontrado, en la esquina de lo que marca. */
  protected readonly sitios = signal<readonly { x: number; y: number }[]>([]);
  protected readonly fallido = signal<{ x: number; y: number } | null>(null);

  constructor() {
    const destruye = inject(DestroyRef);
    afterNextRender(() => {
      const animado = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (const m of this.marcados()) {
        const t = traza(m.el, m.tipo(), animado);
        if (t) this.trazos.set(m, t);
      }
      const cambia = new ResizeObserver(() => {
        this.numera();
        for (const m of this.vistos()) {
          const t = this.trazos.get(m);
          if (!t) continue;
          t.animate = false;
          t.hide();
          t.show();
          t.animate = animado;
        }
      });
      cambia.observe(this.hoja().nativeElement);
      destruye.onDestroy(() => {
        cambia.disconnect();
        this.trazos.forEach((t) => t.remove());
      });
    });
  }

  protected busca(e: MouseEvent): void {
    const hoja = this.hoja().nativeElement;
    const f = hoja.getBoundingClientRect();
    const [x, y] = [e.clientX - f.left, e.clientY - f.top];
    // Con fallos uno dentro de otro, gana el más pequeño: es a donde se ha apuntado.
    const da = this.marcados()
      .map((m) => ({ m, c: cajaDe(m.el, hoja) }))
      .filter(({ c }) => x > c.x - 12 && x < c.x + c.w + 12 && y > c.y - 10 && y < c.y + c.h + 10)
      .sort((a, b) => a.c.w * a.c.h - b.c.w * b.c.h);
    const nuevo = da.find(({ m }) => !this.vistos().includes(m));
    this.fallido.set(da.length ? null : { x: Math.max(36, Math.min(x, f.width - 36)), y });
    if (nuevo) this.marca([nuevo.m]);
  }
  protected todos(): void {
    this.fallido.set(null);
    this.marca(this.marcados().filter((m) => !this.vistos().includes(m)));
  }
  protected otraVez(): void {
    this.trazos.forEach((t) => t.hide());
    this.vistos.set([]);
    this.sitios.set([]);
  }
  private marca(nuevos: readonly LoMarcado[]): void {
    this.vistos.update((x) => [...x, ...nuevos]);
    nuevos.forEach((m) => this.trazos.get(m)?.show());
    this.numera();
  }
  private numera(): void {
    const hoja = this.hoja().nativeElement;
    this.sitios.set(this.vistos().map((m) => {
      const c = cajaDe(m.el, hoja);
      const lado = m.tipo() === 'bracket' ? 2 : m.tipo() === 'circle' ? 10 : 0;
      return { x: Math.min(c.x + c.w + lado, hoja.offsetWidth - 20), y: Math.max(c.y - 16, 3) };
    }));
  }
}

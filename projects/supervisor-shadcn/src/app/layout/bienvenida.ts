import { Component, computed, DestroyRef, effect, type ElementRef, inject, model, signal, untracked, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';

import { Onda } from '@app/comun/onda';
import { sumarDias } from '@app/core/formato';
import { Mundo } from '@app/core/mundo';
import { esMac } from '@app/core/teclas';

interface Paso {
  readonly titulo: string;
  readonly texto: string;
  /** Qué se señala. En el móvil puede ser otra cosa; si no hay nada, la tarjeta va en el centro. */
  readonly donde?: string;
  readonly textoMovil?: string;
}
const PASOS: readonly Paso[] = [
  { titulo: 'Te damos la bienvenida', texto: 'Eso de arriba es tu día: cada barra, media hora de llamadas. Aquí ves quién espera, quién puede atenderle y qué conviene revisar. Cuatro pasos y listo.' },
  { titulo: 'Quién espera ahora mismo', texto: 'Cada fila es un grupo, con el que más prisa tiene arriba. Pulsa «Reforzar», o arrastra a una persona hasta el grupo.', textoMovil: 'Cada fila es un grupo, con el que más prisa tiene arriba. Pulsa «Reforzar» para sumarle a alguien.', donde: '[data-guia="grupos"] li' },
  { titulo: 'Lo que ya ha pasado', texto: 'Cada llamada y cada chat, con su resumen. El número son las que te toca revisar.', donde: '[data-guia="/conversaciones"]' },
  { titulo: 'Lo que se configura', texto: 'Agendas, horarios, plantillas y lo demás están en Repositorios. Al entrar, el menú las despliega.', textoMovil: 'Recorridos, Repositorios y Ajustes están en el menú.', donde: '[data-guia="/repositorios"], [data-guia="menu"]' },
  { titulo: 'Todo listo', texto: 'Busca a cualquier persona, grupo o llamada desde cualquier sitio. La bienvenida se queda en tu menú, por si quieres volver a verla.' },
];
const AIRE = 6;
const HUECO = 16;
const BORDE = 16;

/**
 * La bienvenida: un velo con un hueco que se desliza hasta lo que se explica y una tarjeta que lo sigue.
 * Sale sola una vez; con Esc o la X se cierra y se vuelve a ver desde el menú de la cuenta.
 */
@Component({
  selector: 'app-bienvenida',
  imports: [NgIcon, HlmButton, HlmKbdImports, Onda],
  host: { '(window:resize)': 'mide()' },
  template: `
    <dialog #hoja class="guia" aria-labelledby="guia-titulo" aria-describedby="guia-texto" (cancel)="$event.preventDefault(); cierra()" (keydown.arrowright)="mueve(1)" (keydown.arrowleft)="mueve(-1)">
      <div class="guia-foco" [class.guia-quieta]="!colocada()" [style.left.px]="foco().x" [style.top.px]="foco().y" [style.width.px]="foco().w" [style.height.px]="foco().h"></div>
      <div #carta class="guia-carta bg-popover text-popover-foreground rounded-2xl p-5" [class.guia-quieta]="!colocada()" [style.left.px]="sitio().x" [style.top.px]="sitio().y">
        @if (sitio().lado) { <span class="bg-popover absolute size-3 rotate-45 rounded-[2px]" [style.left.px]="sitio().lado === 'izq' ? -5 : sitio().flecha" [style.top]="sitio().lado === 'izq' ? sitio().flecha + 'px' : sitio().lado === 'arriba' ? '-5px' : 'auto'" [style.bottom.px]="sitio().lado === 'abajo' ? -5 : null"></span> }
        <button hlmBtn variant="ghost" size="icon-sm" class="absolute top-3 right-3 z-10" [class]="paso().donde ? 'text-muted-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'" aria-label="Cerrar la bienvenida" (click)="cierra()"><ng-icon name="lucideX" /></button>
        @for (p of [paso()]; track p) {
          <div class="entra" aria-live="polite">
            @if (!p.donde) { <div class="bg-sidebar -mx-5 -mt-5 mb-5 overflow-hidden rounded-t-2xl px-6 py-6" style="--punto: 3px"><app-onda class="h-20" [valores]="onda().valores" [ahora]="onda().ahora" /></div> }
            <h2 id="guia-titulo" class="text-base font-medium">{{ p.titulo }}</h2>
            <p id="guia-texto" class="text-muted-foreground mt-1.5 text-sm">{{ (movil() && p.textoMovil) || p.texto }}</p>
            @if (ultimo()) { <p class="text-muted-foreground mt-3 flex items-center gap-2 text-sm max-md:hidden"><kbd hlmKbd>{{ mac ? '⌘ K' : 'Ctrl K' }}</kbd> para buscar</p> }
          </div>
        }
        <div class="mt-5 flex items-center gap-2">
          <span class="text-muted-foreground me-auto text-sm tabular-nums">{{ ultimo() ? '' : 'Paso ' + (n() + 1) + ' de ' + (pasos.length - 1) }}</span>
          @if (n() && !ultimo()) { <button hlmBtn variant="ghost" (click)="mueve(-1)">Atrás</button> }
          <button hlmBtn class="guia-sigue" (click)="mueve(1)">{{ ultimo() ? 'Empezar' : 'Siguiente' }}</button>
        </div>
      </div>
    </dialog>
  `,
})
export class Bienvenida {
  readonly abierta = model(false);
  protected readonly mac = esMac;
  protected readonly pasos = PASOS;
  protected readonly n = signal(0);
  protected readonly paso = computed(() => PASOS[this.n()]);
  protected readonly ultimo = computed(() => this.n() === PASOS.length - 1);
  protected readonly movil = signal(false);
  protected readonly foco = signal({ x: 0, y: 0, w: 0, h: 0 });
  protected readonly sitio = signal<{ x: number; y: number; lado: '' | 'arriba' | 'abajo' | 'izq'; flecha: number }>({ x: 0, y: 0, lado: '', flecha: 0 });
  /** Hasta que no está en su sitio la primera vez, no se desliza desde la esquina. */
  protected readonly colocada = signal(false);
  private readonly mundo = inject(Mundo);
  /** Las llamadas de hoy, media hora a media hora; lo que falta del día, como fue hace una semana. */
  protected readonly onda = computed(() => {
    const ahora = this.abierta() ? untracked(() => Math.floor(this.mundo.segundo() / 1800)) : 0;
    const hoy = untracked(() => this.mundo.foto())?.contactos ?? [];
    const antes = this.abierta() ? untracked(() => this.mundo.fotoDe(sumarDias(this.mundo.hoy(), -7))).contactos : [];
    const valores = Array.from({ length: 48 }, (_, i) => (i < ahora ? hoy : antes).filter((c) => c.direccion === 'in' && Math.floor(c.llegada / 1800) === i).length);
    return { valores: valores.slice(14, 46), ahora: ahora - 14 };
  });
  private readonly hoja = viewChild.required<ElementRef<HTMLDialogElement>>('hoja');
  private readonly carta = viewChild.required<ElementRef<HTMLElement>>('carta');
  private vigila = 0;

  constructor() {
    effect(() => {
      const abierta = this.abierta();
      const hoja = this.hoja().nativeElement;
      untracked(() => (abierta && !hoja.open ? this.abre(hoja) : !abierta && hoja.open && hoja.close()));
    });
    inject(DestroyRef).onDestroy(() => clearInterval(this.vigila));
  }

  private abre(hoja: HTMLDialogElement): void {
    this.n.set(0);
    this.colocada.set(false);
    hoja.showModal();
    this.va();
    setTimeout(() => this.colocada.set(true), 60);
    // Lo de detrás sigue vivo: si la fila cambia de sitio, el hueco va con ella.
    clearInterval(this.vigila);
    this.vigila = window.setInterval(() => this.mide(), 400);
  }
  protected cierra(): void {
    clearInterval(this.vigila);
    this.hoja().nativeElement.close();
    this.abierta.set(false);
  }
  protected mueve(d: number): void {
    const n = this.n() + d;
    if (n >= PASOS.length) return this.cierra();
    if (n < 0) return;
    this.n.set(n);
    this.va();
  }
  private va(): void {
    setTimeout(() => {
      this.blanco()?.scrollIntoView({ block: 'nearest' });
      this.mide();
      this.hoja().nativeElement.querySelector<HTMLElement>('.guia-sigue')?.focus({ preventScroll: true });
    });
  }
  /** De lo que se puede señalar, lo primero que se ve: en el móvil el menú lateral está escondido. */
  private blanco(): HTMLElement | null {
    const { donde } = this.paso();
    if (!donde) return null;
    return [...document.querySelectorAll<HTMLElement>(donde)].find((e) => e.getBoundingClientRect().width > 0 && e.checkVisibility({ visibilityProperty: true })) ?? null;
  }
  protected mide(): void {
    if (!this.abierta()) return;
    const ancho = window.innerWidth;
    const alto = window.innerHeight;
    this.movil.set(ancho < 768);
    const { offsetWidth: cw, offsetHeight: ch } = this.carta().nativeElement;
    const r = this.blanco()?.getBoundingClientRect();
    if (!r) {
      this.foco.set({ x: ancho / 2, y: alto / 2, w: 0, h: 0 });
      this.sitio.set({ x: (ancho - cw) / 2, y: (alto - ch) / 2, lado: '', flecha: 0 });
      return;
    }
    this.foco.set({ x: r.left - AIRE, y: r.top - AIRE, w: r.width + 2 * AIRE, h: r.height + 2 * AIRE });
    const medio = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    if (r.right + AIRE + HUECO + cw + BORDE < ancho) {
      const y = Math.min(Math.max(BORDE, medio.y - 40), alto - ch - BORDE);
      this.sitio.set({ x: r.right + AIRE + HUECO, y, lado: 'izq', flecha: Math.min(Math.max(16, medio.y - y - 6), ch - 28) });
      return;
    }
    const x = Math.min(Math.max(BORDE, medio.x - cw / 2), ancho - cw - BORDE);
    const debajo = r.bottom + AIRE + HUECO + ch + BORDE < alto;
    this.sitio.set({ x, y: debajo ? r.bottom + AIRE + HUECO : Math.max(BORDE, r.top - AIRE - HUECO - ch), lado: debajo ? 'arriba' : 'abajo', flecha: Math.min(Math.max(16, medio.x - x - 6), cw - 28) });
  }
}

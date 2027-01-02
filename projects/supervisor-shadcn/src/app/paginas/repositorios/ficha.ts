import { Component, computed, effect, input, model, output, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';

import { Selector, Texto } from '@app/comun/piezas';
import { lista } from '@app/core/formato';

import { COLORES, type Dato, type TipoDeFicha } from './tipos';

type Borrador = Record<string, unknown>;

/** La ficha lateral de un repositorio. Los campos los dice su tipo. */
@Component({
  selector: 'app-ficha-repositorio',
  imports: [NgIcon, HlmButton, HlmFieldImports, HlmInputImports, HlmSheetImports, HlmTextareaImports, Selector, Texto],
  template: `
    <hlm-sheet side="right" [state]="abierta() ? 'open' : 'closed'" (stateChanged)="abierta.set($event === 'open')">
      <hlm-sheet-content *hlmSheetPortal="let ctx" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <hlm-sheet-header class="border-b"><h2 hlmSheetTitle class="pe-8">{{ titulo() }}</h2><p hlmSheetDescription [class.sr-only]="!usos()">{{ usos() || tipo().texto }}</p></hlm-sheet-header>
        <form class="relative grid flex-1 content-start gap-6 overflow-y-auto p-4" (submit)="$event.preventDefault()">
          @for (c of tipo().campos; track c.clave) {
            <div hlmField>
              <label hlmFieldLabel [for]="'f-' + c.clave">{{ c.nombre }}</label>
              @switch (c.clase) {
                @case ('texto') { <input hlmInput [id]="'f-' + c.clave" [appTexto]="txt(c.clave)" (appTextoChange)="pon(c.clave, $event)" [placeholder]="c.ejemplo ?? ''" autocomplete="off" /> }
                @case ('largo') { <textarea hlmTextarea rows="4" [id]="'f-' + c.clave" [appTexto]="txt(c.clave)" (appTextoChange)="pon(c.clave, $event)"></textarea> }
                @case ('opcion') { <app-select [id]="'f-' + c.clave" [opciones]="c.opciones?.() ?? []" [valor]="txt(c.clave)" (valorChange)="pon(c.clave, $event)" /> }
                @case ('color') {
                  <div class="flex flex-wrap gap-2" role="radiogroup" [attr.aria-label]="c.nombre">@for (k of colores; track k.id) { <button type="button" role="radio" class="focus-visible:ring-ring/50 grid size-8 place-items-center rounded-full outline-none focus-visible:ring-3" [class]="k.clase" [attr.aria-checked]="txt(c.clave) === k.id" [attr.aria-label]="k.nombre" (click)="pon(c.clave, k.id)">@if (txt(c.clave) === k.id) { <ng-icon name="lucideCheck" class="text-white" /> }</button> }</div>
                }
                @case ('frases') {
                  <ul class="flex flex-wrap gap-1.5">@for (x of frases(c.clave); track $index) { <li class="bg-muted flex items-center gap-1 rounded-full py-0.5 ps-3 pe-0.5 text-sm">{{ x }}<button hlmBtn type="button" variant="ghost" size="icon-xs" class="rounded-full" (click)="quitaFrase(c.clave, $index)" [attr.aria-label]="'Quitar ' + x"><ng-icon name="lucideX" /></button></li> }</ul>
                  <div class="flex gap-2"><input hlmInput class="flex-1" [id]="'f-' + c.clave" [(appTexto)]="frase" placeholder="Escribe una frase y pulsa Intro" autocomplete="off" (keydown.enter)="$event.preventDefault(); anadeFrase(c.clave)" /><button hlmBtn type="button" variant="outline" [disabled]="!frase().trim()" (click)="anadeFrase(c.clave)">Añadir</button></div>
                }
              }
              @if (c.ayuda) { <p hlmFieldDescription>{{ c.ayuda }}</p> }
            </div>
          }
        </form>
        <hlm-sheet-footer class="flex-row border-t">
          @if (dato()) { <button hlmBtn variant="ghost" class="text-destructive me-auto" (click)="elimina.emit()"><ng-icon name="lucideTrash2" />Eliminar</button> }
          <button hlmBtn variant="outline" class="ms-auto" (click)="abierta.set(false)">Cancelar</button>
          <button hlmBtn [disabled]="!valida()" (click)="guarda.emit(b())">{{ dato() ? 'Guardar' : 'Crear' }}</button>
        </hlm-sheet-footer>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class FichaRepositorio {
  readonly abierta = model(false);
  readonly tipo = input.required<TipoDeFicha>();
  readonly dato = input<Dato | null>(null);
  readonly guarda = output<Borrador>();
  readonly elimina = output<void>();
  protected readonly colores = Object.entries(COLORES).map(([id, c]) => ({ id, ...c }));
  protected readonly b = signal<Borrador>({});

  constructor() {
    effect(() => {
      if (!this.abierta()) return;
      untracked(() => {
        this.b.set({ ...(this.dato() ?? this.tipo().vacio) });
        this.frase.set('');
      });
    });
  }
  private readonly claveDelNombre = computed(() => this.tipo().campos[0].clave);
  protected readonly titulo = computed(() => (this.dato() ? String(this.dato()?.[this.claveDelNombre()] ?? '') : `${this.tipo().nueva ? 'Nueva' : 'Nuevo'} ${this.tipo().uno}`));
  protected readonly usos = computed(() => {
    const u = this.tipo().items().find((x) => x.id === this.dato()?.id)?.usos;
    return u?.length ? `Se usa en ${lista(u)}` : '';
  });
  protected readonly valida = computed(() => this.txt(this.claveDelNombre()).trim().length > 1);
  protected txt = (clave: string) => String(this.b()[clave] ?? '');
  protected pon(clave: string, v: unknown): void {
    this.b.update((b) => ({ ...b, [clave]: v }));
  }

  protected readonly frase = signal('');
  protected frases = (clave: string): readonly string[] => this.txt(clave).split(',').map((x) => x.trim()).filter(Boolean);
  protected anadeFrase(clave: string): void {
    const nueva = this.frase().replaceAll(',', ' ').trim();
    if (!nueva) return;
    this.pon(clave, [...this.frases(clave), nueva].join(', '));
    this.frase.set('');
  }
  protected quitaFrase(clave: string, i: number): void {
    this.pon(clave, this.frases(clave).filter((_, j) => j !== i).join(', '));
  }
}

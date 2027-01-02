import { Component, computed, Directive, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSelectImports } from '@spartan-ng/helm/select';

import { hash } from '@features/simulador/centralita.core.mjs';

import { type Canal, CANALES, type Presencia, PRESENCIAS } from '@app/core/canales';
import { iniciales, sinPunto } from '@app/core/formato';

/** Un canal: siempre su icono y su nombre. El color solo sale donde ayuda a distinguir (el tablero de Ahora y las gráficas). */
@Component({
  selector: 'app-canal',
  imports: [NgIcon],
  host: { class: 'inline-flex items-center gap-1.5 whitespace-nowrap' },
  template: `<ng-icon [name]="c().icono" class="size-4 shrink-0 text-base" [class]="color() ? c().texto : 'text-muted-foreground'" aria-hidden="true" />
    <span [class.sr-only]="solo()">{{ c().nombre }}</span>`,
})
export class CanalEtiqueta {
  readonly canal = input.required<Canal>();
  readonly solo = input(false);
  readonly color = input(false);
  protected readonly c = computed(() => CANALES[this.canal()]);
}

const TONOS = [20, 55, 85, 130, 165, 205, 250, 290, 335];

/** Las iniciales de una persona y, si se pide, el punto de cómo está. */
@Component({
  selector: 'app-cara',
  imports: [HlmAvatarImports],
  host: { class: 'relative inline-flex shrink-0' },
  template: `
    <hlm-avatar [class]="grande() ? 'size-14 text-lg' : tamano()"><span hlmAvatarFallback class="cara font-medium" [style.--tono]="tono()">{{ letras() }}</span></hlm-avatar>
    @if (presencia(); as p) {
      <span class="ring-background absolute right-0 bottom-0 size-2.5 rounded-full ring-2" [class]="estado(p).punto" aria-hidden="true"></span>
    }
  `,
})
export class Cara {
  readonly nombre = input.required<string>();
  readonly presencia = input<Presencia | null>(null);
  readonly tamano = input('size-8 text-xs');
  readonly grande = input(false);
  protected readonly letras = computed(() => iniciales(this.nombre()));
  /** Cada persona, siempre el mismo color: se la encuentra antes que leyendo el nombre. */
  protected readonly tono = computed(() => TONOS[hash(`cara ${this.nombre()}`) % TONOS.length]);
  protected estado = (p: Presencia) => PRESENCIAS[p];
}

export interface Opcion<T = string> {
  readonly valor: T;
  readonly texto: string;
}

/** El selector de shadcn con lo justo: opciones, valor y etiqueta. */
@Component({
  selector: 'app-select',
  imports: [HlmSelectImports],
  host: { class: 'block min-w-0' },
  template: `
    <hlm-select [value]="valor()" (valueChange)="$event !== null && $event !== undefined && valor.set($any($event))" [itemToString]="texto">
      <hlm-select-trigger [class]="'w-full ' + clase()" [buttonId]="id()" [attr.aria-label]="etiqueta() || null">
        <hlm-select-value [placeholder]="placeholder()" />
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal>
        <hlm-select-group>
          @for (o of opciones(); track o.valor) {
            <hlm-select-item [value]="o.valor">{{ o.texto }}</hlm-select-item>
          }
        </hlm-select-group>
      </hlm-select-content>
    </hlm-select>
  `,
})
export class Selector<T = string> {
  readonly opciones = input.required<readonly Opcion<T>[]>();
  readonly valor = model<T | null>(null);
  readonly placeholder = input('Elige');
  readonly etiqueta = input('');
  readonly clase = input('');
  private static n = 0;
  readonly id = input(`selector-${++Selector.n}`);
  protected readonly texto = (v: unknown) => this.opciones().find((o) => o.valor === v)?.texto ?? '';
}

/** `[(appTexto)]` en un campo: lo escrito va a una señal. */
@Directive({ selector: 'input[appTexto], textarea[appTexto]', host: { '[value]': 'appTexto()', '(input)': 'appTexto.set($any($event.target).value)' } })
export class Texto {
  readonly appTexto = model.required<string>();
}
@Directive({ selector: 'input[appNumero]', host: { '[value]': 'appNumero()', inputmode: 'numeric', type: 'number', '(input)': 'cambia($any($event.target).valueAsNumber)' } })
export class Numero {
  readonly appNumero = model.required<number>();
  protected cambia(n: number): void {
    if (Number.isFinite(n)) this.appNumero.set(n);
  }
}

@Component({
  selector: 'app-vacio',
  imports: [HlmEmptyImports, NgIcon],
  host: { class: 'block' },
  template: `
    <hlm-empty class="py-12">
      <hlm-empty-header>
        <hlm-empty-media variant="icon"><ng-icon [name]="icono()" /></hlm-empty-media>
        <div hlmEmptyTitle>{{ titulo() }}</div>
        <div hlmEmptyDescription>{{ texto() }}</div>
      </hlm-empty-header>
      <hlm-empty-content><ng-content /></hlm-empty-content>
    </hlm-empty>
  `,
})
export class Vacio {
  readonly icono = input('lucideInbox');
  readonly titulo = input.required<string>();
  readonly texto = input('', { transform: sinPunto });
}

/** Cabecera de página: qué es, en una frase si hace falta, y sus acciones a la derecha. */
@Component({
  selector: 'app-cabecera',
  host: { class: 'flex flex-wrap items-start justify-between gap-x-6 gap-y-3' },
  template: `
    <div class="min-w-0">
      <h1 class="text-2xl font-medium tracking-tight">{{ titulo() }}</h1>
      @if (texto()) {
        <p class="text-muted-foreground mt-1 max-w-2xl text-sm">{{ texto() }}</p>
      }
    </div>
    <div class="flex flex-wrap items-center gap-2 empty:hidden"><ng-content /></div>
  `,
})
export class Cabecera {
  readonly titulo = input.required<string>();
  readonly texto = input('', { transform: sinPunto });
}

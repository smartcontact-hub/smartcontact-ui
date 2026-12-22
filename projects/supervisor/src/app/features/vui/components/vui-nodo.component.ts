import { Component, computed, inject, input, output, signal } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import {
  ScInputTagsComponent,
  ScInputTextComponent,
  ScSelectComponent,
  ScTabsComponent,
  ScTextareaComponent,
} from '@smartcontact-hub/components';

import { injectLangChange } from '@core/utils/lang-change';

import type { NodoVui } from '../state/vui.model';
import { type CambioDeHorario, type FaseDelNodo, VuiHorarioComponent } from './vui-horario.component';

type Pestana = 'voz' | 'horario' | 'origen';

/** Las teclas que puede marcar quien llama. */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '*', '#'];

/**
 * EL PANEL DE UN NODO (rama experimental claude/vui-horarios), a la derecha del árbol como en el diseñador de Voice: su nombre
 * y lo que hace según su tipo. El marcador lleva las condiciones de Voice en pestañas (voz y teclas, horario, origen); la de
 * horario es la que trae los horarios de Repositorios (`sc-vui-horario`).
 *
 * La pestaña se queda al cambiar de nodo: quien repasa los horarios de un flujo va de marcador en marcador sin volver a ella.
 */
@Component({
  selector: 'sc-vui-nodo',
  imports: [
    ScInputTagsComponent,
    ScInputTextComponent,
    ScSelectComponent,
    ScTabsComponent,
    ScTextareaComponent,
    TranslateModule,
    VuiHorarioComponent,
  ],
  templateUrl: './vui-nodo.component.html',
  styleUrl: './vui-nodo.component.scss',
})
export class VuiNodoComponent {
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();

  readonly nodo = input.required<NodoVui>();
  readonly flujo = input.required<NodoVui>();
  readonly fase = input<FaseDelNodo>(1);
  /** Las colas del ACD a las que se puede transferir. */
  readonly colas = input<readonly string[]>([]);
  readonly cambio = output<NodoVui>();
  readonly cambiosDeHorario = output<readonly CambioDeHorario[]>();

  protected readonly pestana = signal<Pestana>('horario');

  protected readonly pestanas = computed(() => {
    this.lang();
    return (['voz', 'horario', 'origen'] as const).map((value) => ({ value, label: this.translate.instant(`vui.node.tab_${value}`) as string }));
  });

  protected readonly teclas = computed(() => {
    this.lang();
    return [{ value: null, label: this.translate.instant('vui.node.key_none') as string }, ...TECLAS.map((t) => ({ value: t, label: t }))];
  });

  protected readonly opcionesDeCola = computed(() => this.colas().map((c) => ({ value: c, label: c })));

  protected elegirPestana(valor: string | number | undefined): void {
    if (valor === 'voz' || valor === 'horario' || valor === 'origen') this.pestana.set(valor);
  }

  protected cambiar(parte: Partial<NodoVui>): void {
    this.cambio.emit({ ...this.nodo(), ...parte });
  }

  protected cambiarTecla(valor: unknown): void {
    this.cambiar({ tecla: typeof valor === 'string' ? valor : null });
  }

  protected cambiarDestino(valor: unknown): void {
    if (typeof valor === 'string') this.cambiar({ destino: valor });
  }
}

import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { ScIconComponent } from '@smartcontact-hub/icons';

import { registerScBulkActionBarTranslations } from './i18n/sc-bulk-action-bar.translations';
import { ScButtonComponent } from '@smartcontact-hub/components/button';
import { ScMessageComponent } from '@smartcontact-hub/components/message';

export interface BulkActionEntityLabels {
  readonly singular: string;
  readonly plural: string;
  /** Gender/lang suffix; defaults to the colocated `sc.bulkActionBar.selectedOne`. */
  readonly suffixSingular?: string;
  readonly suffixPlural?: string;
}

/**
 * Fixed-bottom action bar that surfaces when items are selected in list pages
 * (DD#298). Shows a "{n} {entity} {selected}" summary (or "{n}/{total}", DD-176) plus a clear button on
 * the left, and arbitrary projected actions on the right.
 *
 * Sits flush with the sidebar via `--sc-sidebar-width`.
 *
 * i18n: las etiquetas de entidad las suministra el consumidor (típicamente vía
 * `useBulkEntityI18n`); los rótulos accesibles y los sufijos por defecto del
 * resumen viven en el diccionario colocado `sc.bulkActionBar.*` (sin claves
 * `common.*`). Iconos vía `@smartcontact-hub/icons` (§4.6).
 */
@Component({
  selector: 'sc-bulk-action-bar',
  standalone: true,
  imports: [ScButtonComponent, ScIconComponent, ScMessageComponent, TranslateModule],
  templateUrl: './sc-bulk-action-bar.component.html',
  styleUrl: './sc-bulk-action-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScBulkActionBarComponent {
  /**
   * Cuántos elementos hay seleccionados. Es lo que da sentido a la barra: sin selección no se
   * enseña.
   */
  readonly count = input.required<number>();
  /**
   * Cómo se llama lo seleccionado («conversaciones»), para que el recuento se lea en el idioma de
   * la pantalla.
   */
  readonly entity = input.required<BulkActionEntityLabels>();
  /**
   * Cuántos hay en la lista, para decir cuántos de cuántos («2/16 agentes seleccionados», DD-176). Sin él, solo el
   * número de seleccionados.
   */
  readonly total = input<number | undefined>(undefined);

  /**
   * El resultado de la acción en lote que se acaba de aplicar («Cambio aplicado a 2 grupos», DD-196). Sin selección, la
   * barra se queda en su sitio y lo cuenta hasta que se cierra o se vuelve a seleccionar: el resultado sale donde se hizo
   * la acción, sin toast que tape filas ni se vaya solo.
   */
  readonly result = input<string | null>(null);
  /** Si el resultado se puede deshacer todavía: pinta «Deshacer» pegado a su texto, que es lo que deshace. */
  readonly resultUndoable = input(false, { transform: booleanAttribute });

  /** El usuario ha pulsado «Deshacer» junto al resultado. */
  readonly undo = output<void>();

  /** El usuario ha pulsado la «×»: deshacer la selección o, con un resultado, cerrarlo. */
  readonly clear = output<void>();

  private readonly translate = inject(TranslateService);
  protected readonly closeIcon = 'close';

  protected readonly visible = computed(() => this.count() > 0 || !!this.result());
  /** Con selección manda la selección; el resultado solo se cuenta cuando no hay ninguna. */
  protected readonly resultado = computed(() => (this.count() > 0 ? null : this.result()));

  protected readonly summary = computed(() => {
    const c = this.count();
    const e = this.entity();
    const label = c === 1 ? e.singular : e.plural;
    /* Sufijo: si el consumidor no lo pasa (uso directo sin `useBulkEntityI18n`),
     * cae al colocado `sc.bulkActionBar.selectedOne/Other` — sin español
     * hardcodeado en el paquete. */
    const suffix =
      c === 1
        ? (e.suffixSingular ?? this.translate.instant('sc.bulkActionBar.selectedOne'))
        : (e.suffixPlural ?? this.translate.instant('sc.bulkActionBar.selectedOther'));
    return `${label} ${suffix}`;
  });

  constructor() {
    registerScBulkActionBarTranslations(this.translate);
  }
}

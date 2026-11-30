import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  numberAttribute,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
// `FormsModule` sigue haciendo falta: la plantilla usa `[ngModel]` como puente
// INTERNO hacia `<p-datepicker>` (no es el CVA exterior, que se retiró).
import { FormsModule } from '@angular/forms';
import { DatePicker, DatePickerModule } from 'primeng/datepicker';
import type { DatePickerPassThrough } from 'primeng/types/datepicker';

/** El título de un calendario en línea: apagado y sin cursor de mano (DD-253). */
const TITULO_FIJO = { disabled: true, style: { cursor: 'default' } } as const;
import { ScButtonComponent } from '@smartcontact-hub/components/button';
import { ScFieldLabelComponent } from '@smartcontact-hub/components/field';
import { ScFieldMsgComponent } from '@smartcontact-hub/components/field';
import { createScFieldState, createScPanelSizing, type ScFieldSize } from '@smartcontact-hub/components/field';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { SC_DATEPICKER_TRANSLATIONS } from './i18n/sc-datepicker.translations';
import { registerScTranslations } from '@smartcontact-hub/components/internal';

/** @deprecated Usa `ScFieldSize`. Alias conservado por compatibilidad de imports. */
export type ScDatepickerSize = ScFieldSize;
export type ScDatepickerView = 'date' | 'month' | 'year';
export type ScDatepickerSelectionMode = 'single' | 'range' | 'multiple';

/**
 * Atajo del pie del calendario («Hoy», «Últimos 7 días»). `resolve` se evalúa AL PULSAR, no al
 * montar: «Hoy» es el día en que se usa, aunque la pantalla lleve abierta desde ayer.
 * Devuelve un día o un rango `[inicio, fin]`; en modo `single` de un rango se toma el inicio.
 */
export interface ScDatepickerPreset {
  readonly label: string;
  readonly resolve: () => Date | readonly [Date, Date];
}

/**
 * Smart Contact date picker. Wraps PrimeNG `<p-datepicker>` with the
 * SCDS field-pattern chrome (label + required + helper + error).
 *
 * Aligned 1:1 with Figma `Smart Contact Prime → ❖ Datepicker` (node
 * 6738:20817):
 *  - input chrome same as sc-inputtext/sc-select (slate-300 border, 6px
 *    radius, drop shadow #1212170D)
 *  - panel: white bg, slate-200 border, padding 10.5, double-layer
 *    shadow, anchor-gutter 2
 *  - dates: 28×28 circular (border-radius 14)
 *  - week day labels: slate-700 500w, padding 3.5
 *
 * v1 supports single date selection in popup mode. Range, time, and
 * inline modes are exposed but no special wrappers — pass through to
 * the underlying p-datepicker props.
 */
@Component({
  selector: 'sc-datepicker',
  standalone: true,
  imports: [DatePickerModule, FormsModule, ScButtonComponent, ScFieldLabelComponent, ScFieldMsgComponent, TranslateModule],
  templateUrl: './sc-datepicker.component.html',
  styleUrl: './sc-datepicker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'sc-datepicker',
    '[class.sc-datepicker--sm]': "size() === 'sm'",
    '[class.sc-datepicker--lg]': "size() === 'lg'",
    '[class.sc-datepicker--invalid]': 'isInvalid()',
    '[class.sc-datepicker--disabled]': 'disabled()',
    '[class.sc-datepicker--inline]': 'inline()',
  },
})
export class ScDatepickerComponent {
  constructor() {
    // Copy fijo colocado: registra solo el diccionario del componente.
    const translate = inject(TranslateService);
    registerScTranslations(translate, SC_DATEPICKER_TRANSLATIONS);
  }

  // ─── Chrome ────────────────────────────────────────────────────────
  readonly size = input<ScFieldSize>('md');
  /**
   * Etiqueta del campo. Se pinta con `sc-field-label` y es la que ata su `for` al `id` del control,
   * así que **sin ella el campo no tiene nombre accesible** (o se le da uno por `ariaLabel`).
   */
  readonly label = input<string>();
  readonly required = input(false, { transform: booleanAttribute });
  /** Texto de ayuda bajo el campo. Lo tapa `error` cuando lo hay: nunca se ven los dos a la vez. */
  readonly helperText = input<string>();
  /**
   * Mensaje de error. Su sola presencia pone el campo en estado inválido, así que no hace falta
   * tocar `invalid` además.
   */
  readonly error = input<string>();
  /** Estado inválido explícito. Se combina con `error` (paridad con sc-inputtext). */
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly placeholder = input<string>('dd/mm/aaaa');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly inputId = input<string>();
  /** Nombre accesible del campo cuando no lleva `label` visible (una hora dentro de una fila que ya la nombra). */
  readonly ariaLabel = input<string>();
  readonly name = input<string>();

  // ─── Datepicker-specific ───────────────────────────────────────────
  /** Date format string for display + parsing. Default es-ES short format. */
  readonly dateFormat = input<string>('dd/mm/yy');
  /** Initial / max view mode. */
  readonly view = input<ScDatepickerView>('date');
  /** Earliest selectable date. */
  readonly minDate = input<Date>();
  /** Latest selectable date. */
  readonly maxDate = input<Date>();
  /** Show the panel inline (always visible) instead of in a popup. */
  readonly inline = input(false, { transform: booleanAttribute });
  /** Show a clear "×" inside the input. */
  readonly showClear = input(false, { transform: booleanAttribute });
  /** Show the calendar icon button to open the picker (right side, popup mode only). */
  readonly showIcon = input(true, { transform: booleanAttribute });
  /** Show today / clear buttons in the panel footer. */
  readonly showButtonBar = input(false, { transform: booleanAttribute });
  /** Locale identifier consumed by PrimeNG. Default Spanish. */
  readonly locale = input<unknown>();
  /**
   * `single` (un día, en `value`), `range` (dos, en `range`) o `multiple` (días sueltos, en `dates`).
   * Son los `selectionMode` nativos de PrimeNG: en el rango, primer clic abre y segundo cierra; en
   * `multiple`, cada clic pone o quita un día.
   */
  readonly selectionMode = input<ScDatepickerSelectionMode>('single');
  /**
   * Atajos en el pie del panel (plantilla `#buttonbar` de PrimeNG). Con al menos uno, el pie
   * se muestra con los atajos y «Limpiar» en lugar de «Hoy / Limpiar».
   */
  readonly presets = input<readonly ScDatepickerPreset[]>([]);
  /**
   * Solo la hora (`timeOnly` nativo): el campo se escribe como `hh:mm` y el panel trae las horas y los
   * minutos. El valor sigue siendo un `Date` en `value`, del que solo cuentan la hora y los minutos.
   */
  readonly timeOnly = input(false, { transform: booleanAttribute });
  /** De cuántos en cuántos minutos avanzan las flechas del panel de hora. */
  readonly stepMinute = input(1, { transform: numberAttribute });
  /** Rótulo del botón que vacía la fecha en el pie con atajos. */
  readonly clearLabel = input<string | null>(null);
  /**
   * El mes que se enseña al abrir mientras no hay nada elegido (`defaultDate` nativo), sin marcar ningún día: un
   * diálogo que añade fechas abre en el mes que ya se estaba mirando (DD-254). Sin él, el mes de hoy.
   */
  readonly defaultDate = input<Date | null>(null);

  // ─── Two-way value binding ─────────────────────────────────────────
  /** La fecha elegida, o `null` si no hay ninguna. Enlace de dos sentidos: `[(value)]`. */
  readonly value = model<Date | null>(null);
  /** Valor en modo `range`: `[inicio, fin]`, con `fin` a `null` mientras se elige. */
  readonly range = model<readonly (Date | null)[] | null>(null);
  /** Valor en modo `multiple`: los días marcados, en el orden en que se marcaron. */
  readonly dates = model<readonly Date[] | null>(null);

  // ─── Outputs (paridad con sc-inputtext / sc-select) ────────────────
  /** El campo ha recibido el foco. */
  readonly focused = output<FocusEvent>();
  /** El campo ha perdido el foco. Es el momento en el que suele validarse. */
  readonly blurred = output<FocusEvent>();

  // ─── Estado del field-pattern (compartido) ─────────────────────────
  private readonly field = createScFieldState('sc-datepicker', {
    inputId: this.inputId,
    error: this.error,
    helperText: this.helperText,
    invalid: this.invalid,
  });
  protected readonly resolvedId = this.field.resolvedId;
  protected readonly msgId = this.field.msgId;
  protected readonly isInvalid = this.field.isInvalid;
  protected readonly footerText = this.field.footerText;

  /**
   * Los `aria-*` del campo van al `<input>` que recibe el foco, por passthrough (`pt.pcInputText`): un lector de
   * pantalla anuncia los del elemento enfocado, y en la envoltura `<p-datepicker>` no llegaban (medido en
   * `sc-datepicker.component.spec.ts`). Mismo arreglo que `sc-select` (DD-133).
   */
  protected readonly pt = computed<DatePickerPassThrough>(() => ({
    pcInputText: {
      root: {
        'aria-describedby': this.footerText() ? this.msgId() : null,
        'aria-required': this.required() ? 'true' : null,
        'aria-invalid': this.isInvalid() ? 'true' : null,
      },
    },
    // En línea, el título («noviembre 2026») no cambia a la vista de meses ni de años (DD-253): el panel vive en la
    // página o en un diálogo, y esa vista mide otra altura, así que movía todo lo de alrededor y no se veía cómo
    // volver. Es el estado que PrimeNG ya le da al título con `numberOfMonths > 1`; se navega con las flechas. Sin el
    // cursor de mano, que prometía un clic; por `pt` y no por una regla sobre su clase (`audit:primeng-coupling`).
    ...(this.inline() ? { selectMonth: TITULO_FIJO, selectYear: TITULO_FIJO } : {}),
  }));

  private readonly panel = createScPanelSizing('sc-datepicker', this.size);
  protected readonly pSize = this.panel.pSize;
  protected readonly panelStyleClass = this.panel.panelStyleClass;

  private readonly picker = viewChild(DatePicker);

  protected readonly isRange = computed(() => this.selectionMode() === 'range');
  protected readonly isMultiple = computed(() => this.selectionMode() === 'multiple');
  /**
   * Una lista vacía le llega a PrimeNG como `null` (DD-254). PrimeNG solo abre en `defaultDate` si su valor es falso, y
   * `[]` no lo es; y cada valor nuevo le hace recalcular el mes (`writeControlValue` → `updateUI`): al desmarcar el
   * último día emite `null`, quien lo usa suele devolver `[]`, y con ese `[]` el calendario saltaba al mes de hoy.
   */
  protected readonly pickerValue = computed(() => {
    const valor = this.isMultiple() ? this.dates() : this.isRange() ? this.range() : this.value();
    return Array.isArray(valor) && valor.length === 0 ? null : valor;
  });
  protected readonly hasPresets = computed(() => this.presets().length > 0);

  protected onModelChange(v: Date | (Date | null)[] | null): void {
    if (this.isMultiple()) this.dates.set((v as Date[] | null) ?? null);
    else if (this.isRange()) this.range.set((v as (Date | null)[] | null) ?? null);
    else this.value.set((v as Date | null) ?? null);
  }

  protected applyPreset(preset: ScDatepickerPreset): void {
    const r = preset.resolve();
    const [start, end] = r instanceof Date ? [r, r] : r;
    if (this.isMultiple()) this.dates.set([start]);
    else if (this.isRange()) this.range.set([start, end]);
    else this.value.set(start);
    this.picker()?.hideOverlay();
  }

  protected clearFromBar(): void {
    if (this.isMultiple()) this.dates.set(null);
    else if (this.isRange()) this.range.set(null);
    else this.value.set(null);
    this.picker()?.hideOverlay();
  }

  protected onFocus(event: Event): void {
    this.focused.emit(event as FocusEvent);
  }

  protected onBlur(event: Event): void {
    this.blurred.emit(event as FocusEvent);
  }
}

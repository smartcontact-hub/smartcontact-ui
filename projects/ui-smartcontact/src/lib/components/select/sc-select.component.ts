import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  inject,
  type TemplateRef,
  input,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
// `FormsModule` sigue haciendo falta: la plantilla usa `[ngModel]` como puente
// INTERNO hacia `<p-select>` (no es el CVA exterior, que se retiró).
import { FormsModule } from '@angular/forms';
import { ScFieldLabelComponent } from '@smartcontact-hub/components/field';
import { ScFieldMsgComponent } from '@smartcontact-hub/components/field';
import { SelectModule } from 'primeng/select';
import type { SelectPassThrough } from 'primeng/types/select';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { SC_SELECT_TRANSLATIONS } from '@smartcontact-hub/components/internal';
import {
  createScFieldState,
  createScOptionState,
  createScPanelSizing,
  joinDescribedBy,
  type ScFieldSize,
} from '@smartcontact-hub/components/field';

/** @deprecated Usa `ScFieldSize`. Alias conservado por compatibilidad de imports. */
export type ScSelectSize = ScFieldSize;

/**
 * Smart Contact select / dropdown. Wraps PrimeNG `<p-select>` with the
 * SCDS field-pattern chrome (label + required + helper + error). Mirrors
 * `sc-inputtext` so the field family reads consistent.
 *
 * Aligned 1:1 with Figma `Smart Contact Prime → ❖ Select` (node
 * 6738:22642): border slate-300, radius 6px, padding 10/6, dropdown
 * area 35px wide, chevron 14px slate-400, label slate-700 14px, helper
 * slate-700 12px, gap 7px between label/input/helper.
 *
 * Options can be a plain `string[]` or an array of `{ label, value }`
 * objects. `optionLabel` / `optionValue` let you point to custom keys
 * when objects don't use that exact shape.
 */
@Component({
  selector: 'sc-select',
  standalone: true,
  imports: [SelectModule, FormsModule, NgTemplateOutlet, ScFieldLabelComponent, ScFieldMsgComponent, TranslateModule],
  templateUrl: './sc-select.component.html',
  styleUrl: './sc-select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'sc-select',
    '[class.sc-select--sm]': "size() === 'sm'",
    '[class.sc-select--lg]': "size() === 'lg'",
    '[class.sc-select--invalid]': 'isInvalid()',
    '[class.sc-select--disabled]': 'disabled()',
    '[class.sc-select--readonly]': 'readonly() && !disabled()',
    '[class.sc-select--filled]': 'filled()',
    '[class.sc-select--ifta]': 'iftaLabel()',
  },
})
export class ScSelectComponent {
  constructor() {
    // Copy fijo colocado: registra solo el diccionario del componente (los textos de lista vacía y del buscador).
    const translate = inject(TranslateService);
    for (const [language, dict] of Object.entries(SC_SELECT_TRANSLATIONS)) {
      translate.setTranslation(language, dict, true);
    }
  }

  // ─── Chrome (mirrors sc-inputtext) ─────────────────────────────────────
  readonly size = input<ScFieldSize>('md');
  /**
   * Etiqueta del campo. Se pinta con `sc-field-label` y nombra el control por `aria-labelledby`, así que
   * **sin ella el campo no tiene nombre accesible**: se le da uno con `ariaLabelledBy` (un rótulo de la
   * pantalla) o con `ariaLabel` (sin rótulo a la vista).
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
  readonly placeholder = input<string>('');
  readonly disabled = input(false, { transform: booleanAttribute });
  /**
   * El valor se ve pero no se cambia: no abre la lista. Como sc-inputtext, no parece editable: sin borde, sobre el
   * fondo suave y sin la flecha (DD-211 §10).
   */
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly inputId = input<string>();
  /**
   * `id` de un rótulo EXTERNO que nombra el control.
   *
   * PrimeNG pinta el select como `<span role="combobox">` y un `<label for>` sobre
   * un span no da nombre accesible: el consumidor que rotula por su cuenta
   * (`<label class="field__label" for="...">`, el patrón de las pantallas de
   * config) se queda sin él sin enterarse. `aria-labelledby` sí funciona sobre
   * cualquier elemento, así que esta entrada es la puerta para apuntarlo al revés.
   * Cuando el rótulo lo pinta el propio componente (`[label]`), esto no hace falta:
   * se ata solo.
   */
  readonly ariaLabelledBy = input<string>();
  /**
   * Nombre accesible cuando no hay rótulo a la vista (las condiciones de una regla, un selector en una barra).
   * Va al combobox por el `ariaLabel` nativo de `p-select`, nunca como `aria-label` en el host. Sin ningún nombre,
   * PrimeNG nombra el combobox con la opción elegida y el lector oye el valor en lugar de lo que se pide (DD-133).
   */
  readonly ariaLabel = input<string>();
  /**
   * Ids, separados por espacios, de lo que describe el campo desde fuera: la ayuda que va al lado y no debajo (la fila
   * de un ajuste, de un interruptor). Se oye después de la ayuda propia (`helperText`), si la hay (DD-133).
   */
  readonly ariaDescribedBy = input<string>();
  readonly name = input<string>();

  // ─── Select-specific ───────────────────────────────────────────────
  /** Items to pick from. Plain string[] or array of objects. */
  readonly options = input<readonly unknown[]>([]);
  /** Key for the visible label when `options` are objects. */
  readonly optionLabel = input<string>('label');
  /** Key for the bound value when `options` are objects. If unset, the whole object is bound. */
  readonly optionValue = input<string>();
  /** Show an "×" to clear selection. */
  readonly showClear = input(false, { transform: booleanAttribute });
  /** Deja escribir un valor que no está en la lista (el `editable` nativo de p-select). */
  readonly editable = input(false, { transform: booleanAttribute });
  /** Enable search/filter inside the dropdown. */
  readonly filter = input(false, { transform: booleanAttribute });
  /** Field(s) used for filtering when `filter` is true. */
  /** Texto de ayuda del buscador del panel. Sin él, «Buscar» en el idioma de la app (`sc.select.search`). */
  readonly filterPlaceholder = input<string>();
  readonly filterBy = input<string>();
  /** El filtro no deja ninguna opción. Sin él, «Sin resultados» en el idioma de la app (`sc.select.empty_filter`). */
  readonly emptyFilterMessage = input<string>();
  /** La lista no tiene opciones. Sin él, «Sin opciones» en el idioma de la app (`sc.select.empty`). */
  readonly emptyMessage = input<string>();
  /**
   * Label dentro del campo (IftaLabel — *In-Field Top Aligned*, Figma node
   * `7462:106725`). El `label` se fija arriba-dentro del campo y el valor baja.
   * Tokens: padding-top 21 / bottom 7, label 10.5px regular `#8f97a3` en
   * `(x 10.5, top 7)`. Úsalo en vez del label-encima cuando el diseño lo pida
   * (p.ej. selects de config Grupos).
   */
  readonly iftaLabel = input(false, { transform: booleanAttribute });
  /** Background "filled" variant (Figma node 6195:7785): bg slate-50. */
  readonly filled = input(false, { transform: booleanAttribute });
  /**
   * Dónde se pinta la lista desplegable. Por defecto en `<body>`: dentro de su
   * componente la recortaba cualquier contenedor con `overflow: hidden`
   * (`sc-section-card`, `sc-dialog`). Medido el 2026-09-13 en `config/aed/grupos`:
   * el «Tipo» de la última sección se abría cortado contra el borde de la tarjeta.
   * Los estilos del panel ya son globales (`ViewEncapsulation.None`), así que en
   * `<body>` se ve igual. `'self'` la deja dentro.
   *
   * Va aquí y no en `overlayAppendTo` de `provideSmartContactUi`: esa opción la
   * leen TODOS los flotantes de PrimeNG, diálogos incluidos, y sacar `sc-dialog` de
   * su componente dejaba sin efecto sus reglas `:host ::ng-deep` (doble marco).
   *
   * `null` era el valor por defecto en 1.0.0 y sigue admitido: `p-select` lo resuelve con
   * `overlayAppendTo` de la configuración de PrimeNG, que sin fijar deja la lista dentro.
   * Retirar un valor público es de un major (docs/migration-safety.md).
   * @deprecated `null`: usa `'self'`. Se retira en 2.0.0.
   */
  readonly appendTo = input<'body' | 'self' | null>('body');
  /** Key del flag de opción deshabilitada (passthrough de p-select). */
  readonly optionDisabled = input<string>();
  /** Spinner de carga (passthrough de p-select). */
  readonly loading = input(false, { transform: booleanAttribute });

  // ─── Two-way value binding ─────────────────────────────────────────
  /** La opción elegida. Enlace de dos sentidos: `[(value)]`. */
  readonly value = model<unknown>(undefined);

  // ─── Outputs (paridad con sc-inputtext) ────────────────────────────
  /** El campo ha recibido el foco. */
  readonly focused = output<FocusEvent>();
  /** El campo ha perdido el foco. Es el momento en el que suele validarse. */
  readonly blurred = output<FocusEvent>();

  // ─── Slots proyectados por el consumer ─────────────────────────────
  /**
   * Captura los `<ng-template #item>` que el consumer escribe dentro de
   * `<sc-select>` (sintaxis idéntica a `<p-select>` nativo) y los re-emite en
   * el HTML hacia el p-select interno, porque su propia consulta NO ve los
   * templates a través de doble content projection (limitación de Angular
   * query origin) — el wrapper tiene que hacer de puente.
   *
   * ⚠️ **Esto se captura por NOMBRE DE REFERENCIA desde PrimeNG 22, y antes se
   * hacía con `contentChildren(PrimeTemplate)` + un `[pTemplate]` DINÁMICO.**
   * En v22 `p-select` dejó de tener el `ContentChildren(PrimeTemplate)` de
   * respaldo: resuelve cada slot con `contentChild('item')`, o sea por nombre
   * ESTÁTICO. Un nombre dinámico ya no lo encuentra nadie, así que el puente
   * viejo quedó mudo — renderizaba sin error y sin template.
   *
   * Por eso cada slot se declara explícito aquí y en el HTML: es el precio de
   * que el nombre tenga que ser estático. Añadir uno nuevo son dos líneas.
   *
   * Uso típico (consumer):
   * ```html
   * <sc-select [options]="agentTypes" [value]="form().type">
   *   <ng-template #item let-t>{{ keys[t] | translate }}</ng-template>
   *   <ng-template #selectedItem let-t>{{ keys[t] | translate }}</ng-template>
   * </sc-select>
   * ```
   */
  protected readonly itemTpl = contentChild<TemplateRef<unknown>>('item');

  protected readonly selectedItemTpl = contentChild<TemplateRef<unknown>>('selectedItem');

  protected readonly headerTpl = contentChild<TemplateRef<unknown>>('header');

  protected readonly footerTpl = contentChild<TemplateRef<unknown>>('footer');

  protected readonly emptyTpl = contentChild<TemplateRef<unknown>>('empty');

  protected readonly groupTpl = contentChild<TemplateRef<unknown>>('group');

  // ─── Estado del field-pattern (compartido) ─────────────────────────
  private readonly field = createScFieldState('sc-select', {
    inputId: this.inputId,
    error: this.error,
    helperText: this.helperText,
    invalid: this.invalid,
  });
  protected readonly resolvedId = this.field.resolvedId;
  protected readonly msgId = this.field.msgId;
  protected readonly labelId = this.field.labelId;
  /** El rótulo externo manda sobre el propio: si el consumidor pasa uno, es el suyo. */
  /*
   * El rótulo externo manda sobre el propio: si el consumidor pasa uno, es el suyo.
   *
   * Y da igual DÓNDE lo pinte el componente: encima (`[label]`) o dentro (`iftaLabel`).
   * La primera versión de esto solo ataba la de encima, y las cinco de `config/aed/grupos`
   * —todas `iftaLabel`— se quedaron sin nombre accesible igual que antes. Medido en el
   * navegador: cinco `role="combobox"`, cero nombres.
   */
  protected readonly resolvedLabelledBy = computed(
    () => this.ariaLabelledBy() ?? (this.label() ? this.labelId() : undefined),
  );
  protected readonly isInvalid = this.field.isInvalid;
  protected readonly footerText = this.field.footerText;
  /**
   * Los `aria-*` del campo van al elemento que recibe el foco (el `span[role=combobox]`, o el `<input>` si es
   * editable), por passthrough (`pt.label`). Hasta el 2026-09-28 iban en la envoltura
   * `<p-select>`, y un lector de pantalla no anunciaba la ayuda ni sabía que el campo era obligatorio (DD-133).
   *
   * Una opción que no se puede elegir lo dice con `aria-disabled` (`pt.option`, con el `context` que PrimeNG da
   * a cada opción): la opción nativa solo lo marcaba con `data-p-disabled` y su color.
   */
  protected readonly pt = computed<SelectPassThrough>(() => ({
    label: {
      'aria-describedby': joinDescribedBy(this.footerText() ? this.msgId() : null, this.ariaDescribedBy()),
      'aria-required': this.required() ? 'true' : null,
      'aria-invalid': this.isInvalid() ? 'true' : null,
    },
    option: ({ context }: { context?: { disabled?: boolean } }) => ({
      'aria-disabled': context?.disabled ? 'true' : null,
    }),
    // Una clase propia en la flecha, para ocultarla en solo lectura sin depender de la clase interna de PrimeNG.
    dropdown: { class: 'sc-select__dropdown' },
  }));

  private readonly panel = createScPanelSizing('sc-select', this.size);
  protected readonly pSize = this.panel.pSize;
  protected readonly panelStyleClass = this.panel.panelStyleClass;

  private readonly optionState = createScOptionState({
    options: this.options,
    optionLabel: this.optionLabel,
    optionValue: this.optionValue,
  });
  protected readonly optionsMutable = this.optionState.optionsMutable;
  protected readonly hasPrimitiveOptions = this.optionState.hasPrimitiveOptions;
  protected readonly resolvedOptionLabel = this.optionState.resolvedOptionLabel;
  protected readonly resolvedOptionValue = this.optionState.resolvedOptionValue;

  protected onModelChange(v: unknown): void {
    this.value.set(v);
  }

  protected onFocus(event: Event): void {
    // p-select reenvía el FocusEvent nativo del DOM tipado como Event.
    this.focused.emit(event as FocusEvent);
  }

  protected onBlur(event: Event): void {
    this.blurred.emit(event as FocusEvent);
  }
}

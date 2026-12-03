import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { InputTextModule } from 'primeng/inputtext';
import { ScFieldLabelComponent } from '@smartcontact-hub/components/field';
import { ScFieldMsgComponent } from '@smartcontact-hub/components/field';
import { createScFieldState, joinDescribedBy, type ScFieldSize } from '@smartcontact-hub/components/field';

/** @deprecated Usa `ScFieldSize`. Alias conservado por compatibilidad de imports. */
export type ScInputNumberSize = ScFieldSize;

/**
 * Smart Contact numeric input. Wraps a native `<input type="number">`
 * with the SCDS field-pattern chrome (label + required mark + helper
 * + error + optional suffix unit). Mirrors `sc-inputtext` shape so the
 * two read as a family.
 *
 * Emits `number | null` (null when the field is empty). Se consume con
 * `[(value)]` (signals). El CVA que daba soporte a ngModel/Reactive Forms se
 * retiró (DD, 2026-08-30): no lo usaba ningún consumidor.
 *
 * Chose native input over `p-inputNumber` because AED's 8 current
 * usages are all integer counters with `min` only — no formatting,
 * no spinners, no locale parsing needed. Upgrade-path remains open:
 * the API surface (`min/max/step/suffix`) is a strict subset of
 * `p-inputNumber`'s.
 */
@Component({
  selector: 'sc-inputnumber',
  standalone: true,
  imports: [InputTextModule, ScFieldLabelComponent, ScFieldMsgComponent],
  templateUrl: './sc-inputnumber.component.html',
  styleUrl: './sc-inputnumber.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'sc-inputnumber',
    '[class.sc-inputnumber--sm]': "size() === 'sm'",
    '[class.sc-inputnumber--lg]': "size() === 'lg'",
    '[class.sc-inputnumber--invalid]': 'isInvalid()',
    '[class.sc-inputnumber--disabled]': 'disabled()',
    '[class.sc-inputnumber--readonly]': 'readonly()',
    '[class.sc-inputnumber--has-suffix]': 'hasSuffix()',
    '[style.--sc-inputnumber-suffix-pad]': 'suffixPad()',
  },
})
export class ScInputNumberComponent {
  // ─── Chrome inputs (mirror sc-inputtext) ───────────────────────────────
  /**
   * Talla del campo: `sm`, `md` o `lg`. Mueve alto, tipografía y espaciado a la rampa del Kit; no
   * cambia el comportamiento.
   */
  readonly size = input<ScFieldSize>('md');
  /**
   * Etiqueta del campo. Se pinta con `sc-field-label` y es la que ata su `for` al `id` del control,
   * así que **sin ella el campo no tiene nombre accesible** (o se le da uno por `ariaLabel`).
   */
  readonly label = input<string>();
  /**
   * Marca el campo como obligatorio: pinta la marca en la etiqueta y lo anuncia con `aria-
   * required`. No valida por sí solo — de eso se encarga el formulario.
   */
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
  /** Texto dentro del campo mientras está vacío. No sustituye a `label`: desaparece al escribir. */
  readonly placeholder = input<string>();
  /** Deshabilita el campo. No se puede enfocar ni editar, y no viaja en el envío del formulario. */
  readonly disabled = input(false, { transform: booleanAttribute });
  /**
   * El valor se ve pero no se edita. A diferencia de `disabled`, **sigue siendo enfocable y se
   * puede copiar**, y el texto no se apaga. Tampoco parece editable: sin borde, sobre el fondo suave
   * (DD-211 §10).
   */
  readonly readonly = input(false, { transform: booleanAttribute });
  /**
   * Id del control interno. Si no se pasa se genera uno, así que solo hace falta para atar una
   * etiqueta externa o un `aria-describedby` de fuera.
   */
  readonly inputId = input<string>();
  /**
   * Atributo `name` del control, para el envío nativo del formulario y para que el navegador sepa
   * qué autocompletar.
   */
  readonly name = input<string>();
  /**
   * Ids, separados por espacios, de lo que describe el campo desde fuera: la ayuda que va al lado y no debajo (la fila
   * de un ajuste, de un interruptor). Se oye después de la ayuda propia, si la hay (DD-133).
   */
  readonly ariaDescribedBy = input<string>();
  /** Nombre accesible cuando el campo va sin `label` visible: el editor de una celda de tabla, por ejemplo. */
  readonly ariaLabel = input<string>();

  // ─── Number-specific ───────────────────────────────────────────────
  /** Valor mínimo admitido. */
  readonly min = input<number>();
  /** Valor máximo admitido. */
  readonly max = input<number>();
  /** Cuánto sube o baja el valor con las flechas del teclado y con los botones. */
  readonly step = input<number>(1);
  /** Unit text after the number (e.g. "s", "min", "%", "agentes"). */
  readonly suffix = input<string>();
  /**
   * Agrupa los miles con punto mientras se escribe: `1.000.000`, no `1000000` ni `1,000,000`. Solo para
   * enteros: el campo pasa a ser de texto con teclado numérico, así que pierde las flechas del nativo.
   */
  readonly grouping = input(false, { transform: booleanAttribute });

  // ─── Two-way value binding ─────────────────────────────────────────
  /** Current value. `null` when the field is empty. */
  readonly value = model<number | null>(null);

  // ─── Outputs (paridad con sc-inputtext) ────────────────────────────
  /** El campo ha recibido el foco. */
  readonly focused = output<FocusEvent>();
  /** El campo ha perdido el foco. Es el momento en el que suele validarse. */
  readonly blurred = output<FocusEvent>();

  // ─── Derived ───────────────────────────────────────────────────────
  // ─── Estado del field-pattern (compartido) ─────────────────────────
  private readonly field = createScFieldState('sc-inputnumber', {
    inputId: this.inputId,
    error: this.error,
    helperText: this.helperText,
    invalid: this.invalid,
  });
  protected readonly resolvedId = this.field.resolvedId;
  protected readonly msgId = this.field.msgId;
  protected readonly isInvalid = this.field.isInvalid;
  protected readonly footerText = this.field.footerText;

  /** La talla llega al `pInputText` como `p-inputtext-sm/lg`, y el tema le da letra, interlineado y relleno del Kit, como
   * en `sc-inputtext` (DD-91). Antes el wrapper los escribía a mano y el pequeño medía 30 de alto, no 27. */
  protected readonly pSize = computed(() => {
    const s = this.size();
    return s === 'sm' ? 'small' : s === 'lg' ? 'large' : undefined;
  });
  protected readonly hasSuffix = computed(() => !!this.suffix());

  /*
   * LA UNIDAD SE OYE (2026-09-13). El sufijo iba con `aria-hidden` y sin que nada lo
   * nombrara, así que un lector de pantalla leía «Tiempo máximo de espera, 30» sin decir
   * si eran segundos o minutos: justo lo que la regla «siempre con unidad» de Config quiere
   * evitar, solo que para quien no ve la pantalla. Ahora el campo lo lleva en su
   * descripción, delante del mensaje de ayuda o de error si lo hay.
   */
  protected readonly suffixId = computed(() => `${this.resolvedId()}-suffix`);
  protected readonly describedBy = computed(() =>
    joinDescribedBy(this.hasSuffix() ? this.suffixId() : null, this.footerText() ? this.msgId() : null, this.ariaDescribedBy()),
  );

  /**
   * Padding-right del control para reservar espacio del suffix. Se calcula
   * a partir del length del texto (Inter ≈ 0.6em por carácter + 0.5em safety,
   * mínimo 2.3em para preservar el comportamiento previo de suffixes cortos).
   * Cuando no hay suffix devuelve null y el SCSS aplica su fallback.
   */
  protected readonly suffixPad = computed<string | null>(() => {
    const len = (this.suffix() ?? '').trim().length;
    if (!len) return null;
    const em = Math.max(len * 0.6 + 0.5, 2.3);
    return `${em.toFixed(2)}em`;
  });

  /** The string we hand to the native input — `''` for null. */
  protected readonly displayValue = computed(() => {
    const v = this.value();
    if (v === null || v === undefined) return '';
    return this.grouping() ? groupThousands(v) : String(v);
  });

  protected onInput(event: Event): void {
    const el = event.target as HTMLInputElement;
    if (this.grouping()) {
      this.onGroupedInput(el);
      return;
    }
    const raw = el.value;
    if (raw === '') {
      this.value.set(null);
      return;
    }
    const n = Number(raw);
    this.value.set(Number.isFinite(n) ? n : null);
  }

  /**
   * Con `grouping`, lo tecleado se queda en sus cifras y se repinta agrupado al momento. El cursor se
   * recoloca tras la misma cifra en la que estaba: si no, cada punto nuevo lo mandaría al final.
   */
  private onGroupedInput(el: HTMLInputElement): void {
    const raw = el.value;
    const digits = raw.replace(/\D/g, '');
    if (digits === '') {
      el.value = '';
      this.value.set(null);
      return;
    }
    const digitsBeforeCaret = raw.slice(0, el.selectionStart ?? raw.length).replace(/\D/g, '').length;
    const n = Number(digits);
    const shown = groupThousands(n);
    el.value = shown;
    let caret = 0;
    for (let seen = 0; caret < shown.length && seen < digitsBeforeCaret; caret++) {
      if (/\d/.test(shown[caret])) seen++;
    }
    el.setSelectionRange?.(caret, caret);
    this.value.set(n);
  }

  /**
   * Aplica `min`/`max` AL SALIR del campo, y esto no es un extra: hasta ahora
   * el componente los declaraba en su API y solo los pintaba como atributos
   * HTML, que no impiden teclear nada. O sea que todo consumidor que pasaba
   * `[min]="0"` se creía protegido y no lo estaba.
   *
   * El síntoma era feo de verdad: en la página de AED se podía escribir -5 en
   * el campo de cuarentena; la página rechazaba el valor por su cuenta y se
   * quedaba con el anterior, pero el campo seguía enseñando -5. Medido:
   * pantalla y modelo discrepando, y el usuario sin enterarse de que lo suyo
   * se había descartado.
   *
   * Se acota en `blur` y no en `input` a propósito: acotar mientras teclea
   * pelea con el usuario — para llegar a 50 con `max` 40 hay que pasar por el
   * 5, y no queremos corregirle a mitad del número.
   */
  protected onFocus(event: FocusEvent): void {
    this.focused.emit(event);
  }

  protected onBlur(event: FocusEvent): void {
    const current = this.value();
    if (current !== null) {
      const min = this.min();
      const max = this.max();
      let next = current;
      if (min !== undefined && next < min) next = min;
      if (max !== undefined && next > max) next = max;
      if (next !== current) this.value.set(next);
    }
    this.blurred.emit(event);
  }
}

/** `1000000` → `1.000.000`: los miles con punto, como se escriben en español. */
function groupThousands(n: number): string {
  const [int, dec] = String(n).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec === undefined ? grouped : `${grouped},${dec}`;
}

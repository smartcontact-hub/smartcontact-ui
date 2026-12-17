import {
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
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
export type ScDatepickerPresetsPosition = 'bottom' | 'start';

/** ¿El mismo día del calendario? La hora no cuenta: un atajo y un día elegido a mano coinciden aunque no la compartan. */
const mismoDia = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Una hora leída de lo que se escribió en el campo: de 0 a 24 (24 solo con 0 minutos, el final del día). */
export interface ScHoraEscrita {
  readonly horas: number;
  readonly minutos: number;
}

/** Caracteres como mucho de una hora escrita a mano; lo que pase de ahí no es una hora. */
const HORA_ESCRITA_MAXIMA = 12;

/**
 * Lee la hora que alguien escribe a mano en el campo de solo hora (DD-278), como la escribe: «8», «830», «0830», «8.30»,
 * «8,30», «8h», «8h30», «8 30», «20», «2030», «20 h», «8:30» o «24:00». `null` si no es una hora (horas de más de 24,
 * minutos de más de 59, letras). Los minutos de una cifra son minutos («8:3» son las 08:03), como los lee PrimeNG
 * mientras se escribe.
 */
export function leerHoraEscrita(texto: string): ScHoraEscrita | null {
  // Los espacios seguidos cuentan como uno: «08   h   30» se lee igual que «08 h 30», y las expresiones de abajo no tienen
  // que ir y volver por una tira larga de espacios. Así, la hora más larga que se entiende («20 : 30 h») no pasa de 9
  // caracteres, y lo que pase del tope no se intenta leer.
  const limpio = texto.trim().replace(/\s+/g, ' ');
  if (limpio.length > HORA_ESCRITA_MAXIMA) return null;
  const t = limpio.toLowerCase().replace(/\s*h$/, '');
  let horas: number;
  let minutos: number;
  if (/^\d{1,4}$/.test(t)) {
    // Solo cifras: hasta dos son la hora en punto; con tres o cuatro, las dos últimas son los minutos.
    horas = Number(t.length <= 2 ? t : t.slice(0, -2));
    minutos = t.length <= 2 ? 0 : Number(t.slice(-2));
  } else {
    const partes = /^(\d{1,2})\s*(?:[:.,h']|\s)\s*(\d{0,2})$/.exec(t);
    if (!partes) return null;
    horas = Number(partes[1]);
    minutos = partes[2] ? Number(partes[2]) : 0;
  }
  if (horas > 24 || minutos > 59 || (horas === 24 && minutos > 0)) return null;
  return { horas, minutos };
}

/**
 * El día `dia` a esa hora, para el campo de solo hora. El día en que se adelanta el reloj, una hora de las que se saltan (en
 * Madrid, de 2:00 a 2:59; en Chile, de 0:00 a 0:59 del domingo) se movía sola una hora más: «0:30» se guardaba como 01:30. Un
 * campo de solo hora vive de su hora, no de su día, así que entonces la hora se pone en un día sin cambio de hora (el 1 de
 * enero de 2000 no lo tiene en ninguna zona). Medido con el navegador en Santiago de Chile el 6 de septiembre de 2026.
 */
export function horaEnUnDia(dia: Date, horas: number, minutos: number): Date {
  const leida = new Date(dia);
  leida.setHours(horas, minutos, 0, 0);
  if (leida.getHours() === horas && leida.getMinutes() === minutos) return leida;
  return new Date(2000, 0, 1, horas, minutos, 0, 0);
}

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
  imports: [DatePickerModule, FormsModule, ScButtonComponent, ScFieldLabelComponent, ScFieldMsgComponent, TranslateModule],
  templateUrl: './sc-datepicker.component.html',
  styleUrl: './sc-datepicker.component.scss',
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
    registerScTranslations(this.translate, SC_DATEPICKER_TRANSLATIONS);

    // La hora escrita a mano se lee al salir del campo o con Intro (DD-278). En la fase de captura, antes que el `blur`
    // de PrimeNG, para que el campo ya enseñe la hora leída cuando él lo cierra.
    const raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const alSalir = (event: Event): void => this.leerHoraDelCampo(event);
    const alPulsar = (event: KeyboardEvent): void => {
      if (event.key === 'Enter') this.leerHoraDelCampo(event);
    };
    raiz.addEventListener('blur', alSalir, true);
    raiz.addEventListener('keydown', alPulsar, true);
    inject(DestroyRef).onDestroy(() => {
      raiz.removeEventListener('blur', alSalir, true);
      raiz.removeEventListener('keydown', alPulsar, true);
    });
    // Una hora que llega de fuera sustituye a lo que no se entendió: el aviso se va con ello.
    effect(() => {
      this.value();
      untracked(() => this.horaNoEntendida.set(false));
    });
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
  /** Lo que se ve con el campo vacío. Por defecto `dd/mm/aaaa`, o `hh:mm` con `timeOnly`. */
  readonly placeholder = input<string>();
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
   * Dónde van los atajos. `bottom` (por defecto): en el pie, en fila y con «Limpiar». `start`: en una columna a la
   * izquierda del calendario, con el que corresponde a lo elegido marcado, y sin «Limpiar»: es para un filtro que
   * siempre tiene un periodo («Hoy», «Esta semana», «Mes anterior»…), donde los atajos son la forma normal de elegir y
   * el calendario la excepción. En un panel estrecho la columna sube encima del calendario.
   */
  readonly presetsPosition = input<ScDatepickerPresetsPosition>('bottom');
  /**
   * Solo la hora (`timeOnly` nativo). El valor sigue siendo un `Date` en `value`, del que solo cuentan la hora y los
   * minutos. Se escribe como se dice (DD-278): «8», «830», «8.30», «8h» o «20» se leen al salir del campo o con Intro y
   * se enseñan como `08:30`; «24:00» es el final del día y se guarda como 00:00. Lo que no es una hora se queda escrito,
   * en rojo y con cómo escribirla. El panel de horas y minutos no se abre al entrar en el campo (taparía lo que hay
   * debajo mientras se escribe): solo con su icono.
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
  /**
   * Con `timeOnly`, lo escrito al salir del campo (o con Intro) no es una hora (DD-278). Trae el texto. El campo ya se
   * marca en rojo; con `label`, dice debajo cómo escribirla. Sin `label` (una hora dentro de una fila que ya la nombra)
   * ese aviso no cabe debajo y solo lo oye el lector de pantalla: quien usa el campo lo enseña donde le quepa.
   */
  readonly timeRejected = output<string>();

  // ─── Estado del field-pattern (compartido) ─────────────────────────
  /** Lo escrito en el campo de hora no es una hora (DD-278): se deja a la vista, en rojo y con cómo escribirla. */
  private readonly horaNoEntendida = signal(false);
  private readonly translate = inject(TranslateService);
  /** El error del consumidor manda; sin él, el de una hora escrita que no se entiende. */
  private readonly errorVisible = computed(
    () => this.error() || (this.horaNoEntendida() ? this.translate.instant('sc.datepicker.time_format') : undefined),
  );

  private readonly field = createScFieldState('sc-datepicker', {
    inputId: this.inputId,
    error: this.errorVisible,
    helperText: this.helperText,
    invalid: this.invalid,
  });
  protected readonly resolvedId = this.field.resolvedId;
  protected readonly msgId = this.field.msgId;
  protected readonly isInvalid = this.field.isInvalid;
  protected readonly footerText = this.field.footerText;
  protected readonly footerIsError = computed(() => !!this.errorVisible());
  /** El aviso de la hora que no se entiende, sin `label` y sin error propio: solo para el lector de pantalla (DD-278). */
  protected readonly avisoSoloLector = computed(() => !this.label() && !this.error() && this.horaNoEntendida());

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
    // Atajos en columna: el panel se reparte en dos y el pie pasa a la izquierda. Clases propias puestas por `pt`, no
    // reglas sobre las `.p-*` de PrimeNG (`audit:primeng-coupling`).
    ...(this.presetsAtStart()
      ? {
          panel: { class: 'sc-datepicker__panel--presets-start' },
          calendarContainer: { class: 'sc-datepicker__calendars' },
          buttonbar: { class: 'sc-datepicker__bar--start' },
          dayCell: { class: 'sc-datepicker__day-cell' },
        }
      : {}),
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
  protected readonly presetsAtStart = computed(() => this.hasPresets() && this.presetsPosition() === 'start');
  /**
   * El atajo que da justo lo elegido, para marcarlo en la columna: elegir «Esta semana» y volver a abrir dice «Esta
   * semana», y un rango hecho a mano que coincide con uno también lo marca. Con el rango a medias, ninguno.
   */
  protected readonly activePreset = computed<ScDatepickerPreset | null>(() => {
    const elegido = this.isRange() ? this.range() : this.value() ? [this.value()!, this.value()!] : null;
    const [inicio, fin] = elegido ?? [];
    if (!inicio || !fin) return null;
    return (
      this.presets().find((preset) => {
        const r = preset.resolve();
        const [a, b] = r instanceof Date ? [r, r] : r;
        return mismoDia(a, inicio) && mismoDia(b, fin);
      }) ?? null
    );
  });
  protected readonly placeholderVisible = computed(() => this.placeholder() ?? (this.timeOnly() ? 'hh:mm' : 'dd/mm/aaaa'));

  protected onModelChange(v: Date | (Date | null)[] | null | string): void {
    // Con `timeOnly` PrimeNG guarda el texto que aún no es una hora (`keepInvalid`): no es un valor, se lee al salir.
    // Vaciado del todo, sí lo es: ninguna hora.
    if (typeof v === 'string') {
      if (!v.trim()) this.value.set(null);
      return;
    }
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

  /** Lee la hora escrita en el campo de solo hora y la deja como `hh:mm`, o lo marca si no es una hora (DD-278). */
  private leerHoraDelCampo(event: Event): void {
    if (!this.timeOnly()) return;
    const campo = event.target;
    if (!(campo instanceof HTMLInputElement) || campo.id !== this.resolvedId()) return;
    const texto = campo.value.trim();
    if (!texto) {
      this.horaNoEntendida.set(false);
      return;
    }
    const hora = leerHoraEscrita(texto);
    if (!hora) {
      this.horaNoEntendida.set(true);
      this.timeRejected.emit(texto);
      return;
    }
    const antes = this.value();
    const leida = horaEnUnDia(antes ?? new Date(), hora.horas % 24, hora.minutos);
    // El campo enseña ya la hora leída. El valor se emite si es otro, o si arregla algo rechazado aunque sea el mismo:
    // quien enseñó el aviso de `timeRejected` tiene que enterarse de que ya vale.
    const arreglaUnRechazo = this.horaNoEntendida();
    this.picker()?.writeValue(leida);
    if (!antes || antes.getTime() !== leida.getTime() || arreglaUnRechazo) this.value.set(leida);
    this.horaNoEntendida.set(false);
  }

  protected onFocus(event: Event): void {
    this.focused.emit(event as FocusEvent);
  }

  protected onBlur(event: Event): void {
    this.blurred.emit(event as FocusEvent);
  }
}

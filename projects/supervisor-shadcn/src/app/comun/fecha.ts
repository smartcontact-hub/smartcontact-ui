import { Component, computed, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { provideBrnCalendarI18n } from '@spartan-ng/brain/calendar';
import { provideNativeDateAdapter } from '@spartan-ng/brain/date-time';
import { HlmDatePickerImports } from '@spartan-ng/helm/date-picker';

const MESES: [string, string, string, string, string, string, string, string, string, string, string, string] = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const aFecha = (iso: string) => (iso ? new Date(`${iso}T12:00:00`) : undefined);
const aIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Elegir un día en un calendario en español, con la semana desde el lunes. El valor va como «2027-01-02». */
@Component({
  selector: 'app-fecha',
  imports: [NgIcon, HlmDatePickerImports],
  providers: [
    provideNativeDateAdapter(),
    provideBrnCalendarI18n({
      formatWeekdayName: (i) => ['D', 'L', 'M', 'X', 'J', 'V', 'S'][i],
      labelWeekday: (i) => DIAS[i],
      months: () => MESES,
      formatMonth: (m) => MESES[m],
      formatHeader: (m, y) => `${MESES[m]} ${y}`,
      formatYear: (y) => `${y}`,
      labelPrevious: () => 'Mes anterior',
      labelNext: () => 'Mes siguiente',
      firstDayOfWeek: () => 1,
    }),
  ],
  host: { class: 'block' },
  template: `
    <hlm-date-picker align="start" autoCloseOnSelect [date]="fecha()" [defaultFocusedDate]="$any(abreEn())" [minDate]="$any(minima())" [formatDate]="escribe" (dateChange)="pon($any($event))">
      <hlm-date-picker-trigger [buttonId]="campo()" class="w-full font-normal" [showTrigger]="false"><span class="flex items-center gap-2"><ng-icon name="lucideCalendar" />Elegir día</span></hlm-date-picker-trigger>
    </hlm-date-picker>
  `,
})
export class Fecha {
  readonly valor = model.required<string>();
  /** El id del botón, para unirlo a su etiqueta. */
  readonly campo = input.required<string>();
  /** Por dónde se abre el calendario si todavía no hay día. */
  readonly desde = input('');
  readonly min = input('');
  protected readonly fecha = computed(() => aFecha(this.valor()));
  protected readonly abreEn = computed(() => aFecha(this.desde() || this.min()));
  protected readonly minima = computed(() => aFecha(this.min()));
  protected escribe = (d: unknown) => (d as Date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  protected pon(d: Date | null): void {
    this.valor.set(d ? aIso(d) : '');
  }
}

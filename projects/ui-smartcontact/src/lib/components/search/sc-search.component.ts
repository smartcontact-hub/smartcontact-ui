import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  model,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';

import { ScIconComponent } from '@smartcontact-hub/icons';
import { createScFieldState, type ScFieldSize } from '@smartcontact-hub/components/field';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { SC_SEARCH_TRANSLATIONS } from './i18n/sc-search.translations';
import { registerScTranslations } from '@smartcontact-hub/components/internal';

/** @deprecated Usa `ScFieldSize`. Alias conservado por compatibilidad de imports. */
export type ScSearchSize = ScFieldSize;

/**
 * Smart Contact search input. Compone `<p-iconfield>` + `<p-inputicon>` +
 * `<input pInputText>` siguiendo el patrón nativo PrimeNG para inputs con
 * icon overlay decorativo (vs `<p-inputgroup>` que es para addons con border
 * merge — distinta semántica). Añade:
 *   - clear button (×) opcional que aparece cuando hay texto.
 *   - shortcut hint opcional (`⌘K`/`/`) visible cuando el campo está vacío
 *     y sin foco — pista de que existe un atajo global para enfocarlo.
 *
 * Patrón replicado en AED: list-pages (agents/groups/labels/templates/repos)
 * + pickers (agendas, plantillas dentro de agent-form). 7 consumers reales
 * que antes copiaban la chrome `.page__search-*` en 6 SCSS distintos.
 *
 * Se consume con `[(value)]` (signals). El CVA que daba soporte a
 * ngModel/Reactive Forms se retiró (DD, 2026-08-30): no lo usaba ningún
 * consumidor —los 9 de AED pasan `[(value)]`—.
 */
@Component({
  selector: 'sc-search',
  standalone: true,
  imports: [IconFieldModule, InputIconModule, InputTextModule, ScIconComponent, TranslateModule],
  templateUrl: './sc-search.component.html',
  styleUrl: './sc-search.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'sc-search',
    '[class.sc-search--sm]': "size() === 'sm'",
    '[class.sc-search--lg]': "size() === 'lg'",
    '[class.sc-search--disabled]': 'disabled()',
    '[class.sc-search--filled]': 'filled()',
    '(document:keydown)': 'onDocumentKeydown($event)',
  },
})
export class ScSearchComponent {
  constructor() {
    // Copy fijo colocado: registra solo el diccionario del componente.
    const translate = inject(TranslateService);
    registerScTranslations(translate, SC_SEARCH_TRANSLATIONS);
  }

  // ─── Chrome inputs ─────────────────────────────────────────────────
  /**
   * Talla del campo: `sm`, `md` o `lg`. Mueve alto, tipografía y espaciado a la rampa del Kit; no
   * cambia el comportamiento.
   */
  readonly size = input<ScFieldSize>('md');
  /** Texto dentro del campo mientras está vacío. No sustituye a `label`: desaparece al escribir. */
  readonly placeholder = input<string>('');
  /** Deshabilita el campo. No se puede enfocar ni editar, y no viaja en el envío del formulario. */
  readonly disabled = input(false, { transform: booleanAttribute });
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
   * El campo se lleva el foco al aparecer. Úsalo solo cuando buscar sea LA acción de la pantalla:
   * robar el foco sin motivo desorienta a quien navega con teclado.
   */
  readonly autoFocus = input(false, { transform: booleanAttribute });
  /** Background "filled" variant (bg slate-50, alineado con sc-inputtext). */
  readonly filled = input(false, { transform: booleanAttribute });

  // ─── Search-specific ───────────────────────────────────────────────
  /** Muestra el botón "×" cuando hay texto. Default true. */
  readonly showClear = input(true, { transform: booleanAttribute });
  /**
   * Pista de atajo visible cuando el campo está vacío y sin foco
   * (ej. `⌘K`, `/`). Sigue el patrón de GitHub / Linear. Cuando undefined,
   * no se renderiza.
   */
  readonly shortcutHint = input<string>();
  /** Aria-label del botón clear (i18n key resuelto por el consumer). */
  readonly clearAriaLabel = input<string | null>(null);

  // ─── Two-way value binding ─────────────────────────────────────────
  /** El texto buscado. Enlace de dos sentidos: `[(value)]`. */
  readonly value = model<string>('');

  // ─── Events ────────────────────────────────────────────────────────
  /**
   * Re-emite keydown del input para que el consumer maneje atajos (Esc, Enter, etc).
   * El nombre `keydown` conflicta con el evento DOM nativo del host por diseño —
   * el output reproduce semánticamente el evento del input interno, no del host.
   * Renombrarlo rompería 9 consumers AED (list-pages + picker-search).
   */
  // eslint-disable-next-line @angular-eslint/no-output-native
  readonly keydown = output<KeyboardEvent>();

  // ─── Derived / internal ────────────────────────────────────────────
  protected readonly searchIcon = 'search';
  protected readonly clearIcon = 'close';
  private readonly field = createScFieldState('sc-search', { inputId: this.inputId });
  protected readonly resolvedId = this.field.resolvedId;

  private readonly inputEl = viewChild<ElementRef<HTMLInputElement>>('input');

  /**
   * Con `shortcutHint="/"` la pista CUMPLE lo que promete: `/` enfoca el campo desde cualquier
   * punto de la página (convención de GitHub y Linear), salvo mientras se escribe en otro campo.
   * Antes el atajo lo cableaba (o no) cada pantalla, y seis listas enseñaban «⌘K», que en el
   * Supervisor abre la paleta de comandos y no el buscador (medido, 2026-09-14).
   */
  protected onDocumentKeydown(event: KeyboardEvent): void {
    if (this.shortcutHint() !== '/' || event.key !== '/') return;
    if (event.metaKey || event.ctrlKey || event.altKey || this.disabled()) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    this.focus();
  }

  /** Public API — permite al consumer enfocar el campo (atajos globales). */
  focus(): void {
    this.inputEl()?.nativeElement.focus();
  }

  protected onInput(event: Event): void {
    this.value.set((event.target as HTMLInputElement).value);
  }

  protected onClear(): void {
    this.value.set('');
    this.inputEl()?.nativeElement.focus();
  }

  protected onKeydown(event: KeyboardEvent): void {
    this.keydown.emit(event);
  }
}

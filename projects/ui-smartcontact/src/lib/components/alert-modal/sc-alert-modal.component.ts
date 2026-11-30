import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { DynamicDialogRef } from 'primeng/dynamicdialog';

import { ScIconComponent } from '@smartcontact-hub/icons';

import { ScButtonComponent } from '@smartcontact-hub/components/button';
import type { ScButtonAppearance, ScButtonVariant } from '@smartcontact-hub/components/core';
import {
  SC_CUSTOM_MODAL_DYNAMIC_DIALOG_DEFAULTS,
  ScCustomModalBodyDirective,
  ScCustomModalComponent,
  ScCustomModalFooterDirective,
} from '@smartcontact-hub/components/custom-modal';
import type { ScDynamicDialogConfig } from '@smartcontact-hub/components/dynamic-dialog';

export type ScAlertModalVariant = 'default' | 'info' | 'warning' | 'error';

/**
 * Extensión nuestra (DD-242). `tinted` tiñe la superficie con la variante: un error del sistema (sin micrófono, sesión
 * caducada). `plain` es el confirm centrado de antes (`sc-confirmdialog`), calcado: blanco, el icono en gris junto al
 * mensaje y sus botones. Para una decisión del usuario (borrar, descartar cambios).
 */
export type ScAlertModalSurface = 'tinted' | 'plain';

/** El icono de cada variante si no se pasa `icon`. El de error es `cancel`, el glifo del Kit (ellos usan `x_circle`). */
export const SC_ALERT_MODAL_ICONS: Record<ScAlertModalVariant, string> = {
  default: 'exclamation-triangle',
  info: 'info',
  warning: 'exclamation-triangle',
  error: 'cancel',
};

const ACTION_VARIANT: Record<ScAlertModalVariant, ScButtonVariant> = {
  default: 'primary',
  info: 'info',
  warning: 'warn',
  error: 'danger',
};

/** En blanco, los iconos del confirm de antes: el triángulo de aviso, y `info` para informar. */
const PLAIN_ICONS: Record<ScAlertModalVariant, string> = {
  default: 'exclamation-triangle',
  info: 'info',
  warning: 'exclamation-triangle',
  error: 'exclamation-triangle',
};

interface AlertButtons {
  readonly secondary: { readonly variant: ScButtonVariant; readonly appearance: ScButtonAppearance };
  readonly primary: { readonly variant: ScButtonVariant; readonly appearance: ScButtonAppearance };
}

/**
 * En blanco, la salida segura siempre gris a la izquierda y la acción siempre rellena a la derecha: borrar y descartar
 * llevan la acción roja (`acceptTone: 'danger'` del confirm de antes); informar y lo neutro, en el primario. Descartar
 * ya no pone el peso en «Seguir editando» (`emphasis: 'reject'`): el relleno cambiaba de lado entre un aviso y otro, y
 * la salida segura la protege el foco, que abre en ella (DD-242, enmienda del 2026-11-02).
 */
const PLAIN_BUTTONS: Record<ScAlertModalVariant, AlertButtons> = {
  default: {
    secondary: { variant: 'secondary', appearance: 'filled' },
    primary: { variant: 'primary', appearance: 'filled' },
  },
  info: {
    secondary: { variant: 'secondary', appearance: 'filled' },
    primary: { variant: 'primary', appearance: 'filled' },
  },
  warning: {
    secondary: { variant: 'secondary', appearance: 'filled' },
    primary: { variant: 'danger', appearance: 'filled' },
  },
  error: {
    secondary: { variant: 'secondary', appearance: 'filled' },
    primary: { variant: 'danger', appearance: 'filled' },
  },
};

let alertModalIdCounter = 0;

/**
 * Aviso o confirmación en un modal (Kit «❖ Alert modal», 15876:601; DD-241). Es el `sc-alert-modal` de
 * ui.smart-contact.com con su misma API: un `sc-custom-modal` con variante, icono, título, mensaje y acciones. Se abre
 * como lo abren ellos:
 *
 * ```ts
 * const ref = this.dynamicDialog.open(ScAlertModalComponent, {
 *   inputValues: {
 *     variant: 'error',
 *     title: '¿Eliminar el agente «Ana»?',
 *     message: 'Esta acción no se puede deshacer.',
 *     actionLabel: 'Eliminar',
 *     secondaryActionLabel: 'Cancelar',
 *     closeRequested: () => ref.close('closed'),
 *     actionRequested: () => ref.close('action'),
 *   },
 * });
 * ref.onClose.subscribe((result) => { if (result === 'action') … });
 * ```
 *
 * Variantes: `default` confirma algo neutro, `info` informa o enseña progreso, `warning` pide atención (descartar
 * cambios) y `error` destruye o bloquea (borrar, sesión caducada, sin micrófono).
 *
 * Diferencias con la suya, sin cambiar su API:
 *   - Lo que corrige `sc-custom-modal` (un solo rol, nombre y descripción reales, Escape emite `closed`).
 *   - El mensaje es la descripción del diálogo para el lector.
 *   - El foco abre en la salida segura con `warning` y `error` (el botón secundario), y en la acción con `default`
 *     e `info`: un Intro de más no borra nada (WAI-ARIA APG, «Dialog (Modal) Pattern»). El suyo abre en la X.
 *   - Mide de 320 a 480 de ancho y hasta 400 de alto; el título ocupa hasta 2 líneas y el mensaje hasta 4.
 *   - Extensión nuestra: un tercer botón a la izquierda (`tertiaryActionLabel`, «No guardar»).
 *   - Extensión nuestra: `surface` (`tinted` o `plain`) y `closeOnEscape` (DD-242).
 */
@Component({
  selector: 'sc-alert-modal',
  standalone: true,
  imports: [
    ScCustomModalComponent,
    ScCustomModalBodyDirective,
    ScCustomModalFooterDirective,
    ScButtonComponent,
    ScIconComponent,
  ],
  templateUrl: './sc-alert-modal.component.html',
  styleUrl: './sc-alert-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScAlertModalComponent {
  /** Lo que `ScDynamicDialogService` toma al abrirlo: los de la carcasa; el foco lo pone el aviso (`focusInitial`). */
  static readonly scDynamicDialogDefaults: ScDynamicDialogConfig = SC_CUSTOM_MODAL_DYNAMIC_DIALOG_DEFAULTS;

  /** Intención: decide el icono, el tono de la superficie y el del botón principal. */
  readonly variant = input<ScAlertModalVariant>('default');
  /**
   * Extensión nuestra (DD-242): `tinted` tiñe la superficie con la variante (error del sistema); `plain` es el
   * confirm centrado de antes, blanco y con el icono en gris junto al mensaje (borrar, descartar cambios).
   */
  readonly surface = input<ScAlertModalSurface>('tinted');
  /** Extensión nuestra (DD-242): con `false`, Escape no cierra el aviso (un error del sistema, SISMAC-4292). */
  readonly closeOnEscape = input(true, { transform: booleanAttribute });
  /** Título del aviso: su nombre para el lector. Hasta 2 líneas. */
  readonly title = input<string | null>(null);
  /** Texto del cuerpo. Admite HTML sencillo (`<p>`, `<ul>`, `<strong>`, enlaces), que Angular sanea. */
  readonly message = input<string | null>(null);
  /** Botón principal. Sin él no se pinta. */
  readonly actionLabel = input<string | null>(null);
  /** Botón secundario, en texto: cierra el modal. */
  readonly secondaryActionLabel = input<string | null>(null);
  /** Extensión nuestra: un tercer botón en texto, a la izquierda (`tertiaryAction`). */
  readonly tertiaryActionLabel = input<string | null>(null);
  /** Sustituye al icono de la variante. */
  readonly icon = input<string | null>(null);
  /** El icono de la variante (o el de `icon`). */
  readonly showIcon = input(true, { transform: booleanAttribute });
  /** Nombre de la X. Sin él, «Cerrar» en el idioma de la app. */
  readonly closeAriaLabel = input<string | null>(null);
  /** La X de la cabecera. */
  readonly showCloseButton = input(true, { transform: booleanAttribute });
  /** Clases extra en la superficie. */
  readonly styleClass = input('');
  /** Cómo cerrar desde fuera (X, botón secundario, Escape); con DynamicDialog, `() => ref.close('closed')`. */
  readonly closeRequested = input<(() => void) | null>(null);
  /** Qué hacer con la acción principal; con DynamicDialog, `() => ref.close('action')`. */
  readonly actionRequested = input<(() => void) | null>(null);
  /** Qué hacer con el tercer botón; con DynamicDialog, `() => ref.close('tertiary')`. */
  readonly tertiaryActionRequested = input<(() => void) | null>(null);

  /** Se descarta: X, botón secundario o Escape. No se emite tras una acción. */
  readonly closed = output<void>();
  /** Se pulsa la acción principal. */
  readonly action = output<void>();
  /** Se pulsa el tercer botón. */
  readonly tertiaryAction = output<void>();

  private readonly modal = viewChild.required(ScCustomModalComponent);
  private readonly primaryBtn = viewChild('primaryBtn', { read: ElementRef });
  private readonly secondaryBtn = viewChild('secondaryBtn', { read: ElementRef });
  private readonly tertiaryBtn = viewChild('tertiaryBtn', { read: ElementRef });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly inDialog = !!inject(DynamicDialogRef, { optional: true });
  private decided = false;

  /** Un aviso interrumpe: el diálogo se anuncia como `alertdialog`. */
  protected readonly dialogRole = 'alertdialog' as const;
  protected readonly messageId = `sc-alert-modal-message-${++alertModalIdCounter}`;
  protected readonly plain = computed(() => this.surface() === 'plain');
  protected readonly resolvedIcon = computed(() =>
    this.showIcon()
      ? (this.icon() ?? (this.plain() ? PLAIN_ICONS : SC_ALERT_MODAL_ICONS)[this.variant()])
      : null,
  );
  /** En blanco con mensaje, el icono va junto al mensaje y no en la cabecera. */
  protected readonly headerIcon = computed(() => (this.plain() && this.message() ? null : this.resolvedIcon()));
  /** Teñida: la salida en texto y la acción en el tono de la variante. Blanca: los del confirm de antes. */
  protected readonly buttons = computed<AlertButtons>(() =>
    this.plain()
      ? PLAIN_BUTTONS[this.variant()]
      : {
          secondary: { variant: 'primary', appearance: 'text' },
          primary: { variant: ACTION_VARIANT[this.variant()], appearance: 'filled' },
        },
  );
  /** La X lleva el tono de la variante en la superficie teñida; en `default` y en la blanca, el gris de siempre. */
  protected readonly closeVariant = computed<ScButtonVariant>(() =>
    this.variant() === 'default' || this.surface() === 'plain' ? 'secondary' : ACTION_VARIANT[this.variant()],
  );
  protected readonly surfaceClass = computed(() =>
    [
      'sc-alert-modal__surface',
      `sc-alert-modal__surface--${this.variant()}`,
      `sc-alert-modal__surface--${this.surface()}`,
      this.styleClass(),
    ]
      .filter(Boolean)
      .join(' '),
  );

  constructor() {
    afterNextRender(() => {
      if (this.inDialog) this.focusInitial();
    });

    // PrimeNG ata su Escape al abrir, con la configuración de quien abre: el aviso lo para antes, en la captura.
    const document = inject(DOCUMENT);
    const blockEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || this.closeOnEscape()) return;
      const dialog = this.host.nativeElement.closest('[role="alertdialog"]') ?? this.host.nativeElement;
      if (!dialog.contains(document.activeElement)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
    };
    document.addEventListener('keydown', blockEscape, true);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', blockEscape, true));
  }

  protected onClosed(): void {
    if (this.decided) return;
    this.closed.emit();
  }

  protected onSecondary(): void {
    this.modal().close();
  }

  protected onAction(): void {
    this.decided = true;
    this.action.emit();
    this.actionRequested()?.();
  }

  protected onTertiary(): void {
    this.decided = true;
    this.tertiaryAction.emit();
    this.tertiaryActionRequested()?.();
  }

  /** Con `warning` y `error`, la salida segura primero; con `default` e `info`, la acción. */
  private focusInitial(): void {
    const safeFirst = this.variant() === 'warning' || this.variant() === 'error';
    const order = safeFirst
      ? [this.secondaryBtn(), this.tertiaryBtn(), this.primaryBtn()]
      : [this.primaryBtn(), this.secondaryBtn(), this.tertiaryBtn()];
    const target =
      order.map((ref) => ref?.nativeElement.querySelector('button') as HTMLElement | null).find(Boolean) ??
      this.host.nativeElement.querySelector<HTMLElement>('.sc-custom-modal__close button');
    target?.focus();
  }
}

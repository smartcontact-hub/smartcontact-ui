import { booleanAttribute, ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import type { DialogPassThrough } from 'primeng/types/dialog';

import { ScIconComponent, SC_ICON_SIZE_LG } from '@smartcontact-hub/icons';

import { ScDialogPosition } from '../../core/types/theme-component.types';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { SC_DIALOG_TRANSLATIONS } from './i18n/sc-dialog.translations';
import { registerScTranslations } from '../../core/utils/register-translations';

let modalIdCounter = 0;

/**
 * Canonical modal shell — Smart Contact design (Kit `❖ dialog`).
 *
 * Three slots:
 *   - **header**: leading icon (optional) + title + subtitle (optional) +
 *     close X. Rendered from inputs; not projected.
 *   - **body**: free content slot (default `<ng-content>`).
 *   - **footer**: action row, projected via `<ng-content select="[modal-actions]">`.
 *
 * Wraps PrimeNG `<p-dialog showHeader=false>` for focus trap, ESC, mask and
 * animation, but renders the whole card so the visual matches el DS 1:1.
 *
 * Un solo diálogo para el lector de pantalla (DD-140): el `role="dialog"` modal es el
 * `div.p-dialog` de PrimeNG, que es el que atrapa el foco, y su nombre y su descripción son el
 * título y el subtítulo de la card (`pt` más abajo). La card no repite el rol: hasta el
 * 2026-10-01 lo hacía, y se anunciaban dos diálogos, el de fuera sin nombre.
 *
 * §4.3 (fusión Mitad B): UNA sola `sc-dialog` = la card canónica del catálogo
 * de diseño. Las props útiles del wrapper fino del catálogo de desarrollo
 * (`position`, `draggable`, `resizable`, `dismissableMask`, `modal`) se
 * absorben como passthrough sobre la card; `visible` pasa a two-way
 * (`[(visible)]`) conservando el `cancelled` semántico y la restauración de
 * foco. El caso imperativo (abrir un componente arbitrario) lo cubre
 * `ScDynamicDialogService` (`provideScDynamicDialog`), infra paralela — no un
 * segundo componente.
 *
 * Del wrapper fino del molde se OMITEN deliberadamente: `header` (lo sustituye
 * `title`/`subtitle`/`icon` de la card), `showHeader` (la card siempre fuerza
 * `showHeader=false` en el `<p-dialog>` interno y pinta su propia cabecera) y
 * `closeOnEscape` (se deriva de `closable`: ESC cierra si el diálogo es
 * descartable).
 *
 * Usage:
 *
 * ```html
 * <sc-dialog
 *   [(visible)]="open"
 *   title="¿Eliminar agente?"
 *   subtitle="Esta acción no se puede deshacer."
 *   icon="delete"
 * >
 *   <p>Body content goes here.</p>
 *   <div modal-actions>
 *     <sc-button label="Cancelar" variant="secondary" (clicked)="open.set(false)" />
 *     <sc-button label="Eliminar" variant="danger" (clicked)="confirm()" />
 *   </div>
 * </sc-dialog>
 * ```
 *
 * @deprecated Usa `sc-custom-modal`, la carcasa de modal que comparten los dos DS (la de ui.smart-contact.com), y
 * `sc-alert-modal` para avisos y confirmaciones (DD-241).
 */
@Component({
  selector: 'sc-dialog',
  standalone: true,
  imports: [DialogModule, ScIconComponent, TranslateModule],
  templateUrl: './sc-dialog.component.html',
  styleUrl: './sc-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScDialogComponent {
  /** Two-way: `[(visible)]` o `[visible]` + `(visibleChange)`. */
  readonly visible = model<boolean>(false);
  /**
   * Título del diálogo. Es obligatorio porque es su nombre accesible: un diálogo sin nombre no se
   * anuncia.
   */
  readonly title = input.required<string>();
  /** Línea secundaria bajo el título, para el contexto que no cabe en él. */
  readonly subtitle = input<string | null>(null);
  /** Icono junto al título. Decorativo: el significado tiene que estar en el texto. */
  readonly icon = input<string | null>(null);
  /** Ancho del diálogo. Acepta cualquier medida CSS. */
  readonly width = input<string>('440px');
  readonly closable = input(true);
  /** When false, the footer slot stays empty; consumers can omit `<div modal-actions>`. */
  readonly hasFooter = input(true);
  /** When true, skip the body section entirely. For confirm dialogs whose
   * description lives in the header subtitle — without this the empty body
   * still claimed its padding and rendered as a blank band. */
  readonly bodyless = input(false);
  /**
   * Cuerpo sin padding: mantiene el slot `<ng-content>` (a diferencia de
   * `bodyless`, que lo elimina) pero pone el padding canónico a 0. Para
   * contenidos que gestionan su propio padding a ras del borde del modal
   * (p.ej. una grid full-bleed). Antes esto se conseguía con un
   * `::ng-deep .sc-dialog__body { padding: 0 }` desde el consumidor, que
   * alcanzaba el interior del componente; ahora es API del DS.
   */
  readonly flushBody = input(false, { transform: booleanAttribute });
  /** aria-label del botón de cierre (resuelto por el consumidor). */
  readonly closeAriaLabel = input<string | null>(null);

  // ─── Passthrough del wrapper fino (catálogo de desarrollo) ─────────
  readonly modal = input(true, { transform: booleanAttribute });
  readonly position = input<ScDialogPosition>('center');
  readonly draggable = input(false, { transform: booleanAttribute });
  readonly resizable = input(false, { transform: booleanAttribute });
  readonly dismissableMask = input(false, { transform: booleanAttribute });

  /** Emitido en cualquier cierre (X, ESC, máscara). Alias semántico de `visible=false`. */
  readonly cancelled = output<void>();
  /** El diálogo ha terminado de abrirse, con su animación incluida. */
  readonly shown = output<void>();
  /** El diálogo ha terminado de cerrarse. Es el momento seguro para liberar lo que tuviera dentro. */
  readonly hidden = output<void>();

  protected readonly closeIcon = 'close';
  protected readonly iconSizeLg = SC_ICON_SIZE_LG;
  /** Stable ids so `aria-labelledby` / `aria-describedby` resolve correctly. */
  protected readonly id = ++modalIdCounter;
  protected readonly titleId = computed(() => `sc-dialog-${this.id}-title`);
  protected readonly subtitleId = computed(() => `sc-dialog-${this.id}-subtitle`);

  /** Nombre y descripción del `role="dialog"` de PrimeNG. Con `showHeader=false` su
   * `aria-labelledby` apunta a una cabecera que no se pinta, y `p-dialog` no tiene entrada para
   * cambiarlo: un atributo en su host se queda en el host. Por `pt.root` sí llega, y pisa al que
   * pone su plantilla (medido en Chromium, DD-140), como el `aria-label` de `p-tabs` en DD-113.
   * `null` QUITA el atributo. */
  protected readonly pt = computed<DialogPassThrough>(() => ({
    root: {
      'aria-labelledby': this.titleId(),
      'aria-describedby': this.subtitle() ? this.subtitleId() : null,
    },
  }));

  /** Element focused right before the dialog opened — focus returns here on close. */
  private triggerEl: HTMLElement | null = null;

  constructor() {
    // Copy fijo colocado: registra solo el diccionario del componente.
    const translate = inject(TranslateService);
    registerScTranslations(translate, SC_DIALOG_TRANSLATIONS);
    let wasOpen = false;
    effect(() => {
      const open = this.visible();
      // On the false→true edge, remember what had focus (the opener) before
      // PrimeNG moves focus into the dialog. Restored in onClose().
      if (open && !wasOpen) {
        this.triggerEl = (document.activeElement as HTMLElement | null) ?? null;
      }
      wasOpen = open;
    });
  }

  /** PrimeNG's own dismiss (Escape/mask close) emits visibleChange(false).
   * Bridge it to `onClose()` y sincroniza el model two-way. */
  protected onVisibleChange(open: boolean): void {
    this.visible.set(open);
    if (!open) this.onClose();
  }

  protected onShow(): void {
    this.shown.emit();
  }

  protected onClose(): void {
    this.visible.set(false);
    this.cancelled.emit();
    this.hidden.emit();
    const el = this.triggerEl;
    this.triggerEl = null;
    // Return focus to the opener so keyboard / screen-reader users don't get
    // dropped at <body>. queueMicrotask lets PrimeNG finish tearing down first.
    if (el && typeof el.focus === 'function') {
      queueMicrotask(() => el.focus());
    }
  }
}

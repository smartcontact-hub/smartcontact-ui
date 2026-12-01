import { booleanAttribute, ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { SC_ICON_SIZE_DEFAULT, ScIconComponent } from '@smartcontact-hub/icons';

import { SC_FORM_DANGER_ZONE_TRANSLATIONS } from './i18n/sc-form-danger-zone.translations';
import { ScButtonComponent } from '@smartcontact-hub/components/button';
import { registerScTranslations } from '@smartcontact-hub/components/internal';

/**
 * End-of-form section that hosts irreversible / sensitive actions
 * (delete, transfer, archive). Lives at the bottom of edit pages so the
 * destructive button is intentionally out of the primary scan path.
 *
 * Pairs with the page's existing impact-preview / confirmation dialog —
 * this component is just the visual frame and the trigger.
 *
 * i18n: la descripción la suministra el consumidor (`descriptionKey`); el
 * título y la etiqueta de acción por defecto viven en el diccionario colocado
 * `sc.formDangerZone.*` (sin claves `common.*`). Iconos vía `@smartcontact-hub/icons`.
 */
@Component({
  selector: 'sc-form-danger-zone',
  standalone: true,
  imports: [ScButtonComponent, ScIconComponent, TranslateModule],
  templateUrl: './sc-form-danger-zone.component.html',
  styleUrl: './sc-form-danger-zone.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScFormDangerZoneComponent {
  /** Clave de traducción del título de la zona. */
  readonly titleKey = input<string>('sc.formDangerZone.title');
  /**
   * Clave de traducción del texto que explica qué pasa si se pulsa. Es obligatorio a propósito: una
   * acción irreversible sin explicación no debería poder construirse.
   */
  readonly descriptionKey = input.required<string>();
  /** Clave de traducción de la etiqueta del botón. */
  readonly actionKey = input<string>('sc.formDangerZone.action');
  /** Desactiva el botón: la acción se sigue viendo, pero no se puede pulsar. */
  readonly disabled = input(false, { transform: booleanAttribute });

  /**
   * El usuario ha pulsado la acción peligrosa. **No confirma nada por sí mismo**: si hace falta
   * confirmación, la pone el consumidor.
   */
  readonly action = output<void>();

  protected readonly trashIcon = 'delete';
  protected readonly iconSizeDefault = SC_ICON_SIZE_DEFAULT;

  constructor() {
    // Copy fijo colocado: registra solo el diccionario del componente.
    const translate = inject(TranslateService);
    registerScTranslations(translate, SC_FORM_DANGER_ZONE_TRANSLATIONS);
  }
}

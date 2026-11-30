import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import type {
  ScMatrixColumn,
  ScMatrixColumnToggle,
  ScMatrixRow,
  ScMatrixToggle,
} from '@smartcontact-hub/components';
import {
  ScButtonComponent as ButtonComponent,
  ScInputTextComponent as InputTextComponent,
  ScMessageComponent as MessageComponent,
  ScMultiSelectComponent as MultiSelectComponent,
  ScOptionCardsComponent as OptionCardsComponent,
  ScPermissionMatrixComponent as PermissionMatrixComponent,
  ScSectionCardComponent as SectionCardComponent,
  ScSelectComponent as SelectComponent,
  ScSlotComponent as SlotComponent,
  ScSubsectionComponent as SubsectionComponent,
  ScToggleSwitchComponent as ToggleSwitchComponent,
} from '@smartcontact-hub/components';

import { injectLangChange } from '@core/utils/lang-change';

import {
  AVAILABLE_LANGUAGES,
  DESTINO_KEYS,
  IFRAME_MODES,
  PICKUP_TYPES,
  matrixCell,
  setMatrixCell,
  type AgentPermissions,
  type DestinoCol,
  type DestinoKey,
  type IframeMode,
  type PickupType,
} from '../../data/agents-data';
import { AgentDefaultsStore } from '../../state/agent-defaults.store';
import { sameValues, type AgentFormState, type CambioDeAgente } from '../../state/agent-form-state';

/**
 * CONFIGURACIÓN, la sección de la ficha de agente con lo de Contact Center › Agentes: los permisos, a quién llama y
 * transfiere (la matriz, DD-135) y lo que casi nunca se toca, plegado en «Avanzado».
 *
 * Es una sección de la ficha, no una pieza suelta: no guarda nada propio. Lee lo que se edita (`form`) y devuelve cada
 * cambio como función del estado (`editar`), que la ficha aplica sobre el suyo. Su obligatorio (la URL de un iframe
 * propio) lo decide la ficha, que le pasa su aviso y su ayuda, porque lo cuentan también el índice, el resumen y el
 * botón de guardar. «Caducar contraseña» pregunta y avisa desde la ficha (`caducar`, `expiraAviso`): el aviso sigue a la
 * vista al ir a otra sección y volver, como cuando esta sección era una plantilla de la ficha.
 */
@Component({
  selector: 'sc-agent-config',
  imports: [
    ButtonComponent,
    InputTextComponent,
    MessageComponent,
    MultiSelectComponent,
    OptionCardsComponent,
    PermissionMatrixComponent,
    SectionCardComponent,
    SelectComponent,
    SlotComponent,
    SubsectionComponent,
    ToggleSwitchComponent,
    TranslateModule,
  ],
  templateUrl: './agent-config.component.html',
  styleUrl: './agent-config.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgentConfigComponent {
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();
  private readonly agentDefaults = inject(AgentDefaultsStore);

  /** Lo que se edita en la ficha, entero. */
  readonly form = input.required<AgentFormState>();
  /** Se edita un agente que ya existe: solo entonces se le puede caducar la contraseña. */
  readonly editando = input(false);
  /** El aviso y la ayuda de la URL de un iframe propio, ya decididos por la ficha (DD-219). */
  readonly iframeUrlError = input<string | undefined>(undefined);
  readonly iframeUrlHint = input<string | undefined>(undefined);
  /** Lo que dice «Caducar contraseña» al hacerse, junto a su botón (DD-191). */
  readonly expiraAviso = input<string | null>(null);

  /** Cada cambio, como función del estado: la ficha hace `form.update(cambio)`. */
  readonly editar = output<CambioDeAgente>();
  /** Se dejó la URL del iframe: la ficha decide si desde ahora se dice en rojo. */
  readonly dejarUrl = output<FocusEvent>();
  /** Se pulsó «Caducar contraseña»: la ficha pregunta en un globo pegado al botón. */
  readonly caducar = output<MouseEvent>();

  protected readonly keyIcon = 'key';

  /** Lo del chat (chats simultáneos) solo sale si atiende chat; lo de las llamadas (grabarlas, a quién llama y
   *  transfiere), si atiende teléfono. Como los cuenta la ficha. */
  protected readonly attendsChat = computed(() => this.form().allowedChannels.includes('chat'));
  protected readonly attendsPhone = computed(() => this.form().allowedChannels.includes('phone'));

  /** ¿Tiene teléfono móvil? «Gestión de dispositivos» (elegir navegador o teléfono en el puesto) lo necesita. */
  protected readonly hasPhone = computed(() => !!this.form().phone.trim());

  /** El tipo de descuelgue, uno para llamadas y chats, con las tarjetas y las palabras de Contact Center › Servicio. */
  protected readonly pickupOptions = computed(() => {
    this.lang();
    return PICKUP_TYPES.map((key) => ({
      value: key,
      label: this.translate.instant(`config.aed.subpages.servicio.aviso.descuelgue_options.${key}.label`),
      description: this.translate.instant(`config.aed.subpages.servicio.aviso.descuelgue_options.${key}.desc`),
    }));
  });

  /** Qué ve en su iframe (SISMAC-4062): solo el dashboard de Agent, la URL de Contact Center o una suya. */
  protected readonly iframeModeOptions = computed(() => {
    this.lang();
    return IFRAME_MODES.map((value) => ({
      value,
      label: this.translate.instant(`agents.form.advanced.integracion.iframe_${value}`),
    }));
  });

  /** La ayuda del desplegable: qué verá con «Dashboard» y cuál es la URL con «General». Con «Personalizado» lo dice
   *  su campo. */
  protected readonly iframeModeHint = computed(() => {
    this.lang();
    const k = 'agents.form.advanced.integracion.';
    switch (this.form().iframeMode) {
      case 'dashboard':
        return this.translate.instant(k + 'iframe_dashboard_hint');
      case 'general': {
        const url = this.agentDefaults.defaults().iframeUrl.trim();
        return url ? this.translate.instant(k + 'iframe_general_hint', { url }) : this.translate.instant(k + 'iframe_general_hint_empty');
      }
      default:
        return undefined;
    }
  });

  protected onIframeModeChange(value: unknown): void {
    if (typeof value === 'string' && (IFRAME_MODES as readonly string[]).includes(value)) {
      this.updateField('iframeMode', value as IframeMode);
    }
  }

  /** Choices for the "Chats simultáneos" select inside Comportamiento. */
  protected readonly maxChatsOptions: readonly number[] = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
  ];

  protected readonly availableLanguages = AVAILABLE_LANGUAGES;

  /* Los Idiomas ACUMULAN, así que son un `sc-multiselect` como Agendas y Plantillas (DD-105). Antes eran un select que
   * se vaciaba tras cada elección más una fila de pastillas debajo. Valor `computed` por lo mismo que las plantillas: una
   * lista estable. */
  protected readonly languageValue = computed(() => [...this.form().languages]);

  protected onLanguagesChange(langs: unknown[]): void {
    if (sameValues(langs as string[], this.languageValue())) return;
    this.editar.emit((f) => ({ ...f, languages: [...(langs as string[])] }));
  }

  /**
   * Matrix layout for the calls/transfers permissions, the same one as
   * Contact Center › Agentes (DD-135). Rows are destination categories,
   * columns are llamada/transferencia. Each (row, col) maps to one or two
   * flat `AgentPermissions` keys (`matrixCell`).
   */
  protected readonly destinoKeys = DESTINO_KEYS;

  /** Filas y columnas de la matriz, ya traducidas: el DS no traduce contenido. */
  protected readonly matrixRows = computed<readonly ScMatrixRow[]>(() => {
    this.lang();
    return this.destinoKeys.map((row) => ({
      id: row,
      label: this.translate.instant('agents.form.permissions.row_' + row),
    }));
  });

  protected readonly matrixColumns = computed<readonly ScMatrixColumn[]>(() => {
    this.lang();
    return [
      {
        id: 'llamada',
        label: this.translate.instant('agents.form.permissions.col_llamada'),
      },
      {
        id: 'transferencia',
        label: this.translate.instant(
          'agents.form.permissions.col_transferencia'
        ),
      },
    ];
  });

  protected readonly matrixChecked = computed(() => {
    const permissions = this.form().permissions;
    return (rowId: string, columnId: string): boolean =>
      matrixCell(permissions, rowId as DestinoKey, columnId as DestinoCol);
  });

  protected onMatrixToggle(e: ScMatrixToggle): void {
    this.toggleMatrix(e.rowId as DestinoKey, e.columnId as DestinoCol);
  }

  protected onMatrixColumnToggle(e: ScMatrixColumnToggle): void {
    this.toggleColumnAll(e.columnId as DestinoCol, e.checked);
  }

  protected toggleMatrix(row: DestinoKey, col: DestinoCol): void {
    this.editar.emit((f) => {
      const permissions = { ...f.permissions };
      setMatrixCell(permissions, row, col, !matrixCell(f.permissions, row, col));
      return { ...f, permissions };
    });
  }

  protected toggleColumnAll(col: DestinoCol, next: boolean): void {
    this.editar.emit((f) => {
      const permissions = { ...f.permissions };
      for (const row of this.destinoKeys) {
        setMatrixCell(permissions, row, col, next);
      }
      return { ...f, permissions };
    });
  }

  protected updateField<K extends keyof AgentFormState>(
    key: K,
    value: AgentFormState[K]
  ): void {
    this.editar.emit((f) => ({ ...f, [key]: value }));
  }

  /** El tipo de descuelgue: una de las dos tarjetas. */
  protected onPickupValueChange(value: unknown): void {
    if ((PICKUP_TYPES as readonly unknown[]).includes(value)) this.updateField('pickupType', value as PickupType);
  }

  protected onRandomOrderChange(checked: boolean): void {
    this.updateField('randomOrder', checked);
  }

  /**
   * Adapter para `<sc-select>` (`number[]` options). El componente emite el
   * primitive directamente — no necesita parseo de string como el handler
   * legacy de `<select>` native.
   */
  protected onMaxChatsValueChange(value: unknown): void {
    if (typeof value === 'number' && Number.isFinite(value)) {
      this.updateField('maxChats', value);
    }
  }

  protected togglePermission(key: keyof AgentPermissions): void {
    this.editar.emit((f) => ({
      ...f,
      permissions: { ...f.permissions, [key]: !f.permissions[key] },
    }));
  }

  protected onRecordingChange(checked: boolean): void {
    this.editar.emit((f) => ({
      ...f,
      permissions: { ...f.permissions, recording: checked },
    }));
  }
}

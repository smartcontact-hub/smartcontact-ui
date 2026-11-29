import { ChangeDetectionStrategy, Component, computed, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DividerModule } from 'primeng/divider';
import { Listbox, ListboxModule } from 'primeng/listbox';
import { PopoverModule } from 'primeng/popover';
import { ToggleButtonModule } from 'primeng/togglebutton';
import { ScIconComponent } from '@smartcontact-hub/icons';

import type { RequestOrigin } from '../../data/seed';
import { plain } from '../../shared/list-page/list-filters';
import {
  DEFAULT_REQUEST_TYPE_FILTER,
  isRequestTypeActive,
  ORIGIN_LABEL,
  ORIGINS,
  type RequestTypeFilter,
} from './request-type';

/**
 * Filtro de la columna «Request type», calcado del Figma «Para desarrollo / Recorrido y reglas del filtro»
 * (2404:35544). Un disparador (campo con contador y ×) que abre un `p-popover` con:
 *   · «Clasificado por»: dos `p-togglebutton` independientes, IA y Agente, unidos por «AND»;
 *   · un `p-divider`;
 *   · «Request type»: un `p-listbox` con casillas, buscador y «seleccionar todo», con scroll.
 * Se aplica al momento, sin botón de aplicar. Cierra con Escape, clic fuera o el propio disparador.
 *
 * Reglas: sin origen no se filtra, y la lista de tipos espera a que haya uno encendido; sin tipos tampoco hay
 * filtro (cerrar el panel a medias lo devuelve al inicio); la búsqueda reduce las opciones, no los tickets, y se
 * borra al cerrar. Las opciones no llevan «Match»: afirmaba que los dos orígenes pusieron el MISMO tipo, y esa ya no
 * es la regla (`docs/cuscare-request-type-match.md`, 2026-10-06). La lógica está en `request-type.ts`.
 */
@Component({
  selector: 'app-request-type-filter',
  imports: [FormsModule, DividerModule, ListboxModule, PopoverModule, ScIconComponent, ToggleButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './request-type-filter.component.html',
  styleUrl: './request-type-filter.component.scss',
})
export class RequestTypeFilterComponent {
  readonly state = input.required<RequestTypeFilter>();
  readonly types = input.required<readonly string[]>();
  readonly stateChange = output<RequestTypeFilter>();

  /** El alto de la lista del Figma con seis filas visibles (175 px): el resto, con scroll. */
  protected readonly listHeight = 'var(--sc-spacing-12-5)';
  /** El `p-listbox` sin su marco propio (borde, fondo y sombra): el panel del popover ya es la caja. */
  protected readonly listboxTokens = { root: { borderColor: 'transparent', background: 'transparent', shadow: 'none' } };

  /**
   * El azul de «Agent» marcado en el Figma (#d5e6ff con texto #0a3ba0): la combinación de la etiqueta azul del DS. El
   * ToggleButton del DS no tiene variantes de color (solo el marcado por defecto, el de «AI»), así que esto es una
   * SOBRESCRITURA LOCAL con los tokens de la etiqueta (`--sc-cmp-tag-info-*`); no es una variante del ToggleButton ni
   * viene de sus tokens. El ToggleButton pinta el marcado como borde y fondo de color con una píldora blanca dentro; el Figma
   * pinta la píldora de color sobre fondo gris. El color es el del Figma; la composición, la del componente. Anotado en la auditoría.
   */
  protected readonly agentTokens = {
    root: {
      checkedBackground: 'var(--sc-cmp-tag-info-background)',
      checkedColor: 'var(--sc-cmp-tag-info-color)',
      checkedBorderColor: 'var(--sc-cmp-tag-info-background)',
    },
  };

  /** Popover sin caret, como los desplegables de la fila: el caret se dibuja con `gutter`, y con `0` desaparece. */
  protected readonly popoverTokens = { gutter: '0px' };

  protected readonly open = signal(false);

  /**
   * Al abrir, el foco va al buscador de la lista, como en los demás filtros de la fila. Sin origen la lista está
   * desactivada y no admite foco: va al primer origen, que es lo que toca elegir (el `p-togglebutton` es él mismo el
   * botón: su raíz lleva `role="button"` y `tabindex`).
   */
  protected onShow(): void {
    this.open.set(true);
    const target = this.state().origins.length ? '.p-listbox-filter' : '.rtf-origin';
    queueMicrotask(() => document.querySelector<HTMLElement>(`.p-popover ${target}`)?.focus());
  }
  private readonly listbox = viewChild(Listbox);

  protected readonly active = computed(() => isRequestTypeActive(this.state()));

  protected readonly originOptions = computed(() => ORIGINS.map((o) => ({ label: ORIGIN_LABEL[o], value: o })));

  /** `search` lleva el rótulo tal cual y sin tildes, para que el buscador encuentre las dos formas. */
  protected readonly typeOptions = computed(() =>
    this.types().map((t) => ({ label: t, value: t, search: `${t} ${plain(t)}` })),
  );

  protected readonly summary = computed(() => {
    const count = this.state().types.length;
    return `${count} ${count === 1 ? 'type' : 'types'}`;
  });

  protected readonly description = computed(() => {
    if (!this.active()) return 'No filter applied';
    const { origins, types } = this.state();
    const origin = `Classified by ${origins.map((o) => ORIGIN_LABEL[o]).join(' AND ')}`;
    return `${this.summary()}. ${origin}. ${types.join(', ')}`;
  });

  /**
   * Un origen sin tipos es preparación del panel, no un filtro persistente. Tampoco lo son unos tipos sin origen
   * (se apagó el último): al cerrar, los dos vuelven al inicio.
   */
  protected onClose(): void {
    this.open.set(false);
    this.listbox()?.resetFilter();
    const { origins, types } = this.state();
    if (!this.active() && (origins.length || types.length)) this.clear();
  }

  protected isOn(o: RequestOrigin): boolean {
    return this.state().origins.includes(o);
  }

  /**
   * Enciende o apaga un origen. Apagar el último conserva los tipos marcados, que dejan de filtrar hasta que vuelva
   * a haber un origen: pasar de IA a Agente apagando primero IA no pierde la selección.
   */
  protected toggleOrigin(o: RequestOrigin, on: boolean): void {
    const current = this.state().origins;
    this.stateChange.emit({ ...this.state(), origins: ORIGINS.filter((x) => (x === o ? on : current.includes(x))) });
  }

  protected onTypes(types: string[] | null): void {
    const picked = types ?? [];
    this.stateChange.emit({ ...this.state(), types: this.types().filter((t) => picked.includes(t)) });
  }

  /** La × del disparador: vuelve al inicio (ningún origen, sin tipos), sin abrir el panel. */
  protected clear(): void {
    this.stateChange.emit(DEFAULT_REQUEST_TYPE_FILTER);
  }
}

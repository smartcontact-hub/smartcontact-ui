import { Component, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { SC_ICON_RESERVADOS, SC_ICON_SET, SC_ICONS, ScIconComponent, ScIconTono } from '@smartcontact-hub/icons';
import { ScButtonComponent, ScSelectButtonComponent } from '@smartcontact-hub/components';
import { CabeceraComponent } from '../../shared/cabecera.component';

/**
 * Fundamentos → Iconos (DD-200).
 *
 * Cuándo un icono va solo, con texto o no va; qué iconos tienen un solo significado; qué icono lleva cada concepto;
 * talla (se mide la caja, no el dibujo: DD-286; cada icono viene construido para ella: DD-287), el set, color y
 * accesibilidad. Las tablas salen del paquete de iconos (`SC_ICONS`, `SC_ICON_RESERVADOS`, `SC_ICON_SET`), las mismas
 * que leen `audit:icons` e `icons:subset:check`: la doc no puede decir una cosa y el gate otra.
 */
@Component({
  selector: 'app-iconos',
  imports: [CabeceraComponent, ScButtonComponent, ScIconComponent, ScSelectButtonComponent, TranslatePipe],
  templateUrl: './iconos.component.html',
  styleUrl: './iconos.component.scss',
})
export class IconosComponent {
  protected readonly reservados = Object.entries(SC_ICON_RESERVADOS).map(([icono, r]) => ({ icono, ...r }));

  protected readonly conceptos = Object.entries(SC_ICONS).map(([clave, icono]) => ({ clave, icono }));

  /**
   * Una forma de cada familia de Material en la misma caja (DD-287): el círculo la llena, el cuadrado deja una décima,
   * la flecha más, y el ancho, que Material deja entrar en el margen, viene encogido hasta tocarla.
   */
  protected readonly cajas = ['check_circle', 'delete', 'arrow_forward', 'groups'].map((nombre) => ({
    nombre,
    ajuste: SC_ICON_SET[nombre]?.[400]?.ajuste ?? null,
  }));

  /** El set entero, al peso elegido: lo que lleva la fuente del DS y nada más (DD-287). */
  protected readonly set = Object.entries(SC_ICON_SET).map(([nombre, e]) => ({ nombre, excepcion: e }));

  protected readonly pesos = [
    { label: '400', value: 400 },
    { label: '600', value: 600 },
  ] as const;

  protected readonly peso = signal<400 | 600>(400);

  /** El encogido del icono al peso elegido, si es excepción («×0,82»); si no, nada. */
  protected ajusteDe(e: (typeof this.set)[number]['excepcion']): string | null {
    const a = e?.[this.peso()]?.ajuste;
    return a ? `×${a.toFixed(2).replace('.', ',')}` : null;
  }

  /** Cada tono con la forma que lo acompaña: el color nunca va solo. */
  protected readonly tonos: readonly { tono: ScIconTono; icono: string; clave: string }[] = [
    { tono: 'success', icono: 'check_circle', clave: 'success' },
    { tono: 'warning', icono: 'warning', clave: 'warning' },
    { tono: 'error', icono: 'error', clave: 'error' },
    { tono: 'info', icono: 'info', clave: 'info' },
  ];
}

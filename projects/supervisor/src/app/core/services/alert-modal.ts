import { computed, inject, Injectable, signal } from '@angular/core';
import {
  ScAlertModalComponent,
  ScAlertModalSurface,
  ScAlertModalVariant,
  ScDynamicDialogService,
} from '@smartcontact-hub/components';

/**
 * Cuántos avisos hay abiertos. Lo lee quien espera a que acabe un guardado que puede preguntar antes («¿Lo cambias en
 * los 3 sitios?»): mientras el aviso sigue abierto, el guardado no ha terminado.
 */
@Injectable({ providedIn: 'root' })
export class AvisosAbiertosService {
  private readonly abiertos = signal(0);
  readonly hay = computed(() => this.abiertos() > 0);

  abrir(): void {
    this.abiertos.update((n) => n + 1);
  }

  /** En la tarea siguiente al cierre: lo que la respuesta pone en marcha (empezar a guardar) ya ha arrancado. */
  cerrar(): void {
    setTimeout(() => this.abiertos.update((n) => Math.max(0, n - 1)));
  }
}

/** Lo que el Supervisor pregunta en un aviso: los inputs de `sc-alert-modal` que usa. */
export interface AlertModalRequest {
  readonly variant: ScAlertModalVariant;
  /**
   * Obligatoria, para que cada aviso lo decida (DD-242): `plain` (blanca) para lo que decide el usuario (borrar,
   * descartar, guardar antes de salir); `tinted` (teñida) solo para un error del sistema.
   */
  readonly surface: ScAlertModalSurface;
  /** Con `false`, Escape no cierra el aviso (un error del sistema, SISMAC-4292). Por defecto, sí. */
  readonly closeOnEscape?: boolean;
  readonly title: string;
  readonly message: string;
  readonly actionLabel: string;
  readonly secondaryActionLabel: string;
}

/**
 * Abre `sc-alert-modal` como lo abren los devs en ui.smart-contact.com (`ScDynamicDialogService.open` con sus
 * `inputValues`, DD-241) y resuelve `true` si se pulsa la acción; la X, «Cancelar» y Escape resuelven `false`. Es el
 * único sitio del Supervisor que lo abre: borrar va con `error`, descartar cambios con `warning` y avisar al guardar con
 * `info`, los tres con la superficie blanca (`plain`, DD-242): el tinte es para los errores del sistema. Se llama en el
 * contexto de inyección.
 */
export function injectAlertModal(): (request: AlertModalRequest) => Promise<boolean> {
  const dynamicDialog = inject(ScDynamicDialogService);
  const avisos = inject(AvisosAbiertosService);
  return (request) =>
    new Promise<boolean>((resolve) => {
      avisos.abrir();
      const ref = dynamicDialog.open<ScAlertModalComponent, unknown, Record<string, unknown>, 'action' | 'closed'>(
        ScAlertModalComponent,
        {
          inputValues: {
            ...request,
            closeRequested: () => ref.close('closed'),
            actionRequested: () => ref.close('action'),
          },
        },
      );
      ref.onClose.subscribe((result) => {
        resolve(result === 'action');
        avisos.cerrar();
      });
    });
}

/** Un aviso con un tercer botón a la izquierda (`tertiaryActionLabel` del DS), p. ej. «Guardar como copia» al guardar algo en uso. */
export interface AlertModalConTerceroRequest extends AlertModalRequest {
  readonly tertiaryActionLabel: string;
}

/**
 * Como `injectAlertModal`, con un tercer botón: resuelve `'action'`, `'tertiary'` o `'closed'` (la X, «Cancelar» y Escape).
 * Se llama en el contexto de inyección.
 */
export function injectAlertModalConTercero(): (request: AlertModalConTerceroRequest) => Promise<'action' | 'tertiary' | 'closed'> {
  const dynamicDialog = inject(ScDynamicDialogService);
  const avisos = inject(AvisosAbiertosService);
  return (request) =>
    new Promise((resolve) => {
      avisos.abrir();
      const ref = dynamicDialog.open<ScAlertModalComponent, unknown, Record<string, unknown>, 'action' | 'tertiary' | 'closed'>(
        ScAlertModalComponent,
        {
          inputValues: {
            ...request,
            closeRequested: () => ref.close('closed'),
            actionRequested: () => ref.close('action'),
            tertiaryActionRequested: () => ref.close('tertiary'),
          },
        },
      );
      ref.onClose.subscribe((result) => {
        resolve(result === 'action' || result === 'tertiary' ? result : 'closed');
        avisos.cerrar();
      });
    });
}

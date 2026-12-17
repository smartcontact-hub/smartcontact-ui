import { inject, Signal } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

import { DiscardDialogService } from '@core/services/discard-dialog.service';

/**
 * Components that opt into the form-dirty guard expose a `formDirty` signal.
 * The guard reads it; if dirty, it asks before leaving: «Guardar y salir», «Seguir editando» o «Salir sin guardar»
 * (`DiscardDialogService.alSalir`), and resolves based on the user's choice.
 */
export interface DirtyAware {
  readonly formDirty: Signal<boolean>;
}

export const formDirtyGuard: CanDeactivateFn<DirtyAware> = (component, _ruta, _estado, siguiente) => {
  if (!component.formDirty()) return true;
  return inject(DiscardDialogService).alSalir(siguiente?.url ?? null);
};

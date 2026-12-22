import { createRepoStore } from '@core/services/local-store.factory';

import type { ServicioVui } from './vui.model';
import { SERVICIOS_VUI_SEMILLA } from './vui.semilla';

/* Los servicios del Diseñador VUI con su flujo, guardados en el navegador como los repositorios: lo que se guarda en un
 * nodo sigue ahí al volver, y Repositorios › Horarios lo lee para decir qué nodos usan cada horario. */
export const ServiciosVuiStore = createRepoStore<ServicioVui>('ServiciosVuiStore', {
  storageKey: 'sc-vui-servicios',
  versionKey: 'sc-vui-servicios-v',
  // 2: los flujos de producción, con su detalle por pestaña y la centralita (DD-305).
  currentVersion: 2,
  defaults: SERVICIOS_VUI_SEMILLA,
});

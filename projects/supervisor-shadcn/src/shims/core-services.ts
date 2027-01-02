/**
 * Lo único que los almacenes de datos del Supervisor piden al barril `@core/services`. El barril de verdad arrastra
 * el sistema de diseño y PrimeNG, y esta versión no lleva ninguno de los dos.
 */
export { createLocalStore, createRepoStore } from '../../../supervisor/src/app/core/services/local-store.factory';
export type { LocalStore, LocalStoreConfig } from '../../../supervisor/src/app/core/services/local-store.factory';

/*
 * Public API Surface of @smartcontact-hub/components
 *
 * Preset (capa 6) + frontera de setup `provideSmartContactUi()` + los wrappers
 * `sc-*` (port Mitad B completo). Referencia: ../README.md y ../../AGENTS.md.
 *
 * Un trozo por línea y SOLO `export *` (DD-266): esta raíz no lleva código ni `export { x } from`. Con una sola
 * línea así el bundler la da por usada desde el arranque y mete todos los trozos en la carga inicial de la app.
 * `internal` no se reexporta: es lo que se comparten los componentes sin ser API.
 */
export * from '@smartcontact-hub/components/core';
export * from '@smartcontact-hub/components/button';
export * from '@smartcontact-hub/components/badge';
export * from '@smartcontact-hub/components/breadcrumb';
export * from '@smartcontact-hub/components/card';
export * from '@smartcontact-hub/components/chip';
export * from '@smartcontact-hub/components/tag';
export * from '@smartcontact-hub/components/message';
export * from '@smartcontact-hub/components/option-card';
export * from '@smartcontact-hub/components/panel';
export * from '@smartcontact-hub/components/skeleton';
export * from '@smartcontact-hub/components/textarea';
export * from '@smartcontact-hub/components/drawer';
export * from '@smartcontact-hub/components/progressbar';
export * from '@smartcontact-hub/components/progressspinner';
export * from '@smartcontact-hub/components/gauge';
export * from '@smartcontact-hub/components/radiobutton';
export * from '@smartcontact-hub/components/avatar';
export * from '@smartcontact-hub/components/toast';
export * from '@smartcontact-hub/components/divider';
export * from '@smartcontact-hub/components/inputgroup';
export * from '@smartcontact-hub/components/search';
export * from '@smartcontact-hub/components/datepicker';
export * from '@smartcontact-hub/components/inputnumber';
export * from '@smartcontact-hub/components/multiselect';
export * from '@smartcontact-hub/components/group-popover';
export * from '@smartcontact-hub/components/column-selector';
export * from '@smartcontact-hub/components/confirmdialog';
// Solo el tipo: es el que nombran los alias `@deprecated` de tamaño (`ScInputSize`…); las factorías de ese fichero son internas.
export type { ScFieldSize } from '@smartcontact-hub/components/field';
export * from '@smartcontact-hub/components/inputtext';
export * from '@smartcontact-hub/components/password';
export * from '@smartcontact-hub/components/select';
export * from '@smartcontact-hub/components/fileupload';
export * from '@smartcontact-hub/components/inputtags';
export * from '@smartcontact-hub/components/tabs';
export * from '@smartcontact-hub/components/icon-tile';
export * from '@smartcontact-hub/components/step-marker';
export * from '@smartcontact-hub/components/fact-row';
export * from '@smartcontact-hub/components/selectbutton';
export * from '@smartcontact-hub/components/toggleswitch';
export * from '@smartcontact-hub/components/dialog';
export * from '@smartcontact-hub/components/dynamic-dialog';
export * from '@smartcontact-hub/components/custom-modal';
export * from '@smartcontact-hub/components/alert-modal';
export * from '@smartcontact-hub/components/checkbox';
export * from '@smartcontact-hub/components/empty-state';
export * from '@smartcontact-hub/components/form-section-nav';
export * from '@smartcontact-hub/components/bulk-edit-menu';
export * from '@smartcontact-hub/components/bulk-action-bar';
export * from '@smartcontact-hub/components/form-danger-zone';
export * from '@smartcontact-hub/components/sticky-form-header';
export * from '@smartcontact-hub/components/impact-preview-dialog';
export * from '@smartcontact-hub/components/delete-entity-dialog';
export * from '@smartcontact-hub/components/color-dot-picker';
export * from '@smartcontact-hub/components/photo-upload';
export * from '@smartcontact-hub/components/command-palette';
export * from '@smartcontact-hub/components/keyboard-shortcuts';
export * from '@smartcontact-hub/components/inline-rename-cell';
export * from '@smartcontact-hub/components/datatable';
export * from '@smartcontact-hub/components/permission-matrix';
export * from '@smartcontact-hub/components/bulk-transcription-modal';
export * from '@smartcontact-hub/components/section-card';
export * from '@smartcontact-hub/components/subsection';
export * from '@smartcontact-hub/components/slot';
export * from '@smartcontact-hub/components/config';
export * from '@smartcontact-hub/components/theme';

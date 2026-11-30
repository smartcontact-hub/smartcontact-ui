/*
 * Lo que se comparten los componentes del DS sin ser API pública (DD-266): la raíz del paquete no lo reexporta.
 * Va en su propio trozo porque un componente solo puede usar lo de otro trozo por su nombre, y si viviera en `core`
 * la raíz (`export *` de `core`) lo haría público.
 */
export * from './register-translations';
export * from './sc-component-icon-resolver';
export * from './sc-select.translations';

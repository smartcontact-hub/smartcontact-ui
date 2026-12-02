/**
 * Las fichas del asistente que no son de un componente (Fundamentos y la guía «Instalar»): dónde vive su página para
 * personas, y que no tienen stories. Fuera de `/components` o sin stories, un `?historia=` que escriba el modelo no
 * lleva a nada: el panel lo quita del enlace y no monta su ejemplo vivo (el 2026-12-02 el asistente enlazó
 * `#/components/instalar?historia=4`).
 *
 * Vive aquí, en JavaScript, para que `scripts/__tests__/docs-ia.test.mjs` compruebe que la lista son justo las fichas
 * que `scripts/docs-ia.mjs` escribe fuera de los componentes: una ficha nueva de Fundamentos sin su fila, en rojo.
 */
export const RUTA_DE_FICHA = Object.freeze({
  instalar: '/components/instalar',
  tokens: '/fundamentos/color',
  patrones: '/fundamentos/patrones',
  iconos: '/fundamentos/iconos',
});

/** La página para personas de una ficha. */
export function rutaDeFicha(ficha) {
  return RUTA_DE_FICHA[ficha] ?? `/components/${ficha}`;
}

/** Si una ficha tiene stories que enseñar: las de los componentes, sí; las de Fundamentos e «Instalar», no. */
export function tieneHistorias(ficha) {
  return !Object.hasOwn(RUTA_DE_FICHA, ficha);
}

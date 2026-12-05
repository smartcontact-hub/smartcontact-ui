/**
 * CÓMO SE LLAMA EN LA LIBRERÍA DE DESARROLLO CADA PIEZA DEL DS QUE NO ES UN PRIMENG DIRECTO.
 *
 * Desarrollo monta con PrimeNG y el tema `smartcontact-tema` (DD-93), medido en ui.smart-contact.com: sus pantallas pintan
 * `.p-button`, `.p-tag`, `.p-select`… con nuestras variables. Así que de casi todas las piezas basta con decir qué PrimeNG
 * llevan dentro y con qué propiedades, y eso sale solo del contrato generado (`_component-api.json`, `primengPrincipal`).
 *
 * Aquí va lo que el contrato no puede decir:
 *   · las piezas que desarrollo ya tiene con el mismo nombre y la misma API (los modales, DD-241);
 *   · las que no llevan PrimeNG dentro: cómo se monta con su librería, en palabras de quien no ve este repo.
 *
 * `nombre` es como se las nombra en la entrega (del Kit, de PrimeNG o de su librería, nunca un nombre de este repo:
 * AGENTS.md §«Voz del código»). `como` es una frase para quien la monta. Una pieza nueva sin equivalencia hace fallar
 * `scripts/entrega.mjs`: no hay entrega con una pieza que desarrollo no sabe cómo se llama.
 */
export default {
  'sc-alert-modal': {
    nombre: 'sc-alert-modal (el vuestro)',
    como: 'Vuestro sc-alert-modal, abierto con ScDynamicDialogService. Mismo nombre, mismas entradas y mismas variantes.',
  },
  'sc-custom-modal': {
    nombre: 'sc-custom-modal (el vuestro)',
    como: 'Vuestro sc-custom-modal, abierto con ScDynamicDialogService. Mismo nombre y mismas entradas.',
  },
  'sc-section-card': {
    nombre: 'Section card (Kit)',
    como: 'Una caja de sección con su título arriba a la izquierda, un dato opcional a la derecha y el contenido debajo. No es un componente de PrimeNG: se monta con un contenedor y las medidas de su zona en esta hoja.',
  },
  'sc-inline-rename-cell': {
    nombre: 'Renombrar en el sitio',
    como: 'El texto se cambia por un InputText pequeño al pulsarlo, con ✓ (Intro guarda) y × (Esc vuelve a lo de antes). Salir del campo se queda con lo escrito.',
  },
  'sc-checkbox': {
    nombre: 'Checkbox (PrimeNG)',
    como: 'El Checkbox de PrimeNG (binary), con su texto al lado como etiqueta. Si la casilla representa un grupo que está marcado a medias (p. ej. «De lunes a viernes» con solo algunos días), indeterminate: el primer clic la vacía y el siguiente la marca entera.',
  },
  'sc-channel-icon': {
    nombre: 'Icono de canal',
    como: 'El icono del canal (WhatsApp, Web Chat…) de Smart Contact Icons, en el color de su marca.',
  },
};

/**
 * Fuente ÚNICA de las EXCEPCIONES del color de componente (export DTCG → --sc-cmp-*).
 *
 * El generador `token-gen-cmp-color.mjs` ESPEJA por defecto TODO el color de cada
 * componente (`aura/component/light|dark`) a `--sc-cmp-<componente>-<parte>`. Aquí
 * viven solo las DIVERGENCIAS conscientes — slots cuyo valor en código está afinado a
 * mano y NO debe seguir al export (frosted dark, blanco/negro translúcido afinado,
 * secondary/contrast que dependen del surface navy…). El generador NO los escribe; el
 * chivato §7 los vigila (si el export cambia un slot divergente, avisa para re-decidir).
 *
 * Esto materializa el trade-off "marca vs Kit": por defecto `mirror` (el export manda,
 * la marca se cura EN Figma); las pocas filas de aquí son `brand` (se preservan a mano).
 *
 * Formato de EXCLUDE: clave `"<mode>:<path>"` (p.ej. `"dark:toast.info.background"`) o
 * solo `"<path>"` para excluir el slot en AMBOS modos.
 */

/** Slots que NO se generan (divergencia de marca / afinado a mano). Se siembra vacío;
 *  se añade una fila cuando una reconciliación export↔código decide preservar el valor. */
export const EXCLUDE = new Set([
  // Retiradas el 2026-10-17, porque el export de ese día trajo el Kit al valor que ya pintaba el código
  // (`docs/figma-pendiente.md` §8, §12 y §19): `outlined.secondary` (slate-600), el `danger` sólido
  // (red-600 · 700 · 800), el `danger` de texto (red-600) y la opción no elegida de SelectButton
  // (slate-700, hover slate-900). Ahora las escribe el generador. Ver customs-catalog §1.8 y §1.10.
  //
  // ── etiqueta del botón `secondary` de TEXTO (light) · 2026-10-05 (DD-169) ──────────
  //    El Kit da slate-500 = 2.95:1 sobre blanco — el mismo valor que tenía `outlined.secondary`,
  //    porque es el MISMO color en otra `appearance`. Es el «Añadir alternativa (O)» del
  //    constructor de reglas, un control de flujo, no un adorno; `outlined` y `text` son filas
  //    DISTINTAS del export (`button.outlined.secondary.color` / `button.text.secondary.color`),
  //    y el Kit solo subió la primera. slate-600 (4.52), fuera de la zona `@sc-gen`, valor a mano
  //    en `04-component.css`. Se borra cuando el Kit suba `button.text.secondary.color`. Ver
  //    customs-catalog §1.11.
  'light:button.text.secondary.color',
  // ── dos textos del Supervisor bajo AA · 2026-11-29 (DD-265) ──────────────────────
  //    Mismo criterio que DD-128 y DD-169 (AA por delante de la jerarquía, decisión de producto
  //    del 2026-07-19): sube UN escalón el color del texto y nada más; fondos, bordes y estados
  //    siguen al Kit. Medido con axe en sc-docs:
  //    · etiqueta del botón `secondary` sólido: slate-600 sobre slate-100 = 3.92 → slate-700 (6.40).
  //      Es el «Cancelar» de los avisos y diálogos y el «Aplicar» de la edición en lote.
  //    · texto del message `success`: green-600 = 3.30 sobre blanco (simple/outlined) y 3.16 sobre su
  //      fondo (relleno) → green-700 (5.02 · 4.80).
  //    Valores a mano fuera de la zona `@sc-gen`. Se borran cuando el Kit suba estos slots. Ver
  //    customs-catalog §1.12.
  'light:button.secondary.color',
  'light:message.success.color',
  'light:message.success.simple.color',
  'light:message.success.outlined.color',
  // ── success text (dark): antes la DS curaba su green-950 de marca y aquí no se espejaba.
  //    Desde el 2026-09-14 green-950 sale del export (DD-83), así que el valor ya es el mismo;
  //    las filas se quedan excluidas para no cambiar dos cosas a la vez. Se pueden quitar.
  'dark:badge.success.color',
  'dark:button.success.color',
  'dark:button.success.hover.color',
  'dark:button.success.active.color',
  // ── info translúcido (dark): el export hardcodea Tailwind sky (#0ea5e9/#38bdf8) que NO está
  //    en la paleta de marca (su `sky` es un azul de marca). Fuera de paleta → decisión de DS
  //    (¿añadir esa variante, o remapear info a sky?). El chivato §7 lo recordará.
  'dark:tag.info.background',
  'dark:button.outlined.info.hover.background',
  'dark:button.outlined.info.active.background',
  'dark:button.text.info.hover.background',
  'dark:button.text.info.active.background',
  /* Mismos dos, encontrados al reproducir por qué tokens-sync llevaba fallando
   * desde el 22 de junio. NO era staleness ni "drift en capas curadas" como
   * decía el hand-off: el export trae `#0369a15c` (Tailwind sky-700 + alfa) en
   * el borde de info en OSCURO, mientras en claro sí usa la referencia
   * `{sky.200}`. Sin primitiva de marca que case → el gate cuenta 2 y aborta.
   * Es exactamente el caso de arriba, en dos slots que no estaban en la lista. */
  'dark:message.info.border.color',
  'dark:toast.info.border.color',
  // ── fondo del toast de info (dark) · 2026-09-14 ─────────────────────────────────
  //    El export trae sky-50 al 16 % (PrimeOne dibuja blue-50): un velo claro sobre el oscuro.
  //    Aura en código pinta el toast de info IGUAL que el message de info (el azul medio al
  //    16 %). Manda Aura en código: en 07-dark es un alias de `--sc-cmp-message-info-background`.
  'dark:toast.info.background',

  // ── warn: YA NO SE EXCLUYE (2026-08-24) ──────────────────────────────────────
  //    Aquí vivían ~30 slots de warn apartados de la generación por una sola razón:
  //    `base.ts` remapeaba `orange`/`yellow` → amber, porque el warn de marca era el
  //    amber #f59e0b, más cálido que el yellow #eab308 del Kit.
  //
  //    El sync del Theme Designer del 24-ago trajo el Kit a yellow y se decidió
  //    seguirlo, así que la divergencia se RETIRÓ (`customs-catalog` §1.3) y con ella
  //    su motivo para estar fuera. El warn vuelve a espejar el export entero.
  //
  //    Y no era gratis tenerlo a mano: al generarse del Kit, los valores que entran son
  //    los suyos —`{yellow.700}` para el texto y el fondo sólido—, que es justamente el
  //    paso que CUMPLE AA. Los que había a mano no: el badge warn medía 1.92:1 con su
  //    texto blanco y nadie lo veía porque ninguna red miraba las severidades.
  // ── dark contrast/secondary → surface de MARCA (gris frío SC), NO zinc (toast/message).
  //    El preset usa `{surface.*}` y `base.ts` mapea surface→gray (gris navy de marca); el
  //    Kit, en dark, usa zinc neutro. Espejarlos forkearía el sistema de surface (un zinc
  //    suelto solo en toast/message). Se preservan: toast/message secondary/contrast siguen
  //    el surface general de la app. (Sus slots LITERALES blanco/azul SÍ se generan — no-op.)
  'dark:toast.contrast.color',
  'dark:toast.contrast.border.color',
  'dark:toast.contrast.close.button.focus.ring.color',
  'dark:toast.contrast.close.button.hover.background',
  'dark:toast.contrast.detail.color',
  'dark:toast.secondary.color',
  'dark:toast.secondary.background',
  'dark:toast.secondary.border.color',
  'dark:toast.secondary.close.button.focus.ring.color',
  'dark:toast.secondary.close.button.hover.background',
  'dark:message.contrast.color',
  'dark:message.contrast.border.color',
  'dark:message.contrast.close.button.focus.ring.color',
  'dark:message.contrast.close.button.hover.background',
  'dark:message.secondary.color',
  'dark:message.secondary.simple.color',
  'dark:message.secondary.outlined.color',
  'dark:message.secondary.outlined.border.color',
  'dark:message.secondary.background',
  'dark:message.secondary.border.color',
  'dark:message.secondary.close.button.focus.ring.color',
  'dark:message.secondary.close.button.hover.background',

  // ══ RESTO DE COMPONENTES (rewire Fase 1.1, tanda 2) — ya solo 1 familia de marca ══
  //    Las refs SEMÁNTICAS ({primary/text/form/content}.*) ya las salta isSemanticRef (regla,
  //    no lista). Aquí solo quedan las 2 divergencias de MARCA que el Kit no puede inferir:
  //    · superficie oscura = gris SC (base.ts surface→gray) en vez de zinc del Kit → W5.
  //    (la de warn se retiró el 2026-08-24 — ver la nota de arriba.)
  //    Divergencias de marca excluidas a mano de la generación (no se repuntan).
  'dark:autocomplete.chip.focus.background',
  'dark:autocomplete.dropdown.color',
  'dark:autocomplete.dropdown.background',
  'dark:autocomplete.dropdown.hover.color',
  'dark:autocomplete.dropdown.active.color',
  'dark:autocomplete.dropdown.hover.background',
  'dark:autocomplete.dropdown.active.background',
  'dark:badge.contrast.color',
  'dark:badge.secondary.color',
  'dark:badge.secondary.background',
  'dark:button.text.plain.hover.background',
  'dark:button.text.plain.active.background',
  'dark:button.text.contrast.hover.background',
  'dark:button.text.contrast.active.background',
  'dark:button.text.secondary.color',
  'dark:button.text.secondary.hover.background',
  'dark:button.text.secondary.active.background',
  'dark:button.outlined.plain.border.color',
  'dark:button.outlined.plain.hover.background',
  'dark:button.outlined.plain.active.background',
  'dark:button.outlined.contrast.border.color',
  'dark:button.outlined.contrast.hover.background',
  'dark:button.outlined.contrast.active.background',
  'dark:button.outlined.secondary.color',
  'dark:button.outlined.secondary.border.color',
  'dark:carousel.indicator.background',
  'dark:carousel.indicator.hover.background',
  'dark:datatable.row.striped.background',
  'dark:datepicker.today.background',
  'dark:datepicker.dropdown.color',
  'dark:datepicker.dropdown.background',
  'dark:datepicker.dropdown.hover.color',
  'dark:datepicker.dropdown.active.color',
  'dark:datepicker.dropdown.hover.background',
  'dark:datepicker.dropdown.active.background',
  'dark:galleria.indicator.button.background',
  'dark:galleria.indicator.button.hover.background',
  'dark:galleria.thumbnail.nav.button.color',
  'dark:galleria.thumbnail.nav.button.hover.background',
  'dark:inputnumber.button.color',
  'dark:inputnumber.button.hover.color',
  'dark:inputnumber.button.active.color',
  'dark:inputnumber.button.hover.background',
  'dark:inputnumber.button.active.background',
  'dark:listbox.option.striped.background',
  'dark:scrollpanel.bar.background',
  'dark:slider.handle.content.background',
  'dark:tag.contrast.color',
  'dark:tag.secondary.color',
  'dark:tag.secondary.background',
  'dark:togglebutton.icon.color',
  'dark:togglebutton.icon.hover.color',
  'dark:togglebutton.content.checked.background',
  'dark:toggleswitch.handle.color',
  'dark:toggleswitch.handle.background',
  'dark:toggleswitch.handle.hover.color',
  'dark:toggleswitch.handle.hover.background',
  'dark:toggleswitch.handle.checked.background',
  'dark:toggleswitch.handle.disabled.background',
  'dark:toggleswitch.handle.checked.hover.background',
]);

/**
 * SKIP por REGLA (sostenible, no hace falta listar slot a slot): si el VALOR del Kit es una
 * referencia a un namespace SEMÁNTICO (`{primary.*}`, `{text.*}`, `{form.*}`, `{content.*}`),
 * ese slot NO es color de componente — es el componente consumiendo el TEMA. Debe quedarse
 * como ref semántica en el preset (así un cambio de marca/tema lo arrastra), no congelarse en
 * una primitiva del Kit. El color de componente solo emite severidades FIJAS (info/success/
 * warn/error + sus familias primitivas) y literales. `surface` NO entra aquí a propósito:
 * tiene una divergencia de marca VIVA (dark gris SC vs zinc del Kit) que se cura por EXCLUDE
 * hasta decidir el W5; su dark va a EXCLUDE y su light (no-op) se repunta como el resto.
 */
export const isSemanticRef = (value) =>
  typeof value === 'string' && /^\{(primary|text|form|content)\./.test(value);

/**
 * ¿Se genera este slot? No si su valor es una ref semántica (regla de arriba), si está en
 * EXCLUDE (divergencia de marca), o si es ruido del plugin: el namespace `*.figma.*` son
 * hints internos del Theme Designer (sombras raised simuladas como fondo, contenedores de
 * figma…), NO tokens que el tema PrimeNG consuma.
 */
export const isExcluded = (mode, path, value) =>
  isSemanticRef(value) || /(^|\.)figma\./.test(path) || EXCLUDE.has(`${mode}:${path}`) || EXCLUDE.has(path);

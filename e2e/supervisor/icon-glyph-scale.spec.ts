import { expect, test } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * CADA ICONO PINTA DENTRO DE SU CAJA, NADIE LO RETOCA Y NINGUNO PISA SU TEXTO (DD-287, antes DD-104).
 *
 * La caja de un icono es su `font-size` (DD-286), y la fuente del DS trae cada glifo ajustado a ella desde el molde
 * (`npm run icons:subset`): la zona útil de Material la llena y lo que Material deja entrar en su margen viene encogido
 * y con el trazo igualado. Hasta DD-287 la calibración era una regla de CSS (`scale: calc(24 / 18)`) que agrandaba
 * todos los glifos por igual y sacaba de la caja a 169 de 286. El gate estático (`icons:subset:check`) mide la fuente
 * y las hojas de estilo; este spec mide lo que PINTA la página, en las pantallas con más iconos:
 *
 *  1. **Un icono retocado.** Un `scale` o un `transform` que escala, COMPUTADOS (no la regla escrita): el dibujo ya
 *     viene en su caja y cualquier ajuste lo saca.
 *  2. **Un icono fuera de su caja.** La tinta, medida con `measureText` sobre la fuente real y el peso que pinta, dentro
 *     de la caja con medio píxel de antialias.
 *  3. **Un icono que roza su texto.** Un tamaño fijado a ojo (`[size]="20"` junto a una etiqueta de 14) se come el
 *     hueco. El umbral de 2px sale del barrido del 2026-09-14: el hueco legítimo más estrecho era 2,9 y el roto, 1,9.
 *  4. **Un icono que se pinta como palabra** (DD-264). La fuente lleva solo los iconos que nombra el código; uno que no
 *     esté sale escrito («pets» en vez de la huella). Un glifo mide un carácter de ancho (`measureText` = su
 *     font-size); la palabra, uno por letra. Cubre el icono que se elige por dato al pintar la pantalla.
 */

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

/** Hueco mínimo entre la tinta del icono y el texto de su misma línea. */
const HUECO_MINIMO = 2;
/** El antialias de un borde: lo que la tinta puede asomar de su caja sin salirse. */
const ANTIALIAS = 0.5;

/* Las pantallas con más iconos de cada familia: listas, fichas, AED y Conversaciones. */
const RUTAS = [
  'conversaciones',
  'conversaciones/reglas/nueva',
  'config/aed/servicio',
  'config/sistema',
  'admin/usuarios',
  'admin/usuarios/crear',
  'admin/grupos/editar/1',
  'admin/agentes',
  'admin/agentes/editar/1',
  'admin/labels',
  'admin/plantillas',
  'admin/repositorios',
  // El editor de una agenda (DD-163): los iconos de sus secciones, de «Nuevo contacto» y del menú de fila.
  'admin/agendas/editar/1',
  // El editor de un horario (DD-251, DD-252): sus secciones, la papelera de las franjas y el menú de fila de sus tablas.
  'admin/horarios/editar/9',
];

type Hallazgos = { medidos: number; retocados: string[]; fuera: string[]; rozan: string[]; palabras: string[] };

for (const ruta of RUTAS) {
  test(`iconos en su caja, sin retocar y sin rozar su texto · /${ruta}`, async ({ page }) => {
    await goto(page, ruta);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);

    const h = await page.evaluate(
      ({ huecoMinimo, antialias }): Hallazgos => {
        const FUENTE = '"Material Symbols Outlined Variable"';
        /* Que haya cargado la cara que pinta la página. */
        const cargada = [...document.fonts].some((f) => f.family.replace(/"/g, '') === FUENTE.replace(/"/g, '') && f.status === 'loaded');
        if (!cargada) {
          throw new Error('La fuente de iconos no ha cargado: measureText mediría la de reserva.');
        }
        const ctx = document.createElement('canvas').getContext('2d')!;
        const ruta = (el: Element): string => {
          const partes: string[] = [];
          for (let e: Element | null = el, i = 0; e && i < 3; e = e.parentElement, i++) {
            partes.unshift(e.tagName.toLowerCase() + (e.classList[0] ? `.${e.classList[0]}` : ''));
          }
          return partes.join(' > ');
        };
        const out: Hallazgos = { medidos: 0, retocados: [], fuera: [], rozan: [], palabras: [] };

        document.querySelectorAll('.sc-icon, .sc-icon-font').forEach((el) => {
          const pseudo = el.classList.contains('sc-icon-font') ? '::before' : null;
          const cs = getComputedStyle(el, pseudo);
          if (!cs.fontFamily.includes('Material Symbols')) return;
          const glifo = pseudo ? cs.content.replace(/^"|"$/g, '') : (el.textContent ?? '').trim();
          const caja = el.getBoundingClientRect();
          if (!glifo || glifo === 'none' || !caja.width || !el.checkVisibility()) return;
          out.medidos++;

          /* Girar (el spinner) no cambia el tamaño; escalar sí: el determinante de la transformación dice cuál. */
          const t = cs.transform === 'none' ? null : new DOMMatrix(cs.transform);
          if (cs.scale !== 'none' || (t && Math.abs(t.a * t.d - t.b * t.c - 1) > 0.01)) {
            out.retocados.push(`${ruta(el)} "${glifo}" scale=${cs.scale} transform=${cs.transform}`);
            return;
          }

          ctx.font = `${cs.fontWeight} ${cs.fontSize} ${FUENTE}`;
          const m = ctx.measureText(glifo);
          const talla = parseFloat(cs.fontSize);
          /* Un glifo ocupa un carácter: 1em. Una ligadura que la fuente no tiene, una letra por carácter. */
          if (Math.abs(m.width - talla) > 0.5) {
            out.palabras.push(`${ruta(el)} "${glifo}" mide ${m.width.toFixed(1)} a ${cs.fontSize}`);
            return;
          }
          /* La tinta respecto al eme: de 0 a la talla en horizontal, y de la línea base (el pie de la caja, con
           * `line-height: 1`) a la talla en vertical. */
          const asoma = Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight - talla, m.actualBoundingBoxAscent - talla, m.actualBoundingBoxDescent);
          if (asoma > antialias) {
            out.fuera.push(`${ruta(el)} "${glifo}" a ${cs.fontSize} ${cs.fontWeight}: asoma ${asoma.toFixed(2)}px de su caja`);
          }
          const tinta = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
          const cx = caja.x + caja.width / 2;
          const cy = caja.y + caja.height / 2;

          /* El texto de su línea, dentro del control que lo contiene (o 4 niveles). */
          let cont: Element = el;
          for (let i = 0; i < 4 && cont.parentElement; i++) {
            cont = cont.parentElement;
            if (cont.matches('a, button, li, tr, td, th, label, [role="menuitem"], [role="option"], [role="tab"]')) break;
          }
          const paseo = document.createTreeWalker(cont, NodeFilter.SHOW_TEXT);
          for (let t = paseo.nextNode(); t; t = paseo.nextNode()) {
            const padre = t.parentElement;
            if (!t.textContent?.trim() || !padre || padre.closest('.sc-icon, .sc-icon-font, sc-icon')) continue;
            if (!padre.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            /* Lo oculto a la vista no se pinta, así que nada lo roza: `checkVisibility` lo da por visible, y su
             * texto, sin saltos de línea en una caja de 1px, cae sobre lo que tenga al lado. Desde DD-144 el
             * rótulo del resumen va así, sobre el icono de «Falta: …». */
            if (padre.closest('.visually-hidden')) continue;
            const rango = document.createRange();
            rango.selectNodeContents(t);
            for (const r of rango.getClientRects()) {
              if (!(r.top < cy && r.bottom > cy)) continue;
              const hueco = Math.max(r.left - (cx + tinta / 2), cx - tinta / 2 - r.right);
              if (hueco < huecoMinimo) {
                out.rozan.push(`${ruta(el)} "${glifo}" ${cs.fontSize} a ${hueco.toFixed(1)}px de «${t.textContent.trim().slice(0, 24)}»`);
              }
            }
          }
        });
        return out;
      },
      { huecoMinimo: HUECO_MINIMO, antialias: ANTIALIAS },
    );

    expect(h.medidos, 'no se midió ningún icono: el selector o la página cambiaron').toBeGreaterThan(0);
    expect(h.retocados, 'iconos escalados o deformados al pintar: el dibujo ya viene en su caja (DD-287)').toEqual([]);
    expect(h.fuera, 'iconos con tinta fuera de su caja').toEqual([]);
    expect(h.rozan, `iconos a menos de ${HUECO_MINIMO}px de su texto`).toEqual([]);
    expect(h.palabras, 'iconos que se pintan como palabra: no están en la fuente recortada (npm run icons:subset)').toEqual([]);
  });
}

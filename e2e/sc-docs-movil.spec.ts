import { expect, test } from '@playwright/test';

import { SC_DEMO_COMPONENT_PAGES } from '../projects/sc-docs/src/app/pages/components/component-pages';
import { irARuta } from './shared/navegar';

/**
 * SC-DOCS EN UN MÓVIL: NADA EMPUJA LA PÁGINA DE LADO Y NINGUNA IMAGEN SALE ROTA.
 *
 * Medido el 2026-11-29 a 390 px: 56 de 94 páginas se desplazaban de lado. En 50 fichas de componente era la tabla de
 * API; en el resto, una story más ancha que la pantalla, un código largo en la descripción, la muestra de Espaciado o
 * los mandos de Color de atención. Y las fichas de Avatar y PhotoUpload pintaban sus ilustraciones de reserva rotas:
 * los SVG vivían en `src/assets`, que el build de sc-docs no copia.
 *
 * Una sola prueba que recorre las fichas, como la de accesibilidad: cada página que desborda sale con el elemento que
 * se sale, para no tener que buscarlo a mano.
 */

const OTRAS = ['/fundamentos/tipografia', '/fundamentos/espaciado', '/components/instalar', '/color-de-atencion', '/conexion', '/aviso-legal'];

test('a 390 px ninguna página de sc-docs se desplaza de lado ni pinta una imagen rota', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  const rutas = [...SC_DEMO_COMPONENT_PAGES.map((p) => `/components/${p.path}`), ...OTRAS];
  const desbordan: string[] = [];
  const rotas: string[] = [];

  for (const ruta of rutas) {
    // Con la página NUEVA pintada: solo con el hash, la anterior seguía en pantalla y se medía con este nombre.
    await irARuta(page, ruta);
    // Acotada y sin `throw`: es de conveniencia (AGENTS, «networkidle sin acotar puede tumbar el CI»).
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
    await page.evaluate(() => document.fonts.ready);

    const medida = await page.evaluate(() => {
      const de = document.documentElement;
      const vw = de.clientWidth;
      const sobra = de.scrollWidth - vw;
      // El primero que se sale sin que un ancestro lo recorte: es el que hay que arreglar.
      let culpable = '';
      if (sobra > 1) {
        for (const el of document.querySelectorAll('main *')) {
          const b = el.getBoundingClientRect();
          if (!b.width || b.right <= vw + 1) continue;
          let p = el.parentElement;
          let recortado = false;
          while (p && p !== document.body) {
            if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX) && p.getBoundingClientRect().right <= vw + 1) {
              recortado = true;
              break;
            }
            p = p.parentElement;
          }
          if (!recortado) {
            culpable = `${el.tagName.toLowerCase()}.${String(el.className).split(/\s+/).slice(0, 2).join('.')}`;
            break;
          }
        }
      }
      const rotas = [...document.querySelectorAll('img')]
        .filter((i) => i.getAttribute('src') && i.complete && i.naturalWidth === 0)
        .map((i) => i.getAttribute('src'));
      return { sobra, culpable, rotas };
    });

    if (medida.sobra > 1) desbordan.push(`  ${ruta}: ${medida.sobra} px de más (${medida.culpable || 'sin culpable a la vista'})`);
    for (const src of medida.rotas) rotas.push(`  ${ruta}: ${src}`);
  }

  test.info().annotations.push({ type: 'revisado', description: `${rutas.length} páginas a 390 px` });
  expect(desbordan, `Páginas que a 390 px se desplazan de lado:\n${desbordan.join('\n')}`).toEqual([]);
  expect(rotas, `Imágenes rotas:\n${rotas.join('\n')}`).toEqual([]);
});

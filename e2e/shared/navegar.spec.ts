import { expect, test } from '@playwright/test';

import { irARuta } from './navegar';

/**
 * `irARuta` ESPERA A LA PÁGINA NUEVA AUNQUE SU TROZO LLEGUE TARDE (LEARNINGS #2).
 *
 * Reproduce la carrera que dio dos fallos de contraste falsos el 2026-11-30: de /color-de-atencion a /conexion, con los
 * trozos diferidos retrasados para que la página vieja siga pintada mientras llega la nueva. Con la espera ingenua
 * (`goto` del hash y `main h1`), los botones `.sistema`, que solo pinta /color-de-atencion, siguen ahí al volver.
 */
test('irARuta no vuelve hasta que la página nueva sustituye a la vieja', async ({ page }) => {
  await page.route(/chunk-[^/]*\.js/, async (r) => {
    await new Promise((res) => setTimeout(res, 1500));
    await r.continue();
  });

  await irARuta(page, '/color-de-atencion');
  await expect(page.locator('main .sistema').first()).toBeVisible();

  await irARuta(page, '/conexion');
  expect(await page.locator('main .sistema').count(), 'sigue pintada /color-de-atencion').toBe(0);
});

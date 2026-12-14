import { expect, test, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * LEY SAC TRAS LA REVISIÓN CON POSVENTA Y BI (DD-290). El monitor va en un iframe (`/embed/ley-sac`); la página solo pone
 * el título.
 *
 *   1. Arriba, lo del ejercicio entero (indicadores, actividad, mapa), que «Agrupar por» no cambia; debajo de él, lo que
 *      agrupa (gráficas y detalle). Sin comparación con el ejercicio anterior: no hay datos con qué hacerla.
 *   2. «Exportar» va en el panel del detalle y descarga esa tabla; la cabecera de la página no descarga nada.
 *   3. Cada indicador dice cómo se calcula en un tooltip, también con el teclado; sin modal de definiciones.
 *   4. A 1207 px de iframe, el más estrecho del Supervisor de producción, la actividad baja debajo de los indicadores.
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

const IFRAME = 'iframe.ley-sac__frame';

async function abrir(page: Page) {
  await goto(page, 'ley-sac');
  await expect(page.locator(`${IFRAME}.ley-sac__frame--ready`)).toBeVisible();
  return page.frameLocator(IFRAME);
}

test('lo del ejercicio va arriba, «Agrupar por» encima de lo que agrupa y sin comparar con el año anterior', async ({ page }) => {
  const f = await abrir(page);
  const y = async (selector: string) => (await f.locator(selector).first().boundingBox())!.y;
  const orden = [
    await y('.sac__kpis'),
    await y('sc-panel:has-text("Mapa de carga horaria")'),
    await y('.sac__grain'),
    await y('.sac__charts'),
    await y('sc-panel:has-text("Detalle por")'),
  ];
  expect(orden, 'indicadores, mapa, «Agrupar por», gráficas y detalle, de arriba abajo').toEqual([...orden].sort((a, b) => a - b));

  const cifras = async () => f.locator('.sac__kpi-value').allTextContents();
  const antes = await cifras();
  await f.locator('.sac__grain').getByRole('button', { name: 'Mes', exact: true }).click();
  await expect(f.locator('sc-panel', { hasText: 'Detalle por mes' })).toBeVisible();
  expect(await cifras(), '«Agrupar por» no cambia las cifras de los indicadores').toEqual(antes);

  /* Lo único con signo que queda en una tarjeta es lo que falta para el 95 %: ninguna variación interanual. */
  for (const texto of await f.locator('.sac__kpi').allTextContents()) {
    const sinAviso = texto.replace(/−[\d,]+ pp para el 95 %/, '');
    expect(sinAviso).not.toMatch(/[+−]\s?\d|trending|frente al mismo/);
  }
});

test('«Exportar» va con la tabla y descarga lo que se ve; la página no descarga nada', async ({ page }) => {
  const f = await abrir(page);
  await expect(page.getByRole('button', { name: 'Descargar informe' })).toHaveCount(0);

  const detalle = f.locator('sc-panel', { hasText: 'Detalle por hora' });
  const descarga = page.waitForEvent('download');
  await detalle.getByRole('button', { name: 'Exportar' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/^ley-sac_2026_hour_\d{4}-\d{2}-\d{2}\.xlsx$/);

  const { default: ExcelJS } = await import('exceljs');
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(await archivo.path());
  const hoja = libro.worksheets[0]!;
  const cabecera = await detalle.locator('thead th').allTextContents();
  expect((hoja.getRow(1).values as unknown[]).slice(1)).toEqual(cabecera.map((t) => t.trim()));
  expect(hoja.rowCount - 1, 'una fila por hora').toBe(24);
});

test('cada indicador dice cómo se calcula al enfocarlo, y a 1207 px la actividad baja', async ({ page }) => {
  const f = await abrir(page);
  await expect(f.getByRole('button', { name: 'Definición de indicadores' })).toHaveCount(0);

  await f.getByRole('img', { name: /^Cómo se calcula: Intenciones en < 3 min/ }).focus();
  await expect(f.locator('.p-tooltip')).toHaveText('Intenciones en < 3 min / llamadas recibidas');

  /* El iframe mide la ventana menos la barra lateral y el borde de página: se mide una vez y se ajusta la ventana. */
  const ancho = async () => (await page.locator(IFRAME).boundingBox())!.width;
  const resto = 1440 - (await ancho());
  for (const [iframe, abajo] of [
    [1207, true],
    [1208, false],
  ] as const) {
    await page.setViewportSize({ width: iframe + resto, height: 900 });
    await expect.poll(ancho).toBe(iframe);
    const kpis = (await f.locator('.sac__kpis').boundingBox())!;
    const actividad = f.locator('.sac__overview > sc-panel');
    await expect
      .poll(async () => (await actividad.boundingBox())!.y > kpis.y + kpis.height, { message: `a ${iframe} px, ¿la actividad va debajo?` })
      .toBe(abajo);
  }
});

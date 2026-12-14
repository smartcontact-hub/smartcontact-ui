import { expect, test, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * EXPORTAR, COMO SE VE (DD-284, que enmienda DD-274 §2 y §3).
 *
 * Lo común a todos los listados (Agentes lo prueba con sus columnas en `agentes-como-coa-4060-4062.spec.ts`):
 *   1. el Excel sale en el orden de la tabla también donde ordena p-table, sin orden propio de la pantalla (Usuarios);
 *   2. lo cuenta un toast con su cifra, también en un repositorio y en Tipificaciones, que descarga en el formato de
 *      importar.
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

/** Exporta desde «Acciones» y devuelve la primera hoja del Excel descargado. */
async function exportar(page: Page) {
  await page.getByRole('button', { name: 'Acciones', exact: true }).click();
  const descarga = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /^Exportar/ }).click();
  const { default: ExcelJS } = await import('exceljs');
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(await (await descarga).path());
  return libro.worksheets[0]!;
}

test('Usuarios: ordena p-table y el Excel sale en su orden, con sus columnas y su toast', async ({ page }) => {
  await goto(page, 'admin/usuarios');
  const tabla = page.getByTestId('users-table');
  const nombre = tabla.locator('thead th', { hasText: 'Nombre' });
  await nombre.click();
  await nombre.click();
  await expect(nombre).toHaveAttribute('aria-sort', 'descending');
  const indice = await tabla.locator('thead th').evaluateAll((ths) => ths.findIndex((th) => th.textContent?.trim() === 'Nombre'));
  const enLaTabla = await tabla.locator('tbody tr').evaluateAll((trs, i) => trs.map((tr) => tr.children[i]?.textContent?.trim() ?? ''), indice);
  expect(enLaTabla.length).toBeGreaterThan(2);

  const hoja = await exportar(page);
  expect((hoja.getRow(1).values as unknown[]).slice(1)).toEqual(['Nombre', 'Email', 'Identificador', 'Tipo', 'Estado']);
  expect(hoja.getColumn(1).values.slice(2)).toEqual(enLaTabla);
  await expect(page.locator('.p-toast-message')).toContainText(`${enLaTabla.length} usuarios exportados a Excel`);
});

test('un repositorio y Tipificaciones también lo cuentan con un toast', async ({ page }) => {
  await goto(page, 'admin/equipos');
  const equipos = await exportar(page);
  const cuantos = equipos.rowCount - 1;
  expect(cuantos).toBeGreaterThan(0);
  await expect(page.locator('.p-toast-message')).toContainText(new RegExp(`${cuantos} .+: se han exportado a Excel`));

  await goto(page, 'admin/tipificaciones');
  await exportar(page);
  await expect(page.locator('.p-toast-message')).toContainText(/\d+ tipificaciones exportadas a Excel/);
});

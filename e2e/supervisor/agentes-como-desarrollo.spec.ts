import { expect, test, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto, irASeccion } from './helpers';

/**
 * AGENTES, COMO LOS CONSTRUYE DESARROLLO (DD-285, validación del 2026-12-13).
 *
 *   1. PIN, Contraseña y Regenerar contraseña, escondidas de inicio; las dos últimas, solo con el permiso de ver
 *      contraseñas (el de la demo). La contraseña va tapada, regenerar pregunta en el aviso centrado y la nueva queda a la vista,
 *      y el Excel lleva el PIN pero nunca la contraseña;
 *   2. un agente nuevo nace con el orden aleatorio de Contact Center › General;
 *   3. la extensión, sin elegir, dice «Seleccionar».
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

const tabla = (page: Page) => page.getByTestId('agents-table');
const fila = (page: Page, nombre: string) => tabla(page).locator('tbody tr', { hasText: nombre });
const cabeceras = (page: Page) => tabla(page).locator('thead th').allInnerTexts();

/** El interruptor del orden aleatorio, en Configuración › Avanzado (plegado de inicio). */
async function ordenAleatorio(page: Page) {
  await irASeccion(page, 'Configuración');
  await page.getByRole('button', { name: /^Avanzado/ }).click();
  return page.locator('#agent-random-order');
}

test('PIN, Contraseña y Regenerar contraseña: escondidas de inicio, la contraseña tapada y regenerar pregunta en el aviso centrado', async ({ page }) => {
  await goto(page, 'admin/agentes');
  const antes = (await cabeceras(page)).map((t) => t.trim());
  for (const fuera of ['PIN', 'Contraseña', 'Regenerar contraseña']) expect(antes).not.toContain(fuera);
  // Están en el globo de columnas, sin marcar.
  await page.getByRole('button', { name: 'Columnas' }).click();
  const globo = page.getByRole('dialog', { name: 'Columnas' });
  for (const nombre of ['PIN', 'Contraseña', 'Regenerar contraseña']) {
    await expect(globo.getByRole('checkbox', { name: nombre, exact: true })).not.toBeChecked();
    await globo.getByRole('checkbox', { name: nombre, exact: true }).click();
  }
  await page.keyboard.press('Escape');

  const tom = fila(page, 'Tom Hanks');
  await expect(tom).toContainText('392');
  // Tapada; el ojo la enseña y la vuelve a tapar.
  const valor = tom.locator('.password__valor');
  await expect(valor).toHaveText('••••••••••');
  await tom.getByRole('button', { name: 'Mostrar la contraseña de Tom Hanks' }).click();
  await expect(valor).toHaveText(/^[a-zA-Z2-9]{10}$/);
  const vieja = await valor.innerText();
  await tom.getByRole('button', { name: 'Ocultar la contraseña de Tom Hanks' }).click();
  await expect(valor).toHaveText('••••••••••');
  // El clic en esas celdas no abre la ficha.
  await expect(page).toHaveURL(/\/admin\/agentes$/);

  // Regenerar pregunta en el aviso centrado, como «Expirar contraseña»; cancelar no cambia nada.
  const regenerar = tom.getByRole('button', { name: 'Regenerar la contraseña de Tom Hanks' });
  await regenerar.click();
  const pregunta = page.getByRole('alertdialog', { name: '¿Regenerar la contraseña de Tom Hanks?' });
  await expect(pregunta).toContainText('La de ahora deja de valer');
  await expect(pregunta).not.toHaveClass(/p-confirmpopup/);
  await pregunta.getByRole('button', { name: 'Cancelar' }).click();
  await expect(valor).toHaveText('••••••••••');

  await regenerar.click();
  await pregunta.getByRole('button', { name: 'Regenerar' }).click();
  await expect(page.locator('.p-toast-message')).toContainText('Contraseña de «Tom Hanks» regenerada');
  await expect(valor).toHaveText(/^[a-zA-Z2-9]{10}$/);
  expect(await valor.innerText()).not.toBe(vieja);
  await expect(page).toHaveURL(/\/admin\/agentes$/);

  // El Excel lleva el PIN, que se ve, y nunca la contraseña ni la acción.
  await page.getByRole('button', { name: 'Acciones', exact: true }).click();
  const descarga = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /^Exportar/ }).click();
  const { default: ExcelJS } = await import('exceljs');
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(await (await descarga).path());
  const hoja = (libro.getWorksheet('Agentes')!.getRow(1).values as unknown[]).slice(1);
  expect(hoja).toContain('PIN');
  expect(hoja).not.toContain('Contraseña');
  expect(hoja).not.toContain('Regenerar contraseña');
});

test('un agente nuevo nace con el orden aleatorio de Contact Center › General', async ({ page }) => {
  // De fábrica, General lo tiene marcado: el alta nace con él.
  await goto(page, 'admin/agentes/crear');
  await expect(await ordenAleatorio(page)).toBeChecked();

  await goto(page, 'config/aed/servicio');
  const enGeneral = page.getByRole('checkbox', { name: 'Visualizar agentes de forma aleatoria' });
  await expect(enGeneral).toBeChecked();
  await enGeneral.click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Contact Center guardado')).toBeVisible();

  await goto(page, 'admin/agentes/crear');
  await expect(await ordenAleatorio(page)).not.toBeChecked();
  // General lo recuerda al volver.
  await goto(page, 'config/aed/servicio');
  await expect(page.getByRole('checkbox', { name: 'Visualizar agentes de forma aleatoria' })).not.toBeChecked();
});

test('la extensión, sin elegir, dice «Seleccionar»', async ({ page }) => {
  await goto(page, 'admin/agentes/crear');
  await expect(page.locator('sc-select').filter({ has: page.locator('#agent-ext') })).toContainText('Seleccionar');
});

import { expect, test, type Page } from '@playwright/test';
import { disableAnimations, forceLightTheme, goto } from './helpers';

/*
 * Diseñador VUI con horarios (rama experimental). Un marcador carga un horario de Repositorios; en la fase 1,
 * cambiarlo en el nodo lo hace propio del nodo y deja de seguir al repositorio; en la fase 2 solo se elige y se mira.
 */

test.beforeEach(async ({ page }) => { await forceLightTheme(page); await disableAnimations(page); });

const panel = (page: Page) => page.locator('sc-vui-horario');
const origen = (page: Page) => panel(page).locator('sc-tag').first();
const guardar = (page: Page) => page.getByRole('button', { name: 'Guardar', exact: true });

test('la lista de servicios abre el flujo del servicio', async ({ page }) => {
  await goto(page, 'vui-designer');
  await expect(page.getByRole('columnheader', { name: 'Horario' })).toBeVisible();
  const fila = page.getByRole('row', { name: /Reservas restaurante/ });
  // El servicio con un nodo de horas propias lo dice en la lista.
  await expect(fila).toContainText('1 propio');
  await page.getByRole('rowheader', { name: 'Atención al cliente', exact: true }).click();
  await expect(page).toHaveURL(/\/vui-designer\/1/);
  await expect(page.getByRole('heading', { level: 1, name: 'Atención al cliente' })).toBeVisible();
});

test('fase 1: cambiar las horas en el nodo lo hace propio, con tope de 3 franjas, y se puede volver al del repositorio', async ({ page }) => {
  await goto(page, 'vui-designer/1');
  await expect(origen(page)).toHaveText('Del repositorio');
  await expect(guardar(page)).toBeDisabled();

  await page.getByRole('button', { name: /Añadir franja el sábado/ }).click();
  await expect(origen(page)).toHaveText('Propio de este nodo');
  await expect(page.getByRole('treeitem', { name: 'En horario de atención' })).toContainText('Horario propio');
  // El otro marcador del flujo sigue con el del repositorio: lo avisa.
  await expect(panel(page).locator('sc-message')).toContainText('«Fuera de horario» sigue con «Horario general» del repositorio');
  await expect(guardar(page)).toBeEnabled();

  // Hasta 3 franjas por día: la cuarta no se puede añadir.
  const anadir = page.getByRole('button', { name: /Añadir franja el sábado/ });
  await anadir.click();
  await anadir.click();
  // sc:cita-ok — el texto lleva ahora {{max}}, y en el nodo dice 3, el tope de la fase 1.
  await expect(page.getByRole('button', { name: 'El sábado ya tiene 3 franjas, el máximo', exact: true })).toBeDisabled();

  await page.getByRole('button', { name: 'Volver al del repositorio', exact: true }).click();
  await page.locator('.p-confirmpopup').getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(origen(page)).toHaveText('Del repositorio');
  await expect(panel(page).locator('sc-message')).toHaveCount(0);
});

test('fase 1: llevar las horas a los demás nodos del mismo horario y guardar', async ({ page }) => {
  await goto(page, 'vui-designer/1');
  await page.getByRole('button', { name: /Añadir franja el sábado/ }).click();
  await panel(page).getByRole('button', { name: 'Llevar estas horas también allí', exact: true }).click();
  await expect(panel(page).locator('sc-message')).toHaveCount(0);
  await expect(page.getByRole('treeitem', { name: 'Fuera de horario' })).toContainText('Fuera del horario propio');

  await page.keyboard.press('Control+s');
  await expect(page.locator('.p-toast-message')).toContainText('Flujo de «Atención al cliente» guardado');
  await goto(page, 'vui-designer');
  await expect(page.getByRole('row', { name: /Atención al cliente/ })).toContainText('2 propios');
});

test('fase 2: el horario se elige y se mira; sus horas se editan en Repositorios', async ({ page }) => {
  await goto(page, 'vui-designer/1?fase=2');
  await expect(panel(page).getByRole('link', { name: 'Editar en Repositorios', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Añadir franja/ })).toHaveCount(0);

  // Un nodo con horas propias de la fase 1 lo dice y ofrece crearlas en Repositorios.
  await goto(page, 'vui-designer/2?fase=2');
  await expect(panel(page).locator('sc-message')).toContainText('Este nodo tiene horas propias desde la fase 1');
  await expect(panel(page).getByRole('button', { name: 'Crear horario en Repositorios', exact: true })).toBeVisible();
});

test('Repositorios › Horarios: «Aplicado en» cuenta los nodos del VUI entre los sitios de Voice y lleva a cada uno', async ({ page }) => {
  await goto(page, 'admin/horarios/editar/1');
  const aplicado = page.getByRole('button', { name: '5 sitios de Voice', exact: true });
  await aplicado.click();
  const enlace = page.getByRole('link', { name: 'IVR › Atención al cliente › En horario de atención' });
  await expect(enlace).toBeVisible();
  await enlace.click();
  // Lleva al nodo en el clon del diseñador, el que abre el menú (DD-305), con su horario a la vista.
  await expect(page).toHaveURL(/\/vui\?servicio=1&nodo=/);
  const clon = page.frameLocator('iframe.vui-clon__marco');
  await expect(clon.getByRole('textbox', { name: 'Nombre del nodo' })).toHaveValue('En horario de atención');
  await expect(clon.getByRole('button', { name: 'Horarios', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('Repositorios › Horarios: al eliminar un horario, los nodos del VUI que lo seguían se quedan con sus horas', async ({ page }) => {
  await goto(page, 'admin/horarios');
  await page.getByRole('row').filter({ hasText: 'Postventa' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Eliminar/ }).click();
  await expect(page.getByText('En Voice lo usan 3 sitios: se quedan con sus horas como propias.')).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).last().click();

  await goto(page, 'vui-designer/3');
  await expect(page.getByRole('treeitem', { name: 'Atención de postventa' })).toContainText('Horario propio');
  await expect(page.getByRole('treeitem', { name: 'Fuera de horario' })).toContainText('Fuera del horario propio');
});

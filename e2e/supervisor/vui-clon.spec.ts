import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { disableAnimations, forceLightTheme, goto } from './helpers';

/*
 * El clon literal del Diseñador VUI de producción (DD-304, rama experimental). El menú lo abre dentro de un iframe, como
 * producción abre nvoice; cualquier nodo tiene Condiciones › Horarios con los horarios de Repositorios, y en la fase 1
 * cambiar sus horas en el nodo lo hace propio del nodo.
 */

test.beforeEach(async ({ page }) => { await forceLightTheme(page); await disableAnimations(page); });

const clon = (page: Page): FrameLocator => page.frameLocator('iframe.vui-clon__marco');
const hora = (f: FrameLocator, nombre: string) => f.getByRole('textbox', { name: nombre, exact: true });

/** Abre un nodo del servicio y su pestaña Condiciones › Horarios. */
async function abrirHorarios(page: Page, servicio: number, nodo: string): Promise<FrameLocator> {
  await goto(page, `vui?servicio=${servicio}`);
  const f = clon(page);
  await f.getByRole('button', { name: nodo, exact: true }).click();
  await f.getByRole('tab', { name: 'Condiciones', exact: true }).click();
  await f.getByRole('button', { name: 'Horarios', exact: true }).click();
  return f;
}

test('el menú abre el clon: la lista de servicios y, al pulsar uno, su flujo', async ({ page }) => {
  await goto(page, 'dashboard');
  await page.getByRole('complementary', { name: 'Navegación principal' }).getByRole('button', { name: 'Diseñador VUI', exact: true }).click();
  await expect(page).toHaveURL(/\/vui$/);
  const f = clon(page);
  await expect(f.getByText('Total: 9')).toBeVisible();
  await expect(f.getByRole('row', { name: /Reservas restaurante/ })).toContainText('Turno de tarde');
  await f.getByRole('row', { name: /Reservas restaurante/ }).click();
  await expect(page).toHaveURL(/\/vui\?servicio=2$/);
  await expect(f.getByRole('heading', { level: 1 })).toHaveText('900101202 | Reservas restaurante');
  // Atrás vuelve a la lista.
  await page.goBack();
  await expect(f.getByText('Total: 9')).toBeVisible();
});

test('fase 1: un nodo cualquiera carga un horario de Repositorios y, al cambiarle las horas, pasa a ser propio', async ({ page }) => {
  const f = await abrirHorarios(page, 1, 'Bienvenida');
  await expect(f.getByRole('combobox', { name: 'Horario' })).toHaveValue('');
  await f.getByRole('combobox', { name: 'Horario' }).selectOption({ label: 'Horario general' });
  await expect(f.getByText(/Viene de Repositorios › Horarios y le llegan sus cambios/)).toBeVisible();
  await expect(hora(f, 'Lunes, inicio 1')).toHaveValue('09:00');
  await expect(hora(f, 'Lunes, fin 1')).toHaveValue('18:00');
  // Tres franjas por día, como hoy en Voice.
  await expect(hora(f, 'Lunes, inicio 3')).toBeVisible();
  await expect(hora(f, 'Lunes, inicio 4')).toHaveCount(0);

  await hora(f, 'Lunes, inicio 1').fill('940');
  await hora(f, 'Lunes, inicio 1').press('Tab');
  await expect(hora(f, 'Lunes, inicio 1')).toHaveValue('09:40');
  await expect(f.getByText('Propio de este nodo: partió de «Horario general» y ya no le llegan los cambios de Repositorios.')).toBeVisible();
  await expect(f.getByRole('combobox', { name: 'Horario' }).locator('option:checked')).toHaveText('Horario general (propio de este nodo)');

  // Dejarlo como estaba vuelve a seguir al repositorio solo; «Volver al de Repositorios» también.
  await hora(f, 'Lunes, inicio 1').fill('09:00');
  await hora(f, 'Lunes, inicio 1').press('Tab');
  await expect(f.getByText(/Viene de Repositorios › Horarios/)).toBeVisible();
  await hora(f, 'Martes, fin 1').fill('15:00');
  await hora(f, 'Martes, fin 1').press('Tab');
  await f.getByRole('button', { name: 'Volver al de Repositorios' }).click();
  await expect(hora(f, 'Martes, fin 1')).toHaveValue('18:00');
  await expect(f.getByText(/Viene de Repositorios › Horarios/)).toBeVisible();
});

test('fase 1: lo guardado en un nodo cuenta en «Aplicado en» del horario y su enlace vuelve al nodo', async ({ page }) => {
  const f = await abrirHorarios(page, 1, 'Bienvenida');
  await f.getByRole('combobox', { name: 'Horario' }).selectOption({ label: 'Horario general' });
  await f.getByRole('combobox', { name: 'Caso' }).selectOption({ label: 'Si la llamada se produce en fin de semana' });
  await f.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(f.getByText('Nodo guardado')).toBeVisible();

  await goto(page, 'admin/horarios/editar/1');
  await page.getByRole('button', { name: '6 sitios de Voice', exact: true }).click();
  const enlace = page.getByRole('link', { name: 'IVR › Atención al cliente › Bienvenida' });
  await enlace.click();
  await expect(page).toHaveURL(/\/vui\?servicio=1&nodo=/);
  await expect(f.getByRole('textbox', { name: 'Nombre del nodo' })).toHaveValue('Bienvenida');
  await expect(f.getByRole('combobox', { name: 'Caso' })).toHaveValue('finde');
});

test('fase 1: las horas mal escritas salen en rojo y el nodo no se guarda', async ({ page }) => {
  const f = await abrirHorarios(page, 2, 'Horario de reservas');
  await hora(f, 'Martes, fin 1').fill('12:00');
  await hora(f, 'Martes, fin 1').press('Tab');
  await expect(hora(f, 'Martes, fin 1')).toHaveAttribute('aria-invalid', 'true');
  await expect(f.getByRole('alert')).toHaveText('Revisa las horas en rojo: cada inicio con su fin, el fin después del inicio y sin pisarse.');
  await f.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(f.getByText('Nodo guardado')).toHaveCount(0);
});

test('«Añadir horario» crea un horario propio del nodo, con su nombre, y la lista lo enseña', async ({ page }) => {
  const f = await abrirHorarios(page, 6, 'Bienvenida');
  await f.getByRole('button', { name: 'Añadir horario', exact: true }).click();
  await expect(f.getByRole('textbox', { name: 'Nombre', exact: true })).toBeFocused();
  await f.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Campaña de verano');
  await hora(f, 'Lunes, inicio 1').fill('8');
  await hora(f, 'Lunes, fin 1').fill('15');
  await hora(f, 'Lunes, fin 1').press('Tab');
  await f.getByRole('button', { name: 'Elegir calendarios de festivos' }).click();
  await f.getByRole('checkbox', { name: 'Festivos Barcelona' }).check();
  await f.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(f.getByText('Nodo guardado')).toBeVisible();
  await expect(f.getByRole('combobox', { name: 'Horario' }).locator('option:checked')).toHaveText('Campaña de verano (propio de este nodo)');
  await expect(f.getByText('Propio de este nodo: no está en Repositorios y solo lo usa este nodo.')).toBeVisible();

  await f.getByRole('button', { name: 'Volver a los servicios' }).click();
  await expect(f.getByRole('row', { name: /Información general/ })).toContainText('Campaña de verano');
});

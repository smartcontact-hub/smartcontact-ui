import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { disableAnimations, forceLightTheme, goto } from './helpers';

/*
 * El clon literal del Diseñador VUI de producción (DD-305, rama experimental). El menú lo abre dentro de un iframe, como
 * producción abre nvoice; cualquier nodo tiene Condiciones › Horarios con los horarios de Repositorios, y en la fase 1
 * cambiar sus horas en el nodo lo hace propio del nodo. El resto del diseñador funciona como el de producción: las
 * pestañas se editan y se guardan, la acción cambia las pestañas, y el clic derecho añade y quita nodos.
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
  await expect(f.getByText('Total: 10')).toBeVisible();
  await expect(f.getByRole('row', { name: /Reservas restaurante/ })).toContainText('Turno de tarde');
  await f.getByRole('row', { name: /Reservas restaurante/ }).click();
  await expect(page).toHaveURL(/\/vui\?servicio=2$/);
  await expect(f.getByRole('heading', { level: 1 })).toHaveText('900101202 | Reservas restaurante');
  // Atrás vuelve a la lista.
  await page.goBack();
  await expect(f.getByText('Total: 10')).toBeVisible();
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

/* ── El diseñador entero, funcional ─────────────────────────────────────────────────────────────────────────── */

/** Abre un nodo de un servicio, por su nombre. */
async function abrirNodo(page: Page, servicio: number, nodo: string): Promise<FrameLocator> {
  await goto(page, `vui?servicio=${servicio}`);
  const f = clon(page);
  await f.getByRole('button', { name: nodo, exact: true }).first().click();
  await expect(f.getByRole('textbox', { name: 'Nombre del nodo' })).toHaveValue(nodo);
  return f;
}

test('la centralita tiene el tamaño de las de producción; la locución se edita y se guarda, y Cancelar la descarta', async ({ page }) => {
  const f = await abrirNodo(page, 10, 'Bienvenida del grupo');
  expect(await f.locator('.nv-nodo').count()).toBeGreaterThan(100);
  const texto = f.getByRole('textbox', { name: 'Texto de la locución' });
  await texto.fill('Bienvenido a la centralita del grupo.');
  await expect(f.getByText('2963 caracteres permitidos')).toBeVisible();
  await f.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(f.getByText('Nodo guardado')).toBeVisible();
  // Otro nodo y vuelta: se quedó lo guardado.
  await f.getByRole('button', { name: '¿Llama desde México?', exact: true }).click();
  await f.getByRole('button', { name: 'Bienvenida del grupo', exact: true }).click();
  await expect(texto).toHaveValue('Bienvenido a la centralita del grupo.');
  // Cancelar descarta y cierra, como en producción.
  await texto.fill('Hola.');
  await f.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(texto).toHaveCount(0);
  await f.getByRole('button', { name: 'Bienvenida del grupo', exact: true }).click();
  await expect(texto).toHaveValue('Bienvenido a la centralita del grupo.');
});

test('la acción cambia las pestañas y el icono del nodo; el destino de una transferencia se añade y sigue al volver', async ({ page }) => {
  const f = await abrirNodo(page, 10, 'Atención a empresas');
  await expect(f.getByRole('tab', { name: 'AED', exact: true })).toHaveAttribute('aria-selected', 'true');
  await f.getByRole('combobox', { name: 'Acción:' }).selectOption({ label: 'Transferencia' });
  await expect(f.getByRole('tab', { name: 'Transfer', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(f.getByRole('tab', { name: 'AED', exact: true })).toHaveCount(0);
  await f.getByRole('textbox', { name: 'Destino', exact: true }).fill('910 223 355');
  await f.getByRole('button', { name: 'Añadir destino', exact: true }).click();
  await expect(f.getByRole('list', { name: 'Destinos de la transferencia' })).toContainText('910 223 355');
  await f.getByRole('combobox', { name: 'Ocupado: nodo' }).selectOption({ label: 'Ventas a empresas' });
  await f.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(f.getByText('Nodo guardado')).toBeVisible();
  await expect(f.getByRole('button', { name: 'Atención a empresas', exact: true }).locator('.nv-tipo--telefono')).toHaveCount(1);
  // Lo guardado sigue al recargar.
  await page.reload();
  await f.getByRole('button', { name: 'Atención a empresas', exact: true }).click();
  await expect(f.getByRole('list', { name: 'Destinos de la transferencia' })).toContainText('910 223 355');
  await expect(f.getByRole('combobox', { name: 'Ocupado: nodo' }).locator('option:checked')).toHaveText('Ventas a empresas');
});

test('clic derecho en un nodo: añadir un hijo, nombrarlo y guardarlo, y eliminarlo con su confirmación', async ({ page }) => {
  await goto(page, 'vui?servicio=10');
  const f = clon(page);
  await f.getByRole('button', { name: 'Empresas', exact: true }).click({ button: 'right' });
  await f.getByRole('menuitem', { name: 'Añadir nodo hijo' }).click();
  const nombre = f.getByRole('textbox', { name: 'Nombre del nodo' });
  await expect(nombre).toHaveValue('Nuevo nodo');
  await nombre.fill('Clientes con contrato');
  await f.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(f.getByText('Nodo guardado')).toBeVisible();
  await expect(f.getByRole('button', { name: 'Clientes con contrato', exact: true })).toBeVisible();
  // Con el teclado: Mayúsculas+F10 abre el mismo menú.
  await f.getByRole('button', { name: 'Clientes con contrato', exact: true }).focus();
  await page.keyboard.press('Shift+F10');
  await f.getByRole('menuitem', { name: 'Eliminar nodo' }).click();
  await expect(f.getByText('¿Eliminar «Clientes con contrato»?')).toBeVisible();
  await f.getByRole('menuitem', { name: 'Eliminar', exact: true }).click();
  await expect(f.getByRole('button', { name: 'Clientes con contrato', exact: true })).toHaveCount(0);
  await expect(f.getByRole('textbox', { name: 'Nombre del nodo' })).toHaveCount(0);
});

test('intenciones: se añade una con su nodo salto y se guarda; el buscador del árbol encuentra y abre un nodo', async ({ page }) => {
  const f = await abrirNodo(page, 10, 'Menú de empresas');
  await f.getByRole('button', { name: '+ Añadir intención' }).click();
  await f.getByRole('textbox', { name: 'Intención 4', exact: true }).fill('Quiero darme de baja');
  await f.getByRole('combobox', { name: 'Nodo salto de la intención 4' }).selectOption({ label: 'Atención a empresas' });
  await f.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(f.getByText('Nodo guardado')).toBeVisible();
  await page.reload();
  await f.getByRole('button', { name: 'Menú de empresas', exact: true }).click();
  await expect(f.getByRole('textbox', { name: 'Intención 4', exact: true })).toHaveValue('Quiero darme de baja');

  await f.getByRole('button', { name: 'Buscar nodo', exact: true }).click();
  await f.getByRole('searchbox', { name: 'Buscar nodo' }).fill('reclamación registrada');
  await expect(f.getByText('1 de 1')).toBeVisible();
  await f.getByRole('searchbox', { name: 'Buscar nodo' }).press('Enter');
  await expect(f.getByRole('textbox', { name: 'Nombre del nodo' })).toHaveValue('Reclamación registrada');
});

import { expect, test, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto, openKebabAction, pickSelectOption } from './helpers';

/**
 * EL REPOSITORIO DE EMAIL (DD-185): cuentas de correo y triggers, como la pestaña Emails de Voice, y no en Grupos. Con la
 * lista y los editores de los demás repositorios (DD-292):
 *   1. Dos pestañas del DS, una lista en cada una, con buscador, «Acciones», columnas, «⋮» y «+ Nueva…» arriba; la fila
 *      abre su editor y, al volver por la miga, sigue la pestaña en la que se estaba. Las fechas, sin la hora. De la tira
 *      a la tabla, el hueco del panel de `p-tabs`, como en primeng.dev.
 *   2. Una cuenta se crea con sus datos de servidor entrante y saliente, con su propio toast.
 *   3. Un trigger se crea con su condición; quitarlo, desde el «⋮», pide confirmación.
 *   4. Borrar en uso lo dice y suelta (DD-252): un trigger sale de las cuentas que lo usan. Con los triggers compartidos
 *      (rama experimental), una cuenta no la usa nadie: se borra sin aviso y sus triggers siguen en la lista.
 *   5. Los editores, con el molde de Agendas: secciones en `surface="subtle"`, General la primera, el obligatorio en gris
 *      desde el principio y «Crear …»/«Guardar» apagados con el motivo en su tooltip (DD-219).
 *   6. El hub de Repositorios tiene su tarjeta.
 *   7. Como los demás repositorios (DD-292 §5): «Creada» y «Modificada», la miga del alta dice su título y «Duplicar»
 *      abre el alta con la copia, sin las contraseñas.
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

const nueva = (page: Page, nombre: RegExp) => page.locator('sc-top-bar').getByRole('button', { name: nombre });
const tooltip = (page: Page) => page.locator('.p-tooltip');
/** La confirmación de borrar: un `alertdialog` con la pregunta por nombre. */
const confirmar = (page: Page) => page.getByRole('alertdialog', { name: /^¿Eliminar/ });

test('la lista de Email: dos pestañas del DS, cada una con la lista de los repositorios (DD-292)', async ({ page }) => {
  await goto(page, 'admin/emails');
  await expect(page.getByRole('heading', { name: 'Email', exact: true, level: 1 })).toBeVisible();
  const pestanas = page.getByRole('tablist', { name: 'Listas de Email' });
  await expect(pestanas.getByRole('tab')).toHaveText(['Cuentas de correo', 'Triggers']);
  await expect(pestanas.getByRole('tab', { name: 'Cuentas de correo' })).toHaveAttribute('aria-selected', 'true');
  // De la tira a la barra de la tabla, lo que deja el panel de `p-tabs` en el tema, como en primeng.dev (Aura 0.75rem;
  // aquí `--sc-cmp-tabs-tabpanel-padding-top`): la tabla ocupa el sitio del panel.
  const { hueco, panel } = await page.evaluate(() => {
    const tira = document.querySelector('sc-tabs')!.getBoundingClientRect();
    const barra = document.querySelector('.page__action-bar')!.getBoundingClientRect();
    const sonda = document.createElement('div');
    sonda.style.height = 'var(--sc-cmp-tabs-tabpanel-padding-top)';
    document.body.append(sonda);
    const alto = sonda.getBoundingClientRect().height;
    sonda.remove();
    return { hueco: barra.top - tira.bottom, panel: alto };
  });
  expect(panel).toBeGreaterThan(0);
  expect(hueco).toBeCloseTo(panel, 1);

  // La lista de todos: el crear arriba, el buscador, una sola tabla y las acciones de fila en el «⋮».
  await expect(nueva(page, /^Nueva cuenta de correo/)).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveAttribute('placeholder', /cuentas de correo/);
  await expect(page.locator('main table')).toHaveCount(1);
  await expect(page.getByRole('columnheader', { name: 'Emails totales' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Editar: / })).toHaveCount(0);
  const fila = page.locator('tbody tr', { hasText: 'soporte@example.com' });
  await expect(fila.locator('.rules-kebab-btn')).toHaveCount(1);
  // La fecha, como en las demás listas: el día, sin la hora.
  await expect(fila).toContainText(/\b\d{1,2} \p{L}{3} \d{4}\b/u);
  await expect(fila).not.toContainText(/\d{1,2}:\d{2}/);

  await pestanas.getByRole('tab', { name: 'Triggers' }).click();
  await expect(page).toHaveURL(/\/admin\/emails\?vista=triggers$/);
  await expect(nueva(page, /^Nuevo trigger/)).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.getByRole('columnheader', { name: 'Emails totales' })).toHaveCount(0);

  // La fila abre su editor; la miga vuelve a la pestaña en la que se estaba.
  await page.locator('tbody tr', { hasText: 'Facturas' }).getByText('Facturas', { exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/emails\/triggers\/editar\/1$/);
  await page.locator('sc-top-bar').getByRole('link', { name: 'Email', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Triggers' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('tbody tr')).toHaveCount(2);
});

test('crear una cuenta de correo con sus servidores', async ({ page }) => {
  await goto(page, 'admin/emails');
  await nueva(page, /^Nueva cuenta de correo/).click();
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/crear$/);
  await expect(page.getByRole('heading', { name: 'Datos del correo entrante' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Datos del correo saliente' })).toBeVisible();
  await page.locator('#mailbox-name').fill('ventas@example.com');
  await page.locator('#mailbox-incoming-host').fill('imap.example.com');
  await page.locator('#mailbox-incoming-port').fill('993');
  await page.locator('#mailbox-incoming-user').fill('ventas@example.com');
  await page.getByRole('button', { name: 'Probar entrada' }).click();
  await expect(page.getByText('Conexión correcta con el servidor de entrada')).toBeVisible();
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/editar\/\d+/);
  await expect(page.getByText('Cuenta de correo «ventas@example.com» creada')).toBeVisible();
  await goto(page, 'admin/emails');
  await expect(page.getByText('ventas@example.com', { exact: true })).toBeVisible();
});

test('crear un trigger con su condición, y quitarlo desde el «⋮» pide confirmación', async ({ page }) => {
  await goto(page, 'admin/emails/triggers/crear');
  await page.locator('#trigger-name').fill('Reclamaciones');
  await pickSelectOption(page, page.locator('#trigger-field'), 'Asunto');
  await pickSelectOption(page, page.locator('#trigger-operator'), 'Contenga');
  await page.locator('#trigger-value').fill('reclamación');
  await page.getByRole('button', { name: 'Crear trigger', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/emails\/triggers\/editar\/\d+/);
  await expect(page.getByText('Trigger «Reclamaciones» creado')).toBeVisible();
  await goto(page, 'admin/emails?vista=triggers');
  await expect(page.getByText('Reclamaciones', { exact: true })).toBeVisible();
  await openKebabAction(page, 'Reclamaciones', /Eliminar/);
  await expect(confirmar(page)).toHaveAccessibleName('¿Eliminar el trigger «Reclamaciones»?');
});

test('como los demás repositorios: «Creada» y «Modificada», la miga del alta dice su título y «Duplicar» abre el alta con la copia (DD-292)', async ({
  page,
}) => {
  // Las fechas, con el nombre de las demás listas (Agendas, «Modificada»), concordando con lo que se lista.
  await goto(page, 'admin/emails');
  await expect(page.getByRole('columnheader', { name: 'Creada', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Modificada', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Triggers' }).click();
  await expect(page.getByRole('columnheader', { name: 'Creado', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Modificado', exact: true })).toBeVisible();

  // La miga del alta dice lo que su título, como «Nueva agenda».
  const ultimoTramo = page.locator('sc-top-bar sc-breadcrumb .p-breadcrumb-list > li').last();
  await goto(page, 'admin/emails/cuentas/crear');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nueva cuenta de correo');
  await expect(ultimoTramo).toHaveText('Nueva cuenta de correo');

  // «Duplicar» abre el alta con la copia, «X (1)», que no existe hasta crearla (DD-234). La contraseña no viaja: no se
  // ve en el alta, y cada cuenta lleva la suya.
  await goto(page, 'admin/emails/cuentas/editar/1');
  await page.locator('#mailbox-incoming-password').fill('Lince-4821');
  await page.locator('sc-top-bar').getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com» actualizada')).toBeVisible();
  await goto(page, 'admin/emails');
  await openKebabAction(page, 'soporte@example.com', /Duplicar/);
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/crear\?seedFromId=1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('soporte@example.com (1)');
  await expect(page.locator('#mailbox-incoming-host')).toHaveValue('imap.example.com');
  await expect(page.locator('#mailbox-incoming-password')).toHaveValue('');
  await page.locator('sc-top-bar').getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com (1)» creada')).toBeVisible();

  await goto(page, 'admin/emails?vista=triggers');
  await openKebabAction(page, 'Facturas', /Duplicar/);
  await expect(page).toHaveURL(/\/admin\/emails\/triggers\/crear\?seedFromId=1$/);
  await expect(page.locator('#trigger-name')).toHaveValue('Facturas (1)');
  await expect(page.locator('#trigger-value')).toHaveValue('factura');
  await page.locator('sc-top-bar').getByRole('button', { name: 'Crear trigger', exact: true }).click();
  await expect(page.getByText('Trigger «Facturas (1)» creado')).toBeVisible();
});

test('triggers compartidos (rama experimental): borrar una cuenta no pregunta por sus triggers, que siguen en la lista', async ({ page }) => {
  await goto(page, 'admin/emails');
  await openKebabAction(page, 'soporte@example.com', /Eliminar/);
  const dialogo = confirmar(page);
  await expect(dialogo).toHaveAccessibleName('¿Eliminar la cuenta de correo «soporte@example.com»?');
  await expect(dialogo).not.toContainText('trigger');
  await dialogo.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com» eliminada')).toBeVisible();

  await page.getByRole('tab', { name: 'Triggers' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.locator('tbody tr', { hasText: 'Facturas' }).getByText('Facturas', { exact: true }).click();
  await expect(page.getByText('Ninguna cuenta lo usa todavía')).toBeVisible();
});

test('triggers compartidos (rama experimental): la relación se marca solo en la cuenta, y el trigger dice quién lo usa', async ({ page }) => {
  // En el trigger no se elige cuenta: se lee qué cuentas lo usan, cada una con su enlace.
  await goto(page, 'admin/emails/triggers/editar/1');
  await expect(page.locator('#trigger-mailbox')).toHaveCount(0);
  const usan = page.locator('sc-section-card', { has: page.getByRole('heading', { name: 'Cuentas que lo usan' }) });
  await expect(usan).toContainText('Se marca en cada cuenta, en su sección Triggers');
  await expect(usan.getByRole('link')).toHaveText(['soporte@example.com']);

  // «Urgentes» no lo marca ninguna cuenta, y lo dice.
  await goto(page, 'admin/emails/triggers/editar/2');
  await expect(page.getByText('Ninguna cuenta lo usa todavía')).toBeVisible();

  // Se marca en la cuenta y el trigger lo cuenta.
  await goto(page, 'admin/emails/cuentas/editar/1');
  await expect(page.getByText('Se crean en la pestaña Triggers y cada uno puede servir a varias cuentas')).toBeVisible();
  await page.getByRole('group', { name: 'Triggers' }).getByRole('checkbox', { name: 'Urgentes' }).click();
  await page.locator('sc-top-bar').getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com» actualizada')).toBeVisible();
  await goto(page, 'admin/emails/triggers/editar/2');
  await page.getByRole('link', { name: 'soporte@example.com' }).click();
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/editar\/1$/);
});

test('borrar en uso lo dice y suelta (DD-252): el trigger sale de las cuentas que lo aplican', async ({ page }) => {
  await goto(page, 'admin/emails?vista=triggers');
  // Urgentes no lo aplica ninguna cuenta: se borra sin aviso.
  await openKebabAction(page, 'Urgentes', /Eliminar/);
  await expect(confirmar(page)).toHaveAccessibleName('¿Eliminar el trigger «Urgentes»?');
  await expect(confirmar(page)).not.toContainText('dejarán de pasar');
  await page.keyboard.press('Escape');
  await expect(confirmar(page)).toHaveCount(0);

  await openKebabAction(page, 'Facturas', /Eliminar/);
  const dialogo = confirmar(page);
  await expect(dialogo).toContainText('Lo aplica 1 cuenta de correo: sus correos dejarán de pasar por él.');
  await dialogo.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByText('Trigger «Facturas» eliminado')).toBeVisible();

  await goto(page, 'admin/emails/cuentas/editar/1');
  const triggers = page.getByRole('group', { name: 'Triggers' });
  await expect(triggers.locator('sc-checkbox')).toHaveText(['Urgentes']);
  // Soltarlo no deja la cuenta con cambios: lo guardado ya no lo tiene.
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled();
});

test('los editores, con el molde de Agendas: General primero, secciones en gris y Crear con su motivo (DD-292)', async ({ page }) => {
  for (const ruta of ['admin/emails/cuentas/crear', 'admin/emails/triggers/crear']) {
    await goto(page, ruta);
    const secciones = page.locator('sc-section-card');
    await expect(secciones.first().getByRole('heading', { level: 2 })).toHaveText('General');
    await expect(page.locator('sc-section-card.sc-section-card--card')).toHaveCount(0);
    await expect(page.locator('sc-section-card:not(:has(sc-subsection))')).toHaveCount(0);
  }

  // Al crear, el obligatorio en gris desde el principio y «Crear cuenta» apagado con lo que falta en su tooltip.
  await goto(page, 'admin/emails/cuentas/crear');
  await expect(page.getByText('El nombre es obligatorio.', { exact: true })).toBeVisible();
  const crear = page.getByRole('button', { name: 'Crear cuenta', exact: true });
  await expect(crear).toBeDisabled();
  await page.locator('sc-top-bar sc-button', { has: crear }).hover();
  await expect(tooltip(page)).toHaveText('El nombre es obligatorio');

  // Un nombre repetido se dice en vivo y también apaga el botón.
  await page.locator('#mailbox-name').fill('soporte@example.com');
  await expect(page.locator('#mailbox-name-msg')).toHaveText('Ya hay una cuenta con esta dirección');
  await expect(crear).toBeDisabled();
  await page.locator('#mailbox-name').fill('ventas@example.com');
  await expect(crear).toBeEnabled();

  // Editando, sin cambios: «Guardar» apagado y por qué.
  await goto(page, 'admin/emails/triggers/editar/1');
  const guardar = page.getByRole('button', { name: 'Guardar', exact: true });
  await expect(guardar).toBeDisabled();
  await page.locator('sc-top-bar sc-button', { has: guardar }).hover();
  await expect(tooltip(page)).toHaveText('No hay cambios que guardar');
  // La acción de un trigger es «Acción», no «Acción por defecto» (esa es la de la cuenta).
  await expect(page.getByText('Acción por defecto')).toHaveCount(0);
});

test('el hub de Repositorios tiene la tarjeta de Email', async ({ page }) => {
  await goto(page, 'admin/repositorios');
  await expect(page.locator('.repo-card', { hasText: 'Email' })).toHaveCount(1);
});

test('una pantalla (rama experimental): cada editor de Email cabe entero a 1280×800, sin bajar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const ruta of ['admin/emails/cuentas/editar/1', 'admin/emails/cuentas/crear', 'admin/emails/triggers/editar/1']) {
    await goto(page, ruta);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { fin, alto, baja } = await page.evaluate(() => ({
      fin: Math.max(...[...document.querySelectorAll('main sc-section-card')].map((s) => s.getBoundingClientRect().bottom)),
      alto: innerHeight,
      baja: document.scrollingElement!.scrollHeight > innerHeight,
    }));
    expect(fin, ruta).toBeLessThanOrEqual(alto);
    expect(baja, ruta).toBe(false);
  }
  // Entrante y saliente, lado a lado: sus títulos en la misma línea.
  await goto(page, 'admin/emails/cuentas/editar/1');
  const entrante = await page.getByRole('heading', { name: 'Datos del correo entrante' }).boundingBox();
  const saliente = await page.getByRole('heading', { name: 'Datos del correo saliente' }).boundingBox();
  expect(Math.abs(entrante!.y - saliente!.y)).toBeLessThan(1);
});

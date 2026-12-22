import { expect, test, type Locator, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto, irASeccion, openKebabAction, pickSelectOption } from './helpers';

/**
 * EL REPOSITORIO DE EMAIL (DD-185): cuentas de correo y triggers, como la pestaña Emails de Voice, y no en Grupos. Con la
 * lista y los editores de los demás repositorios (DD-292):
 *   1. Dos pestañas del DS, una lista en cada una, con buscador, «Acciones», columnas, «⋮» y «+ Nueva…» arriba; la fila
 *      abre su editor y, al volver por la miga, sigue la pestaña en la que se estaba. Las fechas, sin la hora. De la tira
 *      a la tabla, el hueco del panel de `p-tabs`, como en primeng.dev.
 *   2. Una cuenta se crea con sus datos de servidor entrante y saliente, con su propio toast. Como en Voice, cada servidor
 *      va completo o vacío, y el grupo de la acción por defecto es obligatorio.
 *   3. Un trigger se crea con su condición; quitarlo, desde el «⋮», pide confirmación. Como en Voice, cada campo ofrece
 *      sus operadores y cada acción su destino.
 *   4. Borrar en uso lo dice y suelta (DD-252): un trigger sale de las cuentas que lo aplican. Una cuenta no la usa nadie.
 *      La relación entre cuentas y triggers es una sola, y se marca desde los dos lados.
 *   5. Los editores, con el molde de Agendas: secciones en `surface="subtle"`, General la primera, el obligatorio en gris
 *      desde el principio y «Crear …»/«Guardar» apagados con el motivo en su tooltip (DD-219).
 *   6. El hub de Repositorios tiene su tarjeta.
 *   7. Como los demás repositorios (DD-292 §5): «Creada» y «Modificada», la miga del alta dice su título y «Duplicar»
 *      abre el alta con la copia, sin las contraseñas.
 *   8. CON ÍNDICE: los editores con el molde de las fichas, una sección a la vista con su índice; cada una cabe entera
 *      a 1280×800 y `?seccion=` lleva a ella. La cuenta, en General, Datos de correo y Triggers; el trigger, en General y
 *      Configuración, como se acordó con el equipo. Los recorridos de arriba pasan por el índice.
 *   9. EL ORDEN DE LOS TRIGGERS (DD-301): en la cuenta se ordenan arrastrando y ese orden es el de ejecución; la acción
 *      por defecto cierra la lista, fija y sin asa. Mover uno sin marcar no es un cambio; mover uno marcado, sí, y se
 *      guarda.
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
  await expect(page.locator('tbody tr')).toHaveCount(3);
  await expect(page.getByRole('columnheader', { name: 'Emails totales' })).toHaveCount(0);

  // La fila abre su editor; la miga vuelve a la pestaña en la que se estaba.
  await page.locator('tbody tr', { hasText: 'Facturas' }).getByText('Facturas', { exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/emails\/triggers\/editar\/1$/);
  await page.locator('sc-top-bar').getByRole('link', { name: 'Email', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Triggers' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('tbody tr')).toHaveCount(3);
});

test('crear una cuenta de correo con sus servidores: cada uno completo o vacío, y el grupo por defecto', async ({ page }) => {
  await goto(page, 'admin/emails');
  await nueva(page, /^Nueva cuenta de correo/).click();
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/crear$/);
  await page.locator('#mailbox-name').fill('ventas@example.com');
  // «Siguiente» lleva a la sección de al lado: los datos de correo, el entrante y el saliente juntos.
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.locator('sc-section-card').getByRole('heading', { level: 2 })).toHaveText('Datos de correo');
  await expect(page.getByRole('heading', { name: 'Correo entrante', level: 3 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Correo saliente', level: 3 })).toBeVisible();
  await page.locator('#mailbox-incoming-host').fill('imap.example.com');
  await page.locator('#mailbox-incoming-port').fill('993');
  await page.locator('#mailbox-incoming-user').fill('ventas');
  // El usuario es una dirección de correo: lo mal escrito se dice en vivo, como en Voice.
  await expect(page.locator('#mailbox-incoming-user-msg')).toHaveText('Introduce un email válido');
  await page.locator('#mailbox-incoming-user').fill('ventas@example.com');
  // A medias, lo que falta se pide en su campo: los cuatro datos o ninguno. El saliente, vacío, no pide nada.
  await expect(page.locator('#mailbox-incoming-password-msg')).toHaveText('Rellena los cuatro datos del correo entrante o ninguno.');
  await expect(page.locator('#mailbox-outgoing-host-msg')).toHaveCount(0);
  const crear = page.getByRole('button', { name: 'Crear cuenta', exact: true });
  await expect(crear).toBeDisabled();
  await page.locator('#mailbox-incoming-password').fill('Brisa-2290');
  await page.getByRole('button', { name: 'Probar entrada' }).click();
  await expect(page.getByText('Conexión correcta con el servidor de entrada')).toBeVisible();

  // El grupo de la acción por defecto es obligatorio, como en Voice: sin él, «Crear cuenta» dice que falta.
  await expect(crear).toBeDisabled();
  await page.locator('sc-top-bar sc-button', { has: crear }).hover();
  await expect(tooltip(page)).toHaveText('Elige el grupo por defecto');
  await irASeccion(page, 'Triggers');
  await pickSelectOption(page, page.locator('#mailbox-target'), 'Online Support');
  await crear.click();
  // La edición se abre en la sección que estaba abierta.
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/editar\/\d+\?seccion=triggers$/);
  await expect(page.getByText('Cuenta de correo «ventas@example.com» creada')).toBeVisible();
  await goto(page, 'admin/emails');
  await expect(page.getByText('ventas@example.com', { exact: true })).toBeVisible();
});

test('crear un trigger con su condición, y quitarlo desde el «⋮» pide confirmación', async ({ page }) => {
  await goto(page, 'admin/emails/triggers/crear');
  await page.locator('#trigger-name').fill('Reclamaciones');
  await irASeccion(page, 'Configuración');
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

test('el trigger, como en Voice: cada campo con sus operadores y cada acción con su destino', async ({ page }) => {
  await goto(page, 'admin/emails/triggers/crear');
  await irASeccion(page, 'Configuración');
  /** Abre un desplegable por su campo y devuelve sus opciones, como `pickSelectOption`: pulsa el control. */
  const opciones = async (id: string) => {
    const campo = page.locator(`#${id}`);
    const control = campo.locator('.p-select');
    await ((await control.count()) > 0 ? control.first() : campo).click();
    return page.locator('.p-select-overlay .p-select-option');
  };

  // Los campos de texto, solo «Contenga»; Fecha y Hora, las comparaciones, con su selector. Cada lista se cierra
  // eligiendo, no con Escape: el foco se queda en el control y el siguiente clic lo volvía a cerrar.
  await expect(page.locator('#trigger-field')).toHaveText('Cuerpo del email');
  const operadoresTexto = await opciones('trigger-operator');
  await expect(operadoresTexto).toHaveText(['Contenga']);
  await operadoresTexto.first().click();
  await expect(page.locator('#trigger-value')).toHaveAttribute('placeholder', 'Ej: factura');
  await pickSelectOption(page, page.locator('#trigger-field'), 'Fecha');
  await expect(page.locator('#trigger-operator')).toHaveText('Menor que');
  const operadoresFecha = await opciones('trigger-operator');
  await expect(operadoresFecha).toHaveText(['Menor que', 'Igual que', 'Mayor que']);
  await operadoresFecha.filter({ hasText: 'Igual que' }).click();
  await expect(page.locator('#trigger-value')).toHaveAttribute('placeholder', 'dd/mm/aaaa');
  await pickSelectOption(page, page.locator('#trigger-field'), 'Hora');
  await expect(page.locator('#trigger-operator')).toHaveText('Igual que');
  await expect(page.locator('#trigger-value')).toHaveAttribute('placeholder', 'hh:mm');

  // Las cuatro acciones de Voice. La cola deja el correo en un grupo o en ninguno.
  await expect(page.locator('#trigger-action')).toHaveText('Cola');
  await expect(page.locator('#trigger-target')).toHaveText('Ningún grupo');
  const acciones = await opciones('trigger-action');
  await expect(acciones).toHaveText(['Cola', 'Autorespuesta', 'Enviar copia', 'Transferir']);
  // La autorespuesta contesta con una plantilla de correo: las de chat o WhatsApp no salen.
  await acciones.filter({ hasText: 'Autorespuesta' }).click();
  const plantillas = await opciones('trigger-template');
  await expect(plantillas.filter({ hasText: 'Respuesta a reclamación' })).toHaveCount(1);
  await expect(plantillas.filter({ hasText: 'Saludo inicial' })).toHaveCount(0);
  await plantillas.filter({ hasText: 'Respuesta a reclamación' }).click();
  // Enviar copia, a una dirección, que tiene que serlo.
  await pickSelectOption(page, page.locator('#trigger-action'), 'Enviar copia');
  await expect(page.locator('#trigger-copy-to')).toHaveAttribute('placeholder', 'Ej: ventas@example.com');
  await page.locator('#trigger-copy-to').fill('calidad');
  await expect(page.locator('#trigger-copy-to-msg')).toHaveText('Introduce un email válido');
  // Transferir siempre lleva a un grupo: sin «Ningún grupo», y con uno elegido.
  await pickSelectOption(page, page.locator('#trigger-action'), 'Transferir');
  await expect(page.locator('#trigger-target')).not.toHaveText('Ningún grupo');
  await expect((await opciones('trigger-target')).filter({ hasText: 'Ningún grupo' })).toHaveCount(0);
});

test('la relación entre cuentas y triggers es una: se marca desde el trigger y la cuenta la ve, al final de su orden', async ({ page }) => {
  // La cuenta lista arriba los triggers que aplica, en su orden, y después los demás.
  await goto(page, 'admin/emails/cuentas/editar/1?seccion=triggers');
  const triggers = page.getByRole('list', { name: 'Triggers que aplica' });
  await expect(triggers.locator('sc-checkbox')).toHaveText(['Acuse de recibo', 'Facturas', 'Urgentes']);

  await goto(page, 'admin/emails/triggers/editar/2?seccion=configuracion');
  const cuentas = page.getByRole('group', { name: 'Cuentas de correo' });
  await cuentas.locator('sc-checkbox', { hasText: 'soporte@example.com' }).click();
  await page.locator('sc-top-bar').getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Trigger «Urgentes» actualizado')).toBeVisible();
  await expect(page.locator('.headline__meta')).toHaveText('soporte@example.com');

  await goto(page, 'admin/emails/cuentas/editar/1?seccion=triggers');
  await expect(triggers.locator('sc-checkbox input[aria-checked="true"]')).toHaveCount(3);
  // Las palabras de antes siguen llevando a su sección: «accion» es ahora Triggers.
  await goto(page, 'admin/emails/cuentas/editar/1?seccion=accion');
  await expect(page.locator('sc-section-card').getByRole('heading', { level: 2 })).toHaveText('Triggers');
});

test('el orden de los triggers es el de ejecución: se arrastran y la acción por defecto va fija al final (DD-301)', async ({ page }) => {
  await goto(page, 'admin/emails/cuentas/editar/1?seccion=triggers');
  const lista = page.getByRole('list', { name: 'Triggers que aplica' });
  const filas = lista.getByRole('listitem');
  const fila = (nombre: string) => filas.filter({ has: page.locator('sc-checkbox', { hasText: nombre }) });
  /** Los nombres, en el orden de la lista (la fila dice también el nombre del glifo del asa). */
  const nombres = lista.locator('sc-checkbox');
  const guardar = page.locator('sc-top-bar').getByRole('button', { name: 'Guardar', exact: true });
  const defecto = page.getByRole('group', { name: 'Acción por defecto' });
  // Lo que dice el orden, bajo el título; cada trigger con su asa, y la acción por defecto, con candado y sin asa.
  await expect(page.getByText('En este orden: se aplica el primero que se cumpla', { exact: true })).toBeVisible();
  await expect(nombres).toHaveText(['Acuse de recibo', 'Facturas', 'Urgentes']);
  await expect(lista.locator('.emails__asa')).toHaveCount(3);
  await expect(defecto.locator('.emails__asa')).toHaveCount(0);
  await expect(defecto.locator('.emails__candado')).toHaveCount(1);

  /** Arrastra una fila por su asa hasta la mitad de arriba (o de abajo) de otra cosa. */
  const arrastrar = async (nombre: string, destino: Locator, borde: 'arriba' | 'abajo') => {
    const asa = await fila(nombre).locator('.emails__asa').boundingBox();
    const caja = await destino.boundingBox();
    await page.mouse.move(asa!.x + asa!.width / 2, asa!.y + asa!.height / 2);
    await page.mouse.down();
    const y = borde === 'arriba' ? caja!.y + 2 : caja!.y + caja!.height - 2;
    await page.mouse.move(asa!.x + asa!.width / 2, y, { steps: 12 });
    await page.mouse.up();
  };

  // Mover uno sin marcar no cambia lo que se guarda: «Guardar» sigue apagado.
  await arrastrar('Urgentes', fila('Acuse de recibo'), 'arriba');
  await expect(nombres).toHaveText(['Urgentes', 'Acuse de recibo', 'Facturas']);
  await expect(guardar).toBeDisabled();

  // Mover uno marcado por encima de otro marcado sí es un cambio, y se guarda en ese orden.
  await arrastrar('Facturas', fila('Acuse de recibo'), 'arriba');
  await expect(nombres).toHaveText(['Urgentes', 'Facturas', 'Acuse de recibo']);
  await expect(guardar).toBeEnabled();
  await guardar.click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com» actualizada')).toBeVisible();
  const guardados = () =>
    page.evaluate(() => (JSON.parse(localStorage.getItem('sc-mailboxes-repo') ?? '[]') as { id: number; triggerIds: number[] }[]).find((m) => m.id === 1)?.triggerIds);
  await expect.poll(guardados).toEqual([1, 3]);

  // Arrastrar hasta debajo de la acción por defecto la deja la última: nada se pone detrás de ella.
  await arrastrar('Facturas', defecto, 'abajo');
  await expect(nombres).toHaveText(['Urgentes', 'Acuse de recibo', 'Facturas']);
  const [ultima, cierre] = await Promise.all([filas.last().boundingBox(), defecto.boundingBox()]);
  expect(cierre!.y, 'la acción por defecto, debajo de la última fila').toBeGreaterThanOrEqual(ultima!.y + ultima!.height);

  // Al volver, los que aplica arriba y en su orden guardado; los demás, detrás.
  await page.getByRole('button', { name: 'Descartar cambios', exact: true }).click();
  await goto(page, 'admin/emails/cuentas/editar/1?seccion=triggers');
  await expect(nombres).toHaveText(['Facturas', 'Acuse de recibo', 'Urgentes']);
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
  await goto(page, 'admin/emails');
  await openKebabAction(page, 'soporte@example.com', /Duplicar/);
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/crear\?seedFromId=1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('soporte@example.com (1)');
  await irASeccion(page, 'Datos de correo');
  await expect(page.locator('#mailbox-incoming-host')).toHaveValue('imap.example.com');
  await expect(page.locator('#mailbox-incoming-password')).toHaveValue('');
  // Sin su contraseña, cada servidor queda a medias: la copia pide las suyas.
  const crearCopia = page.locator('sc-top-bar').getByRole('button', { name: 'Crear cuenta', exact: true });
  await expect(crearCopia).toBeDisabled();
  await page.locator('#mailbox-incoming-password').fill('Lince-4821');
  await page.locator('#mailbox-outgoing-password').fill('Lince-4821');
  await crearCopia.click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com (1)» creada')).toBeVisible();

  await goto(page, 'admin/emails?vista=triggers');
  await openKebabAction(page, 'Facturas', /Duplicar/);
  await expect(page).toHaveURL(/\/admin\/emails\/triggers\/crear\?seedFromId=1$/);
  await expect(page.locator('#trigger-name')).toHaveValue('Facturas (1)');
  await irASeccion(page, 'Configuración');
  await expect(page.locator('#trigger-value')).toHaveValue('factura');
  await page.locator('sc-top-bar').getByRole('button', { name: 'Crear trigger', exact: true }).click();
  await expect(page.getByText('Trigger «Facturas (1)» creado')).toBeVisible();
});

test('una cuenta no la usa nadie: se borra sin aviso, y sus triggers siguen en su lista', async ({ page }) => {
  await goto(page, 'admin/emails');
  await openKebabAction(page, 'soporte@example.com', /Eliminar/);
  const dialogo = confirmar(page);
  await expect(dialogo).toHaveAccessibleName('¿Eliminar la cuenta de correo «soporte@example.com»?');
  await expect(dialogo).not.toContainText('trigger');
  await dialogo.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com» eliminada')).toBeVisible();

  await page.getByRole('tab', { name: 'Triggers' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(3);
  await page.locator('tbody tr', { hasText: 'Facturas' }).getByText('Facturas', { exact: true }).click();
  await irASeccion(page, 'Configuración');
  await expect(page.getByText('Aún no hay cuentas de correo')).toBeVisible();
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

  await goto(page, 'admin/emails/cuentas/editar/1?seccion=triggers');
  const triggers = page.getByRole('list', { name: 'Triggers que aplica' });
  await expect(triggers.locator('sc-checkbox')).toHaveText(['Acuse de recibo', 'Urgentes']);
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
  await expect(crear).toBeDisabled();
  await irASeccion(page, 'Triggers');
  await pickSelectOption(page, page.locator('#mailbox-target'), 'Online Support');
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

test('con índice: una sección a la vista, que cabe entera a 1280×800, y su `?seccion=`', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const fichas: { ruta: string; secciones: string[]; slugs: (string | null)[] }[] = [
    {
      ruta: 'admin/emails/cuentas/editar/1',
      secciones: ['General', 'Datos de correo', 'Triggers'],
      slugs: [null, 'correo', 'triggers'],
    },
    {
      ruta: 'admin/emails/triggers/editar/1',
      secciones: ['General', 'Configuración'],
      slugs: [null, 'configuracion'],
    },
  ];
  for (const { ruta, secciones, slugs } of fichas) {
    for (const [i, nombre] of secciones.entries()) {
      const slug = slugs[i];
      await goto(page, slug ? `${ruta}?seccion=${slug}` : ruta);
      await expect(page.locator('sc-form-section-nav .form-nav__item')).toHaveCount(secciones.length);
      // Una sola sección en la página, la de la dirección, con su título.
      await expect(page.locator('sc-section-card')).toHaveCount(1);
      await expect(page.locator('sc-section-card').getByRole('heading', { level: 2 })).toHaveText(nombre);
      const { fondo, alto, baja } = await page.evaluate(() => ({
        fondo: document.querySelector('sc-section-card')!.getBoundingClientRect().bottom,
        alto: window.innerHeight,
        baja: document.scrollingElement!.scrollHeight > window.innerHeight + 1,
      }));
      expect(fondo, `${ruta} · ${nombre}`).toBeLessThanOrEqual(alto);
      expect(baja, `${ruta} · ${nombre}: la página no baja`).toBe(false);
    }
  }

  // Pulsar una fila del índice al editar la pone en la dirección.
  await goto(page, 'admin/emails/cuentas/editar/1');
  await irASeccion(page, 'Datos de correo');
  await expect(page).toHaveURL(/\/admin\/emails\/cuentas\/editar\/1\?seccion=correo$/);
});

test('un solo suelo (DD-300): la caja del índice y la de la sección acaban a la misma altura, en cada sección y en el alta', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const rutas = [
    'admin/emails/cuentas/editar/1',
    'admin/emails/cuentas/editar/1?seccion=correo',
    'admin/emails/cuentas/editar/1?seccion=triggers',
    'admin/emails/cuentas/crear',
    'admin/emails/triggers/editar/1',
    'admin/emails/triggers/editar/1?seccion=configuracion',
    'admin/emails/triggers/crear',
  ];
  for (const ruta of rutas) {
    await goto(page, ruta);
    await expect(page.locator('sc-section-card')).toHaveCount(1);
    const { indice, seccion, blanca } = await page.evaluate(() => {
      const fondo = (s: string) => document.querySelector(s)!.getBoundingClientRect().bottom;
      const cajas = document.querySelectorAll('sc-section-card .sc-subsection');
      return {
        indice: fondo('.page__rail .form-nav'),
        seccion: fondo('sc-section-card .section-card'),
        blanca: cajas[cajas.length - 1].getBoundingClientRect().bottom,
      };
    });
    // Antes iban de 121 por encima a 333 por debajo (medido a 1440).
    expect(Math.abs(indice - seccion), `${ruta}: índice ${indice}, sección ${seccion}`).toBeLessThanOrEqual(1);
    // Lo que crece es la última caja blanca: el gris de abajo de la sección no se ensancha.
    expect(seccion - blanca, `${ruta}: gris bajo la última caja blanca`).toBeLessThan(24);
  }
});

test('la cuenta guarda la contraseña sin enseñarla, la prueba puede fallar y se vuelve a la pestaña del enlace (DD-307)', async ({ page }) => {
  await goto(page, 'admin/emails/cuentas/editar/1?seccion=correo');
  const pass = page.locator('#mailbox-incoming-password');
  // La guardada no llega al campo: vacío, con su ayuda, y la cuenta se puede guardar sin escribirla otra vez.
  await expect(pass).toHaveValue('');
  await expect(page.locator('#mailbox-incoming-password-msg')).toHaveText('Hay una guardada. Escribe otra solo para cambiarla');
  await page.getByRole('button', { name: 'Probar entrada' }).click();
  await expect(page.getByText('Conexión correcta con el servidor de entrada')).toBeVisible();
  // Con un servidor que no responde, la prueba lo dice; tocar un dato quita el resultado.
  await page.locator('#mailbox-incoming-host').fill('imap.otro-servidor.com');
  await expect(page.getByText('Conexión correcta con el servidor de entrada')).toHaveCount(0);
  await page.getByRole('button', { name: 'Probar entrada' }).click();
  await expect(page.getByText('No se ha podido conectar con el servidor de entrada. Revisa los cuatro datos')).toBeVisible();
  // Guardar sin escribir la contraseña la conserva: sigue sin verse y sigue contando como puesta.
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Cuenta de correo «soporte@example.com» actualizada')).toBeVisible();
  await page.reload();
  await expect(pass).toHaveValue('');
  await expect(page.locator('#mailbox-incoming-password-msg')).toHaveText('Hay una guardada. Escribe otra solo para cambiarla');
  // Vaciar los otros tres deja el servidor vacío entero: la guardada se va con ellos y no pide nada.
  for (const dato of ['host', 'port', 'user']) await page.locator(`#mailbox-incoming-${dato}`).fill('');
  await expect(page.locator('#mailbox-incoming-password-msg')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeEnabled();

  // Se llega a Triggers por un enlace, se abre uno y la miga vuelve a Triggers.
  await goto(page, 'admin/emails?vista=triggers');
  await page.getByRole('row').filter({ hasText: 'Facturas' }).click();
  await expect(page.locator('#trigger-name')).toBeVisible();
  await page.locator('sc-top-bar').getByRole('link', { name: 'Email', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Triggers' })).toHaveAttribute('aria-selected', 'true');
});

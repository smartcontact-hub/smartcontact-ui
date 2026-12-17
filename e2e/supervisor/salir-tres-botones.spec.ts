import { expect, test, type Locator, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto, irASeccion } from './helpers';

/**
 * SALIR DE UN EDITOR CON CAMBIOS: UN SOLO AVISO, CON TRES BOTONES.
 *
 * Cualquier salida con cambios sin guardar (la barra lateral, la miga, «Gestionar en Repositorios», «Ir a Festivos»)
 * pregunta lo mismo: «¿Guardar los cambios antes de salir?», con «Guardar y salir», «Seguir editando» y, aparte a la
 * izquierda, «Salir sin guardar». Antes eran dos avisos opuestos según por dónde se saliera («¿Descartar cambios?» o
 * «¿Guardar los cambios?», DD-224).
 *
 * - «Guardar y salir» guarda con el mismo «Guardar» del editor y sigue adonde se iba; si falta algo, se queda y lo dice.
 * - «Salir sin guardar» sale y no guarda.
 * - «Seguir editando» se queda con lo tecleado. El foco abre en «Guardar y salir»: Intro guarda, que no pierde nada.
 */

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page, }, info) => {
  await forceLightTheme(page);
  // Una prueba va con las animaciones puestas, como lo usa cualquiera: el aviso que se cierra sigue vivo mientras se
  // desvanece, y lo que se abra entonces tiene que llegar a verse.
  if (!info.title.includes('con animaciones')) await disableAnimations(page);
});

interface Editor {
  readonly que: string;
  readonly ruta: string;
  readonly campo: (page: Page) => Locator;
  /** `true`: un texto al que se le añade algo; `false`: un interruptor que se pulsa. */
  readonly texto: boolean;
}

const porId = (id: string) => (page: Page) => page.locator(`#${id}`);

const EDITORES: readonly Editor[] = [
  { que: 'usuario', ruta: 'admin/usuarios/editar/3', campo: porId('user-name'), texto: true },
  { que: 'agente', ruta: 'admin/agentes/editar/1', campo: porId('agent-name'), texto: true },
  { que: 'grupo', ruta: 'admin/grupos/editar/11', campo: (page) => page.getByRole('textbox', { name: 'Nombre', exact: true }), texto: true },
  { que: 'horario', ruta: 'admin/horarios/editar/1', campo: porId('horario-name'), texto: true },
  { que: 'tipificación', ruta: 'admin/tipificaciones/editar/1', campo: porId('tip-name'), texto: true },
  { que: 'agenda', ruta: 'admin/agendas/editar/10', campo: porId('agenda-name'), texto: true },
  { que: 'festivos', ruta: 'admin/festivos/editar/1', campo: porId('festivos-name'), texto: true },
  { que: 'plantilla', ruta: 'admin/plantillas/editar/3', campo: porId('template-title'), texto: true },
  { que: 'trigger', ruta: 'admin/emails/triggers/editar/1', campo: porId('trigger-name'), texto: true },
  { que: 'cuenta de email', ruta: 'admin/emails/cuentas/editar/1', campo: porId('mailbox-name'), texto: true },
  { que: 'equipo', ruta: 'admin/equipos/editar/1', campo: porId('grupo-agentes-name'), texto: true },
  { que: 'Contact Center', ruta: 'config/aed/grupos', campo: porId('grupos-overflow'), texto: false },
];

const valor = (campo: Locator, texto: boolean): Promise<string | boolean> => (texto ? campo.inputValue() : campo.isChecked());

const tocar = async (page: Page, campo: Locator, texto: boolean): Promise<void> => {
  await campo.click();
  if (!texto) return;
  await campo.press('End');
  await page.keyboard.type(' Norte');
};

/** El aviso abierto: hay avisos ocultos en algunas páginas (los que esperan a abrirse), así que solo el visible. */
const aviso = (page: Page): Locator => page.locator('[role="alertdialog"]:visible');

/** Sale por el logo de la barra lateral, que lleva al inicio: es una salida que no conoce ningún editor. */
const salirPorLaBarra = (page: Page): Promise<void> => page.locator('sc-sidebar a[href="/"]').first().click();

const esperarAviso = async (page: Page): Promise<Locator> => {
  const a = aviso(page);
  await expect(a).toHaveCount(1);
  await expect(a.getByText('¿Guardar los cambios antes de salir?')).toBeVisible();
  for (const boton of ['Salir sin guardar', 'Seguir editando', 'Guardar y salir']) {
    await expect(a.getByRole('button', { name: boton, exact: true })).toBeVisible();
  }
  return a;
};

for (const editor of EDITORES) {
  test(`editor · ${editor.que}: salir con cambios ofrece guardar, seguir o salir sin guardar`, async ({ page }) => {
    await goto(page, editor.ruta);
    const campo = editor.campo(page);
    await expect(campo).toBeVisible();
    const guardado = await valor(campo, editor.texto);

    // «Seguir editando» se queda con lo tecleado.
    await tocar(page, campo, editor.texto);
    const tocado = await valor(campo, editor.texto);
    expect(tocado).not.toEqual(guardado);
    await salirPorLaBarra(page);
    let a = await esperarAviso(page);
    await expect(a.getByRole('button', { name: 'Guardar y salir' })).toBeFocused();
    await a.getByRole('button', { name: 'Seguir editando' }).click();
    await expect(aviso(page)).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/${editor.ruta}`));
    expect(await valor(campo, editor.texto)).toEqual(tocado);

    // «Salir sin guardar» sale y no guarda.
    await salirPorLaBarra(page);
    a = await esperarAviso(page);
    await a.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page).not.toHaveURL(new RegExp(`/${editor.ruta}`));
    await goto(page, editor.ruta);
    await expect(campo).toBeVisible();
    expect(await valor(campo, editor.texto)).toEqual(guardado);

    // «Guardar y salir» guarda y sigue adonde se iba.
    await tocar(page, campo, editor.texto);
    await salirPorLaBarra(page);
    a = await esperarAviso(page);
    await a.getByRole('button', { name: 'Guardar y salir' }).click();
    await expect(page).not.toHaveURL(new RegExp(`/${editor.ruta}`));
    await goto(page, editor.ruta);
    await expect(campo).toBeVisible();
    expect(await valor(campo, editor.texto)).toEqual(tocado);
  });
}

test('un alta a la que le falta el nombre: «Guardar y salir» se queda y dice lo que falta', async ({ page }) => {
  await goto(page, 'admin/horarios/crear');
  await page.locator('#horario-name').fill('');
  await page.getByRole('button', { name: 'Añadir franja el sábado' }).click();
  // La franja nueva abre sus horas; al cerrarlas, la primera ofrece repetirse de lunes a viernes: aquí, que no.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await salirPorLaBarra(page);
  const a = await esperarAviso(page);
  await a.getByRole('button', { name: 'Guardar y salir' }).click();
  await expect(aviso(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/horarios\/crear/);
  await expect(page.locator('#horario-name')).toHaveAttribute('aria-invalid', 'true');
});

test('un horario en uso: «Guardar y salir» pregunta si cambia donde se usa y, al guardar, sigue adonde se iba', async ({ page }) => {
  await goto(page, 'admin/horarios/editar/1');
  await page.getByRole('button', { name: 'Añadir franja el sábado' }).click();
  await salirPorLaBarra(page);
  const a = await esperarAviso(page);
  await a.getByRole('button', { name: 'Guardar y salir' }).click();
  const enUso = aviso(page);
  await expect(enUso.getByText(/¿Lo cambias/)).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/horarios\/editar\/1/);
  await enUso.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).not.toHaveURL(/\/admin\/horarios\/editar\/1/);
});

test('«Gestionar en Repositorios» del agente pregunta lo mismo y «Guardar y salir» llega a Repositorios', async ({ page }) => {
  await goto(page, 'admin/agentes/editar/1');
  const nombre = page.locator('#agent-name');
  await tocar(page, nombre, true);
  const tocado = await nombre.inputValue();
  await irASeccion(page, 'Recursos');
  await page.getByRole('link', { name: 'Gestionar en Repositorios' }).click();
  const a = await esperarAviso(page);
  await a.getByRole('button', { name: 'Guardar y salir' }).click();
  await expect(page).toHaveURL(/\/admin\/repositorios$/);
  await goto(page, 'admin/agentes/editar/1');
  await expect(nombre).toHaveValue(tocado);
});

test('con animaciones, como lo usa cualquiera: el aviso del horario en uso llega a abrirse y «Guardar y salir» sigue', async ({ page }) => {
  await goto(page, 'admin/horarios/editar/1');
  await page.getByRole('button', { name: 'Añadir franja el sábado' }).click();
  await salirPorLaBarra(page);
  const a = await esperarAviso(page);
  await a.getByRole('button', { name: 'Guardar y salir' }).click();
  const enUso = aviso(page).filter({ hasText: '¿Lo cambias' });
  await expect(enUso).toBeVisible();
  await enUso.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).not.toHaveURL(/\/admin\/horarios\/editar\/1/);
});

import { expect, test, type Page } from '@playwright/test';

import { goto, pickSelectOption } from './helpers';

/**
 * LO QUE SE GUARDA, SE QUEDA; Y LO QUE SE DESCARTA, VUELVE.
 *
 * Cada prueba hace el gesto entero, sale de la ficha, vuelve a entrar y mira lo que vería quien la usa: no que haya salido
 * el aviso verde, sino que el dato siga ahí. Nacen de plantar fallos a propósito (2026-12-30): estos seis pasaban las 848
 * pruebas de comportamiento sin que ninguna se enterase. Cada una se vio en rojo con su fallo puesto.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const barra = (page: Page) => page.locator('sc-top-bar');

/** Guarda y espera al aviso. «Guardar» apagado no vale de señal: se apaga al pulsarlo, antes de haber guardado. */
async function guardar(page: Page): Promise<void> {
  await barra(page).getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.locator('.p-toast-message').getByText(/ actualizado$/)).toBeVisible();
}

test('agente · los chats simultáneos', async ({ page }) => {
  const ficha = async () => {
    await goto(page, 'admin/agentes/editar/1?seccion=configuracion');
    await page.getByRole('button', { name: /Avanzado/ }).click();
  };
  await ficha();
  await pickSelectOption(page, page.locator('#agent-max-chats'), /^\s*2\s*$/);
  await guardar(page);
  await ficha();
  await expect(page.locator('#agent-max-chats')).toHaveText(/^\s*2\s*$/);
});

test('agente · el PIN que pone el sistema no se repite', async ({ page }) => {
  for (const [nombre, email] of [['Lucía Ferrer', 'lucia.ferrer@example.com'], ['Marcos Vidal', 'marcos.vidal@example.com']] as const) {
    await goto(page, 'admin/agentes/crear?seedFromId=7');
    await page.locator('#agent-name').fill(nombre);
    await page.locator('#agent-email').fill(email);
    await pickSelectOption(page, page.locator('sc-select').filter({ has: page.locator('#agent-ext') }), /./);
    await barra(page).getByRole('button', { name: 'Crear agente' }).click();
    await expect(page).toHaveURL(/\/admin\/agentes\/editar\/\d+/);
  }
  const pines = await page.evaluate(() =>
    (JSON.parse(localStorage.getItem('sc-agents') ?? '[]') as { name: string; pin?: string }[])
      .filter((a) => a.name === 'Lucía Ferrer' || a.name === 'Marcos Vidal')
      .map((a) => a.pin),
  );
  expect(pines).toHaveLength(2);
  expect(new Set(pines).size, `PIN repetido: ${pines.join(', ')}`).toBe(2);
});

test('grupo · la cola de Email guarda lo suyo, no lo de Teléfono', async ({ page }) => {
  const ficha = () => goto(page, 'admin/grupos/editar/2?seccion=distribucion');
  await ficha();
  const espera = page.locator('#group-email-max-wait');
  const telefono = (await page.locator('#group-phone-max-wait').innerText()).trim();
  await espera.click();
  const otra = page.locator('.p-select-overlay .p-select-option').filter({ hasNotText: telefono }).last();
  const elegida = (await otra.innerText()).trim();
  await otra.click();
  await guardar(page);
  await ficha();
  await expect(espera).toHaveText(elegida);
  await expect(page.locator('#group-phone-max-wait')).toHaveText(telefono);
});

test('usuario · desactivarlo lo desactiva', async ({ page }) => {
  await goto(page, 'admin/usuarios/editar/3');
  const activo = page.getByRole('switch', { name: 'Activo' });
  await expect(activo).toBeChecked();
  await activo.click();
  await guardar(page);
  await goto(page, 'admin/usuarios/editar/3');
  await expect(activo).not.toBeChecked();
});

test('equipo · quitarle un agente se lo quita', async ({ page }) => {
  await goto(page, 'admin/equipos/editar/1');
  const marcados = page.locator('#equipo-agentes tbody').getByRole('checkbox', { checked: true });
  await expect(marcados.first()).toBeVisible();
  const antes = await marcados.count();
  await marcados.first().click();
  await expect(marcados).toHaveCount(antes - 1);
  await guardar(page);
  await goto(page, 'admin/equipos/editar/1');
  await expect(marcados.first()).toBeVisible();
  await expect(marcados).toHaveCount(antes - 1);
});

test('horario · «Descartar cambios» también devuelve la descripción', async ({ page }) => {
  await goto(page, 'admin/horarios/editar/1');
  const descripcion = page.locator('#horario-description');
  const guardada = await descripcion.inputValue();
  await descripcion.fill('Solo para probar otra cosa');
  await barra(page).getByRole('button', { name: 'Descartar cambios' }).click();
  await expect(descripcion).toHaveValue(guardada);
});

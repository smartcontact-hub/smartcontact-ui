import { expect, test } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * LA BARRA ENLAZA LA LECCIÓN DE LA PANTALLA A LA VISTA, junto a su nombre: la misma en la lista y en su ficha, en el
 * idioma de la app y en otra pestaña. Una pantalla sin lección no lleva enlace.
 */

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

for (const [ruta, leccion] of [
  ['config/aed/servicio', 'contact-center'],
  ['admin/agentes', 'agentes'],
  ['admin/grupos', 'grupos'],
  ['admin/grupos/editar/11', 'grupos'],
  ['admin/equipos', 'equipos'],
  ['admin/repositorios', 'repositorios'],
  ['admin/tipificaciones', 'tipificaciones'],
  ['admin/plantillas', 'plantillas'],
  ['admin/agendas', 'agendas'],
  ['admin/horarios/crear', 'horarios'],
  ['admin/emails', 'email'],
] as const) {
  test(`lección · ${ruta} lleva a «${leccion}»`, async ({ page }) => {
    await goto(page, ruta);
    const enlace = page.locator('sc-top-bar .top-bar__lesson');
    await expect(enlace).toHaveAttribute('href', new RegExp(`#es-leccion-${leccion}$`));
    await expect(enlace).toHaveAttribute('target', '_blank');
    await expect(enlace).toHaveAccessibleName(/^Conoce .+ en un minuto \(se abre en otra pestaña\)$/);
  });
}

test('lección · una pantalla sin lección no enseña el enlace, y al navegar cambia', async ({ page }) => {
  await goto(page, 'admin/usuarios');
  await expect(page.locator('sc-top-bar sc-breadcrumb')).toContainText('Usuarios');
  await expect(page.locator('.top-bar__lesson')).toHaveCount(0);
  await goto(page, 'admin/horarios/crear');
  await page.locator('sc-top-bar sc-breadcrumb').getByRole('link', { name: 'Repositorios', exact: true }).click();
  await expect(page.locator('.top-bar__lesson')).toHaveAttribute('href', /leccion-repositorios$/);
});

test('lección · el enlace va en el idioma de la app', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sc-language', 'fr'));
  await goto(page, 'admin/grupos');
  await expect(page.locator('.top-bar__lesson')).toHaveAttribute('href', /#fr-leccion-grupos$/);
});

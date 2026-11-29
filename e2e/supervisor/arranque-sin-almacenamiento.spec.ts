import { expect, test, type Page } from '@playwright/test';

import { goto } from './helpers';

/**
 * DD-259 — el Supervisor arranca con el almacenamiento del navegador bloqueado, y un dato guardado con otra forma no
 * lo tumba.
 *
 * El estímulo calca lo que hace el navegador de verdad. Medido el 2026-11-29 en Chromium con «Bloquear todas las
 * cookies» (`profile.default_content_setting_values.cookies = 2`): LEER `window.localStorage` o `window.sessionStorage`
 * lanza `SecurityError`, también dentro de un `typeof`. No devuelve un almacén vacío ni `undefined`. Aquí se pone con
 * un getter que lanza lo mismo, porque el ajuste del perfil no se puede fijar desde la configuración común de la
 * batería; la primera aserción de cada prueba comprueba que el bloqueo está puesto, para que un verde no pueda venir de
 * un estímulo que no llegó.
 */

const bloquearAlmacenamiento = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    for (const nombre of ['localStorage', 'sessionStorage'] as const) {
      Object.defineProperty(window, nombre, {
        configurable: true,
        get() {
          throw new DOMException(`Failed to read the '${nombre}' property from 'Window': Access is denied for this document.`, 'SecurityError');
        },
      });
    }
  });
};

const estadoDelAlmacen = (page: Page): Promise<string> =>
  page.evaluate(() => {
    try {
      void window.localStorage;
      void window.sessionStorage;
      return 'accesible';
    } catch (e) {
      return (e as Error).name;
    }
  });

/** Los fallos sin capturar de la página: con el almacenamiento bloqueado no puede salir ninguno. */
const vigilarFallos = (page: Page): string[] => {
  const fallos: string[] = [];
  page.on('pageerror', (e) => fallos.push(String(e)));
  return fallos;
};

// Una pantalla por zona de la app, con algo que solo pinta ella: una lista, una ficha, Repositorios, Contact Center,
// Sistema, Conversaciones y el tablero.
const PANTALLAS: readonly { ruta: string; seVe: (page: Page) => ReturnType<Page['locator']> }[] = [
  { ruta: 'admin/grupos', seVe: (p) => p.getByText('ACD Demo C2CB', { exact: true }).first() },
  { ruta: 'admin/agentes/editar/1', seVe: (p) => p.locator('sc-form-section-nav').first() },
  { ruta: 'admin/usuarios', seVe: (p) => p.locator('sc-list-page table tbody tr').first() },
  { ruta: 'admin/repositorios', seVe: (p) => p.locator('main#main-content').getByRole('button', { name: /^Horarios/ }) },
  { ruta: 'admin/labels', seVe: (p) => p.locator('sc-list-page table tbody tr').first() },
  { ruta: 'config/aed', seVe: (p) => p.locator('sc-form-section-nav').first() },
  { ruta: 'config/sistema', seVe: (p) => p.locator('main#main-content sc-section-card').first() },
  { ruta: 'conversaciones', seVe: (p) => p.locator('main#main-content table tbody tr').first() },
  { ruta: 'dashboard', seVe: (p) => p.locator('main#main-content .page__inner').first() },
];

test('con el almacenamiento bloqueado, la app arranca y pinta cada zona', async ({ page }) => {
  await bloquearAlmacenamiento(page);
  const fallos = vigilarFallos(page);

  for (const { ruta, seVe } of PANTALLAS) {
    // Carga entera en cada una: el fallo era del arranque, y navegar por dentro no lo repetiría.
    await page.goto(`/${ruta}`);
    expect(await estadoDelAlmacen(page), `el bloqueo no está puesto en ${ruta}`).toBe('SecurityError');
    await expect(page.locator('main#main-content'), `${ruta}: la app no arranca`).toBeVisible();
    await expect(seVe(page), `${ruta}: la pantalla no pinta su contenido`).toBeVisible();
  }
  expect(fallos, 'fallos sin capturar').toEqual([]);
});

test('con el almacenamiento bloqueado, lo que se cambia vale mientras dure la página', async ({ page }) => {
  await bloquearAlmacenamiento(page);
  const fallos = vigilarFallos(page);

  await page.goto('/admin/labels');
  expect(await estadoDelAlmacen(page)).toBe('SecurityError');
  const filas = page.locator('sc-list-page table tbody tr');
  await expect(filas.first()).toBeVisible();
  const antes = await filas.count();

  // Crear escribe en su almacén, y con él en `localStorage`: sin sitio donde guardar, la etiqueta se queda en la lista.
  await page.getByRole('button', { name: 'Nueva label' }).click();
  const panel = page.getByRole('dialog', { name: 'Nueva label' });
  await panel.locator('#label-name').fill('Cobros pendientes');
  await panel.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByText('Cobros pendientes', { exact: true }).first()).toBeVisible();
  await expect(filas).toHaveCount(antes + 1);

  // Y navegar por dentro la conserva: el dato vive en la memoria de la pestaña.
  await page.getByRole('link', { name: 'Repositorios' }).first().click();
  await expect(page).toHaveURL(/\/admin\/repositorios$/);
  await page.goBack();
  await expect(page.getByText('Cobros pendientes', { exact: true }).first()).toBeVisible();

  expect(fallos, 'fallos sin capturar').toEqual([]);
});

test('un dato guardado que no es una lista no tumba la pantalla: salen los de siempre', async ({ page }) => {
  // Etiquetas no pone al día lo que lee (`normalize`), así que lo guardado le llega tal cual: con algo que no es una
  // lista, la pantalla intentaba recorrerlo y se quedaba sin pintar.
  await page.addInitScript(() => {
    localStorage.setItem('sc-labels-v', '1');
    localStorage.setItem('sc-labels', '{"no":"es una lista"}');
  });
  const fallos = vigilarFallos(page);

  await goto(page, 'admin/labels');
  expect(await page.evaluate(() => localStorage.getItem('sc-labels')), 'el dato raro no llegó al almacén').toBe('{"no":"es una lista"}');
  await expect(page.locator('sc-list-page table tbody tr').first()).toBeVisible();
  expect(fallos, 'fallos sin capturar').toEqual([]);
});

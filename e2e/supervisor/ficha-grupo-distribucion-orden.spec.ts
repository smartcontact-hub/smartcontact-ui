import { expect, test, type Locator } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * DISTRIBUCIÓN Y COLAS, CON SU JERARQUÍA A LA VISTA (DD-157).
 *
 * La revisión de producto del 2026-10-04 pidió tres cosas de esta sección:
 *   1. que cada canal se lea como un bloque con sus partes dentro: el rótulo «Distribución» tenía la letra de la
 *      etiqueta «Estrategia» y no parecía una parte de Teléfono;
 *   2. en Chat, el orden de Teléfono: distribución, cola y mensajes primero, y el acceso (horario, dominios,
 *      script y número) al final, en vez de partir los campos de la cola con el script en medio;
 *   3. en Teléfono, la música de espera dentro de la cola, junto al tiempo máximo, y los demás mensajes de la
 *      cola de vuelta (salieron de la vista el 2026-09-25 y siguen en el modelo), plegados y sin llamarlos
 *      «anuncios». Y el tiempo máximo de espera dice qué pasa si no hay siguiente destino.
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

const DISTRIBUCION = 'admin/grupos/editar/11?seccion=distribucion';

/** Los títulos de las partes de un canal, en orden. */
const partes = (canal: Locator) =>
  canal.locator('h4').evaluateAll((titulos) => titulos.map((t) => t.textContent!.replace(/\s+/g, ' ').trim()));

test('cada canal es un bloque con sus partes dentro, y cada parte pesa más que sus campos', async ({ page }) => {
  await goto(page, DISTRIBUCION);
  for (const id of ['group-channel-phone', 'group-channel-chat']) {
    const canal = page.locator(`#${id}`);
    await expect(canal).toBeVisible();
    // La caja es la subsección del DS: blanca sobre el gris de la sección, sin borde (árbol Section → Subsection → Slot).
    const [caja, debajo] = await canal.evaluate((el) => {
      const fondo = (e: Element) => getComputedStyle(e).backgroundColor;
      const transparente = (c: string) => c === 'transparent' || c === 'rgba(0, 0, 0, 0)';
      let p = el.parentElement;
      while (p && transparente(fondo(p))) p = p.parentElement;
      return [fondo(el.firstElementChild!), p ? fondo(p) : ''];
    });
    expect(caja, `${id}: el canal pinta su propio fondo`).not.toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/);
    expect(caja, `${id}: el canal es una caja, de otro fondo que lo que tiene debajo`).not.toBe(debajo);
    const tamano = (l: Locator) => l.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    const parte = await tamano(canal.locator('h4').first());
    const etiqueta = await tamano(canal.locator('.field__label').first());
    expect(parte, `${id}: el título de una parte, más grande que la etiqueta de un campo`).toBeGreaterThan(etiqueta);
    // Un peldaño de la rampa por nivel (DD-206 §13): la sección sobre su bloque, y el bloque sobre su parte. Con el
    // bloque y la parte a 14, «Teléfono» y su «Distribución» pesaban igual.
    const bloque = await tamano(canal.locator('.sc-subsection__title').first());
    const seccion = await tamano(page.locator('.section-card__title').first());
    expect(bloque, `${id}: el título del bloque, más grande que el de una parte`).toBeGreaterThan(parte);
    expect(seccion, `${id}: el título de la sección, más grande que el de su bloque`).toBeGreaterThan(bloque);
  }
});

test('Chat: distribución, cola, y una parte por subcanal con su nombre (Web Chat y WhatsApp), como sus casillas en General', async ({ page }) => {
  await goto(page, DISTRIBUCION);
  expect(await partes(page.locator('#group-channel-chat'))).toEqual(['Distribución', 'Cola', 'Web Chat', 'WhatsApp']);
});

test('Teléfono: la música va en la cola, y los demás mensajes, plegados y sin «anuncio»', async ({ page }) => {
  await goto(page, DISTRIBUCION);
  const tel = page.locator('#group-channel-phone');
  expect(await partes(tel)).toEqual(['Distribución', 'Llamadas salientes', 'Cola', 'Mensajes en cola']);
  // Lo que sale del grupo, en su parte: el número que ve el cliente. Su audio va con los demás audios, en «Mensajes en
  // cola» (DD-211 §4).
  const salientes = tel.locator('sc-slot').filter({ has: page.getByRole('heading', { name: 'Llamadas salientes', exact: true }) });
  await expect(salientes.locator('#group-phone')).toBeVisible();
  await expect(salientes.getByText('Agregar audio en llamada saliente', { exact: true })).toHaveCount(0);
  const cola = tel.locator('sc-slot').filter({ has: page.getByRole('heading', { name: 'Cola', exact: true }) });
  await expect(cola.getByText('Música de espera/transferencia', { exact: true })).toBeVisible();

  const mensajes = tel.getByRole('button', { name: /Mensajes en cola/ });
  await expect(mensajes, 'nacen plegados').toHaveAttribute('aria-expanded', 'false');
  await mensajes.click();
  await expect(mensajes).toHaveAttribute('aria-expanded', 'true');
  for (const rotulo of [
    'Audio en llamada saliente',
    'Agregar audio en llamada saliente',
    'Anuncios propios',
    'Anuncio periódico',
    'Voz TTS',
    'Anunciar posición',
    'Anunciar espera',
    'Anunciar al agente tiempo de espera',
    'Frecuencia de anuncio',
    'Anuncios personalizados',
    'Identificador de cola',
    'Locución «Eres el siguiente»',
  ]) {
    await expect(tel.getByText(rotulo, { exact: true }), rotulo).toBeVisible();
  }
  await expect(tel).not.toContainText(/\bDecir (el|la|al)\b/);
});

test('un mensaje de la cola se guarda con el grupo', async ({ page }) => {
  await goto(page, DISTRIBUCION);
  const tel = page.locator('#group-channel-phone');
  await tel.getByRole('button', { name: /Mensajes en cola/ }).click();
  await tel.getByLabel('Frecuencia de anuncio').fill('45');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (JSON.parse(localStorage.getItem('sc-groups') ?? '[]') as { id: number; announcements?: { announceFrequencySec?: number } }[])
            .find((g) => g.id === 11)?.announcements?.announceFrequencySec,
      ),
    )
    .toBe(45);
});

test('el tiempo máximo de espera dice qué pasa sin siguiente destino, en la ficha y en Contact Center', async ({ page }) => {
  await goto(page, DISTRIBUCION);
  await expect(page.locator('#group-channel-phone')).toContainText(
    'Sin atender en este tiempo, pasa al siguiente destino del Diseñador VUI; si no hay, termina.',
  );

  await goto(page, 'config/aed/grupos');
  const contactCenter = page.locator('main#main-content');
  await expect(contactCenter).toContainText(
    'Sin atender en este tiempo, pasa al siguiente destino del Diseñador VUI; si no hay, termina.',
  );
  await expect(contactCenter).toContainText('Voz TTS');
  await expect(contactCenter).not.toContainText(/anunci/i);
});

test('una frecuencia de anuncio que no es un entero desde 1 no se guarda (DD-275)', async ({ page }) => {
  await goto(page, DISTRIBUCION);
  const tel = page.locator('#group-channel-phone');
  await tel.getByRole('button', { name: /Mensajes en cola/ }).click();
  const frecuencia = tel.getByLabel('Frecuencia de anuncio');
  await frecuencia.fill('1.5');
  await frecuencia.press('Tab');
  await expect(frecuencia).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled();
  await frecuencia.fill('30');
  await frecuencia.press('Tab');
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeEnabled();
});

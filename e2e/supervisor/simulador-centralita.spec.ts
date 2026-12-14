import { expect, test, type Page } from '@playwright/test';
import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * EL MUNDO SIMULADO (DD-283): lo que se configura cambia lo que pasa. Un navegador automático no lo enciende salvo con
 * `?simulador=1`; con `velocidad=0` el reloj se queda quieto y las cifras no se mueven mientras se miden.
 *
 * Lunes 14 de diciembre de 2026 a las 12:00: «Reclamaciones» (grupo 12) atiende Web Chat y WhatsApp con «Postventa»
 * (horario 9, de lunes a jueves de 9:00 a 18:00). Si ese lunes se cierra en Repositorios, sus chats de la mañana pasan a
 * «Fuera de horario» en el Dashboard.
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

const LUNES_A_MEDIODIA = 'simulador=1&hora=2026-12-14T12:00&velocidad=0';

/** «Fuera de horario» del panel de grupos del primer monitor (sus seis grupos incluyen «Reclamaciones»). */
async function fueraDeHorario(page: Page): Promise<number> {
  const cifra = page.locator('sc-dashboard-group-panel .panel__stat', { hasText: 'Fuera de horario' }).locator('.panel__value').first();
  await expect(cifra).toBeVisible();
  return Number((await cifra.innerText()).trim());
}

test('cerrar el lunes de un horario manda sus chats a «Fuera de horario» en el Dashboard', async ({ page }) => {
  await goto(page, `dashboard?${LUNES_A_MEDIODIA}`);
  const antes = await fueraDeHorario(page);

  const { HORARIOS_SEMILLA } = await import('../../projects/supervisor/src/app/features/admin/repositories/state/horarios.semilla.mjs');
  const conElLunesCerrado = HORARIOS_SEMILLA.map((h) => (h.id === 9 ? { ...h, week: [[], ...h.week.slice(1)], closedDays: [0] } : h));
  await page.evaluate((horarios) => {
    localStorage.setItem('sc-horarios-repo-v', '1');
    localStorage.setItem('sc-horarios-repo', JSON.stringify(horarios));
  }, conElLunesCerrado);

  await goto(page, `dashboard?${LUNES_A_MEDIODIA}`);
  expect(await fueraDeHorario(page)).toBeGreaterThan(antes);
});

test('Conversaciones recibe lo que el mundo ha atendido hoy', async ({ page }) => {
  // La tabla dice el día contra la fecha real del navegador («Hoy», «Ayer»): el 14 y el 15 de diciembre de 2026 la fila
  // no decía «14 dic». Con el reloj del navegador un mes después, la fila del mundo se lee siempre por su fecha.
  await page.clock.setFixedTime(new Date('2027-01-14T12:00:00'));
  await goto(page, `conversaciones?simulador=1&hora=2026-12-14T10:30&velocidad=0`);
  await expect(page.getByRole('row', { name: /14 dic/ }).first()).toBeVisible();
});

test('el reloj de la barra dice la hora del mundo y su mando salta a otra', async ({ page }) => {
  await goto(page, `dashboard?${LUNES_A_MEDIODIA}`);
  const reloj = page.getByRole('button', { name: /^Mundo simulado:/ });
  await expect(reloj).toHaveAccessibleName(/lun, 14 dic, 12:00, Parado/);
  await reloj.click();
  const mando = page.locator('#mando-simulacion');
  await expect(mando).toContainText('lun, 14 dic, 12:00');
  await page.getByRole('button', { name: 'Lunes 19:30' }).click();
  await expect(mando).toContainText('lun, 14 dic, 19:30');
  await page.keyboard.press('Escape');
  await expect(mando).toHaveCount(0);
  await expect(reloj).toBeFocused();
});

test('sin `?simulador=1`, un navegador automático no ve el mundo ni el mando', async ({ page }) => {
  await goto(page, 'dashboard');
  await expect(page.getByRole('button', { name: /^Mundo simulado:/ })).toHaveCount(0);
});

import { expect, test, type Page } from '@playwright/test';
import { disableAnimations, forceLightTheme, goto, pickSelectOption } from './helpers';

test.beforeEach(async ({ page }) => { await forceLightTheme(page); await disableAnimations(page); });

for (const surface of ['ficha', 'defaults'] as const) {
  const prefix = surface === 'ficha' ? 'group' : 'grupos';
  const route = surface === 'ficha' ? 'admin/grupos/editar/11?seccion=distribucion' : 'config/aed/grupos';
  test(`${surface}: tiempos fijos con unidad y guardado en segundos; inactividad en minutos`, async ({ page }) => {
    await goto(page, route);
    const transfer = page.locator(`#${prefix}-phone-transfer`);
    await expect(transfer).toHaveAttribute('role', 'combobox');
    await transfer.click();
    // El catálogo de SISMAC-4058, sin 1,5 min (2026-10-20).
    await expect(page.getByRole('option')).toHaveText(['5 s', '10 s', '15 s', '20 s', '25 s', '30 s', '1 min', '2 min', '3 min', '4 min', '5 min', '10 min', '15 min', '30 min']);
    await page.getByRole('option', { name: '2 min', exact: true }).click();
    const inactivity = surface === 'ficha' ? page.getByRole('switch', { name: 'Caducar sesión', exact: true }) : page.locator('#grupos-chat-inactivity-on');
    if (!await inactivity.isChecked()) await inactivity.click();
    // Los minutos se escriben, como en Voice, en la ficha y en Contact Center (DD-184 §3): 45 no estaba en el catálogo.
    await page.locator(`#${prefix}-chat-inactivity`).fill('45');
    await page.locator(`#${prefix}-chat-inactivity`).press('Tab');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => stored(page, surface)).toMatchObject({ phoneQueue: { transferSec: 120 }, chat: { inactivityMinutes: 45 } });
  });

  test(`${surface}: cola Variable nace en 2, admite de 1 a 10 con un decimal; Fija, sin tope y con los miles con punto`, async ({ page }) => {
    await goto(page, route);
    // En la ficha, el modo va en tarjetas de radio (DD-204); en Contact Center, en su desplegable de fila de ajuste.
    const modo = (nombre: 'Fija' | 'Variable') =>
      surface === 'ficha'
        ? page.locator('#group-channel-phone').getByRole('radiogroup', { name: 'Tamaño de cola', exact: true }).locator('label', { hasText: nombre }).click()
        : pickSelectOption(page, page.locator('#grupos-phone-queue-type'), nombre);
    await modo('Variable');
    const size = page.locator(`#${prefix}-phone-queue-size`);
    await expect(size).toHaveValue('2');
    // Un decimal como mucho (DD-275); en la ficha se escribe con coma: 2,5.
    await size.fill(surface === 'ficha' ? '2,55' : '2.55'); await size.press('Tab');
    await expect(size).toHaveAttribute('aria-invalid', 'true');
    // Mal escrita, «Guardar» se apaga, en la ficha (DD-219) y en Contact Center.
    await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled();
    if (surface === 'ficha') {
      await size.fill('11'); await size.press('Tab');
      await expect(size).toHaveAttribute('aria-invalid', 'true');
      await size.fill('2,5'); await size.press('Tab');
      await expect(size).toHaveValue('2,5');
      await expect(size).not.toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#group-channel-phone')).toContainText('Número de conversaciones en cola por cada agente conectado.');
    } else {
      await expect(size).toHaveAttribute('max', '10');
      await size.fill('11'); await size.press('Tab');
      await expect(size).toHaveValue('10');
    }
    await modo('Fija');
    // En la ficha, cambiar de modo sustituye el campo por otro, y `fill` va en dos pasos, el foco y el texto: si la
    // sustitución cae entre los dos, el texto no llega a ningún campo. Se espera a lo que solo dice el campo nuevo.
    if (surface === 'ficha') await expect(page.locator('#group-channel-phone')).toContainText('Introduce un entero mayor que cero.');
    else await expect(size).not.toHaveAttribute('max', /./);
    await size.fill('1000000'); await size.press('Tab');
    await expect(size).toHaveValue('1.000.000');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => stored(page, surface)).toMatchObject({ phoneQueue: { queueSizeType: 'fixed', queueSize: 1000000 } });
  });
}

async function stored(page: Page, surface: 'ficha' | 'defaults') {
  return page.evaluate(s => {
    const data = JSON.parse(localStorage.getItem(s === 'ficha' ? 'sc-groups' : 'sc-group-defaults') ?? '[]');
    return s === 'ficha' ? data.find((g: { id: number }) => g.id === 11) : data[0];
  }, surface);
}

test('los tiempos guardados fuera del catálogo permanecen al editar otro campo, sin borrar agendas ni enlaces', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('d3-seeded')) return;
    sessionStorage.setItem('d3-seeded', '1');
    localStorage.setItem('sc-groups-v', '4');
    localStorage.setItem('sc-groups', JSON.stringify([{ id: 11, code: '20011', name: 'Tiempos anteriores', phone: '917945449', priority: 'Baja', channels: ['phone', 'chat', 'whatsapp'], strategy: 'Balanceada', schedules: [2], advanced: { whatsappNumber: '+34 900 100 200', transferSec: 11, maxQueueWaitSec: 99, serviceLevelSec: 33, wrapUpSec: 0 }, chat: { closeOnInactivity: true, inactivityMinutes: 17 } }]));
    localStorage.setItem('sc-group-agent-links-v', '1');
    localStorage.setItem('sc-group-agent-links', JSON.stringify([{ agentId: 1, groupId: 11, channels: ['phone', 'chat'], active: false, levels: { phone: 10, chat: 1 } }]));
  });
  await goto(page, 'admin/grupos/editar/11?seccion=distribucion');
  await expect(page.locator('#group-phone-transfer')).toHaveText('11 s');
  await expect(page.locator('#group-phone-max-wait')).toHaveText('99 s');
  await expect(page.locator('#group-wrap-up')).toHaveText('0 s');
  await expect(page.locator('#group-chat-inactivity')).toHaveValue(/^17/);
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled();
  await pickSelectOption(page, page.locator('#group-phone-transfer'), '20 s');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => stored(page, 'ficha')).toMatchObject({ schedules: [2], phoneQueue: { transferSec: 20, maxQueueWaitSec: 99, serviceLevelSec: 33 }, chat: { inactivityMinutes: 17 }, advanced: { wrapUpSec: 0 } });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sc-group-agent-links') ?? '[]'))).toEqual([{ agentId: 1, groupId: 11, channels: ['phone', 'chat'], active: false, levels: { phone: 10, chat: 1 } }]);
  expect(await page.evaluate(() => [localStorage.getItem('sc-groups-v'), localStorage.getItem('sc-group-agent-links-v')])).toEqual(['4', '1']);
});

test('Web Chat y WhatsApp guardan horarios independientes y solo ofrecen los activos', async ({ page }) => {
  await goto(page, 'admin/grupos/editar/11?seccion=distribucion');
  // Sin número, WhatsApp no pinta su horario (revisión de grupos, 2026-10-06).
  await pickSelectOption(page, page.locator('#group-chat-whatsapp'), '+34 900 100 200');
  for (const channel of ['chat', 'whatsapp']) {
    const select = page.locator(`#group-${channel}-schedule`);
    await expect(select).toHaveText('Siempre');
    await select.click();
    await expect(page.getByRole('option', { name: 'Horario de verano', exact: true })).toHaveCount(0);
    await page.getByRole('option', { name: channel === 'chat' ? 'Turno de mañana' : 'Turno de tarde', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => stored(page, 'ficha')).toMatchObject({ chat: { attendanceScheduleIds: { chat: 2, whatsapp: 3 } } });
  await page.reload();
  await expect(page.locator('#group-chat-schedule')).toHaveText('Turno de mañana');
  await pickSelectOption(page, page.locator('#group-whatsapp-schedule'), 'Siempre');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => stored(page, 'ficha')).toMatchObject({ chat: { attendanceScheduleIds: { chat: 2, whatsapp: null } } });
});

test('música: elegir, cambiar y quitar deja un solo archivo con su reproductor y recupera el estado vacío', async ({ page }) => {
  await goto(page, 'admin/grupos/editar/11?seccion=distribucion');
  const music = page.getByRole('group', { name: 'Música de espera/transferencia', exact: true });
  // El campo de audio propio: «Elegir» y la zona de soltar, sin «Subir» ni «Cancelar».
  await expect(music.getByRole('button', { name: 'Elegir', exact: true })).toBeVisible();
  await expect(music.getByRole('button', { name: 'Subir', exact: true })).toHaveCount(0);
  await expect(music.locator('audio')).toHaveCount(0);
  const input = page.locator('#group-hold-music-upload');
  await input.setInputFiles({ name: 'espera.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFFdemo') });
  // Elegido: su nombre, la ✕ para quitarlo y el reproductor debajo.
  await expect(music.getByText('espera.wav', { exact: true })).toBeVisible();
  await expect(music.getByRole('button', { name: 'Quitar archivo' })).toBeVisible();
  await expect(music.locator('audio')).toHaveCount(1);
  await expect(music.getByText('o suelta aquí el archivo.')).toHaveCount(0);
  // Un solo archivo: elegir otro lo sustituye.
  await input.setInputFiles({ name: 'otra.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFFdemo') });
  await expect(music.getByText('otra.wav', { exact: true })).toBeVisible();
  await expect(music.getByText('espera.wav', { exact: true })).toHaveCount(0);
  await expect(music.locator('audio')).toHaveCount(1);
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => stored(page, 'ficha')).toMatchObject({ announcements: { holdMusicFile: { name: 'otra.wav', size: 8 } } });
  // Al volver, lo guardado sale con su nombre y su reproductor.
  await page.reload();
  await expect(music.getByText('otra.wav', { exact: true })).toBeVisible();
  await expect(music.locator('audio')).toHaveCount(1);
  await music.getByRole('button', { name: 'Quitar archivo' }).click();
  await expect(music.getByText('otra.wav', { exact: true })).toHaveCount(0);
  await expect(music.locator('audio')).toHaveCount(0);
  await expect(music.getByText('o suelta aquí el archivo.')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => stored(page, 'ficha')).toMatchObject({ announcements: { holdMusicFile: null } });
});


test('una cola Variable antigua fuera de rango se conserva al abrir y exige corregirla antes de guardar', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('d3-invalid')) return;
    sessionStorage.setItem('d3-invalid', '1');
    localStorage.setItem('sc-groups-v', '4');
    localStorage.setItem('sc-groups', JSON.stringify([{ id: 11, code: '20011', name: 'Cola anterior', phone: '917945449', priority: 'Baja', channels: ['phone'], strategy: 'Balanceada', phoneQueue: { queueSizeType: 'per_agent', queueSize: 25, transferSec: 10, maxQueueWaitSec: 30, serviceLevelSec: 20 } }]));
  });
  await goto(page, 'admin/grupos/editar/11?seccion=distribucion');
  const size = page.locator('#group-phone-queue-size');
  await expect(size).toHaveValue('25');
  await expect(size).toHaveAttribute('aria-invalid', 'true');
  await pickSelectOption(page, page.locator('#group-phone-transfer'), '20 s');
  // Con la cola mal, «Guardar» sigue apagado aunque haya un cambio (DD-219); Ctrl+S no guarda y lleva a la cola.
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled();
  await page.keyboard.press('ControlOrMeta+s');
  await expect(size).toBeFocused();
  expect(await stored(page, 'ficha')).toMatchObject({ phoneQueue: { queueSize: 25, transferSec: 10 } });
  await size.fill('10'); await size.press('Tab');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => stored(page, 'ficha')).toMatchObject({ phoneQueue: { queueSize: 10, transferSec: 20 } });
});

import { expect, test, type Locator, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto, openKebabAction } from './helpers';

/**
 * HORARIOS, ESTRESADOS POR LA PANTALLA (DD-271, DD-272).
 *
 * El modelo tiene su prueba pura (`scripts/__tests__/horarios.test.mjs`: la semana, sus límites y el turno de noche). Esta
 * es la otra mitad: que lo que el usuario hace en el mapa de la semana llega al modelo y vuelve a la pantalla. Cada prueba
 * hace el gesto (arrastrar, un clic, escribir las horas) y lee el resultado en las barras de cada día, que dicen sus horas a
 * quien no ve el mapa (`aria-label`), no en el almacén.
 *
 * El editor es solo la semana: los festivos y las fechas especiales se llevan en Calendarios.
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

const CREAR = 'admin/horarios/crear';
const POSTVENTA = 'admin/horarios/editar/9';
const TURNO_NOCHE = 'admin/horarios/editar/4';

const pista = (page: Page, dia: number): Locator => page.locator(`.pista[data-dia="${dia}"]`);
const fila = (page: Page, dia: number): Locator => page.locator('.sv__filas > .fila').nth(dia);
const barras = (page: Page, dia: number): Locator => pista(page, dia).locator('.barra--movible');
/** Las franjas de un día como las oye quien no ve el mapa: «9:00–18:00». */
const franjas = (page: Page, dia: number): Promise<(string | null)[]> =>
  barras(page, dia).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
const globoHoras = (page: Page): Locator => page.locator('.p-popover .editor');
const hora = (page: Page, extremo: 0 | 1): Locator => globoHoras(page).locator('.editor__hora input').nth(extremo);
const guardar = (page: Page): Locator => page.locator('sc-top-bar').getByRole('button', { name: /^(Guardar|Crear horario)$/ });
const anuncio = (page: Page): Locator => page.locator('.sv [aria-live="polite"]');

/** La x de un minuto del día en la línea de un día: la escala va siempre de 00:00 a 24:00. */
async function enMinuto(page: Page, dia: number, minuto: number): Promise<{ x: number; y: number }> {
  const caja = (await pista(page, dia).boundingBox())!;
  return { x: caja.x + (minuto / 1440) * caja.width, y: caja.y + caja.height / 2 };
}

/**
 * Dibuja una franja de `desde` a `hasta` como quien arrastra: aprieta en su primera media hora y suelta en la última. El mapa
 * cuenta por medias horas enteras, la apretada y la de debajo del ratón incluidas.
 */
async function arrastrar(page: Page, dia: number, desde: number, hasta: number): Promise<void> {
  const a = await enMinuto(page, dia, desde + 10);
  const b = await enMinuto(page, dia, hasta - 10);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
}

async function clicEn(page: Page, dia: number, minuto: number): Promise<void> {
  const p = await enMinuto(page, dia, minuto);
  await page.mouse.click(p.x, p.y);
}

/** Escribe una hora en un campo del globo como quien teclea, y la da por buena con Intro. */
async function escribirHora(page: Page, extremo: 0 | 1, valor: string): Promise<void> {
  const campo = hora(page, extremo);
  await campo.click();
  await campo.press('Control+a');
  await campo.pressSequentially(valor, { delay: 20 });
  await campo.press('Enter');
}

async function abrirFranja(page: Page, dia: number, n = 0): Promise<void> {
  await barras(page, dia).nth(n).focus();
  await page.keyboard.press('Enter');
  await expect(globoHoras(page)).toBeVisible();
}

/**
 * Cierra el globo de horas con Esc, como quien lo deja. Primero espera a que esté abierto: un Esc que llega antes de que el
 * globo se abra no tiene nada que cerrar y el globo sale después (medido con la CPU a 1/6, como un runner del CI: 3 de 4
 * globos se quedaban abiertos; esperando, ninguno).
 */
async function cerrarGlobo(page: Page): Promise<void> {
  await expect(globoHoras(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(globoHoras(page)).toHaveCount(0);
}

/**
 * Contesta que no a la pregunta que sale tras la primera franja de la semana («¿Lo repites…?») con Esc. Desde DD-277 un clic
 * en el mapa con un globo abierto solo lo cierra; antes, además, dejaba una franja.
 */
async function contestarNo(page: Page): Promise<void> {
  await expect(page.locator('.p-confirmpopup')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.p-confirmpopup')).toHaveCount(0);
}

/* ── Dibujar ─────────────────────────────────────────────────────────────────────────────────────────────────── */

test('dibujar: arrastrar sobre un día deja una franja, y un clic en ella abre sus horas', async ({ page }) => {
  await goto(page, CREAR);
  await expect(page.locator('.sv__ayuda')).toHaveText(
    'Arrastra sobre un día para añadir una franja y haz clic en ella para escribir sus horas.',
  );
  await arrastrar(page, 0, 9 * 60, 12 * 60);
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–12:00']);
  // Con una franja, el mapa se explica solo.
  await expect(page.locator('.sv__ayuda')).toHaveCount(0);

  await barras(page, 0).first().click();
  await expect(globoHoras(page)).toBeVisible();
  await expect(hora(page, 0)).toHaveValue('09:00');
  await expect(hora(page, 1)).toHaveValue('12:00');
});

test('dibujar: un clic en un hueco deja media hora y abre sus horas; el mapa no se mueve aunque falte el nombre', async ({ page }) => {
  await goto(page, CREAR);
  const antes = (await page.locator('.sv').boundingBox())!.y;
  await clicEn(page, 1, 10 * 60 + 7);
  await expect.poll(() => franjas(page, 1)).toEqual(['10:00–10:30']);
  await expect(globoHoras(page)).toBeVisible();
  // El aviso del nombre va en la línea del título: debajo empujaba el mapa justo al primer clic.
  expect((await page.locator('.sv').boundingBox())!.y).toBe(antes);
});

test('dibujar: Ctrl+Z deshace el último gesto y Ctrl+Y lo rehace', async ({ page }) => {
  await goto(page, POSTVENTA);
  await arrastrar(page, 5, 10 * 60, 14 * 60);
  await expect.poll(() => franjas(page, 5)).toEqual(['10:00–14:00']);
  await page.keyboard.press('Control+z');
  await expect.poll(() => franjas(page, 5)).toEqual([]);
  await page.keyboard.press('Control+y');
  await expect.poll(() => franjas(page, 5)).toEqual(['10:00–14:00']);
});

/* ── Escribir las horas ──────────────────────────────────────────────────────────────────────────────────────── */

test('horas: se miran las dos juntas; al revés o de menos de 30 minutos lo dice el globo y la franja no cambia', async ({ page }) => {
  await goto(page, POSTVENTA);
  await abrirFranja(page, 0);

  await escribirHora(page, 1, '09:15');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveText('Una franja dura al menos 30 minutos');
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–18:00']);

  await escribirHora(page, 1, '08:00');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveText(
    'El fin va después del inicio. Para seguir de madrugada, añade otra franja al día siguiente desde las 00:00.',
  );
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–18:00']);

  // Empezando por el inicio, una franja que acaba antes del 9–18 de antes: la pareja escrita es la que cuenta.
  await escribirHora(page, 0, '07:00');
  await escribirHora(page, 1, '08:00');
  await expect.poll(() => franjas(page, 0)).toEqual(['7:00–8:00']);
});

test('horas: se escriben como se dicen («830», «20»); lo que no es una hora se queda escrito y el globo dice cómo (DD-278)', async ({ page }) => {
  await goto(page, POSTVENTA);
  await abrirFranja(page, 0);

  await escribirHora(page, 0, '830');
  await expect(hora(page, 0)).toHaveValue('08:30');
  await expect.poll(() => franjas(page, 0)).toEqual(['8:30–18:00']);

  await escribirHora(page, 1, '20');
  await expect.poll(() => franjas(page, 0)).toEqual(['8:30–20:00']);

  await escribirHora(page, 1, '25:00');
  await expect(hora(page, 1)).toHaveValue('25:00');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveText('Escribe la hora como 08:30');
  await expect.poll(() => franjas(page, 0)).toEqual(['8:30–20:00']);

  // Arreglarlo con la misma hora que ya tenía también quita el aviso.
  await escribirHora(page, 1, '20');
  await expect(hora(page, 1)).toHaveValue('20:00');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveCount(0);

  await escribirHora(page, 1, '2030');
  await expect.poll(() => franjas(page, 0)).toEqual(['8:30–20:30']);

  // Con un campo en rojo, una hora buena en el otro devuelve el primero a la hora que vale: no queda un rojo sin su aviso.
  await escribirHora(page, 0, '25:00');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveText('Escribe la hora como 08:30');
  await escribirHora(page, 1, '19');
  await expect.poll(() => franjas(page, 0)).toEqual(['8:30–19:00']);
  await expect(hora(page, 0)).toHaveValue('08:30');
  await expect(hora(page, 0)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveCount(0);

  // Vaciar el campo en rojo también quita el aviso: ya no queda texto que explicar.
  await escribirHora(page, 0, 'ocho');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveText('Escribe la hora como 08:30');
  await hora(page, 0).press('Control+a');
  await hora(page, 0).press('Backspace');
  await hora(page, 0).press('Enter');
  await expect(hora(page, 0)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(globoHoras(page).locator('.editor__aviso')).toHaveCount(0);
  await expect.poll(() => franjas(page, 0)).toEqual(['8:30–19:00']);

  // Un campo vaciado no se queda vacío si se cambia el otro: enseña la hora que se guarda.
  await escribirHora(page, 0, '9');
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–19:00']);
  await hora(page, 0).press('Control+a');
  await hora(page, 0).press('Backspace');
  await escribirHora(page, 1, '18');
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–18:00']);
  await expect(hora(page, 0)).toHaveValue('09:00');

  // El panel de horas y minutos no se abre al entrar en el campo: taparía el globo.
  await expect(page.locator('.p-datepicker-time-picker')).toHaveCount(0);
});

test('horas: «Añadir pausa» parte la franja, y en una de 30 minutos no sale', async ({ page }) => {
  await goto(page, POSTVENTA);
  await abrirFranja(page, 0);
  await globoHoras(page).getByRole('button', { name: /^(Añadir pausa|Partir a las)/ }).click();
  await expect.poll(async () => (await franjas(page, 0)).length).toBe(2);
  await cerrarGlobo(page);
  // De martes a jueves tenían el horario del lunes, pero cambiar uno ya no pregunta por los demás (DD-294): para eso, «Copiar el día».
  await expect(page.locator('.p-confirmpopup')).toHaveCount(0);
  await expect.poll(async () => (await franjas(page, 1)).length).toBe(1);

  await clicEn(page, 5, 10 * 60);
  await expect(globoHoras(page)).toBeVisible();
  await expect(globoHoras(page).locator('.editor__pausa')).toHaveCount(0);
});

/* ── Límites ─────────────────────────────────────────────────────────────────────────────────────────────────── */

test('límites: con 3 franjas, el «+» dice por qué no y dibujar otra enseña «Máximo 3» sin añadirla (DD-302)', async ({ page }) => {
  await goto(page, CREAR);
  for (const h of [1, 4, 7]) {
    await clicEn(page, 0, h * 60);
    await cerrarGlobo(page);
    // La primera franja de la semana pregunta si se repite de lunes a viernes.
    if (h === 1) await contestarNo(page);
  }
  await expect.poll(async () => (await franjas(page, 0)).length).toBe(3);
  // sc:cita-ok — el texto lleva ahora {{max}}, y en Repositorios sigue diciendo 3, su tope de franjas.
  await expect(fila(page, 0).getByRole('button', { name: 'El lunes ya tiene 3 franjas, el máximo' })).toBeDisabled();

  const a = await enMinuto(page, 0, 15 * 60 + 10);
  const b = await enMinuto(page, 0, 17 * 60 - 10);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  // sc:cita-ok — el texto lleva ahora {{max}}, y en Repositorios sigue diciendo 3, su tope de franjas.
  await expect(pista(page, 0).locator('.seleccion--no-cabe')).toHaveText('Máximo 3');
  await page.mouse.up();
  await expect.poll(async () => (await franjas(page, 0)).length).toBe(3);
  // sc:cita-ok — el texto lleva ahora {{max}}, y en Repositorios sigue diciendo 3, su tope de franjas.
  await expect(anuncio(page)).toHaveText('El lunes ya tiene 3 franjas, el máximo');
});

test('límites: la madrugada de un turno de noche ocupa una de las 3 franjas del día siguiente, como en Voice (DD-302)', async ({ page }) => {
  // «Turno de noche» abre cada día de 23:00 a 7:00: en el mapa, el martes ya tiene dos franjas (0:00–7:00 y 23:00–24:00).
  await goto(page, TURNO_NOCHE);
  await expect.poll(async () => (await franjas(page, 1)).length).toBe(2);
  // sc:cita-ok — el texto lleva ahora {{max}}, y en Repositorios sigue diciendo 3, su tope de franjas.
  await expect(fila(page, 1).getByRole('button', { name: 'El martes ya tiene 3 franjas, el máximo' })).toHaveCount(0);
  await arrastrar(page, 1, 9 * 60, 12 * 60);
  await expect.poll(async () => (await franjas(page, 1)).length).toBe(3);
  // sc:cita-ok — el texto lleva ahora {{max}}, y en Repositorios sigue diciendo 3, su tope de franjas.
  await expect(fila(page, 1).getByRole('button', { name: 'El martes ya tiene 3 franjas, el máximo' })).toBeDisabled();
});

test('descripción: en su caja con el rótulo «Descripción» encima, en un horario guardado y en uno nuevo (DD-293)', async ({ page }) => {
  for (const ruta of [POSTVENTA, 'admin/horarios/crear']) {
    await goto(page, ruta);
    // El rótulo visible es el del campo (no un aria-label suelto): el subtítulo editable de antes no lo tenía.
    await expect(page.locator('label[for="horario-description"]')).toHaveText('Descripción');
    const caja = page.getByRole('textbox', { name: 'Descripción' });
    await expect(caja).toBeVisible();
    // Se ve como un campo: con borde, como la descripción de Agendas, Festivos y Email.
    expect(await caja.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth))).toBeGreaterThan(0);
  }
  // El nombre se escribe en su campo, con su rótulo, y el título lo repite (DD-294, enmienda DD-272 §1).
  await expect(page.locator('label[for="horario-name"]')).toContainText('Nombre');
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Atención de tarde');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atención de tarde');
});

test('límites: el nombre llega a 60 caracteres y la descripción a 100', async ({ page }) => {
  await goto(page, POSTVENTA);
  await page.locator('#horario-name').fill('n'.repeat(80));
  await page.locator('#horario-description').fill('d'.repeat(150));
  await expect(page.locator('#horario-name')).toHaveValue('n'.repeat(60));
  await expect(page.locator('#horario-description')).toHaveValue('d'.repeat(100));
});

/* ── El turno de noche ───────────────────────────────────────────────────────────────────────────────────────── */

test('noche: 23:00–07:00 se ve en dos franjas, la del día y la de la madrugada del siguiente, y al guardar sigue igual', async ({ page }) => {
  await goto(page, TURNO_NOCHE);
  await expect.poll(() => franjas(page, 1)).toEqual(['0:00–7:00', '23:00–24:00']);
  // Al pie, la semana como se guarda y como la lee la lista: la noche entera, no sus dos trozos.
  await expect(page.locator('.semana-pie__semana')).toHaveText(/^L–\u2060?D 23:00–\u2060?07:00$/);

  await page.locator('#horario-description').fill('Guardias de noche');
  await page.keyboard.press('Control+s');
  await expect(page.getByText('Horario «Turno de noche» actualizado')).toBeVisible();
  await goto(page, 'admin/horarios');
  await goto(page, TURNO_NOCHE);
  await expect(page.locator('#horario-description')).toHaveValue('Guardias de noche');
  await expect.poll(() => franjas(page, 1)).toEqual(['0:00–7:00', '23:00–24:00']);
});

/* ── Repetir y dónde se aplica ───────────────────────────────────────────────────────────────────────────────── */

test('«Copiar el día» lleva las franjas de un día a los que se marquen; «Laborables» y «Fin de semana» los marcan de una', async ({ page }) => {
  await goto(page, POSTVENTA);
  await fila(page, 4).hover();
  await fila(page, 4).getByRole('button', { name: 'Copiar el viernes a otros días' }).click();
  const copia = page.locator('.p-popover .copia');
  // Los siete días en una fila; el de origen, apagado.
  await expect(copia.getByRole('button', { name: 'Viernes' })).toHaveAttribute('data-p-disabled', 'true');
  await expect(copia.getByRole('button', { name: 'Copiar', exact: true })).toBeDisabled();
  await copia.getByRole('button', { name: 'Sábado' }).click();
  await copia.getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect.poll(() => franjas(page, 5)).toEqual(['9:00–15:00']);
  await expect.poll(() => franjas(page, 6)).toEqual([]);

  await fila(page, 4).hover();
  await fila(page, 4).getByRole('button', { name: 'Copiar el viernes a otros días' }).click();
  // El sábado ya tiene las horas del viernes: marcado y apagado.
  await expect(copia.getByRole('button', { name: 'Sábado, ya con estas horas' })).toHaveAttribute('data-p-disabled', 'true');
  await copia.getByRole('button', { name: 'Fin de semana', exact: true }).click();
  await expect(copia.getByRole('button', { name: 'Domingo' })).toHaveAttribute('aria-pressed', 'true');
  await expect(copia.getByRole('button', { name: 'Lunes' })).toHaveAttribute('aria-pressed', 'false');
  await copia.getByRole('button', { name: 'Laborables', exact: true }).click();
  await expect(copia.getByRole('button', { name: 'Lunes' })).toHaveAttribute('aria-pressed', 'true');
  await expect(copia.getByRole('button', { name: 'Domingo' })).toHaveAttribute('aria-pressed', 'false');
  await copia.getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–15:00']);
});

test('horas por día y total de la semana: al lado de cada día y en el resumen, cortas («3 h 30»), con la leyenda del mapa (DD-294)', async ({ page }) => {
  await goto(page, POSTVENTA);
  const total = page.locator('.semana-pie__total');
  await expect(fila(page, 0).locator('.fila__horas')).toHaveText('9 h');
  await expect(fila(page, 4).locator('.fila__horas')).toHaveText('6 h');
  await expect(fila(page, 5).locator('.fila__horas')).toHaveText('');
  await expect(total).toContainText('42 h a la semana');
  await expect(page.locator('.sv__leyenda')).toContainText('En hora');
  await expect(page.locator('.sv__leyenda')).toContainText('Fuera de hora');
  // Dibujar en el sábado lo suma al momento.
  await arrastrar(page, 5, 10 * 60, 13 * 60 + 30);
  await expect(fila(page, 5).locator('.fila__horas')).toHaveText('3 h 30');
  await expect(total).toContainText('45 h 30 a la semana');
  // La columna de horas mide lo mismo en todos los días, tengan horas o no: el «+» no se mueve.
  const xs = await page.locator('.fila__horas').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(xs).size).toBe(1);
});

test('«Aplicado en», en el resumen: un grupo solo es su enlace, y los sitios de Voice abren su lista (DD-302)', async ({ page }) => {
  await goto(page, POSTVENTA);
  const usos = page.locator('.datos .resumen__usos');
  await expect(usos.locator('.aplicado__clave')).toContainText('Aplicado en');
  await expect(usos.locator('.aplicado__valor')).toHaveText(/^\s*Reclamaciones y 3 sitios de Voice\s*$/);
  await expect(usos.getByRole('link', { name: 'Reclamaciones' })).toHaveAttribute('href', /\/admin\/grupos\/editar\/12$/);
  await usos.getByRole('button', { name: /sitios de Voice$/ }).click();
  const lista = page.locator('.p-popover .usos');
  await expect(lista).toBeVisible();
  // Los de IVR son los nodos del Diseñador VUI que lo siguen (DD-303); Memory, de ejemplo por id (`horario-voz.ts`).
  await expect(lista.getByRole('listitem')).toHaveText([
    'IVR › Postventa Barcelona › Atención de postventa',
    'IVR › Postventa Barcelona › Fuera de horario',
    'Memory › Recordatorio de citas',
  ]);
});

/* ── Guardar ─────────────────────────────────────────────────────────────────────────────────────────────────── */

test('guardar: «Descartar cambios» vuelve atrás, Ctrl+S guarda, y duplicar copia la semana', async ({ page }) => {
  await goto(page, POSTVENTA);
  await page.locator('#horario-name').fill('Postventa 2');
  await page.locator('sc-top-bar').getByRole('button', { name: 'Descartar cambios', exact: true }).click();
  await expect(page.locator('#horario-name')).toHaveValue('Postventa');
  await expect(guardar(page)).toBeDisabled();

  await page.locator('#horario-name').fill('Postventa nueva');
  await page.keyboard.press('Control+s');
  await expect(page.getByText('Horario «Postventa nueva» actualizado')).toBeVisible();

  await goto(page, 'admin/horarios');
  await openKebabAction(page, 'Postventa nueva', 'Duplicar');
  await expect(page.locator('#horario-name')).toHaveValue(/Postventa nueva \(1\)/);
  await expect.poll(() => franjas(page, 4)).toEqual(['9:00–15:00']);
});

test('guardar un horario en uso: el aviso dice dónde se usa, con Cancelar y Guardar y sin «Guardar como copia» (DD-302)', async ({ page }) => {
  await goto(page, POSTVENTA);
  await arrastrar(page, 5, 10 * 60, 14 * 60);
  await guardar(page).click();
  const aviso = page.locator('.p-dialog');
  await expect(aviso).toContainText('Para probar otras horas sin cambiarlo, duplícalo desde la lista.');
  await expect(aviso.getByRole('button', { name: 'Guardar como copia' })).toHaveCount(0);
  await aviso.getByRole('button', { name: 'Cancelar' }).click();
  await expect(aviso).toHaveCount(0);
  // Cancelar no guarda: el cambio sigue ahí, por guardar.
  await expect.poll(() => franjas(page, 5)).toEqual(['10:00–14:00']);
  await expect(page.locator('sc-top-bar').getByRole('button', { name: 'Descartar cambios' })).toBeVisible();

  await guardar(page).click();
  await page.locator('.p-dialog').getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.locator('sc-top-bar').getByRole('button', { name: 'Descartar cambios' })).toHaveCount(0);
});

test('guardado con la forma de antes («L-V 09:00–18:00»): abre con esa semana', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('sembrado')) return;
    sessionStorage.setItem('sembrado', '1');
    localStorage.setItem(
      'sc-horarios-repo',
      // sc:cita-ok — es el dato que guardaba la versión de antes, no la ayuda de interfaz que se retiró.
      JSON.stringify([{ id: 1, name: 'De antes', schedule: 'L-V 09:00–18:00', timezone: 'Europe/Madrid', description: '', status: 'active' }]),
    );
    localStorage.setItem('sc-horarios-repo-v', '1');
  });
  await goto(page, 'admin/horarios/editar/1');
  await expect(page.locator('#horario-name')).toHaveValue('De antes');
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–18:00']);
  await expect.poll(() => franjas(page, 4)).toEqual(['9:00–18:00']);
  await expect.poll(() => franjas(page, 5)).toEqual([]);
});

/* ── Lo que el estrés de la pantalla encontró (DD-277) ───────────────────────────────────────────────────────── */

test('globos: un clic en el mapa para cerrar un globo no deja una franja; arrastrar con el globo abierto sí dibuja', async ({ page }) => {
  await goto(page, POSTVENTA);
  await abrirFranja(page, 0);
  await clicEn(page, 5, 15 * 60 + 7);
  await expect(globoHoras(page)).toHaveCount(0);
  await expect.poll(() => franjas(page, 5)).toEqual([]);

  // Arrastrar y volver a donde se empezó es un clic: tampoco deja franja.
  await abrirFranja(page, 0);
  const ida = await enMinuto(page, 5, 15 * 60 + 7);
  const vuelta = await enMinuto(page, 5, 17 * 60);
  await page.mouse.move(ida.x, ida.y);
  await page.mouse.down();
  await page.mouse.move(vuelta.x, vuelta.y, { steps: 6 });
  await page.mouse.move(ida.x, ida.y, { steps: 6 });
  await page.mouse.up();
  await expect(globoHoras(page)).toHaveCount(0);
  await expect.poll(() => franjas(page, 5)).toEqual([]);

  await abrirFranja(page, 0);
  await arrastrar(page, 6, 10 * 60, 12 * 60);
  await expect.poll(() => franjas(page, 6)).toEqual(['10:00–12:00']);
});

test('deshacer: Ctrl+Z deshace el gesto del mapa sin devolver el nombre ni la descripción escritos después', async ({ page }) => {
  await goto(page, POSTVENTA);
  await arrastrar(page, 5, 10 * 60, 14 * 60);
  await expect.poll(() => franjas(page, 5)).toEqual(['10:00–14:00']);
  await page.locator('#horario-name').fill('Postventa Norte');
  await page.locator('#horario-description').fill('Atención de postventa del canal Norte');
  await page.locator('#horario-description').blur();
  await page.keyboard.press('Control+z');
  await expect.poll(() => franjas(page, 5)).toEqual([]);
  await expect(page.locator('#horario-name')).toHaveValue('Postventa Norte');
  await expect(page.locator('#horario-description')).toHaveValue('Atención de postventa del canal Norte');
});

test('deshacer: «Descartar cambios» se recupera con Ctrl+Z', async ({ page }) => {
  await goto(page, POSTVENTA);
  await arrastrar(page, 5, 10 * 60, 14 * 60);
  await page.locator('#horario-name').fill('Postventa Norte');
  await page.locator('#horario-name').blur();
  await page.locator('sc-top-bar').getByRole('button', { name: 'Descartar cambios', exact: true }).click();
  await expect(page.locator('#horario-name')).toHaveValue('Postventa');
  await expect.poll(() => franjas(page, 5)).toEqual([]);
  await page.keyboard.press('Control+z');
  await expect(page.locator('#horario-name')).toHaveValue('Postventa Norte');
  await expect.poll(() => franjas(page, 5)).toEqual(['10:00–14:00']);
});

test('nombre: el primer clic en el mapa de un horario nuevo no lo dice en rojo; escribirlo y borrarlo, sí', async ({ page }) => {
  await goto(page, CREAR);
  await expect(page.locator('#horario-name')).toBeFocused();
  await clicEn(page, 0, 9 * 60 + 7);
  await expect(globoHoras(page)).toBeVisible();
  // La ayuda dice que falta, en gris: el campo no está en rojo.
  await expect(page.locator('#horario-name-msg')).toContainText('El nombre es obligatorio');
  await expect(page.locator('#horario-name')).not.toHaveAttribute('aria-invalid', 'true');
  await cerrarGlobo(page);

  await page.locator('#horario-name').fill('A');
  await page.locator('#horario-name').fill('');
  await page.locator('#horario-name').blur();
  await expect(page.locator('#horario-name-msg')).toContainText('El nombre es obligatorio');
  await expect(page.locator('#horario-name')).toHaveAttribute('aria-invalid', 'true');
});

test('foco: tras borrar una franja con Supr o con la papelera, el foco no se pierde; Tab al final del globo lo cierra', async ({ page }) => {
  await goto(page, POSTVENTA);
  await barras(page, 1).first().focus();
  await page.keyboard.press('Delete');
  await expect.poll(() => franjas(page, 1)).toEqual([]);
  await expect(fila(page, 1).getByRole('button', { name: 'Añadir franja el martes' })).toBeFocused();

  await abrirFranja(page, 2);
  await globoHoras(page).getByRole('button', { name: /^Eliminar franja/ }).click();
  await expect.poll(() => franjas(page, 2)).toEqual([]);
  await expect(fila(page, 2).getByRole('button', { name: 'Añadir franja el miércoles' })).toBeFocused();

  await abrirFranja(page, 0);
  await globoHoras(page).getByRole('button', { name: 'Añadir pausa' }).focus();
  await page.keyboard.press('Tab');
  await expect(globoHoras(page)).toHaveCount(0);
  await expect(barras(page, 0).first()).toBeFocused();
});

/* ── Las recomendaciones del estrés (DD-281) ─────────────────────────────────────────────────────────────────── */

/** La opacidad con la que se ve algo: la suya por la de cada caja que lo contiene. */
const opacidad = (l: Locator): Promise<number> =>
  l.evaluate((el) => {
    let o = 1;
    for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  });

test('franja corta: a 1.280, un clic en cualquier punto de una franja de 30 minutos abre sus horas sin cambiarla', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await goto(page, CREAR);
  await clicEn(page, 1, 10 * 60 + 7);
  await expect.poll(() => franjas(page, 1)).toEqual(['10:00–10:30']);
  await cerrarGlobo(page);
  const barra = barras(page, 1).first();
  const caja = (await barra.boundingBox())!;
  // Cada borde que se agarra, como mucho un tercio de la franja: queda cuerpo en medio.
  for (const asa of await barra.locator('.asa').all()) {
    expect((await asa.boundingBox())!.width).toBeLessThanOrEqual(caja.width / 3 + 0.5);
  }
  // Pegado al borde de la izquierda, en medio y pegado al de la derecha: los tres abren las horas.
  for (const x of [caja.x + 2, caja.x + caja.width / 2, caja.x + caja.width - 2]) {
    await page.mouse.click(x, caja.y + caja.height / 2);
    await expect(globoHoras(page)).toBeVisible();
    await expect(hora(page, 0)).toHaveValue('10:00');
    await cerrarGlobo(page);
  }
  await expect.poll(() => franjas(page, 1)).toEqual(['10:00–10:30']);
});

test('«+»: sin el ratón encima, cada día enseña su «+»; «Copiar el día» sale al pasar por la fila', async ({ page }) => {
  await goto(page, POSTVENTA);
  await page.mouse.move(0, 0);
  for (let dia = 0; dia < 7; dia++) {
    expect(await opacidad(fila(page, dia).locator('.fila__acciones sc-button').first())).toBe(1);
    expect(await opacidad(fila(page, dia).locator('.fila__copiar'))).toBe(0);
  }
  await fila(page, 2).hover();
  await expect.poll(() => opacidad(fila(page, 2).locator('.fila__copiar'))).toBe(1);
});

test('«Copiar el día»: los días que ya tienen esas horas salen marcados y apagados; copiar no los cuenta (DD-294)', async ({ page }) => {
  await goto(page, POSTVENTA);
  await fila(page, 0).hover();
  await fila(page, 0).getByRole('button', { name: 'Copiar el lunes a otros días' }).click();
  const copia = page.locator('.p-popover .copia');
  for (const dia of ['Lunes', 'Martes', 'Miércoles', 'Jueves']) {
    const boton = copia.getByRole('button', { name: new RegExp(`^${dia}`) });
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    await expect(boton).toHaveAttribute('data-p-disabled', 'true');
  }
  await expect(copia.getByRole('button', { name: 'Martes, ya con estas horas' })).toBeVisible();
  await expect(copia.getByRole('button', { name: 'Copiar', exact: true })).toBeDisabled();
  // «Laborables» solo añade el viernes, el único que falta.
  await copia.getByRole('button', { name: 'Laborables', exact: true }).click();
  await expect(copia.getByRole('button', { name: 'Viernes' })).toHaveAttribute('aria-pressed', 'true');
  await copia.getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect.poll(() => franjas(page, 4)).toEqual(['9:00–18:00']);
});

test('×: sale al pasar por una franja ancha, junto a sus horas; la quita, Ctrl+Z la devuelve; con un globo abierto solo lo cierra (DD-294)', async ({ page }) => {
  await goto(page, POSTVENTA);
  const quitar = pista(page, 0).locator('.barra__quitar');
  await page.mouse.move(0, 0);
  expect(await opacidad(quitar)).toBe(0);
  await barras(page, 0).first().hover({ position: { x: 30, y: 10 } });
  await expect.poll(() => opacidad(quitar)).toBe(1);
  // Lejos de los dos bordes que se agarran: entre la × y cada borde queda al menos su asa.
  const barra = (await barras(page, 0).first().boundingBox())!;
  const x = (await quitar.boundingBox())!;
  expect(x.x + x.width).toBeLessThan(barra.x + barra.width - 7);
  expect(x.x).toBeGreaterThan(barra.x + barra.width / 2);

  // Con el globo de horas de otra franja abierto, el clic en la × solo lo cierra.
  await abrirFranja(page, 1);
  await quitar.click({ force: true });
  await expect(globoHoras(page)).toBeHidden();
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–18:00']);

  await barras(page, 0).first().hover({ position: { x: 30, y: 10 } });
  await quitar.click();
  await expect.poll(() => franjas(page, 0)).toEqual([]);
  await expect(globoHoras(page)).toBeHidden();
  await page.keyboard.press('Control+z');
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–18:00']);
});

test('×: una franja estrecha no la lleva (caería donde se pulsa para abrir sus horas)', async ({ page }) => {
  await goto(page, POSTVENTA);
  await arrastrar(page, 5, 10 * 60, 11 * 60);
  await page.keyboard.press('Escape');
  await expect.poll(() => franjas(page, 5)).toEqual(['10:00–11:00']);
  await expect(pista(page, 5).locator('.barra__quitar')).toHaveCount(0);
});

test('clic derecho: en una franja, editar, copiar el día o eliminarla; en un hueco, añadir ahí o vaciar el día (DD-294)', async ({ page }) => {
  await goto(page, POSTVENTA);
  // El mismo menú de las filas de las tablas (DD-96), junto al puntero.
  const menu = page.locator('.rules-kebab-menu');
  const b = (await barras(page, 1).first().boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await expect(menu.getByRole('menuitem')).toHaveText(['Editar horas', 'Copiar el martes a otros días', 'Eliminar franja']);
  const caja = (await menu.boundingBox())!;
  expect(Math.abs(caja.x - (b.x + b.width / 2))).toBeLessThan(4);
  await menu.getByRole('menuitem', { name: 'Eliminar franja' }).click();
  await expect.poll(() => franjas(page, 1)).toEqual([]);

  // En el hueco de un día con franjas: añadir ahí abre sus horas; vaciar deja el día sin nada.
  const hueco = await enMinuto(page, 2, 20 * 60 + 10);
  await page.mouse.click(hueco.x, hueco.y, { button: 'right' });
  await expect(menu.getByRole('menuitem')).toHaveText(['Añadir franja aquí', 'Copiar el miércoles a otros días', 'Vaciar el miércoles']);
  await menu.getByRole('menuitem', { name: 'Añadir franja aquí' }).click();
  await expect(globoHoras(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => franjas(page, 2)).toEqual(['9:00–18:00', '20:00–20:30']);
  const otro = await enMinuto(page, 2, 22 * 60 + 10);
  await page.mouse.click(otro.x, otro.y, { button: 'right' });
  await menu.getByRole('menuitem', { name: 'Vaciar el miércoles' }).click();
  await expect.poll(() => franjas(page, 2)).toEqual([]);

  // En un día vacío, solo añadir.
  const vacio = await enMinuto(page, 6, 10 * 60);
  await page.mouse.click(vacio.x, vacio.y, { button: 'right' });
  await expect(menu.getByRole('menuitem')).toHaveText(['Añadir franja aquí']);
  await page.keyboard.press('Escape');
});

test('hora rechazada: el globo no se cierra con un clic fuera, en el mapa ni con Tab; Esc la descarta', async ({ page }) => {
  await goto(page, POSTVENTA);
  await abrirFranja(page, 0);
  await escribirHora(page, 1, '08:00');
  const aviso = globoHoras(page).locator('.editor__aviso');
  await expect(aviso).toHaveText('El fin va después del inicio. Para seguir de madrugada, añade otra franja al día siguiente desde las 00:00.');
  await expect(globoHoras(page).locator('.editor__salida')).toHaveText('Corrígela o pulsa Esc para dejarla como estaba.');

  // Un clic en el mapa: ni cierra el globo ni deja una franja; el foco vuelve a la hora que falla.
  await clicEn(page, 5, 10 * 60 + 7);
  await expect(globoHoras(page)).toBeVisible();
  await expect.poll(() => franjas(page, 5)).toEqual([]);
  await expect(hora(page, 1)).toBeFocused();
  // Un clic fuera del mapa, tampoco.
  await page.locator('.sv__ejes').click({ position: { x: 5, y: 5 } });
  await expect(globoHoras(page)).toBeVisible();
  // Tab al final del globo, tampoco.
  await globoHoras(page).getByRole('button', { name: 'Añadir pausa' }).focus();
  await page.keyboard.press('Tab');
  await expect(globoHoras(page)).toBeVisible();
  // Esc la descarta: el globo se cierra y la franja sigue como estaba.
  await page.keyboard.press('Escape');
  await expect(globoHoras(page)).toHaveCount(0);
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–18:00']);

  // Lo escrito sin Intro también cuenta: se lee al ir a cerrar el globo.
  await abrirFranja(page, 0);
  await hora(page, 1).click();
  await hora(page, 1).press('Control+a');
  await hora(page, 1).pressSequentially('7', { delay: 20 });
  await clicEn(page, 5, 10 * 60 + 7);
  await expect(globoHoras(page)).toBeVisible();
  await expect(aviso).toBeVisible();
  await expect.poll(() => franjas(page, 5)).toEqual([]);
  // Y con un clic fuera del mapa.
  await page.keyboard.press('Escape');
  await expect(globoHoras(page)).toHaveCount(0);
  await abrirFranja(page, 0);
  await hora(page, 1).click();
  await hora(page, 1).press('Control+a');
  await hora(page, 1).pressSequentially('7', { delay: 20 });
  await page.locator('.sv__ejes').click({ position: { x: 5, y: 5 } });
  await expect(globoHoras(page)).toBeVisible();
  await expect(aviso).toBeVisible();

  // Arreglada la hora, el globo vuelve a cerrarse con un clic en el mapa, que solo lo cierra (DD-277).
  await escribirHora(page, 1, '19');
  await expect.poll(() => franjas(page, 0)).toEqual(['9:00–19:00']);
  await expect(aviso).toHaveCount(0);
  await clicEn(page, 5, 10 * 60 + 7);
  await expect(globoHoras(page)).toHaveCount(0);
  await expect.poll(() => franjas(page, 5)).toEqual([]);
});

test('raya sobre una franja: enseña la hora por donde se partiría, sin tijeras', async ({ page }) => {
  await goto(page, POSTVENTA);
  // A las 10, lejos de la × que sale junto a las horas de la franja (cerca de ella no hay raya).
  const p = await enMinuto(page, 0, 10 * 60);
  await page.mouse.move(p.x - 20, p.y);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  const raya = pista(page, 0).locator('.guia--corte');
  await expect(raya).toHaveText('10:00');
  await expect(raya.locator('sc-icon')).toHaveCount(0);
});

test('pegar: Ctrl+V pega donde está el foco, no en el día bajo el ratón; sin foco en el mapa, bajo el ratón', async ({ page }) => {
  await goto(page, POSTVENTA);
  // El viernes, 9–15, copiado con el teclado; el ratón, parado sobre el domingo.
  await barras(page, 4).first().focus();
  await page.keyboard.press('Control+c');
  const domingo = await enMinuto(page, 6, 4 * 60);
  await page.mouse.move(domingo.x, domingo.y);
  await page.keyboard.press('Control+v');
  await expect.poll(() => franjas(page, 5)).toEqual(['9:00–15:00']);
  expect(await franjas(page, 6)).toEqual([]);

  // Con el foco fuera del mapa, pega en el día bajo el ratón.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(domingo.x + 5, domingo.y);
  await page.keyboard.press('Control+v');
  await expect.poll(() => franjas(page, 6)).toEqual(['9:00–15:00']);
});

/* ── En uso ──────────────────────────────────────────────────────────────────────────────────────────────────── */

test('en uso: borrar un horario que usa un grupo lo dice (y lo que pasa en Voice), lo suelta, y el siguiente horario no hereda su sitio', async ({ page }) => {
  await goto(page, 'admin/grupos/editar/12?seccion=distribucion');
  await expect(page.locator('#group-chat-schedule')).toHaveText('Postventa');
  await expect(page.getByText('L–J 09:00–18:00; V 09:00–15:00').first()).toBeVisible();

  await goto(page, 'admin/horarios');
  await page.getByRole('row').filter({ hasText: 'Postventa' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Eliminar/ }).click();
  await expect(page.getByText('Lo usa 1 grupo: se quedará sin horario y atenderá a cualquier hora.')).toBeVisible();
  // Los sitios de Voice que lo cargaron se quedan con sus horas: una IVR no se queda sin horario (DD-302).
  await expect(page.getByText('En Voice lo usan 3 sitios: se quedan con sus horas como propias.')).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).last().click();

  // Un horario nuevo: con el id del borrado libre, es el que lo heredaría.
  await page.locator('sc-top-bar').getByRole('button', { name: /^Nuevo horario/ }).click();
  await page.locator('#horario-name').fill('Recién creado');
  await arrastrar(page, 0, 9 * 60, 14 * 60);
  await page.locator('sc-top-bar').getByRole('button', { name: 'Crear horario', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/horarios\/editar\/\d+$/);

  await goto(page, 'admin/grupos/editar/12?seccion=distribucion');
  await expect(page.locator('#group-chat-schedule')).toHaveText('Siempre');
});

test('en uso: la ayuda de «Activo» de un calendario dice qué horarios lo aplican; la lista, en masculino', async ({ page }) => {
  await goto(page, 'admin/festivos/editar/1');
  await expect(page.locator('#festivos-activo-ayuda')).toHaveText(/^Lo aplican 2 horarios: apagado, dejarán de cerrar estos días\.$/);
  await goto(page, 'admin/festivos');
  await expect(page.getByRole('row').filter({ hasText: 'Festivos Barcelona' })).toContainText('Activo');
  await expect(page.getByRole('row').filter({ hasText: 'Festivos Barcelona' })).not.toContainText('Activa');
});

/* ── Anchos e idiomas ────────────────────────────────────────────────────────────────────────────────────────── */

// El editor llega a 1600 como mucho (como las fichas con resumen) y, más estrecho, nada se sale de la pantalla.
for (const ancho of [1024, 1340, 1440, 1920]) {
  test(`anchos: a ${ancho} no desborda y el editor llega a 1600 como mucho`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await goto(page, POSTVENTA);
    const inner = (await page.locator('.page__inner').first().boundingBox())!;
    expect(inner.width).toBeLessThanOrEqual(1600);
    const desborda = await page.evaluate(() => {
      const main = document.querySelector('main#main-content') as HTMLElement;
      return main.scrollWidth - main.clientWidth;
    });
    expect(desborda).toBeLessThanOrEqual(0);
  });
}

// Sin zona en la fase 1 (DD-302): se lee «Aplicado en» y los sitios de Voice, en cada idioma.
for (const [idioma, texto] of [['en', '3 places in Voice'], ['fr', '3 endroits dans Voice'], ['pt', '3 lugares no Voice']] as const) {
  test(`idiomas: en ${idioma}, sin claves sin traducir`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem('sc-language', l), idioma);
    await goto(page, POSTVENTA);
    await expect(page.locator('.datos').getByText(texto, { exact: true })).toBeVisible();
    const crudas = await page.locator('main').evaluate((m) => (m.textContent ?? '').match(/repositories\.[a-z_.]+/g) ?? []);
    expect(crudas).toEqual([]);
  });
}

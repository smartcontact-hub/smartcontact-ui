import { expect, test, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * LEY SAC TRAS LA REVISIÓN CON POSVENTA Y BI (DD-290). El monitor va en un iframe (`/embed/ley-sac`); la página solo pone
 * el título.
 *
 *   1. Arriba, lo del ejercicio entero (indicadores, actividad, mapa), que «Agrupar por» no cambia; debajo de él, lo que
 *      agrupa (gráficas y detalle). Sin comparación con el ejercicio anterior: no hay datos con qué hacerla.
 *   2. «Exportar» va en el panel del detalle y descarga esa tabla; la cabecera de la página no descarga nada.
 *   3. Cada indicador dice cómo se calcula en un tooltip, también con el teclado; sin modal de definiciones.
 *   4. A 1207 px de iframe, el más estrecho del Supervisor de producción, la actividad baja debajo de los indicadores.
 *   5. Las fechas las manda «Período» (DD-297): atajos a la izquierda del calendario, por defecto «Este año», y
 *      «Agrupar por» apaga lo que daría una sola barra. El calendario cabe en el iframe de un móvil.
 *   6. Los filtros se quedan arriba al bajar (DD-299): el iframe ocupa la ventana y el monitor hace scroll dentro. Lo que
 *      abren se cierra al clicar fuera del iframe, con Escape y al bajar, y sale por encima de la barra.
 */

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

const IFRAME = 'iframe.ley-sac__frame';

/* En esta rama, «Ley SAC» abre la copia de producción; la referencia, con `?ver=referencia`. */
async function abrir(page: Page) {
  await goto(page, 'ley-sac?ver=referencia');
  await expect(page.locator(`${IFRAME}.ley-sac__frame--ready`)).toBeVisible();
  return page.frameLocator(IFRAME);
}

test('lo del ejercicio va arriba, «Agrupar por» encima de lo que agrupa y sin comparar con el año anterior', async ({ page }) => {
  const f = await abrir(page);
  const y = async (selector: string) => (await f.locator(selector).first().boundingBox())!.y;
  const orden = [
    await y('.sac__kpis'),
    await y('sc-panel:has-text("Mapa de carga horaria")'),
    await y('.sac__grain'),
    await y('.sac__charts'),
    await y('sc-panel:has-text("Detalle por")'),
  ];
  expect(orden, 'indicadores, mapa, «Agrupar por», gráficas y detalle, de arriba abajo').toEqual([...orden].sort((a, b) => a - b));

  const cifras = async () => f.locator('.sac__kpi-value').allTextContents();
  const antes = await cifras();
  await f.locator('.sac__grain').getByRole('button', { name: 'Mes', exact: true }).click();
  await expect(f.locator('sc-panel', { hasText: 'Detalle por mes' })).toBeVisible();
  expect(await cifras(), '«Agrupar por» no cambia las cifras de los indicadores').toEqual(antes);

  /* Lo único con signo que queda en una tarjeta es lo que falta para el 95 %: ninguna variación interanual. */
  for (const texto of await f.locator('.sac__kpi').allTextContents()) {
    const sinAviso = texto.replace(/−[\d,]+ pp para el 95 %/, '');
    expect(sinAviso).not.toMatch(/[+−]\s?\d|trending|frente al mismo/);
  }
});

test('«Exportar» va con la tabla y descarga lo que se ve; la página no descarga nada', async ({ page }) => {
  const f = await abrir(page);
  await expect(page.getByRole('button', { name: 'Descargar informe' })).toHaveCount(0);

  const detalle = f.locator('sc-panel', { hasText: 'Detalle por hora' });
  const descarga = page.waitForEvent('download');
  await detalle.getByRole('button', { name: 'Exportar' }).click();
  const archivo = await descarga;
  /* El período va en el nombre: por defecto, «Este año», del 1 de enero a hoy. */
  const hoy = new Date();
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  expect(archivo.suggestedFilename()).toMatch(
    new RegExp(`^ley-sac_${hoy.getFullYear()}-01-01_${iso(hoy)}_hour_\\d{4}-\\d{2}-\\d{2}\\.xlsx$`),
  );

  const { default: ExcelJS } = await import('exceljs');
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(await archivo.path());
  const hoja = libro.worksheets[0]!;
  const cabecera = await detalle.locator('thead th').allTextContents();
  expect((hoja.getRow(1).values as unknown[]).slice(1)).toEqual(cabecera.map((t) => t.trim()));
  expect(hoja.rowCount - 1, 'una fila por hora').toBe(24);
});

test('cada indicador dice cómo se calcula al enfocarlo, y a 1207 px la actividad baja', async ({ page }) => {
  const f = await abrir(page);
  await expect(f.getByRole('button', { name: 'Definición de indicadores' })).toHaveCount(0);

  await f.getByRole('img', { name: /^Cómo se calcula: Intenciones en < 3 min/ }).focus();
  await expect(f.locator('.p-tooltip')).toHaveText('Intenciones en < 3 min / llamadas recibidas');

  /* El iframe mide la ventana menos la barra lateral y el borde de página: se mide una vez y se ajusta la ventana. */
  const ancho = async () => (await page.locator(IFRAME).boundingBox())!.width;
  const resto = 1440 - (await ancho());
  for (const [iframe, abajo] of [
    [1207, true],
    [1208, false],
  ] as const) {
    await page.setViewportSize({ width: iframe + resto, height: 900 });
    await expect.poll(ancho).toBe(iframe);
    const kpis = (await f.locator('.sac__kpis').boundingBox())!;
    const actividad = f.locator('.sac__overview > sc-panel');
    await expect
      .poll(async () => (await actividad.boundingBox())!.y > kpis.y + kpis.height, { message: `a ${iframe} px, ¿la actividad va debajo?` })
      .toBe(abajo);
  }
});

test('«Período» manda en las fechas: los atajos a la izquierda, «Hoy» filtra todo y «Agrupar por» apaga lo que sobra', async ({ page }) => {
  const f = await abrir(page);
  const campo = f.locator('sc-datepicker input');
  await expect(campo).toHaveValue(new RegExp(`^01/01/${new Date().getFullYear()} - `));
  await expect(f.getByRole('combobox', { name: 'Ejercicio' })).toHaveCount(0);

  const cifras = async () => f.locator('.sac__kpi-value').allTextContents();
  const delAño = await cifras();
  await campo.click();
  const panel = f.locator('.sc-datepicker__panel--presets-start');
  await expect(panel.getByRole('button', { name: 'Este año' })).toHaveAttribute('aria-pressed', 'true');
  /* Los atajos, a la izquierda del calendario. */
  const atajos = (await panel.getByRole('group', { name: 'Atajos' }).boundingBox())!;
  const calendario = (await panel.locator('.sc-datepicker__calendars').boundingBox())!;
  expect(atajos.x + atajos.width).toBeLessThanOrEqual(calendario.x);

  await panel.getByRole('button', { name: 'Hoy', exact: true }).click();
  await expect(campo).toHaveValue(/^(\d{2}\/\d{2}\/\d{4}) - \1$/);
  expect(await cifras(), 'el período cambia las cifras de los indicadores').not.toEqual(delAño);
  /* PrimeNG marca la opción apagada con `data-p-disabled`, no con `disabled` ni `aria-disabled`. */
  const grano = f.locator('.sac__grain');
  for (const opcion of ['Día semana', 'Día mes', 'Mes', 'Año']) {
    await expect(grano.getByRole('button', { name: opcion, exact: true }), `«${opcion}» en un solo día`).toHaveAttribute('data-p-disabled', 'true');
  }
  await expect(grano.getByRole('button', { name: 'Hora', exact: true })).toHaveAttribute('data-p-disabled', 'false');
});

test('al lado de los indicadores, «Actividad del servicio» acaba donde acaba su última fila', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const f = await abrir(page);
  const kpis = (await f.locator('.sac__kpis').boundingBox())!;
  const actividad = (await f.locator('sc-panel', { hasText: 'Actividad del servicio' }).locator('.sc-panel__root').boundingBox())!;
  expect(actividad.x, 'a la derecha de los indicadores').toBeGreaterThan(kpis.x + kpis.width);
  expect(Math.round(actividad.y + actividad.height), 'el mismo suelo').toBe(Math.round(kpis.y + kpis.height));
});

test('los filtros se quedan arriba al bajar: el iframe ocupa la ventana y hace scroll dentro (DD-299)', async ({ page }) => {
  const f = await abrir(page);
  /* Una sola barra de scroll, la del iframe: la página no se mueve. */
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  const filtros = f.locator('.sac__filters');
  const arriba = (await filtros.boundingBox())!.y;
  await f.locator('sc-panel', { hasText: 'Detalle por' }).scrollIntoViewIfNeeded();
  await f.locator('sc-panel', { hasText: 'Detalle por' }).evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await expect.poll(async () => (await filtros.boundingBox())!.y, { message: 'al bajar, los filtros siguen arriba del iframe' }).toBeLessThanOrEqual(arriba);
  const iframe = (await page.locator(IFRAME).boundingBox())!;
  expect(Math.round((await filtros.boundingBox())!.y), 'pegados al borde de arriba del iframe').toBe(Math.round(iframe.y));
  await expect(f.getByLabel('Período')).toBeInViewport();
});

test('el calendario del período cabe en el iframe de un móvil', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  const f = await abrir(page);
  await f.locator('sc-datepicker input').click();
  const panel = f.locator('.sc-datepicker__panel--presets-start');
  await expect(panel).toBeVisible();
  const { right, ancho } = await panel.evaluate((p) => ({ right: p.getBoundingClientRect().right, ancho: window.innerWidth }));
  expect(right, 'el domingo no se corta').toBeLessThanOrEqual(ancho);
});

/* Lo que se abre sobre el monitor (calendario, desplegables) se cierra al clicar fuera del iframe, con Escape esté donde
 * esté el foco, y al bajar; y con la barra pegada sale por encima de ella. Un clic en el Supervisor no llega al iframe:
 * sin el cierre del monitor el calendario se quedaba abierto, Escape solo valía con el foco en el campo, y con
 * `--sc-z-sticky` la barra lo tapaba (DD-299). */
test('el calendario y los desplegables se cierran al clicar fuera, con Escape y al bajar, y salen por encima de los filtros fijos', async ({ page }) => {
  const f = await abrir(page);
  const campo = f.getByLabel('Período');
  const calendario = f.locator('.p-datepicker-panel:not(.p-datepicker-panel-inline)');

  await campo.click();
  await expect(calendario).toBeVisible();
  await page.getByRole('heading', { name: 'Ley SAC' }).click();
  await expect(calendario, 'un clic en la página que aloja el monitor lo cierra').toBeHidden();

  await campo.click();
  await f.getByRole('button', { name: 'Hoy', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(calendario, 'Escape lo cierra con el foco en un atajo').toBeHidden();
  await expect(campo, 'y devuelve el foco al campo').toBeFocused();

  const servicio = f.locator('.p-select-overlay');
  await f.getByRole('combobox', { name: 'Servicio' }).click();
  await expect(servicio).toBeVisible();
  await page.getByRole('heading', { name: 'Ley SAC' }).click();
  await expect(servicio, 'el desplegable también se cierra al clicar fuera').toBeHidden();

  await f.locator('sc-panel', { hasText: 'Detalle por' }).evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await campo.click();
  await expect(calendario).toBeVisible();
  const encima = await calendario.evaluate((p) => {
    const { left, top } = p.getBoundingClientRect();
    return p.contains(document.elementFromPoint(left + 30, top + 3));
  });
  expect(encima, 'con la barra pegada, el calendario sale por encima de ella').toBe(true);
  const iframe = (await page.locator(IFRAME).boundingBox())!;
  await page.mouse.move(iframe.x + iframe.width - 40, iframe.y + iframe.height - 40);
  await page.mouse.wheel(0, -200);
  await expect(calendario, 'al bajar con la rueda se cierra, en lugar de irse con la página').toBeHidden();
});


/* La copia de producción (DD-297, DD-299): la pantalla de BI con lo que cambia, para que los devs se la lleven tal cual.
 * Es lo que abre «Ley SAC» en esta rama. Enrojece si vuelve «Ejercicio», si el mapa baja otra vez debajo de las
 * gráficas o si los filtros dejan de quedarse arriba. */
test('copia de producción: «Período», el mapa encima de «Agrupar por» y los filtros fijos; lo demás como en producción', async ({ page }) => {
  await goto(page, 'ley-sac');
  await expect(page.locator(`${IFRAME}.ley-sac__frame--ready`)).toBeVisible();
  const f = page.frameLocator(IFRAME);

  await expect(f.locator('main.prod')).toBeVisible();
  await expect(f.getByRole('combobox', { name: 'Ejercicio' })).toHaveCount(0);
  await expect(f.getByLabel('Período')).toBeVisible();
  const y = async (selector: string) => (await f.locator(selector).first().boundingBox())!.y;
  const orden = [await y('.sac__kpis'), await y('sc-panel:has-text("Mapa de carga horaria")'), await y('.sac__grain'), await y('.sac__charts')];
  expect(orden, 'indicadores, mapa, «Agrupar por» y gráficas, de arriba abajo').toEqual([...orden].sort((a, b) => a - b));
  /* Lo demás, como en producción. */
  await expect(f.getByRole('button', { name: 'Definición de indicadores' })).toBeVisible();
  await expect(f.getByRole('button', { name: 'Descargar' })).toBeVisible();
  await expect(f.locator('.sac__grain').getByRole('button', { name: 'Día de la semana', exact: true })).toBeVisible();

  await f.locator('sc-panel', { hasText: 'Detalle por' }).evaluate((el) => el.scrollIntoView({ block: 'end' }));
  const iframe = (await page.locator(IFRAME).boundingBox())!;
  await expect.poll(async () => Math.round((await f.locator('.sac__filters').boundingBox())!.y), { message: 'los filtros, arriba del iframe' }).toBe(Math.round(iframe.y));
});

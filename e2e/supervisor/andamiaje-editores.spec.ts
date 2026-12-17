import { expect, test, type Page } from '@playwright/test';

import { disableAnimations, forceLightTheme, goto } from './helpers';

/**
 * LOS DOCE EDITORES HACEN LO MISMO AL CERRAR LA PESTAÑA, CON `⌘S` / `Ctrl+S` Y EN LA MIGA (DD-260).
 *
 * Las tres cosas vivían copiadas en cada editor y pasaron a una sola pieza (`useAndamiajeDeEditor`). Esta prueba fija lo
 * que cada uno hacía antes, editor por editor, para que la pieza no cambie nada:
 *
 * - con cambios sin guardar, cerrar la pestaña pregunta; sin cambios, o recién guardado, no;
 * - `⌘S` / `Ctrl+S` guarda en los doce (DD-268: hasta entonces, Triggers, Cuentas de email y Equipos se lo dejaban al
 *   navegador);
 * - al editar, la miga acaba en el nombre GUARDADO (SISMAC-4058, DD-238; Usuarios desde DD-269): no cambia al teclear y
 *   sí al guardar. Contact Center dice su sección.
 * - la barra de guardar es la misma (DD-273): con cambios, «Descartar cambios» y «Guardar», sin «Cambios sin guardar»
 *   ni «Deshacer»; descartar vuelve a lo guardado sin preguntar, y guardar lo dice el toast de éxito.
 *
 * El cierre de la pestaña es el de verdad: `page.close({ runBeforeUnload: true })` hace que Chromium lance
 * `beforeunload` y, si la página lo cancela, abra su diálogo. Para el atajo, una escucha en `window` (la última en
 * enterarse) anota si alguien le quitó la tecla al navegador.
 */

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => {
  await forceLightTheme(page);
  await disableAnimations(page);
});

interface Editor {
  readonly que: string;
  readonly ruta: string;
  /** El campo que se toca para dejar cambios sin guardar. */
  readonly campo: (page: Page) => ReturnType<Page['locator']>;
  /** `true`: es un texto y se le añade algo; `false`: es un interruptor y se pulsa. */
  readonly texto: boolean;
  /** `'nombre'`: la miga acaba en el nombre guardado. Un texto: la miga acaba en ese texto, siempre. */
  readonly miga: 'nombre' | string;
}

const porId = (id: string) => (page: Page) => page.locator(`#${id}`);

const EDITORES: readonly Editor[] = [
  { que: 'usuario', ruta: 'admin/usuarios/editar/3', campo: porId('user-name'), texto: true, miga: 'nombre' },
  { que: 'agente', ruta: 'admin/agentes/editar/1', campo: porId('agent-name'), texto: true, miga: 'nombre' },
  {
    que: 'grupo',
    ruta: 'admin/grupos/editar/11',
    campo: (page) => page.getByRole('textbox', { name: 'Nombre', exact: true }),
    texto: true,
    miga: 'nombre',
  },
  { que: 'horario', ruta: 'admin/horarios/editar/1', campo: porId('horario-name'), texto: true, miga: 'nombre' },
  { que: 'tipificación', ruta: 'admin/tipificaciones/editar/1', campo: porId('tip-name'), texto: true, miga: 'nombre' },
  { que: 'agenda', ruta: 'admin/agendas/editar/10', campo: porId('agenda-name'), texto: true, miga: 'nombre' },
  { que: 'festivos', ruta: 'admin/festivos/editar/1', campo: porId('festivos-name'), texto: true, miga: 'nombre' },
  { que: 'plantilla', ruta: 'admin/plantillas/editar/3', campo: porId('template-title'), texto: true, miga: 'nombre' },
  { que: 'trigger', ruta: 'admin/emails/triggers/editar/1', campo: porId('trigger-name'), texto: true, miga: 'nombre' },
  { que: 'cuenta de email', ruta: 'admin/emails/cuentas/editar/1', campo: porId('mailbox-name'), texto: true, miga: 'nombre' },
  { que: 'equipo', ruta: 'admin/equipos/editar/1', campo: porId('grupo-agentes-name'), texto: true, miga: 'nombre' },
  { que: 'Contact Center', ruta: 'config/aed/grupos', campo: porId('grupos-overflow'), texto: false, miga: 'Grupos' },
];

/** Cierra la pestaña como lo haría la persona y devuelve los diálogos que abrió el navegador. */
const cerrarPestana = async (page: Page): Promise<string[]> => {
  const dialogos: string[] = [];
  const anotar = (d: { type(): string; dismiss(): Promise<void> }) => {
    dialogos.push(d.type());
    void d.dismiss();
  };
  page.on('dialog', anotar);
  await page.close({ runBeforeUnload: true });
  // Sin diálogo, la pestaña se cierra sola; con él, se descarta y sigue abierta. Lo uno o lo otro, sin esperas fijas.
  await expect.poll(() => page.isClosed() || dialogos.length > 0, { message: 'ni se cerró ni preguntó' }).toBe(true);
  page.off('dialog', anotar);
  return dialogos;
};

for (const editor of EDITORES) {
  test(`editor · ${editor.que}: cerrar con cambios pregunta, ⌘S guarda y la miga ${editor.miga === 'nombre' ? 'dice el nombre guardado' : `dice «${editor.miga}»`}`, async ({
    page,
  }) => {
    await goto(page, editor.ruta);
    const campo = editor.campo(page);
    await expect(campo).toBeVisible();
    const ultimo = page.locator('sc-top-bar sc-breadcrumb .p-breadcrumb-list > li').last();

    const guardado = editor.texto ? await campo.inputValue() : '';
    expect(editor.texto ? guardado.length : 1, 'el editor abrió sin nombre: no mide la miga').toBeGreaterThan(0);
    const miga = editor.miga === 'nombre' ? guardado : editor.miga;
    await expect(ultimo).toHaveText(miga);

    // Cambios sin guardar, tecleados de verdad (la tecla también es la activación que el navegador pide para preguntar).
    const nuevo = `${guardado} Norte`;
    if (editor.texto) {
      await campo.click();
      await campo.press('End');
      await page.keyboard.type(' Norte');
      await expect(campo).toHaveValue(nuevo);
    } else {
      await campo.click();
    }
    await expect(ultimo, 'lo tecleado aún no es el nombre guardado').toHaveText(miga);

    // Cerrar con cambios pregunta.
    expect(await cerrarPestana(page)).toEqual(['beforeunload']);
    expect(page.isClosed()).toBe(false);

    // ⌘S / Ctrl+S: el editor se lo quita al navegador. La escucha va en `window`, en burbuja: la última.
    await page.evaluate(() => {
      const w = window as unknown as { atajo: boolean[] };
      w.atajo = [];
      window.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) w.atajo.push(e.defaultPrevented);
      });
    });
    await page.keyboard.press('ControlOrMeta+s');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { atajo: boolean[] }).atajo))
      .toEqual([true]);

    // Guardó: la miga dice el nombre nuevo (o sigue con el suyo) y el botón de guardar se apaga.
    await expect(ultimo).toHaveText(editor.miga === 'nombre' ? nuevo : miga);
    await expect(page.locator('sc-top-bar').getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled();
    // Recién guardado, cerrar no pregunta.
    expect(await cerrarPestana(page)).toEqual([]);
  });
}

/** Deja un cambio sin guardar, tecleado o pulsado como lo haría la persona. */
const tocar = async (page: Page, editor: Editor): Promise<void> => {
  const campo = editor.campo(page);
  await campo.click();
  if (editor.texto) {
    await campo.press('End');
    await page.keyboard.type(' Norte');
  }
};

/** Lo que el campo vale ahora: su texto, o si el interruptor está encendido. */
const valor = async (page: Page, editor: Editor): Promise<string | boolean> =>
  editor.texto ? editor.campo(page).inputValue() : editor.campo(page).isChecked();

for (const editor of EDITORES) {
  test(`editor · ${editor.que}: la barra ofrece «Descartar cambios», sin «Cambios sin guardar»; descartar vuelve a lo guardado y guardar lo dice el toast`, async ({
    page,
  }) => {
    await goto(page, editor.ruta);
    await expect(editor.campo(page)).toBeVisible();
    const barra = page.locator('sc-top-bar');
    const descartar = barra.getByRole('button', { name: 'Descartar cambios', exact: true });
    const guardar = barra.getByRole('button', { name: 'Guardar', exact: true });
    const exito = page.locator('.sc-toast[data-severity="success"]');
    await expect(descartar, 'sin cambios no hay nada que descartar').toHaveCount(0);
    const guardado = await valor(page, editor);

    // Con cambios: «Descartar cambios» y «Guardar», y nada más en palabras.
    await tocar(page, editor);
    await expect(descartar).toBeVisible();
    await expect(guardar).toBeEnabled();
    await expect(barra.getByRole('button', { name: 'Deshacer', exact: true })).toHaveCount(0);
    await expect(barra.getByText('Cambios sin guardar', { exact: true })).toHaveCount(0);

    // Descartar vuelve a lo guardado sin preguntar, y el botón se va.
    await descartar.click();
    await expect(page.getByText('¿Guardar los cambios antes de salir?')).toHaveCount(0);
    await expect.poll(() => valor(page, editor)).toBe(guardado);
    await expect(descartar).toHaveCount(0);
    await expect(exito, 'descartar no es un resultado que contar').toHaveCount(0);

    // Guardar: el resultado, en el toast de éxito.
    await tocar(page, editor);
    await guardar.click();
    await expect(exito).toBeVisible();
    await expect(descartar).toHaveCount(0);
  });
}

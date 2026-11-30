import type { Page } from '@playwright/test';

/**
 * Lleva sc-docs a `ruta` y espera a que se pinte la página NUEVA, no la que había.
 *
 * Por qué existe: las pruebas que recorren sc-docs cambian solo el hash (`/#/conexion`), y eso no recarga el documento.
 * Hasta que llega el trozo diferido de la ruta nueva sigue pintada la anterior, con su propio `main h1`, así que esperar
 * a `main h1` no espera a nada. El 2026-11-30 `sc-docs-contraste` midió así /color-de-atencion con el nombre de
 * /conexion y dio dos fallos de contraste que no existían (los botones de otros productos que esa página consiente).
 *
 * Cómo: marca lo que pinta cada `router-outlet` antes de navegar y espera a que alguno pinte algo sin marcar. Entre dos
 * rutas distintas Angular no reutiliza el componente, así que lo sin marcar es la página nueva; si la ruta vive dentro
 * de un armazón que se queda (Fundamentos, Componentes), cambia lo que pinta el `router-outlet` de dentro.
 * `navegar.spec.ts` lo pone en rojo si vuelve la espera ingenua.
 */
export async function irARuta(page: Page, ruta: string): Promise<void> {
  await page.evaluate(() =>
    document.querySelectorAll('router-outlet').forEach((o) => o.nextElementSibling?.setAttribute('data-ruta-vieja', '')),
  );
  await page.goto(`/#${ruta}`);
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('router-outlet')].some(
        (o) => o.nextElementSibling && !o.nextElementSibling.hasAttribute('data-ruta-vieja'),
      ),
    undefined,
    { timeout: 30_000 },
  );
  await page.locator('main h1').first().waitFor({ timeout: 30_000 });
}

import { expect, test, type Locator, type Page } from '@playwright/test';
import { kitPx } from './kit-metrics';

// Cada test abre su propia página y no comparte estado: sin esto, los 64 van en serie en un worker.
test.describe.configure({ mode: 'parallel' });

/**
 * Diff visual de la Mitad B, por componente:
 *  - Métricas computadas (getComputedStyle) contra los valores del Kit ya
 *    verificados por tokens:parity — la misma vara que el smoke del tema.
 *    Como los wrappers son finos (sin SCSS propio), "no-layout-shift" = el
 *    wrapper renderiza EXACTAMENTE igual que el primitivo PrimeNG verificado.
 *  - Baseline de screenshot por página (solo local: los baselines de
 *    Playwright son por-plataforma; en CI mandan las métricas).
 */

const styleOf = (locator: Locator, props: string[]) =>
  locator.evaluate((el, propList) => {
    const s = getComputedStyle(el);
    return Object.fromEntries(propList.map((p) => [p, s.getPropertyValue(p)]));
  }, props);

const gotoPage = async (page: Page, path: string) => {
  await page.goto(`/#/components/${path}`);
  /* `networkidle` es una espera de CONVENIENCIA —estabiliza la captura—, no una
   * aserción: aquí no se comprueba nada del producto. Dejarla sin acotar la
   * convierte en una forma de tumbar el build sin que falle ninguna aserción, y
   * eso es justo lo que pasó en CI: agotó los 60s del test y las comprobaciones
   * del datepicker NO llegaron a correr. La página descarga una fuente de
   * iconos de 3,9 MB y chunks perezosos, así que con la máquina cargada la red
   * tarda en callarse.
   *
   * Best-effort: si se estabiliza pronto, mejor; si no, seguimos y que el
   * auto-waiting de los locators haga su trabajo. Mismo patrón que ya usaba
   * `usage-capture.spec.ts`. */
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
};

/**
 * Baseline visual. Corre en cualquier máquina cuyos snapshots existan para su
 * plataforma —hoy `-darwin`—, y se apaga SOLO donde no pueden casar (ver abajo).
 * Donde se apaga siguen mandando las métricas de arriba, que corren siempre.
 *
 * **Si cambias el diseño de sc-docs a propósito, REGENERA en el mismo commit**:
 *
 *     npx playwright test -c playwright.config.ts components --update-snapshots
 *
 * No hacerlo sale caro y ya pasó: el rediseño «estilo Storybook» (DD-29) dejó
 * estas 25 en rojo durante cinco sesiones —diffs de 100k-650k píxeles, o sea la
 * página entera recompuesta, no ruido— y se acabó culpando al entorno. Una red
 * que lleva meses roja no avisa de nada: enseña a ignorarla.
 *
 * Que sigue cazando de verdad está medido, no supuesto, y se volvió a medir el 2026-09-09 al
 * pasar del `fullPage` al contenido: con UNA letra cambiada en una story, este assert se pone
 * rojo (204 px con el encuadre nuevo; eran 1501 con la página entera, que incluía el marco).
 *
 * Y lo que YA NO caza, que es el objetivo del cambio: un enlace nuevo en la barra lateral deja
 * las 38 en VERDE. Antes ponía 8 en rojo sin que ningún componente hubiera cambiado. Las dos
 * mitades se probaron el mismo día, y el cambio del marco se verificó que LLEGABA al navegador
 * con un control que debía enrojecer y enrojeció (el test del top-nav contó 6 enlaces).
 */
const screenshotBaseline = async (page: Page, name: string) => {
  /* La red se apaga donde NO puede casar, y SOLO ahí.
   *
   * Esto era `if (process.env['CI']) return`, y esa variable decidía dos cosas a la
   * vez: «estoy en un runner de GitHub» —donde un snapshot `-darwin` no puede casar
   * contra `ubuntu-latest`— y, sin que nadie lo quisiera, «no corras la red» en el
   * PREFLIGHT, cuyo paso era entonces `CI=1 npm run e2e` (DD-60 sacó los e2e de allí);
   * ese `CI=1` está para que Playwright levante SU servidor (ver
   * `scripts/playwright-reuse-guard.mjs`), no para apagar nada.
   *
   * El precio, medido el 2026-09-07: esta red no la ejecutaba NADIE por defecto. Solo
   * la veía quien lanzase `npm run e2e` a mano. Así pudieron pudrirse las 38 baselines
   * durante 213 commits (última regeneración real: `dcad8e2`, 24-ago) y, encima, morir
   * todas por un locator colgado sin que el rojo llegara a ojos de nadie.
   *
   * Ahora quien la apaga es una variable que solo dice eso: `SC_SKIP_VISUAL_BASELINES=1`.
   * Solo la pone `tokens-sync.yml` (su robot no regenera capturas); `e2e-smoke` compara. */
  /* Las capturas de referencia son `*-linux.png`, tomadas en el runner que las verifica
   * (workflow `visual-baselines`). Fuera de Linux no tienen pareja y Playwright fallaría
   * escribiendo «A snapshot doesn't exist»: ahí la comparación se salta, y la red visual
   * es la del CI. */
  if (process.platform !== 'linux') return;
  if (process.env['SC_SKIP_VISUAL_BASELINES']) return;
  /* Se captura siempre desde el mismo estado de scroll.
   *
   * El porqué (2026-08-24): la sidebar del shell era su PROPIO contenedor con
   * scroll y a lo largo del test acababa desplazada —o no— según si algo llevó
   * el enlace activo a la vista. En una captura `fullPage` eso movía la columna
   * entera: `sc-multiselect` alternaba entre verde y **exactamente 4912 px** de
   * diff, siempre el mismo número, o sea dos estados deterministas, no ruido.
   *
   * Cómo se hacía y por qué ya no (2026-09-06): esto era un
   * `page.locator('.sb-shell__side').evaluate(...).catch(() => undefined)`, y
   * esa clase **ya no existe en el DOM** —sobrevive en `storybook.scss`, pero el
   * shell dejó de pintarla—. Un locator sin timeout de acción no rechaza: ESPERA,
   * así que el `.catch` nunca llegaba a dispararse y la llamada se colgaba hasta
   * agotar los 60 s del test. **Las 25 baselines visuales morían así, todas**, y
   * el síntoma no se parecía en nada a su causa: `Test timeout exceeded` +
   * `screencast.hideOverlays: Target page … closed`, sin `-actual.png` ni
   * `-diff.png` porque la comparación no llegaba a ocurrir. Se cazó con un
   * control: `sc-badge` —sin tocar— fallaba igual, y el mismo
   * `toHaveScreenshot` sobre la misma página SIN este preámbulo pasaba en 2,3 s.
   *
   * Ahora se hace por `evaluate` sobre el documento y sin nombres de clase: pone
   * a 0 el scroll de la ventana y el de CUALQUIER contenedor desplazable. No
   * puede colgarse y no puede quedarse obsoleto porque alguien renombre el
   * shell. */
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    for (const el of document.querySelectorAll<HTMLElement>('*')) {
      if (el.scrollTop !== 0) el.scrollTop = 0;
    }
  });
  /* Se captura el CONTENIDO, no la página entera.
   *
   * Era `expect(page)` con `fullPage: true`, o sea el shell incluido. Eso hacía que
   * cualquier cambio del MARCO invalidara todas las baselines a la vez, sin que ningún
   * componente hubiera cambiado: medido el 2026-09-09, añadir UN enlace a la barra lateral
   * («Novedades») puso 8 en rojo con diffs de 147 a 337 px. Una red que se pone roja por
   * algo que no vigila enseña a regenerarla sin mirar, que es como se pudrieron 213 commits.
   *
   * `getByRole('main')` y no una clase: el preámbulo de arriba documenta cómo un
   * `.sb-shell__side` renombrado colgó las 25 baselines sin que el síntoma se pareciera a la
   * causa. Un landmark ARIA no lo renombra nadie, y si desapareciera, el `toBeVisible` de
   * abajo falla en 5 s con su nombre, en vez de agotar el timeout del test. */
  const contenido = page.getByRole('main');
  await expect(contenido, 'el shell de sc-docs tiene que exponer un landmark `main`').toBeVisible({
    timeout: 5_000,
  });
  /* El botón de accesibilidad de cada lienzo no sale en la captura (DD-202): dice «Revisando…» hasta que axe termina,
   * y axe corre al ver el lienzo, así que la foto dependería de si llegó antes o después. Oculto sin quitarlo, para que
   * no mueva nada; sus fallos los vigila `sc-docs-a11y.spec.ts`. */
  await page.addStyleTag({ content: '[data-testid="sb-a11y"] { visibility: hidden !important; }' });
  /* La cabecera del shell es fija (`sticky`): en una captura de un `main` más alto que la ventana se pintaba ENCIMA de
   * su primera franja, y cualquier cambio de la cabecera habría movido todas las baselines. Durante la foto va en su
   * sitio, sin flotar. Por elemento y no por clase, por lo mismo que el `main` de arriba. */
  await page.addStyleTag({ content: 'header { position: static !important; }' });
  /* El botón flotante de «Pregunta a la IA» es del marco y va fijo abajo a la derecha: caería encima del `main` en
   * cualquier foto y movería todas las baselines. Oculto sin quitarlo, como el de accesibilidad. */
  await page.addStyleTag({ content: '[data-testid="ask-ai-fab"] { visibility: hidden !important; }' });
  await expect(contenido).toHaveScreenshot(`${name}.png`, { animations: 'disabled' });
};

test('el índice de componentes lista las páginas', async ({ page }) => {
  await page.goto('/#/components');
  await expect(page.getByRole('heading', { name: 'Componentes' })).toBeVisible();
});

test.describe('sc-button', () => {
  test('métrica del Kit en md/sm/lg e icon-only', async ({ page }) => {
    await gotoPage(page, 'button');
    const md = page.getByTestId('sc-btn-md').locator('button');
    expect(await styleOf(md, ['padding-left', 'padding-top', 'border-radius', 'font-size', 'gap'])).toEqual({
      'padding-left': kitPx('button.root.paddingX'),
      'padding-top': kitPx('button.root.paddingY'),
      'border-radius': kitPx('button.root.borderRadius'),
      'font-size': '14px',
      gap: kitPx('button.root.gap'),
    });
    const sm = page.getByTestId('sc-btn-sm').locator('button');
    expect(await styleOf(sm, ['padding-left', 'padding-top', 'font-size'])).toEqual({
      'padding-left': kitPx('button.root.sm.paddingX'),
      'padding-top': kitPx('button.root.sm.paddingY'),
      'font-size': kitPx('button.root.sm.fontSize'),
    });
    const lg = page.getByTestId('sc-btn-lg').locator('button');
    expect(await styleOf(lg, ['padding-left', 'padding-top', 'font-size'])).toEqual({
      'padding-left': kitPx('button.root.lg.paddingX'),
      'padding-top': kitPx('button.root.lg.paddingY'),
      'font-size': kitPx('button.root.lg.fontSize'),
    });
    const iconOnly = page.getByTestId('sc-btn-icononly').locator('button');
    expect((await styleOf(iconOnly, ['width']))['width']).toBe(kitPx('button.root.iconOnlyWidth'));
  });

  test('el resolver mapea iconos legacy pi a Material', async ({ page }) => {
    await gotoPage(page, 'button');
    const icon = page.getByTestId('sc-btn-legacy-icon').locator('.sc-icon-font--delete');
    await expect(icon).toBeVisible();
    await screenshotBaseline(page, 'button');
  });

  test('«Solo icono», como en el Kit: cada botón con su nombre, y el «+» de añadir rima con su campo', async ({ page }) => {
    await gotoPage(page, 'button');
    // Las cinco formas del Kit (relleno, redondo, redondo con borde, redondo de texto y redondo con sombra), con sus
    // ocho variantes rellenas. Sin rótulo, el nombre es lo único que oye el lector.
    const botones = page.getByTestId('sc-btn-solo-icono').getByRole('button');
    await expect(botones).toHaveCount(40);
    expect(await botones.evaluateAll((bs) => bs.filter((b) => !b.getAttribute('aria-label')).length), 'sin nombre').toBe(0);

    // El «+» de añadir (DD-187): el secundario relleno del Kit, a la talla de su campo. Rima con él:
    // mediano junto a un select mediano y pequeño junto a uno pequeño, los dos del mismo alto que su campo.
    for (const [id, talla, ancho] of [['sc-btn-crear', 'md', 'button.root.iconOnlyWidth'], ['sc-btn-crear-sm', 'sm', 'button.root.sm.iconOnlyWidth']] as const) {
      const mas = page.getByTestId(id).getByRole('button', { name: 'Nueva agenda' });
      const clases = await mas.evaluate((el) => [...el.classList]);
      expect(clases.includes('p-button-icon-only') && clases.includes('p-button-secondary'), `${talla}: solo icono y en gris`).toBe(true);
      expect(clases.includes('p-button-sm'), `${talla}: su talla`).toBe(talla === 'sm');
      expect(['p-button-rounded', 'p-button-outlined'].filter((c) => clases.includes(c)), 'ni redondo ni con borde').toEqual([]);
      const caja = (await mas.boundingBox())!;
      expect(caja.width, `${talla}: el ancho del solo icono del Kit`).toBeCloseTo(parseFloat(kitPx(ancho)), 1);
      const campo = (await page.getByTestId(id).locator('xpath=..').locator('.p-select').boundingBox())!;
      expect(caja.height, `${talla}: tan alto como su campo`).toBeCloseTo(campo.height, 1);
      // El botón conserva la esquina del Kit; lo redondeado es el trazo del «+», de Material Symbols Rounded (DD-240), que
      // viene dentro de la fuente del DS (DD-287): la misma cara que el resto de iconos.
      const familia = await mas.locator('.sc-icon-font--add').evaluate((el) => getComputedStyle(el, '::before').fontFamily);
      expect(familia, `${talla}: el «+» en la fuente del DS`).toMatch(/^"Material Symbols Outlined Variable"/);
    }
    // Que cargue no basta: una fuente sin su ligadura (`rlig`) carga y pinta «add» en letras. Con ella, «add» es un solo
    // glifo de 1 em. Que sea el redondeado lo mide `icons:subset:check` (su trazo tiene curvas; el de Outlined, no).
    const ancho = await page.evaluate(async () => {
      await document.fonts.load('24px "Material Symbols Outlined Variable"', 'add');
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = '24px "Material Symbols Outlined Variable"';
      return ctx.measureText('add').width;
    });
    expect(ancho, 'el «+» es un glifo, no la palabra «add»').toBeCloseTo(24, 0);
  });
});

test.describe('sc-badge', () => {
  test('métrica del Kit (md/sm/xl)', async ({ page }) => {
    await gotoPage(page, 'badge');
    const md = page.getByTestId('sc-badge-md').locator('.p-badge');
    // border-radius no se aserta en md: PrimeNG aplica 50% estructural (circle)
    // al badge de un carácter; el slot del Kit (6) aplica al resto.
    expect(await styleOf(md, ['height', 'min-width', 'font-size'])).toEqual({
      height: kitPx('badge.root.height'),
      'min-width': kitPx('badge.root.minWidth'),
      'font-size': kitPx('badge.root.fontSize'),
    });
    const sm = page.getByTestId('sc-badge-sm').locator('.p-badge');
    expect((await styleOf(sm, ['font-size']))['font-size']).toBe(kitPx('badge.sm.fontSize'));
    const xl = page.getByTestId('sc-badge-xl').locator('.p-badge');
    expect((await styleOf(xl, ['font-size']))['font-size']).toBe('14px');
    await screenshotBaseline(page, 'badge');
  });
});

test.describe('sc-card', () => {
  test('métrica del Kit (relleno del cuerpo, radio 12)', async ({ page }) => {
    await gotoPage(page, 'card');
    const card = page.getByTestId('sc-card').locator('.p-card');
    expect((await styleOf(card, ['border-radius']))['border-radius']).toBe('12px');
    const body = page.getByTestId('sc-card').locator('.p-card-body');
    expect(await styleOf(body, ['padding-left', 'gap'])).toEqual({
      'padding-left': kitPx('card.body.padding'),
      gap: '7px',
    });
    await screenshotBaseline(page, 'card');
  });
});

test.describe('sc-chip', () => {
  test('métrica del Kit (relleno, radio y hueco del export)', async ({ page }) => {
    await gotoPage(page, 'chip');
    const chip = page.getByTestId('sc-chip').locator('.p-chip');
    expect(await styleOf(chip, ['padding-left', 'padding-top', 'border-radius', 'gap'])).toEqual({
      'padding-left': kitPx('chip.root.paddingX'),
      'padding-top': kitPx('chip.root.paddingY'),
      'border-radius': kitPx('chip.root.borderRadius'),
      gap: kitPx('chip.root.gap'),
    });
    await expect(page.getByTestId('sc-chip-removable').locator('.p-chip-remove-icon')).toBeVisible();
    await screenshotBaseline(page, 'chip');
  });
});

test.describe('sc-tag', () => {
  // `tag/padding/y` = scale/0-125 en el maestro (DS › ❖ Tag, 373:13337). Hasta DD-76 el tema
  // ponía 3.5 y este test lo congelaba: 25 de alto contra los 21.5 del Kit.
  test('métrica del Kit (relleno, font 12/600, radio 6)', async ({ page }) => {
    await gotoPage(page, 'tag');
    const tag = page.getByTestId('sc-tag').locator('.p-tag');
    expect(
      await styleOf(tag, ['padding-left', 'padding-top', 'font-size', 'font-weight', 'border-radius']),
    ).toEqual({
      'padding-left': kitPx('tag.root.paddingX'),
      'padding-top': kitPx('tag.root.paddingY'),
      'font-size': '12px',
      'font-weight': '600',
      'border-radius': '6px',
    });
    await screenshotBaseline(page, 'tag');
  });
});

test.describe('sc-message', () => {
  test('métrica del Kit (relleno, radio 6, font 14)', async ({ page }) => {
    await gotoPage(page, 'message');
    // variant por defecto = simple → content.padding 0 (Kit:
    // message.simple.content.padding = 0); el relleno del Kit aplica a outlined.
    const content = page.getByTestId('sc-message').locator('.p-message-content');
    expect((await styleOf(content, ['padding-left']))['padding-left']).toBe('0px');
    const outlined = page.getByTestId('sc-message-outlined').locator('.p-message-content');
    expect(await styleOf(outlined, ['padding-left', 'padding-top'])).toEqual({
      'padding-left': kitPx('message.content.paddingX'),
      'padding-top': kitPx('message.content.paddingY'),
    });
    const msg = page.getByTestId('sc-message').locator('.p-message');
    expect((await styleOf(msg, ['border-radius']))['border-radius']).toBe('6px');
    const text = page.getByTestId('sc-message').locator('.p-message-text').first();
    expect(await styleOf(text, ['font-size', 'font-weight'])).toEqual({
      'font-size': '14px',
      'font-weight': '500',
    });
    await screenshotBaseline(page, 'message');
  });
});

test.describe('sc-panel', () => {
  test('métrica del Kit (relleno de cabecera, radio 6)', async ({ page }) => {
    await gotoPage(page, 'panel');
    const panel = page.getByTestId('sc-panel').locator('.p-panel');
    expect((await styleOf(panel, ['border-radius']))['border-radius']).toBe('6px');
    const header = page.getByTestId('sc-panel').locator('.p-panel-header');
    expect((await styleOf(header, ['padding-left']))['padding-left']).toBe(kitPx('panel.header.padding'));
    await screenshotBaseline(page, 'panel');
  });

  /* Las dos cosas que pidió la tarjeta del Dashboard (2026-09-14): acciones en la cabecera sin estilar
   * `.p-panel-*` desde la app, y un panel que ocupa el hueco que le da la rejilla. */
  test('#icons pinta la acción en la cabecera, a la derecha del título', async ({ page }) => {
    await gotoPage(page, 'panel');
    const panel = page.getByTestId('sc-panel-icons');
    const accion = panel.getByRole('button', { name: 'Opciones de Colas' });
    await expect(accion).toBeVisible();
    const titulo = await panel.getByText('Colas', { exact: true }).boundingBox();
    const boton = await accion.boundingBox();
    expect(boton!.x).toBeGreaterThan(titulo!.x + titulo!.width);
    // Misma línea que el título: la acción está en la cabecera, no en el cuerpo.
    expect(Math.abs(boton!.y + boton!.height / 2 - (titulo!.y + titulo!.height / 2))).toBeLessThan(2);
  });

  test('fill ocupa el alto del hueco y estira el cuerpo hasta el pie', async ({ page }) => {
    await gotoPage(page, 'panel');
    const hueco = await page.getByTestId('sc-panel-fill-slot').boundingBox();
    const panel = await page.getByTestId('sc-panel-fill').boundingBox();
    expect(Math.abs(panel!.height - hueco!.height)).toBeLessThan(1);
    const cuerpo = await page
      .getByTestId('sc-panel-fill')
      .getByText('Contenido que se estira hasta el pie del hueco.')
      .boundingBox();
    const contenido = page.getByTestId('sc-panel-fill').locator('.sc-panel__content');
    const relleno = parseFloat((await styleOf(contenido, ['padding-bottom']))['padding-bottom']);
    // El cuerpo acaba donde acaba el panel, menos su relleno de abajo y el borde de 1.
    expect(Math.abs(cuerpo!.y + cuerpo!.height - (panel!.y + panel!.height - relleno - 1))).toBeLessThan(2);
  });

  /* Medido en el Dashboard a 390 (bladderwrack, 2026-09-14): la tabla de agentes, 582 de ancho mínimo, ensanchaba
   * la tarjeta y la página ganaba 271 de scroll lateral. El cuerpo de Panel es una rejilla con la columna implícita
   * en `auto`, que toma el ancho mínimo de lo que lleva dentro. Aquí se estrecha el hueco y se mete algo más ancho
   * que él: el panel tiene que seguir midiendo lo que su hueco, y lo ancho desplazarse dentro. */
  test('fill no deja que un contenido ancho ensanche el panel', async ({ page }) => {
    await gotoPage(page, 'panel');
    const hueco = page.getByTestId('sc-panel-fill-slot');
    await hueco.evaluate((el) => {
      (el as HTMLElement).style.width = '200px';
      const ancho = document.createElement('div');
      ancho.style.width = '600px';
      ancho.style.height = '1px';
      el.querySelector('.sc-panel__content > div')!.appendChild(ancho);
    });
    // La caja de fuera no crece (es un bloque de 200); lo que se salía era el envoltorio del cuerpo: 632 de 198.
    const panel = page.getByTestId('sc-panel-fill');
    const cuerpo = await panel.locator('.sc-panel__body').boundingBox();
    const envoltorio = await panel.locator('.sc-panel__wrapper').boundingBox();
    expect(envoltorio!.width).toBeLessThanOrEqual(cuerpo!.width + 0.5);
  });

  test('severity pinta borde y anillo con el color de su rol', async ({ page }) => {
    await gotoPage(page, 'panel');
    for (const [id, rol] of [
      ['sc-panel-warn', '--sc-border-warning'],
      ['sc-panel-danger', '--sc-border-danger'],
    ] as const) {
      const raiz = page.getByTestId(id).locator('.sc-panel__root');
      const esperado = await raiz.evaluate((el, v) => {
        const probe = document.createElement('div');
        probe.style.color = `var(${v})`;
        el.appendChild(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      }, rol);
      const estilo = await styleOf(raiz, ['border-top-color', 'box-shadow']);
      expect(estilo['border-top-color']).toBe(esperado);
      expect(estilo['box-shadow']).toBe(`${esperado} 0px 0px 0px 1px`);
    }
  });

  test('#header propio: el título es encabezado y nombra la región del cuerpo', async ({ page }) => {
    await gotoPage(page, 'panel');
    const panel = page.getByTestId('sc-panel-header');
    const titulo = panel.getByRole('heading', { level: 3, name: 'Tiempo medio de espera' });
    await expect(titulo).toBeVisible();
    await expect(panel.getByRole('region', { name: 'Tiempo medio de espera' })).toBeVisible();
  });
});

test.describe('sc-skeleton', () => {
  test('radio del Kit (6) y animación', async ({ page }) => {
    await gotoPage(page, 'skeleton');
    const sk = page.getByTestId('sc-skeleton').locator('.p-skeleton');
    expect((await styleOf(sk, ['border-radius']))['border-radius']).toBe('6px');
    await screenshotBaseline(page, 'skeleton');
  });

  /* La promesa de la página: el esqueleto con la forma del contenido mide lo que los datos, así que al llegar no
   * cambia nada. La tabla es `[skeleton]` de `sc-datatable`; con el ejemplo «DataTable» de primeng.dev tal cual (una barra
   * a todo el ancho por celda), sus filas medían 33 contra 45 (2026-10-13). */
  test('con la forma del contenido, el bloque mide lo mismo cargando que con datos', async ({ page }) => {
    await gotoPage(page, 'skeleton');
    const medir = (id: string) =>
      page.getByTestId(id).evaluate((el) => ({
        bloque: Math.round(el.getBoundingClientRect().height),
        filas: [...el.querySelectorAll('tbody tr, li')].map((f) => Math.round(f.getBoundingClientRect().height)),
      }));
    for (const id of ['sk-tabla', 'sk-lista']) {
      const bloque = page.getByTestId(id);
      const conDatos = await medir(id);
      await bloque.locator('xpath=ancestor::div[contains(@class,"col")][1]').getByRole('button', { name: 'Recargar' }).click();
      await expect(bloque.locator('p-skeleton').first()).toBeVisible();
      expect(await medir(id), id).toEqual(conDatos);
      await expect(bloque.locator('p-skeleton')).toHaveCount(0, { timeout: 5_000 });
    }
  });
});

test.describe('sc-textarea', () => {
  test('métrica de form field del Kit (font 14)', async ({ page }) => {
    await gotoPage(page, 'textarea');
    const ta = page.getByTestId('sc-textarea').locator('textarea');
    expect(await styleOf(ta, ['padding-left', 'padding-top', 'border-radius', 'font-size'])).toEqual({
      'padding-left': kitPx('formField.paddingX'),
      'padding-top': kitPx('formField.paddingY'),
      'border-radius': kitPx('formField.borderRadius'),
      'font-size': '14px',
    });
    const sm = page.getByTestId('sc-textarea-sm').locator('textarea');
    expect((await styleOf(sm, ['font-size']))['font-size']).toBe(kitPx('formField.sm.fontSize'));
    await screenshotBaseline(page, 'textarea');
  });

  test('sin ayuda, el campo mide lo que su textarea: sin el hueco de línea que separaba de más al campo siguiente', async ({ page }) => {
    await gotoPage(page, 'textarea');
    const host = page.getByTestId('sc-textarea');
    const [h, t] = [await host.boundingBox(), await host.locator('textarea').boundingBox()];
    expect(Math.round(h!.y + h!.height)).toBe(Math.round(t!.y + t!.height));
  });

  test('copyable: copiar va dentro del campo, solo con icono, el texto no pasa por debajo y dice «Copiado» (DD-198)', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoPage(page, 'textarea');
    const host = page.getByTestId('sc-textarea-copiar');
    const campo = host.locator('textarea');
    const boton = host.getByRole('button', { name: 'Copiar código' });
    const [c, b] = [await campo.boundingBox(), await boton.boundingBox()];
    expect(b!.x + b!.width, 'dentro por la derecha').toBeLessThanOrEqual(c!.x + c!.width);
    expect(b!.y, 'dentro por arriba').toBeGreaterThanOrEqual(c!.y);
    // El texto deja el sitio del botón: el relleno de la derecha es al menos lo que ocupa el botón desde el borde.
    const relleno = parseFloat((await styleOf(campo, ['padding-right']))['padding-right']);
    expect(relleno, 'el texto no pasa por debajo').toBeGreaterThanOrEqual(c!.x + c!.width - b!.x);
    await expect(boton).not.toContainText('Copiar');
    await boton.click();
    await expect(host.getByRole('button', { name: 'Código copiado' })).toBeVisible();
    await expect(host.locator('[aria-live="polite"]')).toHaveText('Código copiado');
  });
});

test.describe('solo lectura (DD-211 §10)', () => {
  /* Un campo de solo lectura no parece editable: sin borde (la seña de que se puede escribir), sobre otro fondo que el
   * campo editable de la misma página y con el texto igual de oscuro (no es `disabled`). El desplegable, sin flecha. */
  for (const [pagina, id, editable, control] of [
    ['inputtext', 'sc-inputtext-readonly', 'sc-inputtext', 'input'],
    ['inputnumber', 'sc-inputnumber-readonly', 'sc-inputnumber', 'input'],
    ['textarea', 'sc-textarea-readonly', 'sc-textarea', 'textarea'],
    ['select', 'sc-select-readonly', 'sc-select', '.sc-select__control'],
  ] as const) {
    test(`${id}: sin borde, sobre el fondo suave, con el texto a contraste completo`, async ({ page }) => {
      await gotoPage(page, pagina);
      const props = ['border-top-color', 'background-color', 'color'];
      const ro = await styleOf(page.getByTestId(id).locator(control).first(), props);
      const ed = await styleOf(page.getByTestId(editable).locator(control).first(), props);
      expect(ro['border-top-color'], 'sin borde').toBe('rgba(0, 0, 0, 0)');
      expect(ed['border-top-color'], 'el editable, con borde').not.toBe('rgba(0, 0, 0, 0)');
      expect(ro['background-color'], 'otro fondo que el editable').not.toBe(ed['background-color']);
      expect(ro['color'], 'el texto no se apaga').toBe(ed['color']);
    });
  }

  test('sc-textarea-readonly: sin el asa de cambiar el tamaño', async ({ page }) => {
    await gotoPage(page, 'textarea');
    expect((await styleOf(page.getByTestId('sc-textarea-readonly').locator('textarea'), ['resize']))['resize']).toBe('none');
  });

  test('sc-select-readonly: sin la flecha, que deja su sitio', async ({ page }) => {
    await gotoPage(page, 'select');
    const flecha = page.getByTestId('sc-select-readonly').locator('.sc-select__dropdown');
    await expect(flecha).toHaveCount(1);
    expect((await styleOf(flecha, ['visibility']))['visibility']).toBe('hidden');
    await expect(page.getByTestId('sc-select').locator('.sc-select__dropdown')).toBeVisible();
  });
});

test.describe('ayuda de campo', () => {
  /* La ayuda va a 7 de su control en todos los campos del DS (la especificación de Figma de `sc-select`). Tres se quedaban
   * a 3,5: copiaron el margen de `sc-inputtext` sin el `gap` del host que lo completa (barrido de las fichas, 2026-10-15). */
  for (const [pagina, id, control, ayuda] of [
    ['selectbutton', 'sc-selectbutton-ayuda', '.p-selectbutton', '.sc-selectbutton__msg'],
    ['inputtags', 'sc-inputtags-domains', '.p-inputtags', '.sc-inputtags__msg'],
    ['textarea', 'sc-textarea-copiar', 'textarea', '.sc-textarea__ayuda'],
  ] as const) {
    test(`${id}: la ayuda, a 7 del control`, async ({ page }) => {
      await gotoPage(page, pagina);
      const host = page.getByTestId(id);
      const [c, a] = [await host.locator(control).first().boundingBox(), await host.locator(ayuda).first().boundingBox()];
      expect(a!.y - (c!.y + c!.height)).toBeCloseTo(7, 0);
    });
  }
});

test.describe('sc-drawer', () => {
  test('abre, renderiza la cabecera con el relleno del Kit y cierra', async ({ page }) => {
    await gotoPage(page, 'drawer');
    await page.getByTestId('open-drawer').locator('button').click();
    const drawer = page.locator('.p-drawer');
    await expect(drawer).toBeVisible();
    const header = page.locator('.p-drawer-header');
    expect((await styleOf(header, ['padding-left']))['padding-left']).toBe(kitPx('overlay.modal.padding'));
    const title = page.locator('.p-drawer-title');
    expect(await styleOf(title, ['font-size', 'font-weight'])).toEqual({
      'font-size': '20px',
      'font-weight': '600',
    });
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
  });
});

test.describe('sc-progressbar', () => {
  test('métrica del Kit (alto, radio 6, label 12)', async ({ page }) => {
    await gotoPage(page, 'progressbar');
    const bar = page.getByTestId('sc-progressbar').locator('.p-progressbar');
    expect(await styleOf(bar, ['height', 'border-radius'])).toEqual({
      height: kitPx('progressbar.root.height'),
      'border-radius': '6px',
    });
    const label = page.getByTestId('sc-progressbar').locator('.p-progressbar-label');
    expect((await styleOf(label, ['font-size']))['font-size']).toBe('12px');
    await screenshotBaseline(page, 'progressbar');
  });
});

test.describe('sc-progressspinner', () => {
  test('renderiza el spinner', async ({ page }) => {
    await gotoPage(page, 'progressspinner');
    await expect(page.getByTestId('sc-progressspinner').locator('svg')).toBeVisible();
  });
});

test.describe('sc-radiobutton', () => {
  test('métrica del Kit (caja md, sm 14 y lg) y selección', async ({ page }) => {
    await gotoPage(page, 'radiobutton');
    const md = page.getByTestId('sc-radio-md').locator('.p-radiobutton');
    expect(await styleOf(md, ['width', 'height'])).toEqual({ width: kitPx('radiobutton.root.width'), height: kitPx('radiobutton.root.height') });
    const sm = page.getByTestId('sc-radio-sm').locator('.p-radiobutton');
    expect((await styleOf(sm, ['width']))['width']).toBe('14px');
    const lg = page.getByTestId('sc-radio-lg').locator('.p-radiobutton');
    expect((await styleOf(lg, ['width']))['width']).toBe(kitPx('radiobutton.root.lg.width'));
    await page.locator('#opt-b').click();
    await expect(page.getByTestId('sc-radio-md').locator('.p-radiobutton')).not.toHaveClass(/p-radiobutton-checked/);
    await screenshotBaseline(page, 'radiobutton');
  });
});

test.describe('sc-avatar', () => {
  test('spec del Kit: 28/42/56, radio 6, badge y grupo con offset -10.5', async ({ page }) => {
    await gotoPage(page, 'avatar');
    const md = page.getByTestId('sc-avatar-md').locator('.p-avatar');
    expect(await styleOf(md, ['width', 'height', 'font-size'])).toEqual({
      width: '28px',
      height: '28px',
      'font-size': '14px',
    });
    const lg = page.getByTestId('sc-avatar-lg').locator('.p-avatar');
    expect((await styleOf(lg, ['width']))['width']).toBe('42px');
    const xl = page.getByTestId('sc-avatar-xl').locator('.p-avatar');
    expect((await styleOf(xl, ['width']))['width']).toBe('56px');
    await expect(page.getByTestId('sc-avatar-badge').locator('.p-badge')).toBeVisible();
    const second = page.getByTestId('sc-avatargroup').locator('.p-avatar').nth(1);
    expect((await styleOf(second, ['margin-left']))['margin-left']).toBe('-10.5px');
    await screenshotBaseline(page, 'avatar');
  });
});

test.describe('sc-toast', () => {
  test('muestra el toast con tipografía del Kit (14/12)', async ({ page }) => {
    await gotoPage(page, 'toast');
    await page.getByTestId('toast-success').locator('button').click();
    const summary = page.locator('.p-toast-summary');
    await expect(summary).toBeVisible();
    expect((await styleOf(summary, ['font-size']))['font-size']).toBe('14px');
    const detail = page.locator('.p-toast-detail');
    expect((await styleOf(detail, ['font-size']))['font-size']).toBe('12px');
  });
});

test.describe('sc-divider', () => {
  test('métrica del Kit (margin 14, relleno del contenido) y variantes', async ({ page }) => {
    await gotoPage(page, 'divider');
    const h = page.getByTestId('sc-divider').locator('.p-divider');
    expect(await styleOf(h, ['margin-top', 'margin-bottom'])).toEqual({
      'margin-top': '14px',
      'margin-bottom': '14px',
    });
    const content = page.getByTestId('sc-divider-block').locator('.p-divider-content').first();
    expect((await styleOf(content, ['padding-left']))['padding-left']).toBe(kitPx('divider.horizontal.content.paddingX'));
    const v = page.getByTestId('sc-divider-v').locator('.p-divider');
    expect(await styleOf(v, ['margin-left', 'margin-right'])).toEqual({
      'margin-left': '14px',
      'margin-right': '14px',
    });
    await screenshotBaseline(page, 'divider');
  });
});

test.describe('sc-inputgroup', () => {
  test('compone input + addons con la métrica de form field', async ({ page }) => {
    await gotoPage(page, 'inputgroup');
    const input = page.getByTestId('ig-input');
    expect(await styleOf(input, ['padding-left', 'padding-top', 'font-size'])).toEqual({
      'padding-left': kitPx('formField.paddingX'),
      'padding-top': kitPx('formField.paddingY'),
      'font-size': '14px',
    });
    await expect(page.getByTestId('sc-inputgroup').locator('.p-inputgroupaddon').first()).toBeVisible();
    await screenshotBaseline(page, 'inputgroup');
  });

  /* La talla es del GRUPO: campo y addon a la vez, con la métrica de `sc-inputtext` de esa talla.
   * Hasta el 2026-09-15 el addon se quedaba en 14 en sm y lg: sus reglas apuntaban a una clase que
   * PrimeNG 22 ya no pone (DD-113). */
  for (const talla of ['sm', 'lg'] as const) {
    test(`size="${talla}" lleva campo y addon a la talla de sc-inputtext`, async ({ page }) => {
      await gotoPage(page, 'inputgroup');
      const grupo = page.getByTestId(`sc-inputgroup-${talla}`);
      const letra = kitPx(`formField.${talla}.fontSize`);
      expect(await styleOf(grupo.locator('input'), ['padding-left', 'padding-top', 'font-size'])).toEqual({
        'padding-left': kitPx(`formField.${talla}.paddingX`),
        'padding-top': kitPx(`formField.${talla}.paddingY`),
        'font-size': letra,
      });
      expect((await styleOf(grupo.locator('.p-inputgroupaddon'), ['font-size']))['font-size']).toBe(letra);
    });
  }
});

test.describe('sc-selectbutton', () => {
  test('el grupo se nombra por su rótulo, cada opción por su texto, y elegir marca aria-pressed', async ({ page }) => {
    await gotoPage(page, 'selectbutton');
    const host = page.getByTestId('sc-selectbutton');
    const grupo = host.locator('p-selectbutton');
    await expect(grupo).toHaveAttribute('role', 'group');
    // `p-selectbutton` pisa un `[attr.aria-labelledby]` puesto encima: el wrapper lo pasa por la entrada.
    await expect(grupo).toHaveAccessibleName('Vistas');
    const fallidas = host.getByRole('button', { name: 'Fallidas' });
    await expect(fallidas).toHaveAttribute('aria-pressed', 'false');
    await fallidas.click();
    await expect(fallidas).toHaveAttribute('aria-pressed', 'true');
    await expect(host.getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('la ayuda va debajo de las opciones y se anuncia con el grupo (DD-198)', async ({ page }) => {
    await gotoPage(page, 'selectbutton');
    const host = page.getByTestId('sc-selectbutton-ayuda');
    const grupo = host.locator('p-selectbutton');
    const ayuda = host.locator('.sc-selectbutton__msg');
    await expect(ayuda).toHaveText('Lo que oye el cliente al entrar en la cola.');
    const [g, a] = [await grupo.boundingBox(), await ayuda.boundingBox()];
    expect(a!.y, 'la ayuda, debajo de las opciones').toBeGreaterThanOrEqual(g!.y + g!.height);
    await expect(grupo).toHaveAccessibleDescription('Lo que oye el cliente al entrar en la cola.');
  });
});

test.describe('sc-fact-row y sc-icon-tile', () => {
  test('la fila es un par dt/dd dentro de un div del dl, con su baldosa decorativa y la clave como enlace', async ({ page }) => {
    await gotoPage(page, 'factrow');
    const lista = page.getByTestId('sc-fact-row-list');
    // dl > div > dt + dd: la lista de definiciones sigue siendo válida (DD-186).
    const estructura = await lista.evaluate((dl) =>
      [...dl.children].map((div) => `${div.tagName}:${[...div.children].map((c) => c.tagName).join('+')}`),
    );
    expect(estructura).toEqual(['DIV:DT+DD', 'DIV:DT+DD', 'DIV:DT+DD']);
    await expect(lista.getByRole('link', { name: 'Teléfono' })).toHaveAttribute('href', '#distribucion');
    await expect(lista.locator('sc-icon-tile').first()).toHaveAttribute('aria-hidden', 'true');
    // El valor, a la derecha de su clave.
    const fila = lista.locator('.sc-fact-row').first();
    const [clave, valor] = await Promise.all([fila.locator('dt').boundingBox(), fila.locator('dd').boundingBox()]);
    expect(valor!.x).toBeGreaterThan(clave!.x + clave!.width);
    // La píldora a 14, como los valores (`sc-tag size="md"`).
    expect(await fila.locator('.p-tag').evaluate((e) => getComputedStyle(e).fontSize)).toBe('14px');
  });
});

test.describe('sc-fileupload', () => {
  test('zona de soltar, botón «Subir archivo» y entrega al elegir; un tipo que no es, se rechaza', async ({ page }) => {
    await gotoPage(page, 'fileupload');
    const host = page.getByTestId('sc-fileupload-audio');
    await expect(host.getByRole('button', { name: 'Subir archivo' })).toBeVisible();
    // Con `auto` no hay botón de «Cancelar» ni un segundo de subir: solo el de elegir.
    await expect(host.getByRole('button', { name: /cancel/i })).toHaveCount(0);
    await expect(host.getByRole('button')).toHaveCount(1);
    await host.locator('input[type="file"]').setInputFiles({ name: 'espera.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFFdemo') });
    await expect(page.getByText('espera.wav', { exact: true })).toHaveCount(1);
    // `clearAfterSelect`: la lista se vacía, el nombre vive en el campo de al lado.
    await expect(host.getByText('espera.wav')).toHaveCount(0);
    await host.locator('input[type="file"]').setInputFiles({ name: 'voz.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('ID3') });
    await expect(host.getByText(/voz\.mp3/)).toBeVisible();
  });

  test('`saved`: lo guardado sale como subido, sin miniatura rota; elegir otro lo sustituye y la ✕ con nombre lo quita', async ({ page }) => {
    await gotoPage(page, 'fileupload');
    const host = page.getByTestId('sc-fileupload-saved');
    const filas = host.locator('.p-fileupload-file');
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('musica-espera.wav');
    await expect(filas.locator('.p-fileupload-file-thumbnail')).toBeHidden();
    // Con `auto`, sin «Subir» ni «Cancelar»: solo «Elegir» y la ✕ de su fila.
    await expect(host.getByRole('button', { name: 'Subir', exact: true })).toHaveCount(0);
    await expect(host.getByRole('button', { name: 'Cancelar', exact: true })).toHaveCount(0);
    await host.locator('input[type="file"]').setInputFiles({ name: 'otra.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('ID3') });
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('otra.mp3');
    await host.getByRole('button', { name: 'Quitar archivo' }).click();
    await expect(filas).toHaveCount(0);
  });

  test('sin `auto`, el «Advanced» de primeng.dev entero: lo elegido, pendiente con su barra y sin miniatura rota, hasta «Subir»', async ({ page }) => {
    await gotoPage(page, 'fileupload');
    const host = page.getByTestId('sc-fileupload-advanced');
    for (const boton of ['Elegir', 'Subir', 'Cancelar']) await expect(host.getByRole('button', { name: boton, exact: true })).toBeVisible();
    const filas = host.locator('.p-fileupload-file');
    await host.locator('input[type="file"]').setInputFiles({ name: 'voz.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('ID3') });
    await expect(filas).toHaveCount(1);
    await expect(host.locator('.p-progressbar')).toBeVisible();
    await expect(filas.locator('.p-fileupload-file-thumbnail')).toBeHidden();
    await host.getByRole('button', { name: 'Subir', exact: true }).click();
    await expect(filas).toHaveCount(1);
    await expect(host.locator('.p-progressbar')).toHaveCount(0);
  });
});

test.describe('sc-inputtags', () => {
  test('Enter y la coma añaden, Retroceso quita; la etiqueta y la ayuda llegan al campo de escribir', async ({ page }) => {
    await gotoPage(page, 'inputtags');
    const host = page.getByTestId('sc-inputtags-domains');
    // El nombre y la descripción entran por `pt`: `p-inputtags` no pasa `inputId` a su campo (DD-195).
    const input = host.getByRole('combobox', { name: 'Dominios permitidos' });
    await expect(input).toHaveAccessibleDescription('Las webs donde se puede insertar el chat.');
    await expect(host.locator('.p-chip')).toHaveCount(2);
    await input.pressSequentially('blog.example.com,');
    await expect(host.locator('.p-chip')).toHaveCount(3);
    await input.fill('docs.example.com');
    await input.press('Enter');
    await expect(host.locator('.p-chip').last()).toHaveText('docs.example.com');
    await input.press('Backspace');
    await expect(host.locator('.p-chip')).toHaveCount(3);
    expect(await styleOf(host.locator('.p-inputtags'), ['border-radius'])).toEqual({ 'border-radius': kitPx('formField.borderRadius') });
  });
});

test.describe('sc-tabs', () => {
  test('la tira lleva su nombre en el nodo tablist y cambia de pestaña con clic y flechas', async ({ page }) => {
    await gotoPage(page, 'tabs');
    const host = page.getByTestId('sc-tabs-icon');
    await expect(host.getByRole('tablist', { name: 'Vistas de la conversación' })).toBeVisible();
    await expect(host.getByRole('tab', { name: 'Transcripción' })).toHaveAttribute('aria-selected', 'true');
    await host.getByRole('tab', { name: 'Análisis' }).click();
    await expect(host.getByRole('tab', { name: 'Análisis' })).toHaveAttribute('aria-selected', 'true');
    // La apagada se ve, pero no se elige.
    await expect(host.getByRole('tab', { name: 'Auditoría' })).toHaveAttribute('aria-disabled', 'true');
    await expect(host.locator('sc-icon')).toHaveCount(3);
  });
});

test.describe('sc-search', () => {
  test('chrome del Kit: campo, icono lupa, clear y CVA', async ({ page }) => {
    await gotoPage(page, 'search');
    const input = page.getByTestId('sc-search').locator('input');
    expect(await styleOf(input, ['padding-top', 'border-radius', 'font-size'])).toEqual({
      'padding-top': kitPx('formField.paddingY'),
      'border-radius': kitPx('formField.borderRadius'),
      'font-size': '14px',
    });
    await expect(page.getByTestId('sc-search').locator('sc-icon').first()).toBeVisible();
    await input.fill('hola');
    await expect(page.getByText('Término: «hola»')).toBeVisible();
    await screenshotBaseline(page, 'search');
  });
});

test.describe('sc-datepicker', () => {
  test('chrome de campo (label/error) + métrica de form field y panel', async ({ page }) => {
    await gotoPage(page, 'datepicker');
    const input = page.getByTestId('sc-datepicker').locator('input');
    expect(await styleOf(input, ['padding-top', 'border-radius', 'font-size'])).toEqual({
      'padding-top': kitPx('formField.paddingY'),
      'border-radius': kitPx('formField.borderRadius'),
      'font-size': '14px',
    });
    await expect(page.getByTestId('sc-datepicker-error').getByText('La fecha no es válida')).toBeVisible();
    await input.click();
    // El panel que abre el campo: la demo enseña además uno en línea (selección múltiple, DD-251), que no es este.
    const panel = page.locator('.p-datepicker-panel:not(.p-datepicker-panel-inline)');
    await expect(panel).toBeVisible();
    expect((await styleOf(panel, ['border-radius']))['border-radius']).toBe('6px');
    await page.keyboard.press('Escape');
    await screenshotBaseline(page, 'datepicker');
  });

  test('atajos en columna: a la izquierda del calendario, también en línea (DD-297)', async ({ page }) => {
    await gotoPage(page, 'datepicker');
    const demo = page.getByTestId('sc-datepicker-presets-start');
    const atajos = (await demo.getByRole('group', { name: 'Atajos' }).boundingBox())!;
    const calendario = (await demo.locator('.sc-datepicker__calendars').boundingBox())!;
    /* En línea, PrimeNG pone el panel en `inline-block` con el mismo peso que la rejilla: la columna caía debajo. */
    expect(atajos.x + atajos.width, 'los atajos, a la izquierda').toBeLessThanOrEqual(calendario.x);
    expect(Math.abs(atajos.y - calendario.y), 'y a la misma altura').toBeLessThan(2);
  });
});

test.describe('sc-inputnumber', () => {
  test('métrica de form field + chrome de error', async ({ page }) => {
    await gotoPage(page, 'inputnumber');
    const input = page.getByTestId('sc-inputnumber').locator('input');
    expect(await styleOf(input, ['padding-top', 'border-radius', 'font-size'])).toEqual({
      'padding-top': kitPx('formField.paddingY'),
      'border-radius': kitPx('formField.borderRadius'),
      'font-size': '14px',
    });
    await expect(page.getByTestId('sc-inputnumber-error').getByText('Fuera de rango')).toBeVisible();
    await screenshotBaseline(page, 'inputnumber');
  });
});

test.describe('sc-multiselect', () => {
  test('el error se anuncia con el combobox, no con su envoltura (DD-133)', async ({ page }) => {
    await gotoPage(page, 'multiselect');
    const conError = page.getByTestId('sc-multiselect-error');
    // El combobox es el `<input>` oculto de PrimeNG, que es el que recibe el foco; la envoltura no lo recibe.
    const combobox = conError.getByRole('combobox');
    await expect(combobox).toHaveAccessibleDescription('Selecciona al menos uno');
    await expect(combobox).toHaveAttribute('aria-invalid', 'true');
    await expect(conError.locator('p-multiselect')).not.toHaveAttribute('aria-describedby');
  });

  test('solo icono conserva tamaños, nombre, teclado y opciones bloqueadas', async ({ page }) => {
    await gotoPage(page, 'multiselect');
    for (const [size, width] of [['sm', 28], ['md', 31.5], ['lg', 42]] as const) {
      const host = page.getByTestId(`sc-multiselect-icon-${size}`);
      await expect(host.getByRole('combobox')).toHaveAccessibleName('Columnas, 3 de 4');
      expect((await host.boundingBox())!.width).toBeCloseTo(width, 0);
      await expect(host.locator('sc-icon')).toHaveText('view_column');
    }
    const input = page.getByTestId('sc-multiselect-icon-md').getByRole('combobox');
    await input.focus();
    await input.press('ArrowDown');
    await expect(page.getByRole('option', { name: 'Nombre', exact: true })).toHaveClass(/p-disabled/);
    await page.getByRole('option', { name: 'Teléfono', exact: true }).click();
    await expect(input).toHaveAccessibleName('Columnas, 4 de 4');
    await expect(page.getByRole('listbox')).toBeVisible();
    await input.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(page.getByTestId('sc-multiselect-icon-disabled').getByRole('combobox')).toBeDisabled();
  });

  test('métrica de form field, opciones primitivas y overlay del Kit', async ({ page }) => {
    await gotoPage(page, 'multiselect');
    const field = page.getByTestId('sc-multiselect').locator('.p-multiselect');
    expect((await styleOf(field, ['border-radius']))['border-radius']).toBe('6px');
    await field.click();
    const overlay = page.locator('.p-multiselect-overlay');
    await expect(overlay).toBeVisible();
    expect((await styleOf(overlay, ['border-radius']))['border-radius']).toBe('6px');
    const option = page.locator('.p-multiselect-option').first();
    expect(await styleOf(option, ['padding-top', 'padding-left'])).toEqual({
      'padding-top': kitPx('list.option.paddingY'),
      'padding-left': kitPx('list.option.paddingX'),
    });
    await option.click();
    // Asserta sobre la label del campo (no un getByText global, que bajo carga
    // paralela casa también la opción del overlay aún abierto → strict violation).
    await expect(
      page.getByTestId('sc-multiselect').locator('.p-multiselect-label'),
    ).toContainText('Soporte');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('sc-multiselect-error').getByText('Selecciona al menos uno')).toBeVisible();
    await screenshotBaseline(page, 'multiselect');
  });

  /* PrimeNG 22.1.0 declara `selectAll` sin valor (undefined) y compara con `!== null`: sin pasarle
   * `null`, «todo seleccionado» salía siempre falso y la casilla de arriba volvía a marcarlo todo en
   * cada clic, sin quitar nada nunca (detectado en QA visual de la ficha de agente, 2026-09-14). */
  test('la casilla de «todos» marca y desmarca, también con una parte ya elegida', async ({ page }) => {
    await gotoPage(page, 'multiselect');
    const field = page.getByTestId('sc-multiselect-objetos').locator('.p-multiselect');
    const label = field.locator('.p-multiselect-label');
    await field.click();
    const overlay = page.locator('.p-multiselect-overlay');
    const todos = overlay.locator('.p-multiselect-header .p-checkbox');
    const elegidas = overlay.locator('.p-multiselect-option[aria-selected="true"]');

    await todos.click();
    await expect(elegidas).toHaveCount(3);
    await todos.click();
    await expect(elegidas).toHaveCount(0);
    await expect(label).toHaveText('Elige prioridades');

    await overlay.locator('.p-multiselect-option').first().click();
    await expect(elegidas).toHaveCount(1);
    await todos.click();
    await expect(elegidas).toHaveCount(3);
    await todos.click();
    await expect(elegidas).toHaveCount(0);
  });
});

test.describe('sc-grouppopover', () => {
  test('conteo y tooltip en hover con TODOS los nombres (hasta quince), sin cola «+N más»', async ({ page }) => {
    await gotoPage(page, 'grouppopover');
    const trigger = page.getByTestId('sc-grouppopover-many').locator('button, [role="button"], .sc-group-popover__trigger').first();
    await trigger.hover();
    // Es el tooltip del DS, no un popover: el diseño lo resuelve así en todos los listados.
    const tooltip = page.locator('.p-tooltip');
    await expect(tooltip).toBeVisible();
    await expect(page.locator('.p-popover')).toHaveCount(0);
    // Los siete, uno por línea.
    for (const nombre of ['Soporte', 'Ventas', 'Postventa', 'Calidad', 'Retención', 'Backoffice', 'Incidencias']) {
      await expect(tooltip).toContainText(nombre);
    }
    await expect(tooltip.getByText(/más$/)).toHaveCount(0);
    await screenshotBaseline(page, 'grouppopover');
  });

  test('pulsar la cifra emite `activated`: la demo lo cuenta, con el ratón y con el teclado', async ({ page }) => {
    await gotoPage(page, 'grouppopover');
    const cifra = page.getByTestId('sc-grouppopover-activated').getByRole('button');
    const veces = page.getByTestId('sc-grouppopover-activated-count');
    await expect(veces).toHaveText('0');
    await cifra.click();
    await expect(veces).toHaveText('1');
    await cifra.press('Enter');
    await expect(veces).toHaveText('2');
  });
});

test.describe('sc-column-selector', () => {
  test('abre el popover, lista columnas y conmuta visibilidad', async ({ page }) => {
    await gotoPage(page, 'columnselector');
    await page.getByTestId('sc-column-selector').locator('button').first().click();
    const overlay = page.locator('.p-popover');
    await expect(overlay).toBeVisible();
    await expect(overlay.getByText('Nombre')).toBeVisible();
    await expect(overlay.getByText('Grupo')).toBeVisible();
    // Un globo con casillas, no un menú (candidato 27 del barrido): se llama como su botón y no promete un menú.
    await expect(overlay.getByRole('menu')).toHaveCount(0);
    await expect(overlay).toHaveAttribute('aria-label', /.+/);
    expect((await styleOf(overlay, ['border-radius']))['border-radius']).toBe('6px');
    await screenshotBaseline(page, 'columnselector');
  });
});

test.describe('sc-confirmdialog', () => {
  test('abre con métrica del Kit, resuelve la Promise y respeta tonos', async ({ page }) => {
    await gotoPage(page, 'confirmdialog');
    await page.getByTestId('confirm-danger').locator('button').click();
    const dialog = page.locator('.p-confirmdialog');
    await expect(dialog).toBeVisible();
    expect((await styleOf(dialog, ['border-radius']))['border-radius']).toBe('12px');
    await expect(dialog.getByText('¿Eliminar el agente?')).toBeVisible();
    // Una confirmación que destruye abre con el foco en la opción segura: un Intro de más no borra.
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByTestId('confirm-result')).toHaveText('aceptado');
    await page.getByTestId('confirm-primary').locator('button').click();
    await page.locator('.p-confirmdialog').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByTestId('confirm-result')).toHaveText('rechazado');
  });

  test('con `target`, la misma pregunta sale en un globo pegado al botón, y Escape devuelve el foco (DD-205)', async ({ page }) => {
    await gotoPage(page, 'confirmdialog');
    const boton = page.getByTestId('confirm-popup').locator('button');
    await boton.click();
    const globo = page.getByRole('alertdialog', { name: '¿Expirar contraseña?' });
    await expect(globo).toHaveClass(/p-confirmpopup/);
    await expect(page.locator('.p-confirmdialog')).toHaveCount(0);
    await expect(globo.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(boton).toBeFocused();
    await expect(page.getByTestId('confirm-result')).toHaveText('rechazado');
  });

  /** Ancho y alto de maqueta: `boundingBox` mide con la escala de la animación de entrada aplicada. */
  const cajaDe = (locator: Locator) => locator.evaluate((el: HTMLElement) => ({ ancho: el.offsetWidth, alto: el.offsetHeight }));

  /** Líneas que se VEN de un texto recortado, y las que ocuparía entero (su alto sin recorte). */
  const lineasDe = (locator: Locator) =>
    locator.evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight);
      return { vistas: Math.round(el.clientHeight / lh), enteras: Math.round(el.scrollHeight / lh) };
    });

  test('medidas: 320 px con texto corto; 480 de tope, título en 2 líneas y descripción en 4 con texto largo', async ({ page }) => {
    await gotoPage(page, 'confirmdialog');
    await page.getByTestId('confirm-primary').locator('button').click();
    const dialog = page.locator('.p-confirmdialog');
    await expect(dialog).toBeVisible();
    expect((await cajaDe(dialog)).ancho).toBe(320);
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByTestId('confirm-long').locator('button').click();
    await expect(dialog).toBeVisible();
    const caja = await cajaDe(dialog);
    expect(caja.ancho).toBe(480);
    expect(caja.alto).toBeLessThanOrEqual(400);
    const titulo = dialog.locator('.p-dialog-title');
    const cuerpo = dialog.locator('.p-confirmdialog-message');
    // Las líneas «enteras» prueban que el texto de la demo sí pasa del tope: sin el recorte, esta sonda enrojece.
    expect(await lineasDe(titulo)).toEqual({ vistas: 2, enteras: expect.any(Number) });
    expect((await lineasDe(titulo)).enteras).toBeGreaterThan(2);
    expect((await lineasDe(cuerpo)).vistas).toBe(4);
    expect((await lineasDe(cuerpo)).enteras).toBeGreaterThan(4);
    // Lo recortado se puede leer entero al pasar el ratón.
    await expect(titulo).toHaveAttribute('title', /fin de semana»\?$/);
    await expect(cuerpo).toHaveAttribute('title', /no se puede deshacer\.$/);
    await page.keyboard.press('Escape');
  });

  test('tres botones: la tercera acción resuelve «tertiary», y Escape cuenta como rechazar', async ({ page }) => {
    await gotoPage(page, 'confirmdialog');
    const dialog = page.locator('.p-confirmdialog');
    const abrir = page.getByTestId('confirm-three').locator('button');
    await abrir.click();
    await expect(dialog.locator('.p-dialog-footer').getByRole('button')).toHaveText(['No guardar', 'Cancelar', 'Guardar']);
    await expect(dialog.getByRole('button', { name: 'Guardar', exact: true })).toBeFocused();
    await dialog.getByRole('button', { name: 'No guardar' }).click();
    await expect(page.getByTestId('confirm-result')).toHaveText('tercera');

    await abrir.click();
    await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByTestId('confirm-result')).toHaveText('aceptado');

    await abrir.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('confirm-result')).toHaveText('rechazado');
  });
});

test.describe('sc-alert-modal', () => {
  /** Ancho y alto de maqueta: `boundingBox` mide con la escala de la animación de entrada aplicada. */
  const cajaDe = (locator: Locator) => locator.evaluate((el: HTMLElement) => ({ ancho: el.offsetWidth, alto: el.offsetHeight }));

  /** Líneas que se VEN de un texto recortado, y las que ocuparía entero (su alto sin recorte). */
  const lineasDe = (locator: Locator) =>
    locator.evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight);
      return { vistas: Math.round(el.clientHeight / lh), enteras: Math.round(el.scrollHeight / lh) };
    });

  /** El color que resuelve un token, pintado en una sonda: así se compara con lo que pinta el modal. */
  const colorDe = (page: Page, token: string, prop: 'background-color' | 'color' | 'border-top-color') =>
    page.evaluate(
      ([t, p]) => {
        const sonda = document.createElement('div');
        sonda.style.setProperty(p === 'background-color' ? 'background' : p === 'color' ? 'color' : 'border', p === 'border-top-color' ? `1px solid var(${t})` : `var(${t})`);
        document.body.appendChild(sonda);
        const v = getComputedStyle(sonda).getPropertyValue(p);
        sonda.remove();
        return v;
      },
      [token, prop] as const,
    );

  test('las cuatro variantes pintan el tono del Kit en fondo, borde e icono; el título, en el color del modal (DD-265)', async ({ page }) => {
    await gotoPage(page, 'alertmodal');
    const superficie = (v: string) => page.getByTestId(`alert-${v}`).locator('.sc-custom-modal');
    const fondoBase = await colorDe(page, '--sc-dialog-bg', 'background-color');
    expect((await styleOf(superficie('default'), ['background-color']))['background-color']).toBe(fondoBase);
    const tituloBase = (await styleOf(superficie('default').locator('h2'), ['color']))['color'];
    for (const [v, kit] of [['info', 'info'], ['warning', 'warn'], ['error', 'error']] as const) {
      const fondo = await colorDe(page, `--sc-cmp-message-${kit}-background`, 'background-color');
      const borde = await colorDe(page, `--sc-cmp-message-${kit}-border-color`, 'border-top-color');
      const tinta = await colorDe(page, `--sc-cmp-message-${kit}-color`, 'color');
      // Sin esto la sonda no prueba nada: el tono de la variante tiene que ser OTRO que el del modal neutro, también en
      // la tinta, o un título teñido pasaría por neutro.
      expect(fondo).not.toBe(fondoBase);
      expect(tinta, v).not.toBe(tituloBase);
      const s = await styleOf(superficie(v), ['background-color', 'border-top-color']);
      expect(s, v).toEqual({ 'background-color': fondo, 'border-top-color': borde });
      expect((await styleOf(superficie(v).locator('.sc-custom-modal__header .sc-custom-modal__icon'), ['color']))['color'], v).toBe(tinta);
      // El tono lo dicen el fondo, el borde, el icono y el botón; el título va en el color del modal (DD-265).
      expect((await styleOf(superficie(v).locator('h2'), ['color']))['color'], v).toBe(tituloBase);
    }
  });

  test('superficie (DD-242): sin `surface` se tiñe; `plain` calca el confirm de antes (blanco, icono gris junto al mensaje)', async ({ page }) => {
    await gotoPage(page, 'alertmodal');
    const fondoBase = await colorDe(page, '--sc-dialog-bg', 'background-color');
    const bordeBase = await colorDe(page, '--sc-custom-modal-border-color', 'border-top-color');
    const texto = await colorDe(page, '--sc-text-primary', 'color');
    const iconoConfirm = await page.evaluate(() => {
      const sonda = document.createElement('div');
      sonda.style.fontSize = 'var(--sc-cmp-confirmdialog-icon-size)';
      document.body.appendChild(sonda);
      const v = getComputedStyle(sonda).fontSize;
      sonda.remove();
      return v;
    });
    for (const [v, kit] of [['error', 'error'], ['warning', 'warn']] as const) {
      const fondo = await colorDe(page, `--sc-cmp-message-${kit}-background`, 'background-color');
      expect(fondo).not.toBe(fondoBase);
      // Sin `surface`: la de siempre, teñida (un error del sistema).
      const tenida = page.getByTestId(`alert-${v}`).locator('.sc-custom-modal');
      expect((await styleOf(tenida, ['background-color']))['background-color'], v).toBe(fondo);
      // `plain`: el confirm centrado de antes. Fondo y borde del modal, texto en el color del modal, sin icono en la
      // cabecera y el de 21 junto al mensaje, en gris, y la X pequeña.
      const blanca = page.getByTestId(`alert-${v}-plain`).locator('.sc-custom-modal');
      expect(await styleOf(blanca, ['background-color', 'border-top-color']), v).toEqual({
        'background-color': fondoBase,
        'border-top-color': bordeBase,
      });
      expect((await styleOf(blanca.locator('h2'), ['color']))['color'], v).toBe(texto);
      await expect(blanca.locator('.sc-custom-modal__header .sc-custom-modal__icon'), v).toHaveCount(0);
      const icono = blanca.locator('.sc-alert-modal__content .sc-alert-modal__icon');
      expect(await styleOf(icono, ['color', 'font-size']), v).toEqual({ color: texto, 'font-size': iconoConfirm });
      expect((await styleOf(blanca.locator('.sc-custom-modal__close .p-button-icon'), ['font-size']))['font-size'], v).toBe('14px');
    }
    // Borrar y descartar, los mismos botones (enmienda DD-242 del 2026-11-02): «Cancelar» gris relleno a la izquierda
    // y la acción roja rellena a la derecha. El relleno no cambia de lado entre un aviso y otro.
    const botones = (v: string) => page.getByTestId(`alert-${v}-plain`).locator('.sc-custom-modal__footer button');
    const fondo = async (v: string, i: number) => (await styleOf(botones(v).nth(i), ['background-color']))['background-color'];
    const transparente = 'rgba(0, 0, 0, 0)';
    for (const i of [0, 1]) {
      expect(await fondo('error', i)).not.toBe(transparente);
      expect(await fondo('warning', i), `botón ${i} de warning`).toBe(await fondo('error', i));
    }
  });

  test('closeOnEscape=false (DD-242): Escape no cierra el error del sistema; la acción sí', async ({ page }) => {
    await gotoPage(page, 'alertmodal');
    await page.getByTestId('alert-system').locator('button').click();
    const dialogo = page.getByRole('alertdialog', { name: 'No se detecta el micrófono' });
    await expect(dialogo).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeVisible();
    await expect(page.getByTestId('alert-system-result')).toHaveText('—');
    await dialogo.getByRole('button', { name: 'Reintentar' }).click();
    await expect(dialogo).toHaveCount(0);
    await expect(page.getByTestId('alert-system-result')).toHaveText('action');
  });

  test('error: UN alertdialog con título de nombre y mensaje de descripción, foco en Cancelar, Escape avisa', async ({ page }) => {
    await gotoPage(page, 'alertmodal');
    await page.getByTestId('alert-open').locator('button').click();
    const dialogo = page.getByRole('alertdialog');
    await expect(dialogo).toHaveCount(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(dialogo).toHaveAccessibleName('¿Eliminar el agente «Ana Martín»?');
    await expect(dialogo).toHaveAccessibleDescription('Esta acción no se puede deshacer.');
    // Lo que destruye abre en la salida segura: un Intro de más no borra.
    await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    const ancho = (await cajaDe(dialogo.locator('.sc-custom-modal'))).ancho;
    expect(ancho).toBeGreaterThanOrEqual(320);
    expect(ancho).toBeLessThanOrEqual(480);
    await page.keyboard.press('Escape');
    await expect(dialogo).toHaveCount(0);
    await expect(page.getByTestId('alert-result')).toHaveText('escape');

    await page.getByTestId('alert-open').locator('button').click();
    await dialogo.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByTestId('alert-result')).toHaveText('action');
    await page.getByTestId('alert-open').locator('button').click();
    await dialogo.getByRole('button', { name: 'Cerrar' }).click();
    await expect(page.getByTestId('alert-result')).toHaveText('closed');
  });

  test('texto largo: 480 de tope y 400 de alto, título en 2 líneas y mensaje en 4; el tercer botón va primero', async ({ page }) => {
    await gotoPage(page, 'alertmodal');
    await page.getByTestId('alert-long').locator('button').click();
    const dialogo = page.getByRole('alertdialog');
    const superficie = dialogo.locator('.sc-custom-modal');
    await expect(superficie).toBeVisible();
    const caja = await cajaDe(superficie);
    expect(caja.ancho).toBe(480);
    expect(caja.alto).toBeLessThanOrEqual(400);
    // Las líneas «enteras» prueban que el texto de la demo sí pasa del tope: sin el recorte, esta sonda enrojece.
    const titulo = await lineasDe(superficie.locator('h2'));
    expect(titulo.vistas).toBe(2);
    expect(titulo.enteras).toBeGreaterThan(2);
    const mensaje = await lineasDe(superficie.locator('.sc-alert-modal__message'));
    expect(mensaje.vistas).toBe(4);
    expect(mensaje.enteras).toBeGreaterThan(4);
    await expect(superficie.locator('.sc-custom-modal__footer').getByRole('button')).toHaveText(['No guardar', 'Cancelar', 'Guardar']);
    await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await dialogo.getByRole('button', { name: 'No guardar' }).click();
    await expect(page.getByTestId('alert-result').first()).toHaveText('tertiary');
  });
});

test.describe('sc-custom-modal', () => {
  test('por servicio: UN diálogo con el título de nombre; Escape lo cierra', async ({ page }) => {
    await gotoPage(page, 'custommodal');
    await page.getByTestId('custom-open').locator('button').click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toHaveCount(1);
    await expect(dialogo).toHaveAccessibleName('Conversación con Ana Martín');
    await expect(dialogo).toHaveAccessibleDescription('12 mensajes · Chat');
    // Sin campos, el foco abre en la carcasa y no en un botón: el tooltip de la X se quedaba el primer Escape.
    await expect(dialogo.locator('.sc-custom-modal')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialogo).toHaveCount(0);
    await expect(page.getByTestId('custom-result')).toHaveText('escape');
  });

  test('con [(visible)]: abre al ancho pedido con el foco en la carcasa, Escape avisa con `closed` las dos veces y devuelve el foco', async ({ page }) => {
    await gotoPage(page, 'custommodal');
    const abrir = page.getByTestId('custom-declarative-open').locator('button');
    const dialogo = page.getByRole('dialog', { name: 'Editar categoría' });
    const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    for (let vez = 0; vez < 2; vez++) {
      await abrir.click();
      await expect(dialogo).toBeVisible();
      // Sin campos en el cuerpo, el foco abre en la carcasa y no en un botón (cuyo tooltip saldría al abrir).
      await expect(dialogo.locator('.sc-custom-modal')).toBeFocused();
      await expect(page.getByRole('tooltip')).toHaveCount(0);
      expect(await dialogo.locator('.sc-custom-modal').evaluate((el: HTMLElement) => el.offsetWidth)).toBe(Math.round(36 * rem));
      await page.keyboard.press('Escape');
      await expect(dialogo).toHaveCount(0);
      await expect(page.getByTestId('custom-declarative-result')).toHaveText('closed');
      await expect(abrir).toBeFocused();
    }
  });
});

test.describe('sc-inputtext', () => {
  test('chrome de campo + métrica del Kit + CVA, ifta y fluid', async ({ page }) => {
    await gotoPage(page, 'inputtext');
    const input = page.getByTestId('sc-inputtext').locator('input');
    expect(await styleOf(input, ['padding-left', 'padding-top', 'border-radius', 'font-size'])).toEqual({
      'padding-left': kitPx('formField.paddingX'),
      'padding-top': kitPx('formField.paddingY'),
      'border-radius': kitPx('formField.borderRadius'),
      'font-size': '14px',
    });
    await input.fill('hola');
    await expect(page.getByText('Valor: «hola»')).toBeVisible();
    await expect(page.getByTestId('sc-inputtext-error').getByText('El nombre no es válido')).toBeVisible();
    // ifta: label arriba-dentro del campo
    await expect(page.getByTestId('sc-inputtext-ifta').locator('.sc-inputtext__ifta-label')).toBeVisible();
    const sm = page.getByTestId('sc-inputtext-sm').locator('input');
    expect((await styleOf(sm, ['font-size']))['font-size']).toBe(kitPx('formField.sm.fontSize'));
    await screenshotBaseline(page, 'inputtext');
  });
});

/** La etiqueta de un campo y lo que la separa de su caja: la etiqueta única del sistema (DD-187, Caption 12/18/600 de
 *  DD-100 §4), a 7 de la caja (DD-217). */
const etiquetaDeCampo = (campo: Locator) =>
  campo.evaluate((host) => {
    const label = host.querySelector('label')!;
    const caja = host.querySelector('input')!;
    const s = getComputedStyle(label);
    return {
      fuente: `${s.fontSize}/${s.lineHeight}/${s.fontWeight}`,
      hueco: Math.round((caja.getBoundingClientRect().top - label.getBoundingClientRect().bottom) * 100) / 100,
    };
  });

test.describe('sc-password', () => {
  test('la etiqueta, la de todos los campos: como sc-inputtext (DD-187)', async ({ page }) => {
    await gotoPage(page, 'inputtext');
    const texto = await etiquetaDeCampo(page.getByTestId('sc-inputtext'));
    expect(texto.fuente).toBe('12px/18px/600');
    await gotoPage(page, 'password');
    expect(await etiquetaDeCampo(page.getByTestId('sc-password'))).toEqual(texto);
  });
});

test.describe('sc-select', () => {
  test('chrome + métrica del Kit, overlay, pTemplate y CVA', async ({ page }) => {
    await gotoPage(page, 'select');
    const field = page.getByTestId('sc-select').locator('.p-select');
    expect((await styleOf(field, ['border-radius']))['border-radius']).toBe('6px');
    await field.click();
    const overlay = page.locator('.p-select-overlay');
    await expect(overlay).toBeVisible();
    expect((await styleOf(overlay, ['border-radius']))['border-radius']).toBe('6px');
    const option = page.locator('.p-select-option').first();
    expect(await styleOf(option, ['padding-top', 'padding-left'])).toEqual({
      'padding-top': kitPx('list.option.paddingY'),
      'padding-left': kitPx('list.option.paddingX'),
    });
    await option.click();
    await expect(page.getByText('Valor: «Soporte»')).toBeVisible();
    // pTemplate re-proyectado: el item lleva el prefijo ★
    await page.getByTestId('sc-select-tmpl').locator('.p-select').click();
    await expect(page.locator('.p-select-option').filter({ hasText: '★ Alta' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('sc-select-error').getByText('Selecciona un grupo')).toBeVisible();
    await screenshotBaseline(page, 'select');
  });
});

test.describe('sc-toggleswitch', () => {
  test('métrica del Kit, toggle y readonly', async ({ page }) => {
    await gotoPage(page, 'toggleswitch');
    const sw = page.getByTestId('sc-toggle').locator('.p-toggleswitch');
    expect(await styleOf(sw, ['width', 'height'])).toEqual({ width: kitPx('toggleswitch.width'), height: kitPx('toggleswitch.height') });
    // toggle emite
    await sw.click();
    await expect(page.getByText('Estado: on')).toBeVisible();
    // readonly NO cambia el estado proyectado
    const ro = page.getByTestId('sc-toggle-ro').locator('.p-toggleswitch');
    await expect(ro).toHaveClass(/p-toggleswitch-checked/);
    await ro.click();
    await expect(ro).toHaveClass(/p-toggleswitch-checked/);
    await screenshotBaseline(page, 'toggleswitch');
  });
});

test.describe('sc-dialog', () => {
  test('card canónica: abre two-way, métrica del Kit (radio 12), header/footer y cierra', async ({ page }) => {
    await gotoPage(page, 'dialog');
    await page.getByTestId('open-dialog').locator('button').click();
    const dialog = page.locator('.sc-dialog');
    await expect(dialog).toBeVisible();
    // título + subtítulo + icono renderizados desde inputs
    await expect(dialog.getByText('¿Eliminar el agente?')).toBeVisible();
    await expect(dialog.getByText('Esta acción no se puede deshacer.')).toBeVisible();
    await expect(dialog.locator('sc-icon').first()).toBeVisible();
    // footer projection
    await expect(page.getByTestId('dialog-cancel')).toBeVisible();
    // la card canónica pinta su propio radio (Kit dialog = 12); el .p-dialog
    // host es transparente (showHeader=false).
    expect((await styleOf(dialog, ['border-radius']))['border-radius']).toBe('12px');
    // cierra con ESC → two-way baja a false
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  /* Un lector de pantalla anunciaba DOS diálogos modales: el `div.p-dialog` de PrimeNG, sin nombre
   * (su `aria-labelledby` apunta a una cabecera que no se pinta con `showHeader=false`), y dentro la
   * `section` del DS, con su título. Medido en el árbol de accesibilidad de Chromium el 2026-10-01.
   * Ahora es uno solo: el de PrimeNG, que es el que atrapa el foco, con el título de nombre. */
  test('se anuncia UN diálogo modal, con el título de nombre y el subtítulo de descripción', async ({ page }) => {
    await gotoPage(page, 'dialog');
    await page.getByTestId('open-dialog').locator('button').click();
    await expect(page.locator('.sc-dialog')).toBeVisible();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toHaveCount(1);
    await expect(dialogo).toHaveAccessibleName('¿Eliminar el agente?');
    await expect(dialogo).toHaveAccessibleDescription('Esta acción no se puede deshacer.');
    await expect(dialogo).toHaveAttribute('aria-modal', 'true');
    // El foco sigue atrapado en el diálogo que se anuncia.
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      await expect(dialogo.locator(':focus')).toHaveCount(1);
    }
  });

  test('dynamic dialog: abre componente al vuelo y resuelve onClose', async ({ page }) => {
    await gotoPage(page, 'dialog');
    await page.getByTestId('open-dynamic').locator('button').click();
    await expect(page.getByTestId('dyn-content')).toBeVisible();
    await page.getByTestId('dyn-close').locator('button').click();
    await expect(page.getByTestId('dyn-result')).toHaveText('ok');
  });
});

test.describe('sc-checkbox', () => {
  test('tri-estado nativo: none/some/all, ciclo y aria-checked=mixed', async ({ page }) => {
    await gotoPage(page, 'checkbox');
    // estado inicial: 1 de 3 → header 'some' → input.indeterminate
    const header = page.getByTestId('sc-checkbox-header').locator('input');
    expect(await header.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(true);
    await expect(header).toHaveAttribute('aria-checked', 'mixed');
    // click en header con 'some' → cycle emite false → todas off → header 'none'
    await header.click();
    await expect(page.getByText('Cabecera (none)')).toBeVisible();
    expect(await header.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(false);
    expect(await header.evaluate((el: HTMLInputElement) => el.checked)).toBe(false);
    // click de nuevo con 'none' → true → todas on → header 'all' + checked
    await header.click();
    await expect(page.getByText('Cabecera (all)')).toBeVisible();
    expect(await header.evaluate((el: HTMLInputElement) => el.checked)).toBe(true);
    // base nativa: es un <input type=checkbox> real
    await expect(header).toHaveJSProperty('type', 'checkbox');
    await screenshotBaseline(page, 'checkbox');
  });

  test('desactivada, la opacidad va una vez: el 60 % de Figma, no 0,6 × 0,6', async ({ page }) => {
    await gotoPage(page, 'checkbox');
    const casilla = page.getByTestId('sc-checkbox-disabled-all');
    await expect(casilla.locator('input')).toBeChecked();
    await expect(casilla.locator('input')).toBeDisabled();
    // La EFECTIVA: la de la caja por la de cada antepasado. Hasta DD-131 la caja llevaba la suya encima de la de
    // la casilla entera, y una marcada y fija se leía como apagada (0,36).
    const opacidad = await casilla.locator('.tri-checkbox__box').evaluate((caja) => {
      let o = 1;
      for (let n: Element | null = caja; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity || '1');
      return o;
    });
    expect(opacidad).toBeCloseTo(0.6, 2);
  });
});

test.describe('sc-empty-state', () => {
  test('métrica del Kit + CTA condicional + gap v/14', async ({ page }) => {
    await gotoPage(page, 'emptystate');

    // variante sin CTA: título visible, sin botón de acción
    const plain = page.getByTestId('sc-emptystate-plain');
    await expect(plain.locator('.empty-state__title')).toHaveText('No hay agentes todavía');
    await expect(plain.locator('.empty-state__cta')).toHaveCount(0);

    // contenedor: min-height reservado (no-shift empty→poblado) + gap v/14
    // (--sc-spacing-1-125 = 1.125 × 14 = 15.75)
    const root = plain.locator('.empty-state');
    expect(await styleOf(root, ['min-height', 'gap'])).toEqual({
      'min-height': '320px',
      gap: '15.75px',
    });

    // icono circular 64×64 (radius pill clamp)
    const icon = plain.locator('.empty-state__icon');
    expect(await styleOf(icon, ['width', 'height', 'border-radius'])).toEqual({
      width: '64px',
      height: '64px',
      'border-radius': '9999px',
    });

    // título con el text style h3-semibold (18/24/600) y cuerpo body-regular (14/20). Antes 16/600,
    // que no era ninguno de los 12 estilos del DS (2026-09-14).
    const title = plain.locator('.empty-state__title');
    expect(await styleOf(title, ['font-size', 'line-height', 'font-weight'])).toEqual({
      'font-size': '18px',
      'line-height': '24px',
      'font-weight': '600',
    });
    const body = plain.locator('.empty-state__body');
    expect(await styleOf(body, ['font-size', 'line-height'])).toEqual({
      'font-size': '14px',
      'line-height': '20px',
    });

    // variante con CTA: el botón es `sc-button` del DS, no uno hecho a mano
    const cta = page.getByTestId('sc-emptystate-cta');
    await expect(cta.locator('sc-button.empty-state__cta .p-button')).toBeVisible();

    await screenshotBaseline(page, 'emptystate');
  });
});

test.describe('sc-form-section-nav', () => {
  test('chip 28² (icono desnudo en flush), enlaces con su href, activo aria-current="page", punto de error, click controla', async ({ page }) => {
    await gotoPage(page, 'formsectionnav');

    const nav = page.getByTestId('sc-formnav-default');

    // 4 items
    await expect(nav.locator('.form-nav__item')).toHaveCount(4);

    // chip default 28×28
    const chip = nav.locator('.form-nav__icon').first();
    expect(await styleOf(chip, ['width', 'height'])).toEqual({ width: '28px', height: '28px' });

    // Cada fila es un ENLACE a su sección de esta misma página (DD-122), con el `#` de las rutas de
    // la doc: sin `prepareExternalUrl`, Cmd+clic saldría de sc-docs.
    await expect(nav.locator('.form-nav__item').nth(1)).toHaveAttribute('href', '#/components/formsectionnav?seccion=voz');
    await expect(nav.locator('[role="tab"]')).toHaveCount(0);

    // activo inicial = general → la página actual
    await expect(nav.locator('.form-nav__item--active')).toHaveAttribute('aria-current', 'page');

    // sección 'horario' con punto de error (required vacíos)
    await expect(nav.locator('.form-nav__item--has-error .form-nav__dot')).toHaveCount(1);

    // click en otra sección mueve el activo (controlado por el padre)
    await nav.locator('.form-nav__item').nth(1).click();
    await expect(nav.locator('.form-nav__item').nth(1)).toHaveClass(/form-nav__item--active/);

    // flush: icono DESNUDO, sin chip (el índice de Contact Center, Figma 393:12565).
    // Desde el 2026-09-14; antes era un chip de 32×32 con fondo.
    const flushChip = page.getByTestId('sc-formnav-flush').locator('.form-nav__icon').first();
    expect(await styleOf(flushChip, ['background-color'])).toEqual({ 'background-color': 'rgba(0, 0, 0, 0)' });
    const flushLabel = page.getByTestId('sc-formnav-flush').locator('.form-nav__label').first();
    expect(await styleOf(flushLabel, ['font-size'])).toEqual({ 'font-size': '14px' });

    // En un alta (DD-143): ✓ en las secciones que se dejaron completas, que el enlace dice; la que se
    // dejó sin lo obligatorio lleva el punto rojo, que gana al ✓, y tras pulsar «Crear», el texto de lo que falta
    // debajo, que el enlace también dice (DD-217).
    const alta = page.getByTestId('sc-formnav-alta');
    await expect(alta.locator('.form-nav__done')).toHaveCount(2);
    await expect(alta.locator('.form-nav__item').first()).toHaveAccessibleName(/General.*(completa|complete)/);
    await expect(alta.locator('.form-nav__item--has-error .form-nav__done')).toHaveCount(0);
    await expect(alta.locator('.form-nav__item--has-error .form-nav__hint')).toHaveText('Elige un horario');
    await expect(alta.locator('.form-nav__item--has-error')).toHaveAccessibleName(/Horario.*Elige un horario/);

    await screenshotBaseline(page, 'formsectionnav');
  });
});

test.describe('sc-bulk-edit-menu', () => {
  test('compone 2 sc-select + p-button; Aplicar emite commit', async ({ page }) => {
    await gotoPage(page, 'bulkeditmenu');
    const menu = page.getByTestId('sc-bulkedit');

    // dos selects (campo + valor)
    await expect(menu.locator('sc-select')).toHaveCount(2);

    // botón Aplicar (el effect inicializa field=estado / value=activo → habilitado)
    const apply = menu.locator('p-button button');
    await expect(apply).toBeEnabled();

    // click → emite commit con fieldLabel/valueLabel del consumidor
    await apply.click();
    const result = page.getByTestId('sc-bulkedit-result');
    await expect(result).toContainText('Estado');
    await expect(result).toContainText('Activo');

    await screenshotBaseline(page, 'bulkeditmenu');
  });
});

test.describe('sc-bulk-action-bar', () => {
  test('resumen pluralizado (sufijo colocado), acciones proyectadas, clear oculta', async ({ page }) => {
    await gotoPage(page, 'bulkactionbar');

    const bar = page.getByTestId('sc-bulkbar').locator('.bulk-bar');
    await expect(bar).toBeVisible();

    // resumen plural: "3 agentes seleccionados" (sufijo del dict colocado, es)
    await expect(bar.locator('.bulk-bar__summary')).toContainText('3 agentes seleccionados');

    // acciones proyectadas a la derecha
    await expect(bar.locator('.bulk-bar__actions')).toContainText('Editar');

    // clear → count 0 → barra desmontada (@if visible)
    await bar.locator('.bulk-bar__clear').click();
    await expect(page.getByTestId('sc-bulkbar').locator('.bulk-bar')).toHaveCount(0);

    await screenshotBaseline(page, 'bulkactionbar');
  });

  test('tras aplicar, sin selección, cuenta el resultado con «Deshacer» pegado al texto (DD-196)', async ({ page }) => {
    await gotoPage(page, 'bulkactionbar');
    const host = page.getByTestId('sc-bulkbar-result');
    await expect(host.locator('.bulk-bar'), 'sin resultado no se ve').toHaveCount(0);

    await page.getByRole('button', { name: 'Aplicar un cambio' }).click();
    const bar = host.locator('.bulk-bar');
    await expect(bar.locator('.bulk-bar__summary')).toContainText('Cambio aplicado a 3 agentes');
    // «Deshacer» va junto a su texto, en el resumen, y no en la otra punta de la barra.
    const deshacer = bar.locator('.bulk-bar__summary').getByRole('button', { name: 'Deshacer' });
    const [texto, boton] = [await bar.locator('sc-message').boundingBox(), await deshacer.boundingBox()];
    expect(boton!.x - (texto!.x + texto!.width), 'Deshacer, pegado al texto').toBeLessThan(20);

    await deshacer.click();
    await expect(bar.locator('.bulk-bar__summary')).toContainText('Cambio revertido');
    await expect(bar.getByRole('button', { name: 'Deshacer' })).toHaveCount(0);

    await bar.getByRole('button', { name: 'Cerrar' }).click();
    await expect(host.locator('.bulk-bar')).toHaveCount(0);
  });
});

test.describe('sc-form-danger-zone', () => {
  test('frame destructivo + botón danger dispara action', async ({ page }) => {
    await gotoPage(page, 'formdangerzone');

    const zone = page.getByTestId('sc-dangerzone');
    await expect(zone.locator('.danger-zone__title')).toHaveText('Zona de peligro');
    await expect(zone.locator('.danger-zone__description')).toContainText('permanente');

    // botón danger (p-button severity danger outlined) dispara la acción
    const btn = zone.locator('p-button button');
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(page.getByTestId('sc-dangerzone-fired')).toBeVisible();

    await screenshotBaseline(page, 'formdangerzone');
  });
});

test.describe('sc-sticky-form-header', () => {
  test('deprecated/retenido: el lápiz abre el rename inline + Save presente', async ({ page }) => {
    await gotoPage(page, 'stickyformheader');

    const edit = page.getByTestId('sc-sticky-edit');
    await expect(edit.locator('.sticky-header__name')).toHaveText('Soporte Ventas');

    // click en el lápiz → input de rename inline + check/close
    await edit.locator('.sticky-header__icon-btn').first().click();
    await expect(edit.locator('.sticky-header__name-input')).toBeVisible();

    // botón Save en el cluster de acciones
    await expect(edit.locator('.sticky-header__actions p-button button')).toBeVisible();

    await screenshotBaseline(page, 'stickyformheader');
  });
});

test.describe('sc-impact-preview-dialog', () => {
  test('compone sc-custom-modal; pruning de items + confirm emite supervivientes', async ({ page }) => {
    await gotoPage(page, 'impactpreviewdialog');
    await page.getByTestId('open-impact').click();

    const dialog = page.getByTestId('sc-impact');
    await expect(dialog.locator('.sc-custom-modal')).toBeVisible();

    // 3 items proyectados en el body de la card
    await expect(dialog.locator('.item')).toHaveCount(3);

    // quitar el primero → 2 items (el último no se puede quitar)
    await dialog.locator('.item').first().locator('.item__remove').click();
    await expect(dialog.locator('.item')).toHaveCount(2);

    // confirmar (botón primario del footer) → emite los 2 supervivientes
    await dialog.locator('[scCustomModalFooter] p-button').last().locator('button').click();
    await expect(page.getByTestId('impact-result')).toHaveText('confirmado: 2');
  });
});

test.describe('sc-delete-entity-dialog', () => {
  test('single: retype del nombre habilita Delete; compone sc-custom-modal', async ({ page }) => {
    await gotoPage(page, 'deleteentitydialog');
    await page.getByTestId('open-single').click();

    const dialog = page.getByTestId('sc-delete-single');
    await expect(dialog.locator('.sc-custom-modal')).toBeVisible();

    // Delete deshabilitado hasta teclear el nombre exacto
    const del = dialog.getByTestId('delete-confirm-btn').locator('button');
    await expect(del).toBeDisabled();
    await dialog.locator('#delete-confirm-input').fill('Agente Soporte');
    await expect(del).toBeEnabled();

    await del.click();
    await expect(page.getByTestId('delete-result')).toHaveText('borrado: single');
  });

  test('bulk: la MISMA puerta tecleada, sin lista de nombres, y confirm emite todos', async ({ page }) => {
    await gotoPage(page, 'deleteentitydialog');
    await page.getByTestId('open-bulk').click();

    const dialog = page.getByTestId('sc-delete-bulk');
    const del = dialog.getByTestId('delete-confirm-btn').locator('button');
    const input = dialog.locator('#delete-confirm-input');

    // La misma puerta que el de uno: Delete no se habilita hasta teclear cuántos.
    await expect(del).toBeDisabled();
    const target = (await input.getAttribute('placeholder')) ?? '';
    expect(target, 'lo que se teclea empieza por la cifra').toMatch(/^3 /);
    await input.fill(target);
    await expect(del).toBeEnabled();

    // Sin el muro de nombres quitables: con 500 seleccionados se salía del diálogo.
    await expect(dialog.locator('.delete-entity__chip')).toHaveCount(0);

    await del.click();
    await expect(page.getByTestId('delete-result')).toHaveText('borrado: bulk:3');
  });
});

test.describe('sc-color-dot-picker', () => {
  test('9 colores (con el marrón, DD-176) en un SelectButton: el elegido pulsado y con su nombre debajo, clic y teclado cambian (two-way)', async ({ page }) => {
    await gotoPage(page, 'colordotpicker');
    const picker = page.getByTestId('sc-dotpicker');
    const colores = picker.getByRole('button');

    // 9 colores categóricos, cada uno con su nombre para el lector
    await expect(colores).toHaveCount(9);

    // inicial 'blue' (índice 6): pulsado, y su nombre escrito debajo
    await expect(picker.locator('[aria-pressed="true"]')).toHaveAttribute('aria-label', 'blue');
    await expect(picker.locator('.sc-selectbutton__msg')).toHaveText('blue');

    // clic en el primero (gray) → two-way actualiza
    await colores.first().click();
    await expect(page.getByTestId('dotpicker-value')).toHaveText('seleccionado: gray');

    // con teclado (DD-205, candidato 26): el de SelectButton, Tab pasa al siguiente y Espacio lo elige
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(picker.locator('[aria-pressed="true"]')).not.toHaveAttribute('aria-label', 'gray');

    await colores.first().click();
    await screenshotBaseline(page, 'colordotpicker');
  });
});

test.describe('sc-tag variante label', () => {
  test('§4.1: label pinta bg/text del color categórico, SIN punto; default intacto', async ({
    page,
  }) => {
    await gotoPage(page, 'tag');

    const red = page.getByTestId('sc-tag-label-red').locator('.sc-tag__label');
    // El punto se fue: en una pastilla TINTADA el color ya está en el fondo y en el
    // texto, así que el punto lo repetía por tercera vez. Esta guarda es para que no
    // vuelva sin que nadie lo decida.
    await expect(red.locator('.sc-tag__dot')).toHaveCount(0);
    // bg = --sc-label-red-bg (red-50) · text = --sc-label-red-text (red-700)
    expect(await styleOf(red, ['background-color', 'color'])).toEqual({
      'background-color': 'rgb(254, 242, 242)',
      color: 'rgb(185, 28, 28)',
    });

    // default (lote 1) intacto: el primer tag sigue siendo <p-tag>
    await expect(page.getByTestId('sc-tag').locator('.p-tag')).toBeVisible();
  });
});

test.describe('sc-chip variante label', () => {
  test('§4.1: label removible tintado SIN punto; × emite removed; default intacto', async ({
    page,
  }) => {
    await gotoPage(page, 'chip');

    const label = page.getByTestId('sc-chip-label').locator('.sc-chip__label');
    await expect(label.locator('.sc-chip__dot')).toHaveCount(0);
    // azul = --sc-label-blue-bg (sky-50 #eef4ff, DD-247)
    expect((await styleOf(label, ['background-color']))['background-color']).toBe(
      'rgb(238, 244, 255)',
    );

    // botón × emite removed
    await label.locator('.sc-chip__label-remove').click();
    await expect(page.getByTestId('sc-chip-label-removed')).toBeVisible();

    // default (lote 1) intacto: el primer chip sigue siendo <p-chip>
    await expect(page.getByTestId('sc-chip').locator('.p-chip')).toBeVisible();
  });
});

test.describe('sc-avatar fallback de ilustración', () => {
  test('§4.2: sin foto + illustrationName pinta el SVG hasheado (pool abstract)', async ({ page }) => {
    await gotoPage(page, 'avatar');

    const img = page.getByTestId('sc-avatar-illus').locator('img');
    await expect(img).toBeVisible();
    // src = {base}/abstract/abstract-0N.svg (hash DJB2 estable del nombre)
    await expect(img).toHaveAttribute('src', /assets\/avatars\/abstract\/abstract-0[0-2]\.svg$/);
    // a11y: sin ariaLabel explícito, el nombre ES el accesible name (paridad con
    // el role=img aria-label=name del retirado illustrated-avatar; el img de
    // p-avatar no lleva alt). Sin esto la ilustración quedaría sin nombre.
    await expect(img).toHaveAttribute('aria-label', 'Inés García');
  });
});

test.describe('sc-photo-upload', () => {
  test('§10 bespoke: input file nativo + fallback de ilustración por name', async ({ page }) => {
    await gotoPage(page, 'photoupload');
    const upload = page.getByTestId('sc-photoupload');

    // sin foto + name → ilustración hasheada (pool abstract)
    const img = upload.locator('.photo-upload__illustrated');
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute('src', /assets\/avatars\/abstract\/abstract-0[0-2]\.svg$/);

    // input file nativo (bespoke as-is, no p-fileupload)
    await expect(upload.locator('input[type=file]')).toHaveCount(1);

    await screenshotBaseline(page, 'photoupload');
  });
});

test.describe('sc-command-palette', () => {
  test('data-driven: abre, agrupa, ↓+Enter ejecuta, filtra por keyword, Esc cierra', async ({
    page,
  }) => {
    await gotoPage(page, 'commandpalette');
    const palette = page.locator('.palette[role="dialog"]');
    await expect(palette).toBeHidden();

    /* Abre con TECLADO y con el ratón aparcado fuera, a propósito.
     *
     * Esto empezó siendo una tirita: el palette resaltaba el ítem bajo el cursor con
     * `(mouseenter)`, Playwright deja el ratón donde hizo clic, y al abrirse el overlay
     * DEBAJO del puntero el resaltado saltaba a ese ítem. Medido el 2026-08-24: con
     * `.click()` el activo al abrir era «Usuarios» (3) y ↓ ejecutaba «Crear grupo». O sea
     * que el `.click()` ataba esta aserción de TECLADO a la geometría de la página, y bastó
     * con que la cabecera de sc-docs adelgazara 1px para volverla roja.
     *
     * La CAUSA ya está arreglada en el componente (`(mouseenter)` → `(mousemove)`; el gate
     * es el test de aquí abajo), así que hoy el `.click()` también daría verde. Se abre por
     * teclado igual: una aserción de teclado se prueba con el teclado, y así este test mide
     * el modelo de teclado y no el sitio donde quedó el ratón. `focus()` + Enter dispara el
     * mismo handler del botón (es un `<button>`), sin mover el puntero. */
    await page.mouse.move(0, 0);
    await page.getByTestId('open-palette').focus();
    await page.keyboard.press('Enter');
    await expect(palette).toBeVisible();

    // data-driven: 6 comandos provistos por el consumidor, agrupados en 2
    // categorías de display (Páginas / Acciones) — el DS no las conoce.
    await expect(palette.locator('.palette__item')).toHaveCount(6);
    await expect(palette.locator('.palette__group-title')).toHaveText(['Páginas', 'Acciones']);

    // ↓ resalta el 2º comando (Grupos); Enter ejecuta su action y cierra.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('palette-last-run')).toHaveText('Ejecutado: Grupos');
    await expect(palette).toBeHidden();

    // filtro por keyword: "crear" deja solo las 2 acciones (match label/keywords).
    await page.getByTestId('open-palette').click();
    await expect(palette).toBeVisible();
    await palette.locator('.palette__input').fill('crear');
    await expect(palette.locator('.palette__item')).toHaveCount(2);

    // Esc cierra.
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();

    await screenshotBaseline(page, 'commandpalette');
  });

  /* El resaltado inicial NO puede depender de dónde quedó el ratón.
   *
   * La paleta se abre sobre todo por atajo (⌘K), y el puntero se queda donde
   * estuviera. Con `(mouseenter)` el navegador disparaba el hover al aparecer el
   * overlay bajo un cursor QUIETO —`mouseover`+`mouseenter` sí, `mousemove` no— y
   * el resaltado saltaba a ese ítem: medido el 2026-08-24, con el puntero sobre el
   * ítem 3 el activo al abrir era «Usuarios» en vez de «Dashboard», así que la
   * primera flecha partía de un sitio que el usuario no eligió.
   *
   * ⚠️ Este test NO puede leer el resaltado y ya: la primera versión lo hacía y
   * pasaba en VERDE contra el componente sin arreglar, porque leía antes de que el
   * evento llegara. Por eso espera primero a que el `mouseover` bajo el puntero
   * parado esté CONFIRMADO —el estímulo llegó— y solo entonces exige que el activo
   * siga siendo el ítem 0. Con esa espera, contra `(mouseenter)` se pone rojo. */
  test('el ratón parado sobre la lista NO roba el resaltado inicial', async ({ page }) => {
    await gotoPage(page, 'commandpalette');
    const palette = page.locator('.palette[role="dialog"]');
    const items = palette.locator('.palette__item');
    const activeIndex = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll('.palette__item')).findIndex((el) =>
          el.classList.contains('palette__item--active'),
        ),
      );
    const openByKeyboard = async () => {
      await page.getByTestId('open-palette').focus();
      await page.keyboard.press('Enter');
      await expect(palette).toBeVisible();
    };

    /* Abre con el ratón fuera para medir DÓNDE cae cada ítem, y ciérrala. */
    await page.mouse.move(0, 0);
    await openByKeyboard();
    const boxes = await items.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
      }),
    );
    expect(await activeIndex()).toBe(0);
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();

    /* Aparca el puntero donde caerá el ítem 3 e instrumenta el `mouseover`. */
    await page.mouse.move(boxes[3].x, boxes[3].y);
    await page.evaluate(() => {
      (window as unknown as { __hovered: boolean }).__hovered = false;
      document.addEventListener(
        'mouseover',
        (e) => {
          if ((e.target as HTMLElement).closest?.('.palette__item')) {
            (window as unknown as { __hovered: boolean }).__hovered = true;
          }
        },
        true,
      );
    });

    /* Reabre por teclado, sin mover el ratón ni un píxel. */
    await openByKeyboard();

    /* El estímulo LLEGÓ (si esto no se cumple, el test no está midiendo nada)… */
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __hovered: boolean }).__hovered), {
        timeout: 5_000,
      })
      .toBe(true);
    /* …y aun así el resaltado sigue donde lo dejó la apertura. */
    expect(await activeIndex()).toBe(0);

    /* Y el hover sigue vivo: en cuanto el ratón se MUEVE de verdad, manda él. */
    await page.mouse.move(boxes[1].x, boxes[1].y, { steps: 8 });
    await expect(items.nth(1)).toHaveClass(/palette__item--active/);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('palette-last-run')).toHaveText('Ejecutado: Grupos');
  });

  /* Las flechas arrastran la VISTA, no solo el resaltado.
   *
   * `.palette__body` scrollea (`overflow-y:auto` bajo un panel `max-height:70vh`) y
   * en supervisor la lista es el árbol de navegación entero. Medido el 2026-08-24
   * con la ventana a 1280x400: sin `scrollIntoView`, `scrollTop` se quedaba en 0 las
   * cinco pulsaciones y a partir de la tercera el activo caía 3, 78 y 112 px por
   * debajo del borde visible, así que ↓ + Enter ejecutaba algo invisible.
   *
   * La ventana baja es el instrumento: si con ella la lista NO scrollease, este test
   * no mediría nada — por eso lo primero que hace es exigir que scrollee. */
  test('las flechas arrastran la vista: el resaltado no se sale de la lista', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 400 });
    await gotoPage(page, 'commandpalette');
    const palette = page.locator('.palette[role="dialog"]');

    const state = () =>
      page.evaluate(() => {
        const body = document.querySelector('.palette__body') as HTMLElement;
        const items = Array.from(document.querySelectorAll('.palette__item')) as HTMLElement[];
        const idx = items.findIndex((el) => el.classList.contains('palette__item--active'));
        const b = body.getBoundingClientRect();
        const a = items[idx]?.getBoundingClientRect();
        return {
          idx,
          scrollable: body.scrollHeight > body.clientHeight + 1,
          inView: a ? a.top >= b.top - 1 && a.bottom <= b.bottom + 1 : false,
        };
      });

    await page.mouse.move(5, 5);
    await page.getByTestId('open-palette').focus();
    await page.keyboard.press('Enter');
    await expect(palette).toBeVisible();
    expect((await state()).scrollable, 'la ventana baja debe forzar scroll en la lista').toBe(true);

    const items = palette.locator('.palette__item');
    for (let i = 1; i <= 5; i++) {
      await page.keyboard.press('ArrowDown');
      /* Espera RETENTANTE al resaltado antes de medir: leer la geometría a pelo
       * justo después de la tecla lo pilla antes de que Angular pinte la clase, y
       * eso ya dio un verde falso en la primera versión del test de arriba. */
      await expect(items.nth(i)).toHaveClass(/palette__item--active/);
      const s = await state();
      expect(s.inView, `tras ↓ x${i} el ítem ${i} debe seguir DENTRO de la lista`).toBe(true);
    }
  });
});

test.describe('sc-keyboard-shortcuts', () => {
  test('cheat-sheet: botón y ? abren (default colocado + i18n es), Esc cierra y devuelve el foco', async ({ page }) => {
    await gotoPage(page, 'keyboardshortcuts');
    const sheet = page.getByRole('dialog', { name: 'Atajos de teclado' });
    await expect(sheet).toBeHidden();

    // abre vía open() del servicio (botón demo) → contenido del default colocado.
    const opener = page.getByTestId('open-shortcuts');
    await opener.click();
    await expect(sheet).toBeVisible();
    // Es un `sc-custom-modal` (DD-140, DD-241): el foco entra al abrir, en la carcasa, que no tiene controles. En la X
    // no, que su tooltip se quedaba el primer Escape.
    await expect.poll(() => sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    // default colocado: 2 grupos intrínsecos, i18n resuelto (es), 4+3 = 7 filas.
    await expect(sheet.locator('.kbd-sheet__group')).toHaveCount(2);
    await expect(sheet.locator('.kbd-sheet__group-title')).toHaveText([
      'Navegación',
      'En la paleta',
    ]);
    await expect(sheet.locator('.kbd-sheet__row')).toHaveCount(7);

    // Esc cierra y el foco vuelve a quien lo abrió.
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();

    // la tecla `?` (atajo intrínseco del DS) también abre el cheat-sheet.
    await page.keyboard.press('?');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    await screenshotBaseline(page, 'keyboardshortcuts');
  });
});

test.describe('sc-inline-rename-cell', () => {
  test('edita in-place: autofocus, vacío deshabilita, Enter confirma, Esc revierte', async ({
    page,
  }) => {
    await gotoPage(page, 'inlinerenamecell');
    await expect(page.getByTestId('rename-value')).toHaveText('Valor: Equipo de Soporte');

    // entra a modo edición → autofocus en el input con el valor sembrado y seleccionado entero: lo que se
    // teclea lo sustituye. Con teclas de verdad y no con `fill()`, que vacía el campo antes de escribir y por
    // eso no veía que la selección se perdía (lo tecleado se pegaba detrás del nombre).
    await page.getByTestId('start-edit').click();
    const input = page.getByTestId('sc-inline-rename').locator('input');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('Equipo de Soporte');
    await page.keyboard.type('Soporte VIP');
    await expect(input).toHaveValue('Soporte VIP');

    // vacío / solo-espacios deshabilita el commit.
    await input.fill('   ');
    await expect(page.getByTestId('sc-inline-rename').locator('.rename__btn--commit')).toBeDisabled();

    // teclear + Enter confirma (valor trimmeado).
    await input.fill('Ventas');
    await input.press('Enter');
    await expect(page.getByTestId('rename-value')).toHaveText('Valor: Ventas');

    // re-edita y Esc revierte (el valor no cambia).
    await page.getByTestId('start-edit').click();
    const input2 = page.getByTestId('sc-inline-rename').locator('input');
    await input2.fill('Borrado');
    await input2.press('Escape');
    await expect(page.getByTestId('rename-value')).toHaveText('Valor: Ventas');

    await screenshotBaseline(page, 'inlinerenamecell');
  });
});

test.describe('sc-datatable', () => {
  test('columnas fijas nativas a ambos lados, sombra según scroll y fondo de selección', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await gotoPage(page, 'datatable');
    const table = page.getByTestId('sc-datatable-frozen');
    await table.scrollIntoViewIfNeeded();
    const row = table.locator('tbody tr').first();
    // La de la izquierda es la última fija de ese lado (la que lleva la sombra); delante va la casilla, también fija.
    const left = row.locator('.sc-datatable__frozen-left-edge');
    const right = row.locator('.p-datatable-frozen-column').last();
    const check = row.locator('td.sc-datatable__check');
    await expect(left).toHaveCSS('position', 'sticky');
    await expect(right).toHaveCSS('position', 'sticky');
    await expect(check).toHaveCSS('position', 'sticky');
    await expect(left).toHaveCSS('box-shadow', 'none');
    await expect(right).not.toHaveCSS('box-shadow', 'none');
    await table.locator('.p-datatable-table-container').evaluate(el => { el.scrollLeft = el.scrollWidth; });
    await expect(left).not.toHaveCSS('box-shadow', 'none');
    await expect(right).toHaveCSS('box-shadow', 'none');
    // DD-193: con la casilla sin fijar, PrimeNG dejaba el nombre a su ancho del borde y la casilla pasaba por debajo.
    const pegadas = await table.locator('.p-datatable-table-container').evaluate(caja => {
      const borde = caja.getBoundingClientRect().left;
      const fila = caja.querySelector('tbody tr')!;
      const casilla = fila.querySelector('td.sc-datatable__check')!.getBoundingClientRect();
      const nombre = fila.querySelector('.sc-datatable__frozen-left-edge')!.getBoundingClientRect();
      return { casilla: Math.round(casilla.left - borde), nombre: Math.round(nombre.left - casilla.right) };
    });
    expect(pegadas, 'la casilla en el borde y el nombre justo detrás, tras desplazar').toEqual({ casilla: 0, nombre: 0 });
    await table.locator('.p-datatable-table-container').evaluate(el => { el.scrollLeft = 0; });
    await row.locator('p-table-checkbox').click();
    await expect(row).toHaveClass(/p-datatable-row-selected/);
    const backgrounds = await right.evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el.parentElement!).backgroundColor]);
    expect(backgrounds[0]).toBe(backgrounds[1]);
    expect(backgrounds[0]).not.toMatch(/transparent|rgba\([^)]*, 0\)/);
    // DD-194: el nombre es la cabecera de su fila (`th`), pinta como su vecina `td` y, fijo, toma el fondo de la fila.
    await expect(left).toHaveAttribute('scope', 'row');
    const nombre = await left.evaluate(th => {
      const td = th.nextElementSibling!;
      const props = ['padding-left', 'padding-top', 'font-weight', 'font-size', 'text-align', 'border-bottom-width', 'border-bottom-color'];
      return {
        distintas: props.filter(p => getComputedStyle(th).getPropertyValue(p) !== getComputedStyle(td).getPropertyValue(p)),
        fondo: getComputedStyle(th).backgroundColor === getComputedStyle(th.parentElement!).backgroundColor,
      };
    });
    expect(nombre).toEqual({ distintas: [], fondo: true });
  });

  test('MVP: column-defs + cellTemplate, orden, selección, paginador, slots proyectados', async ({
    page,
  }) => {
    await gotoPage(page, 'datatable');
    const dt = page.getByTestId('sc-datatable');

    // slot [scTableCaption] proyectado dentro del pTemplate caption.
    await expect(dt.locator('.dt-caption')).toHaveText('Agentes (7)');

    // 1 columna de checkbox (multiple) + 3 de datos = 4 cabeceras.
    await expect(dt.locator('thead th')).toHaveCount(4);

    // paginador rows=5 → 5 filas en la página 1.
    await expect(dt.locator('tbody tr')).toHaveCount(5);

    // cellTemplate de 'status' renderiza el span custom del consumidor.
    await expect(dt.locator('tbody tr').first().locator('.dt-status')).toHaveText(/Activo|Inactivo/);

    // orden por 'Nombre' asc → primera fila = Diego Romero (alfabético, client-side).
    await dt.locator('thead th', { hasText: 'Nombre' }).click();
    await expect(dt.locator('tbody tr').first().locator('td').nth(1)).toHaveText('Diego Romero');

    // selección múltiple por checkbox de fila → two-way (selectionChange).
    await dt.locator('tbody tr').first().locator('p-table-checkbox').click();
    await expect(page.getByTestId('dt-selected')).toHaveText('Seleccionados: 1');

    // slot [scTableEmpty]: al vaciar, p-table pinta la fila vacía proyectada.
    await page.getByTestId('dt-clear').click();
    await expect(dt.locator('.dt-empty')).toHaveText('No hay agentes');
    await expect(dt.locator('.dt-caption')).toHaveText('Agentes (0)');

    await screenshotBaseline(page, 'datatable');
  });

  /* DD-216: los tres huecos de la tabla, los del Kit (`scale/0-5`), no los 8 de Aura 3. Solo el del filtro en
   * línea tiene caja en esta página. El de la celda de cabecera no la tiene en ninguna: PrimeNG para Angular
   * declara `.p-datatable-column-header-content` y ninguna plantilla la pinta (el título y la flecha los separa
   * `p-sort-icon` en el SCSS del wrapper). El del popover solo existe con `filterDisplay="menu"`. De esos dos
   * se mide lo que leería su regla: la variable de PrimeNG, puesta en una caja de prueba. */
  test('huecos del Kit: celda de cabecera, filtro en línea y popover del filtro (DD-216)', async ({ page }) => {
    await gotoPage(page, 'datatable');
    const filtros = page.getByTestId('sc-datatable-filters');
    await filtros.scrollIntoViewIfNeeded();
    await expect(filtros.locator('.p-datatable-inline-filter').first()).toHaveCSS(
      'gap',
      kitPx('datatable.filter.inlineGap'),
    );
    const huecos = await page.evaluate(() => {
      const lee = (variable: string) => {
        const caja = document.createElement('div');
        caja.style.cssText = `display: flex; gap: var(${variable});`;
        document.body.append(caja);
        const gap = getComputedStyle(caja).gap;
        caja.remove();
        return gap;
      };
      return {
        cabecera: lee('--p-datatable-header-cell-gap'),
        popover: lee('--p-datatable-filter-overlay-popover-gap'),
      };
    });
    expect(huecos).toEqual({
      cabecera: kitPx('datatable.headerCell.gap'),
      popover: kitPx('datatable.filter.overlayPopover.gap'),
    });
  });

  test('lazy server-driven: paginación + filtro global vía (lazyLoad)', async ({ page }) => {
    await gotoPage(page, 'datatable');
    const lz = page.getByTestId('sc-datatable-lazy');

    // carga inicial (lazyLoadOnInit) → página 1 (5 de 7) + totalRecords del servidor.
    await expect(lz.locator('tbody tr')).toHaveCount(5);
    await expect(page.getByTestId('dt-lazy-total')).toHaveText('Total: 7');

    // página 2 → las 2 filas restantes, servidas desde (lazyLoad).
    await lz.locator('.p-paginator-next').click();
    await expect(lz.locator('tbody tr')).toHaveCount(2);

    // filtro global imperativo (filterGlobal) → resetea a página 1, 1 resultado.
    await page.getByTestId('dt-lazy-search').fill('garcía');
    await expect(page.getByTestId('dt-lazy-total')).toHaveText('Total: 1');
    await expect(lz.locator('tbody tr')).toHaveCount(1);
    await expect(lz.locator('tbody tr').first().locator('td').first()).toHaveText('Inés García');
  });
});

test.describe('sc-bulk-transcription-modal', () => {
  test('presentacional: hero, toggle análisis recalcula, procesa y emite result', async ({
    page,
  }) => {
    await gotoPage(page, 'bulktranscriptionmodal');
    const modal = page.getByTestId('sc-bulk-modal');
    await expect(modal).toBeVisible();

    // hero inicial = 8 (solo transcripción; análisis off por defecto).
    await expect(modal.locator('.sc-bulk-modal__hero strong')).toHaveText('8');
    // subtítulo: 12 seleccionadas (i18n es, plural other).
    await expect(modal.locator('.sc-bulk-modal__heading p')).toContainText('12');

    // toggle análisis ON → hero recalcula a 12 (8 transcripción + 4 análisis).
    await modal.locator('sc-toggleswitch .p-toggleswitch').click();
    await expect(modal.locator('.sc-bulk-modal__hero strong')).toHaveText('12');

    // procesar emite el result presentacional (hero=12, includeAnalysis, 12 ids).
    await modal.locator('.sc-bulk-modal__footer button').last().click();
    await expect(page.getByTestId('modal-result')).toContainText('hero=12');
    await expect(page.getByTestId('modal-result')).toContainText('análisis=true');
    await expect(page.getByTestId('modal-result')).toContainText('ids=12');
    // procesar cerró el modal (el consumidor controla la visibilidad).
    await expect(modal).toBeHidden();

    await screenshotBaseline(page, 'bulktranscriptionmodal');
  });
});

test.describe('sc-section-card', () => {
  test('anidado Section/Subsection/Slot + métricas, divisor, colapsable, flush', async ({
    page,
  }) => {
    await gotoPage(page, 'sectioncard');

    // Section = contenedor gris, radio xl=12 (--sc-radius-400).
    const section = page.getByTestId('sc-section').locator('.section-card');
    expect((await styleOf(section, ['border-radius']))['border-radius']).toBe('12px');

    // Subsection = card blanca, radio lg=8 (--sc-radius-300).
    const sub = page.getByTestId('sc-subsection').locator('.sc-subsection');
    expect((await styleOf(sub, ['border-radius']))['border-radius']).toBe('8px');

    // Divisor entre slots: el 1er slot sin línea arriba, el 2º con border-top 1px.
    const slot1 = page.getByTestId('sc-slot-1');
    const slot2 = page.getByTestId('sc-slot-2');
    expect((await styleOf(slot1, ['border-top-width']))['border-top-width']).toBe('0px');
    expect((await styleOf(slot2, ['border-top-width']))['border-top-width']).toBe('1px');

    // Colapsable: inicia plegada → body no renderizado; clic en la cabecera lo despliega.
    const collapsible = page.getByTestId('sc-section-collapsible');
    await expect(collapsible.locator('.section-card__body')).toHaveCount(0);
    await collapsible.locator('.section-card__head--toggle').click();
    await expect(collapsible.locator('.section-card__body')).toHaveCount(1);

    // Flush: sin caja → radio 0.
    const flush = page.getByTestId('sc-section-flush').locator('.section-card');
    expect((await styleOf(flush, ['border-radius']))['border-radius']).toBe('0px');

    await screenshotBaseline(page, 'sectioncard');
  });
});

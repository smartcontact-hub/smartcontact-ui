import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { SC_DEMO_COMPONENT_PAGES } from '../projects/sc-docs/src/app/pages/components/component-pages';

/**
 * EL CONTRASTE DE LA PROPIA DOC, EN CLARO Y EN OSCURO.
 *
 * `sc-docs-a11y` vigila lo que hay DENTRO de cada lienzo (los componentes), y solo en claro. Lo de fuera —la barra del
 * lienzo, las páginas de Fundamentos, el Lab, el aviso legal— no lo miraba nadie, y el 2026-11-29 salieron 64 textos
 * por debajo de 4,5:1 en oscuro y 50 en claro: el «Sin fallos» de la barra de cada lienzo en verde sobre su fondo,
 * enlaces con un color de paleta que no cambia en oscuro, textos apagados con opacidad. Esto pasa axe (solo
 * `color-contrast`) por el `main` de cada página, sin los lienzos, en los dos temas.
 *
 * Lo consentido va abajo con su motivo, y solo mengua.
 */

const AXE = join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js');

const OTRAS = [
  '/',
  '/fundamentos/color',
  '/fundamentos/espaciado',
  '/fundamentos/tipografia',
  '/fundamentos/iconos',
  '/fundamentos/movimiento',
  '/fundamentos/patrones',
  '/components',
  '/uso',
  '/reglas',
  '/lab',
  '/color-de-atencion',
  '/conexion',
  '/tema',
  '/novedades',
  '/aviso-legal',
];

/** Ruta y un trozo del selector que axe da → por qué se consiente. */
const CONSENTIDOS: Record<string, string> = {
  '/color-de-atencion .sistema':
    'Son los botones de OTROS productos con su color real (la comparación de la página): cambiarlos falsearía la muestra.',
  '/tema .p-button-label':
    'Un botón secundario del DS en claro: es del componente, no de la página, y lo lleva el frente del DS.',
};

for (const tema of ['claro', 'oscuro'] as const) {
  test(`contraste de sc-docs fuera de los lienzos, en ${tema}`, async ({ page }) => {
    test.setTimeout(10 * 60_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const rutas = [...SC_DEMO_COMPONENT_PAGES.map((p) => `/components/${p.path}`), ...OTRAS];
    const fallos: string[] = [];
    const vistos = new Set<string>();

    for (const ruta of rutas) {
      await page.goto(`/#${ruta}`);
      await page.locator('main h1').first().waitFor({ timeout: 30_000 });
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
      await page.evaluate((oscuro) => document.documentElement.classList.toggle('sc-dark', oscuro), tema === 'oscuro');
      await page.evaluate(() => document.fonts.ready);
      // El veredicto de accesibilidad del primer lienzo («Sin fallos», «3 fallos») es texto de la barra, y su color
      // cambia al llegar. El lienzo solo se revisa al verse: se trae a la vista y se espera a que deje de decir
      // «Revisando…». Sin esto solo se medía en las fichas con el lienzo por encima del pliegue.
      const veredicto = page.getByTestId('sb-a11y').first();
      if (await veredicto.count()) {
        await veredicto.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await expect(veredicto).not.toHaveText(/Revisando/, { timeout: 20_000 });
      }
      // Lo que se anima, terminado: a medio fundido un texto es translúcido y axe lo cuenta.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => undefined)),
        ),
      );
      if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: AXE });

      const nodos = await page.evaluate(async () => {
        type Res = { violations: { nodes: { target: string[]; any: { message: string }[] }[] }[] };
        const axe = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<Res> } }).axe;
        const res = await axe.run(
          { include: [['main']], exclude: [['.sb-canvas__stage'], ['app-story-matriz']] },
          { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations'] },
        );
        return res.violations.flatMap((v) => v.nodes.map((n) => ({ selector: String(n.target[0]), motivo: n.any[0]?.message ?? '' })));
      });

      for (const n of nodos) {
        const consentido = Object.keys(CONSENTIDOS).find((k) => {
          const [r, trozo] = k.split(' ');
          return r === ruta && n.selector.includes(trozo!);
        });
        if (consentido) {
          vistos.add(consentido);
          continue;
        }
        fallos.push(`  ${ruta} · ${n.selector}\n      ${n.motivo.slice(0, 160)}`);
      }
    }

    expect(fallos, `Textos por debajo de 4,5:1 en ${tema}:\n${fallos.join('\n')}`).toEqual([]);
    if (tema === 'claro') {
      const caducados = Object.keys(CONSENTIDOS).filter((k) => !vistos.has(k) && k.startsWith('/tema'));
      expect(caducados, 'Un consentido que ya no falla: quítalo de CONSENTIDOS').toEqual([]);
    }
  });
}

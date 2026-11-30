import { expect, test, type Page } from '@playwright/test';

import {
  asegurarBuildFresco,
  disableAnimations,
  forceDarkTheme,
  forceLightTheme,
  goto,
} from './helpers';
import { enNavegador } from '../shared/color';
import { L_CLARO, medir } from '../shared/contrast-probe';

/**
 * SE LEE EN LOS DOS TEMAS.
 *
 * Por qué existe: los tokens `--sc-color-*` son la paleta PRIMITIVA y no se
 * remapean en oscuro — `07-dark.css` no define ni uno solo. Escribir
 * `background: var(--sc-color-slate-100)` en una hoja de página es, por tanto,
 * escribir un valor FIJO. En claro se ve bien y nadie se entera; en oscuro se
 * queda claro. Y si encima el texto es semántico (`--sc-text-*`, que sube a un
 * gris claro), el resultado es gris claro sobre gris claro.
 *
 * Eso es lo que se midió el 2026-07-19 en 28 rutas:
 *   - `.rules-status--inactive`  1.40:1  — la palabra INACTIVA no se leía
 *   - `.avatar`                  1.09:1  — círculo blanco en grupos y agentes
 *   - `.nav-item--active` (AED)  1.09:1  — el item SELECCIONADO, invisible
 *   - `.memory-failed-chip`      2.16:1  — el chip que AVISA de los errores
 *   - `td.…__id` en fila fallida 1.30:1
 *   - 32 tokens `--sc-label-*` sin valor oscuro → chips, pastillas y etiquetas
 *     pintaban islas pastel sobre el lienzo oscuro en media aplicación.
 *
 * Ninguna prueba lo cazó porque ninguna miraba el color. El comportamiento era
 * correcto; solo estaba ilegible.
 *
 * **Y por eso corre también en CLARO**: al ir a arreglar el oscuro salieron
 * cuatro fallos de AA que llevaban ahí desde siempre y que nadie buscaba (el
 * tono `muted` de `.sc-label` y `.status-pill` medía 1.92:1). Una red que solo
 * mira un tema sugiere que el otro está comprobado, y no lo estaba.
 *
 * Dos aserciones por ruta y tema, que son dos preguntas distintas:
 *   1. ¿Alguna superficie desentona con el tema? (el defecto original)
 *   2. ¿Se lee el texto que va encima? (el defecto DEL REVÉS: al oscurecer un
 *      fondo puedes dejar texto oscuro encima; ya pasó con `sc-label[info]`)
 *
 * Los colores los normaliza el CANVAS, no un regex, y las capas translúcidas se
 * componen: todo eso vive en `../shared/color.ts`, con su historia y su test.
 */

test.use({ storageState: { cookies: [], origins: [] } });

const TEMAS = [
  { nombre: 'oscuro', aplicar: forceDarkTheme, claseRaiz: true },
  { nombre: 'claro', aplicar: forceLightTheme, claseRaiz: false },
] as const;

/**
 * Una ruta por familia de pantalla. Las nueve de repositorios comparten
 * plantilla, así que van tres como muestra; el resto es cobertura real.
 */
const RUTAS = [
  'conversaciones',
  'conversaciones/reglas',
  'conversaciones/categorias',
  'conversaciones/entidades',
  'admin/usuarios',
  'admin/grupos',
  /* La ficha de grupo con su resumen (2026-09-26, DD-121): las cifras, los avisos en ámbar y las
   * barras son colores nuevos sobre el carril, y se leen en los dos temas. El 11 es el más cargado. */
  'admin/grupos/editar/11',
  /* Las fichas de agente y usuario, desde que su resumen es un widget (DD-126): la cifra, el «/total» y el
   * rótulo van sobre el tinte de marca, y eso se lee en los dos temas. El usuario 3 tiene las dos proporciones
   * a medias (8/11, 2/5). */
  'admin/agentes/editar/1',
  'admin/usuarios/editar/3',
  /* Las tres altas, desde que su resumen dice lo que falta (DD-136): «Falta: …» en ámbar, a la vista al abrir. Las de
   * agente y usuario entran el 2026-10-05, cuando el marcador de la foto (`sc-photo-upload`, del DS) pasa de 2,58:1 al
   * 3:1 que pide un icono. */
  'admin/grupos/crear',
  'admin/agentes/crear',
  'admin/usuarios/crear',
  'admin/agentes',
  'admin/labels',
  'admin/plantillas',
  'admin/repositorios',
  'admin/agendas',
  // El editor de una agenda (DD-163): sus campos, la tabla de contactos y su paginador, en los dos temas.
  'admin/agendas/editar/1',
  // Horarios (DD-251, DD-252): la lista con «Ahora», el editor con su año (días de periodo, cerrados y la marca de las
  // fechas especiales) y un calendario de festivos, en los dos temas.
  'admin/horarios',
  'admin/horarios/editar/9',
  'admin/festivos/editar/1',
  'admin/reglas-ia',
  // El constructor de condiciones de una regla nueva (medido 2026-10-05): «Añadir alternativa
  // (O)» es `variant="secondary" appearance="text"`, y ese slot del preset no está en la lista
  // de conocidos — es un fallo nuevo, no el ya aceptado de §1.5/CONOCIDOS_CLARO.
  'conversaciones/reglas/nueva?seccion=alcance',
  'config/aed/servicio',
  'config/aed/agentes',
  /* Contact Center › Grupos: desde el 2026-09-29 es donde se fija con qué nace un grupo (DD-135), en el orden de la
   * ficha y con el glifo de cada canal en su título. */
  'config/aed/grupos',
  'config/seguridad',
  'config/sistema',
] as const;

/**
 * EL SUELO ES EL LIENZO, EN TODAS LAS PANTALLAS (2026-09-14).
 *
 * Contact Center pinta su suelo con `--sc-bg-canvas` (zinc-950 en oscuro) y encima sus
 * tarjetas en `--sc-bg-surface` (zinc-900). El resto de pantallas tapaban ese suelo con
 * una caja a toda página pintada de `--sc-bg-surface`: en claro no se nota (los dos son
 * blanco) y en oscuro la app parecía de dos temas. Nada lo medía porque las dos
 * preguntas de arriba miran si algo es CLARO o ILEGIBLE, y zinc-900 no es ni lo uno ni
 * lo otro: es el rol equivocado.
 *
 * «Suelo» = cualquier elemento dentro de `<main>` que lo cubre de lado a lado y de arriba
 * abajo (lo visible). Una tarjeta nunca cumple eso: lleva el padding de la página. Van
 * también los formularios y el constructor, que no están en `RUTAS`.
 */
const RUTAS_SUELO = [...RUTAS, 'supervision', 'conversaciones/reglas/nueva'] as const;

/**
 * SUB-AA CONOCIDO, MEDIDO Y NO ARREGLADO — todo en tema CLARO.
 *
 * Los cuatro que quedan tienen algo en común y por eso están juntos: **ninguno
 * es CSS de la app**. Todo lo que dependía de una hoja de página está
 * arreglado. Estos cuatro salen de valores del propio DS / del Kit, así que
 * cambiarlos cambia el aspecto de TODAS las pantallas y de cualquier app que
 * consuma el DS. No es una decisión que deba colarse dentro de un arreglo de
 * contraste: necesita una decisión de producto, y de diseño del Kit para los dos de botón.
 *
 * Se fijan AQUÍ, con su número, no se esconden: cualquier OTRO fallo rompe la
 * prueba. Cada línea se borra el día que se decida su valor.
 *
 *  1. ~~`--sc-text-subtle`~~ — **RESUELTO el 2026-07-19**. Decisión de producto: AA por
 *     delante de la jerarquía. Sube de slate-400 (2.04:1) a slate-600 (4.52),
 *     con lo que se iguala a `secondary` y el tercer nivel de gris desaparece
 *     en claro. Ver `customs-catalog` §1.7. Su par ya no se informa: se gatea.
 *
 *  2. ~~`--sc-text-secondary`~~ sobre `--sc-bg-default` (4.25:1) y slate-100
 *     (3.92:1) — **el secundario, resuelto el 2026-10-17**: sube a slate-700
 *     (DD-106) y el principal a slate-900 (DD-188). Su par de excepciones se
 *     queda por otros dos textos en slate-600 que destapó quitarlas (abajo).
 *
 *  3. `p-button-danger` — blanco sobre red-500 → **3.76:1**. Preset del DS.
 *
 *  4. `p-button-secondary` + `outlined` — etiqueta en slate-500 sobre blanco
 *     → **2.95:1**. Es el botón "Añadir" de AED, un control primario de la
 *     pantalla. Preset del DS.
 */
const CONOCIDOS_CLARO: string[] = [
  // 1 · --sc-text-subtle          → FUERA desde el 2026-07-19 (§1.7). Cumple.
  // 3 · p-button-danger           → FUERA desde el 2026-07-19 (§1.8). Cumple.
  // 4 · p-button-secondary outlined → FUERA desde el 2026-07-19 (§1.8). Cumple.
  // 2 · `--sc-text-secondary` sobre el lienzo (4.25:1) y sobre slate-100 (3.92) → el secundario y
  //     `subtle` suben a slate-700 el 2026-10-17 (DD-106) y ya no caen aquí. Pero la línea de abajo
  //     SIGUE perdonando slate-600 sobre el lienzo, porque al quitarla (medido ese día) salen dos
  //     etiquetas de botón de 12 px en `admin/agendas/editar/1`. No son del secundario; anotado en
  //     `docs/figma-pendiente.md` (paso 6) para decidir su color.
  //     La de slate-100 se fue el 2026-11-29 (DD-265): era el «Cancelar» del constructor de reglas
  //     (`conversaciones/reglas/nueva?seccion=alcance`), el botón `secondary` sólido, que sube a
  //     slate-700 (6.40:1). Medido: sin la línea, rojo a 3.92:1 con slate-600 y verde con slate-700.
  'bg=rgb(247,248,250) fg=rgb(111,119,132)',
  // 5 · `p-button-danger` + `text` → RESUELTO el 2026-09-27 (DD-128, customs-catalog §1.8): el
  // «Eliminar» de la cabecera de las tres fichas subió de red-500 (3.76:1) a red-600 (4.83:1),
  // mismo escalón que ya llevaba el `danger` SÓLIDO desde el 2026-09-15.
];


/**
 * VALIDAR EL VALIDADOR. Sin esto la sonda mediría el tema equivocado y pasaría
 * en VERDE, que es la peor forma de fallar: una red que dice "comprobado" sin
 * haber comprobado nada. Ya me pasó una vez inventándome una clase `sc-theme-dark`
 * que no existe — las lecturas salieron incoherentes y tardé en verlo.
 */
const asegurarTema = async (page: Page, oscuro: boolean): Promise<void> => {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('sc-dark')))
    .toBe(oscuro);
};

for (const { nombre, aplicar, claseRaiz } of TEMAS) {
  test.describe(`tema ${nombre}`, () => {
    test.beforeEach(async ({ page }) => {
      await aplicar(page);
      await disableAnimations(page);
    });

    for (const ruta of RUTAS) {
      /* La pregunta de las SUPERFICIES solo tiene sentido en oscuro: en claro
       * una superficie oscura es legítima (el botón primario, la sidebar), así
       * que "hay algo oscuro" no significaría nada. En claro el defecto
       * equivalente lo caza la segunda pregunta, que sí vale en los dos. */
      if (claseRaiz) {
        test(`${ruta} · ninguna superficie se queda en claro`, async ({ page }) => {
          await goto(page, ruta);
          await asegurarTema(page, claseRaiz);
          const { claras: todas } = await page.evaluate(medir, { umbral: L_CLARO });
          /* El seleccionado de la sidebar es cyan a propósito, en los dos temas (DD-118), con el
           * texto en el azul del fondo de la sidebar encima (~10:1). Solo se perdona ESA fila. */
          const claras = todas.filter((l) => !l.startsWith('button.nav-item sc-text-body-regular nav-item--acti'));
          expect(claras, `superficies claras en tema oscuro:\n${claras.join('\n')}`).toEqual([]);
        });
      }

      test(`${ruta} · el texto se lee sobre su fondo`, async ({ page }) => {
        await goto(page, ruta);
        // El orden importa: el guardián resuelve el valor esperado SEGÚN EL TEMA,
        // así que primero hay que confirmar cuál está aplicado.
        await asegurarTema(page, claseRaiz);
        await asegurarBuildFresco(page);
        const { ilegibles } = await page.evaluate(medir, { umbral: L_CLARO });
        // La lista de conocidos es SOLO del tema claro: en oscuro no se
        // perdona ninguno, porque en oscuro no queda ninguno.
        const conocidos = claseRaiz ? [] : CONOCIDOS_CLARO;
        const reales = ilegibles.filter((l) => !conocidos.some((c) => l.includes(c)));
        expect(reales, `texto bajo AA en tema ${nombre}:\n${reales.join('\n')}`).toEqual([]);
      });
    }

    /* Solo en oscuro: en claro lienzo y superficie valen lo mismo y la pregunta no
     * distingue nada (pasaría en verde con el defecto puesto). */
    if (claseRaiz) {
      for (const ruta of RUTAS_SUELO) {
        test(`${ruta} · el suelo es el lienzo, como en Contact Center`, async ({ page }) => {
          await goto(page, ruta);
          await asegurarTema(page, claseRaiz);
          await asegurarBuildFresco(page);
          /* Se comparan PÍXELES, no cadenas: el `fillStyle` del canvas solo pasa a hex
           * los `rgb()`, y un `color(srgb …)` o un `oklch()` los devuelve tal cual
           * (Chromium 151). Un suelo pintado con `color-mix` del lienzo no casaría. */
          const { lienzo, ajenos } = await page.evaluate(enNavegador((kit) => {
            const norm = (c: string): string => `rgba(${kit.rgba(c)})`;
            const muestra = document.createElement('span');
            muestra.style.backgroundColor = 'var(--sc-bg-canvas)';
            document.body.append(muestra);
            const lienzo = norm(getComputedStyle(muestra).backgroundColor);
            muestra.remove();
            const main = document.querySelector('main#main-content')!;
            const m = main.getBoundingClientRect();
            const altoVisible = Math.min(m.bottom, innerHeight) - m.top;
            const ajenos: string[] = [];
            for (const el of [main, ...main.querySelectorAll('*')]) {
              const r = el.getBoundingClientRect();
              const alto = Math.min(r.bottom, innerHeight) - Math.max(r.top, m.top);
              if (r.width < m.width * 0.99 || alto < altoVisible * 0.99) continue;
              const fondo = getComputedStyle(el).backgroundColor;
              if (kit.rgba(fondo)[3] === 0) continue;
              if (norm(fondo) !== lienzo) {
                ajenos.push(`${el.tagName.toLowerCase()}${[...el.classList].map((c) => `.${c}`).join('')} → ${norm(fondo)}`);
              }
            }
            return { lienzo, ajenos };
          }));
          expect(ajenos, `suelos que no son el lienzo (${lienzo}):\n${ajenos.join('\n')}`).toEqual([]);
        });
      }
    }

    /* LA SIDEBAR DESPLEGADA, UNA VEZ POR TEMA — no por ruta, porque es la misma
     * en las 17.
     *
     * Existe porque arreglar el filtro de opacidad ABRIÓ un hueco al cerrar el
     * otro: en reposo la sidebar está colapsada (`--sidebar-label-opacity: 0`),
     * así que ahora sus etiquetas y chevrones se saltan con razón — no se ven.
     * Pero es que se ven en cuanto pasas el ratón, y ahí es donde estaban los
     * 2,57:1 de los chevrones. Sin este test, la corrección del filtro habría
     * dejado la navegación entera sin medir y nadie se habría enterado.
     *
     * Y se mide CON HOVER puesto a propósito: la fila bajo el puntero se aclara
     * con su propio `rgb(255 255 255 / 0.05)`, que es medio punto de contraste
     * menos. El caso vinculante es ese, no el reposo. */
    test(`la sidebar desplegada se lee`, async ({ page }) => {
      await goto(page, RUTAS[0]);
      await asegurarTema(page, claseRaiz);
      await asegurarBuildFresco(page);
      await page.locator('aside').first().hover();
      await expect
        .poll(() =>
          page.evaluate(
            () => getComputedStyle(document.querySelector('.nav-item__label')!).opacity,
          ),
        )
        .toBe('1');
      const { ilegibles } = await page.evaluate(medir, { umbral: L_CLARO });
      const conocidos = claseRaiz ? [] : CONOCIDOS_CLARO;
      const reales = ilegibles.filter((l) => !conocidos.some((c) => l.includes(c)));
      expect(
        reales,
        `texto bajo AA en la sidebar desplegada (tema ${nombre}):\n${reales.join('\n')}`,
      ).toEqual([]);
    });
  });
}

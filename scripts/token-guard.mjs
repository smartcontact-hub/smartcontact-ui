#!/usr/bin/env node
/**
 * Guardarraíl de tokens — blindaje contra "un update de PrimeNG rompe todo"
 * y contra la reintroducción de la escala 8-point retirada.
 *
 * Reglas duras:
 *  1. El ÚNICO sitio que puede tocar `var(--p-*)` es el preset
 *     (`theme/sc-preset/`). Los componentes consumen SIEMPRE `--sc-*`.
 *  2. En componentes/app, las medidas van por el alias semántico
 *     `--sc-spacing-*`, no por la primitiva `--sc-scale-*` (layer-1). El
 *     preset y las capas de tokens sí referencian la primitiva.
 *  3. Nomenclatura 8-point prohibida: `--sc-space-*` y `--sc-spacing-<NNN>`
 *     (50/100/200…) no existen en este DS — la única tabla es la 14-base
 *     v/14. Cierra el barrido de convergencia por construcción.
 *  4. Campos de formulario PrimeNG crudos (`<p-select>`…) solo vía wrapper
 *     `sc-*`. Excepción: `sc-docs/…/pages/theme` (smoke deliberado del preset
 *     sobre primitivos sin wrapper).
 *  5. `font-size` literal px/rem en SCSS → token `--sc-font-size-*`
 *     (cinturón tipográfico migration-safe).
 *  6. `font-weight` literal en SCSS → token `--sc-font-weight-*`.
 *  7. stack monoespaciado a mano → `var(--sc-font-family-mono)`.
 *  8. En el Supervisor y en los componentes del DS, el COLOR sigue al tema: ni primitivas
 *     `--sc-color-*`, ni colores a pelo, ni `.sc-dark` escrito a mano, ni reservas de color en
 *     `var(--sc-*, …)`. El modo oscuro vive en la capa 7 y cae en cascada (2026-09-14).
 *
 * Uso:  node scripts/token-guard.mjs   (CI/pre-commit; sale ≠0 si hay violación)
 */
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const log = (s = '') => process.stdout.write(s + '\n');
const PRESET_DIR = 'projects/ui-smartcontact/src/lib/theme/';
const TOKENS_DIR = 'projects/design-tokens/src/lib/styles/';
const THEME_SMOKE = 'projects/sc-docs/src/app/pages/theme/';
/* Regla 8: donde el color TIENE que seguir al tema. sc-docs queda fuera a propósito (pinta la
 * paleta cruda en sus muestras) y las réplicas también (DD-35). */
const THEMED_APP = 'projects/supervisor/src/';
const DS_COMPONENTS = 'projects/ui-smartcontact/src/lib/components/';
/* Reglas 9 y 10 (tokens y clases de texto que existen): además del Supervisor y los componentes, todo el DS y sc-docs.
 * La 8 no: sc-docs pinta la paleta cruda en sus muestras. Las réplicas, fuera (DD-35). */
const EXISTENCIA = ['projects/ui-smartcontact/', 'projects/sc-docs/'];
const FONT_ALLOW = new Set([]);

/**
 * Apps RÉPLICA: espejos fieles de productos externos (`agent.smart-contact.com`,
 * `cuscare.smart-contact.com`) cuyos valores se EXTRAEN del sitio real y se copian
 * crudos a propósito — tokenizarlas destruiría justo lo que aportan (DD-35). Quedan
 * exentas de las reglas 5-7 (tipografía literal); el resto del guard sigue
 * aplicándoles.
 *
 * Se hace EXPLÍCITO porque hasta ahora `agent` pasaba por un agujero, no por una
 * decisión: sus estilos viven en bloques `styles:` inline de los `.ts` y el guard
 * solo mira `.scss/.css` (23 font-size literales sin detectar). `cuscare` usa
 * ficheros `.scss` y por eso saltó. Misma decisión de diseño, distinto resultado
 * según dónde viviera el CSS: eso era la incoherencia, no cuscare.
 *
 * `projects/supervisor/public/nvoice/` es el clon del Diseñador VUI de producción que el Supervisor
 * carga en un iframe, como el iframe de producción (DD-305): mismo motivo, sus medidas salen del
 * producto real.
 */
const REPLICA_APPS = ['projects/agent/', 'projects/agent-mini/', 'projects/cuscare/', 'projects/supervisor/public/nvoice/'];

/**
 * EXENCIÓN CONDICIONADA, por LÍNEA — la forma estrecha de `REPLICA_APPS`.
 *
 * Mismo motivo que las apps réplica (el valor se copia crudo del producto real y tokenizarlo
 * destruiría justo lo que aporta), pero aquí la réplica no es una app entera: son los trozos de
 * `sc-docs` que DIBUJAN el inspector del navegador para enseñar a usarlo. El inspector de Chrome
 * escribe a 11px y 10px, tamaños que la escala del DS no tiene ni debe tener; subirlos al 12 del
 * token haría el dibujo menos parecido a lo que la persona va a ver en pantalla.
 *
 * No es un allowlist de ficheros A PROPÓSITO: eso es como se pudre un guardián (silencias un
 * fichero entero y el defecto se cuela por la puerta de al lado). La exención es por LÍNEA y hay
 * que ESCRIBIRLA, así que una tipografía nueva sin marcar sigue saliendo en rojo aunque viva en
 * el mismo fichero. Y la marca dice el porqué en el sitio donde se lee.
 *
 * Solo exime las reglas 5-7 (tipografía literal). El resto del guard sigue aplicando.
 */
const REPLICA_LINEA = 'sc-replica-navegador';
const esReplicaDeLinea = (line) => line.includes(REPLICA_LINEA);

/* `git ls-files` lee el ÍNDICE, no el disco: un fichero borrado y todavía sin
 * `git add` sigue listado. Sin el `existsSync` el guard moría con un ENOENT
 * crudo a mitad de `verify` —pila de Node, sin decir qué gate ni por qué—, y el
 * borrado era del todo legítimo (pasó el 2026-09-05 al retirar
 * `_sc-overlay-sizes.scss`). Lo que el guard vigila es lo que hay escrito; un
 * fichero que ya no existe no tiene nada que vigilar. */
const files = execSync('git ls-files projects', { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter((f) => /\.(scss|css|html|ts)$/.test(f) && !f.endsWith('.spec.ts'))
  .filter((f) => existsSync(resolve(root, f)));

/* Regla 9: los tokens que existen. Un `var(--sc-x)` que nadie declara no falla: el navegador lo ignora en silencio (o
 * pinta su reserva escrita a mano), y así pasaron `--sc-ease-out` en la transcripción masiva y `--sc-form-panel-top`
 * en tres fichas. Se declara en las capas de tokens, en el preset, en un componente (`--sc-x: …`) o desde código
 * (`setProperty('--sc-x', …)`, `[style.--sc-x]`, `'--sc-x': …`): se recogen todos antes de mirar los usos. */
const TOKENS_DECLARADOS = new Set();
for (const f of files) {
  const texto = readFileSync(resolve(root, f), 'utf8');
  for (const m of texto.matchAll(/(--sc-[a-z0-9-]*[a-z0-9])['"`]?\s*:/g)) TOKENS_DECLARADOS.add(m[1]);
  for (const m of texto.matchAll(/(?:setProperty\(\s*['"`]|\[style\.)(--sc-[a-z0-9-]*[a-z0-9])/g)) TOKENS_DECLARADOS.add(m[1]);
}

/* Regla 10: las clases de texto que existen. Son las 14 de `base/typography.css` (un text style del Kit cada una); una
 * que no está ahí no aplica nada y el texto hereda lo que le caiga, como `sc-text-subtitle-regular` en la capa del modo
 * prueba (el Kit solo tiene el subtítulo en semibold). */
const CLASES_DE_TEXTO = new Set(
  [...readFileSync(resolve(root, TOKENS_DIR, 'base/typography.css'), 'utf8').matchAll(/\.(sc-text-[a-z0-9-]+)/g)].map((m) => m[1]),
);

let problems = 0;
const fail = (s) => {
  problems++;
  log('  ✗ ' + s);
};

for (const f of files) {
  const lines = readFileSync(resolve(root, f), 'utf8').split('\n');
  const inPreset = f.startsWith(PRESET_DIR);
  const inTokens = f.startsWith(TOKENS_DIR);
  const inReplica = REPLICA_APPS.some((p) => f.startsWith(p));
  lines.forEach((line, i) => {
    const at = `${f}:${i + 1}`;
    // 1 — var(--p-*) fuera del preset (sufijo [a-z] = token real, no el
    // placeholder de documentación `var(--p-*)`).
    if (!inPreset && /var\(\s*--p-[a-z]/.test(line)) {
      fail(`${at} usa var(--p-*) directo → solo theme/sc-preset puede tocar --p-*. Usa el --sc-* equivalente.`);
      log(`      ${line.trim()}`);
    }
    // 2 — var(--sc-scale-*) fuera de tokens/preset (usar alias --sc-spacing-*).
    if (!inPreset && !inTokens && /var\(\s*--sc-scale-[a-z0-9]/.test(line)) {
      fail(`${at} usa var(--sc-scale-*) (primitiva layer-1) → en componentes usa el alias semántico --sc-spacing-*.`);
      log(`      ${line.trim()}`);
    }
    // 3 — nomenclatura 8-point (incluye las capas de tokens: no debe existir).
    if (/--sc-space-[a-z0-9]/.test(line) || /--sc-spacing-\d*(00|50)\b/.test(line)) {
      fail(`${at} usa nomenclatura 8-point (--sc-space-* / --sc-spacing-50/100/200…) → la única escala es la 14-base v/14 (--sc-spacing-0-5, -1, -1-5…).`);
      log(`      ${line.trim()}`);
    }
    // 4 — campo de formulario PrimeNG crudo fuera de wrappers y del smoke.
    // Las apps RÉPLICA quedan fuera por el mismo motivo que en las reglas 5-7:
    // el producto original usa los componentes PrimeNG CRUDOS, y envolverlos en
    // `sc-*` les impondría la chrome de NUESTRO DS — justo lo contrario de lo
    // que la réplica existe para mostrar. Verificado en cuscare: sus filtros son
    // `p-multiselect`/`p-select` sin envolver.
    if (
      f.endsWith('.html') &&
      !f.includes('ui-smartcontact/src/lib/') &&
      !f.startsWith(THEME_SMOKE) &&
      !inReplica &&
      /<p-(select|multiSelect|multiselect|datePicker|datepicker|inputNumber|inputnumber|textarea|password|autoComplete|autocomplete|treeSelect|treeselect|cascadeSelect|cascadeselect)\b/i.test(line)
    ) {
      fail(`${at} usa un campo PrimeNG crudo → envuélvelo en su wrapper (<sc-select>…). Si no, se salta la chrome/densidad del DS.`);
      log(`      ${line.trim()}`);
    }
    // 5 — font-size literal en SCSS. (Exentas las apps réplica: ver REPLICA_APPS.)
    if (
      /\.(scss|css)$/.test(f) &&
      !inTokens &&
      !inReplica &&
      !FONT_ALLOW.has(f) &&
      !esReplicaDeLinea(line) &&
      /(?<![\w-])font-size:\s*[0-9.]+(px|rem)/.test(line) &&
      !/^\s*(\/\/|\*|\/\*)/.test(line) &&
      !/(\/\/|\/\*).*font-size/.test(line)
    ) {
      fail(`${at} usa font-size literal → usa un token --sc-font-size-*.`);
      log(`      ${line.trim()}`);
    }
    // 6 — font-weight literal en SCSS → token --sc-font-weight-*. El peso es el
    // eje tipográfico que más se descuadra al cambiar de fuente: con literales,
    // un "500" queda a merced de qué pesos traiga la familia nueva.
    if (
      /\.(scss|css)$/.test(f) &&
      !inTokens &&
      !inPreset &&
      !inReplica &&
      !esReplicaDeLinea(line) &&
      /(?<![\w-])font-weight:\s*\d{3}\b/.test(line) &&
      !/^\s*(\/\/|\*|\/\*)/.test(line) &&
      !/(\/\/|\/\*).*font-weight/.test(line)
    ) {
      fail(`${at} usa font-weight literal → usa un token --sc-font-weight-*.`);
      log(`      ${line.trim()}`);
    }
    // 7 — stack mono literal → var(--sc-font-family-mono).
    if (
      /\.(scss|css)$/.test(f) &&
      !inTokens &&
      !inPreset &&
      !inReplica &&
      !esReplicaDeLinea(line) &&
      /font-family:[^;]*\bmonospace\b/.test(line) &&
      !/var\(--sc-font-family-mono\)/.test(line) &&
      !/^\s*(\/\/|\*|\/\*)/.test(line)
    ) {
      fail(`${at} escribe el stack monoespaciado a mano → usa var(--sc-font-family-mono).`);
      log(`      ${line.trim()}`);
    }
    // 8 — color que no sigue al tema, en el Supervisor y en los componentes del DS.
    const enTema = f.startsWith(THEMED_APP) || f.startsWith(DS_COMPONENTS);
    const enExistencia = enTema || EXISTENCIA.some((p) => f.startsWith(p));
    if (enExistencia && !/^\s*(\/\/|\*|\/\*)/.test(line)) {
      const codigo = line.replace(/\/\*.*?\*\//g, '').replace(/\s\/\/.*$/, '');
      const css = /\.(scss|css)$/.test(f);
      if (enTema) {
        if (/var\(\s*--sc-color-[a-z]/.test(codigo)) {
          fail(`${at} usa una primitiva de color (--sc-color-*): no cambia en oscuro → usa el rol (--sc-text-*, --sc-bg-*, --sc-border-*, --sc-icon-*, --sc-label-*).`);
          log(`      ${line.trim()}`);
        }
        if (css && /(\.sc-dark\b|:host-context\(\s*\.sc-dark)/.test(codigo)) {
          fail(`${at} escribe el modo oscuro a mano → el oscuro vive en la capa 7 (07-dark.css); usa un rol que ya cambie con el tema.`);
          log(`      ${line.trim()}`);
        }
        const propColor = /^[\s-]*[a-z-]*(color|background|border|outline|shadow|fill|stroke|caret)[a-z-]*\s*:/.test(codigo);
        if (css && propColor && /var\(\s*--sc-[a-z0-9-]+\s*,/.test(codigo)) {
          fail(`${at} da un valor de reserva a un token --sc-*: si el token existe no se usa nunca, y si no existe es un color suelto → quita la reserva.`);
          log(`      ${line.trim()}`);
        }
        if (
          css &&
          propColor &&
          /(#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(\s*\d|\b(white|black)\b)/.test(codigo)
        ) {
          fail(`${at} escribe un color a pelo: no cambia en oscuro ni cae en cascada → usa un token --sc-*.`);
          log(`      ${line.trim()}`);
        }
      }
      // 10 — una clase de texto que no existe, en una plantilla (`class="… sc-text-x"` o `[class.sc-text-x]`).
      if (/\.(html|ts)$/.test(f)) {
        const enClases = [...codigo.matchAll(/\bclass\s*=\s*"([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/));
        const enEnlaces = [...codigo.matchAll(/\[class\.(sc-text-[a-z0-9-]+)\]/g)].map((m) => m[1]);
        for (const clase of [...enClases, ...enEnlaces]) {
          if (!/^sc-text-[a-z0-9-]+$/.test(clase) || CLASES_DE_TEXTO.has(clase)) continue;
          fail(`${at} usa la clase ${clase}, que no es ninguno de los 14 text styles: no aplica nada → usa una de base/typography.css.`);
          log(`      ${line.trim()}`);
        }
      }
      // 9 — un token que no existe. El nombre que acaba en guion es un prefijo que el código completa
      // (`var(--sc-label-${tono})`): ese no se puede comprobar aquí.
      for (const m of codigo.matchAll(/var\(\s*(--sc-[a-z0-9-]*[a-z0-9])(?![a-z0-9-]|\$)/g)) {
        if (TOKENS_DECLARADOS.has(m[1])) continue;
        fail(`${at} usa ${m[1]}, que no declara nadie: el navegador lo ignora (o pinta la reserva escrita a mano) → usa un token que exista.`);
        log(`      ${line.trim()}`);
      }
    }
  });
}

log('─'.repeat(60));
if (problems === 0) {
  log(`✓ GUARDARRAÍL OK — sin --p-* fuera del preset, sin primitivas de escala en componentes, sin 8-point, sin font-size/font-weight literal, sin stack mono a mano, sin color fuera del tema, sin tokens ni clases de texto que no existen (${files.length} ficheros).`);
  process.exit(0);
}
log(`✗ ${problems} violación(es).`);
process.exit(1);

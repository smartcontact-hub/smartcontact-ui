#!/usr/bin/env node
/**
 * AUDIT · el acoplamiento a los INTERNOS de PrimeNG.
 *
 * POR QUÉ. Es la deuda estructural más grande del repo, medida: 36 clases
 * `.p-*` distintas usadas desde SELECTORES de nuestro SCSS. **No son API
 * pública.** Una
 * subida de PrimeNG puede renombrar cualquiera y entonces las pantallas
 * revierten al aspecto del preset —filas de 42px, cabecera oscura— **sin que
 * falle ni un solo test de comportamiento**, porque el comportamiento sigue
 * intacto. Es el fallo silencioso más caro que tiene este proyecto.
 *
 * CÓMO. No mira el DOM: muchas de esas clases solo existen con un overlay
 * abierto (`.p-select-option`), así que un barrido de página daría rojos falsos
 * y cobertura parcial. Mira el CÓDIGO DE PRIMENG: si una clase de la que
 * dependemos ya no aparece en `node_modules/primeng`, es que la han renombrado.
 * Estático, completo, sin navegador, y corre dentro de `verify`.
 *
 * QUÉ HACER SI SE PONE ROJO. NO bajes el listón. Es literalmente el aviso de
 * que la actualización te ha cambiado el aspecto por debajo: busca el nombre
 * nuevo en el changelog de PrimeNG y actualiza el selector en nuestro SCSS.
 *
 * Y EL OBJETIVO DE VERDAD es que este número BAJE. Cada `.p-*` que se pueda
 * sustituir por una clase propia o un token es un punto menos de fragilidad.
 * El guardián avisa de que no crezca; reducirlo es trabajo aparte.
 *
 * ⚠️ EL RECUENTO SE PARTIÓ EN TRES EL 2026-09-10, y no es cosmética: los 36 de
 * la cifra vieja mezclaban dos deudas MUY distintas.
 *
 *   · `app`    — SCSS de una app consumidora. **No viaja con el tema.** Exportas
 *                el tema, lo montas en otro sitio y esa pantalla revierte al
 *                preset sin que falle un test. Es la deuda que hay que llevar a
 *                CERO, y es la única cuyo tope es una barra de progreso.
 *   · `ds`     — SCSS de un componente de `ui-smartcontact`. Viaja: va dentro
 *                del paquete. Sigue siendo frágil a un renombrado de PrimeNG
 *                (por eso entra en la comprobación de huérfanos), pero no es el
 *                agujero de arriba.
 *   · `preset` — el TEMA (`lib/theme/sc-preset/*.ts`). Viaja Y es el sitio
 *                CORRECTO: estilar los internos de PrimeNG es literalmente para
 *                lo que existe el `css` hook de `@primeuix/themes`.
 *
 * Sin esa partición, mover una regla de una app al tema —que es exactamente el
 * arreglo que se quiere— parecía un empate. Y peor: el preset NO se estaba
 * comprobando contra PrimeNG. Nombra decenas de clases internas en `css.ts` y
 * ni una pasaba por el chequeo de huérfanos; un renombrado se habría llevado
 * por delante la tipografía de TODOS los controles en silencio. Ahora entra.
 */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { existeComoClase, sinSelectores } from './primeng-class-exists.mjs';
import { cambiosDeComportamiento, permisosSinFila, sinPermiso } from './primeng-native-behavior.mjs';

const log = (s = '') => process.stdout.write(s + '\n');
const sh = (cmd) => {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
};

/**
 * Tope de acoplamiento POR HOGAR. No es una meta, es un trinquete: que no CREZCA
 * sin que alguien lo decida a conciencia. Si lo bajas porque has quitado
 * dependencias, perfecto — actualiza el número. Si lo subes, escribe por qué.
 *
 * `app` es EL número, y es el único que se lee como barra de progreso: cada
 * punto es una regla que NO viaja con el tema. Bajó de 16 a 6 el 2026-09-10 al
 * llevarse al preset la gramática de tabla-lista, la micro-interacción de botón
 * y el item de menú destructivo (DD-66). Los 6 que quedan son el
 * `.p-popover-content` del switcher de prototipos y las cinco clases del toast,
 * y su motivo está escrito donde viven.
 *
 * `preset` es el más ALTO de los tres (56) y eso está bien: es su trabajo. Un
 * tope alto aquí no es deuda, es el inventario de lo que el tema le dice a
 * PrimeNG — lo que compra tenerlo contado es el chequeo de HUÉRFANOS, que en su
 * primera pasada ya encontró dos selectores muertos (`.p-inputchips*`).
 *
 * 56 → 58 el 2026-09-13 (DD-80), por dos nodos que no tienen otra puerta:
 * `.p-datatable-table-container`, al que `p-table` pone `overflow: auto` EN LÍNEA y
 * que la cabecera fija de página tiene que neutralizar, y `.p-tag-label`, el texto
 * que la etiqueta de una línea recorta. Entraban cuatro: `.p-datatable` y
 * `.p-datatable-scrollable` se quitaron pasando la condición al componente.
 *
 * 58 → 59 el 2026-09-14 (DD-95), por `.p-virtualscroller`: con lista virtual el que hace scroll es
 * el scroller de PrimeNG y no el contenedor de la tabla, y su barra tiene que empezar bajo la
 * cabecera igual que la otra. `.p-datatable-scrollable` se evitó con `sc-datatable--scroll`.
 *
 * 59 → 60 el 2026-09-14, por `.p-datatable-tfoot`: el pie de tabla tenía el mismo agujero de
 * tipografía que cabecera y cuerpo (Table no declara `fontSize` de celda) y heredaba los 16 del
 * `<body>`. Salió con la fila de totales del Dashboard del Supervisor. Sin la clase, un selector
 * de elementos pierde en especificidad frente a las dos reglas hermanas.
 *
 * `ds` 20 → 12 el 2026-09-15 (DD-113): se fueron las reglas muertas de `sc-inputgroup`
 * (`.p-inputgroup-addon` ya no existe como clase) y su tope baja con ellas.
 */
// DD-153: +3 clases nativas para ocultar la label de MultiSelect, llenar su trigger y mantener celdas fijas opacas.
// DD-187: 63 → 69 por el interlineado de cinco textos sin token propio que heredaban el 1.5 del body (21 en vez de 20):
// `.p-menu-item-label`, `.p-tooltip-text`, `.p-message-text` con `.p-message-sm` y `.p-message-lg`, y `.p-drawer-title`
// (30 en vez de 28). PrimeNG no da token de interlineado para ninguno; en el preset viajan con el tema.
// DD-205: 69 → 72 porque el «⋮» del widget pasa a `p-tieredmenu` y el rojo de `sc-menu-item--danger` tiene que
// llegarle: `.p-tieredmenu-item-link`, `-icon` y `-content`, las mismas tres piezas que ya cubría en `p-menu`.
// DD-206: `ds` 12 → 13 por `.p-fileupload-file-thumbnail`: PrimeNG pinta una miniatura rota para un archivo que no
// es imagen (los audios de Grupos); no hay token ni `pt` que la quite solo en ese caso (customs-catalog §8).
// DD-217: `ds` 13 → 15 por `.p-chip-remove-icon` y `.p-multiselect-chip-icon`: la «×» de un chip de `sc-multiselect`
// pasa al rojo de lo destructivo al pasar o enfocarla, y el tema de Chip solo trae `removeIcon.color`, sin el de al pasar.
// DD-228: `preset` 72 → 76 por `.p-menu-item`, `.p-tieredmenu-item`, `.p-disabled` y `.p-focus`: el icono del «Eliminar» se
// quedaba gris con el ratón encima porque la regla del tema para ese estado (seis clases) ganaba a la de `sc-menu-item--danger`
// (cuatro); no hay token que cubra «peligro» en un ítem de menú, así que se repite su cadena entera.
// DD-271: `preset` 76 → 77 por `.p-tooltip`: PrimeNG le pone `width: fit-content` en línea y, junto al borde derecho de la
// ventana, el tooltip se encogía hasta salir en vertical; su ancho de verdad (`max-content`, con el tope del token) lo hace
// pasar al lado que cabe. No hay token de ancho mínimo ni entrada que lo evite.
const TOPE = { app: 6, ds: 15, preset: 77 };

/* Cuenta las clases `.p-*` que aparecen en SELECTORES, no en comentarios. Un
 * comentario que menciona `.p-datatable-*` para explicar POR QUÉ dependemos de
 * ella no es una dependencia nueva — contarlo inflaba el número (y peor: un
 * glob como `.p-datatable-*` entraba como una "clase" fantasma con guion al
 * final). Se listan los ficheros que tienen algún `.p-`, se les quitan los
 * comentarios de bloque y de línea, y solo entonces se extraen las clases. */
const sinComentarios = (scss) =>
  scss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

const CLASE_P = /\.p-[a-z0-9]+(?:-[a-z0-9]+)*/g;

const clasesDe = (ficheros) => {
  const mapa = new Map();
  for (const f of ficheros) {
    let txt;
    try {
      txt = sinComentarios(readFileSync(f, 'utf8'));
    } catch {
      continue;
    }
    for (const m of txt.matchAll(CLASE_P)) {
      const c = m[0].slice(1);
      if (!mapa.has(c)) mapa.set(c, new Set());
      mapa.get(c).add(f);
    }
  }
  return mapa;
};

const listar = (glob) => sh(glob).split('\n').filter(Boolean);

/* LOS TRES HOGARES. La partición no es de estilo: `app` no viaja con el tema y
 * los otros dos sí (ver la cabecera). El preset es TypeScript, no SCSS — sus
 * selectores viven en literales de plantilla dentro de `css.ts`—, y hasta el
 * 2026-09-10 se quedaba entero FUERA de este guardián. */
const HOGARES = {
  app: listar("grep -rl '\\.p-' --include='*.scss' projects/supervisor/src"),
  ds: listar(
    "grep -rl '\\.p-' --include='*.scss' projects/ui-smartcontact/src/lib/components",
  ),
  preset: listar(
    "grep -rl '\\.p-' --include='*.ts' projects/ui-smartcontact/src/lib/theme",
  ),
};

const porHogar = Object.fromEntries(
  Object.entries(HOGARES).map(([h, fs]) => [h, clasesDe(fs)]),
);

/* La comprobación de HUÉRFANOS (¿sigue existiendo la clase en PrimeNG?) se hace
 * sobre la UNIÓN de los tres: da igual dónde viva la regla, si PrimeNG renombró
 * la clase, apunta al vacío. */
const dondeVive = new Map();
for (const [h, mapa] of Object.entries(porHogar)) {
  for (const [c, fs] of mapa) {
    if (!dondeVive.has(c)) dondeVive.set(c, { hogares: new Set(), ficheros: new Set() });
    dondeVive.get(c).hogares.add(h);
    for (const f of fs) dondeVive.get(c).ficheros.add(f);
  }
}
const usados = [...dondeVive.keys()].sort();

/* El bundle de PrimeNG se lee UNA vez con readFileSync y se busca en memoria.
 *
 * La versión anterior lanzaba un `grep` por clase (36 barridos) para no "cargar PrimeNG en
 * memoria": el miedo venía de que `execSync` trae un búfer de 1 MB y el bundle lo desborda,
 * lo que hacía reportar «no encuentro PrimeNG» cuando en realidad no cabía. Pero ese límite
 * es de execSync, no de leer ficheros: son 283 ficheros y 5,5 MB, que readFileSync se come
 * sin despeinarse. Medido: 3.163 ms → ~20 ms, y de paso deja de depender de que exista `grep`.
 *
 * (Probado también `grep -f -` en una sola pasada: 10,5 s. Peor, porque los 36 greps con
 *  `-l | head -1` cortocircuitan al primer acierto y ese no puede.) */
const leerBundle = () => {
  const raiz = 'node_modules/primeng/fesm2022';
  const trozos = [];
  const walk = (dir) => {
    let entradas;
    try {
      entradas = readdirSync(dir);
    } catch {
      return;
    }
    for (const e of entradas) {
      const f = join(dir, e);
      if (statSync(f).isDirectory()) walk(f);
      else if (f.endsWith('.mjs')) trozos.push(readFileSync(f, 'utf8'));
    }
  };
  walk(raiz);
  return trozos;
};

const bundle = leerBundle();
/* Búsqueda SUELTA: vale para etiquetas (`p-tabs`), que viven justo en los `selector:`. */
const existeEnPrimeng = (texto) => bundle.some((t) => t.includes(texto));
/* Búsqueda de CLASE: sin los `selector:` y con la clase entera. La suelta dio por viva
 * `.p-inputgroup-addon`, que PrimeNG 22 solo escribe como etiqueta (2026-09-15). */
const bundleSinSelectores = sinSelectores(bundle);

if (!existeEnPrimeng('p-button')) {
  log('✗ audit:primeng-coupling: no encuentro el código de PrimeNG en node_modules — ¿falta `npm ci`?');
  process.exit(1);
}

const huerfanos = usados.filter((c) => !existeComoClase(c, bundleSinSelectores));

const cuenta = Object.fromEntries(
  Object.entries(porHogar).map(([h, mapa]) => [h, mapa.size]),
);

log(
  `audit:primeng-coupling — clases internas de PrimeNG usadas desde selectores nuestros: ` +
    `app ${cuenta.app}/${TOPE.app} (NO viaja con el tema) · ds ${cuenta.ds}/${TOPE.ds} · ` +
    `preset ${cuenta.preset}/${TOPE.preset} · ${usados.length} distintas en total\n`,
);

if (huerfanos.length) {
  log('  Estas clases YA NO EXISTEN en PrimeNG. Tu CSS apunta al vacío:');
  for (const c of huerfanos) {
    log(`  ✗ .${c}`);
    for (const f of [...dondeVive.get(c).ficheros].slice(0, 4)) log(`      ${f}`);
  }
  log('\n  → Busca el nombre nuevo en el changelog de PrimeNG. NO borres la regla');
  log('    sin sustituirla: el estilo que aplicaba sigue haciendo falta.');
}

const crecidos = Object.entries(cuenta).filter(([h, n]) => n > TOPE[h]);
for (const [h, n] of crecidos) {
  log(`\n  ✗ el acoplamiento CRECIÓ en \`${h}\`: ${n} clases contra un tope de ${TOPE[h]}.`);
  if (h === 'app') {
    log('    Y este es el hogar que importa: una regla de app sobre `.p-*` NO');
    log('    viaja con el tema. Se exporta, se monta en otro sitio y esa pantalla');
    log('    revierte al preset sin que falle un solo test. Antes de subir el');
    log('    tope, contesta: ¿se puede DECIR en el preset (`sc-preset/css.ts` o un');
    log('    token) y entonces viaja? Si de verdad es custom de esta app, se queda');
    log('    — pero con el motivo escrito donde vive, y subes el tope aquí.');
  } else {
    log('    Cada `.p-*` nuevo es un punto más donde una subida de versión te');
    log('    cambia el aspecto en silencio. Si es inevitable, sube el TOPE en');
    log('    este script y di por qué en el commit.');
  }
}

/* ══════════════════════════════════════════════════════════════════════════
 * SECCIÓN B · el NOMBRE DE ELEMENTO — la cara que a la sección A se le escapa
 * ══════════════════════════════════════════════════════════════════════════
 *
 * La sección A vigila las clases `.p-*`: que PrimeNG no las borre bajo
 * nuestros pies. Es la mitad del problema. La otra mitad la descubrimos
 * MIGRANDO a PrimeNG 22 (2026-08-25), y no la habría cazado nadie:
 *
 *   · `sc-datatable` decidía si un `mousedown` había empezado sobre la casilla
 *     con `closest('p-tablecheckbox')`;
 *   · la migración pasó la plantilla a `<p-table-checkbox>` (kebab);
 *   · el tag renderizado cambió, `closest` devolvió `null` para siempre, y la
 *     selección por rango con Mayús quedó MUERTA sin un solo error en consola.
 *
 * Lo mismo, otra vez, en `e2e/cuscare`: el test buscaba `p-multiselect` y la
 * plantilla pasó a escribir `<p-multi-select>`.
 *
 * ⚠️ Y el detalle que hay que entender bien: **PrimeNG no nos rompió**. Declara
 * `selector: "p-table-checkbox, p-tablecheckbox"` — acepta las dos grafías a
 * propósito para que una subida no rompa a nadie. Lo que rompió fue que
 * NUESTRO código dependía en secreto del tag que NUESTRA plantilla escribe, y
 * esos dos ficheros no se leen juntos jamás. El proveedor puso la red; nosotros
 * saltamos por debajo.
 *
 * INVARIANTE QUE FIJA ESTO: si consultas un elemento `p-*` desde JavaScript o
 * desde un test, la grafía tiene que ser EXACTAMENTE la que escribe alguna
 * plantilla nuestra. Consultar una grafía mientras escribes otra es el bug, y
 * es estático — se ve sin navegador y sin abrir un overlay.
 *
 * Lo que NO es rojo: consultar un elemento que PrimeNG pinta por dentro y que
 * nosotros nunca escribimos (p. ej. `p-checkbox` dentro de `p-table-checkbox`).
 * Eso es legítimo, y la sección A ya cubre su fragilidad. */

const raiz = (dir) => {
  const out = [];
  const rec = (d) => {
    let entradas;
    try {
      entradas = readdirSync(d);
    } catch {
      return;
    }
    for (const e of entradas) {
      if (e === 'node_modules' || e === 'dist' || e.startsWith('.')) continue;
      const full = `${d}/${e}`;
      if (statSync(full).isDirectory()) rec(full);
      else out.push(full);
    }
  };
  rec(dir);
  return out;
};

const sinComentariosTs = (ts) =>
  ts.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const ficherosTodos = [...raiz('projects'), ...raiz('e2e')];

/* Tags que ESCRIBIMOS. Es la referencia: el DOM real lleva lo que diga esto. */
const escritos = new Set();
for (const f of ficherosTodos.filter((f) => f.endsWith('.html'))) {
  for (const m of readFileSync(f, 'utf8').matchAll(/<(p-[a-z][a-z0-9-]*)/g)) escritos.add(m[1]);
}

/* Tags que CONSULTAMOS desde código: `closest`, `matches`, `querySelector*` y
 * el `locator` de Playwright. Solo elementos — un `.p-x` es una clase y va por
 * la sección A. */
const CONSULTA = /(?:closest|matches|querySelectorAll|querySelector|locator)\(\s*(['"`])([^'"`]*)\1/g;
const TAG_ELEM = /(?<![\w.#-])p-[a-z][a-z0-9-]*/g;
const consultados = new Map();
for (const f of ficherosTodos.filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))) {
  const txt = sinComentariosTs(readFileSync(f, 'utf8'));
  for (const [, , sel] of txt.matchAll(CONSULTA)) {
    for (const tag of sel.match(TAG_ELEM) ?? []) {
      if (!consultados.has(tag)) consultados.set(tag, new Set());
      consultados.get(tag).add(f);
    }
  }
}

const plano = (t) => t.replace(/-/g, '');

/* B1 · UNA sola grafía por elemento en TODO el repo.
 *
 * Sin esta regla, B2 no puede ser exacta: si el DS escribe `<p-multiselect>` y
 * CusCare `<p-multi-select>`, una consulta a cualquiera de las dos "existe en
 * alguna plantilla" y el gate la deja pasar — que es justo lo que hizo la
 * primera versión de este chequeo, y por eso no cazó el bug para el que se
 * escribió. Un gate que no se pone rojo con el fallo que lo motivó no es un
 * gate; probarlo con el fallo puesto es parte de escribirlo.
 *
 * Con una grafía única, "consultas X y nadie escribe X" pasa a ser una
 * afirmación exacta. */
const porNombre = new Map();
for (const t of escritos) {
  const k = plano(t);
  if (!porNombre.has(k)) porNombre.set(k, []);
  porNombre.get(k).push(t);
}
const grafiasDobles = [...porNombre.values()].filter((v) => v.length > 1);

const desajustes = [];
const alVacio = [];
for (const [tag, donde] of consultados) {
  if (escritos.has(tag)) continue;
  const otra = [...escritos].find((e) => plano(e) === plano(tag));
  if (otra) desajustes.push({ tag, otra, donde: [...donde] });
  else if (!existeEnPrimeng(tag)) alVacio.push({ tag, donde: [...donde] });
}

log(
  `audit:primeng-coupling — ${consultados.size} elemento(s) \`p-*\` consultados desde código, contra ${escritos.size} escritos en plantillas\n`,
);

for (const { tag, otra, donde } of desajustes) {
  log(`  ✗ consultas \`${tag}\` pero tus plantillas escriben \`${otra}\``);
  log('     El DOM lleva lo que escribe la plantilla, así que esa consulta no');
  log('     casa con NADA — y no lanza ningún error: simplemente no encuentra.');
  for (const f of donde.slice(0, 4)) log(`       ${f}`);
}
for (const variantes of grafiasDobles) {
  log(`  ✗ dos grafías del MISMO elemento conviviendo: ${variantes.map((v) => `\`${v}\``).join(' y ')}`);
  log('     PrimeNG acepta las dos, así que las pantallas se ven bien y nada');
  log('     falla — pero cualquier consulta desde JS o desde un test acierta en');
  log('     una y falla en la otra, en silencio. Elige una y usa solo esa.');
  for (const v of variantes) {
    for (const f of ficherosTodos.filter((f) => f.endsWith('.html') && readFileSync(f, 'utf8').includes(`<${v}`)).slice(0, 3)) {
      log(`       ${v} → ${f}`);
    }
  }
}
for (const { tag, donde } of alVacio) {
  log(`  ✗ consultas \`${tag}\`, que no lo escribe ninguna plantilla nuestra NI existe en PrimeNG`);
  for (const f of donde.slice(0, 4)) log(`       ${f}`);
}

/* ══════════════════════════════════════════════════════════════════════════
 * SECCIÓN C · ENTRADAS que el proveedor deja de aceptar
 * ══════════════════════════════════════════════════════════════════════════
 *
 * La tercera cara del mismo fallo, y la más traicionera de las tres. Medida el
 * 2026-08-25: PrimeNG 22 retiró la entrada `styleClass` de `p-table`,
 * `p-select`, `p-multiselect`, `p-inputgroup` y `p-panel` — pero **no** de
 * `p-menu`, `p-popover`, `p-button`, `p-dialog`… La retirada es POR
 * COMPONENTE, así que no vale mirar "¿existe styleClass en PrimeNG?": hay que
 * mirar si LO ACEPTA ESE componente.
 *
 * Y por qué no salta nadie: un atributo ESTÁTICO (`styleClass="cc-table"`)
 * sobre un componente que ya no lo declara **no es un error para Angular**. Se
 * queda en el DOM como atributo suelto, inerte. La clase nunca llega, el CSS
 * que colgaba de ella nunca aplica, y la pantalla se ve "casi bien". Con
 * `[styleClass]="expr"` sí habría error de compilación (NG8002) — o sea que la
 * forma que MENOS parece un binding es justo la que rompe en silencio.
 *
 * Coste real cuando pasó: 42 tests de CusCare en rojo a la vez, por tres
 * atributos. Sin un solo error en consola.
 *
 * Se lee la metadata COMPILADA de PrimeNG (`inputs: {…}` por componente), que
 * es la única fuente que no se puede quedar desfasada respecto al paquete
 * instalado. */

/* No es una lista de sospechosos: se comprueban TODAS las entradas estáticas
 * que escribimos sobre un `p-*`, menos los atributos que son de HTML y no del
 * componente (`class`, `id`, `role`, `aria-*`, `data-*`…). Empezó siendo solo
 * `styleClass` —el caso medido— y generalizarlo destapó otro en el acto:
 * `<p-message text="…">`, que v22 también retiró en favor del contenido
 * proyectado. Un gate que solo mira el caso que ya conoces solo caza el pasado. */
const ATRIBUTOS_HTML = new Set([
  'id', 'class', 'style', 'title', 'role', 'type', 'name', 'value', 'autofocus',
  'tabindex', 'placeholder', 'disabled', 'hidden', 'width', 'height', 'alt',
  'src', 'href', 'target', 'rel', 'for', 'lang', 'dir',
]);
const esHtmlPuro = (a) =>
  ATRIBUTOS_HTML.has(a) || /^(data-|aria-|ng)/i.test(a);

const DECL = /type:\s*\w+,\s*isStandalone:\s*\w+,\s*selector:\s*"([^"]+)",\s*inputs:\s*\{(.*?)\}\s*,\s*(?:outputs|host|providers|queries|ngImport|usesInheritance|viewQueries|template)/gs;
const entradasDe = new Map();
/* Las directivas de atributo (`[pTooltip]`) también ponen entradas en el elemento que las lleva: en
 * `<p-button pTooltip="…" tooltipEvent="both">`, `tooltipEvent` es del tooltip, no del botón, y llega. */
const entradasDeDirectiva = new Map();
for (const f of readdirSync('node_modules/primeng/fesm2022').filter((f) => f.endsWith('.mjs'))) {
  const txt = readFileSync(`node_modules/primeng/fesm2022/${f}`, 'utf8');
  for (const [, selector, inputs] of txt.matchAll(DECL)) {
    const nombres = [...inputs.matchAll(/(\w+):\s*[{"]/g)].map((m) => m[1]);
    for (const sel of selector.split(',').map((x) => x.trim())) {
      const atributo = sel.match(/^\[(\w+)\]$/)?.[1];
      const mapa = sel.startsWith('p-') ? entradasDe : atributo ? entradasDeDirectiva : null;
      const clave = atributo ?? sel;
      if (!mapa) continue;
      if (!mapa.has(clave)) mapa.set(clave, new Set());
      for (const n of nombres) mapa.get(clave).add(n);
      // Una entrada con alias se escribe por su nombre público (`content` → `pTooltip`).
      for (const [, publico] of inputs.matchAll(/publicName:\s*"(\w+)"/g)) mapa.get(clave).add(publico);
    }
  }
}

const inertes = [];
for (const f of ficherosTodos.filter((f) => f.endsWith('.html'))) {
  const txt = readFileSync(f, 'utf8');
  for (const m of txt.matchAll(/<(p-[\w-]+)((?:[^<>]|\n)*?)>/g)) {
    const delComponente = entradasDe.get(m[1]);
    if (!delComponente) continue;
    const directivas = [...m[2].matchAll(/(?:^|\s)\[?(\w+)\]?(?==|\s|$)/g)]
      .map((d) => entradasDeDirectiva.get(d[1]))
      .filter(Boolean);
    const acepta = (e) => delComponente.has(e) || directivas.some((d) => d.has(e));
    for (const a of m[2].matchAll(/(?:^|\s)([a-zA-Z][\w]*)=/g)) {
      const entrada = a[1];
      if (esHtmlPuro(entrada) || acepta(entrada)) continue;
      inertes.push({ tag: m[1], entrada, f, linea: txt.slice(0, m.index).split('\n').length });
    }
  }
}

for (const { tag, entrada, f, linea } of inertes) {
  log(`  ✗ \`${entrada}\` sobre \`<${tag}>\` — ese componente ya NO acepta esa entrada`);
  log('     Al ser un atributo estático, Angular no se queja: se queda inerte en');
  log('     el DOM y la clase nunca llega. Pásalo a `class="…"`.');
  log(`       ${f}:${linea}`);
}

/* ══════════════════════════════════════════════════════════════════════════
 * SECCIÓN D · la TERCERA CAPA: CSS de app, sin capa, sobre selectores `.p-*`
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Las tres secciones de arriba vigilan que el PROVEEDOR no nos rompa. Esta
 * vigila lo contrario: que nosotros no nos rompamos el tema a nosotros mismos.
 *
 * LA MECÁNICA, medida el 2026-09-05. El preset del DS vive en `@layer primeng`.
 * Una hoja global de app va SIN CAPA. Y en CSS lo que va sin capa gana SIEMPRE
 * a lo que va en capa, **sin mirar especificidad**. O sea que una regla de tres
 * palabras en `main.scss` le gana a un selector del tema por largo que sea, y
 * ningún token puede alcanzarla: no hay token que empujar, hay una regla que no
 * escucha.
 *
 * LO QUE COSTÓ. Hasta `cf7abab` el supervisor traía un `.p-button {
 * line-height: normal }` así. El botón medía 33px y el input 36 con el mismo
 * padding, el mismo font-size y el mismo borde. Se persiguió como un problema
 * de tokens durante bastante rato; no lo era.
 *
 * QUÉ CUENTA ESTE TOPE. Bloques de regla cuyo selector menciona una clase
 * `.p-*`, dentro del grafo de `@use`/`@import` que cuelga de la hoja GLOBAL que
 * `angular.json` declara para cada app. No entra el SCSS de componente del DS
 * (`projects/ui-smartcontact`): ahí la falta de capa es la arquitectura — es la
 * opinión del componente sobre su propio preset, y es donde ESTO debe vivir.
 *
 * QUÉ HACER SI SE PONE ROJO. Antes de subir el número, contesta a cuál de los
 * tres cubos pertenece la regla nueva:
 *   · DELIBERADA — la app quiere divergir del tema (micro-interacción, color
 *     semántico propio, piel de una tabla concreta). Se queda, con un comentario
 *     que DIGA que pisa al tema a propósito, y aquí se sube el tope.
 *   · PARCHE CADUCADO — se puso cuando el DS no cubría eso y hoy sí. Se retira.
 *   · ES DEL SISTEMA — estás arreglando algo que es del DS desde fuera. Va al
 *     componente del DS o al preset, no aquí.
 * Y si la duda es de TAMAÑO, arbitra el Kit
 * (`projects/design-tokens/scripts/kit-export-dtcg.json`), no un nodo de Figma.
 *
 * ESTO NO LO VE TODO, a propósito: es estático, así que sabe que la regla pisa
 * al tema pero no QUÉ propiedad concreta acaba ganando. Eso se mide en runtime
 * recorriendo `document.styleSheets` y separando por `CSSLayerBlockRule`
 * (receta en el hand-off del 2026-09-05). ⚠️ Al escribir esa sonda: una regla de
 * estilo moderna TAMBIÉN expone `.cssRules` (vacío), así que un
 * `if (r.cssRules) { recurse; continue }` se salta todas las reglas de estilo.
 * Comprueba `CSSStyleRule` PRIMERO. */

/* Tope POR APP. Es un trinquete, no una meta. Baja el número si retiras;
 * súbelo solo con el cubo escrito en el commit.
 * sc-docs 1 (2026-11-04, DELIBERADA): «Pregunta a la IA» pinta su propia cabecera con acciones (historial, nueva,
 * cerrar), que `sc-drawer` no ofrece, y oculta la de PrimeNG, que sin título ni cerrar era una franja vacía
 * (`projects/sc-docs/src/styles.scss`, acotada con `:has(.ask)`). Si el DS gana una cabecera con acciones, se retira. */
const TOPE_SIN_CAPA = { supervisor: 1, agent: 0, cuscare: 0, 'cuscare-ds': 0, 'sc-docs': 1, 'agent-mini': 0 };

const bloquesConP = (scss) => {
  const s = sinComentarios(scss);
  let n = 0;
  let ini = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== '{' && ch !== '}' && ch !== ';') continue;
    if (ch === '{' && /\.p-[a-z]/.test(s.slice(ini, i))) n++;
    ini = i + 1;
  }
  return n;
};

/* El grafo de la hoja global: `@use 'reset'` → `styles/_reset.scss`. Solo SCSS
 * local — un `@import` a node_modules o a un `.css` de tokens no es nuestro. */
const resolverScss = (desde, spec) => {
  const partes = spec.split('/');
  const nombre = partes.pop();
  const sub = partes.length ? `${partes.join('/')}/` : '';
  const base = desde.slice(0, desde.lastIndexOf('/'));
  for (const cand of [`${base}/${sub}_${nombre}.scss`, `${base}/${sub}${nombre}.scss`]) {
    try {
      statSync(cand);
      return cand;
    } catch {
      /* no es ese */
    }
  }
  return null;
};

const grafoScss = (entrada, vistos = new Set()) => {
  if (vistos.has(entrada)) return vistos;
  vistos.add(entrada);
  let txt;
  try {
    txt = readFileSync(entrada, 'utf8');
  } catch {
    return vistos;
  }
  for (const [, spec] of sinComentarios(txt).matchAll(/@(?:use|import)\s+['"]([^'"]+)['"]/g)) {
    if (spec.endsWith('.css') || spec.startsWith('~')) continue;
    const f = resolverScss(entrada, spec);
    if (f) grafoScss(f, vistos);
  }
  return vistos;
};

let angular;
try {
  angular = JSON.parse(readFileSync('angular.json', 'utf8'));
} catch {
  angular = { projects: {} };
}

const capasDeApp = [];
for (const [app, cfg] of Object.entries(angular.projects ?? {})) {
  for (const entrada of cfg.architect?.build?.options?.styles ?? []) {
    if (typeof entrada !== 'string' || !entrada.endsWith('.scss')) continue;
    let total = 0;
    const detalle = [];
    for (const f of grafoScss(entrada)) {
      const n = bloquesConP(readFileSync(f, 'utf8'));
      if (n) detalle.push(`${f}: ${n}`);
      total += n;
    }
    capasDeApp.push({ app, total, detalle });
  }
}

const crecidas = capasDeApp.filter(({ app, total }) => total > (TOPE_SIN_CAPA[app] ?? 0));

log(
  `\naudit:primeng-coupling — CSS de app SIN CAPA sobre \`.p-*\`: ${capasDeApp
    .map(({ app, total }) => `${app} ${total}`)
    .join(', ')}\n`,
);

for (const { app, total, detalle } of crecidas) {
  const tope = TOPE_SIN_CAPA[app] ?? 0;
  log(`  ✗ ${app}: ${total} bloque(s) sin capa sobre \`.p-*\`, contra un tope de ${tope}.`);
  log('     Sin capa gana SIEMPRE a `@layer primeng`, sin mirar especificidad,');
  log('     así que ningún token del preset puede alcanzar lo que declares ahí.');
  for (const d of detalle) log(`       ${d}`);
  log('     → Tría la regla nueva: ¿deliberada (coméntalo y sube el tope aquí),');
  log('       parche caducado (retírala) o del sistema (llévala al DS)?');
}

const problemasB =
  desajustes.length + alVacio.length + grafiasDobles.length + inertes.length + crecidas.length;
if (problemasB) {
  log('\n  → Arréglalo igualando la grafía, y si el gesto es NUESTRO (un guard, un');
  log('    ancla de selección) deja de depender del tag del proveedor: pon una');
  log('    clase propia en la plantilla y consulta ESA. Un renombrado no puede');
  log('    apagar en silencio algo que solo depende de nosotros.');
}

/* ══════════════════════════════════════════════════════════════════════════
 * SECCIÓN E · reach-in al INTERIOR de un componente NUESTRO del DS
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Las secciones A-D vigilan el acoplamiento a PrimeNG (clases `.p-*`, tags,
 * entradas) y el CSS de app sin capa sobre `.p-*`. Esta vigila la OTRA
 * reincidencia: que el SCSS de una app se vuelva a meter DENTRO de un componente
 * NUESTRO del DS (`sc-dialog`, `sc-checkbox`…) en vez de usar su API.
 *
 * Es literalmente la piedra sobre la que tropezamos el 2026-09-07: un
 * `::ng-deep .sc-dialog__body { padding:0 }` y un `sc-checkbox .tri-checkbox {
 * flex-direction: row-reverse }`. Los dos se sustituyeron por inputs del DS
 * (`flushBody`, `labelPosition`). El problema de fondo: si el consumidor alcanza
 * el interior del componente, un cambio de su plantilla interna lo apaga en
 * silencio — el mismo fallo callado que las otras secciones, pero contra
 * NUESTRO propio DS.
 *
 * NO mira `.p-*`: eso es del proveedor y va por A/D. Dos formas del gesto:
 *   1) elemento del DS como ancestro de una clase interna: `sc-dialog .algo`
 *   2) ng-deep a una clase interna del DS: `::ng-deep .sc-dialog__body`, `.tri-checkbox`
 *
 * Esto NO cuenta el SCSS del propio DS (`projects/ui-smartcontact`): ahí un
 * componente que estiliza su interior es la arquitectura, no un reach-in.
 * `sc-icon`/`sc-datatable` se excluyen: el primero no tiene interior que pisar,
 * el segundo expone `.p-datatable-*` (proveedor) que ya cubre A/D.
 */
const DS_COMPS =
  'checkbox|dialog|select|inputtext|textarea|radio|toggle|switch|tag|chip|tooltip|drawer|menu|badge|avatar|button|empty-state';
const REACH_ELEMENTO = new RegExp(`\\bsc-(?:${DS_COMPS})\\s+\\.[a-z]`);
const REACH_NGDEEP = /::ng-deep[^{}]*(?:\.sc-[a-z][a-z-]*__|\.tri-checkbox)/;

const scssDeApp = (app) => raiz(`projects/${app}/src`).filter((f) => f.endsWith('.scss'));
const reachInsDeApp = (app) => {
  const hits = [];
  for (const f of scssDeApp(app)) {
    let txt;
    try {
      txt = sinComentarios(readFileSync(f, 'utf8'));
    } catch {
      continue;
    }
    for (const linea of txt.split('\n')) {
      if (REACH_ELEMENTO.test(linea) || REACH_NGDEEP.test(linea)) hits.push(`${f}: ${linea.trim().slice(0, 90)}`);
    }
  }
  return hits;
};

/* supervisor + sc-docs son las apps que beben del DS con estándar ESTRICTO
 * (agent/agent-mini/cuscare exentas por decisión de producto, 2026-09-07). En
 * las estrictas el reach-in a un componente del DS es rojo directo (tope 0).
 *
 * `cuscare-ds` entra el 2026-11-29. Está hecha con los `sc-*` (13 componentes del DS), pero nació el
 * 2026-10-13, después de esta lista, y no figuraba ni como estricta ni como exenta: nadie la miraba.
 * No era una exención. Medida ese día: 0 reach-ins, así que entra con el tope de las demás. */
const APPS_ESTRICTAS = ['supervisor', 'sc-docs', 'agent', 'agent-mini', 'cuscare-ds'];
const reachInsDS = [];
for (const app of APPS_ESTRICTAS) {
  for (const h of reachInsDeApp(app)) reachInsDS.push(`${app} · ${h}`);
}

log(
  `\naudit:primeng-coupling — reach-in a componentes del DS (secc. E): ${reachInsDS.length} en apps estrictas (${APPS_ESTRICTAS.join(', ')})`,
);
if (reachInsDS.length) {
  log('\n  ✗ SCSS de app metiéndose DENTRO de un componente del DS. Usa su API');
  log('    (un @Input del componente), no un selector que alcance su interior:');
  for (const h of reachInsDS) log(`      ${h}`);
  log('    → Si el componente no expone lo que necesitas, AÑÁDELE el input en');
  log('      `projects/ui-smartcontact` y consúmelo. Ver `flushBody`/`labelPosition`.');
}
/* cuscare: exenta de limpieza, pero se informa su recuento para que se vea. */
const cuscareReach = reachInsDeApp('cuscare').length;
if (cuscareReach) log(`  · cuscare (exenta): ${cuscareReach} reach-in(s) — informativo, no bloquea.`);

/* ══════════════════════════════════════════════════════════════════════════
 * F · EL COMPORTAMIENTO NATIVO SE RESPETA (DD-113)
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Un componente de primeng.dev entra «tal cual, adaptado con nuestros tokens» (AGENTS.md,
 * «Componentes de primeng.dev»). Los tokens no cambian cómo se comporta; una regla que OCULTA una
 * pieza de PrimeNG, le cambia el MOVIMIENTO o la TRANSFORMA, sí. Cada una que exista vive aquí con
 * su porqué; una nueva sin entrada pone el gate en rojo. La que lo motivó (2026-09-15): la raya de
 * `p-tabs` apagada con `display: none` y sustituida por una marca fija, sin el deslizamiento que se
 * ve en primeng.dev. Clave = selector normalizado (`primeng-native-behavior.mjs`).
 *
 * Cada permiso tiene además su fila en `docs/customs-catalog.md` §8 (origen y estado: `se queda` o
 * `a revisar`), para que el desvío se encuentre y evolucione fuera del gate. Sin fila, rojo.
 */
const COMPORTAMIENTO_PERMITIDO = {
  '.sc-multiselect--icon-only .p-multiselect-label-container':
    'DD-153: oculta solo el texto del selector compacto, preservando el alto y el input nativo con nombre accesible.',
  'sc-datatable .p-datatable-header:empty':
    'p-table pinta el caption aunque no se proyecte nada y deja una franja en blanco (css.ts, emptyCaptionCss).',
  '.p-datatable-tbody > tr': 'hover de la gramática de tabla-lista, solo en filas que hacen algo (css.ts, listBehaviorCss, DD-66).',
  '.p-component.p-button': 'transiciones de 150 ms ease-out de la pulsación de better-ui, elegida en DD-113 (css.ts, buttonMotionCss).',
  '.p-component.p-button:active': 'al pulsar se encoge al 96 % y vuelve suave (css.ts, buttonMotionCss, DD-113, customs-catalog §8.1).',
  '.p-component.p-button:disabled, .p-component.p-button[aria-disabled="true"]': 'un botón deshabilitado no anima (buttonMotionCss).',
  '.p-component.p-button:disabled:active, .p-component.p-button[aria-disabled="true"]:active': 'ídem, al pulsarlo (buttonMotionCss).',
  ':host ::ng-deep .p-toast .p-toast-message-icon, :host ::ng-deep .p-toast .p-toast-close-button':
    'el toast del Supervisor pinta su propio icono y su cierre (app.component.scss, uno de los 6 de `app`).',
  ".sc-fileupload .p-fileupload-file-thumbnail:is([src=''], :not([src]))":
    'PrimeNG pinta la miniatura aunque el archivo no sea una imagen: un `<img>` roto, sin `src` o con él vacío, con su alt (los audios de Grupos, revisión del 2026-10-15).',
};
const cambiosNativos = [];
for (const fs of Object.values(HOGARES)) {
  for (const f of fs) {
    let txt;
    try {
      txt = readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    for (const c of sinPermiso(cambiosDeComportamiento(txt), COMPORTAMIENTO_PERMITIDO)) cambiosNativos.push({ f, ...c });
  }
}
const sinFila = permisosSinFila(COMPORTAMIENTO_PERMITIDO, readFileSync('docs/customs-catalog.md', 'utf8'));
log(`\naudit:primeng-coupling — comportamiento nativo (secc. F): ${cambiosNativos.length} regla(s) sin permiso que ocultan, animan o transforman una pieza de PrimeNG · ${sinFila.length} permiso(s) sin fila en customs-catalog §8`);
if (sinFila.length) {
  log('\n  ✗ Permisos sin su fila en docs/customs-catalog.md §8 (selector entre comillas invertidas, tal cual):');
  for (const s of sinFila) log(`      ${s}`);
}
if (cambiosNativos.length) {
  log('\n  ✗ Estas reglas cambian cómo se COMPORTA un componente de PrimeNG, no solo su aspecto:');
  for (const c of cambiosNativos) log(`      ${c.f}: \`${c.selector}\` → ${c.cambios.join(', ')}`);
  log('    → Primero, ¿primeng.dev lo hace así? Mídelo allí. Si de verdad hace falta, añádela a');
  log('      COMPORTAMIENTO_PERMITIDO con su porqué y su DD, y díselo al usuario: es un desvío del nativo.');
}

const problemas = huerfanos.length + crecidos.length + problemasB + reachInsDS.length + cambiosNativos.length + sinFila.length;
if (problemas === 0) {
  log(
    `✓ audit:primeng-coupling OK — las ${usados.length} clases siguen existiendo, el acoplamiento no crece en ninguno de los tres hogares (app ${cuenta.app}/${TOPE.app} · ds ${cuenta.ds}/${TOPE.ds} · preset ${cuenta.preset}/${TOPE.preset}), los ${consultados.size} elementos consultados casan con lo que escribimos, ninguna entrada quedó inerte, ninguna app crece su CSS sin capa sobre \`.p-*\`, y ninguna app estricta se mete dentro de un componente del DS.`,
  );
  process.exit(0);
}
log(`\n✗ audit:primeng-coupling: ${problemas} problema(s).`);
process.exit(1);

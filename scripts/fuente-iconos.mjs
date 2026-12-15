#!/usr/bin/env node
/**
 * LA FUENTE DE ICONOS DEL DS: EL MOLDE (DD-287), RECORTADA A LO QUE SE USA (DD-264).
 *
 * Una sola fuente para todas las apps que pintan con el DS (Supervisor, sc-docs, CusCare DS), sacada de
 * Material Symbols por `scripts/fuente-iconos.py`: cada glifo ajustado a su caja en origen (la zona útil de 20 de
 * Material es la caja entera; lo que Material deja entrar en el margen se encoge lo justo y se dibuja con más peso
 * para que su trazo mida lo mismo), los pesos del texto (`wght` 400 a 600, ajustados los dos extremos), `opsz` 24 y
 * `GRAD` 0 fijos, FILL variable y el «+» redondeado (DD-240) dentro. La caja que maqueta la pantalla es la que pinta el
 * icono: nada se corrige al pintar.
 *
 * El riesgo del recorte es uno: un icono que no está en él se pinta como PALABRA («more_vert»). Este gate lo cierra
 * con una invariante y la comprueba:
 *
 *   TODO NOMBRE DE ICONO QUE LLEGA A LA FUENTE ESTÁ ESCRITO LITERAL EN EL CÓDIGO (plantilla, `.ts`, semilla o JSON).
 *
 * 1. NECESARIOS. Cada literal entre comillas de las apps del DS y del DS que sea un nombre de Material, cada
 *    `sc-icon-font--NOMBRE`, y los destinos de los alias del DS (`trash` → `delete`), de los PrimeIcons heredados
 *    (`pi pi-times`) y del menú lateral. Es SOBREINCLUSIVO a propósito: «check» o «list» en un texto cuentan aunque
 *    no sean iconos. Un glifo de más cuesta un centenar de bytes; uno de menos, una palabra en pantalla.
 * 2. NOMBRE CONSTRUIDO. Lo que rompería la invariante: un nombre armado a trozos (`'arrow_' + dir`,
 *    `` `sc-icon-font--arrow_${dir}` ``) no está literal en ningún sitio. Rojo; escribe los nombres enteros (un mapa).
 *    Pasar un nombre ENTERO por una variable sí vale (`` `sc-icon-font--${icono}` ``, lo que hace el DS con el
 *    `[icon]` de sus botones): el nombre está literal donde se elige.
 * 3. FUENTE AL DÍA. Cada necesario está en el manifiesto; la fuente es la que dice el manifiesto (su sha256); y sale
 *    de las fuentes instaladas (sus sha256): subir @fontsource sin pasar el molde deja iconos viejos.
 * 4. EN SU CAJA (DD-287). Con fontkit, que no es la herramienta que la generó: cada glifo de icono de la fuente tiene
 *    la tinta dentro del eme (la caja), cada nombre forma un solo glifo, y el «+» es el redondeado (tiene curvas).
 * 5. SIN RETOQUES (DD-286, DD-287). Ninguna hoja de estilos de las apps escala, mueve ni tira con un margen negativo
 *    de un icono, ni le toca los ejes de la fuente: la regla es la misma que aplica el validador del MCP
 *    (`retocaElGlifo`, workers/ds-mcp/src/validar.ts). La caja se ajusta con la talla (`size`), nunca a ojo.
 *
 * La prueba en pantalla vive en `e2e/supervisor/icon-glyph-scale.spec.ts`: en las pantallas con más iconos, cada
 * glifo pintado mide un solo carácter, su tinta no sale de su caja y nadie lo escala.
 *
 * QUÉ HACER SI SE PONE ROJO:  npm run icons:subset   (necesita python3 con fontTools: pip install fonttools brotli)
 * Pasa el molde de nuevo, reescribe el manifiesto y la lista del set, y el gate vuelve a verde. Commitea los tres.
 *
 * Uso:  node scripts/fuente-iconos.mjs            → comprueba (lo corre `verify`)
 *       node scripts/fuente-iconos.mjs --generar  → pasa el molde y escribe el manifiesto y la lista
 */
import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { create as abrirFuente } from 'fontkit';

import { retocaElGlifo, SELECTOR_ICONO } from '../workers/ds-mcp/src/validar.ts';

export const ORIGEN = 'node_modules/@fontsource-variable/material-symbols-outlined/files/material-symbols-outlined-latin-full-normal.woff2';
export const PAQUETE = 'node_modules/@fontsource-variable/material-symbols-outlined/package.json';
export const ORIGEN_REDONDO = 'node_modules/@fontsource-variable/material-symbols-rounded/files/material-symbols-rounded-latin-full-normal.woff2';
export const PAQUETE_REDONDO = 'node_modules/@fontsource-variable/material-symbols-rounded/package.json';
export const FUENTE = 'projects/ui-smartcontact-icons/src/lib/styles/fonts/sc-iconos.woff2';
export const MANIFIESTO = 'projects/ui-smartcontact-icons/src/lib/styles/fonts/sc-iconos.json';
export const SET = 'projects/ui-smartcontact-icons/src/lib/icons/sc-icon-set.generated.ts';
const GLIFOS = 'projects/ui-smartcontact-icons/src/lib/icons/sc-material-symbols.generated.ts';
const TIPOS = 'projects/ui-smartcontact-icons/src/lib/icons/sc-icon.types.ts';
const MENU = 'projects/supervisor/src/app/core/icons/nav-icons.ts';
/** El lienzo de Material Symbols: 960 unidades por eme. La caja del icono ES el eme (font-size = talla). */
const EME = 960;

/**
 * Lo que se lee: las apps que pintan con la fuente del DS, y el DS, sin pruebas, historias ni ficheros generados. Las
 * réplicas que calcan un producto de fuera (DD-35: agent, agent-mini, cuscare) no: pintan con su fuente, tal cual.
 */
export const AMBITO =
  /^projects\/(supervisor\/src|ui-smartcontact\/src|ui-smartcontact-icons\/src|sc-docs\/src|cuscare-ds\/src)\/.*\.(ts|mts|mjs|html|scss|css|json)$/;
const REPLICAS = /^projects\/(agent|agent-mini|cuscare)\//;
export const FUERA = /\.(spec|stories)\.ts$|\.generated\.|\.d\.mts$/;
/** El paquete de iconos define la fuente y su eje FILL: es el único sitio donde se tocan. */
const DUENO_DE_LA_FUENTE = /^projects\/ui-smartcontact-icons\//;

/* ── lo que se sabe de los nombres ─────────────────────────────────────────── */

/** Los nombres de Material, del catálogo generado del paquete de iconos. */
export function nombresMaterial(fuente) {
  return new Set([...fuente.matchAll(/^\s+"([a-z0-9_]+)":/gm)].map((m) => m[1]));
}

/** Alias del DS y PrimeIcons heredados → su nombre de Material (resuelto en cadena, como `resolveScIconName`). */
export function destinosDelDs(tipos, material) {
  const alias = Object.fromEntries([...tipos.matchAll(/^\s+'?([a-z-]+)'?: '([a-z0-9_]+)',?$/gm)].map((m) => [m[1], m[2]]));
  const heredados = Object.fromEntries([...tipos.matchAll(/'(pi pi-[a-z-]+)': '([a-z0-9_-]+)'/g)].map((m) => [m[1], m[2]]));
  const resolver = (n) => (material.has(n) ? n : alias[n] && material.has(alias[n]) ? alias[n] : null);
  return [...Object.values(alias), ...Object.values(heredados)].map(resolver).filter(Boolean);
}

/** Los nombres de Material que un fichero escribe: entre comillas, o tras `sc-icon-font--`. */
export function nombresEnTexto(texto, material) {
  const vistos = new Set();
  for (const m of texto.matchAll(/(["'`])([a-z0-9_]+)\1/g)) if (material.has(m[2])) vistos.add(m[2]);
  for (const m of texto.matchAll(/sc-icon-font--([a-z0-9_]+)/g)) if (material.has(m[1])) vistos.add(m[1]);
  return vistos;
}

/**
 * Nombres armados a trozos: lo único que el barrido de literales no ve. Un trozo que empieza un nombre de Material y
 * se pega a algo (`'arrow_' + dir`, `` `arrow_${dir}` ``, `` `sc-icon-font--arrow_${dir}` ``). Un nombre entero en una
 * variable no cuenta: está literal donde se elige. Devuelve `{ linea, trozo }` por cada uno.
 */
export function nombresConstruidos(texto, material) {
  const prefijos = new Set();
  for (const n of material) for (let i = n.indexOf('_'); i > 0; i = n.indexOf('_', i + 1)) prefijos.add(n.slice(0, i + 1));
  const hallados = [];
  const linea = (i) => texto.slice(0, i).split('\n').length;
  for (const m of texto.matchAll(/(["'])(?:sc-icon-font--)?([a-z0-9_]+_)\1\s*\+/g)) if (prefijos.has(m[2])) hallados.push({ linea: linea(m.index), trozo: m[0] });
  for (const m of texto.matchAll(/(?:`|sc-icon-font--)([a-z0-9_]+_)\$\{/g)) if (prefijos.has(m[1])) hallados.push({ linea: linea(m.index), trozo: m[0] });
  return hallados;
}

/** Todo lo que el recorte tiene que llevar, de una lista de `{ ruta, texto }`. */
export function necesarios(ficheros, material, destinos) {
  const todos = new Set(destinos);
  for (const { texto } of ficheros) for (const n of nombresEnTexto(texto, material)) todos.add(n);
  return todos;
}

/** Los problemas, en texto, de comparar lo necesario con el manifiesto y los ficheros. */
export function revisar({ necesarios: nec, construidos, manifiesto, shaRecorte, shaOrigen, shaRedondo }) {
  const problemas = [];
  for (const { ruta, linea, trozo } of construidos)
    problemas.push(`${ruta}:${linea} nombre de icono armado a trozos (${trozo}): escribe los nombres enteros (un mapa), para que se vean.`);
  if (!manifiesto) return [...problemas, `falta ${MANIFIESTO}: la fuente no está generada.`];
  const dentro = new Set(manifiesto.iconos);
  const faltan = [...nec].filter((n) => !dentro.has(n)).sort();
  if (faltan.length) problemas.push(`${faltan.length} icono(s) que el código nombra y la fuente no lleva: ${faltan.join(', ')}.`);
  if (shaRecorte !== manifiesto.sha256) problemas.push(`${FUENTE} no es la del manifiesto (sha256 distinto): se cambió una sin el otro.`);
  if (shaOrigen !== manifiesto.origen.sha256)
    problemas.push(`la fuente instalada no es de la que salió el molde (${manifiesto.origen.paquete}): se actualizó @fontsource sin pasar el molde.`);
  if (manifiesto.redondo && shaRedondo !== manifiesto.redondo.sha256)
    problemas.push(`la fuente Rounded instalada no es de la que salió el «+» (${manifiesto.redondo.paquete}): se actualizó @fontsource sin pasar el molde.`);
  return problemas;
}

/**
 * Lo que la fuente pinta fuera de su caja, medido con fontkit (otra herramienta que la que la generó). `fuente` es una
 * fuente de fontkit (`layout`, `getGlyph`, `glyphForCodePoint`, `numGlyphs`); `eme`, su lienzo. Mira TODOS los glifos
 * menos las letras de las ligaduras (también los rellenos, que el eje FILL pone en su lugar), que cada nombre forme un
 * solo glifo y que el «+» sea el redondeado: el de Outlined es de rectas.
 */
export function fueraDeLaCaja(fuente, nombres, eme = EME) {
  const problemas = [];
  const letras = new Set([...'abcdefghijklmnopqrstuvwxyz0123456789_ '].map((c) => fuente.glyphForCodePoint(c.codePointAt(0))?.id));
  const de = new Map();
  for (const n of nombres) {
    const glifos = fuente.layout(n).glyphs;
    if (glifos.length !== 1) {
      problemas.push(`«${n}» no forma un solo glifo (${glifos.length}): se pintaría como palabra.`);
      continue;
    }
    const id = glifos[0].id;
    if (!de.has(id)) de.set(id, []);
    de.get(id).push(n);
  }
  for (let id = 0; id < fuente.numGlyphs; id++) {
    if (letras.has(id)) continue;
    const glifo = fuente.getGlyph(id);
    if (!glifo.path.commands.length) continue;
    const c = glifo.path.bbox;
    const fuera = Math.max(-c.minX, -c.minY, c.maxX - eme, c.maxY - eme);
    if (fuera > 0) {
      const quien = de.get(id)?.join('/') ?? `glifo ${id}${glifo.name ? ` (${glifo.name})` : ''}`;
      problemas.push(`${quien}: la tinta sale ${((fuera / eme) * 14).toFixed(2)} px de una caja de 14.`);
    }
  }
  if (nombres.includes('add')) {
    const mas = fuente.layout('add').glyphs[0];
    if (mas && !mas.path.commands.some((c) => c.command === 'quadraticCurveTo' || c.command === 'bezierCurveTo'))
      problemas.push('el «+» es de rectas: no es el redondeado de DD-240.');
  }
  return problemas;
}

/**
 * Las reglas de estilo que retocan un icono a ojo (DD-286, DD-287): un selector de icono con `scale`, un `transform`
 * que escala o mueve unos píxeles, un margen negativo, o `font-variation-settings` (la fuente solo tiene el eje FILL,
 * y ese lo pone `sc-icon` con `filled`; el peso, con `weight`). Lee `{ ruta, texto }` de hojas de estilo; el paquete de
 * iconos, dueño de la fuente, sí puede tocar sus ejes (y nada más); lo que se mueve al pasar o pulsar no cuenta.
 * Devuelve `{ ruta, linea, retoque }`.
 */
export function retoques(ficheros) {
  const hallados = [];
  for (const { ruta, texto } of ficheros) {
    if (!/\.(s?css)$/.test(ruta)) continue;
    const dueno = DUENO_DE_LA_FUENTE.test(ruta);
    const limpio = texto.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/[^\n]*/g, (m, a) => a + ' '.repeat(m.length - a.length));
    for (const bloque of limpio.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      const selector = bloque[1].trim().split(/[;\n]/).pop().trim();
      if (!SELECTOR_ICONO.test(` ${selector}`)) continue;
      // Un movimiento al pasar o al pulsar (la flecha que avanza 2 px con :hover) es una respuesta, no un ajuste del dibujo.
      if (/:(hover|focus|focus-visible|focus-within|active)\b/.test(selector)) continue;
      for (const d of bloque[2].matchAll(/(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+?)\s*(?:;|$)/g)) {
        const [prop, valor] = [d[1], d[2].trim()];
        if ((prop === 'font-variation-settings' && !dueno) || retocaElGlifo(prop, valor)) {
          const linea = limpio.slice(0, bloque.index + bloque[1].length + 1 + d.index).split('\n').length;
          hallados.push({ ruta, linea, retoque: `${selector} { ${prop}: ${valor} }` });
        }
      }
    }
  }
  return hallados;
}

/** La lista del set para el paquete de iconos (la hoja de contactos de sc-docs la pinta). */
export function setGenerado(manifiesto) {
  const tramo = (t) => (t ? `{ ajuste: ${t.ajuste}, peso: ${t.peso} }` : 'null');
  const filas = manifiesto.iconos.map((n) => {
    const e = manifiesto.excepciones[n];
    return e ? `  ${JSON.stringify(n)}: { 400: ${tramo(e[400])}, 600: ${tramo(e[600])} },` : `  ${JSON.stringify(n)}: null,`;
  });
  return `/* Generado por \`npm run icons:subset\` (scripts/fuente-iconos.mjs, DD-287). No editar a mano. */

/**
 * Los iconos del set: los que lleva la fuente del DS, cada uno ajustado a su caja en origen. \`null\` = la zona útil de
 * Material llevada a la caja, sin más, en los dos pesos; si no, la excepción en cada extremo del peso (400 y 600):
 * cuánto se encogió para no salir de la caja y con qué peso de Material se dibujó para que su trazo mida lo que el de
 * los demás (\`null\` en ese extremo = sin excepción). Un nombre que no está aquí no se pinta.
 */
export interface ScIconAjuste {
  readonly ajuste: number;
  readonly peso: number;
}

export const SC_ICON_SET: Readonly<Record<string, { readonly 400: ScIconAjuste | null; readonly 600: ScIconAjuste | null } | null>> = {
${filas.join('\n')}
};
`;
}

/* ── main ──────────────────────────────────────────────────────────────────── */

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

if (process.argv[1] && process.argv[1].endsWith('fuente-iconos.mjs')) {
  const raiz = process.cwd();
  const leer = (f) => readFileSync(join(raiz, f), 'utf8');
  const material = nombresMaterial(leer(GLIFOS));
  if (material.size < 1000) {
    process.stdout.write(`✗ icons:subset:check: solo ${material.size} nombres en ${GLIFOS} (¿cambió su forma?)\n`);
    process.exit(1);
  }
  const destinos = destinosDelDs(leer(TIPOS), material);
  const rutas = execSync('git ls-files projects', { cwd: raiz, encoding: 'utf8' })
    .split('\n')
    // El manifiesto lista el set: si se leyera, cada icono que entró una vez se quedaría para siempre.
    .filter((f) => AMBITO.test(f) && !FUERA.test(f) && f !== MANIFIESTO)
    .sort();
  const ficheros = rutas.map((ruta) => ({ ruta, texto: leer(ruta) }));
  const nec = necesarios(ficheros, material, [...destinos, ...nombresEnTexto(leer(MENU), material)]);
  const construidos = ficheros.flatMap(({ ruta, texto }) => nombresConstruidos(texto, material).map((h) => ({ ruta, ...h })));
  const origen = readFileSync(join(raiz, ORIGEN));
  const redondo = readFileSync(join(raiz, ORIGEN_REDONDO));
  const paquete = JSON.parse(leer(PAQUETE));
  const paqueteRedondo = JSON.parse(leer(PAQUETE_REDONDO));

  if (process.argv.includes('--generar')) {
    if (construidos.length) {
      for (const { ruta, linea, trozo } of construidos) process.stdout.write(`✗ ${ruta}:${linea} nombre de icono armado a trozos (${trozo})\n`);
      process.exit(1);
    }
    const tmp = mkdtempSync(join(tmpdir(), 'iconos-'));
    const lista = join(tmp, 'nombres.txt');
    const informe = join(tmp, 'informe.json');
    writeFileSync(lista, [...nec].sort().join('\n'));
    mkdirSync(join(raiz, dirname(FUENTE)), { recursive: true });
    let filas;
    try {
      execFileSync('python3', ['scripts/fuente-iconos.py', ORIGEN, ORIGEN_REDONDO, lista, FUENTE, informe], { cwd: raiz, stdio: 'inherit' });
      filas = JSON.parse(readFileSync(informe, 'utf8'));
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
    const fuente = readFileSync(join(raiz, FUENTE));
    const tramo = (ajuste, peso) => (ajuste < 1 ? { ajuste, peso } : null);
    const excepciones = Object.fromEntries(
      Object.entries(filas)
        .filter(([, f]) => f.ajuste < 1 || f.ajuste600 < 1)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([n, f]) => [n, { 400: tramo(f.ajuste, f.peso), 600: tramo(f.ajuste600, f.peso600) }]),
    );
    const cuenta = (w) => Object.values(excepciones).filter((e) => e[w]).length;
    const manifiesto = {
      _: 'Generado por `npm run icons:subset` (scripts/fuente-iconos.mjs, DD-287). No editar a mano.',
      origen: { paquete: `${paquete.name}@${paquete.version}`, fichero: ORIGEN.split('/').pop(), sha256: sha(origen), bytes: origen.length },
      redondo: { paquete: `${paqueteRedondo.name}@${paqueteRedondo.version}`, fichero: ORIGEN_REDONDO.split('/').pop(), sha256: sha(redondo), bytes: redondo.length },
      molde: { zonaUtil: '20 de 24 → la caja', ejes: 'wght 400–600 (ajustados los dos extremos) · FILL 0–1 · opsz 24 y GRAD 0 fijos', mas: 'Rounded (DD-240)' },
      sha256: sha(fuente),
      bytes: fuente.length,
      iconos: [...nec].sort(),
      excepciones,
    };
    writeFileSync(join(raiz, MANIFIESTO), JSON.stringify(manifiesto, null, 2) + '\n');
    writeFileSync(join(raiz, SET), setGenerado(manifiesto));
    process.stdout.write(
      `✓ ${FUENTE}: ${nec.size} iconos, excepciones ${cuenta(400)} a 400 y ${cuenta(600)} a 600, ${(fuente.length / 1024).toFixed(0)} kB (la entera, ${(origen.length / 1024).toFixed(0)} kB)\n`,
    );
    process.exit(0);
  }

  let manifiesto = null;
  try {
    manifiesto = JSON.parse(leer(MANIFIESTO));
  } catch {
    /* sin manifiesto: lo dice `revisar` */
  }
  let bytesFuente = null;
  try {
    statSync(join(raiz, FUENTE));
    bytesFuente = readFileSync(join(raiz, FUENTE));
  } catch {
    /* sin fuente: no casará con el manifiesto */
  }
  const problemas = revisar({
    necesarios: nec,
    construidos,
    manifiesto,
    shaRecorte: bytesFuente && sha(bytesFuente),
    shaOrigen: sha(origen),
    shaRedondo: sha(redondo),
  });
  if (bytesFuente && manifiesto) problemas.push(...fueraDeLaCaja(abrirFuente(bytesFuente), manifiesto.iconos));
  if (manifiesto && leer(SET) !== setGenerado(manifiesto)) problemas.push(`${SET} no es la lista del manifiesto: se cambió uno sin el otro.`);
  const hojas = execSync('git ls-files projects', { cwd: raiz, encoding: 'utf8' })
    .split('\n')
    .filter((f) => /^projects\/[^/]+\/src\/.*\.(s?css)$/.test(f) && !REPLICAS.test(f))
    .map((ruta) => ({ ruta, texto: leer(ruta) }));
  for (const { ruta, linea, retoque } of retoques(hojas))
    problemas.push(`${ruta}:${linea} retoca un icono a ojo (${retoque}): la caja se ajusta con la talla, el dibujo ya viene en su caja (DD-287).`);
  process.stdout.write(
    `icons:subset:check: ${ficheros.length} fichero(s) de las apps del DS; ${nec.size} icono(s) nombrados; fuente con ${manifiesto?.iconos.length ?? 0}; ${hojas.length} hoja(s) de estilo\n`,
  );
  if (problemas.length) {
    const deLaFuente = problemas.some((p) => !p.includes('retoca un icono a ojo'));
    process.stdout.write(
      `✗ ${problemas.length} problema(s):\n${problemas.map((p) => `  ${p}`).join('\n')}\n` +
        (deLaFuente ? '  → npm run icons:subset (python3 con fontTools: pip install fonttools brotli)\n' : ''),
    );
    process.exit(1);
  }
  process.stdout.write('✓ cada icono nombrado está en la fuente del DS, dentro de su caja, y ninguna hoja lo retoca\n');
}

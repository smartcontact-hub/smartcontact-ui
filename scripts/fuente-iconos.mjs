#!/usr/bin/env node
/**
 * FUENTE DE ICONOS DEL SUPERVISOR, RECORTADA A LO QUE USA (DD-264).
 *
 * La fuente de Material Symbols Outlined entera pesa 3,9 MB y trae 4.000 iconos; el Supervisor pinta menos de 300.
 * El Supervisor carga un recorte (`projects/supervisor/src/styles/fonts/material-symbols-supervisor.woff2`) con los
 * iconos que nombra su código y el del DS, con los cuatro ejes intactos. El resto de apps sigue con la entera.
 *
 * El riesgo del recorte es uno: un icono que no está en él se pinta como PALABRA («more_vert»). Este gate lo cierra
 * con una invariante y la comprueba:
 *
 *   TODO NOMBRE DE ICONO QUE LLEGA A LA FUENTE ESTÁ ESCRITO LITERAL EN EL CÓDIGO (plantilla, `.ts`, semilla o JSON).
 *
 * 1. NECESARIOS. Cada literal entre comillas del Supervisor y del DS que sea un nombre de Material, cada
 *    `sc-icon-font--NOMBRE`, y los destinos de los alias del DS (`trash` → `delete`), de los PrimeIcons heredados
 *    (`pi pi-times`) y del menú lateral. Es SOBREINCLUSIVO a propósito: «check» o «list» en un texto cuentan aunque
 *    no sean iconos. Un glifo de más cuesta medio kB; uno de menos, una palabra en pantalla. Por eso cubre también los
 *    iconos que se eligen por dato en tiempo de ejecución: el dato (semilla, mapa, JSON) está escrito en el código.
 * 2. NOMBRE CONSTRUIDO. Lo que rompería la invariante: un nombre armado a trozos (`'arrow_' + dir`,
 *    `` `sc-icon-font--arrow_${dir}` ``) no está literal en ningún sitio. Rojo; escribe los nombres enteros (un mapa).
 *    Pasar un nombre ENTERO por una variable sí vale (`` `sc-icon-font--${icono}` ``, lo que hace el DS con el
 *    `[icon]` de sus botones): el nombre está literal donde se elige.
 * 3. RECORTE AL DÍA. Cada necesario está en el manifiesto del recorte; el recorte es el que dice el manifiesto (su
 *    sha256); y sale de la fuente instalada (su sha256): subir @fontsource sin recortar de nuevo deja iconos viejos.
 *
 * La prueba en pantalla vive en `e2e/supervisor/icon-glyph-scale.spec.ts`: en las pantallas con más iconos, cada
 * glifo pintado mide un solo carácter de ancho (una palabra mide varios).
 *
 * QUÉ HACER SI SE PONE ROJO:  npm run icons:subset   (necesita python3 con fontTools: pip install fonttools brotli)
 * Recorta de nuevo, reescribe el manifiesto y el gate vuelve a verde. Commitea los dos ficheros.
 *
 * Uso:  node scripts/fuente-iconos.mjs            → comprueba (lo corre `verify`)
 *       node scripts/fuente-iconos.mjs --generar  → recorta y escribe el manifiesto
 */
import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const ORIGEN = 'node_modules/@fontsource-variable/material-symbols-outlined/files/material-symbols-outlined-latin-full-normal.woff2';
export const PAQUETE = 'node_modules/@fontsource-variable/material-symbols-outlined/package.json';
export const RECORTE = 'projects/supervisor/src/styles/fonts/material-symbols-supervisor.woff2';
export const MANIFIESTO = 'projects/supervisor/src/styles/fonts/material-symbols-supervisor.json';
const GLIFOS = 'projects/ui-smartcontact-icons/src/lib/icons/sc-material-symbols.generated.ts';
const TIPOS = 'projects/ui-smartcontact-icons/src/lib/icons/sc-icon.types.ts';
const MENU = 'projects/supervisor/src/app/core/icons/nav-icons.ts';

/** Lo que se lee: el Supervisor y el DS (componentes e iconos), sin pruebas, historias ni ficheros generados. */
export const AMBITO = /^projects\/(supervisor\/src|ui-smartcontact\/src|ui-smartcontact-icons\/src)\/.*\.(ts|mts|mjs|html|scss|css|json)$/;
export const FUERA = /\.(spec|stories)\.ts$|\.generated\.|\.d\.mts$/;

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
export function revisar({ necesarios: nec, construidos, manifiesto, shaRecorte, shaOrigen }) {
  const problemas = [];
  for (const { ruta, linea, trozo } of construidos)
    problemas.push(`${ruta}:${linea} nombre de icono armado a trozos (${trozo}): escribe los nombres enteros (un mapa), para que se vean.`);
  if (!manifiesto) return [...problemas, `falta ${MANIFIESTO}: el recorte no está generado.`];
  const dentro = new Set(manifiesto.iconos);
  const faltan = [...nec].filter((n) => !dentro.has(n)).sort();
  if (faltan.length) problemas.push(`${faltan.length} icono(s) que el código nombra y el recorte no lleva: ${faltan.join(', ')}.`);
  if (shaRecorte !== manifiesto.sha256) problemas.push(`${RECORTE} no es el del manifiesto (sha256 distinto): se cambió uno sin el otro.`);
  if (shaOrigen !== manifiesto.origen.sha256)
    problemas.push(`la fuente instalada no es de la que salió el recorte (${manifiesto.origen.paquete}): se actualizó @fontsource sin recortar de nuevo.`);
  return problemas;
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
    .filter((f) => AMBITO.test(f) && !FUERA.test(f))
    .sort();
  const ficheros = rutas.map((ruta) => ({ ruta, texto: leer(ruta) }));
  const nec = necesarios(ficheros, material, [...destinos, ...nombresEnTexto(leer(MENU), material)]);
  const construidos = ficheros.flatMap(({ ruta, texto }) => nombresConstruidos(texto, material).map((h) => ({ ruta, ...h })));
  const origen = readFileSync(join(raiz, ORIGEN));
  const paquete = JSON.parse(leer(PAQUETE));

  if (process.argv.includes('--generar')) {
    if (construidos.length) {
      for (const { ruta, linea, trozo } of construidos) process.stdout.write(`✗ ${ruta}:${linea} nombre de icono armado a trozos (${trozo})\n`);
      process.exit(1);
    }
    const tmp = mkdtempSync(join(tmpdir(), 'iconos-'));
    const lista = join(tmp, 'nombres.txt');
    writeFileSync(lista, [...nec].sort().join('\n'));
    try {
      execFileSync('python3', ['scripts/fuente-iconos.py', ORIGEN, lista, RECORTE], { cwd: raiz, stdio: 'inherit' });
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
    const recorte = readFileSync(join(raiz, RECORTE));
    const manifiesto = {
      _: 'Generado por `npm run icons:subset` (scripts/fuente-iconos.mjs, DD-264). No editar a mano.',
      origen: { paquete: `${paquete.name}@${paquete.version}`, fichero: ORIGEN.split('/').pop(), sha256: sha(origen), bytes: origen.length },
      sha256: sha(recorte),
      bytes: recorte.length,
      iconos: [...nec].sort(),
    };
    writeFileSync(join(raiz, MANIFIESTO), JSON.stringify(manifiesto, null, 2) + '\n');
    process.stdout.write(`✓ ${RECORTE}: ${nec.size} iconos, ${(recorte.length / 1024).toFixed(0)} kB (la entera, ${(origen.length / 1024).toFixed(0)} kB)\n`);
    process.exit(0);
  }

  let manifiesto = null;
  try {
    manifiesto = JSON.parse(leer(MANIFIESTO));
  } catch {
    /* sin manifiesto: lo dice `revisar` */
  }
  let shaRecorte = null;
  try {
    statSync(join(raiz, RECORTE));
    shaRecorte = sha(readFileSync(join(raiz, RECORTE)));
  } catch {
    /* sin recorte: no casará con el manifiesto */
  }
  const problemas = revisar({ necesarios: nec, construidos, manifiesto, shaRecorte, shaOrigen: sha(origen) });
  process.stdout.write(`icons:subset:check: ${ficheros.length} fichero(s) del Supervisor y del DS; ${nec.size} icono(s) nombrados; recorte con ${manifiesto?.iconos.length ?? 0}\n`);
  if (problemas.length) {
    process.stdout.write(`✗ ${problemas.length} problema(s):\n${problemas.map((p) => `  ${p}`).join('\n')}\n  → npm run icons:subset (python3 con fontTools: pip install fonttools brotli)\n`);
    process.exit(1);
  }
  process.stdout.write('✓ cada icono que el Supervisor nombra está en su fuente recortada\n');
}

/**
 * Cada decisión enmendada lo dice bajo su título (CHECK R de `docs:coherence`), y cada decisión del historial tiene su
 * línea en lo que manda hoy (CHECK I, DD-288).
 *
 * Las decisiones viven en dos ficheros (DD-288): `docs/DECISIONS.md`, lo que manda hoy en una línea por DD (el índice
 * por tema y «El resto»), y `docs/DECISIONS-HISTORIAL.md`, cada entrada entera. Las funciones de aquí reciben el texto
 * de los dos seguidos (primero `DECISIONS.md`): las filas del índice van antes del primer título.
 *
 * Por qué existe: el índice temático de `docs/DECISIONS.md` declara qué entrada enmienda a cuál
 * («… (enmienda DD-176 §4) | DD-243 |»), pero quien llega a una decisión desde un enlace, un comentario
 * del código o una búsqueda lee la entrada vieja, no el índice. El 2026-11-29, 31 decisiones enmendadas
 * no lo avisaban bajo su título y se pusieron sus punteros a mano; sin gate, la siguiente enmienda
 * vuelve a dejar la vieja muda.
 *
 * Qué exige: si una fila del índice o un título dice que la entrada DD-X «enmienda», «sustituye a»,
 * «revierte», «retira … de», «corrige», «supera» o «cierra la deuda de» la DD-N (N < X), el bloque de
 * cita que va justo bajo el título de DD-N (las líneas `>` seguidas) nombra DD-X. La forma del aviso es
 * libre; la de los que ya hay es
 * `> **Enmendada después** · §M por DD-X (fecha). Lo vigente es lo que dice esa entrada.`
 *
 * Se prueba en rojo con casos fabricados en `scripts/__tests__/decisions-enmiendas.test.mjs`.
 */

export const VIGENTES = 'docs/DECISIONS.md';
export const HISTORIAL = 'docs/DECISIONS-HISTORIAL.md';

const TITULO = /^## DD-(\d+) · \d{4}-\d{2}-\d{2} — (.*)$/;
// Una fila de dos celdas «tema | DD-N», con `> ` delante o sin él (hasta DD-288 el índice iba dentro de la cita de la
// cabecera). Dos celdas y no más: las filas de «El resto» (`| DD-N | fecha | título | después |`) no declaran nada.
const FILA_INDICE = /^(?:> )?\| ((?:[^|\\]|\\.)*) \| (DD-\d+[^|]*) \|$/;
const VERBO =
  /(enmiendan?|sustituyen?(?: a)?|revierte|retira(?: [^()|]{0,40}? de)?|corrige|supera|cierra la deuda de)\s+((?:DD-\d+(?:\s*§\s*\d+(?:\s*(?:,|y)\s*§\s*\d+)*)?(?:\s*(?:,|y|e)\s*)?)+)/gi;

/** Las relaciones «DD-de cambia a DD-a» que el texto declara (solo hacia atrás: a < de). */
function relaciones(de, texto, fuera) {
  VERBO.lastIndex = 0;
  for (const m of texto.matchAll(VERBO))
    for (const d of m[2].matchAll(/DD-(\d+)/g)) {
      const a = Number(d[1]);
      if (a < de) fuera.push({ de, a });
    }
}

/** Devuelve los avisos que faltan, `{ de, a }` (vacía = cada decisión enmendada lo dice). */
export function enmiendasSinAviso(texto) {
  const L = texto.split('\n');
  const titulos = [];
  L.forEach((l, i) => {
    const m = l.match(TITULO);
    if (m) titulos.push({ i, n: Number(m[1]), titulo: m[2] });
  });
  if (!titulos.length) return [];

  const rel = [];
  for (let i = 0; i < titulos[0].i; i++) {
    const m = L[i].match(FILA_INDICE);
    if (m) for (const d of m[2].matchAll(/DD-(\d+)/g)) relaciones(Number(d[1]), m[1], rel);
  }
  for (const t of titulos) relaciones(t.n, t.titulo, rel);

  const aviso = new Map();
  titulos.forEach((t, k) => {
    const fin = k + 1 < titulos.length ? titulos[k + 1].i : L.length;
    let j = t.i + 1;
    while (j < fin && L[j].trim() === '') j++;
    const nombrados = new Set();
    while (j < fin && L[j].startsWith('>')) {
      for (const d of L[j].matchAll(/DD-(\d+)/g)) nombrados.add(Number(d[1]));
      j++;
    }
    aviso.set(t.n, nombrados);
  });

  const vistos = new Set();
  const faltan = [];
  for (const r of rel) {
    const clave = `${r.de}>${r.a}`;
    if (vistos.has(clave) || !aviso.has(r.a) || !aviso.has(r.de)) continue;
    vistos.add(clave);
    if (!aviso.get(r.a).has(r.de)) faltan.push(r);
  }
  return faltan.sort((x, y) => y.a - x.a || y.de - x.de);
}

/**
 * Las decisiones del historial que no tienen su línea en lo que manda hoy (vacía = ninguna se pierde). Una fila cuenta
 * para la DD que es SUYA: la de la última celda en el índice (`| tema | DD-N |`) o la de la primera en «El resto»
 * (`| DD-N | fecha | qué decide | después |`); la que solo se nombra en un tema o en «después» no tiene línea. Los
 * apéndices (`## DD-23·b`) van con su DD y no cuentan.
 */
export function ddsSinLinea(historial, vigentes) {
  const conLinea = ddsConLinea(vigentes);
  return [...String(historial ?? '').matchAll(/^## DD-(\d+) · /gm)].map((m) => Number(m[1])).filter((n) => !conLinea.has(n));
}

/** Las DD que tienen fila propia en lo que manda hoy (ver `ddsSinLinea`). */
function ddsConLinea(vigentes) {
  const conLinea = new Set();
  for (const l of String(vigentes ?? '').split('\n')) {
    if (!/^(?:> )?\|/.test(l)) continue;
    const c = l.replace(/^(?:> )?\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map((x) => x.trim());
    const suya = c.length === 2 ? c[1] : /^DD-\d+$/.test(c[0]) ? c[0] : '';
    for (const d of suya.matchAll(/DD-(\d+)\b/g)) conLinea.add(Number(d[1]));
  }
  return conLinea;
}

/**
 * Lo que está en lo que manda hoy y no es de allí (vacío = nada). `entradas`: una decisión escrita entera
 * (`## DD-N`) por la costumbre de antes de DD-288; pasa el resto de comprobaciones, pero no entra en el orden del
 * historial, ni en la ficha de sc-docs, ni en el MCP. `huerfanas`: una fila que apunta a una DD que el historial no
 * tiene, por una entrada que no llegó o un número mal escrito; su enlace lleva a nada.
 */
export function fueraDeSitio(historial, vigentes) {
  const enHistorial = new Set([...String(historial ?? '').matchAll(/^## DD-(\d+)/gm)].map((m) => Number(m[1])));
  const entradas = [...new Set([...String(vigentes ?? '').matchAll(/^#{1,6} DD-(\d+)/gm)].map((m) => Number(m[1])))];
  const huerfanas = [...ddsConLinea(vigentes)].filter((n) => !enHistorial.has(n)).sort((a, b) => b - a);
  return { entradas, huerfanas };
}

/** Los mensajes de `fueraDeSitio`, con lo que hay que hacer. */
export function explicarFueraDeSitio({ entradas, huerfanas }) {
  return [
    ...entradas.map(
      (n) =>
        `${VIGENTES} — DD-${n} está escrita entera aquí: la entrada va en ${HISTORIAL}, en su sitio por número (la más nueva arriba), y aquí solo su fila (DD-288).`,
    ),
    ...huerfanas.map(
      (n) => `${VIGENTES} — la fila de DD-${n} apunta a una decisión que ${HISTORIAL} no tiene: falta su entrada o el número está mal.`,
    ),
  ];
}

/** El mensaje de una decisión sin línea, con lo que hay que escribir. */
export function explicarSinLinea(n) {
  return `${VIGENTES} — DD-${n} está en ${HISTORIAL} y no tiene su línea aquí: añádela en «Por tema» si cambia cómo se compone una pantalla, o en «El resto» (\`| DD-${n} | fecha | qué decide | |\`), DD-288.`;
}

/** El mensaje de un aviso que falta, con lo que hay que escribir. */
export function explicar({ de, a }) {
  return `${HISTORIAL} — DD-${de} enmienda a DD-${a} (lo dice su fila en ${VIGENTES} o su título), pero DD-${a} no lo avisa bajo su título. Añade debajo del título de DD-${a}: «> **Enmendada después** · §M por DD-${de} (fecha). Lo vigente es lo que dice esa entrada.» (o suma DD-${de} a su aviso si ya tiene uno).`;
}

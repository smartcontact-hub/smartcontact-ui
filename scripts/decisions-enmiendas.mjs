/**
 * Cada decisión enmendada lo dice bajo su título (CHECK R de `docs:coherence`).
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

const TITULO = /^## DD-(\d+) · \d{4}-\d{2}-\d{2} — (.*)$/;
const FILA_INDICE = /^> \| (.*) \| (DD-\d+[^|]*) \|$/;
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

/** El mensaje de un aviso que falta, con lo que hay que escribir. */
export function explicar({ de, a }) {
  return `docs/DECISIONS.md — DD-${de} enmienda a DD-${a} (lo dice su fila del índice o su título), pero DD-${a} no lo avisa bajo su título. Añade debajo del título de DD-${a}: «> **Enmendada después** · §M por DD-${de} (fecha). Lo vigente es lo que dice esa entrada.» (o suma DD-${de} a su aviso si ya tiene uno).`;
}

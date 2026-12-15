#!/usr/bin/env node
/**
 * docs:coherence — la doc no puede DESFASARSE del repo en silencio.
 *
 * Hermano de `docs:guard` (que vela la FORMA: todo .md en el índice + links que resuelven).
 * Este mira el CONTENIDO contra la realidad del repo — la laguna por la que se colaron 21
 * incongruencias en el audit del 2026-06-18. Mismo patrón "máquina, no fuerza de voluntad"
 * que tokens:guard/docs:guard. NO son sesiones manuales de alineamiento: el drift falla el CI
 * en el commit que lo introduce, cuando arreglarlo cuesta una línea.
 *
 * Checks (deterministas, bajo ruido — a propósito NO se intenta cazar drift conceptual difuso):
 *   A. Toda referencia a un comando `npm run X` o a un `scripts/*.mjs` en la doc DEBE existir.
 *   B. El README nombra CADA guard de la cadena `verify` (tokens:* / audit:* / test:unit /
 *      docs:*): es la fuente única de la composición del gate; si se añade un paso y no se
 *      documenta, falla.
 *   C. Referencias muertas: AGENTS.md no cita skills inexistentes; ningún doc cita uno de los 6
 *      docs de construcción borrados el 2026-08-13 sin nombrar el tag `archive/docs-history`.
 *   D. (solo con historia completa) Cada hand-off de `docs/handoff/` LLEVA sello `HEAD `<sha>`` y ese commit
 *      EXISTE en git y SOBREVIVE al squash del PR (está en `origin/main` o en un tag `archive/*`,
 *      `scripts/handoff-seal.mjs`) → un hand-off no puede mentir sobre su propio estado ni quedarse sin fechar.
 *      NO exige sello==HEAD (eso lagearía a propósito mid-sesión); solo que el SHA sea real y no se pierda.
 *      Se salta si el CLON ES SHALLOW (no hay historia con la que comprobarlo). Antes se
 *      saltaba «si es CI», que era el proxy y no la causa: en un contenedor cloud sin la
 *      variable `CI` cantó 7 sellos buenos como fantasmas.
 *      Ojo al historial: antes miraba SOLO `NEXT-SESSION.md`, y cuando ese fichero pasó a ser el
 *      índice de frentes (sin sello) la comprobación se quedó en no-op silencioso durante un
 *      commit. Si vuelves a mover dónde vive el sello, mueve también este filtro.
 *   E. Una CIFRA de componentes citada en prosa debe cuadrar con `docs/_component-status.json`
 *      (el manifiesto que regenera `audit:components`). Nace de dos derivas reales: el README
 *      raíz decía 49 y el del paquete "~55" mientras el conteo era 51.
 *   F. Un token `--sc-*` citado en la doc DEBE existir en `projects/**`. Un ejemplo muerto no
 *      confunde: se copia. Alcance ampliado a los README de `projects/**`, porque el primer
 *      token muerto que se le escapó vivía justo en el "canónico técnico" de tokens.
 *   G. El índice de disparadores de `LEARNINGS.md` cuadra 1:1 con sus reglas numeradas.
 *   P. Cada hand-off de `docs/handoff/` conserva su forma (`scripts/handoff-shape.mjs`): ≤400
 *      líneas y ≤6 tramos `## ✅`; lo viejo se archiva con un tag, no se acumula.
 *   K. `LEARNINGS.md` conserva su FORMA (`scripts/learnings-shape.mjs`): ≤200 líneas, ≤20 reglas,
 *      ≤12 líneas por regla con su `Evidencia:`, y sin sub-entradas `*Corolario*`. El tope fue prosa
 *      50 commits y el fichero se multiplicó por seis; ahora falla aquí. Y ESCALA: una regla citada
 *      en ≥3 sesiones sin ⚙️ falla hasta que se mecaniza o se declara «no mecanizable» (2026-09-09).
 *   N. La MEMORIA del agente conserva su forma (`scripts/memory-shape.mjs`): ≤40 fichas de ≤250
 *      palabras, índice ≤1.000 palabras y ≡ fichas. Es el otro almacén de lecciones y no tenía tope:
 *      63 fichas y 26.164 palabras el 2026-09-09. Fuera del repo: sin directorio (CI) se omite y lo
 *      dice. ⚙️ `hooks/memory-shape-guard.mjs` lo canta al escribir.
 *   O. Todo script propio de la cadena `verify` tiene su `scripts/__tests__/<nombre>.test.mjs`
 *      (LEARNINGS #2 y #6: «un gate que no enrojece no es un gate»). Los que nacieron sin él están
 *      en una lista que solo puede ENCOGER: si un legado gana test, sale de la lista en el mismo commit.
 *   H. Un doc que declara "caduca el YYYY-MM-DD" y ya venció → hay que decidir, no ignorarlo.
 *   I. El historial de decisiones cumple el "newest first" que promete su cabecera, sin números repetidos, y
 *      cada DD suya tiene su línea en `DECISIONS.md`, lo que manda hoy (DD-288).
 *   R. Cada decisión que el índice o un título declara enmendada lo avisa bajo su propio título
 *      (`scripts/decisions-enmiendas.mjs`): quien llega a ella por un enlace lee la vieja, no el índice.
 *   J. "el CI son N pasos" cuadra con los pasos con `name:` de `ci.yml`. Esa cifra vive en 5
 *      sitios y ya caducó una vez (decía 5 cuando eran 8).
 *   M. "N gates" cuadra con los eslabones de la cadena `verify` en package.json. Hermano de J
 *      con la otra cifra: vivía en cuatro sitios y NINGUNO la gateaba, así que las tres que no
 *      se tocan a mano llevaban commits caducadas (27, 27 y 26 cuando eran 29).
 *   L. La barra de UX de pantalla cuadra entre `AGENTS.md` y la página navegable de
 *      Patrones (`scripts/patrones-parity.mjs`): mismo número de principios, y ninguno pierde
 *      lo que tiene de load-bearing. La página AFIRMA en su pie que son la misma cosa y nada
 *      lo sostenía: había perdido la regla de la paleta en oscuro.
 *   A·b. Un script citado sin `npm run`, en backticks — acotado a namespaces que existen para
 *      no generar ruido (medido: sin acotar, 75% falsos positivos).
 *
 * Uso:  node scripts/docs-coherence.mjs   (parte de `npm run verify`)
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

import { compararPatrones } from './patrones-parity.mjs';
import { revisarLearnings } from './learnings-shape.mjs';
import { revisarHandoff } from './handoff-shape.mjs';
import {
  enmiendasSinAviso,
  explicar,
  ddsSinLinea,
  explicarSinLinea,
  fueraDeSitio,
  explicarFueraDeSitio,
  VIGENTES,
  HISTORIAL,
} from './decisions-enmiendas.mjs';
import { localizarMemoria, leerMemoria, revisarMemoria } from './memory-shape.mjs';
import { BASE, TAGS_PERMANENTES, faltaBase, revisarSello } from './handoff-seal.mjs';

const root = resolve(import.meta.dirname, '..');
const rel = (p) => p.replace(`${root}/`, '');
const log = (s = '') => process.stdout.write(s + '\n');
let problems = 0;
const fail = (s) => {
  problems++;
  log('  ✗ ' + s);
};

// Conjunto de docs: .md de la raíz (incl. .impeccable.md) + docs/ recursivo (mismo alcance que docs:guard).
function mdFiles() {
  const out = [];
  for (const e of readdirSync(root, { withFileTypes: true }))
    if (e.isFile() && e.name.endsWith('.md')) out.push(resolve(root, e.name));
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = resolve(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.md')) out.push(p);
    }
  };
  walk(resolve(root, 'docs'));
  return out;
}

// Los README de `projects/**` quedan FUERA del conjunto de arriba (checks A-E siguen con el
// alcance de docs:guard, que no los escanea). Pero el CHECK F —tokens muertos— sí tiene que
// verlos: el propio `projects/design-tokens/README.md`, que el índice declara "canónico
// técnico", enseñaba `--sc-text-on-danger`, que no existe (el DS lo llama `-on-error`), y el
// gate recién estrenado no lo cazó por este agujero. Un guardián con un punto ciego en el doc
// más técnico del repo no sirve de mucho.
function mdDeProyectos() {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.angular'].includes(e.name)) continue;
      const p = resolve(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.md')) out.push(p);
    }
  };
  walk(resolve(root, 'projects'));
  return out;
}

const files = mdFiles().map((f) => ({ path: f, lines: readFileSync(f, 'utf8').split('\n') }));
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const scripts = pkg.scripts || {};

// Scripts PROPUESTOS en backlog: la doc los nombra como trabajo futuro (`→ scripts/X.mjs`,
// "propone crear …"), no como ficheros existentes. El checker no distingue propuesta de
// afirmación, así que se exoneran aquí (mismo patrón que DEMO_EXEMPT/NESTED_IGNORE). Cuando
// el script se cree, `existsSync` lo cubre → quítalo de esta lista.
// Vacía desde el 2026-08-30: `scripts/paths.mjs` era el único inquilino y ya existe.
const PROPOSED_SCRIPTS = new Set([]);

// ── CHECK A — refs a comandos/scripts que deben existir ────────────────────────
for (const { path, lines } of files) {
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/npm run ([a-z][\w:-]*)/g))
      if (!scripts[m[1]]) {
        // La causa más común no es un script borrado, es un COMODÍN en prosa: `npm run build:*`
        // o `npm run build:<app>`, que el regex corta en `build:`. Cayó dos veces el 2026-09-09
        // en el mismo hand-off, y sin esta pista se lee como si el script hubiera desaparecido.
        const comodin = /[:-]$/.test(m[1]) ? ' (¿es un comodín en prosa? nombra el script real o quita el `npm run`)' : '';
        fail(`${rel(path)}:${i + 1} — \`npm run ${m[1]}\` no existe en package.json${comodin}`);
      }
    for (const m of line.matchAll(/(scripts\/[\w./-]+\.mjs)/g))
      if (!existsSync(resolve(root, m[1])) && !PROPOSED_SCRIPTS.has(m[1]))
        fail(`${rel(path)}:${i + 1} — referencia a \`${m[1]}\` que no existe`);
  });
}

// ── CHECK A·b — un script citado SIN el prefijo `npm run` ──────────────────────
// El check A solo casa la forma `npm run X`. Escribir `` `build:demo` `` a secas se le cuela,
// y así es como sobrevivían dos nombres fósiles (`build:demo`, renombrado a `build:docs`, y
// `migrate:check`, hoy `audit:datatables`). Yo mismo metí una claim falsa así el 2026-08-13.
//
// Acotado a NAMESPACES QUE EXISTEN (`build:`, `tokens:`, `audit:`…) y no a cualquier `x:y`.
// Medido antes de elegirlo: sin acotar daba 8 avisos, 6 de ellos basura (`display:flex`,
// `localhost:9223`, `file:line`, `probe:true`…) — 75% de ruido, que es como se enseña a
// ignorar un guardián. Con el filtro de namespace: 0 falsos positivos.
{
  const namespaces = new Set(
    Object.keys(scripts).filter((s) => s.includes(':')).map((s) => s.split(':')[0]),
  );
  for (const { path, lines } of files)
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/`([a-z][a-z0-9]*:[a-z0-9:-]+)`/g)) {
        const tok = m[1];
        if (scripts[tok] || PROPOSED_SCRIPTS.has(tok)) continue;
        if (!namespaces.has(tok.split(':')[0])) continue; // no parece un script de este repo
        fail(
          `${rel(path)}:${i + 1} — cita \`${tok}\`, que parece un script (el namespace \`${tok.split(':')[0]}:\` existe) pero no está en package.json. ¿Se renombró?`,
        );
      }
    });
}

// ── CHECK B — el README nombra cada guard de la cadena verify ───────────────────
const verifySteps = (scripts.verify || '')
  .split('&&')
  .map((s) => s.trim().replace(/^npm run /, ''))
  // Los guards específicos, no los pasos genéricos (build/typecheck/lint). `usage:` y
  // `variables:` entraron el 2026-09-04: los dos son «captura manual → derivado versionado →
  // guard», y `usage:check` llevaba meses en la cadena SIN estar en el README, que es
  // exactamente lo que este check existe para impedir. El hueco no era el README, era el filtro.
  .filter((s) => /^(tokens|audit|test|docs|i18n|usage|variables):/.test(s));
// El README nombra TODO paso con namespace, no solo los de la lista de arriba. `verifySteps`
// no se ensancha porque el CHECK D lo reutiliza para exigir test por script, y eso es otra
// conversación. Esta lista es por EXCLUSIÓN (todo `x:y` salvo los genéricos), así que un
// namespace nuevo entra solo: el 2026-09-20 se midió que `explorations:check` llevaba corriendo
// en `verify` sin salir en el README, por el MISMO agujero que dejó pasar a `usage:check`
// durante meses. Arreglar el README sin arreglar el filtro solo compra tiempo hasta el siguiente.
const pasosNombrables = (scripts.verify || '')
  .split('&&')
  .map((s) => s.trim().replace(/^npm run /, ''))
  .filter((s) => s.includes(':'));
const readme = readFileSync(resolve(root, 'README.md'), 'utf8');
for (const step of pasosNombrables)
  if (!readme.includes(step))
    fail(`README.md no nombra el guard \`${step}\` de la cadena verify (el README es la fuente única de su composición)`);

// ── CHECK C — tokens muertos ────────────────────────────────────────────────────
const skillsDir = resolve(root, '.agents/skills');
const SKILLS = existsSync(skillsDir) ? readdirSync(skillsDir) : [];
const agents = files.find((f) => rel(f.path) === 'AGENTS.md');
if (agents) {
  agents.lines.forEach((line, i) => {
    for (const dead of ['workspace-sync', 'docs-generator'])
      if (line.includes(dead))
        fail(`AGENTS.md:${i + 1} — cita la skill inexistente \`${dead}\` (las reales: ${SKILLS.join(', ') || '—'})`);
  });
}
// Docs BORRADOS que la prosa no puede volver a citar como si existieran (2026-08-13, auditoría
// de documentación): `docs/history/` entero se archivó en el tag `archive/docs-history`. Antes
// esta regla vigilaba que nadie situara DECISIONS-LOG.md "en la raíz"; ya no vive en ningún
// sitio, así que ahora vigila la clase entera. Se permite nombrarlos SI la línea cita el tag
// (es la forma correcta de referirse a ellos).
const DOCS_BORRADOS = [
  'DECISIONS-LOG.md', 'DECISIONS-LOG-B.md', 'convergence-manifesto.md',
  'foundations-rationale.md', 'component-port-plan.md', 'plan-convergencia-flujos.md',
];
for (const { path, lines } of files) {
  // Un doc que EXPLICA el archivo (la auditoría, el índice) nombra el tag en alguna parte:
  // con eso el lector sabe dónde buscarlos y la cita es correcta. Se exime el fichero entero,
  // no línea a línea, porque si no una tabla de "qué se borró" sería imposible de escribir.
  if (lines.some((l) => l.includes('archive/docs-history'))) continue;
  lines.forEach((line, i) => {
    for (const doc of DOCS_BORRADOS)
      if (line.includes(doc))
        fail(
          `${rel(path)}:${i + 1} — cita \`${doc}\`, que se BORRÓ el 2026-08-13. Vive en el tag \`archive/docs-history\`; nómbralo en el doc para que el lector pueda encontrarlo.`,
        );
  });
}

// ── CHECK J — "el CI son N pasos" tiene que cuadrar con ci.yml ─────────────────────
// Esa cifra está repetida en CINCO sitios (CLAUDE.md, LEARNINGS ×2, DOCS-INDEX, el hand-off) y
// es la que manda correr la cadena entera antes de pushear. Ya caducó una vez: decía "cinco
// pasos" cuando eran ocho, o sea que la regla escrita para no saltarte un paso del CI te
// mandaba saltarte los dos más nuevos. Quien añada un paso a `ci.yml` verá esto en rojo.
{
  const ci = readFileSync(resolve(root, '.github/workflows/ci.yml'), 'utf8');
  const pasos = (ci.match(/^ {6}- name:/gm) || []).length;
  const CIFRAS = { 1: 'un', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho', 9: 'nueve', 10: 'diez' };
  for (const { path, lines } of files) {
    // Los AUDIT-* citan la cifra EQUIVOCADA como hallazgo ("decía 5 cuando son 8"): es su
    // trabajo. Misma exención que el CHECK E, por el mismo motivo.
    if (/^docs\/AUDIT-/.test(rel(path))) continue;
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/(\d+|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+pasos\b/gi)) {
        const tok = m[1].toLowerCase();
        const n = /^\d+$/.test(tok) ? Number(tok) : Number(Object.keys(CIFRAS).find((k) => CIFRAS[k] === tok));
        if (!n || n === pasos) continue;
        if (!/ci\.yml|del CI|el CI/i.test(line)) continue; // solo cuando habla del CI
        fail(
          `${rel(path)}:${i + 1} — dice "${m[0]}" del CI, pero \`ci.yml\` tiene ${pasos} pasos con nombre. Actualiza la cifra (o el workflow).`,
        );
      }
    });
  }
}

// ── CHECK L — la barra de UX de pantalla cuadra con su página navegable ───────────
// Vive dos veces a propósito: AGENTS la escribe para quien toca el código y sc-docs la pinta
// para quien la lee. El pie de la página afirma que son la misma, y hasta hoy nada lo
// sostenía: la copia navegable había perdido la regla de la paleta en oscuro del principio 1.
// Compara el NÚMERO y lo load-bearing de cada uno, no la prosa — son dos registros distintos
// y compararlos literalmente sería ruido (ver la cabecera del módulo).
{
  const agents = readFileSync(resolve(root, 'AGENTS.md'), 'utf8');
  const rutaPatrones = 'projects/sc-docs/src/app/pages/patrones/patrones-datos.ts';
  const patrones = readFileSync(resolve(root, rutaPatrones), 'utf8');
  // El texto de los principios vive en i18n (es = referencia); la página solo guarda su clave.
  const es = JSON.parse(
    readFileSync(resolve(root, 'projects/sc-docs/public/assets/i18n/es.json'), 'utf8'),
  );
  const principios = es.fundamentos?.patterns?.principles ?? {};
  for (const p of compararPatrones(agents, patrones, principios)) fail(`AGENTS.md ↔ ${rutaPatrones} — ${p}`);
}

// ── CHECK M — "N gates" tiene que cuadrar con la cadena verify de package.json ────
// Mismo modo de fallo que el CHECK J, con la otra cifra. El hand-off del frente ya lo decía
// por escrito —"la cifra vive en 4 sitios y ninguno la gatea"— y medido el 2026-09-06 tres de
// los cuatro estaban caducados: 27, 27 y 26 cuando la cadena tenía 29. Una cifra que solo se
// actualiza cuando alguien se acuerda no es documentación, es folklore.
// `files` recorre la raíz y `docs/`, así que la skill de la rutina se suma a mano.
// Se exoneran los AUDIT-* (citan cifras equivocadas como HALLAZGO, igual que J y E) y los
// `docs/handoff/*`, que son REGISTROS FECHADOS de sesión: "verify (29 gates)" ahí dentro no
// afirma cuántos hay hoy, cuenta cuántos se lanzaron aquel día, y reescribirlo falsearía el
// parte. Lo que sí tiene que estar al día en un hand-off es su sección de trampas, y esa se
// arregla a mano cuando cambia — como se hizo el 2026-09-06 al nacer este check.
{
  const nGates = (scripts.verify || '').split('&&').length;
  const skill = resolve(root, '.claude/skills/auditoria-semanal/SKILL.md');
  const filesM = existsSync(skill)
    ? [...files, { path: skill, lines: readFileSync(skill, 'utf8').split('\n') }]
    : files;
  for (const { path, lines } of filesM) {
    // `CHANGELOG.md` se exonera por el MISMO motivo que los hand-offs: la nota de una versión
    // ya publicada es un registro fechado. "36 gates" dentro de `## [1.0.0]` no afirma cuántos
    // hay hoy, cuenta con cuántos salió aquella versión — y esa nota está congelada además en
    // la release de GitHub, así que reescribirla dejaría al fichero y a la release contando
    // cosas distintas del mismo día. Añadido al estrenar la página `/novedades`, que fue el
    // gate 37.
    if (/^docs\/(AUDIT-|handoff\/)/.test(rel(path)) || rel(path) === 'CHANGELOG.md') continue;
    lines.forEach((line, i) => {
      // También «N checks estáticos» y «N chained static checks», que es como lo cuentan los README y guardarrailes:
      // con solo «gates», esas cifras se quedaban viejas en silencio (2026-10-04). Un «N checks» suelto no: en el
      // catálogo y en DECISIONS cuenta otras cosas.
      for (const m of line.matchAll(/(\d+)\s+(?:gates\b|checks estáticos\b|chained static checks\b)/gi)) {
        if (Number(m[1]) === nGates) continue;
        fail(
          `${rel(path)}:${i + 1} — dice "${m[0]}" pero la cadena \`verify\` tiene ${nGates} eslabones. Actualiza la cifra (o la cadena).`,
        );
      }
    });
  }
}

// ── CHECK Q — las cifras del mapa de color que cita el catálogo cuadran con `color-map.mjs` ──
// El catálogo decía «38 colores» y «10 filas» cuando el mapa tenía 77 y 1; la auditoría semanal
// lo marcó cuatro semanas seguidas (2026-09-21 a 2026-10-19) sin que nadie lo corrigiera. Se lee
// la frase «cruza **N colores**» y la de «**N fila(s)**» de la lista `diverge` contra el módulo.
{
  const catalogo = files.find((f) => rel(f.path) === 'docs/customs-catalog.md');
  if (catalogo) {
    const { COLOR, DIVERGE } = await import('./color-map.mjs');
    catalogo.lines.forEach((line, i) => {
      const c = line.match(/cruza \*\*(\d+) colores\*\*/);
      if (c && Number(c[1]) !== COLOR.length)
        fail(`docs/customs-catalog.md:${i + 1} — dice "${c[0]}" pero \`scripts/color-map.mjs\` tiene ${COLOR.length} colores.`);
      const d = line.match(/lista `diverge`[^*]*\*\*(\d+) filas?\*\*/);
      if (d && Number(d[1]) !== DIVERGE.length)
        fail(`docs/customs-catalog.md:${i + 1} — dice "${d[0]}" pero la lista \`diverge\` tiene ${DIVERGE.length} fila(s).`);
    });
  }
}

// ── CHECK I — el historial de decisiones promete "newest first" y tiene que cumplirlo ──
// Su cabecera dice "Formato DD-N, newest first". Estuvo roto desde el 2026-06-30 —los DD-21..34
// se anexaron ASCENDENTE al final— y estaba anotado como pendiente en DOCS-INDEX todo ese
// tiempo, creciendo. Un doc que declara una regla y la incumple enseña que sus reglas son
// decorativas. Los apéndices (`DD-23·b`) van pegados a su padre, no en su propio escalón.
//
// Y cada número, una sola vez (2026-09-27): #256 y #257 se abrieron el mismo día y las dos
// llamaron DD-122 a su decisión. El conflicto de git se resuelve quedándose con las dos, y el
// orden no ve un empate: dos DD-122 seguidas pasaban. Los apéndices repiten número a propósito
// y no cuentan como repetidos.
//
// Y ninguna se pierde (DD-288, 2026-12-14): desde que el registro se partió en lo que manda hoy
// (`DECISIONS.md`, una línea por DD) y el historial entero, cada `## DD-N` del historial tiene su
// fila en `DECISIONS.md`. Sin esto, una decisión nueva que solo entra al historial no la ve quien
// lee lo vigente, que es justo el problema que llevó a partirlo. Y al revés: en `DECISIONS.md` no
// se escribe una entrada entera (la costumbre de antes, que ninguna otra comprobación ve) ni una
// fila que apunte a una DD que el historial no tiene.
{
  const dec = readFileSync(resolve(root, HISTORIAL), 'utf8');
  const cabeceras = [...dec.matchAll(/^## DD-(\d+)(·)?/gm)];
  const nums = cabeceras.map((m) => Number(m[1]));
  for (let i = 1; i < nums.length; i++)
    if (nums[i] > nums[i - 1]) {
      fail(
        `${HISTORIAL} — rompe su propio "newest first": DD-${nums[i]} va DESPUÉS de DD-${nums[i - 1]}. Mueve el bloque arriba (los apéndices \`DD-N·x\` van pegados a su DD-N).`,
      );
      break; // uno basta: el arreglo es reordenar, no ir uno a uno
    }
  const principales = cabeceras.filter((m) => !m[2]).map((m) => Number(m[1]));
  const repetido = principales.find((n, i) => principales.indexOf(n) !== i);
  if (repetido !== undefined)
    fail(
      `${HISTORIAL} — DD-${repetido} está dos veces: dos decisiones no comparten número. Renumera la que entró después al siguiente libre, con todas sus citas.`,
    );
  const vigentes = readFileSync(resolve(root, VIGENTES), 'utf8');
  for (const n of ddsSinLinea(dec, vigentes)) fail(explicarSinLinea(n));
  for (const m of explicarFueraDeSitio(fueraDeSitio(dec, vigentes))) fail(m);
}

// ── CHECK R — cada decisión enmendada lo avisa bajo su título ─────────────────────
// El índice temático dice qué entrada enmienda a cuál, pero quien llega a una decisión desde un
// enlace o una búsqueda lee la vieja. El 2026-11-29 había 31 enmendadas sin aviso, y 29 más que solo
// lo decían en el cuerpo. Las reglas y el motivo viven en `scripts/decisions-enmiendas.mjs`.
{
  const dec = [VIGENTES, HISTORIAL].map((f) => readFileSync(resolve(root, f), 'utf8')).join('\n');
  for (const r of enmiendasSinAviso(dec)) fail(explicar(r));
}

// ── CHECK H — un doc que declara su propia CADUCIDAD y ya venció ───────────────────
// Los snapshots fechados envejecen sin avisar: el mapa de producto declara "caduca el
// 2026-09-08" en DOCS-INDEX y nadie lo vigilaba. Un doc caducado es peor que ninguno — sigue
// leyéndose como vigente. Formato reconocido: `caduca el YYYY-MM-DD` (case-insensitive).
// Vencer no obliga a borrar: obliga a DECIDIR (renovar la fecha, o retirar el doc).
// Deliberadamente sensible a la fecha: es su razón de ser.
//
// SALVO CUANDO ES UNA CITA. La frase entre comillas —`"caduca el 2026-09-08"`— no es un doc
// declarando su caducidad, es un doc HABLANDO de esta regla. Con la comilla dentro del patrón
// el guardián se enrojecía a sí mismo: `AUDIT-DOCS-2026-08.md:191` describe esta comprobación
// citando el ejemplo que la motivó, y el 2026-09-09 empezó a leerse como un doc vencido.
// Un guardián que no distingue el uso de la mención acaba obligando a falsear la fecha del
// ejemplo, que es exactamente lo contrario de lo que pide.
{
  const hoy = new Date().toISOString().slice(0, 10);
  const CITA = /["'«`]\s*$/;
  for (const { path, lines } of files)
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/caduca el (\d{4}-\d{2}-\d{2})/gi))
        if (m[1] < hoy && !CITA.test(line.slice(0, m.index)))
          fail(
            `${rel(path)}:${i + 1} — declara "caduca el ${m[1]}" y hoy es ${hoy}. Renueva la fecha si sigue vigente, o retira el doc; caducado se sigue leyendo como si valiera.`,
          );
    });
}

// ── CHECK G — el índice de disparadores de LEARNINGS cuadra con su cuerpo ──────────
// El índice existe para poder escanear las reglas sin leer 5.700 palabras. Si se desincroniza
// —una regla nueva sin fila, o una fila que apunta a una regla fundida— deja de ser un índice y
// pasa a ser una mentira corta, que es peor. Los números son identificadores citados desde
// código (`e2e/supervisor/conversations-row-gesture.spec.ts` cita "LEARNINGS #1"): no se
// renumeran, así que comparar los conjuntos es exacto.
{
  const learnings = readFileSync(resolve(root, 'LEARNINGS.md'), 'utf8');
  const cuerpo = new Set([...learnings.matchAll(/^(\d+)\. \*\*/gm)].map((m) => m[1]));
  const indice = new Set([...learnings.matchAll(/^\| \*\*(\d+)\*\* \|/gm)].map((m) => m[1]));
  for (const n of cuerpo)
    if (!indice.has(n))
      fail(`LEARNINGS.md — la regla ${n} existe pero NO está en el índice de disparadores.`);
  for (const n of indice)
    if (!cuerpo.has(n))
      fail(
        `LEARNINGS.md — el índice lista la regla ${n}, que ya no existe en el cuerpo (¿fundida en otra?). Quita su fila.`,
      );
}

// ── CHECK K — LEARNINGS conserva su forma (tope de reglas y de líneas, sin sub-entradas) ──
// El check G garantiza que índice y cuerpo cuadran; este garantiza que el cuerpo no crece por
// dentro. Los límites y los motivos viven en `scripts/learnings-shape.mjs` (con sus tests rojos).
{
  const learnings = readFileSync(resolve(root, 'LEARNINGS.md'), 'utf8');
  for (const p of revisarLearnings(learnings)) fail(`LEARNINGS.md — ${p}`);
}

// ── CHECK P — cada hand-off conserva su forma (tope de líneas y de tramos) ─────────────────
// Mismo caso que K, un fichero más abajo: el hand-off del DS se leía entero al abrir cada sesión y
// medía 2.924 líneas (49 tramos) el 2026-09-11. Los límites y el motivo viven en
// `scripts/handoff-shape.mjs` (con sus tests rojos); lo que sobra se archiva con un tag.
for (const h of files.filter((f) => rel(f.path).startsWith('docs/handoff/')))
  for (const p of revisarHandoff(h.lines.join('\n'), rel(h.path))) fail(p);

// ── CHECK N — la MEMORIA del agente conserva su forma (tope de fichas, de palabras y ≡ índice) ──
// Hermano del K para el otro almacén de lecciones. Los límites y los motivos viven en
// `scripts/memory-shape.mjs` (con sus tests rojos). Vive fuera del repo, por usuario: sin
// directorio (CI, otra máquina) se omite y se dice, para no confundir «no hay» con «está bien».
{
  const dir = localizarMemoria(root);
  if (dir && existsSync(dir)) for (const p of revisarMemoria(leerMemoria(dir))) fail(`memoria (${dir}) — ${p}`);
  else log('  · CHECK N omitido: sin memoria local del agente (CI u otra máquina).');
}

// ── CHECK O — todo script propio de la cadena `verify` tiene su test rojo ─────────────────
// LEARNINGS #2 y #6 son las reglas de «un gate que no enrojece no es un gate», rotas en 4 sesiones
// cada una con el texto delante. Esta es su máquina: cada `scripts/X.mjs` que `verify` ejecuta
// necesita `scripts/__tests__/X.test.mjs`. Los que nacieron sin él (2026-09-09) están en la
// lista de LEGADO, que solo puede encoger: si un legado gana test, hay que sacarlo de aquí en el
// mismo commit (si no, falla), y ningún script NUEVO puede entrar en ella.
{
  const LEGADO_SIN_TEST = new Set([
    'check-export-clean', 'token-gen', 'token-gen-component', 'token-gen-color', 'token-gen-cmp-color',
    'token-gen-effects', 'token-parity', 'token-guard', 'check-theme-scale', 'check-border-surfaces',
    'audit-datatables',
    'variables-map', 'docs-guard', 'docs-coherence',
    'audit-base-href', 'audit-titulo-contenido',
  ]);
  const enCadena = new Set();
  for (const paso of verifySteps) {
    const m = (scripts[paso] || '').match(/scripts\/([\w-]+)\.mjs/);
    if (!m) continue;
    enCadena.add(m[1]);
    const tieneTest = existsSync(resolve(root, 'scripts/__tests__', `${m[1]}.test.mjs`));
    if (!tieneTest && !LEGADO_SIN_TEST.has(m[1]))
      fail(`scripts/${m[1]}.mjs corre en \`verify\` sin \`scripts/__tests__/${m[1]}.test.mjs\`. Un gate que no se ha visto enrojecer no es un gate (LEARNINGS #2): pruébalo con el caso malo fabricado.`);
    if (tieneTest && LEGADO_SIN_TEST.has(m[1]))
      fail(`scripts/${m[1]}.mjs ya tiene test: sácalo de LEGADO_SIN_TEST en docs-coherence.mjs (la lista solo encoge).`);
  }
  for (const l of LEGADO_SIN_TEST)
    if (!enCadena.has(l)) fail(`LEGADO_SIN_TEST cita scripts/${l}.mjs, que ya no corre en \`verify\`: sácalo de la lista.`);
}

// ── CHECK E — una CIFRA de componentes citada en prosa ≠ el manifiesto generado ────
// Nace de dos instancias reales cazadas por la auditoría semanal en semanas distintas:
// `README.md` decía 49 y `projects/ui-smartcontact/README.md` decía "~55" mientras
// `component-audit` contaba 51. Una cifra a mano en prosa caduca en cuanto entra un
// componente, y NADA la vigilaba: `docs:guard` valida forma y el check A de aquí solo
// mira comandos. La fuente de verdad es `docs/_component-status.json`, que regenera
// `npm run audit:components` dentro de `verify`.
//
// EXENTOS y por qué (no es pereza, es que su cifra es correcta EN SU CONTEXTO):
//   - CHANGELOG.md — congelado: documenta lo que había DENTRO de una versión publicada.
//   - los AUDIT-* — su trabajo es justamente CITAR la cifra equivocada como hallazgo.
//
// ALCANCE: docs/ + raíz **y los README de `projects/**`**, igual que el CHECK F. Hasta el
// 2026-08-14 este check se quedaba en el alcance de `docs:guard`, que NO entra en `projects/**`
// — o sea que de las dos derivas que lo motivaron (arriba) solo podía ver una, y la otra
// (`projects/ui-smartcontact/README.md`, "~55") siguió ahí ocho semanas más, abierta en la
// auditoría semanal, mientras el comentario de este bloque la citaba como caso resuelto. Un
// guardián que nombra un caso que no cubre miente dos veces: sobre el repo y sobre sí mismo.
const STATUS_PATH = resolve(root, 'docs/_component-status.json');
if (existsSync(STATUS_PATH)) {
  const real = Number(
    (JSON.parse(readFileSync(STATUS_PATH, 'utf8')).summary || '').match(/^(\d+)\s+componentes/)?.[1],
  );
  const EXENTOS = /^(CHANGELOG\.md|docs\/AUDIT-)/;
  const filesE = [
    ...files,
    ...mdDeProyectos().map((f) => ({ path: f, lines: readFileSync(f, 'utf8').split('\n') })),
  ];
  if (real) {
    for (const { path, lines } of filesE) {
      if (EXENTOS.test(rel(path))) continue;
      lines.forEach((line, i) => {
        // "51 componentes `sc-*`" / "49 wrappers/customs `sc-*`" / "~55 componentes `sc-*`"
        for (const m of line.matchAll(
          /(~?)(\d{2,3})\s+(?:componentes|components|wrappers\/customs|wrappers)\s+`?sc-/gi,
        )) {
          const citada = Number(m[2]);
          if (citada !== real)
            fail(
              `${rel(path)}:${i + 1} — cita ${m[1]}${citada} componentes \`sc-*\`, pero el manifiesto generado (docs/_component-status.json) dice ${real}. Actualiza la cifra, o quítala y enlaza a docs/inventory.md.`,
            );
        }
      });
    }
  }
}

// ── CHECK F — un token `--sc-*` citado en docs que NO existe en el código ─────────
// La auditoría de 2026-08 encontró 3 ejemplos muertos enseñándose como vivos
// (`--sc-btn-primary-bg`, retirado en S34; `--sc-modal-radius`; `--sc-text-on-danger`).
// Un doc que enseña un token inexistente es peor que uno incompleto: se copia.
// Se ignoran los patrones (`--sc-spacing-*`) y las plantillas (`--sc-cmp-<x>-<y>`).
const tokensDefinidos = new Set();
{
  const walkCss = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.git', '.angular'].includes(e.name)) continue;
      const p = resolve(dir, e.name);
      if (e.isDirectory()) walkCss(p);
      else if (/\.(css|scss|ts)$/.test(e.name))
        for (const m of readFileSync(p, 'utf8').matchAll(/(--sc-[a-z0-9-]+)\s*:/gi))
          tokensDefinidos.add(m[1]);
    }
  };
  walkCss(resolve(root, 'projects'));
}
// Tokens que la doc nombra A PROPÓSITO sin que existan: los 8-point retirados, que se citan
// justamente para prohibirlos ("no los reintroduzcas, `tokens:guard` los bloquea").
const RETIRADOS_A_PROPOSITO = new Set([
  '--sc-spacing-50', '--sc-spacing-100', '--sc-spacing-200', '--sc-space-1', '--sc-space-2',
  // Token que NUNCA existió y que la doc nombra para contar justamente eso: se USABA nueve
  // veces (el `top` y el `height` del rail de los tres formularios, y dos veces más en un
  // bloque de CSS muerto) y no se DEFINÍA ninguna, así que esas declaraciones eran inválidas y
  // caían a `auto`. DD-53 lo cuenta; el código ya no lo nombra. Si alguna vez se define, este
  // gate lo cubre solo → quítalo de aquí.
  '--sc-form-panel-top',
  // Token DEL CONSUMIDOR, no nuestro: `docs/tipografia.md` lo documenta justamente para avisar
  // de que su `body` NO usa nuestro `--sc-font-family-primary` sino uno propio suyo, así que
  // cambiar nuestra familia no garantiza que la suya cambie. El gate no distingue "token ajeno
  // que documento" de "token nuestro que cité mal" — y hace bien en preguntar: lo cazó el
  // 2026-09-02 cuando yo había escrito que la familia les llegaba por nuestro paquete.
  '--sc-font-family-base',
]);
if (tokensDefinidos.size > 100) {
  // guard de cordura: si el barrido no encontró tokens, es que falló — no acuses a la doc
  const familias = [...tokensDefinidos];
  const conProyectos = [
    ...files,
    ...mdDeProyectos().map((f) => ({ path: f, lines: readFileSync(f, 'utf8').split('\n') })),
  ];
  for (const { path, lines } of conProyectos) {
    if (/^docs\/AUDIT-/.test(rel(path))) continue; // reportan tokens muertos como hallazgo
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/`(--sc-[a-z0-9-]+)`/gi)) {
        const tk = m[1];
        // `--sc-color-gray-` (acabado en guion) es un PATRÓN de búsqueda en prosa, no un token.
        if (tk.includes('*') || tk.includes('<') || tk.endsWith('-')) continue;
        if (tokensDefinidos.has(tk) || RETIRADOS_A_PROPOSITO.has(tk)) continue;
        // Una FAMILIA (`--sc-scale`, `--sc-color-cyan`) es prefijo de tokens reales
        // (`--sc-scale-1`, `--sc-color-cyan-600`): es prosa sobre el conjunto, no un ejemplo muerto.
        if (familias.some((d) => d.startsWith(tk))) continue;
        fail(
          `${rel(path)}:${i + 1} — enseña el token \`${tk}\`, que no está definido en ningún \`projects/**\`. O se retiró, o está mal escrito: un ejemplo muerto en la doc se copia.`,
        );
      }
    });
  }
}

// ── CHECK D — el sello del hand-off no apunta a un commit fantasma ──────────────
// El doc anti-pérdida-de-contexto se desfasó EN SILENCIO una vez (sello a un commit ya superado).
// Esta red NO exige sello==HEAD (mid-sesión el sello lagea a propósito hasta el cierre); solo que
// el SHA EXISTA.
//
// ⚠️ SE SALTA SI EL CLON ES SHALLOW, y esa es la condición de verdad. Antes se saltaba «si es CI»,
// que era un PROXY del clon shallow, no la causa — y el proxy falla: en un contenedor cloud
// (shallow, sin la variable `CI`) esto cantó 7 sellos como fantasmas siendo los 7 correctos, solo
// que anteriores al corte de 51 commits del clon. Un guardián con falsos positivos es peor que
// ninguno, porque enseña a ignorarlo (LEARNINGS #2). Con `--is-shallow-repository` se pregunta
// justo lo que hace falta saber: «¿tengo la historia para poder afirmar esto?». De paso, donde el
// clon SÍ es completo la red ahora también corre, CI incluido. (Medido el 2026-09-19.)
const clonShallow = (() => {
  try {
    return execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8' }).trim() === 'true';
  } catch {
    return true; // sin git no se puede afirmar nada: mejor callar que mentir.
  }
})();
if (clonShallow) log('  · CHECK D omitido: el clon es shallow, no hay historia para comprobar los sellos.');
if (!clonShallow) {
  // El sello vive en el hand-off de CADA FRENTE (`docs/handoff/*.md`); `NEXT-SESSION.md` pasó a ser
  // solo el índice y ya no lleva sello. Si esta red siguiera mirando únicamente ahí, habría vuelto
  // a ser un no-op silencioso — que es exactamente el fallo que vino a tapar.
  //
  // Desde el 2026-09-04 el sello NO vive en la cabecera del hand-off sino DEBAJO DE CADA TRAMO
  // (una cabecera con estado es lo que se peleaba cuando dos sesiones cerraban a la vez). Este
  // check no se entera porque ya escaneaba el fichero ENTERO, no la cabecera: solo hubo que
  // corregir el texto del fallo, que mandaba a un sitio que ya no es.
  const handoffs = files.filter((f) => rel(f.path).startsWith('docs/handoff/'));
  if (handoffs.length === 0)
    fail('docs/handoff/ no contiene ningún hand-off; cada frente abierto necesita el suyo (ver NEXT-SESSION.md).');

  // Y desde el 2026-10-20 el commit también tiene que SOBREVIVIR a la fusión (`handoff-seal.mjs`):
  // el de #464 existía en el checkout del PR y desapareció de main con el squash.
  const sinBase = faltaBase({ cwd: root });
  if (sinBase) fail(`CHECK D — ${sinBase}`);
  const conIndice = [...handoffs, ...files.filter((f) => rel(f.path) === 'NEXT-SESSION.md')];
  for (const h of conIndice) {
    const esHandoff = rel(h.path).startsWith('docs/handoff/');
    const seen = new Set();
    let sellado = false;
    h.lines.forEach((line, i) => {
      for (const m of line.matchAll(/HEAD `([0-9a-f]{7,40})`/g)) {
        sellado = true;
        const sha = m[1];
        if (seen.has(sha)) continue;
        seen.add(sha);
        const estado = revisarSello(sha, { cwd: root });
        // Antes de culpar al sello, la copia: un `git fetch` corriente no trae las etiquetas `archive/*`, y sin ellas
        // los dos hand-offs que sellan en una rama archivada salían como fantasmas siendo buenos (#494, 2026-10-22).
        const sinEtiquetas = ` Si el sello es de una rama archivada, a tu copia le faltan sus etiquetas: \`git fetch origin '+${TAGS_PERMANENTES}*:${TAGS_PERMANENTES}*'\` y repite.`;
        if (estado === 'fantasma')
          fail(`${rel(h.path)}:${i + 1} — el sello \`HEAD ${sha}\` no existe en git (¿fabricado/tecleado mal?). Un hand-off no puede apuntar a un commit fantasma.${sinEtiquetas}`);
        if (estado === 'solo-en-rama' && !sinBase)
          fail(
            `${rel(h.path)}:${i + 1} — el sello \`HEAD ${sha}\` solo vive en una rama: no está en \`${BASE}\` ni en un tag \`archive/*\`, así que el squash del PR lo borra y el CI de main se pone rojo. Arreglo: sella con un commit que ya esté en main, \`git merge-base HEAD ${BASE}\` (si acabas de traerlo de main, \`git fetch origin main\` y repite).${sinEtiquetas}`,
          );
      }
    });
    if (esHandoff && !sellado)
      fail(`${rel(h.path)} — hand-off SIN sello. Añade una línea \`**Sello:** … HEAD \`<sha>\`\` debajo del título de tu tramo: sin él nadie sabe a qué estado del repo describe.`);
  }
}

// ── veredicto ───────────────────────────────────────────────────────────────────
log('─'.repeat(60));
if (problems === 0) {
  log('✓ DOCS COHERENCE OK — la doc cuadra con el repo (comandos/scripts existen, verify documentado, sin tokens muertos).');
  process.exit(0);
}
log(`✗ ${problems} incoherencia(s) doc↔repo. La doc se desfasó del código; aliníala (o corrige el código).`);
process.exit(1);

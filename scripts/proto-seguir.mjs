#!/usr/bin/env node
/*
 * LAS VERSIONES VIVAS SIGUEN A MAIN SOLAS · DD-263
 * =================================================
 *
 * El problema. Una versión congelada no se toca nunca (DD-56), salvo que se pida ponerla al día
 * para que el ticket no cambie de enlace. Esa salvedad se convirtió en la norma: las tres del
 * Supervisor (SISMAC-4058, 4062 y 4064) se pusieron al día a mano 20, 21 y 18 veces entre el
 * 2026-10-19 y el 2026-11-23, y 20 PR de esas cinco semanas no hicieron otra cosa. Cada vez era
 * un PR, su CI, mover tres ramas y tres etiquetas desde un portátil y esperar la cola de
 * Cloudflare, y entre una vez y la siguiente el enlace del ticket enseñaba algo ya superado.
 *
 * Lo que se hace. Las filas de la tabla «Vivas» de `docs/PROTOTIPOS.md` avanzan aquí, sin manos:
 * tras cada fusión a `main` con el CI en verde, su rama `proto/<ticket>` pasa a ese commit.
 *
 * Lo que NO se hace, y está probado con el fallo puesto (`__tests__/proto-seguir.test.mjs`):
 *
 *   - No toca una FOTO. Solo las filas vivas.
 *   - No toca una ETIQUETA. Lo único que empuja es `<commit>:refs/heads/proto/<ticket>`.
 *   - No reescribe nada. El empujón va sin `--force`: una rama solo avanza si el commit nuevo
 *     desciende del que tenía. Si alguien commiteó encima, se planta, lo dice y sale en rojo.
 *   - No lleva una rama a un commit que no esté en `main`.
 *   - No retrocede. Si otra pasada ya la dejó más adelante, no hace nada.
 *
 * USO
 *   node scripts/proto-seguir.mjs <commit>          dice lo que haría
 *   node scripts/proto-seguir.mjs <commit> --push   lo hace (es lo que corre `proto-seguir.yml`)
 */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filas, ramaDe } from './proto-tabla.mjs';

const RAIZ = resolve(import.meta.dirname, '..');
const TABLA = 'docs/PROTOTIPOS.md';

/** El único destino que este script empuja: la rama del ticket. Nunca `refs/tags/…`. */
export const destinoDe = (ticket) => 'refs/heads/' + ramaDe(ticket);

/**
 * Qué toca hacer con cada fila viva. Función pura: es lo que se prueba, con cada caso malo fabricado.
 *
 *   avanza      la rama es antepasada del objetivo: se empuja
 *   al-dia      ya está en el objetivo
 *   adelantada  ya está más allá del objetivo (otra pasada llegó antes): no se retrocede
 *   falta       la fila dice viva y la rama no existe en el remoto: su URL no sirve nada
 *   divergente  la rama tiene commits que no están en el objetivo: no se reescribe
 */
export function plan(registradas, objetivo, { shaRemoto, esAncestro }) {
  return registradas
    .filter((f) => f.viva)
    .map((f) => {
      const rama = ramaDe(f.ticket);
      const actual = shaRemoto(rama);
      let que;
      if (!actual) que = 'falta';
      else if (actual === objetivo) que = 'al-dia';
      else if (esAncestro(actual, objetivo)) que = 'avanza';
      else if (esAncestro(objetivo, actual)) que = 'adelantada';
      else que = 'divergente';
      return { ticket: f.ticket, rama, destino: destinoDe(f.ticket), actual, que };
    });
}

const EN_LLANO = {
  avanza: 'avanza',
  'al-dia': 'ya estaba al día',
  adelantada: 'ya va por delante de este commit: no se retrocede',
  falta: 'la rama no existe en el remoto',
  divergente: 'tiene commits que no están en main: no se reescribe',
};

/**
 * Lleva las vivas a `sha`. Devuelve `{ acciones, fallos }`; con `fallos` no vacío, algo no quedó
 * como debía y quien llama sale en rojo.
 */
export function seguir({ repo = RAIZ, sha, push = false, log = () => {} }) {
  // Sin las `GIT_*` heredadas: dentro de un hook de git apuntan al repositorio de verdad, y este
  // script EMPUJA. Con el entorno limpio, git resuelve el repo por la carpeta que se le da.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const pasa = (...args) => {
    try {
      git(...args);
      return true;
    } catch {
      return false;
    }
  };

  let objetivo;
  try {
    objetivo = git('rev-parse', '--verify', '--quiet', `${sha}^{commit}`);
  } catch {
    return { acciones: [], fallos: [`«${sha}» no es un commit de este repo`] };
  }

  // Lo que se sirve tiene que haber pasado por main: ni una rama de trabajo ni un commit suelto.
  git('fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  if (!pasa('merge-base', '--is-ancestor', objetivo, 'refs/remotes/origin/main')) {
    return { acciones: [], fallos: [`${objetivo.slice(0, 8)} no está en main: una viva solo avanza a lo ya fundido`] };
  }

  // La tabla, tal como está EN ese commit: manda lo fundido, no lo que haya en la carpeta.
  let md;
  try {
    md = git('show', `${objetivo}:${TABLA}`);
  } catch {
    return { acciones: [], fallos: [`${objetivo.slice(0, 8)} no trae ${TABLA}`] };
  }

  // Las ramas `proto/*` como están AHORA en el remoto, con sus commits: una que diverge trae
  // commits que no están en main, y sin traerlos no se puede decir que diverge.
  git('fetch', '--quiet', '--prune', 'origin', '+refs/heads/proto/*:refs/remotes/origin/proto/*');
  const remotas = new Map(
    git('for-each-ref', '--format=%(objectname) %(refname)', 'refs/remotes/origin/proto/')
      .split('\n')
      .filter(Boolean)
      .map((l) => l.split(' '))
      .map(([s, ref]) => [ref.replace('refs/remotes/origin/', ''), s]),
  );
  const shaRemoto = (rama) => remotas.get(rama) ?? null;
  const esAncestro = (a, b) => pasa('merge-base', '--is-ancestor', a, b);

  const acciones = plan(filas(md), objetivo, { shaRemoto, esAncestro });
  const fallos = [];

  log(`VIVAS · a ${objetivo.slice(0, 8)}${push ? '' : ' (sin empujar: falta --push)'}`);
  if (!acciones.length) log('  (la tabla no tiene ninguna fila viva)');
  for (const a of acciones) {
    let nota = EN_LLANO[a.que];
    if (a.que === 'avanza') {
      nota = `${a.actual.slice(0, 8)} → ${objetivo.slice(0, 8)}`;
      if (push) {
        try {
          git('push', '--quiet', 'origin', `${objetivo}:${a.destino}`);
        } catch (e) {
          a.que = 'rechazada';
          nota = 'el remoto rechazó el empujón';
          fallos.push(`${a.rama}: el remoto rechazó el empujón (${String(e.stderr || e.message).trim().split('\n').pop()})`);
        }
      }
    }
    if (a.que === 'falta' || a.que === 'divergente') fallos.push(`${a.rama}: ${EN_LLANO[a.que]}`);
    const hecho = a.que === 'avanza' || a.que === 'al-dia' || a.que === 'adelantada';
    log(`  ${hecho ? '✔' : '✘'} ${a.ticket.padEnd(14)} ${a.rama.padEnd(20)} ${nota}`);
  }
  return { acciones, fallos };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const log = (s = '') => process.stdout.write(s + '\n');
  const sha = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!sha) {
    log('✘ Falta el commit de main al que llevar las vivas.');
    log('    node scripts/proto-seguir.mjs <commit> [--push]');
    process.exit(1);
  }
  const { fallos } = seguir({ sha, push: process.argv.includes('--push'), log });
  if (fallos.length) {
    log('');
    log(`✘ ${fallos.length} versión(es) viva(s) no han quedado como deben:`);
    for (const f of fallos) log(`    ${f}`);
    log('');
    log('  Una viva que no avanza enseña algo ya superado, y su fila dice lo contrario.');
    log('  Si la rama tiene commits propios, o es una foto y sobra de la tabla «Vivas», o hay que');
    log('  decidir a mano qué se hace con ellos: aquí no se fuerza nada.');
    process.exit(1);
  }
  log('');
  log('✔ Hecho.');
}

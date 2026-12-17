#!/usr/bin/env node
/**
 * RETOQUES CON EL USUARIO MIRANDO (DD-295): cada ajuste se ve en el navegador en uno o dos segundos, y las comprobaciones
 * se pasan una vez, al darlos por buenos.
 *
 *   npm run retoque                         sirve el Supervisor en http://localhost:4300 con recarga en caliente
 *   npm run retoque -- --puerto 4301        en otro puerto (otro árbol a la vez)
 *   npm run retoque -- --cierre             los retoques están bien: vuelven las comprobaciones y dice cuáles tocan
 *   npm run retoque -- --estado             ¿hay un retoque abierto en este árbol?
 *
 * Por qué (medido el 2026-12-17 en un contenedor de 4 núcleos): la recarga de una pantalla tarda 1,5 s, pero cada
 * retoque pagaba además las pruebas de la pantalla (1,8 min en Horarios), `preflight` (2,2 a 2,5 min), el CI tras la
 * subida (unos 10) y, si tocaba el DS, las capturas de sc-docs (4,5 en el workflow) y el ejemplo en la doc. Un retoque
 * del DS, además, no se veía sin reconstruir el paquete y arrancar otra vez el servidor, que se cae mientras `dist/`
 * se borra. El usuario esperaba unos 10 minutos para ver un cambio de una línea.
 *
 * Qué hace:
 *   · sirve la configuración `retoque` del Supervisor (`angular.json`), que lee el DS de su fuente
 *     (`projects/supervisor/tsconfig.retoque.json`): un cambio en un componente del DS se ve como uno de la pantalla,
 *     sin recargar la página y sin perder lo que había en ella;
 *   · deja la marca `.cache/retoque.json` mientras el servidor vive. Con ella abierta, `stop-guard` no pide la revisión
 *     de pantalla tras cada retoque (el usuario la está mirando) y `bash-guard` no deja subir nada;
 *   · en macOS, mantiene el Mac despierto mientras sirve (`caffeinate`): si se duerme, la sesión que retoca se desconecta.
 *
 * Qué NO quita: ninguna comprobación. `--cierre` cierra la marca y, desde ese momento, los ganchos vuelven a pedir lo de
 * siempre: la revisión de cada pantalla tocada (que se queda pendiente desde el primer retoque), `preflight` antes de
 * subir y las capturas antes del PR. Lo que tocó la rama, y por tanto lo que hay que pasar, lo lista `--cierre`.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MARCA = '.cache/retoque.json';
export const PUERTO = 4300;

/** La raíz del árbol de trabajo de `dir` (la de un worktree, no la del repo principal). Sin git, el propio `dir`. */
export function raizDe(dir) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return dir;
  }
}

/** ¿Sigue vivo el proceso? `EPERM` también es vivo: existe, aunque sea de otro usuario. */
export function pidVivo(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === 'EPERM';
  }
}

/** La marca tal cual está en el disco, o null si no hay o no se lee. */
export function leerMarca(raiz) {
  try {
    const m = JSON.parse(readFileSync(join(raiz, MARCA), 'utf8'));
    return m && typeof m === 'object' ? m : null;
  } catch {
    return null;
  }
}

function escribirMarca(raiz, marca) {
  mkdirSync(dirname(join(raiz, MARCA)), { recursive: true });
  writeFileSync(join(raiz, MARCA), JSON.stringify(marca, null, 2) + '\n');
}

/**
 * El retoque abierto en el árbol de `dir`, o null. Abierto = hay marca, no se ha cerrado y su servidor sigue vivo:
 * un servidor que murió (Ctrl-C, el Mac reiniciado) cierra el retoque solo, y los ganchos vuelven a lo de siempre.
 * Lo leen `stop-guard` y `bash-guard`; falla ABIERTO hacia lo de siempre (sin marca legible, no hay retoque).
 */
export function retoqueEnCurso(dir, { vivo = pidVivo, raiz = raizDe } = {}) {
  const marca = leerMarca(raiz(dir));
  if (!marca || marca.cerrado) return null;
  return vivo(marca.pid) ? marca : null;
}

/** Lo que pide el cierre, según los ficheros que cambió la rama (contra `origin/main`) o que siguen sin commitear. */
export function planDeCierre(ficheros) {
  const pantallas = ficheros.filter((f) => /^projects\/supervisor\/src\/(app\/.+\.(html|scss)|styles\/.+\.scss)$/.test(f));
  const pruebas = ficheros.filter((f) => /^e2e\/.+\.spec\.ts$/.test(f));
  const ds = ficheros.filter((f) => /^projects\/(ui-smartcontact|ui-smartcontact-icons|design-tokens)\//.test(f));
  return { pantallas, pruebas, ds };
}

function cambiosDelArbol(raiz) {
  const git = (args) => {
    try {
      return execFileSync('git', args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      return '';
    }
  };
  const sinCommitear = git(['status', '--porcelain'])
    .split('\n')
    .map((l) => l.slice(3).trim())
    .filter(Boolean);
  const contraMain = git(['diff', '--name-only', 'origin/main...HEAD']).split('\n').filter(Boolean);
  return [...new Set([...sinCommitear, ...contraMain])];
}

function textoDeCierre({ pantallas, pruebas, ds }, puerto) {
  const url = `http://localhost:${puerto}`;
  const pasos = [];
  if (pantallas.length)
    pasos.push(
      `La revisión de cada pantalla tocada, con este servidor: \`SC_SUPERVISOR_URL=${url} npm run revision -- <ruta>\`` +
        ` (${pantallas.length} fichero(s) de pantalla; mira las capturas con better-layout).`,
    );
  pasos.push(
    `Las pruebas de lo que tocaste y de esa pantalla: \`SC_SUPERVISOR_URL=${url} npx playwright test -c playwright.supervisor.config.ts <ficheros>\`` +
      (pruebas.length ? ` (cambiaste ${pruebas.join(', ')}).` : '.'),
  );
  if (ds.length)
    pasos.push(
      `Tocaste el DS (${ds.length} fichero(s)): su ejemplo en sc-docs, y las líneas base de estilos y de estructura y las capturas que avise el preflight.`,
    );
  pasos.push('`npm run preflight:scope -- --run` una vez, sobre el árbol final; después la subida y `npm run ci:verdict`.');
  return pasos.map((p, i) => `  ${i + 1}. ${p}`).join('\n');
}

function leerArgs(argv) {
  const a = { puerto: PUERTO, cierre: false, estado: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--cierre') a.cierre = true;
    else if (argv[i] === '--estado') a.estado = true;
    else if (argv[i] === '--puerto') a.puerto = Number(argv[++i]);
  }
  if (!Number.isInteger(a.puerto) || a.puerto <= 0) {
    console.error('✗ --puerto necesita un número, p. ej. `npm run retoque -- --puerto 4301`.');
    process.exit(2);
  }
  return a;
}

function cerrar(raiz) {
  const marca = leerMarca(raiz);
  if (!marca || marca.cerrado) {
    console.log('No hay un retoque abierto en este árbol: las comprobaciones ya son las de siempre.');
  } else {
    escribirMarca(raiz, { ...marca, cerrado: new Date().toISOString() });
    console.log('✓ Retoque cerrado. Desde ahora los ganchos piden lo de siempre; el servidor sigue sirviendo para las comprobaciones.');
  }
  console.log(`\nLo que toca pasar ahora, una vez:\n${textoDeCierre(planDeCierre(cambiosDelArbol(raiz)), marca?.puerto ?? PUERTO)}\n`);
}

function servir(raiz, puerto) {
  const abierta = leerMarca(raiz);
  if (abierta && pidVivo(abierta.pid)) {
    if (abierta.cerrado) {
      escribirMarca(raiz, { ...abierta, cerrado: undefined });
      console.log(`✓ Retoque reabierto: el servidor ya sirve en http://localhost:${abierta.puerto}.`);
    } else {
      console.log(`El retoque ya está abierto: http://localhost:${abierta.puerto} (proceso ${abierta.pid}).`);
    }
    return;
  }

  // Los iconos son lo único del DS que esta configuración sigue leyendo de `dist/`.
  if (!existsSync(join(raiz, 'dist/ui-smartcontact-icons/package.json'))) {
    console.log('Faltan los iconos construidos en dist/: los construyo (unos segundos).');
    const r = spawnSync('npm', ['run', 'build:icons'], { cwd: raiz, stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }

  escribirMarca(raiz, { pid: process.pid, puerto, desde: new Date().toISOString() });
  const quitarMarca = () => {
    if (leerMarca(raiz)?.pid === process.pid) rmSync(join(raiz, MARCA), { force: true });
  };

  if (process.platform === 'darwin') {
    // Mientras viva este proceso, el Mac no se duerme por inactividad. Sin `caffeinate`, se sigue sin él.
    const cafe = spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore', detached: true });
    cafe.on('error', () => {});
    cafe.unref();
  }

  console.log(`Retoque abierto: http://localhost:${puerto} con recarga en caliente, también de los componentes del DS.`);
  console.log('Las comprobaciones esperan a `npm run retoque -- --cierre`.\n');
  // En su propio grupo de procesos, y las señales al grupo entero: `npx` no se las pasa a `ng`, y matar solo a `npx`
  // dejaba el servidor huérfano en su puerto (medido el 2026-12-17).
  const ng = spawn('npx', ['ng', 'serve', 'supervisor', '--configuration', 'retoque', '--port', String(puerto)], {
    cwd: raiz,
    stdio: 'inherit',
    detached: true,
  });
  const alGrupo = (senal) => {
    try {
      process.kill(-ng.pid, senal);
    } catch {
      /* el grupo ya no existe */
    }
  };
  for (const senal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(senal, () => alGrupo(senal));
  process.on('exit', () => alGrupo('SIGTERM'));
  ng.on('exit', (code, signal) => {
    quitarMarca();
    process.exit(code ?? (signal ? 0 : 1));
  });
}

function main() {
  const args = leerArgs(process.argv.slice(2));
  const raiz = raizDe(process.cwd());
  if (args.estado) {
    const r = retoqueEnCurso(raiz);
    console.log(r ? `Retoque abierto desde ${r.desde}: http://localhost:${r.puerto} (proceso ${r.pid}).` : 'No hay un retoque abierto en este árbol.');
    return;
  }
  if (args.cierre) return cerrar(raiz);
  servir(raiz, args.puerto);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();

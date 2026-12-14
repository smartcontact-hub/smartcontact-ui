import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * El navegador de los workflows se instala por `scripts/ci-instalar-chromium.sh`, y ningún job puede colgarse horas.
 *
 * Por qué es un test (medido sobre las 500 ejecuciones de `ci` del 2026-10-20 al 2026-11-26): la instalación de Chromium
 * con `--with-deps` depende de los espejos de apt de Ubuntu, y tumbó jobs con el código verde (`main` en rojo 24 horas el
 * 2026-11-11; una parte colgada 116 minutos el 2026-10-26, con el tope de seis horas que GitHub pone si nadie pone otro).
 * El script reintenta; este test impide que un workflow nuevo vuelva a la línea suelta de antes, o que un job pierda su
 * `timeout-minutes`, y prueba que el script de verdad reintenta.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const workflowsDir = join(root, '.github/workflows');
const script = join(root, 'scripts/ci-instalar-chromium.sh');
const workflows = readdirSync(workflowsDir)
  .filter((n) => /\.ya?ml$/.test(n))
  .map((n) => ({ nombre: n, yml: readFileSync(join(workflowsDir, n), 'utf8') }));

/** Los jobs de un workflow, cada uno con su texto (desde `  nombre:` hasta el siguiente job). Lectura por sangría. */
export function jobsDe(yml) {
  const lineas = yml.split('\n');
  const inicio = lineas.findIndex((l) => /^jobs:\s*$/.test(l));
  if (inicio < 0) return [];
  const marcas = [];
  for (let i = inicio + 1; i < lineas.length; i++) {
    const m = /^ {2}([\w-]+):\s*$/.exec(lineas[i]);
    if (m) marcas.push({ nombre: m[1], desde: i });
    else if (/^\S/.test(lineas[i])) break;
  }
  return marcas.map((m, n) => ({
    nombre: m.nombre,
    texto: lineas.slice(m.desde, n + 1 < marcas.length ? marcas[n + 1].desde : lineas.length).join('\n'),
  }));
}

const sinComentarios = (texto) => texto.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
const llamaAlInstalador = (job) => /ci-instalar-chromium\.sh/.test(sinComentarios(job.texto));

/** Problemas de un workflow con la instalación del navegador y el tope de tiempo, como «job: qué falla». */
export function problemasDeNavegador(yml, { topeEnTodos = false } = {}) {
  const problemas = [];
  for (const job of jobsDe(yml)) {
    const codigo = sinComentarios(job.texto);
    if (/playwright install/.test(codigo)) {
      problemas.push(`${job.nombre}: instala el navegador con \`playwright install\` a pelo; usa \`bash scripts/ci-instalar-chromium.sh\``);
    }
    const instala = llamaAlInstalador(job);
    if ((topeEnTodos || instala) && !/^ {4}timeout-minutes:\s*\d+\s*$/m.test(codigo)) {
      problemas.push(`${job.nombre}: sin \`timeout-minutes\` (GitHub espera seis horas)`);
    }
    if (!instala) continue;
    // Un job que trabaja sobre otra rama (`ref:` distinto de main) no puede fiarse de que esa rama ya tenga el script.
    const otraRama = [...codigo.matchAll(/^\s+ref:\s*(.+?)\s*$/gm)].some((m) => m[1] !== 'main');
    const desdeElWorkflow = /bash \.sc-workflow\/scripts\/ci-instalar-chromium\.sh/.test(codigo);
    if (otraRama && !desdeElWorkflow) {
      problemas.push(`${job.nombre}: saca otra rama y llama al instalador de ESA rama; llámalo desde \`.sc-workflow/\``);
    }
    if (desdeElWorkflow && !/^\s+path:\s*\.sc-workflow\s*$/m.test(codigo)) {
      problemas.push(`${job.nombre}: llama a \`.sc-workflow/\` sin el checkout que lo trae (\`path: .sc-workflow\`)`);
    }
  }
  return problemas;
}

const job = (cuerpo) => `on: push\njobs:\n  e2e:\n    runs-on: ubuntu-latest\n${cuerpo}`;

test('navegador: caza la instalación a pelo, el job sin tope y el instalador de otra rama', () => {
  const aPelo = job('    timeout-minutes: 30\n    steps:\n      - run: npx playwright install --with-deps chromium\n');
  assert.equal(problemasDeNavegador(aPelo).length, 1);
  const sinTope = job('    steps:\n      - run: bash scripts/ci-instalar-chromium.sh\n');
  assert.deepEqual(problemasDeNavegador(sinTope), ['e2e: sin `timeout-minutes` (GitHub espera seis horas)']);
  const otraRama = job('    timeout-minutes: 30\n    steps:\n      - uses: actions/checkout@v5\n        with:\n          ref: ${{ inputs.rama }}\n      - run: bash scripts/ci-instalar-chromium.sh\n');
  assert.equal(problemasDeNavegador(otraRama).length, 1);
  const sinCheckout = job('    timeout-minutes: 30\n    steps:\n      - run: bash .sc-workflow/scripts/ci-instalar-chromium.sh\n');
  assert.equal(problemasDeNavegador(sinCheckout).length, 1);
  const sinTopeNiNavegador = job('    steps:\n      - run: npm run verify\n');
  assert.deepEqual(problemasDeNavegador(sinTopeNiNavegador), []);
  assert.equal(problemasDeNavegador(sinTopeNiNavegador, { topeEnTodos: true }).length, 1);
});

test('navegador: deja pasar lo bien hecho, y un comentario que nombra `playwright install` no cuenta', () => {
  const bien = job('    timeout-minutes: 30\n    steps:\n      # antes: npx playwright install --with-deps chromium\n      - run: bash scripts/ci-instalar-chromium.sh\n');
  assert.deepEqual(problemasDeNavegador(bien), []);
  const deMain = job('    timeout-minutes: 30\n    steps:\n      - uses: actions/checkout@v5\n        with:\n          ref: main\n      - run: bash scripts/ci-instalar-chromium.sh\n');
  assert.deepEqual(problemasDeNavegador(deMain), []);
  const otraRamaBien = job('    timeout-minutes: 30\n    steps:\n      - uses: actions/checkout@v5\n        with:\n          ref: ${{ inputs.rama }}\n      - uses: actions/checkout@v5\n        with:\n          sparse-checkout: scripts/ci-instalar-chromium.sh\n          path: .sc-workflow\n      - run: bash .sc-workflow/scripts/ci-instalar-chromium.sh\n');
  assert.deepEqual(problemasDeNavegador(otraRamaBien), []);
});

test('navegador: ningún workflow del repo instala Chromium a pelo, y todo job de `ci` tiene tope de tiempo', () => {
  const problemas = workflows.flatMap(({ nombre, yml }) =>
    problemasDeNavegador(yml, { topeEnTodos: nombre === 'ci.yml' }).map((p) => `${nombre} › ${p}`),
  );
  assert.deepEqual(problemas, []);
  // Y la sonda mira algo: si ningún workflow llamara al instalador, el test pasaría en vacío.
  const llaman = workflows.filter(({ yml }) => jobsDe(yml).some(llamaAlInstalador)).map((w) => w.nombre);
  assert.ok(llaman.includes('ci.yml') && llaman.length >= 3, `llaman al instalador: ${llaman.join(', ')}`);
});

/**
 * Corre el script de verdad con `sudo`, `timeout` y `npx` de mentira: `npx` falla las `fallos` primeras veces. Con
 * `cerrojo`, el primer intento hace lo que hizo el runner el 2026-12-03 y el 2026-12-08: se corta por tiempo y deja vivo un
 * `apt-get` con el cerrojo de dpkg, y cualquier intento que lo encuentre echado falla como apt («Could not get lock»), hasta
 * que un `sudo pkill -x apt-get` lo suelta. Devuelve el código de salida, la salida, cuántas veces se llamó a `npx` y lo
 * que se pidió a `sudo`.
 */
function correInstalador(fallos, { cerrojo = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'sc-navegador-'));
  try {
    const contador = join(dir, 'llamadas');
    const ordenes = join(dir, 'sudo');
    const echado = join(dir, 'cerrojo-echado');
    writeFileSync(contador, '');
    writeFileSync(ordenes, '');
    const bin = (nombre, cuerpo) => {
      writeFileSync(join(dir, nombre), `#!/usr/bin/env bash\n${cuerpo}\n`);
      chmodSync(join(dir, nombre), 0o755);
    };
    // `sudo` no ejecuta nada de verdad: apunta la orden y, si es la que para al `apt-get` huérfano, suelta el cerrojo.
    bin('sudo', `echo "$*" >> "${ordenes}"; [ "$1" = tee ] && cat > /dev/null; [ "$*" = "pkill -x apt-get" ] && rm -f "${echado}"; exit 0`);
    bin('timeout', 'shift 2; exec "$@"'); // `--kill-after=30 300`: el tope lo pone coreutils, aquí no se mide.
    bin(
      'npx',
      cerrojo
        ? `echo x >> "${contador}"
[ -e "${echado}" ] && { echo 'E: Could not get lock /var/lib/dpkg/lock-frontend' >&2; exit 100; }
[ "$(wc -l < "${contador}")" -eq 1 ] && { touch "${echado}"; exit 124; }
exit 0`
        : `echo x >> "${contador}"; [ "$(wc -l < "${contador}")" -gt ${fallos} ]`,
    );
    const r = spawnSync('bash', [script], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, SC_PAUSA_NAVEGADOR: '0' },
    });
    const llamadas = readFileSync(contador, 'utf8').split('\n').filter(Boolean).length;
    const sudo = readFileSync(ordenes, 'utf8').split('\n').filter(Boolean);
    return { codigo: r.status, salida: r.stdout + r.stderr, llamadas, sudo };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('instalador: a la primera, sale bien sin avisos', () => {
  const r = correInstalador(0);
  assert.deepEqual([r.codigo, r.llamadas], [0, 1]);
  assert.doesNotMatch(r.salida, /::warning::|::error::/);
});

test('instalador: dos fallos del espejo y el tercer intento lo instala; el job queda verde con dos avisos', () => {
  const r = correInstalador(2);
  assert.deepEqual([r.codigo, r.llamadas], [0, 3]);
  assert.equal(r.salida.match(/::warning::/g)?.length, 2);
});

test('instalador: tres fallos ponen el job rojo, y el error dice que es la red, no el cambio', () => {
  const r = correInstalador(99);
  assert.deepEqual([r.codigo, r.llamadas], [1, 3]);
  assert.match(r.salida, /::error::.*es la red del runner/);
});

test('instalador: un intento cortado por tiempo no deja el cerrojo de dpkg a los siguientes', () => {
  const r = correInstalador(0, { cerrojo: true });
  assert.deepEqual([r.codigo, r.llamadas], [0, 2], r.salida);
  assert.doesNotMatch(r.salida, /Could not get lock/);
  // Primero para al `apt-get` huérfano y después repara dpkg, por si quedó a medias; y apt espera al cerrojo en vez de rendirse.
  const tras = r.sudo.slice(r.sudo.findIndex((o) => o.startsWith('tee ')) + 1);
  assert.deepEqual(tras, ['pkill -x apt-get', 'dpkg --configure -a']);
  assert.match(readFileSync(script, 'utf8'), /'DPkg::Lock::Timeout "\d+";'/);
});

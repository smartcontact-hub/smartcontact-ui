// El juego «Hora punta» del Lab de sc-docs: que el turno sea el mismo con las mismas decisiones, que decidir a tiempo se
// note, que lo que ya ha pasado no se reescriba y que el motor de la centralita respete el volumen propio de un grupo.
// node:test, dentro de `test:unit`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { URL } from 'node:url';

import * as motor from '../../projects/supervisor/src/app/features/simulador/centralita.core.mjs';
import {
  AGENTES,
  crearTurno,
  estadoDelTurno,
  FINAL,
  GRUPOS,
  INICIO,
  LUNES,
  SUCESOS,
} from '../../projects/sc-docs/public/explorations/hora-punta/turno.core.mjs';

const turno = crearTurno(motor);
const mover = (t, agente, grupo) => ({ t, tipo: 'mover', agente, grupo });
const suceso = (id) => SUCESOS.find((s) => s.id === id);

/** Quien se anticipa: lleva gente al grupo del pico un minuto antes, la devuelve al acabar y acorta las colas. */
function anticiparse() {
  const decisiones = GRUPOS.map((g) => ({ t: INICIO + 1, tipo: 'cola', grupo: g.id, tamano: 2 }));
  for (const s of SUCESOS.filter((x) => x.tipo === 'pico')) {
    for (const a of AGENTES.filter((x) => x.grupo !== s.grupo && x.sabe.includes(s.grupo)).slice(0, 3)) {
      decisiones.push(mover(s.desde - 60, a.id, s.grupo), mover(s.hasta, a.id, a.grupo));
    }
  }
  return decisiones.sort((x, y) => x.t - y.t);
}

test('con las mismas decisiones, el mismo turno; con otra semilla, otro lunes', () => {
  assert.equal(turno.nota([]), crearTurno(motor, LUNES).nota([]));
  const llegadas = (semilla) => crearTurno(motor, semilla).simular([], FINAL).contactos.map((c) => c.id).join();
  assert.notEqual(llegadas(LUNES), llegadas(LUNES + 1));
});

test('anticiparse a los picos sube la nota al menos 10 puntos sobre no tocar nada', () => {
  const sin = turno.nota([]);
  const con = turno.nota(anticiparse());
  assert.ok(con >= sin + 10, `sin tocar ${sin}, anticipándose ${con}`);
});

test('una decisión no reescribe lo que ya ha pasado', () => {
  const t = suceso('caida').desde;
  const antes = turno.simular([], t - 1).contactos;
  const despues = turno.simular([mover(t, 1, 2)], t - 1).contactos;
  assert.deepEqual(despues, antes);
});

test('cada agente empieza en un grupo que sabe atender, y los avisos llegan antes que lo que avisan', () => {
  for (const a of AGENTES) assert.ok(a.sabe.length === 2 && a.sabe.includes(a.grupo), a.nombre);
  for (const s of SUCESOS) assert.ok(INICIO < s.aviso && s.aviso < s.desde && s.desde < s.hasta && s.hasta <= FINAL, s.id);
});

test('quien descansa no coge llamadas, y vuelve', () => {
  const s = suceso('descanso');
  assert.deepEqual([...estadoDelTurno([], s.desde).descansan], s.agentes);
  assert.equal(estadoDelTurno([], s.hasta).descansan.size, 0);
  const cogidas = turno.simular([], FINAL).contactos.filter((c) => s.agentes.includes(c.agenteId) && c.inicio >= s.desde && c.inicio < s.hasta);
  assert.equal(cogidas.length, 0);
});

test('el balance cuadra: nota, llamadas y valor de cada decisión', () => {
  const decisiones = anticiparse();
  const b = turno.balance(decisiones);
  const llegaron = turno.cifras(turno.simular(decisiones, FINAL)).total;
  assert.equal(b.nota, turno.nota(decisiones));
  assert.equal(b.sinTocar, turno.nota([]));
  assert.ok(b.atendidas + b.perdidas <= llegaron);
  assert.ok(b.mejor && b.mejor.puntos > 0);
});

test('un grupo con volumen propio lo usa; sin él, sigue mandando su prioridad', () => {
  const cuantas = (extra) =>
    motor.llegadasDe({ semilla: 3, dia: '2027-01-11', diaDeLaSemana: 0, canal: 'phone', catalogos: { intenciones: [1], tipificaciones: [1] }, grupo: { id: 1, nombre: 'A', prioridad: 'Baja', canales: ['phone'], ...extra } }).length;
  assert.ok(cuantas({ volumen: 500 }) > cuantas({}) * 10);
  assert.equal(cuantas({ volumen: motor.VOLUMEN_POR_PRIORIDAD.Baja }), cuantas({}));
});

// Copia y no asset de `angular.json`: sc-docs no se despliega con los cambios del Supervisor (`cf-sites.test.mjs`), y
// una copia que hay que refrescar sí toca su carpeta y la publica.
test('el motor que sirve el juego es idéntico al del Supervisor', () => {
  const leer = (ruta) => readFileSync(new URL(`../../projects/${ruta}/centralita.core.mjs`, import.meta.url), 'utf8');
  const [origen, copia] = ['supervisor/src/app/features/simulador', 'sc-docs/public/explorations/hora-punta'];
  assert.ok(leer(origen) === leer(copia), `cópialo: cp projects/${origen}/centralita.core.mjs projects/${copia}/`);
});

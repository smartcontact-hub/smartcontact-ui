// El simulador de centralita sin el navegador (DD-283): que sea determinista, que un horario cerrado deje fuera los chats
// y no las llamadas, que un cambio mande solo desde su hora, que sin agentes no se atienda nada y que las cuentas cuadren.
// node:test, dentro de `test:unit`.
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CHATS_A_LA_VEZ,
  delAgente,
  enVivo,
  estadoEn,
  llegadasDe,
  pico,
  recuento,
  resumen,
  serie,
  simularDia,
} from '../../projects/supervisor/src/app/features/simulador/centralita.core.mjs';

const COLA = { tamano: 50, porAgente: false, esperaMaxima: 120, nivelDeServicio: 20 };
const COLAS = { phone: COLA, chat: { ...COLA, esperaMaxima: 0 }, email: { ...COLA, esperaMaxima: 0 } };
const CATALOGOS = { intenciones: [64, 51, 38, 27, 19, 11, 6], tipificaciones: [5, 4, 3, 2, 2, 1] };

const grupo = (id, extra = {}) => ({
  id,
  nombre: `Grupo ${id}`,
  prioridad: 'Alta',
  canales: ['phone', 'chat', 'whatsapp'],
  colas: COLAS,
  horarioDe: { chat: null, whatsapp: null },
  ...extra,
});

/** Tres grupos, ocho agentes (cinco disponibles), todos en todos los grupos por las tres familias. */
function mundo({ disponibles = 5, grupos = [grupo(1), grupo(2, { horarioDe: { chat: 9, whatsapp: 9 } }), grupo(3, { prioridad: 'Baja', canales: ['phone'] })] } = {}) {
  const agentes = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, disponible: i < disponibles, conectado: i < 7 }));
  const enlaces = agentes.flatMap((a) => grupos.map((g) => ({ agenteId: a.id, grupoId: g.id, familias: ['phone', 'chat', 'email'], activo: true })));
  return { grupos, agentes, enlaces };
}

/** El horario 9 atiende de 9:00 a 18:00; los demás, siempre. */
const DE_9_A_18 = (grupoId, canal, segundo, m) => {
  const g = m.grupos.find((x) => x.id === grupoId);
  const id = g?.horarioDe[canal];
  if (id !== 9) return 'abierto';
  return segundo >= 9 * 3600 && segundo < 18 * 3600 ? 'abierto' : 'fuera_de_horario';
};

const dia = (hasta, versiones = [{ desde: 0, mundo: mundo() }], extra = {}) =>
  simularDia({ semilla: 11, dia: '2026-12-14', diaDeLaSemana: 0, versiones, hasta, horario: DE_9_A_18, catalogos: CATALOGOS, ...extra });

const H = (h, m = 0) => h * 3600 + m * 60;

test('con la misma semilla, el mismo día sale igual', () => {
  const a = dia(H(13));
  const b = dia(H(13));
  assert.deepEqual(resumen(a), resumen(b));
  assert.deepEqual(a.contactos.map((c) => c.id), b.contactos.map((c) => c.id));
  assert.ok(a.contactos.length > 50, `un lunes a la una lleva más de 50 contactos (lleva ${a.contactos.length})`);
});

test('las llegadas no dependen de la configuración, y el domingo llega mucho menos que el lunes', () => {
  const g = grupo(1);
  const lunes = llegadasDe({ semilla: 11, dia: '2026-12-14', diaDeLaSemana: 0, grupo: g, canal: 'phone', catalogos: CATALOGOS });
  const domingo = llegadasDe({ semilla: 11, dia: '2026-12-20', diaDeLaSemana: 6, grupo: g, canal: 'phone', catalogos: CATALOGOS });
  assert.ok(domingo.length * 2.5 < lunes.length, `domingo ${domingo.length}, lunes ${lunes.length}`);
  const nocturnas = lunes.filter((c) => c.llegada < H(7)).length;
  assert.ok(nocturnas * 10 < lunes.length, 'de madrugada llega casi nada');
});

test('fuera de horario, Web Chat y WhatsApp no entran en la cola; el teléfono del mismo grupo sí', () => {
  const foto = dia(H(20));
  const tarde = foto.contactos.filter((c) => c.grupoId === 2 && c.llegada >= H(18));
  const chats = tarde.filter((c) => c.canal !== 'phone');
  const llamadas = tarde.filter((c) => c.canal === 'phone');
  assert.ok(chats.length > 0 && llamadas.length > 0, 'hay chats y llamadas después de las 18:00');
  assert.ok(chats.every((c) => c.estado === 'fuera_de_horario' && c.agenteId === null));
  assert.ok(llamadas.every((c) => c.estado !== 'fuera_de_horario'));
  // El grupo 1 no tiene horario: ni un chat suyo se queda fuera.
  assert.ok(foto.contactos.some((c) => c.grupoId === 1 && c.canal !== 'phone'));
  assert.equal(resumen(foto, { grupos: [1] }).fueraDeHorario, 0);
  assert.equal(resumen(foto, { grupos: [2], canales: ['chat', 'whatsapp'] }).fueraDeHorario, foto.contactos.filter((c) => c.grupoId === 2 && c.canal !== 'phone' && c.estado === 'fuera_de_horario').length);
});

test('un cambio manda desde su hora: lo de antes no se reescribe', () => {
  const sinAgentes = mundo({ disponibles: 0 });
  const antes = dia(H(17));
  const conCambio = dia(H(17), [
    { desde: 0, mundo: mundo() },
    { desde: H(15), mundo: sinAgentes },
  ]);
  const hasta15 = (foto) => foto.contactos.filter((c) => c.fin !== null && c.fin < H(15)).map((c) => `${c.id}:${c.estado}`);
  assert.deepEqual(hasta15(conCambio), hasta15(antes));
  const despues = conCambio.contactos.filter((c) => c.llegada > H(15, 10));
  assert.ok(despues.length > 0);
  assert.ok(despues.every((c) => c.inicio === null), 'desde las 15:00 nadie coge nada');
});

test('sin agentes disponibles no se atiende nada y todo lo que entra se pierde o espera', () => {
  const foto = dia(H(12), [{ desde: 0, mundo: mundo({ disponibles: 0 }) }]);
  const r = resumen(foto);
  assert.equal(r.atendidas, 0);
  assert.equal(r.enCurso, 0);
  assert.ok(r.abandonadas + r.desbordadas > 0);
});

test('las cuentas cuadran: lo llegado es lo que espera, lo que está en curso, lo atendido y lo no atendido', () => {
  const foto = dia(H(16, 30));
  for (const filtro of [{}, { grupos: [2] }, { canales: ['chat', 'whatsapp'] }, { direccion: 'out' }]) {
    const r = resumen(foto, filtro);
    assert.equal(r.total, r.enEspera + r.enCurso + r.atendidas + r.noAtendidas, JSON.stringify(filtro));
    assert.equal(r.noAtendidas, r.abandonadas + r.desbordadas + r.colgadas + r.fueraDeHorario);
  }
  assert.equal(enVivo(foto, {}, 'esperando').length, resumen(foto).enEspera);
  assert.equal(enVivo(foto, {}, 'en_curso').length, resumen(foto).enCurso);
});

test('un agente lleva una llamada a la vez, o hasta dos chats', () => {
  const foto = dia(H(14));
  for (let t = H(8); t <= H(14); t += 120) {
    const porAgente = new Map();
    for (const c of foto.contactos) if (estadoEn(c, t) === 'en_curso') porAgente.set(c.agenteId, [...(porAgente.get(c.agenteId) ?? []), c.canal]);
    for (const [agente, canales] of porAgente) {
      const llamadas = canales.filter((c) => c === 'phone' || c === 'email').length;
      if (llamadas) assert.equal(canales.length, 1, `agente ${agente} a las ${t}: ${canales}`);
      else assert.ok(canales.length <= CHATS_A_LA_VEZ, `agente ${agente} a las ${t}: ${canales}`);
    }
  }
});

test('las cifras de los agentes salen de sus conversaciones', () => {
  const foto = dia(H(13));
  const atendidas = [1, 2, 3, 4, 5].reduce((n, id) => n + delAgente(foto, id).atendidas, 0);
  assert.equal(atendidas, resumen(foto).atendidas);
  assert.equal(delAgente(foto, 8).conversaciones, 0, 'un agente no disponible no recibe nada');
  const porChat = delAgente(foto, 1, { canales: ['chat', 'whatsapp'] });
  assert.ok(porChat.atendidas <= delAgente(foto, 1).atendidas);
});

test('series, pico y recuentos leen el mismo día', () => {
  const foto = dia(H(12));
  const enCurso = serie(foto, {}, 'enCurso', 12, 300);
  assert.equal(enCurso.length, 12);
  assert.equal(enCurso[11], resumen(foto).enCurso);
  assert.ok(pico(foto, {}) >= Math.max(...enCurso));
  const intenciones = recuento(foto, {}, 'intencion', CATALOGOS.intenciones.length);
  assert.ok(intenciones[0] > intenciones[6], 'la intención más pesada sale más');
  const tipificaciones = recuento(foto, {}, 'tipificacion', CATALOGOS.tipificaciones.length);
  assert.equal(tipificaciones.reduce((a, b) => a + b, 0), resumen(foto).atendidas, 'se tipifica lo atendido');
});

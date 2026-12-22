// HORA PUNTA · las reglas del turno, sin navegador. El día lo simula el motor de la centralita del Supervisor
// (`centralita.core.mjs`, DD-283): aquí solo están el lunes que se juega, las decisiones y cómo se puntúan.
//
// Todo sale de una lista de decisiones con su hora. Con la misma lista, el mismo turno: así, al acabar, se puede volver a
// jugar sin una de ellas y saber cuánto valió. Lo prueba `scripts/__tests__/hora-punta.test.mjs`.

const H = (h, m = 0) => h * 3600 + m * 60;

export const INICIO = H(10);
export const FINAL = H(12);
/** Se cuenta como atendida a tiempo la que espera esto o menos, en segundos: el 80/20 de siempre. */
export const A_TIEMPO = 20;
/** El lunes de todos: de sesenta probados, en el que más se nota decidir bien. Sin tocar nada, 44 %; anticipándose, 70 %. */
export const LUNES = 45;
export const COLAS_POSIBLES = [2, 4, 8, 16];
const COLA_INICIAL = 8;

export const GRUPOS = [
  { id: 1, nombre: 'Ventas', volumen: 180 },
  { id: 2, nombre: 'Soporte', volumen: 190 },
  { id: 3, nombre: 'Facturación', volumen: 140 },
];

/** Cada agente sabe atender dos grupos. `grupo` es donde empieza el lunes. */
export const AGENTES = [
  { id: 1, nombre: 'Ana', sabe: [1, 2], grupo: 1 },
  { id: 2, nombre: 'Bruno', sabe: [1, 3], grupo: 1 },
  { id: 3, nombre: 'Carla', sabe: [1, 2], grupo: 1 },
  { id: 4, nombre: 'Diego', sabe: [1, 3], grupo: 1 },
  { id: 5, nombre: 'Elena', sabe: [1, 2], grupo: 2 },
  { id: 6, nombre: 'Fran', sabe: [2, 3], grupo: 2 },
  { id: 7, nombre: 'Gema', sabe: [1, 2], grupo: 2 },
  { id: 8, nombre: 'Hugo', sabe: [2, 3], grupo: 2 },
  { id: 9, nombre: 'Inés', sabe: [1, 3], grupo: 3 },
  { id: 10, nombre: 'Julia', sabe: [2, 3], grupo: 3 },
  { id: 11, nombre: 'Kike', sabe: [1, 3], grupo: 3 },
  { id: 12, nombre: 'Luis', sabe: [2, 3], grupo: 3 },
];

/** Lo que trae el lunes. `aviso` es cuándo se sabe; un pico suma llamadas a un grupo y un descanso quita agentes. */
export const SUCESOS = [
  { id: 'campana', tipo: 'pico', grupo: 1, volumen: 1200, aviso: H(10, 5), desde: H(10, 12), hasta: H(10, 37), titulo: 'Sale la campaña de Ventas', texto: 'A las 10:12 empezarán a llamar por la oferta.' },
  { id: 'caida', tipo: 'pico', grupo: 2, volumen: 1400, aviso: H(10, 44), desde: H(10, 49), hasta: H(11, 11), titulo: 'Se ha caído el servicio', texto: 'Soporte se va a llenar a partir de las 10:49.' },
  { id: 'descanso', tipo: 'descanso', agentes: [2, 6], aviso: H(11, 18), desde: H(11, 24), hasta: H(11, 46), titulo: 'Bruno y Fran salen a descansar', texto: 'Salen a las 11:24 y vuelven a las 11:46.' },
  { id: 'recibos', tipo: 'pico', grupo: 3, volumen: 1200, aviso: H(11, 30), desde: H(11, 36), hasta: H(11, 56), titulo: 'Se han cobrado los recibos', texto: 'A las 11:36 preguntarán a Facturación.' },
];

/** Las llamadas de un pico entran por un grupo aparte con los mismos agentes: así solo existen mientras dura. */
const PICO = 100;
export const gruposDe = (id) => [id, ...SUCESOS.filter((s) => s.tipo === 'pico' && s.grupo === id).map((s) => PICO * (SUCESOS.indexOf(s) + 1) + id)];

const cola = (tamano) => ({ tamano, porAgente: false, esperaMaxima: 0, nivelDeServicio: A_TIEMPO });

/** La configuración a una hora: lo que se ha decidido hasta entonces y lo que esté pasando. */
export function estadoDelTurno(decisiones, t) {
  const donde = new Map(AGENTES.map((a) => [a.id, a.grupo]));
  const colas = new Map(GRUPOS.map((g) => [g.id, COLA_INICIAL]));
  for (const d of decisiones) {
    if (d.t > t) continue;
    if (d.tipo === 'mover') donde.set(d.agente, d.grupo);
    else colas.set(d.grupo, d.tamano);
  }
  const enCurso = SUCESOS.filter((s) => s.desde <= t && t < s.hasta);
  const descansan = new Set(enCurso.flatMap((s) => s.agentes ?? []));
  return { donde, colas, enCurso, descansan };
}

function mundoEn(decisiones, t) {
  const { donde, colas, enCurso, descansan } = estadoDelTurno(decisiones, t);
  const grupo = (id, g, volumen) => {
    const q = cola(colas.get(g.id));
    return { id, nombre: g.nombre, prioridad: 'Alta', volumen, canales: ['phone'], colas: { phone: q, chat: q, email: q }, horarioDe: { chat: null, whatsapp: null } };
  };
  const grupos = GRUPOS.map((g) => grupo(g.id, g, g.volumen));
  for (const s of enCurso) if (s.tipo === 'pico') grupos.push(grupo(PICO * (SUCESOS.indexOf(s) + 1) + s.grupo, GRUPOS.find((g) => g.id === s.grupo), s.volumen));
  return {
    grupos,
    agentes: AGENTES.map((a) => ({ id: a.id, disponible: !descansan.has(a.id), conectado: true })),
    enlaces: AGENTES.flatMap((a) => grupos.filter((g) => g.id % PICO === donde.get(a.id)).map((g) => ({ agenteId: a.id, grupoId: g.id, familias: ['phone'], activo: true }))),
  };
}

const delTurno = (c) => c.llegada >= INICIO && c.direccion === 'in';

/** Un turno sobre el motor de la centralita. `semilla` decide qué llamadas llegan. */
export function crearTurno(motor, semilla = LUNES) {
  const simular = (decisiones, t) => {
    const cortes = new Set([0, ...decisiones.map((d) => d.t), ...SUCESOS.flatMap((s) => [s.desde, s.hasta])]);
    const versiones = [...cortes].filter((d) => d <= t).sort((a, b) => a - b).map((desde) => ({ desde, mundo: mundoEn(decisiones, desde) }));
    return motor.simularDia({ semilla, dia: '2027-01-11', diaDeLaSemana: 0, versiones, hasta: t, horario: () => 'abierto', catalogos: { intenciones: [1], tipificaciones: [1] } });
  };
  const cifras = (foto, grupo) => motor.resumen(foto, { donde: delTurno, ...(grupo ? { grupos: gruposDe(grupo) } : {}) }, foto.hasta, () => A_TIEMPO);
  /** Las que se fueron sin respuesta: se cansaron o no cabían en la cola. */
  const perdidas = (r) => r.abandonadas + r.desbordadas + r.colgadas;
  const nota = (decisiones) => cifras(simular(decisiones, FINAL)).nivelDeServicio ?? 0;

  /** Al acabar: la nota, la que habría salido sin tocar nada, y la decisión que más sumó y la que más restó. */
  const balance = (decisiones) => {
    const r = cifras(simular(decisiones, FINAL));
    const total = r.nivelDeServicio ?? 0;
    const valor = decisiones.map((d, i) => ({ decision: d, puntos: total - nota(decisiones.filter((_, j) => j !== i)) }));
    valor.sort((a, b) => b.puntos - a.puntos);
    const mejor = valor[0]?.puntos > 0 ? valor[0] : null;
    const peor = valor.at(-1)?.puntos < 0 ? valor.at(-1) : null;
    return { nota: total, sinTocar: nota([]), atendidas: r.atendidas + r.enCurso, perdidas: perdidas(r), espera: r.espera, mejor, peor };
  };
  /** Lo que mueve la ola: cuántas esperan y cuántas se han perdido en los últimos cuatro minutos. */
  const marea = (foto) => {
    const esperando = cifras(foto).enEspera;
    const idas = foto.contactos.filter((c) => delTurno(c) && ['abandonada', 'desbordada', 'colgada'].includes(c.estado) && c.fin > foto.hasta - 240).length;
    return { esperando, idas };
  };
  /** Cómo fue un pico: qué parte de lo que le llegó a su grupo mientras duró se atendió a tiempo. */
  const delPico = (foto, suceso) =>
    motor.resumen(foto, { grupos: gruposDe(suceso.grupo), donde: (c) => c.llegada >= suceso.desde && c.llegada < suceso.hasta }, foto.hasta, () => A_TIEMPO).nivelDeServicio;
  return { simular, cifras, perdidas, nota, balance, marea, delPico };
}

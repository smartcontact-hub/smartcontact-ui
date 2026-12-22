// SIMULADOR DE CENTRALITA (DD-283): un único mundo debajo del Supervisor. Las pantallas de configuración lo escriben
// (grupos, agentes, sus enlaces, horarios y festivos) y las de operación lo leen (Dashboard, Conversaciones).
//
// Es un simulador de eventos discretos y DETERMINISTA: con la misma semilla, el mismo día y la misma configuración, sale
// lo mismo. Las llegadas de cada grupo y canal se sortean con su propia semilla y no dependen de la configuración, así que
// cambiar un horario o poner a un agente en pausa cambia lo que les pasa a esos contactos, no qué contactos llegan.
//
// Cada pasada recorre el día desde las 0:00 hasta «ahora» (unos cientos de contactos: milisegundos). La configuración es
// una línea de tiempo: un cambio hecho a las 15:00 manda desde las 15:00, y lo de antes de esa hora no se reescribe.
//
// Sin Angular ni navegador: lo prueba `scripts/__tests__/centralita.test.mjs` con node:test.

export const SEGUNDOS_DEL_DIA = 86400;

/** Reparto de las llegadas por hora (lunes a viernes): madrugada casi vacía, picos a media mañana y a media tarde. */
const PESO_POR_HORA = [
  0.2, 0.1, 0.1, 0.1, 0.1, 0.2, 0.4, 1.2, 3.5, 6.5, 8.0, 8.5, 8.0, 6.5, 5.0, 5.5, 6.5, 7.0, 6.0, 4.5, 3.0, 1.8, 0.9, 0.4,
];
const SUMA_DE_PESOS = PESO_POR_HORA.reduce((a, b) => a + b, 0);

/** Cuánto llega cada día de la semana respecto a un laborable (0 = lunes). */
export const FACTOR_DEL_DIA = [1, 1, 1, 1, 0.92, 0.45, 0.2];

/** Contactos de un laborable entero, según la prioridad del grupo. */
export const VOLUMEN_POR_PRIORIDAD = { Máxima: 70, Alta: 55, Media: 40, Baja: 25 };

/** Peso de cada canal en las llegadas de un grupo que lo ofrece. */
const PESO_DEL_CANAL = { phone: 0.56, chat: 0.2, whatsapp: 0.11, email: 0.13 };

/** Duración mediana de una conversación, en segundos, y lo que se aparta (logaritmo). */
const DURACION = { phone: [200, 0.5], chat: [360, 0.45], whatsapp: [420, 0.5], email: [300, 0.6] };
/** Tiempo de después (post-conversando), en segundos. */
const POST = { phone: 35, chat: 20, whatsapp: 20, email: 60 };
/** Paciencia media del cliente esperando, en segundos. El email no se cansa. */
const PACIENCIA = { phone: 140, chat: 420, whatsapp: 900, email: Infinity };
/** Cuántos chats lleva un agente a la vez. Teléfono y email, de uno en uno. */
export const CHATS_A_LA_VEZ = 2;

/** De cada 100 ofrecidas, las que el agente rechaza; y de cada 100 atendidas, las que transfiere. */
const PROB_RECHAZO = 0.04;
const PROB_TRANSFERENCIA = 0.06;
/** Lo que tarda en volver a recibir un agente que rechazó una oferta. */
const PAUSA_TRAS_RECHAZO = 20;
/** Por debajo de esta espera, un cliente que se va no «abandona»: cuelga (sale como desconectado). */
const UMBRAL_COLGADA = 8;

const FAMILIA = { phone: 'phone', chat: 'chat', whatsapp: 'chat', email: 'email' };
const ORDEN_DE_PRIORIDAD = { Máxima: 0, Alta: 1, Media: 2, Baja: 3 };

// ─── Azar con semilla ───

/** Un entero de 32 bits a partir de un texto (FNV-1a). */
export function hash(texto) {
  let h = 2166136261;
  for (const ch of String(texto)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** mulberry32: números de 0 a 1, siempre los mismos para la misma semilla. */
export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Normal estándar (Box-Muller). */
function normal(rnd) {
  const u = Math.max(rnd(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd());
}

/** Llegadas de Poisson con media `lambda` (Knuth: `lambda` es pequeña, de un minuto). */
function poisson(rnd, lambda) {
  const l = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rnd();
  } while (p > l);
  return k - 1;
}

function elegirConPeso(rnd, pesos) {
  const total = pesos.reduce((a, b) => a + b, 0);
  if (!total) return -1;
  let x = rnd() * total;
  for (let i = 0; i < pesos.length; i++) {
    x -= pesos[i];
    if (x < 0) return i;
  }
  return pesos.length - 1;
}

/** El peso de un minuto del día, interpolado entre horas para que la curva no vaya a escalones. */
function pesoDelMinuto(minuto) {
  const h = Math.floor(minuto / 60);
  const f = (minuto % 60) / 60;
  return PESO_POR_HORA[h] * (1 - f) + PESO_POR_HORA[(h + 1) % 24] * f;
}

/** Si el grupo es de llamadas salientes: casi todo lo que mueve sale de él. */
export const esDeSalida = (nombre) => /outbound|campa|telemarketing|saliente/i.test(nombre);

// ─── Llegadas ───

/**
 * Las llegadas de un grupo por un canal en un día: no dependen de la configuración, solo de la semilla, el día, el grupo,
 * el canal y el volumen. Cada una trae ya lo que le pasará si alguien la atiende (duración, paciencia, intención…).
 */
export function llegadasDe({ semilla, dia, diaDeLaSemana, grupo, canal, catalogos }) {
  const rnd = azar(hash(`${semilla}|${dia}|${grupo.id}|${canal}`));
  const canales = grupo.canales.filter((c) => c in PESO_DEL_CANAL);
  const pesoTotal = canales.reduce((a, c) => a + PESO_DEL_CANAL[c], 0);
  if (!pesoTotal || !canales.includes(canal)) return [];
  const delDia = (grupo.volumen ?? VOLUMEN_POR_PRIORIDAD[grupo.prioridad] ?? 30) * FACTOR_DEL_DIA[diaDeLaSemana] * (PESO_DEL_CANAL[canal] / pesoTotal);
  const salida = canal === 'phone' && esDeSalida(grupo.nombre) ? 0.85 : canal === 'phone' ? 0.04 : 0;
  const [mediana, desvio] = DURACION[canal];
  const llegadas = [];
  for (let minuto = 0; minuto < 1440; minuto++) {
    // El email llega a cualquier hora: la mitad de su curva es plana.
    const peso = canal === 'email' ? 0.5 * pesoDelMinuto(minuto) + 0.5 * (SUMA_DE_PESOS / 24) : pesoDelMinuto(minuto);
    const n = poisson(rnd, (delDia * peso) / (SUMA_DE_PESOS * 60));
    for (let k = 0; k < n; k++) {
      const segundo = minuto * 60 + Math.floor(rnd() * 60);
      const direccion = rnd() < salida ? 'out' : 'in';
      llegadas.push({
        id: `${canal.slice(0, 2).toUpperCase()}${grupo.id}-${dia.replaceAll('-', '').slice(2)}-${segundo}-${k}`,
        cliente: `#${10000 + Math.floor(rnd() * 90000)}`,
        grupoId: grupo.id,
        canal,
        direccion,
        llegada: segundo,
        duracion: Math.max(20, Math.round(mediana * Math.exp(desvio * normal(rnd)))),
        post: Math.round(POST[canal] * (0.6 + rnd() * 0.8)),
        paciencia: direccion === 'out' ? Infinity : PACIENCIA[canal] === Infinity ? Infinity : -PACIENCIA[canal] * Math.log(Math.max(rnd(), 1e-6)),
        rechazo: rnd(),
        transferida: rnd() < PROB_TRANSFERENCIA,
        intencion: canal === 'email' ? -1 : elegirConPeso(rnd, catalogos.intenciones),
        tipificacion: elegirConPeso(rnd, catalogos.tipificaciones),
      });
    }
  }
  return llegadas;
}

// ─── Cola de eventos ───

class Montículo {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(e) {
    const a = this.a;
    a.push(e);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (antes(a[p], a[i])) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && antes(a[l], a[m])) m = l;
        if (r < a.length && antes(a[r], a[m])) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/** Orden de los eventos: por tiempo, y a la misma hora, primero los que liberan (así una llegada encuentra al agente libre). */
const ORDEN_DE_TIPO = { config: 0, fin: 1, libre: 2, llegada: 3, paciencia: 4, tope: 5 };
const antes = (x, y) => (x.t - y.t || ORDEN_DE_TIPO[x.tipo] - ORDEN_DE_TIPO[y.tipo] || x.n - y.n) < 0;

// ─── El día ───

/**
 * Simula un día hasta `hasta` (segundos desde las 0:00).
 *
 * `versiones`: la configuración en el tiempo, `[{ desde, mundo }]` ordenada por `desde` (segundos). La primera empieza
 * en 0. Un `mundo` es `{ grupos, agentes, enlaces }`:
 *   grupos   `{ id, nombre, prioridad, canales, colas: { phone, chat, email }, horarioDe: { chat, whatsapp } }`
 *            cada cola `{ tamano, porAgente, esperaMaxima, nivelDeServicio }` (segundos)
 *   agentes  `{ id, disponible, conectado }`: solo un agente disponible recibe
 *   enlaces  `{ agenteId, grupoId, familias, activo }`: por qué familias atiende en ese grupo
 *
 * `horario(grupoId, canal, segundo, mundo)` dice si ese canal del grupo atiende a esa hora: `'abierto'`,
 * `'fuera_de_horario'` o `'dia_no_laborable'`. Lo da quien llama (el Supervisor lo saca de Horarios y Festivos).
 */
export function simularDia({ semilla, dia, diaDeLaSemana, versiones, hasta, horario, catalogos }) {
  const ultimo = versiones[versiones.length - 1].mundo;
  // Las llegadas salen de todos los grupos que hayan existido hoy; si a esa hora el grupo o el canal ya no está, no llega.
  const grupos = new Map();
  for (const { mundo } of versiones) for (const g of mundo.grupos) grupos.set(g.id, g);
  const eventos = new Montículo();
  let n = 0;
  const contactos = [];
  for (const g of grupos.values()) {
    for (const canal of g.canales) {
      for (const c of llegadasDe({ semilla, dia, diaDeLaSemana, grupo: g, canal, catalogos })) {
        if (c.llegada > hasta) continue;
        const contacto = { ...c, estado: 'pendiente', inicio: null, fin: null, agenteId: null, rechazadaPor: [] };
        contactos.push(contacto);
        eventos.push({ t: c.llegada, tipo: 'llegada', contacto, n: n++ });
      }
    }
  }
  versiones.forEach((v, i) => i > 0 && v.desde <= hasta && eventos.push({ t: v.desde, tipo: 'config', mundo: v.mundo, n: n++ }));

  let mundo = versiones[0].mundo;
  let indices = indexar(mundo);
  const agentes = new Map(); // id → { activos: [], postHasta, pausaHasta, ofrecidas, atendidas, rechazadas, transferidas, hablado }
  const agente = (id) => {
    let a = agentes.get(id);
    if (!a) agentes.set(id, (a = { id, activos: [], postHasta: 0, ofrecidas: 0, atendidas: 0, rechazadas: 0, transferidas: 0, hablado: 0 }));
    return a;
  };
  const cola = [];

  const puedeCoger = (a, canal, t) => {
    if (t < a.postHasta) return false;
    if (FAMILIA[canal] === 'chat') return a.activos.every((c) => FAMILIA[c.canal] === 'chat') && a.activos.length < CHATS_A_LA_VEZ;
    return a.activos.length === 0;
  };

  const repartir = (t) => {
    // Primero la prioridad del grupo, luego quien lleva más esperando.
    cola.sort((x, y) => (indices.prioridad.get(x.grupoId) ?? 9) - (indices.prioridad.get(y.grupoId) ?? 9) || x.llegada - y.llegada || (x.id < y.id ? -1 : 1));
    for (let i = 0; i < cola.length; i++) {
      const c = cola[i];
      const candidatos = (indices.atienden.get(`${c.grupoId}|${FAMILIA[c.canal]}`) ?? [])
        .map(agente)
        .filter((a) => puedeCoger(a, c.canal, t));
      if (!candidatos.length) continue;
      // Balanceada: el que menos conversaciones lleva hoy.
      candidatos.sort((x, y) => x.ofrecidas - y.ofrecidas || x.id - y.id);
      const a = candidatos[0];
      a.ofrecidas++;
      if (c.rechazo < PROB_RECHAZO && !c.rechazadaPor.length) {
        // Rechaza la primera oferta: vuelve a la cola, y el agente tarda un poco en volver a recibir.
        a.rechazadas++;
        c.rechazadaPor.push(a.id);
        a.postHasta = t + PAUSA_TRAS_RECHAZO;
        eventos.push({ t: a.postHasta, tipo: 'libre', n: n++ });
        continue;
      }
      cola.splice(i--, 1);
      c.estado = 'en_curso';
      c.inicio = t;
      c.agenteId = a.id;
      a.activos.push(c);
      eventos.push({ t: t + c.duracion, tipo: 'fin', contacto: c, n: n++ });
    }
  };

  const salir = (c, t, estado) => {
    const i = cola.indexOf(c);
    if (i === -1) return;
    cola.splice(i, 1);
    c.estado = estado;
    c.fin = t;
  };

  while (eventos.size) {
    const e = eventos.pop();
    if (e.t > hasta) break;
    const t = e.t;
    switch (e.tipo) {
      case 'config':
        mundo = e.mundo;
        indices = indexar(mundo);
        break;
      case 'llegada': {
        const c = e.contacto;
        const g = indices.grupos.get(c.grupoId);
        if (!g || !g.canales.includes(c.canal)) {
          c.estado = 'sin_canal';
          c.fin = t;
          break;
        }
        const abierto = c.canal === 'chat' || c.canal === 'whatsapp' ? horario(c.grupoId, c.canal, t, mundo) : 'abierto';
        if (abierto !== 'abierto') {
          c.estado = 'fuera_de_horario';
          c.motivo = abierto;
          c.fin = t;
          break;
        }
        const q = g.colas[FAMILIA[c.canal]];
        const conectados = (indices.atienden.get(`${c.grupoId}|${FAMILIA[c.canal]}`) ?? []).length;
        const tope = q.porAgente ? Math.max(1, Math.floor(q.tamano * conectados)) : q.tamano;
        if (cola.filter((x) => x.grupoId === c.grupoId && FAMILIA[x.canal] === FAMILIA[c.canal]).length >= tope) {
          c.estado = 'desbordada';
          c.motivo = 'cola_llena';
          c.fin = t;
          break;
        }
        c.estado = 'esperando';
        cola.push(c);
        if (Number.isFinite(c.paciencia)) eventos.push({ t: t + Math.round(c.paciencia), tipo: 'paciencia', contacto: c, n: n++ });
        if (c.direccion === 'in' && c.canal === 'phone' && q.esperaMaxima > 0) eventos.push({ t: t + q.esperaMaxima, tipo: 'tope', contacto: c, n: n++ });
        break;
      }
      case 'paciencia': {
        const c = e.contacto;
        if (c.estado === 'esperando') salir(c, t, t - c.llegada < UMBRAL_COLGADA ? 'colgada' : 'abandonada');
        break;
      }
      case 'tope': {
        const c = e.contacto;
        if (c.estado === 'esperando') {
          salir(c, t, 'desbordada');
          c.motivo = 'espera_maxima';
        }
        break;
      }
      case 'fin': {
        const c = e.contacto;
        const a = agente(c.agenteId);
        a.activos = a.activos.filter((x) => x !== c);
        a.atendidas++;
        a.hablado += c.duracion;
        if (c.transferida) a.transferidas++;
        c.estado = 'atendida';
        c.fin = t;
        a.postHasta = Math.max(a.postHasta, t + c.post);
        eventos.push({ t: a.postHasta, tipo: 'libre', n: n++ });
        break;
      }
      case 'libre':
        break;
    }
    repartir(t);
  }

  return { dia, hasta, contactos: contactos.filter((c) => c.estado !== 'pendiente' && c.estado !== 'sin_canal'), agentes, mundo: ultimo };
}

/** Quién atiende cada grupo por cada familia: agentes disponibles con un enlace activo que la incluye. */
function indexar(mundo) {
  const disponibles = new Set(mundo.agentes.filter((a) => a.disponible).map((a) => a.id));
  const atienden = new Map();
  for (const e of mundo.enlaces) {
    if (!e.activo || !disponibles.has(e.agenteId)) continue;
    for (const f of e.familias) {
      const k = `${e.grupoId}|${f}`;
      const lista = atienden.get(k) ?? [];
      lista.push(e.agenteId);
      atienden.set(k, lista);
    }
  }
  return {
    atienden,
    grupos: new Map(mundo.grupos.map((g) => [g.id, g])),
    prioridad: new Map(mundo.grupos.map((g) => [g.id, ORDEN_DE_PRIORIDAD[g.prioridad] ?? 2])),
  };
}

// ─── Lo que se lee ───

/** El filtro de una lectura: grupos y canales (vacío = todos), dirección (`all`, `in`, `out`) y, si hace falta, `donde`. */
function casa(c, filtro) {
  if (filtro.grupos && !filtro.grupos.includes(c.grupoId)) return false;
  if (filtro.canales && !filtro.canales.includes(c.canal)) return false;
  if (filtro.direccion && filtro.direccion !== 'all' && c.direccion !== filtro.direccion) return false;
  if (filtro.agentes && !filtro.agentes.includes(c.agenteId)) return false;
  if (filtro.donde && !filtro.donde(c)) return false;
  return true;
}

/** Qué estaba pasando con un contacto en el segundo `t` del día. */
export function estadoEn(c, t) {
  if (c.llegada > t) return null;
  if (c.inicio !== null && c.inicio <= t) return c.fin === null || c.fin > t ? 'en_curso' : c.estado;
  if (c.fin !== null && c.fin <= t) return c.estado;
  return 'esperando';
}

/**
 * Las cifras de un trozo del mundo en un segundo del día (por defecto, el último simulado). Lo de hoy cuenta lo llegado
 * hasta ese segundo; los tiempos son medias en segundos, y los niveles, porcentajes (`null` sin contactos que medir).
 */
export function resumen(foto, filtro = {}, t = foto.hasta, nivelDeServicio = () => 20) {
  let enEspera = 0, enCurso = 0, total = 0, atendidas = 0, abandonadas = 0, desbordadas = 0, colgadas = 0, fueraDeHorario = 0;
  let hablado = 0, post = 0, espera = 0, esperaAbandono = 0, dentroDeNivel = 0;
  for (const c of foto.contactos) {
    if (!casa(c, filtro)) continue;
    const e = estadoEn(c, t);
    if (!e) continue;
    total++;
    if (e === 'esperando') enEspera++;
    else if (e === 'en_curso') enCurso++;
    else if (e === 'atendida') {
      atendidas++;
      hablado += c.duracion;
      post += c.post;
    } else if (e === 'abandonada') {
      abandonadas++;
      esperaAbandono += c.fin - c.llegada;
    } else if (e === 'desbordada') desbordadas++;
    else if (e === 'colgada') colgadas++;
    else if (e === 'fuera_de_horario') fueraDeHorario++;
    if (c.inicio !== null && c.inicio <= t) {
      espera += c.inicio - c.llegada;
      if (c.inicio - c.llegada <= nivelDeServicio(c.grupoId, c.canal)) dentroDeNivel++;
    }
  }
  const cogidas = atendidas + enCurso;
  const medibles = cogidas + abandonadas + desbordadas;
  return {
    enEspera,
    enCurso,
    total,
    atendidas,
    noAtendidas: abandonadas + desbordadas + colgadas + fueraDeHorario,
    abandonadas,
    desbordadas,
    colgadas,
    fueraDeHorario,
    hablado: atendidas ? Math.round(hablado / atendidas) : 0,
    post: atendidas ? Math.round(post / atendidas) : 0,
    espera: cogidas ? Math.round(espera / cogidas) : 0,
    esperaAbandono: abandonadas ? Math.round(esperaAbandono / abandonadas) : 0,
    nivelDeServicio: medibles ? Math.round((dentroDeNivel / medibles) * 100) : null,
    nivelDeAtencion: medibles ? Math.round((cogidas / medibles) * 100) : null,
  };
}

/** `puntos` lecturas de una cifra de `resumen`, cada `paso` segundos, acabando en el último segundo simulado. */
export function serie(foto, filtro, clave, puntos = 12, paso = 300) {
  return Array.from({ length: puntos }, (_, i) => {
    const t = foto.hasta - (puntos - 1 - i) * paso;
    return t < 0 ? 0 : resumen(foto, filtro, t)[clave];
  });
}

/** El pico de conversaciones a la vez en lo que va de día (cada cinco minutos). */
export function pico(foto, filtro) {
  let max = 0;
  for (let t = 0; t <= foto.hasta; t += 300) max = Math.max(max, resumen(foto, filtro, t).enCurso);
  return max;
}

/** Las cifras de un agente hoy: ofrecidas, atendidas, rechazadas, transferidas y tiempo medio, por los canales dados. */
export function delAgente(foto, agenteId, filtro = {}) {
  const a = foto.agentes.get(agenteId);
  if (!filtro.canales && (!filtro.direccion || filtro.direccion === 'all')) {
    return a
      ? { conversaciones: a.ofrecidas, atendidas: a.atendidas, rechazadas: a.rechazadas, transferidas: a.transferidas, media: a.atendidas ? Math.round(a.hablado / a.atendidas) : 0, activos: a.activos.length }
      : { conversaciones: 0, atendidas: 0, rechazadas: 0, transferidas: 0, media: 0, activos: 0 };
  }
  // Por canal: se cuenta sobre sus contactos (las rechazadas no tienen canal en el agente, se reparten igual).
  let atendidas = 0, hablado = 0, transferidas = 0, rechazadas = 0, activos = 0;
  for (const c of foto.contactos) {
    if (!casa(c, { ...filtro, grupos: undefined })) continue;
    if (c.rechazadaPor.includes(agenteId)) rechazadas++;
    if (c.agenteId !== agenteId) continue;
    if (c.estado === 'atendida') {
      atendidas++;
      hablado += c.duracion;
      if (c.transferida) transferidas++;
    } else if (c.estado === 'en_curso') activos++;
  }
  return { conversaciones: atendidas + activos + rechazadas, atendidas, rechazadas, transferidas, media: atendidas ? Math.round(hablado / atendidas) : 0, activos };
}

/** Cuántos contactos de hoy tuvieron cada intención o tipificación (por su índice en el catálogo). */
export function recuento(foto, filtro, campo, n) {
  const cuenta = Array.from({ length: n }, () => 0);
  for (const c of foto.contactos) {
    if (!casa(c, filtro)) continue;
    if (campo === 'tipificacion' && c.estado !== 'atendida') continue;
    const i = c[campo];
    if (i >= 0 && i < n) cuenta[i]++;
  }
  return cuenta;
}

/** Los contactos que esperan o están en curso ahora, los que más llevan primero. */
export function enVivo(foto, filtro, estado) {
  return foto.contactos
    .filter((c) => casa(c, filtro) && estadoEn(c, foto.hasta) === estado)
    .map((c) => ({ ...c, segundos: foto.hasta - (estado === 'en_curso' ? c.inicio : c.llegada) }))
    .sort((a, b) => b.segundos - a.segundos);
}

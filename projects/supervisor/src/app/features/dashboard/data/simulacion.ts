import { nombreDeCosa } from '@core/services/juego-de-datos';
import {
  type CanalSim,
  delAgente,
  enVivo,
  type FiltroSim,
  type FotoDelDia,
  pico,
  recuento,
  resumen,
  serie,
} from '@features/simulador/centralita.core.mjs';
import { INTENCIONES_DEL_MUNDO, servicioDelContacto, TIPIFICACIONES_DEL_MUNDO } from '@features/simulador/simulador.service';

import type { DashboardMonitor, DashboardWidget, WidgetFilter } from './dashboard.types';
import { DEMO_AGENTS, DEMO_GROUPS } from './demo-entities';
import type { DetailChannel, InProgressRow, WaitingRow } from './detail';

/**
 * EL DASHBOARD LEE DEL MUNDO (DD-283). Con el simulador encendido, las cifras de cada widget no son las guardadas ni
 * un latido al azar: se cuentan sobre las conversaciones del día que simula `SimuladorService`, con los grupos, los
 * agentes, el canal y la dirección del widget. Lo guardado sigue mandando en lo demás (disposición, nombres, filtros).
 *
 * Lo que no sale del mundo se queda como estaba: el estado de los agentes (Administración, DD-139) y las campañas.
 */

export interface LecturaDelMundo {
  readonly foto: FotoDelDia;
  readonly nivelDeServicio: (grupoId: number, canal: CanalSim) => number;
}

const CANALES: Readonly<Record<WidgetFilter['channel'], readonly CanalSim[] | undefined>> = {
  all: undefined,
  calls: ['phone'],
  chats: ['chat', 'whatsapp'],
  emails: ['email'],
};
const DIRECCION = { all: 'all', incoming: 'in', outgoing: 'out' } as const;

const GRUPO_POR_NOMBRE = new Map(DEMO_GROUPS.map(({ id, nombre }) => [nombre, id]));
const AGENTE_POR_NOMBRE = new Map(DEMO_AGENTS.map(({ id, nombre }) => [nombre, id]));
const NOMBRE_DE_GRUPO = new Map(DEMO_GROUPS.map(({ id, nombre }) => [id, nombre]));
const NOMBRE_DE_AGENTE = new Map(DEMO_AGENTS.map(({ id, nombre }) => [id, nombre]));

/** El índice de cada intención y tipificación por el nombre con que la pinta el juego activo. */
const indicePorNombre = (catalogo: readonly (readonly [string, number])[]) => new Map(catalogo.map(([n], i) => [nombreDeCosa(n), i]));
const INTENCION = indicePorNombre(INTENCIONES_DEL_MUNDO);
const TIPIFICACION = indicePorNombre(TIPIFICACIONES_DEL_MUNDO);

/** El filtro del simulador para un widget: su canal y su dirección, y lo que vigila. */
function filtroDe(w: DashboardWidget): FiltroSim {
  const canales = w.filter ? CANALES[w.filter.channel] : undefined;
  const direccion = w.filter ? DIRECCION[w.filter.direction] : 'all';
  const base: FiltroSim = { canales, direccion };
  switch (w.type.split('-')[0]) {
    case 'groups':
      return { ...base, grupos: w.entities.flatMap((n) => GRUPO_POR_NOMBRE.get(n) ?? []) };
    case 'services': {
      const servicios = new Set(w.entities);
      return { ...base, donde: (c) => servicios.has(nombreDeCosa(servicioDelContacto(c))) };
    }
    default:
      return base;
  }
}

const pct = (n: number | null) => n ?? 100;

/** Un widget con sus cifras contadas en el mundo; el que no tiene nada que contar allí, igual. */
export function widgetDelMundo(w: DashboardWidget, m: LecturaDelMundo): DashboardWidget {
  const f = filtroDe(w);
  const { foto } = m;
  const r = () => resumen(foto, f, foto.hasta, m.nivelDeServicio);
  switch (w.kind) {
    case 'kpi-trend': {
      const clave = w.type === 'groups-on-hold' ? 'enEspera' : w.type === 'services-total-conv' ? 'total' : 'enCurso';
      const trend = serie(foto, f, clave, w.trend.length || 12, 300);
      return { ...w, trend, value: trend[trend.length - 1] ?? 0 };
    }
    case 'kpi-simple':
      switch (w.type) {
        case 'services-max-peak':
          return { ...w, value: pico(foto, f) };
        case 'groups-attended':
          return { ...w, value: r().atendidas };
        case 'groups-abandoned':
          return { ...w, value: r().abandonadas };
        case 'groups-service-level':
          return { ...w, value: pct(r().nivelDeServicio) };
        case 'typification': {
          const i = TIPIFICACION.get(w.entities[0] ?? '');
          return i === undefined ? w : { ...w, value: recuento(foto, f, 'tipificacion', TIPIFICACIONES_DEL_MUNDO.length)[i] };
        }
        default:
          return w; // campañas: fuera del mundo
      }
    case 'agents-table':
      return {
        ...w,
        rows: w.rows.map((row) => {
          const id = AGENTE_POR_NOMBRE.get(row.name);
          if (id === undefined) return row;
          const a = delAgente(foto, id, f);
          return { ...row, conversations: a.conversaciones, attended: a.atendidas, rejected: a.rechazadas, transferred: a.transferidas, avgSeconds: a.media };
        }),
      };
    case 'group-panel': {
      const s = r();
      return {
        ...w,
        onHold: s.enEspera,
        inProgress: s.enCurso,
        total: s.total,
        attended: s.atendidas,
        notAttended: s.noAtendidas,
        abandoned: s.abandonadas,
        overflowed: s.desbordadas,
        disconnected: s.colgadas,
        outOfHours: s.fueraDeHorario,
        avgTalkSeconds: s.hablado,
        avgPostSeconds: s.post,
        avgWaitSeconds: s.espera,
        avgAbandonSeconds: s.esperaAbandono,
        serviceLevel: pct(s.nivelDeServicio),
        attentionLevel: pct(s.nivelDeAtencion),
      };
    }
    case 'ranked-list': {
      const intenciones = w.type === 'ai-intents';
      const indices = intenciones ? INTENCION : TIPIFICACION;
      const cuenta = recuento(foto, f, intenciones ? 'intencion' : 'tipificacion', (intenciones ? INTENCIONES_DEL_MUNDO : TIPIFICACIONES_DEL_MUNDO).length);
      return { ...w, items: w.items.map((it) => ({ ...it, total: cuenta[indices.get(it.label) ?? -1] ?? it.total })) };
    }
    default:
      return w;
  }
}

export function monitorDelMundo(monitor: DashboardMonitor, m: LecturaDelMundo): DashboardMonitor {
  return { ...monitor, boxes: monitor.boxes.map((box) => ({ ...box, slots: box.slots.map((w) => (w ? widgetDelMundo(w, m) : w)) })) };
}

const CANAL_DEL_DETALLE: Readonly<Record<CanalSim, DetailChannel>> = { phone: 'calls', chat: 'chats', whatsapp: 'chats', email: 'emails' };

/** Quién espera y quién está atendido ahora, de verdad: las mismas conversaciones que cuentan las cifras. */
export function filasDelMundo(kind: 'waiting' | 'in-progress', w: DashboardWidget, m: LecturaDelMundo): readonly (WaitingRow | InProgressRow)[] {
  const contactos = enVivo(m.foto, filtroDe(w), kind === 'waiting' ? 'esperando' : 'en_curso');
  return contactos.map((c) => ({
    id: c.id,
    customer: c.cliente,
    channel: CANAL_DEL_DETALLE[c.canal],
    queue: NOMBRE_DE_GRUPO.get(c.grupoId) ?? m.foto.mundo.grupos.find((g) => g.id === c.grupoId)?.nombre ?? '',
    seconds: c.segundos,
    ...(kind === 'in-progress' ? { agent: NOMBRE_DE_AGENTE.get(c.agenteId ?? -1) ?? '' } : {}),
  })) as readonly (WaitingRow | InProgressRow)[];
}

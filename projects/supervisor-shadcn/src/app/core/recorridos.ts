import { createLocalStore } from '@core/services/local-store.factory';
import { inject, Injectable } from '@angular/core';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { abiertoEn } from '@features/admin/repositories/state/horarios.core.mjs';

import type { Canal } from './canales';

/**
 * Lo que le pasa a quien llama o escribe, de principio a fin. Son los mismos pasos que ya sabe dar la centralita
 * (locución, horario, opciones por tecla o por frase, captura de datos, cola, transferencia, colgar), con el nombre de
 * lo que vive el cliente.
 */
export type TipoDeNodo = 'mensaje' | 'horario' | 'opciones' | 'pregunta' | 'cola' | 'desvio' | 'fin';
export interface Salida {
  readonly id: string;
  readonly nombre: string;
  readonly tecla?: string;
  readonly frases?: string;
  /** De cada cien que llegan a este paso, cuántos siguen por aquí. */
  readonly peso: number;
  readonly nodo: Nodo | null;
}
export interface Nodo {
  readonly id: string;
  readonly tipo: TipoDeNodo;
  readonly nombre: string;
  readonly texto?: string;
  readonly colaId?: number;
  readonly horarioId?: number;
  readonly telefono?: string;
  readonly datos?: readonly string[];
  readonly salidas: readonly Salida[];
}
export interface Recorrido {
  readonly id: number;
  readonly nombre: string;
  readonly entrada: string;
  readonly canal: Canal;
  readonly activo: boolean;
  /** Los grupos cuyas conversaciones entran por aquí. */
  readonly colas: readonly number[];
  readonly raiz: Nodo;
  /** Creado aquí y todavía sin nadie que haya entrado. */
  readonly nuevo?: boolean;
}

export const TIPOS: Readonly<Record<TipoDeNodo, { nombre: string; corto: string; icono: string; tono: string; ayuda: string }>> = {
  mensaje: { nombre: 'Mensaje', corto: 'Mensaje', icono: 'lucideMegaphone', tono: 'bg-muted text-foreground', ayuda: 'El cliente oye o lee un texto' },
  horario: { nombre: 'Horario', corto: 'Horario', icono: 'lucideCalendarClock', tono: 'bg-warning/20 text-warning-ink', ayuda: 'Cambia el camino según la hora' },
  opciones: { nombre: 'Opciones', corto: 'Opciones', icono: 'lucideGitFork', tono: 'bg-info/15 text-info-ink', ayuda: 'El cliente elige con una tecla o con sus palabras' },
  pregunta: { nombre: 'Pregunta', corto: 'Pregunta', icono: 'lucideMessageSquareQuote', tono: 'bg-info/15 text-info-ink', ayuda: 'Se le pide un dato antes de seguir' },
  cola: { nombre: 'Pasar a un grupo', corto: 'Grupo', icono: 'lucideUsersRound', tono: 'bg-success/15 text-success-ink', ayuda: 'Le atiende una persona del equipo' },
  desvio: { nombre: 'Desviar', corto: 'Desviar', icono: 'lucideForward', tono: 'bg-success/15 text-success-ink', ayuda: 'Se pasa a otro teléfono' },
  fin: { nombre: 'Terminar', corto: 'Terminar', icono: 'lucidePhoneOff', tono: 'bg-muted text-muted-foreground', ayuda: 'Se despide y cuelga' },
};
/** Detrás de estos siempre viene algo; los otros acaban el camino. */
export const TIPOS_QUE_SIGUEN: readonly TipoDeNodo[] = ['mensaje', 'horario', 'opciones', 'pregunta'];
export const TIPOS_QUE_ACABAN: readonly TipoDeNodo[] = ['cola', 'desvio', 'fin'];

let n = 0;
const id = () => `n${++n}`;
const s = (nombre: string, peso: number, nodo: Nodo | null, extra: Partial<Salida> = {}): Salida => ({ id: id(), nombre, peso, nodo, ...extra });
const sigue = (nodo: Nodo | null) => [s('Sigue', 100, nodo)];
const mensaje = (nombre: string, texto: string, nodo: Nodo | null): Nodo => ({ id: id(), tipo: 'mensaje', nombre, texto, salidas: sigue(nodo) });
const horario = (horarioId: number, pesoAbierto: number, abierto: Nodo, cerrado: Nodo | null): Nodo => ({
  id: id(), tipo: 'horario', nombre: '¿Estamos abiertos?', horarioId, salidas: [s('Abierto', pesoAbierto, abierto), s('Cerrado', 100 - pesoAbierto, cerrado)],
});
const opciones = (nombre: string, texto: string, salidas: Salida[]): Nodo => ({ id: id(), tipo: 'opciones', nombre, texto, salidas });
const pregunta = (nombre: string, texto: string, datos: string[], nodo: Nodo): Nodo => ({ id: id(), tipo: 'pregunta', nombre, texto, datos, salidas: sigue(nodo) });
const cola = (colaId: number, texto = ''): Nodo => ({ id: id(), tipo: 'cola', nombre: '', colaId, texto, salidas: [] });
const fin = (nombre: string, texto: string): Nodo => ({ id: id(), tipo: 'fin', nombre, texto, salidas: [] });

const SEMILLA: readonly Recorrido[] = [
  {
    id: 1, nombre: 'Línea principal', entrada: '900 100 200', canal: 'phone', activo: true, colas: [1, 2, 4, 6, 7, 8],
    raiz: mensaje('Bienvenida', 'Hola, gracias por llamar.', horario(1, 88,
      opciones('¿En qué podemos ayudarle?', 'Dígame con sus palabras en qué puedo ayudarle.', [
        s('Facturas y pagos', 24, opciones('Facturas', '¿Quiere un duplicado, o hablar de un cobro?', [
          s('Quiere un duplicado', 41, pregunta('Identificar', 'Dígame su DNI, número a número.', ['DNI'], mensaje('Factura enviada', 'Le acabo de enviar la factura a su correo.', fin('Despedida', 'Gracias. Hasta pronto.'))), { tecla: '1', frases: 'duplicado, copia de la factura' }),
          s('Un cobro', 59, cola(2, 'Le paso con facturación.'), { tecla: '2', frases: 'me han cobrado de más, no entiendo la factura' }),
        ]), { tecla: '1', frases: 'factura, recibo, me han cobrado' }),
        s('Pedidos y envíos', 15, pregunta('Número de pedido', '¿Tiene a mano el número de pedido?', ['Pedido'], cola(8, 'Un momento, le paso con pedidos.')), { tecla: '2', frases: 'mi pedido, no me ha llegado' }),
        s('Averías', 17, cola(3, 'Le paso con soporte.'), { tecla: '3', frases: 'no tengo internet, no funciona' }),
        s('Contratar', 14, cola(4, 'Le paso con ventas.'), { tecla: '4', frases: 'quiero contratar, mejorar mi tarifa' }),
        s('Darse de baja', 7, cola(6, 'Le paso con un compañero.'), { frases: 'darme de baja, cancelar' }),
        s('Otra cosa', 23, cola(1, 'Le paso con una persona.'), { tecla: '0', frases: 'hablar con alguien' }),
      ]),
      mensaje('Estamos cerrados', 'Ahora estamos cerrados. Abrimos de lunes a viernes, de ocho de la mañana a diez de la noche.', fin('Colgar', '')),
    )),
  },
  {
    id: 2, nombre: 'Averías 24 horas', entrada: '900 400 500', canal: 'phone', activo: true, colas: [3],
    raiz: mensaje('Bienvenida', 'Averías, buenos días. Vamos a comprobar su línea.', pregunta('Identificar la línea', '¿Me dice el teléfono de la línea con problemas?', ['Línea'], opciones('¿Hay una avería en su zona?', '', [
      s('Avería conocida', 46, mensaje('Avisar de la avería', 'Hay una avería en su zona. Estará resuelta hoy antes de las ocho.', opciones('¿Algo más?', '¿Quiere hablar con una persona?', [
        s('Sí', 30, cola(3), { tecla: '1', frases: 'sí, con una persona' }),
        s('No', 70, fin('Despedida', 'Le avisamos por SMS cuando esté arreglado.'), { tecla: '2', frases: 'no, gracias' }),
      ]))),
      s('Solo es su línea', 54, cola(3, 'Le paso con un técnico.')),
    ]))),
  },
  {
    id: 3, nombre: 'Citas con el técnico', entrada: '900 200 300', canal: 'phone', activo: true, colas: [5],
    raiz: horario(6, 79, opciones('Citas', '¿Quiere pedir una cita o cambiar la que tiene?', [
      s('Pedir', 55, pregunta('Día y hora', '¿Qué día le viene bien, y por la mañana o por la tarde?', ['Día', 'Franja'], cola(5)), { tecla: '1', frases: 'pedir cita, que venga un técnico' }),
      s('Cambiar o anular', 45, cola(5, 'Le paso para cambiar su cita.'), { tecla: '2', frases: 'cambiar, anular mi cita' }),
    ]), null),
  },
  {
    id: 4, nombre: 'WhatsApp', entrada: 'WhatsApp de la empresa', canal: 'whatsapp', activo: true, colas: [1, 3, 5],
    raiz: mensaje('Saludo', '¡Hola! Cuéntanos qué necesitas.', opciones('¿De qué se trata?', 'Elige una opción o escríbelo con tus palabras.', [
      s('Mi pedido', 34, cola(1), { frases: 'pedido, envío' }),
      s('No me va internet', 38, pregunta('Foto del router', '¿Puedes mandarnos una foto de las luces del router?', ['Foto'], cola(3)), { frases: 'internet, wifi, router' }),
      s('Cita', 28, cola(5), { frases: 'cita, técnico' }),
    ])),
  },
  {
    id: 5, nombre: 'Chat de la web', entrada: 'Botón «Ayuda» de la web', canal: 'chat', activo: true, colas: [1, 3, 4, 8],
    raiz: horario(1, 82, opciones('¿Con quién hablamos?', 'Hola, ¿qué necesitas?', [
      s('Comprar', 31, cola(4)), s('Ayuda con un pedido', 28, cola(8)), s('Ayuda técnica', 41, cola(3)),
    ]), mensaje('Fuera de horario', 'Ahora no hay nadie. Déjanos tu correo y te escribimos mañana.', fin('Dejar el correo', ''))),
  },
];

export const RecorridosStoreBase = { storageKey: 'shadcn-recorridos', versionKey: 'shadcn-recorridos-v', currentVersion: 1, defaults: SEMILLA };

@Injectable({ providedIn: 'root' })
export class RecorridosStore {
  private readonly store = createLocalStore<Recorrido>(RecorridosStoreBase);
  private readonly horarios = inject(HorariosStore);
  private readonly festivos = inject(FestivosStore);
  readonly items = this.store.items;
  recorrido = (idr: number) => this.items().find((r) => r.id === idr);
  cambia = (idr: number, cambios: Partial<Recorrido>) => this.store.updateItem(idr, cambios);
  anade = (r: Omit<Recorrido, 'id'>) => this.store.addItem(r);
  borra = (idr: number) => this.store.deleteItem(idr);
  repone = (r: Recorrido) => this.store.setItems((xs) => [...xs.filter((x) => x.id !== r.id), r].sort((a, b) => a.id - b.id));

  /** Si un horario está abierto ese día a esa hora, con sus festivos. */
  abierto(horarioId: number | undefined, dia: string, minutos: number): boolean {
    const h = this.horarios.items().find((x) => x.id === horarioId);
    if (!h) return true;
    return abiertoEn(h, dia, minutos, this.festivos.items().filter((c) => h.holidayCalendarIds.includes(c.id)));
  }
}

// ─── El árbol ───

export const hijos = (x: Nodo): readonly Nodo[] => x.salidas.flatMap((sal) => (sal.nodo ? [sal.nodo] : []));
export const recorrer = (raiz: Nodo): readonly Nodo[] => [raiz, ...hijos(raiz).flatMap(recorrer)];
export const buscar = (raiz: Nodo, idn: string): Nodo | null => recorrer(raiz).find((x) => x.id === idn) ?? null;
export function cambiar(raiz: Nodo, idn: string, f: (x: Nodo) => Nodo | null): Nodo | null {
  if (raiz.id === idn) return f(raiz);
  let tocado = false;
  const salidas = raiz.salidas.map((sal) => {
    if (!sal.nodo) return sal;
    const nodo = cambiar(sal.nodo, idn, f);
    if (nodo === sal.nodo) return sal;
    tocado = true;
    return { ...sal, nodo };
  });
  return tocado ? { ...raiz, salidas } : raiz;
}
export const colasDelRecorrido = (raiz: Nodo): readonly number[] => [...new Set(recorrer(raiz).flatMap((x) => (x.colaId ? [x.colaId] : [])))];

export function nuevoNodo(tipo: TipoDeNodo): Nodo {
  const nid = () => `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const sal = (nombre: string, peso = 100, extra: Partial<Salida> = {}): Salida => ({ id: nid(), nombre, peso, nodo: null, ...extra });
  const base = { id: nid(), tipo };
  switch (tipo) {
    case 'mensaje': return { ...base, nombre: 'Mensaje', texto: '', salidas: [sal('Sigue')] };
    case 'horario': return { ...base, nombre: '¿Estamos abiertos?', horarioId: 1, salidas: [sal('Abierto', 80), sal('Cerrado', 20)] };
    case 'opciones': return { ...base, nombre: 'Elegir', texto: '', salidas: [sal('Opción 1', 50, { tecla: '1' }), sal('Opción 2', 50, { tecla: '2' })] };
    case 'pregunta': return { ...base, nombre: 'Pedir un dato', texto: '', datos: [], salidas: [sal('Sigue')] };
    case 'cola': return { ...base, nombre: '', colaId: 1, texto: '', salidas: [] };
    case 'desvio': return { ...base, nombre: 'Desviar', telefono: '', salidas: [] };
    case 'fin': return { ...base, nombre: 'Despedida', texto: 'Gracias por llamar.', salidas: [] };
  }
}

/** Lo que le falta a un recorrido para no dejar a nadie colgado. */
export interface Fallo {
  readonly nodoId: string;
  readonly texto: string;
}
export function fallos(raiz: Nodo, nombreDeCola: (id: number) => string, personasDe: (id: number) => number): readonly Fallo[] {
  return recorrer(raiz).flatMap((x) => {
    const lista: Fallo[] = x.salidas.filter((sal) => !sal.nodo).map((sal) => ({
      nodoId: x.id,
      texto: x.tipo === 'horario' && sal.nombre === 'Cerrado' ? 'Fuera de horario la llamada se corta sin decir nada' : x.salidas.length === 1 ? `Después de «${x.nombre || TIPOS[x.tipo].nombre}» no hay nada y la llamada se corta` : `Quien elige «${sal.nombre}» se queda sin respuesta`,
    }));
    if (x.tipo === 'cola' && x.colaId && !personasDe(x.colaId)) lista.push({ nodoId: x.id, texto: `Nadie atiende ${nombreDeCola(x.colaId)}` });
    if ((x.tipo === 'mensaje' || x.tipo === 'opciones') && !x.texto?.trim() && x.nombre !== '¿Hay una avería en su zona?') lista.push({ nodoId: x.id, texto: `«${x.nombre}» no tiene texto` });
    if (x.tipo === 'desvio' && !x.telefono?.trim()) lista.push({ nodoId: x.id, texto: 'El desvío no tiene teléfono' });
    return lista;
  });
}

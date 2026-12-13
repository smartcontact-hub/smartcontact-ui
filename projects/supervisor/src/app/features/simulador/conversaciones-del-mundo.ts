import type { Conversation } from '@features/memory/data/conversation.types';

import type { ContactoSim, FotoDelDia } from './centralita.core.mjs';
import { servicioDelContacto } from './simulador.service';

/**
 * LAS CONVERSACIONES DEL MUNDO (DD-283): lo que el mundo simulado atendió hoy, con la forma de una fila de
 * Conversaciones. Solo lo terminado (una conversación en curso todavía no está en el histórico) y solo llamadas y
 * chats (Conversaciones no enseña emails). WhatsApp entra como chat, como en la pantalla.
 *
 * Todo sale del contacto: el número del cliente, el id de la fila y el canal se derivan de su id, así que la misma
 * conversación tiene siempre el mismo número y el mismo id, recargue quien recargue.
 */

export interface NombresDelMundo {
  readonly agente: (id: number) => string | undefined;
  readonly grupo: (id: number) => string | undefined;
}

function hash(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';

/** Un id de diez letras y cifras, como los de la pantalla («FED1027FEB»). */
function idDeFila(c: ContactoSim): string {
  let h = hash(c.id);
  let h2 = hash(`${c.id}·`);
  let id = '';
  for (let i = 0; i < 10; i++) {
    const fuente = i < 5 ? h : h2;
    id += ALFABETO[fuente % ALFABETO.length];
    if (i < 5) h = Math.floor(h / ALFABETO.length) + i * 7919;
    else h2 = Math.floor(h2 / ALFABETO.length) + i * 104729;
  }
  return id;
}

/** El número del cliente: un móvil en llamadas y WhatsApp, la sesión del chat web en el chat. */
function contactoDelCliente(c: ContactoSim): string {
  const h = hash(`${c.id}:cliente`);
  if (c.canal === 'chat') return `chat-web-${String(h % 1000).padStart(3, '0')}`;
  return `6${String(h % 100_000_000).padStart(8, '0')}`;
}

const dosCifras = (n: number) => String(Math.floor(n)).padStart(2, '0');
const mmss = (segundos: number) => `${dosCifras(Math.max(0, segundos) / 60)}:${dosCifras(Math.max(0, segundos) % 60)}`;
const hhmm = (segundo: number) => `${dosCifras(segundo / 3600)}:${dosCifras((segundo % 3600) / 60)}`;

/** «2026-12-14» → «14/12/2026», el formato de la pantalla. */
const fechaDeLaPantalla = (dia: string) => dia.split('-').reverse().join('/');

/** Las conversaciones terminadas del día, de la que empezó más tarde a la que empezó antes (el orden de la fecha). */
export function conversacionesDelMundo(foto: FotoDelDia, nombres: NombresDelMundo): Conversation[] {
  const fecha = fechaDeLaPantalla(foto.dia);
  const filas: { inicio: number; fila: Conversation }[] = [];
  for (const c of foto.contactos) {
    if (c.estado !== 'atendida' || c.canal === 'email' || c.inicio == null || c.fin == null || c.agenteId == null) continue;
    const agente = nombres.agente(c.agenteId) ?? '';
    const cliente = contactoDelCliente(c);
    const entrante = c.direccion === 'in';
    const llamada = c.canal === 'phone';
    filas.push({
      inicio: c.inicio,
      fila: {
        hour: hhmm(c.inicio),
        date: fecha,
        service: servicioDelContacto(c),
        origin: entrante ? cliente : agente,
        group: nombres.grupo(c.grupoId) ?? '',
        destination: entrante ? agente : cliente,
        id: idDeFila(c),
        waiting: mmss(c.inicio - c.llegada),
        duration: mmss(c.fin - c.inicio),
        hasRecording: llamada,
        hasTranscription: false,
        hasAnalysis: false,
        type: 'externa',
        channel: llamada ? 'llamada' : 'chat',
        direction: entrante ? 'entrante' : 'saliente',
      },
    });
  }
  return filas.sort((a, b) => b.inicio - a.inicio).map((f) => f.fila);
}

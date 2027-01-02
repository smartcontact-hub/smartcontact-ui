import { computed, inject, Injectable } from '@angular/core';
import { type EmailTrigger, EmailTriggersStore, type Mailbox, MailboxesStore } from '@features/admin/repositories/state/emails.store';
import { TemplatesStore } from '@features/admin/templates/state/templates.store';
import { hash } from '@features/simulador/centralita.core.mjs';

import { recordada } from './almacen';
import { plano } from './formato';
import { Mundo } from './mundo';

export type Regla = EmailTrigger;
/** Una cuenta, y con quién se conectó: eso lo añade esta versión. */
export type Buzon = Mailbox & { readonly proveedor?: 'google' | 'microsoft' | 'otro' };
export type CampoDeRegla = 'subject' | 'body' | 'from';
export const CAMPOS: readonly { readonly valor: CampoDeRegla; readonly texto: string }[] = [
  { valor: 'subject', texto: 'el asunto' },
  { valor: 'body', texto: 'el texto' },
  { valor: 'from', texto: 'quien escribe' },
];
export interface Correo {
  readonly id: string;
  readonly buzon: number;
  readonly dia: string;
  readonly segundo: number;
  readonly de: string;
  readonly direccion: string;
  readonly asunto: string;
  readonly texto: string;
}

/** Lo que escribe la gente, por motivo: asunto y primeras líneas. */
const ESCRIBEN: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  cobro: [
    ['Un cargo que no reconozco', 'Este mes me han pasado 45,50 € más que el anterior y no he cambiado nada. ¿Me lo pueden explicar?'],
    ['Factura más alta que otros meses', 'Hola, la factura de diciembre ha subido casi al doble. Quiero saber por qué.'],
    ['Urgente: cobro duplicado', 'Me han pasado dos veces el mismo importe y tengo la cuenta en números rojos.'],
  ],
  duplicado: [
    ['Necesito la factura de noviembre', 'Me la pide la gestoría antes del viernes. ¿Me la pueden mandar en PDF?'],
    ['Duplicado de factura', 'No encuentro la de octubre en mi área de cliente.'],
  ],
  pago: [
    ['Cambio de cuenta bancaria', 'He cambiado de banco y quiero que el próximo recibo vaya a la cuenta nueva.'],
    ['Nueva cuenta para los recibos', 'Buenos días, ¿cómo puedo cambiar la cuenta en la que me cobran?'],
  ],
  aplazar: [
    ['¿Puedo pagar en dos veces?', 'Este mes voy justo y me vendría bien pagar la mitad ahora y la mitad el día 20.'],
    ['Aplazar la factura de este mes', 'Quería saber si se puede retrasar el cobro una semana.'],
  ],
  sinrespuesta: [
    ['Reclamación sin respuesta', 'Puse una reclamación hace tres semanas y nadie me ha contestado todavía.'],
    ['Sigo esperando', 'Me dijeron que me llamarían el lunes por mi reclamación. Estamos a jueves.'],
    ['Urgente, segunda reclamación', 'Es la segunda vez que escribo por lo mismo. Necesito una respuesta por escrito.'],
  ],
  compensacion: [
    ['Cinco días sin servicio', 'Me han cobrado el mes entero y estuve cinco días sin línea. Quiero que me descuenten esos días.'],
    ['Reclamación por la avería', 'Estuve sin internet del 12 al 17. ¿Qué me corresponde?'],
  ],
  retraso: [
    ['Mi pedido no ha llegado', 'Tenía que llegar el viernes y estamos a miércoles. ¿Dónde está?'],
    ['¿Cuándo llega el móvil?', 'El seguimiento lleva tres días sin moverse.'],
    ['Pedido 40218, retraso', 'Necesito saber si llega esta semana o lo compro en otro sitio.'],
  ],
  devolver: [
    ['Devolución de un repetidor', 'Al final no me hace falta. ¿Lo recogen en casa o lo llevo yo?'],
    ['Quiero devolver el pedido', 'Está sin abrir y en plazo.'],
  ],
  equivocado: [
    ['Me ha llegado otro modelo', 'Pedí el negro y ha llegado uno blanco y más pequeño.'],
    ['Pedido equivocado, es urgente', 'Era un regalo para mañana y no es lo que compré.'],
  ],
};

const AHORA = '2026-12-28T10:00:00';
const regla = (id: number, name: string, field: CampoDeRegla, value: string, target: string, templateId: number | null = null): Regla => ({
  id, name, description: '', label: '', createdAt: AHORA, modifiedAt: AHORA, field, operator: 'contains', value, action: templateId ? 'self_reply' : 'transfer', target, templateId, copyTo: '',
});
const REGLAS: readonly Regla[] = [
  regla(1, 'Facturas', 'subject', 'factura, cobro, recibo', 'Facturación'),
  regla(2, 'Urgentes', 'subject', 'urgente', 'Reclamaciones'),
  regla(3, 'Reclamaciones', 'subject', 'reclamación', 'Reclamaciones', 7),
  regla(4, 'Pedidos', 'subject', 'pedido, devolución', 'Pedidos'),
];
const cuenta = (id: number, name: string, triggerIds: readonly number[], defaultTarget: string): Omit<Buzon, 'id'> & { id: number } => ({
  id, name, createdAt: AHORA, modifiedAt: AHORA, totalEmails: 0, triggerIds, defaultAction: 'transfer', defaultTarget, proveedor: id === 1 ? 'otro' : 'microsoft',
  incoming: { host: 'imap.example.com', port: '993', user: name, password: '' }, outgoing: { host: 'smtp.example.com', port: '587', user: name, password: '' },
});
const CUENTAS = [cuenta(1, 'hola@example.com', [3, 1, 4, 2], 'Pedidos'), cuenta(2, 'facturas@example.com', [], 'Facturación')];

export const palabras = (valor: string): readonly string[] => valor.split(',').map((p) => p.trim()).filter(Boolean);
export const cumple = (c: Correo, r: Regla): boolean => {
  const donde = plano(r.field === 'body' ? c.texto : r.field === 'from' ? `${c.de} ${c.direccion}` : c.asunto);
  return palabras(r.value).some((p) => donde.includes(plano(p)));
};
/** La primera regla que se cumple, de arriba abajo. */
export const quienLoCoge = (c: Correo, reglas: readonly Regla[]): Regla | null => reglas.find((r) => cumple(c, r)) ?? null;

@Injectable({ providedIn: 'root' })
export class Correos {
  private readonly mundo = inject(Mundo);
  readonly buzones = inject(MailboxesStore);
  readonly reglas = inject(EmailTriggersStore);
  private readonly plantillas = inject(TemplatesStore);
  private readonly ejemplo = recordada('correo-ejemplo', 0);

  constructor() {
    if (this.ejemplo() >= 1) return;
    for (const b of this.buzones.items()) this.buzones.deleteItem(b.id);
    for (const r of this.reglas.items()) this.reglas.deleteItem(r.id);
    const ids = new Map(REGLAS.map((r) => { const { id, ...datos } = r; return [id, this.reglas.addItem(datos).id]; }));
    for (const c of CUENTAS) { const { id: _id, ...datos } = c; this.buzones.addItem({ ...datos, triggerIds: c.triggerIds.map((x) => ids.get(x) ?? x) }); }
    this.ejemplo.set(1);
  }

  /** Los correos de la semana, de la más reciente a la más antigua. Salen del mismo mundo que las conversaciones. */
  private readonly todos = computed<readonly Correo[]>(() => {
    const [primera, segunda] = this.buzones.items().slice(0, 2).map((b) => b.id);
    return this.mundo.conversaciones().filter((c) => c.canal === 'email').map((c): Correo => {
      const h = hash(`correo ${c.id}`);
      const opciones = ESCRIBEN[c.motivo.id] ?? ESCRIBEN['cobro'];
      const [asunto, texto] = opciones[h % opciones.length];
      return {
        id: c.id, dia: c.dia, segundo: c.segundo, de: c.cliente.nombre, direccion: `${plano(c.cliente.nombre).replace(/\s+/g, '.')}@example.com`, asunto, texto,
        buzon: c.colaId === 2 && h % 5 < 2 && segunda ? segunda : primera,
      };
    });
  });
  de = (buzon: number): readonly Correo[] => this.todos().filter((c) => c.buzon === buzon);
  plantilla = (id: number | null): string => this.plantillas.templates().find((t) => t.id === id)?.title ?? '';
}

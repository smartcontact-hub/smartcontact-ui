import { computed, inject, Injectable, type Signal } from '@angular/core';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { resolveGroup } from '@features/admin/groups/data/groups-data';
import { LabelsStore } from '@features/admin/labels/state/labels.store';
import { AgendasStore } from '@features/admin/repositories/state/agendas.store';
import { EmailTriggersStore, MailboxesStore } from '@features/admin/repositories/state/emails.store';
import { EntidadesStore } from '@features/admin/repositories/state/entidades.store';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import { resumenDeLaSemana, type Semana } from '@features/admin/repositories/state/horarios.core.mjs';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { IntencionesStore } from '@features/admin/repositories/state/intenciones.store';
import { TipificacionesStore } from '@features/admin/repositories/state/tipificaciones.store';
import { VariablesStore } from '@features/admin/repositories/state/variables.store';
import { TemplatesStore } from '@features/admin/templates/state/templates.store';

import { CANALES } from '@app/core/canales';
import { cuantos, lista, sinCeros, sumarDias } from '@app/core/formato';
import { Gente } from '@app/core/gente';
import { Mundo } from '@app/core/mundo';
import { RecorridosStore, recorrer } from '@app/core/recorridos';

export type ClaseDeCampo = 'texto' | 'largo' | 'opcion' | 'color' | 'arbol' | 'dias' | 'contactos' | 'mensaje' | 'correos';
export interface CampoDeFicha {
  readonly clave: string;
  readonly nombre: string;
  readonly clase: ClaseDeCampo;
  readonly ayuda?: string;
  readonly ejemplo?: string;
  readonly opciones?: () => readonly { valor: string; texto: string }[];
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada tipo guarda su propia forma; aquí solo pasa de largo
export type Dato = Record<string, any> & { readonly id: number };
export interface FichaDeLista {
  readonly id: number;
  readonly nombre: string;
  readonly detalle: string;
  /** Dónde se usa; vacío si nadie lo usa, null si no aplica. */
  readonly usos: readonly string[] | null;
  readonly semana?: Semana;
  readonly dias?: readonly number[];
  readonly color?: string;
  readonly icono?: string;
  readonly tono?: string;
  readonly extra?: string;
  readonly apagado?: boolean;
  readonly dato: Dato;
}
export interface TipoDeFicha {
  readonly ruta: string;
  readonly grupo: string;
  readonly nombre: string;
  readonly uno: string;
  readonly nueva: boolean;
  readonly icono: string;
  readonly texto: string;
  readonly items: Signal<readonly FichaDeLista[]>;
  readonly campos: readonly CampoDeFicha[];
  readonly vacio: Record<string, unknown>;
  readonly anade: (d: Record<string, unknown>) => Dato;
  readonly cambia: (id: number, d: Record<string, unknown>) => void;
  readonly borra: (id: number) => void;
}

export const COLORES: Readonly<Record<string, { nombre: string; clase: string }>> = {
  gray: { nombre: 'Gris', clase: 'bg-zinc-400' }, red: { nombre: 'Rojo', clase: 'bg-red-500' }, orange: { nombre: 'Naranja', clase: 'bg-orange-500' }, amber: { nombre: 'Ámbar', clase: 'bg-amber-400' },
  brown: { nombre: 'Marrón', clase: 'bg-amber-800' }, green: { nombre: 'Verde', clase: 'bg-green-500' }, teal: { nombre: 'Turquesa', clase: 'bg-teal-500' }, blue: { nombre: 'Azul', clase: 'bg-blue-500' }, purple: { nombre: 'Morado', clase: 'bg-purple-500' },
};
const DIAS_CORTOS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const EMPRESAS = ['Talleres Ribera', 'Panadería La Espiga', 'Clínica Dental Arce', 'Gestoría Molina', 'Hotel Mirador', 'Ferretería Centro', 'Academia Norte', 'Bodegas Alcor'];
const QUIEN = [['Teresa', 'Ribera'], ['Joaquín', 'Salinas'], ['Amparo', 'Arce'], ['Félix', 'Molina'], ['Isabel', 'Duarte'], ['Emilio', 'Casas'], ['Rosa', 'Villar'], ['Andrés', 'Alcor']];
const CARGO = ['Propietaria', 'Encargado', 'Administración', 'Gerente', 'Recepción', 'Compras', 'Dirección', 'Gerente'];

interface Guardado {
  readonly items: Signal<readonly { id: number }[]>;
  addItem(d: never): { id: number };
  updateItem(id: number, d: never): void;
  deleteItem(id: number): void;
}
const de = (s: unknown) => {
  const g = s as Guardado;
  return { anade: (d: Record<string, unknown>) => g.addItem(d as never) as Dato, cambia: (id: number, d: Record<string, unknown>) => g.updateItem(id, d as never), borra: (id: number) => g.deleteItem(id) };
};

/** Todo lo que se comparte entre colas y recorridos, contado igual: qué es, dónde se usa y qué campos tiene. */
@Injectable({ providedIn: 'root' })
export class TiposDeBiblioteca {
  private readonly mundo = inject(Mundo);
  private readonly grupos = inject(GroupsStore);
  private readonly recorridos = inject(RecorridosStore);
  private readonly gente = inject(Gente);
  private readonly horarios = inject(HorariosStore);
  private readonly festivos = inject(FestivosStore);
  private readonly plantillas = inject(TemplatesStore);
  private readonly tipificaciones = inject(TipificacionesStore);
  private readonly agendas = inject(AgendasStore);
  private readonly etiquetas = inject(LabelsStore);
  readonly variables = inject(VariablesStore);
  private readonly intenciones = inject(IntencionesStore);
  private readonly entidades = inject(EntidadesStore);
  private readonly buzones = inject(MailboxesStore);
  readonly reglasDeCorreo = inject(EmailTriggersStore);

  private readonly colaCorta = (n: string) => n.split(',')[0];
  private readonly horarioEnRecorridos = computed(() => {
    const m = new Map<number, string[]>();
    for (const r of this.recorridos.items()) for (const id of new Set(recorrer(r.raiz).flatMap((x) => (x.horarioId ? [x.horarioId] : [])))) m.set(id, [...(m.get(id) ?? []), r.nombre]);
    return m;
  });

  constructor() {
    // Los contactos de ejemplo, como una empresa de verdad los tendría.
    for (const a of this.agendas.items()) {
      if (!a.contacts.some((c) => c.company?.includes('Pictures'))) continue;
      this.agendas.updateItem(a.id, {
        name: 'Clientes de empresa', description: 'Con quién hablar en cada una',
        contacts: a.contacts.map((c, i) => ({ id: c.id, name: QUIEN[i][0], surname: QUIEN[i][1], company: EMPRESAS[i], position: CARGO[i], phone: c.phone })),
      });
    }
    const colas = this.grupos.groups().map((g) => g.name);
    for (const b of this.buzones.items()) if (!colas.includes(b.defaultTarget)) this.buzones.updateItem(b.id, { defaultTarget: b.name.startsWith('soporte') ? 'Soporte técnico' : 'Atención al cliente' });
    for (const t of this.reglasDeCorreo.items()) if (t.target && !colas.includes(t.target)) this.reglasDeCorreo.updateItem(t.id, { target: t.name === 'Facturas' ? 'Facturación' : 'Atención al cliente' });
    for (const f of this.festivos.items()) if (f.name === 'Festivos México') this.festivos.updateItem(f.id, { name: 'Cierres de la oficina', days: [{ id: 1, name: 'Inventario', date: '2027-01-15', yearly: false }, { id: 2, name: 'Puente de diciembre', date: '2026-12-07', yearly: true }] });
    const sinPuente = /colombia|latam|méxico|mexico/i;
    for (const a of this.agendas.items()) if (sinPuente.test(a.name)) this.agendas.updateItem(a.id, { name: 'Proveedores', description: 'Instaladores y transporte' });
  }

  readonly tipos: readonly TipoDeFicha[] = [
    {
      ruta: 'horarios', grupo: 'Cuándo', nombre: 'Horarios', uno: 'horario', nueva: false, icono: 'lucideCalendarClock', texto: '',
      items: computed(() => this.horarios.items().map((h) => ({
        id: h.id, nombre: h.name, detalle: sinCeros(resumenDeLaSemana(h.week, DIAS_CORTOS, 'Siempre cerrado', 'Siempre abierto')), semana: h.week, apagado: h.status === 'inactive', dato: h as unknown as Dato,
        usos: [...this.grupos.groups().filter((g) => g.schedules?.includes(h.id)).map((g) => this.colaCorta(g.name)), ...(this.horarioEnRecorridos().get(h.id) ?? [])],
      }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Tardes' }],
      vacio: { name: '', timezone: 'Europe/Madrid', description: '', status: 'active', week: [[[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [], []], periods: [], specials: [], holidayCalendarIds: [] },
      ...de(this.horarios),
    },
    {
      ruta: 'festivos', grupo: 'Cuándo', nombre: 'Festivos', uno: 'calendario', nueva: false, icono: 'lucideCalendarOff', texto: 'Días en los que se cierra. Cada horario elige los suyos.',
      items: computed(() => this.festivos.items().map((f) => {
        const hoy = this.mundo.hoy();
        const anio = Number(hoy.slice(0, 4));
        const proximo = f.days.flatMap((d) => (d.yearly ? [`${anio}${d.date.slice(4)}`, `${anio + 1}${d.date.slice(4)}`] : [d.date]).map((iso) => ({ iso, name: d.name }))).filter((d) => d.iso >= hoy).sort((a, b) => a.iso.localeCompare(b.iso))[0];
        return {
          id: f.id, nombre: f.name, detalle: proximo ? `${cuantos(f.days.length, 'día', 'días')}. El siguiente, ${proximo.name}${proximo.iso <= sumarDias(hoy, 1) ? (proximo.iso === hoy ? ', hoy' : ', mañana') : ''}` : cuantos(f.days.length, 'día', 'días'),
          dias: f.days.map((d) => (Date.parse(`2000${d.date.slice(4)}T00:00:00Z`) - Date.parse('2000-01-01T00:00:00Z')) / 86_400_000 / 366), dato: f as unknown as Dato,
          usos: this.horarios.items().filter((h) => h.holidayCalendarIds.includes(f.id)).map((h) => h.name),
        };
      })),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Festivos de Sevilla' }, { clave: 'days', nombre: 'Días', clase: 'dias' }],
      vacio: { name: '', description: '', status: 'active', days: [] }, ...de(this.festivos),
    },
    {
      ruta: 'respuestas', grupo: 'Hablar con el cliente', nombre: 'Respuestas', uno: 'respuesta', nueva: true, icono: 'lucideMessageSquareQuote', texto: 'Mensajes ya escritos para chat, WhatsApp y correo.',
      items: computed(() => this.plantillas.templates().map((t) => ({ id: t.id, nombre: t.title, detalle: t.body, icono: CANALES[t.type].icono, tono: CANALES[t.type].texto, extra: CANALES[t.type].nombre, usos: null, dato: t as unknown as Dato }))),
      campos: [
        { clave: 'title', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Cita confirmada' },
        { clave: 'type', nombre: 'Para', clase: 'opcion', opciones: () => [{ valor: 'chat', texto: 'Chat' }, { valor: 'whatsapp', texto: 'WhatsApp' }, { valor: 'email', texto: 'Email' }] },
        { clave: 'body', nombre: 'Mensaje', clase: 'mensaje' },
      ],
      vacio: { title: '', type: 'chat', body: '' },
      anade: (d) => this.plantillas.addTemplate(d as never) as unknown as Dato, cambia: (id, d) => this.plantillas.updateTemplate(id, d), borra: (id) => this.plantillas.deleteTemplate(id),
    },
    {
      ruta: 'agendas', grupo: 'Hablar con el cliente', nombre: 'Agendas', uno: 'agenda', nueva: true, icono: 'lucideContact', texto: 'Teléfonos que el equipo tiene a mano para llamar o pasar una llamada.',
      items: computed(() => this.agendas.items().map((a) => ({ id: a.id, nombre: a.name, detalle: a.description, extra: cuantos(a.contacts.length, 'contacto', 'contactos'), usos: null, dato: a as unknown as Dato }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Tiendas' }, { clave: 'contacts', nombre: 'Contactos', clase: 'contactos' }],
      vacio: { name: '', description: '', contacts: [], updatedAt: '2026-12-31' }, ...de(this.agendas),
    },
    {
      ruta: 'correo', grupo: 'Hablar con el cliente', nombre: 'Buzones', uno: 'buzón', nueva: false, icono: 'lucideMail', texto: 'Las direcciones a las que escriben los clientes y a qué cola va cada correo.',
      items: computed(() => this.buzones.items().map((b) => ({ id: b.id, nombre: b.name, detalle: `Va a ${b.defaultTarget}${b.triggerIds.length ? `, salvo ${cuantos(b.triggerIds.length, 'regla', 'reglas')}` : ''}`, extra: cuantos(b.totalEmails, 'correo', 'correos'), usos: null, dato: b as unknown as Dato }))),
      campos: [
        { clave: 'name', nombre: 'Dirección', clase: 'texto', ejemplo: 'hola@example.com' },
        { clave: 'triggerIds', nombre: 'Primero se mira si', clase: 'correos' },
        { clave: 'defaultTarget', nombre: 'Y si no, va a', clase: 'opcion', opciones: () => this.grupos.groups().map((g) => ({ valor: g.name, texto: g.name })) },
      ],
      vacio: { name: '', createdAt: '2026-12-31T10:00:00', modifiedAt: '2026-12-31T10:00:00', totalEmails: 0, incoming: { host: '', port: '', user: '', password: '' }, outgoing: { host: '', port: '', user: '', password: '' }, triggerIds: [], defaultAction: 'transfer', defaultTarget: 'Atención al cliente' },
      ...de(this.buzones),
    },
    {
      ruta: 'motivos', grupo: 'Ordenar', nombre: 'Al colgar', uno: 'lista', nueva: true, icono: 'lucideTags', texto: 'Las listas con las que quien atiende apunta cómo acabó.',
      items: computed(() => this.tipificaciones.items().map((t) => ({
        id: t.id, nombre: t.name, detalle: lista(t.options.map((o) => o.label)), dato: t as unknown as Dato,
        usos: this.grupos.groups().filter((g) => { const w = resolveGroup(g).wrapUp; return w.classify && w.typificationId === t.id; }).map((g) => this.colaCorta(g.name)),
      }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Resultado de la visita' }, { clave: 'options', nombre: 'Opciones', clase: 'arbol', ayuda: 'Hasta tres niveles.' }],
      vacio: { name: '', description: '', levels: 3, options: [] }, ...de(this.tipificaciones),
    },
    {
      ruta: 'etiquetas', grupo: 'Ordenar', nombre: 'Etiquetas', uno: 'etiqueta', nueva: true, icono: 'lucideTag', texto: 'Para encontrar gente deprisa: turnos, idiomas, experiencia.',
      items: computed(() => this.etiquetas.labels().map((e) => {
        const n = this.gente.todas().filter((p) => p.etiquetas.includes(e.id)).length;
        return { id: e.id, nombre: e.name, detalle: e.description ?? '', color: COLORES[e.color]?.clase ?? 'bg-zinc-400', extra: n ? cuantos(n, 'persona', 'personas') : 'Nadie', usos: null, dato: e as unknown as Dato };
      })),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Habla alemán' }, { clave: 'description', nombre: 'Para qué sirve', clase: 'texto' }, { clave: 'color', nombre: 'Color', clase: 'color' }],
      vacio: { name: '', description: '', color: 'blue' },
      anade: (d) => this.etiquetas.addLabel(d as never) as unknown as Dato, cambia: (id, d) => this.etiquetas.updateLabel(id, d), borra: (id) => this.etiquetas.deleteLabel(id),
    },
    {
      ruta: 'frases', grupo: 'El contestador', nombre: 'Lo que entiende', uno: 'intención', nueva: true, icono: 'lucideMessageCircle', texto: 'Cómo pide cada cosa un cliente cuando habla con el contestador.',
      items: computed(() => this.intenciones.items().map((x) => ({ id: x.id, nombre: x.name, detalle: x.examples.split(/,\s*/).map((f) => `«${f}»`).join(', '), extra: x.category, usos: null, dato: x as unknown as Dato }))),
      campos: [{ clave: 'name', nombre: 'Qué quiere', clase: 'texto', ejemplo: 'Por ejemplo, Cambiar una cita' }, { clave: 'examples', nombre: 'Cómo lo dice', clase: 'largo', ayuda: 'Separa las frases con comas. Con cinco o seis suele bastar.' }, { clave: 'category', nombre: 'Tema', clase: 'texto' }],
      vacio: { name: '', examples: '', category: 'General', description: '' }, ...de(this.intenciones),
    },
    {
      ruta: 'datos', grupo: 'El contestador', nombre: 'Datos que reconoce', uno: 'dato', nueva: false, icono: 'lucideHash', texto: 'Lo que sabe apuntar de lo que dice el cliente: un DNI, un importe, una fecha.',
      items: computed(() => this.entidades.items().map((x) => ({ id: x.id, nombre: x.name, detalle: x.description, extra: ({ list: 'Lista', regex: 'Formato', date: 'Fecha', number: 'Número', text: 'Texto' } as Record<string, string>)[x.type] ?? x.type, usos: null, dato: x as unknown as Dato }))),
      campos: [
        { clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Número de contrato' }, { clave: 'description', nombre: 'Qué es', clase: 'texto' },
        { clave: 'type', nombre: 'Cómo es', clase: 'opcion', opciones: () => [{ valor: 'text', texto: 'Texto libre' }, { valor: 'list', texto: 'Una opción de una lista' }, { valor: 'number', texto: 'Un número' }, { valor: 'date', texto: 'Una fecha' }, { valor: 'regex', texto: 'Algo con un formato fijo' }] },
        { clave: 'values', nombre: 'Opciones o formato', clase: 'largo', ayuda: 'Solo si es una lista o tiene un formato fijo.' },
      ],
      vacio: { name: '', type: 'text', values: '', description: '' }, ...de(this.entidades),
    },
    {
      ruta: 'variables', grupo: 'El contestador', nombre: 'Datos automáticos', uno: 'variable', nueva: true, icono: 'lucideVariable', texto: 'Se ponen en un mensaje y el sistema los cambia por el dato de cada cliente.',
      items: computed(() => this.variables.items().map((v) => ({ id: v.id, nombre: v.name, detalle: v.description, extra: v.key, dato: v as unknown as Dato, usos: this.plantillas.templates().filter((t) => t.body.includes(v.key)).map((t) => t.title) }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Fecha de la cita' }, { clave: 'key', nombre: 'Cómo se escribe', clase: 'texto', ayuda: 'Entre llaves, sin espacios: {cita}' }, { clave: 'defaultValue', nombre: 'Si no hay dato, se dice', clase: 'texto' }],
      vacio: { name: '', key: '{}', defaultValue: '', type: 'text', description: '' }, ...de(this.variables),
    },
  ];
}

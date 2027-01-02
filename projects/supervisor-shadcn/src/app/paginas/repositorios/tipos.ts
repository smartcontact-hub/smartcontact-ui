import { computed, inject, Injectable, type Signal } from '@angular/core';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { resolveGroup } from '@features/admin/groups/data/groups-data';
import { LabelsStore } from '@features/admin/labels/state/labels.store';
import { CategoriesStore } from '@features/memory/state/categories.store';
import { EntitiesStore } from '@features/memory/state/entities.store';
import { AgendasStore } from '@features/admin/repositories/state/agendas.store';
import { EntidadesStore } from '@features/admin/repositories/state/entidades.store';
import { EquiposStore } from '@features/admin/repositories/state/equipos.store';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import { type Horario, resumenDeLaSemana } from '@features/admin/repositories/state/horarios.core.mjs';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { IntencionesStore } from '@features/admin/repositories/state/intenciones.store';
import { TipificacionesStore } from '@features/admin/repositories/state/tipificaciones.store';
import { VariablesStore } from '@features/admin/repositories/state/variables.store';
import { TemplatesStore } from '@features/admin/templates/state/templates.store';

import { CANALES } from '@app/core/canales';
import { Confirmar } from '@app/core/confirmar';
import { Correos } from '@app/core/correo';
import { cuantos, lista, plano, sinCeros, sumarDias } from '@app/core/formato';
import { Gente } from '@app/core/gente';
import { Historial } from '@app/core/historial';
import { sinMarcas } from '@app/core/mensaje';
import { Mundo } from '@app/core/mundo';
import { RecorridosStore, recorrer } from '@app/core/recorridos';

export type Id = number | string;
export type ClaseDeCampo = 'texto' | 'largo' | 'opcion' | 'color' | 'frases';
export interface CampoDeFicha {
  readonly clave: string;
  readonly nombre: string;
  readonly clase: ClaseDeCampo;
  readonly ayuda?: string;
  readonly ejemplo?: string;
  readonly opciones?: () => readonly { valor: string; texto: string }[];
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada tipo guarda su propia forma; aquí solo pasa de largo
export type Dato = Record<string, any> & { readonly id: Id };
export interface FichaDeLista {
  readonly id: Id;
  readonly nombre: string;
  readonly detalle: string;
  /** Dónde se usa; vacío si nadie lo usa, null si no aplica. */
  readonly usos: readonly string[] | null;
  readonly horario?: Horario;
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
  /** Tiene su propia página; lo demás se cambia en la ficha lateral. */
  readonly pagina?: boolean;
  readonly icono: string;
  readonly texto: string;
  readonly items: Signal<readonly FichaDeLista[]>;
  readonly campos: readonly CampoDeFicha[];
  readonly vacio: Record<string, unknown>;
  readonly anade: (d: Record<string, unknown>) => Dato;
  readonly cambia: (id: Id, d: Record<string, unknown>) => void;
  readonly borra: (id: Id) => void;
}

export const COLORES: Readonly<Record<string, { nombre: string; clase: string }>> = {
  gray: { nombre: 'Gris', clase: 'bg-zinc-400' }, red: { nombre: 'Rojo', clase: 'bg-red-500' }, orange: { nombre: 'Naranja', clase: 'bg-orange-500' }, amber: { nombre: 'Ámbar', clase: 'bg-amber-400' },
  brown: { nombre: 'Marrón', clase: 'bg-amber-800' }, green: { nombre: 'Verde', clase: 'bg-green-500' }, teal: { nombre: 'Turquesa', clase: 'bg-teal-500' }, blue: { nombre: 'Azul', clase: 'bg-blue-500' }, purple: { nombre: 'Morado', clase: 'bg-purple-500' },
};
const DIAS_CORTOS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const EMPRESAS = ['Talleres Ribera', 'Panadería La Espiga', 'Clínica Dental Arce', 'Gestoría Molina', 'Hotel Mirador', 'Ferretería Centro', 'Academia Norte', 'Bodegas Alcor'];
const QUIEN = [['Teresa', 'Ribera'], ['Joaquín', 'Salinas'], ['Amparo', 'Arce'], ['Félix', 'Molina'], ['Isabel', 'Duarte'], ['Emilio', 'Casas'], ['Rosa', 'Villar'], ['Andrés', 'Alcor']];
const CARGO = ['Propietaria', 'Encargado', 'Administración', 'Gerente', 'Recepción', 'Compras', 'Dirección', 'Gerente'];

const TIPO_IA: Readonly<Record<string, string>> = { key_phrase: 'Frase', list: 'Lista', name: 'Nombre', currency: 'Importe', number: 'Número', date: 'Fecha' };
const NOMBRE_IA: Readonly<Record<string, string>> = { producto: 'Producto', motivo_baja: 'Motivo de la baja', importe_compensacion: 'Compensación ofrecida', agente_externo: 'Persona de otra empresa' };

interface Guardado {
  readonly items: Signal<readonly { id: number }[]>;
  addItem(d: never): { id: number };
  updateItem(id: number, d: never): void;
  deleteItem(id: number): void;
}
const de = (s: unknown) => {
  const g = s as Guardado;
  return { anade: (d: Record<string, unknown>) => g.addItem(d as never) as Dato, cambia: (id: Id, d: Record<string, unknown>) => g.updateItem(id as number, d as never), borra: (id: Id) => g.deleteItem(id as number) };
};

/** Todo lo que se comparte entre grupos y recorridos, contado igual: qué es, dónde se usa y qué campos tiene. */
@Injectable({ providedIn: 'root' })
export class TiposDeRepositorio {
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
  private readonly equipos = inject(EquiposStore);
  private readonly correos = inject(Correos);
  private readonly entidadesIA = inject(EntitiesStore);
  private readonly categorias = inject(CategoriesStore);
  private readonly historial = inject(Historial);
  private readonly confirmar = inject(Confirmar);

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
    for (const f of this.festivos.items()) if (f.name === 'Festivos México') this.festivos.updateItem(f.id, { name: 'Cierres de la oficina', days: [{ id: 1, name: 'Inventario', date: '2027-01-15', yearly: false }, { id: 2, name: 'Puente de diciembre', date: '2026-12-07', yearly: true }] });
    const sinPuente = /colombia|latam|méxico|mexico/i;
    for (const a of this.agendas.items()) if (sinPuente.test(a.name)) this.agendas.updateItem(a.id, { name: 'Proveedores', description: 'Instaladores y transporte' });
    const equipos: Readonly<Record<string, readonly [string, string]>> = { Inglés: ['Fibra y router', 'Saben de instalaciones'], Francés: ['Fin de semana', 'Se turnan los sábados'], 'Turno de tarde': ['Retención', 'Hablan con quien quiere irse'], Seniors: ['Formadores', 'Enseñan a quien empieza'] };
    for (const e of this.equipos.items()) if (equipos[e.name]) this.equipos.updateItem(e.id, { name: equipos[e.name][0], description: equipos[e.name][1] });
  }

  readonly tipos: readonly TipoDeFicha[] = [
    {
      ruta: 'agendas', grupo: 'Comunicación', nombre: 'Agendas', uno: 'agenda', nueva: true, pagina: true, icono: 'lucideContact', texto: 'Los contactos que cada agente ve en la agenda de su teléfono.',
      items: computed(() => this.agendas.items().map((a) => ({ id: a.id, nombre: a.name, detalle: a.description, extra: cuantos(a.contacts.length, 'contacto', 'contactos'), usos: null, dato: a as unknown as Dato }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Tiendas' }],
      vacio: { name: '', description: '', contacts: [], updatedAt: '2026-12-31' }, ...de(this.agendas),
    },
    {
      ruta: 'horarios', grupo: 'Comunicación', nombre: 'Horarios', uno: 'horario', nueva: false, pagina: true, icono: 'lucideCalendarClock', texto: 'Las horas en las que se atiende.',
      items: computed(() => this.horarios.items().map((h) => ({
        id: h.id, nombre: h.name, detalle: sinCeros(resumenDeLaSemana(h.week, DIAS_CORTOS, 'Siempre cerrado', 'Siempre abierto')), horario: h, apagado: h.status === 'inactive', dato: h as unknown as Dato,
        usos: [...this.grupos.groups().filter((g) => g.schedules?.includes(h.id)).map((g) => this.colaCorta(g.name)), ...(this.horarioEnRecorridos().get(h.id) ?? [])],
      }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Tardes' }],
      vacio: { name: '', timezone: 'Europe/Madrid', description: '', status: 'active', week: [[[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [], []], periods: [], specials: [], holidayCalendarIds: [] },
      ...de(this.horarios),
    },
    {
      ruta: 'festivos', grupo: 'Comunicación', nombre: 'Festivos', uno: 'calendario de festivos', nueva: false, pagina: true, icono: 'lucideCalendarOff', texto: 'Días en los que se cierra. Cada horario aplica los suyos.',
      items: computed(() => this.festivos.items().map((f) => {
        const hoy = this.mundo.hoy();
        const anio = Number(hoy.slice(0, 4));
        // Como en su ficha: a final de año se cuenta el que viene.
        const cual = hoy.slice(5) >= '12-15' ? anio + 1 : anio;
        const cierra = `${cuantos(f.days.filter((d) => d.yearly || d.date.startsWith(`${cual}`)).length, 'día', 'días')} en ${cual}`;
        const proximo = f.days.flatMap((d) => (d.yearly ? [`${anio}${d.date.slice(4)}`, `${anio + 1}${d.date.slice(4)}`] : [d.date]).map((iso) => ({ iso, name: d.name }))).filter((d) => d.iso >= hoy).sort((a, b) => a.iso.localeCompare(b.iso))[0];
        return {
          id: f.id, nombre: f.name, detalle: proximo ? `${cierra}. El siguiente, ${proximo.name}${proximo.iso <= sumarDias(hoy, 1) ? (proximo.iso === hoy ? ', hoy' : ', mañana') : ''}` : cierra,
          dato: f as unknown as Dato,
          usos: this.horarios.items().filter((h) => h.holidayCalendarIds.includes(f.id)).map((h) => h.name),
        };
      })),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Festivos de Sevilla' }],
      vacio: { name: '', description: '', status: 'active', days: [] }, ...de(this.festivos),
    },
    {
      ruta: 'email', grupo: 'Comunicación', nombre: 'Email', uno: 'cuenta de correo', nueva: true, pagina: true, icono: 'lucideMail', texto: 'Las cuentas a las que escriben los clientes y los triggers que reparten sus correos.',
      items: computed(() => this.correos.buzones.items().map((b) => ({ id: b.id, nombre: b.name, detalle: b.triggerIds.length ? `${cuantos(b.triggerIds.length, 'trigger', 'triggers')} y lo demás a ${this.colaCorta(b.defaultTarget)}` : `Todo va a ${this.colaCorta(b.defaultTarget)}`, extra: `${cuantos(this.correos.de(b.id).length, 'correo', 'correos')} esta semana`, usos: null, dato: b as unknown as Dato }))),
      campos: [{ clave: 'name', nombre: 'Dirección', clase: 'texto' }],
      vacio: { name: '' }, ...de(this.correos.buzones),
    },
    {
      ruta: 'plantillas', grupo: 'Comunicación', nombre: 'Plantillas', uno: 'plantilla', nueva: true, pagina: true, icono: 'lucideMessageSquareQuote', texto: 'Mensajes ya escritos para chat, WhatsApp y email.',
      items: computed(() => this.plantillas.templates().map((t) => ({ id: t.id, nombre: t.title, detalle: sinMarcas(t.body), icono: CANALES[t.type].icono, tono: 'text-muted-foreground', extra: CANALES[t.type].nombre, usos: null, dato: t as unknown as Dato }))),
      campos: [
        { clave: 'title', nombre: 'Título', clase: 'texto', ejemplo: 'Por ejemplo, Cita confirmada' },
        { clave: 'type', nombre: 'Canal', clase: 'opcion', opciones: () => [{ valor: 'chat', texto: 'Chat' }, { valor: 'whatsapp', texto: 'WhatsApp' }, { valor: 'email', texto: 'Email' }] },
      ],
      vacio: { title: '', type: 'whatsapp', body: '' },
      anade: (d) => this.plantillas.addTemplate(d as never) as unknown as Dato, cambia: (id, d) => this.plantillas.updateTemplate(id as number, d), borra: (id) => this.plantillas.deleteTemplate(id as number),
    },
    {
      ruta: 'tipificaciones', grupo: 'Comunicación', nombre: 'Tipificaciones', uno: 'tipificación', nueva: true, pagina: true, icono: 'lucideTags', texto: 'Lo que elige el agente al colgar para apuntar cómo acabó.',
      items: computed(() => this.tipificaciones.items().map((t) => ({
        id: t.id, nombre: t.name, detalle: lista(t.options.map((o) => o.label)), dato: t as unknown as Dato,
        usos: this.grupos.groups().filter((g) => { const w = resolveGroup(g).wrapUp; return w.classify && w.typificationId === t.id; }).map((g) => this.colaCorta(g.name)),
      }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Resultado de la visita' }],
      vacio: { name: '', description: '', levels: 3, options: [] }, ...de(this.tipificaciones),
    },
    {
      ruta: 'etiquetas', grupo: 'Clasificación', nombre: 'Etiquetas', uno: 'etiqueta', nueva: true, icono: 'lucideTag', texto: 'De color, para encontrar gente deprisa.',
      items: computed(() => this.etiquetas.labels().map((e) => {
        const n = this.gente.todas().filter((p) => p.etiquetas.includes(e.id)).length;
        return { id: e.id, nombre: e.name, detalle: e.description ?? '', color: COLORES[e.color]?.clase ?? 'bg-zinc-400', extra: n ? cuantos(n, 'persona', 'personas') : 'Nadie', usos: null, dato: e as unknown as Dato };
      })),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Habla alemán' }, { clave: 'description', nombre: 'Para qué sirve', clase: 'texto' }, { clave: 'color', nombre: 'Color', clase: 'color' }],
      vacio: { name: '', description: '', color: 'blue' },
      anade: (d) => this.etiquetas.addLabel(d as never) as unknown as Dato, cambia: (id, d) => this.etiquetas.updateLabel(id as number, d), borra: (id) => this.etiquetas.deleteLabel(id as number),
    },
    {
      ruta: 'equipos', grupo: 'Clasificación', nombre: 'Equipos', uno: 'equipo', nueva: false, icono: 'lucideUsers', texto: 'Agentes con algo en común, para encontrarlos al filtrar.',
      items: computed(() => this.equipos.items().map((e) => {
        const n = this.mundo.personas().filter((p) => p.teams?.includes(e.id)).length;
        return { id: e.id, nombre: e.name, detalle: e.description, extra: n ? cuantos(n, 'agente', 'agentes') : 'Nadie', usos: null, dato: e as unknown as Dato };
      })),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Turno de noche' }, { clave: 'description', nombre: 'Descripción', clase: 'texto' }],
      vacio: { name: '', description: '' }, ...de(this.equipos),
    },
    {
      ruta: 'variables', grupo: 'Clasificación', nombre: 'Variables', uno: 'variable', nueva: true, icono: 'lucideVariable', texto: 'Se ponen en un mensaje y el sistema los cambia por el dato de cada cliente.',
      items: computed(() => this.variables.items().map((v) => ({ id: v.id, nombre: v.name, detalle: v.description, extra: v.key, dato: v as unknown as Dato, usos: this.plantillas.templates().filter((t) => t.body.includes(v.key)).map((t) => t.title) }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Fecha de la cita' }, { clave: 'description', nombre: 'Descripción', clase: 'texto' }, { clave: 'key', nombre: 'Clave', clase: 'texto', ayuda: 'Entre llaves, sin espacios: {cita}' }, { clave: 'defaultValue', nombre: 'Valor por defecto', clase: 'texto' }],
      vacio: { name: '', key: '{}', defaultValue: '', type: 'text', description: '' }, ...de(this.variables),
    },
    {
      ruta: 'entidades', grupo: 'Diseñador Conversacional', nombre: 'Entidades', uno: 'entidad', nueva: true, icono: 'lucideHash', texto: 'Datos que se apuntan de lo que dice el cliente: un DNI, un importe, una fecha.',
      items: computed(() => this.entidades.items().map((x) => ({ id: x.id, nombre: x.name, detalle: x.description, extra: ({ list: 'Lista', regex: 'Formato', date: 'Fecha', number: 'Número', text: 'Texto' } as Record<string, string>)[x.type] ?? x.type, usos: null, dato: x as unknown as Dato }))),
      campos: [
        { clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Número de contrato' }, { clave: 'description', nombre: 'Descripción', clase: 'texto' },
        { clave: 'type', nombre: 'Tipo', clase: 'opcion', opciones: () => [{ valor: 'text', texto: 'Texto libre' }, { valor: 'list', texto: 'Una opción de una lista' }, { valor: 'number', texto: 'Un número' }, { valor: 'date', texto: 'Una fecha' }, { valor: 'regex', texto: 'Algo con un formato fijo' }] },
        { clave: 'values', nombre: 'Valores', clase: 'largo', ayuda: 'Solo si es una lista o tiene un formato fijo.' },
      ],
      vacio: { name: '', type: 'text', values: '', description: '' }, ...de(this.entidades),
    },
    {
      ruta: 'intenciones', grupo: 'Diseñador Conversacional', nombre: 'Intenciones', uno: 'intención', nueva: true, icono: 'lucideMessageCircle', texto: 'Lo que puede querer un cliente y cómo lo dice.',
      items: computed(() => this.intenciones.items().map((x) => ({ id: x.id, nombre: x.name, detalle: x.examples.split(/,\s*/).map((f) => `«${f}»`).join(', '), extra: x.category, usos: null, dato: x as unknown as Dato }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Cambiar una cita' }, { clave: 'description', nombre: 'Descripción', clase: 'texto' }, { clave: 'examples', nombre: 'Ejemplos', clase: 'frases', ayuda: 'Con cinco o seis frases distintas suele bastar.' }, { clave: 'category', nombre: 'Categoría', clase: 'texto' }],
      vacio: { name: '', examples: '', category: 'General', description: '' }, ...de(this.intenciones),
    },
    {
      ruta: 'entidades-ia', grupo: 'IA', nombre: 'Entidades IA', uno: 'entidad', nueva: true, icono: 'lucideSparkles', texto: 'Lo que la IA busca y apunta al leer una conversación. Fechas, importes, teléfonos y DNI ya los reconoce sola.',
      items: computed(() => this.entidadesIA.userEntities().map((e) => ({ id: e.id, nombre: NOMBRE_IA[e.name] ?? e.name, detalle: e.description, extra: TIPO_IA[e.type] ?? 'Texto', usos: null, dato: { ...e, name: NOMBRE_IA[e.name] ?? e.name } as unknown as Dato }))),
      campos: [
        { clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Compañía con la que compara' }, { clave: 'description', nombre: 'Qué tiene que buscar', clase: 'largo' },
        { clave: 'type', nombre: 'Tipo', clase: 'opcion', opciones: () => Object.entries(TIPO_IA).map(([valor, texto]) => ({ valor, texto })) },
      ],
      vacio: { name: '', description: '', type: 'key_phrase' },
      anade: (d) => this.entidadesIA.addEntity(d as never) as unknown as Dato, cambia: (id, d) => this.entidadesIA.updateEntity(id as string, d), borra: (id) => this.entidadesIA.deleteEntity(id as string),
    },
    {
      ruta: 'clasificacion-ia', grupo: 'IA', nombre: 'Clasificación IA', uno: 'categoría', nueva: true, icono: 'lucideLayers', texto: 'Las categorías en las que la IA ordena cada conversación.',
      items: computed(() => this.categorias.categories().map((c) => ({ id: c.id, nombre: c.name, detalle: c.description, extra: c.isActive ? '' : 'Apagada', apagado: !c.isActive, usos: null, dato: c as unknown as Dato }))),
      campos: [{ clave: 'name', nombre: 'Nombre', clase: 'texto', ejemplo: 'Por ejemplo, Petición de llamada' }, { clave: 'description', nombre: 'Cuándo se pone', clase: 'largo', ayuda: 'Escríbelo como se lo explicarías a alguien nuevo.' }],
      vacio: { name: '', description: '', isActive: true },
      anade: (d) => this.categorias.addCategory(d as never) as unknown as Dato, cambia: (id, d) => this.categorias.updateCategory(id as string, d), borra: (id) => this.categorias.deleteCategory(id as string),
    },
  ];
  tipo = (ruta: string): TipoDeFicha | undefined => this.tipos.find((t) => t.ruta === ruta);

  /** Lo que coincide con lo escrito, en todos los repositorios a la vez. */
  busca(q: string): readonly { tipo: TipoDeFicha; ficha: FichaDeLista }[] {
    const p = plano(q.trim());
    return p ? this.tipos.flatMap((tipo) => tipo.items().filter((x) => plano(`${x.nombre} ${x.detalle}`).includes(p)).map((ficha) => ({ tipo, ficha }))) : [];
  }

  /** Si algo lo usa, pregunta y dice dónde. Si no lo usa nadie, lo elimina y ya: se puede deshacer. */
  async elimina(ruta: string, id: Id): Promise<boolean> {
    const t = this.tipo(ruta);
    const x = t?.items().find((y) => y.id === id);
    if (!t || !x) return false;
    const afecta = x.usos ?? [];
    if (afecta.length && !(await this.confirmar.pide({ titulo: `Eliminar ${x.nombre}`, texto: `Se usa en ${cuantos(afecta.length, 'sitio', 'sitios')}. Dejará de aplicarse ahí.`, afecta, accion: 'Eliminar', destructiva: true }))) return false;
    t.borra(id);
    this.historial.registra('Repositorios', `Eliminó ${x.nombre}`, () => { const { id: _id, ...datos } = x.dato; t.anade(datos); }, t.nombre);
    return true;
  }
}

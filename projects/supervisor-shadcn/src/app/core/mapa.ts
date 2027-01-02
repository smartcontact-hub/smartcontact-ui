import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

export interface Sitio {
  readonly ruta: string;
  readonly nombre: string;
  readonly icono: string;
  /** Con qué otras palabras se busca. */
  readonly busca?: string;
  /** Dentro de Repositorios, los que van juntos. */
  readonly grupo?: string;
}
export interface Seccion extends Sitio {
  readonly dentro?: readonly Sitio[];
  /** Donde se configura, lo de dentro va en un panel al lado del menú. Donde se trabaja, en el menú. */
  readonly panel?: true;
}

const repositorio = (ruta: string, nombre: string, icono: string, grupo: string, busca: string): Sitio => ({ ruta: `/repositorios/${ruta}`, nombre, icono, grupo, busca });

/** Todo lo que hay y dónde está: de aquí salen el menú, la cabecera, la barra del móvil y el buscador. */
export const MAPA: readonly (readonly Seccion[])[] = [
  [
    { ruta: '/', nombre: 'Ahora', icono: 'lucideHeadphones', busca: 'dashboard panel inicio' },
    { ruta: '/conversaciones', nombre: 'Conversaciones', icono: 'lucideInbox', busca: 'memory grabaciones transcripciones' },
    {
      ruta: '/analisis', nombre: 'Análisis', icono: 'lucideChartColumn',
      dentro: [
        { ruta: '/analisis', nombre: 'Cómo ha ido', icono: 'lucideChartColumn', busca: 'informes estadisticas analisis perdidas duracion' },
        { ruta: '/analisis/motivos', nombre: 'Por qué llaman', icono: 'lucideMessageCircle', busca: 'motivos analisis' },
        { ruta: '/analisis/horas', nombre: 'Cuándo no llegamos', icono: 'lucideClock', busca: 'horas punta mapa calor analisis' },
        { ruta: '/analisis/ley', nombre: 'Ley SAC', icono: 'lucideShield', busca: 'atencion clientela tres minutos analisis' },
      ],
    },
  ],
  [
    { ruta: '/recorridos', nombre: 'Recorridos', icono: 'lucideWorkflow', busca: 'servicios vui ivr flujos' },
    {
      ruta: '/equipo', nombre: 'Equipo', icono: 'lucideUsersRound',
      dentro: [
        { ruta: '/equipo', nombre: 'Personas', icono: 'lucideUsersRound', busca: 'agentes usuarios equipo' },
        { ruta: '/equipo/turno', nombre: 'Turno', icono: 'lucideCoffee', busca: 'pausas descansos cobertura' },
        { ruta: '/equipo/grupos', nombre: 'Grupos', icono: 'lucideLayers', busca: 'colas' },
      ],
    },
    { ruta: '/automatizaciones', nombre: 'Automatizaciones', icono: 'lucideZap', busca: 'reglas memory categorias' },
    {
      ruta: '/repositorios', nombre: 'Repositorios', icono: 'lucideLibrary', busca: 'biblioteca', panel: true,
      dentro: [
        repositorio('agendas', 'Agendas', 'lucideContact', 'Comunicación', 'contactos telefonos'),
        repositorio('horarios', 'Horarios', 'lucideCalendarClock', 'Comunicación', 'calendarios turnos'),
        repositorio('festivos', 'Festivos', 'lucideCalendarOff', 'Comunicación', 'calendarios vacaciones cierres'),
        repositorio('email', 'Email', 'lucideMail', 'Comunicación', 'correo cuentas triggers buzones'),
        repositorio('plantillas', 'Plantillas', 'lucideMessageSquareQuote', 'Comunicación', 'respuestas templates mensajes'),
        repositorio('tipificaciones', 'Tipificaciones', 'lucideTags', 'Comunicación', 'motivos colgar cierre'),
        repositorio('etiquetas', 'Etiquetas', 'lucideTag', 'Clasificación', 'labels'),
        repositorio('equipos', 'Equipos', 'lucideUsers', 'Clasificación', 'grupos de agentes'),
        repositorio('variables', 'Variables', 'lucideVariable', 'Clasificación', 'datos'),
        repositorio('entidades', 'Entidades', 'lucideHash', 'Diseñador Conversacional', 'datos'),
        repositorio('intenciones', 'Intenciones', 'lucideMessageCircle', 'Diseñador Conversacional', 'frases contestador'),
        repositorio('entidades-ia', 'Entidades IA', 'lucideSparkles', 'IA', 'inteligencia'),
        repositorio('clasificacion-ia', 'Clasificación IA', 'lucideLayers', 'IA', 'categorias inteligencia'),
      ],
    },
    {
      ruta: '/ajustes', nombre: 'Ajustes', icono: 'lucideSettings', busca: 'sistema configuracion contact center', panel: true,
      dentro: [
        { ruta: '/ajustes/general', nombre: 'General', icono: 'lucideSettings', busca: 'pausas paises' },
        { ruta: '/ajustes/seguridad', nombre: 'Seguridad', icono: 'lucideShield', busca: 'contraseñas accesos' },
        { ruta: '/ajustes/integraciones', nombre: 'Integraciones', icono: 'lucideWebhook', busca: 'crm webhook api' },
        { ruta: '/ajustes/apariencia', nombre: 'Apariencia', icono: 'lucidePalette', busca: 'color tema oscuro' },
        { ruta: '/ajustes/historial', nombre: 'Historial', icono: 'lucideHistory', busca: 'cambios deshacer' },
      ],
    },
  ],
];
const SECCIONES = MAPA.flat();
const cae = (ruta: string, en: string) => ruta === en || (en !== '/' && ruta.startsWith(`${en}/`));

/** Dónde está quien mira: la sección, la página de dentro y si tiene abierta una ficha. */
@Injectable({ providedIn: 'root' })
export class Aqui {
  private readonly router = inject(Router);
  private readonly limpia = () => decodeURI(this.router.url.split(/[?#]/)[0]) || '/';
  readonly ruta = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(this.limpia)), { initialValue: this.limpia() });
  readonly seccion = computed(() => SECCIONES.find((s) => cae(this.ruta(), s.ruta)) ?? null);
  readonly pagina = computed<Sitio | null>(() => {
    const s = this.seccion();
    return s?.dentro ? ([...s.dentro].sort((a, b) => b.ruta.length - a.ruta.length).find((x) => cae(this.ruta(), x.ruta)) ?? null) : s;
  });
  /** Hay algo abierto dentro de la página: un horario, una persona, un recorrido. */
  readonly ficha = computed(() => !!this.pagina() && this.ruta() !== this.pagina()?.ruta);
}

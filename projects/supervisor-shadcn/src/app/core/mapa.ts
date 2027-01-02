import { computed, inject, Injectable, type Signal, signal, type TemplateRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';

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
        { ruta: '/ajustes/design-system', nombre: 'Design system', icono: 'lucideSwatchBook', busca: 'diseño decisiones reglas aprender colores letra' },
      ],
    },
  ],
];
const SECCIONES = MAPA.flat();
const cae = (ruta: string, en: string) => ruta === en || (en !== '/' && ruta.startsWith(`${en}/`));

/** El nombre de lo que está abierto. En el escritorio se dibuja en la barra de arriba. */
export interface Titulo {
  readonly nombre: Signal<string>;
  readonly plantilla: TemplateRef<unknown> | null;
}
interface Parada {
  readonly url: string;
  readonly nombre: string;
  readonly pagina: Sitio | null;
}
const camino = (url: string) => {
  const ruta = url.split(/[?#]/)[0] || '/';
  try {
    return decodeURI(ruta);
  } catch {
    return ruta;
  }
};

/** Dónde está quien mira: la sección, la página de dentro, si tiene abierta una ficha y a dónde vuelve. */
@Injectable({ providedIn: 'root' })
export class Aqui {
  private readonly router = inject(Router);
  private readonly url = signal(this.router.url);
  readonly ruta = computed(() => camino(this.url()));
  readonly seccion = computed(() => SECCIONES.find((s) => cae(this.ruta(), s.ruta)) ?? null);
  readonly pagina = computed<Sitio | null>(() => {
    const s = this.seccion();
    return s?.dentro ? ([...s.dentro].sort((a, b) => b.ruta.length - a.ruta.length).find((x) => cae(this.ruta(), x.ruta)) ?? null) : s;
  });
  /** Hay algo abierto dentro de la página: un horario, una persona, un recorrido. */
  readonly ficha = computed(() => !!this.pagina() && this.ruta() !== this.pagina()?.ruta);
  readonly titulo = signal<Titulo | null>(null);
  /** Cómo se llama lo que se está viendo. */
  readonly nombre = computed(() => (this.ficha() ? this.titulo()?.nombre() : '') || (this.pagina()?.nombre ?? ''));

  /** Por dónde se ha llegado, si se ha saltado de una ficha a otra. Volver a una lista lo olvida. */
  private readonly pila = signal<readonly Parada[]>([]);
  /** A dónde lleva la flecha: a la lista o, si se vino de otro sitio, a ese sitio. */
  readonly vuelta = computed(() => {
    const p = this.pila().at(-1);
    if (p) return { a: this.router.parseUrl(p.url), nombre: p.nombre, deOtroSitio: true };
    return { a: this.router.createUrlTree([this.pagina()?.ruta ?? '/'], { queryParams: this.router.parseUrl(this.url()).queryParams }), nombre: this.pagina()?.nombre ?? '', deOtroSitio: false };
  });

  constructor() {
    let antes: Parada | null = null;
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) antes = this.router.navigated ? { url: this.url(), nombre: this.nombre(), pagina: this.pagina() } : null;
      if (!(e instanceof NavigationEnd)) return;
      this.url.set(e.urlAfterRedirects);
      const pila = this.pila();
      if (!this.ficha()) this.pila.set([]);
      else if (pila.length && camino(pila[pila.length - 1].url) === this.ruta()) this.pila.set(pila.slice(0, -1));
      else if (antes?.pagina && antes.pagina !== this.pagina()) this.pila.set([...pila, antes]);
    });
  }
}

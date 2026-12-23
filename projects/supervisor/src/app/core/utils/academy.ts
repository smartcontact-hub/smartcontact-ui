/** La web de ayuda: una lección en vídeo, de un minuto, por pantalla. */
const ACADEMY_URL = 'https://smartcontact-academy.pages.dev/';

/** La lección de una pantalla y la clave i18n con el nombre que esa pantalla lleva en el menú. */
export interface Leccion {
  readonly id: string;
  readonly nombreKey: string;
}

/**
 * Qué lección enseña cada pantalla. Vale para la lista y para todo lo que cuelga de ella (alta y edición). Una pantalla
 * que no está aquí no tiene lección, y la barra no enseña el enlace.
 */
const LECCIONES: Readonly<Record<string, Leccion>> = {
  '/config/aed': { id: 'contact-center', nombreKey: 'config.aed.title' },
  '/admin/agentes': { id: 'agentes', nombreKey: 'sidebar.agents' },
  '/admin/grupos': { id: 'grupos', nombreKey: 'sidebar.groups' },
  '/admin/equipos': { id: 'equipos', nombreKey: 'repositories.equipos.title' },
  '/admin/repositorios': { id: 'repositorios', nombreKey: 'sidebar.repositories' },
  '/admin/tipificaciones': { id: 'tipificaciones', nombreKey: 'repositories.tipificaciones.title' },
  '/admin/plantillas': { id: 'plantillas', nombreKey: 'templates.breadcrumb' },
  '/admin/agendas': { id: 'agendas', nombreKey: 'repositories.agendas.title' },
  '/admin/horarios': { id: 'horarios', nombreKey: 'repositories.horarios.title' },
  '/admin/emails': { id: 'email', nombreKey: 'repositories.emails.title' },
};

/** La lección de una dirección de la app, o `null` si esa pantalla no tiene. */
export function leccionDe(url: string): Leccion | null {
  const pantalla = '/' + url.split(/[?#]/)[0].split('/').filter(Boolean).slice(0, 2).join('/');
  return LECCIONES[pantalla] ?? null;
}

/** La dirección de una lección en el idioma de la app: la web de ayuda habla los mismos cuatro. */
export function enlaceALeccion(leccion: Leccion, idioma: string): string {
  return `${ACADEMY_URL}#${idioma}-leccion-${leccion.id}`;
}

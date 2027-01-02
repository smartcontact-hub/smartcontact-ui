import type { ExplorationLink } from './explorations.data';

/** Un destino de la agenda. `route` = navega dentro de este mismo sitio. */
export interface Enlace {
  readonly label: string;
  readonly href?: string;
  readonly route?: string;
  /** El dominio o la ruta, que es lo único que hace falta para reconocerlo. */
  readonly meta: string;
}

/** Lo desplegado, con su pantalla. */
export const APPS: readonly (ExplorationLink & { readonly meta: string })[] = [
  { label: 'Supervisor', href: 'https://sc-supervisor.pages.dev', meta: 'sc-supervisor.pages.dev', captura: 'simulador-dashboard' },
  { label: 'Agent', href: 'https://sc-agent.pages.dev', meta: 'sc-agent.pages.dev', captura: 'app-agent' },
  { label: 'Agent Mini', href: 'https://agent-mini.pages.dev', meta: 'agent-mini.pages.dev', captura: 'app-agent-mini' },
  { label: 'CusCare', href: 'https://sc-cuscare.pages.dev', meta: 'sc-cuscare.pages.dev', captura: 'app-cuscare' },
  { label: 'Sistema de diseño', href: 'https://sc-doc.pages.dev', meta: 'sc-doc.pages.dev', captura: 'app-docs' },
];

/** La agenda: nombre y dominio. Lo que hace cada sitio se explica DENTRO del sitio. */
export const ENLACES: readonly { readonly titulo: string; readonly enlaces: readonly Enlace[] }[] = [
  {
    titulo: 'Atajos del Supervisor',
    enlaces: [
      {
        label: 'Sistema de reglas',
        href: 'https://sc-supervisor.pages.dev/conversaciones/reglas',
        meta: '/conversaciones/reglas',
      },
      { label: 'Conversaciones', href: 'https://sc-supervisor.pages.dev/conversaciones', meta: '/conversaciones' },
      { label: 'Administración', href: 'https://sc-supervisor.pages.dev/admin/usuarios', meta: '/admin/usuarios' },
    ],
  },
  {
    titulo: 'Código y diseño',
    enlaces: [
      {
        label: 'Repositorio en GitHub',
        href: 'https://github.com/smartcontact-hub/smartcontact-ui',
        meta: 'smartcontact-hub',
      },
      {
        label: 'Kit en Figma',
        href: 'https://www.figma.com/design/khNq9dJKNi13pNllrqm6dx/Smart-Contact-Design-System',
        meta: 'Smart Contact DS',
      },
    ],
  },
  {
    titulo: 'Herramientas de este sitio',
    enlaces: [
      { label: 'Verificación del tema', route: '/tema', meta: '/tema' },
      { label: 'Conexión de variables', route: '/conexion', meta: '/conexion' },
      { label: 'Cómo validar un componente', route: '/validar', meta: '/validar' },
    ],
  },
];

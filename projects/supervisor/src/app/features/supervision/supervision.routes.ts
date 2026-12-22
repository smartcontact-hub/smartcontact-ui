import { Routes } from '@angular/router';

import { formDirtyGuard } from '@core/guards';

const placeholder = () =>
  import('../../core/layout/placeholder-page/placeholder-page.component').then(
    (m) => m.PlaceholderPageComponent,
  );

/**
 * Supervision routes — top-level routes from the prototype that are placeholders
 * in the React source (Dashboard, Servicios, Conversaciones, etc.). They are
 * preserved here so the navigation tree stays intact; real implementations are
 * out of scope for the Admin/Config-focused migration.
 */
export const supervisionRoutes: Routes = [
  {
    path: 'dashboard',
    loadChildren: () => import('../dashboard/dashboard.routes').then((m) => m.dashboardRoutes),
  },
  { path: 'servicios', loadComponent: placeholder },
  { path: 'nodo-ia/intenciones', loadComponent: placeholder },
  { path: 'nodo-ia/monitor', loadComponent: placeholder },
  { path: 'nodo-ia/agentic-ai', loadComponent: placeholder },
  { path: 'tipificaciones', loadComponent: placeholder },
  { path: 'campanas', loadComponent: placeholder },
  {
    path: 'conversaciones',
    loadChildren: () => import('../memory/memory.routes').then((m) => m.memoryRoutes),
  },
  { path: 'informes', loadComponent: placeholder },
  { path: 'analizador', loadComponent: placeholder },
  {
    path: 'ley-sac',
    data: {
      breadcrumb: [
        // Secciones del menú, no rutas: sin `link`.
        { labelKey: 'sidebar.supervision', link: false },
        { labelKey: 'sidebar.estadisticas', link: false },
        { labelKey: 'sidebar.ley_sac' },
      ],
    },
    loadComponent: () => import('../ley-sac/page/ley-sac-page.component').then((m) => m.LeySacPageComponent),
  },
  { path: 'scc', loadComponent: placeholder },
  {
    /* El diseñador VUI, clon literal del de producción (DD-304, rama experimental claude/vui-clon): el menú lleva aquí. La
     * versión con el DS sigue en `vui-designer`. */
    path: 'vui',
    data: { breadcrumb: { labelKey: 'sidebar.vui_designer' } },
    loadComponent: () => import('../vui/pages/vui-clon-page.component').then((m) => m.VuiClonPageComponent),
  },
  {
    /* El diseñador VUI con el DS (rama experimental claude/vui-horarios): sus servicios y el flujo de cada uno, para ver
     * cómo entran los horarios de Repositorios en un nodo. */
    path: 'vui-designer',
    data: { breadcrumb: { labelKey: 'sidebar.vui_designer' } },
    children: [
      { path: '', loadComponent: () => import('../vui/pages/vui-servicios-page.component').then((m) => m.VuiServiciosPageComponent) },
      {
        path: ':id',
        data: { breadcrumb: { labelKey: 'vui.edit_breadcrumb' } },
        loadComponent: () => import('../vui/pages/vui-disenador-page.component').then((m) => m.VuiDisenadorPageComponent),
        canDeactivate: [formDirtyGuard],
      },
    ],
  },
  { path: 'centro-control', loadComponent: placeholder },
  { path: 'mask-manager', loadComponent: placeholder },
];

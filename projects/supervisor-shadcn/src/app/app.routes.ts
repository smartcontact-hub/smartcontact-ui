import type { Routes, UrlMatcher } from '@angular/router';

import { avisarDeCambios } from './core/confirmar';

/** La lista y la conversación abierta son la misma página: al pasar de una a otra no se pierden ni la pestaña ni los filtros. */
const conversaciones: UrlMatcher = (trozos) =>
  trozos[0]?.path === 'conversaciones' && trozos.length <= 2 ? { consumed: trozos, ...(trozos[1] ? { posParams: { id: trozos[1] } } : {}) } : null;

export const RUTAS: Routes = [
  { path: 'entrar', title: 'Entrar', loadComponent: () => import('./paginas/entrar').then((m) => m.Entrar) },
  {
    path: '',
    loadComponent: () => import('./layout/marco').then((m) => m.Marco),
    children: [
      { path: '', pathMatch: 'full', title: 'Ahora', loadComponent: () => import('./paginas/ahora/ahora').then((m) => m.Ahora) },
      { matcher: conversaciones, title: 'Conversaciones', loadComponent: () => import('./paginas/conversaciones/conversaciones').then((m) => m.Conversaciones) },
      { path: 'analisis', title: 'Análisis', loadComponent: () => import('./paginas/analisis/analisis').then((m) => m.Analisis) },
      { path: 'recorridos', title: 'Recorridos', loadComponent: () => import('./paginas/recorridos/recorridos').then((m) => m.Recorridos) },
      { path: 'recorridos/:id', title: 'Recorrido', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/recorridos/recorrido').then((m) => m.RecorridoPagina) },
      { path: 'equipo', title: 'Personas', loadComponent: () => import('./paginas/equipo/personas').then((m) => m.Personas) },
      { path: 'equipo/turno', title: 'Turno', loadComponent: () => import('./paginas/equipo/turno').then((m) => m.TurnoPagina) },
      { path: 'equipo/colas', title: 'Colas', loadComponent: () => import('./paginas/equipo/colas').then((m) => m.Colas) },
      { path: 'equipo/colas/:id', title: 'Cola', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/equipo/cola').then((m) => m.ColaPagina) },
      { path: 'equipo/:id', title: 'Persona', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/equipo/persona').then((m) => m.PersonaPagina) },
      { path: 'automatizaciones', title: 'Automatizaciones', loadComponent: () => import('./paginas/automatizaciones/automatizaciones').then((m) => m.Automatizaciones) },
      { path: 'biblioteca', pathMatch: 'full', redirectTo: 'biblioteca/horarios' },
      { path: 'biblioteca/horarios/:id', title: 'Horario', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/biblioteca/horario').then((m) => m.HorarioPagina) },
      { path: 'biblioteca/:tipo', title: 'Biblioteca', loadComponent: () => import('./paginas/biblioteca/biblioteca').then((m) => m.Biblioteca) },
      { path: 'ajustes', pathMatch: 'full', redirectTo: 'ajustes/general' },
      { path: 'ajustes/:seccion', title: 'Ajustes', loadComponent: () => import('./paginas/ajustes/ajustes').then((m) => m.Ajustes) },
      { path: '**', title: 'No encontrada', loadComponent: () => import('./paginas/no-encontrada').then((m) => m.NoEncontrada) },
    ],
  },
];

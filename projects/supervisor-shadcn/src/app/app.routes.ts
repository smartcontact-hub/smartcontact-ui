import type { Routes, UrlMatcher } from '@angular/router';

import { avisarDeCambios } from './core/confirmar';

/** La lista y la conversación abierta son la misma página: al pasar de una a otra no se pierden ni la pestaña ni los filtros. */
const conversaciones: UrlMatcher = (trozos) =>
  trozos[0]?.path === 'conversaciones' && trozos.length <= 2 ? { consumed: trozos, ...(trozos[1] ? { posParams: { id: trozos[1] } } : {}) } : null;

/** Las cuatro preguntas de Análisis son la misma página: el grupo y las fechas elegidas se conservan de una a otra. */
const analisis: UrlMatcher = (trozos) =>
  trozos[0]?.path === 'analisis' && (trozos.length === 1 || (trozos.length === 2 && ['motivos', 'horas', 'ley'].includes(trozos[1].path))) ? { consumed: trozos, ...(trozos[1] ? { posParams: { vista: trozos[1] } } : {}) } : null;

const ANTES: Readonly<Record<string, string>> = { respuestas: 'plantillas', correo: 'email', motivos: 'tipificaciones', frases: 'intenciones', datos: 'entidades' };

export const RUTAS: Routes = [
  { path: 'entrar', title: 'Entrar', loadComponent: () => import('./paginas/entrar').then((m) => m.Entrar) },
  {
    path: '',
    loadComponent: () => import('./layout/marco').then((m) => m.Marco),
    children: [
      { path: '', pathMatch: 'full', title: 'Ahora', loadComponent: () => import('./paginas/ahora/ahora').then((m) => m.Ahora) },
      { matcher: conversaciones, title: 'Conversaciones', loadComponent: () => import('./paginas/conversaciones/conversaciones').then((m) => m.Conversaciones) },
      { matcher: analisis, title: 'Análisis', loadComponent: () => import('./paginas/analisis/analisis').then((m) => m.Analisis) },
      { path: 'recorridos', title: 'Recorridos', loadComponent: () => import('./paginas/recorridos/recorridos').then((m) => m.Recorridos) },
      { path: 'recorridos/:id', title: 'Recorrido', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/recorridos/recorrido').then((m) => m.RecorridoPagina) },
      { path: 'equipo', title: 'Personas', loadComponent: () => import('./paginas/equipo/personas').then((m) => m.Personas) },
      { path: 'equipo/turno', title: 'Turno', loadComponent: () => import('./paginas/equipo/turno').then((m) => m.TurnoPagina) },
      { path: 'equipo/grupos', title: 'Grupos', loadComponent: () => import('./paginas/equipo/colas').then((m) => m.Colas) },
      { path: 'equipo/grupos/:id', title: 'Grupo', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/equipo/cola').then((m) => m.ColaPagina) },
      { path: 'equipo/colas/:id', redirectTo: 'equipo/grupos/:id' },
      { path: 'equipo/colas', redirectTo: 'equipo/grupos' },
      { path: 'equipo/:id', title: 'Persona', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/equipo/persona').then((m) => m.PersonaPagina) },
      { path: 'automatizaciones', title: 'Automatizaciones', loadComponent: () => import('./paginas/automatizaciones/automatizaciones').then((m) => m.Automatizaciones) },
      { path: 'repositorios', pathMatch: 'full', redirectTo: 'repositorios/agendas' },
      { path: 'repositorios/horarios/:id', title: 'Horario', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/repositorios/horario').then((m) => m.HorarioPagina) },
      { path: 'repositorios/festivos/:id', title: 'Festivos', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/repositorios/festivos').then((m) => m.FestivosPagina) },
      { path: 'repositorios/email/:id', title: 'Cuenta de correo', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/repositorios/email').then((m) => m.CuentaDeCorreo) },
      { path: 'repositorios/plantillas/:id', title: 'Plantilla', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/repositorios/plantilla').then((m) => m.PlantillaPagina) },
      { path: 'repositorios/tipificaciones/:id', title: 'Tipificación', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/repositorios/tipificacion').then((m) => m.TipificacionPagina) },
      { path: 'repositorios/agendas/:id', title: 'Agenda', canDeactivate: [avisarDeCambios], loadComponent: () => import('./paginas/repositorios/agenda').then((m) => m.AgendaPagina) },
      { path: 'repositorios/:tipo', title: 'Repositorios', loadComponent: () => import('./paginas/repositorios/lista').then((m) => m.Repositorio) },
      // Los enlaces de la primera versión, cuando se llamaba Biblioteca.
      { path: 'biblioteca/horarios/:id', redirectTo: '/repositorios/horarios/:id' },
      { path: 'biblioteca/:tipo', redirectTo: ({ params }) => `/repositorios/${ANTES[params['tipo']] ?? params['tipo']}` },
      { path: 'biblioteca', redirectTo: '/repositorios' },
      { path: 'ajustes', pathMatch: 'full', redirectTo: 'ajustes/general' },
      { path: 'ajustes/design-system', title: 'Design system', loadComponent: () => import('./paginas/ajustes/diseno').then((m) => m.Diseno) },
      { path: 'ajustes/:seccion', title: 'Ajustes', loadComponent: () => import('./paginas/ajustes/ajustes').then((m) => m.Ajustes) },
      { path: '**', title: 'No encontrada', loadComponent: () => import('./paginas/no-encontrada').then((m) => m.NoEncontrada) },
    ],
  },
];

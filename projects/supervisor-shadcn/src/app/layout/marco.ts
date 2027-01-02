import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';
import { HlmSidebarImports, HlmSidebarService } from '@spartan-ng/helm/sidebar';

import { cuantos } from '@app/core/formato';
import { Bandeja } from '@app/core/bandeja';
import { Mundo } from '@app/core/mundo';
import { Refuerzos } from '@app/core/refuerzos';
import { type Modo, Tema } from '@app/core/tema';
import { Atencion } from '@app/paginas/ahora/atencion';
import { Cara } from '@app/comun/piezas';

import { Buscador } from './buscador';
import { Reloj } from './reloj';

@Component({
  selector: 'app-marco',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgIcon, HlmButton, HlmSidebarImports, HlmDropdownMenuImports, HlmKbdImports, Cara, Buscador, Reloj],
  host: { '(document:keydown)': 'tecla($event)' },
  template: `
    <div hlmSidebarWrapper class="bg-sidebar">
      <a href="#contenido" class="bg-background text-foreground sr-only z-50 rounded-lg px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Ir al contenido</a>
      <hlm-sidebar variant="inset" collapsible="icon">
        <hlm-sidebar-header>
          <a routerLink="/" class="focus-visible:ring-sidebar-ring flex h-10 items-center gap-2.5 rounded-lg px-2 outline-none group-data-[collapsible=icon]:px-0 focus-visible:ring-2" (click)="cerrar()">
            <svg viewBox="0 0 24 24" class="size-7 shrink-0 group-data-[collapsible=icon]:mx-auto" fill="none" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
              <path d="M5 6c0 7 14 5 14 12" stroke="var(--sidebar-primary)" />
              <path d="M19 6c0 7-14 5-14 12" stroke="currentColor" opacity=".55" />
              <circle cx="5" cy="5" r="2" fill="var(--sidebar-primary)" stroke="none" /><circle cx="19" cy="5" r="2" fill="currentColor" stroke="none" opacity=".55" />
            </svg>
            <span class="text-[15px] font-medium tracking-tight group-data-[collapsible=icon]:hidden">Smart Contact</span>
          </a>
          <button type="button" class="bg-sidebar-accent/60 hover:bg-sidebar-accent text-sidebar-muted focus-visible:ring-sidebar-ring flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm outline-none transition-[background-color] duration-150 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 focus-visible:ring-2" (click)="abrirBuscador()" aria-label="Buscar">
            <ng-icon name="lucideSearch" class="text-base" />
            <span class="group-data-[collapsible=icon]:hidden">Buscar</span>
            <kbd class="ms-auto hidden font-sans text-xs md:inline group-data-[collapsible=icon]:hidden">{{ mac ? '⌘K' : 'Ctrl K' }}</kbd>
          </button>
        </hlm-sidebar-header>
        <hlm-sidebar-content class="sin-barra">
          @for (grupo of menu; track $index) {
            <hlm-sidebar-group>
              <nav [attr.aria-label]="grupo.nombre">
                <ul hlmSidebarMenu>
                  @for (e of grupo.entradas; track e.ruta) {
                    <li hlmSidebarMenuItem>
                      <a hlmSidebarMenuButton class="h-9 text-[15px] md:h-8 md:text-sm" [routerLink]="e.ruta" routerLinkActive #act="routerLinkActive" [routerLinkActiveOptions]="e.ruta === '/' ? exacta : { exact: false }" [isActive]="act.isActive" [attr.aria-current]="act.isActive ? 'page' : null" [tooltip]="e.nombre" (click)="cerrar()">
                        <ng-icon [name]="e.icono" [class]="act.isActive ? 'text-sidebar-primary' : ''" />
                        <span>{{ e.nombre }}</span>
                        @if (aviso(e.ruta); as n) {
                          <span class="bg-sidebar-primary text-sidebar-primary-foreground ms-auto min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-medium tabular-nums group-data-[collapsible=icon]:hidden" [attr.aria-label]="n + ' pendientes'">{{ n }}</span>
                        }
                      </a>
                    </li>
                  }
                </ul>
              </nav>
            </hlm-sidebar-group>
          }
        </hlm-sidebar-content>
        <hlm-sidebar-footer>
          <ul hlmSidebarMenu>
            <li hlmSidebarMenuItem>
              <button hlmSidebarMenuButton size="lg" [hlmDropdownMenuTrigger]="cuenta" side="top" align="start">
                <app-cara nombre="Mario Vidal" class="[&_[data-slot=avatar-fallback]]:bg-sidebar-accent [&_[data-slot=avatar-fallback]]:text-sidebar-foreground" />
                <span class="grid min-w-0 flex-1 text-left leading-tight"><span class="truncate text-sm font-medium">Mario Vidal</span><span class="text-sidebar-muted truncate text-xs">Supervisor</span></span>
                <ng-icon name="lucideChevronsUpDown" class="text-sidebar-muted ms-auto" />
              </button>
            </li>
          </ul>
        </hlm-sidebar-footer>
      </hlm-sidebar>

      <main hlmSidebarInset class="min-w-0 md:border md:border-transparent">
        <header class="flex h-14 shrink-0 items-center gap-1 px-3 md:h-12 md:px-4">
          <button hlmSidebarTrigger class="text-muted-foreground" aria-label="Mostrar u ocultar el menú"></button>
          <app-reloj class="ms-auto" />
        </header>
        <div id="contenido" tabindex="-1" class="flex min-w-0 flex-1 flex-col outline-none">
          <router-outlet />
        </div>
      </main>
    </div>

    <app-buscador [(abierto)]="buscando" />

    <ng-template #cuenta>
      <hlm-dropdown-menu class="w-56">
        <hlm-dropdown-menu-label>Aspecto</hlm-dropdown-menu-label>
        @for (m of modos; track m.id) {
          <button hlmDropdownMenuRadio [checked]="tema.modo() === m.id" (triggered)="tema.modo.set(m.id)"><hlm-dropdown-menu-radio-indicator /><ng-icon [name]="m.icono" />{{ m.nombre }}</button>
        }
        <hlm-dropdown-menu-separator />
        <hlm-dropdown-menu-group>
          <a hlmDropdownMenuItem routerLink="/ajustes/apariencia" (click)="cerrar()"><ng-icon name="lucidePalette" />Cambiar el color</a>
          <a hlmDropdownMenuItem routerLink="/ajustes/historial" (click)="cerrar()"><ng-icon name="lucideHistory" />Cambios recientes</a>
          <a hlmDropdownMenuItem routerLink="/entrar"><ng-icon name="lucideLogOut" />Salir</a>
        </hlm-dropdown-menu-group>
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class Marco {
  private readonly lateral = inject(HlmSidebarService);
  private readonly mundo = inject(Mundo);
  private readonly atencion = inject(Atencion);
  private readonly bandeja = inject(Bandeja);
  private readonly router = inject(Router);
  protected readonly tema = inject(Tema);
  protected readonly buscando = signal(false);
  protected readonly mac = /Mac|iPhone|iPad/.test(navigator.platform);

  protected readonly exacta = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' } as const;
  protected readonly menu = [
    {
      nombre: 'Operación',
      entradas: [
        { ruta: '/', nombre: 'Ahora', icono: 'lucideHeadphones' },
        { ruta: '/conversaciones', nombre: 'Conversaciones', icono: 'lucideInbox' },
        { ruta: '/analisis', nombre: 'Análisis', icono: 'lucideChartColumn' },
      ],
    },
    {
      nombre: 'Configuración',
      entradas: [
        { ruta: '/recorridos', nombre: 'Recorridos', icono: 'lucideWorkflow' },
        { ruta: '/equipo', nombre: 'Equipo', icono: 'lucideUsersRound' },
        { ruta: '/automatizaciones', nombre: 'Automatizaciones', icono: 'lucideZap' },
        { ruta: '/biblioteca', nombre: 'Biblioteca', icono: 'lucideLibrary' },
        { ruta: '/ajustes', nombre: 'Ajustes', icono: 'lucideSettings' },
      ],
    },
  ];
  protected readonly modos: readonly { id: Modo; nombre: string; icono: string }[] = [
    { id: 'claro', nombre: 'Claro', icono: 'lucideSun' },
    { id: 'oscuro', nombre: 'Oscuro', icono: 'lucideMoon' },
    { id: 'sistema', nombre: 'Como el sistema', icono: 'lucideMonitor' },
  ];

  private readonly avisos = computed<Readonly<Record<string, number>>>(() => ({ '/': this.atencion.avisos().length, '/conversaciones': this.bandeja.porRevisar().length }));
  protected aviso = (ruta: string) => this.avisos()[ruta] ?? 0;

  constructor() {
    // Los refuerzos se acaban solos aunque nadie esté mirando la pantalla de Ahora.
    inject(Refuerzos);
    // El título de la pestaña avisa de la cola aunque estés en otra cosa.
    effect(() => {
      const n = this.mundo.esperando().length;
      const pagina = this.router.routerState.snapshot.root.firstChild?.firstChild?.title ?? 'Smart Contact';
      document.title = n ? `(${n}) ${cuantos(n, 'espera', 'esperan')}` : `${pagina} | Smart Contact`;
    });
  }

  protected cerrar(): void {
    if (this.lateral.isMobile()) this.lateral.setOpenMobile(false);
  }
  protected abrirBuscador(): void {
    this.cerrar();
    this.buscando.set(true);
  }
  protected tecla(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.buscando.update((v) => !v);
    }
  }
}

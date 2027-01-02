import { afterNextRender, Component, computed, DestroyRef, effect, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterOutlet } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSidebarImports, HlmSidebarService } from '@spartan-ng/helm/sidebar';

import { recordada } from '@app/core/almacen';
import { Bandeja } from '@app/core/bandeja';
import { Mundo } from '@app/core/mundo';
import { Aqui, MAPA } from '@app/core/mapa';
import { Refuerzos } from '@app/core/refuerzos';
import { esMac } from '@app/core/teclas';
import { type Modo, Tema } from '@app/core/tema';
import { Cifra } from '@app/comun/cifra';
import { Cara } from '@app/comun/piezas';

import { Bienvenida } from './bienvenida';
import { Buscador } from './buscador';
import { PanelSeccion } from './panel-seccion';
import { Reloj } from './reloj';

@Component({
  selector: 'app-marco',
  imports: [RouterOutlet, RouterLink, NgIcon, HlmSidebarImports, HlmDropdownMenuImports, Cara, Cifra, Bienvenida, Buscador, PanelSeccion, Reloj],
  host: { '(document:keydown)': 'tecla($event)' },
  template: `
    <div hlmSidebarWrapper class="bg-sidebar">
      <a href="#contenido" class="bg-background text-foreground sr-only z-50 rounded-lg px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Ir al contenido</a>
      <hlm-sidebar variant="inset" collapsible="icon">
        <hlm-sidebar-header role="banner">
          <a routerLink="/" class="focus-visible:ring-sidebar-ring flex h-10 items-center gap-2.5 rounded-lg px-2 outline-none group-data-[collapsible=icon]:px-0 focus-visible:ring-2" aria-label="Smart Contact, ir a Ahora" (click)="cerrar()">
            <span class="marca marca-isotipo size-8 shrink-0 group-data-[collapsible=icon]:mx-auto" aria-hidden="true"></span>
            <span class="marca marca-logotipo h-9 w-[7.6rem] group-data-[collapsible=icon]:hidden" aria-hidden="true"></span>
          </a>
          <button type="button" class="bg-sidebar-accent/60 hover:bg-sidebar-accent text-sidebar-muted focus-visible:ring-sidebar-ring flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm outline-none transition-[background-color] duration-150 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 focus-visible:ring-2" (click)="abrirBuscador()" aria-label="Buscar">
            <ng-icon name="lucideSearch" class="text-base" />
            <span class="group-data-[collapsible=icon]:hidden">Buscar</span>
            <kbd class="ms-auto hidden font-sans text-xs md:inline group-data-[collapsible=icon]:hidden">{{ mac ? '⌘K' : 'Ctrl K' }}</kbd>
          </button>
        </hlm-sidebar-header>
        <hlm-sidebar-content class="sin-barra desliza desliza-menu mask-b-from-[calc(100%-1.5rem)]">
          @for (grupo of menu; track $index) {
            <hlm-sidebar-group>
              <nav [attr.aria-label]="$first ? 'Operación' : 'Configuración'">
                <ul hlmSidebarMenu>
                  @for (s of grupo; track s.ruta) {
                    @let activa = aqui.seccion() === s;
                    <li hlmSidebarMenuItem>
                      <a hlmSidebarMenuButton class="h-9 text-[15px] md:h-8 md:text-sm" [routerLink]="s.ruta" [isActive]="activa && (!s.dentro || !!s.panel || plegado())" [attr.aria-current]="activa ? (s.dentro ? 'true' : 'page') : null" [attr.data-guia]="s.ruta" [tooltip]="s.nombre" (click)="!s.dentro && cerrar()">
                        <ng-icon [name]="s.icono" [class]="activa ? 'text-sidebar-primary' : ''" />
                        <span [class.font-medium]="activa">{{ s.nombre }}</span>
                        @if (aviso(s.ruta); as n) {
                          <span class="bg-sidebar-primary absolute top-1 right-1 hidden size-1.5 rounded-full group-data-[collapsible=icon]:block" aria-hidden="true"></span>
                          <span class="bg-sidebar-primary text-sidebar-primary-foreground ms-auto min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-medium group-data-[collapsible=icon]:hidden" [attr.aria-label]="n + ' pendientes'"><app-cifra [valor]="n" /></span>
                        }
                      </a>
                      @if (activa && s.dentro; as dentro) {
                        <ul hlmSidebarMenuSub class="despliega my-0.5 gap-0" [class.xl:hidden]="s.panel">
                          @for (x of dentro; track x.ruta; let i = $index) {
                            <li hlmSidebarMenuSubItem [class.mt-2]="i > 0 && x.grupo !== dentro[i - 1].grupo">
                              <a hlmSidebarMenuSubButton class="h-8 md:h-7" [routerLink]="x.ruta" [isActive]="aqui.pagina() === x" [attr.aria-current]="aqui.pagina() === x ? 'page' : null" (click)="cerrar()"><span>{{ x.nombre }}</span></a>
                            </li>
                          }
                        </ul>
                      }
                    </li>
                  }
                </ul>
              </nav>
            </hlm-sidebar-group>
          }
        </hlm-sidebar-content>
        <hlm-sidebar-footer role="region" aria-label="La hora y tu cuenta">
          <ul hlmSidebarMenu>
            <li hlmSidebarMenuItem><app-reloj /></li>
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

      <main hlmSidebarInset class="min-w-0 md:h-[calc(100svh-1rem)] md:flex-row md:overflow-hidden">
        @if (aqui.seccion()?.panel) { <app-panel-seccion class="max-xl:hidden" /> }
        <div #contenido id="contenido" tabindex="-1" class="flex min-w-0 flex-1 flex-col outline-none max-md:pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:min-h-0 md:overflow-y-auto">
          <router-outlet />
        </div>
      </main>
    </div>

    <nav class="bg-background/90 supports-backdrop-filter:bg-background/80 fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Secciones">
      @for (s of abajo; track s.ruta) {
        @let activa = aqui.seccion() === s;
        <a [routerLink]="s.ruta" [attr.aria-current]="activa ? 'page' : null" [attr.data-guia]="s.ruta" class="focus-visible:ring-ring/50 relative flex h-15 flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none transition-[color,scale] duration-150 active:scale-95 focus-visible:ring-3 focus-visible:ring-inset" [class]="activa ? 'text-primary' : 'text-muted-foreground'">
          <span class="relative flex"><ng-icon [name]="s.icono" class="text-[22px]" />
            @if (aviso(s.ruta); as n) { <span class="bg-sidebar-primary text-sidebar-primary-foreground ring-background absolute -top-1 left-4.5 min-w-4.5 rounded-full px-1 text-center text-[11px] leading-4.5 ring-2" [attr.aria-label]="n + ' pendientes'"><app-cifra [valor]="n" /></span> }
          </span>{{ s.nombre }}
        </a>
      }
      <button type="button" data-guia="menu" class="focus-visible:ring-ring/50 flex h-15 flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none transition-[color,scale] duration-150 active:scale-95 focus-visible:ring-3 focus-visible:ring-inset" [class]="enElMenu() ? 'text-primary' : 'text-muted-foreground'" (click)="menuMovil()" aria-haspopup="dialog"><ng-icon name="lucideMenu" class="text-[22px]" />Menú</button>
    </nav>

    <p class="sr-only" aria-live="polite">{{ anuncio() }}</p>
    <app-buscador [(abierto)]="buscando" />
    <app-bienvenida [(abierta)]="bienvenida" />

    <ng-template #cuenta>
      <hlm-dropdown-menu class="w-56">
        <hlm-dropdown-menu-label>Aspecto</hlm-dropdown-menu-label>
        @for (m of modos; track m.id) {
          <button hlmDropdownMenuRadio [checked]="tema.modo() === m.id" (triggered)="tema.modo.set(m.id)"><hlm-dropdown-menu-radio-indicator /><ng-icon [name]="m.icono" />{{ m.nombre }}</button>
        }
        <hlm-dropdown-menu-separator />
        <hlm-dropdown-menu-group>
          <a hlmDropdownMenuItem routerLink="/ajustes/apariencia" (click)="cerrar()"><ng-icon name="lucidePalette" />Cambiar el color</a>
          <button hlmDropdownMenuItem (triggered)="verBienvenida()"><ng-icon name="lucideSparkles" />Ver la bienvenida</button>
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
  private readonly bandeja = inject(Bandeja);
  private readonly router = inject(Router);
  protected readonly tema = inject(Tema);
  protected readonly buscando = signal(false);
  protected readonly bienvenida = signal(false);
  private readonly bienvenidaVista = recordada('bienvenida-vista', false);
  protected readonly mac = esMac;

  protected readonly aqui = inject(Aqui);
  protected readonly plegado = computed(() => !this.lateral.isMobile() && !this.lateral.open());
  protected readonly menu = MAPA;
  /** En el móvil, abajo van las tres que se usan de pie; el resto, en Menú. */
  protected readonly abajo = MAPA.flat().filter((s) => ['/', '/conversaciones', '/equipo'].includes(s.ruta));
  protected readonly enElMenu = computed(() => !this.abajo.some((s) => s === this.aqui.seccion()));
  protected readonly modos: readonly { id: Modo; nombre: string; icono: string }[] = [
    { id: 'claro', nombre: 'Claro', icono: 'lucideSun' },
    { id: 'oscuro', nombre: 'Oscuro', icono: 'lucideMoon' },
    { id: 'sistema', nombre: 'Como el sistema', icono: 'lucideMonitor' },
  ];

  /** Contar lo que queda por revisar pide repasar la semana: primero se pinta la pantalla. */
  private readonly pintado = signal(false);
  private readonly avisos = computed<Readonly<Record<string, number>>>(() => ({ '/': this.mundo.esperando().length, '/conversaciones': this.pintado() ? this.bandeja.porRevisar().length : 0 }));
  protected aviso = (ruta: string) => this.avisos()[ruta] ?? 0;

  constructor() {
    // Los refuerzos se acaban solos aunque nadie esté mirando la pantalla de Ahora.
    inject(Refuerzos);
    afterNextRender(() => setTimeout(() => this.pintado.set(true), 60));
    this.recogeSiEsEstrecho();
    this.recuerdaDondeIba();
    this.daLaBienvenida();
    // El título de la pestaña avisa del grupo aunque estés en otra cosa.
    effect(() => {
      const n = this.mundo.esperando().length;
      document.title = `${n ? `(${n}) ` : ''}${[this.aqui.nombre(), 'Smart Contact'].filter(Boolean).join(' | ')}`;
    });
    this.diceDondeEsta();
  }

  /** Al cambiar de página se dice su nombre a quien usa lector de pantalla, y el teclado sigue desde ahí y no desde el principio. */
  protected readonly anuncio = signal('');
  private diceDondeEsta(): void {
    let primera = true;
    effect((alSalir) => {
      this.aqui.ruta();
      if (primera) {
        primera = false;
        return;
      }
      const espera = setTimeout(() => {
        this.anuncio.set(this.aqui.nombre());
        if (document.activeElement === document.body) this.hoja().nativeElement.focus({ preventScroll: true });
      }, 400);
      alSalir(() => clearTimeout(espera));
    });
  }

  /** En una tableta de pie el menú entero se come un tercio de la pantalla: va recogido mientras no lo abran. */
  private recogeSiEsEstrecho(): void {
    const estrecho = matchMedia('(min-width: 48rem) and (max-width: 63.98rem)');
    if (estrecho.matches) this.lateral.setOpen(false);
    const cambia = (e: MediaQueryListEvent) => this.lateral.setOpen(!e.matches);
    estrecho.addEventListener('change', cambia);
    inject(DestroyRef).onDestroy(() => estrecho.removeEventListener('change', cambia));
  }

  /** En el escritorio se desplaza la hoja, no la ventana: al volver atrás se queda donde estaba. */
  private readonly hoja = viewChild.required<ElementRef<HTMLElement>>('contenido');
  private recuerdaDondeIba(): void {
    const sitios = new Map<number, number>();
    let actual = 0;
    let volver: number | null = null;
    let antes = '';
    const sub = this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        sitios.set(actual, this.hoja().nativeElement.scrollTop);
        volver = e.restoredState?.navigationId ?? null;
      }
      if (!(e instanceof NavigationEnd)) return;
      actual = e.id;
      const ruta = e.urlAfterRedirects.split('?')[0];
      if (ruta === antes) return;
      antes = ruta;
      const y = volver == null ? 0 : (sitios.get(volver) ?? 0);
      requestAnimationFrame(() => this.hoja().nativeElement.scrollTo({ top: y }));
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  /** La primera vez, y solo si se entra por Ahora: quien abre un enlace a otra cosa viene a otra cosa. */
  private daLaBienvenida(): void {
    const pedida = new URLSearchParams(location.search).has('bienvenida');
    if (!pedida && (navigator.webdriver || this.bienvenidaVista() || location.pathname !== '/')) return;
    this.bienvenidaVista.set(true);
    setTimeout(() => this.bienvenida.set(true), 700);
  }
  protected async verBienvenida(): Promise<void> {
    this.cerrar();
    await this.router.navigateByUrl('/');
    setTimeout(() => this.bienvenida.set(true), 300);
  }

  protected menuMovil(): void {
    this.lateral.setOpenMobile(true);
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

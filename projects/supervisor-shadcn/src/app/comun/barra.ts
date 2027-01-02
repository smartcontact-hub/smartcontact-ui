import { booleanAttribute, Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmBreadcrumbImports } from '@spartan-ng/helm/breadcrumb';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSidebarImports, HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

import { sinPunto } from '@app/core/formato';
import { Aqui } from '@app/core/mapa';
import { esMac } from '@app/core/teclas';

/**
 * La barra de arriba, igual en todas las pantallas: dónde estás a la izquierda y la acción principal a la derecha.
 * Si la página tiene cambios, ahí sale «Guardar» (o lo que toque: «Publicar», «Avisar»).
 */
@Component({
  selector: 'app-barra',
  imports: [RouterLink, NgIcon, HlmButton, HlmBreadcrumbImports, HlmDropdownMenuImports, HlmKbdImports, HlmSeparatorImports, HlmSidebarImports, HlmTooltipImports],
  host: {
    class: 'bg-background/85 supports-backdrop-filter:bg-background/75 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-4 backdrop-blur-md md:h-13',
    role: 'banner',
    '(document:keydown)': 'tecla($event)',
  },
  template: `
    <button hlmSidebarTrigger class="text-muted-foreground -ms-1.5 max-md:hidden" [class.xl:hidden]="aqui.seccion()?.panel" aria-label="Mostrar u ocultar el menú"></button>
    <hlm-separator orientation="vertical" class="me-1.5 h-4! self-center! max-md:hidden" [class.xl:hidden]="aqui.seccion()?.panel" />
    @if (aqui.ficha()) {
      <a hlmBtn variant="ghost" class="-ms-2.5 max-w-40 gap-1 px-1.5 md:hidden" [routerLink]="aqui.pagina()?.ruta" queryParamsHandling="preserve"><ng-icon name="lucideChevronLeft" class="text-lg" /><span class="truncate" [class.sr-only]="corta()">{{ aqui.pagina()?.nombre }}</span></a>
    }
    <nav hlmBreadcrumb aria-label="Dónde estás" class="min-w-0" [class.max-md:hidden]="aqui.ficha()">
      <ol hlmBreadcrumbList class="flex-nowrap">
        @if (aqui.seccion(); as s) {
          @if (s !== aqui.pagina()) {
            <li hlmBreadcrumbItem class="max-md:hidden" [class.xl:hidden]="s.panel"><a hlmBreadcrumbLink [link]="s.ruta">{{ s.nombre }}</a></li>
            <li hlmBreadcrumbSeparator class="max-md:hidden" [class.xl:hidden]="s.panel"></li>
          }
          @if (aqui.pagina(); as p) {
            <li hlmBreadcrumbItem class="min-w-0">
              @if (aqui.ficha()) { <a hlmBreadcrumbLink [link]="p.ruta" queryParamsHandling="preserve">{{ p.nombre }}</a> }
              @else {
                <h1 class="text-foreground min-w-0 text-base font-medium tracking-tight md:text-sm" aria-current="page">
                  <span class="block truncate" [class]="s.dentro ? (plegado() ? 'hidden ' + (s.panel ? 'xl:block' : '') : 'max-md:hidden') : ''">{{ p.nombre }}</span>
                  @if (s.dentro) {
                    <button hlmBtn variant="ghost" class="text-foreground -ms-2 gap-1 px-2 text-base tracking-tight md:text-sm" [class]="plegado() ? (s.panel ? 'xl:hidden' : '') : 'md:hidden'" [hlmDropdownMenuTrigger]="hermanas" align="start" [attr.aria-label]="p.nombre + ', cambiar'">{{ p.nombre }}<ng-icon name="lucideChevronDown" class="text-muted-foreground" /></button>
                  }
                </h1>
              }
            </li>
          }
        }
      </ol>
    </nav>
    <ng-content select="[titulo]" />
    @if (texto() && !aqui.ficha()) { <p class="text-muted-foreground ms-1.5 min-w-0 truncate text-sm max-lg:hidden">{{ texto() }}</p> }

    <div class="ms-auto flex shrink-0 items-center gap-1.5">
      @if (cambiado()) {
        @if (aviso()) { <span class="text-muted-foreground entra pe-1 text-sm max-lg:hidden">{{ aviso() }}</span> }
        <button hlmBtn variant="ghost" class="entra" (click)="descarta.emit()">Descartar</button>
        <button hlmBtn class="entra" [disabled]="!valido()" [title]="valido() ? '' : falta()" [hlmTooltip]="atajo" position="bottom" (click)="guardar()">{{ accion() }}</button>
      } @else if (hecho()) {
        <span class="text-success-ink entra inline-flex h-8 items-center gap-1.5 px-2.5 text-sm font-medium" role="status"><ng-icon name="lucideCheck" class="visto text-base" />{{ alHacerlo() }}</span>
      }
      <ng-content />
    </div>

    <ng-template #atajo><span class="flex items-center gap-2">{{ accion() }} <kbd hlmKbd>{{ mac ? '⌘ S' : 'Ctrl S' }}</kbd></span></ng-template>
    <ng-template #hermanas>
      <hlm-dropdown-menu class="w-60">
        @for (x of aqui.seccion()?.dentro ?? []; track x.ruta; let i = $index, xs = $count) {
          @if (i && x.grupo !== aqui.seccion()?.dentro?.[i - 1]?.grupo) { <hlm-dropdown-menu-separator /> }
          <a hlmDropdownMenuItem [routerLink]="x.ruta" class="min-h-10"><ng-icon [name]="x.icono" />{{ x.nombre }}@if (x === aqui.pagina()) { <ng-icon name="lucideCheck" class="ms-auto" /> }</a>
        }
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class Barra {
  protected readonly aqui = inject(Aqui);
  protected readonly mac = esMac;
  private readonly lateral = inject(HlmSidebarService);
  /** Con el menú recogido no se ven las páginas hermanas: se cambia desde aquí. */
  protected readonly plegado = computed(() => !this.lateral.isMobile() && !this.lateral.open());
  /** Una frase que ayuda a saber qué hay aquí; solo sale si cabe. */
  readonly texto = input('', { transform: sinPunto });
  readonly cambiado = input(false);
  readonly valido = input(true);
  /** Por qué no se puede guardar todavía. */
  readonly falta = input('');
  /** A qué más afecta guardar: «Cambia en 8 grupos a la vez». */
  readonly aviso = input('');
  readonly accion = input('Guardar');
  readonly alHacerlo = input('Guardado');
  /** En el móvil, la flecha de volver va sola porque el título ya ocupa la barra. */
  readonly corta = input(false, { transform: booleanAttribute });
  readonly guarda = output<void>();
  readonly descarta = output<void>();
  protected readonly hecho = signal(false);

  protected guardar(): void {
    if (!this.cambiado() || !this.valido()) return;
    this.guarda.emit();
    this.hecho.set(true);
    setTimeout(() => this.hecho.set(false), 1600);
  }
  protected tecla(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      this.guardar();
    }
  }
}

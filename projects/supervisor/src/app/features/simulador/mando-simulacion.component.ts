import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { ScButtonComponent, ScSelectButtonComponent } from '@smartcontact-hub/components';
import { ScIconComponent } from '@smartcontact-hub/icons';
import { TooltipModule } from 'primeng/tooltip';

import { instanteEnMadrid, momentoDe, type Velocidad, ZONA_DEL_MUNDO } from './reloj-simulado';
import { SimuladorService } from './simulador.service';

const OPCIONES_DE_VELOCIDAD: readonly { label: string; value: Velocidad }[] = [
  { label: 'Parado', value: 0 },
  { label: '×1', value: 1 },
  { label: '×10', value: 10 },
  { label: '×60', value: 60 },
];

/** El lunes de la semana del mundo, para los saltos («lunes a las 10:00»). */
function lunesDe(dia: string, diaDeLaSemana: number): string {
  const ms = instanteEnMadrid(dia, 12 * 60) - diaDeLaSemana * 86400000;
  return momentoDe(ms).dia;
}

const MAS_DIAS = (dia: string, n: number) => momentoDe(instanteEnMadrid(dia, 12 * 60) + n * 86400000).dia;

/**
 * EL MANDO DEL MUNDO (DD-283): la hora del mundo simulado, su velocidad y unos saltos para enseñar lo que pasa a otra
 * hora (abierto, cerrado por horario, fin de semana). No es de la app: es la herramienta de quien la enseña, y va en
 * la barra de arriba, junto al avatar, plegado en un botón de solo reloj que abre su panel debajo (respuesta pegada al
 * gesto). Un punto en el reloj avisa de que el mundo no va a la hora de verdad.
 * Con `?simulador=0` o en una prueba no sale.
 */
@Component({
  selector: 'sc-mando-simulacion',
  imports: [ScButtonComponent, ScSelectButtonComponent, ScIconComponent, TooltipModule],
  host: {
    'data-prueba': '',
    '(document:keydown.escape)': 'cerrar(true)',
    '(document:pointerdown)': 'fuera($event)',
  },
  template: `
    <button
      type="button"
      class="reloj"
      aria-controls="mando-simulacion"
      [attr.aria-expanded]="abierto()"
      [attr.aria-label]="'Mundo simulado: ' + hora() + ', ' + ritmo() + '. ' + (abierto() ? 'Cerrar el mando' : 'Abrir el mando')"
      [pTooltip]="abierto() ? '' : 'Mundo simulado: ' + hora() + ', ' + ritmo()"
      tooltipEvent="both"
      tooltipPosition="bottom"
      (click)="abierto.update((v) => !v)"
    >
      <sc-icon name="schedule" [size]="20" aria-hidden="true" />
      @if (inventado()) {
        <span class="reloj__aviso" aria-hidden="true"></span>
      }
    </button>

    @if (abierto()) {
      <!-- pieza nueva: DD-283, el mando del mundo simulado no es de la app: es la herramienta de quien la enseña, como la barra del modo prueba (DD-256). -->
      <section class="mando" id="mando-simulacion" aria-labelledby="mando-titulo">
        <header class="mando__cabecera">
          <h2 id="mando-titulo" class="sc-text-body-semibold">Mundo simulado</h2>
          <p class="mando__hora sc-text-body-regular">
            {{ hora() }}
            <span class="mando__ritmo sc-text-caption-semibold" [class.mando__ritmo--parado]="simulador.velocidad() === 0">{{ ritmo() }}</span>
          </p>
          <p class="mando__explica sc-text-caption-regular">
            Lo que cambias en Administración y Repositorios cambia lo que pasa desde esa hora.
          </p>
        </header>

        <div class="mando__bloque">
          <p id="mando-velocidad" class="mando__rotulo sc-text-caption-semibold">Velocidad</p>
          <sc-selectbutton
            size="sm"
            fluid
            ariaLabelledBy="mando-velocidad"
            [options]="velocidades"
            optionLabel="label"
            optionValue="value"
            [allowEmpty]="false"
            [value]="simulador.velocidad()"
            (valueChange)="simulador.cambiarVelocidad($any($event))"
          />
        </div>

        <div class="mando__bloque">
          <p class="mando__rotulo sc-text-caption-semibold">Ir a</p>
          <div class="mando__saltos">
            @for (s of saltos(); track s.label) {
              <sc-button size="sm" variant="secondary" appearance="outlined" [label]="s.label" (clicked)="ir(s.dia, s.minutos)" />
            }
          </div>
          <sc-button
            size="sm"
            variant="secondary"
            appearance="text"
            icon="history"
            label="Volver a la hora de verdad"
            (clicked)="simulador.volverAlAhora()"
          />
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: inline-flex;
    }
    .mando {
      background: var(--sc-bg-elevated);
      border: 1px solid var(--sc-border-subtle);
      box-shadow: var(--sc-shadow-popover);
      position: absolute;
      inset-block-start: calc(100% + var(--sc-spacing-0-5));
      inset-inline-end: 0;
      z-index: var(--sc-z-popover);
      inline-size: 22rem;
      max-inline-size: calc(100vw - var(--sc-spacing-2));
      display: flex;
      flex-direction: column;
      gap: var(--sc-spacing-1);
      padding: var(--sc-spacing-1) var(--sc-spacing-1-25) var(--sc-spacing-1-25);
      border-radius: var(--sc-radius-lg);
    }
    .mando h2,
    .mando p {
      margin: 0;
    }
    .mando__cabecera {
      display: flex;
      flex-direction: column;
      gap: var(--sc-spacing-0-25);
    }
    .mando__cabecera h2 {
      color: var(--sc-text-heading);
    }
    .mando__explica {
      color: var(--sc-text-secondary);
      text-wrap: pretty;
    }
    .mando__bloque {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--sc-spacing-0-5);
    }
    .mando__bloque sc-selectbutton {
      align-self: stretch;
    }
    .mando__rotulo {
      color: var(--sc-text-secondary);
    }
    .mando__saltos {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sc-spacing-0-5);
    }
    /* El ancho de un botón pequeño de solo icono del DS, como el de inicio de la barra. */
    .reloj {
      position: relative;
      inline-size: var(--sc-cmp-button-sm-icon-only-width);
      block-size: var(--sc-cmp-button-sm-icon-only-width);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      color: var(--sc-icon-subtle);
      background: transparent;
      border: 0;
      border-radius: var(--sc-radius-100);
      cursor: pointer;
    }
    .reloj:hover,
    .reloj[aria-expanded='true'] {
      background: var(--sc-bg-secondary-hover);
      color: var(--sc-text-secondary);
    }
    .reloj:focus-visible {
      outline: var(--sc-focus-ring-width) solid var(--sc-border-focus);
      outline-offset: var(--sc-focus-ring-offset);
    }
    /* El mundo no va a la hora de verdad (parado, acelerado o en otro momento): lo que se ve es un momento elegido. */
    .reloj__aviso {
      position: absolute;
      inset-block-start: var(--sc-spacing-0-25);
      inset-inline-end: var(--sc-spacing-0-25);
      inline-size: var(--sc-spacing-0-5);
      block-size: var(--sc-spacing-0-5);
      border-radius: var(--sc-radius-full);
      background: var(--sc-icon-warning);
      box-shadow: 0 0 0 var(--sc-spacing-0-125) var(--sc-bg-surface);
    }
    .mando__hora {
      display: flex;
      align-items: center;
      gap: var(--sc-spacing-0-5);
      color: var(--sc-text-primary);
      font-variant-numeric: tabular-nums;
    }
    .mando__ritmo {
      padding: 0 var(--sc-spacing-0-5);
      border-radius: var(--sc-radius-full);
      background: var(--sc-bg-subtle);
      color: var(--sc-text-secondary);
    }
    .mando__ritmo--parado {
      color: var(--sc-text-primary);
    }
  `,
})
export class MandoSimulacionComponent {
  protected readonly simulador = inject(SimuladorService);
  protected readonly velocidades = OPCIONES_DE_VELOCIDAD;
  protected readonly abierto = signal(false);

  /** «lun 14 dic, 10:42», en la hora de Madrid del mundo. */
  protected readonly hora = computed(() =>
    new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: ZONA_DEL_MUNDO })
      .format(new Date(this.simulador.ahora().ms))
      .replace(/\./g, ''),
  );

  /** Si lo que se ve es un momento elegido y no el de ahora: el reloj parado o acelerado, o más de un minuto desfasado. */
  protected readonly inventado = computed(() => this.simulador.velocidad() !== 1 || Math.abs(this.simulador.ahora().ms - Date.now()) > 60_000);

  protected readonly ritmo = computed(() => {
    const v = this.simulador.velocidad();
    return v === 0 ? 'Parado' : `×${v}`;
  });

  /** Los saltos de la semana del mundo: abierto, cerrado por la tarde y fin de semana. */
  protected readonly saltos = computed(() => {
    const { dia, diaDeLaSemana } = this.simulador.ahora();
    const lunes = lunesDe(dia, diaDeLaSemana);
    return [
      { label: 'Lunes 10:00', dia: lunes, minutos: 10 * 60 },
      { label: 'Lunes 19:30', dia: lunes, minutos: 19 * 60 + 30 },
      { label: 'Viernes 15:00', dia: MAS_DIAS(lunes, 4), minutos: 15 * 60 },
      { label: 'Sábado 11:00', dia: MAS_DIAS(lunes, 5), minutos: 11 * 60 },
    ];
  });

  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Cerrar el panel; con Esc, el foco vuelve a la píldora. */
  protected cerrar(devolverFoco = false): void {
    if (!this.abierto()) return;
    this.abierto.set(false);
    if (devolverFoco) this.anfitrion.nativeElement.querySelector<HTMLButtonElement>('.reloj')?.focus();
  }

  /** Un clic fuera del mando lo cierra (los globos del selector viven dentro). */
  protected fuera(e: PointerEvent): void {
    if (!this.anfitrion.nativeElement.contains(e.target as Node)) this.cerrar();
  }

  protected ir(dia: string, minutos: number): void {
    this.simulador.irA(dia, minutos);
  }
}

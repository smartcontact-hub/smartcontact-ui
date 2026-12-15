import { Component, computed, inject, output } from '@angular/core';
import { ScButtonComponent, ScSelectButtonComponent } from '@smartcontact-hub/components';

import { instanteEnMadrid, momentoDe, type Velocidad } from './reloj-simulado';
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
 * hora (abierto, cerrado por horario, fin de semana). No es de la app: es la herramienta de quien la enseña. Lo abre la
 * línea de estado del Dashboard (la que dice la hora de las cifras) y sale como una banda bajo su cabecera, en el flujo
 * de la página: empuja los widgets hacia abajo en vez de taparlos, y fuera del Dashboard no está.
 * Con `?simulador=0` o en una prueba no sale.
 */
@Component({
  selector: 'sc-mando-simulacion',
  imports: [ScButtonComponent, ScSelectButtonComponent],
  host: { 'data-prueba': '', '(keydown.escape)': 'cerrar.emit()' },
  template: `
    <!-- pieza nueva: DD-283, el mando del mundo simulado no es de la app: es la herramienta de quien la enseña, como la barra del modo prueba (DD-256). -->
    <section class="mando" id="mando-simulacion" aria-labelledby="mando-titulo">
      <div class="mando__cabecera">
        <h2 id="mando-titulo" class="sc-text-body-semibold">Mundo simulado</h2>
        <p class="mando__hora sc-text-body-regular">
          {{ simulador.horaCorta() }}
          <span class="mando__ritmo sc-text-caption-semibold" [class.mando__ritmo--parado]="simulador.velocidad() === 0">{{ simulador.ritmo() }}</span>
        </p>
        <p class="mando__explica sc-text-caption-regular">Lo que cambias en Administración y Repositorios cambia lo que pasa desde esa hora.</p>
      </div>

      <div class="mando__bloque">
        <p id="mando-velocidad" class="mando__rotulo sc-text-caption-semibold">Velocidad</p>
        <sc-selectbutton
          size="sm"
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
            <sc-button size="sm" variant="secondary" appearance="outlined" [label]="s.label" (clicked)="simulador.irA(s.dia, s.minutos)" />
          }
          <sc-button size="sm" variant="secondary" appearance="text" icon="history" label="Volver a la hora de verdad" (clicked)="simulador.volverAlAhora()" />
        </div>
      </div>

      <sc-button class="mando__cerrar" size="sm" variant="secondary" appearance="text" icon="close" ariaLabel="Cerrar el mando" (clicked)="cerrar.emit()" />
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .mando {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--sc-spacing-1) var(--sc-spacing-2);
      padding: var(--sc-spacing-1) var(--sc-spacing-1-25);
      background: var(--sc-bg-surface);
      border: 1px solid var(--sc-border-subtle);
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
      flex: 1 1 16rem;
      min-inline-size: 0;
    }
    .mando__cabecera h2 {
      color: var(--sc-text-heading);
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
    .mando__rotulo {
      color: var(--sc-text-secondary);
    }
    .mando__saltos {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sc-spacing-0-5);
    }
    .mando__cerrar {
      margin-inline-start: auto;
    }
  `,
})
export class MandoSimulacionComponent {
  protected readonly simulador = inject(SimuladorService);
  protected readonly velocidades = OPCIONES_DE_VELOCIDAD;
  /** Lo pide la cruz o Esc; quien lo abrió devuelve el foco a la línea de estado. */
  readonly cerrar = output();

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
}

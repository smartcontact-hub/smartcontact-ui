import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Uno de los seis sitios públicos que cubre este aviso. */
interface Sitio {
  readonly url: string;
  readonly que: string;
}

/**
 * Aviso legal de los seis sitios públicos del DS.
 *
 * Vive AQUÍ y no en cada app a propósito: `agent`, `cuscare` y `agent-mini` son réplicas
 * fieles de herramientas reales (DD-35) y un pie de «aviso legal» que el original no tiene
 * rompería justo lo que replican. sc-docs es el único con cromo propio, así que es el que
 * lo publica y el que enlaza; el texto habla de los seis.
 *
 * Todo lo que afirma esta página está MEDIDO en el repo, no supuesto: cero `document.cookie`
 * en el código de las apps, cero analítica, y desde el 2026-09-07 cero peticiones a un
 * tercero al cargar (las tipografías se sirven desde el propio bundle, ver `src/fonts.css`). Si
 * alguna de esas tres cosas cambia, esta página se queda MINTIENDO: es texto legal, no
 * decoración. Quien añada una analítica, una fuente remota, una cookie o una llamada a un
 * servicio, la actualiza.
 *
 * Pasó el 2026-11-04: «Pregunta a la IA» (`shared/ask-ai/`) empezó a enviar la pregunta a un
 * Worker (`workers/sc-docs-ask/`) y la página siguió diciendo durante 25 días que nada salía del
 * navegador. Desde el 2026-11-29 lo cuenta en su propio bloque, y `scripts/__tests__/aviso-legal.test.mjs`
 * (en `test:unit`) pone rojo una dirección del código de sc-docs a un servicio que este texto no nombre.
 */
@Component({
  selector: 'app-aviso-legal',
  standalone: true,
  templateUrl: './aviso-legal.component.html',
  styleUrl: './aviso-legal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvisoLegalComponent {
  protected readonly actualizado = '29 de noviembre de 2026';

  protected readonly sitios: readonly Sitio[] = [
    { url: 'sc-doc.pages.dev', que: 'esta vitrina del design system' },
    { url: 'sc-supervisor.pages.dev', que: 'el módulo de supervisión, con datos de demostración' },
    { url: 'sc-agent.pages.dev', que: 'réplica del escritorio del agente' },
    { url: 'sc-cuscare.pages.dev', que: 'réplica de la herramienta de tickets' },
    { url: 'sc-cuscare-ds.pages.dev', que: 'la herramienta de tickets hecha con el design system' },
    { url: 'agent-mini.pages.dev', que: 'réplica del dialpad reducido' },
  ];
}

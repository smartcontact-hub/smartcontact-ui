import { Component, DestroyRef, DOCUMENT, type ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ScSkeletonComponent } from '@smartcontact-hub/components';
import { ThemeService } from '@core/services/theme.service';

import { isScEmbedMessage, type ScEmbedMessage } from '../embed-protocol';

/**
 * LEY SAC — la página del Supervisor que aloja el monitor de BI. El iframe crece con su contenido para que el
 * scroll sea el de la página. La página solo pone el título y el tema: exportar y las definiciones viven dentro del
 * monitor, junto a lo suyo (DD-290).
 *
 * Hoy el iframe carga `/embed/ley-sac` (nuestra reinterpretación); en producción apuntará a la URL de BI.
 */
@Component({
  selector: 'sc-ley-sac-page',
  imports: [ScSkeletonComponent, TranslateModule],
  template: `
    <div class="page">
      <div class="page__inner page__inner--list ley-sac">
        <header class="ley-sac__head">
          <h1 class="page__heading sc-text-title-semibold">Ley SAC</h1>
        </header>
        <div class="ley-sac__body">
          @if (!ready()) {
            <div class="ley-sac__loading" aria-hidden="true">
              <sc-skeleton height="8rem" />
              <sc-skeleton height="14rem" />
              <sc-skeleton height="20rem" />
            </div>
          }
          <iframe
            class="ley-sac__frame"
            #frame
            [class.ley-sac__frame--ready]="ready()"
            src="/embed/ley-sac"
            [attr.aria-label]="'ley_sac.monitor' | translate"
            width="100%"
            height="720"
            [style.height.px]="height() || null"
            (load)="onLoad()"
          ></iframe>
        </div>
      </div>
    </div>
  `,
  styles: `
    .ley-sac__head {
      margin-block-end: var(--sc-spacing-1);
      .page__heading { margin: 0; }
    }
    .ley-sac__body {
      position: relative;
    }
    .ley-sac__loading {
      position: absolute;
      inset: 0 0 auto;
      display: flex;
      flex-direction: column;
      gap: var(--sc-spacing-1);
    }
    /* Nace con alto real y transparente, no oculto ni a 0: Chrome congela el render de un iframe sin área y su
     * ResizeObserver no llegaría a avisar nunca del alto (medido el 2026-12-04). */
    .ley-sac__frame {
      display: block;
      inline-size: 100%;
      block-size: 45rem;
      border: 0;
      background: transparent;
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    .ley-sac__frame--ready {
      opacity: 1;
    }
  `,
})
export class LeySacPageComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');

  protected readonly height = signal(0);
  protected readonly ready = signal(false);

  constructor() {
    const win = this.doc.defaultView;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== this.frame()?.nativeElement.contentWindow || !isScEmbedMessage(e.data)) return;
      if (e.data.type === 'sc-embed:height') {
        this.height.set(e.data.height);
        this.ready.set(true);
      }
    };
    win?.addEventListener('message', onMessage);
    inject(DestroyRef).onDestroy(() => win?.removeEventListener('message', onMessage));

    /* El tema del Supervisor manda: se reenvía cada vez que cambia. */
    effect(() => this.send({ type: 'sc-embed:theme', mode: this.theme.effectiveMode() }));
  }

  protected onLoad(): void {
    this.send({ type: 'sc-embed:theme', mode: this.theme.effectiveMode() });
  }

  private send(msg: ScEmbedMessage): void {
    this.frame()?.nativeElement.contentWindow?.postMessage(msg, '*');
  }
}

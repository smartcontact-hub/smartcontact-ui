import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  type ElementRef,
  type TemplateRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ScButtonComponent, ScCustomModalComponent, ScSkeletonComponent } from '@smartcontact-hub/components';
import { useTopbarActions } from '@core/layout/top-bar/use-topbar-actions';
import { ThemeService } from '@core/services/theme.service';

import { isScEmbedMessage, type ScEmbedDefinition, type ScEmbedMessage } from '../embed-protocol';

/**
 * LEY SAC — la página del Supervisor que aloja el monitor de BI. El iframe crece con su contenido para que el
 * scroll sea el de la página. La acción de la TopBar pide al monitor la descarga por `postMessage`.
 *
 * Hoy el iframe carga `/embed/ley-sac` (nuestra reinterpretación); en producción apuntará a la URL de BI.
 */
@Component({
  selector: 'sc-ley-sac-page',
  imports: [ScButtonComponent, ScCustomModalComponent, ScSkeletonComponent, TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #topbarActions>
      <sc-button
        class="top-bar__cta"
        variant="primary"
        icon="download"
        label="Descargar informe"
        [disabled]="!ready()"
        (clicked)="send({ type: 'sc-embed:download' })"
      />
    </ng-template>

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

    <!-- El modal que pide el monitor: aquí, fuera del iframe, para que se centre en la pantalla y la bloquee entera. -->
    @if (definitions(); as d) {
      <sc-custom-modal [visible]="true" (visibleChange)="!$event && definitions.set(null)" [title]="d.title" width="44rem" closeAriaLabel="Cerrar" dismissableMask>
        <dl class="ley-sac__defs">
          @for (item of d.items; track item.term) {
            <div class="ley-sac__def">
              <dt class="sc-text-body-semibold">{{ item.term }}</dt>
              <dd class="sc-text-body-regular">{{ item.description }}</dd>
              @if (item.note) {
                <dd class="ley-sac__def-note sc-text-caption-regular">{{ item.note }}</dd>
              }
            </div>
          }
        </dl>
      </sc-custom-modal>
    }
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
    .ley-sac__defs {
      display: flex;
      flex-direction: column;
      gap: var(--sc-spacing-1);
      margin: 0;
    }
    .ley-sac__def {
      display: flex;
      flex-direction: column;
      gap: var(--sc-spacing-0-25);
      dd { margin: 0; }
    }
    .ley-sac__def-note {
      color: var(--sc-text-secondary);
    }
  `,
})
export class LeySacPageComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);
  private readonly topbarActions = viewChild<TemplateRef<unknown>>('topbarActions');
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');

  protected readonly height = signal(0);
  protected readonly ready = signal(false);
  protected readonly definitions = signal<{ title: string; items: readonly ScEmbedDefinition[] } | null>(null);

  constructor() {
    useTopbarActions(this.topbarActions);

    const win = this.doc.defaultView;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== this.frame()?.nativeElement.contentWindow || !isScEmbedMessage(e.data)) return;
      if (e.data.type === 'sc-embed:height') {
        this.height.set(e.data.height);
        this.ready.set(true);
      }
      if (e.data.type === 'sc-embed:definitions') this.definitions.set({ title: e.data.title, items: e.data.items });
    };
    win?.addEventListener('message', onMessage);
    inject(DestroyRef).onDestroy(() => win?.removeEventListener('message', onMessage));

    /* El tema del Supervisor manda: se reenvía cada vez que cambia. */
    effect(() => this.send({ type: 'sc-embed:theme', mode: this.theme.effectiveMode() }));
  }

  protected onLoad(): void {
    this.send({ type: 'sc-embed:theme', mode: this.theme.effectiveMode() });
  }

  protected send(msg: ScEmbedMessage): void {
    this.frame()?.nativeElement.contentWindow?.postMessage(msg, '*');
  }
}

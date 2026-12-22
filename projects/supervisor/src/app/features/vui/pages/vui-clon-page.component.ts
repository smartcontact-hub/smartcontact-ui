import { Component, DestroyRef, DOCUMENT, type ElementRef, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ScSkeletonComponent } from '@smartcontact-hub/components';

import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import { partirMedianoche, type Semana, unirMedianoche } from '@features/admin/repositories/state/horarios.core.mjs';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { type CasoDeHorario, cambiarNodo, type HorarioDeNodo } from '../state/vui.model';
import { ServiciosVuiStore } from '../state/vui.store';

/** Lo que manda el clon (`public/nvoice/nvoice.js`, «El puente»). */
type MensajeDelClon =
  | { readonly type: 'nvoice:listo' }
  | { readonly type: 'nvoice:ruta'; readonly servicio: number | null; readonly nodo: string | null }
  | { readonly type: 'nvoice:guardar'; readonly servicio: number; readonly nodo: string; readonly horario: unknown }
  | { readonly type: 'nvoice:abrir'; readonly ruta: readonly (string | number)[] };

const CASOS: readonly CasoDeHorario[] = ['dentro', 'fuera', 'finde'];

const esSemana = (v: unknown): v is Semana =>
  Array.isArray(v) &&
  v.length === 7 &&
  v.every((dia) => Array.isArray(dia) && dia.every((f) => Array.isArray(f) && f.length === 2 && f.every((m) => Number.isInteger(m) && m >= 0 && m <= 1440)));

/** El horario que manda el clon, comprobado: lo que no tenga la forma de `HorarioDeNodo` no se guarda. */
function horarioDelClon(v: unknown): HorarioDeNodo | null | undefined {
  if (v === null) return null;
  if (typeof v !== 'object') return undefined;
  const h = v as Record<string, unknown>;
  if (!CASOS.includes(h['caso'] as CasoDeHorario)) return undefined;
  if (h['horarioId'] !== null && !Number.isInteger(h['horarioId'])) return undefined;
  const p = h['propio'] as Record<string, unknown> | null;
  if (p !== null && (typeof p !== 'object' || !esSemana(p['semana']) || !Array.isArray(p['festivos']))) return undefined;
  return {
    caso: h['caso'] as CasoDeHorario,
    horarioId: h['horarioId'] as number | null,
    propio: p
      ? {
          // El clon edita la semana partida en la medianoche, como la enseña; se guarda unida, como en Repositorios.
          semana: unirMedianoche(p['semana'] as Semana),
          festivos: (p['festivos'] as unknown[]).filter((f): f is number => Number.isInteger(f)),
          ...(typeof p['nombre'] === 'string' && p['nombre'] ? { nombre: p['nombre'] } : {}),
          ...(typeof p['origen'] === 'string' && p['origen'] ? { origen: p['origen'] } : {}),
        }
      : null,
  };
}

/**
 * EL DISEÑADOR VUI, CLON LITERAL DE PRODUCCIÓN (DD-305, rama experimental claude/vui-clon). Producción enseña el diseñador
 * de nvoice en un iframe dentro del Supervisor; aquí el iframe carga su réplica (`public/nvoice/`), que se pinta con los
 * valores de producción y no con el DS (como agent y cuscare, DD-35, DD-37).
 *
 * Esta página es el Supervisor alrededor: le pasa al clon los servicios del VUI y los horarios y festivos de Repositorios,
 * guarda el horario de un nodo cuando el clon lo pide, y lleva en la dirección qué servicio y qué nodo se ven, para que
 * «Aplicado en» de un horario abra su nodo y Atrás funcione.
 */
@Component({
  selector: 'sc-vui-clon-page',
  imports: [ScSkeletonComponent, TranslateModule],
  template: `
    <div class="vui-clon">
      @if (!listo()) {
        <div class="vui-clon__carga" aria-hidden="true">
          <sc-skeleton height="2rem" width="16rem" />
          <sc-skeleton height="30rem" />
        </div>
      }
      <iframe
        #marco
        class="vui-clon__marco"
        [class.vui-clon__marco--listo]="listo()"
        src="/nvoice/index.html"
        width="100%"
        height="100%"
        [attr.aria-label]="'sidebar.vui_designer' | translate"
      ></iframe>
    </div>
  `,
  styles: `
    /* Todo lo que queda bajo la barra de arriba, de borde a borde: el clon pone su fondo y sus márgenes, los de producción,
     * y hace scroll por dentro. */
    .vui-clon {
      position: relative;
      block-size: calc(100dvh - var(--sc-topbar-height));
    }
    .vui-clon__carga {
      position: absolute;
      inset: var(--sc-spacing-3) var(--sc-spacing-3) auto;
      display: flex;
      flex-direction: column;
      gap: var(--sc-spacing-1);
    }
    /* Nace con alto real y transparente, no oculto ni a 0: Chrome congela el render de un iframe sin área (DD-299). */
    .vui-clon__marco {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      border: 0;
      opacity: 0;
    }
    .vui-clon__marco--listo {
      opacity: 1;
    }
  `,
})
export class VuiClonPageComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly servicios = inject(ServiciosVuiStore);
  private readonly horarios = inject(HorariosStore);
  private readonly festivos = inject(FestivosStore);
  private readonly marco = viewChild<ElementRef<HTMLIFrameElement>>('marco');
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly listo = signal(false);

  constructor() {
    const win = this.doc.defaultView;
    const alMensaje = (e: MessageEvent) => {
      if (e.origin !== win?.location.origin || e.source !== this.marco()?.nativeElement.contentWindow) return;
      this.recibir(e.data as MensajeDelClon);
    };
    win?.addEventListener('message', alMensaje);
    inject(DestroyRef).onDestroy(() => win?.removeEventListener('message', alMensaje));

    // Lo de Repositorios y del VUI, cada vez que cambia: un horario guardado en otra pestaña también llega.
    effect(() => {
      const servicios = this.servicios.items();
      const horarios = this.horarios.items();
      const festivos = this.festivos.items();
      if (!this.listo()) return;
      const { servicio, nodo } = untracked(() => this.destino());
      this.enviar({
        type: 'nvoice:datos',
        servicios,
        horarios: horarios.map((h) => ({ id: h.id, name: h.name, week: partirMedianoche(h.week), holidayCalendarIds: h.holidayCalendarIds })),
        festivos: festivos.map((f) => ({ id: f.id, name: f.name })),
        servicio,
        nodo,
      });
    });

    // La dirección manda: Atrás, Adelante o un enlace de «Aplicado en» llevan al clon a su servicio y su nodo.
    effect(() => {
      const destino = this.destino();
      if (untracked(() => this.listo())) this.enviar({ type: 'nvoice:ir', ...destino });
    });
  }

  private destino(): { servicio: number | null; nodo: string | null } {
    const q = this.query();
    return { servicio: Number(q.get('servicio')) || null, nodo: q.get('nodo') };
  }

  private recibir(msg: MensajeDelClon): void {
    switch (msg?.type) {
      case 'nvoice:listo':
        this.listo.set(true);
        break;
      case 'nvoice:ruta': {
        const actual = this.destino();
        const servicio = Number.isInteger(msg.servicio) ? msg.servicio : null;
        const nodo = typeof msg.nodo === 'string' ? msg.nodo : null;
        if (actual.servicio === servicio && actual.nodo === nodo) return;
        // Cambiar de servicio deja historia (Atrás vuelve a la lista); cambiar de nodo, no.
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { servicio, nodo },
          replaceUrl: actual.servicio === servicio,
        });
        break;
      }
      case 'nvoice:guardar': {
        const horario = horarioDelClon(msg.horario);
        const servicio = this.servicios.getItem(msg.servicio);
        if (horario === undefined || !servicio || typeof msg.nodo !== 'string') return;
        this.servicios.updateItem(servicio.id, { flujo: cambiarNodo(servicio.flujo, msg.nodo, (n) => ({ ...n, horario })) });
        break;
      }
      case 'nvoice:abrir':
        if (Array.isArray(msg.ruta) && msg.ruta[0] === '/admin/horarios/editar') void this.router.navigate(msg.ruta as (string | number)[]);
        break;
    }
  }

  private enviar(msg: object): void {
    this.marco()?.nativeElement.contentWindow?.postMessage(msg, this.doc.defaultView?.location.origin ?? '*');
  }
}

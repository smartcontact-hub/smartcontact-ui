import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MenuModule } from 'primeng/menu';
import { PopoverModule } from 'primeng/popover';
import { ToolbarModule } from 'primeng/toolbar';
import type { MenuItem } from 'primeng/api';
import {
  ScBadgeComponent as BadgeComponent,
  ScButtonComponent as ButtonComponent,
  ScDividerComponent as DividerComponent,
  ScEmptyStateComponent as EmptyStateComponent,
} from '@smartcontact-hub/components';
import { SC_ICON_SIZE_DEFAULT, ScIconComponent as IconComponent } from '@smartcontact-hub/icons';

import { LanguageService } from '@core/services/language.service';
import { UndoStackService } from '@core/services/undo-stack.service';
import { injectLangChange } from '@core/utils/lang-change';

import { AnimateOnChangeDirective } from '@core/directives';
import { GroupAgentsPanelComponent } from '@features/admin/groups/components/group-agents-panel/group-agents-panel.component';
import type { Group } from '@features/admin/groups/data/groups-data';
import { AgentsActionComponent } from '../components/agents-action/agents-action.component';
import { DetailDrawerComponent } from '../components/detail-drawer/detail-drawer.component';
import { EmptySlotComponent } from '../components/empty-slot/empty-slot.component';
import { MonitorTabsComponent } from '../components/monitor-tabs/monitor-tabs.component';
import { WidgetAssistantComponent } from '../components/widget-assistant/widget-assistant.component';
import { WidgetCardComponent } from '../components/widget-card/widget-card.component';
import { WidgetViewComponent, type DetailOpen } from '../components/widget-view/widget-view.component';
import { alertFor, type WidgetAlert } from '../data/alerts';
import { applyFilter } from '../data/apply-filter';
import { MandoSimulacionComponent } from '@features/simulador/mando-simulacion.component';
import { SimuladorService } from '@features/simulador/simulador.service';
import { ZONA_DEL_MUNDO } from '@features/simulador/reloj-simulado';
import type { DashboardBox, DashboardMonitor, DashboardWidget, WidgetFilter } from '../data/dashboard.types';
import type { DetailRequest } from '../data/detail';
import { typeTitleKey, widgetType, type WidgetSize } from '../data/widget-catalog';
import { DashboardStore, slotSize, type SlotRef } from '../state/dashboard.store';

/** Cada cuánto late la demo. El original refresca cada 60 s; aquí más corto para que se vea vivo. */
const LIVE_TICK_MS = 8000;
/** Mientras dura la entrada escalonada de la primera carga. Después, lo que entra lo hace sin espera. */
const INTRO_MS = 1200;
/** Segundos por monitor en el carrusel. El original trae 20 por defecto (`carousel_timeout`). */
const CAROUSEL_OPTIONS = [10, 20, 30, 60] as const;
/** Cuánto tardan en esconderse los controles del modo pared sin mover el ratón. */
const WALL_IDLE_MS = 3000;
/** Ancho de referencia del modo pared: por encima, todo se amplía en proporción (hasta ×1,8). */
const WALL_BASE_WIDTH = 1440;

interface DragData {
  readonly ref: SlotRef;
  readonly size: WidgetSize;
}

interface MonitorAlert {
  /** Identidad de la alerta para marcarla vista: monitor, widget, nivel y motivo (no la cifra). */
  readonly key: string;
  readonly seen: boolean;
  readonly monitorId: string;
  readonly monitorName: string;
  readonly widgetId: string;
  readonly widget: DashboardWidget;
  readonly alert: WidgetAlert;
}

/**
 * Dashboard: la home del Supervisor, adaptada del «Monitor» de la app real.
 *
 * Varios monitores en pestañas, cada uno con cuatro cajas; widgets que se crean y editan con un
 * asistente, se arrastran entre huecos del mismo tamaño y se filtran por canal. Encima de lo que
 * hace el original: alertas por umbral, detalle al pulsar una cifra, deshacer al quitar, y un modo
 * pared a pantalla completa con carrusel. La disposición se guarda en el navegador
 * (`DashboardStore`); las cifras son de demostración y laten cada pocos segundos.
 */
@Component({
  selector: 'sc-dashboard-page',
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  imports: [
    MandoSimulacionComponent,
    TranslateModule,
    MenuModule,
    PopoverModule,
    ToolbarModule,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    BadgeComponent,
    ButtonComponent,
    DividerComponent,
    EmptyStateComponent,
    IconComponent,
    AnimateOnChangeDirective,
    AgentsActionComponent,
    DetailDrawerComponent,
    GroupAgentsPanelComponent,
    EmptySlotComponent,
    MonitorTabsComponent,
    WidgetAssistantComponent,
    WidgetCardComponent,
    WidgetViewComponent,
  ],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
})
export class DashboardPageComponent {
  /** La Toolbar de la cabecera sin su caja: sobre el suelo de la página, sin relleno ni esquinas. La raya
   *  de abajo la pone la cabecera, que continúa la de las pestañas. */
  protected readonly toolbarDt = { root: { background: 'transparent', padding: '0', borderRadius: '0', gap: 'var(--sc-spacing-0-75)' } };

  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly undoStack = inject(UndoStackService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly lang = injectLangChange();
  protected readonly store = inject(DashboardStore);
  protected readonly simulador = inject(SimuladorService);

  protected readonly typeTitleKey = typeTitleKey;
  /** En pantalla táctil, arrastrar espera un toque largo: si no, deslizar para hacer scroll movería widgets. */
  protected readonly dragDelay = { touch: 300, mouse: 0 };
  protected readonly iconSize = SC_ICON_SIZE_DEFAULT;

  // ─── Lo que se ve ───

  /** El monitor activo con cada widget ya filtrado y su alerta. */
  protected readonly view = computed(() => {
    const m = this.store.active();
    if (!m) return null;
    return {
      ...m,
      boxes: m.boxes.map((box) => ({
        ...box,
        slots: box.slots.map((w) => {
          if (!w) return null;
          // Con el mundo (DD-283), cada widget ya llega contado con su filtro.
          const shown = this.store.simulado ? w : applyFilter(w);
          return { widget: shown, alert: alertFor(shown) };
        }),
      })),
    };
  });

  /** Alertas de TODOS los monitores: una cola se desborda aunque no estés mirando su monitor. */
  protected readonly alerts = computed<MonitorAlert[]>(() => {
    const seen = this.store.seenAlerts();
    return this.store.monitors().flatMap((m) =>
      m.boxes.flatMap((box) =>
        box.slots.flatMap((w) => {
          if (!w) return [];
          const alert = alertFor(this.store.simulado ? w : applyFilter(w));
          if (!alert) return [];
          const key = `${m.id}|${w.id}|${alert.level}|${alert.reasonKey}`;
          return [{ key, seen: seen.has(key), monitorId: m.id, monitorName: m.name, widgetId: w.id, widget: w, alert }];
        }),
      ),
    );
  });
  /** Las que aún no has visto: son las que encienden la campana. */
  protected readonly unseenAlerts = computed(() => this.alerts().filter((a) => !a.seen));
  protected readonly alertLevel = computed(() => {
    const unseen = this.unseenAlerts();
    return unseen.some((a) => a.alert.level === 'danger') ? 'danger' : unseen.length ? 'warning' : null;
  });

  /** El mando del reloj (DD-283), abierto desde la línea de estado. */
  protected readonly mandoAbierto = signal(false);
  private readonly disparadorMando = viewChild<ElementRef<HTMLButtonElement>>('disparadorMando');
  protected readonly intro = signal(true);
  private readonly updatedAt = signal(new Date());
  /** La hora de la última lectura; con el mundo, la del mundo (DD-283), que puede no ser la de verdad. */
  protected readonly updatedAtLabel = computed(() => {
    const lectura = this.store.lectura();
    const cuando = lectura ? new Date(this.simulador.ahora().ms) : this.updatedAt();
    return new Intl.DateTimeFormat(this.language.locale(), { timeStyle: 'medium', timeZone: lectura ? ZONA_DEL_MUNDO : undefined }).format(cuando);
  });

  /** Widget recién elegido desde la lista de alertas: parpadea un momento para encontrarlo. */
  protected readonly flashId = signal<string | null>(null);

  // ─── Asistente ───

  protected readonly assistantOpen = signal(false);

  /** La cruz o Esc cierran el mando y el foco vuelve a la línea de estado que lo abrió. */
  protected cerrarMando(): void {
    this.mandoAbierto.set(false);
    this.disparadorMando()?.nativeElement.focus();
  }
  protected readonly assistantTarget = signal<SlotRef | null>(null);
  protected readonly assistantEditing = signal<DashboardWidget | null>(null);
  protected readonly assistantSize = computed<WidgetSize>(() => {
    const t = this.assistantTarget();
    const box = t ? this.store.active()?.boxes[t.box] : null;
    return box ? slotSize(box) : 'small';
  });

  // ─── Panel rápido de agentes (DD-168) ───

  /**
   * El grupo cuyo panel está abierto, fijado al elegirlo, como en el listado de grupos. Es el objeto del almacén de
   * grupos, no algo derivado de los widgets: el latido de 8 s los rehace, y otra referencia haría recargar el panel y
   * perder lo que no se ha guardado.
   */
  protected readonly agentsPanelGroup = signal<Group | null>(null);

  // ─── Detalle ───

  protected readonly detail = signal<DetailRequest | null>(null);
  protected readonly detailWidget = computed(() => {
    const d = this.detail();
    if (!d) return null;
    for (const box of this.view()?.boxes ?? []) for (const s of box.slots) if (s?.widget.id === d.widgetId) return s.widget;
    return null;
  });

  // ─── Carrusel y modo pared ───

  protected readonly carouselSeconds = signal<number>(20);
  protected readonly carouselRunning = signal(false);
  protected readonly canRotate = computed(() => this.store.monitors().length > 1);
  /** El monitor abierto no tiene ningún widget (uno recién creado). */
  protected readonly activeEmpty = computed(() => !hasWidgets(this.store.active()));
  protected readonly wall = signal(false);
  protected readonly wallControlsVisible = signal(true);
  protected readonly wallZoom = signal(1);
  private carouselTimer: ReturnType<typeof setTimeout> | null = null;
  private wallIdleTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly carouselMenu = computed<MenuItem[]>(() => {
    this.lang();
    return [
      {
        label: this.translate.instant('dashboard.carousel.every'),
        items: CAROUSEL_OPTIONS.map((s) => ({
          label: this.translate.instant('dashboard.carousel.seconds', { s }),
          // Check en la elegida y oculto en las demás, como los menús del widget (`choiceIcon` en widget-card).
          icon: 'sc-icon-font sc-icon-font--check',
          iconStyle: s === this.carouselSeconds() ? undefined : { visibility: 'hidden' },
          command: () => this.carouselSeconds.set(s),
        })),
      },
    ];
  });

  constructor() {
    const live = setInterval(() => {
      this.store.tick();
      this.updatedAt.set(new Date());
    }, LIVE_TICK_MS);
    // Cada vez que cambia el monitor (a mano o por el carrusel), sus widgets entran escalonados.
    let intro: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      this.store.activeId();
      this.intro.set(true);
      clearTimeout(intro);
      intro = setTimeout(() => this.intro.set(false), INTRO_MS);
    });

    // El carrusel reprograma el siguiente paso cada vez que cambia el monitor, el ritmo o el estado:
    // si eliges una pestaña a mano, el contador vuelve a empezar desde ahí.
    effect(() => {
      const running = this.carouselRunning() && this.canRotate();
      const seconds = this.carouselSeconds();
      this.store.activeId();
      this.clearCarousel();
      if (running) this.carouselTimer = setTimeout(() => this.rotate(), seconds * 1000);
    });

    // Una alerta que se resuelve deja de estar «vista»: si vuelve a pasar, tiene que avisar.
    effect(() => {
      const active = new Set(this.alerts().map((a) => a.key));
      untracked(() => this.store.forgetResolved(active));
    });

    const onFullscreen = () => {
      if (!document.fullscreenElement && this.wall()) this.exitWall();
    };
    document.addEventListener('fullscreenchange', onFullscreen);

    inject(DestroyRef).onDestroy(() => {
      clearInterval(live);
      clearTimeout(intro);
      this.clearCarousel();
      if (this.wallIdleTimer) clearTimeout(this.wallIdleTimer);
      document.removeEventListener('fullscreenchange', onFullscreen);
    });
  }

  protected titleOf(w: DashboardWidget): string {
    return w.title ?? this.translate.instant(typeTitleKey(w.type));
  }

  /** Retardo de entrada de un hueco: por caja y, dentro de una caja partida, por hueco. */
  protected enterDelay(boxIndex: number, slotIndex: number): string {
    return this.intro() ? `${boxIndex * 90 + slotIndex * 60}ms` : '0ms';
  }

  // ─── Monitores ───

  protected addMonitor(): void {
    this.store.addMonitor(this.translate.instant('dashboard.tabs.new_name'));
  }

  protected duplicateMonitor(id: string): void {
    this.store.duplicate(id, this.translate.instant('dashboard.tabs.copy_suffix'));
  }

  protected removeMonitor(id: string): void {
    const removed = this.store.remove(id);
    if (!removed) return;
    const { monitor, index } = removed;
    this.undoStack.push(
      this.translate.instant('dashboard.toast.monitor_removed', { name: monitor.name }),
      monitor.name,
      () => this.store.restore(monitor, index),
    );
  }

  // ─── Widgets ───

  protected updateFilter(ref: SlotRef, filter: WidgetFilter): void {
    const w = this.store.widgetAt(ref);
    if (w) this.store.place(ref, { ...w, filter });
  }

  /** Quitar no pregunta: se deshace desde el aviso o con Ctrl+Z, que es más rápido que confirmar. */
  protected removeWidget(ref: SlotRef): void {
    const removed = this.store.widgetAt(ref);
    if (!removed) return;
    const monitorId = this.store.activeId();
    this.store.place(ref, null);
    const title = this.titleOf(removed);
    this.undoStack.push(this.translate.instant('dashboard.toast.removed', { title }), title, () => {
      // Vuelve a su monitor y a su hueco, si sigue libre y la caja no ha cambiado de forma.
      this.store.select(monitorId);
      if (this.store.widgetAt(ref) === null) this.store.place(ref, removed);
    });
  }

  protected openAssistant(ref: SlotRef, editing: DashboardWidget | null = null): void {
    this.assistantTarget.set(ref);
    this.assistantEditing.set(editing);
    this.assistantOpen.set(true);
  }

  protected saveWidget(widget: DashboardWidget): void {
    const ref = this.assistantTarget();
    if (ref) this.store.place(ref, widget);
  }

  /** «Juntar» sale una vez por caja, en su primer hueco: en los cuatro era ruido. */
  protected splitActionFor(box: { layout: DashboardBox['layout']; slots: readonly unknown[] }, slotIndex: number): 'split' | 'gather' | null {
    if (box.slots.some((slot) => slot !== null)) return null;
    if (box.layout === 'single') return 'split';
    return slotIndex === 0 ? 'gather' : null;
  }

  protected dragData(ref: SlotRef, w: DashboardWidget): DragData {
    return { ref, size: widgetType(w.type).size };
  }

  /** Un hueco solo acepta widgets de su tamaño: los demás ni lo resaltan al pasar por encima. */
  protected acceptsFor(box: Pick<DashboardBox, 'layout'>) {
    const size = slotSize(box);
    return (drag: CdkDrag<DragData>) => drag.data.size === size;
  }

  protected dropped(event: CdkDragDrop<SlotRef, SlotRef, DragData>): void {
    if (event.previousContainer === event.container) return;
    this.store.swap(event.item.data.ref, event.container.data);
  }

  protected openDetail(widget: DashboardWidget, open: DetailOpen): void {
    if (this.wall()) return;
    this.detail.set({ kind: open.kind, presence: open.presence, widgetId: widget.id });
  }

  protected markAllAlertsSeen(): void {
    this.store.markAlertsSeen(this.alerts().map((a) => a.key));
  }

  protected goToAlert(a: MonitorAlert): void {
    this.store.markAlertsSeen([a.key]);
    this.store.select(a.monitorId);
    this.flashId.set(a.widgetId);
    setTimeout(() => {
      this.host.nativeElement.querySelector(`[data-widget-id="${a.widgetId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    setTimeout(() => this.flashId.set(null), 1600);
  }

  // ─── Carrusel y modo pared ───

  protected toggleCarousel(): void {
    this.carouselRunning.update((r) => !r);
  }

  /** Paso del carrusel: al siguiente monitor con widgets. Uno vacío en la tele es una pantalla en negro;
   *  a mano (flechas, anterior y siguiente) sí se llega a él, y enseña su vacío. */
  private rotate(): void {
    const list = this.store.monitors();
    const at = list.findIndex((m) => m.id === this.store.activeId());
    for (let step = 1; step < list.length; step++) {
      if (hasWidgets(list[(at + step) % list.length])) {
        this.store.selectOffset(step);
        return;
      }
    }
  }

  private clearCarousel(): void {
    if (this.carouselTimer) clearTimeout(this.carouselTimer);
    this.carouselTimer = null;
  }

  protected async enterWall(): Promise<void> {
    this.detail.set(null);
    this.wall.set(true);
    this.wallZoom.set(Math.min(1.8, Math.max(1, window.screen.width / WALL_BASE_WIDTH)));
    if (this.canRotate()) this.carouselRunning.set(true);
    this.pokeWallControls();
    try {
      await this.host.nativeElement.requestFullscreen?.();
    } catch {
      // Sin pantalla completa (un iframe, un navegador que lo niega): el modo pared tapa igualmente la ventana.
    }
  }

  protected exitWall(): void {
    this.wall.set(false);
    this.carouselRunning.set(false);
    this.wallZoom.set(1);
    if (document.fullscreenElement) void document.exitFullscreen();
  }

  /** Enseña los controles del modo pared y los vuelve a esconder tras un rato sin tocar nada. */
  protected pokeWallControls(): void {
    this.wallControlsVisible.set(true);
    if (this.wallIdleTimer) clearTimeout(this.wallIdleTimer);
    this.wallIdleTimer = setTimeout(() => this.wallControlsVisible.set(false), WALL_IDLE_MS);
  }

  /** Teclado del modo pared: espacio pausa, flechas cambian de monitor, Esc sale (sin pantalla completa). */
  protected onKeydown(event: KeyboardEvent): void {
    if (!this.wall()) return;
    this.pokeWallControls();
    if (event.key === ' ') {
      event.preventDefault();
      this.toggleCarousel();
    } else if (event.key === 'ArrowRight') {
      this.store.selectOffset(1);
    } else if (event.key === 'ArrowLeft') {
      this.store.selectOffset(-1);
    } else if (event.key === 'Escape') {
      this.exitWall();
    }
  }
}

function hasWidgets(monitor: DashboardMonitor | null | undefined): boolean {
  return !!monitor?.boxes.some((box) => box.slots.some(Boolean));
}

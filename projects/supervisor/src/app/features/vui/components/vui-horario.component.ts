import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import {
  ScButtonComponent,
  ScConfirmService,
  ScMessageComponent,
  ScMultiSelectComponent,
  ScSelectButtonComponent,
  ScSelectComponent,
  ScTagComponent,
} from '@smartcontact-hub/components';

import { ResultadoAccionService } from '@core/services';
import { injectLangChange } from '@core/utils/lang-change';
import { nombreDeCopia } from '@shared/utils/copy-name';
import { HorarioSemanaVistaComponent } from '@features/admin/repositories/components/horario/horario-semana-vista.component';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import {
  partirMedianoche,
  resumenDeLaSemana,
  type Semana,
  unirMedianoche,
  validarSemana,
} from '@features/admin/repositories/state/horarios.core.mjs';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { lugarSiEsOtroReloj } from '@features/admin/repositories/state/zonas-horarias';

import { type CasoDeHorario, type HorarioDeNodo, type NodoVui, nodosDe } from '../state/vui.model';

/** La hora de los nodos en la fase 1: la peninsular de España, sin zonas (Canarias, a mano). */
/** El valor del desplegable para unas horas propias cuyo horario del repositorio se eliminó. */
const PROPIO_SIN_REPO = 'propio';

export const ZONA_DE_LOS_NODOS = 'Europe/Madrid';
/** Las franjas por día que guarda hoy el motor de Voice. En la fase 2 llega la cuarta, con el repositorio. */
export const FRANJAS_DEL_NODO = 3;

/** Lo que cambia en el flujo: el horario de un nodo (`null`, sin horario). */
export interface CambioDeHorario {
  readonly id: string;
  readonly horario: HorarioDeNodo | null;
}

export type FaseDelNodo = 1 | 2;

const DIAS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const mismaSemana = (a: Semana, b: Semana): boolean => JSON.stringify(unirMedianoche(a)) === JSON.stringify(unirMedianoche(b));
const mismosFestivos = (a: readonly number[], b: readonly number[]): boolean => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

/**
 * LA CONDICIÓN DE HORARIO DE UN NODO DEL DISEÑADOR VUI (rama experimental claude/vui-horarios). Es la pestaña «Horarios» del
 * nodo de Voice, con los horarios de Repositorios dentro, en las dos fases acordadas con desarrollo el 2026-12-17:
 *
 * - **Fase 1.** El nodo elige un horario del repositorio y se trae sus horas. Se pueden cambiar aquí, con 3 franjas por día y en
 *   hora peninsular; al cambiarlas, el horario pasa a ser PROPIO del nodo, como una tipificación cambiada en Voice: lo que
 *   cambie en Repositorios ya no le llega. Si se dejan como estaban, vuelve a seguir al repositorio solo.
 * - **Fase 2.** El nodo solo elige y enseña: las horas se editan en Repositorios › Horarios, con zonas y cuatro franjas.
 *
 * La semana es la misma pieza que el editor de Horarios (`sc-horario-semana-vista`), con el máximo de franjas del nodo y, en la
 * fase 2, solo para mirar.
 */
@Component({
  selector: 'sc-vui-horario',
  imports: [
    HorarioSemanaVistaComponent,
    RouterLink,
    ScButtonComponent,
    ScMessageComponent,
    ScMultiSelectComponent,
    ScSelectButtonComponent,
    ScSelectComponent,
    ScTagComponent,
    TranslateModule,
  ],
  templateUrl: './vui-horario.component.html',
  styleUrl: './vui-horario.component.scss',
})
export class VuiHorarioComponent {
  private readonly horariosStore = inject(HorariosStore);
  private readonly festivosStore = inject(FestivosStore);
  private readonly confirm = inject(ScConfirmService);
  private readonly resultado = inject(ResultadoAccionService);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();

  /** El nodo (un marcador). */
  readonly nodo = input.required<NodoVui>();
  /** El flujo entero, para ver qué otros nodos usan el mismo horario. */
  readonly flujo = input.required<NodoVui>();
  readonly fase = input<FaseDelNodo>(1);
  readonly cambios = output<readonly CambioDeHorario[]>();

  protected readonly zonaDelNodo = ZONA_DE_LOS_NODOS;
  protected readonly franjasDelNodo = FRANJAS_DEL_NODO;

  protected readonly horario = computed(() => this.nodo().horario ?? null);
  protected readonly propio = computed(() => this.horario()?.propio ?? null);
  /** El horario del repositorio: el que sigue o del que partió si es propio. */
  protected readonly delRepo = computed(() => {
    const id = this.horario()?.horarioId ?? null;
    return id === null ? null : (this.horariosStore.items().find((h) => h.id === id) ?? null);
  });

  /** De dónde salen sus horas, en una frase: del repositorio, propias o propias de un horario que se eliminó. */
  protected readonly claveDelOrigen = computed(() => {
    const propio = this.propio();
    if (!propio) return 'vui.horario.linked_hint';
    return propio.origen ? 'vui.horario.own_deleted_hint' : 'vui.horario.own_hint';
  });
  /** Lo elegido en el desplegable: el horario del repositorio, «Propio de este nodo» si el suyo se eliminó, o ninguno. */
  protected readonly valorElegido = computed(() => this.horario()?.horarioId ?? (this.propio() ? PROPIO_SIN_REPO : null));
  /** El nombre del horario del que salen sus horas: el del repositorio, o el que tenía si se eliminó. */
  protected readonly origen = computed(() => this.propio()?.origen ?? this.delRepo()?.name ?? '');

  /** La semana que se ve (las noches en sus dos trozos, como la edita el mapa). */
  protected readonly semana = computed<Semana>(() => partirMedianoche(this.propio()?.semana ?? this.delRepo()?.week ?? []));
  protected readonly festivos = computed<readonly number[]>(() => this.propio()?.festivos ?? this.delRepo()?.holidayCalendarIds ?? []);
  /** Los festivos como los pide el desplegable. */
  protected readonly festivosElegidos = computed<unknown[]>(() => [...this.festivos()]);
  protected readonly falta = computed(() => validarSemana(unirMedianoche(this.semana())));
  /** La zona en que se leen las horas: la del nodo en la fase 1; la del horario en la 2, que ya las trae. */
  protected readonly zona = computed(() => (this.fase() === 1 ? ZONA_DE_LOS_NODOS : (this.delRepo()?.timezone ?? ZONA_DE_LOS_NODOS)));

  /** Un mapa con su clave en `track`: al cambiar de nodo o de fase se monta otro, sin arrastrar preguntas del anterior. */
  protected readonly mapas = computed(() => [{ clave: `${this.nodo().id}:${this.fase()}` }]);

  protected readonly casos = computed(() => {
    this.lang();
    return (['dentro', 'fuera', 'finde'] as const).map((value) => ({ value, label: this.translate.instant(`vui.horario.case_${value}`) as string }));
  });

  /**
   * Los horarios que se pueden elegir. En la fase 1, los activos que caben en el nodo: hora peninsular y hasta 3 franjas por día
   * (en la fase 1 del repositorio lo cumplen todos; aquí el repositorio aún tiene zonas y cuatro). En la 2, todos los activos.
   */
  protected readonly opciones = computed(() => {
    this.lang();
    const actual = this.horario()?.horarioId ?? null;
    const cabe = (h: { timezone: string; week: Semana }): boolean =>
      this.fase() === 2 || (h.timezone === ZONA_DE_LOS_NODOS && partirMedianoche(h.week).every((d) => d.length <= FRANJAS_DEL_NODO));
    const horarios: { value: number | string | null; label: string }[] = this.horariosStore
      .items()
      .filter((h) => h.id === actual || (h.status === 'active' && cabe(h)))
      .map((h) => ({ value: h.id, label: h.name }));
    // Horas propias de un horario que ya no está: se enseñan como lo que son, no como «Sin horario».
    if (actual === null && this.propio()) horarios.unshift({ value: PROPIO_SIN_REPO, label: this.translate.instant('vui.horario.state_own') as string });
    return [{ value: null, label: this.translate.instant('vui.horario.none') as string }, ...horarios];
  });

  protected readonly opcionesDeFestivos = computed(() =>
    this.festivosStore
      .items()
      .filter((c) => c.status === 'active' || this.festivos().includes(c.id))
      .map((c) => ({ value: c.id, label: c.name })),
  );
  protected readonly nombresDeFestivos = computed(() =>
    this.festivos().flatMap((id) => {
      const c = this.festivosStore.items().find((f) => f.id === id);
      return c ? [c.name] : [];
    }),
  );

  /** Fase 2: la semana del elegido en una línea, bajo el desplegable, y de dónde son sus horas si no son las de quien mira. */
  protected readonly resumen = computed(() => {
    this.lang();
    const h = this.delRepo();
    if (!h || this.fase() !== 2 || this.propio()) return undefined;
    const t = (k: string): string => this.translate.instant(k) as string;
    const texto = resumenDeLaSemana(h.week, DIAS.map((d) => t(`repositories.horarios.days_short.${d}`)), t('repositories.horarios.closed'), t('repositories.horarios.all_day'));
    const lugar = lugarSiEsOtroReloj(h.timezone, new Date(), t);
    return lugar ? (this.translate.instant('repositories.horarios.zone_summary', { summary: texto, place: lugar }) as string) : texto;
  });

  /**
   * Fase 1: los otros nodos del flujo que siguen al mismo horario del repositorio cuando este ya es propio. Suelen ser su pareja
   * («Dentro» y «Fuera» del mismo horario): si solo uno cambia, hay horas en que la llamada no entra por ninguno, o por los dos.
   */
  protected readonly descolgados = computed(() => {
    const h = this.horario();
    if (this.fase() !== 1 || !h?.propio || h.horarioId === null) return [];
    return nodosDe(this.flujo()).filter(
      (n) => n.id !== this.nodo().id && n.tipo === 'marcador' && n.horario?.horarioId === h.horarioId && !n.horario.propio,
    );
  });
  protected readonly avisoDescolgados = computed(() => {
    this.lang();
    const lista = this.descolgados();
    if (lista.length === 0) return null;
    const nombre = this.origen();
    return lista.length === 1
      ? (this.translate.instant('vui.horario.drift_one', { node: lista[0]!.nombre, schedule: nombre }) as string)
      : (this.translate.instant('vui.horario.drift', { count: lista.length, schedule: nombre }) as string);
  });

  /* ── Lo que cambia ─────────────────────────────────────────────────────────────────────────────────────────── */

  private emitir(horario: HorarioDeNodo | null): void {
    this.cambios.emit([{ id: this.nodo().id, horario }]);
  }

  protected elegir(valor: unknown): void {
    if (valor === PROPIO_SIN_REPO) return;
    const id = typeof valor === 'number' ? valor : null;
    const actual = this.horario();
    if (id === (actual?.horarioId ?? null) && !actual?.propio) return;
    this.emitir(id === null ? null : { caso: actual?.caso ?? 'dentro', horarioId: id, propio: null });
  }

  protected elegirCaso(valor: unknown): void {
    const h = this.horario();
    if (!h || (valor !== 'dentro' && valor !== 'fuera' && valor !== 'finde') || valor === h.caso) return;
    this.emitir({ ...h, caso: valor as CasoDeHorario });
  }

  /** Cambiar las horas o los festivos lo hace propio; dejarlo como el del repositorio lo vuelve a enlazar. */
  private hacerPropio(semana: Semana, festivos: readonly number[]): void {
    const h = this.horario();
    const repo = this.delRepo();
    if (!h) return;
    // Sin su horario en el repositorio (se eliminó), siguen siendo propias: no hay a qué volver.
    const comoElRepo = !!repo && mismaSemana(semana, repo.week) && mismosFestivos(festivos, repo.holidayCalendarIds);
    const origen = this.propio()?.origen;
    this.emitir({ ...h, propio: comoElRepo ? null : { semana: unirMedianoche(semana), festivos: [...festivos], ...(origen ? { origen } : {}) } });
  }

  protected cambiarSemana(semana: Semana): void {
    this.hacerPropio(semana, this.festivos());
  }

  protected cambiarFestivos(valor: unknown): void {
    this.hacerPropio(this.semana(), Array.isArray(valor) ? valor.filter((v): v is number => typeof v === 'number') : []);
  }

  /** Pierde las horas propias: pregunta en un globo pegado al botón. */
  protected async volverAlRepositorio(event: MouseEvent): Promise<void> {
    const h = this.horario();
    const repo = this.delRepo();
    if (!h?.propio || !repo) return;
    const t = (k: string, p?: Record<string, unknown>): string => this.translate.instant(k, p) as string;
    const acepta = await this.confirm.request({
      title: t('vui.horario.relink_title'),
      body: t('vui.horario.relink_body', { schedule: repo.name }),
      acceptLabel: t('vui.horario.relink_yes'),
      rejectLabel: t('common.cancel'),
      icon: 'schedule',
      target: event.currentTarget ?? event.target,
    });
    if (acepta) this.emitir({ ...h, propio: null });
  }

  /** Lleva las horas propias de este nodo a los que seguían al mismo horario: todos propios, con las mismas horas. */
  protected llevarALosDemas(): void {
    const propio = this.propio();
    const h = this.horario();
    if (!propio || !h) return;
    this.cambios.emit(this.descolgados().map((n) => ({ id: n.id, horario: { caso: n.horario!.caso, horarioId: h.horarioId, propio } })));
  }

  /**
   * Fase 2: un nodo que se quedó con horas propias en la fase 1 no puede editarlas aquí. Se crea con ellas un horario en
   * Repositorios (hora peninsular, sus festivos) y el nodo pasa a usarlo, como cualquier otro.
   */
  protected crearEnRepositorios(): void {
    const propio = this.propio();
    const h = this.horario();
    if (!propio || !h) return;
    const nombres = this.horariosStore.items().map((x) => x.name);
    const nombre = nombres.some((n) => n.trim().toLocaleLowerCase('es') === this.nodo().nombre.trim().toLocaleLowerCase('es'))
      ? nombreDeCopia(this.nodo().nombre, nombres)
      : this.nodo().nombre.trim();
    const creado = this.horariosStore.addItem({
      name: nombre,
      timezone: ZONA_DE_LOS_NODOS,
      description: '',
      status: 'active',
      week: propio.semana,
      closedDays: propio.semana.flatMap((d, i) => (d.length === 0 ? [i] : [])),
      periods: [],
      specials: [],
      holidayCalendarIds: propio.festivos,
    });
    this.emitir({ caso: h.caso, horarioId: creado.id, propio: null });
    this.resultado.contar(this.translate.instant('vui.horario.created', { name: creado.name }) as string);
  }
}

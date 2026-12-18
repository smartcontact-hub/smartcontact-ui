import { Component, computed, inject, type OnInit, signal, type TemplateRef, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TooltipModule } from 'primeng/tooltip';
import { ScButtonComponent, ScSectionCardComponent, ScSelectButtonComponent } from '@smartcontact-hub/components';

import type { DirtyAware } from '@core/guards';
import { useTopbarActions } from '@core/layout/top-bar/use-topbar-actions';
import { ResultadoAccionService } from '@core/services';
import { injectLangChange } from '@core/utils/lang-change';
import { useAndamiajeDeEditor } from '@shared/utils/andamiaje-editor';
import { createFormDirtyState } from '@shared/utils/form-dirty-state';

import { ICONO_DE_NODO, VuiArbolComponent } from '../components/vui-arbol.component';
import type { CambioDeHorario, FaseDelNodo } from '../components/vui-horario.component';
import { VuiNodoComponent } from '../components/vui-nodo.component';
import { buscarNodo, cambiarNodo, colasDe, type NodoVui, nodosConHorario, type ServicioVui } from '../state/vui.model';
import { ServiciosVuiStore } from '../state/vui.store';
import { numeroLegible } from './vui-servicios-page.component';

/**
 * EL DISEÑADOR DE UN SERVICIO (rama experimental claude/vui-horarios): el árbol del flujo a la izquierda y el nodo elegido a
 * la derecha, como el diseñador VUI de Voice, para ver cómo entran ahí los horarios de Repositorios.
 *
 * Se edita el flujo entero y se guarda de una vez, con la barra de los editores («Descartar cambios» y «Guardar») y su
 * andamiaje: salir con cambios pregunta, ⌘S guarda y la miga dice el nombre del servicio.
 *
 * La fase de los horarios (`?fase=2`) va en la dirección: las dos se enseñan sobre el mismo flujo. El nodo elegido también
 * (`?nodo=`), para que «Aplicado en» de un horario lleve a él.
 */
@Component({
  selector: 'sc-vui-disenador-page',
  imports: [ScButtonComponent, ScSectionCardComponent, ScSelectButtonComponent, TooltipModule, TranslateModule, VuiArbolComponent, VuiNodoComponent],
  templateUrl: './vui-disenador-page.component.html',
  styleUrl: './vui-disenador-page.component.scss',
})
export class VuiDisenadorPageComponent implements DirtyAware, OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(ServiciosVuiStore);
  private readonly resultado = inject(ResultadoAccionService);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();

  private readonly topbarActions = viewChild<TemplateRef<unknown>>('topbarActions');

  constructor() {
    useTopbarActions(this.topbarActions);
    useAndamiajeDeEditor({
      sucio: () => this.formDirty(),
      guardar: () => this.guardar(),
      nombreEnMiga: () => this.nombreGuardado(),
    });
  }

  private servicioId: number | null = null;
  protected readonly nombreGuardado = signal<string | null>(null);
  protected readonly numero = signal('');
  protected readonly iconos = ICONO_DE_NODO;

  /** Lo que se edita: el flujo del servicio. */
  protected readonly flujo = signal<NodoVui | null>(null);
  private readonly dirtyState = createFormDirtyState(() => this.flujo());
  readonly formDirty = this.dirtyState.dirty;

  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly fase = computed<FaseDelNodo>(() => (this.query().get('fase') === '2' ? 2 : 1));
  protected readonly elegido = computed(() => {
    const flujo = this.flujo();
    const pedido = this.query().get('nodo');
    if (!flujo) return null;
    if (pedido && buscarNodo(flujo, pedido)) return pedido;
    // Sin nodo pedido, el primero con horario: es lo que se viene a ver.
    return flujo.hijos.length > 0 ? (this.primeroConHorario(flujo) ?? flujo.id) : flujo.id;
  });
  protected readonly nodo = computed(() => {
    const flujo = this.flujo();
    const id = this.elegido();
    return flujo && id ? buscarNodo(flujo, id) : null;
  });

  /** Las colas del ACD de todos los servicios: a las que puede transferir un nodo. */
  protected readonly colas = computed(() => [...new Set(this.store.items().flatMap((s) => colasDe(s)))].sort((a, b) => a.localeCompare(b, 'es')));

  protected readonly fases = computed(() => {
    this.lang();
    return ([1, 2] as const).map((value) => ({ value, label: this.translate.instant(`vui.phase_${value}`) as string }));
  });
  protected readonly ayudaDeFase = computed(() => {
    this.lang();
    return this.translate.instant(`vui.phase_${this.fase()}_hint`) as string;
  });

  protected readonly arbolAria = computed(() => {
    this.lang();
    return this.translate.instant('vui.tree.aria', { name: this.nombreGuardado() ?? '' }) as string;
  });

  ngOnInit(): void {
    const servicio = this.store.getItem(Number(this.route.snapshot.paramMap.get('id')));
    if (!servicio) {
      void this.router.navigateByUrl('/vui-designer', { replaceUrl: true });
      return;
    }
    this.cargar(servicio);
  }

  private cargar(servicio: ServicioVui): void {
    this.servicioId = servicio.id;
    this.nombreGuardado.set(servicio.name);
    this.numero.set(numeroLegible(servicio.numero));
    this.flujo.set(servicio.flujo);
    this.dirtyState.markPristine();
  }

  private primeroConHorario(flujo: NodoVui): string | null {
    return nodosConHorario({ id: 0, numero: '', name: '', flujo })[0]?.id ?? null;
  }

  /** El nodo elegido va en la dirección, sin apilar historial: Atrás vuelve a la lista. */
  protected elegir(id: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { nodo: id }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected elegirFase(valor: unknown): void {
    if (valor !== 1 && valor !== 2) return;
    void this.router.navigate([], { relativeTo: this.route, queryParams: { fase: valor === 2 ? 2 : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected cambiarNodo(nuevo: NodoVui): void {
    this.flujo.update((f) => (f ? cambiarNodo(f, nuevo.id, () => nuevo) : f));
  }

  protected cambiarHorarios(cambios: readonly CambioDeHorario[]): void {
    this.flujo.update((f) => cambios.reduce((acc, c) => (acc ? cambiarNodo(acc, c.id, (n) => ({ ...n, horario: c.horario })) : acc), f));
  }

  protected guardar(): void {
    const flujo = this.flujo();
    if (!flujo || this.servicioId === null || !this.formDirty()) return;
    this.store.updateItem(this.servicioId, { flujo });
    this.dirtyState.markPristine();
    this.resultado.contar(this.translate.instant('vui.saved', { name: this.nombreGuardado() ?? '' }) as string);
  }

  protected descartar(): void {
    this.flujo.set(this.dirtyState.pristineValue());
  }
}

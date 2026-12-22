import { Component, computed, effect, inject, input, linkedSignal, output, signal, untracked } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { type TreeNode } from 'primeng/api';
import { Tree } from 'primeng/tree';
import type { TreeNodeSelectEvent } from 'primeng/types/tree';
import { ScIconComponent } from '@smartcontact-hub/icons';

import { injectLangChange } from '@core/utils/lang-change';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { caminoA, type NodoVui, type TipoDeNodo } from '../state/vui.model';

/** El icono de cada tipo de nodo, el de su árbol en Voice (rama, marcador, reconocimiento, {}, altavoz, teléfono). */
export const ICONO_DE_NODO: Readonly<Record<TipoDeNodo, string>> = {
  rama: 'alt_route',
  marcador: 'bookmark',
  reconocimiento: 'psychology',
  intencion: 'data_object',
  locucion: 'volume_up',
  transferencia: 'phone_forwarded',
  colgar: 'call_end',
};

/** Lo que lleva cada fila del árbol, además del nodo. */
export interface FilaDelArbol {
  readonly nodo: NodoVui;
  /** El horario del nodo en una etiqueta corta, si tiene. */
  readonly horario: { readonly texto: string; readonly fuera: boolean; readonly propio: boolean } | null;
}

/**
 * EL ÁRBOL DEL FLUJO (rama experimental claude/vui-horarios): los nodos del servicio, como en el diseñador de Voice, con su
 * icono y, en los que tienen horario, de cuál. Es el `p-tree` de PrimeNG (primeng.dev/tree: la jerarquía es el contenido de
 * la pantalla), con su teclado: flechas arriba y abajo, derecha abre e izquierda cierra. Elegir un nodo lo enseña a la derecha.
 *
 * Todo abierto al entrar (los flujos caben); lo plegado se recuerda mientras se edita, aunque el árbol se rehaga con cada cambio.
 */
@Component({
  selector: 'sc-vui-arbol',
  imports: [ScIconComponent, Tree],
  templateUrl: './vui-arbol.component.html',
  styleUrl: './vui-arbol.component.scss',
})
export class VuiArbolComponent {
  private readonly horariosStore = inject(HorariosStore);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();

  readonly raiz = input.required<NodoVui>();
  readonly elegido = input<string | null>(null);
  readonly ariaLabel = input.required<string>();
  readonly elegir = output<string>();

  protected readonly iconos = ICONO_DE_NODO;

  private readonly plegados = signal<ReadonlySet<string>>(new Set());

  constructor() {
    // El nodo elegido desde fuera (la dirección, Repositorios › Horarios) se ve: sus antepasados se abren.
    effect(() => {
      const id = this.elegido();
      const camino = id ? caminoA(this.raiz(), id) : null;
      if (!camino?.length) return;
      untracked(() => {
        const plegados = this.plegados();
        if (camino.some((c) => plegados.has(c))) this.plegados.set(new Set([...plegados].filter((p) => !camino.includes(p))));
      });
    });
  }

  protected readonly nodos = computed<TreeNode<FilaDelArbol>[]>(() => {
    this.lang();
    const plegados = this.plegados();
    const nombres = new Map(this.horariosStore.items().map((h) => [h.id, h.name]));
    const aNodo = (n: NodoVui): TreeNode<FilaDelArbol> => ({
      key: n.id,
      label: n.nombre,
      data: { nodo: n, horario: this.etiquetaDeHorario(n, nombres) },
      leaf: n.hijos.length === 0,
      expanded: n.hijos.length > 0 && !plegados.has(n.id),
      children: n.hijos.map(aNodo),
    });
    return [aNodo(this.raiz())];
  });

  /** La selección del árbol: la del elegido de fuera. Se puede escribir para deshacer lo que el árbol quita solo. */
  protected readonly seleccion = linkedSignal<Record<string, boolean>>(() => {
    const id = this.elegido();
    return id ? { [id]: true } : {};
  });

  private etiquetaDeHorario(n: NodoVui, nombres: ReadonlyMap<number, string>): FilaDelArbol['horario'] {
    const h = n.tipo === 'marcador' ? n.horario : null;
    if (!h || (h.horarioId === null && !h.propio)) return null;
    const propio = !!h.propio;
    const caso = h.caso === 'fuera' ? 'out' : h.caso === 'finde' ? 'weekend' : 'in';
    const clave = `vui.tree.${propio ? 'own' : 'linked'}_${caso}`;
    return { texto: this.translate.instant(clave, { name: h.horarioId === null ? '' : (nombres.get(h.horarioId) ?? '') }) as string, fuera: h.caso === 'fuera', propio };
  }

  /** La fila de una plantilla del árbol (el contexto de `p-tree` no lleva tipo). */
  protected fila(node: TreeNode<FilaDelArbol>): FilaDelArbol {
    return node.data!;
  }

  protected alElegir(event: TreeNodeSelectEvent): void {
    if (event.node.key) this.elegir.emit(event.node.key);
  }

  /** Un clic en el ya elegido lo deseleccionaría: se queda elegido, que el panel de la derecha siempre enseña uno. */
  protected seguirElegido(event: TreeNodeSelectEvent): void {
    const id = event.node.key;
    if (id) this.seleccion.set({ [id]: true });
  }

  protected abrir(event: TreeNodeSelectEvent, abierto: boolean): void {
    const id = event.node.key;
    if (!id) return;
    this.plegados.update((p) => {
      const siguiente = new Set(p);
      if (abierto) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  }
}

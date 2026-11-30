import { ChangeDetectorRef, DestroyRef, effect, inject, Renderer2 } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { BreadcrumbService } from '@core/services/breadcrumb.service';

/**
 * Lo que un editor le pide a su andamiaje. Son funciones porque se leen cuando pasa algo (una tecla, cerrar la
 * pestaña, un guardado), no al montar.
 */
export interface AndamiajeDeEditor {
  /** Hay cambios sin guardar: cerrar o recargar la pestaña pregunta antes. */
  readonly sucio: () => boolean;
  /** Se está guardando: mientras dura, cerrar la pestaña no pregunta. Solo las fichas que guardan en dos tiempos. */
  readonly guardando?: () => boolean;
  /** `⌘S` / `Ctrl+S` llama a esto en vez de abrir «Guardar página» del navegador. Sin ello, el atajo no se toca. */
  readonly guardar?: () => void;
  /**
   * El nombre que dice el último tramo de la miga: el guardado, al editar («Administración › Grupos › Ventas»,
   * SISMAC-4058 y DD-238); `null` deja el de la ruta («Nuevo grupo»). Sin ello, la miga no se toca.
   */
  readonly nombreEnMiga?: () => string | null;
}

/**
 * El andamiaje de un editor, en una llamada (DD-260): avisar al cerrar la pestaña con cambios sin guardar, guardar con
 * `⌘S` / `Ctrl+S` y poner en la miga el nombre de lo que se edita. Lo que se registra aquí se retira solo al salir.
 *
 * **Por qué existe.** Los doce editores (las fichas de grupo, agente y usuario, los ocho de Repositorios y Plantillas, y
 * Contact Center) llevaban estas tres cosas copiadas: dos `@HostListener` y, en diez, un `effect` con su `onDestroy`.
 * Copiadas, se separaron: tres editores se quedaron sin el atajo sin que nadie lo decidiera. Con una sola pieza, lo que
 * un editor no hace se ve en su llamada (le falta `guardar`), no en la ausencia de doce líneas.
 *
 * Se comporta como los `@HostListener` que sustituye: cada evento marca la vista del editor para repintar y después
 * corre, dentro de la zona de Angular.
 *
 * Se llama desde el `constructor`, junto a `useTopbarActions`: necesita contexto de inyección.
 *
 * ```ts
 * constructor() {
 *   useTopbarActions(this.topbarActions);
 *   useAndamiajeDeEditor({
 *     sucio: () => this.formDirty(),
 *     guardar: () => this.save(),
 *     nombreEnMiga: () => (this.mode() === 'edit' ? this.nombreGuardado() : null),
 *   });
 * }
 * ```
 */
export function useAndamiajeDeEditor(editor: AndamiajeDeEditor): void {
  const renderer = inject(Renderer2);
  const vista = inject(ChangeDetectorRef);
  const destroyRef = inject(DestroyRef);

  const escuchar = <E extends Event>(donde: 'window' | 'document', evento: string, hacer: (e: E) => void): void => {
    destroyRef.onDestroy(
      renderer.listen(donde, evento, (e: E) => {
        vista.markForCheck();
        hacer(e);
      }),
    );
  };

  escuchar<BeforeUnloadEvent>('window', 'beforeunload', (e) => {
    if (editor.sucio() && !editor.guardando?.()) e.preventDefault();
  });

  const guardar = editor.guardar;
  if (guardar) {
    escuchar<KeyboardEvent>('document', 'keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        guardar();
      }
    });
  }

  const nombre = editor.nombreEnMiga;
  if (nombre) {
    const miga = inject(BreadcrumbService);
    const ruta = inject(ActivatedRoute);
    effect(() => miga.nombrar(ruta, nombre()));
    destroyRef.onDestroy(() => miga.nombrar(ruta, null));
  }
}

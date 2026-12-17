import { Injectable, signal } from '@angular/core';

/** Lo que el aviso de salida necesita saber de un editor para ofrecer «Guardar y salir». */
export interface EditorQueGuarda {
  /** Hay cambios sin guardar. */
  readonly sucio: () => boolean;
  /** Guarda como el botón «Guardar» de su barra: si falta algo, lo dice en rojo y no guarda. */
  readonly guardar?: () => void;
  /** Se está guardando (las fichas que guardan en dos tiempos). */
  readonly guardando?: () => boolean;
  /** Está preguntando algo antes de guardar en un aviso propio de la página (no en `injectAlertModal`). */
  readonly preguntando?: () => boolean;
}

/**
 * El editor que hay en pantalla, para el aviso de salida (`formDirtyGuard`): lo apunta el andamiaje de cada editor
 * (`useAndamiajeDeEditor`) al montarse y lo quita al salir. Así el aviso puede guardar con el mismo «Guardar» del editor
 * sin que cada página exponga nada más.
 */
@Injectable({ providedIn: 'root' })
export class EditorAbiertoService {
  private readonly editor = signal<EditorQueGuarda | null>(null);
  readonly actual = this.editor.asReadonly();

  abrir(editor: EditorQueGuarda): void {
    this.editor.set(editor);
  }

  /** Solo si sigue siendo él: no borra a otro editor que se haya apuntado después. */
  cerrar(editor: EditorQueGuarda): void {
    if (this.editor() === editor) this.editor.set(null);
  }
}

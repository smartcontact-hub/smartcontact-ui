import { effect, Injectable, inject, Injector } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';

import { AvisosAbiertosService, injectAlertModal, injectAlertModalConTercero } from './alert-modal';
import { EditorAbiertoService, EditorQueGuarda } from './editor-abierto.service';

/**
 * Lo que se pregunta antes de perder cambios sin guardar.
 *
 * - `alSalir`: el aviso de salida de los editores (`formDirtyGuard`). Con un editor que sabe guardar, tres botones:
 *   «Guardar y salir», «Seguir editando» y, aparte a la izquierda, «Salir sin guardar». Es el mismo aviso para
 *   cualquier salida (la barra lateral, la miga, «Gestionar en Repositorios», «Ir a Festivos»).
 * - `confirm`: «¿Descartar cambios?», con dos botones, para quien no puede guardar desde el aviso.
 *
 * Los dos son `sc-alert-modal` con la superficie blanca (DD-242).
 */
@Injectable({ providedIn: 'root' })
export class DiscardDialogService {
  private readonly alertModal = injectAlertModal();
  private readonly alertModalConTercero = injectAlertModalConTercero();
  private readonly translate = inject(TranslateService);
  private readonly editores = inject(EditorAbiertoService);
  private readonly avisos = inject(AvisosAbiertosService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);

  /** Resolves `true` if the user chose to discard, `false` if they kept editing. Abre en «Seguir editando». */
  confirm(): Promise<boolean> {
    return this.alertModal({
      variant: 'warning',
      surface: 'plain',
      title: this.translate.instant('common.discard_title'),
      message: this.translate.instant('common.discard_body'),
      actionLabel: this.translate.instant('common.discard_confirm'),
      secondaryActionLabel: this.translate.instant('common.discard_keep'),
    });
  }

  /**
   * Al salir de un editor con cambios. Resuelve `true` si se sale sin guardar y `false` si se queda; «Guardar y salir»
   * también resuelve `false`: guarda con el «Guardar» del editor y, si queda guardado, sigue a `destino` (si falta algo,
   * el editor lo dice en rojo y no se sale). Se navega de nuevo, y no dejando pasar esta navegación, porque guardar un
   * alta ya navega a su edición y anularía esta.
   *
   * El foco abre en «Guardar y salir»: Intro guarda, que no pierde nada. Escape y la X se quedan.
   */
  async alSalir(destino: string | null): Promise<boolean> {
    const editor = this.editores.actual();
    // Con Atrás del navegador, tras guardar se vuelve atrás otra vez: sin una entrada de más en el historial.
    const porAtras = this.router.currentNavigation()?.trigger === 'popstate';
    if (!editor?.guardar || destino === null) return this.confirm();
    const respuesta = await this.alertModalConTercero({
      variant: 'default',
      surface: 'plain',
      title: this.translate.instant('common.leave_title'),
      message: this.translate.instant('common.leave_body'),
      actionLabel: this.translate.instant('common.leave_save'),
      secondaryActionLabel: this.translate.instant('common.discard_keep'),
      tertiaryActionLabel: this.translate.instant('common.leave_discard'),
    });
    if (respuesta === 'tertiary') return true;
    if (respuesta === 'action') void this.guardarYSeguir(editor, destino, porAtras);
    return false;
  }

  private async guardarYSeguir(editor: EditorQueGuarda, destino: string, porAtras: boolean): Promise<void> {
    // Este aviso aún se desvanece: lo que pregunte el guardado («¿Lo cambias en los 5 sitios?») no se abriría.
    await this.cuando(() => !this.avisos.hay());
    if (!(await this.guardar(editor))) return;
    // Si guardar abrió otra página (un alta abre su edición), se deja llegar: así Atrás vuelve a lo guardado.
    await this.cuando(() => !this.router.currentNavigation());
    if (porAtras) this.location.back();
    else void this.router.navigateByUrl(destino);
  }

  /**
   * Guarda con el «Guardar» del editor y espera a saber cómo acaba: `true` en cuanto no queda nada sin guardar; `false`
   * si se para con cambios (falta algo, o se respondió «Cancelar» a lo que preguntó antes de guardar). Mientras guarda o
   * pregunta, espera.
   */
  private guardar(editor: EditorQueGuarda): Promise<boolean> {
    editor.guardar?.();
    return new Promise((resolve) => {
      const espera = effect(
        () => {
          const guardado = !editor.sucio();
          const ocupado = (editor.guardando?.() ?? false) || (editor.preguntando?.() ?? false) || this.avisos.hay();
          if (!guardado && ocupado) return;
          queueMicrotask(() => espera.destroy());
          resolve(guardado);
        },
        { injector: this.injector, manualCleanup: true },
      );
    });
  }

  /** Espera a que `listo()` se cumpla: lo vuelve a mirar cada vez que cambia una señal de las que lee. */
  private cuando(listo: () => boolean): Promise<void> {
    return new Promise((resolve) => {
      const espera = effect(
        () => {
          if (!listo()) return;
          queueMicrotask(() => espera.destroy());
          resolve();
        },
        { injector: this.injector, manualCleanup: true },
      );
    });
  }
}
